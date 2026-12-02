import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext.js'
import portfolioApi from '../../services/portfolioApi.js'

export default function useDbAccount() {
  const { status } = useAuth()
  const authenticated = status === 'authenticated'
  const [state, setState] = useState({ done: false, account: null, error: null })

  useEffect(() => {
    if (!authenticated) return undefined
    const controller = new AbortController()
    function load() {
      Promise.all([
        portfolioApi.holdings({ signal: controller.signal }),
        portfolioApi.summary({ signal: controller.signal }),
        portfolioApi.trades({ signal: controller.signal }),
      ]).then(([holdings, summary, trades]) => {
        if (controller.signal.aborted) return
        setState({
          done: true,
          error: null,
          account: {
            cashCents: Math.round(summary.cash * 100),
            holdings: Object.fromEntries(holdings.map((holding) => [holding.symbol, holding.shares])),
            watchlist: [],
            trades: trades.map((trade) => ({
              id: trade.id,
              date: trade.createdAt,
              symbol: trade.symbol,
              side: trade.side,
              shares: trade.shares,
              price: trade.price,
              totalCents: Math.round(trade.total * 100),
            })),
          },
        })
      }, (error) => {
        if (controller.signal.aborted) return
        setState({ done: true, account: null, error: error.message })
      })
    }
    load()
    window.addEventListener('stocksim:trades-changed', load)
    return () => {
      controller.abort()
      window.removeEventListener('stocksim:trades-changed', load)
    }
  }, [authenticated])

  return {
    authenticated,
    loading: authenticated && !state.done,
    account: state.account,
    error: state.error,
  }
}