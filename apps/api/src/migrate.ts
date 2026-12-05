import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { neon } from '@neondatabase/serverless'

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required')

const sql = neon(process.env.DATABASE_URL)
const existing = await sql`SELECT to_regclass('public."User"') AS table_name`

if (existing[0]?.table_name) {
  console.log('Database schema already exists; no migration applied.')
} else {
  const migration = await readFile(new URL('../prisma/migrations/20261204000000_init/migration.sql', import.meta.url), 'utf8')
  const statements = migration.split(';').map(statement => statement.trim()).filter(Boolean)
  await sql.transaction(tx => statements.map(statement => tx.query(statement)))
  console.log(`Applied initial schema (${statements.length} statements).`)
}
