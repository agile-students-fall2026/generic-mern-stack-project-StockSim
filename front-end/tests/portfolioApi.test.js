import test from 'node:test'
import assert from 'node:assert/strict'
import { createPortfolioApi, PortfolioApiError } from '../src/services/portfolioApi.js'

function reply(data, status = 200) {
  return { status, ok: status >= 200 && status < 300, json: async () => data }
}

test('holdings, summary and trades call the right endpoints with cookies', async () => {
  const calls = []
  const api = createPortfolioApi({ fetchFn: async (url, options) => {
    calls.push(`${options.method} ${url} ${options.credentials}`)
    if (url === '/api/holdings') return reply([])
    if (url === '/api/portfolio/summary') return reply({ cash: 10000 })
    if (url === '/api/trades') return reply([])
    throw new Error(`unexpected ${url}`)
  } })

  assert.deepEqual(await api.holdings(), [])
  assert.deepEqual(await api.summary(), { cash: 10000 })
  assert.deepEqual(await api.trades(), [])
  assert.deepEqual(calls, [
    'GET /api/holdings same-origin',
    'GET /api/portfolio/summary same-origin',
    'GET /api/trades same-origin',
  ])
})

test('trade posts the order as JSON and returns the result', async () => {
  let seen
  const api = createPortfolioApi({ fetchFn: async (url, options) => {
    seen = { url, method: options.method, body: JSON.parse(options.body) }
    return reply({ trade: { symbol: 'AAPL' }, cash: 9300 }, 201)
  } })

  const result = await api.trade({ symbol: 'AAPL', side: 'buy', shares: 5 })

  assert.deepEqual(seen, { url: '/api/trades', method: 'POST', body: { symbol: 'AAPL', side: 'buy', shares: 5 } })
  assert.equal(result.cash, 9300)
})

test('the backend error shape becomes a PortfolioApiError', async () => {
  const api = createPortfolioApi({ fetchFn: async () => reply({ error: { code: 'INSUFFICIENT_SHARES', message: 'Not enough shares to sell.' } }, 400) })

  await assert.rejects(api.trade({ symbol: 'AAPL', side: 'sell', shares: 5 }), (error) => {
    assert.ok(error instanceof PortfolioApiError)
    assert.equal(error.status, 400)
    assert.equal(error.code, 'INSUFFICIENT_SHARES')
    assert.equal(error.message, 'Not enough shares to sell.')
    return true
  })
})

test('a network failure is reported without a status', async () => {
  const api = createPortfolioApi({ fetchFn: async () => { throw new TypeError('fetch failed') } })

  await assert.rejects(api.holdings(), { name: 'PortfolioApiError', code: 'NETWORK_ERROR' })
})