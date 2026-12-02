// Presence in one small page: who is looking at the same document right now, and who is typing. `dg.room` does the rest: your page says what
// it is doing with `track`, and hears everyone else with `onChange`. Nothing to host, nothing to store. Plain DOM; text goes in with textContent.
import { createDg, type Member } from 'dgclient'

const dg = createDg({ version: '1.0.0' })

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T

// A room is a name you make up: `kind:id`. Its KIND (`doc`) decides who may join: the read rule of the public collection called `doc`
// (Access tab). With no rule saved, any signed-in user may, so this demo needs no setup.
const KIND = 'doc'
const DOCS = [
  { id: 'roadmap', title: 'Roadmap' },
  { id: 'minutes', title: 'Meeting minutes' },
  { id: 'budget', title: 'Budget' },
]
const IDLE_MS = 2000 // "editing" goes back to "viewing" after this long without a keystroke

type Status = 'viewing' | 'editing'
let docId = DOCS[0].id
let status: Status = 'viewing'
let current: ReturnType<typeof dg.room> | null = null
let stopOnError: (() => void) | null = null
let idle: ReturnType<typeof setTimeout> | undefined

// What went wrong, in words a person can act on. The codes are listed in the docs ("Rooms").
const ERRORS: Record<string, string> = {
  unauthorized: 'Sign in first.',
  forbidden: 'Your account may not join this document.',
  room_full: 'This document already has 100 people in it.',
  too_many_sessions: 'You have this document open in too many tabs.',
  too_many_rooms: 'Too many rooms open at once.',
  state_too_large: 'What your page says about itself is too long.',
}

/** What THIS page says about itself. Other people see it exactly as sent, so it is for showing, never for deciding anything. */
const mine = () => ({ name: (dg.user?.email ?? 'someone').split('@')[0].slice(0, 24), status })

/** A colour that is the same for the same person everywhere. It comes from `member.id`, which the server sets, not from anything a page can claim. */
function colour(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return `hsl(${h % 360} 65% 45%)`
}

/** Everyone in the room, one row per PERSON: the same person in two tabs is two members with the same `id`. */
function render(members: Member[]) {
  const people = new Map<string, Member[]>()
  for (const m of members) people.set(m.id, [...(people.get(m.id) ?? []), m])

  $('#count').textContent = people.size === 1 ? '1 person here' : `${people.size} people here`
  const list = $('#people')
  list.replaceChildren()
  for (const [id, pages] of people) {
    const self = pages.some((p) => p.self)
    // `state` came from the other page: show it, but only as text and only the parts we expect.
    const name = String(pages[0].state.name ?? 'someone').slice(0, 24)
    const editing = pages.some((p) => p.state.status === 'editing')

    const li = document.createElement('li')
    const dot = document.createElement('span')
    dot.className = 'dot'
    dot.style.background = colour(id)
    const label = document.createElement('span')
    label.className = 'name'
    label.textContent = self ? `${name} (you)` : name
    const what = document.createElement('span')
    what.className = editing ? 'tag live' : 'tag'
    what.textContent = editing ? 'editing' : 'viewing'
    li.append(dot, label, what)
    if (pages.length > 1) {
      const tabs = document.createElement('span')
      tabs.className = 'hint'
      tabs.textContent = `${pages.length} tabs`
      li.append(tabs)
    }
    list.append(li)
  }
}

/** Says (again) what this page is doing. Quick changes are sent at most every 100 ms by the SDK, so calling this on every keystroke is fine. */
function say(next: Status) {
  status = next
  void current?.presence.track(mine())
}

async function enter(id: string) {
  // Claim the room first (synchronously), so a second call that arrives while we leave the old one sees it and does not enter twice.
  const previous = current
  // `dg.room(name)` is the same object every time. The connection opens now and closes by itself when the page has left every room.
  const room = (current = dg.room(`${KIND}:${id}`))
  clearTimeout(idle)
  stopOnError?.(); stopOnError = null
  await previous?.leave() // untracks this page and stops listening; the others see you go straight away
  if (current !== room) return // the person already picked something else

  docId = id
  status = 'viewing'
  for (const b of document.querySelectorAll<HTMLButtonElement>('#docs button')) b.setAttribute('aria-pressed', String(b.dataset.id === id))
  $('#doc-title').textContent = DOCS.find((d) => d.id === id)?.title ?? id
  $('#error').textContent = ''

  stopOnError = room.onError((code) => { $('#error').textContent = ERRORS[code] ?? `Something went wrong (${code}).` })
  room.presence.onChange(render) // called with the list once it is known, and after every change
  await room.presence.track(mine()) // "I am here". Kept alive and re-sent after a reconnect by itself.
}

async function leave() {
  const room = current
  current = null
  clearTimeout(idle)
  stopOnError?.(); stopOnError = null
  await room?.leave()
  render([])
}

function refresh() {
  const user = dg.user
  $('#sign-in').hidden = !!user
  $('#sign-out').hidden = !user
  $('#who').textContent = user ? `Signed in as ${user.email}.` : 'Sign in to see who else is here: presence belongs to people, so it needs an account.'
  $('#room').hidden = !user
  if (!user) void leave()
  else if (!current) void enter(docId)
}

$('#sign-in').addEventListener('click', () => void dg.signIn())
$('#sign-out').addEventListener('click', () => void leave().then(() => dg.signOut())) // leave first, so nobody sees a ghost on a shared device

for (const d of DOCS) {
  const b = document.createElement('button')
  b.type = 'button'
  b.dataset.id = d.id
  b.textContent = d.title
  b.addEventListener('click', () => void enter(d.id))
  $('#docs').append(b)
}

// Typing shows "editing" to everyone; a short pause (or leaving the box) goes back to "viewing".
const box = $<HTMLTextAreaElement>('#text')
box.addEventListener('input', () => {
  if (status !== 'editing') say('editing')
  clearTimeout(idle)
  idle = setTimeout(() => say('viewing'), IDLE_MS)
})
box.addEventListener('blur', () => { clearTimeout(idle); if (status === 'editing') say('viewing') })

dg.onChange(refresh)
void dg.ready.then(refresh)
