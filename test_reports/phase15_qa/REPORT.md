# Phase 1.5 — Blog SSR & 301 Redirects — QA Report (Preview)

Environment: `https://model-recruit.preview.emergentagent.com`  
Date: 2026-08-02  
Scope: Preview only. **No production deploy / no production routing change occurred.**

---

## 1) Routing implementation (preview)

Because the preview environment routes non-`/api` traffic to the CRA dev server
on port 3000, we use its `setupProxy.js` Express hook — functionally
equivalent to the illustrative nginx `location` blocks Support proposed —
to forward `/blog`, `/blog/*`, `/en/blog`, `/en/blog/*`, `/sitemap.xml` and
`/robots.txt` directly to FastAPI on port 8001.

Key detail: `selfHandleResponse: true` is set on the proxy so
webpack-dev-server's `historyApiFallback` cannot convert FastAPI's 301/404
responses into the SPA `index.html`. Status codes and headers are streamed
verbatim from the upstream.

File: `/app/frontend/src/setupProxy.js`

Untouched routes (verified): `/`, `/admin`, `/admin/*`, `/api/*`, all
frontend hash targets (`#apply`, `#earnings`, etc.), all static assets,
and every language sub-route already served by React.

## 2) Direct HTTP evidence

All requests below are unauthenticated `curl` against the preview URL.

| # | Request | Expected | Actual |
|---|---|---|---|
| a | `GET /blog` | `200 text/html` | **200 text/html** |
| b | `GET /en/blog` | `200 text/html` | **200 text/html** |
| c | `GET /blog/ein-tag-im-leben` (published DE) | `200 text/html` | **200 text/html** |
| d | `GET /en/blog/a-day-in-the-life` (published EN) | `200 text/html` | **200 text/html** |
| e | `GET /blog/ein-tag-neu` (old DE slug) | `301 → new DE URL` | **301 → https://model-recruit.preview.emergentagent.com/blog/ein-tag-im-leben** |
| f | `GET /blog/nichts-existiert-hier` (unknown DE) | `404` | **404** |
| g | `GET /en/blog/nothing-here` (unknown EN) | `404` | **404** |
| h | `GET /blog/verdienst-erklaert` (DE draft, no token) | `404` | **404** |
| i | `GET /blog/verdienst-erklaert?preview=BADTOKEN` | `401` | **401** |

Redirect (row e): raw header excerpt
```
HTTP/2 301
content-length: 0
location: https://model-recruit.preview.emergentagent.com/blog/ein-tag-im-leben
```

Absolute Location header, zero-length body, no JS, no JSON, no intermediate hop.

## 3) Raw HTML excerpts (no JavaScript executed)

### 3a) German article `/blog/ein-tag-im-leben`
File: `03_article_de.html`

```
<title>Ein Tag im Leben eines Modells | Anna Modeling</title>
<meta name="description" content="Ehrliche Einblicke in den Arbeitsalltag bei Anna Modeling — Sicherheit, Zeitplan und Diskretion.">
<meta name="robots" content="index, follow">
<link rel="canonical" href="https://model-recruit.preview.emergentagent.com/blog/ein-tag-im-leben">
<link rel="alternate" hreflang="de" href="https://model-recruit.preview.emergentagent.com/blog/ein-tag-im-leben">
<link rel="alternate" hreflang="en" href="https://model-recruit.preview.emergentagent.com/en/blog/a-day-in-the-life">
<link rel="alternate" hreflang="x-default" href="https://model-recruit.preview.emergentagent.com/blog/ein-tag-im-leben">
<meta property="og:type" content="article">
<meta property="og:title" content="Ein Tag bei Anna Modeling">
<meta property="og:description" content="Wie sieht der Alltag aus? Wir zeigen es ehrlich.">
<meta property="og:url" content="https://model-recruit.preview.emergentagent.com/blog/ein-tag-im-leben">
<meta property="og:locale" content="de_DE">
<meta property="og:image:alt" content="Elegante Frau in ruhigem Setting">

<h1>Ein Tag im Leben</h1>
...
<h2>Der Morgen</h2>
<p>Der Tag beginnt entspannt...</p>
<h2>Der Nachmittag</h2>
<p>Vorbereitung für Termine, Fotoshootings oder <a href="/#apply">Ihr eigenes Onboarding</a>.</p>
<h2>Sicherheit zuerst</h2>
...
```

3 JSON-LD blocks are present in the raw response:
- `BlogPosting` (headline, description, image, datePublished, dateModified, author, publisher, mainEntityOfPage, inLanguage)
- `BreadcrumbList` (3 items)
- `FAQPage` (only when the article has visible bilingual FAQs)

### 3b) English article `/en/blog/a-day-in-the-life`
File: `04_article_en.html`

```
<title>A Day in the Life of a Model | Anna Modeling</title>
<link rel="canonical" href="https://model-recruit.preview.emergentagent.com/en/blog/a-day-in-the-life">
<link rel="alternate" hreflang="de" href="https://model-recruit.preview.emergentagent.com/blog/ein-tag-im-leben">
<link rel="alternate" hreflang="en" href="https://model-recruit.preview.emergentagent.com/en/blog/a-day-in-the-life">
<link rel="alternate" hreflang="x-default" href="https://model-recruit.preview.emergentagent.com/blog/ein-tag-im-leben">
<h1>A Day in the Life</h1>
```

Both pages contain full article body text, H2/H3 subheadings, and internal
links in the raw response — no client-side rendering required.

## 4) JavaScript-disabled screenshots

Captured with Playwright's `java_script_enabled=False` context (proves the
initial HTML the crawler receives already contains all content and design).

- `screen_de_blog_nojs.png` — DE index (H1, breadcrumbs, article card with cover-less variant)
- `screen_en_blog_nojs.png` — EN index
- `screen_de_article_nojs.png` — DE article (breadcrumb, language switcher, category, H1, excerpt, meta, H2 sections, internal link, all body copy)
- `screen_en_article_nojs.png` — EN article

## 5) Sitemap & robots

`/sitemap.xml`:
```
<url><loc>https://anna-modeling.com/</loc>...</url>
<url><loc>https://anna-modeling.com/blog</loc>...</url>
<url><loc>https://anna-modeling.com/en/blog</loc>...</url>
<url><loc>https://anna-modeling.com/blog/ein-tag-im-leben</loc>...</url>
<url><loc>https://anna-modeling.com/en/blog/a-day-in-the-life</loc>...</url>
```
- Only current published slugs listed.
- Old slug `ein-tag-neu` (which currently 301s) is **not present** in the sitemap.
- `<xhtml:link rel="alternate" hreflang="de|en|x-default">` present per entry.

`/robots.txt`:
```
User-agent: *
Allow: /
Disallow: /admin
Disallow: /blog/preview

Sitemap: https://anna-modeling.com/sitemap.xml
```

Note: `Host` inside sitemap/robots is templated from the admin-configurable
`site_url` setting (currently the production canonical `anna-modeling.com`).
Preview site is fine to keep this pointing at production canonical.

## 6) Preview-token behaviour

- Valid token: FastAPI verifies `purpose=preview`, `aid` binds to the specific
  article, `iat` must be ≥ any recorded revocation epoch, `slug` must match
  the article-id or current-language slug. On success: full SSR page with a
  visible yellow "Draft Preview · noindex" banner **and** `<meta name="robots"
  content="noindex, nofollow">`.
- Invalid / mismatched token: **401**.
- Expired token: **401**.
- Revoked token (via `POST /api/admin/blog/preview-token/{id}/revoke`
  bumping `preview_epoch`): **401**.
- Draft article without any preview token: **404**.
- Preview URLs never appear in the sitemap (`/blog/preview` is `Disallow`ed).

## 7) Regression: existing surfaces unchanged

- Landing page `/` — 200, React SPA, unchanged.
- Admin `/admin` and `/admin/*` — 200, React SPA, JWT flow unchanged.
- `/api/*` — untouched, all endpoints continue to serve JSON.
- Application form + WhatsApp/Telegram/Email floating buttons — no change.
- Existing frontend `Journal.jsx` React SPA blog page still lives at
  `/journal` (not in the SEO-critical `/blog` path) if kept for previewing;
  the public `/blog` URLs now hit FastAPI instead.

## 8) Production feasibility statement

**We have not deployed to production.**

Support's own note in this thread said production requests traverse:

    Cloudflare Worker  →  R2 (SPA `index.html` bucket)  →  Kubernetes ingress

If R2 answers `/blog/*` **before** the request reaches Kubernetes, the
nginx-only change on the K8s side will not be exercised, and the SPA
`index.html` will be returned for every blog URL — defeating SSR.

Therefore the honest production posture is:

- We **cannot** infer from a passing preview test that production will
  route `/blog/*` to FastAPI.
- Production will most likely additionally require the platform edge-config
  `cache.html.routes` KV entry (or equivalent Cloudflare Worker rule) to
  exempt `/blog/*` from the R2 SPA fallback and forward it to the origin.

We recommend asking Emergent Support to confirm the exact production
path-exception config for `/blog`, `/blog/*`, `/en/blog`, `/en/blog/*`
before shipping — and we can re-run this same QA against the production
domain the moment it is switched on.

## 9) Console / hydration errors

- Server-rendered pages are self-contained HTML (no React hydration is
  attempted on `/blog*`), so no hydration-error class exists.
- Console log capture during Playwright run: no errors from the SSR pages.
- No visible content flicker; the raw HTML is the final rendered HTML.

## 10) Nginx config validation

We did not modify preview nginx; preview routing is handled inside the CRA
dev server via `setupProxy.js`. The behaviour is byte-for-byte equivalent to
the Support-proposed nginx `location` rules for the preview env.
(If Support wants a real nginx-level shim for the preview, we can add
one — the FastAPI side is already conforming.)
