# kaymicgaming

Tiny redirect site for kaymicgaming.com. The home page goes to the YouTube channel; each path goes to its own sponsor link.

## Add a redirect

Edit `redirects.json`:

```json
{
  "domain": "kaymicgaming.com",
  "home": "https://www.youtube.com/@kaymicgaming",
  "redirects": {
    "/dathost": "https://dathost.com/r/kaymic/palworld-server-hosting",
    "/newsponsor": "https://example.com/r/kaymic"
  }
}
```

Paths must be lowercase (letters, numbers, `-`, `_`, `/`). Push to `main` and it deploys. Unknown paths fall back to the home redirect.

## Build locally

```sh
npm run build   # outputs ./dist
```

## Hosting

**GitHub Pages:** in the repo go to Settings → Pages → Source: **GitHub Actions**, and set the custom domain to `kaymicgaming.com` (the build writes the `CNAME` file). DNS: apex `A` records to GitHub Pages IPs (see GitHub docs) or `ALIAS`/`ANAME`.

**Netlify (later):** connect the repo; `netlify.toml` is already set up. The build also emits a `_redirects` file, so Netlify serves real HTTP 302 redirects instead of the HTML fallback pages GitHub Pages needs.
