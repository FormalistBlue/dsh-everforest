/**
 * Feature toggles for dsh-everforest (single source of truth).
 *
 * Every switch is a boolean that defaults to `true` (the shipped look) and is
 * persisted three ways, all driven from `FEATURE_KEYS` / `FEATURE_DEFAULTS`:
 *
 *  - the Host `Config` schema (`src/host-config.js`): one flat volatile boolean
 *    per key, live-editable through DSH's settings form;
 *  - the browser `localStorage` cache (`src/state.js`) and the first-paint boot
 *    hint (`index.js` / `src/durable.js`);
 *  - the Settings page switches (`src/settings-page.js`).
 *
 * The five switches currently exposed:
 *
 *  - `workspaceStatusTray`: the per-state count tray on folded Workspace rows.
 *    Off hides the whole indicator — tray, fallback state dot and total — while
 *    the folded-row state fills, the current-path highlight and the running
 *    session-row paint stay (src/workspace-tree.js).
 *  - `workspaceTreeGuides`: subtle 1px vertical indent guides for nested
 *    Workspaces and their Sessions in the Workspace Tree, highlighting the
 *    currently open Session's ancestor path without thickening
 *    (src/workspace-guides.js). Off removes the guides cleanly.
 *  - `statusTriage`: the global status jump bar above the sidebar's Workspace
 *    browser (A1, src/session-triage.js). Off removes the bar.
 *  - `tableTools`: the whole Markdown table treatment — header band / zebra /
 *    row hover fills, the table frame and column hairlines, header type step,
 *    the 10px scrollbar track with its hover animation, and the draggable
 *    column widths with their memory. Off restores DSH's native tables.
 *  - `cursorAnimation`: smooth four-corner spring cursor animation
 *    with elastic trail across all editable single-line and multi-line inputs
 *    (src/cursor-animation.js). Off restores every input's native caret.
 *
 * The folded-Workspace hover preview (A2, src/workspace-preview.js) and the
 * code colouring (the code tokens of src/tokens.js plus the CodeMirror
 * file-preview syntax sheet) are always provided: they have no switch, and a
 * legacy `islandPreview` / `codeColoring` value in a cache or profile patch is
 * ignored.
 *
 * The module is pure data + pure functions: it is imported by the Host half
 * (shipped files whitelist), the bundled Client half and plain `node --test`.
 */

/** Switches in Settings-page order, with their shipped defaults. */
export const FEATURE_DEFAULTS = Object.freeze({
  workspaceStatusTray: true,
  workspaceTreeGuides: true,
  statusTriage: true,
  tableTools: true,
  cursorAnimation: true,
})

/** Every feature key, in Settings-page order. */
export const FEATURE_KEYS = Object.freeze(Object.keys(FEATURE_DEFAULTS))

/** Whether `key` names a known feature switch. */
export function isFeatureKey(key) {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(FEATURE_DEFAULTS, key)
}

/**
 * Normalize arbitrary input into a complete feature record.
 *
 * Each key is validated independently: only a real boolean is kept, anything
 * else (missing, inherited, non-boolean, a hostile value) falls back to the
 * shipped default. Missing keys are therefore the defaults, which is what keeps
 * an older cache payload / profile patch (written before the switch existed)
 * rendering the shipped look. Pure: never mutates the input, always returns a
 * new object.
 *
 * @param {unknown} raw
 * @returns {Record<string, boolean>}
 */
export function normalizeFeatures(raw) {
  const source = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const features = {}
  for (const key of FEATURE_KEYS) {
    features[key] = typeof source[key] === 'boolean' ? source[key] : FEATURE_DEFAULTS[key]
  }
  return features
}

/**
 * Compare two feature records on every switch (missing fields count as defaults).
 * @param {unknown} a
 * @param {unknown} b
 * @returns {boolean}
 */
export function featuresEqual(a, b) {
  const left = normalizeFeatures(a)
  const right = normalizeFeatures(b)
  for (const key of FEATURE_KEYS) {
    if (left[key] !== right[key]) return false
  }
  return true
}

/**
 * Whether a feature record is exactly the shipped defaults (no real choice).
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isDefaultFeatures(raw) {
  const features = normalizeFeatures(raw)
  for (const key of FEATURE_KEYS) {
    if (features[key] !== FEATURE_DEFAULTS[key]) return false
  }
  return true
}
