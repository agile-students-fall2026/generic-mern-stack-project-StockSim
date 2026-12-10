import { strict as assert } from 'node:assert'
import { describe, it } from 'mocha'
import { createAlpacaClient } from '../src/services/alpacaClient.js'

describe('Alpaca client', () => {
  it('sends credentials in headers to an allowed endpoint', async () => {
    let options
    const client = createAlpacaClient({ apiKey: 'key', apiSecret: 'secret', fetchFn: async (url, opts) => {
      assert.equal(url.hostname, 'paper-api.alpaca.markets')
      options = opts
      return { ok: true, json: async () => ({ symbol: 'AAPL' }) }
    } })
    assert.deepEqual(await client('https://paper-api.alpaca.markets/v2/assets/AAPL'), { symbol: 'AAPL' })
    assert.equal(options.headers['APCA-API-KEY-ID'], 'key')
    assert.equal(options.headers['APCA-API-SECRET-KEY'], 'secret')
    assert.equal(options.redirect, 'error')
  })

  it('does not send credentials to an untrusted host', async () => {
    let called = false
    const client = createAlpacaClient({ apiKey: 'key', apiSecret: 'secret', fetchFn: async () => { called = true } })
    await assert.rejects(client('https://data.alpaca.markets.example.com/'), { code: 'INVALID_ENDPOINT' })
    assert.equal(called, false)
  })

  it('reports missing credentials and rate limits without exposing secrets', async () => {
    const missing = createAlpacaClient({ apiKey: '', apiSecret: '' })
    await assert.rejects(missing('https://data.alpaca.markets/v2/stocks/bars'), { code: 'NOT_CONFIGURED' })
    const limited = createAlpacaClient({ apiKey: 'key', apiSecret: 'secret', fetchFn: async () => ({ status: 429 }) })
    await assert.rejects(limited('https://data.alpaca.markets/v2/stocks/bars'), { code: 'RATE_LIMITED' })
  })
})
