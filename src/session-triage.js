// Everforest A1: the global status triage bar for the DSH sidebar.
//
// The 2026-12-31 evaluation prototype (Desktop test.html, feature A1) adds a
// compact bar above the Workspace browser's list: three status chips (waiting
// for confirmation / running / unread) with their global counts.  Clicking a
// chip opens the next Session in that state; `Alt+]` jumps through the
// highest-priority non-empty state (waiting > failed > unread > running).  The
// bar stays visible with zero counts (2026-12-31 request); only the `failed`
// chip is conditional and appears while at least one failed Session exists.
// The stylesheet hides the bar in the collapsed rail (no
// `[data-sidebar-scrollport]` ancestor).
//
// Data comes from the same public snapshots the workspace-tree status module
// already receives: `workspaces.list`, `sessions.list`, `uiSession.sessionStatus`
// and the archive set.  `orderedListedSessionIds()` keeps the sidebar order,
// skipping archived, subagent, side and blank Sessions.  An unread completion
// that ended in an execution error still counts as unread in this bar (it is
// listed under `error` in the Workspace Tree tray).
//
// Navigation uses the public `ctx.uiWorkspace.openSession(sessionId)`; DSH
// folds Workspaces with an explicit `groupExpansion[id] = false` entry, which
// the app's own auto-expand skips, so the jump also expands the target's
// Workspace chain by clicking folded rows (children mount one frame later) and
// scrolls the Session row into view.  Without `uiWorkspace` the revealer falls
// back to clicking the Session row, which opens it through the same path as a
// pointer click.

import { SCHEMES, STRENGTHS } from './palette.js'
import { cssRule, variantScope } from './css-utils.js'
import {
  currentRowSessionId,
  orderedListedSessionIds,
  parentWorkspaceMap,
  sessionPrimaryState,
  workspaceStatusMode,
  workspaceTreeRoles,
} from './workspace-tree.js'

/** The bar host inserted into the Workspace browser root. */
export const TRIAGE_ATTR = 'data-everforest-triage'

/** One status chip; its value is `warning` / `ongoing` / `unread` / `failed`. */
export const TRIAGE_JUMP_ATTR = 'data-everforest-triage-jump'

/**
 * Chips in visual order. `unread` is an ordinary unread completion (`done`);
 * `failed` is a failed unread completion (`error`) and is rendered only while
 * its count is non-zero, so the bar keeps its three-chip look until a failure
 * exists.
 */
export const TRIAGE_STATUSES = Object.freeze(['warning', 'ongoing', 'unread', 'failed'])

/** The bar's status order used by the `Alt+]` shortcut (failure outranks unread). */
export const TRIAGE_SHORTCUT_ORDER = Object.freeze(['warning', 'failed', 'unread', 'ongoing'])

/** Spinner keyframes for the running chip. */
export const TRIAGE_SPIN = 'everforest-triage-spin'

const EMPTY_TRIAGE = Object.freeze({
  counts: Object.freeze({ warning: 0, ongoing: 0, unread: 0, failed: 0 }),
  lists: Object.freeze({ warning: Object.freeze([]), ongoing: Object.freeze([]), unread: Object.freeze([]), failed: Object.freeze([]) }),
})

/** @param {boolean} chinese */
function triageCopy (chinese) {
  return chinese
    ? {
        groupLabel: '会话状态跳转（Alt+] 跳到下一条）',
        chip: { warning: '待确认', ongoing: '运行', unread: '未读', failed: '失败' },
        ariaName: { warning: '待确认', ongoing: '运行中', unread: '未读', failed: '失败' },
        jumpTitle: (name, count) => `跳转到下一个${name}会话（${count} 个）`,
        jumpEmpty: (name) => `暂无${name}会话`,
      }
    : {
        groupLabel: 'Session status jumps (Alt+] for the next one)',
        chip: { warning: 'Waiting', ongoing: 'Running', unread: 'Unread', failed: 'Failed' },
        ariaName: { warning: 'waiting', ongoing: 'running', unread: 'unread', failed: 'failed' },
        jumpTitle: (name, count) => `Jump to the next ${name} session (${count})`,
        jumpEmpty: (name) => `No ${name} sessions`,
      }
}

/**
 * Count the listed Sessions by the triage states and keep each state's Session
 * ids in sidebar order.  `failed` is its own bucket (a `completionFailed`
 * unread completion) and is no longer double-counted as `unread`.
 * @param {object} [input] - the same snapshots `aggregateWorkspaceStatuses` takes.
 * @param {'tree' | 'flat' | null} [mode]
 * @returns {{ counts: { warning: number, ongoing: number, unread: number, failed: number }, lists: { warning: string[], ongoing: string[], unread: string[], failed: string[] } }}
 */
export function collectSessionTriage (input = {}, mode = null) {
  const ordered = orderedListedSessionIds(input, mode)
  const statuses = input.statuses !== null && input.statuses !== undefined && typeof input.statuses.get === 'function' ? input.statuses : null
  const lists = { warning: [], ongoing: [], unread: [], failed: [] }
  for (const sessionId of ordered) {
    const state = sessionPrimaryState(statuses === null ? null : statuses.get(sessionId))
    if (state === 'warning') lists.warning.push(sessionId)
    else if (state === 'ongoing') lists.ongoing.push(sessionId)
    else if (state === 'done') lists.unread.push(sessionId)
    else if (state === 'error') lists.failed.push(sessionId)
  }
  return {
    counts: { warning: lists.warning.length, ongoing: lists.ongoing.length, unread: lists.unread.length, failed: lists.failed.length },
    lists,
  }
}

/**
 * The next Session of one status: continue after the last jump target, or
 * after the currently open Session when it belongs to the list, wrapping
 * around cyclically.  With no anchor the first listed Session wins.
 * @param {{ lists: { warning: string[], ongoing: string[], unread: string[], failed: string[] } }} triage
 * @param {'warning' | 'ongoing' | 'unread' | 'failed'} status
 * @param {{ lastJumpId?: string | null, activeSessionId?: string | null }} [context]
 * @returns {string | null}
 */
export function nextTriageTarget (triage, status, context = {}) {
  const list = triage !== null && triage !== undefined && triage.lists !== null && triage.lists !== undefined ? triage.lists[status] : undefined
  if (!Array.isArray(list) || list.length === 0) return null
  const last = context !== null && typeof context === 'object' ? context.lastJumpId : null
  const active = context !== null && typeof context === 'object' ? context.activeSessionId : null
  let anchor = -1
  if (typeof last === 'string' && last !== '') anchor = list.indexOf(last)
  if (anchor < 0 && typeof active === 'string' && active !== '') anchor = list.indexOf(active)
  if (anchor < 0) return list[0]
  return list[(anchor + 1) % list.length]
}

/** Whether the document language is Chinese (same rule as workspace-tree). */
function documentIsChinese (doc) {
  try {
    let lang = ''
    const root = doc !== null && doc !== undefined ? doc.documentElement : null
    if (root !== null && root !== undefined) {
      lang = typeof root.getAttribute === 'function' ? root.getAttribute('lang') ?? '' : ''
      if (lang === '' && typeof root.lang === 'string') lang = root.lang
    }
    if (lang === '' && typeof navigator !== 'undefined' && navigator !== null && typeof navigator.language === 'string') lang = navigator.language
    return /^zh/i.test(lang)
  } catch {
    return false
  }
}

/** Find the nearest ancestor (including the node itself) carrying `attr`. */
function closestWithAttr (node, attr, boundary) {
  let current = node
  while (current !== null && current !== undefined) {
    if (typeof current.getAttribute === 'function' && current.getAttribute(attr) !== null) return current
    if (current === boundary) return null
    current = current.parentNode
  }
  return null
}

/** The A1 stylesheet: six variant blocks of guarded status colours plus chrome. */
export function sessionTriageStyles () {
  const treeRoles = workspaceTreeRoles()
  const rules = []
  for (const scheme of SCHEMES) {
    for (const strength of STRENGTHS) {
      const island = treeRoles[`${scheme}-${strength}`].island
      rules.push(cssRule(variantScope(scheme, strength), [
        ['--everforest-triage-warning', island.warning],
        ['--everforest-triage-ongoing', island.ongoing],
        ['--everforest-triage-error', island.error],
        ['--everforest-triage-done', island.done],
      ]))
    }
  }
  rules.push(cssRule(`[${TRIAGE_ATTR}]`, [
    ['display', 'none'],
    ['order', '-1'],
    ['flex', 'none'],
    ['box-sizing', 'border-box'],
    ['padding', '2px var(--dsh-sidebar-row-padding, 8px) 4px'],
  ]))
  rules.push(cssRule(`[data-sidebar-scrollport] [${TRIAGE_ATTR}]`, [
    ['display', 'block'],
  ]))
  rules.push(cssRule(`[${TRIAGE_ATTR}][hidden]`, [
    ['display', 'none'],
  ]))
  rules.push(cssRule('.ef-triage-bar', [
    ['display', 'flex'],
    ['align-items', 'center'],
    ['gap', '0'],
    ['min-width', '0'],
    ['box-sizing', 'border-box'],
    ['padding', '3px'],
    ['border', '1px solid var(--dsw-alias-border-l2)'],
    ['border-radius', '12px'],
    ['background-color', 'var(--dsw-alias-bg-base)'],
    ['color', 'var(--dsw-alias-label-primary)'],
    ['box-shadow', '0 1px 2px rgba(0, 0, 0, 0.06)'],
  ]))
  rules.push(cssRule('.ef-triage-chip', [
    ['appearance', 'none'],
    ['border', 'none'],
    ['background', 'transparent'],
    ['color', 'var(--dsw-alias-label-primary)'],
    ['cursor', 'pointer'],
    ['font', 'inherit'],
    ['font-size', '11px'],
    ['font-weight', '600'],
    ['line-height', '1'],
    ['padding', '4px 2px'],
    ['border-radius', '8px'],
    ['display', 'inline-flex'],
    ['align-items', 'center'],
    ['justify-content', 'center'],
    ['gap', '3px'],
    ['flex', '1 1 auto'],
    ['min-width', '0'],
    ['white-space', 'nowrap'],
    ['transition', 'background-color 0.12s ease'],
  ]))
  rules.push(cssRule('.ef-triage-chip:hover:not(:disabled)', [
    ['background-color', 'var(--dsw-alias-interactive-bg-hover)'],
  ]))
  rules.push(cssRule('.ef-triage-chip:focus-visible', [
    ['outline', '2px solid var(--dsw-alias-brand-primary)'],
    ['outline-offset', '-2px'],
  ]))
  rules.push(cssRule('.ef-triage-chip:disabled', [
    ['opacity', '0.45'],
    ['cursor', 'default'],
  ]))
  rules.push(cssRule('.ef-triage-mark', [
    ['display', 'inline-block'],
    ['flex', 'none'],
    ['width', '6.5px'],
    ['height', '6.5px'],
    ['border-radius', '9999px'],
    ['box-sizing', 'border-box'],
  ]))
  rules.push(cssRule('.ef-triage-mark-warning', [['background-color', 'var(--everforest-triage-warning)']]))
  rules.push(cssRule('.ef-triage-mark-done', [['background-color', 'var(--everforest-triage-done)']]))
  rules.push(cssRule('.ef-triage-mark-error', [['background-color', 'var(--everforest-triage-error)']]))
  // The running chip only spins while its count is non-zero; at zero it keeps
  // the same green as a static dot so an idle bar has no pointless motion.
  rules.push(cssRule('.ef-triage-mark-ongoing-idle', [['background-color', 'var(--everforest-triage-ongoing)']]))
  rules.push(cssRule('.ef-triage-mark-ongoing', [
    ['width', '10px'],
    ['height', '10px'],
    ['background-color', 'transparent'],
    ['border', '1.75px solid color-mix(in srgb, var(--everforest-triage-ongoing) 28%, transparent)'],
    ['border-top-color', 'var(--everforest-triage-ongoing)'],
    ['animation', `${TRIAGE_SPIN} 0.9s linear infinite`],
  ]))
  rules.push(cssRule('.ef-triage-label', [['min-width', '0'], ['overflow', 'hidden'], ['text-overflow', 'ellipsis']]))
  rules.push(cssRule('.ef-triage-count', [['font-variant-numeric', 'tabular-nums'], ['font-weight', '700']]))
  rules.push(cssRule('.ef-triage-sep', [
    ['width', '1px'],
    ['height', '14px'],
    ['flex', 'none'],
    ['margin', '0'],
    ['background-color', 'var(--dsw-alias-border-l2)'],
  ]))
  rules.push(`@keyframes ${TRIAGE_SPIN} {
  to { transform: rotate(360deg); }
}`)
  rules.push(`@media (prefers-reduced-motion: reduce) {
  .ef-triage-mark-ongoing {
    animation: none !important;
  }
}`)
  return rules.join('\n\n')
}

/**
 * Create the shared session opener: open the Session through `uiWorkspace`,
 * expand folded Workspace ancestors, then scroll the Session row into view (or
 * click the row when the service is unavailable).  Used by A1 and A2.
 * @param {{ document?: object, window?: object, openSession?: (id: string) => boolean, getSources?: () => object | null, getMode?: () => 'tree' | 'flat' | null }} [options]
 * @returns {{ reveal: (sessionId: string) => boolean, dispose: () => void }}
 */
export function createSessionRevealer (options = {}) {
  const doc = options.document
  const win = options.window
  const openSession = typeof options.openSession === 'function' ? options.openSession : null
  const getSources = typeof options.getSources === 'function' ? options.getSources : () => null
  const getMode = typeof options.getMode === 'function' ? options.getMode : () => null
  const pendingTimers = new Set()
  const pendingFrames = new Set()
  let disposed = false
  const requestFrame = win !== null && win !== undefined && typeof win.requestAnimationFrame === 'function'
    ? win.requestAnimationFrame.bind(win)
    : null
  const cancelFrame = win !== null && win !== undefined && typeof win.cancelAnimationFrame === 'function'
    ? win.cancelAnimationFrame.bind(win)
    : null
  const setTimer = win !== null && win !== undefined && typeof win.setTimeout === 'function'
    ? win.setTimeout.bind(win)
    : null
  const clearTimer = win !== null && win !== undefined && typeof win.clearTimeout === 'function'
    ? win.clearTimeout.bind(win)
    : null
  const nextFrame = (fn) => {
    if (disposed) return
    if (requestFrame !== null) {
      let id = null
      id = requestFrame(() => {
        pendingFrames.delete(id)
        if (!disposed) fn()
      })
      pendingFrames.add(id)
      return
    }
    if (setTimer !== null) {
      let id = null
      id = setTimer(() => {
        pendingTimers.delete(id)
        if (!disposed) fn()
      }, 16)
      pendingTimers.add(id)
      return
    }
    if (typeof setTimeout === 'function') {
      const id = setTimeout(() => {
        pendingTimers.delete(id)
        if (!disposed) fn()
      }, 16)
      pendingTimers.add(id)
    }
  }
  const cancelPending = () => {
    if (cancelFrame !== null) {
      for (const id of pendingFrames) {
        try { cancelFrame(id) } catch { /* frame already gone */ }
      }
    }
    pendingFrames.clear()
    for (const id of pendingTimers) {
      try {
        if (clearTimer !== null) clearTimer(id)
        else clearTimeout(id)
      } catch { /* timer already gone */ }
    }
    pendingTimers.clear()
  }
  const rowsByPrefix = (prefix) => {
    if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return []
    try {
      const rows = doc.querySelectorAll(`[role="treeitem"][data-row-key^="${prefix}"]`)
      return rows === null || rows === undefined ? [] : Array.from(rows)
    } catch {
      return []
    }
  }
  const findRow = (prefix, key) => {
    for (const row of rowsByPrefix(prefix)) {
      if (row !== null && row !== undefined && typeof row.getAttribute === 'function' && row.getAttribute('data-row-key') === key) return row
    }
    return null
  }
  const findWorkspaceRow = (workspaceId) => findRow('workspace:', `workspace:${workspaceId}`)
  const findSessionRow = (sessionId) => findRow('session:', `session:${sessionId}`)
  const chainForSession = (sessionId, sources, mode) => {
    const workspaces = sources !== null && sources !== undefined && Array.isArray(sources.workspaces) ? sources.workspaces : []
    const owner = workspaces.find((workspace) =>
      workspace !== null && workspace !== undefined && typeof workspace === 'object' &&
      Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(sessionId)
    )
    if (owner === undefined) return []
    const chain = [owner.workspaceId]
    if (mode === 'tree') {
      const parents = parentWorkspaceMap(workspaces)
      const seen = new Set(chain)
      let parent = parents.get(owner.workspaceId)
      while (parent !== undefined && !seen.has(parent)) {
        seen.add(parent)
        chain.unshift(parent)
        parent = parents.get(parent)
      }
    }
    return chain
  }
  const revealRow = (sessionId, openByClick) => {
    if (disposed) return
    const row = findSessionRow(sessionId)
    if (openByClick && row !== null && typeof row.click === 'function') {
      try { row.click() } catch { /* the row may already be gone */ }
    }
    const current = findSessionRow(sessionId)
    if (current !== null && typeof current.scrollIntoView === 'function') {
      try { current.scrollIntoView({ block: 'nearest' }) } catch { /* scrolling is optional */ }
    }
  }
  const expandChain = (chain, sessionId, openByClick) => {
    let index = 0
    const attempted = new Set()
    const step = () => {
      if (disposed) return
      let clicked = false
      while (index < chain.length) {
        const workspaceId = chain[index]
        const row = findWorkspaceRow(workspaceId)
        index += 1
        if (row !== null && row.getAttribute('aria-expanded') === 'false') {
          // Each folded ancestor gets one expansion click.  If the row stays
          // folded (an older host without expansion, a hidden row), retrying
          // every frame would click it at 60 Hz; skip it and carry on instead.
          if (attempted.has(workspaceId)) continue
          attempted.add(workspaceId)
          try { if (typeof row.click === 'function') row.click() } catch { /* the row may already be gone */ }
          clicked = true
          break
        }
      }
      if (clicked || index < chain.length) {
        nextFrame(step)
        return
      }
      nextFrame(() => revealRow(sessionId, openByClick))
    }
    nextFrame(step)
  }
  return {
    reveal (sessionId) {
      if (disposed || typeof sessionId !== 'string' || sessionId === '') return false
      cancelPending()
      const sources = getSources()
      const mode = getMode()
      const chain = chainForSession(sessionId, sources, mode)
      let opened = false
      if (openSession !== null) {
        try { opened = openSession(sessionId) === true } catch { opened = false }
      }
      expandChain(chain, sessionId, !opened)
      return opened
    },
    dispose () {
      disposed = true
      cancelPending()
    },
  }
}

/**
 * Mount the A1 triage bar and return its controller.
 * @param {{ document?: object, window?: object, storage?: Storage | null, openSession?: (sessionId: string) => boolean }} [options]
 * @returns {{ update: (sources: object) => void, clearSources: () => void, refresh: () => void, jump: (status: string) => boolean, jumpPrimary: () => boolean, dispose: () => void }}
 */
export function installSessionTriage (options = {}) {
  const doc = options.document
  const win = options.window
  const storage = options.storage ?? null
  const noop = {
    update () {},
    clearSources () {},
    refresh () {},
    jump () { return false },
    jumpPrimary () { return false },
    dispose () {},
  }
  if (
    doc === null || doc === undefined ||
    doc.documentElement === null || doc.documentElement === undefined ||
    typeof doc.querySelector !== 'function' || typeof doc.createElement !== 'function'
  ) return noop
  let sources = null
  /** @type {'tree' | 'flat' | null | undefined} */
  let mode
  let triage = EMPTY_TRIAGE
  let bar = null
  let lastKey = ''
  let disposed = false
  const lastJump = { warning: null, ongoing: null, unread: null, failed: null }
  const addListener = win !== null && win !== undefined && typeof win.addEventListener === 'function' ? win.addEventListener.bind(win) : null
  const removeListener = win !== null && win !== undefined && typeof win.removeEventListener === 'function' ? win.removeEventListener.bind(win) : null
  const revealer = createSessionRevealer({
    document: doc,
    window: win,
    openSession: options.openSession,
    getSources: () => sources,
    getMode: () => mode === undefined ? null : mode,
  })
  const recompute = () => {
    if (sources === null) {
      triage = EMPTY_TRIAGE
      return
    }
    try {
      triage = collectSessionTriage(sources, mode === undefined ? null : mode)
    } catch {
      triage = EMPTY_TRIAGE
    }
  }
  const syncMode = () => {
    let next = null
    try { next = workspaceStatusMode(storage) } catch { next = null }
    if (next === mode) return false
    mode = next
    recompute()
    return true
  }
  function onClick (event) {
    if (disposed) return
    const chip = closestWithAttr(event?.target, TRIAGE_JUMP_ATTR, bar)
    if (chip === null) return
    if (chip.disabled === true || chip.getAttribute('disabled') !== null) return
    const status = chip.getAttribute(TRIAGE_JUMP_ATTR)
    if (!TRIAGE_STATUSES.includes(status)) return
    jump(status)
  }
  const ensureMounted = () => {
    if (disposed) return null
    let root = null
    try {
      const header = doc.querySelector('[data-sidebar-workspace-header]')
      if (header !== null && header !== undefined && header.parentElement !== null && header.parentElement !== undefined) root = header.parentElement
      if (root === null) {
        const listArea = doc.querySelector('[data-sidebar-list-area]')
        if (listArea !== null && listArea !== undefined && listArea.parentElement !== null && listArea.parentElement !== undefined) root = listArea.parentElement
      }
    } catch {
      root = null
    }
    if (root === null) return null
    if (bar === null) {
      try {
        bar = doc.createElement('div')
        bar.setAttribute(TRIAGE_ATTR, '')
        bar.className = 'ef-triage'
        bar.setAttribute('role', 'group')
        bar.setAttribute('aria-keyshortcuts', 'Alt+]')
        bar.addEventListener('click', onClick)
      } catch {
        bar = null
        return null
      }
    }
    if (bar.parentNode !== root) {
      try { root.appendChild(bar) } catch { return null }
    }
    return bar
  }
  const build = (copy, counts) => {
    while (bar.firstChild) bar.removeChild(bar.firstChild)
    const inner = doc.createElement('div')
    inner.className = 'ef-triage-bar'
    const visibleStatuses = TRIAGE_STATUSES.filter((status) => status !== 'failed' || (counts.failed ?? 0) > 0)
    visibleStatuses.forEach((status, index) => {
      if (index > 0) {
        const sep = doc.createElement('span')
        sep.className = 'ef-triage-sep'
        sep.setAttribute('aria-hidden', 'true')
        inner.appendChild(sep)
      }
      const count = counts[status] ?? 0
      const name = copy.ariaName[status]
      const label = count > 0 ? copy.jumpTitle(name, count) : copy.jumpEmpty(name)
      const button = doc.createElement('button')
      button.type = 'button'
      button.className = 'ef-triage-chip'
      button.setAttribute(TRIAGE_JUMP_ATTR, status)
      button.setAttribute('aria-label', label)
      button.title = label
      if (count === 0) {
        button.disabled = true
        button.setAttribute('aria-disabled', 'true')
      }
      const mark = doc.createElement('span')
      const markKind = status === 'unread'
        ? 'done'
        : status === 'failed'
          ? 'error'
          : status === 'ongoing' && count === 0
            ? 'ongoing-idle'
            : status
      mark.className = `ef-triage-mark ef-triage-mark-${markKind}`
      mark.setAttribute('aria-hidden', 'true')
      const text = doc.createElement('span')
      text.className = 'ef-triage-label'
      text.textContent = copy.chip[status]
      const counter = doc.createElement('span')
      counter.className = 'ef-triage-count'
      counter.textContent = String(count)
      button.appendChild(mark)
      button.appendChild(text)
      button.appendChild(counter)
      inner.appendChild(button)
    })
    bar.appendChild(inner)
  }
  const render = () => {
    const el = ensureMounted()
    if (el === null) return
    const counts = triage.counts
    const chinese = documentIsChinese(doc)
    const copy = triageCopy(chinese)
    const key = `${chinese ? 'zh' : 'en'}|${counts.warning}|${counts.ongoing}|${counts.unread}|${counts.failed}`
    el.setAttribute('aria-label', copy.groupLabel)
    // The bar stays mounted and visible even when every count is zero (the
    // user asked for it on 2026-12-31): an empty state still reads as
    // 待确认 0 / 运行 0 / 未读 0, with the failed chip omitted.
    if (el.getAttribute('hidden') !== null) el.removeAttribute('hidden')
    if (key === lastKey) return
    lastKey = key
    try { build(copy, counts) } catch { /* the DOM may be tearing down */ }
  }
  function jump (status) {
    if (disposed || !TRIAGE_STATUSES.includes(status)) return false
    syncMode()
    recompute()
    const summaries = sources !== null && sources !== undefined && sources.sessions !== null && sources.sessions !== undefined && sources.sessions.byId !== null && sources.sessions.byId !== undefined
      ? sources.sessions.byId
      : null
    const active = summaries !== null ? currentRowSessionId(summaries) : undefined
    const target = nextTriageTarget(triage, status, { lastJumpId: lastJump[status], activeSessionId: active ?? null })
    if (target === null) return false
    lastJump[status] = target
    revealer.reveal(target)
    return true
  }
  function jumpPrimary () {
    if (disposed) return false
    syncMode()
    recompute()
    for (const status of TRIAGE_SHORTCUT_ORDER) {
      if ((triage.counts[status] ?? 0) > 0) return jump(status)
    }
    return false
  }
  function onKeyDown (event) {
    if (disposed || event === null || event === undefined) return
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const key = event.key
    const code = event.code
    if (key !== ']' && code !== 'BracketRight') return
    if (typeof event.defaultPrevented === 'boolean' && event.defaultPrevented) return
    if (event.repeat === true) return
    if (!jumpPrimary()) return
    if (typeof event.preventDefault === 'function') event.preventDefault()
    if (typeof event.stopPropagation === 'function') event.stopPropagation()
  }
  if (addListener !== null) {
    try { addListener('keydown', onKeyDown, true) } catch { /* keyboard shortcut is optional */ }
  }
  return {
    update (next) {
      if (disposed) return
      sources = next ?? null
      syncMode()
      recompute()
      render()
    },
    clearSources () {
      if (disposed) return
      sources = null
      triage = EMPTY_TRIAGE
      render()
    },
    refresh () {
      if (disposed) return
      syncMode()
      render()
    },
    jump,
    jumpPrimary,
    dispose () {
      if (disposed) return
      disposed = true
      revealer.dispose()
      if (removeListener !== null) {
        try { removeListener('keydown', onKeyDown, true) } catch { /* already unloading */ }
      }
      if (bar !== null) {
        try {
          if (bar.parentNode !== null && bar.parentNode !== undefined && typeof bar.parentNode.removeChild === 'function') bar.parentNode.removeChild(bar)
        } catch { /* already detached */ }
        bar = null
      }
      lastKey = ''
    },
  }
}
