import { describe, it } from 'mocha'
import { expect } from 'chai'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { createSessionService } from '../src/services/sessions.js'

describe('Lesson progress route', () => {
  function testAgent() {
    const saved = new Map()
    const progressStore = {
      async list(userId) {
        return saved.get(userId) ?? []
      },
      async add(userId, lessonId) {
        const lessons = saved.get(userId) ?? []
        if (!lessons.includes(lessonId)) {
          saved.set(userId, [...lessons, lessonId])
        }
      },
    }
    return request.agent(createApp({ progressStore, sessions: createSessionService({ production: false }) }))
  }

  async function signIn(agent, email) {
    await agent.post('/api/auth/register').send({ name: 'Test Learner', email, password: 'practice-password' }).expect(201)
    await agent.post('/api/auth/login').send({ email, password: 'practice-password' }).expect(200)
  }

  it('saves a finished lesson for the logged-in user', async () => {
    const agent = testAgent()
    await signIn(agent, 'learner@example.com')
    const saved = await agent.post('/api/progress/first-steps').expect(200)
    expect(saved.body).to.deep.equal(['first-steps'])
    const list = await agent.get('/api/progress').expect(200)
    expect(list.body).to.deep.equal(['first-steps'])
  })

  it('rejects an unknown lesson', async () => {
    const agent = testAgent()
    await signIn(agent, 'learner2@example.com')
    const response = await agent.post('/api/progress/not-a-lesson').expect(404)
    expect(response.body.error.code).to.equal('LESSON_NOT_FOUND')
  })
})