const unavailableMessage = 'Watchlist is unavailable. Try again.'

export async function watchlistRequest(path = '', options) {
  let response
  try {
    response = await fetch(`/api/watchlist${path}`, options)
  } catch (error) {
    if (options?.signal?.aborted) throw error
    throw new Error(unavailableMessage, { cause: error })
  }

  if (response.status === 204) return null
  const data = await response.json().catch(error => {
    if (options?.signal?.aborted) throw error
    return null
  })
  if (!response.ok) throw new Error(data?.error?.message || unavailableMessage)
  if (data === null) throw new Error(unavailableMessage)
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
