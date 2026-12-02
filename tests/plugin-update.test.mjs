import assert from 'node:assert/strict'
import { test } from 'node:test'

import { COLOR_MODE_ATTRS } from '../src/color-mode.js'
import { CHROME_SCOPE } from '../src/css-utils.js'
import { contrastRatio } from '../src/color.js'
import { DEFAULT_STATE, SCHEMES, STRENGTHS, resolvePalette } from '../src/palette.js'
import { tokensFor } from '../src/tokens.js'
import {
  PLUGIN_UPDATE_BADGE_DARK_CONTRAST,
  PLUGIN_UPDATE_BADGE_LIGHT_CONTRAST,
  PLUGIN_UPDATE_BODY,
  PLUGIN_UPDATE_TEXT_DARK_CONTRAST,
  PLUGIN_UPDATE_TEXT_LIGHT_CONTRAST,
  UPDATE_OUTCOME_GLYPH,
  UPDATE_STEP,
  UPDATE_STEP_DOT,
  UPDATE_STEP_LABEL,
  pluginUpdateRoles,
  pluginUpdateStyles
} from '../src/plugin-update.js'

/** All six variants, `light-hard` … `dark-soft`. */
const VARIANT_NAMES = SCHEMES.flatMap((scheme) => STRENGTHS.map((strength) => `${scheme}-${strength}`))

/**
 * Pinned colours of the plugin-update dialog: the interaction accent
 * `statusline1` for finished steps / solid badges and the palette `red` for
 * failed ones.
 */
const EXPECTED = {
  'light-hard': { green: '#93B259', red: '#F85552', ink: '#FFFBEF', label: '#5C6A72' },
  'light-medium': { green: '#93B259', red: '#F85552', ink: '#FDF6E3', label: '#5C6A72' },
  'light-soft': { green: '#93B259', red: '#F85552', ink: '#F3EAD3', label: '#5C6A72' },
  'dark-hard': { green: '#A7C080', red: '#E67E80', ink: '#272E33', label: '#D3C6AA' },
  'dark-medium': { green: '#A7C080', red: '#E67E80', ink: '#2D353B', label: '#D3C6AA' },
  'dark-soft': { green: '#A7C080', red: '#E67E80', ink: '#333C43', label: '#D3C6AA' }
}

test('the four update-dialog floors are pinned to literals', () => {
  // Pinned as literals (not just imported) so weakening the constant cannot
  // make both the checker and this suite green at the same time.
  assert.equal(PLUGIN_UPDATE_TEXT_DARK_CONTRAST, 4.0)
  assert.equal(PLUGIN_UPDATE_TEXT_LIGHT_CONTRAST, 1.9)
  assert.equal(PLUGIN_UPDATE_BADGE_DARK_CONTRAST, 4.5)
  assert.equal(PLUGIN_UPDATE_BADGE_LIGHT_CONTRAST, 1.95)
})

/** The scope of one variant's rules. */
function scopeOf(scheme, strength) {
  return scheme === 'dark'
    ? `html[${COLOR_MODE_ATTRS.dark}="${strength}"] body[data-ds-dark-theme]`
    : `html[${COLOR_MODE_ATTRS.light}="${strength}"] body:not([data-ds-dark-theme])`
}

const styleRules = (css) => css.split('\n\n').filter(Boolean)

test('one colour set per variant, pinned to the palette interaction accent', () => {
  const roles = pluginUpdateRoles()
  assert.deepEqual(Object.keys(roles).sort(), [...VARIANT_NAMES].sort())
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const palette = resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme]
    assert.deepEqual(roles[variant], {
      green: palette.fg.statusline1,
      red: palette.fg.red,
      // Both schemes take the scheme canvas `bg0` as the badge ink.
      ink: palette.ramp.bg0,
      label: palette.fg.fg
    }, variant)
    assert.deepEqual(roles[variant], EXPECTED[variant], `${variant}: pinned values drifted`)
    // The light schemes must read the lighter `#93B259` (2026-11-08 follow-up:
    // the light dialog's 完成 button is that green); dark is unchanged.
    if (scheme === 'light') assert.equal(roles[variant].green, '#93B259', `${variant}: light green must be statusline1`)
  }
})

test('the step text and the solid badge keep their documented floors', () => {
  const roles = pluginUpdateRoles()
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const tokens = tokensFor({ ...DEFAULT_STATE, [scheme]: strength })
    const surface = tokens['--dsw-alias-bg-module-platform'][scheme]
    const textRatio = contrastRatio(roles[variant].green, surface)
    const badgeRatio = contrastRatio(roles[variant].ink, roles[variant].green)
    const textFloor = scheme === 'dark' ? PLUGIN_UPDATE_TEXT_DARK_CONTRAST : PLUGIN_UPDATE_TEXT_LIGHT_CONTRAST
    const badgeFloor = scheme === 'dark' ? PLUGIN_UPDATE_BADGE_DARK_CONTRAST : PLUGIN_UPDATE_BADGE_LIGHT_CONTRAST
    assert.ok(textRatio >= textFloor, `${variant}: step text = ${textRatio.toFixed(2)} < ${textFloor}`)
    assert.ok(badgeRatio >= badgeFloor, `${variant}: badge ink = ${badgeRatio.toFixed(2)} < ${badgeFloor}`)
    // The dark schemes keep a real AA badge and a readable step text.
    if (scheme === 'dark') {
      assert.ok(badgeRatio >= 4.5, `${variant}: dark badge ink = ${badgeRatio.toFixed(2)} < 4.5`)
      assert.ok(textRatio >= 4.0, `${variant}: dark step text = ${textRatio.toFixed(2)} < 4.0`)
    }
  }
})

test('the sheet emits variant variables and five shared rules with the dialog stable hooks', () => {
  const css = pluginUpdateStyles()
  const rules = styleRules(css)
  assert.equal(rules.length, SCHEMES.length * STRENGTHS.length + 5)
  assert.equal(PLUGIN_UPDATE_BODY, '[data-plugin-update]')
  assert.equal(UPDATE_STEP, `${PLUGIN_UPDATE_BODY} [data-state]`)
  assert.equal(UPDATE_STEP_LABEL, `${UPDATE_STEP} > span:last-child`)
  assert.equal(UPDATE_STEP_DOT, `${UPDATE_STEP} > span:first-child`)
  assert.equal(UPDATE_OUTCOME_GLYPH, `${PLUGIN_UPDATE_BODY} > [role="status"] > [data-tone="success"]`)
  for (const scheme of SCHEMES) {
    for (const strength of STRENGTHS) {
      const variant = `${scheme}-${strength}`
      const scope = scopeOf(scheme, strength)
      const expected = EXPECTED[variant]
      const vars = rules.find((rule) => rule.startsWith(`${scope} {`))
      assert.ok(vars, `${variant}: missing variant variable block`)
      assert.ok(vars.includes(`--everforest-update-green: ${expected.green};`), `${variant}: green var`)
      assert.ok(vars.includes(`--everforest-update-red: ${expected.red};`), `${variant}: red var`)
      assert.ok(vars.includes(`--everforest-update-ink: ${expected.ink};`), `${variant}: ink var`)
      assert.ok(vars.includes(`--everforest-update-label: ${expected.label};`), `${variant}: label var`)
    }
  }
  const ruleOf = (prefix) => rules.find((rule) => rule.startsWith(`${CHROME_SCOPE} ${prefix} {`))
  assert.ok(ruleOf(UPDATE_STEP_LABEL)?.includes('color: var(--everforest-update-label);'))
  assert.ok(ruleOf(`${UPDATE_STEP}[data-state="done"] > span:last-child`)?.includes('color: var(--everforest-update-green);'))
  assert.ok(ruleOf(`${UPDATE_STEP}[data-state="failed"] > span:last-child`)?.includes('color: var(--everforest-update-red);'))
  const badge = ruleOf(`${UPDATE_STEP}[data-state="done"] > span:first-child`)
  assert.ok(badge?.includes('background: var(--everforest-update-green);'))
  assert.ok(badge?.includes('color: var(--everforest-update-ink);'))
  const glyph = ruleOf(UPDATE_OUTCOME_GLYPH)
  assert.ok(glyph?.includes('background: var(--everforest-update-green);'))
  assert.ok(glyph?.includes('color: var(--everforest-update-ink);'))
})

test('the update-dialog sheet is always-on, un-gated and uses no !important', () => {
  const css = pluginUpdateStyles()
  assert.ok(!css.includes('data-everforest-color-mode'), 'the sheet must not be gated by the color mode')
  assert.ok(!css.includes('!important'))
  assert.ok(css.includes('body[data-ds-dark-theme]'))
  assert.ok(css.includes('body:not([data-ds-dark-theme])'))
})
