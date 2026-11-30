// Plans and subscriptions in one small page. Your page never handles money: it lists the plans, asks the SDK to send the user to dg.run to
// pay, and then asks who has access. Plain DOM; text goes in with textContent.
import { createDg, type Plan } from 'dgclient'

const dg = createDg({ version: '1.0.0' })

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T
const money = (p: Plan) => new Intl.NumberFormat(undefined, { style: 'currency', currency: p.currency, maximumFractionDigits: p.currency === 'IRR' ? 0 : 2 }).format(p.price)
const day = (ms: number) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(ms)
const priceText = (p: Plan) =>
  p.kind === 'trial' ? `Free for ${p.trialDays} days`
  : p.kind === 'recurring' ? `${money(p)} / ${p.interval}`
  : p.durationDays > 0 ? `${money(p)} for ${p.durationDays} days` : `${money(p)}, once`

// 1. What you sell: anyone can read it, signed in or not. Plans are created in My apps → Plans.
async function showPlans(currentKey: string | null) {
  const plans = await dg.billing.plans()
  $('#no-plans').hidden = plans.length > 0
  $('#plans').replaceChildren(...plans.map((p) => {
    const card = document.createElement('div')
    card.className = `plan${p.key === currentKey ? ' current' : ''}`
    const name = document.createElement('h3'); name.textContent = p.name
    const price = document.createElement('p'); price.textContent = priceText(p)
    const btn = document.createElement('button'); btn.textContent = p.key === currentKey ? 'Your plan' : 'Choose'; btn.disabled = p.key === currentKey
    // 2. Pay: leaves for dg.run, where the user confirms the price, then comes back to this page. (Signed out? It asks them to sign in first.)
    btn.addEventListener('click', () => void (dg.user ? dg.billing.subscribe(p.key) : dg.signIn()))
    card.append(name, price, btn)
    return card
  }))
}

// 3. Who has access: `status()` is decided by the server right now. Check `active`: an ended plan is still returned, with active: false.
async function showStatus() {
  const user = dg.user
  $('#sign-in').hidden = !!user
  $('#sign-out').hidden = !user
  $('#cancel').hidden = true
  if (!user) { $('#status').textContent = 'Sign in to see your plan.'; return null }
  const sub = await dg.billing.status().catch(() => null)
  if (!sub?.active) {
    $('#status').textContent = sub ? 'Your plan has ended. You are on Free.' : 'You are on the Free plan.'
    return null
  }
  const end = sub.currentPeriodEnd
  $('#status').textContent = `Pro (${sub.plan?.name ?? 'your plan'}): ` + (end === null ? 'yours for life.' : sub.trial ? `free trial until ${day(end)}.` : sub.autoRenew ? `renews on ${day(end)}.` : `active until ${day(end)}, will not renew.`)
  $('#cancel').hidden = !sub.autoRenew
  return sub.plan?.key ?? null
}

// 4. A feature for paying users only. `entitlement()` is a signed proof kept on the device, so this also works offline.
async function showGate() {
  const proof = await dg.billing.entitlement()
  $('#locked').hidden = !!proof
  $('#unlocked').hidden = !proof
}

async function refresh() {
  const key = await showStatus()
  await showPlans(key)
  await showGate()
}

$('#sign-in').addEventListener('click', () => void dg.signIn())
$('#sign-out').addEventListener('click', () => void dg.signOut())
$('#cancel').addEventListener('click', () => void dg.billing.cancel().then(refresh)) // stops auto-renew; access lasts until the paid period ends

// After paying, the user lands back here: `checkout` resolves with { result: 'ok' | 'cancel' } (null on any other page load).
void dg.billing.checkout.then((r) => { if (r) $('#banner').textContent = r.result === 'ok' ? 'Thanks! Your plan is active.' : 'Checkout cancelled. Nothing was charged.'; $('#banner').hidden = !r })
dg.onChange(() => void refresh())
void dg.ready.then(refresh)
