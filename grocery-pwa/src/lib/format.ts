export const CURRENCIES = ['USD', 'EUR', 'GBP', 'IRR'] as const
export type Currency = (typeof CURRENCIES)[number]

/** Formats integer minor units (cents) in the configured currency. */
export function money(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(cents / 100)
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`
  }
}

/** "1.25" or "1,25" -> 125. Returns null for anything that is not a positive price with at most 2 decimals. */
export function parsePriceToCents(value: string): number | null {
  const normalized = value.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null
  const amount = Number(normalized)
  if (!Number.isFinite(amount) || amount <= 0) return null
  return Math.round(amount * 100)
}
