# batch-demo

Shows **request batching** in the dg.run client: the same database reads sent one by one and as **one** request, with the HTTP requests counted. Plain HTML and TypeScript, no framework.

```ts
const dg = createDg({ batch: true })               // off by default
const notes = dg.db.collection('notes', 'public')

// Ten calls made at the same moment: ONE request to /_dg/rpc instead of ten.
const docs = await Promise.all(keys.map((k) => notes.get(k)))
```

Every call still resolves or fails on its own, with its own `DgError`, `signal` and `timeoutMs`. Nothing else in your code changes.

What the page shows:

- **Compare:** reads N documents with a client that has `batch: false` and with one that has `batch: true`, and lists the requests each one made (`POST /_dg/rpc/db/get × 10` against `POST /_dg/rpc/__batch__ × 1`).
- **One call fails:** tick the box and the last read gets `timeoutMs: 1`. It fails with `timeout`; the other reads in the same request still answer.
- **Writes too:** "Create the sample documents" writes 20 documents with the batching client. With the default `maxSize` of 10 that is two requests, not twenty.

## Tuning

```ts
createDg({ batch: { maxSize: 20, mode: 'streaming' } })
```

| Option | Default | Meaning |
|---|---|---|
| `maxSize` | `10` | Most calls in one request; more go out in the next one. |
| `mode` | `'buffered'` | `'buffered'` answers once every call has finished, so one slow call holds the others. `'streaming'` hands each answer over as it is ready, but needs a path to the server that passes partial responses through. |

Never batched: sign-in, renewal and sign-out, `dg.log`, `dg.ai.call`, uploads and room presence. They always go out on their own.

## Set the access rules first

Open **My apps → Data and users → Access → Collection rules**, add the collection `batch-items` and set:

| Operation | Grantee |
|---|---|
| read | `*` |
| create | `*` |
| update | `*` |

Reading only needs `read`. "Create the sample documents" needs `create` and `update` (it writes with a key, which creates or replaces). Any visitor can then change these documents, so use this for a demo, not real data.

## Try it locally

```bash
npm install                  # once, in the repo root
npm run dev                  # the marketplace, http://localhost:3000
cd examples/batch-demo
npm install                  # installs dgclient from npm
npm run pack                 # -> batch-demo.zip
```

1. Log in at `/login` (code `55555`) → **My apps** → drop `batch-demo.zip` into the upload box.
2. Request a review with subdomain `batch-demo`, approve it as an admin in `/admin/projects`, and open **http://batch-demo.localhost:3000/**.
3. Set the collection rules above, click **Create the sample documents**, then **Read them both ways**. Open your browser's network tab to see the same thing there.

## Good to know

- Batching needs a dg.run server that understands batches. If the server answers a batch with 404, 405, 415 or 501, the client stops batching and sends the call again on its own, so an older server still works.
- Times on this page are only indicative. On a fast local network the saving is small; it grows with latency, with a server that starts a new process for every request, and on connections that handle few requests at once.
- The demo passes `fetch` to `createDg` only to count requests, and `realtime: false` / `syncTabs: false` to keep the page quiet. An app needs none of these.
- Needs a version of `dgclient` that has the `batch` option.
