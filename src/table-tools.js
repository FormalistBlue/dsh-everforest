// Everforest "table tools": the whole Markdown table treatment as one feature.
//
// Split out of `color-mode.js` on 2026-12-31 so the `tableTools` switch
// (`src/features.js`) can own every table effect as one unit: the client mounts
// this stylesheet together with the column-resize controller + its stylesheet
// and the scrollbar hover controller, and unmounts all of them to restore DSH's
// native tables. On is the pre-2026-12-31 look (the rules moved verbatim), off
// is DSH's own rendering.
//
// What lives here:
//  - header band / zebra / row-hover fills (role values from `colorModeRoles()`);
//  - the table frame and inner column hairlines, the 12px/16px cell insets and
//    the 64px border-box column floor;
//  - the header type step (content-size axis + 700);
//  - the 10px horizontal-scrollbar track and the 5px inset pill (the hover
//    growth is animated by `src/table-scrollbar.js` through the inset variable);
//  - the 2px column-resize guide colour (`--everforest-table-handle`).
//
// The scope is `CHROME_SCOPE` + the Markdown container (the same `markdown`
// substring DSH's hashed class carries), NOT the color-mode anchor: the table
// treatment is chrome and must stay independent of the content-layer colour
// mode. `src/table-resize.js` imports the same scope, so its rules keep matching
// when this sheet is mounted.
//
// The module is a pure ESM source: no DOM, no storage, no state.

import { colorModeRoles } from './color-mode.js'
import { CHROME_SCOPE, cssRule, variantVarBlocks } from './css-utils.js'

/** Markdown container fragment (DSH's hashed class keeps `markdown`). */
const MARKDOWN_CONTAINER = '[class*="markdown"]:not([data-markdown-variant="compact"])'

/** Content scope every table rule is built on. */
export const TABLE_SCOPE = `${CHROME_SCOPE} ${MARKDOWN_CONTAINER}`

/**
 * The horizontal-scroll wrapper DSH wraps around every markdown table: the
 * frame for fill tables and the viewport for the wide re-boxing.
 */
const TABLE_FRAME = `${TABLE_SCOPE} [class*="tableScroll"]`

/** Custom property names owned by this sheet (the guide is read by table-resize). */
const VARIABLES = Object.freeze({
  band: '--everforest-table-band',
  zebra: '--everforest-table-zebra',
  hover: '--everforest-table-hover',
  handle: '--everforest-table-handle',
})

/** [selector, CSS property, custom property] for the fill rules. */
const FILL_RULES = [
  [`${TABLE_SCOPE} thead th`, 'background-color', VARIABLES.band],
  [`${TABLE_SCOPE} tbody tr:nth-child(even) > td`, 'background-color', VARIABLES.zebra],
  // Must follow the zebra rule: the hover fill is the stronger step.
  [`${TABLE_SCOPE} tbody tr:hover > td`, 'background-color', VARIABLES.hover],
]

/** Rules that are not a single role variable (checked verbatim by the tests). */
const LITERAL_RULES = [
  // DSH's table only draws horizontal cell rules, so without a frame a table
  // reads as a list of loose rows. Fill tables are 100% wide, so their scroll
  // wrapper carries the outer border (clipped to a rounded rectangle). Wide
  // tables are different: DSH deliberately bleeds `.md-table-wide` over the
  // chat scroll area and hides the horizontal scrollbar until hover. Re-box the
  // wrapper onto the table so it becomes a plain `overflow-x: auto` viewport of
  // the text column: `width: max-content` hugs a fitting table, `max-width:
  // 100%` pins the right edge, `margin-left: 0` / `padding-left: 0` drop the
  // bleed padding, `overflow-x: auto` / `padding-bottom: 0` replace DSH's
  // hover-only scrollbar. The frame stays on the `<table>`: a wrapper border
  // would draw around the bleed area (design §18).
  [`${TABLE_FRAME}.md-table-wide`, [
    ['width', 'max-content'],
    ['max-width', '100%'],
    ['margin-left', '0'],
    ['padding-left', '0'],
    ['overflow-x', 'auto'],
    ['padding-bottom', '0']
  ]],
  [`${TABLE_FRAME}:not(.md-table-wide)`, [['border', '.5px solid var(--dsw-alias-border-l3)'], ['border-radius', 'var(--dsw-radius-sm)']]],
  [`${TABLE_FRAME}.md-table-wide > table`, [['border', '.5px solid var(--dsw-alias-border-l3)']]],
  // Column hairlines take the weaker l2 step, the frame the stronger l3 step.
  // DSH's 16px cell padding reads loose once the frame is drawn, so every cell
  // gets a 12px left inset; the last cell's right padding is restored to 16px
  // and the last row drops its bottom rule (the frame already draws it). DSH
  // floors every cell at `min-width: 100px` (content box, ~128px with the
  // padding); the plugin's own minimum is the 64px border-box drag stop, so the
  // content floor is `calc(64px - 12px - 16px)` (2026-11-04 report).
  [`${TABLE_FRAME} th, ${TABLE_FRAME} td`, [
    ['padding-left', '12px'],
    ['border-right', '.5px solid var(--dsw-alias-border-l2)'],
    ['min-width', 'calc(64px - 12px - 16px)']
  ]],
  [`${TABLE_FRAME} th:last-child, ${TABLE_FRAME} td:last-child`, [['border-right', '0']]],
  [`${TABLE_FRAME} tbody tr:last-child > td`, [['border-bottom', '0']]],
  [`${TABLE_FRAME} td:last-child`, [['padding-right', '16px']]],
  // The header gets one type step above the cell text and bold (2026-10-30
  // request). The size rides DSH's own content axis so the Settings font size
  // still scales it; the line height stays DSH's table-head line.
  [`${TABLE_FRAME} th`, [['font-size', 'var(--dsh-content-font-size, 14px)'], ['font-weight', '700']]],
  // Horizontal scrollbar (2026-10-29 request): keep DSH's 5px painted pill on a
  // reserved 10px track; a transparent bottom border insets the pill, and the
  // inset custom property lets `src/table-scrollbar.js` animate the growth
  // frame by frame (Chromium never animates scrollbar pseudo-elements with CSS).
  // Colours stay DSH's through the theme token layer.
  [`${TABLE_FRAME}::-webkit-scrollbar`, [['height', '10px']]],
  [`${TABLE_FRAME}::-webkit-scrollbar-thumb`, [['border-top', '0'], ['border-bottom', 'var(--everforest-table-scrollbar-inset, 5px) solid transparent'], ['background-clip', 'content-box']]],
  // The wide table's frame lives on the `<table>`, so the bar below it had no
  // bottom rule (2026-11-10 request). Draw it on the track: the track only
  // exists while the table overflows. Scoped to the wide re-boxing because a
  // fill table already carries its wrapper frame.
  [`${TABLE_FRAME}.md-table-wide::-webkit-scrollbar-track`, [['border-bottom', '.5px solid var(--dsw-alias-border-l3)']]],
]

let cachedRoles = null

/**
 * The four table role colours for all six variants, taken from the
 * color-mode role table (same values the contrast gate checks: G11 header
 * band, G12 zebra / hover, table-handle guide).
 * @returns {Record<string, { band: string, zebra: string, hover: string, handle: string }>}
 */
export function tableToolsRoles () {
  if (cachedRoles !== null) return cachedRoles
  const base = colorModeRoles()
  const roles = {}
  for (const [variant, record] of Object.entries(base)) {
    roles[variant] = Object.freeze({
      band: record.band,
      zebra: record.zebra,
      hover: record.tableHover,
      handle: record.tableHandle,
    })
  }
  cachedRoles = Object.freeze(roles)
  return cachedRoles
}

let cachedStyles = null

/**
 * The complete table stylesheet: six variant variable blocks followed by the
 * fill rules and the literal rules. Mounted only while the `tableTools` switch
 * is on; without it the page keeps DSH's native tables.
 * @returns {string}
 */
export function tableToolsStyles () {
  if (cachedStyles !== null) return cachedStyles
  const roles = tableToolsRoles()
  const vars = variantVarBlocks(roles, (role) => [
    [VARIABLES.band, role.band],
    [VARIABLES.zebra, role.zebra],
    [VARIABLES.hover, role.hover],
    [VARIABLES.handle, role.handle],
  ])
  const rules = [
    ...vars,
    ...FILL_RULES.map(([selector, property, variable]) => cssRule(selector, [[property, `var(${variable})`]])),
    ...LITERAL_RULES.map(([selector, declarations]) => cssRule(selector, declarations)),
  ]
  cachedStyles = `${rules.join('\n\n')}\n`
  return cachedStyles
}
