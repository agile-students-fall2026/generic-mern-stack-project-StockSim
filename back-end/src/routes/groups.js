import { Router } from 'express'
import { returnPercentFor } from '../services/returns.js'

const MAX_MEMBERS = 20

function isMember(group, userId) {
  for (let index = 0; index < group.members.length; index++) {
    if (group.members[index].userId === userId) {
      return true
    }
  }
  return false
}

// codes are saved in capital letters, so "k7pq2m" also works
function cleanCode(code) {
  return String(code || '').trim().toUpperCase()
}

function notFound(res) {
  return res.status(404).json({ error: { code: 'GROUP_NOT_FOUND', message: 'No group has that code.' } })
}

export function createGroupsRouter({ store, holdingStore }) {
  const router = Router()

  // the groups I am in
  router.get('/', async (req, res, next) => {
    try {
      res.json(await store.listForUser(req.user.id))
    } catch (error) {
      next(error)
    }
  })

  // make a new group, the creator is the first member
  router.post('/', async (req, res, next) => {
    const name = String(req.body?.name || '').trim()
    if (name.length < 1 || name.length > 30) {
      return res.status(400).json({ error: { code: 'INVALID_NAME', message: 'Group name must be 1 to 30 characters.' } })
    }

    try {
      const group = await store.create(name, req.user)
      res.status(201).json(group)
    } catch (error) {
      next(error)
    }
  })

  // join a group with its code
  router.post('/join', async (req, res, next) => {
    const code = cleanCode(req.body?.code)

    try {
      const group = await store.findByCode(code)
      if (!group) {
        return notFound(res)
      }
      if (!isMember(group, req.user.id) && group.members.length >= MAX_MEMBERS) {
        return res.status(400).json({ error: { code: 'GROUP_FULL', message: 'This group is full.' } })
      }

      await store.join(code, req.user)
      res.json({ code: group.code, name: group.name })
    } catch (error) {
      next(error)
    }
  })

  // rankings for one group, only members can see them
  router.get('/:code', async (req, res, next) => {
    const code = cleanCode(req.params.code)

    try {
      const group = await store.findByCode(code)
      if (!group) {
        return notFound(res)
      }
      if (!isMember(group, req.user.id)) {
        return res.status(403).json({ error: { code: 'NOT_A_MEMBER', message: 'Join this group to see its rankings.' } })
      }

      const rankings = []
      for (let index = 0; index < group.members.length; index++) {
        const member = group.members[index]
        rankings.push({
          name: member.name,
          returnPercent: await returnPercentFor(holdingStore, member.userId),
          isYou: member.userId === req.user.id,
        })
      }

      rankings.sort((a, b) => b.returnPercent - a.returnPercent)
      for (let index = 0; index < rankings.length; index++) {
        rankings[index].rank = index + 1
      }

      res.json({ code: group.code, name: group.name, rankings })
    } catch (error) {
      next(error)
    }
  })

  router.post('/:code/leave', async (req, res, next) => {
    const code = cleanCode(req.params.code)

    try {
      const group = await store.findByCode(code)
      if (!group) {
        return notFound(res)
      }

      await store.leave(code, req.user.id)
      res.json({ left: true })
    } catch (error) {
      next(error)
    }
  })

  return router
}
