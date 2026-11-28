// Sign in with dg.run in a few lines. No passwords, keys or configuration: the SDK sends the browser to dg.run, the user allows the app,
// and they come back signed in. Plain DOM; text goes in with textContent.
import { createDg } from 'dgclient'

const dg = createDg({ version: '1.0.0' })

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T

// `dg.user` is null when signed out, else { id, email, permissions }.
// `id` is stable for this user in THIS app (it differs in every other app), so it is safe to use as a key.
function render() {
  const user = dg.user
  $('#signed-out').hidden = !!user
  $('#signed-in').hidden = !user
  if (!user) return
  $('#email').textContent = user.email
  $('#id').textContent = user.id
  $('#tags').textContent = user.permissions.length ? user.permissions.join(', ') : '(none)'
}

$('#sign-in').addEventListener('click', () => {
  // Leaves for dg.run, then returns to this page. Optional: dg.signIn({ returnTo: '/some/page' })
  dg.signIn().catch((e) => { $('#problem').textContent = `Could not start sign-in (${e.code ?? 'error'}).` })
})
$('#sign-out').addEventListener('click', () => void dg.signOut())

render() // first paint: signed out, until `ready` says otherwise
dg.onChange(render) // fires on sign-in, sign-out, a change of the user's tags, or the server ending the session
void dg.ready.then(render) // `ready` finishes a sign-in if the user just came back from dg.run, or restores the 30-day session
