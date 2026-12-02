# push-demo

**dg.run push notifications** on one small page: turn notifications on for this device, then send one to another user of the app. Plain HTML and TypeScript, no framework. There is nothing to host and no service worker to write: dg.run serves the worker and delivers the messages.

```ts
const status = await dg.push.enable()      // from a click: asks the user, registers this device. 'on' | 'off' | 'blocked' | 'unsupported' | 'unavailable'
await dg.push.status()                     // where this device stands right now (no prompt)
const channels = await dg.push.channels()  // [{ name, canSend, canReceive }] for the signed-in user: use it to show or hide buttons
await dg.push.send({
  channel: 'chat',
  to: { users: [friend.id] },              // app user ids (up to 50), or { tag: 'editor' }. Never "everyone": only the dashboard can broadcast
  title: 'New message from Sam',
  body: 'Are we still on for tonight?',    // optional
  url: '/',                                // opened when tapped: a path inside your app
})
await dg.push.disable()                    // turns it off for this device; do it before dg.signOut() on a shared device
```

Your page never sees a device address or a key. Who may send, and who receives, is a rule on the **channel** that you set in the dashboard; dg.run checks it on the server against the person's permission tags every time.

What the page shows:

- **Sign in:** notifications belong to a person, so `enable()` needs a signed-in user.
- **This device:** the result of `status()` in plain words, with a button to turn notifications on or off.
- **Send one:** shown only when `channels()` says this user may send on `chat`. It names a person by id, because a client can never send to everyone.
- **Your id:** `dg.user.id`, so a second account can paste it. A person never gets their own notification, so you need two accounts to see one arrive.

## Try it locally

```bash
npm install                  # once, in the repo root
npm run dev                  # the marketplace, http://localhost:3000
cd examples/push-demo
npm install                  # installs dgclient
npm run pack                 # -> push-demo.zip (a prebuilt one is already included)
```

`dg.push` needs a `dgclient` release that includes it. If the version `npm install` gives you has no `dg.push`, build against the `client/` folder of this repo instead.

1. Log in at `/login` (code `55555`) → **My apps** → submit subdomain `push-demo` with `push-demo.zip`.
2. Open your app's **Data and users → Notifications** tab and create a channel named `chat`:

   | Setting | Value | Meaning |
   |---|---|---|
   | Who may send from the app | `user` | Any signed-in user can notify other users |
   | Who receives it | `user` | Anyone who turned notifications on (the default) |

3. As an admin, open `/admin/projects`, **Test** the version and approve it.
4. Open **http://push-demo.localhost:3000/** in two browser profiles, each signed in with a different email. In both, press **Turn on notifications** and allow the prompt.
5. In one profile copy **Your id**. In the other, paste it under **Send one** and press **Send**. The first profile gets the notification, even with the tab closed.

You can also send from the dashboard: the Notifications tab has a form for sending to everyone, to one permission tag, or to named people. In development, the platform keeps its own push keys in `.data/vapid.json`; in production the operator sets `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`.

## Good to know

- Call `enable()` from a click, after saying why. A refusal (`blocked`) is permanent in most browsers.
- On iPhone and iPad notifications only work in an app **added to the Home Screen**.
- Previews and your sandbox keep their own devices: sending to your live app never reaches a tester, and the other way round.
- Delivery is best effort: the push service delivers when the device is next online (messages are kept up to a day).
- Sends are rate limited per person and per app, and one send reaches at most 1,000 people.
- Take a permission tag away from someone and their next send is refused; take it away from a receiver and their notifications stop at once. See [Push notifications](https://dg.run/docs/push-notifications).
