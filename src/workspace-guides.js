// Everforest "workspace tree guides" (Scheme A: minimal 1px vertical indent guides).
//
// In the nested Workspace Tree (`groupBy === 'workspace-tree'`), every nested
// Workspace row and every Session row beneath a Workspace gets a 16px per-level
// indent step (with Sessions indented one full level below their owning
// Workspace) and subtle 1px vertical reference rails in Everforest colours.
//
// Why this uses CSS-variable geometry instead of DOM rect measurements:
//   - DSH's `.projectRow` / `.sessionRow` paint a transparent `border-inline:
//     var(--dsh-sidebar-paint-inset)` (4px) and compute `padding-inline-start`
//     from `calc(var(--dsh-sidebar-row-padding) - var(--dsh-sidebar-paint-inset)
//     + var(--dsh-workspace-indent, 0px))` with a tight 12px step and sessions
//     at the same indent as their parent workspace (colliding with status dots).
//   - In tree mode (while `workspaceTreeGuides` is enabled), we drive both
//     `padding-inline-start` (`base + depth * 16px`, with sessions at
//     `parentDepth + 1`) and every vertical guide rail's `left` coordinate
//     (`base + 7.5px + level * 16px`) from the exact same CSS custom properties.
//   - Every parent folder's 16px `.slot` centre aligns to its vertical rail
//     with zero border-box/padding-box drift, every child folder icon and
//     session status slot keeps 7.5px of breathing room from the rail, and
//     guides on the open Session's ancestor path highlight in Everforest text
//     green at an identical 1px width (no thickening).

import { DEFAULT_STATE, SCHEMES, STRENGTHS, resolvePalette } from './palette.js'
import { alpha } from './color.js'
import { COLOR_MODE_ATTRS } from './color-mode.js'
import { DSH_ANCHORS, buildVariantRoles, cssRule } from './css-utils.js'
import { tokensFor } from './tokens.js'
import {
  WORKSPACE_STATUS_ATTR,
  WORKSPACE_TREE_ATTR,
  WORKSPACE_TREE_SCOPE,
  currentRowSessionId,
  currentWorkspacePath,
  parentWorkspaceMap,
  workspaceStatusMode,
  workspaceTreeRoles,
} from './workspace-tree.js'
import { WORKSPACE_CURRENT_ATTR } from './workspace-labels.js'

/** Row data marker carrying the signature of the guides currently painted on that row. */
export const WORKSPACE_HAS_GUIDES_ATTR = 'data-everforest-has-guides'

/** Row data marker carrying the clamped nesting depth (`1..MAX_GUIDE_DEPTH`) for 16px tree indentation. */
export const WORKSPACE_GUIDE_DEPTH_ATTR = 'data-everforest-guide-depth'

/** Container element appended to a row to hold its vertical guide lines. */
export const WORKSPACE_GUIDES_ATTR = 'data-everforest-tree-guides'

/** Individual vertical guide bar (`neutral` | `active` | `active-split`). */
export const WORKSPACE_GUIDE_ATTR = 'data-everforest-tree-guide'

/** Zero-based ancestor depth level of a single guide bar (`0..MAX_GUIDE_DEPTH - 1`). */
export const WORKSPACE_GUIDE_LEVEL_ATTR = 'data-everforest-guide-level'

/** Marks the first visible row directly beneath an ancestor Workspace (keeps top breathing room). */
export const WORKSPACE_GUIDE_START_ATTR = 'data-everforest-guide-start'

/** Marks the last visible row in an ancestor Workspace's subtree (trims bottom cap). */
export const WORKSPACE_GUIDE_END_ATTR = 'data-everforest-guide-end'

/** Per-level horizontal indent step (px) in Workspace Tree guide mode. */
export const WORKSPACE_GUIDE_STEP_PX = 16

/** Maximum visual indentation depth (caps deep nesting so titles never collapse in a narrow sidebar). */
export const MAX_GUIDE_DEPTH = 8

/** Width of every vertical guide bar in pixels (neutral and active stay identical). */
export const WORKSPACE_GUIDE_WIDTH_PX = 1

/**
 * The soft guide colours for one variant:
 *   - `line`: resting neutral guide on the sidebar surface;
 *   - `active`: highlighted active-path guide (Everforest text green, soft alpha);
 *   - `lineOnSelected` / `activeOnSelected`: adapted canvas-ink guides over the
 *     solid green selected Session pill;
 *   - `lineOnWarning` / `activeOnWarning`: adapted deep guides over the dark
 *     folded-warning amber surface (light keeps normal ink).
 * @typedef {{
 *   line: string,
 *   active: string,
 *   lineOnSelected: string,
 *   activeOnSelected: string,
 *   lineOnWarning: string,
 *   activeOnWarning: string,
 * }} WorkspaceGuideRoles
 */

let cachedWorkspaceGuideRoles = null

/**
 * Resolve the soft vertical guide colours for all six Everforest variants.
 * @returns {Record<string, WorkspaceGuideRoles>}
 */
export function workspaceGuideRoles () {
  if (cachedWorkspaceGuideRoles !== null) return cachedWorkspaceGuideRoles
  const treeRoles = workspaceTreeRoles()
  cachedWorkspaceGuideRoles = Object.freeze(buildVariantRoles((scheme, strength) => {
    const variant = `${scheme}-${strength}`
    const state = { ...DEFAULT_STATE, [scheme]: strength }
    const palette = resolvePalette(state)[scheme]
    const overlay = tokensFor(state)
    const treeRole = treeRoles[variant]
    const selectedInk = overlay['--dsw-alias-label-primary-inverted'][scheme]

    // Soft resting lines ("线条柔和"): light·soft's deeper cream canvas gets a
    // tiny nudge over light·hard/medium so all six variants read at the same
    // quiet visual weight.
    const neutralAlpha = scheme === 'dark' ? 0.24 : (strength === 'soft' ? 0.32 : 0.28)
    const activeAlpha = 0.56
    const line = alpha(palette.fg.grey2, neutralAlpha)
    const active = alpha(palette.fg.green, activeAlpha)

    const lineOnSelected = alpha(selectedInk, scheme === 'dark' ? 0.28 : 0.34)
    const activeOnSelected = alpha(selectedInk, scheme === 'dark' ? 0.52 : 0.58)

    const lineOnWarning = scheme === 'dark'
      ? alpha(treeRole.warning.ink, 0.24)
      : line
    const activeOnWarning = scheme === 'dark'
      ? alpha(treeRole.currentWarning, 0.72)
      : active

    return Object.freeze({
      line,
      active,
      lineOnSelected,
      activeOnSelected,
      lineOnWarning,
      activeOnWarning,
    })
  }))
  return cachedWorkspaceGuideRoles
}

/**
 * Variant scope while the nested Workspace Tree mode is active.
 * @param {'light' | 'dark'} scheme
 * @param {'hard' | 'medium' | 'soft'} strength
 * @returns {string}
 */
function treeGuideVariantScope (scheme, strength) {
  return scheme === 'dark'
    ? `html[${WORKSPACE_TREE_ATTR}="on"][${COLOR_MODE_ATTRS.dark}="${strength}"] body[data-ds-dark-theme]`
    : `html[${WORKSPACE_TREE_ATTR}="on"][${COLOR_MODE_ATTRS.light}="${strength}"] body:not([data-ds-dark-theme])`
}

/**
 * The complete stylesheet for Scheme A vertical Workspace Tree guides.
 * Scoped strictly to `html[data-everforest-workspace-tree="on"]` so flat and
 * single-list modes stay untouched.  Neutral and active guides both keep an
 * exact `1px` width (colour highlight only, no thickening).
 * @returns {string}
 */
export function workspaceGuideStyles () {
  const roles = workspaceGuideRoles()
  const rules = []

  for (const scheme of SCHEMES) {
    for (const strength of STRENGTHS) {
      const role = roles[`${scheme}-${strength}`]
      rules.push(cssRule(treeGuideVariantScope(scheme, strength), [
        ['--everforest-wtg-line', role.line],
        ['--everforest-wtg-active', role.active],
        ['--everforest-wtg-selected-line', role.lineOnSelected],
        ['--everforest-wtg-selected-active', role.activeOnSelected],
        ['--everforest-wtg-warning-line', role.lineOnWarning],
        ['--everforest-wtg-warning-active', role.activeOnWarning],
      ]))
    }
  }

  const rowWithGuides = `${WORKSPACE_TREE_SCOPE} [role="treeitem"][${WORKSPACE_HAS_GUIDES_ATTR}]`
  const container = `${rowWithGuides} > [${WORKSPACE_GUIDES_ATTR}]`
  const guide = `${container} > [${WORKSPACE_GUIDE_ATTR}]`
  const selectedRow = `${WORKSPACE_TREE_SCOPE} ${DSH_ANCHORS.sessionRow}[aria-selected="true"][${WORKSPACE_HAS_GUIDES_ATTR}]`
  const warningWorkspaceRow = `${WORKSPACE_TREE_SCOPE} ${DSH_ANCHORS.workspaceRow}[aria-expanded="false"][${WORKSPACE_STATUS_ATTR}="warning"][${WORKSPACE_HAS_GUIDES_ATTR}]`

  // Hide injected guide containers outside tree mode (safety net if attributes
  // lag a frame during a mode switch).
  rules.push(cssRule(`[${WORKSPACE_GUIDES_ATTR}]`, [
    ['display', 'none'],
  ]))

  // Drive row indentation and guide rail coordinates from the exact same base
  // padding (`--dsh-sidebar-row-padding - --dsh-sidebar-paint-inset`) and 16px
  // step.  Each 16px folder icon slot therefore centres directly over its rail
  // (`base + 7.5px + level * 16px`), leaving a consistent 7.5px gap before
  // every child folder icon and session slot.
  rules.push(cssRule(rowWithGuides, [
    ['--everforest-wtg-base', 'calc(var(--dsh-sidebar-row-padding, 10px) - var(--dsh-sidebar-paint-inset, 4px))'],
    ['--everforest-wtg-step', `${WORKSPACE_GUIDE_STEP_PX}px`],
    ['position', 'relative'],
    ['padding-inline-start', 'calc(var(--everforest-wtg-base) + var(--everforest-wtg-depth, 0) * var(--everforest-wtg-step))'],
  ]))

  for (let depth = 1; depth <= MAX_GUIDE_DEPTH; depth += 1) {
    rules.push(cssRule(`${rowWithGuides}[${WORKSPACE_GUIDE_DEPTH_ATTR}="${depth}"]`, [
      ['--everforest-wtg-depth', String(depth)],
    ]))
  }

  rules.push(cssRule(container, [
    ['display', 'block'],
    ['position', 'absolute'],
    ['inset', '0'],
    ['pointer-events', 'none'],
    ['overflow', 'visible'],
    ['z-index', '0'],
  ]))

  rules.push(cssRule(guide, [
    ['position', 'absolute'],
    ['top', '-3px'],
    ['bottom', '-3px'],
    ['left', 'calc(var(--everforest-wtg-base) + 7.5px + var(--everforest-wtg-level, 0) * var(--everforest-wtg-step))'],
    ['width', `${WORKSPACE_GUIDE_WIDTH_PX}px`],
    ['pointer-events', 'none'],
    ['background-color', 'var(--everforest-wtg-line)'],
  ]))

  for (let level = 0; level < MAX_GUIDE_DEPTH; level += 1) {
    rules.push(cssRule(`${container} > [${WORKSPACE_GUIDE_ATTR}][${WORKSPACE_GUIDE_LEVEL_ATTR}="${level}"]`, [
      ['--everforest-wtg-level', String(level)],
    ]))
  }

  rules.push(cssRule(`${container} > [${WORKSPACE_GUIDE_ATTR}="active"]`, [
    ['background-color', 'var(--everforest-wtg-active)'],
  ]))

  rules.push(cssRule(`${container} > [${WORKSPACE_GUIDE_ATTR}="active-split"]`, [
    ['background-color', 'transparent'],
    ['background-image', 'linear-gradient(to bottom, var(--everforest-wtg-active) 0 55%, var(--everforest-wtg-line) 55% 100%)'],
  ]))

  rules.push(cssRule(`${container} > [${WORKSPACE_GUIDE_ATTR}][${WORKSPACE_GUIDE_START_ATTR}="true"]`, [
    ['top', '0'],
    ['border-top-left-radius', '1px'],
    ['border-top-right-radius', '1px'],
  ]))

  rules.push(cssRule(`${container} > [${WORKSPACE_GUIDE_ATTR}][${WORKSPACE_GUIDE_END_ATTR}="true"]`, [
    ['bottom', '4px'],
    ['border-bottom-left-radius', '1px'],
    ['border-bottom-right-radius', '1px'],
  ]))

  // Selected Session pill: swap to soft canvas-ink guides and clamp vertically
  // to the pill bounds so the light/dark canvas tint never bleeds into the
  // outer sidebar gap (adjacent normal rows bridge right up to the pill edge).
  rules.push(cssRule(selectedRow, [
    ['--everforest-wtg-line', 'var(--everforest-wtg-selected-line)'],
    ['--everforest-wtg-active', 'var(--everforest-wtg-selected-active)'],
  ]))
  rules.push(cssRule(`${selectedRow} > [${WORKSPACE_GUIDES_ATTR}] > [${WORKSPACE_GUIDE_ATTR}]`, [
    ['top', '0'],
    ['bottom', '0'],
  ]))
  rules.push(cssRule(`${selectedRow} > [${WORKSPACE_GUIDES_ATTR}] > [${WORKSPACE_GUIDE_ATTR}][${WORKSPACE_GUIDE_END_ATTR}="true"]`, [
    ['bottom', '4px'],
  ]))

  // Folded warning Workspace row: dark amber surface adapts to deep ink.
  rules.push(cssRule(warningWorkspaceRow, [
    ['--everforest-wtg-line', 'var(--everforest-wtg-warning-line)'],
    ['--everforest-wtg-active', 'var(--everforest-wtg-warning-active)'],
  ]))

  return rules.join('\n\n')
}

/**
 * Build the `sessionId -> workspaceId` ownership map from a workspace list.
 * @param {ReadonlyArray<{ workspaceId?: string, sessionIds?: readonly string[] }>} workspaces
 * @returns {Map<string, string>}
 */
function sessionOwnerMap (workspaces) {
  const owners = new Map()
  if (!Array.isArray(workspaces)) return owners
  for (const workspace of workspaces) {
    if (workspace === null || workspace === undefined || typeof workspace !== 'object') continue
    if (typeof workspace.workspaceId !== 'string') continue
    const members = Array.isArray(workspace.sessionIds) ? workspace.sessionIds : []
    for (const sessionId of members) {
      if (typeof sessionId === 'string' && !owners.has(sessionId)) {
        owners.set(sessionId, workspace.workspaceId)
      }
    }
  }
  return owners
}

/**
 * Compute the guide descriptors for every visible sidebar treeitem row.
 * Pure over the row metadata list + workspace hierarchy, so unit tests can
 * verify both the layout algorithm and DOM syncing independently.
 *
 * @param {ReadonlyArray<{ kind: 'workspace' | 'session', id: string, selected?: boolean, current?: boolean }>} items
 * @param {{ workspaces?: readonly object[], sessions?: object | null }} [sources]
 * @returns {Array<Array<{ workspaceId: string, level: number, state: 'neutral' | 'active' | 'active-split', start: boolean, end: boolean }>>}
 */
export function computeTreeGuides (items, sources = null) {
  const list = Array.isArray(items) ? items : []
  if (list.length === 0) return []

  const workspaces = sources !== null && sources !== undefined && Array.isArray(sources.workspaces)
    ? sources.workspaces
    : []
  const sessions = sources !== null && sources !== undefined && sources.sessions !== null && typeof sources.sessions === 'object'
    ? sources.sessions
    : null
  const summaries = sessions !== null && sessions.byId !== null && typeof sessions.byId === 'object'
    ? sessions.byId
    : {}

  const parents = parentWorkspaceMap(workspaces)
  const owners = sessionOwnerMap(workspaces)
  const currentPath = sources !== null && sources !== undefined
    ? currentWorkspacePath(sources, { nested: true, parents })
    : new Map()
  const openSessionId = currentRowSessionId(summaries)

  // Map visible Workspace ids -> their index.
  const wsIndex = new Map()
  for (let index = 0; index < list.length; index += 1) {
    const item = list[index]
    if (item.kind === 'workspace' && !wsIndex.has(item.id)) {
      wsIndex.set(item.id, index)
    }
  }

  // Resolve each visible Workspace's visible ancestor chain (root -> immediate parent).
  const wsAncestors = new Map()
  const ancestorsOfWorkspace = (wsId) => {
    if (wsAncestors.has(wsId)) return wsAncestors.get(wsId)
    const chain = []
    const seen = new Set([wsId])
    let cursor = parents.get(wsId)
    while (cursor !== undefined && !seen.has(cursor)) {
      seen.add(cursor)
      if (wsIndex.has(cursor)) chain.push(cursor)
      cursor = parents.get(cursor)
    }
    chain.reverse()
    wsAncestors.set(wsId, chain)
    return chain
  }

  // Compute visible ancestor Workspace chain for every visible row.
  /** @type {string[][]} */
  const rowAncestors = new Array(list.length)
  let lastSeenWsId = null
  for (let index = 0; index < list.length; index += 1) {
    const item = list[index]
    if (item.kind === 'workspace') {
      lastSeenWsId = item.id
      rowAncestors[index] = ancestorsOfWorkspace(item.id)
    } else {
      let ownerWsId = owners.get(item.id)
      if (ownerWsId === undefined || !wsIndex.has(ownerWsId)) {
        ownerWsId = lastSeenWsId
      }
      if (ownerWsId !== null && ownerWsId !== undefined && wsIndex.has(ownerWsId)) {
        rowAncestors[index] = [...ancestorsOfWorkspace(ownerWsId), ownerWsId]
      } else {
        rowAncestors[index] = []
      }
    }
  }

  // Find the first and last visible descendant row indices for every visible Workspace.
  const firstDescIndex = new Map()
  const lastDescIndex = new Map()
  for (let index = 0; index < list.length; index += 1) {
    for (const ancId of rowAncestors[index]) {
      if (!firstDescIndex.has(ancId)) firstDescIndex.set(ancId, index)
      lastDescIndex.set(ancId, index)
    }
  }

  // Find the active path target index for each ancestor Workspace on the
  // currently open Session's visible lineage.
  let activeRowIndex = -1
  for (let index = 0; index < list.length; index += 1) {
    const item = list[index]
    if (item.kind === 'session' && (item.selected === true || (openSessionId !== undefined && item.id === openSessionId))) {
      activeRowIndex = index
      break
    }
  }

  /** @type {Map<string, { startIdx: number, targetIdx: number }>} */
  const activeSpan = new Map()
  if (activeRowIndex >= 0) {
    const chain = rowAncestors[activeRowIndex]
    for (let i = 0; i < chain.length; i += 1) {
      const ancId = chain[i]
      const startIdx = wsIndex.get(ancId)
      const targetIdx = i < chain.length - 1 ? wsIndex.get(chain[i + 1]) : activeRowIndex
      if (startIdx !== undefined && targetIdx !== undefined && targetIdx > startIdx) {
        activeSpan.set(ancId, { startIdx, targetIdx })
      }
    }
  } else {
    // Active Session is hidden inside a collapsed Workspace: highlight the
    // visible ancestor chain leading down to the deepest visible current row.
    let deepestWsIndex = -1
    for (let index = list.length - 1; index >= 0; index -= 1) {
      const item = list[index]
      if (item.kind === 'workspace' && (item.current === true || currentPath.has(item.id))) {
        deepestWsIndex = index
        break
      }
    }
    if (deepestWsIndex >= 0) {
      const chain = rowAncestors[deepestWsIndex]
      for (let i = 0; i < chain.length; i += 1) {
        const ancId = chain[i]
        const startIdx = wsIndex.get(ancId)
        const targetIdx = i < chain.length - 1 ? wsIndex.get(chain[i + 1]) : deepestWsIndex
        if (startIdx !== undefined && targetIdx !== undefined && targetIdx > startIdx) {
          activeSpan.set(ancId, { startIdx, targetIdx })
        }
      }
    }
  }

  // Emit guide descriptors per row (clamped to MAX_GUIDE_DEPTH visual rails).
  return list.map((_, index) => {
    const ancestors = rowAncestors[index]
    if (ancestors.length === 0) return []
    const visibleCount = Math.min(ancestors.length, MAX_GUIDE_DEPTH)
    const guides = []
    for (let level = 0; level < visibleCount; level += 1) {
      const ancId = ancestors[level]
      const start = firstDescIndex.get(ancId) === index
      const end = lastDescIndex.get(ancId) === index
      const span = activeSpan.get(ancId)
      let state = 'neutral'
      if (span !== undefined && index > span.startIdx && index <= span.targetIdx) {
        if (index === span.targetIdx && !end) state = 'active-split'
        else state = 'active'
      }
      guides.push({ workspaceId: ancId, level, state, start, end })
    }
    return guides
  })
}

/**
 * Find injected guide containers owned by this module on a row.
 * @param {object} row
 * @returns {object[]}
 */
function guideContainers (row) {
  const found = []
  const children = row === null || row === undefined ? null : row.children
  if (children === null || children === undefined || typeof children.length !== 'number') return found
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]
    if (child !== null && child !== undefined && typeof child.getAttribute === 'function' && child.getAttribute(WORKSPACE_GUIDES_ATTR) !== null) {
      found.push(child)
    }
  }
  return found
}

/**
 * Remove any injected guide container and markers from a single row.
 * @param {object} row
 */
export function clearRowGuides (row) {
  if (row === null || row === undefined) return
  for (const container of guideContainers(row)) {
    try {
      if (container.parentNode !== null && container.parentNode !== undefined && typeof container.parentNode.removeChild === 'function') {
        container.parentNode.removeChild(container)
      } else if (typeof row.removeChild === 'function') {
        row.removeChild(container)
      }
    } catch {
      // Already detached with the sidebar.
    }
  }
  if (typeof row.removeAttribute === 'function') {
    if (row.getAttribute(WORKSPACE_HAS_GUIDES_ATTR) !== null) row.removeAttribute(WORKSPACE_HAS_GUIDES_ATTR)
    if (row.getAttribute(WORKSPACE_GUIDE_DEPTH_ATTR) !== null) row.removeAttribute(WORKSPACE_GUIDE_DEPTH_ATTR)
  }
}

/**
 * Serialize a row's guides into an idempotent cache key.
 * @param {ReadonlyArray<{ level: number, state: string, start: boolean, end: boolean }>} guides
 * @returns {string}
 */
function guideSignature (guides) {
  return guides.map((g) => `${g.level}:${g.state}:${g.start ? 1 : 0}:${g.end ? 1 : 0}`).join('|')
}

/**
 * Ensure one row's trailing guide container matches `guides`, skipping DOM
 * mutations when the signature is already current.
 * @param {object} row
 * @param {object} doc
 * @param {ReadonlyArray<{ level: number, state: string, start: boolean, end: boolean }>} guides
 */
function syncRowGuides (row, doc, guides) {
  if (guides.length === 0) {
    clearRowGuides(row)
    return
  }
  if (doc === null || doc === undefined || typeof doc.createElement !== 'function' || typeof row.appendChild !== 'function') {
    clearRowGuides(row)
    return
  }
  const depth = String(Math.min(guides.length, MAX_GUIDE_DEPTH))
  const signature = guideSignature(guides)
  const existing = guideContainers(row)
  if (
    existing.length === 1
    && row.getAttribute(WORKSPACE_HAS_GUIDES_ATTR) === signature
    && row.getAttribute(WORKSPACE_GUIDE_DEPTH_ATTR) === depth
    && existing[0].getAttribute(WORKSPACE_GUIDES_ATTR) === signature
  ) {
    return
  }
  for (const container of existing) {
    try {
      if (container.parentNode && typeof container.parentNode.removeChild === 'function') container.parentNode.removeChild(container)
      else if (typeof row.removeChild === 'function') row.removeChild(container)
    } catch {
      // Already detached.
    }
  }
  try {
    const container = doc.createElement('span')
    container.setAttribute(WORKSPACE_GUIDES_ATTR, signature)
    container.setAttribute('aria-hidden', 'true')
    for (const guide of guides) {
      const bar = doc.createElement('span')
      bar.setAttribute(WORKSPACE_GUIDE_ATTR, guide.state)
      bar.setAttribute(WORKSPACE_GUIDE_LEVEL_ATTR, String(guide.level))
      if (guide.start) bar.setAttribute(WORKSPACE_GUIDE_START_ATTR, 'true')
      if (guide.end) bar.setAttribute(WORKSPACE_GUIDE_END_ATTR, 'true')
      container.appendChild(bar)
    }
    row.appendChild(container)
    if (typeof row.setAttribute === 'function') {
      row.setAttribute(WORKSPACE_GUIDE_DEPTH_ATTR, depth)
      row.setAttribute(WORKSPACE_HAS_GUIDES_ATTR, signature)
    }
  } catch {
    clearRowGuides(row)
  }
}

/**
 * Query all sidebar Workspace and Session treeitem rows in document order.
 * @param {object} doc
 * @returns {object[]}
 */
function querySidebarTreeRows (doc) {
  if (doc === null || doc === undefined || typeof doc.querySelectorAll !== 'function') return []
  let nodes
  try {
    nodes = doc.querySelectorAll('[role="treeitem"][data-row-key^="workspace:"], [role="treeitem"][data-row-key^="session:"]')
  } catch {
    return []
  }
  if (nodes === null || nodes === undefined) return []
  const rows = []
  for (const node of nodes) {
    if (node === null || node === undefined || typeof node.getAttribute !== 'function') continue
    const key = node.getAttribute('data-row-key') ?? ''
    if (key.startsWith('workspace:') || key.startsWith('session:')) rows.push(node)
  }
  return rows
}

/**
 * Synchronise the vertical tree guides onto every visible sidebar row, or
 * clear all guides when not in tree mode.
 * @param {object} doc
 * @param {{ workspaces?: readonly object[], sessions?: object | null } | null} sources
 * @param {'tree' | 'flat' | null | boolean} mode
 */
export function syncWorkspaceGuides (doc, sources, mode) {
  const rows = querySidebarTreeRows(doc)
  if (rows.length === 0) return
  const active = mode === 'tree' || mode === true
  if (!active) {
    for (const row of rows) clearRowGuides(row)
    return
  }
  const items = rows.map((row) => {
    const rowKey = row.getAttribute('data-row-key') ?? ''
    if (rowKey.startsWith('workspace:')) {
      return {
        kind: 'workspace',
        id: rowKey.slice('workspace:'.length),
        current: row.getAttribute(WORKSPACE_CURRENT_ATTR) !== null,
      }
    }
    return {
      kind: 'session',
      id: rowKey.slice('session:'.length),
      selected: row.getAttribute('aria-selected') === 'true',
    }
  })
  const allGuides = computeTreeGuides(items, sources)
  for (let index = 0; index < rows.length; index += 1) {
    syncRowGuides(rows[index], doc, allGuides[index] ?? [])
  }
}

/**
 * Clear all tree guides across the document.
 * @param {object} doc
 */
export function clearAllWorkspaceGuides (doc) {
  const rows = querySidebarTreeRows(doc)
  for (const row of rows) clearRowGuides(row)
}

/**
 * Mount the reversible Workspace Tree guides controller.
 *
 * Updates are driven by:
 *   - `update(sources)` when DSH's workspaces / sessions / status snapshots change;
 *   - `refresh()` from `workspaceTreeController`'s `afterApply` hook whenever
 *     the sidebar DOM re-renders or switches grouping.
 *
 * Disposing removes all injected guide elements and attributes cleanly.
 *
 * @param {{ document?: object, window?: object, storage?: Storage | null }} [options]
 * @returns {{ update: (sources: object | null) => void, clearSources: () => void, refresh: () => void, dispose: () => void }}
 */
export function installWorkspaceGuides (options = {}) {
  const doc = options.document
  const storage = options.storage ?? null
  const noop = {
    update () {},
    clearSources () {},
    refresh () {},
    dispose () {},
  }
  if (doc === null || doc === undefined || doc.documentElement === null || doc.documentElement === undefined) return noop

  let sources = null
  let disposed = false

  const currentMode = () => {
    try {
      const root = doc.documentElement
      if (root !== null && root !== undefined && typeof root.getAttribute === 'function') {
        if (root.getAttribute(WORKSPACE_TREE_ATTR) === 'on') return 'tree'
      }
    } catch {
      // Fall back to storage read below.
    }
    try {
      return workspaceStatusMode(storage)
    } catch {
      return null
    }
  }

  const apply = () => {
    if (disposed) return
    try {
      syncWorkspaceGuides(doc, sources, currentMode())
    } catch {
      // Never break the sidebar if a host DOM node is non-standard.
    }
  }

  apply()

  return {
    update (next) {
      if (disposed) return
      sources = next ?? null
      apply()
    },
    clearSources () {
      if (disposed) return
      sources = null
      apply()
    },
    refresh () {
      apply()
    },
    dispose () {
      if (disposed) return
      disposed = true
      try {
        clearAllWorkspaceGuides(doc)
      } catch {
        // Document already torn down.
      }
    },
  }
}
