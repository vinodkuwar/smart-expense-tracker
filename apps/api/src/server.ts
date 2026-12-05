import 'dotenv/config'
import express, { NextFunction, Request, Response } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { neon } from '@neondatabase/serverless'
import { randomBytes } from 'node:crypto'

const app = express()
const port = Number(process.env.PORT || 4000)
const isProduction = process.env.NODE_ENV === 'production'
const jwtSecret = process.env.JWT_SECRET

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required')
if (isProduction && (!jwtSecret || jwtSecret.length < 32)) {
  throw new Error('JWT_SECRET must contain at least 32 characters in production')
}

const sql = neon(process.env.DATABASE_URL)
const secret = jwtSecret || 'local-development-secret-change-this-value'

app.use(helmet())
app.use(cors({ origin: process.env.WEB_ORIGIN || 'http://localhost:5173' }))
app.use(express.json({ limit: '1mb' }))
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 }))

type AuthRequest = Request & { userId?: string }
type CategoryRow = { id: string; name: string; color: string }

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function parseCsvLine(line: string) {
  const columns: string[] = []
  let value = ''
  let quoted = false
  for (let index = 0; index < line.length; index++) {
    const character = line[index]
    if (character === '"' && quoted && line[index + 1] === '"') {
      value += '"'
      index++
    } else if (character === '"') {
      quoted = !quoted
    } else if (character === ',' && !quoted) {
      columns.push(value.trim())
      value = ''
    } else {
      value += character
    }
  }
  if (quoted) return null
  columns.push(value.trim())
  return columns
}

function respond(res: Response, status: number, data: unknown) {
  return res.status(status).json(data)
}

function makeId() {
  return `c${randomBytes(12).toString('hex')}`
}

function auth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) return respond(res, 401, { error: 'Authentication required' })
  try {
    const payload = jwt.verify(header.slice(7), secret) as { sub: string }
    req.userId = payload.sub
    next()
  } catch {
    respond(res, 401, { error: 'Invalid or expired token' })
  }
}

function asyncRoute(fn: (req: AuthRequest, res: Response, next: NextFunction) => unknown) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as AuthRequest, res, next)).catch(next)
  }
}

const DEFAULT_CATEGORIES = [
  ['Food & Dining', '#f97316'], ['Groceries', '#22c55e'], ['Transport', '#3b82f6'],
  ['Shopping', '#ec4899'], ['Housing', '#8b5cf6'], ['Bills & Utilities', '#eab308'],
  ['Entertainment', '#a855f7'], ['Healthcare', '#ef4444'], ['Education', '#14b8a6'],
  ['Salary', '#10b981'], ['Freelance', '#06b6d4'], ['Other', '#64748b'],
] as const

const authSchema = z.object({
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(8).max(72),
  name: z.string().trim().min(1).max(80).optional(),
})

app.get('/api/health', asyncRoute(async (_req, res) => {
  await sql`SELECT 1`
  respond(res, 200, { status: 'ok', database: 'connected' })
}))

app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const parsed = authSchema.safeParse(req.body)
  if (!parsed.success) return respond(res, 400, { error: 'Invalid registration details', details: parsed.error.flatten() })
  const { email, password, name } = parsed.data
  const userId = makeId()
  const displayName = name || email.split('@')[0]
  const passwordHash = await bcrypt.hash(password, 12)
  try {
    const userRows = await sql.transaction(tx => [
      tx.query(
        'INSERT INTO "User" ("id", "email", "name", "password", "updatedAt") VALUES ($1, $2, $3, $4, NOW()) RETURNING "id", "email", "name"',
        [userId, email, displayName, passwordHash],
      ),
      ...DEFAULT_CATEGORIES.map(([categoryName, color]) => tx.query(
        'INSERT INTO "Category" ("id", "name", "color", "userId") VALUES ($1, $2, $3, $4)',
        [makeId(), categoryName, color, userId],
      )),
    ])
    const user = (userRows[0] as Array<{ id: string; email: string; name: string }>)[0]
    const token = jwt.sign({ sub: user.id }, secret, { expiresIn: '7d' })
    respond(res, 201, { token, user })
  } catch (error: unknown) {
    if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== '23505') throw error
    return respond(res, 409, { error: 'Email already registered' })
  }
}))

app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const parsed = authSchema.pick({ email: true, password: true }).safeParse(req.body)
  if (!parsed.success) return respond(res, 400, { error: 'Invalid login details' })
  const users = await sql`SELECT "id", "email", "name", "password" FROM "User" WHERE "email" = ${parsed.data.email} LIMIT 1`
  const user = users[0] as { id: string; email: string; name: string; password: string } | undefined
  if (!user || !(await bcrypt.compare(parsed.data.password, user.password))) return respond(res, 401, { error: 'Invalid email or password' })
  const token = jwt.sign({ sub: user.id }, secret, { expiresIn: '7d' })
  respond(res, 200, { token, user: { id: user.id, email: user.email, name: user.name } })
}))

app.get('/api/auth/me', auth, asyncRoute(async (req, res) => {
  const users = await sql`SELECT "id", "email", "name" FROM "User" WHERE "id" = ${req.userId} LIMIT 1`
  if (!users.length) return respond(res, 404, { error: 'User not found' })
  respond(res, 200, { user: users[0] })
}))

const transactionSchema = z.object({
  description: z.string().trim().min(1).max(200),
  amount: z.coerce.number().positive().max(999999999),
  date: z.string().datetime({ offset: true }).or(z.string().refine(isCalendarDate)),
  type: z.enum(['INCOME', 'EXPENSE']),
  categoryId: z.string().cuid(),
  currency: z.enum(['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD']),
})

function inferCategory(description: string, categories: CategoryRow[]) {
  const rules: [RegExp, string][] = [
    [/uber|ola/i, 'Transport'],
    [/swiggy|zomato/i, 'Food & Dining'],
    [/amazon|flipkart/i, 'Shopping'],
    [/rent/i, 'Housing'],
    [/grocery|supermarket|market/i, 'Groceries'],
    [/salary|payroll/i, 'Salary'],
  ]
  for (const [pattern, name] of rules) {
    if (pattern.test(description)) {
      const match = categories.find(category => category.name === name)
      if (match) return match
    }
  }
  return categories.find(category => category.name === 'Other') || categories[0]
}

app.use('/api', auth)

app.get('/api/categories', asyncRoute(async (req, res) => {
  const categories = await sql`SELECT "id", "name", "color" FROM "Category" WHERE "userId" = ${req.userId} ORDER BY "name"`
  respond(res, 200, { categories })
}))

app.post('/api/categories', asyncRoute(async (req, res) => {
  const parsed = z.object({ name: z.string().trim().min(1).max(50), color: z.string().regex(/^#[0-9a-f]{6}$/i).optional() }).safeParse(req.body)
  if (!parsed.success) return respond(res, 400, { error: 'Invalid category', details: parsed.error.flatten() })
  try {
    const categories = await sql`
      INSERT INTO "Category" ("id", "name", "color", "userId")
      VALUES (${makeId()}, ${parsed.data.name}, ${parsed.data.color || '#6366f1'}, ${req.userId})
      RETURNING "id", "name", "color"
    `
    respond(res, 201, { category: categories[0] })
  } catch (error: unknown) {
    if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== '23505') throw error
    return respond(res, 409, { error: 'Category already exists' })
  }
}))

app.get('/api/transactions', asyncRoute(async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined
  const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined
  const type = req.query.type === 'INCOME' || req.query.type === 'EXPENSE' ? req.query.type : undefined
  const from = typeof req.query.from === 'string' ? new Date(req.query.from) : undefined
  const to = typeof req.query.to === 'string' ? new Date(req.query.to) : undefined
  if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) return respond(res, 400, { error: 'Invalid date filter' })
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.to))) to.setUTCHours(23, 59, 59, 999)
  const conditions = ['t."userId" = $1']
  const values: unknown[] = [req.userId]
  const addCondition = (sqlText: string, value: unknown) => {
    values.push(value)
    conditions.push(sqlText.replace('?', `$${values.length}`))
  }
  if (categoryId) addCondition('t."categoryId" = ?', categoryId)
  if (type) addCondition('t."type" = ?', type)
  if (search) addCondition('t."description" ILIKE ?', `%${search}%`)
  if (from) addCondition('t."date" >= ?', from.toISOString())
  if (to) addCondition('t."date" <= ?', to.toISOString())
  const rows = await sql.query(
    `SELECT t."id", t."description", t."amount", t."date", t."type", t."currency", t."categoryId",
       json_build_object('id', c."id", 'name', c."name", 'color', c."color") AS "category"
     FROM "Transaction" t JOIN "Category" c ON c."id" = t."categoryId" AND c."userId" = t."userId"
     WHERE ${conditions.join(' AND ')} ORDER BY t."date" DESC`,
    values,
  )
  respond(res, 200, { transactions: rows })
}))

app.post('/api/transactions', asyncRoute(async (req, res) => {
  const parsed = transactionSchema.safeParse(req.body)
  if (!parsed.success) return respond(res, 400, { error: 'Invalid transaction', details: parsed.error.flatten() })
  const categories = await sql`SELECT "id", "name", "color" FROM "Category" WHERE "id" = ${parsed.data.categoryId} AND "userId" = ${req.userId}`
  if (!categories.length) return respond(res, 404, { error: 'Category not found' })
  const rows = await sql`
    INSERT INTO "Transaction" ("id", "description", "amount", "date", "type", "currency", "categoryId", "userId", "updatedAt")
    VALUES (${makeId()}, ${parsed.data.description}, ${parsed.data.amount}, ${new Date(parsed.data.date).toISOString()},
      ${parsed.data.type}::"TransactionType", ${parsed.data.currency}, ${parsed.data.categoryId}, ${req.userId}, NOW())
    RETURNING "id", "description", "amount", "date", "type", "currency", "categoryId"
  `
  respond(res, 201, { transaction: { ...rows[0], category: categories[0] } })
}))

app.put('/api/transactions/:id', asyncRoute(async (req, res) => {
  const parsed = transactionSchema.safeParse(req.body)
  if (!parsed.success) return respond(res, 400, { error: 'Invalid transaction', details: parsed.error.flatten() })
  const categories = await sql`SELECT "id", "name", "color" FROM "Category" WHERE "id" = ${parsed.data.categoryId} AND "userId" = ${req.userId}`
  if (!categories.length) return respond(res, 404, { error: 'Category not found' })
  const rows = await sql`
    UPDATE "Transaction" SET "description"=${parsed.data.description}, "amount"=${parsed.data.amount},
      "date"=${new Date(parsed.data.date).toISOString()}, "type"=${parsed.data.type}::"TransactionType",
      "currency"=${parsed.data.currency}, "categoryId"=${parsed.data.categoryId}, "updatedAt"=NOW()
    WHERE "id"=${req.params.id} AND "userId"=${req.userId}
    RETURNING "id", "description", "amount", "date", "type", "currency", "categoryId"
  `
  if (!rows.length) return respond(res, 404, { error: 'Transaction not found' })
  respond(res, 200, { transaction: { ...rows[0], category: categories[0] } })
}))

app.delete('/api/transactions/:id', asyncRoute(async (req, res) => {
  const rows = await sql`DELETE FROM "Transaction" WHERE "id" = ${req.params.id} AND "userId" = ${req.userId} RETURNING "id"`
  if (!rows.length) return respond(res, 404, { error: 'Transaction not found' })
  respond(res, 200, { message: 'Transaction deleted' })
}))

app.post('/api/transactions/import', asyncRoute(async (req, res) => {
  const parsed = z.object({ csv: z.string().min(1).max(100000) }).safeParse(req.body)
  if (!parsed.success) return respond(res, 400, { error: 'CSV text is required' })
  const categories = await sql`SELECT "id", "name", "color" FROM "Category" WHERE "userId" = ${req.userId}` as CategoryRow[]
  const lines = parsed.data.csv.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean)
  const headerLine = lines.shift()
  const header = headerLine ? parseCsvLine(headerLine)?.map(value => value.toLowerCase()) || [] : []
  const required = ['description', 'amount', 'date', 'type']
  if (!required.every(key => header.includes(key))) return respond(res, 400, { error: 'CSV headers must include description, amount, date, type' })
  let imported = 0
  const errors: string[] = []
  for (let index = 0; index < lines.length; index++) {
    const fields = parseCsvLine(lines[index])
    if (!fields) {
      errors.push(`Row ${index + 2}: invalid CSV quoting`)
      continue
    }
    const row = Object.fromEntries(header.map((key, fieldIndex) => [key, fields[fieldIndex] || '']))
    const result = z.object({
      description: z.string().trim().min(1).max(200),
      amount: z.coerce.number().positive().max(999999999),
      date: z.string().refine(isCalendarDate),
      type: z.enum(['INCOME', 'EXPENSE']),
      currency: z.enum(['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD']).optional(),
      category: z.string().optional(),
    }).safeParse(row)
    if (!result.success) {
      errors.push(`Row ${index + 2}: invalid fields`)
      continue
    }
    const category = categories.find(item => item.name.toLowerCase() === result.data.category?.toLowerCase())
      || inferCategory(result.data.description, categories)
    if (!category) {
      errors.push(`Row ${index + 2}: no category available`)
      continue
    }
    await sql`
      INSERT INTO "Transaction" ("id", "description", "amount", "date", "type", "currency", "categoryId", "userId", "updatedAt")
      VALUES (${makeId()}, ${result.data.description}, ${result.data.amount}, ${result.data.date},
        ${result.data.type}::"TransactionType", ${result.data.currency || 'USD'}, ${category.id}, ${req.userId}, NOW())
    `
    imported++
  }
  respond(res, 200, { imported, rejected: errors.length, errors })
}))

app.get('/api/budgets', asyncRoute(async (req, res) => {
  const month = Number(req.query.month || new Date().getUTCMonth() + 1)
  const year = Number(req.query.year || new Date().getUTCFullYear())
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 2100) return respond(res, 400, { error: 'Invalid month or year' })
  const budgets = await sql`
    SELECT b."id", b."amount", b."month", b."year", b."categoryId",
      json_build_object('id', c."id", 'name', c."name", 'color', c."color") AS "category"
    FROM "Budget" b JOIN "Category" c ON c."id"=b."categoryId" AND c."userId"=b."userId"
    WHERE b."userId"=${req.userId} AND b."month"=${month} AND b."year"=${year}
  `
  respond(res, 200, { budgets })
}))

app.post('/api/budgets', asyncRoute(async (req, res) => {
  const parsed = z.object({ categoryId: z.string().cuid(), amount: z.coerce.number().positive(), month: z.number().int().min(1).max(12), year: z.number().int().min(2000).max(2100) }).safeParse(req.body)
  if (!parsed.success) return respond(res, 400, { error: 'Invalid budget', details: parsed.error.flatten() })
  const categories = await sql`SELECT "id", "name", "color" FROM "Category" WHERE "id"=${parsed.data.categoryId} AND "userId"=${req.userId}`
  if (!categories.length) return respond(res, 404, { error: 'Category not found' })
  const rows = await sql`
    INSERT INTO "Budget" ("id", "amount", "month", "year", "categoryId", "userId", "updatedAt")
    VALUES (${makeId()}, ${parsed.data.amount}, ${parsed.data.month}, ${parsed.data.year}, ${parsed.data.categoryId}, ${req.userId}, NOW())
    ON CONFLICT ("userId", "categoryId", "month", "year") DO UPDATE SET "amount"=EXCLUDED."amount", "updatedAt"=NOW()
    RETURNING "id", "amount", "month", "year", "categoryId"
  `
  respond(res, 200, { budget: { ...rows[0], category: categories[0] } })
}))

app.get('/api/reports', asyncRoute(async (req, res) => {
  const month = Number(req.query.month || new Date().getUTCMonth() + 1)
  const year = Number(req.query.year || new Date().getUTCFullYear())
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 2100) return respond(res, 400, { error: 'Invalid month or year' })
  const start = new Date(Date.UTC(year, month - 1, 1)).toISOString()
  const end = new Date(Date.UTC(year, month, 1)).toISOString()
  const transactions = await sql`
    SELECT t."amount", t."type", t."date", t."categoryId", c."name" AS "categoryName"
    FROM "Transaction" t JOIN "Category" c ON c."id"=t."categoryId" AND c."userId"=t."userId"
    WHERE t."userId"=${req.userId} AND t."date">=${start} AND t."date"<${end}
  `
  let income = 0
  let expenses = 0
  const categories: Record<string, number> = {}
  const daily: Record<string, { income: number; expense: number }> = {}
  for (const tx of transactions as Array<{ amount: string; type: string; date: string; categoryName: string }>) {
    const amount = Number(tx.amount)
    if (tx.type === 'INCOME') income += amount
    else { expenses += amount; categories[tx.categoryName] = (categories[tx.categoryName] || 0) + amount }
    const day = new Date(tx.date).toISOString().slice(0, 10)
    daily[day] ||= { income: 0, expense: 0 }
    daily[day][tx.type === 'INCOME' ? 'income' : 'expense'] += amount
  }
  const budgets = await sql`
    SELECT b."amount", b."categoryId", c."name" AS "categoryName"
    FROM "Budget" b JOIN "Category" c ON c."id"=b."categoryId" AND c."userId"=b."userId"
    WHERE b."userId"=${req.userId} AND b."month"=${month} AND b."year"=${year}
  `
  const budgetStatus = (budgets as Array<{ amount: string; categoryId: string; categoryName: string }>).map(budget => {
    const used = (transactions as Array<{ amount: string; type: string; categoryId: string }>).filter(tx => tx.type === 'EXPENSE' && tx.categoryId === budget.categoryId).reduce((sum, tx) => sum + Number(tx.amount), 0)
    const limit = Number(budget.amount)
    return { category: budget.categoryName, used, limit, remaining: limit - used, warning: used >= limit * 0.8 }
  })
  respond(res, 200, {
    month, year, income, expenses, balance: income - expenses,
    categoryExpenses: Object.entries(categories).map(([name, value]) => ({ name, value })),
    cashFlow: Object.entries(daily).sort(([a], [b]) => a.localeCompare(b)).map(([date, values]) => ({ date, ...values })),
    budgetStatus,
  })
}))

app.post('/api/receipt/ocr', (_req, res) => respond(res, 501, {
  error: 'OCR stub', message: 'Receipt OCR is not implemented. Configure an OCR provider before use.',
}))

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (!isProduction) console.error('API request failed')
  respond(res, 500, { error: 'Internal server error' })
})

export { app, sql }
if (process.argv[1]?.endsWith('server.ts') || process.argv[1]?.endsWith('server.js')) {
  app.listen(port, () => console.log(`Smart Expense API listening on http://localhost:${port}`))
}
