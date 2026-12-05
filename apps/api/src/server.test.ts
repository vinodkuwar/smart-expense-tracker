import { describe, it, expect } from 'vitest'
import request from 'supertest'
import { app } from './server.js'

describe('Smart Expense API', () => {
  it('reports a healthy status', async () => {
    const response = await request(app).get('/api/health')
    expect(response.status).toBe(200)
    expect(response.body.status).toBe('ok')
  })

  it('rejects protected routes without a token', async () => {
    const response = await request(app).get('/api/transactions')
    expect(response.status).toBe(401)
  })
})
