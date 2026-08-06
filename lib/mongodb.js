import { MongoClient } from "mongodb";

let clientPromise;
let initialized = false;
let initPromise;

function getClient() {
  if (!clientPromise) {
    const uri = process.env.MONGO_URL;
    if (!uri) throw new Error("MONGO_URL not set");
    const client = new MongoClient(uri, { maxPoolSize: 20 });
    clientPromise = client.connect();
  }
  return clientPromise;
}

export async function getDb() {
  const client = await getClient();
  const dbName = process.env.DB_NAME || "anna_modeling";
  const db = client.db(dbName);
  if (!initialized) {
    if (!initPromise) initPromise = initDb(db);
    await initPromise;
    initialized = true;
  }
  return db;
}

async function initDb(db) {
  const bcrypt = (await import("bcryptjs")).default;
  const { v4: uuidv4 } = await import("uuid");

  // Indexes
  try { await db.collection("users").createIndex({ email: 1 }, { unique: true }); } catch {}
  try { await db.collection("applications").createIndex({ created_at: 1 }); } catch {}
  try { await db.collection("applications").createIndex({ status: 1 }); } catch {}
  try {
    await db.collection("articles").createIndex({ id: 1 }, { unique: true, sparse: true });
    await db.collection("articles").createIndex(
      { "de.slug": 1 },
      { unique: true, partialFilterExpression: { "de.slug": { $type: "string", $gt: "" } } }
    );
    await db.collection("articles").createIndex(
      { "en.slug": 1 },
      { unique: true, partialFilterExpression: { "en.slug": { $type: "string", $gt: "" } } }
    );
    await db.collection("articles").createIndex({ status: 1, published_at: -1 });
  } catch {}
  try { await db.collection("redirects").createIndex({ from_slug: 1, language: 1 }, { unique: true }); } catch {}
  try {
    await db.collection("article_revisions").createIndex({ article_id: 1, created_at: -1 });
    await db.collection("article_revisions").createIndex({ id: 1 }, { unique: true, sparse: true });
  } catch {}

  // Seed admin
  const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "").toLowerCase();
  const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    const existing = await db.collection("users").findOne({ email: ADMIN_EMAIL });
    if (!existing) {
      const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
      await db.collection("users").insertOne({
        id: uuidv4(),
        email: ADMIN_EMAIL,
        password_hash: hash,
        name: "Administrator",
        role: "admin",
        created_at: new Date().toISOString(),
      });
      console.log("[init-db] Seeded admin user:", ADMIN_EMAIL);
    } else {
      const ok = await bcrypt.compare(ADMIN_PASSWORD, existing.password_hash || "").catch(() => false);
      if (!ok) {
        const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
        await db.collection("users").updateOne({ email: ADMIN_EMAIL }, { $set: { password_hash: hash } });
        console.log("[init-db] Refreshed admin password for:", ADMIN_EMAIL);
      }
    }
  }

  // Seed settings
  const existingSettings = await db.collection("settings").findOne({ id: "global" });
  if (!existingSettings) {
    await db.collection("settings").insertOne({
      id: "global",
      whatsapp: "+49 151 0000 0000",
      telegram: "annamodels",
      email: "contact@annamodels.de",
      hourly_rate_eur: 500,
      max_monthly_eur: 20000,
      site_url: "https://anna-modeling.com",
    });
  }

  // ---- One-time heal migration (idempotent) ----
  // 1) Coerce empty-string scheduled_at / unpublish_at / published_at → null
  //    Fixes a bug where the scheduler treated "" as an ISO date in the past
  //    (Mongo string compare: "" <= any ISO string) and auto-archived every
  //    freshly-published article on the next 60 s tick.
  try {
    const r = await db.collection("articles").updateMany(
      { $or: [{ scheduled_at: "" }, { unpublish_at: "" }, { published_at: "" }] },
      { $set: { scheduled_at: null, unpublish_at: null } }
    );
    if (r.modifiedCount) console.log(`[init-db] healed ${r.modifiedCount} article(s) with empty-string date fields`);
  } catch (e) { console.warn("[init-db] heal migration failed", e); }
  // 2) Resurrect articles that were auto-archived by the bug above (status=archived
  //    AND unpublish_at is null/empty — i.e. the user never asked to unpublish).
  //    Safe because a genuine unpublish action either sets unpublish_at to a date
  //    or is performed manually by the admin who can re-archive if needed.
  try {
    const r = await db.collection("articles").updateMany(
      { status: "archived", $or: [{ unpublish_at: null }, { unpublish_at: "" }, { unpublish_at: { $exists: false } }] },
      { $set: { status: "published", updated_at: new Date().toISOString() } }
    );
    if (r.modifiedCount) console.log(`[init-db] resurrected ${r.modifiedCount} auto-archived article(s)`);
  } catch (e) { console.warn("[init-db] resurrect migration failed", e); }

  // Start scheduler (schedule-publish / schedule-unpublish) — only once per process
  if (!global.__annaSchedulerStarted) {
    global.__annaSchedulerStarted = true;
    setTimeout(() => startScheduler(db).catch(() => {}), 10_000);
  }
}

async function startScheduler(db) {
  const { v4: uuidv4 } = await import("uuid");
  const wordCount = (html) => {
    const t = (html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return t ? t.split(" ").length : 0;
  };
  const snapshot = async (art, kind) => {
    const aid = art?.id;
    if (!aid) return;
    const clone = { ...art };
    delete clone._id;
    await db.collection("article_revisions").insertOne({
      id: uuidv4(),
      article_id: aid,
      kind,
      created_at: new Date().toISOString(),
      author_id: "system",
      author_email: "scheduler@system",
      author_name: "Scheduler",
      summary: {
        status: clone.status,
        de_title: (clone.de || {}).title || "",
        de_slug: (clone.de || {}).slug || "",
        en_title: (clone.en || {}).title || "",
        en_slug: (clone.en || {}).slug || "",
        word_count_de: wordCount((clone.de || {}).content_html),
        word_count_en: wordCount((clone.en || {}).content_html),
        cover_image: !!clone.cover_image,
      },
      snapshot: clone,
    });
  };
  const tick = async () => {
    const nowIso = new Date().toISOString();
    // NOTE: $nin: [null, ""] — empty strings must be excluded, otherwise every
    // article ever saved with a blank unpublish_at field would archive itself
    // ("" <= any ISO string is true in Mongo string comparison).
    const scheduled = await db.collection("articles").find({
      status: "scheduled",
      scheduled_at: { $nin: [null, ""], $lte: nowIso },
    }).toArray();
    for (const doc of scheduled) {
      await db.collection("articles").updateOne(
        { id: doc.id },
        { $set: { status: "published", published_at: doc.published_at || nowIso, updated_at: nowIso } }
      );
      await snapshot({ ...doc, status: "published" }, "schedule-publish");
      console.log("[scheduler] published article", doc.id);
    }
    const toArchive = await db.collection("articles").find({
      status: "published",
      unpublish_at: { $nin: [null, ""], $lte: nowIso },
    }).toArray();
    for (const doc of toArchive) {
      await db.collection("articles").updateOne(
        { id: doc.id },
        { $set: { status: "archived", updated_at: nowIso } }
      );
      await snapshot({ ...doc, status: "archived" }, "schedule-unpublish");
      console.log("[scheduler] archived article", doc.id);
    }
  };
  while (true) {
    try { await tick(); } catch (e) { console.error("[scheduler] tick failed", e); }
    await new Promise((r) => setTimeout(r, 60_000));
  }
}
