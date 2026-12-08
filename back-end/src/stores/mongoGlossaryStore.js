import mongoose from 'mongoose'
import { glossaryTerms, filterTerms } from '../models/glossary.js'

export async function connectGlossaryStore(uri) {
  const connection = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 5000 })
  await connection.asPromise()

  const schema = new mongoose.Schema({
    id: { type: String, required: true, unique: true },
    term: { type: String, required: true },
    definition: { type: String, required: true },
  }, { versionKey: false })
  const GlossaryTerm = connection.model('GlossaryTerm', schema, 'glossaryterms')
  await GlossaryTerm.init()

  // seed the starting terms the first time the collection is empty
  const count = await GlossaryTerm.countDocuments()
  if (count === 0) {
    await GlossaryTerm.insertMany(glossaryTerms)
  }

  return {
    async search(search) {
      const terms = await GlossaryTerm.find().select('id term definition -_id').lean()
      return filterTerms(terms, search)
    },
    close: () => connection.close(),
  }
}
