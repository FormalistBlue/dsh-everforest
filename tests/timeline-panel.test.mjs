import assert from 'node:assert/strict'
import { test } from 'node:test'

import { COLOR_MODE_ATTRS } from '../src/color-mode.js'
import { contrastRatio } from '../src/color.js'
import { schemeScope } from '../src/css-utils.js'
import { DEFAULT_STATE, SCHEMES, STRENGTHS, resolvePalette } from '../src/palette.js'
import { tokensFor } from '../src/tokens.js'
import {
  TIMELINE_DOCK,
  TIMELINE_LEVEL_TOKEN,
  TIMELINE_LINK_TOKEN,
  TIMELINE_PANEL,
  TIMELINE_PANEL_RULES,
  TIMELINE_SCOPES,
  timelineAccentRoles,
  timelinePanelStyles
} from '../src/timeline-panel.js'

/** All six variants, `light-hard` … `dark-soft`. */
const VARIANT_NAMES = SCHEMES.flatMap((scheme) => STRENGTHS.map((strength) => `${scheme}-${strength}`))

/**
 * Pinned colours of the 2026-12-13 timeline report (「这些蓝色应该改成主题绿色」):
 * the tab label / now line / focus rings take the palette **text green**
 * (light `#8DA101`, dark `#A7C080`), the level-0 marker takes the **accent**
 * green `statusline1` (light `#93B259`, dark `#A7C080` — the same hex as the text
 * green, as in every other dark role).
 */
const EXPECTED_LINK = {
  'light-hard': '#8DA101',
  'light-medium': '#8DA101',
  'light-soft': '#8DA101',
  'dark-hard': '#A7C080',
  'dark-medium': '#A7C080',
  'dark-soft': '#A7C080'
}

const EXPECTED_LEVEL = {
  'light-hard': '#93B259',
  'light-medium': '#93B259',
  'light-soft': '#93B259',
  'dark-hard': '#A7C080',
  'dark-medium': '#A7C080',
  'dark-soft': '#A7C080'
}

/**
 * Measured light-scheme floors of the two accents on the panel canvas
 * (`--dsw-alias-bg-base`, which is what the sidebar pane paints):
 *   link  2.42 (light·soft) … 2.81 (light·hard)
 *   level 2.00 (light·soft) … 2.32 (light·hard)
 * Both ride the documented light-scheme trade-off the workspace folder names
 * already carry (2.35–2.68:1 in `src/workspace-labels.js`): the user asked for
 * the theme green verbatim, and the light palette has no deeper green without
 * leaving the upstream colour.
 */
export const TIMELINE_LIGHT_LINK_CONTRAST = 2.4
export const TIMELINE_LIGHT_LEVEL_CONTRAST = 2.0

/**
 * Measured dark-scheme floors: 5.62 (dark·soft) … 6.88 (dark·hard) for both
 * accents — a real WCAG AA pair, pinned at AA so a future palette edit cannot
 * quietly drop the dark schemes below it.
 */
export const TIMELINE_DARK_CONTRAST = 4.5

const styleRules = (css) => css.split('\n\n').filter(Boolean)

/** The panel canvas of one variant: the right sidebar paints `bg-base`. */
function canvasOf (scheme, strength) {
  const tokens = tokensFor({ ...DEFAULT_STATE, [scheme]: strength })
  return tokens['--dsw-alias-bg-base'][scheme]
}

test('one link green and one level green per variant, pinned to the 2026-12-13 values', () => {
  const roles = timelineAccentRoles()
  assert.deepEqual(Object.keys(roles).sort(), [...VARIANT_NAMES].sort())
  for (const variant of VARIANT_NAMES) {
    assert.equal(roles[variant].link.toLowerCase(), EXPECTED_LINK[variant].toLowerCase(), `${variant} link`)
    assert.equal(roles[variant].level.toLowerCase(), EXPECTED_LEVEL[variant].toLowerCase(), `${variant} level`)
    assert.match(roles[variant].link, /^#[0-9a-f]{6}$/i, `${variant} link must be an opaque #RRGGBB`)
    assert.match(roles[variant].level, /^#[0-9a-f]{6}$/i, `${variant} level must be an opaque #RRGGBB`)
  }
})

test('the accents are the palette text green and the palette interaction accent, untouched', () => {
  const roles = timelineAccentRoles()
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const palette = resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme]
    assert.equal(roles[variant].link.toLowerCase(), palette.fg.green.toLowerCase(), `${variant}: link`)
    assert.equal(roles[variant].level.toLowerCase(), palette.fg.statusline1.toLowerCase(), `${variant}: level`)
  }
})

test('level 0 stays distinguishable from level 1 in the light schemes', () => {
  // DSH paints level 1 with `--dsw-alias-state-success-primary`, which this theme
  // maps to the text green; the level-0 marker must not collapse into the same
  // hex where the palette still offers two greens.
  const roles = timelineAccentRoles()
  for (const variant of VARIANT_NAMES) {
    const [scheme] = variant.split('-')
    const success = tokensFor({ ...DEFAULT_STATE, [scheme]: scheme === 'light' ? 'hard' : 'soft' })[
      '--dsw-alias-state-success-primary'
    ][scheme]
    if (scheme === 'light') {
      assert.notEqual(roles[variant].level.toLowerCase(), success.toLowerCase(), `${variant}: level 0 collapsed into level 1`)
    } else {
      // Upstream's dark palette has a single green, so the two levels share it.
      assert.equal(roles[variant].level.toLowerCase(), success.toLowerCase(), `${variant}: dark greens diverged`)
    }
  }
})

test('the accents keep the documented floors: light trade-off, dark AA', () => {
  const roles = timelineAccentRoles()
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const canvas = canvasOf(scheme, strength)
    const linkRatio = contrastRatio(roles[variant].link, canvas)
    const levelRatio = contrastRatio(roles[variant].level, canvas)
    if (scheme === 'dark') {
      assert.ok(linkRatio >= TIMELINE_DARK_CONTRAST, `${variant}: link on canvas = ${linkRatio.toFixed(2)} < 4.5`)
      assert.ok(levelRatio >= TIMELINE_DARK_CONTRAST, `${variant}: level on canvas = ${levelRatio.toFixed(2)} < 4.5`)
    } else {
      assert.ok(linkRatio >= TIMELINE_LIGHT_LINK_CONTRAST, `${variant}: link on canvas = ${linkRatio.toFixed(2)} < 2.4`)
      assert.ok(levelRatio >= TIMELINE_LIGHT_LEVEL_CONTRAST, `${variant}: level on canvas = ${levelRatio.toFixed(2)} < 2.0`)
      assert.ok(linkRatio < 4.5, `${variant}: light link unexpectedly reached 4.5:1 (update the documented deviation)`)
    }
  }
})

test('the sheet re-points the two tokens on both panel roots, one rule per scheme', () => {
  const css = timelinePanelStyles()
  const rules = styleRules(css)
  assert.equal(TIMELINE_PANEL_RULES, SCHEMES.length)
  assert.equal(rules.length, SCHEMES.length)
  assert.deepEqual([...TIMELINE_SCOPES], ['.dsh-timeline', '.timeline-dock'])
  assert.equal(TIMELINE_LINK_TOKEN, '--dsw-alias-link')
  assert.equal(TIMELINE_LEVEL_TOKEN, '--dsw-alias-chart-messages')
  for (const scheme of SCHEMES) {
    const scope = schemeScope(scheme)
    const rule = rules.find((entry) => entry.startsWith(`${scope} ${TIMELINE_PANEL},`))
    assert.ok(rule, `missing ${scheme} rule`)
    assert.ok(rule.includes(`${scope} ${TIMELINE_DOCK}`), `${scheme}: the dock root must be covered too`)
    assert.ok(rule.includes(`${TIMELINE_LINK_TOKEN}: ${EXPECTED_LINK[`${scheme}-hard`]};`), `${scheme}: wrong link green`)
    assert.ok(rule.includes(`${TIMELINE_LEVEL_TOKEN}: ${EXPECTED_LEVEL[`${scheme}-hard`]};`), `${scheme}: wrong level green`)
    assert.ok(rule.includes(`${scheme === 'dark' ? 'body[data-ds-dark-theme]' : 'body:not([data-ds-dark-theme])'}`))
    assert.ok(rule.includes(`html[${scheme === 'dark' ? COLOR_MODE_ATTRS.dark : COLOR_MODE_ATTRS.light}]`))
  }
})

test('the sheet is a variable override only: no !important, no colour-mode gate, no extra rules', () => {
  const css = timelinePanelStyles()
  assert.ok(!css.includes('!important'))
  assert.ok(!css.includes('data-everforest-color-mode'), 'the sheet must not be gated by the colour mode')
  // Only the two roots, and only inside them: a bare `--dsw-alias-link` write
  // would repaint every markdown / file link in the app.
  assert.ok(!/^--dsw-alias-link/m.test(css), 'the token must never be declared outside the panel scope')
  assert.ok(!/^\.dsh-timeline\s*\{/m.test(css), 'no unscoped panel rule')
  assert.ok(!css.includes('outline'), 'focus rings follow the token; the sheet must not restate them')
})
