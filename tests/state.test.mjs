/**
 * Unit tests for the persisted user state (`src/state.js`).
 *
 * The state is the palette choice (one strength per scheme) plus the three
 * feature toggles of `src/features.js`. The Host profile config is the source
 * of truth since 0.3.0; this module owns the cache and the migration source.
 * Color mode is a default feature with no switch since 2026-10-24, so a 0.4.x
 * payload that still carries `colorMode` stays valid and the flag is ignored.
 * The feature fields are additive: a payload written before them stays valid
 * and resolves them to their shipped defaults (`true`), never triggering a
 * repair rewrite.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { DEFAULT_STATE, STRENGTHS } from '../src/palette.js'
import { FEATURE_DEFAULTS, FEATURE_KEYS, normalizeFeatures } from '../src/features.js'
import {
  STORAGE_KEY,
  STATE_VERSION,
  createDefaultState,
  normalizeState,
  normalizeStateFields,
  normalizeStrengths,
  readState,
  readStoredState,
  resetState,
  writeState,
} from '../src/state.js'

/** Minimal in-memory `Storage` implementation with call recording. */
function createMemoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  const calls = { getItem: [], setItem: [], removeItem: [] }
  return {
    values,
    calls,
    getItem(key) {
      calls.getItem.push(key)
      return values.has(key) ? values.get(key) : null
    },
    setItem(key, value) {
      calls.setItem.push([key, String(value)])
      values.set(key, String(value))
    },
    removeItem(key) {
      calls.removeItem.push(key)
      values.delete(key)
    },
  }
}

/** A storage whose every method throws, like private mode or a hostile realm. */
function createThrowingStorage() {
  const boom = () => {
    throw new Error('storage is unavailable')
  }
  return { getItem: boom, setItem: boom, removeItem: boom }
}

/** The full default state (Enchanted pairing + every feature on). */
const DEFAULT_FULL = { light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark, ...FEATURE_DEFAULTS }

/** The default state as it comes out of `normalizeState()`. */
function assertDefaults(state) {
  assert.deepEqual(state, DEFAULT_FULL)
}

/** Build an expected full state from a strength pair and optional feature overrides. */
function full(pair, features = {}) {
  return { ...pair, ...FEATURE_DEFAULTS, ...features }
}

/** A stored payload with the current schema version and a legacy colorMode. */
function storedPayload(pair, colorMode = true) {
  return JSON.stringify({ version: STATE_VERSION, ...pair, colorMode })
}

test('storage key and schema version are the documented ones', () => {
  assert.equal(STORAGE_KEY, 'dsh-everforest/v1')
  // The payload lost its 0.4.x `colorMode` field but the version stays 1: a
  // 0.4.x cache (extra field), a 0.3.x cache (no field) and a pre-2026-12-31
  // cache (no feature fields) all remain valid, so no existing browser is
  // discarded on upgrade.
  assert.equal(STATE_VERSION, 1)
})

test('default state matches Everforest Enchanted and turns every feature on', () => {
  assert.deepEqual(DEFAULT_STATE, { light: 'hard', dark: 'soft' })
  assert.deepEqual(createDefaultState(), DEFAULT_FULL)
  assert.deepEqual(FEATURE_KEYS, ['workspaceStatusTray', 'workspaceTreeGuides', 'statusTriage', 'tableTools', 'cursorAnimation'])
  // A fresh object every time: mutating one instance must not leak into others.
  const first = createDefaultState()
  first.light = 'soft'
  first.tableTools = false
  assert.deepEqual(createDefaultState(), DEFAULT_FULL)
})

test('normalizeState accepts a complete, current payload', () => {
  assert.deepEqual(normalizeState({ version: 1, light: 'soft', dark: 'hard' }), full({ light: 'soft', dark: 'hard' }))
  assert.deepEqual(normalizeState({ version: 1, light: 'medium', dark: 'medium' }), full({ light: 'medium', dark: 'medium' }))
  for (const strength of STRENGTHS) {
    assert.deepEqual(normalizeState({ version: 1, light: strength, dark: strength }), full({ light: strength, dark: strength }))
  }
  // A 0.4.x payload still carries the retired flag: it is valid and ignored.
  assert.deepEqual(normalizeState({ version: 1, light: 'soft', dark: 'hard', colorMode: false }), full({ light: 'soft', dark: 'hard' }))
  // Feature fields are kept per key when present and valid.
  assert.deepEqual(
    normalizeState({ version: 1, light: 'soft', dark: 'hard', workspaceStatusTray: false, tableTools: false }),
    full({ light: 'soft', dark: 'hard' }, { workspaceStatusTray: false, tableTools: false }),
  )
  // The retired preview / code-colouring switches are ignored.
  assert.deepEqual(
    normalizeState({ version: 1, light: 'soft', dark: 'hard', islandPreview: false, codeColoring: false }),
    full({ light: 'soft', dark: 'hard' }),
  )
})

test('normalizeState falls back for values that are not stored objects', () => {
  for (const raw of [undefined, null, 0, 1, 'hard', true, false, [], [1, 2], () => {}, Symbol('x')]) {
    assertDefaults(normalizeState(raw))
  }
})

test('normalizeState rejects unknown and missing versions', () => {
  assertDefaults(normalizeState({ light: 'soft', dark: 'hard' })) // no version
  assertDefaults(normalizeState({ version: 0, light: 'soft', dark: 'hard' }))
  assertDefaults(normalizeState({ version: 2, light: 'soft', dark: 'hard', colorMode: true }))
  assertDefaults(normalizeState({ version: '1', light: 'soft', dark: 'hard' }))
  assertDefaults(normalizeState({ version: 1.5, light: 'soft', dark: 'hard' }))
})

test('normalizeState repairs individual invalid fields without dropping the others', () => {
  assert.deepEqual(normalizeState({ version: 1, light: 'ultra', dark: 'medium' }), full({ light: 'hard', dark: 'medium' }))
  assert.deepEqual(normalizeState({ version: 1, light: 'soft', dark: 42 }), full({ light: 'soft', dark: 'soft' }))
  assert.deepEqual(normalizeState({ version: 1, light: null, dark: null }), DEFAULT_FULL)
  assert.deepEqual(normalizeState({ version: 1 }), DEFAULT_FULL)
  // Each feature toggle is validated on its own: a non-boolean falls back to
  // the default, the other switches keep their stored values.
  assert.deepEqual(
    normalizeState({ version: 1, light: 'soft', dark: 'hard', tableTools: 'yes', statusTriage: false }),
    full({ light: 'soft', dark: 'hard' }, { statusTriage: false }),
  )
})

test('normalizeState ignores unknown extra fields (including the retired flag) and is pure', () => {
  const raw = Object.freeze({
    version: 1,
    light: 'soft',
    dark: 'hard',
    colorMode: true,
    extra: { nested: true },
  })
  const normalized = normalizeState(raw)
  assert.deepEqual(normalized, full({ light: 'soft', dark: 'hard' }))
  assert.notEqual(normalized, raw)
  assert.equal(Object.prototype.hasOwnProperty.call(normalized, 'version'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(normalized, 'colorMode'), false)
  assert.equal(normalized.extra, undefined)
})

test('normalizeStateFields validates the unversioned Host section shape', () => {
  assert.deepEqual(normalizeStateFields({ light: 'soft', dark: 'hard', tableTools: false }), full({ light: 'soft', dark: 'hard' }, { tableTools: false }))
  assert.deepEqual(normalizeStateFields(null), DEFAULT_FULL)
  assert.deepEqual(normalizeStateFields({ light: 'nope', dark: 'hard', codeColoring: 'off', extra: 1 }), full({ light: DEFAULT_STATE.light, dark: 'hard' }))
})

test('readState returns the defaults without usable storage', () => {
  assertDefaults(readState())
  assertDefaults(readState(null))
  assertDefaults(readState(createThrowingStorage()))
  assertDefaults(readState({ getItem: 'not a function' }))
})

test('readState returns the saved state and reads the versioned key', () => {
  const storage = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: STATE_VERSION, light: 'soft', dark: 'medium' }),
  })
  assert.deepEqual(readState(storage), full({ light: 'soft', dark: 'medium' }))
  assert.deepEqual(storage.calls.getItem, [STORAGE_KEY])
  assert.equal(storage.calls.setItem.length, 0)

  // A 0.4.x cache payload (with the retired colorMode flag) is valid and is NOT
  // rewritten: the flag simply has no meaning for this version.
  const legacy = createMemoryStorage({
    [STORAGE_KEY]: storedPayload({ light: 'soft', dark: 'medium' }, false),
  })
  assert.deepEqual(readState(legacy), full({ light: 'soft', dark: 'medium' }))
  assert.equal(legacy.calls.setItem.length, 0, 'an old valid cache must not be repaired')

  // A pre-2026-12-31 cache without feature fields is valid too: every switch
  // resolves to its shipped default and no write happens.
  const beforeFeatures = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: STATE_VERSION, light: 'soft', dark: 'medium' }),
  })
  assert.deepEqual(readState(beforeFeatures), full({ light: 'soft', dark: 'medium' }))
  assert.equal(beforeFeatures.calls.setItem.length, 0)

  // A cache with a feature turned off reports it.
  const withFeature = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: STATE_VERSION, light: 'soft', dark: 'medium', tableTools: false }),
  })
  assert.deepEqual(readState(withFeature), full({ light: 'soft', dark: 'medium' }, { tableTools: false }))
})

test('readState falls back to defaults when the key is missing or unreadable', () => {
  const empty = createMemoryStorage()
  assertDefaults(readState(empty))

  const hostile = {
    getItem() {
      throw new Error('SecurityError')
    },
    setItem() {
      throw new Error('SecurityError')
    },
  }
  assertDefaults(readState(hostile))

  const numericPayload = createMemoryStorage({ [STORAGE_KEY]: 42 })
  assertDefaults(readState(numericPayload))
})

test('readState repairs malformed JSON and unknown payloads by rewriting defaults', () => {
  const malformed = createMemoryStorage({ [STORAGE_KEY]: '{"version":1,' })
  assertDefaults(readState(malformed))
  assert.deepEqual(malformed.calls.setItem, [
    [STORAGE_KEY, JSON.stringify({ version: 1, ...DEFAULT_FULL })],
  ])

  for (const payload of [
    JSON.stringify({ version: 2, light: 'soft', dark: 'hard', colorMode: true }),
    JSON.stringify({ version: 1, light: 'ultra', dark: 'hard' }),
    JSON.stringify({ version: 1, light: 'soft' }),
    JSON.stringify([]),
    'null',
    '"hard"',
  ]) {
    const storage = createMemoryStorage({ [STORAGE_KEY]: payload })
    assertDefaults(readState(storage))
    assert.equal(storage.calls.setItem.length, 1, `expected a repair write for ${payload}`)
    assert.deepEqual(JSON.parse(storage.values.get(STORAGE_KEY)), {
      version: 1,
      ...DEFAULT_FULL,
    })
  }
})

test('readState does not rewrite a valid payload with unknown extra fields', () => {
  const storage = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: 1, light: 'medium', dark: 'soft', extra: 'kept' }),
  })
  assert.deepEqual(readState(storage), full({ light: 'medium', dark: 'soft' }))
  assert.equal(storage.calls.setItem.length, 0)
})

test('writeState persists the versioned payload and reports success', () => {
  const storage = createMemoryStorage()
  assert.equal(writeState({ light: 'soft', dark: 'hard' }, storage), true)
  assert.equal(storage.calls.setItem.length, 1)
  const [key, raw] = storage.calls.setItem[0]
  assert.equal(key, STORAGE_KEY)
  assert.deepEqual(JSON.parse(raw), { version: 1, ...full({ light: 'soft', dark: 'hard' }) })

  assert.equal(writeState({ light: 'hard', dark: 'medium', tableTools: false }, storage), true)
  assert.deepEqual(JSON.parse(storage.values.get(STORAGE_KEY)), {
    version: 1,
    ...full({ light: 'hard', dark: 'medium' }, { tableTools: false }),
  })
})

test('writeState drops a retired colorMode field instead of persisting it', () => {
  const storage = createMemoryStorage()
  assert.equal(writeState({ light: 'soft', dark: 'hard', colorMode: false }, storage), true)
  const raw = JSON.parse(storage.values.get(STORAGE_KEY))
  assert.deepEqual(raw, { version: 1, ...full({ light: 'soft', dark: 'hard' }) })
  assert.equal(Object.prototype.hasOwnProperty.call(raw, 'colorMode'), false)
})

test('writeState normalizes invalid fields before writing', () => {
  const storage = createMemoryStorage()
  assert.equal(writeState({ light: 'ultra', dark: 'soft' }, storage), true)
  assert.deepEqual(JSON.parse(storage.values.get(STORAGE_KEY)), {
    version: 1,
    ...full({ light: 'hard', dark: 'soft' }),
  })
  // Hostile input (not an object) still writes the default state.
  writeState(undefined, storage)
  assert.deepEqual(JSON.parse(storage.values.get(STORAGE_KEY)), {
    version: 1,
    ...DEFAULT_FULL,
  })
})

test('writeState fails silently for unavailable or failing storage', () => {
  assert.equal(writeState({ light: 'hard', dark: 'soft' }), false)
  assert.equal(writeState({ light: 'hard', dark: 'soft' }, null), false)
  assert.equal(writeState({ light: 'hard', dark: 'soft' }, createThrowingStorage()), false)
  assert.equal(writeState({ light: 'hard', dark: 'soft' }, { getItem: () => null }), false)
})

test('state survives a write/read round trip', () => {
  const storage = createMemoryStorage()
  for (const state of [
    full({ light: 'hard', dark: 'soft' }),
    full({ light: 'soft', dark: 'hard' }),
    full({ light: 'medium', dark: 'medium' }),
    full({ light: 'soft', dark: 'soft' }),
    full({ light: 'soft', dark: 'soft' }, { workspaceStatusTray: false, tableTools: false }),
  ]) {
    assert.equal(writeState(state, storage), true)
    assert.deepEqual(readState(storage), state)
  }
})

test('resetState restores the Enchanted defaults and persists them', () => {
  const storage = createMemoryStorage({
    [STORAGE_KEY]: storedPayload({ light: 'soft', dark: 'hard' }, false),
  })
  const reset = resetState(storage)
  assert.deepEqual(reset, DEFAULT_FULL)
  assert.deepEqual(JSON.parse(storage.values.get(STORAGE_KEY)), {
    version: 1,
    ...DEFAULT_FULL,
  })
  // Still returns the defaults when the write fails.
  const failed = resetState(createThrowingStorage())
  assert.deepEqual(failed, DEFAULT_FULL)
})

test('normalizeStrengths validates the unversioned Host section', () => {
  assert.deepEqual(normalizeStrengths({ light: 'soft', dark: 'medium' }), {
    light: 'soft',
    dark: 'medium',
  })
  // The Host section is unversioned, so a stray version must not discard it.
  assert.deepEqual(normalizeStrengths({ version: 99, light: 'soft', dark: 'medium' }), {
    light: 'soft',
    dark: 'medium',
  })
  assert.deepEqual(normalizeStrengths({ light: 'nope', dark: 'hard' }), {
    light: DEFAULT_STATE.light,
    dark: 'hard',
  })
  for (const hostile of [null, undefined, 'hard', [1, 2], 42]) {
    assert.deepEqual(normalizeStrengths(hostile), {
      light: DEFAULT_STATE.light,
      dark: DEFAULT_STATE.dark,
    })
  }
  // A 0.4.x Host section still carries the retired colorMode flag: ignored.
  assert.deepEqual(normalizeStrengths({ light: 'soft', dark: 'medium', colorMode: false }), {
    light: 'soft',
    dark: 'medium',
  })
  // Unknown extra fields (including the feature toggles, which live in
  // normalizeStateFields) are ignored, never copied.
  assert.deepEqual(normalizeStrengths({ light: 'soft', dark: 'hard', extra: true, tableTools: false }), {
    light: 'soft',
    dark: 'hard',
  })
})

test('readStoredState reports a real choice and never repairs or defaults', () => {
  const valid = storedPayload({ light: 'soft', dark: 'hard' }, true)
  const storage = createMemoryStorage({ [STORAGE_KEY]: valid })
  assert.deepEqual(readStoredState(storage), {
    version: STATE_VERSION,
    ...full({ light: 'soft', dark: 'hard' }),
  })
  assert.equal(storage.calls.setItem.length, 0, 'readStoredState must not rewrite the cache')

  // A 0.4.x payload with the retired flag is still a real choice; the flag is
  // not part of the reported state.
  const legacy = createMemoryStorage({
    [STORAGE_KEY]: storedPayload({ light: 'soft', dark: 'hard' }, false),
  })
  assert.deepEqual(readStoredState(legacy), {
    version: STATE_VERSION,
    ...full({ light: 'soft', dark: 'hard' }),
  })
  assert.equal(legacy.calls.setItem.length, 0)

  // A cache carrying a switched-off feature reports it (a real user choice).
  const featureChoice = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: STATE_VERSION, light: 'hard', dark: 'soft', workspaceStatusTray: false }),
  })
  assert.deepEqual(readStoredState(featureChoice), {
    version: STATE_VERSION,
    ...full({ light: 'hard', dark: 'soft' }, { workspaceStatusTray: false }),
  })

  // Absent key, unreadable storage, malformed JSON, unknown version and an
  // invalid strength all mean "nothing worth migrating".
  for (const storage of [
    createMemoryStorage(),
    createThrowingStorage(),
    createMemoryStorage({ [STORAGE_KEY]: '{oops' }),
    createMemoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: 99, light: 'soft', dark: 'hard' }) }),
    createMemoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: STATE_VERSION, light: 'nope', dark: 'hard' }) }),
    createMemoryStorage({ [STORAGE_KEY]: 'null' }),
  ]) {
    assert.equal(readStoredState(storage), null)
  }
  assert.equal(readStoredState(undefined), null)

  // A valid default pairing is still a stored choice (readState and
  // readStoredState must agree on validity); the migration decides separately
  // whether it is worth seeding.
  const defaults = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({
      version: STATE_VERSION,
      light: DEFAULT_STATE.light,
      dark: DEFAULT_STATE.dark,
    }),
  })
  assert.deepEqual(readStoredState(defaults), {
    version: STATE_VERSION,
    ...DEFAULT_FULL,
  })
})

test('readStoredState ignores unknown extra fields like readState does', () => {
  const storage = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: STATE_VERSION, light: 'medium', dark: 'soft', extra: 'kept' }),
  })
  assert.deepEqual(readStoredState(storage), {
    version: STATE_VERSION,
    ...full({ light: 'medium', dark: 'soft' }),
  })
  assert.equal(storage.calls.setItem.length, 0)
})

test('normalizeFeatures keeps only boolean switches and fills defaults', () => {
  assert.deepEqual(normalizeFeatures({}), FEATURE_DEFAULTS)
  assert.deepEqual(normalizeFeatures(null), FEATURE_DEFAULTS)
  assert.deepEqual(normalizeFeatures({ tableTools: false, codeColoring: 'off', islandPreview: false, extra: 1 }), {
    workspaceStatusTray: true,
    workspaceTreeGuides: true,
    statusTriage: true,
    tableTools: false,
    cursorAnimation: true,
  })
  const source = Object.freeze({ tableTools: false })
  const normalized = normalizeFeatures(source)
  assert.notEqual(normalized, source)
  assert.equal(normalized.tableTools, false)
})
