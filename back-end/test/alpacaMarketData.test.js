import { describe, it } from 'mocha'
import assert from 'node:assert/strict'
import { createDailyBars } from '../src/services/alpacaBars.js'
import { createStockQuote } from '../src/services/stockQuote.js'
import { createStockHistory } from '../src/services/stockHistory.js'

describe('Alpaca chart and quote', () => {
  it('shares paginated data and omits the open session from both responses', async () => {
    const now = () => Date.parse('2026-12-10T15:00:00Z')
    const tokens = []
    const options = { apiKey: 'key', apiSecret: 'secret', now }
    const dailyBars = createDailyBars({ ...options, fetchFn: async url => {
      const token = url.searchParams.get('page_token')
      tokens.push(token)
      const body = token
        ? { bars: { AAPL: [{ t: '2026-12-08T05:00:00Z', c: 100 }] } }
        : { bars: { AAPL: [{ t: '2026-12-10T05:00:00Z', c: 180 }, { t: '2026-12-09T05:00:00Z', c: 110 }] }, next_page_token: 'next' }
      return { ok: true, json: async () => body }
    } })
    const quote = createStockQuote({ ...options, dailyBars })
    const history = createStockHistory({ ...options, dailyBars })
    const [value, chart] = await Promise.all([quote('AAPL'), history('AAPL')])
    assert.deepEqual(tokens, [null, 'next'])
    assert.deepEqual(chart.points.at(-1), { date: value.tradingDate, price: value.price })
    assert.equal(value.price, 110)
    assert.equal(value.changePercent, 10)
  })
})
