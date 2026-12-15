import { describe, it } from 'mocha'
import assert from 'node:assert/strict'
import express from 'express'
import request from 'supertest'
import { createCompanyProfile } from '../src/services/companyProfile.js'
import { createStocksRouter } from '../src/routes/stocks.js'

const reply = (body, status = 200) => ({ ok: status === 200, status, json: async () => body })
const apple = { symbol: 'AAPL', companyName: 'Apple Inc.', description: 'Makes devices.', industry: 'Technology', website: 'https://apple.com' }

describe('company profile', () => {
  it('normalizes the response, caches results and coalesces concurrent requests', async () => {
    let calls = 0
    let time = 0
    const profile = createCompanyProfile({ apiKey: 'secret', now: () => time, cacheTtlMs: 100, fetchFn: async (url, options) => {
      calls++
      assert.equal(url.origin, 'https://financialmodelingprep.com')
      assert.equal(url.searchParams.get('symbol'), 'AAPL')
      assert.equal(options.redirect, 'error')
      return reply([apple])
    } })
    const [first, second] = await Promise.all([profile('AAPL'), profile('AAPL')])
    assert.deepEqual(first, { symbol: 'AAPL', name: 'Apple Inc.', description: 'Makes devices.', sector: null, industry: 'Technology', exchange: null, website: 'https://apple.com/', country: null })
    assert.deepEqual(first, second)
    await profile('AAPL')
    assert.equal(calls, 1)
    time = 101
    await profile('AAPL')
    assert.equal(calls, 2)
  })

  it('rejects unsafe websites and reports missing profiles', async () => {
    const profile = createCompanyProfile({ apiKey: 'secret', fetchFn: async () => reply([{ ...apple, website: 'javascript:alert(1)' }]) })
    assert.equal((await profile('AAPL')).website, null)
    await assert.rejects(createCompanyProfile({ apiKey: 'secret', fetchFn: async () => reply([]) })('AAPL'), { code: 'PROFILE_NOT_FOUND' })
    await assert.rejects(createCompanyProfile({ apiKey: '' })('AAPL'), { code: 'PROFILE_NOT_CONFIGURED' })
  })

  it('sanitizes provider failures, handles rate limits and timeouts', async () => {
    let calls = 0
    const limited = createCompanyProfile({ apiKey: 'secret', fetchFn: async () => { calls++; return reply({}, 429) } })
    await assert.rejects(limited('AAPL'), { code: 'PROFILE_RATE_LIMITED' })
    await assert.rejects(limited('MSFT'), { code: 'PROFILE_RATE_LIMITED' })
    assert.equal(calls, 1)
    const failed = createCompanyProfile({ apiKey: 'secret', fetchFn: async () => { throw Error('secret') } })
    await assert.rejects(failed('AAPL'), { code: 'PROFILE_UNAVAILABLE', message: 'Company information is temporarily unavailable.' })
    const slow = createCompanyProfile({ apiKey: 'secret', timeoutMs: 5, fetchFn: async (_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason))) })
    await assert.rejects(slow('AAPL'), { code: 'PROFILE_TIMEOUT' })
  })

  it('mounts the profile route and normalizes symbols', async () => {
    const app = express().use('/api/stocks', createStocksRouter({ profile: async symbol => ({ symbol, name: 'Apple' }) }))
    const result = await request(app).get('/api/stocks/aapl/profile').expect(200)
    assert.equal(result.body.symbol, 'AAPL')
    await request(app).get('/api/stocks/a%20b/profile').expect(400)
  })
})
