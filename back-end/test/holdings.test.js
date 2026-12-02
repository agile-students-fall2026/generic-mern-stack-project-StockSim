import { describe, it } from 'mocha'
import { expect } from 'chai'
import request from 'supertest'
import app, { createApp } from '../src/app.js'
import { createMemoryUserStore } from '../src/stores/memoryUserStore.js'
import { createSessionService } from '../src/services/sessions.js'

describe('GET /api/holdings', () => {
  it('returns holdings with value and gain figures', async () => {
    const response = await request(app).get('/api/holdings')

    expect(response.status).to.equal(200)
    expect(response.body).to.have.length(2)
    expect(response.body[0]).to.include({ symbol: 'AAPL', marketValue: 1800, gain: 300, gainPercent: 20 })
    expect(response.body[1]).to.include({ symbol: 'MSFT', marketValue: 1550, gain: 50 })
  })
})

describe('GET /api/holdings with a database holding store', () => {
  it('rejects requests without a login', async () => {
    const dbApp = createApp({
      userStore: createMemoryUserStore(),
      sessions: createSessionService({ production: false }),
      holdingStore: { async list() { throw new Error('store must not be called when logged out') } },
    })

    await request(dbApp).get('/api/holdings').expect(401)
  })

  it('returns the logged-in user\'s holdings from the store', async () => {
    const userStore = createMemoryUserStore()
    const seenByStore = []
    const holdingStore = {
      async list(userId) {
        seenByStore.push(userId)
        return [{ symbol: 'AAPL', name: 'Apple Inc.', shares: 10, averagePrice: 150 }]
      },
    }
    const dbApp = createApp({ userStore, sessions: createSessionService({ production: false }), holdingStore })
    const agent = request.agent(dbApp)
    await agent.post('/api/auth/register')
      .send({ name: 'Test Learner', email: 'learner@example.com', password: 'practice-password' })
      .expect(201)
    await agent.post('/api/auth/login')
      .send({ email: 'learner@example.com', password: 'practice-password' })
      .expect(200)

    const response = await agent.get('/api/holdings').expect(200)

    expect(response.body).to.have.length(1)
    expect(response.body[0]).to.include({ symbol: 'AAPL', marketValue: 1800, gain: 300, gainPercent: 20 })
    const user = await userStore.findByEmail('learner@example.com')
    expect(seenByStore).to.deep.equal([user.id])
  })
})