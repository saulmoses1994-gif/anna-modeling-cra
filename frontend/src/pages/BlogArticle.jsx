import React, { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import FloatingContacts from "../components/FloatingContacts";
import MobileStickyCTA from "../components/MobileStickyCTA";
import { apiClient } from "../lib/api";
import { useT } from "../contexts/LangContext";
import { Calendar, ArrowLeft, User } from "lucide-react";

export default function BlogArticle() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { t } = useT();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    apiClient
      .get(`/articles/${slug}`)
      .then((r) => setArticle(r.data))
      .catch((e) => {
        if (e.response?.status === 404) setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const siteUrl = typeof window !== "undefined" ? window.location.origin : "https://anna-modeling.com";
  const url = `${siteUrl}/blog/${slug}`;

  if (loading) {
    return (
      <div className="min-h-screen bg-cream-50">
        <Navbar />
        <div className="pt-32 text-center text-coal-600">{t("blog.loading")}</div>
      </div>
    );
  }

  if (notFound || !article) {
    return (
      <div className="min-h-screen bg-cream-50">
        <Navbar />
        <div className="pt-32 pb-24 max-w-3xl mx-auto px-6 text-center">
          <h1 className="headline text-5xl text-coal-900 mb-6">{t("blog.notFound.title")}</h1>
          <p className="text-coal-700 mb-8">{t("blog.notFound.text")}</p>
          <button
            onClick={() => navigate("/blog")}
            className="px-8 py-4 bg-brand-red text-white text-xs uppercase tracking-[0.28em]"
          >
            {t("blog.backToBlog")}
          </button>
        </div>
      </div>
    );
  }

  const jsonLdArticle = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.meta_description || article.excerpt || "",
    image: article.cover_image ? [article.cover_image] : undefined,
    datePublished: article.published_at,
    dateModified: article.updated_at || article.published_at,
    author: { "@type": "Person", name: article.author || "Anna Modeling" },
    publisher: {
      "@type": "Organization",
      name: "Anna Modeling",
      logo: { "@type": "ImageObject", url: `${siteUrl}/logo.png` },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    inLanguage: article.language,
  };

  const jsonLdBreadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Anna Modeling", item: siteUrl },
      { "@type": "ListItem", position: 2, name: t("blog.title"), item: `${siteUrl}/blog` },
      { "@type": "ListItem", position: 3, name: article.title, item: url },
    ],
  };

  const metaTitle = article.meta_title || `${article.title} · Anna Modeling`;
  const metaDescription = article.meta_description || article.excerpt || "";

  return (
    <div className="min-h-screen bg-cream-50 text-coal-900">
      <Helmet>
        <html lang={article.language} />
        <title>{metaTitle}</title>
        <meta name="description" content={metaDescription} />
        <link rel="canonical" href={url} />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={metaTitle} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:url" content={url} />
        <meta property="article:published_time" content={article.published_at || ""} />
        <meta property="article:modified_time" content={article.updated_at || ""} />
        <meta property="article:author" content={article.author || "Anna Modeling"} />
        {article.category && <meta property="article:section" content={article.category} />}
        {article.cover_image && <meta property="og:image" content={article.cover_image} />}
        {article.cover_image && article.cover_alt && (
          <meta property="og:image:alt" content={article.cover_alt} />
        )}
        <meta name="twitter:card" content="summary_large_image" />
        <script type="application/ld+json">{JSON.stringify(jsonLdArticle)}</script>
        <script type="application/ld+json">{JSON.stringify(jsonLdBreadcrumb)}</script>
      </Helmet>

      <Navbar />

      <main className="pt-28 pb-24">
        <article className="max-w-3xl mx-auto px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-8 text-xs uppercase tracking-[0.22em] text-coal-600">
            <Link to="/" className="hover:text-brand-red">Anna Modeling</Link>
            <span className="mx-2">/</span>
            <Link to="/blog" className="hover:text-brand-red">{t("blog.title")}</Link>
            <span className="mx-2">/</span>
            <span className="text-coal-900">{article.title}</span>
          </nav>

          <header className="mb-10">
            {article.category && (
              <div className="text-[10px] uppercase tracking-[0.28em] text-brand-red mb-4">
                {article.category}
              </div>
            )}
            <h1 className="headline text-4xl sm:text-5xl lg:text-6xl text-coal-900 mb-6">{article.title}</h1>
            {article.excerpt && (
              <p className="text-coal-700 text-lg leading-relaxed mb-6">{article.excerpt}</p>
            )}
            <div className="flex flex-wrap items-center gap-6 text-sm text-coal-600 pb-6 border-b border-coal-900/10">
              {article.author && (
                <span className="flex items-center gap-2">
                  <User size={14} /> {article.author}
                </span>
              )}
              {article.published_at && (
                <span className="flex items-center gap-2">
                  <Calendar size={14} />
                  {new Date(article.published_at).toLocaleDateString(article.language, {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </span>
              )}
            </div>
          </header>

          {article.cover_image && (
            <figure className="mb-12">
              <img src={article.cover_image} alt={article.cover_alt || article.title} className="w-full" />
              {article.cover_alt && (
                <figcaption className="text-xs text-coal-600 mt-2 italic">{article.cover_alt}</figcaption>
              )}
            </figure>
          )}

          <div
            className="prose prose-lg max-w-none prose-headings:font-serif prose-headings:text-coal-900 prose-a:text-brand-red prose-strong:text-coal-900 prose-img:rounded prose-blockquote:border-brand-red"
            dangerouslySetInnerHTML={{ __html: article.content_html }}
          />

          <div className="mt-16 pt-8 border-t border-coal-900/10">
            <Link
              to="/blog"
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-brand-red link-underline"
            >
              <ArrowLeft size={14} /> {t("blog.backToBlog")}
            </Link>
          </div>
        </article>
      </main>

      <Footer />
      <FloatingContacts />
      <MobileStickyCTA />
    </div>
  );
}
