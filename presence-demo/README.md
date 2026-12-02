# presence-demo

**dg.run presence** on one small page: open a document and see everyone else who has it open right now, with what they are doing (viewing or typing). Plain HTML and TypeScript, no framework. There is nothing to host and nothing to store: close the tab and you are gone.

```ts
const room = dg.room('doc:roadmap')                              // a name you make up: `kind:id`
room.presence.onChange((members) => render(members))            // [{ id, cid, state, since, self }], oldest first
await room.presence.track({ name: 'ana', status: 'viewing' })   // "I am here". Call again to change what you say: it replaces the state
room.onError((code) => {})                                       // 'forbidden', 'room_full', 'too_many_sessions', ...
await room.leave()                                               // stop listening and take this page out of the list
```

Your page never sends a heartbeat or reconnects by hand: the SDK keeps the page present, sends it again after a reconnect and, if WebSockets are blocked, tracks over HTTP instead.

What the page shows:

- **Sign in:** presence belongs to people, so a room needs a signed-in user. (A rule of `*` lets a signed-out visitor *listen*, never be present.)
- **A document:** each one is its own room, `doc:roadmap`, `doc:minutes`, `doc:budget`. Switching leaves one and joins the other.
- **Who is here:** one row per *person*. The same person in two tabs is two members with the same `id`, so the page groups by `id` and shows "2 tabs".
- **Typing:** typing sets `status: 'editing'`; two seconds without a key sets it back to `viewing`. Quick changes are sent at most every 100 ms by the SDK, so you can call `track` on every keystroke.

## What to trust

`member.id` is set by the server and is true: the colour of each dot is computed from it. `member.state` is **whatever that page sent**, so the name and the status are only ever shown (as text), never used to decide anything. Anyone can claim any name; if a name matters, read it from your own data using `id`.

## Try it locally

```bash
npm install                  # once, in the repo root
npm run dev                  # the marketplace, http://localhost:3000
cd examples/presence-demo
npm install                  # installs dgclient
npm run pack                 # -> presence-demo.zip (a prebuilt one is already included)
```

`dg.room` needs `dgclient` 0.6.0 or newer. If the version `npm install` gives you has no `dg.room`, build against the `client/` folder of this repo instead.

1. Log in at `/login` (code `55555`) → **My apps** → submit subdomain `presence-demo` with `presence-demo.zip`.
2. As an admin, open `/admin/projects`, **Test** the version and approve it. Nothing else to set up: with no rule saved, any signed-in user may join a room.
3. Open **http://presence-demo.localhost:3000/** in two browser profiles, each signed in with a different email. Pick the same document in both: each profile lists two people. Type in one and the other sees **editing**.

To limit who may join, open your app's **Access** tab → *Collection rules* → *Add rules*, name it `doc`, choose the public kind and put a tag in **Read** (for example `editor`). Only people holding that tag can then enter any `doc:*` room. See [Rooms](https://dg.run/docs/realtime-rooms).

## Good to know

- A page disappears from the list when it leaves, when its connection closes, or 60 seconds after its last heartbeat (a crash, a dead battery). A tab hidden for a minute closes its connection, so it leaves and comes back when shown.
- Limits: 1 KB of state per page, 100 pages per room, 5 tabs of one person per room, 5 rooms per page.
- Presence is state, so it also works without a WebSocket (the list is read over HTTP). Without Redis on the platform, join and leave announcements only reach pages on the same server; the list catches up on the next timer read.
- Signing out or switching accounts drops what the page said as the old user.
