import { describe, it } from 'mocha'
import { expect } from 'chai'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { createSessionService } from '../src/services/sessions.js'

describe('Leaderboard route', () => {
  function testAgent() {
    const members = new Map()
    const leaderboardStore = {
      async listMembers() {
        return [...members.entries()]
          .filter(([, member]) => member.joined)
          .map(([id, member]) => ({ id, name: member.name }))
      },
      async isMember(userId) {
        return members.get(userId)?.joined ?? false
      },
      async setMember(userId, joined, name) {
        members.set(userId, { joined, name: name ?? members.get(userId)?.name })
      },
    }
    const holdingStore = {
      async cash() {
        return 10000
      },
      async list() {
        return []
      },
    }
    return request.agent(createApp({ leaderboardStore, holdingStore, sessions: createSessionService({ production: false }) }))
  }

  async function signIn(agent, email, name) {
    await agent.post('/api/auth/register').send({ name, email, password: 'practice-password' }).expect(201)
    await agent.post('/api/auth/login').send({ email, password: 'practice-password' }).expect(200)
  }

  it('joins the leaderboard and shows the member ranked', async () => {
    const agent = testAgent()
    await signIn(agent, 'trader@example.com', 'Test Trader')
    const joined = await agent.post('/api/leaderboard/join').expect(200)
    expect(joined.body).to.deep.equal({ onLeaderboard: true })
    const board = await agent.get('/api/leaderboard').expect(200)
    expect(board.body).to.deep.equal({
      onLeaderboard: true,
      rankings: [{ name: 'Test Trader', returnPercent: 0, isYou: true, rank: 1 }],
    })
  })

  it('leaves the leaderboard and disappears from the rankings', async () => {
    const agent = testAgent()
    await signIn(agent, 'trader2@example.com', 'Test Trader')
    await agent.post('/api/leaderboard/join').expect(200)
    const left = await agent.post('/api/leaderboard/leave').expect(200)
    expect(left.body).to.deep.equal({ onLeaderboard: false })
    const board = await agent.get('/api/leaderboard').expect(200)
    expect(board.body).to.deep.equal({ onLeaderboard: false, rankings: [] })
  })
})