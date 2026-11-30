// Generates the PWA icons with no dependencies (`npm run icons`).
// Run it again if you change the colours or the barcode glyph.
import { mkdirSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const BG = [4, 120, 87] // #047857
const FG = [255, 255, 255]

// White barcode bars, as [start, width] fractions of the icon.
const BARS = [
  [0.30, 0.022],
  [0.336, 0.014],
  [0.362, 0.03],
  [0.404, 0.012],
  [0.426, 0.026],
  [0.464, 0.016],
  [0.49, 0.034],
  [0.536, 0.012],
  [0.558, 0.028],
  [0.598, 0.018],
  [0.626, 0.012],
  [0.648, 0.03],
  [0.69, 0.016],
]

const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (let i = 0; i < buffer.length; i++) crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const name = Buffer.from(type, 'ascii')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])))
  return Buffer.concat([length, name, data, crc])
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0 // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  }
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/** Draws the icon at 4x and downsamples it for smooth corners. */
function render(size, maskable) {
  const scale = 4
  const n = size * scale
  const pixels = Buffer.alloc(n * n * 4)
  const radius = n * 0.22
  const barTop = 0.34 * n
  const barBottom = 0.66 * n

  const insideRounded = (x, y) => {
    if (x < radius && y < radius) return (x - radius) ** 2 + (y - radius) ** 2 <= radius ** 2
    if (x > n - radius && y < radius) return (x - (n - radius)) ** 2 + (y - radius) ** 2 <= radius ** 2
    if (x < radius && y > n - radius) return (x - radius) ** 2 + (y - (n - radius)) ** 2 <= radius ** 2
    if (x > n - radius && y > n - radius) return (x - (n - radius)) ** 2 + (y - (n - radius)) ** 2 <= radius ** 2
    return true
  }

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x + 0.5
      const py = y + 0.5
      if (!maskable && !insideRounded(px, py)) continue
      let color = BG
      if (py >= barTop && py <= barBottom) {
        const fx = px / n
        if (BARS.some(([start, width]) => fx >= start && fx < start + width)) color = FG
      }
      const i = (y * n + x) * 4
      pixels[i] = color[0]
      pixels[i + 1] = color[1]
      pixels[i + 2] = color[2]
      pixels[i + 3] = 255
    }
  }

  const out = Buffer.alloc(size * size * 4)
  const samples = scale * scale
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0, colored = 0
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const i = ((y * scale + dy) * n + (x * scale + dx)) * 4
          a += pixels[i + 3]
          if (pixels[i + 3] > 0) {
            r += pixels[i]
            g += pixels[i + 1]
            b += pixels[i + 2]
            colored++
          }
        }
      }
      const o = (y * size + x) * 4
      out[o] = colored ? Math.round(r / colored) : 0
      out[o + 1] = colored ? Math.round(g / colored) : 0
      out[o + 2] = colored ? Math.round(b / colored) : 0
      out[o + 3] = Math.round(a / samples)
    }
  }
  return encodePng(size, size, out)
}

mkdirSync('public/icons', { recursive: true })
writeFileSync('public/icons/icon-192.png', render(192, false))
writeFileSync('public/icons/icon-512.png', render(512, false))
writeFileSync('public/icons/icon-maskable-512.png', render(512, true))
writeFileSync('public/icons/apple-touch-icon.png', render(180, true))
console.log('icons written to public/icons/')
