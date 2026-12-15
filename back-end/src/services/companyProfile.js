const errors = {
  PROFILE_NOT_CONFIGURED: [503, 'Company information is not configured.'],
  PROFILE_NOT_FOUND: [404, 'Company information is unavailable for this symbol.'],
  PROFILE_RATE_LIMITED: [503, 'Company information is temporarily rate limited.'],
  PROFILE_TIMEOUT: [504, 'Company information request timed out.'],
  PROFILE_UNAVAILABLE: [502, 'Company information is temporarily unavailable.'],
}

export class CompanyProfileError extends Error {
  constructor(code) {
    const [status, message] = errors[code]
    super(message)
    this.code = code
    this.status = status
  }
}

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function website(value) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}

export function createCompanyProfile({ apiKey = process.env.FMP_API_KEY, fetchFn = globalThis.fetch, now = Date.now, timeoutMs = 10000, cacheTtlMs = 86400000 } = {}) {
  const cache = new Map()
  const pending = new Map()
  let limitedUntil = 0

  async function load(symbol) {
    const url = new URL('https://financialmodelingprep.com/stable/profile')
    url.searchParams.set('symbol', symbol)
    url.searchParams.set('apikey', apiKey.trim())
    const signal = AbortSignal.timeout(timeoutMs)
    try {
      const response = await fetchFn(url, { signal, redirect: 'error' })
      if (response.status === 429) {
        limitedUntil = now() + 60000
        throw new CompanyProfileError('PROFILE_RATE_LIMITED')
      }
      if (!response.ok) throw new CompanyProfileError('PROFILE_UNAVAILABLE')
      const body = await response.json()
      if (!Array.isArray(body)) throw new CompanyProfileError('PROFILE_UNAVAILABLE')
      if (!body.length) throw new CompanyProfileError('PROFILE_NOT_FOUND')
      const profile = body.find(item => item?.symbol === symbol)
      if (!profile || !text(profile.companyName)) throw new CompanyProfileError('PROFILE_UNAVAILABLE')
      return {
        symbol, name: text(profile.companyName), description: text(profile.description),
        sector: text(profile.sector), industry: text(profile.industry),
        exchange: text(profile.exchangeFullName) || text(profile.exchange),
        website: website(profile.website), country: text(profile.country),
      }
    } catch (error) {
      if (error instanceof CompanyProfileError) throw error
      throw new CompanyProfileError(signal.aborted ? 'PROFILE_TIMEOUT' : 'PROFILE_UNAVAILABLE')
    }
  }

  return async symbol => {
    if (!apiKey?.trim()) throw new CompanyProfileError('PROFILE_NOT_CONFIGURED')
    const saved = cache.get(symbol)
    if (saved?.expires > now()) return saved.value
    if (pending.has(symbol)) return pending.get(symbol)
    if (limitedUntil > now()) throw new CompanyProfileError('PROFILE_RATE_LIMITED')
    const request = load(symbol).then(value => {
      cache.set(symbol, { value, expires: now() + cacheTtlMs })
      if (cache.size > 100) cache.delete(cache.keys().next().value)
      return value
    }).finally(() => pending.delete(symbol))
    pending.set(symbol, request)
    return request
  }
}
