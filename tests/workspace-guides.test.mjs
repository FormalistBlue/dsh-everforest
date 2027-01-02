import assert from 'node:assert/strict'
import { test } from 'node:test'

import { VARIANT_NAMES } from '../src/palette.js'
import {
  DEFAULT_GUIDE_BASE_X,
  DEFAULT_GUIDE_STEP_X,
  WORKSPACE_GUIDES_ATTR,
  WORKSPACE_GUIDE_ATTR,
  WORKSPACE_GUIDE_END_ATTR,
  WORKSPACE_GUIDE_IMMEDIATE_ATTR,
  WORKSPACE_GUIDE_START_ATTR,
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
  if (extra.rowRect) row.rect = extra.rowRect
  if (kind === 'workspace') {
    const folder = dom.document.createElement('span')
    folder.className = 'abc_folder_1'
    if (extra.folderRect) folder.rect = extra.folderRect
    if (extra.svgRect) {
      const svg = dom.document.createElement('svg')
      svg.rect = extra.svgRect
      folder.appendChild(svg)
    }
    row.appendChild(folder)
  }
  sidebar.appendChild(row)
  return row
}

function readGuides (row) {
  const containers = row.children.filter((c) => c.getAttribute(WORKSPACE_GUIDES_ATTR) !== null)
  if (containers.length === 0) return []
  assert.equal(containers.length, 1, 'at most one guide container per row')
  return containers[0].children.map((bar) => ({
    state: bar.getAttribute(WORKSPACE_GUIDE_ATTR),
    start: bar.getAttribute(WORKSPACE_GUIDE_START_ATTR) === 'true',
    end: bar.getAttribute(WORKSPACE_GUIDE_END_ATTR) === 'true',
    immediate: bar.getAttribute(WORKSPACE_GUIDE_IMMEDIATE_ATTR) === 'true',
    left: bar.style.left,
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

test('workspaceGuideStyles scopes guides to tree mode, keeps 1px width without thickening, and handles status dots cleanly', () => {
  const css = workspaceGuideStyles()
  assert.equal(WORKSPACE_GUIDE_WIDTH_PX, 1)
  assert.ok(css.includes(`html[${WORKSPACE_TREE_ATTR}="on"]`), 'must be scoped to tree mode')
  assert.ok(css.includes('width: 1px;'), 'guides must be 1px wide')
  assert.ok(!css.includes('width: 1.5px;') && !css.includes('width: 2px;'), 'active guides must highlight by colour only, never thicken')
  assert.ok(css.includes(`[${WORKSPACE_GUIDE_ATTR}="active"]`), 'must style active-path guides')
  assert.ok(css.includes(`[${WORKSPACE_GUIDE_ATTR}="active-split"]`), 'must split active-to-neutral rails cleanly')
  assert.ok(css.includes(`[${WORKSPACE_GUIDE_START_ATTR}="true"]`), 'must trim start cap for top breathing room')
  assert.ok(css.includes('[aria-selected="true"]'), 'must adapt guides over selected session pills')
  assert.ok(css.includes(`[${WORKSPACE_GUIDE_IMMEDIATE_ATTR}="true"]`), 'must clear status dots / spinners on immediate session rails')
  assert.ok(css.includes('calc(50% - 8px)'), 'status clearance must leave breathing room around mid-list dots/spinners')
  assert.ok(css.includes('background-image: none;'), 'trailing status-dot session omits the orphan stub above the dot')
})

test('computeTreeGuides maps both nested workspaces and sessions and highlights active path without trailing leak', () => {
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

  // test2 (under personal): personal's rail starts here in active green on the way to test1.
  assert.deepEqual(guides[1], [
    { workspaceId: 'personal', x: DEFAULT_GUIDE_BASE_X, state: 'active', start: true, end: false, immediate: false },
  ])

  // s-test (session under test2): personal rail active, test2 rail neutral + start + end + immediate.
  assert.deepEqual(guides[2], [
    { workspaceId: 'personal', x: DEFAULT_GUIDE_BASE_X, state: 'active', start: false, end: false, immediate: false },
    { workspaceId: 'test2', x: DEFAULT_GUIDE_BASE_X + DEFAULT_GUIDE_STEP_X, state: 'neutral', start: true, end: true, immediate: true },
  ])

  // test1 (under personal): personal rail reaches test1 and splits into neutral below (notes follows).
  assert.deepEqual(guides[3], [
    { workspaceId: 'personal', x: DEFAULT_GUIDE_BASE_X, state: 'active-split', start: false, end: false, immediate: false },
  ])

  // intest1 (under personal -> test1): personal rail neutral, test1 rail starts and splits (s-direct follows).
  assert.deepEqual(guides[4], [
    { workspaceId: 'personal', x: DEFAULT_GUIDE_BASE_X, state: 'neutral', start: false, end: false, immediate: false },
    { workspaceId: 'test1', x: DEFAULT_GUIDE_BASE_X + DEFAULT_GUIDE_STEP_X, state: 'active-split', start: true, end: false, immediate: false },
  ])

  // s-ask (active session under intest1): personal & test1 neutral, intest1 rail starts and splits (s-scroll follows).
  assert.deepEqual(guides[5], [
    { workspaceId: 'personal', x: DEFAULT_GUIDE_BASE_X, state: 'neutral', start: false, end: false, immediate: false },
    { workspaceId: 'test1', x: DEFAULT_GUIDE_BASE_X + DEFAULT_GUIDE_STEP_X, state: 'neutral', start: false, end: false, immediate: false },
    { workspaceId: 'intest1', x: DEFAULT_GUIDE_BASE_X + 2 * DEFAULT_GUIDE_STEP_X, state: 'active-split', start: true, end: false, immediate: true },
  ])

  // s-scroll (last session under intest1): intest1 rail neutral + end + immediate.
  assert.deepEqual(guides[6], [
    { workspaceId: 'personal', x: DEFAULT_GUIDE_BASE_X, state: 'neutral', start: false, end: false, immediate: false },
    { workspaceId: 'test1', x: DEFAULT_GUIDE_BASE_X + DEFAULT_GUIDE_STEP_X, state: 'neutral', start: false, end: false, immediate: false },
    { workspaceId: 'intest1', x: DEFAULT_GUIDE_BASE_X + 2 * DEFAULT_GUIDE_STEP_X, state: 'neutral', start: false, end: true, immediate: true },
  ])

  // s-direct (last child under test1): test1 rail ends cleanly + immediate.
  assert.deepEqual(guides[7], [
    { workspaceId: 'personal', x: DEFAULT_GUIDE_BASE_X, state: 'neutral', start: false, end: false, immediate: false },
    { workspaceId: 'test1', x: DEFAULT_GUIDE_BASE_X + DEFAULT_GUIDE_STEP_X, state: 'neutral', start: false, end: true, immediate: true },
  ])

  // notes (last child under personal): personal rail ends cleanly in neutral.
  assert.deepEqual(guides[8], [
    { workspaceId: 'personal', x: DEFAULT_GUIDE_BASE_X, state: 'neutral', start: false, end: true, immediate: false },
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
  // test1 has intest1 below it under personal, so personal rail splits on test1 and continues neutral to intest1.
  assert.equal(guides[1][0].state, 'active-split')
  assert.equal(guides[2][0].state, 'neutral')
  assert.equal(guides[2][0].end, true)
  // test1's rail terminates in active green on intest1 (the deepest visible current folder).
  assert.equal(guides[2][1].state, 'active')
  assert.equal(guides[2][1].end, true)
})

test('syncWorkspaceGuides aligns to the inner folder SVG centre rather than a wider 24px slot wrapper', () => {
  const dom = createFakeDom()
  const sidebar = dom.document.createElement('aside')
  sidebar.setAttribute('data-slot', 'sidebar')
  dom.document.body.appendChild(sidebar)

  // Real DSH layout: 24px slot wrapper carrying a 16px <svg> aligned on the left.
  // Measuring the wrapper centre would shift the rail +4px right into child icons (17px);
  // measuring the inner <svg> gives the true folder centre (13px).
  const rPersonal = addRow(dom, sidebar, 'workspace', 'personal', {
    rowRect: { left: 10, top: 0, right: 270, bottom: 34, width: 260, height: 34 },
    folderRect: { left: 15, top: 9, right: 39, bottom: 25, width: 24, height: 16 },
    svgRect: { left: 15, top: 9, right: 31, bottom: 25, width: 16, height: 16 }, // centre = 23 -> local 13
  })
  // Slot without inner <svg> clamps icon half-width to 16px (left 27 + 8 = 35 -> local 25).
  const rTest1 = addRow(dom, sidebar, 'workspace', 'test1', {
    rowRect: { left: 10, top: 34, right: 270, bottom: 68, width: 260, height: 34 },
    folderRect: { left: 27, top: 43, right: 51, bottom: 59, width: 24, height: 16 },
  })
  // Nested child row shifted right by margin/container (left: 16 instead of 10):
  // local coordinates stay relative to this row's own left edge (23 - 16 = 7, 35 - 16 = 19).
  const rDirect = addRow(dom, sidebar, 'session', 's-direct', {
    selected: true,
    rowRect: { left: 16, top: 68, right: 270, bottom: 102, width: 254, height: 34 },
  })

  const sources = sampleSources('s-direct')
  syncWorkspaceGuides(dom.document, sources, 'tree')

  assert.deepEqual(readGuides(rPersonal), [])
  assert.deepEqual(readGuides(rTest1), [
    { state: 'active-split', start: true, end: false, immediate: false, left: '13px' },
  ])
  assert.deepEqual(readGuides(rDirect), [
    { state: 'neutral', start: false, end: true, immediate: false, left: '7px' },
    { state: 'active', start: true, end: true, immediate: true, left: '19px' },
  ])

  // Second identical sync must keep the exact same container node (idempotent).
  const containerBefore = rDirect.children.find((c) => c.getAttribute(WORKSPACE_GUIDES_ATTR) !== null)
  syncWorkspaceGuides(dom.document, sources, 'tree')
  const containerAfter = rDirect.children.find((c) => c.getAttribute(WORKSPACE_GUIDES_ATTR) !== null)
  assert.equal(containerAfter, containerBefore, 'unchanged guides must not rebuild DOM nodes')

  // Switching out of tree mode (flat / null) clears every guide and marker.
  syncWorkspaceGuides(dom.document, sources, 'flat')
  assert.deepEqual(readGuides(rTest1), [])
  assert.deepEqual(readGuides(rDirect), [])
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
  assert.equal(readGuides(rTest)[1].immediate, true)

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
  controller.update(sampleSources('s-test'))
  assert.equal(readGuides(rTest).length, 0)
})
