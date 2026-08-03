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
- **Phase 2 — Scheduled publish/unpublish (2026-08-02)**: Article model
  gained `unpublish_at`. Async watcher runs every 60s and:
  - promotes `status=scheduled` → `published` when `scheduled_at ≤ now`,
  - archives `status=published` → `archived` when `unpublish_at ≤ now`.
  Every transition is captured as a revision (`schedule-publish` /
  `schedule-unpublish`). Admin can manually tick via
  `POST /api/admin/blog/scheduler/tick` and preview upcoming via
  `GET /api/admin/blog/scheduler/upcoming`. UI: **Schedule** button in
  toolbar + **Auto-publish at** / **Auto-unpublish at** datetime pickers.
- **Phase 2 — Revision diff view (2026-08-02)**: Two-checkbox selection
  inside the History drawer opens a "What changed" modal with
  field-by-field diffs (title, slug, excerpt, meta, content) rendered
  with the `diff` library — added text in emerald, removed text in rose
  strike-through. Chronological (older → newer) automatic.
- **Phase 2 — Block editor upgrade (2026-08-02)**: TipTap editor gained:
  - **Tables** (`@tiptap/extension-table` + row/header/cell, resizable, 3×3 insert)
  - **Callouts** — custom `Callout` node with tones `info` / `warn` / `success`,
    rendered on both the editor and SSR pages with cohesive brand colours
  - **Reusable blocks** — save any snippet of HTML (title + body) to a
    library and insert it into any article with one click. `Save selection
    as block` captures the current selection as clipboard-safe HTML.
- **Phase 2 — Preview-token revocation for SSR (2026-08-02)**: The SSR
  path now enforces the `preview_epoch` revocation check (previously only
  the JSON `/api/blog/preview` endpoint did). Verified: revoked tokens
  return 401 on `/blog/{slug}?preview=…`; newly issued tokens keep working.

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
  managed Resend integration, no user key needed). **Held pending
  production deploy.**
- P1 — Multi-user roles (admin / editor / author). **Held pending
  production deploy.**
- P2 — Image compression pipeline (WebP/AVIF) + real object storage.
  **Held pending production deploy.**
- P2 — Category / tag / author dedicated CRUD pages.
- P2 — Related-articles algorithm improvements + trending posts.
- P2 — Snippets: edit (PUT) endpoint + reorder in library UI.
- P2 — server.py refactor: split into `routes/`, `services/`, `ssr/` modules (~1370 lines now).

## Next actions (post-user-review)
1. Ask Support: does production route `/blog*` past the R2 SPA
   fallback with `cache.html.routes`? Await KV entry.
2. Retest the same QA suite against production.
3. Kick off Phase 2 — start with Resend email notifications.
