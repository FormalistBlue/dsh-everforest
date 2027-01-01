import assert from 'node:assert/strict'
import { test } from 'node:test'

import { DEFAULT_STATE, RAMPS, SCHEMES, STRENGTHS, resolvePalette } from '../src/palette.js'
import { contrastRatio } from '../src/color.js'
import {
  ANIMATION_LENGTH_SECONDS,
  BLINK_INTERVAL_MS,
  BLINK_PAUSE_MS,
  CARET_WIDTH_PX,
  CURSOR_CANVAS_ATTR,
  CURSOR_COLOR_VAR,
  CURSOR_HOST_ATTR,
  CURSOR_IGNORE_ATTR,
  CURSOR_MIN_CONTRAST,
  SHORT_ANIMATION_LENGTH_SECONDS,
  createCursorSpring,
  cursorAnimationRoles,
  cursorAnimationStyles,
  editableKind,
  installCursorAnimation,
  intersectRects,
  resolveCaretIndex,
  resolveEditableTarget,
  stepDampedSpring,
} from '../src/cursor-animation.js'

// ---------------------------------------------------------------------------
// Physics: four-corner damped spring
// ---------------------------------------------------------------------------

test('stepDampedSpring decays smoothly and never produces non-finite values', () => {
  const spring = { position: 100, velocity: 0 }
  const active = stepDampedSpring(spring, 0.016, ANIMATION_LENGTH_SECONDS)
  assert.equal(active, true)
  assert.ok(spring.position > 0 && spring.position < 100)
  assert.ok(Number.isFinite(spring.velocity))

  // Reaching or exceeding animationLength zeroes out cleanly.
  assert.equal(stepDampedSpring(spring, ANIMATION_LENGTH_SECONDS, ANIMATION_LENGTH_SECONDS), false)
  assert.equal(spring.position, 0)
  assert.equal(spring.velocity, 0)

  // Non-finite inputs never poison the spring.
  const broken = { position: Number.NaN, velocity: Number.POSITIVE_INFINITY }
  assert.equal(stepDampedSpring(broken, 0.016, 0.1), false)
  assert.equal(broken.position, 0)
  assert.equal(broken.velocity, 0)

  const nanElapsed = { position: 40, velocity: 5 }
  assert.equal(stepDampedSpring(nanElapsed, Number.NaN, 0.1), false)
  assert.equal(nanElapsed.position, 0)
})

test('createCursorSpring snaps on first observation and stretches trailing corners on move', () => {
  const spring = createCursorSpring()

  // First observation snaps without animating.
  const initial = spring.update({ x: 10, y: 20, width: 2, height: 18 }, 100, { logicalChanged: true })
  assert.equal(initial, null)
  assert.equal(spring.isActive(), false)

  // Large horizontal jump to the right starts an active four-corner smear.
  const startCorners = spring.update({ x: 210, y: 20, width: 2, height: 18 }, 100, { logicalChanged: true })
  assert.ok(Array.isArray(startCorners) && startCorners.length === 4)
  assert.equal(spring.isActive(), true)

  // After one 16ms frame, leading right corners (indices 1 & 2) race ahead of
  // trailing left corners (indices 0 & 3), stretching the cursor horizontally.
  const midCorners = spring.update({ x: 210, y: 20, width: 2, height: 18 }, 116, { logicalChanged: false })
  assert.ok(midCorners !== null)
  const leadingX = midCorners[1].x
  const trailingX = midCorners[0].x
  assert.ok(leadingX > trailingX + 20, `expected stretched smear: leading=${leadingX}, trailing=${trailingX}`)
  assert.ok(leadingX <= 212.5, 'leading corner must not overshoot destination')

  // Stepping forward settles cleanly to the exact destination rectangle.
  let settled = midCorners
  for (let t = 132; t <= 400; t += 16) {
    settled = spring.update({ x: 210, y: 20, width: 2, height: 18 }, t, { logicalChanged: false })
    if (settled === null) break
  }
  assert.equal(settled, null)
  assert.equal(spring.isActive(), false)
  const finalCorners = spring.getCorners()
  assert.equal(finalCorners[0].x, 210)
  assert.equal(finalCorners[1].x, 212)
  assert.equal(finalCorners[2].y, 38)
})

test('short horizontal typing settles faster than a long jump (50ms vs 125ms)', () => {
  const shortSpring = createCursorSpring()
  shortSpring.update({ x: 10, y: 20, width: 2, height: 18 }, 0, { logicalChanged: true })
  shortSpring.update({ x: 20, y: 20, width: 2, height: 18 }, 0, { logicalChanged: true })

  const longSpring = createCursorSpring()
  longSpring.update({ x: 10, y: 20, width: 2, height: 18 }, 0, { logicalChanged: true })
  longSpring.update({ x: 210, y: 20, width: 2, height: 18 }, 0, { logicalChanged: true })

  let shortTime = 0
  let longTime = 0
  for (let t = 16; t <= 500; t += 16) {
    if (shortSpring.isActive()) {
      shortSpring.update({ x: 20, y: 20, width: 2, height: 18 }, t, { logicalChanged: false })
      shortTime = t
    }
    if (longSpring.isActive()) {
      longSpring.update({ x: 210, y: 20, width: 2, height: 18 }, t, { logicalChanged: false })
      longTime = t
    }
  }
  assert.ok(shortTime < longTime, `expected short move (${shortTime}ms) to settle faster than long jump (${longTime}ms)`)
  assert.ok(SHORT_ANIMATION_LENGTH_SECONDS < ANIMATION_LENGTH_SECONDS)
})

test('diagonal jump produces a four-corner comet polygon', () => {
  const spring = createCursorSpring()
  spring.update({ x: 240, y: 20, width: 2, height: 18 }, 0, { logicalChanged: true })
  spring.update({ x: 20, y: 120, width: 2, height: 18 }, 0, { logicalChanged: true })
  const mid = spring.update({ x: 20, y: 120, width: 2, height: 18 }, 16, { logicalChanged: false })
  assert.ok(mid !== null)
  // Moving down-left: bottom-left (index 3) leads, top-right (index 1) trails furthest.
  assert.ok(mid[3].x < mid[1].x, 'bottom-left leading corner should be further left than top-right')
  assert.ok(mid[3].y > mid[1].y, 'bottom-left leading corner should be further down than top-right')
})

test('scroll translation shifts in-flight corners without resetting animation and layout shifts snap', () => {
  const spring = createCursorSpring()
  spring.update({ x: 10, y: 100, width: 2, height: 18 }, 0, { logicalChanged: true })
  spring.update({ x: 110, y: 100, width: 2, height: 18 }, 0, { logicalChanged: true })
  const beforeScroll = spring.update({ x: 110, y: 100, width: 2, height: 18 }, 16, { logicalChanged: false })
  assert.ok(beforeScroll !== null)

  // Scrolling up by 20px moves both target and in-flight corners by -20px on Y.
  const afterScroll = spring.update({ x: 110, y: 80, width: 2, height: 18 }, 16, {
    logicalChanged: false,
    translateDelta: { x: 0, y: -20 },
  })
  assert.ok(afterScroll !== null)
  assert.equal(spring.isActive(), true)
  for (let i = 0; i < 4; i += 1) {
    assert.ok(Math.abs(afterScroll[i].y - (beforeScroll[i].y - 20)) < 1e-4)
  }

  // Unexpected geometry shift without logical caret movement snaps immediately.
  const afterLayoutShift = spring.update({ x: 160, y: 80, width: 2, height: 18 }, 32, { logicalChanged: false })
  assert.equal(afterLayoutShift, null)
  assert.equal(spring.isActive(), false)
  assert.equal(spring.getCorners()[0].x, 160)
})

// ---------------------------------------------------------------------------
// Palette roles & stylesheet
// ---------------------------------------------------------------------------

test('cursorAnimationRoles clears 3.5:1 contrast on bg1 and bg0 across all six variants', () => {
  const roles = cursorAnimationRoles()
  for (const scheme of SCHEMES) {
    for (const strength of STRENGTHS) {
      const key = `${scheme}-${strength}`
      const role = roles[key]
      assert.ok(role, `missing role for ${key}`)
      assert.match(role.color, /^#[0-9a-f]{6}$/i)
      const palette = resolvePalette({ ...DEFAULT_STATE, [scheme]: strength })[scheme]
      const onBg1 = contrastRatio(role.color, palette.ramp.bg1)
      const onBg0 = contrastRatio(role.color, palette.ramp.bg0)
      assert.ok(onBg1 >= CURSOR_MIN_CONTRAST, `${key} cursor ${role.color} on bg1 ${palette.ramp.bg1} is ${onBg1.toFixed(2)}:1`)
      assert.ok(onBg0 >= CURSOR_MIN_CONTRAST, `${key} cursor ${role.color} on bg0 ${palette.ramp.bg0} is ${onBg0.toFixed(2)}:1`)
      if (scheme === 'dark') {
        assert.equal(role.color, palette.fg.statusline1)
      }
    }
  }
})

test('cursorAnimationStyles scopes caret suppression strictly to the active host attribute', () => {
  const css = cursorAnimationStyles()
  assert.ok(css.includes(CURSOR_COLOR_VAR))
  assert.ok(css.includes(`[${CURSOR_HOST_ATTR}="on"]`))
  assert.ok(css.includes('caret-color: transparent !important;'))
  for (const strength of STRENGTHS) {
    assert.ok(css.includes(`data-everforest-dark="${strength}"`))
    assert.ok(css.includes(`data-everforest-light="${strength}"`))
  }
})

// ---------------------------------------------------------------------------
// Target eligibility & geometry helpers
// ---------------------------------------------------------------------------

test('resolveEditableTarget accepts standard single-line, multi-line and contenteditable inputs and rejects unsafe ones', () => {
  const makeNode = (tagName, extra = {}) => {
    const attrs = new Map(Object.entries(extra.attrs ?? {}))
    return {
      tagName,
      disabled: false,
      readOnly: false,
      type: '',
      isContentEditable: false,
      parentElement: null,
      hasAttribute: (name) => attrs.has(name),
      getAttribute: (name) => (attrs.has(name) ? attrs.get(name) : null),
      closest: extra.closest ?? (() => null),
      ...extra,
    }
  }

  // Accepted single-line inputs
  for (const type of ['', 'text', 'search', 'url', 'email', 'tel', 'TEXT']) {
    const input = makeNode('INPUT', { type })
    assert.equal(resolveEditableTarget(input), input, `input[type="${type}"] should be eligible`)
    assert.equal(editableKind(input), 'input')
  }

  // Rejected single-line inputs (security / non-text / unsupported selectionStart)
  for (const type of ['password', 'checkbox', 'radio', 'range', 'color', 'file', 'button', 'submit', 'number', 'date']) {
    const input = makeNode('INPUT', { type })
    assert.equal(resolveEditableTarget(input), null, `input[type="${type}"] must be skipped`)
  }

  // Multi-line textarea
  const textarea = makeNode('TEXTAREA')
  assert.equal(resolveEditableTarget(textarea), textarea)
  assert.equal(editableKind(textarea), 'textarea')

  // Disabled / readonly / aria-disabled / opt-out / CodeMirror / Monaco
  assert.equal(resolveEditableTarget(makeNode('TEXTAREA', { disabled: true })), null)
  assert.equal(resolveEditableTarget(makeNode('TEXTAREA', { readOnly: true })), null)
  assert.equal(resolveEditableTarget(makeNode('TEXTAREA', { attrs: { 'aria-disabled': 'true' } })), null)
  assert.equal(resolveEditableTarget(makeNode('TEXTAREA', { attrs: { [CURSOR_IGNORE_ATTR]: '1' } })), null)
  assert.equal(resolveEditableTarget(makeNode('DIV', {
    isContentEditable: true,
    closest: (sel) => (sel.includes('.cm-editor') ? {} : null),
  })), null)

  // Nested node inside a contenteditable editing host walks up to the root host.
  const host = makeNode('DIV', { isContentEditable: true })
  const paragraph = makeNode('P', { isContentEditable: true, parentElement: host })
  assert.equal(resolveEditableTarget(paragraph), host)
  assert.equal(editableKind(host), 'contenteditable')

  // Non-editable elements
  assert.equal(resolveEditableTarget(makeNode('DIV')), null)
  assert.equal(resolveEditableTarget(null), null)
})

test('intersectRects returns the overlapping box or null when disjoint', () => {
  assert.deepEqual(
    intersectRects({ left: 10, top: 20, right: 200, bottom: 100 }, { left: 50, top: 0, right: 150, bottom: 80 }),
    { left: 50, top: 20, right: 150, bottom: 80, width: 100, height: 60 },
  )
  assert.equal(
    intersectRects({ left: 0, top: 0, right: 10, bottom: 10 }, { left: 20, top: 0, right: 30, bottom: 10 }),
    null,
  )
})

test('resolveCaretIndex keeps the caret on the selection focus edge', () => {
  // Collapsed selection: caret sits at the single offset.
  assert.equal(resolveCaretIndex(3, 3, 'none'), 3)
  // Forward drag: focus is at the end of the selected range.
  assert.equal(resolveCaretIndex(2, 7, 'forward'), 7)
  // Backward drag: focus is at the start of the selected range.
  assert.equal(resolveCaretIndex(2, 7, 'backward'), 2)
  // Programmatic selections without a direction fall back to the end.
  assert.equal(resolveCaretIndex(2, 7, 'none'), 7)
  assert.equal(resolveCaretIndex(2, 7, undefined), 7)
  // Invalid offsets are rejected instead of producing NaN geometry.
  assert.equal(resolveCaretIndex(null, 7, 'forward'), null)
  assert.equal(resolveCaretIndex(2, undefined, 'forward'), null)
})

// ---------------------------------------------------------------------------
// Controller lifecycle, painting, IME, selection, blink, reduced motion
// ---------------------------------------------------------------------------

function createControllerHarness ({ reducedMotion = false } = {}) {
  const docListeners = new Map()
  const winListeners = new Map()
  const motionListeners = new Set()
  const frames = []
  const timers = new Map()
  let nextTimerId = 1
  let timeMs = 1000

  const paintOps = []
  const appendedNodes = []
  let activeElement = null

  function makeCanvas () {
    const attrs = new Map()
    const ctx = {
      fillStyle: '',
      save () { paintOps.push({ op: 'save' }) },
      restore () { paintOps.push({ op: 'restore' }) },
      setTransform (...args) { paintOps.push({ op: 'setTransform', args }) },
      clearRect (...args) { paintOps.push({ op: 'clearRect', args }) },
      beginPath () { paintOps.push({ op: 'beginPath' }) },
      rect (...args) { paintOps.push({ op: 'rect', args }) },
      clip () { paintOps.push({ op: 'clip' }) },
      moveTo (x, y) { paintOps.push({ op: 'moveTo', x, y }) },
      lineTo (x, y) { paintOps.push({ op: 'lineTo', x, y }) },
      closePath () { paintOps.push({ op: 'closePath' }) },
      fill () { paintOps.push({ op: 'fill', fillStyle: ctx.fillStyle }) },
      fillRect (x, y, w, h) { paintOps.push({ op: 'fillRect', x, y, w, h, fillStyle: ctx.fillStyle }) },
    }
    return {
      tagName: 'CANVAS',
      style: {},
      width: 0,
      height: 0,
      removed: false,
      setAttribute (name, value) { attrs.set(name, String(value)) },
      getAttribute (name) { return attrs.get(name) ?? null },
      getContext () { return ctx },
      remove () { this.removed = true },
    }
  }

  const document = {
    hidden: false,
    get activeElement () { return activeElement },
    set activeElement (el) { activeElement = el },
    body: {
      appendChild (node) {
        appendedNodes.push(node)
        return node
      },
    },
    createElement (tag) {
      if (tag.toLowerCase() === 'canvas') return makeCanvas()
      return {
        tagName: tag.toUpperCase(),
        style: {},
        setAttribute () {},
        appendChild () {},
        remove () {},
      }
    },
    createTextNode (text) { return { nodeValue: text } },
    addEventListener (type, listener, capture = false) {
      const key = `${type}:${Boolean(capture)}`
      const set = docListeners.get(key) ?? new Set()
      set.add(listener)
      docListeners.set(key, set)
    },
    removeEventListener (type, listener, capture = false) {
      const key = `${type}:${Boolean(capture)}`
      docListeners.get(key)?.delete(listener)
    },
  }

  let currentReducedMotion = reducedMotion
  const mediaQuery = {
    get matches () { return currentReducedMotion },
    addEventListener (type, listener) { if (type === 'change') motionListeners.add(listener) },
    removeEventListener (type, listener) { if (type === 'change') motionListeners.delete(listener) },
  }

  const observed = new Set()
  class FakeResizeObserver {
    constructor (callback) { this.callback = callback }
    observe (el) { observed.add(el) }
    disconnect () { observed.clear() }
  }

  const window = {
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 2,
    performance: { now: () => timeMs },
    ResizeObserver: FakeResizeObserver,
    matchMedia: () => mediaQuery,
    getComputedStyle: () => ({
      getPropertyValue: (name) => (name === CURSOR_COLOR_VAR ? '#A7C080' : ''),
      color: '#D3C6AA',
      borderLeftWidth: '1px',
      borderTopWidth: '1px',
      borderRightWidth: '1px',
      borderBottomWidth: '1px',
    }),
    requestAnimationFrame (callback) {
      frames.push(callback)
      return frames.length
    },
    cancelAnimationFrame (handle) {
      frames[handle - 1] = null
    },
    setTimeout (callback, ms) {
      const id = nextTimerId++
      timers.set(id, { callback, runAt: timeMs + ms })
      return id
    },
    clearTimeout (id) {
      timers.delete(id)
    },
    addEventListener (type, listener) {
      const set = winListeners.get(type) ?? new Set()
      set.add(listener)
      winListeners.set(type, set)
    },
    removeEventListener (type, listener) {
      winListeners.get(type)?.delete(listener)
    },
  }

  return {
    document,
    window,
    paintOps,
    appendedNodes,
    docListeners,
    winListeners,
    observed,
    timers,
    pendingFrameCount: () => frames.filter((fn) => typeof fn === 'function').length,
    dispatchDoc (type, event = {}, capture = false) {
      const key = `${type}:${Boolean(capture)}`
      for (const listener of [...(docListeners.get(key) ?? [])]) listener(event)
    },
    dispatchWin (type, event = {}) {
      for (const listener of [...(winListeners.get(type) ?? [])]) listener(event)
    },
    setReducedMotion (next) {
      currentReducedMotion = next
      for (const listener of [...motionListeners]) listener({ matches: next })
    },
    stepFrame (ms = 16) {
      timeMs += ms
      const queued = frames.splice(0, frames.length)
      for (const fn of queued) if (typeof fn === 'function') fn()
    },
    advanceTimers (ms) {
      timeMs += ms
      for (const [id, entry] of [...timers.entries()]) {
        if (entry.runAt <= timeMs) {
          timers.delete(id)
          entry.callback()
        }
      }
    },
  }
}

function makeFakeEditable (tagName, extra = {}) {
  const attrs = new Map()
  return {
    tagName,
    type: extra.type ?? '',
    disabled: false,
    readOnly: false,
    isConnected: true,
    isContentEditable: extra.isContentEditable ?? false,
    parentElement: null,
    clientWidth: 300,
    clientHeight: 80,
    scrollLeft: 0,
    scrollTop: 0,
    getBoundingClientRect: () => ({ left: 20, top: 40, right: 322, bottom: 122, width: 302, height: 82 }),
    hasAttribute: (name) => attrs.has(name),
    getAttribute: (name) => (attrs.has(name) ? attrs.get(name) : null),
    setAttribute: (name, value) => { attrs.set(name, String(value)) },
    removeAttribute: (name) => { attrs.delete(name) },
    closest: () => null,
    ...extra,
  }
}

test('installCursorAnimation animates polygon trail on move, blinks at idle with zero rAF, and cleans up on dispose', () => {
  const harness = createControllerHarness()
  const textarea = makeFakeEditable('TEXTAREA')
  const secondInput = makeFakeEditable('INPUT', { type: 'text' })

  let caretState = {
    kind: 'caret',
    geometry: { x: 30, y: 50, width: CARET_WIDTH_PX, height: 18 },
    logicalKey: { type: 'text', start: 0, length: 0 },
    layout: { rectLeft: 20, rectTop: 40, rectWidth: 302, scrollLeft: 0, scrollTop: 0 },
  }

  const dispose = installCursorAnimation({
    document: harness.document,
    window: harness.window,
    measureCaret: () => caretState,
    computeClip: () => ({ left: 20, top: 40, right: 320, bottom: 120, width: 300, height: 80 }),
  })

  // Focus textarea -> hides native caret, mounts canvas, paints snapped bar (no polygon trail).
  harness.document.activeElement = textarea
  harness.dispatchDoc('focusin', { target: textarea }, true)
  assert.equal(textarea.getAttribute(CURSOR_HOST_ATTR), 'on')
  assert.equal(harness.appendedNodes.length, 1)
  assert.equal(harness.appendedNodes[0].getAttribute(CURSOR_CANVAS_ATTR), 'on')
  assert.equal(harness.paintOps.some((op) => op.op === 'fillRect' && op.fillStyle === '#A7C080'), true)
  assert.equal(harness.paintOps.some((op) => op.op === 'fill'), false, 'initial focus must snap, not trail')
  assert.equal(harness.pendingFrameCount(), 0, 'idle cursor must not run rAF')

  // Move caret right -> starts rAF polygon animation.
  harness.paintOps.length = 0
  caretState = {
    kind: 'caret',
    geometry: { x: 180, y: 50, width: CARET_WIDTH_PX, height: 18 },
    logicalKey: { type: 'text', start: 15, length: 15 },
    layout: { rectLeft: 20, rectTop: 40, rectWidth: 302, scrollLeft: 0, scrollTop: 0 },
  }
  harness.dispatchDoc('input', { target: textarea }, true)
  assert.equal(harness.pendingFrameCount(), 1)

  harness.paintOps.length = 0
  harness.stepFrame(16)
  assert.equal(harness.paintOps.some((op) => op.op === 'fill'), true, 'moving cursor draws 4-corner polygon')
  assert.equal(harness.paintOps.some((op) => op.op === 'moveTo'), true)

  // Run frames until settled -> zero rAF queued, blink timer armed.
  for (let i = 0; i < 25 && harness.pendingFrameCount() > 0; i += 1) {
    harness.stepFrame(16)
  }
  assert.equal(harness.pendingFrameCount(), 0, 'settled cursor must stop rAF loop')
  assert.equal(harness.timers.size, 1, 'blink timer should run after settling')

  // Blink off after BLINK_PAUSE_MS clears canvas without drawing a caret.
  harness.paintOps.length = 0
  harness.advanceTimers(BLINK_PAUSE_MS)
  assert.equal(harness.paintOps.some((op) => op.op === 'clearRect'), true)
  assert.equal(harness.paintOps.some((op) => op.op === 'fillRect'), false)

  // Blink back on after BLINK_INTERVAL_MS paints stationary caret.
  harness.paintOps.length = 0
  harness.advanceTimers(BLINK_INTERVAL_MS)
  assert.equal(harness.paintOps.some((op) => op.op === 'fillRect'), true)

  // Switching focus to a single-line <input> restores old host and snaps cleanly on the new one.
  harness.paintOps.length = 0
  caretState = {
    kind: 'caret',
    geometry: { x: 40, y: 200, width: CARET_WIDTH_PX, height: 16 },
    logicalKey: { type: 'text', start: 0, length: 0 },
    layout: { rectLeft: 30, rectTop: 190, rectWidth: 200, scrollLeft: 0, scrollTop: 0 },
  }
  harness.document.activeElement = secondInput
  harness.dispatchDoc('focusout', { target: textarea, relatedTarget: secondInput }, true)
  assert.equal(textarea.getAttribute(CURSOR_HOST_ATTR), null)
  assert.equal(secondInput.getAttribute(CURSOR_HOST_ATTR), 'on')
  assert.equal(harness.paintOps.some((op) => op.op === 'fill'), false, 'focus switch must snap, not smear across inputs')
  assert.equal(harness.paintOps.some((op) => op.op === 'fillRect'), true)

  // Dispose removes every listener, canvas, timer, observer and host attribute.
  dispose()
  assert.equal(secondInput.getAttribute(CURSOR_HOST_ATTR), null)
  assert.equal(harness.appendedNodes[0].removed, true)
  assert.equal(harness.timers.size, 0)
  assert.equal(harness.observed.size, 0)
  for (const set of harness.docListeners.values()) assert.equal(set.size, 0)
  for (const set of harness.winListeners.values()) assert.equal(set.size, 0)
})

test('IME composition and prefers-reduced-motion yield safely; selections keep the animated caret', () => {
  const harness = createControllerHarness()
  const editor = makeFakeEditable('DIV', { isContentEditable: true })
  let caretState = {
    kind: 'caret',
    geometry: { x: 50, y: 60, width: CARET_WIDTH_PX, height: 18 },
    logicalKey: { type: 'dom', node: editor, offset: 0, length: 0 },
    layout: { rectLeft: 20, rectTop: 40, rectWidth: 302, scrollLeft: 0, scrollTop: 0 },
  }

  const dispose = installCursorAnimation({
    document: harness.document,
    window: harness.window,
    measureCaret: () => caretState,
    computeClip: () => ({ left: 20, top: 40, right: 320, bottom: 120, width: 300, height: 80 }),
  })

  harness.document.activeElement = editor
  harness.dispatchDoc('focusin', { target: editor }, true)
  assert.equal(editor.getAttribute(CURSOR_HOST_ATTR), 'on')

  // IME composition restores native caret immediately.
  harness.dispatchDoc('compositionstart', { target: editor }, true)
  assert.equal(editor.getAttribute(CURSOR_HOST_ATTR), null)
  assert.equal(harness.pendingFrameCount(), 0)

  // Ending composition resumes tracking on next sync.
  harness.dispatchDoc('compositionend', { target: editor }, true)
  harness.dispatchDoc('input', { target: editor }, true)
  assert.equal(editor.getAttribute(CURSOR_HOST_ATTR), 'on')

  // Non-collapsed text selection keeps painting the custom caret at its focus
  // edge, and dragging that edge continues the elastic trail.
  harness.paintOps.length = 0
  caretState = {
    kind: 'caret',
    geometry: { x: 150, y: 60, width: CARET_WIDTH_PX, height: 18 },
    logicalKey: { type: 'dom', node: editor, offset: 5, length: 10 },
    layout: { rectLeft: 20, rectTop: 40, rectWidth: 302, scrollLeft: 0, scrollTop: 0 },
  }
  harness.dispatchDoc('selectionchange', {})
  assert.equal(editor.getAttribute(CURSOR_HOST_ATTR), 'on', 'selection must keep suppressing the native caret')
  assert.equal(harness.paintOps.some((op) => op.op === 'fill'), true, 'selection focus edge starts a trail')
  assert.equal(harness.pendingFrameCount(), 1, 'selection drag must animate with rAF')

  harness.paintOps.length = 0
  caretState = {
    kind: 'caret',
    geometry: { x: 220, y: 60, width: CARET_WIDTH_PX, height: 18 },
    logicalKey: { type: 'dom', node: editor, offset: 8, length: 10 },
    layout: { rectLeft: 20, rectTop: 40, rectWidth: 302, scrollLeft: 0, scrollTop: 0 },
  }
  harness.dispatchDoc('selectionchange', {})
  assert.equal(harness.paintOps.some((op) => op.op === 'fill'), true, 'continuing the drag retargets the trail')
  for (let i = 0; i < 40 && harness.pendingFrameCount() > 0; i += 1) {
    harness.stepFrame(16)
  }
  assert.equal(harness.pendingFrameCount(), 0, 'selection caret settles like a normal caret')

  // Collapsing selection at the same focus edge settles into a plain caret
  // (blink bar) instead of dragging a stale trail from pre-selection.
  harness.paintOps.length = 0
  caretState = {
    kind: 'caret',
    geometry: { x: 220, y: 60, width: CARET_WIDTH_PX, height: 18 },
    logicalKey: { type: 'dom', node: editor, offset: 8, length: 10 },
    layout: { rectLeft: 20, rectTop: 40, rectWidth: 302, scrollLeft: 0, scrollTop: 0 },
  }
  harness.dispatchDoc('selectionchange', {})
  assert.equal(harness.paintOps.some((op) => op.op === 'fillRect'), true)
  assert.equal(harness.paintOps.some((op) => op.op === 'fill'), false, 'collapsing must not drag a stale trail')

  // Dynamic prefers-reduced-motion restores native caret immediately.
  harness.setReducedMotion(true)
  assert.equal(editor.getAttribute(CURSOR_HOST_ATTR), null)

  // Turning reduced motion off restores animated caret on the active host.
  harness.setReducedMotion(false)
  assert.equal(editor.getAttribute(CURSOR_HOST_ATTR), 'on')

  dispose()
})
