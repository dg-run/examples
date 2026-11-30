# list-crud

The smallest useful use of the **dg.run database**: a live list with **create, read, update and delete**. Plain HTML and TypeScript, no framework.

```ts
const dg = createDg()
const todos = dg.db.collection<{ text: string; done: boolean }>('todos', 'public') // shared by everyone

await todos.put({ text: 'Buy milk', done: false })            // CREATE (random key)
await todos.patch(key, { done: true })                        // UPDATE (shallow merge)
await todos.delete(key)                                        // DELETE
const stop = todos.live({ orderBy: 'createdAt', desc: true }, (page) => render(page.items)) // READ, and stay up to date
```

What the page shows:

- **Create:** the form at the top adds an item.
- **Update:** tick the box to mark it done, or edit the text and press Enter.
- **Delete:** the button on each row.
- **Live:** `live` lists now and again after every change anyone makes, pushed over a WebSocket the SDK opens by itself. Open the page in two tabs and watch them follow each other. With no socket it lists every 15 seconds instead.
- **No sign-in:** the page never asks for one. Who may do what is decided only by the collection rules, which you set once in the dashboard (below).

## Set the access rules first

By default only signed-in users can create, and only the creator can change or delete. To let anyone use this list, open **My apps → Data and users → Access → Collection rules**, add the collection `todos` and set:

| Operation | Grantee |
|---|---|
| read | `*` |
| create | `*` |
| update | `*` |
| delete | `*` |

`*` means anyone, even signed out. Until you do, the page shows a "Not allowed" message. Any visitor can then edit or delete any item, so use this for a demo, not real data. To keep it private instead, switch to `dg.db.collection('todos')` and add sign-in (see `login-demo`).

## Try it locally

```bash
npm install                  # once, in the repo root
npm run dev                  # the marketplace, http://localhost:3000
cd examples/list-crud
npm install                  # installs dgclient from npm
npm run pack                 # -> list-crud.zip (a prebuilt one is already included)
```

1. Log in at `/login` (code `55555`) → **My apps** → drop `list-crud.zip` into the upload box.
2. Request a review with subdomain `list-crud`, approve it as an admin in `/admin/projects`, and open **http://list-crud.localhost:3000/**.
3. Set the collection rules above, add a few items, then open the page in a second tab.

## Good to know

- Always put user text in with `textContent` or `.value`, never `innerHTML`.
- Every failed call throws a `DgError` with a `code` (`unauthorized`, `forbidden`, `quota_exceeded`…). See the errors table in the `dgclient` README.
- A document is up to 16 KB. Rules, quotas and who may read or write what are enforced by dg.run on every request.
