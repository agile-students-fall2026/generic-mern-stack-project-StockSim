import { createDailyBars } from './alpacaBars.js'

const errors = {
  QUOTE_NOT_FOUND: [404, 'No quote is available for this symbol.'],
  QUOTE_NOT_CONFIGURED: [503, 'Stock quotes are not configured.'],
  QUOTE_RATE_LIMITED: [503, 'Stock quotes are temporarily rate limited. Try again later.'],
  QUOTE_BUSY: [503, 'Stock quotes are temporarily busy. Try again later.'],
  QUOTE_TIMEOUT: [504, 'Stock quote request timed out. Try again later.'],
  QUOTE_UNAVAILABLE: [502, 'Stock quote is temporarily unavailable.'],
}

export class StockQuoteError extends Error {
  constructor(code) {
    const [status, message] = errors[code]
    super(message)
    this.code = code
    this.status = status
  }
}

export function normalizeStockSymbol(value) {
  const symbol = typeof value === 'string' ? value.trim().toUpperCase() : ''
  return /^[A-Z0-9][A-Z0-9.^-]{0,23}$/.test(symbol) ? symbol : null
}

export function createStockQuote({
  apiKey = process.env.ALPACA_API_KEY,
  apiSecret = process.env.ALPACA_API_SECRET,
  fetchFn = globalThis.fetch,
  now = Date.now,
  timeoutMs = 15000,
  store = null,
  dailyBars = createDailyBars({ apiKey, apiSecret, fetchFn, timeoutMs, now }),
} = {}) {
  const cache = new Map()
  const pending = new Map()
  let limitedUntil = 0

  async function load(symbol) {
    try {
      const points = await dailyBars(symbol)
      const latest = points.at(-1)
      const previous = points.at(-2)
      const delta = previous ? latest.price - previous.price : null
      return {
        symbol, price: latest.price, change: previous ? Number(delta.toFixed(8)) : null,
        changePercent: previous ? Number((100 * delta / previous.price).toFixed(4)) : null,
        tradingDate: latest.date, quoteTimestamp: null, fetchedAt: new Date(now()).toISOString(), dataTiming: 'end_of_day',
      }
    } catch (error) {
      if (error.code === 'RATE_LIMITED') limitedUntil = now() + 60000
      const code = `QUOTE_${error.code}`
      throw new StockQuoteError(Object.hasOwn(errors, code) ? code : 'QUOTE_UNAVAILABLE')
    }
  }

  return async symbol => {
    if (!apiKey?.trim() || !apiSecret?.trim()) throw new StockQuoteError('QUOTE_NOT_CONFIGURED')
    let cached = cache.get(symbol)
    if (!cached) {
      const saved = store?.get(symbol)
      if (saved?.value?.symbol === symbol && saved.value.dataTiming === 'end_of_day' && saved.value.price > 0) cached = saved
    }
    if (cached?.expires > now()) {
      if (cached.value === null) throw new StockQuoteError('QUOTE_NOT_FOUND')
      return cached.value
    }
    if (cached) cache.delete(symbol)
    if (pending.has(symbol)) return pending.get(symbol)
    if (limitedUntil > now()) throw new StockQuoteError('QUOTE_RATE_LIMITED')
    if (pending.size >= 3) throw new StockQuoteError('QUOTE_BUSY')
    function remember(value, ttl) {
      const entry = { value, expires: now() + ttl }
      cache.set(symbol, entry)
      if (value) store?.set(symbol, entry)
      if (cache.size > 100) cache.delete(cache.keys().next().value)
    }
    const promise = load(symbol).then(value => {
      remember(value, 900000)
      return value
    }).catch(error => {
      if (error.code === 'QUOTE_NOT_FOUND') remember(null, 60000)
      throw error
    }).finally(() => pending.delete(symbol))
    pending.set(symbol, promise)
    return promise
  }
}
