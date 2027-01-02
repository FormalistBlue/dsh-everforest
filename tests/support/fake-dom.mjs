/**
 * Minimal DOM + event double for the sidebar controller tests (A1/A2).
 *
 * It implements only the surface those controllers use: tree queries, the
 * capture/bubble event flow of a real document (so `stopPropagation` in a
 * capture listener suppresses a row's bubble handler), class/style/attribute
 * bookkeeping, and a manual `requestAnimationFrame` queue for deterministic
 * reveal tests.  It is deliberately not a general DOM implementation.
 */

function matchesSelector (element, selector) {
  for (const part of selector.split(',')) {
    const text = part.trim()
    if (text === '') continue
    const tagMatch = /^[a-zA-Z0-9_-]+/.exec(text)
    if (tagMatch !== null && element.tagName !== tagMatch[0].toUpperCase()) continue
    let ok = true
    for (const match of text.matchAll(/\[([a-zA-Z0-9_-]+)(?:\^?=\"([^\"]*)\")?\]/g)) {
      const name = match[1]
      const value = match[2]
      const actual = element.getAttribute(name)
      if (actual === null) { ok = false; break }
      if (value === undefined) continue
      if (text.includes(`[${name}^="`)) {
        if (!actual.startsWith(value)) { ok = false; break }
      } else if (actual !== value) { ok = false; break }
    }
    if (ok) return true
  }
  return false
}

export function createFakeDom () {
  const frames = new Map()
  let frameId = 0
  const timers = new Map()
  let timerId = 0
  const windowListeners = new Map()

  function makeEvent (type, init = {}) {
    return {
      type,
      bubbles: init.bubbles ?? true,
      defaultPrevented: false,
      _stopped: false,
      preventDefault () { this.defaultPrevented = true },
      stopPropagation () { this._stopped = true },
      ...init,
    }
  }

  class FakeElement {
    constructor (tagName) {
      this.tagName = tagName.toUpperCase()
      this.attributes = new Map()
      this.children = []
      this.parentNode = null
      this._text = ''
      this._classes = new Set()
      this.style = {}
      this.dataset = {}
      this.listeners = new Map()
      this.offsetWidth = 288
      this.offsetHeight = 120
      this.disabled = false
      this.title = ''
      this.type = ''
      this.scrollIntoViewCalls = []
      this.rect = { left: 0, top: 0, right: 100, bottom: 20, width: 100, height: 20 }
      this.classList = {
        add: (...names) => { for (const name of names) this._classes.add(name) },
        remove: (...names) => { for (const name of names) this._classes.delete(name) },
        contains: (name) => this._classes.has(name),
      }
    }

    get parentElement () {
      return this.parentNode !== null && this.parentNode !== undefined && this.parentNode.tagName !== undefined ? this.parentNode : null
    }
    get firstChild () { return this.children[0] ?? null }
    get className () { return [...this._classes].join(' ') }
    set className (value) {
      this._classes = new Set(String(value).split(/\s+/).filter(Boolean))
    }
    get textContent () {
      if (this.children.length === 0) return this._text
      return this.children.map((child) => child.textContent).join('')
    }
    set textContent (value) {
      this.children = []
      this._text = String(value)
    }
    getAttribute (name) { return this.attributes.has(name) ? this.attributes.get(name) : null }
    setAttribute (name, value) { this.attributes.set(name, String(value)) }
    removeAttribute (name) { this.attributes.delete(name) }
    hasAttribute (name) { return this.attributes.has(name) }
    appendChild (child) {
      if (child.parentNode !== null && child.parentNode !== undefined) child.parentNode.removeChild(child)
      child.parentNode = this
      this.children.push(child)
      return child
    }
    removeChild (child) {
      const index = this.children.indexOf(child)
      if (index >= 0) this.children.splice(index, 1)
      child.parentNode = null
      return child
    }
    remove () {
      if (this.parentNode !== null && this.parentNode !== undefined) this.parentNode.removeChild(this)
    }
    addEventListener (type, listener, options) {
      const capture = typeof options === 'boolean' ? options : options?.capture === true
      const list = this.listeners.get(type) ?? []
      list.push({ listener, capture })
      this.listeners.set(type, list)
    }
    removeEventListener (type, listener, options) {
      const capture = typeof options === 'boolean' ? options : options?.capture === true
      const list = this.listeners.get(type) ?? []
      this.listeners.set(type, list.filter((entry) => entry.listener !== listener || entry.capture !== capture))
    }
    dispatchEvent (event) {
      const path = []
      let current = this
      while (current !== null && current !== undefined) {
        path.push(current)
        current = current.parentNode
      }
      event.target = this
      for (let index = path.length - 1; index >= 0; index -= 1) {
        if (event._stopped) break
        const node = path[index]
        event.currentTarget = node
        for (const entry of [...(node.listeners.get(event.type) ?? [])]) {
          if (!entry.capture) continue
          entry.listener(event)
          if (event._stopped) break
        }
      }
      for (let index = 0; index < path.length; index += 1) {
        if (event._stopped) break
        const node = path[index]
        event.currentTarget = node
        for (const entry of [...(node.listeners.get(event.type) ?? [])]) {
          if (entry.capture) continue
          entry.listener(event)
          if (event._stopped) break
        }
      }
      return !event.defaultPrevented
    }
    click () { return this.dispatchEvent(makeEvent('click', { bubbles: true })) }
    getBoundingClientRect () { return this.rect }
    scrollIntoView (options) { this.scrollIntoViewCalls.push(options) }
    querySelectorAll (selector) {
      const found = []
      const walk = (node) => {
        for (const child of node.children) {
          if (matchesSelector(child, selector)) found.push(child)
          walk(child)
        }
      }
      walk(this)
      return found
    }
    querySelector (selector) { return this.querySelectorAll(selector)[0] ?? null }
    matches (selector) { return matchesSelector(this, selector) }
  }

  const document = new FakeElement('#document')
  const html = new FakeElement('html')
  const head = new FakeElement('head')
  const body = new FakeElement('body')

  document.documentElement = html
  document.head = head
  document.body = body
  document.createElement = (tag) => new FakeElement(tag)
  html.parentNode = document
  head.parentNode = html
  body.parentNode = html
  html.children.push(head, body)
  html.lang = ''
  document.querySelector = (selector) => html.querySelector(selector)
  document.querySelectorAll = (selector) => html.querySelectorAll(selector)

  const window = {
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener (type, listener, options) {
      const capture = typeof options === 'boolean' ? options : options?.capture === true
      const list = windowListeners.get(type) ?? []
      list.push({ listener, capture })
      windowListeners.set(type, list)
    },
    removeEventListener (type, listener, options) {
      const capture = typeof options === 'boolean' ? options : options?.capture === true
      const list = windowListeners.get(type) ?? []
      windowListeners.set(type, list.filter((entry) => entry.listener !== listener || entry.capture !== capture))
    },
    dispatchEvent (event) {
      event.target = window
      for (const entry of [...(windowListeners.get(event.type) ?? [])]) {
        if (event._stopped) break
        entry.listener(event)
      }
      return !event.defaultPrevented
    },
    requestAnimationFrame (callback) {
      frameId += 1
      frames.set(frameId, callback)
      return frameId
    },
    cancelAnimationFrame (id) { frames.delete(id) },
    setTimeout (callback) {
      timerId += 1
      timers.set(timerId, callback)
      return timerId
    },
    clearTimeout (id) { timers.delete(id) },
  }

  return {
    document,
    window,
    makeEvent,
    flushFrames (steps = 8) {
      for (let step = 0; step < steps; step += 1) {
        const pending = [...frames.entries()]
        frames.clear()
        if (pending.length === 0) return
        for (const [, callback] of pending) callback(step * 16)
      }
    },
    flushTimers () {
      let ran = 0
      while (timers.size > 0) {
        const pending = [...timers.entries()]
        timers.clear()
        for (const [, callback] of pending) {
          ran += 1
          callback()
        }
      }
      return ran
    },
    appendWorkspaceRow (parent, { workspaceId, expanded = false } = {}) {
      const row = document.createElement('div')
      row.setAttribute('role', 'treeitem')
      row.setAttribute('data-row-key', `workspace:${workspaceId}`)
      row.setAttribute('aria-expanded', expanded ? 'true' : 'false')
      parent.appendChild(row)
      return row
    },
    appendSessionRow (parent, sessionId) {
      const row = document.createElement('div')
      row.setAttribute('role', 'treeitem')
      row.setAttribute('data-row-key', `session:${sessionId}`)
      parent.appendChild(row)
      return row
    },
  }
}
