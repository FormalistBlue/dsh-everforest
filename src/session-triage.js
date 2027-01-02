// Everforest A1: the global status triage bar for the DSH sidebar.
//
// The 2026-12-31 evaluation prototype (Desktop test.html, feature A1) adds a
// compact bar above the Workspace browser's list: three status chips (waiting
// for confirmation / running / unread) with their global counts.  Clicking a
// chip opens the next Session in that state.  The
// bar stays visible with zero counts (2026-12-31 request); only the `failed`
// chip is conditional and appears while at least one failed Session exists.
// The stylesheet hides the bar in the collapsed rail (no
// `[data-sidebar-scrollport]` ancestor).
//
// 2026-12-31 proposal 2 ("Editorial Colored-Ink Strip"): the dots, pipes and
// outer pill are gone.  Active statuses speak in guarded state-coloured ink
// with a 2px same-hue underline resting on one hairline across the bar; zero
// statuses fall back to a faint ink.  The running chip is a still ink like the
// other statuses (2026-12-31 request: no breathing effect).  Layout, counts,
// click targets did not change.
//
// Data comes from the same public snapshots the workspace-tree status module
// already receives: `workspaces.list`, `sessions.list`, `uiSession.sessionStatus`
// and the archive set.  `orderedListedSessionIds()` keeps the sidebar order,
// skipping archived, subagent, side and blank Sessions.  An unread completion
// that ended in an execution error counts in its own `failed` bucket instead
// of `unread` (listed under `error` in the Workspace Tree tray; its chip is
// only rendered while the count is non-zero).
//
// Navigation uses the public `ctx.uiWorkspace.openSession(sessionId)`; DSH
// folds Workspaces with an explicit `groupExpansion[id] = false` entry, which
// the app's own auto-expand skips, so the jump also expands the target's
// Workspace chain by clicking folded rows (children mount one frame later) and
// scrolls the Session row into view.  Without `uiWorkspace` the revealer falls
// back to clicking the Session row, which opens it through the same path as a
// pointer click.

import { DEFAULT_STATE, SCHEMES, STRENGTHS } from './palette.js'
import { alpha, contrastRatio, mix } from './color.js'
import { cssRule, variantScope } from './css-utils.js'
import { tokensFor } from './tokens.js'
import { LOCALES, normalizeLocaleId, resolveDocumentLocale } from './locale.js'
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

/** The bar's status order used by `jumpPrimary` (failure outranks unread). */
export const TRIAGE_SHORTCUT_ORDER = Object.freeze(['warning', 'failed', 'unread', 'ongoing'])

/** Minimum contrast for the status ink on the sidebar. */
const TRIAGE_TEXT_CONTRAST = 4.5

/**
 * Light-mode status ink floor for the non-error states. The bright status hues
 * lose their clean colour once guarded to 4.5:1 on the cream sidebar (green
 * turns dark olive, blue turns navy, yellow turns ochre), so warning / ongoing
 * / done use the theme's existing 3:1 accent-text floor — the same floor
 * color-mode gives h5/h6, emphasis and links. The failed red and every dark
 * ink keep 4.5:1.
 */
const TRIAGE_LIGHT_INK_CONTRAST = 3

/** Status key -> the workspace-tree / token colour key it reuses. */
const TRIAGE_STATUS_VARS = Object.freeze({
  warning: 'warning',
  ongoing: 'ongoing',
  unread: 'done',
  failed: 'error',
})

/** Colour keys under `--everforest-triage-*`. */
const TRIAGE_COLOR_KEYS = Object.freeze(['warning', 'ongoing', 'done', 'error'])

// Light inks blend toward the palette's deepest slate so the status hue stays
// warm and muted while clearing AA on the cream sidebar; dark inks lift toward
// white.  This is the guard the proposal-2 prototype was drawn with.
const TRIAGE_LIGHT_INK_TOWARD = '#272E33'
const TRIAGE_DARK_INK_TOWARD = '#ffffff'

/** Faint ink weights of a zero-count status, per scheme (proposal 2). */
const TRIAGE_INK_ALPHA = Object.freeze({
  light: Object.freeze({ idleLabel: 0.50, idleCount: 0.42, hover: 0.09 }),
  dark: Object.freeze({ idleLabel: 0.46, idleCount: 0.38, hover: 0.10 }),
})

const EMPTY_TRIAGE = Object.freeze({
  counts: Object.freeze({ warning: 0, ongoing: 0, unread: 0, failed: 0 }),
  lists: Object.freeze({ warning: Object.freeze([]), ongoing: Object.freeze([]), unread: Object.freeze([]), failed: Object.freeze([]) }),
})

/** Status chip labels for one shipped locale, kept in sync with `src/locale.js`. */
function statusChips (id) {
  const dict = LOCALES[id] ?? LOCALES.en
  return Object.freeze({
    warning: dict['status.warning'],
    ongoing: dict['status.ongoing'],
    unread: dict['status.unread'],
    failed: dict['status.failed'],
  })
}

const TRIAGE_COPY = Object.freeze({
  zh: Object.freeze({
    groupLabel: '会话状态跳转',
    chip: statusChips('zh'),
    ariaName: statusChips('zh'),
    jumpTitle: (name, count) => `跳转到下一个${name}会话（${count} 个）`,
    jumpEmpty: (name) => `暂无${name}会话`,
  }),
  en: Object.freeze({
    groupLabel: 'Session status jumps',
    chip: statusChips('en'),
    ariaName: Object.freeze({ warning: 'waiting', ongoing: 'running', unread: 'completed', failed: 'failed' }),
    jumpTitle: (name, count) => `Jump to the next ${name} session (${count})`,
    jumpEmpty: (name) => `No ${name} sessions`,
  }),
  ja: Object.freeze({
    groupLabel: 'セッション状態ジャンプ',
    chip: statusChips('ja'),
    ariaName: statusChips('ja'),
    jumpTitle: (name, count) => `次の${name}セッションへ移動（${count} 件）`,
    jumpEmpty: (name) => `${name}セッションはありません`,
  }),
  es: Object.freeze({
    groupLabel: 'Saltos de estado de sesión',
    chip: statusChips('es'),
    ariaName: statusChips('es'),
    jumpTitle: (name, count) => `Ir a la siguiente sesión · ${name} (${count})`,
    jumpEmpty: (name) => `No hay sesiones · ${name}`,
  }),
  fr: Object.freeze({
    groupLabel: 'Accès rapide par état',
    chip: statusChips('fr'),
    ariaName: statusChips('fr'),
    jumpTitle: (name, count) => `Aller à la session suivante · ${name} (${count})`,
    jumpEmpty: (name) => `Aucune session · ${name}`,
  }),
  de: Object.freeze({
    groupLabel: 'Sitzungsstatus-Sprungleiste',
    chip: statusChips('de'),
    ariaName: statusChips('de'),
    jumpTitle: (name, count) => `Zur nächsten Sitzung springen · ${name} (${count})`,
    jumpEmpty: (name) => `Keine Sitzungen · ${name}`,
  }),
  ru: Object.freeze({
    groupLabel: 'Переход по статусам сессий',
    chip: statusChips('ru'),
    ariaName: statusChips('ru'),
    jumpTitle: (name, count) => `Перейти к следующей сессии · ${name} (${count})`,
    jumpEmpty: (name) => `Нет сессий · ${name}`,
  }),
  pt: Object.freeze({
    groupLabel: 'Atalhos de status da sessão',
    chip: statusChips('pt'),
    ariaName: statusChips('pt'),
    jumpTitle: (name, count) => `Ir para a próxima sessão · ${name} (${count})`,
    jumpEmpty: (name) => `Nenhuma sessão · ${name}`,
  }),
})

/** @param {string} locale */
function triageCopy (locale) {
  return TRIAGE_COPY[normalizeLocaleId(locale)] ?? TRIAGE_COPY.en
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

/**
 * Blend `color` toward `toward` until it clears `target` on `surface`.
 * @param {string} color
 * @param {string} surface
 * @param {string} toward
 * @param {number} [target]
 * @returns {string}
 */
function guardedStatusInk (color, surface, toward, target = TRIAGE_TEXT_CONTRAST) {
  if (contrastRatio(color, surface) >= target) return color
  for (let step = 1; step <= 100; step += 1) {
    const value = mix(color, toward, step / 100)
    if (contrastRatio(value, surface) >= target) return value
  }
  return mix(color, toward, 1)
}

let cachedTriageRoles = null

/**
 * The proposal-2 triage colours of the six variants: the state accents (the
 * workspace count-island marks, with the warning yellow), the guarded text
 * inks (AA 4.5 in dark; the 3:1 accent-text floor in light), their faint
 * zero-count weights, the hover wash and the bar's hairline.
 * @returns {Record<string, { surface: string, accent: Record<string, string>, ink: Record<string, string>, idleLabel: Record<string, string>, idleCount: Record<string, string>, hover: Record<string, string>, line: string }>}
 */
export function sessionTriageRoles () {
  if (cachedTriageRoles !== null) return cachedTriageRoles
  const treeRoles = workspaceTreeRoles()
  const roles = {}
  for (const scheme of SCHEMES) {
    for (const strength of STRENGTHS) {
      const variant = `${scheme}-${strength}`
      const state = { ...DEFAULT_STATE, [scheme]: strength }
      const overlay = tokensFor(state)
      const surface = overlay['--dsw-specific-sidebar-fill'][scheme]
      const borderBase = `#${overlay['--dsw-alias-border-l2'][scheme].slice(1, 7)}`
      const island = treeRoles[variant].island
      const toward = scheme === 'light' ? TRIAGE_LIGHT_INK_TOWARD : TRIAGE_DARK_INK_TOWARD
      const weights = TRIAGE_INK_ALPHA[scheme]
      const accent = {}
      const ink = {}
      const idleLabel = {}
      const idleCount = {}
      const hover = {}
      for (const key of TRIAGE_COLOR_KEYS) {
        const accentColor = island[key]
        accent[key] = accentColor
        const light = scheme === 'light'
        ink[key] = guardedStatusInk(
          accentColor,
          surface,
          light && key === 'warning' ? '#000000' : toward,
          light && key !== 'error' ? TRIAGE_LIGHT_INK_CONTRAST : TRIAGE_TEXT_CONTRAST
        )
        idleLabel[key] = alpha(ink[key], weights.idleLabel)
        idleCount[key] = alpha(ink[key], weights.idleCount)
        hover[key] = alpha(accentColor, weights.hover)
      }
      roles[variant] = Object.freeze({
        surface,
        accent: Object.freeze(accent),
        ink: Object.freeze(ink),
        idleLabel: Object.freeze(idleLabel),
        idleCount: Object.freeze(idleCount),
        hover: Object.freeze(hover),
        line: alpha(borderBase, scheme === 'light' ? 0.42 : 0.28),
      })
    }
  }
  cachedTriageRoles = Object.freeze(roles)
  return cachedTriageRoles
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

/** The A1 stylesheet: six variant blocks of guarded status inks plus the strip chrome. */
export function sessionTriageStyles () {
  const roles = sessionTriageRoles()
  const rules = []
  for (const scheme of SCHEMES) {
    for (const strength of STRENGTHS) {
      const role = roles[`${scheme}-${strength}`]
      rules.push(cssRule(variantScope(scheme, strength), [
        ['--everforest-triage-warning', role.accent.warning],
        ['--everforest-triage-ongoing', role.accent.ongoing],
        ['--everforest-triage-error', role.accent.error],
        ['--everforest-triage-done', role.accent.done],
        ...TRIAGE_COLOR_KEYS.flatMap((key) => [
          [`--everforest-triage-ink-${key}`, role.ink[key]],
          [`--everforest-triage-idle-${key}`, role.idleLabel[key]],
          [`--everforest-triage-idle-count-${key}`, role.idleCount[key]],
          [`--everforest-triage-hover-${key}`, role.hover[key]],
        ]),
        ['--everforest-triage-line', role.line],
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
    ['gap', '2px'],
    ['min-width', '0'],
    ['box-sizing', 'border-box'],
    ['padding', '0 2px'],
    ['border-bottom', '1px solid var(--everforest-triage-line)'],
    ['color', 'var(--dsw-alias-label-primary)'],
  ]))
  rules.push(cssRule('.ef-triage-chip', [
    ['position', 'relative'],
    ['appearance', 'none'],
    ['border', 'none'],
    ['background', 'transparent'],
    ['color', 'var(--dsw-alias-label-primary)'],
    ['cursor', 'pointer'],
    ['font', 'inherit'],
    ['font-size', '11.5px'],
    ['line-height', '1'],
    ['padding', '5px 3px 7.5px'],
    ['border-radius', '6px 6px 0 0'],
    ['display', 'inline-flex'],
    ['align-items', 'center'],
    ['justify-content', 'center'],
    ['gap', '4.5px'],
    ['flex', '1 1 auto'],
    ['min-width', '0'],
    ['white-space', 'nowrap'],
    ['transition', 'background-color 0.14s ease'],
  ]))
  rules.push(cssRule('.ef-triage-bar-4 .ef-triage-chip', [['gap', '3.5px']]))
  for (const [status, key] of Object.entries(TRIAGE_STATUS_VARS)) {
    rules.push(cssRule(`.ef-triage-chip[${TRIAGE_JUMP_ATTR}="${status}"]`, [
      ['--ef-triage-accent', `var(--everforest-triage-${key})`],
      ['--ef-triage-ink', `var(--everforest-triage-ink-${key})`],
      ['--ef-triage-idle', `var(--everforest-triage-idle-${key})`],
      ['--ef-triage-idle-count', `var(--everforest-triage-idle-count-${key})`],
      ['--ef-triage-hover', `var(--everforest-triage-hover-${key})`],
    ]))
  }
  rules.push(cssRule('.ef-triage-chip:hover:not(:disabled)', [
    ['background-color', 'var(--ef-triage-hover)'],
  ]))
  rules.push(cssRule('.ef-triage-chip:focus-visible', [
    ['outline', '2px solid var(--dsw-alias-brand-primary)'],
    ['outline-offset', '-2px'],
  ]))
  rules.push(cssRule('.ef-triage-chip:disabled', [
    ['cursor', 'default'],
  ]))
  rules.push(cssRule('.ef-triage-label', [
    ['min-width', '0'],
    ['overflow', 'hidden'],
    ['text-overflow', 'ellipsis'],
    ['color', 'var(--ef-triage-idle)'],
    ['font-weight', '500'],
  ]))
  rules.push(cssRule('.ef-triage-count', [
    ['font-variant-numeric', 'tabular-nums'],
    ['font-weight', '500'],
    ['color', 'var(--ef-triage-idle-count)'],
  ]))
  rules.push(cssRule('.ef-triage-chip-active .ef-triage-label', [
    ['color', 'var(--ef-triage-ink)'],
    ['font-weight', '600'],
  ]))
  rules.push(cssRule('.ef-triage-chip-active .ef-triage-count', [
    ['color', 'var(--ef-triage-ink)'],
    ['font-weight', '700'],
  ]))
  rules.push(cssRule('.ef-triage-chip-active::after', [
    ['content', '""'],
    ['position', 'absolute'],
    ['bottom', '-1px'],
    ['left', '16%'],
    ['right', '16%'],
    ['height', '2px'],
    ['border-radius', '9999px'],
    ['background-color', 'var(--ef-triage-accent)'],
    ['pointer-events', 'none'],
  ]))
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
 * @param {{ document?: object, window?: object, storage?: Storage | null, openSession?: (sessionId: string) => boolean, getLocale?: () => string | null | undefined }} [options]
 * @returns {{ update: (sources: object) => void, clearSources: () => void, refresh: () => void, jump: (status: string) => boolean, jumpPrimary: () => boolean, dispose: () => void }}
 */
export function installSessionTriage (options = {}) {
  const doc = options.document
  const win = options.window
  const storage = options.storage ?? null
  const getLocale = typeof options.getLocale === 'function' ? options.getLocale : null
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
  const revealer = createSessionRevealer({
    document: doc,
    window: win,
    openSession: options.openSession,
    getSources: () => sources,
    getMode: () => mode === undefined ? null : mode,
  })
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
    if (visibleStatuses.length === 4) inner.classList.add('ef-triage-bar-4')
    visibleStatuses.forEach((status) => {
      const count = counts[status] ?? 0
      const active = count > 0
      const name = copy.ariaName[status]
      const label = active ? copy.jumpTitle(name, count) : copy.jumpEmpty(name)
      const button = doc.createElement('button')
      button.type = 'button'
      button.className = active ? 'ef-triage-chip ef-triage-chip-active' : 'ef-triage-chip'
      button.setAttribute(TRIAGE_JUMP_ATTR, status)
      button.setAttribute('aria-label', label)
      button.title = label
      if (!active) {
        button.disabled = true
        button.setAttribute('aria-disabled', 'true')
      }
      const text = doc.createElement('span')
      text.className = 'ef-triage-label'
      text.textContent = copy.chip[status]
      const counter = doc.createElement('span')
      counter.className = 'ef-triage-count'
      counter.textContent = String(count)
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
    const locale = activeLocale()
    const copy = triageCopy(locale)
    const key = `${locale}|${counts.warning}|${counts.ongoing}|${counts.unread}|${counts.failed}`
    // The bar stays mounted and visible even when every count is zero (the
    // user asked for it on 2026-12-31): an empty state still reads as
    // 待确认 0 / 运行中 0 / 已完成 0, with the failed chip omitted.
    if (el.getAttribute('hidden') !== null) el.removeAttribute('hidden')
    if (key === lastKey) return
    lastKey = key
    el.setAttribute('aria-label', copy.groupLabel)
    try { build(copy, counts) } catch { /* the DOM may be tearing down */ }
  }
  function jump (status) {
    if (disposed || !TRIAGE_STATUSES.includes(status)) return false
    const modeChanged = syncMode()
    if (!modeChanged) recompute()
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
    const modeChanged = syncMode()
    if (!modeChanged) recompute()
    for (const status of TRIAGE_SHORTCUT_ORDER) {
      if ((triage.counts[status] ?? 0) > 0) return jump(status)
    }
    return false
  }
  return {
    update (next) {
      if (disposed) return
      sources = next ?? null
      const modeChanged = syncMode()
      if (!modeChanged) recompute()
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
      if (bar !== null) {
        try {
          if (typeof bar.removeEventListener === 'function') bar.removeEventListener('click', onClick)
          if (bar.parentNode !== null && bar.parentNode !== undefined && typeof bar.parentNode.removeChild === 'function') bar.parentNode.removeChild(bar)
        } catch { /* already detached */ }
        bar = null
      }
      lastKey = ''
    },
  }
}
