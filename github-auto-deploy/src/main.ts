import './styles.css'

const { commit, ref, builtAt } = __BUILD__
const local = commit === 'local'

document.getElementById('app')!.innerHTML = `
  <h1>It works 🎉</h1>
  <p>${local ? 'This build was made on your own machine.' : 'This build was made by GitHub Actions and uploaded to dg.run by itself.'}</p>
  <dl>
    <dt>Branch or tag</dt><dd>${ref}</dd>
    <dt>Commit</dt><dd><code>${commit}</code></dd>
    <dt>Built at</dt><dd>${new Date(builtAt).toLocaleString()}</dd>
  </dl>
  <p class="hint">Change this text, push to <code>main</code>, and a new build appears in your sandbox on dg.run.</p>
`
