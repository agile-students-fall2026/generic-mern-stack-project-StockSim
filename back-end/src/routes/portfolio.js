import { Router } from 'express'
import { getHoldings, withValues } from './holdings.js'

// Mock account values for testing only
const startingCash = 10000
const cash = 7000

export function summarize(holdingsList, cashAmount) {
  const hasMissingPrice = holdingsList.some((holding) => holding.marketValue === null)

  const holdingsValue = hasMissingPrice
    ? null
    : holdingsList.reduce((sum, holding) => sum + holding.marketValue, 0)
  const totalValue = holdingsValue === null ? null : cashAmount + holdingsValue
  const profitLoss = totalValue === null ? null : totalValue - startingCash
  const returnPercent = profitLoss === null ? null : (profitLoss / startingCash) * 100

  return { holdingsValue, cash: cashAmount, totalValue, profitLoss, returnPercent }
}

function getPortfolioSummary() {
  return summarize(getHoldings(), cash)
}

export function createPortfolioRouter({ store, getAuthenticatedUserId } = {}) {
  const router = Router()

  router.get('/summary', async (req, res, next) => {
    if (!store) {
      res.json(getPortfolioSummary())
      return
    }
    try {
      const userId = getAuthenticatedUserId(req)
      const rows = await store.list(userId)
      const cashAmount = await store.cash(userId)
      res.json(summarize(withValues(rows), cashAmount))
    } catch (error) {
      next(error)
    }
  })

  return router
}