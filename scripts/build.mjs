// Builds the static redirect site into ./dist from redirects.json.
// No dependencies: run with `node scripts/build.mjs` (Node 18+).
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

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

function page(url) {
  const u = esc(url)
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Redirecting…</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${u}">
<link rel="canonical" href="${u}">
<script>location.replace(${JSON.stringify(url).replace(/</g, '\\u003c')})</script>
</head>
<body>
<p>Redirecting to <a href="${u}">${u}</a>…</p>
</body>
</html>
`
}

function write(file, content) {
  const full = join(dist, file)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, content)
}

assertUrl(config.home, 'home')
rmSync(dist, { recursive: true, force: true })

write('index.html', page(config.home))
write('404.html', page(config.home)) // unknown paths fall back to the channel
write('.nojekyll', '')
if (config.domain) write('CNAME', config.domain + '\n')

// Netlify: real HTTP redirects (302, since sponsor URLs may change). Ignored by GitHub Pages.
const netlify = [`/ ${config.home} 302`]

for (const [path, url] of Object.entries(config.redirects)) {
  if (!/^\/[a-z0-9][a-z0-9/_-]*$/.test(path)) {
    throw new Error(`Invalid path "${path}": use lowercase letters, numbers, "-", "_" and "/", starting with "/"`)
  }
  assertUrl(url, path)
  write(join(path, 'index.html'), page(url))
  netlify.push(`${path} ${url} 302`)
}

write('_redirects', netlify.join('\n') + '\n')
console.log(`Built ${netlify.length} redirects into dist/`)
