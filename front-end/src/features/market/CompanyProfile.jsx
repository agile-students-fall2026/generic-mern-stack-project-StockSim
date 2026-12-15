import { useEffect, useState } from 'react'

export default function CompanyProfile({ symbol }) {
  const [state, setState] = useState({ status: 'loading' })
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(`/api/stocks/${encodeURIComponent(symbol)}/profile`, { signal: controller.signal })
        if (!response.ok) throw new Error('Profile unavailable')
        const profile = await response.json()
        if (profile.symbol !== symbol || typeof profile.name !== 'string') throw new Error('Profile unavailable')
        if (!controller.signal.aborted) setState({ status: 'ready', profile })
      } catch {
        if (!controller.signal.aborted) setState({ status: 'unavailable' })
      }
    }
    load()
    return () => controller.abort()
  }, [symbol])

  const profile = state.profile
  return <section aria-label="Company information" className="mt-8 rounded-2xl border border-border p-6">
    <h2 className="text-xl font-semibold">About the company</h2>
    {state.status === 'loading' && <p role="status" className="mt-3 text-muted">Loading company information…</p>}
    {state.status === 'unavailable' && <p className="mt-3 text-muted">Company information is unavailable for this ticker.</p>}
    {profile && <>
      <p className="mt-3 font-semibold">{profile.name}</p>
      {profile.description && <p className="mt-3 whitespace-pre-line text-muted">{profile.description}</p>}
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {profile.sector && <div><dt className="text-sm text-muted">Sector</dt><dd>{profile.sector}</dd></div>}
        {profile.industry && <div><dt className="text-sm text-muted">Industry</dt><dd>{profile.industry}</dd></div>}
        {profile.exchange && <div><dt className="text-sm text-muted">Exchange</dt><dd>{profile.exchange}</dd></div>}
        {profile.country && <div><dt className="text-sm text-muted">Country</dt><dd>{profile.country}</dd></div>}
      </dl>
      {profile.website && <a href={profile.website} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block font-semibold underline">Visit company website ↗</a>}
    </>}
  </section>
}
