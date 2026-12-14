import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { formatSignedPercent } from '../../components/ui/format.js'

function GroupPage() {
  const { code } = useParams()
  const navigate = useNavigate()
  const [group, setGroup] = useState(null)
  const [loadedCode, setLoadedCode] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false

    fetch('/api/groups/' + code)
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) {
          throw new Error(data.error ? data.error.message : 'Could not load this group.')
        }
        return data
      })
      .then((data) => {
        if (cancelled) {
          return
        }
        setGroup(data)
        setError('')
        setLoadedCode(code)
      })
      .catch((cause) => {
        if (cancelled) {
          return
        }
        setGroup(null)
        setError(cause.message || 'Could not load this group.')
        setLoadedCode(code)
      })

    return () => {
      cancelled = true
    }
  }, [code])

  function copyCode() {
    navigator.clipboard
      .writeText(group.code)
      .then(() => setCopied(true))
      .catch(() => {})
  }

  function leaveGroup() {
    if (!window.confirm('Leave ' + group.name + '? Your return will no longer be shown to this group.')) {
      return
    }

    fetch('/api/groups/' + group.code + '/leave', { method: 'POST' })
      .then((response) => {
        if (!response.ok) {
          throw new Error('Could not leave the group.')
        }
        navigate('/leaderboard/groups')
      })
      .catch(() => {
        setError('Could not leave the group. Please try again.')
      })
  }

  const backLink = (
    <Link
      to="/leaderboard/groups"
      className="mb-6 inline-flex min-h-11 items-center font-[650] text-ink underline underline-offset-[0.3em]"
    >
      Back to groups
    </Link>
  )

  if (loadedCode !== code) {
    return (
      <>
        {backLink}
        <p className="rounded-2xl bg-hover p-6">Loading group...</p>
      </>
    )
  }

  if (!group) {
    return (
      <>
        {backLink}
        <p className="rounded-2xl border border-border p-6">{error}</p>
      </>
    )
  }

  return (
    <>
      {backLink}
      <p className="text-sm font-[650] tracking-[0.08em] text-muted uppercase">Friends leaderboard</p>
      <h1 tabIndex={-1} className="mt-2 text-4xl font-semibold tracking-[-0.04em]">
        {group.name}
      </h1>

      {error && (
        <p role="alert" className="mt-6 rounded-xl border border-red-300 p-4 text-red-800">
          {error}
        </p>
      )}

      <section aria-label="Group code" className="mt-6 rounded-2xl border border-border p-6">
        <p className="text-sm text-muted">Share this code with friends so they can join</p>
        <p className="mt-2 text-3xl font-semibold tracking-[0.2em]">{group.code}</p>
        <button
          type="button"
          onClick={copyCode}
          className="mt-4 min-h-12 w-full cursor-pointer rounded-[2rem] border border-border px-6 py-3.5 font-[650] text-ink hover:bg-hover"
        >
          {copied ? 'Copied!' : 'Copy code'}
        </button>
      </section>

      <ol className="mt-6 flex flex-col gap-3">
        {group.rankings.map((row) => (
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

      <button
        type="button"
        onClick={leaveGroup}
        className="mt-8 min-h-12 w-full cursor-pointer rounded-[2rem] border border-border px-6 py-3.5 font-[650] text-ink hover:bg-hover"
      >
        Leave group
      </button>
    </>
  )
}

export default GroupPage
