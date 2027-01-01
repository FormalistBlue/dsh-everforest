import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  CHAT_BUBBLE_CARD_SHADOW,
  CHAT_BUBBLE_CHIP_SELECTOR,
  CHAT_BUBBLE_DARK_CARD_ANSWER_FLOOR,
  CHAT_BUBBLE_DARK_CARD_DASHED_MIX,
  CHAT_BUBBLE_DARK_CARD_ICE,
  CHAT_BUBBLE_DARK_CARD_QUESTION_FLOOR,
  CHAT_BUBBLE_DARK_CARD_RIM_MIX,
  CHAT_BUBBLE_DARK_CHIP_ICON,
  CHAT_BUBBLE_DARK_CHIP_INK,
  CHAT_BUBBLE_DARK_CHIP_MIX,
  CHAT_BUBBLE_DARK_CHIP_RIM,
  CHAT_BUBBLE_DARK_FILL,
  CHAT_BUBBLE_DARK_FRAME_RIM_MIX,
  CHAT_BUBBLE_DARK_INK,
  CHAT_BUBBLE_DARK_PLAN_C,
  CHAT_BUBBLE_DARK_QUOTE_BAR_MIX,
  CHAT_BUBBLE_DARK_QUOTE_MIX,
  CHAT_BUBBLE_FITTED_SELECTOR,
  CHAT_BUBBLE_LIGHT_ANSWER_INK_FLOOR,
  CHAT_BUBBLE_LIGHT_CARD_DASHED_MIX,
  CHAT_BUBBLE_LIGHT_CARD_PILL_INK_FLOOR,
  CHAT_BUBBLE_LIGHT_CARD_PILL_MIX,
  CHAT_BUBBLE_LIGHT_CHIP_INK,
  CHAT_BUBBLE_LIGHT_CHIP_RIM,
  CHAT_BUBBLE_LIGHT_FILL,
  CHAT_BUBBLE_LIGHT_FILL_MIX,
  CHAT_BUBBLE_LIGHT_HAIRLINE_MIX,
  CHAT_BUBBLE_LIGHT_INK,
  CHAT_BUBBLE_LIGHT_INK_GUARD,
  CHAT_BUBBLE_LIGHT_QUOTE_MIX,
  CHAT_BUBBLE_LINES_SELECTOR,
  CHAT_BUBBLE_LINK_INK,
  CHAT_BUBBLE_LINK_SELECTOR,
  CHAT_BUBBLE_LINK_TOKEN,
  CHAT_BUBBLE_QUESTION_INK_STEP,
  CHAT_BUBBLE_QUESTION_INK_TOKEN,
  CHAT_BUBBLE_QUOTE_SELECTOR,
  CHAT_BUBBLE_REPLY_ANCHOR,
  CHAT_BUBBLE_REPLY_BUBBLE_SELECTOR,
  CHAT_BUBBLE_REPLY_CARD_SELECTOR,
  CHAT_BUBBLE_SELECTION_INK,
  CHAT_BUBBLE_SELECTORS,
  chatBubbleQuestionInk,
  chatBubbleRole,
  chatBubbleStyles
} from '../src/chat-bubble.js'
import { alpha, contrastRatio, labLightness, mix } from '../src/color.js'
import { FOREGROUNDS, RAMPS, STRENGTHS } from '../src/palette.js'
import { tokensFor } from '../src/tokens.js'

/** All six variants, `light-hard` … `dark-soft`. */
const VARIANTS = ['light', 'dark'].flatMap((scheme) => STRENGTHS.map((strength) => ({ scheme, strength })))

/** The pinned 2026-12-02 light paper values (derived, asserted via the mix below). */
const LIGHT_PINNED = {
  hard: { fill: '#e9eecc', ink: '#5C6A72', inkRatio: 4.67, boundary: 1.16, question: '#6d7a7d', questionRatio: 3.71, quoteBg: '#dde6bc', quoteRatio: 3.41, quoteStep: 1.09, hairline: '#d8e2b5', chipRatio: 5.49, chipStep: 1.16, bandStep: 1.17, selectionText: 8.33 },
  medium: { fill: '#e7ebc6', ink: '#5C6A72', inkRatio: 4.55, boundary: 1.14, question: '#6d797c', questionRatio: 3.66, quoteBg: '#dbe3b7', quoteRatio: 3.35, quoteStep: 1.09, hairline: '#d6dfb0', chipRatio: 5.27, chipStep: 1.14, bandStep: 1.19, selectionText: 7.99 },
  soft: { fill: '#dde1ba', ink: '#57646c', inkRatio: 4.52, boundary: 1.13, question: '#687476', questionRatio: 3.58, quoteBg: '#d3daac', quoteRatio: 3.31, quoteStep: 1.08, hairline: '#ced7a7', chipRatio: 4.74, chipStep: 1.13, bandStep: 1.21, selectionText: 7.18 }
}

/**
 * The pinned 2026-12-02 third-round dark nested values (Gemini direction 1): a
 * same-polarity groove + forest-green bars and a canvas-hole capsule, mirroring
 * the light schemes' space language instead of the second round's raised paper.
 */
const DARK_PINNED = {
  hard: { quoteBg: '#94aa75', quoteRatio: 5.42, quoteStep: 1.27, bar: '#6c7e5d', barRatio: 1.73, chipBg: '#2c373d', chipRatio: 5.61, chipStep: 6.10 },
  medium: { quoteBg: '#95ac76', quoteRatio: 5.01, quoteStep: 1.24, bar: '#6f8261', barRatio: 1.67, chipBg: '#313d45', chipRatio: 5.13, chipStep: 5.57 },
  soft: { quoteBg: '#96ad77', quoteRatio: 4.57, quoteStep: 1.23, bar: '#738765', barRatio: 1.59, chipBg: '#37444d', chipRatio: 4.61, chipStep: 5.01 }
}

/**
 * The answered-question cards: 2026-12-07 Plan A ("内嵌纸片回执", the user's
 * pick) and its 2026-12-08 dark re-pick Plan C ("深潭冰川青蓝"). Light cards are
 * the cream canvas `bg0` inked with a deepened slate answer over the native slate
 * question; dark cards are the pinned glacier-blue Plan C set (ice question over
 * meadow answer, amber pill, green check dot) inside a muted moss frame, with
 * every value re-derived in the test and gated as G29 in
 * `scripts/check-contrast.mjs`.
 */
const CARD_PINNED = {
  'light-hard': { bg: '#FFFBEF', border: '#d8e2b5', answer: '#445057', answerRatio: 8.02, question: '#5C6A72', questionRatio: 5.40, pillBg: '#d1deac', pillInk: '#505d24', pillRatio: 5.03, dashed: '#c3d499', dashedRatio: 1.54, cardVsFrame: 1.16, borderStep: 1.31, pillStep: 1.38, frame: '#e9eecc', frameVsCanvas: 1.16, checkBg: '#d1deac', checkInk: '#505d24', checkRatio: 5.03, checkStep: 1.38, tier: 1.49 },
  'light-medium': { bg: '#FDF6E3', border: '#d6dfb0', answer: '#434d54', answerRatio: 8.02, question: '#5C6A72', questionRatio: 5.18, pillBg: '#cfdba8', pillInk: '#4e5b25', pillRatio: 5.04, dashed: '#c2d296', dashedRatio: 1.50, cardVsFrame: 1.14, borderStep: 1.29, pillStep: 1.36, frame: '#e7ebc6', frameVsCanvas: 1.14, checkBg: '#cfdba8', checkInk: '#4e5b25', checkRatio: 5.04, checkStep: 1.36, tier: 1.55 },
  'light-soft': { bg: '#F3EAD3', border: '#ced7a7', answer: '#3c464d', answerRatio: 8.05, question: '#5C6A72', questionRatio: 4.66, pillBg: '#c8d49f', pillInk: '#4a5627', pillRatio: 5.04, dashed: '#bccc8f', dashedRatio: 1.44, cardVsFrame: 1.13, borderStep: 1.26, pillStep: 1.31, frame: '#dde1ba', frameVsCanvas: 1.13, checkBg: '#c8d49f', checkInk: '#4a5627', checkRatio: 5.04, checkStep: 1.31, tier: 1.73 },
  'dark-hard': { bg: '#30444F', border: '#475a65', answer: '#C7E29E', answerRatio: 7.17, question: '#D6E4EA', questionRatio: 7.82, pillBg: '#2A3D48', pillInk: '#E5C787', pillRatio: 6.91, dashed: '#51646e', dashedRatio: 1.65, cardVsFrame: 2.42, borderStep: 1.41, pillStep: 1.11, frame: '#6D825B', frameVsCanvas: 3.28, checkBg: '#4C6957', checkInk: '#C7E29E', checkRatio: 4.27, checkStep: 1.68, tier: 1.09 },
  'dark-medium': { bg: '#364C58', border: '#4c616c', answer: '#C7E29E', answerRatio: 6.35, question: '#D6E4EA', questionRatio: 6.92, pillBg: '#2D424D', pillInk: '#E5C787', pillRatio: 6.43, dashed: '#566a75', dashedRatio: 1.59, cardVsFrame: 2.42, borderStep: 1.39, pillStep: 1.17, frame: '#768B63', frameVsCanvas: 3.35, checkBg: '#4C6957', checkInk: '#C7E29E', checkRatio: 4.27, checkStep: 1.49, tier: 1.09 },
  'dark-soft': { bg: '#3C5461', border: '#526874', answer: '#C7E29E', answerRatio: 5.62, question: '#D6E4EA', questionRatio: 6.13, pillBg: '#2D424D', pillInk: '#E5C787', pillRatio: 6.43, dashed: '#5b717c', dashedRatio: 1.56, cardVsFrame: 2.44, borderStep: 1.36, pillStep: 1.32, frame: '#7F956B', frameVsCanvas: 3.43, checkBg: '#4C6957', checkInk: '#C7E29E', checkRatio: 4.27, checkStep: 1.32, tier: 1.09 }
}

test('the bubble paint is the 2026-12-02 light paper and the 2026-11-10 dark accent pair', () => {
  // 2026-12-02 (Gemini 方案三, the user's pick): the light schemes leave the
  // accent fill's inverse polarity behind. `#93B259` sits at relative luminance
  // ~0.39, so cream ink can only reach 2.0-2.3:1 and every differentiated nested
  // element had to be painted in near-black ink ("墨黑色看着是有点怪"). The light
  // bubble is now a pale-green paper (`bg_green` → `statusline1` 10%) inked with
  // the native slate `fg` (AA-guarded where the canvas already spent its budget).
  // The dark pair is the 2026-11-10 selected-row pair verbatim.
  assert.deepEqual({ ...CHAT_BUBBLE_LIGHT_FILL }, {
    hard: LIGHT_PINNED.hard.fill,
    medium: LIGHT_PINNED.medium.fill,
    soft: LIGHT_PINNED.soft.fill
  })
  assert.deepEqual({ ...CHAT_BUBBLE_LIGHT_INK }, {
    hard: LIGHT_PINNED.hard.ink,
    medium: LIGHT_PINNED.medium.ink,
    soft: LIGHT_PINNED.soft.ink
  })
  assert.equal(CHAT_BUBBLE_DARK_FILL, FOREGROUNDS.dark.statusline1)
  assert.deepEqual({ ...CHAT_BUBBLE_DARK_INK }, { hard: '#272E33', medium: '#2D353B', soft: '#333C43' })
  for (const { scheme, strength } of VARIANTS) {
    const role = chatBubbleRole(scheme, strength)
    const pinned = scheme === 'light' ? LIGHT_PINNED[strength] : null
    assert.equal(role.fill, pinned ? pinned.fill : CHAT_BUBBLE_DARK_FILL)
    assert.equal(role.ink, pinned ? pinned.ink : CHAT_BUBBLE_DARK_INK[strength])
  }
})

test('the light paper is derived from the palette and its ink clears AA', () => {
  // The fill must move with the palette: `bg_green` mixed 10% toward the accent,
  // never a pinned hex. Same for the hairline and the quote groove.
  assert.equal(CHAT_BUBBLE_LIGHT_FILL_MIX, 0.10)
  assert.equal(CHAT_BUBBLE_LIGHT_HAIRLINE_MIX, 0.28)
  assert.equal(CHAT_BUBBLE_LIGHT_QUOTE_MIX, 0.14)
  assert.equal(CHAT_BUBBLE_LIGHT_INK_GUARD, '#2B3339')
  for (const strength of STRENGTHS) {
    const ramp = RAMPS.light[strength]
    const fill = mix(ramp.bgGreen, FOREGROUNDS.light.statusline1, CHAT_BUBBLE_LIGHT_FILL_MIX)
    const hairline = mix(ramp.bgGreen, FOREGROUNDS.light.statusline1, CHAT_BUBBLE_LIGHT_HAIRLINE_MIX)
    const quoteBg = mix(fill, FOREGROUNDS.light.statusline1, CHAT_BUBBLE_LIGHT_QUOTE_MIX)
    const pinned = LIGHT_PINNED[strength]
    const role = chatBubbleRole('light', strength)
    assert.equal(role.fill, fill, `light-${strength}: fill is bg_green → statusline1 10%`)
    assert.equal(role.hairline, hairline, `light-${strength}: hairline is bg_green → statusline1 28%`)
    assert.equal(role.quoteBg, quoteBg, `light-${strength}: quote groove is fill → statusline1 14%`)
    // The paper keeps a visible edge against the canvas (G7 >= 1.10).
    const boundary = contrastRatio(fill, ramp.bg0)
    assert.ok(boundary >= 1.10, `light-${strength}: bubble vs bg-base = ${boundary.toFixed(2)} < 1.10`)
    assert.equal(Math.round(boundary * 100) / 100, pinned.boundary, `light-${strength}: measured boundary`)
    // The body ink is the native slate, or the guarded step where the canvas
    // already spent its contrast budget (light·soft).
    const inkRatio = contrastRatio(role.ink, fill)
    assert.ok(inkRatio >= 4.5, `light-${strength}: bubble ink = ${inkRatio.toFixed(2)} < 4.5`)
    assert.equal(Math.round(inkRatio * 100) / 100, pinned.inkRatio, `light-${strength}: measured ink ratio`)
    if (strength !== 'soft') {
      assert.equal(role.ink, FOREGROUNDS.light.fg, `light-${strength}: ink is the native slate fg`)
    } else {
      // The guard walks `fg` toward #2B3339 in 1% shares; keep it a small share
      // so the ink still reads as the palette slate, not as a new colour.
      const share = Array.from({ length: 100 }, (_, index) => (index + 1) / 100)
        .find((value) => mix(FOREGROUNDS.light.fg, CHAT_BUBBLE_LIGHT_INK_GUARD, value) === role.ink)
      assert.ok(share !== undefined && share <= 0.15, `light-soft: ink moves only ${share} toward the guard`)
    }
    // The other three surfaces: the groove recedes, the capsule is visible, the
    // hairline is a real rim.
    assert.equal(role.quoteInk, role.question, `light-${strength}: quote reuses the softer-voice ink`)
    assert.equal(Math.round(contrastRatio(role.quoteInk, role.quoteBg) * 100) / 100, pinned.quoteRatio)
    assert.ok(contrastRatio(role.quoteBg, fill) >= 1.05 && contrastRatio(role.quoteBg, fill) < 1.5, `light-${strength}: quote groove is a hue step, not a second fill`)
    assert.equal(role.quoteBorder, `2.5px solid ${FOREGROUNDS.light.statusline1}`, `light-${strength}: quote bar is the accent`)
    assert.equal(role.quoteBorderEnd, role.quoteBorder, `light-${strength}: the quote carries a bar on both edges`)
    assert.equal(role.quotePadding, '2px 8px')
    assert.equal(role.chipBg, ramp.bg0, `light-${strength}: file capsule sits on the canvas paper`)
    assert.equal(role.chipInk, CHAT_BUBBLE_LIGHT_CHIP_INK)
    assert.equal(role.chipIcon, CHAT_BUBBLE_LIGHT_CHIP_INK, `light-${strength}: the icon keeps the capsule ink`)
    assert.equal(Math.round(contrastRatio(role.chipInk, role.chipBg) * 100) / 100, pinned.chipRatio)
    assert.ok(contrastRatio(role.chipBg, fill) >= 1.05 && contrastRatio(role.chipBg, fill) < 1.5, `light-${strength}: capsule is a paper chip, not a second fill`)
    assert.equal(role.chipShadow, `inset 0 0 0 1px ${CHAT_BUBBLE_LIGHT_CHIP_RIM}`)
    assert.equal(role.chipPadding, '1px 6px')
    assert.equal(role.chipDecoration, 'none', `light-${strength}: the capsule replaces the underline`)
    assert.equal(role.hairlineShadow, `inset 0 0 0 1px ${role.hairline}`)
  }
})

test('the dark bubble keeps the accent pair and mirrors the light nested language', () => {
  // 2026-12-02 third round (Gemini direction 1, the user's pick "按他的方向1来改
  // 吧"): the second round's raised cream paper and cream capsule were rejected on
  // sight ("这深色模式的效果不太行"). The bubble pair is untouched (2026-11-10);
  // the *nested* affordances now mirror the light schemes' space language instead
  // of inverting it by luminance: a same-polarity groove (`fill` → `bg_green` 18%)
  // bracketed by 2px forest-green bars and carrying the body ink, and the file
  // reference becomes the canvas hole (`bg0` → `bg_blue` 30%) with the palette
  // blue ink. The cream literal equalled the *light* canvas and read as a white
  // sticker (1.93:1); the raised paper stepped only 1.08:1 and turned muddy olive.
  assert.equal(CHAT_BUBBLE_DARK_QUOTE_MIX, 0.18)
  assert.equal(CHAT_BUBBLE_DARK_QUOTE_BAR_MIX, 0.55)
  assert.equal(CHAT_BUBBLE_DARK_CHIP_MIX, 0.30)
  for (const strength of STRENGTHS) {
    const role = chatBubbleRole('dark', strength)
    const ramp = RAMPS.dark[strength]
    const fill = FOREGROUNDS.dark.statusline1
    const pinned = DARK_PINNED[strength]
    assert.equal(role.fill, fill)
    assert.equal(role.ink, ramp.bg0)
    // Dark is a real AA pair (6.88 / 6.23 / 5.62) and unchanged by 2026-12-02.
    assert.equal(Math.round(contrastRatio(role.ink, role.fill) * 100) / 100, { hard: 6.88, medium: 6.23, soft: 5.62 }[strength])
    assert.equal(role.hairline, null, `dark-${strength}: the accent fill needs no hairline`)
    assert.equal(role.hairlineShadow, 'none')
    // The groove is the accent moved toward the scheme's own `bg_green`: darker,
    // same hue family, one visible step (not the near-equal warm cream blend).
    assert.equal(role.quoteBg, mix(fill, ramp.bgGreen, CHAT_BUBBLE_DARK_QUOTE_MIX), `dark-${strength}: quote groove derivation`)
    assert.equal(role.quoteBg, pinned.quoteBg, `dark-${strength}: pinned quote groove`)
    assert.ok(labLightness(role.quoteBg) < labLightness(fill), `dark-${strength}: the groove is darker than the bubble`)
    // The darker surface is the quieter voice; the body ink keeps AA on it.
    assert.equal(role.quoteInk, role.ink, `dark-${strength}: the quote reuses the body ink`)
    const quoteRatio = contrastRatio(role.quoteInk, role.quoteBg)
    assert.equal(Math.round(quoteRatio * 100) / 100, pinned.quoteRatio, `dark-${strength}: measured quote pair`)
    assert.ok(quoteRatio >= 4.5, `dark-${strength}: quote ink clears AA on the groove`)
    const step = contrastRatio(role.quoteBg, fill)
    assert.equal(Math.round(step * 100) / 100, pinned.quoteStep, `dark-${strength}: measured groove step`)
    assert.ok(step >= 1.05 && step < 1.5, `dark-${strength}: groove is a step, not a second fill`)
    // 2px forest-green bars, never the near-black bracket look of round two.
    const bar = mix(fill, ramp.bgGreen, CHAT_BUBBLE_DARK_QUOTE_BAR_MIX)
    assert.equal(role.quoteBorder, `2px solid ${bar}`, `dark-${strength}: quote bar is the forest green`)
    assert.equal(role.quoteBorderEnd, role.quoteBorder, `dark-${strength}: the quote carries a bar on both edges`)
    assert.equal(role.quotePadding, '2px 8px')
    const barRatio = contrastRatio(bar, role.quoteBg)
    assert.equal(Math.round(barRatio * 100) / 100, pinned.barRatio, `dark-${strength}: measured bar pair`)
    assert.ok(barRatio >= 1.5, `dark-${strength}: quote bars stay visible (${barRatio.toFixed(2)}:1)`)
    // The file reference is the canvas hole, inked with the palette blue.
    assert.equal(role.chipBg, mix(ramp.bg0, ramp.bgBlue, CHAT_BUBBLE_DARK_CHIP_MIX), `dark-${strength}: capsule derivation`)
    assert.equal(role.chipBg, pinned.chipBg, `dark-${strength}: pinned capsule surface`)
    assert.equal(role.chipInk, CHAT_BUBBLE_DARK_CHIP_INK)
    assert.equal(CHAT_BUBBLE_DARK_CHIP_INK, FOREGROUNDS.dark.blue, 'the dark capsule ink is the palette blue')
    assert.equal(role.chipIcon, CHAT_BUBBLE_DARK_CHIP_ICON)
    assert.equal(CHAT_BUBBLE_DARK_CHIP_ICON, FOREGROUNDS.dark.aqua, 'the dark capsule icon is the palette aqua')
    const chipRatio = contrastRatio(role.chipInk, role.chipBg)
    assert.equal(Math.round(chipRatio * 100) / 100, pinned.chipRatio, `dark-${strength}: measured capsule pair`)
    assert.ok(chipRatio >= 4.5, `dark-${strength}: capsule ink clears AA on the capsule`)
    const chipStep = contrastRatio(role.chipBg, fill)
    assert.equal(Math.round(chipStep * 100) / 100, pinned.chipStep, `dark-${strength}: measured capsule step`)
    assert.ok(chipStep >= 4.5, `dark-${strength}: the capsule is a canvas hole, not a light sticker (${chipStep.toFixed(2)}:1)`)
    assert.equal(role.chipShadow, `inset 0 0 0 1px ${CHAT_BUBBLE_DARK_CHIP_RIM}`)
    assert.equal(role.chipPadding, '1px 6px')
    assert.equal(role.chipDecoration, 'none', `dark-${strength}: the capsule replaces the underline`)
    // The defensive anchor ink stays the 2026-11-19 deepened blue.
    assert.equal(role.linkInk, '#204A5A')
  }
})

test('bubble rules cover every surface DSH paints a user message on', () => {
  const css = chatBubbleStyles()
  // Scope anchors: the always-on color-mode attribute on <html>, DSH's own dark
  // theme flag on <body>, and the token layer's strength attributes.
  assert.ok(css.includes('html[data-everforest-color-mode="on"]'))
  assert.ok(css.includes('body:not([data-ds-dark-theme])'))
  assert.ok(css.includes('body[data-ds-dark-theme]'))
  for (const strength of STRENGTHS) {
    assert.ok(css.includes(`[data-everforest-light="${strength}"]`), `light-${strength} rule missing`)
    assert.ok(css.includes(`[data-everforest-dark="${strength}"]`), `dark-${strength} rule missing`)
  }
  // One primitive, three anchors (2026-11-15): the chat row (`_userStack`), the
  // answered question card (`QuestionReplyView` renders the same
  // `UserMessageBubble` outside that stack, so it kept the moss-paper token) and
  // the `/goal` command echo (DSH: "the command echo is a user message"). The
  // `_bubble` fragment still keeps the portaled tooltip bubble out; the reply
  // card's `_bubbleWidth` wrapper is excluded so the paint lands on the rounded
  // bubble, not on that square full-width box (2026-11-15 regression report).
  assert.deepEqual([...CHAT_BUBBLE_SELECTORS], [
    '[class*="_userStack"] [class*="_bubble"]',
    '[data-question-reply] [class*="_bubble"]:not([class*="_bubbleWidth"])',
    '[data-command-input] [class*="_bubble"]'
  ])
  for (const selector of CHAT_BUBBLE_SELECTORS) {
    assert.ok(css.includes(selector), `${selector}: anchor is painted`)
    // Each anchor appears in the outer ink/token rule, twice in the surface
    // rule (non-fitted outer + fitted `> .lines`), and in the five nested rules
    // (selection + link + file capsule + file icon + quote) = 8; the reply
    // anchor gains three more appearances from the Plan A/C frame rule (non-
    // fitted + fitted `> .lines`) and the fitted `> .lines > dl` guard = 11.
    const expected = selector === CHAT_BUBBLE_SELECTORS[1] ? 11 : 8
    assert.equal(css.split(selector).length - 1, expected, `${selector}: shared rules (+ fit surfaces & reply-card frame)`)
  }
  assert.ok(!css.includes('!important'))
  // Six variant variable blocks + sixteen shared rules (seven bubble rules +
  // nine reply-card rules including the fitted `dl` anti-clipping rule).
  assert.equal((css.match(/{/g) ?? []).length, VARIANTS.length + 16, 'six variable blocks + sixteen shared rules')
  // DSH 0.4.1-alpha.2 `UserMessageBubble fit` mode: outer `.bubble.fitted`
  // keeps DSH's transparent / zero-padding shell while `> .lines` takes the
  // painted fill and hairline, and older non-fitted bubbles keep the outer
  // surface rule.
  assert.equal(CHAT_BUBBLE_FITTED_SELECTOR, '[class*="_fitted"]')
  assert.equal(CHAT_BUBBLE_LINES_SELECTOR, '[class*="_lines"]')
  const rules = css.split('\n\n')
  const inkRule = rules.find((rule) => rule.includes('  color: var(--everforest-bubble-ink);'))
  assert.ok(inkRule, 'outer bubble rule carries inherited ink and tokens')
  assert.ok(!inkRule.includes('background'), 'outer bubble rule never paints over .fitted { background: none }')
  assert.ok(!inkRule.includes('box-shadow'), 'outer bubble rule never draws a hairline around un-shrunk .fitted')
  const surfaceRule = rules.find((rule) => rule.includes('  background: var(--everforest-bubble-fill);'))
  assert.ok(surfaceRule, 'bubble surface rule is painted')
  for (const selector of CHAT_BUBBLE_SELECTORS) {
    assert.ok(surfaceRule.includes(`${selector}:not(${CHAT_BUBBLE_FITTED_SELECTOR})`), `${selector}: non-fitted surface`)
    assert.ok(surfaceRule.includes(`${selector}${CHAT_BUBBLE_FITTED_SELECTOR} > ${CHAT_BUBBLE_LINES_SELECTOR}`), `${selector}: fitted .lines surface`)
  }
  const replyFrameRule = rules.find((rule) => rule.includes('  background-color: var(--everforest-qa-outer-bg);'))
  assert.ok(replyFrameRule, 'reply-bubble frame rule is painted')
  assert.ok(replyFrameRule.includes(`${CHAT_BUBBLE_REPLY_BUBBLE_SELECTOR}:not(${CHAT_BUBBLE_FITTED_SELECTOR})`), 'non-fitted reply bubble frame')
  assert.ok(replyFrameRule.includes(`${CHAT_BUBBLE_REPLY_BUBBLE_SELECTOR}${CHAT_BUBBLE_FITTED_SELECTOR} > ${CHAT_BUBBLE_LINES_SELECTOR}`), 'fitted reply bubble .lines frame')
  const replyFittedDlRule = rules.find((rule) => rule.includes(`${CHAT_BUBBLE_LINES_SELECTOR} > dl`))
  assert.ok(replyFittedDlRule, 'fitted reply card dl uses atomic inline-grid to prevent fitter clipping')
  assert.ok(replyFittedDlRule.includes('  display: inline-grid;'))
  assert.ok(replyFittedDlRule.includes('  grid-template-columns: minmax(0, 1fr);'))
  assert.ok(replyFittedDlRule.includes('  width: 100%;'))
  assert.ok(replyFittedDlRule.includes('  vertical-align: top;'))
  assert.equal(
    (css.match(/::selection/g) ?? []).length,
    CHAT_BUBBLE_SELECTORS.length,
    'every bubble anchor is covered by the selection rule'
  )
  // The shared paint rule re-points reference-chip, question-ink and link tokens,
  // and draws the light hairline as an inset shadow (no layout shift). Since
  // 2026-12-07 the Plan A card re-points `label-secondary` a second time on the
  // card itself (to the card's readable muted ink).
  assert.equal((css.match(/--dsw-alias-state-business-primary/g) ?? []).length, 1)
  assert.equal(CHAT_BUBBLE_QUESTION_INK_TOKEN, '--dsw-alias-label-secondary')
  assert.equal((css.match(new RegExp(`  ${CHAT_BUBBLE_QUESTION_INK_TOKEN}:`, 'g')) ?? []).length, 2)
  assert.equal(CHAT_BUBBLE_LINK_TOKEN, '--dsw-alias-link')
  assert.equal((css.match(new RegExp(`  ${CHAT_BUBBLE_LINK_TOKEN}:`, 'g')) ?? []).length, 1)
  assert.ok(css.includes('  box-shadow: var(--everforest-bubble-hairline-shadow);'))
  assert.ok(!css.includes('_question'), 'the reply card no longer paints a question block')
  assert.ok(!css.includes('border-radius: var(--dsw-radius-md, 12px)'))
  for (const { scheme, strength } of VARIANTS) {
    const role = chatBubbleRole(scheme, strength)
    assert.ok(css.includes(`--everforest-bubble-fill: ${role.fill};`), `${scheme}-${strength}: fill is painted`)
    assert.ok(css.includes(`--everforest-bubble-hairline-shadow: ${role.hairlineShadow};`), `${scheme}-${strength}: hairline is painted`)
    assert.ok(css.includes(`--everforest-bubble-quote-bg: ${role.quoteBg};`), `${scheme}-${strength}: quote surface is painted`)
    assert.ok(css.includes(`--everforest-bubble-quote-ink: ${role.quoteInk};`), `${scheme}-${strength}: quote ink is painted`)
    assert.ok(css.includes(`--everforest-bubble-quote-border: ${role.quoteBorder};`), `${scheme}-${strength}: quote bar is painted`)
    assert.ok(css.includes(`--everforest-bubble-quote-border-end: ${role.quoteBorderEnd};`), `${scheme}-${strength}: quote end bar is painted`)
    assert.ok(css.includes(`--everforest-bubble-quote-padding: ${role.quotePadding};`), `${scheme}-${strength}: quote padding is painted`)
    assert.ok(css.includes(`--everforest-bubble-chip-bg: ${role.chipBg};`), `${scheme}-${strength}: capsule surface is painted`)
    assert.ok(css.includes(`--everforest-bubble-chip-ink: ${role.chipInk};`), `${scheme}-${strength}: capsule ink is painted`)
    assert.ok(css.includes(`--everforest-bubble-chip-icon: ${role.chipIcon};`), `${scheme}-${strength}: capsule icon ink is painted`)
    assert.ok(css.includes(`--everforest-bubble-chip-shadow: ${role.chipShadow};`), `${scheme}-${strength}: capsule rim is painted`)
    assert.ok(css.includes(`--everforest-bubble-chip-padding: ${role.chipPadding};`), `${scheme}-${strength}: capsule padding is painted`)
    assert.ok(css.includes(`--everforest-bubble-chip-decoration: ${role.chipDecoration};`), `${scheme}-${strength}: capsule decoration is painted`)
    assert.ok(css.includes(`--everforest-qa-card-bg: ${role.cardBg};`), `${scheme}-${strength}: reply card surface is painted`)
    assert.ok(css.includes(`--everforest-qa-card-border: ${role.cardBorder};`), `${scheme}-${strength}: reply card rim is painted`)
    assert.ok(css.includes(`--everforest-qa-card-shadow: ${role.cardShadow};`), `${scheme}-${strength}: reply card shadow is painted`)
    assert.ok(css.includes(`--everforest-qa-answer-ink: ${role.cardAnswer};`), `${scheme}-${strength}: reply answer ink is painted`)
    assert.ok(css.includes(`--everforest-qa-question-ink: ${role.cardQuestion};`), `${scheme}-${strength}: reply question ink is painted`)
    assert.ok(css.includes(`--everforest-qa-pill-bg: ${role.cardPillBg};`), `${scheme}-${strength}: topic pill fill is painted`)
    assert.ok(css.includes(`--everforest-qa-pill-ink: ${role.cardPillInk};`), `${scheme}-${strength}: topic pill ink is painted`)
    assert.ok(css.includes(`--everforest-qa-dashed: ${role.cardDashed};`), `${scheme}-${strength}: dashed rule is painted`)
    assert.ok(css.includes(`--everforest-qa-check-bg: ${role.cardCheckBg};`), `${scheme}-${strength}: check dot fill is painted`)
    assert.ok(css.includes(`--everforest-qa-check-ink: ${role.cardCheckInk};`), `${scheme}-${strength}: check mark ink is painted`)
    assert.ok(css.includes(`--everforest-qa-outer-bg: ${role.cardOuterBg};`), `${scheme}-${strength}: reply-bubble frame is painted`)
    assert.ok(css.includes(`--everforest-qa-outer-shadow: ${role.cardOuterShadow};`), `${scheme}-${strength}: reply-bubble hairline is painted`)
  }
  // The Plan A card rules are all under the published reply anchor; the bubble
  // padding is the only one that also names the bubble primitive (and only when
  // the bubble carries the `dl`, so free-text replies keep DSH's padding).
  assert.equal(CHAT_BUBBLE_REPLY_ANCHOR, '[data-question-reply]')
  assert.equal(CHAT_BUBBLE_REPLY_CARD_SELECTOR, 'dl > div')
  assert.equal(CHAT_BUBBLE_REPLY_BUBBLE_SELECTOR, '[class*="_bubble"]:not([class*="_bubbleWidth"]):has(dl)')
  for (const rule of css.split('\n\n')) {
    if (rule.startsWith('html[') || !rule.includes('--everforest-qa-')) continue
    assert.ok(rule.includes(CHAT_BUBBLE_REPLY_ANCHOR), 'every card rule is scoped to the reply anchor')
  }
})

test('the bubble softer-voice ink steps 6 L* toward the fill', () => {
  // 2026-11-15: the user looked at the paper block and asked for the default
  // theme instead ("不想要两个不同颜色的块来做显示，参考默认主题…问题用浅一点的文字稍微
  // 弱化显示就行了"). The bubble's `label-secondary` re-point carries that softer
  // voice (6 L* toward the fill). Since 2026-12-07 the *answered-question card*
  // paints its own muted ink on the nested paper (G29 below) and re-points
  // `label-secondary` inside the card to it; this token still carries the light
  // schemes' quote excerpt and any defensive `label-secondary` content.
  assert.equal(CHAT_BUBBLE_QUESTION_INK_STEP, 6)
  for (const { scheme, strength } of VARIANTS) {
    const { fill, ink } = chatBubbleRole(scheme, strength)
    const question = chatBubbleQuestionInk(scheme, strength)
    const step = Math.abs(labLightness(question) - labLightness(ink))
    // The step is perceptual, and it always moves toward the fill: darker in the
    // light schemes, lighter in the dark ones.
    assert.ok(step >= 5.5 && step <= 7, `${scheme}-${strength}: the step is ${step.toFixed(1)} L*, outside 5.5-7`)
    assert.ok(
      labLightness(fill) > labLightness(ink)
        ? labLightness(question) > labLightness(ink)
        : labLightness(question) < labLightness(ink),
      `${scheme}-${strength}: the question moves toward the fill`
    )
    // Same voice, not a second colour: the question is a small share of the
    // ink → fill blend, so no new hue enters the card.
    const share = Array.from({ length: 100 }, (_, index) => (index + 1) / 100)
      .find((value) => mix(ink, fill, value) === question)
    assert.ok(share !== undefined, `${scheme}-${strength}: the question ink sits on the ink → fill blend`)
    assert.ok(share <= 0.3, `${scheme}-${strength}: the question moves only ${share} of the way to the fill`)
    // Softer than the answer, and still legible on the bubble surface. The
    // 2026-12-02 light paper lifted the light floors from the accent fill's
    // 1.65-1.99 to 3.58-3.71.
    const questionRatio = contrastRatio(question, fill)
    assert.ok(questionRatio < contrastRatio(ink, fill), `${scheme}-${strength}: the question is softer than the answer`)
    const floor = scheme === 'dark' ? 4.4 : 3.5
    assert.ok(questionRatio >= floor, `${scheme}-${strength}: question ink on the surface = ${questionRatio.toFixed(2)} < ${floor}`)
    // Pinned measured pairs (G23 in `scripts/check-contrast.mjs`).
    const pinned = {
      'light-hard': ['#6d7a7d', 3.71],
      'light-medium': ['#6d797c', 3.66],
      'light-soft': ['#687476', 3.58],
      'dark-hard': ['#343d3b', 5.59],
      'dark-medium': ['#3a4443', 5.03],
      'dark-soft': ['#404b4a', 4.52]
    }[`${scheme}-${strength}`]
    assert.equal(question, pinned[0], `${scheme}-${strength}: pinned question ink`)
    assert.equal(Math.round(questionRatio * 100) / 100, pinned[1], `${scheme}-${strength}: measured question ratio`)
  }
  const css = chatBubbleStyles()
  // The token points at the softened-question variable, and every variant block
  // carries the softened ink rather than the answer ink.
  assert.ok(css.includes(`  ${CHAT_BUBBLE_QUESTION_INK_TOKEN}: var(--everforest-bubble-question);`))
  for (const { scheme, strength } of VARIANTS) {
    const question = chatBubbleQuestionInk(scheme, strength)
    const { ink } = chatBubbleRole(scheme, strength)
    assert.ok(css.includes(`  --everforest-bubble-question: ${question};`), `${scheme}-${strength}: question var carries the softened ink`)
    assert.ok(!css.includes(`  --everforest-bubble-question: ${ink};`), `${scheme}-${strength}: the question is not the answer ink`)
  }
})

test('the answered reply card is Plan A parchment in light and Plan C glacier in dark', () => {
  // 2026-12-07: the user picked Gemini's 方案 A ("内嵌纸片回执", the artifact in the
  // conversation): keep the green user bubble, put every answered Q&A pair in its
  // own paper card, mark the topic with a pill, mute the question, separate it
  // with a dashed rule and back the final answer with a check dot. The earlier
  // "one surface" decision (2026-11-15, §46) is superseded by this explicit pick.
  //
  // 2026-12-08: the user picked Gemini's 方案 C "深潭冰川青蓝" for the dark
  // schemes ("深色模式按方案 C · 深潭冰川青蓝 再改一版出来"): the light cream card
  // is unchanged, but the answered-question bubble's frame leaves the accent fill
  // for a muted moss green and the card becomes a pinned glacier-blue sheet with
  // an ice-white question tier, a meadow-green answer tier, an amber pill and a
  // green check dot. Plan C inverts the dark hierarchy: the question is now the
  // brightest tier and the answer the saturated one.
  assert.equal(CHAT_BUBBLE_LIGHT_ANSWER_INK_FLOOR, 8)
  assert.equal(CHAT_BUBBLE_LIGHT_CARD_PILL_MIX, 0.35)
  assert.equal(CHAT_BUBBLE_LIGHT_CARD_PILL_INK_FLOOR, 5)
  assert.equal(CHAT_BUBBLE_LIGHT_CARD_DASHED_MIX, 0.5)
  assert.equal(CHAT_BUBBLE_DARK_CARD_ANSWER_FLOOR, 5.0)
  assert.equal(CHAT_BUBBLE_DARK_CARD_QUESTION_FLOOR, 4.5)
  assert.equal(CHAT_BUBBLE_DARK_CARD_ICE, '#D6E4EA')
  assert.equal(CHAT_BUBBLE_DARK_CARD_RIM_MIX, 0.14)
  assert.equal(CHAT_BUBBLE_DARK_CARD_DASHED_MIX, 0.20)
  assert.equal(CHAT_BUBBLE_DARK_FRAME_RIM_MIX, 0.12)
  assert.deepEqual({ ...CHAT_BUBBLE_CARD_SHADOW }, {
    light: '0 1px 2px rgba(92, 106, 114, 0.06)',
    dark: '0 1px 3px rgba(0, 0, 0, 0.20)'
  })
  for (const { scheme, strength } of VARIANTS) {
    const role = chatBubbleRole(scheme, strength)
    const ramp = RAMPS[scheme][strength]
    const pinned = CARD_PINNED[`${scheme}-${strength}`]
    // Light card = the canvas paper (a 1.13-1.16:1 step carried by the rim and
    // shadow); dark card = the pinned Plan C glacier sheet inside its muted frame.
    if (scheme === 'light') {
      assert.equal(role.cardBg, ramp.bg0, `light-${strength}: card surface is the canvas paper`)
      assert.equal(role.cardQuestion, FOREGROUNDS.light.fg)
      const share = Array.from({ length: 100 }, (_, index) => (index + 1) / 100)
        .find((value) => mix(FOREGROUNDS.light.fg, CHAT_BUBBLE_LIGHT_INK_GUARD, value) === role.cardAnswer)
      assert.ok(share !== undefined && share <= 0.7, `light-${strength}: answer moves only ${share} toward the guard`)
      // The light card predates Plan C: the check dot shares the Plan A pill pair
      // and the reply bubble restates the shared paint.
      assert.equal(role.cardCheckBg, role.cardPillBg)
      assert.equal(role.cardCheckInk, role.cardPillInk)
      assert.equal(role.cardOuterBg, role.fill)
      assert.equal(role.cardOuterShadow, role.hairlineShadow)
    } else {
      const planC = CHAT_BUBBLE_DARK_PLAN_C[strength]
      assert.deepEqual({ ...planC }, {
        frame: pinned.frame,
        card: pinned.bg,
        question: pinned.question,
        answer: pinned.answer,
        pillBg: pinned.pillBg,
        pillInk: pinned.pillInk,
        checkBg: pinned.checkBg,
        checkInk: pinned.checkInk
      }, `dark-${strength}: the approved Plan C token table`)
      // Only the answered-question bubble changes frame; every other user bubble
      // still reads the accent fill, and the frame is a real surface above the
      // canvas while the glacier sheet stays darker than it.
      assert.equal(role.fill, FOREGROUNDS.dark.statusline1, `dark-${strength}: other user bubbles keep the accent fill`)
      assert.equal(role.cardBg, planC.card)
      assert.equal(role.cardOuterBg, planC.frame)
      assert.equal(role.cardBorder, mix(role.cardBg, CHAT_BUBBLE_DARK_CARD_ICE, CHAT_BUBBLE_DARK_CARD_RIM_MIX), `dark-${strength}: rim is the 14% ice composite`)
      assert.equal(role.cardDashed, mix(role.cardBg, CHAT_BUBBLE_DARK_CARD_ICE, CHAT_BUBBLE_DARK_CARD_DASHED_MIX), `dark-${strength}: dashed rule is the 20% ice composite`)
      assert.equal(role.cardOuterShadow, `inset 0 0 0 1px ${mix(planC.frame, '#FFFFFF', CHAT_BUBBLE_DARK_FRAME_RIM_MIX)}`, `dark-${strength}: frame hairline is the 12% white composite`)
      assert.ok(contrastRatio(role.cardOuterBg, ramp.bg0) >= 2.5, `dark-${strength}: the muted frame clears the canvas`)
      assert.ok(labLightness(role.cardBg) < labLightness(role.cardOuterBg), `dark-${strength}: the glacier sheet is darker than the frame`)
    }
    const cardVsFrame = contrastRatio(role.cardBg, role.cardOuterBg)
    assert.equal(Math.round(cardVsFrame * 100) / 100, pinned.cardVsFrame, `${scheme}-${strength}: measured card/frame step`)
    if (scheme === 'light') {
      assert.ok(cardVsFrame >= 1.10 && cardVsFrame < 1.30, `light-${strength}: paper card step = ${cardVsFrame.toFixed(2)}`)
    } else {
      assert.ok(cardVsFrame >= 2.2 && cardVsFrame < 2.8, `dark-${strength}: glacier card step = ${cardVsFrame.toFixed(2)}`)
    }
    // The rim is a visible-but-quiet edge on the card.
    assert.equal(role.cardBorder, pinned.border)
    const borderStep = contrastRatio(role.cardBorder, role.cardBg)
    assert.equal(Math.round(borderStep * 100) / 100, pinned.borderStep, `${scheme}-${strength}: measured card rim step`)
    assert.ok(borderStep >= 1.2 && borderStep < 1.7, `${scheme}-${strength}: card rim is a paper edge (${borderStep.toFixed(2)}:1)`)
    // Answer: light keeps the Plan A "answer louder than question" relation, dark
    // keeps the saturated meadow tier at its 5:1 floor.
    assert.equal(role.cardAnswer, pinned.answer)
    const answerRatio = contrastRatio(role.cardAnswer, role.cardBg)
    assert.equal(Math.round(answerRatio * 100) / 100, pinned.answerRatio, `${scheme}-${strength}: measured answer pair`)
    assert.ok(
      answerRatio >= (scheme === 'light' ? CHAT_BUBBLE_LIGHT_ANSWER_INK_FLOOR : CHAT_BUBBLE_DARK_CARD_ANSWER_FLOOR),
      `${scheme}-${strength}: answer ink on the card = ${answerRatio.toFixed(2)}`
    )
    // Question: the light muted voice / the dark ice tier — either way AA on the
    // card (14px text).
    assert.equal(role.cardQuestion, pinned.question)
    const questionRatio = contrastRatio(role.cardQuestion, role.cardBg)
    assert.equal(Math.round(questionRatio * 100) / 100, pinned.questionRatio, `${scheme}-${strength}: measured question pair`)
    assert.ok(questionRatio >= 4.5, `${scheme}-${strength}: card question clears AA (${questionRatio.toFixed(2)})`)
    // Plan C separates the dark tiers by hue, not by dimming the question: the
    // ice question is the brighter ink and the two tiers stay visibly distinct.
    const tier = contrastRatio(role.cardQuestion, role.cardAnswer)
    assert.equal(Math.round(tier * 100) / 100, pinned.tier, `${scheme}-${strength}: measured tier separation`)
    if (scheme === 'light') {
      assert.ok(questionRatio < answerRatio, `light-${strength}: the question stays quieter than the answer`)
    } else {
      assert.ok(questionRatio > answerRatio, `dark-${strength}: Plan C's ice question is the brighter tier`)
      assert.ok(labLightness(role.cardQuestion) > labLightness(role.cardAnswer), `dark-${strength}: the ice tier sits above the meadow tier`)
      assert.ok(tier >= 1.05, `dark-${strength}: the two dark tiers are visibly distinct`)
    }
    // Topic pill: AA on its own fill and a visible chip on the card.
    assert.equal(role.cardPillBg, pinned.pillBg)
    assert.equal(role.cardPillInk, pinned.pillInk)
    const pillRatio = contrastRatio(role.cardPillInk, role.cardPillBg)
    assert.equal(Math.round(pillRatio * 100) / 100, pinned.pillRatio, `${scheme}-${strength}: measured pill pair`)
    assert.ok(pillRatio >= 4.5, `${scheme}-${strength}: pill ink on the pill = ${pillRatio.toFixed(2)}`)
    const pillStep = contrastRatio(role.cardPillBg, role.cardBg)
    assert.equal(Math.round(pillStep * 100) / 100, pinned.pillStep, `${scheme}-${strength}: measured pill step`)
    assert.ok(pillStep >= 1.10 && pillStep < 1.6, `${scheme}-${strength}: pill is a chip, not a second fill`)
    // Check dot: the Plan A pair in light, the green-on-green Plan C pair in dark.
    assert.equal(role.cardCheckBg, pinned.checkBg)
    assert.equal(role.cardCheckInk, pinned.checkInk)
    const checkRatio = contrastRatio(role.cardCheckInk, role.cardCheckBg)
    assert.equal(Math.round(checkRatio * 100) / 100, pinned.checkRatio, `${scheme}-${strength}: measured check pair`)
    const checkFloor = scheme === 'light' ? 4.5 : 3.0
    assert.ok(checkRatio >= checkFloor, `${scheme}-${strength}: check mark on its dot = ${checkRatio.toFixed(2)} < ${checkFloor}`)
    const checkStep = contrastRatio(role.cardCheckBg, role.cardBg)
    assert.equal(Math.round(checkStep * 100) / 100, pinned.checkStep, `${scheme}-${strength}: measured check step`)
    assert.ok(checkStep >= 1.15, `${scheme}-${strength}: the check dot reads as a chip`)
    // The dashed rule is a visible but quiet line on the card.
    assert.equal(role.cardDashed, pinned.dashed)
    const dashedRatio = contrastRatio(role.cardDashed, role.cardBg)
    assert.equal(Math.round(dashedRatio * 100) / 100, pinned.dashedRatio, `${scheme}-${strength}: measured dashed rule`)
    assert.ok(dashedRatio >= 1.35 && dashedRatio < 2.2, `${scheme}-${strength}: dashed rule is quiet (${dashedRatio.toFixed(2)}:1)`)
  }
  // The light card keeps palette derivation (a palette edit moves the paper with
  // the bubble); Plan C's dark values are pinned from the approved demo and
  // re-checked above, so they are intentionally not palette blends.
  for (const strength of STRENGTHS) {
    const rampLight = RAMPS.light[strength]
    const accent = FOREGROUNDS.light.statusline1
    const light = chatBubbleRole('light', strength)
    assert.equal(light.cardPillBg, mix(rampLight.bgGreen, accent, CHAT_BUBBLE_LIGHT_CARD_PILL_MIX))
    assert.equal(light.cardDashed, mix(rampLight.bgGreen, accent, CHAT_BUBBLE_LIGHT_CARD_DASHED_MIX))
  }
  // The rules paint the geometry Plan A asked for: 10px cards, 8px gaps, a 14px
  // muted question over a dashed rule and a 14px/600 answer with the check dot;
  // the pill is 11.5px/600.
  const css = chatBubbleStyles()
  const cardRule = css.split('\n\n').find((rule) => rule.includes('var(--everforest-qa-card-bg)') &&
    rule.includes(CHAT_BUBBLE_REPLY_CARD_SELECTOR) && rule.includes('border-radius: 10px'))
  assert.ok(cardRule, 'the card rule is painted')
  for (const line of [
    '  padding: 12px 14px;',
    '  border-radius: 10px;',
    '  box-shadow: var(--everforest-qa-card-shadow);',
    '  background-color: var(--everforest-qa-card-bg);',
    '  border: 1px solid var(--everforest-qa-card-border);'
  ]) {
    assert.ok(cardRule.includes(line), `card rule carries "${line}"`)
  }
  const rules = css.split('\n\n')
  const ruleFor = (needle) => rules.find((rule) => rule.includes(needle))
  assert.ok(ruleFor('margin-top: 8px;')?.includes(`${CHAT_BUBBLE_REPLY_CARD_SELECTOR} + div`), 'cards are 8px apart')
  const pillRule = ruleFor('font-size: 11.5px;')
  assert.ok(pillRule.includes('border-radius: 999px;') && pillRule.includes('gap: 5px;'), 'the pill is a capsule with the dot gap')
  assert.ok(pillRule.includes('corner-shape: round;'), 'the pill opts out of the global superellipse')
  const pillDot = ruleFor(`${CHAT_BUBBLE_REPLY_CARD_SELECTOR} > dt > span:not(:last-child)::before`)
  assert.ok(pillDot.includes('corner-shape: round;'), 'the pill dot stays a circle')
  const checkDot = ruleFor(`${CHAT_BUBBLE_REPLY_CARD_SELECTOR} > dd::before`)
  assert.ok(checkDot.includes('corner-shape: round;'), 'the check dot stays a circle')
  const questionRule = ruleFor('span:last-child')
  assert.ok(questionRule.includes('font-size: 14px;') && questionRule.includes('line-height: 1.55;'), 'the question is 14px/1.55')
  const answerRule = ruleFor('border-top: 1px dashed var(--everforest-qa-dashed);')
  for (const line of ['  display: flex;', '  gap: 7px;', '  margin: 9px 0 0;', '  padding-top: 8px;', '  font-size: 14px;', '  font-weight: 600;', '  color: var(--everforest-qa-answer-ink);']) {
    assert.ok(answerRule.includes(line), `answer rule carries "${line}"`)
  }
  assert.ok(ruleFor("content: '\\2713';"), 'the answer carries the check dot')
  assert.ok(css.includes('  padding: 10px;'), 'the card list tightens the bubble padding to 10px')
  // Plan C: the reply bubble itself carries the muted frame + hairline, and the
  // check dot reads its own pair instead of the pill pair.
  const frameRule = ruleFor('var(--everforest-qa-outer-bg)')
  assert.ok(frameRule, 'the reply bubble frame rule is painted')
  assert.ok(frameRule.includes(CHAT_BUBBLE_REPLY_BUBBLE_SELECTOR), 'the frame rule is scoped to the reply bubble')
  for (const line of ['  padding: 10px;', '  background-color: var(--everforest-qa-outer-bg);', '  box-shadow: var(--everforest-qa-outer-shadow);']) {
    assert.ok(frameRule.includes(line), `reply bubble rule carries "${line}"`)
  }
  const checkRule = ruleFor("content: '\\2713';")
  for (const line of ['  background-color: var(--everforest-qa-check-bg);', '  color: var(--everforest-qa-check-ink);']) {
    assert.ok(checkRule.includes(line), `check dot carries "${line}"`)
  }
  // The question keeps DSH's own hierarchy: `dt` = `label-secondary`, re-pointed
  // to the card's readable question ink inside the card subtree.
  assert.ok(cardRule.includes(`  ${CHAT_BUBBLE_QUESTION_INK_TOKEN}: var(--everforest-qa-question-ink);`))
})

test('the question-reply bubble is re-inked, not just re-filled', () => {
  // The reply card's question line is `label-secondary` by DSH's own stylesheet.
  // On the wishy-washy muted grey of either surface it is weaker than the card
  // deserves, so the paint rule has to carry it — and since 2026-11-15 it carries
  // the softened ink, not the answer's.
  for (const { scheme, strength } of VARIANTS) {
    const overlay = tokensFor({ light: strength, dark: strength })
    const muted = overlay['--dsw-alias-label-secondary'][scheme]
    const { fill, ink } = chatBubbleRole(scheme, strength)
    const question = chatBubbleQuestionInk(scheme, strength)
    assert.ok(contrastRatio(muted, fill) < 3, `${scheme}-${strength}: muted label on the bubble is unreadable`)
    // The repointed token is the softened ink: softer than the answer, but still
    // clear of the unreadable range DSH's own token falls into.
    assert.ok(contrastRatio(question, fill) > contrastRatio(muted, fill), `${scheme}-${strength}: the question beats DSH's own muted label`)
    assert.ok(contrastRatio(question, fill) < contrastRatio(ink, fill), `${scheme}-${strength}: the question stays below the answer`)
    // The rule's own ink keeps the pair the bubble was approved with.
    assert.ok(contrastRatio(ink, fill) >= 4.5, `${scheme}-${strength}: bubble ink stays AA on the fill`)
  }
})

test('bubble text selection keeps the one global highlight and re-inks only the text', () => {
  // 2026-11-13: the first landing gave the bubble its own selection band; the
  // user then asked to keep the highlight colour identical on every surface
  // ("保持勾选颜色各处都统一") and let option C repaint only the selected text
  // ("只变动修改文字颜色"). So the band is the global `::selection` `bg_visual`
  // and this sheet only supplies the ink.
  assert.equal(CHAT_BUBBLE_SELECTION_INK.light, '#2F3B33')
  assert.equal(CHAT_BUBBLE_SELECTION_INK.dark, '#FFFBEF')
  const css = chatBubbleStyles()
  // The band must not be repainted here: every surface keeps `src/selection.js`'s
  // `bg_visual` band, so none of the `::selection` rules in this sheet may paint
  // a background.
  const selectionRules = css.split('\n\n').filter((rule) => rule.includes('::selection'))
  assert.equal(selectionRules.length, 1)
  for (const rule of selectionRules) {
    assert.ok(!rule.includes('background'), 'selection rule leaves the global band alone')
    assert.ok(rule.includes('color: var(--everforest-bubble-selection-ink);'))
  }
  for (const { scheme, strength } of VARIANTS) {
    const ink = CHAT_BUBBLE_SELECTION_INK[scheme]
    const bubble = chatBubbleRole(scheme, strength)
    const band = RAMPS[scheme][strength].bgVisual
    const text = contrastRatio(ink, band)
    assert.ok(text >= 4.5, `${scheme}-${strength}: selected bubble text on the shared band = ${text.toFixed(2)} < 4.5`)
    // A documented trade-off of the unified colour: the light bands step
    // 1.17-1.21:1 off the light paper (light·hard is the floor) and 4.61-5.42:1
    // off the dark accent fill. The 1.10 floor only has to catch a band that
    // vanished into the bubble.
    const bandFloor = scheme === 'light' ? 1.10 : 4.5
    const bandStep = contrastRatio(band, bubble.fill)
    assert.ok(bandStep >= bandFloor, `${scheme}-${strength}: shared selection band vanished on the bubble (${bandStep.toFixed(2)}:1 < ${bandFloor})`)
    const rule = `${CHAT_BUBBLE_SELECTORS[0]} ::selection`
    assert.ok(css.includes(rule), `${scheme}-${strength}: bubble-scoped selection rule missing`)
    assert.ok(css.includes(`--everforest-bubble-selection-ink: ${ink};`), `${scheme}-${strength}: selected text is re-inked`)
  }
  // Pinned measured pairs: option C's ink over the global bands.
  assert.equal(contrastRatio(CHAT_BUBBLE_SELECTION_INK.light, RAMPS.light.hard.bgVisual).toFixed(2), '8.33')
  assert.equal(contrastRatio(CHAT_BUBBLE_SELECTION_INK.light, RAMPS.light.soft.bgVisual).toFixed(2), '7.18')
  assert.equal(contrastRatio(CHAT_BUBBLE_SELECTION_INK.dark, RAMPS.dark.hard.bgVisual).toFixed(2), '10.49')
  assert.equal(contrastRatio(CHAT_BUBBLE_SELECTION_INK.dark, RAMPS.dark.soft.bgVisual).toFixed(2), '8.91')
})

test('the file reference is the canvas hole in both schemes', () => {
  // 2026-11-19 report: a user message carrying a composer file reference
  // (`@.gitignore` + text) showed the file name in the canvas link blue
  // (`--dsw-alias-link` = `fg.blue`): on the light accent fill 1.41:1, on the dark
  // one 1.09:1. 2026-12-02 first round gave light the cream capsule (方案三); the
  // third round took the dark capsule back from the second round's cream literal,
  // which equalled the *light* canvas and read as a white sticker (1.93:1). Each
  // scheme now paints the hole of its own external canvas: light `bg0` cream with
  // the deepened blue, dark `bg0` → `bg_blue` 30% with the palette blue ink and an
  // aqua icon. The dark defensive anchor ink stays the 2026-11-19 deepened blue,
  // but no longer paints the chip. Scope is the bubble only; assistant markdown
  // file links keep the color-mode aqua.
  assert.equal(CHAT_BUBBLE_LIGHT_CHIP_INK, '#266D94')
  assert.equal(CHAT_BUBBLE_LIGHT_CHIP_RIM, alpha(FOREGROUNDS.light.blue, 0.24))
  assert.equal(CHAT_BUBBLE_DARK_CHIP_INK, FOREGROUNDS.dark.blue)
  assert.equal(CHAT_BUBBLE_DARK_CHIP_ICON, FOREGROUNDS.dark.aqua)
  assert.equal(CHAT_BUBBLE_DARK_CHIP_RIM, alpha(FOREGROUNDS.dark.blue, 0.25))
  assert.equal(CHAT_BUBBLE_DARK_CHIP_MIX, 0.30)
  assert.equal(CHAT_BUBBLE_LINK_INK.light, CHAT_BUBBLE_LIGHT_CHIP_INK)
  assert.deepEqual({ ...CHAT_BUBBLE_LINK_INK }, { light: '#266D94', dark: '#204A5A' })
  assert.equal(CHAT_BUBBLE_LINK_SELECTOR, ':is(a, [class*="fileLink"])')
  assert.equal(CHAT_BUBBLE_CHIP_SELECTOR, '[data-ref-chip="file"]')
  const css = chatBubbleStyles()
  for (const { scheme, strength } of VARIANTS) {
    const role = chatBubbleRole(scheme, strength)
    const fill = role.fill
    const canvas = FOREGROUNDS[scheme].blue
    // The pair the report was filed against: the canvas blue still misses AA on
    // the bubble surface (1.09 on the dark accent fill; 2.5-2.8 on the light
    // paper — either way the `_fileMention` token cannot be left alone).
    assert.ok(contrastRatio(canvas, fill) < 4.5, `${scheme}-${strength}: canvas blue still under AA on the fill`)
    // The capsule pair is the gated one: AA text on the capsule.
    const ratio = contrastRatio(role.chipInk, role.chipBg)
    assert.ok(ratio >= 4.5, `${scheme}-${strength}: capsule ink on the capsule = ${ratio.toFixed(2)} < 4.5`)
    const step = contrastRatio(role.chipBg, fill)
    if (scheme === 'light') {
      // A paper chip: visible on the paper but never a second emphasis fill.
      assert.equal(role.chipInk, CHAT_BUBBLE_LIGHT_CHIP_INK, `light-${strength}: the deepened blue capsule ink`)
      assert.equal(role.chipIcon, CHAT_BUBBLE_LIGHT_CHIP_INK, `light-${strength}: the icon keeps the ink`)
      assert.ok(step >= 1.05 && step < 1.5, `light-${strength}: capsule is a paper chip (${step.toFixed(2)}:1)`)
      assert.equal(role.chipShadow, `inset 0 0 0 1px ${CHAT_BUBBLE_LIGHT_CHIP_RIM}`, `light-${strength}: capsule rim`)
    } else {
      // A canvas hole: the capsule is a real dark step off the accent fill, so it
      // can never be mistaken for a white sticker again.
      assert.equal(role.chipInk, CHAT_BUBBLE_DARK_CHIP_INK, `dark-${strength}: the palette blue capsule ink`)
      assert.equal(role.chipIcon, CHAT_BUBBLE_DARK_CHIP_ICON, `dark-${strength}: the aqua file icon`)
      assert.ok(step >= 4.5, `dark-${strength}: capsule is a canvas hole (${step.toFixed(2)}:1)`)
      assert.equal(role.chipShadow, `inset 0 0 0 1px ${CHAT_BUBBLE_DARK_CHIP_RIM}`, `dark-${strength}: capsule rim`)
    }
    assert.equal(role.chipDecoration, 'none', `${scheme}-${strength}: the capsule replaces the underline`)
    // A plain anchor only has to read (rare in a user message): light lands
    // 4.21-4.75 on the paper, dark 4.80 on the accent fill.
    assert.ok(contrastRatio(role.linkInk, fill) >= 4.0, `${scheme}-${strength}: anchor ink on the fill = ${contrastRatio(role.linkInk, fill).toFixed(2)} < 4.0`)
    assert.ok(css.includes(`--everforest-bubble-link-ink: ${CHAT_BUBBLE_LINK_INK[scheme]};`), `${scheme}-${strength}: link ink is painted`)
    assert.ok(css.includes(`  color: var(--everforest-bubble-link-ink);`), `${scheme}-${strength}: plain links read the ink var`)
    assert.ok(css.includes(`  color: var(--everforest-bubble-chip-ink);`), `${scheme}-${strength}: the chip reads its own ink var`)
    assert.ok(css.includes(`  color: var(--everforest-bubble-chip-icon);`), `${scheme}-${strength}: the chip icon reads its own ink var`)
    assert.ok(css.includes('  background-color: var(--everforest-bubble-chip-bg);'), `${scheme}-${strength}: the chip paints its capsule`)
    assert.ok(css.includes('  border-radius: 6px;'), `${scheme}-${strength}: the chip keeps its radius`)
  }
  // Pinned measured pairs (G26 in `scripts/check-contrast.mjs`): both schemes'
  // capsule ink, and the light paper step / dark hole step against the fill.
  for (const strength of STRENGTHS) {
    const light = chatBubbleRole('light', strength)
    assert.equal(Math.round(contrastRatio(light.chipInk, light.chipBg) * 100) / 100, LIGHT_PINNED[strength].chipRatio)
    const dark = chatBubbleRole('dark', strength)
    assert.equal(Math.round(contrastRatio(dark.chipInk, dark.chipBg) * 100) / 100, DARK_PINNED[strength].chipRatio)
    assert.equal(Math.round(contrastRatio(dark.chipBg, dark.fill) * 100) / 100, DARK_PINNED[strength].chipStep)
  }
  // The sheet must not touch anything outside the bubble: the color-mode sheet
  // still owns the canvas file-link aqua, so no bare `[class*="fileLink"]` rule
  // may appear without a bubble anchor.
  for (const rule of css.split('\n\n')) {
    if (!rule.includes('[class*="fileLink"]')) continue
    assert.ok(rule.includes('_bubble'), 'file-link rule is scoped to a bubble anchor')
  }
})

test('the quoted excerpt is a two-bar container in both schemes', () => {
  // 2026-11-25 report: a quoted message inside the user bubble collapsed into the
  // body text ("现在效果变成了都是同一颜色"). 2026-12-02 first round gave light a
  // same-polarity groove; the second round added the right-edge bar ("右边也加上
  // 竖线试试") and made the dark quote a raised paper, which the user then rejected
  // ("这深色模式的效果不太行"). The third round makes both schemes read as "a
  // heavier same-polarity paper bracketed by two bars": light recesses toward the
  // accent, dark recesses toward `bg_green` with 2px forest-green bars.
  assert.equal(CHAT_BUBBLE_QUOTE_SELECTOR, '[data-quote-preview]')
  const css = chatBubbleStyles()
  for (const { scheme, strength } of VARIANTS) {
    const role = chatBubbleRole(scheme, strength)
    const text = contrastRatio(role.quoteInk, role.quoteBg)
    if (scheme === 'light') {
      // The excerpt is the quieter voice: a documented 3.3-3.4 read on the green
      // groove (G28's light floor is 2.8 — the excerpt must recede behind the
      // 4.5+ body).
      assert.ok(text >= 3.0, `light-${strength}: quote ink on the groove = ${text.toFixed(2)} < 3.0`)
      assert.equal(Math.round(text * 100) / 100, LIGHT_PINNED[strength].quoteRatio)
      assert.equal(role.quoteInk, role.question, `light-${strength}: quote reuses the softer-voice ink`)
      assert.equal(role.quoteBorder, `2.5px solid ${FOREGROUNDS.light.statusline1}`)
      assert.equal(role.quoteBorderEnd, role.quoteBorder)
    } else {
      // Dark keeps AA on the darker groove (5.42 / 5.01 / 4.57) with the body ink,
      // bracketed by 2px forest-green bars rather than near-black brackets.
      assert.ok(text >= 4.5, `dark-${strength}: quote ink on the groove = ${text.toFixed(2)} < 4.5`)
      assert.equal(Math.round(text * 100) / 100, DARK_PINNED[strength].quoteRatio)
      assert.equal(role.quoteInk, role.ink, `dark-${strength}: the quote reuses the body ink`)
      const bar = mix(role.fill, RAMPS.dark[strength].bgGreen, CHAT_BUBBLE_DARK_QUOTE_BAR_MIX)
      assert.equal(role.quoteBorder, `2px solid ${bar}`)
      assert.equal(role.quoteBorderEnd, role.quoteBorder)
      assert.ok(contrastRatio(bar, role.quoteBg) >= 1.5, `dark-${strength}: quote bars stay visible`)
      assert.ok(labLightness(role.quoteBg) < labLightness(role.fill), `dark-${strength}: the groove is darker than the bubble`)
    }
    // The surface is a step, never a second emphasis fill.
    const step = contrastRatio(role.quoteBg, role.fill)
    assert.ok(step >= 1.05, `${scheme}-${strength}: quote surface vanished on the bubble (${step.toFixed(2)}:1 < 1.05)`)
    assert.ok(step < 1.5, `${scheme}-${strength}: quote surface became a second filled surface (${step.toFixed(2)}:1 >= 1.5)`)
    assert.notEqual(role.quoteBg, role.fill, `${scheme}-${strength}: the quote is not the bubble itself`)
  }
  // Scoped inside the bubble and only there: the rule repeats every bubble anchor
  // and the composer's own quote chip keeps DSH's blue-on-canvas look.
  const quoteRules = css.split('\n\n').filter((rule) => rule.includes(CHAT_BUBBLE_QUOTE_SELECTOR))
  assert.equal(quoteRules.length, 1, 'one shared quote rule')
  for (const rule of quoteRules) {
    assert.ok(rule.includes('  border-left: var(--everforest-bubble-quote-border);'))
    assert.ok(rule.includes('  border-right: var(--everforest-bubble-quote-border-end);'))
    for (const selector of CHAT_BUBBLE_SELECTORS) {
      assert.ok(rule.includes(selector), 'the quote rule repeats the bubble anchor itself')
    }
  }
  // The host class is not an anchor: it is a build hash, the data attribute is the
  // published shape.
  assert.ok(!css.includes('_quote_'), 'the quote rule does not anchor on the hashed class')
})

test('losing the sheet falls back to the token layer, not to an unreadable band', () => {
  // The paint lives only in the sheet: the token keeps the moss paper (light) /
  // guarded bg1 step (dark), so the DSH-native `label-primary` ink stays AA if
  // the sheet is ever lost. Since 2026-12-02 the light paint is paper-family
  // again, so the fallback is a near-neighbour of the shipped look rather than a
  // different polarity.
  for (const { scheme, strength } of VARIANTS) {
    const overlay = tokensFor({ light: strength, dark: strength })
    const bubble = overlay['--dsw-specific-bubble'][scheme]
    const fill = chatBubbleRole(scheme, strength).fill
    assert.notEqual(bubble, fill, `${scheme}-${strength}: token surface is not the painted fill`)
    const fallback = contrastRatio(overlay['--dsw-alias-label-primary'][scheme], bubble)
    assert.ok(fallback >= 4.5, `${scheme}-${strength}: fallback label-primary on ${bubble} = ${fallback.toFixed(2)} < 4.5`)
  }
  // The light token is still the moss paper from the 2026-11-08 review.
  assert.equal(tokensFor({ light: 'hard', dark: 'hard' })['--dsw-specific-bubble'].light, '#e7ead0')
})
