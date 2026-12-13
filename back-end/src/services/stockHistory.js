import { createDailyBars } from './alpacaBars.js'

const errors = {
  HISTORY_NOT_FOUND: [404, 'No price history is available for this symbol.'],
  HISTORY_NOT_CONFIGURED: [503, 'Price history is not configured.'],
  HISTORY_RATE_LIMITED: [503, 'Price history is temporarily rate limited. Try again later.'],
  HISTORY_BUSY: [503, 'Price history is temporarily busy. Try again later.'],
  HISTORY_TIMEOUT: [504, 'Price history request timed out. Try again later.'],
  HISTORY_UNAVAILABLE: [502, 'Price history is temporarily unavailable.'],
}

export class StockHistoryError extends Error {
  constructor(code) {
    const [status, message] = errors[code]
    super(message)
    this.code = code
    this.status = status
  }
}

export function createStockHistory({
  apiKey = process.env.ALPACA_API_KEY,
  apiSecret = process.env.ALPACA_API_SECRET,
  fetchFn = globalThis.fetch,
  now = Date.now,
  timeoutMs = 15000,
  cacheTtlMs = 6 * 60 * 60 * 1000,
  store = null,
  dailyBars = createDailyBars({ apiKey, apiSecret, fetchFn, timeoutMs, now }),
} = {}) {
  const cache = new Map()
  const pending = new Map()
  let limitedUntil = 0

  async function load(symbol) {
    try {
      const points = await dailyBars(symbol)
      return { symbol, dataTiming: 'end_of_day', points, fetchedAt: new Date(now()).toISOString() }
    } catch (error) {
      if (error.code === 'RATE_LIMITED') limitedUntil = now() + 60000
      const code = `HISTORY_${error.code}`
      throw new StockHistoryError(Object.hasOwn(errors, code) ? code : 'HISTORY_UNAVAILABLE')
    }
  }

  return async symbol => {
    if (!apiKey?.trim() || !apiSecret?.trim()) throw new StockHistoryError('HISTORY_NOT_CONFIGURED')
    let cached = cache.get(symbol)
    if (!cached) {
      const saved = store?.get(symbol)
      if (saved?.value?.symbol === symbol && saved.value.dataTiming === 'end_of_day' && Array.isArray(saved.value.points)) cached = saved
    }
    if (cached?.expires > now()) return cached.value
    if (cached) cache.delete(symbol)
    if (pending.has(symbol)) return pending.get(symbol)
    if (limitedUntil > now()) throw new StockHistoryError('HISTORY_RATE_LIMITED')
    if (pending.size >= 3) throw new StockHistoryError('HISTORY_BUSY')
    const promise = load(symbol).then(value => {
      const entry = { value, expires: now() + cacheTtlMs }
      cache.set(symbol, entry)
      store?.set(symbol, entry)
      if (cache.size > 100) cache.delete(cache.keys().next().value)
      return value
    }).finally(() => pending.delete(symbol))
    pending.set(symbol, promise)
    return promise
  }
}