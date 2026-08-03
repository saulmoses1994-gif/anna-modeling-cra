import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { siteUrlFromRequest } from "@/lib/blog-ssr";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req) {
  const db = await getDb();
  const settings = await db.collection("settings").findOne({ id: "global" });
  const site = (settings?.site_url || siteUrlFromRequest(req)).replace(/\/$/, "");

  const entries = [
    { loc: `${site}/`, priority: "1.0", changefreq: "weekly", alt: [["de", `${site}/`], ["en", `${site}/?lang=en`], ["x-default", `${site}/`]] },
    { loc: `${site}/blog`, priority: "0.8", changefreq: "daily", alt: [["de", `${site}/blog`], ["en", `${site}/en/blog`], ["x-default", `${site}/blog`]] },
    { loc: `${site}/en/blog`, priority: "0.8", changefreq: "daily", alt: [["de", `${site}/blog`], ["en", `${site}/en/blog`], ["x-default", `${site}/blog`]] },
  ];

  const docs = await db.collection("articles").find({ status: "published" }).toArray();
  for (const d of docs) {
    const de = d.de || {};
    const en = d.en || {};
    const lastmod = d.updated_at || d.published_at;
    const deUrl = de.slug ? `${site}/blog/${de.slug}` : null;
    const enUrl = en.slug ? `${site}/en/blog/${en.slug}` : null;
    const alt = [];
    if (deUrl) alt.push(["de", deUrl]);
    if (enUrl) alt.push(["en", enUrl]);
    alt.push(["x-default", deUrl || enUrl || site]);
    if (deUrl) entries.push({ loc: deUrl, lastmod, priority: "0.7", changefreq: "monthly", alt });
    if (enUrl) entries.push({ loc: enUrl, lastmod, priority: "0.7", changefreq: "monthly", alt });
  }

  const parts = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'];
  for (const u of entries) {
    parts.push("<url>");
    parts.push(`<loc>${u.loc}</loc>`);
    if (u.lastmod) parts.push(`<lastmod>${u.lastmod}</lastmod>`);
    parts.push(`<changefreq>${u.changefreq}</changefreq>`);
    parts.push(`<priority>${u.priority}</priority>`);
    for (const [hreflang, href] of u.alt || []) parts.push(`<xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"/>`);
    parts.push("</url>");
  }
  parts.push("</urlset>");
  return new NextResponse(parts.join(""), { status: 200, headers: { "content-type": "application/xml" } });
}
