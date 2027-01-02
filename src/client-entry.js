/**
 * Browser half of the dsh-everforest bundle.
 *
 * Everything the plugin does lives here:
 *
 *  - a token override layer (`ctx.theme.overrideTokens('dsh-everforest', …)`)
 *    that stacks the six Everforest palettes over the built-in `--dsw-*` and
 *    `--shiki-*` token sheets; each entry carries both a light and a dark value
 *    so DSH's own Appearance switch (light / dark / system) keeps working;
 *  - the Settings page (`settings.section`) with the palette pickers and the
 *    Appearance control (`follow system` / `dark` / `light`, which writes the
 *    same global preference as DSH's own Appearance switch); the same page is
 *    also the bundle's own configuration page (`plugins.bundle.config`, DSH
 *    0.4+), so the plugin detail page's Settings tab shows it inline;
 *  - a small observable store that the page subscribes to
 *    (`useSyncExternalStore`) and that persists the chosen strengths through
 *    DSH's Host settings form (`ctx.configForms`, see `src/durable.js`). The
 *    choice lives in the active profile's `cordis.patch.yml` and is shared by
 *    every browser of that profile; the browser's `localStorage` copy is only a
 *    first-paint cache and the fallback for a host that serves no settings form
 *    (pre-0.3.0). A 0.2.x cache still holding a real choice is seeded into the
 *    Host once, on the first load after the upgrade;
 *  - the **color mode**, a shipped default feature since 2026-10-24 (no
 *    switch): `data-everforest-*` attributes on `<html>` plus one
 *    `<style data-plugin-css="dsh-everforest/color-mode">` element carrying the
 *    selector-scoped CSS from `src/color-mode.js`. Both are installed
 *    independently of the Settings UI, so the mode keeps working when
 *    `slots` / `locale` never arrive; the token layer is untouched, the mode is
 *    content-layer CSS on top.
 *  - a small always-on `::selection` stylesheet (`src/selection.js`) that paints
 *    browser text selection with the current variant's `bg_visual` colour while
 *    keeping each element's own text colour; DSH declares the document-selection
 *    token but never reads it (2026-10-24).
 *  - a small always-on **chat-bubble paint** stylesheet (`src/chat-bubble.js`):
 *    DSH hard-codes the user bubble's background to `--dsw-specific-bubble` and
 *    its ink to `label-primary`. Since 2026-11-10 both schemes paint the bubble
 *    with the interaction accent `statusline1` fill and the canvas `bg0` ink
 *    (dark 6.88 / 6.23 / 5.62:1, AA; light 2.32 / 2.22 / 2.00:1, the accent
 *    layer's documented cream-ink ceiling the user explicitly picked over a
 *    deep-ink experiment). The token layer keeps the moss paper / `bg1` fallback
 *    readable if the sheet is ever lost.
 *  - a small always-on **work-step ink** stylesheet (`src/work-steps.js`): DSH
 *    paints the chat process rows and their group header with `label-tertiary`,
 *    which the palette maps to its muted grey (1.88–3.54:1 on the canvas). The
 *    2026-11-10 user report asked for normal-text depth, so the rows take the
 *    scheme foreground `fg` (WCAG AA in all six variants).
 *  - the markdown **table treatment** (`tableTools`, default on): the frame /
 *    column hairlines / header band / zebra fills / scrollbar track live in
 *    `src/table-tools.js` (split from color-mode on 2026-12-31), the
 *    draggable-column interaction in `src/table-resize.js` (which tags a table
 *    with explicit column widths only once the user drags a header edge; DSH's
 *    memoized markdown renderer exposes no table extension point, so the
 *    interaction is document-level DOM wiring, not a React component), and the
 *    scrollbar hover growth in `src/table-scrollbar.js` (Chromium never
 *    animates scrollbar pseudo-elements with CSS).
 *  - the three **feature switches** of `src/features.js` (default on):
 *    `workspaceStatusTray` (parameter of the always-on workspace controller:
 *    off hides the whole count indicator, including the fallback dot and total,
 *    while the folded-row fills / ink stay), `statusTriage` (the global status
 *    jump bar) and `tableTools` (the table sheet + resize + scrollbar
 *    controllers above; off restores DSH's native tables). The folded-Workspace
 *    hover preview (`src/workspace-preview.js`) and code colouring (the code
 *    tokens of `tokensFor()` plus the CodeMirror file-preview sheet) are
 *    always on. `reconcileFeatures()` diffs the state against what is mounted
 *    after every local / Host / cross-window change.
 *
 * The override disposer returned by `overrideTokens` is NOT tied to the plugin
 * fiber (the layer lives on the root ThemeRuntime), so the layer is created
 * inside `ctx.effect` and released explicitly on plugin unload. The same holds
 * for the injected `<style>` elements and the locale dictionaries.
 *
 * `theme` is the only hard dependency (the token layer must apply even if the
 * settings UI is unavailable). `slots` / `locale` / `configForms` are waited
 * for through `ctx.inject`, so a profile that provides them later still gets the
 * Settings page / durable persistence instead of silently losing it. The
 * `configForms` injection is deliberately soft: an older host that does not
 * provide the service must not hold the whole Client plugin pending.
 */

import { DEFAULT_STATE, FOREGROUNDS, RAMPS, STRENGTHS } from './palette.js'
import { COLOR_MODE_ATTRS, colorModeDataset, colorModeStyles } from './color-mode.js'
import { createColumnWidthMemory } from './colwidth-store.js'
import { tableToolsStyles } from './table-tools.js'
import { installColumnResize, tableResizeStyles } from './table-resize.js'
import { installTableScrollbarHover } from './table-scrollbar.js'
import { cursorAnimationStyles, installCursorAnimation } from './cursor-animation.js'
import { selectionStyles } from './selection.js'
import { activeSessionStyles } from './active-session.js'
import { navAccentStyles } from './nav-accent.js'
import { workspaceLabelStyles } from './workspace-labels.js'
import { runningTitleStyles } from './running-title.js'
import { runningSpinnerStyles } from './running-spinner.js'
import { installWorkspaceTreeStatus, workspaceTreeStyles } from './workspace-tree.js'
import { installWorkspaceGuides, workspaceGuideStyles } from './workspace-guides.js'
import { installSessionTriage, sessionTriageStyles } from './session-triage.js'
import { installWorkspacePreview, workspacePreviewStyles } from './workspace-preview.js'
import { heroTitleStyles } from './hero-title.js'
import { uiAccentStyles } from './ui-accents.js'
import { pluginUpdateStyles } from './plugin-update.js'
import { chatBubbleStyles } from './chat-bubble.js'
import { workStepStyles } from './work-steps.js'
import { homeWhaleStyles } from './home-whale.js'
import { turnRailStyles } from './turn-rail.js'
import { questionChoiceStyles } from './question-choices.js'
import { formCheckboxStyles } from './form-checkbox.js'
import { hoverCardStyles } from './hover-card.js'
import { timelinePanelStyles } from './timeline-panel.js'
import { codeViewerStyles } from './code-viewer.js'
import { createSettingsNavIcon, NAV_ICON_SLOT } from './nav-icon.js'
import { COMPAT_ALIAS_NAMES, compatAliasesFor, SELF_CHECK_TOKENS, tokensFor } from './tokens.js'
import { FEATURE_KEYS, isFeatureKey } from './features.js'
import { createDefaultState, readState, readStoredState, STORAGE_KEY, writeState } from './state.js'
import {
  bootHintState,
  ENTRY_ID,
  featureSetOps,
  hasUserLayer,
  shouldSeed,
  stateFromHost,
  statesEqual,
  stateToFullSetOps,
  stateToSetOps,
  stateToUnsetOps,
} from './durable.js'
import { LOCALES, NS } from './locale.js'
import { SETTINGS_STYLES, createSettingsComponent } from './settings-page.js'
import {
  createThemeSpotlight,
  resolveSchemePreference,
  shouldRevealSystemFlip,
  themeSpotlightStyles,
} from './theme-spotlight.js'
// @dev-only:start
import { createDevPanel } from './dev-panel.js'
// @dev-only:end

const PACKAGE_ID = 'dsh-everforest'
const LOG_PREFIX = '[everforest]'

/** The override layer's identity inside ThemeRuntime. */
export const name = PACKAGE_ID

/** `theme` is the only hard dependency; the Settings UI waits for slots/locale. */
export const inject = ['theme']

/**
 * The state this document should start from, resolved the same way the Host
 * boot row paints the first frame: the `localStorage` cache supplies the
 * strengths, the Host-backed pair the row published on
 * `window.__EVERFOREST_BOOT__` overrides them when present, and everything else
 * falls back to the shipped default. Using the hint (instead of `readState()`
 * alone) is what keeps a fresh browser profile from flashing the default before
 * the asynchronous `configForms` snapshot arrives.
 *
 * @returns {{ light: string, dark: string, workspaceStatusTray: boolean, statusTriage: boolean, tableTools: boolean }}
 */
function initialState() {
  const cached = readState()
  try {
    if (typeof window !== 'undefined') {
      const raw = window.__EVERFOREST_BOOT__
      const hint = bootHintState(raw)
      if (hint !== null) {
        // A hint published by an older Host bundle carries only the strength
        // pair: keep the cached feature choices for the keys it does not carry
        // instead of resetting them to the shipped defaults.
        const next = { ...hint }
        if (raw !== null && typeof raw === 'object') {
          for (const key of FEATURE_KEYS) {
            if (typeof raw[key] !== 'boolean') next[key] = cached[key]
          }
        }
        return next
      }
    }
  } catch {
    // A host without the boot row: the cache already holds everything.
  }
  return cached
}

/**
 * Mount the plugin.
 * @param {import('cordis').Context} ctx
 */
export function apply(ctx) {
  const React = require('react')
  const h = React.createElement

  let state = initialState()
  let layerDispose = null
  let cachedSnapshot = null
  const listeners = new Set()

  function notify() {
    cachedSnapshot = null
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch (error) {
        console.warn(`${LOG_PREFIX} settings store listener failed`, error)
      }
    }
  }

  function getSnapshot() {
    if (cachedSnapshot === null) {
      cachedSnapshot = {
        state: { ...state },
        theme: ctx.theme.getTheme(),
      }
    }
    return cachedSnapshot
  }

  function subscribe(listener) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  /**
   * Mirror the palette pair (and the color-mode scope anchor) onto `<html>` as
   * data attributes.
   *
   * `colorModeDataset()` returns every attribute in one object, so changing a
   * strength is one write; the injected stylesheet is scoped under
   * `html[data-everforest-color-mode="on"]`, which this version always sets — the
   * mode is a shipped default, not a toggle. A missing attribute in the dataset
   * is removed rather than left stale. DOM-less contexts (unit tests, SSR) are
   * tolerated.
   */
  function applyStateAttributes() {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    if (!root || typeof root.setAttribute !== 'function') return
    const dataset = colorModeDataset(state)
    for (const attribute of Object.values(COLOR_MODE_ATTRS)) {
      const value = dataset[attribute]
      if (typeof value === 'string') root.setAttribute(attribute, value)
      else if (typeof root.removeAttribute === 'function') root.removeAttribute(attribute)
    }
  }

  /** The strength pair currently stacked onto ThemeRuntime (`null` before mount). */
  let layerPair = null

  /**
   * Compatibility aliases DSH already declares, resolved once on first apply.
   * `null` = not probed yet; a `Set` keeps the result for later layer rebuilds
   * (a strength change must not re-probe and pick up our own inline values).
   * @type {Set<string> | null}
   */
  let declaredCompatAliases = null

  /**
   * Third-party compatibility aliases for the current palette (see
   * `COMPAT_ALIASES` in tokens.js). Those names are guesses from plugin code,
   * so they are only filled while DSH itself does not declare them: a future
   * DSH version that adopts one of the names must win over this shim instead
   * of being shadowed by our inline value.
   *
   * The probe reads the computed value once, before the first override layer
   * is applied (all our own compat names are still empty then). Tests and
   * non-DOM harnesses without `getComputedStyle` simply get every alias.
   *
   * @param {Record<string, { light: string, dark: string }>} tokens
   * @returns {Record<string, { light: string, dark: string }>}
   */
  function compatAliasLayer(tokens) {
    if (declaredCompatAliases === null) {
      declaredCompatAliases = new Set()
      const canProbe =
        typeof getComputedStyle === 'function' &&
        typeof document !== 'undefined' &&
        document !== null &&
        document.body !== undefined &&
        document.body !== null
      if (canProbe) {
        const computed = getComputedStyle(document.body)
        for (const name of COMPAT_ALIAS_NAMES) {
          if (computed.getPropertyValue(name).trim() !== '') declaredCompatAliases.add(name)
        }
      }
    }
    return compatAliasesFor(tokens, (name) => declaredCompatAliases.has(name))
  }

  /**
   * Replace this plugin's override layer and the `<html>` attributes.
   *
   * `overrideTokens` treats a repeated call for the same source as a full
   * replacement and re-stacks it on top, so the previous disposer becomes a
   * no-op and the new one is kept for unload. The token sheet only depends on
   * the strength pair, so a call that leaves the pair untouched still refreshes
   * the `<html>` attributes but does not re-stack the layer: the color mode is
   * selector-scoped CSS on top, never a token change.
   *
   * The layer is the official token map plus the third-party compatibility
   * aliases; the aliases are derived from the same palette values, so they
   * follow strengths and light/dark exactly.
   */
  function applyLayer() {
    if (
      layerPair === null
      || layerPair.light !== state.light
      || layerPair.dark !== state.dark
    ) {
      layerPair = { light: state.light, dark: state.dark }
      const tokens = tokensFor(layerPair)
      layerDispose = ctx.theme.overrideTokens(PACKAGE_ID, {
        ...tokens,
        ...compatAliasLayer(tokens)
      })
    }
    applyStateAttributes()
  }

  /* ------------------------------------------------------------------ *
   * 0. Spotlight reveal for light <-> dark
   *
   * The grey mid-fade of a colour interpolation is not acceptable for a scheme
   * switch, so a scheme change uses the View Transitions circular-reveal pattern
   * instead (the one rspress uses for its appearance toggle): the old palette is
   * snapshotted, the new palette is painted inside the transition callback, and
   * `clip-path: circle()` grows out of the pointer position. Text is always
   * either on the old or on the new palette — never halfway between them.
   *
   * Every switch that should animate must be wrapped at the call site, because
   * the old snapshot only exists inside the `startViewTransition` callback:
   *   - this plugin's own controls (`select` / `setPreference`) wrap the call;
   *   - DSH's own Appearance row calls `theme.setTheme(id)` on the ThemeRuntime
   *     instance, so wrapping that instance method is the interception point;
   *   - the one scheme change that never passes through `setTheme` — the OS flip
   *     while the preference is `system` — is caught by wrapping the instance's
   *     `publish()`, which ThemeRuntime's own `prefers-color-scheme` listener
   *     calls directly; see 0d. It is the only hook deep enough to start the
   *     transition before ThemePresenter repaints, and it lets every other
   *     publish through untouched.
   * Anything that still cannot be wrapped in time (a Host broadcast, a
   * `prefers-reduced-motion` / no-View-Transitions host) stays instant.
   * ------------------------------------------------------------------ */

  const spotlight = createThemeSpotlight({
    document: typeof document === 'undefined' ? undefined : document,
  })

  ctx.effect(() => () => spotlight.dispose(), 'everforest: theme spotlight unload')

  /**
   * Append one `<style>` tag to `<head>` and return its remover. No `ctx.effect`
   * of its own: the feature mounts own their lifetime (the feature effect below
   * disposes them on unload), while `mountStyleSheet()` wraps this for the
   * always-on sheets.
   * @param {string} owner - `data-plugin-css` identifier.
   * @param {string} css - stylesheet text.
   * @returns {() => void} disposer that removes the tag.
   */
  function installStyleSheet(owner, css) {
    if (typeof document === 'undefined' || !document.head) return () => {}
    const tag = document.createElement('style')
    tag.dataset.plugin = PACKAGE_ID
    tag.dataset.pluginCss = owner
    tag.textContent = css
    document.head.appendChild(tag)
    return () => tag.remove()
  }

  /**
   * Mount one static `<style>` tag into `<head>` inside a `ctx.effect` so it is
   * removed cleanly on plugin unload.
   * @param {string} owner - `data-plugin-css` identifier.
   * @param {string} css - stylesheet text.
   * @param {string} label - effect label.
   */
  function mountStyleSheet(owner, css, label) {
    ctx.effect(() => installStyleSheet(owner, css), label)
  }

  // 0a. Pseudo-element stylesheet that disables the UA cross-fade.
  mountStyleSheet(PACKAGE_ID + '/theme-spotlight', themeSpotlightStyles(), 'everforest: theme spotlight styles')

  // 0b. Remember the click position: the reveal grows out of it.
  const stopTrackingOrigin = spotlight.trackOrigin()
  ctx.effect(() => () => {
    if (typeof stopTrackingOrigin === 'function') stopTrackingOrigin()
  }, 'everforest: theme spotlight origin')

  // 0c. Wrap `theme.setTheme` on the service instance so DSH's own
  // Appearance row gets the reveal too (its injected callback closes over the
  // same ThemeRuntime instance). A direct wrapper is safe to remove again: the
  // own property is deleted, falling back to the class method.
  ctx.effect(() => {
    const themeService = ctx.theme
    const original = themeService && themeService.setTheme
    if (typeof original !== 'function') return undefined
    const hadOwnMethod = Object.prototype.hasOwnProperty.call(themeService, 'setTheme')
    function setThemeWithSpotlight(id) {
      const receiver = this === undefined || this === null ? themeService : this
      // Only known preferences can be resolved; anything else keeps the
      // service's own validation and synchronous throw.
      if (spotlight.running || (id !== 'light' && id !== 'dark' && id !== 'system')) {
        return original.call(receiver, id)
      }
      let current = null
      try {
        current = ctx.theme.getTheme().active.colorScheme
      } catch {
        current = null
      }
      const target = resolveSchemePreference(id)
      if (target === null || target === current || !spotlight.supported) {
        return original.call(receiver, id)
      }
      return spotlight.run(() => original.call(receiver, id))
    }
    try {
      themeService.setTheme = setThemeWithSpotlight
    } catch (error) {
      console.warn(`${LOG_PREFIX} could not wrap the theme service; DSH's own Appearance row stays instant`, error)
      return undefined
    }
    return () => {
      if (themeService.setTheme !== setThemeWithSpotlight) return
      if (hadOwnMethod) themeService.setTheme = original
      else delete themeService.setTheme
    }
  }, 'everforest: theme spotlight service wrap')

  // 0d. Wrap `theme.publish` on the service instance so the OS scheme flip — the
  // one scheme change that never passes through `setTheme` — gets the same
  // reveal. ThemeRuntime holds its own `prefers-color-scheme` listener and calls
  // `this.publish()` directly from it, and `publish` is also where
  // ThemePresenter repaints, so this is the one seam where the change can still
  // be wrapped in `startViewTransition` (wrapping it after the repaint is
  // impossible: the old frame would already be gone). The gate is deliberately
  // narrow: only a publish that keeps the `system` preference on both sides and
  // resolves to a scheme different from the one on screen animates; font
  // changes, token restacks, Host broadcasts that change the preference and the
  // reduced-motion / no-View-Transitions hosts all keep their instant path. The
  // reveal grows from the viewport centre: an OS flip has no click position.
  ctx.effect(() => {
    const themeService = ctx.theme
    const original = themeService && themeService.publish
    if (typeof original !== 'function') return undefined
    const hadOwnMethod = Object.prototype.hasOwnProperty.call(themeService, 'publish')
    function publishWithSystemSpotlight(...args) {
      const receiver = this === undefined || this === null ? themeService : this
      if (spotlight.running) return original.apply(receiver, args)
      let previous = null
      try {
        previous = receiver.getTheme()
      } catch {
        previous = null
      }
      if (!shouldRevealSystemFlip(previous, receiver.preference)) {
        return original.apply(receiver, args)
      }
      return spotlight.run(() => original.apply(receiver, args), { origin: 'center' })
    }
    try {
      themeService.publish = publishWithSystemSpotlight
    } catch (error) {
      console.warn(`${LOG_PREFIX} could not wrap the theme service publish; OS scheme flips stay instant`, error)
      return undefined
    }
    return () => {
      if (themeService.publish !== publishWithSystemSpotlight) return
      if (hadOwnMethod) themeService.publish = original
      else delete themeService.publish
    }
  }, 'everforest: theme system-flip spotlight')

  // 1. Token layer, created with the client module and owned by our effect.
  ctx.effect(() => {
    applyLayer()
    return () => {
      layerDispose?.()
      layerDispose = null
      layerPair = null
      if (typeof document !== 'undefined') {
        const root = document.documentElement
        if (root && typeof root.removeAttribute === 'function') {
          for (const attribute of Object.values(COLOR_MODE_ATTRS)) {
            root.removeAttribute(attribute)
          }
        }
      }
    }
  }, 'everforest: token layer')

  // 1b–1u. Always-on content and chrome stylesheets, installed independently of
  // the Settings UI so they keep working when `slots` / `locale` arrive later.
  //
  // The order mirrors the one-sheet-per-effect installation this list replaced:
  // color-mode stays first (later chrome sheets read its tokens), `selection`
  // comes before `chat-bubble`. No pair today depends on source order — the
  // bubble-scoped `::selection` outranks the global rule on specificity
  // (verified in Chromium) — but keeping the historical order means a future
  // tie still resolves the way it did before this list existed. Per-sheet
  // rationale (DSH surface, user report, token) lives in `docs/design.md`.
  const staticSheets = [
    [PACKAGE_ID + '/color-mode', colorModeStyles, 'everforest: color mode styles'],
    [PACKAGE_ID + '/selection', selectionStyles, 'everforest: selection styles'],
    [PACKAGE_ID + '/active-session', activeSessionStyles, 'everforest: active session styles'],
    [PACKAGE_ID + '/nav-accent', navAccentStyles, 'everforest: navigation selection'],
    [PACKAGE_ID + '/workspace-labels', workspaceLabelStyles, 'everforest: workspace folder names'],
    [PACKAGE_ID + '/ui-accents', uiAccentStyles, 'everforest: chrome accent styles'],
    [PACKAGE_ID + '/plugin-update', pluginUpdateStyles, 'everforest: plugin update dialog'],
    [PACKAGE_ID + '/chat-bubble', chatBubbleStyles, 'everforest: chat bubble paint'],
    [PACKAGE_ID + '/hero-title', heroTitleStyles, 'everforest: hero title ink'],
    [PACKAGE_ID + '/work-steps', workStepStyles, 'everforest: work-step ink'],
    [PACKAGE_ID + '/home-whale', homeWhaleStyles, 'everforest: home whale ink'],
    [PACKAGE_ID + '/turn-rail', turnRailStyles, 'everforest: turn rail'],
    [PACKAGE_ID + '/running-title', runningTitleStyles, 'everforest: running session title'],
    [PACKAGE_ID + '/running-spinner', runningSpinnerStyles, 'everforest: running session spinner'],
    [PACKAGE_ID + '/workspace-tree', workspaceTreeStyles, 'everforest: workspace tree status'],
    [PACKAGE_ID + '/question-choices', questionChoiceStyles, 'everforest: question choices'],
    [PACKAGE_ID + '/form-checkbox', formCheckboxStyles, 'everforest: form checkbox'],
    [PACKAGE_ID + '/hover-card', hoverCardStyles, 'everforest: hover card rim'],
    [PACKAGE_ID + '/timeline-panel', timelinePanelStyles, 'everforest: timeline panel accent'],
    [PACKAGE_ID + '/workspace-preview', workspacePreviewStyles, 'everforest: folded workspace preview styles'],
    [PACKAGE_ID + '/code-viewer', codeViewerStyles, 'everforest: code viewer syntax'],
  ]
  for (const [owner, buildStyles, label] of staticSheets) {
    mountStyleSheet(owner, buildStyles(), label)
  }

  // 1h2. Workspace status counts (Issue #1, plan B). The stylesheet above paints
  // the nested tree rows while the persisted grouping is `workspace-tree`
  // (`data-everforest-workspace-tree="on"` on <html>) and the flat Workspace
  // rows' count tray while it is `workspace` (`data-everforest-workspace-flat`).
  // This controller reads that grouping from DSH's view store, aggregates the
  // client Session status table through the DSH services when they are
  // available (descendants in tree mode, own Sessions in flat Workspace mode),
  // and writes the counts onto the matching Workspace rows. Every part is
  // optional: a host without the grouping store or the services keeps the theme
  // exactly as it was.
  let latestSources = null
  let workspaceTreeController = null
  let guidesController = null
  let triageController = null
  let previewController = null
  let activeLocaleId = null
  const getActiveLocale = () => activeLocaleId
  const refreshSidebarLocale = () => {
    if (workspaceTreeController !== null && typeof workspaceTreeController.refresh === 'function') {
      workspaceTreeController.refresh()
      return
    }
    if (triageController !== null && typeof triageController.refresh === 'function') triageController.refresh()
    if (previewController !== null && typeof previewController.refresh === 'function') previewController.refresh()
  }
  let browserStorage = null
  try {
    browserStorage = typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
  } catch {
    browserStorage = null
  }
  ctx.effect(() => {
    if (typeof document === 'undefined' || !document.documentElement) return undefined
    try {
      workspaceTreeController = installWorkspaceTreeStatus({
        document,
        window: typeof window === 'undefined' ? undefined : window,
        storage: browserStorage,
        tray: state.workspaceStatusTray !== false,
        getLocale: getActiveLocale,
        // A1's bar, A2's preview and the tree guides share the Workspace
        // browser DOM, so every sidebar (re)render that the status controller
        // already notices also refreshes them.
        afterApply: () => {
          if (guidesController !== null && typeof guidesController.refresh === 'function') guidesController.refresh()
          if (triageController !== null && typeof triageController.refresh === 'function') triageController.refresh()
          if (previewController !== null && typeof previewController.refresh === 'function') previewController.refresh()
        },
      })
    } catch (error) {
      workspaceTreeController = null
      console.warn(`${LOG_PREFIX} workspace tree status could not be installed; the sidebar keeps its current look`, error)
      return undefined
    }
    const controller = workspaceTreeController
    return () => {
      try {
        controller.dispose()
      } catch {
        // Already torn down with the document.
      }
      if (workspaceTreeController === controller) workspaceTreeController = null
    }
  }, 'everforest: workspace tree status')

  if (typeof ctx.inject === 'function') {
    try {
      // Optional DSH services: a profile without ui-workspace / session-status
      // simply never receives the callback, and the feature stays off.
      ctx.inject(['workspaces', 'sessions', 'uiSession', 'uiSession:sessionStatus'], (servicesCtx) => {
        let workspaceList = null
        let sessionList = null
        let sessionStatus = null
        try {
          const workspacesService = typeof servicesCtx.get === 'function' ? servicesCtx.get('workspaces') : servicesCtx.workspaces
          const sessionsService = typeof servicesCtx.get === 'function' ? servicesCtx.get('sessions') : servicesCtx.sessions
          const uiSessionService = typeof servicesCtx.get === 'function' ? servicesCtx.get('uiSession') : servicesCtx.uiSession
          workspaceList = workspacesService && workspacesService.list
          sessionList = sessionsService && sessionsService.list
          sessionStatus = uiSessionService && uiSessionService.sessionStatus
        } catch {
          workspaceList = null
          sessionList = null
          sessionStatus = null
        }
        if (!workspaceList || !sessionList || !sessionStatus) return undefined
        let sourceWarned = false
        const push = () => {
          if (workspaceTreeController === null && guidesController === null && triageController === null && previewController === null) return
          try {
            const workspaceSnapshot = workspaceList.getSnapshot()
            const sessionSnapshot = sessionList.getSnapshot()
            const statusSnapshot = sessionStatus.getSnapshot()
            const snapshot = {
              workspaces: workspaceSnapshot && Array.isArray(workspaceSnapshot.items) ? workspaceSnapshot.items : [],
              archivedSessionIds: workspaceSnapshot && Array.isArray(workspaceSnapshot.archivedSessionIds) ? workspaceSnapshot.archivedSessionIds : [],
              deletingSessionIds: workspaceSnapshot && Array.isArray(workspaceSnapshot.deletingSessionIds) ? workspaceSnapshot.deletingSessionIds : [],
              sessions: sessionSnapshot,
              statuses: statusSnapshot,
            }
            latestSources = snapshot
            if (workspaceTreeController !== null) workspaceTreeController.update(snapshot)
            if (guidesController !== null) guidesController.update(snapshot)
            if (triageController !== null) triageController.update(snapshot)
            if (previewController !== null) previewController.update(snapshot)
          } catch (error) {
            if (!sourceWarned) {
              sourceWarned = true
              console.warn(`${LOG_PREFIX} workspace tree status could not read the DSH services; Workspace rows stay unmarked`, error)
            }
          }
        }
        const disposers = []
        for (const source of [workspaceList, sessionList, sessionStatus]) {
          if (source && typeof source.subscribe === 'function') {
            try {
              const off = source.subscribe(push)
              if (typeof off === 'function') disposers.push(off)
            } catch {
              // A source that cannot be subscribed simply stops updating us.
            }
          }
        }
        push()
        return () => {
          for (const off of disposers) {
            try {
              off()
            } catch {
              // Already disposed with the service.
            }
          }
          latestSources = null
          if (workspaceTreeController !== null) workspaceTreeController.clearSources()
          if (guidesController !== null) guidesController.clearSources()
          if (triageController !== null) triageController.clearSources()
          if (previewController !== null) previewController.clearSources()
        }
      })
    } catch (error) {
      console.warn(`${LOG_PREFIX} could not wait for the workspace status services; Workspace rows stay unmarked`, error)
    }
  }

  // 1h3. Folded-Workspace hover preview (always on, no switch): the stylesheet
  // is in `staticSheets` above and the controller follows the same source
  // snapshot as the workspace status counts. It is installed after the
  // optional services so an early callback cannot miss the initial update.
  ctx.effect(() => {
    if (typeof document === 'undefined') return undefined
    try {
      const controller = installWorkspacePreview({
        document,
        window: typeof window === 'undefined' ? undefined : window,
        storage: browserStorage,
        openSession: openSessionById,
        getLocale: getActiveLocale,
      })
      previewController = controller
      if (latestSources !== null) controller.update(latestSources)
      return () => {
        if (previewController === controller) previewController = null
        controller.dispose()
      }
    } catch (error) {
      console.warn(`${LOG_PREFIX} folded workspace preview could not be installed; the status pills keep their resting look`, error)
      return undefined
    }
  }, 'everforest: folded workspace preview')

  // 1k. Feature switches (src/features.js). Only the three switches the
  // Settings page exposes are managed here; every other sheet/controller
  // (including the hover preview and code colouring above) stays always-on.
  // Each switch owns a reversible mount: the table switch mounts the table
  // stylesheet + column resize + scrollbar controller, the status jump switch
  // mounts the bar + its stylesheet, and workspaceStatusTray is a parameter of
  // the always-on workspace controller. `reconcileFeatures()` diffs the current
  // state against what is mounted, so toggling is live and a plugin unload
  // disposes everything.
  /**
   * Open one Session through DSH's public navigation service. A missing
   * service returns false so the shared revealer can fall back to clicking the
   * Session row after expanding its Workspace chain.
   * @param {string} sessionId
   * @returns {boolean}
   */
  function openSessionById(sessionId) {
    if (typeof sessionId !== 'string' || sessionId === '') return false
    try {
      const uiWorkspace = typeof ctx.get === 'function' ? ctx.get('uiWorkspace') : undefined
      if (uiWorkspace && typeof uiWorkspace.openSession === 'function') {
        uiWorkspace.openSession(sessionId)
        return true
      }
    } catch (error) {
      console.warn(`${LOG_PREFIX} could not open the selected Session; falling back to its row`, error)
    }
    return false
  }
  const featureMounts = {
    workspaceTreeGuides() {
      const disposers = [
        installStyleSheet(PACKAGE_ID + '/workspace-guides', workspaceGuideStyles()),
      ]
      const doc = typeof document === 'undefined' ? undefined : document
      const win = typeof window === 'undefined' ? undefined : window
      try {
        const controller = installWorkspaceGuides({
          document: doc,
          window: win,
          storage: browserStorage,
        })
        guidesController = controller
        if (latestSources !== null) controller.update(latestSources)
        disposers.push(() => {
          if (guidesController === controller) guidesController = null
          controller.dispose()
        })
      } catch (error) {
        console.warn(`${LOG_PREFIX} workspace tree guides could not be installed; the sidebar keeps its current look`, error)
      }
      return () => {
        for (const dispose of disposers.reverse()) {
          try {
            dispose()
          } catch {
            // Already torn down with the document.
          }
        }
      }
    },
    statusTriage() {
      const disposers = [
        installStyleSheet(PACKAGE_ID + '/session-triage', sessionTriageStyles()),
      ]
      const doc = typeof document === 'undefined' ? undefined : document
      const win = typeof window === 'undefined' ? undefined : window
      try {
        const controller = installSessionTriage({
          document: doc,
          window: win,
          storage: browserStorage,
          openSession: openSessionById,
          getLocale: getActiveLocale,
        })
        triageController = controller
        if (latestSources !== null) controller.update(latestSources)
        disposers.push(() => {
          if (triageController === controller) triageController = null
          controller.dispose()
        })
      } catch (error) {
        console.warn(`${LOG_PREFIX} status jump bar could not be installed; the sidebar keeps its current look`, error)
      }
      return () => {
        for (const dispose of disposers.reverse()) {
          try {
            dispose()
          } catch {
            // Already torn down with the document.
          }
        }
      }
    },
    tableTools() {
      const disposers = [
        installStyleSheet(PACKAGE_ID + '/table-tools', tableToolsStyles()),
        installStyleSheet(PACKAGE_ID + '/table-resize', tableResizeStyles()),
      ]
      const doc = typeof document === 'undefined' ? undefined : document
      const win = typeof window === 'undefined' ? undefined : window
      try {
        const dispose = installColumnResize({
          document: doc,
          window: win,
          memory: createColumnWidthMemory(),
        })
        if (typeof dispose === 'function') disposers.push(dispose)
      } catch (error) {
        console.warn(`${LOG_PREFIX} table column resize could not be installed; tables keep the renderer's layout`, error)
      }
      try {
        const dispose = installTableScrollbarHover({
          document: doc,
          window: win,
        })
        if (typeof dispose === 'function') disposers.push(dispose)
      } catch (error) {
        console.warn(`${LOG_PREFIX} table scrollbar hover animation could not be installed; the thumb keeps its resting inset`, error)
      }
      return () => {
        for (const dispose of disposers.reverse()) {
          try {
            dispose()
          } catch {
            // Already torn down with the document.
          }
        }
      }
    },
    cursorAnimation() {
      const disposers = [
        installStyleSheet(PACKAGE_ID + '/cursor-animation', cursorAnimationStyles()),
      ]
      const doc = typeof document === 'undefined' ? undefined : document
      const win = typeof window === 'undefined' ? undefined : window
      try {
        const dispose = installCursorAnimation({
          document: doc,
          window: win,
        })
        if (typeof dispose === 'function') disposers.push(dispose)
      } catch (error) {
        console.warn(`${LOG_PREFIX} cursor animation could not be installed; inputs keep their native caret`, error)
      }
      return () => {
        for (const dispose of disposers.reverse()) {
          try {
            dispose()
          } catch {
            // Already torn down with the document.
          }
        }
      }
    },
  }
  const featureDisposers = {}
  function reconcileFeatures() {
    for (const key of FEATURE_KEYS) {
      const enabled = state[key] !== false
      if (key === 'workspaceStatusTray') {
        if (workspaceTreeController !== null && typeof workspaceTreeController.setTrayEnabled === 'function') {
          workspaceTreeController.setTrayEnabled(enabled)
        }
        if (!enabled && previewController !== null && typeof previewController.close === 'function') {
          previewController.close()
        }
        continue
      }
      const mount = featureMounts[key]
      if (typeof mount !== 'function') continue
      if (enabled && featureDisposers[key] === undefined) {
        try {
          featureDisposers[key] = mount()
        } catch (error) {
          console.warn(`${LOG_PREFIX} feature ${key} could not be mounted`, error)
        }
      } else if (!enabled && featureDisposers[key] !== undefined) {
        try {
          featureDisposers[key]()
        } catch {
          // Already torn down with the document.
        }
        delete featureDisposers[key]
      }
    }
  }

  ctx.effect(() => () => {
    for (const key of Object.keys(featureDisposers)) {
      try {
        featureDisposers[key]()
      } catch {
        // Already torn down with the document.
      }
      delete featureDisposers[key]
    }
  }, 'everforest: feature toggles')

  // Reconcile once after the always-on layer and the workspace controller exist.
  reconcileFeatures()

  /** Apply every state-dependent layer after a local or Host-reported change. */
  function applyStateEffects() {
    applyLayer()
    reconcileFeatures()
  }

  // Keep the Settings page's "current" row in sync with DSH's Appearance and
  // font changes. `theme/change` also fires for font changes, so listeners must
  // stay idempotent: `notify` only invalidates the snapshot and re-renders.
  ctx.effect(() => {
    const off = ctx.on('theme/change', notify)
    return () => off?.()
  }, 'everforest: theme snapshot refresh')

  // Keep imperative sidebar controllers (workspace-tree aria-label, status
  // jump bar, folded-workspace hover preview) in sync when DSH switches
  // language live. `locale/change` fires before DSH updates `<html lang>`, so
  // pass `snapshot.active` directly into the controllers via `activeLocaleId`.
  ctx.effect(() => {
    const off = ctx.on('locale/change', (snapshot) => {
      activeLocaleId = snapshot && typeof snapshot === 'object' && typeof snapshot.active === 'string'
        ? snapshot.active
        : null
      refreshSidebarLocale()
    })
    return () => {
      activeLocaleId = null
      off?.()
    }
  }, 'everforest: locale refresh')

  // Keep every same-origin window on the same strengths. `localStorage` is
  // shared per origin, but each window holds its own copy in memory and the
  // browser only announces writes through `storage` events — which are never
  // delivered to the writing document. Without this listener a second window
  // keeps a stale copy, and the next card click there writes the stale value
  // back over the other window's choice (a silent lost update). The event also
  // fires with `key === null` when another window calls `clear()`.
  //
  // Since 0.3.0 the Host document is the authority across browsers, and this
  // listener stays for the two cases the broadcast cannot cover: same-origin
  // windows before the settings snapshot arrives, and a host with no settings
  // form at all (localStorage remains the whole store there).
  ctx.effect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined
    const onStorage = (event) => {
      if (event.key !== STORAGE_KEY && event.key !== null) return
      // Another window may have adopted a Host snapshot that predates this
      // window's in-flight write; keep the local optimistic choice until it
      // settles, then reconcile through the Host snapshot.
      if (writesInFlight > 0) return
      const next = readState()
      if (statesEqual(next, state)) return
      state = next
      applyStateEffects()
      notify()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      if (typeof window.removeEventListener === 'function') window.removeEventListener('storage', onStorage)
    }
  }, 'everforest: cross-window sync')

  // 2. Durable persistence through DSH's Host settings form.
  //
  // The form is addressed by the profile entry id (`ENTRY_ID`, a contract with
  // cordis.patch.yml) and is owned by the shared `dsh-client-ui-settings`
  // service. `ctx.inject` is intentionally soft: on a host without the service
  // the callback never fires and the plugin keeps working from localStorage;
  // declaring it in the module-level `inject` array would instead hold the
  // whole Client plugin pending forever.
  let form = null
  let seedCompleted = false
  let refusedWarned = false
  /**
   * User actions taken before the settings form was ready, in order. The form's
   * initial snapshot is asynchronous; without this queue a click in that window
   * would be silently dropped (or overwritten by the first adopt), which is the
   * one moment a user can reach the page faster than the Host. Each entry is
   * `{ kind: 'strength' }`, `{ kind: 'unset' }` or `{ kind: 'feature', key,
   * value }`; a reset supersedes every earlier queued action.
   */
  let queuedActions = null
  /**
   * Host mutations this Client has sent but whose answer has not settled.
   *
   * The form mirror only folds a write's answer when the promise resolves, so
   * while a write is in flight the snapshot still shows the *previous* document
   * (`user: {}` for a first choice). "Restore defaults" must not trust that
   * snapshot alone: it has to queue the `unset` behind the in-flight `set`,
   * otherwise the set lands afterwards and the reset is silently lost until the
   * user clicks again. The form controller serializes writes on its own, so
   * ordering is guaranteed once both are queued.
   */
  let writesInFlight = 0
  /**
   * A Host snapshot arrived while a local write was in flight. Every snapshot
   * published mid-sequence only describes the writes the Host has answered so
   * far; later user actions are still queued behind it. Adopting such an
   * intermediate value flips the just-toggled fields back until the next
   * answer arrives (~1s, the Host round trip), which reads as the switch
   * toggling itself. Defer adoption until the queue is empty instead.
   */
  let syncPending = false

  /** Mark one Host mutation as started; returns an idempotent settle callback. */
  function beginWrite() {
    writesInFlight += 1
    let settled = false
    return () => {
      if (settled) return
      settled = true
      writesInFlight = Math.max(0, writesInFlight - 1)
    }
  }

  /** Adopt the latest Host snapshot once the last in-flight user write settled. */
  function adoptAfterWrites() {
    if (writesInFlight > 0 || !syncPending) return
    syncPending = false
    syncFromHost()
  }

  /** A failed write leaves no adoption work behind once nothing is in flight. */
  function clearPendingSyncOnFailure() {
    if (writesInFlight === 0) syncPending = false
  }

  /** The form's current snapshot, or null while unbound/throwing. */
  function hostSnapshot() {
    if (form === null) return null
    try {
      const snapshot = form.getSnapshot()
      return snapshot !== null && typeof snapshot === 'object' ? snapshot : null
    } catch {
      return null
    }
  }

  function warnRefusedOnce() {
    if (refusedWarned) return
    refusedWarned = true
    console.warn(`${LOG_PREFIX} the Host refused the configuration write (another browser or a lock changed it); using the Host value`)
  }

  /**
   * Make a Host-reported state the current one and refresh the first-paint
   * cache. Writes the cache even when the state did not change: a fresh browser
   * profile that booted from the Host value needs a cache entry so its next
   * reload can paint before the Host payload is consulted.
   */
  function adoptHostState(hostState) {
    if (statesEqual(hostState, state)) {
      writeState(state)
      return
    }
    state = { ...hostState }
    writeState(state)
    applyStateEffects()
    notify()
  }

  /**
   * Send one atomic mutation to the Host document and settle its answer.
   *
   * A refusal (revision conflict from another browser, locked/higher-priority
   * patch layer) makes the controller re-read the document before it resolves
   * `false`; adopting that fresh snapshot is the correct recovery — the value
   * the Host never accepted must not stick locally.
   *
   * @param {Array<object>} ops - `set` / `unset` form operations.
   * @param {string} failureMessage - warning suffix when the wire call throws.
   */
  function writeToHost(ops, failureMessage) {
    const settle = beginWrite()
    try {
      Promise.resolve(form.mutate(ops))
        .then((accepted) => {
          settle()
          if (accepted) {
            adoptAfterWrites()
            return
          }
          warnRefusedOnce()
          syncFromHost()
        })
        .catch((error) => {
          settle()
          clearPendingSyncOnFailure()
          console.warn(`${LOG_PREFIX} ${failureMessage}`, error)
        })
    } catch (error) {
      settle()
      clearPendingSyncOnFailure()
      console.warn(`${LOG_PREFIX} ${failureMessage}`, error)
    }
  }

  /**
   * Whether the running Host's `Config` schema declares `key`.
   *
   * After a Client HMR reload (or when a newer Client runs against an older
   * Host), `snapshot.base` lists only the volatile fields the currently running
   * Host registered. Sending a `set` / `unset` for an undeclared feature key is
   * refused by the Host (which would otherwise trigger `syncFromHost()` and
   * snap the switch back to `true`). Keep such fields localStorage-backed until
   * the Host restarts with the updated schema.
   */
  function hostDeclaresFeature(snapshot, key) {
    if (snapshot === null || snapshot === undefined || typeof snapshot !== 'object') return false
    const base = snapshot.base
    if (base !== null && typeof base === 'object' && !Array.isArray(base) && Object.keys(base).length > 0) {
      return typeof base[key] === 'boolean' || typeof snapshot.value?.[key] === 'boolean'
    }
    return true
  }

  /** Keep only mutation ops whose target field the running Host schema knows. */
  function filterHostOps(snapshot, ops) {
    return ops.filter((op) => {
      const field = Array.isArray(op?.path) ? op.path[0] : undefined
      if (field === 'light' || field === 'dark') return true
      return isFeatureKey(field) && hostDeclaresFeature(snapshot, field)
    })
  }

  /** Resolve a Host snapshot into local state while preserving fields the Host does not declare yet. */
  function mergeHostSnapshotState(snapshot) {
    const resolved = stateFromHost(snapshot.value)
    for (const key of FEATURE_KEYS) {
      if (!hostDeclaresFeature(snapshot, key)) resolved[key] = state[key]
    }
    return resolved
  }

  /** Seed a pre-0.3.0 cache choice into the Host document (one-shot migration). */
  function seedHost(snapshot) {
    const ops = filterHostOps(snapshot, stateToFullSetOps(state))
    if (ops.length === 0) return
    const settle = beginWrite()
    try {
      Promise.resolve(form.mutate(ops, snapshot.revision))
        .then((accepted) => {
          settle()
          if (!accepted) syncFromHost()
          else adoptAfterWrites()
        })
        .catch((error) => {
          settle()
          clearPendingSyncOnFailure()
          console.warn(`${LOG_PREFIX} could not migrate the saved palette choice to the Host; localStorage keeps it`, error)
        })
    } catch (error) {
      settle()
      clearPendingSyncOnFailure()
      console.warn(`${LOG_PREFIX} could not migrate the saved palette choice to the Host; localStorage keeps it`, error)
    }
  }

  /** Persist the current state after a user choice, queueing it while not ready. */
  function persistChoice() {
    const snapshot = hostSnapshot()
    if (form === null || snapshot === null || snapshot.status !== 'ready') {
      queueAction({ kind: 'strength' })
      return
    }
    if (snapshot.writable === false) return
    writeToHost(stateToSetOps(state), 'the palette choice was not saved to the Host; it applies to this session')
  }

  /**
   * Persist one feature toggle as a single-field mutation, queueing it while the
   * form is still loading. Only the touched field is written, so a strength
   * change never pins the other switches in the profile patch. When the running
   * Host schema does not declare this switch yet (e.g. client HMR before a Host
   * restart), keep the choice in localStorage instead of sending a doomed write.
   */
  function persistFeature(key, value) {
    const snapshot = hostSnapshot()
    if (form === null || snapshot === null || snapshot.status !== 'ready') {
      queueAction({ kind: 'feature', key, value })
      return
    }
    if (snapshot.writable === false) return
    if (!hostDeclaresFeature(snapshot, key)) return
    const ops = featureSetOps(key, value)
    if (ops.length === 0) return
    writeToHost(ops, 'the feature switch was not saved to the Host; it applies to this session')
  }

  /** Clear the Host override after "restore defaults" so the row disappears. */
  function persistReset() {
    const snapshot = hostSnapshot()
    if (form === null || snapshot === null || snapshot.status !== 'ready') {
      queueAction({ kind: 'unset' })
      return
    }
    if (snapshot.writable === false) return
    // A still-in-flight `set` has not been folded into the mirror yet, so it
    // looks like "no user layer". Queueing the unset behind it is required:
    // the controller serializes writes, so the pair ends at the inherited
    // defaults instead of losing the reset to the later-committed set.
    if (!hasUserLayer(snapshot.user) && writesInFlight === 0) return
    const ops = filterHostOps(snapshot, stateToUnsetOps())
    if (ops.length === 0) return
    writeToHost(ops, 'the saved palette choice was not cleared on the Host; the local reset still applies')
  }

  /**
   * Record one user action while the form is loading. A reset supersedes the
   * actions queued before it; a strength write covers both strengths, and each
   * feature toggle covers its own field, so only the latest of each is kept.
   */
  function queueAction(action) {
    if (queuedActions === null) queuedActions = []
    if (action.kind === 'unset') {
      queuedActions = [action]
      return
    }
    if (action.kind === 'strength') {
      queuedActions = queuedActions.filter((entry) => entry.kind !== 'strength')
    } else if (action.kind === 'feature') {
      queuedActions = queuedActions.filter((entry) => !(entry.kind === 'feature' && entry.key === action.key))
    }
    queuedActions.push(action)
  }

  /** Apply every action queued while the form was still loading, in order. */
  function flushQueuedWrite(snapshot) {
    const actions = queuedActions
    queuedActions = null
    seedCompleted = true
    if (actions === null || snapshot.writable === false) return
    for (const action of actions) {
      if (action.kind === 'unset') {
        // `unset` is always queued first (a reset supersedes earlier actions),
        // so the only remaining reasons to send it are an existing Host user
        // layer or a write already in flight that will create one.
        if (hasUserLayer(snapshot.user) || writesInFlight > 0) {
          const ops = filterHostOps(snapshot, stateToUnsetOps())
          if (ops.length > 0) {
            writeToHost(ops, 'the saved palette choice was not cleared on the Host; the local reset still applies')
          }
        }
        continue
      }
      if (action.kind === 'feature') {
        if (!hostDeclaresFeature(snapshot, action.key)) continue
        const ops = featureSetOps(action.key, action.value)
        if (ops.length > 0) writeToHost(ops, 'the feature switch was not saved to the Host; it applies to this session')
        continue
      }
      writeToHost(stateToSetOps(state), 'the palette choice was not saved to the Host; it applies to this session')
    }
  }

  /**
   * Resolve the Host document into local state.
   *
   * Called on every form snapshot change (so a write in another browser is
   * adopted immediately) and once when the form binds. Precedence:
   *
   *  0. a local user choice was made before the snapshot existed → push it;
   *  1. a Host-stored choice is the authority → adopt it (both strengths);
   *  2. no Host choice yet but a real older cache choice exists (non-default
   *     strengths) → seed the Host once and keep the cached state;
   *  3. no Host choice and nothing worth seeding → adopt the Host's effective
   *     value (the shipped defaults).
   */
  function syncFromHost() {
    const snapshot = hostSnapshot()
    if (snapshot === null || snapshot.status !== 'ready') return
    if (queuedActions !== null) {
      flushQueuedWrite(snapshot)
      return
    }
    if (writesInFlight > 0) {
      // A snapshot describing only the writes the Host answered so far. Do
      // not adopt a half-applied document over the user's latest choices.
      syncPending = true
      return
    }
    // This snapshot is safe to adopt; any earlier deferred request is fulfilled.
    syncPending = false
    if (hasUserLayer(snapshot.user)) {
      seedCompleted = true
      adoptHostState(mergeHostSnapshotState(snapshot))
      return
    }
    if (!seedCompleted && shouldSeed(snapshot.user, readStoredState())) {
      seedCompleted = true
      seedHost(snapshot)
      return
    }
    seedCompleted = true
    adoptHostState(mergeHostSnapshotState(snapshot))
  }

  if (typeof ctx.inject === 'function') {
    try {
      ctx.inject(['configForms'], (formsCtx) => {
        let unsubscribe = null
        try {
          const bound = formsCtx.configForms.get(ENTRY_ID)
          form = bound
          if (typeof bound.subscribe === 'function') unsubscribe = bound.subscribe(syncFromHost)
          syncFromHost()
        } catch (error) {
          form = null
          console.warn(`${LOG_PREFIX} the Host settings form is unavailable; the palette choice stays localStorage-only`, error)
          return undefined
        }
        return () => {
          if (typeof unsubscribe === 'function') unsubscribe()
          form = null
        }
      })
    } catch (error) {
      console.warn(`${LOG_PREFIX} could not wait for the Host settings form; the palette choice stays localStorage-only`, error)
    }
  }

  // 3. Settings page stores the user's palette state: the per-scheme strength
  // choice. Writes update the local state and the first-paint cache
  // synchronously (so the choice survives a restart even when the Host write is
  // slow or refused), then go to the Host document as the durable,
  // cross-browser store — both fields in one mutation.
  function select(scheme, strength) {
    if (scheme !== 'light' && scheme !== 'dark') return
    if (!STRENGTHS.includes(strength)) return
    const next = { ...state, [scheme]: strength }
    const changed = !statesEqual(next, state)
    const schemeChanging = ctx.theme.getTheme().active.colorScheme !== scheme
    state = next
    writeState(state)
    if (schemeChanging) {
      // A card from the other scheme group is one spotlight: the token re-stack
      // for the clicked scheme is invisible until the scheme flips, so both the
      // re-stack and the Appearance write fit in one transition callback. When
      // View Transitions cannot run, `run` switches synchronously instead; no
      // other path colour-fades. The new scheme always grows out of the click
      // point; the old snapshot stays underneath (clipping the old frame
      // instead flashes the light page at teardown, see theme-spotlight.js).
      spotlight.run(() => {
        if (changed) applyStateEffects()
        ctx.theme.setTheme(scheme)
      })
    } else if (changed) {
      // Same-scheme strength change (soft / medium / hard): swap the tokens
      // instantly — the colour fade was removed on request (2026-10-24).
      applyStateEffects()
    }
    notify()
    persistChoice()
    // The Appearance preference is written inside the spotlight callback above
    // for a cross-scheme card; this is the durable Host-backed preference write
    // (shared by every authenticated browser, and `system` becomes a fixed
    // light/dark choice) — the Settings page copy says so.
  }

  function reset() {
    const next = createDefaultState()
    const changed = !statesEqual(next, state)
    state = next
    writeState(state)
    if (changed) applyStateEffects()
    notify()
    persistReset()
  }

  /**
   * Flip one feature switch (`src/features.js`): update the local state and the
   * first-paint cache synchronously, reconcile the mounted layers, notify the
   * Settings page and send the single-field mutation to the Host document.
   * @param {string} key - a key from `FEATURE_KEYS`.
   * @param {boolean} enabled
   */
  function setFeature(key, enabled) {
    if (!isFeatureKey(key) || typeof enabled !== 'boolean') return
    if (state[key] === enabled) return
    state = { ...state, [key]: enabled }
    writeState(state)
    applyStateEffects()
    notify()
    persistFeature(key, enabled)
  }

  /**
   * Write DSH's Appearance preference: `system` restores OS following, while
   * `light` / `dark` fix a side. This is the same global, Host-backed setting
   * DSH's own Appearance switch owns — the plugin does not store it separately.
   * `theme/change` refreshes the page, and calling `notify` as well keeps the
   * control responsive if a host does not emit on a no-op write.
   *
   * @param {string} preference - `system`, `light` or `dark`; anything else is ignored.
   */
  function setPreference(preference) {
    if (preference !== 'system' && preference !== 'light' && preference !== 'dark') return
    // `theme.setTheme` is wrapped for the spotlight, so a resolved scheme change
    // gets its reveal here (and DSH's own Appearance row gets the same one).
    try {
      ctx.theme.setTheme(preference)
    } catch (error) {
      console.warn(`${LOG_PREFIX} could not write the Appearance preference`, error)
      return
    }
    notify()
  }

  const store = {
    getSnapshot,
    subscribe,
    select,
    reset,
    setFeature,
    setPreference,
  }

  // 4. Settings page, locale dictionaries and the page stylesheet. These need
  // the optional `slots` / `locale` services. They are normally already present
  // when the module materializes (`ctx.get` is the sanctioned optional access,
  // and the returned proxy stays bound to this plugin's context so registrations
  // are disposed on unload). If a profile activates the UI services later, the
  // `ctx.inject` fallback waits for them instead of losing the page silently.
  //
  // The page is prepared once (dictionaries / stylesheet / component) and then
  // registered. `settingsUiMounted` is set only after registration returns: a
  // synchronous failure must leave it false, otherwise the `ctx.inject`
  // fallback below is skipped and this session never gets the page.
  let settingsUiMounted = false
  let settingsUiPrepared = false
  let settingsUiSection = null
  const setupSettingsUi = () => {
    if (settingsUiMounted) return
    const locale = ctx.get('locale')
    const slots = ctx.get('slots')
    if (!locale || !slots) return

    if (!settingsUiPrepared) {
      ctx.effect(() => locale.register(NS, LOCALES), 'everforest: dictionaries')
      try {
        const snapshot = typeof locale.getLocale === 'function' ? locale.getLocale() : null
        if (snapshot && typeof snapshot.active === 'string' && snapshot.active !== activeLocaleId) {
          activeLocaleId = snapshot.active
          refreshSidebarLocale()
        }
      } catch {
        // Optional snapshot read; `<html lang>` fallback stays active.
      }
      const t = locale.bind(NS)

      // A plain `<style data-plugin>` element: the model-authored `styles.insert`
      // helper does not exist for installed bundles. Removing it in the cleanup
      // keeps unload clean.
      mountStyleSheet(PACKAGE_ID, SETTINGS_STYLES, 'everforest: settings styles')

      const Section = createSettingsComponent({
        React,
        h,
        palette: { DEFAULT_STATE, FOREGROUNDS, RAMPS, STRENGTHS },
      })
      const options = {
        name: 'settings.section',
        id: ENTRY_ID,
        order: 25,
        label: () => t('nav.title'),
        locale: NS,
        inject: () => ({ t, store }),
      }
      // The plugin detail page's Settings tab renders a bundle's own
      // configuration page. Without this registration that tab has no inline
      // phase: the `settings.section` entry is claimed by our single row
      // (`everforest`, module `dsh-everforest`), which only adds the row's
      // "Configure" control. Show the same component in both places.
      const bundleOptions = {
        name: 'plugins.bundle.config',
        key: PACKAGE_ID,
        locale: NS,
        inject: () => ({ t, store, embedded: true }),
      }
      settingsUiSection = { options, bundleOptions, Section }
      settingsUiPrepared = true
    }

    // Registration is the last fallible step: only a success here counts as
    // mounted, so a throw keeps the retry path open.
    slots.inject('settings.section', () => slots.register(settingsUiSection.options, settingsUiSection.Section))
    settingsUiMounted = true

    // Official nav-icon slot (DSH 0.2.2+): the registration id must equal the
    // settings section id, so the shell swaps its gear for the pine on our row
    // (`src/nav-icon.js`). Older hosts never declare the slot, so their rows
    // keep the default gear and the theme still works.
    const SettingsNavIcon = createSettingsNavIcon({ h })
    ctx.effect(
      () => slots.inject(NAV_ICON_SLOT, () => slots.register(
        { name: NAV_ICON_SLOT, id: ENTRY_ID, order: 25 },
        SettingsNavIcon,
      )),
      'everforest: settings nav icon',
    )

    // DSH 0.4+ inlines a bundle's own configuration page in the plugin
    // detail page's Settings tab. `slots.inject` waits while the Plugins
    // page has not declared the slot yet; hosts without it simply keep the
    // Settings entry. The row-level claim of `settings.section` stays as is.
    try {
      slots.inject('plugins.bundle.config', () => slots.register(
        settingsUiSection.bundleOptions,
        settingsUiSection.Section,
      ))
    } catch (error) {
      console.warn(`${LOG_PREFIX} plugin page settings registration failed; Settings → Everforest is still available`, error)
    }
  }

  try {
    setupSettingsUi()
  } catch (error) {
    console.warn(`${LOG_PREFIX} settings UI setup failed; the theme still applies`, error)
  }
  if (!settingsUiMounted && typeof ctx.inject === 'function') {
    try {
      ctx.inject(['slots', 'locale'], () => {
        try {
          setupSettingsUi()
        } catch (error) {
          console.warn(`${LOG_PREFIX} settings UI setup failed after services arrived`, error)
        }
      })
    } catch (error) {
      console.warn(`${LOG_PREFIX} could not wait for slots/locale; the Settings page is skipped`, error)
    }
  } else if (!settingsUiMounted) {
    console.warn(`${LOG_PREFIX} slots/locale are unavailable; the Settings page is skipped (the theme still applies)`)
  }
// @dev-only:start

  // 6. Development-only debug panel. The whole block — and the
  // `src/dev-panel.js` module it imports — exists only in the `--dev` bundle
  // (`npm run build:dev`); the production build strips both from `client.js`,
  // so a published artifact carries neither the panel code nor its DOM. The
  // panel mounts into the frame-wide `shell.overlay` slot (a click-through
  // floating layer owned by the shell) and reuses the same `store` as the
  // Settings page, so it stays in sync with it, the Host document and every
  // other browser of the profile.
  const setupDevPanel = () => {
    const devSlots = ctx.get('slots')
    if (!devSlots) return
    const DevPanel = createDevPanel({ React, h, store })
    const register = () => devSlots.register(
      { name: 'shell.overlay', id: 'everforest-dev', order: 100 },
      DevPanel,
    )
    ctx.effect(() => {
      const dispose = devSlots.inject('shell.overlay', register)
      return () => dispose?.()
    }, 'everforest: dev panel')
  }
  try {
    if (ctx.get('slots')) setupDevPanel()
    else if (typeof ctx.inject === 'function') ctx.inject(['slots'], () => setupDevPanel())
  } catch (error) {
    console.warn(`${LOG_PREFIX} dev panel setup failed; the theme still applies`, error)
  }
// @dev-only:end

  // 5. Cheap upgrade guard: if DSH renamed its token sheets, warn once instead
  // of failing. The override layer degrades to native colors for missing names.
  function runSelfCheck() {
    if (typeof document === 'undefined' || !document.body) return
    const computed = getComputedStyle(document.body)
    const missing = SELF_CHECK_TOKENS.filter((token) => computed.getPropertyValue(token).trim() === '')
    if (missing.length > 0) {
      console.warn(
        `${LOG_PREFIX} ${missing.length} DSH theme token(s) did not resolve; this DSH version may have `
        + `renamed them, so those surfaces keep native colors: ${missing.join(', ')}`,
      )
    }
  }

  ctx.effect(() => {
    const timer = setTimeout(runSelfCheck, 0)
    return () => clearTimeout(timer)
  }, 'everforest: token self-check')
}
