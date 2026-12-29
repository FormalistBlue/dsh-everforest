import assert from 'node:assert/strict'
import { test } from 'node:test'

import { colorModeRoles } from '../src/color-mode.js'
import { contrastRatio, labLightness } from '../src/color.js'
import { DEFAULT_STATE, VARIANT_NAMES } from '../src/palette.js'
import {
  RUNNING_SESSION_ROW,
  RUNNING_TITLE_DARK_BAND_CONTRAST,
  RUNNING_TITLE_DARK_RESTING_CONTRAST,
  RUNNING_TITLE_LIGHT_BAND_CONTRAST,
  RUNNING_TITLE_LIGHT_RESTING_CONTRAST,
  runningTitleRoles,
} from '../src/running-title.js'
import { tokensFor } from '../src/tokens.js'
import {
  WORKSPACE_COUNT_ATTR,
  WORKSPACE_STATUS_ATTR,
  WORKSPACE_STATUS_SPIN,
  WORKSPACE_TREE_ATTR,
  WORKSPACE_TREE_GROUP_BY,
  WORKSPACE_TREE_SCOPE,
  WORKSPACE_TREE_STORAGE_PREFIX,
  aggregateWorkspaceStatuses,
  installWorkspaceTreeStatus,
  isWorkspaceTreeMode,
  markWorkspaceStatusRows,
  owningParentPath,
  parentWorkspaceMap,
  readWorkspaceGroupBy,
  sessionPrimaryState,
  workspaceTreeRoles,
  workspaceTreeStyles,
} from '../src/workspace-tree.js'

/** Minimal localStorage double. */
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

function summary (extra = {}) {
  return { origin: 'main', blank: false, ...extra }
}

function fixture () {
  const workspaces = [
    { workspaceId: 'root', path: 'C:\\work\\repo', sessionIds: ['s-root-idle', 's-root-done', 's-root-archived'] },
    { workspaceId: 'api', path: 'C:\\work\\repo\\api', sessionIds: ['s-a-warn', 's-a-run', 's-a-dup', 's-a-dup'] },
    { workspaceId: 'web', path: 'C:\\work\\repo\\web', sessionIds: ['s-b-sub', 's-b-blank', 's-b-arch'] },
    { workspaceId: 'v2', path: 'C:\\work\\repo\\api\\v2', sessionIds: ['s-g-done', 's-g-run'] },
    { workspaceId: 'other', path: 'D:\\other', sessionIds: ['s-o-run'] },
  ]
  const byId = {
    's-root-idle': summary(),
    's-root-done': summary(),
    's-root-archived': summary(),
    's-a-warn': summary(),
    's-a-run': summary(),
    's-a-dup': summary(),
    's-b-sub': summary({ origin: 'subagent' }),
    's-b-blank': summary({ blank: true }),
    's-b-arch': summary(),
    's-g-done': summary(),
    's-g-run': summary(),
    's-o-run': summary(),
    's-stray-run': summary(),
    's-stray-arch': summary(),
  }
  const statuses = new Map([
    ['s-root-idle', {}],
    ['s-root-done', { completionUnread: true }],
    ['s-root-archived', { completionUnread: true }],
    ['s-a-warn', { pendingInteraction: { kind: 'approval' }, running: true, completionUnread: true }],
    ['s-a-run', { running: true }],
    ['s-a-dup', { running: true }],
    ['s-b-sub', { running: true }],
    ['s-b-blank', { running: true }],
    ['s-b-arch', { running: true }],
    ['s-g-done', { completionUnread: true, completionFailed: true }],
    ['s-g-run', { running: true }],
    ['s-o-run', { running: true }],
    ['s-stray-run', { running: true }],
    ['s-stray-arch', { completionUnread: true }],
  ])
  return {
    workspaces,
    sessions: {
      ids: [
        's-root-idle', 's-root-done', 's-root-archived',
        's-a-warn', 's-a-run', 's-a-dup',
        's-b-sub', 's-b-blank', 's-b-arch',
        's-g-done', 's-g-run', 's-o-run',
        's-stray-run', 's-stray-arch',
      ],
      byId,
    },
    statuses,
    archivedSessionIds: ['s-root-archived', 's-b-arch', 's-stray-arch'],
  }
}

test('readWorkspaceGroupBy reads the newest valid persisted view store', () => {
  const key5 = `${WORKSPACE_TREE_STORAGE_PREFIX}v5`
  const key4 = `${WORKSPACE_TREE_STORAGE_PREFIX}v4`
  const storage = fakeStorage({ [key5]: JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }) })
  assert.equal(readWorkspaceGroupBy(storage), WORKSPACE_TREE_GROUP_BY)
  assert.equal(isWorkspaceTreeMode(storage), true)

  storage.setItem(key4, JSON.stringify({ groupBy: 'workspace' }))
  assert.equal(readWorkspaceGroupBy(storage), WORKSPACE_TREE_GROUP_BY, 'v5 must win over v4')

  storage.setItem(key5, '{broken')
  assert.equal(readWorkspaceGroupBy(storage), 'workspace', 'a malformed newest record falls back to the older valid one')

  storage.setItem(key4, JSON.stringify({ groupBy: 'flat' }))
  assert.equal(isWorkspaceTreeMode(storage), false)
  assert.equal(readWorkspaceGroupBy(fakeStorage({ unrelated: '{"groupBy":"workspace-tree"}' })), null)
  assert.equal(readWorkspaceGroupBy(null), null)
  assert.equal(readWorkspaceGroupBy({}), null)
})

test('owningParentPath mirrors DSH canonical-path containment', () => {
  const parents = ['C:\\work\\repo', 'C:\\work\\repo\\api', '/srv/app', '/srv/application']
  assert.equal(owningParentPath('C:\\work\\repo\\api\\v2', parents), 'C:\\work\\repo\\api')
  assert.equal(owningParentPath('C:\\work\\repo\\web\\', parents), 'C:\\work\\repo')
  assert.equal(owningParentPath('C:\\work\\repo', parents), undefined, 'a root is not its own child')
  assert.equal(owningParentPath('C:\\work\\repo2\\x', parents), undefined, 'prefix must end at a separator')
  assert.equal(owningParentPath('C:\\Work\\Repo\\api\\x', parents), undefined, 'comparison is case-sensitive')
  assert.equal(owningParentPath('/srv/app/web', parents), '/srv/app')
  assert.equal(owningParentPath('/srv/apple/web', parents), undefined)
  assert.equal(owningParentPath(undefined, parents), undefined)
  assert.equal(owningParentPath('', parents), undefined)
})

test('parentWorkspaceMap picks the nearest registered ancestor', () => {
  const parents = parentWorkspaceMap([
    { workspaceId: 'root', path: 'C:\\work\\repo' },
    { workspaceId: 'api', path: 'C:\\work\\repo\\api' },
    { workspaceId: 'v2', path: 'C:\\work\\repo\\api\\v2' },
    { workspaceId: 'web', path: 'C:\\work\\repo\\web' },
    { workspaceId: 'other', path: 'D:\\other' },
  ])
  assert.equal(parents.get('root'), undefined)
  assert.equal(parents.get('api'), 'root')
  assert.equal(parents.get('v2'), 'api')
  assert.equal(parents.get('web'), 'root')
  assert.equal(parents.get('other'), undefined)
})

test('sessionPrimaryState follows pending > running > unread precedence', () => {
  assert.equal(sessionPrimaryState({ pendingInteraction: { kind: 'question' }, running: true, completionUnread: true }), 'warning')
  assert.equal(sessionPrimaryState({ running: true, completionUnread: true }), 'ongoing')
  assert.equal(sessionPrimaryState({ running: false, completionUnread: true, completionFailed: true }), 'done')
  assert.equal(sessionPrimaryState({ running: false, completionUnread: true }), 'done')
  assert.equal(sessionPrimaryState({}), null)
  assert.equal(sessionPrimaryState(null), null)
})

test('aggregateWorkspaceStatuses follows Workspace Tree nesting and visible Sessions', () => {
  const aggregates = aggregateWorkspaceStatuses(fixture())
  assert.deepEqual(aggregates.get('root'), { warning: 1, ongoing: 3, done: 2, total: 6, primary: 'warning' })
  assert.deepEqual(aggregates.get('api'), { warning: 1, ongoing: 3, done: 1, total: 5, primary: 'warning' })
  assert.deepEqual(aggregates.get('v2'), { warning: 0, ongoing: 1, done: 1, total: 2, primary: 'ongoing' })
  assert.deepEqual(aggregates.get('web'), { warning: 0, ongoing: 0, done: 0, total: 0, primary: null }, 'archived / subagent / blank Sessions are not listed')
  assert.deepEqual(aggregates.get('other'), { warning: 0, ongoing: 1, done: 0, total: 1, primary: 'ongoing' })
  assert.deepEqual(aggregates.get(''), { warning: 0, ongoing: 1, done: 0, total: 1, primary: 'ongoing' }, 'ungrouped bucket')
})

test('aggregateWorkspaceStatuses does not double-count duplicate members and tolerates empty input', () => {
  const input = fixture()
  input.workspaces = [{ workspaceId: 'only', path: 'C:\\only', sessionIds: ['s-a-run', 's-a-run', 's-a-run'] }]
  const aggregates = aggregateWorkspaceStatuses(input)
  assert.equal(aggregates.get('only').ongoing, 1)
  assert.equal(aggregates.get('only').total, 1)
  assert.equal(aggregateWorkspaceStatuses().size, 1, 'empty input still exposes the empty ungrouped bucket')
  assert.equal(aggregateWorkspaceStatuses({ workspaces: null, sessions: null, statuses: null }).get('').total, 0)
})

test('workspaceTreeRoles reuse the colour-mode row fills and keep their inks legible', () => {
  const roles = workspaceTreeRoles()
  const base = colorModeRoles()
  assert.deepEqual(Object.keys(roles).sort(), [...VARIANT_NAMES].sort())
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const overlay = tokensFor({ ...DEFAULT_STATE, [scheme]: strength })
    const label = overlay['--dsw-alias-label-primary'][scheme]
    const inverted = overlay['--dsw-alias-label-primary-inverted'][scheme]
    const row = roles[variant]
    assert.equal(row.warning.fill, base[variant].rowWarn)
    assert.equal(row.warning.fillHover, base[variant].rowWarnHover)
    assert.equal(row.ongoing.fill, base[variant].rowOngoing)
    assert.equal(row.ongoing.fillHover, base[variant].rowOngoingHover)
    assert.equal(row.done.fill, base[variant].rowDone)
    assert.equal(row.done.fillHover, base[variant].rowDoneHover)
    assert.equal(row.warning.ink, scheme === 'dark' ? inverted : label)
    assert.equal(row.ongoing.ink, label)
    assert.equal(row.done.ink, label)
    const floors = {
      warning: variant === 'light-soft' ? 4.1 : 4.5,
      ongoing: variant === 'light-soft' ? 4.1 : 4.5,
      done: variant === 'light-soft' ? 4.2 : 4.5,
    }
    for (const state of ['warning', 'ongoing', 'done']) {
      for (const surface of [row[state].fill, row[state].fillHover]) {
        assert.ok(
          contrastRatio(row[state].ink, surface) >= floors[state],
          `${variant}.${state}: ink on ${surface} = ${contrastRatio(row[state].ink, surface).toFixed(2)} < ${floors[state]}`
        )
      }
    }
    assert.ok(contrastRatio(row.warning.dot, row.warning.fill) >= 3, `${variant}: warning dot on the folded fill`)
    assert.ok(contrastRatio(row.warning.dot, row.warning.fillHover) >= 3, `${variant}: warning dot on the hovered folded fill`)
    assert.ok(contrastRatio(row.done.dot, row.done.fill) >= 3, `${variant}: done dot on the folded fill`)
    assert.ok(contrastRatio(row.done.dot, row.done.fillHover) >= 3, `${variant}: done dot on the hovered folded fill`)
  }
})

test('running title / spinner stay on their floors over the new ongoing row fill', () => {
  const roles = workspaceTreeRoles()
  const base = colorModeRoles()
  const titles = runningTitleRoles()
  for (const variant of VARIANT_NAMES) {
    const [scheme] = variant.split('-')
    const row = roles[variant]
    const surfaces = [base[variant].rowOngoing, base[variant].rowOngoingHover]
    const restingFloor = scheme === 'light' ? RUNNING_TITLE_LIGHT_RESTING_CONTRAST : RUNNING_TITLE_DARK_RESTING_CONTRAST
    const bandFloor = scheme === 'light' ? RUNNING_TITLE_LIGHT_BAND_CONTRAST : RUNNING_TITLE_DARK_BAND_CONTRAST
    for (const surface of surfaces) {
      assert.ok(
        contrastRatio(row.runningRest, surface) >= restingFloor,
        `${variant}: resting title on ${surface} = ${contrastRatio(row.runningRest, surface).toFixed(2)} < ${restingFloor}`
      )
      assert.ok(
        contrastRatio(row.runningBand, surface) >= bandFloor,
        `${variant}: band on ${surface} = ${contrastRatio(row.runningBand, surface).toFixed(2)} < ${bandFloor}`
      )
      assert.ok(
        contrastRatio(row.runningBand, surface) >= contrastRatio(row.runningRest, surface),
        `${variant}: the band must not be weaker than the resting title`
      )
      // The collapsed row's spinner reuses `ongoing.dot` (the resting title ink),
      // so it inherits the same floor.
      assert.ok(
        contrastRatio(row.ongoing.dot, surface) >= restingFloor,
        `${variant}: spinner on ${surface}`
      )
    }
    if (scheme === 'light') {
      assert.ok(labLightness(row.runningBand) < labLightness(row.runningRest), `${variant}: light band must deepen`)
    } else {
      assert.ok(labLightness(row.runningBand) > labLightness(row.runningRest), `${variant}: dark band must lift`)
    }
    // Light·hard / medium keep the palette green; the other variants move to
    // stay on their floors over the tinted surface.
    if (variant === 'light-hard' || variant === 'light-medium') {
      assert.equal(row.runningRest, titles[variant].rest, `${variant}: the palette green already passes on the fill`)
      assert.equal(row.runningBand, titles[variant].band, `${variant}: the default band already passes on the fill`)
    }
  }
})

test('workspaceTreeStyles is tree-scoped, collapse-only and self-contained', () => {
  const css = workspaceTreeStyles()
  const collapsed = `${WORKSPACE_TREE_SCOPE} [role="treeitem"][data-row-key^="workspace:"][aria-expanded="false"][${WORKSPACE_STATUS_ATTR}]`
  assert.ok(css.includes(`html[${WORKSPACE_TREE_ATTR}="on"]`))
  assert.ok(css.includes(collapsed))
  assert.ok(css.includes(`${collapsed}:hover`))
  assert.ok(css.includes(`attr(${WORKSPACE_COUNT_ATTR})`))
  assert.ok(css.includes('order: 1'))
  assert.ok(css.includes('order: 2'))
  assert.ok(css.includes(`@keyframes ${WORKSPACE_STATUS_SPIN}`))
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'))
  assert.ok(css.includes(RUNNING_SESSION_ROW))
  assert.ok(css.includes('--everforest-running-title-rest'))
  assert.ok(css.includes('--everforest-running-title-band'))
  assert.ok(!css.includes('!important'))
  assert.ok(!css.includes('wnFoaW'), 'no hashed CSS-module prefix')
  // The base rule and its hover fill both live on the collapsed selector; the
  // expanded row gets nothing from this sheet.
  assert.ok(css.includes(`${collapsed} {\n  background-color: var(--everforest-wt-fill);`))
  assert.ok(css.includes(`${collapsed}:hover {\n  background-color: var(--everforest-wt-fill-hover);`))
  // The running row surface is gated by the tree attribute too.
  assert.ok(css.includes(`${WORKSPACE_TREE_SCOPE} ${RUNNING_SESSION_ROW} {\n  background-color: var(--everforest-wt-ongoing-fill);`))
  // Every variant block carries the 12 folded-row variables plus the two title
  // overrides; they are emitted as six bodies with the shared tree scope.
  assert.equal((css.match(/--everforest-wt-warning-fill:/g) ?? []).length, 6)
  assert.equal((css.match(/--everforest-wt-ongoing-fill:/g) ?? []).length, 6)
  assert.equal((css.match(/--everforest-running-title-rest:/g) ?? []).length, 6)
})

test('markWorkspaceStatusRows writes only on tree mode and clears stale markers', () => {
  const rows = ['root', 'web', ''].map((key) => {
    const attributes = new Map([['data-row-key', `workspace:${key}`]])
    return {
      getAttribute: (name) => attributes.get(name) ?? null,
      setAttribute: (name, value) => { attributes.set(name, String(value)) },
      removeAttribute: (name) => { attributes.delete(name) },
      attributes,
    }
  })
  const doc = { querySelectorAll: () => rows }
  const aggregates = aggregateWorkspaceStatuses(fixture())
  markWorkspaceStatusRows(doc, aggregates, true)
  assert.equal(rows[0].getAttribute(WORKSPACE_STATUS_ATTR), 'warning')
  assert.equal(rows[0].getAttribute(WORKSPACE_COUNT_ATTR), '6')
  assert.equal(rows[1].getAttribute(WORKSPACE_STATUS_ATTR), null, 'an idle subtree stays unmarked')
  assert.equal(rows[2].getAttribute(WORKSPACE_STATUS_ATTR), 'ongoing', 'ungrouped bucket')
  assert.equal(rows[2].getAttribute(WORKSPACE_COUNT_ATTR), '1')
  markWorkspaceStatusRows(doc, aggregates, false)
  for (const row of rows) {
    assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), null)
    assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), null)
  }
  markWorkspaceStatusRows(doc, new Map([['root', { warning: 0, ongoing: 0, done: 0, total: 0, primary: null }]]), true)
  assert.equal(rows[0].getAttribute(WORKSPACE_STATUS_ATTR), null)
})

test('installWorkspaceTreeStatus follows the mode, updates rows and disposes cleanly', () => {
  const key = `${WORKSPACE_TREE_STORAGE_PREFIX}v5`
  const storage = fakeStorage({ [key]: JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }) })
  const htmlAttributes = new Map()
  const rowAttributes = new Map([['data-row-key', 'workspace:root']])
  const row = {
    getAttribute: (name) => rowAttributes.get(name) ?? null,
    setAttribute: (name, value) => { rowAttributes.set(name, String(value)) },
    removeAttribute: (name) => { rowAttributes.delete(name) },
  }
  const doc = {
    documentElement: {
      getAttribute: (name) => htmlAttributes.get(name) ?? null,
      setAttribute: (name, value) => { htmlAttributes.set(name, String(value)) },
      removeAttribute: (name) => { htmlAttributes.delete(name) },
    },
    querySelectorAll: () => [row],
  }
  const intervals = []
  const cleared = []
  const listeners = new Map()
  const windowStub = {
    setInterval: (callback, ms) => { intervals.push({ callback, ms }); return intervals.length },
    clearInterval: (id) => { cleared.push(id) },
    addEventListener: (type, listener) => { listeners.set(type, listener) },
    removeEventListener: (type) => { listeners.delete(type) },
  }
  const controller = installWorkspaceTreeStatus({ document: doc, window: windowStub, storage })
  assert.equal(intervals.length, 1, 'the persisted mode is polled in the same window')
  assert.equal(intervalMs(intervals[0]), 500)
  assert.equal(htmlAttributes.get(WORKSPACE_TREE_ATTR), 'on')
  assert.equal(listeners.size, 1)

  controller.update(fixture())
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), 'warning')
  assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), '6')

  storage.setItem(key, JSON.stringify({ groupBy: 'workspace' }))
  controller.refresh()
  assert.equal(htmlAttributes.get(WORKSPACE_TREE_ATTR), undefined, 'WorkSpace grouping turns the feature off')
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), null)
  assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), null)

  storage.setItem(key, JSON.stringify({ groupBy: 'flat' }))
  controller.refresh()
  assert.equal(htmlAttributes.get(WORKSPACE_TREE_ATTR), undefined)

  storage.setItem(key, JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }))
  controller.refresh()
  assert.equal(htmlAttributes.get(WORKSPACE_TREE_ATTR), 'on')
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), 'warning', 'returning to tree mode re-applies the cached aggregate')

  controller.dispose()
  assert.equal(htmlAttributes.get(WORKSPACE_TREE_ATTR), undefined)
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), null)
  assert.equal(cleared.length, 1)
  assert.equal(listeners.size, 0)
})

function intervalMs (entry) {
  return entry.ms
}
