// A small app that shows `dg.stats`: what to call and what it sends. The owner reads the numbers under My apps -> Statistics.
// Plain DOM, no framework. Text from the page is always put in with textContent, never as HTML.
import { createDg } from 'dgclient'

// `version` is optional: a label of this build, stored with every event so you can compare versions.
const dg = createDg({ version: '1.0.0' })

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T
const echo = $<HTMLOListElement>('#echo')

/** Shows on the page what we asked dg.stats to send (the server keeps its own copy). */
function show(kind: 'view' | 'event', text: string) {
  const li = document.createElement('li')
  const tag = document.createElement('span')
  tag.className = `kind ${kind}`
  tag.textContent = kind === 'view' ? 'page' : 'event'
  li.append(tag, document.createTextNode(` ${text}`))
  echo.prepend(li)
  while (echo.children.length > 50) echo.lastElementChild?.remove()
}

/* ---- page views.
   `dg.stats.pages()` counts this page and every later change of path (pushState, Back, Forward) on its own.
   This demo uses #hash routes, which don't change the path, so it counts each view itself with `page(path)`. */
const titles: Record<string, string> = { '/': 'Collect statistics from your app', '/shop': 'Shop', '/about': 'About' }
let current = ''
function route() {
  const path = location.hash.slice(1) in titles ? location.hash.slice(1) : '/'
  document.querySelectorAll<HTMLAnchorElement>('nav a').forEach((a) => (a.dataset.route === path ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
  $('#title').textContent = titles[path]
  if (path === current) return
  current = path
  dg.stats.page(path) // the query and hash of a real URL are never sent: only the path you pass
  show('view', path)
}
addEventListener('hashchange', route)
route()

/* ---- your own events */
let n = 0
const actions: Record<string, () => void> = {
  signup: () => {
    dg.stats.track('signup') // a name is enough
    show('event', 'signup')
  },
  add: () => {
    // Extra fields: flat values only (text, number, true/false, null). Don't put personal data here.
    dg.stats.track('add-to-cart', { sku: 'tee-blue', qty: 2, gift: false })
    show('event', 'add-to-cart { sku, qty, gift }')
  },
  burst: () => {
    // 25 events go out as two requests (20 + 5).
    for (let i = 0; i < 25; i++) dg.stats.track('burst', { i: ++n })
    show('event', 'burst ×25 (two requests)')
  },
  flush: () => {
    void dg.stats.flush() // events also go every 5 seconds and when the page closes
    show('event', 'Sent what was queued')
  },
}
document.addEventListener('click', (e) => {
  const act = (e.target as HTMLElement).closest<HTMLElement>('button[data-act]')?.dataset.act
  if (act) actions[act]?.()
})
