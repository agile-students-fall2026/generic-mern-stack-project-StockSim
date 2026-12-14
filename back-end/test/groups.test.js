import { describe, it } from 'mocha'
import { expect } from 'chai'
import request from 'supertest'
import app, { createApp } from '../src/app.js'
import { createMemoryUserStore } from '../src/stores/memoryUserStore.js'
import { createSessionService } from '../src/services/sessions.js'
import { makeCode } from '../src/stores/mongoGroupStore.js'

// a pretend group store that keeps groups in memory
function createFakeGroupStore() {
  const groups = []
  let nextCode = 1

  function find(code) {
    for (let index = 0; index < groups.length; index++) {
      if (groups[index].code === code) {
        return groups[index]
      }
    }
    return null
  }

  return {
    async create(name, owner) {
      const code = 'CODE0' + nextCode
      nextCode = nextCode + 1
      groups.push({ code, name, ownerId: owner.id, members: [{ userId: owner.id, name: owner.name }] })
      return { code, name }
    },
    async findByCode(code) {
      return find(code)
    },
    async join(code, user) {
      const group = find(code)
      for (let index = 0; index < group.members.length; index++) {
        if (group.members[index].userId === user.id) {
          return
        }
      }
      group.members.push({ userId: user.id, name: user.name })
    },
    async leave(code, userId) {
      const group = find(code)
      group.members = group.members.filter((member) => member.userId !== userId)
    },
    async listForUser(userId) {
      const list = []
      for (let index = 0; index < groups.length; index++) {
        const group = groups[index]
        if (group.members.some((member) => member.userId === userId)) {
          list.push({ code: group.code, name: group.name })
        }
      }
      return list
    },
  }
}

function createGroupsApp() {
  const userStore = createMemoryUserStore()
  const cash = {}
  const holdingStore = {
    async cash(userId) {
      return cash[userId] ?? 10000
    },
    async list() {
      return []
    },
  }
  const dbApp = createApp({
    userStore,
    sessions: createSessionService({ production: false }),
    groupStore: createFakeGroupStore(),
    holdingStore,
  })
  return { dbApp, userStore, cash }
}

async function signIn(dbApp, name, email) {
  const agent = request.agent(dbApp)
  await agent.post('/api/auth/register').send({ name, email, password: 'practice-password' }).expect(201)
  await agent.post('/api/auth/login').send({ email, password: 'practice-password' }).expect(200)
  return agent
}

describe('private group leaderboards', () => {
  it('returns 503 when there is no database', async () => {
    await request(app).get('/api/groups').expect(503)
  })

  it('rejects requests without a login', async () => {
    const { dbApp } = createGroupsApp()

    await request(dbApp).get('/api/groups').expect(401)
    await request(dbApp).post('/api/groups').send({ name: 'Friends' }).expect(401)
  })

  it('creates a group and lists it for the creator', async () => {
    const { dbApp } = createGroupsApp()
    const ana = await signIn(dbApp, 'Ana', 'ana@example.com')

    const created = await ana.post('/api/groups').send({ name: 'CS Friends' }).expect(201)
    const list = await ana.get('/api/groups').expect(200)

    expect(created.body).to.deep.equal({ code: 'CODE01', name: 'CS Friends' })
    expect(list.body).to.deep.equal([{ code: 'CODE01', name: 'CS Friends' }])
  })

  it('rejects an empty or too long group name', async () => {
    const { dbApp } = createGroupsApp()
    const ana = await signIn(dbApp, 'Ana', 'ana@example.com')

    await ana.post('/api/groups').send({ name: '   ' }).expect(400)
    await ana.post('/api/groups').send({ name: 'x'.repeat(31) }).expect(400)
  })

  it('lets a friend join with a lowercase code and ranks the group', async () => {
    const { dbApp, userStore, cash } = createGroupsApp()
    const ana = await signIn(dbApp, 'Ana', 'ana@example.com')
    const ben = await signIn(dbApp, 'Ben', 'ben@example.com')
    const benUser = await userStore.findByEmail('ben@example.com')
    cash[benUser.id] = 10500

    await ana.post('/api/groups').send({ name: 'CS Friends' }).expect(201)
    await ben.post('/api/groups/join').send({ code: 'code01' }).expect(200)
    const response = await ana.get('/api/groups/CODE01').expect(200)

    expect(response.body).to.deep.equal({
      code: 'CODE01',
      name: 'CS Friends',
      rankings: [
        { name: 'Ben', returnPercent: 5, isYou: false, rank: 1 },
        { name: 'Ana', returnPercent: 0, isYou: true, rank: 2 },
      ],
    })
  })

  it('returns 404 for a wrong code', async () => {
    const { dbApp } = createGroupsApp()
    const ana = await signIn(dbApp, 'Ana', 'ana@example.com')

    await ana.post('/api/groups/join').send({ code: 'NOPE99' }).expect(404)
  })

  it('hides rankings from people who are not members', async () => {
    const { dbApp } = createGroupsApp()
    const ana = await signIn(dbApp, 'Ana', 'ana@example.com')
    const ben = await signIn(dbApp, 'Ben', 'ben@example.com')

    await ana.post('/api/groups').send({ name: 'CS Friends' }).expect(201)
    await ben.get('/api/groups/CODE01').expect(403)
  })

  it('removes a member who leaves', async () => {
    const { dbApp } = createGroupsApp()
    const ana = await signIn(dbApp, 'Ana', 'ana@example.com')
    const ben = await signIn(dbApp, 'Ben', 'ben@example.com')

    await ana.post('/api/groups').send({ name: 'CS Friends' }).expect(201)
    await ben.post('/api/groups/join').send({ code: 'CODE01' }).expect(200)
    await ben.post('/api/groups/CODE01/leave').expect(200)

    const list = await ben.get('/api/groups').expect(200)
    expect(list.body).to.deep.equal([])
    await ben.get('/api/groups/CODE01').expect(403)
  })
})

describe('makeCode', () => {
  it('makes a 6 character code without look-alike letters', () => {
    const code = makeCode()

    expect(code).to.have.length(6)
    expect(code).to.match(/^[A-HJ-NP-Z2-9]+$/)
  })
})
