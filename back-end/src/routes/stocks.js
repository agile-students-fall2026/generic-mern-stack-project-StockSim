import { createDailyBars } from '../services/alpacaBars.js'
import { Router } from 'express'
import { fileURLToPath } from 'node:url'
import { createDiskCache } from '../services/diskCache.js'
import { createStockQuote, normalizeStockSymbol, StockQuoteError } from '../services/stockQuote.js'
import { createStockHistory, StockHistoryError } from '../services/stockHistory.js'
import { createStockSearch, StockSearchError } from '../services/stockSearch.js'
import { createCompanyProfile, CompanyProfileError } from '../services/companyProfile.js'

const savedCopy = (name) => createDiskCache(fileURLToPath(new URL(`../../.cache/${name}.json`, import.meta.url)))

const dailyBars = createDailyBars()

export const createSavedQuote = () => createStockQuote({ dailyBars, store: savedCopy('alpaca-iex-quotes') })

export function createStocksRouter({ search = createStockSearch(), quote = createSavedQuote(), history = createStockHistory({ dailyBars, store: savedCopy('alpaca-iex-history') }), profile = createCompanyProfile() } = {}) {
  const router = Router()
  router.get('/search', async (req, res, next) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    if (!query || query.length > 100 || [...query].some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) {
      return res.status(400).json({ error: { code: 'INVALID_QUERY', message: 'Provide one non-empty q string of up to 100 characters without control characters.' } })
    }
    try {
      const results = await search(query)
      res.json({ query, results, count: results.length })
    } catch (error) {
      if (error instanceof StockSearchError) {
        return res.status(error.status).json({ error: { code: error.code, message: error.message } })
      }
      next(error)
    }
  })
  router.get('/:symbol/profile', async (req, res, next) => {
    const symbol = normalizeStockSymbol(req.params.symbol)
    if (!symbol) return res.status(400).json({ error: { code: 'INVALID_SYMBOL', message: 'Provide a valid stock symbol.' } })
    try {
      res.json(await profile(symbol))
    } catch (error) {
      if (error instanceof CompanyProfileError) return res.status(error.status).json({ error: { code: error.code, message: error.message } })
      next(error)
    }
  })
  router.get('/:symbol/quote', async (req, res, next) => {
    const symbol = normalizeStockSymbol(req.params.symbol)
    if (!symbol) return res.status(400).json({ error: { code: 'INVALID_SYMBOL', message: 'Provide a valid stock symbol.' } })
    try {
      res.json(await quote(symbol))
    } catch (error) {
      if (error instanceof StockQuoteError) {
        return res.status(error.status).json({ error: { code: error.code, message: error.message } })
      }
      next(error)
    }
  })
  router.get('/:symbol/history', async (req, res, next) => {
    const symbol = normalizeStockSymbol(req.params.symbol)
    if (!symbol) return res.status(400).json({ error: { code: 'INVALID_SYMBOL', message: 'Provide a valid stock symbol.' } })
    try {
      res.json(await history(symbol))
    } catch (error) {
      if (error instanceof StockHistoryError) {
        return res.status(error.status).json({ error: { code: error.code, message: error.message } })
      }
      next(error)
    }
  })
  return router
}
