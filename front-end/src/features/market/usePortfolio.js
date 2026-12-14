import { usePractice } from './PracticeContext.js'
import useDbAccount from './useDbAccount.js'
import useMarket from './useMarket.js'
import useHeldQuotes from './useHeldQuotes.js'
import { selectDailyMovement, selectHoldingDailyMovement, selectPortfolio, selectTransactions, withQuotedStocks } from './portfolio.js'

export default function usePortfolio() {
  const { account: practiceAccount } = usePractice()
  const db = useDbAccount()
  const account = (db.authenticated && db.account) || practiceAccount
  const market = useMarket()
  const outside = market.loading ? [] : Object.keys(account.holdings)
    .filter((symbol) => account.holdings[symbol] > 0 && !market.stocks.some((stock) => stock.symbol === symbol))
    .sort()
  const quotes = useHeldQuotes(outside)
  const stocks = withQuotedStocks(market.stocks, quotes.prices)
  const values = selectPortfolio(account, stocks)
  const holdings = values.holdings.map(holding => ({ ...holding, dailyMovement: selectHoldingDailyMovement(holding.shares, quotes.quotes[holding.symbol]) }))
  const loading = market.loading || quotes.loading || (db.authenticated && db.loading)
  const reason = Object.values(quotes.errors)[0] ?? ''
  const error = (db.authenticated && db.error) || market.error || (!loading && values.unpricedSymbols.length
    ? `Prices are unavailable for ${values.unpricedSymbols.join(', ')}. Your saved holdings have not changed. ${reason}`.trim()
    : null)
  return {
      ...market,
      loading,
      ...values,
      holdings,
      error,
      account,
      dailyMovement: selectDailyMovement(account, quotes.quotes),
      transactions: selectTransactions(account, stocks),
  }
}