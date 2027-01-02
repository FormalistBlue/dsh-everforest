/**
 * Host-half tests: the durable `Config` and the first-paint palette row.
 *
 * The Host half contributes one structured `webserver/index-inject` row (a body
 * script) that repaints DSH's pre-Client boot HTML with the current Everforest
 * palette. These tests pin the row shape and, more importantly, the invariant
 * that the script's embedded values are exactly the Client token layer's values
 * for the same variant — a drift between the two would flash one palette and
 * then switch to another.
 *
 * Since 0.3.0 the row's fallback pair comes from the Host-backed `Config`
 * (`settings.describe()` projects its volatile fields into the form the Client
 * edits), while the browser's `localStorage` payload is the fresher cache and
 * therefore wins. Since 2026-10-24 color mode is a shipped default with no
 * switch, and the boot row also carries the three feature switches. Both
 * directions are covered here.
 *
 * The script itself is executed in a `node:vm` sandbox with a minimal fake DOM,
 * the same realm trick tests/integration.test.mjs uses for `client.js`.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'

import { BOOT_TOKENS, Config, ENTRY_ID, apply, createBootScript } from '../index.js'
import { hostState } from '../src/host-config.js'
import { FEATURE_DEFAULTS, FEATURE_KEYS } from '../src/features.js'
import { DEFAULT_STATE, STRENGTHS } from '../src/palette.js'
import { STORAGE_KEY, STATE_VERSION } from '../src/state.js'
import { tokensFor } from '../src/tokens.js'

const BOOT_HINT = '__EVERFOREST_BOOT__'
const CODE_BLOCK_TOKEN = '--dsw-alias-markdown-code-block'

const DEFAULT_FULL = { light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark, ...FEATURE_DEFAULTS }

/** One state / hint object with the feature defaults and optional overrides. */
function full(light, dark, features = {}) {
  return { light, dark, ...FEATURE_DEFAULTS, ...features }
}

/** The versioned hint the boot row publishes. */
function hint(light, dark, features = {}) {
  return { version: STATE_VERSION, ...full(light, dark, features) }
}

/**
 * Run a generated boot script against a fake document.
 *
 * @param {object} [options]
 * @param {string} [options.text] - pre-generated script text; built from `host` when absent.
 * @param {{ light: string, dark: string }} [options.host] - Host-backed fallback pair.
 * @param {boolean} [options.dark] - `body[data-ds-dark-theme]` (ui-theme resolved the scheme).
 * @param {string | null} [options.source] - `html[data-ds-theme-source]`; `null` means ui-theme's row did not run.
 * @param {string | null} [options.stored] - raw localStorage payload.
 * @param {boolean} [options.osDark] - `matchMedia('(prefers-color-scheme: dark)')`.
 * @param {boolean} [options.storageThrows] - make localStorage.getItem throw (sandboxed storage).
 * @param {boolean} [options.missingBody] - document.body is null (head-only execution).
 * @returns {{ written: Map<string, string>, window: object }} properties written
 *   through `body.style.setProperty`, plus the sandbox `window` (for the hint).
 */
function runBootScript ({ text, host, dark = false, source = null, stored = null, osDark = false, storageThrows = false, missingBody = false } = {}) {
  const written = new Map()
  const body = missingBody ? null : {
    hasAttribute: (name) => name === 'data-ds-dark-theme' ? dark : false,
    style: {
      setProperty: (name, value) => {
        written.set(name, value)
      },
    },
  }
  const document = {
    body,
    documentElement: {
      getAttribute: (name) => name === 'data-ds-theme-source' ? source : null,
    },
  }
  const localStorage = {
    getItem: (key) => {
      assert.equal(key, STORAGE_KEY, 'boot script reads the versioned storage key')
      if (storageThrows) throw new Error('storage is blocked')
      return stored
    },
  }
  const window = {}
  const sandbox = { document, localStorage, window, matchMedia: () => ({ matches: osDark }) }
  const script = text ?? createBootScript(host)
  vm.runInNewContext(script, sandbox, { filename: 'dsh-everforest-boot.js' })
  return { written, window }
}

/** The boot tokens painted for every state (code colouring is always on). */
function bootTokenNames() {
  return [...BOOT_TOKENS]
}

/** Expected boot values for one variant, straight from the Client token layer. */
function expectedBootValues (scheme, strength) {
  const overlay = tokensFor({ light: strength, dark: strength })
  return Object.fromEntries(bootTokenNames().map((name) => [name, overlay[name][scheme]]))
}

/** Assert a run wrote exactly the expected boot subset for one variant. */
function assertPalette (written, scheme, strength, label) {
  const expected = expectedBootValues(scheme, strength)
  assert.deepEqual([...written.keys()], bootTokenNames(), `${label}: unexpected token set`)
  for (const [name, value] of Object.entries(expected)) {
    assert.equal(written.get(name), value, `${label}: ${name} does not match the Client layer`)
  }
}

/**
 * Fake Host context: records `webserver/index-inject` listeners, the optional
 * `settings` wiring, and effect disposers.
 *
 * @param {object} [options]
 * @param {boolean} [options.settings] - provide the `settings` service to `ctx.inject`.
 * @param {boolean} [options.injectThrows] - make `ctx.inject` itself throw (legacy host).
 * @param {boolean} [options.configureThrows] - make `settings.configure` throw.
 */
function createHostHarness ({ settings = true, injectThrows = false, configureThrows = false } = {}) {
  const recorded = {
    listeners: [],
    injectCalls: [],
    configureCalls: [],
    effects: [],
    settingsWarn: [],
  }
  const ctx = {
    fiber: { entry: { id: ENTRY_ID } },
    on: (event, listener) => {
      assert.equal(event, 'webserver/index-inject')
      recorded.listeners.push(listener)
      return () => {}
    },
    inject: (services, callback) => {
      recorded.injectCalls.push({ services: [...services], callback })
      if (injectThrows) throw new Error('ctx.inject is unavailable on this host')
      if (!settings) return
      const child = {
        settings: {
          configure: (presentation, owner) => {
            recorded.configureCalls.push({ presentation, owner })
            if (configureThrows) throw new Error('configure failed')
            return () => {}
          },
        },
        effect: (factory, label) => {
          const disposer = factory()
          recorded.effects.push({ label, disposer })
          return disposer
        },
      }
      callback(child)
    },
  }
  return { ctx, recorded }
}

/** Emit the index-inject table once and return the palette script row the plugin appended. */
function emitRow (harness) {
  const table = []
  assert.equal(harness.recorded.listeners.length, 1, 'the Host half must subscribe once')
  harness.recorded.listeners[0](table)
  // Two rows: the first-paint palette script and the static Plugin Manager
  // frame style (see `pluginFrameStyles()` in index.js).
  assert.equal(table.length, 2, 'the Host half must add the palette row and the frame style row')
  const row = table.find((entry) => entry.kind === 'script')
  assert.ok(row, 'the palette row is missing')
  return row
}

/** Mutable volatile config references, like the Loader's in-place updates. */
function createLiveConfig (initial = {}) {
  const values = { ...DEFAULT_FULL, ...initial }
  return {
    config: {
      light: { get: () => values.light },
      dark: { get: () => values.dark },
      workspaceStatusTray: { get: () => values.workspaceStatusTray },
      workspaceTreeGuides: { get: () => values.workspaceTreeGuides },
      statusTriage: { get: () => values.statusTriage },
      tableTools: { get: () => values.tableTools },
      cursorAnimation: { get: () => values.cursorAnimation },
    },
    values,
  }
}

test('Config declares the two strengths and five live-editable feature switches', () => {
  assert.equal(ENTRY_ID, 'everforest')
  const json = Config.toJSON()
  assert.ok(json, 'Config.toJSON() must produce a serializable document')

  // `dsh-settings` projects only fields whose nearest volatile ancestor is live.
  // Marking the leaves (not the whole object) is required: schemastery rejects
  // a volatile field inside a volatile object.
  // The switches stay flat top-level fields: schemastery rejects volatile
  // inside volatile, and the settings form's mutation paths stay one segment.
  const fields = Config.dict
  assert.deepEqual(Object.keys(fields).sort(), ['cursorAnimation', 'dark', 'light', 'statusTriage', 'tableTools', 'workspaceStatusTray', 'workspaceTreeGuides'])
  assert.equal(fields.light.meta.volatile, true, 'light must be volatile (live-editable)')
  assert.equal(fields.dark.meta.volatile, true, 'dark must be volatile (live-editable)')
  assert.equal(fields.light.meta.default, DEFAULT_STATE.light)
  assert.equal(fields.dark.meta.default, DEFAULT_STATE.dark)
  for (const key of FEATURE_KEYS) {
    assert.equal(fields[key].meta.volatile, true, `${key} must be volatile (live-editable)`)
    assert.equal(fields[key].meta.default, FEATURE_DEFAULTS[key], `${key} default`)
  }

  // The Loader validates hand-edited profile patches with this schema.
  const parsed = Config({})
  assert.equal(parsed.light.get(), DEFAULT_STATE.light)
  assert.equal(parsed.dark.get(), DEFAULT_STATE.dark)
  for (const key of FEATURE_KEYS) assert.equal(parsed[key].get(), FEATURE_DEFAULTS[key])
  assert.equal(Config({ light: 'soft' }).light.get(), 'soft')
  assert.equal(Config({ tableTools: false }).tableTools.get(), false)
  assert.throws(() => Config({ light: 'nope' }), 'an invalid hand-edited strength must be rejected')
  assert.throws(() => Config({ light: 'hard', dark: 'nope' }))
  assert.throws(() => Config({ tableTools: 'no' }), 'an invalid hand-edited switch must be rejected')

  // Compatibility: a 0.4.x profile patch still carries `colorMode`, and an older
  // profile may still carry the retired preview / code-colouring switches.
  // schemastery tolerates unknown keys, so the entry keeps activating and the
  // stale values are simply ignored (no throw, no field in the projected form).
  for (const legacy of [
    { light: 'soft', colorMode: true },
    { colorMode: false },
    { colorMode: 'on' },
    { islandPreview: false, codeColoring: false },
    { islandPreview: true, codeColoring: 'off' },
  ]) {
    assert.doesNotThrow(() => Config(legacy), `a legacy key must not reject the patch: ${JSON.stringify(legacy)}`)
    const legacyParsed = Config(legacy)
    for (const key of FEATURE_KEYS) assert.equal(legacyParsed[key].get(), FEATURE_DEFAULTS[key])
  }
  assert.equal(Object.prototype.hasOwnProperty.call(Config.dict, 'colorMode'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(Config.dict, 'islandPreview'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(Config.dict, 'codeColoring'), false)
})

test('hostState() reads volatile references at call time and validates each side', () => {
  const live = createLiveConfig()
  assert.deepEqual(hostState(live.config), DEFAULT_FULL)

  live.values.light = 'soft'
  live.values.dark = 'hard'
  assert.deepEqual(hostState(live.config), full('soft', 'hard'))

  live.values.tableTools = false
  live.values.statusTriage = false
  assert.deepEqual(hostState(live.config), full('soft', 'hard', { statusTriage: false, tableTools: false }))

  // The boot state never carries a colorMode field; a stray legacy one is ignored.
  assert.equal(Object.prototype.hasOwnProperty.call(hostState(live.config), 'colorMode'), false)
  assert.deepEqual(hostState({ ...live.config, colorMode: { get: () => false } }), full('soft', 'hard', { statusTriage: false, tableTools: false }))
  // Retired preview / code-colouring config fields are ignored as well.
  assert.deepEqual(
    hostState({
      ...live.config,
      islandPreview: { get: () => false },
      codeColoring: { get: () => false },
    }),
    full('soft', 'hard', { statusTriage: false, tableTools: false }),
  )

  // Missing feature references fall back to their shipped default (a Host that
  // only knew the strengths still boots with every feature on).
  assert.deepEqual(hostState({ light: { get: () => 'soft' }, dark: { get: () => 'hard' } }), full('soft', 'hard'))

  // Defensive: the boot row embeds strings and booleans, so anything outside
  // the enum / boolean must fall back instead of reaching the script.
  assert.deepEqual(hostState({ light: { get: () => 'nope' }, dark: { get: () => 42 }, tableTools: { get: () => 'no' } }), DEFAULT_FULL)
  assert.deepEqual(hostState({ light: { get: () => { throw new Error('throwing reference') } } }), DEFAULT_FULL)
  assert.deepEqual(hostState(undefined), DEFAULT_FULL)
  assert.deepEqual(hostState(null), DEFAULT_FULL)
})

test('apply() contributes exactly one body script row', () => {
  const { ctx, recorded } = createHostHarness()
  apply(ctx)
  const row = emitRow({ recorded })
  assert.equal(row.kind, 'script')
  assert.equal(row.placement, 'body', 'the row must run after <body> exists and before the deferred Client script')
  assert.equal(typeof row.text, 'string')
  assert.ok(row.text.length > 500)

  // Rows cross IPC on Desktop and are rendered into HTML on Web: they must be
  // plain JSON data and must never terminate the surrounding <script> element.
  assert.deepEqual(JSON.parse(JSON.stringify(row)), { kind: 'script', placement: 'body', text: row.text })
  assert.doesNotMatch(row.text, /<\/script/i)
  assert.doesNotMatch(row.text, /<!--|<style|!important/i, 'inline body properties must not be frozen by !important CSS')

  // The settings presentation is optional wiring: the auto-generated duplicate
  // page is disabled because this plugin ships its own Settings section.
  assert.equal(recorded.injectCalls.length, 1)
  assert.deepEqual(recorded.injectCalls[0].services, ['settings'])
  assert.deepEqual(recorded.configureCalls.map((entry) => entry.presentation), [{ auto: false }])
  assert.equal(recorded.configureCalls[0].owner, ctx.fiber)
  assert.equal(recorded.effects.length, 1)
})

test('apply() keeps working when the Host has no settings service', () => {
  const { ctx, recorded } = createHostHarness({ settings: false })
  assert.doesNotThrow(() => apply(ctx))
  emitRow({ recorded })
  assert.equal(recorded.configureCalls.length, 0)

  const legacy = createHostHarness({ injectThrows: true })
  assert.doesNotThrow(() => apply(legacy.ctx))
  emitRow(legacy)
})

test('a throwing settings.configure never fails the Host plugin', () => {
  const warnings = []
  const originalWarn = console.warn
  console.warn = (...args) => warnings.push(args.join(' '))
  try {
    const { ctx, recorded } = createHostHarness({ configureThrows: true })
    assert.doesNotThrow(() => apply(ctx))
    emitRow({ recorded })
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /Settings page/)
  } finally {
    console.warn = originalWarn
  }
})

test('the rows are appended for every index-inject emit (fresh table each time)', () => {
  const { ctx, recorded } = createHostHarness()
  apply(ctx)
  const first = []
  const second = []
  recorded.listeners[0](first)
  recorded.listeners[0](second)
  assert.equal(first.length, 2)
  assert.equal(second.length, 2)
  assert.deepEqual(first, second)
})

test('every emit reads the current Host value instead of freezing it at apply()', () => {
  const live = createLiveConfig()
  const { ctx, recorded } = createHostHarness()
  apply(ctx, live.config)

  const firstText = emitRow({ recorded }).text
  const first = runBootScript({ text: firstText, source: 'light' })
  const firstExpected = expectedBootValues('light', DEFAULT_STATE.light)
  assert.equal(first.written.get('--dsw-alias-bg-base'), firstExpected['--dsw-alias-bg-base'])

  // The Loader commits volatile updates in place, without remounting; the next
  // emit must pick the new pair up.
  live.values.light = 'soft'
  live.values.dark = 'hard'
  live.values.tableTools = false
  const secondText = emitRow({ recorded }).text
  assert.notEqual(secondText, firstText, 'the row text was frozen at apply time')
  const second = runBootScript({ text: secondText, source: 'dark', dark: true })
  const secondExpected = expectedBootValues('dark', 'hard')
  assert.equal(second.written.get('--dsw-alias-bg-base'), secondExpected['--dsw-alias-bg-base'])

  // The Host pair is also what the boot hint publishes for the Client first frame.
  assert.deepEqual(
    { ...second.window[BOOT_HINT] },
    hint('soft', 'hard', { tableTools: false }),
  )
})

test('host fallback paints a fresh browser profile; the localStorage cache still wins', () => {
  const host = full('soft', 'medium')

  // No cache at all (new browser / random port / cleared site data): paint Host.
  const fresh = runBootScript({ host, source: 'light' })
  assertPalette(fresh.written, 'light', 'soft', 'fresh light')
  const freshDark = runBootScript({ host, source: 'dark', dark: true })
  assertPalette(freshDark.written, 'dark', 'medium', 'fresh dark')
  assert.deepEqual({ ...fresh.window[BOOT_HINT] }, hint('soft', 'medium'))

  // A valid cache is fresher than a Desktop payload frozen at Host-ready time.
  const cached = JSON.stringify({ version: STATE_VERSION, light: 'hard', dark: 'soft' })
  const fromCache = runBootScript({ host, source: 'light', stored: cached })
  assertPalette(fromCache.written, 'light', 'hard', 'cache wins on light')
  const fromCacheDark = runBootScript({ host, source: 'dark', dark: true, stored: cached })
  assertPalette(fromCacheDark.written, 'dark', 'soft', 'cache wins on dark')
  assert.deepEqual({ ...fromCacheDark.window[BOOT_HINT] }, hint('hard', 'soft'))

  // Mixed validity: each stored field is validated on its own.
  const partial = JSON.stringify({ version: STATE_VERSION, light: 'nope', dark: 'hard' })
  const partialRun = runBootScript({ host, source: 'dark', dark: true, stored: partial })
  assertPalette(partialRun.written, 'dark', 'hard', 'valid cache field kept')

  // Invalid cache falls back to the Host pair, not to the defaults.
  for (const stored of ['{oops', 'null', JSON.stringify([1, 2, 3]), JSON.stringify({ version: 99, light: 'hard', dark: 'soft' })]) {
    const run = runBootScript({ host, source: 'light', stored })
    assertPalette(run.written, 'light', 'soft', `invalid cache ${stored.slice(0, 12)}`)
  }

  // No Host pair at all: shipped defaults.
  assertPalette(runBootScript({ source: 'light' }).written, 'light', DEFAULT_STATE.light, 'no host fallback')
})

test('boot values equal the Client token layer for all six variants', () => {
  for (const light of STRENGTHS) {
    for (const dark of STRENGTHS) {
      const stored = JSON.stringify({ version: STATE_VERSION, light, dark })
      const lightRun = runBootScript({ source: 'light', dark: false, stored }).written
      const darkRun = runBootScript({ source: 'dark', dark: true, stored }).written
      assertPalette(lightRun, 'light', light, `light-${light}`)
      assertPalette(darkRun, 'dark', dark, `dark-${dark}`)
    }
  }
})

test('a legacy cache payload with the retired colorMode flag boots identically', () => {
  // Color mode is a shipped default since 2026-10-24: the retired flag of a
  // 0.4.x cache is ignored by the state normalizer, so a payload carrying it
  // (either value) boots exactly like one without it and the published hint
  // stays a strength-only pair.
  const legacyOff = JSON.stringify({ version: STATE_VERSION, light: 'soft', dark: 'hard', colorMode: false })
  const legacyOn = JSON.stringify({ version: STATE_VERSION, light: 'soft', dark: 'hard', colorMode: true })
  const plain = JSON.stringify({ version: STATE_VERSION, light: 'soft', dark: 'hard' })
  const legacyOffRun = runBootScript({ source: 'light', stored: legacyOff })
  const legacyOnRun = runBootScript({ source: 'light', stored: legacyOn })
  const plainRun = runBootScript({ source: 'light', stored: plain })
  assert.deepEqual([...legacyOnRun.written.entries()], [...plainRun.written.entries()])
  assert.deepEqual([...legacyOffRun.written.entries()], [...plainRun.written.entries()])
  assert.deepEqual({ ...legacyOnRun.window[BOOT_HINT] }, hint('soft', 'hard'))
})

test('no stored choice and no Host pair paints the default pairing (dark soft / light hard)', () => {
  assertPalette(runBootScript({ source: 'light', dark: false }).written, 'light', DEFAULT_STATE.light, 'default light')
  assertPalette(runBootScript({ source: 'system', dark: true }).written, 'dark', DEFAULT_STATE.dark, 'default dark')
})

test('a fixed Light appearance on a Dark OS still paints Light', () => {
  // ui-theme resolved the preference to light: data-ds-theme-source="light" and
  // no dark attribute. A bare prefers-color-scheme read would paint dark here.
  const written = runBootScript({ source: 'light', dark: false, osDark: true }).written
  assertPalette(written, 'light', DEFAULT_STATE.light, 'fixed light, dark OS')
})

test('a fixed Dark appearance on a Light OS still paints Dark', () => {
  const written = runBootScript({ source: 'dark', dark: true, osDark: false }).written
  assertPalette(written, 'dark', DEFAULT_STATE.dark, 'fixed dark, light OS')
})

test('without ui-theme\'s boot row the OS scheme is the fallback', () => {
  assertPalette(runBootScript({ source: null, osDark: true }).written, 'dark', DEFAULT_STATE.dark, 'no ui-theme, dark OS')
  assertPalette(runBootScript({ source: null, osDark: false }).written, 'light', DEFAULT_STATE.light, 'no ui-theme, light OS')
})

test('blocked or missing storage never breaks the boot paint', () => {
  const blocked = runBootScript({ storageThrows: true, host: { light: 'soft', dark: 'medium' }, source: 'light' })
  assertPalette(blocked.written, 'light', 'soft', 'throwing storage keeps the Host pair')
  const noBody = runBootScript({ missingBody: true, host: { light: 'soft', dark: 'medium' } })
  assert.equal(noBody.written.size, 0, 'no body means no paint and no throw')
  // The hint is published before the body check, so a head-only document still
  // hands the pair to the Client half if it ever mounts.
  assert.deepEqual({ ...noBody.window[BOOT_HINT] }, hint('soft', 'medium'))
})

test('the script is idempotent', () => {
  const text = createBootScript({ light: 'hard', dark: 'hard' })
  const first = runBootScript({ text, source: 'dark', dark: true, stored: JSON.stringify({ version: STATE_VERSION, light: 'hard', dark: 'hard' }) })
  const second = runBootScript({ text, source: 'dark', dark: true, stored: JSON.stringify({ version: STATE_VERSION, light: 'hard', dark: 'hard' }) })
  assert.deepEqual([...first.written.entries()], [...second.written.entries()])
})

test('every boot token is also a Client-layer token and every value is a CSS value', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  for (const name of BOOT_TOKENS) {
    assert.match(name, /^--(dsw|shiki)-/, `${name} is outside the token layer`)
    assert.ok(overlay[name], `${name} is not emitted by tokensFor()`)
    assert.equal(typeof overlay[name].light, 'string')
    assert.equal(typeof overlay[name].dark, 'string')
  }

  const written = runBootScript().written
  for (const value of written.values()) {
    assert.equal(typeof value, 'string')
    assert.ok(value.trim() !== '', 'empty boot value')
    assert.doesNotMatch(value, /var\(--/, 'boot values must be resolved colours, not token references')
  }
})

test('the boot subset covers the loading spinner ring and progress arc', () => {
  // Installed dsh-web-frontend 0.2.1-rc.3 (same rule as rc.2) paints the boot spinner as
  //   ring: border: 2px solid var(--dsw-alias-border-l2, …)
  //   arc:  conic-gradient(var(--dsw-alias-brand-primary, …) …)
  // The fallbacks are literals, so these two alias tokens are what carry the
  // first-paint spinner colour; they must stay in the boot subset.
  const required = ['--dsw-alias-border-l2', '--dsw-alias-brand-primary']
  const written = runBootScript({ source: 'dark', dark: true }).written
  for (const name of required) {
    assert.ok(BOOT_TOKENS.includes(name), `${name} is not a boot token`)
    assert.equal(typeof written.get(name), 'string')
    assert.ok(written.get(name).trim() !== '', `${name} painted empty`)
  }
})

test('feature toggles in the cache reach the boot hint and each key is validated', () => {
  const stored = JSON.stringify({
    version: STATE_VERSION,
    light: 'soft',
    dark: 'hard',
    workspaceStatusTray: false,
    statusTriage: false,
    tableTools: 'no',
    codeColoring: false,
  })
  const run = runBootScript({ source: 'light', stored })
  assert.deepEqual(
    { ...run.window[BOOT_HINT] },
    hint('soft', 'hard', { workspaceStatusTray: false, statusTriage: false }),
  )
  // The Host fallback carries the missing / invalid toggles.
  const fresh = runBootScript({ host: full('medium', 'medium', { tableTools: false }), source: 'light' })
  assert.deepEqual({ ...fresh.window[BOOT_HINT] }, hint('medium', 'medium', { tableTools: false }))
})

test('a retired codeColoring value in the cache never removes the code-block surface token', () => {
  const stored = JSON.stringify({ version: STATE_VERSION, light: 'soft', dark: 'hard', codeColoring: false })
  const run = runBootScript({ source: 'light', stored })
  assertPalette(run.written, 'light', 'soft', 'retired codeColoring value')
  assert.equal(run.written.has(CODE_BLOCK_TOKEN), true)
  assert.ok(run.written.size > 0)
})
