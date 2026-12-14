import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import PageIntro from '../../components/layout/PageIntro.jsx'
import BackLink from '../../components/ui/BackLink.jsx'

// sends a POST with a JSON body and returns { ok, data }
async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json()
  return { ok: response.ok, data }
}

function GroupsPage() {
  const navigate = useNavigate()
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [newName, setNewName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [formError, setFormError] = useState('')

  useEffect(() => {
    let cancelled = false

    fetch('/api/groups')
      .then((response) => {
        if (!response.ok) {
          throw new Error('Could not load your groups.')
        }
        return response.json()
      })
      .then((data) => {
        if (cancelled) {
          return
        }
        setGroups(data)
        setLoading(false)
      })
      .catch(() => {
        if (cancelled) {
          return
        }
        setError('Could not load your groups.')
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  async function createGroup(event) {
    event.preventDefault()
    setFormError('')

    try {
      const result = await postJson('/api/groups', { name: newName })
      if (!result.ok) {
        setFormError(result.data.error ? result.data.error.message : 'Could not create the group.')
        return
      }
      navigate('/leaderboard/groups/' + result.data.code)
    } catch {
      setFormError('Could not create the group.')
    }
  }

  async function joinGroup(event) {
    event.preventDefault()
    setFormError('')

    try {
      const result = await postJson('/api/groups/join', { code: joinCode })
      if (!result.ok) {
        setFormError(result.data.error ? result.data.error.message : 'Could not join the group.')
        return
      }
      navigate('/leaderboard/groups/' + result.data.code)
    } catch {
      setFormError('Could not join the group.')
    }
  }

  return (
    <>
      <BackLink />
      <PageIntro
        eyebrow="Leaderboard"
        title="Friends leaderboards"
        description="Make a private leaderboard and share its code with friends."
      />

      {formError && (
        <p role="alert" className="mb-6 rounded-xl border border-red-300 p-4 text-red-800">
          {formError}
        </p>
      )}

      <form onSubmit={createGroup} className="rounded-2xl border border-border p-6">
        <label htmlFor="group-name" className="block font-[650]">
          Create a group
        </label>
        <input
          id="group-name"
          type="text"
          maxLength={30}
          placeholder="CS Friends"
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          className="mt-3 w-full rounded-xl border border-border px-4 py-3"
        />
        <button
          type="submit"
          className="mt-4 min-h-12 w-full cursor-pointer rounded-[2rem] bg-accent px-6 py-3.5 font-[650] text-ink hover:bg-accent-hover"
        >
          Create group
        </button>
      </form>

      <form onSubmit={joinGroup} className="mt-6 rounded-2xl border border-border p-6">
        <label htmlFor="group-code" className="block font-[650]">
          Join with a code
        </label>
        <input
          id="group-code"
          type="text"
          maxLength={6}
          placeholder="K7PQ2M"
          value={joinCode}
          onChange={(event) => setJoinCode(event.target.value)}
          className="mt-3 w-full rounded-xl border border-border px-4 py-3 uppercase"
        />
        <button
          type="submit"
          className="mt-4 min-h-12 w-full cursor-pointer rounded-[2rem] border border-border px-6 py-3.5 font-[650] text-ink hover:bg-hover"
        >
          Join group
        </button>
      </form>

      <section aria-label="Your groups" className="mt-8">
        <h2 className="text-xl font-semibold tracking-[-0.03em]">Your groups</h2>

        {loading && <p className="mt-4 rounded-2xl bg-hover p-6">Loading groups...</p>}
        {error && <p className="mt-4 rounded-2xl border border-border p-6">{error}</p>}
        {!loading && !error && groups.length === 0 && (
          <p className="mt-4 rounded-2xl border border-border p-6 text-muted">
            You are not in any groups yet.
          </p>
        )}

        {!loading && !error && groups.length > 0 && (
          <ul className="mt-4 flex flex-col gap-3">
            {groups.map((group) => (
              <li key={group.code}>
                <Link
                  to={'/leaderboard/groups/' + group.code}
                  className="flex items-baseline justify-between gap-4 rounded-2xl border border-border p-5 text-ink no-underline hover:bg-hover"
                >
                  <p className="font-[650]">{group.name}</p>
                  <p className="text-sm text-muted">Code {group.code}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export default GroupsPage
