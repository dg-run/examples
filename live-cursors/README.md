# live-cursors

**dg.run live messages** on one small page: everyone's cursor moves on a shared board and a click sends an emoji reaction, instantly, and **nothing is stored**. Reload and the board is empty again. Plain HTML and TypeScript, no framework.

```ts
const room = dg.room('board:main')                                   // a name you make up: `kind:id`

room.broadcast.on('cursor', (pos, from) => moveCursor(from.id, pos)) // hears the OTHER pages in the room, never yourself
room.broadcast.send('cursor', { x: 0.25, y: 0.5 })                   // true if it was sent; JSON, at most 2 KB, at most 20 a second

await room.presence.track({ name: 'ana' })                           // names for the labels (presence, see presence-demo)
await room.leave()
```

A message is sent **now, to whoever is listening now**. It is never stored and never queued: a page that is offline at that moment never hears it, and a message sent without a connection is not sent later (`send` returns `false`). So broadcast is for "right now" things (cursors, typing, game moves, reactions); anything a page cannot live without belongs in presence or the database.

What the page shows:

- **The board:** moving a pointer (or a finger) sends `{ x, y }` as fractions of the board, so every screen size agrees. It is throttled to about 14 a second; the server allows 20 and drops the rest.
- **Other people's cursors:** each page you hear from gets a coloured cursor with a name label. A cursor that has not moved for three seconds fades away, because nothing remembers it.
- **Reactions:** press to send the chosen emoji. The sender never hears its own message, so the page draws it locally.
- **The rate line:** `sent 12/s · heard 14/s`, to see how much is flowing.

## What to trust

`from.id` is the sender's app-scoped id, set by the server (the colour is computed from it). `from.cid` is a label for one page and `payload` is **whatever that page sent**: the page takes only numbers, clamps them to 0–1 and accepts only the four emoji it offers, and puts text in with `textContent`. Treat every payload like user input.

## Try it locally

```bash
npm install                  # once, in the repo root
npm run dev                  # the marketplace, http://localhost:3000
cd examples/live-cursors
npm install                  # installs dgclient
npm run pack                 # -> live-cursors.zip (a prebuilt one is already included)
```

`dg.room` needs `dgclient` 0.6.0 or newer. If the version `npm install` gives you has no `dg.room`, build against the `client/` folder of this repo instead.

1. Log in at `/login` (code `55555`) → **My apps** → submit subdomain `live-cursors` with `live-cursors.zip`.
2. As an admin, open `/admin/projects`, **Test** the version and approve it. Nothing else to set up: with no rule saved, any signed-in user may join a room.
3. Open **http://live-cursors.localhost:3000/** in two browser profiles, each signed in with a different email. Move the pointer in one and watch the other; press to send a reaction.

To limit who may join, open your app's **Access** tab → *Collection rules* → *Add rules*, name it `board`, choose the public kind and put a tag in **Read**. See [Rooms](https://dg.run/docs/realtime-rooms).

## Good to know

- Only signed-in people can send; a rule of `*` lets a signed-out visitor listen.
- Past 20 messages a second per connection the extra ones are dropped and `onError` hears `rate_limited`: throttle what you send, as this page does.
- A tab hidden for a minute closes its connection and so leaves the room; it comes back when shown.
- Without Redis on the platform, messages only reach pages connected to the same server instance. Set `REDIS_URL` in production (see the repo README, "Realtime").
