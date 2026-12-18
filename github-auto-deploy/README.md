# Auto deploy to dg.run from GitHub

Push to `main` (or a release branch, or publish a GitHub release) and GitHub builds this app and uploads it to your app's **sandbox** on dg.run by itself. Nothing goes live on its own: you try the build on its private address and publish it from **My apps**.

Full guide: <https://dg.run/docs/github-deploy> (source: `content/docs/en/github-deploy.md`).

## What is in here

| File | What it does |
| --- | --- |
| `.github/workflows/deploy-dg.yml` | The workflow: installs, builds, zips, keeps the zip as a GitHub artifact, uploads to dg.run. |
| `scripts/dg-deploy.mjs` | The upload, in one dependency-free file (Node 20+). Also runs on your machine: `npm run deploy`. |
| `scripts/pack.mjs` | Zips `dist/` into `app.zip` (files at the zip root, as dg.run wants). |
| `src/`, `index.html`, `public/` | The app itself: a page that shows which commit and branch it was built from. Replace it with yours. |

## Set it up (about five minutes)

1. **Make this folder the root of a GitHub repository** (the workflow must be at `.github/workflows/` in the repo root) and push it.
2. **Put a first build on dg.run.** A deploy key updates an app, it never creates one. Run `npm install`, then `npm run pack`, and upload `app.zip` in **My apps** on dg.run.
3. **Make a deploy key.** dg.run → **Developer → API keys → New key** → access **Deploy builds only** → tick your app → *Create key*. Copy the key (shown once) and the app id shown under it.
4. **Give GitHub the key and the id.** Repository → **Settings → Secrets and variables → Actions**:
   - *Secrets* → new secret `DG_DEPLOY_KEY` = the key
   - *Variables* → new variable `DG_APP_ID` = the app id
5. **Push to `main`.** Open the **Actions** tab: *Deploy to dg.run* runs, and its summary links to the new build in your sandbox.

## Which pushes deploy?

`main`, `release`, `release/**`, a published GitHub release, and the **Run workflow** button. Edit the `on:` block in the workflow to change that.

To send release builds to a different app, make a second app, tick both in the same key, and add a repository variable `DG_APP_ID_RELEASE` with the second app's id.

## Deploy from your own machine

```bash
export DG_DEPLOY_KEY=dgk_…      # the same key
export DG_APP_ID=<app id>
npm run deploy                   # builds, zips and uploads
```

Self-hosted dg.run? Also set `DG_ORIGIN=https://your-platform.example` (in GitHub: a repository variable `DG_ORIGIN`).

## Keep in mind

- Keep the key a **secret**. It can only upload builds to the apps you ticked, but anyone who has it can do that.
- The workflow never runs for pull requests, so forks can't trigger a deploy.
- A deploy key is limited to 30 deploys an hour.
