/**
 * Unit tests for the Everforest Settings page (`src/settings-page.js`) plus the
 * locale dictionaries it renders through.
 *
 * The page is a pure `createElement` component: the client entry injects React
 * and the palette module, so here a tiny mock React (no renderer, no DOM) calls
 * the component directly and the returned element tree is inspected. The tests
 * pin the finalized Theme & appearance module and Variant 2A feature cards
 * (one standalone card per feature, controls above an inset preview).
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import * as palette from '../src/palette.js'
import { EN, LOCALES, NS, SUPPORTED_LOCALES, ZH, normalizeLocaleId, resolveDocumentLocale } from '../src/locale.js'
import {
  SETTINGS_STYLES,
  computeSelectionRanges,
  computeVerticalCaretMetrics,
  createSettingsComponent,
  observeCursorPreview,
  observeThemeRepaint,
} from '../src/settings-page.js'
import { workspaceTreeRoles } from '../src/workspace-tree.js'
import { sessionTriageRoles } from '../src/session-triage.js'
import { tableToolsRoles } from '../src/table-tools.js'
import { cursorAnimationRoles } from '../src/cursor-animation.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const read = (relative) => readFileSync(join(ROOT, relative), 'utf8')

/** Minimal React.createElement stand-in: builds a plain tree of nodes. */
function createElement(type, props, ...children) {
  const merged = { ...(props && typeof props === 'object' ? props : {}) }
  if (children.length === 1) merged.children = children[0]
  else if (children.length > 1) merged.children = children
  return { type, props: merged }
}

/**
 * Mock React namespace.
 * @param {{ withUseSyncExternalStore?: boolean }} [options] - omit
 *   useSyncExternalStore to exercise the useState + useEffect fallback.
 */
function createMockReact(options = {}) {
  const withUseSyncExternalStore = options.withUseSyncExternalStore !== false
  const React = {
    createElement,
    useRef(initial) {
      return { current: initial }
    },
    useState(initial) {
      return [typeof initial === 'function' ? initial() : initial, () => {}]
    },
    useEffect(effect) {
      if (typeof effect === 'function') effect()
    },
  }
  if (withUseSyncExternalStore) {
    React.useSyncExternalStore = (subscribe, getSnapshot) => getSnapshot()
  }
  return React
}

/** Stateful mock React for exercising hook-driven interactions in plain Node. */
function createStatefulReact() {
  const hooks = []
  const cleanups = []
  let cursor = 0
  let currentComponent = null
  let currentProps = null
  let root = null
  const React = {
    createElement,
    useRef(initial) {
      const index = cursor
      cursor += 1
      if (!(index in hooks)) hooks[index] = { current: initial }
      return hooks[index]
    },
    useState(initial) {
      const index = cursor
      cursor += 1
      if (!(index in hooks)) hooks[index] = typeof initial === 'function' ? initial() : initial
      return [hooks[index], (next) => {
        hooks[index] = typeof next === 'function' ? next(hooks[index]) : next
        if (currentComponent) {
          cursor = 0
          root = currentComponent(currentProps)
        }
      }]
    },
    useEffect(effect) {
      if (typeof effect === 'function') {
        const cleanup = effect()
        if (typeof cleanup === 'function') cleanups.push(cleanup)
      }
    },
    useSyncExternalStore(subscribe, getSnapshot) {
      return getSnapshot()
    },
  }
  return {
    React,
    mount(Component, props) {
      currentComponent = Component
      currentProps = props
      cursor = 0
      root = Component(props)
      return root
    },
    unmount() {
      while (cleanups.length > 0) cleanups.pop()()
      currentComponent = null
    },
    getTree() {
      return root
    },
  }
}

/** Observable store double with the same contract as the client entry's store. */
function createMockStore(options = {}) {
  const listeners = new Set()
  const calls = { select: [], reset: 0, preference: [], feature: [] }
  let snapshot = {
    state: {
      light: options.light ?? 'hard',
      dark: options.dark ?? 'soft',
      workspaceStatusTray: options.workspaceStatusTray ?? true,
      workspaceTreeGuides: options.workspaceTreeGuides ?? true,
      statusTriage: options.statusTriage ?? true,
      tableTools: options.tableTools ?? true,
      cursorAnimation: options.cursorAnimation ?? true,
    },
    theme: {
      preference: options.preference ?? 'system',
      active: { colorScheme: options.colorScheme ?? 'light' },
    },
  }
  function notify() {
    for (const listener of [...listeners]) listener()
  }
  return {
    calls,
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    select(scheme, strength) {
      calls.select.push([scheme, strength])
      snapshot = { state: { ...snapshot.state, [scheme]: strength }, theme: snapshot.theme }
      notify()
    },
    reset() {
      calls.reset += 1
      snapshot = {
        state: {
          light: 'hard',
          dark: 'soft',
          workspaceStatusTray: true,
          workspaceTreeGuides: true,
          statusTriage: true,
          tableTools: true,
          cursorAnimation: true,
        },
        theme: snapshot.theme,
      }
      notify()
    },
    setFeature(key, enabled) {
      calls.feature.push([key, enabled])
      snapshot = { state: { ...snapshot.state, [key]: enabled }, theme: snapshot.theme }
      notify()
    },
    setPreference(preference) {
      calls.preference.push(preference)
      const colorScheme = preference === 'system'
        ? snapshot.theme.active.colorScheme
        : preference
      snapshot = { state: snapshot.state, theme: { preference, active: { colorScheme } } }
      notify()
    },
  }
}

/** English translator from the real dictionary, with placeholder expansion. */
function translateEN(key, params) {
  const text = EN[key] ?? key
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (match, name) => (
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
  ))
}

/** Simplified Chinese translator from the real dictionary. */
function translateZH(key, params) {
  const text = ZH[key] ?? key
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (match, name) => (
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
  ))
}

/** Render the page once and return the element tree. */
function renderPage(options = {}) {
  const React = options.React ?? createMockReact()
  const Component = createSettingsComponent({
    React,
    h: React.createElement,
    palette: options.palette ?? palette,
  })
  const store = options.store === undefined ? createMockStore() : options.store
  const tree = Component({
    t: options.t ?? translateEN,
    store,
    close: () => {},
    ...options.props,
  })
  return { tree, store, Component }
}

/** Depth-first walk over a mock element tree. */
function walk(node, visit) {
  if (node === null || node === undefined) return
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit)
    return
  }
  if (typeof node !== 'object') return
  visit(node)
  walk(node.props ? node.props.children : undefined, visit)
}

function findAll(tree, predicate) {
  const result = []
  walk(tree, (node) => {
    if (predicate(node)) result.push(node)
  })
  return result
}

function findOne(tree, predicate) {
  return findAll(tree, predicate)[0]
}

/** The visible text of a subtree (string children only). */
function textContent(node) {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textContent).join('')
  if (typeof node !== 'object') return ''
  return textContent(node.props ? node.props.children : undefined)
}

const isCard = (node) => Boolean(
  node
  && node.type === 'button'
  && node.props
  && typeof node.props['data-scheme'] === 'string'
  && typeof node.props['data-strength'] === 'string',
)
const isAppearanceOption = (node) => Boolean(
  node
  && node.type === 'button'
  && node.props
  && typeof node.props['data-preference'] === 'string',
)
const isSwitch = (node) => Boolean(node && node.props && node.props.role === 'switch')
const isFeatureCard = (node) => Boolean(
  node
  && node.type === 'article'
  && node.props
  && typeof node.props['data-feature-card'] === 'string',
)
const byClass = (name) => (node) => Boolean(
  node
  && node.props
  && typeof node.props.className === 'string'
  && node.props.className.split(/\s+/).includes(name),
)

test('createSettingsComponent validates its injected dependencies', () => {
  assert.throws(() => createSettingsComponent(), TypeError)
  assert.throws(() => createSettingsComponent({}), TypeError)
  assert.throws(() => createSettingsComponent({ React: {} }), TypeError)
  const Component = createSettingsComponent({ React: createMockReact() })
  assert.equal(typeof Component, 'function')
})

test('source module never imports React or a Harness client package', () => {
  const source = read('src/settings-page.js')
  assert.doesNotMatch(source, /from ['"]react(['"/])/)
  assert.doesNotMatch(source, /require\(['"]react['"]\)/)
  assert.doesNotMatch(source, /from ['"]@deepseek-ai\//)
  assert.doesNotMatch(source, /require\(['"]@deepseek-ai\//)
})

test('SETTINGS_STYLES uses only design tokens for interface colors', () => {
  assert.equal(typeof SETTINGS_STYLES, 'string')
  assert.ok(SETTINGS_STYLES.length > 2000, 'stylesheet looks too short')

  // No hard-coded colors: interface colors come from --dsw-* tokens; palette
  // and role colors are inline data (artwork) in the DOM.
  assert.doesNotMatch(SETTINGS_STYLES, /#[0-9a-f]{3,8}\b/i)
  assert.doesNotMatch(SETTINGS_STYLES, /\b(rgba?|hsla?)\s*\(/i)

  for (const marker of [
    '--dsw-alias-brand-primary',
    '--dsw-alias-settings-card-fill',
    '--dsw-alias-settings-card-stroke',
    '--dsw-alias-label-primary',
    '--dsw-alias-label-secondary',
    '--dsw-alias-label-tertiary',
    '--dsw-alias-border-l1',
    '--dsw-alias-border-l2',
    '--dsw-alias-border-l3',
    '--dsw-alias-border-l4',
    '--dsw-alias-bg-base',
    '--dsw-alias-bg-layer-2',
    '--dsw-alias-interactive-bg-hover',
    '--dsw-focus-ring-color',
    '--dsw-font-family',
  ]) {
    assert.ok(SETTINGS_STYLES.includes(marker), 'stylesheet does not use ' + marker)
  }

  for (const marker of [
    '.everforest-page',
    '.everforest-header',
    '.everforest-reset',
    '.everforest-theme-module',
    '.everforest-appearance-row',
    '.everforest-appearance-control',
    '.everforest-appearance-option',
    '.everforest-theme-body',
    '.everforest-theme-group',
    '.everforest-theme-cards',
    '.everforest-theme-card',
    '.everforest-mini-preview',
    '.everforest-check',
    '.everforest-radio',
    '.everforest-live-badge',
    '.everforest-default-badge',
    '.everforest-theme-footer',
    '.everforest-features',
    '.everforest-feature-card',
    '.everforest-feature-head',
    '.everforest-feature-preview',
    '.everforest-switch-control',
    '.everforest-switch-thumb',
    '.everforest-preview-rows',
    '.everforest-preview-row',
    '.everforest-preview-island',
    '.everforest-preview-triage',
    '.everforest-preview-off',
    '.everforest-preview-table',
    '.everforest-table-resizer',
  ]) {
    assert.ok(SETTINGS_STYLES.includes(marker), 'stylesheet is missing ' + marker)
  }

  // Retired controls must stay gone (0.4.x color mode, old swatch cards, removed cursor hint).
  for (const gone of [
    '.everforest-color-mode',
    '.everforest-color-mode-swatch',
    '.everforest-swatch',
    '.everforest-appearance-cubes',
    '.everforest-preview-cursor-hint',
  ]) {
    assert.equal(SETTINGS_STYLES.includes(gone), false, 'stylesheet still styles ' + gone)
  }
})

test('settings-page stylesheet does not reference Harness internals', () => {
  assert.doesNotMatch(SETTINGS_STYLES, /@deepseek-ai\//)
  assert.doesNotMatch(SETTINGS_STYLES, /styles\.insert/)
  // Class names stay namespaced.
  const classes = SETTINGS_STYLES.match(/\.[a-zA-Z][a-zA-Z0-9_-]*/g) ?? []
  const foreign = classes.filter((name) => !name.startsWith('.everforest-'))
  assert.deepEqual(foreign, [], 'unexpected class names: ' + foreign.join(', '))
})

test('every settings-page chrome border uses the shared hairline width', () => {
  const widthDeclarations = SETTINGS_STYLES.match(/--everforest-border-width:\s*[^;]+;/g) ?? []
  assert.deepEqual(
    widthDeclarations.map((value) => value.replace(/\s+/g, ' ').trim()),
    ['--everforest-border-width: .5px;'],
    'the page must declare exactly one border width',
  )
  const solidBorders = (SETTINGS_STYLES.match(/border(?:-(?:top|bottom|left|right))?:\s*[^;}]+/g) ?? [])
    .filter((declaration) => declaration.includes('solid'))
  assert.ok(solidBorders.length >= 8, 'expected the page borders, found ' + solidBorders.length)
  for (const declaration of solidBorders) {
    assert.ok(
      declaration.includes('var(--everforest-border-width)') || declaration.includes('1px solid var(--dsw-alias-border-l3)'),
      'border without the shared width: ' + declaration,
    )
  }
})

test('preview interaction and stable-height styles are present', () => {
  // The restore-defaults action sits beside the page title, not at the far right.
  assert.match(SETTINGS_STYLES, /\.everforest-header\s*\{[^}]*justify-content:\s*flex-start;/)
  // The workspace rows must keep the same height with and without the island tray.
  assert.match(SETTINGS_STYLES, /\.everforest-preview-row\s*\{[^}]*min-height:\s*33px;/)
  assert.match(SETTINGS_STYLES, /\.everforest-preview-row-end\s*\{[^}]*min-height:\s*20px;/)
  // Workspace status pills and triage preview tabs show the hand cursor; table header dividers show col-resize.
  assert.match(SETTINGS_STYLES, /\.everforest-preview-island\s*\{[^}]*cursor:\s*pointer;/)
  assert.match(SETTINGS_STYLES, /\.everforest-preview-triage-tab\s*\{[^}]*cursor:\s*pointer;/)
  assert.match(SETTINGS_STYLES, /\.everforest-table-resizer\s*\{[^}]*cursor:\s*col-resize;/)
})

test('theme module keeps the card grids out of a rounded overflow clip', () => {
  // The module used to clip with `overflow: hidden` so its footer background
  // followed the rounded corners. In Chromium 152 (Electron 44, DSH desktop)
  // that clip layer could stop painting both card grids after the window was
  // resized while they sat outside the scrollport, until an ancestor style
  // change forced a repaint. The footer now rounds its own bottom corners, so
  // no descendant is clipped by the module.
  const moduleBlock = SETTINGS_STYLES.match(/\.everforest-theme-module\s*\{([^}]*)\}/)
  assert.ok(moduleBlock, 'theme module rule missing')
  assert.doesNotMatch(moduleBlock[1], /overflow\s*:/, 'theme module must not clip its children')
  const footerBlock = SETTINGS_STYLES.match(/\.everforest-theme-footer\s*\{([^}]*)\}/)
  assert.ok(footerBlock, 'theme footer rule missing')
  assert.match(footerBlock[1], /border-end-start-radius:\s*13\.5px;/)
  assert.match(footerBlock[1], /border-end-end-radius:\s*13\.5px;/)
})

test('observeThemeRepaint nudges the module on resize and when the card grids re-enter view', () => {
  const classes = new Set()
  const module = {
    classList: {
      add(name) { classes.add(name) },
      remove(name) { classes.delete(name) },
      contains(name) { return classes.has(name) },
    },
  }
  const grids = [{}, {}]
  const root = {
    querySelector(selector) { return selector === '.everforest-theme-module' ? module : null },
    querySelectorAll(selector) { return selector === '.everforest-theme-cards' ? grids : [] },
  }
  const frames = []
  const resizeObservers = []
  const intersectionObservers = []
  const listeners = new Map()
  class FakeResizeObserver {
    constructor(callback) { this.callback = callback; this.observed = []; this.disconnected = false; resizeObservers.push(this) }
    observe(target) { this.observed.push(target) }
    disconnect() { this.disconnected = true }
  }
  class FakeIntersectionObserver {
    constructor(callback) { this.callback = callback; this.observed = []; this.disconnected = false; intersectionObservers.push(this) }
    observe(target) { this.observed.push(target) }
    disconnect() { this.disconnected = true }
  }
  const scope = {
    ResizeObserver: FakeResizeObserver,
    IntersectionObserver: FakeIntersectionObserver,
    requestAnimationFrame(callback) { frames.push(callback); return frames.length },
    cancelAnimationFrame(handle) { frames[handle - 1] = null },
    addEventListener(type, handler) { listeners.set(type, handler) },
    removeEventListener(type, handler) { if (listeners.get(type) === handler) listeners.delete(type) },
  }

  const dispose = observeThemeRepaint(root, scope)
  assert.equal(resizeObservers.length, 1, 'module resize must be observed')
  assert.deepEqual(resizeObservers[0].observed, [module])
  assert.equal(intersectionObservers.length, 1, 'card grids must be observed')
  assert.deepEqual(intersectionObservers[0].observed, grids)
  assert.equal(typeof listeners.get('resize'), 'function')

  // A module resize clips the module for exactly one painted frame.
  resizeObservers[0].callback([])
  assert.equal(classes.has('everforest-repaint'), true)
  assert.equal(frames.length, 1)
  resizeObservers[0].callback([])
  assert.equal(frames.length, 1, 'nudges during the pending frame coalesce')
  frames[0]()
  assert.equal(classes.has('everforest-repaint'), true, 'the clip must survive until the frame is painted')
  assert.equal(frames.length, 2)
  frames[1]()
  assert.equal(classes.has('everforest-repaint'), false)

  // Off-screen entries do nothing; scrolling a grid back into view nudges.
  intersectionObservers[0].callback([{ isIntersecting: false }])
  assert.equal(frames.length, 2)
  intersectionObservers[0].callback([{ isIntersecting: true }])
  assert.equal(frames.length, 3)
  assert.equal(classes.has('everforest-repaint'), true)
  // A window resize during the pending frame coalesces too.
  listeners.get('resize')()
  assert.equal(frames.length, 3)

  dispose()
  assert.equal(resizeObservers[0].disconnected, true)
  assert.equal(intersectionObservers[0].disconnected, true)
  assert.equal(listeners.has('resize'), false)
  assert.equal(classes.has('everforest-repaint'), false, 'disposing clears the pending clip')
  assert.equal(frames[2], null, 'disposing cancels the pending frame')
})

test('observeThemeRepaint is a no-op without a root, module or scope', () => {
  assert.equal(typeof observeThemeRepaint(null, undefined), 'function')
  assert.equal(typeof observeThemeRepaint(null, { requestAnimationFrame: () => 1 }), 'function')
  const bareModule = { classList: { add() {}, remove() {} } }
  const root = { querySelector: () => bareModule }
  const dispose = observeThemeRepaint(root, {})
  assert.equal(typeof dispose, 'function')
  dispose()
  assert.equal(typeof observeThemeRepaint(root, { requestAnimationFrame: () => 1 }), 'function')
})

test('the settings page root carries the ref used by the repaint observer', () => {
  const host = createMockReact()
  const Component = createSettingsComponent({ React: host, h: host.createElement, palette })
  const tree = Component({ t: (key) => key, store: createMockStore() })
  assert.equal(tree.type, 'div')
  assert.equal(tree.props.className, 'everforest-page')
  assert.ok(tree.props.ref && typeof tree.props.ref === 'object' && 'current' in tree.props.ref)
})

test('locale dictionaries are complete and mirrored across all 8 DSH languages', () => {
  assert.equal(NS, 'settings.everforest')
  assert.deepEqual([...SUPPORTED_LOCALES], ['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt'])
  assert.deepEqual(Object.keys(LOCALES).sort(), [...SUPPORTED_LOCALES].sort())
  const enKeys = Object.keys(EN).sort()

  const required = [
    'nav.title',
    'appearance.title',
    'appearance.label',
    'appearance.system',
    'appearance.dark',
    'appearance.light',
    'appearance.live',
    'appearance.default',
    'appearance.actual',
    'group.dark',
    'group.light',
    'strength.hard',
    'strength.medium',
    'strength.soft',
    'current.label',
    'current.summary',
    'current.system',
    'reset',
    'features.title',
    'features.label',
    'feature.workspaceStatusTray',
    'feature.workspaceStatusTray.desc',
    'feature.workspaceTreeGuides',
    'feature.workspaceTreeGuides.desc',
    'feature.statusTriage',
    'feature.statusTriage.desc',
    'feature.statusTriage.off',
    'feature.tableTools',
    'feature.tableTools.desc',
    'feature.cursorAnimation',
    'feature.cursorAnimation.desc',
    'status.warning',
    'status.ongoing',
    'status.unread',
    'status.failed',
    'preview.table.service',
    'preview.table.description',
    'preview.table.duration',
    'preview.table.status',
    'preview.table.auth',
    'preview.table.search',
    'preview.table.sync',
    'preview.table.ok',
    'preview.table.syncing',
    'preview.table.resize',
    'preview.cursor.line1',
    'preview.cursor.line2',
    'preview.cursor.line3',
    'aria.card',
    'aria.group',
  ]
  assert.equal(enKeys.length, required.length)
  for (const key of required) {
    assert.ok(enKeys.includes(key), 'EN is missing key ' + key)
  }

  // Every shipped dictionary must mirror the English key set and placeholders,
  // contain non-empty strings, and carry no invisible characters.
  const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join(',')
  for (const id of SUPPORTED_LOCALES) {
    const dictionary = LOCALES[id]
    assert.deepEqual(Object.keys(dictionary).sort(), enKeys, id + ' keys differ from EN')
    for (const key of enKeys) {
      const value = dictionary[key]
      assert.equal(typeof value, 'string', `${id}.${key} must be a string`)
      assert.ok(value.trim().length > 0, `${id}.${key} must not be empty`)
      assert.doesNotMatch(value, /[\u200b\ufeff]/, `${id}.${key} contains invisible locale characters`)
      assert.equal(placeholders(value), placeholders(EN[key]), `placeholders differ for ${id}.${key}`)
    }
    if (id !== 'en') {
      assert.notEqual(dictionary['appearance.title'], EN['appearance.title'], `${id} appearance.title looks untranslated`)
      assert.notEqual(dictionary['reset'], EN['reset'], `${id} reset looks untranslated`)
    }
  }

  assert.match(ZH['appearance.title'], /主题与外观/)
  assert.match(ZH['appearance.actual'], /实际界面/)
  assert.match(ZH['current.summary'], /当前配对/)
  assert.match(ZH['reset'], /恢复默认/)
  assert.match(ZH['feature.workspaceStatusTray.desc'], /工作区右侧/)
  assert.match(ZH['feature.workspaceTreeGuides.desc'], /层级竖线/)
  assert.match(ZH['feature.statusTriage.off'], /不显示跳转条/)
  assert.match(ZH['feature.tableTools.desc'], /边框列线、表头色带、斑马纹、列宽拖拽与滚动条优化/)
  assert.match(ZH['feature.cursorAnimation.desc'], /平滑弹性拖尾光标动画/)
  assert.match(EN['appearance.title'], /Theme & appearance/)
  assert.equal(LOCALES.ja['appearance.title'], 'テーマと外観')
  assert.equal(LOCALES.es['appearance.title'], 'Tema y apariencia')
  assert.equal(LOCALES.fr['appearance.title'], 'Thème et apparence')
  assert.equal(LOCALES.de['appearance.title'], 'Thema und Aussehen')
  assert.equal(LOCALES.ru['appearance.title'], 'Тема и внешний вид')
  assert.equal(LOCALES.pt['appearance.title'], 'Tema e aparência')

  // Removed UI copy must stay removed from every locale.
  for (const removed of [
    'intro',
    'current.active',
    'features.enabled',
    'appearance.systemActive',
    'appearance.fixed',
    'colorMode.title',
    'colorMode.desc',
    'colorMode.on',
    'colorMode.off',
    'colorMode.switch',
    'colorMode.experimental',
    'hint.scheme',
    'hint.storage',
    'preview.cursor.hint',
  ]) {
    for (const id of SUPPORTED_LOCALES) {
      assert.equal(LOCALES[id][removed], undefined, `${id} still has removed key ${removed}`)
    }
  }
})

test('normalizeLocaleId and resolveDocumentLocale map BCP 47 tags and fall back to English', () => {
  assert.equal(normalizeLocaleId('zh-CN'), 'zh')
  assert.equal(normalizeLocaleId('zh_Hans'), 'zh')
  assert.equal(normalizeLocaleId('en-US'), 'en')
  assert.equal(normalizeLocaleId('ja-JP'), 'ja')
  assert.equal(normalizeLocaleId('es-419'), 'es')
  assert.equal(normalizeLocaleId('fr-CA'), 'fr')
  assert.equal(normalizeLocaleId('DE'), 'de')
  assert.equal(normalizeLocaleId('ru-RU'), 'ru')
  assert.equal(normalizeLocaleId('pt-BR'), 'pt')
  assert.equal(normalizeLocaleId('pt-PT'), 'pt')
  assert.equal(normalizeLocaleId('ko-KR'), 'en')
  assert.equal(normalizeLocaleId(''), 'en')
  assert.equal(normalizeLocaleId(null), 'en')

  assert.equal(resolveDocumentLocale({ documentElement: { getAttribute: () => 'ja' } }), 'ja')
  assert.equal(resolveDocumentLocale({ documentElement: { getAttribute: () => null, lang: 'pt-BR' } }), 'pt')
  assert.equal(resolveDocumentLocale({ documentElement: { getAttribute: () => 'it-IT' } }), 'en')
})

test('locale JSON metadata exists for all 8 DSH languages', () => {
  const en = JSON.parse(read('locale/en.json'))
  for (const id of SUPPORTED_LOCALES) {
    const raw = read(`locale/${id}.json`)
    assert.doesNotMatch(raw, /[\u200b\ufeff]/, `${id}.json contains invisible locale characters`)
    const metadata = JSON.parse(raw)
    assert.deepEqual(Object.keys(metadata), Object.keys(en), `${id}.json top-level keys`)
    assert.equal(metadata.meta.title, 'Everforest', `${id} meta.title`)
    assert.equal(typeof metadata.meta.description, 'string', `${id} meta.description`)
    assert.ok(metadata.meta.description.length > 30, `${id} meta.description is too short`)
    assert.match(metadata.meta.description, /Everforest/, `${id} meta.description mentions Everforest`)
    assert.match(metadata.meta.description, /[.!?。]$/, `${id} meta.description ends with sentence punctuation`)
    if (id !== 'en') {
      assert.notEqual(metadata.meta.description, en.meta.description, `${id} meta.description looks untranslated`)
    }
  }
})

test('page renders the finalized theme module, then the 2A features section', () => {
  const { tree } = renderPage()
  const cards = findAll(tree, isCard)
  assert.equal(cards.length, 6)
  assert.deepEqual(
    cards.map((card) => [card.props['data-scheme'], card.props['data-strength']]),
    [
      ['dark', 'hard'],
      ['dark', 'medium'],
      ['dark', 'soft'],
      ['light', 'hard'],
      ['light', 'medium'],
      ['light', 'soft'],
    ],
  )

  const sections = findAll(tree, (node) => node.type === 'section')
  assert.equal(sections.length, 2)
  assert.ok(byClass('everforest-theme-module')(sections[0]))
  assert.ok(byClass('everforest-features')(sections[1]))
  assert.equal(sections[0].props['aria-label'], 'Theme & appearance')
  assert.ok(sections[1].props['aria-labelledby'])

  // Appearance row lives at the top of the module and the footer at its end.
  const themeModule = sections[0]
  const themeChildren = themeModule.props.children
  assert.equal(themeChildren.length, 3)
  assert.ok(byClass('everforest-appearance-row')(themeChildren[0]))
  assert.ok(byClass('everforest-theme-body')(themeChildren[1]))
  assert.ok(byClass('everforest-theme-footer')(themeChildren[2]))

  const groups = findAll(tree, byClass('everforest-theme-group'))
  assert.equal(groups.length, 2)
  assert.deepEqual(groups.map((group) => textContent(findOne(group, byClass('everforest-theme-group-title')))), ['Dark', 'Light'])
  assert.equal(findAll(tree, byClass('everforest-live-badge')).length, 1)

  const footer = findOne(tree, byClass('everforest-theme-footer'))
  assert.equal(footer.props.role, 'group')
  assert.equal(footer.props['aria-label'], 'Current pairing')
  assert.equal(
    textContent(findOne(footer, byClass('everforest-theme-footer-text'))),
    'Current pairing: Dark Soft · Light Hard',
  )
  assert.equal(findAll(footer, byClass('everforest-theme-footer-dot')).length, 7)

  // Header carries the title and the restore-defaults action, not the footer.
  const header = findOne(tree, byClass('everforest-header'))
  assert.ok(header)
  assert.ok(findOne(header, byClass('everforest-title')))
  assert.ok(findOne(header, byClass('everforest-reset')))
  assert.equal(findOne(footer, byClass('everforest-reset')), undefined)

  // Feature cards: one standalone card per feature, controls above preview.
  assert.equal(textContent(findOne(sections[1], byClass('everforest-features-title'))), 'Features')
  assert.equal(findOne(sections[1], byClass('everforest-features-count')), undefined)
  assert.equal(textContent(findOne(sections[1], byClass('everforest-features-head'))), 'Features')
  const featureCards = findAll(tree, isFeatureCard)
  assert.equal(featureCards.length, 5)
  assert.deepEqual(
    featureCards.map((card) => card.props['data-feature-card']),
    ['workspaceStatusTray', 'workspaceTreeGuides', 'statusTriage', 'tableTools', 'cursorAnimation'],
  )
  for (const card of featureCards) {
    const children = card.props.children
    assert.equal(children.length, 2, '2A card must be header + preview only')
    assert.ok(byClass('everforest-feature-head')(children[0]))
    assert.ok(byClass('everforest-feature-preview')(children[1]))
    assert.equal(children[1].props['aria-hidden'], 'true')
    assert.ok(findOne(children[0], byClass('everforest-feature-title')))
    assert.ok(findOne(children[0], byClass('everforest-feature-desc')))
    assert.ok(findOne(children[0], isSwitch))
  }

  // aria-labelledby targets exist and aria-label only lands on naming roles.
  const ids = new Set()
  const refs = []
  walk(tree, (node) => {
    if (!node.props) return
    if (typeof node.props.id === 'string') ids.add(node.props.id)
    if (typeof node.props['aria-labelledby'] === 'string') refs.push(node.props['aria-labelledby'])
  })
  for (const ref of refs) assert.ok(ids.has(ref), 'dangling aria-labelledby: ' + ref)
  const labelled = findAll(tree, (node) => node.props && typeof node.props['aria-label'] === 'string')
  assert.ok(labelled.length > 0)
  for (const node of labelled) {
    const role = node.props.role ?? (node.type === 'button' ? 'button' : node.type === 'section' ? 'region' : undefined)
    assert.ok(role, node.type + '.' + (node.props.className ?? '') + ': aria-label without a naming role')
  }

  const order = []
  walk(tree, (node) => order.push(node))
  assert.ok(order.indexOf(header) < order.indexOf(themeModule))
  assert.ok(order.indexOf(themeModule) < order.indexOf(sections[1]))
})

test('default pairing selects dark soft and light hard, with default and live badges', () => {
  const { tree } = renderPage()
  const cards = findAll(tree, isCard)
  const pressed = cards
    .filter((card) => card.props['aria-pressed'] === 'true')
    .map((card) => card.props['data-scheme'] + '-' + card.props['data-strength'])
  assert.deepEqual(pressed, ['dark-soft', 'light-hard'])
  for (const card of cards) {
    assert.equal(card.props.type, 'button')
    const selected = card.props['aria-pressed'] === 'true'
    assert.equal(selected, card.props.className.includes('everforest-selected'))
    if (selected) {
      const check = findOne(card, byClass('everforest-check'))
      assert.ok(check, 'selected card needs a visible mark')
      assert.equal(check.props['aria-hidden'], 'true')
      assert.equal(findOne(card, byClass('everforest-radio')), undefined)
    } else {
      assert.ok(findOne(card, byClass('everforest-radio')))
    }
  }
  // The default mock's active scheme is light, so only light cards are live.
  assert.deepEqual(
    cards.filter((card) => card.props.className.includes('everforest-is-live')).map((card) => card.props['data-scheme']),
    ['light', 'light', 'light'],
  )
  const defaultBadges = findAll(tree, byClass('everforest-default-badge'))
  assert.equal(defaultBadges.length, 2)
  const defaultCardIds = cards
    .filter((card) => Boolean(findOne(card, byClass('everforest-default-badge'))))
    .map((card) => card.props['data-scheme'] + '-' + card.props['data-strength'])
  assert.deepEqual(defaultCardIds.sort(), ['dark-soft', 'light-hard'])

  const darkHard = cards[0]
  assert.equal(darkHard.props['aria-label'], 'Dark Hard palette')
  const lightSoft = cards[5]
  assert.equal(lightSoft.props['aria-label'], 'Light Soft palette')
})

test('each strength card draws its mini workspace from its own palette', () => {
  const { tree } = renderPage()
  const cards = findAll(tree, isCard)
  for (const card of cards) {
    const scheme = card.props['data-scheme']
    const strength = card.props['data-strength']
    const ramp = palette.RAMPS[scheme][strength]
    const preview = findOne(card, byClass('everforest-mini-preview'))
    assert.ok(preview, scheme + '-' + strength + ' has no preview')
    assert.equal(preview.props.style.backgroundColor, ramp.bg0)
    const side = findOne(preview, byClass('everforest-mini-side'))
    assert.equal(side.props.style.backgroundColor, ramp.bg1)
    const code = findOne(preview, byClass('everforest-mini-code'))
    assert.equal(code.props.style.backgroundColor, ramp.bgDim)
    const bubble = findOne(preview, byClass('everforest-mini-bubble'))
    assert.equal(bubble.props.style.backgroundColor, scheme === 'light' ? ramp.bgGreen : ramp.bg2)
    // Palette foregrounds actually paint the mini artwork.
    const fg = palette.FOREGROUNDS[scheme]
    const status = findOne(preview, byClass('everforest-mini-status'))
    assert.equal(status.props.style.backgroundColor, fg.statusline1)
    const tokens = findAll(preview, byClass('everforest-mini-token'))
    const tokenColors = tokens.map((token) => token.props.style.backgroundColor)
    assert.ok(tokenColors.includes(fg.blue))
    assert.ok(tokenColors.includes(fg.yellow))
    assert.ok(tokenColors.includes(fg.aqua))
    assert.ok(tokenColors.includes(fg.purple))
  }
})

test('theme footer accent dots follow the active scheme foregrounds', () => {
  const { tree } = renderPage({ store: createMockStore({ colorScheme: 'dark', preference: 'dark' }) })
  const dots = findAll(tree, byClass('everforest-theme-footer-dot'))
  const fg = palette.FOREGROUNDS.dark
  assert.deepEqual(
    dots.map((dot) => dot.props.style.backgroundColor),
    [fg.red, fg.orange, fg.yellow, fg.green, fg.aqua, fg.blue, fg.purple],
  )
})

test('current footer shows the pairing and the appearance row shows the resolved scheme', () => {
  const { tree } = renderPage({ store: createMockStore({ colorScheme: 'light', preference: 'system' }) })
  assert.equal(
    textContent(findOne(tree, byClass('everforest-theme-footer-text'))),
    'Current pairing: Dark Soft · Light Hard',
  )
  assert.equal(
    textContent(findOne(tree, byClass('everforest-appearance-actual'))),
    'Active: Light · following system',
  )
  const liveGroup = findAll(tree, byClass('everforest-theme-group'))
    .find((group) => Boolean(findOne(group, byClass('everforest-live-badge'))))
  assert.equal(textContent(findOne(liveGroup, byClass('everforest-theme-group-title'))), 'Light')
})

test('current footer and actual appearance reflect a fixed preference', () => {
  for (const [preference, colorScheme] of [['dark', 'dark'], ['light', 'light']]) {
    const { tree } = renderPage({ store: createMockStore({ preference, colorScheme }) })
    const actual = textContent(findOne(tree, byClass('everforest-appearance-actual')))
    assert.equal(actual, 'Active: ' + (preference === 'dark' ? 'Dark' : 'Light'))
    assert.doesNotMatch(actual, /following system/)
  }
})

test('appearance control uses Light, Dark, Follow system order and marks the preference', () => {
  const { tree } = renderPage({ store: createMockStore({ preference: 'system', colorScheme: 'light' }) })
  const options = findAll(tree, isAppearanceOption)
  assert.deepEqual(
    options.map((option) => option.props['data-preference']),
    ['light', 'dark', 'system'],
  )
  assert.deepEqual(options.map(textContent), ['Light', 'Dark', 'Follow system'])
  assert.deepEqual(
    options.filter((option) => option.props['aria-pressed'] === 'true').map((option) => option.props['data-preference']),
    ['system'],
  )
  const group = findOne(tree, (node) => (
    node.props && node.props.role === 'group' && node.props['aria-label'] === 'Appearance preference'
  ))
  assert.ok(group)
  assert.equal(group.props.className, 'everforest-appearance-control')
  for (const option of options) {
    assert.equal(option.props.type, 'button')
    assert.equal(typeof option.props.onClick, 'function')
    assert.equal(option.props.className, 'everforest-appearance-option')
  }
})

test('each appearance option carries its icon', () => {
  const { tree } = renderPage()
  const options = findAll(tree, isAppearanceOption)
  const expectedShapes = { light: { paths: 1, circles: 1 }, dark: { paths: 1, circles: 0 }, system: { paths: 1, circles: 0, rects: 1 } }
  for (const option of options) {
    const preference = option.props['data-preference']
    const icon = findOne(option, byClass('everforest-appearance-option-icon'))
    assert.ok(icon, preference + ': missing icon wrapper')
    const svg = findOne(icon, (node) => node.type === 'svg')
    assert.ok(svg, preference + ': missing svg')
    assert.equal(svg.props.viewBox, '0 0 16 16')
    assert.equal(svg.props['aria-hidden'], 'true')
    const shape = expectedShapes[preference]
    assert.equal(findAll(svg, (node) => node.type === 'path').length, shape.paths, preference + ': path count')
    assert.equal(findAll(svg, (node) => node.type === 'circle').length, shape.circles, preference + ': circle count')
    assert.equal(findAll(svg, (node) => node.type === 'rect').length, shape.rects ?? 0, preference + ': rect count')
  }
})

test('clicking an appearance option calls store.setPreference and re-renders', () => {
  const store = createMockStore({ preference: 'dark', colorScheme: 'dark' })
  const { tree } = renderPage({ store })
  const options = findAll(tree, isAppearanceOption)
  assert.deepEqual(
    options.filter((option) => option.props['aria-pressed'] === 'true').map((option) => option.props['data-preference']),
    ['dark'],
  )
  options.find((option) => option.props['data-preference'] === 'system').props.onClick()
  options.find((option) => option.props['data-preference'] === 'light').props.onClick()
  assert.deepEqual(store.calls.preference, ['system', 'light'])

  const { tree: updated } = renderPage({ store })
  const pressed = findAll(updated, isAppearanceOption)
    .filter((option) => option.props['aria-pressed'] === 'true')
    .map((option) => option.props['data-preference'])
  assert.deepEqual(pressed, ['light'])
})

test('clicking a strength card calls store.select with its scheme and strength', () => {
  const store = createMockStore()
  const { tree } = renderPage({ store })
  const cards = findAll(tree, isCard)
  cards[5].props.onClick()
  assert.deepEqual(store.calls.select, [['light', 'soft']])
  const darkMedium = cards.find((card) => (
    card.props['data-scheme'] === 'dark' && card.props['data-strength'] === 'medium'
  ))
  darkMedium.props.onClick()
  assert.deepEqual(store.calls.select, [['light', 'soft'], ['dark', 'medium']])

  const { tree: updated } = renderPage({ store })
  const pressed = findAll(updated, isCard)
    .filter((card) => card.props['aria-pressed'] === 'true')
    .map((card) => card.props['data-scheme'] + '-' + card.props['data-strength'])
  assert.deepEqual(pressed, ['dark-medium', 'light-soft'])
})

test('restore-defaults button resets strengths and features', () => {
  const store = createMockStore({ light: 'soft', dark: 'medium', tableTools: false })
  const { tree } = renderPage({ store })
  const reset = findOne(tree, byClass('everforest-reset'))
  assert.ok(reset)
  assert.equal(reset.type, 'button')
  assert.equal(reset.props.type, 'button')
  assert.equal(reset.props['data-default'], 'false')
  assert.equal(textContent(reset), 'Restore defaults')

  reset.props.onClick()
  assert.equal(store.calls.reset, 1)
  assert.deepEqual(store.getSnapshot().state, {
    light: 'hard',
    dark: 'soft',
    workspaceStatusTray: true,
    workspaceTreeGuides: true,
    statusTriage: true,
    tableTools: true,
    cursorAnimation: true,
  })
  const { tree: updated } = renderPage({ store })
  const pressed = findAll(updated, isCard)
    .filter((card) => card.props['aria-pressed'] === 'true')
    .map((card) => card.props['data-scheme'] + '-' + card.props['data-strength'])
  assert.deepEqual(pressed, ['dark-soft', 'light-hard'])
  assert.equal(findOne(updated, byClass('everforest-reset')).props['data-default'], 'true')
})

test('embedded settings page keeps the reset action but omits its own heading', () => {
  const { tree } = renderPage({ props: { embedded: true } })
  const header = findOne(tree, byClass('everforest-header'))
  assert.ok(header)
  assert.equal(findOne(header, byClass('everforest-title')), undefined)
  assert.equal(findAll(header, (node) => node.type === 'h2').length, 0)
  assert.ok(findOne(header, byClass('everforest-reset')))
  assert.equal(findAll(tree, isCard).length, 6)
  assert.equal(findAll(tree, isAppearanceOption).length, 3)
  assert.equal(findAll(tree, isFeatureCard).length, 5)

  const { tree: standalone } = renderPage()
  assert.ok(findOne(standalone, byClass('everforest-header')))
  assert.ok(findOne(standalone, byClass('everforest-title')))
})

test('retired copy and color-mode controls are gone from the page', () => {
  const { tree } = renderPage()
  for (const gone of [
    'everforest-intro',
    'everforest-appearance-note',
    'everforest-color-mode-experimental',
    'everforest-hint',
    'everforest-swatch',
    'everforest-appearance-cubes',
  ]) {
    assert.equal(findOne(tree, byClass(gone)), undefined, gone + ' still rendered')
  }
  const header = findOne(tree, byClass('everforest-header'))
  assert.equal(findAll(header, (node) => node.type === 'h2').length, 1)
  assert.equal(findAll(header, (node) => node.type === 'p').length, 0)
  assert.doesNotMatch(textContent(tree), /color mode|色彩模式/i)
  assert.equal(findAll(tree, isSwitch).length, 5, 'only the five feature switches use role=switch')
})

test('feature switches are role=switch buttons and call store.setFeature', () => {
  const store = createMockStore()
  const { tree } = renderPage({ store })
  const switches = findAll(tree, isSwitch)
  assert.equal(switches.length, 5)
  assert.deepEqual(switches.map((node) => node.props['data-feature']), ['workspaceStatusTray', 'workspaceTreeGuides', 'statusTriage', 'tableTools', 'cursorAnimation'])
  for (const node of switches) {
    assert.equal(node.type, 'button')
    assert.equal(node.props.type, 'button')
    assert.equal(node.props['aria-checked'], 'true')
    assert.equal(node.props['aria-hidden'], undefined)
    assert.equal(typeof node.props['aria-labelledby'], 'string')
    assert.equal(typeof node.props.onClick, 'function')
    assert.ok(node.props['aria-labelledby'].length > 0)
  }
  // Labels live in the card title; the switch is named by that title.
  const titles = findAll(tree, byClass('everforest-feature-title'))
  assert.deepEqual(titles.map(textContent), ['Workspace status pills', 'Workspace tree guides', 'Status jump bar', 'Table enhancements', 'Cursor animation'])
  assert.deepEqual(switches.map((node) => node.props['aria-labelledby']), titles.map((title) => title.props.id))

  switches[3].props.onClick()
  assert.deepEqual(store.calls.feature, [['tableTools', false]])
  const { tree: updated } = renderPage({ store })
  const after = findAll(updated, isSwitch)
  assert.deepEqual(after.map((node) => node.props['aria-checked']), ['true', 'true', 'true', 'false', 'true'])

  const off = renderPage({ store: createMockStore({ tableTools: false }) }).tree
  assert.deepEqual(findAll(off, isSwitch).map((node) => node.props['aria-checked']), ['true', 'true', 'true', 'false', 'true'])

  const hostileStore = {
    getSnapshot: () => ({ state: { light: 'hard', dark: 'soft', tableTools: 'no' }, theme: { preference: 'system', active: { colorScheme: 'light' } } }),
    subscribe: () => () => {},
    select: () => {},
    reset: () => {},
  }
  const hostile = renderPage({ store: hostileStore }).tree
  assert.deepEqual(findAll(hostile, isSwitch).map((node) => node.props['aria-checked']), ['true', 'true', 'true', 'true', 'true'])
})

test('turning a feature off shows its off state in the 2A preview', () => {
  // Workspace status pills: rows keep their fills, the island tray disappears.
  const workspaceOn = renderPage({ store: createMockStore({ colorScheme: 'dark', preference: 'dark' }) }).tree
  const onArticle = findOne(workspaceOn, (node) => node.props && node.props['data-feature-card'] === 'workspaceStatusTray')
  assert.ok(findOne(onArticle, byClass('everforest-preview-island')))
  const workspaceOff = renderPage({ store: createMockStore({ colorScheme: 'dark', preference: 'dark', workspaceStatusTray: false }) }).tree
  const offArticle = findOne(workspaceOff, (node) => node.props && node.props['data-feature-card'] === 'workspaceStatusTray')
  assert.equal(findOne(offArticle, byClass('everforest-preview-island')), undefined)
  const rows = findAll(offArticle, byClass('everforest-preview-row'))
  assert.equal(rows.length, 2)
  const treeRoles = workspaceTreeRoles()['dark-soft']
  assert.equal(rows[0].props.style.backgroundColor, treeRoles.ongoing.fill)
  assert.equal(rows[1].props.style.backgroundColor, treeRoles.warning.fill)

  // Workspace tree guides: on shows vertical guide bars and sidebar open-folder icons, off hides the bars.
  const guidesOn = findOne(workspaceOn, (node) => node.props && node.props['data-feature-card'] === 'workspaceTreeGuides')
  assert.ok(findAll(guidesOn, byClass('everforest-preview-guide-bar')).length > 0)
  const guideFolders = findAll(guidesOn, byClass('everforest-folder'))
  assert.equal(guideFolders.length, 3)
  for (const folder of guideFolders) {
    const svg = findOne(folder, (node) => node.type === 'svg')
    assert.ok(svg, 'guide folder row must render an SVG icon')
    assert.equal(svg.props.width, 14)
    const paths = findAll(svg, (node) => node.type === 'path')
    assert.equal(paths.length, 2, 'sidebar open-folder icon has back outline and front flap paths')
    assert.equal(paths[1].props.fill, 'currentColor')
    assert.ok(paths[1].props.fillOpacity > 0 && paths[1].props.fillOpacity < 1)
  }
  const guidesOff = renderPage({ store: createMockStore({ colorScheme: 'dark', preference: 'dark', workspaceTreeGuides: false }) }).tree
  const guidesOffCard = findOne(guidesOff, (node) => node.props && node.props['data-feature-card'] === 'workspaceTreeGuides')
  assert.equal(findAll(guidesOffCard, byClass('everforest-preview-guide-bar')).length, 0)

  // Status jump bar: on shows four tabs, off shows the explanation.
  const triageOn = findOne(workspaceOn, (node) => node.props && node.props['data-feature-card'] === 'statusTriage')
  const tabs = findAll(triageOn, byClass('everforest-preview-triage-tab'))
  assert.equal(tabs.length, 4)
  assert.deepEqual(tabs.map(textContent), ['Waiting1', 'Running2', 'Completed3', 'Failed0'])
  assert.equal(findAll(triageOn, byClass('everforest-preview-triage-line')).length, 3)
  const triageRole = sessionTriageRoles()['dark-soft']
  assert.equal(tabs[0].props.style.backgroundColor, undefined)
  assert.ok(findOne(tabs[0], (node) => node.props && node.props.style && node.props.style.color === triageRole.ink.warning))
  const triageOff = renderPage({ store: createMockStore({ colorScheme: 'dark', preference: 'dark', statusTriage: false }) }).tree
  const triageOffCard = findOne(triageOff, (node) => node.props && node.props['data-feature-card'] === 'statusTriage')
  assert.equal(findOne(triageOffCard, byClass('everforest-preview-triage')), undefined)
  assert.equal(
    textContent(findOne(triageOffCard, byClass('everforest-preview-off-text'))),
    'Off: the sidebar shows the workspace list directly, without the jump bar',
  )

  // Table enhancements: on gets the band + zebra + rounded frame, off is plain.
  const tableOn = findOne(workspaceOn, (node) => node.props && node.props['data-feature-card'] === 'tableTools')
  const tableRole = tableToolsRoles()['dark-soft']
  const onTable = findOne(tableOn, (node) => node.type === 'table')
  assert.ok(onTable.props.className.includes('everforest-table-enhanced'))
  const onThs = findAll(onTable, (node) => node.type === 'th')
  assert.equal(onThs.length, 4)
  assert.equal(onThs[0].props.style.backgroundColor, tableRole.band)
  assert.equal(onThs[0].props.style.fontWeight, 700)
  const onTds = findAll(onTable, (node) => node.type === 'td')
  assert.equal(onTds[4].props.style.backgroundColor, tableRole.zebra)
  assert.equal(onTds[onTds.length - 1].props.style.borderBottom, 'none')
  const onWrap = findOne(tableOn, byClass('everforest-preview-table-wrap'))
  assert.equal(onWrap.props.style.borderRadius, '6px')
  assert.equal(findAll(onTable, byClass('everforest-table-resizer')).length, 2)

  const tableOff = renderPage({ store: createMockStore({ colorScheme: 'dark', preference: 'dark', tableTools: false }) }).tree
  const tableOffCard = findOne(tableOff, (node) => node.props && node.props['data-feature-card'] === 'tableTools')
  const offTable = findOne(tableOffCard, (node) => node.type === 'table')
  assert.equal(offTable.props.className.includes('everforest-table-enhanced'), false)
  const offThs = findAll(offTable, (node) => node.type === 'th')
  assert.equal(offThs[0].props.style.backgroundColor, 'transparent')
  assert.equal(offThs[0].props.style.fontWeight, 500)
  assert.equal(offThs[0].props.style.borderRight, 'none')
  const offTds = findAll(offTable, (node) => node.type === 'td')
  assert.equal(offTds[4].props.style.backgroundColor, 'transparent')
  assert.notEqual(offTds[offTds.length - 1].props.style.borderBottom, 'none')
  const offWrap = findOne(tableOffCard, byClass('everforest-preview-table-wrap'))
  assert.equal(offWrap.props.style.borderRadius, '0px')
  assert.equal(findAll(offTable, byClass('everforest-table-resizer')).length, 0)

  // Cursor animation: 3-line stage with canvas overlay; on uses the active cursor color, off switches to label primary.
  const cursorOn = findOne(workspaceOn, (node) => node.props && node.props['data-feature-card'] === 'cursorAnimation')
  const cursorRole = cursorAnimationRoles()['dark-soft']
  const cursorBoxOn = findOne(cursorOn, byClass('everforest-preview-cursor-box'))
  assert.ok(cursorBoxOn)
  assert.equal(cursorBoxOn.props['data-cursor-preview'], 'on')
  assert.equal(cursorBoxOn.props['data-cursor-color'], cursorRole.color)
  assert.equal(cursorBoxOn.props.title, undefined)
  assert.equal(findAll(cursorBoxOn, byClass('everforest-preview-cursor-line')).length, 3)
  const selBands = findAll(cursorBoxOn, byClass('everforest-preview-cursor-sel'))
  assert.equal(selBands.length, 3)
  assert.equal(selBands[0].props.style.backgroundColor, palette.RAMPS.dark.soft.bgVisual)
  assert.ok(findOne(cursorBoxOn, byClass('everforest-preview-cursor-canvas')))
  assert.equal(findOne(cursorBoxOn, byClass('everforest-preview-cursor-hint')), undefined)

  const cursorOff = renderPage({ store: createMockStore({ colorScheme: 'dark', preference: 'dark', cursorAnimation: false }) }).tree
  const cursorOffCard = findOne(cursorOff, (node) => node.props && node.props['data-feature-card'] === 'cursorAnimation')
  const cursorBoxOff = findOne(cursorOffCard, byClass('everforest-preview-cursor-box'))
  assert.ok(cursorBoxOff)
  assert.equal(cursorBoxOff.props['data-cursor-preview'], 'off')
  assert.notEqual(cursorBoxOff.props['data-cursor-color'], cursorRole.color)
  assert.equal(findAll(cursorBoxOff, byClass('everforest-preview-cursor-line')).length, 3)
  assert.ok(findOne(cursorBoxOff, byClass('everforest-preview-cursor-canvas')))
})

test('table header dividers resize the first two preview columns', () => {
  const host = createStatefulReact()
  const Component = createSettingsComponent({ React: host.React, h: host.React.createElement, palette })
  const store = createMockStore()
  const tree = host.mount(Component, { t: translateEN, store })
  const table = findOne(tree, (node) => node.type === 'table')
  const resizers = findAll(table, byClass('everforest-table-resizer'))
  assert.equal(resizers.length, 2)
  assert.equal(resizers[0].props['data-resizer'], '0')
  assert.equal(resizers[1].props['data-resizer'], '1')
  assert.equal(resizers[0].props.title, 'Drag the header divider to resize columns')
  assert.deepEqual(
    findAll(table, (node) => node.type === 'col').map((col) => col.props.style.width),
    ['28%', '34%', '19%', '19%'],
  )

  const listeners = new Map()
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window')
  const savedWindow = globalThis.window
  globalThis.window = {
    addEventListener(type, handler) { listeners.set(type, handler) },
    removeEventListener(type, handler) {
      if (listeners.get(type) === handler) listeners.delete(type)
    },
  }
  try {
    const classes = new Set()
    const handle = {
      classList: {
        add(name) { classes.add(name) },
        remove(name) { classes.delete(name) },
      },
      closest(selector) {
        return selector === 'table' ? { getBoundingClientRect: () => ({ width: 500 }) } : null
      },
    }
    const down = {
      clientX: 100,
      currentTarget: handle,
      preventDefault() { this.defaultPrevented = true },
    }
    resizers[0].props.onPointerDown(down)
    assert.equal(down.defaultPrevented, true)
    assert.ok(classes.has('everforest-is-dragging'))
    assert.equal(typeof listeners.get('pointermove'), 'function')

    listeners.get('pointermove')({ clientX: 150 })
    let cols = findAll(host.getTree(), (node) => node.type === 'col')
    // first + second may not exceed 67% (19% duration + 14% status stay intact).
    assert.deepEqual(cols.map((col) => col.props.style.width), ['33%', '34%', '19%', '14%'])

    listeners.get('pointermove')({ clientX: 1100 })
    cols = findAll(host.getTree(), (node) => node.type === 'col')
    assert.equal(cols[0].props.style.width, '33%')

    listeners.get('pointerup')({})
    assert.equal(listeners.has('pointermove'), false)
    assert.equal(classes.has('everforest-is-dragging'), false)

    // The second divider drives the second column independently.
    listeners.clear()
    resizers[1].props.onPointerDown({ clientX: 200, currentTarget: handle, preventDefault() {} })
    listeners.get('pointermove')({ clientX: 150 })
    cols = findAll(host.getTree(), (node) => node.type === 'col')
    assert.deepEqual(cols.map((col) => col.props.style.width), ['33%', '24%', '19%', '24%'])
    listeners.get('pointermove')({ clientX: 0 })
    cols = findAll(host.getTree(), (node) => node.type === 'col')
    assert.deepEqual(cols.map((col) => col.props.style.width), ['33%', '20%', '19%', '28%'])
    listeners.get('pointerup')({})
    assert.equal(listeners.has('pointermove'), false)

    // With the second column at its floor the first reaches its 44% cap and
    // the four widths still sum to 100%.
    listeners.clear()
    resizers[0].props.onPointerDown({ clientX: 100, currentTarget: handle, preventDefault() {} })
    listeners.get('pointermove')({ clientX: 1100 })
    cols = findAll(host.getTree(), (node) => node.type === 'col')
    assert.deepEqual(cols.map((col) => col.props.style.width), ['44%', '20%', '19%', '17%'])
    const total = cols.reduce((sum, col) => sum + Number.parseFloat(col.props.style.width), 0)
    assert.equal(total, 100)
    listeners.get('pointerup')({})
  } finally {
    if (hadWindow) globalThis.window = savedWindow
    else delete globalThis.window
  }
})

test('feature previews use the live roles of the active palette variant', () => {
  const { tree } = renderPage({ store: createMockStore({ colorScheme: 'light' }) })
  const treeRole = workspaceTreeRoles()['light-hard']
  const triageRole = sessionTriageRoles()['light-hard']
  const tableRole = tableToolsRoles()['light-hard']

  const workspaceCard = findOne(tree, (node) => node.props && node.props['data-feature-card'] === 'workspaceStatusTray')
  const rows = findAll(workspaceCard, byClass('everforest-preview-row'))
  assert.equal(rows[0].props.style.backgroundColor, treeRole.ongoing.fill)
  assert.equal(rows[0].props.style.color, treeRole.ongoing.ink)
  const island = findOne(workspaceCard, byClass('everforest-preview-island'))
  assert.equal(island.props.style.backgroundColor, treeRole.island.surface)
  assert.equal(island.props.style.border, '1px solid ' + treeRole.island.border)

  const triageCard = findOne(tree, (node) => node.props && node.props['data-feature-card'] === 'statusTriage')
  const tabs = findAll(triageCard, byClass('everforest-preview-triage-tab'))
  assert.equal(tabs[0].props.style['--everforest-triage-hover'], triageRole.hover.warning)
  const labels = findAll(tabs[0], (node) => node.type === 'span' && typeof textContent(node) === 'string')
  assert.ok(labels.some((node) => node.props.style && node.props.style.color === triageRole.ink.warning))
  const triage = findOne(triageCard, byClass('everforest-preview-triage'))
  assert.equal(triage.props.style.borderBottomColor, triageRole.line)

  const tableCard = findOne(tree, (node) => node.props && node.props['data-feature-card'] === 'tableTools')
  const table = findOne(tableCard, (node) => node.type === 'table')
  assert.equal(table.props.style['--everforest-table-hover'], tableRole.hover)
  assert.equal(table.props.style['--everforest-table-handle'], tableRole.handle)
  const th = findOne(table, (node) => node.type === 'th')
  assert.equal(th.props.style.backgroundColor, tableRole.band)
  const wrap = findOne(tableCard, byClass('everforest-preview-table-wrap'))
  assert.equal(wrap.props.style.backgroundColor, palette.RAMPS.light.hard.bg0)
  const preview = findOne(tableCard, byClass('everforest-feature-preview'))
  assert.equal(preview.props.style.backgroundColor, palette.RAMPS.light.hard.bg0)
})

test('feature previews repaint when the active scheme changes', () => {
  const light = renderPage({ store: createMockStore({ colorScheme: 'light' }) }).tree
  const dark = renderPage({ store: createMockStore({ colorScheme: 'dark', preference: 'dark' }) }).tree
  const lightTh = findOne(findOne(light, (node) => node.props && node.props['data-feature-card'] === 'tableTools'), (node) => node.type === 'th')
  const darkTh = findOne(findOne(dark, (node) => node.props && node.props['data-feature-card'] === 'tableTools'), (node) => node.type === 'th')
  assert.equal(lightTh.props.style.backgroundColor, tableToolsRoles()['light-hard'].band)
  assert.equal(darkTh.props.style.backgroundColor, tableToolsRoles()['dark-soft'].band)
  assert.notEqual(lightTh.props.style.backgroundColor, darkTh.props.style.backgroundColor)
})

test('legacy colorMode values never reach the page or switches', () => {
  for (const colorMode of [true, false, 'on', null]) {
    const { tree: legacy } = renderPage({
      store: {
        getSnapshot: () => ({
          state: { light: 'hard', dark: 'soft', colorMode },
          theme: { preference: 'system', active: { colorScheme: 'light' } },
        }),
        subscribe: () => () => {},
        select: () => {},
        reset: () => {},
      },
    })
    assert.equal(findAll(legacy, isCard).length, 6)
    const legacySwitches = findAll(legacy, isSwitch)
    assert.equal(legacySwitches.length, 5)
    for (const node of legacySwitches) assert.equal(node.props['aria-checked'], 'true')
    assert.doesNotMatch(textContent(legacy), /color mode|色彩模式/i)
  }
})

test('Simplified Chinese renders translated copy and labels', () => {
  const { tree } = renderPage({ t: translateZH })
  const sections = findAll(tree, (node) => node.type === 'section')
  assert.equal(sections.length, 2)
  assert.equal(textContent(findOne(tree, byClass('everforest-appearance-title'))), '主题与外观')
  assert.equal(textContent(findOne(tree, byClass('everforest-appearance-actual'))), '实际界面：浅色 · 跟随系统')
  const groups = findAll(tree, byClass('everforest-theme-group'))
  assert.deepEqual(groups.map((group) => textContent(findOne(group, byClass('everforest-theme-group-title')))), ['深色', '浅色'])
  assert.equal(textContent(findOne(tree, byClass('everforest-live-badge'))), '当前生效')
  assert.deepEqual(findAll(tree, byClass('everforest-default-badge')).map(textContent), ['默认', '默认'])

  const appearanceOptions = findAll(tree, isAppearanceOption)
  assert.deepEqual(appearanceOptions.map(textContent), ['浅色', '深色', '跟随系统'])
  const cards = findAll(tree, isCard)
  assert.equal(cards[0].props['aria-label'], '深色 Hard 配色')
  assert.equal(textContent(findOne(tree, byClass('everforest-theme-footer-text'))), '当前配对：深色 Soft · 浅色 Hard')
  assert.equal(textContent(findOne(tree, byClass('everforest-reset'))), '恢复默认')
  assert.equal(findOne(tree, byClass('everforest-features-count')), undefined)
  assert.equal(textContent(findOne(tree, byClass('everforest-features-head'))), '功能')

  const titles = findAll(tree, byClass('everforest-feature-title'))
  assert.deepEqual(titles.map(textContent), ['工作区状态胶囊', '工作区树形连线', '全局状态跳转条', '表格样式优化', '输入框光标动画'])
  const descs = findAll(tree, byClass('everforest-feature-desc'))
  assert.deepEqual(descs.map(textContent), [
    '在工作区右侧展示各状态计数；关闭后仅保留行底色',
    '在工作区树中为文件夹与会话显示层级竖线',
    '侧栏顶部常驻状态统计条，点击对应状态可快速跳转',
    '边框列线、表头色带、斑马纹、列宽拖拽与滚动条优化',
    '为输入框启用平滑弹性拖尾光标动画',
  ])
  const switches = findAll(tree, isSwitch)
  assert.equal(switches.length, 5)

  const triageTabs = findAll(tree, byClass('everforest-preview-triage-tab'))
  assert.deepEqual(triageTabs.map(textContent), ['待确认1', '运行中2', '已完成3', '已失败0'])
  const table = findOne(tree, (node) => node.type === 'table')
  assert.deepEqual(findAll(table, (node) => node.type === 'th').map(textContent), ['服务模块', '说明', '耗时', '状态'])
  assert.deepEqual(findAll(table, (node) => node.type === 'td').map(textContent), [
    'auth-gateway', '统一鉴权与令牌签发', '18 ms', '正常',
    'search-index', '增量向量与全文检索', '42 ms', '正常',
    'sync-worker', '异步事件队列与重试', '65 ms', '同步中',
  ])
  assert.doesNotMatch(textContent(tree), /色彩模式/)
})

test('all interactive controls are native buttons', () => {
  const { tree } = renderPage()
  const buttons = findAll(tree, (node) => node.type === 'button')
  assert.equal(buttons.length, 15, 'six cards + three appearance options + five feature switches + reset')
  for (const button of buttons) {
    assert.equal(button.props.type, 'button')
    assert.equal(typeof button.props.onClick, 'function')
    assert.equal(button.props.tabIndex, undefined)
    assert.equal(button.props.disabled, undefined)
    assert.equal(button.props['aria-hidden'], undefined)
  }
})

test('falls back to useState/useEffect when useSyncExternalStore is missing', () => {
  const React = createMockReact({ withUseSyncExternalStore: false })
  assert.equal(React.useSyncExternalStore, undefined)
  const store = createMockStore({ light: 'hard', dark: 'soft' })
  const { tree } = renderPage({ React, store })
  assert.equal(findAll(tree, isCard).length, 6)
  assert.equal(
    textContent(findOne(tree, byClass('everforest-theme-footer-text'))),
    'Current pairing: Dark Soft · Light Hard',
  )
})

test('renders safely without a store and without optional props', () => {
  const React = createMockReact()
  const Component = createSettingsComponent({ React, h: React.createElement, palette })
  const tree = Component({ t: translateEN })
  assert.equal(findAll(tree, isCard).length, 6)
  assert.equal(
    textContent(findOne(tree, byClass('everforest-theme-footer-text'))),
    'Current pairing: Dark Soft · Light Hard',
  )
  for (const option of findAll(tree, isAppearanceOption)) option.props.onClick()
  for (const node of findAll(tree, isSwitch)) node.props.onClick()
  assert.doesNotThrow(() => findOne(tree, byClass('everforest-reset')).props.onClick())
  const tree2 = Component({ t: translateEN, store: createMockStore(), close: () => {}, extra: 42 })
  assert.equal(findAll(tree2, isCard).length, 6)
})

test('hostile store snapshots degrade to the default pairing and system preference', () => {
  const store = {
    getSnapshot: () => ({ state: { light: 'ultra', dark: null, colorMode: 'on' }, theme: { preference: 'weird' } }),
    subscribe: () => () => {},
    select: () => {},
    reset: () => {},
  }
  const { tree } = renderPage({ store })
  const pressed = findAll(tree, isCard)
    .filter((card) => card.props['aria-pressed'] === 'true')
    .map((card) => card.props['data-scheme'] + '-' + card.props['data-strength'])
  assert.deepEqual(pressed, ['dark-soft', 'light-hard'])
  assert.equal(
    textContent(findOne(tree, byClass('everforest-appearance-actual'))),
    'Active: Dark · following system',
  )
  assert.deepEqual(
    findAll(tree, isAppearanceOption)
      .filter((option) => option.props['aria-pressed'] === 'true')
      .map((option) => option.props['data-preference']),
    ['system'],
  )
  // Unknown feature values fall back to the shipped defaults (on).
  assert.deepEqual(findAll(tree, isSwitch).map((node) => node.props['aria-checked']), ['true', 'true', 'true', 'true', 'true'])
})

test('a missing palette module still renders six cards with the built-in palette', () => {
  const React = createMockReact()
  const Component = createSettingsComponent({ React, h: React.createElement, palette: {} })
  const tree = Component({ t: translateEN, store: createMockStore() })
  const cards = findAll(tree, isCard)
  assert.equal(cards.length, 6)
  const first = findOne(cards[0], byClass('everforest-mini-preview'))
  assert.equal(first.props.style.backgroundColor, palette.RAMPS.dark.hard.bg0)
  assert.equal(findAll(tree, isSwitch).length, 5)
  assert.equal(findAll(tree, isFeatureCard).length, 5)
})

test('preview table column drag cleans up window listeners on blur and unmount', () => {
  const host = createStatefulReact()
  const Component = createSettingsComponent({ React: host.React, h: host.React.createElement, palette })
  const tree = host.mount(Component, { t: translateEN, store: createMockStore() })
  const resizers = findAll(findOne(tree, (node) => node.type === 'table'), byClass('everforest-table-resizer'))
  const listeners = new Map()
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window')
  const savedWindow = globalThis.window
  globalThis.window = {
    addEventListener(type, handler) { listeners.set(type, handler) },
    removeEventListener(type, handler) {
      if (listeners.get(type) === handler) listeners.delete(type)
    },
  }
  try {
    const classes = new Set()
    const handle = {
      classList: {
        add(name) { classes.add(name) },
        remove(name) { classes.delete(name) },
      },
      closest: (selector) => (selector === 'table' ? { getBoundingClientRect: () => ({ width: 500 }) } : null),
    }
    resizers[0].props.onPointerDown({ clientX: 100, currentTarget: handle, preventDefault() {} })
    assert.equal(listeners.has('pointermove'), true)
    assert.equal(listeners.has('blur'), true)
    listeners.get('blur')()
    assert.equal(listeners.size, 0, 'window blur ends the drag and removes all listeners')
    assert.equal(classes.has('everforest-is-dragging'), false)

    // Unmounting mid-drag also cleans up every window listener.
    resizers[0].props.onPointerDown({ clientX: 100, currentTarget: handle, preventDefault() {} })
    assert.equal(listeners.has('pointermove'), true)
    host.unmount()
    assert.equal(listeners.size, 0, 'unmount removes active drag listeners')
  } finally {
    if (hadWindow) globalThis.window = savedWindow
    else delete globalThis.window
  }
})

test('computeVerticalCaretMetrics centers the caret on visible glyph ink bounds', () => {
  // Font with large descender space (e.g. CJK where ink sits higher than the raw em-box).
  const metrics = { fontAscent: 11, fontDescent: 4, inkAscent: 10, inkDescent: 1.5 }
  const result = computeVerticalCaretMetrics(2, 15, 20, 12, metrics)
  const boxCenter = 2 + 15 / 2
  const baseline = 2 + 15 * (11 / 15)
  const inkCenter = ((baseline - 10) + (baseline + 1.5)) / 2
  const expectedCenter = (boxCenter + inkCenter) / 2
  const caretCenter = result.y + result.height / 2
  assert.ok(Math.abs(caretCenter - expectedCenter) < 1e-6, 'caret vertical center blends cleanly toward glyph ink center')
  assert.equal(result.height, 14, '12px font resolves to a crisp 14px caret height')

  // Fallback without Canvas font metrics still centers cleanly inside the inline box.
  const fallback = computeVerticalCaretMetrics(2, 16, 20, 12, null)
  assert.equal(fallback.height, 14)
  assert.equal(fallback.y, 3)
})

test('observeCursorPreview animates on pointer leap, snaps when disabled, and cleans up on dispose', () => {
  // Safe no-op without DOM or scope.
  const noop = observeCursorPreview(null, { current: { enabled: true, color: '#A7C080', offColor: '#D3C6AA' } }, undefined)
  assert.equal(typeof noop.sync, 'function')
  assert.equal(typeof noop.dispose, 'function')
  noop.sync()
  noop.dispose()

  const painted = []
  let nowMs = 100
  let nextFrameId = 1
  let nextTimerId = 1
  const frames = new Map()
  const timers = new Map()
  const boxListeners = new Map()
  const scopeListeners = new Map()
  const docListeners = new Map()
  let resizeDisconnected = false

  const ctx = {
    fillStyle: '',
    font: '',
    save() {},
    restore() {},
    setTransform() {},
    clearRect() {},
    measureText() {
      return { fontBoundingBoxAscent: 10.5, fontBoundingBoxDescent: 3.5, actualBoundingBoxAscent: 9.8, actualBoundingBoxDescent: 1.4 }
    },
    beginPath() { this._poly = [] },
    moveTo(x, y) { this._poly.push({ x, y }) },
    lineTo(x, y) { this._poly.push({ x, y }) },
    closePath() {},
    fill() { painted.push({ kind: 'poly', fill: this.fillStyle, corners: this._poly.slice() }) },
    fillRect(x, y, width, height) { painted.push({ kind: 'rect', fill: this.fillStyle, x, y, width, height }) },
  }
  const canvas = {
    width: 0,
    height: 0,
    getContext: (kind) => (kind === '2d' ? ctx : null),
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 320, height: 82 }),
  }
  const lines = ['把接口重试间隔调成指数退避，', '并在超时后保留上下文日志；', '最后补一条用例验证光标拖尾。']
  const spans = lines.map((text, row) => {
    const lineTop = 29 + row * 22
    const textNode = { nodeType: 3, nodeValue: text }
    const lineEl = { getBoundingClientRect: () => ({ left: 22, top: lineTop, bottom: lineTop + 20, width: 200, height: 20 }) }
    return {
      textContent: text,
      firstChild: textNode,
      parentElement: lineEl,
      getBoundingClientRect: () => ({ left: 22, top: lineTop + 2, width: text.length * 12, height: 16 }),
    }
  })
  const doc = {
    hidden: false,
    createRange() {
      let startNode = null
      let startOffset = 0
      return {
        setStart(node, offset) { startNode = node; startOffset = offset },
        setEnd() {},
        selectNodeContents(node) { startNode = node },
        getClientRects() {
          const row = spans.findIndex((s) => s.firstChild === startNode)
          const top = 29 + Math.max(0, row) * 22 + 2
          return [{ left: 22 + startOffset * 12, top, height: 16 }]
        },
        getBoundingClientRect() {
          const row = spans.findIndex((s) => s.firstChild === startNode)
          const top = 29 + Math.max(0, row) * 22 + 2
          const len = startNode ? startNode.nodeValue.length : 0
          return { left: 22, right: 22 + len * 12, top, height: 16 }
        },
      }
    },
    fonts: { ready: Promise.resolve() },
    addEventListener(type, fn) { docListeners.set(type, fn) },
    removeEventListener(type, fn) { if (docListeners.get(type) === fn) docListeners.delete(type) },
  }
  const selNodes = lines.map(() => ({ style: {} }))
  const attrs = new Map()
  const box = {
    ownerDocument: doc,
    setAttribute(name, value) { attrs.set(name, value) },
    querySelector: (selector) => (selector === '.everforest-preview-cursor-canvas' ? canvas : null),
    querySelectorAll: (selector) => {
      if (selector === '.everforest-preview-cursor-text') return spans
      if (selector === '.everforest-preview-cursor-sel') return selNodes
      return []
    },
    addEventListener(type, fn) { boxListeners.set(type, fn) },
    removeEventListener(type, fn) { if (boxListeners.get(type) === fn) boxListeners.delete(type) },
  }
  let resizeCallback = null
  const scope = {
    devicePixelRatio: 2,
    performance: { now: () => nowMs },
    requestAnimationFrame(fn) {
      const id = nextFrameId++
      frames.set(id, fn)
      return id
    },
    cancelAnimationFrame(id) { frames.delete(id) },
    setTimeout(fn, delay) {
      const id = nextTimerId++
      timers.set(id, { fn, delay })
      return id
    },
    clearTimeout(id) { timers.delete(id) },
    getComputedStyle: () => ({ fontStyle: 'normal', fontWeight: '400', fontSize: '12px', fontFamily: 'sans-serif' }),
    matchMedia: () => ({ matches: false }),
    ResizeObserver: class {
      constructor(cb) { resizeCallback = cb }
      observe() {}
      disconnect() { resizeDisconnected = true }
    },
    addEventListener(type, fn) { scopeListeners.set(type, fn) },
    removeEventListener(type, fn) { if (scopeListeners.get(type) === fn) scopeListeners.delete(type) },
  }

  const configRef = { current: { enabled: true, color: '#A7C080', offColor: '#D3C6AA' } }
  const controller = observeCursorPreview(box, configRef, scope)

  // Initial static caret is painted on mount in the active cursor color.
  assert.ok(painted.length >= 1)
  assert.equal(painted[0].kind, 'rect')
  assert.equal(painted[0].fill, '#A7C080')

  // An immediate ResizeObserver / fonts.ready callback must not cancel the automatic patrol timer.
  resizeCallback()
  const stepEntry = [...timers.entries()].find(([, entry]) => entry.delay === 850)
  assert.ok(stepEntry, 'automatic patrol timer is scheduled on initial mount without clicking')

  // Firing the scheduled patrol step moves the cursor automatically with the spring animation.
  timers.delete(stepEntry[0])
  nowMs += 850
  stepEntry[1].fn()
  assert.ok(frames.size > 0, 'automatic patrol step starts spring animation loop')
  nowMs += 16
  for (const [id, fn] of [...frames]) { frames.delete(id); fn() }
  assert.ok(painted.some((p) => p.kind === 'poly' && p.corners.length === 4), 'automatic step paints a 4-corner polygon')

  // Pressing and dragging across lines highlights the selection bands and animates the moving caret edge.
  painted.length = 0
  nowMs += 16
  boxListeners.get('pointerdown')({ button: 0, pointerId: 1, clientX: 22 + 2 * 12, clientY: 29 + 10 })
  assert.equal(attrs.get('data-has-selection'), 'false')
  assert.equal(scopeListeners.has('pointermove'), true)
  assert.equal(scopeListeners.has('pointerup'), true)
  assert.equal([...timers.values()].some((entry) => entry.delay === 3200), false, 'patrol pauses while dragging')

  nowMs += 16
  scopeListeners.get('pointermove')({ pointerId: 1, clientX: 22 + 8 * 12, clientY: 29 + 2 * 22 + 10 })
  assert.equal(attrs.get('data-has-selection'), 'true')
  assert.equal(selNodes[0].style.display, 'block', 'start line highlighted')
  assert.equal(selNodes[1].style.display, 'block', 'middle line highlighted')
  assert.equal(selNodes[2].style.display, 'block', 'end line highlighted')
  assert.ok(frames.size > 0, 'drag selection drives spring animation loop')
  nowMs += 16
  for (const [id, fn] of [...frames]) { frames.delete(id); fn() }
  assert.ok(painted.some((p) => p.kind === 'poly' && p.corners.length === 4), 'dragging paints a 4-corner trailing polygon')

  // Releasing removes temporary drag listeners, keeps the selection briefly, and schedules patrol resume.
  scopeListeners.get('pointerup')({ pointerId: 1 })
  assert.equal(scopeListeners.has('pointermove'), false)
  assert.equal(scopeListeners.has('pointerup'), false)
  assert.equal(attrs.get('data-has-selection'), 'true')
  const resumeEntry = [...timers.entries()].find(([, entry]) => entry.delay === 3200)
  assert.ok(resumeEntry, 'patrol resumes after manual drag pause')

  // When automatic patrol resumes, the manual selection clears cleanly.
  timers.delete(resumeEntry[0])
  nowMs += 3200
  resumeEntry[1].fn()
  assert.equal(attrs.get('data-has-selection'), 'false')
  assert.equal(selNodes[0].style.display, 'none')
  assert.equal(selNodes[1].style.display, 'none')
  assert.equal(selNodes[2].style.display, 'none')

  // Disabling switches to native offColor and snaps without polygon trail.
  painted.length = 0
  configRef.current = { enabled: false, color: '#A7C080', offColor: '#D3C6AA' }
  controller.sync()
  assert.equal(painted[painted.length - 1].kind, 'rect')
  assert.equal(painted[painted.length - 1].fill, '#D3C6AA')

  // Dispose removes all listeners, observers, timers, and frames.
  controller.dispose()
  assert.equal(boxListeners.size, 0)
  assert.equal(scopeListeners.size, 0)
  assert.equal(docListeners.size, 0)
  assert.equal(frames.size, 0)
  assert.equal(timers.size, 0)
  assert.equal(resizeDisconnected, true)
})

test('computeSelectionRanges orders single-line and multi-line selections in both drag directions', () => {
  const lengths = [14, 13, 14]
  assert.deepEqual(computeSelectionRanges({ line: 0, col: 4 }, { line: 0, col: 4 }, lengths), [])
  assert.deepEqual(computeSelectionRanges({ line: 1, col: 2 }, { line: 1, col: 7 }, lengths), [
    { line: 1, startCol: 2, endCol: 7 },
  ])
  // Backward single-line drag normalizes startCol < endCol.
  assert.deepEqual(computeSelectionRanges({ line: 1, col: 9 }, { line: 1, col: 3 }, lengths), [
    { line: 1, startCol: 3, endCol: 9 },
  ])
  // Backward multi-line drag across all 3 lines.
  assert.deepEqual(computeSelectionRanges({ line: 2, col: 5 }, { line: 0, col: 10 }, lengths), [
    { line: 0, startCol: 10, endCol: 14 },
    { line: 1, startCol: 0, endCol: 13 },
    { line: 2, startCol: 0, endCol: 5 },
  ])
})

