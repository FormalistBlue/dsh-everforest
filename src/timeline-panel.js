// Everforest accent for DSH 0.3.0-rc.1's timeline panel (the 「时间线」 sidebar
// added in 0.3.0-rc.1: the task tree / interval-report pane and the progress
// dock above the composer).
//
// 2026-12-13 user report (crop of the 报告 tab and the rollup header):
// 「新增的时间线侧边栏，这些蓝色应该改成主题绿色。」 Two elements were blue and
// they come from two different tokens of `dsh-timeline`'s own
// `src/client/timeline.css`:
//
//   1. `--dsw-alias-link` — the selected tab label (`.timeline-tabs > button
//      [aria-selected=true] { color }`), its 2px underline (`::after` paints
//      `currentColor`), the "now" line / label (`.timeline-now`), the pressed
//      playback button (`.timeline-task-action[aria-pressed=true]`), the
//      `add-level` hover, and every focus ring the sheet draws itself
//      (`outline: 2px solid var(--dsw-alias-link)`), plus `.timeline-dock`'s own
//      focus rings. Under Everforest `--dsw-alias-link` is the palette blue
//      (`fg.blue`, `#3A94C5` / `#7FBBB3`) — the same ink the theme uses for
//      markdown and file links, which is why this sheet recolours the token
//      *inside the panel only* instead of re-pointing it globally.
//   2. `--dsw-alias-chart-messages` — a report's level-0 marker
//      (`.dsh-timeline [data-level="0"] { --timeline-level }`), which is the 3px
//      top border of the rollup page (`.timeline-summary:has(.timeline-detail-header)
//      { border-top: 3px solid var(--timeline-level) }`), the level dots and the
//      tinted report links. DSH maps it to `--dsw-static-blue-450`, so the theme's
//      static ramp resolves it to the palette blue as well (`#3C95C5` in the
//      light schemes — the measured bar in the report). Level 1 (「层级 2」) is
//      `--dsw-alias-state-success-primary`, which this theme already paints with
//      the palette text green (`#8DA101`), so level 0 takes the *accent* green
//      (`statusline1`, `#93B259` / `#A7C080`) to keep the two levels apart.
//
// Colour sources: `--dsw-alias-link` takes the palette `fg.green` — the text
// green the user settled on for the sidebar folder names (`src/workspace-labels.js`,
// 2026-11-08 comparison against `statusline1`), the same role the panel uses for
// its tab label. Level 0 takes `statusline1` via the same accent the theme paints
// every selected / active surface with. Both roles are scheme-level (identical
// across `hard` / `medium` / `soft`), so the sheet emits two `schemeScope` blocks.
//
// Anchors are the panel's own global class names — `dsh-timeline` and
// `timeline-dock` are plain classes in `timeline.css` (not CSS-module hashes), so
// they are as stable as the `data-*` contracts. Nothing is re-declared except the
// two token names, so every `color-mix()`, `outline` and hover derivation inside
// the panel follows automatically.

import { DEFAULT_STATE, resolvePalette, SCHEMES } from './palette.js'
import { buildVariantRoles, cssRule, schemeRoleFor, schemeScope } from './css-utils.js'

/** The timeline sidebar panel root (`Panel.tsx`, `.dsh-timeline`). */
export const TIMELINE_PANEL = '.dsh-timeline'

/** The progress dock above the composer (`TaskDock.tsx`, `.timeline-dock`). */
export const TIMELINE_DOCK = '.timeline-dock'

/** Both roots, in stylesheet order. */
export const TIMELINE_SCOPES = Object.freeze([TIMELINE_PANEL, TIMELINE_DOCK])

/**
 * The token the panel's own accent text / lines / focus rings use (blue by
 * default under this theme's global role mapping).
 */
export const TIMELINE_LINK_TOKEN = '--dsw-alias-link'

/**
 * The token behind a report's level-0 marker: the rollup top border, the level
 * dots and the tinted report links (DSH maps it to `--dsw-static-blue-450`).
 */
export const TIMELINE_LEVEL_TOKEN = '--dsw-alias-chart-messages'

/**
 * One variant's two greens.
 * @param {'light' | 'dark'} scheme
 * @param {'hard' | 'medium' | 'soft'} strength
 * @returns {{ link: string, level: string }}
 */
function timelineAccentFor (scheme, strength) {
  const palette = resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme]
  return { link: palette.fg.green, level: palette.fg.statusline1 }
}

/**
 * The six accent pairs, keyed by `${scheme}-${strength}`.
 * @returns {Record<string, { link: string, level: string }>}
 */
export function timelineAccentRoles () {
  return buildVariantRoles(timelineAccentFor)
}

/**
 * The complete timeline-panel stylesheet: two scheme blocks (one per scheme,
 * since both greens are shared across the strengths).
 * @returns {string}
 */
export function timelinePanelStyles () {
  const roles = timelineAccentRoles()
  return SCHEMES.map((scheme) => {
    const role = schemeRoleFor(roles, scheme)
    return cssRule(
      TIMELINE_SCOPES.map((scope) => `${schemeScope(scheme)} ${scope}`),
      [
        [TIMELINE_LINK_TOKEN, role.link],
        [TIMELINE_LEVEL_TOKEN, role.level],
      ]
    )
  }).join('\n\n')
}

/** The number of rules the sheet emits: one per scheme. */
export const TIMELINE_PANEL_RULES = SCHEMES.length
