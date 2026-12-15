// Builds the static redirect site into ./dist from redirects.json.
// No dependencies: run with `node scripts/build.mjs` (Node 18+).
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import QRCode from 'qrcode'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const config = JSON.parse(readFileSync(join(root, 'redirects.json'), 'utf8'))

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

function assertUrl(url, label) {
  let u
  try { u = new URL(url) } catch { throw new Error(`${label}: invalid URL "${url}"`) }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    throw new Error(`${label}: only http(s) URLs allowed, got "${url}"`)
  }
}

// Optional Google Analytics 4. Set GA_MEASUREMENT_ID (e.g. G-ABC123XYZ) at build time to enable.
// Unset or empty: pages are built exactly as before, with no tracking code.
const gaId = (process.env.GA_MEASUREMENT_ID ?? '').trim()
if (gaId && !/^G-[A-Z0-9]{4,}$/.test(gaId)) {
  throw new Error(
    `GA_MEASUREMENT_ID "${gaId}" is not a GA4 Measurement ID. Expected "G-XXXXXXXXXX" ` +
      '(Admin → Data streams → your web stream), not the numeric Property ID.'
  )
}

const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c')

// `label` names the hit in GA (page title); the page path is recorded automatically.
function page(url, label) {
  const u = esc(url)
  // Without tracking the redirect is instant. With tracking, a 0s meta refresh would navigate away
  // before gtag.js loads, so redirect from JS once the hit is sent (or after a short timeout if
  // GA is blocked), and keep the meta refresh as a <noscript> fallback.
  const refresh = gaId
    ? `<noscript><meta http-equiv="refresh" content="0; url=${u}"></noscript>`
    : `<meta http-equiv="refresh" content="0; url=${u}">`
  const script = gaId
    ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${gaId}"></script>
<script>
var dest = ${js(url)}, done = false
function go() { if (!done) { done = true; location.replace(dest) } }
setTimeout(go, 800)
window.dataLayer = window.dataLayer || []
function gtag() { dataLayer.push(arguments) }
gtag('js', new Date())
gtag('config', ${js(gaId)}, { send_page_view: false, transport_type: 'beacon' })
gtag('event', 'page_view', { page_title: ${js(label)}, destination: dest, event_callback: go, event_timeout: 800 })
</script>`
    : `<script>location.replace(${js(url)})</script>`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Redirecting…</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
${refresh}
<link rel="canonical" href="${u}">
${script}
</head>
<body>
<p>Redirecting to <a href="${u}">${u}</a>…</p>
</body>
</html>
`
}

// Where the (unlisted) page with every link and its QR codes lives. Set "linksPage": null to disable.
const linksPage = config.linksPage === undefined ? '/links' : config.linksPage

function write(file, content) {
  const full = join(dist, file)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, content)
}

assertUrl(config.home, 'home')
rmSync(dist, { recursive: true, force: true })

write('index.html', page(config.home, 'Redirect /'))
write('404.html', page(config.home, 'Redirect 404')) // unknown paths fall back to the channel
write('.nojekyll', '')
if (config.domain) write('CNAME', config.domain + '\n')

// Netlify: real HTTP redirects (302, since sponsor URLs may change). Ignored by GitHub Pages.
const netlify = [`/ ${config.home} 302`]
const entries = []

for (const [path, url] of Object.entries(config.redirects)) {
  if (linksPage && (path === linksPage || path.startsWith(linksPage + '/'))) {
    throw new Error(`"${path}" conflicts with the links page at "${linksPage}"`)
  }
  if (!/^\/[a-z0-9][a-z0-9/_-]*$/.test(path)) {
    throw new Error(`Invalid path "${path}": use lowercase letters, numbers, "-", "_" and "/", starting with "/"`)
  }
  assertUrl(url, path)
  write(join(path, 'index.html'), page(url, `Redirect ${path}`))
  netlify.push(`${path} ${url} 302`)
  entries.push({ path, url })
}

if (linksPage) {
  if (!config.domain) throw new Error('"domain" is required to generate QR codes')
  await writeLinksPage(entries)
}

write('_redirects', netlify.join('\n') + '\n')
console.log(`Built ${netlify.length} redirects into dist/${gaId ? ` (Google Analytics ${gaId})` : ''}`)

// ---- Links page with QR codes -------------------------------------------------------------

async function writeLinksPage(entries) {
  const base = `https://${config.domain}`
  const qrOpts = { errorCorrectionLevel: 'M', margin: 2, width: 1024 }
  const cards = []

  for (const { path, url } of [{ path: '/', url: config.home }, ...entries]) {
    const short = base + (path === '/' ? '' : path)
    const name = path === '/' ? 'home' : path.slice(1).replace(/\//g, '-')
    const svg = await QRCode.toString(short, { ...qrOpts, type: 'svg' })
    write(join(linksPage, 'qr', `${name}.svg`), svg)
    writeFileSync(join(dist, linksPage, 'qr', `${name}.png`), await QRCode.toBuffer(short, qrOpts))
    cards.push(`<article class="card">
  <img src="qr/${esc(name)}.svg" alt="QR code for ${esc(short)}" width="160" height="160">
  <div class="info">
    <h2>${esc(path)}</h2>
    <p class="short"><a href="${esc(short)}">${esc(short)}</a></p>
    <p class="dest">&rarr; <a href="${esc(url)}" rel="noreferrer">${esc(url)}</a></p>
    <p class="actions">
      <a class="btn" href="qr/${esc(name)}.png" download="kaymicgaming-${esc(name)}.png">PNG</a>
      <a class="btn" href="qr/${esc(name)}.svg" download="kaymicgaming-${esc(name)}.svg">SVG</a>
      <button class="btn" type="button" data-copy="${esc(short)}">Copy link</button>
    </p>
  </div>
</article>`)
  }

  write(join(linksPage, 'index.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Links</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<style>
  :root { color-scheme: light dark; font-family: system-ui, sans-serif; }
  body { max-width: 760px; margin: 2rem auto; padding: 0 1rem; }
  h1 { margin-bottom: .25rem }
  .sub { margin-top: 0; opacity: .7 }
  .card { display: flex; gap: 1rem; align-items: center; padding: 1rem; margin: 1rem 0; border: 1px solid #8884; border-radius: 12px; }
  .card img { background: #fff; border-radius: 8px; flex: none; }
  .info { min-width: 0 }
  .info h2 { margin: 0 0 .25rem; font-size: 1.15rem }
  .info p { margin: .2rem 0; overflow-wrap: anywhere }
  .dest { font-size: .85rem; opacity: .75 }
  .actions { margin-top: .75rem !important; display: flex; gap: .5rem; flex-wrap: wrap }
  .btn { font: inherit; font-size: .85rem; padding: .35rem .8rem; border: 1px solid #8886; border-radius: 8px; background: transparent; color: inherit; text-decoration: none; cursor: pointer }
  .btn:hover { background: #8882 }
  @media (max-width: 480px) { .card { flex-direction: column; align-items: flex-start } }
</style>
</head>
<body>
<h1>Links</h1>
<p class="sub">QR codes point at the short links, so changing a destination never invalidates a printed code. PNGs are 1024&times;1024.</p>
${cards.join('\n')}
<script>
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]')
  if (!b) return
  try { await navigator.clipboard.writeText(b.dataset.copy) } catch { return }
  const t = b.textContent; b.textContent = 'Copied!'; setTimeout(() => (b.textContent = t), 1200)
})
</script>
</body>
</html>
`)
}
