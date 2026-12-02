// Ephemeral broadcast in one small page: everyone's mouse (or finger) moves on a shared board, live, and nothing is stored. `room.broadcast.send`
// says it to everyone else right now; `room.broadcast.on` hears it. Reload the page and the board is empty again: that is the point.
// Plain DOM; text goes in with textContent.
import { createDg, type Member } from 'dgclient'

const dg = createDg({ version: '1.0.0' })

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T

// The room's KIND is `board`: who may join is the read rule of the public collection called `board` (Access tab), or any signed-in user when none is saved.
const ROOM = 'board:main'
const SEND_EVERY_MS = 70 // about 14 a second. The server allows 20 a second per connection and drops the rest, so throttle what you send.
const FADE_AFTER_MS = 3000 // a cursor that stopped talking is gone: nothing was stored, so there is nothing to remember
const EMOJI = ['👍', '🎉', '❤️', '😂']

let emoji = EMOJI[0]
let lastSent = 0
let sent = 0
let heard = 0

interface Cursor { el: HTMLElement; seen: number }
const cursors = new Map<string, Cursor>() // key: who and which page (`from.id` is verified; `from.cid` tells two tabs of one person apart)
const names = new Map<string, string>() // `id|cid` -> the name that page said about itself with presence (for showing only)

const room = dg.room(ROOM)
let leaveRoom: (() => void) | null = null

function colour(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return `hsl(${h % 360} 65% 45%)`
}

/** Anything that came from another page is untrusted: take only numbers, clamp them, and ignore the rest. */
const unit = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null)

function place(el: HTMLElement, x: number, y: number) {
  el.style.left = `${x * 100}%`
  el.style.top = `${y * 100}%`
}

function label(id: string, cid?: string): string {
  return names.get(`${id}|${cid ?? ''}`) ?? `guest ${id.slice(0, 4)}`
}

function cursorFor(id: string, cid: string | undefined): Cursor {
  const key = `${id}|${cid ?? ''}`
  let c = cursors.get(key)
  if (!c) {
    const el = document.createElement('div')
    el.className = 'cursor'
    el.style.setProperty('--c', colour(id))
    const arrow = document.createElement('span')
    arrow.className = 'arrow'
    arrow.textContent = '➤'
    const tag = document.createElement('span')
    tag.className = 'tag'
    tag.textContent = label(id, cid)
    el.append(arrow, tag)
    $('#stage').append(el)
    cursors.set(key, (c = { el, seen: Date.now() }))
  }
  return c
}

function burst(x: number, y: number, what: string) {
  const el = document.createElement('div')
  el.className = 'burst'
  el.textContent = what
  place(el, x, y)
  $('#stage').append(el)
  setTimeout(() => el.remove(), 1500)
}

/** Everyone's name comes from presence (what each page said about itself), so a label can follow a cursor. */
function onPeople(members: Member[]) {
  names.clear()
  for (const m of members) names.set(`${m.id}|${m.cid}`, String(m.state.name ?? '').slice(0, 24) || `guest ${m.id.slice(0, 4)}`)
  for (const [key, c] of cursors) c.el.querySelector('.tag')!.textContent = names.get(key) ?? `guest ${key.slice(0, 4)}`
  const others = members.filter((m) => !m.self).length
  $('#people').textContent = others === 1 ? '1 other here' : `${others} others here`
}

function start() {
  const user = dg.user
  if (!user || leaveRoom) return
  const name = user.email.split('@')[0].slice(0, 24)

  // Hearing: `from.id` is who sent it (set by the server, never by the sender), `from.cid` is only a label for that page. You never hear yourself.
  const offCursor = room.broadcast.on<{ x?: unknown; y?: unknown }>('cursor', (p, from) => {
    const x = unit(p?.x), y = unit(p?.y)
    if (x === null || y === null) return
    heard++
    const c = cursorFor(from.id, from.cid)
    c.seen = Date.now()
    place(c.el, x, y)
  })
  const offReact = room.broadcast.on<{ x?: unknown; y?: unknown; emoji?: unknown }>('react', (p) => {
    const x = unit(p?.x), y = unit(p?.y)
    if (x === null || y === null || typeof p?.emoji !== 'string' || !EMOJI.includes(p.emoji)) return // only the emoji we offer, nothing else
    heard++
    burst(x, y, p.emoji)
  })
  const offPeople = room.presence.onChange(onPeople) // names for the labels, and a head count
  const offError = room.onError((code) => {
    $('#note').textContent = code === 'rate_limited' ? 'Sending too fast: some movements were dropped.' : code === 'forbidden' ? 'Your account may not join this board.' : `Something went wrong (${code}).`
  })
  void room.presence.track({ name })

  leaveRoom = () => { offCursor(); offReact(); offPeople(); offError(); void room.leave(); leaveRoom = null }
}

function stop() {
  leaveRoom?.()
  for (const c of cursors.values()) c.el.remove()
  cursors.clear()
}

/** Pointer position as 0..1 of the board, so every screen size agrees. */
function where(ev: PointerEvent): { x: number; y: number } {
  const r = $('#stage').getBoundingClientRect()
  return { x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height }
}

const stage = $('#stage')
stage.addEventListener('pointermove', (ev) => {
  const now = Date.now()
  if (now - lastSent < SEND_EVERY_MS) return // throttle: the newest position goes out on the next move
  const { x, y } = where(ev)
  if (room.broadcast.send('cursor', { x, y })) { lastSent = now; sent++ } // false while not in the room yet, or offline: nothing is queued, so nothing is sent later
})
stage.addEventListener('pointerdown', (ev) => {
  const { x, y } = where(ev)
  burst(x, y, emoji) // the sender never hears its own message, so draw it here
  if (room.broadcast.send('react', { x, y, emoji })) sent++
})

for (const e of EMOJI) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = e
  b.setAttribute('aria-pressed', String(e === emoji))
  b.addEventListener('click', () => {
    emoji = e
    for (const o of document.querySelectorAll('#emoji button')) o.setAttribute('aria-pressed', String(o === b))
  })
  $('#emoji').append(b)
}

// Once a second: forget cursors that went quiet, and show how much is flowing.
setInterval(() => {
  const now = Date.now()
  for (const [key, c] of cursors) if (now - c.seen > FADE_AFTER_MS) { c.el.remove(); cursors.delete(key) }
  $('#rate').textContent = `sent ${sent}/s · heard ${heard}/s`
  sent = 0; heard = 0
}, 1000)

function refresh() {
  const user = dg.user
  $('#sign-in').hidden = !!user
  $('#sign-out').hidden = !user
  $('#who').textContent = user ? `Signed in as ${user.email}.` : 'Sign in to share the board: only signed-in people can join a room.'
  $('#board').hidden = !user
  if (user) start()
  else stop()
}

$('#sign-in').addEventListener('click', () => void dg.signIn())
$('#sign-out').addEventListener('click', () => { stop(); void dg.signOut() })

dg.onChange(refresh)
void dg.ready.then(refresh)
