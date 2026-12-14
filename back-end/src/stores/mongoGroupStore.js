import mongoose from 'mongoose'

// no O/0 or I/1 because they look alike
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

// a random 6 character join code, like K7PQ2M
export function makeCode() {
  let code = ''
  for (let index = 0; index < 6; index++) {
    code = code + LETTERS[Math.floor(Math.random() * LETTERS.length)]
  }
  return code
}

export async function connectGroupStore(uri) {
  const connection = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 5000 })
  await connection.asPromise()

  const memberSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    name: { type: String, required: true },
  }, { _id: false })
  const schema = new mongoose.Schema({
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    ownerId: { type: String, required: true },
    members: { type: [memberSchema], default: [] },
  }, { versionKey: false })
  const Group = connection.model('Group', schema, 'groups')
  await Group.init()

  return {
    async create(name, owner) {
      // try a few codes in case one is already taken
      for (let tries = 0; tries < 5; tries++) {
        const code = makeCode()
        try {
          await Group.create({ code, name, ownerId: owner.id, members: [{ userId: owner.id, name: owner.name }] })
          return { code, name }
        } catch (error) {
          if (error.code !== 11000) throw error
        }
      }
      throw new Error('Could not make a unique group code.')
    },
    async findByCode(code) {
      return Group.findOne({ code }).select('-_id').lean()
    },
    async join(code, user) {
      // only add the user if they are not already a member
      await Group.updateOne(
        { code, 'members.userId': { $ne: user.id } },
        { $push: { members: { userId: user.id, name: user.name } } },
      )
    },
    async leave(code, userId) {
      await Group.updateOne({ code }, { $pull: { members: { userId } } })
    },
    async listForUser(userId) {
      return Group.find({ 'members.userId': userId }).select('code name -_id').lean()
    },
    close: () => connection.close(),
  }
}
