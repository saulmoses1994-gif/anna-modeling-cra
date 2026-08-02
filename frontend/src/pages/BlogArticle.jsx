import React, { useEffect, useState } from "react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import FloatingContacts from "../components/FloatingContacts";
import MobileStickyCTA from "../components/MobileStickyCTA";
import { apiClient } from "../lib/api";
import { useT } from "../contexts/LangContext";
import { Calendar, ArrowLeft, User } from "lucide-react";

export default function BlogArticle({ lang = "de" }) {
  const { slug } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const { setLang, t } = useT();
  const [article, setArticle] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const previewToken = search.get("preview");

  useEffect(() => { setLang(lang); }, [lang, setLang]);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    const req = previewToken
      ? apiClient.get(`/blog/preview`, { params: { id: slug, token: previewToken, lang } })
      : apiClient.get(`/blog/article`, { params: { slug, lang } });
    req
      .then((r) => {
        if (r.data.redirect_to) {
          const target = lang === "de" ? `/blog/${r.data.redirect_to}` : `/en/blog/${r.data.redirect_to}`;
          navigate(target, { replace: true });
          return;
        }
        setArticle(r.data);
        if (!previewToken && r.data.id) {
          apiClient.get(`/blog/related`, { params: { id: r.data.id, lang } })
            .then((rr) => setRelated(rr.data || []))
            .catch(() => {});
        }
      })
      .catch((e) => {
        if (e.response?.status === 404) setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [slug, lang, navigate, previewToken]);

  const siteUrl = typeof window !== "undefined" ? window.location.origin : "https://anna-modeling.com";

  if (loading) return <div className="min-h-screen bg-cream-50"><Navbar /><div className="pt-32 text-center text-coal-600">{t("blog.loading")}</div></div>;

  if (notFound || !article) {
    return (
      <div className="min-h-screen bg-cream-50">
        <Navbar />
        <div className="pt-32 pb-24 max-w-3xl mx-auto px-6 text-center">
          <h1 className="headline text-5xl text-coal-900 mb-6">{t("blog.notFound.title")}</h1>
          <p className="text-coal-700 mb-8">{t("blog.notFound.text")}</p>
          <button onClick={() => navigate(lang === "de" ? "/blog" : "/en/blog")}
            className="px-8 py-4 bg-brand-red text-white text-xs uppercase tracking-[0.28em]">
            {t("blog.backToBlog")}
          </button>
        </div>
      </div>
    );
  }

  const lc = article[lang] || {};
  const otherLang = lang === "de" ? "en" : "de";
  const other = article[otherLang] || {};

  const path = lang === "de" ? `/blog/${lc.slug}` : `/en/blog/${lc.slug}`;
  const canonical = `${siteUrl}${path}`;
  const deUrl = article.de?.slug ? `${siteUrl}/blog/${article.de.slug}` : null;
  const enUrl = article.en?.slug ? `${siteUrl}/en/blog/${article.en.slug}` : null;

  const metaTitle = lc.meta_title || lc.title;
  const metaDescription = lc.meta_description || lc.excerpt || "";

  const publisherLogo = `${siteUrl}/logo.png`;
  const jsonLdArticle = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: lc.h1 || lc.title,
    description: metaDescription,
    image: article.cover_image ? [article.cover_image] : undefined,
    datePublished: article.published_at,
    dateModified: article.updated_at || article.published_at,
    author: { "@type": "Person", name: article.author || "Anna Modeling" },
    publisher: { "@type": "Organization", name: "Anna Modeling", logo: { "@type": "ImageObject", url: publisherLogo } },
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    inLanguage: lang,
    articleSection: lc.category || undefined,
    keywords: (lc.tags || []).join(", ") || undefined,
  };

  const jsonLdBreadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Anna Modeling", item: siteUrl },
      { "@type": "ListItem", position: 2, name: t("blog.title"), item: `${siteUrl}${lang === "de" ? "/blog" : "/en/blog"}` },
      { "@type": "ListItem", position: 3, name: lc.title, item: canonical },
    ],
  };

  const visibleFaqs = (article.faqs || []).filter((f) => {
    const q = lang === "de" ? f.q_de : f.q_en;
    const a = lang === "de" ? f.a_de : f.a_en;
    return q && a;
  });

  const jsonLdFaq = visibleFaqs.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: visibleFaqs.map((f) => ({
      "@type": "Question",
      name: lang === "de" ? f.q_de : f.q_en,
      acceptedAnswer: { "@type": "Answer", text: lang === "de" ? f.a_de : f.a_en },
    })),
  } : null;

  const isPreview = !!previewToken;

  return (
    <div className="min-h-screen bg-cream-50 text-coal-900">
      <Helmet>
        <html lang={lang} />
        <title>{metaTitle}</title>
        <meta name="description" content={metaDescription} />
        {isPreview || !article.index_flag ? <meta name="robots" content="noindex, nofollow" /> : null}
        <link rel="canonical" href={canonical} />
        {deUrl && <link rel="alternate" hrefLang="de" href={deUrl} />}
        {enUrl && <link rel="alternate" hrefLang="en" href={enUrl} />}
        <link rel="alternate" hrefLang="x-default" href={deUrl || enUrl || siteUrl} />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={lc.og_title || metaTitle} />
        <meta property="og:description" content={lc.og_description || metaDescription} />
        <meta property="og:url" content={canonical} />
        <meta property="og:locale" content={lang === "de" ? "de_DE" : "en_US"} />
        {article.cover_image && <meta property="og:image" content={article.og_image || article.cover_image} />}
        {lc.cover_alt && <meta property="og:image:alt" content={lc.cover_alt} />}
        <meta property="article:published_time" content={article.published_at || ""} />
        <meta property="article:modified_time" content={article.updated_at || ""} />
        <meta property="article:author" content={article.author || "Anna Modeling"} />
        {lc.category && <meta property="article:section" content={lc.category} />}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={lc.og_title || metaTitle} />
        <meta name="twitter:description" content={lc.og_description || metaDescription} />
        <script type="application/ld+json">{JSON.stringify(jsonLdArticle)}</script>
        <script type="application/ld+json">{JSON.stringify(jsonLdBreadcrumb)}</script>
        {jsonLdFaq && <script type="application/ld+json">{JSON.stringify(jsonLdFaq)}</script>}
      </Helmet>
      <Navbar />
      <main className="pt-28 pb-24">
        {isPreview && (
          <div className="bg-amber-500 text-black text-center py-2 text-xs uppercase tracking-[0.28em] font-semibold">
            Draft Preview · noindex
          </div>
        )}
        <article className="max-w-3xl mx-auto px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-8 text-xs uppercase tracking-[0.22em] text-coal-600">
            <Link to={lang === "de" ? "/" : "/?lang=en"} className="hover:text-brand-red">Anna Modeling</Link>
            <span className="mx-2">/</span>
            <Link to={lang === "de" ? "/blog" : "/en/blog"} className="hover:text-brand-red">{t("blog.title")}</Link>
            <span className="mx-2">/</span>
            <span className="text-coal-900">{lc.title}</span>
          </nav>

          {other.slug && (
            <div className="mb-6 text-xs uppercase tracking-[0.22em] text-coal-600">
              <Link
                to={otherLang === "de" ? `/blog/${other.slug}` : `/en/blog/${other.slug}`}
                className="text-brand-red hover:underline"
              >
                {otherLang === "de" ? "Auf Deutsch lesen →" : "Read in English →"}
              </Link>
            </div>
          )}

          <header className="mb-10">
            {lc.category && <div className="text-[10px] uppercase tracking-[0.28em] text-brand-red mb-4">{lc.category}</div>}
            <h1 className="headline text-4xl sm:text-5xl lg:text-6xl text-coal-900 mb-6">{lc.h1 || lc.title}</h1>
            {lc.excerpt && <p className="text-coal-700 text-lg leading-relaxed mb-6">{lc.excerpt}</p>}
            <div className="flex flex-wrap items-center gap-6 text-sm text-coal-600 pb-6 border-b border-coal-900/10">
              {article.author && <span className="flex items-center gap-2"><User size={14} /> {article.author}</span>}
              {article.published_at && (
                <span className="flex items-center gap-2">
                  <Calendar size={14} />
                  {new Date(article.published_at).toLocaleDateString(lang, { year: "numeric", month: "long", day: "numeric" })}
                </span>
              )}
            </div>
          </header>

          {article.cover_image && (
            <figure className="mb-12">
              <img src={article.cover_image} alt={lc.cover_alt || lc.title}
                className="w-full" width="1200" height="750" fetchPriority="high" />
              {lc.cover_alt && <figcaption className="text-xs text-coal-600 mt-2 italic">{lc.cover_alt}</figcaption>}
            </figure>
          )}

          <div className="prose prose-lg max-w-none prose-headings:font-serif prose-headings:text-coal-900 prose-a:text-brand-red prose-strong:text-coal-900 prose-img:rounded prose-blockquote:border-brand-red"
            dangerouslySetInnerHTML={{ __html: lc.content_html || "" }} />

          {visibleFaqs.length > 0 && (
            <section className="mt-16 pt-8 border-t border-coal-900/10">
              <h2 className="font-serif text-3xl text-coal-900 mb-6">{lang === "de" ? "Häufige Fragen" : "Frequently Asked Questions"}</h2>
              <div className="space-y-4">
                {visibleFaqs.map((f, i) => (
                  <details key={i} className="border-b border-coal-900/10 pb-4">
                    <summary className="cursor-pointer font-serif text-xl text-coal-900 hover:text-brand-red py-3">
                      {lang === "de" ? f.q_de : f.q_en}
                    </summary>
                    <p className="text-coal-700 leading-relaxed pt-3">{lang === "de" ? f.a_de : f.a_en}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          <div className="mt-16 pt-8 border-t border-coal-900/10">
            <Link to={lang === "de" ? "/blog" : "/en/blog"}
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-brand-red link-underline">
              <ArrowLeft size={14} /> {t("blog.backToBlog")}
            </Link>
          </div>

          {related.length > 0 && (
            <section className="mt-16 pt-8 border-t border-coal-900/10">
              <h2 className="font-serif text-2xl text-coal-900 mb-6">{lang === "de" ? "Verwandte Beiträge" : "Related articles"}</h2>
              <div className="grid md:grid-cols-3 gap-6">
                {related.map((r) => {
                  const rc = r[lang] || {};
                  if (!rc.slug) return null;
                  return (
                    <Link key={r.id} to={lang === "de" ? `/blog/${rc.slug}` : `/en/blog/${rc.slug}`}
                      className="block bg-ivory border border-coal-900/8 p-5 hover:border-brand-red/40">
                      <h3 className="font-serif text-lg text-coal-900 hover:text-brand-red">{rc.title}</h3>
                      {rc.excerpt && <p className="text-coal-600 text-sm mt-2 line-clamp-2">{rc.excerpt}</p>}
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </article>
      </main>
      <Footer />
      <FloatingContacts />
      <MobileStickyCTA />
    </div>
  );
}
