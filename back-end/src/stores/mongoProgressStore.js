import mongoose from 'mongoose'

export async function connectProgressStore(uri) {
  const connection = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 5000 })
  await connection.asPromise()

  const schema = new mongoose.Schema({
    userId: { type: String, required: true },
    lessonId: { type: String, required: true },
  }, { versionKey: false })
  schema.index({ userId: 1, lessonId: 1 }, { unique: true })
  const Progress = connection.model('Progress', schema, 'progress')
  await Progress.init()

  return {
    async list(userId) {
      const rows = await Progress.find({ userId }).select('lessonId -_id').lean()
      return rows.map(row => row.lessonId)
    },
    async add(userId, lessonId) {
      try {
        await Progress.create({ userId, lessonId })
      } catch (error) {
        if (error.code !== 11000) throw error
      }
    },
    close: () => connection.close(),
  }
}