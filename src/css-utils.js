// Shared CSS scope, variable-block and DSH anchor helpers for the always-on
// chrome stylesheets.
//
// Keeps one copy of the variant/scheme selector builders, the 6-variant role
// iterator and the centralised DSH host-selector registry so individual chrome
// modules do not duplicate `scopeFor` or repeat full selector lists 6 times.

import { SCHEMES, STRENGTHS } from './palette.js'
import { COLOR_MODE_ATTRS, COLOR_MODE_ON } from './color-mode.js'

/**
 * Centralised registry of DSH host selectors (data-attribute contracts and
 * stable CSS-module local-name fragments) referenced across the chrome sheets.
 * Keeping them in one table makes DSH-upgrade audits a single scan instead of
 * hunting across a dozen files.
 */
export const DSH_ANCHORS = Object.freeze({
  sessionRow: '[role="treeitem"][data-row-key^="session:"]',
  workspaceRow: '[role="treeitem"][data-row-key^="workspace:"]',
  settingsModal: '[data-shortcut-modal="settings"]',
  sidebarSlot: '[data-slot="sidebar"]',
  conversationScroll: '[data-conversation-scroll]',
  chatFlowKey: '[data-chat-flow-key]',
  disclosureRow: '[data-disclosure-row]',
  processActivity: '[data-process-activity]',
  turnProcess: '[data-turn-process]',
  compactMarkdown: '[data-markdown-variant="compact"]',
  questionKey: '[data-question-key]',
  questionOptionRow: '[data-option-row]',
  questionReply: '[data-question-reply]',
  quotePreview: '[data-quote-preview]',
  pluginUpdate: '[data-plugin-update]',
  homeWhale: 'canvas[data-home-whale]',
  // Stable CSS-module local-name fragments (hashed prefixes are never pinned).
  sessionTime: '[class*="_time"]',
  sessionPinIndicator: '[class*="_pinIndicator"]',
  sessionIconButton: '[class*="_iconButton"]',
  projectText: '[class*="projectText"]',
  folderActive: '[class*="folderActive"]',
  sessionTitle: 'span[class*="title"]',
  marqueeTravel: '[class*="travel"]',
  hoverContent: '[class*="hoverContent"]',
  heroHeadline: '[class*="headline"]',
  heroFishHitbox: '[class*="fishHitbox"]',
  heroFish: '[class*="fish"]',
  turnMarkBusy: '[class*="markBusy"]',
  turnMarkUnloaded: '[class*="markUnloaded"]',
  checkbox: '[class*="_checkbox"]',
  checkboxChecked: '[class*="_checkboxChecked"]',
  acknowledgement: '[class*="_acknowledgement"]',
  userStack: '[class*="_userStack"]',
  bubble: '[class*="_bubble"]',
  bubbleWidth: '[class*="_bubbleWidth"]',
  bubbleFitted: '[class*="_fitted"]',
  bubbleLines: '[class*="_lines"]',
  fileLink: '[class*="fileLink"]',
  menuSelected: '[class*="selected"]',
  menuCheck: '[class*="check"]',
})

/**
 * Shared prefix for always-on chrome element rules. Requiring both strength
 * attributes on `<html>` keeps every chrome rule inert when the plugin's
 * attributes are absent and preserves `(0,2,2)` base specificity without
 * coupling chrome sheets to `data-everforest-color-mode`.
 *
 * Both attributes are required on purpose: `applyStateAttributes()` always
 * writes or removes them as a pair, so a partial write (only the active
 * scheme's attribute) would now leave every chrome sheet inert. That failure
 * mode is deliberate — half-painted chrome on a non-Everforest document is
 * worse than no chrome.
 */
export const CHROME_SCOPE = `html[${COLOR_MODE_ATTRS.light}][${COLOR_MODE_ATTRS.dark}] body`

/**
 * One variant's scope: the strength attribute the token layer writes on `<html>`
 * plus DSH's own dark-theme flag on `<body>`.
 * @param {'light' | 'dark'} scheme
 * @param {'hard' | 'medium' | 'soft'} strength
 * @param {{ colorMode?: boolean }} [options]
 * @returns {string}
 */
export function variantScope (scheme, strength, options = {}) {
  const root = options.colorMode === true ? COLOR_MODE_ON : 'html'
  return scheme === 'dark'
    ? `${root}[${COLOR_MODE_ATTRS.dark}="${strength}"] body[data-ds-dark-theme]`
    : `${root}[${COLOR_MODE_ATTRS.light}="${strength}"] body:not([data-ds-dark-theme])`
}

/**
 * Scheme-only scope for colours that depend solely on `light` vs `dark`
 * (`FOREGROUNDS` is shared across `hard` / `medium` / `soft`). Carries the
 * scheme's `data-everforest-*` attribute on `<html>` so rules stay inert if
 * the theme attributes are absent.
 * @param {'light' | 'dark'} scheme
 * @returns {string}
 */
export function schemeScope (scheme) {
  return scheme === 'dark'
    ? `html[${COLOR_MODE_ATTRS.dark}] body[data-ds-dark-theme]`
    : `html[${COLOR_MODE_ATTRS.light}] body:not([data-ds-dark-theme])`
}

/** Structural equality check for flat role values (primitives or plain objects). */
function roleValuesEqual (left, right) {
  if (Object.is(left, right)) return true
  if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object') return false
  const leftKeys = Object.keys(left)
  const rightKeys = Object.keys(right)
  if (leftKeys.length !== rightKeys.length) return false
  for (const key of leftKeys) {
    if (!Object.prototype.hasOwnProperty.call(right, key)) return false
    if (!roleValuesEqual(left[key], right[key])) return false
  }
  return true
}

/**
 * Read the single scheme-level role value after asserting all `STRENGTHS` for
 * `scheme` agree. Fails loudly if a future colour tweak makes a role depend on
 * contrast strength (which must use `variantVarBlocks` instead).
 * @template T
 * @param {Record<string, T>} roles
 * @param {'light' | 'dark'} scheme
 * @returns {T}
 */
export function schemeRoleFor (roles, scheme) {
  const baseline = roles[`${scheme}-${STRENGTHS[0]}`]
  for (let index = 1; index < STRENGTHS.length; index += 1) {
    const strength = STRENGTHS[index]
    const candidate = roles[`${scheme}-${strength}`]
    if (!roleValuesEqual(baseline, candidate)) {
      throw new Error(
        `schemeRoleFor: ${scheme}-${strength} differs from ${scheme}-${STRENGTHS[0]}; use variantVarBlocks() for strength-dependent roles`
      )
    }
  }
  return baseline
}

/**
 * Build a `{ 'light-hard': ..., ..., 'dark-soft': ... }` role map from one
 * per-variant resolver.
 * @template T
 * @param {(scheme: 'light' | 'dark', strength: 'hard' | 'medium' | 'soft') => T} resolveOne
 * @returns {Record<string, T>}
 */
export function buildVariantRoles (resolveOne) {
  const roles = {}
  for (const scheme of SCHEMES) {
    for (const strength of STRENGTHS) {
      roles[`${scheme}-${strength}`] = resolveOne(scheme, strength)
    }
  }
  return roles
}

/**
 * Format one CSS rule from a selector (or selector list) and declaration pairs.
 * @param {string | string[]} selectors
 * @param {Array<[string, string | number]>} declarations
 * @returns {string}
 */
export function cssRule (selectors, declarations) {
  const header = Array.isArray(selectors) ? selectors.join(',\n') : selectors
  const body = declarations.map(([property, value]) => `  ${property}: ${value};`).join('\n')
  return `${header} {\n${body}\n}`
}

/**
 * Emit six variant custom-property blocks (one per scheme × strength).
 * @template T
 * @param {Record<string, T>} roles
 * @param {(role: T, scheme: 'light' | 'dark', strength: 'hard' | 'medium' | 'soft') => Array<[string, string | number]>} declarationsOf
 * @param {{ colorMode?: boolean }} [options]
 * @returns {string[]}
 */
export function variantVarBlocks (roles, declarationsOf, options = {}) {
  return SCHEMES.flatMap((scheme) => STRENGTHS.map((strength) => {
    const scope = variantScope(scheme, strength, options)
    return cssRule(scope, declarationsOf(roles[`${scheme}-${strength}`], scheme, strength))
  }))
}

/**
 * Emit two scheme custom-property blocks (`light` and `dark`) for roles whose
 * values do not vary across contrast strengths (enforced via `schemeRoleFor`).
 * @template T
 * @param {Record<string, T>} roles
 * @param {(role: T, scheme: 'light' | 'dark') => Array<[string, string | number]>} declarationsOf
 * @returns {string[]}
 */
export function schemeVarBlocks (roles, declarationsOf) {
  return SCHEMES.map((scheme) => {
    const scope = schemeScope(scheme)
    return cssRule(scope, declarationsOf(schemeRoleFor(roles, scheme), scheme))
  })
}
