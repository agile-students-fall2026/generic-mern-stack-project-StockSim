import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { describe, it } from 'mocha'
import mongoose from 'mongoose'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { createSessionService } from '../src/services/sessions.js'
import { connectAccountStore } from '../src/stores/mongoAccountStore.js'
import { connectHoldingStore } from '../src/stores/mongoHoldingStore.js'

describe('Practice trades and watchlist in MongoDB (#115)', function () {
  this.timeout(20000)

  it('keeps accepted trades across sessions and leaves rejected trades unchanged', async () => {
    const uri = new URL(process.env.STOCKSIM_TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017')
    assert.ok(['127.0.0.1', 'localhost'].includes(uri.hostname), 'Use a local disposable MongoDB server.')
    uri.pathname = '/stocksim_test_' + randomUUID().replaceAll('-', '')
    const db = mongoose.createConnection(uri.href, { serverSelectionTimeoutMS: 5000 })
    let accounts, holdings
    try {
      await db.asPromise()
      accounts = await connectAccountStore(uri.href)
      holdings = await connectHoldingStore(uri.href)
      const app = createApp({
        ...accounts, holdingStore: holdings,
        sessions: createSessionService({ production: false }),
        quote: async () => ({ price: 100, change: 0 }),
      })
      const credentials = { email: 'trader@example.test', password: 'practice-password' }
      const first = request.agent(app)
      await first.post('/api/auth/register').send({ ...credentials, name: 'Test Trader' }).expect(201)
      await first.post('/api/auth/login').send(credentials).expect(200)
      await first.post('/api/watchlist').send({ symbol: 'AAPL' }).expect(201)
      const trade = { symbol: 'AAPL', side: 'buy', shares: 2 }
      await first.post('/api/trades').send(trade).expect(201)
      await first.post('/api/trades').send({ ...trade, side: 'sell', shares: 1 }).expect(201)

      const second = request.agent(app)
      await second.post('/api/auth/login').send(credentials).expect(200)
      const snapshot = async () => {
        const [portfolio, positions, history, watchlist] = await Promise.all(
          ['/api/portfolio/summary', '/api/holdings', '/api/trades', '/api/watchlist']
            .map(path => second.get(path).expect(200)),
        )
        return { cash: portfolio.body.cash, positions: positions.body, history: history.body, watchlist: watchlist.body }
      }
      const saved = await snapshot()
      assert.equal(saved.cash, 9900)
      assert.equal(saved.positions.find(row => row.symbol === 'AAPL').shares, 1)
      assert.deepEqual(saved.history.map(row => row.side).sort(), ['buy', 'sell'])
      assert.deepEqual(saved.watchlist.items.map(row => row.symbol), ['AAPL'])

      for (const [side, shares, code] of [['sell', 2, 'INSUFFICIENT_SHARES'], ['buy', 100, 'INSUFFICIENT_FUNDS']]) {
        const { body } = await second.post('/api/trades').send({ ...trade, side, shares }).expect(400)
        assert.equal(body.error.code, code)
      }
      assert.deepEqual(await snapshot(), saved)
    } finally {
      await Promise.all([accounts?.close(), holdings?.close()])
      try {
        if (db.readyState === 1) await db.dropDatabase()
      } finally {
        await db.close()
      }
    }
  })
})
