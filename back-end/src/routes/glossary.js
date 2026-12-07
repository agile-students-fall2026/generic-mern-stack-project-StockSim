import { Router } from 'express'
import { getGlossaryTerms } from '../models/glossary.js'

export function createGlossaryRouter({ store } = {}) {
  const router = Router()

  router.get('/', async (req, res, next) => {
    const search = req.query.q || ''

    if (!store) {
      return res.json(getGlossaryTerms(search))
    }

    try {
      res.json(await store.search(search))
    } catch (error) {
      next(error)
    }
  })

  return router
}
