import { useEffect, useState } from 'react'
import { fetchHistory } from './history.js'
import { buildPortfolioHistory } from './portfolioHistory.js'

export default function usePortfolioHistory(account, enabled) {
  const [state, setState] = useState({ loading: false, points: [], error: null })
  useEffect(() => {
    if (!enabled || !account) return undefined
    const controller = new AbortController()
    async function load() {
      setState({ loading: true, points: [], error: null })
      try {
        const symbols = [...new Set(account.trades.map(trade => trade.symbol))]
        const histories = {}
        // The server limits concurrent requests. Sequential loading also avoids rate spikes.
        for (const symbol of symbols) histories[symbol] = (await fetchHistory(symbol, controller.signal)).points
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
