// Everforest paint for DSH's form checkbox (the risk-confirmation dialog and the
// other `Checkbox` instances built from the same component).
//
// 2026-11-20 report (crop of the 「确认启用完全权限？」 dialog, green box with a
// black tick): 「浅色模式下对话里面的勾勾没问题了，这里看到还是黑色的」. Until DSH
// 0.2.2-rc.5 the shared `Checkbox` was a `_checkbox` label wrapping a native
// `<input type="checkbox">` with only `accent-color: var(--dsw-alias-brand-primary)`;
// Chromium paints the glyph from the accent's luminance (`#93B259` / `#A7C080`
// both get a BLACK check), so the sheet drew the box and the tick itself.
//
// 0.3.0-rc.1 changed that component (dsh-client-ui-primitives `Checkbox.tsx`):
// `appearance: none` plus a self-drawn 12px SVG check in a `_mark` span that DSH
// toggles with `input:checked:not(:indeterminate) + .mark { visibility: visible }`.
// Two consequences collide with the hand-drawn tick: the two marks stack in the
// same 16px box, and the box's own `appearance: none` would also outrank DSH's
// `@media (forced-colors: active)` fallback back to the native control.
//
// The sheet therefore keeps drawing the box body (idle tint, accent fill, cream
// ink) and hides DSH's `_mark` where the component provides one, so exactly one
// tick is painted; hosts that predate `_mark` (0.2.x, still inside the
// `engines.dsh` floor) keep the previous look unchanged. High-contrast mode
// restores the native control on both paths.
//
// Anchors are DSH's `_checkbox` / `_acknowledgement` local-name fragments, never
// the hashed module prefix. The selector ends in `input[type="checkbox"]`, so the
// question composer's own box (a span) and the markdown task list (no `_checkbox`
// ancestor) are untouched; the onboarding card uses a hidden input plus its own
// SVG indicator, which `[class*="_checkbox"]` does not match either.
//
// The module is a pure ESM source: no DOM, no state. `scripts/build.mjs`
// bundles it into `client.js`; `src/client-entry.js` owns the `<style>` element.

import { DSH_ANCHORS } from './css-utils.js'

/**
 * Every native form checkbox of the shared `Checkbox` component, plus the
 * risk-confirmation dialog's `_acknowledgement` label (which may only carry that
 * local name). `input[type="checkbox"]` keeps the markdown task list and the
 * question composer out.
 */
export const FORM_CHECKBOX = `:is(${DSH_ANCHORS.checkbox}, ${DSH_ANCHORS.acknowledgement}) input[type="checkbox"]`

/** The checked box: solid accent fill and the canvas tick. */
export const FORM_CHECKBOX_CHECKED = `${FORM_CHECKBOX}:checked`

/**
 * The tick DSH 0.3.0-rc.1 draws itself (`<span class="HASH_mark">` with a 12px SVG).
 * Hiding it keeps one tick — the sheet's own `::after` — on the shared box. The
 * rule outranks DSH's `input:checked:not(:indeterminate) + .mark` on specificity
 * (one extra `input[type="checkbox"]` attribute selector), so no `!important` is
 * needed. Hosts without the span match nothing.
 */
export const FORM_CHECKBOX_HOST_MARK = `${FORM_CHECKBOX_CHECKED}:not(:indeterminate) + [class*="_mark"]`

/** Keyboard focus ring; `appearance: none` removes the native one. */
export const FORM_CHECKBOX_FOCUS = `${FORM_CHECKBOX}:focus-visible`

/** The complete form-checkbox stylesheet: one rule per state, no variants. */
export function formCheckboxStyles () {
  return [
    `${FORM_CHECKBOX} {`,
    '  -webkit-appearance: none;',
    '  appearance: none;',
    '  box-sizing: border-box;',
    '  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 68%, transparent);',
    '  border-radius: 4px;',
    '  background-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);',
    '  position: relative;',
    '  cursor: pointer;',
    '}',
    '',
    `${FORM_CHECKBOX_CHECKED} {`,
    '  border-color: var(--dsw-alias-brand-primary);',
    '  background-color: var(--dsw-alias-brand-primary);',
    '}',
    '',
    `${FORM_CHECKBOX_CHECKED}::after {`,
    '  content: "";',
    '  position: absolute;',
    '  left: 50%;',
    '  top: 50%;',
    '  width: 4px;',
    '  height: 8px;',
    '  border: solid var(--dsw-alias-bg-base);',
    '  border-width: 0 1.5px 1.5px 0;',
    '  transform: translate(-50%, -58%) rotate(42deg);',
    '}',
    '',
    `${FORM_CHECKBOX_HOST_MARK} {`,
    '  visibility: hidden;',
    '}',
    '',
    `${FORM_CHECKBOX_FOCUS} {`,
    '  outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));',
    '  outline-offset: 2px;',
    '}',
    '',
    '/* Author colours are ignored in forced-colors mode; hand the control back to',
    ' * the system instead of painting a box the mode cannot recolour. */',
    '@media (forced-colors: active) {',
    `  ${FORM_CHECKBOX} {`,
    '    -webkit-appearance: auto;',
    '    appearance: auto;',
    '  }',
    '',
    `  ${FORM_CHECKBOX_CHECKED}::after {`,
    '    display: none;',
    '  }',
    '}',
    ''
  ].join('\n')
}
