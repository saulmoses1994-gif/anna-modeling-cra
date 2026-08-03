import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { siteUrlFromRequest } from "@/lib/blog-ssr";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req) {
  const db = await getDb();
  const settings = await db.collection("settings").findOne({ id: "global" });
  const site = (settings?.site_url || siteUrlFromRequest(req)).replace(/\/$/, "");
  const body = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /blog/preview\n\nSitemap: ${site}/sitemap.xml\n`;
  return new NextResponse(body, { status: 200, headers: { "content-type": "text/plain" } });
}
