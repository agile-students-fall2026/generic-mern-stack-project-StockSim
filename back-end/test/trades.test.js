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

  it('accepts a normalized ticker with punctuation, just like the watchlist', async () => {
    const dbApp = dbAppWith({
      holdingStore: {
        async applyTrade(_userId, trade) {
          return { trade, cash: 9860 }
        },
      },
      quote: async symbol => {
        expect(symbol).to.equal('BRK-B')
        return { price: 140 }
      },
    })
    const agent = await registeredAgent(dbApp)

    const response = await agent.post('/api/trades')
      .send({ symbol: ' brk-b ', side: 'buy', shares: 1 }).expect(201)

    expect(response.body.trade.symbol).to.equal('BRK-B')
  })

  it('rejects invalid trade inputs before asking for a quote or saving', async () => {
    const dbApp = dbAppWith({
      holdingStore: { async applyTrade() { throw new Error('unexpected trade write') } },
      quote: async () => { throw new Error('unexpected quote request') },
    })
    const agent = await registeredAgent(dbApp)
    const valid = { symbol: 'AAPL', side: 'buy', shares: 1 }

    for (const [field, value] of [
      ['symbol', '.'], ['side', 'hold'], ['shares', 0], ['shares', 1.5],
    ]) {
      const { body } = await agent.post('/api/trades').send({ ...valid, [field]: value }).expect(400)
      expect(body.error.code).to.equal('VALIDATION_ERROR')
      expect(body.error.fields).to.have.property(field)
    }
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

describe('GET /api/trades', () => {
  it('rejects requests without a login', async () => {
    const dbApp = dbAppWith({
      holdingStore: { async listTrades() { throw new Error('store must not be called when logged out') } },
      quote: async () => ({ price: 140 }),
    })

    await request(dbApp).get('/api/trades').expect(401)
  })

  it('returns the logged-in user\'s trades from the store', async () => {
    const userStore = createMemoryUserStore()
    const seenByStore = []
    const trades = [
      { symbol: 'AAPL', name: 'AAPL', side: 'buy', shares: 10, price: 140, total: 1400, createdAt: '2026-11-30T15:00:00.000Z' },
      { symbol: 'AAPL', name: 'AAPL', side: 'sell', shares: 2, price: 150, total: 300, createdAt: '2026-12-01T15:00:00.000Z' },
    ]
    const holdingStore = {
      async listTrades(userId) {
        seenByStore.push(userId)
        return trades
      },
    }
    const dbApp = dbAppWith({ userStore, holdingStore, quote: async () => ({ price: 140 }) })
    const agent = await registeredAgent(dbApp)

    const response = await agent.get('/api/trades').expect(200)

    expect(response.body).to.deep.equal(trades)
    const user = await userStore.findByEmail('trader@example.com')
    expect(seenByStore).to.deep.equal([user.id])
  })
})