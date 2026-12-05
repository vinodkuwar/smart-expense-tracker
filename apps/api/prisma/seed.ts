import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const defaults = [
    ['Food & Dining', '#f97316'], ['Groceries', '#22c55e'], ['Transport', '#3b82f6'],
    ['Shopping', '#ec4899'], ['Bills & Utilities', '#eab308'], ['Entertainment', '#a855f7'],
    ['Healthcare', '#ef4444'], ['Education', '#14b8a6'], ['Salary', '#10b981'],
    ['Freelance', '#06b6d4'], ['Other', '#64748b'],
  ] as const
  console.log(`Default categories prepared: ${defaults.length}`)
}

main().finally(() => prisma.$disconnect())
