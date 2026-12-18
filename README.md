# Examples

| Folder | What it shows |
| --- | --- |
| [`basic-example`](basic-example) | The starter app: static HTML pages (English + French) with React islands, sign-in, a public guestbook with roles, private notes, realtime `live` queries and typed collections. |
| [`batch-demo`](batch-demo) | Request batching (`createDg({ batch: true })`): many reads/writes at once go out as one request, with per-call errors and timeouts. |
| [`config-demo`](config-demo) | Remote config (`dg.config`): settings declared in the manifest, changed from the dashboard without a new build, live over the socket. |
| [`fa-subscriptions`](fa-subscriptions) | A Farsi (RTL) subscription app: trial, recurring plan, one-time purchase, plans from the API, signed entitlement proof. |
| [`github-auto-deploy`](github-auto-deploy) | A small Vite app that GitHub Actions builds and uploads to dg.run on every push to `main` or a release branch, with a deploy key. Guide: `content/docs/en/github-deploy.md` (https://dg.run/docs/github-deploy). |
| [`grocery-pwa`](grocery-pwa) | An installable grocery-list PWA: barcode/QR scanning, shared product prices, a private live list, offline shell and remote config. |
| [`list-crud`](list-crud) | The smallest dg.run database app: a live list with create, read (live), update and delete. |
| [`live-cursors`](live-cursors) | Live messages (`dg.room` broadcast): shared cursors and emoji reactions that are never stored, plus presence. |
| [`login-demo`](login-demo) | Sign in with dg.run in a few lines: session restore, user id and permission tags. |
| [`logs-demo`](logs-demo) | `dg.log`: send logs and stacked errors to the owner's dashboard, with repeats collapsed and batching. |
| [`market-pwa`](market-pwa) | A store page + app split: `/` asks the visitor to install, `/app` is the app, and the installed PWA starts at `/app`. |
| [`photo-gallery`](photo-gallery) | File uploads with `dg.storage`: progress bars, cancel, thumbnails, download links and delete. |
| [`presence-demo`](presence-demo) | Presence (`dg.room`): see who has a document open, their status, and keep it in sync across tabs over socket or HTTP. |
| [`pro-notes`](pro-notes) | Subscriptions in a real app: free tier, trial, monthly/yearly and lifetime plans, pricing cards, gated export. |
| [`push-demo`](push-demo) | Web push notifications (`dg.push`): enable a device, send to users or tags through a channel with server-side rules. |
| [`subscribe-demo`](subscribe-demo) | Subscriptions on one page: list plans, pay, read status, unlock a feature with the entitlement proof. |
| [`stats-demo`](stats-demo) | `dg.stats`: count page views and your own events, then read and export them (CSV / JSON) from the owner's dashboard. |
| [`sudoku-pwa`](sudoku-pwa) | A no-SDK Sudoku PWA built like `market-pwa`: store page, `/app` game, offline saves in `localStorage`. |
| [`todo-pwa`](todo-pwa) | A React + Vite todo PWA: installable manifest and icons, offline-first storage in IndexedDB (LokiJS), no backend. |

Each folder is a complete project: copy it out of this repository and use it as the start of your own.
More example apps live in the [dg-run/examples](https://github.com/dg-run/examples) repository.

> GitHub only runs workflows from `.github/workflows/` at the **root of a repository**. The workflow inside `github-auto-deploy` here is a template: it starts working once the folder's contents are the root of your own repository.
