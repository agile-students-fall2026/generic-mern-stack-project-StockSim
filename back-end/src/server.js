import 'dotenv/config'
import { createApp } from './app.js'
import { connectAccountStore } from './stores/mongoAccountStore.js'
import { connectHoldingStore } from './stores/mongoHoldingStore.js'
import { connectGlossaryStore } from './stores/mongoGlossaryStore.js'
import { connectProgressStore } from './stores/mongoProgressStore.js'
import { connectLeaderboardStore } from './stores/mongoLeaderboardStore.js'
import { connectGroupStore } from './stores/mongoGroupStore.js'

const mongoUri = process.env.MONGODB_URI
let accountStores
let holdingStore
let glossaryStore
let progressStore
let leaderboardStore
let groupStore
if (mongoUri) {
  try {
    accountStores = await connectAccountStore(mongoUri)
    holdingStore = await connectHoldingStore(mongoUri)
    glossaryStore = await connectGlossaryStore(mongoUri)
    progressStore = await connectProgressStore(mongoUri)
    leaderboardStore = await connectLeaderboardStore(mongoUri)
    groupStore = await connectGroupStore(mongoUri)
  } catch {
    console.error('Could not connect to the StockSim database. Check MONGODB_URI and Atlas access.')
    process.exit(1)
  }
}
const app = createApp({ ...accountStores, holdingStore, glossaryStore, progressStore, leaderboardStore, groupStore })

const port = Number(process.env.PORT || 3001)

const server = app.listen(port, () => {
  console.log(`StockSim API listening on http://localhost:${port}`)
})

server.on('error', (error) => {
  console.error(`Could not start StockSim API: ${error.message}`)
  process.exitCode = 1
  accountStores?.close().catch(() => {})
})

async function stop() {
  server.close(async () => {
    try {
      await accountStores?.close()
      await glossaryStore?.close()
      await progressStore?.close()
      await leaderboardStore?.close()
      await groupStore?.close()
    } catch {
      process.exitCode = 1
    }
  })
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
