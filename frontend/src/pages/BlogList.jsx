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

export default function BlogList() {
  const { lang, t } = useT();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get("/articles", { params: { language: lang } })
      .then((r) => setArticles(r.data))
      .catch(() => setArticles([]))
      .finally(() => setLoading(false));
  }, [lang]);

  const siteUrl = typeof window !== "undefined" ? window.location.origin : "";
  const title = `${t("blog.title")} · Anna Modeling`;
  const description = t("blog.metaDescription");

  return (
    <div className="min-h-screen bg-cream-50 text-coal-900">
      <Helmet>
        <html lang={lang} />
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={`${siteUrl}/blog`} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={`${siteUrl}/blog`} />
        <meta name="twitter:card" content="summary_large_image" />
      </Helmet>

      <Navbar />

      <main className="pt-32 pb-24">
        <div className="max-w-6xl mx-auto px-6 lg:px-12">
          <nav aria-label="Breadcrumb" className="mb-8 text-xs uppercase tracking-[0.22em] text-coal-600">
            <Link to="/" className="hover:text-brand-red">Anna Modeling</Link>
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
              {articles.map((a) => (
                <Link
                  key={a.id}
                  to={`/blog/${a.slug}`}
                  data-testid={`article-card-${a.slug}`}
                  className="group block bg-ivory border border-coal-900/8 hover:border-brand-red/40 hover:shadow-lg transition-all duration-500"
                >
                  {a.cover_image ? (
                    <div className="aspect-[16/10] overflow-hidden bg-cream-100">
                      <img
                        src={a.cover_image}
                        alt={a.cover_alt || a.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                    </div>
                  ) : (
                    <div className="aspect-[16/10] bg-gradient-to-br from-cream-100 to-brand-red/10" />
                  )}
                  <div className="p-6">
                    {a.category && (
                      <div className="text-[10px] uppercase tracking-[0.28em] text-brand-red mb-3">
                        {a.category}
                      </div>
                    )}
                    <h2 className="font-serif text-2xl text-coal-900 mb-3 group-hover:text-brand-red transition-colors">
                      {a.title}
                    </h2>
                    {a.excerpt && (
                      <p className="text-coal-700 text-sm leading-relaxed mb-4 line-clamp-3">{a.excerpt}</p>
                    )}
                    <div className="flex items-center justify-between text-xs text-coal-600">
                      {a.published_at && (
                        <span className="flex items-center gap-2">
                          <Calendar size={12} />
                          {new Date(a.published_at).toLocaleDateString(lang, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      )}
                      <span className="flex items-center gap-1 text-brand-red uppercase tracking-[0.2em]">
                        {t("blog.readMore")} <ArrowRight size={12} />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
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
