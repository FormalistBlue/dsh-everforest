import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  COLOR_MODE_ATTRS,
  colorModeDataset,
  colorModeRoles,
  colorModeStyles
} from '../src/color-mode.js'
import { contrastRatio, hexToRgb, labLightness, mix } from '../src/color.js'
import { DEFAULT_STATE, STRENGTHS, VARIANT_NAMES, resolvePalette } from '../src/palette.js'
import { tokensFor } from '../src/tokens.js'
import { declarationsOf, styleRules } from './support/css.mjs'

const HEX = /^#[0-9a-f]{6}$/i

/**
 * Text floors for the session-row fills. light·soft is the scheme's documented
 * trade-off: on the cream sidebar the "finished" band can only read as blue by
 * leaving the 4.5:1 surface gate, so that pair runs at 4.39 / 4.25:1 (design
 * §35, the same ceiling its diff rows take at 4.1:1). Every other variant —
 * including the rest of light·soft's own surfaces — keeps 4.5:1.
 */
const ROW_DONE_TEXT_FLOOR = Object.freeze({ 'light-soft': 4.2 })

/**
 * Text floors for the light·soft "waiting" row. A yellow wash cannot separate
 * itself from the cream sidebar by hue (same family), so that pair leaves the
 * 4.5:1 gate instead and runs at 4.2 / 4.1:1 (design §37). Every other variant
 * keeps 4.5:1.
 */
const ROW_WARN_TEXT_FLOOR = Object.freeze({ 'light-soft': 4.1 })

/**
 * Resting gate of the same pair: the fill is deepened until it sits here, and
 * hover takes the one further step down to `ROW_WARN_TEXT_FLOOR`.
 */
const ROW_WARN_RESTING_FLOOR = Object.freeze({ 'light-soft': 4.2 })

/**
 * Text floor of the light·soft "running" row. The palette `bg_green` wash sits
 * 0.04 L* from the cream sidebar, so this pair uses the same documented 4.2 /
 * 4.1 trade-off as the waiting row (the lower of the pair is the gate here).
 */
const ROW_ONGOING_TEXT_FLOOR = Object.freeze({ 'light-soft': 4.1 })

/**
 * Text floor of the light·soft "error" row. The palette `bg_red` wash sits
 * 1.94 L* from the cream sidebar, so this pair uses the same documented 4.2 /
 * 4.1 trade-off as the waiting and running rows.
 */
const ROW_ERROR_TEXT_FLOOR = Object.freeze({ 'light-soft': 4.1 })

/** All role keys of one variant, in the contract's order. */
const ROLE_KEYS = [
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'emphasis', 'inlineCode', 'linkInternal', 'linkExternal', 'faint',
  'marker', 'quote', 'hr', 'tableHandle', 'check',
  'band', 'zebra', 'tableHover', 'quoteBg',
  'rowWarn', 'rowWarnHover', 'rowDone', 'rowDoneHover', 'rowOngoing', 'rowOngoingHover',
  'rowError', 'rowErrorHover', 'dotWarn', 'dotDone', 'dotError'
]

/**
 * The approved "中彩" values. h1–h3 / band / zebra / session rows are the
 * 2026-10-23 preview snapshot (`.tmp/color-mode-preview/spec.json`); the
 * rich-text roles added for the Enchanted pass are pinned on purpose too: the
 * formulas are only accepted if they reproduce exactly these colours. The four
 * session-row fills were re-derived by the 2026-10-24 restyle: done comes from
 * Everforest's own palette1 `bg_green`, waiting from `bg_yellow` (deepened
 * toward `fg.yellow` where the light palette value sits too close to the
 * sidebar, design.md §13.9). Hover is one accent step stronger and re-guarded.
 * light·soft's done pair is the 2026-11-15 exception: the palette wash has no
 * room on the cream sidebar, so it is tinted from `fg.blue` over white (§34).
 * The decoration family (marker / quote / hr / check) and the blockquote fill
 * moved from aqua to the theme green on 2026-11-15 (§43).
 */
const EXPECTED_ROLES = {
  'dark-hard': { h1: '#E67E80', h2: '#E69875', h3: '#DBBC7F', h4: '#A7C080', h5: '#7FBBB3', h6: '#D699B6', emphasis: '#D699B6', inlineCode: '#7FBBB3', linkInternal: '#569D79', linkExternal: '#7FBBB3', faint: '#959887', marker: '#A7C080', tableHandle: '#569D79', check: '#A7C080', band: '#39423e', zebra: '#2f3738', tableHover: '#343d3b', quoteBg: '#313a39', rowWarn: '#b19a6b', rowWarnHover: '#b89f6e', rowDone: '#384B55', rowDoneHover: '#40575e', rowOngoing: '#3C4841', rowOngoingHover: '#4a5749', rowError: '#544044', rowErrorHover: '#62464a', dotWarn: '#E69875', dotDone: '#7FBBB3', dotError: '#E67E80' },
  'dark-medium': { h1: '#E67E80', h2: '#E69875', h3: '#DBBC7F', h4: '#A7C080', h5: '#7FBBB3', h6: '#D699B6', emphasis: '#D699B6', inlineCode: '#7FBBB3', linkInternal: '#5b9f7b', linkExternal: '#7FBBB3', faint: '#959887', marker: '#A7C080', tableHandle: '#569D79', check: '#A7C080', band: '#3e4845', zebra: '#343d3f', tableHover: '#394342', quoteBg: '#374041', rowWarn: '#b39c6d', rowWarnHover: '#b9a170', rowDone: '#3A515D', rowDoneHover: '#3f575f', rowOngoing: '#425047', rowOngoingHover: '#49574b', rowError: '#5e454a', rowErrorHover: '#6b4b4f', dotWarn: '#E69875', dotDone: '#7FBBB3', dotError: '#e38a87' },
   'dark-soft': { h1: '#E67E80', h2: '#E69875', h3: '#DBBC7F', h4: '#A7C080', h5: '#7FBBB3', h6: '#D699B6', emphasis: '#D699B6', inlineCode: '#7FBBB3', linkInternal: '#6ea582', linkExternal: '#7FBBB3', faint: '#959887', marker: '#A7C080', tableHandle: '#569D79', check: '#A7C080', band: '#434e4c', zebra: '#3a4447', tableHover: '#3f4949', quoteBg: '#3c4748', rowWarn: '#b49d6f', rowWarnHover: '#baa272', rowDone: '#3f5764', rowDoneHover: '#415760', rowOngoing: '#48574e', rowOngoingHover: '#49574f', rowError: '#624a50', rowErrorHover: '#664d52', dotWarn: '#E69875', dotDone: '#7FBBB3', dotError: '#e38a87' },
  'light-hard': { h1: '#F85552', h2: '#d87934', h3: '#b18d28', h4: '#889b0d', h5: '#3d90bd', h6: '#c369ab', emphasis: '#c369ab', inlineCode: '#3A94C5', linkInternal: '#579478', linkExternal: '#3d90bd', faint: '#909b92', marker: '#889b0d', tableHandle: '#569D79', check: '#7e9024', band: '#efeece', zebra: '#f8f6e1', tableHover: '#f4f2d7', quoteBg: '#f6f4dc', rowWarn: '#fbeac0', rowWarnHover: '#f9e6b5', rowDone: '#dcece9', rowDoneHover: '#dceae8', rowOngoing: '#e8ecc1', rowOngoingHover: '#e7eabf', rowError: '#ffe1d8', rowErrorHover: '#fee1d7', dotWarn: '#d07838', dotDone: '#3A94C5', dotError: '#F85552' },
  'light-medium': { h1: '#F85552', h2: '#d07838', h3: '#ac8b2c', h4: '#849715', h5: '#3f8db8', h6: '#bc69a7', emphasis: '#bc69a7', inlineCode: '#3c91c0', linkInternal: '#589077', linkExternal: '#3f8db8', faint: '#909b92', marker: '#849715', tableHandle: '#569D79', check: '#7b8d2a', band: '#edeac3', zebra: '#f6f1d5', tableHover: '#f2eecc', quoteBg: '#f4efd1', rowWarn: '#f8e6bb', rowWarnHover: '#f8e6b9', rowDone: '#ddeae6', rowDoneHover: '#e0e9e2', rowOngoing: '#e7eabf', rowOngoingHover: '#eaeac1', rowError: '#fde2d9', rowErrorHover: '#fde2d4', dotWarn: '#c7773d', dotDone: '#3b93c3', dotError: '#f05654' },
  'light-soft': { h1: '#e45856', h2: '#bc7642', h3: '#9c843a', h4: '#7d8f25', h5: '#5a8c9a', h6: '#b969a5', emphasis: '#b969a5', inlineCode: '#5A93A2', linkInternal: '#588f77', linkExternal: '#5a8c9a', faint: '#909b92', marker: '#7d8f25', tableHandle: '#569D79', check: '#7a8c2c', band: '#efe7cb', zebra: '#efe7cb', tableHover: '#efe7cb', quoteBg: '#efe7cb', rowWarn: '#f0dfb5', rowWarnHover: '#efdcad', rowDone: '#dee3e0', rowDoneHover: '#dce1de', rowOngoing: '#dee4b5', rowOngoingHover: '#dde3b3', rowError: '#fdd8d7', rowErrorHover: '#fdd3d2', dotWarn: '#b67545', dotDone: '#5b8693', dotError: '#dd5957' }
}

/** Role key → CSS custom property name (camelCase → kebab-case). */
const ROLE_VARIABLES = Object.fromEntries(ROLE_KEYS.map((role) => [
  role,
  `--everforest-color-${role.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`
]))

/**
 * Roles that colorModeRoles() computes for other consumers only: the table roles
 * feed src/table-tools.js and the running-row fills feed the workspace tree
 * sheet; the color-mode stylesheet itself must not declare them.
 */
const UNUSED_ROLE_KEYS = Object.freeze([
  'tableHandle', 'band', 'zebra', 'tableHover', 'rowOngoing', 'rowOngoingHover'
])
const EMITTED_ROLE_KEYS = ROLE_KEYS.filter((role) => !UNUSED_ROLE_KEYS.includes(role))

/** Every custom property the stylesheet must define. */
const COLOR_VARIABLES = EMITTED_ROLE_KEYS.map((role) => ROLE_VARIABLES[role])

const STYLE_SCOPE = `html[${COLOR_MODE_ATTRS.mode}="on"]`
const MARKDOWN_SCOPE = `${STYLE_SCOPE} [class*="markdown"]:not([data-markdown-variant="compact"])`
const SESSION_ROW = `${STYLE_SCOPE} [role="treeitem"][data-row-key^="session:"]`

/** [selector, CSS property, custom property] for every variable-driven rule. */
const EXPECTED_RULES = [
  [`${MARKDOWN_SCOPE} h1`, 'color', '--everforest-color-h1'],
  [`${MARKDOWN_SCOPE} h2`, 'color', '--everforest-color-h2'],
  [`${MARKDOWN_SCOPE} h3`, 'color', '--everforest-color-h3'],
  [`${MARKDOWN_SCOPE} h4`, 'color', '--everforest-color-h4'],
  [`${MARKDOWN_SCOPE} h5`, 'color', '--everforest-color-h5'],
  [`${MARKDOWN_SCOPE} h6`, 'color', '--everforest-color-h6'],
  [`${MARKDOWN_SCOPE} strong`, 'color', '--everforest-color-emphasis'],
  [`${MARKDOWN_SCOPE} em`, 'color', '--everforest-color-emphasis'],
  [`${MARKDOWN_SCOPE} del`, 'color', '--everforest-color-faint'],
// Inline code styles conversation prose, so it always follows the theme.
  [`${MARKDOWN_SCOPE} :not(pre) > code`, 'color', '--everforest-color-inline-code'],
  [`${MARKDOWN_SCOPE} [class*="fileLink"]`, 'color', '--everforest-color-link-internal'],
  [`${MARKDOWN_SCOPE} a:not([class*="fileLink"])`, 'color', '--everforest-color-link-external'],
  [`${MARKDOWN_SCOPE} li::marker`, 'color', '--everforest-color-marker'],
  [`${MARKDOWN_SCOPE} blockquote`, 'border-left-color', '--everforest-color-quote'],
  [`${MARKDOWN_SCOPE} blockquote::before`, 'background-color', '--everforest-color-quote'],
  [`${MARKDOWN_SCOPE} blockquote`, 'background-color', '--everforest-color-quote-bg'],
  [`${MARKDOWN_SCOPE} hr`, 'background-color', '--everforest-color-hr'],

  [`${MARKDOWN_SCOPE} input[type="checkbox"]:checked`, 'background-color', '--everforest-color-check'],
  [`${MARKDOWN_SCOPE} input[type="checkbox"]:checked`, 'border-color', '--everforest-color-check'],
  [`${MARKDOWN_SCOPE} li.task-list-item:has(input[type="checkbox"]:checked)`, 'color', '--everforest-color-faint'],
  [`${STYLE_SCOPE} [data-state="warning"]`, 'color', '--everforest-color-dot-warn'],
  [`${STYLE_SCOPE} [data-state="done"]`, 'color', '--everforest-color-dot-done'],
  [`${STYLE_SCOPE} [data-state="error"]`, 'color', '--everforest-color-dot-error'],
  [`${SESSION_ROW}:has([data-state="warning"]):not([aria-selected="true"])`, 'background-color', '--everforest-color-row-warn'],
  [`${SESSION_ROW}:has([data-state="warning"]):not([aria-selected="true"]):hover`, 'background-color', '--everforest-color-row-warn-hover'],
  [`${SESSION_ROW}:has([data-state="done"]):not([aria-selected="true"])`, 'background-color', '--everforest-color-row-done'],
  [`${SESSION_ROW}:has([data-state="done"]):not([aria-selected="true"]):hover`, 'background-color', '--everforest-color-row-done-hover'],
  [`${SESSION_ROW}:has([data-state="error"]):not([aria-selected="true"])`, 'background-color', '--everforest-color-row-error'],
  [`${SESSION_ROW}:has([data-state="error"]):not([aria-selected="true"]):hover`, 'background-color', '--everforest-color-row-error-hover']
]

/** The dark waiting row that switches to the deep contrast ink (design §13.8.1). */
const DARK_WARN_ROW = `${STYLE_SCOPE} body[data-ds-dark-theme] [role="treeitem"][data-row-key^="session:"]:has([data-state="warning"]):not([aria-selected="true"])`

/** The task-list checkbox DSH renders `disabled` (see the source comment). */
const TASK_CHECKBOX = `${MARKDOWN_SCOPE} input[type="checkbox"]`

/** Rules that are not a single role variable (checked verbatim). */
const EXPECTED_LITERAL_RULES = [
  [`${MARKDOWN_SCOPE} :where(h1,h2,h3,h4,h5,h6) :is(strong,em)`, [['color', 'inherit']]],
  [`${MARKDOWN_SCOPE} blockquote`, [['padding-top', '2px'], ['padding-bottom', '2px'], ['padding-right', '12px'], ['border-radius', '0 var(--dsw-radius-sm) var(--dsw-radius-sm) 0']]],
  // A task-list box that is not redrawn would stay the grey native control:
  // DSH marks it `disabled` and Chromium ignores `accent-color` there. The
  // marker is dropped too — DSH keeps both, so every item would show a bullet
  // next to its checkbox (2026-10-30 request: the box should carry colour).
  [`${MARKDOWN_SCOPE} ul.contains-task-list > li.task-list-item`, [['list-style', 'none']]],
  [TASK_CHECKBOX, [
    ['-webkit-appearance', 'none'],
    ['appearance', 'none'],
    ['box-sizing', 'border-box'],
    ['width', '14px'],
    ['height', '14px'],
    ['margin', '0 8px 0 0'],
    ['border', '1px solid color-mix(in srgb, var(--everforest-color-check) 68%, transparent)'],
    ['border-radius', '3px'],
    ['background-color', 'color-mix(in srgb, var(--everforest-color-check) 10%, transparent)'],
    ['vertical-align', '-2px'],
    ['position', 'relative'],
    ['cursor', 'default']
  ]],
  [`${TASK_CHECKBOX}:checked::after`, [
    ['content', '""'],
    ['position', 'absolute'],
    ['left', '3.5px'],
    ['top', '0.5px'],
    ['width', '4px'],
    ['height', '8px'],
    ['border', 'solid var(--dsw-alias-bg-base)'],
    ['border-width', '0 1.5px 1.5px 0'],
    ['transform', 'rotate(42deg)']
  ]],
  [DARK_WARN_ROW, [['color', 'var(--dsw-alias-label-primary-inverted)']]],
  [`${DARK_WARN_ROW} [class*="_time"]`, [['color', 'var(--dsw-alias-label-primary-inverted)']]],
  [`${DARK_WARN_ROW} [data-state="warning"]`, [['color', 'var(--dsw-alias-label-primary-inverted)']]],
  [`${DARK_WARN_ROW} [class*="_iconButton"]`, [['color', 'var(--dsw-alias-label-primary-inverted)']]],
  [`${DARK_WARN_ROW} [class*="_iconButton"]:hover`, [['color', 'var(--dsw-alias-label-primary-inverted)']]],
  [`${DARK_WARN_ROW} [class*="_pinIndicator"]`, [['color', 'var(--dsw-alias-label-primary-inverted)']]]
]

/**
 * DSH / module tokens a literal rule may read without declaring them on the
 * sheet: the DSH token layer supplies the `--dsw-*` names (the sheet only owns
 * `--everforest-color-*`), `--dsh-content-font-size` rides DSH's Settings font
 * size, and `--everforest-table-scrollbar-inset` is written by
 * `src/table-scrollbar.js` on the wrapper at runtime.
 */
const ALLOWED_EXTERNAL_VARIABLES = new Set([
  '--dsh-content-font-size',
  '--dsw-alias-bg-base',
  '--dsw-alias-border-l2',
  '--dsw-alias-border-l3',
  '--dsw-alias-label-primary-inverted',
  '--dsw-radius-sm',
  '--everforest-table-scrollbar-inset'
])

/**
 * The token values a variant's roles are derived from.
 * @param {string} variant - `${scheme}-${strength}`.
 * @returns {{ bg: string, sidebar: string, label: string, tertiary: string, inlineChip: string }}
 */
function surfacesOf (variant) {
  const [scheme, strength] = variant.split('-')
  const overlay = tokensFor({ ...DEFAULT_STATE, [scheme]: strength })
  const pick = (name) => overlay[name][scheme]
  return {
    bg: pick('--dsw-alias-bg-base'),
    sidebar: pick('--dsw-specific-sidebar-fill'),
    label: pick('--dsw-alias-label-primary'),
    inverted: pick('--dsw-alias-label-primary-inverted'),
    tertiary: pick('--dsw-alias-label-tertiary'),
    inlineChip: pick('--dsw-alias-markdown-inline-code')
  }
}

/** Find the rule for `selector` that declares `property`. */
function findRule (rules, selector, property) {
  return rules.find((rule) => rule.selector === selector && declarationsOf(rule.body).has(property))
}

/** The custom-property block selector of one variant. */
function blockSelector (scheme, strength) {
  return scheme === 'light'
    ? `html[${COLOR_MODE_ATTRS.mode}="on"][${COLOR_MODE_ATTRS.light}="${strength}"] body:not([data-ds-dark-theme])`
    : `html[${COLOR_MODE_ATTRS.mode}="on"][${COLOR_MODE_ATTRS.dark}="${strength}"] body[data-ds-dark-theme]`
}

test('COLOR_MODE_ATTRS pins the three document attributes', () => {
  assert.deepEqual(COLOR_MODE_ATTRS, {
    mode: 'data-everforest-color-mode',
    light: 'data-everforest-light',
    dark: 'data-everforest-dark'
  })
})

test('colorModeRoles covers the six variants with opaque #RRGGBB roles', () => {
  const roles = colorModeRoles()
  assert.deepEqual(Object.keys(roles).sort(), [...VARIANT_NAMES].sort())
  for (const variant of VARIANT_NAMES) {
    assert.deepEqual(Object.keys(roles[variant]).sort(), [...ROLE_KEYS].sort(), `${variant}: role set`)
    for (const role of ROLE_KEYS) {
      assert.match(roles[variant][role], HEX, `${variant}.${role}`)
    }
  }
})

test('colorModeRoles reproduces the approved 中彩 snapshot', () => {
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    for (const [role, expected] of Object.entries(EXPECTED_ROLES[variant])) {
      assert.equal(roles[variant][role], expected, `${variant}.${role}`)
    }
  }
})

test('colorModeRoles paints marker, quote and hr with the h4 green', () => {
  // 2026-11-15 request: the decoration family (list bullets and ordered-list
  // numbers, the blockquote bar, the `hr` rule) is the theme green, not the aqua
  // accent. Green is the palette `green` guarded exactly like h4, so the family
  // carries the same green as the green heading in every variant — `#A7C080`
  // (the brand green) in dark, the guarded `fg.green` in light.
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    const marker = roles[variant].marker
    assert.equal(roles[variant].quote, marker, `${variant}.quote`)
    assert.equal(roles[variant].hr, marker, `${variant}.hr`)
    assert.equal(roles[variant].h4, marker, `${variant}.marker must be the h4 green`)
    const rgb = hexToRgb(marker)
    assert.ok(rgb.g > rgb.b + 20, `${variant}.marker must be green, not aqua/blue (${marker})`)
  }
})

test('colorModeRoles paints the task-list checkbox green in both schemes', () => {
  // It used to split by scheme (light aqua, dark blue); 2026-11-15 moved it onto
  // the same green as the marker family.
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    const check = roles[variant].check
    const rgb = hexToRgb(check)
    assert.ok(rgb.g > rgb.b + 20, `${variant}.check must be green (${check})`)
    assert.ok(rgb.g >= rgb.r, `${variant}.check must not read as yellow (${check})`)
  }
})

test('colorModeRoles keeps the Enchanted mapping: h6 and emphasis are the same purple', () => {
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    assert.equal(roles[variant].h6, roles[variant].emphasis, `${variant}.h6/emphasis`)
  }
})

test('colorModeRoles maps faint onto the variant label-tertiary token', () => {
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    assert.equal(roles[variant].faint, surfacesOf(variant).tertiary, `${variant}.faint`)
  }
})

test('colorModeRoles keeps large headings h1-h4 >= 3:1 on bg-base', () => {
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    const { bg } = surfacesOf(variant)
    for (const role of ['h1', 'h2', 'h3', 'h4']) {
      const ratio = contrastRatio(roles[variant][role], bg)
      assert.ok(ratio >= 3, `${variant}.${role} on bg-base = ${ratio.toFixed(2)} < 3`)
    }
  }
})

test('colorModeRoles keeps accent text >= 3:1 on every markdown surface', () => {
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    const { bg, inlineChip } = surfacesOf(variant)
    const variantRoles = roles[variant]
    const surfaces = [bg, variantRoles.band, variantRoles.zebra, variantRoles.tableHover, variantRoles.quoteBg]
    for (const role of ['h5', 'h6', 'emphasis', 'linkInternal', 'linkExternal']) {
      for (const surface of surfaces) {
        const ratio = contrastRatio(variantRoles[role], surface)
        assert.ok(ratio >= 3, `${variant}.${role} on ${surface} = ${ratio.toFixed(2)} < 3`)
      }
    }
    const inlineRatio = contrastRatio(variantRoles.inlineCode, inlineChip)
    assert.ok(inlineRatio >= 3, `${variant}.inlineCode on the inline-code chip = ${inlineRatio.toFixed(2)} < 3`)
  }
})

test('colorModeRoles paints the column-resize handle with the deeper header aqua', () => {
  // 2026-10-30 request: the accent-aqua guide was too bright on the table header
  // band in both schemes. `header_aqua` is the same hue one palette step deeper,
  // so the handle is that value in every variant and never the brighter accent.
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    assert.equal(roles[variant].tableHandle, '#569D79', `${variant}.tableHandle`)
    assert.notEqual(roles[variant].tableHandle, roles[variant].marker, `${variant}.tableHandle vs marker`)
    const ratio = contrastRatio(roles[variant].tableHandle, roles[variant].band)
    assert.ok(ratio >= 2.5, `${variant}.tableHandle on the header band = ${ratio.toFixed(2)} < 2.5`)
  }
})

test('colorModeRoles keeps decorations and the checkbox accent >= 3:1 on bg-base', () => {
  // `check` is both the checked box's fill and the ink (the canvas colour) of the
  // drawn check mark, so this ratio is what keeps the mark legible on the box.
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    const { bg } = surfacesOf(variant)
    for (const role of ['marker', 'quote', 'hr', 'check']) {
      const ratio = contrastRatio(roles[variant][role], bg)
      assert.ok(ratio >= 3, `${variant}.${role} on bg-base = ${ratio.toFixed(2)} < 3`)
    }
  }
})

test('colorModeRoles keeps the row text ink >= 4.5:1 on every tinted surface', () => {
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    const { label, inverted } = surfacesOf(variant)
    // The dark waiting rows carry the deep contrast ink (design §13.8.1); every
    // other tinted surface carries `label-primary`.
    const warnInk = variant.startsWith('dark') ? inverted : label
    const doneFloor = ROW_DONE_TEXT_FLOOR[variant] ?? 4.5
    const warnFloor = ROW_WARN_TEXT_FLOOR[variant] ?? 4.5
    const ongoingFloor = ROW_ONGOING_TEXT_FLOOR[variant] ?? 4.5
    const errorFloor = ROW_ERROR_TEXT_FLOOR[variant] ?? 4.5
    for (const [role, ink] of [
      ['band', label], ['zebra', label], ['tableHover', label], ['quoteBg', label],
      ['rowDone', label], ['rowDoneHover', label],
      ['rowOngoing', label], ['rowOngoingHover', label],
      ['rowError', label], ['rowErrorHover', label],
      ['rowWarn', warnInk], ['rowWarnHover', warnInk]
    ]) {
      const floor = role.startsWith('rowDone')
        ? doneFloor
        : role.startsWith('rowOngoing')
          ? ongoingFloor
        : role.startsWith('rowError')
          ? errorFloor
        : role.startsWith('rowWarn') ? warnFloor : 4.5
      const ratio = contrastRatio(ink, roles[variant][role])
      assert.ok(ratio >= floor, `${variant}.${role} text = ${ratio.toFixed(2)} < ${floor}`)
    }
  }
})

test('colorModeRoles keeps the status dots >= 3:1 on bg-base and the sidebar', () => {
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    const { bg, sidebar } = surfacesOf(variant)
    for (const role of ['dotWarn', 'dotDone', 'dotError']) {
      for (const [background, color] of [['bg-base', bg], ['sidebar', sidebar]]) {
        const ratio = contrastRatio(roles[variant][role], color)
        assert.ok(ratio >= 3, `${variant}.${role} on ${background} = ${ratio.toFixed(2)} < 3`)
      }
    }
  }
})

test('session-row fills come from the palette background accents', () => {
  const roles = colorModeRoles()
  // Minimum L* step the light waiting row has to keep from the sidebar (§13.8.1).
  const WARN_SEPARATION = 3.5
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const state = { ...DEFAULT_STATE, [scheme]: strength }
    const palette = resolvePalette(state)[scheme]
    const { label, inverted, sidebar } = surfacesOf(variant)
    const bg0 = hexToRgb(palette.ramp.bg0)
    // Finished rows: palette1 `bg_blue`, deepened toward `fg.blue` for the
    // light strengths' near-canvas wash, stopping where the 4.5:1 text gate
    // runs out (2026-11-08: blue is back for "finished, not read", design §22).
    // light·soft is the exception: the cream sidebar leaves that wash 0.08 L* of
    // room, so the tint is derived from the status blue over the white anchor
    // (2026-11-15, design §34). Since 2026-12-31 the hue is the muted header blue
    // pulled 90% toward grey1: a neutral grey paper, not a blue highlight.
    const doneEndpoints = variant === 'light-soft'
      ? ['#ffffff', mix(palette.fg.headerBlue, palette.fg.grey1, 0.9)]
      : [palette.ramp.bgBlue, palette.ramp.bg0, palette.fg.blue]
    const endpoints = doneEndpoints.map(hexToRgb)
    const doneFloor = ROW_DONE_TEXT_FLOOR[variant] ?? 4.5
    for (const role of ['rowDone', 'rowDoneHover']) {
      assert.ok(contrastRatio(label, roles[variant][role]) >= doneFloor, `${variant}.${role} must keep label-primary >= ${doneFloor}:1`)
      const fill = hexToRgb(roles[variant][role])
      for (const channel of ['r', 'g', 'b']) {
        const low = Math.min(...endpoints.map((entry) => entry[channel])) - 1
        const high = Math.max(...endpoints.map((entry) => entry[channel])) + 1
        assert.ok(
          fill[channel] >= low && fill[channel] <= high,
          `${variant}.${role}.${channel} left the ${variant === 'light-soft' ? 'white / neutral grey' : 'bg_blue → bg0 / fg.blue'} range`
        )
      }
    }
    const done = roles[variant].rowDone
    if (variant === 'light-soft') {
      // The derived tint has to stay a neutral-cool grey paper, not a saturated
      // blue (the 2026-12-31 follow-ups: #d9e6ea and #dce4e3 both still read as a
      // blue band), and the resting step has to leave the hover one step deeper.
      const fill = hexToRgb(done)
      assert.ok(fill.g > fill.r && fill.b >= fill.r, `${variant}.rowDone must stay a neutral-cool grey (${done})`)
      assert.ok(fill.b - fill.r <= 8, `${variant}.rowDone must not return to a blue tint (${done})`)
      assert.ok(
        contrastRatio(label, done) > contrastRatio(label, roles[variant].rowDoneHover),
        `${variant}.rowDoneHover must be one step deeper than rowDone`
      )
      // The band is deepened to its own floor (4.30 / 4.22:1), not left
      // anywhere between that floor and the old 4.62:1 pale tint: the whole
      // point is a visibly deeper blue (2026-11-15 follow-up "有点亮了").
      const resting = contrastRatio(label, done)
      assert.ok(resting >= doneFloor && resting <= 4.45, `${variant}.rowDone sits at ${resting.toFixed(2)}, not just above its ${doneFloor} floor`)
      for (const surface of [done, roles[variant].rowDoneHover]) {
        const dotRatio = contrastRatio(roles[variant].dotDone, surface)
        assert.ok(dotRatio >= 3, `${variant}.dotDone on the finished row = ${dotRatio.toFixed(2)} < 3`)
      }
    } else if (Math.abs(labLightness(done) - labLightness(sidebar)) < 4.5) {
      // The resting fill sits on the legibility / visibility ceiling: one more
      // step toward `fg.blue` must break the ink gate, unless the fill already
      // cleared the separation target.
      const next = mix(done, palette.fg.blue, 0.01)
      assert.ok(
        contrastRatio(label, next) < 4.5,
        `${variant}.rowDone could still move toward fg.blue without hurting legibility (${contrastRatio(label, next).toFixed(2)})`
      )
    }

    const warn = roles[variant].rowWarn
    const fill = hexToRgb(warn)
    const yellow = hexToRgb(palette.ramp.bgYellow)
    const accent = hexToRgb(palette.fg.yellow)
    if (scheme === 'dark') {
      // Dark waiting rows invert: bright amber (`fg.yellow` pulled toward the
      // deep canvas `bgDim`) carrying the deep contrast ink. They stay on the
      // fg.yellow→bgDim line and must keep that ink >= 4.5:1.
      const bgDim = hexToRgb(palette.ramp.bgDim)
      for (const channel of ['r', 'g', 'b']) {
        const low = Math.min(accent[channel], bgDim[channel])
        const high = Math.max(accent[channel], bgDim[channel])
        assert.ok(
          fill[channel] >= low - 1 && fill[channel] <= high + 1,
          `${variant}.rowWarn.${channel} is off the fg.yellow→bgDim line`
        )
      }
      for (const role of ['rowWarn', 'rowWarnHover']) {
        assert.ok(
          contrastRatio(inverted, roles[variant][role]) >= 4.5,
          `${variant}.${role} must keep the inverted ink >= 4.5:1`
        )
      }
      // The palette dark yellow cannot carry the light ink, which is why the
      // dark variants invert instead of reusing it.
      assert.ok(contrastRatio(label, warn) < 4.5, `${variant}.rowWarn should need the inverted ink`)
      assert.ok(Math.abs(labLightness(warn) - labLightness(sidebar)) >= WARN_SEPARATION, `${variant}.rowWarn should be clearly lighter than the sidebar`)
      continue
    }

    // Light: `bg_yellow` deepened toward `fg.yellow` until the visibility floor
    // is met, stopping where the variant's `label-primary` gate runs out
    // (light·medium stops early at 4.5:1; light·soft runs its own 4.2 / 4.1 pair,
    // design §37).
    const warnFloor = ROW_WARN_TEXT_FLOOR[variant] ?? 4.5
    assert.ok(contrastRatio(label, warn) >= warnFloor, `${variant}.rowWarn must keep label-primary >= ${warnFloor}:1`)
    for (const channel of ['r', 'g', 'b']) {
      const values = [yellow[channel], bg0[channel], accent[channel]]
      assert.ok(
        fill[channel] >= Math.min(...values) - 1 && fill[channel] <= Math.max(...values) + 1,
        `${variant}.rowWarn.${channel} is off the bg_yellow→bg0 / fg.yellow line`
      )
    }
    const distance = Math.abs(labLightness(warn) - labLightness(sidebar))
    if (distance < WARN_SEPARATION && variant !== 'light-soft') {
      // The 4.5:1 text gate stopped the deepening on the other light strengths:
      // one more 1% step must break it. light·soft runs its own gate, pinned by
      // the block below.
      const candidate = mix(warn, palette.fg.yellow, 0.01)
      assert.ok(
        contrastRatio(label, candidate) < 4.5,
        `${variant}.rowWarn could still be deepened without hurting legibility (${candidate})`
      )
    }
    if (variant === 'light-soft') {
      // The palette wash sits 0.04 L* from the cream sidebar (2026-11-15 report:
      // "待回答的会话的背景黄色太不明显了"), so the pair is deepened until the
      // band really steps away from it and hover takes one more step.
      assert.ok(distance >= 2, `${variant}.rowWarn is only ${distance.toFixed(2)} L* from the sidebar`)
      assert.ok(
        contrastRatio(label, warn) > contrastRatio(label, roles[variant].rowWarnHover),
        `${variant}.rowWarnHover must be one step deeper than rowWarn`
      )
      const restingGate = ROW_WARN_RESTING_FLOOR[variant]
      const resting = contrastRatio(label, warn)
      assert.ok(resting >= restingGate && resting <= 4.25, `${variant}.rowWarn sits at ${resting.toFixed(2)}, not on its ${restingGate} gate`)
    }
  }
})

test('session-row fills keep the warm / green direction', () => {
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    const warn = hexToRgb(roles[variant].rowWarn)
    const done = hexToRgb(roles[variant].rowDone)
    // The light `bg_green` fill is a pale yellow-green where red and green are
    // two channels apart; the dark fills are the ones that must clearly lean
    // green rather than neutral (2026-10-24 restyle contract).
    if (variant.startsWith('dark')) {
      assert.ok(done.g - done.r >= 8, `${variant}.rowDone must lean green (${roles[variant].rowDone})`)
      // The dark waiting row is a bright amber: a clear red > green > blue
      // ramp, not the old olive or the red it replaced.
      assert.ok(warn.r > warn.g && warn.g > warn.b, `${variant}.rowWarn must be an amber ramp (${roles[variant].rowWarn})`)
      assert.ok(warn.r - warn.b >= 30, `${variant}.rowWarn must read as yellow (${roles[variant].rowWarn})`)
    }
    // Yellow family: red and green both well above blue.
    assert.ok(Math.min(warn.r, warn.g) - warn.b >= 8, `${variant}.rowWarn must lean yellow (${roles[variant].rowWarn})`)
    assert.ok(warn.g > warn.b, `${variant}.rowWarn must not read as red (${roles[variant].rowWarn})`)
  }
})

test('ongoing session-row fills come from the palette bg_green and stay legible', () => {
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const state = { ...DEFAULT_STATE, [scheme]: strength }
    const palette = resolvePalette(state)[scheme]
    const { label } = surfacesOf(variant)
    const floor = ROW_ONGOING_TEXT_FLOOR[variant] ?? 4.5
    const endpoints = (variant === 'light-soft'
      ? ['#ffffff', palette.fg.green]
      : [palette.ramp.bgGreen, palette.ramp.bg0, palette.fg.green]
    ).map(hexToRgb)
    for (const role of ['rowOngoing', 'rowOngoingHover']) {
      assert.ok(
        contrastRatio(label, roles[variant][role]) >= floor,
        `${variant}.${role} must keep label-primary >= ${floor}:1`
      )
      const fill = hexToRgb(roles[variant][role])
      for (const channel of ['r', 'g', 'b']) {
        const low = Math.min(...endpoints.map((entry) => entry[channel])) - 1
        const high = Math.max(...endpoints.map((entry) => entry[channel])) + 1
        assert.ok(
          fill[channel] >= low && fill[channel] <= high,
          `${variant}.${role}.${channel} left the ${variant === 'light-soft' ? 'white / fg.green' : 'bg_green → bg0 / fg.green'} range`
        )
      }
    }
    const fill = hexToRgb(roles[variant].rowOngoing)
    assert.ok(fill.g > fill.r && fill.g > fill.b, `${variant}.rowOngoing must lean green (${roles[variant].rowOngoing})`)
    if (variant !== 'light-soft') {
      const { sidebar } = surfacesOf(variant)
      // The finished row's separation target (4.5 L*) is shared, and the ink
      // gate is what stops the light·medium step early (3.50 L*); the fill must
      // at least clear the waiting row's floor with the rounding tolerance.
      const distance = Math.abs(labLightness(roles[variant].rowOngoing) - labLightness(sidebar))
      assert.ok(distance >= 3.4, `${variant}.rowOngoing is only ${distance.toFixed(2)} L* from the sidebar`)
    } else {
      assert.ok(
        contrastRatio(label, roles[variant].rowOngoing) < 4.5,
        'light-soft.rowOngoing is the documented sub-4.5 pair'
      )
    }
  }
})

test('error session-row fills come from the palette bg_red and stay legible', () => {
  const roles = colorModeRoles()
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const state = { ...DEFAULT_STATE, [scheme]: strength }
    const palette = resolvePalette(state)[scheme]
    const { label, sidebar } = surfacesOf(variant)
    const floor = ROW_ERROR_TEXT_FLOOR[variant] ?? 4.5
    const endpoints = (variant === 'light-soft'
      ? ['#ffffff', palette.fg.red]
      : [palette.ramp.bgRed, palette.ramp.bg0, palette.fg.red]
    ).map(hexToRgb)
    for (const role of ['rowError', 'rowErrorHover']) {
      assert.ok(
        contrastRatio(label, roles[variant][role]) >= floor,
        `${variant}.${role} must keep label-primary >= ${floor}:1`
      )
      const fill = hexToRgb(roles[variant][role])
      for (const channel of ['r', 'g', 'b']) {
        const low = Math.min(...endpoints.map((entry) => entry[channel])) - 1
        const high = Math.max(...endpoints.map((entry) => entry[channel])) + 1
        assert.ok(
          fill[channel] >= low && fill[channel] <= high,
          `${variant}.${role}.${channel} left the ${variant === 'light-soft' ? 'white / fg.red' : 'bg_red → bg0 / fg.red'} range`
        )
      }
    }
    const fill = hexToRgb(roles[variant].rowError)
    assert.ok(fill.r > fill.g && fill.r > fill.b, `${variant}.rowError must lean red (${roles[variant].rowError})`)
    const dot = hexToRgb(roles[variant].dotError)
    assert.ok(dot.r > dot.g && dot.r > dot.b, `${variant}.dotError must lean red (${roles[variant].dotError})`)
    assert.ok(
      contrastRatio(label, roles[variant].rowError) > contrastRatio(label, roles[variant].rowErrorHover),
      `${variant}.rowErrorHover must be one step stronger than rowError`
    )
    if (variant !== 'light-soft') {
      const distance = Math.abs(labLightness(roles[variant].rowError) - labLightness(sidebar))
      assert.ok(distance >= 3, `${variant}.rowError is only ${distance.toFixed(2)} L* from the sidebar`)
      if (scheme === 'dark') {
        assert.ok(
          labLightness(roles[variant].rowError) > labLightness(palette.ramp.bgRed),
          `${variant}.rowError must stay lifted above the palette bg_red`
        )
        for (const surface of [roles[variant].rowError, roles[variant].rowErrorHover]) {
          const dotRatio = contrastRatio(roles[variant].dotError, surface)
          assert.ok(dotRatio >= 3, `${variant}.dotError on the failed row = ${dotRatio.toFixed(2)} < 3`)
        }
      }
    } else {
      const distance = Math.abs(labLightness(roles[variant].rowError) - labLightness(sidebar))
      assert.ok(distance >= 2, `${variant}.rowError is only ${distance.toFixed(2)} L* from the sidebar`)
      assert.ok(
        contrastRatio(label, roles[variant].rowError) < 4.5,
        'light-soft.rowError is the documented sub-4.5 pair'
      )
    }
  }
})

test('colorModeDataset maps both strengths and the always-on scope anchor', () => {
  for (const light of STRENGTHS) {
    for (const dark of STRENGTHS) {
      assert.deepEqual(colorModeDataset({ light, dark }), {
        'data-everforest-color-mode': 'on',
        'data-everforest-light': light,
        'data-everforest-dark': dark
      })
    }
  }
  // Color mode is a shipped default with no switch: even a stale state object
  // still carrying the retired flag maps to the same always-on anchor.
  assert.equal(colorModeDataset({ light: 'hard', dark: 'soft', colorMode: false })[COLOR_MODE_ATTRS.mode], 'on')
  assert.equal(colorModeDataset({ light: 'hard', dark: 'soft' })[COLOR_MODE_ATTRS.mode], 'on')
})

test('colorModeStyles defines one complete custom-property block per variant', () => {
  const roles = colorModeRoles()
  const rules = styleRules(colorModeStyles())
  // The variant blocks are the only rules that define the role custom properties
  // (the dark waiting-row ink rules also mention `body`, so key on the variables).
  const blocks = rules.filter((rule) => declarationsOf(rule.body).has('--everforest-color-h1'))
  assert.equal(blocks.length, 6, 'expected light/dark × hard/medium/soft blocks')
  for (const scheme of ['light', 'dark']) {
    for (const strength of STRENGTHS) {
      const selector = blockSelector(scheme, strength)
      const block = blocks.find((rule) => rule.selector === selector)
      assert.ok(block, `missing block ${selector}`)
      const declarations = declarationsOf(block.body)
      assert.deepEqual([...declarations.keys()].sort(), [...COLOR_VARIABLES].sort(), `${scheme}-${strength}: variables`)
      for (const role of EMITTED_ROLE_KEYS) {
        const variable = ROLE_VARIABLES[role]
        assert.equal(declarations.get(variable), roles[`${scheme}-${strength}`][role], `${scheme}-${strength}: ${variable}`)
      }
      for (const role of UNUSED_ROLE_KEYS) {
        assert.equal(declarations.has(ROLE_VARIABLES[role]), false, `${scheme}-${strength}: ${role} is consumed by another sheet, not emitted here`)
      }
    }
  }
})

test('colorModeStyles scopes every rule to the mode being on', () => {
  const css = colorModeStyles()
  const rules = styleRules(css)
  assert.equal(rules.length, 6 + EXPECTED_RULES.length + EXPECTED_LITERAL_RULES.length)
  for (const rule of rules) {
    assert.ok(rule.selector.startsWith(STYLE_SCOPE), `unscoped selector: ${rule.selector}`)
  }
  assert.doesNotMatch(css, /!important/)
  assert.match(css, /\n$/, 'stylesheet should end with a newline')
})

test('colorModeStyles carries every required element rule', () => {
  const rules = styleRules(colorModeStyles())
  for (const [selector, property, variable] of EXPECTED_RULES) {
    const rule = findRule(rules, selector, property)
    assert.ok(rule, `missing selector: ${selector}`)
    assert.equal(declarationsOf(rule.body).get(property), `var(${variable})`, `${selector} ${property}`)
  }
  // Each hover fill comes after its base fill, or the base would win.
  const selectors = rules.map((rule) => rule.selector)
  for (const [state, hoverRole] of [['warning', 'warn'], ['done', 'done'], ['error', 'error']]) {
    const base = `${SESSION_ROW}:has([data-state="${state}"]):not([aria-selected="true"])`
    const hover = `${SESSION_ROW}:has([data-state="${state}"]):not([aria-selected="true"]):hover`
    assert.ok(selectors.indexOf(hover) > selectors.indexOf(base), `${state}: hover rule must follow the base rule`)
    assert.ok(hoverRole.length > 0)
  }
})

test('colorModeStyles carries the literal rules (heading emphasis, quote fill shape)', () => {
  const rules = styleRules(colorModeStyles())
  for (const [selector, declarations] of EXPECTED_LITERAL_RULES) {
    for (const [property, value] of declarations) {
      const rule = findRule(rules, selector, property)
      assert.ok(rule, `missing rule: ${selector}`)
      assert.equal(declarationsOf(rule.body).get(property), value, `${selector} ${property}`)
    }
  }
  // `color: inherit` must win over the `strong` / `em` colour rule.
  const selectors = rules.map((rule) => rule.selector)
  const inheritAt = selectors.indexOf(`${MARKDOWN_SCOPE} :where(h1,h2,h3,h4,h5,h6) :is(strong,em)`)
  assert.ok(inheritAt > selectors.indexOf(`${MARKDOWN_SCOPE} strong`), 'heading emphasis rule must follow the strong rule')
  assert.ok(inheritAt > selectors.indexOf(`${MARKDOWN_SCOPE} em`), 'heading emphasis rule must follow the em rule')
})

test('colorModeStyles only contains valid #RRGGBB colours and declared variables', () => {
  const css = colorModeStyles()
  const rules = styleRules(css)
  const declared = new Set()
  for (const rule of rules) {
    for (const name of declarationsOf(rule.body).keys()) {
      if (name.startsWith('--')) declared.add(name)
    }
  }
  for (const variable of COLOR_VARIABLES) assert.ok(declared.has(variable), `missing variable ${variable}`)

  const hexes = css.match(/#[0-9a-zA-Z]+/g) ?? []
  // Six variant blocks; every other colour in the sheet is a var() reference.
  assert.equal(hexes.length, 6 * COLOR_VARIABLES.length)
  for (const hex of hexes) assert.match(hex, HEX, `invalid colour ${hex}`)

  for (const rule of rules) {
    for (const value of declarationsOf(rule.body).values()) {
      // Every reference counts, including the ones nested in `color-mix()` or a
      // shorthand — otherwise a typo inside a composite value would ship.
      for (const usage of value.matchAll(/var\((--[a-z0-9-]+)/g)) {
        assert.ok(
          declared.has(usage[1]) || ALLOWED_EXTERNAL_VARIABLES.has(usage[1]),
          `undeclared variable ${usage[1]} in ${rule.selector}`
        )
      }
    }
  }
})
