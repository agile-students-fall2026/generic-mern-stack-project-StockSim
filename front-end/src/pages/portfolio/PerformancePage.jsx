import { useState } from 'react'
import BackLink from '../../components/ui/BackLink.jsx'
import { formatMoney, formatSignedMoney, formatSignedPercent } from '../../components/ui/format.js'
import usePortfolio from '../../features/market/usePortfolio.js'
import usePortfolioHistory from '../../features/market/usePortfolioHistory.js'
import { filterPortfolioHistory } from '../../features/market/portfolioHistory.js'
import MarketState from '../../features/market/MarketState.jsx'
import usePageHeading from '../../features/market/usePageHeading.js'

const periods = ['1W', '1M', '3M', '1Y', 'ALL']

function PerformancePage() {
  const state = usePortfolio()
  const { portfolio, holdingsValue } = state
  const history = usePortfolioHistory(state.account, !state.loading && !state.error)
  const [period, setPeriod] = useState('1M')
  const [selectedDate, setSelectedDate] = useState('')
  const series = filterPortfolioHistory(history.points, period)
  const selected = series.find(point => point.date === selectedDate) || series.at(-1)
  usePageHeading(state.loading || state.error ? null : formatMoney(portfolio.totalValue))

  if (state.loading || state.error) return <><BackLink /><MarketState {...state} /></>

  const values = series.map(point => point.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const firstTime = series.length ? Date.parse(`${series[0].date}T00:00:00Z`) : 0
  const lastTime = series.length ? Date.parse(`${series.at(-1).date}T00:00:00Z`) : 0
  const coordinates = series.map(point => {
    const time = Date.parse(`${point.date}T00:00:00Z`)
    const x = firstTime === lastTime ? 300 : 20 + (time - firstTime) / (lastTime - firstTime) * 560
    const y = max === min ? 100 : 180 - (point.value - min) / (max - min) * 160
    return `${x},${y}`
  }).join(' ')

  return <>
    <BackLink />
    <p className="text-sm font-[650] tracking-[0.08em] text-muted uppercase">Portfolio value</p>
    <h1 tabIndex={-1} className="mt-2 text-4xl font-semibold tracking-[-0.04em]">{formatMoney(portfolio.totalValue)}</h1>
    <p className="mt-1 font-[650]">Since starting {formatSignedMoney(portfolio.changeAmount)} ({formatSignedPercent(portfolio.changePercent)})</p>
    <p className="mt-6 text-sm text-muted">Historical values are reconstructed from your saved trades and available end-of-day stock prices. Dates without all required prices are omitted. Up to 100 trading days of stock history are available.</p>
    <div className="mt-6 grid grid-cols-5 gap-1 rounded-xl border border-border p-1" role="group" aria-label="Performance period">
      {periods.map(p => <button key={p} type="button" aria-pressed={period === p} onClick={() => { setPeriod(p); setSelectedDate('') }} className={`min-h-11 rounded-lg font-[650] ${period === p ? 'bg-selected text-selected-ink' : 'text-muted hover:bg-hover'}`}>{p}</button>)}
    </div>
    {history.loading && <p role="status" className="mt-6">Loading portfolio history…</p>}
    {history.error && <p role="alert" className="mt-6">Portfolio history is unavailable: {history.error}</p>}
    {!history.loading && !history.error && !series.length && <p className="mt-6 rounded-xl border border-border p-6">No portfolio history is available for this period yet.</p>}
    {!history.loading && !history.error && series.length > 0 && <section aria-label="Portfolio history" className="mt-6 rounded-2xl border border-border p-4">
      <p className="text-sm text-muted">{series[0].date} to {series.at(-1).date}</p>
      <svg viewBox="0 0 600 200" role="img" aria-label={`Portfolio value history from ${series[0].date} to ${series.at(-1).date}`} className="mt-4 h-48 w-full" preserveAspectRatio="none">
        {series.length > 1 ? <polyline points={coordinates} fill="none" stroke="currentColor" strokeWidth="3" vectorEffect="non-scaling-stroke" className="text-green-800" /> : <circle cx="300" cy="100" r="5" className="fill-green-800" />}
      </svg>
      <label htmlFor="history-date" className="mt-4 block text-sm font-semibold">Inspect a date</label>
      <select id="history-date" value={selected?.date || ''} onChange={event => setSelectedDate(event.target.value)} className="mt-2 w-full rounded-xl border border-border bg-surface p-3">
        {series.map(point => <option key={point.date} value={point.date}>{point.date}</option>)}
      </select>
      {selected && <p className="mt-3 font-semibold">{selected.date}: {formatMoney(selected.value)}</p>}
    </section>}
    <dl className="mt-6 flex flex-col gap-3">
      <div className="flex items-baseline justify-between rounded-xl border border-border p-4"><dt className="text-muted">Available cash</dt><dd className="font-[650]">{formatMoney(portfolio.cash)}</dd></div>
      <div className="flex items-baseline justify-between rounded-xl border border-border p-4"><dt className="text-muted">Holdings value</dt><dd className="font-[650]">{formatMoney(holdingsValue)}</dd></div>
    </dl>
  </>
}

export default PerformancePage
