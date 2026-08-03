import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { renderSSRArticle, siteUrlFromRequest } from "@/lib/blog-ssr";
import jwt from "jsonwebtoken";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function serveArticle(req, slug, lang) {
  if (!slug || slug === "preview") {
    return new NextResponse("<h1>404</h1>", { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
  }
  const url = new URL(req.url);
  const previewToken = url.searchParams.get("preview");
  const site = siteUrlFromRequest(req);
  const db = await getDb();

  if (previewToken) {
    let payload;
    try {
      payload = jwt.verify(previewToken, process.env.JWT_SECRET);
    } catch {
      return new NextResponse("<h1>401 Invalid preview token</h1>", { status: 401, headers: { "content-type": "text/html; charset=utf-8" } });
    }
    if (!payload || payload.purpose !== "preview") {
      return new NextResponse("<h1>401 Invalid token</h1>", { status: 401, headers: { "content-type": "text/html; charset=utf-8" } });
    }
    const doc = await db.collection("articles").findOne({ id: payload.aid });
    if (!doc) {
      return new NextResponse("<h1>404</h1>", { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
    }
    const currentSlug = ((doc[lang] || {}).slug) || "";
    if (slug !== payload.aid && slug !== currentSlug) {
      return new NextResponse("<h1>401 Token/URL mismatch</h1>", { status: 401, headers: { "content-type": "text/html; charset=utf-8" } });
    }
    if (doc.preview_epoch) {
      try {
        const epochDt = new Date(doc.preview_epoch);
        const issued = payload.iat ? new Date(payload.iat * 1000) : null;
        if (issued && issued < epochDt) {
          return new NextResponse("<h1>401 Preview token revoked</h1>", { status: 401, headers: { "content-type": "text/html; charset=utf-8" } });
        }
      } catch {}
    }
    const html = renderSSRArticle(doc, lang, site, true);
    return new NextResponse(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
  }

  // Normal published lookup
  const doc = await db.collection("articles").findOne({ [`${lang}.slug`]: slug, status: "published" });
  if (doc) {
    const html = renderSSRArticle(doc, lang, site, false);
    return new NextResponse(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
  }

  // Redirect lookup (real HTTP 301)
  const r = await db.collection("redirects").findOne({ from_slug: slug, language: lang });
  if (r) {
    const target = await db.collection("articles").findOne({ id: r.article_id, status: "published" });
    const targetSlug = ((target || {})[lang] || {}).slug || null;
    if (targetSlug && targetSlug !== slug) {
      const targetPath = lang === "de" ? `/blog/${targetSlug}` : `/en/blog/${targetSlug}`;
      const absolute = `${site}${targetPath}`;
      return new NextResponse(null, { status: 301, headers: { Location: absolute } });
    }
  }

  return new NextResponse("<h1>404 Article not found</h1>", { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
}

export { serveArticle };
