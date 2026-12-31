#!/usr/bin/env node
/**
 * Verify the Everforest token overlay against WCAG 2.x contrast requirements and
 * write the human-readable report (docs/reference/contrast.md).
 *
 * Usage: node scripts/check-contrast.mjs [--check]
 *
 * Hard gates (failure -> exit 1, docs/design.md §4 + the 2026-10-18 colour audit):
 *   1. --dsw-alias-label-primary on bg-base / bg-layer-1 / bg-layer-2 >= 4.5:1,
 *      for all six variants (light/dark x hard/medium/soft).
 *   2. --shiki-foreground on --shiki-background >= 4.5:1 for all six variants.
 *   3. every covered colour value is a legal CSS colour; label-primary != bg-base.
 *   4. brand foreground (label-primary-foreground = bg0) on brand-primary
 *      (`statusline1`, the interaction accent) >= 4.5:1 (the light schemes take the
 *      accent layer's deep pine since the 2026-11-15 review; the brand pair stays
 *      on the upstream cream pairing). Upstream Everforest
 *      cannot reach 4.5 and its own reference tab pairs cream ink with the same
 *      light green; since the 2026-11-08 third accent pass the fill is used
 *      verbatim, so the light schemes sit at 2.00-2.32:1 by construction
 *      (docs/reference/palette.md §5 deviation 9).
 *   5. the actual DSH pairings of --dsw-alias-label-primary-inverted (it is used as
 *      a CONTRAST ink, not as ink on a dark surface): against label-primary
 *      (sidebar build badge + brand wordmark) and button-contrast-fill
 *      (attachment remove button) >= 4.5:1.
 *   6. the sidebar surface stays perceptibly distinct from bg-base: DSH paints the
 *      sidebar column / Windows titlebar / content-card frame with
 *      --dsw-specific-sidebar-fill while the content card is bg-base, so equal
 *      values erase the boundary (2026-10-18 visual report). Boundary contrast
 *      must stay >= 1.02:1 for all six variants, and label-primary on the sidebar
 *      >= 4.5:1 (it is a text-bearing surface, checked in §3).
 *   7. the chat user-message bubble (--dsw-specific-bubble) stays perceptibly
 *      distinct from bg-base: it is painted on the chat canvas and carries
 *      label-primary ink as the token fallback, so it needs both the 4.5:1 text
 *      gate (§3) and a boundary step >= 1.10:1 (2026-10-19 visual report: light
 *      bubbles blended into the background). Since 2026-12-02 the painted
 *      surface (the always-on sheet in src/chat-bubble.js) is gated too: the
 *      light paper must clear 1.10:1 against the canvas and every painted
 *      ink/fill pair >= 4.5:1 (the old cream-on-accent pair could not; the
 *      paper + slate pair does).
 *   8. the FileDiff added/deleted stripes (--dsw-alias-file-diff-*-bg) carry
 *      label-primary code text, so they are text-bearing surfaces too: >= 4.5:1
 *      for all six variants (2026-10-21 visual report: the dark·soft stripe was a
 *      light green band under near-white ink, and the gutter numbers sat at 2.1:1).
 *
 * Color mode ("中彩", src/color-mode.js) adds gates 9-16 for the six variants.
 * Enchanted-style rich-text roles: headings h1-h6, emphasis (strong+em),
 * inline-code text, internal file links, del/completed-task text, subtle
 * blockquote and table-row fills.
 *   9. colour-mode large headings h1-h4 on bg-base >= 3.0:1;
 *  10. colour-mode marker/quote/hr/check on bg-base >= 3.0:1 (the checked task
 *      box is a solid fill plus the scheme canvas mark: cream on the light green,
 *      the deep slate on the dark one, 5.62-6.88:1 there, design §51);
 *  11. label-primary on the table-header band >= 4.5:1;
 *  12. label-primary on the table zebra stripe, the hovered row and the
 *      blockquote fill >= 4.5:1;
 *  13. label-primary on the session row warn/done/ongoing/error fills (and
 *      their :hover variants) >= 4.5:1, except light·soft's pairs, which carry
 *      their own documented floors (4.2 for "finished", 4.1 for the others);
 *  14. colour-mode status dots on both bg-base and the sidebar fill >= 3.0:1;
 *  15. every colour-mode role value is a legal #RRGGBB colour;
 *  16. colour-mode accent text (h5/h6, emphasis, internal links, inline code)
 *      on every markdown surface it can sit on >= 3.0:1. 3:1 and not 4.5:1 is
 *      deliberate: light Everforest accents cannot reach 4.5:1 without becoming
 *      the ink colour (Enchanted itself paints them near 2.6:1); primary body
 *      text keeps 4.5:1 on all of those surfaces.
 *
 * The always-on workspace active-session surface (src/active-session.js) adds
 * gate 17 for the six variants:
 *  17. the active-row surface is the palette interaction accent `statusline1`
 *      with the scheme canvas `bg0` as ink (both legal #RRGGBB, no tint /
 *      opacity). Dark >= 4.5:1 (5.62-6.88:1, WCAG AA); light keeps the
 *      documented 1.95 floor (2.00-2.32:1 — the palette's own ceiling for cream
 *      ink on `statusline1`, the pairing the upstream reference tab uses).
 *
 * The always-on workspace folder-name surface (src/workspace-labels.js) adds
 * gate 18, split because the resting row and its hover overlay carry different
 * documented guarantees:
 *  18. the current Session's workspace and its parent workspaces use the palette
 *      **text green `green`** verbatim (legal #RRGGBB; upstream keeps `green` as
 *      the foreground text colour and `statusline1` as the lighter background
 *      green, so in the light schemes this is `#8DA101`, not `#93B259`). Since
 *      2026-12-30 only that current path is green and bold (700), marked by
 *      `data-everforest-workspace-current`; ordinary workspace names stay DSH
 *      `label-primary` at 500. The folder glyph is decorative and shares the
 *      same green, so this gate keeps measuring the text only.
 *      a. resting row: dark >= 4.5:1 (measured 5.00-6.17:1, a real WCAG AA
 *         pair; a resting regression below 4.5 is not the documented hover
 *         trade-off) and light >= 2.3:1 (measured 2.35-2.68:1);
 *      b. hovered row (A7's 50% `bg4` wash composited on the sidebar): dark
 *         >= 4.0:1 (measured 4.01-4.98:1, documented trade-off) and light
 *         >= 2.1:1 (measured 2.13-2.47:1, light·soft is the weakest).
 *
 * The always-on chrome accent surface (src/ui-accents.js) adds gate 19:
 *  19. a selected dropdown option (menu item / radio option, label + check) is
 *      a solid `statusline1` fill with the scheme canvas `bg0` as ink: dark
 *      >= 4.5:1 (5.62-6.88:1), light keeps its documented 1.95 floor
 *      (2.00-2.32:1). The fill also has to stay
 *      >= 0.02 L* away from
 *      the menu card it is painted on. The option's nested cells restate their
 *      own colour tokens (leading icon `--dsw-alias-menu-icon`, label / second
 *      line / shortcuts under the `label-*` family), so the same ink is
 *      re-pointed onto those tokens for the selected option's subtree; the
 *      measured pairs do not change, only the parts that were left neutral on
 *      the band. The conversation title (`crumbCurrent`) used to be gated here
 *      as the text green; 2026-11-09 the user asked for it back to DSH's
 *      `label-primary` ("标题不需要绿色显示了"), so that surface no longer
 *      exists and its checks are gone.
 *
 * The always-on plugin-update dialog surface (src/plugin-update.js) adds gate 20:
 *  20. finished update steps read in the interaction accent `statusline1`
 *      (gated); failed ones read in the semantic `fg.red`, which is reported
 *      only (same policy as the other semantic state colours: measured
 *      2.66-3.82:1, no floor — the hue, not the contrast, carries "failed").
 *      The done badge and the outcome glyph are filled solid with that green
 *      and the scheme canvas `bg0` as ink. Dark: step text >= 4.0:1 on the steps
 *      panel (4.22-5.24:1) and the badge ink >= 4.5:1 (5.62-6.88:1). Light: the
 *      badge ink keeps the documented 1.95 floor (2.00-2.32:1, the palette's
 *      cream ceiling on that green); the step text keeps the measured 1.9 floor
 *      (1.95-2.26:1 — that `#93B259` green on the cream steps panel is the
 *      user's own pick, design §24).
 *
 * The chat bubble's text-selection ink (src/chat-bubble.js, design §30) adds
 * gate 21:
 *  21. the highlight colour stays the one global `::selection` `bg_visual` on
 *      every surface (2026-11-13 user request: "保持勾选颜色各处都统一"), but a
 *      bubble-scoped rule repaints the selected text: option C's ink, light
 *      #2F3B33 (7.09-8.33:1 on the light bands) and dark #FFFBEF
 *      (8.91-10.49:1 on the shared dark plum). The inherited inks are short of
 *      AA (light `fg` on the band 3.98:1 since the 2026-12-02 paper rework; the
 *      old light bubble was 1.36-1.38 and the dark canvas ink 1.22-1.27). The
 *      band still has to be visible through the bubble (light >= 1.10:1 — 1.17-
 *      1.21 on the light paper, the accepted price of one highlight colour
 *      everywhere; dark >= 4.5:1, 4.61-5.42).
 *
 * The composer send / stop glyph (src/tokens.js, design §12) adds gate 22:
 *  22. `--dsw-alias-label-on-color` is DSH's literal white ink on saturated fills
 *      ("white ink on saturated fills such as the send button", ui-theme README),
 *      paired with the composer fill (`--dsw-alias-button-info-fill`) and its
 *      hover (`-hover`). DSH's own pairing is white on a saturated accent
 *      (2.00-2.40:1) — low on purpose, the hue not the luminance carries the
 *      button. The gate pins a documented 1.9 floor and the literal `#FFFFFF`;
 *      it exists because the inherited declaration resolved through the
 *      luminance-anchored static ramp to the scheme ink, turning the glyph tan
 *      (`fg` #D3C6AA on `#A7C080` = 1.18:1, nearly invisible; 2026-11-13 user
 *      report 「发送和终止的按钮里面的图标变色了」).
 *
 * The answered reply card's question ink (src/chat-bubble.js, design §46) adds
 * gate 23:
 *  23. the card is one surface: the question line keeps the bubble ink's hue and
 *      steps back 6 L* toward the fill, so `dt` reads as the quieter voice and
 *      `dd` stays at the answer ink — DSH's own `QuestionReplyView` hierarchy.
 *      Floors: the step has to be visible (>= 4 L*) and still the same voice
 *      (< 7 L*), the question has to be softer than the answer, and it stays
 *      legible: light >= 3.5:1 (3.58-3.71 on the 2026-12-02 paper; the old
 *      accent fill could only give 1.70-1.99) and dark >= 4.4:1 (AA, 4.52-5.59).
 *
 * The running-session title glare (src/running-title.js, design §42) adds gate 24:
 *  24. a live Session's sidebar title keeps the palette text green (the folder
 *      name green, so the resting floors are the same 2.3 / 4.5 pair as G18) and
 *      the glare band always travels AWAY from the canvas: it deepens the green
 *      in the light schemes (#8DA101 -> #667401, 2.35-2.68 -> 4.17-4.76:1) and
 *      lifts it in the dark ones (#A7C080 -> #D3E0C0, 5.00-6.17 -> 7.24-8.94:1).
 *      Round one swept a pale wash in the light schemes instead (1.29-1.46:1)
 *      and the user rejected it ("白光会让文字看不清楚"), so the gate also pins
 *      the direction: the band has to sit further from the sidebar in L* than the
 *      resting green, and on the hover overlay it may never drop below the
 *      resting title's contrast.
 *
 * The running-session spinner ink (src/running-spinner.js, design §43) adds gate 25:
 *  25. the leading `[data-state="ongoing"]` ring of those same rows takes the
 *      palette text green instead of DSH's `label-tertiary` grey, so the swap may
 *      never cost legibility: the ring keeps the same measured floors as the rest
 *      of the row (light 2.3 / dark 4.5) AND stays at least as strong as the
 *      neutral it replaced, on the resting sidebar and on the hover overlay
 *      (tolerance 0.02 for the palette's rounding).
 *
 * The chat bubble's links / file references (src/chat-bubble.js, design §50/§56) add
 * gate 26:
 *  26. DSH paints every link affordance with `--dsw-alias-link` (the scheme's
 *      `fg.blue`), including the user-text file reference chip — its button
 *      carries the markdown module's `_fileMention` class, whose colour rule wins
 *      over the chip's own business token. That blue is a canvas pair: 2.5-2.8:1
 *      on the 2026-12-02 light paper and 1.09:1 on the dark accent fill. Each
 *      scheme paints the hole of its own external canvas: light keeps the cream
 *      `bg0` capsule (`CHAT_BUBBLE_LIGHT_CHIP_INK` `#266D94`, AA on every cream),
 *      and since the third round the dark schemes use the `bg0` → `bg_blue` 30%
 *      canvas hole with the palette blue ink (`#7FBBB3`, AA on the hole) and an
 *      aqua icon. Both keep their own defensive anchor ink (light `#266D94`,
 *      dark `#204A5A` at 4.80:1). The gate holds the capsule's AA pair, the light
 *      paper step (1.05-1.5) / dark hole step (>= 4.5, no white sticker again),
 *      and that the canvas blue still misses AA on the bubble fill (a palette
 *      edit that lifts it would make the capsule override redundant). Assistant
 *      markdown file links keep the color-mode aqua; the override is bubble-scoped
 *      only.
 *
 * The floating notice (toast, src/tokens.js, design §54) adds gate 27:
 *  27. DSH resolves the whole `toast-*` family through the inverted neutral
 *      statics: the surface is a dark slab in BOTH schemes and the action link
 *      is the DeepSeek brand blue (`var(--dsw-static-deepseek-400)`). On the
 *      cream light schemes that read as a dark-mode leftover with a foreign blue
 *      accent (2026-11-25 report 「弹出来的这个框…浅色模式下…也是深色模式的效果」
 *      /「蓝色的强调文字应该用绿色」). The light notice now uses the same elevated
 *      paper as the menus / light hover cards (`surface(p, 2)`), the dark schemes
 *      keep the deep canvas, and the action is the palette text green. The gate
 *      requires label ink >= 4.5:1 on the notice surface, the action to be the
 *      very green the success icon uses (one notice, one green), the canvas link
 *      blue to be gone, and the action floors: light >= 2.3:1 (the palette's
 *      green-on-cream ceiling, the same floor G18/G24/G25 pin) and dark >= 4.5:1.
 *
 * The quoted excerpt inside the user bubble (src/chat-bubble.js) adds gate 28:
 *  28. DSH renders a quoted message as `QuotePreview` (`[data-quote-preview]`,
 *      the ``“`` marker plus the clipped excerpt) and inks it with
 *      `--dsw-alias-state-business-primary`; the bubble paint re-points that token
 *      at the bubble ink for the session reference chips, so the quote collapsed
 *      into the body text (2026-11-25 report "现在效果变成了都是同一颜色").
 *      Since the 2026-12-02 third round both schemes use one language: a stepped
 *      same-polarity container bracketed by a bar on BOTH edges. Light recesses it
 *      (`fill` → `statusline1` 14%, 2.5px accent bars) and the excerpt sits at a
 *      documented 3.3-3.4:1 — the floor is 2.8; dark recesses it as well
 *      (`fill` → `bg_green` 18%, 2px forest-green bars) and keeps the body ink at
 *      AA (4.57-5.42). Both keep the 1.05 visibility floor and the 1.5
 *      "no second emphasis fill" ceiling, and both bars must clear 1.5:1 on their
 *      surface.
 *
 * The answered-question card (src/chat-bubble.js) adds gate 29:
 *  29. 2026-12-07 the user picked Gemini's 方案 A "内嵌纸片回执": every
 *      answered `dl > div` inside `[data-question-reply]` becomes a nested paper
 *      card on the bubble. Light cards are the cream canvas `bg0` on the
 *      pale-green paper bubble (a 1.13-1.16 step carried by the rim + shadow).
 *      2026-12-08 the user picked Gemini's 方案 C "深潭冰川青蓝" for the dark
 *      schemes: the replied-question bubble's frame drops from the accent fill to
 *      a muted moss green (2.42:1 under the card) and the card becomes a pinned
 *      glacier-blue sheet with an ice-white question tier (6.13-7.82 on the card)
 *      over a meadow-green answer tier (5.62-7.17), an amber pill and a green
 *      check dot. The card supersedes the 2026-11-15 "one surface" decision. The
 *      light schemes keep Plan A's inks: the native slate answer walked toward
 *      `#2B3339` until it clears 8:1 and the native `fg` question (AA, 14px).
 *      Plan C inverts the dark hierarchy — the question is the brightest tier and
 *      the answer the saturated one — so the dark branch does not ask "question
 *      quieter than answer"; it asks both tiers to exist instead: answer ≥ 5:1,
 *      question ≥ 4.5:1, the two inks visibly separated, the muted frame still a
 *      surface above the canvas, the pill ≥ 4.5:1 and visible on the card, the
 *      check dot at the 3:1 non-text floor, the rim / dashed rule
 *      visible-but-quiet, and the card never a second emphasis fill.
 *
 * Report-only rows (secondary/tertiary text, links, semantic state colours, diff
 * markers and gutter numbers): upstream Everforest mutes these on purpose
 * (Enchanted does the same). They are reported with their numeric values; only
 * ratios below 1.5 are treated as a broken mapping (exit 1).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { tokensFor, TOKEN_COVERAGE } from '../src/tokens.js'
import { colorModeRoles } from '../src/color-mode.js'
import { activeSessionRoles } from '../src/active-session.js'
import {
  WORKSPACE_CURRENT_WARNING_CONTRAST,
  WORKSPACE_ISLAND_WARNING_LIGHT_CONTRAST,
  workspaceTreeRoles,
} from '../src/workspace-tree.js'
import {
  workspaceLabelRoles,
  WORKSPACE_LABEL_DARK_HOVER_CONTRAST,
  WORKSPACE_LABEL_DARK_RESTING_CONTRAST,
  WORKSPACE_LABEL_LIGHT_HOVER_CONTRAST,
  WORKSPACE_LABEL_LIGHT_RESTING_CONTRAST
} from '../src/workspace-labels.js'
import {
  RUNNING_TITLE_DARK_BAND_CONTRAST,
  RUNNING_TITLE_DARK_RESTING_CONTRAST,
  RUNNING_TITLE_LIGHT_BAND_CONTRAST,
  RUNNING_TITLE_LIGHT_RESTING_CONTRAST,
  runningTitleRoles
} from '../src/running-title.js'
import {
  RUNNING_SPINNER_DARK_CONTRAST,
  RUNNING_SPINNER_LIGHT_CONTRAST,
  RUNNING_SPINNER_NEUTRAL_TOLERANCE,
  runningSpinnerRoles
} from '../src/running-spinner.js'
import {
  UI_ACCENT_DARK_INK_CONTRAST,
  UI_ACCENT_LIGHT_INK_CONTRAST,
  uiAccentRoles
} from '../src/ui-accents.js'
import {
  PLUGIN_UPDATE_BADGE_DARK_CONTRAST,
  PLUGIN_UPDATE_BADGE_LIGHT_CONTRAST,
  PLUGIN_UPDATE_TEXT_DARK_CONTRAST,
  PLUGIN_UPDATE_TEXT_LIGHT_CONTRAST,
  pluginUpdateRoles
} from '../src/plugin-update.js'
import {
  CHAT_BUBBLE_CARD_SHADOW,
  CHAT_BUBBLE_DARK_CARD_ANSWER_FLOOR,
  CHAT_BUBBLE_DARK_CARD_DASHED_MIX,
  CHAT_BUBBLE_DARK_CARD_ICE,
  CHAT_BUBBLE_DARK_CARD_QUESTION_FLOOR,
  CHAT_BUBBLE_DARK_CARD_RIM_MIX,
  CHAT_BUBBLE_DARK_CHIP_ICON,
  CHAT_BUBBLE_DARK_CHIP_INK,
  CHAT_BUBBLE_DARK_CHIP_RIM,
  CHAT_BUBBLE_DARK_FRAME_RIM_MIX,
  CHAT_BUBBLE_DARK_PLAN_C,
  CHAT_BUBBLE_DARK_QUOTE_BAR_MIX,
  CHAT_BUBBLE_LIGHT_ANSWER_INK_FLOOR,
  CHAT_BUBBLE_LIGHT_CARD_PILL_INK_FLOOR,
  CHAT_BUBBLE_LIGHT_CHIP_INK,
  CHAT_BUBBLE_LIGHT_CHIP_RIM,
  CHAT_BUBBLE_LINK_INK,
  CHAT_BUBBLE_SELECTION_INK,
  chatBubbleQuestionInk,
  chatBubbleRole
} from '../src/chat-bubble.js'
import { FOREGROUNDS, RAMPS } from '../src/palette.js'
import { contrastRatio, hexToRgb, isHex, labLightness, mix, rgbToHex } from '../src/color.js'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(SCRIPT_DIR, '..')
const REPORT_PATH = join(REPO_ROOT, 'docs', 'reference', 'contrast.md')

const PRIMARY_THRESHOLD = 4.5
const BRAND_FOREGROUND_THRESHOLD = 1.95
/**
 * Documented floor of the composer on-color glyph on its fill / hover. DSH's own
 * pairing is white on the saturated accent (2.00-2.40:1 resting); the floor only
 * has to catch a glyph that stops being white — the inherited tan ink the static
 * ramp produced sat at 1.18:1.
 */
const ON_COLOR_INK_THRESHOLD = 1.9
const REPORT_FLOOR = 1.5
/** Color mode: coloured headings / decorations against bg-base. */
const COLOR_MODE_DECORATION_MIN = 3.0
/** Color mode: label-primary text on tinted bands, stripes and session rows. */
const COLOR_MODE_SURFACE_MIN = 4.5
/** Color mode: status dots, measured on bg-base and on the sidebar fill. */
const COLOR_MODE_DOT_MIN = 3.0
/** Minimum contrast between the sidebar surface and bg-base (column boundary). */
const SIDEBAR_BOUNDARY_MIN = 1.02
/** Minimum contrast between the chat bubble and bg-base (card boundary). */
const BUBBLE_BOUNDARY_MIN = 1.10
/**
 * The bubble boundary follows the same rule except light·soft: its canvas is
 * already 4.66:1 from the ink, so the raised direction trades luminance step for
 * a pale-sage hue instead of the previous near-white (2026-10-21 user report:
 * "聊天气泡框变成白色的了"). The hue difference carries the separation at 1.05.
 */
const BUBBLE_BOUNDARY_MIN_BY_VARIANT = { 'light-soft': 1.05 }
const VARIANTS = ['light-hard', 'light-medium', 'light-soft', 'dark-hard', 'dark-medium', 'dark-soft']

/** Core inventory tokens = covered minus the six auxiliary (gradient/material) ones. */
const AUXILIARY = new Set([
  '--dsw-menu-surface-fill',
  '--dsw-linear-gradient-think',
  '--dsw-linear-think-select',
  '--dsw-gradient-onboarding-violet-stops',
  '--dsw-gradient-onboarding-blue-stops',
  '--dsw-gradient-onboarding-cyan-stops'
])
/** Auxiliary tokens whose value is a gradient list rather than a single colour. */
const GRADIENT_AUXILIARY = new Set([
  '--dsw-linear-gradient-think',
  '--dsw-linear-think-select',
  '--dsw-gradient-onboarding-violet-stops',
  '--dsw-gradient-onboarding-blue-stops',
  '--dsw-gradient-onboarding-cyan-stops'
])
const CORE_TOKENS = TOKEN_COVERAGE.covered.filter((name) => !AUXILIARY.has(name))

/** Surfaces that carry `--dsw-alias-label-primary` text in the DSH UI. */
const TEXT_SURFACES = [
  // Entire sidebar column (nav rows, session titles, section headers).
  '--dsw-specific-sidebar-fill',
  '--dsw-alias-bg-layer-1',
  '--dsw-alias-bg-layer-2',
  '--dsw-alias-bg-layer-3',
  '--dsw-alias-bg-overlay',
  '--dsw-alias-bg-document-preview',
  '--dsw-alias-bg-module-platform',
  // Selected appearance cube (ui-theme AppearanceRow, 0.3.0-rc.1): the cube's
  // own label rides this fill, so it is a text surface like the unselected
  // `bg-module-platform` it replaces.
  '--dsw-alias-appearance-selected-fill',
  '--dsw-alias-bg-multi-select',
  '--dsw-alias-settings-card-fill',
  '--dsw-alias-markdown-code-block',
  '--dsw-alias-markdown-code-block-banner',
  '--dsw-alias-markdown-code-segment-selected',
  '--dsw-alias-markdown-code-segment-unselected',
  '--dsw-alias-markdown-inline-code',
  '--dsw-alias-markdown-citation',
  '--dsw-alias-markdown-placeholder',
  '--dsw-alias-markdown-tag',
  '--dsw-alias-button-elevated-fill',
  '--dsw-alias-button-floating-fill',
  '--dsw-alias-button-ghost-active-fill',
  '--dsw-alias-interactive-bg-hover-solid',
  '--dsw-alias-turn-trigger-bg',
  '--dsw-alias-menu-group-header-fill',
  '--dsw-menu-surface-fill',
  '--dsw-specific-menu',
  '--dsw-specific-bubble',
  '--dsw-specific-bubble-highlight',
  '--dsw-specific-input-major',
  '--dsw-specific-login-input',
  '--dsw-specific-selector',
  '--dsw-specific-tip',
  '--dsw-specific-sidebar-nav-item-active',
  '--dsw-alias-onboarding-card-fill',
  '--dsw-alias-onboarding-secondary-fill'
]

/**
 * FileDiff added / deleted stripes carry `label-primary` code text. They are
 * hard-gated like a text surface, except light·soft: its code canvas already
 * sits exactly on the 4.5:1 label gate, so a 4.5:1 stripe would be
 * indistinguishable from the canvas; the stripe is allowed 4.1:1 there to stay
 * visible (2026-10-21 user-approved trade-off, see §6.3).
 */
const DIFF_STRIPES = [
  '--dsw-alias-file-diff-added-bg',
  '--dsw-alias-file-diff-deleted-bg'
]
const DIFF_STRIPE_MIN = { 'light-soft': 4.1 }

/** Report-only measurements: [label, token, background token]. */
const REPORT_PAIRS = [
  ['label-secondary', '--dsw-alias-label-secondary', '--dsw-alias-bg-base'],
  ['label-secondary / layer-1', '--dsw-alias-label-secondary', '--dsw-alias-bg-layer-1'],
  ['label-secondary / layer-2', '--dsw-alias-label-secondary', '--dsw-alias-bg-layer-2'],
  ['label-secondary / layer-3', '--dsw-alias-label-secondary', '--dsw-alias-bg-layer-3'],
  ['label-tertiary', '--dsw-alias-label-tertiary', '--dsw-alias-bg-base'],
  ['link', '--dsw-alias-link', '--dsw-alias-bg-base'],
  ['state-success', '--dsw-alias-state-success-primary', '--dsw-alias-bg-base'],
  ['state-warn', '--dsw-alias-state-warn-primary', '--dsw-alias-bg-base'],
  ['state-error', '--dsw-alias-state-error-primary', '--dsw-alias-bg-base'],
  ['state-business', '--dsw-alias-state-business-primary', '--dsw-alias-bg-base'],
  ['state-warn-label', '--dsw-alias-state-warn-label', '--dsw-alias-bg-base'],
  ['diff-added-marker', '--dsw-alias-file-diff-added-marker', '--dsw-alias-file-diff-added-bg'],
  ['diff-deleted-marker', '--dsw-alias-file-diff-deleted-marker', '--dsw-alias-file-diff-deleted-bg'],
  ['diff-added-number', '--dsw-alias-file-diff-added-marker', '--dsw-alias-file-diff-added-gutter'],
  ['diff-deleted-number', '--dsw-alias-file-diff-deleted-marker', '--dsw-alias-file-diff-deleted-gutter'],
  ['toast-label', '--dsw-alias-toast-label', '--dsw-alias-toast-bg'],
  ['toast-action (green)', '--dsw-alias-toast-action', '--dsw-alias-toast-bg'],
  ['primary-foreground (brand)', '--dsw-alias-label-primary-foreground', '--dsw-alias-brand-primary']
]

/**
 * Real DSH pairings of `--dsw-alias-label-primary-inverted`, taken from the
 * installed 0.2.1-rc.2 / rc.3 client CSS. This token is a contrast ink (it must invert
 * against the scheme ink), so it is hard-gated against its real partners instead
 * of being paired with the dark toast/tooltip surfaces.
 * [label, foreground token, background token, threshold]
 */
const INVERTED_PAIRS = [
  [
    'attachment remove button: label-primary-inverted on button-contrast-fill',
    '--dsw-alias-label-primary-inverted',
    '--dsw-alias-button-contrast-fill',
    4.5
  ],
  [
    'sidebar build badge + brand wordmark: label-primary-inverted on label-primary ink',
    '--dsw-alias-label-primary-inverted',
    '--dsw-alias-label-primary',
    4.5
  ]
]

/**
 * Native DSH light-theme reference values from the ui-theme sheets (used only to
 * show that the upstream semantic colours are equally low-contrast on white).
 * [label, foreground, background]
 */
const NATIVE_REFERENCES = [
  ['label-secondary (native)', '#61666b', '#ffffff'],
  ['label-tertiary (native)', '#81858c', '#ffffff'],
  ['link / state-business (native)', '#4176e6', '#ffffff'],
  ['state-success (native)', '#22c55e', '#ffffff'],
  ['state-warn (native)', '#f59e0b', '#ffffff'],
  ['state-error (native)', '#ec1313', '#ffffff'],
  ['diff added marker (native)', '#01a241', '#e6f4e7'],
  ['diff deleted marker (native)', '#ba2723', '#fce6e2']
]

/**
 * Contrast of `foreground` on `background`, flattening translucent colours over
 * `underlay` first (CSS alpha compositing; everything the DSH UI puts behind
 * these tokens ultimately sits on bg-base).
 */
function contrastOn (foreground, background, underlay) {
  const backgroundRgba = hexToRgb(background)
  const flatBackground = backgroundRgba.a < 1 ? mix(underlay, background, backgroundRgba.a) : background
  const foregroundRgba = hexToRgb(foreground)
  const flatForeground = foregroundRgba.a < 1 ? mix(flatBackground, foreground, foregroundRgba.a) : foreground
  return contrastRatio(flatForeground, flatBackground)
}

/** Build the six variant overlays + scheme getter. */
function variantStates () {
  return VARIANTS.map((variant) => {
    const [scheme, strength] = variant.split('-')
    const state = { light: 'hard', dark: 'soft', [scheme]: strength }
    const overlay = tokensFor(state)
    return {
      variant,
      scheme,
      strength,
      get: (name) => {
        const pair = overlay[name]
        if (!pair) throw new Error(`missing token ${name}`)
        return pair[scheme]
      }
    }
  })
}

const LEGAL_HEX = /^#[0-9a-f]{3,8}$/i
const LEGAL_RGB = /^rgba?\(\s*\d/i
const LEGAL_COLOR_MIX = /^color-mix\(in srgb, #[0-9a-f]{3,8} \d+(\.\d+)?%, transparent\)$/i

function isLegalColor (value) {
  return LEGAL_HEX.test(value) || LEGAL_RGB.test(value) || LEGAL_COLOR_MIX.test(value)
}

function isGradient (value) {
  return /^linear-gradient\(/i.test(value) || /^#[0-9a-f]{3,8} \d+(\.\d+)?%(, #[0-9a-f]{3,8}( \d+(\.\d+)?%)?)+$/i.test(value)
}

const failures = []
const reportIssues = []
const states = variantStates()
const failuresByKey = new Map()

function recordFailure (key, message) {
  if (!failuresByKey.has(key)) {
    failuresByKey.set(key, message)
    failures.push(message)
  }
}

/* ---- Gate 3: value validity (all core tokens, both schemes) --------------- */
for (const variant of states) {
  for (const name of CORE_TOKENS) {
    const value = variant.get(name)
    if (!isLegalColor(value)) recordFailure(`color:${name}:${variant.scheme}`, `token ${name} (${variant.scheme}) is not a legal CSS colour: ${value}`)
  }
}
// Auxiliary tokens must still produce legal colours / gradient-shaped values.
for (const variant of states) {
  for (const name of AUXILIARY) {
    const value = variant.get(name)
    const ok = GRADIENT_AUXILIARY.has(name)
      ? (name.startsWith('--dsw-linear') ? /^linear-gradient\(/i.test(value) : isGradient(value))
      : isLegalColor(value)
    if (!ok) recordFailure(`aux:${name}:${variant.scheme}`, `auxiliary token ${name} (${variant.scheme}) has an unexpected value: ${value}`)
  }
}

/* ---- Gate 1 / 2 / 3b / 4 per variant ------------------------------------- */
const gateRows = []
for (const variant of states) {
  const primary = variant.get('--dsw-alias-label-primary')
  const base = variant.get('--dsw-alias-bg-base')
  const layer1 = variant.get('--dsw-alias-bg-layer-1')
  const layer2 = variant.get('--dsw-alias-bg-layer-2')
  const shikiFg = variant.get('--shiki-foreground')
  const shikiBg = variant.get('--shiki-background')
  const brandBg = variant.get('--dsw-alias-brand-primary')
  const brandFg = variant.get('--dsw-alias-label-primary-foreground')
  const sidebar = variant.get('--dsw-specific-sidebar-fill')
  const bubble = variant.get('--dsw-specific-bubble')
  const baseRatio = contrastRatio(primary, base)
  const layer1Ratio = contrastRatio(primary, layer1)
  const layer2Ratio = contrastRatio(primary, layer2)
  const shikiRatio = contrastRatio(shikiFg, shikiBg)
  const brandRatio = contrastRatio(brandFg, brandBg)
  const sidebarBoundaryRatio = contrastRatio(sidebar, base)
  const bubbleBoundaryRatio = contrastRatio(bubble, base)
  const bubbleMinimum = BUBBLE_BOUNDARY_MIN_BY_VARIANT[variant.variant] ?? BUBBLE_BOUNDARY_MIN
  const row = {
    variant: variant.variant,
    scheme: variant.scheme,
    primary: baseRatio,
    layer1: layer1Ratio,
    layer2: layer2Ratio,
    shiki: shikiRatio,
    brand: brandRatio,
    sidebar,
    bubble,
    base,
    sidebarBoundary: sidebarBoundaryRatio,
    bubbleBoundary: bubbleBoundaryRatio,
    bubbleMin: bubbleMinimum,
    labelDiffers: primary !== base
  }
  gateRows.push(row)
  if (baseRatio < PRIMARY_THRESHOLD) recordFailure(`g1:${variant.variant}:base`, `${variant.variant}: label-primary on bg-base = ${baseRatio.toFixed(2)} < ${PRIMARY_THRESHOLD}`)
  if (layer1Ratio < PRIMARY_THRESHOLD) recordFailure(`g1:${variant.variant}:l1`, `${variant.variant}: label-primary on bg-layer-1 = ${layer1Ratio.toFixed(2)} < ${PRIMARY_THRESHOLD}`)
  if (layer2Ratio < PRIMARY_THRESHOLD) recordFailure(`g1:${variant.variant}:l2`, `${variant.variant}: label-primary on bg-layer-2 = ${layer2Ratio.toFixed(2)} < ${PRIMARY_THRESHOLD}`)
  if (shikiRatio < PRIMARY_THRESHOLD) recordFailure(`g2:${variant.variant}`, `${variant.variant}: shiki foreground on background = ${shikiRatio.toFixed(2)} < ${PRIMARY_THRESHOLD}`)
  if (brandRatio < BRAND_FOREGROUND_THRESHOLD) recordFailure(`g4:${variant.variant}`, `${variant.variant}: brand foreground on brand-primary = ${brandRatio.toFixed(2)} < ${BRAND_FOREGROUND_THRESHOLD}`)
  if (sidebarBoundaryRatio < SIDEBAR_BOUNDARY_MIN) recordFailure(`g6:${variant.variant}`, `${variant.variant}: sidebar-fill vs bg-base boundary = ${sidebarBoundaryRatio.toFixed(2)} < ${SIDEBAR_BOUNDARY_MIN} (the column edge disappears)`)
  if (bubbleBoundaryRatio < bubbleMinimum) recordFailure(`g7:${variant.variant}`, `${variant.variant}: chat bubble vs bg-base boundary = ${bubbleBoundaryRatio.toFixed(2)} < ${bubbleMinimum} (the bubble blends into the canvas)`)
  if (!row.labelDiffers) recordFailure(`g3:${variant.variant}`, `${variant.variant}: label-primary equals bg-base (${primary})`)
}

/* ---- Gate 7b: the painted bubble surface (src/chat-bubble.js) ------------ */
/**
 * The token above is only the fallback: the always-on sheet paints the bubble
 * with a derived role, so the surface the user actually reads has to clear the
 * same two promises. The 2026-12-02 light paper is the first light paint that
 * can hold AA on its own ink (the old cream-on-`statusline1` pair was 2.0-2.3:1
 * by construction and lived on the documented accent trade-off); gating it keeps
 * a future palette edit from quietly returning to an unreadable pair.
 */
const bubblePaintedRows = []
for (const variant of states) {
  const role = chatBubbleRole(variant.scheme, variant.strength)
  const base = variant.get('--dsw-alias-bg-base')
  const boundary = contrastRatio(role.fill, base)
  const text = contrastRatio(role.ink, role.fill)
  bubblePaintedRows.push({
    variant: variant.variant,
    scheme: variant.scheme,
    fill: role.fill,
    ink: role.ink,
    base,
    boundary,
    text,
    minimum: BUBBLE_BOUNDARY_MIN
  })
  if (!isHex(role.fill) || role.fill.length !== 7 || !isHex(role.ink) || role.ink.length !== 7) {
    recordFailure(`g7p:${variant.variant}:legal`, `${variant.variant}: painted bubble fill / ink are not #RRGGBB: ${role.fill} / ${role.ink}`)
    continue
  }
  if (boundary < BUBBLE_BOUNDARY_MIN) {
    recordFailure(`g7p:${variant.variant}:boundary`, `${variant.variant}: painted bubble vs bg-base boundary = ${boundary.toFixed(2)} < ${BUBBLE_BOUNDARY_MIN} (the painted bubble blends into the canvas)`)
  }
  if (text < PRIMARY_THRESHOLD) {
    recordFailure(`g7p:${variant.variant}:text`, `${variant.variant}: painted bubble ink on the fill = ${text.toFixed(2)} < ${PRIMARY_THRESHOLD}`)
  }
}

/* ---- Gate 5: real pairings of the inverted contrast ink ------------------- */
const invertedRows = INVERTED_PAIRS.map(([label, foreground, background, threshold]) => {
  const ratios = {}
  for (const variant of states) {
    ratios[variant.variant] = contrastOn(
      variant.get(foreground),
      variant.get(background),
      variant.get('--dsw-alias-bg-base')
    )
  }
  return { label, foreground, background, threshold, ratios }
})
for (const row of invertedRows) {
  for (const [variant, ratio] of Object.entries(row.ratios)) {
    if (ratio < row.threshold) {
      recordFailure(`g5:${row.foreground}:${variant}`, `${variant}: ${row.label} = ${ratio.toFixed(2)} < ${row.threshold}`)
    }
  }
}

/* ---- Text-bearing surface table + consistency check ---------------------- */
const surfaceRows = TEXT_SURFACES.map((name) => {
  const ratios = {}
  for (const variant of states) {
    ratios[variant.variant] = contrastOn(
      variant.get('--dsw-alias-label-primary'),
      variant.get(name),
      variant.get('--dsw-alias-bg-base')
    )
  }
  return { name, ratios }
})

for (const row of surfaceRows) {
  for (const [variant, ratio] of Object.entries(row.ratios)) {
    if (ratio < PRIMARY_THRESHOLD) {
      recordFailure(`surface:${row.name}:${variant}`, `${variant}: label-primary on ${row.name} = ${ratio.toFixed(2)} < ${PRIMARY_THRESHOLD}`)
    }
  }
}

/* ---- FileDiff stripes (text-bearing, light·soft has a documented exception) */
const diffStripeRows = []
for (const variant of states) {
  for (const name of DIFF_STRIPES) {
    const threshold = DIFF_STRIPE_MIN[variant.variant] ?? PRIMARY_THRESHOLD
    const ratio = contrastOn(
      variant.get('--dsw-alias-label-primary'),
      variant.get(name),
      variant.get('--dsw-alias-bg-base')
    )
    diffStripeRows.push({ variant: variant.variant, name, threshold, ratio })
    if (ratio < threshold) {
      recordFailure(`diff:${name}:${variant.variant}`, `${variant.variant}: label-primary on ${name} = ${ratio.toFixed(2)} < ${threshold}`)
    }
  }
}

/* ---- Gates 9-16: color mode ("中彩") role colours ------------------------- */
const LEGAL_ROLE_COLOR = /^#[0-9a-f]{6}$/i
/** Role keys of each gate, in report order. */
const COLOR_MODE_HEADING_KEYS = ['h1', 'h2', 'h3', 'h4']
const COLOR_MODE_ACCENT_TEXT_KEYS = ['h5', 'h6', 'emphasis', 'linkInternal', 'linkExternal']
const COLOR_MODE_DECORATION_KEYS = ['marker', 'quote', 'hr', 'check']
const COLOR_MODE_SURFACE_KEYS = ['band', 'zebra', 'tableHover', 'quoteBg']
const COLOR_MODE_ROW_KEYS = ['rowWarn', 'rowWarnHover', 'rowDone', 'rowDoneHover', 'rowOngoing', 'rowOngoingHover', 'rowError', 'rowErrorHover']
const COLOR_MODE_DOT_KEYS = ['dotWarnBase', 'dotWarnSidebar', 'dotDoneBase', 'dotDoneSidebar', 'dotErrorBase', 'dotErrorSidebar']
const COLOR_MODE_DOT_LABELS = {
  dotWarnBase: 'dot-warn on bg-base',
  dotWarnSidebar: 'dot-warn on sidebar-fill',
  dotDoneBase: 'dot-done on bg-base',
  dotDoneSidebar: 'dot-done on sidebar-fill',
  dotErrorBase: 'dot-error on bg-base',
  dotErrorSidebar: 'dot-error on sidebar-fill'
}
/** [role key, display label] of the report's colour-value table. */
const COLOR_MODE_ROLE_LABELS = [
  ['h1', 'h1'],
  ['h2', 'h2'],
  ['h3', 'h3'],
  ['h4', 'h4'],
  ['h5', 'h5'],
  ['h6', 'h6'],
  ['emphasis', 'emphasis（strong+em）'],
  ['inlineCode', 'inline-code 文字'],
  ['linkInternal', '内部文件链接'],
  ['linkExternal', '外部链接'],
  ['faint', 'faint（删除线/已完成任务）'],
  ['marker', 'marker'],
  ['quote', 'quote'],
  ['hr', 'hr'],
  ['tableHandle', '列宽提示线（table-handle）'],
  ['check', 'check'],
  ['band', 'band'],
  ['zebra', 'zebra'],
  ['tableHover', 'table-hover'],
  ['quoteBg', 'quote-bg'],
  ['rowWarn', 'row-warn'],
  ['rowWarnHover', 'row-warn-hover'],
  ['rowDone', 'row-done'],
  ['rowDoneHover', 'row-done-hover'],
  ['rowOngoing', 'row-ongoing'],
  ['rowOngoingHover', 'row-ongoing-hover'],
  ['rowError', 'row-error'],
  ['rowErrorHover', 'row-error-hover'],
  ['dotWarn', 'dot-warn'],
  ['dotDone', 'dot-done'],
  ['dotError', 'dot-error']
]
/**
 * Per-variant floors for the one colour-mode row pair that runs below the 4.5:1
 * surface gate. light·soft's "finished" band is deepened to 4.39 / 4.25:1: on
 * the cream sidebar a 4.5:1 blue tint has no visible depth at all (the 2026-11-15
 * tint at 4.62:1 still read as "有点亮了"), and the scheme already takes the same
 * kind of trade-off on its diff rows at 4.1:1 (design §35). Every other variant
 * keeps 4.5:1.
 */
const COLOR_MODE_ROW_DONE_FLOOR = Object.freeze({ 'light-soft': 4.2 })

/**
 * Per-variant floors for the other light·soft row pair that runs below the
 * surface gate. The waiting row's `bg_yellow` sits 0.04 L* from the cream
 * sidebar, and a pale yellow has no hue step to spend against that sidebar, so
 * the fill is deepened to 4.2 / 4.1:1 (design §37). The floor is the lower of
 * the pair (hover), like the finished rows above.
 */
const COLOR_MODE_ROW_WARN_FLOOR = Object.freeze({ 'light-soft': 4.1 })

/**
 * Per-variant floors for the light·soft "running" row (Issue #1, §62). The
 * palette `bg_green` wash sits 0.04 L* from the cream sidebar, so the row
 * takes the same white-anchored 4.2 / 4.1 pair as the waiting row. Every other
 * variant keeps the 4.5:1 surface gate.
 */
const COLOR_MODE_ROW_ONGOING_FLOOR = Object.freeze({ 'light-soft': 4.1 })

/**
 * Per-variant floors for the light·soft "error" row. The palette `bg_red` wash
 * sits 1.94 L* from the cream sidebar, so the pair takes the same white-anchored
 * 4.2 / 4.1 trade-off as the waiting and running rows. Every other variant
 * keeps the 4.5:1 surface gate.
 */
const COLOR_MODE_ROW_ERROR_FLOOR = Object.freeze({ 'light-soft': 4.1 })

/** [label, ratio key, threshold] of the report's colour-mode contrast table. */
const COLOR_MODE_CHECKS = [
  ['h1 / bg-base', 'h1', COLOR_MODE_DECORATION_MIN],
  ['h2 / bg-base', 'h2', COLOR_MODE_DECORATION_MIN],
  ['h3 / bg-base', 'h3', COLOR_MODE_DECORATION_MIN],
  ['h4 / bg-base', 'h4', COLOR_MODE_DECORATION_MIN],
  ['h5 / markdown 表面（取最弱）', 'h5', COLOR_MODE_DECORATION_MIN],
  ['h6 / markdown 表面（取最弱）', 'h6', COLOR_MODE_DECORATION_MIN],
  ['emphasis / markdown 表面（取最弱）', 'emphasis', COLOR_MODE_DECORATION_MIN],
  ['link-internal / markdown 表面（取最弱）', 'linkInternal', COLOR_MODE_DECORATION_MIN],
  ['link-external / markdown 表面（取最弱）', 'linkExternal', COLOR_MODE_DECORATION_MIN],
  ['inline-code / inline-code 底色', 'inlineCode', COLOR_MODE_DECORATION_MIN],
  ['marker / bg-base', 'marker', COLOR_MODE_DECORATION_MIN],
  ['quote / bg-base', 'quote', COLOR_MODE_DECORATION_MIN],
  ['hr / bg-base', 'hr', COLOR_MODE_DECORATION_MIN],
  ['check / bg-base', 'check', COLOR_MODE_DECORATION_MIN],
  ['band / label-primary', 'band', COLOR_MODE_SURFACE_MIN],
  ['zebra / label-primary', 'zebra', COLOR_MODE_SURFACE_MIN],
  ['table-hover / label-primary', 'tableHover', COLOR_MODE_SURFACE_MIN],
  ['quote-bg / label-primary', 'quoteBg', COLOR_MODE_SURFACE_MIN],
  ['row-warn / 行文字色（light label-primary，dark inverted；light·soft 4.1）', 'rowWarn', (variantName) => COLOR_MODE_ROW_WARN_FLOOR[variantName] ?? COLOR_MODE_SURFACE_MIN],
  ['row-warn-hover / 行文字色（light label-primary，dark inverted；light·soft 4.1）', 'rowWarnHover', (variantName) => COLOR_MODE_ROW_WARN_FLOOR[variantName] ?? COLOR_MODE_SURFACE_MIN],
  ['row-done / label-primary（light·soft 4.2）', 'rowDone', (variantName) => COLOR_MODE_ROW_DONE_FLOOR[variantName] ?? COLOR_MODE_SURFACE_MIN],
  ['row-done-hover / label-primary（light·soft 4.2）', 'rowDoneHover', (variantName) => COLOR_MODE_ROW_DONE_FLOOR[variantName] ?? COLOR_MODE_SURFACE_MIN],
  ['row-ongoing / label-primary（light·soft 4.1）', 'rowOngoing', (variantName) => COLOR_MODE_ROW_ONGOING_FLOOR[variantName] ?? COLOR_MODE_SURFACE_MIN],
  ['row-ongoing-hover / label-primary（light·soft 4.1）', 'rowOngoingHover', (variantName) => COLOR_MODE_ROW_ONGOING_FLOOR[variantName] ?? COLOR_MODE_SURFACE_MIN],
  ['row-error / label-primary（light·soft 4.1）', 'rowError', (variantName) => COLOR_MODE_ROW_ERROR_FLOOR[variantName] ?? COLOR_MODE_SURFACE_MIN],
  ['row-error-hover / label-primary（light·soft 4.1）', 'rowErrorHover', (variantName) => COLOR_MODE_ROW_ERROR_FLOOR[variantName] ?? COLOR_MODE_SURFACE_MIN],
  ['dot-warn / bg-base', 'dotWarnBase', COLOR_MODE_DOT_MIN],
  ['dot-warn / sidebar-fill', 'dotWarnSidebar', COLOR_MODE_DOT_MIN],
  ['dot-done / bg-base', 'dotDoneBase', COLOR_MODE_DOT_MIN],
  ['dot-done / sidebar-fill', 'dotDoneSidebar', COLOR_MODE_DOT_MIN],
  ['dot-error / bg-base', 'dotErrorBase', COLOR_MODE_DOT_MIN],
  ['dot-error / sidebar-fill', 'dotErrorSidebar', COLOR_MODE_DOT_MIN]
]

/** The weakest contrast of `color` against any of `backgrounds`. */
const minContrastOn = (color, backgrounds) => Math.min(...backgrounds.map((bg) => contrastRatio(color, bg)))

const roleOverlays = new Map(Object.entries(colorModeRoles()))
const colorModeRows = []
for (const variant of states) {
  const roles = roleOverlays.get(variant.variant)
  if (!roles) {
    recordFailure(`g16:${variant.variant}`, `${variant.variant}: src/color-mode.js has no roles for this variant`)
    continue
  }
  const bg = variant.get('--dsw-alias-bg-base')
  const sidebar = variant.get('--dsw-specific-sidebar-fill')
  const ink = variant.get('--dsw-alias-label-primary')
  // The dark waiting row is a bright amber surface that carries the deep
  // contrast ink instead of `label-primary` (design doc §13.8.1); the light
  // waiting rows and the done rows keep `label-primary`.
  const warnInk = variant.scheme === 'dark' ? variant.get('--dsw-alias-label-primary-inverted') : ink
  const inlineCodeSurface = variant.get('--dsw-alias-markdown-inline-code')
  // Every surface a piece of markdown text can sit on (h5/h6, emphasis, links).
  const textSurfaces = [bg, roles.band, roles.zebra, roles.tableHover, roles.quoteBg]
  const row = {
    variant: variant.variant,
    roles,
    bg,
    sidebar,
    ink,
    ratios: {
      h1: contrastRatio(roles.h1, bg),
      h2: contrastRatio(roles.h2, bg),
      h3: contrastRatio(roles.h3, bg),
      h4: contrastRatio(roles.h4, bg),
      h5: minContrastOn(roles.h5, textSurfaces),
      h6: minContrastOn(roles.h6, textSurfaces),
      emphasis: minContrastOn(roles.emphasis, textSurfaces),
      linkInternal: minContrastOn(roles.linkInternal, textSurfaces),
      linkExternal: minContrastOn(roles.linkExternal, textSurfaces),
      inlineCode: contrastRatio(roles.inlineCode, inlineCodeSurface),
      marker: contrastRatio(roles.marker, bg),
      quote: contrastRatio(roles.quote, bg),
      hr: contrastRatio(roles.hr, bg),
      check: contrastRatio(roles.check, bg),
      band: contrastRatio(ink, roles.band),
      zebra: contrastRatio(ink, roles.zebra),
      tableHover: contrastRatio(ink, roles.tableHover),
      quoteBg: contrastRatio(ink, roles.quoteBg),
      rowWarn: contrastRatio(warnInk, roles.rowWarn),
      rowWarnHover: contrastRatio(warnInk, roles.rowWarnHover),
      rowDone: contrastRatio(ink, roles.rowDone),
      rowDoneHover: contrastRatio(ink, roles.rowDoneHover),
      rowOngoing: contrastRatio(ink, roles.rowOngoing),
      rowOngoingHover: contrastRatio(ink, roles.rowOngoingHover),
      rowError: contrastRatio(ink, roles.rowError),
      rowErrorHover: contrastRatio(ink, roles.rowErrorHover),
      dotWarnBase: contrastRatio(roles.dotWarn, bg),
      dotWarnSidebar: contrastRatio(roles.dotWarn, sidebar),
      dotDoneBase: contrastRatio(roles.dotDone, bg),
      dotDoneSidebar: contrastRatio(roles.dotDone, sidebar),
      dotErrorBase: contrastRatio(roles.dotError, bg),
      dotErrorSidebar: contrastRatio(roles.dotError, sidebar)
    }
  }
  colorModeRows.push(row)
  const check = (gate, key, minimum, label) => {
    const ratio = row.ratios[key]
    if (ratio < minimum) {
      recordFailure(`${gate}:${variant.variant}:${key}`, `${variant.variant}: color mode ${label} = ${ratio.toFixed(2)} < ${minimum}`)
    }
  }
  for (const key of COLOR_MODE_HEADING_KEYS) check('g9', key, COLOR_MODE_DECORATION_MIN, `${key} on bg-base`)
  for (const key of COLOR_MODE_DECORATION_KEYS) check('g10', key, COLOR_MODE_DECORATION_MIN, `${key} on bg-base`)
  check('g11', 'band', COLOR_MODE_SURFACE_MIN, 'label-primary on the table-header band')
  for (const key of COLOR_MODE_SURFACE_KEYS.slice(1)) {
    check('g12', key, COLOR_MODE_SURFACE_MIN, `label-primary on ${key}`)
  }
  for (const key of COLOR_MODE_ROW_KEYS) {
    // light·soft's two row pairs carry their own floors (design §35 / §37).
    const floor = key.startsWith('rowDone')
      ? COLOR_MODE_ROW_DONE_FLOOR[variant.variant] ?? COLOR_MODE_SURFACE_MIN
      : key.startsWith('rowOngoing')
        ? COLOR_MODE_ROW_ONGOING_FLOOR[variant.variant] ?? COLOR_MODE_SURFACE_MIN
      : key.startsWith('rowError')
        ? COLOR_MODE_ROW_ERROR_FLOOR[variant.variant] ?? COLOR_MODE_SURFACE_MIN
      : key.startsWith('rowWarn')
        ? COLOR_MODE_ROW_WARN_FLOOR[variant.variant] ?? COLOR_MODE_SURFACE_MIN
        : COLOR_MODE_SURFACE_MIN
    check('g13', key, floor, `label-primary on ${key}`)
  }
  for (const key of COLOR_MODE_DOT_KEYS) check('g14', key, COLOR_MODE_DOT_MIN, COLOR_MODE_DOT_LABELS[key])
  for (const key of COLOR_MODE_ACCENT_TEXT_KEYS) check('g16', key, COLOR_MODE_DECORATION_MIN, `${key} on the markdown surfaces`)
  check('g16', 'inlineCode', COLOR_MODE_DECORATION_MIN, 'inline-code text on the inline-code chip')
  for (const [role, value] of Object.entries(roles)) {
    if (!LEGAL_ROLE_COLOR.test(value)) {
      recordFailure(`g15:${variant.variant}:${role}`, `${variant.variant}: color mode role ${role} is not a #RRGGBB colour: ${value}`)
    }
  }
}

/* ---- Gate 17: workspace active-session row (always-on navigation surface) -- */
/**
 * Ink floor of the interaction accent pair. Dark is a real WCAG AA pair (canvas
 * `bg0` on `statusline1`, 5.62–6.88:1); the light pair keeps the documented 1.95
 * (cream `bg0` on `#93B259`, 2.00–2.32:1 — the palette's own ceiling, see
 * design §15 / §23).
 */
const ACTIVE_SESSION_LIGHT_INK_FLOOR = 1.95
/**
 * Minimum CIE L* step between the active-row band and the sidebar: only has to
 * catch a band that collapsed back into the column. The solid accent fills run
 * far above it; the check pins the G17 collapse floor.
 */
const ACTIVE_SESSION_MIN_STEP = 0.02
const ACTIVE_SESSION_ROLES = activeSessionRoles()
const activeSessionRows = []
for (const variant of states) {
  const roles = ACTIVE_SESSION_ROLES[variant.variant]
  if (!roles) {
    recordFailure(`g17:${variant.variant}`, `${variant.variant}: src/active-session.js has no surface for this variant`)
    continue
  }
  const { fill, ink } = roles
  const sidebar = variant.get('--dsw-specific-sidebar-fill')
  const ratio = contrastRatio(ink, fill)
  const step = Math.abs(labLightness(fill) - labLightness(sidebar))
  const threshold = variant.scheme === 'dark' ? PRIMARY_THRESHOLD : ACTIVE_SESSION_LIGHT_INK_FLOOR
  activeSessionRows.push({
    variant: variant.variant,
    scheme: variant.scheme,
    fill,
    ink,
    sidebar,
    ratio,
    step,
    threshold,
    legal: LEGAL_ROLE_COLOR.test(fill) && LEGAL_ROLE_COLOR.test(ink)
  })
  if (!LEGAL_ROLE_COLOR.test(fill)) {
    recordFailure(`g17:${variant.variant}:legal`, `${variant.variant}: active-session fill is not a #RRGGBB colour: ${fill}`)
  }
  if (!LEGAL_ROLE_COLOR.test(ink)) {
    recordFailure(`g17:${variant.variant}:ink-legal`, `${variant.variant}: active-session ink is not a #RRGGBB colour: ${ink}`)
  }
  if (ratio < threshold) {
    recordFailure(`g17:${variant.variant}:ink`, `${variant.variant}: canvas ink on the active-session band = ${ratio.toFixed(2)} < ${threshold}`)
  }
  if (step < ACTIVE_SESSION_MIN_STEP) {
    recordFailure(`g17:${variant.variant}:step`, `${variant.variant}: active-session band collapsed into the sidebar (L* step ${step.toFixed(2)} < ${ACTIVE_SESSION_MIN_STEP})`)
  }
}

/* ---- Gate 18: workspace folder names (always-on navigation text) ---------- */
const WORKSPACE_LABEL_ROLES = workspaceLabelRoles()
const workspaceLabelRows = []
for (const variant of states) {
  const color = WORKSPACE_LABEL_ROLES[variant.variant]
  if (!color) {
    recordFailure(`g18:${variant.variant}`, `${variant.variant}: src/workspace-labels.js has no colour for this variant`)
    continue
  }
  const sidebar = variant.get('--dsw-specific-sidebar-fill')
  // Hovered folder rows sit on the translucent `interactive-bg-hover` overlay:
  // composite it onto the sidebar the same way the browser does.
  const { r, g, b, a } = hexToRgb(variant.get('--dsw-alias-interactive-bg-hover'))
  const hover = mix(sidebar, rgbToHex({ r, g, b, a: 1 }), a)
  const sidebarRatio = contrastRatio(color, sidebar)
  const hoverRatio = contrastRatio(color, hover)
  const restingThreshold = variant.scheme === 'dark'
    ? WORKSPACE_LABEL_DARK_RESTING_CONTRAST
    : WORKSPACE_LABEL_LIGHT_RESTING_CONTRAST
  const hoverThreshold = variant.scheme === 'dark'
    ? WORKSPACE_LABEL_DARK_HOVER_CONTRAST
    : WORKSPACE_LABEL_LIGHT_HOVER_CONTRAST
  const legal = LEGAL_ROLE_COLOR.test(color)
  workspaceLabelRows.push({
    variant: variant.variant,
    color,
    sidebar,
    hover,
    sidebarRatio,
    hoverRatio,
    restingThreshold,
    hoverThreshold,
    legal
  })
  if (!legal) {
    recordFailure(`g18:${variant.variant}:legal`, `${variant.variant}: workspace folder name is not a #RRGGBB colour: ${color}`)
  }
  if (sidebarRatio < restingThreshold) {
    recordFailure(`g18:${variant.variant}:resting`, `${variant.variant}: folder name on the resting sidebar row = ${sidebarRatio.toFixed(2)} < ${restingThreshold}`)
  }
  if (hoverRatio < hoverThreshold) {
    recordFailure(`g18:${variant.variant}:hover`, `${variant.variant}: folder name on the hover fill = ${hoverRatio.toFixed(2)} < ${hoverThreshold}`)
  }
}

/* ---- Gate 19: chrome accent (selected dropdown option) -------------------- */
const UI_ACCENT_ROLES = uiAccentRoles()
const uiAccentRows = []
for (const variant of states) {
  const roles = UI_ACCENT_ROLES[variant.variant]
  if (!roles) {
    recordFailure(`g19:${variant.variant}`, `${variant.variant}: src/ui-accents.js has no fill/ink pair for this variant`)
    continue
  }
  // Only the selected dropdown option is covered: the conversation title rule
  // was removed on 2026-11-09 ("标题不需要绿色显示了") and the header is DSH's
  // own `label-primary` again.
  const { fill, ink } = roles
  const header = variant.get('--dsw-alias-bg-base')
  const menuToken = variant.get('--dsw-menu-surface-fill')
  const { r, g, b, a } = hexToRgb(menuToken)
  const menu = mix(header, rgbToHex({ r, g, b, a: 1 }), a)
  const ratio = contrastRatio(ink, fill)
  const step = Math.abs(labLightness(fill) - labLightness(menu))
  const inkThreshold = variant.scheme === 'dark' ? UI_ACCENT_DARK_INK_CONTRAST : UI_ACCENT_LIGHT_INK_CONTRAST
  uiAccentRows.push({
    variant: variant.variant,
    scheme: variant.scheme,
    fill,
    ink,
    menu,
    ratio,
    step,
    inkThreshold,
    threshold: inkThreshold,
    legal: LEGAL_ROLE_COLOR.test(fill) && LEGAL_ROLE_COLOR.test(ink),
  })
  if (!LEGAL_ROLE_COLOR.test(fill)) {
    recordFailure(`g19:${variant.variant}:legal`, `${variant.variant}: accent green is not a #RRGGBB colour: ${fill}`)
  }
  if (!LEGAL_ROLE_COLOR.test(ink)) {
    recordFailure(`g19:${variant.variant}:ink-legal`, `${variant.variant}: selected ink is not a #RRGGBB colour: ${ink}`)
  }
  if (ratio < inkThreshold) {
    recordFailure(`g19:${variant.variant}:ink`, `${variant.variant}: canvas ink on the selected fill = ${ratio.toFixed(2)} < ${inkThreshold}`)
  }
  if (step < ACTIVE_SESSION_MIN_STEP) {
    recordFailure(`g19:${variant.variant}:step`, `${variant.variant}: selected fill collapsed into the menu card (L* step ${step.toFixed(2)})`)
  }
}

/* ---- Gate 20: plugin-update dialog (semantic text + solid badge) ---------- */
const PLUGIN_UPDATE_ROLES = pluginUpdateRoles()
const pluginUpdateRows = []
for (const variant of states) {
  const roles = PLUGIN_UPDATE_ROLES[variant.variant]
  if (!roles) {
    recordFailure(`g20:${variant.variant}`, `${variant.variant}: src/plugin-update.js has no colour for this variant`)
    continue
  }
  const surface = variant.get('--dsw-alias-bg-module-platform')
  const textRatio = contrastRatio(roles.green, surface)
  const badgeRatio = contrastRatio(roles.ink, roles.green)
  // Failed steps read the semantic red; like the other semantic state colours it
  // is report-only (no floor): the hue carries the meaning, and the palette red
  // only reaches ~2.66-3.82:1 on the dialog panel.
  const redRatio = contrastRatio(roles.red, surface)
  const textThreshold = variant.scheme === 'dark' ? PLUGIN_UPDATE_TEXT_DARK_CONTRAST : PLUGIN_UPDATE_TEXT_LIGHT_CONTRAST
  const badgeThreshold = variant.scheme === 'dark' ? PLUGIN_UPDATE_BADGE_DARK_CONTRAST : PLUGIN_UPDATE_BADGE_LIGHT_CONTRAST
  const legal = ['green', 'red', 'ink', 'label'].every((name) => LEGAL_ROLE_COLOR.test(roles[name]))
  pluginUpdateRows.push({
    variant: variant.variant,
    scheme: variant.scheme,
    green: roles.green,
    red: roles.red,
    ink: roles.ink,
    surface,
    textRatio,
    badgeRatio,
    redRatio,
    textThreshold,
    badgeThreshold,
    legal
  })
  for (const [name, value] of [['green', roles.green], ['red', roles.red], ['ink', roles.ink], ['label', roles.label]]) {
    if (!LEGAL_ROLE_COLOR.test(value)) {
      recordFailure(`g20:${variant.variant}:legal-${name}`, `${variant.variant}: plugin-update ${name} is not a #RRGGBB colour: ${value}`)
    }
  }
  if (textRatio < textThreshold) {
    recordFailure(`g20:${variant.variant}:text`, `${variant.variant}: update step text = ${textRatio.toFixed(2)} < ${textThreshold}`)
  }
  if (badgeRatio < badgeThreshold) {
    recordFailure(`g20:${variant.variant}:badge`, `${variant.variant}: update badge ink = ${badgeRatio.toFixed(2)} < ${badgeThreshold}`)
  }
}

/* ---- Gate 21: chat-bubble text selection (always-on surface) -------------- */
/**
 * Selected-text floor on the shared selection band. The bubble no longer paints
 * its own band (2026-11-13 follow-up: the user wants one highlight colour on
 * every surface), so the ink has to carry the readability on its own.
 */
const BUBBLE_SELECTION_TEXT_CONTRAST = 4.5
/**
 * Minimum contrast between the shared `bg_visual` band and the bubble fill: only
 * has to catch a band that vanished into the bubble. The light paper sits
 * 1.17-1.21:1 off the band (2026-12-02; the same `bg_visual` band as every other
 * surface is the user's explicit choice) and the dark accent fill 4.61-5.42:1,
 * so 1.10 is the "still visible" floor on the light side.
 */
const BUBBLE_SELECTION_BAND_MIN_CONTRAST = { light: 1.10, dark: 4.5 }
const bubbleSelectionRows = []
for (const variant of states) {
  const ink = CHAT_BUBBLE_SELECTION_INK[variant.scheme]
  if (!ink) {
    recordFailure(`g21:${variant.variant}`, `${variant.variant}: src/chat-bubble.js has no selection ink for this scheme`)
    continue
  }
  const bubble = chatBubbleRole(variant.scheme, variant.strength)
  // The band is the global `::selection` colour `src/selection.js` paints from
  // the variant's ramp; the bubble sheet only overrides the text colour.
  const band = RAMPS[variant.scheme][variant.strength].bgVisual
  const textRatio = contrastRatio(ink, band)
  const bandRatio = contrastRatio(band, bubble.fill)
  const legal = LEGAL_ROLE_COLOR.test(ink) && LEGAL_ROLE_COLOR.test(band)
  bubbleSelectionRows.push({
    variant: variant.variant,
    scheme: variant.scheme,
    band,
    ink,
    fill: bubble.fill,
    textRatio,
    bandRatio,
    legal
  })
  if (!LEGAL_ROLE_COLOR.test(ink)) {
    recordFailure(`g21:${variant.variant}:legal-ink`, `${variant.variant}: bubble selection ink is not a #RRGGBB colour: ${ink}`)
  }
  if (textRatio < BUBBLE_SELECTION_TEXT_CONTRAST) {
    recordFailure(`g21:${variant.variant}:text`, `${variant.variant}: selected bubble text on the shared band = ${textRatio.toFixed(2)} < ${BUBBLE_SELECTION_TEXT_CONTRAST}`)
  }
  if (bandRatio < BUBBLE_SELECTION_BAND_MIN_CONTRAST[variant.scheme]) {
    recordFailure(`g21:${variant.variant}:band`, `${variant.variant}: shared selection band vanished on the bubble = ${bandRatio.toFixed(2)} < ${BUBBLE_SELECTION_BAND_MIN_CONTRAST[variant.scheme]}`)
  }
}

/* ---- Gate 22: composer on-color glyph (send / stop ink) ------------------- */
/**
 * DSH paints the composer's primary button (send arrow / stop square, same
 * `.primary` circle, `ui-conversation` `InputBar.module.css`) with
 * `color: var(--dsw-alias-label-on-color)` on `--dsw-alias-button-info-fill`.
 * Until 2026-11-13 the token was inherited, so the luminance-anchored static
 * (`neutral-bluish-00`) resolved to the scheme ink: the glyph read tan in the
 * deep schemes (1.18:1) instead of DSH's white. The token is now literal white;
 * this gate pins that value and the documented pairing.
 */
const onColorRows = []
for (const variant of states) {
  const ink = variant.get('--dsw-alias-label-on-color')
  const fill = variant.get('--dsw-alias-button-info-fill')
  const hover = variant.get('--dsw-alias-button-info-hover')
  const ratio = contrastRatio(ink, fill)
  const hoverRatio = contrastRatio(ink, hover)
  const legal = LEGAL_ROLE_COLOR.test(ink) && LEGAL_ROLE_COLOR.test(fill)
  onColorRows.push({
    variant: variant.variant,
    scheme: variant.scheme,
    ink,
    fill,
    hover,
    ratio,
    hoverRatio,
    legal
  })
  if (!LEGAL_ROLE_COLOR.test(ink)) {
    recordFailure(`g22:${variant.variant}:legal-ink`, `${variant.variant}: on-color ink is not a #RRGGBB colour: ${ink}`)
  }
  if (ink !== '#FFFFFF') {
    recordFailure(`g22:${variant.variant}:literal`, `${variant.variant}: on-color ink must stay DSH's literal white, got ${ink}`)
  }
  if (ratio < ON_COLOR_INK_THRESHOLD) {
    recordFailure(`g22:${variant.variant}:fill`, `${variant.variant}: on-color ink on the composer fill = ${ratio.toFixed(2)} < ${ON_COLOR_INK_THRESHOLD}`)
  }
  if (hoverRatio < ON_COLOR_INK_THRESHOLD) {
    recordFailure(`g22:${variant.variant}:hover`, `${variant.variant}: on-color ink on the composer hover fill = ${hoverRatio.toFixed(2)} < ${ON_COLOR_INK_THRESHOLD}`)
  }
}

/* ---- Gate 23: the reply card's question ink (always-on) ------------------ */
/**
 * Since 2026-11-15 (evening) the answered reply card is ONE surface: the paper
 * block of the earlier rounds (`bg_green` in the light schemes, `#5D6E56` in the
 * dark ones) is gone and the question recedes by its ink alone — `dt` at
 * `label-secondary`, `dd` at the bubble ink, which is DSH's own
 * `QuestionReplyView` hierarchy. `src/chat-bubble.js` moves the bubble ink
 * `CHAT_BUBBLE_QUESTION_INK_STEP` (6) L* toward the fill.
 *
 * This gate holds both ends of that step: it has to be visible (>= 4 L*, or the
 * two lines read as one voice) and still the same voice (<= 8 L*, past that the
 * question starts to look disabled); it may never be stronger than the answer;
 * and it stays legible on the bubble. The 2026-12-02 light paper lifted the
 * light floor from the accent fill's 1.65 to 3.5:1 (measured 3.58-3.71); dark
 * stays at AA (>= 4.4; 4.52-5.59).
 */
const QUESTION_INK_MIN_STEP = 4
const QUESTION_INK_MAX_STEP = 8
const QUESTION_INK_LIGHT_MIN_CONTRAST = 3.5
const QUESTION_INK_DARK_MIN_CONTRAST = 4.4
const questionInkRows = []
for (const variant of states) {
  const bubble = chatBubbleRole(variant.scheme, variant.strength)
  const question = chatBubbleQuestionInk(variant.scheme, variant.strength)
  if (!LEGAL_ROLE_COLOR.test(question) || !LEGAL_ROLE_COLOR.test(bubble.fill)) {
    recordFailure(`g23:${variant.variant}:legal`, `${variant.variant}: question ink / bubble fill are not #RRGGBB: ${question} / ${bubble.fill}`)
    continue
  }
  const questionRatio = contrastRatio(question, bubble.fill)
  const answerRatio = contrastRatio(bubble.ink, bubble.fill)
  const step = Math.abs(labLightness(question) - labLightness(bubble.ink))
  const floor = variant.scheme === 'dark' ? QUESTION_INK_DARK_MIN_CONTRAST : QUESTION_INK_LIGHT_MIN_CONTRAST
  questionInkRows.push({
    variant: variant.variant,
    scheme: variant.scheme,
    question,
    ink: bubble.ink,
    fill: bubble.fill,
    questionRatio,
    answerRatio,
    step,
    floor
  })
  if (step < QUESTION_INK_MIN_STEP) {
    recordFailure(`g23:${variant.variant}:step`, `${variant.variant}: question ink is only ${step.toFixed(1)} L* from the answer (${QUESTION_INK_MIN_STEP} needed)`)
  }
  if (step > QUESTION_INK_MAX_STEP) {
    recordFailure(`g23:${variant.variant}:voice`, `${variant.variant}: question ink drifted ${step.toFixed(1)} L* from the answer (${QUESTION_INK_MAX_STEP} max)`)
  }
  if (questionRatio >= answerRatio) {
    recordFailure(`g23:${variant.variant}:softer`, `${variant.variant}: question ink (${questionRatio.toFixed(2)}) is not softer than the answer (${answerRatio.toFixed(2)})`)
  }
  if (questionRatio < floor) {
    recordFailure(`g23:${variant.variant}:legible`, `${variant.variant}: question ink on the bubble = ${questionRatio.toFixed(2)} < ${floor}`)
  }
}

/* ---- Gate 24: running-session title glare (always-on navigation text) ----- */
/**
 * The glare band may never be a legibility regression: it has to sit further
 * from the sidebar in CIE L* than the resting green does (it always moves away
 * from the canvas), and on the hover overlay it may not fall below the resting
 * title's own contrast. Both invariants pin the 2026-11-15 direction decision —
 * round one swept a pale wash in the light schemes and landed at 1.29-1.46:1.
 */
const RUNNING_TITLE_ROLES = runningTitleRoles()
const runningTitleRows = []
for (const variant of states) {
  const role = RUNNING_TITLE_ROLES[variant.variant]
  if (!role) {
    recordFailure(`g24:${variant.variant}`, `${variant.variant}: src/running-title.js has no colours for this variant`)
    continue
  }
  const { rest, band } = role
  const sidebar = variant.get('--dsw-specific-sidebar-fill')
  const { r, g, b, a } = hexToRgb(variant.get('--dsw-alias-interactive-bg-hover'))
  const hover = mix(sidebar, rgbToHex({ r, g, b, a: 1 }), a)
  const restingRatio = contrastRatio(rest, sidebar)
  const bandRatio = contrastRatio(band, sidebar)
  const bandHoverRatio = contrastRatio(band, hover)
  const restingFloor = variant.scheme === 'dark'
    ? RUNNING_TITLE_DARK_RESTING_CONTRAST
    : RUNNING_TITLE_LIGHT_RESTING_CONTRAST
  const bandFloor = variant.scheme === 'dark'
    ? RUNNING_TITLE_DARK_BAND_CONTRAST
    : RUNNING_TITLE_LIGHT_BAND_CONTRAST
  const restStep = Math.abs(labLightness(rest) - labLightness(sidebar))
  const bandStep = Math.abs(labLightness(band) - labLightness(sidebar))
  runningTitleRows.push({
    variant: variant.variant,
    scheme: variant.scheme,
    rest,
    band,
    sidebar,
    restingRatio,
    bandRatio,
    bandHoverRatio,
    restingFloor,
    bandFloor,
    restStep,
    bandStep
  })
  if (!LEGAL_ROLE_COLOR.test(rest) || !LEGAL_ROLE_COLOR.test(band)) {
    recordFailure(`g24:${variant.variant}:legal`, `${variant.variant}: running-title colours are not #RRGGBB: ${rest} / ${band}`)
  }
  if (restingRatio < restingFloor) {
    recordFailure(`g24:${variant.variant}:rest`, `${variant.variant}: running title resting green = ${restingRatio.toFixed(2)} < ${restingFloor}`)
  }
  if (bandRatio < bandFloor) {
    recordFailure(`g24:${variant.variant}:band`, `${variant.variant}: running title band = ${bandRatio.toFixed(2)} < ${bandFloor}`)
  }
  if (bandStep <= restStep) {
    recordFailure(`g24:${variant.variant}:direction`, `${variant.variant}: band does not move away from the canvas (L* step ${bandStep.toFixed(2)} <= ${restStep.toFixed(2)})`)
  }
  if (bandHoverRatio < restingRatio) {
    recordFailure(`g24:${variant.variant}:hover`, `${variant.variant}: band on the hover overlay = ${bandHoverRatio.toFixed(2)} < resting ${restingRatio.toFixed(2)}`)
  }
}

/* ---- Gate 25: running-session spinner ink (always-on navigation glyph) ---- */
/**
 * The ring is a 14px, 2px-stroke glyph, so it is a graphical object: the floors
 * are the measured palette values (light 2.3, dark 4.5 — the same pair G18/G24
 * use for this green) and the gate additionally refuses a green that would come
 * out weaker than the neutral `label-tertiary` ring it replaces, on the resting
 * sidebar and under the hover wash (a running row can be hovered).
 */
const RUNNING_SPINNER_ROLES = runningSpinnerRoles()
const runningSpinnerRows = []
for (const variant of states) {
  const ink = RUNNING_SPINNER_ROLES[variant.variant]
  if (!ink) {
    recordFailure(`g25:${variant.variant}`, `${variant.variant}: src/running-spinner.js has no colour for this variant`)
    continue
  }
  const sidebar = variant.get('--dsw-specific-sidebar-fill')
  const { r, g, b, a } = hexToRgb(variant.get('--dsw-alias-interactive-bg-hover'))
  const hover = mix(sidebar, rgbToHex({ r, g, b, a: 1 }), a)
  const neutral = variant.get('--dsw-alias-label-tertiary')
  const ratio = contrastRatio(ink, sidebar)
  const hoverRatio = contrastRatio(ink, hover)
  const neutralRatio = contrastRatio(neutral, sidebar)
  const neutralHoverRatio = contrastRatio(neutral, hover)
  const floor = variant.scheme === 'dark'
    ? RUNNING_SPINNER_DARK_CONTRAST
    : RUNNING_SPINNER_LIGHT_CONTRAST
  runningSpinnerRows.push({
    variant: variant.variant,
    scheme: variant.scheme,
    ink,
    neutral,
    sidebar,
    ratio,
    hoverRatio,
    neutralRatio,
    neutralHoverRatio,
    floor
  })
  if (!LEGAL_ROLE_COLOR.test(ink)) {
    recordFailure(`g25:${variant.variant}:legal`, `${variant.variant}: running-spinner colour is not #RRGGBB: ${ink}`)
  }
  if (ratio < floor) {
    recordFailure(`g25:${variant.variant}:rest`, `${variant.variant}: running spinner green = ${ratio.toFixed(2)} < ${floor}`)
  }
  if (ratio + RUNNING_SPINNER_NEUTRAL_TOLERANCE < neutralRatio) {
    recordFailure(`g25:${variant.variant}:neutral`, `${variant.variant}: running spinner ${ratio.toFixed(2)} is weaker than the neutral ring it replaces (${neutralRatio.toFixed(2)})`)
  }
  if (hoverRatio + RUNNING_SPINNER_NEUTRAL_TOLERANCE < neutralHoverRatio) {
    recordFailure(`g25:${variant.variant}:hover`, `${variant.variant}: hovered running spinner ${hoverRatio.toFixed(2)} is weaker than the neutral ring it replaces (${neutralHoverRatio.toFixed(2)})`)
  }
}

/* ---- Gate 26: chat-bubble links / file references ------------------------ */
/**
 * DSH colours every link affordance it paints through `--dsw-alias-link`
 * (markdown anchors, the markdown file-mention button, and the user-text file
 * reference chip — that button carries the markdown module's `_fileMention`
 * class, whose colour wins over the chip's own business token). The token is the
 * scheme's `fg.blue`, a canvas pair: 1.09:1 on the dark accent fill and 2.5-2.8
 * on the 2026-12-02 light paper, both of which are the 2026-11-19 report ("这个
 * 蓝色的文件链接…显示的很不清晰").
 *
 * Each scheme paints the hole of its own external canvas (2026-12-02 third
 * round): the light schemes keep the cream `bg0` paper + `#266D94` ink (AA on
 * every cream); the dark schemes paint `bg0` → `bg_blue` 30% with the palette
 * blue ink (4.61-5.61:1) and an aqua icon. The second round's shared cream
 * literal is gone — it equalled the *light* canvas and read as a white sticker on
 * the dark accent bubble (1.93:1, "这深色模式的效果不太行"). The per-scheme
 * defensive anchor ink (`--dsw-alias-link` on the bubble subtree) stays: light
 * `#266D94`, dark `#204A5A` (4.80:1 on the accent fill).
 *
 * The gate holds the AA text pair on each capsule, the light paper step window
 * (1.05-1.5) and the dark canvas-hole step (>= 4.5, so a cream regression is
 * caught), the per-scheme ink/icon/rim, and that the canvas blue still misses AA
 * on the fill (a palette edit that lifts it would make the capsule ink override
 * redundant).
 */
const BUBBLE_FILE_TEXT_CONTRAST = 4.5
/** The light capsule is a paper step: visible, never a second emphasis fill. */
const BUBBLE_FILE_LIGHT_CHIP_MIN = 1.05
const BUBBLE_FILE_LIGHT_CHIP_MAX = 1.5
/** The dark capsule is a canvas hole: it must step hard off the accent fill. */
const BUBBLE_FILE_DARK_HOLE_MIN = 4.5
const bubbleLinkRows = []
for (const variant of states) {
  const role = chatBubbleRole(variant.scheme, variant.strength)
  const canvas = variant.get('--dsw-alias-link')
  const ink = role.chipInk
  const icon = role.chipIcon
  const surface = role.chipBg
  const textRatio = contrastRatio(ink, surface)
  const chipStep = contrastRatio(surface, role.fill)
  const canvasRatio = contrastRatio(canvas, role.fill)
  const expectedInk = variant.scheme === 'light' ? CHAT_BUBBLE_LIGHT_CHIP_INK : CHAT_BUBBLE_DARK_CHIP_INK
  const expectedIcon = variant.scheme === 'light' ? CHAT_BUBBLE_LIGHT_CHIP_INK : CHAT_BUBBLE_DARK_CHIP_ICON
  const expectedRim = variant.scheme === 'light' ? CHAT_BUBBLE_LIGHT_CHIP_RIM : CHAT_BUBBLE_DARK_CHIP_RIM
  const row = {
    variant: variant.variant,
    scheme: variant.scheme,
    ink,
    icon,
    chipInk: role.chipInk,
    surface,
    fill: role.fill,
    textRatio,
    chipStep,
    canvas,
    canvasRatio,
    linkInk: role.linkInk
  }
  bubbleLinkRows.push(row)
  if (!LEGAL_ROLE_COLOR.test(ink) || !LEGAL_ROLE_COLOR.test(surface) || !LEGAL_ROLE_COLOR.test(icon)) {
    recordFailure(`g26:${variant.variant}:legal`, `${variant.variant}: bubble file ink / icon / surface are not #RRGGBB: ${ink} / ${icon} / ${surface}`)
    continue
  }
  if (!LEGAL_ROLE_COLOR.test(canvas)) {
    recordFailure(`g26:${variant.variant}:legal-token`, `${variant.variant}: --dsw-alias-link is not a #RRGGBB colour: ${canvas}`)
  }
  if (ink !== expectedInk) {
    recordFailure(`g26:${variant.variant}:ink`, `${variant.variant}: file capsule ink is ${ink}, not the scheme's ${expectedInk}`)
  }
  if (icon !== expectedIcon) {
    recordFailure(`g26:${variant.variant}:icon`, `${variant.variant}: file capsule icon is ${icon}, not the scheme's ${expectedIcon}`)
  }
  if (role.chipShadow !== `inset 0 0 0 1px ${expectedRim}`) {
    recordFailure(`g26:${variant.variant}:rim`, `${variant.variant}: file capsule rim is ${role.chipShadow}, not the scheme's ${expectedRim}`)
  }
  if (role.linkInk !== CHAT_BUBBLE_LINK_INK[variant.scheme]) {
    recordFailure(`g26:${variant.variant}:link-ink`, `${variant.variant}: defensive anchor ink is ${role.linkInk}, not ${CHAT_BUBBLE_LINK_INK[variant.scheme]}`)
  }
  if (textRatio < BUBBLE_FILE_TEXT_CONTRAST) {
    recordFailure(`g26:${variant.variant}:text`, `${variant.variant}: file reference ink on its capsule = ${textRatio.toFixed(2)} < ${BUBBLE_FILE_TEXT_CONTRAST}`)
  }
  if (variant.scheme === 'light') {
    if (chipStep < BUBBLE_FILE_LIGHT_CHIP_MIN) {
      recordFailure(`g26:${variant.variant}:chip-floor`, `${variant.variant}: file capsule on the bubble = ${chipStep.toFixed(2)} < ${BUBBLE_FILE_LIGHT_CHIP_MIN} (the chip vanished)`)
    }
    if (chipStep >= BUBBLE_FILE_LIGHT_CHIP_MAX) {
      recordFailure(`g26:${variant.variant}:chip-ceiling`, `${variant.variant}: light file capsule became a second emphasis fill (${chipStep.toFixed(2)} >= ${BUBBLE_FILE_LIGHT_CHIP_MAX})`)
    }
  } else if (chipStep < BUBBLE_FILE_DARK_HOLE_MIN) {
    recordFailure(`g26:${variant.variant}:chip-hole`, `${variant.variant}: dark file capsule is not a canvas hole (${chipStep.toFixed(2)} < ${BUBBLE_FILE_DARK_HOLE_MIN}; a cream/paper regression would read as a sticker)`)
  }
  if (canvasRatio >= BUBBLE_FILE_TEXT_CONTRAST) {
    recordFailure(`g26:${variant.variant}:stale`, `${variant.variant}: --dsw-alias-link already clears AA on the bubble fill (${canvasRatio.toFixed(2)}) — the capsule ink override is stale`)
  }
}

/* ---- Gate 27: toast (floating notice, both schemes) ----------------------- */
/**
 * DSH paints the notice with the `toast-*` family
 * (`._toast_af3m1_6{background:var(--dsw-alias-toast-bg);color:var(--dsw-alias-toast-label)}`,
 * `._action_af3m1_55{color:var(--dsw-alias-toast-action)}`) and its success icon
 * with `--dsw-alias-state-success-primary`. Upstream resolves all of it through
 * the inverted neutral statics — a dark slab in BOTH schemes, with a DeepSeek
 * blue action link (`var(--dsw-static-deepseek-400)`, inherited by this layer
 * until 2026-11-25). On a cream page the dark notice read as a dark-mode leftover
 * and the blue link as a foreign accent (user report 「弹出来的这个框…浅色模式下…
 * 也是深色模式的效果」/「蓝色的强调文字应该用绿色」).
 *
 * The theme now paints the light notice on the same elevated paper as the menus
 * and the light hover cards (`surface(p, 2)`), keeps the deep canvas in the dark
 * schemes, and inks the action — and the shared success icon — with the palette
 * text green. The gate holds the promises that make that safe:
 *   - the label ink clears AA on the notice surface in both schemes;
 *   - the action is the *same* green as the success icon (a palette edit that
 *     splits them would show two greens inside one notice) and never the canvas
 *     blue it replaced;
 *   - the action keeps the documented accent floor: light 2.3:1 (the palette's
 *     own ceiling for green text on cream — the same floor G18/G24/G25 pin) and
 *     dark 4.5:1.
 */
const TOAST_LABEL_CONTRAST = 4.5
const TOAST_ACTION_LIGHT_CONTRAST = 2.3
const TOAST_ACTION_DARK_CONTRAST = 4.5
const toastRows = []
for (const variant of states) {
  const surface = variant.get('--dsw-alias-toast-bg')
  const ink = variant.get('--dsw-alias-toast-label')
  const action = variant.get('--dsw-alias-toast-action')
  const success = variant.get('--dsw-alias-state-success-primary')
  const labelRatio = contrastRatio(ink, surface)
  const actionRatio = contrastRatio(action, surface)
  const floor = variant.scheme === 'dark' ? TOAST_ACTION_DARK_CONTRAST : TOAST_ACTION_LIGHT_CONTRAST
  toastRows.push({
    variant: variant.variant,
    scheme: variant.scheme,
    surface,
    ink,
    action,
    success,
    labelRatio,
    actionRatio,
    floor
  })
  if (!LEGAL_ROLE_COLOR.test(surface)) {
    recordFailure(`g27:${variant.variant}:legal-surface`, `${variant.variant}: toast surface is not a #RRGGBB colour: ${surface}`)
  }
  if (!LEGAL_ROLE_COLOR.test(ink)) {
    recordFailure(`g27:${variant.variant}:legal-label`, `${variant.variant}: toast label is not a #RRGGBB colour: ${ink}`)
  }
  if (!LEGAL_ROLE_COLOR.test(action)) {
    recordFailure(`g27:${variant.variant}:legal-action`, `${variant.variant}: toast action is not a #RRGGBB colour: ${action}`)
  }
  if (labelRatio < TOAST_LABEL_CONTRAST) {
    recordFailure(`g27:${variant.variant}:label`, `${variant.variant}: toast label on the notice surface = ${labelRatio.toFixed(2)} < ${TOAST_LABEL_CONTRAST}`)
  }
  if (actionRatio < floor) {
    recordFailure(`g27:${variant.variant}:action`, `${variant.variant}: toast action on the notice surface = ${actionRatio.toFixed(2)} < ${floor}`)
  }
  if (action.toLowerCase() !== success.toLowerCase()) {
    recordFailure(`g27:${variant.variant}:green`, `${variant.variant}: toast action ${action} is not the palette text green shared with the success icon (${success})`)
  }
  if (action === variant.get('--dsw-alias-link')) {
    recordFailure(`g27:${variant.variant}:blue`, `${variant.variant}: toast action is still the canvas link blue`)
  }
}

/* ---- Gate 28: quoted excerpt inside the user bubble ---------------------- */
/**
 * A user message that quotes an earlier message renders DSH's `QuotePreview`
 * (`[data-quote-preview]`, the ``“`` marker plus the clipped excerpt) inside the
 * bubble, coloured by `--dsw-alias-state-business-primary`. The bubble paint
 * re-points that token at the bubble ink so session reference chips stay
 * readable, which also collapsed the quote into the body text (2026-11-25 report
 * "现在效果变成了都是同一颜色").
 *
 * Since the 2026-12-02 third round both schemes read as one language: "a stepped
 * same-polarity container bracketed by a bar on both edges". The second round's
 * dark raised paper (accent → warm `fg` 42%) is retired — it stepped only 1.08:1
 * and read as muddy olive ("这深色模式的效果不太行").
 *
 *   - light recesses the quote (`fill` → `statusline1` 14%) and brackets it with
 *     the 2.5px palette accent; the excerpt has to recede behind the 4.5+ body and
 *     no dark ink is allowed inside the light paper, so its floor is 2.8:1
 *     (measured 3.31-3.41);
 *   - dark recesses it toward `bg_green` as well (`fill` → `bg_green` 18%), paints
 *     2px forest-green bars (`fill` → `bg_green` 55%) and keeps the body ink,
 *     which clears AA on the darker surface (measured 4.57-5.42).
 *
 * Both surfaces keep the 1.05 visibility floor and the 1.5 "no second emphasis
 * fill" ceiling, and both bars have to stay visible on their surface (>= 1.5:1).
 */
const BUBBLE_QUOTE_LIGHT_TEXT_CONTRAST = 2.8
const BUBBLE_QUOTE_DARK_TEXT_CONTRAST = 4.5
const BUBBLE_QUOTE_SURFACE_FLOOR = 1.05
const BUBBLE_QUOTE_SURFACE_CEILING = 1.5
const BUBBLE_QUOTE_BAR_CONTRAST = 1.5
const bubbleQuoteRows = []
for (const variant of states) {
  const role = chatBubbleRole(variant.scheme, variant.strength)
  const surface = role.quoteBg
  const ink = role.quoteInk
  const textRatio = contrastRatio(ink, surface)
  const surfaceStep = contrastRatio(surface, role.fill)
  const barInk = variant.scheme === 'light'
    ? FOREGROUNDS.light.statusline1
    : mix(role.fill, RAMPS.dark[variant.strength].bgGreen, CHAT_BUBBLE_DARK_QUOTE_BAR_MIX)
  const expectedBar = variant.scheme === 'light'
    ? `2.5px solid ${barInk}`
    : `2px solid ${barInk}`
  const barRatio = contrastRatio(barInk, surface)
  const textFloor = variant.scheme === 'light' ? BUBBLE_QUOTE_LIGHT_TEXT_CONTRAST : BUBBLE_QUOTE_DARK_TEXT_CONTRAST
  bubbleQuoteRows.push({
    variant: variant.variant,
    scheme: variant.scheme,
    surface,
    ink,
    barInk,
    fill: role.fill,
    textRatio,
    surfaceStep,
    barRatio,
    textFloor
  })
  if (!LEGAL_ROLE_COLOR.test(surface) || !LEGAL_ROLE_COLOR.test(ink)) {
    recordFailure(`g28:${variant.variant}:legal`, `${variant.variant}: quote surface / ink are not #RRGGBB: ${surface} / ${ink}`)
    continue
  }
  if (surface === role.fill) {
    recordFailure(`g28:${variant.variant}:same`, `${variant.variant}: quote surface is the bubble fill itself`)
  }
  if (textRatio < textFloor) {
    recordFailure(`g28:${variant.variant}:text`, `${variant.variant}: quote ink on its surface = ${textRatio.toFixed(2)} < ${textFloor}`)
  }
  if (surfaceStep < BUBBLE_QUOTE_SURFACE_FLOOR) {
    recordFailure(`g28:${variant.variant}:floor`, `${variant.variant}: quote surface on the bubble = ${surfaceStep.toFixed(2)} < ${BUBBLE_QUOTE_SURFACE_FLOOR}`)
  }
  if (surfaceStep >= BUBBLE_QUOTE_SURFACE_CEILING) {
    recordFailure(`g28:${variant.variant}:ceiling`, `${variant.variant}: quote surface became a second emphasis fill (${surfaceStep.toFixed(2)} >= ${BUBBLE_QUOTE_SURFACE_CEILING})`)
  }
  // The dark schemes must keep the same polarity as the light ones: the groove is
  // darker than the bubble and carries the body ink, never a raised paper.
  if (variant.scheme === 'dark' && labLightness(surface) >= labLightness(role.fill)) {
    recordFailure(`g28:${variant.variant}:polarity`, `${variant.variant}: dark quote groove is not darker than the accent fill (L* ${labLightness(surface).toFixed(1)} >= ${labLightness(role.fill).toFixed(1)})`)
  }
  if (role.quoteBorder !== expectedBar) {
    recordFailure(`g28:${variant.variant}:bar`, `${variant.variant}: quote start bar is ${role.quoteBorder}, not ${expectedBar}`)
  }
  if (role.quoteBorderEnd !== role.quoteBorder) {
    recordFailure(`g28:${variant.variant}:bar-end`, `${variant.variant}: quote end bar is ${role.quoteBorderEnd}, not the same bar as the start edge`)
  }
  if (barRatio < BUBBLE_QUOTE_BAR_CONTRAST) {
    recordFailure(`g28:${variant.variant}:bar-contrast`, `${variant.variant}: quote bar on its surface = ${barRatio.toFixed(2)} < ${BUBBLE_QUOTE_BAR_CONTRAST}`)
  }
}

/* ---- Gate 29: the answered-question cards (always-on) --------------------- */
/**
 * 2026-12-07: the user picked Gemini's 方案 A for the answered-question bubble
 * ("按方案 A帮我完成调整"): the green user bubble keeps its identity and every
 * `dl > div` becomes a nested paper card — the scheme's *canvas* surface
 * (`bg0`, the same "hole" language the file capsule established) with a topic
 * pill, a muted question, a dashed rule and a bold answer behind a check dot.
 *
 * 2026-12-08: the user picked Gemini's 方案 C "深潭冰川青蓝" for the dark schemes
 * ("深色模式按方案 C · 深潭冰川青蓝 再改一版出来"). The light cream card is
 * unchanged; the dark reply bubble drops from the accent fill to a muted moss
 * frame and its card becomes the glacier-blue sheet pinned in
 * `CHAT_BUBBLE_DARK_PLAN_C`, with an ice-white question tier over a meadow-green
 * answer tier. That *inverts* the dark hierarchy this gate used to require: the
 * question is now the brighter tier, the answer the saturated one, so the dark
 * branch checks that both tiers exist (AA floors + a visible separation) instead
 * of "question quieter than answer". The light branch keeps the Plan A relation.
 *
 * The card replaces the 2026-11-15 "one surface" decision (§2m / G23), which is
 * superseded by this explicit pick. The card has two jobs and this gate holds
 * both: it separates from the frame (a paper step in the light schemes, a muted
 * frame under a darker glacier sheet in the dark ones), and its own text stays
 * readable — the question is AA (14px), the answer is stronger than the question
 * in the light schemes / the saturated tier in the dark ones, the pill ink is AA
 * on the pill, the check mark clears the non-text floor, and the rim / dashed
 * rule are visible but quiet.
 */
const BUBBLE_CARD_LIGHT_STEP_MIN = 1.10
const BUBBLE_CARD_LIGHT_STEP_MAX = 1.30
const BUBBLE_CARD_DARK_STEP_MIN = 2.2
const BUBBLE_CARD_DARK_STEP_MAX = 2.8
const BUBBLE_CARD_QUESTION_FLOOR = 4.5
const BUBBLE_CARD_PILL_FLOOR = 4.5
const BUBBLE_CARD_RIM_MIN = 1.2
const BUBBLE_CARD_RIM_MAX = 1.7
const BUBBLE_CARD_PILL_STEP_MIN = 1.10
const BUBBLE_CARD_PILL_STEP_MAX = 1.6
const BUBBLE_CARD_DASHED_MIN = 1.35
const BUBBLE_CARD_DASHED_MAX = 2.2
/** The dark card's decorative check mark: WCAG's non-text contrast floor. */
const BUBBLE_CARD_DARK_CHECK_FLOOR = 3.0
/** The check dot still has to read as a chip on the card. */
const BUBBLE_CARD_DARK_CHECK_STEP_MIN = 1.15
/** Plan C separates its two dark tiers by hue: keep them visibly distinct inks. */
const BUBBLE_CARD_DARK_TIER_SEPARATION = 1.05
/** The muted frame is the surface the card sits in: it must clear the canvas. */
const BUBBLE_CARD_FRAME_FLOOR = 2.5
const bubbleCardRows = []
for (const variant of states) {
  const role = chatBubbleRole(variant.scheme, variant.strength)
  const ramp = RAMPS[variant.scheme][variant.strength]
  const planC = variant.scheme === 'dark' ? CHAT_BUBBLE_DARK_PLAN_C[variant.strength] : null
  const card = {
    variant: variant.variant,
    scheme: variant.scheme,
    bg: role.cardBg,
    border: role.cardBorder,
    answer: role.cardAnswer,
    question: role.cardQuestion,
    pillBg: role.cardPillBg,
    pillInk: role.cardPillInk,
    dashed: role.cardDashed,
    checkBg: role.cardCheckBg,
    checkInk: role.cardCheckInk,
    frame: role.cardOuterBg
  }
  const legal = [
    card.bg, card.border, card.answer, card.question, card.pillBg,
    card.pillInk, card.dashed, card.checkBg, card.checkInk, card.frame
  ].every((color) => LEGAL_ROLE_COLOR.test(color))
  if (!legal) {
    recordFailure(`g29:${variant.variant}:legal`, `${variant.variant}: card colours are not all #RRGGBB (${JSON.stringify(card)})`)
    continue
  }
  const cardVsFrame = contrastRatio(card.bg, card.frame)
  const rimRatio = contrastRatio(card.border, card.bg)
  const answerRatio = contrastRatio(card.answer, card.bg)
  const questionRatio = contrastRatio(card.question, card.bg)
  const tierSeparation = contrastRatio(card.question, card.answer)
  const pillRatio = contrastRatio(card.pillInk, card.pillBg)
  const pillStep = contrastRatio(card.pillBg, card.bg)
  const dashedRatio = contrastRatio(card.dashed, card.bg)
  const checkRatio = contrastRatio(card.checkInk, card.checkBg)
  const checkStep = contrastRatio(card.checkBg, card.bg)
  const frameVsCanvas = contrastRatio(card.frame, ramp.bg0)
  const answerFloor = variant.scheme === 'light' ? CHAT_BUBBLE_LIGHT_ANSWER_INK_FLOOR : CHAT_BUBBLE_DARK_CARD_ANSWER_FLOOR
  const questionFloor = variant.scheme === 'light' ? BUBBLE_CARD_QUESTION_FLOOR : CHAT_BUBBLE_DARK_CARD_QUESTION_FLOOR
  bubbleCardRows.push({
    ...card,
    cardVsFrame,
    rimRatio,
    answerRatio,
    questionRatio,
    tierSeparation,
    pillRatio,
    pillStep,
    dashedRatio,
    checkRatio,
    checkStep,
    frameVsCanvas,
    answerFloor,
    questionFloor
  })
  // Light: the card surface is derived from the palette (the canvas `bg0`), and
  // the reply bubble simply restates the paint it already had. Dark: the card and
  // its frame are the approved Plan C pinned tokens, so the gate pins them too.
  if (variant.scheme === 'light') {
    if (card.bg !== ramp.bg0) {
      recordFailure(`g29:${variant.variant}:surface`, `${variant.variant}: card surface is ${card.bg}, not the derived ${ramp.bg0}`)
    }
    if (role.cardOuterBg !== role.fill || role.cardOuterShadow !== role.hairlineShadow) {
      recordFailure(`g29:${variant.variant}:light-frame`, `${variant.variant}: the light reply bubble must restate the shared bubble paint`)
    }
    if (role.cardCheckBg !== role.cardPillBg || role.cardCheckInk !== role.cardPillInk) {
      recordFailure(`g29:${variant.variant}:light-check`, `${variant.variant}: the light check dot still shares the Plan A pill pair`)
    }
  } else {
    const pinnedPairs = [
      ['frame', card.frame, planC.frame],
      ['card', card.bg, planC.card],
      ['answer', card.answer, planC.answer],
      ['question', card.question, planC.question],
      ['pillBg', card.pillBg, planC.pillBg],
      ['pillInk', card.pillInk, planC.pillInk],
      ['checkBg', card.checkBg, planC.checkBg],
      ['checkInk', card.checkInk, planC.checkInk]
    ]
    for (const [label, actual, expected] of pinnedPairs) {
      if (actual !== expected) {
        recordFailure(`g29:${variant.variant}:pinned`, `${variant.variant}: ${label} is ${actual}, not the approved Plan C token ${expected}`)
      }
    }
    const expectedBorder = mix(card.bg, CHAT_BUBBLE_DARK_CARD_ICE, CHAT_BUBBLE_DARK_CARD_RIM_MIX)
    if (card.border !== expectedBorder) {
      recordFailure(`g29:${variant.variant}:rim-mix`, `${variant.variant}: card rim is ${card.border}, not the composited ${expectedBorder}`)
    }
    const expectedDashed = mix(card.bg, CHAT_BUBBLE_DARK_CARD_ICE, CHAT_BUBBLE_DARK_CARD_DASHED_MIX)
    if (card.dashed !== expectedDashed) {
      recordFailure(`g29:${variant.variant}:dashed-mix`, `${variant.variant}: dashed rule is ${card.dashed}, not the composited ${expectedDashed}`)
    }
    const expectedFrameShadow = `inset 0 0 0 1px ${mix(card.frame, '#FFFFFF', CHAT_BUBBLE_DARK_FRAME_RIM_MIX)}`
    if (role.cardOuterShadow !== expectedFrameShadow) {
      recordFailure(`g29:${variant.variant}:frame-rim`, `${variant.variant}: frame hairline is ${role.cardOuterShadow}, not ${expectedFrameShadow}`)
    }
  }
  if (role.cardShadow !== CHAT_BUBBLE_CARD_SHADOW[variant.scheme]) {
    recordFailure(`g29:${variant.variant}:shadow`, `${variant.variant}: card shadow is ${role.cardShadow}, not ${CHAT_BUBBLE_CARD_SHADOW[variant.scheme]}`)
  }
  if (variant.scheme === 'light') {
    if (cardVsFrame < BUBBLE_CARD_LIGHT_STEP_MIN || cardVsFrame >= BUBBLE_CARD_LIGHT_STEP_MAX) {
      recordFailure(`g29:${variant.variant}:step`, `${variant.variant}: paper card on the bubble = ${cardVsFrame.toFixed(2)}, outside ${BUBBLE_CARD_LIGHT_STEP_MIN}-${BUBBLE_CARD_LIGHT_STEP_MAX}`)
    }
  } else {
    if (cardVsFrame < BUBBLE_CARD_DARK_STEP_MIN || cardVsFrame >= BUBBLE_CARD_DARK_STEP_MAX) {
      recordFailure(`g29:${variant.variant}:step`, `${variant.variant}: glacier card on the muted frame = ${cardVsFrame.toFixed(2)}, outside ${BUBBLE_CARD_DARK_STEP_MIN}-${BUBBLE_CARD_DARK_STEP_MAX}`)
    }
    if (labLightness(card.bg) >= labLightness(card.frame)) {
      recordFailure(`g29:${variant.variant}:polarity`, `${variant.variant}: the glacier card is not darker than its frame`)
    }
    if (frameVsCanvas < BUBBLE_CARD_FRAME_FLOOR) {
      recordFailure(`g29:${variant.variant}:frame`, `${variant.variant}: the muted frame on the canvas = ${frameVsCanvas.toFixed(2)} < ${BUBBLE_CARD_FRAME_FLOOR}`)
    }
    if (tierSeparation < BUBBLE_CARD_DARK_TIER_SEPARATION) {
      recordFailure(`g29:${variant.variant}:tiers`, `${variant.variant}: the ice question and the meadow answer are not distinct inks (${tierSeparation.toFixed(2)})`)
    }
    if (labLightness(card.question) <= labLightness(card.answer)) {
      recordFailure(`g29:${variant.variant}:ice-tier`, `${variant.variant}: the question is not the brighter (ice) tier`)
    }
    if (checkRatio < BUBBLE_CARD_DARK_CHECK_FLOOR) {
      recordFailure(`g29:${variant.variant}:check`, `${variant.variant}: check mark on its dot = ${checkRatio.toFixed(2)} < ${BUBBLE_CARD_DARK_CHECK_FLOOR}`)
    }
    if (checkStep < BUBBLE_CARD_DARK_CHECK_STEP_MIN) {
      recordFailure(`g29:${variant.variant}:check-step`, `${variant.variant}: check dot on the card = ${checkStep.toFixed(2)} < ${BUBBLE_CARD_DARK_CHECK_STEP_MIN}`)
    }
  }
  if (rimRatio < BUBBLE_CARD_RIM_MIN || rimRatio >= BUBBLE_CARD_RIM_MAX) {
    recordFailure(`g29:${variant.variant}:rim`, `${variant.variant}: card rim on the card = ${rimRatio.toFixed(2)}, outside ${BUBBLE_CARD_RIM_MIN}-${BUBBLE_CARD_RIM_MAX}`)
  }
  if (answerRatio < answerFloor) {
    recordFailure(`g29:${variant.variant}:answer`, `${variant.variant}: answer ink on the card = ${answerRatio.toFixed(2)} < ${answerFloor}`)
  }
  if (questionRatio < questionFloor) {
    recordFailure(`g29:${variant.variant}:question`, `${variant.variant}: card question on the card = ${questionRatio.toFixed(2)} < ${questionFloor} (14px text)`)
  }
  if (variant.scheme === 'light' && questionRatio >= answerRatio) {
    recordFailure(`g29:${variant.variant}:softer`, `${variant.variant}: card question (${questionRatio.toFixed(2)}) is not quieter than the answer (${answerRatio.toFixed(2)})`)
  }
  if (pillRatio < BUBBLE_CARD_PILL_FLOOR) {
    recordFailure(`g29:${variant.variant}:pill`, `${variant.variant}: pill ink on the pill = ${pillRatio.toFixed(2)} < ${BUBBLE_CARD_PILL_FLOOR}`)
  }
  if (pillStep < BUBBLE_CARD_PILL_STEP_MIN || pillStep >= BUBBLE_CARD_PILL_STEP_MAX) {
    recordFailure(`g29:${variant.variant}:pill-step`, `${variant.variant}: pill fill on the card = ${pillStep.toFixed(2)}, outside ${BUBBLE_CARD_PILL_STEP_MIN}-${BUBBLE_CARD_PILL_STEP_MAX}`)
  }
  if (dashedRatio < BUBBLE_CARD_DASHED_MIN || dashedRatio >= BUBBLE_CARD_DASHED_MAX) {
    recordFailure(`g29:${variant.variant}:dashed`, `${variant.variant}: dashed rule on the card = ${dashedRatio.toFixed(2)}, outside ${BUBBLE_CARD_DASHED_MIN}-${BUBBLE_CARD_DASHED_MAX}`)
  }
  // The pill ink floor is shared with the light check dot; keep the constant wired in.
  if (pillRatio < CHAT_BUBBLE_LIGHT_CARD_PILL_INK_FLOOR && variant.scheme === 'light') {
    recordFailure(`g29:${variant.variant}:pill-floor`, `${variant.variant}: pill ink ${pillRatio.toFixed(2)} < the light pill floor ${CHAT_BUBBLE_LIGHT_CARD_PILL_INK_FLOOR}`)
  }
}

/* ---- Gate 30: workspace-tree status (Issue #1 plan B, tree mode only) ----- */
/**
 * The folded Workspace row (src/workspace-tree.js) only paints while the
 * sidebar grouping is `workspace-tree`; this gate keeps its colours honest:
 *   - the folded row's label / count ink stays at the color-mode row floors
 *     (4.5:1, light·soft's documented 4.1 / 4.2 pair);
 *   - the trailing status dot clears 3:1 on its own fill and hover fill;
 *   - the count island (bg-base tray) keeps its label-primary numbers at 4.5:1
 *     and its four state marks at 3:1 on the tray surface (the light-mode
 *     warning yellow is the documented 2.2:1 bright-mark exception);
 *   - the running Session row surface reuses the G24 / G25 floors for the
 *     running title and spinner: light 2.3 resting / 4.1 band, dark 4.5 / 7.0.
 */
const WORKSPACE_TREE_ROLES = workspaceTreeRoles()
const workspaceTreeRows = []
for (const variant of states) {
  const role = WORKSPACE_TREE_ROLES[variant.variant]
  const base = roleOverlays.get(variant.variant)
  if (!role || !base) {
    recordFailure(`g30:${variant.variant}`, `${variant.variant}: workspaceTreeRoles() has no role for this variant`)
    continue
  }
  const light = variant.scheme === 'light'
  const inkFloorFor = (state) => variant.variant === 'light-soft'
    ? (state === 'done' ? 4.2 : 4.1)
    : 4.5
  const restFloor = light ? RUNNING_TITLE_LIGHT_RESTING_CONTRAST : RUNNING_TITLE_DARK_RESTING_CONTRAST
  const bandFloor = light ? RUNNING_TITLE_LIGHT_BAND_CONTRAST : RUNNING_TITLE_DARK_BAND_CONTRAST
  let inkMin = Infinity
  let inkFloorMin = Infinity
  let inkOk = true
  for (const state of ['warning', 'ongoing', 'error', 'done']) {
    const floor = inkFloorFor(state)
    for (const property of ['fill', 'fillHover']) {
      const ratio = contrastRatio(role[state].ink, role[state][property])
      inkMin = Math.min(inkMin, ratio)
      inkFloorMin = Math.min(inkFloorMin, floor)
      if (ratio < floor) {
        inkOk = false
        recordFailure(`g30:${variant.variant}:${state}:${property}`, `${variant.variant}: folded row ${state} ink on ${property} = ${ratio.toFixed(2)} < ${floor}`)
      }
    }
  }
  const dotRatios = [
    contrastRatio(role.warning.dot, role.warning.fill),
    contrastRatio(role.warning.dot, role.warning.fillHover),
    contrastRatio(role.error.dot, role.error.fill),
    contrastRatio(role.error.dot, role.error.fillHover),
    contrastRatio(role.done.dot, role.done.fill),
    contrastRatio(role.done.dot, role.done.fillHover),
  ]
  const dotMin = Math.min(...dotRatios)
  const dotOk = dotMin >= 3
  if (!dotOk) recordFailure(`g30:${variant.variant}:dot`, `${variant.variant}: folded row status dot = ${dotMin.toFixed(2)} < 3`)
  const restFill = contrastRatio(role.runningRest, base.rowOngoing)
  const restHover = contrastRatio(role.runningRest, base.rowOngoingHover)
  const bandFill = contrastRatio(role.runningBand, base.rowOngoing)
  const bandHover = contrastRatio(role.runningBand, base.rowOngoingHover)
  const spinnerFill = contrastRatio(role.ongoing.dot, base.rowOngoing)
  const spinnerHover = contrastRatio(role.ongoing.dot, base.rowOngoingHover)
  const titleOk = restFill >= restFloor && restHover >= restFloor &&
    bandFill >= bandFloor && bandHover >= bandFloor &&
    spinnerFill >= restFloor && spinnerHover >= restFloor
  if (restFill < restFloor || restHover < restFloor) {
    recordFailure(`g30:${variant.variant}:rest`, `${variant.variant}: running title resting = ${restFill.toFixed(2)} / ${restHover.toFixed(2)} < ${restFloor}`)
  }
  if (bandFill < bandFloor || bandHover < bandFloor) {
    recordFailure(`g30:${variant.variant}:band`, `${variant.variant}: running title band = ${bandFill.toFixed(2)} / ${bandHover.toFixed(2)} < ${bandFloor}`)
  }
  if (spinnerFill < restFloor || spinnerHover < restFloor) {
    recordFailure(`g30:${variant.variant}:spinner`, `${variant.variant}: running spinner = ${spinnerFill.toFixed(2)} / ${spinnerHover.toFixed(2)} < ${restFloor}`)
  }
  const islandInkRatio = contrastRatio(role.island.ink, role.island.surface)
  const islandInkOk = islandInkRatio >= 4.5
  if (!islandInkOk) {
    recordFailure(`g30:${variant.variant}:island-ink`, `${variant.variant}: count island numbers on the canvas = ${islandInkRatio.toFixed(2)} < 4.5`)
  }
  let islandMarkMin = Infinity
  let islandMarkFloorMin = Infinity
  let islandMarkOk = true
  for (const state of ['warning', 'ongoing', 'error', 'done']) {
    const ratio = contrastRatio(role.island[state], role.island.surface)
    const floor = state === 'warning' && light ? WORKSPACE_ISLAND_WARNING_LIGHT_CONTRAST : 3
    islandMarkMin = Math.min(islandMarkMin, ratio)
    islandMarkFloorMin = Math.min(islandMarkFloorMin, floor)
    if (ratio < floor) {
      islandMarkOk = false
      recordFailure(`g30:${variant.variant}:island-mark:${state}`, `${variant.variant}: count island ${state} mark on the canvas = ${ratio.toFixed(2)} < ${floor}`)
    }
  }
  // The current Session's path keeps its green over the folded warning fill:
  // light schemes keep the palette text green (the same documented light
  // trade-off as G18, here on the light warning fills — weakest 2.15:1); dark
  // schemes mix it toward black until it clears AA on both warning fills.
  const currentWarningMin = Math.min(
    contrastRatio(role.currentWarning, role.warning.fill),
    contrastRatio(role.currentWarning, role.warning.fillHover)
  )
  const currentWarningFloor = light ? WORKSPACE_LABEL_LIGHT_HOVER_CONTRAST : WORKSPACE_CURRENT_WARNING_CONTRAST
  const currentWarningOk = currentWarningMin >= currentWarningFloor
  if (!currentWarningOk) {
    recordFailure(`g30:${variant.variant}:current-warning`, `${variant.variant}: current-path ink on the folded warning fill = ${currentWarningMin.toFixed(2)} < ${currentWarningFloor}`)
  }
  if (light && role.currentWarning !== WORKSPACE_LABEL_ROLES[variant.variant]) {
    recordFailure(`g30:${variant.variant}:current-light`, `${variant.variant}: light current-path warning ink must stay the palette text green`)
  }
  const colors = [
    ...Object.values(role.warning),
    ...Object.values(role.ongoing),
    ...Object.values(role.error),
    ...Object.values(role.done),
    ...Object.values(role.island),
    role.runningRest,
    role.runningBand,
    role.currentWarning,
  ]
  const legal = colors.every((value) => LEGAL_ROLE_COLOR.test(value))
  if (!legal) recordFailure(`g30:${variant.variant}:legal`, `${variant.variant}: workspace-tree colours are not all #RRGGBB`)
  workspaceTreeRows.push({
    variant: variant.variant,
    scheme: variant.scheme,
    inkMin,
    inkFloorMin,
    dotMin,
    islandInkMin: islandInkRatio,
    islandMarkMin,
    islandMarkFloorMin,
    restMin: Math.min(restFill, restHover),
    bandMin: Math.min(bandFill, bandHover),
    spinnerMin: Math.min(spinnerFill, spinnerHover),
    currentWarningMin,
    currentWarningFloor,
    restFloor,
    bandFloor,
    ok: inkOk && dotOk && titleOk && islandInkOk && islandMarkOk && currentWarningOk && legal,
  })
}

/* ---- Report-only measurements -------------------------------------------- */
const reportRows = REPORT_PAIRS.map(([label, token, background]) => {
  const ratios = {}
  for (const variant of states) {
    ratios[variant.variant] = contrastOn(
      variant.get(token),
      variant.get(background),
      variant.get('--dsw-alias-bg-base')
    )
  }
  return { label, token, background, ratios }
})
for (const row of reportRows) {
  for (const [variant, ratio] of Object.entries(row.ratios)) {
    if (ratio < REPORT_FLOOR) {
      reportIssues.push(`${variant}: ${row.label} = ${ratio.toFixed(2)} < ${REPORT_FLOOR} (mapping suspect)`)
    }
  }
}
const nativeRows = NATIVE_REFERENCES.map(([label, fg, bg]) => ({
  label,
  fg,
  bg,
  ratio: contrastRatio(fg, bg)
}))

/* ---- Markdown report ------------------------------------------------------ */
const format = (value) => value.toFixed(2)
const pass = (ok) => (ok ? '✅' : '❌')

function renderMarkdown () {
  const lines = []
  const push = (...rows) => lines.push(...rows)

  push(
    '# Everforest token contrast report',
    '',
    '> 由 `node scripts/check-contrast.mjs` 生成，请勿手改。',
    '> WCAG 2.x 相对亮度公式；6 档 = light/dark × hard/medium/soft。',
    '',
    '## 1. 结论',
    '',
    `- 硬门槛：${failures.length === 0 ? '**全部通过** ✅' : `**${failures.length} 项不达标** ❌`}`,
    `- 报告项（次要文本 / 语义色 / diff / 反色前景）：${reportIssues.length === 0 ? '全部 ≥ 1.5，无映射损坏 ✅' : `${reportIssues.length} 项 < 1.5 ❌`}`,
    `- 覆盖 token 数：${TOKEN_COVERAGE.covered.length}（${TOKEN_COVERAGE.covered.length - AUXILIARY.size} 颜色 + ${AUXILIARY.size} 辅助 token）`,
    '',
    '硬门槛定义：',
    '',
    '1. `label-primary`（= `fg`）对 `bg-base` / `bg-layer-1` / `bg-layer-2` ≥ 4.5:1（6 档）；',
    '2. `--shiki-foreground` 对 `--shiki-background` ≥ 4.5:1（6 档）；',
    '3. 每个被覆盖的颜色值必须是合法 CSS 颜色，且 `label-primary` ≠ `bg-base`；',
    '4. 品牌实底前景（`label-primary-foreground` = `bg0` on `statusline1` 交互强调色）≥ 1.95:1：上游 Everforest 的同一配对就是奶油墨 + 浅绿（参考 tab 亦如此），2026-11-08 第三轮起实底取 `statusline1` 原值、不再向 `fg` 微调，浅色档因此固定为 2.00–2.32:1（见 `palette.md` §5 偏差 9）；',
    '5. `--dsw-alias-label-primary-inverted` 的真实配对（DSH 把它用作对比墨色）：对 `label-primary`（侧栏 build 徽标 + brand wordmark 的反色镂空）与 `button-contrast-fill`（附件删除按钮）≥ 4.5:1；',
    '6. 侧栏表面 `--dsw-specific-sidebar-fill` 与内容底 `--dsw-alias-bg-base` 的边界对比度 ≥ 1.02:1（6 档）：DSH 用前者画侧栏列 / Windows 标题栏 / 内容卡背后的 frame，用后者画内容卡（16px 左上圆角），同色时边界消失（见 §2c）；',
    '7. 聊天气泡 `--dsw-specific-bubble` 与 `bg-base` 的边界对比度 ≥ 1.10:1（light·soft 为 1.05:1 的可见性取舍，见 §2d），且气泡上的 `label-primary` ≥ 4.5:1（文本承载表面，见 §3）：气泡画在聊天画布上，同色时用户消息和背景融为一体（2026-10-19 走查，见 §2d / §6.8）；',
    '8. FileDiff 的 added / deleted 行底色（`--dsw-alias-file-diff-*-bg`）上的 `label-primary` 代码文本 ≥ 4.5:1（light·soft 为 4.1:1 的可见性取舍，见 §2e）；DSH 用这两个 token 画行底色、文字继承 `label-primary`（2026-10-21 走查：「浅绿色背景配白色文字」与「浅色绿色背景太不明显」，见 §6.3）；',
    '9. 色彩模式（中彩）大号标题 h1 / h2 / h3 / h4 对 `bg-base` ≥ 3.0:1（6 档）；',
    '10. 色彩模式（中彩）`marker` / `quote` / `hr` / `check` 对 `bg-base` ≥ 3.0:1（6 档）；未勾选的任务框是同一支绿的 68% 描边 + 10% 淡底，已勾选框是实底 + 画布 `bg-base` 勾（深色档即深板岩，对绿实底 5.62–6.88:1，见 design §51）；',
    '11. 色彩模式（中彩）表头色带上的 `label-primary` ≥ 4.5:1（6 档）；',
    '12. 色彩模式（中彩）斑马纹 / 行 hover / 引用块淡底上的 `label-primary` ≥ 4.5:1（6 档）；',
    '13. 色彩模式（中彩）会话行底色（待确认 / 已完成 / 运行中 / 报错，含 `:hover`）上的 `label-primary` ≥ 4.5:1（6 档；light·soft 的「已完成」行按 §35 记 4.2 下限，实测 4.39 / 4.25:1；「待确认」与「运行中 / 报错」行记 4.1 下限）；',
    '14. 色彩模式（中彩）状态点（待确认 / 已完成 / 报错）对 `bg-base` 与 `sidebar-fill` 都 ≥ 3.0:1（6 档）；',
    '15. 色彩模式（中彩）全部 31 个角色色值是合法 `#RRGGBB`（6 档）；',
    '16. 色彩模式（中彩）强调文字（h5 / h6 / emphasis / 内部链接 / 行内 code）对其可能落到的每个 markdown 表面 ≥ 3.0:1（6 档）：浅色档调色板强调色本身达不到 4.5:1（Enchanted 同类文本约 2.6:1），本实现抬到 3.0:1 并保留色相，正文 `label-primary` 仍保持 4.5:1；',
    '17. 工作区当前会话行（`src/active-session.js`，常驻、与色彩模式无关）：底色是合法 `#RRGGBB` 的交互强调色 `statusline1`、文字墨色是方案画布 `bg0`（两者都是合法色值，无混色 / 无透明度）；墨色同时覆盖行内灰字与中性的加载 spinner（`[data-state="ongoing"]`，§23.6），语义状态点保持语义色；深色档墨色在其上 ≥ 4.5:1（5.62–6.88:1，取画布 `bg0`），浅色档同取画布 `bg0`（2.00–2.32:1，已记录的 1.95 下限）；6 档实测值见 §2g；',
    '18. 工作区目录名称（`src/workspace-labels.js`，常驻、与色彩模式无关）：普通目录名回到 DSH 中性 `label-primary`、500 字重；当前打开会话的直属工作区及其父工作区（`[data-everforest-workspace-current]`）用合法 `#RRGGBB` 的**文字绿 `green`**（上游 foreground green，浅色 `#8DA101` 比背景绿 `statusline1` `#93B259` 深一档；深色两者同为 `#A7C080`）+ 700 加粗，折叠铺彩底时仍保持（深色折叠「待确认」改用 G30 守卫的深绿）。G18 仍按 scheme + 表面卡当前路径绿字：深色档静止行 ≥4.5:1（AA 下限，实测 5.00–6.17）、A7 的 50% `bg4` hover 叠加底上 ≥4.0:1（已记录取舍）；浅色档静止行 ≥2.3、hover 底固定 2.1 的已记录下限（文字绿实测下限）；6 档实测值见 §2h；',
    '19. 下拉选中项（`src/ui-accents.js`，常驻、与色彩模式无关）：菜单 / 单选列表的选中项以`statusline1`（浅色 `#93B259`）作实色底、方案画布 `bg0` 作文字与勾勾墨色（深色档 ≥ 4.5:1，浅色档 2.00–2.32:1，已记录的 1.95 下限），选中项内由 DSH 单独上色的图标与次要文字（`--dsw-alias-menu-icon` 与 `label-*` 族）同样取该墨色，并对菜单卡保持 ≥ 0.02 的 L* 步长；会话标题自 2026-11-09 起回到 DSH 原生 `label-primary`（用户「标题不需要绿色显示了」），不再由本样式表染色；6 档实测值见 §2i；',
    '20. 插件更新弹窗（`src/plugin-update.js`，常驻、与色彩模式无关）：完成步骤的文字是合法 `#RRGGBB` 的交互强调色 `statusline1`（浅色档即 `#93B259`，与弹窗「完成」按钮同色）、失败步骤是语义红 `fg.red`（语义色，仅报告不设门槛，实测 2.66–3.82:1）、其余状态回到 `label-primary`；完成步骤的 20px 圆点与结果大图标改为「`statusline1` 实底 + 画布 `bg0` 墨色」（深色 5.62–6.88:1，浅色 2.00–2.32:1，门槛 1.95）；完成步骤的绿色**文字**在浅色奶油面板上仍是 1.95–2.26:1 的已记录下限（与徽标不同，那是绿字压奶油，门槛 1.9），深色档文字 ≥ 4.0:1；6 档实测值见 §2j；',
    '21. 聊天气泡文字选区（`src/chat-bubble.js`，常驻、与色彩模式无关）：选区底色保持全局 `::selection` 的 `bg_visual`（用户要求「勾选颜色各处都统一」），只把气泡内选中文字重新上色：浅色 `#2F3B33`（深松墨，对浅色选区带 7.09–8.33:1）、深色 `#FFFBEF`（奶油，对深梅色选区 8.91–10.49:1）；原字色在选区上不可读（浅色奶油字 1.36–1.38:1、深色气泡字 1.22–1.27:1）；气泡外仍 `color: inherit` 保留原色；6 档选中文字 ≥ 4.5:1、选区带对气泡底 ≥ 1.45:1（浅色，下限是 light·soft 的 1.47）/ ≥ 4.5:1（深色 4.61–5.42），6 档实测值见 §2k；',
    '22. 发送 / 终止按钮图标（`src/tokens.js` 的 `--dsw-alias-label-on-color`，常驻、与色彩模式无关）：DSH 用它在饱和实底上画白墨（`ui-conversation` 的 `InputBar.module.css` 里 `.primary { color: var(--dsw-alias-label-on-color) }`，发送箭头与终止方块共用该圆钮），配 `--dsw-alias-button-info-fill`（主题的交互强调色 `statusline1`）及其 hover；DSH 原生就是「白字压饱和底」（2.00–2.40:1，靠色相而不是明度辨识），因此门槛固定为字面 `#FFFFFF` 且两种 scheme 对实底 / hover 都 ≥ 1.9:1；它此前是继承 token，亮度锚定把 `neutral-bluish-00` 解析成深色档的 `fg` `#D3C6AA`，图标变成 1.18:1 的土黄（2026-11-13 用户反馈「发送和终止的按钮里面的图标变色了」），6 档实测值见 §2l；',
    '23. 问答回复卡的「问题墨」（`src/chat-bubble.js`，常驻、与色彩模式无关）：回复卡是一块强调色表面，问题行不再有单独的底色 —— 它只在墨色上退一档：' +
      '`dt` 用的 `--dsw-alias-label-secondary` 在气泡子树内被重指向「气泡墨色向气泡底移动 6 L*」的取色（`chatBubbleQuestionInk()`，浅色三档 `#e9ecd1` / `#e6e7c5` / `#dbdcb5`，深色三档 `#343d3b` / `#3a4443` / `#404b4a`），' +
      '回答行保持气泡墨色。这就是 DSH 自己的层次（`QuestionReplyView` 的 `dt` 是 `label-secondary`、`dd` 继承气泡墨色）；' +
      '门槛同时卡住这一档的两端：L* 差 ≥ 4（否则两行还是一个声音）、≤ 8（再远就像禁用态）、问题必须比回答淡，并且仍可读 —— 浅色 ≥ 1.65:1（实测 1.70–1.99，light·soft 最紧）、深色 ≥ 4.4:1（AA，实测 4.52–5.59）；6 档实测值见 §2m；',
    '24. 运行中会话标题（`src/running-title.js`，常驻、与色彩模式无关）：命中「行首有 `[data-state="ongoing"]` 且未选中」的会话行标题，静止色是合法 `#RRGGBB` 的**文字绿 `green`**（与工作区目录名同色），扫光带永远朝「背离侧栏画布」的方向走——浅色档把绿压深（`#8DA101` → `#667401`，2.35–2.68 → 4.17–4.76:1），深色档把绿提亮（`#A7C080` → `#D3E0C0`，5.00–6.17 → 7.24–8.94:1）；门槛除两档静止 / 光带下限（2.3 / 4.1、4.5 / 7.0）外，还钉住「光带在 CIE L* 上比静止绿离侧栏更远」与「hover 叠加底上的光带不低于静止绿」两条方向不变量——第一版在浅色档刷的是白光（1.29–1.46:1），被用户退回「白光会让文字看不清楚」，6 档实测值见 §2n；',
    '25. 运行中会话 spinner（`src/running-spinner.js`，常驻、与色彩模式无关）：同一批「行首有 `[data-state="ongoing"]` 且未选中」的行，行首那圈 `StateDot` 从 DSH 的 `label-tertiary` 灰改成合法 `#RRGGBB` 的**文字绿 `green`**（与标题 / 目录名同色），只写 `color`，环宽 / 虚线 / 动画仍归 DSH；门槛除沿用该绿的实测下限（浅色 2.3、深色 4.5，实测 2.35–2.68 / 5.00–6.17）外，还钉住「不得比它替换掉的中性灰更弱」（静止与 hover 叠加底上各比一次，容差 0.02）——浅色档实测 2.35–2.68 对中性灰 2.33–2.65，是同对比度下的换色而非可读性取舍；选中行不参与（实色强调底 + 画布墨由 G17 负责），语义状态点也不参与，6 档实测值见 §2o；',
    '26. 气泡内的链接 / 文件引用（`src/chat-bubble.js`，常驻、与色彩模式无关）：DSH 把文件引用渲染成 `ReferenceChip appearance="file"`，其按钮同时带 markdown 的 `_fileMention` 类，于是拿到画布链接蓝 `--dsw-alias-link`（`fg.blue`），压在气泡上只有 2.50–2.82:1（浅色纸面）/ 1.09:1（深色强调绿）；2026-12-02 起两种 scheme 都用**同一张奶油纸片胶囊**：`bg0`/奶油底 + 加深海洋蓝 `#266D94`（浅色 5.49 / 5.27 / 4.74:1，深色 5.49:1）+ 1px 蓝调内描边、6px 圆角、无下划线，气泡作用域另把 `--dsw-alias-link` 重指向各自的可读锚点墨（浅色 `#266D94`、深色 `#204A5A` 4.80:1）；门槛要求胶囊字 ≥ 4.5:1、胶囊对气泡底在 1.05–1.5 之间（浅色档；深色档的绿底把同一张纸抬到 1.93，该档上限记 2.0）、且画布蓝本身仍不达标（否则这层 override 已多余，调色板变动时要报警）；6 档实测值见 §2p；',
    '27. 浮动通知条（`src/tokens.js` 的 `toast-*`，常驻、与色彩模式无关）：DSH 原生把 `toast-bg` / `toast-label` / `toast-action` 全解析到反色 static —— 两个 scheme 都是深色块、动作链接是品牌蓝 `var(--dsw-static-deepseek-400)`，2026-11-25 用户报告「浅色模式下弹出来的这个框也是深色模式的效果」+「蓝色的强调文字应该用绿色」；浅色档改为与菜单 / 浅色悬停卡同一档浮动纸面 `surface(p, 2)`（`#fcf8eb` / `#faf3df` / `#f0e7d0`）+ 方案主墨，深色档保持 `bgDim` + 主墨，动作与成功图标共用文字绿 `green`；门槛：标签墨 ≥ 4.5:1、动作墨必须等于成功图标绿并且不再等于画布链接蓝、浅色动作 ≥ 2.3:1（调色板绿字在奶油底上的上限，与 G18 / G24 / G25 同档）、深色动作 ≥ 4.5:1，6 档实测值见 §2q；',
    '28. 气泡内的引用容器（`src/chat-bubble.js`，常驻、与色彩模式无关）：DSH 把引用渲染成 `QuotePreview`（`[data-quote-preview]`，“ 引号 + 截断引文），文字色取 `--dsw-alias-state-business-primary`；气泡作用域为了会话引用 chip 可读已把该 token 重指向气泡墨色，于是引文和正文同色（2026-11-25 用户报告「现在效果变成了都是同一颜色」）。2026-12-02 两轮后统一成「阶梯表面 + 左右各一道 2.5px 竖线 + 问题墨」：浅色是深绿凹槽（`fill` → `statusline1` 14%，竖线取 `statusline1`，引文 3.31–3.41:1、门槛 2.8，刻意退居二线）；深色是提亮纸片（`fill` → 暖奶油 `fg` 42%，竖线取气泡墨色，引文 4.86–6.01:1，AA）；门槛要求表面与气泡底在 1.05–1.5 之间（不得变成第二块强调底）、两根竖线都在且对表面 ≥ 1.5:1，6 档实测值见 §2r；',
    '29. 问答回复卡的内嵌纸片（`src/chat-bubble.js`，常驻、与色彩模式无关）：2026-12-07 用户选定 Gemini 方案 A「内嵌纸片回执」，每对 `dl > div` 问答装进一张小卡（浅色：浅绿纸气泡里的奶油画布纸 1.13–1.16:1 + 绿边；深色当时是强调绿气泡里的深绿纸片）。' +
      '2026-12-08 用户又选定 Gemini 深色实验室的方案 C「深潭冰川青蓝」：只有深色档变化 —— 问答回复气泡的外框离开强调绿、换成低饱和暗苔绿（`#7F956B` / `#768B63` / `#6D825B`，对画布 3.43 / 3.35 / 3.28:1），卡面换成钉住的冰川蓝纸片（`#3C5461` / `#364C58` / `#30444F`，对框 2.42:1），' +
      '问题用冰白 `#D6E4EA`（6.13–7.82:1）、回答用草甸绿 `#C7E29E`（5.62–7.17:1）、胶囊暖琥珀 `#E5C787`（对深蓝底 6.43:1）、对勾绿底绿勾；浅色奶油纸片不变。' +
      '这些取值来自 demo 手调、不落在调色板混色上，所以按已评审值钉住并由本门槛反向校验（`CHAT_BUBBLE_DARK_PLAN_C`），边/虚线是 demo 的冰白 14% / 20% 合成实色。' +
      '这撤销了 2026-11-15「一块表面」的结构决定（§46）：当时用户不要第二块底色，本次是用户看过方案后主动选择；G23 继续负责气泡级「更软那支墨」，卡内墨由本条负责。' +
      '门槛：浅色卡面必须是派生值（`bg0`）且对气泡 1.10–1.30；深色卡面必须是 Plan C 钉住值、对框 2.2–2.8、比框暗，框对画布 ≥ 2.5；边框 1.2–1.7、胶囊 / 卡 1.10–1.6、虚线 / 卡 1.35–2.2；' +
      '答案墨浅色 ≥ 8 / 深色 ≥ 5.0，问题墨 ≥ 4.5；浅色保持「问题比答案安静」，深色按方案 C 反转为「冰白问题最亮、草甸回答饱和」，要求两档墨可见分开（≥ 1.05）且问题 L* 更高；对勾按非文本 3:1 校验；6 档实测值见 §2s；',
    '',
    '报告项（不 exit 1，仅低于 1.5 视为映射损坏）：上游 Everforest 的 muted 色对比度有意偏低（Enchanted 亦如此），下表给出数值与 native DSH 参考值对照。',
    '',
    '## 2. 硬门槛明细（6 档）',
    '',
    '| 变体 | label-primary / bg-base | / bg-layer-1 | / bg-layer-2 | shiki fg / bg | 品牌前景 / 品牌底 | 结果 |',
    '|---|---:|---:|---:|---:|---:|---|'
  )
  for (const row of gateRows) {
    const ok =
      row.primary >= PRIMARY_THRESHOLD &&
      row.layer1 >= PRIMARY_THRESHOLD &&
      row.layer2 >= PRIMARY_THRESHOLD &&
      row.shiki >= PRIMARY_THRESHOLD &&
      row.brand >= BRAND_FOREGROUND_THRESHOLD &&
      row.labelDiffers
    push(
      `| ${row.variant} | ${format(row.primary)} | ${format(row.layer1)} | ${format(row.layer2)} | ${format(row.shiki)} | ${format(row.brand)} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '## 2b. 反色前景真实配对（硬门槛）',
    '',
    '`--dsw-alias-label-primary-inverted` 在 DSH 0.2.1-rc.2 / rc.3 中不是 toast/tooltip 深色底的文字色，而是与 `label-primary` / `button-contrast-fill` 配对的「对比墨色」（安装包 CSS：侧栏 build 徽标、附件删除按钮、brand wordmark 在当前 ink 上的反色镂空）。实现按真实配对硬门槛：',
    '',
    '| 真实配对 | light-hard | light-medium | light-soft | dark-hard | dark-medium | dark-soft | 阈值 | 结果 |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---|'
  )
  for (const row of invertedRows) {
    const cells = VARIANTS.map((variant) => {
      const ratio = row.ratios[variant]
      return `${format(ratio)} ${pass(ratio >= row.threshold)}`
    })
    const ok = VARIANTS.every((variant) => row.ratios[variant] >= row.threshold)
    push(`| ${row.label} | ${cells.join(' | ')} | ${row.threshold} | ${pass(ok)} |`)
  }
  push(
    '',
    '## 2c. 侧栏边界（硬门槛）',
    '',
    'DSH 的 Windows 外壳把标题栏条、侧栏列以及内容卡背后的 frame 都画成 `--dsw-specific-sidebar-fill`，' +
      '内容卡本身是 `--dsw-alias-bg-base`（`bg0`）+ 16px 左上圆角（`ui-layout` 的 `AppFrame.module.css`）。' +
      '两者取值相同时整条边界消失 —— 这正是 0.1.1 视觉走查报告的「Everforest 全屏一个颜色」。' +
      `实现把侧栏定为从 \`bg0\` 向 \`bg1\` 混合 80%（` +
      'light 更深、dark 更浅，方向与 native 侧栏一致）并经对比度守卫；本门槛确保它不会退回 `bg0`：',
    '',
    `| 变体 | sidebar-fill | bg-base | 边界对比度 | 阈值 | 结果 |`,
    '|---|---|---|---:|---:|---|',
  )
  for (const row of gateRows) {
    push(
      `| ${row.variant} | \`${row.sidebar}\` | \`${row.base}\` | ${format(row.sidebarBoundary)} | ${SIDEBAR_BOUNDARY_MIN} | ${pass(row.sidebarBoundary >= SIDEBAR_BOUNDARY_MIN)} |`,
    )
  }
  push(
    '',
    '对照：DSH native light 侧栏 `#f9fafb` / 内容 `#fff` ≈ 1.045，native dark `#1b1b1c` / `#151517` ≈ 1.060，' +
      '所以 1.03–1.12 的边界与 native 观感同级（light·soft 受正文 4.5:1 上限约束，取守卫后的最大步长）。' +
      '侧栏上的正文可读性见 §3 第一行（`--dsw-specific-sidebar-fill` 已纳入文本承载表面）。',
  )
  push(
    '',
    '## 2d. 聊天气泡边界（硬门槛）',
    '',
    'DSH 用 `--dsw-specific-bubble` 画用户消息气泡（`MessageItem.module.css`：`.bubble { background: var(--dsw-specific-bubble) }`），' +
      '文字继承 `label-primary`。旧映射取 `surface(p, 1)`，light 下得到 `#FDFAEE` 对画布 `#FFFBEF` 只有 1.02:1，' +
      '与背景融为一体（2026-10-19 走查）。2026-11-08 气泡配色评审（六方案 demo，用户选 light「苔纸」/ dark「只换字色」）后，' +
      'light 改为 palette `bg_green` 向 `bg5` 22% 的**苔纸**，并按 `label-primary` 4.5:1 守卫：hard 保持 `#e7ead0`（4.54:1）、' +
      'medium 微提亮到 `#e7e9cd`（4.50:1）；light·soft 的画布已无正文余量，走「抬起」方向——白 → 同一苔纸 40% 的淡苔纸' +
      '（`#f1f2e5`，文字 4.94:1，对画布 1.06:1，阈值仍为 1.05，由苔绿 vs 暖奶油的色相差异承担）。气泡字色另由常驻样式表改成派生墨' +
      '（`src/chat-bubble.js`，见 §6.8），token 回落的 `label-primary` 仍满足 AA。2026-11-10 用户要求气泡直接沿用侧栏选中行的绿底，' +
      '先深色、随后浅色（原话：深色「试试直接改成侧边栏选中那种绿色和文字颜色」/ 浅色「浅色气泡的也和侧边栏颜色保持一致」）。该绿底不进 token 层' +
      '（浅色奶油墨回落在 `#93B259` 上只有约 2.0:1，深色淡鼠尾草回落在 `#A7C080` 上也只有约 2.0:1），而由同一张常驻样式表绘制 `statusline1` 底 + 画布墨 ' +
      '`bg0`（深色 6.88 / 6.23 / 5.62:1；浅色 2.32 / 2.22 / 2.00:1，见 §2i / §6.8）。' +
      '2026-11-10 曾把浅色字改成派生深墨 `#2F3B33`（4.88:1）又按用户要求换回奶油白（「文字还是换回白色吧」）；' +
      '2026-11-15：DSH 的问答回复卡（`QuestionReplyView`）在同一个 `UserMessageBubble` 图元外面套自己的 `row` / `bubbleWidth`，' +
      '并不在 `_userStack` 里，因此原来的锚点漏掉了它，卡片仍显示 token 的苔纸底——用户走查「回答问题过后的聊天气泡，颜色为什么是这样」。' +
      '常驻样式表改为三条锚点（用户消息行 / 问答复卡 / `/goal` 命令回显）各带一次作用域，并把卡内问题行的 `label-secondary` 一并重新上色（见 §35、§6.8）；' +
      '2026-11-15 同日第二次走查又补了一处：锚点排除复卡的 `_bubbleWidth` 包装盒（否则绿底画在方角外盒上、20px 圆角消失）；' +
      '复卡的问题行先试深色底带（`rgba(0,0,0,.1)`），再改「纸条」，随后用户判「不好看」、要求回到单块表面，' +
      '于是纸条与底带一起撤掉，问题行改用「向气泡底移动 6 L* 的问题墨」（见 §2m）；' +
      '2026-12-02（Gemini 方案三，用户拍板）：浅色档放弃 `statusline1` 反白极性——那支绿在中明度死区，奶油字只有 2.00–2.32:1，' +
      '引用与文件名只能靠压深到近黑来区分（用户原话「墨黑色看着是有点怪」）。浅色气泡改为 palette 派生的**浅绿纸面**' +
      '（`bg_green` 向 `statusline1` 10%：`#e9eecc` / `#e7ebc6` / `#dde1ba`）+ 原生石板灰墨 `fg`，' +
      'light·soft 的 canvas 已无对比余量，墨色向 `#2B3339` 守卫 11%（`#57646c`，4.52:1），hard / medium 保持 `#5C6A72`（4.67 / 4.55:1）；' +
      '深色三档维持 2026-11-10 的强调绿 + 画布墨不变。token 仍保留苔纸 / 被守卫的 `bg1` 作为样式表失效时的可读回落；' +
      '下表先测 token 值，再测**实际绘制的 sheet 值**（2026-12-02 新增，G7b）。本门槛确保它不会退回画布：',
    '',
    '| 变体 | bubble（token） | bg-base | 边界对比度 | 阈值 | 结果 |',
    '|---|---|---|---:|---:|---|',
  )
  for (const row of gateRows) {
    push(
      `| ${row.variant} | \`${row.bubble}\` | \`${row.base}\` | ${format(row.bubbleBoundary)} | ${row.bubbleMin} | ${pass(row.bubbleBoundary >= row.bubbleMin)} |`,
    )
  }
  push(
    '',
    '实际绘制值（`src/chat-bubble.js` 的常驻 sheet，G7b）：浅色纸面对画布 1.13–1.16:1，深色强调绿对画布 6.88 / 6.23 / 5.62:1；' +
      '六档绘制墨色对绘制底全部 ≥ 4.5:1 —— 浅色档是这次改动的核心收益（旧浅色对只有 2.0–2.3:1，从未进过 AA）。',
    '',
    '| 变体 | 绘制气泡底 | 绘制墨色 | 底 / bg-base | 字 / 底 | 阈值 | 结果 |',
    '|---|---|---|---:|---:|---:|---|'
  )
  for (const row of bubblePaintedRows) {
    const ok = isHex(row.fill) && row.fill.length === 7 && isHex(row.ink) && row.ink.length === 7 &&
      row.boundary >= row.minimum && row.text >= PRIMARY_THRESHOLD
    push(
      `| ${row.variant} | \`${row.fill}\` | \`${row.ink}\` | ${format(row.boundary)} | ${format(row.text)} | ${row.minimum} / ${PRIMARY_THRESHOLD} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '对照：native light 气泡 `static-deepseek-50 #edf3fe` on `#fff` ≈ 1.08；本实现 light·hard / medium 为 1.16 / 1.14，' +
      'light·soft 为 1.13，dark 6.88 / 6.23 / 5.62（绘制值；token 回落仍走苔纸 / `bg1`）。' +
      '气泡文本对比度见 §3 的 `--dsw-specific-bubble` 行。',
  )
  push(
    '',
    '## 2e. FileDiff 行底文本（硬门槛）',
    '',
    'DSH `FileDiff` 用 `--dsw-alias-file-diff-added/deleted-bg` 画行底、代码文字继承 `label-primary`，所以两者同属文本承载表面。' +
      '默认门槛 4.5:1；**light·soft 例外**：该档代码画布本身已卡在 4.5:1，4.5:1 的行底与画布几乎同色（用户走查「浅色档绿色背景看不出」），' +
      '因此允许行底文字降到 4.1:1 换取可辨识的绿 / 红条（2026-10-21 用户确认取舍，见 §6.3）。',
    '',
    '| token | light-hard | light-medium | light-soft | dark-hard | dark-medium | dark-soft |',
    '|---|---:|---:|---:|---:|---:|---:|'
  )
  for (const name of DIFF_STRIPES) {
    const cells = VARIANTS.map((variant) => {
      const row = diffStripeRows.find((entry) => entry.variant === variant && entry.name === name)
      return `${format(row.ratio)} ${pass(row.ratio >= row.threshold)}`
    })
    push(`| \`${name}\` | ${cells.join(' | ')} |`)
  }
  push(
    '',
    'light·hard / medium / soft 的 added 行底对代码画布明度差约 1.15 / 1.10 / 1.09，deleted 1.14 / 1.11 / 1.10：' +
      '浅色档现在能看出绿 / 红条；dark 行底向画布收 40% 后文字 ≥5.23:1。',
  )
  push(
    '',
    '## 2f. 色彩模式（中彩）角色色值（硬门槛 G9–G16）',
    '',
    '`src/color-mode.js` 在 token 层之上派生一套「中彩」内容角色色，自 2026-10-24 起作为默认功能始终生效（设置页开关已移除）。映射参考 Obsidian **Everforest Enchanted** 的 markdown 配色，按 DSH 渲染器实际存在的元素落地：标题 h1–h6 依次 red → orange → yellow → green → blue → purple；strong / em 紫；行内 code 蓝（落在 DSH 的蓝底 chip 上）；内部文件链接 aqua（外链继续用官方 link token）；删除线与已完成任务淡化；引用块绿色淡底（与引用条同色系）；表格表头绿色带 / 斑马纹 / 行 hover；复选框绿（2026-11-15 起深浅档一致，此前为浅色 aqua / 深色蓝）；列表 marker / 引用条 / 分隔线统一取主题绿（2026-11-15 由 aqua 改，见 §43）；表格列宽提示线取 `headerAqua`（§18 的 2px 装饰线，不参与 G9–G16 文本门槛，由 `tests/color-mode.test.mjs` 钉住对表头色带 ≥ 2.5:1）；会话行保持 0.4.0 的整行实色底，2026-10-24 重制版把行底换成 Everforest palette1 的 `bg_yellow`（待确认 / 待审批；用户反馈红色像报错，当日后续由 `bg_red` 改黄）与 `bg_blue`（已完成；2026-11-08 由 `bg_green` 改回蓝色，绿色让给当前会话行，见 §2g；light·soft 的奶油侧栏没有明度余量，2026-11-15 起改取 `fg.blue` 混入白锚的淡染，同日再按要求加深一档到 `#d4e7f2` / hover `#cee4f1`（4.39 / 4.25:1，该档自己的 4.2 下限，见 §35））、`bg_green`（运行中）与 `bg_red`（报错：DSH `completionFailed` / `[data-state="error"]`；浅色档向 `fg.red` 加深，light·soft 用白锚 `fg.red` 淡染到 4.2 / 4.1 下限），浅色档的黄色再向 `fg.yellow` 加深到 3.5 L* 或 4.5:1 门槛为止（light·soft 的黄色和奶油侧栏同色系、没有色相可用，2026-11-15 起改为沿 `bg_yellow` → `fg.yellow` 加深到该档自己的 4.2 / 4.1 下限，落点 `#f0dfb5` / hover `#efdcad`，见 §37）；深色档因为 palette 的 `bg_yellow` 在浅色墨水下只能读作橄榄灰，改为「亮琥珀底 + 深色对比墨」（`--dsw-alias-label-primary-inverted`，标题 / 尾标 / 状态点一起继承，2026-10-24 第二轮反馈「深色档再亮/更黄一点」）。hover 向对应 `fg` 强调色混 16% 后重新守卫；完成行状态点随之改为蓝色（`fg.blue` 守卫到 3:1），报错行状态点为红色（`fg.red` 守卫到 3:1）。全部由当前变体的 `bg-base` / `sidebar-fill` / `label-primary` / `label-tertiary` / 行内 code chip / 代码块表面和 `fg` 强调色算出：大号标题（h1–h4）与装饰朝 ink 混合到对 `bg-base` 3:1；强调文字对每个可能落到的 markdown 表面 3:1（见门槛 16）；彩色表面把强调色混入底色、权重由 `label-primary` 4.5:1 反推；状态点同时满足 `bg-base` 与 `sidebar-fill` 3:1。元素规则一律以 `html[data-everforest-color-mode="on"]` 开头——该属性恒为 `on`，只作作用域锚点；token 层零差异（与基线一致）。',
    '',
    '角色色值（自定义属性均为 `--everforest-color-<角色>`，6 档）：',
    '',
    '| 角色 | light-hard | light-medium | light-soft | dark-hard | dark-medium | dark-soft |',
    '|---|---|---|---|---|---|---|'
  )
  for (const [role, label] of COLOR_MODE_ROLE_LABELS) {
    const cells = colorModeRows.map((row) => `\`${row.roles[role]}\``)
    push(`| ${label} | ${cells.join(' | ')} |`)
  }
  push(
    '',
    '对比度门槛明细（数值为实际比值，✅/❌ 按阈值判定）：',
    '',
    '| 检查项 | 阈值 | light-hard | light-medium | light-soft | dark-hard | dark-medium | dark-soft | 结果 |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---|'
  )
  for (const [label, key, minimum] of COLOR_MODE_CHECKS) {
    const floorOf = typeof minimum === 'function' ? minimum : () => minimum
    const cells = colorModeRows.map((row) => {
      const floor = floorOf(row.variant)
      return `${format(row.ratios[key])} ${pass(row.ratios[key] >= floor)}`
    })
    const ok = colorModeRows.every((row) => row.ratios[key] >= floorOf(row.variant))
    // One threshold for most rows; the row-done pair carries a per-variant floor.
    const floors = [...new Set(colorModeRows.map((row) => floorOf(row.variant)))]
    const threshold = floors.length === 1 ? String(floors[0]) : floors.join(' / ')
    push(`| ${label} | ${threshold} | ${cells.join(' | ')} | ${pass(ok)} |`)
  }
  push(
    '',
    'G15：以上 6 档 × 31 个角色色值全部是合法 `#RRGGBB`。取值公式与期望值来自 2026-10-23 的中彩样张（`.tmp/color-mode-preview`，不入库）、Enchanted 的 markdown 角色映射与 2026-10-24 的状态行重制（行底取 palette1 的 `bg_yellow` / `bg_blue` / `bg_green` / `bg_red`，浅色档黄色按可见性下限加深，hover 重新守卫；light·soft 的完成行 2026-11-15 起改取 `fg.blue` 的淡染，见 §34；运行中行 2026-12-29 起取 `bg_green`，light·soft 用 `fg.green` 的白色锚淡染，见 §62；报错行取 `bg_red`，light·soft 用 `fg.red` 的白色锚淡染），由 `tests/color-mode.test.mjs` 逐值锁定、本报告逐档把关；色彩模式自 2026-10-24 起默认提供、没有设置开关（0.4.x 的开关已随设置页区块移除）；`html` 上的 `data-everforest-color-mode` 恒为 `on`，仅作作用域锚点，只改 `data-everforest-*` 属性、不写任何 token。faint 直接取该档 `label-tertiary`，是刻意的弱化色（删除线 / 已完成任务），不参与门槛。',
  )
  push(
    '',
    '## 2g. 工作区当前会话行（active-session，硬门槛 G17）',
    '',
    'DSH 把「当前打开的会话」和 hover 画成同一条规则（`ui-workspace` 的 `Rows` 模块：' +
      '`.wnFoaW_sessionRow:hover,.wnFoaW_sessionRow.wnFoaW_selected{background:var(--dsw-alias-interactive-bg-hover)}`），' +
      '而该 token 是半透明叠层（旧版 `bg5` 16%，2026-11-08 A7 起改为 `bg4` 50%）—— 在 Everforest 的压缩 ramp 里对侧栏只有约 2.6 L*，' +
      '深 / 浅两档都很难找到当前会话（2026-10-24 用户反馈）。上游没有独立的「选中行」token，' +
      '`src/active-session.js` 因此用一行常驻规则（`[role="treeitem"][data-row-key^="session:"][aria-selected="true"]`）' +
      '把选中行画成交互强调色 `statusline1` 的**实色**底、文字取方案画布 `bg0`（2026-11-08：按用户要求「不要左边框、不要透明度」；' +
      '同日第三轮用户贴出上游活动 tab 的浅色裁图（底色正是 `statusline1` `#93B259`）并要求「绿色应该是浅绿色」，' +
      '于是选中行与发送按钮统一改用 `statusline1`（下拉选中项同样取它作背景）；目录名称取文字绿 `green`（§2h）：选中块深色 `#A7C080`、浅色 `#93B259`。' +
      '行内自己的 tertiary 灰（状态槽、时间、pin、hover 操作按钮）在实色绿底上只剩 1.2–1.6:1，因此规则把这些子元素**显式**写成画布墨色；' +
      '其中时间嵌在 `rowResting` 单元格内、pin / 操作按钮在 `rowActions` 内，父级自带 `label-tertiary`，`color: inherit` 会被那一层截断。' +
      '2026-11-08 的第一次实现还有一个选择器拼接 bug：每条选择器都被重复拼了作用域前缀（`row row [class*="time"]`），实际只有 `> span` 生效，' +
      '所以时间 / pin / 图标仍不可见（用户反馈「还是看不清楚」）—— 现已改为单一前缀 + 显式墨色，并由 `tests/active-session.test.mjs` 断言「每条选择器只出现一次行锚点」。' +
      '状态点保留语义色（它是独立图形，不是绿底上的文字）；例外是运行中的加载 spinner —— `StateDot(state="ongoing")` 是 `<svg data-state="ongoing">` 的中性灰环（`label-tertiary`，对绿底仅 1.22–1.39:1），' +
      '2026-11-08 第四轮用户反馈「整块高亮的时候，前面这个转圈的图标显示不明显」，墨色选择器因此追加 `[data-state="ongoing"]`、与文字同取画布墨色；`done` / `warning` / `error` 状态点不受影响。' +
      '色彩模式自 2026-11-08 起把「已完成未读」行改回蓝色（§2f，`bg_blue`），绿色专属于「当前会话」；' +
      '其中浅色 soft 档 2026-11-15 起改取 `fg.blue` 混入白锚的淡染，并在同日按要求加深一档（`bg_blue` 在奶油侧栏上会被正文门槛压成近白，见 §34 / §35）；' +
      '该样式常驻、与色彩模式无关（导航可见性，不是内容着色；色彩模式自 2026-10-24 起也没有开关）。',
    '',
    '深色三档的「绿底 + 画布墨」是 WCAG AA 配对（5.62–6.88:1）；浅色三档是上游参考 tab 的同一配对：' +
      '浅色调色板里最亮的墨色是画布 `bg0`，与 `statusline1` 只有 2.00–2.32:1，' +
      '因此 G17 只在深色档要求 ≥ 4.5:1，浅色档保留已记录的 1.95 下限（design §15 / §23）。',
    '',
    '| 变体 | active fill（statusline1） | ink（bg0） | sidebar-fill | L* 步长 | 墨色对比度 | 阈值 | 结果 |',
    '|---|---|---|---|---:|---:|---:|---|'
  )
  for (const row of activeSessionRows) {
    const ok = row.legal && row.ratio >= row.threshold && row.step >= ACTIVE_SESSION_MIN_STEP
    push(
      `| ${row.variant} | \`${row.fill}\` | \`${row.ink}\` | \`${row.sidebar}\` | ${format(row.step)} | ${format(row.ratio)} | ${row.threshold} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '## 2h. 工作区目录名称（workspace-labels，硬门槛 G18）',
    '',
    'DSH 把工作区（项目）行的标题画成 `label-primary`（`ui-workspace` 的 `.projectRow { color: var(--dsw-alias-label-primary) }`，只有活动目录的图标拿到 business 强调色）。' +
      '2026-11-08 用户要求「工作区的每个目录名称也用绿色显示」，`src/workspace-labels.js` 因此把目录名画成该档 **文字绿 `green`**（上游文字绿与选中块背景绿 `statusline1` 的区分在浅色档可见：`#8DA101` vs `#93B259`；深色档同为 `#A7C080`）。' +
      '2026-12-30 侧边工作区调整后，普通目录名回到 DSH 原生 `label-primary`（中性深灰）+ 500 字重，只有当前打开会话的直属工作区及其父工作区（`data-everforest-workspace-current`）用文字绿 + **700 加粗**，并给文件夹图标加 20% 同色填充；折叠状态彩底保留，当前路径在彩底上仍保持绿字 / 绿标（深色折叠「待确认」改用 G30 的受守卫深绿，见 §2t）。' +
      '绿色仍**不做对比度守卫**：浅色档侧栏 2.35–2.68:1、hover 叠加底最弱 2.13:1；深色档静止行 5.00–6.17:1，A7 把 hover 叠加层从 `bg5` 16% 换成 `bg4` 50% 后 hover 行降到 4.01–4.98:1。' +
      '图标是装饰性标记（信息由文字承担），不单独设对比度门槛，沿用下面的文字实测值。' +
      'G18 因此按 scheme + 表面分阈值：深色静止行 ≥4.5:1（AA；静止行掉到 4.5 以下不是 hover 的已记录取舍）、深色 hover 行 ≥4.0:1；浅色静止行 ≥2.3、hover 行固定 2.1 的已记录下限（调色板文字绿的实测下限，hover 叠加底最弱）。',
    '',
    '| 变体 | 目录名称颜色 | 侧栏底 | 侧栏对比度 | hover 叠加底 | hover 对比度 | 阈值（侧栏 / hover） | 结果 |',
    '|---|---|---|---:|---|---:|---:|---|'
  )
  for (const row of workspaceLabelRows) {
    const ok = row.legal && row.sidebarRatio >= row.restingThreshold && row.hoverRatio >= row.hoverThreshold
    push(
      `| ${row.variant} | \`${row.color}\` | \`${row.sidebar}\` | ${format(row.sidebarRatio)} | \`${row.hover}\` | ${format(row.hoverRatio)} | ${row.restingThreshold} / ${row.hoverThreshold} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '## 2i. 下拉选中项（ui-accents，硬门槛 G19）',
    '',
    '2026-11-08 用户要求「模型选择、推理强度、权限等下拉选项打开后，选中的内容文字和勾勾也改为绿色」。' +
      '被命中的表面 DSH 原生是 `label-primary`：下拉选中项是 `[role="menu"]` 里的 `menuitem`（Menu 的 check 选择模式）或 `menuitemradio[aria-checked="true"]`（模型 / 推理强度列表），勾勾是它们的 `check` 子元素。' +
      '`src/ui-accents.js` 用 ARIA 角色 / `aria-checked` 选中这个表面，并按上游「`statusline1` = Menu Selection Background」的语义（A7）改成 `statusline1`（浅色 `#93B259`）**实底** + 方案画布 `bg0` 文字与勾勾。' +
      '同日后续反馈「第一个图中 icon 颜色不对，第二个图中文字的颜色不对」：选中项内的前导图标（`_itemIcon_`，取 `--dsw-alias-menu-icon`）、' +
      '模式选项的标题与说明（`_itemName_` / `_itemDesc_`，取 `label-primary` / `label-caption`）、工作区路径后缀（`pathSuffix`，取 `label-secondary`）' +
      '各自写死颜色 token、不吃父级 `color`，因此在实色绿底上仍留在中性灰；规则改为把这些 token 在选中项子树内一并指向画布墨色（`MENU_INK_TOKENS`），' +
      '对比度数值不变（同一墨色），只是原先漏掉的部件也落到同一配对。' +
      '会话标题（`crumbCurrent`，`ui-conversation` 头部）2026-11-08 曾同样取文字绿 `green`（A7 撤回、复核加回）；2026-11-09 用户要求「标题不需要绿色显示了」，' +
      '该规则已删除，标题回到 DSH 原生 `label-primary`（即本主题的 `fg`）——G19 因此只剩选中项一张表（见 design.md §27）。',
    '',
    '下拉选中项：`statusline1` 实底 + 方案画布 `bg0` 墨色（勾勾、前导图标与选项内的次要文字同墨），并检查实底带相对菜单卡不会被压平。',
    '',
    '| 变体 | 选中底（statusline1） | 墨色（bg0） | 菜单卡表面 | 墨色对比度 | L* 步长 | 墨色阈值 | 结果 |',
    '|---|---|---|---|---:|---:|---:|---|'
  )
  for (const row of uiAccentRows) {
    const ok = row.legal && row.ratio >= row.threshold && row.step >= ACTIVE_SESSION_MIN_STEP
    push(
      `| ${row.variant} | \`${row.fill}\` | \`${row.ink}\` | \`${row.menu}\` | ${format(row.ratio)} | ${format(row.step)} | ${row.threshold} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '墨色在 `statusline1` 上：深色档是 WCAG AA（取画布 `bg0`，5.62–6.88:1），浅色档同取画布 `bg0`（2.00–2.32:1，门槛 1.95 —— 与选中行 / 气泡 / 发送键同一配对）。' +
      'G19 因此两档都按 4.5 阈值，并对菜单卡要求 ≥ 0.02 的 L* 步长（实色绿带不会消失在菜单材质里）。' +
      '会话标题不再参与本门槛：它已回到 DSH 的 `label-primary`，对比度由门槛 1 的 `label-primary` 规则覆盖。',
  )
  push(
    '',
    '## 2j. 插件更新弹窗（plugin-update，硬门槛 G20）',
    '',
    '2026-11-08 用户反馈「更新 dsh-ops」弹窗：步骤文字是蓝色而不是绿色，打勾图标颜色太淡。' +
      'DSH 把步骤行渲染成 `[data-plugin-update] [data-state]`（每行一个 20px 圆点 + 文字），完成态圆点只有 12% 成功绿淡底，步骤文字也不跟随成功色；' +
      '`src/plugin-update.js` 因此把完成步骤的文字改成交互强调色 `statusline1`、失败步骤改成语义红，并把完成圆点与结果大图标改成「`statusline1` 实底 + 画布 `bg0` 墨色」——勾选从淡色细线变成高对比徽标。' +
      '同日追加反馈：浅色模式要用 `#93B259`（与弹窗「完成」按钮同色），因此浅色档从语义绿 `#8DA101` 换成 `statusline1`；深色档两值同为 `#A7C080`，观感不变。' +
      '深色档 `statusline1` 在步骤面板（`bg-module-platform`）上 4.22–5.24:1、实底徽标 5.62–6.88:1；浅色档徽标 2.00–2.32:1（画布 `bg0`，门槛 1.95），绿色步骤文字是 1.95–2.26:1（`#93B259` 绿字压奶油面板），G20 因此按角色分阈值。失败步骤的语义红不设门槛（与其余语义色同一政策，仅报告）：实测 2.66–3.82:1。',
    '',
    '| 变体 | 完成文字绿 | 失败文字红 | 失败文字对比度（仅报告） | 步骤面板 | 文字对比度 | 徽标墨色 | 徽标对比度 | 文字阈值 | 徽标阈值 | 结果 |',
    '|---|---|---|---:|---|---:|---|---:|---:|---:|---|'
  )
  for (const row of pluginUpdateRows) {
    const ok = row.legal && row.textRatio >= row.textThreshold && row.badgeRatio >= row.badgeThreshold
    push(
      `| ${row.variant} | \`${row.green}\` | \`${row.red}\` | ${format(row.redRatio)} | \`${row.surface}\` | ${format(row.textRatio)} | \`${row.ink}\` | ${format(row.badgeRatio)} | ${row.textThreshold} | ${row.badgeThreshold} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '## 2k. 聊天气泡文字选区（chat-bubble，硬门槛 G21）',
    '',
    '2026-11-13 用户报告「浅色状态下选中文字是浅灰色，在绿色气泡中白字和浅灰不容易区分」：' +
      '全局 `src/selection.js` 用各档 `bg_visual` 画选区（浅色三档 `#DED8DB` / `#D9D4D6` / `#CFC9CC`、深色 `#4C3743` / `#543A48` / `#5C3F4F`），' +
      '这套底色是为「深字压浅米」的画布设计的；深色气泡是反过来的「浅字压中绿」，同一底色配原来的字色就失效了（深色气泡字在深梅色选区上只有 1.22–1.27:1）。' +
      '第一版给气泡单独换了一套选区底色；同日用户要求「保持勾选颜色各处都统一」，于是改为**只改选中文字颜色**（方案 C 的墨色），' +
      '选区底色仍是全局 `bg_visual`：浅色选中文字 `#2F3B33`（深松墨，对浅色选区带 7.09–8.33:1）、' +
      '深色选中文字 `#FFFBEF`（奶油，对深梅色选区 8.91–10.49:1）。' +
      '2026-12-02 浅色气泡改为浅绿纸面上原生石板灰墨后，气泡自带字色在选区带上只有 3.98:1（仍不足 AA），所以这条只改字色的规则继续保留；' +
      '规则是气泡作用域的 `::selection`，只覆盖 `color`；画布 / 代码块 / 侧栏仍由全局表的 `color: inherit` 保留各自原色。',
    '',
    '| 变体 | 选区底色（全局 bg_visual） | 选中文字 | 气泡底 | 文字对比度 | 选区 vs 气泡底 | 文字阈值 | 结果 |',
    '|---|---|---|---|---:|---:|---:|---|'
  )
  for (const row of bubbleSelectionRows) {
    const ok = row.legal &&
      row.textRatio >= BUBBLE_SELECTION_TEXT_CONTRAST &&
      row.bandRatio >= BUBBLE_SELECTION_BAND_MIN_CONTRAST[row.scheme]
    push(
      `| ${row.variant} | \`${row.band}\` | \`${row.ink}\` | \`${row.fill}\` | ${format(row.textRatio)} | ${format(row.bandRatio)} | ${BUBBLE_SELECTION_TEXT_CONTRAST} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '浅色档全局选区带对浅绿纸面气泡只有 1.17–1.21:1（light·hard 最浅、为下限）—— 这是「各处同色」的既有代价，用户明确选择保留；' +
      '可读性由深松墨 7.09–8.33:1 承担（气泡自带石板灰只有 3.98:1）。深色档选区带对气泡 4.61–5.42:1，奶油字 8.91–10.49:1。' +
      'G21 因此要求：选中文字 ≥4.5:1、选区带对气泡底 ≥1.10:1（浅色，带没有消失）/ ≥4.5:1（深色）。气泡之外的选区文字颜色不变（`color: inherit`）。',
  )
  push(
    '',
    '## 2l. 发送 / 终止按钮图标（composer on-color，硬门槛 G22）',
    '',
    '2026-11-13 用户反馈「黑夜模式…发送和终止的按钮里面的图标变色了，帮我还是改成白色」；截图取色实测图标是 `#D3C6AA`（深色档的 `label-primary` / `fg`），对绿底 `#A7C080` 只有 1.18:1 —— 几乎看不见。' +
      '成因在上游 token 契约：DSH 0.2.2-rc.2 把 composer 主按钮（发送箭头与终止方块共用同一圆钮）的图标色改成 `--dsw-alias-label-on-color`，' +
      '`ui-conversation` 的 `InputBar.module.css` 注释写明「the arrow stays white on the blue fill in both themes」，上游声明值为 `var(--dsw-static-neutral-bluish-00)`。' +
      '本层原先把这条归入「继承」，但 static 层的亮度锚定会把 `neutral-bluish-00`（白端）映射到各 scheme 的最亮墨：light 是画布 `bg0`、深色档是 `fg` `#D3C6AA`，于是图标跟着主题字色变成土黄。' +
      '修法：`--dsw-alias-label-on-color` 改为显式 token，两种 scheme 都取 DSH 的字面白 `#FFFFFF`，并从 `INHERITED_TOKEN_NAMES` 移除（继承 19 → 18、显式 225 → 226）。' +
      '它不进调色板、不随档位变化 —— 「饱和实底上的白墨」是 DSH 的语义常量（与遮罩色同样保留字面值），不是背景 / 前景色阶的一档。' +
      '白字对强调绿只有 2.00–2.40:1，低于 3:1 的图形门槛，但这是 DSH 原生配对（native 白字压品牌蓝同样约 2:1，按钮靠实底色块与留白辨识），也是用户明确要求的颜色；G22 只钉「字面白 + ≥ 1.9」以防图标再次退回主题色。',
    '',
    '| 变体 | 图标墨色 | 发送底（button-info-fill） | 对实底对比度 | hover 底 | 对 hover 对比度 | 阈值 | 结果 |',
    '|---|---|---|---:|---|---:|---:|---|'
  )
  for (const row of onColorRows) {
    const ok = row.legal && row.ink === '#FFFFFF' && row.ratio >= ON_COLOR_INK_THRESHOLD && row.hoverRatio >= ON_COLOR_INK_THRESHOLD
    push(
      `| ${row.variant} | \`${row.ink}\` | \`${row.fill}\` | ${format(row.ratio)} | \`${row.hover}\` | ${format(row.hoverRatio)} | ${ON_COLOR_INK_THRESHOLD} | ${pass(ok)} |`
    )
  }
  push(
    '',
    'light 实底 2.40 / hover 2.03–2.10；dark 实底 2.00 / hover 1.94（hover 把强调色向亮端提 18%，两种 scheme 都略降）。' +
      '图标在输入为空 / 发送中时还会叠加 DSH 自己的 `opacity: 0.4`（禁用态），那是上游行为，不在本门槛覆盖范围内。',
  )
  push(
    '',
    '## 2m. 问答回复卡的问题墨（chat-bubble question ink，硬门槛 G23）',
    '',
    'DSH 的问答回复卡（`QuestionReplyView`）把一次 `ask_user_question` 的所有问答放在同一个用户气泡里：`dl > div×N`，每对 `dt`（问题）+ `dd`（回答）。' +
      '2026-11-15 用户先是要求「给问题和回答分成两个颜色」，四轮之后落成「问题块压一块浅色纸条」；随后用户回看裁图判「不好看」，' +
      '原话「不想要两个不同颜色的块来做显示，参考默认主题」，问题改用浅一点的文字弱化。' +
      '所以纸条（浅色 `bg_green`、深色提亮橄榄 `#5D6E56`）连同它的几何一起撤掉，卡片回到一块强调色表面，' +
      '层次改由墨色承担：气泡子树内的 `--dsw-alias-label-secondary` 重指向 `chatBubbleQuestionInk()` —— 气泡墨色向气泡底移动 6 L*（浅色变深、深色变亮，方向永远是「更软」），' +
      '回答行保持气泡墨色，与 DSH 原生卡片（`dt` = `label-secondary`、`dd` = 气泡墨色）同一套层次。' +
      '为什么不按对比度定档：浅色三档在 `statusline1` 上只有 2.00–2.32:1 这点余量，按比例压会直接糊进绿底，按亮度差才既看得见又不抢回答。' +
      '2026-12-07 起问答回复卡改用方案 A 的内嵌纸片（§2s / G29），卡内问题行由 G29 的专用墨负责；2026-12-08 深色档再改按方案 C「深潭冰川青蓝」（仍由 §2s / G29 管）；' +
      '本节的门槛继续钉气泡级那支「更软一档」的墨 —— 浅色档的引用容器仍用它，卡片子树内的 `label-secondary` 也仍以它兜底。',
    '',
    '| 变体 | 问题墨色 | 回答墨色 | 气泡底（绘制值） | 问题 / 气泡底 | 回答 / 气泡底 | L* 差 | 阈值（L* / 对比度） | 结果 |',
    '|---|---|---|---|---:|---:|---:|---:|---|'
  )
  for (const row of questionInkRows) {
    const ok = row.step >= QUESTION_INK_MIN_STEP && row.step <= QUESTION_INK_MAX_STEP &&
      row.questionRatio < row.answerRatio && row.questionRatio >= row.floor
    push(
      `| ${row.variant} | \`${row.question}\` | \`${row.ink}\` | \`${row.fill}\` | ${format(row.questionRatio)} | ${format(row.answerRatio)} | ${row.step.toFixed(1)} | ${QUESTION_INK_MIN_STEP}–${QUESTION_INK_MAX_STEP} / ${row.floor} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '浅色三档 3.71 / 3.66 / 3.58:1、深色三档 5.59 / 5.03 / 4.52:1；六档的亮度差都是 6.0–6.4 L*（取色按 1% 步进走，落在 6 以上的第一格）。' +
      '浅色档这组数字在 2026-12-02 之前只有 1.99 / 1.90 / 1.70 —— 那是「奶油字压中绿」的已记录上限（§2i），现在浅绿纸面把问题墨抬到 3.5 以上，' +
      '问题行仍然是比回答更软的一档（同色相、只退 6 L*），只是不再逼近不可读；light·soft 的 3.58 是本组下限，也在门槛（3.5）之内。' +
      '深色档仍全部满足 AA（≥ 4.52），所以深色一侧既分得出层次、又不牺牲可读性。',
  )
  push(
    '',
    '## 2n. 运行中会话标题（running-title，硬门槛 G24）',
    '',
    'DSH 的侧栏会话行在「运行中」时行首渲染 `StateDot(state="ongoing")`（`<svg data-state="ongoing">` 的灰色转圈），标题本身只是 `label-primary`。' +
      '2026-11-15 用户要求「给正在进行中的对话的左侧工作区里面的对话标题增加一下样式，文字颜色改为主题绿，并且带有光影动画」，' +
      '先出 A–F 六档对比 demo（常亮 / 单道扫光 / 宽光呼吸 / 明暗呼吸 / 双道流光 / 反方向），用户选了 B 并补一句「浅色模式的需要调整一下，白光会让文字看不清楚」。' +
      '最终规则：标题取与目录名相同的文字绿 `green`，叠一条 260% 宽的绿色渐变、用 `background-clip: text` 裁进字形，光带在一轮 2.4s 里用 45%（约 1.08s）从左扫到右、其余时间停在视野外；' +
      '选中行不参与（它已是 `statusline1` 实底 + 画布墨，绿字压上去看不见）。',
    '',
    '| 变体 | 静止绿 | 光带 | 侧栏底 | 静止 / 侧栏 | 光带 / 侧栏 | 光带 / hover | 阈值（静止 / 光带） | 结果 |',
    '|---|---|---|---:|---:|---:|---:|---:|---|'
  )
  for (const row of runningTitleRows) {
    const ok = row.restingRatio >= row.restingFloor && row.bandRatio >= row.bandFloor &&
      row.bandStep > row.restStep && row.bandHoverRatio >= row.restingRatio
    push(
      `| ${row.variant} | \`${row.rest}\` | \`${row.band}\` | \`${row.sidebar}\` | ${format(row.restingRatio)} | ${format(row.bandRatio)} | ${format(row.bandHoverRatio)} | ${row.restingFloor} / ${row.bandFloor} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '光带方向是这道门槛的重点：浅色档把绿压深（影带）、深色档把绿提亮（亮带），两个方向都让局部**比静止时更清楚**；' +
      '第一版浅色档刷的是白光（绿提亮到近白，峰值 1.29–1.46:1），字被打掉，用户原话「白光会让文字看不清楚」。' +
      'hover 叠加底上光带仍不低于静止绿本身，所以行被悬停时也不会掉档；' +
      '`text-shadow` 辉光方案被排除——会话标题是 20px 高、`overflow: hidden` 的裁切盒，阴影上下会被切掉一截，光影因此做在字形内部（`background-clip: text`）。',
  )
  push(
    '',
    '## 2o. 运行中会话 spinner（running-spinner，硬门槛 G25）',
    '',
    '同一批「运行中、未选中」的会话行，行首那圈环是 ui-primitives 的 `StateDot(state="ongoing")`（`<svg data-state="ongoing">`，' +
      '两个 `circle` 都用 `stroke: currentColor`，轨道 `opacity: .25`、圆弧是走动的虚线），DSH 在 `<svg>` 上只写了一句 ' +
      '`color: var(--dsw-alias-label-tertiary)`。2026-11-18 用户裁图要求「没有选中，正在进行的对话，前面的转圈的 icon，帮我改成主题绿色试试，dark 和 light 都改」——' +
      '标题已是文字绿 + 扫光（§2n），行首这圈灰是整行最后一块中性色。',
    '',
    '实现只写 `color`：环色取与标题相同的**文字绿 `green`**（环宽 / 虚线 / 1.5s 动画仍归 DSH，样式表不碰 stroke 与几何）。' +
      '为什么不是更亮的 `statusline1`：那是选中 / 强调**表面**的角色（§2g / §23），浅色档 `#93B259` 在奶油侧栏上只有 1.94–2.21:1，比文字绿更弱；' +
      '文字绿则与标题、目录名同色，一行读起来是一支绿。选中行不参与（实色强调底上的整槽已由 G17 改成画布墨），语义状态点（`warning` / `done` / `error`）也不参与。',
    '',
    '| 变体 | 环色 | 替换前中性灰 | 侧栏底 | 环 / 侧栏 | 中性灰 / 侧栏 | hover 上环 / 中性灰 | 阈值 | 结果 |',
    '|---|---|---|---:|---:|---:|---:|---:|---|'
  )
  for (const row of runningSpinnerRows) {
    const ok = row.ratio >= row.floor &&
      row.ratio + RUNNING_SPINNER_NEUTRAL_TOLERANCE >= row.neutralRatio &&
      row.hoverRatio + RUNNING_SPINNER_NEUTRAL_TOLERANCE >= row.neutralHoverRatio
    push(
      `| ${row.variant} | \`${row.ink}\` | \`${row.neutral}\` | \`${row.sidebar}\` | ${format(row.ratio)} | ${format(row.neutralRatio)} | ${format(row.hoverRatio)} / ${format(row.neutralHoverRatio)} | ${row.floor} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '关键是这道门槛不只卡「环要够清楚」，还卡「不能比它替换掉的中性灰更弱」：浅色三档新环 2.68 / 2.56 / 2.35:1，' +
      '对旧灰 2.65 / 2.54 / 2.33:1 是**同对比度下的换色**（差 0.01–0.03，容差 0.02）；深色三档 6.17 / 5.56 / 5.00:1 比旧灰 4.19 / 3.77 / 3.39:1 明显更亮。' +
      '所以这一步没有拿可读性换颜色 —— 浅色档仍然停在调色板上限（与目录名、运行中标题同一档，2.35–2.68 的已记录取舍），' +
      '只是把「中性」换成了这支绿。hover 叠加底上的两组数值同时成立，行被悬停时也不会掉档。',
  )
  push(
    '',
    '## 2p. 气泡内的链接 / 文件引用（chat-bubble file reference，硬门槛 G26）',
    '',
    '2026-11-19 用户裁图报告「这个蓝色的文件链接在气泡聊天中显示的很不清晰」：截图里的用户消息是一条带 `@` 文件引用的 `@.gitignore test`，' +
      'DSH 把文件引用渲染成 `ReferenceChip appearance="file"`，并且带上 markdown 模块的 `_fileMention` 类——' +
      '`._fileMention{color:var(--dsw-alias-link)}` 与 `._refChip{color:var(--dsw-alias-state-business-primary)}` 同为单类选择器，前者在后、胜出，' +
      '于是这颗芯片拿到的是画布链接蓝 `fg.blue`（浅色 `#3A94C5`、深色 `#7FBBB3`）。这套蓝是给奶油 / 深色画布配的，' +
      '压在当时深色强调绿气泡上只有 1.09:1，压在 2026-12-02 的浅色纸面上也只有 2.50–2.82:1。',
    '',
    '深色档 2026-12-02 第二阶段先照搬过同一张奶油纸片胶囊，但用户看到实机后否掉了（「这深色模式的效果不太行」）：' +
      '那张奶油等于**浅色**画布 `bg0`，贴在深色强调绿上就是一块白贴纸（对气泡 1.93:1）。第三轮（Gemini 方向 1）改成**各自镂空自己的画布**：' +
      '浅色保留 `bg0` 奶油纸片 + 加深海洋蓝 `#266D94`（5.49 / 5.27 / 4.74:1），深色改成 `bg0` 向 `bg_blue` 混 30% 的暗画布洞 + palette 蓝 `#7FBBB3`' +
      '（5.61 / 5.13 / 4.61:1），图标取 palette aqua `#83C092`（4.73–5.76:1）；两者都是 1px 蓝调内描边、6px 圆角、无下划线。' +
      '深色胶囊对气泡 6.10 / 5.57 / 5.01:1，是真正的「暗窗」层级，不会再被读成第二块浅色强调底。深色的 `--dsw-alias-link` 仍重指向 2026-11-19 的加深蓝 `#204A5A`（4.80:1），' +
      '只服务防御性锚点；作用域只有气泡：助手 markdown 里的文件链接继续走色彩模式的 aqua。',
    '',
    '| 变体 | 文件芯片底 | 芯片墨 | 图标墨 | 字 / 底 | 底 / 气泡底 | 画布蓝 / 气泡底 | 阈值 | 结果 |',
    '|---|---|---|---|---:|---:|---:|---:|---|'
  )
  for (const row of bubbleLinkRows) {
    const expectedInk = row.scheme === 'light' ? CHAT_BUBBLE_LIGHT_CHIP_INK : CHAT_BUBBLE_DARK_CHIP_INK
    const expectedIcon = row.scheme === 'light' ? CHAT_BUBBLE_LIGHT_CHIP_INK : CHAT_BUBBLE_DARK_CHIP_ICON
    const stepOk = row.scheme === 'light'
      ? row.chipStep >= BUBBLE_FILE_LIGHT_CHIP_MIN && row.chipStep < BUBBLE_FILE_LIGHT_CHIP_MAX
      : row.chipStep >= BUBBLE_FILE_DARK_HOLE_MIN
    const ok = LEGAL_ROLE_COLOR.test(row.ink) && LEGAL_ROLE_COLOR.test(row.surface) && LEGAL_ROLE_COLOR.test(row.canvas) &&
      row.ink === expectedInk &&
      row.icon === expectedIcon &&
      row.textRatio >= BUBBLE_FILE_TEXT_CONTRAST &&
      stepOk &&
      row.canvasRatio < BUBBLE_FILE_TEXT_CONTRAST
    const threshold = row.scheme === 'light'
      ? `${BUBBLE_FILE_TEXT_CONTRAST}；纸片 ${BUBBLE_FILE_LIGHT_CHIP_MIN}–${BUBBLE_FILE_LIGHT_CHIP_MAX}`
      : `${BUBBLE_FILE_TEXT_CONTRAST}；暗窗 ≥ ${BUBBLE_FILE_DARK_HOLE_MIN}`
    push(
      `| ${row.variant} | \`${row.surface}\` | \`${row.ink}\` | \`${row.icon}\` | ${format(row.textRatio)} | ${format(row.chipStep)} | ${format(row.canvasRatio)} | ${threshold} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '浅色三档胶囊字 5.49 / 5.27 / 4.74:1、胶囊对气泡底 1.16 / 1.14 / 1.13:1（纸片层级，不许过 1.5 变成第二块强调底）；' +
      '深色三档胶囊字 5.61 / 5.13 / 4.61:1、胶囊对气泡底 6.10 / 5.57 / 5.01:1（暗窗层级，门槛要求 ≥4.5，任何退回奶油/浅纸片的改动都会先在这里失败）。'
      + '全档同时要求画布蓝本身仍不达标 —— 如果哪天调色板把 `fg.blue` 抬到能在气泡上直接读，胶囊这层 override 就成了多余的一层，'
      + '门槛会先报警，而不是悄悄留下两个蓝。',
  )
  push(
    '',
    '## 2q. 浮动通知条（toast，硬门槛 G27）',
    '',
    'DSH 的共享通知条（`ui-workspace` 的 toast 工厂 → `ui-primitives` 的 `Toast`）只有三块颜色：' +
      '`._toast_af3m1_6{background:var(--dsw-alias-toast-bg);color:var(--dsw-alias-toast-label)}`、' +
      '`._action_af3m1_55{color:var(--dsw-alias-toast-action)}`，成功态图标取 `--dsw-alias-state-success-primary`。' +
      '上游把这组 token 全声明成反色 static 的引用：`toast-bg` = `bluish-800`（light）/ `bluish-750`（dark）、`toast-label` 恒为 `bluish-00`、' +
      '`toast-action` = `deepseek-400`（品牌蓝）。所以原生通知条在两个 scheme 下都是**深色块 + 蓝链接**；' +
      '本层此前按「继承」处理，2026-11-25 用户归档会话后看到的就是这块深色块（原话「浅色模式下弹出来的这个框也是深色模式的效果」）配一段蓝字' +
      '（「蓝色的强调文字应该用绿色」）。',
    '',
    '做法与同日的浅色悬停卡（§53）同一条思路，但只落在 token 层：浅色档的表面取 `surface(p, 2)`（与菜单、tip、设置卡、浅色悬停卡同一档浮动纸面），' +
      '字色取方案主墨 `fg`，动作改为文字绿 `green`（与成功图标、目录名、运行中标题同一支绿）；深色档表面保持 `bgDim`、字色保持 `fg`，动作同样换成这支绿。' +
      '边缘仍由 DSH 自己的 `shadow-lv3`（1px 描边 + 32px 柔光）承担，不加选择器、不写 `!important`。',
    '',
    '| 变体 | 通知底 | 标签墨 | 标签 / 底 | 动作墨 | 动作 / 底 | 动作阈值 | 结果 |',
    '|---|---|---|---:|---|---:|---:|---|'
  )
  for (const row of toastRows) {
    const ok = LEGAL_ROLE_COLOR.test(row.surface) && LEGAL_ROLE_COLOR.test(row.ink) && LEGAL_ROLE_COLOR.test(row.action) &&
      row.labelRatio >= TOAST_LABEL_CONTRAST &&
      row.actionRatio >= row.floor &&
      row.action.toLowerCase() === row.success.toLowerCase()
    push(
      `| ${row.variant} | \`${row.surface}\` | \`${row.ink}\` | ${format(row.labelRatio)} | \`${row.action}\` | ${format(row.actionRatio)} | ${row.floor} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '浅色三档的标签墨 5.26 / 5.04 / 4.53:1 全部过 AA（与浅色悬停卡同一组纸面值），动作绿 2.73 / 2.62 / 2.36:1 —— ' +
      '这是调色板里唯一的文字绿在奶油底上的上限，与目录名、运行中标题 / spinner 的已记录 2.3 档取同一个下限，' +
      '不再像画布链接蓝那样与主题脱节；深色三档的标签墨 9.39 / 8.62 / 7.83:1、动作 7.93 / 7.28 / 6.61:1 都在 AA 以上。' +
      '门槛额外钉住「动作墨 == 成功图标绿」：通知条里只允许出现一支绿，调色板若把两者拆开就会先失败，' +
      '而不是让勾和链接在同一个框里显示两种绿；同时钉住动作不再等于画布链接蓝，防止退回上游的 `deepseek-400`。',
  )
  push(
    '',
    '## 2r. 气泡内引用的处理（chat-bubble quote，硬门槛 G28）',
    '',
    '2026-11-25 用户裁图报告：「气泡里面的引用文字需要调整一下，原版是很容易区分出来的，现在效果变成了都是同一颜色」。' +
      'DSH 的 `QuotePreview`（`ui-primitives`）把引文渲染成 `[data-quote-preview]` 的内联元素，文字色是 `--dsw-alias-state-business-primary`；' +
      '气泡作用域为了让会话引用 chip 在强调绿上可读，早已把该 token 重指向气泡墨色，于是引文和正文完全同色。',
    '',
    '2026-12-02 三轮收敛成一个统一语言：**「同极性阶梯表面 + 左右各一道竖线」的引文容器**。浅色档是**深绿凹槽**（Gemini 方案三）：底 `fill` 向 `statusline1` 混 14%（`#dde6bc` / `#dbe3b7` / `#d3daac`），'
      + '竖线用 `statusline1`（2.5px，对凹槽 1.64–1.84:1），引文用问答卡那支「向气泡底退 6 L*」的问题墨，3.41 / 3.35 / 3.31:1 —— 浅色气泡里不再出现任何深墨。'
      + '深色档第二轮曾用**提亮纸片 + 双墨线**（`fill` 向暖奶油 `fg` 混 42% → `#b9c392`），但用户看实机后否掉（「这深色模式的效果不太行」）：'
      + '纸片与气泡只差 1.08:1，既拉不开层次又偏成脏橄榄绿，两根近黑竖线还像行内黑括号。第三轮（Gemini 方向 1）改成**同极性深绿凹槽**：'
      + '底 `fill` 向 `bg_green` 混 18%（`#94aa75` / `#95ac76` / `#96ad77`），竖线 `fill` 向 `bg_green` 混 55%（2px，`#6c7e5d` / `#6f8261` / `#738765`），'
      + '引文改用气泡正文墨，凹槽压暗一档后自然退后面，仍过 AA（5.42 / 5.01 / 4.57:1）。2026-11-25 的蓝色原色小卡与第二轮的奶油纸片都已退役。',
    '',
    '| 变体 | 引用表面 | 引文墨 | 竖线墨 | 字 / 表面 | 表面 / 气泡底 | 竖线 / 表面 | 阈值 | 结果 |',
    '|---|---|---|---|---:|---:|---:|---:|---|'
  )
  for (const row of bubbleQuoteRows) {
    const ok = LEGAL_ROLE_COLOR.test(row.surface) && LEGAL_ROLE_COLOR.test(row.ink) &&
      row.surface !== row.fill &&
      row.textRatio >= row.textFloor &&
      row.surfaceStep >= BUBBLE_QUOTE_SURFACE_FLOOR &&
      row.surfaceStep < BUBBLE_QUOTE_SURFACE_CEILING &&
      row.barRatio >= BUBBLE_QUOTE_BAR_CONTRAST
    const threshold = `${row.textFloor}；表面 ${BUBBLE_QUOTE_SURFACE_FLOOR}–${BUBBLE_QUOTE_SURFACE_CEILING}；竖线 ${BUBBLE_QUOTE_BAR_CONTRAST}`
    push(
      `| ${row.variant} | \`${row.surface}\` | \`${row.ink}\` | \`${row.barInk}\` | ${format(row.textRatio)} | ${format(row.surfaceStep)} | ${format(row.barRatio)} | ${threshold} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '浅色三档引文对凹槽 3.41 / 3.35 / 3.31:1（低于正文的 4.5+，这是「引文退居二线」的刻意取舍；门槛设 2.8，只防它糊掉），'
      + '凹槽对气泡底 1.08–1.09；深色三档引文 5.42 / 5.01 / 4.57:1（正文墨压在更暗的凹槽上，自然退一档但仍 AA）、'
      + '凹槽对气泡底 1.227 / 1.239 / 1.231:1、竖线 1.73 / 1.67 / 1.59:1。'
      + '两档的共同语言是「同极性表面 + 双竖线」，差别只在色相起点：浅色从浅绿纸往强调绿压，深色从强调绿往 `bg_green` 压。'
      + '作用域只有气泡内的 `[data-quote-preview]`：输入框里的引用 chip 仍是 DSH 原生的画布蓝，画布与其它业务色不动。'
      + '门槛同时钉住「字要够清楚」「表面不许变成第二块实底」「深色表面必须比气泡更暗（同极性）」「两根竖线必须都在且可见」——'
      + '调色板若把表面推得更亮/更暗，引用就会从「阶梯标签」变成「高对比块」，与气泡本身抢视觉层级。',
  )
  push(
    '',
    '## 2s. 问答回复卡的内嵌纸片（chat-bubble answered card，硬门槛 G29）',
    '',
    '2026-12-07 用户看过 Gemini 的「问答气泡样式优化方案」对比面板后选方案 A（内嵌纸片回执）：保留外层绿色用户气泡作身份识别，' +
      '把每一组问答装进一张**独立纸片卡**，顶部胶囊标主题、问题用更淡的墨、虚线下面是加粗并带对勾的回答；同日第二轮按用户回答把问题字号回到 14px、卡片内边距微调。' +
      '它在结构上撤销了 2026-11-15「一块表面、只靠墨色分层」的决定（§46）——那次是用户当时明确不要第二块底色，这次是用户看过效果后主动选择方案 A，以本次为准（§2m 的 G23 继续负责气泡级的「更软那支墨」，卡内墨改由本条负责）。',
    '',
    '2026-12-08 用户又选定 Gemini 深色配色实验室的**方案 C「深潭冰川青蓝」**（「深色模式按方案 C · 深潭冰川青蓝 再改一版出来」）：浅色奶油纸片保持不变，' +
      '深色改成「低饱和苔绿外框 + 冰川蓝卡面」——只有问答回复气泡的外框离开强调绿，换成按档位微调的暗苔绿（`#7F956B` / `#768B63` / `#6D825B`，对画布 3.43 / 3.35 / 3.28:1），' +
      '卡面是 `#3C5461` / `#364C58` / `#30444F` 的冰川蓝纸片（对框 2.44 / 2.42 / 2.42:1，L* 比框低约 25）；卡内是两级「冰白问题 + 草甸绿回答」，' +
      '胶囊换成暖琥珀字（`#E5C787`）压深蓝底（`#2D424D`；hard 档压到 `#2A3D48`，保住 1.11:1 的胶囊台阶），对勾用绿底绿勾（`#4C6957` / `#C7E29E`）。' +
      '这些值是 Gemini demo 里手调出来的，并不落在任何调色板混色上（`bg0` 向 `bg_blue` 混只会出青绿，不是这种钢蓝），因此按「已评审取值」钉在 `CHAT_BUBBLE_DARK_PLAN_C` 里、由 G29 反向校验；' +
      '边/虚线是把 demo 的 14% / 20% 冰白叠到卡面上合成的实色，框的 1px 亮边是 12% 白叠在框色上。',
    '',
    '门槛：浅色卡面仍是派生值（`bg0`）、对气泡 1.10–1.30，深色是钉住的 Plan C 三档、对框 2.2–2.8 且必须比框暗、框对画布 ≥ 2.5；' +
      '边框 1.2–1.7、胶囊对卡 1.10–1.6、虚线 1.35–2.2；答案墨浅色 ≥ 8 / 深色 ≥ 5.0，问题墨 ≥ 4.5（14px 文本的 AA）。' +
      '浅色保持「问题比答案安静」；深色按 Plan C 反转为「冰白问题是最亮一档、草甸绿回答是饱和那档」，所以只要求两档墨都过 AA、彼此可见地分开（≥ 1.05）且问题 L* 高于答案。' +
      '对勾是装饰性字符，按 WCAG 非文本 3:1 校验，并要求对勾底在卡上可见（≥ 1.15）。',
    '',
    '| 变体 | 卡面 | 边 | 答案墨 | 字 / 卡 | 问题墨 | 字 / 卡 | 胶囊底 / 字 | 字 / 胶囊 | 胶囊 / 卡 | 对勾 / 底 | 虚线 / 卡 | 卡 / 外框 | 外框 / 画布 | 结果 |',
    '|---|---|---|---|---:|---|---:|---|---:|---:|---:|---:|---:|---:|---|'
  )
  for (const row of bubbleCardRows) {
    const dark = row.scheme === 'dark'
    const ok = LEGAL_ROLE_COLOR.test(row.answer) && LEGAL_ROLE_COLOR.test(row.question) &&
      row.answerRatio >= row.answerFloor &&
      row.questionRatio >= row.questionFloor &&
      (!dark || row.tierSeparation >= BUBBLE_CARD_DARK_TIER_SEPARATION) &&
      (dark || row.questionRatio < row.answerRatio) &&
      row.pillRatio >= BUBBLE_CARD_PILL_FLOOR &&
      row.pillStep >= BUBBLE_CARD_PILL_STEP_MIN && row.pillStep < BUBBLE_CARD_PILL_STEP_MAX &&
      row.rimRatio >= BUBBLE_CARD_RIM_MIN && row.rimRatio < BUBBLE_CARD_RIM_MAX &&
      row.dashedRatio >= BUBBLE_CARD_DASHED_MIN && row.dashedRatio < BUBBLE_CARD_DASHED_MAX &&
      (dark
        ? row.cardVsFrame >= BUBBLE_CARD_DARK_STEP_MIN && row.cardVsFrame < BUBBLE_CARD_DARK_STEP_MAX &&
          row.frameVsCanvas >= BUBBLE_CARD_FRAME_FLOOR &&
          row.checkRatio >= BUBBLE_CARD_DARK_CHECK_FLOOR && row.checkStep >= BUBBLE_CARD_DARK_CHECK_STEP_MIN
        : row.cardVsFrame >= BUBBLE_CARD_LIGHT_STEP_MIN && row.cardVsFrame < BUBBLE_CARD_LIGHT_STEP_MAX)
    push(
      `| ${row.variant} | \`${row.bg}\` | \`${row.border}\` | \`${row.answer}\` | ${format(row.answerRatio)} | \`${row.question}\` | ${format(row.questionRatio)} | \`${row.pillBg}\` / \`${row.pillInk}\` | ${format(row.pillRatio)} | ${format(row.pillStep)} | \`${row.checkBg}\` / \`${row.checkInk}\` / ${format(row.checkRatio)} | ${format(row.dashedRatio)} | ${format(row.cardVsFrame)} | ${format(row.frameVsCanvas)} | ${pass(ok)} |`
    )
  }
  push(
    '',
    '浅色三档答案 8.02–8.05:1、问题 5.40 / 5.18 / 4.66:1（light·soft 最紧，仍过 4.5）；深色三档问题 6.13 / 6.92 / 7.82:1、答案 5.62 / 6.35 / 7.17:1、对勾 4.27:1。' +
      '两种 scheme 都读作「气泡里的一块纸」：浅色是浅绿纸里的奶油纸片（1.13–1.16:1 轻台阶 + 绿边），深色是暗苔绿框里的冰川蓝纸片（2.42:1 + 1px 亮边）。' +
      '卡片列表还会把气泡内边距压到 10px（`dl` 存在时）；没有 `dl` 的自由文本回复保持 DSH 原生 `10px 16px`。' +
      '卡片内边距 12px 14px、问题 14px/1.55、答案 14px/600，作用域只有 `[data-question-reply]` 下的 `dl > div`：普通用户气泡与命令回显不受影响。',
  )
  push(
    '',
    '## 2t. 工作区树与按工作区平铺的计数（硬门槛 G30）',
    '',
    'Issue #1 方案 B（2026-12-29）：运行中会话行铺 `rowOngoing` 底色；工作区行仅在自身折叠（`aria-expanded="false"`）时铺最高优先级状态的底色，展开退静；折叠行的底色规则在树模式与「按工作区」平铺模式共用，运行中会话行及其标题扫光只在 `html[data-everforest-workspace-tree="on"]` 下生效。折叠时 DSH 会卸载子工作区与会话，状态由 `src/workspace-tree.js` 从 `workspaces` + `sessions` + `uiSession:sessionStatus` 聚合（按规范路径包含关系递归），主状态优先级为待确认 > 运行中 > 报错 > 已完成未查看。',
    '',
    '颜色沿用 `colorModeRoles()` 的 warn / done 行底色并新增 `rowOngoing`（`bg_green`，light·soft 为白色锚 `fg.green` 淡染，4.2 / 4.1 记录取舍）与 `rowError`（`bg_red`，light·soft 为白色锚 `fg.red` 淡染，4.2 / 4.1 记录取舍）；普通折叠行文字与计数改用 `label-primary`（深色待确认行用 inverted），状态点在各自底色上守卫到 3:1；运行会话行的标题扫光与行首 spinner 在 `rowOngoing` / hover 底色上按 G24 / G25 的 2.3 / 4.1（浅）与 4.5 / 7.0（深）重新守卫，浅色 hard / medium 保留原调色板绿。' +
      '当前会话路径行的目录名与文件夹图标不吃折叠行墨，仍用 `workspace-labels` 的文字绿 + 700 字重；深色待确认行改用向黑混到对 warning 静止 / hover 底均 ≥4.5:1 的深绿（`currentWarning`），浅色保持调色板文字绿（对 warning 底最弱 2.15:1，沿用 G18 浅色 2.1 已记录下限）。',
    '',
    '折叠行右侧的四态计数采用「彩色行底 + 统一画布小托盘」：行底仍取主状态，待确认 / 运行中 / 报错 / 已完成未读四个计数（为 0 不显示）统一画在 `--dsw-alias-bg-base` 的圆角托盘上，数字统一用 `label-primary`（六档 4.66–8.15:1），不再在彩色行底上叠彩色胶囊。状态色只用于数字前的圆点 / 转圈：待确认改用调色板黄色（2026-12-31 后续：浅色三档向黑守卫到画布 2.2:1 的亮黄特例以免偏土黄，深色三档取原色；全局状态跳转条复用该黄色），已完成与报错沿用画布 / 侧栏上已守卫的 `dotDone` / `dotError`，运行中从运行标题绿向黑 / 白混到画布上 ≥3:1（浅色三档因此比标题绿略深，深色三档不变）；托盘描边是画布向墨色混 14%，只作装饰。',
    '',
    '「按工作区」的平铺分组（`html[data-everforest-workspace-flat="on"]`）与树模式共用折叠行规则：只在工作区收起（`aria-expanded="false"`）时，铺最高优先级状态的整行底色、改行墨，并在标题行右侧显示同一只托盘；展开时二者都隐藏，标题行保持原样。运行中会话行的底色与标题扫光仍只在树模式生效，所以上表的运行标题两列只覆盖树模式；折叠行墨、状态点、当前路径与托盘各列同时覆盖两种分组。当前路径目录名的绿 + 700 由 `workspace-labels` 的当前路径规则同样作用于平铺模式（只标记所属工作区自身，不标记上级），深色待确认底上的深绿例外同样适用于平铺模式。平铺时每个工作区段只列自己的会话，计数也只统计直接属于该工作区的会话（不向上汇总），避免与子工作区的计数重复。「单列表」分组没有工作区行，保持原样。',
    '',
    '| 变体 | 折叠行墨 / 底色（最弱） | 折叠行状态点 / 底色（最弱） | 当前路径绿 / 折叠待确认底（最弱） | 托盘墨 / 画布 | 托盘标记 / 画布（最弱） | 运行标题静止 / 新底色（最弱） | 运行标题光带 / 新底色（最弱） | 阈值 | 结果 |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---|'
  )
  for (const row of workspaceTreeRows) {
    const islandFloorText = row.islandMarkFloorMin === 3 ? '3' : `警 ${row.islandMarkFloorMin} / 其余 3`
    push(`| ${row.variant} | ${format(row.inkMin)} | ${format(row.dotMin)} | ${format(row.currentWarningMin)} | ${format(row.islandInkMin)} | ${format(row.islandMarkMin)} | ${format(row.restMin)} | ${format(row.bandMin)} | 墨 ${row.inkFloorMin}；点 3；当前路径 ${row.currentWarningFloor}；托盘墨 4.5；托盘标记 ${islandFloorText}；静止 ${row.restFloor}；光带 ${row.bandFloor} | ${pass(row.ok)} |`)
  }
  push(
    '',
    '## 3. 文本承载表面（label-primary 对比度）',
    '',
    '`docs/design.md` §4 要求这些表面上的主文本可读；`src/tokens.js` 的 `readableSurface` 会在不达标时向方案背景色 `bg0` 微调（light 提亮、dark 压暗，bg0 始终是该 scheme 下与 `fg` 对比最高的背景），实际值如下。',
    '',
    '| token | light-hard | light-medium | light-soft | dark-hard | dark-medium | dark-soft |',
    '|---|---:|---:|---:|---:|---:|---:|'
  )
  for (const row of surfaceRows) {
    const cells = VARIANTS.map((variant) => {
      const ratio = row.ratios[variant]
      return `${format(ratio)} ${pass(ratio >= PRIMARY_THRESHOLD)}`
    })
    push(`| \`${row.name}\` | ${cells.join(' | ')} |`)
  }
  push(
    '',
    '## 4. 语义色 / 次要文本报告（不 exit 1）',
    '',
    '| 用途 | token | 背景 | light-hard | light-medium | light-soft | dark-hard | dark-medium | dark-soft |',
    '|---|---|---|---:|---:|---:|---:|---:|---:|'
  )
  for (const row of reportRows) {
    const cells = VARIANTS.map((variant) => format(row.ratios[variant]))
    push(`| ${row.label} | \`${row.token}\` | \`${row.background}\` | ${cells.join(' | ')} |`)
  }
  push(
    '',
    `以上报告项 floor = ${REPORT_FLOOR}。状态色/次要文本低于 4.5 属**上游设计取舍**：` +
      'DSH 原生语义色在 light 主题下同样偏低（见 §5），插件保持 Enchanted/上游语义色，不为了数字把它们改成 `fg`。',
    '',
    '## 5. native DSH 参考值（light 主题，on #fff 或对应底色）',
    '',
    '| 项 | 前景 | 背景 | 对比度 |',
    '|---|---|---|---:|'
  )
  for (const row of nativeRows) {
    push(`| ${row.label} | \`${row.fg}\` | \`${row.bg}\` | ${format(row.ratio)} |`)
  }
  const nativeRatio = (prefix) => nativeRows.find((row) => row.label.startsWith(prefix))?.ratio ?? 0
  push(
    '',
    `对照可见：native DSH 的 \`state-warn\`（amber-500 on #fff = ${format(nativeRatio('state-warn'))}）与 \`state-success\`（green-500 on #fff = ${format(nativeRatio('state-success'))}）本身就是低对比；` +
      'Everforest 的 `yellow` / `green` 与之同级，属于语义色层固有取舍，而不是映射错误。' +
      `\`label-secondary\` 同理：native 用 \`neutral-bluish-700\`（on #fff = ${format(nativeRatio('label-secondary'))}），Everforest \`grey1\` 在 light 下只有 2.30–2.67 —— 这是 Enchanted/上游刻意采用的 muted 语义，不为了数字把它提亮成 \`fg\`。`,
    '',
    '## 6. 与 design.md 的偏差',
    '',
    '### 6.1 light scheme 文本表面提亮（approved）',
    '',
    '- **原因**：上游 light·soft 档 `bg1 = #EAE4CA`、`bg2 = bgDim = #E5DFC5`，`fg = #5C6A72` 只得到 4.38 / 4.17:1，达不到硬门槛 4.5；而 light·hard / light·medium 的对应值原本就达标（4.66–5.40）。',
    '- **做法**：light scheme 的文本表面（`bg-layer-1/2/3`、`bg-overlay`、`bg-document-preview`、`markdown-code-block` / `--shiki-background`、输入框 / 菜单 / settings 卡片 / diff 底色等）以 `mix(bg0, bgN, 0.25)` 提亮（diff 为 0.45），再由 `readableSurface` 按实际对比度向 `bg0` 微调直到 `label-primary` ≥ 4.5:1；实际值见 §3。聊天气泡不在这族里：它按 2026-10-19 走查单独处理（§6.8）。inline code 芯片同理不在 bgN 表面族内：DSH 把它当 `background-color` 用，映射浅色取调色板 `bg_blue`、深色取 `bg_dim` 向 `bg0` 提亮 30%（见 `src/tokens.js`），同样经 `readableSurface` 守卫；light·soft 例外（2026-11-15）：该档 `bg_blue` 会被守卫压成 `#e6e8da`（对画布 1.036:1，且 label 4.50 / code 3.00 两对都卡在门槛上，无法再加深），改从白锚向 `fg.blue` 抬 8% 的 `#eff6fa`（对画布 1.098:1，label 5.12、code 3.09，见 §35）。',
    '- **影响 token**：见 §3 全表（light 三档）；dark scheme 保持 design 原值（原生 bg1/bg2 已 ≥4.99，`bg-layer-3` 在 dark·soft 下 4.27 也由 `readableSurface` 微调到达标）。',
    '- **依据**：DSH 原生 light 主题的 `bg-layer-1/2/3` 全部是 `#fff`（`static-neutral-bluish-00`），层次靠边框/阴影；Everforest Enchanted 也是平铺风格（`palette.md` §5「主背景 bg0 平铺」）。因此 light 表面趋近 bg0 并不破坏 DSH 结构语义，只是修正 `fg` 在较暗浅色底上的可读性。',
    '',
    '### 6.2 static 色阶插值的端点解释',
    '',
    '- design 写「最暗 = bg5、最亮 = bg0」。对 dark scheme 而言 `bg5` 比 `bg0` **更亮**，按字面会得到反向亮度（statics 无法作为浅色文本色）。',
    '- 实现按「绝对亮度锚定」解释：DSH static 是双 scheme 相同的绝对色阶（00 = 白 … 1000 = 黑），映射到各 scheme 的最亮锚点 → `bg5` → 最暗锚点：',
    '  - light：`bg0` → `bg5` → `fg`；dark：`fg` → `bg5` → `bgDim`；色相族为「浅 tint → fg 色相 → 深 tint」。',
    `- 该解释让所有 \`var(--dsw-static-*)\` 引用在两个 scheme 下都保持方向正确（design 对 static 层的目标），且不改变 ${TOKEN_COVERAGE.covered.length - AUXILIARY.size} 个 token 的显式覆盖。`,
    '',
    '### 6.3 diff 底色',
    '',
    '- `file-diff-added/deleted-bg` 在 light 下把 `bg0` 向 `fg.green` / `fg.red` 压到「`label-primary` 仍 ≥4.5」的极限（2026-10-21 走查：旧实现 `bg0` → `bg_green` 混 45%，行底与代码画布只有 1.001–1.007:1，浅色档根本看不出 added / deleted 行）。现在 light·hard / medium 的绿 / 红条对代码画布分别有 1.15 / 1.10 与 1.14 / 1.11:1 的明度差。light·soft 的代码画布本身已卡在 4.5:1 文本门槛上，4.5:1 的行底与画布仍然同色；该档允许行底文字降到 4.1:1（`#e5e0b6` / `#f4d8c4`），对画布明度差 1.09 / 1.10，与 medium 观感同级——2026-10-21 用户确认的可见性取舍。',
    '- dark 下 `file-diff-*-bg` 向 `bg0` 混合 40%——DSH 直接用 ramp 色画行底，dark·soft 的 `bg_green` = `#48574e` 是明显偏亮的绿色带，近白的 `label-primary` 只有 4.52:1（同上走查「浅绿色背景配白色文字」），向画布收 40% 后为 `#404d4a`、文字 5.23:1，仍是可辨识的绿色条；',
    '- gutter 在底色基础上沿 scheme 的纵深方向退一步：light 向 `bg0` 提亮 35%，dark 向 `bgDim` 压暗 35%（与 native 同向：light `#edf7ed` on `#e6f4e7`、dark `#132016` on `#1f3124`）。旧实现两个 scheme 都向亮端 `lift`，dark 下行号 gutter 反而比行底更亮（`#797e6e`），绿色行号只有 2.09:1；现在 dark 行号 ≥3.97:1、绿色条与 gutter 的层次也与 native 一致。',
    '- 行号 / marker 属小号文本，按既有口径保留为报告项（§4）：light 下 marker on gutter 为 2.38–3.04（native light 为 2.6，同属 muted 取舍），dark 为 3.97–6.30。',
    '',
    '### 6.4 toast / tooltip / 反色前景',
    '',
    '- DSH 原生 `toast-bg` / `tooltip-bg` 在**两个 scheme 下都是深色表面**（light: `toast-bg` = `neutral-bluish-800`、`tooltip-bg` = `neutral-bluish-850`；dark: 两者都是 `neutral-bluish-750`），`toast-label` 恒为 `neutral-bluish-00`、`toast-action` 恒为品牌蓝 `deepseek-400`。',
    '- **toast（2026-11-25 起分档）**：浅色档改为与菜单 / 浅色悬停卡同一档浮动纸面 `surface(p, 2)`（`#fcf8eb` / `#faf3df` / `#f0e7d0`）+ 方案主墨 `fg`，动作链接改为文字绿 `green`；深色档保持 `bgDim` + `fg`，动作同样是这支绿。奶油画布上的深色块会被读成「深色模式的组件」（用户原话「浅色模式下弹出来的这个框也是深色模式的效果」），上游的品牌蓝动作也与主题绿脱节（「蓝色的强调文字应该用绿色」）。数值与门槛见 §2q（G27）；表面与悬停卡（§53）同值，两种浮卡读作同一种材质。',
    '- **tooltip 保持反色**：`tooltip-bg` = `fg`（light）/ `bgDim`（dark）派生深色，键帽 `tooltip-key-bg` 在该深色底上向亮端混合 25%（design §4 写的是 `bg3`，属实现细节偏差）。tooltip 是贴着指针的小尺寸键位提示，深色底在两种 scheme 下都是 DSH 的既定观感，本次不动。',
    '- `label-primary-inverted` 单独处理：它在 DSH 中与 `label-primary`（侧栏 build 徽标、brand wordmark 的 currentColor 反色镂空）、`button-contrast-fill`（附件删除按钮）配对，必须是 scheme ink 的反色（light = `bg0`、dark = `bgDim`），不能沿用 tooltip 的浅色文字（否则 dark 主题下与背景同色不可见）。真实配对对比度见 §2b。',
    '',
    '### 6.5 菜单/浮层材质',
    '',
    '- `menu-surface-fill` / `menu-group-header-fill` / `button-tool-bar-*` 保持 `bg2` + 原 45%–94% 不透明度语义（design §4 第 2 层）；alpha 值不变。',
    '',
    '### 6.6 未覆盖项',
    '',
    '字体 / 圆角 / 阴影 / 焦点环 / 菜单模糊 / `--dsh-*` 终端几何等保持 DSH 原生值，清单见 `src/tokens.js` 顶部与 `TOKEN_COVERAGE.uncovered`。焦点环颜色通过 `--dsw-alias-state-business-primary` 自动跟随 Everforest 的交互强调色 `statusline1`。',
    '',
    '### 6.7 侧栏与内容卡的边界（视觉走查修正）',
    '',
    '- **问题**：0.1.1 把 `--dsw-specific-sidebar-fill` 和 `--dsw-alias-bg-base` 都映射为 `bg0`（Enchanted 平铺风格），但 DSH 的 Windows 外壳用前者画侧栏列 / 标题栏条 / 内容卡背后的 frame，用后者画带 16px 左上圆角的内容卡；同色后整条边界消失，窗口看上去是一个平面（用户走查：「Everforest 全部用的同一个颜色，没法区分边界线」）。',
    '- **做法**：侧栏取 `mix(bg0, bg1, 80%)` 并经 `readableSurface` 守卫（light 更深、dark 更浅，方向与 native 侧栏 `#f9fafb`/`#fff`、`#1b1b1c`/`#151517` 一致）。light·soft 的正文 4.5:1 上限把步长压到 `#eee7ce`（边界 1.03），其余档 1.05–1.12；native 为 1.045 / 1.060，观感同级。数值见 §2c。',
    '- **连带影响**：`--dsw-specific-sidebar-fill` 同时是 DSH 桌面端 Windows 原生标题栏（DWM caption）的取色来源（`preload-app.cjs` 探针），标题栏会随侧栏一起变色，与自绘标题栏条保持一致；`settings-general` 的设置导航（`sidebar-nav-item-*`）位于内容区 `bg-base` 上，不受影响。',
    '',
    '### 6.8 聊天气泡（2026-10-19 / 2026-10-21 / 2026-11-08 / 2026-11-10 / 2026-11-15 走查修正）',
    '',
    '- **问题**：用户消息气泡 `--dsw-specific-bubble` 旧映射取 `surface(p, 1)`；light 下 `mix(bg0, bg1, 0.25)` = `#FDFAEE`，与画布 `#FFFBEF` 仅 1.02:1，用户报告「聊天气泡和背景融为一体，区分不出来」。DSH native light 气泡并不是中性色阶，而是 `static-deepseek-50` 的淡蓝色 tint（on `#fff` ≈ 1.08），靠色相 + 轻微明度区分。2026-10-21 二次走查：light·soft 的近白「抬起卡片」被用户描述为「聊天气泡框变成白色的了」，与暖色画布不像一家人。2026-11-10 三次走查：深色气泡仍只有 1.15–1.16:1，用户觉得「有点淡」，要求气泡直接沿用它旁边选中会话行的绿底 + 文字色；随后要求浅色气泡与侧栏保持一致。',
    '- **做法（底色）**：2026-11-08 定稿（用户从六方案 demo 里选了 light「苔纸」/ dark「只换字色」）：light 的 token 改为 `bg_green` → `bg5` 22% 的苔纸，并按 `label-primary` 4.5:1 守卫——hard `#e7ead0`（4.54:1）、medium `#e7e9cd`（4.50:1）；light·soft 的 `bg0` 仍只有 4.66:1 余量，继续走抬起方向，但改为白 → 同一苔纸 40% 的淡苔纸 `#f1f2e5`（文字 4.94:1，对画布 1.06:1，门槛 1.05）。dark 的 token 保持 `bg1`（边界 1.15–1.16，官方 `label-primary` ≥5.7:1）。2026-11-10 两个 scheme 的实际绘制都改为交互强调色 `statusline1` 实底（深色 `#A7C080`、浅色 `#93B259`，与选中会话行 / 选中导航项 / 发送键同一底色）；但只写在 `src/chat-bubble.js` 的作用域样式表里，token 仍是苔纸 / 被守卫的 `bg1`：气泡回落文字是 `label-primary`，奶油墨在 `#93B259` 上、淡鼠尾草在 `#A7C080` 上都只有约 2.0:1，若把绿底放进 token 层、样式表一旦失效就会变成不可读的色块；保留 token 则失效时回到浅色苔纸 / 深色 `bg1` + `label-primary` 的可读组合。',
    '- **字色（accent 墨）**：DSH 把气泡文字写死为 `label-primary`，token 层不能只给气泡换字色，因此 `src/chat-bubble.js` 用一张常驻作用域样式表覆盖（按 scheme × strength 各一条规则）：墨色取该 variant 的画布 `bg0`——深色 `#272E33` / `#2D353B` / `#333C43`（5.62–6.88:1，AA）。浅色档 2026-11-10 至 2026-12-02 也用过反白的画布 `bg0`（`#FFFBEF` / `#FDF6E3` / `#F3EAD3`，2.32 / 2.22 / 2.00:1，已记录的奶油上限），2026-12-02 起改为浅绿纸面 + 原生石板灰墨（见下一条）。选择器按聊天包的类名片段 `[class*="_userStack"] [class*="_bubble"]` 匹配（`userStack` 祖先排除 tooltip 的 `_bubble_44yfq_1`），并把 `--dsw-alias-state-business-primary` 重指向带墨色（气泡内的会话引用 chip 自己声明这个 token）。该表失效时回到 token 表面 + 官方 `label-primary`，两个 scheme 都满足 AA。',
    '- **浅色纸面（2026-12-02，方案三）**：浅色气泡不再沿用侧栏选中行的强调绿反白，改为 palette 派生的浅绿纸面（`bg_green` 向 `statusline1` 10%，边界 1.16 / 1.14 / 1.13:1）+ 原生石板灰墨 `fg`（hard / medium 4.67 / 4.55:1，light·soft 向 `#2B3339` 守卫到 `#57646c`、4.52:1）。起因是强调绿在中明度死区：奶油字上限 2.0–2.3:1，引用与文件名只能压到近黑来区分（用户「墨黑色看着是有点怪」）。同一轮把气泡内嵌元素全部改成同极性：引用 = 深绿凹槽 + `statusline1` 竖线 + 问题墨；文件名 = `bg0` 奶油胶囊 + 加深海洋蓝 `#266D94`；气泡边缘 1px 内描边（`bg_green` → `statusline1` 28%）。深色三档气泡底这份 2026-11-10 配对不变。门槛见 §2d（G7b）、§2m（G23）。',
    '- **嵌套元素统一（2026-12-02 第二、三轮）**：用户现场走查后要求「右边也加上竖线试试」，并指出「深色模式看着两边就不一样了，看看怎么调整一下深色模式的显示样式」。第二轮把两档统一成「阶梯表面 + 左右各一道竖线」的引文容器与同一张奶油纸片胶囊，但深色实机被否（「这深色模式的效果不太行」）：奶油等于浅色画布、在强调绿上就是白贴纸（1.93:1），提亮纸片只差 1.08:1 且偏脏橄榄绿。第三轮按 Gemini 方向 1 改成「各自镂空自己的画布」：浅色引用仍是深绿凹槽 + `statusline1` 双竖线（引文 3.31–3.41:1）、文件仍是 `bg0` 奶油胶囊 + `#266D94`；深色引用改为向 `bg_green` 压 18% 的同极性凹槽 + 2px 森林绿双竖线 + 正文墨（引文 4.57–5.42:1，AA），文件改成 `bg0` 向 `bg_blue` 30% 的暗画布洞 + palette 蓝 `#7FBBB3`（4.61–5.61:1）与 aqua 图标。深色档的 `--dsw-alias-link` 仍留 2026-11-19 的 `#204A5A` 只服务防御性锚点。门槛见 §2p（G26）、§2r（G28）。',
    '- **门槛**：硬门槛 §2d（token 气泡 vs `bg-base` ≥ 1.10:1，light·soft 1.05:1；2026-12-02 起同时测实际绘制的 sheet 值，G7b）+ §3 的文本承载表面检查（气泡文字 ≥ 4.5:1，测的是 token 表面 + 官方墨）。`--dsw-specific-bubble-highlight` 当前 chat 未使用，保持 `surface(p, 2)`。',
    '- **影响范围**：light 三档 `--dsw-specific-bubble` + 常驻样式表 `dsh-everforest/chat-bubble`；2026-11-10 只改该样式表（两个 scheme 改为 accent 绘制；浅色长文本曾试派生深墨，随后换回奶油白），全部 token 不变；2026-11-13 同一张表再加各档一条气泡作用域的 `::selection`（见 §2k），token 仍不变。',
    '- **回复卡与命令回显（2026-11-15）**：同一套绿底原先只锚在 `[class*="_userStack"]` 上，而 DSH 的问答回复卡（`QuestionReplyView`：`row > bubbleWidth > UserMessageBubble`）与 `/goal` 命令回显都不在 `_userStack` 里，卡片仍显示 token 的苔纸底。样式表改为三条锚点各带一次作用域；复卡锚点还要排除 `_bubbleWidth` 包装盒，否则绿底画在方角外盒上、20px 圆角消失。卡内问题行由气泡子树内的 `--dsw-alias-label-secondary` 承担：2026-11-15 曾重指向气泡墨色并另压一块纸条（浅色 `bg_green`、深色 `#5D6E56`），随后用户判「不好看」、要求「不想要两个不同颜色的块…问题用浅一点的文字稍微弱化」，纸条撤掉，该 token 改指「气泡墨色向气泡底移动 6 L*」的问题墨（浅色 1.70–1.99:1、深色 4.52–5.59:1，门槛见 §2m）。2026-12-07 方案 A 起，问答回复卡改为内嵌纸片卡（见下一条）。',
    '- **问答回复卡改为内嵌纸片（2026-12-07，方案 A）**：用户在 Gemini 的对比面板里选定「内嵌纸片回执」——外层绿气泡不变，`[data-question-reply]` 下每个 `dl > div` 变成一张纸片卡（浅色 `bg0` 奶油画布纸 / 深色 `bg0` → `bg_green` 40% 的深绿纸片），卡内带主题胶囊、14px 淡问题、虚线分隔、14px/600 加粗回答与对勾圆点；卡片列表把气泡内边距压到 10px，自由文本回复保持 DSH 原生 padding。同日第二轮按用户回答把深色从暗画布洞改成深绿纸片、问题字号从 12.5px 回到 14px。这一条撤销了 2026-11-15「一块表面」的结构决定（当时是用户不要第二块底色，本次是用户看过方案后主动选择），G23 继续钉气泡级「更软那支墨」，卡内墨由 §2s（G29）负责。',
    '- **深色问答卡改按方案 C「深潭冰川青蓝」（2026-12-08）**：用户在 Gemini 深色实验室里选定方案 C——浅色奶油纸片不动；深色问答回复气泡的外框从强调绿 `#A7C080` 换成低饱和暗苔绿（`#7F956B` / `#768B63` / `#6D825B`，只有这张气泡换框，其它用户消息仍是强调绿），卡面换成冰川蓝纸片（`#3C5461` / `#364C58` / `#30444F`，对框 2.42:1），卡内问题冰白 `#D6E4EA`、回答草甸绿 `#C7E29E`、胶囊暖琥珀 `#E5C787`、对勾绿底绿勾；边/虚线是 demo 的冰白 14% / 20% 合成色。深色层次由 2026-12-07 的「问题更淡」反转为「冰白问题最亮、草甸回答饱和」，G29 深色分支随之改写（两档都过 AA、可见分开、问题 L* 更高）；这些值来自 demo 手调、不落在调色板混色上，按已评审值钉在 `CHAT_BUBBLE_DARK_PLAN_C` 并由 G29 反向校验，见 §2s。',
    '- **文字选区（2026-11-13）**：全局 `src/selection.js` 的 `bg_visual` 配气泡原字色不可读（旧浅色奶油字 1.36–1.38:1、深色气泡字 1.22–1.27:1；2026-12-02 浅色纸面自带石板灰在选区带上 3.98:1，仍不足 AA）。第一版给气泡单独换选区底色，用户随即要求「勾选颜色各处都统一」，于是改为只重指选中文字颜色：浅色 `#2F3B33`（7.09–8.33:1）、深色 `#FFFBEF`（8.91–10.49:1）；选区底色保持全局 `bg_visual`，画布 / 代码块 / 侧栏不变。2026-11-18 起浅色三档换成同色相的三档梯度（`#DED8DB` / `#D9D4D6` / `#CFC9CC`，对各自 `bg0` 同为 1.36:1），见 `docs/reference/palette.md` §3。门槛见 §2k（G21）；浅色选区带对纸面气泡 1.17–1.21:1，是「各处同色」的既有代价。',
    '',
    '## 7. 复现',
    '',
    '```bash',
    'node scripts/check-contrast.mjs',
    'node --test tests/color.test.mjs tests/tokens.test.mjs tests/color-mode.test.mjs',
    '```',
    ''
  )
  return lines.join('\n')
}

function main () {
  const markdown = renderMarkdown()
  const checkOnly = process.argv.includes('--check')
  if (checkOnly) {
    let current = ''
    try {
      current = readFileSync(REPORT_PATH, 'utf8')
    } catch {
      current = ''
    }
    if (current !== markdown) {
      console.error(`contrast report out of date: ${REPORT_PATH}`)
      process.exit(1)
    }
    console.log(`contrast report up to date: ${REPORT_PATH}`)
  } else {
    writeFileSync(REPORT_PATH, markdown)
    console.log(`wrote ${REPORT_PATH}`)
  }
  console.log(`hard gates: ${failures.length === 0 ? 'pass' : `${failures.length} failed`}`)
  for (const failure of failures) console.error(` - ${failure}`)
  console.log(`report items: ${reportIssues.length === 0 ? 'all >= ' + REPORT_FLOOR : `${reportIssues.length} below ${REPORT_FLOOR}`}`)
  for (const issue of reportIssues) console.error(` - REPORT ${issue}`)
  if (failures.length > 0 || reportIssues.length > 0) process.exit(1)
}

main()
