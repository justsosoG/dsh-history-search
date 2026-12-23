import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../index.js'

const owner = { principal: { kind: 'owner' } }
const record = id => ({ header: { id, cwd: '/work', createdAt: 1 }, live: false, persisted: true })

function setup(provider) {
  const channels = new Map()
  const disposers = []
  const ctx = {
    sessionQuery: provider,
    sessions: { get: () => undefined },
    get(name) {
      if (name === 'sessionPersistence') return undefined
      return undefined
    },
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
      return () => {}
    },
    inject(names, callback) {
      assert.ok(names.includes('connection'))
      assert.ok(names.includes('webServer'))
      callback({
        connection: {
          rpc: {
            handle(channel, handler) {
              channels.set(channel, handler)
              return async () => { channels.delete(channel) }
            },
          },
        },
        webServer: {},
      })
    },
  }
  apply(ctx)
  return { handler: channels.get('/history-search'), disposers }
}

test('host RPC registers /history-search and returns owner search results with jump coordinates', async () => {
  const { handler, disposers } = setup({
    async listSessions() { return [record('s1')] },
    async filterEvents(id, filters) {
      assert.ok(filters.some(filter => filter.kind === 'type'))
      return [{ seq: 7, time: 123, type: 'assistant/message', surface: 'current', text: 'hello needle world' }]
    },
  })
  assert.equal(typeof handler, 'function')
  const response = await handler('search', { query: '  needle ' }, new AbortController().signal, owner)
  assert.equal(response.ok, true)
  assert.equal(response.value.hasMore, false)
  assert.deepEqual(response.value.items, [{ sessionId: 's1', seq: 7, time: 123, type: 'assistant/message', snippet: 'hello needle world' }])
  for (const dispose of disposers) await dispose()
})

test('host RPC scopes search to one session when sessionId is supplied', async () => {
  const { handler, disposers } = setup({
    async listSessions() { return [record('s1'), record('s2')] },
    async filterEvents(id) {
      if (id === 's1') return [{ seq: 1, time: 1, type: 'user/message', surface: 'current', text: 'other session needle' }]
      return [
        { seq: 2, time: 2, type: 'user/message', surface: 'current', text: 'first needle' },
        { seq: 8, time: 3, type: 'assistant/message', surface: 'current', text: 'second needle' },
      ]
    },
  })
  const response = await handler('search', { query: 'needle', sessionId: 's2' }, new AbortController().signal, owner)
  assert.equal(response.ok, true)
  assert.equal(response.value.total, 2)
  assert.equal(response.value.truncated, false)
  assert.deepEqual(response.value.items.map(item => item.seq), [2, 8])
  assert.ok(response.value.items.every(item => item.sessionId === 's2'))
  for (const dispose of disposers) await dispose()
})

test('host RPC refuses non-owner peers, unknown methods and bad requests', async () => {
  const { handler, disposers } = setup({
    async listSessions() { return [] },
    async filterEvents() { return [] },
  })
  const signal = new AbortController().signal
  const stranger = await handler('search', { query: 'x' }, signal, { principal: { kind: 'viewer' } })
  assert.equal(stranger.ok, false)
  assert.equal(stranger.error.code, 'history-search/forbidden')

  const unknown = await handler('delete', {}, signal, owner)
  assert.equal(unknown.ok, false)
  assert.equal(unknown.error.code, 'history-search/unknown-method')

  const blank = await handler('search', { query: '   ' }, signal, owner)
  assert.equal(blank.ok, false)
  assert.equal(blank.error.code, 'history-search/bad-request')

  const wrongShape = await handler('search', null, signal, owner)
  assert.equal(wrongShape.ok, false)
  assert.equal(wrongShape.error.code, 'history-search/bad-request')

  const badSession = await handler('search', { query: 'x', sessionId: 42 }, signal, owner)
  assert.equal(badSession.ok, false)
  assert.equal(badSession.error.code, 'history-search/bad-request')
  for (const dispose of disposers) await dispose()
})

test('host RPC maps unexpected provider failures to a readable error', async () => {
  const { handler, disposers } = setup({
    async listSessions() { throw new Error('persistence unavailable') },
    async filterEvents() { return [] },
  })
  const response = await handler('search', { query: 'needle' }, new AbortController().signal, owner)
  assert.equal(response.ok, false)
  assert.equal(response.error.code, 'history-search/failed')
  assert.match(response.error.message, /persistence unavailable/)
  for (const dispose of disposers) await dispose()
})

test('host RPC reports shortcut binding and index stats, and saves a new shortcut', async () => {
  const { handler, disposers } = setup({
    async listSessions() { return [] },
    async filterEvents() { return [] },
  })
  const signal = new AbortController().signal
  const initial = await handler('status', {}, signal, owner)
  assert.equal(initial.ok, true)
  assert.equal(initial.value.shortcut.code, 'KeyF')
  assert.equal(typeof initial.value.shortcut.meta, 'boolean')
  assert.equal(initial.value.index.path, null)
  assert.equal(initial.value.index.sessions, 0)
  assert.equal(initial.value.index.docs, 0)
  assert.equal(initial.value.highlightColor, null)
  assert.deepEqual(initial.value.history, [])

  const next = { code: 'KeyG', meta: false, ctrl: true, alt: true, shift: false }
  const saved = await handler('setShortcut', { shortcut: next }, signal, owner)
  assert.equal(saved.ok, true)
  assert.deepEqual(saved.value, next)
  const after = await handler('status', {}, signal, owner)
  assert.deepEqual(after.value.shortcut, next)

  const bad = await handler('setShortcut', { shortcut: { code: 'KeyF' } }, signal, owner)
  assert.equal(bad.ok, false)
  assert.equal(bad.error.code, 'history-search/bad-request')

  const color = await handler('setHighlightColor', { color: '#FF3366' }, signal, owner)
  assert.equal(color.ok, true)
  assert.equal(color.value, '#ff3366')
  const afterColor = await handler('status', {}, signal, owner)
  assert.equal(afterColor.value.highlightColor, '#ff3366')
  assert.deepEqual(afterColor.value.shortcut, next)
  const badColor = await handler('setHighlightColor', { color: 'red' }, signal, owner)
  assert.equal(badColor.ok, false)
  assert.equal(badColor.error.code, 'history-search/bad-request')
  const resetColor = await handler('setHighlightColor', { color: null }, signal, owner)
  assert.equal(resetColor.value, null)

  const search = await handler('search', { query: 'needle' }, signal, owner)
  assert.equal(search.ok, true)
  const afterSearch = await handler('status', {}, signal, owner)
  assert.equal(afterSearch.value.history.length, 1)
  assert.equal(afterSearch.value.history[0].query, 'needle')
  const cleared = await handler('clearHistory', {}, signal, owner)
  assert.equal(cleared.ok, true)
  assert.deepEqual(cleared.value, [])
  const afterClear = await handler('status', {}, signal, owner)
  assert.deepEqual(afterClear.value.history, [])
  for (const dispose of disposers) await dispose()
})

test('host RPC can change the index directory and reports it in status', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-hs-indexdir-'))
  const { handler, disposers } = setup({
    async listSessions() { return [] },
    async filterEvents() { return [] },
  })
  try {
    const signal = new AbortController().signal
    const before = await handler('status', {}, signal, owner)
    assert.equal(before.value.indexDir, null)
    const changed = await handler('setIndexDir', { dir }, signal, owner)
    assert.equal(changed.ok, true)
    assert.equal(changed.value.dir, dir)
    assert.equal(changed.value.stats.path, join(dir, 'index-v1.json'))
    const after = await handler('status', {}, signal, owner)
    assert.equal(after.value.indexDir, dir)
    assert.equal(after.value.index.path, join(dir, 'index-v1.json'))
    const bad = await handler('setIndexDir', { dir: 'relative/path' }, signal, owner)
    assert.equal(bad.ok, false)
    assert.equal(bad.error.code, 'history-search/bad-request')
    const reset = await handler('setIndexDir', { dir: null }, signal, owner)
    assert.equal(reset.ok, true)
    assert.equal(reset.value.dir, null)
  } finally {
    for (const dispose of disposers) await dispose()
    await rm(dir, { recursive: true, force: true })
  }
})
