import assert from 'node:assert/strict'
import { test } from 'node:test'

import { colorModeRoles } from '../src/color-mode.js'
import { variantScope } from '../src/css-utils.js'
import { STRENGTHS } from '../src/palette.js'
import { TABLE_SCOPE, tableToolsRoles, tableToolsStyles } from '../src/table-tools.js'
import { declarationsOf, styleRules } from './support/css.mjs'

const HEX = /^#[0-9a-f]{6}$/i

const TABLE_FRAME = `${TABLE_SCOPE} [class*="tableScroll"]`
const COLOR_VARIABLES = [
  '--everforest-table-band',
  '--everforest-table-zebra',
  '--everforest-table-hover',
  '--everforest-table-handle',
]

/** [selector, CSS property, value] for the three fill rules. */
const EXPECTED_FILL_RULES = [
  [`${TABLE_SCOPE} thead th`, 'background-color', 'var(--everforest-table-band)'],
  [`${TABLE_SCOPE} tbody tr:nth-child(even) > td`, 'background-color', 'var(--everforest-table-zebra)'],
  [`${TABLE_SCOPE} tbody tr:hover > td`, 'background-color', 'var(--everforest-table-hover)'],
]

/** [selector, declarations] for the literal rules (checked verbatim). */
const EXPECTED_LITERAL_RULES = [
  [`${TABLE_FRAME}.md-table-wide`, [
    ['width', 'max-content'],
    ['max-width', '100%'],
    ['margin-left', '0'],
    ['padding-left', '0'],
    ['overflow-x', 'auto'],
    ['padding-bottom', '0']
  ]],
  [`${TABLE_FRAME}:not(.md-table-wide)`, [['border', '.5px solid var(--dsw-alias-border-l3)'], ['border-radius', 'var(--dsw-radius-sm)']]],
  [`${TABLE_FRAME}.md-table-wide > table`, [['border', '.5px solid var(--dsw-alias-border-l3)']]],
  [`${TABLE_FRAME} th, ${TABLE_FRAME} td`, [
    ['padding-left', '12px'],
    ['border-right', '.5px solid var(--dsw-alias-border-l2)'],
    ['min-width', 'calc(64px - 12px - 16px)']
  ]],
  [`${TABLE_FRAME} th:last-child, ${TABLE_FRAME} td:last-child`, [['border-right', '0']]],
  [`${TABLE_FRAME} tbody tr:last-child > td`, [['border-bottom', '0']]],
  [`${TABLE_FRAME} td:last-child`, [['padding-right', '16px']]],
  [`${TABLE_FRAME} th`, [['font-size', 'var(--dsh-content-font-size, 14px)'], ['font-weight', '700']]],
  [`${TABLE_FRAME}::-webkit-scrollbar`, [['height', '10px']]],
  [`${TABLE_FRAME}::-webkit-scrollbar-thumb`, [
    ['border-top', '0'],
    ['border-bottom', 'var(--everforest-table-scrollbar-inset, 5px) solid transparent'],
    ['background-clip', 'content-box']
  ]],
  [`${TABLE_FRAME}.md-table-wide::-webkit-scrollbar-track`, [
    ['border-bottom', '.5px solid var(--dsw-alias-border-l3)']
  ]],
]

/** DSH tokens the table sheet may read without declaring them. */
const ALLOWED_EXTERNAL_VARIABLES = new Set([
  '--dsh-content-font-size',
  '--dsw-alias-border-l2',
  '--dsw-alias-border-l3',
  '--dsw-radius-sm',
  '--everforest-table-scrollbar-inset',
])

function findRule (rules, selector, property) {
  return rules.find((rule) => rule.selector === selector && declarationsOf(rule.body).has(property))
}

test('tableToolsStyles defines one complete variable block per variant', () => {
  const roles = tableToolsRoles()
  const base = colorModeRoles()
  const rules = styleRules(tableToolsStyles())
  const blocks = rules.filter((rule) => declarationsOf(rule.body).has('--everforest-table-band'))
  assert.equal(blocks.length, 6, 'expected light/dark × hard/medium/soft blocks')
  for (const scheme of ['light', 'dark']) {
    for (const strength of STRENGTHS) {
      const selector = variantScope(scheme, strength)
      const block = blocks.find((rule) => rule.selector === selector)
      assert.ok(block, `missing block ${selector}`)
      const declarations = declarationsOf(block.body)
      assert.deepEqual([...declarations.keys()].sort(), [...COLOR_VARIABLES].sort(), `${scheme}-${strength}: variables`)
      const role = roles[`${scheme}-${strength}`]
      const variant = base[`${scheme}-${strength}`]
      assert.equal(role.band, variant.band)
      assert.equal(role.zebra, variant.zebra)
      assert.equal(role.hover, variant.tableHover)
      assert.equal(role.handle, variant.tableHandle)
      assert.equal(declarations.get('--everforest-table-band'), role.band)
      assert.equal(declarations.get('--everforest-table-zebra'), role.zebra)
      assert.equal(declarations.get('--everforest-table-hover'), role.hover)
      assert.equal(declarations.get('--everforest-table-handle'), role.handle)
    }
  }
})

test('tableToolsStyles scopes every rule to the table scope and stays self-contained', () => {
  const css = tableToolsStyles()
  const rules = styleRules(css)
  assert.equal(rules.length, 6 + EXPECTED_FILL_RULES.length + EXPECTED_LITERAL_RULES.length)
  const blocks = rules.filter((rule) => declarationsOf(rule.body).has('--everforest-table-band'))
  assert.equal(blocks.length, 6)
  for (const rule of rules.filter((rule) => !blocks.includes(rule))) {
    assert.ok(rule.selector.startsWith(TABLE_SCOPE), `unscoped selector: ${rule.selector}`)
  }
  assert.doesNotMatch(css, /!important/)
  assert.doesNotMatch(css, /data-everforest-color-mode/, 'table tools must not depend on the content colour mode')
  assert.match(css, /\n$/, 'stylesheet should end with a newline')
})

test('tableToolsStyles carries the header band / zebra / hover fills', () => {
  const rules = styleRules(tableToolsStyles())
  for (const [selector, property, value] of EXPECTED_FILL_RULES) {
    const rule = findRule(rules, selector, property)
    assert.ok(rule, `missing selector: ${selector}`)
    assert.equal(declarationsOf(rule.body).get(property), value, `${selector} ${property}`)
  }
  // The hover fill must come after the zebra rule, or the zebra would win.
  const selectors = rules.map((rule) => rule.selector)
  assert.ok(
    selectors.indexOf(`${TABLE_SCOPE} tbody tr:hover > td`) > selectors.indexOf(`${TABLE_SCOPE} tbody tr:nth-child(even) > td`),
    'table hover rule must follow the zebra rule',
  )
})

test('tableToolsStyles carries the literal rules verbatim', () => {
  const rules = styleRules(tableToolsStyles())
  for (const [selector, declarations] of EXPECTED_LITERAL_RULES) {
    for (const [property, value] of declarations) {
      const rule = findRule(rules, selector, property)
      assert.ok(rule, `missing rule: ${selector}`)
      assert.equal(declarationsOf(rule.body).get(property), value, `${selector} ${property}`)
    }
  }
})

test('tableToolsStyles re-boxes the wide-table scroller into a fixed viewport', () => {
  const rules = styleRules(tableToolsStyles())
  const wideRules = rules.filter((rule) => rule.selector.includes('.md-table-wide'))
  const rebox = wideRules.find((rule) => rule.selector === `${TABLE_FRAME}.md-table-wide`)
  assert.ok(rebox, 'expected the wide-table scroll-wrapper rule')
  const declarations = declarationsOf(rebox.body)
  assert.equal(declarations.get('width'), 'max-content')
  assert.equal(declarations.get('max-width'), '100%')
  assert.equal(declarations.get('margin-left'), '0')
  assert.equal(declarations.get('padding-left'), '0')
  assert.equal(declarations.get('overflow-x'), 'auto')
  assert.equal(declarations.get('padding-bottom'), '0')
  for (const rule of wideRules) {
    if (rule === rebox || rule.selector.endsWith('> table')) continue
    for (const property of ['width', 'max-width', 'margin-left', 'padding-left', 'overflow-x']) {
      assert.equal(declarationsOf(rule.body).has(property), false, `${rule.selector} overrides DSH's ${property}`)
    }
  }
  for (const rule of rules) {
    if (!rule.selector.includes(':not(.md-table-wide)')) continue
    for (const property of ['width', 'max-width', 'margin-left', 'padding-left', 'overflow-x']) {
      assert.equal(declarationsOf(rule.body).has(property), false, `${rule.selector} moves DSH's fill wrapper`)
    }
  }
  const frame = wideRules.find((rule) => rule.selector.endsWith('.md-table-wide > table'))
  assert.ok(frame, 'wide tables must take the frame on the table itself')
  const frameDeclarations = declarationsOf(frame.body)
  assert.equal(frameDeclarations.get('border'), '.5px solid var(--dsw-alias-border-l3)')
  assert.equal(frameDeclarations.has('max-width'), false, 'the table must keep its max-content width')
  for (const rule of rules) {
    if (!rule.selector.includes('.md-table-wide')) continue
    assert.equal(declarationsOf(rule.body).has('min-width'), false, `${rule.selector} overrides DSH's cell floor`)
  }
  const cells = findRule(rules, `${TABLE_FRAME} th, ${TABLE_FRAME} td`, 'min-width')
  assert.ok(cells, 'expected the generic cell rule to carry the column floor')
  assert.equal(declarationsOf(cells.body).get('min-width'), 'calc(64px - 12px - 16px)')
})

test('tableToolsStyles reserves a 10px scrollbar track for a 5px inset pill', () => {
  const rules = styleRules(tableToolsStyles())
  const track = findRule(rules, `${TABLE_FRAME}::-webkit-scrollbar`, 'height')
  assert.ok(track, 'expected the table scrollbar track rule')
  assert.equal(declarationsOf(track.body).get('height'), '10px')
  const thumb = findRule(rules, `${TABLE_FRAME}::-webkit-scrollbar-thumb`, 'border-bottom')
  assert.ok(thumb, 'expected the table scrollbar thumb rule')
  assert.equal(
    declarationsOf(thumb.body).get('border-bottom'),
    'var(--everforest-table-scrollbar-inset, 5px) solid transparent',
  )
  assert.equal(declarationsOf(thumb.body).get('border-top'), '0')
  assert.equal(declarationsOf(thumb.body).get('background-clip'), 'content-box')
  const barFrame = findRule(rules, `${TABLE_FRAME}.md-table-wide::-webkit-scrollbar-track`, 'border-bottom')
  assert.ok(barFrame, 'expected the wide table scrollbar track rule')
  assert.equal(declarationsOf(barFrame.body).get('border-bottom'), '.5px solid var(--dsw-alias-border-l3)')
  const scrollbarRules = rules.filter((rule) => rule.selector.includes('::-webkit-scrollbar'))
  assert.deepEqual(
    scrollbarRules.map((rule) => rule.selector).sort(),
    [
      `${TABLE_FRAME}::-webkit-scrollbar`,
      `${TABLE_FRAME}::-webkit-scrollbar-thumb`,
      `${TABLE_FRAME}.md-table-wide::-webkit-scrollbar-track`
    ].sort(),
  )
  assert.equal(rules.some((rule) => rule.selector === `${TABLE_FRAME}::-webkit-scrollbar-track`), false)
  assert.equal(
    rules.some((rule) => rule.selector.includes('::-webkit-scrollbar') && rule.selector.includes(':hover')),
    false,
    'the hover state is animated from JS, not switched by a CSS :hover rule',
  )
})

test('tableToolsStyles contains only valid #RRGGBB colours and declared variables', () => {
  const css = tableToolsStyles()
  const rules = styleRules(css)
  const declared = new Set()
  for (const rule of rules) {
    for (const name of declarationsOf(rule.body).keys()) {
      if (name.startsWith('--')) declared.add(name)
    }
  }
  for (const variable of COLOR_VARIABLES) assert.ok(declared.has(variable), `missing variable ${variable}`)
  const hexes = css.match(/#[0-9a-zA-Z]+/g) ?? []
  assert.equal(hexes.length, 6 * COLOR_VARIABLES.length)
  for (const hex of hexes) assert.match(hex, HEX, `invalid colour ${hex}`)
  for (const rule of rules) {
    for (const value of declarationsOf(rule.body).values()) {
      for (const match of value.matchAll(/var\((--[a-z0-9-]+)/g)) {
        assert.ok(
          declared.has(match[1]) || ALLOWED_EXTERNAL_VARIABLES.has(match[1]),
          `undeclared variable ${match[1]} in ${rule.selector}`,
        )
      }
    }
  }
})
