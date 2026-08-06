// Anna Modeling API. Port of backend/server.py (FastAPI) → Next.js App Router.
// All routes preserved 1:1 under /api/*.
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { getDb } from "@/lib/mongodb";
import { stripArticle, wordCount } from "@/lib/blog-ssr";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_ALG = "HS256";
const TOKEN_TTL_HOURS = 24;

// -------------------- helpers --------------------
function jsonError(status, detail) { return NextResponse.json({ detail }, { status }); }
function ok(body, status = 200) { return NextResponse.json(body, { status }); }
async function readJson(req) { try { return await req.json(); } catch { return {}; } }
function issueToken(userId, email) {
  return jwt.sign({ sub: userId, email, type: "access" }, JWT_SECRET, {
    algorithm: JWT_ALG, expiresIn: `${TOKEN_TTL_HOURS}h`,
  });
}
async function getAdmin(req) {
  const auth = req.headers.get("authorization") || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return { error: jsonError(401, "Not authenticated") };
  let payload;
  try { payload = jwt.verify(m[1], JWT_SECRET); }
  catch (e) {
    if (e && e.name === "TokenExpiredError") return { error: jsonError(401, "Token expired") };
    return { error: jsonError(401, "Invalid token") };
  }
  const db = await getDb();
  const user = await db.collection("users").findOne({ id: payload.sub }, { projection: { _id: 0, password_hash: 0 } });
  if (!user || user.role !== "admin") return { error: jsonError(401, "Admin not found") };
  return { admin: user };
}

// -------------------- article helpers --------------------
// Empty-string fields for scheduled_at / unpublish_at must be persisted as
// null. Otherwise Mongo string comparison ("" <= any ISO date) would make
// the scheduler treat "" as "archive immediately" or "publish immediately".
function normDate(v) {
  if (v === undefined || v === null) return null;
  if (typeof v === "string" && v.trim() === "") return null;
  return v;
}

async function checkSlugConflict(db, slug, lang, excludeId) {
  if (!slug) return null;
  const q = { [`${lang}.slug`]: slug };
  if (excludeId) q.id = { $ne: excludeId };
  const found = await db.collection("articles").findOne(q);
  if (found) return jsonError(409, `Slug '${slug}' already in use (${lang.toUpperCase()})`);
  return null;
}

function revisionSummary(article) {
  const de = article.de || {}; const en = article.en || {};
  return {
    status: article.status,
    de_title: de.title || "", de_slug: de.slug || "",
    en_title: en.title || "", en_slug: en.slug || "",
    word_count_de: wordCount(de.content_html), word_count_en: wordCount(en.content_html),
    cover_image: !!article.cover_image,
  };
}

async function snapshotRevision(db, article, admin, kind) {
  if (!article?.id) return "";
  const clone = { ...article }; delete clone._id;
  const rid = uuidv4();
  await db.collection("article_revisions").insertOne({
    id: rid, article_id: article.id, kind,
    created_at: new Date().toISOString(),
    author_id: admin?.id || null, author_email: admin?.email || null,
    author_name: admin?.name || admin?.email || "admin",
    summary: revisionSummary(clone), snapshot: clone,
  });
  const old = await db.collection("article_revisions")
    .find({ article_id: article.id }, { projection: { _id: 1, created_at: 1 } })
    .sort({ created_at: -1 }).skip(50).toArray();
  if (old.length) await db.collection("article_revisions").deleteMany({ _id: { $in: old.map((o) => o._id) } });
  return rid;
}

// -------------------- routing --------------------
export async function GET(req, ctx)    { return dispatch("GET",    req, ctx); }
export async function POST(req, ctx)   { return dispatch("POST",   req, ctx); }
export async function PUT(req, ctx)    { return dispatch("PUT",    req, ctx); }
export async function PATCH(req, ctx)  { return dispatch("PATCH",  req, ctx); }
export async function DELETE(req, ctx) { return dispatch("DELETE", req, ctx); }

async function dispatch(method, req, ctx) {
  try {
    const params = (await ctx.params) || {};
    const p = (params.path || []).slice();
    const url = new URL(req.url);
    const qp = url.searchParams;
    const db = await getDb();
    return await route(method, p, qp, req, db);
  } catch (e) {
    console.error("[api] uncaught", e);
    return jsonError(500, String(e?.message || e));
  }
}

async function route(method, p, qp, req, db) {
  if (p.length === 0) {
    if (method === "GET") return ok({ status: "ok", service: "Anna Models API" });
    return jsonError(405, "Method not allowed");
  }

  if (p.length === 1 && p[0] === "settings" && method === "GET") {
    const doc = await db.collection("settings").findOne({ id: "global" }, { projection: { _id: 0 } });
    const { id: _, ...rest } = doc || {};
    const defaults = { whatsapp: "+49 151 0000 0000", telegram: "annamodels", email: "contact@annamodels.de", hourly_rate_eur: 500, max_monthly_eur: 20000, site_url: "https://anna-modeling.com" };
    return ok({ ...defaults, ...rest });
  }

  if (p.length === 1 && p[0] === "applications" && method === "POST") {
    const payload = await readJson(req);
    if (!payload.name || !payload.email || !payload.phone || !payload.city || !payload.age) return jsonError(422, "Missing required fields");
    const total = (payload.photos || []).reduce((n, s) => n + (s?.length || 0), 0);
    if (total > 8_000_000) return jsonError(413, "Photos exceed allowed size (max ~6MB total).");
    const doc = {
      id: uuidv4(), name: String(payload.name), age: Number(payload.age),
      email: String(payload.email), phone: String(payload.phone), city: String(payload.city),
      height_cm: payload.height_cm ?? null, weight_kg: payload.weight_kg ?? null,
      dress_size: payload.dress_size ?? null, languages: payload.languages ?? null,
      availability: payload.availability ?? null, message: payload.message ?? null,
      photos: Array.isArray(payload.photos) ? payload.photos : [],
      consent: payload.consent !== false,
      status: "new", is_read: false, created_at: new Date().toISOString(),
    };
    await db.collection("applications").insertOne(doc);
    return ok({ ok: true, id: doc.id }, 201);
  }

  if (p.length === 2 && p[0] === "auth" && p[1] === "login" && method === "POST") {
    const body = await readJson(req);
    const email = String(body.email || "").toLowerCase().trim();
    const password = String(body.password || "");
    const user = await db.collection("users").findOne({ email });
    if (!user) return jsonError(401, "Invalid email or password");
    const okPass = await bcrypt.compare(password, user.password_hash || "").catch(() => false);
    if (!okPass) return jsonError(401, "Invalid email or password");
    const token = issueToken(user.id, user.email);
    return ok({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  }
  if (p.length === 2 && p[0] === "auth" && p[1] === "me" && method === "GET") {
    const g = await getAdmin(req); if (g.error) return g.error;
    return ok(g.admin);
  }

  if (p.length === 2 && p[0] === "blog" && p[1] === "list" && method === "GET") {
    const lang = qp.get("lang") || "de";
    const limit = Math.min(parseInt(qp.get("limit") || "100", 10), 500);
    if (!["de", "en"].includes(lang)) return jsonError(400, "lang must be 'de' or 'en'");
    const docs = await db.collection("articles")
      .find({ status: "published", [`${lang}.slug`]: { $ne: "" }, [`${lang}.title`]: { $ne: "" } })
      .sort({ published_at: -1 }).limit(limit).toArray();
    return ok(docs.map((d) => stripArticle(d)));
  }

  if (p.length === 2 && p[0] === "blog" && p[1] === "article" && method === "GET") {
    const slug = qp.get("slug"); const lang = qp.get("lang") || "de";
    if (!["de", "en"].includes(lang)) return jsonError(400, "lang must be 'de' or 'en'");
    const doc = await db.collection("articles").findOne({ [`${lang}.slug`]: slug, status: "published" });
    if (!doc) {
      const r = await db.collection("redirects").findOne({ from_slug: slug, language: lang });
      if (r) return ok({ redirect_to: r.to_slug });
      return jsonError(404, "Article not found");
    }
    return ok(stripArticle(doc, true));
  }

  if (p.length === 2 && p[0] === "blog" && p[1] === "related" && method === "GET") {
    const id = qp.get("id"); const lang = qp.get("lang") || "de";
    const limit = Math.min(parseInt(qp.get("limit") || "3", 10), 20);
    const art = await db.collection("articles").findOne({ id });
    if (!art) return ok([]);
    const lc = art[lang] || {};
    const category = lc.category || ""; const tags = lc.tags || [];
    const q = { id: { $ne: id }, status: "published", [`${lang}.slug`]: { $ne: "" } };
    const orConds = [];
    if (category) orConds.push({ [`${lang}.category`]: category });
    if (tags.length) orConds.push({ [`${lang}.tags`]: { $in: tags } });
    if (orConds.length) q.$or = orConds;
    const docs = await db.collection("articles").find(q).sort({ published_at: -1 }).limit(limit).toArray();
    return ok(docs.map((d) => stripArticle(d)));
  }

  if (p.length === 2 && p[0] === "blog" && p[1] === "redirect" && method === "GET") {
    const slug = qp.get("slug"); const lang = qp.get("lang") || "de";
    const r = await db.collection("redirects").findOne({ from_slug: slug, language: lang }, { projection: { _id: 0 } });
    if (!r) return ok({ redirect: null });
    const art = await db.collection("articles").findOne({ id: r.article_id, status: "published" });
    if (!art) return ok({ redirect: null });
    if ((art[lang] || {}).slug !== r.to_slug) return ok({ redirect: null });
    return ok({ redirect: r.to_slug });
  }

  if (p.length === 2 && p[0] === "blog" && p[1] === "preview" && method === "GET") {
    const id = qp.get("id"); const token = qp.get("token"); const lang = qp.get("lang") || "de";
    let payload;
    try { payload = jwt.verify(token, JWT_SECRET); }
    catch { return jsonError(401, "Invalid or expired preview token"); }
    if (payload.purpose !== "preview") return jsonError(401, "Invalid token");
    const aid = payload.aid;
    const doc = await db.collection("articles").findOne({ id: aid });
    if (!doc) return jsonError(404, "Article not found");
    if (id !== aid && id !== (doc[lang] || {}).slug) return jsonError(401, "Token is not valid for this URL");
    if (doc.preview_epoch) {
      try {
        const epochDt = new Date(doc.preview_epoch);
        const issued = payload.iat ? new Date(payload.iat * 1000) : null;
        if (issued && issued < epochDt) return jsonError(401, "Token revoked");
      } catch {}
    }
    return ok(stripArticle(doc, true));
  }

  if (p.length === 2 && p[0] === "admin" && p[1] === "settings" && method === "PUT") {
    const g = await getAdmin(req); if (g.error) return g.error;
    const body = await readJson(req);
    const doc = {
      id: "global",
      whatsapp: body.whatsapp || "", telegram: body.telegram || "", email: body.email || "",
      hourly_rate_eur: Number(body.hourly_rate_eur || 500), max_monthly_eur: Number(body.max_monthly_eur || 20000),
      site_url: body.site_url || "",
    };
    await db.collection("settings").updateOne({ id: "global" }, { $set: doc }, { upsert: true });
    const { id: _, ...rest } = doc; return ok(rest);
  }

  if (p.length === 2 && p[0] === "admin" && p[1] === "stats" && method === "GET") {
    const g = await getAdmin(req); if (g.error) return g.error;
    const c = db.collection("applications");
    const [total, unread, newC, shortlisted, hired, rejected] = await Promise.all([
      c.countDocuments({}), c.countDocuments({ is_read: false }),
      c.countDocuments({ status: "new" }), c.countDocuments({ status: "shortlisted" }),
      c.countDocuments({ status: "hired" }), c.countDocuments({ status: "rejected" }),
    ]);
    return ok({ total, unread, new: newC, shortlisted, hired, rejected });
  }

  if (p[0] === "admin" && p[1] === "applications") {
    const g = await getAdmin(req); if (g.error) return g.error;
    if (p.length === 2 && method === "GET") {
      const status = qp.get("status"); const limit = Math.min(parseInt(qp.get("limit") || "200", 10), 1000);
      const q = {}; if (status && status !== "all") q.status = status;
      const docs = await db.collection("applications").find(q, { projection: { _id: 0 } }).sort({ created_at: -1 }).limit(limit).toArray();
      for (const d of docs) { d.photo_count = (d.photos || []).length; d.photos = []; }
      return ok(docs);
    }
    if (p.length === 3 && method === "GET") {
      const id = p[2];
      const doc = await db.collection("applications").findOne({ id }, { projection: { _id: 0 } });
      if (!doc) return jsonError(404, "Application not found");
      if (!doc.is_read) { await db.collection("applications").updateOne({ id }, { $set: { is_read: true } }); doc.is_read = true; }
      return ok(doc);
    }
    if (p.length === 4 && p[3] === "status" && method === "PATCH") {
      const id = p[2]; const body = await readJson(req);
      if (!["new", "shortlisted", "rejected", "hired"].includes(body.status)) return jsonError(400, "Invalid status");
      const r = await db.collection("applications").updateOne({ id }, { $set: { status: body.status } });
      if (r.matchedCount === 0) return jsonError(404, "Application not found");
      return ok({ ok: true });
    }
    if (p.length === 3 && method === "DELETE") {
      const id = p[2]; const r = await db.collection("applications").deleteOne({ id });
      if (r.deletedCount === 0) return jsonError(404, "Application not found");
      return ok({ ok: true });
    }
  }

  if (p[0] === "admin" && p[1] === "blog") {
    const g = await getAdmin(req); if (g.error) return g.error;
    const admin = g.admin;

    if (p[2] === "articles") {
      if (p.length === 3) {
        if (method === "GET") {
          const status = qp.get("status"); const q_ = qp.get("q");
          const query = {};
          if (status && status !== "all") query.status = status;
          if (q_) query.$or = [
            { "de.title": { $regex: q_, $options: "i" } }, { "en.title": { $regex: q_, $options: "i" } },
            { "de.slug": { $regex: q_, $options: "i" } }, { "en.slug": { $regex: q_, $options: "i" } },
          ];
          const docs = await db.collection("articles").find(query).sort({ updated_at: -1 }).limit(1000).toArray();
          const result = [];
          for (const d of docs) {
            const s = stripArticle(d);
            const de = d.de || {}; const en = d.en || {};
            s.word_count_de = wordCount(de.content_html); s.word_count_en = wordCount(en.content_html);
            s.completeness = { de: !!(de.title && de.slug && de.content_html), en: !!(en.title && en.slug && en.content_html) };
            result.push(s);
          }
          return ok(result);
        }
        if (method === "POST") {
          const payload = await readJson(req);
          const de = payload.de || {}; const en = payload.en || {};
          if (de.slug) { const err = await checkSlugConflict(db, de.slug, "de"); if (err) return err; }
          if (en.slug) { const err = await checkSlugConflict(db, en.slug, "en"); if (err) return err; }
          if (payload.status === "scheduled" && !payload.scheduled_at) return jsonError(400, "scheduled_at is required when status is 'scheduled'.");
          const now = new Date().toISOString();
          const emptyLc = { title: "", slug: "", h1: "", excerpt: "", content_html: "", meta_title: "", meta_description: "", og_title: "", og_description: "", cover_alt: "", category: "", tags: [] };
          const doc = {
            id: uuidv4(),
            de: { ...emptyLc, ...de }, en: { ...emptyLc, ...en },
            cover_image: payload.cover_image ?? null, og_image: payload.og_image ?? null,
            author: payload.author || "Anna Modeling", status: payload.status || "draft",
            index_flag: payload.index_flag !== false, follow_flag: payload.follow_flag !== false,
            published_at: normDate(payload.published_at),
            scheduled_at: normDate(payload.scheduled_at), unpublish_at: normDate(payload.unpublish_at),
            featured: !!payload.featured, faqs: Array.isArray(payload.faqs) ? payload.faqs : [],
            canonical_de: payload.canonical_de ?? null, canonical_en: payload.canonical_en ?? null,
            created_at: now, updated_at: now,
          };
          if (doc.status === "published" && !doc.published_at) doc.published_at = now;
          await db.collection("articles").insertOne(doc);
          await snapshotRevision(db, doc, admin, "create");
          return ok({ ok: true, id: doc.id }, 201);
        }
      }
      if (p.length === 4) {
        const id = p[3];
        if (method === "GET") {
          const doc = await db.collection("articles").findOne({ id });
          if (!doc) return jsonError(404, "Article not found");
          return ok(stripArticle(doc, true));
        }
        if (method === "PUT") {
          const existing = await db.collection("articles").findOne({ id });
          if (!existing) return jsonError(404, "Article not found");
          const payload = await readJson(req);
          const de = payload.de || {}; const en = payload.en || {};
          const oldDe = (existing.de || {}).slug || ""; const oldEn = (existing.en || {}).slug || "";
          const newDe = de.slug || ""; const newEn = en.slug || "";
          if (newDe && newDe !== oldDe) { const err = await checkSlugConflict(db, newDe, "de", id); if (err) return err; }
          if (newEn && newEn !== oldEn) { const err = await checkSlugConflict(db, newEn, "en", id); if (err) return err; }
          if (payload.status === "scheduled" && !payload.scheduled_at) return jsonError(400, "scheduled_at is required when status is 'scheduled'.");
          const now = new Date().toISOString();
          const updates = {
            de: { ...(existing.de || {}), ...de }, en: { ...(existing.en || {}), ...en },
            cover_image: payload.cover_image ?? existing.cover_image ?? null,
            og_image: payload.og_image ?? existing.og_image ?? null,
            author: payload.author || existing.author || "Anna Modeling",
            status: payload.status || existing.status || "draft",
            index_flag: payload.index_flag !== undefined ? !!payload.index_flag : (existing.index_flag !== false),
            follow_flag: payload.follow_flag !== undefined ? !!payload.follow_flag : (existing.follow_flag !== false),
            published_at: ("published_at" in payload) ? normDate(payload.published_at) : (existing.published_at ?? null),
            scheduled_at: ("scheduled_at" in payload) ? normDate(payload.scheduled_at) : (existing.scheduled_at ?? null),
            unpublish_at: ("unpublish_at" in payload) ? normDate(payload.unpublish_at) : (existing.unpublish_at ?? null),
            featured: !!(payload.featured !== undefined ? payload.featured : existing.featured),
            faqs: Array.isArray(payload.faqs) ? payload.faqs : (existing.faqs || []),
            canonical_de: payload.canonical_de ?? existing.canonical_de ?? null,
            canonical_en: payload.canonical_en ?? existing.canonical_en ?? null,
            updated_at: now,
          };
          if (updates.status === "published" && !existing.published_at && !updates.published_at) updates.published_at = now;
          await db.collection("articles").updateOne({ id }, { $set: updates });
          if (existing.status === "published") {
            for (const [oldSlug, newSlug, lang] of [[oldDe, newDe, "de"], [oldEn, newEn, "en"]]) {
              if (oldSlug && newSlug && oldSlug !== newSlug) {
                await db.collection("redirects").deleteMany({ from_slug: newSlug, language: lang });
                await db.collection("redirects").updateOne(
                  { from_slug: oldSlug, language: lang },
                  { $set: { from_slug: oldSlug, to_slug: newSlug, language: lang, article_id: id, created_at: now } },
                  { upsert: true }
                );
                await db.collection("redirects").updateMany({ to_slug: oldSlug, language: lang }, { $set: { to_slug: newSlug } });
              }
            }
          }
          await snapshotRevision(db, existing, admin, "update");
          return ok({ ok: true });
        }
        if (method === "DELETE") {
          const r = await db.collection("articles").deleteOne({ id });
          if (r.deletedCount === 0) return jsonError(404, "Article not found");
          await db.collection("article_revisions").deleteMany({ article_id: id });
          return ok({ ok: true });
        }
      }
      if (p.length === 5 && p[4] === "duplicate" && method === "POST") {
        const id = p[3];
        const orig = await db.collection("articles").findOne({ id });
        if (!orig) return jsonError(404, "Article not found");
        delete orig._id;
        const now = new Date().toISOString();
        const copy = { ...orig, id: uuidv4(), status: "draft", published_at: null, created_at: now, updated_at: now };
        for (const l of ["de", "en"]) {
          const lc = copy[l] || {};
          if (lc.slug) lc.slug = `${lc.slug}-copy`;
          if (lc.title) lc.title = `${lc.title} (Copy)`;
          copy[l] = lc;
        }
        await db.collection("articles").insertOne(copy);
        return ok({ ok: true, id: copy.id }, 201);
      }
      if (p.length === 5 && p[4] === "revisions" && method === "GET") {
        const id = p[3];
        const art = await db.collection("articles").findOne({ id });
        if (!art) return jsonError(404, "Article not found");
        const docs = await db.collection("article_revisions")
          .find({ article_id: id }, { projection: { _id: 0, snapshot: 0 } })
          .sort({ created_at: -1 }).limit(200).toArray();
        return ok(docs);
      }
      if (p.length === 6 && p[4] === "revisions" && method === "GET") {
        const id = p[3]; const revId = p[5];
        const doc = await db.collection("article_revisions").findOne({ article_id: id, id: revId }, { projection: { _id: 0 } });
        if (!doc) return jsonError(404, "Revision not found");
        return ok(doc);
      }
      if (p.length === 7 && p[4] === "revisions" && p[6] === "restore" && method === "POST") {
        const id = p[3]; const revId = p[5];
        const current = await db.collection("articles").findOne({ id });
        if (!current) return jsonError(404, "Article not found");
        const rev = await db.collection("article_revisions").findOne({ article_id: id, id: revId });
        if (!rev) return jsonError(404, "Revision not found");
        const snap = rev.snapshot || {};
        const deSlug = (snap.de || {}).slug || ""; const enSlug = (snap.en || {}).slug || "";
        const curDe = (current.de || {}).slug || ""; const curEn = (current.en || {}).slug || "";
        if (deSlug && deSlug !== curDe) { const err = await checkSlugConflict(db, deSlug, "de", id); if (err) return err; }
        if (enSlug && enSlug !== curEn) { const err = await checkSlugConflict(db, enSlug, "en", id); if (err) return err; }
        await snapshotRevision(db, current, admin, "pre-restore");
        const now = new Date().toISOString();
        const restored = { ...snap }; delete restored._id;
        restored.id = id;
        restored.created_at = current.created_at || snap.created_at || now;
        restored.updated_at = now;
        if (!restored.published_at) restored.published_at = current.published_at || null;
        if (current.status === "published") {
          for (const [oldS, newS, lang] of [[curDe, deSlug, "de"], [curEn, enSlug, "en"]]) {
            if (oldS && newS && oldS !== newS) {
              await db.collection("redirects").deleteMany({ from_slug: newS, language: lang });
              await db.collection("redirects").updateOne(
                { from_slug: oldS, language: lang },
                { $set: { from_slug: oldS, to_slug: newS, language: lang, article_id: id, created_at: now } },
                { upsert: true }
              );
              await db.collection("redirects").updateMany({ to_slug: oldS, language: lang }, { $set: { to_slug: newS } });
            }
          }
        }
        await db.collection("articles").replaceOne({ id }, restored);
        return ok({ ok: true, restored_from: revId, at: now });
      }
    }

    if (p[2] === "scheduler" && p[3] === "tick" && method === "POST") {
      const nowIso = new Date().toISOString();
      const published = [], archived = [];
      const scheduled = await db.collection("articles").find({ status: "scheduled", scheduled_at: { $nin: [null, ""], $lte: nowIso } }).toArray();
      for (const doc of scheduled) {
        await db.collection("articles").updateOne({ id: doc.id }, { $set: { status: "published", published_at: doc.published_at || nowIso, updated_at: nowIso } });
        await snapshotRevision(db, { ...doc, status: "published" }, { id: "system", email: "scheduler@system", name: "Scheduler" }, "schedule-publish");
        published.push(doc.id);
      }
      const toArchive = await db.collection("articles").find({ status: "published", unpublish_at: { $nin: [null, ""], $lte: nowIso } }).toArray();
      for (const doc of toArchive) {
        await db.collection("articles").updateOne({ id: doc.id }, { $set: { status: "archived", updated_at: nowIso } });
        await snapshotRevision(db, { ...doc, status: "archived" }, { id: "system", email: "scheduler@system", name: "Scheduler" }, "schedule-unpublish");
        archived.push(doc.id);
      }
      return ok({ published, archived, at: nowIso });
    }
    if (p[2] === "scheduler" && p[3] === "upcoming" && method === "GET") {
      const nowIso = new Date().toISOString();
      const scheduled = await db.collection("articles").find(
        { status: "scheduled", scheduled_at: { $ne: null } },
        { projection: { _id: 0, id: 1, status: 1, scheduled_at: 1, "de.title": 1, "en.title": 1 } }
      ).sort({ scheduled_at: 1 }).limit(50).toArray();
      const unpublish = await db.collection("articles").find(
        { status: "published", unpublish_at: { $ne: null } },
        { projection: { _id: 0, id: 1, status: 1, unpublish_at: 1, "de.title": 1, "en.title": 1 } }
      ).sort({ unpublish_at: 1 }).limit(50).toArray();
      return ok({ now: nowIso, scheduled_to_publish: scheduled, scheduled_to_unpublish: unpublish });
    }

    if (p[2] === "preview-token" && p.length >= 4 && method === "POST") {
      const id = p[3];
      const art = await db.collection("articles").findOne({ id });
      if (!art) return jsonError(404, "Article not found");
      if (p[4] === "revoke") {
        await db.collection("articles").updateOne({ id }, { $set: { preview_epoch: new Date().toISOString() } });
        return ok({ ok: true });
      }
      const payload = { purpose: "preview", aid: id, jti: uuidv4(), sub: admin.id };
      const token = jwt.sign(payload, JWT_SECRET, { algorithm: JWT_ALG, expiresIn: "2h" });
      return ok({ token });
    }

    if (p[2] === "redirects") {
      if (p.length === 3 && method === "GET") {
        const docs = await db.collection("redirects").find({}, { projection: { _id: 0 } }).sort({ created_at: -1 }).limit(1000).toArray();
        return ok(docs);
      }
      if (p.length === 5 && method === "DELETE") {
        const from = p[3]; const lang = p[4];
        await db.collection("redirects").deleteOne({ from_slug: from, language: lang });
        return ok({ ok: true });
      }
    }

    if (p[2] === "internal-links" && method === "GET") {
      const lang = qp.get("lang") || "de";
      const prefix = lang === "de" ? "/blog/" : "/en/blog/";
      const docs = await db.collection("articles").find({ status: "published", [`${lang}.slug`]: { $ne: "" } }, { projection: { _id: 0 } }).sort({ published_at: -1 }).limit(500).toArray();
      const items = [];
      for (const d of docs) {
        const lc = d[lang] || {}; if (!lc.slug) continue;
        items.push({ type: "article", title: lc.title || "", url: `${prefix}${lc.slug}`, excerpt: lc.excerpt || "" });
      }
      const landmarks = [
        { type: "landmark", title: "Apply / Application form", url: "/#apply" },
        { type: "landmark", title: "Earnings & Compensation", url: "/#earnings" },
        { type: "landmark", title: "Discretion & Privacy", url: "/#discretion" },
        { type: "landmark", title: "FAQ", url: "/#faq" },
      ];
      return ok({ articles: items, landmarks });
    }

    if (p[2] === "snippets") {
      if (p.length === 3 && method === "GET") {
        const docs = await db.collection("article_snippets").find({}, { projection: { _id: 0 } }).sort({ updated_at: -1 }).limit(500).toArray();
        return ok(docs);
      }
      if (p.length === 3 && method === "POST") {
        const body = await readJson(req);
        if (!body.title || !body.html) return jsonError(422, "title and html are required");
        const now = new Date().toISOString();
        const doc = { id: uuidv4(), title: String(body.title).trim(), html: String(body.html), created_at: now, updated_at: now, author_id: admin.id };
        await db.collection("article_snippets").insertOne(doc);
        delete doc._id;
        return ok(doc, 201);
      }
      if (p.length === 4 && method === "DELETE") {
        const id = p[3];
        const r = await db.collection("article_snippets").deleteOne({ id });
        if (r.deletedCount === 0) return jsonError(404, "Snippet not found");
        return ok({ ok: true });
      }
    }
  }

  // -------- QA seed helper (preview only; guarded by ALLOW_QA_SEED=true) --------
  if (p.length === 2 && p[0] === "_test" && p[1] === "seed" && method === "POST") {
    if (process.env.ALLOW_QA_SEED !== "true") {
      return jsonError(404, `No route for ${method} /api/${p.join("/")}`);
    }
    const now = new Date().toISOString();
    await db.collection("articles").deleteMany({ author: "QA Seed" });

    const cover = "https://images.pexels.com/photos/1587009/pexels-photo-1587009.jpeg?auto=compress&cs=tinysrgb&w=1600";
    const published = {
      id: "qa-published-1",
      de: {
        title: "Der Weg in die Anna Modeling Welt",
        slug: "der-weg-in-die-anna-modeling-welt",
        h1: "Der Weg in die Anna Modeling Welt",
        excerpt: "Ein Einblick in unsere sorgfältige Aufnahme neuer Kandidatinnen — Diskretion, Würde und Klarheit von Anfang an.",
        content_html: "<p>Willkommen in einem <strong>diskreten Universum</strong>, das nur wenigen offensteht.</p><h2>Unser Aufnahmeprozess</h2><p>Wir beginnen mit einem vertraulichen Videogespräch.</p><table><thead><tr><th>Schritt</th><th>Dauer</th></tr></thead><tbody><tr><td>Videocall</td><td>30 Min</td></tr><tr><td>Fotoshooting</td><td>1 Tag</td></tr></tbody></table><div class=\"callout callout-info\"><p>Alle Daten bleiben verschlüsselt.</p></div>",
        meta_title: "Der Weg in die Anna Modeling Welt · Anna Modeling",
        meta_description: "Wie wir neue Kandidatinnen aufnehmen — vertraulich, respektvoll und professionell.",
        og_title: "Der Weg in die Anna Modeling Welt",
        og_description: "Vertraulich, respektvoll, professionell.",
        cover_alt: "Editorial portrait in warmes Licht",
        category: "Karriere",
        tags: ["Aufnahme", "Karriere", "Diskretion"],
      },
      en: {
        title: "Your Path Into the Anna Modeling World",
        slug: "your-path-into-the-anna-modeling-world",
        h1: "Your Path Into the Anna Modeling World",
        excerpt: "An inside look at how we welcome new candidates — with discretion, dignity and clarity from day one.",
        content_html: "<p>Welcome to a <strong>discreet universe</strong> reserved for a select few.</p><h2>Our Onboarding Process</h2><p>We begin with a confidential video call.</p><table><thead><tr><th>Step</th><th>Duration</th></tr></thead><tbody><tr><td>Video call</td><td>30 min</td></tr><tr><td>Photoshoot</td><td>1 day</td></tr></tbody></table><div class=\"callout callout-info\"><p>All data remains encrypted end-to-end.</p></div>",
        meta_title: "Your Path Into the Anna Modeling World · Anna Modeling",
        meta_description: "How we welcome new candidates — confidentially, respectfully and professionally.",
        og_title: "Your Path Into the Anna Modeling World",
        og_description: "Confidential, respectful, professional.",
        cover_alt: "Editorial portrait in warm light",
        category: "Career",
        tags: ["Onboarding", "Career", "Discretion"],
      },
      cover_image: cover, og_image: cover,
      author: "QA Seed", status: "published",
      index_flag: true, follow_flag: true,
      published_at: now, scheduled_at: null, unpublish_at: null, featured: true,
      faqs: [
        { q_de: "Wie lange dauert die Aufnahme?", a_de: "In der Regel 3–5 Werktage.", q_en: "How long does onboarding take?", a_en: "Typically 3–5 business days." },
        { q_de: "Kann ich anonym bleiben?", a_de: "Ja, absolute Diskretion ist unser Grundprinzip.", q_en: "Can I stay anonymous?", a_en: "Yes, absolute discretion is our core principle." },
      ],
      canonical_de: null, canonical_en: null, created_at: now, updated_at: now,
    };
    const draft = {
      id: "qa-draft-1",
      de: { title: "Entwurf DE", slug: "qa-draft-slug", h1: "Entwurf", excerpt: "Entwurf", content_html: "<p>Entwurf.</p>", meta_title: "", meta_description: "", og_title: "", og_description: "", cover_alt: "", category: "", tags: [] },
      en: { title: "Draft EN", slug: "qa-draft-slug-en", h1: "Draft", excerpt: "Draft", content_html: "<p>Draft.</p>", meta_title: "", meta_description: "", og_title: "", og_description: "", cover_alt: "", category: "", tags: [] },
      cover_image: null, og_image: null,
      author: "QA Seed", status: "draft",
      index_flag: false, follow_flag: false,
      published_at: null, scheduled_at: null, unpublish_at: null, featured: false,
      faqs: [], canonical_de: null, canonical_en: null, created_at: now, updated_at: now,
    };
    await db.collection("articles").insertMany([published, draft]);

    await db.collection("redirects").deleteMany({ from_slug: "alter-pfad", language: "de" });
    await db.collection("redirects").insertOne({
      from_slug: "alter-pfad", to_slug: "der-weg-in-die-anna-modeling-welt",
      language: "de", article_id: "qa-published-1", created_at: now,
    });
    await db.collection("redirects").deleteMany({ from_slug: "old-path", language: "en" });
    await db.collection("redirects").insertOne({
      from_slug: "old-path", to_slug: "your-path-into-the-anna-modeling-world",
      language: "en", article_id: "qa-published-1", created_at: now,
    });
    return ok({ ok: true, seeded: ["qa-published-1", "qa-draft-1"], redirects: ["alter-pfad→de", "old-path→en"] });
  }

  return jsonError(404, `No route for ${method} /api/${p.join("/")}`);
}
