// Everforest "workspace tree status" for the DSH sidebar (Issue #1, plan B).
//
// The request: with long-running Sessions spread over several nested
// Workspaces, a folded Workspace row should carry the state of its Sessions
// (waiting for confirmation, running, finished-but-unread), while the running
// Session row itself gets a soft green surface.  The tree mode is
// `groupBy === 'workspace-tree'`; the "按工作区" flat Workspace grouping
// (`groupBy === 'workspace'`) shows the same folded-row fills and per-state
// count tray, while the single list keeps its current look.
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
//      paints the status fill / ink while `aria-expanded="false"` (the B plan's
//      "展开退静"); the count tray follows the visible Workspace tree: in the
//      Workspace Tree grouping only the deepest visible Workspace row of each
//      branch shows its tray (whether collapsed or an expanded leaf), while
//      expanded ancestors show none. The flat Workspace grouping shows the
//      tray on every marked row regardless of expansion (2026-12-31 request
//      and screenshot clarification).
//   4. Append one trailing metrics cluster ("canvas island") to each marked row
//      (`data-everforest-workspace-metrics`) holding one item per non-zero
//      state: warning / ongoing / error / done.  The cluster is a plain foreign child
//      appended after React's static row children (folder, chevron, text and
//      actions never change order), so React keeps reconciling its own nodes;
//      the app is never asked to render it.  The island itself always paints
//      on the clean canvas tone (`bg-base`) with label-primary numbers, so the
//      four counts stay legible on any of the four coloured row fills; only
//      the leading mark (dot / rotating ring) and the hairline separators
//      carry the state colours.  The row keeps its highest-priority fill.  While
//      the cluster is present the row carries
//      `data-everforest-workspace-breakdown` and the fallback leading dot /
//      total pseudo-elements are switched off; without it (an unexpected row,
//      or a host without DOM creation) the original dot + total still paints.
//      When the `workspaceStatusTray` switch is off the row carries
//      `data-everforest-workspace-no-tray`: the fill, ink and status attribute
//      stay, but neither the tray nor the fallback dot / total paints (2026-12-31
//      request: hiding the switch hides the whole indicator including the number).
//      An item is only shown for a non-zero count, so a single-state row still
//      reads as one number and a multi-state row adds up to the old total.
//
// Status precedence follows DSH's `sessionStatuses`: a pending interaction
// (approval / plan review / question) outranks live work, which outranks an
// unread completion.  An unread completion that ended with an execution error
// is its own `error` state (DSH's `completionFailed`, red dot), ranked after
// live work and before an ordinary unread completion.  Archived,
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
//
// 2026-12-31 request + clarification: the count tray is no longer tied to
// `aria-expanded`, but in the Workspace Tree it sits only on the deepest
// visible sub-Workspace of each branch ("展示到能见的最子工作区的位置"): a
// Workspace row that still has a visible child Workspace row shows no tray,
// while the deepest visible row — collapsed, or an expanded leaf — shows the
// merged subtree counts.  The coloured row fill / ink stays collapsed-only
// ("展开退静"). The flat grouping has no visible nesting and shows every
// marked row. The nested aggregation itself is unchanged.
//
// 2026-12-30 current-path marking: the controller also resolves the open
// Session's Workspace (and its registered ancestors in tree mode, self only in
// the flat Workspace grouping) from the same service snapshots and writes
// `data-everforest-workspace-current="self"|"ancestor"` on those rows. The
// stylesheet keeps the folder name / glyph green + bold (700, see
// `src/workspace-labels.js`) on top of the folded status fill instead of letting
// the row ink swallow it, and swaps that green for a guarded deep green on the
// dark folded-warning amber where the light text green measures only 1.3:1.

import { DEFAULT_STATE, SCHEMES, STRENGTHS, resolvePalette } from './palette.js'
import { COLOR_MODE_ATTRS, colorModeRoles } from './color-mode.js'
import { DSH_ANCHORS, buildVariantRoles, cssRule } from './css-utils.js'
import { contrastRatio, mix } from './color.js'
import { tokensFor } from './tokens.js'
import { LOCALES, normalizeLocaleId, resolveDocumentLocale } from './locale.js'
import { WORKSPACE_CURRENT_ATTR } from './workspace-labels.js'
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

/** The `<html>` attribute that scopes the nested Workspace Tree rules. */
export const WORKSPACE_TREE_ATTR = 'data-everforest-workspace-tree'

/** The `<html>` attribute that scopes the flat Workspace rows' count tray. */
export const WORKSPACE_FLAT_ATTR = 'data-everforest-workspace-flat'

/** localStorage prefix of DSH's workspace-browser view store (`v5` on 0.4.0-rc.1). */
export const WORKSPACE_TREE_STORAGE_PREFIX = 'dsh.workspace.view.'

/** The grouping value whose DOM gets the nested tree status rules. */
export const WORKSPACE_TREE_GROUP_BY = 'workspace-tree'

/**
 * The grouping value whose DOM gets the per-state tray on flat Workspace rows.
 * DSH's `flat` value is the single session list and is deliberately not
 * included: it has no Workspace rows to annotate.
 */
export const WORKSPACE_FLAT_GROUP_BY = 'workspace'

/** Row data marker: the aggregate's highest-priority state. */
export const WORKSPACE_STATUS_ATTR = 'data-everforest-workspace-status'

/** Row data marker: number of active Sessions in the aggregate. */
export const WORKSPACE_COUNT_ATTR = 'data-everforest-workspace-count'

/** Row data marker: signature of the per-state chips currently rendered. */
export const WORKSPACE_BREAKDOWN_ATTR = 'data-everforest-workspace-breakdown'

/** Marks a marked row while the count tray switch is off (hides dot and total too). */
export const WORKSPACE_NO_TRAY_ATTR = 'data-everforest-workspace-no-tray'

/**
 * Marks a marked row whose tray is currently shown.  In the Workspace Tree
 * only the deepest visible Workspace row of each branch carries it (2026-12-31
 * clarification: the pill stays at the deepest visible sub-Workspace; expanded
 * ancestors show no pill); the flat grouping marks every marked row.
 */
export const WORKSPACE_TRAY_ATTR = 'data-everforest-workspace-tray'

/** Injected trailing cluster holding the per-state count chips. */
export const WORKSPACE_METRICS_ATTR = 'data-everforest-workspace-metrics'

/** One state item inside the island; its value is the state key. */
export const WORKSPACE_CHIP_ATTR = 'data-everforest-workspace-chip'

/**
 * `<html>` marker set while the folded-workspace hover preview (A2) is
 * mounted.  The tray is pointer-transparent by default so a click falls through
 * to the row; while the preview is on the tray becomes the hover/click target.
 */
export const WORKSPACE_PREVIEW_ATTR = 'data-everforest-island-preview'

/** Pseudo-element spinner keyframes for a folded running Workspace row. */
export const WORKSPACE_STATUS_SPIN = 'everforest-workspace-status-spin'

/** Highest priority first, same order as DSH's session row statuses. */
export const WORKSPACE_STATUS_STATES = Object.freeze(['warning', 'ongoing', 'error', 'done'])

/**
 * The deep-green contrast floor on the dark folded-warning amber (2026-12-30
 * current-path rule). The light text green on that bright surface is only
 * 1.31–1.36:1, so the current-path ink is mixed toward black until it clears
 * the normal-text AA pair on both the resting and hovered warning fills.
 */
export const WORKSPACE_CURRENT_WARNING_CONTRAST = 4.5

/**
 * Light-mode count-island warning mark floor (2026-12-31 follow-up request:
 * the gold warning still read earthy on the cream sidebar). The bright palette
 * yellow only reaches 2.2:1 on the canvas; the mark is a 6.5px dot beside the
 * named state, and the global status jump bar reuses this accent. Every other
 * island mark keeps the 3:1 gate.
 */
export const WORKSPACE_ISLAND_WARNING_LIGHT_CONTRAST = 2.2

const WORKSPACE_STATUS_SEPARATORS = Object.freeze({
  zh: '，',
  ja: '、',
})

/**
 * Names used by the cluster's `aria-label` (the visible chips only show the
 * numbers). Derived from `LOCALES` so every language matches the Settings page
 * preview, while still working in profiles where the optional host `locale`
 * service never arrives.
 */
const WORKSPACE_STATUS_COPY = Object.freeze(
  Object.fromEntries(
    Object.entries(LOCALES).map(([id, dict]) => [
      id,
      Object.freeze({
        warning: dict['status.warning'],
        ongoing: dict['status.ongoing'],
        error: dict['status.failed'],
        done: dict['status.unread'],
        separator: WORKSPACE_STATUS_SEPARATORS[id] ?? ', ',
      }),
    ])
  )
)

/** Every Workspace row in the DSH sidebar tree. */
export const WORKSPACE_TREE_ROW = DSH_ANCHORS.workspaceRow

/** The scope prefix of every always-on rule emitted by this module. */
export const WORKSPACE_TREE_SCOPE = `html[${WORKSPACE_TREE_ATTR}="on"] body`

/** The scope of the flat Workspace rows' count tray rules. */
export const WORKSPACE_FLAT_SCOPE = `html[${WORKSPACE_FLAT_ATTR}="on"] body`

/**
 * Per-Storage cache of parsed `dsh.workspace.view.vN` entries keyed by storage
 * key and raw string (`{ raw, groupBy }`). Avoids repeated `JSON.parse` on
 * every 500ms poll and multi-controller `syncMode()` call while always
 * discovering newly added higher-version keys or repaired invalid JSON even
 * when `storage.length` is unchanged.
 * @type {WeakMap<object, Map<string, { raw: string, groupBy: string | null }>>}
 */
const workspaceGroupByCache = new WeakMap()

/**
 * Read the sidebar grouping from DSH's persisted view store.
 *
 * The store key carries a version suffix; the highest parseable `vN` wins so a
 * later DSH release that migrates v5 → v6 keeps working without a code change.
 * A missing / unreadable store returns `null`, which keeps the feature off
 * (the safe default: no per-state tray until the grouping is known).
 *
 * @param {Storage | null | undefined} storage - `window.localStorage` (or a double in tests).
 * @returns {string | null} the stored `groupBy` value, or null.
 */
export function readWorkspaceGroupBy (storage) {
  if (storage === null || storage === undefined) return null
  if (typeof storage.length !== 'number' || typeof storage.key !== 'function' || typeof storage.getItem !== 'function') return null
  const length = storage.length
  /** @type {Array<{ version: number, key: string }>} */
  const candidates = []
  for (let index = 0; index < length; index += 1) {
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
    candidates.push({ version: Number(version[1]), key })
  }
  if (candidates.length === 0) return null
  if (candidates.length > 1) candidates.sort((left, right) => right.version - left.version)
  let cache = workspaceGroupByCache.get(storage)
  if (cache === undefined) {
    cache = new Map()
    workspaceGroupByCache.set(storage, cache)
  }
  for (const { key } of candidates) {
    let raw = null
    try {
      raw = storage.getItem(key)
    } catch {
      raw = null
    }
    if (typeof raw !== 'string') continue
    const cached = cache.get(key)
    if (cached !== undefined && cached.raw === raw) {
      if (cached.groupBy !== null) return cached.groupBy
      continue
    }
    let groupBy = null
    try {
      const value = JSON.parse(raw)
      if (value !== null && typeof value === 'object' && typeof value.groupBy === 'string') {
        groupBy = value.groupBy
      }
    } catch {
      groupBy = null
    }
    cache.set(key, { raw, groupBy })
    if (groupBy !== null) return groupBy
  }
  return null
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
 * Whether the sidebar shows flat Workspace sections (DSH's "WorkSpace"
 * grouping, not the single session list).
 * @param {Storage | null | undefined} storage
 * @returns {boolean}
 */
export function isWorkspaceFlatMode (storage) {
  return readWorkspaceGroupBy(storage) === WORKSPACE_FLAT_GROUP_BY
}

/**
 * The active count mode: `tree` (nested Workspace Tree), `flat` (flat
 * Workspace sections) or `null` (single list / unknown).
 * @param {Storage | null | undefined} storage
 * @returns {'tree' | 'flat' | null}
 */
export function workspaceStatusMode (storage) {
  const groupBy = readWorkspaceGroupBy(storage)
  if (groupBy === WORKSPACE_TREE_GROUP_BY) return 'tree'
  if (groupBy === WORKSPACE_FLAT_GROUP_BY) return 'flat'
  return null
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
 * pending interaction > running > failed unread completion > unread completion.
 * @param {{ running?: boolean, pendingInteraction?: unknown, completionUnread?: boolean, completionFailed?: boolean } | null | undefined} status
 * @returns {'warning' | 'ongoing' | 'error' | 'done' | null}
 */
export function sessionPrimaryState (status) {
  if (status === null || status === undefined || typeof status !== 'object') return null
  if (status.pendingInteraction !== undefined && status.pendingInteraction !== null) return 'warning'
  if (status.running === true) return 'ongoing'
  if (status.completionUnread === true) return status.completionFailed === true ? 'error' : 'done'
  return null
}

/**
 * The Session id the main view shows, mirroring DSH's `currentRowSessionId`:
 * the first summary retained by `mainView`, climbing a subagent / side
 * Session's `parentId` lineage to the first ordinary Session it reaches.
 * @param {Record<string, object>} summaries - `sessions.byId` summaries.
 * @returns {string | undefined}
 */
export function currentRowSessionId (summaries) {
  let session
  let sessionId
  for (const [id, row] of Object.entries(summaries)) {
    if (row !== null && row !== undefined && typeof row === 'object' && (row.retainedBy?.mainView ?? 0) > 0) {
      session = row
      sessionId = typeof row.id === 'string' ? row.id : id
      break
    }
  }
  const seen = new Set()
  while (
    session !== undefined &&
    (session.origin === 'subagent' || session.origin === 'side') &&
    session.parentId !== undefined &&
    !seen.has(sessionId)
  ) {
    seen.add(sessionId)
    const parentId = session.parentId
    const parent = summaries[parentId]
    if (parent === undefined) break
    session = parent
    sessionId = typeof parent.id === 'string' ? parent.id : parentId
  }
  return sessionId
}

/**
 * The Workspace rows on the open Session's path, keyed by Workspace id:
 * `self` for the Workspace that owns the current Session, `ancestor` for its
 * registered parent Workspaces. In the flat Workspace grouping only `self` is
 * marked (there is no nesting there); the ungrouped bucket carries no
 * Workspace id and never gets a marker.
 *
 * @param {object} [input]
 * @param {ReadonlyArray<{ workspaceId: string, path?: string, sessionIds?: readonly string[] }>} [input.workspaces]
 * @param {{ ids?: readonly string[], byId?: Record<string, object> } | null} [input.sessions]
 * @param {{ nested?: boolean }} [options]
 * @returns {Map<string, 'self' | 'ancestor'>}
 */
export function currentWorkspacePath (input = {}, options = {}) {
  const workspaces = Array.isArray(input.workspaces) ? input.workspaces : []
  const sessions = input.sessions !== null && input.sessions !== undefined && typeof input.sessions === 'object' ? input.sessions : {}
  const summaries = sessions.byId !== null && sessions.byId !== undefined && typeof sessions.byId === 'object' ? sessions.byId : {}
  const nested = !(options !== null && options !== undefined && options.nested === false)
  const current = currentRowSessionId(summaries)
  const path = new Map()
  if (current === undefined) return path
  const owner = workspaces.find((workspace) =>
    workspace !== null &&
    workspace !== undefined &&
    typeof workspace === 'object' &&
    typeof workspace.workspaceId === 'string' &&
    Array.isArray(workspace.sessionIds) &&
    workspace.sessionIds.includes(current)
  )
  if (owner === undefined) return path
  path.set(owner.workspaceId, 'self')
  if (!nested) return path
  const parents = options !== null && options !== undefined && options.parents instanceof Map
    ? options.parents
    : parentWorkspaceMap(workspaces)
  const seen = new Set([owner.workspaceId])
  let parent = parents.get(owner.workspaceId)
  while (parent !== undefined && !seen.has(parent)) {
    seen.add(parent)
    path.set(parent, 'ancestor')
    parent = parents.get(parent)
  }
  return path
}

/**
 * Build the set of Session ids that DSH hides from sidebar groupings: archived
 * Sessions plus (DSH 0.4.1-alpha.2+) Sessions currently being permanently
 * deleted (`WorkspaceSnapshot.deletingSessionIds`).
 * @param {{ archivedSessionIds?: readonly string[], deletingSessionIds?: readonly string[] } | null | undefined} input
 * @returns {Set<string>}
 */
function hiddenSessionIds (input) {
  const hidden = new Set()
  if (input === null || input === undefined || typeof input !== 'object') return hidden
  if (Array.isArray(input.archivedSessionIds)) {
    for (const id of input.archivedSessionIds) hidden.add(id)
  }
  if (Array.isArray(input.deletingSessionIds)) {
    for (const id of input.deletingSessionIds) hidden.add(id)
  }
  return hidden
}

/**
 * Whether one Session is listed in the sidebar at all: archived and deleting
 * Sessions are hidden (or greyed without a status slot), subagent / side
 * Sessions are not rows, and only the selected blank Session ever appears — a
 * blank Session carries no status anyway, so blanks are skipped.
 * @param {string} sessionId
 * @param {Record<string, object>} summaries
 * @param {ReadonlySet<string>} archived
 * @param {ReadonlySet<string>} [deleting]
 * @returns {boolean}
 */
export function listedSession (sessionId, summaries, archived, deleting) {
  const summary = summaries[sessionId]
  if (summary === null || summary === undefined || typeof summary !== 'object') return false
  if (summary.blank === true) return false
  if (summary.origin === 'subagent' || summary.origin === 'side') return false
  if (archived !== null && archived !== undefined && archived.has(sessionId)) return false
  return !(deleting !== null && deleting !== undefined && deleting.has(sessionId))
}

/**
 * One aggregate record of a Workspace subtree.
 * @typedef {{ warning: number, ongoing: number, error: number, done: number, total: number, primary: 'warning' | 'ongoing' | 'error' | 'done' | null }} WorkspaceAggregate
 */

/**
 * Aggregate Session statuses per Workspace.  With `nested: true` (default) each
 * Workspace includes every descendant Workspace reachable through canonical
 * path containment, matching the Workspace Tree grouping; with `nested: false`
 * only Sessions assigned directly to the Workspace are counted, matching DSH's
 * flat Workspace grouping where every Workspace is its own section.
 *
 * Inputs are plain snapshots so this stays a pure function:
 *   - `workspaces`: `ctx.workspaces.list.getSnapshot()` (items + archivedSessionIds + deletingSessionIds)
 *   - `sessions`: `ctx.sessions.list.getSnapshot()` (`ids` + `byId` summaries)
 *   - `statuses`: `ctx.uiSession.sessionStatus.getSnapshot()` (Map by Session id)
 *   - `archivedSessionIds`: the Workspace snapshot's archive set
 *   - `deletingSessionIds`: the Workspace snapshot's deleting set (DSH 0.4.1-alpha.2+)
 * The ungrouped bucket (key `''`, DSH's `UNGROUPED_KEY`) aggregates Sessions
 * outside every Workspace; it has no children.
 *
 * @param {object} [input]
 * @param {ReadonlyArray<{ workspaceId: string, path?: string, sessionIds?: readonly string[] }>} [input.workspaces]
 * @param {{ ids?: readonly string[], byId?: Record<string, object> } | null} [input.sessions]
 * @param {Map<string, object> | ReadonlyMap<string, object> | null} [input.statuses]
 * @param {readonly string[]} [input.archivedSessionIds]
 * @param {readonly string[]} [input.deletingSessionIds]
 * @param {{ nested?: boolean, parents?: Map<string, string | undefined> }} [options]
 * @returns {Map<string, WorkspaceAggregate>} keyed by Workspace id (plus `''`).
 */
export function aggregateWorkspaceStatuses (input = {}, options = {}) {
  const workspaces = Array.isArray(input.workspaces) ? input.workspaces : []
  const sessions = input.sessions !== null && input.sessions !== undefined && typeof input.sessions === 'object' ? input.sessions : {}
  const summaries = sessions.byId !== null && sessions.byId !== undefined && typeof sessions.byId === 'object' ? sessions.byId : {}
  const sessionIds = Array.isArray(sessions.ids) ? sessions.ids : Object.keys(summaries)
  const statuses = input.statuses !== null && input.statuses !== undefined && typeof input.statuses.get === 'function' ? input.statuses : null
  const hidden = hiddenSessionIds(input)
  const nested = !(options !== null && options !== undefined && options.nested === false)
  const empty = () => ({ warning: 0, ongoing: 0, error: 0, done: 0 })
  /** @param {{warning: number, ongoing: number, error: number, done: number}} counts */
  const countSession = (counts, sessionId) => {
    if (!listedSession(sessionId, summaries, hidden)) return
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

  if (!nested) {
    // Flat Workspace sections show only their own Sessions (DSH's
    // `groupByWorkspace` assigns each Session to its owning Workspace), so the
    // count on each header mirrors exactly what that section lists.
    const flatAggregates = new Map()
    for (const workspace of workspaces) {
      if (workspace === null || workspace === undefined || typeof workspace !== 'object') continue
      if (flatAggregates.has(workspace.workspaceId)) continue
      flatAggregates.set(workspace.workspaceId, summarize(own.get(workspace.workspaceId) ?? empty()))
    }
    flatAggregates.set('', summarize(ungrouped))
    return flatAggregates
  }

  const parents = options !== null && options !== undefined && options.parents instanceof Map
    ? options.parents
    : parentWorkspaceMap(workspaces)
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
      total.error += sub.error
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
 * Turn one count record into the frozen aggregate record.
 * @param {{ warning: number, ongoing: number, error: number, done: number }} counts
 * @returns {WorkspaceAggregate}
 */
function summarize (counts) {
  let primary = null
  if (counts.warning > 0) primary = 'warning'
  else if (counts.ongoing > 0) primary = 'ongoing'
  else if (counts.error > 0) primary = 'error'
  else if (counts.done > 0) primary = 'done'
  return Object.freeze({
    warning: counts.warning,
    ongoing: counts.ongoing,
    error: counts.error,
    done: counts.done,
    total: counts.warning + counts.ongoing + counts.error + counts.done,
    primary,
  })
}

/**
 * The sidebar order of listed Sessions: `tree` walks the nested Workspace
 * Tree (descendant Workspaces before the group's own Sessions, matching
 * ui-workspace's render order), `flat` walks the flat Workspace sections, and
 * `null` (the single list / unknown) keeps the Session list's own order.
 * Archived, subagent, side and blank Sessions are omitted; Sessions that
 * belong to no Workspace trail after the Workspace groups (the sidebar's
 * Ungrouped bucket).
 *
 * @param {object} [input]
 * @param {ReadonlyArray<{ workspaceId: string, path?: string, sessionIds?: readonly string[] }>} [input.workspaces]
 * @param {{ ids?: readonly string[], byId?: Record<string, object> } | null} [input.sessions]
 * @param {readonly string[]} [input.archivedSessionIds]
 * @param {readonly string[]} [input.deletingSessionIds]
 * @param {'tree' | 'flat' | null} [mode]
 * @returns {string[]}
 */
export function orderedListedSessionIds (input = {}, mode = 'tree') {
  const workspaces = Array.isArray(input.workspaces) ? input.workspaces : []
  const sessions = input.sessions !== null && input.sessions !== undefined && typeof input.sessions === 'object' ? input.sessions : {}
  const summaries = sessions.byId !== null && sessions.byId !== undefined && typeof sessions.byId === 'object' ? sessions.byId : {}
  const sessionIds = Array.isArray(sessions.ids) ? sessions.ids : Object.keys(summaries)
  const hidden = hiddenSessionIds(input)
  const ordered = []
  const seenSessions = new Set()
  const push = (sessionId) => {
    if (typeof sessionId !== 'string' || seenSessions.has(sessionId)) return
    seenSessions.add(sessionId)
    if (listedSession(sessionId, summaries, hidden)) ordered.push(sessionId)
  }
  if (mode === 'tree') {
    const nodes = workspaces.filter((workspace) =>
      workspace !== null && workspace !== undefined && typeof workspace === 'object' && typeof workspace.workspaceId === 'string'
    )
    const byId = new Map(nodes.map((workspace) => [workspace.workspaceId, workspace]))
    const parents = parentWorkspaceMap(nodes)
    const children = new Map()
    const roots = []
    for (const workspace of nodes) {
      const parent = parents.get(workspace.workspaceId)
      if (parent !== undefined && parent !== workspace.workspaceId && byId.has(parent)) {
        const list = children.get(parent)
        if (list === undefined) children.set(parent, [workspace.workspaceId])
        else list.push(workspace.workspaceId)
      } else {
        roots.push(workspace)
      }
    }
    const visited = new Set()
    const visit = (workspace) => {
      if (workspace === undefined || visited.has(workspace.workspaceId)) return
      visited.add(workspace.workspaceId)
      for (const childId of children.get(workspace.workspaceId) ?? []) visit(byId.get(childId))
      const members = Array.isArray(workspace.sessionIds) ? workspace.sessionIds : []
      for (const sessionId of members) push(sessionId)
    }
    for (const root of roots) visit(root)
  } else if (mode === 'flat') {
    for (const workspace of workspaces) {
      if (workspace === null || workspace === undefined || typeof workspace !== 'object') continue
      const members = Array.isArray(workspace.sessionIds) ? workspace.sessionIds : []
      for (const sessionId of members) push(sessionId)
    }
  }
  for (const sessionId of sessionIds) push(sessionId)
  return ordered
}

/**
 * The status-bearing, listed Sessions of one Workspace subtree, in the order
 * the folded-workspace hover preview lists them: highest-priority state first
 * (warning > ongoing > error > done), otherwise the sidebar order.  With
 * `nested: true` the subtree follows canonical path containment (Workspace
 * Tree); with `nested: false` only the Workspace's own Sessions are returned
 * (flat Workspace grouping).
 *
 * @param {object} [input]
 * @param {ReadonlyArray<{ workspaceId: string, path?: string, title?: string, sessionIds?: readonly string[] }>} [input.workspaces]
 * @param {{ ids?: readonly string[], byId?: Record<string, object> } | null} [input.sessions]
 * @param {Map<string, object> | ReadonlyMap<string, object> | null} [input.statuses]
 * @param {readonly string[]} [input.archivedSessionIds]
 * @param {readonly string[]} [input.deletingSessionIds]
 * @param {string} workspaceId
 * @param {{ nested?: boolean }} [options]
 * @returns {Array<{ sessionId: string, title: string, state: 'warning' | 'ongoing' | 'error' | 'done', workspaceId: string, workspaceTitle: string }>}
 */
export function workspacePreviewItems (input = {}, workspaceId, options = {}) {
  if (typeof workspaceId !== 'string' || workspaceId === '') return []
  const workspaces = Array.isArray(input.workspaces) ? input.workspaces : []
  const sessions = input.sessions !== null && input.sessions !== undefined && typeof input.sessions === 'object' ? input.sessions : {}
  const summaries = sessions.byId !== null && sessions.byId !== undefined && typeof sessions.byId === 'object' ? sessions.byId : {}
  const statuses = input.statuses !== null && input.statuses !== undefined && typeof input.statuses.get === 'function' ? input.statuses : null
  const hidden = hiddenSessionIds(input)
  const nested = !(options !== null && options !== undefined && options.nested === false)
  const nodes = workspaces.filter((workspace) =>
    workspace !== null && workspace !== undefined && typeof workspace === 'object' && typeof workspace.workspaceId === 'string'
  )
  const byId = new Map(nodes.map((workspace) => [workspace.workspaceId, workspace]))
  if (!byId.has(workspaceId)) return []
  const order = []
  const seenWorkspaces = new Set()
  const children = new Map()
  if (nested) {
    const parents = parentWorkspaceMap(nodes)
    for (const workspace of nodes) {
      const parent = parents.get(workspace.workspaceId)
      if (parent === undefined || parent === workspace.workspaceId || !byId.has(parent)) continue
      const list = children.get(parent)
      if (list === undefined) children.set(parent, [workspace.workspaceId])
      else list.push(workspace.workspaceId)
    }
  }
  const visit = (id) => {
    if (seenWorkspaces.has(id)) return
    seenWorkspaces.add(id)
    if (nested) {
      for (const childId of children.get(id) ?? []) visit(childId)
    }
    order.push(id)
  }
  visit(workspaceId)
  const items = []
  const seenSessions = new Set()
  const stateOrder = ['warning', 'ongoing', 'error', 'done']
  for (const id of order) {
    const workspace = byId.get(id)
    const title = typeof workspace.title === 'string' && workspace.title.trim() !== ''
      ? workspace.title
      : (typeof workspace.path === 'string' && workspace.path !== '' ? workspace.path : id)
    const members = Array.isArray(workspace.sessionIds) ? workspace.sessionIds : []
    for (const sessionId of members) {
      if (typeof sessionId !== 'string' || seenSessions.has(sessionId)) continue
      seenSessions.add(sessionId)
      if (!listedSession(sessionId, summaries, hidden)) continue
      const state = sessionPrimaryState(statuses === null ? null : statuses.get(sessionId))
      if (state === null) continue
      const summary = summaries[sessionId]
      const sessionTitle = typeof summary.title === 'string' && summary.title.trim() !== ''
        ? summary.title.trim()
        : (typeof summary.displayTitle === 'string' && summary.displayTitle !== '' ? summary.displayTitle : sessionId)
      items.push({ sessionId, title: sessionTitle, state, workspaceId: id, workspaceTitle: title })
    }
  }
  return items.sort((left, right) => stateOrder.indexOf(left.state) - stateOrder.indexOf(right.state))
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
 *   - `warning` / `ongoing` / `error` / `done`: the folded-row fill, its hover fill, the
 *     label ink and the trailing dot colour;
 *   - `runningRest` / `runningBand`: the running title's two colours on the
 *     new running-row surface (the spinner reuses `runningRest`).
 *   - `currentWarning`: the current-path ink on the folded-warning fill (the
 *     text green in light, a guarded deep green in dark).
 * @typedef {object} WorkspaceTreeRoles
 * @property {{ fill: string, fillHover: string, ink: string, dot: string }} warning
 * @property {{ fill: string, fillHover: string, ink: string, dot: string }} ongoing
 * @property {{ fill: string, fillHover: string, ink: string, dot: string }} error
 * @property {{ fill: string, fillHover: string, ink: string, dot: string }} done
 * @property {string} runningRest
 * @property {string} runningBand
 * @property {string} currentWarning
 * @property {{ surface: string, ink: string, border: string, warning: string, ongoing: string, error: string, done: string }} island
 */

let cachedWorkspaceTreeRoles = null

/**
 * The six variants' workspace-tree roles.
 * @returns {Record<string, WorkspaceTreeRoles>}
 */
export function workspaceTreeRoles () {
  if (cachedWorkspaceTreeRoles !== null) return cachedWorkspaceTreeRoles
  const titleRoles = runningTitleRoles()
  const baseRoles = colorModeRoles()
  cachedWorkspaceTreeRoles = Object.freeze(buildVariantRoles((scheme, strength) => {
    const variant = `${scheme}-${strength}`
    const state = { ...DEFAULT_STATE, [scheme]: strength }
    const overlay = tokensFor(state)
    const pick = (name) => overlay[name][scheme]
    const palette = resolvePalette(state)[scheme]
    const base = baseRoles[variant]
    const title = titleRoles[variant]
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
    const errorDot = mixToMeet(base.dotError, [base.rowError, base.rowErrorHover], 3, ink)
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
    // The count island is a clean canvas tray on top of the coloured row.  Its
    // numbers reuse label-primary (the surface gate below); its marks start
    // from the status dots that were already guarded on the canvas/sidebar and
    // the running title's green, lifting only the light ongoing circle until it
    // clears 3:1 on the tray.  The warning mark is the one exception: it speaks
    // in the palette's yellow rather than the orange dot, because the orange
    // read too close to the failed red (2026-12-31 request). Light strengths
    // hold the bright yellow at the documented 2.2:1 mark floor instead of
    // darkening it into ochre; the global status jump bar reuses this accent,
    // so both warning marks change together.  The tray border is the canvas
    // mixed 14% toward the ink, so the rim stays in the same hue family in all
    // six variants.
    const islandSurface = pick('--dsw-alias-bg-base')
    const islandInk = ink
    const islandWarning = mixToMeet(
      palette.fg.yellow,
      [islandSurface],
      scheme === 'light' ? WORKSPACE_ISLAND_WARNING_LIGHT_CONTRAST : 3,
      toward
    )
    const islandOngoing = mixToMeet(title.rest, [islandSurface], 3, toward)
    const islandDone = mixToMeet(base.dotDone, [islandSurface], 3, toward)
    const islandError = mixToMeet(base.dotError, [islandSurface], 3, toward)
    const islandBorder = mix(islandSurface, islandInk, 0.14)
    // Current-path text / glyph stays the palette text green in light; on the
    // dark folded-warning amber that green is only 1.31–1.36:1, so the dark
    // variants mix it toward black until it clears AA on both warning fills.
    const currentWarning = scheme === 'dark'
      ? mixToMeet(title.rest, [base.rowWarn, base.rowWarnHover], WORKSPACE_CURRENT_WARNING_CONTRAST, '#000000')
      : title.rest
    return Object.freeze({
      warning: Object.freeze({ fill: base.rowWarn, fillHover: base.rowWarnHover, ink: warnInk, dot: warnDot }),
      ongoing: Object.freeze({ fill: base.rowOngoing, fillHover: base.rowOngoingHover, ink, dot: runningRest }),
      error: Object.freeze({ fill: base.rowError, fillHover: base.rowErrorHover, ink, dot: errorDot }),
      done: Object.freeze({ fill: base.rowDone, fillHover: base.rowDoneHover, ink, dot: doneDot }),
      runningRest,
      runningBand,
      currentWarning,
      island: Object.freeze({
        surface: islandSurface,
        ink: islandInk,
        border: islandBorder,
        warning: islandWarning,
        ongoing: islandOngoing,
        error: islandError,
        done: islandDone,
      }),
    })
  }))
  return cachedWorkspaceTreeRoles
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
 * The flat-Workspace variant scope.  It defines the count-tray variables and
 * shares the folded-row fill variables with the tree scope; the tree-only
 * running-title overrides must not leak into the flat grouping.
 * @param {'light' | 'dark'} scheme
 * @param {'hard' | 'medium' | 'soft'} strength
 * @returns {string}
 */
function flatVariantScope (scheme, strength) {
  return scheme === 'dark'
    ? `html[${WORKSPACE_FLAT_ATTR}="on"][${COLOR_MODE_ATTRS.dark}="${strength}"] body[data-ds-dark-theme]`
    : `html[${WORKSPACE_FLAT_ATTR}="on"][${COLOR_MODE_ATTRS.light}="${strength}"] body:not([data-ds-dark-theme])`
}

/**
 * The folded-row fill variables shared by the tree and flat groupings.
 * @param {WorkspaceTreeRoles} role
 * @returns {Array<[string, string]>}
 */
function rowVariables (role) {
  return [
    ['--everforest-wt-warning-fill', role.warning.fill],
    ['--everforest-wt-warning-fill-hover', role.warning.fillHover],
    ['--everforest-wt-warning-ink', role.warning.ink],
    ['--everforest-wt-warning-dot', role.warning.dot],
    ['--everforest-wt-ongoing-fill', role.ongoing.fill],
    ['--everforest-wt-ongoing-fill-hover', role.ongoing.fillHover],
    ['--everforest-wt-ongoing-ink', role.ongoing.ink],
    ['--everforest-wt-ongoing-dot', role.ongoing.dot],
    ['--everforest-wt-error-fill', role.error.fill],
    ['--everforest-wt-error-fill-hover', role.error.fillHover],
    ['--everforest-wt-error-ink', role.error.ink],
    ['--everforest-wt-error-dot', role.error.dot],
    ['--everforest-wt-done-fill', role.done.fill],
    ['--everforest-wt-done-fill-hover', role.done.fillHover],
    ['--everforest-wt-done-ink', role.done.ink],
    ['--everforest-wt-done-dot', role.done.dot],
    ['--everforest-wt-current-warning-ink', role.currentWarning],
  ]
}

/**
 * The CSS custom properties the count tray needs in one variant.
 * @param {WorkspaceTreeRoles} role
 * @returns {Array<[string, string]>}
 */
function islandVariables (role) {
  return [
    ['--everforest-wt-island-surface', role.island.surface],
    ['--everforest-wt-island-ink', role.island.ink],
    ['--everforest-wt-island-border', role.island.border],
    ['--everforest-wt-island-warning', role.island.warning],
    ['--everforest-wt-island-ongoing', role.island.ongoing],
    ['--everforest-wt-island-error', role.island.error],
    ['--everforest-wt-island-done', role.island.done],
  ]
}

/**
 * The complete workspace-tree stylesheet: six tree-scoped variant blocks for
 * the running-title overrides, six combined tree/flat variant blocks for the
 * folded-row and count-island variables, the status-to-row mapping for both
 * groupings, the folded-row paint (fill, ink, fallback dot / spinner / count,
 * and the canvas count island that replaces them), the running Session row
 * surface + title/spinner ink overrides, and the spinner keyframes /
 * reduced-motion opt-out.  The fill and island rules are emitted for the
 * folded rows of both groupings; the running-title overrides stay tree-only.
 * @returns {string}
 */
export function workspaceTreeStyles () {
  const roles = workspaceTreeRoles()
  const rules = []
  for (const scheme of SCHEMES) {
    for (const strength of STRENGTHS) {
      const role = roles[`${scheme}-${strength}`]
      rules.push(cssRule(treeVariantScope(scheme, strength), [
        [RUNNING_TITLE_REST_VAR, role.runningRest],
        [RUNNING_TITLE_BAND_VAR, role.runningBand],
      ]))
      rules.push(cssRule(
        [treeVariantScope(scheme, strength), flatVariantScope(scheme, strength)],
        [...rowVariables(role), ...islandVariables(role)]
      ))
    }
  }
  // Folded workspace rows of both groupings share the state fills, ink, the
  // fallback dot / total and the current-path warning exception.  Only the
  // running Session row surface + title overrides remain tree-only.
  const collapsedBases = [
    `${WORKSPACE_TREE_SCOPE} ${WORKSPACE_TREE_ROW}[aria-expanded="false"]`,
    `${WORKSPACE_FLAT_SCOPE} ${WORKSPACE_TREE_ROW}[aria-expanded="false"]`,
  ]
  const collapsedRows = collapsedBases.map((base) => `${base}[${WORKSPACE_STATUS_ATTR}]`)
  const withSuffix = (tail) => collapsedRows.map((selector) => `${selector}${tail}`).join(',\n')
  const stateRows = (status) => collapsedBases.map((base) => `${base}[${WORKSPACE_STATUS_ATTR}="${status}"]`)
  for (const status of WORKSPACE_STATUS_STATES) {
    rules.push(cssRule(stateRows(status), [
      ['--everforest-wt-fill', `var(--everforest-wt-${status}-fill)`],
      ['--everforest-wt-fill-hover', `var(--everforest-wt-${status}-fill-hover)`],
      ['--everforest-wt-row-ink', `var(--everforest-wt-${status}-ink)`],
      ['--everforest-wt-row-dot', `var(--everforest-wt-${status}-dot)`],
    ]))
  }
  rules.push(cssRule(collapsedRows, [
    ['background-color', 'var(--everforest-wt-fill)'],
    ['color', 'var(--everforest-wt-row-ink)'],
  ]))
  rules.push(cssRule(withSuffix(':hover'), [
    ['background-color', 'var(--everforest-wt-fill-hover)'],
  ]))
  const inkSuffixes = [
    '> [class*="chevron"]',
    '[class*="rowActions"]',
    'button',
    'button:hover',
    '[class*="iconButton"]',
    '[class*="iconButton"]:hover',
  ]
  const inkSelectors = collapsedRows.flatMap((selector) =>
    inkSuffixes.map((suffix) => `${selector} ${suffix}`)
  )
  rules.push(cssRule(inkSelectors, [
    ['color', 'var(--everforest-wt-row-ink)'],
  ]))
  // The folder glyph and name follow the folded row ink on ordinary rows, but
  // the current Session's path keeps its own green (src/workspace-labels.js)
  // even over a status fill. The dark folded-warning amber replaces that green
  // with the guarded deep green below.
  const plainRow = collapsedRows.map((selector) => `${selector}:not([${WORKSPACE_CURRENT_ATTR}])`)
  rules.push(cssRule([
    ...plainRow.map((selector) => `${selector} > [class*="folder"]`),
    ...plainRow.map((selector) => `${selector} ${DSH_ANCHORS.projectText}`),
  ], [
    ['color', 'var(--everforest-wt-row-ink)'],
  ]))
  const currentWarning = stateRows('warning').map((selector) => `${selector}[${WORKSPACE_CURRENT_ATTR}]`)
  rules.push(cssRule([
    ...currentWarning.map((selector) => `${selector} > [class*="folder"]`),
    ...currentWarning.map((selector) => `${selector} ${DSH_ANCHORS.projectText}`),
  ], [
    ['color', 'var(--everforest-wt-current-warning-ink)'],
  ]))
  rules.push(cssRule(withSuffix('::before'), [
    ['content', '""'],
    ['order', '1'],
    ['flex', 'none'],
    ['box-sizing', 'border-box'],
    ['width', '7px'],
    ['height', '7px'],
    ['border-radius', '9999px'],
    ['corner-shape', 'round'],
    ['background-color', 'var(--everforest-wt-row-dot)'],
  ]))
  rules.push(cssRule(stateRows('ongoing').map((selector) => `${selector}::before`), [
    ['width', '10px'],
    ['height', '10px'],
    ['background-color', 'transparent'],
    ['border', '1.5px solid color-mix(in srgb, var(--everforest-wt-row-dot) 28%, transparent)'],
    ['border-top-color', 'var(--everforest-wt-row-dot)'],
    ['animation', `${WORKSPACE_STATUS_SPIN} 0.9s linear infinite`],
  ]))
  rules.push(cssRule(withSuffix('::after'), [
    ['content', `attr(${WORKSPACE_COUNT_ATTR})`],
    ['order', '2'],
    ['flex', 'none'],
    ['color', 'var(--everforest-wt-row-ink)'],
    ['font-size', '11px'],
    ['font-weight', '600'],
    ['line-height', '16px'],
    ['font-variant-numeric', 'tabular-nums'],
  ]))
  // The per-state count island (Issue #1 refinement, plan 1: coloured row fill
  // + one canvas-coloured tray).  The controller appends the cluster as the
  // row's last child; while present it replaces the fallback dot + total above.
  // The row keeps its highest-priority fill, while the whole tray paints on the
  // clean canvas tone: numbers stay label-primary and only the leading marks
  // carry the state hue, so no colour combination has to survive on top of
  // another state's fill.
  rules.push(cssRule([
    withSuffix(`[${WORKSPACE_BREAKDOWN_ATTR}]::before`),
    withSuffix(`[${WORKSPACE_BREAKDOWN_ATTR}]::after`),
  ], [
    ['content', 'none'],
  ]))
  // The `workspaceStatusTray` switch is off: the row keeps its status fill /
  // ink (the status attribute is still written for those rules) but the whole
  // indicator disappears, fallback dot / spinner and total included.
  rules.push(cssRule([
    withSuffix(`[${WORKSPACE_NO_TRAY_ATTR}]::before`),
    withSuffix(`[${WORKSPACE_NO_TRAY_ATTR}]::after`),
  ], [
    ['content', 'none'],
  ]))
  // The tray is shown on every marked Workspace row in both groupings, whether
  // the row is expanded or collapsed (2026-12-31 request).  Only the coloured
  // fill / ink above stays collapsed-only; the running Session row surface
  // stays tree-only.
  const trayBases = [
    `${WORKSPACE_TREE_SCOPE} ${WORKSPACE_TREE_ROW}`,
    `${WORKSPACE_FLAT_SCOPE} ${WORKSPACE_TREE_ROW}`,
  ]
  const traySelectors = trayBases.map((base) => `${base}[${WORKSPACE_STATUS_ATTR}][${WORKSPACE_TRAY_ATTR}] [${WORKSPACE_METRICS_ATTR}]`)
  const tray = traySelectors.join(',\n')
  const trayWith = (tail) => traySelectors.map((selector) => `${selector}${tail}`).join(',\n')
  // The injected cluster exists on every marked row (so a later expand/collapse
  // does not need a re-injection), but it only paints through the scoped rules
  // below.  The private data attribute keeps this default hide from ever
  // touching DSH's own nodes; the selectors below have higher specificity.
  rules.push(cssRule(`[${WORKSPACE_METRICS_ATTR}]`, [
    ['display', 'none'],
  ]))
  rules.push(cssRule(tray, [
    ['display', 'inline-flex'],
    ['order', '2'],
    ['flex', 'none'],
    ['align-items', 'center'],
    ['gap', '0'],
    ['box-sizing', 'border-box'],
    ['padding', '3.5px 7px'],
    ['border-radius', '9999px'],
    ['corner-shape', 'round'],
    ['border', '1px solid var(--everforest-wt-island-border)'],
    ['background-color', 'var(--everforest-wt-island-surface)'],
    ['color', 'var(--everforest-wt-island-ink)'],
    ['box-shadow', '0 1px 2px rgba(0, 0, 0, 0.07)'],
    ['pointer-events', 'none'],
    ['font-size', '11.5px'],
    ['font-weight', '600'],
    ['line-height', '1'],
    ['font-variant-numeric', 'tabular-nums'],
    ['white-space', 'nowrap'],
  ]))
  // A2: while the folded-workspace hover preview is mounted the tray becomes
  // the hover/click target.  The extra html marker keeps the default
  // pointer-transparent behaviour (a click falls through to the row) for hosts
  // where the preview switch is off or its controller never mounted.
  const previewTraySelectors = [
    trayBases[0].replace(`html[${WORKSPACE_TREE_ATTR}="on"]`, `html[${WORKSPACE_TREE_ATTR}="on"][${WORKSPACE_PREVIEW_ATTR}="on"]`),
    trayBases[1].replace(`html[${WORKSPACE_FLAT_ATTR}="on"]`, `html[${WORKSPACE_FLAT_ATTR}="on"][${WORKSPACE_PREVIEW_ATTR}="on"]`),
  ].map((base) => `${base}[${WORKSPACE_STATUS_ATTR}][${WORKSPACE_TRAY_ATTR}] [${WORKSPACE_METRICS_ATTR}]`)
  rules.push(cssRule(previewTraySelectors, [
    ['pointer-events', 'auto'],
    ['cursor', 'pointer'],
  ]))
  rules.push(cssRule(trayWith(` [${WORKSPACE_CHIP_ATTR}]`), [
    ['display', 'inline-flex'],
    ['align-items', 'center'],
    ['gap', '3.5px'],
    ['line-height', '1'],
    ['white-space', 'nowrap'],
  ]))
  rules.push(cssRule(trayWith(` [${WORKSPACE_CHIP_ATTR}] + [${WORKSPACE_CHIP_ATTR}]`), [
    ['margin-left', '7px'],
    ['padding-left', '7px'],
    ['border-left', '1px solid color-mix(in srgb, var(--everforest-wt-island-ink) 22%, transparent)'],
  ]))
  for (const status of WORKSPACE_STATUS_STATES) {
    rules.push(cssRule(trayWith(` [${WORKSPACE_CHIP_ATTR}="${status}"]::before`), [
      ['content', '""'],
      ['flex', 'none'],
        ['display', 'inline-block'],
      ['width', '6.5px'],
      ['height', '6.5px'],
      ['border-radius', '9999px'],
      ['corner-shape', 'round'],
      ['background-color', `var(--everforest-wt-island-${status})`],
    ]))
  }
  // The running item swaps its filled circle for a 10px rotating ring, matching
  // the session rows' spinner.
  rules.push(cssRule(trayWith(` [${WORKSPACE_CHIP_ATTR}="ongoing"]::before`), [
    ['width', '10px'],
    ['height', '10px'],
    ['box-sizing', 'border-box'],
    ['background-color', 'transparent'],
    ['border', '1.75px solid color-mix(in srgb, var(--everforest-wt-island-ongoing) 28%, transparent)'],
    ['border-top-color', 'var(--everforest-wt-island-ongoing)'],
    ['animation', `${WORKSPACE_STATUS_SPIN} 0.9s linear infinite`],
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
  rules.push(cssRule(
    SCHEMES.flatMap((scheme) => STRENGTHS.map((strength) =>
      `${treeVariantScope(scheme, strength)} ${RUNNING_SESSION_ROW} [data-state="ongoing"]`
    )),
    [['color', 'var(--everforest-wt-ongoing-dot)']]
  ))
  rules.push(`@keyframes ${WORKSPACE_STATUS_SPIN} {
  to { transform: rotate(360deg); }
}`)
  rules.push(`@media (prefers-reduced-motion: reduce) {
  ${stateRows('ongoing').map((selector) => `${selector}::before`).join(',\n  ')},
  ${trayWith(` [${WORKSPACE_CHIP_ATTR}="ongoing"]::before`)} {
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
 * Write or clear the `<html>` flat-Workspace marker.
 * @param {object | null | undefined} root - `document.documentElement`.
 * @param {boolean} on
 */
export function writeWorkspaceFlatMode (root, on) {
  if (root === null || root === undefined) return
  if (on) {
    if (typeof root.setAttribute === 'function') root.setAttribute(WORKSPACE_FLAT_ATTR, 'on')
  } else if (typeof root.removeAttribute === 'function') {
    root.removeAttribute(WORKSPACE_FLAT_ATTR)
  }
}

/**
 * Write both grouping markers from one mode value.
 * @param {object | null | undefined} root - `document.documentElement`.
 * @param {'tree' | 'flat' | null} mode
 */
export function writeWorkspaceStatusMode (root, mode) {
  writeWorkspaceTreeMode(root, mode === 'tree')
  writeWorkspaceFlatMode(root, mode === 'flat')
}

/**
 * The accessible label of the per-state count cluster, in the UI language.
 * Only non-zero states are mentioned, matching the visible island items.
 * Accepts any shipped/BCP 47 locale tag or the legacy `boolean` (`true` = `zh`,
 * `false` = `en`).
 * @param {{ warning?: number, ongoing?: number, error?: number, done?: number } | null | undefined} counts
 * @param {string | boolean} [locale]
 * @returns {string}
 */
export function workspaceStatusSummary (counts, locale = 'en') {
  const id = typeof locale === 'boolean' ? (locale ? 'zh' : 'en') : normalizeLocaleId(locale)
  const copy = WORKSPACE_STATUS_COPY[id] ?? WORKSPACE_STATUS_COPY.en
  const parts = []
  for (const state of WORKSPACE_STATUS_STATES) {
    const count = counts !== null && counts !== undefined ? counts[state] ?? 0 : 0
    if (count > 0) parts.push(`${copy[state]} ${count}`)
  }
  return parts.join(copy.separator)
}

/**
 * The foreign metrics clusters currently appended to one Workspace row.
 * @param {object} row
 * @returns {object[]}
 */
function metricsClusters (row) {
  const found = []
  const children = row === null || row === undefined ? null : row.children
  if (children === null || children === undefined || typeof children.length !== 'number') return found
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]
    if (child !== null && child !== undefined && typeof child.getAttribute === 'function' && child.getAttribute(WORKSPACE_METRICS_ATTR) !== null) found.push(child)
  }
  return found
}

/**
 * Detach one cluster from its row.
 * @param {object} row
 * @param {object} cluster
 */
function detachCluster (row, cluster) {
  try {
    const parent = cluster.parentNode
    if (parent !== null && parent !== undefined && typeof parent.removeChild === 'function') parent.removeChild(cluster)
    else if (typeof row.removeChild === 'function') row.removeChild(cluster)
  } catch {
    // The row may already be detached with the sidebar.
  }
}

/**
 * Remove the injected count cluster(s) from one row and restore the fallback
 * leading dot + total (by dropping the breakdown data marker).
 * @param {object} row
 */
export function clearWorkspaceBreakdown (row) {
  if (row === null || row === undefined) return
  for (const cluster of metricsClusters(row)) detachCluster(row, cluster)
  if (typeof row.removeAttribute === 'function') row.removeAttribute(WORKSPACE_BREAKDOWN_ATTR)
}

/**
 * Whether one cluster already carries exactly these chips and label.
 * @param {object} cluster
 * @param {readonly string[]} states
 * @param {{ warning: number, ongoing: number, error: number, done: number }} counts
 * @param {string} label
 * @returns {boolean}
 */
function clusterMatches (cluster, states, counts, label) {
  if (typeof cluster.getAttribute !== 'function' || cluster.getAttribute('aria-label') !== label) return false
  const children = cluster.children
  if (children === null || children === undefined || typeof children.length !== 'number') return false
  if (children.length !== states.length) return false
  for (let index = 0; index < states.length; index += 1) {
    const chip = children[index]
    if (chip === null || chip === undefined || typeof chip.getAttribute !== 'function') return false
    if (chip.getAttribute(WORKSPACE_CHIP_ATTR) !== states[index]) return false
    if (chip.textContent !== String(counts[states[index]])) return false
  }
  return true
}

/**
 * Ensure the row's trailing metrics cluster shows exactly the non-zero state
 * counts, rebuilding it only when something changed.  The cluster is a plain
 * `<span>` appended after React's static row children and shown by the
 * stylesheet on the rows whose tray is shown (every marked row in the flat
 * grouping, the deepest visible row of each branch in the tree grouping);
 * when it cannot be built the old dot + total fallback stays in charge.
 * @param {object} row
 * @param {object} doc
 * @param {{ warning: number, ongoing: number, error: number, done: number }} aggregate
 * @param {string} locale
 */
function syncWorkspaceBreakdown (row, doc, aggregate, locale) {
  const canBuild = doc !== null && doc !== undefined && typeof doc.createElement === 'function' && typeof row.appendChild === 'function'
  if (!canBuild) {
    clearWorkspaceBreakdown(row)
    return
  }
  const counts = { warning: aggregate.warning, ongoing: aggregate.ongoing, error: aggregate.error, done: aggregate.done }
  const states = WORKSPACE_STATUS_STATES.filter((state) => counts[state] > 0)
  const signature = states.map((state) => `${state}:${counts[state]}`).join(' ')
  const label = workspaceStatusSummary(counts, locale)
  const existing = metricsClusters(row)
  if (existing.length === 1) {
    const cluster = existing[0]
    if (cluster.getAttribute(WORKSPACE_METRICS_ATTR) === signature && clusterMatches(cluster, states, counts, label)) {
      if (row.getAttribute(WORKSPACE_BREAKDOWN_ATTR) !== signature) row.setAttribute(WORKSPACE_BREAKDOWN_ATTR, signature)
      return
    }
  }
  for (const cluster of existing) detachCluster(row, cluster)
  try {
    if (row.getAttribute(WORKSPACE_BREAKDOWN_ATTR) !== null) row.removeAttribute(WORKSPACE_BREAKDOWN_ATTR)
    const cluster = doc.createElement('span')
    cluster.setAttribute(WORKSPACE_METRICS_ATTR, signature)
    cluster.setAttribute('role', 'img')
    cluster.setAttribute('aria-label', label)
    for (const state of states) {
      const chip = doc.createElement('span')
      chip.setAttribute(WORKSPACE_CHIP_ATTR, state)
      chip.setAttribute('aria-hidden', 'true')
      chip.textContent = String(counts[state])
      cluster.appendChild(chip)
    }
    row.appendChild(cluster)
    row.setAttribute(WORKSPACE_BREAKDOWN_ATTR, signature)
  } catch {
    // A row that does not accept a foreign child keeps the original fallback.
    clearWorkspaceBreakdown(row)
  }
}

/**
 * Write the aggregate markers onto the matching Workspace rows (or clear them
 * when the feature is off / the aggregate has no active Session).
 * @param {object} doc - the DOM document.
 * @param {Map<string, WorkspaceAggregate>} aggregates
 * @param {'tree' | 'flat' | null | boolean} mode - the active grouping mode
 *   (`true` is accepted as the legacy tree-mode flag).
 * @param {{ tray?: boolean, parents?: Map<string, string | undefined>, locale?: string | null }} [options] - `tray: false` disables the per-state
 *   count tray (`workspaceStatusTray`): the folded-row fills, the status marker
 *   and the current-path marking all stay, while the tray and the fallback
 *   status dot / total paint nothing (the row carries the no-tray marker).
 *   `parents` (the `parentWorkspaceMap()` output) lets the Workspace Tree show
 *   the tray only on the deepest visible Workspace row of each branch: any
 *   visible Workspace row that has a visible descendant Workspace row loses its
 *   tray, while the deepest visible row (collapsed or an expanded leaf) keeps
 *   it.  Without `parents` every marked row keeps its tray.
 */
export function markWorkspaceStatusRows (doc, aggregates, mode, options = {}) {
  const tray = options === null || typeof options !== 'object' || options.tray !== false
  const nested = mode === 'tree' || mode === true
  const parents = nested && options !== null && typeof options === 'object' && options.parents instanceof Map
    ? options.parents
    : null
  if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
  const active = nested || mode === 'flat'
  const rawLocale = options !== null && typeof options === 'object' ? options.locale : undefined
  const locale = typeof rawLocale === 'string' && rawLocale.trim() !== ''
    ? normalizeLocaleId(rawLocale)
    : resolveDocumentLocale(doc)
  let rows
  try {
    rows = doc.querySelectorAll('[role="treeitem"][data-row-key^="workspace:"]')
  } catch {
    return
  }
  if (rows === null || rows === undefined) return
  // Which Workspace rows are visible right now, and which of them still have a
  // visible sub-Workspace below them (their pills belong to that deeper row).
  const visible = new Set()
  if (parents !== null) {
    for (const row of rows) {
      if (row === null || row === undefined || typeof row.getAttribute !== 'function') continue
      const rowKey = row.getAttribute('data-row-key') ?? ''
      if (rowKey.startsWith('workspace:')) visible.add(rowKey.slice('workspace:'.length))
    }
  }
  const hasVisibleChild = new Set()
  if (parents !== null) {
    for (const id of visible) {
      const seen = new Set([id])
      let parent = parents.get(id)
      while (parent !== undefined && !seen.has(parent)) {
        seen.add(parent)
        if (visible.has(parent)) hasVisibleChild.add(parent)
        parent = parents.get(parent)
      }
    }
  }
  for (const row of rows) {
    if (row === null || row === undefined || typeof row.getAttribute !== 'function') continue
    const rowKey = row.getAttribute('data-row-key') ?? ''
    const key = rowKey.slice('workspace:'.length)
    const aggregate = active && aggregates instanceof Map ? aggregates.get(key) : undefined
    if (aggregate === undefined || aggregate.primary === null || aggregate.total <= 0) {
      if (typeof row.removeAttribute === 'function') {
        if (row.getAttribute(WORKSPACE_STATUS_ATTR) !== null) row.removeAttribute(WORKSPACE_STATUS_ATTR)
        if (row.getAttribute(WORKSPACE_COUNT_ATTR) !== null) row.removeAttribute(WORKSPACE_COUNT_ATTR)
        if (row.getAttribute(WORKSPACE_NO_TRAY_ATTR) !== null) row.removeAttribute(WORKSPACE_NO_TRAY_ATTR)
        if (row.getAttribute(WORKSPACE_TRAY_ATTR) !== null) row.removeAttribute(WORKSPACE_TRAY_ATTR)
      }
      clearWorkspaceBreakdown(row)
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
    // Tray on: build the per-state cluster (or keep the fallback dot + total when
    // the row cannot hold it). Tray off: clear the cluster and mark the row so
    // the stylesheet hides the fallback pseudo-elements too; the status / count
    // attributes stay for the row fill, ink and any accessibility scrapers.
    if (tray) {
      if (row.getAttribute(WORKSPACE_NO_TRAY_ATTR) !== null) row.removeAttribute(WORKSPACE_NO_TRAY_ATTR)
      syncWorkspaceBreakdown(row, doc, aggregate, locale)
      const showTray = !hasVisibleChild.has(key)
      if (showTray) {
        if (row.getAttribute(WORKSPACE_TRAY_ATTR) === null) row.setAttribute(WORKSPACE_TRAY_ATTR, '')
      } else if (row.getAttribute(WORKSPACE_TRAY_ATTR) !== null) {
        row.removeAttribute(WORKSPACE_TRAY_ATTR)
      }
    } else {
      if (row.getAttribute(WORKSPACE_NO_TRAY_ATTR) === null) row.setAttribute(WORKSPACE_NO_TRAY_ATTR, '')
      if (row.getAttribute(WORKSPACE_TRAY_ATTR) !== null) row.removeAttribute(WORKSPACE_TRAY_ATTR)
      clearWorkspaceBreakdown(row)
    }
  }
}

/**
 * Write or clear the current-path marker on every Workspace row. `self` marks
 * the open Session's own Workspace, `ancestor` its registered parents; rows not
 * in the map lose the attribute. The ungrouped bucket has no Workspace id and is
 * never in the map.
 * @param {object} doc - the DOM document.
 * @param {Map<string, 'self' | 'ancestor'>} path - `currentWorkspacePath()` output.
 */
export function markWorkspaceCurrentRows (doc, path) {
  if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return
  const active = path instanceof Map ? path : new Map()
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
    const relation = active.get(key)
    if (relation !== undefined) {
      if (typeof row.setAttribute === 'function' && row.getAttribute(WORKSPACE_CURRENT_ATTR) !== relation) {
        row.setAttribute(WORKSPACE_CURRENT_ATTR, relation)
      }
    } else if (typeof row.removeAttribute === 'function' && row.getAttribute(WORKSPACE_CURRENT_ATTR) !== null) {
      row.removeAttribute(WORKSPACE_CURRENT_ATTR)
    }
  }
}

/**
 * Mount the grouping markers + DOM annotation and return the controller.
 * Both the nested Workspace Tree and the flat Workspace grouping receive the
 * per-state tray; the aggregation depth follows the active grouping.
 *
 * The controller is deliberately DOM-light: it watches the document for
 * sidebar re-renders, polls the persisted grouping (same-window `storage`
 * events never fire for a write made by the page itself), and applies the
 * latest aggregate on service updates.  Everything is a no-op in DOM-less
 * contexts / when DSH exposes no view store.
 *
 * @param {{ document?: object, window?: object, storage?: Storage | null, tray?: boolean, getLocale?: () => string | null | undefined, afterApply?: () => void }} [options]
 * @returns {{ update: (sources: object) => void, clearSources: () => void, refresh: () => void, setTrayEnabled: (on: boolean) => void, dispose: () => void }}
 */
export function installWorkspaceTreeStatus (options = {}) {
  const doc = options.document
  const win = options.window
  const storage = options.storage ?? null
  const getLocale = typeof options.getLocale === 'function' ? options.getLocale : null
  const noop = {
    update () {},
    clearSources () {},
    refresh () {},
    setTrayEnabled () {},
    dispose () {},
  }
  if (doc === null || doc === undefined || doc.documentElement === null || doc.documentElement === undefined) return noop
  let sources = null
  let aggregates = new Map()
  /** @type {Map<string, 'self' | 'ancestor'>} */
  let currentPath = new Map()
  /** @type {Map<string, string | undefined>} */
  let parents = new Map()
  /** @type {'tree' | 'flat' | null} */
  let mode = null
  /** Whether the per-state count tray is enabled (the `workspaceStatusTray` switch). */
  let trayEnabled = options.tray !== false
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
  const addDocListener = typeof doc.addEventListener === 'function' ? doc.addEventListener.bind(doc) : null
  const removeDocListener = typeof doc.removeEventListener === 'function' ? doc.removeEventListener.bind(doc) : null

  const recompute = () => {
    if (sources === null || mode === null) {
      aggregates = new Map()
      currentPath = new Map()
      parents = new Map()
      return
    }
    try {
      const nested = mode === 'tree'
      parents = nested ? parentWorkspaceMap(sources.workspaces) : new Map()
      aggregates = aggregateWorkspaceStatuses(sources, { nested, parents })
      currentPath = currentWorkspacePath(sources, { nested, parents })
    } catch (error) {
      aggregates = new Map()
      currentPath = new Map()
      parents = new Map()
      if (!warned && typeof console !== 'undefined' && typeof console.warn === 'function') {
        warned = true
        console.warn('[everforest] workspace status aggregation failed; the Workspace rows stay unmarked', error)
      }
    }
  }
  const syncMode = () => {
    let next = null
    try {
      next = workspaceStatusMode(storage)
    } catch {
      next = null
    }
    if (next === mode) return false
    mode = next
    writeWorkspaceStatusMode(doc.documentElement, mode)
    recompute()
    return true
  }
  const apply = () => {
    let locale = null
    if (getLocale !== null) {
      try {
        const value = getLocale()
        if (typeof value === 'string' && value.trim() !== '') locale = value
      } catch {
        locale = null
      }
    }
    markWorkspaceStatusRows(doc, aggregates, mode, { tray: trayEnabled, parents, locale })
    markWorkspaceCurrentRows(doc, currentPath)
    if (typeof options.afterApply === 'function') {
      try {
        options.afterApply()
      } catch {
        // A sibling feature must not break the workspace status annotation.
      }
    }
  }
  const refresh = () => {
    if (disposed) return
    syncMode()
    apply()
  }
  // The 500ms poll only exists to notice a same-window grouping change
  // (localStorage writes fire no `storage` event in the writing window). When
  // the mode is unchanged there is nothing to repaint, so the poll skips the
  // two whole-document queries; the observer and service pushes still call
  // `refresh()` because they need to annotate re-rendered rows. While the tab
  // or window is hidden the poll pauses and catches up on `visibilitychange`.
  const poll = () => {
    if (disposed || doc.hidden === true) return
    if (syncMode()) apply()
  }
  const onVisibilityChange = () => {
    if (!disposed && doc.hidden !== true) poll()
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
  const isOwnMetricsNode = (node) =>
    node !== null
    && node !== undefined
    && node.nodeType === 1
    && typeof node.getAttribute === 'function'
    && (
      node.getAttribute(WORKSPACE_METRICS_ATTR) !== null
      || node.getAttribute('data-everforest-tree-guides') !== null
      || node.getAttribute('data-everforest-tree-guide') !== null
    )
  const isOwnMetricsMutation = (record) => {
    if (isOwnMetricsNode(record?.target)) return true
    const added = record?.addedNodes
    const removed = record?.removedNodes
    const addedCount = added !== null && added !== undefined && typeof added.length === 'number' ? added.length : 0
    const removedCount = removed !== null && removed !== undefined && typeof removed.length === 'number' ? removed.length : 0
    if (addedCount === 0 && removedCount === 0) return false
    for (let index = 0; index < addedCount; index += 1) {
      if (!isOwnMetricsNode(added[index])) return false
    }
    for (let index = 0; index < removedCount; index += 1) {
      if (!isOwnMetricsNode(removed[index])) return false
    }
    return true
  }
  const isDocumentLangMutation = (record) =>
    record?.type === 'attributes'
    && record?.attributeName === 'lang'
    && record?.target === doc.documentElement
  const touchesSidebar = (record) => {
    if (isOwnMetricsMutation(record)) return false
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
          if (isDocumentLangMutation(record) || touchesSidebar(record)) {
            schedule()
            return
          }
        }
      })
      observer.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['lang'] })
    } catch {
      observer = null
    }
  }
  const onStorage = (event) => {
    if (event !== null && event !== undefined && typeof event.key === 'string' && !event.key.startsWith(WORKSPACE_TREE_STORAGE_PREFIX)) return
    refresh()
  }
  if (addListener !== null && storage !== null) {
    try {
      addListener('storage', onStorage)
    } catch {
      // Storage events are only an optional fast path.
    }
  }
  if (addDocListener !== null && storage !== null) {
    try {
      addDocListener('visibilitychange', onVisibilityChange)
    } catch {
      // Visibility pause is optional.
    }
  }
  if (setTimer !== null && storage !== null) timer = setTimer(poll, 500)
  syncMode()
  apply()

  return {
    update (next) {
      if (disposed) return
      sources = next ?? null
      const modeChanged = syncMode()
      if (!modeChanged) recompute()
      apply()
    },
    clearSources () {
      if (disposed) return
      sources = null
      aggregates = new Map()
      currentPath = new Map()
      parents = new Map()
      apply()
    },
    refresh,
    setTrayEnabled (on) {
      if (disposed) return
      const next = on !== false
      if (next === trayEnabled) return
      trayEnabled = next
      apply()
    },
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
      if (removeDocListener !== null && storage !== null) {
        try {
          removeDocListener('visibilitychange', onVisibilityChange)
        } catch {
          // Ignore a document that is already tearing down.
        }
      }
      mode = null
      writeWorkspaceStatusMode(doc.documentElement, null)
      try {
        markWorkspaceStatusRows(doc, new Map(), null)
        markWorkspaceCurrentRows(doc, new Map())
      } catch {
        // The document may already be torn down.
      }
    },
  }
}
