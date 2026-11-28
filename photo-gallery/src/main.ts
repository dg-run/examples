// File uploads with dg.storage: sign in, upload photos with real progress (and cancel), show them, download, delete.
// Plain DOM (no framework). Text goes in with textContent, never innerHTML, so a file name can't run as code.
//
// One-time setup in My apps -> Data and users -> Storage: create a bucket named "photos" with
//   upload: user     download: user     delete: @owner
//   largest file 5 MB, and under "Largest file per content type": image/svg+xml = 0 (forbidden; SVG can carry script)
import { createDg, type BlobInfo } from 'dgclient'

const dg = createDg({ version: '1.0.0' })
const photos = dg.storage.bucket('photos')

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T
const grid = $<HTMLUListElement>('#grid')
const problem = $<HTMLParagraphElement>('#problem')
const status = $<HTMLParagraphElement>('#status')
const bar = $<HTMLProgressElement>('#bar')
const form = $<HTMLFormElement>('#upload')
const fileInput = $<HTMLInputElement>('#file')
const goBtn = $<HTMLButtonElement>('#go')
const cancelBtn = $<HTMLButtonElement>('#cancel')

const mb = (n: number) => (n >= 1 << 20 ? `${(n / (1 << 20)).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

/** The server's error codes in words. `file_too_large` carries the allowed size in `error.data.max`. */
function explain(e: unknown): string {
  const err = e as { code?: string; data?: { max?: number; scope?: string } }
  switch (err.code) {
    case 'file_too_large': return `That file is too big${err.data?.max ? ` (the limit is ${mb(err.data.max)})` : ''}.`
    case 'type_forbidden': return 'That kind of file isn’t accepted here.'
    case 'quota_exceeded': return err.data?.scope === 'user' ? 'You have used all your space. Delete a photo first.' : 'There is no room left for this file.'
    case 'unauthorized': case 'forbidden': return 'Not allowed. Check the "photos" bucket rules in My apps → Data and users → Storage.'
    case 'bucket_not_found': return 'Create a bucket named "photos" in My apps → Data and users → Storage first.'
    case 'aborted': return 'Upload cancelled.'
    case 'upload_failed': return 'The upload could not be sent. Check your connection and try again.'
    default: return `Something went wrong (${err.code ?? 'error'}).`
  }
}

// LIST + SHOW. A download link works for about two minutes, so ask for a fresh one when the image fails to load.
async function refresh() {
  const { items } = await photos.list({ mine: true, limit: 60 })
  $('#empty').hidden = items.length > 0
  grid.replaceChildren(...items.map(card))
}

function card(b: BlobInfo): HTMLLIElement {
  const li = document.createElement('li')
  const img = document.createElement('img')
  img.alt = b.name
  img.loading = 'lazy'
  let retried = false
  const load = () => photos.downloadUrl(b.id).then((u) => { img.src = u }).catch(() => {})
  img.addEventListener('error', () => { if (!retried) { retried = true; void load() } })
  void load()

  const meta = document.createElement('div')
  meta.className = 'meta'
  meta.textContent = b.name
  const size = document.createElement('span')
  size.textContent = `${mb(b.size)} · ${b.type}`
  meta.append(size)

  const actions = document.createElement('div')
  actions.className = 'actions'
  const save = document.createElement('button')
  save.textContent = 'Download'
  save.addEventListener('click', async () => { // `download: true` makes the browser save the file instead of showing it
    const a = document.createElement('a')
    a.href = await photos.downloadUrl(b.id, { download: true })
    a.click()
  })
  const del = document.createElement('button')
  del.textContent = 'Delete'
  del.addEventListener('click', async () => {
    problem.textContent = ''
    try { await photos.delete(b.id); li.remove(); $('#empty').hidden = grid.children.length > 0 } catch (e) { problem.textContent = explain(e) }
  })
  actions.append(save, del)
  li.append(img, meta, actions)
  return li
}

// UPLOAD. One at a time, so the progress bar means one file. `signal` cancels: the request stops and the reserved space is given back.
let controller: AbortController | null = null
form.addEventListener('submit', async (e) => {
  e.preventDefault()
  const files = [...(fileInput.files ?? [])]
  if (!files.length) return
  problem.textContent = ''
  goBtn.disabled = true; cancelBtn.hidden = false; bar.hidden = false
  controller = new AbortController()
  try {
    for (const [i, file] of files.entries()) {
      status.textContent = `Uploading ${file.name} (${i + 1} of ${files.length})…`
      bar.value = 0
      await photos.upload(file, { signal: controller.signal, onProgress: (p) => { bar.value = p.fraction } })
    }
    status.textContent = files.length === 1 ? 'Uploaded.' : `Uploaded ${files.length} photos.`
    form.reset()
    await refresh()
  } catch (err) {
    status.textContent = ''
    problem.textContent = explain(err)
    await refresh().catch(() => {})
  } finally {
    controller = null
    goBtn.disabled = false; cancelBtn.hidden = true; bar.hidden = true
  }
})
cancelBtn.addEventListener('click', () => controller?.abort())

// What this bucket allows the current person, from dg.storage.buckets(): show the size limit and don't offer what would be refused.
async function showLimits() {
  const mine = (await dg.storage.buckets()).find((b) => b.name === 'photos')
  if (!mine) { problem.textContent = explain({ code: 'bucket_not_found' }); return }
  $('#limits').textContent = `Up to ${mb(mine.limits.types['image/*'] ?? mine.limits.fileBytes)} per photo.`
  goBtn.disabled = !mine.can.upload
}

function render() {
  const user = dg.user
  $('#signed-out').hidden = !!user
  $('#signed-in').hidden = !user
  if (!user) return
  $('#who').textContent = user.email
  void showLimits().then(refresh).catch((e) => { problem.textContent = explain(e) })
}

$('#sign-in').addEventListener('click', () => { dg.signIn().catch((e) => { problem.textContent = explain(e) }) })
$('#sign-out').addEventListener('click', () => void dg.signOut())
dg.onChange(render)
void dg.ready.then(render)
