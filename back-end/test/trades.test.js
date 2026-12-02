import { describe, it } from 'mocha'
import { expect } from 'chai'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { createMemoryUserStore } from '../src/stores/memoryUserStore.js'
import { createSessionService } from '../src/services/sessions.js'
import { TradeError } from '../src/stores/mongoHoldingStore.js'

function dbAppWith({ userStore = createMemoryUserStore(), holdingStore, quote }) {
  return createApp({ userStore, sessions: createSessionService({ production: false }), holdingStore, quote })
}

async function registeredAgent(app) {
  const agent = request.agent(app)
  await agent.post('/api/auth/register')
    .send({ name: 'Test Trader', email: 'trader@example.com', password: 'practice-password' })
    .expect(201)
  await agent.post('/api/auth/login')
    .send({ email: 'trader@example.com', password: 'practice-password' })
    .expect(200)
  return agent
}

describe('POST /api/trades', () => {
  it('rejects requests without a login', async () => {
    const dbApp = dbAppWith({
      holdingStore: { async applyTrade() { throw new Error('store must not be called when logged out') } },
      quote: async () => ({ price: 140 }),
    })

    await request(dbApp).post('/api/trades').send({ symbol: 'AAPL', side: 'buy', shares: 5 }).expect(401)
  })

  it('records a buy with the quoted price and returns the new cash', async () => {
    const userStore = createMemoryUserStore()
    const calls = []
    const holdingStore = {
      async applyTrade(userId, trade) {
        calls.push({ userId, trade })
        return { trade: { ...trade, total: trade.shares * trade.price, createdAt: '2026-12-01T00:00:00.000Z' }, cash: 9300 }
      },
    }
    const quotedSymbols = []
    const quote = async (symbol) => {
      quotedSymbols.push(symbol)
      return { price: 140 }
    }
    const dbApp = dbAppWith({ userStore, holdingStore, quote })
    const agent = await registeredAgent(dbApp)

    const response = await agent.post('/api/trades').send({ symbol: 'aapl', side: 'buy', shares: 5 }).expect(201)

    expect(quotedSymbols).to.deep.equal(['AAPL'])
    const user = await userStore.findByEmail('trader@example.com')
    expect(calls).to.have.length(1)
    expect(calls[0].userId).to.equal(user.id)
    expect(calls[0].trade).to.deep.equal({ symbol: 'AAPL', name: 'AAPL', side: 'buy', shares: 5, price: 140 })
    expect(response.body.cash).to.equal(9300)
    expect(response.body.trade).to.include({ symbol: 'AAPL', side: 'buy', shares: 5, price: 140, total: 700 })
  })

  it('rejects an oversell with INSUFFICIENT_SHARES', async () => {
    const dbApp = dbAppWith({
      holdingStore: { async applyTrade() { throw new TradeError('INSUFFICIENT_SHARES', 'Not enough shares to sell.') } },
      quote: async () => ({ price: 140 }),
    })
    const agent = await registeredAgent(dbApp)

    const response = await agent.post('/api/trades').send({ symbol: 'AAPL', side: 'sell', shares: 5 }).expect(400)

    expect(response.body.error.code).to.equal('INSUFFICIENT_SHARES')
  })
})