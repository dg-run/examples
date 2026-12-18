// Request batching with dg.run: the same database reads sent one by one and as ONE request, with the HTTP requests counted. Plain DOM (no framework);
// text is always put in with textContent, never innerHTML.
//
// `createDg({ batch: true })` is all it takes. Calls made at the same moment (here: Promise.all over ten reads) travel as a single
// request to /_dg/rpc. Every call still resolves or fails on its own, with its own DgError, `signal` and `timeoutMs`.
import { createDg, type DgError } from 'dgclient'

interface Item { n: number; label: string }

/**
 * A client that counts its own HTTP requests. `fetch` is only passed so the demo can see what goes over the wire: an app would not need it.
 * `realtime: false` and `syncTabs: false` keep this page quiet, so the only requests are the ones the demo makes.
 */
function client(batch: boolean) {
  const seen: string[] = []
  const counted: typeof fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    seen.push(new URL(url, location.href).pathname)
    return fetch(input, init)
  }
  const dg = createDg({ version: '1.0.0', batch, fetch: counted, realtime: false, syncTabs: false, autoHandleRedirect: false })
  // A public collection that everyone may read. Creating needs a rule too: see the README (My apps -> Data and users -> Access -> Collection rules).
  return { items: dg.db.collection<Item>('batch-items', 'public'), seen }
}
const single = client(false) // batch off (the default): one request per call
const batched = client(true) // batch on: calls made together share a request

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T
const problem = $<HTMLParagraphElement>('#problem')
const keyOf = (i: number) => `item-${i + 1}`
const readCount = () => Math.max(1, Math.min(20, Math.floor(Number($<HTMLInputElement>('#count').value)) || 10))

const errorText = (code?: string) =>
  code === 'unauthorized' || code === 'forbidden'
    ? `Not allowed (${code}). Set the rules for "batch-items" in My apps -> Data and users -> Access (see the README).`
    : `Something went wrong (${code ?? 'error'}).`

/** "POST /_dg/rpc/db/get x 10": the requests seen, grouped. */
function group(paths: string[]): string[] {
  const counts = new Map<string, number>()
  for (const p of paths) counts.set(p, (counts.get(p) ?? 0) + 1)
  return [...counts].map(([p, n]) => `POST ${p} \u00d7 ${n}`)
}

interface Outcome { label: string; requests: number; ms: number; summary: string; lines: string[] }

/** Reads `n` documents at the same moment with `c`, and reports what went over the wire. */
async function readAll(label: string, c: ReturnType<typeof client>, n: number, failLast: boolean): Promise<Outcome> {
  c.seen.length = 0
  const t0 = performance.now()
  const results = await Promise.allSettled(
    Array.from({ length: n }, (_, i) => c.items.get(keyOf(i), failLast && i === n - 1 ? { timeoutMs: 1 } : {})), // per-call options work as usual
  )
  const ms = Math.round(performance.now() - t0)
  const failed = results.flatMap((r) => (r.status === 'rejected' ? [(r.reason as DgError).code ?? 'error'] : []))
  const found = results.filter((r) => r.status === 'fulfilled' && r.value !== null).length
  const summary = `${results.length - failed.length} answered (${found} found)` + (failed.length ? `, ${failed.length} failed: ${[...new Set(failed)].join(', ')}` : '')
  return { label, requests: c.seen.length, ms, summary, lines: group(c.seen) }
}

function show(rows: Outcome[]) {
  const body = $<HTMLTableSectionElement>('#result tbody')
  const fewest = Math.min(...rows.map((r) => r.requests))
  body.replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr')
    if (r.requests === fewest && rows.some((o) => o.requests !== fewest)) tr.className = 'win'
    const cells = [r.label, String(r.requests), `${r.ms} ms`, r.summary]
    cells.forEach((text, i) => { const td = document.createElement('td'); td.textContent = text; if (i === 1 || i === 2) td.className = 'num'; tr.append(td) })
    return tr
  }))
  const paths = $<HTMLDivElement>('#paths')
  paths.replaceChildren(...rows.flatMap((r) => {
    const h = document.createElement('h3'); h.textContent = r.label
    const ul = document.createElement('ul')
    ul.append(...r.lines.map((l) => Object.assign(document.createElement('li'), { textContent: l })))
    return [h, ul]
  }))
  $('#result').hidden = false
  paths.hidden = false
}

let warm = false
$<HTMLButtonElement>('#run').addEventListener('click', async (e) => {
  const button = e.currentTarget as HTMLButtonElement
  problem.textContent = ''
  button.disabled = true
  try {
    if (!warm) { await single.items.count().catch(() => 0); warm = true } // open the connection first so the first run is not penalised
    const n = readCount()
    const failLast = $<HTMLInputElement>('#fail').checked
    const one = await readAll('One request per call (batch: false)', single, n, failLast)
    const all = await readAll('Batched (batch: true)', batched, n, failLast)
    show([one, all])
  } catch (err) { problem.textContent = errorText((err as { code?: string }).code) } finally { button.disabled = false }
})

// Writes are batched too: the sample documents are created with the batching client, so twenty `put` calls become one request.
$<HTMLButtonElement>('#seed').addEventListener('click', async (e) => {
  const button = e.currentTarget as HTMLButtonElement
  problem.textContent = ''
  button.disabled = true
  batched.seen.length = 0
  try {
    const n = 20
    await Promise.all(Array.from({ length: n }, (_, i) => batched.items.put({ n: i + 1, label: `Sample ${i + 1}` }, keyOf(i)))) // with a key: create or replace
    $('#seeded').textContent = `${n} documents written in ${batched.seen.length} request${batched.seen.length === 1 ? '' : 's'}.`
  } catch (err) { problem.textContent = errorText((err as { code?: string }).code) } finally { button.disabled = false }
})
