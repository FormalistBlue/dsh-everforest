/**
 * Everforest Settings page (`settings.section` occupant).
 *
 * The page is built without JSX and without importing React: the client entry
 * injects `{ React, h, palette }` through `createSettingsComponent`, so the
 * same source runs inside the DSH client bundle (where `react` is supplied by
 * the module loader) and in plain Node tests (where a tiny mock React is
 * enough). Nothing here requires a `@deepseek-ai/*` package.
 *
 * 2026-12-31: the page follows the finalized Settings prototype. A single
 * rounded "Theme & appearance" module holds the appearance segmented control,
 * both three-card strength groups (mini workspace previews drawn from each
 * candidate palette) and a footer with the current pairing plus the seven
 * signature accents. "Restore defaults" lives in the page header.
 *
 * The Features section is Variant 2A ("controls above, inset stage below"):
 * every feature owns a standalone rounded card. The top row holds the title,
 * description and switch; below it sits a rounded preview frame using the real
 * color roles of the active theme (workspace-tree roles for the status pills,
 * session-triage roles for the jump bar, table-tools roles for the table).
 * Turning a switch off shows the matching off state in the preview.
 *
 * Styling uses only `--dsw-*` design tokens for interface colors. Palette and
 * role colors are Everforest data supplied inline by the injected palette /
 * theme role modules (artwork, not chrome).
 */

import { DEFAULT_STATE, FOREGROUNDS, RAMPS, STRENGTHS } from './palette.js'
import { FEATURE_DEFAULTS, FEATURE_KEYS, normalizeFeatures } from './features.js'
import { tokensFor } from './tokens.js'
import { tableToolsRoles } from './table-tools.js'
import { sessionTriageRoles } from './session-triage.js'
import { workspaceTreeRoles } from './workspace-tree.js'
import { workspaceGuideRoles } from './workspace-guides.js'
import {
  BLINK_INTERVAL_MS,
  BLINK_PAUSE_MS,
  CARET_WIDTH_PX,
  createCursorSpring,
  cursorAnimationRoles,
} from './cursor-animation.js'

/**
 * Stylesheet for the Settings page.
 *
 * Exported as a string so the client entry can install it as a plain
 * `<style data-plugin="dsh-everforest">` element (installed bundles have no
 * `styles.insert` helper) and remove it again on unload.
 */
export const SETTINGS_STYLES = `
.everforest-page {
  --everforest-border-width: .5px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  max-width: 660px;
  padding-bottom: 8px;
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-family, inherit);
  font-size: 13px;
  line-height: 20px;
}
.everforest-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;
}
.everforest-title {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}
.everforest-reset {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 4px 10px;
  border: var(--everforest-border-width) solid var(--dsw-alias-border-l3);
  border-radius: 7px;
  background: var(--dsw-alias-settings-card-fill);
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  transition: border-color .16s ease, background-color .16s ease, color .16s ease;
}
.everforest-reset[data-default='true'] {
  border-color: var(--dsw-alias-border-l2);
  background: none;
  color: var(--dsw-alias-label-tertiary);
}
.everforest-reset:hover {
  border-color: var(--dsw-alias-brand-primary);
}
.everforest-reset:focus-visible,
.everforest-appearance-option:focus-visible,
.everforest-theme-card:focus-visible,
.everforest-switch-control:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}

.everforest-theme-module {
  border: var(--everforest-border-width) solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2));
  border-radius: 14px;
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-2));
}
/* One-frame paint nudge (see observeThemeRepaint): the module briefly clips
   like it used to, which makes Blink record the card grids again without
   changing layout, scroll position or focus. */
.everforest-theme-module.everforest-repaint {
  overflow: clip;
}
.everforest-divider {
  border-top: var(--everforest-border-width) solid var(--dsw-alias-border-l1);
}
.everforest-appearance-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
}
.everforest-appearance-copy {
  min-width: 0;
}
.everforest-appearance-title {
  color: var(--dsw-alias-label-primary);
  font-size: 13.5px;
  font-weight: 600;
  line-height: 20px;
}
.everforest-appearance-actual {
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 16px;
}
.everforest-appearance-control {
  display: inline-flex;
  padding: 3px;
  border: var(--everforest-border-width) solid var(--dsw-alias-border-l2);
  border-radius: 9px;
  background: var(--dsw-alias-bg-base);
}
.everforest-appearance-option {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 6px 12px;
  border: var(--everforest-border-width) solid var(--dsw-alias-bg-base);
  border-radius: 6.5px;
  background: none;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  font: inherit;
  font-size: 12.5px;
  line-height: 18px;
  transition: border-color .16s ease, background-color .16s ease, color .16s ease;
}
.everforest-appearance-option:hover:not([aria-pressed='true']) {
  color: var(--dsw-alias-label-primary);
}
.everforest-appearance-option[aria-pressed='true'] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.everforest-appearance-option-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.everforest-appearance-option[aria-pressed='true'] .everforest-appearance-option-icon {
  color: var(--dsw-alias-brand-primary);
}
.everforest-theme-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
}
.everforest-theme-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.everforest-theme-group-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.everforest-theme-group-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  color: var(--dsw-alias-label-secondary);
}
.everforest-theme-group-icon[data-current='true'] {
  color: var(--dsw-alias-brand-primary);
}
.everforest-theme-group-title {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 18px;
}
.everforest-theme-group-title[data-current='true'] {
  color: var(--dsw-alias-label-primary);
}
.everforest-live-badge {
  display: inline-flex;
  align-items: center;
  padding: 0 6px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);
  color: var(--dsw-alias-brand-primary);
  font-size: 11px;
  font-weight: 500;
  line-height: 17px;
  white-space: nowrap;
}
.everforest-theme-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
@media (max-width: 639px) {
  .everforest-theme-cards {
    grid-template-columns: 1fr;
  }
}
.everforest-theme-card {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: 100%;
  margin: 0;
  padding: 7px;
  border: var(--everforest-border-width) solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  font: inherit;
  text-align: left;
  transition: border-color .16s ease, transform .16s ease, box-shadow .16s ease;
}
.everforest-theme-card:hover {
  border-color: var(--dsw-alias-border-l4);
  transform: translateY(-1px);
}
.everforest-theme-card.everforest-is-live[aria-pressed='true'] {
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 .5px var(--dsw-alias-brand-primary), 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);
}
.everforest-theme-card:not(.everforest-is-live)[aria-pressed='true'] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 62%, var(--dsw-alias-border-l2));
}
.everforest-theme-card:not(.everforest-is-live)[aria-pressed='true']:hover {
  border-color: var(--dsw-alias-brand-primary);
}
.everforest-theme-card-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 4px 0;
}
.everforest-theme-card-name {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.everforest-theme-card-strength {
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
}
.everforest-default-badge {
  display: inline-flex;
  align-items: center;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.everforest-radio {
  flex: none;
  display: inline-block;
  box-sizing: border-box;
  width: 17px;
  height: 17px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 50%;
  corner-shape: round;
  opacity: .35;
  transition: opacity .16s ease, border-color .16s ease;
}
.everforest-theme-card:hover .everforest-radio {
  opacity: .85;
  border-color: var(--dsw-alias-border-l4);
}
.everforest-check {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  corner-shape: round;
}
.everforest-theme-card.everforest-is-live .everforest-check {
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-bg-base);
}
.everforest-theme-card:not(.everforest-is-live) .everforest-check {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, transparent);
  color: var(--dsw-alias-brand-primary);
}

/* Mini workspace preview inside each strength card. */
.everforest-mini-preview {
  display: flex;
  width: 100%;
  height: 82px;
  overflow: hidden;
  border-radius: 8px;
  box-sizing: border-box;
}
.everforest-mini-side {
  box-sizing: border-box;
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 4px;
  width: 29%;
  height: 100%;
  padding: 6px;
}
.everforest-mini-dots {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 2px;
}
.everforest-mini-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  corner-shape: round;
}
.everforest-mini-status {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  width: 100%;
  height: 10px;
  padding: 0 4px;
  border-radius: 3px;
}
.everforest-mini-status-line {
  display: block;
  width: 28px;
  height: 2.5px;
  border-radius: 9999px;
}
.everforest-mini-side-line1,
.everforest-mini-side-line2 {
  display: block;
  height: 3px;
  border-radius: 9999px;
}
.everforest-mini-side-line1 {
  width: 78%;
  margin-top: 2px;
}
.everforest-mini-side-line2 {
  width: 62%;
}
.everforest-mini-side-foot {
  display: block;
  width: 20px;
  height: 3px;
  margin-top: auto;
  border-radius: 9999px;
}
.everforest-mini-main {
  box-sizing: border-box;
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  height: 100%;
  padding: 8px;
}
.everforest-mini-row-top {
  display: flex;
  justify-content: flex-end;
}
.everforest-mini-bubble {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  width: 54%;
  height: 11px;
  padding: 0 6px;
  border-radius: 4px;
}
.everforest-mini-bubble-line {
  display: block;
  width: 100%;
  height: 2.5px;
  border-radius: 9999px;
}
.everforest-mini-mid {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.everforest-mini-msg-row {
  display: flex;
  align-items: center;
  gap: 4px;
}
.everforest-mini-msg-bar1,
.everforest-mini-msg-bar2 {
  display: block;
  height: 3px;
  border-radius: 9999px;
}
.everforest-mini-msg-bar1 {
  width: 36%;
}
.everforest-mini-msg-bar2 {
  width: 42%;
}
.everforest-mini-code {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px;
  border-radius: 4px;
}
.everforest-mini-code-row {
  display: flex;
  align-items: center;
  gap: 4px;
}
.everforest-mini-code-indent {
  padding-left: 8px;
}
.everforest-mini-token {
  display: block;
  height: 2.5px;
  border-radius: 9999px;
}
.everforest-mini-input {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 11px;
  padding: 0 6px;
  border-radius: 9999px;
}
.everforest-mini-input-line {
  display: block;
  width: 32px;
  height: 2.5px;
  border-radius: 9999px;
}
.everforest-mini-input-dot {
  display: block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  corner-shape: round;
}

.everforest-theme-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 16px;
  border-end-start-radius: 13.5px;
  border-end-end-radius: 13.5px;
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 38%, var(--dsw-alias-settings-card-fill));
}
.everforest-theme-footer-text {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.everforest-theme-footer-dots {
  display: flex;
  align-items: center;
  gap: 6px;
}
.everforest-theme-footer-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  corner-shape: round;
  opacity: .85;
}

/* Variant 2A: one standalone card per feature, controls above an inset stage. */
.everforest-features {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.everforest-features-head {
  display: flex;
  align-items: center;
  padding: 0 2px;
}
.everforest-features-title {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
}
.everforest-feature-cards {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.everforest-feature-card {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border: var(--everforest-border-width) solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2));
  border-radius: 12px;
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-2));
  transition: border-color .18s ease, background-color .18s ease;
}
.everforest-feature-card:hover {
  border-color: var(--dsw-alias-border-l3);
}
.everforest-feature-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 0 2px;
}
.everforest-feature-copy {
  min-width: 0;
}
.everforest-feature-title {
  color: var(--dsw-alias-label-primary);
  font-size: 13.5px;
  font-weight: 500;
  line-height: 20px;
}
.everforest-feature-desc {
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 16px;
}
.everforest-feature-switch-wrap {
  flex: none;
  padding-top: 2px;
}
.everforest-switch-control {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  flex: none;
  width: 34px;
  height: 19px;
  margin: 0;
  padding: 2px;
  border: none;
  border-radius: 9999px;
  corner-shape: round;
  background: var(--dsw-alias-border-l3);
  cursor: pointer;
  transition: background-color .18s ease;
}
.everforest-switch-control[aria-checked='true'] {
  background: var(--dsw-alias-brand-primary);
}
.everforest-switch-thumb {
  display: block;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsw-alias-bg-base);
  box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 14%, transparent);
  transition: transform .18s cubic-bezier(.22, 1, .36, 1);
}
.everforest-switch-control[aria-checked='true'] .everforest-switch-thumb {
  transform: translateX(15px);
}
.everforest-feature-preview {
  box-sizing: border-box;
  padding: 10px;
  border: var(--everforest-border-width) solid var(--dsw-alias-border-l1);
  border-radius: 9px;
}

/* Feature previews reuse the real workspace / triage / table primitives. */
.everforest-preview-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.everforest-preview-row {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 33px;
  padding: 6.5px 10px;
  border-radius: 7px;
}
.everforest-preview-row-main {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.everforest-preview-row-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
}
.everforest-preview-row-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
}
.everforest-preview-row-icon.everforest-chevron {
  opacity: .75;
}
.everforest-preview-row-icon.everforest-folder {
  opacity: .85;
}
.everforest-preview-row-end {
  flex: none;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  height: 20px;
  min-height: 20px;
}
.everforest-preview-guides {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.everforest-preview-guide-row {
  position: relative;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 26px;
  padding: 3px 10px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 18px;
}
.everforest-preview-guide-row .everforest-preview-row-icon.everforest-folder {
  opacity: 1;
}
.everforest-preview-guide-bar {
  position: absolute;
  top: -1px;
  bottom: -1px;
  width: 1px;
  pointer-events: none;
}
.everforest-preview-guide-bar.everforest-is-end {
  bottom: 4px;
  border-bottom-left-radius: 1px;
  border-bottom-right-radius: 1px;
}
.everforest-preview-guide-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1 1 auto;
  min-width: 0;
}
.everforest-preview-guide-time {
  flex: none;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  opacity: .75;
}
.everforest-preview-island {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  padding: 3.5px 7px;
  border-radius: 9999px;
  corner-shape: round;
  box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent);
  cursor: pointer;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.everforest-preview-chip {
  display: inline-flex;
  align-items: center;
  gap: 3.5px;
  line-height: 1;
}
.everforest-preview-dot {
  display: inline-block;
  flex: none;
  width: 6.5px;
  height: 6.5px;
  border-radius: 50%;
  corner-shape: round;
}
.everforest-preview-spinner {
  display: inline-block;
  flex: none;
  box-sizing: border-box;
  width: 9.5px;
  height: 9.5px;
  border-width: 1.7px;
  border-style: solid;
  border-radius: 50%;
  corner-shape: round;
  animation: everforest-preview-spin .9s linear infinite;
}
@keyframes everforest-preview-spin {
  to { transform: rotate(360deg); }
}
.everforest-preview-off {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.everforest-preview-off-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  opacity: .7;
}
.everforest-preview-off-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.everforest-preview-triage {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 0 2px;
  border-bottom-width: 1px;
  border-bottom-style: solid;
}
.everforest-preview-triage-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4.5px;
  flex: 1 1 auto;
  padding: 5px 4px 7.5px;
  border-radius: 6px 6px 0 0;
  background: none;
  cursor: pointer;
  font-size: 11.5px;
  line-height: 1;
  white-space: nowrap;
  transition: background-color .14s ease;
}
.everforest-preview-triage-tab:hover {
  background-color: var(--everforest-triage-hover);
}
.everforest-preview-triage-line {
  position: absolute;
  bottom: -1px;
  left: 16%;
  right: 16%;
  height: 2px;
  border-radius: 9999px;
  pointer-events: none;
}
.everforest-preview-table-wrap {
  overflow: hidden;
  transition: border-color .2s ease, border-radius .2s ease;
}
.everforest-preview-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 11.5px;
  line-height: 1.35;
}
.everforest-preview-table th,
.everforest-preview-table td {
  padding: 5.5px 10px;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: background-color .18s ease, border-color .18s ease;
}
.everforest-preview-table th {
  position: relative;
}
.everforest-preview-table.everforest-table-enhanced tbody tr:hover td {
  background-color: var(--everforest-table-hover) !important;
}
.everforest-table-resizer {
  position: absolute;
  top: 0;
  right: -3px;
  bottom: 0;
  z-index: 3;
  display: flex;
  justify-content: center;
  width: 7px;
  cursor: col-resize;
}
.everforest-table-resizer::after {
  content: "";
  width: 2px;
  height: 100%;
  background: var(--everforest-table-handle);
  opacity: 0;
  transition: opacity .14s ease;
}
.everforest-table-resizer:hover::after,
.everforest-table-resizer:active::after,
.everforest-table-resizer.everforest-is-dragging::after {
  opacity: .9;
}
.everforest-preview-cursor-box {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 9px 12px;
  border-radius: 7px;
  font-size: 12px;
  line-height: 20px;
  overflow: hidden;
  cursor: text;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.everforest-preview-cursor-selection {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}
.everforest-preview-cursor-sel {
  position: absolute;
  display: none;
  border-radius: 2px;
  pointer-events: none;
}
.everforest-preview-cursor-line {
  position: relative;
  z-index: 1;
  display: block;
  height: 20px;
  line-height: 20px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.everforest-preview-cursor-text {
  display: inline;
}
.everforest-preview-cursor-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 2;
}
@media (prefers-reduced-motion: reduce) {
  .everforest-preview-spinner {
    animation: none;
  }
  .everforest-reset,
  .everforest-appearance-option,
  .everforest-theme-card,
  .everforest-radio,
  .everforest-switch-control,
  .everforest-switch-thumb,
  .everforest-feature-card,
  .everforest-preview-triage-tab,
  .everforest-preview-table th,
  .everforest-preview-table td {
    transition: none;
  }
}
`

/** Color schemes in display order (dark group first, then light). */
const GROUP_SCHEMES = ['dark', 'light']

/** Appearance preferences in display order (Light, Dark, Follow system). */
const APPEARANCE_OPTIONS = ['light', 'dark', 'system']

/** Fallback strength order, used when the palette module is not yet readable. */
const FALLBACK_STRENGTHS = ['hard', 'medium', 'soft']

/** Class present only for the one-frame repaint nudge. */
const REPAINT_CLASS = 'everforest-repaint'

/**
 * Nudge the theme module's paint after a resize or when the card grids come
 * back into view.
 *
 * Chromium 152 (Electron 44, DSH desktop) can leave a subtree unpainted after
 * the window is resized while it sits outside the scrollport. The module no
 * longer builds a rounded overflow clip (the footer rounds its own corners),
 * but the page still lives inside the host's container queries and scroller.
 * A one-frame clip on the module makes the browser record the card grids
 * again; it changes no layout, scroll position, focus or selection.
 *
 * @param {Element | null} root - the `.everforest-page` element.
 * @param {object | undefined} [scope] - window-like object; a missing/bare
 *   scope (unit tests, SSR) returns a no-op disposer.
 * @returns {() => void} disposer that disconnects observers and clears the
 *   pending frame.
 */
export function observeThemeRepaint(root, scope = typeof window === 'undefined' ? undefined : window) {
  const module = root && typeof root.querySelector === 'function'
    ? root.querySelector('.everforest-theme-module')
    : null
  if (
    !module
    || !module.classList
    || typeof module.classList.add !== 'function'
    || typeof module.classList.remove !== 'function'
    || !scope
    || typeof scope !== 'object'
  ) {
    return () => {}
  }
  const schedule = typeof scope.requestAnimationFrame === 'function'
    ? (callback) => scope.requestAnimationFrame(callback)
    : (callback) => setTimeout(callback, 16)
  const cancel = typeof scope.cancelAnimationFrame === 'function'
    ? (handle) => scope.cancelAnimationFrame(handle)
    : (handle) => clearTimeout(handle)
  let pending = null
  const finish = () => {
    pending = null
    module.classList.remove(REPAINT_CLASS)
  }
  const nudge = () => {
    if (pending !== null) return
    module.classList.add(REPAINT_CLASS)
    // Stay on for one painted frame, then drop the clip again.
    pending = schedule(() => { pending = schedule(finish) })
  }
  const disposers = []
  if (typeof scope.ResizeObserver === 'function') {
    const observer = new scope.ResizeObserver(nudge)
    observer.observe(module)
    disposers.push(() => observer.disconnect())
  }
  if (typeof scope.IntersectionObserver === 'function' && typeof root.querySelectorAll === 'function') {
    const observer = new scope.IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry && entry.isIntersecting) {
          nudge()
          break
        }
      }
    })
    for (const grid of root.querySelectorAll('.everforest-theme-cards')) observer.observe(grid)
    disposers.push(() => observer.disconnect())
  }
  if (typeof scope.addEventListener === 'function') {
    scope.addEventListener('resize', nudge, { passive: true })
    disposers.push(() => {
      if (typeof scope.removeEventListener === 'function') scope.removeEventListener('resize', nudge)
    })
  }
  return () => {
    for (const dispose of disposers) dispose()
    if (pending !== null) cancel(pending)
    pending = null
    module.classList.remove(REPAINT_CLASS)
  }
}

/** Locale keys for the three sample lines inside the cursor animation preview. */
const CURSOR_PREVIEW_LINE_KEYS = [
  'preview.cursor.line1',
  'preview.cursor.line2',
  'preview.cursor.line3',
]

/**
 * Choreographed patrol path for the cursor preview.
 *
 * Columns are expressed as a ratio of each line's length plus a character
 * offset so the same sequence works naturally for both Chinese (~14 chars) and
 * English (~35 chars) copy, covering short typing steps (50ms spring), long
 * horizontal sweeps and diagonal cross-line leaps (125ms elastic trail).
 */
const CURSOR_PREVIEW_STEPS = [
  { line: 0, ratio: 0.25, delta: 0, wait: 850 },
  { line: 0, ratio: 0.25, delta: 1, wait: 220 },
  { line: 0, ratio: 0.25, delta: 2, wait: 220 },
  { line: 0, ratio: 0.25, delta: 3, wait: 220 },
  { line: 0, ratio: 0.25, delta: 4, wait: 950 },
  { line: 2, ratio: 0.92, delta: 0, wait: 1250 },
  { line: 2, ratio: 0.14, delta: 0, wait: 1050 },
  { line: 0, ratio: 0.88, delta: 0, wait: 1250 },
  { line: 1, ratio: 0.34, delta: 0, wait: 1100 },
  { line: 1, ratio: 0.82, delta: 0, wait: 1000 },
]

/** Pause automatic patrol after a manual click inside the preview (ms). */
const CURSOR_PREVIEW_MANUAL_PAUSE_MS = 3200

/**
 * Compute vertically centered caret `{ y, height }` aligned to the visible
 * glyph ink bounds rather than the raw inline font-box (whose descender space
 * often shifts carets downward relative to CJK and uppercase Latin glyphs).
 *
 * @param {number} caretTop - inline text-run top relative to the canvas origin.
 * @param {number} caretHeight - inline text-run height.
 * @param {number} lineHeight - containing line-box height.
 * @param {number} fontSize - computed font size in px.
 * @param {{ fontAscent: number, fontDescent: number, inkAscent: number, inkDescent: number } | null} [fontMetrics]
 * @returns {{ y: number, height: number }}
 */
export function computeVerticalCaretMetrics(caretTop, caretHeight, lineHeight, fontSize, fontMetrics = null) {
  const safeFontSize = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 12
  const safeCaretTop = Number.isFinite(caretTop) ? caretTop : 0
  const safeCaretHeight = Number.isFinite(caretHeight) && caretHeight > 0 ? caretHeight : safeFontSize * 1.3
  const maxHeight = Number.isFinite(lineHeight) && lineHeight > 6 ? lineHeight - 4 : safeFontSize * 1.3
  const minHeight = Math.round(safeFontSize * 1.15)
  const height = Math.max(minHeight, Math.min(maxHeight, Math.round(safeFontSize * 1.2)))
  const boxCenterY = safeCaretTop + safeCaretHeight / 2

  if (
    fontMetrics
    && Number.isFinite(fontMetrics.fontAscent)
    && Number.isFinite(fontMetrics.fontDescent)
    && Number.isFinite(fontMetrics.inkAscent)
    && Number.isFinite(fontMetrics.inkDescent)
    && fontMetrics.fontAscent > 0
    && fontMetrics.fontDescent >= 0
    && fontMetrics.inkAscent > 0
    && fontMetrics.inkDescent >= 0
  ) {
    const fontTotal = fontMetrics.fontAscent + fontMetrics.fontDescent
    if (fontTotal > 0) {
      const baselineY = safeCaretTop + safeCaretHeight * (fontMetrics.fontAscent / fontTotal)
      const inkTop = baselineY - fontMetrics.inkAscent
      // Cap descent influence so Latin descenders or antialias halos do not drag the caret down.
      const inkBottom = baselineY + Math.min(fontMetrics.inkDescent, safeFontSize * 0.14)
      const inkCenterY = (inkTop + inkBottom) / 2
      const blendedCenterY = (boxCenterY + inkCenterY) / 2
      const clampedCenterY = Math.max(boxCenterY - 1.5, Math.min(boxCenterY + 1, blendedCenterY))
      return { y: clampedCenterY - height / 2, height }
    }
  }

  return { y: boxCenterY - height / 2, height }
}

/**
 * Resolve ordered per-line selection slices between `anchor` and `focus`.
 * Supports single-line, multi-line, forward and backward drags.
 *
 * @param {{ line: number, col: number } | null} anchor
 * @param {{ line: number, col: number } | null} focus
 * @param {number[]} lineLengths
 * @returns {Array<{ line: number, startCol: number, endCol: number }>}
 */
export function computeSelectionRanges(anchor, focus, lineLengths) {
  if (!anchor || !focus || !Array.isArray(lineLengths) || lineLengths.length === 0) return []
  if (anchor.line === focus.line && anchor.col === focus.col) return []
  const forward = anchor.line < focus.line || (anchor.line === focus.line && anchor.col <= focus.col)
  const rawStart = forward ? anchor : focus
  const rawEnd = forward ? focus : anchor
  const maxLine = lineLengths.length - 1
  const startLine = Math.max(0, Math.min(maxLine, rawStart.line))
  const endLine = Math.max(0, Math.min(maxLine, rawEnd.line))
  const slices = []
  for (let line = startLine; line <= endLine; line += 1) {
    const len = Math.max(0, lineLengths[line] ?? 0)
    const startCol = line === startLine ? Math.max(0, Math.min(len, rawStart.col)) : 0
    const endCol = line === endLine ? Math.max(0, Math.min(len, rawEnd.col)) : len
    if (endCol > startCol) slices.push({ line, startCol, endCol })
  }
  return slices
}

/**
 * Drive the live multi-line cursor preview inside `.everforest-preview-cursor-box`.
 *
 * Uses the same four-corner critically damped spring (`createCursorSpring`) as
 * the real editor overlay, runs `requestAnimationFrame` only while corners are
 * in motion, pauses when hidden or under `prefers-reduced-motion: reduce`, and
 * lets the user click or drag-select across lines to see the animated caret
 * follow the moving selection edge.
 *
 * @param {Element | null} box - the `.everforest-preview-cursor-box` element.
 * @param {{ current: { enabled: boolean, color: string, offColor: string } }} configRef
 * @param {object | undefined} [scope] - window-like object; bare environments return no-ops.
 * @returns {{ sync: (triggerDemo?: boolean) => void, dispose: () => void }}
 */
export function observeCursorPreview(box, configRef, scope = typeof window === 'undefined' ? undefined : window) {
  const noop = { sync: () => {}, dispose: () => {} }
  if (
    !box
    || typeof box.querySelector !== 'function'
    || typeof box.querySelectorAll !== 'function'
    || !scope
    || typeof scope !== 'object'
  ) {
    return noop
  }
  const canvas = box.querySelector('.everforest-preview-cursor-canvas')
  if (!canvas || typeof canvas.getContext !== 'function') return noop
  const ctx = canvas.getContext('2d')
  if (!ctx) return noop

  const doc = box.ownerDocument || (typeof scope.document === 'object' ? scope.document : null)
  const now = () => (
    scope.performance && typeof scope.performance.now === 'function'
      ? scope.performance.now()
      : Date.now()
  )
  const requestFrame = typeof scope.requestAnimationFrame === 'function'
    ? (callback) => scope.requestAnimationFrame(callback)
    : null
  const cancelFrame = typeof scope.cancelAnimationFrame === 'function'
    ? (handle) => scope.cancelAnimationFrame(handle)
    : null
  const setTimer = typeof scope.setTimeout === 'function'
    ? (callback, ms) => scope.setTimeout(callback, ms)
    : setTimeout
  const clearTimer = typeof scope.clearTimeout === 'function'
    ? (handle) => scope.clearTimeout(handle)
    : clearTimeout

  const spring = createCursorSpring()
  let disposed = false
  let initFrameHandle = null
  let frameHandle = null
  let stepTimer = null
  let blinkTimer = null
  let blinkVisible = true
  let stepIndex = 0
  let currentPos = { line: 0, col: 0 }
  let selectionAnchor = null
  let selectionFocus = null
  let dragging = false
  let activePointerId = null
  let dragCleanup = null
  let canvasWidth = 0
  let canvasHeight = 0
  let canvasDpr = 1
  let cachedFontKey = ''
  let cachedFontMetrics = null
  let lastLinesSignature = ''
  let lastEnabled = configRef && configRef.current ? configRef.current.enabled !== false : true

  function currentConfig() {
    const cfg = configRef && configRef.current ? configRef.current : {}
    return {
      enabled: cfg.enabled !== false,
      color: typeof cfg.color === 'string' && cfg.color ? cfg.color : '#A7C080',
      offColor: typeof cfg.offColor === 'string' && cfg.offColor ? cfg.offColor : '#D3C6AA',
    }
  }

  function isReducedMotion() {
    try {
      return typeof scope.matchMedia === 'function'
        && scope.matchMedia('(prefers-reduced-motion: reduce)').matches === true
    } catch {
      return false
    }
  }

  function isHidden() {
    return doc !== null && doc.hidden === true
  }

  function getTextSpans() {
    return Array.from(box.querySelectorAll('.everforest-preview-cursor-text'))
  }

  function readFontMetrics(span, spans) {
    if (typeof scope.getComputedStyle !== 'function' || typeof ctx.measureText !== 'function') return null
    const cs = scope.getComputedStyle(span)
    if (!cs) return null
    const fontStyle = cs.fontStyle || 'normal'
    const fontWeight = cs.fontWeight || '400'
    const fontSize = cs.fontSize || '12px'
    const fontFamily = cs.fontFamily || 'sans-serif'
    const fontSpec = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`
    const rawSample = spans.map((node) => node.textContent || '').join('')
    const stripped = rawSample.replace(/[，。；：、,.!?;:()（）「」【】\s]/g, '')
    const sample = stripped || rawSample || 'Hg'
    const key = fontSpec + '|' + sample
    if (key === cachedFontKey) return cachedFontMetrics
    cachedFontKey = key
    try {
      ctx.save()
      ctx.font = fontSpec
      const measured = ctx.measureText(sample)
      ctx.restore()
      if (
        measured
        && Number.isFinite(measured.fontBoundingBoxAscent)
        && Number.isFinite(measured.fontBoundingBoxDescent)
        && Number.isFinite(measured.actualBoundingBoxAscent)
        && Number.isFinite(measured.actualBoundingBoxDescent)
        && measured.fontBoundingBoxAscent > 0
        && measured.actualBoundingBoxAscent > 0
      ) {
        cachedFontMetrics = {
          fontAscent: measured.fontBoundingBoxAscent,
          fontDescent: measured.fontBoundingBoxDescent,
          inkAscent: measured.actualBoundingBoxAscent,
          inkDescent: measured.actualBoundingBoxDescent,
        }
      } else {
        cachedFontMetrics = null
      }
    } catch {
      cachedFontMetrics = null
    }
    return cachedFontMetrics
  }

  function measureCaret(lineIdx, colIdx) {
    const spans = getTextSpans()
    const span = spans[lineIdx]
    if (!span || typeof span.getBoundingClientRect !== 'function' || typeof canvas.getBoundingClientRect !== 'function') {
      return null
    }
    const originRect = canvas.getBoundingClientRect()
    if (!(originRect.width > 0 && originRect.height > 0)) return null
    const lineEl = span.parentElement || span
    const lineRect = typeof lineEl.getBoundingClientRect === 'function' ? lineEl.getBoundingClientRect() : span.getBoundingClientRect()
    const textNode = span.firstChild
    const cs = typeof scope.getComputedStyle === 'function' ? scope.getComputedStyle(span) : null
    const fontSize = cs && Number.isFinite(Number.parseFloat(cs.fontSize)) ? Number.parseFloat(cs.fontSize) : 12
    const fontMetrics = readFontMetrics(span, spans)

    let caretRect = null
    if (textNode && textNode.nodeType === 3 && doc && typeof doc.createRange === 'function') {
      const text = textNode.nodeValue || ''
      const clamped = Math.max(0, Math.min(text.length, colIdx))
      const range = doc.createRange()
      range.setStart(textNode, clamped)
      range.setEnd(textNode, clamped)
      const rects = typeof range.getClientRects === 'function' ? range.getClientRects() : null
      if (rects && rects.length > 0 && rects[0].height > 0) {
        caretRect = rects[0]
      } else if (clamped === text.length && text.length > 0) {
        range.selectNodeContents(textNode)
        const fullRect = range.getBoundingClientRect()
        if (fullRect && fullRect.height > 0) {
          caretRect = { left: fullRect.right, top: fullRect.top, height: fullRect.height }
        }
      }
    }
    if (!caretRect) {
      const fallback = span.getBoundingClientRect()
      caretRect = { left: fallback.left, top: fallback.top, height: fallback.height || fontSize * 1.3 }
    }

    const rawX = caretRect.left - originRect.left
    const maxX = Math.max(1, originRect.width - CARET_WIDTH_PX - 1)
    const x = Math.max(1, Math.min(maxX, rawX))
    const vertical = computeVerticalCaretMetrics(
      caretRect.top - originRect.top,
      caretRect.height,
      lineRect.height,
      fontSize,
      fontMetrics,
    )
    return { x, y: vertical.y, width: CARET_WIDTH_PX, height: vertical.height }
  }

  function syncCanvasSize() {
    if (typeof canvas.getBoundingClientRect !== 'function') return false
    const rect = canvas.getBoundingClientRect()
    if (!(rect.width > 0 && rect.height > 0)) return false
    const dpr = Number.isFinite(scope.devicePixelRatio) && scope.devicePixelRatio > 0 ? scope.devicePixelRatio : 1
    const w = Math.max(1, Math.round(rect.width * dpr))
    const h = Math.max(1, Math.round(rect.height * dpr))
    if (w !== canvasWidth || h !== canvasHeight || dpr !== canvasDpr) {
      canvasWidth = w
      canvasHeight = h
      canvasDpr = dpr
      canvas.width = w
      canvas.height = h
    }
    return true
  }

  function clearCanvas() {
    if (typeof ctx.setTransform === 'function') ctx.setTransform(1, 0, 0, 1, 0, 0)
    if (typeof ctx.clearRect === 'function') ctx.clearRect(0, 0, canvas.width || canvasWidth, canvas.height || canvasHeight)
  }

  function paint(animatedCorners) {
    if (disposed || !syncCanvasSize()) return
    clearCanvas()
    const target = spring.getTarget()
    if (!target) return
    if (!animatedCorners && !blinkVisible) return
    const cfg = currentConfig()
    const fill = cfg.enabled ? cfg.color : cfg.offColor

    if (typeof ctx.save === 'function') ctx.save()
    if (typeof ctx.setTransform === 'function') ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0)
    ctx.fillStyle = fill
    if (animatedCorners && animatedCorners.length === 4) {
      ctx.beginPath()
      ctx.moveTo(animatedCorners[0].x, animatedCorners[0].y)
      ctx.lineTo(animatedCorners[1].x, animatedCorners[1].y)
      ctx.lineTo(animatedCorners[2].x, animatedCorners[2].y)
      ctx.lineTo(animatedCorners[3].x, animatedCorners[3].y)
      ctx.closePath()
      ctx.fill()
    } else {
      const sx = Math.round(target.x * canvasDpr) / canvasDpr
      const sy = Math.round(target.y * canvasDpr) / canvasDpr
      const sw = Math.max(1, Math.round(target.width * canvasDpr)) / canvasDpr
      const sh = Math.max(1, Math.round(target.height * canvasDpr)) / canvasDpr
      ctx.fillRect(sx, sy, sw, sh)
    }
    if (typeof ctx.restore === 'function') ctx.restore()
  }

  function stopInitFrame() {
    if (initFrameHandle !== null && cancelFrame !== null) cancelFrame(initFrameHandle)
    initFrameHandle = null
  }

  function stopFrame() {
    if (frameHandle !== null && cancelFrame !== null) cancelFrame(frameHandle)
    frameHandle = null
  }

  function stopBlink() {
    if (blinkTimer !== null) clearTimer(blinkTimer)
    blinkTimer = null
  }

  function stopStep() {
    if (stepTimer !== null) clearTimer(stepTimer)
    stepTimer = null
  }

  function scheduleBlink(delayMs) {
    stopBlink()
    if (disposed || isHidden() || isReducedMotion() || spring.isActive()) return
    blinkTimer = setTimer(() => {
      blinkTimer = null
      if (disposed || isHidden() || isReducedMotion() || spring.isActive()) return
      blinkVisible = !blinkVisible
      paint(null)
      scheduleBlink(BLINK_INTERVAL_MS)
    }, delayMs)
  }

  function runFrame() {
    frameHandle = null
    if (disposed || isHidden()) return
    const target = spring.getTarget()
    if (!target) return
    const cfg = currentConfig()
    const corners = spring.update(target, now(), { logicalChanged: false })
    paint(cfg.enabled ? corners : null)
    if (cfg.enabled && spring.isActive() && requestFrame !== null) {
      frameHandle = requestFrame(runFrame)
    } else {
      if (!cfg.enabled) spring.snap(target, now())
      scheduleBlink(BLINK_PAUSE_MS)
    }
  }

  function moveTo(lineIdx, colIdx, options = {}) {
    const geom = measureCaret(lineIdx, colIdx)
    if (!geom) return
    currentPos = { line: lineIdx, col: colIdx }
    const cfg = currentConfig()
    const snap = options.snap === true || !cfg.enabled || isReducedMotion()
    const timestamp = now()
    blinkVisible = true
    stopBlink()
    stopFrame()
    if (snap) {
      spring.snap(geom, timestamp)
      paint(null)
      scheduleBlink(BLINK_PAUSE_MS)
      return
    }
    const corners = spring.update(geom, timestamp, { snapImmediately: false, logicalChanged: true })
    paint(corners)
    if (spring.isActive() && requestFrame !== null) {
      frameHandle = requestFrame(runFrame)
    } else {
      scheduleBlink(BLINK_PAUSE_MS)
    }
  }

  function resolveStepTarget(index) {
    const step = CURSOR_PREVIEW_STEPS[index % CURSOR_PREVIEW_STEPS.length]
    const spans = getTextSpans()
    const lineIdx = Math.max(0, Math.min(spans.length - 1, step.line))
    const text = spans[lineIdx] ? (spans[lineIdx].textContent || '') : ''
    const col = Math.max(0, Math.min(text.length, Math.round(text.length * step.ratio) + (step.delta || 0)))
    return { line: lineIdx, col, wait: step.wait }
  }

  function renderSelection() {
    const selNodes = Array.from(box.querySelectorAll('.everforest-preview-cursor-sel'))
    const spans = getTextSpans()
    const lineLengths = spans.map((node) => (node.textContent || '').length)
    const slices = computeSelectionRanges(selectionAnchor, selectionFocus, lineLengths)
    if (typeof box.setAttribute === 'function') {
      box.setAttribute('data-has-selection', slices.length > 0 ? 'true' : 'false')
    }
    if (selNodes.length === 0) return
    const byLine = new Map()
    for (const slice of slices) byLine.set(slice.line, slice)
    for (let i = 0; i < selNodes.length; i += 1) {
      const node = selNodes[i]
      if (!node || !node.style) continue
      const slice = byLine.get(i)
      if (!slice) {
        node.style.display = 'none'
        continue
      }
      const startGeom = measureCaret(slice.line, slice.startCol)
      const endGeom = measureCaret(slice.line, slice.endCol)
      if (!startGeom || !endGeom || !(endGeom.x > startGeom.x)) {
        node.style.display = 'none'
        continue
      }
      node.style.display = 'block'
      node.style.left = startGeom.x + 'px'
      node.style.top = Math.max(0, startGeom.y - 1) + 'px'
      node.style.width = (endGeom.x - startGeom.x) + 'px'
      node.style.height = (startGeom.height + 2) + 'px'
    }
  }

  function clearSelection() {
    selectionAnchor = null
    selectionFocus = null
    renderSelection()
  }

  function scheduleNextStep(delayOverride) {
    stopStep()
    if (disposed || dragging || isHidden() || isReducedMotion()) return
    const current = CURSOR_PREVIEW_STEPS[stepIndex % CURSOR_PREVIEW_STEPS.length]
    const delay = typeof delayOverride === 'number' ? delayOverride : current.wait
    stepTimer = setTimer(() => {
      stepTimer = null
      if (disposed || dragging || isHidden() || isReducedMotion()) return
      clearSelection()
      stepIndex = (stepIndex + 1) % CURSOR_PREVIEW_STEPS.length
      const next = resolveStepTarget(stepIndex)
      moveTo(next.line, next.col)
      scheduleNextStep()
    }, delay)
  }

  function snapCurrentPosition() {
    const spans = getTextSpans()
    const sig = spans.map((node) => node.textContent || '').join('\n')
    if (sig !== lastLinesSignature) {
      lastLinesSignature = sig
      cachedFontKey = ''
      cachedFontMetrics = null
      selectionAnchor = null
      selectionFocus = null
    }
    const lineIdx = Math.max(0, Math.min(spans.length - 1, currentPos.line))
    const len = spans[lineIdx] ? (spans[lineIdx].textContent || '').length : 0
    const col = Math.max(0, Math.min(len, currentPos.col))
    moveTo(lineIdx, col, { snap: true })
    renderSelection()
  }

  function hitTestPoint(clientX, clientY) {
    const spans = getTextSpans()
    if (spans.length === 0) return null
    let bestLine = 0
    let bestDistY = Infinity
    for (let i = 0; i < spans.length; i += 1) {
      const host = spans[i].parentElement || spans[i]
      if (typeof host.getBoundingClientRect !== 'function') continue
      const r = host.getBoundingClientRect()
      const dy = Math.abs(clientY - (r.top + r.bottom) / 2)
      if (dy < bestDistY) {
        bestDistY = dy
        bestLine = i
      }
    }
    const originRect = canvas.getBoundingClientRect()
    const targetX = clientX - originRect.left
    const text = spans[bestLine] ? (spans[bestLine].textContent || '') : ''
    let bestCol = 0
    let bestDistX = Infinity
    for (let col = 0; col <= text.length; col += 1) {
      const geom = measureCaret(bestLine, col)
      if (!geom) continue
      const dx = Math.abs(geom.x - targetX)
      if (dx < bestDistX) {
        bestDistX = dx
        bestCol = col
      }
    }
    return { line: bestLine, col: bestCol }
  }

  function endDrag(resumePatrol) {
    if (typeof dragCleanup === 'function') {
      const cleanup = dragCleanup
      dragCleanup = null
      cleanup()
    }
    if (activePointerId !== null && typeof box.releasePointerCapture === 'function') {
      try {
        box.releasePointerCapture(activePointerId)
      } catch {
        // Ignore if capture was already released.
      }
    }
    activePointerId = null
    dragging = false
    if (resumePatrol && !disposed) {
      scheduleNextStep(CURSOR_PREVIEW_MANUAL_PAUSE_MS)
    }
  }

  function onPointerDown(event) {
    if (disposed || !event || typeof event.clientX !== 'number' || typeof event.clientY !== 'number') return
    if (typeof event.button === 'number' && event.button !== 0) return
    const hit = hitTestPoint(event.clientX, event.clientY)
    if (!hit) return
    if (typeof event.preventDefault === 'function') event.preventDefault()

    endDrag(false)
    stopStep()
    dragging = true
    activePointerId = typeof event.pointerId === 'number' ? event.pointerId : null
    selectionAnchor = { line: hit.line, col: hit.col }
    selectionFocus = { line: hit.line, col: hit.col }
    renderSelection()
    moveTo(hit.line, hit.col)

    if (activePointerId !== null && typeof box.setPointerCapture === 'function') {
      try {
        box.setPointerCapture(activePointerId)
      } catch {
        // Ignore synthetic events without an active pointer.
      }
    }

    const onPointerMove = (moveEvent) => {
      if (disposed || !dragging || !moveEvent) return
      if (typeof moveEvent.clientX !== 'number' || typeof moveEvent.clientY !== 'number') return
      if (activePointerId !== null && typeof moveEvent.pointerId === 'number' && moveEvent.pointerId !== activePointerId) {
        return
      }
      const next = hitTestPoint(moveEvent.clientX, moveEvent.clientY)
      if (!next) return
      if (selectionFocus && next.line === selectionFocus.line && next.col === selectionFocus.col) return
      selectionFocus = { line: next.line, col: next.col }
      renderSelection()
      moveTo(next.line, next.col)
    }
    const onPointerEnd = (endEvent) => {
      if (activePointerId !== null && endEvent && typeof endEvent.pointerId === 'number' && endEvent.pointerId !== activePointerId) {
        return
      }
      endDrag(true)
    }
    const onWindowBlur = () => endDrag(true)

    const target = typeof scope.addEventListener === 'function' ? scope : box
    if (typeof target.addEventListener === 'function') {
      target.addEventListener('pointermove', onPointerMove)
      target.addEventListener('pointerup', onPointerEnd)
      target.addEventListener('pointercancel', onPointerEnd)
      if (target === scope) scope.addEventListener('blur', onWindowBlur)
      dragCleanup = () => {
        if (typeof target.removeEventListener === 'function') {
          target.removeEventListener('pointermove', onPointerMove)
          target.removeEventListener('pointerup', onPointerEnd)
          target.removeEventListener('pointercancel', onPointerEnd)
          if (target === scope) scope.removeEventListener('blur', onWindowBlur)
        }
      }
    } else {
      endDrag(true)
    }
  }

  function onVisibilityChange() {
    if (disposed) return
    if (isHidden()) {
      endDrag(false)
      stopInitFrame()
      stopFrame()
      stopBlink()
      stopStep()
      return
    }
    snapCurrentPosition()
    scheduleNextStep()
  }

  function onResize() {
    if (disposed || isHidden()) return
    cachedFontKey = ''
    snapCurrentPosition()
    if (!dragging && stepTimer === null) scheduleNextStep()
  }

  const disposers = []
  if (typeof box.addEventListener === 'function') {
    box.addEventListener('pointerdown', onPointerDown)
    disposers.push(() => {
      if (typeof box.removeEventListener === 'function') box.removeEventListener('pointerdown', onPointerDown)
    })
  }
  if (typeof scope.ResizeObserver === 'function') {
    const observer = new scope.ResizeObserver(onResize)
    observer.observe(box)
    disposers.push(() => observer.disconnect())
  }
  if (typeof scope.addEventListener === 'function') {
    scope.addEventListener('resize', onResize, { passive: true })
    disposers.push(() => {
      if (typeof scope.removeEventListener === 'function') scope.removeEventListener('resize', onResize)
    })
  }
  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('visibilitychange', onVisibilityChange)
    disposers.push(() => {
      if (typeof doc.removeEventListener === 'function') doc.removeEventListener('visibilitychange', onVisibilityChange)
    })
  }
  if (doc && doc.fonts && doc.fonts.ready && typeof doc.fonts.ready.then === 'function') {
    doc.fonts.ready.then(() => {
      if (!disposed) onResize()
    }).catch(() => {})
  }

  // Initial mount: position at step 0 and start automatic patrol independently
  // of any layout/font microtask that might re-snap before the first frame.
  const firstTarget = resolveStepTarget(0)
  currentPos = { line: firstTarget.line, col: firstTarget.col }
  lastLinesSignature = getTextSpans().map((node) => node.textContent || '').join('\n')
  moveTo(currentPos.line, currentPos.col, { snap: true })
  if (spring.getTarget() === null && requestFrame !== null) {
    initFrameHandle = requestFrame(() => {
      initFrameHandle = null
      if (disposed) return
      if (spring.getTarget() === null) snapCurrentPosition()
      if (!dragging && stepTimer === null) scheduleNextStep()
    })
  }
  scheduleNextStep()

  function sync() {
    if (disposed) return
    const cfg = currentConfig()
    const spans = getTextSpans()
    const sig = spans.map((node) => node.textContent || '').join('\n')
    const enabledChanged = cfg.enabled !== lastEnabled
    lastEnabled = cfg.enabled

    if (sig !== lastLinesSignature) {
      endDrag(false)
      snapCurrentPosition()
      scheduleNextStep()
      return
    }
    if (enabledChanged) {
      if (cfg.enabled && !isReducedMotion() && !isHidden()) {
        clearSelection()
        // Jump immediately to a diagonal cross-line step so toggling on gives instant feedback.
        stepIndex = 5
        const target = resolveStepTarget(stepIndex)
        moveTo(target.line, target.col)
        scheduleNextStep()
      } else {
        snapCurrentPosition()
        scheduleNextStep()
      }
      return
    }
    paint(spring.isActive() && cfg.enabled ? spring.getCorners() : null)
  }

  function dispose() {
    if (disposed) return
    disposed = true
    endDrag(false)
    stopInitFrame()
    stopFrame()
    stopBlink()
    stopStep()
    for (const fn of disposers) fn()
    clearSelection()
    clearCanvas()
  }

  return { sync, dispose }
}

/** Sample rows for the workspace status tray preview. */
const WORKSPACE_PREVIEW_ROWS = [
  {
    name: 'dsh-everforest',
    status: 'ongoing',
    pills: [
      { type: 'warning', count: 1 },
      { type: 'ongoing', count: 2 },
      { type: 'done', count: 3 },
    ],
  },
  {
    name: 'core-api',
    status: 'warning',
    pills: [
      { type: 'warning', count: 1 },
      { type: 'error', count: 1 },
    ],
  },
]

/** Sample rows for the workspace tree guides preview (Scheme A, 16px step + session depth+1). */
const WORKSPACE_GUIDES_PREVIEW_ROWS = [
  { key: 'root', kind: 'folder', name: 'personal', depth: 0, current: true, rails: [] },
  { key: 'sib', kind: 'folder', name: 'docs', depth: 1, current: false, rails: [{ x: 16.5, state: 'active', start: true }] },
  { key: 'sib-s', kind: 'session', name: 'Release notes', time: '1d', depth: 2, selected: false, rails: [{ x: 16.5, state: 'active' }, { x: 32.5, state: 'neutral', start: true, end: true }] },
  { key: 'sub', kind: 'folder', name: 'app', depth: 1, current: true, rails: [{ x: 16.5, state: 'active-split' }] },
  { key: 'leaf', kind: 'session', name: 'Tree guides', time: '2m', depth: 2, selected: true, rails: [{ x: 16.5, state: 'neutral', end: true }, { x: 32.5, state: 'active', start: true, end: true }] },
]

/** Sample chips for the status jump bar preview. */
const TRIAGE_PREVIEW_ITEMS = [
  { key: 'warning', labelKey: 'status.warning', count: 1, colorKey: 'warning' },
  { key: 'ongoing', labelKey: 'status.ongoing', count: 2, colorKey: 'ongoing' },
  { key: 'unread', labelKey: 'status.unread', count: 3, colorKey: 'done' },
  { key: 'failed', labelKey: 'status.failed', count: 0, colorKey: 'error' },
]

/** Default first-two-column widths of the sample table preview (percent). */
const DEFAULT_TABLE_COLUMNS = Object.freeze({ first: 28, second: 34 })

/** Sample rows for the table enhancements preview. */
const TABLE_PREVIEW_ROWS = [
  { key: 'auth', name: 'auth-gateway', descKey: 'preview.table.auth', duration: '18 ms', statusKey: 'preview.table.ok' },
  { key: 'search', name: 'search-index', descKey: 'preview.table.search', duration: '42 ms', statusKey: 'preview.table.ok' },
  { key: 'sync', name: 'sync-worker', descKey: 'preview.table.sync', duration: '65 ms', statusKey: 'preview.table.syncing' },
]

/** Used when the page is mounted without a store (should not happen in DSH). */
const EMPTY_SNAPSHOT = {
  state: { light: 'hard', dark: 'soft', ...FEATURE_DEFAULTS },
  theme: { preference: 'system', active: { colorScheme: 'dark' } },
}

/** No-op store used only when no store was injected. */
const EMPTY_STORE = {
  getSnapshot: () => EMPTY_SNAPSHOT,
  subscribe: () => () => {},
  select: () => {},
  reset: () => {},
  setFeature: () => {},
  setPreference: () => {},
}

let previewRoleCache = null

/** The six-variant role tables the previews borrow their colors from. */
function previewRoles() {
  if (previewRoleCache === null) {
    previewRoleCache = {
      tree: workspaceTreeRoles(),
      guides: workspaceGuideRoles(),
      triage: sessionTriageRoles(),
      table: tableToolsRoles(),
      cursor: cursorAnimationRoles(),
    }
  }
  return previewRoleCache
}

/**
 * Expand `{name}` placeholders.
 *
 * The real locale service expands parameters itself; this helper also covers a
 * fallback translator that only maps keys to strings and ignores parameters.
 * Unknown placeholders are kept verbatim so missing data is visible in tests.
 *
 * @param {unknown} template
 * @param {Record<string, unknown>} [params]
 * @returns {string}
 */
function formatTemplate(template, params) {
  const text = typeof template === 'string' ? template : String(template ?? '')
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (match, name) => (
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
  ))
}

/**
 * Build the Settings page component.
 *
 * @param {{ React: object, h: Function, palette: object }} dependencies
 *   `React` is the client's React 18 namespace, `h` is `React.createElement`
 *   (both must be injected: this file never imports React), and `palette` is
 *   the `src/palette.js` module namespace.
 * @returns {(props: { t?: Function, store?: object }) => object}
 */
export function createSettingsComponent(dependencies) {
  const deps = dependencies && typeof dependencies === 'object' ? dependencies : {}
  const React = deps.React
  const palette = deps.palette && typeof deps.palette === 'object' ? deps.palette : {}
  if (!React || typeof React.createElement !== 'function') {
    throw new TypeError('[everforest] createSettingsComponent needs a React-like object with createElement')
  }
  const h = typeof deps.h === 'function' ? deps.h : React.createElement

  /** `h` that drops absent children and keeps a single child unwrapped. */
  function el(type, props, ...children) {
    const kept = []
    for (const child of children) {
      if (child === null || child === undefined || child === false) continue
      kept.push(child)
    }
    if (kept.length === 0) return h(type, props || null)
    if (kept.length === 1) return h(type, props || null, kept[0])
    return h(type, props || null, ...kept)
  }

  /** Inline SVG icon matching the Settings prototype. */
  function icon(name, size) {
    const base = { width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' }
    if (name === 'light') {
      return h('svg', { ...base, fill: 'none', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' }, [
        h('circle', { key: 'circle', cx: 8, cy: 8, r: 3.4 }),
        h('path', { key: 'rays', d: 'M8 1.3v1.6M8 13.1v1.6M1.3 8h1.6M13.1 8h1.6M3.3 3.3l1.1 1.1M11.6 11.6l1.1 1.1M12.7 3.3l-1.1 1.1M4.4 11.6l-1.1 1.1' }),
      ])
    }
    if (name === 'dark') {
      return h('svg', { ...base, fill: 'none', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M13.6 9.3A5.8 5.8 0 0 1 6.7 2.4a5.9 5.9 0 1 0 6.9 6.9Z' }))
    }
    if (name === 'system') {
      return h('svg', { ...base, fill: 'none', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round' }, [
        h('rect', { key: 'screen', x: 1.8, y: 2.6, width: 12.4, height: 9, rx: 1.2 }),
        h('path', { key: 'stand', d: 'M5.2 14.1h5.6' }),
      ])
    }
    if (name === 'check') {
      return h('svg', { ...base, fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M3.2 8.4 6.5 11.7 13 4.8' }))
    }
    if (name === 'reset') {
      return h('svg', { ...base, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }, [
        h('path', { key: 'arc', d: 'M3 7a5.2 5.2 0 1 1 1.2 4.3' }),
        h('path', { key: 'arrow', d: 'M3 3.4V7h3.6' }),
      ])
    }
    if (name === 'folder') {
      return h('svg', { ...base, fill: 'none', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M2 4.2A1.2 1.2 0 0 1 3.2 3h3l1.3 1.5h5.3A1.2 1.2 0 0 1 14 5.7v6.1a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 11.8V4.2Z' }))
    }
    if (name === 'folderOpen') {
      return h('svg', { ...base, fill: 'none', stroke: 'currentColor', strokeWidth: 1.1, strokeLinecap: 'round', strokeLinejoin: 'round' }, [
        h('path', { key: 'back', d: 'M2.4 13.5C2 13.3 1.7 12.9 1.7 12.4V3.4C1.7 2.85 2.15 2.4 2.7 2.4H5.3C5.6 2.4 5.88 2.53 6.08 2.75L7.35 4.05C7.55 4.26 7.83 4.38 8.12 4.38H12.9C13.45 4.38 13.9 4.83 13.9 5.38V7.2' }),
        h('path', { key: 'front', fill: 'currentColor', fillOpacity: 0.16, d: 'M3.25 8.05C3.37 7.55 3.82 7.2 4.33 7.2H14.2C14.88 7.2 15.38 7.83 15.22 8.49L14.22 12.65C14.09 13.18 13.62 13.55 13.07 13.55H2.85C2.22 13.55 1.75 12.96 1.9 12.35L3.25 8.05Z' }),
      ])
    }
    if (name === 'chevronRight') {
      return h('svg', { ...base, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M6 3.5 10.5 8 6 12.5' }))
    }
    return null
  }

  /** Strengths to display, hard → medium → soft. */
  function strengthList() {
    const provided = Array.isArray(palette.STRENGTHS) ? palette.STRENGTHS : null
    if (provided && FALLBACK_STRENGTHS.every((strength) => provided.includes(strength))) {
      return provided.filter((strength) => FALLBACK_STRENGTHS.includes(strength))
    }
    return (Array.isArray(STRENGTHS) ? STRENGTHS : FALLBACK_STRENGTHS).slice()
  }

  /** Default pairing: light hard, dark soft. */
  function defaultPair() {
    const strengths = strengthList()
    const provided = palette.DEFAULT_STATE && typeof palette.DEFAULT_STATE === 'object'
      ? palette.DEFAULT_STATE
      : DEFAULT_STATE
    return {
      light: strengths.includes(provided.light) ? provided.light : 'hard',
      dark: strengths.includes(provided.dark) ? provided.dark : 'soft',
    }
  }

  /** Palette ramps / foregrounds, preferring the injected palette module. */
  function paletteColorSources() {
    const ramps = palette.RAMPS && typeof palette.RAMPS === 'object' ? palette.RAMPS : RAMPS
    const foregrounds = palette.FOREGROUNDS && typeof palette.FOREGROUNDS === 'object' ? palette.FOREGROUNDS : FOREGROUNDS
    return { ramps, foregrounds }
  }

  /** Ramp and foreground for one candidate palette (safe with a partial module). */
  function miniColors(scheme, strength) {
    const sources = paletteColorSources()
    const schemeRamps = sources.ramps[scheme] && typeof sources.ramps[scheme] === 'object' ? sources.ramps[scheme] : {}
    const ramp = schemeRamps[strength] && typeof schemeRamps[strength] === 'object'
      ? schemeRamps[strength]
      : RAMPS[scheme][strength]
    const schemeForegrounds = sources.foregrounds[scheme] && typeof sources.foregrounds[scheme] === 'object'
      ? sources.foregrounds[scheme]
      : {}
    return { ramp, fg: { ...FOREGROUNDS[scheme], ...schemeForegrounds } }
  }

  /**
   * Read a legal state out of a store snapshot.
   * @param {object | undefined} snapshot
   */
  function stateFromSnapshot(snapshot) {
    const raw = snapshot && typeof snapshot === 'object' && snapshot.state && typeof snapshot.state === 'object'
      ? snapshot.state
      : {}
    const strengths = strengthList()
    const fallback = defaultPair()
    return {
      light: strengths.includes(raw.light) ? raw.light : fallback.light,
      dark: strengths.includes(raw.dark) ? raw.dark : fallback.dark,
      ...normalizeFeatures(raw),
    }
  }

  /**
   * Read the DSH Appearance snapshot: the fixed preference plus the scheme that
   * is actually active after `system` resolution.
   * @param {object | undefined} snapshot
   */
  function themeFromSnapshot(snapshot) {
    const theme = snapshot && typeof snapshot === 'object' && snapshot.theme && typeof snapshot.theme === 'object'
      ? snapshot.theme
      : {}
    const preference = theme.preference === 'light' || theme.preference === 'dark' || theme.preference === 'system'
      ? theme.preference
      : 'system'
    const active = theme.active && typeof theme.active === 'object' ? theme.active : {}
    const colorScheme = active.colorScheme === 'light' || active.colorScheme === 'dark'
      ? active.colorScheme
      : preference === 'light' ? 'light' : 'dark'
    return { preference, colorScheme }
  }

  /** Resolve an injected store, falling back to an empty one. */
  function resolveStore(store) {
    if (
      store
      && typeof store === 'object'
      && typeof store.getSnapshot === 'function'
      && typeof store.subscribe === 'function'
    ) {
      return store
    }
    return EMPTY_STORE
  }

  /**
   * Subscribe to the store snapshot.
   * @param {object} store
   */
  function useSnapshot(store) {
    if (typeof React.useSyncExternalStore === 'function') {
      return React.useSyncExternalStore(store.subscribe, store.getSnapshot)
    }
    const [snapshot, setSnapshot] = React.useState(() => store.getSnapshot())
    React.useEffect(() => {
      let mounted = true
      const update = () => {
        if (mounted) setSnapshot(store.getSnapshot())
      }
      setSnapshot(store.getSnapshot())
      const unsubscribe = typeof store.subscribe === 'function' ? store.subscribe(update) : undefined
      return () => {
        mounted = false
        if (typeof unsubscribe === 'function') unsubscribe()
      }
    }, [store])
    return snapshot
  }

  const activeColorsCache = new Map()

  /** Actual theme tokens of the active variant (inline artwork values). */
  function activeThemeColors(state, scheme) {
    const key = `${state.light}|${state.dark}|${scheme}`
    if (activeColorsCache.has(key)) return activeColorsCache.get(key)
    const overlay = tokensFor({ light: state.light, dark: state.dark })
    const pick = (name) => {
      const entry = overlay[name]
      return entry && typeof entry === 'object' ? entry[scheme] : undefined
    }
    const colors = {
      sidebar: pick('--dsw-specific-sidebar-fill'),
      bgBase: pick('--dsw-alias-bg-base'),
      inputMajor: pick('--dsw-specific-input-major'),
      borderL1: pick('--dsw-alias-border-l1'),
      borderL2: pick('--dsw-alias-border-l2'),
      borderL3: pick('--dsw-alias-border-l3'),
      labelPrimary: pick('--dsw-alias-label-primary'),
      labelSecondary: pick('--dsw-alias-label-secondary'),
    }
    activeColorsCache.set(key, colors)
    return colors
  }

  /** Mini workspace artwork for one palette candidate. */
  function renderMiniWorkspace(scheme, strength) {
    const { ramp: r, fg: f } = miniColors(scheme, strength)
    const bubbleBg = scheme === 'light' ? r.bgGreen : r.bg2
    const codeBg = r.bgDim
    return el('span', {
      key: 'preview',
      className: 'everforest-mini-preview',
      style: { backgroundColor: r.bg0, border: '0.5px solid ' + r.bg5 + '99' },
    }, [
      el('span', {
        key: 'sidebar',
        className: 'everforest-mini-side',
        style: { backgroundColor: r.bg1, borderRight: '0.5px solid ' + r.bg5 + '66' },
      }, [
        el('span', { key: 'dots', className: 'everforest-mini-dots' }, [
          el('span', { key: 'red', className: 'everforest-mini-dot', style: { backgroundColor: f.red, opacity: 0.75 } }),
          el('span', { key: 'yellow', className: 'everforest-mini-dot', style: { backgroundColor: f.yellow, opacity: 0.75 } }),
          el('span', { key: 'green', className: 'everforest-mini-dot', style: { backgroundColor: f.green, opacity: 0.85 } }),
        ]),
        el('span', {
          key: 'status',
          className: 'everforest-mini-status',
          style: { backgroundColor: f.statusline1 },
        }, el('span', { className: 'everforest-mini-status-line', style: { backgroundColor: r.bg0, opacity: 0.9 } })),
        el('span', { key: 'line1', className: 'everforest-mini-side-line1', style: { backgroundColor: f.grey1, opacity: 0.45 } }),
        el('span', { key: 'line2', className: 'everforest-mini-side-line2', style: { backgroundColor: f.grey1, opacity: 0.35 } }),
        el('span', { key: 'foot', className: 'everforest-mini-side-foot', style: { backgroundColor: f.grey0, opacity: 0.4 } }),
      ]),
      el('span', { key: 'main', className: 'everforest-mini-main' }, [
        el('span', { key: 'top', className: 'everforest-mini-row-top' }, el('span', {
          className: 'everforest-mini-bubble',
          style: { backgroundColor: bubbleBg, border: '0.5px solid ' + r.bg5 + '55' },
        }, el('span', { className: 'everforest-mini-bubble-line', style: { backgroundColor: f.fg, opacity: 0.75 } }))),
        el('span', { key: 'mid', className: 'everforest-mini-mid' }, [
          el('span', { key: 'msg', className: 'everforest-mini-msg-row' }, [
            el('span', { key: 'green', className: 'everforest-mini-msg-bar1', style: { backgroundColor: f.green } }),
            el('span', { key: 'fg', className: 'everforest-mini-msg-bar2', style: { backgroundColor: f.fg, opacity: 0.7 } }),
          ]),
          el('span', {
            key: 'code',
            className: 'everforest-mini-code',
            style: { backgroundColor: codeBg, border: '0.5px solid ' + r.bg5 + '55' },
          }, [
            el('span', { key: 'row1', className: 'everforest-mini-code-row' }, [
              el('span', { key: 'blue', className: 'everforest-mini-token', style: { width: '16px', backgroundColor: f.blue } }),
              el('span', { key: 'yellow', className: 'everforest-mini-token', style: { width: '24px', backgroundColor: f.yellow } }),
              el('span', { key: 'aqua', className: 'everforest-mini-token', style: { width: '12px', backgroundColor: f.aqua } }),
            ]),
            el('span', { key: 'row2', className: 'everforest-mini-code-row everforest-mini-code-indent' }, [
              el('span', { key: 'purple', className: 'everforest-mini-token', style: { width: '20px', backgroundColor: f.purple } }),
              el('span', { key: 'fg', className: 'everforest-mini-token', style: { width: '28px', backgroundColor: f.fg, opacity: 0.65 } }),
            ]),
          ]),
        ]),
        el('span', {
          key: 'input',
          className: 'everforest-mini-input',
          style: { backgroundColor: r.bg1, border: '0.5px solid ' + r.bg5 + '66' },
        }, [
          el('span', { key: 'line', className: 'everforest-mini-input-line', style: { backgroundColor: f.grey1, opacity: 0.45 } }),
          el('span', { key: 'dot', className: 'everforest-mini-input-dot', style: { backgroundColor: f.statusline1 } }),
        ]),
      ]),
    ])
  }

  /** One appearance option: native button with `aria-pressed`. */
  function renderAppearanceOption(preference, theme, t, store) {
    const selected = theme.preference === preference
    return el('button', {
      key: preference,
      type: 'button',
      className: 'everforest-appearance-option',
      'aria-pressed': selected ? 'true' : 'false',
      'data-preference': preference,
      onClick: () => {
        if (typeof store.setPreference === 'function') store.setPreference(preference)
      },
    }, [
      el('span', { key: 'icon', className: 'everforest-appearance-option-icon' }, icon(preference, 13)),
      el('span', { key: 'label' }, t('appearance.' + preference)),
    ])
  }

  /** Theme & appearance module: segmented control, two groups, footer. */
  function renderThemeModule(state, theme, t, store, strengths, defaults) {
    const schemeLabel = t('group.' + theme.colorScheme)
    const systemNote = theme.preference === 'system' ? ' · ' + t('current.system') : ''
    const actual = t('appearance.actual', { scheme: schemeLabel, system: systemNote })

    const appearanceRow = el('div', { key: 'appearance', className: 'everforest-appearance-row' }, [
      el('div', { key: 'copy', className: 'everforest-appearance-copy' }, [
        el('div', { key: 'title', className: 'everforest-appearance-title' }, t('appearance.title')),
        el('div', { key: 'actual', className: 'everforest-appearance-actual' }, actual),
      ]),
      el('div', {
        key: 'control',
        className: 'everforest-appearance-control',
        role: 'group',
        'aria-label': t('appearance.label'),
      }, APPEARANCE_OPTIONS.map((preference) => renderAppearanceOption(preference, theme, t, store))),
    ])

    const groups = GROUP_SCHEMES.map((scheme) => {
      const headingId = 'everforest-group-' + scheme
      const isCurrent = theme.colorScheme === scheme
      const groupLabel = t('group.' + scheme)
      const cards = strengths.map((strength) => {
        const selected = state[scheme] === strength
        const isDefault = defaults[scheme] === strength
        const className = 'everforest-theme-card'
          + (selected ? ' everforest-selected' : '')
          + (isCurrent ? ' everforest-is-live' : '')
        return el('button', {
          key: scheme + '-' + strength,
          type: 'button',
          className,
          'aria-pressed': selected ? 'true' : 'false',
          'aria-label': t('aria.card', { scheme: groupLabel, strength: t('strength.' + strength) }),
          'data-scheme': scheme,
          'data-strength': strength,
          onClick: () => {
            if (typeof store.select === 'function') store.select(scheme, strength)
          },
        }, [
          renderMiniWorkspace(scheme, strength),
          el('span', { key: 'label', className: 'everforest-theme-card-label' }, [
            el('span', { key: 'name', className: 'everforest-theme-card-name' }, [
              el('span', { key: 'strength', className: 'everforest-theme-card-strength' }, t('strength.' + strength)),
              isDefault
                ? el('span', { key: 'default', className: 'everforest-default-badge' }, t('appearance.default'))
                : null,
            ]),
            selected
              ? el('span', { key: 'check', className: 'everforest-check', 'aria-hidden': 'true' }, icon('check', 10))
              : el('span', { key: 'radio', className: 'everforest-radio', 'aria-hidden': 'true' }),
          ]),
        ])
      })
      return el('div', {
        key: 'group-' + scheme,
        className: 'everforest-theme-group',
        'aria-labelledby': headingId,
      }, [
        el('div', { key: 'head', className: 'everforest-theme-group-head' }, [
          el('span', {
            key: 'icon',
            className: 'everforest-theme-group-icon',
            'data-current': isCurrent ? 'true' : 'false',
            'aria-hidden': 'true',
          }, icon(scheme, 13.5)),
          el('h3', {
            key: 'title',
            id: headingId,
            className: 'everforest-theme-group-title',
            'data-current': isCurrent ? 'true' : 'false',
          }, groupLabel),
          isCurrent ? el('span', { key: 'live', className: 'everforest-live-badge' }, t('appearance.live')) : null,
        ]),
        el('div', {
          key: 'cards',
          className: 'everforest-theme-cards',
          role: 'group',
          'aria-label': t('aria.group', { scheme: groupLabel }),
        }, cards),
      ])
    })

    const darkLabel = t('group.dark') + ' ' + t('strength.' + state.dark)
    const lightLabel = t('group.light') + ' ' + t('strength.' + state.light)
    const pairing = t('current.summary', { dark: darkLabel, light: lightLabel })
    const activeFg = miniColors(theme.colorScheme, state[theme.colorScheme]).fg
    const dots = [activeFg.red, activeFg.orange, activeFg.yellow, activeFg.green, activeFg.aqua, activeFg.blue, activeFg.purple]
    const footer = el('div', {
      key: 'footer',
      className: 'everforest-divider everforest-theme-footer',
      role: 'group',
      'aria-label': t('current.label'),
    }, [
      el('div', { key: 'text', className: 'everforest-theme-footer-text' }, pairing),
      el('div', { key: 'dots', className: 'everforest-theme-footer-dots', 'aria-hidden': 'true' },
        dots.map((color, index) => el('span', {
          key: 'dot-' + index,
          className: 'everforest-theme-footer-dot',
          style: color ? { backgroundColor: color } : undefined,
        }))),
    ])

    return el('section', {
      key: 'theme',
      className: 'everforest-theme-module',
      'aria-label': t('appearance.title'),
    }, [
      appearanceRow,
      el('div', { key: 'body', className: 'everforest-divider everforest-theme-body' }, groups),
      footer,
    ])
  }

  /** Island tray used inside the workspace status pills preview. */
  function renderIsland(island, items) {
    const sep = 'color-mix(in srgb, ' + island.ink + ' 22%, transparent)'
    return el('span', {
      key: 'island',
      className: 'everforest-preview-island',
      style: { backgroundColor: island.surface, border: '1px solid ' + island.border, color: island.ink },
    }, items.map((item, index) => {
      const mark = item.type === 'ongoing'
        ? el('span', {
          key: 'mark',
          className: 'everforest-preview-spinner',
          style: {
            borderColor: 'color-mix(in srgb, ' + island.ongoing + ' 28%, transparent)',
            borderTopColor: island.ongoing,
          },
        })
        : el('span', {
          key: 'mark',
          className: 'everforest-preview-dot',
          style: { backgroundColor: island[item.type] || island.ink },
        })
      return el('span', {
        key: item.type,
        className: 'everforest-preview-chip',
        style: index > 0 ? { marginLeft: '6px', paddingLeft: '6px', borderLeft: '1px solid ' + sep } : undefined,
      }, [
        mark,
        el('span', { key: 'count' }, String(item.count)),
      ])
    }))
  }

  /** Workspace status pills preview (two folded workspace rows). */
  function renderWorkspacePreview(tree, enabled) {
    if (!tree) return null
    return el('div', { className: 'everforest-preview-rows' }, WORKSPACE_PREVIEW_ROWS.map((row) => {
      const tone = tree[row.status] || tree.ongoing
      if (!tone) return null
      return el('div', {
        key: row.name,
        className: 'everforest-preview-row',
        style: { backgroundColor: tone.fill, color: tone.ink },
      }, [
        el('div', { key: 'main', className: 'everforest-preview-row-main' }, [
          el('span', { key: 'chevron', className: 'everforest-preview-row-icon everforest-chevron' }, icon('chevronRight', 10)),
          el('span', { key: 'folder', className: 'everforest-preview-row-icon everforest-folder' }, icon('folder', 12)),
          el('span', { key: 'name', className: 'everforest-preview-row-name' }, row.name),
        ]),
        el('div', { key: 'end', className: 'everforest-preview-row-end' },
          enabled && tree.island ? renderIsland(tree.island, row.pills) : null),
      ])
    }))
  }

  /** Workspace tree guides preview: nested folders and sessions with 1px vertical rails. */
  function renderWorkspaceGuidesPreview(guides, enabled, colors, activeMini) {
    if (!guides) return null
    const textGreen = activeMini.fg.green
    const selectedFill = activeMini.fg.statusline1
    const selectedInk = activeMini.scheme === 'dark' ? activeMini.ramp.bgDim : activeMini.ramp.bg0
    return el('div', {
      className: 'everforest-preview-guides',
      'data-guides-preview': enabled ? 'on' : 'off',
    }, WORKSPACE_GUIDES_PREVIEW_ROWS.map((row) => {
      const isFolder = row.kind === 'folder'
      const isSelected = row.selected === true
      const padLeft = 10 + row.depth * 16
      const bars = enabled
        ? row.rails.map((rail, index) => {
          const lineColor = isSelected ? guides.lineOnSelected : guides.line
          const activeColor = isSelected ? guides.activeOnSelected : guides.active
          const barStyle = { left: rail.x + 'px' }
          if (rail.state === 'active-split') {
            barStyle.backgroundImage = 'linear-gradient(to bottom, ' + activeColor + ' 0 55%, ' + lineColor + ' 55% 100%)'
          } else {
            barStyle.backgroundColor = rail.state === 'active' ? activeColor : lineColor
          }
          return el('span', {
            key: 'bar-' + index,
            className: 'everforest-preview-guide-bar' + (rail.end ? ' everforest-is-end' : ''),
            'data-guide-state': rail.state,
            style: barStyle,
          })
        })
        : null
      const rowStyle = {
        paddingLeft: padLeft + 'px',
        backgroundColor: isSelected ? selectedFill : 'transparent',
        color: isSelected ? selectedInk : (row.current ? textGreen : colors.labelPrimary),
      }
      const children = [
        bars,
        isFolder
          ? el('span', {
            key: 'folder',
            className: 'everforest-preview-row-icon everforest-folder',
            style: row.current ? { color: textGreen } : { color: colors.labelSecondary },
          }, icon('folderOpen', 14))
          : null,
        el('span', {
          key: 'name',
          className: 'everforest-preview-guide-name',
          style: isFolder ? { fontWeight: row.current ? 700 : 500 } : undefined,
        }, row.name),
        row.time
          ? el('span', {
            key: 'time',
            className: 'everforest-preview-guide-time',
            style: { color: isSelected ? selectedInk : colors.labelSecondary },
          }, row.time)
          : null,
      ]
      return el('div', {
        key: row.key,
        className: 'everforest-preview-guide-row',
        style: rowStyle,
      }, children)
    }))
  }

  /** Status jump bar preview (or its off-state explanation). */
  function renderTriagePreview(triage, enabled, t) {
    if (!enabled) {
      return el('div', { className: 'everforest-preview-off' }, [
        el('span', { key: 'icon', className: 'everforest-preview-off-icon' }, icon('folder', 12)),
        el('span', { key: 'text', className: 'everforest-preview-off-text' }, t('feature.statusTriage.off')),
      ])
    }
    if (!triage) return null
    return el('div', {
      className: 'everforest-preview-triage',
      style: { borderBottomColor: triage.line },
    }, TRIAGE_PREVIEW_ITEMS.map((item) => {
      const active = item.count > 0
      const accent = triage.accent[item.colorKey]
      const ink = triage.ink[item.colorKey]
      const idleLabel = triage.idleLabel[item.colorKey]
      const idleCount = triage.idleCount[item.colorKey]
      const hover = triage.hover[item.colorKey]
      return el('div', {
        key: item.key,
        className: 'everforest-preview-triage-tab' + (active ? ' everforest-is-active' : ''),
        style: { '--everforest-triage-hover': hover },
      }, [
        el('span', {
          key: 'label',
          style: { color: active ? ink : idleLabel, fontWeight: active ? 600 : 500 },
        }, t(item.labelKey)),
        el('span', {
          key: 'count',
          style: {
            color: active ? ink : idleCount,
            fontWeight: active ? 700 : 500,
            fontVariantNumeric: 'tabular-nums',
          },
        }, String(item.count)),
        active ? el('span', {
          key: 'line',
          className: 'everforest-preview-triage-line',
          style: { backgroundColor: accent },
        }) : null,
      ])
    }))
  }

  /** Drag one table header divider and update the preview's column widths. */
  function beginColumnResize(event, index, columns, setColumns, dragCleanupRef) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault()
    const handle = event ? event.currentTarget : null
    const table = handle && typeof handle.closest === 'function' ? handle.closest('table') : null
    if (!table || typeof table.getBoundingClientRect !== 'function') return
    const rect = table.getBoundingClientRect()
    const tableWidth = rect && typeof rect.width === 'number' ? rect.width : 0
    if (!tableWidth) return
    if (typeof window === 'undefined' || window === null || typeof window.addEventListener !== 'function') return
    if (dragCleanupRef && typeof dragCleanupRef.current === 'function') dragCleanupRef.current()
    const startX = event.clientX
    const start = index === 0 ? columns.first : columns.second
    if (handle.classList && typeof handle.classList.add === 'function') handle.classList.add('everforest-is-dragging')
    const onMove = (moveEvent) => {
      const delta = ((moveEvent.clientX - startX) / tableWidth) * 100
      if (typeof setColumns !== 'function') return
      setColumns((previous) => {
        const next = { ...previous }
        if (index === 0) {
          // Keep 19% (duration) + 14% (status) intact so all four columns sum to 100%.
          const maxFirst = Math.min(44, 100 - 19 - 14 - previous.second)
          next.first = Math.round(Math.max(18, Math.min(maxFirst, start + delta)))
        } else {
          const maxSecond = Math.min(46, 100 - 19 - 14 - previous.first)
          next.second = Math.round(Math.max(20, Math.min(maxSecond, start + delta)))
        }
        return next
      })
    }
    const finish = () => {
      if (dragCleanupRef && dragCleanupRef.current === finish) dragCleanupRef.current = null
      if (handle.classList && typeof handle.classList.remove === 'function') handle.classList.remove('everforest-is-dragging')
      if (typeof window.removeEventListener === 'function') {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', finish)
        window.removeEventListener('pointercancel', finish)
        window.removeEventListener('blur', finish)
      }
    }
    if (dragCleanupRef) dragCleanupRef.current = finish
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    window.addEventListener('blur', finish)
  }

  /** Table enhancements preview; off restores DSH's plain table look. */
  function renderTablePreview(table, enabled, colors, t, columns, setColumns, dragCleanupRef) {
    if (!table) return null
    const headers = [
      t('preview.table.service'),
      t('preview.table.description'),
      t('preview.table.duration'),
      t('preview.table.status'),
    ]
    const borderFrame = enabled ? '0.5px solid ' + colors.borderL3 : '0.5px solid transparent'
    const colLine = enabled ? '0.5px solid ' + colors.borderL2 : 'none'
    const rowLine = '0.5px solid ' + colors.borderL1
    const headBg = enabled ? table.band : 'transparent'
    const headWeight = enabled ? 700 : 500
    const rawFirst = columns && typeof columns.first === 'number' ? columns.first : DEFAULT_TABLE_COLUMNS.first
    const rawSecond = columns && typeof columns.second === 'number' ? columns.second : DEFAULT_TABLE_COLUMNS.second
    const first = Math.min(44, Math.max(18, rawFirst))
    const second = Math.min(Math.min(46, 100 - 19 - 14 - first), Math.max(20, rawSecond))
    const widths = [first + '%', second + '%', '19%', (100 - first - second - 19) + '%']
    const headCells = headers.map((header, index) => {
      const resizer = enabled && index < 2
        ? el('span', {
          key: 'resizer',
          className: 'everforest-table-resizer',
          'data-resizer': String(index),
          title: t('preview.table.resize'),
          onPointerDown: (event) => beginColumnResize(event, index, columns, setColumns, dragCleanupRef),
        })
        : null
      return el('th', {
        key: header,
        style: {
          backgroundColor: headBg,
          borderBottom: rowLine,
          borderRight: index < headers.length - 1 ? colLine : 'none',
          color: colors.labelPrimary,
          fontWeight: headWeight,
        },
      }, header, resizer)
    })
    const bodyRows = TABLE_PREVIEW_ROWS.map((row, rowIndex) => {
      const isLast = rowIndex === TABLE_PREVIEW_ROWS.length - 1
      const zebra = enabled && rowIndex % 2 === 1 ? table.zebra : 'transparent'
      const cells = [
        { key: 'name', text: row.name, primary: true },
        { key: 'desc', text: t(row.descKey), primary: false },
        { key: 'duration', text: row.duration, primary: false },
        { key: 'status', text: t(row.statusKey), primary: false },
      ]
      return el('tr', { key: row.key }, cells.map((cell, cellIndex) => el('td', {
        key: cell.key,
        style: {
          backgroundColor: zebra,
          borderBottom: isLast && enabled ? 'none' : rowLine,
          borderRight: cellIndex < cells.length - 1 ? colLine : 'none',
          color: cell.primary ? colors.labelPrimary : colors.labelSecondary,
        },
      }, cell.text)))
    })
    return el('div', {
      className: 'everforest-preview-table-wrap',
      style: { backgroundColor: colors.bgBase, border: borderFrame, borderRadius: enabled ? '6px' : '0px' },
    }, el('table', {
      className: 'everforest-preview-table' + (enabled ? ' everforest-table-enhanced' : ''),
      style: {
        '--everforest-table-hover': enabled ? table.hover : 'transparent',
        '--everforest-table-handle': table.handle,
      },
    }, [
      h('colgroup', { key: 'cols' }, widths.map((width, index) => h('col', { key: index, style: { width } }))),
      el('thead', { key: 'head' }, el('tr', null, headCells)),
      el('tbody', { key: 'body' }, bodyRows),
    ]))
  }

  /** Cursor animation preview: live multi-line four-corner spring patrol with click and drag selection. */
  function renderCursorPreview(cursor, enabled, colors, selectionBg, t, cursorBoxRef) {
    if (!cursor) return null
    const selectionBands = CURSOR_PREVIEW_LINE_KEYS.map((_, index) => el('span', {
      key: 'sel-' + index,
      className: 'everforest-preview-cursor-sel',
      style: { backgroundColor: selectionBg },
    }))
    const lines = CURSOR_PREVIEW_LINE_KEYS.map((lineKey, index) => el('div', {
      key: 'line-' + index,
      className: 'everforest-preview-cursor-line',
    }, el('span', { className: 'everforest-preview-cursor-text' }, t(lineKey))))
    return el('div', {
      ref: cursorBoxRef,
      className: 'everforest-preview-cursor-box',
      'data-cursor-preview': enabled ? 'on' : 'off',
      'data-cursor-color': enabled ? cursor.color : colors.labelPrimary,
      style: {
        backgroundColor: colors.inputMajor || colors.bgBase,
        border: '0.5px solid ' + colors.borderL2,
        color: colors.labelPrimary,
      },
    }, [
      el('div', {
        key: 'selection',
        className: 'everforest-preview-cursor-selection',
        'aria-hidden': 'true',
      }, selectionBands),
      ...lines,
      el('canvas', {
        key: 'canvas',
        className: 'everforest-preview-cursor-canvas',
        'aria-hidden': 'true',
      }),
    ])
  }

  /** Features section: Variant 2A standalone cards with live previews. */
  function renderFeatures(state, theme, t, store, strengths, columns, setColumns, dragCleanupRef, cursorBoxRef) {
    const headingId = 'everforest-features-title'
    const activeScheme = theme.colorScheme
    const activeStrength = strengths.includes(state[activeScheme])
      ? state[activeScheme]
      : defaultPair()[activeScheme]
    const variant = activeScheme + '-' + activeStrength
    const roles = previewRoles()
    const tree = roles.tree[variant]
    const guides = roles.guides[variant]
    const triage = roles.triage[variant]
    const table = roles.table[variant]
    const cursor = roles.cursor[variant]
    const colors = activeThemeColors(state, activeScheme)
    const activeMini = { ...miniColors(activeScheme, activeStrength), scheme: activeScheme }
    const selectionBg = activeMini.ramp.bgVisual

    const cards = FEATURE_KEYS.map((key) => {
      const enabled = state[key] !== false
      const titleId = 'everforest-feature-' + key
      let preview = null
      if (key === 'workspaceStatusTray') preview = renderWorkspacePreview(tree, enabled)
      else if (key === 'workspaceTreeGuides') preview = renderWorkspaceGuidesPreview(guides, enabled, colors, activeMini)
      else if (key === 'statusTriage') preview = renderTriagePreview(triage, enabled, t)
      else if (key === 'tableTools') preview = renderTablePreview(table, enabled, colors, t, columns, setColumns, dragCleanupRef)
      else preview = renderCursorPreview(cursor, enabled, colors, selectionBg, t, cursorBoxRef)
      const surface = (key === 'tableTools' || key === 'cursorAnimation') ? colors.bgBase : colors.sidebar
      return el('article', {
        key,
        className: 'everforest-feature-card',
        'data-feature-card': key,
        'aria-labelledby': titleId,
      }, [
        el('div', { key: 'head', className: 'everforest-feature-head' }, [
          el('div', { key: 'copy', className: 'everforest-feature-copy' }, [
            el('div', { key: 'title', id: titleId, className: 'everforest-feature-title' }, t('feature.' + key)),
            el('div', { key: 'desc', className: 'everforest-feature-desc' }, t('feature.' + key + '.desc')),
          ]),
          el('div', { key: 'switch', className: 'everforest-feature-switch-wrap' }, el('button', {
            type: 'button',
            role: 'switch',
            className: 'everforest-switch-control',
            'aria-checked': enabled ? 'true' : 'false',
            'aria-labelledby': titleId,
            'data-feature': key,
            onClick: () => {
              if (typeof store.setFeature === 'function') store.setFeature(key, !enabled)
            },
          }, el('span', { key: 'thumb', className: 'everforest-switch-thumb', 'aria-hidden': 'true' }))),
        ]),
        el('div', {
          key: 'preview',
          className: 'everforest-feature-preview',
          'aria-hidden': 'true',
          style: surface ? { backgroundColor: surface } : undefined,
        }, preview),
      ])
    })

    return el('section', {
      key: 'features',
      className: 'everforest-features',
      'aria-labelledby': headingId,
    }, [
      el('div', { key: 'head', className: 'everforest-features-head' }, [
        el('h3', { key: 'title', id: headingId, className: 'everforest-features-title' }, t('features.title')),
      ]),
      el('div', {
        key: 'cards',
        className: 'everforest-feature-cards',
        role: 'group',
        'aria-label': t('features.label'),
      }, cards),
    ])
  }

  /**
   * The settings page.
   * @param {{ t?: Function, store?: object, embedded?: boolean }} props - slot
   *   props: `t` (bound translator), `store` (injected by the client entry)
   *   and `embedded` for the plugin detail page's own configuration slot.
   *   The plugin detail hero already shows the package title, so the embedded
   *   page omits its own h2. Standard owner props such as `close` are ignored.
   */
  function Component(props) {
    const inject = props && typeof props === 'object' ? props : {}
    const translate = typeof inject.t === 'function' ? inject.t : (key) => String(key)
    const store = resolveStore(inject.store)
    const embedded = inject.embedded === true
    const snapshot = useSnapshot(store)
    const [tableColumns, setTableColumns] = React.useState(() => ({ ...DEFAULT_TABLE_COLUMNS }))
    const rootRef = React.useRef(null)
    const dragCleanupRef = React.useRef(null)
    const cursorBoxRef = React.useRef(null)
    const cursorConfigRef = React.useRef({ enabled: true, color: '#A7C080', offColor: '#D3C6AA' })
    const cursorControllerRef = React.useRef(null)

    const state = stateFromSnapshot(snapshot)
    const theme = themeFromSnapshot(snapshot)
    const strengths = strengthList()
    const defaults = defaultPair()
    const activeScheme = theme.colorScheme
    const activeStrength = strengths.includes(state[activeScheme])
      ? state[activeScheme]
      : defaults[activeScheme]
    const activeCursor = previewRoles().cursor[activeScheme + '-' + activeStrength]
    const activeColors = activeThemeColors(state, activeScheme)
    const cursorEnabled = state.cursorAnimation !== false
    const cursorColor = activeCursor ? activeCursor.color : activeColors.labelPrimary
    const cursorOffColor = activeColors.labelPrimary
    cursorConfigRef.current = {
      enabled: cursorEnabled,
      color: cursorColor,
      offColor: cursorOffColor,
    }

    // Re-record the theme module's paint when the window resizes or the card
    // grids scroll back into view (Chromium 152 can leave them unpainted), and
    // run the live four-corner spring preview inside the cursor animation card.
    React.useEffect(() => {
      const stopRepaint = observeThemeRepaint(rootRef.current)
      const cursorController = observeCursorPreview(cursorBoxRef.current, cursorConfigRef)
      cursorControllerRef.current = cursorController
      return () => {
        if (typeof stopRepaint === 'function') stopRepaint()
        if (typeof dragCleanupRef.current === 'function') dragCleanupRef.current()
        if (cursorController && typeof cursorController.dispose === 'function') cursorController.dispose()
        cursorControllerRef.current = null
      }
    }, [])

    React.useEffect(() => {
      if (cursorControllerRef.current && typeof cursorControllerRef.current.sync === 'function') {
        cursorControllerRef.current.sync()
      }
    }, [cursorEnabled, cursorColor, cursorOffColor])

    /** Translate one key, expanding `{name}` parameters. */
    function t(key, params) {
      return formatTemplate(translate(key), params)
    }

    const atDefaults = state.dark === defaults.dark
      && state.light === defaults.light
      && FEATURE_KEYS.every((key) => state[key] === FEATURE_DEFAULTS[key])
    const resetButton = el('button', {
      key: 'reset',
      type: 'button',
      className: 'everforest-reset',
      'data-default': atDefaults ? 'true' : 'false',
      onClick: () => {
        if (typeof store.reset === 'function') store.reset()
        if (typeof setTableColumns === 'function') setTableColumns({ ...DEFAULT_TABLE_COLUMNS })
      },
    }, [
      el('span', { key: 'icon', className: 'everforest-reset-icon', 'aria-hidden': 'true' }, icon('reset', 12)),
      el('span', { key: 'label' }, t('reset')),
    ])
    const header = embedded
      ? el('header', { key: 'header', className: 'everforest-header' }, resetButton)
      : el('header', { key: 'header', className: 'everforest-header' }, [
        el('h2', { key: 'title', className: 'everforest-title' }, t('nav.title')),
        resetButton,
      ])

    return el('div', { className: 'everforest-page', ref: rootRef }, [
      header,
      renderThemeModule(state, theme, t, store, strengths, defaults),
      renderFeatures(state, theme, t, store, strengths, tableColumns, setTableColumns, dragCleanupRef, cursorBoxRef),
    ])
  }

  return Component
}
