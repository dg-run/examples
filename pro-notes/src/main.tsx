// Pro Notes: the dg.run subscriptions API in one small app, through the React hooks of `dgclient/react`.
//
//   useBilling()      what the user holds, kept current: `entitlement` (a signed proof kept on the device, verified offline for up to 15 days),
//                     `subscription` (the details for the "Your plan" panel; `active` is decided by the server at that moment), `plans`,
//                     and `checkout` (how the trip to the pay page ended, once, when the user comes back)
//   billing.subscribe(key)   sends the user to dg.run to pay (or start a trial), then back here
//   billing.cancel()         stops auto-renewal (access lasts until the end of what was paid), then reads the subscription again
//   useCollection()   the notes, live, with `put` / `remove` that refresh the list
//   useI18n()         money and dates the way the user's language writes them
//
// Your page never touches money or card details: the user confirms on dg.run, which is why an app can't charge anyone.
import { StrictMode, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { createDg, type DgError, type Plan } from 'dgclient'
import { DgProvider, useBilling, useCollection, useI18n, useUser, type I18nHelpers } from 'dgclient/react'

const FREE_NOTES = 3
interface Note { text: string }

const dg = createDg()
const notes = dg.db.collection<Note>('notes')
const NOTES_QUERY = { orderBy: 'createdAt', desc: true } as const

/** Every island asks for the same billing settings, so they share ONE load of the plans and the subscription and refresh together. */
const BILLING = { plans: true }

const errorText = (e: unknown) => {
  const { code } = e as DgError
  return code === 'unauthorized' ? 'Your session ended. Sign in again.' : `Something went wrong (${code}).`
}

/* ------------------------------------------------------------ formatting */

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
/** `money` writes a price in the plan's own currency (USD or IRR) the way the user's language does. */
function priceText(p: Plan, { money }: I18nHelpers) {
  const price = money(p.price, p.currency)
  if (p.kind === 'trial') return `Free for ${plural(p.trialDays, 'day')}`
  if (p.kind === 'recurring') return `${price} / ${p.intervalCount > 1 ? `${p.intervalCount} ` : ''}${p.interval}${p.intervalCount > 1 ? 's' : ''}`
  return p.durationDays > 0 ? `${price} for ${plural(p.durationDays, 'day')}` : `${price}, once`
}
const daysLeft = (end: number) => Math.max(0, Math.ceil((end - Date.now()) / 86_400_000))

/* ------------------------------------------------------------ components */

function AuthBar() {
  const { user, signIn, signOut } = useUser()
  if (!user) return <button className="primary" onClick={() => void signIn()}>Sign in with dg</button>
  return <>{user.email} <button onClick={() => void signOut()}>Sign out</button></>
}

/** "Thanks!" / "Cancelled", once, after coming back from the pay page. The plan is re-read for us. */
function Banner() {
  const { checkout } = useBilling(BILLING)
  if (!checkout) return null
  return <p className="banner" role="status">{checkout.result === 'ok' ? 'Thanks! Your plan is active.' : 'Checkout cancelled. Nothing was charged.'}</p>
}

function Status() {
  const { user } = useUser()
  const { date } = useI18n()
  const { loading, subscription: sub, entitlement: ent, cancel } = useBilling(BILLING)
  const [error, setError] = useState('')

  if (!user) return <p>Sign in to see your plan.</p>
  if (loading && !sub && !ent) return <p>Loading…</p>
  if (!sub && ent) return <p><span className="badge pro">Pro</span> {ent.plan} (checked on this device{ent.periodEnd ? `, until ${date(ent.periodEnd)}` : ''}). Connect to see renewal details.</p>
  if (!sub) return <p>You're on the <strong>Free</strong> plan: up to {FREE_NOTES} notes.</p>

  const p = sub.plan
  const name = p?.name ?? 'your plan'
  let line: string
  if (!sub.active) line = `${name} ended${sub.currentPeriodEnd ? ` on ${date(sub.currentPeriodEnd)}` : ''}. You're back on the Free plan.`
  else if (sub.currentPeriodEnd === null) line = `${name}: yours for life.`
  else if (sub.trial) line = `Free trial: ${plural(daysLeft(sub.currentPeriodEnd), 'day')} left (ends ${date(sub.currentPeriodEnd)}).`
  else if (sub.autoRenew) line = `${name}: renews on ${date(sub.currentPeriodEnd)} from your dg.run wallet.`
  else line = `${name}: active until ${date(sub.currentPeriodEnd)}. It won't renew.`

  return (
    <>
      <p><span className={`badge${sub.active ? ' pro' : ''}`}>{sub.active ? 'Pro' : 'Free'}</span> {line}</p>
      {sub.renewalError && <p className="error" role="alert">The last renewal failed because your wallet was empty. Add money at dg.run, then subscribe again.</p>}
      {sub.active && sub.autoRenew && (
        <button onClick={() => cancel().then(() => setError(''), (e) => setError(errorText(e)))}>Stop auto-renew</button>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  )
}

function Notes() {
  const { user } = useUser()
  const billing = useBilling(BILLING)
  // Private: it loads only while somebody is signed in. `put` and `remove` refresh the list when they are done.
  const { items, error: listError, put, remove } = useCollection(notes, NOTES_QUERY)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const pro = billing.has() // the signed proof, so Pro features also work offline

  if (!user) return <p>Sign in to keep private notes.</p>
  const full = !pro && items.length >= FREE_NOTES

  async function add(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try { await put({ text }); setText('') } catch (err) { setError(errorText(err)) }
  }
  function exportNotes() {
    const url = URL.createObjectURL(new Blob([items.map((i) => i.data.text).join('\n')], { type: 'text/plain' }))
    Object.assign(document.createElement('a'), { href: url, download: 'notes.txt' }).click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <form onSubmit={add}>
        <input className="wide" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a note" maxLength={500} required disabled={full} />
        <button className="primary" disabled={full}>Add</button>
        {pro && <button type="button" onClick={exportNotes} disabled={items.length === 0}>Export (Pro)</button>}
      </form>
      {full && <p>You've used your {FREE_NOTES} free notes. <a href="#pricing">Pick a plan</a> for unlimited notes.</p>}
      {(error || listError) && <p className="error" role="alert">{error || errorText(listError)}</p>}
      <ul>
        {items.map((n) => (
          <li key={n.key}>
            {/* React escapes text: never use dangerouslySetInnerHTML for anything a user wrote. */}
            <span>{n.data.text}</span>
            <button onClick={() => remove(n.key).catch((e) => setError(errorText(e)))}>Delete</button>
          </li>
        ))}
      </ul>
    </>
  )
}

function Pricing() {
  const { user, signIn } = useUser()
  const i18n = useI18n()
  const { loading, plans, subscription: sub, entitlement: ent, error: loadError, subscribe } = useBilling(BILLING)
  const [error, setError] = useState('')

  if (error || loadError) return <p className="error" role="alert">{error || errorText(loadError)}</p>
  if (loading && plans.length === 0) return <p>Loading…</p>
  if (plans.length === 0) return <p>No plans yet. Create some in the dg.run dashboard (My apps → Plans).</p>

  const held = ent?.plan
  const lifetime = !!ent && ent.periodEnd === null
  return (
    <>
      <div className="plans">
        {plans.map((p) => {
          const trialSpent = p.kind === 'trial' && !!(sub ?? ent) // a trial is once per user: any earlier subscription used it up
          const label = p.kind === 'trial' ? 'Start free trial' : p.kind === 'recurring' ? 'Subscribe' : 'Buy'
          return (
            <div key={p.key} className={`plan${held === p.key ? ' current' : ''}`}>
              <h3>{p.name}</h3>
              <div className="price">{priceText(p, i18n)}</div>
              {p.description && <p>{p.description}</p>}
              {p.features.length > 0 && <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>}
              <button className="primary" disabled={held === p.key || trialSpent || lifetime || (p.kind === 'trial' && !!held)}
                onClick={() => (user ? subscribe(p.key) : signIn()).catch((e) => setError(errorText(e)))}>
                {held === p.key ? 'Current plan' : trialSpent ? 'Trial used' : user ? label : 'Sign in to continue'}
              </button>
            </div>
          )
        })}
      </div>
      <p>You pay on dg.run, from your wallet or by card. Subscriptions renew from your wallet until you stop them.</p>
    </>
  )
}

// Each island is its own React root, so each gets the provider: they share the one client (one session, one connection).
const mount = (id: string, node: ReactNode) => createRoot(document.getElementById(id)!).render(<StrictMode><DgProvider client={dg}>{node}</DgProvider></StrictMode>)
mount('auth', <AuthBar />)
mount('banner', <Banner />)
mount('status-app', <Status />)
mount('notes-app', <Notes />)
mount('plans-app', <Pricing />)
