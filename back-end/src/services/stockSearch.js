import { createAlpacaClient } from './alpacaClient.js'

const messages = {
  SEARCH_NOT_CONFIGURED: 'Stock search is not configured.',
  SEARCH_RATE_LIMITED: 'Stock search is temporarily rate limited. Try again later.',
  SEARCH_TIMEOUT: 'Stock search timed out. Try again later.',
  SEARCH_UNAVAILABLE: 'Stock search is temporarily unavailable.',
}

export class StockSearchError extends Error {
  constructor(code, status) {
    super(messages[code])
    this.code = code
    this.status = status
  }
}

export function createStockSearch({ now = Date.now, cacheTtlMs = 300000, timeoutMs = 10000, ...options } = {}) {
  const request = createAlpacaClient({ ...options, timeoutMs })
  let catalog
  let expires = 0
  let pending
  let limitedUntil = 0

  async function refresh() {
    try {
      const rows = await request('https://paper-api.alpaca.markets/v2/assets?status=active&asset_class=us_equity')
      if (!Array.isArray(rows)) throw new Error('Invalid catalog')
      const unique = new Map()
      for (const asset of rows) {
        if (typeof asset?.symbol !== 'string' || typeof asset.name !== 'string' || !asset.name.trim()) continue
        if (!asset.tradable || asset.status !== 'active' || asset.class !== 'us_equity') continue
        unique.set(asset.symbol, { symbol: asset.symbol, name: asset.name, type: 'Equity', region: 'United States', currency: 'USD' })
      }
      catalog = [...unique.values()]
      expires = now() + cacheTtlMs
    } catch (error) {
      const status = { RATE_LIMITED: 503, TIMEOUT: 504, NOT_CONFIGURED: 503 }[error.code]
      if (error.code === 'RATE_LIMITED') limitedUntil = now() + 60000
      throw new StockSearchError(status ? `SEARCH_${error.code}` : 'SEARCH_UNAVAILABLE', status || 502)
    }
  }

  return async query => {
    if (limitedUntil > now()) throw new StockSearchError('SEARCH_RATE_LIMITED', 503)
    if (!catalog || expires <= now()) {
      pending ??= refresh().finally(() => { pending = null })
      await pending
    }
    const term = query.trim().toLowerCase()
    const matches = catalog.filter(asset => asset.symbol.toLowerCase().includes(term) || asset.name.toLowerCase().includes(term))
    const rank = asset => asset.symbol.toLowerCase() === term ? 0 : asset.symbol.toLowerCase().startsWith(term) ? 1 : 2
    return matches.sort((a, b) => rank(a) - rank(b) || a.symbol.localeCompare(b.symbol)).slice(0, 50)
  }
}
