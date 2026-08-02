import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import FloatingContacts from "../components/FloatingContacts";
import MobileStickyCTA from "../components/MobileStickyCTA";
import { apiClient } from "../lib/api";
import { useT } from "../contexts/LangContext";
import { ArrowRight, Calendar } from "lucide-react";

/**
 * Bilingual blog list. Serves German at /blog and English at /en/blog.
 * Emits canonical + hreflang for both language versions.
 */
export default function BlogList({ lang = "de" }) {
  const { setLang, t } = useT();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { setLang(lang); }, [lang, setLang]);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get("/blog/list", { params: { lang } })
      .then((r) => setArticles(r.data))
      .catch(() => setArticles([]))
      .finally(() => setLoading(false));
  }, [lang]);

  const siteUrl = typeof window !== "undefined" ? window.location.origin : "";
  const path = lang === "de" ? "/blog" : "/en/blog";
  const canonical = `${siteUrl}${path}`;
  const title = `${t("blog.title")} · Anna Modeling`;
  const description = t("blog.metaDescription");

  return (
    <div className="min-h-screen bg-cream-50 text-coal-900">
      <Helmet>
        <html lang={lang} />
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={canonical} />
        <link rel="alternate" hrefLang="de" href={`${siteUrl}/blog`} />
        <link rel="alternate" hrefLang="en" href={`${siteUrl}/en/blog`} />
        <link rel="alternate" hrefLang="x-default" href={`${siteUrl}/blog`} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={canonical} />
      </Helmet>
      <Navbar />
      <main className="pt-32 pb-24">
        <div className="max-w-6xl mx-auto px-6 lg:px-12">
          <nav aria-label="Breadcrumb" className="mb-8 text-xs uppercase tracking-[0.22em] text-coal-600">
            <Link to={lang === "de" ? "/" : "/?lang=en"} className="hover:text-brand-red">Anna Modeling</Link>
            <span className="mx-3">/</span>
            <span className="text-coal-900">{t("blog.title")}</span>
          </nav>
          <div className="mb-16 max-w-3xl">
            <div className="overline mb-6">{t("blog.overline")}</div>
            <h1 className="headline text-4xl sm:text-5xl lg:text-6xl text-coal-900 mb-6">
              {t("blog.headline1")} <span className="italic text-brand-red">{t("blog.headline2")}</span>
            </h1>
            <p className="text-coal-700 text-lg">{t("blog.intro")}</p>
          </div>
          {loading ? (
            <div className="text-center py-16 text-coal-600">{t("blog.loading")}</div>
          ) : articles.length === 0 ? (
            <div className="text-center py-16 text-coal-600">{t("blog.empty")}</div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {articles.map((a) => {
                const lc = a[lang] || {};
                if (!lc.slug) return null;
                const url = lang === "de" ? `/blog/${lc.slug}` : `/en/blog/${lc.slug}`;
                return (
                  <Link key={a.id} to={url} data-testid={`article-card-${lc.slug}`}
                    className="group block bg-ivory border border-coal-900/8 hover:border-brand-red/40 hover:shadow-lg transition-all duration-500">
                    {a.cover_image ? (
                      <div className="aspect-[16/10] overflow-hidden bg-cream-100">
                        <img src={a.cover_image} alt={lc.cover_alt || lc.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                          width="800" height="500" loading="lazy" />
                      </div>
                    ) : (
                      <div className="aspect-[16/10] bg-gradient-to-br from-cream-100 to-brand-red/10" />
                    )}
                    <div className="p-6">
                      {lc.category && (
                        <div className="text-[10px] uppercase tracking-[0.28em] text-brand-red mb-3">{lc.category}</div>
                      )}
                      <h2 className="font-serif text-2xl text-coal-900 mb-3 group-hover:text-brand-red transition-colors">{lc.title}</h2>
                      {lc.excerpt && <p className="text-coal-700 text-sm leading-relaxed mb-4 line-clamp-3">{lc.excerpt}</p>}
                      <div className="flex items-center justify-between text-xs text-coal-600">
                        {a.published_at && (
                          <span className="flex items-center gap-2">
                            <Calendar size={12} />
                            {new Date(a.published_at).toLocaleDateString(lang, { year: "numeric", month: "short", day: "numeric" })}
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-brand-red uppercase tracking-[0.2em]">
                          {t("blog.readMore")} <ArrowRight size={12} />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </main>
      <Footer />
      <FloatingContacts />
      <MobileStickyCTA />
    </div>
  );
}
