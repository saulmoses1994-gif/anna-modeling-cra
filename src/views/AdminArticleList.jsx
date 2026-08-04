"use client";

import React, { useEffect, useState } from "react";
import { Link } from "@/src/lib/router-shim";
import { apiClient } from "@/src/lib/api";
import { toast } from "sonner";
import { Plus, Edit2, Trash2, Eye, ArrowLeft, Copy, CheckCircle2, XCircle, Search } from "lucide-react";

const STATUS = { draft: "bg-white/5 text-coal-600 border-coal-900/20", published: "bg-emerald-500/10 text-emerald-700 border-emerald-500/40", scheduled: "bg-blue-500/10 text-blue-700 border-blue-500/40", archived: "bg-coal-500/10 text-coal-500 border-coal-500/30" };

export default function AdminArticleList() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");

  const fetchAll = () => {
    setLoading(true);
    const params = {}; if (status) params.status = status; if (q) params.q = q;
    apiClient.get("/admin/blog/articles", { params })
      .then((r) => setArticles(r.data))
      .catch(() => toast.error("Failed to load"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, [status]);
  useEffect(() => { const t = setTimeout(fetchAll, 350); return () => clearTimeout(t); }, [q]);

  const del = async (id, title) => {
    if (!window.confirm(`Delete "${title}"?`)) return;
    try { await apiClient.delete(`/admin/blog/articles/${id}`); toast.success("Deleted"); fetchAll(); } catch { toast.error("Delete failed"); }
  };
  const dup = async (id) => {
    try { const r = await apiClient.post(`/admin/blog/articles/${id}/duplicate`); toast.success("Duplicated"); window.location.href = `/admin/articles/${r.data.id}`; } catch { toast.error("Duplicate failed"); }
  };

  return (
    <div className="min-h-screen bg-cream-50 text-coal-900">
      <header className="border-b border-coal-900/10 bg-ivory sticky top-0 z-30">
        <div className="px-6 lg:px-10 h-16 flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center gap-4">
            <Link to="/admin" className="flex items-center gap-2 text-coal-700 hover:text-coal-900 text-xs uppercase tracking-[0.22em]"><ArrowLeft size={14} /> Dashboard</Link>
            <span className="text-coal-400">|</span>
            <div className="flex items-baseline gap-2"><span className="font-serif text-xl">Anna</span><span className="font-serif text-xl text-brand-red italic">Modeling</span><span className="ml-2 text-[10px] uppercase tracking-[0.3em] text-coal-600">Blog CMS</span></div>
          </div>
          <Link to="/admin/articles/new" data-testid="new-article-btn" className="inline-flex items-center gap-2 px-4 py-2 bg-brand-red hover:bg-brand-redBright text-white text-xs uppercase tracking-[0.24em] font-semibold"><Plus size={14} /> New Article</Link>
        </div>
      </header>

      <main className="px-6 lg:px-10 py-8 max-w-7xl mx-auto">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 border border-coal-900/15 px-3 py-2 bg-ivory flex-1 min-w-[200px] max-w-md">
            <Search size={14} className="text-coal-500" />
            <input placeholder="Search title or slug…" value={q} onChange={(e) => setQ(e.target.value)} className="bg-transparent flex-1 focus:outline-none text-sm" />
          </div>
          <div className="flex gap-1">
            {["", "draft", "scheduled", "published", "archived"].map((s) => (
              <button key={s || "all"} onClick={() => setStatus(s)}
                className={`px-3 py-2 text-xs uppercase tracking-[0.2em] border ${status === s ? "bg-coal-900 text-cream-50 border-coal-900" : "bg-ivory text-coal-700 border-coal-900/15"}`}>
                {s || "All"}
              </button>
            ))}
          </div>
        </div>

        <div className="border border-coal-900/10 bg-ivory overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-cream-100 text-[10px] uppercase tracking-[0.25em] text-coal-600">
              <tr>
                <th className="text-left px-5 py-4">Title</th>
                <th className="text-left px-4 py-4">DE / EN</th>
                <th className="text-left px-4 py-4">Words</th>
                <th className="text-left px-4 py-4">Status</th>
                <th className="text-left px-4 py-4">Published</th>
                <th className="text-left px-4 py-4">Updated</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={7} className="text-center py-16 text-coal-500">Loading…</td></tr>
                : articles.length === 0 ? <tr><td colSpan={7} className="text-center py-16 text-coal-500">No articles.</td></tr>
                : articles.map((a) => {
                    const de = a.de || {}, en = a.en || {};
                    const title = de.title || en.title || "(untitled)";
                    return (
                      <tr key={a.id} className="border-t border-coal-900/8 hover:bg-cream-100/60">
                        <td className="px-5 py-4">
                          <div className="font-serif">{title}</div>
                          <div className="text-[11px] text-coal-600">{de.slug && `/blog/${de.slug}`}{de.slug && en.slug && "  ·  "}{en.slug && `/en/blog/${en.slug}`}</div>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <div className="flex items-center gap-2">
                            {a.completeness?.de ? <CheckCircle2 size={13} className="text-emerald-600" /> : <XCircle size={13} className="text-amber-600" />} DE
                          </div>
                          <div className="flex items-center gap-2">
                            {a.completeness?.en ? <CheckCircle2 size={13} className="text-emerald-600" /> : <XCircle size={13} className="text-amber-600" />} EN
                          </div>
                        </td>
                        <td className="px-4 py-4 text-coal-700 text-xs">DE {a.word_count_de || 0}<br />EN {a.word_count_en || 0}</td>
                        <td className="px-4 py-4"><span className={`px-2 py-1 text-[10px] uppercase tracking-[0.25em] border ${STATUS[a.status] || ""}`}>{a.status}</span></td>
                        <td className="px-4 py-4 text-coal-600 text-xs">{a.published_at ? new Date(a.published_at).toLocaleDateString() : "—"}</td>
                        <td className="px-4 py-4 text-coal-600 text-xs">{a.updated_at ? new Date(a.updated_at).toLocaleDateString() : "—"}</td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-1 justify-end">
                            {a.status === "published" && de.slug && <a href={`/blog/${de.slug}`} target="_blank" rel="noopener noreferrer" title="View DE" className="p-2 text-coal-600 hover:text-brand-red"><Eye size={15} /></a>}
                            <Link to={`/admin/articles/${a.id}`} title="Edit" className="p-2 text-coal-600 hover:text-brand-red"><Edit2 size={15} /></Link>
                            <button onClick={() => dup(a.id)} title="Duplicate" className="p-2 text-coal-600 hover:text-brand-red"><Copy size={15} /></button>
                            <button onClick={() => del(a.id, title)} title="Delete" className="p-2 text-coal-600 hover:text-brand-red"><Trash2 size={15} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
