import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPortfolioHistory, filterPortfolioHistory, loadPortfolioHistories } from '../src/features/market/portfolioHistory.js'

const trades = [
  { symbol: 'AAPL', side: 'buy', shares: 2, totalCents: 20000, date: '2026-12-07T15:00:00Z' },
  { symbol: 'AAPL', side: 'sell', shares: 1, totalCents: 12000, date: '2026-12-09T15:00:00Z' },
]
const account = { holdings: { AAPL: 1 }, cashCents: 992000 }
const histories = { AAPL: [{ date: '2026-12-07', price: 100 }, { date: '2026-12-08', price: 110 }, { date: '2026-12-09', price: 120 }] }

test('reconstructs cash and holdings from trades and daily closing prices', () => {
  assert.deepEqual(buildPortfolioHistory(trades.toReversed(), histories, account), [
    { date: '2026-12-07', value: 10000 }, { date: '2026-12-08', value: 10020 }, { date: '2026-12-09', value: 10040 },
  ])
})

test('does not invent prices for days a held stock has no data', () => {
  const both = [...trades, { symbol: 'MSFT', side: 'buy', shares: 1, totalCents: 5000, date: '2026-12-07T15:00:00Z' }]
  const result = buildPortfolioHistory(both, { ...histories, MSFT: [{ date: '2026-12-07', price: 50 }, { date: '2026-12-09', price: 55 }] }, { holdings: { AAPL: 1, MSFT: 1 }, cashCents: 987000 })
  assert.deepEqual(result.map(point => point.date), ['2026-12-07', '2026-12-09'])
})

test('rejects incomplete trade history rather than presenting an incorrect chart', () => {
  assert.throws(() => buildPortfolioHistory(trades, histories, { ...account, cashCents: 1 }), /incomplete/)
  assert.throws(() => buildPortfolioHistory([trades[1]], histories, account), /incomplete/)
})

test('filters periods by date and handles empty history', () => {
  const points = [{ date: '2026-01-01', value: 1 }, { date: '2026-12-01', value: 2 }, { date: '2026-12-10', value: 3 }]
  assert.deepEqual(filterPortfolioHistory(points, '1W'), [points[2]])
  assert.deepEqual(filterPortfolioHistory(points, 'ALL'), points)
  assert.deepEqual(filterPortfolioHistory([], '1M'), [])
})

test('keeps available chart points when a fully sold symbol is missing history', async () => {
  const soldTrades = [
    trades[0],
    { symbol: 'MSFT', side: 'buy', shares: 1, totalCents: 5000, date: '2026-12-07T16:00:00Z' },
    { symbol: 'MSFT', side: 'sell', shares: 1, totalCents: 6000, date: '2026-12-08T15:00:00Z' },
    trades[1],
  ]
  const soldAccount = { holdings: { AAPL: 1 }, cashCents: 993000 }
  const missing = Object.assign(new Error('not found'), { code: 'HISTORY_NOT_FOUND' })
  const loaded = await loadPortfolioHistories(['AAPL', 'MSFT'], soldAccount, async symbol => {
    if (symbol === 'MSFT') throw missing
    return { points: histories[symbol] }
  })
  assert.deepEqual(loaded, { AAPL: histories.AAPL, MSFT: [] })
  assert.deepEqual(buildPortfolioHistory(soldTrades, loaded, soldAccount), [
    { date: '2026-12-08', value: 10030 }, { date: '2026-12-09', value: 10050 },
  ])
})

test('rethrows non-404 and current-holding history failures', async () => {
  const missing = Object.assign(new Error('not found'), { code: 'HISTORY_NOT_FOUND' })
  const limited = Object.assign(new Error('rate limited'), { code: 'HISTORY_RATE_LIMITED' })
  await assert.rejects(loadPortfolioHistories(['MSFT'], { holdings: {} }, async () => { throw limited }), /rate limited/)
  await assert.rejects(loadPortfolioHistories(['MSFT'], { holdings: { MSFT: 1 } }, async () => { throw missing }), /not found/)
})
