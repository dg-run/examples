#!/usr/bin/env node
// Uploads a built zip to dg.run as a new build of YOUR app. No dependencies: Node 20 or newer is all it needs.
//
//   node scripts/dg-deploy.mjs app.zip
//
// Settings (environment variables):
//   DG_DEPLOY_KEY  required  a deploy key: dg.run -> Developer -> API keys -> New key -> "Deploy builds only". Keep it a SECRET.
//   DG_APP_ID      required  the id of the app that gets the build (shown next to the key when you make it)
//   DG_ORIGIN      optional  the dg.run site, default https://dg.run (a self-hosted platform has its own address)
//
// What happens on dg.run is exactly "Upload new build" in My apps: the zip is checked (the same rules, the same errors) and lands in the app's
// SANDBOX. Nothing goes live by itself: you test the build on its private sandbox address and publish it from My apps.
//
// The three calls (the same ones `npx create-dg --publish` makes), all `POST <origin>/rpc/<procedure>` with the body {"json": <input>, "meta": []}
// and the header `Authorization: Bearer <deploy key>`:
//   1. publish/requestUpload  {}                                  -> { uploadId, maxBundleBytes, upload: { url, fields } }
//   2. POST multipart to upload.url: every field of upload.fields first, the zip as `file` last (it goes straight to storage)
//   3. publish/upload         { uploadId, fileName, id: <app> }   -> { id, name, status, sandboxUrl, waiting, warnings, dashboard }
import { appendFileSync, existsSync, readFileSync, statSync } from 'node:fs'
import { basename } from 'node:path'

const origin = (process.env.DG_ORIGIN || 'https://dg.run').replace(/\/+$/, '')
const key = (process.env.DG_DEPLOY_KEY || '').trim()
const appId = (process.env.DG_APP_ID || '').trim()
const file = process.argv[2]
const onGitHub = process.env.GITHUB_ACTIONS === 'true'

/** Ends the run with a message (an annotation on GitHub, plain text elsewhere). */
function die(message) {
  console.error(onGitHub ? `::error title=dg.run deploy::${message.replace(/\r?\n/g, ' ')}` : `Error: ${message}`)
  process.exit(1)
}

/** What an error from dg.run means for someone who has to fix a CI setting (the keys are dg.run's `errors.*` names). */
function explain(status, errorKey, detail) {
  const at = detail ? ` (${detail})` : ''
  switch (errorKey) {
    case 'invalid_api_key': return 'dg.run did not accept DG_DEPLOY_KEY (wrong, revoked, or its owner is blocked). Make a new deploy key in Developer -> API keys and update the secret.'
    case 'key_not_deploy': return 'DG_DEPLOY_KEY is not a deploy key. Make one with the access "Deploy builds only" in Developer -> API keys.'
    case 'generic': return 'dg.run has no such app for this key. Check DG_APP_ID, and that the app is ticked in the deploy key (Developer -> API keys).'
    case 'deploy_needs_app': return 'DG_APP_ID is missing.'
    case 'project_suspended': return 'That app is suspended, so no new build can be uploaded.'
    case 'bundle_too_large': return 'The zip is too large for dg.run (25 MB at most).'
    case 'rate_limited': case 'too_many_from_network': return 'dg.run is limiting deploys from this key for a while (at most 30 an hour). Try again later.'
    default: return `dg.run refused the build: ${errorKey}${at}. The same list of problems is shown when you upload the zip in My apps (see the bundle requirements in the docs).`
  }
}

class ApiError extends Error {
  constructor(status, key, detail = '') { super(key); this.status = status; this.key = key; this.detail = detail }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** One oRPC call. Network errors and 5xx/429 answers are retried (`retries`) with a pause: a CI runner's network can hiccup. */
async function rpc(procedure, input, { retries = 0, timeoutMs = 30_000 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`${origin}/rpc/${procedure}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ json: input, meta: [] }),
        signal: AbortSignal.timeout(timeoutMs),
      })
      const text = await res.text()
      let body = null
      try { body = JSON.parse(text) } catch { /* not JSON */ }
      if (res.ok) {
        if (!body || !('json' in body)) throw new ApiError(res.status, 'bad_response')
        return body.json
      }
      const err = body?.json ?? {}
      throw new ApiError(res.status, err.message || `http_${res.status}`, err.data?.detail || '')
    } catch (e) {
      const transient = !(e instanceof ApiError) || e.status >= 500 || e.status === 429
      if (!transient || attempt >= retries) throw e instanceof ApiError ? e : new ApiError(0, 'unreachable')
      await sleep(2000 * (attempt + 1))
    }
  }
}

async function main() {
  if (!file) die('Usage: node scripts/dg-deploy.mjs <file.zip>')
  if (!key) die('DG_DEPLOY_KEY is not set. Add it as a secret in your repository (Settings -> Secrets and variables -> Actions) and pass it to this step with `env:`.')
  if (!appId) die('DG_APP_ID is not set. It is the id shown next to the deploy key in Developer -> API keys (add it as a repository variable).')
  if (!existsSync(file) || !statSync(file).isFile()) die(`${file} was not found. Build and pack the app first.`)
  const zip = readFileSync(file)
  if (!zip.length) die(`${file} is empty.`)

  console.log(`${basename(file)} (${(zip.length / 1024).toFixed(0)} KB) -> ${new URL(origin).host}, app ${appId}`)

  console.log('  preparing the upload')
  const target = await rpc('publish/requestUpload', {}, { retries: 2 })
  if (zip.length > target.maxBundleBytes) throw new ApiError(413, 'bundle_too_large')

  console.log('  uploading')
  for (let attempt = 0; ; attempt++) {
    const form = new FormData()
    for (const [k, v] of Object.entries(target.upload.fields)) form.append(k, v)
    form.append('file', new Blob([zip], { type: 'application/zip' }), basename(file))
    let res
    try { res = await fetch(new URL(target.upload.url, origin), { method: 'POST', body: form, signal: AbortSignal.timeout(5 * 60_000) }) } catch { res = null }
    if (res?.ok) break
    if (res && res.status < 500) throw new ApiError(res.status, res.status === 413 ? 'bundle_too_large' : `upload_failed_${res.status}`)
    if (attempt >= 2) throw new ApiError(res?.status ?? 0, res ? `upload_failed_${res.status}` : 'unreachable')
    await sleep(2000 * (attempt + 1))
  }

  console.log('  checking the build')
  // Not retried: a second call could make a second version if the first one got through.
  const done = await rpc('publish/upload', { uploadId: target.uploadId, fileName: basename(file), id: appId }, { timeoutMs: 120_000 })

  for (const w of done.warnings ?? []) console.log(`warning: ${w.code}${w.detail ? ` (${w.detail})` : ''}`)
  console.log(done.waiting
    ? `"${done.name}": the new build waits in the app's own sandbox${done.sandboxUrl ? `: ${done.sandboxUrl}` : ''}\nPublish it from ${done.dashboard}`
    : `"${done.name}" is in your sandbox${done.sandboxUrl ? `: ${done.sandboxUrl}` : ''}\nRequest a review from ${done.dashboard}`)

  // GitHub Actions: step outputs and a summary on the run's page. A courtesy: never fail a deploy because of them.
  const oneLine = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ')
  try {
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `app_id=${oneLine(done.id)}\nsandbox_url=${oneLine(done.sandboxUrl)}\nwaiting=${done.waiting}\n`)
    if (process.env.GITHUB_STEP_SUMMARY) {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY,
        `### Deployed to dg.run\n\n- App: **${oneLine(done.name)}**\n- Branch or tag: \`${oneLine(process.env.GITHUB_REF_NAME || 'local')}\`, commit \`${oneLine((process.env.GITHUB_SHA || '').slice(0, 7) || 'local')}\`\n`
        + `- Build: ${done.waiting ? "waiting in the app's sandbox" : 'in the sandbox'}${done.sandboxUrl ? ` - [try it](${oneLine(done.sandboxUrl)})` : ''}\n`
        + `- Next: [${done.waiting ? 'publish it' : 'request a review'} in My apps](${oneLine(done.dashboard)})\n`)
    }
  } catch { /* ignore */ }
}

main().catch((e) => {
  if (e instanceof ApiError) die(e.key === 'unreachable' ? `Could not reach ${origin}.` : explain(e.status, e.key, e.detail))
  die(e instanceof Error ? e.message : 'Something went wrong.')
})
