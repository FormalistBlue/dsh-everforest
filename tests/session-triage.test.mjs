import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createFakeDom } from './support/fake-dom.mjs'
import { contrastRatio } from '../src/color.js'
import {
  TRIAGE_ATTR,
  TRIAGE_JUMP_ATTR,
  TRIAGE_SHORTCUT_ORDER,
  TRIAGE_STATUSES,
  collectSessionTriage,
  installSessionTriage,
  nextTriageTarget,
  sessionTriageRoles,
  sessionTriageStyles,
} from '../src/session-triage.js'
import { orderedListedSessionIds } from '../src/workspace-tree.js'

function fakeStorage (groupBy = 'workspace-tree') {
  const map = new Map([
    ['dsh.workspace.view.v5', JSON.stringify({ groupBy })],
  ])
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
    { workspaceId: 'root', path: 'C:\\work\\repo', title: 'repo', sessionIds: ['root-idle', 'root-done', 'root-arch'] },
    { workspaceId: 'api', path: 'C:\\work\\repo\\api', title: 'api', sessionIds: ['a-warn', 'a-run', 'a-dup', 'a-dup'] },
    { workspaceId: 'web', path: 'C:\\work\\repo\\web', title: 'web', sessionIds: ['b-sub', 'b-blank'] },
    { workspaceId: 'v2', path: 'C:\\work\\repo\\api\\v2', title: 'v2', sessionIds: ['g-error', 'g-run'] },
    { workspaceId: 'other', path: 'D:\\other', title: 'other', sessionIds: ['o-run'] },
  ]
  const byId = {
    'root-idle': summary({ title: 'Root idle' }),
    'root-done': summary({ title: 'Root unread' }),
    'root-arch': summary({ title: 'Root archived' }),
    'a-warn': summary({ title: 'API waiting' }),
    'a-run': summary({ title: 'API running' }),
    'a-dup': summary({ title: 'API duplicate' }),
    'b-sub': summary({ origin: 'subagent', title: 'Subagent' }),
    'b-blank': summary({ blank: true, title: 'Blank' }),
    'g-error': summary({ title: 'V2 failed' }),
    'g-run': summary({ title: 'V2 running' }),
    'o-run': summary({ title: 'Other running' }),
    'stray-run': summary({ title: 'Stray running' }),
    'stray-arch': summary({ title: 'Stray archived' }),
  }
  const statuses = new Map([
    ['root-idle', {}],
    ['root-done', { completionUnread: true }],
    ['root-arch', { completionUnread: true }],
    ['a-warn', { pendingInteraction: { kind: 'approval' }, running: true, completionUnread: true }],
    ['a-run', { running: true }],
    ['a-dup', { running: true }],
    ['b-sub', { running: true }],
    ['b-blank', { running: true }],
    ['g-error', { completionUnread: true, completionFailed: true }],
    ['g-run', { running: true }],
    ['o-run', { running: true }],
    ['stray-run', { running: true }],
    ['stray-arch', { completionUnread: true }],
  ])
  return {
    workspaces,
    sessions: {
      ids: [
        'root-idle', 'root-done', 'root-arch',
        'a-warn', 'a-run', 'a-dup',
        'b-sub', 'b-blank',
        'g-error', 'g-run', 'o-run',
        'stray-run', 'stray-arch',
      ],
      byId,
    },
    statuses,
    archivedSessionIds: ['root-arch', 'stray-arch'],
  }
}

test('orderedListedSessionIds follows the sidebar order in every grouping', () => {
  const input = fixture()
  assert.deepEqual(orderedListedSessionIds(input, 'tree'), [
    'g-error', 'g-run', 'a-warn', 'a-run', 'a-dup',
    'root-idle', 'root-done', 'o-run', 'stray-run',
  ])
  assert.deepEqual(orderedListedSessionIds(input, 'flat'), [
    'root-idle', 'root-done', 'a-warn', 'a-run', 'a-dup',
    'g-error', 'g-run', 'o-run', 'stray-run',
  ])
  assert.deepEqual(orderedListedSessionIds(input, null), [
    'root-idle', 'root-done', 'a-warn', 'a-run', 'a-dup',
    'g-error', 'g-run', 'o-run', 'stray-run',
  ])
})

test('collectSessionTriage counts failed unread completions separately from unread', () => {
  const triage = collectSessionTriage(fixture(), 'tree')
  assert.deepEqual(triage.counts, { warning: 1, ongoing: 5, unread: 1, failed: 1 })
  assert.deepEqual(triage.lists.warning, ['a-warn'])
  assert.deepEqual(triage.lists.ongoing, ['g-run', 'a-run', 'a-dup', 'o-run', 'stray-run'])
  assert.deepEqual(triage.lists.unread, ['root-done'])
  assert.deepEqual(triage.lists.failed, ['g-error'])
  assert.deepEqual(collectSessionTriage({}, 'tree').counts, { warning: 0, ongoing: 0, unread: 0, failed: 0 })
})

test('deletingSessionIds are omitted from triage ordering and counts', () => {
  const input = {
    ...fixture(),
    deletingSessionIds: ['a-warn', 'g-error', 'stray-run'],
  }
  assert.deepEqual(orderedListedSessionIds(input, 'tree'), [
    'g-run', 'a-run', 'a-dup', 'root-idle', 'root-done', 'o-run',
  ])
  const triage = collectSessionTriage(input, 'tree')
  assert.deepEqual(triage.counts, { warning: 0, ongoing: 4, unread: 1, failed: 0 })
  assert.deepEqual(triage.lists.warning, [])
  assert.deepEqual(triage.lists.failed, [])
  assert.deepEqual(triage.lists.ongoing, ['g-run', 'a-run', 'a-dup', 'o-run'])
})

test('nextTriageTarget cycles after the last jump or the active Session', () => {
  const triage = collectSessionTriage(fixture(), 'tree')
  assert.equal(nextTriageTarget(triage, 'warning'), 'a-warn')
  assert.equal(nextTriageTarget(triage, 'warning', { lastJumpId: 'a-warn' }), 'a-warn')
  assert.equal(nextTriageTarget(triage, 'ongoing', { activeSessionId: 'a-run' }), 'a-dup')
  assert.equal(nextTriageTarget(triage, 'ongoing', { lastJumpId: 'stray-run' }), 'g-run')
  assert.equal(nextTriageTarget(triage, 'ongoing', { lastJumpId: 'gone', activeSessionId: 'gone' }), 'g-run')
  assert.equal(nextTriageTarget(triage, 'unread'), 'root-done')
  assert.equal(nextTriageTarget(triage, 'failed'), 'g-error')
  assert.equal(nextTriageTarget(triage, 'failed', { lastJumpId: 'g-error' }), 'g-error')
  assert.equal(nextTriageTarget({ lists: { warning: [], ongoing: [], unread: [], failed: [] } }, 'warning'), null)
  assert.equal(nextTriageTarget(null, 'warning'), null)
  assert.deepEqual(TRIAGE_STATUSES, ['warning', 'ongoing', 'unread', 'failed'])
  assert.deepEqual(TRIAGE_SHORTCUT_ORDER, ['warning', 'failed', 'unread', 'ongoing'])
})

test('sessionTriageStyles scopes the static ink strip and its guarded inks', () => {
  const css = sessionTriageStyles()
  assert.ok(css.includes(`[${TRIAGE_ATTR}]`))
  assert.ok(css.includes('order: -1'))
  assert.ok(css.includes('--everforest-triage-warning'))
  assert.ok(css.includes('--everforest-triage-ongoing'))
  assert.ok(css.includes('--everforest-triage-error'))
  assert.ok(css.includes('--everforest-triage-done'))
  assert.ok(css.includes('--everforest-triage-ink-warning'))
  assert.ok(css.includes('--everforest-triage-ink-error'))
  assert.ok(css.includes('--everforest-triage-line'))
  assert.ok(css.includes('.ef-triage-chip-active::after'))
  assert.ok(css.includes('[data-sidebar-scrollport]'))
  assert.ok(css.includes('var(--everforest-triage-line)'))
  assert.equal(css.includes('@keyframes'), false)
  assert.equal(css.includes('animation'), false)
  assert.equal(css.includes('.ef-triage-mark'), false)
  assert.equal(css.includes('.ef-triage-sep'), false)
  assert.equal(css.includes('rotate(360deg)'), false)
})

test('sessionTriageRoles keep the status inks legible on every sidebar', () => {
  const roles = sessionTriageRoles()
  assert.deepEqual(Object.keys(roles).sort(), [
    'dark-hard', 'dark-medium', 'dark-soft', 'light-hard', 'light-medium', 'light-soft',
  ])
  for (const [variant, role] of Object.entries(roles)) {
    for (const key of ['warning', 'ongoing', 'done', 'error']) {
      const ratio = contrastRatio(role.ink[key], role.surface)
      const floor = variant.startsWith('light-') && key !== 'error' ? 3 : 4.5
      assert.ok(ratio >= floor, `${variant}.${key}: ink on sidebar = ${ratio.toFixed(2)} < ${floor}`)
      assert.match(role.idleLabel[key], /^#[0-9a-f]{8}$/)
      assert.match(role.idleCount[key], /^#[0-9a-f]{8}$/)
      assert.match(role.hover[key], /^#[0-9a-f]{8}$/)
    }
    assert.match(role.line, /^#[0-9a-f]{8}$/)
  }
})

function createSidebarDom ({ groupBy = 'workspace-tree' } = {}) {
  const dom = createFakeDom()
  const { document, window } = dom
  document.documentElement.lang = 'zh-CN'
  const scrollport = document.createElement('div')
  scrollport.setAttribute('data-sidebar-scrollport', '')
  document.body.appendChild(scrollport)
  const root = document.createElement('div')
  scrollport.appendChild(root)
  const header = document.createElement('div')
  header.setAttribute('data-sidebar-workspace-header', '')
  root.appendChild(header)
  const listArea = document.createElement('div')
  listArea.setAttribute('data-sidebar-list-area', '')
  root.appendChild(listArea)
  return { dom, document, window, scrollport, root, header, listArea, storage: fakeStorage(groupBy) }
}

test('installSessionTriage mounts the bar, renders counts and stays visible when idle', () => {
  const { document, window, root, storage } = createSidebarDom()
  const opened = []
  const controller = installSessionTriage({
    document,
    window,
    storage,
    openSession: (sessionId) => { opened.push(sessionId); return true },
  })
  controller.update(fixture())
  const bar = root.children.find((child) => child.getAttribute(TRIAGE_ATTR) !== null)
  assert.ok(bar, 'the triage bar must be appended to the Workspace browser root')
  assert.equal(root.children.at(-1), bar, 'the bar is appended last and ordered first by CSS')
  assert.equal(bar.getAttribute('hidden'), null)
  assert.equal(bar.getAttribute('aria-keyshortcuts'), null)
  assert.equal(bar.getAttribute('aria-label'), '会话状态跳转')
  const buttons = bar.querySelectorAll(`[${TRIAGE_JUMP_ATTR}]`)
  assert.deepEqual(buttons.map((button) => button.getAttribute(TRIAGE_JUMP_ATTR)), ['warning', 'ongoing', 'unread', 'failed'])
  assert.deepEqual(buttons.map((button) => button.children[1].textContent), ['1', '5', '1', '1'])
  assert.deepEqual(buttons.map((button) => button.children[0].textContent), ['待确认', '运行中', '已完成', '已失败'])
  assert.equal(buttons.every((button) => button.children.length === 2), true)
  assert.equal(buttons.every((button) => button.className.split(' ').includes('ef-triage-chip-active')), true)
  assert.equal(buttons.every((button) => button.children[0].className === 'ef-triage-label'), true)
  assert.equal(buttons.every((button) => button.children[1].className === 'ef-triage-count'), true)
  assert.ok(bar.children[0].className.split(' ').includes('ef-triage-bar-4'))
  assert.equal(buttons.every((button) => button.disabled === false), true)

  // All-zero statuses keep the bar visible with 0 counts.
  const idle = { ...fixture(), statuses: new Map() }
  controller.update(idle)
  assert.equal(bar.getAttribute('hidden'), null)
  const idleButtons = bar.querySelectorAll(`[${TRIAGE_JUMP_ATTR}]`)
  assert.deepEqual(idleButtons.map((button) => button.getAttribute(TRIAGE_JUMP_ATTR)), ['warning', 'ongoing', 'unread'])
  assert.deepEqual(idleButtons.map((button) => button.children[1].textContent), ['0', '0', '0'])
  assert.deepEqual(idleButtons.map((button) => button.disabled), [true, true, true])
  assert.equal(idleButtons.some((button) => button.className.split(' ').includes('ef-triage-chip-active')), false)
  assert.equal(bar.children[0].className.split(' ').includes('ef-triage-bar-4'), false)
  controller.update(fixture())
  assert.equal(bar.getAttribute('hidden'), null)

  // A single warning disables the two empty chips.
  const onlyWarning = fixture()
  onlyWarning.statuses = new Map([['a-warn', { pendingInteraction: { kind: 'approval' } }]])
  controller.update(onlyWarning)
  const updated = bar.querySelectorAll(`[${TRIAGE_JUMP_ATTR}]`)
  assert.deepEqual(updated.map((button) => button.getAttribute(TRIAGE_JUMP_ATTR)), ['warning', 'ongoing', 'unread'])
  assert.deepEqual(updated.map((button) => button.disabled), [false, true, true])
  assert.deepEqual(updated.map((button) => button.children[1].textContent), ['1', '0', '0'])
  assert.equal(updated[0].className.split(' ').includes('ef-triage-chip-active'), true)
  assert.equal(updated[1].className.split(' ').includes('ef-triage-chip-active'), false)

  // The failed chip is rendered only while at least one failed Session exists.
  const onlyFailed = fixture()
  onlyFailed.statuses = new Map([['g-error', { completionUnread: true, completionFailed: true }]])
  controller.update(onlyFailed)
  assert.equal(bar.getAttribute('hidden'), null)
  const failing = bar.querySelectorAll(`[${TRIAGE_JUMP_ATTR}]`)
  assert.deepEqual(failing.map((button) => button.getAttribute(TRIAGE_JUMP_ATTR)), ['warning', 'ongoing', 'unread', 'failed'])
  assert.deepEqual(failing.map((button) => button.children[1].textContent), ['0', '0', '0', '1'])
  assert.deepEqual(failing.map((button) => button.disabled), [true, true, true, false])
  assert.equal(failing[3].className.split(' ').includes('ef-triage-chip-active'), true)
  assert.equal(bar.children[0].className.split(' ').includes('ef-triage-bar-4'), true)
  controller.dispose()
  assert.equal(root.children.includes(bar), false)
})

test('installSessionTriage jumps by click with cycling', () => {
  const { document, window, root, storage } = createSidebarDom()
  const opened = []
  const controller = installSessionTriage({
    document,
    window,
    storage,
    openSession: (sessionId) => { opened.push(sessionId); return true },
  })
  controller.update(fixture())
  const bar = root.children.find((child) => child.getAttribute(TRIAGE_ATTR) !== null)
  const buttons = bar.querySelectorAll(`[${TRIAGE_JUMP_ATTR}]`)
  buttons[0].click()
  assert.deepEqual(opened, ['a-warn'])
  buttons[1].click()
  assert.deepEqual(opened, ['a-warn', 'g-run'])
  buttons[1].click()
  assert.deepEqual(opened, ['a-warn', 'g-run', 'a-run'])
  assert.equal(controller.jump('unread'), true)
  assert.equal(opened.at(-1), 'root-done')
  assert.equal(controller.jump('failed'), true)
  assert.equal(opened.at(-1), 'g-error')
  assert.equal(controller.jump('warning'), true)
  assert.equal(opened.at(-1), 'a-warn')
  assert.equal(controller.jump('nope'), false)
  controller.dispose()
})

test('Alt+] no longer jumps or prevents the default', () => {
  const { dom, document, window, root, storage } = createSidebarDom()
  const opened = []
  const controller = installSessionTriage({
    document,
    window,
    storage,
    openSession: (sessionId) => { opened.push(sessionId); return true },
  })
  controller.update(fixture())
  const event = dom.makeEvent('keydown', { altKey: true, key: ']', code: 'BracketRight' })
  window.dispatchEvent(event)
  assert.equal(event.defaultPrevented, false)
  assert.equal(opened.length, 0)
  // A click still jumps.
  const bar = root.children.find((child) => child.getAttribute(TRIAGE_ATTR) !== null)
  assert.equal(bar.getAttribute('aria-keyshortcuts'), null)
  bar.querySelectorAll(`[${TRIAGE_JUMP_ATTR}]`)[0].click()
  assert.deepEqual(opened, ['a-warn'])
  controller.dispose()
})

test('a jump opens the Session, expands folded Workspace ancestors and reveals its row', () => {
  const { dom, document, window, listArea, storage } = createSidebarDom()
  const opened = []
  const sessionRow = dom.appendSessionRow(listArea, 'a-run')
  // The sidebar starts fully folded: root -> api -> session row.
  const rootRow = dom.appendWorkspaceRow(listArea, { workspaceId: 'root', expanded: false })
  let apiRow = null
  rootRow.addEventListener('click', () => {
    rootRow.setAttribute('aria-expanded', 'true')
    if (apiRow === null) {
      apiRow = dom.appendWorkspaceRow(listArea, { workspaceId: 'api', expanded: false })
      apiRow.addEventListener('click', () => {
        apiRow.setAttribute('aria-expanded', 'true')
        listArea.appendChild(sessionRow)
      })
    }
  })
  const input = {
    workspaces: [
      { workspaceId: 'root', path: 'C:\\work\\repo', sessionIds: [] },
      { workspaceId: 'api', path: 'C:\\work\\repo\\api', sessionIds: ['a-run'] },
    ],
    sessions: { ids: ['a-run'], byId: { 'a-run': summary({ title: 'API running' }) } },
    statuses: new Map([['a-run', { running: true }]]),
    archivedSessionIds: [],
  }
  const controller = installSessionTriage({
    document,
    window,
    storage,
    openSession: (sessionId) => { opened.push(sessionId); return true },
  })
  controller.update(input)
  assert.equal(controller.jump('ongoing'), true)
  assert.deepEqual(opened, ['a-run'])
  dom.flushFrames(12)
  assert.equal(rootRow.getAttribute('aria-expanded'), 'true')
  assert.notEqual(apiRow, null)
  assert.equal(apiRow.getAttribute('aria-expanded'), 'true')
  assert.equal(listArea.children.includes(sessionRow), true)
  assert.equal(sessionRow.scrollIntoViewCalls.length, 1)
  assert.deepEqual(sessionRow.scrollIntoViewCalls[0], { block: 'nearest' })
  controller.dispose()
})

test('a folded row that refuses to expand is clicked only once', () => {
  const { dom, document, window, listArea, storage } = createSidebarDom()
  let clicks = 0
  const rootRow = dom.appendWorkspaceRow(listArea, { workspaceId: 'root', expanded: false })
  rootRow.addEventListener('click', () => { clicks += 1 })
  const controller = installSessionTriage({
    document,
    window,
    storage,
    openSession: () => true,
  })
  const input = {
    workspaces: [{ workspaceId: 'root', path: 'C:\\work\\repo', sessionIds: ['a-run'] }],
    sessions: { ids: ['a-run'], byId: { 'a-run': summary({ title: 'Root running' }) } },
    statuses: new Map([['a-run', { running: true }]]),
    archivedSessionIds: [],
  }
  controller.update(input)
  controller.jump('ongoing')
  dom.flushFrames(80)
  assert.equal(clicks, 1, 'the revealer must not hammer a row that stays folded')
  controller.dispose()
})

test('without uiWorkspace the revealer falls back to clicking the session row', () => {
  const { dom, document, window, listArea, storage } = createSidebarDom()
  const clicked = []
  const sessionRow = dom.appendSessionRow(listArea, 'a-run')
  sessionRow.addEventListener('click', () => clicked.push('a-run'))
  const controller = installSessionTriage({
    document,
    window,
    storage,
    openSession: () => false,
  })
  const input = {
    workspaces: [{ workspaceId: 'api', path: 'C:\\work\\repo\\api', sessionIds: ['a-run'] }],
    sessions: { ids: ['a-run'], byId: { 'a-run': summary({ title: 'API running' }) } },
    statuses: new Map([['a-run', { running: true }]]),
    archivedSessionIds: [],
  }
  controller.update(input)
  controller.jump('ongoing')
  dom.flushFrames(12)
  assert.deepEqual(clicked, ['a-run'])
  assert.equal(sessionRow.scrollIntoViewCalls.length, 1)
  controller.dispose()
})

test('installSessionTriage localizes chips and tooltips across all 8 DSH languages and updates live', () => {
  const { document, window, root, storage } = createSidebarDom()
  let overrideLocale = null
  const controller = installSessionTriage({
    document,
    window,
    storage,
    openSession: () => true,
    getLocale: () => overrideLocale,
  })
  controller.update(fixture())
  const bar = root.children.find((child) => child.getAttribute(TRIAGE_ATTR) !== null)
  const cases = [
    ['ja', 'セッション状態ジャンプ', ['確認待ち', '実行中', '完了', '失敗'], '次の確認待ちセッションへ移動（1 件）'],
    ['es', 'Saltos de estado de sesión', ['En espera', 'En curso', 'Completado', 'Fallido'], 'Ir a la siguiente sesión · En espera (1)'],
    ['fr', 'Accès rapide par état', ['En attente', 'En cours', 'Terminé', 'Échec'], 'Aller à la session suivante · En attente (1)'],
    ['de', 'Sitzungsstatus-Sprungleiste', ['Wartend', 'Läuft', 'Fertig', 'Fehler'], 'Zur nächsten Sitzung springen · Wartend (1)'],
    ['ru', 'Переход по статусам сессий', ['Ожидает', 'В работе', 'Готово', 'Ошибка'], 'Перейти к следующей сессии · Ожидает (1)'],
    ['pt-BR', 'Atalhos de status da sessão', ['Aguardando', 'Em curso', 'Concluído', 'Falhou'], 'Ir para a próxima sessão · Aguardando (1)'],
    ['ko', 'Session status jumps', ['Waiting', 'Running', 'Completed', 'Failed'], 'Jump to the next waiting session (1)'],
  ]
  for (const [lang, groupLabel, chips, firstTitle] of cases) {
    document.documentElement.lang = lang
    controller.refresh()
    assert.equal(bar.getAttribute('aria-label'), groupLabel, lang)
    const buttons = bar.querySelectorAll(`[${TRIAGE_JUMP_ATTR}]`)
    assert.deepEqual(buttons.map((button) => button.children[0].textContent), chips, lang)
    assert.equal(buttons[0].title, firstTitle, lang)
  }

  // `getLocale` takes precedence over `<html lang>` so `locale/change` updates immediately.
  document.documentElement.lang = 'zh-CN'
  overrideLocale = 'de'
  controller.refresh()
  assert.equal(bar.getAttribute('aria-label'), 'Sitzungsstatus-Sprungleiste')
  assert.deepEqual(
    bar.querySelectorAll(`[${TRIAGE_JUMP_ATTR}]`).map((button) => button.children[0].textContent),
    ['Wartend', 'Läuft', 'Fertig', 'Fehler'],
  )
  controller.dispose()
})

