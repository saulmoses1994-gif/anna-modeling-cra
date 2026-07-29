import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiClient, formatApiErrorDetail } from "../lib/api";
import { toast } from "sonner";
import { ArrowLeft, Eye, Save, Upload, X } from "lucide-react";
import RichTextEditor from "../components/RichTextEditor";

const LANGS = [
  { code: "de", label: "Deutsch" },
  { code: "en", label: "English" },
  { code: "ru", label: "Русский" },
  { code: "es", label: "Español" },
  { code: "pt", label: "Português" },
  { code: "pl", label: "Polski" },
];

function toSlug(s) {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 90);
}

const initial = {
  title: "",
  slug: "",
  excerpt: "",
  content_html: "",
  cover_image: "",
  cover_alt: "",
  meta_title: "",
  meta_description: "",
  language: "de",
  status: "draft",
  published_at: "",
  author: "Anna Modeling",
  category: "",
};

export default function AdminArticleEditor() {
  const { id } = useParams();
  const isNew = !id || id === "new";
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (isNew) return;
    setLoading(true);
    apiClient
      .get(`/admin/articles/${id}`)
      .then((r) => {
        setForm({ ...initial, ...r.data });
        setSlugTouched(true);
      })
      .catch(() => toast.error("Failed to load article"))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const onTitleChange = (v) => {
    setForm((f) => ({
      ...f,
      title: v,
      slug: slugTouched ? f.slug : toSlug(v),
    }));
  };

  const onCoverPick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      toast.error("Cover image must be under 2 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => set("cover_image", reader.result);
    reader.readAsDataURL(file);
    if (fileRef.current) fileRef.current.value = "";
  };

  const save = async (e, publishOverride) => {
    if (e) e.preventDefault();
    if (!form.title.trim() || !form.slug.trim() || !form.content_html.trim()) {
      toast.error("Title, slug and content are required.");
      return;
    }
    setSaving(true);
    const payload = { ...form };
    if (publishOverride) payload.status = publishOverride;
    try {
      if (isNew) {
        const res = await apiClient.post("/admin/articles", payload);
        toast.success(payload.status === "published" ? "Article published" : "Draft saved");
        navigate(`/admin/articles/${res.data.id}`);
      } else {
        await apiClient.put(`/admin/articles/${id}`, payload);
        setForm((f) => ({ ...f, status: payload.status }));
        toast.success(payload.status === "published" ? "Article published" : "Draft saved");
      }
    } catch (err) {
      toast.error(formatApiErrorDetail(err.response?.data?.detail) || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream-50 text-coal-600">Loading…</div>
    );
  }

  return (
    <div className="min-h-screen bg-cream-50 text-coal-900">
      <header className="border-b border-coal-900/10 bg-ivory sticky top-0 z-30">
        <div className="px-6 lg:px-10 h-16 flex items-center justify-between max-w-7xl mx-auto gap-4">
          <Link
            to="/admin/articles"
            className="flex items-center gap-2 text-coal-700 hover:text-coal-900 text-xs uppercase tracking-[0.22em]"
          >
            <ArrowLeft size={14} /> Articles
          </Link>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPreview((p) => !p)}
              data-testid="preview-toggle"
              className={`inline-flex items-center gap-2 px-4 py-2 border text-xs uppercase tracking-[0.24em] transition ${
                preview
                  ? "bg-coal-900 text-cream-50 border-coal-900"
                  : "bg-ivory text-coal-800 border-coal-900/15 hover:border-brand-red hover:text-brand-red"
              }`}
            >
              <Eye size={13} /> {preview ? "Edit" : "Preview"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={(e) => save(e, "draft")}
              data-testid="save-draft-btn"
              className="inline-flex items-center gap-2 px-4 py-2 border border-coal-900/15 bg-ivory text-coal-800 hover:border-brand-red hover:text-brand-red text-xs uppercase tracking-[0.24em] transition disabled:opacity-50"
            >
              <Save size={13} /> Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={(e) => save(e, "published")}
              data-testid="publish-btn"
              className="inline-flex items-center gap-2 px-4 py-2 bg-brand-red hover:bg-brand-redBright text-white text-xs uppercase tracking-[0.24em] font-semibold transition disabled:opacity-50"
            >
              {form.status === "published" && !isNew ? "Update Live" : "Publish"}
            </button>
          </div>
        </div>
      </header>

      <main className="px-6 lg:px-10 py-10 max-w-6xl mx-auto">
        {preview ? (
          <ArticlePreview article={form} />
        ) : (
          <form onSubmit={(e) => save(e)} className="grid lg:grid-cols-[1fr_320px] gap-8">
            <div className="space-y-6">
              <Field label="Title" required>
                <input
                  data-testid="art-title"
                  required
                  value={form.title}
                  onChange={(e) => onTitleChange(e.target.value)}
                  className={inputCls}
                  placeholder="How to build a modeling portfolio"
                />
              </Field>
              <Field label="Slug (URL)" required>
                <div className="flex items-center border-b border-coal-900/20 focus-within:border-brand-red">
                  <span className="text-coal-600 pr-2 text-sm">/blog/</span>
                  <input
                    data-testid="art-slug"
                    required
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      set("slug", toSlug(e.target.value));
                    }}
                    className="flex-1 bg-transparent py-3 text-coal-900 focus:outline-none"
                  />
                </div>
              </Field>
              <Field label="Excerpt (short summary)">
                <textarea
                  data-testid="art-excerpt"
                  rows={3}
                  value={form.excerpt}
                  onChange={(e) => set("excerpt", e.target.value)}
                  className={`${inputCls} resize-none`}
                  placeholder="Displayed in blog list & search snippets"
                />
              </Field>

              <div>
                <span className="text-[10px] uppercase tracking-[0.28em] text-coal-600 mb-2 block">
                  Content <span className="text-brand-red">*</span>
                </span>
                <RichTextEditor
                  value={form.content_html}
                  onChange={(html) => set("content_html", html)}
                  placeholder="Start writing your article…"
                />
              </div>
            </div>

            <aside className="space-y-6">
              <div className="bg-ivory border border-coal-900/10 p-5">
                <h3 className="font-serif text-lg mb-4">Publishing</h3>
                <Field label="Language">
                  <select
                    data-testid="art-language"
                    value={form.language}
                    onChange={(e) => set("language", e.target.value)}
                    className={inputCls}
                  >
                    {LANGS.map((l) => (
                      <option key={l.code} value={l.code}>{l.label}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Status">
                  <select
                    data-testid="art-status"
                    value={form.status}
                    onChange={(e) => set("status", e.target.value)}
                    className={inputCls}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </Field>
                <Field label="Publication date">
                  <input
                    data-testid="art-date"
                    type="datetime-local"
                    value={
                      form.published_at
                        ? new Date(form.published_at).toISOString().slice(0, 16)
                        : ""
                    }
                    onChange={(e) => set("published_at", e.target.value ? new Date(e.target.value).toISOString() : "")}
                    className={inputCls}
                  />
                </Field>
                <Field label="Author">
                  <input
                    data-testid="art-author"
                    value={form.author || ""}
                    onChange={(e) => set("author", e.target.value)}
                    className={inputCls}
                  />
                </Field>
                <Field label="Category">
                  <input
                    data-testid="art-category"
                    value={form.category || ""}
                    onChange={(e) => set("category", e.target.value)}
                    placeholder="e.g. Career, Lifestyle"
                    className={inputCls}
                  />
                </Field>
              </div>

              <div className="bg-ivory border border-coal-900/10 p-5">
                <h3 className="font-serif text-lg mb-4">Cover Image</h3>
                {form.cover_image ? (
                  <div className="relative mb-3">
                    <img src={form.cover_image} alt={form.cover_alt || "Cover"} className="w-full aspect-[16/10] object-cover" />
                    <button
                      type="button"
                      onClick={() => set("cover_image", "")}
                      className="absolute top-2 right-2 w-7 h-7 bg-coal-900/90 hover:bg-brand-red text-white flex items-center justify-center"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="w-full aspect-[16/10] border border-dashed border-coal-900/20 hover:border-brand-red hover:bg-brand-red/5 flex flex-col items-center justify-center gap-2 text-coal-600 hover:text-brand-red mb-3"
                  >
                    <Upload size={20} />
                    <span className="text-[10px] uppercase tracking-[0.25em]">Upload cover</span>
                  </button>
                )}
                <input ref={fileRef} type="file" accept="image/*" hidden onChange={onCoverPick} />
                <Field label="Cover ALT text">
                  <input
                    data-testid="art-cover-alt"
                    value={form.cover_alt || ""}
                    onChange={(e) => set("cover_alt", e.target.value)}
                    placeholder="Describe the image for SEO / accessibility"
                    className={inputCls}
                  />
                </Field>
              </div>

              <div className="bg-ivory border border-coal-900/10 p-5">
                <h3 className="font-serif text-lg mb-4">SEO</h3>
                <Field label="Meta title">
                  <input
                    data-testid="art-meta-title"
                    value={form.meta_title || ""}
                    onChange={(e) => set("meta_title", e.target.value)}
                    placeholder="Falls back to title"
                    className={inputCls}
                    maxLength={70}
                  />
                  <span className="text-[10px] text-coal-500 mt-1 block">{(form.meta_title || "").length}/70</span>
                </Field>
                <Field label="Meta description">
                  <textarea
                    data-testid="art-meta-description"
                    rows={3}
                    value={form.meta_description || ""}
                    onChange={(e) => set("meta_description", e.target.value)}
                    placeholder="Falls back to excerpt"
                    className={`${inputCls} resize-none`}
                    maxLength={160}
                  />
                  <span className="text-[10px] text-coal-500 mt-1 block">{(form.meta_description || "").length}/160</span>
                </Field>
              </div>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}

const inputCls =
  "w-full bg-transparent border-0 border-b border-coal-900/20 focus:border-brand-red px-0 py-3 text-coal-900 placeholder-coal-500 focus:outline-none focus:ring-0 text-base";

function Field({ label, required, children }) {
  return (
    <label className="block mb-4">
      <span className="text-[10px] uppercase tracking-[0.28em] text-coal-600 mb-2 block">
        {label} {required && <span className="text-brand-red">*</span>}
      </span>
      {children}
    </label>
  );
}

function ArticlePreview({ article }) {
  return (
    <article className="max-w-3xl mx-auto bg-ivory p-8 lg:p-12 border border-coal-900/10">
      {article.category && (
        <div className="text-[10px] uppercase tracking-[0.28em] text-brand-red mb-4">{article.category}</div>
      )}
      <h1 className="headline text-4xl sm:text-5xl text-coal-900 mb-6">{article.title || "Untitled"}</h1>
      {article.excerpt && <p className="text-coal-700 text-lg leading-relaxed mb-6">{article.excerpt}</p>}
      <div className="text-sm text-coal-600 mb-8 pb-6 border-b border-coal-900/10">
        {article.author && <span>{article.author}</span>}
        {article.published_at && (
          <span className="ml-4">{new Date(article.published_at).toLocaleDateString()}</span>
        )}
      </div>
      {article.cover_image && (
        <img src={article.cover_image} alt={article.cover_alt || article.title} className="w-full mb-8" />
      )}
      <div
        className="prose prose-lg max-w-none prose-headings:font-serif prose-a:text-brand-red prose-blockquote:border-brand-red"
        dangerouslySetInnerHTML={{ __html: article.content_html || "<p><em>No content yet.</em></p>" }}
      />
    </article>
  );
}
