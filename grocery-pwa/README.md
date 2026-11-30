# grocery-pwa

A grocery shopping app for dg.run: **scan a product barcode or QR code, look up its price, and build a list with a running total**. It is an installable PWA and uses the dg.run app backend for sign-in and storage, so there is no server of your own and no keys.

- **Barcode and QR scanning** with [`@zxing/browser`](https://github.com/zxing-js/browser): the rear camera where the browser allows it, and a typed code everywhere else. It reads all common 1D barcodes and QR codes, and keeps the camera open after a read so you can scan the next item. A few sample barcodes are built in for testing on a desktop.
- **Prices from the database:** the public `products` collection is keyed by the barcode (or a stable key for a QR code). Anyone can read a price, signed in or not. A signed-in user can add a missing product, and only the user who created it can change it.
- **A private shopping list:** the `list` collection is private per user and keyed by barcode or the same stable QR key, so scanning the same product again just increments its quantity. `collection.live` keeps the list in sync across tabs and devices.
- **Summary:** units, products, subtotal, an optional tax rate and the total.
- **PWA:** a manifest with icons, a service worker, an install button and an "update available" banner. The app shell opens offline, and the last list is kept on the device read-only.
- **Remote config:** the store name, currency and tax rate are declared in the manifest and changed in **My apps → Config**, live.

```
grocery-pwa/
  index.html
  vite.config.ts             Vite + React + vite-plugin-pwa + dgDev()
  public/
    manifest.webmanifest     listing metadata + the `config` settings
    favicon.svg  icons/      PWA icons (npm run icons regenerates them)
  src/
    App.tsx                  shell, tabs, sign-in, install/update banners
    components/scanner-view.tsx
    components/list-view.tsx summary + list rows
    components/ui.tsx        small Tailwind primitives
    lib/dg.ts                the dg client and the two collections
    lib/use-scanner.ts       camera + @zxing decoder
    lib/use-list.ts          live list, cache, mutations
    lib/hooks.ts             useSettings (remote config), install prompt, error texts. user, online, theme and live lists come from dgclient/react
    lib/sample-catalog.ts    the demo products
  catalog-import.json        the same products as a dg-data import
```

## Try it locally

```bash
npm install                  # once, in the repo root
npm run dev                  # the marketplace, http://localhost:3000
cd examples/grocery-pwa
npm install
npm run pack                 # -> grocery-pwa.zip (a prebuilt one is included)
```

1. Log in at `/login` (code `55555`), open **My apps** and upload `grocery-pwa.zip`.
2. Open the sandbox address. Sign in, open **No code handy? Try a sample**, press **Add sample products**, then tap a sample (or type `3017620422003`).
3. As an admin, approve the version in `/admin/projects`, then open **http://grocery-pwa.localhost:3000/** and install it from the browser menu. The sandbox data is wiped when you request review, so sign in there and press **Add sample products** once more (or import `catalog-import.json` under **My apps → Data**).

To run the UI with the real backend while you develop, make a dev sandbox and run Vite:

```bash
cd examples/grocery-pwa
npm run dg:sandbox           # writes .dg/dev.json (login link; see /docs/dev-mode)
npm run dev                  # http://localhost:5173, /_dg/* proxied to the sandbox
```

Without `.dg/dev.json`, `npm run dev` only serves the files: sign-in and the database answer only on a dg.run address.

## Sample barcodes

Six sample buttons are built in; the full catalog of ten is in `src/lib/sample-catalog.ts` (and `catalog-import.json`). Five to type:

| Barcode | Product | Price |
| --- | --- | --- |
| `3017620422003` | Nutella (400 g) | 3.99 |
| `5449000000996` | Coca-Cola (330 ml) | 0.99 |
| `7622210449283` | Oreo cookies (154 g) | 1.79 |
| `5000159407236` | Snickers (50 g) | 0.85 |
| `3229820129488` | Whole milk (1 L) | 1.25 |

**Add sample products** writes the ten sample products into the public catalog (skipping ones that already exist). For a real catalog, edit `catalog-import.json` and import it in **My apps → Data and users → Data**. Documents imported without an `owner` belong to you, so users cannot change their prices.

If the camera opens but does not pick up a code, move closer, avoid glare, and keep the code steady in the frame. The camera keeps scanning after each read; move a code out of view for a moment before scanning the same one again. QR text that a catalog key cannot hold (a URL, for example) is stored with the product and gets a stable hashed key.

## How the data is stored

Prices are **integer minor units** (`priceCents`), never floats, so totals are exact. The currency is a remote-config setting used only for display.

```ts
const products = dg.db.collection<Product>('products', 'public') // everyone reads; the creator writes
const shoppingList = dg.db.collection<ListItem>('list')          // private per user

const price = await products.get('3017620422003')
// `barcode` is the scanned code, or its stable hashed key when the code is a QR text
await shoppingList.put({ barcode, name, priceCents, qty: 1 }, barcode)
```

The list is keyed by the barcode (or the stable QR key), so adding a product twice finds the existing document and patches `qty`. `Product` and `ListItem` have an optional `code` field that keeps the raw QR text when the key is a hash. All rules (private vs public, quotas, 16 KB per document) are enforced by dg.run on every request, not by this code.

## Remote config

Change these in **My apps → Config**; open pages follow within a second:

- **Store name** — the header title (text, up to 40 characters).
- **Currency** — `USD`, `EUR`, `GBP` or `IRR`.
- **Tax rate** — 0 to 30 %, added as a separate line in the summary.

The same values are kept in `localStorage`, so an installed app starts with them offline. The defaults in `public/manifest.webmanifest` are the fallbacks in `src/lib/hooks.ts`.

## Installing and offline

The service worker is generated by `vite-plugin-pwa`; the manifest and icons are static files in `public/`. The installed app opens the app shell offline; `/_dg/*` calls always need a connection and are never cached. The list you last saw is stored in `localStorage` and shown read-only while offline, with a banner. When you are back online the live list replaces it.

Camera access needs HTTPS or `localhost`; the marketplace always serves apps over HTTPS. On iPhone, scanning works in the app (Safari and installed PWAs), but the install prompt is the browser's Share → **Add to Home Screen** instead of the in-app **Install** button.

## Notes

- A product's price is public. Only the user who first added it can change it; if someone else tries, the app shows their price instead.
- The app has no "admin" role: if you need prices only you can change, import the catalog as the owner (as above) rather than letting users create products.
- Quotas: 16 KB per document, 1,000 documents per user and 10,000 per app. A shopping list is small; the catalog is capped at 10,000 products.
- `npm run icons` regenerates the PNGs in `public/icons/` from `scripts/make-icons.mjs` (no dependencies).
- Rebuild the zip with `npm run pack`.
