// Everforest ink for the "running" spinner of a DSH workspace session row.
//
// 2026-11-18 user request (crop of the sidebar: two rows, each preceded by the
// grey ring, red box around the slot): 「没有选中，正在进行的对话，前面的转圈的
// icon，帮我改成主题绿色试试，dark和light都改」. The titles of those rows already
// carry the text green with the glare (`src/running-title.js`), so the row's
// leading ring was the last neutral glyph on an otherwise green row.
//
// Surface: the row's leading slot renders ui-primitives' `StateDot(state="ongoing")`
// while the Session is live. Through 0.2.2-rc.5 that was an `<svg data-state="ongoing"
// class="_spinner_…">` whose `color` fed two `stroke: currentColor` circles; 0.3.0-rc.1
// replaced it with an HTML ring — `<span class="…spinner" data-state="ongoing">`
// wrapping `spinnerTrack` / `spinnerRotor` / `spinnerClip` / `spinnerArc` spans,
// painted with `border: … solid currentColor` (`StateDot.tsx` / `StateDot.module.css`,
// and its own rule still sets `color: var(--dsw-alias-label-tertiary)` once on the
// root). Re-pointing `color` recolours ring and arc on both markups, so this sheet
// keeps doing exactly one thing — no `border`, no `stroke-width`, no animation:
// DSH keeps owning the geometry.
//
// The ink is the palette *text* green `green` — the same colour as the running
// title's resting green (`src/running-title.js`) and the workspace folder names
// (`src/workspace-labels.js`), and the same role split the palette review settled
// on: `statusline1` for selected / accent *surfaces*, `fg.green` for *content*
// colouring. The lighter `statusline1` would also be a step DOWN in the light
// schemes (`#93B259` at 1.94–2.21:1, the ring is small), while the text green
// keeps the row reading as one green unit.
//
// Measured on the sidebar fill (the row's own background): dark 5.00–6.17:1,
// light 2.35–2.68:1. In the light schemes that is the palette's ceiling — the
// neutral `label-tertiary` ring it replaces sat at 2.33–2.65:1, so this change
// is a hue swap at equal-or-better contrast, not a legibility trade (the floor is
// pinned in `docs/reference/contrast.md` §2o, G25, and the gate also refuses a
// green that would come out weaker than the neutral it replaced).
//
// The selected row is deliberately excluded: there the row is the solid
// `statusline1` band and the whole leading slot is already painted with the canvas
// ink (`src/active-session.js`, 2026-11-08 「整块高亮的时候，前面这个转圈的图标
// 显示不明显」) — a green ring on a green band would vanish again. Semantic dots
// (`warning` / `done` / `error`) never match the anchor: this rule only targets
// the `ongoing` spinner, whose colour is a neutral, not a state hue.
//
// Always-on and independent of the color mode, like every other piece of
// navigation chrome: the row's state is not markdown content. The anchor is
// DSH's own contract — the session row (`src/running-title.js`'s
// `RUNNING_SESSION_ROW`, itself built from `[role="treeitem"]` +
// `data-row-key^="session:"` + `[data-state="ongoing"]` + `:not([aria-selected])`)
// plus the real `svg[data-state="ongoing"]` markup — never the hashed
// CSS-module class.

import { DEFAULT_STATE, SCHEMES, resolvePalette } from './palette.js'
import { buildVariantRoles, cssRule, schemeRoleFor, schemeScope } from './css-utils.js'
import { RUNNING_SESSION_ROW } from './running-title.js'

/**
 * The running spinner of an unselected session row: whatever element
 * `StateDot(state="ongoing")` renders inside the row's leading slot — the
 * `<svg data-state="ongoing">` of 0.2.x and the `<span … data-state="ongoing">`
 * ring of 0.3.0-rc.1 both match, so the qualifier is the data attribute only
 * (2026-12-13: the old `svg[…]` selector went dead on rc.1 and the ring stayed
 * neutral grey). The row anchor is shared with the running-title glare so the
 * title and the ring can never cover different rows.
 */
export const RUNNING_SPINNER = `${RUNNING_SESSION_ROW} [data-state="ongoing"]`

/** One rule per scheme: a single `color` declaration (the ink is strength-invariant). */
export const RUNNING_SPINNER_RULES_PER_SCHEME = 1

/**
 * Measured floor of the light schemes: the text green on the cream sidebar is
 * 2.35–2.68:1 — the same palette ceiling the folder names and the running title
 * already carry (G18 / G24), and a hair better than the `label-tertiary` ring it
 * replaces (2.33–2.65:1).
 */
export const RUNNING_SPINNER_LIGHT_CONTRAST = 2.3

/**
 * Floor of the dark schemes: the same green is a real WCAG AA pair on the dark
 * sidebar (5.00–6.17:1), and the neutral ring it replaces was 3.39–4.19:1 there.
 */
export const RUNNING_SPINNER_DARK_CONTRAST = 4.5

/**
 * How far the new green may undercut the neutral `label-tertiary` ring it
 * replaces before the gate fails. The light schemes end up marginally *better*
 * (2.35 vs 2.33 on light·soft); the tolerance only absorbs the palette's own
 * rounding, so a future palette drag that makes the ring genuinely fainter than
 * today's grey still fails.
 */
export const RUNNING_SPINNER_NEUTRAL_TOLERANCE = 0.02

/**
 * The ring colour of one variant: the palette text green, untouched.
 * @param {'light' | 'dark'} scheme
 * @param {'hard' | 'medium' | 'soft'} strength
 * @returns {string} opaque `#RRGGBB`.
 */
function runningSpinnerFor (scheme, strength) {
  return resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme].fg.green
}

/**
 * The six ring colours, keyed by `${scheme}-${strength}`.
 * @returns {Record<string, string>} keyed `light-hard` … `dark-soft`.
 */
export function runningSpinnerRoles () {
  return buildVariantRoles(runningSpinnerFor)
}

/**
 * The complete running-spinner stylesheet: two scheme rules (one per scheme,
 * since the text green is shared across `hard` / `medium` / `soft`).
 * @returns {string}
 */
export function runningSpinnerStyles () {
  const roles = runningSpinnerRoles()
  return SCHEMES
    .map((scheme) => cssRule(
      `${schemeScope(scheme)} ${RUNNING_SPINNER}`,
      [['color', schemeRoleFor(roles, scheme)]]
    ))
    .join('\n\n')
}
