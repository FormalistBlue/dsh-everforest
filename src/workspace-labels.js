// Everforest "workspace folder name" colour + weight for the DSH sidebar.
//
// DSH paints every workspace (project) row title with `label-primary`
// (ui-workspace `Rows` CSS module: `.projectRow { color: var(--dsw-alias-label-primary) }`
// with `.title` inheriting it), and gives only the *active* folder glyph the
// business accent (`.folderActive`). 2026-11-08 user requests: "工作区的每个目录
// 名称也用绿色显示" and, after the first guarded version looked too olive, "浅色
// 目录名称还是用原绿色" — the names use the palette accent verbatim, not a
// deepened variant.
//
// 2026-12-30 sidebar adjustment (sidebar_final_preview.html): only the current
// Session's workspace and its parent workspaces are green; every other
// workspace name is the neutral `label-primary` at weight 500. The current path
// keeps its green + filled folder glyph even while the row is folded over a
// state fill (`src/workspace-tree.js` paints those fills and handles the dark
// folded-warning deep-green exception). The bold weight is 700 per the user's
// explicit request.
//
// The colour is the scheme's `fg.green` — upstream's *foreground* green
// ("Function Names, Method Names, Strings, Characters, Search Highlights"), the
// colour Everforest uses for green text. It is deliberately not `statusline1`:
// upstream defines that one as a *background* ("Menu Selection Background, Tab
// Line Label Background (active), Status Line Mode Indicator"), which in the
// light scheme is the lighter `#93B259` while the text green is `#8DA101`. In
// the dark schemes both are `#A7C080`, so the split only changes the light
// schemes.
//
// 2026-11-13 user request added bold folder names and re-inked the active folder
// glyph with the same text green. The 2026-12-30 pass narrows that treatment to
// rows marked `data-everforest-workspace-current` by the workspace-tree
// controller: the current Session's workspace gets `self`, its ancestors get
// `ancestor`; the controller resolves them from the Session list's
// `retainedBy.mainView` plus the Workspace path-containment map (mirroring DSH's
// own `currentRowSessionId` / `owningParentFolder`). The DSH `.folderActive`
// rule remains as a safe fallback when those services are unavailable.
//
// The folder glyph of a current-path row is filled with the same green at 20%:
// DSH's open-folder icon already ships its own translucent fill, while its
// closed-folder icon is outline-only. A `::before` mask behind the closed glyph
// adds the fill for folded rows without touching the host SVG. The mask path is
// the `folder-close` silhouette from DSH 0.4.1's ui-primitives artwork; if the
// host redraws the icon the fill may drift, but the green stroke still follows
// `currentColor`.
//
// No contrast guard is applied to the base green on the sidebar: resting rows
// keep the dark schemes at 5.00–6.17:1 (WCAG AA) and the light schemes at
// 2.35–2.68:1; A7's 50% `bg4` hover wash makes the hovered row the weakest
// surface (dark 4.01–4.98:1, light 2.13–2.47:1). The measured values are pinned in
// `docs/reference/contrast.md` §2h (G18) instead of being corrected away. The
// dark folded-warning deep green is guarded in `src/workspace-tree.js` (G30).
//
// Always-on and independent of the color mode: like the active-session band this
// is navigation chrome, not markdown content colouring.

import { DEFAULT_STATE, resolvePalette } from './palette.js'
import { CHROME_SCOPE, DSH_ANCHORS, buildVariantRoles, cssRule, schemeVarBlocks } from './css-utils.js'

/** The workspace (project) rows of the sidebar tree. */
export const WORKSPACE_ROW = DSH_ANCHORS.workspaceRow

/** The row's title cell: `projectText` wraps the single `.title` span. */
export const WORKSPACE_LABEL = `${WORKSPACE_ROW} ${DSH_ANCHORS.projectText}`

/**
 * The folder glyph DSH marks as "this workspace contains the open session":
 * `clsx(slot, folder, active && folderActive)` in the installed bundle. The
 * class prefix is hashed, the local name is stable.
 */
export const WORKSPACE_ACTIVE_FOLDER = `${WORKSPACE_ROW} ${DSH_ANCHORS.folderActive}`

/**
 * The `<html>`-side marker written on every Workspace row by the workspace-tree
 * controller: `self` for the open Session's workspace, `ancestor` for its
 * parent workspaces (tree grouping only), removed otherwise.
 */
export const WORKSPACE_CURRENT_ATTR = 'data-everforest-workspace-current'

/** The current-path workspace row. */
export const WORKSPACE_CURRENT_ROW = `${WORKSPACE_ROW}[${WORKSPACE_CURRENT_ATTR}]`

/** The title cell of a current-path row: green + 700. */
export const WORKSPACE_CURRENT_LABEL = `${WORKSPACE_CURRENT_ROW} ${DSH_ANCHORS.projectText}`

/** The folder glyph of a current-path row. */
export const WORKSPACE_CURRENT_FOLDER = `${WORKSPACE_CURRENT_ROW} > [class*="folder"]`

/** The folded current-path folder glyph, which gets the 20% mask fill. */
export const WORKSPACE_CURRENT_FOLDER_COLLAPSED = `${WORKSPACE_CURRENT_ROW}[aria-expanded="false"] > [class*="folder"]`

/**
 * The neutral workspace-name weight (2026-12-30 request): a quiet step above
 * DSH's 400 title while staying lighter than the current path.
 */
export const WORKSPACE_LABEL_FONT_WEIGHT = 500

/**
 * The current-path workspace-name weight: the requested bold step. 700 keeps the
 * title's 20px line-height and the 34px project row metrics intact.
 */
export const WORKSPACE_CURRENT_FONT_WEIGHT = 700

/**
 * The closed-folder silhouette from DSH 0.4.1 ui-primitives `folder-close`
 * artwork (`src/client/icons/artwork.ts`). Painted at 20% behind the green
 * stroke of a folded current-path row.
 */
const WORKSPACE_FOLDER_FILL_PATH = 'M1.50439 3.11059C1.50439 2.55831 1.95211 2.1106 2.50439 2.1106H5.43389C5.67773 2.1106 5.91318 2.19969 6.09593 2.36113L7.71649 3.79265C7.89924 3.95409 8.1347 4.04319 8.3785 4.04319H13.4958C14.0481 4.04319 14.4958 4.4909 14.4958 5.04319V12.8894C14.4958 13.4417 14.0481 13.8894 13.4958 13.8894H2.50439C1.95211 13.8894 1.50439 13.4417 1.50439 12.8894V4.04319V3.11059Z'

/** Data-URI mask of the closed-folder silhouette used for the 20% fill. */
function folderFillMask () {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="' + WORKSPACE_FOLDER_FILL_PATH + '"/></svg>'
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
}

/**
 * Measured resting-row floor of the dark schemes: the unmodified text green on
 * the sidebar is 5.00–6.17:1, a *bona fide* WCAG AA pair, so the gate demands AA
 * for the resting row (a resting-row regression below 4.5:1 is a real
 * legibility regression, not the documented hover trade-off).
 */
export const WORKSPACE_LABEL_DARK_RESTING_CONTRAST = 4.5

/**
 * Documented hover floor of the dark schemes: A7's 50% `bg4` hover wash drops
 * the green to 4.01–4.98:1. The user asked for the accent verbatim, so the gate
 * pins the measured hover minimum instead of requiring a guarded hue.
 */
export const WORKSPACE_LABEL_DARK_HOVER_CONTRAST = 4.0

/**
 * Measured resting-row floor of the light schemes: the palette text green on the
 * cream sidebar is 2.35–2.68:1 (the light palette offers no deeper text green
 * without leaving the upstream colour), so the gate pins 2.3.
 */
export const WORKSPACE_LABEL_LIGHT_RESTING_CONTRAST = 2.3

/**
 * Documented hover floor of the light schemes (2.13–2.47:1; light·soft on the
 * hover fill is the weakest). The user asked for upstream's text green verbatim,
 * so the gate pins the measured hover minimum instead of requiring a guarded 3:1
 * hue.
 */
export const WORKSPACE_LABEL_LIGHT_HOVER_CONTRAST = 2.1

/**
 * The current-path folder-name colour of one variant: the palette `green`
 * (foreground text green), untouched.
 * @param {'light' | 'dark'} scheme
 * @param {'hard' | 'medium' | 'soft'} strength
 * @returns {string} opaque `#RRGGBB`.
 */
function workspaceLabelFor (scheme, strength) {
  return resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme].fg.green
}

/**
 * The six current-path folder-name colours, keyed by `${scheme}-${strength}`.
 * The current-path folder glyph and the fallback active-folder glyph use the
 * same role, so this map drives all of those rules.
 * @returns {Record<string, string>} keyed `light-hard` … `dark-soft`.
 */
export function workspaceLabelRoles () {
  return buildVariantRoles(workspaceLabelFor)
}

const LABEL_VAR = '--everforest-workspace-label'

/**
 * The complete workspace folder-name stylesheet: two scheme variable blocks +
 * five shared rules (neutral 500 weight, current-path green/700 name, current
 * folder glyph, its folded fill mask, and the fallback active-folder glyph).
 * @returns {string}
 */
export function workspaceLabelStyles () {
  const roles = workspaceLabelRoles()
  const vars = schemeVarBlocks(roles, (color) => [[LABEL_VAR, color]])
  const mask = folderFillMask()
  return [
    ...vars,
    cssRule(`${CHROME_SCOPE} ${WORKSPACE_LABEL}`, [
      ['font-weight', WORKSPACE_LABEL_FONT_WEIGHT],
    ]),
    cssRule(`${CHROME_SCOPE} ${WORKSPACE_CURRENT_LABEL}`, [
      ['color', `var(${LABEL_VAR})`],
      ['font-weight', WORKSPACE_CURRENT_FONT_WEIGHT],
    ]),
    cssRule(`${CHROME_SCOPE} ${WORKSPACE_CURRENT_FOLDER}`, [
      ['color', `var(${LABEL_VAR})`],
      ['position', 'relative'],
      ['isolation', 'isolate'],
    ]),
    cssRule(`${CHROME_SCOPE} ${WORKSPACE_CURRENT_FOLDER_COLLAPSED}::before`, [
      ['content', '""'],
      ['position', 'absolute'],
      ['z-index', '-1'],
      ['left', '50%'],
      ['top', '50%'],
      ['width', '16px'],
      ['height', '16px'],
      ['transform', 'translate(-50%, -50%)'],
      ['background-color', 'currentColor'],
      ['opacity', '0.2'],
      ['-webkit-mask', `${mask} center / contain no-repeat`],
      ['mask', `${mask} center / contain no-repeat`],
      ['pointer-events', 'none'],
    ]),
    cssRule(`${CHROME_SCOPE} ${WORKSPACE_ACTIVE_FOLDER}`, [
      ['color', `var(${LABEL_VAR})`],
    ]),
  ].join('\n\n')
}

/**
 * The number of shared CSS element rules the sheet emits (neutral weight,
 * current-path name, current folder glyph, folded fill, fallback active folder),
 * after the two scheme variable blocks.
 */
export const WORKSPACE_LABEL_SHARED_RULES = 5
