// Everforest accent label for DSH chrome: the selected option inside dropdown
// menus.
//
// The selected dropdown option is painted with the palette **background**
// green: `statusline1` (upstream: "Menu Selection Background, Tab Line Label
// Background (active), Status Line Mode Indicator"; dark `#A7C080`, light
// `#93B259`) as a solid fill with the scheme canvas `bg0` as its label / check
// ink. 2026-11-08 review: upstream defines `statusline1` as a *background*
// colour, which is what the palette review (A7) aligned this surface to.
//
// The conversation title used to be painted here as well — the palette text
// green `green` (`[class*="crumbCurrent"]`, 2026-11-08 user request "上面标题的
// 名称也改为绿色"). 2026-11-09 the user asked to drop it ("标题不需要绿色显示
// 了"): the title is chrome, not a selection, and the light schemes' green reads
// as a highlight on an otherwise plain header. The rule is gone and DSH's own
// `label-primary` is back; `tests/ui-accents.test.mjs` pins the absence (the
// sheet must not carry `crumbCurrent`). The sidebar folder names keep their
// green — that is a separate surface with its own user request
// (`src/workspace-labels.js`).
//
// - a selected dropdown option is either a Menu item (`role="menuitem"`, class
//   `_selected_<hash>`) or a radio-style option (`role="menuitemradio"`,
//   `aria-checked="true"`, e.g. the model / reasoning effort panes of
//   `ui-model-selection`); their check glyph is the `check` child. Upstream
//   defines `statusline1` as a *background* colour, so the option is a solid
//   `statusline1` fill with the scheme canvas `bg0` as label and check ink
//   (2026-11-08 palette review, A7) — not tinted text.
//
// The option's *contents* need the same ink. DSH restates a colour token on
// every nested part instead of inheriting one: the leading icon of a Menu item
// is `color: var(--dsw-alias-menu-icon)` (`_itemIcon_<hash>`, e.g. the folder
// glyph of the workspace picker), an option's own label cell is
// `var(--dsw-alias-label-primary)`, and its second line / shortcut / path
// suffix are `label-caption` / `label-secondary` (the agent-preset chip's
// `_itemName_` / `_itemDesc_` pair, the workspace picker's `pathSuffix`). An
// inherited `color` cannot reach those, so they kept DSH's neutral greys on the
// green band (2026-11-08 user report: the selected workspace's icon and the
// selected mode option's text read in the wrong colour). The selected-option
// rule therefore re-points the option's text / icon tokens at the band ink for
// that option's subtree only (`MENU_INK_TOKENS`).
//
// Contrast: the canvas ink is a WCAG AA pair in the dark schemes (5.62–6.88:1);
// in the light schemes it sits at 2.00–2.32:1 — the palette's own ceiling for
// cream ink on `statusline1`, which is what the upstream reference tab does.
// The measured values are pinned in `docs/reference/contrast.md` §2i instead of
// being corrected away.
//
// Selectors use stable hooks only: the ARIA menu roles and DSH's `selected` /
// `check` CSS-module local names, never a hashed class prefix. The separate
// `selectedFill` child DSH used to paint under the label is gone since 0.2.2-rc.2
// (the selected row paints its own background), so no rule targets it any more.
// Always-on and independent of the color mode (selection chrome, not markdown
// content).

import { DEFAULT_STATE, resolvePalette } from './palette.js'
import { CHROME_SCOPE, DSH_ANCHORS, buildVariantRoles, cssRule, variantVarBlocks } from './css-utils.js'

/** A selected Menu item, in fill or check selection mode. */
export const MENU_SELECTED = `[role="menu"] [role="menuitem"]${DSH_ANCHORS.menuSelected}`

/** A checked radio-style option (model / reasoning effort lists). */
export const MENU_SELECTED_RADIO = '[role="menu"] [role="menuitemradio"][aria-checked="true"]'

/** The trailing check glyph of a selected menu item. */
export const MENU_CHECK = `${MENU_SELECTED} ${DSH_ANCHORS.menuCheck}`

/** The trailing check glyph of a checked radio-style option. */
export const MENU_CHECK_RADIO = `${MENU_SELECTED_RADIO} ${DSH_ANCHORS.menuCheck}`

/**
 * The text / icon colour tokens DSH restates inside a dropdown option. On the
 * solid accent band each one is re-pointed at the band ink, scoped to the
 * selected option's subtree:
 *
 * - `--dsw-alias-menu-icon`: the leading icon of a Menu item
 *   (`_itemIcon_<hash>`: the workspace picker's folder, model cells' chevron);
 * - `--dsw-alias-label-primary`: an option's own label cell and the check
 *   glyph (`_itemName_<hash>`, the agent-preset mode options);
 * - `--dsw-alias-label-secondary` / `-tertiary` / `-caption` / `-dimmed`: the
 *   second line, shortcut keys and path suffixes (`_itemDesc_<hash>`,
 *   `_shortcutKeys_<hash>`, the workspace picker's `pathSuffix`).
 *
 * Redefining the tokens on the option element keeps the scope local: the
 * unselected rows of the same menu keep DSH's neutral palette.
 * @type {string[]}
 */
export const MENU_INK_TOKENS = [
  '--dsw-alias-menu-icon',
  '--dsw-alias-label-primary',
  '--dsw-alias-label-secondary',
  '--dsw-alias-label-tertiary',
  '--dsw-alias-label-caption',
  '--dsw-alias-label-dimmed'
]

/**
 * Minimum contrast the dark schemes keep between the canvas ink and the accent
 * fill (5.62–6.88:1 measured, WCAG AA).
 */
export const UI_ACCENT_DARK_INK_CONTRAST = 4.5

/**
 * Documented floor of the light schemes' accent ink on `statusline1`.
 *
 * 1.95, not 4.5: the light accent ink is the cream canvas `bg0`, which sits at
 * 2.00–2.32:1 on `#93B259` — the palette's own ceiling for cream ink on the
 * accent green and the pairing the upstream reference tab uses. The floor only
 * has to catch an ink that silently darkens (a light ink below 1.95 means the
 * option's label is being faded out). The 2026-11-15 review briefly raised it to
 * 4.5 behind a deep ink; the user asked for the cream pair back (design §45).
 */
export const UI_ACCENT_LIGHT_INK_CONTRAST = 1.95

/**
 * One variant's accent surface: the `statusline1` background fill and the ink
 * used on that fill — the scheme canvas `bg0` in both schemes.
 * @param {'light' | 'dark'} scheme
 * @param {'hard' | 'medium' | 'soft'} strength
 * @returns {{ fill: string, ink: string }} both opaque `#RRGGBB`.
 */
function accentFor (scheme, strength) {
  const palette = resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme]
  return {
    fill: palette.fg.statusline1,
    ink: palette.ramp.bg0
  }
}

/**
 * The six accent surfaces, keyed by `${scheme}-${strength}`. `fill` is the
 * `statusline1` selection background, `ink` the scheme canvas used on it.
 * @returns {Record<string, { fill: string, ink: string }>} keyed `light-hard` … `dark-soft`.
 */
export function uiAccentRoles () {
  return buildVariantRoles(accentFor)
}

const FILL_VAR = '--everforest-menu-selected-fill'
const INK_VAR = '--everforest-menu-selected-ink'

/**
 * The complete chrome accent stylesheet: six variant variable blocks + two
 * shared rules (selected row surface + check glyph).
 * @returns {string}
 */
export function uiAccentStyles () {
  const roles = uiAccentRoles()
  const vars = variantVarBlocks(roles, (role) => [
    [FILL_VAR, role.fill],
    [INK_VAR, role.ink],
  ])
  return [
    ...vars,
    cssRule(
      [`${CHROME_SCOPE} ${MENU_SELECTED}`, `${CHROME_SCOPE} ${MENU_SELECTED_RADIO}`],
      [
        ['background', `var(${FILL_VAR})`],
        ['color', `var(${INK_VAR})`],
        ...MENU_INK_TOKENS.map((token) => [token, `var(${INK_VAR})`]),
      ]
    ),
    cssRule(
      [`${CHROME_SCOPE} ${MENU_CHECK}`, `${CHROME_SCOPE} ${MENU_CHECK_RADIO}`],
      [['color', `var(${INK_VAR})`]]
    ),
  ].join('\n\n')
}
