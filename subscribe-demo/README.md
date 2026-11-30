# subscribe-demo

**dg.run subscriptions** on one small page: list your plans, send the user to pay, read their plan, and unlock a feature for paying users. Plain HTML and TypeScript, no framework. For a fuller app (free tier, trial, pricing cards, gated export) see `pro-notes`.

```ts
const plans = await dg.billing.plans()     // what you sell: key, name, price, kind, interval… (no sign-in needed)
await dg.billing.subscribe('monthly')      // leaves for dg.run to pay (or start a trial), then comes back
const sub = await dg.billing.status()      // null, or { active, plan, currentPeriodEnd, autoRenew, trial, renewalError }
const proof = await dg.billing.entitlement() // signed proof kept on the device: use it to unlock features, works offline
await dg.billing.cancel()                  // stops auto-renew; access lasts until the paid period ends
const back = await dg.billing.checkout     // after paying: { result: 'ok' | 'cancel', plan } (null on other page loads)
```

Your page never touches money or card details: the user confirms the price on dg.run with their own session, and pays from their wallet or by card.

What the page shows:

- **Plans:** one card per plan, built from `plans()`. Nothing is hard-coded, so whatever plans you create show up.
- **Your plan:** trial end, renewal date, "yours for life" or "ended", from `status()`, which the server decides each time.
- **A locked feature:** unlocked while `entitlement()` returns a proof.
- **After paying:** a short "Thanks!" or "Cancelled" message from `checkout`.

## Try it locally

```bash
npm install                  # once, in the repo root
npm run dev                  # the marketplace, http://localhost:3000
cd examples/subscribe-demo
npm install                  # installs dgclient from npm
npm run pack                 # -> subscribe-demo.zip (a prebuilt one is already included)
```

1. Log in at `/login` (code `55555`) → **My apps** → submit subdomain `subscribe-demo` with `subscribe-demo.zip`.
2. **Plans** (button on your app's row) → create these:

   | Key | Name | Type | Price | Other |
   |---|---|---|---|---|
   | `trial` | Free trial | Free trial | free | 14 days |
   | `monthly` | Pro monthly | Subscription | $9.00 | every 1 month |

3. As an admin, open `/admin/projects`, **Test** the version (only free trials work in a preview) and approve it.
4. Open **http://subscribe-demo.localhost:3000/**, sign in and pick a plan. Without a Stripe key the card flow is **simulated** (no money moves); to pay from the wallet, add money in **Profile** first.

## Good to know

- Locking a feature in your page only decides what to *show*; the page is static code a determined user can edit. Keep what really matters behind something you control.
- Prices are fixed per plan. To change one, add a new plan and archive the old one.
- `dg.billing.require('pro')` is a one-line paywall: it returns access, or sends the user to sign in or pay and back. See [Helpers](https://dg.run/docs/app-helpers#gate-a-feature-behind-a-plan).
