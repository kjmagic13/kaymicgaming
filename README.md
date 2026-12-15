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

## Links page and QR codes

The build also generates `/links` (e.g. kaymicgaming.com/links): a list of every short link, where it goes, and a QR code for each with PNG (1024px) and SVG downloads. The QR codes encode the short link, so changing a destination later never breaks a printed code.

The page is `noindex` and not linked from anywhere, but it is public to anyone who knows the URL. Move it with `"linksPage": "/somewhere-else"` in `redirects.json`, or turn it off with `"linksPage": null`. That path can't also be used as a redirect.

## Google Analytics (optional)

Redirects are tracked with GA4 when the `GA_MEASUREMENT_ID` build variable is set; if it's unset, no tracking code is emitted at all.

1. In GA: Admin → Data streams → add a **Web** stream for `kaymicgaming.com` and copy its **Measurement ID** (`G-XXXXXXXXXX`). This is not the numeric Property ID.
2. In GitHub: Settings → Secrets and variables → Actions → **Variables** tab → New repository variable. Name `GA_MEASUREMENT_ID`, value your `G-…` ID. (A variable, not a secret: the ID is public in the page source anyway.)
3. Re-run the deploy (Actions → Deploy to GitHub Pages → Run workflow), or push to `main`.

Each visit to a short link records a `page_view` whose page path is the link (`/dathost`), page title is `Redirect /dathost`, and with a `destination` parameter. Because a redirect leaves the page immediately, the redirect waits for the hit to send (up to 0.8s if GA is blocked, e.g. by an ad blocker, then it redirects anyway). `/links` is not tracked.

Locally: `GA_MEASUREMENT_ID=G-XXXXXXXXXX npm run build`. On Netlify, set the same variable under Site configuration → Environment variables, and check Realtime in GA after deploying: a real server-side 302 never loads a page, so it can't be tracked.

## Build locally

```sh
npm install
npm run build   # outputs ./dist
```

## Hosting

**GitHub Pages:** in the repo go to Settings → Pages → Source: **GitHub Actions**, and set the custom domain to `kaymicgaming.com` (the build writes the `CNAME` file). DNS: apex `A` records to GitHub Pages IPs (see GitHub docs) or `ALIAS`/`ANAME`.

**Netlify (later):** connect the repo; `netlify.toml` is already set up. The build also emits a `_redirects` file, so Netlify serves real HTTP 302 redirects instead of the HTML fallback pages GitHub Pages needs.
