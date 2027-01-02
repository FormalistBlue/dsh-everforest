import assert from 'node:assert/strict'
import { test } from 'node:test'

import { colorModeRoles } from '../src/color-mode.js'
import { contrastRatio, labLightness } from '../src/color.js'
import { DEFAULT_STATE, VARIANT_NAMES, resolvePalette } from '../src/palette.js'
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
  WORKSPACE_BREAKDOWN_ATTR,
  WORKSPACE_CHIP_ATTR,
  WORKSPACE_COUNT_ATTR,
  WORKSPACE_FLAT_ATTR,
  WORKSPACE_FLAT_SCOPE,
  WORKSPACE_METRICS_ATTR,
  WORKSPACE_NO_TRAY_ATTR,
  WORKSPACE_PREVIEW_ATTR,
  WORKSPACE_STATUS_ATTR,
  WORKSPACE_STATUS_SPIN,
  WORKSPACE_TREE_ATTR,
  WORKSPACE_TREE_GROUP_BY,
  WORKSPACE_TREE_ROW,
  WORKSPACE_TREE_SCOPE,
  WORKSPACE_TREE_STORAGE_PREFIX,
  WORKSPACE_TRAY_ATTR,
  WORKSPACE_CURRENT_WARNING_CONTRAST,
  WORKSPACE_ISLAND_WARNING_LIGHT_CONTRAST,
  aggregateWorkspaceStatuses,
  currentWorkspacePath,
  installWorkspaceTreeStatus,
  isWorkspaceFlatMode,
  isWorkspaceTreeMode,
  markWorkspaceStatusRows,
  markWorkspaceCurrentRows,
  owningParentPath,
  parentWorkspaceMap,
  readWorkspaceGroupBy,
  sessionPrimaryState,
  workspaceStatusMode,
  workspaceStatusSummary,
  workspaceTreeRoles,
  workspaceTreeStyles,
} from '../src/workspace-tree.js'
import { WORKSPACE_CURRENT_ATTR } from '../src/workspace-labels.js'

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
    { workspaceId: 'v2', path: 'C:\\work\\repo\\api\\v2', sessionIds: ['s-g-error', 's-g-run'] },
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
    's-g-error': summary(),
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
    ['s-g-error', { completionUnread: true, completionFailed: true }],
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
        's-g-error', 's-g-run', 's-o-run',
        's-stray-run', 's-stray-arch',
      ],
      byId,
    },
    statuses,
    archivedSessionIds: ['s-root-archived', 's-b-arch', 's-stray-arch'],
  }
}

/** A minimal DOM element double for the injected metrics cluster. */
function fakeElement (tag = 'span') {
  const attributes = new Map()
  const node = {
    tagName: tag.toUpperCase(),
    attributes,
    children: [],
    parentNode: null,
    textContent: '',
    getAttribute: (name) => attributes.get(name) ?? null,
    setAttribute: (name, value) => { attributes.set(name, String(value)) },
    removeAttribute: (name) => { attributes.delete(name) },
    appendChild: (child) => {
      if (child.parentNode !== null) child.parentNode.removeChild(child)
      child.parentNode = node
      node.children.push(child)
      return child
    },
    removeChild: (child) => {
      const index = node.children.indexOf(child)
      if (index < 0) throw new Error('not a child of this node')
      node.children.splice(index, 1)
      child.parentNode = null
      return child
    },
  }
  return node
}

/** One Workspace row with a real child list and a fake document factory. */
function fakeWorkspaceRow (key) {
  const row = fakeElement('div')
  row.setAttribute('role', 'treeitem')
  row.setAttribute('data-row-key', `workspace:${key}`)
  return row
}

function fakeDocument (rows, lang = 'zh-CN') {
  return {
    documentElement: { lang },
    querySelectorAll: () => rows,
    createElement: (tag) => fakeElement(tag),
  }
}

test('readWorkspaceGroupBy reads the newest valid persisted view store', () => {
  const key5 = `${WORKSPACE_TREE_STORAGE_PREFIX}v5`
  const key4 = `${WORKSPACE_TREE_STORAGE_PREFIX}v4`
  const storage = fakeStorage({ [key5]: JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }) })
  assert.equal(readWorkspaceGroupBy(storage), WORKSPACE_TREE_GROUP_BY)
  assert.equal(isWorkspaceTreeMode(storage), true)
  assert.equal(isWorkspaceFlatMode(storage), false)
  assert.equal(workspaceStatusMode(storage), 'tree')

  storage.setItem(key4, JSON.stringify({ groupBy: 'workspace' }))
  assert.equal(readWorkspaceGroupBy(storage), WORKSPACE_TREE_GROUP_BY, 'v5 must win over v4')

  storage.setItem(key5, '{broken')
  assert.equal(readWorkspaceGroupBy(storage), 'workspace', 'a malformed newest record falls back to the older valid one')
  assert.equal(workspaceStatusMode(storage), 'flat', 'the flat Workspace grouping is the second count mode')
  assert.equal(isWorkspaceFlatMode(storage), true)
  assert.equal(isWorkspaceTreeMode(storage), false)

  storage.setItem(key4, JSON.stringify({ groupBy: 'flat' }))
  assert.equal(isWorkspaceTreeMode(storage), false)
  assert.equal(workspaceStatusMode(storage), null, "DSH's single list has no Workspace rows and stays untouched")
  assert.equal(isWorkspaceFlatMode(storage), false)
  assert.equal(readWorkspaceGroupBy(fakeStorage({ unrelated: '{"groupBy":"workspace-tree"}' })), null)
  assert.equal(readWorkspaceGroupBy(null), null)
  assert.equal(readWorkspaceGroupBy({}), null)
  assert.equal(workspaceStatusMode(null), null)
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
  assert.equal(sessionPrimaryState({ running: true, completionUnread: true, completionFailed: true }), 'ongoing')
  assert.equal(sessionPrimaryState({ running: false, completionUnread: true, completionFailed: true }), 'error')
  assert.equal(sessionPrimaryState({ running: false, completionUnread: true }), 'done')
  assert.equal(sessionPrimaryState({ running: false, completionUnread: false, completionFailed: true }), null, 'a read failure leaves no reminder')
  assert.equal(sessionPrimaryState({}), null)
  assert.equal(sessionPrimaryState(null), null)
})

test('aggregateWorkspaceStatuses follows Workspace Tree nesting and visible Sessions', () => {
  const aggregates = aggregateWorkspaceStatuses(fixture())
  assert.deepEqual(aggregates.get('root'), { warning: 1, ongoing: 3, error: 1, done: 1, total: 6, primary: 'warning' })
  assert.deepEqual(aggregates.get('api'), { warning: 1, ongoing: 3, error: 1, done: 0, total: 5, primary: 'warning' })
  assert.deepEqual(aggregates.get('v2'), { warning: 0, ongoing: 1, error: 1, done: 0, total: 2, primary: 'ongoing' })
  assert.deepEqual(aggregates.get('web'), { warning: 0, ongoing: 0, error: 0, done: 0, total: 0, primary: null }, 'archived / subagent / blank Sessions are not listed')
  assert.deepEqual(aggregates.get('other'), { warning: 0, ongoing: 1, error: 0, done: 0, total: 1, primary: 'ongoing' })
  assert.deepEqual(aggregates.get(''), { warning: 0, ongoing: 1, error: 0, done: 0, total: 1, primary: 'ongoing' }, 'ungrouped bucket')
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

test('aggregateWorkspaceStatuses ranks a failed unread completion above an ordinary unread one', () => {
  const aggregates = aggregateWorkspaceStatuses({
    workspaces: [{ workspaceId: 'only', path: 'C:\\only', sessionIds: ['s-error', 's-done'] }],
    sessions: {
      ids: ['s-error', 's-done'],
      byId: { 's-error': summary(), 's-done': summary() },
    },
    statuses: new Map([
      ['s-error', { completionUnread: true, completionFailed: true }],
      ['s-done', { completionUnread: true }],
    ]),
  })
  assert.deepEqual(aggregates.get('only'), { warning: 0, ongoing: 0, error: 1, done: 1, total: 2, primary: 'error' })
})

test('aggregateWorkspaceStatuses counts only own Sessions in the flat Workspace grouping', () => {
  const flat = aggregateWorkspaceStatuses(fixture(), { nested: false })
  assert.deepEqual(flat.get('root'), { warning: 0, ongoing: 0, error: 0, done: 1, total: 1, primary: 'done' }, 'a parent Workspace does not absorb its children in flat mode')
  assert.deepEqual(flat.get('api'), { warning: 1, ongoing: 2, error: 0, done: 0, total: 3, primary: 'warning' })
  assert.deepEqual(flat.get('v2'), { warning: 0, ongoing: 1, error: 1, done: 0, total: 2, primary: 'ongoing' })
  assert.deepEqual(flat.get('web'), { warning: 0, ongoing: 0, error: 0, done: 0, total: 0, primary: null })
  assert.deepEqual(flat.get('other'), { warning: 0, ongoing: 1, error: 0, done: 0, total: 1, primary: 'ongoing' })
  assert.deepEqual(flat.get(''), { warning: 0, ongoing: 1, error: 0, done: 0, total: 1, primary: 'ongoing' }, 'the ungrouped bucket still collects stray Sessions')
  assert.deepEqual(
    aggregateWorkspaceStatuses(fixture()).get('root'),
    { warning: 1, ongoing: 3, error: 1, done: 1, total: 6, primary: 'warning' },
    'the default stays the nested tree rollup',
  )
  assert.equal(aggregateWorkspaceStatuses({ workspaces: null, sessions: null, statuses: null }, { nested: false }).get('').total, 0)
})

test('deletingSessionIds are hidden from workspace aggregation just like archivedSessionIds', () => {
  const input = {
    ...fixture(),
    deletingSessionIds: ['s-a-warn', 's-g-error', 's-stray-run'],
  }
  const nested = aggregateWorkspaceStatuses(input)
  assert.deepEqual(nested.get('root'), { warning: 0, ongoing: 3, error: 0, done: 1, total: 4, primary: 'ongoing' })
  assert.deepEqual(nested.get('api'), { warning: 0, ongoing: 3, error: 0, done: 0, total: 3, primary: 'ongoing' })
  assert.deepEqual(nested.get('v2'), { warning: 0, ongoing: 1, error: 0, done: 0, total: 1, primary: 'ongoing' })
  assert.deepEqual(nested.get(''), { warning: 0, ongoing: 0, error: 0, done: 0, total: 0, primary: null })
  const flat = aggregateWorkspaceStatuses(input, { nested: false })
  assert.deepEqual(flat.get('api'), { warning: 0, ongoing: 2, error: 0, done: 0, total: 2, primary: 'ongoing' })
})

test('workspaceStatusSummary names only the non-zero states in the UI language', () => {
  assert.equal(workspaceStatusSummary({ warning: 2, ongoing: 1, error: 2, done: 3 }, true), '待确认 2，运行中 1，已失败 2，已完成 3')
  assert.equal(workspaceStatusSummary({ warning: 0, ongoing: 2, done: 0 }, true), '运行中 2')
  assert.equal(workspaceStatusSummary({ warning: 1, ongoing: 0, error: 1, done: 2 }, false), 'Waiting 1, Failed 1, Completed 2')
  assert.equal(workspaceStatusSummary({ warning: 2, ongoing: 1, error: 2, done: 3 }, 'ja'), '確認待ち 2、実行中 1、失敗 2、完了 3')
  assert.equal(workspaceStatusSummary({ warning: 1, ongoing: 2, error: 1, done: 3 }, 'es-ES'), 'En espera 1, En curso 2, Fallido 1, Completado 3')
  assert.equal(workspaceStatusSummary({ warning: 1, ongoing: 2, error: 1, done: 3 }, 'fr'), 'En attente 1, En cours 2, Échec 1, Terminé 3')
  assert.equal(workspaceStatusSummary({ warning: 1, ongoing: 2, error: 1, done: 3 }, 'de'), 'Wartend 1, Läuft 2, Fehler 1, Fertig 3')
  assert.equal(workspaceStatusSummary({ warning: 1, ongoing: 2, error: 1, done: 3 }, 'ru'), 'Ожидает 1, В работе 2, Ошибка 1, Готово 3')
  assert.equal(workspaceStatusSummary({ warning: 1, ongoing: 2, error: 1, done: 3 }, 'pt-BR'), 'Aguardando 1, Em curso 2, Falhou 1, Concluído 3')
  assert.equal(workspaceStatusSummary({ warning: 1, ongoing: 0, error: 0, done: 2 }, 'ko'), 'Waiting 1, Completed 2')
  assert.equal(workspaceStatusSummary({ warning: 0, ongoing: 0, done: 0 }, true), '')
  assert.equal(workspaceStatusSummary(undefined, false), '')
})

test('workspaceTreeRoles reuse the colour-mode row fills and keep their inks legible', () => {
  const roles = workspaceTreeRoles()
  const base = colorModeRoles()
  assert.equal(WORKSPACE_ISLAND_WARNING_LIGHT_CONTRAST, 2.2)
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
    assert.equal(row.error.fill, base[variant].rowError)
    assert.equal(row.error.fillHover, base[variant].rowErrorHover)
    assert.equal(row.done.fill, base[variant].rowDone)
    assert.equal(row.done.fillHover, base[variant].rowDoneHover)
    assert.equal(row.warning.ink, scheme === 'dark' ? inverted : label)
    assert.equal(row.ongoing.ink, label)
    assert.equal(row.error.ink, label)
    assert.equal(row.done.ink, label)
    const floors = {
      warning: variant === 'light-soft' ? 4.1 : 4.5,
      ongoing: variant === 'light-soft' ? 4.1 : 4.5,
      error: variant === 'light-soft' ? 4.1 : 4.5,
      done: variant === 'light-soft' ? 4.2 : 4.5,
    }
    for (const state of ['warning', 'ongoing', 'error', 'done']) {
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
    assert.ok(contrastRatio(row.error.dot, row.error.fill) >= 3, `${variant}: error dot on the folded fill`)
    assert.ok(contrastRatio(row.error.dot, row.error.fillHover) >= 3, `${variant}: error dot on the hovered folded fill`)
    // The count island is a clean canvas tray: label-primary numbers on bg-base,
    // with the three state marks guarded to 3:1 on that same surface.
    const island = row.island
    assert.equal(island.surface, overlay['--dsw-alias-bg-base'][scheme])
    assert.equal(island.ink, label)
    assert.ok(contrastRatio(island.ink, island.surface) >= 4.5, `${variant}: island numbers on the canvas = ${contrastRatio(island.ink, island.surface).toFixed(2)}`)
    assert.match(island.border, /^#[0-9a-f]{6}$/i)
    for (const state of ['warning', 'ongoing', 'error', 'done']) {
      const floor = state === 'warning' && scheme === 'light' ? WORKSPACE_ISLAND_WARNING_LIGHT_CONTRAST : 3
      assert.ok(
        contrastRatio(island[state], island.surface) >= floor,
        `${variant}: island ${state} mark on the canvas = ${contrastRatio(island[state], island.surface).toFixed(2)} < ${floor}`
      )
    }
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

test('workspaceTreeStyles scopes tree paint and flat-Workspace trays and stays self-contained', () => {
  const css = workspaceTreeStyles()
  const collapsed = `${WORKSPACE_TREE_SCOPE} [role="treeitem"][data-row-key^="workspace:"][aria-expanded="false"][${WORKSPACE_STATUS_ATTR}]`
  assert.ok(css.includes(`html[${WORKSPACE_TREE_ATTR}="on"]`))
  assert.ok(css.includes(`html[${WORKSPACE_FLAT_ATTR}="on"]`))
  assert.ok(css.includes(collapsed))
  assert.ok(css.includes(`${collapsed}:hover`))
  assert.ok(css.includes(`attr(${WORKSPACE_COUNT_ATTR})`))
  assert.ok(css.includes('order: 1'))
  assert.ok(css.includes('order: 2'))
  assert.ok(css.includes(`@keyframes ${WORKSPACE_STATUS_SPIN}`))
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'))
  assert.ok(css.includes(`${collapsed}[${WORKSPACE_BREAKDOWN_ATTR}]::before`))
  assert.ok(css.includes(`${collapsed}[${WORKSPACE_BREAKDOWN_ATTR}]::after`))
  assert.ok(css.includes(`content: none;`), 'the fallback dot and total are switched off while the island exists')
  // With the switch off, the row's fallback dot / total are hidden in both groupings too.
  assert.ok(css.includes(`${collapsed}[${WORKSPACE_NO_TRAY_ATTR}]::before`))
  assert.ok(css.includes(`${collapsed}[${WORKSPACE_NO_TRAY_ATTR}]::after`))
  const treeTrayBase = `${WORKSPACE_TREE_SCOPE} ${WORKSPACE_TREE_ROW}`
  const flatTrayBase = `${WORKSPACE_FLAT_SCOPE} ${WORKSPACE_TREE_ROW}`
  const treeTray = `${treeTrayBase}[${WORKSPACE_STATUS_ATTR}][${WORKSPACE_TRAY_ATTR}] [${WORKSPACE_METRICS_ATTR}]`
  const flatRowBase = `${WORKSPACE_FLAT_SCOPE} ${WORKSPACE_TREE_ROW}[${WORKSPACE_STATUS_ATTR}]`
  const flatRow = `${WORKSPACE_FLAT_SCOPE} ${WORKSPACE_TREE_ROW}[aria-expanded="false"][${WORKSPACE_STATUS_ATTR}]`
  const flatTray = `${flatTrayBase}[${WORKSPACE_STATUS_ATTR}][${WORKSPACE_TRAY_ATTR}] [${WORKSPACE_METRICS_ATTR}]`
  assert.ok(css.includes(`${flatRow}[${WORKSPACE_NO_TRAY_ATTR}]::before`))
  assert.ok(css.includes(`${flatRow}[${WORKSPACE_NO_TRAY_ATTR}]::after`))
  const tray = [treeTray, flatTray].join(',\n')
  const trayWith = (tail) => [treeTray, flatTray].map((selector) => `${selector}${tail}`).join(',\n')
  assert.ok(
    css.includes(`[${WORKSPACE_METRICS_ATTR}] {\n  display: none;`),
    'the injected cluster is hidden by default until a scoped tray rule matches',
  )
  assert.ok(css.includes(`${tray} {\n  display: inline-flex;`), 'the tray is emitted for every marked row in both groupings')
  assert.ok(!treeTray.includes('aria-expanded'), 'tree Workspace rows show the tray whether expanded or collapsed')
  assert.ok(!flatTray.includes('aria-expanded'), 'flat Workspace rows show the tray whether expanded or collapsed')
  const treePreviewTray = `html[${WORKSPACE_TREE_ATTR}="on"][${WORKSPACE_PREVIEW_ATTR}="on"] body ${WORKSPACE_TREE_ROW}[${WORKSPACE_STATUS_ATTR}][${WORKSPACE_TRAY_ATTR}] [${WORKSPACE_METRICS_ATTR}]`
  const flatPreviewTray = `html[${WORKSPACE_FLAT_ATTR}="on"][${WORKSPACE_PREVIEW_ATTR}="on"] body ${WORKSPACE_TREE_ROW}[${WORKSPACE_STATUS_ATTR}][${WORKSPACE_TRAY_ATTR}] [${WORKSPACE_METRICS_ATTR}]`
  assert.ok(css.includes(`${treePreviewTray},\n${flatPreviewTray} {\n  pointer-events: auto;`), 'the preview target is not tied to the collapsed state either')
  assert.ok(css.includes('background-color: var(--everforest-wt-island-surface);'), 'the tray uses the clean canvas surface')
  assert.ok(css.includes('color: var(--everforest-wt-island-ink);'), 'the numbers use the tray ink')
  assert.ok(css.includes('border: 1px solid var(--everforest-wt-island-border);'))
  assert.ok(css.includes('padding: 3.5px 7px;'))
  // collapsed dot + tray + one chip dot per status rule (warning / ongoing / error / done)
  assert.equal((css.match(/corner-shape: round;/g) ?? []).length, 6, 'the collapsed dot, the tray and the chip dots opt out of the global superellipse')
  assert.ok(css.includes('font-size: 11.5px;'))
  assert.ok(css.includes('box-shadow: 0 1px 2px rgba(0, 0, 0, 0.07);'))
  assert.ok(css.includes('pointer-events: none;'))
  assert.ok(css.includes(`${trayWith(` [${WORKSPACE_CHIP_ATTR}]`)} {\n  display: inline-flex;`), 'the island items share one layout')
  assert.ok(css.includes(`${trayWith(` [${WORKSPACE_CHIP_ATTR}] + [${WORKSPACE_CHIP_ATTR}]`)} {\n  margin-left: 7px;`), 'adjacent items are separated by a hairline')
  assert.ok(css.includes('border-left: 1px solid color-mix(in srgb, var(--everforest-wt-island-ink) 22%, transparent);'))
  for (const status of ['warning', 'ongoing', 'error', 'done']) {
    assert.ok(css.includes(trayWith(` [${WORKSPACE_CHIP_ATTR}="${status}"]::before`)), `${status} chip mark rule in both groupings`)
    assert.ok(css.includes(`background-color: var(--everforest-wt-island-${status});`), `${status} island mark`)
    if (status === 'ongoing') {
      assert.equal(
        (css.match(/background-color: var\(--everforest-wt-ongoing-fill\);/g) ?? []).length,
        1,
        'the running Session row is the only surface still painted with ongoing-fill; no chip uses it',
      )
    } else {
      assert.ok(!css.includes(`background-color: var(--everforest-wt-${status}-fill);`), `${status} no longer paints its own coloured capsule`)
    }
  }
  assert.ok(css.includes(trayWith(` [${WORKSPACE_CHIP_ATTR}="ongoing"]::before`)), 'the running item gets the rotating ring')
  assert.ok(css.includes('border: 1.75px solid color-mix(in srgb, var(--everforest-wt-island-ongoing) 28%, transparent);'))
  assert.ok(css.includes('border-top-color: var(--everforest-wt-island-ongoing);'))
  assert.ok(css.includes(`animation: ${WORKSPACE_STATUS_SPIN} 0.9s linear infinite;`))
  assert.ok(css.includes(RUNNING_SESSION_ROW))
  assert.ok(css.includes('--everforest-running-title-rest'))
  assert.ok(css.includes('--everforest-running-title-band'))
  assert.ok(!css.includes('!important'))
  assert.ok(!css.includes('wnFoaW'), 'no hashed CSS-module prefix')
  // The base rule and its hover fill are shared by the folded rows of both
  // groupings; the tray above is the only part that also matches expanded rows.
  assert.ok(css.includes(`${collapsed},\n${flatRow} {\n  background-color: var(--everforest-wt-fill);`))
  assert.ok(css.includes(`${collapsed}:hover,\n${flatRow}:hover {\n  background-color: var(--everforest-wt-fill-hover);`))
  assert.ok(css.includes(`${flatRow}:not([${WORKSPACE_CURRENT_ATTR}]) > [class*="folder"]`), 'the flat grouping repaints the folded folder glyph ink')
  assert.ok(css.includes(`${flatRow}:not([${WORKSPACE_CURRENT_ATTR}]) [class*="projectText"]`), 'the flat grouping repaints the folded folder name ink')
  assert.ok(css.includes(`${flatRow}::before`) && css.includes(`${flatRow}::after`), 'the flat grouping gets the same fallback dot and total')
  assert.ok(!css.includes(`${flatRowBase} {\n  background-color`), 'the flat grouping keeps its normal row background when expanded')
  assert.ok(!css.includes(`${flatRowBase} {\n  color`), 'the flat grouping keeps its normal row ink when expanded')
  // The running row surface is gated by the tree attribute too.
  assert.ok(css.includes(`${WORKSPACE_TREE_SCOPE} ${RUNNING_SESSION_ROW} {\n  background-color: var(--everforest-wt-ongoing-fill);`))
  assert.ok(!css.includes(`${WORKSPACE_FLAT_SCOPE} ${RUNNING_SESSION_ROW}`), 'the flat grouping does not paint running Session rows')
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)') && css.includes(trayWith(` [${WORKSPACE_CHIP_ATTR}="ongoing"]::before`)))
  // Row and island variables are shared by both groupings (one combined block
  // per variant), and the two running-title overrides stay tree-only (6): the
  // flat grouping never receives the tree title overrides.
  assert.equal((css.match(/--everforest-wt-warning-fill:/g) ?? []).length, 6)
  assert.equal((css.match(/--everforest-wt-ongoing-fill:/g) ?? []).length, 6)
  assert.equal((css.match(/--everforest-wt-error-fill:/g) ?? []).length, 6)
  assert.equal((css.match(/--everforest-wt-island-surface:/g) ?? []).length, 6)
  assert.equal((css.match(/--everforest-wt-island-border:/g) ?? []).length, 6)
  assert.equal((css.match(/--everforest-wt-island-warning:/g) ?? []).length, 6)
  assert.equal((css.match(/--everforest-wt-island-ongoing:/g) ?? []).length, 6)
  assert.equal((css.match(/--everforest-wt-island-error:/g) ?? []).length, 6)
  assert.equal((css.match(/--everforest-wt-island-done:/g) ?? []).length, 6)
  assert.equal((css.match(/--everforest-running-title-rest:/g) ?? []).length, 6)
})

test('markWorkspaceStatusRows appends per-state chips and keeps them in sync', () => {
  const root = fakeWorkspaceRow('root')
  const web = fakeWorkspaceRow('web')
  const other = fakeWorkspaceRow('other')
  const doc = fakeDocument([root, web, other], 'zh-CN')
  const aggregates = aggregateWorkspaceStatuses(fixture())
  markWorkspaceStatusRows(doc, aggregates, 'tree')

  assert.equal(root.children.length, 1, 'one cluster per marked row')
  const first = root.children[0]
  assert.equal(root.getAttribute(WORKSPACE_BREAKDOWN_ATTR), 'warning:1 ongoing:3 error:1 done:1')
  assert.equal(root.getAttribute(WORKSPACE_TRAY_ATTR), '', 'a marked row without visible child Workspaces shows its tray')
  assert.equal(first.getAttribute(WORKSPACE_METRICS_ATTR), 'warning:1 ongoing:3 error:1 done:1')
  assert.equal(first.getAttribute('role'), 'img')
  assert.equal(first.getAttribute('aria-label'), '待确认 1，运行中 3，已失败 1，已完成 1')
  assert.deepEqual(
    first.children.map((chip) => [chip.getAttribute(WORKSPACE_CHIP_ATTR), chip.textContent, chip.getAttribute('aria-hidden')]),
    [['warning', '1', 'true'], ['ongoing', '3', 'true'], ['error', '1', 'true'], ['done', '1', 'true']],
    'the chips follow the state precedence and hide their raw digits from the accessible name',
  )
  assert.equal(web.children.length, 0, 'an idle subtree gets no cluster')
  assert.equal(web.getAttribute(WORKSPACE_BREAKDOWN_ATTR), null)
  assert.equal(web.getAttribute(WORKSPACE_TRAY_ATTR), null)
  assert.deepEqual(
    other.children[0].children.map((chip) => [chip.getAttribute(WORKSPACE_CHIP_ATTR), chip.textContent]),
    [['ongoing', '1']],
    'states with a zero count are omitted',
  )
  assert.equal(other.children[0].children[0].getAttribute('aria-hidden'), 'true')

  markWorkspaceStatusRows(doc, aggregates, 'tree')
  assert.equal(root.children.length, 1)
  assert.equal(root.children[0], first, 'an unchanged aggregate reuses the same cluster without DOM churn')

  const updated = new Map(aggregates)
  updated.set('root', { warning: 0, ongoing: 2, error: 0, done: 1, total: 3, primary: 'ongoing' })
  markWorkspaceStatusRows(doc, updated, 'tree')
  assert.equal(root.children.length, 1, 'a changed aggregate replaces the old cluster instead of stacking')
  assert.notEqual(root.children[0], first)
  assert.equal(root.getAttribute(WORKSPACE_STATUS_ATTR), 'ongoing')
  assert.equal(root.getAttribute(WORKSPACE_BREAKDOWN_ATTR), 'ongoing:2 done:1')
  assert.deepEqual(
    root.children[0].children.map((chip) => [chip.getAttribute(WORKSPACE_CHIP_ATTR), chip.textContent]),
    [['ongoing', '2'], ['done', '1']],
  )
  assert.equal(root.children[0].getAttribute('aria-label'), '运行中 2，已完成 1')

  doc.documentElement.lang = 'en-US'
  markWorkspaceStatusRows(doc, updated, 'tree')
  assert.equal(root.children[0].getAttribute('aria-label'), 'Running 2, Completed 1', 'the label follows the document language')

  markWorkspaceStatusRows(doc, updated, null)
  for (const row of [root, web, other]) {
    assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), null)
    assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), null)
    assert.equal(row.getAttribute(WORKSPACE_BREAKDOWN_ATTR), null)
    assert.equal(row.getAttribute(WORKSPACE_TRAY_ATTR), null)
    assert.equal(row.children.length, 0, 'leaving the grouping modes removes every injected chip')
  }
})

test('markWorkspaceStatusRows shows the tree tray only on the deepest visible Workspace', () => {
  const input = fixture()
  const parents = parentWorkspaceMap(input.workspaces)
  const aggregates = aggregateWorkspaceStatuses(input)
  const build = (ids) => {
    const rows = ids.map(fakeWorkspaceRow)
    markWorkspaceStatusRows(fakeDocument(rows, 'zh-CN'), aggregates, 'tree', { parents })
    return new Map(rows.map((row) => [row.getAttribute('data-row-key').slice('workspace:'.length), row]))
  }

  const all = build(['root', 'api', 'v2', 'web', 'other'])
  assert.equal(all.get('root').getAttribute(WORKSPACE_TRAY_ATTR), null, 'expanded root has visible api / web below it')
  assert.equal(all.get('api').getAttribute(WORKSPACE_TRAY_ATTR), null, 'expanded api has visible v2 below it')
  assert.equal(all.get('v2').getAttribute(WORKSPACE_TRAY_ATTR), '', 'v2 is the deepest visible Workspace of the api branch')
  assert.equal(all.get('other').getAttribute(WORKSPACE_TRAY_ATTR), '', 'a leaf Workspace shows its tray')
  assert.equal(all.get('root').children.length, 1, 'the hidden ancestor keeps its cluster ready for collapse')

  const collapsed = build(['root', 'api', 'web', 'other'])
  assert.equal(collapsed.get('api').getAttribute(WORKSPACE_TRAY_ATTR), '', 'a collapsed api shows the merged subtree tray')
  assert.equal(collapsed.get('root').getAttribute(WORKSPACE_TRAY_ATTR), null, 'root still has visible Workspaces below it')
  assert.equal(collapsed.get('api').getAttribute(WORKSPACE_BREAKDOWN_ATTR), 'warning:1 ongoing:3 error:1', 'the collapsed row aggregates v2 again')

  const rootOnly = build(['root'])
  assert.equal(rootOnly.get('root').getAttribute(WORKSPACE_TRAY_ATTR), '', 'the collapsed root is the deepest visible row')

  const flatRows = ['root', 'api', 'v2'].map(fakeWorkspaceRow)
  markWorkspaceStatusRows(fakeDocument(flatRows, 'zh-CN'), aggregateWorkspaceStatuses(input, { nested: false }), 'flat', { parents })
  for (const row of flatRows) {
    assert.equal(row.getAttribute(WORKSPACE_TRAY_ATTR), '', 'the flat grouping shows every marked Workspace row, nested paths or not')
  }
})

test('markWorkspaceStatusRows marks flat Workspace rows with their own-Session counts', () => {
  const root = fakeWorkspaceRow('root')
  const api = fakeWorkspaceRow('api')
  const web = fakeWorkspaceRow('web')
  const other = fakeWorkspaceRow('other')
  const doc = fakeDocument([root, api, web, other], 'zh-CN')
  const flat = aggregateWorkspaceStatuses(fixture(), { nested: false })
  markWorkspaceStatusRows(doc, flat, 'flat')

  assert.equal(root.getAttribute(WORKSPACE_STATUS_ATTR), 'done', 'the parent Workspace no longer inherits its children')
  assert.equal(root.getAttribute(WORKSPACE_COUNT_ATTR), '1')
  assert.equal(root.getAttribute(WORKSPACE_BREAKDOWN_ATTR), 'done:1')
  assert.deepEqual(root.children[0].children.map((chip) => [chip.getAttribute(WORKSPACE_CHIP_ATTR), chip.textContent]), [['done', '1']])
  assert.equal(root.children[0].getAttribute('aria-label'), '已完成 1')
  assert.equal(api.getAttribute(WORKSPACE_STATUS_ATTR), 'warning')
  assert.equal(api.getAttribute(WORKSPACE_COUNT_ATTR), '3')
  assert.equal(api.getAttribute(WORKSPACE_BREAKDOWN_ATTR), 'warning:1 ongoing:2')
  assert.deepEqual(api.children[0].children.map((chip) => chip.textContent), ['1', '2'])
  assert.equal(web.children.length, 0, 'an idle Workspace gets no tray')
  assert.equal(web.getAttribute(WORKSPACE_STATUS_ATTR), null)
  assert.equal(other.getAttribute(WORKSPACE_BREAKDOWN_ATTR), 'ongoing:1')

  markWorkspaceStatusRows(doc, flat, null)
  for (const row of [root, api, web, other]) {
    assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), null)
    assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), null)
    assert.equal(row.getAttribute(WORKSPACE_BREAKDOWN_ATTR), null)
    assert.equal(row.children.length, 0)
  }
})

test('markWorkspaceStatusRows writes only while a grouping mode is active and clears stale markers', () => {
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
  markWorkspaceStatusRows(doc, aggregates, 'tree')
  assert.equal(rows[0].getAttribute(WORKSPACE_STATUS_ATTR), 'warning')
  assert.equal(rows[0].getAttribute(WORKSPACE_COUNT_ATTR), '6')
  assert.equal(rows[0].getAttribute(WORKSPACE_BREAKDOWN_ATTR), null, 'a row without a child list falls back to the dot + total')
  assert.equal(rows[1].getAttribute(WORKSPACE_STATUS_ATTR), null, 'an idle subtree stays unmarked')
  assert.equal(rows[2].getAttribute(WORKSPACE_STATUS_ATTR), 'ongoing', 'ungrouped bucket')
  assert.equal(rows[2].getAttribute(WORKSPACE_COUNT_ATTR), '1')
  markWorkspaceStatusRows(doc, aggregates, null)
  for (const row of rows) {
    assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), null)
    assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), null)
  }
  markWorkspaceStatusRows(doc, new Map([['root', { warning: 0, ongoing: 0, error: 0, done: 0, total: 0, primary: null }]]), 'tree')
  assert.equal(rows[0].getAttribute(WORKSPACE_STATUS_ATTR), null)
})

test('installWorkspaceTreeStatus follows the mode, updates rows and disposes cleanly', () => {
  const key = `${WORKSPACE_TREE_STORAGE_PREFIX}v5`
  const storage = fakeStorage({ [key]: JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }) })
  const htmlAttributes = new Map()
  const row = fakeWorkspaceRow('root')
  const doc = {
    documentElement: {
      lang: 'zh-CN',
      getAttribute: (name) => htmlAttributes.get(name) ?? null,
      setAttribute: (name, value) => { htmlAttributes.set(name, String(value)) },
      removeAttribute: (name) => { htmlAttributes.delete(name) },
    },
    querySelectorAll: () => [row],
    createElement: (tag) => fakeElement(tag),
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
  assert.equal(htmlAttributes.get(WORKSPACE_FLAT_ATTR), undefined)
  assert.equal(listeners.size, 1)

  controller.update(fixture())
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), 'warning')
  assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), '6')
  assert.equal(row.children.length, 1)
  assert.deepEqual(row.children[0].children.map((chip) => chip.textContent), ['1', '3', '1', '1'])

  storage.setItem(key, JSON.stringify({ groupBy: 'workspace' }))
  controller.refresh()
  assert.equal(htmlAttributes.get(WORKSPACE_TREE_ATTR), undefined, 'the tree paint turns off in the flat Workspace grouping')
  assert.equal(htmlAttributes.get(WORKSPACE_FLAT_ATTR), 'on', 'the flat Workspace grouping gets its own scope')
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), 'done', 'flat mode counts only this Workspace\'s own Sessions')
  assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), '1')
  assert.equal(row.getAttribute(WORKSPACE_BREAKDOWN_ATTR), 'done:1')
  assert.deepEqual(row.children[0].children.map((chip) => chip.textContent), ['1'])

  storage.setItem(key, JSON.stringify({ groupBy: 'flat' }))
  controller.refresh()
  assert.equal(htmlAttributes.get(WORKSPACE_TREE_ATTR), undefined)
  assert.equal(htmlAttributes.get(WORKSPACE_FLAT_ATTR), undefined, "DSH's single list turns both count modes off")
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), null)
  assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), null)
  assert.equal(row.getAttribute(WORKSPACE_BREAKDOWN_ATTR), null)
  assert.equal(row.children.length, 0, 'the single list removes the tray')

  storage.setItem(key, JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }))
  controller.refresh()
  assert.equal(htmlAttributes.get(WORKSPACE_TREE_ATTR), 'on')
  assert.equal(htmlAttributes.get(WORKSPACE_FLAT_ATTR), undefined)
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), 'warning', 'returning to tree mode re-applies the cached aggregate')
  assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), '6')
  assert.equal(row.children.length, 1, 'returning to tree mode rebuilds the chips from the cached aggregate')
  assert.deepEqual(row.children[0].children.map((chip) => chip.textContent), ['1', '3', '1', '1'])

  storage.setItem(key, JSON.stringify({ groupBy: 'workspace' }))
  controller.refresh()
  assert.equal(htmlAttributes.get(WORKSPACE_FLAT_ATTR), 'on')
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), 'done')

  controller.dispose()
  assert.equal(htmlAttributes.get(WORKSPACE_TREE_ATTR), undefined)
  assert.equal(htmlAttributes.get(WORKSPACE_FLAT_ATTR), undefined, 'disposing clears the flat Workspace marker too')
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), null)
  assert.equal(row.children.length, 0, 'disposing removes the injected chips')
  assert.equal(cleared.length, 1)
  assert.equal(listeners.size, 0)
})

test('installWorkspaceTreeStatus moves the tree tray with the visible Workspace rows and keeps all flat rows', () => {
  const key = `${WORKSPACE_TREE_STORAGE_PREFIX}v5`
  const storage = fakeStorage({ [key]: JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }) })
  const htmlAttributes = new Map()
  let rows = ['root', 'api', 'v2', 'web', 'other'].map(fakeWorkspaceRow)
  const rowFor = (id) => rows.find((row) => row.getAttribute('data-row-key') === `workspace:${id}`)
  const doc = {
    documentElement: {
      lang: 'zh-CN',
      getAttribute: (name) => htmlAttributes.get(name) ?? null,
      setAttribute: (name, value) => { htmlAttributes.set(name, String(value)) },
      removeAttribute: (name) => { htmlAttributes.delete(name) },
    },
    querySelectorAll: () => rows,
    createElement: (tag) => fakeElement(tag),
  }
  const windowStub = {
    setInterval: () => 1,
    clearInterval: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  const controller = installWorkspaceTreeStatus({ document: doc, window: windowStub, storage })
  controller.update(fixture())
  assert.equal(rowFor('root').getAttribute(WORKSPACE_TRAY_ATTR), null, 'root has visible Workspaces below it')
  assert.equal(rowFor('api').getAttribute(WORKSPACE_TRAY_ATTR), null, 'api has visible v2 below it')
  assert.equal(rowFor('v2').getAttribute(WORKSPACE_TRAY_ATTR), '', 'v2 is the deepest visible row')

  rows = ['root', 'api', 'web', 'other'].map(fakeWorkspaceRow)
  controller.refresh()
  assert.equal(rowFor('api').getAttribute(WORKSPACE_TRAY_ATTR), '', 'collapsing v2 moves the api tray onto api')
  assert.equal(rowFor('root').getAttribute(WORKSPACE_TRAY_ATTR), null, 'root still has visible api / web below it')

  rows = ['root'].map(fakeWorkspaceRow)
  controller.refresh()
  assert.equal(rowFor('root').getAttribute(WORKSPACE_TRAY_ATTR), '', 'collapsing everything shows the root tray')

  rows = ['root', 'api', 'v2'].map(fakeWorkspaceRow)
  storage.setItem(key, JSON.stringify({ groupBy: 'workspace' }))
  controller.refresh()
  for (const id of ['root', 'api', 'v2']) {
    assert.equal(rowFor(id).getAttribute(WORKSPACE_TRAY_ATTR), '', 'the flat grouping shows every marked Workspace row')
  }
  controller.dispose()
})

test('the 500ms grouping poll repaints only when the grouping actually changed', () => {
  const key = `${WORKSPACE_TREE_STORAGE_PREFIX}v5`
  const storage = fakeStorage({ [key]: JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }) })
  const htmlAttributes = new Map()
  const row = fakeWorkspaceRow('root')
  let queries = 0
  const doc = {
    documentElement: {
      lang: 'zh-CN',
      getAttribute: (name) => htmlAttributes.get(name) ?? null,
      setAttribute: (name, value) => { htmlAttributes.set(name, String(value)) },
      removeAttribute: (name) => { htmlAttributes.delete(name) },
    },
    querySelectorAll: () => { queries += 1; return [row] },
    createElement: (tag) => fakeElement(tag),
  }
  const intervals = []
  const windowStub = {
    setInterval: (callback, ms) => { intervals.push({ callback, ms }); return intervals.length },
    clearInterval: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  const controller = installWorkspaceTreeStatus({ document: doc, window: windowStub, storage })
  controller.update(fixture())
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), 'warning')

  queries = 0
  intervals[0].callback()
  assert.equal(queries, 0, 'an unchanged grouping must not re-query the document on every poll')

  storage.setItem(key, JSON.stringify({ groupBy: 'workspace' }))
  intervals[0].callback()
  assert.equal(queries, 2, 'a grouping change runs both row passes once')
  assert.equal(htmlAttributes.get(WORKSPACE_FLAT_ATTR), 'on')
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), 'done')

  controller.refresh()
  assert.equal(queries, 4, 'refresh() still repaints unconditionally for the observer path')
  controller.dispose()
})

test('currentWorkspacePath marks the open Session\'s Workspace and its ancestors in tree mode only', () => {
  const input = fixture()
  input.sessions.byId['s-g-run'].retainedBy = { mainView: 1 }
  const tree = currentWorkspacePath(input)
  assert.deepEqual([...tree.entries()].sort(), [['api', 'ancestor'], ['root', 'ancestor'], ['v2', 'self']].sort())
  const flat = currentWorkspacePath(input, { nested: false })
  assert.deepEqual([...flat.entries()], [['v2', 'self']], 'the flat Workspace grouping has no ancestors')

  input.sessions.byId['s-g-run'].retainedBy = { mainView: 0 }
  input.sessions.byId['s-child'] = { origin: 'subagent', parentId: 's-g-run', retainedBy: { mainView: 1 } }
  assert.deepEqual([...currentWorkspacePath(input).entries()].sort(), [['api', 'ancestor'], ['root', 'ancestor'], ['v2', 'self']].sort(), 'a subagent / side Session follows its ordinary parent lineage')

  input.sessions.byId['s-child'].retainedBy = { mainView: 0 }
  assert.equal(currentWorkspacePath(input).size, 0, 'no current Session leaves every row unmarked')
  input.sessions.byId['s-stray-run'].retainedBy = { mainView: 1 }
  assert.equal(currentWorkspacePath(input).size, 0, 'a Session outside every Workspace has no Workspace row')
  assert.equal(currentWorkspacePath({ workspaces: null, sessions: null }).size, 0)
})

test('currentWorkspacePath returns only the owning Workspace for a root Workspace and tolerates cycles', () => {
  const workspaces = [
    { workspaceId: 'root', path: 'C:\\work\\repo', sessionIds: ['s-root'] },
    { workspaceId: 'a', path: 'C:\\work\\repo\\a', sessionIds: ['s-a'] },
    { workspaceId: 'b', path: 'C:\\work\\repo\\a\\b', sessionIds: ['s-b'] },
  ]
  const sessions = { byId: { 's-root': { origin: 'main', retainedBy: { mainView: 1 } } } }
  assert.deepEqual([...currentWorkspacePath({ workspaces, sessions }).entries()], [['root', 'self']])
  const loop = { byId: { 's-loop': { origin: 'side', parentId: 's-loop', retainedBy: { mainView: 1 } } } }
  assert.equal(currentWorkspacePath({ workspaces, sessions: loop }).size, 0, 'a lineage cycle stops without spinning')
})

test('markWorkspaceCurrentRows writes self / ancestor markers and clears stale ones', () => {
  const rows = ['root', 'api', 'v2', 'other', ''].map((key) => fakeWorkspaceRow(key))
  const doc = fakeDocument(rows)
  const input = fixture()
  input.sessions.byId['s-g-run'].retainedBy = { mainView: 1 }
  markWorkspaceCurrentRows(doc, currentWorkspacePath(input))
  assert.equal(rows[0].getAttribute(WORKSPACE_CURRENT_ATTR), 'ancestor')
  assert.equal(rows[1].getAttribute(WORKSPACE_CURRENT_ATTR), 'ancestor')
  assert.equal(rows[2].getAttribute(WORKSPACE_CURRENT_ATTR), 'self')
  assert.equal(rows[3].getAttribute(WORKSPACE_CURRENT_ATTR), null)
  assert.equal(rows[4].getAttribute(WORKSPACE_CURRENT_ATTR), null, 'the ungrouped bucket is never on the current path')
  markWorkspaceCurrentRows(doc, currentWorkspacePath(input, { nested: false }))
  assert.equal(rows[0].getAttribute(WORKSPACE_CURRENT_ATTR), null)
  assert.equal(rows[1].getAttribute(WORKSPACE_CURRENT_ATTR), null)
  assert.equal(rows[2].getAttribute(WORKSPACE_CURRENT_ATTR), 'self')
  markWorkspaceCurrentRows(doc, new Map())
  for (const row of rows) assert.equal(row.getAttribute(WORKSPACE_CURRENT_ATTR), null)
})

test('workspaceTreeRoles guard the dark folded-warning current-path ink; light keeps the text green', () => {
  const roles = workspaceTreeRoles()
  const base = colorModeRoles()
  assert.equal(WORKSPACE_CURRENT_WARNING_CONTRAST, 4.5)
  for (const variant of VARIANT_NAMES) {
    const [scheme, strength] = variant.split('-')
    const palette = resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme]
    const ink = roles[variant].currentWarning
    assert.match(ink, /^#[0-9a-f]{6}$/i)
    if (scheme === 'light') {
      assert.equal(ink, palette.fg.green, `${variant}: light keeps the palette text green on the folded warning`)
    } else {
      assert.notEqual(ink, palette.fg.green, `${variant}: dark warning amber needs a deeper green than the sidebar green`)
      for (const surface of [base[variant].rowWarn, base[variant].rowWarnHover]) {
        const ratio = contrastRatio(ink, surface)
        assert.ok(ratio >= 4.5, `${variant}: current-path deep green on ${surface} = ${ratio.toFixed(2)} < 4.5`)
      }
    }
  }
})

test('workspaceTreeStyles keeps current-path folder / name out of the folded ink and adds the warning exception', () => {
  const css = workspaceTreeStyles()
  const collapsed = `${WORKSPACE_TREE_SCOPE} ${WORKSPACE_TREE_ROW}[aria-expanded="false"][${WORKSPACE_STATUS_ATTR}]`
  const plainRow = `${collapsed}:not([${WORKSPACE_CURRENT_ATTR}])`
  assert.ok(css.includes(`${plainRow} > [class*="folder"]`))
  assert.ok(css.includes(`${plainRow} [class*="projectText"]`))
  assert.ok(!css.includes(`${collapsed} > [class*="folder"]`), 'the current path must not be swallowed by the folded row ink')
  const currentWarning = `${WORKSPACE_TREE_SCOPE} ${WORKSPACE_TREE_ROW}[aria-expanded="false"][${WORKSPACE_STATUS_ATTR}="warning"][${WORKSPACE_CURRENT_ATTR}]`
  assert.ok(css.includes(`${currentWarning} > [class*="folder"]`))
  assert.ok(css.includes(`${currentWarning} [class*="projectText"]`))
  assert.ok(css.includes('color: var(--everforest-wt-current-warning-ink);'))
  assert.equal((css.match(/--everforest-wt-current-warning-ink:/g) ?? []).length, 6, 'one deep-green variable per variant')
  assert.ok(css.indexOf('color: var(--everforest-wt-row-ink);') < css.indexOf('color: var(--everforest-wt-current-warning-ink);'), 'the warning exception comes after the normal folded ink')
})

test('installWorkspaceTreeStatus marks the current path in tree / flat mode and clears it on dispose', () => {
  const key = `${WORKSPACE_TREE_STORAGE_PREFIX}v5`
  const storage = fakeStorage({ [key]: JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }) })
  const htmlAttributes = new Map()
  const rows = ['root', 'api', 'v2', 'web', 'other', ''].map((rowKey) => fakeWorkspaceRow(rowKey))
  const doc = {
    documentElement: {
      lang: 'zh-CN',
      getAttribute: (name) => htmlAttributes.get(name) ?? null,
      setAttribute: (name, value) => { htmlAttributes.set(name, String(value)) },
      removeAttribute: (name) => { htmlAttributes.delete(name) },
    },
    querySelectorAll: () => rows,
    createElement: (tag) => fakeElement(tag),
  }
  const windowStub = {
    setInterval: () => 1,
    clearInterval: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  const controller = installWorkspaceTreeStatus({ document: doc, window: windowStub, storage })
  const input = fixture()
  input.sessions.byId['s-g-run'].retainedBy = { mainView: 1 }
  controller.update(input)
  const byKey = new Map(rows.map((row) => [row.getAttribute('data-row-key').slice('workspace:'.length), row]))
  assert.equal(byKey.get('root').getAttribute(WORKSPACE_CURRENT_ATTR), 'ancestor')
  assert.equal(byKey.get('api').getAttribute(WORKSPACE_CURRENT_ATTR), 'ancestor')
  assert.equal(byKey.get('v2').getAttribute(WORKSPACE_CURRENT_ATTR), 'self')
  assert.equal(byKey.get('other').getAttribute(WORKSPACE_CURRENT_ATTR), null)
  assert.equal(byKey.get('').getAttribute(WORKSPACE_CURRENT_ATTR), null)

  storage.setItem(key, JSON.stringify({ groupBy: 'workspace' }))
  controller.refresh()
  assert.equal(byKey.get('root').getAttribute(WORKSPACE_CURRENT_ATTR), null, 'flat mode drops ancestors')
  assert.equal(byKey.get('api').getAttribute(WORKSPACE_CURRENT_ATTR), null)
  assert.equal(byKey.get('v2').getAttribute(WORKSPACE_CURRENT_ATTR), 'self', 'flat mode still marks its own Workspace')

  storage.setItem(key, JSON.stringify({ groupBy: 'flat' }))
  controller.refresh()
  for (const row of rows) assert.equal(row.getAttribute(WORKSPACE_CURRENT_ATTR), null, 'the single list has no Workspace rows to mark')

  storage.setItem(key, JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }))
  controller.refresh()
  assert.equal(byKey.get('v2').getAttribute(WORKSPACE_CURRENT_ATTR), 'self', 'returning to tree mode restores the cached path')
  controller.dispose()
  for (const row of rows) assert.equal(row.getAttribute(WORKSPACE_CURRENT_ATTR), null)
})

function intervalMs (entry) {
  return entry.ms
}

test('markWorkspaceStatusRows with tray off keeps fills but hides the whole indicator', () => {
  const root = fakeWorkspaceRow('root')
  const doc = fakeDocument([root], 'zh-CN')
  const aggregates = aggregateWorkspaceStatuses(fixture())
  markWorkspaceStatusRows(doc, aggregates, 'tree', { tray: false })
  assert.equal(root.children.length, 0, 'no tray cluster is injected')
  assert.equal(root.getAttribute(WORKSPACE_BREAKDOWN_ATTR), null)
  assert.equal(root.getAttribute(WORKSPACE_NO_TRAY_ATTR), '', 'the no-tray marker hides the fallback dot + total')
  assert.equal(root.getAttribute(WORKSPACE_TRAY_ATTR), null, 'a hidden tray carries no tray marker')
  assert.equal(root.getAttribute(WORKSPACE_STATUS_ATTR), 'warning', 'the row fill marker stays')
  assert.equal(root.getAttribute(WORKSPACE_COUNT_ATTR), '6', 'the count attribute stays for CSS / scraping')

  markWorkspaceStatusRows(doc, aggregates, 'tree', { tray: true })
  assert.equal(root.children.length, 1, 'turning the tray back on injects the cluster')
  assert.equal(root.getAttribute(WORKSPACE_BREAKDOWN_ATTR), 'warning:1 ongoing:3 error:1 done:1')
  assert.equal(root.getAttribute(WORKSPACE_NO_TRAY_ATTR), null, 'the no-tray marker is removed with the tray back on')
  assert.equal(root.getAttribute(WORKSPACE_TRAY_ATTR), '', 'the tray marker returns with the tray')
  assert.equal(root.getAttribute(WORKSPACE_STATUS_ATTR), 'warning')
  assert.equal(root.getAttribute(WORKSPACE_COUNT_ATTR), '6')

  markWorkspaceStatusRows(doc, aggregates, 'tree', { tray: false })
  assert.equal(root.children.length, 0, 'turning the tray off removes the cluster')
  assert.equal(root.getAttribute(WORKSPACE_BREAKDOWN_ATTR), null)
  assert.equal(root.getAttribute(WORKSPACE_NO_TRAY_ATTR), '')
  assert.equal(root.getAttribute(WORKSPACE_STATUS_ATTR), 'warning')
  assert.equal(root.getAttribute(WORKSPACE_COUNT_ATTR), '6')
})

test('installWorkspaceTreeStatus starts with the tray switch and toggles it at runtime', () => {
  const key = `${WORKSPACE_TREE_STORAGE_PREFIX}v5`
  const storage = fakeStorage({ [key]: JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }) })
  const htmlAttributes = new Map()
  const row = fakeWorkspaceRow('root')
  let queries = 0
  const doc = {
    documentElement: {
      lang: 'zh-CN',
      getAttribute: (name) => htmlAttributes.get(name) ?? null,
      setAttribute: (name, value) => { htmlAttributes.set(name, String(value)) },
      removeAttribute: (name) => { htmlAttributes.delete(name) },
    },
    querySelectorAll: () => { queries += 1; return [row] },
    createElement: (tag) => fakeElement(tag),
  }
  const windowStub = {
    setInterval: () => 1,
    clearInterval: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  const controller = installWorkspaceTreeStatus({ document: doc, window: windowStub, storage, tray: false })
  controller.update(fixture())
  assert.equal(row.children.length, 0, 'tray: false starts with no cluster')
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), 'warning')
  assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), '6')
  assert.equal(row.getAttribute(WORKSPACE_BREAKDOWN_ATTR), null)
  assert.equal(row.getAttribute(WORKSPACE_NO_TRAY_ATTR), '', 'tray: false hides the fallback dot + total')

  // reconcileFeatures() calls setTrayEnabled on every state change; an
  // unchanged switch must not rescan the sidebar.
  const settledQueries = queries
  controller.setTrayEnabled(false)
  assert.equal(queries, settledQueries, 'an unchanged tray switch must not apply again')

  controller.setTrayEnabled(true)
  assert.ok(queries > settledQueries, 'a real change repaints the rows')
  assert.equal(row.children.length, 1, 'setTrayEnabled(true) injects the cluster')
  assert.equal(row.getAttribute(WORKSPACE_BREAKDOWN_ATTR), 'warning:1 ongoing:3 error:1 done:1')
  assert.equal(row.getAttribute(WORKSPACE_NO_TRAY_ATTR), null)

  controller.setTrayEnabled(false)
  assert.equal(row.children.length, 0, 'setTrayEnabled(false) removes the cluster')
  assert.equal(row.getAttribute(WORKSPACE_BREAKDOWN_ATTR), null)
  assert.equal(row.getAttribute(WORKSPACE_NO_TRAY_ATTR), '')
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), 'warning', 'the row marker stays while the tray is off')
  assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), '6')

  controller.dispose()
  assert.equal(row.getAttribute(WORKSPACE_STATUS_ATTR), null)
  assert.equal(row.getAttribute(WORKSPACE_COUNT_ATTR), null)
  assert.equal(row.getAttribute(WORKSPACE_NO_TRAY_ATTR), null)
  assert.equal(row.children.length, 0)
})

test('markWorkspaceStatusRows tray off still marks flat Workspace rows', () => {
  const root = fakeWorkspaceRow('root')
  const doc = fakeDocument([root], 'zh-CN')
  markWorkspaceStatusRows(doc, aggregateWorkspaceStatuses(fixture(), { nested: false }), 'flat', { tray: false })
  assert.equal(root.children.length, 0)
  assert.equal(root.getAttribute(WORKSPACE_BREAKDOWN_ATTR), null)
  assert.equal(root.getAttribute(WORKSPACE_NO_TRAY_ATTR), '')
  assert.equal(root.getAttribute(WORKSPACE_STATUS_ATTR), 'done')
  assert.equal(root.getAttribute(WORKSPACE_COUNT_ATTR), '1')
})

test('readWorkspaceGroupBy caches JSON.parse per key/raw and never returns stale results on same-length key swaps or repaired JSON', () => {
  const key5 = `${WORKSPACE_TREE_STORAGE_PREFIX}v5`
  const key6 = `${WORKSPACE_TREE_STORAGE_PREFIX}v6`
  const map = new Map([
    [key5, JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY })],
    ['unrelated', '1'],
  ])
  const storage = {
    get length () { return map.size },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)) },
    removeItem: (key) => { map.delete(key) },
  }
  const realParse = JSON.parse
  let parseCalls = 0
  JSON.parse = (...args) => {
    parseCalls += 1
    return realParse(...args)
  }
  try {
    assert.equal(readWorkspaceGroupBy(storage), WORKSPACE_TREE_GROUP_BY)
    assert.equal(parseCalls, 1)
    assert.equal(readWorkspaceGroupBy(storage), WORKSPACE_TREE_GROUP_BY)
    assert.equal(parseCalls, 1, 'unchanged raw payload skips JSON.parse')

    // Scenario 1: remove unrelated key and add valid v6 (same storage.length, v5 unchanged).
    storage.removeItem('unrelated')
    storage.setItem(key6, JSON.stringify({ groupBy: 'flat' }))
    assert.equal(storage.length, 2)
    assert.equal(readWorkspaceGroupBy(storage), 'flat', 'new v6 wins even when storage.length and v5 are unchanged')

    // Scenario 2: v6 becomes invalid JSON (falls back to v5), then v6 is repaired to valid JSON (same length).
    storage.setItem(key6, '{broken')
    assert.equal(readWorkspaceGroupBy(storage), WORKSPACE_TREE_GROUP_BY)
    storage.setItem(key6, JSON.stringify({ groupBy: 'workspace' }))
    assert.equal(readWorkspaceGroupBy(storage), 'workspace', 'repaired v6 wins over cached v5')
  } finally {
    JSON.parse = realParse
  }
})

test('workspace-tree pauses polling while hidden, ignores unrelated storage keys and own-metrics mutations', () => {
  const key = `${WORKSPACE_TREE_STORAGE_PREFIX}v5`
  const storage = fakeStorage({ [key]: JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }) })
  const htmlAttributes = new Map()
  const row = fakeWorkspaceRow('root')
  const docListeners = new Map()
  const winListeners = new Map()
  const intervals = []
  let queries = 0
  const doc = {
    hidden: false,
    documentElement: {
      lang: 'zh-CN',
      getAttribute: (name) => htmlAttributes.get(name) ?? null,
      setAttribute: (name, value) => { htmlAttributes.set(name, String(value)) },
      removeAttribute: (name) => { htmlAttributes.delete(name) },
    },
    querySelectorAll: () => { queries += 1; return [row] },
    createElement: (tag) => fakeElement(tag),
    addEventListener: (type, fn) => { docListeners.set(type, fn) },
    removeEventListener: (type) => { docListeners.delete(type) },
  }
  let observerCallback = null
  const windowStub = {
    MutationObserver: class {
      constructor (cb) { observerCallback = cb }
      observe () {}
      disconnect () {}
    },
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length },
    clearInterval: () => {},
    addEventListener: (type, fn) => { winListeners.set(type, fn) },
    removeEventListener: (type) => { winListeners.delete(type) },
  }
  const controller = installWorkspaceTreeStatus({ document: doc, window: windowStub, storage })
  controller.update(fixture())
  const baselineQueries = queries

  // Hidden tab pauses the 500ms poll; becoming visible catches up immediately.
  doc.hidden = true
  storage.setItem(key, JSON.stringify({ groupBy: 'workspace' }))
  intervals[0].fn()
  assert.equal(htmlAttributes.get(WORKSPACE_TREE_ATTR), 'on', 'poll is a no-op while document is hidden')
  assert.equal(queries, baselineQueries)
  doc.hidden = false
  docListeners.get('visibilitychange')()
  assert.equal(htmlAttributes.get(WORKSPACE_FLAT_ATTR), 'on', 'visibilitychange catches up on return')

  // Unrelated storage writes do not trigger a sidebar rescan.
  const afterVisibleQueries = queries
  winListeners.get('storage')({ key: 'dsh-everforest/v1' })
  assert.equal(queries, afterVisibleQueries, 'unrelated storage key is ignored')

  // Self-triggered own-metrics cluster mutations inside the sidebar are ignored.
  const ownCluster = fakeElement('span')
  ownCluster.setAttribute(WORKSPACE_METRICS_ATTR, 'warning:1')
  ownCluster.nodeType = 1
  const sidebarTarget = { closest: () => ({}) }
  observerCallback([{ target: sidebarTarget, addedNodes: [ownCluster], removedNodes: [] }])
  assert.equal(queries, afterVisibleQueries, 'own metrics mutation does not schedule an extra refresh')

  controller.dispose()
  assert.equal(docListeners.has('visibilitychange'), false)
})

test('installWorkspaceTreeStatus refreshes aria-label on <html lang> mutation and getLocale changes', () => {
  const key = `${WORKSPACE_TREE_STORAGE_PREFIX}v5`
  const storage = fakeStorage({ [key]: JSON.stringify({ groupBy: WORKSPACE_TREE_GROUP_BY }) })
  const htmlAttributes = new Map()
  const row = fakeWorkspaceRow('root')
  const doc = {
    documentElement: {
      lang: 'zh-CN',
      getAttribute: (name) => htmlAttributes.get(name) ?? null,
      setAttribute: (name, value) => { htmlAttributes.set(name, String(value)) },
      removeAttribute: (name) => { htmlAttributes.delete(name) },
    },
    querySelectorAll: () => [row],
    createElement: (tag) => fakeElement(tag),
  }
  let observerCallback = null
  let observedOptions = null
  const windowStub = {
    MutationObserver: class {
      constructor (cb) { observerCallback = cb }
      observe (_target, options) { observedOptions = options }
      disconnect () {}
    },
  }
  let afterApplyCalls = 0
  let overrideLocale = null
  const controller = installWorkspaceTreeStatus({
    document: doc,
    window: windowStub,
    storage,
    getLocale: () => overrideLocale,
    afterApply: () => { afterApplyCalls += 1 },
  })
  assert.equal(observedOptions?.attributes, true)
  assert.deepEqual(observedOptions?.attributeFilter, ['lang'])

  controller.update(fixture())
  assert.equal(row.children[0].getAttribute('aria-label'), '待确认 1，运行中 3，已失败 1，已完成 1')

  // Live `<html lang>` attribute change re-labels the cluster and notifies sibling controllers.
  const callsBeforeLang = afterApplyCalls
  doc.documentElement.lang = 'ja'
  observerCallback([{ type: 'attributes', attributeName: 'lang', target: doc.documentElement }])
  assert.equal(afterApplyCalls, callsBeforeLang + 1)
  assert.equal(row.children[0].getAttribute('aria-label'), '確認待ち 1、実行中 3、失敗 1、完了 1')

  // `getLocale` overrides `<html lang>` (used when `locale/change` fires before `<html lang>` updates).
  overrideLocale = 'ru'
  controller.refresh()
  assert.equal(row.children[0].getAttribute('aria-label'), 'Ожидает 1, В работе 3, Ошибка 1, Готово 1')

  controller.dispose()
})

