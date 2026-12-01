export async function watchlistRequest(path = '', options) {
  const response = await fetch(`/api/watchlist${path}`, options)
  if (response.status === 204) return null
  const data = await response.json()
  if (!response.ok) throw new Error(data.error?.message || 'Watchlist is unavailable.')
  return data
}

const price = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })
const change = new Intl.NumberFormat('en-US', { signDisplay: 'exceptZero', maximumFractionDigits: 6 })

export function formatWatchlistQuote(item) {
  if (item.quoteStatus !== 'available' || !Number.isFinite(item.price)) {
    return 'Quote currently unavailable'
  }

  const dailyChange = [
    Number.isFinite(item.change) ? change.format(item.change) : null,
    Number.isFinite(item.quote?.changePercent) ? `${change.format(item.quote.changePercent)}%` : null,
  ].filter(value => value !== null).join(' / ')

  return `Closing price ${price.format(item.price)} · Daily change ${dailyChange || 'not provided'}`
}
