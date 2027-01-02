// Everforest "workspace tree guides" (Scheme A: minimal 1px vertical indent guides).
//
// In the nested Workspace Tree (`groupBy === 'workspace-tree'`), every nested
// Workspace row and every Session row beneath a Workspace gets subtle 1px
// vertical reference guides aligned to each ancestor Workspace's folder icon
// centre.  Guides on the currently open Session's ancestor path highlight in
// the scheme's Everforest text green without thickening (always 1px).
//
// Why this is DOM-assisted rather than pure CSS:
//   - DSH renders the Workspace Tree as a flat sequence of `[role="treeitem"]`
//     rows (`data-row-key="workspace:<id>"` / `data-row-key="session:<id>"`),
//     not nested DOM subtrees, so CSS cannot know which ancestor levels continue
//     through a row, which row ends a subtree, or which ancestor rail leads to
//     the open Session.
//   - Each parent Workspace's real horizontal rail coordinate is measured from
//     its rendered folder/chevron icon slot relative to the child row's left
//     edge (`getBoundingClientRect`), falling back to DSH's 12px step geometry
//     (`21 + depth * 12`) in headless / DOM-less tests.
//   - One trailing `<span data-everforest-tree-guides aria-hidden="true">` is
//     appended after React's static row children (the same proven pattern used
//     by `workspace-tree.js`'s metrics cluster), so React reconciliation is
//     untouched and toggling the `workspaceTreeGuides` switch off cleans up
//     every injected node and stylesheet completely.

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

/** Container element appended to a row to hold its vertical guide lines. */
export const WORKSPACE_GUIDES_ATTR = 'data-everforest-tree-guides'

/** Individual vertical guide bar (`neutral` | `active` | `active-split`). */
export const WORKSPACE_GUIDE_ATTR = 'data-everforest-tree-guide'

/** Marks the first visible row directly beneath an ancestor Workspace (keeps top breathing room). */
export const WORKSPACE_GUIDE_START_ATTR = 'data-everforest-guide-start'

/** Marks the last visible row in an ancestor Workspace's subtree (trims bottom cap). */
export const WORKSPACE_GUIDE_END_ATTR = 'data-everforest-guide-end'

/** Marks the immediate owning Workspace's guide on a Session row (clears status dots/spinners). */
export const WORKSPACE_GUIDE_IMMEDIATE_ATTR = 'data-everforest-guide-immediate'

/** Default root folder icon centre X (px) when layout rects are unavailable. */
export const DEFAULT_GUIDE_BASE_X = 13

/** Default per-level horizontal indent step (px) in DSH's Workspace Tree. */
export const DEFAULT_GUIDE_STEP_X = 12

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
  const statusStates = ['warning', 'ongoing', 'done', 'error']
  const statusSessionRow = `${WORKSPACE_TREE_SCOPE} ${DSH_ANCHORS.sessionRow}[${WORKSPACE_HAS_GUIDES_ATTR}]:has(${statusStates.map((s) => `[data-state="${s}"]`).join(', ')})`

  // Hide injected guide containers outside tree mode (safety net if attributes
  // lag a frame during a mode switch).
  rules.push(cssRule(`[${WORKSPACE_GUIDES_ATTR}]`, [
    ['display', 'none'],
  ]))

  rules.push(cssRule(rowWithGuides, [
    ['position', 'relative'],
  ]))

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
    ['top', '-2px'],
    ['bottom', '-2px'],
    ['width', `${WORKSPACE_GUIDE_WIDTH_PX}px`],
    ['pointer-events', 'none'],
    ['--everforest-wtg-cur', 'var(--everforest-wtg-line)'],
    ['background-color', 'var(--everforest-wtg-cur)'],
  ]))

  rules.push(cssRule(`${container} > [${WORKSPACE_GUIDE_ATTR}="active"]`, [
    ['--everforest-wtg-cur', 'var(--everforest-wtg-active)'],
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
    ['bottom', '6px'],
    ['border-bottom-left-radius', '1px'],
    ['border-bottom-right-radius', '1px'],
  ]))

  // Selected Session pill: swap to soft canvas-ink guides so the lines remain
  // legible without clashing with the solid green pill fill.
  rules.push(cssRule(selectedRow, [
    ['--everforest-wtg-line', 'var(--everforest-wtg-selected-line)'],
    ['--everforest-wtg-active', 'var(--everforest-wtg-selected-active)'],
  ]))

  // Folded warning Workspace row: dark amber surface adapts to deep ink.
  rules.push(cssRule(warningWorkspaceRow, [
    ['--everforest-wtg-line', 'var(--everforest-wtg-warning-line)'],
    ['--everforest-wtg-active', 'var(--everforest-wtg-warning-active)'],
  ]))

  // Session rows with a visible status dot / spinner sit directly under their
  // parent Workspace's folder icon column: open a clean 16px vertical clearance
  // around the dot / spinner on the immediate parent guide when siblings follow
  // below, and omit the orphan stub entirely when this row ends the subtree.
  const immediateGuide = `${statusSessionRow} > [${WORKSPACE_GUIDES_ATTR}] > [${WORKSPACE_GUIDE_ATTR}][${WORKSPACE_GUIDE_IMMEDIATE_ATTR}="true"]`
  rules.push(cssRule(`${immediateGuide}:not([${WORKSPACE_GUIDE_ATTR}="active-split"]):not([${WORKSPACE_GUIDE_END_ATTR}="true"])`, [
    ['background-color', 'transparent'],
    ['background-image', 'linear-gradient(to bottom, var(--everforest-wtg-cur) 0 calc(50% - 8px), transparent calc(50% - 8px) calc(50% + 8px), var(--everforest-wtg-cur) calc(50% + 8px) 100%)'],
  ]))
  rules.push(cssRule(`${immediateGuide}[${WORKSPACE_GUIDE_ATTR}="active-split"]:not([${WORKSPACE_GUIDE_END_ATTR}="true"])`, [
    ['background-color', 'transparent'],
    ['background-image', 'linear-gradient(to bottom, var(--everforest-wtg-active) 0 calc(50% - 8px), transparent calc(50% - 8px) calc(50% + 8px), var(--everforest-wtg-line) calc(50% + 8px) 100%)'],
  ]))
  rules.push(cssRule(`${immediateGuide}[${WORKSPACE_GUIDE_END_ATTR}="true"]`, [
    ['background-color', 'transparent'],
    ['background-image', 'none'],
  ]))

  return rules.join('\n\n')
}

/**
 * Find the folder / chevron icon slot inside a Workspace row so the guide rail
 * can align to its exact rendered horizontal centre.
 * @param {object} row
 * @returns {object | null}
 */
function findWorkspaceIconSlot (row) {
  if (row === null || row === undefined) return null
  const children = row.children
  let fallback = null
  if (children !== null && children !== undefined && typeof children.length === 'number') {
    for (let index = 0; index < children.length; index += 1) {
      const child = children[index]
      if (child === null || child === undefined) continue
      const cls = typeof child.className === 'string'
        ? child.className
        : (typeof child.getAttribute === 'function' ? child.getAttribute('class') ?? '' : '')
      if (cls.includes('folder')) return child
      if (fallback === null && cls.includes('chevron')) fallback = child
    }
  }
  if (fallback !== null) return fallback
  if (typeof row.querySelector === 'function') {
    try {
      return row.querySelector('[class*="folder"], [class*="chevron"]')
    } catch {
      return null
    }
  }
  return null
}

/**
 * Find the rendered `<svg>` graphic inside a folder / chevron slot.
 * DSH's `.slot` wrapper can be wider than its 16px `<svg>` (carrying trailing
 * spacing before the folder title), so measuring the inner `<svg>` gives the
 * true visual centre of the folder icon instead of shifting the rail right.
 * @param {object} slot
 * @returns {object | null}
 */
function findSlotGraphic (slot) {
  if (slot === null || slot === undefined) return null
  if (typeof slot.tagName === 'string' && slot.tagName.toUpperCase() === 'SVG') return slot
  const children = slot.children
  if (children !== null && children !== undefined && typeof children.length === 'number') {
    for (let index = 0; index < children.length; index += 1) {
      const child = children[index]
      if (child !== null && child !== undefined && typeof child.tagName === 'string' && child.tagName.toUpperCase() === 'SVG') {
        return child
      }
    }
  }
  if (typeof slot.querySelector === 'function') {
    try {
      return slot.querySelector('svg')
    } catch {
      return null
    }
  }
  return null
}

/**
 * Measure a Workspace row's viewport-space rail X coordinate (true folder SVG
 * centre), or `null` when layout geometry is unavailable (e.g. offscreen or
 * fake-DOM).
 * @param {object} row
 * @returns {{ absX: number, rowLeft: number } | null}
 */
function measureWorkspaceRail (row) {
  if (row === null || row === undefined || typeof row.getBoundingClientRect !== 'function') return null
  let rowRect
  try {
    rowRect = row.getBoundingClientRect()
  } catch {
    return null
  }
  if (rowRect === null || rowRect === undefined || typeof rowRect.width !== 'number' || rowRect.width <= 0) return null
  const slot = findWorkspaceIconSlot(row)
  if (slot === null) return null
  const graphic = findSlotGraphic(slot)
  if (graphic !== null && typeof graphic.getBoundingClientRect === 'function') {
    try {
      const graphicRect = graphic.getBoundingClientRect()
      if (graphicRect !== null && graphicRect !== undefined && typeof graphicRect.width === 'number' && graphicRect.width > 0) {
        return {
          absX: graphicRect.left + graphicRect.width / 2,
          rowLeft: rowRect.left,
        }
      }
    } catch {
      // Fall back to the slot wrapper below.
    }
  }
  if (typeof slot.getBoundingClientRect === 'function') {
    let slotRect
    try {
      slotRect = slot.getBoundingClientRect()
    } catch {
      slotRect = null
    }
    if (slotRect !== null && slotRect !== undefined && typeof slotRect.width === 'number' && slotRect.width > 0) {
      // When the wrapper span carries trailing horizontal spacing without an
      // inner `<svg>` node (e.g. a 24px slot holding a 16px icon at its left),
      // clamp the half-width to the 16px icon silhouette.
      const iconWidth = Math.min(slotRect.width, 16)
      return {
        absX: slotRect.left + iconWidth / 2,
        rowLeft: rowRect.left,
      }
    }
  }
  return null
}

/**
 * Measure a row's viewport left edge, or `null` when unlaid out.
 * @param {object} row
 * @returns {number | null}
 */
function measureRowLeft (row) {
  if (row === null || row === undefined || typeof row.getBoundingClientRect !== 'function') return null
  try {
    const rect = row.getBoundingClientRect()
    if (rect !== null && rect !== undefined && typeof rect.width === 'number' && rect.width > 0 && typeof rect.left === 'number') {
      return rect.left
    }
  } catch {
    return null
  }
  return null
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
 * @param {ReadonlyArray<{ kind: 'workspace' | 'session', id: string, selected?: boolean, current?: boolean, railAbsX?: number | null, rowLeft?: number | null }>} items
 * @param {{ workspaces?: readonly object[], sessions?: object | null }} [sources]
 * @returns {Array<Array<{ workspaceId: string, x: number, state: 'neutral' | 'active' | 'active-split', end: boolean, immediate: boolean }>>}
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

  // Map visible Workspace ids -> their index and measured rail coordinate.
  const wsIndex = new Map()
  const wsRailAbsX = new Map()
  for (let index = 0; index < list.length; index += 1) {
    const item = list[index]
    if (item.kind === 'workspace') {
      if (!wsIndex.has(item.id)) {
        wsIndex.set(item.id, index)
        if (typeof item.railAbsX === 'number') wsRailAbsX.set(item.id, item.railAbsX)
      }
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

  // Emit guide descriptors per row.
  return list.map((item, index) => {
    const ancestors = rowAncestors[index]
    if (ancestors.length === 0) return []
    return ancestors.map((ancId, level) => {
      const ancAbsX = wsRailAbsX.get(ancId)
      const x = typeof ancAbsX === 'number' && typeof item.rowLeft === 'number'
        ? Math.round(ancAbsX - item.rowLeft)
        : DEFAULT_GUIDE_BASE_X + level * DEFAULT_GUIDE_STEP_X
      const start = firstDescIndex.get(ancId) === index
      const end = lastDescIndex.get(ancId) === index
      const immediate = item.kind === 'session' && level === ancestors.length - 1
      const span = activeSpan.get(ancId)
      let state = 'neutral'
      if (span !== undefined && index > span.startIdx && index <= span.targetIdx) {
        if (index === span.targetIdx && !end) state = 'active-split'
        else state = 'active'
      }
      return { workspaceId: ancId, x, state, start, end, immediate }
    })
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
 * Remove any injected guide container and marker from a single row.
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
  if (typeof row.removeAttribute === 'function' && row.getAttribute(WORKSPACE_HAS_GUIDES_ATTR) !== null) {
    row.removeAttribute(WORKSPACE_HAS_GUIDES_ATTR)
  }
}

/**
 * Serialize a row's guides into an idempotent cache key.
 * @param {ReadonlyArray<{ x: number, state: string, start?: boolean, end: boolean, immediate: boolean }>} guides
 * @returns {string}
 */
function guideSignature (guides) {
  return guides.map((g) => `${g.x}:${g.state}:${g.start ? 1 : 0}:${g.end ? 1 : 0}:${g.immediate ? 1 : 0}`).join('|')
}

/**
 * Ensure one row's trailing guide container matches `guides`, skipping DOM
 * mutations when the signature is already current.
 * @param {object} row
 * @param {object} doc
 * @param {ReadonlyArray<{ x: number, state: string, start?: boolean, end: boolean, immediate: boolean }>} guides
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
  const signature = guideSignature(guides)
  const existing = guideContainers(row)
  if (existing.length === 1 && row.getAttribute(WORKSPACE_HAS_GUIDES_ATTR) === signature && existing[0].getAttribute(WORKSPACE_GUIDES_ATTR) === signature) {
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
      if (guide.start) bar.setAttribute(WORKSPACE_GUIDE_START_ATTR, 'true')
      if (guide.end) bar.setAttribute(WORKSPACE_GUIDE_END_ATTR, 'true')
      if (guide.immediate) bar.setAttribute(WORKSPACE_GUIDE_IMMEDIATE_ATTR, 'true')
      if (bar.style !== null && bar.style !== undefined) {
        bar.style.left = `${guide.x}px`
      } else {
        bar.setAttribute('style', `left:${guide.x}px`)
      }
      container.appendChild(bar)
    }
    row.appendChild(container)
    if (typeof row.setAttribute === 'function') {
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
      const id = rowKey.slice('workspace:'.length)
      const measured = measureWorkspaceRail(row)
      return {
        kind: 'workspace',
        id,
        current: row.getAttribute(WORKSPACE_CURRENT_ATTR) !== null,
        railAbsX: measured !== null ? measured.absX : null,
        rowLeft: measured !== null ? measured.rowLeft : measureRowLeft(row),
      }
    }
    const id = rowKey.slice('session:'.length)
    return {
      kind: 'session',
      id,
      selected: row.getAttribute('aria-selected') === 'true',
      railAbsX: null,
      rowLeft: measureRowLeft(row),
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
 *     the sidebar DOM re-renders or switches grouping;
 *   - `window` resize events (to keep measured folder-icon X coordinates exact
 *     after sidebar resizing).
 *
 * Disposing removes all injected guide elements and listeners cleanly.
 *
 * @param {{ document?: object, window?: object, storage?: Storage | null }} [options]
 * @returns {{ update: (sources: object | null) => void, clearSources: () => void, refresh: () => void, dispose: () => void }}
 */
export function installWorkspaceGuides (options = {}) {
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
  let disposed = false
  let frame = null

  const requestFrame = win !== null && win !== undefined && typeof win.requestAnimationFrame === 'function'
    ? win.requestAnimationFrame.bind(win)
    : null
  const cancelFrame = win !== null && win !== undefined && typeof win.cancelAnimationFrame === 'function'
    ? win.cancelAnimationFrame.bind(win)
    : null
  const addWinListener = win !== null && win !== undefined && typeof win.addEventListener === 'function'
    ? win.addEventListener.bind(win)
    : null
  const removeWinListener = win !== null && win !== undefined && typeof win.removeEventListener === 'function'
    ? win.removeEventListener.bind(win)
    : null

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

  const schedule = () => {
    if (disposed) return
    if (requestFrame !== null) {
      if (frame !== null) return
      frame = requestFrame(() => {
        frame = null
        apply()
      })
      return
    }
    apply()
  }

  const onResize = () => schedule()
  if (addWinListener !== null) {
    try {
      addWinListener('resize', onResize)
    } catch {
      // Resize sync is optional.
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
      if (frame !== null && cancelFrame !== null) {
        try {
          cancelFrame(frame)
        } catch {
          // Frame already ran.
        }
      }
      if (removeWinListener !== null) {
        try {
          removeWinListener('resize', onResize)
        } catch {
          // Window already unloading.
        }
      }
      try {
        clearAllWorkspaceGuides(doc)
      } catch {
        // Document already torn down.
      }
    },
  }
}
