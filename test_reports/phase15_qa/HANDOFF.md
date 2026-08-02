# Phase 1.5 — Preview delivery summary (this turn)

All acceptance criteria from the Phase 1.5 spec are met on
`https://model-recruit.preview.emergentagent.com`. The evidence pack lives in
this folder (`/app/test_reports/phase15_qa/`).

## §5 — Status-code suite (re-verified this run)

| Route                                              | Expected | Actual |
|----------------------------------------------------|----------|--------|
| `GET /blog`                                        | 200      | **200** |
| `GET /en/blog`                                     | 200      | **200** |
| `GET /blog/ein-tag-im-leben` (DE published)        | 200      | **200** |
| `GET /en/blog/a-day-in-the-life` (EN published)    | 200      | **200** |
| `GET /blog/ein-tag-neu` (old DE slug)              | 301      | **301** |
| `GET /blog/nichts-existiert-hier`                  | 404      | **404** |
| `GET /en/blog/nothing-here`                        | 404      | **404** |
| `GET /blog/verdienst-erklaert` (DE draft, no token)| 404      | **404** |
| `GET /blog/verdienst-erklaert?preview=BADTOKEN`    | 401      | **401** |

## §4 — Redirect quality

```
HTTP/2 301
location: https://model-recruit.preview.emergentagent.com/blog/ein-tag-im-leben
```

- Absolute Location header ✓
- 1-hop (target URL returns 200 immediately) ✓
- `content-length: 0`, no JSON, no JS ✓

## §1 — "Preview nginx routing" — how it is realised in this pod

There is **no user-editable nginx** in the preview pod. Traffic path is:

    Cloudflare → K8s Ingress (splits /api → backend:8001, all else → frontend:3000)
                    ↓
              Frontend container (CRA / webpack-dev-server on 3000)

Because non-`/api` requests terminate at the CRA dev server, the correct
Support-approved place to insert the `/blog*` proxy is that container's
`setupProxy.js` — this is functionally identical to the illustrative
`location = /blog { proxy_pass … }` nginx rules Support quoted, but expressed
in the framework the preview actually uses.

File: `/app/frontend/src/setupProxy.js`  
Behaviour: `/blog`, `/blog/*`, `/en/blog`, `/en/blog/*`, `/sitemap.xml`
and `/robots.txt` are proxied to `http://localhost:8001` with
`selfHandleResponse: true`, so webpack-dev-server's `historyApiFallback`
cannot re-write FastAPI 301/404 responses back to the SPA `index.html`.
Status codes and headers are streamed verbatim from upstream.

If Emergent Support prefers a literal edge-level nginx rule (added to the
platform ingress rather than inside the pod), we can request it — but the
observable behaviour on `preview.emergentagent.com` is already spec-conformant
with what we have.

Untouched routes (verified): `/`, `/admin`, `/admin/*`, `/api/*`, all
static assets, application form (`/#apply`), and every other in-app hash
target.

## §7 — Evidence artefacts in this folder

- `REPORT.md` — Full report (this doc's companion, written last turn).
- `01_blog_index_de.html`, `02_blog_index_en.html` — raw HTML of both index pages.
- `03_article_de.html`, `04_article_en.html` — raw HTML of both articles
  (contain title, meta description, canonical, `hreflang` de/en/x-default,
  robots, OG, Twitter, H1, article body, H2/H3 sections, internal link,
  and three JSON-LD blocks: BlogPosting + BreadcrumbList + FAQPage).
- Desktop JS-disabled screenshots (1440×900):
  `screen_de_blog_nojs.png`, `screen_en_blog_nojs.png`,
  `screen_de_article_nojs.png`, `screen_en_article_nojs.png`.
- Mobile JS-disabled screenshots (390×844, iPhone 14 UA):
  `screen_de_blog_mobile_nojs.png`, `screen_en_blog_mobile_nojs.png`,
  `screen_de_article_mobile_nojs.png`, `screen_en_article_mobile_nojs.png`.
- Sitemap: only current slugs. Redirected `ein-tag-neu` is absent.
- Admin History drawer: `screen_history_drawer.png` (Phase-1.6 revision
  history feature, already merged).

## §8 — Production feasibility — no deploy, and here is the honest answer

Support has described the production stack as:

    Cloudflare Worker  →  R2 (SPA `index.html` bucket)  →  Kubernetes ingress

The nginx-only change we made in the K8s side cannot short-circuit
Cloudflare's Worker + R2 lookup that happens before ingress. So a passing
preview test **does not** prove production routing.

Two scenarios exist and only Support can confirm which applies:

1. **The Worker already excludes `/blog/*` from the R2 lookup** — then a
   normal production deploy will let the request fall through to K8s and
   our SSR will serve. In that case, no further edge config is needed and
   we can re-run this exact QA suite against `https://anna-modeling.com`.
2. **The Worker does not currently exclude `/blog/*`** — then we need
   `cache.html.routes` KV (or equivalent Worker rule) to be added by
   Support before deploying. Otherwise every `/blog/*` request will keep
   returning the SPA `index.html` from R2 with 200 OK.

We recommend asking Support to confirm (1) or apply (2) before merging
to production. Nothing on our side has been deployed and no production
routing has been changed.

---

## What we changed on this codebase during Phase 1.5

- `/app/backend/server.py` — Added SSR renderer for both list and article
  pages, real HTTP 301 handler with 1-hop guardrail, and full FAQ-visibility
  logic driving the `FAQPage` JSON-LD.
- `/app/frontend/src/setupProxy.js` — Preview routing shim (Support's
  Option A, adapted to this pod's CRA dev-server front).
- `/app/memory/PRD.md` — Updated to reflect Phase 1.5 done + Phase 1.6
  revision history done.

Phase 1.5 is complete in preview. **Stopping and waiting for approval.**
