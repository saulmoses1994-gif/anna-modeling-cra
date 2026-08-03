import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { renderSSRList, siteUrlFromRequest } from "@/lib/blog-ssr";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req) {
  const db = await getDb();
  const site = siteUrlFromRequest(req);
  const articles = await db
    .collection("articles")
    .find({ status: "published", "de.slug": { $ne: "" } })
    .sort({ published_at: -1 })
    .limit(50)
    .toArray();
  const html = renderSSRList(articles, "de", site);
  return new NextResponse(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
}
