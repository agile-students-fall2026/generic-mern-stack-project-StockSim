import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import PageIntro from '../../components/layout/PageIntro.jsx'
import MarketSearch from '../../features/market/MarketSearch.jsx'
import { fetchQuote } from '../../features/market/quotes.js'
import { money } from '../../features/market/market.js'
import LessonSuggestions from '../../features/learn/LessonSuggestions.jsx'

const popularStocks = [
  { symbol: 'AAPL', name: 'Apple Inc.' },
  { symbol: 'MSFT', name: 'Microsoft Corp.' },
  { symbol: 'NVDA', name: 'NVIDIA Corp.' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.' },
  { symbol: 'TSLA', name: 'Tesla Inc.' },
]

function MarketPage() {
  const [stocks, setStocks] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all(popularStocks.map((stock) => fetchQuote(stock.symbol).catch(() => null)))
      .then((results) => {
        if (cancelled) return
        setStocks(results.map((quote, index) => ({ ...popularStocks[index], quote })))
        setFailed(results.every((quote) => quote === null))
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return <>
    <PageIntro eyebrow="Practice account · End-of-day prices" title="Market" description="Find your next investment. Explore companies and build confidence with virtual money." />
    <Link to="/market/watchlist" className="mb-6 inline-block rounded-xl border border-border px-5 py-3 font-semibold no-underline">View watchlist →</Link>
    <MarketSearch />
    <h2 className="mb-2 text-xl font-semibold">Popular investments</h2>
    <p className="mb-4 text-sm text-muted">Real companies with real end-of-day prices. Prices are not live.</p>
    {loading && <p className="rounded-2xl bg-hover p-6">Loading prices...</p>}
    {!loading && failed && <p className="rounded-2xl border border-border p-6">Prices are unavailable right now. Use the search above to look up a company.</p>}
    {!loading && <section aria-label="Popular investments"><ul className="divide-y divide-border">
      {stocks.map((stock) => {
        const { price, changePercent } = stock.quote ?? {}
        const hasPrice = Number.isFinite(price)
        const hasChange = Number.isFinite(changePercent)
        return <li key={stock.symbol}><Link to={`/market/quotes/${stock.symbol}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-5 no-underline hover:bg-hover">
          <span className="flex min-w-0 items-center gap-3"><span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-selected text-xs font-bold">{stock.symbol.slice(0, 2)}</span><span><span className="block font-semibold">{stock.symbol}</span><span className="text-sm text-muted">{stock.name}</span></span></span>
          <span className="shrink-0 text-right tabular-nums">
            <span className="block font-semibold">{hasPrice ? money(price) : 'Price unavailable'}</span>
            {hasPrice && (hasChange
              ? <span className={`text-sm ${changePercent >= 0 ? 'text-green-800' : 'text-red-700'}`}>{changePercent >= 0 ? '+' : ''}{changePercent.toFixed(2)}%</span>
              : <span className="text-sm text-muted">Change unavailable</span>)}
          </span>
        </Link></li>
      })}
    </ul></section>}
    <LessonSuggestions activity="searching" />
  </>
}

export default MarketPage
