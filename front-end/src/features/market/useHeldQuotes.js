import { useEffect, useState } from 'react'
import { fetchQuote } from './quotes.js'

export default function useHeldQuotes(symbols) {
  const key = symbols.join(',')
  const [state, setState] = useState({ key: '', prices: {}, quotes: {}, errors: {} })

  useEffect(() => {
    if (!key) return undefined
    const controller = new AbortController()
    async function load() {
      const prices = {}
      const quotes = {}
      const errors = {}
      for (const symbol of key.split(',')) {
        try {
          const quote = await fetchQuote(symbol, controller.signal)
          quotes[symbol] = quote
          prices[symbol] = quote.price
        } catch (error) {
          if (error.name === 'AbortError') return
          errors[symbol] = error.message
        }
      }
      setState({ key, prices, quotes, errors })
    }
    load()
    return () => controller.abort()
  }, [key])

  const ready = state.key === key
  return { loading: Boolean(key) && !ready, prices: ready ? state.prices : {}, quotes: ready ? state.quotes : {}, errors: ready ? state.errors : {} }
}