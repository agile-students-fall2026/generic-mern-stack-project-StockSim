import { Link } from 'react-router'
import PageIntro from '../../components/layout/PageIntro.jsx'
import { formatMoney, formatSignedMoney, formatSignedPercent } from '../../components/ui/format.js'
import usePortfolio from '../../features/market/usePortfolio.js'
import MarketState from '../../features/market/MarketState.jsx'
import LessonSuggestions from '../../features/learn/LessonSuggestions.jsx'

function PortfolioPage() {
  const state = usePortfolio()
  const { holdings, portfolio, holdingsValue, dailyMovement } = state
  return (
    <>
      <PageIntro
        eyebrow="Practice account"
        title="Portfolio"
        description="Your virtual investments at a glance."
      />

      <MarketState {...state} />
      {!state.loading && !state.error && <>
        <section aria-label="Portfolio summary" className="rounded-2xl border border-border p-6">
          <p className="text-sm font-[650] tracking-[0.08em] text-muted uppercase">Total portfolio value</p>
          <p className="mt-2 text-4xl font-semibold tracking-[-0.04em]">{formatMoney(portfolio.totalValue)}</p>
          <p className="mt-1 text-sm text-muted">
            Since starting{' '}
            {Number.isFinite(portfolio.changeAmount) && Number.isFinite(portfolio.changePercent) ? (
              <span className={`font-semibold tabular-nums ${portfolio.changeAmount > 0 ? 'text-green-800' : portfolio.changeAmount < 0 ? 'text-red-700' : 'text-muted'}`}>
                {portfolio.changeAmount === 0 ? '$0.00 (0.00%)' : `${formatSignedMoney(portfolio.changeAmount)} (${formatSignedPercent(portfolio.changePercent)})`}
              </span>
            ) : <span className="font-semibold">Unavailable</span>}
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4">
            <div className="min-w-0">
              <dt className="text-sm text-muted">Cash</dt>
              <dd className="mt-1 break-words font-semibold tabular-nums">{formatMoney(portfolio.cash)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-sm text-muted">Holdings</dt>
              <dd className="mt-1 break-words font-semibold tabular-nums">{formatMoney(holdingsValue)}</dd>
            </div>
          </dl>
          <div className="mt-4 rounded-xl bg-hover p-4">
            <p className="text-sm font-semibold">Daily movement of current holdings</p>
            {dailyMovement ? <p className={`mt-1 font-semibold ${dailyMovement.amount > 0 ? 'text-green-800' : dailyMovement.amount < 0 ? 'text-red-700' : 'text-muted'}`}>
              {formatSignedMoney(dailyMovement.amount)}{dailyMovement.percent !== null && ` (${formatSignedPercent(dailyMovement.percent)})`}
            </p> : <p className="mt-1 text-muted">Daily movement unavailable</p>}
            <p className="mt-1 text-sm text-muted">{dailyMovement?.tradingDate ? `End-of-day prices through ${dailyMovement.tradingDate}. ` : ''}Based on shares currently held; excludes gains or losses from shares sold.</p>
          </div>
           <Link
            to="/portfolio/performance"
            className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-md text-sm font-semibold text-ink underline underline-offset-4 hover:text-muted focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            View performance <span aria-hidden="true">→</span>
          </Link>
        </section>

        <section aria-label="Holdings" className="mt-8">
          <h2 className="text-xl font-semibold tracking-[-0.03em]">Holdings</h2>
          {holdings.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-border p-6">
              <p className="font-[650]">No investments yet</p>
              <p className="mt-1 text-muted">Find a company and make your first practice trade.</p>
              <Link
                to="/market"
                className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-[2rem] bg-accent px-6 py-3.5 font-[650] text-ink no-underline hover:bg-accent-hover"
              >
                Explore market
              </Link>
            </div>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {holdings.map((holding) => {
                const value = holding.shares * holding.latestPrice
                const gain = holding.averagePrice === null ? null : (holding.latestPrice - holding.averagePrice) * holding.shares
                return (
                  <li key={holding.symbol}>
                    <Link
                      to={`/portfolio/holdings/${holding.symbol}`}
                      className="block rounded-2xl border border-border p-5 text-ink no-underline hover:bg-hover"
                    >
                      <div className="flex items-baseline justify-between gap-4">
                        <p className="font-[650]">
                          {holding.symbol} <span className="text-muted">| {holding.name}</span>
                        </p>
                        <p className="font-[650]">{formatMoney(value)}</p>
                      </div>
                      <p className="mt-1 text-sm text-muted">
                        {holding.shares} shares · Gain {gain === null ? 'unavailable' : formatSignedMoney(gain)}
                      </p>
                      <p className={`mt-1 text-sm ${holding.dailyMovement?.amount > 0 ? 'text-green-800' : holding.dailyMovement?.amount < 0 ? 'text-red-700' : 'text-muted'}`}>
                        Daily movement: {holding.dailyMovement ? `${formatSignedMoney(holding.dailyMovement.amount)} (${formatSignedPercent(holding.dailyMovement.percent)})` : 'Unavailable'}
                      </p>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <Link
          to="/portfolio/transactions"
          className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-[2rem] border border-border px-6 py-3.5 font-[650] text-ink no-underline hover:bg-hover"
        >
          Transaction history
        </Link>

        <LessonSuggestions activity="portfolio" />
      </>}
    </>
  )
}

export default PortfolioPage
