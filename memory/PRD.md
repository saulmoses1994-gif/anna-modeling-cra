# Anna Modeling — Recruitment Landing Page + Bilingual Blog

## Original problem statement
Recruitment landing page for "Anna Modeling" in Germany with luxury feel,
application form, floating WhatsApp/Telegram/Email contact, and multi-language
support (DE/EN/RU/ES/PT/PL). Later expanded with a **bilingual (DE/EN)
technical-SEO-grade blog CMS**: paired DE/EN slugs, hreflang, canonicals,
JSON-LD (BlogPosting + BreadcrumbList + FAQPage), real HTTP 301 redirects
for slug changes, and a **server-rendered `/blog` and `/en/blog`** so search
engines receive fully populated HTML without executing JavaScript.

## Architecture
- **Frontend**: React 19 + Craco + Tailwind + Shadcn/UI. Cream + wine-red
  luxury theme. Cormorant Garamond serif + Manrope sans.
- **Backend**: FastAPI + Motor (MongoDB), JWT (bcrypt) admin auth seeded
  from `.env`.
- **Blog routing (preview)**: CRA dev server `setupProxy.js` proxies
  `/blog`, `/blog/*`, `/en/blog`, `/en/blog/*`, `/sitemap.xml` and
  `/robots.txt` directly to FastAPI. `selfHandleResponse: true` on the
  proxy prevents webpack-dev-server's `historyApiFallback` from
  intercepting FastAPI 301/404 responses.
- **Blog rendering**: FastAPI returns full server-rendered HTML with title,
  meta description, robots directive, canonical, hreflang (de/en/x-default),
  Open Graph, Twitter, JSON-LD (BlogPosting + BreadcrumbList + FAQPage),
  and the entire article body — before any JavaScript runs.
- **301 redirects**: When an article slug changes, FastAPI upserts a row
  in `db.redirects`. Requests to the old slug return **HTTP 301 with an
  absolute Location header** — no JSON, no JS redirect, no chain.
- **Storage**: MongoDB — `users`, `applications`, `settings`, `articles`,
  `redirects`.

## Personas
- **Candidate (public)**: 18+ woman, DACH market, submits application.
- **Admin**: Reviews applications, edits site settings, authors articles.
- **SEO crawler**: Googlebot etc. receives fully-rendered HTML on all
  `/blog*` URLs.

## Implemented Features (up to 2026-08)
- Multi-language landing page (DE/EN/RU/ES/PT/PL) with hero, benefits,
  earnings, discretion, testimonials, FAQ, application form, floating
  contacts, mobile sticky CTA.
- Admin dashboard: applications table + status + photo gallery, settings
  editor, sitemap regeneration.
- Bilingual blog CMS: paired DE/EN articles, draft/published/archived
  status, cover image, OG image, per-language meta, FAQs, canonical
  overrides, index/follow flags, admin-only preview tokens.
- **Phase 1.5 (2026-08-02)**: Real SSR for `/blog`, `/en/blog`,
  `/blog/{slug}`, `/en/blog/{slug}` including all SEO tags, three JSON-LD
  schemas, and JS-disabled full-content rendering. Real HTTP 301 for
  changed slugs. Genuine 404 for unknown/draft/archived. 401 for invalid
  preview tokens. QA proof: `/app/test_reports/phase15_qa/REPORT.md`.
- **Revision history + one-click restore (2026-08-02)**: Every article
  save writes a full snapshot to `article_revisions`. Admin editor now has
  a "History" button that opens a slide-over listing every revision
  (kind: create/update/pre-restore, timestamp, author, DE/EN titles + word
  counts, status). "Restore" first snapshots the current state as
  `pre-restore`, then replaces the article with the historical snapshot —
  making every restore itself reversible. Slug changes during restore
  create real HTTP 301 redirects and clean up chains. History is bounded
  to the last 50 revisions per article.

## Credentials
See `/app/memory/test_credentials.md`. Admin password lives only in
`/app/backend/.env` (`ADMIN_PASSWORD`).

## Backlog / Roadmap

### Awaiting user approval
- **Phase 1.5 production go-live**: Requires Emergent Support to confirm
  the Cloudflare Worker / R2 exception for `/blog*` on production
  (or the `cache.html.routes` KV entry). Preview QA is signed off in
  `/app/test_reports/phase15_qa/REPORT.md`.

### Phase 2 candidates
- P1 — Resend email notification to owner on new application (Emergent-
  managed Resend integration, no user key needed).
- P1 — Scheduled publish/unpublish via APScheduler.
- P1 — Multi-user roles (admin / editor / author).
- P1 — Block editor upgrade: tables, callouts, reusable blocks.
- P2 — Image compression pipeline (WebP/AVIF) + real object storage.
- P2 — Category / tag / author dedicated CRUD pages.
- P2 — Related-articles algorithm improvements + trending posts.
- P2 — Revision diff view (side-by-side visual diff between two revisions).

## Next actions (post-user-review)
1. Ask Support: does production route `/blog*` past the R2 SPA
   fallback with `cache.html.routes`? Await KV entry.
2. Retest the same QA suite against production.
3. Kick off Phase 2 — start with Resend email notifications.
