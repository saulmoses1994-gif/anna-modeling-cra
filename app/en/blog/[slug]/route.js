import { serveArticle } from "@/lib/blog-serve";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req, { params }) {
  const { slug } = await params;
  return serveArticle(req, slug, "en");
}
