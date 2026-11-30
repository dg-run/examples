// A live list with create, read, update and delete: the smallest useful use of dg.db. No sign-in: the collection rules allow everyone. Plain DOM (no framework); text is always put in
// with textContent / .value, never innerHTML, so nothing a user types can run as code.
import { createDg, type Doc } from 'dgclient'

interface Todo { text: string; done: boolean }

const dg = createDg({ version: '1.0.0' })
// A public collection, shared by everyone. By default only signed-in users may create and only the creator may change, so for this demo
// set the rules in My apps -> Data and users -> Access -> Collection rules: todos  read: *  create: *  update: *  delete: *
const todos = dg.db.collection<Todo>('todos', 'public')

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T
const list = $<HTMLUListElement>('#list')
const problem = $<HTMLParagraphElement>('#problem')

/** Run a write; show the error instead of throwing. */
const errorText = (code?: string) =>
  code === 'unauthorized' || code === 'forbidden'
    ? `Not allowed (${code}). Set the rules for "todos" to * in My apps -> Data and users -> Access.`
    : `Something went wrong (${code ?? 'error'}).`

async function run(action: () => Promise<unknown>) {
  problem.textContent = ''
  try { await action() } catch (e) { problem.textContent = errorText((e as { code?: string }).code) }
}

// READ: draw the items. Called by `live` below.
function render(items: Doc<Todo>[]) {
  $('#empty').hidden = items.length > 0
  list.replaceChildren(...items.map((d) => {
    const li = document.createElement('li')

    const box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = d.data.done
    box.addEventListener('change', () => run(() => todos.patch(d.key, { done: box.checked }))) // UPDATE: a shallow merge

    const text = document.createElement('input')
    text.type = 'text'
    text.value = d.data.text
    text.className = d.data.done ? 'done' : ''
    text.maxLength = 200
    text.addEventListener('change', () => { const v = text.value.trim(); if (v) void run(() => todos.patch(d.key, { text: v })); else text.value = d.data.text })

    const del = document.createElement('button')
    del.textContent = 'Delete'
    del.addEventListener('click', () => run(() => todos.delete(d.key))) // DELETE

    li.append(box, text, del)
    return li
  }))
}

// CREATE: `put` with no key makes a new document with a random key.
$<HTMLFormElement>('#add').addEventListener('submit', (e) => {
  e.preventDefault()
  const input = $<HTMLInputElement>('#new')
  const value = input.value.trim()
  if (!value) return
  input.value = ''
  void run(() => todos.put({ text: value, done: false }))
})

// LIVE: `live` lists now, and again after every change anyone makes (pushed over a WebSocket the SDK opens by itself, e.g. from a second tab).
// It returns a function that stops it. Without a working socket it lists every 15 seconds instead.
// No sign-in anywhere: access is decided only by the collection rules you set in the dashboard.
todos.live({ orderBy: 'createdAt', desc: true }, (page) => render(page.items), { onError: (e) => { problem.textContent = errorText(e.code) } })
