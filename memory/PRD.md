# Anna Models — Recruitment Landing Page

## Original Problem Statement
Build a landing page to recruit models for "Anna Models" escort agency in Germany. Red luxurious aesthetic. Application form fields: name, age, email, phone, city, photos, measurements (height, weight, dress size), languages, availability. Earnings shown: €500/hour and up to €20,000/month. Admin control panel with notifications. Floating click-to-message buttons for Telegram, WhatsApp, Email.

## Architecture
- **Frontend**: React 19 + Craco + Tailwind + Shadcn/UI. Dark luxury theme (Obsidian + Wine Red + Cormorant Garamond serif + Manrope sans).
- **Backend**: FastAPI + Motor (MongoDB), JWT auth (Bearer), bcrypt-hashed admin seeded from env on startup.
- **Storage**: MongoDB collections — `users`, `applications`, `settings`.
- **Photos**: Stored as base64 data URLs inside each application doc (max 1.5MB/photo, ~6MB total payload).

## Personas
- **Candidate (public)**: Woman 18+, German market, submits application via form.
- **Admin**: Agency owner reviews applications, updates status (new/shortlisted/hired/rejected), edits public contact settings.

## Implemented Features (2025-12)
- Landing page: Navbar, Hero, Benefits (6-cell), Earnings tiers, Discretion/Privacy, Testimonials, FAQ accordion, Application form, Footer.
- Floating WhatsApp / Telegram / Email contact buttons pulling live values from `/api/settings`.
- Application form with multi-photo upload, validation, base64 encoding, success state.
- Admin auth (JWT in localStorage, single seeded admin from env).
- Admin dashboard: stats cards, status-tabbed table, unread badge, sheet with photo gallery, status change, delete, polling auto-refresh every 20s.
- Admin settings dialog to update WhatsApp / Telegram / Email shown publicly.

## Credentials
See `/app/memory/test_credentials.md`. Defaults: `admin@annamodels.de` / `Anna2025!`.

## Backlog (P1/P2)
- P1: Email notifications on new application (Resend/SendGrid integration).
- P1: Telegram bot notification to owner on new application.
- P1: German + English locale toggle (currently English-only copy).
- P2: Per-photo size validation server-side.
- P2: Brute-force login lockout + audit log.
- P2: CSV export of applications.
- P2: Public landing photo gallery / "About the agency" page.
- P2: Custom domain & deployment.

## Next Actions
- Update WhatsApp / Telegram / Email defaults in admin Settings dialog.
- Add Resend/SendGrid for email notifications.
- Optionally add a German translation.
