import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyAccount, executeTrade } from '../src/features/market/practice.js'
import { selectDailyMovement, selectHoldingDailyMovement, selectPortfolio, selectTransactions, withinTransactionRange, withQuotedStocks } from '../src/features/market/portfolio.js'

const nova = { symbol: 'NOVA', name: 'Nova Labs', price: 125 }
const date = '2026-11-04T12:00:00.000Z'

test('portfolio starts with the trading account cash and no sample holdings', () => {
  const view = selectPortfolio(emptyAccount, [nova])
  assert.deepEqual(view.holdings, [])
  assert.equal(view.portfolio.cash, 10000)
  assert.equal(view.portfolio.totalValue, 10000)
  assert.equal(view.portfolio.changeAmount, 0)
  assert.deepEqual(selectTransactions(emptyAccount, [nova]), [])
})

test('buy, partial sell, reload and full sell stay consistent across portfolio and history', () => {
  const bought = executeTrade(emptyAccount, nova, 'buy', 2, 'buy-1', date)
  const restored = JSON.parse(JSON.stringify(bought))
  const before = JSON.stringify(restored)
  let view = selectPortfolio(restored, [nova])
  assert.equal(view.portfolio.cash, 9750)
  assert.equal(view.holdingsValue, 250)
  assert.equal(view.portfolio.totalValue, 10000)
  assert.equal(view.holdings[0].symbol, 'NOVA')
  assert.equal(view.holdings[0].averagePrice, 125)
  assert.equal(view.holdings[0].shares, 2)
  assert.equal(JSON.stringify(restored), before)

  const soldOne = executeTrade(restored, nova, 'sell', 1, 'sell-1', date)
  view = selectPortfolio(soldOne, [nova])
  assert.equal(view.portfolio.cash, 9875)
  assert.equal(view.holdingsValue, 125)
  assert.equal(view.holdings[0].shares, 1)
  assert.equal(view.holdings[0].averagePrice, 125)

  const soldAll = executeTrade(soldOne, nova, 'sell', 1, 'sell-2', date)
  view = selectPortfolio(soldAll, [nova])
  assert.deepEqual(view.holdings, [])
  assert.equal(view.portfolio.cash, 10000)
  assert.equal(view.portfolio.totalValue, 10000)
  const transactions = selectTransactions(soldAll, [nova])
  assert.deepEqual(transactions.map((trade) => trade.id), ['sell-2', 'sell-1', 'buy-1'])
  assert.equal(transactions[0].type, 'sell')
  assert.equal(transactions[0].name, 'Nova Labs')
  assert.equal(transactions[0].totalCents, 12500)
})

test('weighted purchase price survives partial sales and total return includes realized gains', () => {
  let account = executeTrade(emptyAccount, { ...nova, price: 10 }, 'buy', 2, 'a', date)
  account = executeTrade(account, { ...nova, price: 20 }, 'buy', 2, 'b', date)
  account = executeTrade(account, { ...nova, price: 30 }, 'sell', 1, 'c', date)
  const view = selectPortfolio(account, [{ ...nova, price: 30 }])
  assert.equal(view.holdings[0].averagePrice, 15)
  assert.equal(view.holdings[0].shares, 3)
  assert.equal(view.portfolio.cash, 9970)
  assert.equal(view.holdingsValue, 90)
  assert.equal(view.portfolio.totalValue, 10060)
  assert.equal(view.portfolio.changeAmount, 60)
  assert.equal(view.portfolio.changePercent, 0.6)
})

test('multiple stocks use current market quotes and omit zero-share positions', () => {
  const pine = { symbol: 'PINE', name: 'Pine Energy', price: 88 }
  let account = executeTrade(emptyAccount, nova, 'buy', 2, 'a', date)
  account = executeTrade(account, pine, 'buy', 3, 'b', date)
  const view = selectPortfolio(account, [nova, { ...pine, price: 90 }])
  assert.equal(view.portfolio.cash, 9486)
  assert.equal(view.holdingsValue, 520)
  assert.equal(view.portfolio.totalValue, 10006)
  assert.equal(view.portfolio.changeAmount, 6)
})

test('missing quotes or missing purchase history never invent a valuation or cost basis', () => {
  const account = { ...emptyAccount, holdings: { MISSING: 2, NOVA: 0 } }
  const missing = selectPortfolio(account, [nova])
  assert.deepEqual(missing.unpricedSymbols, ['MISSING'])
  assert.equal(missing.portfolio.totalValue, null)
  assert.equal(missing.holdingsValue, null)
  assert.equal(missing.holdings[0].averagePrice, null)
  const noLedger = selectPortfolio({ ...emptyAccount, holdings: { NOVA: 2 } }, [nova])
  assert.equal(noLedger.holdings[0].averagePrice, null)
})

test('transaction date filters follow the current date, exclude future dates and retain ALL', () => {
  const now = new Date('2026-12-15T12:00:00Z')
  assert.equal(withinTransactionRange('2026-12-10T12:00:00Z', '1M', now), true)
  assert.equal(withinTransactionRange('2026-11-01T12:00:00Z', '1M', now), false)
  assert.equal(withinTransactionRange('2026-11-01T12:00:00Z', '3M', now), true)
  assert.equal(withinTransactionRange('2026-12-16T12:00:00Z', '1M', now), false)
  assert.equal(withinTransactionRange('invalid', '1M', now), false)
  assert.equal(withinTransactionRange('2026-01-01T12:00:00Z', 'ALL', now), true)
})

test('holdings outside the practice market are valued only from fetched quotes', () => {
  const aapl = { symbol: 'AAPL', name: 'AAPL', price: 200 }
  const bought = executeTrade(emptyAccount, aapl, 'buy', 2, 'a', date)
  const without = selectPortfolio(bought, withQuotedStocks([nova], {}))
  assert.deepEqual(without.unpricedSymbols, ['AAPL'])
  assert.equal(without.portfolio.totalValue, null)
  const view = selectPortfolio(bought, withQuotedStocks([nova], { AAPL: 210 }))
  assert.deepEqual(view.unpricedSymbols, [])
  assert.equal(view.holdingsValue, 420)
  assert.equal(view.portfolio.totalValue, 10020)
  assert.equal(view.holdings[0].averagePrice, 200)
  assert.deepEqual(withQuotedStocks([nova], { NOVA: 1 }), [nova])
})


test('daily movement uses current shares, previous closing prices and cash', () => {
  const account = { ...emptyAccount, cashCents: 900000, holdings: { AAPL: 2, MSFT: 3 } }
  const result = selectDailyMovement(account, {
    AAPL: { price: 105, change: 5, tradingDate: '2026-12-11' },
    MSFT: { price: 48, change: -2, tradingDate: '2026-12-11' },
  })
  assert.equal(result.amount, 4)
  assert.equal(result.percent, 4 / 9350 * 100)
  assert.equal(result.tradingDate, '2026-12-11')
})

test('daily movement avoids partial or inconsistent results', () => {
  const account = { ...emptyAccount, holdings: { AAPL: 1, MSFT: 1 } }
  const quote = { price: 100, change: 0, tradingDate: '2026-12-11' }
  assert.equal(selectDailyMovement(account, { AAPL: quote }), null)
  assert.equal(selectDailyMovement(account, { AAPL: quote, MSFT: { ...quote, change: null } }), null)
  assert.equal(selectDailyMovement(account, { AAPL: quote, MSFT: { ...quote, tradingDate: '2026-12-10' } }), null)
  assert.equal(selectDailyMovement(account, { AAPL: quote, MSFT: quote }).amount, 0)
  assert.equal(selectDailyMovement(emptyAccount, {}).amount, 0)
})


test('individual holding daily movement uses the owned shares and prior close', () => {
  assert.deepEqual(selectHoldingDailyMovement(3, { price: 105, change: 5, tradingDate: '2026-12-11' }), { amount: 15, percent: 5, tradingDate: '2026-12-11' })
  assert.equal(selectHoldingDailyMovement(2, { price: 48, change: -2, tradingDate: '2026-12-11' }).amount, -4)
  assert.equal(selectHoldingDailyMovement(2, { price: 48, change: null, tradingDate: '2026-12-11' }), null)
  assert.equal(selectHoldingDailyMovement(0, { price: 48, change: 1, tradingDate: '2026-12-11' }), null)
})


test('daily portfolio movement reports an overall loss with the correct sign and cash-weighted percentage', () => {
  const account = { ...emptyAccount, cashCents: 50000, holdings: { UP: 1, DOWN: 4 } }
  const movement = selectDailyMovement(account, {
    UP: { price: 22, change: 2, tradingDate: '2026-12-11' },
    DOWN: { price: 45, change: -5, tradingDate: '2026-12-11' },
  })
  assert.equal(movement.amount, -18)
  assert.equal(movement.percent, -18 / 720 * 100)
})

test('daily calculations ignore sold-out positions and leave account and quotes unchanged', () => {
  const account = { ...emptyAccount, holdings: { HELD: 2, SOLD: 0 } }
  const quotes = { HELD: { price: 12, change: 2, tradingDate: '2026-12-11' } }
  const before = JSON.parse(JSON.stringify({ account, quotes }))
  assert.equal(selectDailyMovement(account, quotes).amount, 4)
  assert.deepEqual({ account, quotes }, before)
})

test('daily calculation rejects invalid prices, changes, share counts, and missing dates', () => {
  const quote = { price: 100, change: 5, tradingDate: '2026-12-11' }
  for (const invalid of [null, { ...quote, price: 0 }, { ...quote, price: -1 }, { ...quote, price: NaN },
    { ...quote, change: Infinity }, { ...quote, change: 100 }, { ...quote, tradingDate: null }]) {
    assert.equal(selectHoldingDailyMovement(1, invalid), null)
    assert.equal(selectDailyMovement({ ...emptyAccount, holdings: { AAPL: 1 } }, { AAPL: invalid }), null)
  }
  for (const shares of [0, -1, Infinity, NaN]) assert.equal(selectHoldingDailyMovement(shares, quote), null)
})

test('daily movement handles unchanged prices and fractional price changes', () => {
  const zero = selectHoldingDailyMovement(4, { price: 20, change: 0, tradingDate: '2026-12-11' })
  assert.deepEqual(zero, { amount: 0, percent: 0, tradingDate: '2026-12-11' })
  const result = selectHoldingDailyMovement(3, { price: 10.03, change: 0.02, tradingDate: '2026-12-11' })
  assert.ok(Math.abs(result.amount - 0.06) < 1e-10)
  assert.ok(Math.abs(result.percent - 0.02 / 10.01 * 100) < 1e-10)
})

test('daily movement covers a fully invested account without dividing by cash', () => {
  const account = { ...emptyAccount, cashCents: 0, holdings: { AAPL: 2 } }
  const movement = selectDailyMovement(account, { AAPL: { price: 110, change: 10, tradingDate: '2026-12-11' } })
  assert.equal(movement.amount, 20)
  assert.equal(movement.percent, 10)
})
