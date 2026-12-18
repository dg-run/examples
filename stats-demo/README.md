# stats-demo

A tiny app (plain HTML and TypeScript, no framework) that shows **`dg.stats`**: how an app counts page views and its own events, and how the owner reads and exports them.

```ts
const dg = createDg({ version: '1.0.0' })        // `version` is optional: stored with every event
dg.stats.pages()                                  // page views: this page, then every change of path
dg.stats.page('/shop')                            // or count a view yourself (hash routers need this)
dg.stats.track('signup')                          // your own event
dg.stats.track('add-to-cart', { sku: 'tee', qty: 2, gift: false })   // with extra data
await dg.stats.flush()                            // send what is queued now (optional)
```

This demo is a hash-routed page, so it calls `dg.stats.page(path)` on each route; an app with real paths (React Router, Vue Router, plain links) just calls `dg.stats.pages()` once.

What the buttons show:

- **Page views:** the links in the header count `/`, `/shop` and `/about`.
- **Events:** a plain event, an event with data, and 25 events that go out as two requests (20 + 5).
- **Queued on this page:** what the page handed to `dg.stats`. The dashboard shows what the server kept.

Events are sent in batches (every 5 seconds, and when the page closes). Nothing in `dg.stats` ever throws or slows your app, and nothing is sent until you call it.

## See and export the numbers

Open **My apps → Statistics** on the app's row: visitors, page views, events, a daily chart, top pages and top events. Use the menu to look at the last 1, 7, 30 or 90 days, and to switch between the **live** app and **test (sandbox)** data.

Events are kept for **90 days**, then deleted. **Export CSV** or **Export JSON** downloads every stored event (time, name, props, path, referrer, version, visitor, user), so export regularly if you want a longer history.

## Try it locally

```bash
npm install                  # once, in the repo root
npm run dev                  # the marketplace, http://localhost:3000
cd examples/stats-demo
npm install                  # installs dgclient from npm (0.11 or newer has dg.stats)
npm run pack                 # -> stats-demo.zip (a prebuilt one is already included)
```

1. Log in at `/login` (code `55555`) → **My apps** → submit subdomain `stats-demo` with `stats-demo.zip`.
2. Open **http://stats-demo.localhost:3000/** from the sandbox link (or approve it as an admin first), click around, then go to **My apps → Statistics**. Use **Test (sandbox)** until the app is approved.

## Good to know

- Anyone can open your app, so anyone can try to send events to it. dg.run accepts them only from your app's own pages and limits how many arrive: 120 events a minute per sender, 20,000 a day per app, 20 per batch. It cannot prove an event came from your real code, so treat the numbers as estimates.
- No IP address is stored. Visitors are counted with a random id kept in the browser, so one person on two devices is two visitors.
- Event names: letters, digits, space and `_ . : -`, up to 64 characters (`$` names are reserved). Props: flat values only, about 1,000 characters in total.
- Don't put personal data in names or props. Depending on where your users are, you may need to tell them that you collect statistics.
- When a person erases their data for your app, or deletes their account, the events they sent while signed in are deleted too.
- Admin previews don't count; sandbox traffic is counted as test data.
