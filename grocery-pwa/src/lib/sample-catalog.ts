import type { Product } from './dg'

/**
 * A small catalog to try the app without a real product database. The "Add sample products" button writes these
 * into the public `products` collection; `catalog-import.json` in the example folder imports the same list from
 * My apps -> Data and users -> Data.
 */
export const SAMPLE_CATALOG: Array<Product & { barcode: string }> = [
  { barcode: '3017620422003', name: 'Nutella', priceCents: 399, unit: '400 g' },
  { barcode: '5449000000996', name: 'Coca-Cola', priceCents: 99, unit: '330 ml' },
  { barcode: '7622210449283', name: 'Oreo cookies', priceCents: 179, unit: '154 g' },
  { barcode: '5000159407236', name: 'Snickers', priceCents: 85, unit: '50 g' },
  { barcode: '3229820129488', name: 'Whole milk', priceCents: 125, unit: '1 L' },
  { barcode: '8710398501461', name: 'Greek yogurt', priceCents: 249, unit: '500 g' },
  { barcode: '3560070976478', name: 'Spaghetti', priceCents: 110, unit: '500 g' },
  { barcode: '3178530405057', name: 'Bananas', priceCents: 149, unit: '1 kg' },
  { barcode: '3760020507350', name: 'Butter', priceCents: 275, unit: '250 g' },
  { barcode: '3276550010123', name: 'Free-range eggs', priceCents: 220, unit: '6' },
]
