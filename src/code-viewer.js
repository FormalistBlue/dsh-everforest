// Everforest syntax ink for DSH's CodeMirror file preview (0.4.0-rc.1+).
//
// DSH 0.4.0-alpha.1's `dsh-client-ui-code-viewer` replaced the old CodeBlock
// source preview with CodeMirror 6. Its highlighting is two HighlightStyles
// defined from GitHub Light / Dark Default palettes (editor.ts), so the syntax
// spans no longer read `--shiki-*` and the new preview would stay GitHub-coloured
// on an Everforest page. This sheet repaints those spans with the same palette
// roles the Shiki layer already uses.
//
// The selectors are CodeMirror's generated class names (`StyleModule.newName()`,
// not module-local names): light ͼo..ͼy and dark ͼ12..ͼ1c, in the order of the
// bundled HighlightStyle.define calls. They were read from the real
// 0.4.0-rc.1 bundle in a browser harness and are pinned in
// tests/code-viewer.test.mjs. DSH 0.4.0-rc.1 split the viewer into lazy chunks
// and shifted the counter from its 0.4.0-alpha.1 values. If DSH adds or removes
// a GitHub highlight rule, the numbering shifts again; re-run the harness on
// the new bundle. A miss degrades to the GitHub default (no other surface is
// affected).
//
// Only syntax colours change: the strong / emphasis / strikethrough classes
// only set font weight / style and are left untouched. The editor chrome
// (canvas, selection, find panel, diff stripes, gutters) already reads the
// `--dsw-*` tokens from DSH's own editorTheme.

import { DEFAULT_STATE, resolvePalette } from './palette.js'
import { CHROME_SCOPE, buildVariantRoles, cssRule, schemeVarBlocks } from './css-utils.js'

/**
 * Generated CodeMirror syntax classes of DSH 0.4.0-rc.1's two HighlightStyles,
 * keyed by the GitHub role they read. Light and dark consume separate numbered
 * classes from the same StyleModule counter.
 * @type {Readonly<{ light: Readonly<Record<string, string>>, dark: Readonly<Record<string, string>> }>}
 */
export const CODE_VIEWER_SYNTAX_CLASSES = Object.freeze({
  light: Object.freeze({
    keyword: 'ͼo',
    entity: 'ͼp',
    constant: 'ͼq',
    heading: 'ͼr',
    string: 'ͼs',
    link: 'ͼt',
    variable: 'ͼu',
    tag: 'ͼv',
    comment: 'ͼw',
    invalid: 'ͼx',
    foreground: 'ͼy'
  }),
  dark: Object.freeze({
    keyword: 'ͼ12',
    entity: 'ͼ13',
    constant: 'ͼ14',
    heading: 'ͼ15',
    string: 'ͼ16',
    link: 'ͼ17',
    variable: 'ͼ18',
    tag: 'ͼ19',
    comment: 'ͼ1a',
    invalid: 'ͼ1b',
    foreground: 'ͼ1c'
  })
})

/**
 * Everforest palette field behind each CodeMirror role. The overlapping roles
 * keep the same field as the Shiki layer: keyword = blue, function = green,
 * constant = purple, string = yellow, comment = grey1, link = headerBlue,
 * parameter = orange, foreground = fg.
 * @type {Readonly<Record<string, string>>}
 */
const SYNTAX_ROLE_FIELDS = Object.freeze({
  keyword: 'blue',
  entity: 'green',
  constant: 'purple',
  heading: 'purple',
  string: 'yellow',
  link: 'headerBlue',
  variable: 'orange',
  tag: 'aqua',
  comment: 'grey1',
  invalid: 'red',
  foreground: 'fg'
})

/** Private custom-property prefix for the syntax colour scheme blocks. */
const SYNTAX_VAR_PREFIX = '--everforest-code-viewer-'

/**
 * One Everforest colour per syntax role, for all six variants
 * (`light-hard` … `dark-soft`). Each strength of a scheme resolves to the same
 * foreground value, so `schemeVarBlocks()` can lift them into two blocks.
 * @returns {Record<string, Record<string, string>>}
 */
export function codeViewerSyntaxRoles () {
  return buildVariantRoles((scheme, strength) => {
    const palette = resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme]
    const roles = {}
    for (const [role, field] of Object.entries(SYNTAX_ROLE_FIELDS)) roles[role] = palette.fg[field]
    return roles
  })
}

/**
 * The complete file-preview syntax stylesheet: two scheme variable blocks and
 * one rule per role (light + dark generated class), all scoped under the
 * always-on chrome prefix.
 * @returns {string}
 */
export function codeViewerStyles () {
  const roles = codeViewerSyntaxRoles()
  const names = Object.keys(SYNTAX_ROLE_FIELDS)
  const vars = schemeVarBlocks(roles, (role) => names.map((name) => [`${SYNTAX_VAR_PREFIX}${name}`, role[name]]))
  const rules = names.map((name) => cssRule([
    `${CHROME_SCOPE} .cm-editor .cm-content .${CODE_VIEWER_SYNTAX_CLASSES.light[name]}`,
    `${CHROME_SCOPE} .cm-editor .cm-content .${CODE_VIEWER_SYNTAX_CLASSES.dark[name]}`
  ], [['color', `var(${SYNTAX_VAR_PREFIX}${name})`]]))
  return [...vars, ...rules].join('\n\n')
}
