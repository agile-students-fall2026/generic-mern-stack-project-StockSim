import { Router } from 'express'
import { getLessonById } from '../models/lesson.js'

export function createProgressRouter({ store, getAuthenticatedUserId }) {
  const router = Router()

  // list the ids of the lessons this user has finished
  router.get('/', async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req)
      res.json(await store.list(userId))
    } catch (error) {
      next(error)
    }
  })

  // mark one lesson as finished
  router.post('/:lessonId', async (req, res, next) => {
    const lessonId = req.params.lessonId

    if (!getLessonById(lessonId)) {
      return res.status(404).json({ error: { code: 'LESSON_NOT_FOUND', message: 'Lesson not found.' } })
    }

    try {
      const userId = getAuthenticatedUserId(req)
      await store.add(userId, lessonId)
      res.json(await store.list(userId))
    } catch (error) {
      next(error)
    }
  })

  return router
}
