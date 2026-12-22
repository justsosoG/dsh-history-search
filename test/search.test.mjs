import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  appendToHistory, HistorySearchIndex, loadHistory, collapseText, extractMessageText, isVisibleSession,
  normalizeIndexDir,
  literalPattern, makeSnippetFromText, normalizeQuery, SearchRequestError,
} from '../lib/search.js'

const ownerHeader = (id, extra = {}) => ({ id, cwd: '/work', createdAt: 1, ...extra })
const record = (id, extra = {}) => ({ header: ownerHeader(id, extra), live: false, persisted: true })
const semantic = (seq, text, type = 'user/message', surface = 'current') => ({ seq, time: 1000 + seq, type, surface, text })

/** Small in-memory stand-in for the Host services the index consumes. */
function createHost(initial = {}) {
  const state = {
    records: initial.records ?? [],
    snapshots: new Map(initial.snapshots ?? []),
    docs: new Map(initial.docs ?? []),
    live: new Map(initial.live ?? []),
    filterCalls: 0,
    listCalls: 0,
    listeners: new Map(),
  }
  const ctx = {
    sessions: {
      get: id => state.live.get(id),
    },
    get(name) {
      if (name === 'sessionPersistence') return ctx.sessionPersistence
      if (name === 'sessions') return ctx.sessions
      if (name === 'dshHomePath') return (...segments) => join('/tmp', 'fake-home', ...segments)
      return undefined
    },
    sessionPersistence: {
      list: async () => [...state.snapshots.values()],
      stat: async id => state.snapshots.get(id),
    },
    sessionQuery: {
      listSessions: async () => {
        state.listCalls++
        return state.records
      },
      filterEvents: async (id, filters) => {
        state.filterCalls++
        const types = (filters.find(f => f.kind === 'type') || {}).values || []
        const surfaces = (filters.find(f => f.kind === 'surface') || {}).values || []
        return (state.docs.get(id) || []).filter(doc => (types.length === 0 || types.includes(doc.type))
          && (surfaces.length === 0 || surfaces.includes(doc.surface)))
      },
    },
    on(name, listener) {
      state.listeners.set(name, listener)
      return () => state.listeners.delete(name)
    },
  }
  return { ctx, state }
}

function addSession(host, id, createdAt, docs) {
  host.state.records.push(record(id, { createdAt }))
  host.state.snapshots.set(id, { header: ownerHeader(id, { createdAt }), revision: `rev-${id}-1`, eventCount: docs.length })
  host.state.docs.set(id, docs)
}

test('normalizeQuery trims and validates', () => {
  assert.equal(normalizeQuery('  hello  '), 'hello')
  assert.throws(() => normalizeQuery('   '), SearchRequestError)
  assert.throws(() => normalizeQuery(null), SearchRequestError)
  assert.throws(() => normalizeQuery('a\0b'), SearchRequestError)
  assert.throws(() => normalizeQuery('x'.repeat(501)), SearchRequestError)
  assert.equal(normalizeQuery('x'.repeat(500)), 'x'.repeat(500))
})

test('literalPattern is regex-safe and whitespace-flexible', () => {
  const pattern = literalPattern('a.b  [c]+')
  assert.match('xx A.B   [C]+ yy', new RegExp(pattern, 'iu'))
  assert.doesNotMatch('aXb [c]', new RegExp(pattern, 'iu'))
})

test('extractMessageText mirrors semantic extraction for user and assistant messages', () => {
  assert.equal(extractMessageText({ type: 'user/message', data: { content: [{ type: 'text', text: ' hello\n world ' }, { type: 'reasoning', text: 'hidden' }] } }), 'hello world')
  assert.equal(extractMessageText({
    type: 'assistant/message',
    data: { message: { content: [{ type: 'text', text: 'answer' }, { type: 'tool-call', name: 'bash', arguments: '{"ls":1}' }] } },
  }), 'answer bash {"ls":1}')
  assert.equal(extractMessageText({ type: 'tool/result', data: {} }), '')
  assert.equal(extractMessageText(null), '')
})

test('makeSnippetFromText centers on the match and bounds code points', () => {
  const long = 'x'.repeat(500)
  const snippet = makeSnippetFromText(`${long}\n\n  Needle   inside   text  ${long}`, 'needle inside')
  assert.ok(snippet.startsWith('…'))
  assert.ok(snippet.endsWith('…'))
  assert.match(snippet, /Needle inside text/i)
  const body = snippet.replace(/^…|…$/gu, '')
  assert.ok(Array.from(body).length <= 240)
  assert.equal(isVisibleSession(record('a')), true)
  assert.equal(isVisibleSession(record('b', { origin: 'subagent' })), false)
  assert.equal(isVisibleSession(record('c', { origin: 'side' })), false)
  assert.equal(isVisibleSession(record('d', { cwd: undefined })), false)
})

test('search builds the derived index once and reuses it for later queries', async () => {
  const host = createHost()
  addSession(host, 's-new', 30, [
    semantic(1, 'first message'),
    semantic(2, 'second message with needle', 'assistant/message'),
    semantic(3, 'tool output needle', 'tool/result'),
  ])
  addSession(host, 's-mid', 20, [semantic(1, 'Needle in the older session')])
  addSession(host, 's-none', 10, [semantic(1, 'nothing here')])
  host.state.records.push(record('s-sub', { origin: 'subagent', createdAt: 40 }))
  host.state.snapshots.set('s-sub', { header: ownerHeader('s-sub', { origin: 'subagent' }), revision: 'r', eventCount: 1 })
  host.state.docs.set('s-sub', [semantic(1, 'needle in subagent')])

  const index = new HistorySearchIndex(host.ctx, { cacheDir: null })
  const first = await index.search('needle')
  assert.deepEqual(first.items.map(item => item.sessionId), ['s-new', 's-mid'])
  assert.deepEqual(first.items.map(item => item.seq), [2, 1])
  assert.equal(first.items[0].snippet, 'second message with needle')
  assert.equal(first.items[0].type, 'assistant/message')
  assert.equal(first.hasMore, false)
  assert.equal(host.state.filterCalls, 3) // s-new, s-mid, s-none; subagent never indexed
  assert.equal(collapseText(first.items[1].snippet), 'Needle in the older session')

  const again = await index.search('first')
  assert.deepEqual(again.items.map(item => item.sessionId), ['s-new'])
  assert.equal(again.items[0].seq, 1)
  assert.equal(host.state.filterCalls, 3) // no rescan

  const caseInsensitive = await index.search('  NEEDLE  ')
  assert.deepEqual(caseInsensitive.items.map(item => item.sessionId), ['s-new', 's-mid'])
})

test('live appends are indexed incrementally without rebuilding the session', async () => {
  const host = createHost()
  const docs = [semantic(0, 'first durable message')]
  addSession(host, 'live', 50, docs)
  host.state.snapshots.delete('live') // a fresh live session need not be persisted yet
  const live = { id: 'live', seq: docs.length }
  host.state.live.set('live', live)

  const index = new HistorySearchIndex(host.ctx, { cacheDir: null })
  const before = await index.search('newtopic')
  assert.equal(before.items.length, 0)
  assert.equal(host.state.filterCalls, 1)

  const event = { seq: 1, time: 2000, type: 'user/message', surfaceOp: 'append', data: { content: [{ type: 'text', text: 'a newtopic appeared' }] } }
  host.state.docs.get('live').push(semantic(1, 'a newtopic appeared'))
  live.seq = 2
  index.onLiveEvent(live, event)

  const after = await index.search('newtopic')
  assert.deepEqual(after.items.map(item => item.sessionId), ['live'])
  assert.equal(after.items[0].seq, 1)
  assert.equal(host.state.filterCalls, 1) // incremental: no rebuild

  const missed = { seq: 5, time: 3000, type: 'user/message', surfaceOp: 'append', data: { content: [{ type: 'text', text: 'gap event' }] } }
  live.seq = 6
  index.onLiveEvent(live, missed)
  assert.equal(index.entries.get('live').stale, false)
  assert.equal(index.entries.get('live').liveSeq, -1)
})

test('surface replacement marks the entry stale and rebuilds from the log', async () => {
  const host = createHost()
  const docs = [semantic(0, 'old needle text')]
  addSession(host, 'live', 50, docs)
  const live = { id: 'live', seq: 1 }
  host.state.live.set('live', live)
  const index = new HistorySearchIndex(host.ctx, { cacheDir: null })
  assert.equal((await index.search('needle')).items.length, 1)
  assert.equal(host.state.filterCalls, 1)

  host.state.docs.set('live', [semantic(1, 'replacement needle text')])
  live.seq = 2
  index.onLiveEvent(live, { seq: 1, time: 2000, type: 'user/message', surfaceOp: { op: 'replace', startSeq: 0, endSeq: 0 }, data: { content: [] } })
  assert.equal(index.entries.get('live').stale, true)

  const rebuilt = await index.search('needle')
  assert.equal(host.state.filterCalls, 2)
  assert.deepEqual(rebuilt.items.map(item => item.seq), [1])
  assert.equal(rebuilt.items[0].snippet, 'replacement needle text')
})

test('cache persists extracted messages and is reused when revisions match', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-history-search-'))
  try {
    const host = createHost()
    addSession(host, 's1', 10, [semantic(1, 'persisted needle message')])
    const first = new HistorySearchIndex(host.ctx, { cacheDir: dir })
    assert.equal((await first.search('needle')).items.length, 1)
    await first.flush()
    first.dispose()
    assert.equal(host.state.filterCalls, 1)

    // A new instance loads the cache without touching session logs while revisions match.
    const restarted = new HistorySearchIndex(host.ctx, { cacheDir: dir })
    await restarted.loadCache()
    const cached = await restarted.search('needle')
    assert.equal(cached.items.length, 1)
    assert.equal(cached.items[0].seq, 1)
    assert.equal(host.state.filterCalls, 1)

    // A changed persistence revision invalidates only that cached entry.
    const bumped = { ...host.state.snapshots.get('s1'), revision: 'rev-s1-2' }
    host.state.snapshots.set('s1', bumped)
    await restarted.search('needle')
    assert.equal(host.state.filterCalls, 2)
    restarted.dispose()
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('global results cap at 20 newest sessions; scoped search returns ascending hits for one session', async () => {
  const host = createHost()
  addSession(host, 'many', 200, [
    semantic(2, 'needle two'),
    semantic(5, 'needle five'),
    semantic(9, 'unrelated'),
  ])
  for (let i = 0; i < 25; i++) {
    addSession(host, `s-${i}`, 100 - i, [semantic(1, `needle in session ${i}`)])
  }
  const index = new HistorySearchIndex(host.ctx, { cacheDir: null })
  const global = await index.search('needle')
  assert.equal(global.items.length, 20)
  assert.equal(global.hasMore, true)
  assert.equal(global.items[0].sessionId, 'many')
  assert.equal(global.items[1].sessionId, 's-0')
  assert.equal(global.items[19].sessionId, 's-18')

  const scoped = await index.search('needle', { sessionId: 'many' })
  assert.deepEqual(scoped.items.map(item => item.seq), [2, 5])
  assert.equal(scoped.total, 2)
  assert.equal(scoped.truncated, false)

  const none = await index.search('needle', { sessionId: 'does-not-exist' })
  assert.deepEqual(none, { items: [], total: 0, truncated: false })
})

test('search rejects when its request is aborted', async () => {
  const host = createHost()
  addSession(host, 'a', 1, [semantic(1, 'needle')])
  const controller = new AbortController()
  const original = host.ctx.sessionQuery.listSessions
  host.ctx.sessionQuery.listSessions = async () => {
    controller.abort()
    return original()
  }
  const index = new HistorySearchIndex(host.ctx, { cacheDir: null })
  await assert.rejects(index.search('needle', { signal: controller.signal }), error => error.name === 'AbortError')
})

test('a very common keyword keeps the newest 200 session hits in ascending seq order', async () => {
  const host = createHost()
  const docs = Array.from({ length: 205 }, (_, i) => semantic(i + 1, `needle number ${i + 1}`))
  addSession(host, 'big', 1, docs)
  const index = new HistorySearchIndex(host.ctx, { cacheDir: null })
  const scoped = await index.search('needle', { sessionId: 'big' })
  assert.equal(scoped.total, 205)
  assert.equal(scoped.items.length, 200)
  assert.equal(scoped.truncated, true)
  assert.equal(scoped.items[0].seq, 6)
  assert.equal(scoped.items[199].seq, 205)
  assert.ok(scoped.items.every((item, i) => i === 0 || item.seq > scoped.items[i - 1].seq))
})

test('search history deduplicates by query only', () => {
  const first = appendToHistory([], 'needle', 100)
  const second = appendToHistory(first, 'needle', 200)
  assert.equal(second.length, 1)
  assert.equal(second[0].time, 200)
  assert.equal(Object.prototype.hasOwnProperty.call(second[0], 'scope'), false)
  const third = appendToHistory(second, 'other', 300)
  assert.deepEqual(third.map(item => item.query), ['other', 'needle'])
})

test('loadHistory merges duplicate queries by newest time and sorts descending', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-history-load-'))
  try {
    await writeFile(join(dir, 'settings.json'), JSON.stringify({
      history: [
        { query: 'alpha', time: 100, scope: 'global' },
        { query: 'beta', time: 300 },
        { query: 'alpha', time: 200, scope: 'current' },
        { query: 'gamma', time: 50 },
        { query: 'beta', time: 150 },
      ],
    }), 'utf8')
    const history = await loadHistory(dir)
    assert.deepEqual(history.map(item => [item.query, item.time]), [
      ['beta', 300],
      ['alpha', 200],
      ['gamma', 50],
    ])
    assert.ok(history.every(item => !Object.prototype.hasOwnProperty.call(item, 'scope')))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('normalizeIndexDir accepts absolute and ~ paths, rejects relative paths', () => {
  assert.equal(normalizeIndexDir(null), null)
  assert.equal(normalizeIndexDir(''), null)
  assert.equal(normalizeIndexDir('/tmp/dsh-index'), '/tmp/dsh-index')
  assert.equal(normalizeIndexDir('~/dsh-index'), join(homedir(), 'dsh-index'))
  assert.throws(() => normalizeIndexDir('relative/path'), SearchRequestError)
})
