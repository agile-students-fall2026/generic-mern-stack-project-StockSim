import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import PageIntro from '../../components/layout/PageIntro.jsx'
import Modal from '../../components/ui/Modal.jsx'
import { formatSignedPercent } from '../../components/ui/format.js'
import { useAuth } from '../../context/AuthContext.js'

// gets { onLeaderboard, rankings } from the back end
function fetchLeaderboard() {
  return fetch('/api/leaderboard').then((response) => {
    if (!response.ok) {
      throw new Error('Could not load the leaderboard.')
    }
    return response.json()
  })
}

function LeaderboardPage() {
  const { user } = useAuth()
  // sharing: 'private' | 'sharing' | 'left'
  const [sharing, setSharing] = useState('private')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null) // 'join' | 'leave' | 'join-error' | 'leave-error' | null

  useEffect(() => {
    let cancelled = false

    fetchLeaderboard()
      .then((data) => {
        if (cancelled) {
          return
        }
        setRows(data.rankings)
        setSharing(data.onLeaderboard ? 'sharing' : 'private')
        setLoading(false)
      })
      .catch(() => {
        if (cancelled) {
          return
        }
        setError('Could not load the leaderboard.')
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  function attemptJoin() {
    fetch('/api/leaderboard/join', { method: 'POST' })
      .then((response) => {
        if (!response.ok) {
          throw new Error('Could not join.')
        }
        return fetchLeaderboard()
      })
      .then((data) => {
        setRows(data.rankings)
        setSharing('sharing')
        setDialog(null)
      })
      .catch(() => {
        setDialog('join-error')
      })
  }

  function attemptLeave() {
    fetch('/api/leaderboard/leave', { method: 'POST' })
      .then((response) => {
        if (!response.ok) {
          throw new Error('Could not leave.')
        }
        return fetchLeaderboard()
      })
      .then((data) => {
        setRows(data.rankings)
        setSharing('left')
        setDialog(null)
      })
      .catch(() => {
        setDialog('leave-error')
      })
  }

  const intro = <PageIntro eyebrow="Practice account" title="Leaderboard" description="Compare your practice returns with other learners." />

  if (loading) {
    return (
      <>
        {intro}
        <p className="rounded-2xl bg-hover p-6">Loading leaderboard...</p>
      </>
    )
  }

  if (error) {
    return (
      <>
        {intro}
        <p className="rounded-2xl border border-border p-6">{error}</p>
      </>
    )
  }

  const you = rows.find((row) => row.isYou)

  return (
    <>
      {intro}

      <section aria-label="Sharing status" className="rounded-2xl border border-border p-6">
        {sharing === 'sharing' ? (
          <>
            <p className="font-[650]">You are sharing performance</p>
            <p className="mt-1 text-muted">
              {user.name} | Rank {you?.rank} | Return {you ? formatSignedPercent(you.returnPercent) : ''}
            </p>
            <button
              type="button"
              onClick={() => setDialog('leave')}
              className="mt-5 min-h-12 w-full cursor-pointer rounded-[2rem] border border-border px-6 py-3.5 font-[650] text-ink hover:bg-hover"
            >
              Leave leaderboard
            </button>
          </>
        ) : sharing === 'left' ? (
          <>
            <p className="font-[650]">You left the leaderboard</p>
            <p className="mt-1 text-muted">Your investing performance is now private.</p>
            <button
              type="button"
              onClick={() => setDialog('join')}
              className="mt-5 min-h-12 w-full cursor-pointer rounded-[2rem] border border-border px-6 py-3.5 font-[650] text-ink hover:bg-hover"
            >
              Join again
            </button>
          </>
        ) : (
          <>
            <p className="font-[650]">Your performance is private</p>
            <p className="mt-1 text-muted">Join only if you want to share your display name and percentage return.</p>
            <button
              type="button"
              onClick={() => setDialog('join')}
              className="mt-5 min-h-12 w-full cursor-pointer rounded-[2rem] bg-accent px-6 py-3.5 font-[650] text-ink hover:bg-accent-hover"
            >
              Join leaderboard
            </button>
          </>
        )}
      </section>

      <Link
        to="/leaderboard/groups"
        className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-[2rem] border border-border px-6 py-3.5 font-[650] text-ink no-underline hover:bg-hover"
      >
        Friends leaderboards
      </Link>

      <h2 className="mt-6 text-sm font-[650] tracking-[0.08em] text-muted uppercase">All time</h2>

      {rows.length === 0 ? (
        <div className="mt-3 rounded-2xl border border-border p-6">
          <p className="font-[650]">No rankings yet</p>
          <p className="mt-1 text-muted">No one has joined the leaderboard yet.</p>
        </div>
      ) : (
        <ol className="mt-3 flex flex-col gap-3">
          {rows.map((row) => (
            <li
              key={row.rank}
              className={`flex items-baseline justify-between gap-4 rounded-2xl border p-5 ${
                row.isYou ? 'border-ink bg-selected' : 'border-border'
              }`}
            >
              <p className="font-[650]">
                {row.rank} | {row.name} {row.isYou && <span className="text-selected-ink">· You</span>}
              </p>
              <p className="text-sm font-[650]">Return {formatSignedPercent(row.returnPercent)}</p>
            </li>
          ))}
        </ol>
      )}
      {sharing !== 'sharing' && <p className="mt-4 text-sm text-muted">You are not listed.</p>}

      {dialog === 'join' && (
        <Modal title="Join leaderboard?" onClose={() => setDialog(null)}>
          <p>Your display name and percentage return will be visible to other users. You can leave at any time.</p>
          <div className="mt-5 flex flex-col gap-3">
            <button
              type="button"
              onClick={attemptJoin}
              className="min-h-12 w-full cursor-pointer rounded-[2rem] bg-accent px-6 py-3.5 font-[650] text-ink hover:bg-accent-hover"
            >
              Join and share
            </button>
            <button
              type="button"
              onClick={() => setDialog(null)}
              className="min-h-12 w-full cursor-pointer rounded-[2rem] border border-border px-6 py-3.5 font-[650] text-ink hover:bg-hover"
            >
              Stay private
            </button>
          </div>
        </Modal>
      )}

      {dialog === 'join-error' && (
        <Modal title="Could not join" onClose={() => setDialog(null)}>
          <p>Your performance is still private. Try joining again when your connection returns.</p>
          <div className="mt-5 flex flex-col gap-3">
            <button
              type="button"
              onClick={attemptJoin}
              className="min-h-12 w-full cursor-pointer rounded-[2rem] bg-accent px-6 py-3.5 font-[650] text-ink hover:bg-accent-hover"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => setDialog(null)}
              className="min-h-12 w-full cursor-pointer rounded-[2rem] border border-border px-6 py-3.5 font-[650] text-ink hover:bg-hover"
            >
              Stay private
            </button>
          </div>
        </Modal>
      )}

      {dialog === 'leave' && (
        <Modal title="Leave leaderboard?" onClose={() => setDialog(null)}>
          <p>Your name and return will be removed from rankings. Your portfolio and lessons will stay saved.</p>
          <div className="mt-5 flex flex-col gap-3">
            <button
              type="button"
              onClick={attemptLeave}
              className="min-h-12 w-full cursor-pointer rounded-[2rem] bg-accent px-6 py-3.5 font-[650] text-ink hover:bg-accent-hover"
            >
              Leave leaderboard
            </button>
            <button
              type="button"
              onClick={() => setDialog(null)}
              className="min-h-12 w-full cursor-pointer rounded-[2rem] border border-border px-6 py-3.5 font-[650] text-ink hover:bg-hover"
            >
              Keep sharing
            </button>
          </div>
        </Modal>
      )}
      {dialog === 'leave-error' && (
        <Modal title="Could not leave yet" onClose={() => setDialog(null)}>
          <p>Your performance is still shared. Please retry to remove yourself from the leaderboard.</p>
          <div className="mt-5 flex flex-col gap-3">
            <button
              type="button"
              onClick={attemptLeave}
              className="min-h-12 w-full cursor-pointer rounded-[2rem] bg-accent px-6 py-3.5 font-[650] text-ink hover:bg-accent-hover"
            >
              Retry leaving
            </button>
            <button
              type="button"
              onClick={() => setDialog(null)}
              className="min-h-12 w-full cursor-pointer rounded-[2rem] border border-border px-6 py-3.5 font-[650] text-ink hover:bg-hover"
            >
              Back to leaderboard
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

export default LeaderboardPage
