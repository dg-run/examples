import { createDg, type Collection } from 'dgclient'

/** A product in the shared price catalog, keyed by its barcode or a stable key for a QR code. */
export interface Product {
  name: string
  /** Price in minor units (cents), so totals stay exact. */
  priceCents: number
  /** Optional size/unit label, e.g. "400 g". */
  unit?: string
  /** The raw scanned text when the key is a hash (a QR code with characters a key cannot hold). */
  code?: string
}

/** One line of the signed-in user's private shopping list, keyed by barcode or a stable QR key. */
export interface ListItem {
  barcode: string
  name: string
  priceCents: number
  qty: number
  /** The raw scanned text, for display, when `barcode` is a hash. */
  code?: string
}

/**
 * One client for the whole app. It talks to `/_dg/*` on the app's own address, so there are no keys and nothing
 * to configure: dg.run knows which app is calling from the host it runs on.
 */
export const dg = createDg({
  version: '1.0.0',
  theme: { apply: true }, // puts light/dark on <html> (the `dark` class Tailwind reads) before the first paint
})

// Before dgclient/react the mode was kept under `theme`: carry an existing choice over once.
try {
  const old = localStorage.getItem('theme')
  if ((old === 'light' || old === 'dark') && dg.theme.mode === 'system') dg.theme.set(old)
  localStorage.removeItem('theme')
} catch {
  // storage blocked: the mode just follows the device
}

/** Public: anyone can read a price, signed in or not. Only the user who created a product can change it. */
export const products: Collection<Product> = dg.db.collection<Product>('products', 'public')

/** Private: each signed-in user has their own list. */
export const shoppingList: Collection<ListItem> = dg.db.collection<ListItem>('list')
