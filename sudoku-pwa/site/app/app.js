// Sudoku: a 9×9 puzzle made on the device, with exactly one solution. The game lives in localStorage, so it works the same offline.
const KEY = 'sudoku:v1'
const $ = (id) => document.getElementById(id)
const boardEl = $('board'), padEl = $('pad'), bar = $('bar'), winDlg = $('win')

const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
bar.hidden = isStandalone // installed: no bar. In a browser tab: offer the install.

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').then((reg) => {
  // An installed app stays open for days: look for a new version when it comes back to the foreground.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && navigator.onLine) void reg.update() })
}).catch(() => {})

/* ---------- puzzle engine ---------- */
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]] } return a }

// Can v go in cell i (row, column and 3×3 box all free of it)?
function fits(g, i, v) {
  const r = (i / 9) | 0, c = i % 9
  for (let k = 0; k < 9; k++) {
    if (k !== c && g[r * 9 + k] === v) return false
    if (k !== r && g[k * 9 + c] === v) return false
  }
  const br = r - (r % 3), bc = c - (c % 3)
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    const j = (br + a) * 9 + bc + b
    if (j !== i && g[j] === v) return false
  }
  return true
}

// The empty cell with the fewest candidates (the fastest one to branch on), or a dead end.
function next(g) {
  let best = -1, opts = null
  for (let i = 0; i < 81; i++) if (!g[i]) {
    const o = []
    for (let v = 1; v < 10; v++) if (fits(g, i, v)) o.push(v)
    if (!o.length) return { dead: true }
    if (!opts || o.length < opts.length) { best = i; opts = o; if (o.length === 1) break }
  }
  return { best, opts }
}

function fill(g) { // a random complete grid, by backtracking
  const { best, opts, dead } = next(g)
  if (dead) return false
  if (best < 0) return true
  for (const v of shuffle(opts)) { g[best] = v; if (fill(g)) return true }
  g[best] = 0
  return false
}

function solutions(g, max) { // how many solutions (up to max); g is left as it was
  const { best, opts, dead } = next(g)
  if (dead) return 0
  if (best < 0) return 1
  let n = 0
  for (const v of opts) { g[best] = v; n += solutions(g, max - n); if (n >= max) break }
  g[best] = 0
  return n
}

const GIVENS = { easy: 38, medium: 32, hard: 27 }
function make(level) { // empty cells one by one, keeping a cell whenever removing it would allow a second solution
  const sol = Array(81).fill(0)
  fill(sol)
  const puz = sol.slice()
  let given = 81
  for (const i of shuffle([...Array(81).keys()])) {
    if (given <= GIVENS[level]) break
    const v = puz[i]
    puz[i] = 0
    if (solutions(puz, 2) !== 1) puz[i] = v
    else given--
  }
  return { sol, puz }
}

/* ---------- state ---------- */
let S = null, sel = -1
const ok = (s) => s && ['sol', 'puz', 'cur'].every((k) => Array.isArray(s[k]) && s[k].length === 81) && GIVENS[s.level]
try { S = JSON.parse(localStorage.getItem(KEY) || 'null') } catch { S = null }
if (!ok(S)) S = null
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch { /* storage full or blocked: keep playing in memory */ } }
const fmt = (t) => `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}`

function newGame(level) {
  const { sol, puz } = make(level)
  S = { level, sol, puz, cur: puz.slice(), t: 0, miss: 0, hist: [], done: false }
  sel = -1
  save(); render()
}

/* ---------- board ---------- */
for (let i = 0; i < 81; i++) {
  const d = document.createElement('div')
  d.dataset.i = String(i)
  d.dataset.s = 'c' + (i % 9 % 3 === 2 && i % 9 < 8 ? ' r' : '') + (((i / 9) | 0) % 3 === 2 && i < 72 ? ' b' : '')
  d.setAttribute('role', 'gridcell')
  boardEl.append(d)
}
for (let v = 1; v <= 9; v++) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: String(v) }); b.setAttribute('aria-label', `Put ${v}`); padEl.append(b) }
const levelBtns = [...document.querySelectorAll('.levels button')]

function render() {
  const { cur, puz, sol } = S, sv = sel >= 0 ? cur[sel] : 0, placed = Array(10).fill(0)
  ;[...boardEl.children].forEach((d, i) => {
    const v = cur[i]
    d.textContent = v ? String(v) : ''
    let k = d.dataset.s
    if (puz[i]) k += ' given'
    if (v && v !== sol[i]) k += ' err'
    if (sel >= 0 && i !== sel) {
      const r = (i / 9) | 0, c = i % 9, sr = (sel / 9) | 0, sc = sel % 9
      if (r === sr || c === sc || (((r / 3) | 0) === ((sr / 3) | 0) && ((c / 3) | 0) === ((sc / 3) | 0))) k += ' peer'
      if (sv && v === sv) k += ' same'
    }
    if (i === sel) k += ' sel'
    d.className = k
    d.setAttribute('aria-label', `Row ${((i / 9) | 0) + 1}, column ${(i % 9) + 1}, ${v || 'empty'}`)
    if (v === sol[i]) placed[v]++
  })
  ;[...padEl.children].forEach((b, n) => { b.disabled = placed[n + 1] >= 9 }) // all nine of that number are in
  levelBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.level === S.level)))
  $('time').textContent = fmt(S.t)
  $('miss').textContent = String(S.miss)
  $('undo').disabled = !S.hist.length || S.done
}

function setVal(v, i = sel) {
  if (i < 0 || S.puz[i] || S.done || S.cur[i] === v) return
  S.hist.push({ i, prev: S.cur[i], miss: S.miss })
  S.cur[i] = v
  if (v && v !== S.sol[i]) S.miss++
  render(); save()
  if (S.cur.every((x, k) => x === S.sol[k])) {
    S.done = true; save()
    $('win-text').textContent = `${S.level[0].toUpperCase() + S.level.slice(1)} puzzle solved in ${fmt(S.t)} with ${S.miss} mistake${S.miss === 1 ? '' : 's'}.`
    winDlg.showModal()
  }
}

boardEl.addEventListener('click', (e) => { const c = e.target.closest('.c'); if (c) { sel = Number(c.dataset.i); render() } })
padEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setVal(Number(b.textContent)) })
$('erase').onclick = () => setVal(0)
$('undo').onclick = () => {
  const h = S.hist.pop()
  if (!h || S.done) return
  S.cur[h.i] = h.prev; S.miss = h.miss; sel = h.i
  render(); save()
}
$('hint').onclick = () => { // fill the selected cell if it is empty or wrong, otherwise the first one that is
  if (S.done) return
  const i = sel >= 0 && !S.puz[sel] && S.cur[sel] !== S.sol[sel] ? sel : S.cur.findIndex((v, k) => v !== S.sol[k])
  if (i < 0) return
  sel = i
  setVal(S.sol[i], i)
}
levelBtns.forEach((b) => b.addEventListener('click', () => {
  const started = !S.done && S.cur.some((v, i) => v !== S.puz[i])
  if (started && !confirm('Start a new game? Your current game will be lost.')) return
  newGame(b.dataset.level)
}))
$('win-again').onclick = () => { winDlg.close(); newGame(S.level) }

addEventListener('keydown', (e) => {
  if (winDlg.open || e.metaKey || e.ctrlKey || e.altKey) return
  if (/^[1-9]$/.test(e.key)) setVal(Number(e.key))
  else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') setVal(0)
  else if (e.key.startsWith('Arrow')) {
    e.preventDefault()
    let r = sel < 0 ? 4 : (sel / 9) | 0, c = sel < 0 ? 4 : sel % 9
    if (sel >= 0) {
      if (e.key === 'ArrowUp') r = Math.max(0, r - 1)
      if (e.key === 'ArrowDown') r = Math.min(8, r + 1)
      if (e.key === 'ArrowLeft') c = Math.max(0, c - 1)
      if (e.key === 'ArrowRight') c = Math.min(8, c + 1)
    }
    sel = r * 9 + c
    render()
  }
})

// The clock only runs while the game is on screen and unfinished.
setInterval(() => { if (document.hidden || S.done) return; S.t++; $('time').textContent = fmt(S.t); if (S.t % 5 === 0) save() }, 1000)
document.addEventListener('visibilitychange', () => { if (document.hidden) save() })

if (!S) newGame('medium'); else render()
