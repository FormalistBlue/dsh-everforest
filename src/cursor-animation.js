// Smooth cursor movement animation with four-corner elastic trail for all
// editable single-line and multi-line inputs across DSH.
//
// Physics adapted from `vscode-neovide-cursor` (Copyright (c) 2025 LengineerC,
// MIT License, inspired by Neovide):
//
//   - The caret rectangle is modelled as four independent corners, each driven
//     by a critically damped spring on X and Y (`stepDampedSpring`).
//   - On a move, corners are ranked by alignment with the travel direction:
//     leading corners snap quickly (20ms), while trailing corners lag behind by
//     `RANK_TRAIL_FACTORS = [1.0, 0.9, 0.5, 0.3]` over 125ms (or 50ms for short
//     horizontal typing moves), producing a tapered quadrilateral smear.
//   - Scrolling translates in-flight corners with the viewport; focus switches,
//     resizes and layout shifts snap immediately instead of playing a misleading
//     trail across the screen.
//   - `requestAnimationFrame` runs only while corners are in motion (zero idle
//     frame cost). Blinking uses a single timeout only after the caret settles.
//   - Native carets are hidden solely via `[data-everforest-cursor-active="on"]`
//     while the overlay is actively painting, and immediately restored during
//     IME composition, reduced-motion, measurement fallback, blur, or dispose.
//   - While text is selected (mouse drag or keyboard), the custom caret sits at
//     the selection's focus edge and keeps the same spring trail, mirroring the
//     native caret that stays visible at the moving end of a selection.

import { DEFAULT_STATE, resolvePalette } from './palette.js'
import { contrastRatio, mix } from './color.js'
import { buildVariantRoles, cssRule, variantVarBlocks } from './css-utils.js'

// ---------------------------------------------------------------------------
// Spring physics constants
// ---------------------------------------------------------------------------

/** Upper bound on a single frame delta (seconds) so tab switches never blow up. */
export const MAX_FRAME_DURATION_S = 0.033

/** Spring displacement below which the spring zeroes out immediately. */
export const SPRING_RESET_EPSILON = 0.001

/** Spring displacement threshold for reporting an active spring. */
export const SPRING_ACTIVE_EPSILON = 0.01

/** Corner displacement threshold (px) for keeping the animation loop running. */
export const CORNER_ACTIVE_DISTANCE = 0.5

/** Coordinate comparison tolerance (px). */
export const GEOMETRY_EPSILON = 0.01

/** Horizontal move threshold (in cursor widths) below which short timing runs. */
export const SHORT_MOVE_THRESHOLD = 8.0

/** Dot-product threshold identifying leading corners that snap ahead. */
export const LEADING_SNAP_THRESHOLD = 0.5

/** Duration (seconds) for leading corners. */
export const SNAP_ANIMATION_LENGTH_SECONDS = 0.02

/** Trailing duration above which corner spring velocity resets on retarget. */
export const ANIMATION_RESET_THRESHOLD_SECONDS = 0.075

/** Max trail clamp multiplier relative to the larger cursor dimension. */
export const MAX_TRAIL_DISTANCE_FACTOR = 100.0

/** Per-rank trail duration multipliers (0 = most trailing, 3 = most leading). */
export const RANK_TRAIL_FACTORS = Object.freeze([1.0, 0.9, 0.5, 0.3])

/** Base duration (seconds) for jumps / vertical moves. */
export const ANIMATION_LENGTH_SECONDS = 0.125

/** Base duration (seconds) for short horizontal typing / stepping moves. */
export const SHORT_ANIMATION_LENGTH_SECONDS = 0.05

/** Full elastic trail strength (1.0). */
export const TRAIL_SIZE = 1.0

/** Bar cursor width (px). */
export const CARET_WIDTH_PX = 2

/** Pause before the first blink-off after cursor activity (ms). */
export const BLINK_PAUSE_MS = 530

/** Half-period of steady cursor blinking (ms). */
export const BLINK_INTERVAL_MS = 530

// ---------------------------------------------------------------------------
// DOM hooks & CSS contract
// ---------------------------------------------------------------------------

/** Attribute set on the currently focused editable host while we paint its caret. */
export const CURSOR_HOST_ATTR = 'data-everforest-cursor-active'

/** Attribute marking the plugin's fixed overlay `<canvas>`. */
export const CURSOR_CANVAS_ATTR = 'data-everforest-cursor-canvas'

/** Attribute marking the reusable offscreen mirror `<div>` for `<input>`/`<textarea>`. */
export const CURSOR_MIRROR_ATTR = 'data-everforest-cursor-mirror'

/** Opt-out attribute for any host/input that should keep its native caret. */
export const CURSOR_IGNORE_ATTR = 'data-everforest-cursor-ignore'

/** Custom property carrying the active variant's cursor fill color. */
export const CURSOR_COLOR_VAR = '--everforest-cursor-color'

/** Minimum contrast floor for the cursor color against the input surface `bg1`. */
export const CURSOR_MIN_CONTRAST = 3.5

/** Single-line `<input>` types whose caret we safely measure and animate. */
export const TEXT_INPUT_TYPES = new Set(['', 'text', 'search', 'url', 'email', 'tel'])

/** Corner offsets relative to cursor center, in clockwise polygon order. */
const RELATIVE_POSITIONS = Object.freeze([
  Object.freeze({ x: -0.5, y: -0.5 }),
  Object.freeze({ x: 0.5, y: -0.5 }),
  Object.freeze({ x: 0.5, y: 0.5 }),
  Object.freeze({ x: -0.5, y: 0.5 }),
])

/** Typography and box properties mirrored onto the offscreen measurer. */
const MIRROR_STYLE_PROPS = [
  'direction',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'fontVariant',
  'fontStretch',
  'letterSpacing',
  'wordSpacing',
  'lineHeight',
  'textIndent',
  'textTransform',
  'textAlign',
  'tabSize',
  'wordBreak',
  'overflowWrap',
  'wordWrap',
  'hyphens',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'borderTopStyle',
  'borderRightStyle',
  'borderBottomStyle',
  'borderLeftStyle',
]

// ---------------------------------------------------------------------------
// Palette roles & stylesheet
// ---------------------------------------------------------------------------

/**
 * Resolve one variant's cursor color from the Everforest palette.
 *
 * Dark schemes use the interaction accent `statusline1` (`#A7C080`, 4.86-6.01:1
 * on `bg1`). Light schemes walk `statusline1` (`#93B259`) toward deep slate
 * `#2B3339` until the 2px bar clears `CURSOR_MIN_CONTRAST` (3.5:1) on `bg1`,
 * keeping the same forest-green hue while staying crisp on warm paper.
 *
 * @param {'light' | 'dark'} scheme
 * @param {'hard' | 'medium' | 'soft'} strength
 * @returns {{ color: string, trail: string }}
 */
function cursorRoleFor (scheme, strength) {
  const palette = resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme]
  const surface = palette.ramp.bg1
  let color = palette.fg.statusline1
  if (scheme === 'light' && contrastRatio(color, surface) < CURSOR_MIN_CONTRAST) {
    // Walk toward Everforest's deep slate anchor until the 2px bar is legible.
    const anchor = '#2B3339'
    let low = 0
    let high = 1
    for (let step = 0; step < 16; step += 1) {
      const mid = (low + high) / 2
      if (contrastRatio(mix(color, anchor, mid), surface) >= CURSOR_MIN_CONTRAST) high = mid
      else low = mid
    }
    color = mix(color, anchor, high)
  }
  return {
    color,
    trail: color,
  }
}

/**
 * The six cursor roles keyed by `${scheme}-${strength}`.
 * @returns {Record<string, { color: string, trail: string }>}
 */
export function cursorAnimationRoles () {
  return buildVariantRoles(cursorRoleFor)
}

/**
 * Stylesheet for cursor animation: six variant custom-property blocks plus the
 * native-caret suppression rule scoped strictly to the actively tracked host.
 * @returns {string}
 */
export function cursorAnimationStyles () {
  const roles = cursorAnimationRoles()
  const vars = variantVarBlocks(roles, (role) => [
    [CURSOR_COLOR_VAR, role.color],
  ])
  return [
    ...vars,
    cssRule(
      [`[${CURSOR_HOST_ATTR}="on"]`, `[${CURSOR_HOST_ATTR}="on"] *`],
      [['caret-color', 'transparent !important']]
    ),
  ].join('\n\n')
}

// ---------------------------------------------------------------------------
// Pure four-corner spring physics
// ---------------------------------------------------------------------------

function normalizeVec (x, y) {
  const length = Math.hypot(x, y)
  if (!(length > 0) || !Number.isFinite(length)) return { x: 0, y: 0 }
  return { x: x / length, y: y / length }
}

function clamp (value, min, max) {
  if (value < min) return min
  if (value > max) return max
  return value
}

function nearlyEqual (left, right) {
  return Math.abs(left - right) <= GEOMETRY_EPSILON
}

function isFiniteGeometry (geometry) {
  return geometry !== null
    && geometry !== undefined
    && Number.isFinite(geometry.x)
    && Number.isFinite(geometry.y)
    && Number.isFinite(geometry.width)
    && Number.isFinite(geometry.height)
    && geometry.width > 0
    && geometry.height > 0
}

/**
 * Advance one 1D critically damped spring by `elapsedSeconds`.
 *
 * @param {{ position: number, velocity: number }} spring
 * @param {number} elapsedSeconds
 * @param {number} animationLength
 * @returns {boolean} whether the spring remains active.
 */
export function stepDampedSpring (spring, elapsedSeconds, animationLength) {
  if (
    !Number.isFinite(elapsedSeconds)
    || elapsedSeconds < 0
    || !Number.isFinite(animationLength)
    || animationLength <= elapsedSeconds
    || Math.abs(spring.position) < SPRING_RESET_EPSILON
  ) {
    spring.position = 0
    spring.velocity = 0
    return false
  }

  if (elapsedSeconds === 0) {
    return Math.abs(spring.position) >= SPRING_ACTIVE_EPSILON
  }

  const angularFrequency = 4.0 / animationLength
  const initialPosition = spring.position
  const combinedVelocity = initialPosition * angularFrequency + spring.velocity
  const decay = Math.exp(-angularFrequency * elapsedSeconds)
  spring.position = (initialPosition + combinedVelocity * elapsedSeconds) * decay
  spring.velocity = decay * (
    -initialPosition * angularFrequency
    - combinedVelocity * elapsedSeconds * angularFrequency
    + combinedVelocity
  )

  if (
    !Number.isFinite(spring.position)
    || !Number.isFinite(spring.velocity)
    || Math.abs(spring.position) < SPRING_RESET_EPSILON
  ) {
    spring.position = 0
    spring.velocity = 0
    return false
  }

  return Math.abs(spring.position) >= SPRING_ACTIVE_EPSILON
}

function cornerDestination (relativePosition, geometry) {
  const cx = geometry.x + geometry.width / 2
  const cy = geometry.y + geometry.height / 2
  return {
    x: cx + relativePosition.x * geometry.width,
    y: cy + relativePosition.y * geometry.height,
  }
}

function makeCorner (relativePosition) {
  return {
    relativePosition,
    currentPosition: { x: 0, y: 0 },
    targetPosition: { x: 0, y: 0 },
    horizontal: { position: 0, velocity: 0 },
    vertical: { position: 0, velocity: 0 },
    animationLength: 0,
  }
}

function snapCorner (corner, geometry) {
  const destination = cornerDestination(corner.relativePosition, geometry)
  corner.currentPosition = { x: destination.x, y: destination.y }
  corner.targetPosition = { x: destination.x, y: destination.y }
  corner.horizontal.position = 0
  corner.horizontal.velocity = 0
  corner.vertical.position = 0
  corner.vertical.velocity = 0
}

function cornerDirectionAlignment (corner, geometry) {
  const destination = cornerDestination(corner.relativePosition, geometry)
  const travel = normalizeVec(
    destination.x - corner.currentPosition.x,
    destination.y - corner.currentPosition.y
  )
  const cornerDir = normalizeVec(corner.relativePosition.x, corner.relativePosition.y)
  return travel.x * cornerDir.x + travel.y * cornerDir.y
}

function retargetCorner (corner, geometry, rank) {
  const destination = cornerDestination(corner.relativePosition, geometry)
  const horizontalJump = (destination.x - corner.targetPosition.x) / Math.max(geometry.width, 1e-6)
  const verticalJump = (destination.y - corner.targetPosition.y) / Math.max(geometry.height, 1e-6)
  const normalizedJump = normalizeVec(horizontalJump, verticalJump)
  const cornerDir = normalizeVec(corner.relativePosition.x, corner.relativePosition.y)
  const leadingAlignment = normalizedJump.x * cornerDir.x + normalizedJump.y * cornerDir.y
  const isShortJump = Math.abs(horizontalJump) <= SHORT_MOVE_THRESHOLD
    && Math.abs(verticalJump) <= SPRING_RESET_EPSILON

  const baseLength = isShortJump
    ? Math.min(ANIMATION_LENGTH_SECONDS, SHORT_ANIMATION_LENGTH_SECONDS)
    : ANIMATION_LENGTH_SECONDS
  const referenceLength = leadingAlignment > LEADING_SNAP_THRESHOLD
    ? SNAP_ANIMATION_LENGTH_SECONDS
    : baseLength * RANK_TRAIL_FACTORS[Math.min(rank, 3)]

  corner.animationLength = baseLength + (referenceLength - baseLength) * TRAIL_SIZE

  if (corner.animationLength > ANIMATION_RESET_THRESHOLD_SECONDS) {
    corner.horizontal.position = 0
    corner.horizontal.velocity = 0
    corner.vertical.position = 0
    corner.vertical.velocity = 0
  }

  corner.targetPosition = { x: destination.x, y: destination.y }
  corner.horizontal.position = destination.x - corner.currentPosition.x
  corner.vertical.position = destination.y - corner.currentPosition.y
}

function updateCorner (corner, elapsedSeconds, maxTrailDistance) {
  stepDampedSpring(corner.horizontal, elapsedSeconds, corner.animationLength)
  stepDampedSpring(corner.vertical, elapsedSeconds, corner.animationLength)
  corner.horizontal.position = clamp(corner.horizontal.position, -maxTrailDistance, maxTrailDistance)
  corner.vertical.position = clamp(corner.vertical.position, -maxTrailDistance, maxTrailDistance)
  corner.currentPosition = {
    x: corner.targetPosition.x - corner.horizontal.position,
    y: corner.targetPosition.y - corner.vertical.position,
  }
  return Math.abs(corner.horizontal.position) > CORNER_ACTIVE_DISTANCE
    || Math.abs(corner.vertical.position) > CORNER_ACTIVE_DISTANCE
}

/**
 * Create one four-corner critically damped spring state machine.
 *
 * Pure and self-contained so tests can drive exact timestamps and assert the
 * deformed polygon corners directly.
 */
export function createCursorSpring () {
  const corners = RELATIVE_POSITIONS.map(makeCorner)
  let targetGeometry = null
  let lastFrameMs = null
  let active = false

  function reset () {
    targetGeometry = null
    lastFrameMs = null
    active = false
    for (const corner of corners) {
      corner.horizontal.position = 0
      corner.horizontal.velocity = 0
      corner.vertical.position = 0
      corner.vertical.velocity = 0
    }
  }

  function snap (geometry, nowMs) {
    if (!isFiniteGeometry(geometry)) {
      reset()
      return
    }
    const copy = { x: geometry.x, y: geometry.y, width: geometry.width, height: geometry.height }
    for (const corner of corners) snapCorner(corner, copy)
    targetGeometry = copy
    lastFrameMs = Number.isFinite(nowMs) ? nowMs : null
    active = false
  }

  function translate (dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return
    if (dx === 0 && dy === 0) return
    for (const corner of corners) {
      corner.currentPosition.x += dx
      corner.currentPosition.y += dy
      corner.targetPosition.x += dx
      corner.targetPosition.y += dy
    }
    if (targetGeometry !== null) {
      targetGeometry.x += dx
      targetGeometry.y += dy
    }
  }

  function elapsedSinceLastFrame (nowMs) {
    if (lastFrameMs === null || !Number.isFinite(nowMs) || nowMs <= lastFrameMs) return 0
    return Math.min((nowMs - lastFrameMs) / 1000, MAX_FRAME_DURATION_S)
  }

  function retarget (geometry) {
    const scored = corners.map((corner, index) => ({
      index,
      alignment: cornerDirectionAlignment(corner, geometry),
    }))
    scored.sort((left, right) => left.alignment - right.alignment)
    const ranks = [0, 0, 0, 0]
    for (let rank = 0; rank < scored.length; rank += 1) {
      ranks[scored[rank].index] = rank
    }
    for (let index = 0; index < corners.length; index += 1) {
      retargetCorner(corners[index], geometry, ranks[index])
    }
    active = corners.some((corner) => (
      corner.horizontal.position !== 0 || corner.vertical.position !== 0
    ))
  }

  function advance (elapsedSeconds) {
    const maxTrailDistance = targetGeometry !== null
      ? Math.max(targetGeometry.width, targetGeometry.height) * MAX_TRAIL_DISTANCE_FACTOR
      : 0
    let stillActive = false
    for (const corner of corners) {
      if (updateCorner(corner, elapsedSeconds, maxTrailDistance)) stillActive = true
    }
    active = stillActive
    if (!active && targetGeometry !== null) {
      for (const corner of corners) snapCorner(corner, targetGeometry)
    }
  }

  function snapshotCorners () {
    return corners.map((corner) => ({ x: corner.currentPosition.x, y: corner.currentPosition.y }))
  }

  /**
   * Update the spring toward `geometry` at `nowMs`.
   *
   * - `snapImmediately`: force snap (focus change, layout width change, etc.).
   * - `logicalChanged`: whether the caret's logical offset moved; if false and
   *   geometry changed unexpectedly, snap to avoid spurious layout-shift trails.
   * - `translateDelta`: `{ x, y }` viewport/scroll shift to apply before
   *   comparing geometry so scrolling never fabricates a trail.
   *
   * Returns the 4 polygon corners when animating, or `null` when settled at
   * `targetGeometry`.
   */
  function update (geometry, nowMs, options = {}) {
    if (!isFiniteGeometry(geometry)) {
      reset()
      return null
    }
    const copy = { x: geometry.x, y: geometry.y, width: geometry.width, height: geometry.height }
    if (targetGeometry === null || options.snapImmediately === true) {
      snap(copy, nowMs)
      return null
    }

    if (options.translateDelta) {
      translate(options.translateDelta.x, options.translateDelta.y)
    }

    const previous = targetGeometry
    const originChanged = !nearlyEqual(previous.x, copy.x) || !nearlyEqual(previous.y, copy.y)
    const sizeChanged = !nearlyEqual(previous.width, copy.width) || !nearlyEqual(previous.height, copy.height)
    const geometryChanged = originChanged || sizeChanged
    const logicalChanged = options.logicalChanged !== false

    if (!logicalChanged && geometryChanged) {
      snap(copy, nowMs)
      return null
    }

    targetGeometry = copy

    if (logicalChanged && geometryChanged) {
      const elapsed = active ? elapsedSinceLastFrame(nowMs) : 0
      retarget(copy)
      advance(elapsed)
      lastFrameMs = Number.isFinite(nowMs) ? nowMs : lastFrameMs
    } else if (active) {
      const elapsed = elapsedSinceLastFrame(nowMs)
      advance(elapsed)
      lastFrameMs = Number.isFinite(nowMs) ? nowMs : lastFrameMs
    }

    return active ? snapshotCorners() : null
  }

  return {
    update,
    snap,
    translate,
    reset,
    isActive: () => active,
    getTarget: () => (targetGeometry ? { ...targetGeometry } : null),
    getCorners: snapshotCorners,
  }
}

// ---------------------------------------------------------------------------
// Editable target classification
// ---------------------------------------------------------------------------

function elementHasAttr (element, name) {
  return element !== null
    && element !== undefined
    && typeof element.hasAttribute === 'function'
    && element.hasAttribute(name)
}

function elementClosest (element, selector) {
  if (element === null || element === undefined || typeof element.closest !== 'function') return null
  try {
    return element.closest(selector)
  } catch {
    return null
  }
}

function isContentEditableNode (element) {
  if (element === null || element === undefined) return false
  if (element.isContentEditable === true) return true
  if (typeof element.getAttribute === 'function') {
    const raw = element.getAttribute('contenteditable')
    if (raw === '' || raw === 'true' || raw === 'plaintext-only') return true
  }
  return false
}

/**
 * Resolve the editable host to track for a focused DOM element, or `null` if
 * the element should keep its native cursor (passwords, checkboxes, disabled /
 * readonly fields, CodeMirror / Monaco editors, opted-out elements).
 *
 * For nested nodes inside a `contenteditable` tree, walks up to the outermost
 * contenteditable root so one host owns the entire editor.
 *
 * @param {unknown} candidate
 * @returns {Element | null}
 */
export function resolveEditableTarget (candidate) {
  if (candidate === null || candidate === undefined || typeof candidate !== 'object') return null
  const tag = typeof candidate.tagName === 'string' ? candidate.tagName.toUpperCase() : ''
  if (tag === '') return null

  if (candidate.disabled === true || candidate.readOnly === true) return null
  if (typeof candidate.getAttribute === 'function' && candidate.getAttribute('aria-disabled') === 'true') {
    return null
  }
  if (elementHasAttr(candidate, CURSOR_IGNORE_ATTR) || elementClosest(candidate, `[${CURSOR_IGNORE_ATTR}]`)) {
    return null
  }
  if (elementClosest(candidate, '.cm-editor, .cm-content, .monaco-editor')) {
    return null
  }

  if (tag === 'TEXTAREA') return candidate

  if (tag === 'INPUT') {
    const rawType = typeof candidate.type === 'string'
      ? candidate.type
      : (typeof candidate.getAttribute === 'function' ? candidate.getAttribute('type') ?? '' : '')
    const normalizedType = rawType.trim().toLowerCase()
    return TEXT_INPUT_TYPES.has(normalizedType) ? candidate : null
  }

  if (isContentEditableNode(candidate)) {
    let host = candidate
    while (host.parentElement && isContentEditableNode(host.parentElement)) {
      host = host.parentElement
    }
    if (elementHasAttr(host, CURSOR_IGNORE_ATTR) || elementClosest(host, '.cm-editor, .monaco-editor')) {
      return null
    }
    return host
  }

  return null
}

/** Classify a resolved editable host as `'input'`, `'textarea'`, or `'contenteditable'`. */
export function editableKind (element) {
  if (!element || typeof element.tagName !== 'string') return 'contenteditable'
  const tag = element.tagName.toUpperCase()
  if (tag === 'INPUT') return 'input'
  if (tag === 'TEXTAREA') return 'textarea'
  return 'contenteditable'
}

/**
 * Resolve the character index where the custom caret belongs inside an
 * `<input>` / `<textarea>`. A non-collapsed selection keeps the caret on its
 * focus edge (the end the pointer drags), matching native browser behavior,
 * so drag-selecting text still paints and animates the cursor. `direction`
 * comes from `element.selectionDirection`: `'backward'` means the focus edge
 * is the start of the selection, while `'forward'`/`'none'` use the end.
 */
export function resolveCaretIndex (start, end, direction) {
  if (typeof start !== 'number' || typeof end !== 'number') return null
  if (start === end) return start
  return direction === 'backward' ? start : end
}

// ---------------------------------------------------------------------------
// Caret measurement & clipping
// ---------------------------------------------------------------------------

function parsePx (value, fallback = 0) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback
  if (typeof value !== 'string') return fallback
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function resolveLineHeight (computed) {
  const fontSize = parsePx(computed?.fontSize, 14)
  const rawLineHeight = computed?.lineHeight
  if (typeof rawLineHeight === 'string' && rawLineHeight !== '' && rawLineHeight !== 'normal') {
    const parsed = Number.parseFloat(rawLineHeight)
    if (Number.isFinite(parsed) && parsed > 0) return parsed
  }
  return Math.round(fontSize * 1.25 * 100) / 100
}

function isRectUsable (rect) {
  return rect !== null
    && rect !== undefined
    && Number.isFinite(rect.left)
    && Number.isFinite(rect.top)
    && Number.isFinite(rect.height)
    && rect.height > 0
}

/**
 * Intersect two `{ left, top, right, bottom }` boxes; returns `null` if empty.
 */
export function intersectRects (a, b) {
  if (!a || !b) return null
  const left = Math.max(a.left, b.left)
  const top = Math.max(a.top, b.top)
  const right = Math.min(a.right, b.right)
  const bottom = Math.min(a.bottom, b.bottom)
  if (!(right > left) || !(bottom > top)) return null
  return { left, top, right, bottom, width: right - left, height: bottom - top }
}

/**
 * Compute the visible clip rectangle for an editable element by intersecting
 * its inner padding box (excluding borders & scrollbars) with every clipping
 * ancestor and the viewport.
 */
function computeClipRect (element, win) {
  if (typeof element.getBoundingClientRect !== 'function') return null
  const rect = element.getBoundingClientRect()
  if (!rect || !Number.isFinite(rect.left) || !Number.isFinite(rect.top)) return null
  const computed = win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle(element) : null
  const borderLeft = parsePx(computed?.borderLeftWidth, 0)
  const borderTop = parsePx(computed?.borderTopWidth, 0)
  const borderRight = parsePx(computed?.borderRightWidth, 0)
  const borderBottom = parsePx(computed?.borderBottomWidth, 0)

  const innerWidth = typeof element.clientWidth === 'number' && element.clientWidth > 0
    ? element.clientWidth
    : Math.max(0, rect.width - borderLeft - borderRight)
  const innerHeight = typeof element.clientHeight === 'number' && element.clientHeight > 0
    ? element.clientHeight
    : Math.max(0, rect.height - borderTop - borderBottom)

  // Allow 2px on the right edge so a 2px bar at the end of a full single-line
  // input stays visible inside the border box without bleeding outside.
  let clip = {
    left: rect.left + borderLeft,
    top: rect.top + borderTop,
    right: Math.min(rect.right - borderRight, rect.left + borderLeft + innerWidth + CARET_WIDTH_PX),
    bottom: Math.min(rect.bottom - borderBottom, rect.top + borderTop + innerHeight),
  }
  if (clip.right <= clip.left || clip.bottom <= clip.top) return null

  const vw = win && Number.isFinite(win.innerWidth) && win.innerWidth > 0 ? win.innerWidth : clip.right
  const vh = win && Number.isFinite(win.innerHeight) && win.innerHeight > 0 ? win.innerHeight : clip.bottom
  clip = intersectRects(clip, { left: 0, top: 0, right: vw, bottom: vh })
  if (clip === null) return null

  let ancestor = element.parentElement
  while (ancestor && ancestor.tagName && ancestor.tagName !== 'HTML' && ancestor.tagName !== 'BODY') {
    if (win && typeof win.getComputedStyle === 'function' && typeof ancestor.getBoundingClientRect === 'function') {
      const style = win.getComputedStyle(ancestor)
      const ox = style?.overflowX || style?.overflow || 'visible'
      const oy = style?.overflowY || style?.overflow || 'visible'
      const clipsX = ox === 'hidden' || ox === 'clip' || ox === 'scroll' || ox === 'auto'
      const clipsY = oy === 'hidden' || oy === 'clip' || oy === 'scroll' || oy === 'auto'
      if (clipsX || clipsY) {
        const aRect = ancestor.getBoundingClientRect()
        const box = {
          left: clipsX ? aRect.left : clip.left,
          right: clipsX ? aRect.right : clip.right,
          top: clipsY ? aRect.top : clip.top,
          bottom: clipsY ? aRect.bottom : clip.bottom,
        }
        clip = intersectRects(clip, box)
        if (clip === null) return null
      }
    }
    ancestor = ancestor.parentElement
  }

  return clip
}

/**
 * Resolve the caret fill color for `element`: prefers our theme custom property
 * `--everforest-cursor-color`, falling back to the element's text color.
 */
function resolveCaretColor (element, win) {
  if (!win || typeof win.getComputedStyle !== 'function') return '#A7C080'
  try {
    const computed = win.getComputedStyle(element)
    const token = typeof computed?.getPropertyValue === 'function'
      ? computed.getPropertyValue(CURSOR_COLOR_VAR).trim()
      : ''
    if (token !== '') return token
    const fallback = typeof computed?.color === 'string' ? computed.color.trim() : ''
    if (fallback !== '' && fallback !== 'transparent' && fallback !== 'rgba(0, 0, 0, 0)') {
      return fallback
    }
  } catch {
    // Fall back to Everforest dark accent below.
  }
  return '#A7C080'
}

function prefersReducedMotion (win) {
  try {
    return win !== null
      && win !== undefined
      && typeof win.matchMedia === 'function'
      && win.matchMedia('(prefers-reduced-motion: reduce)').matches === true
  } catch {
    return false
  }
}

/**
 * Create a reusable offscreen mirror measurer for `<input>` and `<textarea>`.
 */
function createMirrorMeasurer (doc, win) {
  let mirror = null
  let beforeNode = null
  let marker = null
  let afterNode = null

  function ensureNodes () {
    if (mirror !== null) return true
    if (!doc || typeof doc.createElement !== 'function' || !doc.body || typeof doc.body.appendChild !== 'function') {
      return false
    }
    mirror = doc.createElement('div')
    mirror.setAttribute(CURSOR_MIRROR_ATTR, 'on')
    mirror.setAttribute('aria-hidden', 'true')
    const s = mirror.style
    s.position = 'fixed'
    s.top = '-9999px'
    s.left = '-9999px'
    s.visibility = 'hidden'
    s.pointerEvents = 'none'
    s.contain = 'layout style'
    s.boxSizing = 'border-box'
    s.margin = '0'
    s.overflow = 'hidden'

    beforeNode = typeof doc.createTextNode === 'function' ? doc.createTextNode('') : null
    marker = doc.createElement('span')
    marker.textContent = '\u200b'
    afterNode = typeof doc.createTextNode === 'function' ? doc.createTextNode('') : null

    if (beforeNode) mirror.appendChild(beforeNode)
    mirror.appendChild(marker)
    if (afterNode) mirror.appendChild(afterNode)
    doc.body.appendChild(mirror)
    return true
  }

  function measure (element, kind) {
    let start
    let end
    let direction = 'none'
    try {
      start = element.selectionStart
      end = element.selectionEnd
      if (typeof element.selectionDirection === 'string') direction = element.selectionDirection
    } catch {
      return null
    }
    if (typeof start !== 'number' || typeof end !== 'number') return null
    const caretIndex = resolveCaretIndex(start, end, direction)
    if (caretIndex === null) return null
    if (!ensureNodes()) return null
    if (typeof element.getBoundingClientRect !== 'function') return null

    const rect = element.getBoundingClientRect()
    if (!rect || !Number.isFinite(rect.left) || !Number.isFinite(rect.top)) return null
    const computed = win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle(element) : null
    const s = mirror.style
    if (computed) {
      for (const prop of MIRROR_STYLE_PROPS) {
        if (computed[prop] !== undefined) s[prop] = computed[prop]
      }
    }

    const borderLeft = parsePx(computed?.borderLeftWidth, 0)
    const borderRight = parsePx(computed?.borderRightWidth, 0)
    const borderTop = parsePx(computed?.borderTopWidth, 0)
    const borderBottom = parsePx(computed?.borderBottomWidth, 0)
    const paddingTop = parsePx(computed?.paddingTop, 0)
    const paddingBottom = parsePx(computed?.paddingBottom, 0)

    // Use `clientWidth + borders` so textarea wrapping matches the real inner
    // line width even when a vertical scrollbar is present.
    const effectiveWidth = typeof element.clientWidth === 'number' && element.clientWidth > 0
      ? element.clientWidth + borderLeft + borderRight
      : rect.width

    s.boxSizing = 'border-box'
    s.width = effectiveWidth + 'px'
    if (kind === 'input') {
      s.whiteSpace = 'pre'
      s.overflow = 'visible'
      s.height = 'auto'
    } else {
      s.whiteSpace = computed?.whiteSpace && computed.whiteSpace !== 'normal' ? computed.whiteSpace : 'pre-wrap'
      s.overflow = 'hidden'
      s.height = 'auto'
    }

    const value = typeof element.value === 'string' ? element.value : ''
    if (beforeNode) beforeNode.nodeValue = value.slice(0, caretIndex)
    if (afterNode) afterNode.nodeValue = kind === 'textarea' ? value.slice(caretIndex) : ''

    const mirrorRect = mirror.getBoundingClientRect()
    const markerRect = marker.getBoundingClientRect()
    if (!mirrorRect || !markerRect || !Number.isFinite(markerRect.left) || !Number.isFinite(markerRect.top)) {
      return null
    }

    const scaleX = typeof element.offsetWidth === 'number' && element.offsetWidth > 0
      ? rect.width / element.offsetWidth
      : 1
    const scaleY = typeof element.offsetHeight === 'number' && element.offsetHeight > 0
      ? rect.height / element.offsetHeight
      : 1

    const scrollLeft = Number.isFinite(element.scrollLeft) ? element.scrollLeft : 0
    const scrollTop = Number.isFinite(element.scrollTop) ? element.scrollTop : 0
    const rawHeight = markerRect.height > 0 ? markerRect.height : resolveLineHeight(computed)
    const caretX = rect.left + (markerRect.left - mirrorRect.left - scrollLeft) * scaleX

    let caretY
    let caretHeight
    if (kind === 'input') {
      const contentHeight = Math.max(0, rect.height - (borderTop + borderBottom + paddingTop + paddingBottom) * scaleY)
      caretHeight = contentHeight > 0 ? Math.min(rawHeight * scaleY, contentHeight) : rawHeight * scaleY
      caretY = rect.top + (borderTop + paddingTop) * scaleY + Math.max(0, (contentHeight - caretHeight) / 2)
    } else {
      caretHeight = rawHeight * scaleY
      caretY = rect.top + (markerRect.top - mirrorRect.top - scrollTop) * scaleY
    }

    if (!Number.isFinite(caretX) || !Number.isFinite(caretY) || !(caretHeight > 0)) return null

    return {
      kind: 'caret',
      geometry: {
        x: caretX,
        y: caretY,
        width: CARET_WIDTH_PX,
        height: caretHeight,
      },
      logicalKey: {
        type: 'text',
        start: caretIndex,
        length: value.length,
      },
      layout: {
        rectLeft: rect.left,
        rectTop: rect.top,
        rectWidth: rect.width,
        scrollLeft,
        scrollTop,
      },
    }
  }

  function dispose () {
    if (mirror !== null) {
      if (typeof mirror.remove === 'function') mirror.remove()
      else if (mirror.parentNode && typeof mirror.parentNode.removeChild === 'function') {
        mirror.parentNode.removeChild(mirror)
      }
      mirror = null
      beforeNode = null
      marker = null
      afterNode = null
    }
  }

  return { measure, dispose }
}

/**
 * Whether the selection focus (the moving caret end) sits at the end of the
 * selected range rather than its start. Uses DOM tree order so multi-node
 * contenteditable selections resolve correctly.
 */
function selectionFocusAtEnd (selection) {
  const focusNode = selection.focusNode
  const anchorNode = selection.anchorNode
  if (!focusNode || !anchorNode) return true
  if (focusNode === anchorNode) {
    const focusOffset = Number.isInteger(selection.focusOffset) ? selection.focusOffset : 0
    const anchorOffset = Number.isInteger(selection.anchorOffset) ? selection.anchorOffset : 0
    return focusOffset >= anchorOffset
  }
  if (typeof anchorNode.compareDocumentPosition === 'function') {
    const position = anchorNode.compareDocumentPosition(focusNode)
    if (position & 4) return true
    if (position & 2) return false
  }
  return true
}

/**
 * Build a collapsed DOM Range at `(caretNode, caretOffset)` without mutating
 * the editor tree. Falls back to cloning the selection range only when the
 * selection is already collapsed.
 */
function createCollapsedCaretRange (host, win, selection, caretNode, caretOffset) {
  const doc = host.ownerDocument || win.document
  if (doc && typeof doc.createRange === 'function') {
    try {
      const range = doc.createRange()
      range.setStart(caretNode, caretOffset)
      range.collapse(true)
      return range
    } catch {
      // Fall through to the selection range clone below.
    }
  }
  let baseRange = null
  try {
    baseRange = selection.getRangeAt(0)
  } catch {
    return null
  }
  if (!baseRange || selection.isCollapsed !== true) return null
  return typeof baseRange.cloneRange === 'function' ? baseRange.cloneRange() : baseRange
}

/**
 * Measure caret geometry inside a `contenteditable` host without mutating its
 * DOM tree (safe for React / ProseMirror / Lexical / Slate / TipTap).
 */
function measureContentEditable (host, win) {
  if (!win || typeof win.getSelection !== 'function') return null
  const selection = win.getSelection()
  if (!selection || !(selection.rangeCount > 0)) return null
  const caretNode = selection.focusNode || selection.anchorNode
  if (!caretNode) return null
  if (caretNode !== host && (typeof host.contains !== 'function' || !host.contains(caretNode))) {
    return null
  }
  const caretOffset = Number.isInteger(selection.focusOffset)
    ? selection.focusOffset
    : (Number.isInteger(selection.anchorOffset) ? selection.anchorOffset : 0)

  let caretRect = null
  if (selection.isCollapsed !== true) {
    // Non-collapsed selection: the caret lives at the focus edge, which is the
    // first or last client rect of the selected range depending on drag
    // direction. Measuring the selected range directly matches the native
    // caret visible at the moving end while dragging.
    let selectionRange = null
    try {
      selectionRange = selection.getRangeAt(0)
    } catch {
      selectionRange = null
    }
    if (selectionRange) {
      const focusAtEnd = selectionFocusAtEnd(selection)
      const rects = typeof selectionRange.getClientRects === 'function'
        ? selectionRange.getClientRects()
        : null
      let edge = null
      if (rects && rects.length > 0) {
        if (focusAtEnd) {
          for (let index = rects.length - 1; index >= 0; index -= 1) {
            if (isRectUsable(rects[index])) { edge = rects[index]; break }
          }
        } else {
          for (let index = 0; index < rects.length; index += 1) {
            if (isRectUsable(rects[index])) { edge = rects[index]; break }
          }
        }
      }
      if (!edge && typeof selectionRange.getBoundingClientRect === 'function') {
        const box = selectionRange.getBoundingClientRect()
        if (isRectUsable(box)) edge = box
      }
      if (edge) {
        caretRect = {
          left: focusAtEnd ? edge.right : edge.left,
          top: edge.top,
          height: edge.height,
        }
      }
    }
  }

  if (!caretRect) {
    // Collapsed caret (or an unmeasurable selected range): measure a collapsed
    // range at the focus point without mutating the editor DOM.
    const range = createCollapsedCaretRange(host, win, selection, caretNode, caretOffset)
    if (!range) return null

    if (typeof range.getClientRects === 'function') {
      const rects = range.getClientRects()
      if (rects && rects.length > 0) {
        const candidate = rects[rects.length - 1]
        if (isRectUsable(candidate)) caretRect = candidate
      }
    }
    if (!caretRect && typeof range.getBoundingClientRect === 'function') {
      const candidate = range.getBoundingClientRect()
      if (isRectUsable(candidate)) caretRect = candidate
    }

  // Empty block / trailing `<br>` fallback without mutating the editor DOM.
  if (!caretRect) {
    const container = range.startContainer
    const offset = range.startOffset
    if (container && container.nodeType === 1) {
      const child = container.childNodes && container.childNodes[offset]
      if (child && typeof child.getBoundingClientRect === 'function') {
        const childRect = child.getBoundingClientRect()
        if (isRectUsable(childRect)) caretRect = { left: childRect.left, top: childRect.top, height: childRect.height }
      }
      if (!caretRect && offset > 0) {
        const prev = container.childNodes && container.childNodes[offset - 1]
        const prevTag = prev && typeof prev.tagName === 'string' ? prev.tagName.toUpperCase() : ''
        if (prev && prevTag !== 'BR' && typeof prev.getBoundingClientRect === 'function') {
          const prevRect = prev.getBoundingClientRect()
          if (isRectUsable(prevRect)) caretRect = { left: prevRect.right, top: prevRect.top, height: prevRect.height }
        }
      }
      if (!caretRect && typeof container.getBoundingClientRect === 'function') {
        const box = container.getBoundingClientRect()
        const computed = typeof win.getComputedStyle === 'function' ? win.getComputedStyle(container) : null
        const left = box.left + parsePx(computed?.borderLeftWidth, 0) + parsePx(computed?.paddingLeft, 0)
        const top = box.top + parsePx(computed?.borderTopWidth, 0) + parsePx(computed?.paddingTop, 0)
        const height = resolveLineHeight(computed)
        if (Number.isFinite(left) && Number.isFinite(top) && height > 0) {
          caretRect = { left, top, height }
        }
      }
    } else if (container && container.parentElement && typeof container.parentElement.getBoundingClientRect === 'function') {
      const box = container.parentElement.getBoundingClientRect()
      const computed = typeof win.getComputedStyle === 'function' ? win.getComputedStyle(container.parentElement) : null
      const left = box.left + parsePx(computed?.borderLeftWidth, 0) + parsePx(computed?.paddingLeft, 0)
      const top = box.top + parsePx(computed?.borderTopWidth, 0) + parsePx(computed?.paddingTop, 0)
      const height = resolveLineHeight(computed)
      if (Number.isFinite(left) && Number.isFinite(top) && height > 0) {
        caretRect = { left, top, height }
      }
    }
  }
  }

  if (!caretRect || typeof host.getBoundingClientRect !== 'function') return null
  const hostRect = host.getBoundingClientRect()
  if (!hostRect || !Number.isFinite(hostRect.left) || !Number.isFinite(hostRect.top)) return null

  const caretTextLen = typeof caretNode.nodeValue === 'string'
    ? caretNode.nodeValue.length
    : (caretNode.childNodes ? caretNode.childNodes.length : 0)

  return {
    kind: 'caret',
    geometry: {
      x: caretRect.left,
      y: caretRect.top,
      width: CARET_WIDTH_PX,
      height: caretRect.height,
    },
    logicalKey: {
      type: 'dom',
      node: caretNode,
      offset: caretOffset,
      length: caretTextLen,
    },
    layout: {
      rectLeft: hostRect.left,
      rectTop: hostRect.top,
      rectWidth: hostRect.width,
      scrollLeft: Number.isFinite(host.scrollLeft) ? host.scrollLeft : 0,
      scrollTop: Number.isFinite(host.scrollTop) ? host.scrollTop : 0,
    },
  }
}

function logicalKeysEqual (left, right) {
  if (left === right) return true
  if (!left || !right || left.type !== right.type) return false
  if (left.type === 'text') {
    return left.start === right.start && left.length === right.length
  }
  return left.node === right.node && left.offset === right.offset && left.length === right.length
}

// ---------------------------------------------------------------------------
// Document-level cursor animation controller
// ---------------------------------------------------------------------------

/**
 * Install smooth elastic-trail cursor animation across all eligible editable
 * inputs in `document`.
 *
 * Reversible: calling the returned disposer removes every listener, observer,
 * timer, animation frame, overlay `<canvas>`, offscreen mirror, and active
 * host attribute, immediately restoring every input's native caret.
 *
 * @param {{
 *   document?: Document,
 *   window?: Window,
 *   measureCaret?: (element: Element, kind: string) => object | null,
 *   computeClip?: (element: Element) => object | null,
 * }} [options]
 * @returns {() => void}
 */
export function installCursorAnimation (options = {}) {
  const doc = options.document
  if (!doc || typeof doc.addEventListener !== 'function') return () => {}
  const win = options.window || (typeof window === 'undefined' ? undefined : window)
  if (!win) return () => {}

  const customMeasure = typeof options.measureCaret === 'function' ? options.measureCaret : null
  const customClip = typeof options.computeClip === 'function' ? options.computeClip : null

  const spring = createCursorSpring()
  const mirrorMeasurer = createMirrorMeasurer(doc, win)

  const now = () => (
    win.performance && typeof win.performance.now === 'function'
      ? win.performance.now()
      : Date.now()
  )
  const requestFrame = typeof win.requestAnimationFrame === 'function'
    ? (callback) => win.requestAnimationFrame(callback)
    : null
  const cancelFrame = typeof win.cancelAnimationFrame === 'function'
    ? (handle) => win.cancelAnimationFrame(handle)
    : null
  const setTimer = typeof win.setTimeout === 'function'
    ? (callback, ms) => win.setTimeout(callback, ms)
    : setTimeout
  const clearTimer = typeof win.clearTimeout === 'function'
    ? (handle) => win.clearTimeout(handle)
    : clearTimeout

  let disposed = false
  let activeElement = null
  let activeKind = null
  let composing = false
  let reducedMotion = prefersReducedMotion(win)
  let lastLogicalKey = null
  let lastLayout = null
  let lastClip = null
  let lastCaretColor = '#A7C080'
  let blinkVisible = true
  let blinkTimer = null
  let frameHandle = null
  let syncQueued = false
  let resizeObserver = null
  let pointerDown = false

  // Overlay canvas (created lazily on first paint so DOM-less / idle pages pay 0).
  let canvas = null
  let canvasCtx = null
  let canvasWidth = 0
  let canvasHeight = 0
  let canvasDpr = 1

  function ensureCanvas () {
    if (canvas !== null) return canvasCtx !== null
    if (typeof doc.createElement !== 'function' || !doc.body || typeof doc.body.appendChild !== 'function') {
      return false
    }
    canvas = doc.createElement('canvas')
    canvas.setAttribute(CURSOR_CANVAS_ATTR, 'on')
    canvas.setAttribute('aria-hidden', 'true')
    const s = canvas.style
    s.position = 'fixed'
    s.inset = '0'
    s.width = '100%'
    s.height = '100%'
    s.pointerEvents = 'none'
    s.zIndex = '2147483646'
    doc.body.appendChild(canvas)
    canvasCtx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null
    syncCanvasSize()
    return canvasCtx !== null
  }

  function syncCanvasSize () {
    if (!canvas || !canvasCtx) return
    const vw = Number.isFinite(win.innerWidth) && win.innerWidth > 0 ? win.innerWidth : 0
    const vh = Number.isFinite(win.innerHeight) && win.innerHeight > 0 ? win.innerHeight : 0
    const dpr = Number.isFinite(win.devicePixelRatio) && win.devicePixelRatio > 0 ? win.devicePixelRatio : 1
    if (vw === canvasWidth && vh === canvasHeight && dpr === canvasDpr) return
    canvasWidth = vw
    canvasHeight = vh
    canvasDpr = dpr
    canvas.width = Math.max(1, Math.round(vw * dpr))
    canvas.height = Math.max(1, Math.round(vh * dpr))
  }

  function clearCanvas () {
    if (!canvas || !canvasCtx) return
    if (typeof canvasCtx.setTransform === 'function') canvasCtx.setTransform(1, 0, 0, 1, 0, 0)
    if (typeof canvasCtx.clearRect === 'function') canvasCtx.clearRect(0, 0, canvas.width, canvas.height)
  }

  function stopFrame () {
    if (frameHandle !== null && cancelFrame !== null) {
      cancelFrame(frameHandle)
    }
    frameHandle = null
  }

  function stopBlink () {
    if (blinkTimer !== null) {
      clearTimer(blinkTimer)
      blinkTimer = null
    }
  }

  function scheduleBlink (delayMs) {
    stopBlink()
    if (disposed || !activeElement || composing || reducedMotion || spring.isActive()) return
    blinkTimer = setTimer(() => {
      blinkTimer = null
      if (disposed || !activeElement || composing || reducedMotion || spring.isActive()) return
      blinkVisible = !blinkVisible
      if (blinkVisible) lastCaretColor = resolveCaretColor(activeElement, win)
      paint(null)
      scheduleBlink(BLINK_INTERVAL_MS)
    }, delayMs)
  }

  function resetBlinkSolid () {
    blinkVisible = true
    stopBlink()
    if (!spring.isActive()) scheduleBlink(BLINK_PAUSE_MS)
  }

  function setHostSuppressed (element, suppressed) {
    if (!element) return
    if (suppressed) {
      if (typeof element.setAttribute === 'function') element.setAttribute(CURSOR_HOST_ATTR, 'on')
    } else if (typeof element.removeAttribute === 'function') {
      element.removeAttribute(CURSOR_HOST_ATTR)
    }
  }

  function paint (animatedCorners) {
    if (!ensureCanvas()) return
    syncCanvasSize()
    clearCanvas()

    if (!activeElement || composing || reducedMotion) return
    const target = spring.getTarget()
    if (!target) return
    if (!animatedCorners && !blinkVisible) return

    const clip = lastClip
    if (!clip || !(clip.width > 0) || !(clip.height > 0)) return

    if (typeof canvasCtx.save === 'function') canvasCtx.save()
    if (typeof canvasCtx.setTransform === 'function') {
      canvasCtx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0)
    }
    if (typeof canvasCtx.beginPath === 'function' && typeof canvasCtx.rect === 'function' && typeof canvasCtx.clip === 'function') {
      canvasCtx.beginPath()
      canvasCtx.rect(clip.left, clip.top, clip.width, clip.height)
      canvasCtx.clip()
    }

    canvasCtx.fillStyle = lastCaretColor

    if (animatedCorners && animatedCorners.length === 4) {
      canvasCtx.beginPath()
      canvasCtx.moveTo(animatedCorners[0].x, animatedCorners[0].y)
      canvasCtx.lineTo(animatedCorners[1].x, animatedCorners[1].y)
      canvasCtx.lineTo(animatedCorners[2].x, animatedCorners[2].y)
      canvasCtx.lineTo(animatedCorners[3].x, animatedCorners[3].y)
      canvasCtx.closePath()
      canvasCtx.fill()
    } else {
      const snappedX = Math.round(target.x * canvasDpr) / canvasDpr
      const snappedY = Math.round(target.y * canvasDpr) / canvasDpr
      const snappedW = Math.max(1, Math.round(target.width * canvasDpr)) / canvasDpr
      const snappedH = Math.max(1, Math.round(target.height * canvasDpr)) / canvasDpr
      canvasCtx.fillRect(snappedX, snappedY, snappedW, snappedH)
    }

    if (typeof canvasCtx.restore === 'function') canvasCtx.restore()
  }

  function stepAnimationFrame () {
    frameHandle = null
    if (disposed || !activeElement || composing || reducedMotion) {
      clearCanvas()
      return
    }
    const target = spring.getTarget()
    if (!target) {
      clearCanvas()
      return
    }
    const corners = spring.update(target, now(), { logicalChanged: false })
    paint(corners)
    if (spring.isActive() && requestFrame !== null) {
      frameHandle = requestFrame(stepAnimationFrame)
    } else {
      scheduleBlink(BLINK_PAUSE_MS)
    }
  }

  function ensureFrameLoop () {
    if (frameHandle !== null || requestFrame === null) return
    frameHandle = requestFrame(stepAnimationFrame)
  }

  function measureActive () {
    if (!activeElement) return null
    if (customMeasure) return customMeasure(activeElement, activeKind)
    if (activeKind === 'contenteditable') return measureContentEditable(activeElement, win)
    return mirrorMeasurer.measure(activeElement, activeKind)
  }

  function clipForActive () {
    if (!activeElement) return null
    if (customClip) return customClip(activeElement)
    return computeClipRect(activeElement, win)
  }

  function detach () {
    stopFrame()
    stopBlink()
    if (resizeObserver && typeof resizeObserver.disconnect === 'function') {
      resizeObserver.disconnect()
    }
    if (activeElement) {
      setHostSuppressed(activeElement, false)
    }
    activeElement = null
    activeKind = null
    composing = false
    lastLogicalKey = null
    lastLayout = null
    lastClip = null
    spring.reset()
    clearCanvas()
  }

  function attach (element) {
    if (element === activeElement) return
    detach()
    if (disposed || !element) return
    activeElement = element
    activeKind = editableKind(element)
    composing = false
    lastLogicalKey = null
    lastLayout = null
    lastCaretColor = resolveCaretColor(element, win)
    if (!reducedMotion && typeof win.ResizeObserver === 'function') {
      if (!resizeObserver) {
        resizeObserver = new win.ResizeObserver(() => {
          sync({ fromLayout: true })
        })
      }
      try {
        resizeObserver.observe(element)
      } catch {
        // Ignore if element is detached before observe runs.
      }
    }
    sync({ snapImmediately: true })
  }

  function sync (hints = {}) {
    if (disposed) return
    if (doc.hidden === true || reducedMotion) {
      if (activeElement) setHostSuppressed(activeElement, false)
      stopFrame()
      stopBlink()
      clearCanvas()
      return
    }
    if (!activeElement) return
    if (activeElement.isConnected === false) {
      detach()
      return
    }
    if (composing) {
      setHostSuppressed(activeElement, false)
      stopFrame()
      stopBlink()
      clearCanvas()
      return
    }

    const measurement = measureActive()
    if (!measurement) {
      // Measurement unavailable: hand caret back to the browser safely.
      setHostSuppressed(activeElement, false)
      stopFrame()
      stopBlink()
      spring.reset()
      lastLogicalKey = null
      lastLayout = null
      clearCanvas()
      return
    }

    lastClip = clipForActive()
    lastCaretColor = resolveCaretColor(activeElement, win)
    setHostSuppressed(activeElement, true)

    const nextLayout = measurement.layout || null
    const nextLogical = measurement.logicalKey || null
    const logicalChanged = !logicalKeysEqual(lastLogicalKey, nextLogical)

    let snapImmediately = hints.snapImmediately === true || lastLayout === null
    let translateDelta = null

    if (!snapImmediately && lastLayout && nextLayout) {
      const widthChanged = !nearlyEqual(lastLayout.rectWidth, nextLayout.rectWidth)
      if (widthChanged) {
        snapImmediately = true
      } else {
        const dx = (nextLayout.rectLeft - lastLayout.rectLeft) - (nextLayout.scrollLeft - lastLayout.scrollLeft)
        const dy = (nextLayout.rectTop - lastLayout.rectTop) - (nextLayout.scrollTop - lastLayout.scrollTop)
        if (dx !== 0 || dy !== 0) {
          translateDelta = { x: dx, y: dy }
        }
      }
    }

    lastLogicalKey = nextLogical
    lastLayout = nextLayout

    const corners = spring.update(measurement.geometry, now(), {
      snapImmediately,
      logicalChanged,
      translateDelta,
    })

    if (logicalChanged || hints.snapImmediately === true) {
      resetBlinkSolid()
    }

    paint(corners)
    if (spring.isActive()) {
      stopBlink()
      ensureFrameLoop()
    } else {
      stopFrame()
      if (blinkTimer === null) scheduleBlink(BLINK_PAUSE_MS)
    }
  }

  function scheduleSync (hints = {}) {
    if (disposed || syncQueued) return
    syncQueued = true
    const run = () => {
      syncQueued = false
      sync(hints)
    }
    if (typeof queueMicrotask === 'function') queueMicrotask(run)
    else Promise.resolve().then(run)
  }

  // Event handlers
  const onFocusIn = (event) => {
    const candidate = resolveEditableTarget(event?.target ?? doc.activeElement)
    if (candidate) attach(candidate)
    else detach()
  }

  const onFocusOut = (event) => {
    const next = resolveEditableTarget(event?.relatedTarget)
    if (next) {
      attach(next)
      return
    }
    detach()
  }

  const onSelectionChange = () => {
    if (!activeElement) {
      const current = resolveEditableTarget(doc.activeElement)
      if (current) attach(current)
      return
    }
    sync()
  }

  const onInput = () => {
    if (!activeElement) {
      const current = resolveEditableTarget(doc.activeElement)
      if (current) attach(current)
      return
    }
    sync()
  }

  const onKeyDown = () => {
    if (!activeElement) return
    // Controlled React inputs (e.g. Enter-to-send clearing the box) often
    // update selection / value synchronously or on the next microtask.
    scheduleSync()
  }

  const onKeyUp = () => {
    if (!activeElement) return
    sync()
  }

  const onPointerDown = (event) => {
    pointerDown = true
    if (!activeElement) return
    const target = resolveEditableTarget(event?.target)
    if (target === activeElement) scheduleSync()
  }

  const onPointerMove = () => {
    if (!pointerDown || !activeElement) return
    // Defer past the pointer event's default action so the selection has
    // already moved to the pointer before the caret is re-measured.
    scheduleSync()
  }

  const onPointerUp = () => {
    if (!pointerDown) return
    pointerDown = false
    if (activeElement) scheduleSync()
  }

  const onCompositionStart = () => {
    if (!activeElement) return
    composing = true
    setHostSuppressed(activeElement, false)
    stopFrame()
    stopBlink()
    spring.reset()
    clearCanvas()
  }

  const onCompositionEnd = () => {
    if (!activeElement) return
    composing = false
    scheduleSync({ snapImmediately: true })
  }

  const onScroll = () => {
    if (!activeElement) return
    sync({ fromScroll: true })
  }

  const onWindowResize = () => {
    syncCanvasSize()
    if (!activeElement) return
    sync({ snapImmediately: true })
  }

  const onWindowBlur = () => {
    if (!activeElement) return
    stopFrame()
    stopBlink()
    clearCanvas()
  }

  const onWindowFocus = () => {
    const current = resolveEditableTarget(doc.activeElement)
    if (current) {
      if (current !== activeElement) attach(current)
      else sync({ snapImmediately: true })
    }
  }

  const onVisibilityChange = () => {
    if (doc.hidden === true) {
      stopFrame()
      stopBlink()
      clearCanvas()
    } else if (activeElement) {
      sync({ snapImmediately: true })
    }
  }

  let motionQuery = null
  const onMotionChange = (event) => {
    reducedMotion = event?.matches === true || prefersReducedMotion(win)
    if (reducedMotion) {
      if (activeElement) setHostSuppressed(activeElement, false)
      stopFrame()
      stopBlink()
      clearCanvas()
    } else if (activeElement) {
      sync({ snapImmediately: true })
    }
  }
  try {
    if (typeof win.matchMedia === 'function') {
      motionQuery = win.matchMedia('(prefers-reduced-motion: reduce)')
      if (motionQuery && typeof motionQuery.addEventListener === 'function') {
        motionQuery.addEventListener('change', onMotionChange)
      }
    }
  } catch {
    motionQuery = null
  }

  doc.addEventListener('focusin', onFocusIn, true)
  doc.addEventListener('focusout', onFocusOut, true)
  doc.addEventListener('selectionchange', onSelectionChange)
  doc.addEventListener('input', onInput, true)
  doc.addEventListener('keydown', onKeyDown, true)
  doc.addEventListener('keyup', onKeyUp, true)
  doc.addEventListener('pointerdown', onPointerDown, true)
  doc.addEventListener('pointermove', onPointerMove, true)
  doc.addEventListener('pointerup', onPointerUp, true)
  doc.addEventListener('compositionstart', onCompositionStart, true)
  doc.addEventListener('compositionend', onCompositionEnd, true)
  doc.addEventListener('scroll', onScroll, true)
  doc.addEventListener('visibilitychange', onVisibilityChange)

  if (typeof win.addEventListener === 'function') {
    win.addEventListener('resize', onWindowResize)
    win.addEventListener('blur', onWindowBlur)
    win.addEventListener('focus', onWindowFocus)
  }

  // Pick up an input that was already focused before the feature was toggled on.
  const initialTarget = resolveEditableTarget(doc.activeElement)
  if (initialTarget) attach(initialTarget)

  return function dispose () {
    if (disposed) return
    disposed = true
    detach()
    mirrorMeasurer.dispose()
    if (motionQuery && typeof motionQuery.removeEventListener === 'function') {
      motionQuery.removeEventListener('change', onMotionChange)
    }
    doc.removeEventListener('focusin', onFocusIn, true)
    doc.removeEventListener('focusout', onFocusOut, true)
    doc.removeEventListener('selectionchange', onSelectionChange)
    doc.removeEventListener('input', onInput, true)
    doc.removeEventListener('keydown', onKeyDown, true)
    doc.removeEventListener('keyup', onKeyUp, true)
    doc.removeEventListener('pointerdown', onPointerDown, true)
    doc.removeEventListener('pointermove', onPointerMove, true)
    doc.removeEventListener('pointerup', onPointerUp, true)
    doc.removeEventListener('compositionstart', onCompositionStart, true)
    doc.removeEventListener('compositionend', onCompositionEnd, true)
    doc.removeEventListener('scroll', onScroll, true)
    doc.removeEventListener('visibilitychange', onVisibilityChange)
    if (typeof win.removeEventListener === 'function') {
      win.removeEventListener('resize', onWindowResize)
      win.removeEventListener('blur', onWindowBlur)
      win.removeEventListener('focus', onWindowFocus)
    }
    if (canvas !== null) {
      if (typeof canvas.remove === 'function') canvas.remove()
      else if (canvas.parentNode && typeof canvas.parentNode.removeChild === 'function') {
        canvas.parentNode.removeChild(canvas)
      }
      canvas = null
      canvasCtx = null
    }
  }
}
