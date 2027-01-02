// Everforest A2: hover / click preview for a Workspace's count pill.
//
// The 2026-12-31 evaluation prototype (Desktop test.html, feature A2) turns the
// Workspace row's count tray (the A1/workspace-status island appended by
// src/workspace-tree.js) into a preview trigger: hovering or clicking the tray
// opens a floating card listing every listed, status-bearing Session in that
// Workspace subtree, ordered warning > ongoing > error > done.  Choosing a row
// opens that Session through the shared revealer (uiWorkspace.openSession +
// expand folded Workspace ancestors + scroll the row into view).
//
// The tray is pointer-transparent unless this controller is mounted: the
// controller writes `data-everforest-island-preview="on"` on <html>, which the
// workspace-tree stylesheet uses to switch the tray to `pointer-events: auto`.
// Clicks on the tray are intercepted in the document capture phase so the
// Workspace row's own expand/collapse handler never sees them; clicks outside
// and Escape close the card.  Hover has a short grace period so the pointer can
// travel from the tray to the card.
//
// The controller is DOM-only and reads the same service snapshots as the
// workspace status controller, updated from `client-entry.js`.

import { LOCALES, normalizeLocaleId, resolveDocumentLocale } from './locale.js'
import {
  WORKSPACE_METRICS_ATTR,
  WORKSPACE_PREVIEW_ATTR,
  WORKSPACE_TRAY_ATTR,
  workspacePreviewItems,
  workspaceStatusMode,
} from './workspace-tree.js'
import { createSessionRevealer } from './session-triage.js'

/** The floating preview card appended to <body>. */
export const PREVIEW_ATTR = 'data-everforest-workspace-preview'

/** One session row inside the card; its value is the Session id. */
export const PREVIEW_ITEM_ATTR = 'data-everforest-preview-session'

/**
 * `<html>` marker present while the card is open.  DSH's own Workspace row
 * HoverCard opens after an 800ms dwell and would paint on top of this card at
 * the same spot; the preview stylesheet hides those cards while this marker is
 * set (and only for the lifetime of the card).
 */
export const PREVIEW_OPEN_ATTR = 'data-everforest-preview-open'

/** Card width (px); the same floor the prototype card used. */
export const PREVIEW_WIDTH = 288

/** Gap between the tray and the card, and the viewport margin (px). */
export const PREVIEW_GAP = 8

/** Grace period for moving the pointer from the tray to the card (ms). */
export const PREVIEW_CLOSE_DELAY = 160

/** Spinner keyframes for the running item in the card. */
export const PREVIEW_SPIN = 'everforest-preview-spin'

/** State names for one shipped locale, kept in sync with `src/locale.js`. */
function previewStates (id) {
  const dict = LOCALES[id] ?? LOCALES.en
  return Object.freeze({
    warning: dict['status.warning'],
    ongoing: dict['status.ongoing'],
    error: dict['status.failed'],
    done: dict['status.unread'],
  })
}

/** Russian three-form pluralization for "сессия". */
function formatRussianSessionCount (n) {
  const abs = Math.abs(n)
  const mod10 = abs % 10
  const mod100 = abs % 100
  if (mod10 === 1 && mod100 !== 11) return `${n} сессия`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} сессии`
  return `${n} сессий`
}

const PREVIEW_COPY = Object.freeze({
  zh: Object.freeze({
    label: '工作区预览',
    jump: '跳转 →',
    count: (n) => `${n} 个会话`,
    states: previewStates('zh'),
  }),
  en: Object.freeze({
    label: 'Workspace preview',
    jump: 'Open →',
    count: (n) => (n === 1 ? '1 session' : `${n} sessions`),
    states: previewStates('en'),
  }),
  ja: Object.freeze({
    label: 'ワークスペースのプレビュー',
    jump: '開く →',
    count: (n) => `${n} 件のセッション`,
    states: previewStates('ja'),
  }),
  es: Object.freeze({
    label: 'Vista previa del espacio de trabajo',
    jump: 'Abrir →',
    count: (n) => (n === 1 ? '1 sesión' : `${n} sesiones`),
    states: previewStates('es'),
  }),
  fr: Object.freeze({
    label: "Aperçu de l'espace de travail",
    jump: 'Ouvrir →',
    count: (n) => (n <= 1 ? `${n} session` : `${n} sessions`),
    states: previewStates('fr'),
  }),
  de: Object.freeze({
    label: 'Vorschau des Arbeitsbereichs',
    jump: 'Öffnen →',
    count: (n) => (n === 1 ? '1 Sitzung' : `${n} Sitzungen`),
    states: previewStates('de'),
  }),
  ru: Object.freeze({
    label: 'Предпросмотр рабочего пространства',
    jump: 'Открыть →',
    count: formatRussianSessionCount,
    states: previewStates('ru'),
  }),
  pt: Object.freeze({
    label: 'Prévia do espaço de trabalho',
    jump: 'Abrir →',
    count: (n) => (n === 1 ? '1 sessão' : `${n} sessões`),
    states: previewStates('pt'),
  }),
})

/** @param {string} locale */
function previewCopy (locale) {
  return PREVIEW_COPY[normalizeLocaleId(locale)] ?? PREVIEW_COPY.en
}

/** Find the nearest ancestor (including the node itself) carrying `attr`. */
function closestWithAttr (node, attr) {
  let current = node
  while (current !== null && current !== undefined) {
    if (typeof current.getAttribute === 'function' && current.getAttribute(attr) !== null) return current
    current = current.parentNode
  }
  return null
}

/** The Workspace treeitem row containing one node, if any. */
function workspaceRowFor (node) {
  let current = node
  while (current !== null && current !== undefined) {
    if (typeof current.getAttribute === 'function' && current.getAttribute('role') === 'treeitem') {
      const key = current.getAttribute('data-row-key') ?? ''
      return key.startsWith('workspace:') ? current : null
    }
    current = current.parentNode
  }
  return null
}

/** Whether `node` is `container` or inside it. */
function containsNode (container, node) {
  let current = node
  while (current !== null && current !== undefined) {
    if (current === container) return true
    current = current.parentNode
  }
  return false
}

/** The A2 stylesheet: the floating card plus the tray interactivity marker. */
export function workspacePreviewStyles () {
  return `[${PREVIEW_ATTR}] {
  position: fixed;
  z-index: 9000;
  box-sizing: border-box;
  width: ${PREVIEW_WIDTH}px;
  max-width: calc(100vw - 16px);
  max-height: min(360px, calc(100vh - 16px));
  overflow-y: auto;
  padding: 8px;
  border: 1px solid var(--dsw-alias-border-l4, var(--dsw-alias-border-l3));
  border-radius: 10px;
  background-color: var(--dsw-alias-hovercard-bg, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 0 0 1px var(--dsw-alias-border-l4), var(--dsw-shadow-lv3, 0 8px 24px rgba(0, 0, 0, 0.18));
  font-size: 12.5px;
  line-height: 1.45;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(4px) scale(0.985);
  transition: opacity 0.14s ease, transform 0.14s ease, visibility 0s linear 0.14s;
}

[${PREVIEW_ATTR}].ef-preview-open {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translateY(0) scale(1);
  transition: opacity 0.14s ease, transform 0.14s ease, visibility 0s linear 0s;
}

html[${PREVIEW_OPEN_ATTR}="on"] div:has(> [class*="hoverContent"]) {
  display: none !important;
}

.ef-preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 4px 6px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--dsw-alias-border-l2);
  font-size: 12px;
  font-weight: 600;
}

.ef-preview-header-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ef-preview-header-count {
  flex: none;
  font-size: 11px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}

.ef-preview-list {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.ef-preview-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  box-sizing: border-box;
  padding: 5px 7px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  text-align: left;
  font: inherit;
  font-size: 12.5px;
  transition: background-color 0.12s ease;
}

.ef-preview-item:hover {
  background-color: var(--dsw-alias-interactive-bg-hover);
}

.ef-preview-item:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: -2px;
}

.ef-preview-mark {
  display: inline-block;
  flex: none;
  width: 6.5px;
  height: 6.5px;
  border-radius: 9999px;
  box-sizing: border-box;
}

.ef-preview-mark-warning { background-color: var(--everforest-wt-island-warning); }
.ef-preview-mark-error { background-color: var(--everforest-wt-island-error); }
.ef-preview-mark-done { background-color: var(--everforest-wt-island-done); }
.ef-preview-mark-ongoing {
  width: 10px;
  height: 10px;
  background-color: transparent;
  border: 1.75px solid color-mix(in srgb, var(--everforest-wt-island-ongoing) 28%, transparent);
  border-top-color: var(--everforest-wt-island-ongoing);
  animation: ${PREVIEW_SPIN} 0.9s linear infinite;
}

.ef-preview-main {
  display: block;
  min-width: 0;
  flex: 1;
}

.ef-preview-title {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.ef-preview-meta {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
}

.ef-preview-action {
  flex: none;
  font-size: 11px;
  color: var(--dsw-alias-state-success-primary);
}

@keyframes ${PREVIEW_SPIN} {
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .ef-preview-mark-ongoing {
    animation: none !important;
  }
}
`
}

/**
 * Mount the A2 folded-workspace preview controller.
 * @param {{ document?: object, window?: object, storage?: Storage | null, openSession?: (sessionId: string) => boolean }} [options]
 * @returns {{ update: (sources: object) => void, clearSources: () => void, refresh: () => void, close: () => void, dispose: () => void }}
 */
export function installWorkspacePreview (options = {}) {
  const doc = options.document
  const win = options.window
  const storage = options.storage ?? null
  const getLocale = typeof options.getLocale === 'function' ? options.getLocale : null
  const noop = { update () {}, clearSources () {}, refresh () {}, close () {}, dispose () {} }
  if (
    doc === null || doc === undefined || doc.body === null || doc.body === undefined ||
    doc.documentElement === null || doc.documentElement === undefined ||
    typeof doc.createElement !== 'function' || typeof doc.addEventListener !== 'function'
  ) return noop
  const addListener = typeof doc.addEventListener === 'function' ? doc.addEventListener.bind(doc) : null
  const removeDocListener = typeof doc.removeEventListener === 'function' ? doc.removeEventListener.bind(doc) : null
  const addWinListener = win !== null && win !== undefined && typeof win.addEventListener === 'function' ? win.addEventListener.bind(win) : null
  const removeWinListener = win !== null && win !== undefined && typeof win.removeEventListener === 'function' ? win.removeEventListener.bind(win) : null
  const setTimer = win !== null && win !== undefined && typeof win.setTimeout === 'function' ? win.setTimeout.bind(win) : (typeof setTimeout === 'function' ? setTimeout : null)
  const clearTimer = win !== null && win !== undefined && typeof win.clearTimeout === 'function' ? win.clearTimeout.bind(win) : (typeof clearTimeout === 'function' ? clearTimeout : null)
  let sources = null
  let mode = undefined
  let activeWsId = null
  let activeAnchor = null
  let activeSignature = ''
  let isOpen = false
  let closeTimer = null
  let disposed = false
  const popover = doc.createElement('div')
  popover.setAttribute(PREVIEW_ATTR, '')
  popover.className = 'ef-preview'
  popover.setAttribute('role', 'dialog')
  popover.setAttribute('aria-hidden', 'true')
  popover.inert = true
  try {
    doc.body.appendChild(popover)
  } catch {
    return noop
  }
  try {
    doc.documentElement.setAttribute(WORKSPACE_PREVIEW_ATTR, 'on')
  } catch { /* marker is optional */ }
  const activeLocale = () => {
    if (getLocale !== null) {
      try {
        const value = getLocale()
        if (typeof value === 'string' && value.trim() !== '') return normalizeLocaleId(value)
      } catch {
        // Fall back to the document language.
      }
    }
    return resolveDocumentLocale(doc)
  }
  const syncMode = () => {
    let next = null
    try { next = workspaceStatusMode(storage) } catch { next = null }
    if (next === mode) return false
    mode = next
    return true
  }
  const revealer = createSessionRevealer({
    document: doc,
    window: win,
    openSession: options.openSession,
    getSources: () => sources,
    getMode: () => {
      syncMode()
      return mode === undefined ? null : mode
    },
  })
  const itemsFor = (workspaceId) => {
    try {
      if (sources === null) return []
      return workspacePreviewItems(sources, workspaceId, { nested: mode === 'tree' })
    } catch {
      return []
    }
  }
  const signatureOf = (items) => items.map((item) => `${item.sessionId}:${item.state}:${item.title}:${item.workspaceTitle}`).join('|')
  const workspaceTitleFor = (workspaceId) => {
    if (sources === null || sources === undefined || !Array.isArray(sources.workspaces)) return workspaceId
    const workspace = sources.workspaces.find((item) => item !== null && item !== undefined && item.workspaceId === workspaceId)
    if (workspace === undefined) return workspaceId
    if (typeof workspace.title === 'string' && workspace.title.trim() !== '') return workspace.title
    if (typeof workspace.path === 'string' && workspace.path !== '') return workspace.path
    return workspaceId
  }
  const isTrayShown = (row) =>
    row !== null && row !== undefined &&
    typeof row.getAttribute === 'function' &&
    row.getAttribute(WORKSPACE_TRAY_ATTR) !== null
  const anchorFor = (workspaceId) => {
    if (typeof doc.querySelectorAll !== 'function') return null
    let islands
    try { islands = doc.querySelectorAll(`[${WORKSPACE_METRICS_ATTR}]`) } catch { return null }
    if (islands === null || islands === undefined) return null
    for (const island of islands) {
      const row = workspaceRowFor(island)
      if (row === null) continue
      if (!isTrayShown(row)) continue
      const key = row.getAttribute('data-row-key') ?? ''
      if (key === `workspace:${workspaceId}`) return island
    }
    return null
  }
  const renderContent = (workspaceId, items, locale) => {
    const copy = previewCopy(locale)
    popover.setAttribute('aria-label', copy.label)
    while (popover.firstChild) popover.removeChild(popover.firstChild)
    const header = doc.createElement('div')
    header.className = 'ef-preview-header'
    const title = doc.createElement('span')
    title.className = 'ef-preview-header-title'
    title.textContent = workspaceTitleFor(workspaceId)
    const count = doc.createElement('span')
    count.className = 'ef-preview-header-count'
    count.textContent = copy.count(items.length)
    header.appendChild(title)
    header.appendChild(count)
    popover.appendChild(header)
    const list = doc.createElement('div')
    list.className = 'ef-preview-list'
    for (const item of items) {
      const button = doc.createElement('button')
      button.type = 'button'
      button.className = 'ef-preview-item'
      button.setAttribute(PREVIEW_ITEM_ATTR, item.sessionId)
      button.title = item.title
      const mark = doc.createElement('span')
      mark.className = `ef-preview-mark ef-preview-mark-${item.state}`
      mark.setAttribute('aria-hidden', 'true')
      const main = doc.createElement('span')
      main.className = 'ef-preview-main'
      const titleEl = doc.createElement('span')
      titleEl.className = 'ef-preview-title'
      titleEl.textContent = item.title
      const meta = doc.createElement('span')
      meta.className = 'ef-preview-meta'
      meta.textContent = `${item.workspaceTitle} · ${copy.states[item.state]}`
      main.appendChild(titleEl)
      main.appendChild(meta)
      const action = doc.createElement('span')
      action.className = 'ef-preview-action'
      action.setAttribute('aria-hidden', 'true')
      action.textContent = copy.jump
      button.appendChild(mark)
      button.appendChild(main)
      button.appendChild(action)
      list.appendChild(button)
    }
    popover.appendChild(list)
  }
  const position = (anchor) => {
    let rect = null
    try { rect = anchor.getBoundingClientRect() } catch { rect = null }
    if (rect === null || rect === undefined) return
    let width = PREVIEW_WIDTH
    let height = 0
    try {
      width = popover.offsetWidth || PREVIEW_WIDTH
      height = popover.offsetHeight || 0
    } catch { height = 0 }
    let viewWidth = 1024
    let viewHeight = 768
    try {
      if (win !== null && win !== undefined && typeof win.innerWidth === 'number') viewWidth = win.innerWidth
      if (win !== null && win !== undefined && typeof win.innerHeight === 'number') viewHeight = win.innerHeight
      if ((win === null || win === undefined || typeof win.innerWidth !== 'number') && doc.documentElement) viewWidth = doc.documentElement.clientWidth || viewWidth
      if ((win === null || win === undefined || typeof win.innerHeight !== 'number') && doc.documentElement) viewHeight = doc.documentElement.clientHeight || viewHeight
    } catch { /* keep defaults */ }
    let left = rect.right + PREVIEW_GAP
    if (left + width > viewWidth - PREVIEW_GAP) left = rect.left - width - PREVIEW_GAP
    left = Math.max(PREVIEW_GAP, Math.min(left, viewWidth - width - PREVIEW_GAP))
    let top = rect.top - 6
    if (top + height > viewHeight - PREVIEW_GAP) top = viewHeight - height - PREVIEW_GAP
    top = Math.max(PREVIEW_GAP, Math.min(top, Math.max(PREVIEW_GAP, viewHeight - height - PREVIEW_GAP)))
    try {
      popover.style.left = `${Math.round(left)}px`
      popover.style.top = `${Math.round(top)}px`
    } catch { /* positioning is best effort */ }
  }
  const cancelClose = () => {
    if (closeTimer === null) return
    try {
      if (clearTimer !== null) clearTimer(closeTimer)
      else clearTimeout(closeTimer)
    } catch { /* timer already gone */ }
    closeTimer = null
  }
  function close () {
    cancelClose()
    activeWsId = null
    activeAnchor = null
    activeSignature = ''
    isOpen = false
    try {
      popover.classList.remove('ef-preview-open')
      popover.setAttribute('aria-hidden', 'true')
      popover.inert = true
      if (doc.documentElement !== null && doc.documentElement !== undefined && typeof doc.documentElement.removeAttribute === 'function') {
        doc.documentElement.removeAttribute(PREVIEW_OPEN_ATTR)
      }
    } catch { /* already detached */ }
  }
  function scheduleClose () {
    if (disposed || !isOpen) return
    cancelClose()
    const run = () => {
      closeTimer = null
      if (!disposed) close()
    }
    try {
      closeTimer = setTimer !== null ? setTimer(run, PREVIEW_CLOSE_DELAY) : setTimeout(run, PREVIEW_CLOSE_DELAY)
    } catch {
      run()
    }
  }
  const openFor = (workspaceId, anchor) => {
    if (disposed) return
    syncMode()
    const items = itemsFor(workspaceId)
    if (items.length === 0) {
      close()
      return
    }
    const locale = activeLocale()
    const signature = `${locale}|${signatureOf(items)}`
    activeWsId = workspaceId
    activeAnchor = anchor
    isOpen = true
    if (signature !== activeSignature) {
      activeSignature = signature
      try { renderContent(workspaceId, items, locale) } catch { /* the DOM may be tearing down */ }
    }
    position(anchor)
    try {
      popover.inert = false
      popover.classList.add('ef-preview-open')
      popover.removeAttribute('aria-hidden')
      if (doc.documentElement !== null && doc.documentElement !== undefined && typeof doc.documentElement.setAttribute === 'function') {
        doc.documentElement.setAttribute(PREVIEW_OPEN_ATTR, 'on')
      }
    } catch { /* the card may be gone with the document */ }
  }
  const refresh = () => {
    if (disposed || activeWsId === null) return
    syncMode()
    const anchor = anchorFor(activeWsId)
    if (anchor === null) {
      close()
      return
    }
    const items = itemsFor(activeWsId)
    if (items.length === 0) {
      close()
      return
    }
    activeAnchor = anchor
    const locale = activeLocale()
    const signature = `${locale}|${signatureOf(items)}`
    if (signature !== activeSignature) {
      activeSignature = signature
      try { renderContent(activeWsId, items, locale) } catch { /* the DOM may be tearing down */ }
    }
    position(anchor)
  }
  function onClick (event) {
    if (disposed) return
    const target = event !== null && event !== undefined ? event.target : null
    if (containsNode(popover, target)) return
    const island = closestWithAttr(target, WORKSPACE_METRICS_ATTR)
    if (island !== null) {
      const row = workspaceRowFor(island)
      if (isTrayShown(row)) {
        const key = row.getAttribute('data-row-key') ?? ''
        const workspaceId = key.slice('workspace:'.length)
        if (typeof event.preventDefault === 'function') event.preventDefault()
        if (typeof event.stopPropagation === 'function') event.stopPropagation()
        cancelClose()
        openFor(workspaceId, island)
        return
      }
    }
    if (isOpen) close()
  }
  function onPointerOver (event) {
    if (disposed) return
    const target = event !== null && event !== undefined ? event.target : null
    if (containsNode(popover, target)) {
      cancelClose()
      return
    }
    const island = closestWithAttr(target, WORKSPACE_METRICS_ATTR)
    if (island === null) return
    const row = workspaceRowFor(island)
    if (!isTrayShown(row)) return
    const key = row.getAttribute('data-row-key') ?? ''
    const workspaceId = key.slice('workspace:'.length)
    if (typeof event.stopPropagation === 'function') event.stopPropagation()
    cancelClose()
    if (isOpen && activeWsId === workspaceId) {
      position(island)
      return
    }
    openFor(workspaceId, island)
  }
  function onPointerOut (event) {
    if (disposed || !isOpen) return
    const target = event !== null && event !== undefined ? event.target : null
    const related = event !== null && event !== undefined ? event.relatedTarget : null
    const fromIsland = closestWithAttr(target, WORKSPACE_METRICS_ATTR) !== null
    const fromPopover = containsNode(popover, target)
    if (!fromIsland && !fromPopover) return
    if (related !== null && related !== undefined) {
      if (containsNode(popover, related)) return
      if (closestWithAttr(related, WORKSPACE_METRICS_ATTR) !== null) return
    }
    scheduleClose()
  }
  function onPopoverClick (event) {
    if (disposed) return
    const item = closestWithAttr(event !== null && event !== undefined ? event.target : null, PREVIEW_ITEM_ATTR)
    if (item === null || !containsNode(popover, item)) return
    const sessionId = item.getAttribute(PREVIEW_ITEM_ATTR)
    close()
    if (typeof sessionId === 'string' && sessionId !== '') revealer.reveal(sessionId)
  }
  function onKeyDown (event) {
    if (disposed || !isOpen) return
    if (event !== null && event !== undefined && (event.key === 'Escape' || event.key === 'Esc')) close()
  }
  function onScroll (event) {
    if (disposed || !isOpen) return
    if (containsNode(popover, event !== null && event !== undefined ? event.target : null)) return
    close()
  }
  function onResize () {
    if (disposed || !isOpen) return
    close()
  }
  try {
    popover.addEventListener('click', onPopoverClick)
    if (addListener !== null) {
      addListener('click', onClick, true)
      addListener('pointerover', onPointerOver, true)
      addListener('pointerout', onPointerOut, true)
      addListener('scroll', onScroll, { capture: true, passive: true })
    }
    if (addWinListener !== null) {
      addWinListener('keydown', onKeyDown, true)
      addWinListener('resize', onResize)
    }
  } catch { /* optional listeners */ }
  return {
    update (next) {
      if (disposed) return
      sources = next ?? null
      syncMode()
      if (isOpen) refresh()
    },
    clearSources () {
      if (disposed) return
      sources = null
      close()
    },
    refresh,
    close,
    dispose () {
      if (disposed) return
      disposed = true
      close()
      revealer.dispose()
      try {
        popover.removeEventListener('click', onPopoverClick)
        if (removeDocListener !== null) {
          removeDocListener('click', onClick, true)
          removeDocListener('pointerover', onPointerOver, true)
          removeDocListener('pointerout', onPointerOut, true)
          removeDocListener('scroll', onScroll, true)
        }
        if (removeWinListener !== null) {
          removeWinListener('keydown', onKeyDown, true)
          removeWinListener('resize', onResize)
        }
        if (popover.parentNode !== null && popover.parentNode !== undefined && typeof popover.parentNode.removeChild === 'function') popover.parentNode.removeChild(popover)
        if (doc.documentElement !== null && doc.documentElement !== undefined && typeof doc.documentElement.removeAttribute === 'function') doc.documentElement.removeAttribute(WORKSPACE_PREVIEW_ATTR)
      } catch { /* already torn down */ }
    },
  }
}
