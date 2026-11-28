# sudoku-pwa

A classic 9×9 **Sudoku** built the same way as [`market-pwa`](../market-pwa/): your address has **two different pages**.

| Where | What people see |
|---|---|
| `https://sudoku.<root>/` | A **store page** that asks the visitor to install. It has an *Install Sudoku* button and a *Play in the browser* link. |
| `https://sudoku.<root>/app` | **The game itself**, in its own folder. |
| The installed app | Always starts at `/app` (`start_url`), so installed users **never see the store page**. |

The marketplace has no opinion about any of this: it serves your files at your address. Installing, working offline and the store page are all your own code. There is no SDK and no backend, so there is nothing to configure.

## The game

- **Puzzles are made on the device** (`site/app/app.js`): a random complete grid is built by backtracking, then cells are removed one at a time and a cell is kept whenever removing it would allow a second solution. Every puzzle therefore has exactly one solution. Easy leaves 38 givens, Medium 32, Hard 27; making one takes a few milliseconds.
- Tap a cell to highlight its row, column, box and matching numbers. Wrong numbers turn red and count as mistakes. Undo, Erase and Hint are included; on a keyboard use `1`–`9`, `Backspace` and the arrow keys.
- A number button turns off once all nine of that number are on the board.
- The game, clock and mistakes are saved in `localStorage` (key `sudoku:v1`) after every move, so closing the app or going offline loses nothing. A damaged save is ignored and a new game starts.

## How the PWA part works

Identical to `market-pwa`, with the names changed:

- `site/manifest.webmanifest`: `start_url: "/app?source=pwa"`, `scope: "/"`, `display: "standalone"`, icons (192, 512, maskable).
- `site/market.js`: keeps `beforeinstallprompt` and calls `prompt()` when the visitor presses the button. Without a prompt (iPhone/iPad Safari, Firefox desktop) it explains how to install by hand. Opened in the installed window it goes straight to `/app`.
- `site/sw.js`: one service worker for the whole site. Pages: network first, saved copy when offline. Files: saved copy, refreshed in the background. It never touches `/_dg/`. `{{BUILD}}` becomes a hash on every build, so a new version replaces the old cache.
- In a normal tab the game shows a slim bar linking back to the store page; installed, the bar is hidden.

## Try it locally

```bash
npm install                  # once, in the repo root
npm run dev                  # the marketplace, http://localhost:3000
cd examples/sudoku-pwa
npm run pack                 # -> sudoku-pwa.zip (a prebuilt one is already included)
```

1. Log in at `/login` (code `55555`) → **My apps** → submit subdomain `sudoku-pwa` with `sudoku-pwa.zip`.
2. As an admin, open `/admin/projects`, **Test** the version and approve it.
3. Open **http://sudoku-pwa.localhost:3000/** in Chrome or Edge and press **Install Sudoku**. The installed window opens `/app`.

For your real address build with `ORIGIN=https://your-name.example.app npm run pack` (canonical link, sitemap, `related_applications`).

## Good to know

- Install prompts need HTTPS (or `localhost`), a manifest with `start_url` inside `scope`, and 192 and 512 px icons.
- `python3 scripts/icons.py` redraws the icons (or replace the PNGs with your own).
- To change the look, edit `site/shared.css` (colors, buttons) and `site/app/app.css` (the board).
