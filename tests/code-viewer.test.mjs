import assert from 'node:assert/strict'
import { test } from 'node:test'

import { COLOR_MODE_ATTRS } from '../src/color-mode.js'
import { CHROME_SCOPE } from '../src/css-utils.js'
import { DEFAULT_STATE, SCHEMES, STRENGTHS, resolvePalette } from '../src/palette.js'
import { tokensFor } from '../src/tokens.js'
import {
  CODE_VIEWER_SYNTAX_CLASSES,
  codeViewerStyles,
  codeViewerSyntaxRoles
} from '../src/code-viewer.js'
import { declarationsOf, styleRules } from './support/css.mjs'

/** All six variants, `light-hard` … `dark-soft`. */
const VARIANT_NAMES = SCHEMES.flatMap((scheme) => STRENGTHS.map((strength) => `${scheme}-${strength}`))

/** The Everforest palette field behind every CodeMirror syntax role. */
const ROLE_FIELDS = {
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
}

/** Roles that already have an identical Shiki counterpart. */
const SHIKI_ROLES = {
  keyword: 'keyword',
  entity: 'function',
  constant: 'constant',
  heading: 'constant',
  string: 'string',
  link: 'link',
  variable: 'parameter',
  comment: 'comment',
  foreground: 'foreground'
}

test('the generated CodeMirror syntax classes are pinned for 0.4.0-rc.1', () => {
  assert.deepEqual(CODE_VIEWER_SYNTAX_CLASSES.light, {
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
  })
  assert.deepEqual(CODE_VIEWER_SYNTAX_CLASSES.dark, {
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
  const light = Object.values(CODE_VIEWER_SYNTAX_CLASSES.light)
  const dark = Object.values(CODE_VIEWER_SYNTAX_CLASSES.dark)
  assert.equal(new Set([...light, ...dark]).size, 22, 'light and dark must not share a generated class')
  assert.deepEqual(Object.keys(CODE_VIEWER_SYNTAX_CLASSES.light), Object.keys(ROLE_FIELDS))
  assert.deepEqual(Object.keys(CODE_VIEWER_SYNTAX_CLASSES.dark), Object.keys(ROLE_FIELDS))
})

test('every syntax role takes the Everforest palette field the Shiki layer uses', () => {
  const roles = codeViewerSyntaxRoles()
  assert.deepEqual(Object.keys(roles).sort(), [...VARIANT_NAMES].sort())
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const palette = resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme]
    const tokens = tokensFor({ ...DEFAULT_STATE, [scheme]: strength })
    const expected = {}
    for (const [role, field] of Object.entries(ROLE_FIELDS)) expected[role] = palette.fg[field]
    assert.deepEqual(roles[variant], expected, `${variant}: palette role drifted`)
    for (const [role, shiki] of Object.entries(SHIKI_ROLES)) {
      const tokenName = role === 'foreground' ? '--shiki-foreground' : `--shiki-token-${shiki}`
      assert.equal(
        roles[variant][role],
        tokens[tokenName][scheme],
        `${variant}: ${role} must mirror ${tokenName}`
      )
    }
  }
  for (const scheme of SCHEMES) {
    const baseline = roles[`${scheme}-${STRENGTHS[0]}`]
    for (const strength of STRENGTHS) assert.deepEqual(roles[`${scheme}-${strength}`], baseline)
  }
})

test('the stylesheet emits scheme variables plus one scoped rule per syntax role', () => {
  const rules = styleRules(codeViewerStyles())
  const names = Object.keys(ROLE_FIELDS)
  assert.equal(rules.length, SCHEMES.length + names.length)

  const roles = codeViewerSyntaxRoles()
  for (const scheme of SCHEMES) {
    const selector = scheme === 'dark'
      ? `html[${COLOR_MODE_ATTRS.dark}] body[data-ds-dark-theme]`
      : `html[${COLOR_MODE_ATTRS.light}] body:not([data-ds-dark-theme])`
    const rule = rules.find((candidate) => candidate.selector === selector)
    assert.ok(rule, `${scheme}: missing scheme variable block`)
    const declarations = declarationsOf(rule.body)
    for (const name of names) {
      assert.equal(
        declarations.get(`--everforest-code-viewer-${name}`),
        roles[`${scheme}-hard`][name],
        `${scheme}: ${name} variable`
      )
    }
  }

  for (let index = 0; index < names.length; index += 1) {
    const name = names[index]
    const rule = rules[SCHEMES.length + index]
    const lightClass = CODE_VIEWER_SYNTAX_CLASSES.light[name]
    const darkClass = CODE_VIEWER_SYNTAX_CLASSES.dark[name]
    assert.ok(rule.selector.startsWith(`${CHROME_SCOPE} .cm-editor .cm-content .${lightClass},`), `${name}: light selector`)
    assert.ok(rule.selector.includes(`.cm-editor .cm-content .${darkClass}`), `${name}: dark selector`)
    assert.deepEqual([...declarationsOf(rule.body)], [['color', `var(--everforest-code-viewer-${name})`]])
  }
})

test('the syntax sheet is always-on, scoped and uses no !important', () => {
  const css = codeViewerStyles()
  assert.ok(!css.includes('data-everforest-color-mode'), 'the sheet must not be gated by the color mode')
  assert.ok(!css.includes('!important'))
  assert.ok(css.includes('body[data-ds-dark-theme]'))
  assert.ok(css.includes('body:not([data-ds-dark-theme])'))
  for (const rule of styleRules(css).slice(SCHEMES.length)) {
    assert.ok(rule.selector.includes(CHROME_SCOPE), 'every syntax rule must carry the chrome scope')
    assert.ok(rule.selector.includes('.cm-editor .cm-content'), 'only highlighted content spans are recoloured')
  }
})
