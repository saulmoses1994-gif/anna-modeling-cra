// Server-side SSR HTML rendering for blog pages.
// Ports backend/server.py `_render_ssr_article` and `_render_ssr_list` verbatim.
// Used by /app/app/blog/[slug]/route.js, /app/app/en/blog/[slug]/route.js,
// /app/app/blog/route.js, /app/app/en/blog/route.js.

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function siteUrlFromRequest(req) {
  try {
    const url = new URL(req.url);
    const proto = req.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host || "anna-modeling.com";
    return `${proto}://${host}`;
  } catch {
    return "https://anna-modeling.com";
  }
}

export function renderSSRArticle(article, lang, siteUrl, isPreview = false) {
  const lc = article[lang] || {};
  const other = lang === "de" ? "en" : "de";
  const olc = article[other] || {};
  const path = lang === "de" ? `/blog/${lc.slug || ""}` : `/en/blog/${lc.slug || ""}`;
  const canonical = `${siteUrl}${path}`;
  const deSlug = (article.de || {}).slug;
  const enSlug = (article.en || {}).slug;
  const deUrl = deSlug ? `${siteUrl}/blog/${deSlug}` : null;
  const enUrl = enSlug ? `${siteUrl}/en/blog/${enSlug}` : null;
  const metaTitle = lc.meta_title || lc.title || "";
  const metaDesc = lc.meta_description || lc.excerpt || "";
  const ogTitle = lc.og_title || metaTitle;
  const ogDesc = lc.og_description || metaDesc;
  const h1 = lc.h1 || lc.title || "";
  const cover = article.cover_image || "";
  const coverAlt = lc.cover_alt || lc.title || "";
  const author = article.author || "Anna Modeling";
  const pubAt = article.published_at || "";
  const modAt = article.updated_at || pubAt;
  const noindex = isPreview || !article.index_flag;
  const robots = noindex ? "noindex, nofollow" : "index, follow";
  const visibleFaqs = (article.faqs || []).filter((f) => f && f[`q_${lang}`] && f[`a_${lang}`]);
  const breadcrumbLabel = "Journal";
  const blogRoot = lang === "de" ? "/blog" : "/en/blog";

  const jsonLdArticle = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: h1,
    description: metaDesc,
    image: cover ? [cover] : undefined,
    datePublished: pubAt,
    dateModified: modAt,
    author: { "@type": "Person", name: author },
    publisher: { "@type": "Organization", name: "Anna Modeling", logo: { "@type": "ImageObject", url: `${siteUrl}/logo.png` } },
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    inLanguage: lang,
    articleSection: lc.category || undefined,
    keywords: (lc.tags || []).join(", ") || undefined,
  };
  const jsonLdBc = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Anna Modeling", item: siteUrl },
      { "@type": "ListItem", position: 2, name: breadcrumbLabel, item: `${siteUrl}${blogRoot}` },
      { "@type": "ListItem", position: 3, name: lc.title || "", item: canonical },
    ],
  };
  const scripts = [jsonLdArticle, jsonLdBc];
  if (visibleFaqs.length > 0) {
    scripts.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: visibleFaqs.map((f) => ({
        "@type": "Question",
        name: f[`q_${lang}`],
        acceptedAnswer: { "@type": "Answer", text: f[`a_${lang}`] },
      })),
    });
  }

  const faqsHtml = visibleFaqs.length
    ? `<section class="faq"><h2 class="faq-title">${lang === "de" ? "H\u00e4ufige Fragen" : "Frequently Asked Questions"}</h2>${visibleFaqs
        .map((f) => `<details class="faq-item"><summary class="faq-q">${esc(f[`q_${lang}`])}</summary><p class="faq-a">${esc(f[`a_${lang}`])}</p></details>`)
        .join("")}</section>`
    : "";

  const coverHtml = cover
    ? `<figure class="cover"><img src="${esc(cover)}" alt="${esc(coverAlt)}" width="1200" height="750" loading="eager" decoding="async"/>${coverAlt ? `<figcaption class="cover-cap">${esc(coverAlt)}</figcaption>` : ""}</figure>`
    : "";

  let switcher = "";
  if (olc.slug) {
    const othUrl = other === "en" ? `${siteUrl}/en/blog/${olc.slug}` : `${siteUrl}/blog/${olc.slug}`;
    const lbl = other === "en" ? "Read in English \u2192" : "Auf Deutsch lesen \u2192";
    switcher = `<p style="margin-bottom:1.5rem"><a href="${esc(othUrl)}" style="color:#B30016">${lbl}</a></p>`;
  }

  const ldScripts = scripts
    .filter(Boolean)
    .map((s) => `<script type="application/ld+json">${JSON.stringify(s)}</script>`)
    .join("\n");

  const previewBanner = isPreview
    ? `<div style="background:#F59E0B;color:#000;text-align:center;padding:0.5rem;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.28em;font-weight:600">Draft Preview \u00b7 noindex</div>`
    : "";

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(metaTitle)}</title>
<meta name="description" content="${esc(metaDesc)}">
<meta name="robots" content="${robots}">
<link rel="canonical" href="${esc(canonical)}">
${deUrl ? `<link rel="alternate" hreflang="de" href="${esc(deUrl)}">` : ""}
${enUrl ? `<link rel="alternate" hreflang="en" href="${esc(enUrl)}">` : ""}
<link rel="alternate" hreflang="x-default" href="${esc(deUrl || enUrl || siteUrl)}">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(ogTitle)}">
<meta property="og:description" content="${esc(ogDesc)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:locale" content="${lang === "de" ? "de_DE" : "en_US"}">
${cover ? `<meta property="og:image" content="${esc(article.og_image || cover)}">` : ""}
${coverAlt ? `<meta property="og:image:alt" content="${esc(coverAlt)}">` : ""}
<meta property="article:published_time" content="${esc(pubAt)}">
<meta property="article:modified_time" content="${esc(modAt)}">
<meta property="article:author" content="${esc(author)}">
${lc.category ? `<meta property="article:section" content="${esc(lc.category)}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(ogTitle)}">
<meta name="twitter:description" content="${esc(ogDesc)}">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500;600;700&family=Manrope:wght@300;400;500;600;700&display=swap" rel="stylesheet">
${ldScripts}
<style>
body{margin:0;background:#FAF6EE;color:#1A1410;font-family:'Manrope',sans-serif;-webkit-font-smoothing:antialiased}
a{color:#B30016}
h1,h2,h3{font-family:'Cormorant Garamond',serif;color:#1A1410;font-weight:300}
h1{font-size:2.5rem;line-height:1.05}h2{font-size:1.875rem;margin-top:2.5rem}h3{font-size:1.5rem}
.wrap{max-width:48rem;margin:0 auto;padding:6rem 1.5rem 4rem}
.crumbs{font-size:0.75rem;text-transform:uppercase;letter-spacing:0.22em;color:#7A6E60;margin-bottom:2rem}
.crumbs a{color:#7A6E60;text-decoration:none}.crumbs a:hover{color:#B30016}
.meta{color:#7A6E60;font-size:0.875rem;padding-bottom:1.5rem;border-bottom:1px solid rgba(26,20,16,0.1);margin-bottom:2rem}
article p{line-height:1.75;color:#1A1410;margin:1rem 0}
article ul,article ol{padding-left:1.5rem;line-height:1.75}
article blockquote{border-left:3px solid #B30016;padding-left:1rem;color:#4A3F36;font-style:italic}
article table{border-collapse:collapse;width:100%;margin:1.5rem 0;font-size:0.95rem}
article table td,article table th{border:1px solid rgba(26,20,16,0.2);padding:0.6rem 0.8rem;text-align:left;vertical-align:top}
article table th{background:#F5EFE3;font-weight:600;font-family:'Manrope',sans-serif}
article .callout{border-left:3px solid;padding:1rem 1.25rem;margin:1.5rem 0;background:#FAF6EE}
article .callout > *:first-child{margin-top:0}
article .callout > *:last-child{margin-bottom:0}
article .callout-info{border-color:#4A6FA5;background:#EDF2F9}
article .callout-warn{border-color:#B58900;background:#FCF6E6}
article .callout-success{border-color:#2E7D5B;background:#EAF5EF}
.excerpt{color:#4A3F36;font-size:1.125rem;line-height:1.6;margin-bottom:1.5rem}
.category{font-size:0.625rem;text-transform:uppercase;letter-spacing:0.28em;color:#B30016;margin-bottom:1rem}
.back{margin-top:3rem;padding-top:2rem;border-top:1px solid rgba(26,20,16,0.1)}
.back a{color:#B30016;text-transform:uppercase;letter-spacing:0.28em;font-size:0.75rem;text-decoration:none}
nav.top{padding:1rem 1.5rem;background:rgba(250,246,238,0.9);position:sticky;top:0;backdrop-filter:blur(8px);border-bottom:1px solid rgba(26,20,16,0.08)}
nav.top .logo{font-family:'Cormorant Garamond',serif;font-size:1.5rem}
nav.top .logo em{color:#B30016;font-style:italic}
.faq{margin-top:3rem;padding-top:2rem;border-top:1px solid rgba(26,20,16,0.1)}
.faq-title{margin-bottom:1.5rem}
.faq-item{border-bottom:1px solid rgba(26,20,16,0.1);padding:0.75rem 0}
.faq-q{cursor:pointer;font-family:'Cormorant Garamond',serif;font-size:1.25rem;padding:0.5rem 0}
.faq-a{color:#4A3F36;line-height:1.75;padding-top:0.5rem}
.cover img{width:100%;height:auto;display:block}
.cover-cap{font-size:0.75rem;color:#7A6E60;font-style:italic;margin-top:0.5rem}
</style>
</head>
<body>
${previewBanner}
<nav class="top"><a href="/" style="text-decoration:none;color:#1A1410" class="logo">Anna <em>Modeling</em></a></nav>
<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Anna Modeling</a> / <a href="${blogRoot}">${breadcrumbLabel}</a> / <span style="color:#1A1410">${esc(lc.title || "")}</span></nav>
${switcher}
<article>
${lc.category ? `<div class="category">${esc(lc.category)}</div>` : ""}
<h1>${esc(h1)}</h1>
${lc.excerpt ? `<p class="excerpt">${esc(lc.excerpt)}</p>` : ""}
<div class="meta">${esc(author)} \u00b7 ${esc((pubAt || "").slice(0, 10))}</div>
${coverHtml}
${lc.content_html || ""}
${faqsHtml}
<div class="back"><a href="${blogRoot}">\u2190 ${lang === "de" ? "Zur\u00fcck zum Journal" : "Back to Journal"}</a></div>
</article>
</div>
</body>
</html>`;
}

export function renderSSRList(articles, lang, siteUrl) {
  const deUrl = `${siteUrl}/blog`;
  const enUrl = `${siteUrl}/en/blog`;
  const canonical = lang === "de" ? deUrl : enUrl;
  const title = "Journal \u00b7 Anna Modeling";
  const desc = lang === "de" ? "Einblicke, Ratschl\u00e4ge und Karrierewege." : "Insights, advice and career stories.";
  const cards = [];
  for (const a of articles) {
    const lc = a[lang] || {};
    if (!lc.slug) continue;
    const url = lang === "de" ? `/blog/${lc.slug}` : `/en/blog/${lc.slug}`;
    cards.push(`
<article style="border:1px solid rgba(26,20,16,0.08);background:#FFFEFB">
${a.cover_image ? `<img src="${esc(a.cover_image)}" alt="${esc(lc.cover_alt || lc.title || "")}" width="800" height="500" style="width:100%;aspect-ratio:16/10;object-fit:cover;display:block" loading="lazy">` : ""}
<div style="padding:1.5rem">
${lc.category ? `<div style="font-size:0.625rem;text-transform:uppercase;letter-spacing:0.28em;color:#B30016;margin-bottom:0.75rem">${esc(lc.category)}</div>` : ""}
<h2 style="font-family:'Cormorant Garamond',serif;font-size:1.5rem;color:#1A1410;margin:0 0 0.75rem"><a href="${url}" style="color:inherit;text-decoration:none">${esc(lc.title || "")}</a></h2>
${lc.excerpt ? `<p style="color:#4A3F36;font-size:0.875rem;line-height:1.6">${esc(lc.excerpt)}</p>` : ""}
<div style="margin-top:1rem"><a href="${url}" style="color:#B30016;text-transform:uppercase;letter-spacing:0.2em;font-size:0.75rem">Read \u2192</a></div>
</div>
</article>`);
  }
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${esc(canonical)}">
<link rel="alternate" hreflang="de" href="${deUrl}">
<link rel="alternate" hreflang="en" href="${enUrl}">
<link rel="alternate" hreflang="x-default" href="${deUrl}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonical)}">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500;600;700&family=Manrope:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
body{margin:0;background:#FAF6EE;color:#1A1410;font-family:'Manrope',sans-serif}
a{color:#B30016}h1{font-family:'Cormorant Garamond',serif;font-weight:300;font-size:3rem;line-height:1.05}
.wrap{max-width:80rem;margin:0 auto;padding:6rem 1.5rem 4rem}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:1.5rem;margin-top:3rem}
nav.top{padding:1rem 1.5rem;background:rgba(250,246,238,0.9);position:sticky;top:0;border-bottom:1px solid rgba(26,20,16,0.08)}
nav.top .logo{font-family:'Cormorant Garamond',serif;font-size:1.5rem}
nav.top .logo em{color:#B30016;font-style:italic}
.overline{font-size:0.7rem;text-transform:uppercase;letter-spacing:0.32em;color:#B30016;margin-bottom:1rem}
</style>
</head>
<body>
<nav class="top"><a href="/" style="text-decoration:none;color:#1A1410" class="logo">Anna <em>Modeling</em></a></nav>
<div class="wrap">
<nav aria-label="Breadcrumb" style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.22em;color:#7A6E60;margin-bottom:2rem"><a href="/" style="color:#7A6E60;text-decoration:none">Anna Modeling</a> / <span style="color:#1A1410">Journal</span></nav>
<div class="overline">Anna Modeling \u00b7 Journal</div>
<h1>${lang === "de" ? "Einblicke, Ratschl\u00e4ge &amp; Karrierewege." : "Insights, advice &amp; career stories."}</h1>
<p style="color:#4A3F36;font-size:1.125rem;margin-top:1.5rem;max-width:48rem">${esc(desc)}</p>
<div class="grid">
${cards.length ? cards.join("") : `<p style="color:#7A6E60">${lang === "de" ? "Noch keine Artikel." : "No articles yet."}</p>`}
</div>
</div>
</body>
</html>`;
}

export function stripArticle(a, keepContent = false) {
  if (!a) return a;
  const clone = { ...a };
  delete clone._id;
  if (!keepContent) {
    for (const lang of ["de", "en"]) {
      if (clone[lang] && typeof clone[lang] === "object") {
        const { content_html, ...rest } = clone[lang];
        clone[lang] = rest;
      }
    }
  }
  return clone;
}

export function wordCount(html) {
  const t = (html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return t ? t.split(" ").length : 0;
}
