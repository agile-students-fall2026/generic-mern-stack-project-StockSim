import { describe, it } from 'mocha'
import { expect } from 'chai'
import request from 'supertest'
import app, { createApp } from '../src/app.js'
import { createMemoryUserStore } from '../src/stores/memoryUserStore.js'
import { createSessionService } from '../src/services/sessions.js'

describe('GET /api/portfolio/summary', () => {
  it('returns the combined portfolio value and return figures', async () => {
    const response = await request(app).get('/api/portfolio/summary')

    expect(response.status).to.equal(200)
    expect(response.body).to.include({ holdingsValue: 3350, cash: 7000, totalValue: 10350, profitLoss: 350 })
    expect(response.body.returnPercent).to.be.closeTo(3.5, 0.0001)
  })
})

describe('GET /api/portfolio/summary with a database holding store', () => {
  it('rejects requests without a login', async () => {
    const dbApp = createApp({
      userStore: createMemoryUserStore(),
      sessions: createSessionService({ production: false }),
      holdingStore: { async list() { throw new Error('store must not be called when logged out') } },
    })

    await request(dbApp).get('/api/portfolio/summary').expect(401)
  })

  it('summarizes the logged-in user\'s holdings from the store', async () => {
    const userStore = createMemoryUserStore()
    const seenByStore = []
    const holdingStore = {
      async list(userId) {
        seenByStore.push(userId)
        return [{ symbol: 'AAPL', name: 'Apple Inc.', shares: 10, averagePrice: 150 }]
      },
      async cash(userId) {
        seenByStore.push(userId)
        return 8600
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

    const response = await agent.get('/api/portfolio/summary').expect(200)

    expect(response.body).to.include({ holdingsValue: 1800, cash: 8600, totalValue: 10400, profitLoss: 400 })
    expect(response.body.returnPercent).to.be.closeTo(4, 0.0001)
    const user = await userStore.findByEmail('learner@example.com')
    expect(seenByStore).to.deep.equal([user.id, user.id])
  })
})