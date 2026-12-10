export class AlpacaError extends Error {
  constructor(code) {
    super(`Alpaca request failed: ${code}`)
    this.code = code
  }
}

export function createAlpacaClient({
  apiKey = process.env.ALPACA_API_KEY,
  apiSecret = process.env.ALPACA_API_SECRET,
  fetchFn = globalThis.fetch,
  timeoutMs = 15000,
} = {}) {
  return async (url) => {
    if (!apiKey?.trim() || !apiSecret?.trim()) throw new AlpacaError('NOT_CONFIGURED')
    const endpoint = new URL(url)
    if (endpoint.protocol !== 'https:' || !['paper-api.alpaca.markets', 'data.alpaca.markets'].includes(endpoint.hostname) || endpoint.port || endpoint.username || endpoint.password) {
      throw new AlpacaError('INVALID_ENDPOINT')
    }
    const signal = AbortSignal.timeout(timeoutMs)
    try {
      const response = await fetchFn(endpoint, {
        headers: { 'APCA-API-KEY-ID': apiKey.trim(), 'APCA-API-SECRET-KEY': apiSecret.trim() },
        redirect: 'error', signal,
      })
      if (response.status === 429) throw new AlpacaError('RATE_LIMITED')
      if (response.status === 404) throw new AlpacaError('NOT_FOUND')
      if (!response.ok) throw new AlpacaError('UNAVAILABLE')
      return await response.json()
    } catch (error) {
      if (error instanceof AlpacaError) throw error
      throw new AlpacaError(signal.aborted ? 'TIMEOUT' : 'UNAVAILABLE')
    }
  }
}
