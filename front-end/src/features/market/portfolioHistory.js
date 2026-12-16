const tradingDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' })

export async function loadPortfolioHistories(symbols, account, loadHistory) {
  const histories = {}
  for (const symbol of symbols) {
    try {
      histories[symbol] = (await loadHistory(symbol)).points
    } catch (error) {
      if (error.name === 'AbortError' || error.code !== 'HISTORY_NOT_FOUND' || (account.holdings[symbol] || 0) > 0) throw error
      histories[symbol] = []
    }
  }
  return histories
}

// Reconstruct closing values only when every owned symbol has a price on that date.
export function buildPortfolioHistory(trades, histories, currentAccount) {
  const ordered = [...trades].sort((a, b) => new Date(a.date) - new Date(b.date))
  const holdings = {}
  let cashCents = 1000000
  for (const trade of ordered) {
    if (!Number.isFinite(Date.parse(trade.date)) || !['buy', 'sell'].includes(trade.side) || !Number.isFinite(trade.totalCents) || !Number.isFinite(trade.shares) || trade.shares <= 0 || !trade.symbol) throw new Error('Trade history is incomplete.')
    holdings[trade.symbol] = (holdings[trade.symbol] || 0) + (trade.side === 'buy' ? trade.shares : -trade.shares)
    if (holdings[trade.symbol] < 0) throw new Error('Trade history is incomplete.')
    cashCents += trade.side === 'buy' ? -trade.totalCents : trade.totalCents
  }
  const symbols = new Set([...Object.keys(holdings), ...Object.keys(currentAccount.holdings)])
  if ([...symbols].some(symbol => (holdings[symbol] || 0) !== (currentAccount.holdings[symbol] || 0)) || Math.abs(cashCents - currentAccount.cashCents) > 1) throw new Error('Trade history is incomplete.')
  const dates = [...new Set(Object.values(histories).flatMap(points => points.map(point => point.date)))].sort()
  const priceMaps = Object.fromEntries(Object.entries(histories).map(([symbol, points]) => [symbol, new Map(points.map(point => [point.date, point.price]))]))
  const positions = {}
  let cash = 1000000
  let index = 0
  const result = []
  for (const date of dates) {
    while (index < ordered.length && tradingDate.format(new Date(ordered[index].date)) <= date) {
      const trade = ordered[index++]
      positions[trade.symbol] = (positions[trade.symbol] || 0) + (trade.side === 'buy' ? trade.shares : -trade.shares)
      cash += trade.side === 'buy' ? -trade.totalCents : trade.totalCents
    }
    let value = cash / 100
    let complete = true
    for (const [symbol, shares] of Object.entries(positions)) {
      if (!shares) continue
      const price = priceMaps[symbol]?.get(date)
      if (!Number.isFinite(price) || price <= 0) { complete = false; break }
      value += shares * price
    }
    if (complete && ordered.length && date >= tradingDate.format(new Date(ordered[0].date))) result.push({ date, value })
  }
  return result
}

export function filterPortfolioHistory(points, period) {
  if (period === 'ALL' || !points.length) return points
  const days = { '1W': 7, '1M': 30, '3M': 90, '1Y': 365 }[period]
  const cutoff = Date.parse(`${points.at(-1).date}T00:00:00Z`) - days * 86400000
  return points.filter(point => Date.parse(`${point.date}T00:00:00Z`) >= cutoff)
}
