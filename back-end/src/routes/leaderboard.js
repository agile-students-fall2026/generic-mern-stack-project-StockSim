import { Router } from 'express'

const STARTING_CASH = 10000

export function createLeaderboardRouter({ store, holdingStore, getAuthenticatedUserId }) {
  const router = Router()

  // return % = (cash + what was paid for the stocks still owned - starting cash) / starting cash
  async function returnPercentFor(userId) {
    let total = await holdingStore.cash(userId)
    const holdings = await holdingStore.list(userId)
    for (let index = 0; index < holdings.length; index++) {
      total = total + holdings[index].shares * holdings[index].averagePrice
    }
    return ((total - STARTING_CASH) / STARTING_CASH) * 100
  }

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
          returnPercent: await returnPercentFor(member.id),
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
