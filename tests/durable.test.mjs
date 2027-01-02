/**
 * Unit tests for the Client-side durability helpers (`src/durable.js`).
 *
 * These functions are the contract between three parties: the Host settings
 * form (`ctx.configForms`), the first-paint boot hint
 * (`window.__EVERFOREST_BOOT__`), and the localStorage cache. They are pure,
 * so they are tested directly instead of through the VM bundle harness.
 *
 * The state is the two palette strengths plus the three feature toggles of
 * `src/features.js`. A strength write carries both strengths in one atomic
 * mutation (`stateToSetOps`); a feature toggle writes only its own field
 * (`featureSetOps`); the seed migration writes the whole state once
 * (`stateToFullSetOps`); "restore defaults" unsets every field. A missing
 * feature field counts as its default (`true`), so an older Host section or
 * cache stays valid.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { DEFAULT_STATE, STRENGTHS } from '../src/palette.js'
import { FEATURE_DEFAULTS, FEATURE_KEYS } from '../src/features.js'
import { STORAGE_KEY, STATE_VERSION } from '../src/state.js'
import {
  ENTRY_ID,
  bootHintState,
  featureSetOps,
  featuresToSetOps,
  hasUserLayer,
  isDefaultState,
  shouldSeed,
  stateFromHost,
  stateToFullSetOps,
  stateToSetOps,
  stateToUnsetOps,
  statesEqual,
} from '../src/durable.js'

const full = (pair, features = {}) => ({ ...pair, ...FEATURE_DEFAULTS, ...features })
const defaults = full({ light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark })

test('ENTRY_ID and the storage/version constants are the documented contract', () => {
  assert.equal(ENTRY_ID, 'everforest')
  assert.equal(STORAGE_KEY, 'dsh-everforest/v1')
  assert.equal(STATE_VERSION, 1)
})

test('hasUserLayer treats the settings form\'s empty override object as "no choice"', () => {
  // The settings service defaults `user` to `{}` (not undefined); a truthiness
  // test would therefore report a user layer forever.
  assert.equal(hasUserLayer({}), false)
  assert.equal(hasUserLayer({ light: 'soft' }), true)
  assert.equal(hasUserLayer({ dark: 'hard' }), true)
  assert.equal(hasUserLayer({ tableTools: false }), true, 'a feature toggle is a user layer too')
  // A 0.4.x patch that only ever stored the retired flag still counts as a user
  // layer; its strengths resolve to the shipped defaults either way.
  assert.equal(hasUserLayer({ colorMode: true }), true)
  for (const hostile of [undefined, null, 'hard', 42, ['soft'], true]) {
    assert.equal(hasUserLayer(hostile), false)
  }
})

test('stateFromHost validates strengths and feature booleans', () => {
  assert.deepEqual(stateFromHost({ light: 'soft', dark: 'medium' }), full({ light: 'soft', dark: 'medium' }))
  // A 0.4.x Host section still carries the retired colorMode flag: ignored.
  assert.deepEqual(stateFromHost({ light: 'soft', dark: 'medium', colorMode: false }), full({ light: 'soft', dark: 'medium' }))
  // Valid feature booleans are kept; non-booleans fall back to the default.
  assert.deepEqual(
    stateFromHost({ light: 'soft', dark: 'medium', workspaceStatusTray: false, tableTools: 'no' }),
    full({ light: 'soft', dark: 'medium' }, { workspaceStatusTray: false }),
  )

  // One invalid side keeps the valid one.
  assert.deepEqual(stateFromHost({ light: 'nope', dark: 'hard' }), full({ light: DEFAULT_STATE.light, dark: 'hard' }))
  assert.deepEqual(stateFromHost({ light: 'medium', dark: 'nope' }), full({ light: 'medium', dark: DEFAULT_STATE.dark }))

  // Missing/undefined sections resolve to the shipped defaults.
  for (const hostile of [undefined, null, {}, [], 'hard']) {
    assert.deepEqual(stateFromHost(hostile), defaults)
  }

  // A Host value can never escape the enum / boolean contract.
  for (const strength of STRENGTHS) {
    const state = stateFromHost({ light: strength, dark: strength, colorMode: 'yes', islandPreview: false, codeColoring: 'off' })
    assert.ok(STRENGTHS.includes(state.light))
    assert.ok(STRENGTHS.includes(state.dark))
    assert.equal(Object.prototype.hasOwnProperty.call(state, 'colorMode'), false)
    assert.equal(Object.prototype.hasOwnProperty.call(state, 'islandPreview'), false)
    assert.equal(Object.prototype.hasOwnProperty.call(state, 'codeColoring'), false)
  }
})

test('statesEqual and isDefaultState compare strengths and every feature toggle', () => {
  const base = full({ light: 'hard', dark: 'soft' })
  assert.equal(statesEqual(base, full({ light: 'hard', dark: 'soft' })), true)
  assert.equal(statesEqual(base, full({ light: 'soft', dark: 'hard' })), false)
  assert.equal(statesEqual(base, full({ light: 'hard', dark: 'medium' })), false)
  assert.equal(statesEqual(base, full({ light: 'hard', dark: 'soft' }, { tableTools: false })), false)
  assert.equal(
    statesEqual(full({ light: 'hard', dark: 'soft' }, { statusTriage: false }), full({ light: 'hard', dark: 'soft' }, { statusTriage: false })),
    true,
  )
  assert.equal(
    statesEqual(full({ light: 'hard', dark: 'soft' }, { codeColoring: false }), base),
    true,
    'retired switch fields are ignored',
  )
  // Missing feature fields count as defaults on both sides.
  assert.equal(statesEqual({ light: 'hard', dark: 'soft' }, base), true)
  assert.equal(statesEqual({ light: 'hard', dark: 'soft' }, full({ light: 'hard', dark: 'soft' }, { tableTools: false })), false)

  assert.equal(isDefaultState(base), true)
  assert.equal(isDefaultState({ light: 'hard', dark: 'soft' }), true, 'missing feature fields are defaults')
  // The retired flag no longer participates in the predicate: a legacy object
  // carrying it is still the default pairing.
  assert.equal(isDefaultState({ light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark, colorMode: false }), true)
  assert.equal(isDefaultState(full({ light: DEFAULT_STATE.light, dark: 'hard' })), false)
  assert.equal(isDefaultState(full({ light: 'medium', dark: DEFAULT_STATE.dark })), false)
  assert.equal(isDefaultState(full({ light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark }, { tableTools: false })), false)
})

test('set ops carry both strengths in one atomic mutation', () => {
  assert.deepEqual(stateToSetOps({ light: 'soft', dark: 'hard' }), [
    { op: 'set', path: ['light'], value: 'soft' },
    { op: 'set', path: ['dark'], value: 'hard' },
  ])
  // A stale colorMode key in the input is not written back.
  assert.deepEqual(stateToSetOps({ light: 'hard', dark: 'soft', colorMode: false }), [
    { op: 'set', path: ['light'], value: 'hard' },
    { op: 'set', path: ['dark'], value: 'soft' },
  ])
})

test('feature set ops write only their own field', () => {
  assert.deepEqual(featureSetOps('tableTools', false), [{ op: 'set', path: ['tableTools'], value: false }])
  assert.deepEqual(featureSetOps('statusTriage', true), [{ op: 'set', path: ['statusTriage'], value: true }])
  assert.deepEqual(FEATURE_KEYS.map((key) => featureSetOps(key, true)[0].path[0]), FEATURE_KEYS)
  // Unknown keys and non-booleans are ignored, never written.
  assert.deepEqual(featureSetOps('nope', false), [])
  assert.deepEqual(featureSetOps('tableTools', 'false'), [])
  assert.deepEqual(featureSetOps('light', 'soft'), [])
  assert.deepEqual(featureSetOps('islandPreview', false), [], 'the retired preview switch cannot be written')
  assert.deepEqual(featureSetOps('codeColoring', false), [], 'the retired code-colouring switch cannot be written')
})

test('featuresToSetOps and stateToFullSetOps write every field for the seed migration', () => {
  assert.deepEqual(featuresToSetOps({ tableTools: false }), [
    { op: 'set', path: ['workspaceStatusTray'], value: true },
    { op: 'set', path: ['workspaceTreeGuides'], value: true },
    { op: 'set', path: ['statusTriage'], value: true },
    { op: 'set', path: ['tableTools'], value: false },
    { op: 'set', path: ['cursorAnimation'], value: true },
  ])
  assert.deepEqual(stateToFullSetOps({ light: 'soft', dark: 'hard', tableTools: false }), [
    { op: 'set', path: ['light'], value: 'soft' },
    { op: 'set', path: ['dark'], value: 'hard' },
    { op: 'set', path: ['workspaceStatusTray'], value: true },
    { op: 'set', path: ['workspaceTreeGuides'], value: true },
    { op: 'set', path: ['statusTriage'], value: true },
    { op: 'set', path: ['tableTools'], value: false },
    { op: 'set', path: ['cursorAnimation'], value: true },
  ])
})

test('unset ops clear both strengths and every feature toggle', () => {
  assert.deepEqual(stateToUnsetOps(), [
    { op: 'unset', path: ['light'] },
    { op: 'unset', path: ['dark'] },
    { op: 'unset', path: ['workspaceStatusTray'] },
    { op: 'unset', path: ['workspaceTreeGuides'] },
    { op: 'unset', path: ['statusTriage'] },
    { op: 'unset', path: ['tableTools'] },
    { op: 'unset', path: ['cursorAnimation'] },
  ])
})

test('shouldSeed only migrates a real cache choice when the Host has no choice', () => {
  const chosen = full({ light: 'soft', dark: 'hard' })
  assert.equal(shouldSeed({}, chosen), true, 'an older choice must be seeded once')
  assert.equal(shouldSeed({}, defaults), false, 'seeding the shipped default is pointless')
  assert.equal(shouldSeed({}, null), false, 'no cache means nothing to migrate')
  assert.equal(shouldSeed({ light: 'medium' }, chosen), false, 'the Host already has a choice')
  assert.equal(shouldSeed({ colorMode: true }, defaults), false, 'the Host already has a (legacy) user layer')
  assert.equal(shouldSeed({ tableTools: false }, defaults), false, 'a feature override is already a Host choice')

  // A cache whose only choice is a switched-off feature is a real choice too.
  assert.equal(shouldSeed({}, full({ light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark }, { tableTools: false })), true)

  // A legacy cache without the feature fields is the shipped defaults unless a strength differs.
  assert.equal(shouldSeed({}, { light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark }), false)
  assert.equal(shouldSeed({}, { light: 'medium', dark: DEFAULT_STATE.dark }), true)

  // A partial Host layer still counts as a choice: never overwrite it.
  assert.equal(shouldSeed({ light: 'medium' }, chosen), false)
})

test('bootHintState accepts the versioned state the Host row publishes', () => {
  assert.deepEqual(bootHintState({ version: STATE_VERSION, light: 'soft', dark: 'medium' }), full({ light: 'soft', dark: 'medium' }))
  assert.deepEqual(
    bootHintState({ version: STATE_VERSION, light: 'soft', dark: 'medium', workspaceStatusTray: false, statusTriage: false, tableTools: false, islandPreview: false, codeColoring: false }),
    full({ light: 'soft', dark: 'medium' }, { workspaceStatusTray: false, statusTriage: false, tableTools: false }),
  )

  // Invalid fields fall back per side, exactly like the cache normalizer.
  assert.deepEqual(bootHintState({ version: STATE_VERSION, light: 'nope', dark: 'hard' }), full({ light: DEFAULT_STATE.light, dark: 'hard' }))
  assert.deepEqual(
    bootHintState({ version: STATE_VERSION, light: 'soft', dark: 'hard', tableTools: 'no' }),
    full({ light: 'soft', dark: 'hard' }),
  )

  // The hint never leaks unknown keys into the Client state.
  assert.deepEqual(bootHintState({ version: STATE_VERSION, light: 'soft', dark: 'hard', colorMode: true }), full({ light: 'soft', dark: 'hard' }))

  // No hint (old Host bundle, direct Client load) or a foreign shape means
  // "fall back to the localStorage cache".
  for (const hostile of [undefined, null, 'hard', 42, [], {}, { light: 'soft', dark: 'hard' }]) {
    assert.equal(bootHintState(hostile), null)
  }
  assert.equal(bootHintState({ version: 99, light: 'soft', dark: 'hard' }), null)
})
