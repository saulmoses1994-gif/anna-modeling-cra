import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient } from "../lib/api";
import { toast } from "sonner";
import { Plus, Edit2, Trash2, Eye, ArrowLeft } from "lucide-react";

const LANGS = [
  { code: "de", label: "DE" },
  { code: "en", label: "EN" },
  { code: "ru", label: "RU" },
  { code: "es", label: "ES" },
  { code: "pt", label: "PT" },
  { code: "pl", label: "PL" },
];

const STATUS_COLORS = {
  draft: "bg-white/5 text-coal-600 border-coal-900/20",
  published: "bg-emerald-500/10 text-emerald-700 border-emerald-500/40",
};

export default function AdminArticleList() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [langFilter, setLangFilter] = useState("");

  const fetchArticles = () => {
    setLoading(true);
    apiClient
      .get("/admin/articles", { params: langFilter ? { language: langFilter } : {} })
      .then((r) => setArticles(r.data))
      .catch(() => toast.error("Failed to load articles"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchArticles();
  }, [langFilter]);

  const del = async (id, title) => {
    if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) return;
    try {
      await apiClient.delete(`/admin/articles/${id}`);
      toast.success("Article deleted");
      fetchArticles();
    } catch {
      toast.error("Delete failed");
    }
  };

  return (
    <div className="min-h-screen bg-cream-50 text-coal-900">
      <header className="border-b border-coal-900/10 bg-ivory sticky top-0 z-30">
        <div className="px-6 lg:px-10 h-16 flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center gap-4">
            <Link
              to="/admin"
              className="flex items-center gap-2 text-coal-700 hover:text-coal-900 text-xs uppercase tracking-[0.22em]"
            >
              <ArrowLeft size={14} /> Dashboard
            </Link>
            <span className="text-coal-400">|</span>
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-xl text-coal-900">Anna</span>
              <span className="font-serif text-xl text-brand-red italic">Modeling</span>
              <span className="ml-2 text-[10px] uppercase tracking-[0.3em] text-coal-600">Articles</span>
            </div>
          </div>
          <Link
            to="/admin/articles/new"
            data-testid="new-article-btn"
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-red hover:bg-brand-redBright text-white text-xs uppercase tracking-[0.24em] font-semibold transition-all"
          >
            <Plus size={14} /> New Article
          </Link>
        </div>
      </header>

      <main className="px-6 lg:px-10 py-10 max-w-7xl mx-auto">
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <span className="text-[10px] uppercase tracking-[0.28em] text-coal-600 mr-2">Language:</span>
          <button
            onClick={() => setLangFilter("")}
            className={`px-3 py-1.5 text-xs uppercase tracking-[0.2em] border ${
              langFilter === ""
                ? "bg-coal-900 text-cream-50 border-coal-900"
                : "bg-ivory text-coal-700 border-coal-900/15"
            }`}
          >
            All
          </button>
          {LANGS.map((l) => (
            <button
              key={l.code}
              onClick={() => setLangFilter(l.code)}
              className={`px-3 py-1.5 text-xs uppercase tracking-[0.2em] border ${
                langFilter === l.code
                  ? "bg-coal-900 text-cream-50 border-coal-900"
                  : "bg-ivory text-coal-700 border-coal-900/15"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>

        <div className="border border-coal-900/10 bg-ivory overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-cream-100 text-[10px] uppercase tracking-[0.25em] text-coal-600">
              <tr>
                <th className="text-left px-6 py-4">Title</th>
                <th className="text-left px-6 py-4">Lang</th>
                <th className="text-left px-6 py-4">Status</th>
                <th className="text-left px-6 py-4">Published</th>
                <th className="text-left px-6 py-4">Category</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="text-center py-16 text-coal-500">Loading…</td></tr>
              ) : articles.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-16 text-coal-500">No articles yet.</td></tr>
              ) : (
                articles.map((a) => (
                  <tr key={a.id} className="border-t border-coal-900/8 hover:bg-cream-100/60">
                    <td className="px-6 py-4 text-coal-900">
                      <div className="font-serif text-base">{a.title}</div>
                      <div className="text-[11px] text-coal-600 mt-0.5">/{a.slug}</div>
                    </td>
                    <td className="px-6 py-4 text-coal-700 uppercase">{a.language}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 text-[10px] uppercase tracking-[0.25em] border ${STATUS_COLORS[a.status]}`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-coal-600">
                      {a.published_at ? new Date(a.published_at).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-6 py-4 text-coal-600">{a.category || "—"}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 justify-end">
                        {a.status === "published" && (
                          <a
                            href={`/blog/${a.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="View live"
                            className="p-2 text-coal-600 hover:text-brand-red"
                          >
                            <Eye size={15} />
                          </a>
                        )}
                        <Link
                          to={`/admin/articles/${a.id}`}
                          title="Edit"
                          className="p-2 text-coal-600 hover:text-brand-red"
                        >
                          <Edit2 size={15} />
                        </Link>
                        <button
                          onClick={() => del(a.id, a.title)}
                          title="Delete"
                          className="p-2 text-coal-600 hover:text-brand-red"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
