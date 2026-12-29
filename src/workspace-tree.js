// Everforest "workspace tree status" for the DSH sidebar (Issue #1, plan B).
//
// The request: with long-running Sessions spread over several nested
// Workspaces, a folded Workspace row should carry the state of its Sessions
// (waiting for confirmation, running, finished-but-unread), while the running
// Session row itself gets a soft green surface.  The user scoped the whole
// feature to the "Workspace Tree" grouping mode (`groupBy === 'workspace-tree'`);
// "WorkSpace" (sibling sections) and the flat list keep their current look.
//
// Why this cannot be pure CSS: when a Workspace is folded DSH unmounts both its
// child Workspaces and its Session rows (`ui-workspace` `deriveGroups` returns
// `sessions: expanded ? ... : []`, `renderGroup` renders no `childRows`).  A
// folded row therefore has no status-bearing descendant in the DOM, so `:has()`
// cannot see the hidden Sessions.  This module supplies the missing facts:
//
//   1. Read the persisted sidebar grouping (`dsh.workspace.view.vN` in
//      localStorage, the `groupBy` field) and mark `<html>` with
//      `data-everforest-workspace-tree="on"` only while the mode is
//      `workspace-tree`.
//   2. Aggregate the client Session status table over each Workspace and its
//      descendants.  DSH's own Workspace Tree nests Workspaces by their nearest
//      registered canonical ancestor path, so the aggregation follows the same
//      path-containment rule (`owningParentPath` mirrors ui-workspace's
//      `owningParentFolder`).  Inputs are the public client services
//      `ctx.workspaces.list`, `ctx.sessions.list` and `ctx.uiSession.sessionStatus`
//      (running / pendingInteraction / completionUnread), injected softly from
//      `client-entry.js`; without them the feature simply stays dark.
//   3. Write two data attributes on the matching Workspace rows
//      (`data-everforest-workspace-status` = the highest-priority state,
//      `data-everforest-workspace-count` = active Session count).  The stylesheet
//      only paints a row while `aria-expanded="false"`; expanding the row hands
//      the state back to the visible Session rows (the B plan's "展开退静").
//      The DOM marker is a data attribute, never an injected node, and the
//      trailing dot / count are CSS pseudo-elements so React never owns or
//      reconciles them.
//
// Status precedence follows DSH's `sessionStatuses`: a pending interaction
// (approval / plan review / question) outranks live work, which outranks an
// unread completion.  A failed unread completion still counts as "finished,
// not read" here (the row fill has no separate error state).  Archived,
// subagent, side and blank Sessions are left out, matching what the sidebar
// actually lists.  Running subagent *catalogs* are not part of the public
// status table; a parent Session whose own running flag is false but whose
// children are still running is outside this aggregation.
//
// The stylesheet also paints the running Session row surface (`rowOngoing`) and
// overrides the running-title glare / spinner ink while the tree mode is on,
// so the green title keeps its measured G24 / G25 floors on the new surface.
// The colors are derived from the same `colorModeRoles()` tables the rest of
// the theme uses; light·soft's row reuses that variant's documented sub-4.5
// trade-off (4.2 / 4.1) because its cream sidebar leaves the green wash only
// 0.04 L* away from the column.

import { DEFAULT_STATE, SCHEMES, STRENGTHS } from './palette.js'
import { COLOR_MODE_ATTRS, colorModeRoles } from './color-mode.js'
import { DSH_ANCHORS, buildVariantRoles, cssRule } from './css-utils.js'
import { contrastRatio, mix } from './color.js'
import { tokensFor } from './tokens.js'
import {
  RUNNING_SESSION_ROW,
  RUNNING_TITLE_BAND_VAR,
  RUNNING_TITLE_DARK_BAND_CONTRAST,
  RUNNING_TITLE_DARK_RESTING_CONTRAST,
  RUNNING_TITLE_LIGHT_BAND_CONTRAST,
  RUNNING_TITLE_LIGHT_RESTING_CONTRAST,
  RUNNING_TITLE_REST_VAR,
  runningTitleRoles,
} from './running-title.js'

/** The `<html>` attribute that scopes every rule of this feature. */
export const WORKSPACE_TREE_ATTR = 'data-everforest-workspace-tree'

/** localStorage prefix of DSH's workspace-browser view store (`v5` on 0.4.0-rc.1). */
export const WORKSPACE_TREE_STORAGE_PREFIX = 'dsh.workspace.view.'

/** The grouping value whose DOM gets the feature. */
export const WORKSPACE_TREE_GROUP_BY = 'workspace-tree'

/** Row data marker: the aggregate's highest-priority state. */
export const WORKSPACE_STATUS_ATTR = 'data-everforest-workspace-status'

/** Row data marker: number of active Sessions in the aggregate. */
export const WORKSPACE_COUNT_ATTR = 'data-everforest-workspace-count'

/** Pseudo-element spinner keyframes for a folded running Workspace row. */
export const WORKSPACE_STATUS_SPIN = 'everforest-workspace-status-spin'

/** Highest priority first, same order as DSH's session row statuses. */
export const WORKSPACE_STATUS_STATES = Object.freeze(['warning', 'ongoing', 'done'])

/** Every Workspace row in the DSH sidebar tree. */
export const WORKSPACE_TREE_ROW = DSH_ANCHORS.workspaceRow

/** The scope prefix of every always-on rule emitted by this module. */
export const WORKSPACE_TREE_SCOPE = `html[${WORKSPACE_TREE_ATTR}="on"] body`

/**
 * Read the sidebar grouping from DSH's persisted view store.
 *
 * The store key carries a version suffix; the highest parseable `vN` wins so a
 * later DSH release that migrates v5 → v6 keeps working without a code change.
 * A missing / unreadable store returns `null`, which keeps the feature off (the
 * safe default: "WorkSpace" and the flat list must never be painted).
 *
 * @param {Storage | null | undefined} storage - `window.localStorage` (or a double in tests).
 * @returns {string | null} the stored `groupBy` value, or null.
 */
export function readWorkspaceGroupBy (storage) {
  if (storage === null || storage === undefined) return null
  if (typeof storage.length !== 'number' || typeof storage.key !== 'function' || typeof storage.getItem !== 'function') return null
  let bestVersion = -1
  let bestGroupBy = null
  for (let index = 0; index < storage.length; index += 1) {
    let key = null
    try {
      key = storage.key(index)
    } catch {
      key = null
    }
    if (typeof key !== 'string' || !key.startsWith(WORKSPACE_TREE_STORAGE_PREFIX)) continue
    const suffix = key.slice(WORKSPACE_TREE_STORAGE_PREFIX.length)
    const version = /^v(\d+)$/.exec(suffix)
    if (version === null) continue
    const number = Number(version[1])
    if (number < bestVersion) continue
    let value = null
    try {
      value = JSON.parse(storage.getItem(key))
    } catch {
      value = null
    }
    if (value === null || typeof value !== 'object' || typeof value.groupBy !== 'string') continue
    bestVersion = number
    bestGroupBy = value.groupBy
  }
  return bestGroupBy
}

/**
 * Whether the sidebar is currently grouped as a Workspace Tree.
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
export function isWorkspaceTreeMode (storage) {
  return readWorkspaceGroupBy(storage) === WORKSPACE_TREE_GROUP_BY
}

/**
 * DSH's path spelling for containment checks: on Windows both separators
 * count, trailing separators are dropped, POSIX backslashes stay literal.
 * Mirrors `folderPath` in ui-workspace's tree.
 * @param {string} path
 * @returns {string}
 */
function folderPath (path) {
  const windows = /^[A-Za-z]:[/\\]/.test(path) || path.startsWith('\\\\')
  return (windows ? path.replaceAll('\\', '/') : path).replace(/\/+$/, '')
}

/**
 * The nearest registered ancestor directory of `path`, excluding the directory
 * itself.  DSH uses the longest matching prefix; paths compare case-sensitively
 * and are not symlink-resolved.  Mirrors ui-workspace's `owningParentFolder`.
 * @param {string | undefined} path - candidate Workspace directory.
 * @param {readonly string[]} parents - registered Workspace directories.
 * @returns {string | undefined} the owning parent path, if any.
 */
export function owningParentPath (path, parents) {
  if (typeof path !== 'string' || path === '') return undefined
  const child = folderPath(path)
  let owner
  let length = -1
  for (const parent of parents) {
    if (typeof parent !== 'string' || parent === '') continue
    const root = folderPath(parent)
    if (root.length > length && child !== root && child.startsWith(`${root}/`)) {
      owner = parent
      length = root.length
    }
  }
  return owner
}

/**
 * Parent Workspace of every registered Workspace, keyed by workspace id.
 * @param {ReadonlyArray<{ workspaceId: string, path?: string }>} workspaces
 * @returns {Map<string, string | undefined>}
 */
export function parentWorkspaceMap (workspaces) {
  const parents = new Map()
  const list = Array.isArray(workspaces) ? workspaces : []
  const idsByPath = new Map()
  const paths = []
  for (const workspace of list) {
    if (workspace === null || workspace === undefined || typeof workspace !== 'object') continue
    if (typeof workspace.path !== 'string' || workspace.path === '') continue
    if (idsByPath.has(workspace.path)) continue
    idsByPath.set(workspace.path, workspace.workspaceId)
    paths.push(workspace.path)
  }
  for (const workspace of list) {
    if (workspace === null || workspace === undefined || typeof workspace !== 'object') continue
    const owner = owningParentPath(workspace.path, paths)
    parents.set(workspace.workspaceId, owner === undefined ? undefined : idsByPath.get(owner))
  }
  return parents
}

/**
 * The primary state of one Session status record, in DSH's precedence:
 * pending interaction > running > unread completion.
 * @param {{ running?: boolean, pendingInteraction?: unknown, completionUnread?: boolean } | null | undefined} status
 * @returns {'warning' | 'ongoing' | 'done' | null}
 */
export function sessionPrimaryState (status) {
  if (status === null || status === undefined || typeof status !== 'object') return null
  if (status.pendingInteraction !== undefined && status.pendingInteraction !== null) return 'warning'
  if (status.running === true) return 'ongoing'
  if (status.completionUnread === true) return 'done'
  return null
}

/**
 * Whether one Session is listed in the sidebar at all: archived Sessions are
 * hidden (or greyed without a status slot), subagent / side Sessions are not
 * rows, and only the selected blank Session ever appears — a blank Session
 * carries no status anyway, so blanks are skipped.
 * @param {string} sessionId
 * @param {Record<string, object>} summaries
 * @param {ReadonlySet<string>} archived
 * @returns {boolean}
 */
function listedSession (sessionId, summaries, archived) {
  const summary = summaries[sessionId]
  if (summary === null || summary === undefined || typeof summary !== 'object') return false
  if (summary.blank === true) return false
  if (summary.origin === 'subagent' || summary.origin === 'side') return false
  return !archived.has(sessionId)
}

/**
 * One aggregate record of a Workspace subtree.
 * @typedef {{ warning: number, ongoing: number, done: number, total: number, primary: 'warning' | 'ongoing' | 'done' | null }} WorkspaceAggregate
 */

/**
 * Aggregate Session statuses per Workspace, including every descendant
 * Workspace reachable through canonical path containment.
 *
 * Inputs are plain snapshots so this stays a pure function:
 *   - `workspaces`: `ctx.workspaces.list.getSnapshot()` (items + archivedSessionIds)
 *   - `sessions`: `ctx.sessions.list.getSnapshot()` (`ids` + `byId` summaries)
 *   - `statuses`: `ctx.uiSession.sessionStatus.getSnapshot()` (Map by Session id)
 *   - `archivedSessionIds`: the Workspace snapshot's archive set
 * The ungrouped bucket (key `''`, DSH's `UNGROUPED_KEY`) aggregates Sessions
 * outside every Workspace; it has no children.
 *
 * @param {object} [input]
 * @param {ReadonlyArray<{ workspaceId: string, path?: string, sessionIds?: readonly string[] }>} [input.workspaces]
 * @param {{ ids?: readonly string[], byId?: Record<string, object> } | null} [input.sessions]
 * @param {Map<string, object> | ReadonlyMap<string, object> | null} [input.statuses]
 * @param {readonly string[]} [input.archivedSessionIds]
 * @returns {Map<string, WorkspaceAggregate>} keyed by Workspace id (plus `''`).
 */
export function aggregateWorkspaceStatuses (input = {}) {
  const workspaces = Array.isArray(input.workspaces) ? input.workspaces : []
  const sessions = input.sessions !== null && input.sessions !== undefined && typeof input.sessions === 'object' ? input.sessions : {}
  const summaries = sessions.byId !== null && sessions.byId !== undefined && typeof sessions.byId === 'object' ? sessions.byId : {}
  const sessionIds = Array.isArray(sessions.ids) ? sessions.ids : Object.keys(summaries)
  const statuses = input.statuses !== null && input.statuses !== undefined && typeof input.statuses.get === 'function' ? input.statuses : null
  const archived = new Set(Array.isArray(input.archivedSessionIds) ? input.archivedSessionIds : [])
  const empty = () => ({ warning: 0, ongoing: 0, done: 0 })
  /** @param {{warning: number, ongoing: number, done: number}} counts */
  const countSession = (counts, sessionId) => {
    if (!listedSession(sessionId, summaries, archived)) return
    const state = sessionPrimaryState(statuses === null ? null : statuses.get(sessionId))
    if (state !== null) counts[state] += 1
  }
  const own = new Map()
  const accounted = new Set()
  for (const workspace of workspaces) {
    if (workspace === null || workspace === undefined || typeof workspace !== 'object') continue
    const counts = empty()
    const seen = new Set()
    const members = Array.isArray(workspace.sessionIds) ? workspace.sessionIds : []
    for (const sessionId of members) {
      accounted.add(sessionId)
      if (seen.has(sessionId)) continue
      seen.add(sessionId)
      countSession(counts, sessionId)
    }
    own.set(workspace.workspaceId, counts)
  }
  const ungrouped = empty()
  for (const sessionId of sessionIds) {
    if (accounted.has(sessionId)) continue
    countSession(ungrouped, sessionId)
  }
  own.set('', ungrouped)

  const parents = parentWorkspaceMap(workspaces)
  const children = new Map()
  for (const workspace of workspaces) {
    if (workspace === null || workspace === undefined || typeof workspace !== 'object') continue
    const parent = parents.get(workspace.workspaceId)
    if (parent === undefined || parent === workspace.workspaceId) continue
    const list = children.get(parent)
    if (list === undefined) children.set(parent, [workspace.workspaceId])
    else list.push(workspace.workspaceId)
  }
  const totals = new Map()
  const compute = (workspaceId, visiting) => {
    if (totals.has(workspaceId)) return totals.get(workspaceId)
    if (visiting.has(workspaceId)) return empty()
    visiting.add(workspaceId)
    const total = { ...(own.get(workspaceId) ?? empty()) }
    for (const child of children.get(workspaceId) ?? []) {
      const sub = compute(child, visiting)
      total.warning += sub.warning
      total.ongoing += sub.ongoing
      total.done += sub.done
    }
    visiting.delete(workspaceId)
    totals.set(workspaceId, total)
    return total
  }
  const aggregates = new Map()
  for (const workspace of workspaces) {
    if (workspace === null || workspace === undefined || typeof workspace !== 'object') continue
    if (aggregates.has(workspace.workspaceId)) continue
    const counts = compute(workspace.workspaceId, new Set())
    aggregates.set(workspace.workspaceId, summarize(counts))
  }
  aggregates.set('', summarize(ungrouped))
  return aggregates
}

/**
 * Turn one count triple into the frozen aggregate record.
 * @param {{ warning: number, ongoing: number, done: number }} counts
 * @returns {WorkspaceAggregate}
 */
function summarize (counts) {
  let primary = null
  if (counts.warning > 0) primary = 'warning'
  else if (counts.ongoing > 0) primary = 'ongoing'
  else if (counts.done > 0) primary = 'done'
  return Object.freeze({
    warning: counts.warning,
    ongoing: counts.ongoing,
    done: counts.done,
    total: counts.warning + counts.ongoing + counts.done,
    primary,
  })
}

/**
 * Whether `color` reaches `target` on every surface.
 * @param {string} color
 * @param {readonly string[]} surfaces
 * @param {number} target
 * @returns {boolean}
 */
function meetsOn (color, surfaces, target) {
  return surfaces.every((surface) => contrastRatio(color, surface) >= target)
}

/**
 * Mix `color` toward `toward` until it clears `target` on every surface.
 * @param {string} color
 * @param {readonly string[]} surfaces
 * @param {number} target
 * @param {string} toward
 * @returns {string}
 */
function mixToMeet (color, surfaces, target, toward) {
  if (meetsOn(color, surfaces, target)) return color
  for (let step = 1; step <= 100; step += 1) {
    const value = mix(color, toward, step / 100)
    if (meetsOn(value, surfaces, target)) return value
  }
  return mix(color, toward, 1)
}

/**
 * The colours of one variant's workspace-tree surfaces:
 *   - `warning` / `ongoing` / `done`: the folded-row fill, its hover fill, the
 *     label ink and the trailing dot colour;
 *   - `runningRest` / `runningBand`: the running title's two colours on the
 *     new running-row surface (the spinner reuses `runningRest`).
 * @typedef {object} WorkspaceTreeRoles
 * @property {{ fill: string, fillHover: string, ink: string, dot: string }} warning
 * @property {{ fill: string, fillHover: string, ink: string, dot: string }} ongoing
 * @property {{ fill: string, fillHover: string, ink: string, dot: string }} done
 * @property {string} runningRest
 * @property {string} runningBand
 */

/**
 * The six variants' workspace-tree roles.
 * @returns {Record<string, WorkspaceTreeRoles>}
 */
export function workspaceTreeRoles () {
  return buildVariantRoles((scheme, strength) => {
    const variant = `${scheme}-${strength}`
    const state = { ...DEFAULT_STATE, [scheme]: strength }
    const overlay = tokensFor(state)
    const pick = (name) => overlay[name][scheme]
    const base = colorModeRoles()[variant]
    const title = runningTitleRoles()[variant]
    const ink = pick('--dsw-alias-label-primary')
    const inverted = pick('--dsw-alias-label-primary-inverted')
    const warnInk = scheme === 'dark' ? inverted : ink
    // The folded row's dot / spinner sits on a coloured fill, not on the plain
    // sidebar: lift the semantic hue until it clears 3:1 on both fills.  The
    // dark waiting row follows the existing deep-ink rule (G13).
    const warnDot = scheme === 'dark'
      ? inverted
      : mixToMeet(base.dotWarn, [base.rowWarn, base.rowWarnHover], 3, ink)
    const doneDot = mixToMeet(base.dotDone, [base.rowDone, base.rowDoneHover], 3, ink)
    const ongoingSurfaces = [base.rowOngoing, base.rowOngoingHover]
    const toward = scheme === 'light' ? '#000000' : '#ffffff'
    // The running title glare is always away from the canvas (light deepens,
    // dark lifts).  Only the variants whose default pair misses G24/G25 on the
    // new surface actually move; light·hard / medium keep the palette green.
    const runningRest = mixToMeet(
      title.rest,
      ongoingSurfaces,
      scheme === 'light' ? RUNNING_TITLE_LIGHT_RESTING_CONTRAST : RUNNING_TITLE_DARK_RESTING_CONTRAST,
      toward
    )
    const runningBand = mixToMeet(
      title.band,
      ongoingSurfaces,
      scheme === 'light' ? RUNNING_TITLE_LIGHT_BAND_CONTRAST : RUNNING_TITLE_DARK_BAND_CONTRAST,
      toward
    )
    return Object.freeze({
      warning: Object.freeze({ fill: base.rowWarn, fillHover: base.rowWarnHover, ink: warnInk, dot: warnDot }),
      ongoing: Object.freeze({ fill: base.rowOngoing, fillHover: base.rowOngoingHover, ink, dot: runningRest }),
      done: Object.freeze({ fill: base.rowDone, fillHover: base.rowDoneHover, ink, dot: doneDot }),
      runningRest,
      runningBand,
    })
  })
}

/**
 * The scope of one variant while the tree mode is on.
 * @param {'light' | 'dark'} scheme
 * @param {'hard' | 'medium' | 'soft'} strength
 * @returns {string}
 */
function treeVariantScope (scheme, strength) {
  return scheme === 'dark'
    ? `html[${WORKSPACE_TREE_ATTR}="on"][${COLOR_MODE_ATTRS.dark}="${strength}"] body[data-ds-dark-theme]`
    : `html[${WORKSPACE_TREE_ATTR}="on"][${COLOR_MODE_ATTRS.light}="${strength}"] body:not([data-ds-dark-theme])`
}

/**
 * The complete workspace-tree stylesheet: six tree-scoped variant variable
 * blocks, the status-to-row mapping, the folded-row paint (fill, ink, trailing
 * dot / spinner / count), the running Session row surface + title/spinner ink
 * overrides, and the spinner keyframes / reduced-motion opt-out.
 * @returns {string}
 */
export function workspaceTreeStyles () {
  const roles = workspaceTreeRoles()
  const rules = []
  for (const scheme of SCHEMES) {
    for (const strength of STRENGTHS) {
      const role = roles[`${scheme}-${strength}`]
      rules.push(cssRule(treeVariantScope(scheme, strength), [
        ['--everforest-wt-warning-fill', role.warning.fill],
        ['--everforest-wt-warning-fill-hover', role.warning.fillHover],
        ['--everforest-wt-warning-ink', role.warning.ink],
        ['--everforest-wt-warning-dot', role.warning.dot],
        ['--everforest-wt-ongoing-fill', role.ongoing.fill],
        ['--everforest-wt-ongoing-fill-hover', role.ongoing.fillHover],
        ['--everforest-wt-ongoing-ink', role.ongoing.ink],
        ['--everforest-wt-ongoing-dot', role.ongoing.dot],
        ['--everforest-wt-done-fill', role.done.fill],
        ['--everforest-wt-done-fill-hover', role.done.fillHover],
        ['--everforest-wt-done-ink', role.done.ink],
        ['--everforest-wt-done-dot', role.done.dot],
        [RUNNING_TITLE_REST_VAR, role.runningRest],
        [RUNNING_TITLE_BAND_VAR, role.runningBand],
      ]))
    }
  }
  const collapsedBase = `${WORKSPACE_TREE_SCOPE} ${WORKSPACE_TREE_ROW}[aria-expanded="false"]`
  for (const status of WORKSPACE_STATUS_STATES) {
    rules.push(cssRule(`${collapsedBase}[${WORKSPACE_STATUS_ATTR}="${status}"]`, [
      ['--everforest-wt-fill', `var(--everforest-wt-${status}-fill)`],
      ['--everforest-wt-fill-hover', `var(--everforest-wt-${status}-fill-hover)`],
      ['--everforest-wt-row-ink', `var(--everforest-wt-${status}-ink)`],
      ['--everforest-wt-row-dot', `var(--everforest-wt-${status}-dot)`],
    ]))
  }
  const collapsed = `${collapsedBase}[${WORKSPACE_STATUS_ATTR}]`
  rules.push(cssRule(collapsed, [
    ['background-color', 'var(--everforest-wt-fill)'],
    ['color', 'var(--everforest-wt-row-ink)'],
  ]))
  rules.push(cssRule(`${collapsed}:hover`, [
    ['background-color', 'var(--everforest-wt-fill-hover)'],
  ]))
  const inkSelectors = [
    '> [class*="folder"]',
    '> [class*="chevron"]',
    DSH_ANCHORS.projectText,
    '[class*="rowActions"]',
    'button',
    'button:hover',
    '[class*="iconButton"]',
    '[class*="iconButton"]:hover',
  ].map((suffix) => `${collapsed} ${suffix}`)
  rules.push(cssRule(inkSelectors, [
    ['color', 'var(--everforest-wt-row-ink)'],
  ]))
  rules.push(cssRule(`${collapsed}::before`, [
    ['content', '""'],
    ['order', '1'],
    ['flex', 'none'],
    ['box-sizing', 'border-box'],
    ['width', '7px'],
    ['height', '7px'],
    ['border-radius', '9999px'],
    ['background-color', 'var(--everforest-wt-row-dot)'],
  ]))
  rules.push(cssRule(`${collapsed}[${WORKSPACE_STATUS_ATTR}="ongoing"]::before`, [
    ['width', '10px'],
    ['height', '10px'],
    ['background-color', 'transparent'],
    ['border', '1.5px solid color-mix(in srgb, var(--everforest-wt-row-dot) 28%, transparent)'],
    ['border-top-color', 'var(--everforest-wt-row-dot)'],
    ['animation', `${WORKSPACE_STATUS_SPIN} 0.9s linear infinite`],
  ]))
  rules.push(cssRule(`${collapsed}::after`, [
    ['content', `attr(${WORKSPACE_COUNT_ATTR})`],
    ['order', '2'],
    ['flex', 'none'],
    ['color', 'var(--everforest-wt-row-ink)'],
    ['font-size', '11px'],
    ['font-weight', '600'],
    ['line-height', '16px'],
    ['font-variant-numeric', 'tabular-nums'],
  ]))
  // The running Session row surface and its leading spinner.  The glare colours
  // come from the per-variant body variables above; the spinner is re-inked
  // with the same measured colour because running-spinner.js paints a literal.
  rules.push(cssRule(`${WORKSPACE_TREE_SCOPE} ${RUNNING_SESSION_ROW}`, [
    ['background-color', 'var(--everforest-wt-ongoing-fill)'],
  ]))
  rules.push(cssRule(`${WORKSPACE_TREE_SCOPE} ${RUNNING_SESSION_ROW}:hover`, [
    ['background-color', 'var(--everforest-wt-ongoing-fill-hover)'],
  ]))
  for (const scheme of SCHEMES) {
    for (const strength of STRENGTHS) {
      rules.push(cssRule(`${treeVariantScope(scheme, strength)} ${RUNNING_SESSION_ROW} [data-state="ongoing"]`, [
        ['color', 'var(--everforest-wt-ongoing-dot)'],
      ]))
    }
  }
  rules.push(`@keyframes ${WORKSPACE_STATUS_SPIN} {
  to { transform: rotate(360deg); }
}`)
  rules.push(`@media (prefers-reduced-motion: reduce) {
  ${collapsed}[${WORKSPACE_STATUS_ATTR}="ongoing"]::before {
    animation: none;
  }
}`)
  return rules.join('\n\n')
}

/**
 * Write or clear the `<html>` tree-mode marker.
 * @param {object | null | undefined} root - `document.documentElement`.
 * @param {boolean} on
 */
export function writeWorkspaceTreeMode (root, on) {
  if (root === null || root === undefined) return
  if (on) {
    if (typeof root.setAttribute === 'function') root.setAttribute(WORKSPACE_TREE_ATTR, 'on')
  } else if (typeof root.removeAttribute === 'function') {
    root.removeAttribute(WORKSPACE_TREE_ATTR)
  }
}

/**
 * Write the aggregate markers onto the matching Workspace rows (or clear them
 * when the feature is off / the aggregate has no active Session).
 * @param {object} doc - the DOM document.
 * @param {Map<string, WorkspaceAggregate>} aggregates
 * @param {boolean} treeMode
 */
export function markWorkspaceStatusRows (doc, aggregates, treeMode) {
  if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
  let rows
  try {
    rows = doc.querySelectorAll('[role="treeitem"][data-row-key^="workspace:"]')
  } catch {
    return
  }
  if (rows === null || rows === undefined) return
  for (const row of rows) {
    if (row === null || row === undefined || typeof row.getAttribute !== 'function') continue
    const rowKey = row.getAttribute('data-row-key') ?? ''
    const key = rowKey.slice('workspace:'.length)
    const aggregate = treeMode && aggregates instanceof Map ? aggregates.get(key) : undefined
    if (aggregate === undefined || aggregate.primary === null || aggregate.total <= 0) {
      if (typeof row.removeAttribute === 'function') {
        row.removeAttribute(WORKSPACE_STATUS_ATTR)
        row.removeAttribute(WORKSPACE_COUNT_ATTR)
      }
      continue
    }
    if (typeof row.setAttribute !== 'function') continue
    if (row.getAttribute(WORKSPACE_STATUS_ATTR) !== aggregate.primary) {
      row.setAttribute(WORKSPACE_STATUS_ATTR, aggregate.primary)
    }
    const count = String(aggregate.total)
    if (row.getAttribute(WORKSPACE_COUNT_ATTR) !== count) {
      row.setAttribute(WORKSPACE_COUNT_ATTR, count)
    }
  }
}

/**
 * Mount the tree-mode marker + DOM annotation and return its controller.
 *
 * The controller is deliberately DOM-light: it watches the document for
 * sidebar re-renders, polls the persisted grouping (same-window `storage`
 * events never fire for a write made by the page itself), and applies the
 * latest aggregate on service updates.  Everything is a no-op in DOM-less
 * contexts / when DSH exposes no view store.
 *
 * @param {{ document?: object, window?: object, storage?: Storage | null }} [options]
 * @returns {{ update: (sources: object) => void, clearSources: () => void, refresh: () => void, dispose: () => void }}
 */
export function installWorkspaceTreeStatus (options = {}) {
  const doc = options.document
  const win = options.window
  const storage = options.storage ?? null
  const noop = {
    update () {},
    clearSources () {},
    refresh () {},
    dispose () {},
  }
  if (doc === null || doc === undefined || doc.documentElement === null || doc.documentElement === undefined) return noop
  let sources = null
  let aggregates = new Map()
  let treeOn = false
  let disposed = false
  let frame = null
  let timer = null
  let warned = false
  const Observer = typeof MutationObserver === 'function'
    ? MutationObserver
    : win !== null && win !== undefined && typeof win.MutationObserver === 'function'
      ? win.MutationObserver
      : null
  const requestFrame = win !== null && win !== undefined && typeof win.requestAnimationFrame === 'function'
    ? win.requestAnimationFrame.bind(win)
    : null
  const cancelFrame = win !== null && win !== undefined && typeof win.cancelAnimationFrame === 'function'
    ? win.cancelAnimationFrame.bind(win)
    : null
  const setTimer = win !== null && win !== undefined && typeof win.setInterval === 'function'
    ? win.setInterval.bind(win)
    : typeof setInterval === 'function'
      ? setInterval
      : null
  const clearTimer = win !== null && win !== undefined && typeof win.clearInterval === 'function'
    ? win.clearInterval.bind(win)
    : typeof clearInterval === 'function'
      ? clearInterval
      : null
  const addListener = win !== null && win !== undefined && typeof win.addEventListener === 'function'
    ? win.addEventListener.bind(win)
    : null
  const removeListener = win !== null && win !== undefined && typeof win.removeEventListener === 'function'
    ? win.removeEventListener.bind(win)
    : null

  const recompute = () => {
    if (sources === null) {
      aggregates = new Map()
      return
    }
    try {
      aggregates = aggregateWorkspaceStatuses(sources)
    } catch (error) {
      aggregates = new Map()
      if (!warned && typeof console !== 'undefined' && typeof console.warn === 'function') {
        warned = true
        console.warn('[everforest] workspace status aggregation failed; the folded rows stay unmarked', error)
      }
    }
  }
  const syncMode = () => {
    let next = false
    try {
      next = isWorkspaceTreeMode(storage)
    } catch {
      next = false
    }
    if (next === treeOn) return false
    treeOn = next
    writeWorkspaceTreeMode(doc.documentElement, treeOn)
    return true
  }
  const apply = () => {
    markWorkspaceStatusRows(doc, aggregates, treeOn)
  }
  const refresh = () => {
    if (disposed) return
    syncMode()
    apply()
  }
  const schedule = () => {
    if (disposed) return
    if (requestFrame !== null) {
      if (frame !== null) return
      frame = requestFrame(() => {
        frame = null
        refresh()
      })
      return
    }
    refresh()
  }
  const touchesSidebar = (record) => {
    const target = record?.target
    if (target !== null && target !== undefined && typeof target.closest === 'function') {
      try {
        if (target.closest('[data-slot="sidebar"]') !== null) return true
      } catch {
        // A non-element target simply cannot be inside the sidebar.
      }
    }
    const added = record?.addedNodes
    if (added === null || added === undefined || typeof added.length !== 'number') return false
    for (let index = 0; index < added.length; index += 1) {
      const node = added[index]
      if (node === null || node === undefined || node.nodeType !== 1 || typeof node.matches !== 'function') continue
      if (node.matches('[data-slot="sidebar"], [role="treeitem"][data-row-key^="workspace:"]')) return true
      if (typeof node.querySelector === 'function' && node.querySelector('[data-slot="sidebar"], [role="treeitem"][data-row-key^="workspace:"]') !== null) return true
    }
    return false
  }
  let observer = null
  if (typeof Observer === 'function') {
    try {
      observer = new Observer((records) => {
        if (disposed) return
        for (const record of records) {
          if (touchesSidebar(record)) {
            schedule()
            return
          }
        }
      })
      observer.observe(doc.documentElement, { childList: true, subtree: true })
    } catch {
      observer = null
    }
  }
  const onStorage = () => refresh()
  if (addListener !== null && storage !== null) {
    try {
      addListener('storage', onStorage)
    } catch {
      // Storage events are only an optional fast path.
    }
  }
  if (setTimer !== null) timer = setTimer(refresh, 500)
  syncMode()
  apply()

  return {
    update (next) {
      if (disposed) return
      sources = next ?? null
      recompute()
      syncMode()
      apply()
    },
    clearSources () {
      if (disposed) return
      sources = null
      aggregates = new Map()
      apply()
    },
    refresh,
    dispose () {
      if (disposed) return
      disposed = true
      if (observer !== null) {
        try {
          observer.disconnect()
        } catch {
          // Already disconnected.
        }
      }
      if (timer !== null && clearTimer !== null) {
        try {
          clearTimer(timer)
        } catch {
          // The timer may already be gone with the window.
        }
      }
      if (frame !== null && cancelFrame !== null) {
        try {
          cancelFrame(frame)
        } catch {
          // The frame may already have run.
        }
      }
      if (removeListener !== null && storage !== null) {
        try {
          removeListener('storage', onStorage)
        } catch {
          // Ignore a window that is already unloading.
        }
      }
      treeOn = false
      writeWorkspaceTreeMode(doc.documentElement, false)
      try {
        markWorkspaceStatusRows(doc, new Map(), false)
      } catch {
        // The document may already be torn down.
      }
    },
  }
}
