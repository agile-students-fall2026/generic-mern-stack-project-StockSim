import test from 'node:test'
import assert from 'node:assert/strict'
import { formatWatchlistQuote } from '../src/features/market/accountWatchlist.js'

test('shows both the amount and percent from an end-of-day quote', () => {
  assert.equal(formatWatchlistQuote({
    quoteStatus: 'available', price: 180.5, change: -1.2, quote: { changePercent: -0.66 },
  }), 'Closing price 180.5 · Daily change -1.2 / -0.66%')
})

test('distinguishes a zero percent change from an omitted percent', () => {
  const item = { quoteStatus: 'available', price: 180.5, change: 0 }
  assert.equal(formatWatchlistQuote({ ...item, quote: { changePercent: 0 } }),
    'Closing price 180.5 · Daily change 0 / 0%')
  assert.equal(formatWatchlistQuote(item), 'Closing price 180.5 · Daily change 0')
})

test('does not invent a price or daily change', () => {
  assert.equal(formatWatchlistQuote({ quoteStatus: 'unavailable', price: null }),
    'Quote currently unavailable')
  assert.equal(formatWatchlistQuote({ quoteStatus: 'available', price: 180.5 }),
    'Closing price 180.5 · Daily change not provided')
})
