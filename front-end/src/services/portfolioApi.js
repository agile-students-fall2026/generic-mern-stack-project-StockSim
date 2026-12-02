export class PortfolioApiError extends Error {
  constructor(message, { status = 0, code = 'REQUEST_FAILED' } = {}) {
    super(message)
    this.name = 'PortfolioApiError'
    this.status = status
    this.code = code
  }
}

export function createPortfolioApi({ fetchFn = globalThis.fetch } = {}) {
  async function request(path, { method = 'GET', body, signal } = {}) {
    let response
    let data
    try {
      response = await fetchFn(`/api/${path}`, {
        method,
        credentials: 'same-origin',
        cache: 'no-store',
        headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000),
      })
      data = await response.json()
    } catch (error) {
      if (signal?.aborted) throw error
      if (error.name === 'TimeoutError') {
        throw new PortfolioApiError('The request took too long. Please try again.', { code: 'REQUEST_TIMEOUT' })
      }
      throw new PortfolioApiError('Unable to connect to StockSim. Please try again.', {
        status: response?.status || 0,
        code: response ? 'INVALID_RESPONSE' : 'NETWORK_ERROR',
      })
    }
    if (!response.ok) {
      const detail = data?.error
      throw new PortfolioApiError(typeof detail?.message === 'string' ? detail.message : 'The request could not be completed. Please try again.', {
        status: response.status,
        code: detail?.code || 'REQUEST_FAILED',
      })
    }
    return data
  }

  function listFrom(data) {
    if (!Array.isArray(data)) {
      throw new PortfolioApiError('Your portfolio could not be read. Please try again.', { status: 502, code: 'INVALID_RESPONSE' })
    }
    return data
  }

  return {
    holdings: options => request('holdings', options).then(listFrom),
    summary: options => request('portfolio/summary', options),
    trades: options => request('trades', options).then(listFrom),
    trade: body => request('trades', { method: 'POST', body }),
  }
}

export default createPortfolioApi()