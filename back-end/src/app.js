import express from 'express'
import cookieParser from 'cookie-parser'
import { createSessionService } from './services/sessions.js'
import { createPasswordRecovery } from './services/passwordRecovery.js'
import createAuthRouter from './routes/auth.js'
import { requireAuth } from './middleware/requireAuth.js'
import { trustedOrigin } from './middleware/trustedOrigin.js'
import { createWatchlistRouter } from './routes/watchlist.js'
import { createSavedQuote, createStocksRouter } from './routes/stocks.js'
import { createMemoryUserStore } from './stores/memoryUserStore.js'
import { createHoldingsRouter } from './routes/holdings.js'
import { createTradesRouter } from './routes/trades.js'
import { createLessonsRouter } from './routes/lessons.js'
import { createGlossaryRouter } from './routes/glossary.js'
import { createPortfolioRouter } from './routes/portfolio.js'
import { createProgressRouter } from './routes/progress.js'
import { createLeaderboardRouter } from './routes/leaderboard.js'
import { createGroupsRouter } from './routes/groups.js'

export function createApp({ userStore = createMemoryUserStore(), sessions = createSessionService(), recovery, watchlistStore, holdingStore, glossaryStore, progressStore, leaderboardStore, groupStore, search, quote = createSavedQuote() } = {}) {
  recovery ??= createPasswordRecovery({ userStore, sessions })
  const app = express()

  app.disable('x-powered-by')
  app.use(express.json({ limit: '10kb' }))
  app.use(cookieParser())

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/api/auth', createAuthRouter(userStore, sessions, recovery))
  app.use('/api/stocks', createStocksRouter({ search, quote }))
  if (watchlistStore) {
    app.use('/api/watchlist', trustedOrigin, requireAuth(userStore, sessions), createWatchlistRouter({
      getAuthenticatedUserId: req => req.user.id,
      store: watchlistStore,
      quote,
    }))
  } else {
    app.use('/api/watchlist', (_req, res) => res.status(503).json({
      error: { code: 'WATCHLIST_NOT_CONFIGURED', message: 'Account watchlist storage is not configured.' },
    }))
  }
  if (holdingStore) {
    app.use('/api/holdings', requireAuth(userStore, sessions), createHoldingsRouter({
      getAuthenticatedUserId: req => req.user.id,
      store: holdingStore,
    }))
  } else {
    app.use('/api/holdings', createHoldingsRouter())
  }
  if (holdingStore) {
    app.use('/api/trades', requireAuth(userStore, sessions), createTradesRouter({
      getAuthenticatedUserId: req => req.user.id,
      store: holdingStore,
      quote,
    }))
  } else {
    app.use('/api/trades', (_req, res) => res.status(503).json({
      error: { code: 'TRADES_NOT_CONFIGURED', message: 'Trading storage is not configured.' },
    }))
  }
  app.use('/api/lessons', createLessonsRouter())
  app.use('/api/glossary', createGlossaryRouter({ store: glossaryStore }))
  if (progressStore) {
    app.use('/api/progress', trustedOrigin, requireAuth(userStore, sessions), createProgressRouter({
      getAuthenticatedUserId: req => req.user.id,
      store: progressStore,
    }))
  } else {
    app.use('/api/progress', (_req, res) => res.status(503).json({
      error: { code: 'PROGRESS_NOT_CONFIGURED', message: 'Lesson progress storage is not configured.' },
    }))
  }
  if (leaderboardStore && holdingStore) {
    app.use('/api/leaderboard', trustedOrigin, requireAuth(userStore, sessions), createLeaderboardRouter({
      getAuthenticatedUserId: req => req.user.id,
      store: leaderboardStore,
      holdingStore,
    }))
  } else {
    app.use('/api/leaderboard', (_req, res) => res.status(503).json({
      error: { code: 'LEADERBOARD_NOT_CONFIGURED', message: 'Leaderboard storage is not configured.' },
    }))
  }
  if (groupStore && holdingStore) {
    app.use('/api/groups', trustedOrigin, requireAuth(userStore, sessions), createGroupsRouter({
      store: groupStore,
      holdingStore,
    }))
  } else {
    app.use('/api/groups', (_req, res) => res.status(503).json({
      error: { code: 'GROUPS_NOT_CONFIGURED', message: 'Private leaderboard storage is not configured.' },
    }))
  }
  if (holdingStore) {
    app.use('/api/portfolio', requireAuth(userStore, sessions), createPortfolioRouter({
      getAuthenticatedUserId: req => req.user.id,
      store: holdingStore,
    }))
  } else {
    app.use('/api/portfolio', createPortfolioRouter())
  }

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } })
  })

  // Keep API errors in JSON without exposing request bodies or stack traces.
  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error)

    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON.' } })
    }

    if (error.type === 'entity.too.large') {
      return res.status(413).json({ error: { code: 'BODY_TOO_LARGE', message: 'Request body exceeds the 10 KB limit.' } })
    }

    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } })
  })

  return app
}

export default createApp()
