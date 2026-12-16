import { useEffect, useState } from 'react'
import { fetchHistory } from './history.js'
import { buildPortfolioHistory, loadPortfolioHistories } from './portfolioHistory.js'

export default function usePortfolioHistory(account, enabled) {
  const [state, setState] = useState({ loading: false, points: [], error: null })
  useEffect(() => {
    if (!enabled || !account) return undefined
    const controller = new AbortController()
    async function load() {
      setState({ loading: true, points: [], error: null })
      try {
        const symbols = [...new Set(account.trades.map(trade => trade.symbol))]
        // The server limits concurrent requests. Sequential loading also avoids rate spikes.
        const histories = await loadPortfolioHistories(symbols, account, symbol => fetchHistory(symbol, controller.signal))
        const points = buildPortfolioHistory(account.trades, histories, account)
        if (!controller.signal.aborted) setState({ loading: false, points, error: null })
      } catch (error) {
        if (!controller.signal.aborted) setState({ loading: false, points: [], error: error.message })
      }
    }
    load()
    return () => controller.abort()
  }, [account, enabled])
  return state
}
