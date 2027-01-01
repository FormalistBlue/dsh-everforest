// Everforest paint for DSH's user-message bubble.
//
// DSH's chat `UserMessageBubble` paints the bubble with
//
//   .bubble {
//     background: var(--dsw-specific-bubble);
//     color: var(--dsw-alias-label-primary);
//   }
//
// (verified against the installed 0.2.2-rc.3 frontend CSS; the class hash and
// the primitive wrapper change per build, the rule shape does not). The token
// layer owns the *fallback* surface (`--dsw-specific-bubble`: the moss paper in
// the light schemes, the `bg1` step in the dark ones), but the paint below cannot
// ride a token: the bubble's nested affordances (session reference chips, links,
// quoted excerpts) need their own inks, so an always-on sheet paints the bubble
// directly. Losing the sheet restores DSH's own surface + `label-primary` pair,
// which is AA in every variant.
//
// History
//
//   - 2026-11-08 review picked "苔纸" (C) for light and "只换字色" (F) for dark:
//     light = moss paper + derived deep pine `#3E5647`; dark = unchanged `bg1`
//     surface + derived pale sage `#DAE2C7` (both inked by this sheet).
//   - 2026-11-10 report: the dark bubble read as "有点淡" — it sat only 1.16:1
//     from the canvas. The user asked for the selected sidebar row's look
//     verbatim: "试试直接改成侧边栏选中那种绿色和文字颜色", then extended it to the
//     light scheme the same day: "浅色气泡的也和侧边栏颜色保持一致".
//   - 2026-11-10 long-message test: cream on the light accent green is only
//     2.00-2.32:1, thin for a paragraph. A derived deep ink `#2F3B33` (4.88:1)
//     was tried and then rejected: "文字还是换回白色吧". The light bubble went
//     back to the sidebar pair verbatim — same `statusline1` fill, same canvas
//     `bg0` cream ink. That is the accent layer's documented trade-off
//     (`docs/reference/contrast.md` §2i).
//   - 2026-11-15 review: the same deep ink was landed again off a side-by-side
//     demo and then withdrawn at the user's request — "效果都不太好…都还原吧".
//     Cream ink was the shipped pair (2.00-2.32:1) until 2026-12-02.
//   - 2026-12-02 review (Gemini 方案三, user's pick): the light pair was the
//     problem, not the tint — a mid-luminance accent green (#93B259, relative
//     luminance ~0.39) leaves cream ink at 2.0-2.3:1, and the only way to
//     differentiate *the bubble's content* was to paint the quoted excerpt and
//     the file reference in near-black ink, which the user judged "墨黑色看着是
//     有点怪" (冷墨压暖绿, and the secondary elements outweighed the body text).
//     The light schemes now use the paper polarity DSH's own hierarchy expects:
//     a pale-green paper (`bg_green` → `statusline1` 10%) with the native slate
//     ink `fg` (AA-guarded on light·soft), the quote as a deeper same-polarity
//     groove, and the file reference as a cream `bg0` capsule in a deepened
//     palette blue. The dark schemes keep the 2026-11-10 accent pair verbatim.
//   - 2026-12-02 third round (Gemini direction 1, the user's pick: "按他的方向1来改
//     吧"): the second round's dark nested language was rejected on sight ("这深色
//     模式的效果不太行"). Two root causes: the cream capsule had been copied as a
//     *literal* instead of the space metaphor it stood for (it equalled the light
//     canvas `bg0`; on the dark accent bubble it read as a white sticker at
//     1.93:1), and the raised quote paper mixed the accent toward the warm `fg` at
//     42%, whose near-equal luminance stepped only 1.08:1 and shifted the hue
//     toward muddy olive. The dark schemes now mirror the light space language
//     instead of inverting it by luminance: a same-polarity groove (`fill` →
//     `bg_green` 18%) bracketed by 2px forest-green bars and carrying the body
//     ink, and the file reference is the *canvas hole* (`bg0` → `bg_blue` 30%)
//     with the palette blue ink and aqua icon.
//
//   - 2026-12-07 (Gemini 方案 A, the user's pick "按方案 A帮我完成调整"): the
//     answered-question bubble gets its own hierarchy without changing the
//     bubble paint. Every `dl > div` (one answered question) is a nested paper
//     card with a topic pill, a muted question (14px since the second round),
//     a dashed rule and a bold answer (14px/600) behind a check dot. Light: the
//     cream canvas `bg0` card inside the pale-green paper bubble, answer = the
//     slate `fg` walked toward `#2B3339` until 8:1 on the card, question = the
//     native slate `fg` (5.40 / 5.18 / 4.66), pill = `bg_green` → `statusline1`
//     35% with the palette green walked to 5:1 on it. Dark (second round,
//     "换成深绿纸片"): the card is a deep green sheet (`bg0` → `bg_green` 40%)
//     inside the accent bubble, answer = the canvas `fg` (5.71-7.12), question =
//     `grey2` (4.94 on hard) warmed toward `fg` only where it misses 4.5, pill =
//     the sheet moved 55% toward `bg_green` with the green mixed halfway to
//     `fg`, rim / dashed rule = the palette green mixed into the sheet. The
//     card list also tightens the bubble padding to 10px; the free-text reply
//     (no `dl`) keeps DSH's own padding.
//
//   - 2026-12-08 (Gemini 方案 C "深潭冰川青蓝", the user's pick: "深色模式按方案 C
//     · 深潭冰川青蓝 再改一版出来"): only the dark schemes move; the light cream
//     paper stays as approved on 2026-12-07. The *answered-question* bubble's
//     frame leaves the accent fill (the other user bubbles keep it) for a muted
//     moss green, and the nested card leaves the green-sheet family for a glacier
//     blue sheet: an ice-white question tier, a meadow-green answer tier, an amber
//     topic pill and a green check dot. The bubble frame and card are the demo's
//     own hand-tuned tokens, pinned in `CHAT_BUBBLE_DARK_PLAN_C` rather than mixed
//     from the palette — the approved look does not sit on any palette blend (a
//     `bg0` → `bg_blue` mix lands in teal, not in this steel blue), and pinning
//     keeps the reviewed values reviewable. The rim / dashed rule are the demo's
//     translucent ice-white strokes composited over the card (14% / 20%), and the
//     frame hairline is its 12% white stroke over the frame.
//
//     Plan C inverts the dark hierarchy the 2026-12-07 round used: the *question*
//     is now the brightest tier (6.13-7.82) and the answer is the saturated one
//     (5.62-7.17), so G29's dark branch stops asking for "question quieter than
//     answer" and asks both tiers to exist instead: both AA, the answer at its
//     5:1 floor, and a visible separation between the two inks. The light schemes
//     keep the Plan A relation (answer louder than question by contrast).
//
// Current pairs:
//
//   light-hard   #e9eecc fill + #5C6A72 ink   4.67:1  (boundary 1.16)
//   light-medium #e7ebc6 fill + #5C6A72 ink   4.55:1  (boundary 1.14)
//   light-soft   #dde1ba fill + #57646c ink   4.52:1  (boundary 1.13, AA guard)
//   dark-hard    #A7C080 fill + #272E33 ink   6.88:1
//   dark-medium  #A7C080 fill + #2D353B ink   6.23:1
//   dark-soft    #A7C080 fill + #333C43 ink   5.62:1
//
// Dark nested roles (2026-12-02 third round; all palette-derived):
//
//   quote groove    fill → bg_green 18%      #94aa75 / #95ac76 / #96ad77  (1.27 / 1.24 / 1.23 off the fill)
//   quote ink       the body ink (bg0)       #272E33 / #2D353B / #333C43  (5.42 / 5.01 / 4.57 on the groove)
//   quote bars      2px, fill → bg_green 55% #6c7e5d / #6f8261 / #738765  (1.73 / 1.67 / 1.59 on the groove)
//   file capsule    bg0 → bg_blue 30%        #2c373d / #313d45 / #37444d  (6.10 / 5.57 / 5.01 off the fill)
//   capsule ink     palette blue #7FBBB3                                  (5.61 / 5.13 / 4.61 on the capsule)
//
// The dark quote was previously "raised paper" (accent → warm fg 42%, one 1.08:1
// step) — the third round replaces that with a darker green groove, the same
// polarity the light schemes use. The light schemes are unchanged.
//
// The light fill is derived from the palette (never a pinned hex): `bg_green`
// moved 10% toward `statusline1`, so a palette edit moves the bubble with it. It
// is also the moss-paper family the 2026-11-08 review chose, now with the canvas
// ink polarity instead of the accent's inverse one. light·soft's canvas already
// spends its contrast budget (fg on `bg0` is 4.66:1), so the ink is walked
// toward `#2B3339` until the bubble pair clears AA — the 0.3 L* shift is
// invisible next to the accent pair it replaces.
//
// Text selection (2026-11-13): the global `::selection` sheet (`src/selection.js`)
// paints every surface with the scheme's `bg_visual` — a pale grey in the light
// schemes (#DED8DB / #D9D4D6 / #CFC9CC) and a dark plum in the dark ones. On the
// accent-filled dark bubble the *text* colour that comes with it is unreadable,
// because the bubble ink is inverted relative to the canvas: the dark canvas ink
// on the dark plum is 1.22-1.27:1. The light bubble used to be accent-filled too
// (cream on the light bands, 1.36-1.38:1); since 2026-12-02 its own `fg` ink on
// the band is 3.98:1, still short of AA. The user asked to keep the highlight
// colour identical on every surface and let option C repaint only the selected
// text ("先还原，改成用方案C 试试，只变动修改文字颜色"). So the band stays the one
// global `bg_visual` and this sheet only overrides the selected text ink:
//
//   light  #2F3B33 deep pine on the light bands   7.09-8.33:1
//   dark   #FFFBEF cream on the shared #4C3743-#5C3F4F   8.91-10.49:1
//
// The trade-off the user accepted: a single highlight colour everywhere (the
// light band vs the light paper bubble is 1.17-1.21:1) instead of a stronger
// bubble-only band.
//
// File links (2026-11-19 report): a user message that carries a composer file
// reference (`@.gitignore` + text — the screenshot showed `.gitignore test` in
// the green bubble) renders DSH's `ReferenceChip appearance="file"` as a
// `button`, and that element also carries the markdown sheet's `_fileMention`
// class, whose `color: var(--dsw-alias-link)` wins over the chip's own
// business-ink token. `--dsw-alias-link` is the scheme's `fg.blue` — a canvas
// pair — so on the light accent fill it collapsed to 1.41:1 and the link
// vanished into the green. 2026-11-19 the user picked "加深蓝 + 实线下划线".
// 2026-12-02 moved the light scheme onto a paper bubble, so the file reference
// became the other half of the 方案三 pairing: a cream `bg0` capsule with a
// deepened palette blue (`#266D94`, 5.49 / 5.27 / 4.74:1 on the three `bg0`),
// no underline — the capsule carries "this is a reference", the blue carries
// "this is a link". Later that day the user asked for the dark schemes to match,
// so the second round copied the same cream capsule; the third round rejected it
// ("这深色模式的效果不太行") because the cream equalled the *light* canvas, not
// the dark one. The dark capsule is now the canvas hole instead (`bg0` →
// `bg_blue` 30%, palette blue ink, aqua icon). In both schemes the defensive
// anchor ink stays scheme-specific (light `#266D94`, dark the 2026-11-19
// `#204A5A`) and rides `--dsw-alias-link` inside the bubble for anchors and
// markdown file links.
//
// Quoted text (2026-11-25 report): a user message that quotes an earlier message
// renders DSH's `QuotePreview` (`_quote_d98g2_1`, the ``“`` excerpt) inside the
// bubble, and DSH inks that excerpt with `--dsw-alias-state-business-primary`.
// The paint rule re-points that token at the bubble ink (so session reference
// chips stay readable), which collapsed the quote into the body text ("现在效果
// 变成了都是同一颜色"). Since the 2026-12-02 rounds the quote is a two-bar
// container in both schemes, so it reads as one "quoted passage" language:
//
//   light: a deeper same-polarity groove (`fill` → `statusline1` 14%) with a
//          2.5px `statusline1` bar on both edges and the reply card's softened
//          question ink — no dark ink anywhere inside the light bubble;
//   dark:  a deeper same-polarity groove (`fill` → `bg_green` 18%) with a 2px
//          forest-green bar (`fill` → `bg_green` 55%) on both edges and the body
//          ink (AA on the groove). The 2026-12-02 second round's raised paper
//          (accent → warm `fg` 42%) is retired: it stepped only 1.08:1 and read
//          as muddy olive.
//
// Nested content: the bubble text inherits the painted ink, and session
// reference chips restate their own colour through
// `--dsw-alias-state-business-primary`, so that token is re-pointed at the band
// ink inside the bubble's subtree (the same idea as `MENU_INK_TOKENS` in
// `src/ui-accents.js`). Other nested cards (`JsonBlock` for extra content
// blocks) keep their own surface + ink tokens and are left alone.
//
// Scope: the always-on color-mode attribute on `<html>` plus the strength
// attribute the token layer writes, and DSH's own `body[data-ds-dark-theme]`
// flag — the pattern every always-on sheet in this theme uses.
//
// One bubble primitive, three places (2026-11-15). DSH's chat renders the user
// row as `_userStack` and the bubble through the shared `UserMessageBubble`
// primitive; two more callers render the *same* primitive (or the same `.bubble`
// rule) outside that stack, so anchoring only on `_userStack` left them on the
// token's moss paper while every other user bubble was painted green:
//
//   - `[data-question-reply]` — the answered `ask_user_question` card
//     (`QuestionReplyView`: row > bubbleWidth > UserMessageBubble). The user
//     asked why that bubble was cream next to green chat bubbles (2026-11-15),
//     and DSH paints it natively with the same `--dsw-specific-bubble` surface.
//   - `[data-command-input]` — the `/goal` command echo, which DSH's own sheet
//     documents as "the command echo is a user message". The 2026-11-15 rc.3
//     review could not find the attribute in any shipped bundle (the runtime
//     only has `data-composer-input`), so this rule matches nothing on rc.3; it
//     is kept as a fallback for a host that does render it, and it is no longer
//     treated as a verified anchor (design §12).
//
// The `_bubble` fragment still keeps the tooltip bubble (`_bubble_44yfq_1`, also
// a `_bubble` class) out of every rule: tooltips are portaled to `<body>`, so
// they never sit inside one of these anchors. The reply card's `_bubbleWidth`
// max-width wrapper also contains that fragment, so its anchor excludes it —
// without that, the paint landed on the square full-width box and the rounded
// bubble disappeared into it (2026-11-15 report), see `CHAT_BUBBLE_SELECTORS`.
//
// The question-reply card also brings a muted line: its `dt` is
// `color: var(--dsw-alias-label-secondary)` — DSH's own muted ink. The paint rule
// re-points that token — and the reference-chip ink token — inside the bubble's
// subtree, so the question line keeps the bubble ink's hue and steps back. The
// step is measured in CIE L* (design §46), because a ratio-based mute would
// either vanish into the fill or take the answer's contrast with it.
//
// The module is a pure ESM source: no DOM, no state. `scripts/build.mjs` bundles
// it into `client.js`; `src/client-entry.js` owns the `<style>` element.

import { alpha, contrastRatio, mix, labLightness } from './color.js'
import { FOREGROUNDS, RAMPS } from './palette.js'
import { COLOR_MODE_ON } from './color-mode.js'
import { DSH_ANCHORS, buildVariantRoles, cssRule, variantVarBlocks } from './css-utils.js'

/**
 * How far the light-scheme bubble fill is blended from the palette `bg_green`
 * toward the interaction accent `statusline1` (2026-12-02, Gemini 方案三 as the
 * user's pick): a pale-green paper that keeps the "moss paper" family the
 * 2026-11-08 review chose while leaving room for the native slate ink.
 */
export const CHAT_BUBBLE_LIGHT_FILL_MIX = 0.10

/**
 * How far the light-scheme bubble hairline is blended from `bg_green` toward
 * `statusline1`. The paper sits only 1.13-1.16:1 off the canvas, so a 1px rim
 * (drawn as an inset shadow — no layout shift) is what makes the bubble edge
 * visible on a dim display.
 */
export const CHAT_BUBBLE_LIGHT_HAIRLINE_MIX = 0.28

/**
 * How far the light-scheme quote groove is blended from the bubble fill toward
 * `statusline1`: deeper than the paper but still the same polarity, so the
 * excerpt recedes without a dark ink.
 */
export const CHAT_BUBBLE_LIGHT_QUOTE_MIX = 0.14

/**
 * Contrast anchor for the light-scheme bubble ink guard: `fg` is walked toward
 * this deep slate until the paper pair clears AA. It is only consumed by
 * light·soft (hard / medium keep the native `#5C6A72`).
 */
export const CHAT_BUBBLE_LIGHT_INK_GUARD = '#2B3339'

/** The softer-voice step in CIE L* (exported as `CHAT_BUBBLE_QUESTION_INK_STEP`). */
const QUESTION_INK_STEP = 6

/**
 * The bubble's selected-text ink per scheme (2026-11-13 user choice: option C,
 * but only the text colour changes — the highlight band stays the one global
 * `bg_visual` colour on every surface). The light schemes use the deep-pine ink
 * of option C over the shared pale band; the dark schemes invert to cream.
 * @type {Readonly<Record<'light' | 'dark', string>>}
 */
export const CHAT_BUBBLE_SELECTION_INK = Object.freeze({
  light: '#2F3B33',
  dark: '#FFFBEF'
})

/**
 * The bubble's link ink per scheme. DSH colours file references, markdown
 * anchors and the file-mention button through `--dsw-alias-link`, i.e. the
 * scheme's `fg.blue`.
 *
 *   - light: the deepened ocean blue the cream capsule's text uses (`#266D94`).
 *     The same ink rides the defensive anchor rule, where it lands at 4.75 /
 *     4.62 / 4.21:1 on the paper — plain anchors do not occur in a user message
 *     (the body is plain text + reference chips), so the capsule pair is the
 *     gated one.
 *   - dark: the 2026-11-19 deepened blue `#204A5A` (4.80:1 on the accent fill)
 *     stays the defensive *anchor* ink; since the 2026-12-02 third round the file
 *     reference itself is the canvas-hole capsule inked with the palette blue
 *     `#7FBBB3`, so this value no longer paints the chip.
 * @type {Readonly<Record<'light' | 'dark', string>>}
 */
export const CHAT_BUBBLE_LINK_INK = Object.freeze({
  light: '#266D94',
  dark: '#204A5A'
})

/**
 * Light-scheme file-capsule ink (2026-12-02 方案三): the palette blue pressed
 * down its own hue to a readable step on the cream canvas paper (`bg0`). A pinned
 * literal like the dark anchor link ink, because the palette blue only reaches
 * 2.5-2.8:1 on the light cream.
 * @type {string}
 */
export const CHAT_BUBBLE_LIGHT_CHIP_INK = '#266D94'

/**
 * Light-scheme capsule rim: the palette blue at 24% (a hue cue, no contrast
 * role).
 */
export const CHAT_BUBBLE_LIGHT_CHIP_RIM = alpha(FOREGROUNDS.light.blue, 0.24)

/**
 * How far the dark-scheme file capsule steps from the canvas `bg0` toward the
 * `bg_blue` tint (2026-12-02 third round, Gemini direction 1): the capsule is
 * the *canvas hole* in the accent bubble — the dark mirror of the light scheme's
 * cream `bg0` paper. It must never be the cream literal again: the second round
 * copied the light `bg0` (`#FFFBEF`) and the user read it as a white sticker
 * ("这深色模式的效果不太行").
 */
export const CHAT_BUBBLE_DARK_CHIP_MIX = 0.30

/**
 * Dark-scheme capsule ink (2026-12-02 third round): the palette blue, readable
 * on the dark canvas hole (4.61-5.61:1). The light schemes' deepened `#266D94`
 * is a light-canvas ink and would vanish here.
 * @type {string}
 */
export const CHAT_BUBBLE_DARK_CHIP_INK = FOREGROUNDS.dark.blue

/** Dark-scheme capsule rim: the palette blue at 25% (a hue cue, no contrast role). */
export const CHAT_BUBBLE_DARK_CHIP_RIM = alpha(FOREGROUNDS.dark.blue, 0.25)

/**
 * Dark-scheme capsule icon (2026-12-02 third round): the palette aqua — the
 * file-reference hue DSH itself uses on the canvas — readable on the dark hole
 * (4.73-5.76:1) and distinct from the blue file name.
 * @type {string}
 */
export const CHAT_BUBBLE_DARK_CHIP_ICON = FOREGROUNDS.dark.aqua

/**
 * How far the dark-scheme quote groove is blended from the accent fill toward
 * the scheme's `bg_green` (2026-12-02 third round). The light schemes recess the
 * quote into a deeper same-polarity green; the dark schemes now mirror that
 * instead of raising the paper toward the warm `fg`. The second round's
 * `fill` → `fg` 42% paper stepped only 1.08:1 (near-equal luminance) and shifted
 * the hue toward muddy olive, so "same polarity, one visible step darker" is the
 * direction both modes now share.
 */
export const CHAT_BUBBLE_DARK_QUOTE_MIX = 0.18

/**
 * How far the dark-scheme quote bar is blended from the accent fill toward
 * `bg_green`: a forest-green rail (1.59-1.73:1 on the groove) that brackets the
 * excerpt without the near-black "black bracket" look the second round produced
 * (the 2026-11-25 quote was retired for the same complaint).
 */
export const CHAT_BUBBLE_DARK_QUOTE_BAR_MIX = 0.55

/**
 * The answered-question card. 2026-12-07 (Gemini 方案 A "内嵌纸片回执", the
 * user's pick; second round same day: "换成深绿纸片" + question back to 14px): the
 * reply bubble keeps its green identity and every Q&A pair sits in its own nested
 * paper card with a topic pill, a muted question, a dashed rule and a bold answer
 * behind a check dot. 2026-12-08 (Gemini 方案 C "深潭冰川青蓝", the user's pick
 * "深色模式按方案 C · 深潭冰川青蓝 再改一版出来"): the *dark* card and its frame
 * leave the green family for the glacier-blue set below; the light cream paper is
 * unchanged.
 *
 * Light (unchanged since 2026-12-07): the card is the cream canvas `bg0` inside
 * the pale-green bubble, the answer is the native slate `fg` pressed toward the
 * bubble guard until it clears 8:1 on the card (Plan A's "answer louder than the
 * question"), the question stays the native slate `fg` (5.40 / 5.18 / 4.66 on
 * the three `bg0`), the pill is `bg_green` moved 35% toward the interaction
 * accent with the palette green deepened to 5:1 on it, and the dashed rule is
 * `bg_green` moved 50% toward the accent.
 *
 * Dark (2026-12-08, Plan C): the reply bubble's frame is a muted moss green
 * (`CHAT_BUBBLE_DARK_PLAN_C.*.frame`) instead of the accent fill the other user
 * bubbles keep, and the card is a glacier-blue sheet with an ice-white question
 * tier (6.13-7.82 on the card), a meadow-green answer tier (5.62-7.17), an amber
 * pill and a green check dot. The values are pinned from the approved demo rather
 * than mixed from the palette: the approved card does not sit on any palette
 * blend (a `bg0` → `bg_blue` mix lands in teal, not in this steel blue) and the
 * frame was tuned by eye per strength. The rim / dashed rule are the demo's 14% /
 * 20% ice-white strokes composited over the card, the frame hairline is its 12%
 * white stroke, and G29 holds every relation.
 *
 * @type {Readonly<Record<'light' | 'dark', string>>}
 */
export const CHAT_BUBBLE_CARD_SHADOW = Object.freeze({
  light: '0 1px 2px rgba(92, 106, 114, 0.06)',
  dark: '0 1px 3px rgba(0, 0, 0, 0.20)'
})

/** Light-scheme answer ink floor on the cream card (the strong end of the slate ramp). */
export const CHAT_BUBBLE_LIGHT_ANSWER_INK_FLOOR = 8.0

/** Light-scheme topic-pill fill: `bg_green` → `statusline1` 35%. */
export const CHAT_BUBBLE_LIGHT_CARD_PILL_MIX = 0.35

/** Light-scheme topic-pill ink floor on its own pill fill (small semibold text). */
export const CHAT_BUBBLE_LIGHT_CARD_PILL_INK_FLOOR = 5.0

/** Light-scheme dashed rule: `bg_green` → `statusline1` 50%. */
export const CHAT_BUBBLE_LIGHT_CARD_DASHED_MIX = 0.50

/**
 * The dark Plan C answered-question tokens (2026-12-08, Gemini 方案 C "深潭冰川
 * 青蓝"): the muted reply-bubble frame, the glacier card, the ice-white question,
 * the meadow-green answer, the amber topic pill and the check dot, per strength.
 * Pinned from the approved demo because the values are hand-tuned there (see the
 * `CHAT_BUBBLE_CARD_SHADOW` note above); G29 still holds every relation.
 *
 * The one deliberate deviation is `hard.pillBg`: the demo keeps a single flat pill
 * shade across strengths, and on the darker hard card that shade steps only
 * 1.03:1 — `#2A3D48` keeps the chip visible (1.11:1) with the same amber ink.
 *
 * @type {Readonly<Record<'hard' | 'medium' | 'soft', Readonly<{
 *   frame: string, card: string, question: string, answer: string,
 *   pillBg: string, pillInk: string, checkBg: string, checkInk: string
 * }>>>}
 */
export const CHAT_BUBBLE_DARK_PLAN_C = Object.freeze({
  hard: Object.freeze({
    frame: '#6D825B',
    card: '#30444F',
    question: '#D6E4EA',
    answer: '#C7E29E',
    pillBg: '#2A3D48',
    pillInk: '#E5C787',
    checkBg: '#4C6957',
    checkInk: '#C7E29E'
  }),
  medium: Object.freeze({
    frame: '#768B63',
    card: '#364C58',
    question: '#D6E4EA',
    answer: '#C7E29E',
    pillBg: '#2D424D',
    pillInk: '#E5C787',
    checkBg: '#4C6957',
    checkInk: '#C7E29E'
  }),
  soft: Object.freeze({
    frame: '#7F956B',
    card: '#3C5461',
    question: '#D6E4EA',
    answer: '#C7E29E',
    pillBg: '#2D424D',
    pillInk: '#E5C787',
    checkBg: '#4C6957',
    checkInk: '#C7E29E'
  })
})

/** Dark-scheme answer ink floor on the Plan C card (14px semibold text). */
export const CHAT_BUBBLE_DARK_CARD_ANSWER_FLOOR = 5.0

/** Dark-scheme card question floor on the Plan C card (14px text). */
export const CHAT_BUBBLE_DARK_CARD_QUESTION_FLOOR = 4.5

/** The ice-white tint the Plan C demo strokes the card rim / dashed rule with. */
export const CHAT_BUBBLE_DARK_CARD_ICE = '#D6E4EA'

/** Dark-scheme card rim: the ice tint composited 14% over the glacier card. */
export const CHAT_BUBBLE_DARK_CARD_RIM_MIX = 0.14

/** Dark-scheme dashed rule: the ice tint composited 20% over the glacier card. */
export const CHAT_BUBBLE_DARK_CARD_DASHED_MIX = 0.20

/** Dark-scheme frame hairline: white composited 12% over the muted moss frame. */
export const CHAT_BUBBLE_DARK_FRAME_RIM_MIX = 0.12

/**
 * The light-scheme bubble ink per strength: the scheme's native slate `fg`,
 * AA-guarded against the derived paper (2026-12-02). light·soft's canvas already
 * spends its contrast budget (`fg` on `bg0` is 4.66:1), so its ink is walked
 * toward the guard; hard / medium keep the palette value verbatim.
 * @type {Readonly<Record<'hard' | 'medium' | 'soft', string>>}
 */
export const CHAT_BUBBLE_LIGHT_INK = Object.freeze({
  hard: lightBubbleRole('hard').ink,
  medium: lightBubbleRole('medium').ink,
  soft: lightBubbleRole('soft').ink
})

/** Light-scheme bubble fill per strength: `mix(bg_green, statusline1, 10%)`. */
export const CHAT_BUBBLE_LIGHT_FILL = Object.freeze({
  hard: lightBubbleRole('hard').fill,
  medium: lightBubbleRole('medium').fill,
  soft: lightBubbleRole('soft').fill
})

/** Dark-scheme bubble fill: the interaction accent (selected-row green). */
export const CHAT_BUBBLE_DARK_FILL = FOREGROUNDS.dark.statusline1

/**
 * Dark-scheme bubble ink per strength: the scheme canvas `bg0`, the accent
 * layer's own ink for `statusline1` fills (unchanged since 2026-11-10).
 * @type {Readonly<Record<'hard' | 'medium' | 'soft', string>>}
 */
export const CHAT_BUBBLE_DARK_INK = Object.freeze({
  hard: RAMPS.dark.hard.bg0,
  medium: RAMPS.dark.medium.bg0,
  soft: RAMPS.dark.soft.bg0
})

/**
 * The token DSH reads for every link affordance it paints. Re-pointed on the
 * bubble subtree so a link that arrives through an anchor we do not name here
 * still inherits the readable ink.
 */
export const CHAT_BUBBLE_LINK_TOKEN = '--dsw-alias-link'

/**
 * The link affordances a user bubble can contain that stay plain links: a
 * markdown anchor and a markdown file link (`_fileLink`). The file reference chip
 * (`[data-ref-chip="file"]`) carries its own capsule rule below; session
 * reference chips are not links (`data-ref-chip="session"`).
 */
export const CHAT_BUBBLE_LINK_SELECTOR = ':is(a, [class*="fileLink"])'

/**
 * The user-text file reference chip: DSH's `ReferenceChip appearance="file"`
 * renders `button[data-ref-chip="file"]`, also carrying the markdown
 * `_fileMention` class. Since the 2026-12-02 third round each scheme paints its
 * own "external surface" hole: the light cream `bg0` paper and the dark
 * `bg0` → `bg_blue` canvas hole.
 */
export const CHAT_BUBBLE_CHIP_SELECTOR = '[data-ref-chip="file"]'

/**
 * The quote excerpt element DSH renders inside a user bubble: `QuotePreview`
 * emits `<span data-quote-preview>…</span>` with the ``“`` marker and the clipped
 * text. The attribute is the published shape; the hashed `_quote_*` class changes
 * per build.
 */
export const CHAT_BUBBLE_QUOTE_SELECTOR = '[data-quote-preview]'

/**
 * The bubble element(s): DSH's chat package renders the user row as
 * `_userStack` and the bubble as `_bubble`; the hashed class prefixes are build
 * output, the fragments are the published bundle's stable shapes. The question
 * reply and the command echo render the same primitive under their own data
 * attributes instead (see the header note), so they are anchored separately.
 * @type {readonly string[]}
 */
export const CHAT_BUBBLE_SELECTORS = Object.freeze([
  '[class*="_userStack"] [class*="_bubble"]',
  // `BfLV8a_bubbleWidth` is the reply card's max-width wrapper (`row >
  // bubbleWidth > UserMessageBubble`) and its class name also contains the
  // `_bubble` fragment. Without the exclusion the paint lands on that square,
  // full-width box and the rounded bubble inside vanishes into it (2026-11-15
  // user report: "现在看到回复卡是方的，圆边框没了").
  '[data-question-reply] [class*="_bubble"]:not([class*="_bubbleWidth"])',
  '[data-command-input] [class*="_bubble"]'
])

/**
 * The question text inside a reply bubble. DSH gives it
 * `color: var(--dsw-alias-label-secondary)`; the paint rule re-points that token
 * on the bubble, so no extra selector is needed.
 */
export const CHAT_BUBBLE_QUESTION_INK_TOKEN = '--dsw-alias-label-secondary'

/**
 * How far the question ink sits from the answer ink, in CIE L* (2026-11-15).
 *
 * The reply card is one surface: the question line keeps the bubble ink's hue
 * and only steps back, so the card reads as "question asked / answer given" the
 * way DSH's own `QuestionReplyView` does (`dt` at `label-secondary`, `dd` at the
 * bubble ink). The step is perceptual, not a contrast ratio: in the light
 * schemes the ink only owns so much range above the fill, and a fixed ratio
 * would either disappear into the paper or consume the answer's own contrast.
 * 6 L* is the "slightly softer" step the 2026-11-15 review settled on — below
 * 4 L* the two lines still read as one voice (4.1 L* was invisible in the demo),
 * past 8 L* the question starts to look disabled.
 */
export const CHAT_BUBBLE_QUESTION_INK_STEP = QUESTION_INK_STEP

/**
 * One variant's question ink: the bubble ink moved `CHAT_BUBBLE_QUESTION_INK_STEP`
 * L* toward the bubble fill (darker in the light schemes, lighter in the dark
 * ones — always softer, never a second colour), found by walking the ink → fill
 * blend in 1% shares. Derived instead of pinned so a palette edit moves the
 * question with the answer instead of breaking the relationship; the gates in
 * `scripts/check-contrast.mjs` (G23) hold both ends of the step. The light quote
 * groove reuses this ink (2026-12-02): the excerpt and the question line are the
 * two "quieter voice" surfaces.
 * @param {'light' | 'dark'} scheme
 * @param {'hard' | 'medium' | 'soft'} strength
 * @returns {string} an opaque `#RRGGBB`.
 */
export function chatBubbleQuestionInk (scheme, strength) {
  return chatBubbleRole(scheme, strength).question
}

/**
 * One variant's bubble paint, as every role the sheet reads. The values are
 * complete CSS values so the shared rules carry no scheme branches:
 *
 *   light (2026-12-02 方案三):  pale-green paper + native slate ink, a 1px inset
 *                               hairline, a deeper-green quote groove with a
 *                               `statusline1` bar on both edges and the question
 *                               ink, and a cream `bg0` file capsule with the
 *                               deepened blue;
 *   dark  (2026-11-10 pair + 2026-12-02 third round): the accent green + canvas
 *                               `bg0` ink, no hairline, a deeper-green quote
 *                               groove with 2px forest-green bars on both edges
 *                               and the body ink, and a `bg0` → `bg_blue` canvas
 *                               hole file capsule with the palette blue ink.
 *
 * The answered-question card fields (`card*`) are documented on
 * `CHAT_BUBBLE_CARD_SHADOW` above. Plan C (2026-12-08) adds two roles the light
 * card did not need: the reply bubble's own frame (`cardOuterBg` /
 * `cardOuterShadow`, so only the answered-question bubble leaves the accent
 * fill) and a check-dot pair (`cardCheckBg` / `cardCheckInk`), because the dark
 * scheme inks the dot meadow-green while the pill is amber.
 * @param {'light' | 'dark'} scheme
 * @param {'hard' | 'medium' | 'soft'} strength
 * @returns {{
 *   fill: string,
 *   ink: string,
 *   question: string,
 *   selectionInk: string,
 *   linkInk: string,
 *   hairline: string | null,
 *   hairlineShadow: string,
 *   quoteBg: string,
 *   quoteInk: string,
 *   quoteBorder: string,
 *   quoteBorderEnd: string,
 *   quotePadding: string,
 *   chipBg: string,
 *   chipInk: string,
 *   chipIcon: string,
 *   chipShadow: string,
 *   chipPadding: string,
 *   chipDecoration: string,
 *   cardBg: string,
 *   cardBorder: string,
 *   cardShadow: string,
 *   cardAnswer: string,
 *   cardQuestion: string,
 *   cardPillBg: string,
 *   cardPillInk: string,
 *   cardDashed: string,
 *   cardCheckBg: string,
 *   cardCheckInk: string,
 *   cardOuterBg: string,
 *   cardOuterShadow: string
 * }}
 */
export function chatBubbleRole (scheme, strength) {
  return scheme === 'light' ? lightBubbleRole(strength) : darkBubbleRole(strength)
}

/**
 * Resolve the light paper role for one strength (2026-12-02).
 * @param {'hard' | 'medium' | 'soft'} strength
 */
function lightBubbleRole (strength) {
  const ramp = RAMPS.light[strength]
  const accent = FOREGROUNDS.light.statusline1
  const fill = mix(ramp.bgGreen, accent, CHAT_BUBBLE_LIGHT_FILL_MIX)
  const ink = guardBubbleInk(FOREGROUNDS.light.fg, fill)
  const question = softenInk(ink, fill)
  const hairline = mix(ramp.bgGreen, accent, CHAT_BUBBLE_LIGHT_HAIRLINE_MIX)
  const hairlineShadow = `inset 0 0 0 1px ${hairline}`
  const cardBg = ramp.bg0
  const cardPillBg = mix(ramp.bgGreen, accent, CHAT_BUBBLE_LIGHT_CARD_PILL_MIX)
  const cardPillInk = walkInkToFloor(FOREGROUNDS.light.green, CHAT_BUBBLE_LIGHT_INK_GUARD, cardPillBg, CHAT_BUBBLE_LIGHT_CARD_PILL_INK_FLOOR)
  return {
    fill,
    ink,
    question,
    selectionInk: CHAT_BUBBLE_SELECTION_INK.light,
    linkInk: CHAT_BUBBLE_LINK_INK.light,
    hairline,
    hairlineShadow,
    quoteBg: mix(fill, accent, CHAT_BUBBLE_LIGHT_QUOTE_MIX),
    quoteInk: question,
    quoteBorder: `2.5px solid ${accent}`,
    quoteBorderEnd: `2.5px solid ${accent}`,
    quotePadding: '2px 8px',
    chipBg: ramp.bg0,
    chipInk: CHAT_BUBBLE_LIGHT_CHIP_INK,
    // The light icon keeps the chip ink (2026-11-19); only the dark hole needs
    // the aqua file hue to stay visible against the blue-inked name.
    chipIcon: CHAT_BUBBLE_LIGHT_CHIP_INK,
    chipShadow: `inset 0 0 0 1px ${CHAT_BUBBLE_LIGHT_CHIP_RIM}`,
    chipPadding: '1px 6px',
    chipDecoration: 'none',
    // 2026-12-07 Plan A: the answered-question cards are the cream canvas paper
    // inside the pale-green bubble; the answer takes the deep end of the slate
    // ramp and the question stays the native slate, so the answer reads stronger
    // without leaving the palette's own hue family.
    cardBg,
    cardBorder: hairline,
    cardShadow: CHAT_BUBBLE_CARD_SHADOW.light,
    cardAnswer: walkInkToFloor(FOREGROUNDS.light.fg, CHAT_BUBBLE_LIGHT_INK_GUARD, cardBg, CHAT_BUBBLE_LIGHT_ANSWER_INK_FLOOR),
    cardQuestion: FOREGROUNDS.light.fg,
    cardPillBg,
    cardPillInk,
    cardDashed: mix(ramp.bgGreen, accent, CHAT_BUBBLE_LIGHT_CARD_DASHED_MIX),
    // Plan C only re-colours the dark reply card; the light card keeps the Plan A
    // pair for the check dot and simply re-states the bubble it already paints.
    cardCheckBg: cardPillBg,
    cardCheckInk: cardPillInk,
    cardOuterBg: fill,
    cardOuterShadow: hairlineShadow
  }
}

/**
 * Resolve the dark accent role for one strength. The bubble keeps the 2026-11-10
 * accent pair verbatim. Since the 2026-12-02 third round (Gemini direction 1,
 * the user's pick) the *nested* affordances mirror the light schemes' space
 * language instead of inverting it by luminance: the quote is a same-polarity
 * groove (`fill` → `bg_green` 18%) bounded by 2px forest-green bars and inked
 * with the body ink, and the file reference is the canvas hole (`bg0` → `bg_blue`
 * 30%) with the palette blue ink and aqua icon. The second round's raised cream
 * paper and cream capsule are retired — they read as white stickers/muddy olive
 * on the accent fill ("这深色模式的效果不太行").
 *
 * 2026-12-08 (Plan C): the bubble paint above still serves every user message, but
 * the answered-question bubble gets its own muted moss frame and its nested cards
 * switch to the glacier-blue set — see `CHAT_BUBBLE_DARK_PLAN_C` and
 * `CHAT_BUBBLE_CARD_SHADOW`.
 * @param {'hard' | 'medium' | 'soft'} strength
 */
function darkBubbleRole (strength) {
  const ramp = RAMPS.dark[strength]
  const fill = CHAT_BUBBLE_DARK_FILL
  const ink = CHAT_BUBBLE_DARK_INK[strength]
  const quoteBar = mix(fill, ramp.bgGreen, CHAT_BUBBLE_DARK_QUOTE_BAR_MIX)
  const planC = CHAT_BUBBLE_DARK_PLAN_C[strength]
  const cardBg = planC.card
  return {
    fill,
    ink,
    question: softenInk(ink, fill),
    selectionInk: CHAT_BUBBLE_SELECTION_INK.dark,
    linkInk: CHAT_BUBBLE_LINK_INK.dark,
    hairline: null,
    hairlineShadow: 'none',
    quoteBg: mix(fill, ramp.bgGreen, CHAT_BUBBLE_DARK_QUOTE_MIX),
    // The groove is darker than the bubble, so the body ink keeps AA and the
    // darker surface itself provides the "quieter voice" step.
    quoteInk: ink,
    quoteBorder: `2px solid ${quoteBar}`,
    quoteBorderEnd: `2px solid ${quoteBar}`,
    quotePadding: '2px 8px',
    chipBg: mix(ramp.bg0, ramp.bgBlue, CHAT_BUBBLE_DARK_CHIP_MIX),
    chipInk: CHAT_BUBBLE_DARK_CHIP_INK,
    chipIcon: CHAT_BUBBLE_DARK_CHIP_ICON,
    chipShadow: `inset 0 0 0 1px ${CHAT_BUBBLE_DARK_CHIP_RIM}`,
    chipPadding: '1px 6px',
    chipDecoration: 'none',
    // 2026-12-08 Plan C ("深潭冰川青蓝"): the answered-question card leaves the
    // green-sheet family for the approved glacier-blue set. The frame is the muted
    // moss green that only this bubble uses; the card carries the ice question, the
    // meadow answer, the amber pill and the green check dot. The rim / dashed rule
    // are the demo's translucent ice-white strokes composited over the card.
    cardBg,
    cardBorder: mix(cardBg, CHAT_BUBBLE_DARK_CARD_ICE, CHAT_BUBBLE_DARK_CARD_RIM_MIX),
    cardShadow: CHAT_BUBBLE_CARD_SHADOW.dark,
    cardAnswer: planC.answer,
    cardQuestion: planC.question,
    cardPillBg: planC.pillBg,
    cardPillInk: planC.pillInk,
    cardDashed: mix(cardBg, CHAT_BUBBLE_DARK_CARD_ICE, CHAT_BUBBLE_DARK_CARD_DASHED_MIX),
    cardCheckBg: planC.checkBg,
    cardCheckInk: planC.checkInk,
    cardOuterBg: planC.frame,
    cardOuterShadow: `inset 0 0 0 1px ${mix(planC.frame, '#FFFFFF', CHAT_BUBBLE_DARK_FRAME_RIM_MIX)}`
  }
}

/**
 * Walk the palette ink toward the guard anchor until it clears AA on the paper.
 * light·soft is the only strength that moves (its canvas already spends the
 * contrast budget); hard / medium keep `fg` verbatim.
 * @param {string} ink the scheme's native body ink
 * @param {string} fill the painted bubble surface
 * @returns {string}
 */
function guardBubbleInk (ink, fill) {
  return walkInkToFloor(ink, CHAT_BUBBLE_LIGHT_INK_GUARD, fill, 4.5)
}

/**
 * Walk `ink` toward `anchor` in 1% shares until it reaches `floor` against
 * `surface`. Used for the bubble ink guard and the answered-question card's
 * stronger answer ink (Plan A): both keep the palette hue and only deepen by as
 * much as the contrast target requires.
 * @param {string} ink
 * @param {string} anchor
 * @param {string} surface
 * @param {number} floor
 * @returns {string}
 */
function walkInkToFloor (ink, anchor, surface, floor) {
  if (contrastRatio(ink, surface) >= floor) return ink
  for (let step = 1; step <= 100; step += 1) {
    const candidate = mix(ink, anchor, step / 100)
    if (contrastRatio(candidate, surface) >= floor) return candidate
  }
  return anchor
}

/**
 * The softer voice: the ink moved 6 L* toward the fill (darker in the light
 * schemes, lighter in the dark ones — never a second colour).
 * @param {string} ink
 * @param {string} fill
 * @returns {string}
 */
function softenInk (ink, fill) {
  const from = labLightness(ink)
  const direction = labLightness(fill) > from ? 1 : -1
  for (let step = 1; step <= 100; step += 1) {
    const candidate = mix(ink, fill, step / 100)
    if ((labLightness(candidate) - from) * direction >= QUESTION_INK_STEP) return candidate
  }
  return fill
}

/** Custom properties emitted per variant for the user-message bubble. */
const FILL_VAR = '--everforest-bubble-fill'
const INK_VAR = '--everforest-bubble-ink'
const QUESTION_VAR = '--everforest-bubble-question'
const SELECTION_INK_VAR = '--everforest-bubble-selection-ink'
const LINK_INK_VAR = '--everforest-bubble-link-ink'
const HAIRLINE_VAR = '--everforest-bubble-hairline-shadow'
const QUOTE_BG_VAR = '--everforest-bubble-quote-bg'
const QUOTE_INK_VAR = '--everforest-bubble-quote-ink'
const QUOTE_BORDER_VAR = '--everforest-bubble-quote-border'
const QUOTE_BORDER_END_VAR = '--everforest-bubble-quote-border-end'
const QUOTE_PADDING_VAR = '--everforest-bubble-quote-padding'
const CHIP_BG_VAR = '--everforest-bubble-chip-bg'
const CHIP_INK_VAR = '--everforest-bubble-chip-ink'
const CHIP_ICON_VAR = '--everforest-bubble-chip-icon'
const CHIP_SHADOW_VAR = '--everforest-bubble-chip-shadow'
const CHIP_PADDING_VAR = '--everforest-bubble-chip-padding'
const CHIP_DECORATION_VAR = '--everforest-bubble-chip-decoration'
const CARD_BG_VAR = '--everforest-qa-card-bg'
const CARD_BORDER_VAR = '--everforest-qa-card-border'
const CARD_SHADOW_VAR = '--everforest-qa-card-shadow'
const CARD_ANSWER_VAR = '--everforest-qa-answer-ink'
const CARD_QUESTION_VAR = '--everforest-qa-question-ink'
const CARD_PILL_BG_VAR = '--everforest-qa-pill-bg'
const CARD_PILL_INK_VAR = '--everforest-qa-pill-ink'
const CARD_DASHED_VAR = '--everforest-qa-dashed'
const CARD_CHECK_BG_VAR = '--everforest-qa-check-bg'
const CARD_CHECK_INK_VAR = '--everforest-qa-check-ink'
const CARD_OUTER_BG_VAR = '--everforest-qa-outer-bg'
const CARD_OUTER_SHADOW_VAR = '--everforest-qa-outer-shadow'

/**
 * The answered-question card anchor: `QuestionReplyView` renders
 * `div[data-question-reply] > div(row) > div(bubbleWidth) > UserMessageBubble
 * > dl > div×N`, each `div` holding one `dt` (question) + `dd` (answer). The
 * `data-question-reply` attribute is the published shape, so the card rules use
 * the structural `dl > div` inside it rather than a build hash.
 */
export const CHAT_BUBBLE_REPLY_ANCHOR = '[data-question-reply]'

/**
 * One card in the reply bubble. The selector is structural on purpose: DSH's
 * `QuestionReplyView` renders one `dl > div` per answered question and the
 * build hash on the `dt` / `dd` classes changes per release.
 */
export const CHAT_BUBBLE_REPLY_CARD_SELECTOR = 'dl > div'

/**
 * The bubble inside the reply card (`bubbleWidth` wrapper excluded, same as the
 * paint anchor). Used to tighten the bubble padding only when it carries the
 * card list — the free-text reply (`p`, no `dl`) keeps DSH's own padding.
 */
export const CHAT_BUBBLE_REPLY_BUBBLE_SELECTOR = '[class*="_bubble"]:not([class*="_bubbleWidth"]):has(dl)'

/**
 * DSH 0.4.1-alpha.2 `UserMessageBubble` fit-mode markers: when `fit` is enabled,
 * the outer `.bubble.fitted` clears its padding/background (`overflow: clip`)
 * and moves the painted surface into the child `.lines` block.
 */
export const CHAT_BUBBLE_FITTED_SELECTOR = DSH_ANCHORS.bubbleFitted
export const CHAT_BUBBLE_LINES_SELECTOR = DSH_ANCHORS.bubbleLines

/**
 * Every bubble anchor under the color-mode body scope, as a selector list.
 * Keeping `${COLOR_MODE_ON} body ` ensures every anchor (including
 * `[data-question-reply] ::selection`, specificity (0,2,3)) outranks the global
 * `selection.js` rule (0,2,2).
 * @param {string} [suffix]
 * @returns {string[]}
 */
function scopedBubbles (suffix = '') {
  return CHAT_BUBBLE_SELECTORS.map((selector) => `${COLOR_MODE_ON} body ${selector}${suffix}`)
}

/**
 * Every bubble surface element: the outer `.bubble` for non-fitted bubbles
 * (DSH <0.4.1-alpha.2 or `fit={false}`), and the inner `> .lines` block when
 * `UserMessageBubble` renders in `fit` mode (`._fitted`), so `.fitted` keeps
 * DSH's `background: none; padding: 0` while `.lines` takes Everforest's fill
 * and hairline instead of falling back to `--dsw-specific-bubble`.
 * @returns {string[]}
 */
function scopedBubbleSurfaces () {
  return CHAT_BUBBLE_SELECTORS.flatMap((selector) => [
    `${COLOR_MODE_ON} body ${selector}:not(${CHAT_BUBBLE_FITTED_SELECTOR})`,
    `${COLOR_MODE_ON} body ${selector}${CHAT_BUBBLE_FITTED_SELECTOR} > ${CHAT_BUBBLE_LINES_SELECTOR}`,
  ])
}

/**
 * One answered-question card node, under the color-mode body scope and the
 * reply anchor. Keeping the anchor in every selector means the card rules are
 * inert on a document without the plugin attributes, exactly like the bubble
 * rules.
 * @param {string} suffix
 * @returns {string}
 */
function scopedReplyCard (suffix) {
  return `${COLOR_MODE_ON} body ${CHAT_BUBBLE_REPLY_ANCHOR} ${suffix}`
}

/**
 * The reply-bubble surface carrying the answered-question `dl`: outer `.bubble`
 * when not fitted, inner `> .lines` when fitted (avoiding double padding and
 * ensuring `--dsw-specific-bubble` does not cover `--everforest-qa-outer-bg`).
 * @returns {string[]}
 */
function scopedReplyBubbleSurfaces () {
  return [
    scopedReplyCard(`${CHAT_BUBBLE_REPLY_BUBBLE_SELECTOR}:not(${CHAT_BUBBLE_FITTED_SELECTOR})`),
    scopedReplyCard(`${CHAT_BUBBLE_REPLY_BUBBLE_SELECTOR}${CHAT_BUBBLE_FITTED_SELECTOR} > ${CHAT_BUBBLE_LINES_SELECTOR}`),
  ]
}

/**
 * The always-on bubble stylesheet: six variant variable blocks + seven shared
 * bubble rules (inherited ink/tokens, surface paint + hairline, text selection,
 * links, file-reference capsule, file icon, quote) + the answered-question card
 * rules (2026-12-07 Plan A; 2026-12-08 Plan C re-colours and re-frames the dark
 * reply card through the same rules; 2027-01-01 adapts to `fit` mode).
 * @returns {string}
 */
export function chatBubbleStyles () {
  const roles = buildVariantRoles((scheme, strength) => chatBubbleRole(scheme, strength))
  const vars = variantVarBlocks(
    roles,
    (role) => [
      [FILL_VAR, role.fill],
      [INK_VAR, role.ink],
      [QUESTION_VAR, role.question],
      [SELECTION_INK_VAR, role.selectionInk],
      [LINK_INK_VAR, role.linkInk],
      [HAIRLINE_VAR, role.hairlineShadow],
      [QUOTE_BG_VAR, role.quoteBg],
      [QUOTE_INK_VAR, role.quoteInk],
      [QUOTE_BORDER_VAR, role.quoteBorder],
      [QUOTE_BORDER_END_VAR, role.quoteBorderEnd],
      [QUOTE_PADDING_VAR, role.quotePadding],
      [CHIP_BG_VAR, role.chipBg],
      [CHIP_INK_VAR, role.chipInk],
      [CHIP_ICON_VAR, role.chipIcon],
      [CHIP_SHADOW_VAR, role.chipShadow],
      [CHIP_PADDING_VAR, role.chipPadding],
      [CHIP_DECORATION_VAR, role.chipDecoration],
      [CARD_BG_VAR, role.cardBg],
      [CARD_BORDER_VAR, role.cardBorder],
      [CARD_SHADOW_VAR, role.cardShadow],
      [CARD_ANSWER_VAR, role.cardAnswer],
      [CARD_QUESTION_VAR, role.cardQuestion],
      [CARD_PILL_BG_VAR, role.cardPillBg],
      [CARD_PILL_INK_VAR, role.cardPillInk],
      [CARD_DASHED_VAR, role.cardDashed],
      [CARD_CHECK_BG_VAR, role.cardCheckBg],
      [CARD_CHECK_INK_VAR, role.cardCheckInk],
      [CARD_OUTER_BG_VAR, role.cardOuterBg],
      [CARD_OUTER_SHADOW_VAR, role.cardOuterShadow],
    ],
    { colorMode: true }
  )
  return [
    ...vars,
    cssRule(scopedBubbles(), [
      ['color', `var(${INK_VAR})`],
      ['--dsw-alias-state-business-primary', `var(${INK_VAR})`],
      [CHAT_BUBBLE_LINK_TOKEN, `var(${LINK_INK_VAR})`],
      [CHAT_BUBBLE_QUESTION_INK_TOKEN, `var(${QUESTION_VAR})`],
    ]),
    cssRule(scopedBubbleSurfaces(), [
      ['background', `var(${FILL_VAR})`],
      ['box-shadow', `var(${HAIRLINE_VAR})`],
    ]),
    cssRule(scopedBubbles(' ::selection'), [
      ['color', `var(${SELECTION_INK_VAR})`],
    ]),
    cssRule(scopedBubbles(` ${CHAT_BUBBLE_LINK_SELECTOR}`), [
      ['color', `var(${LINK_INK_VAR})`],
      ['text-decoration', 'underline solid'],
      ['text-decoration-thickness', '1px'],
      ['text-decoration-color', 'currentColor'],
      ['text-underline-offset', '2.5px'],
    ]),
    cssRule(scopedBubbles(` ${CHAT_BUBBLE_CHIP_SELECTOR}`), [
      ['color', `var(${CHIP_INK_VAR})`],
      ['background-color', `var(${CHIP_BG_VAR})`],
      ['box-shadow', `var(${CHIP_SHADOW_VAR})`],
      ['padding', `var(${CHIP_PADDING_VAR})`],
      ['border-radius', '6px'],
      ['text-decoration', `var(${CHIP_DECORATION_VAR})`],
      ['text-decoration-thickness', '1px'],
      ['text-decoration-color', 'currentColor'],
      ['text-underline-offset', '2.5px'],
    ]),
    cssRule(scopedBubbles(` ${CHAT_BUBBLE_CHIP_SELECTOR} svg`), [
      ['color', `var(${CHIP_ICON_VAR})`],
    ]),
    cssRule(scopedBubbles(` ${CHAT_BUBBLE_QUOTE_SELECTOR}`), [
      ['color', `var(${QUOTE_INK_VAR})`],
      ['background-color', `var(${QUOTE_BG_VAR})`],
      ['border-left', `var(${QUOTE_BORDER_VAR})`],
      ['border-right', `var(${QUOTE_BORDER_END_VAR})`],
      ['padding', `var(${QUOTE_PADDING_VAR})`],
      ['border-radius', '6px'],
      ['margin', '0 1px'],
    ]),
    // The answered-question bubble itself (2026-12-07 Plan A; 2026-12-08 Plan C).
    // Every Q&A pair is a nested card, so the bubble is only the 10px frame around
    // the list (free-text replies keep DSH's own padding). Plan C gives *this*
    // bubble its own muted frame and hairline — the shared paint rule above still
    // serves every other user message, so the reply card is the only bubble that
    // leaves the accent fill in the dark schemes.
    cssRule(scopedReplyBubbleSurfaces(), [
      ['padding', '10px'],
      ['background-color', `var(${CARD_OUTER_BG_VAR})`],
      ['box-shadow', `var(${CARD_OUTER_SHADOW_VAR})`],
    ]),
    // DSH 0.4.1-alpha.2 wraps `QuestionReplyView` in `<UserMessageBubble fit>`.
    // Its fitter measures text-node edges inside `.lines` and translates `.lines`
    // right under `.fitted { overflow: clip }`, which would slice off the right
    // padding and border of the nested `dl > div` cards. Making `dl` an
    // atomic `inline-grid` fills `.lines` so the fitter reads zero trailing gap
    // without needing `!important`.
    cssRule(scopedReplyCard(`${CHAT_BUBBLE_REPLY_BUBBLE_SELECTOR}${CHAT_BUBBLE_FITTED_SELECTOR} > ${CHAT_BUBBLE_LINES_SELECTOR} > dl`), [
      ['display', 'inline-grid'],
      ['grid-template-columns', 'minmax(0, 1fr)'],
      ['width', '100%'],
      ['vertical-align', 'top'],
    ]),
    cssRule(scopedReplyCard(CHAT_BUBBLE_REPLY_CARD_SELECTOR), [
      ['background-color', `var(${CARD_BG_VAR})`],
      ['border', `1px solid var(${CARD_BORDER_VAR})`],
      ['border-radius', '10px'],
      ['padding', '12px 14px'],
      ['box-shadow', `var(${CARD_SHADOW_VAR})`],
      // Keep DSH's own hierarchy: `dt` = `label-secondary`, and inside a card
      // that token is the readable question ink (light 5.40 / 5.18 / 4.66 on the
      // cream card; dark Plan C 6.13 / 6.92 / 7.82 on the glacier card).
      [CHAT_BUBBLE_QUESTION_INK_TOKEN, `var(${CARD_QUESTION_VAR})`],
    ]),
    cssRule(scopedReplyCard(`${CHAT_BUBBLE_REPLY_CARD_SELECTOR} + div`), [
      ['margin-top', '8px'],
    ]),
    cssRule(scopedReplyCard(`${CHAT_BUBBLE_REPLY_CARD_SELECTOR} > dt > span:not(:last-child)`), [
      ['display', 'inline-flex'],
      ['align-items', 'center'],
      ['justify-self', 'start'],
      ['gap', '5px'],
      ['max-width', '100%'],
      ['margin-bottom', '3px'],
      ['padding', '2px 8px'],
      ['border-radius', '999px'],
      ['corner-shape', 'round'],
      ['background-color', `var(${CARD_PILL_BG_VAR})`],
      ['color', `var(${CARD_PILL_INK_VAR})`],
      ['font-size', '11.5px'],
      ['font-weight', '600'],
      ['line-height', '1.4'],
      ['letter-spacing', '0.01em'],
    ]),
    cssRule(scopedReplyCard(`${CHAT_BUBBLE_REPLY_CARD_SELECTOR} > dt > span:not(:last-child)::before`), [
      ['content', '""'],
      ['width', '4px'],
      ['height', '4px'],
      ['border-radius', '999px'],
      ['corner-shape', 'round'],
      ['background-color', 'currentColor'],
      ['flex', 'none'],
    ]),
    cssRule(scopedReplyCard(`${CHAT_BUBBLE_REPLY_CARD_SELECTOR} > dt > span:last-child`), [
      // 2026-12-07 second round: the question returns to DSH's 14px body size
      // (the user's pick "回到 14px"); the muted ink + 600-weight answer carry
      // the hierarchy.
      ['font-size', '14px'],
      ['line-height', '1.55'],
    ]),
    cssRule(scopedReplyCard(`${CHAT_BUBBLE_REPLY_CARD_SELECTOR} > dd`), [
      ['display', 'flex'],
      ['align-items', 'flex-start'],
      ['gap', '7px'],
      ['margin', '9px 0 0'],
      ['padding-top', '8px'],
      ['border-top', `1px dashed var(${CARD_DASHED_VAR})`],
      ['font-size', '14px'],
      ['line-height', '1.5'],
      ['font-weight', '600'],
      ['color', `var(${CARD_ANSWER_VAR})`],
    ]),
    cssRule(scopedReplyCard(`${CHAT_BUBBLE_REPLY_CARD_SELECTOR} > dd::before`), [
      ['content', "'\\2713'"],
      ['flex', 'none'],
      ['display', 'inline-grid'],
      ['place-items', 'center'],
      ['width', '17px'],
      ['height', '17px'],
      ['margin-top', '2px'],
      ['border-radius', '999px'],
      ['corner-shape', 'round'],
      ['background-color', `var(${CARD_CHECK_BG_VAR})`],
      ['color', `var(${CARD_CHECK_INK_VAR})`],
      ['font-size', '10px'],
      ['font-weight', '700'],
      ['line-height', '1'],
    ]),
  ].join('\n\n')
}
