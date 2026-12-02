# dg.run examples

Each folder is a standalone static app you can upload to dg.run. A prebuilt `.zip` is already in each folder; `npm run pack` rebuilds it.

| Example | SDK | What it shows |
| --- | --- | --- |
| [`list-crud`](https://github.com/dg-run/examples/tree/main/list-crud) | `dgclient` | A live list with create, read, update and delete and no sign-in (open collection rules): the smallest use of the database |
| [`login-demo`](https://github.com/dg-run/examples/tree/main/login-demo) | `dgclient` | Sign in with dg.run in a few lines: `signIn`, `user`, `signOut` |
| [`subscribe-demo`](https://github.com/dg-run/examples/tree/main/subscribe-demo) | `dgclient` | Subscriptions on one page: list plans, pay, read the plan, unlock a feature |
| [`basic-example`](https://github.com/dg-run/examples/tree/main/basic-example) | `dgclient` | Sign-in, typed database, realtime, roles, and real SEO pages in English and French |
| [`pro-notes`](https://github.com/dg-run/examples/tree/main/pro-notes) | `dgclient` | Subscriptions (trial, monthly, yearly, lifetime), sign-in and private notes |
| [`fa-subscriptions`](https://github.com/dg-run/examples/tree/main/fa-subscriptions) | `dgclient` | The same billing flow in Persian/RTL, with USD and IRR plans |
| [`config-demo`](https://github.com/dg-run/examples/tree/main/config-demo) | `dgclient` | Remote config: settings declared in the manifest and changed live from the dashboard |
| [`logs-demo`](https://github.com/dg-run/examples/tree/main/logs-demo) | `dgclient` | App logs, errors and batches in the owner's dashboard |
| [`photo-gallery`](https://github.com/dg-run/examples/tree/main/photo-gallery) | `dgclient` | File uploads with `dg.storage`: real progress, cancel, thumbnails, download and delete, with size and type limits |
| [`push-demo`](https://github.com/dg-run/examples/tree/main/push-demo) | `dgclient` | Push notifications with `dg.push`: turn them on for a device, then send one to another user through a channel |
| [`presence-demo`](https://github.com/dg-run/examples/tree/main/presence-demo) | `dgclient` | Presence with `dg.room`: who has the same document open right now, and who is typing, live and never stored |
| [`live-cursors`](https://github.com/dg-run/examples/tree/main/live-cursors) | `dgclient` | Ephemeral broadcast with `dg.room`: everyone's cursor and emoji reactions on a shared board, sent instantly and never stored |
| [`market-pwa`](https://github.com/dg-run/examples/tree/main/market-pwa) | — | A store page and an installed PWA at the same address, with a service worker |
| [`todo-pwa`](https://github.com/dg-run/examples/tree/main/todo-pwa) | — | An offline-first Vite/React todo app backed by local LokiJS |
| [`grocery-pwa`](https://github.com/dg-run/examples/tree/main/grocery-pwa) | `dgclient` | A grocery list with barcode and QR scanning: a public price catalog, a private list with a running total, remote config and an installable PWA |

The SDK examples import `createDg` (and friends) from the npm package `dgclient`. There are no aliases to this repo's `client/` source; the installed package is bundled into the app at build time. `market-pwa` and `todo-pwa` are purely client-side and need no SDK; `grocery-pwa` uses the SDK and is also a PWA.

## Try one

Download the prebuilt `.zip` from a folder above, log in at `/login` with any email (local code `55555`), upload it under **My apps**, then approve the version as admin in `/admin/projects`. The app is served at `http://<subdomain>.localhost:3000/`. Each example folder has its own README with the exact steps and settings it needs.

To rebuild an example from source, `cd` into its folder, run `npm install` (which gets `dgclient` from npm for the SDK examples), then `npm run pack`. Rebuilding also needs esbuild, React and TypeScript available; in the dg.run monorepo those come from the repo root. `market-pwa` and `todo-pwa` need no SDK.

See [getting started](https://dg.run/docs/getting-started), [app backend](https://dg.run/docs/backend-services) and the [examples docs page](https://dg.run/docs/examples) for the full docs.
