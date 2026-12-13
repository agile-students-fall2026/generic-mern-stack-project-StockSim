import { describe, it } from 'mocha'
import { expect } from 'chai'
import express from 'express'
import request from 'supertest'
import app, { createApp } from '../src/app.js'
import { hashPassword } from '../src/services/passwords.js'
import { createSessionService } from '../src/services/sessions.js'
import { accountAdapters } from '../src/stores/mongoAccountStore.js'
import { createStocksRouter } from '../src/routes/stocks.js'
import { createStockSearch, StockSearchError } from '../src/services/stockSearch.js'

const match = { symbol: 'AAPL', name: 'Apple Inc.', tradable: true, status: 'active', class: 'us_equity' }
const reply = (body, status = 200) => ({ ok: status === 200, status, json: async () => body })
const provider = options => createStockSearch({ apiKey: 'test-only-key', apiSecret: 'unit-secret', ...options })
const testApp = search => {
  const instance = express()
  instance.use('/api/stocks', createStocksRouter({ search }))
  return instance
}
const fails = async (operation, code, status) => {
  try {
    await operation()
    expect.fail('Expected search failure')
  } catch (error) {
    expect(error).to.be.instanceOf(StockSearchError)
    expect(error.code).to.equal(code)
    expect(error.status).to.equal(status)
    expect(error.message).not.to.include('test-only-key')
  }
}

describe('Stock search route', () => {
  for (const query of ['', '?q=', '?q=%20%20', '?q=A&q=B', '?q[x]=A', `?q=${'a'.repeat(101)}`, '?q=A%00B']) {
    it(`rejects invalid input ${query.slice(0, 30)} without calling the provider`, async () => {
      let calls = 0
      const response = await request(testApp(async () => { calls++; return [] })).get(`/api/stocks/search${query}`)
      expect(response.status).to.equal(400)
      expect(response.body.error.code).to.equal('INVALID_QUERY')
      expect(calls).to.equal(0)
    })
  }
  for (const q of [' Apple Inc. ', '\tAAPL\n', 'AAPL', 'BRK.B']) {
    it(`accepts company names and tickers: ${q}`, async () => {
      const response = await request(testApp(async query => { expect(query).to.equal(q.trim()); return [] })).get('/api/stocks/search').query({ q })
      expect(response.status).to.equal(200)
      expect(response.body).to.deep.equal({ query: q.trim(), results: [], count: 0 })
    })
  }
  it('is mounted in the real app', async () => {
    expect((await request(app).get('/api/stocks/search')).status).to.equal(400)
  })
  it('still searches the provider after logging in with the database account adapter', async () => {
    const credentials = { email: 'search@example.com', password: 'practice-password' }
    const account = {
      _id: 'search-user', name: 'Search User', email: credentials.email, authVersion: 0,
      passwordHash: await hashPassword(credentials.password), createdAt: '2026-12-01T00:00:00Z',
    }
    const { userStore, watchlistStore } = accountAdapters({
      findOne: ({ email }) => ({ lean: async () => email === account.email ? account : null }),
      findById: id => ({ lean: async () => id === account._id ? account : null }),
    })
    let calls = 0
    const search = provider({ fetchFn: async url => {
      calls++
      expect(url.pathname).to.equal('/v2/assets')
      return reply([match])
    } })
    const agent = request.agent(createApp({
      userStore, watchlistStore, search, sessions: createSessionService({ production: false }),
    }))
    await agent.post('/api/auth/login').send(credentials).expect(200)
    const me = await agent.get('/api/auth/me').expect(200)
    expect(me.body.user.id).to.equal(account._id)

    for (const q of ['Apple', 'AAPL']) {
      const response = await agent.get('/api/stocks/search').query({ q }).expect(200)
      expect(response.body).to.deep.equal({
        query: q,
        results: [{ symbol: 'AAPL', name: 'Apple Inc.', type: 'Equity', region: 'United States', currency: 'USD' }],
        count: 1,
      })
    }
    expect(calls).to.equal(1)
  })
  it('returns typed provider errors without details', async () => {
    const response = await request(testApp(async () => { throw new StockSearchError('SEARCH_TIMEOUT', 504) })).get('/api/stocks/search?q=AAPL')
    expect(response.status).to.equal(504)
    expect(response.body.error.code).to.equal('SEARCH_TIMEOUT')
  })
})

describe('Alpaca asset search', () => {
  it('ranks exact tickers first and filters inactive, untradable and duplicate assets', async () => {
    const rows = [match, match, { ...match, symbol: 'AAA', name: 'AAPL Fund' },
      { ...match, symbol: 'AAPLX', tradable: false }, { ...match, status: 'inactive', symbol: 'AAPLY' }]
    const search = provider({ fetchFn: async () => reply(rows) })
    expect((await search('aapl')).map(row => row.symbol)).to.deep.equal(['AAPL', 'AAA'])
    expect(await search('unknown')).to.deep.equal([])
  })
  it('fails before network access if the server key is missing', async () => {
    let calls = 0
    const search = provider({ apiKey: '', fetchFn: async () => { calls++; return reply({}) } })
    await fails(() => search('a'), 'SEARCH_NOT_CONFIGURED', 503)
    expect(calls).to.equal(0)
  })
  it('shares the catalog across terms and refreshes after expiry', async () => {
    let time = 0
    let calls = 0
    const search = provider({ now: () => time, cacheTtlMs: 100, fetchFn: async () => { calls++; return reply([match]) } })
    await search('Apple'); await search('APPLE')
    expect(calls).to.equal(1)
    time = 101
    await search('Apple')
    expect(calls).to.equal(2)
    await search('Microsoft'); await search('Apple')
    expect(calls).to.equal(2)
  })
  it('coalesces concurrent identical queries', async () => {
    let calls = 0
    const search = provider({ fetchFn: async () => { calls++; return reply([match]) } })
    await Promise.all([search('Apple'), search('APPLE')])
    expect(calls).to.equal(1)
  })
  for (const response of [reply({}, 429)]) {
    it('handles quota errors and avoids immediate upstream retries', async () => {
      let calls = 0
      let time = 0
      const search = provider({ now: () => time, fetchFn: async () => { calls++; return response } })
      await fails(() => search('a'), 'SEARCH_RATE_LIMITED', 503)
      await fails(() => search('b'), 'SEARCH_RATE_LIMITED', 503)
      expect(calls).to.equal(1)
      time = 60001
      await fails(() => search('b'), 'SEARCH_RATE_LIMITED', 503)
      expect(calls).to.equal(2)
    })
  }
  for (const response of [reply({}, 500), reply(null), reply({})]) {
    it('sanitizes upstream failures and malformed data', async () => {
      await fails(() => provider({ fetchFn: async () => response })('a'), 'SEARCH_UNAVAILABLE', 502)
    })
  }
  it('sanitizes network and JSON errors, and does not cache failures', async () => {
    let calls = 0
    const search = provider({ fetchFn: async () => {
      calls++
      if (calls === 1) throw new Error('URL includes test-only-key')
      if (calls === 2) return { ok: true, json: async () => { throw new Error('test-only-key') } }
      return reply([])
    } })
    await fails(() => search('a'), 'SEARCH_UNAVAILABLE', 502)
    await fails(() => search('a'), 'SEARCH_UNAVAILABLE', 502)
    expect(await search('a')).to.deep.equal([])
  })
  it('aborts slow fetches and returns a safe timeout', async () => {
    const search = provider({ timeoutMs: 5, fetchFn: async (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('test-only-key')))
    }) })
    await fails(() => search('a'), 'SEARCH_TIMEOUT', 504)
  })
})
