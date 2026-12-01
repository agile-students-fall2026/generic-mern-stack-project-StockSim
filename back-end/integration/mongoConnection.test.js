import { describe, it } from 'mocha'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'

describe('MongoDB connection (live integration)', function () {
  this.timeout(15000)

  it('establishes a Mongoose connection and successfully pings MongoDB', async () => {
    const uri = process.env.MONGODB_URI
    assert.ok(uri?.trim(), 'Set MONGODB_URI in back-end/.env before running this check.')

    const connection = mongoose.createConnection(uri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    })
    try {
      await connection.asPromise()
      assert.equal(connection.readyState, 1)
      const result = await connection.db.command({ ping: 1 })
      assert.equal(result.ok, 1)
    } catch {
      // Driver errors can contain connection details; keep credentials out of test output.
      throw new Error('MongoDB connection check failed. Check the URI, database credentials, and Atlas IP access list.')
    } finally {
      await connection.close()
    }
  })
})
