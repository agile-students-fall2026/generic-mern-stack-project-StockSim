import { AlpacaError, createAlpacaClient } from './alpacaClient.js'

const easternClock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', hourCycle: 'h23',
})

export function createDailyBars({ now = Date.now, ...options } = {}) {
  const request = createAlpacaClient(options)
  const pending = new Map()
  const cache = new Map()
  async function load(symbol) {
    const time = now()
    const parts = Object.fromEntries(easternClock.formatToParts(time).map(({ type, value }) => [type, value]))
    const today = `${parts.year}-${parts.month}-${parts.day}`
    const url = new URL('https://data.alpaca.markets/v2/stocks/bars')
    url.search = new URLSearchParams({
      symbols: symbol, timeframe: '1Day', adjustment: 'raw', feed: 'iex', sort: 'desc',
      start: new Date(time - 365 * 86400000).toISOString(), limit: '101',
    })
    const points = new Map()
    const tokens = new Set()
    do {
      const page = await request(url)
      if (!page?.bars || typeof page.bars !== 'object' || Array.isArray(page.bars)) throw new AlpacaError('UNAVAILABLE')
      const rows = page.bars[symbol] ?? []
      if (!Array.isArray(rows)) throw new AlpacaError('UNAVAILABLE')
      let validRows = 0
      for (const row of rows) {
        const date = row?.t?.slice?.(0, 10)
        if (!date || !Number.isFinite(Date.parse(row.t)) || new Date(row.t).toISOString().slice(0, 10) !== date) continue
        if (!Number.isFinite(row.c) || row.c <= 0) continue
        validRows++
        // Allow time for the closing bar to settle, including on early-close days.
        if (date > today || (date === today && Number(parts.hour) < 20)) continue
        points.set(date, row.c)
      }
      if (rows.length && !validRows) throw new AlpacaError('UNAVAILABLE')
      if (!page.next_page_token || points.size >= 100) break
      if (tokens.has(page.next_page_token)) throw new AlpacaError('UNAVAILABLE')
      tokens.add(page.next_page_token)
      url.searchParams.set('page_token', page.next_page_token)
    } while (points.size < 100)
    if (!points.size) throw new AlpacaError('NOT_FOUND')
    return [...points].sort(([a], [b]) => a.localeCompare(b)).slice(-100).map(([date, price]) => ({ date, price }))
  }
  return async symbol => {
    const saved = cache.get(symbol)
    if (saved?.expires > now()) return saved.points
    if (!pending.has(symbol)) {
      pending.set(symbol, load(symbol).then(points => {
        cache.set(symbol, { points, expires: now() + 900000 })
        if (cache.size > 100) cache.delete(cache.keys().next().value)
        return points
      }).finally(() => pending.delete(symbol)))
    }
    return pending.get(symbol)
  }
}
