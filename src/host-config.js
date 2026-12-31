/**
 * Host-side durable configuration for dsh-everforest.
 *
 * The palette choice (`light` = Hard/Medium/Soft, `dark` = Hard/Medium/Soft)
 * used to live only in the browser's `localStorage`, so switching browsers or
 * opening the Web host on a fresh random port lost it. Since 2026-12-31 the
 * three feature toggles (`src/features.js`) are durable the same way: one flat
 * volatile boolean per switch, default `true`. The active profile's
 * `cordis.patch.yml` gets a row
 *
 *     - id: everforest
 *       name: dsh-everforest
 *       config: { light: hard, dark: soft, tableTools: true }
 *
 * and every authenticated browser of that profile reads it back through the
 * Client `ctx.configForms` service.
 *
 * Until 2026-10-24 the schema also carried an experimental `colorMode` boolean.
 * Color mode is now a default feature with no switch (docs/design.md §13), so
 * the field is gone from this schema and from every write: an older profile
 * patch that still contains `colorMode` keeps validating (schemastery accepts
 * unknown keys), the value is simply ignored, and the next strength write
 * leaves the stale key in place instead of rewriting the document.
 *
 * The mechanism is the official one (`dsh-settings` scans active profile
 * entries for a `Config` schema and projects its **volatile** fields into a
 * form keyed by the entry id; `dsh-client-ui-settings` exposes
 * `configForms.get(entryId)` to the Client, and `dsh-config-editor` persists
 * writes into the profile patch). The Host half never reads the form itself:
 * its only jobs are to declare the schema and to serve the current values to
 * the first-paint boot row, which is why `hostState()` reads the volatile
 * references with `.get()` at emit time.
 *
 * `ENTRY_ID` is a contract with `cordis.patch.yml`: the Client can only address
 * the form by the profile entry id, so renaming the patch row without renaming
 * this constant silently degrades the plugin to localStorage-only. A test pins
 * the two together.
 *
 * `.volatile()` is what tells the settings service the fields are live-editable
 * without a plugin remount: the Loader commits new values into the running
 * references in place, and the boot row re-reads them on every index render.
 * It must be marked on the leaf fields, never on an object that also marks its
 * children: schemastery rejects volatile-inside-volatile. The capability guard
 * keeps module evaluation safe on a host whose schemastery predates
 * `volatile()` (3.18.3): such a host simply projects no form and the Client
 * falls back to `localStorage`.
 *
 * `strengthSchema()` builds a fresh node per call: in schemastery 3.18.5
 * `.volatile()` returns a marked view and leaves the receiver's own metadata
 * alone, but a marked node still must not be reused for a schema that is
 * supposed to stay plain (a legacy/plain schema and the live `Config` are never
 * mixed here).
 *
 * The `@deepseek-ai/schemastery` import is resolved by the DSH Host at runtime
 * from its own installation. It is deliberately **not** a package dependency
 * (that would install a second instance); the repository declares it as a
 * devDependency so `node --test` can exercise the real schema here.
 */
import Schema from '@deepseek-ai/schemastery'

import { DEFAULT_STATE, STRENGTHS } from './palette.js'
import { FEATURE_DEFAULTS, FEATURE_KEYS, normalizeFeatures } from './features.js'

/**
 * Profile entry id that owns this plugin and therefore the settings form's
 * namespace. MUST stay in sync with the `id` in `cordis.patch.yml`.
 */
export const ENTRY_ID = 'everforest'

/** The two color schemes, in token-layer order. */
export const SCHEMES = ['light', 'dark']

/**
 * One live-editable strength field.
 *
 * A fresh node per call: `.volatile()` returns a marked node (and a node that
 * carries the mutable mark must not be reused where a plain schema is
 * expected), so the two scheme fields are always built independently.
 *
 * @param {string} fallback - shipped default for this scheme.
 * @returns {import('@deepseek-ai/schemastery').Schema} the field schema.
 */
function strengthSchema (fallback) {
  const node = Schema.union([...STRENGTHS]).default(fallback)
  return typeof node.volatile === 'function' ? node.volatile() : node
}

/**
 * One live-editable feature toggle.
 *
 * A fresh node per call, from the same reason as `strengthSchema()`: the
 * volatile mark is a view on the node, never shared between fields. The
 * switches stay flat top-level fields (not nested under a `features` object)
 * because schemastery rejects a volatile field inside a volatile object, and
 * the settings form's mutation paths (`['tableTools']`, …) stay one segment.
 *
 * @param {boolean} fallback - shipped default for this switch.
 * @returns {import('@deepseek-ai/schemastery').Schema} the field schema.
 */
function flagSchema (fallback) {
  const node = Schema.boolean().default(fallback)
  return typeof node.volatile === 'function' ? node.volatile() : node
}

/**
 * Host `Config`: the durable state — one volatile strength per scheme plus one
 * volatile boolean per feature switch (`src/features.js`), all flat top-level
 * fields so the settings form's mutation paths stay one segment.
 *
 * The Loader validates a hand-edited profile patch against this schema. A cold
 * start (or remount) with an invalid value fails to activate the entry — the
 * same behavior as any built-in plugin — while a volatile-only edit on a
 * running Host is rejected by the Loader with a warning and keeps the previous
 * values. Either way the shipped defaults below are the only legal starting
 * point, and the boot row only ever embeds enum members.
 */
export const Config = Schema.object({
  light: strengthSchema(DEFAULT_STATE.light),
  dark: strengthSchema(DEFAULT_STATE.dark),
  ...Object.fromEntries(FEATURE_KEYS.map((key) => [key, flagSchema(FEATURE_DEFAULTS[key])])),
})

/**
 * Read the current values out of a parsed `apply(ctx, config)` argument.
 *
 * Volatile fields arrive as references that the Loader updates in place when
 * the profile patch changes, so this must be called at use time (each
 * `webserver/index-inject` emit) rather than once in `apply`. Values are
 * validated against the supported set again: `Config` already enforces it, but
 * the boot row is a security-sensitive string and must never embed anything
 * outside the enum.
 *
 * @param {unknown} config - the parsed config passed to `apply`, if any.
 * @returns {{ light: string, dark: string, workspaceStatusTray: boolean, tableTools: boolean, codeColoring: boolean }} a fresh, validated record.
 */
export function hostState (config) {
  const state = { light: DEFAULT_STATE.light, dark: DEFAULT_STATE.dark, ...FEATURE_DEFAULTS }
  if (config === null || typeof config !== 'object') return state
  const read = (field) => {
    try {
      return field !== null && typeof field === 'object' && typeof field.get === 'function'
        ? field.get()
        : field
    } catch {
      return undefined
    }
  }
  for (const scheme of SCHEMES) {
    const value = read(config[scheme])
    if (typeof value === 'string' && STRENGTHS.includes(value)) state[scheme] = value
  }
  for (const key of FEATURE_KEYS) {
    const value = read(config[key])
    if (typeof value === 'boolean') state[key] = value
  }
  // Booleans are the only thing that can reach the boot script; anything the
  // loader / a hand-edited patch put elsewhere stays at the shipped default.
  Object.assign(state, normalizeFeatures(state))
  return state
}
