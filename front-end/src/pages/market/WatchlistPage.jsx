import { Link } from 'react-router'
import AccountWatchlist from '../../features/market/AccountWatchlist.jsx'
import PageIntro from '../../components/layout/PageIntro.jsx'

export default function WatchlistPage() {
  return <>
    <Link to="/market" className="mb-6 inline-block text-sm font-semibold">← Back to Market</Link>
    <PageIntro eyebrow="Market" title="Watchlist" description="Keep the investments you are curious about in one place." />
    <AccountWatchlist />
    <Link to="/market" className="mt-6 inline-block rounded-xl bg-accent px-5 py-3 font-semibold no-underline">Find investments</Link>
  </>
}