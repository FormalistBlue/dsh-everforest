import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createFakeDom } from './support/fake-dom.mjs'
import {
  PREVIEW_ATTR,
  PREVIEW_CLOSE_DELAY,
  PREVIEW_GAP,
  PREVIEW_ITEM_ATTR,
  PREVIEW_OPEN_ATTR,
  PREVIEW_SPIN,
  PREVIEW_WIDTH,
  installWorkspacePreview,
  workspacePreviewStyles,
} from '../src/workspace-preview.js'
import {
  WORKSPACE_METRICS_ATTR,
  WORKSPACE_PREVIEW_ATTR,
  WORKSPACE_TRAY_ATTR,
  workspacePreviewItems,
} from '../src/workspace-tree.js'

function fakeStorage (groupBy = 'workspace-tree') {
  const map = new Map([['dsh.workspace.view.v5', JSON.stringify({ groupBy })]])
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
    { workspaceId: 'api', path: 'C:\\work\\repo\\api', title: 'api', sessionIds: ['a-warn', 'a-run', 'a-dup'] },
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
    ['a-warn', { pendingInteraction: { kind: 'approval' } }],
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
    sessions: { ids: Object.keys(byId), byId },
    statuses,
    archivedSessionIds: ['root-arch', 'stray-arch'],
  }
}

test('workspacePreviewItems lists one subtree by status priority', () => {
  const input = fixture()
  const items = workspacePreviewItems(input, 'root', { nested: true })
  assert.deepEqual(items.map((item) => item.sessionId), ['a-warn', 'g-run', 'a-run', 'a-dup', 'g-error', 'root-done'])
  assert.deepEqual(items.map((item) => item.state), ['warning', 'ongoing', 'ongoing', 'ongoing', 'error', 'done'])
  assert.deepEqual(
    items.map((item) => [item.title, item.workspaceTitle]),
    [
      ['API waiting', 'api'],
      ['V2 running', 'v2'],
      ['API running', 'api'],
      ['API duplicate', 'api'],
      ['V2 failed', 'v2'],
      ['Root unread', 'repo'],
    ],
  )
  assert.deepEqual(workspacePreviewItems(input, 'api', { nested: true }).map((item) => item.sessionId), ['a-warn', 'g-run', 'a-run', 'a-dup', 'g-error'])
  // Flat Workspace grouping previews only the Workspace's own Sessions.
  assert.deepEqual(workspacePreviewItems(input, 'root', { nested: false }).map((item) => item.sessionId), ['root-done'])
  assert.deepEqual(workspacePreviewItems(input, 'other', { nested: true }).map((item) => item.sessionId), ['o-run'])
  assert.deepEqual(workspacePreviewItems(input, 'missing', { nested: true }), [])
  // Archived, subagent, blank and idle Sessions never enter the preview.
  assert.equal(workspacePreviewItems(input, 'web', { nested: true }).length, 0)
  // Deleting Sessions (DSH 0.4.1-alpha.2+) are excluded alongside archived ones.
  const withDeleting = { ...input, deletingSessionIds: ['a-warn', 'g-error', 'root-done'] }
  assert.deepEqual(
    workspacePreviewItems(withDeleting, 'root', { nested: true }).map((item) => item.sessionId),
    ['g-run', 'a-run', 'a-dup'],
  )
  assert.deepEqual(workspacePreviewItems(withDeleting, 'root', { nested: false }), [])
})

test('workspacePreviewItems falls back from title to displayTitle to id', () => {
  const input = {
    workspaces: [{ workspaceId: 'api', path: 'C:\\work\\repo\\api', sessionIds: ['fallback', 'bare'] }],
    sessions: {
      ids: ['fallback', 'bare'],
      byId: {
        fallback: summary({ title: '  ', displayTitle: 'api-fallback' }),
        bare: summary({ displayTitle: '' }),
      },
    },
    statuses: new Map([['fallback', { running: true }], ['bare', { running: true }]]),
    archivedSessionIds: [],
  }
  const items = workspacePreviewItems(input, 'api', { nested: false })
  assert.deepEqual(items.map((item) => item.title), ['api-fallback', 'bare'])
  assert.equal(items[0].workspaceTitle, 'C:\\work\\repo\\api')
})

test('workspacePreviewStyles defines the floating card, marks and reduced motion', () => {
  const css = workspacePreviewStyles()
  assert.ok(css.includes(`[${PREVIEW_ATTR}]`))
  assert.ok(css.includes('.ef-preview-open'))
  assert.ok(css.includes(PREVIEW_OPEN_ATTR))
  assert.ok(css.includes('hoverContent'))
  assert.ok(css.includes('position: fixed'))
  assert.ok(css.includes(`width: ${PREVIEW_WIDTH}px`))
  assert.ok(css.includes('--dsw-alias-hovercard-bg'))
  assert.ok(css.includes('--everforest-wt-island-warning'))
  assert.ok(css.includes('--dsw-alias-state-success-primary'))
  assert.ok(css.includes(PREVIEW_SPIN))
  assert.ok(css.includes('prefers-reduced-motion: reduce'))
})

function createPreviewDom ({ groupBy = 'workspace-tree', expanded = false } = {}) {
  const dom = createFakeDom()
  const { document, window } = dom
  document.documentElement.lang = 'zh-CN'
  const tree = document.createElement('div')
  document.body.appendChild(tree)
  const rootRow = dom.appendWorkspaceRow(tree, { workspaceId: 'root', expanded })
  rootRow.setAttribute(WORKSPACE_TRAY_ATTR, '')
  const island = document.createElement('span')
  island.setAttribute(WORKSPACE_METRICS_ATTR, 'warning:1')
  island.rect = { left: 200, top: 100, right: 240, bottom: 120, width: 40, height: 20 }
  rootRow.appendChild(island)
  const state = { rowClicks: 0, opened: [] }
  rootRow.addEventListener('click', () => {
    state.rowClicks += 1
    rootRow.setAttribute('aria-expanded', 'true')
  })
  const storage = fakeStorage(groupBy)
  const controller = installWorkspacePreview({
    document,
    window,
    storage,
    openSession: (sessionId) => { state.opened.push(sessionId); return true },
  })
  controller.update(fixture())
  const popover = document.body.children.find((child) => child.getAttribute(PREVIEW_ATTR) !== null)
  return { dom, document, window, rootRow, island, popover, controller, state, storage }
}

test('hovering or clicking the tray opens the preview and navigates to a Session', () => {
  const { dom, document, window, rootRow, island, popover, controller, state } = createPreviewDom()
  assert.ok(popover, 'the preview card must be appended to <body>')
  assert.equal(document.documentElement.getAttribute(WORKSPACE_PREVIEW_ATTR), 'on')
  assert.equal(popover.classList.contains('ef-preview-open'), false)
  assert.equal(popover.getAttribute('aria-hidden'), 'true')

  const over = dom.makeEvent('pointerover', { relatedTarget: document.body })
  island.dispatchEvent(over)
  assert.equal(over._stopped, true, 'the tray hover stays out of DSH row handlers')
  assert.equal(popover.classList.contains('ef-preview-open'), true)
  assert.equal(popover.getAttribute('aria-hidden'), null)
  assert.equal(document.documentElement.getAttribute(PREVIEW_OPEN_ATTR), 'on')
  island.click()
  assert.equal(state.rowClicks, 0, 'clicking the tray opens the preview, not the row toggle')
  assert.equal(rootRow.getAttribute('aria-expanded'), 'false')

  // Position: to the right of the tray, top-aligned, with a viewport margin.
  assert.equal(popover.style.left, `${240 + PREVIEW_GAP}px`)
  assert.equal(popover.style.top, `${100 - 6}px`)
  // A tray near the right edge flips the card to its left.
  island.rect = { left: 1160, top: 700, right: 1200, bottom: 720, width: 40, height: 20 }
  const again = dom.makeEvent('pointerover', { relatedTarget: rootRow })
  island.dispatchEvent(again)
  assert.equal(popover.style.left, `${1160 - PREVIEW_WIDTH - PREVIEW_GAP}px`)
  assert.equal(popover.style.top, `${800 - 120 - PREVIEW_GAP}px`)

  const header = popover.children[0]
  assert.equal(header.children[0].textContent, 'repo')
  assert.equal(header.children[1].textContent, '6 个会话')
  const items = popover.querySelectorAll(`[${PREVIEW_ITEM_ATTR}]`)
  assert.deepEqual(items.map((item) => item.getAttribute(PREVIEW_ITEM_ATTR)), ['a-warn', 'g-run', 'a-run', 'a-dup', 'g-error', 'root-done'])
  assert.equal(items[0].children[1].children[0].textContent, 'API waiting')
  assert.equal(items[0].children[1].children[1].textContent, 'api · 待确认')
  assert.ok(items[0].children[0].className.includes('ef-preview-mark-warning'))
  assert.ok(items[1].children[0].className.includes('ef-preview-mark-ongoing'))
  assert.equal(items[0].children[2].textContent, '跳转 →')

  // Choosing a Session closes the card and opens it through uiWorkspace; its
  // folded Workspace chain is expanded on the following animation frame.
  items[0].click()
  assert.deepEqual(state.opened, ['a-warn'])
  assert.equal(popover.classList.contains('ef-preview-open'), false)
  assert.equal(document.documentElement.getAttribute(PREVIEW_OPEN_ATTR), null)
  dom.flushFrames(8)
  assert.equal(state.rowClicks, 1, 'the revealer expands the folded Workspace row')
  controller.dispose()
})

test('the preview closes on pointer leave, Escape and outside click, and stays open over the card', () => {
  const { dom, document, window, popover, island, controller } = createPreviewDom()
  island.dispatchEvent(dom.makeEvent('pointerover', { relatedTarget: document.body }))
  assert.equal(popover.classList.contains('ef-preview-open'), true)
  // Leaving the tray for the card keeps it open.
  island.dispatchEvent(dom.makeEvent('pointerout', { relatedTarget: popover }))
  assert.equal(dom.flushTimers(), 0)
  assert.equal(popover.classList.contains('ef-preview-open'), true)
  // Leaving the card for the page schedules the grace close.
  popover.dispatchEvent(dom.makeEvent('pointerout', { relatedTarget: document.body }))
  assert.equal(dom.flushTimers(), 1)
  assert.equal(popover.classList.contains('ef-preview-open'), false)
  assert.equal(PREVIEW_CLOSE_DELAY > 0, true)

  // Escape closes.
  island.dispatchEvent(dom.makeEvent('pointerover', { relatedTarget: document.body }))
  assert.equal(popover.classList.contains('ef-preview-open'), true)
  window.dispatchEvent(dom.makeEvent('keydown', { key: 'Escape' }))
  assert.equal(popover.classList.contains('ef-preview-open'), false)

  // An outside click closes; a click on another element still reaches it.
  island.dispatchEvent(dom.makeEvent('pointerover', { relatedTarget: document.body }))
  const outside = document.createElement('button')
  document.body.appendChild(outside)
  let clicked = 0
  outside.addEventListener('click', () => { clicked += 1 })
  outside.click()
  assert.equal(clicked, 1)
  assert.equal(popover.classList.contains('ef-preview-open'), false)
  controller.dispose()
})

test('the preview closes when its statuses disappear and flat mode lists own Sessions only', () => {
  const flat = createPreviewDom({ groupBy: 'workspace' })
  flat.island.dispatchEvent(flat.dom.makeEvent('pointerover', { relatedTarget: flat.document.body }))
  const flatItems = flat.popover.querySelectorAll(`[${PREVIEW_ITEM_ATTR}]`)
  assert.deepEqual(flatItems.map((item) => item.getAttribute(PREVIEW_ITEM_ATTR)), ['root-done'])
  flat.controller.dispose()

  const dom = createPreviewDom()
  dom.island.dispatchEvent(dom.dom.makeEvent('pointerover', { relatedTarget: dom.document.body }))
  assert.equal(dom.popover.classList.contains('ef-preview-open'), true)
  dom.controller.update({ ...fixture(), statuses: new Map() })
  assert.equal(dom.popover.classList.contains('ef-preview-open'), false)
  // With nothing to preview a new hover never opens an empty card.
  dom.island.dispatchEvent(dom.dom.makeEvent('pointerover', { relatedTarget: dom.document.body }))
  assert.equal(dom.popover.classList.contains('ef-preview-open'), false)
  dom.controller.dispose()
})

test('expanded leaf and flat trays preview without collapsing their row', () => {
  const expanded = createPreviewDom({ expanded: true })
  expanded.island.dispatchEvent(expanded.dom.makeEvent('pointerover', { relatedTarget: expanded.document.body }))
  assert.equal(expanded.popover.classList.contains('ef-preview-open'), true)
  expanded.island.click()
  assert.equal(expanded.state.rowClicks, 0, 'clicking the tray never reaches the row toggle')
  assert.equal(expanded.rootRow.getAttribute('aria-expanded'), 'true')
  expanded.controller.dispose()

  const flat = createPreviewDom({ groupBy: 'workspace', expanded: true })
  flat.island.dispatchEvent(flat.dom.makeEvent('pointerover', { relatedTarget: flat.document.body }))
  assert.equal(flat.popover.classList.contains('ef-preview-open'), true)
  flat.island.click()
  assert.equal(flat.state.rowClicks, 0)
  flat.controller.dispose()
})

test('the preview closes when its tray is hidden while the metrics node stays in the DOM', () => {
  const { dom, document, rootRow, island, popover, controller } = createPreviewDom()
  island.dispatchEvent(dom.makeEvent('pointerover', { relatedTarget: document.body }))
  assert.equal(popover.classList.contains('ef-preview-open'), true)
  rootRow.removeAttribute(WORKSPACE_TRAY_ATTR)
  controller.refresh()
  assert.equal(popover.classList.contains('ef-preview-open'), false)
  // The hidden metrics node is inert: no hover card, and the click falls
  // through to the row toggle.
  island.dispatchEvent(dom.makeEvent('pointerover', { relatedTarget: document.body }))
  assert.equal(popover.classList.contains('ef-preview-open'), false)
  island.click()
  assert.equal(rootRow.getAttribute('aria-expanded'), 'true')
  controller.dispose()
})

test('grouping switches take effect on the next hover without a service update', () => {
  const flat = createPreviewDom({ groupBy: 'workspace' })
  flat.storage.setItem('dsh.workspace.view.v5', JSON.stringify({ groupBy: 'workspace-tree' }))
  flat.island.dispatchEvent(flat.dom.makeEvent('pointerover', { relatedTarget: flat.document.body }))
  assert.equal(flat.popover.querySelectorAll(`[${PREVIEW_ITEM_ATTR}]`).length, 6)
  flat.controller.dispose()

  const tree = createPreviewDom({ groupBy: 'workspace-tree' })
  tree.island.dispatchEvent(tree.dom.makeEvent('pointerover', { relatedTarget: tree.document.body }))
  assert.equal(tree.popover.querySelectorAll(`[${PREVIEW_ITEM_ATTR}]`).length, 6)
  tree.storage.setItem('dsh.workspace.view.v5', JSON.stringify({ groupBy: 'workspace' }))
  tree.controller.refresh()
  assert.deepEqual(
    tree.popover.querySelectorAll(`[${PREVIEW_ITEM_ATTR}]`).map((item) => item.getAttribute(PREVIEW_ITEM_ATTR)),
    ['root-done'],
  )
  tree.controller.dispose()
})

test('a grouping switch also updates the revealer before jumping', () => {
  const flat = createPreviewDom({ groupBy: 'workspace' })
  flat.storage.setItem('dsh.workspace.view.v5', JSON.stringify({ groupBy: 'workspace-tree' }))
  flat.island.dispatchEvent(flat.dom.makeEvent('pointerover', { relatedTarget: flat.document.body }))
  const item = flat.popover
    .querySelectorAll(`[${PREVIEW_ITEM_ATTR}]`)
    .find((node) => node.getAttribute(PREVIEW_ITEM_ATTR) === 'a-warn')
  assert.ok(item)
  item.click()
  flat.dom.flushFrames(8)
  assert.equal(flat.state.rowClicks, 1, 'tree mode expands the folded Workspace ancestor')
  assert.deepEqual(flat.state.opened, ['a-warn'])
  flat.controller.dispose()
})

test('disposing the preview removes its card, marker and listeners', () => {
  const { dom, document, popover, island, controller } = createPreviewDom()
  island.dispatchEvent(dom.makeEvent('pointerover', { relatedTarget: document.body }))
  assert.equal(popover.classList.contains('ef-preview-open'), true)
  controller.dispose()
  assert.equal(document.documentElement.getAttribute(WORKSPACE_PREVIEW_ATTR), null)
  assert.equal(document.documentElement.getAttribute(PREVIEW_OPEN_ATTR), null)
  assert.equal(document.body.children.includes(popover), false)
  island.dispatchEvent(dom.makeEvent('pointerover', { relatedTarget: document.body }))
  assert.equal(popover.classList.contains('ef-preview-open'), false)
})

test('scrolling inside the preview keeps it open, scrolling outside closes it, and closed cards stay inert', () => {
  const { dom, document, popover, island, controller } = createPreviewDom()
  assert.equal(popover.inert, true, 'closed preview starts inert so hidden buttons are not focusable')
  assert.ok(workspacePreviewStyles().includes('visibility: hidden'))

  island.dispatchEvent(dom.makeEvent('pointerover', { relatedTarget: document.body }))
  assert.equal(popover.classList.contains('ef-preview-open'), true)
  assert.equal(popover.inert, false)

  // Scrolling inside the popover (or its list) must not dismiss it.
  popover.dispatchEvent(dom.makeEvent('scroll', { bubbles: false }))
  assert.equal(popover.classList.contains('ef-preview-open'), true)
  const item = popover.querySelectorAll(`[${PREVIEW_ITEM_ATTR}]`)[0]
  assert.ok(item)
  item.dispatchEvent(dom.makeEvent('scroll', { bubbles: false }))
  assert.equal(popover.classList.contains('ef-preview-open'), true)

  // Scrolling outside the popover still closes it and restores inertness.
  document.body.dispatchEvent(dom.makeEvent('scroll', { bubbles: false }))
  assert.equal(popover.classList.contains('ef-preview-open'), false)
  assert.equal(popover.inert, true)
  controller.dispose()
})

test('English preview header uses singular "1 session" when only one item is listed', () => {
  const { dom, document, popover, island, controller } = createPreviewDom({ groupBy: 'workspace' })
  document.documentElement.lang = 'en'
  island.dispatchEvent(dom.makeEvent('pointerover', { relatedTarget: document.body }))
  assert.equal(popover.querySelectorAll(`[${PREVIEW_ITEM_ATTR}]`).length, 1)
  assert.ok(popover.textContent.includes('1 session'))
  assert.ok(!popover.textContent.includes('1 sessions'))
  controller.dispose()
})

test('workspace preview localizes header, states, jump label and plural forms across all 8 DSH languages', () => {
  const { dom, document, popover, island, controller } = createPreviewDom()
  const cases = [
    ['ja', 'ワークスペースのプレビュー', '6 件のセッション', 'api · 確認待ち', '開く →'],
    ['es', 'Vista previa del espacio de trabajo', '6 sesiones', 'api · En espera', 'Abrir →'],
    ['fr', "Aperçu de l'espace de travail", '6 sessions', 'api · En attente', 'Ouvrir →'],
    ['de', 'Vorschau des Arbeitsbereichs', '6 Sitzungen', 'api · Wartend', 'Öffnen →'],
    ['ru', 'Предпросмотр рабочего пространства', '6 сессий', 'api · Ожидает', 'Открыть →'],
    ['pt-PT', 'Prévia do espaço de trabalho', '6 sessões', 'api · Aguardando', 'Abrir →'],
    ['ko', 'Workspace preview', '6 sessions', 'api · Waiting', 'Open →'],
  ]
  island.dispatchEvent(dom.makeEvent('pointerover', { relatedTarget: document.body }))
  for (const [lang, label, countText, metaText, jumpText] of cases) {
    document.documentElement.lang = lang
    controller.refresh()
    assert.equal(popover.getAttribute('aria-label'), label, lang)
    assert.equal(popover.children[0].children[1].textContent, countText, lang)
    const first = popover.querySelectorAll(`[${PREVIEW_ITEM_ATTR}]`)[0]
    assert.equal(first.children[1].children[1].textContent, metaText, lang)
    assert.equal(first.children[2].textContent, jumpText, lang)
  }
  controller.dispose()
})

test('Russian preview header handles 1, 2-4, 5-20 and 21 session plural forms and supports live getLocale', () => {
  const dom = createFakeDom()
  const { document, window } = dom
  document.documentElement.lang = 'zh-CN'
  const tree = document.createElement('div')
  document.body.appendChild(tree)
  const rootRow = dom.appendWorkspaceRow(tree, { workspaceId: 'only', expanded: false })
  rootRow.setAttribute(WORKSPACE_TRAY_ATTR, '')
  const island = document.createElement('span')
  island.setAttribute(WORKSPACE_METRICS_ATTR, 'ongoing:1')
  island.rect = { left: 200, top: 100, right: 240, bottom: 120, width: 40, height: 20 }
  rootRow.appendChild(island)

  let activeLocale = 'ru'
  const controller = installWorkspacePreview({
    document,
    window,
    storage: fakeStorage('workspace'),
    openSession: () => true,
    getLocale: () => activeLocale,
  })
  const makeSnapshot = (n) => {
    const ids = Array.from({ length: n }, (_, index) => `s-${index + 1}`)
    return {
      workspaces: [{ workspaceId: 'only', path: 'C:\\work\\only', title: 'only', sessionIds: ids }],
      sessions: { ids, byId: Object.fromEntries(ids.map((id) => [id, summary({ title: id })])) },
      statuses: new Map(ids.map((id) => [id, { running: true }])),
      archivedSessionIds: [],
    }
  }
  const popover = document.body.children.find((child) => child.getAttribute(PREVIEW_ATTR) !== null)
  for (const [count, expected] of [[1, '1 сессия'], [2, '2 сессии'], [4, '4 сессии'], [5, '5 сессий'], [11, '11 сессий'], [21, '21 сессия']]) {
    controller.update(makeSnapshot(count))
    island.dispatchEvent(dom.makeEvent('pointerover', { relatedTarget: document.body }))
    assert.equal(popover.children[0].children[1].textContent, expected, `count=${count}`)
  }

  // Switching `getLocale` refreshes an open card live.
  activeLocale = 'de'
  controller.update(makeSnapshot(1))
  assert.equal(popover.children[0].children[1].textContent, '1 Sitzung')
  assert.equal(popover.getAttribute('aria-label'), 'Vorschau des Arbeitsbereichs')
  controller.dispose()
})
