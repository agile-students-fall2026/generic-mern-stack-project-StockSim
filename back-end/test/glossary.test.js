import { describe, it } from 'mocha'
import { expect } from 'chai'
import request from 'supertest'
import app, { createApp } from '../src/app.js'

describe('glossary endpoints', () => {
  it('returns all glossary terms', async () => {
    const response = await request(app).get('/api/glossary')

    expect(response.status).to.equal(200)
    expect(response.body).to.have.length(20)
    expect(response.body[0]).to.include({ id: 'stock', term: 'Stock' })
  })

  it('returns terms whose name matches the search', async () => {
    const response = await request(app).get('/api/glossary?q=order')

    expect(response.status).to.equal(200)
    expect(response.body).to.have.length(2)
    expect(response.body[0].id).to.equal('market-order')
    expect(response.body[1].id).to.equal('limit-order')
  })

  it('returns an empty list when nothing matches', async () => {
    const response = await request(app).get('/api/glossary?q=zzzz')

    expect(response.status).to.equal(200)
    expect(response.body).to.have.length(0)
  })
})

describe('glossary endpoints with a database glossary store', () => {
  it('returns the terms from the store', async () => {
    const searches = []
    const glossaryStore = {
      async search(search) {
        searches.push(search)
        return [{ id: 'bond', term: 'Bond', definition: 'A loan you give to a company or government.' }]
      },
    }
    const dbApp = createApp({ glossaryStore })

    const response = await request(dbApp).get('/api/glossary?q=bo')

    expect(response.status).to.equal(200)
    expect(response.body).to.have.length(1)
    expect(response.body[0].id).to.equal('bond')
    expect(searches).to.deep.equal(['bo'])
  })
})
