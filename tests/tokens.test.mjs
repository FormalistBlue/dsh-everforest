import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { DEFAULT_STATE, FOREGROUNDS, RAMPS, STRENGTHS } from '../src/palette.js'
import { alpha, contrastRatio, hexToRgb, isHex, mix, relativeLuminance } from '../src/color.js'
import {
  AUXILIARY_TOKEN_NAMES,
  CODE_COLORING_TOKENS,
  COMPAT_ALIAS_NAMES,
  INHERITED_TOKEN_NAMES,
  SELF_CHECK_TOKENS,
  TOKEN_COVERAGE,
  compatAliasesFor,
  tokensFor
} from '../src/tokens.js'

const inventory = JSON.parse(
  readFileSync(new URL('../docs/reference/token-inventory.json', import.meta.url), 'utf8')
)
const inventoryNames = inventory.tokens.map((token) => token.name).sort()
const inventoryCategories = inventory.tokens.reduce((counts, token) => {
  counts[token.category] = (counts[token.category] ?? 0) + 1
  return counts
}, {})

/** A legal core colour: hex, rgb() or the explicit color-mix form we emit. */
function isLegalColor (value) {
  return (
    isHex(value) ||
    /^rgba?\(\s*\d/i.test(value) ||
    /^color-mix\(in srgb, #[0-9a-f]{3,8} \d+(\.\d+)?%, transparent\)$/i.test(value)
  )
}

test('token inventory on disk matches the docs/design.md §4 counting convention', () => {
  assert.deepEqual(inventory.counts, { static: 82, alias: 142, specific: 13, shiki: 11, total: 248 })
  assert.equal(inventory.tokens.length, 248)
  assert.equal(inventory.generatedBy, 'scripts/extract-theme-tokens.mjs')
  assert.equal(inventory.sheets.length, 8)
  assert.equal(inventoryNames.length, 248)
  assert.equal(new Set(inventoryNames).size, 248)
  for (const category of Object.keys(inventoryCategories)) {
    assert.ok(['static', 'alias', 'specific', 'shiki'].includes(category), category)
  }
  for (const token of inventory.tokens) {
    assert.match(token.name, /^--(?:dsw|shiki)-/)
    assert.ok(typeof token.light === 'string' && token.light.length > 0, token.name)
    if (token.dark !== null) assert.ok(typeof token.dark === 'string' && token.dark.length > 0, token.name)
  }
})

test('tokensFor emits every explicitly covered colour token with light and dark values', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  const inherited = new Set(INHERITED_TOKEN_NAMES)
  for (const name of inventoryNames) {
    if (inherited.has(name)) continue
    const pair = overlay[name]
    assert.ok(pair, `missing token ${name}`)
    assert.equal(typeof pair.light, 'string', name)
    assert.equal(typeof pair.dark, 'string', name)
    assert.ok(pair.light.length > 0 && pair.dark.length > 0, name)
    assert.ok(isLegalColor(pair.light), `${name} light: ${pair.light}`)
    assert.ok(isLegalColor(pair.dark), `${name} dark: ${pair.dark}`)
    // Explicit mapping: no colour token relies on var() indirection at runtime.
    assert.ok(!pair.light.includes('var('), `${name} light must be explicit`)
    assert.ok(!pair.dark.includes('var('), `${name} dark must be explicit`)
  }
  // 235 colour tokens + the 6 auxiliary gradients.
  assert.equal(Object.keys(overlay).length, 241)
})

test('the inherited list is exactly what the overlay leaves to the static layer', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  const inherited = [...INHERITED_TOKEN_NAMES].sort()
  assert.equal(inherited.length, 13)
  assert.deepEqual(
    inherited,
    inventoryNames.filter((name) => overlay[name] === undefined),
    'every contract token must be either emitted or listed as inherited'
  )
  // Each inherited token resolves through a token this layer does rewrite, so the
  // surface follows the palette instead of keeping a native literal.
  const byName = new Map(inventory.tokens.map((token) => [token.name, token]))
  for (const name of inherited) {
    const token = byName.get(name)
    assert.ok(token, `${name} is not in the inventory`)
    const references = [...String(token.light).matchAll(/var\((--[a-z0-9-]+)\)/gi)].map((match) => match[1])
    assert.ok(references.length > 0, `${name} no longer references another token (literal value?)`)
    for (const reference of references) {
      assert.ok(overlay[reference], `${name} references ${reference}, which this layer does not emit`)
    }
  }
})

test('TOKEN_COVERAGE is consistent with tokensFor', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  assert.deepEqual([...TOKEN_COVERAGE.covered].sort(), Object.keys(overlay).sort())
  assert.equal(TOKEN_COVERAGE.covered.length, 241) // 235 colour + 6 auxiliary
  const covered = new Set(TOKEN_COVERAGE.covered)
  const inherited = new Set(INHERITED_TOKEN_NAMES)
  for (const name of inventoryNames) {
    if (inherited.has(name)) continue
    assert.ok(covered.has(name), name)
  }
  // Auxiliary tokens required by design §4 but outside the 248-token contract.
  assert.deepEqual([...AUXILIARY_TOKEN_NAMES], [
    '--dsw-gradient-onboarding-blue-stops',
    '--dsw-gradient-onboarding-cyan-stops',
    '--dsw-gradient-onboarding-violet-stops',
    '--dsw-linear-gradient-think',
    '--dsw-linear-think-select',
    '--dsw-menu-surface-fill'
  ])
  for (const name of AUXILIARY_TOKEN_NAMES) assert.ok(covered.has(name), name)
  assert.ok(TOKEN_COVERAGE.uncovered.length > 0)
})

test('compat aliases fill guessed third-party token names without touching the official contract', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  const aliases = compatAliasesFor(overlay)
  const official = new Set(inventoryNames)
  const covered = new Set(TOKEN_COVERAGE.covered)

  // Every alias is a guessed name, never an official token and never counted
  // as Everforest coverage; deleting the bridge cannot change the 248-token
  // contract or the boot palette.
  assert.deepEqual([...COMPAT_ALIAS_NAMES], Object.keys(aliases).sort())
  for (const [name, pair] of Object.entries(aliases)) {
    assert.ok(name.startsWith('--dsw-'), `${name} must stay a DSH-style variable`)
    assert.ok(!official.has(name), `${name} must not be a declared DSH token`)
    assert.ok(!covered.has(name), `${name} must stay outside TOKEN_COVERAGE.covered`)
    assert.ok(!Object.prototype.hasOwnProperty.call(overlay, name), `${name} must not leak into tokensFor`)
    assert.equal(typeof pair.light, 'string', name)
    assert.equal(typeof pair.dark, 'string', name)
    // Values are copied from a real token, so the pair exists in the official
    // overlay verbatim (no var() indirection, no theme-specific literal).
    assert.ok(
      Object.values(overlay).some((target) => target.light === pair.light && target.dark === pair.dark),
      `${name} does not match any emitted token pair`
    )
  }

  // The names the reported dsh-overall-mcp page guesses are all covered: this
  // is the case that motivated the bridge (white cards on the dark theme).
  for (const name of [
    '--dsw-alias-text-primary',
    '--dsw-alias-text-secondary',
    '--dsw-alias-text-tertiary',
    '--dsw-alias-text-quaternary',
    '--dsw-alias-bg-primary'
  ]) {
    assert.ok(name in aliases, `${name} must be bridged`)
  }
  assert.deepEqual(aliases['--dsw-alias-text-primary'], overlay['--dsw-alias-label-primary'])
  assert.deepEqual(aliases['--dsw-alias-bg-primary'], overlay['--dsw-alias-bg-layer-1'])

  // Aliases follow every palette strength / scheme pairing, not just defaults.
  for (const light of STRENGTHS) {
    for (const dark of STRENGTHS) {
      const variant = tokensFor({ light, dark })
      const variantAliases = compatAliasesFor(variant)
      assert.deepEqual(variantAliases['--dsw-alias-text-primary'], variant['--dsw-alias-label-primary'])
      assert.deepEqual(variantAliases['--dsw-alias-bg-primary'], variant['--dsw-alias-bg-layer-1'])
      assert.deepEqual(variantAliases['--dsw-alias-separator-primary'], variant['--dsw-alias-border-l2'])
    }
  }

  // A name DSH starts declaring itself is dropped instead of shadowed.
  const declared = new Set(['--dsw-alias-bg-primary'])
  const filtered = compatAliasesFor(overlay, (name) => declared.has(name))
  assert.ok(!('--dsw-alias-bg-primary' in filtered))
  assert.ok('--dsw-alias-text-primary' in filtered)

  // A broken entry fails at the boundary instead of emitting an empty value.
  assert.throws(() => compatAliasesFor({}), /compat alias .* points at .* which tokensFor\(\) does not emit/)
})

test('token name sets are identical across all palette states', () => {
  const reference = Object.keys(tokensFor(DEFAULT_STATE)).sort()
  for (const light of STRENGTHS) {
    for (const dark of STRENGTHS) {
      assert.deepEqual(Object.keys(tokensFor({ light, dark })).sort(), reference)
    }
  }
  // Invalid / missing state falls back to the default pairing without throwing.
  assert.deepEqual(tokensFor(), tokensFor(DEFAULT_STATE))
  assert.deepEqual(tokensFor({ light: 'nope', dark: null }), tokensFor(DEFAULT_STATE))
  assert.deepEqual(tokensFor({ light: 'soft' }), tokensFor({ light: 'soft', dark: DEFAULT_STATE.dark }))
})

test('default pairing exposes the Enchanted backgrounds (light #FFFBEF / dark #333C43)', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  assert.equal(overlay['--dsw-alias-bg-base'].light, '#FFFBEF')
  assert.equal(overlay['--dsw-alias-bg-base'].dark, '#333C43')
  assert.equal(overlay['--dsw-alias-bg-base'].light, RAMPS.light.hard.bg0)
  assert.equal(overlay['--dsw-alias-bg-base'].dark, RAMPS.dark.soft.bg0)
  assert.equal(overlay['--dsw-alias-label-primary'].light, FOREGROUNDS.light.fg)
  assert.equal(overlay['--dsw-alias-label-primary'].dark, FOREGROUNDS.dark.fg)
})

test('shiki tokens are explicit and use the code palette', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  const light = overlay['--dsw-alias-markdown-code-block'].light
  const dark = overlay['--dsw-alias-markdown-code-block'].dark
  assert.equal(overlay['--shiki-background'].light, light)
  assert.equal(overlay['--shiki-background'].dark, dark)
  assert.equal(dark, RAMPS.dark.soft.bgDim)
  assert.equal(overlay['--shiki-foreground'].light, FOREGROUNDS.light.fg)
  assert.equal(overlay['--shiki-foreground'].dark, FOREGROUNDS.dark.fg)
  assert.equal(overlay['--shiki-token-comment'].light, FOREGROUNDS.light.grey1)
  assert.equal(overlay['--shiki-token-keyword'].light, FOREGROUNDS.light.blue)
  assert.equal(overlay['--shiki-token-function'].light, FOREGROUNDS.light.green)
  assert.equal(overlay['--shiki-token-parameter'].light, FOREGROUNDS.light.orange)
  assert.equal(overlay['--shiki-token-string'].light, FOREGROUNDS.light.yellow)
  assert.equal(overlay['--shiki-token-string-expression'].light, FOREGROUNDS.light.yellow)
  assert.equal(overlay['--shiki-token-constant'].light, FOREGROUNDS.light.purple)
  assert.equal(overlay['--shiki-token-punctuation'].light, FOREGROUNDS.light.grey1)
  assert.equal(overlay['--shiki-token-link'].light, FOREGROUNDS.light.headerBlue)
  assert.equal(
    Object.keys(overlay).filter((name) => name.startsWith('--shiki-')).length,
    11
  )
})

test('document selection keeps the 40% transparency semantics', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  const pair = overlay['--dsw-alias-bg-document-selection']
  for (const value of [pair.light, pair.dark]) {
    assert.match(value, /^color-mix\(in srgb, #[0-9a-f]{3,8} 40%, transparent\)$/i)
    assert.ok(value.includes('transparent'))
    assert.ok(value.includes('40%'))
  }
  assert.ok(pair.light.includes(RAMPS.light.hard.bgVisual))
  assert.ok(pair.dark.includes(RAMPS.dark.soft.bgVisual))
})

test('static ramps are interpolated, not mapped step by step', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  const neutralBars = [
    '--dsw-static-neutral-bluish-00',
    '--dsw-static-neutral-bluish-50',
    '--dsw-static-neutral-bluish-100',
    '--dsw-static-neutral-bluish-300',
    '--dsw-static-neutral-bluish-500',
    '--dsw-static-neutral-bluish-700',
    '--dsw-static-neutral-bluish-850',
    '--dsw-static-neutral-bluish-1000'
  ]
  const lightValues = neutralBars.map((name) => overlay[name].light)
  const luminances = lightValues.map((value) => relativeLuminance(value))
  for (let i = 1; i < luminances.length; i++) {
    assert.ok(luminances[i] < luminances[i - 1], `static ramp must get darker: ${neutralBars[i]}`)
  }
  // More distinct steps than the six Everforest backgrounds: not a direct step mapping.
  assert.ok(new Set(lightValues).size >= 8)
  // The blue family maps onto Everforest blue hues, not onto neutral grey.
  const blue500 = overlay['--dsw-static-blue-500'].light
  const channels = [blue500.slice(1, 3), blue500.slice(3, 5), blue500.slice(5, 7)].map((hex) =>
    parseInt(hex, 16)
  )
  assert.ok(Math.max(...channels) - Math.min(...channels) > 30, `blue-500 must stay blue: ${blue500}`)
})

test('translucent static tokens keep their alpha ratios (8-digit hex)', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  const pairs = [
    ['--dsw-static-green-500-a08', alpha(FOREGROUNDS.light.green, 0.08), alpha(FOREGROUNDS.dark.green, 0.08)],
    ['--dsw-static-green-500-a12', alpha(FOREGROUNDS.light.green, 0.12), alpha(FOREGROUNDS.dark.green, 0.12)],
    ['--dsw-static-red-400-a12', alpha(FOREGROUNDS.light.red, 0.12), alpha(FOREGROUNDS.dark.red, 0.12)],
    ['--dsw-static-red-600-a08', alpha(FOREGROUNDS.light.red, 0.08), alpha(FOREGROUNDS.dark.red, 0.08)]
  ]
  for (const [name, light, dark] of pairs) {
    assert.equal(overlay[name].light, light)
    assert.equal(overlay[name].dark, dark)
    assert.equal(overlay[name].light.length, 9) // #rrggbbaa
    assert.equal(overlay[name].dark.length, 9)
  }
})

test('brand mapping: official statusline1 accent with bg0 foreground, blue link', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  assert.equal(overlay['--dsw-alias-brand-primary'].light, FOREGROUNDS.light.statusline1)
  assert.equal(overlay['--dsw-alias-brand-primary'].dark, FOREGROUNDS.dark.statusline1)
  assert.equal(overlay['--dsw-alias-brand-primary-new-colorprimary-new-color'].light, FOREGROUNDS.light.statusline1)
  assert.equal(overlay['--dsw-alias-button-primary-fill'].dark, FOREGROUNDS.dark.statusline1)
  // Brand / primary-button foreground is bg0, never white.
  for (const name of ['--dsw-alias-label-primary-foreground', '--dsw-alias-brand-text']) {
    assert.equal(overlay[name].light, RAMPS.light.hard.bg0)
    assert.equal(overlay[name].dark, RAMPS.dark.soft.bg0)
  }
  // Text / info roles keep the blue accent: only the interaction roles moved to
  // green (2026-11-07).
  assert.equal(overlay['--dsw-alias-link'].light, FOREGROUNDS.light.blue)
  assert.equal(overlay['--dsw-alias-link'].dark, FOREGROUNDS.dark.blue)
  assert.equal(overlay['--shiki-token-keyword'].light, FOREGROUNDS.light.blue)
})

test('the light·soft link blue is the muted header blue; syntax blue stays with the code palette', () => {
  // 2026-12-31: after the inline-code chip, the user reported the finished-row
  // blue and asked for an audit of the same blue. light·soft's UI link role now
  // takes `header_blue` instead of the saturated palette blue; syntax tokens
  // (Shiki keyword / JSON-tree keyword) stay on the palette blue because they
  // are one hue of the code syntax palette, not a UI accent.
  const soft = tokensFor({ light: 'soft', dark: 'hard' })
  assert.equal(soft['--dsw-alias-link'].light, FOREGROUNDS.light.headerBlue)
  assert.equal(soft['--shiki-token-keyword'].light, FOREGROUNDS.light.blue)
  assert.equal(soft['--dsw-alias-json-tree-keyword'].light, FOREGROUNDS.light.blue)
  for (const strength of ['hard', 'medium']) {
    const other = tokensFor({ light: strength, dark: 'hard' })
    assert.equal(other['--dsw-alias-link'].light, FOREGROUNDS.light.blue, `light-${strength} keeps the palette blue`)
  }
})

test('on-color ink stays DSH white on saturated fills', () => {
  // 2026-11-13 user report: in the dark schemes the composer send / stop glyph
  // read tan instead of white. DSH declares --dsw-alias-label-on-color as
  // var(--dsw-static-neutral-bluish-00) ("white ink on saturated fills such as
  // the send button", ui-theme README); inheriting it made the luminance-anchored
  // static resolve to the scheme ink (#D3C6AA), i.e. 1.18:1 on the accent fill —
  // nearly invisible. The token is DSH's literal white in both schemes.
  for (const light of STRENGTHS) {
    for (const dark of STRENGTHS) {
      const overlay = tokensFor({ light, dark })
      assert.equal(overlay['--dsw-alias-label-on-color'].light, '#FFFFFF')
      assert.equal(overlay['--dsw-alias-label-on-color'].dark, '#FFFFFF')
    }
  }
  // The real pairing (composer send / stop fill and its hover) keeps DSH's own
  // intentionally-low white-on-accent contrast; the floor only catches the glyph
  // regressing to a palette tint (contrast gate 22).
  const overlay = tokensFor(DEFAULT_STATE)
  for (const scheme of ['light', 'dark']) {
    for (const name of ['--dsw-alias-button-info-fill', '--dsw-alias-button-info-hover']) {
      const ratio = contrastRatio(overlay['--dsw-alias-label-on-color'][scheme], overlay[name][scheme])
      assert.ok(ratio >= 1.9, `${scheme}: on-color ink on ${name} = ${ratio.toFixed(2)} < 1.9`)
    }
  }
})

test('interaction emphasis follows the accent green, not DSH deepseek blue', () => {
  // 2026-11-07 user report: the composer send button, the active workspace folder
  // and the hero "预览版" pill all read blue. DSH paints them with its DeepSeek
  // brand-blue roles — `button-info-fill` (`.GRgSLq_primary` background) and
  // `state-business-primary` (active/selected rows and the focus-ring fallback,
  // 225 uses across the built-in UI packages) — so they are interaction accents
  // and follow the interaction accent (`statusline1`; 2026-11-08 light = #93B259);
  // blue stays the text/info accent (link / syntax).
  const overlay = tokensFor(DEFAULT_STATE)
  const accent = { light: FOREGROUNDS.light.statusline1, dark: FOREGROUNDS.dark.statusline1 }
  for (const name of [
    '--dsw-alias-button-info-fill',
    '--dsw-alias-state-business-primary',
    '--dsw-alias-label-primary-bluish',
    '--dsw-alias-label-deep-diving'
  ]) {
    assert.deepEqual(overlay[name], accent, `${name} must follow the interaction accent`)
  }
  // Hover lifts the same accent instead of jumping to blue.
  assert.equal(
    overlay['--dsw-alias-button-primary-hover'].light,
    mix(FOREGROUNDS.light.statusline1, RAMPS.light.hard.bg0, 0.18)
  )
  assert.equal(
    overlay['--dsw-alias-button-info-hover'].dark,
    mix(FOREGROUNDS.dark.statusline1, FOREGROUNDS.dark.fg, 0.18)
  )
  // The soft pill surface stays the accent blended 85% into bg0.
  assert.equal(
    overlay['--dsw-alias-state-business-tertiary'].light,
    mix(FOREGROUNDS.light.statusline1, RAMPS.light.hard.bg0, 0.85)
  )
  assert.equal(
    overlay['--dsw-alias-state-business-tertiary'].dark,
    mix(FOREGROUNDS.dark.statusline1, RAMPS.dark.soft.bg0, 0.85)
  )
  assert.equal(
    overlay['--dsw-alias-label-deep-diving-shimmer'].light,
    `color-mix(in srgb, ${FOREGROUNDS.light.statusline1} 40%, transparent)`
  )
})

test('inline code is a background chip, not a foreground accent', () => {
  // DSH applies --dsw-alias-markdown-inline-code as `background-color` on inline
  // code and lets the chip text inherit label-primary. Mapping it to fg.blue made a
  // loud blue block with 1.65:1 (light) / 1.29:1 (dark) text contrast.
  const overlay = tokensFor(DEFAULT_STATE)
  const chip = overlay['--dsw-alias-markdown-inline-code']
  assert.ok(isLegalColor(chip.light) && isLegalColor(chip.dark))
  for (const scheme of ['light', 'dark']) {
    assert.notEqual(chip[scheme], FOREGROUNDS[scheme].blue, `${scheme}: chip must not be the blue accent`)
    assert.notEqual(chip[scheme], RAMPS[scheme][DEFAULT_STATE[scheme]].bg0, `${scheme}: chip must differ from bg0`)
    // Inherited label-primary text on the chip must reach WCAG AA.
    const ratio = contrastRatio(FOREGROUNDS[scheme].fg, chip[scheme])
    assert.ok(ratio >= 4.5, `${scheme}: label-primary on inline code = ${ratio.toFixed(2)} < 4.5`)
    // The chip is a recessed surface in both schemes: darker than bg0. The dark
    // scheme follows Enchanted's inline-code canvas (`bgDim`, #293136 in
    // dark·soft) instead of the slate-blue `bgBlue`, which sat a ramp step ABOVE
    // bg0 and read as a raised block (2026-10-24 user report).
    const chipLuminance = relativeLuminance(chip[scheme])
    const bgLuminance = relativeLuminance(RAMPS[scheme][DEFAULT_STATE[scheme]].bg0)
    assert.ok(chipLuminance < bgLuminance, `${scheme}: chip must sit below bg0`)
  }
  assert.equal(chip.light, RAMPS.light[DEFAULT_STATE.light].bgBlue, 'light chip keeps the pale-mint bg_blue')
  // Dark starts at the deep bg_dim code surface and lifts slightly toward bg0
  // (2026-10-24 follow-up: plain bg_dim read a little too deep).
  const darkRamp = RAMPS.dark[DEFAULT_STATE.dark]
  const darkChipLuminance = relativeLuminance(chip.dark)
  assert.ok(relativeLuminance(darkRamp.bgDim) < darkChipLuminance, 'dark chip must be lighter than bg_dim')
  assert.ok(darkChipLuminance < relativeLuminance(darkRamp.bg0), 'dark chip must stay darker than bg0')
})

test('the light·soft inline chip is soft moss paper, not a cool near-white slab', () => {
  // 2026-11-15 first raised the chip from white toward `fg.blue` (#eff6fa).
  // 2026-12-31 the user read that cool near-white slab on the cream canvas as
  // an HDR highlight. The chip now shares the chat bubble's raised moss paper
  // (#f1f2e5): warm sage instead of cool white, still above the canvas but a
  // gentler step (1.060:1 vs 1.098:1).
  const overlay = tokensFor({ light: 'soft', dark: 'soft' })
  const chip = overlay['--dsw-alias-markdown-inline-code'].light
  const canvas = overlay['--dsw-alias-bg-base'].light
  const label = overlay['--dsw-alias-label-primary'].light
  assert.equal(chip, '#f1f2e5')
  assert.ok(relativeLuminance(chip) > relativeLuminance(canvas), 'the raised chip sits above the canvas')
  const step = contrastRatio(chip, canvas)
  assert.ok(step >= 1.05, `chip / canvas = ${step.toFixed(3)} < 1.05`)
  assert.ok(step < 1.08, `chip / canvas = ${step.toFixed(3)} is brighter than the soft paper allows`)
  assert.ok(contrastRatio(label, chip) >= 4.5, 'label-primary stays AA on the chip')
  assert.ok(
    contrastRatio(FOREGROUNDS.light.headerBlue, chip) >= 3,
    'the deepened inline-code ink keeps its 3:1 floor on the soft chip'
  )
})

test('sidebar surface is one ramp step off bg-base so the column edge stays visible', () => {
  // DSH paints the sidebar column / Windows titlebar / content-card frame with
  // --dsw-specific-sidebar-fill and the content card itself with bg-base; mapping
  // both to bg0 erased the boundary (2026-10-18 visual report).
  for (const scheme of ['light', 'dark']) {
    for (const strength of STRENGTHS) {
      const overlay = tokensFor({ light: strength, dark: strength })
      const sidebar = overlay['--dsw-specific-sidebar-fill'][scheme]
      const base = overlay['--dsw-alias-bg-base'][scheme]
      const ramp = RAMPS[scheme][strength]
      assert.ok(isHex(sidebar), `${scheme}-${strength}: sidebar must be a solid colour`)
      assert.notEqual(sidebar, base, `${scheme}-${strength}: sidebar must not equal bg-base`)
      // Perceptible boundary (the flat-bg0 regression must fail this).
      const boundary = contrastRatio(sidebar, base)
      assert.ok(boundary >= 1.02, `${scheme}-${strength}: sidebar/bg-base boundary = ${boundary.toFixed(3)}`)
      // One step off bg0 in the native direction, never a full bg1 jump.
      const sidebarLuminance = relativeLuminance(sidebar)
      const baseLuminance = relativeLuminance(base)
      const bg1Luminance = relativeLuminance(ramp.bg1)
      assert.equal(sidebarLuminance < baseLuminance, scheme === 'light', `${scheme}: sidebar luminance direction`)
      assert.ok(
        scheme === 'light' ? sidebarLuminance > bg1Luminance : sidebarLuminance < bg1Luminance,
        `${scheme}-${strength}: sidebar must stay between bg0 and bg1`
      )
      // The whole column renders label-primary text on this surface.
      const textRatio = contrastRatio(overlay['--dsw-alias-label-primary'][scheme], sidebar)
      assert.ok(textRatio >= 4.5, `${scheme}-${strength}: label-primary on the sidebar = ${textRatio.toFixed(2)}`)
    }
  }
})

test('chat bubble separates from bg-base while keeping primary text readable', () => {
  // DSH paints user messages with --dsw-specific-bubble and label-primary ink
  // (chat MessageItem.module.css). The old surface(p, 1) mapping produced
  // #FDFAEE on the #FFFBEF canvas (1.02:1): light bubbles blended into the
  // background (2026-10-19 visual report). Since the 2026-11-08 bubble review
  // (user picked option C "苔纸" for light / F "只换字色" for dark) light is a
  // moss paper — bg_green pulled toward bg5 — guarded so the official ink stays
  // AA; light·soft keeps the raised branch (its canvas has no contrast headroom)
  // as a pale moss paper. Dark keeps the bg1 step. The derived bubble ink lives
  // in src/chat-bubble.js and is covered by tests/chat-bubble.test.mjs.
  const expectedLight = { hard: '#e7ead0', medium: '#e7e9cd', soft: '#f1f2e5' }
  for (const scheme of ['light', 'dark']) {
    for (const strength of STRENGTHS) {
      const overlay = tokensFor({ light: strength, dark: strength })
      const bubble = overlay['--dsw-specific-bubble'][scheme]
      const base = overlay['--dsw-alias-bg-base'][scheme]
      assert.ok(isLegalColor(bubble), `${scheme}-${strength}: bubble must be a colour`)
      assert.notEqual(bubble, base)
      const boundary = contrastRatio(bubble, base)
      // light·soft trades some luminance step for a pale moss hue (the canvas is
      // already at the 4.66:1 ink limit); its gate is 1.05 (user-approved 2026-10-21).
      const boundaryMin = scheme === 'light' && strength === 'soft' ? 1.05 : 1.1
      assert.ok(boundary >= boundaryMin, `${scheme}-${strength}: bubble/bg-base boundary = ${boundary.toFixed(3)} < ${boundaryMin}`)
      const textRatio = contrastRatio(overlay['--dsw-alias-label-primary'][scheme], bubble)
      assert.ok(textRatio >= 4.5, `${scheme}-${strength}: label-primary on the bubble = ${textRatio.toFixed(2)} < 4.5`)

      // Direction: dark keeps the lighter bg1 step; light uses the darker moss
      // for hard/medium and the raised moss paper for soft.
      const bubbleLuminance = relativeLuminance(bubble)
      const baseLuminance = relativeLuminance(base)
      const lightRaised = scheme === 'light' && strength === 'soft'
      assert.equal(bubbleLuminance > baseLuminance, lightRaised || scheme === 'dark', `${scheme}-${strength}: bubble luminance direction`)
      if (scheme === 'light') {
        assert.equal(bubble.toLowerCase(), expectedLight[strength], `light-${strength}: bubble must keep the moss paper`)
      } else {
        assert.equal(bubble.toLowerCase(), RAMPS.dark[strength].bg1.toLowerCase(), 'dark bubble keeps the bg1 step')
      }
    }
  }
})

/** Composite a translucent hex colour over an opaque one (sRGB, like the browser). */
function over (foreground, background) {
  const f = hexToRgb(foreground)
  const b = hexToRgb(background)
  const channel = (x, y) => Math.round(x * f.a + y * (1 - f.a))
  return `#${channel(f.r, b.r).toString(16).padStart(2, '0')}${channel(f.g, b.g).toString(16).padStart(2, '0')}${channel(f.b, b.b).toString(16).padStart(2, '0')}`
}

test('borders keep the Enchanted bg5 scale in light and lift it in dark', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  // Light: unchanged Enchanted 45/60/75/90% alpha on the raw bg5 ink.
  assert.equal(overlay['--dsw-alias-border-l1'].light, alpha(RAMPS.light.hard.bg5, 0.45))
  assert.equal(overlay['--dsw-alias-border-l2'].light, alpha(RAMPS.light.hard.bg5, 0.6))
  assert.equal(overlay['--dsw-alias-border-l3'].light, alpha(RAMPS.light.hard.bg5, 0.75))
  assert.equal(overlay['--dsw-alias-border-l4'].light, alpha(RAMPS.light.hard.bg5, 0.9))
  assert.equal(overlay['--dsw-alias-border-l2-darkmode-thin'].light, alpha(RAMPS.light.hard.bg5, 0.45))
  // Dark: ink lifted 20% toward grey1 + one notch higher (2026-10-24 settings report).
  const ink = mix(RAMPS.dark.soft.bg5, FOREGROUNDS.dark.grey1, 0.2)
  assert.equal(overlay['--dsw-alias-border-l1'].dark, alpha(ink, 0.6))
  assert.equal(overlay['--dsw-alias-border-l2'].dark, alpha(ink, 0.78))
  assert.equal(overlay['--dsw-alias-border-l3'].dark, alpha(ink, 0.9))
  assert.equal(overlay['--dsw-alias-border-l4'].dark, alpha(ink, 1))
  assert.equal(overlay['--dsw-alias-border-l2-darkmode-thin'].dark, alpha(ink, 0.45))
  // Settings cards / rows reuse level 2 in both schemes.
  assert.equal(overlay['--dsw-alias-settings-card-stroke'].light, overlay['--dsw-alias-border-l2'].light)
  assert.equal(overlay['--dsw-alias-settings-card-stroke'].dark, overlay['--dsw-alias-border-l2'].dark)
  // Direction: every dark level is strictly more opaque than its light twin.
  for (const level of ['l1', 'l2', 'l3', 'l4']) {
    const lightAlpha = hexToRgb(overlay[`--dsw-alias-border-${level}`].light).a
    const darkAlpha = hexToRgb(overlay[`--dsw-alias-border-${level}`].dark).a
    assert.ok(darkAlpha > lightAlpha, `${level}: dark alpha ${darkAlpha} must exceed light ${lightAlpha}`)
  }
})

test('dark settings card outline clears its fill and the page behind it', () => {
  // 2026-10-24 user report: in dark mode the settings card / row / input outlines
  // were hard to see. DSH paints them `.5px solid settings-card-stroke` on
  // `settings-card-fill` (= bg2), sitting on the settings page. Gate both steps so
  // a later palette tweak cannot silently flatten them again.
  for (const strength of STRENGTHS) {
    const overlay = tokensFor({ light: 'hard', dark: strength })
    const fill = overlay['--dsw-alias-settings-card-fill'].dark
    const page = overlay['--dsw-alias-bg-base'].dark
    const stroke = over(overlay['--dsw-alias-settings-card-stroke'].dark, fill)
    const onFill = contrastRatio(stroke, fill)
    const onPage = contrastRatio(stroke, page)
    assert.ok(onFill >= 1.45, `dark-${strength}: card stroke on its fill = ${onFill.toFixed(2)} < 1.45`)
    assert.ok(onPage >= 1.8, `dark-${strength}: card stroke on the page = ${onPage.toFixed(2)} < 1.8`)
  }
})

test('semantic state mapping follows Enchanted', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  assert.equal(overlay['--dsw-alias-state-success-primary'].light, FOREGROUNDS.light.green)
  assert.equal(overlay['--dsw-alias-state-warn-primary'].light, FOREGROUNDS.light.yellow)
  assert.equal(overlay['--dsw-alias-state-error-primary'].light, FOREGROUNDS.light.red)
  // DSH's `business` is its DeepSeek brand-blue role, painted on active/selected
  // and focus states; it follows the interaction accent (2026-11-07; `statusline1`
  // since 2026-11-08), while the success green stays the semantic `green`.
  assert.equal(overlay['--dsw-alias-state-business-primary'].light, FOREGROUNDS.light.statusline1)
  assert.equal(overlay['--dsw-alias-state-idle-primary'].light, FOREGROUNDS.light.grey0)
  // 2026-11-15: the three muted text roles are blended 30% toward the primary
  // ink in BOTH schemes (MUTED_INK_LIFT in src/tokens.js), so they no longer
  // equal the upstream grey verbatim.
  const muted = (scheme, grey) => mix(FOREGROUNDS[scheme][grey], FOREGROUNDS[scheme].fg, 0.3)
  assert.equal(overlay['--dsw-alias-label-secondary'].light, muted('light', 'grey1'))
  assert.equal(overlay['--dsw-alias-label-tertiary'].light, muted('light', 'grey0'))
  assert.equal(overlay['--dsw-alias-label-secondary'].dark, muted('dark', 'grey1'))
  assert.equal(overlay['--dsw-alias-label-tertiary'].dark, muted('dark', 'grey0'))
})

test('0.2.2-rc.1 additions: illustration artwork and the violet done state', () => {
  // 0.2.2-rc.1 adds the schedule empty-state illustration family (neutral
  // statics in DSH) and the violet "done" state. The illustration keeps the
  // artwork's tonal order on the scheme's neutral ramp; the done state maps to
  // the palette purple (DSH's violet, distinct from the success green).
  const overlay = tokensFor(DEFAULT_STATE)
  assert.equal(overlay['--dsw-alias-state-done-primary'].light, FOREGROUNDS.light.purple)
  assert.equal(overlay['--dsw-alias-state-done-primary'].dark, FOREGROUNDS.dark.purple)
  assert.equal(
    overlay['--dsw-specific-sidebar-nav-item-hover'],
    undefined,
    'the 0.2.1 nav-hover token was removed upstream'
  )

  for (const scheme of ['light', 'dark']) {
    const value = (name) => overlay[name][scheme]
    for (const role of ['background', 'surface', 'backing', 'detail', 'inset', 'shadow']) {
      assert.match(value(`--dsw-alias-illustration-${role}`), /^#[0-9a-f]{6}$/i)
    }
    // Tonal order of the DSH artwork: light = background > surface > backing;
    // dark = detail > surface > backing > background.
    const order = scheme === 'light'
      ? ['background', 'surface', 'backing']
      : ['detail', 'surface', 'backing', 'background']
    for (let i = 1; i < order.length; i++) {
      const previous = relativeLuminance(value(`--dsw-alias-illustration-${order[i - 1]}`))
      const current = relativeLuminance(value(`--dsw-alias-illustration-${order[i]}`))
      assert.ok(previous > current, `${scheme}: ${order[i - 1]} must be lighter than ${order[i]}`)
    }
    // The two derived aliases follow DSH: surface in light, backing in dark.
    const derived = value(`--dsw-alias-illustration-${scheme === 'light' ? 'surface' : 'backing'}`)
    assert.equal(value('--dsw-alias-illustration-inset'), derived)
    assert.equal(value('--dsw-alias-illustration-shadow'), derived)
  }

  // The new violet static ramp stays a hue (not neutral) and keeps its order.
  const violet400 = overlay['--dsw-static-violet-400'].light
  const violet600 = overlay['--dsw-static-violet-600'].light
  for (const value of [violet400, violet600]) {
    assert.match(value, /^#[0-9a-f]{6}$/i)
    const channels = [value.slice(1, 3), value.slice(3, 5), value.slice(5, 7)].map((hex) => parseInt(hex, 16))
    assert.ok(Math.max(...channels) - Math.min(...channels) > 30, `violet must stay a hue: ${value}`)
  }
  assert.ok(relativeLuminance(violet400) > relativeLuminance(violet600), 'violet-400 must be lighter than violet-600')
  for (const name of [
    '--dsw-static-neutral-bluish-55',
    '--dsw-static-neutral-bluish-90',
    '--dsw-static-neutral-bluish-310'
  ]) {
    assert.ok(name in overlay, name)
  }
})

test('diff uses bg_green / bg_red surfaces with green / red markers', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  assert.equal(overlay['--dsw-alias-file-diff-added-marker'].light, FOREGROUNDS.light.green)
  assert.equal(overlay['--dsw-alias-file-diff-deleted-marker'].light, FOREGROUNDS.light.red)
  assert.ok(overlay['--dsw-alias-file-diff-added-bg'].light.length === 7)
  assert.ok(overlay['--dsw-alias-file-diff-deleted-bg'].light.length === 7)
  assert.equal(overlay['--dsw-alias-code-diff-added'].light, alpha(FOREGROUNDS.light.green, 0.1))
  assert.equal(overlay['--dsw-alias-code-diff-deleted'].light, alpha(FOREGROUNDS.light.red, 0.1))
})

test('diff stripes keep label-primary readable and gutters step away from the stripe', () => {
  // 2026-10-21 visual report: in dark·soft the added-line stripe was a light
  // green band under near-white ink (4.52:1) and the line-number gutter was
  // lifted *lighter* than the stripe (green numbers at 2.1:1).
  for (const strength of STRENGTHS) {
    const overlay = tokensFor({ light: strength, dark: strength })
    for (const scheme of ['light', 'dark']) {
      for (const kind of ['added', 'deleted']) {
        const stripe = overlay[`--dsw-alias-file-diff-${kind}-bg`][scheme]
        const label = overlay['--dsw-alias-label-primary'][scheme]
        const ratio = contrastRatio(label, stripe)
        // light·soft allows a 4.1:1 stripe so it stays visible against its
        // already-4.5:1 code canvas (user-approved trade-off, 2026-10-21).
        const minimum = scheme === 'light' && strength === 'soft' ? 4.1 : 4.5
        assert.ok(ratio >= minimum, `${scheme}-${strength} ${kind} stripe carries label-primary at ${ratio.toFixed(2)}`)
        // The stripe is a tint of the ramp colour, not the raw ramp colour.
        const ramp = RAMPS[scheme][strength]
        assert.notEqual(stripe, kind === 'added' ? ramp.bgGreen : ramp.bgRed, `${scheme}-${strength} ${kind} stripe must stay a tint`)
        // Light stripes must be distinguishable from the code canvas.
        if (scheme === 'light') {
          const canvas = overlay['--dsw-alias-markdown-code-block'].light
          const visibility = contrastRatio(stripe, canvas)
          assert.ok(
            visibility >= 1.08,
            `light-${strength} ${kind} stripe is invisible against the code canvas (${visibility.toFixed(2)}:1)`
          )
        }
        // Gutter direction matches native DSH: lighter in light, darker in dark.
        const gutter = overlay[`--dsw-alias-file-diff-${kind}-gutter`][scheme]
        const stripeLuminance = relativeLuminance(stripe)
        const gutterLuminance = relativeLuminance(gutter)
        if (scheme === 'light') assert.ok(gutterLuminance > stripeLuminance, `light ${kind} gutter must be lighter than the stripe`)
        else assert.ok(gutterLuminance < stripeLuminance, `dark ${kind} gutter must be darker than the stripe`)
      }
    }
  }
})

test('uncovered tokens stay unoverridden, and only inherited tokens are self-check probes', () => {
  const overlay = tokensFor(DEFAULT_STATE)
  for (const name of [
    '--dsw-focus-ring-color',
    '--dsw-focus-ring-width',
    '--dsw-menu-backdrop-filter',
    '--dsw-mask-blur',
    '--dsw-shadow-lv1'
  ]) {
    assert.ok(!(name in overlay), `${name} must not be overridden`)
    assert.ok(TOKEN_COVERAGE.uncovered.includes(name), `${name} must be listed as uncovered`)
  }
  assert.ok(SELF_CHECK_TOKENS.length >= 4 && SELF_CHECK_TOKENS.length <= 8)
  for (const name of SELF_CHECK_TOKENS) {
    assert.match(name, /^--dsw-/)
    assert.ok(!(name in overlay), `${name} must be uncovered (computed value probe)`)
    assert.ok(TOKEN_COVERAGE.uncovered.includes(name), name)
  }
  // `--dsw-focus-ring-color` is uncovered but must NOT be probed: DSH only
  // declares it on `html[data-input-modality=pointer] body :focus-visible`, so
  // `getComputedStyle(document.body)` never resolves it and every healthy
  // startup would log a false "DSH may have renamed tokens" warning.
  assert.ok(!SELF_CHECK_TOKENS.includes('--dsw-focus-ring-color'))
})

test('primary label passes WCAG AA on base and light layers for all six variants', () => {
  for (const scheme of ['light', 'dark']) {
    for (const strength of STRENGTHS) {
      const overlay = tokensFor({ light: strength, dark: strength })
      const value = (name) => overlay[name][scheme]
      const primary = value('--dsw-alias-label-primary')
      for (const surface of [
        '--dsw-alias-bg-base',
        '--dsw-alias-bg-layer-1',
        '--dsw-alias-bg-layer-2'
      ]) {
        assert.ok(
          contrastRatio(primary, value(surface)) >= 4.5,
          `${scheme}-${strength}: ${primary} on ${surface}`
        )
      }
      assert.ok(contrastRatio(value('--shiki-foreground'), value('--shiki-background')) >= 4.5)
    }
  }
})

test('brand foreground on brand keeps the documented accent-pair floor', () => {
  // 2026-11-08 third accent pass: the interaction accent is `statusline1` verbatim,
  // so the bg0 ink on the filled brand surface sits at 2.00–2.32:1 in the light
  // schemes (the reference tab pairs cream ink with the same green) and stays AA in
  // the dark schemes. The floor pins that documented pair; the trade-off is
  // recorded in docs/reference/contrast.md (gates 4 and 17).
  for (const scheme of ['light', 'dark']) {
    for (const strength of STRENGTHS) {
      const overlay = tokensFor({ light: strength, dark: strength })
      const value = (name) => overlay[name][scheme]
      const ratio = contrastRatio(value('--dsw-alias-label-primary-foreground'), value('--dsw-alias-brand-primary'))
      assert.ok(ratio >= (scheme === 'light' ? 1.95 : 4.5), `${scheme}-${strength}: brand ink = ${ratio.toFixed(2)}`)
    }
  }
})

test('0.3.0-rc.1 appearance and presentation-stage tokens follow the theme', () => {
  // docs/design.md §4 (2026-12-13 correction): the three new alias tokens are
  // emitted instead of inherited — inherited, the selected cube fill collapsed
  // onto the unselected surface (contrast 1.00) and the light presentation stage
  // resolved to the scheme ink. Selection is the accent border every other
  // selected surface in this theme uses; the stage stays a fixed deep canvas.
  for (const scheme of ['light', 'dark']) {
    for (const strength of STRENGTHS) {
      const overlay = tokensFor({ light: strength, dark: strength })
      const value = (name) => overlay[name][scheme]
      assert.equal(
        value('--dsw-alias-appearance-selected-border'),
        value('--dsw-alias-brand-primary'),
        `${scheme}-${strength}: selected appearance border must be the interaction accent`
      )
      assert.equal(
        value('--dsw-alias-appearance-selected-fill'),
        value(scheme === 'light' ? '--dsw-alias-bg-module-platform' : '--dsw-alias-bg-layer-1'),
        `${scheme}-${strength}: selected appearance fill`
      )
      assert.equal(
        value('--dsw-alias-bg-presentation-stage'),
        '#1E2326',
        `${scheme}-${strength}: presentation stage must stay a deep canvas`
      )
      // The selection cue is the accent border, so the border must stay
      // distinguishable from the fill it sits on (the fill itself cannot gain
      // headroom in the light schemes without dropping the label below AA).
      const cue = contrastRatio(value('--dsw-alias-appearance-selected-border'), value('--dsw-alias-appearance-selected-fill'))
      assert.ok(cue >= 1.5, `${scheme}-${strength}: appearance selection border vs fill = ${cue.toFixed(2)} < 1.5`)
    }
  }
})

test('0.4.1-alpha.1 markdown quote bar token takes the theme green', () => {
  // docs/design.md §4 (2026-12-30 correction): DSH 0.4.1 paints the blockquote bar
  // with --dsw-alias-markdown-quote-bar (blockquote::before) instead of border-left;
  // inheriting its static declaration would leave a pale neutral bar, so the token
  // is emitted with the palette's text green. color-mode overrides the bar with the
  // guarded quote role; the token covers compact markdown and older hosts.
  for (const scheme of ['light', 'dark']) {
    for (const strength of STRENGTHS) {
      const overlay = tokensFor({ light: strength, dark: strength })
      assert.equal(
        overlay['--dsw-alias-markdown-quote-bar'][scheme],
        FOREGROUNDS[scheme].green,
        `${scheme}-${strength}: quote bar token must be the palette green`
      )
    }
  }
})

test('tokensFor memoises one overlay per normalised strength pair', () => {
  const hard = tokensFor({ light: 'hard', dark: 'hard' })
  assert.equal(tokensFor({ light: 'hard', dark: 'hard' }), hard, 'the same pair returns the cached overlay')
  assert.equal(tokensFor({ light: 'hard', dark: 'hard', extra: 'ignored' }), hard, 'unknown fields do not defeat the cache')

  const soft = tokensFor({ light: 'soft', dark: 'soft' })
  assert.notEqual(soft, hard, 'a different strength pair gets its own overlay')
  assert.notEqual(soft['--dsw-alias-bg-base'], hard['--dsw-alias-bg-base'], 'cached overlays never share value pairs')

  assert.equal(
    tokensFor({ light: 'soft' }),
    tokensFor({ light: 'soft', dark: DEFAULT_STATE.dark }),
    'a missing scheme is normalised before the cache lookup'
  )
})

test('tokensFor supports the codeColoring switch and drops exactly the code tokens', () => {
  const full = tokensFor(DEFAULT_STATE)
  const off = tokensFor(DEFAULT_STATE, { codeColoring: false })
  assert.equal(CODE_COLORING_TOKENS.length, 30)
  for (const name of CODE_COLORING_TOKENS) {
    assert.ok(Object.prototype.hasOwnProperty.call(full, name), `${name} must be emitted when codeColoring is on`)
    assert.equal(Object.prototype.hasOwnProperty.call(off, name), false, `${name} must be dropped when codeColoring is off`)
  }
  assert.equal(Object.keys(off).length, Object.keys(full).length - CODE_COLORING_TOKENS.length)
  for (const name of Object.keys(full)) {
    if (CODE_COLORING_TOKENS.includes(name)) continue
    assert.deepEqual(off[name], full[name], `${name} unchanged`)
  }
  // Default and explicit true agree; the overlay cache distinguishes the switch.
  assert.deepEqual(tokensFor(DEFAULT_STATE, { codeColoring: true }), full)
  assert.deepEqual(tokensFor(DEFAULT_STATE), full)
  assert.notEqual(tokensFor(DEFAULT_STATE, { codeColoring: false }), full)
  // The code-block surface, diff and JSON tree are part of the switch.
  for (const name of [
    '--dsw-alias-markdown-code-block',
    '--dsw-alias-code-diff-added',
    '--dsw-alias-file-diff-added-bg',
    '--shiki-token-keyword',
    '--dsw-alias-json-tree-keyword',
  ]) {
    assert.ok(CODE_COLORING_TOKENS.includes(name), `${name} belongs to codeColoring`)
    assert.equal(Object.prototype.hasOwnProperty.call(off, name), false)
  }
  // Inline code chips style conversation prose, so they keep the theme chip
  // when the switch is off (2026-12-31 request).
  assert.equal(CODE_COLORING_TOKENS.includes('--dsw-alias-markdown-inline-code'), false)
  assert.deepEqual(off['--dsw-alias-markdown-inline-code'], full['--dsw-alias-markdown-inline-code'])
  // Theme chrome tokens that merely read the code surface stay on (turn trigger).
  assert.ok(Object.prototype.hasOwnProperty.call(off, '--dsw-alias-turn-trigger-bg'))
  // The compat alias layer still resolves with the code tokens removed.
  assert.doesNotThrow(() => compatAliasesFor(off))
})
