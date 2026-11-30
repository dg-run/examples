# photo-gallery

**File uploads with `dg.storage`**: sign in, pick photos, watch them upload with **real progress** and a Cancel button, see thumbnails, download and delete. Plain HTML and TypeScript, no framework.

```ts
const dg = createDg()
const photos = dg.storage.bucket('photos')

const file = await photos.upload(input.files[0], { onProgress: (p) => (bar.value = p.fraction), signal }) // check, send, confirm
img.src = await photos.downloadUrl(file.id)               // a link that works for about two minutes
const { items } = await photos.list({ mine: true })       // newest first
await photos.delete(file.id)
```

What the page shows:

- **Upload:** pick one or several photos. The file goes straight to storage; dg.run checks the bucket's rules and limits first and verifies what arrived. The bar shows real progress.
- **Cancel:** the button stops the request (`signal`) and the reserved space is given back.
- **Show:** thumbnails from `downloadUrl`. A link lives about two minutes, so the page asks for a fresh one if an image fails to load.
- **Download and delete:** `downloadUrl(id, { download: true })` makes the browser save the file; `delete(id)` removes it and frees its space.
- **Limits:** `dg.storage.buckets()` tells the page what the current person may do and the size limit ("Up to 5.0 MB per photo"). Errors (`file_too_large`, `type_forbidden`, `quota_exceeded`, `aborted`) are shown in words.
- **Private:** the demo lists only your own photos (`mine: true`), and the bucket rules below stop others from deleting them.

## Set the bucket first

Buckets are settings of your app, not code. Open **My apps → Data and users → Storage** and create a bucket named `photos`:

| Setting | Value |
|---|---|
| Who may upload | `user` (any signed-in person) |
| Who may download and list | `user` |
| Who may delete | `@owner` (the person who uploaded the file) |
| Largest file | 5 MB |
| Largest file per content type | `image/svg+xml` = `0` (forbidden: SVG can carry script) |

Until you do, the page shows "Create a bucket named photos…". Every number is held under the platform's maximum (the admin's **Settings → Storage**): what applies is the smaller of the two. To let signed-out visitors upload too, add `*` to *Who may upload* and set *Signed-out per hour*; this demo asks for sign-in.

## Try it locally

```bash
npm install                  # once, in the repo root
npm run dev                  # the marketplace, http://localhost:3000
cd examples/photo-gallery
npm install                  # installs dgclient (version 0.5 or later: the one with dg.storage)
npm run pack                 # -> photo-gallery.zip (a prebuilt one is already included)
```

1. Log in at `/login` (code `55555`) → **My apps** → drop `photo-gallery.zip` into the upload box.
2. Request a review with subdomain `photo-gallery`, approve it as an admin in `/admin/projects`, and open **http://photo-gallery.localhost:3000/**.
3. Create the `photos` bucket above, then upload a photo. Try one over 5 MB, an SVG, and a second user.

Locally the files are kept in `./uploads/blobs/…` and served by the app's own host. With S3 the browser talks to S3 directly (the bucket needs a CORS rule; see the dg.run README, "App blob storage").

## Good to know

- Always put user text (file names too) in with `textContent` or `.value`, never `innerHTML`.
- Files are never edited or replaced: delete and upload again. Anything that could run script, such as SVG or HTML, is only ever downloaded, never shown in the page.
- Every failed call throws a `DgError` with a `code`. `file_too_large` carries the allowed size in `error.data.max`; `quota_exceeded` says which limit in `error.data.scope` (`app`, `bucket`, `user`, `ip`). See the errors table in the `dgclient` README.
- Rules, limits and who may read or delete what are enforced by dg.run on every request.
