/**
 * Host half: package-private RPC that searches historical session logs.
 *
 * Search runs over this plugin's own derived message index, built through
 * sessionQuery's concrete, index-independent reads (listSessions +
 * filterEvents). It keeps working when the deployment disables the optional
 * full-text index, and avoids rescanning session logs on every keystroke.
 */
import {
  appendToHistory, clearHistory, HistorySearchIndex, loadHighlightColor, loadHistory,
  loadIndexDir, loadShortcut, normalizeHighlightColor, normalizeIndexDir, normalizeQuery,
  normalizeShortcut, saveHighlightColor, saveHistory, saveIndexDir, saveShortcut, SearchRequestError,
} from './lib/search.js'

export const inject = ['sessionQuery']

const CHANNEL = '/history-search'
const SEARCH_METHOD = 'search'
const MAX_SESSION_ID_LENGTH = 512

export function apply(ctx) {
  const index = new HistorySearchIndex(ctx)
  const settingsDir = HistorySearchIndex.resolveCacheDir(ctx)
  ctx.effect(() => index.attach(), 'history-search: message index')
  let shortcut = loadShortcut(settingsDir)
  let highlightColor = loadHighlightColor(settingsDir)
  let history = loadHistory(settingsDir)
  let indexDir = loadIndexDir(settingsDir)
  void indexDir.then(async (dir) => {
    if (dir !== null && dir !== index.cacheDir) await index.setCacheDir(dir)
  }).catch(() => {})

  // Wait for webServer too: on cold start `connection` can appear before it,
  // and rpc.handle() needs `owner.get('webServer')` to register the route.
  ctx.inject(['connection', 'webServer'], (scope) => {
    scope.connection.rpc.handle(CHANNEL, async (method, payload, signal, peer) => {
      if (!peer || peer.principal.kind !== 'owner') {
        return failure('history-search/forbidden', 'History search requires owner access.')
      }
      if (method === 'status') {
        signal.throwIfAborted()
        return { ok: true, value: {
          shortcut: await shortcut,
          highlightColor: await highlightColor,
          history: await history,
          indexDir: await indexDir,
          defaultIndexDir: settingsDir,
          index: await index.stats(),
        } }
      }
      if (method === 'setShortcut') {
        signal.throwIfAborted()
        const request = payload !== null && typeof payload === 'object' && !Array.isArray(payload) ? payload : {}
        let next
        try {
          next = normalizeShortcut(request.shortcut)
        } catch (error) {
          if (error instanceof SearchRequestError) return failure('history-search/bad-request', error.message)
          throw error
        }
        try {
          await saveShortcut(settingsDir, next)
          shortcut = Promise.resolve(next)
          return { ok: true, value: next }
        } catch (error) {
          return failure('history-search/write-failed', error instanceof Error ? error.message : String(error))
        }
      }
      if (method === 'resetIndex') {
        signal.throwIfAborted()
        try {
          return { ok: true, value: await index.reset() }
        } catch (error) {
          return failure('history-search/reset-failed', error instanceof Error ? error.message : String(error))
        }
      }
      if (method === 'setIndexDir') {
        signal.throwIfAborted()
        const request = payload !== null && typeof payload === 'object' && !Array.isArray(payload) ? payload : {}
        let dir
        try {
          dir = normalizeIndexDir(request.dir === undefined ? null : request.dir)
        } catch (error) {
          if (error instanceof SearchRequestError) return failure('history-search/bad-request', error.message)
          throw error
        }
        try {
          await saveIndexDir(settingsDir, dir)
          indexDir = Promise.resolve(dir)
          const stats = await index.setCacheDir(dir)
          return { ok: true, value: { dir, stats } }
        } catch (error) {
          return failure('history-search/write-failed', error instanceof Error ? error.message : String(error))
        }
      }
      if (method === 'clearHistory') {
        signal.throwIfAborted()
        try {
          await clearHistory(settingsDir)
          history = Promise.resolve([])
          return { ok: true, value: [] }
        } catch (error) {
          return failure('history-search/write-failed', error instanceof Error ? error.message : String(error))
        }
      }
      if (method === 'setHighlightColor') {
        signal.throwIfAborted()
        const request = payload !== null && typeof payload === 'object' && !Array.isArray(payload) ? payload : {}
        let color
        try {
          color = normalizeHighlightColor(request.color === undefined ? null : request.color)
        } catch (error) {
          if (error instanceof SearchRequestError) return failure('history-search/bad-request', error.message)
          throw error
        }
        try {
          await saveHighlightColor(settingsDir, color)
          highlightColor = Promise.resolve(color)
          return { ok: true, value: color }
        } catch (error) {
          return failure('history-search/write-failed', error instanceof Error ? error.message : String(error))
        }
      }
      if (method !== SEARCH_METHOD) {
        return failure('history-search/unknown-method', `Unknown history search method: ${String(method)}`)
      }
      try {
        signal.throwIfAborted()
        const request = payload !== null && typeof payload === 'object' && !Array.isArray(payload) ? payload : {}
        const query = normalizeQuery(request.query)
        let sessionId
        if (request.sessionId !== undefined && request.sessionId !== null) {
          if (typeof request.sessionId !== 'string' || request.sessionId.length === 0 || request.sessionId.length > MAX_SESSION_ID_LENGTH) {
            return failure('history-search/bad-request', 'sessionId must be a non-empty string')
          }
          sessionId = request.sessionId
        }
        const value = await index.search(query, { sessionId, signal })
        const nextHistory = appendToHistory(await history, query)
        history = Promise.resolve(nextHistory)
        void saveHistory(settingsDir, nextHistory).catch(() => {})
        return { ok: true, value }
      } catch (error) {
        if (signal.aborted) throw error
        if (error instanceof SearchRequestError) {
          return failure('history-search/bad-request', error.message)
        }
        return failure('history-search/failed', error instanceof Error ? error.message : String(error))
      }
    })
  })
}

function failure(code, message) {
  return { ok: false, error: { code, message, details: {} } }
}
