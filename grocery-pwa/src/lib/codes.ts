/** The catalog key rules of the dg app backend (`keySchema` in `src/server/appdocs.ts`). */
const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/

/** Longest code we accept from a scan or the manual field; QR codes can hold a few KB of text. */
export const MAX_CODE_LENGTH = 2048

function hex(bytes: Uint8Array): string {
  let out = ''
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0')
  return out
}

/**
 * The catalog key for a scanned code. Normal barcodes and simple QR texts are already valid keys. A QR code with
 * spaces, slashes or other characters a key cannot hold gets a stable SHA-256 key instead, so scanning it twice
 * finds the same product; the raw text is stored in the document's `code` field for display.
 */
export async function codeKey(text: string): Promise<string> {
  if (KEY.test(text)) return text
  const bytes = new TextEncoder().encode(text)
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    return `qr-${hex(new Uint8Array(digest)).slice(0, 32)}`
  }
  // `crypto.subtle` needs HTTPS (the camera does too); keep manual entry working on plain HTTP with a small hash.
  let a = 0x811c9dc5
  let b = 0x01000193
  for (const byte of bytes) {
    a = Math.imul(a ^ byte, 0x01000193) >>> 0
    b = Math.imul(b ^ byte, 0x85ebca6b) >>> 0
  }
  return `qr-${a.toString(16).padStart(8, '0')}${b.toString(16).padStart(8, '0')}`
}
