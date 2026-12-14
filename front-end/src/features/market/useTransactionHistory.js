import { useEffect, useState } from 'react'
import portfolioApi from '../../services/portfolioApi.js'

export default function useTransactionHistory() {
  const [state, setState] = useState({ transactions: [], loading: true, error: null })

  useEffect(() => {
    const controller = new AbortController()
    portfolioApi.trades({ signal: controller.signal }).then((trades) => {
      if (controller.signal.aborted) return

      const transactions = trades.map((trade) => ({
        ...trade,
        type: trade.side,
        name: trade.name || trade.symbol,
        date: trade.createdAt,
        executedAt: trade.createdAt ? new Date(trade.createdAt).toLocaleString('en-US') : 'Date unavailable',
        totalCents: Math.round(trade.total * 100),
      }))
      setState({ transactions, loading: false, error: null })
    }).catch((cause) => {
      if (!controller.signal.aborted) {
        setState({ transactions: [], loading: false, error: cause.message })
      }
    })

    return () => controller.abort()
  }, [])

  return state
}
