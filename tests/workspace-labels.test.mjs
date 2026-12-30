import assert from 'node:assert/strict'
import { test } from 'node:test'

import { COLOR_MODE_ATTRS } from '../src/color-mode.js'
import { CHROME_SCOPE, schemeScope } from '../src/css-utils.js'
import { contrastRatio, hexToRgb, mix, rgbToHex } from '../src/color.js'
import { DEFAULT_STATE, SCHEMES, STRENGTHS, resolvePalette } from '../src/palette.js'
import { tokensFor } from '../src/tokens.js'
import {
  WORKSPACE_ACTIVE_FOLDER,
  WORKSPACE_CURRENT_ATTR,
  WORKSPACE_CURRENT_FOLDER,
  WORKSPACE_CURRENT_FOLDER_COLLAPSED,
  WORKSPACE_CURRENT_FONT_WEIGHT,
  WORKSPACE_CURRENT_LABEL,
  WORKSPACE_LABEL,
  WORKSPACE_LABEL_DARK_HOVER_CONTRAST,
  WORKSPACE_LABEL_DARK_RESTING_CONTRAST,
  WORKSPACE_LABEL_FONT_WEIGHT,
  WORKSPACE_LABEL_LIGHT_HOVER_CONTRAST,
  WORKSPACE_LABEL_LIGHT_RESTING_CONTRAST,
  WORKSPACE_LABEL_SHARED_RULES,
  WORKSPACE_ROW,
  workspaceLabelRoles,
  workspaceLabelStyles
} from '../src/workspace-labels.js'

/** All six variants, `light-hard` … `dark-soft`. */
const VARIANT_NAMES = SCHEMES.flatMap((scheme) => STRENGTHS.map((strength) => `${scheme}-${strength}`))

/**
 * Pinned colors of the 2026-11-08 workspace folder names: the palette **text
 * green** `green` verbatim in every variant (dark `#A7C080`, light `#8DA101`).
 * Upstream keeps two greens apart — `green` is the foreground text colour
 * (Function Names / Strings / Search Highlights) while `statusline1` is the
 * lighter `#93B259` *background* — and the user confirmed the text one is the
 * deeper one; in the dark schemes both are `#A7C080`.
 */
const EXPECTED = {
  'light-hard': '#8DA101',
  'light-medium': '#8DA101',
  'light-soft': '#8DA101',
  'dark-hard': '#A7C080',
  'dark-medium': '#A7C080',
  'dark-soft': '#A7C080'
}

/**
 * The resting sidebar fill and the hover overlay of one variant, composited the
 * same way `scripts/check-contrast.mjs` (and the browser) does: the translucent
 * `interactive-bg-hover` token flattened over the sidebar surface.
 * @param {'light' | 'dark'} scheme
 * @param {'hard' | 'medium' | 'soft'} strength
 * @returns {{ sidebar: string, hover: string }}
 */
function surfacesOf (scheme, strength) {
  const tokens = tokensFor({ ...DEFAULT_STATE, [scheme]: strength })
  const sidebar = tokens['--dsw-specific-sidebar-fill'][scheme]
  const { r, g, b, a } = hexToRgb(tokens['--dsw-alias-interactive-bg-hover'][scheme])
  return { sidebar, hover: mix(sidebar, rgbToHex({ r, g, b, a: 1 }), a) }
}

/** The scope of one variant's rule. */
function scopeOf(scheme, strength) {
  return scheme === 'dark'
    ? `html[${COLOR_MODE_ATTRS.dark}="${strength}"] body[data-ds-dark-theme]`
    : `html[${COLOR_MODE_ATTRS.light}="${strength}"] body:not([data-ds-dark-theme])`
}

const styleRules = (css) => css.split('\n\n').filter(Boolean)

test('one green current-path folder-name colour per variant, pinned to the 2026-11-08 values', () => {
  const roles = workspaceLabelRoles()
  assert.deepEqual(Object.keys(roles).sort(), [...VARIANT_NAMES].sort())
  for (const variant of VARIANT_NAMES) {
    assert.equal(roles[variant].toLowerCase(), EXPECTED[variant].toLowerCase(), variant)
    assert.match(roles[variant], /^#[0-9a-f]{6}$/i, `${variant} must be an opaque #RRGGBB`)
  }
})

test('the current-path colours are the palette text green, untouched', () => {
  const roles = workspaceLabelRoles()
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const palette = resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme]
    assert.equal(
      roles[variant].toLowerCase(),
      palette.fg.green.toLowerCase(),
      `${variant}: the current path must use the palette text green`
    )
  }
})

test('the current-path folder name keeps four documented floors: resting and hover, per scheme', () => {
  const roles = workspaceLabelRoles()
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const { sidebar, hover } = surfacesOf(scheme, strength)
    const color = roles[variant]
    const restingRatio = contrastRatio(color, sidebar)
    const hoverRatio = contrastRatio(color, hover)
    const restingFloor = scheme === 'dark'
      ? WORKSPACE_LABEL_DARK_RESTING_CONTRAST
      : WORKSPACE_LABEL_LIGHT_RESTING_CONTRAST
    const hoverFloor = scheme === 'dark'
      ? WORKSPACE_LABEL_DARK_HOVER_CONTRAST
      : WORKSPACE_LABEL_LIGHT_HOVER_CONTRAST
    assert.ok(
      restingRatio >= restingFloor,
      `${variant}: folder name on the resting sidebar row = ${restingRatio.toFixed(2)} < ${restingFloor}`
    )
    assert.ok(
      hoverRatio >= hoverFloor,
      `${variant}: folder name on the hover overlay = ${hoverRatio.toFixed(2)} < ${hoverFloor}`
    )
    if (scheme === 'dark') {
      // Resting rows stay a real WCAG AA pair (5.00–6.17:1); only the hover
      // overlay carries the documented 4.0 trade-off.
      assert.ok(restingRatio >= 4.5, `${variant}: dark resting row = ${restingRatio.toFixed(2)} < 4.5`)
    } else {
      // The light palette cannot go higher without turning the accent into the
      // grey ink; the user explicitly asked for the reference light green.
      assert.ok(restingRatio < 4.5, `${variant}: light folder name unexpectedly reached 4.5:1 (update the deviation)`)
    }
  }
})

test('the four documented floors are pinned to literals', () => {
  // Pinned as literals (not just imported) so weakening the constant cannot
  // make both the checker and this suite green at the same time.
  assert.equal(WORKSPACE_LABEL_DARK_RESTING_CONTRAST, 4.5)
  assert.equal(WORKSPACE_LABEL_DARK_HOVER_CONTRAST, 4.0)
  assert.equal(WORKSPACE_LABEL_LIGHT_RESTING_CONTRAST, 2.3)
  assert.equal(WORKSPACE_LABEL_LIGHT_HOVER_CONTRAST, 2.1)
})

test('the sheet emits scheme variables and five shared rules: neutral 500, current-path green/700, its folder fill, and the fallback active glyph', () => {
  const css = workspaceLabelStyles()
  const rules = styleRules(css)
  assert.equal(WORKSPACE_LABEL_SHARED_RULES, 5)
  assert.equal(rules.length, SCHEMES.length + WORKSPACE_LABEL_SHARED_RULES)
  assert.equal(WORKSPACE_ROW, '[role="treeitem"][data-row-key^="workspace:"]')
  assert.equal(WORKSPACE_LABEL, `${WORKSPACE_ROW} [class*="projectText"]`)
  assert.equal(WORKSPACE_ACTIVE_FOLDER, `${WORKSPACE_ROW} [class*="folderActive"]`)
  assert.equal(WORKSPACE_CURRENT_ATTR, 'data-everforest-workspace-current')
  assert.equal(WORKSPACE_CURRENT_LABEL, `${WORKSPACE_ROW}[${WORKSPACE_CURRENT_ATTR}] [class*="projectText"]`)
  assert.equal(WORKSPACE_CURRENT_FOLDER, `${WORKSPACE_ROW}[${WORKSPACE_CURRENT_ATTR}] > [class*="folder"]`)
  assert.equal(WORKSPACE_CURRENT_FOLDER_COLLAPSED, `${WORKSPACE_ROW}[${WORKSPACE_CURRENT_ATTR}][aria-expanded="false"] > [class*="folder"]`)
  assert.equal(WORKSPACE_LABEL_FONT_WEIGHT, 500)
  assert.equal(WORKSPACE_CURRENT_FONT_WEIGHT, 700)
  for (const scheme of SCHEMES) {
    const scope = schemeScope(scheme)
    const vars = rules.find((entry) => entry.startsWith(`${scope} {`))
    assert.ok(vars, `missing variable block for ${scheme}`)
    assert.ok(vars.includes(`--everforest-workspace-label: ${EXPECTED[`${scheme}-hard`]};`), `${scheme}: wrong colour`)
  }
  const nameRule = rules.find((entry) => entry.startsWith(`${CHROME_SCOPE} ${WORKSPACE_LABEL} {`))
  assert.ok(nameRule, 'missing name rule')
  assert.ok(nameRule.includes('font-weight: 500;'), 'ordinary workspace names use the neutral 500 weight')
  assert.ok(!nameRule.includes('color:'), 'ordinary names keep DSH label-primary instead of the green')
  const currentNameRule = rules.find((entry) => entry.startsWith(`${CHROME_SCOPE} ${WORKSPACE_CURRENT_LABEL} {`))
  assert.ok(currentNameRule, 'missing current-path name rule')
  assert.ok(currentNameRule.includes('color: var(--everforest-workspace-label);'))
  assert.ok(currentNameRule.includes('font-weight: 700;'), 'current-path names use the requested 700 bold')
  const currentFolderRule = rules.find((entry) => entry.startsWith(`${CHROME_SCOPE} ${WORKSPACE_CURRENT_FOLDER} {`))
  assert.ok(currentFolderRule, 'missing current-path folder rule')
  assert.ok(currentFolderRule.includes('color: var(--everforest-workspace-label);'))
  assert.ok(currentFolderRule.includes('position: relative;'))
  assert.ok(currentFolderRule.includes('isolation: isolate;'))
  const fillRule = rules.find((entry) => entry.startsWith(`${CHROME_SCOPE} ${WORKSPACE_CURRENT_FOLDER_COLLAPSED}::before {`))
  assert.ok(fillRule, 'missing folded current-path folder fill')
  assert.ok(fillRule.includes('content: "";'))
  assert.ok(fillRule.includes('background-color: currentColor;'))
  assert.ok(fillRule.includes('opacity: 0.2;'))
  assert.ok(fillRule.includes('data:image/svg+xml'))
  assert.ok(fillRule.includes('-webkit-mask: url('))
  assert.ok(fillRule.includes('mask: url('))
  assert.ok(!fillRule.includes('color: var(--everforest-workspace-label)'), 'the folded fill follows the current green through currentColor')
  const folderRule = rules.find((entry) => entry.startsWith(`${CHROME_SCOPE} ${WORKSPACE_ACTIVE_FOLDER} {`))
  assert.ok(folderRule, 'missing active-folder rule')
  assert.ok(folderRule.includes('color: var(--everforest-workspace-label);'))
  assert.ok(!folderRule.includes('font-weight'), 'the glyph rule must not change weight')
})

test('the current-path and fallback active-folder glyphs use the same green as the bold name, not the lighter accent', () => {
  // DSH's own `.folderActive` paints `statusline1` (light `#93B259`); the
  // 2026-11-13 request re-inks that glyph with the text green so the whole row
  // reads as one green. In the dark schemes both roles are the same hex.
  const roles = workspaceLabelRoles()
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const palette = resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme]
    assert.equal(roles[variant].toLowerCase(), palette.fg.green.toLowerCase(), variant)
    if (scheme === 'light') {
      assert.notEqual(palette.fg.green.toLowerCase(), palette.fg.statusline1.toLowerCase())
    } else {
      assert.equal(palette.fg.green.toLowerCase(), palette.fg.statusline1.toLowerCase())
    }
  }
})

test('the workspace-label sheet is always-on, un-gated and uses no !important', () => {
  const css = workspaceLabelStyles()
  assert.ok(!css.includes('data-everforest-color-mode'), 'the sheet must not be gated by the color mode')
  assert.ok(!css.includes('!important'))
  assert.ok(css.includes('body[data-ds-dark-theme]'))
  assert.ok(css.includes('body:not([data-ds-dark-theme])'))
})
