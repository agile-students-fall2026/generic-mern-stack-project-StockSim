import mongoose from 'mongoose'
export class TradeError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

const STARTING_CASH = 10000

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
  const tradeSchema = new mongoose.Schema({
    userId: { type: String, required: true, index: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    side: { type: String, required: true, enum: ['buy', 'sell'] },
    shares: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    createdAt: { type: String, required: true },
  }, { versionKey: false })
const Trade = connection.model('Trade', tradeSchema, 'trades')
  await Holding.init()
  await Trade.init()
  async function cashFor(userId) {
    const trades = await Trade.find({ userId }).select('side total -_id').lean()
    return trades.reduce((sum, t) => sum + (t.side === 'sell' ? t.total : -t.total), STARTING_CASH)
  }
  return {
    async list(userId) {
      return Holding.find({ userId }).select('symbol name shares averagePrice -_id').lean()
    },
    async listTrades(userId) {
      const trades = await Trade.find({ userId }).sort({ createdAt: -1 }).select('symbol name side shares price total createdAt').lean()
      return trades.map(({ _id, ...trade }) => ({ id: _id.toString(), ...trade }))
    },
    async applyTrade(userId, { symbol, name, side, shares, price }) {
      const total = shares * price
      if (side === 'buy') {
        const cash = await cashFor(userId)
        if (cash < total) throw new TradeError('INSUFFICIENT_FUNDS', 'Not enough cash for this buy.')
        const existing = await Holding.findOne({ userId, symbol }).lean()
        if (!existing) {
          try {
            await Holding.create({ userId, symbol, name, shares, averagePrice: price })
          } catch (error) {
            if (error.code === 11000) throw new TradeError('HOLDING_CHANGED', 'Holding changed while trading; try again.')
            throw error
          }
        } else {
          const newShares = existing.shares + shares
          const averagePrice = (existing.shares * existing.averagePrice + total) / newShares
          const result = await Holding.updateOne(
            { userId, symbol, shares: existing.shares, averagePrice: existing.averagePrice },
            { $set: { shares: newShares, averagePrice } },
          )
          if (result.matchedCount === 0) throw new TradeError('HOLDING_CHANGED', 'Holding changed while trading; try again.')
        }
      } else {
        const updated = await Holding.findOneAndUpdate(
          { userId, symbol, shares: { $gte: shares } },
          { $inc: { shares: -shares } },
          { returnDocument: 'after' },
        ).lean()
        if (!updated) throw new TradeError('INSUFFICIENT_SHARES', 'Not enough shares to sell.')
      }
      const trade = { symbol, name, side, shares, price, total, createdAt: new Date().toISOString() }
      const created = await Trade.create({ userId, ...trade })
      const cash = await cashFor(userId)
      return { trade: { id: created._id.toString(), ...trade }, cash }
    },
    cash: cashFor,
    close: () => connection.close(),
  }
}