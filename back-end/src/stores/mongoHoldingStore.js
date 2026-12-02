import mongoose from 'mongoose'

export async function connectHoldingStore(uri) {
  const connection = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 5000 })
  await connection.asPromise()
  const schema = new mongoose.Schema({
    userId: { type: String, required: true, index: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    shares: { type: Number, required: true, min: 0 },
    averagePrice: { type: Number, required: true, min: 0 },
  }, { versionKey: false })
  schema.index({ userId: 1, symbol: 1 }, { unique: true })
  const Holding = connection.model('Holding', schema, 'holdings')
  await Holding.init()
  return {
    async list(userId) {
      return Holding.find({ userId }).select('symbol name shares averagePrice -_id').lean()
    },
    close: () => connection.close(),
  }
}