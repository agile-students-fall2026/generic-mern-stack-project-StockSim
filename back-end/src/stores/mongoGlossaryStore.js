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

  // save any glossary words that are not in the database yet
  for (let index = 0; index < glossaryTerms.length; index++) {
    const item = glossaryTerms[index]
    const alreadySaved = await GlossaryTerm.findOne({ id: item.id })
    if (!alreadySaved) {
      await GlossaryTerm.create(item)
    }
  }

  return {
    async search(search) {
      const terms = await GlossaryTerm.find().select('id term definition -_id').lean()
      return filterTerms(terms, search)
    },
    close: () => connection.close(),
  }
}
