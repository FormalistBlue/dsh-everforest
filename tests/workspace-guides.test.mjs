import assert from 'node:assert/strict'
import { test } from 'node:test'

import { VARIANT_NAMES } from '../src/palette.js'
import {
  MAX_GUIDE_DEPTH,
  WORKSPACE_GUIDES_ATTR,
  WORKSPACE_GUIDE_ATTR,
  WORKSPACE_GUIDE_DEPTH_ATTR,
  WORKSPACE_GUIDE_END_ATTR,
  WORKSPACE_GUIDE_LEVEL_ATTR,
  WORKSPACE_GUIDE_START_ATTR,
  WORKSPACE_GUIDE_STEP_PX,
  WORKSPACE_GUIDE_WIDTH_PX,
  WORKSPACE_HAS_GUIDES_ATTR,
  clearAllWorkspaceGuides,
  computeTreeGuides,
  installWorkspaceGuides,
  syncWorkspaceGuides,
  workspaceGuideRoles,
  workspaceGuideStyles,
} from '../src/workspace-guides.js'
import {
  WORKSPACE_TREE_ATTR,
  WORKSPACE_TREE_GROUP_BY,
  WORKSPACE_TREE_STORAGE_PREFIX,
} from '../src/workspace-tree.js'
import { WORKSPACE_CURRENT_ATTR } from '../src/workspace-labels.js'
import { createFakeDom } from './support/fake-dom.mjs'

function fakeStorage (initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    get length () { return map.size },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)) },
    removeItem: (key) => { map.delete(key) },
  }
}

function sampleSources (activeSessionId = 's-ask') {
  const workspaces = [
    { workspaceId: 'personal', path: '/work/personal', sessionIds: [] },
    { workspaceId: 'test2', path: '/work/personal/test2', sessionIds: ['s-test'] },
    { workspaceId: 'test1', path: '/work/personal/test1', sessionIds: ['s-direct'] },
    { workspaceId: 'intest1', path: '/work/personal/test1/intest1', sessionIds: ['s-ask', 's-scroll'] },
    { workspaceId: 'notes', path: '/work/personal/notes', sessionIds: ['s-notes'] },
  ]
  const byId = {
    's-test': { id: 's-test', origin: 'main', retainedBy: activeSessionId === 's-test' ? { mainView: 1 } : {} },
    's-ask': { id: 's-ask', origin: 'main', retainedBy: activeSessionId === 's-ask' ? { mainView: 1 } : {} },
    's-scroll': { id: 's-scroll', origin: 'main', retainedBy: activeSessionId === 's-scroll' ? { mainView: 1 } : {} },
    's-direct': { id: 's-direct', origin: 'main', retainedBy: activeSessionId === 's-direct' ? { mainView: 1 } : {} },
    's-notes': { id: 's-notes', origin: 'main', retainedBy: activeSessionId === 's-notes' ? { mainView: 1 } : {} },
  }
  return { workspaces, sessions: { ids: Object.keys(byId), byId } }
}

function addRow (dom, sidebar, kind, id, extra = {}) {
  const row = dom.document.createElement('div')
  row.setAttribute('role', 'treeitem')
  row.setAttribute('data-row-key', `${kind}:${id}`)
  if (extra.selected) row.setAttribute('aria-selected', 'true')
  if (extra.current) row.setAttribute(WORKSPACE_CURRENT_ATTR, extra.current)
  sidebar.appendChild(row)
  return row
}

function readGuides (row) {
  const containers = row.children.filter((c) => c.getAttribute(WORKSPACE_GUIDES_ATTR) !== null)
  if (containers.length === 0) return []
  assert.equal(containers.length, 1, 'at most one guide container per row')
  return containers[0].children.map((bar) => ({
    level: Number(bar.getAttribute(WORKSPACE_GUIDE_LEVEL_ATTR)),
    state: bar.getAttribute(WORKSPACE_GUIDE_ATTR),
    start: bar.getAttribute(WORKSPACE_GUIDE_START_ATTR) === 'true',
    end: bar.getAttribute(WORKSPACE_GUIDE_END_ATTR) === 'true',
  }))
}

test('workspaceGuideRoles derives soft neutral and active guide colours for all six variants', () => {
  const roles = workspaceGuideRoles()
  assert.deepEqual(Object.keys(roles).sort(), [...VARIANT_NAMES].sort())
  for (const variant of VARIANT_NAMES) {
    const role = roles[variant]
    for (const key of ['line', 'active', 'lineOnSelected', 'activeOnSelected', 'lineOnWarning', 'activeOnWarning']) {
      assert.equal(typeof role[key], 'string', `${variant}.${key} must be a string`)
      assert.ok(role[key].length > 0, `${variant}.${key} must not be empty`)
    }
    assert.notEqual(role.line, role.active, `${variant} active path colour must stand out from neutral`)
  }
  // Dark folded warning adapts away from the light green / neutral rail.
  assert.notEqual(roles['dark-soft'].activeOnWarning, roles['dark-soft'].active)
})

test('workspaceGuideStyles uses 16px CSS-variable indent + rail geometry, keeps 1px width without thickening, and scopes to tree mode', () => {
  const css = workspaceGuideStyles()
  assert.equal(WORKSPACE_GUIDE_WIDTH_PX, 1)
  assert.equal(WORKSPACE_GUIDE_STEP_PX, 16)
  assert.ok(css.includes(`html[${WORKSPACE_TREE_ATTR}="on"]`), 'must be scoped to tree mode')
  assert.ok(css.includes('--everforest-wtg-step: 16px;'), 'must use 16px per-level indent step')
  assert.ok(css.includes('padding-inline-start: calc(var(--everforest-wtg-base) + var(--everforest-wtg-depth, 0) * var(--everforest-wtg-step));'), 'must drive row indent from the same base and step')
  assert.ok(css.includes('left: calc(var(--everforest-wtg-base) + 7.5px + var(--everforest-wtg-level, 0) * var(--everforest-wtg-step));'), 'must align guide rails to exact 16px icon centres inside padding-box')
  assert.ok(css.includes('width: 1px;'), 'guides must be 1px wide')
  assert.ok(!css.includes('width: 1.5px;') && !css.includes('width: 2px;'), 'active guides must highlight by colour only, never thicken')
  assert.ok(css.includes(`[${WORKSPACE_GUIDE_ATTR}="active"]`), 'must style active-path guides')
  assert.ok(css.includes(`[${WORKSPACE_GUIDE_ATTR}="active-split"]`), 'must split active-to-neutral rails cleanly')
  assert.ok(css.includes(`[${WORKSPACE_GUIDE_START_ATTR}="true"]`), 'must trim start cap for top breathing room')
  assert.ok(css.includes(`[${WORKSPACE_GUIDE_DEPTH_ATTR}="${MAX_GUIDE_DEPTH}"]`), 'must emit depth rules up to MAX_GUIDE_DEPTH')
  assert.ok(css.includes(`[${WORKSPACE_GUIDE_LEVEL_ATTR}="${MAX_GUIDE_DEPTH - 1}"]`), 'must emit level rules up to MAX_GUIDE_DEPTH - 1')
  assert.ok(css.includes('[aria-selected="true"]'), 'must adapt guides over selected session pills')
})

test('computeTreeGuides maps both nested workspaces and sessions (depth+1) and highlights active path without trailing leak', () => {
  const items = [
    { kind: 'workspace', id: 'personal' },
    { kind: 'workspace', id: 'test2' },
    { kind: 'session', id: 's-test' },
    { kind: 'workspace', id: 'test1' },
    { kind: 'workspace', id: 'intest1' },
    { kind: 'session', id: 's-ask', selected: true },
    { kind: 'session', id: 's-scroll' },
    { kind: 'session', id: 's-direct' },
    { kind: 'workspace', id: 'notes' },
  ]
  const guides = computeTreeGuides(items, sampleSources('s-ask'))

  // Root workspace gets no guides.
  assert.deepEqual(guides[0], [])

  // test2 (under personal): depth 1, personal rail active green on the way to test1.
  assert.deepEqual(guides[1], [
    { workspaceId: 'personal', level: 0, state: 'active', start: true, end: false },
  ])

  // s-test (session under test2): depth 2 (one step deeper than test2), personal rail active, test2 rail neutral.
  assert.deepEqual(guides[2], [
    { workspaceId: 'personal', level: 0, state: 'active', start: false, end: false },
    { workspaceId: 'test2', level: 1, state: 'neutral', start: true, end: true },
  ])

  // test1 (under personal): personal rail reaches test1 and splits into neutral below (notes follows).
  assert.deepEqual(guides[3], [
    { workspaceId: 'personal', level: 0, state: 'active-split', start: false, end: false },
  ])

  // intest1 (under personal -> test1): personal rail neutral, test1 rail starts and splits (s-direct follows).
  assert.deepEqual(guides[4], [
    { workspaceId: 'personal', level: 0, state: 'neutral', start: false, end: false },
    { workspaceId: 'test1', level: 1, state: 'active-split', start: true, end: false },
  ])

  // s-ask (active session under intest1): depth 3, intest1 rail splits (s-scroll follows).
  assert.deepEqual(guides[5], [
    { workspaceId: 'personal', level: 0, state: 'neutral', start: false, end: false },
    { workspaceId: 'test1', level: 1, state: 'neutral', start: false, end: false },
    { workspaceId: 'intest1', level: 2, state: 'active-split', start: true, end: false },
  ])

  // s-scroll (last session under intest1): intest1 rail neutral + end.
  assert.deepEqual(guides[6], [
    { workspaceId: 'personal', level: 0, state: 'neutral', start: false, end: false },
    { workspaceId: 'test1', level: 1, state: 'neutral', start: false, end: false },
    { workspaceId: 'intest1', level: 2, state: 'neutral', start: false, end: true },
  ])

  // s-direct (last child under test1): depth 2, test1 rail ends cleanly.
  assert.deepEqual(guides[7], [
    { workspaceId: 'personal', level: 0, state: 'neutral', start: false, end: false },
    { workspaceId: 'test1', level: 1, state: 'neutral', start: false, end: true },
  ])

  // notes (last child under personal): depth 1, personal rail ends cleanly in neutral.
  assert.deepEqual(guides[8], [
    { workspaceId: 'personal', level: 0, state: 'neutral', start: false, end: true },
  ])
})

test('computeTreeGuides highlights active lineage down to a collapsed ancestor folder when the open session is hidden', () => {
  const items = [
    { kind: 'workspace', id: 'personal', current: true },
    { kind: 'workspace', id: 'test1', current: true },
    { kind: 'workspace', id: 'intest1', current: true },
  ]
  const guides = computeTreeGuides(items, sampleSources('s-ask'))
  assert.deepEqual(guides[0], [])
  assert.equal(guides[1][0].state, 'active-split')
  assert.equal(guides[2][0].state, 'neutral')
  assert.equal(guides[2][0].end, true)
  assert.equal(guides[2][1].state, 'active')
  assert.equal(guides[2][1].end, true)
})

test('syncWorkspaceGuides writes depth and level attributes idempotently and clears cleanly outside tree mode', () => {
  const dom = createFakeDom()
  const sidebar = dom.document.createElement('aside')
  sidebar.setAttribute('data-slot', 'sidebar')
  dom.document.body.appendChild(sidebar)

  const rPersonal = addRow(dom, sidebar, 'workspace', 'personal')
  const rTest1 = addRow(dom, sidebar, 'workspace', 'test1')
  const rDirect = addRow(dom, sidebar, 'session', 's-direct', { selected: true })

  const sources = sampleSources('s-direct')
  syncWorkspaceGuides(dom.document, sources, 'tree')

  assert.equal(rPersonal.getAttribute(WORKSPACE_GUIDE_DEPTH_ATTR), null)
  assert.deepEqual(readGuides(rPersonal), [])
  assert.equal(rTest1.getAttribute(WORKSPACE_GUIDE_DEPTH_ATTR), '1')
  assert.deepEqual(readGuides(rTest1), [
    { level: 0, state: 'active-split', start: true, end: false },
  ])
  assert.equal(rDirect.getAttribute(WORKSPACE_GUIDE_DEPTH_ATTR), '2')
  assert.deepEqual(readGuides(rDirect), [
    { level: 0, state: 'neutral', start: false, end: true },
    { level: 1, state: 'active', start: true, end: true },
  ])

  // Second identical sync must keep the exact same container node (idempotent).
  const containerBefore = rDirect.children.find((c) => c.getAttribute(WORKSPACE_GUIDES_ATTR) !== null)
  syncWorkspaceGuides(dom.document, sources, 'tree')
  const containerAfter = rDirect.children.find((c) => c.getAttribute(WORKSPACE_GUIDES_ATTR) !== null)
  assert.equal(containerAfter, containerBefore, 'unchanged guides must not rebuild DOM nodes')

  // Switching out of tree mode (flat / null) clears every guide and depth marker.
  syncWorkspaceGuides(dom.document, sources, 'flat')
  assert.deepEqual(readGuides(rTest1), [])
  assert.deepEqual(readGuides(rDirect), [])
  assert.equal(rTest1.getAttribute(WORKSPACE_GUIDE_DEPTH_ATTR), null)
  assert.equal(rDirect.getAttribute(WORKSPACE_GUIDE_DEPTH_ATTR), null)
  assert.equal(rDirect.getAttribute(WORKSPACE_HAS_GUIDES_ATTR), null)
})

test('installWorkspaceGuides reacts to tree mode, updates, and disposes cleanly', () => {
  const dom = createFakeDom()
  const sidebar = dom.document.createElement('aside')
  sidebar.setAttribute('data-slot', 'sidebar')
  dom.document.body.appendChild(sidebar)

  const rPersonal = addRow(dom, sidebar, 'workspace', 'personal')
  const rTest2 = addRow(dom, sidebar, 'workspace', 'test2')
  const rTest = addRow(dom, sidebar, 'session', 's-test', { selected: true })

  const storage = fakeStorage({
    [`${WORKSPACE_TREE_STORAGE_PREFIX}v5`]: JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }),
  })
  dom.document.documentElement.setAttribute(WORKSPACE_TREE_ATTR, 'on')

  const controller = installWorkspaceGuides({ document: dom.document, window: dom.window, storage })
  controller.update(sampleSources('s-test'))

  assert.deepEqual(readGuides(rPersonal), [])
  assert.equal(readGuides(rTest2).length, 1)
  assert.equal(readGuides(rTest2)[0].state, 'active-split')
  assert.equal(readGuides(rTest2)[0].start, true)
  assert.equal(readGuides(rTest).length, 2)
  assert.equal(readGuides(rTest)[1].state, 'active')
  assert.equal(readGuides(rTest)[1].start, true)
  assert.equal(readGuides(rTest)[1].end, true)

  // Clear all guides explicitly and restore via refresh().
  clearAllWorkspaceGuides(dom.document)
  assert.equal(readGuides(rTest).length, 0)
  controller.refresh()
  assert.equal(readGuides(rTest).length, 2)

  // Disposing removes all injected guides and stops reacting to further updates.
  controller.dispose()
  assert.equal(readGuides(rTest2).length, 0)
  assert.equal(readGuides(rTest).length, 0)
  assert.equal(rTest.getAttribute(WORKSPACE_HAS_GUIDES_ATTR), null)
  assert.equal(rTest.getAttribute(WORKSPACE_GUIDE_DEPTH_ATTR), null)
  controller.update(sampleSources('s-test'))
  assert.equal(readGuides(rTest).length, 0)
})
