// Push notifications in one small page. Your page never holds a device address or a key: `dg.push` asks the browser for permission, registers
// this device with dg.run, and sends messages through the channel you made in the dashboard. Plain DOM; text goes in with textContent.
import { createDg, DgError, type PushStatus } from 'dgclient'

const dg = createDg({ version: '1.0.0' })

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T
const CHANNEL = 'chat' // created in Data and users → Notifications: who may send = user, who receives = user

const STATUS: Record<PushStatus, string> = {
  on: 'Notifications are on for this device.',
  off: 'Notifications are off for this device.',
  blocked: 'Your browser is blocking notifications for this app. Allow them in the site settings, then reload.',
  unsupported: 'This browser cannot do push. On iPhone and iPad, add the app to the Home Screen first and open it from there.',
  unavailable: 'Push is not set up on this platform yet. The operator must set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT.',
}

// What went wrong, in words a person can act on. Codes are listed in dgclient's DgErrorCode.
function explain(e: unknown): string {
  if (!(e instanceof DgError)) return 'Something went wrong. Try again.'
  if (e.code === 'forbidden') return `Your account may not send on the "${CHANNEL}" channel.`
  if (e.code === 'unauthorized') return 'Sign in first.'
  if (e.code === 'rate_limited') return 'Too many sends. Wait a moment and try again.'
  if (e.code === 'bad_request') return 'Check the id, the title and the message.'
  return `Could not send (${e.code}).`
}

async function refresh() {
  const user = dg.user
  $('#sign-in').hidden = !!user
  $('#sign-out').hidden = !user
  $('#who').textContent = user ? `Signed in as ${user.email}.` : 'Sign in first: notifications belong to a person.'
  $('#device').hidden = !user
  $('#send').hidden = true
  $('#no-channel').hidden = true
  if (!user) return

  // 2. This device: `status()` says where it stands right now.
  const status = await dg.push.status().catch((): PushStatus => 'unavailable')
  $('#status').textContent = STATUS[status]
  $('#enable').hidden = status !== 'off'
  $('#disable').hidden = status !== 'on'

  // 3. Sending: `channels()` lists what THIS user may do, so the form shows only when it can work. The server still decides on every send.
  const channels = await dg.push.channels().catch(() => [])
  const canSend = channels.some((c) => c.name === CHANNEL && c.canSend)
  $('#send').hidden = !canSend
  $('#no-channel').hidden = canSend
  $('#my-id').textContent = user.id
}

$('#sign-in').addEventListener('click', () => void dg.signIn())
$('#sign-out').addEventListener('click', () => void dg.push.disable().then(() => dg.signOut())) // turn it off first, so a shared device stops buzzing

// Ask from a click, after the page has said why. A "no" is not an error: it comes back as 'blocked' (or 'off' if they just closed the prompt).
$('#enable').addEventListener('click', () => void dg.push.enable().then(refresh, (e) => { $('#status').textContent = explain(e) }))
$('#disable').addEventListener('click', () => void dg.push.disable().then(refresh))

$('#copy').addEventListener('click', () => { if (dg.user) void navigator.clipboard?.writeText(dg.user.id) })

$<HTMLFormElement>('#form').addEventListener('submit', (ev) => {
  ev.preventDefault()
  const title = $<HTMLInputElement>('#title').value.trim()
  const body = $<HTMLInputElement>('#body').value.trim()
  const to = $<HTMLInputElement>('#to').value.trim()
  const btn = $<HTMLButtonElement>('#send-btn')
  btn.disabled = true
  $('#result').textContent = ''
  void dg.push.send({
    channel: CHANNEL,
    to: { users: [to] }, // app user ids (up to 50), or { tag: 'editor' } for everyone holding one tag. Never "everyone": only the dashboard can do that.
    title,
    ...(body ? { body } : {}),
    url: '/', // opened when the notification is tapped: a path inside your app
  }).then(
    () => { $('#result').textContent = 'Sent. You are not told who received it.' },
    (e) => { $('#result').textContent = explain(e) },
  ).finally(() => { btn.disabled = false })
})

dg.onChange(() => void refresh())
void dg.ready.then(refresh)
