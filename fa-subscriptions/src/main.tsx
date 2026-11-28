// طرح‌های اشتراک: نمونه‌ای کوچک و فارسی (راست‌به‌چپ) برای فروش اشتراک در dg.run.
//
// با هوک‌های `dgclient/react`:
//   useBilling()                 هرچه کاربر دارد، همیشه تازه (با تغییر کاربر و پس از بازگشت از پرداخت دوباره خوانده می‌شود):
//     .plans                     طرح‌هایی که ارائه می‌دهید (بدون ورود هم خوانده می‌شود)
//     .entitlement               اثبات امضاشده روی دستگاه؛ برای باز کردن محتوای ویژه و کار آفلاین
//     .subscription              جزئیات اشتراک (تمدید، پایان دوره، خطای کیف پول) از سرور
//     .checkout                  نتیجه‌ی بازگشت از درگاه پرداخت (یک‌بار)
//     .subscribe(key)            کاربر را برای پرداخت/آزمایش به dg.run می‌برد و برمی‌گرداند
//     .cancel()                  تمدید خودکار را متوقف می‌کند (دسترسی تا پایان دوره‌ی پرداخت‌شده می‌ماند)
//   useI18n()                    رقم‌ها و تاریخ جلالی به شیوه‌ی زبان فارسی
//
// صفحه‌ی شما هرگز کارت نمی‌بیند و پولی جابه‌جا نمی‌کند: کاربر در dg.run تأیید می‌کند.
import { StrictMode, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { createDg, type DgError, type Plan } from 'dgclient'
import { DgProvider, useBilling, useI18n, useUser, type I18nHelpers } from 'dgclient/react'

const dg = createDg({ locale: 'fa' }) // اعداد فارسی و تقویم جلالی

/** همه‌ی جزیره‌ها همین تنظیمات را می‌خواهند، پس یک بار بارگذاری می‌شود و با هم تازه می‌شوند. */
const BILLING = { plans: true }

/** طرحی که کاربر پیش از ورود انتخاب کرده است، تا بعد از ورود خودکار باز شود. */
const PENDING = 'fa-subscriptions:plan'
const PENDING_TTL = 10 * 60_000

const errorText = (e: unknown) => {
  const code = (e as DgError)?.code
  const map: Record<string, string> = {
    unauthorized: 'نشست شما پایان یافته است. دوباره وارد شوید.',
    plan_not_found: 'این طرح دیگر در دسترس نیست.',
    not_recurring: 'فقط اشتراک‌های دوره‌ای قابل لغو هستند.',
    network_error: 'اتصال به سرور برقرار نشد. دوباره تلاش کنید.',
  }
  return map[code] ?? `خطایی رخ داد (${code ?? 'نامشخص'}).`
}

/* ------------------------------------------------------------ قالب‌بندی */

const INTERVAL: Record<'week' | 'month' | 'year', string> = { week: 'هفته', month: 'ماه', year: 'سال' }
const money = (p: Plan, { number }: I18nHelpers) =>
  `${number(p.price, p.currency === 'IRR' ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${p.currency === 'IRR' ? 'ریال' : 'دلار'}`
function priceText(p: Plan, i18n: I18nHelpers) {
  const nf = i18n.number
  if (p.kind === 'trial') return `رایگان برای ${nf(p.trialDays)} روز`
  if (p.kind === 'recurring') {
    const every = p.interval ? `هر ${p.intervalCount > 1 ? `${nf(p.intervalCount)} ` : ''}${INTERVAL[p.interval]}` : ''
    return `${money(p, i18n)} ${every}`.trim()
  }
  return p.durationDays > 0 ? `${money(p, i18n)} برای ${nf(p.durationDays)} روز` : `${money(p, i18n)}، یک‌بار برای همیشه`
}
const daysLeft = (end: number) => Math.max(0, Math.ceil((end - Date.now()) / 86_400_000))

/* ------------------------------------------------------------ اجزا */

function AuthBar() {
  const { user, signIn, signOut } = useUser()
  if (!user) return <button className="primary" onClick={() => void signIn()}>ورود با dg.run</button>
  return (
    <span className="who">
      {user.email}
      <button onClick={() => void signOut()}>خروج</button>
    </span>
  )
}

/** پیام «انجام شد» یا «لغو شد»، یک‌بار، پس از بازگشت از صفحه‌ی پرداخت. طرح هم خودکار دوباره خوانده می‌شود. */
function Banner() {
  const { checkout } = useBilling(BILLING)
  if (!checkout) return null
  const ok = checkout.result === 'ok'
  return <p className={`banner${ok ? '' : ' warn'}`} role="status">{ok ? 'پرداخت انجام شد. اگر طرح هنوز فعال نشده، چند لحظه صبر کنید.' : 'پرداخت لغو شد. مبلغی کسر نشد.'}</p>
}

function Status() {
  const { user } = useUser()
  const { number, date } = useI18n()
  const { loading, subscription: sub, entitlement: ent, cancel } = useBilling(BILLING)
  const [error, setError] = useState('')

  if (!user) return <p>برای دیدن وضعیت اشتراک، وارد شوید.</p>
  if (loading && !sub && !ent) return <p>در حال بارگذاری…</p>

  if (!sub && ent) {
    return (
      <p>
        <span className="badge pro">فعال</span> طرح «{ent.plan}» روی این دستگاه تأیید شده
        {ent.periodEnd ? ` تا ${date(ent.periodEnd)}` : ''}. برای دیدن جزئیات تمدید به اینترنت وصل شوید.
      </p>
    )
  }
  if (!sub) return <p>شما در طرح <strong>رایگان</strong> هستید. یکی از طرح‌های زیر را انتخاب کنید.</p>

  const p = sub.plan
  const name = p?.name ?? 'طرح شما'
  let line: string
  if (!sub.active) line = `طرح «${name}»${sub.currentPeriodEnd ? ` در ${date(sub.currentPeriodEnd)}` : ''} به پایان رسید. به طرح رایگان بازگشتید.`
  else if (sub.currentPeriodEnd === null) line = `طرح «${name}»: همیشگی است.`
  else if (sub.trial) line = `آزمایش رایگان: ${number(daysLeft(sub.currentPeriodEnd))} روز باقی مانده (پایان ${date(sub.currentPeriodEnd)}).`
  else if (sub.autoRenew) line = `طرح «${name}»: در ${date(sub.currentPeriodEnd)} از کیف پول dg.run تمدید می‌شود.`
  else line = `طرح «${name}»: تا ${date(sub.currentPeriodEnd)} فعال است و تمدید نمی‌شود.`

  return (
    <>
      <p>
        <span className={`badge${sub.active ? ' pro' : ''}`}>{sub.active ? 'فعال' : 'پایان‌یافته'}</span> {line}
      </p>
      {sub.renewalError && (
        <p className="error" role="alert">آخرین تمدید ناموفق بود چون کیف پول خالی بود. در dg.run کیف پول را شارژ کنید و دوباره مشترک شوید.</p>
      )}
      {sub.active && sub.autoRenew && (
        <button onClick={() => void cancel().then(() => setError(''), (e) => setError(errorText(e)))}>توقف تمدید خودکار</button>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  )
}

function Pricing() {
  const { user, signIn } = useUser()
  const i18n = useI18n()
  const { loading, plans, subscription: sub, entitlement: ent, error: loadError, subscribe } = useBilling(BILLING)
  const [error, setError] = useState('')
  const auto = useRef(false)

  // طرحی که پیش از ورود انتخاب شده بود: بعد از ورود، یک‌بار خودکار بازش کن.
  useEffect(() => {
    if (!user || auto.current) return
    auto.current = true
    let pending: { key?: string; at?: number } | null = null
    try { pending = JSON.parse(localStorage.getItem(PENDING) ?? 'null') } catch { /* نامعتبر */ }
    try { localStorage.removeItem(PENDING) } catch { /* حافظه‌ی مسدود */ }
    if (!pending?.key || Date.now() - Number(pending.at) > PENDING_TTL) return
    subscribe(pending.key).catch((e) => setError(errorText(e)))
  }, [user, subscribe])

  async function pick(p: Plan) {
    setError('')
    if (!user) {
      try { localStorage.setItem(PENDING, JSON.stringify({ key: p.key, at: Date.now() })) } catch { /* بدون حافظه هم ادامه بده */ }
      await signIn()
      return
    }
    try { await subscribe(p.key) } catch (e) { setError(errorText(e)) }
  }

  if ((error || loadError) && plans.length === 0) return <p className="error" role="alert">{error || errorText(loadError)}</p>
  if (loading && plans.length === 0) return <p>در حال بارگذاری…</p>
  if (plans.length === 0) return <p>هنوز طرحی ساخته نشده است. در پیشخوان dg.run (برنامه‌های من ← طرح‌ها) چند طرح بسازید.</p>

  const held = ent?.plan // فقط اثبات فعال؛ اشتراک تمام‌شده هم در `subscription` هست ولی طرح فعلی نیست
  const lifetime = !!ent && ent.periodEnd === null
  return (
    <>
      <div className="plans">
        {plans.map((p) => {
          const trialSpent = p.kind === 'trial' && !!(sub ?? ent) // آزمایش برای هر کاربر فقط یک‌بار
          const current = held === p.key
          const label = p.kind === 'trial' ? 'شروع آزمایش رایگان' : p.kind === 'recurring' ? 'انتخاب این طرح' : 'خرید'
          const blocked = current || lifetime || trialSpent || (p.kind === 'trial' && !!held)
          return (
            <div key={p.key} className={`plan${current ? ' current' : ''}`}>
              <h3>{p.name}</h3>
              <div className="price">{priceText(p, i18n)}</div>
              {p.description && <p>{p.description}</p>}
              {p.features.length > 0 && <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>}
              <button className="primary" disabled={blocked} onClick={() => void pick(p)}>
                {current ? 'طرح فعلی' : trialSpent ? 'آزمایش استفاده شد' : lifetime ? 'دسترسی همیشگی' : user ? label : 'برای ادامه وارد شوید'}
              </button>
            </div>
          )
        })}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="hint">پرداخت در dg.run انجام می‌شود، از کیف پول یا با کارت. اشتراک‌ها تا وقتی متوقفشان نکنید از کیف پول تمدید می‌شوند.</p>
    </>
  )
}

/** محتوای ویژه: فقط با یک طرح فعال باز می‌شود، و از اثبات امضاشده استفاده می‌کند (آفلاین هم). */
function Premium() {
  const { user } = useUser()
  const { date } = useI18n()
  const { loading, subscription: sub, entitlement: ent } = useBilling(BILLING)

  if (!user) return <p>برای دیدن محتوای ویژه وارد شوید.</p>
  if (loading && !ent) return <p>در حال بررسی…</p>
  if (!ent) {
    return (
      <div className="locked">
        <strong>این بخش قفل است.</strong>
        <p>با فعال بودن هر یک از طرح‌ها باز می‌شود. یکی از طرح‌های بالا را انتخاب کنید.</p>
      </div>
    )
  }
  return (
    <div className="unlocked">
      <p><span className="badge pro">باز شد</span> طرح «{ent.plan}»{ent.periodEnd ? ` تا ${date(ent.periodEnd)}` : ' (همیشگی)'}.</p>
      <ul>
        <li>این خط نمونه‌ای از محتوای ویژه است: فقط مشترکان آن را می‌بینند.</li>
        <li>بررسی دسترسی با اثبات امضاشده روی دستگاه انجام می‌شود، پس آفلاین هم کار می‌کند.</li>
        <li>جزئیات تمدید (اگر آنلاین باشید): {sub?.autoRenew ? 'تمدید خودکار روشن است.' : sub?.active ? 'تمدید خودکار خاموش است.' : '—'}</li>
      </ul>
    </div>
  )
}

// هر جزیره ریشه‌ی React خودش را دارد، پس هر کدام فراهم‌کننده را می‌گیرد: همه یک کلاینت (یک نشست، یک اتصال) را شریک‌اند.
const mount = (id: string, node: ReactNode) => createRoot(document.getElementById(id)!).render(<StrictMode><DgProvider client={dg}>{node}</DgProvider></StrictMode>)
mount('auth', <AuthBar />)
mount('banner', <Banner />)
mount('status-app', <Status />)
mount('plans-app', <Pricing />)
mount('premium-app', <Premium />)
