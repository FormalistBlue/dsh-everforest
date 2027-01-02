/**
 * End-to-end checks for the dsh-everforest package that do not need a browser:
 * manifest/patch/locale/icon shape, generated-artifact freshness, the real
 * `client.js` bundle evaluated in a VM with a fake module loader (including the
 * color-mode `<html>` attributes and the injected color-mode stylesheet), and
 * the full `apply()` lifecycle against a fake Client context — including the
 * theme spotlight wrappers for `setTheme` and the `system`-follow OS flip
 * (`publish`) and their teardown.
 *
 * Visual verification of the rendered page still needs the running Harness.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

import { createFakeDom } from './support/fake-dom.mjs'
import { BuildError, composeBundle, parseModule, stripComments, verifySourceInventory } from '../scripts/build.mjs'
import { CHROME_SCOPE, schemeRoleFor, schemeScope, schemeVarBlocks } from '../src/css-utils.js'
import { FEATURE_DEFAULTS, FEATURE_KEYS } from '../src/features.js'
import { DEFAULT_STATE } from '../src/palette.js'
import { SUPPORTED_LOCALES } from '../src/locale.js'
import { STORAGE_KEY, STATE_VERSION } from '../src/state.js'
import { tokensFor } from '../src/tokens.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const PACKAGE_ID = 'dsh-everforest'
const read = (relative) => readFileSync(join(ROOT, relative), 'utf8')
const readJson = (relative) => JSON.parse(read(relative))
const EXPECTED_TOKEN_COUNT = 248 // 82 static + 142 alias + 13 specific + 11 shiki
/** Tokens of the contract that resolve through the rewritten static / alias layer. */
const EXPECTED_INHERITED_COUNT = 13
/** Colour tokens the overlay emits itself. */
const EXPECTED_EXPLICIT_COUNT = EXPECTED_TOKEN_COUNT - EXPECTED_INHERITED_COUNT

function runNode(scriptArgs, options = {}) {
  const result = spawnSync(process.execPath, scriptArgs, {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 60_000,
    ...options,
  })
  assert.equal(result.status, 0, `${scriptArgs.join(' ')} failed:\n${result.stdout}\n${result.stderr}`)
  return result
}

/** Minimal React stand-in: enough for the settings component factory and store. */
const mockReact = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useSyncExternalStore: (subscribe, getSnapshot) => getSnapshot(),
  useRef: (initial) => ({ current: initial }),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {},
}

/**
 * Fake `ctx.configForms.get('everforest')` controller mirroring
 * `dsh-client-ui-settings`' `ConfigFormController` contract:
 * `{ status, value, base, user, revision, writable }` snapshots, a subscribe
 * notification on every change, and atomic `mutate(ops, expectedRevision)`
 * writes that return whether the Host accepted them.
 *
 * `refuse: true` simulates a rejected write (revision conflict / locked
 * profile): the mutation is recorded but the snapshot does not move, exactly
 * like the real controller after it re-reads the document.
 *
 * `deferMutate: true` makes writes asynchronous like the real service: nothing
 * is folded into the snapshot until the test drains the queue with `settle()`.
 * That is the only way to exercise the window in which a second user action
 * arrives while the first write is still in flight.
 *
 * @param {object} [options]
 * @param {'loading' | 'ready' | 'unavailable'} [options.status]
 * @param {{ light?: string, dark?: string }} [options.value] - effective section.
 * @param {{ light?: string, dark?: string }} [options.user] - profile override.
 * @param {number} [options.revision]
 * @param {boolean} [options.writable]
 * @param {boolean} [options.refuse] - every mutate() returns false.
 * @param {boolean} [options.deferMutate] - hold writes until `settle()`.
 */
function createConfigForm(options = {}) {
  const shipped = { light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark, ...FEATURE_DEFAULTS }
  const formState = {
    status: options.status ?? 'loading',
    value: options.value === undefined ? undefined : { ...shipped, ...options.value },
    base: { ...shipped, ...(options.base ?? {}) },
    user: { ...(options.user ?? {}) },
    revision: options.revision ?? 1,
    writable: options.writable ?? true,
  }
  const listeners = new Set()
  const pending = []
  const record = { mutations: [], subscribeCount: 0, listenerCount: () => listeners.size }
  const notify = () => {
    for (const listener of [...listeners]) listener()
  }
  /** Fold one mutation into the snapshot, like a resolved Host write. */
  const applyMutation = (ops) => {
    for (const op of ops) {
      const field = op.path[0]
      if (op.op === 'set') {
        formState.value = { ...formState.value, [field]: op.value }
        formState.user = { ...formState.user, [field]: op.value }
      } else {
        const user = { ...formState.user }
        delete user[field]
        formState.user = user
        formState.value = { ...formState.value, [field]: formState.base[field] }
      }
    }
    formState.revision += 1
    notify()
    return true
  }
  return {
    record,
    state: formState,
    getSnapshot: () => ({ ...formState }),
    subscribe: (listener) => {
      record.subscribeCount += 1
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    mutate: (ops, expectedRevision) => {
      record.mutations.push({ ops: JSON.parse(JSON.stringify(ops)), expectedRevision })
      if (options.deferMutate) {
        return new Promise((resolve) => {
          pending.push({ ops, resolve })
        })
      }
      if (formState.writable === false) return Promise.resolve(false)
      if (options.refuse) return Promise.resolve(false)
      return Promise.resolve(applyMutation(ops))
    },
    /** Resolve every queued write, in order (no-op without `deferMutate`). */
    settle: async () => {
      while (pending.length > 0) {
        const next = pending.shift()
        next.resolve(formState.writable === false ? false : applyMutation(next.ops))
      }
    },
    /** Resolve just the oldest queued write. */
    settleNext: async () => {
      const next = pending.shift()
      if (next === undefined) return
      next.resolve(formState.writable === false ? false : applyMutation(next.ops))
    },
    /** Simulate a change made by another browser (host broadcast). */
    emit: (next) => {
      Object.assign(formState, next)
      notify()
    },
  }
}

/**
 * Fake Client context: records theme.overrideTokens layers, slot registrations,
 * effect disposers, and the optional-service `ctx.inject` callbacks so the test
 * can exercise plugin unload. With `deferUiServices`, `ctx.get('slots'/'locale')`
 * returns undefined and the callback is stored, simulating a profile whose UI
 * services activate after this plugin. `configForms` is an independent service:
 * `configForms: false` omits it (pre-0.3.0 host), `deferConfigForms: true`
 * delivers it later (settings plugin activates after this one).
 *
 * @param {object} [options]
 * @param {boolean} [options.deferUiServices]
 * @param {boolean} [options.configForms] - provide the `configForms` service.
 * @param {boolean} [options.deferConfigForms] - deliver the service only after
 *   `receiveConfigForms()`.
 * @param {ReturnType<typeof createConfigForm>} [options.form] - the form the
 *   service returns; defaults to a still-loading form.
 */
function createHarness({ deferUiServices = false, configForms = true, deferConfigForms = false, form = null, media = { matches: true } } = {}) {
  const recorded = {
    tokenLayers: [],
    tokenLayerDisposers: [],
    themeListeners: [],
    themeListenerOptions: [],
    localeListeners: [],
    slotRegistrations: [],
    slotInjectKeys: [],
    localeRegistrations: [],
    localeDisposals: [],
    effects: [],
    injectDisposers: [],
    setThemeCalls: [],
    injectCalls: [],
  }
  let servicesReady = !deferUiServices
  let configFormsReady = configForms && !deferConfigForms
  const themeSnapshot = {
    preference: 'system',
    fontSizes: { text: 14, code: 11, terminal: 13 },
    fontFamilies: { text: '', code: '', terminal: '' },
    active: { id: 'dark', colorScheme: 'dark', tokens: {} },
    themes: [],
    revision: 1,
  }
  // `prefers-color-scheme` double for the OS-flip path. The real ThemeRuntime
  // owns the media query, exposes a writable `preference` field, and calls
  // `this.publish()` from its own media listener (which then rebuilds the
  // snapshot). The fake mirrors that split: the field changes first, the
  // snapshot only moves inside `publish()`, exactly like the real runtime.
  const theme = {
    media,
    preference: themeSnapshot.preference,
    getTheme: () => themeSnapshot,
    setTheme: (id) => {
      // Same early return as ThemeRuntime.setTheme: same preference, no event.
      if (theme.preference === id) return
      recorded.setThemeCalls.push(id)
      theme.preference = id
      theme.publish()
    },
    publish: () => {
      const resolved = theme.preference === 'system'
        ? (media.matches ? 'dark' : 'light')
        : theme.preference
      themeSnapshot.preference = theme.preference
      themeSnapshot.active = { ...themeSnapshot.active, id: resolved, colorScheme: resolved }
      themeSnapshot.revision += 1
      for (const listener of [...recorded.themeListeners]) listener(themeSnapshot)
    },
    overrideTokens: (source, tokens) => {
      const layer = { source, tokens }
      recorded.tokenLayers.push(layer)
      const disposer = () => {
        recorded.tokenLayerDisposers.push(layer)
      }
      return disposer
    },
  }
  const locale = {
    register: (ns, dictionaries) => {
      recorded.localeRegistrations.push({ ns, dictionaries })
      return () => {
        recorded.localeDisposals.push(ns)
      }
    },
    bind: () => (key) => key,
  }
  const slots = {
    inject: (key, callback) => {
      // The production bundle registers the Settings page and its nav icon; the
      // dev bundle additionally mounts its debug panel into the frame-wide
      // overlay layer.
      assert.ok(
        key === 'settings.section'
          || key === 'settings.section.icon'
          || key === 'plugins.bundle.config'
          || key === 'shell.overlay',
        `unexpected slot: ${key}`,
      )
      recorded.slotInjectKeys.push(key)
      const disposer = callback()
      return () => disposer?.()
    },
    register: (options, component) => {
      recorded.slotRegistrations.push({ options, component })
      return () => {}
    },
  }
  const formController = configForms ? (form ?? createConfigForm()) : null
  const configFormsService = configForms
    ? {
        get: (entryId) => {
          assert.equal(entryId, 'everforest', 'the form must be addressed by the profile entry id')
          return formController
        },
      }
    : undefined
  const serviceAvailable = (service) => {
    if (service === 'slots' || service === 'locale') return servicesReady
    if (service === 'configForms') return configFormsReady
    return Boolean(ctx[service])
  }
  const ctx = {
    theme,
    slots,
    locale,
    ...(configFormsService ? { configForms: configFormsService } : {}),
    effect: (callback, label) => {
      const disposer = callback()
      recorded.effects.push({ label, disposer })
      return disposer
    },
    on: (event, listener, options) => {
      assert.ok(event === 'theme/change' || event === 'locale/change', `unexpected event: ${event}`)
      if (event === 'locale/change') {
        recorded.localeListeners.push(listener)
        return () => {
          const index = recorded.localeListeners.indexOf(listener)
          if (index >= 0) recorded.localeListeners.splice(index, 1)
        }
      }
      recorded.themeListenerOptions.push(options ?? {})
      recorded.themeListeners.push(listener)
      return () => {
        const index = recorded.themeListeners.indexOf(listener)
        if (index >= 0) recorded.themeListeners.splice(index, 1)
      }
    },
    // The real Cordis context calls the callback once every named service is
    // available; the harness delivers synchronously when it can, otherwise on
    // `releaseUiServices()` / `receiveConfigForms()`. Each callback is
    // delivered at most once, and its returned disposer is kept for unload.
    inject: (services, callback) => {
      const entry = { services: [...services], callback, delivered: false }
      recorded.injectCalls.push(entry)
      const deliver = () => {
        if (entry.delivered) return
        if (!entry.services.every(serviceAvailable)) return
        entry.delivered = true
        const disposer = callback(ctx)
        if (typeof disposer === 'function') recorded.injectDisposers.push(disposer)
      }
      entry.deliver = deliver
      deliver()
    },
    get: (name) => {
      if (!servicesReady) return undefined
      if (name === 'slots') return slots
      if (name === 'locale') return locale
      return undefined
    },
  }
  return {
    ctx,
    recorded,
    form: formController,
    media,
    themeSnapshot,
    releaseUiServices: () => {
      servicesReady = true
      for (const { deliver } of recorded.injectCalls) deliver()
    },
    receiveConfigForms: () => {
      configFormsReady = true
      for (const { deliver } of recorded.injectCalls) deliver()
    },
    disposeAll: () => {
      for (const { disposer } of [...recorded.effects].reverse()) disposer?.()
      for (const disposer of [...recorded.injectDisposers].reverse()) disposer?.()
    },
  }
}

/**
 * In-memory `Storage` double for the bundle's `readState()`/`writeState()`.
 * @param {Record<string, string>} [entries]
 */
function createMemoryStorage(entries = {}) {
  const values = new Map(Object.entries(entries))
  return {
    get length() {
      return values.size
    },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => {
      values.set(key, String(value))
    },
    removeItem: (key) => {
      values.delete(key)
    },
    clear: () => {
      values.clear()
    },
  }
}

/**
 * Evaluate the built bundle exactly the way the Client module loader does.
 * `body` / `getComputedStyle` / `console` let a test drive the deferred token
 * self-check; by default `document.body` is undefined, which makes runSelfCheck a
 * no-op for the lifecycle tests. `storage` seeds the window's localStorage, and
 * the returned `window` stub can dispatch the DOM events the plugin listens to.
 * `document.documentElement` records the color-mode data attributes the bundle
 * writes; the returned `htmlAttributes` map exposes them to assertions.
 */
function loadBundle({ body, getComputedStyle, console: consoleStub, storage, bootHint, viewTransition = false, matchMedia, source, filename } = {}) {
  let definition = null
  const styleTags = []
  const htmlAttributes = new Map()
  const transitions = []
  const animations = []
  const listeners = new Map()
  const windowStub = {
    __ModuleLoader__: { load: (value) => { definition = value } },
    addEventListener: (type, listener) => {
      const set = listeners.get(type) ?? new Set()
      listeners.set(type, set)
      set.add(listener)
    },
    removeEventListener: (type, listener) => {
      listeners.get(type)?.delete(listener)
    },
    dispatchEvent: (event) => {
      for (const listener of [...(listeners.get(event.type) ?? [])]) listener(event)
      return true
    },
    listenerCount: (type) => listeners.get(type)?.size ?? 0,
  }
  const document = {
    head: {
      appendChild: (tag) => {
        styleTags.push(tag)
        tag.remove = () => {
          const index = styleTags.indexOf(tag)
          if (index >= 0) styleTags.splice(index, 1)
        }
      },
    },
    createElement: () => ({ dataset: {}, textContent: '' }),
    transitions,
    animations,
    documentElement: {
      getAttribute: (name) => (htmlAttributes.has(name) ? htmlAttributes.get(name) : null),
      setAttribute: (name, value) => {
        htmlAttributes.set(name, String(value))
      },
      removeAttribute: (name) => {
        htmlAttributes.delete(name)
      },
      ...(viewTransition
        ? {
            animate: (keyframes, options) => {
              animations.push({ keyframes, options })
              return { cancel() {}, finished: Promise.resolve() }
            },
          }
        : {}),
    },
    ...(viewTransition
      ? {
          defaultView: { innerWidth: 1280, innerHeight: 800 },
          startViewTransition: (callback) => {
            const transition = {
              callback,
              ready: null,
              finished: null,
              resolveReady: null,
              resolveFinished: null,
            }
            transition.ready = new Promise((resolve) => {
              transition.resolveReady = resolve
            })
            transition.finished = new Promise((resolve) => {
              transition.resolveFinished = resolve
            })
            transitions.push(transition)
            return transition
          },
        }
      : {}),
    body,
  }
  const sandbox = {
    window: windowStub,
    // The bundle only needs timers for its deferred token self-check.
    setTimeout,
    clearTimeout,
    // Enough of the DOM for the plugin's `<style data-plugin>` lifecycle.
    document,
    ...(matchMedia ? { matchMedia } : {}),
    ...(getComputedStyle ? { getComputedStyle } : {}),
    ...(consoleStub ? { console: consoleStub } : {}),
    ...(storage ? { localStorage: storage } : {}),
  }
  if (bootHint !== undefined) windowStub.__EVERFOREST_BOOT__ = bootHint
  const bundleSource = source ?? read('client.js')
  vm.runInNewContext(bundleSource, sandbox, { filename: filename ?? 'client.js' })
  assert.ok(definition, 'the bundle did not call window.__ModuleLoader__.load()')
  const module = definition.factory((request) => {
    assert.equal(request, 'react')
    return mockReact
  })
  return { definition, module, styleTags, window: windowStub, htmlAttributes, document, transitions, animations }
}

/** Stylesheet tags by their `data-plugin-css` owner (Client bundles share `<style>`). */
const tagsOwnedBy = (styleTags, owner) => styleTags.filter(
  (tag) => tag.dataset && tag.dataset.pluginCss === owner,
)
const COLOR_MODE_CSS_OWNER = `${PACKAGE_ID}/color-mode`

/** The default local state the Client starts from (the Enchanted strength pair). */
const DEFAULT_LOCAL_STATE = Object.freeze({
  light: DEFAULT_STATE.light,
  dark: DEFAULT_STATE.dark,
  ...FEATURE_DEFAULTS,
})

/** A full state snapshot with the feature defaults and optional overrides. */
const fullState = (pair, features = {}) => ({ ...pair, ...FEATURE_DEFAULTS, ...features })

/** Let queued Host-write promises settle (the client never blocks apply). */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * Mount the bundle against a fresh harness and drain the initial async work.
 * @param {object} [options]
 * @param {object} [options.harnessOptions] - `createHarness` options.
 * @param {object} [options.loadOptions] - `loadBundle` options.
 */
async function mount(options = {}) {
  const harness = createHarness(options.harnessOptions ?? {})
  const loaded = loadBundle(options.loadOptions ?? {})
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    loaded.module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  await flush()
  return { ...loaded, harness }
}

/** The Settings store the page receives. */
function storeOf(harness) {
  return harness.recorded.slotRegistrations[0].options.inject().store
}

test('manifest declares the dsh bundle and client half correctly', () => {
  const manifest = readJson('package.json')
  assert.equal(manifest.name, PACKAGE_ID)
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/)
  assert.equal(manifest.type, 'module')
  assert.equal(manifest.engines.dsh, '>=0.2.1-rc.2')
  assert.equal(manifest.engines.node, '>=20')
  assert.deepEqual(manifest.exports['.'], './index.js')
  assert.deepEqual(manifest.exports['./client'], './client.js')
  assert.equal(manifest.exports['./icon'], './icon.svg')
  assert.ok(manifest.exports['./locale/*.json'])
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-theme'))
  for (const required of ['index.js', 'client.js', 'cordis.patch.yml', 'locale/*.json', 'icon.svg']) {
    assert.ok(manifest.files.includes(required), `files whitelist must include ${required}`)
  }
  for (const relative of ['.', './client', './icon', './package.json']) {
    if (!relative.includes('*')) assert.ok(existsSync(join(ROOT, manifest.exports[relative])), `missing ${manifest.exports[relative]}`)
  }
})

test('bundle patch inserts exactly one Everforest row', () => {
  const patch = read('cordis.patch.yml')
  assert.match(patch, /- insert:/)
  assert.match(patch, /id: everforest/)
  assert.match(patch, /name: 'dsh-everforest'/)
  assert.equal((patch.match(/- insert:/g) ?? []).length, 1)
})

test('host half contributes the first-paint boot row and the durable Config', async () => {
  const host = await import('../index.js')
  assert.equal(typeof host.apply, 'function')
  assert.equal(host.apply.length, 2, 'apply() receives the Host context and the parsed config')
  assert.ok(Array.isArray(host.BOOT_TOKENS) || ArrayBuffer.isView(host.BOOT_TOKENS))
  assert.ok(host.BOOT_TOKENS.length > 0)
  assert.equal(typeof host.createBootScript, 'function')
  // The settings service projects `Config` by the profile entry id; the Loader
  // validates the profile patch against the same schema. (A schemastery schema
  // is a callable object, so `typeof` is 'function'.)
  assert.equal(typeof host.Config, 'function')
  assert.equal(typeof host.Config.toJSON, 'function')
  assert.equal(host.ENTRY_ID, 'everforest')
})

test('the published file list covers every runtime import of the Host and Client halves', async () => {
  const manifest = readJson('package.json')

  // The Host half and the src modules it imports run straight from the package
  // directory (they are not bundled), so `files` must ship each of them.
  const seen = new Set()
  const queue = ['index.js']
  while (queue.length > 0) {
    const relative = queue.shift()
    if (seen.has(relative)) continue
    seen.add(relative)
    const source = read(relative)
    for (const match of source.matchAll(/from\s+['"]\.\/([^'"]+)['"]/g)) {
      queue.push(match[1].startsWith('src/') ? match[1] : `src/${match[1]}`)
    }
  }
  assert.deepEqual([...seen].sort(), ['index.js', 'src/color.js', 'src/features.js', 'src/host-config.js', 'src/palette.js', 'src/state.js', 'src/tokens.js'])
  for (const relative of seen) {
    assert.ok(manifest.files.includes(relative), `files whitelist must include ${relative}`)
  }
  assert.ok(manifest.files.includes('client.js'))
})

test('host half imports only the Host-provided schemastery package', () => {
  const source = read('index.js')
  assert.doesNotMatch(source, /from ['"]@deepseek-ai\//, 'index.js must go through src/host-config.js for schemastery')
  assert.doesNotMatch(source, /require\(['"]@deepseek-ai\//, 'index.js requires a Harness package')

  // The one bare import is schemastery, resolved by the DSH Host at runtime
  // from its own installation (never installed a second time by this package).
  const hostConfig = read('src/host-config.js')
  const bareImports = [...hostConfig.matchAll(/from\s+['"](@[^'"]+)['"]/g)].map((match) => match[1])
  assert.deepEqual(bareImports, ['@deepseek-ai/schemastery'])
  assert.doesNotMatch(hostConfig, /require\(/)
})

test('ENTRY_ID is one contract across the patch row, the Host Config and the Client', async () => {
  const patch = read('cordis.patch.yml')
  const patchId = patch.match(/- insert:\s*\n\s*- id: ([A-Za-z0-9_-]+)/)?.[1]
  assert.equal(patchId, 'everforest', 'the bundle patch must keep its insert id')
  const durable = await import('../src/durable.js')
  const hostConfig = await import('../src/host-config.js')
  assert.equal(hostConfig.ENTRY_ID, patchId)
  assert.equal(durable.ENTRY_ID, patchId)
})

test('plugin display metadata exists in all 8 DSH locales', () => {
  for (const localeId of SUPPORTED_LOCALES) {
    const metadata = readJson(`locale/${localeId}.json`)
    assert.equal(typeof metadata.meta.title, 'string')
    assert.equal(typeof metadata.meta.description, 'string')
    assert.ok(metadata.meta.title.trim().length > 2, `${localeId} meta.title is too short`)
    assert.ok(metadata.meta.description.trim().length > 10, `${localeId} meta.description is too short`)
  }
})

test('icon is a small, self-contained SVG', () => {
  assert.ok(existsSync(join(ROOT, 'icon.svg')))
  const size = statSync(join(ROOT, 'icon.svg')).size
  assert.ok(size > 100 && size <= 256 * 1024, `icon.svg is ${size} bytes`)
  const icon = read('icon.svg').trim()
  assert.ok(icon.startsWith('<svg') || icon.startsWith('<?xml'), 'icon.svg does not look like SVG')
  assert.match(icon, /<svg[\s>]/)
  assert.doesNotMatch(icon, /<script|xlink:href="https?:|href="https?:/i)
})

test('generated sources and bundle are fresh', () => {
  runNode(['scripts/palette.mjs', '--check'])
  runNode(['scripts/build.mjs', '--check'])
  runNode(['--check', 'client.js'])
})

test('bundle registers under the package id with the Client entry shape', () => {
  const { definition, module } = loadBundle()
  assert.equal(definition.id, PACKAGE_ID)
  assert.equal(typeof definition.factory, 'function')
  assert.equal(module.name, PACKAGE_ID)
  // Cross-realm array from the VM: compare values, not the prototype.
  assert.deepEqual(Array.from(module.inject), ['theme'])
  assert.equal(typeof module.apply, 'function')
})

test('src half imports no Harness Client package', () => {
  for (const relative of ['palette.js', 'color.js', 'color-mode.js', 'tokens.js', 'chat-bubble.js', 'work-steps.js', 'state.js', 'durable.js', 'locale.js', 'settings-page.js', 'client-entry.js']) {
    const source = read(`src/${relative}`)
    assert.doesNotMatch(source, /from ['"]@deepseek-ai\//, `${relative} imports a Harness package`)
    assert.doesNotMatch(source, /require\(['"]@deepseek-ai\//, `${relative} requires a Harness package`)
  }
})

test('apply() mounts the token layer, settings page, and locale, and cleans up', async () => {
  const { module, styleTags, window, htmlAttributes } = loadBundle()
  const harness = createHarness()
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  const { recorded } = harness

  // The cross-window sync listener is registered when the module mounts.
  assert.equal(window.listenerCount('storage'), 1, 'the storage listener was not registered')

  // Token layer: one layer, both schemes, default palette.
  assert.equal(recorded.tokenLayers.length, 1)
  const layer = recorded.tokenLayers[0]
  assert.equal(layer.source, PACKAGE_ID)
  const tokenCount = Object.keys(layer.tokens).length
  assert.ok(tokenCount >= EXPECTED_EXPLICIT_COUNT, `override layer has only ${tokenCount} tokens`)
  const bgBase = layer.tokens['--dsw-alias-bg-base']
  // Values come from the VM realm, so compare primitives (not object identity).
  assert.equal(bgBase.light, '#FFFBEF')
  assert.equal(bgBase.dark, '#333C43')
  for (const [name, value] of Object.entries(layer.tokens)) {
    assert.match(name, /^--(dsw|shiki)-/, `unexpected token ${name}`)
    assert.equal(typeof value?.light, 'string', `${name} lacks a light value`)
    assert.equal(typeof value?.dark, 'string', `${name} lacks a dark value`)
    assert.ok(value.light.trim() !== '' && value.dark.trim() !== '', `${name} has an empty value`)
  }

  // Third-party compatibility aliases ride along in the same layer: guessed
  // names resolve to the closest real token so plugins' light-mode fallbacks
  // stop firing on the dark theme.
  assert.equal(
    layer.tokens['--dsw-alias-text-primary'].light,
    layer.tokens['--dsw-alias-label-primary'].light
  )
  assert.equal(
    layer.tokens['--dsw-alias-text-primary'].dark,
    layer.tokens['--dsw-alias-label-primary'].dark
  )
  assert.equal(
    layer.tokens['--dsw-alias-bg-primary'].dark,
    layer.tokens['--dsw-alias-bg-layer-1'].dark
  )
  assert.ok(layer.tokens['--dsw-alias-separator-primary'], 'alias bridge is not in the override layer')

  // Color-mode attributes on <html> and the mode stylesheet are mounted with the
  // token layer, independently of the Settings UI. It is a shipped default with
  // no switch since 2026-10-24, so the attribute is always on.
  assert.equal(htmlAttributes.get('data-everforest-color-mode'), 'on')
  assert.equal(htmlAttributes.get('data-everforest-light'), DEFAULT_STATE.light)
  assert.equal(htmlAttributes.get('data-everforest-dark'), DEFAULT_STATE.dark)
  const colorModeStylesheets = tagsOwnedBy(styleTags, COLOR_MODE_CSS_OWNER)
  assert.equal(colorModeStylesheets.length, 1, 'color-mode stylesheet was not injected')
  assert.equal(colorModeStylesheets[0].dataset.plugin, PACKAGE_ID)
  assert.ok(colorModeStylesheets[0].textContent.includes('data-everforest-color-mode="on"'))

  // The always-on text-selection stylesheet is part of the theme layer too.
  const selectionStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/selection')
  assert.equal(selectionStylesheets.length, 1, 'selection stylesheet was not injected')
  assert.ok(selectionStylesheets[0].textContent.includes('::selection'))
  assert.ok(selectionStylesheets[0].textContent.includes('data-everforest-color-mode') === false)

  // The always-on active-session stylesheet paints the selected workspace row.
  const activeSessionStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/active-session')
  assert.equal(activeSessionStylesheets.length, 1, 'active-session stylesheet was not injected')
  assert.ok(activeSessionStylesheets[0].textContent.includes('[aria-selected="true"]'))
  assert.ok(activeSessionStylesheets[0].textContent.includes('data-everforest-color-mode') === false)

  // The always-on navigation-selection stylesheet restores the selected Settings
  // cell (DSH's nav-active token equals the panel fill) and the selected sidebar
  // panel row (DSH reuses the hover token for it) — 2026-11-09.
  const navAccentStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/nav-accent')
  assert.equal(navAccentStylesheets.length, 1, 'nav-accent stylesheet was not injected')
  assert.ok(navAccentStylesheets[0].textContent.includes('[data-shortcut-modal="settings"]'))
  assert.ok(navAccentStylesheets[0].textContent.includes('button[aria-current="true"]'))
  assert.ok(navAccentStylesheets[0].textContent.includes('[data-slot="sidebar"]'))
  assert.ok(navAccentStylesheets[0].textContent.includes('button[aria-current="page"]'))
  assert.ok(navAccentStylesheets[0].textContent.includes('data-everforest-color-mode') === false)

  // The always-on workspace folder-name stylesheet keeps ordinary workspace
  // names at the neutral 500 weight and paints only the current Session's
  // workspace path green / 700 (2026-12-30 sidebar adjustment).
  const workspaceLabelStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-labels')
  assert.equal(workspaceLabelStylesheets.length, 1, 'workspace-labels stylesheet was not injected')
  assert.ok(workspaceLabelStylesheets[0].textContent.includes('data-row-key^="workspace:"'))
  assert.ok(workspaceLabelStylesheets[0].textContent.includes('projectText'))
  assert.ok(workspaceLabelStylesheets[0].textContent.includes('data-everforest-workspace-current'))
  assert.ok(workspaceLabelStylesheets[0].textContent.includes('font-weight: 700'))
  assert.ok(workspaceLabelStylesheets[0].textContent.includes('data-everforest-color-mode') === false)

  // The always-on running-session title stylesheet paints the title of a live
  // Session (the row carrying the ongoing spinner, never the selected row) with
  // the text green plus a glare clipped to the glyphs (2026-11-15 request; the
  // light schemes sweep a shadow pass instead of a white glare).
  const runningTitleStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/running-title')
  assert.equal(runningTitleStylesheets.length, 1, 'running-title stylesheet was not injected')
  assert.ok(runningTitleStylesheets[0].textContent.includes('[data-state="ongoing"]'))
  assert.ok(runningTitleStylesheets[0].textContent.includes(':not([aria-selected="true"])'))
  assert.ok(runningTitleStylesheets[0].textContent.includes('background-clip: text'))
  assert.ok(runningTitleStylesheets[0].textContent.includes('prefers-reduced-motion: reduce'))
  assert.ok(runningTitleStylesheets[0].textContent.includes('data-everforest-color-mode') === false)

  // The always-on running-session spinner stylesheet re-inks the leading
  // `StateDot(state="ongoing")` ring of those same rows with the text green
  // (2026-11-18 request) and leaves the selected row to the accent band.
  const runningSpinnerStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/running-spinner')
  assert.equal(runningSpinnerStylesheets.length, 1, 'running-spinner stylesheet was not injected')
  assert.ok(runningSpinnerStylesheets[0].textContent.includes('[data-state="ongoing"]'))
  assert.ok(runningSpinnerStylesheets[0].textContent.includes(':not([aria-selected="true"])'))
  assert.ok(runningSpinnerStylesheets[0].textContent.includes('color: #A7C080'))
  assert.ok(runningSpinnerStylesheets[0].textContent.includes('data-everforest-color-mode') === false)

  // The workspace-tree status sheet (Issue #1, plan B) is always mounted but
  // scoped to the "Workspace Tree" grouping by its html attribute; without it
  // the sheet matches nothing and every other grouping keeps its current look.
  const workspaceTreeStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-tree')
  assert.equal(workspaceTreeStylesheets.length, 1, 'workspace-tree stylesheet was not injected')
  assert.ok(workspaceTreeStylesheets[0].textContent.includes('data-everforest-workspace-tree="on"'))
  assert.ok(workspaceTreeStylesheets[0].textContent.includes('aria-expanded="false"'))
  assert.ok(workspaceTreeStylesheets[0].textContent.includes('data-everforest-workspace-status'))
  assert.ok(workspaceTreeStylesheets[0].textContent.includes('data-everforest-workspace-count'))
  assert.ok(workspaceTreeStylesheets[0].textContent.includes('data-everforest-workspace-current'))
  assert.ok(workspaceTreeStylesheets[0].textContent.includes('data-everforest-island-preview'))
  assert.ok(workspaceTreeStylesheets[0].textContent.includes('data-everforest-color-mode') === false)

  // A1/A2 (2026-12-31 prototype): the status jump bar and the folded workspace
  // preview are feature-mounted sheets of their own (default on).
  const statusTriageStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/session-triage')
  assert.equal(statusTriageStylesheets.length, 1, 'session-triage stylesheet was not injected')
  assert.ok(statusTriageStylesheets[0].textContent.includes('data-everforest-triage'))
  assert.ok(statusTriageStylesheets[0].textContent.includes('order: -1'))
  assert.ok(statusTriageStylesheets[0].textContent.includes('.ef-triage-chip-active::after'))
  assert.ok(statusTriageStylesheets[0].textContent.includes('--everforest-triage-ink-warning'))
  assert.equal(statusTriageStylesheets[0].textContent.includes('animation'), false)
  const workspacePreviewStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-preview')
  assert.equal(workspacePreviewStylesheets.length, 1, 'workspace-preview stylesheet was not injected')
  assert.ok(workspacePreviewStylesheets[0].textContent.includes('data-everforest-workspace-preview'))
  assert.ok(workspacePreviewStylesheets[0].textContent.includes('everforest-preview-spin'))
  assert.ok(workspacePreviewStylesheets[0].textContent.includes('data-everforest-color-mode') === false)

  // The always-on chrome accent stylesheet paints the selected dropdown option
  // (a solid fill plus the canvas ink — upstream "Menu Selection Background"
  // semantics, A7 of the 2026-11-08 palette review). The conversation title is
  // deliberately *not* painted any more (2026-11-09: "标题不需要绿色显示了"),
  // so the sheet must not carry the crumb hook.
  const uiAccentStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/ui-accents')
  assert.equal(uiAccentStylesheets.length, 1, 'chrome-accent stylesheet was not injected')
  assert.ok(uiAccentStylesheets[0].textContent.includes('menuitemradio'))
  // 0.2.2-rc.2 no longer renders the `selectedFill` child, so the sheet must not
  // carry that rule any more (the selected row paints its own background).
  assert.ok(!uiAccentStylesheets[0].textContent.includes('selectedFill'), 'the selectedFill rule must be gone')
  assert.ok(uiAccentStylesheets[0].textContent.includes('background'))
  assert.ok(!uiAccentStylesheets[0].textContent.includes('crumbCurrent'), 'the conversation title must stay native')
  assert.ok(uiAccentStylesheets[0].textContent.includes('data-everforest-color-mode') === false)

  // The always-on chat-bubble stylesheet replaces DSH's hard-coded
  // label-primary ink on the user bubble (2026-11-08 bubble review: light
  // "苔纸"; 2026-11-10: both schemes took the selected-row accent pair; 2026-12-02
  // 方案三: light is a pale-green paper with the native slate ink again, dark keeps
  // the accent pair).
  const chatBubbleStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/chat-bubble')
  assert.equal(chatBubbleStylesheets.length, 1, 'chat-bubble stylesheet was not injected')
  assert.ok(chatBubbleStylesheets[0].textContent.includes('[class*="_userStack"]'))
  assert.ok(chatBubbleStylesheets[0].textContent.includes('[class*="_bubble"]'))
  assert.ok(chatBubbleStylesheets[0].textContent.includes('#e9eecc'), 'light-hard paper fill')
  assert.ok(chatBubbleStylesheets[0].textContent.includes('#5C6A72'), 'light native slate ink')
  assert.ok(chatBubbleStylesheets[0].textContent.includes('#93B259'), 'light quote bar keeps the accent')
  assert.ok(chatBubbleStylesheets[0].textContent.includes('#A7C080'))
  assert.ok(chatBubbleStylesheets[0].textContent.includes('--dsw-alias-state-business-primary'))
  assert.ok(chatBubbleStylesheets[0].textContent.includes('data-everforest-color-mode="on"'))
  // Quoted excerpts: the two-bar container covers both schemes (light groove
  // toward the accent, dark groove toward `bg_green`) since the 2026-12-02
  // third round.
  assert.ok(chatBubbleStylesheets[0].textContent.includes('[data-quote-preview]'))
  assert.ok(chatBubbleStylesheets[0].textContent.includes('#94aa75'), 'dark quote groove')
  assert.ok(chatBubbleStylesheets[0].textContent.includes('#6c7e5d'), 'dark quote forest-green bar')
  assert.ok(chatBubbleStylesheets[0].textContent.includes('border-right'))
  // File references: the light cream capsule and the dark canvas-hole capsule.
  assert.ok(chatBubbleStylesheets[0].textContent.includes('[data-ref-chip="file"]'))
  assert.ok(chatBubbleStylesheets[0].textContent.includes('#266D94'), 'light capsule ink')
  assert.ok(chatBubbleStylesheets[0].textContent.includes('#2c373d'), 'dark capsule surface')
  assert.ok(chatBubbleStylesheets[0].textContent.includes('#7FBBB3'), 'dark capsule ink')
  assert.ok(chatBubbleStylesheets[0].textContent.includes('#83C092'), 'dark capsule icon')

  // The always-on hero stylesheet paints the new-session whale mark and title
  // with the palette text green (2026-11-09 user request on the welcome screen).
  const heroTitleStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/hero-title')
  assert.equal(heroTitleStylesheets.length, 1, 'hero-title stylesheet was not injected')
  assert.ok(heroTitleStylesheets[0].textContent.includes('fishHitbox'))
  assert.ok(heroTitleStylesheets[0].textContent.includes(':has('))
  assert.ok(heroTitleStylesheets[0].textContent.includes('data-everforest-color-mode') === false)

  // The always-on work-step ink stylesheet raises the chat process rows (and
  // their group header / expanded reasoning body) from the palette's muted grey
  // to one deliberate step below body text (2026-11-10 user report: "现在颜色
  // 太浅了，看不清楚"; follow-up: "改稍微浅一点点，和正文形成差距").
  const workStepStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/work-steps')
  assert.equal(workStepStylesheets.length, 1, 'work-steps stylesheet was not injected')
  assert.ok(workStepStylesheets[0].textContent.includes('[data-chat-flow-key]'))
  assert.ok(workStepStylesheets[0].textContent.includes('[data-disclosure-row]'))
  assert.ok(workStepStylesheets[0].textContent.includes('[data-process-activity]'))
  assert.ok(workStepStylesheets[0].textContent.includes('[data-turn-process]'))
  assert.ok(workStepStylesheets[0].textContent.includes('[data-markdown-variant="compact"]'))
  assert.ok(workStepStylesheets[0].textContent.includes('#748085'))
  assert.ok(workStepStylesheets[0].textContent.includes('#bbb19b'))
  assert.ok(workStepStylesheets[0].textContent.includes('data-everforest-color-mode') === false)

  // The always-on home-whale ink stylesheet recolours DSH's click-triggered
  // "pixel whale" on the blank home (2026-11-13: "可以把这个改个颜色吗？" →
  // palette text green; follow-up "有点太淡了，稍微把透明度调高一点试试" →
  // layer opacity 0.18 → 0.3).
  const homeWhaleStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/home-whale')
  assert.equal(homeWhaleStylesheets.length, 1, 'home-whale stylesheet was not injected')
  assert.ok(homeWhaleStylesheets[0].textContent.includes('canvas[data-home-whale]'))
  assert.ok(homeWhaleStylesheets[0].textContent.includes('filter: none'))
  assert.ok(homeWhaleStylesheets[0].textContent.includes('--home-whale-code-ink'))
  assert.ok(homeWhaleStylesheets[0].textContent.includes('#8DA101'))
  assert.ok(homeWhaleStylesheets[0].textContent.includes('#A7C080'))
  assert.ok(homeWhaleStylesheets[0].textContent.includes('data-everforest-color-mode') === false)
  assert.ok(homeWhaleStylesheets[0].textContent.includes('opacity: 0.3'))

  // The always-on turn-navigator stylesheet re-inks the conversation's
  // right-edge turn rail (2026-11-15 "这里的样式可以调整吗？" → scheme D: the
  // resting dashes stay neutral, the current turn takes the text green and the
  // bar grows to 3 × 22px). Anchored on DSH's `[data-conversation-scroll]`
  // contract plus `button[data-index]`, never the hashed module prefix.
  const turnRailStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/turn-rail')
  assert.equal(turnRailStylesheets.length, 1, 'turn-rail stylesheet was not injected')
  assert.ok(turnRailStylesheets[0].textContent.includes('[data-conversation-scroll] nav button[data-index]'))
  assert.ok(turnRailStylesheets[0].textContent.includes('aria-current="true"'))
  assert.ok(turnRailStylesheets[0].textContent.includes('#8DA101'))
  assert.ok(turnRailStylesheets[0].textContent.includes('#A7C080'))
  assert.ok(turnRailStylesheets[0].textContent.includes('data-everforest-color-mode') === false)

  // The always-on multi-select checkbox stylesheet re-inks the question
  // composer's checked box with the interaction accent (2026-11-15: "多选按钮的
  // 样式可以调整一下吗？按主题的绿色调整"). Anchored on `data-question-key` /
  // `data-option-row` plus the `_checkbox` local-name fragment.
  const questionChoiceStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/question-choices')
  assert.equal(questionChoiceStylesheets.length, 1, 'question-choices stylesheet was not injected')
  assert.ok(questionChoiceStylesheets[0].textContent.includes('[data-question-key]'))
  assert.ok(questionChoiceStylesheets[0].textContent.includes('[class*="_checkboxChecked"]'))
  assert.ok(questionChoiceStylesheets[0].textContent.includes('#93B259'))
  assert.ok(questionChoiceStylesheets[0].textContent.includes('#A7C080'))

  // The always-on form-checkbox stylesheet draws DSH's shared native checkbox
  // (the risk-confirmation dialog's acknowledgement). 2026-11-20: the light
  // accent gave the browser-painted glyph a black tick; the sheet draws the box
  // with the accent fill and the scheme canvas tick instead.
  const formCheckboxStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/form-checkbox')
  assert.equal(formCheckboxStylesheets.length, 1, 'form-checkbox stylesheet was not injected')
  assert.ok(formCheckboxStylesheets[0].textContent.includes('[class*="_acknowledgement"]'))
  assert.ok(formCheckboxStylesheets[0].textContent.includes('appearance: none'))
  assert.ok(formCheckboxStylesheets[0].textContent.includes('var(--dsw-alias-bg-base)'))

  // The always-on hover-card rim: DSH's lv3 elevation is not enough to separate
  // the preview from cream / dark canvas, so a token hairline is layered over it.
  const hoverCardStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/hover-card')
  assert.equal(hoverCardStylesheets.length, 1, 'hover-card stylesheet was not injected')
  assert.ok(hoverCardStylesheets[0].textContent.includes('[class*="hoverContent"]'))
  assert.ok(hoverCardStylesheets[0].textContent.includes('var(--dsw-alias-border-l4)'))
  assert.ok(hoverCardStylesheets[0].textContent.includes('var(--dsw-shadow-lv3'))

  // The always-on timeline-panel accents (0.3.0-rc.1's 「时间线」 sidebar): the
  // panel's own text / line / focus accent and its level-0 marker are re-pointed
  // inside the panel roots only, so markdown and file links keep the blue ink.
  const timelinePanelStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/timeline-panel')
  assert.equal(timelinePanelStylesheets.length, 1, 'timeline-panel stylesheet was not injected')
  assert.ok(timelinePanelStylesheets[0].textContent.includes('.dsh-timeline'))
  assert.ok(timelinePanelStylesheets[0].textContent.includes('.timeline-dock'))
  assert.ok(timelinePanelStylesheets[0].textContent.includes('--dsw-alias-link: #8DA101'))
  assert.ok(timelinePanelStylesheets[0].textContent.includes('--dsw-alias-chart-messages: #93B259'))

  // The always-on syntax sheet for 0.4.0-rc.1's CodeMirror file preview.
  // DSH's new viewer paints GitHub syntax colours; the sheet restores the
  // Everforest roles on the generated CodeMirror token classes, scoped to the
  // highlighted content.
  const codeViewerStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/code-viewer')
  assert.equal(codeViewerStylesheets.length, 1, 'code-viewer stylesheet was not injected')
  assert.ok(codeViewerStylesheets[0].textContent.includes('.cm-editor .cm-content .ͼo'))
  assert.ok(codeViewerStylesheets[0].textContent.includes('.cm-editor .cm-content .ͼ12'))
  assert.ok(codeViewerStylesheets[0].textContent.includes('--everforest-code-viewer-keyword'))
  assert.ok(!codeViewerStylesheets[0].textContent.includes('data-everforest-color-mode'))

  // The table feature (tableTools, default on) mounts its whole treatment as
  // one unit: the table-tools stylesheet, the column-resize stylesheet + DOM
  // interaction, and the scrollbar hover controller.
  const tableToolsStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/table-tools')
  assert.equal(tableToolsStylesheets.length, 1, 'table-tools stylesheet was not injected')
  assert.ok(tableToolsStylesheets[0].textContent.includes('--everforest-table-band'))
  assert.ok(tableToolsStylesheets[0].textContent.includes('--everforest-table-scrollbar-inset, 5px'))
  const tableResizeStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/table-resize')
  assert.equal(tableResizeStylesheets.length, 1, 'table-resize stylesheet was not injected')
  assert.ok(tableResizeStylesheets[0].textContent.includes('data-everforest-resizable'))
  assert.ok(tableResizeStylesheets[0].textContent.includes('--everforest-col-1'))
  assert.ok(tableResizeStylesheets[0].textContent.includes('--everforest-table-handle'))

  const effectLabels = recorded.effects.map((entry) => entry.label)
  assert.ok(
    effectLabels.includes('everforest: feature toggles'),
    'the feature toggle disposer must be mounted with the token layer'
  )
  assert.ok(
    !effectLabels.includes('everforest: table scrollbar hover'),
    'the scrollbar hover controller now lives inside the tableTools feature mount'
  )
  assert.ok(
    effectLabels.includes('everforest: chat bubble paint'),
    'the chat-bubble paint stylesheet must be mounted with the token layer'
  )
  assert.ok(
    effectLabels.includes('everforest: hero title ink'),
    'the hero-title ink stylesheet must be mounted with the token layer'
  )
  assert.ok(
    effectLabels.includes('everforest: work-step ink'),
    'the work-step ink stylesheet must be mounted with the token layer'
  )
  assert.ok(
    effectLabels.includes('everforest: home whale ink'),
    'the home-whale ink stylesheet must be mounted with the token layer'
  )
  assert.ok(
    effectLabels.includes('everforest: turn rail'),
    'the turn-rail stylesheet must be mounted with the token layer'
  )
  assert.ok(
    effectLabels.includes('everforest: running session spinner'),
    'the running-spinner stylesheet must be mounted with the token layer'
  )
  assert.ok(
    effectLabels.includes('everforest: workspace tree status'),
    'the workspace-tree controller must be mounted with the token layer'
  )
  assert.ok(
    effectLabels.includes('everforest: question choices'),
    'the question-choices stylesheet must be mounted with the token layer'
  )
  assert.ok(
    effectLabels.includes('everforest: form checkbox'),
    'the form-checkbox stylesheet must be mounted with the token layer'
  )
  assert.ok(
    effectLabels.includes('everforest: hover card rim'),
    'the hover-card rim stylesheet must be mounted with the token layer'
  )
  assert.ok(
    effectLabels.includes('everforest: timeline panel accent'),
    'the timeline-panel accent stylesheet must be mounted with the token layer'
  )
  assert.ok(
    effectLabels.includes('everforest: code viewer syntax'),
    'the code-viewer sheet is always mounted with the token layer'
  )
  assert.ok(
    effectLabels.includes('everforest: folded workspace preview'),
    'the folded-workspace preview controller is always mounted'
  )

  // Locale dictionaries, page stylesheet, Settings page registration.
  assert.equal(recorded.localeRegistrations.length, 1)
  assert.equal(recorded.localeRegistrations[0].ns, 'settings.everforest')
  for (const localeId of SUPPORTED_LOCALES) {
    assert.ok(recorded.localeRegistrations[0].dictionaries[localeId], `missing registered locale ${localeId}`)
  }
  assert.equal(recorded.localeListeners.length, 1, 'locale/change refresh listener was not subscribed')
  const settingsStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID)
  assert.equal(settingsStylesheets.length, 1, 'settings stylesheet was not injected')
  assert.equal(settingsStylesheets[0].dataset.plugin, PACKAGE_ID)
  const workspaceGuidesStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-guides')
  assert.equal(workspaceGuidesStylesheets.length, 1, 'workspace-guides stylesheet was not injected')
  assert.ok(workspaceGuidesStylesheets[0].textContent.includes('data-everforest-tree-guides'))
  const cursorAnimationStylesheets = tagsOwnedBy(styleTags, PACKAGE_ID + '/cursor-animation')
  assert.equal(cursorAnimationStylesheets.length, 1, 'cursor-animation stylesheet was not injected')
  assert.ok(cursorAnimationStylesheets[0].textContent.includes('data-everforest-cursor-active'))
  assert.equal(styleTags.length, 28, 'exactly twenty-eight <style> elements (color mode + table tools + table resize + cursor animation + selection + active session + navigation selection + workspace labels + running title + running spinner + workspace tree status + workspace tree guides + status jump bar + folded workspace preview + turn rail + question choices + form checkbox + hover card + timeline panel + code viewer syntax + chrome accents + plugin update + chat bubble + hero title + work steps + home whale + theme spotlight + settings)')
  assert.equal(recorded.slotRegistrations.length, 3)
  const settingsRegistration = recorded.slotRegistrations.find((entry) => entry.options.name === 'settings.section')
  assert.ok(settingsRegistration, 'the Settings page was not registered')
  const { options, component } = settingsRegistration
  assert.equal(options.id, 'everforest')
  assert.equal(options.order, 25)
  assert.equal(typeof options.label, 'function')
  assert.equal(typeof component, 'function')

  // The nav glyph rides the official settings.section.icon slot (DSH 0.2.2+):
  // its registration id must equal the section id, so the shell replaces the
  // gear on our row with the pine.
  const iconRegistration = recorded.slotRegistrations.find((entry) => entry.options.name === 'settings.section.icon')
  assert.ok(iconRegistration, 'the settings nav icon was not registered')
  assert.equal(iconRegistration.options.id, 'everforest')
  assert.equal(iconRegistration.options.order, 25)
  assert.equal(typeof iconRegistration.component, 'function')
  const iconTree = iconRegistration.component({ size: 16, active: false })
  assert.equal(iconTree.type, 'svg')
  assert.equal(iconTree.props.width, 16)
  assert.equal(iconTree.props.fill, 'currentColor')

  // DSH 0.4+ inlines the bundle's own configuration page in the plugin
  // detail page's Settings tab. The same component backs both entries; the
  // embedded one drops its h2 because the detail hero already has the title.
  const bundleConfigRegistration = recorded.slotRegistrations.find((entry) => entry.options.name === 'plugins.bundle.config')
  assert.ok(bundleConfigRegistration, 'the plugin detail settings page was not registered')
  assert.equal(bundleConfigRegistration.options.key, PACKAGE_ID)
  assert.equal(bundleConfigRegistration.options.locale, 'settings.everforest')
  assert.equal(bundleConfigRegistration.component, component, 'both entries must render the same settings page')
  const injection = options.inject()
  assert.equal(typeof injection.t, 'function')
  const store = injection.store
  const bundleInjection = bundleConfigRegistration.options.inject()
  assert.equal(bundleInjection.embedded, true)
  assert.equal(bundleInjection.store, store, 'both entries must share the one store')
  assert.deepEqual({ ...store.getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })
  assert.equal(typeof store.select, 'function')
  assert.equal(typeof store.reset, 'function')
  assert.equal(typeof store.setPreference, 'function')
  assert.equal(store.setColorMode, undefined, 'the color-mode switch is gone (shipped default since 2026-10-24)')
  assert.equal(typeof store.setPreference('auto'), 'undefined')
  assert.deepEqual(recorded.setThemeCalls, [])

  // Selecting a strength replaces the layer; selecting another scheme also
  // switches DSH's Appearance preference.
  store.select('light', 'soft')
  assert.equal(recorded.tokenLayers.length, 2)
  assert.equal(store.getSnapshot().state.light, 'soft')
  assert.deepEqual(recorded.setThemeCalls, ['light'])

  store.select('dark', 'hard')
  assert.equal(store.getSnapshot().state.dark, 'hard')
  assert.equal(recorded.tokenLayers.length, 3)
  assert.deepEqual(recorded.setThemeCalls, ['light', 'dark'])

  // ...but picking another strength in the already-active scheme must leave the
  // Appearance preference alone (system following survives a strength change).
  const callsBefore = recorded.setThemeCalls.length
  store.select('dark', 'medium')
  assert.equal(store.getSnapshot().state.dark, 'medium')
  assert.equal(recorded.setThemeCalls.length, callsBefore, 'same-scheme strength change rewrote Appearance')
  assert.equal(store.getSnapshot().theme.preference, 'dark')

  // Reset restores the Enchanted default pairing without touching Appearance.
  store.reset()
  assert.deepEqual({ ...store.getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })
  assert.deepEqual(recorded.setThemeCalls, ['light', 'dark'])

  // Color mode is a pure attribute + selector layer with no switch (shipped
  // default since 2026-10-24): a strength change keeps the always-on anchor and
  // never rebuilds the token sheet because of it.
  const layersBeforeMode = recorded.tokenLayers.length
  store.select('dark', 'medium')
  assert.equal(htmlAttributes.get('data-everforest-color-mode'), 'on')
  assert.equal(htmlAttributes.get('data-everforest-dark'), 'medium')
  assert.equal(recorded.tokenLayers.length, layersBeforeMode + 1, 'a strength change must re-stack exactly once')
  assert.deepEqual({ ...store.getSnapshot().state }, fullState({ light: DEFAULT_STATE.light, dark: 'medium' }))

  // The appearance control writes the same global preference DSH owns; the
  // store only accepts DSH's three values (no plugin-local appearance state).
  store.setPreference('system')
  assert.deepEqual(recorded.setThemeCalls, ['light', 'dark', 'system'])
  assert.equal(store.getSnapshot().theme.preference, 'system')
  assert.equal(store.getSnapshot().theme.active.colorScheme, 'dark')
  store.setPreference('light')
  assert.deepEqual(recorded.setThemeCalls, ['light', 'dark', 'system', 'light'])
  assert.equal(store.getSnapshot().theme.active.colorScheme, 'light')

  // Plugin unload releases the override layer (not automatic in ThemeRuntime).
  harness.disposeAll()
  const disposedSources = recorded.tokenLayerDisposers.map((entry) => entry.source)
  assert.ok(disposedSources.includes(PACKAGE_ID), 'token layer was not disposed on unload')
  assert.equal(styleTags.length, 0, 'settings stylesheet was not removed on unload')
  assert.deepEqual(recorded.localeDisposals, ['settings.everforest'], 'locale dictionaries were not released on unload')
  assert.equal(recorded.localeListeners.length, 0, 'locale/change listener survived unload')
  assert.equal(window.listenerCount('storage'), 0, 'cross-window storage listener survived unload')
})

test('compat alias layer drops names DSH already declares', async () => {
  // A future DSH version may adopt one of the guessed names. The computed-value
  // probe runs once before the first override, so a host declaration must win
  // over the compat shim instead of being shadowed by our inline value.
  const { module } = loadBundle({
    body: {},
    getComputedStyle: () => ({
      getPropertyValue: (name) => (name === '--dsw-alias-bg-primary' ? '#123456' : ''),
    }),
    console: { warn() {}, log() {}, debug() {}, error() {} },
  })
  const harness = createHarness()
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  const layer = harness.recorded.tokenLayers[0]
  assert.equal(layer.tokens['--dsw-alias-bg-primary'], undefined)
  assert.equal(
    layer.tokens['--dsw-alias-text-primary'].dark,
    layer.tokens['--dsw-alias-label-primary'].dark
  )
  harness.disposeAll()
})

test('settings UI mounts when slots/locale arrive after apply()', async () => {
  const { module, styleTags } = loadBundle()
  const harness = createHarness({ deferUiServices: true })
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  const { recorded } = harness

  // The theme layer is unconditional; the Settings page waits for its services.
  // The durable form is waited for as its own optional service, independent of
  // slots/locale (a pre-0.3.0 host simply never delivers that one).
  assert.equal(recorded.tokenLayers.length, 1)
  assert.equal(recorded.slotRegistrations.length, 0)
  assert.equal(recorded.localeRegistrations.length, 0)
  // The color-mode stylesheet is NOT part of the Settings UI: it is mounted
  // with the token layer, so the mode keeps working without slots/locale.
  assert.equal(tagsOwnedBy(styleTags, COLOR_MODE_CSS_OWNER).length, 1)
  // The spotlight stylesheet is mounted with the token layer as well.
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/theme-spotlight').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/selection').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/active-session').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/nav-accent').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-labels').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/running-title').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/running-spinner').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/turn-rail').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/question-choices').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/form-checkbox').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/hover-card').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/ui-accents').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/plugin-update').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/chat-bubble').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/hero-title').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/work-steps').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-tools').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-resize').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-guides').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/cursor-animation').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/home-whale').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID).length, 0)
  assert.equal(styleTags.length, 27)
  assert.equal(recorded.injectCalls.length, 3)
  assert.deepEqual(Array.from(recorded.injectCalls[0].services), ['workspaces', 'sessions', 'uiSession', 'uiSession:sessionStatus'])
  assert.equal(recorded.injectCalls[0].delivered, false)
  assert.deepEqual(Array.from(recorded.injectCalls[1].services), ['configForms'])
  assert.equal(recorded.injectCalls[1].delivered, true)
  assert.deepEqual(Array.from(recorded.injectCalls[2].services), ['slots', 'locale'])
  assert.equal(recorded.injectCalls[2].delivered, false)

  harness.releaseUiServices()
  assert.equal(recorded.slotRegistrations.length, 3)
  assert.equal(recorded.slotRegistrations[0].options.id, 'everforest')
  assert.equal(recorded.slotRegistrations[1].options.name, 'settings.section.icon')
  assert.equal(recorded.slotRegistrations[2].options.name, 'plugins.bundle.config')
  assert.equal(recorded.localeRegistrations.length, 1)
  assert.equal(recorded.localeRegistrations[0].ns, 'settings.everforest')
  assert.equal(styleTags.length, 28)

  // Releasing again must not double-register (the router is idempotent).
  harness.releaseUiServices()
  assert.equal(recorded.slotRegistrations.length, 3)

  harness.disposeAll()
  assert.ok(
    recorded.tokenLayerDisposers.some((entry) => entry.source === PACKAGE_ID),
    'token layer was not disposed on unload',
  )
  assert.equal(styleTags.length, 0, 'delayed settings stylesheet was not removed on unload')
})

test('the development bundle mounts the debug panel into shell.overlay', async () => {
  const { module } = loadBundle({ source: composeBundle({ dev: true }), filename: 'client.dev.js' })
  const harness = createHarness()
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  await flush()
  const { recorded } = harness

  // Both UI contributions mount: the Settings page and the dev-only overlay
  // panel, each addressed by its own slot id.
  const settings = recorded.slotRegistrations.find((entry) => entry.options.name === 'settings.section')
  const overlay = recorded.slotRegistrations.find((entry) => entry.options.name === 'shell.overlay')
  assert.ok(settings, 'the dev bundle must still register the Settings page')
  assert.ok(overlay, 'the dev bundle must register its shell.overlay panel')
  assert.equal(overlay.options.id, 'everforest-dev')
  assert.equal(overlay.options.order, 100)
  assert.equal(typeof overlay.component, 'function')
  assert.deepEqual(recorded.slotInjectKeys, ['settings.section', 'settings.section.icon', 'plugins.bundle.config', 'shell.overlay'])

  // The panel is a normal React component with no injected props: it closes
  // over the same store as the Settings page.
  const tree = overlay.component()
  const findBy = (node, predicate) => {
    if (node === null || node === undefined || typeof node !== 'object') return null
    if (Array.isArray(node)) {
      for (const child of node) {
        const hit = findBy(child, predicate)
        if (hit) return hit
      }
      return null
    }
    if (predicate(node)) return node
    // The integration harness's mock React keeps children on the node itself,
    // while the Settings test mock merges them into props; accept both.
    const children = []
    if (node.children !== undefined) children.push(node.children)
    if (node.props && node.props.children !== undefined) children.push(node.props.children)
    for (const child of children) {
      const hit = findBy(child, predicate)
      if (hit) return hit
    }
    return null
  }
  const root = findBy(tree, (node) => node.props && node.props['data-dev-panel'] === 'everforest-dev')
  assert.ok(root, 'the panel component did not render')
  assert.equal(root.props['data-collapsed'], 'false')

  // A chip click goes through the shared store: the token layer is re-stacked,
  // which proves the panel is wired to the real palette pipeline, not a mock.
  assert.equal(recorded.tokenLayers.length, 1)
  const chip = findBy(tree, (node) => node.props
    && node.props['data-scheme'] === 'dark'
    && node.props['data-strength'] === 'hard')
  assert.ok(chip, 'the dark-hard chip is missing')
  chip.props.onClick()
  assert.equal(recorded.tokenLayers.length, 2, 'the panel click did not replace the token layer')
  assert.notDeepEqual(recorded.tokenLayers[1].tokens, recorded.tokenLayers[0].tokens)
})

test('palette changes made by another window reach this one through the storage event', () => {
  const payload = (light, dark) => JSON.stringify({ version: STATE_VERSION, light, dark })
  const storage = createMemoryStorage({ [STORAGE_KEY]: payload('hard', 'soft') })
  const { module, window, htmlAttributes } = loadBundle({ storage })
  const harness = createHarness()
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  const { recorded } = harness
  const store = recorded.slotRegistrations[0].options.inject().store
  assert.deepEqual({ ...store.getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })
  assert.equal(recorded.tokenLayers.length, 1)
  assert.equal(htmlAttributes.get('data-everforest-color-mode'), 'on')

  // Another window persists a different pairing. The browser delivers `storage`
  // to this document; the plugin must re-read the state, rebuild the token
  // layer and refresh the Settings page.
  storage.setItem(STORAGE_KEY, payload('soft', 'medium'))
  window.dispatchEvent({ type: 'storage', key: STORAGE_KEY })
  assert.deepEqual({ ...store.getSnapshot().state }, fullState({ light: 'soft', dark: 'medium' }))
  assert.equal(recorded.tokenLayers.length, 2, 'the token layer was not rebuilt')
  const expected = tokensFor({ light: 'soft', dark: 'medium' })
  assert.equal(
    recorded.tokenLayers[1].tokens['--dsw-alias-bg-base'].light,
    expected['--dsw-alias-bg-base'].light,
    'the rebuilt layer does not match the other window choice',
  )

  // A legacy payload still carrying the retired colorMode flag is read as the
  // same pair: no extra layer, the always-on anchor stays on.
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: STATE_VERSION, light: 'soft', dark: 'medium', colorMode: false }))
  window.dispatchEvent({ type: 'storage', key: STORAGE_KEY })
  assert.deepEqual({ ...store.getSnapshot().state }, fullState({ light: 'soft', dark: 'medium' }))
  assert.equal(htmlAttributes.get('data-everforest-color-mode'), 'on')
  assert.equal(recorded.tokenLayers.length, 2, 'a legacy flag alone rebuilt the token layer')

  // Unrelated keys and an unchanged payload are ignored.
  window.dispatchEvent({ type: 'storage', key: 'some-other-plugin/v1' })
  window.dispatchEvent({ type: 'storage', key: STORAGE_KEY })
  assert.equal(recorded.tokenLayers.length, 2, 'a no-op event rebuilt the layer')

  // `clear()` in another window arrives with `key: null` and restores the defaults.
  storage.clear()
  window.dispatchEvent({ type: 'storage', key: null })
  assert.deepEqual({ ...store.getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })
  assert.equal(recorded.tokenLayers.length, 3)

  // Unload removes the listener: later writes must not touch the layer.
  harness.disposeAll()
  assert.equal(window.listenerCount('storage'), 0, 'storage listener survived unload')
  storage.setItem(STORAGE_KEY, payload('hard', 'hard'))
  window.dispatchEvent({ type: 'storage', key: STORAGE_KEY })
  assert.equal(recorded.tokenLayers.length, 3, 'a disposed plugin still rebuilt the layer')
})

// ---------------------------------------------------------------------------
// Host-backed durability (0.3.0 strengths, 0.4.0 color mode): configForms
// binding, adoption, migration. The fake form mirrors the real controller:
// versioned snapshots, atomic mutate ops, and a refusal that leaves the
// document unchanged.
// ---------------------------------------------------------------------------

test('a Host-stored choice is adopted on load and cached for the first frame', async () => {
  const storage = createMemoryStorage()
  const form = createConfigForm({
    status: 'ready',
    value: { light: 'medium', dark: 'hard' },
    user: { light: 'medium', dark: 'hard' },
  })
  const { harness, htmlAttributes } = await mount({ harnessOptions: { form }, loadOptions: { storage } })
  const store = storeOf(harness)

  assert.deepEqual({ ...store.getSnapshot().state }, fullState({ light: 'medium', dark: 'hard' }))
  assert.equal(harness.recorded.tokenLayers.length, 2, 'the adopted pair must rebuild the token layer')
  assert.equal(htmlAttributes.get('data-everforest-light'), 'medium')
  assert.equal(htmlAttributes.get('data-everforest-dark'), 'hard')
  assert.equal(htmlAttributes.get('data-everforest-color-mode'), 'on')
  const cached = JSON.parse(storage.getItem(STORAGE_KEY))
  assert.deepEqual(
    { light: cached.light, dark: cached.dark },
    { light: 'medium', dark: 'hard' },
  )
  assert.equal(Object.prototype.hasOwnProperty.call(cached, 'colorMode'), false, 'the retired flag is gone from the cache')
  assert.equal(form.record.subscribeCount, 1, 'the form must be observed for remote changes')
})

test('a legacy Host section carrying the retired colorMode flag is tolerated and adopted', async () => {
  // A 0.4.x profile patch still has `colorMode` in its config row. The schema
  // ignores unknown keys, so the section resolves to its strengths, the mode
  // stays on (shipped default), and the stale flag is never written back.
  const form = createConfigForm({
    status: 'ready',
    value: { light: 'medium', dark: 'hard', colorMode: false },
    user: { light: 'medium', dark: 'hard', colorMode: false },
  })
  const { harness, htmlAttributes } = await mount({ harnessOptions: { form } })
  const store = storeOf(harness)

  assert.deepEqual({ ...store.getSnapshot().state }, fullState({ light: 'medium', dark: 'hard' }))
  assert.equal(htmlAttributes.get('data-everforest-color-mode'), 'on')
  store.select('light', 'soft')
  await flush()
  assert.deepEqual(form.record.mutations.at(-1).ops, [
    { op: 'set', path: ['light'], value: 'soft' },
    { op: 'set', path: ['dark'], value: 'hard' },
  ], 'a write must only carry the two strengths, never the retired flag')
})

test('a Host value equal to the cache does not rebuild the token layer', async () => {
  const storage = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: STATE_VERSION, light: 'medium', dark: 'hard' }),
  })
  const form = createConfigForm({
    status: 'ready',
    value: { light: 'medium', dark: 'hard' },
    user: { light: 'medium', dark: 'hard' },
  })
  const { harness } = await mount({ harnessOptions: { form }, loadOptions: { storage } })
  assert.deepEqual({ ...storeOf(harness).getSnapshot().state }, fullState({ light: 'medium', dark: 'hard' }))
  assert.equal(harness.recorded.tokenLayers.length, 1, 'an equal adopt must not re-stack the layer')
})

test('a pre-0.3.0 cache choice is seeded into the Host once', async () => {
  const storage = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: STATE_VERSION, light: 'soft', dark: 'medium' }),
  })
  const form = createConfigForm({ status: 'ready', value: {}, user: {}, revision: 7 })
  const { harness } = await mount({ harnessOptions: { form }, loadOptions: { storage } })
  const store = storeOf(harness)

  assert.equal(form.record.mutations.length, 1, 'the migration must write exactly once')
  // The seed writes the whole state: both strengths and every feature toggle,
  // so a cached switch choice is migrated too.
  assert.deepEqual(form.record.mutations[0].ops, [
    { op: 'set', path: ['light'], value: 'soft' },
    { op: 'set', path: ['dark'], value: 'medium' },
    ...FEATURE_KEYS.map((key) => ({ op: 'set', path: [key], value: true })),
  ])
  assert.equal(form.record.mutations[0].expectedRevision, 7, 'the seed must fence on the observed revision')
  assert.deepEqual(
    { ...store.getSnapshot().state },
    fullState({ light: 'soft', dark: 'medium' }),
    'the cached choice must survive seeding',
  )
  assert.deepEqual(
    form.state.user,
    fullState({ light: 'soft', dark: 'medium' }),
    'the Host now carries the migrated choice',
  )
  assert.equal(harness.recorded.tokenLayers.length, 1, 'seeding must not repaint the initial cache pair')
})

test('a legacy cache payload with the retired colorMode flag is not a real choice', async () => {
  // Only the two strengths define a real choice now. A 0.4.x cache holding the
  // default pairing plus the retired `colorMode: false` flag is the shipped
  // default (color mode is always on), so nothing is seeded.
  const storage = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: STATE_VERSION, ...DEFAULT_STATE, colorMode: false }),
  })
  const form = createConfigForm({ status: 'ready', value: {}, user: {}, revision: 2 })
  const { harness } = await mount({ harnessOptions: { form }, loadOptions: { storage } })
  const store = storeOf(harness)

  assert.equal(form.record.mutations.length, 0, 'the retired flag alone must not trigger a migration')
  assert.deepEqual({ ...store.getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })
})

test('no migration write happens without a real cached choice', async () => {
  const absent = createMemoryStorage()
  const shipped = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({ version: STATE_VERSION, ...DEFAULT_STATE }),
  })
  for (const storage of [absent, shipped]) {
    const form = createConfigForm({ status: 'ready', value: {}, user: {} })
    const { harness } = await mount({ harnessOptions: { form }, loadOptions: { storage } })
    assert.equal(form.record.mutations.length, 0)
    assert.deepEqual({ ...storeOf(harness).getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })
  }
})

test('a card click writes the whole state to the Host in one mutation', async () => {
  const storage = createMemoryStorage()
  const form = createConfigForm({ status: 'ready', value: {}, user: {}, revision: 4 })
  const { harness } = await mount({ harnessOptions: { form }, loadOptions: { storage } })
  const store = storeOf(harness)

  store.select('light', 'soft')
  await flush()

  assert.equal(form.record.mutations.length, 1, 'one user action must not fan out into two writes')
  assert.deepEqual(form.record.mutations[0].ops, [
    { op: 'set', path: ['light'], value: 'soft' },
    { op: 'set', path: ['dark'], value: 'soft' },
  ])
  assert.equal(form.record.mutations[0].expectedRevision, undefined, 'a user write must not fence on an older revision')
  assert.deepEqual(form.state.user, { light: 'soft', dark: 'soft' })
  assert.deepEqual({ ...store.getSnapshot().state }, fullState({ light: 'soft', dark: 'soft' }))
  const cached = JSON.parse(storage.getItem(STORAGE_KEY))
  assert.deepEqual(
    { light: cached.light, dark: cached.dark },
    { light: 'soft', dark: 'soft' },
  )
  assert.equal(Object.prototype.hasOwnProperty.call(cached, 'colorMode'), false, 'the retired flag must not come back')
})

test('restore-defaults clears the Host override with unset ops', async () => {
  const form = createConfigForm({
    status: 'ready',
    value: { light: 'soft', dark: 'hard' },
    user: { light: 'soft', dark: 'hard' },
  })
  const { harness, htmlAttributes } = await mount({ harnessOptions: { form } })
  const store = storeOf(harness)
  assert.deepEqual(
    { ...store.getSnapshot().state },
    fullState({ light: 'soft', dark: 'hard' }),
  )
  assert.equal(htmlAttributes.get('data-everforest-color-mode'), 'on')

  store.reset()
  await flush()

  assert.equal(form.record.mutations.length, 1)
  assert.deepEqual(form.record.mutations[0].ops, [
    { op: 'unset', path: ['light'] },
    { op: 'unset', path: ['dark'] },
    ...FEATURE_KEYS.map((key) => ({ op: 'unset', path: [key] })),
  ])
  assert.deepEqual(form.state.user, {}, 'the override row must disappear')
  assert.deepEqual({ ...store.getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })
  assert.equal(htmlAttributes.get('data-everforest-color-mode'), 'on')
})

test('restore-defaults clicked while a card write is in flight still clears the Host', async () => {
  // Real writes cross the wire: until the answer folds into the mirror, the
  // snapshot still reports an empty user layer. The reset must not trust that
  // stale view — it has to queue the unset behind the in-flight set, which the
  // form controller serializes.
  const form = createConfigForm({ status: 'ready', value: {}, user: {}, revision: 1, deferMutate: true })
  const { harness } = await mount({ harnessOptions: { form } })
  const store = storeOf(harness)

  store.select('light', 'soft')
  assert.equal(form.record.mutations.length, 1, 'the card click must start one write')
  assert.deepEqual(form.state.user, {}, 'the in-flight set has not been folded yet')

  store.reset()
  assert.equal(form.record.mutations.length, 2, 'the reset must queue behind the in-flight set')
  assert.deepEqual(form.record.mutations[1].ops, [
    { op: 'unset', path: ['light'] },
    { op: 'unset', path: ['dark'] },
    ...FEATURE_KEYS.map((key) => ({ op: 'unset', path: [key] })),
  ])
  assert.deepEqual({ ...store.getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })

  // Drain both writes in order: set, then the queued unset.
  await form.settle()
  await flush()
  assert.deepEqual(form.state.user, {}, 'the Host must not keep the write the user reset away')
  assert.deepEqual({ ...store.getSnapshot().state }, { ...DEFAULT_LOCAL_STATE }, 'the Host state must be the defaults')
})


test('a refused Host write falls back to the Host value and warns once', async () => {
  const warnings = []
  const form = createConfigForm({
    status: 'ready',
    value: { light: 'soft', dark: 'hard' },
    user: { light: 'soft', dark: 'hard' },
    refuse: true,
  })
  const { harness } = await mount({
    harnessOptions: { form },
    loadOptions: { console: { warn: (...args) => warnings.push(args.join(' ')) } },
  })
  const store = storeOf(harness)

  store.select('light', 'medium')
  await flush()
  assert.deepEqual(
    { ...store.getSnapshot().state },
    fullState({ light: 'soft', dark: 'hard' }),
    'the unaccepted value must not stick',
  )
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /refused/)

  // A second refusal must not spam the console.
  store.select('light', 'hard')
  await flush()
  assert.equal(warnings.length, 1)
})

test('a pre-0.3.0 host without configForms keeps working from localStorage', async () => {
  const storage = createMemoryStorage()
  const { harness, htmlAttributes } = await mount({ harnessOptions: { configForms: false }, loadOptions: { storage } })
  const store = storeOf(harness)

  assert.doesNotThrow(() => store.select('dark', 'hard'))
  await flush()
  assert.deepEqual({ ...store.getSnapshot().state }, fullState({
    light: DEFAULT_STATE.light,
    dark: 'hard',
  }))
  assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)), {
    version: STATE_VERSION,
    ...fullState({ light: DEFAULT_STATE.light, dark: 'hard' }),
  })

  // The color-mode CSS is independent of the Host settings service, so the
  // always-on attributes + stylesheet still work on a host that serves no form.
  assert.equal(htmlAttributes.get('data-everforest-color-mode'), 'on')
})

test('configForms arriving after apply() is adopted then', async () => {
  const form = createConfigForm({
    status: 'ready',
    value: { light: 'medium', dark: 'hard' },
    user: { light: 'medium', dark: 'hard' },
  })
  const { harness } = await mount({ harnessOptions: { form, deferConfigForms: true } })
  const store = storeOf(harness)
  assert.deepEqual({ ...store.getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })

  harness.receiveConfigForms()
  await flush()
  assert.deepEqual({ ...store.getSnapshot().state }, fullState({ light: 'medium', dark: 'hard' }))
})

test('a choice made before configForms arrives is queued and written when it binds', async () => {
  const form = createConfigForm({ status: 'ready', value: {}, user: {}, revision: 3 })
  const { harness } = await mount({ harnessOptions: { form, deferConfigForms: true } })
  const store = storeOf(harness)

  store.select('light', 'soft')
  await flush()
  assert.equal(form.record.mutations.length, 0, 'nothing can be written while the form is unbound')
  assert.deepEqual(
    { ...store.getSnapshot().state },
    fullState({ light: 'soft', dark: DEFAULT_STATE.dark }),
  )

  harness.receiveConfigForms()
  await flush()
  assert.equal(form.record.mutations.length, 1, 'the queued choice must be written once')
  assert.deepEqual(form.record.mutations[0].ops, [
    { op: 'set', path: ['light'], value: 'soft' },
    { op: 'set', path: ['dark'], value: DEFAULT_STATE.dark },
  ])
  assert.deepEqual(
    { ...store.getSnapshot().state },
    fullState({ light: 'soft', dark: DEFAULT_STATE.dark }),
  )
})

test('a choice made in another browser is adopted through the Host broadcast', async () => {
  const form = createConfigForm({
    status: 'ready',
    value: { light: 'soft', dark: 'hard' },
    user: { light: 'soft', dark: 'hard' },
  })
  const { harness } = await mount({ harnessOptions: { form } })
  const store = storeOf(harness)
  assert.deepEqual({ ...store.getSnapshot().state }, fullState({ light: 'soft', dark: 'hard' }))

  form.emit({
    user: { light: 'medium', dark: 'medium' },
    value: { light: 'medium', dark: 'medium' },
    revision: 2,
  })
  assert.deepEqual({ ...store.getSnapshot().state }, fullState({ light: 'medium', dark: 'medium' }))
  assert.equal(harness.recorded.tokenLayers.length, 3, 'the broadcast pair must repaint')
})

test('feature switches are live, cached and persisted as single-field mutations', async () => {
  const storage = createMemoryStorage()
  const form = createConfigForm({ status: 'ready', value: {}, user: {}, revision: 5 })
  const { harness, styleTags } = await mount({ harnessOptions: { form }, loadOptions: { storage } })
  const store = storeOf(harness)
  const layersBefore = harness.recorded.tokenLayers.length

  // Shipped defaults: every feature on.
  assert.deepEqual({ ...store.getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-tools').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-resize').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/code-viewer').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/session-triage').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-preview').length, 1)

  // Status jump bar switch owns only its sheet + controller; the preview and
  // code colouring have no switch and stay mounted throughout.
  store.setFeature('statusTriage', false)
  await flush()
  assert.equal(store.getSnapshot().state.statusTriage, false)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/session-triage').length, 0, 'session-triage sheet must unmount')
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-preview').length, 1, 'the preview stays mounted')
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/code-viewer').length, 1, 'the code-viewer sheet stays mounted')
  assert.deepEqual(form.record.mutations.at(-1).ops, [{ op: 'set', path: ['statusTriage'], value: false }])
  store.setFeature('statusTriage', true)
  await flush()
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/session-triage').length, 1, 'session-triage sheet must remount')

  // Retired switches cannot be changed through the store: no state field, no
  // mutation, and their features stay mounted.
  const mutationsBefore = form.record.mutations.length
  store.setFeature('islandPreview', false)
  store.setFeature('codeColoring', false)
  await flush()
  assert.equal(form.record.mutations.length, mutationsBefore, 'retired switches must not be written')
  assert.equal(Object.prototype.hasOwnProperty.call(store.getSnapshot().state, 'islandPreview'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(store.getSnapshot().state, 'codeColoring'), false)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-preview').length, 1, 'the preview sheet stays mounted')
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/code-viewer').length, 1, 'the code-viewer sheet stays mounted')

  // Table tools: unmounts the table sheet + resize sheet (and the two
  // controllers), leaves the token layer and the other sheets untouched.
  store.setFeature('tableTools', false)
  await flush()
  assert.equal(store.getSnapshot().state.tableTools, false)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-tools').length, 0, 'table-tools sheet must unmount')
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-resize').length, 0, 'table-resize sheet must unmount')
  assert.equal(harness.recorded.tokenLayers.length, layersBefore, 'tableTools must not rebuild the token layer')
  assert.deepEqual(form.record.mutations.at(-1).ops, [{ op: 'set', path: ['tableTools'], value: false }])
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).tableTools, false, 'the first-paint cache must carry the switch')

  // Workspace status tray: only the controller parameter flips; the sheet stays
  // (folded-row fills and the current-path highlight keep working).
  store.setFeature('workspaceStatusTray', false)
  await flush()
  assert.equal(store.getSnapshot().state.workspaceStatusTray, false)
  assert.equal(harness.recorded.tokenLayers.length, layersBefore)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-tree').length, 1, 'workspace-tree sheet stays mounted')
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-preview').length, 1, 'the preview sheet stays mounted')
  assert.deepEqual(form.record.mutations.at(-1).ops, [{ op: 'set', path: ['workspaceStatusTray'], value: false }])

  // Turning table tools back on restores its sheets; the token layer still
  // carries every code-related token because code colouring is always on.
  store.setFeature('tableTools', true)
  await flush()
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-tools').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-resize').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/code-viewer').length, 1)

  // Workspace tree guides: toggling off unmounts its stylesheet and controller;
  // toggling back on restores them without touching the token layer.
  store.setFeature('workspaceTreeGuides', false)
  await flush()
  assert.equal(store.getSnapshot().state.workspaceTreeGuides, false)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-guides').length, 0, 'workspace-guides sheet must unmount')
  assert.equal(harness.recorded.tokenLayers.length, layersBefore, 'workspaceTreeGuides must not rebuild the token layer')
  assert.deepEqual(form.record.mutations.at(-1).ops, [{ op: 'set', path: ['workspaceTreeGuides'], value: false }])
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).workspaceTreeGuides, false)

  store.setFeature('workspaceTreeGuides', true)
  await flush()
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-guides').length, 1)

  // Cursor animation: toggling off unmounts its stylesheet and controller;
  // toggling back on restores them without touching the token layer.
  store.setFeature('cursorAnimation', false)
  await flush()
  assert.equal(store.getSnapshot().state.cursorAnimation, false)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/cursor-animation').length, 0, 'cursor-animation sheet must unmount')
  assert.equal(harness.recorded.tokenLayers.length, layersBefore, 'cursorAnimation must not rebuild the token layer')
  assert.deepEqual(form.record.mutations.at(-1).ops, [{ op: 'set', path: ['cursorAnimation'], value: false }])
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).cursorAnimation, false)

  store.setFeature('cursorAnimation', true)
  await flush()
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/cursor-animation').length, 1)
  const onTokens = harness.recorded.tokenLayers.at(-1).tokens
  assert.ok(Object.prototype.hasOwnProperty.call(onTokens, '--shiki-token-keyword'))
  assert.ok(Object.prototype.hasOwnProperty.call(onTokens, '--dsw-alias-markdown-code-block'))
  assert.ok(Object.prototype.hasOwnProperty.call(onTokens, '--dsw-alias-markdown-inline-code'))

  // Restore defaults resets every switch and clears the whole Host override.
  store.reset()
  await flush()
  assert.deepEqual({ ...store.getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })
  assert.deepEqual(form.record.mutations.at(-1).ops, [
    { op: 'unset', path: ['light'] },
    { op: 'unset', path: ['dark'] },
    ...FEATURE_KEYS.map((key) => ({ op: 'unset', path: [key] })),
  ])
})

test('a Host feature change is applied live and a value without switches restores the defaults', async () => {
  const form = createConfigForm({ status: 'ready', value: {}, user: {} })
  const { harness, styleTags } = await mount({ harnessOptions: { form } })
  const store = storeOf(harness)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-tools').length, 1)

  form.emit({
    value: { light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark, statusTriage: false, tableTools: false, codeColoring: false },
    user: { statusTriage: false, tableTools: false, codeColoring: false },
    revision: 3,
  })
  await flush()
  assert.equal(store.getSnapshot().state.tableTools, false)
  assert.equal(store.getSnapshot().state.statusTriage, false)
  assert.equal(Object.prototype.hasOwnProperty.call(store.getSnapshot().state, 'codeColoring'), false)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-tools').length, 0)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/session-triage').length, 0)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/code-viewer').length, 1)

  // An older Host section without feature keys resolves every switch to its
  // shipped default (on) and remounts the sheets.
  form.emit({ value: { light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark }, user: {}, revision: 4 })
  await flush()
  assert.equal(store.getSnapshot().state.tableTools, true)
  assert.equal(store.getSnapshot().state.statusTriage, true)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-tools').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/session-triage').length, 1)
})

test('toggling a switch not yet declared by an older Host stays off instead of snapping back', async () => {
  // Simulate a running Host whose Config predates `workspaceTreeGuides` (e.g.
  // after a Client HMR reload before restarting DSH): `base` and `value` only
  // carry the older fields, and any write for an unknown key would be refused.
  const olderBase = {
    light: DEFAULT_STATE.light,
    dark: DEFAULT_STATE.dark,
    workspaceStatusTray: true,
    statusTriage: true,
    tableTools: true,
    cursorAnimation: true,
  }
  const listeners = new Set()
  const mutations = []
  let snapshot = {
    status: 'ready',
    value: { ...olderBase },
    base: { ...olderBase },
    user: {},
    revision: 2,
    writable: true,
  }
  const olderForm = {
    getSnapshot: () => ({ ...snapshot }),
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    mutate: (ops) => {
      mutations.push(ops)
      const unknown = ops.some((op) => !Object.prototype.hasOwnProperty.call(olderBase, op.path[0]))
      if (unknown) return Promise.resolve(false)
      for (const op of ops) {
        if (op.op === 'set') {
          snapshot = {
            ...snapshot,
            value: { ...snapshot.value, [op.path[0]]: op.value },
            user: { ...snapshot.user, [op.path[0]]: op.value },
            revision: snapshot.revision + 1,
          }
        }
      }
      for (const listener of [...listeners]) listener()
      return Promise.resolve(true)
    },
  }

  const storage = createMemoryStorage()
  const { harness, styleTags } = await mount({ harnessOptions: { form: olderForm }, loadOptions: { storage } })
  const store = storeOf(harness)
  assert.equal(store.getSnapshot().state.workspaceTreeGuides, true)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-guides').length, 1)

  store.setFeature('workspaceTreeGuides', false)
  await flush()
  assert.equal(store.getSnapshot().state.workspaceTreeGuides, false, 'switch must stay off locally')
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-guides').length, 0, 'guides sheet must unmount')
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).workspaceTreeGuides, false, 'choice is persisted in localStorage')
  assert.equal(mutations.length, 0, 'must not send a doomed mutation for a field the Host schema omits')

  // Another Host snapshot (e.g. toggling a declared feature) must not snap the
  // undeclared switch back on.
  store.setFeature('tableTools', false)
  await flush()
  assert.equal(mutations.length, 1)
  assert.equal(store.getSnapshot().state.tableTools, false)
  assert.equal(store.getSnapshot().state.workspaceTreeGuides, false, 'Host snapshot must preserve undeclared local toggle')
})

test('a feature switch flipped before configForms arrives is queued and written when it binds', async () => {
  const form = createConfigForm({ status: 'ready', value: {}, user: {}, revision: 3 })
  const { harness, styleTags } = await mount({ harnessOptions: { form, deferConfigForms: true } })
  const store = storeOf(harness)

  store.setFeature('tableTools', false)
  await flush()
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-tools').length, 0, 'the local toggle applies immediately')
  assert.equal(form.record.mutations.length, 0, 'nothing can be written while the form is unbound')

  harness.receiveConfigForms()
  await flush()
  assert.equal(form.record.mutations.length, 1, 'the queued switch must be written once')
  assert.deepEqual(form.record.mutations[0].ops, [{ op: 'set', path: ['tableTools'], value: false }])
  assert.equal(store.getSnapshot().state.tableTools, false)
})
test('a strength choice and a feature toggle made before configForms both reach the Host', async () => {
  const form = createConfigForm({ status: 'ready', value: {}, user: {}, revision: 3 })
  const { harness } = await mount({ harnessOptions: { form, deferConfigForms: true } })
  const store = storeOf(harness)

  store.select('light', 'soft')
  store.setFeature('tableTools', false)
  await flush()
  assert.equal(form.record.mutations.length, 0, 'nothing can be written while the form is unbound')

  harness.receiveConfigForms()
  await flush()
  assert.equal(form.record.mutations.length, 2, 'each queued action reaches the Host')
  assert.deepEqual(form.record.mutations[0].ops, [
    { op: 'set', path: ['light'], value: 'soft' },
    { op: 'set', path: ['dark'], value: DEFAULT_STATE.dark },
  ])
  assert.deepEqual(form.record.mutations[1].ops, [{ op: 'set', path: ['tableTools'], value: false }])
  assert.equal(store.getSnapshot().state.light, 'soft')
  assert.equal(store.getSnapshot().state.tableTools, false)
  assert.equal(store.getSnapshot().state.dark, DEFAULT_STATE.dark)
})

test('restore-defaults before configForms arrives supersedes earlier queued actions', async () => {
  const form = createConfigForm({
    status: 'ready',
    value: { light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark, tableTools: false },
    user: { tableTools: false },
    revision: 2,
  })
  const { harness } = await mount({ harnessOptions: { form, deferConfigForms: true } })
  const store = storeOf(harness)

  store.setFeature('tableTools', false)
  store.reset()
  await flush()
  assert.equal(form.record.mutations.length, 0)

  harness.receiveConfigForms()
  await flush()
  assert.equal(form.record.mutations.length, 1, 'only the superseding reset is written')
  assert.deepEqual(form.record.mutations[0].ops, [
    { op: 'unset', path: ['light'] },
    { op: 'unset', path: ['dark'] },
    ...FEATURE_KEYS.map((key) => ({ op: 'unset', path: [key] })),
  ])
  assert.deepEqual({ ...store.getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })
})
test('an intermediate Host snapshot does not flip a switch whose write is still queued', async () => {
  const form = createConfigForm({ status: 'ready', value: {}, user: {}, revision: 3, deferMutate: true })
  const { harness } = await mount({ harnessOptions: { form } })
  const store = storeOf(harness)

  store.setFeature('workspaceStatusTray', false)
  store.setFeature('tableTools', false)
  await flush()
  assert.equal(form.record.mutations.length, 2)
  assert.equal(store.getSnapshot().state.tableTools, false)

  // The first write commits alone (tray false, tables still true). Its Host
  // broadcast reaches the client while the second write is still queued.
  await form.settleNext()
  await flush()
  assert.equal(store.getSnapshot().state.workspaceStatusTray, false)
  assert.equal(
    store.getSnapshot().state.tableTools,
    false,
    'the queued switch must keep the value the user chose',
  )

  await form.settleNext()
  await flush()
  assert.equal(store.getSnapshot().state.workspaceStatusTray, false)
  assert.equal(store.getSnapshot().state.tableTools, false)
})

test('a stale Host broadcast while a switch write is in flight does not revert the switch', async () => {
  const form = createConfigForm({
    status: 'ready',
    value: {},
    user: { light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark },
    revision: 3,
    deferMutate: true,
  })
  const { harness } = await mount({ harnessOptions: { form } })
  const store = storeOf(harness)

  store.setFeature('statusTriage', false)
  await flush()
  assert.equal(store.getSnapshot().state.statusTriage, false)
  // A broadcast triggered by someone else's earlier write still reports the
  // pre-write document.
  form.emit({
    value: { ...form.state.value, statusTriage: true },
    user: { ...form.state.user, statusTriage: true },
  })
  await flush()
  assert.equal(store.getSnapshot().state.statusTriage, false, 'the in-flight write keeps the optimistic value')

  await form.settleNext()
  await flush()
  assert.equal(store.getSnapshot().state.statusTriage, false)
})

test('a stale cache write from another window cannot revert a switch while its write is in flight', async () => {
  const storage = createMemoryStorage()
  const form = createConfigForm({ status: 'ready', value: {}, user: {}, revision: 3, deferMutate: true })
  const { harness, window } = await mount({ harnessOptions: { form }, loadOptions: { storage } })
  const store = storeOf(harness)

  store.setFeature('statusTriage', false)
  await flush()
  assert.equal(store.getSnapshot().state.statusTriage, false)

  // Another window (still holding the pre-write cache) writes the old value
  // and the browser announces it through a storage event.
  storage.setItem(STORAGE_KEY, JSON.stringify({
    version: STATE_VERSION,
    ...fullState({ light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark }),
  }))
  window.dispatchEvent({ type: 'storage', key: STORAGE_KEY })
  await flush()
  assert.equal(store.getSnapshot().state.statusTriage, false, 'the in-flight switch keeps the local value')

  await form.settleNext()
  await flush()
  assert.equal(store.getSnapshot().state.statusTriage, false)
})

test('restore-defaults then a switch before configForms sends no pointless unset', async () => {
  const form = createConfigForm({ status: 'ready', value: {}, user: {}, revision: 3 })
  const { harness } = await mount({ harnessOptions: { form, deferConfigForms: true } })
  const store = storeOf(harness)

  store.reset()
  store.setFeature('tableTools', false)
  await flush()
  assert.equal(form.record.mutations.length, 0, 'nothing can be written while the form is unbound')

  harness.receiveConfigForms()
  await flush()
  assert.equal(form.record.mutations.length, 1, 'the reset is a no-op without a Host user layer')
  assert.deepEqual(form.record.mutations[0].ops, [{ op: 'set', path: ['tableTools'], value: false }])
  assert.equal(store.getSnapshot().state.tableTools, false)
})

test('a failed Host write does not leave a deferred adoption behind', async () => {
  const warnings = []
  const shipped = fullState({ light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark })
  const formState = { status: 'ready', value: { ...shipped }, base: { ...shipped }, user: {}, revision: 1, writable: true }
  const listeners = new Set()
  const pending = []
  const notify = () => { for (const listener of [...listeners]) listener() }
  const form = {
    getSnapshot: () => ({ ...formState }),
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    mutate: (ops) => new Promise((resolve, reject) => { pending.push({ ops, resolve, reject }) }),
  }
  const storage = createMemoryStorage()
  const { harness } = await mount({
    harnessOptions: { form },
    loadOptions: { storage, console: { warn: (...args) => warnings.push(args.join(' ')) } },
  })
  const store = storeOf(harness)

  store.setFeature('workspaceStatusTray', false)
  store.setFeature('statusTriage', false)
  await flush()
  assert.equal(pending.length, 2)

  // The first write commits: its broadcast reaches the client while the second
  // write is still queued, so adoption of the snapshot is deferred.
  formState.value = { ...formState.value, workspaceStatusTray: false }
  formState.user = { ...formState.user, workspaceStatusTray: false }
  formState.revision += 1
  notify()
  pending.shift().resolve(true)
  await flush()
  assert.equal(store.getSnapshot().state.workspaceStatusTray, false)
  assert.equal(store.getSnapshot().state.statusTriage, false)

  // The second write fails on the wire: the local choice stays for this session.
  pending.shift().reject(new Error('wire failure'))
  await flush()
  assert.ok(warnings.some((line) => line.includes('feature switch')), 'the failure is warned about')
  assert.equal(store.getSnapshot().state.statusTriage, false)

  // A later successful write whose answer publishes no new snapshot must not
  // adopt the old document only because a request was left pending.
  store.setFeature('tableTools', false)
  await flush()
  assert.equal(pending.length, 1)
  pending.shift().resolve(true)
  await flush()
  assert.equal(store.getSnapshot().state.tableTools, false)
  assert.equal(store.getSnapshot().state.statusTriage, false, 'the rejected switch is not flipped back later')
})

test('unload removes the Host form subscription', async () => {
  const form = createConfigForm({ status: 'ready' })
  const { harness } = await mount({ harnessOptions: { form } })
  assert.equal(form.record.listenerCount(), 1)

  harness.disposeAll()
  assert.equal(form.record.listenerCount(), 0, 'the form subscription leaked on unload')
  form.emit({
    value: { light: 'soft', dark: 'hard' },
    user: { light: 'soft', dark: 'hard' },
  })
  assert.equal(harness.recorded.tokenLayers.length, 1, 'a disposed plugin still reacted to the Host')
})

test('the Client starts from the Host boot hint when its cache is empty', async () => {
  const bootHint = { version: STATE_VERSION, light: 'soft', dark: 'medium' }
  const { module } = loadBundle({ bootHint })
  const harness = createHarness({ configForms: false })
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  const store = storeOf(harness)
  assert.deepEqual({ ...store.getSnapshot().state }, fullState({ light: 'soft', dark: 'medium' }))
  const expected = tokensFor({ light: 'soft', dark: 'medium' })
  assert.equal(
    harness.recorded.tokenLayers[0].tokens['--dsw-alias-bg-base'].light,
    expected['--dsw-alias-bg-base'].light,
    'the first token layer must use the hint pair instead of the default',
  )

  // A legacy cache payload with the retired colorMode flag is ignored: the hint
  // pair still wins and no state field comes back.
  const cachedMode = createMemoryStorage({
    [STORAGE_KEY]: JSON.stringify({
      version: STATE_VERSION,
      light: 'hard',
      dark: DEFAULT_STATE.dark,
      colorMode: false,
    }),
  })
  const hintedWithCache = loadBundle({ bootHint, storage: cachedMode })
  const hintedHarness = createHarness({ configForms: false })
  globalThis.require = () => mockReact
  try {
    hintedWithCache.module.apply(hintedHarness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  assert.deepEqual(
    { ...storeOf(hintedHarness).getSnapshot().state },
    fullState({ light: 'soft', dark: 'medium' }),
    'the hint pair must win over a cache carrying only the retired flag',
  )
  assert.equal(hintedWithCache.htmlAttributes.get('data-everforest-color-mode'), 'on')

  // A bogus hint (old Host bundle / other plugin's global) must be ignored.
  const bogus = loadBundle({ bootHint: { version: 99, light: 'soft', dark: 'medium' } })
  const bogusHarness = createHarness({ configForms: false })
  globalThis.require = () => mockReact
  try {
    bogus.module.apply(bogusHarness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  assert.deepEqual({ ...storeOf(bogusHarness).getSnapshot().state }, { ...DEFAULT_LOCAL_STATE })
})

test('a failed Settings page setup is retried through the inject fallback', () => {
  const warnings = []
  const { module, styleTags } = loadBundle({ console: { warn: (...args) => warnings.push(args.join(' ')) } })
  const harness = createHarness()
  const originalRegister = harness.ctx.locale.register
  let attempts = 0
  harness.ctx.locale.register = (...args) => {
    attempts += 1
    if (attempts === 1) throw new Error('transient locale failure')
    return originalRegister(...args)
  }
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    assert.doesNotThrow(() => module.apply(harness.ctx), 'a Settings failure must not escape apply()')
  } finally {
    globalThis.require = originalRequire
  }
  const { recorded } = harness

  // The first setup threw before the services gate; the flag must stay false so
  // the immediate `ctx.inject` fallback retries instead of leaving no page.
  assert.equal(attempts, 2, 'the inject fallback did not retry the Settings setup')
  assert.equal(recorded.localeRegistrations.length, 1, 'the retry registered the dictionaries twice')
  assert.equal(recorded.slotRegistrations.length, 3)
  assert.equal(recorded.slotRegistrations[0].options.id, 'everforest')
  assert.equal(recorded.slotRegistrations[1].options.name, 'settings.section.icon')
  assert.equal(recorded.slotRegistrations[2].options.name, 'plugins.bundle.config')
  // The color-mode stylesheet is mounted before the failure and is not part of
  // the Settings setup, so the only retried stylesheet is the settings one.
  assert.equal(tagsOwnedBy(styleTags, COLOR_MODE_CSS_OWNER).length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/theme-spotlight').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/selection').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/active-session').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/nav-accent').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-labels').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/running-title').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/running-spinner').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/turn-rail').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/question-choices').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/form-checkbox').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/hover-card').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/ui-accents').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/plugin-update').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/chat-bubble').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/hero-title').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/work-steps').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-tools').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/table-resize').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/workspace-guides').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/cursor-animation').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID + '/home-whale').length, 1)
  assert.equal(tagsOwnedBy(styleTags, PACKAGE_ID).length, 1)
  assert.equal(styleTags.length, 28)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /settings UI setup failed/)

  harness.disposeAll()
  assert.equal(styleTags.length, 0, 'stylesheet leaked after a retried setup')
  assert.deepEqual(recorded.localeDisposals, ['settings.everforest'])
})

test('setPreference tolerates a Host that cannot write the Appearance preference', () => {
  const warnings = []
  const { module } = loadBundle({ console: { warn: (...args) => warnings.push(args.join(' ')) } })
  const harness = createHarness()
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  const store = harness.recorded.slotRegistrations[0].options.inject().store
  harness.ctx.theme.setTheme = () => {
    throw new Error('the Host refused the write')
  }
  assert.doesNotThrow(() => store.setPreference('light'), 'a failed Appearance write escaped the store')
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /could not write the Appearance preference/)
})

test('build.mjs rejects a multi-declarator export instead of dropping the extra name', () => {
  // Commas inside initializers are legal and must keep working.
  assert.deepEqual(parseModule('single.js', 'export const a = f(1, 2)', 0).exportedNames, ['a'])
  assert.deepEqual(parseModule('array.js', "export const a = ['x', 'y']", 0).exportedNames, ['a'])
  assert.deepEqual(parseModule('string.js', "export const a = 'x,y'", 0).exportedNames, ['a'])

  // `export const a = 1, b = 2` would bundle only `a`; it must fail loudly.
  assert.throws(
    () => parseModule('multi.js', 'export const a = 1, b = 2', 0),
    (error) => error instanceof BuildError && /one export per declaration/.test(error.message),
  )
})

test('build.mjs strips comments safely, ignores template-interior import/export, and checks src inventory', () => {
  const sample = [
    '// leading comment',
    '/* multi-line',
    'export const fakeFromComment = 1',
    '*/',
    "const url = 'https://example.com/*keep*/'",
    'const re = /https?:\\/\\/[^/]+/g',
    'const reClass = /[/*]+\\/\\//g',
    'const div = (10 + 2) / 3 // trailing comment',
    'const arrDiv = items[0] / 2',
    'const inc = count++ / 2',
    'const spaced = (function () { return/*keep space*/1 })()',
    'const nested = `outer ${`inner /* keep */ ${1 +/* strip */ 2}`}`',
    'export const tmpl = `line1',
    'import { nope } from "./missing.js"',
    'export const fakeFromTemplate = 2',
    '/* keep inside template */`',
  ].join('\n')

  const stripped = stripComments('sample.js', sample)
  assert.ok(!stripped.includes('leading comment'))
  assert.ok(!stripped.includes('fakeFromComment'))
  assert.ok(!stripped.includes('trailing comment'))
  assert.ok(!stripped.includes('/* strip */'))
  assert.ok(stripped.includes("'https://example.com/*keep*/'"))
  assert.ok(stripped.includes('/https?:\\/\\/[^/]+/g'))
  assert.ok(stripped.includes('/[/*]+\\/\\//g'))
  assert.ok(stripped.includes('(10 + 2) / 3'))
  assert.ok(stripped.includes('items[0] / 2'))
  assert.ok(stripped.includes('count++ / 2'))
  assert.ok(stripped.includes('return 1'))
  assert.ok(stripped.includes('`inner /* keep */ ${1 + 2}`'))
  assert.ok(stripped.includes('/* keep inside template */'))
  new vm.Script(stripped.replace(/^export\s+/m, ''), { filename: 'sample.stripped.js' })

  const parsed = parseModule('sample.js', sample, 0)
  assert.deepEqual(parsed.exportedNames, ['tmpl'])
  assert.deepEqual(parsed.importedModules, [])

  assert.doesNotThrow(() => verifySourceInventory())
  assert.throws(
    () => verifySourceInventory(['palette.js', 'orphan.js']),
    (error) => error instanceof BuildError && /orphan\.js/.test(error.message),
  )
})

test('css-utils guards scheme-only roles and gates chrome scopes on data-everforest-*', () => {
  assert.ok(CHROME_SCOPE.startsWith('html[data-everforest-light][data-everforest-dark] body'))
  assert.ok(!CHROME_SCOPE.includes('data-everforest-color-mode'))
  assert.equal(schemeScope('light'), 'html[data-everforest-light] body:not([data-ds-dark-theme])')
  assert.equal(schemeScope('dark'), 'html[data-everforest-dark] body[data-ds-dark-theme]')

  const uniform = {
    'light-hard': { active: '#8DA101', hover: '#93B259' },
    'light-medium': { active: '#8DA101', hover: '#93B259' },
    'light-soft': { active: '#8DA101', hover: '#93B259' },
    'dark-hard': { active: '#A7C080', hover: '#A7C080' },
    'dark-medium': { active: '#A7C080', hover: '#A7C080' },
    'dark-soft': { active: '#A7C080', hover: '#A7C080' },
  }
  assert.deepEqual(schemeRoleFor(uniform, 'light'), { active: '#8DA101', hover: '#93B259' })
  assert.equal(schemeVarBlocks(uniform, (role) => [['--x', role.active]]).length, 2)

  // A strength-dependent tweak must fail loudly instead of silently dropping medium/soft.
  const divergent = {
    ...uniform,
    'light-soft': { active: '#7F9100', hover: '#93B259' },
  }
  assert.throws(() => schemeRoleFor(divergent, 'light'), /light-soft differs from light-hard/)
  assert.throws(() => schemeVarBlocks(divergent, (role) => [['--x', role.active]]), /variantVarBlocks/)
})

test('startup self-check only warns when an inherited probe is missing', async () => {
  const { SELF_CHECK_TOKENS } = await import('../src/tokens.js')

  // Emulate a healthy DSH 0.2.1-rc.2 / rc.3 body: every probe resolves by inheritance.
  // `--dsw-focus-ring-color` is absent on purpose — real DSH only sets it on
  // `html[data-input-modality=pointer] body :focus-visible`, and it must not be
  // probed (that would warn on every startup).
  const warnings = []
  const resolved = new Set(SELF_CHECK_TOKENS)
  const healthyHarness = createHarness()
  const { module: healthyModule } = loadBundle({
    body: { nodeName: 'BODY' },
    getComputedStyle: () => ({
      getPropertyValue: (name) => (resolved.has(name) ? ' 2px ' : ''),
    }),
    console: { warn: (...args) => warnings.push(args.join(' ')) },
  })
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    healthyModule.apply(healthyHarness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.deepEqual(warnings, [], `healthy tokens produced a warning: ${warnings.join(' | ')}`)
  assert.ok(!SELF_CHECK_TOKENS.includes('--dsw-focus-ring-color'), 'the focus ring must not be probed')
  healthyHarness.disposeAll()

  // A renamed/dropped probe warns exactly once and names the missing token.
  const renamed = SELF_CHECK_TOKENS[SELF_CHECK_TOKENS.length - 1]
  const partial = new Set(SELF_CHECK_TOKENS.filter((name) => name !== renamed))
  const missingWarnings = []
  const brokenHarness = createHarness()
  const { module: brokenModule } = loadBundle({
    body: { nodeName: 'BODY' },
    getComputedStyle: () => ({
      getPropertyValue: (name) => (partial.has(name) ? ' 1px ' : ''),
    }),
    console: { warn: (...args) => missingWarnings.push(args.join(' ')) },
  })
  try {
    globalThis.require = () => mockReact
    brokenModule.apply(brokenHarness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(missingWarnings.length, 1, missingWarnings.join(' | '))
  assert.match(missingWarnings[0], /DSH theme token/)
  assert.ok(missingWarnings[0].includes(renamed), `warning does not name ${renamed}`)
  brokenHarness.disposeAll()

  // No document.body (server-side/unit context): the check must stay silent.
  const noDomWarnings = []
  const noDomHarness = createHarness()
  const { module: noDomModule } = loadBundle({
    body: undefined,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    console: { warn: (...args) => noDomWarnings.push(args.join(' ')) },
  })
  try {
    globalThis.require = () => mockReact
    noDomModule.apply(noDomHarness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.deepEqual(noDomWarnings, [])
  noDomHarness.disposeAll()
})

test('token map covers the whole DSH color inventory', async () => {
  const inventory = readJson('docs/reference/token-inventory.json')
  const { AUXILIARY_TOKEN_NAMES, INHERITED_TOKEN_NAMES, TOKEN_COVERAGE, tokensFor } = await import('../src/tokens.js')
  const { DEFAULT_STATE } = await import('../src/palette.js')
  const tokens = tokensFor(DEFAULT_STATE)
  const names = Object.keys(tokens).sort()
  const auxiliary = new Set(AUXILIARY_TOKEN_NAMES)
  const inherited = new Set(INHERITED_TOKEN_NAMES)
  const colorNames = names.filter((name) => !auxiliary.has(name))
  const inventoryNames = inventory.tokens
    .filter((token) => ['static', 'alias', 'specific', 'shiki'].includes(token.category))
    .map((token) => token.name)
    .sort()
  const explicitNames = inventoryNames.filter((name) => !inherited.has(name))
  assert.equal(inventory.counts.total, EXPECTED_TOKEN_COUNT)
  assert.equal(inventoryNames.length, EXPECTED_TOKEN_COUNT)
  assert.equal(inherited.size, EXPECTED_INHERITED_COUNT)
  assert.equal(auxiliary.size, 6)
  assert.equal(colorNames.length, EXPECTED_EXPLICIT_COUNT)
  assert.deepEqual(colorNames, explicitNames)
  assert.equal(names.length, colorNames.length + auxiliary.size)
  assert.deepEqual([...TOKEN_COVERAGE.covered].sort(), names)
  assert.ok(TOKEN_COVERAGE.uncovered.length > 0)

  // The override layer must not touch non-color surfaces.
  for (const name of colorNames) {
    assert.doesNotMatch(name, /^--dsw-(focus-ring|font-|radius-|shadow-|menu-backdrop-filter|corner-shape|elevation-)/)
  }

  // Every scheme/strength combination yields the same token names, with the
  // scheme's own palette applied.
  const variants = [
    ['hard', 'soft'],
    ['medium', 'medium'],
    ['soft', 'hard'],
  ]
  for (const [light, dark] of variants) {
    const variantTokens = tokensFor({ light, dark })
    assert.deepEqual(Object.keys(variantTokens).sort(), names)
    assert.notEqual(variantTokens['--dsw-alias-bg-base'].light, tokens['--dsw-alias-bg-base'].dark)
  }
})

test('token values follow the design decisions', async () => {
  const { tokensFor } = await import('../src/tokens.js')
  const { DEFAULT_STATE } = await import('../src/palette.js')
  const tokens = tokensFor(DEFAULT_STATE)
  const layer = (name) => tokens[name]
  assert.deepEqual(layer('--dsw-alias-bg-base'), { light: '#FFFBEF', dark: '#333C43' })
  // Sidebar is one ramp step off bg-base so the DSH column edge stays visible.
  assert.equal(layer('--dsw-specific-sidebar-fill').light, '#f9f6e6')
  assert.equal(layer('--dsw-specific-sidebar-fill').dark, '#39444a')
  assert.equal(layer('--dsw-alias-label-primary').light, '#5C6A72')
  assert.equal(layer('--dsw-alias-label-primary').dark, '#D3C6AA')
  // 2026-11-25: the session / schedule hover card is an elevated `bg2` card in
  // both schemes instead of DSH's inverted slate (light) / sub-canvas slab (dark).
  assert.deepEqual(layer('--dsw-alias-hovercard-bg'), { light: '#fcf8eb', dark: '#434F55' })
  assert.equal(layer('--dsw-alias-hovercard-label-primary').light, '#5C6A72')
  assert.equal(layer('--dsw-alias-hovercard-label-primary').dark, '#d3c6aa')
  // 2026-11-25: the floating notice follows the same review — a light paper card in
  // the light schemes (DSH ships a dark slab in both), with the palette text green
  // as the action ink instead of DSH's DeepSeek blue.
  assert.deepEqual(layer('--dsw-alias-toast-bg'), { light: '#fcf8eb', dark: '#293136' })
  assert.deepEqual(layer('--dsw-alias-toast-label'), { light: '#5C6A72', dark: '#D3C6AA' })
  assert.deepEqual(layer('--dsw-alias-toast-action'), { light: '#8DA101', dark: '#A7C080' })
  // 2026-10-24 accent trial: the UI accent tokens use the official palette
  // accents (fg.blue for text, the interaction accent for filled surfaces), not
  // Enchanted's muted header-* pair. 2026-11-08: the interaction accent is the
  // upstream `statusline1` (dark #A7C080, light #93B259).
  assert.equal(layer('--dsw-alias-brand-primary').light, '#93B259')
  assert.equal(layer('--dsw-alias-brand-primary').dark, '#A7C080')
  assert.equal(layer('--dsw-alias-link').light, '#3A94C5')
  assert.equal(layer('--dsw-alias-link').dark, '#7FBBB3')
  // 2026-11-07: the DSH roles that paint the primary action (send button, active
  // workspace row, hero preview pill) follow the same accent green; blue stays on
  // the text / info roles above.
  assert.equal(layer('--dsw-alias-button-info-fill').dark, '#A7C080')
  assert.equal(layer('--dsw-alias-state-business-primary').light, '#93B259')
  assert.equal(layer('--dsw-alias-label-primary-bluish').dark, '#A7C080')
  assert.match(layer('--dsw-alias-bg-document-selection').light, /transparent/)
  assert.match(layer('--dsw-alias-bg-document-selection').light, /40%/)
  // The code block and the shiki canvas share the same design role (bg_dim);
  // the light scheme lightens it toward bg0 to keep primary text at 4.5:1.
  assert.equal(layer('--shiki-background').light, layer('--dsw-alias-markdown-code-block').light)
  assert.equal(layer('--shiki-background').dark, layer('--dsw-alias-markdown-code-block').dark)
  assert.equal(layer('--shiki-foreground').light, '#5C6A72')
  assert.equal(layer('--shiki-foreground').dark, '#D3C6AA')
  for (const shikiToken of ['--shiki-token-constant', '--shiki-token-string', '--shiki-token-comment', '--shiki-token-keyword', '--shiki-token-parameter', '--shiki-token-function', '--shiki-token-string-expression', '--shiki-token-punctuation', '--shiki-token-link']) {
    assert.ok(layer(shikiToken), `missing ${shikiToken}`)
  }
})

test('contrast gate script passes for all six palettes', () => {
  // --check: the committed report must match a fresh run (no silent rewrite).
  runNode(['scripts/check-contrast.mjs', '--check'])
  assert.ok(existsSync(join(ROOT, 'docs/reference/contrast.md')))
})

test('READMEs document the implemented state in both languages', () => {
  // 2026-11-15: four real window shots — chat typography and table/question
  // demos for the default Dark Soft / Light Hard pairing, in README order.
  const previews = [
    '.github/assets/everforest-dark-soft.png',
    '.github/assets/everforest-light-hard.png',
    '.github/assets/everforest-dark-soft-conversation.png',
    '.github/assets/everforest-light-hard-conversation.png',
  ]
  const icon = '.github/assets/everforest-icon.png'

  for (const file of ['README.md', 'README.en.md']) {
    const readme = read(file)
    assert.match(readme, /dsh-everforest/)
    assert.doesNotMatch(readme, /插件代码尚未落地/)
    assert.match(readme, /Settings → Everforest/)

    // Each language carries the four real preview screenshots (the plugin's
    // default Dark Soft / Light Hard pair, chat typography plus table/question
    // demos) and the header icon; every referenced image must exist in the
    // repository (the URLs are absolute for the npm page).
    const referenced = [...readme.matchAll(/raw\.githubusercontent\.com\/FormalistBlue\/dsh-everforest\/[^/]+\/(\.github\/assets\/[^)\s]+\.png)/g)]
    assert.deepEqual([...new Set(referenced.map(([, path]) => path))].sort(), [...previews, icon].sort())
    for (const path of [...previews, icon]) assert.ok(existsSync(join(ROOT, path)), `missing image in ${file}: ${path}`)
  }

  // The market reads the repository-root screenshots.json (1-8 entries); it must
  // list the same four committed previews, in the order the README shows them.
  assert.deepEqual(JSON.parse(read('screenshots.json')), previews)

  // The default README is Chinese and links to the English one; the English
  // README links back.
  assert.match(read('README.md'), /README\.en\.md/)
  assert.match(read('README.en.md'), /README\.md/)
})

/**
 * Mount the real bundle against the fake harness and return the pieces the
 * palette tests need.
 * @returns {{ harness: object, recorded: object, store: object, htmlAttributes: Map }}
 */
function mountPaletteHarness() {
  const { module, htmlAttributes } = loadBundle()
  const harness = createHarness()
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  const { recorded } = harness
  const store = recorded.slotRegistrations[0].options.inject().store
  return { harness, recorded, store, htmlAttributes }
}

test('same-scheme strength changes repaint instantly, without a transition window', async () => {
  const { harness, recorded, store, htmlAttributes } = mountPaletteHarness()
  try {
    // The colour fade is gone, so only the notify listener is left and nothing
    // is prepended ahead of ThemePresenter.
    assert.equal(recorded.themeListenerOptions.length, 1, 'unexpected theme/change listener count')
    assert.equal(recorded.themeListenerOptions[0].prepend, undefined)
    assert.equal(htmlAttributes.has('data-everforest-transition'), false)

    const layersBefore = recorded.tokenLayers.length
    store.select('dark', 'medium') // same scheme: strength-only change
    // One immediate re-stack, and no deferred "settled" re-apply 250 ms later.
    assert.equal(recorded.tokenLayers.length, layersBefore + 1, 'the strength change did not re-stack exactly once')
    assert.equal(htmlAttributes.has('data-everforest-transition'), false)
    await new Promise((resolve) => setTimeout(resolve, 250))
    assert.equal(
      recorded.tokenLayers.length,
      layersBefore + 1,
      'a deferred transition re-apply is still running for a strength change',
    )

    // Color mode is a pure attribute + selector layer with no switch: it stays
    // an always-on anchor and never rebuilds the token sheet.
    const layersBeforeMode = recorded.tokenLayers.length
    assert.equal(htmlAttributes.get('data-everforest-color-mode'), 'on')
    store.select('dark', 'hard')
    assert.equal(htmlAttributes.get('data-everforest-color-mode'), 'on')
    assert.equal(recorded.tokenLayers.length, layersBeforeMode + 1, 'a strength change must re-stack once')
    assert.equal(htmlAttributes.has('data-everforest-transition'), false)
  } finally {
    harness.disposeAll()
  }
})

test('a scheme switch through the theme service stays instant when View Transitions are unavailable', async () => {
  const { module } = loadBundle()
  const harness = createHarness()
  const original = harness.ctx.theme.setTheme
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  const wrapper = harness.ctx.theme.setTheme
  try {
    // The service instance is wrapped so DSH's own Appearance row reaches the
    // reveal; the fake document has no `startViewTransition`, so the wrapper
    // falls back to a synchronous switch.
    assert.notEqual(wrapper, original, 'the theme service was not wrapped for the Appearance row')
    wrapper.call(harness.ctx.theme, 'light')
    assert.deepEqual(harness.recorded.setThemeCalls, ['light'])
  } finally {
    harness.disposeAll()
  }
  assert.equal(harness.ctx.theme.setTheme, original, 'the theme service wrapper was not restored on unload')
})

test('an OS scheme flip while following the system reveals through the spotlight', async () => {
  const media = { matches: true }
  const harness = createHarness({ media })
  const loaded = loadBundle({
    viewTransition: true,
    // DSH's ThemeRuntime resolves `system` through this same media query, and
    // the reveal gate reads it too; `prefers-reduced-motion` stays off.
    matchMedia: (query) => ({
      matches: query === '(prefers-color-scheme: dark)' ? media.matches : false,
    }),
  })
  const theme = harness.ctx.theme
  const original = theme.publish
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    loaded.module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  assert.notEqual(theme.publish, original, 'the theme service publish was not wrapped for OS flips')
  try {
    // The OS flips to light while the preference is `system`. ThemeRuntime's own
    // media listener calls publish(), and the wrapper has to start the View
    // Transition around that publish: the old frame is gone after it runs.
    media.matches = false
    theme.publish()
    assert.equal(loaded.transitions.length, 1, 'no View Transition was started for the OS flip')
    assert.equal(
      theme.getTheme().active.colorScheme,
      'dark',
      'the palette changed before the old frame could be snapshotted',
    )
    loaded.transitions[0].callback()
    assert.equal(theme.getTheme().active.colorScheme, 'light', 'the OS flip never reached the palette')

    // An OS flip has no click position: the reveal grows from the viewport
    // centre even though the pointer may have been recorded minutes ago.
    loaded.transitions[0].resolveReady()
    await flush()
    assert.equal(loaded.animations.length, 1)
    const [animation] = loaded.animations
    assert.match(String(animation.keyframes.clipPath[0]), /^circle\(0px at 640px 400px\)$/)
    assert.equal(animation.options.pseudoElement, '::view-transition-new(root)')
    loaded.transitions[0].resolveFinished()
    await flush()
  } finally {
    harness.disposeAll()
  }
  assert.equal(theme.publish, original, 'the publish wrapper was not restored on unload')
})

test('the OS-flip wrapper leaves every other theme publish on the instant path', async () => {
  const media = { matches: true }
  const harness = createHarness({ media })
  const loaded = loadBundle({
    viewTransition: true,
    matchMedia: (query) => ({
      matches: query === '(prefers-color-scheme: dark)' ? media.matches : false,
    }),
  })
  const theme = harness.ctx.theme
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    loaded.module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  try {
    // A publish that resolves the same scheme (strength / font change) is not an
    // OS flip: no transition.
    theme.publish()
    assert.equal(loaded.transitions.length, 0, 'a same-scheme publish started a transition')

    // A Host broadcast that changes the preference (dark -> system) reports a
    // different resolved scheme too, but its old preference was fixed: documented
    // instant path, no transition.
    theme.setTheme('dark')
    assert.deepEqual(harness.recorded.setThemeCalls, ['dark'])
    media.matches = false
    theme.preference = 'system' // adopt() by ThemeRuntime, not a setTheme call
    theme.publish()
    assert.equal(theme.getTheme().active.colorScheme, 'light')
    assert.equal(loaded.transitions.length, 0, 'a preference broadcast was treated as an OS flip')

    // The setTheme path still runs exactly one reveal: the publish it triggers
    // runs inside the transition callback and is let through by the running
    // guard instead of being wrapped a second time.
    media.matches = true
    theme.setTheme('dark')
    assert.equal(loaded.transitions.length, 1, 'the Appearance-row path did not reveal exactly once')
    assert.equal(theme.getTheme().active.colorScheme, 'light', 'the setTheme change ran before the old snapshot')
    loaded.transitions[0].callback()
    assert.equal(theme.getTheme().active.colorScheme, 'dark')
    loaded.transitions[0].resolveFinished()
    await flush()
  } finally {
    harness.disposeAll()
  }
})

test('plugin unload removes data-everforest-* attributes from documentElement', () => {
  const loaded = loadBundle()
  const harness = createHarness()
  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    loaded.module.apply(harness.ctx)
  } finally {
    globalThis.require = originalRequire
  }
  assert.equal(loaded.htmlAttributes.get('data-everforest-color-mode'), 'on')
  assert.equal(loaded.htmlAttributes.get('data-everforest-light'), 'hard')
  assert.equal(loaded.htmlAttributes.get('data-everforest-dark'), 'soft')

  harness.disposeAll()
  assert.equal(loaded.htmlAttributes.has('data-everforest-color-mode'), false)
  assert.equal(loaded.htmlAttributes.has('data-everforest-light'), false)
  assert.equal(loaded.htmlAttributes.has('data-everforest-dark'), false)
})

test('live locale/change updates sidebar triage bar and workspace status labels immediately', () => {
  const dom = createFakeDom()
  const { document, window } = dom
  document.documentElement.lang = 'zh-CN'
  const scrollport = document.createElement('div')
  scrollport.setAttribute('data-sidebar-scrollport', '')
  document.body.appendChild(scrollport)
  const root = document.createElement('div')
  scrollport.appendChild(root)
  const header = document.createElement('div')
  header.setAttribute('data-sidebar-workspace-header', '')
  root.appendChild(header)
  const listArea = document.createElement('div')
  listArea.setAttribute('data-sidebar-list-area', '')
  root.appendChild(listArea)
  const wsRow = dom.appendWorkspaceRow(listArea, { workspaceId: 'root', expanded: false })

  const storage = createMemoryStorage({
    'dsh.workspace.view.v5': JSON.stringify({ groupBy: 'workspace-tree' }),
  })
  window.localStorage = storage
  let definition = null
  window.__ModuleLoader__ = { load: (value) => { definition = value } }
  const bundleSource = read('client.js')
  vm.runInNewContext(bundleSource, { window, document, localStorage: storage, setTimeout, clearTimeout }, { filename: 'client.js' })
  const module = definition.factory(() => mockReact)

  const harness = createHarness()
  const { ctx, recorded } = harness
  ctx.workspaces = {
    list: {
      getSnapshot: () => ({
        items: [{ workspaceId: 'root', path: '/work/repo', title: 'repo', sessionIds: ['s1'] }],
        archivedSessionIds: [],
        deletingSessionIds: [],
      }),
      subscribe: () => () => {},
    },
  }
  ctx.sessions = {
    list: {
      getSnapshot: () => ({
        ids: ['s1'],
        byId: { s1: { origin: 'main', blank: false, title: 'Fix' } },
      }),
      subscribe: () => () => {},
    },
  }
  ctx.uiSession = {
    sessionStatus: {
      getSnapshot: () => new Map([['s1', { pendingInteraction: { kind: 'approval' } }]]),
      subscribe: () => () => {},
    },
  }
  ctx['uiSession:sessionStatus'] = true
  const baseGet = ctx.get
  ctx.get = (name) => {
    if (name === 'workspaces') return ctx.workspaces
    if (name === 'sessions') return ctx.sessions
    if (name === 'uiSession') return ctx.uiSession
    return baseGet(name)
  }

  const originalRequire = globalThis.require
  globalThis.require = () => mockReact
  try {
    module.apply(ctx)
  } finally {
    globalThis.require = originalRequire
  }

  const bar = root.children.find((child) => child.getAttribute('data-everforest-triage') !== null)
  assert.ok(bar, 'triage bar mounted')
  assert.equal(bar.getAttribute('aria-label'), '会话状态跳转')
  assert.equal(wsRow.querySelector('[data-everforest-workspace-metrics]').getAttribute('aria-label'), '待确认 1')

  // Emit `locale/change` BEFORE `<html lang>` updates (mirroring DSH's LocaleRuntime.publish order).
  for (const listener of [...recorded.localeListeners]) listener({ active: 'ja', locales: [], revision: 1 })
  assert.equal(bar.getAttribute('aria-label'), 'セッション状態ジャンプ')
  assert.equal(wsRow.querySelector('[data-everforest-workspace-metrics]').getAttribute('aria-label'), '確認待ち 1')

  for (const listener of [...recorded.localeListeners]) listener({ active: 'fr', locales: [], revision: 2 })
  assert.equal(bar.getAttribute('aria-label'), 'Accès rapide par état')
  assert.equal(wsRow.querySelector('[data-everforest-workspace-metrics]').getAttribute('aria-label'), 'En attente 1')

  harness.disposeAll()
  assert.equal(recorded.localeListeners.length, 0)
})

