import { Router } from 'express'
import { body } from 'express-validator'
import { handleValidationErrors } from '../validation/result.js'
import { TradeError } from '../stores/mongoHoldingStore.js'

export function createTradesRouter({ store, quote, getAuthenticatedUserId }) {
  const router = Router()
  router.get('/', async (req, res, next) => {
    try {
      const trades = await store.listTrades(getAuthenticatedUserId(req))
      res.json(trades)
    } catch (error) {
      next(error)
    }
  })

  router.post('/',
    body('symbol').isString().trim().isLength({ min: 1, max: 12 }).matches(/^[A-Za-z.]+$/),
    body('side').isIn(['buy', 'sell']),
    body('shares').isInt({ min: 1, max: 1000000 }).toInt(),
    handleValidationErrors,
    async (req, res, next) => {
      try {
        const userId = getAuthenticatedUserId(req)
        const symbol = req.body.symbol.trim().toUpperCase()
        const quoteData = await quote(symbol)
        const result = await store.applyTrade(userId, {
          symbol,
          name: symbol,
          side: req.body.side,
          shares: req.body.shares,
          price: quoteData.price,
        })
        res.status(201).json(result)
      } catch (error) {
        if (error instanceof TradeError) {
          res.status(400).json({ error: { code: error.code, message: error.message } })
          return
        }
        if (error.code === 'QUOTE_NOT_FOUND') {
          res.status(404).json({ error: { code: 'QUOTE_NOT_FOUND', message: 'No quote available for that symbol.' } })
          return
        }
        if (typeof error.code === 'string' && error.code.startsWith('QUOTE_')) {
          res.status(502).json({ error: { code: error.code, message: 'Stock quotes are temporarily unavailable.' } })
          return
        }
        next(error)
      }
    })

  return router
}