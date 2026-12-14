import { useEffect, useState } from 'react'
import { Link } from 'react-router'

// shows up to 2 short lessons that match what the user is doing right now
// activity can be 'searching', 'buying', 'selling', or 'portfolio'
function LessonSuggestions({ activity }) {
  const [lessons, setLessons] = useState([])

  useEffect(() => {
    let cancelled = false

    fetch('/api/lessons/suggestions?activity=' + activity)
      .then((response) => {
        if (!response.ok) {
          return []
        }
        return response.json()
      })
      .then((data) => {
        if (!cancelled) {
          setLessons(data.slice(0, 2))
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [activity])

  // nothing to suggest, so show nothing
  if (lessons.length === 0) {
    return null
  }

  return (
    <section aria-label="Suggested lessons" className="mt-8">
      <h2 className="text-xl font-semibold tracking-[-0.03em]">Learn about this</h2>
      <ul className="mt-4 flex flex-col gap-3">
        {lessons.map((lesson) => (
          <li key={lesson.id}>
            <Link
              to={`/learn/${lesson.id}`}
              className="block rounded-2xl border border-border p-5 text-ink no-underline hover:bg-hover"
            >
              <div className="flex items-baseline justify-between gap-4">
                <p className="font-[650]">{lesson.title}</p>
                <p className="text-sm text-muted">{lesson.duration}</p>
              </div>
              <p className="mt-1 text-sm text-muted">{lesson.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default LessonSuggestions
