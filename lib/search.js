/**
 * Host-side keyword search over historical sessions.
 *
 * The deployment's optional SQLite full-text index may be disabled
 * (`openAt: "never"`), so this module keeps its own derived, in-memory
 * message index. Entries are built from sessionQuery's index-independent
 * concrete reads, kept fresh from committed `session/event` appends while a
 * session is live, and persisted as a rebuildable cache under
 * `$DSH_HOME/cache/dsh-history-search`.
 */
import { mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'

export const RESULT_LIMIT = 20
export const SESSION_HIT_LIMIT = 200
export const SNIPPET_MAX_CODE_POINTS = 240
export const MAX_QUERY_CODE_UNITS = 500
export const BUILD_CONCURRENCY = 4
export const WARM_CONCURRENCY = 2
export const INDEX_VERSION = 1
export const HISTORY_LIMIT = 20

const SEARCH_TYPES = ['user/message', 'assistant/message']
const TYPE_FILTER = { kind: 'type', values: SEARCH_TYPES }
const SURFACE_FILTER = { kind: 'surface', values: ['current'] }
const CACHE_FILE = 'index-v1.json'
const SETTINGS_FILE = 'settings.json'

/** Invalid caller input, reported as a bad-request RPC failure. */
export class SearchRequestError extends Error {
  constructor(message) {
    super(message)
    this.name = 'SearchRequestError'
  }
}

/** Validate and trim one literal query, mirroring the built-in session.search wire bound. */
export function normalizeQuery(value) {
  if (typeof value !== 'string') throw new SearchRequestError('query must be a string')
  if (value.includes('\0')) throw new SearchRequestError('query must not contain NUL')
  const normalized = value.trim()
  if (normalized.length === 0) throw new SearchRequestError('query must not be blank')
  if (normalized.length > MAX_QUERY_CODE_UNITS) {
    throw new SearchRequestError(`query must contain at most ${MAX_QUERY_CODE_UNITS} UTF-16 code units`)
  }
  return normalized
}

/** Default shortcut: Cmd on macOS, Ctrl elsewhere. */
export function defaultShortcut() {
  const mac = process.platform === 'darwin'
  return {
    code: 'KeyF',
    meta: mac,
    ctrl: !mac,
    alt: false,
    shift: false,
  }
}

/** Read the persisted shortcut binding, falling back to the platform default. */
export async function loadShortcut(cacheDir) {
  const fallback = defaultShortcut()
  if (cacheDir === null || cacheDir === undefined) return fallback
  try {
    const raw = JSON.parse(await readFile(join(cacheDir, SETTINGS_FILE), 'utf8'))
    const value = raw && raw.shortcut
    if (value === null || typeof value !== 'object') return fallback
    if (typeof value.code !== 'string' || value.code.length === 0 || value.code.length > 64) return fallback
    const normalizeBool = (v) => v === true
    return {
      code: value.code,
      meta: normalizeBool(value.meta),
      ctrl: normalizeBool(value.ctrl),
      alt: normalizeBool(value.alt),
      shift: normalizeBool(value.shift),
    }
  } catch {
    return fallback
  }
}

/** Read the raw settings document, or an empty object when absent/invalid. */
async function loadSettingsFile(cacheDir) {
  if (cacheDir === null || cacheDir === undefined) return {}
  try {
    const raw = JSON.parse(await readFile(join(cacheDir, SETTINGS_FILE), 'utf8'))
    return raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  } catch {
    return {}
  }
}

/** Write one key into settings.json while preserving the others. */
async function saveSetting(cacheDir, key, value) {
  if (cacheDir === null || cacheDir === undefined) return value
  const current = await loadSettingsFile(cacheDir)
  await mkdir(cacheDir, { recursive: true })
  const file = join(cacheDir, SETTINGS_FILE)
  const tmp = `${file}.tmp-${process.pid}`
  await writeFile(tmp, JSON.stringify({ ...current, [key]: value }), 'utf8')
  await rename(tmp, file)
  return value
}

/** Persist one shortcut binding. */
export async function saveShortcut(cacheDir, shortcut) {
  return saveSetting(cacheDir, 'shortcut', shortcut)
}

/** Validate a shortcut binding submitted by the Client. */
export function normalizeShortcut(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new SearchRequestError('shortcut must be an object')
  }
  if (typeof value.code !== 'string' || value.code.length === 0 || value.code.length > 64) {
    throw new SearchRequestError('shortcut code must be a non-empty string of at most 64 characters')
  }
  const shortcut = {
    code: value.code,
    meta: value.meta === true,
    ctrl: value.ctrl === true,
    alt: value.alt === true,
    shift: value.shift === true,
  }
  if (!shortcut.meta && !shortcut.ctrl && !shortcut.alt && !shortcut.shift) {
    throw new SearchRequestError('shortcut needs at least one modifier')
  }
  return shortcut
}

/** Read the configured highlight color, or null for the theme default. */
export async function loadHighlightColor(cacheDir) {
  const settings = await loadSettingsFile(cacheDir)
  const value = settings.highlightColor
  return typeof value === 'string' && /^#[0-9a-f]{6}$/iu.test(value) ? value : null
}

/** Validate a highlight color: null means follow the host theme. */
export function normalizeHighlightColor(value) {
  if (value === null || value === undefined) return null
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/iu.test(value)) {
    throw new SearchRequestError('highlightColor must be a #RRGGBB hex string or null')
  }
  return value.toLowerCase()
}

/** Persist the highlight color. */
export async function saveHighlightColor(cacheDir, color) {
  return saveSetting(cacheDir, 'highlightColor', color)
}

/** Read the custom index directory, or null for the default cache location. */
export async function loadIndexDir(settingsDir) {
  const settings = await loadSettingsFile(settingsDir)
  const value = settings.indexDir
  if (typeof value !== 'string' || value.trim().length === 0) return null
  return resolve(value.replace(/^~(?=$|\/|\\)/u, homedir()))
}

/** Validate an index directory: absolute path, ~ expansion, or null for default. */
export function normalizeIndexDir(value) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim().length === 0)) return null
  if (typeof value !== 'string') throw new SearchRequestError('index directory must be a string or null')
  const trimmed = value.trim()
  if (trimmed.length > 4096) throw new SearchRequestError('index directory path is too long')
  const expanded = trimmed.replace(/^~(?=$|\/|\\)/u, homedir())
  if (!isAbsolute(expanded)) throw new SearchRequestError('index directory must be an absolute path or start with ~')
  return resolve(expanded)
}

/** Persist the custom index directory. */
export function saveIndexDir(settingsDir, dir) {
  return saveSetting(settingsDir, 'indexDir', dir)
}

/** Read recent searches, newest first. */
export async function loadHistory(cacheDir) {
  const settings = await loadSettingsFile(cacheDir)
  const value = settings.history
  if (!Array.isArray(value)) return []
  const newestByQuery = new Map()
  for (const entry of value) {
    if (entry === null || typeof entry !== 'object') continue
    if (typeof entry.query !== 'string' || entry.query.length === 0 || entry.query.length > MAX_QUERY_CODE_UNITS) continue
    if (typeof entry.time !== 'number' || !Number.isFinite(entry.time)) continue
    const previous = newestByQuery.get(entry.query)
    if (previous === undefined || entry.time > previous.time) {
      newestByQuery.set(entry.query, { query: entry.query, time: entry.time })
    }
  }
  return [...newestByQuery.values()]
    .sort((a, b) => b.time - a.time)
    .slice(0, HISTORY_LIMIT)
}

/** Add one search to history, deduplicated by query, capped at HISTORY_LIMIT. */
export function appendToHistory(history, query, time = Date.now()) {
  const normalized = query.trim()
  if (normalized.length === 0) return history
  const withoutDuplicate = history.filter(item => item.query !== normalized)
  return [{ query: normalized, time }, ...withoutDuplicate]
    .sort((a, b) => b.time - a.time)
    .slice(0, HISTORY_LIMIT)
}

/** Persist a new history entry. */
export function saveHistory(cacheDir, history) {
  return saveSetting(cacheDir, 'history', history)
}

/** Clear all search history. */
export function clearHistory(cacheDir) {
  return saveSetting(cacheDir, 'history', [])
}

/** Literal, case-insensitive, whitespace-flexible pattern. */
export function literalPattern(query) {
  return query.trim().split(/\s+/u)
    .map(part => part.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'))
    .join('\\s+')
}

/** Collapse every whitespace run to one space and trim. Both sides of the in-memory index use this form. */
export function collapseText(text) {
  return String(text ?? '').replace(/\s+/gu, ' ').trim()
}

/**
 * Extract user/assistant message text exactly like the first-party semantic-document projection:
 * text blocks and assistant tool-call name/arguments contribute; reasoning and other blocks do not.
 * @param {{ type: string, data?: any }} event one session event.
 * @returns {string} collapsed searchable text, or '' for other event types.
 */
export function extractMessageText(event) {
  if (event === null || typeof event !== 'object') return ''
  let content
  if (event.type === 'user/message') content = event.data && event.data.content
  else if (event.type === 'assistant/message') content = event.data && event.data.message && event.data.message.content
  else return ''
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block === null || typeof block !== 'object') continue
    if (block.type === 'text') {
      if (typeof block.text === 'string') parts.push(block.text.trim())
    } else if (block.type === 'tool-call') {
      if (typeof block.name === 'string') parts.push(block.name.trim())
      if (typeof block.arguments === 'string') parts.push(block.arguments.trim())
    }
  }
  return collapseText(parts.filter(Boolean).join('\n'))
}

/** Same visibility rule as the built-in sidebar search: top-level, cwd-owned sessions only. */
export function isVisibleSession(record) {
  const header = record && record.header
  return header !== undefined
    && header.cwd !== undefined
    && header.origin !== 'subagent'
    && header.origin !== 'side'
}

/**
 * Build a bounded snippet around the first literal match in already-collapsed text.
 * @param {string} text collapsed original-case message text.
 * @param {string} query normalized literal query that matched this text.
 * @returns {string} snippet with ellipses when truncated.
 */
export function makeSnippetFromText(text, query) {
  const flat = collapseText(text)
  const chars = Array.from(flat)
  const max = SNIPPET_MAX_CODE_POINTS
  const match = new RegExp(literalPattern(query), 'iu').exec(flat)
  if (match === null) return chars.slice(0, max).join('')
  const before = Array.from(flat.slice(0, match.index)).length
  const matchLength = Math.min(Array.from(match[0]).length, max)
  const lead = Math.max(0, Math.floor((max - matchLength) / 2))
  let start = Math.max(0, before - lead)
  let end = Math.min(chars.length, start + max)
  if (end - start < max) start = Math.max(0, end - max)
  return `${start > 0 ? '…' : ''}${chars.slice(start, end).join('')}${end < chars.length ? '…' : ''}`
}

function abortError() {
  const error = new Error('history search was aborted')
  error.name = 'AbortError'
  return error
}

function docsFromSemanticDocuments(documents) {
  const docs = []
  for (const document of documents) {
    if (!document || typeof document.text !== 'string') continue
    const text = collapseText(document.text)
    if (text === '') continue
    docs.push({
      seq: document.seq,
      time: document.time,
      type: document.type,
      text,
      ltext: text.toLowerCase(),
    })
  }
  return docs
}

/**
 * In-memory derived message index with a rebuildable on-disk cache.
 */
export class HistorySearchIndex {
  /**
   * @param {any} ctx Host plugin context exposing sessionQuery (and optionally sessionPersistence, sessions, dshHomePath, on).
   * @param {{ cacheDir?: string | null }} [options] cacheDir override for tests; null disables persistence.
   */
  constructor(ctx, options = {}) {
    this.ctx = ctx
    this.entries = new Map()
    this.inflight = new Map()
    this.stopping = false
    this.dirty = false
    this.saveTimer = null
    this.warmTimer = null
    this.cacheDir = options.cacheDir === undefined ? resolveCacheDir(ctx) : options.cacheDir
    this.cacheFile = this.cacheDir === null || this.cacheDir === undefined ? null : join(this.cacheDir, CACHE_FILE)
    this.ready = Promise.resolve()
  }

  /** Resolve the optional dshHomePath provider, e.g. `~/.dsh/cache/dsh-history-search`. */
  static resolveCacheDir(ctx) {
    return resolveCacheDir(ctx)
  }

  /**
   * Register listeners and begin background warm-up. Returns an async disposer.
   * @returns {() => Promise<void>}
   */
  attach() {
    this.stopping = false
    const offEvent = typeof this.ctx.on === 'function'
      ? this.ctx.on('session/event', (session, event) => { this.onLiveEvent(session, event) })
      : () => {}
    const offDisposed = typeof this.ctx.on === 'function'
      ? this.ctx.on('session/disposed', (session) => {
        const entry = this.entries.get(session.id)
        if (entry !== undefined) entry.liveSeq = -1
      })
      : () => {}
    this.ready = this.loadCache().catch(() => {})
    this.warmTimer = setTimeout(() => {
      this.warmTimer = null
      this.ready.then(() => this.warm()).catch(() => {})
    }, 800)
    if (this.warmTimer && typeof this.warmTimer.unref === 'function') this.warmTimer.unref()
    return async () => {
      this.stopping = true
      if (this.warmTimer !== null) {
        clearTimeout(this.warmTimer)
        this.warmTimer = null
      }
      try { offEvent() } catch {}
      try { offDisposed() } catch {}
      await this.flush()
    }
  }

  /** Stop background work without touching the cache (test helper). */
  dispose() {
    this.stopping = true
    if (this.warmTimer !== null) {
      clearTimeout(this.warmTimer)
      this.warmTimer = null
    }
    if (this.saveTimer !== null) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
  }

  async loadCache() {
    if (this.cacheFile === null) return
    let raw
    try {
      raw = JSON.parse(await readFile(this.cacheFile, 'utf8'))
    } catch {
      return
    }
    if (raw === null || typeof raw !== 'object' || raw.version !== INDEX_VERSION || raw.sessions === null || typeof raw.sessions !== 'object') return
    for (const [id, item] of Object.entries(raw.sessions)) {
      try {
        if (item === null || typeof item !== 'object' || !Array.isArray(item.docs)) continue
        const docs = []
        for (const tuple of item.docs) {
          if (!Array.isArray(tuple) || tuple.length < 4) continue
          const text = collapseText(tuple[3])
          if (text === '') continue
          docs.push({
            seq: Number(tuple[0]),
            time: Number(tuple[1]) || 0,
            type: tuple[2] === 0 ? 'user/message' : 'assistant/message',
            text,
            ltext: text.toLowerCase(),
          })
        }
        this.entries.set(id, {
          id,
          createdAt: Number(item.createdAt) || 0,
          revision: item.revision === undefined ? null : String(item.revision),
          eventCount: item.eventCount === undefined || item.eventCount === null ? null : Number(item.eventCount),
          liveSeq: -1,
          stale: false,
          docs,
        })
      } catch {
        // Ignore one malformed cached entry; its session rebuilds on demand.
      }
    }
  }

  scheduleSave() {
    if (this.cacheFile === null) return
    this.dirty = true
    if (this.saveTimer !== null) return
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null
      void this.flush()
    }, 1500)
    if (this.saveTimer && typeof this.saveTimer.unref === 'function') this.saveTimer.unref()
  }

  async flush() {
    if (this.cacheFile === null || !this.dirty) return
    this.dirty = false
    const sessions = {}
    for (const [id, entry] of this.entries) {
      sessions[id] = {
        createdAt: entry.createdAt,
        revision: entry.revision,
        eventCount: entry.eventCount,
        docs: entry.docs.map(doc => [doc.seq, doc.time, doc.type === 'user/message' ? 0 : 1, doc.text]),
      }
    }
    try {
      await mkdir(this.cacheDir, { recursive: true })
      const tmp = `${this.cacheFile}.tmp-${process.pid}`
      await writeFile(tmp, JSON.stringify({ version: INDEX_VERSION, sessions }), 'utf8')
      await rename(tmp, this.cacheFile)
    } catch {
      // The cache is derived; failures leave the in-memory index usable.
    }
  }

  /** Incremental maintenance for committed live-session appends. */
  onLiveEvent(session, event) {
    if (this.stopping) return
    const entry = this.entries.get(session.id)
    if (entry === undefined) return
    if (entry.liveSeq !== event.seq - 1) {
      entry.liveSeq = -1
      return
    }
    if (event.surfaceOp !== undefined && event.surfaceOp !== 'append') {
      // A surface replacement may shadow earlier messages; rebuild from the log.
      entry.stale = true
      entry.liveSeq = event.seq
      return
    }
    if (event.type === 'user/message' || event.type === 'assistant/message') {
      const text = extractMessageText(event)
      if (text !== '') {
        entry.docs.push({ seq: event.seq, time: event.time, type: event.type, text, ltext: text.toLowerCase() })
        this.scheduleSave()
      }
    }
    entry.liveSeq = event.seq
  }

  async warm() {
    if (this.stopping) return
    const records = await this.ctx.sessionQuery.listSessions()
    if (this.stopping) return
    const visible = records.filter(isVisibleSession)
    const ids = new Set(visible.map(record => record.header.id))
    let removed = false
    for (const id of [...this.entries.keys()]) {
      if (!ids.has(id)) {
        this.entries.delete(id)
        removed = true
      }
    }
    if (removed) this.scheduleSave()
    const snapshots = await this.listSnapshots()
    const byId = new Map(snapshots.map(snapshot => [snapshot.header.id, snapshot]))
    await this.refreshMany(visible, id => byId.get(id), undefined, WARM_CONCURRENCY)
  }

  async listSnapshots() {
    const persistence = this.ctx.get('sessionPersistence')
    if (persistence === undefined) return []
    try {
      return await persistence.list()
    } catch {
      return []
    }
  }

  /**
   * Rebuild or refresh entries for the given records with bounded concurrency.
   * @returns {Promise<Map<string, unknown>>} failures keyed by session id.
   */
  async refreshMany(records, snapshotOf, signal, concurrency) {
    let next = 0
    const failures = new Map()
    const worker = async () => {
      while (!this.stopping) {
        if (signal && signal.aborted) return
        const index = next++
        if (index >= records.length) return
        const record = records[index]
        try {
          await this.ensureEntry(record, snapshotOf(record.header.id), signal)
        } catch (error) {
          if (signal && signal.aborted) throw error
          failures.set(record.header.id, error)
        }
      }
    }
    const workerCount = Math.min(concurrency, records.length)
    await Promise.all(Array.from({ length: workerCount }, () => worker()))
    return failures
  }

  async ensureEntry(record, snapshot, signal) {
    const id = record.header.id
    const entry = this.entries.get(id)
    const sessions = this.ctx.get('sessions')
    const live = sessions === undefined ? undefined : sessions.get(id)
    const persistence = this.ctx.get('sessionPersistence')
    if (entry !== undefined && !entry.stale) {
      if (live !== undefined) {
        if (entry.liveSeq === live.seq - 1) return entry
      } else if (snapshot !== undefined && snapshot !== null) {
        if (entry.revision === String(snapshot.revision)
          && entry.eventCount === (snapshot.eventCount === undefined ? null : snapshot.eventCount)) return entry
      } else if (persistence === undefined) {
        return entry
      }
    }
    return this.rebuild(id, record, snapshot, live)
  }

  rebuild(id, record, snapshot, live) {
    const pending = this.inflight.get(id)
    if (pending !== undefined) return pending
    const seqBefore = live === undefined ? null : live.seq
    const promise = (async () => {
      const documents = await this.ctx.sessionQuery.filterEvents(id, [TYPE_FILTER, SURFACE_FILTER])
      const entry = {
        id,
        createdAt: record && record.header && typeof record.header.createdAt === 'number'
          ? record.header.createdAt
          : snapshot && snapshot.header ? snapshot.header.createdAt : 0,
        revision: snapshot === undefined || snapshot === null || snapshot.revision === undefined ? null : String(snapshot.revision),
        eventCount: snapshot === undefined || snapshot === null || snapshot.eventCount === undefined ? null : snapshot.eventCount,
        liveSeq: live !== undefined && live.seq === seqBefore ? seqBefore - 1 : -1,
        stale: false,
        docs: docsFromSemanticDocuments(documents),
      }
      if (!this.stopping) {
        this.entries.set(id, entry)
        this.scheduleSave()
      }
      return entry
    })()
    this.inflight.set(id, promise)
    const cleanup = () => {
      if (this.inflight.get(id) === promise) this.inflight.delete(id)
    }
    promise.then(cleanup, cleanup)
    return promise
  }

  /** Describe the on-disk derived cache and the in-memory index. */
  async stats() {
    let sizeBytes = 0
    let exists = false
    let modifiedAt = null
    if (this.cacheFile !== null && this.cacheFile !== undefined) {
      try {
        const info = await stat(this.cacheFile)
        sizeBytes = info.size
        exists = info.isFile()
        modifiedAt = info.mtimeMs
      } catch {
        exists = false
      }
    }
    let docs = 0
    for (const entry of this.entries.values()) docs += entry.docs.length
    return {
      path: this.cacheFile === null || this.cacheFile === undefined ? null : this.cacheFile,
      sizeBytes,
      exists,
      modifiedAt,
      sessions: this.entries.size,
      docs,
    }
  }

  /** Drop the derived cache and rebuild it from session logs in the background. */
  async reset() {
    this.entries.clear()
    this.inflight.clear()
    if (this.cacheFile !== null && this.cacheFile !== undefined) {
      try { await unlink(this.cacheFile) } catch {}
    }
    this.dirty = false
    await this.ready
    await this.warm()
    await this.flush()
    return this.stats()
  }

  /** Move the derived index to a new directory and reload it there. */
  async setCacheDir(dir) {
    if (this.saveTimer !== null) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
    this.dirty = false
    this.entries.clear()
    this.inflight.clear()
    this.cacheDir = dir === null || dir === undefined ? null : dir
    this.cacheFile = this.cacheDir === null ? null : join(this.cacheDir, CACHE_FILE)
    await this.ready
    this.ready = this.loadCache().catch(() => {})
    await this.ready
    await this.warm()
    await this.flush()
    return this.stats()
  }

  /**
   * Search all visible sessions, or only one session when `options.sessionId` is given.
   * Global results: `{ items: [{ sessionId, seq, time, type, snippet }], hasMore }`, newest-created sessions first.
   * Single-session results: `{ items: [{ sessionId, seq, time, type, snippet }], total, truncated }`, ascending seq.
   * @param {string} query normalized literal query.
   * @param {{ sessionId?: string, signal?: AbortSignal }} [options]
   */
  async search(query, options = {}) {
    const { sessionId, signal } = options
    const normalizedQuery = normalizeQuery(query)
    await this.ready
    if (signal && signal.aborted) throw abortError()
    const records = await this.ctx.sessionQuery.listSessions(signal)
    if (signal && signal.aborted) throw abortError()
    const scoped = sessionId !== undefined
    let targets
    if (scoped) {
      const record = records.find(candidate => candidate.header.id === sessionId)
      if (record === undefined) return { items: [], total: 0, truncated: false }
      targets = [record]
    } else {
      targets = records.filter(isVisibleSession)
    }
    const persistence = this.ctx.get('sessionPersistence')
    let snapshotOf = () => undefined
    if (persistence !== undefined) {
      if (scoped) {
        let snapshot
        try { snapshot = await persistence.stat(sessionId, signal === undefined ? {} : { signal }) } catch { snapshot = undefined }
        snapshotOf = id => (id === sessionId ? snapshot : undefined)
      } else {
        let snapshots = []
        try { snapshots = await persistence.list(signal === undefined ? {} : { signal }) } catch { snapshots = [] }
        const byId = new Map(snapshots.map(snapshot => [snapshot.header.id, snapshot]))
        snapshotOf = id => byId.get(id)
      }
    }
    const failures = await this.refreshMany(targets, snapshotOf, signal, BUILD_CONCURRENCY)
    if (signal && signal.aborted) throw abortError()

    const term = normalizedQuery.replace(/\s+/gu, ' ').toLowerCase()
    if (scoped) {
      const entry = this.entries.get(sessionId)
      if (entry === undefined && failures.has(sessionId)) throw failures.get(sessionId)
      const items = []
      let total = 0
      for (const doc of entry === undefined ? [] : entry.docs) {
        if (!doc.ltext.includes(term)) continue
        total++
        items.push({
          sessionId,
          seq: doc.seq,
          time: doc.time,
          type: doc.type,
          snippet: makeSnippetFromText(doc.text, normalizedQuery),
        })
        // Keep the newest hits when a very common keyword overflows the window.
        if (items.length > SESSION_HIT_LIMIT) items.shift()
      }
      return { items, total, truncated: total > items.length }
    }

    const items = []
    let hasMore = false
    for (const record of targets) {
      const entry = this.entries.get(record.header.id)
      if (entry === undefined) continue
      let found
      for (let index = entry.docs.length - 1; index >= 0; index--) {
        if (entry.docs[index].ltext.includes(term)) {
          found = entry.docs[index]
          break
        }
      }
      if (found === undefined) continue
      if (items.length >= RESULT_LIMIT) {
        hasMore = true
        break
      }
      items.push({
        sessionId: record.header.id,
        seq: found.seq,
        time: found.time,
        type: found.type,
        snippet: makeSnippetFromText(found.text, normalizedQuery),
      })
    }
    return { items, hasMore }
  }
}

function resolveCacheDir(ctx) {
  try {
    const home = ctx.get('dshHomePath')
    if (typeof home === 'function') return home('cache', 'dsh-history-search')
  } catch {}
  return null
}
