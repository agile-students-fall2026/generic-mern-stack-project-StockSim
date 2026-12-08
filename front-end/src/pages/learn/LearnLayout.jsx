import { useEffect, useState } from 'react'
import { Outlet } from 'react-router'

// Keeps completed lesson ids in one place so the hub and lesson pages stay in sync.
function LearnLayout() {
  const [completedLessons, setCompletedLessons] = useState([])

  // load the saved progress for the logged-in user
  useEffect(() => {
    let cancelled = false

    fetch('/api/progress')
      .then((response) => {
        if (!response.ok) {
          return []
        }
        return response.json()
      })
      .then((data) => {
        if (!cancelled) {
          setCompletedLessons(data)
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [])

  function markLessonComplete(lessonId) {
    if (completedLessons.includes(lessonId)) {
      return
    }
    setCompletedLessons([...completedLessons, lessonId])

    // save it so it is still there after a refresh
    fetch('/api/progress/' + lessonId, { method: 'POST' }).catch(() => {})
  }

  return <Outlet context={{ completedLessons, markLessonComplete }} />
}

export default LearnLayout
