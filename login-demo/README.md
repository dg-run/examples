# login-demo

**Sign in with dg.run** in a few lines. No passwords to store, no keys, no configuration. Plain HTML and TypeScript, no framework.

```ts
const dg = createDg()

await dg.ready          // finishes a sign-in if the user just came back from dg.run, or restores the saved session
dg.user                 // null, or { id, email, permissions }
dg.signIn()             // sends the browser to dg.run; the user allows the app and comes back signed in
dg.signOut()            // ends the session on this device
dg.onChange((user) => render(user)) // sign-in, sign-out, a change of tags, or the server ending the session
```

What the page shows:

- **Signed out:** one button, "Sign in with dg".
- **Signed in:** the user's email, their **id** and their **tags**, with a sign-out button.
- **The id** is stable for that user in *this* app and different in every other app, so you can use it as a key and compare it with `doc.owner`.
- **Tags** are roles the owner gives a user in **My apps → Data and users → Users**. They only decide what to *show*: the server re-checks them on every request.

Staying signed in is a 15-minute access token kept in memory plus an httpOnly refresh cookie (30 days) that your code can't read.

## Try it locally

```bash
npm install                  # once, in the repo root
npm run dev                  # the marketplace, http://localhost:3000
cd examples/login-demo
npm install                  # installs dgclient from npm
npm run pack                 # -> login-demo.zip (a prebuilt one is already included)
```

1. Log in at `/login` (code `55555`) → **My apps** → drop `login-demo.zip` into the upload box.
2. Request a review with subdomain `login-demo`, approve it as an admin in `/admin/projects`, and open **http://login-demo.localhost:3000/**.
3. Click **Sign in with dg**, allow the app, and you come back signed in. Reload: you stay signed in.

## Good to know

- Read `dg.user` only after `await dg.ready` on page load, or react to it with `onChange`.
- `signIn({ returnTo: '/some/page' })` chooses where the user lands afterwards.
- A signed-in user is what makes private database collections work: see `list-crud`.
