import { Router } from 'express'

// Mock data for testing only
const mockHoldings = [
  { symbol: 'AAPL', name: 'Apple Inc.', shares: 10, averagePrice: 150 },
  { symbol: 'MSFT', name: 'Microsoft Corp.', shares: 5, averagePrice: 300 },
]

const latestPrices = {
  AAPL: 180,
  MSFT: 310,
}

export function withValues(holdingRows) {
  return holdingRows.map((holding) => {
    const latestPrice = latestPrices[holding.symbol] ?? null
    const marketValue = latestPrice === null ? null : holding.shares * latestPrice
    const gain =
      latestPrice === null || holding.averagePrice === null
        ? null
        : (latestPrice - holding.averagePrice) * holding.shares
    const gainPercent =
      latestPrice === null || !holding.averagePrice
        ? null
        : ((latestPrice - holding.averagePrice) / holding.averagePrice) * 100

    return { ...holding, latestPrice, marketValue, gain, gainPercent }
  })
}

export function getHoldings() {
  return withValues(mockHoldings)
}

export function createHoldingsRouter({ store, getAuthenticatedUserId } = {}) {
  const router = Router()

  router.get('/', async (req, res, next) => {
    if (!store) {
      res.json(getHoldings())
      return
    }
    try {
      const rows = await store.list(getAuthenticatedUserId(req))
      res.json(withValues(rows))
    } catch (error) {
      next(error)
    }
  })

  return router
}