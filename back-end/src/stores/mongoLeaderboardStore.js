import mongoose from 'mongoose'

export async function connectLeaderboardStore(uri) {
  const connection = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 5000 })
  await connection.asPromise()

  const schema = new mongoose.Schema({
    userId: { type: String, required: true, unique: true },
    name: { type: String, trim: true },
    joined: { type: Boolean, required: true, default: false },
  }, { versionKey: false })
  const LeaderboardMember = connection.model('LeaderboardMember', schema, 'leaderboardmembers')
  await LeaderboardMember.init()

  return {
    async listMembers() {
      const rows = await LeaderboardMember.find({ joined: true }).select('userId name -_id').lean()
      return rows.map(row => ({ id: row.userId, name: row.name }))
    },
    async isMember(userId) {
      const row = await LeaderboardMember.findOne({ userId }).select('joined -_id').lean()
      return row?.joined ?? false
    },
    async setMember(userId, joined, name) {
      await LeaderboardMember.updateOne(
        { userId },
        { $set: { joined, ...(name === undefined ? {} : { name }) } },
        { upsert: true },
      )
    },
    close: () => connection.close(),
  }
}