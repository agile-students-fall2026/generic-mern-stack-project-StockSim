import { Router } from 'express'
import { returnPercentFor } from '../services/returns.js'

export function createLeaderboardRouter({ store, holdingStore, getAuthenticatedUserId }) {
  const router = Router()

  // everyone who joined, best return first
  router.get('/', async (req, res, next) => {
    try {
      const userId = getAuthenticatedUserId(req)
      const members = await store.listMembers()

      const rankings = []
      for (let index = 0; index < members.length; index++) {
        const member = members[index]
        rankings.push({
          name: member.name,
          returnPercent: await returnPercentFor(holdingStore, member.id),
          isYou: member.id === userId,
        })
      }

      rankings.sort((a, b) => b.returnPercent - a.returnPercent)
      for (let index = 0; index < rankings.length; index++) {
        rankings[index].rank = index + 1
      }

      res.json({ onLeaderboard: await store.isMember(userId), rankings })
    } catch (error) {
      next(error)
    }
  })

  router.post('/join', async (req, res, next) => {
    try {
      await store.setMember(getAuthenticatedUserId(req), true, req.user.name)
      res.json({ onLeaderboard: true })
    } catch (error) {
      next(error)
    }
  })

  router.post('/leave', async (req, res, next) => {
    try {
      await store.setMember(getAuthenticatedUserId(req), false)
      res.json({ onLeaderboard: false })
    } catch (error) {
      next(error)
    }
  })

  return router
}
