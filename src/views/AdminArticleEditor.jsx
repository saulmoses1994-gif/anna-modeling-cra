"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "@/src/lib/router-shim";
import { apiClient, formatApiErrorDetail } from "@/src/lib/api";
import { toast } from "sonner";
import { ArrowLeft, Eye, Save, Upload, X, Plus, Trash2, ArrowUp, ArrowDown, AlertTriangle, CheckCircle2, Link2, History, RotateCcw, Clock, GitCompare } from "lucide-react";
import RichTextEditor from "@/src/components/RichTextEditor";
import { diffWordsWithSpace, diffChars } from "diff";

function toSlug(s) {
  return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 90);
}
function wordCount(html) { return (html || "").replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length; }
function headingIssues(html) {
  const issues = [];
  const doc = new DOMParser().parseFromString(`<div>${html || ""}</div>`, "text/html");
  const hs = Array.from(doc.querySelectorAll("h1,h2,h3,h4,h5,h6"));
  if (hs.some((h) => h.tagName === "H1")) issues.push("Content contains H1 (only H2/H3 allowed).");
  let prevLevel = 1;
  for (const h of hs) {
    const lvl = parseInt(h.tagName[1], 10);
    if (!h.textContent.trim()) issues.push(`Empty ${h.tagName}.`);
    if (h.textContent.length > 140) issues.push(`Very long ${h.tagName}.`);
    if (lvl - prevLevel > 1) issues.push(`Heading level jump (H${prevLevel}→H${lvl}).`);
    prevLevel = lvl;
  }
  return issues;
}
function countLinks(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ""}</div>`, "text/html");
  const anchors = Array.from(doc.querySelectorAll("a"));
  return { internal: anchors.filter((a) => a.getAttribute("href")?.startsWith("/") || (a.getAttribute("href") || "").includes(window.location.host)).length, external: anchors.filter((a) => /^https?:/.test(a.getAttribute("href") || "")).length };
}

const emptyLC = { title: "", slug: "", h1: "", excerpt: "", content_html: "", meta_title: "", meta_description: "", og_title: "", og_description: "", cover_alt: "", category: "", tags: [] };
const initial = { de: { ...emptyLC }, en: { ...emptyLC }, cover_image: "", og_image: "", author: "Anna Modeling", status: "draft", index_flag: true, follow_flag: true, published_at: "", scheduled_at: "", unpublish_at: "", featured: false, faqs: [] };

// Convert an ISO string to the value expected by <input type="datetime-local"> (yyyy-MM-ddThh:mm in local time).
function isoToLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function localInputToIso(v) {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

// Strip HTML tags to a readable plain-text string for content diffs.
function htmlToText(html) {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  // Preserve paragraph breaks
  doc.querySelectorAll("p,h1,h2,h3,h4,h5,h6,li,blockquote,br").forEach((el) => {
    el.appendChild(doc.createTextNode("\n"));
  });
  return (doc.body.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
}

const DIFF_FIELDS = [
  { key: "status", label: "Status", get: (a) => a?.status || "" },
  { key: "de.title", label: "DE · Title", get: (a) => (a?.de || {}).title || "" },
  { key: "de.slug", label: "DE · Slug", get: (a) => (a?.de || {}).slug || "" },
  { key: "de.excerpt", label: "DE · Excerpt", get: (a) => (a?.de || {}).excerpt || "" },
  { key: "de.meta_title", label: "DE · Meta Title", get: (a) => (a?.de || {}).meta_title || "" },
  { key: "de.meta_description", label: "DE · Meta Description", get: (a) => (a?.de || {}).meta_description || "" },
  { key: "de.content_html", label: "DE · Content", get: (a) => htmlToText((a?.de || {}).content_html), long: true },
  { key: "en.title", label: "EN · Title", get: (a) => (a?.en || {}).title || "" },
  { key: "en.slug", label: "EN · Slug", get: (a) => (a?.en || {}).slug || "" },
  { key: "en.excerpt", label: "EN · Excerpt", get: (a) => (a?.en || {}).excerpt || "" },
  { key: "en.meta_title", label: "EN · Meta Title", get: (a) => (a?.en || {}).meta_title || "" },
  { key: "en.meta_description", label: "EN · Meta Description", get: (a) => (a?.en || {}).meta_description || "" },
  { key: "en.content_html", label: "EN · Content", get: (a) => htmlToText((a?.en || {}).content_html), long: true },
];

function computeArticleDiffs(older, newer) {
  return DIFF_FIELDS.map((f) => {
    const a = f.get(older);
    const b = f.get(newer);
    if (a === b) return null;
    const parts = f.long ? diffWordsWithSpace(a, b) : diffChars(a, b);
    return { field: f.label, key: f.key, parts, unchanged: false };
  }).filter(Boolean);
}

export default function AdminArticleEditor() {
  const { id } = useParams();
  const isNew = !id || id === "new";
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [activeLang, setActiveLang] = useState("de");
  const [slugTouched, setSlugTouched] = useState({ de: false, en: false });
  const [linkPicker, setLinkPicker] = useState(null); // {articles:[], landmarks:[]}
  const [historyOpen, setHistoryOpen] = useState(false);
  const [revisions, setRevisions] = useState([]);
  const [revisionsLoading, setRevisionsLoading] = useState(false);
  const [restoringId, setRestoringId] = useState(null);
  const [compareSel, setCompareSel] = useState([]); // array of at most 2 revision ids
  const [diffModal, setDiffModal] = useState(null); // { a: revisionA, b: revisionB, diffs: [...] }
  const fileRef = useRef(null);

  // ---------- unsaved-changes protection ----------
  const draftKey = `anna_editor_draft_${id || "new"}`;
  const lastSavedJsonRef = useRef(""); // stringified snapshot of last server-confirmed save
  const hasLoadedRef = useRef(false);  // becomes true only after initial load completes
  const [pendingRestore, setPendingRestore] = useState(null); // { form, savedAt } — a localStorage snapshot that is newer than server load
  const [isDirty, setIsDirty] = useState(false);

  // Load: after server responds, compare against any localStorage snapshot from a previous session.
  useEffect(() => {
    if (isNew) {
      // For new articles, offer restore of any stashed unsaved-new draft.
      try {
        const raw = typeof window !== "undefined" ? window.localStorage.getItem(draftKey) : null;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.form) setPendingRestore(parsed);
        }
      } catch { /* ignore */ }
      lastSavedJsonRef.current = JSON.stringify(form);
      hasLoadedRef.current = true;
      return;
    }
    setLoading(true);
    apiClient.get(`/admin/blog/articles/${id}`).then((r) => {
      const merged = { ...initial, ...r.data, de: { ...emptyLC, ...(r.data.de || {}) }, en: { ...emptyLC, ...(r.data.en || {}) } };
      setForm(merged);
      setSlugTouched({ de: !!(r.data.de?.slug), en: !!(r.data.en?.slug) });
      lastSavedJsonRef.current = JSON.stringify(merged);
      // Check for a stashed localStorage snapshot that is newer than this server load.
      try {
        const raw = window.localStorage.getItem(draftKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          const serverUpdatedAt = new Date(merged.updated_at || 0).getTime();
          if (parsed && parsed.form && parsed.savedAt && parsed.savedAt > serverUpdatedAt) {
            setPendingRestore(parsed);
          } else {
            // Stashed snapshot is older than the server — safe to clear.
            window.localStorage.removeItem(draftKey);
          }
        }
      } catch { /* ignore */ }
      // Flip the load flag AFTER localStorage inspection so the dirty-tracker
      // effect that fires on the setForm(merged) tick above is skipped and
      // does NOT overwrite the snapshot with the fresh server load.
      hasLoadedRef.current = true;
    }).catch(() => toast.error("Failed to load")).finally(() => setLoading(false));
  }, [id, isNew, draftKey]);

  // Every form change → stash to localStorage + flip dirty flag if different from last save.
  // Only after the initial server load — otherwise the initial empty form would
  // overwrite a valid snapshot on the very first render.
  useEffect(() => {
    if (!hasLoadedRef.current) return;
    const currentJson = JSON.stringify(form);
    const dirty = currentJson !== lastSavedJsonRef.current;
    setIsDirty(dirty);
    if (typeof window === "undefined") return;
    if (dirty) {
      try {
        window.localStorage.setItem(draftKey, JSON.stringify({ form, savedAt: Date.now() }));
      } catch { /* quota — ignore */ }
    }
  }, [form, draftKey]);

  // Warn the user before they navigate away with unsaved changes.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = (e) => {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = "You have unsaved changes — leave anyway?";
      return e.returnValue;
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const applyPendingRestore = () => {
    if (!pendingRestore) return;
    // Suppress the next dirty-tracker write so the restore doesn't immediately
    // re-stash to localStorage in the same tick.
    hasLoadedRef.current = false;
    setForm(pendingRestore.form);
    setPendingRestore(null);
    // Re-enable auto-save on the next tick, using the just-restored form as
    // the new "unsaved" baseline (leave lastSavedJsonRef pointing at the
    // server load so the pill correctly reads "Unsaved" until the user hits Save).
    setTimeout(() => { hasLoadedRef.current = true; setIsDirty(true); }, 0);
    toast.success("Restored unsaved changes from your last session.");
  };
  const discardPendingRestore = () => {
    setPendingRestore(null);
    if (typeof window !== "undefined") window.localStorage.removeItem(draftKey);
    toast.info("Unsaved snapshot discarded.");
  };

  const setLC = (lang, k, v) => setForm((f) => ({ ...f, [lang]: { ...f[lang], [k]: v } }));
  const setTop = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const onTitleChange = (lang, v) => {
    setForm((f) => ({
      ...f,
      [lang]: { ...f[lang], title: v, slug: slugTouched[lang] ? f[lang].slug : toSlug(v) },
    }));
  };

  const onCoverPick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) return toast.error("Cover image must be under 2 MB");
    const reader = new FileReader();
    reader.onload = () => setTop("cover_image", reader.result);
    reader.readAsDataURL(file);
    if (fileRef.current) fileRef.current.value = "";
  };

  // FAQ ops
  const addFaq = () => setTop("faqs", [...form.faqs, { q_de: "", a_de: "", q_en: "", a_en: "" }]);
  const rmFaq = (i) => setTop("faqs", form.faqs.filter((_, idx) => idx !== i));
  const setFaq = (i, k, v) => setTop("faqs", form.faqs.map((f, idx) => idx === i ? { ...f, [k]: v } : f));
  const moveFaq = (i, dir) => {
    const arr = [...form.faqs]; const j = i + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]]; setTop("faqs", arr);
  };

  const validate = useMemo(() => {
    const errors = []; const warnings = [];
    for (const lang of ["de", "en"]) {
      const lc = form[lang]; const label = lang.toUpperCase();
      const hasAny = lc.title || lc.slug || lc.content_html;
      if (!hasAny) { warnings.push(`${label}: language version is empty (draft-only).`); continue; }
      if (!lc.title) errors.push(`${label}: title required.`);
      if (!lc.slug) errors.push(`${label}: slug required.`);
      if (!lc.content_html) errors.push(`${label}: content required.`);
      if (!lc.excerpt) warnings.push(`${label}: excerpt missing.`);
      if (!lc.meta_title) warnings.push(`${label}: meta title missing.`);
      if (!lc.meta_description) warnings.push(`${label}: meta description missing.`);
      if (lc.meta_title && (lc.meta_title.length < 20 || lc.meta_title.length > 70)) warnings.push(`${label}: meta title should be 20–70 chars (${lc.meta_title.length}).`);
      if (lc.meta_description && (lc.meta_description.length < 50 || lc.meta_description.length > 160)) warnings.push(`${label}: meta description should be 50–160 chars (${lc.meta_description.length}).`);
      if (!lc.cover_alt && form.cover_image) warnings.push(`${label}: cover image ALT text missing.`);
      const wc = wordCount(lc.content_html);
      if (wc > 0 && wc < 300) warnings.push(`${label}: low word count (${wc}). Aim ≥ 600 for SEO.`);
      const hi = headingIssues(lc.content_html);
      hi.forEach((m) => warnings.push(`${label}: ${m}`));
      const lk = countLinks(lc.content_html);
      if (lc.content_html && lk.internal === 0) warnings.push(`${label}: no internal links.`);
    }
    return { errors, warnings };
  }, [form]);

  const openLinkPicker = async (lang) => {
    try {
      const r = await apiClient.get("/admin/blog/internal-links", { params: { lang } });
      setLinkPicker({ ...r.data, lang });
    } catch { toast.error("Failed to load link suggestions"); }
  };

  const insertLink = (url, anchor) => {
    setLC(activeLang, "content_html", (form[activeLang].content_html || "") + `\n<p><a href="${url}">${anchor}</a></p>`);
    setLinkPicker(null);
    toast.success("Link appended. Move it into place inside the editor.");
  };

  const insertCta = (kind) => {
    const map = {
      apply: { de: "Jetzt bewerben", en: "Apply now", url: "/#apply" },
      recruiter: { de: "Sprechen Sie mit unserer Recruiterin", en: "Contact our recruiter", url: "/#apply" },
      conditions: { de: "Arbeitsbedingungen ansehen", en: "Learn about working conditions", url: "/#vision" },
    };
    const c = map[kind];
    const label = c[activeLang];
    const html = `\n<p><a class="cta-button" href="${c.url}" style="display:inline-block;padding:14px 28px;background:#B30016;color:#fff;text-decoration:none;text-transform:uppercase;letter-spacing:0.28em;font-size:12px;font-weight:600;">${label}</a></p>\n`;
    setLC(activeLang, "content_html", (form[activeLang].content_html || "") + html);
  };

  const save = async (statusOverride) => {
    if (validate.errors.length > 0) { toast.error(validate.errors[0]); return; }
    setSaving(true);
    const payload = { ...form };
    if (statusOverride) payload.status = statusOverride;
    if (payload.status === "scheduled" && !payload.scheduled_at) {
      setSaving(false);
      toast.error("Set an Auto-publish date/time before scheduling.");
      return;
    }
    if (payload.status === "scheduled" && new Date(payload.scheduled_at).getTime() <= Date.now()) {
      // Warn but do not block — the scheduler will just publish it on the next tick.
      toast.info("Scheduled time is in the past — the next scheduler tick will publish it.");
    }
    try {
      if (isNew) {
        const r = await apiClient.post("/admin/blog/articles", payload);
        toast.success(payload.status === "published" ? "Published" : "Saved");
        // Clear the "new" localStorage snapshot before navigating away.
        if (typeof window !== "undefined") window.localStorage.removeItem(draftKey);
        navigate(`/admin/articles/${r.data.id}`);
      } else {
        await apiClient.put(`/admin/blog/articles/${id}`, payload);
        setForm((f) => ({ ...f, status: payload.status }));
        // Persist the just-saved snapshot as the new baseline.
        lastSavedJsonRef.current = JSON.stringify({ ...payload, status: payload.status });
        setIsDirty(false);
        if (typeof window !== "undefined") window.localStorage.removeItem(draftKey);
        toast.success(payload.status === "published" ? "Updated & live" : "Saved");
      }
    } catch (err) {
      toast.error(formatApiErrorDetail(err.response?.data?.detail) || "Save failed");
    } finally { setSaving(false); }
  };

  const openHistory = async () => {
    if (isNew) { toast.error("Save the article first to enable history."); return; }
    setHistoryOpen(true);
    setRevisionsLoading(true);
    try {
      const r = await apiClient.get(`/admin/blog/articles/${id}/revisions`);
      setRevisions(r.data || []);
    } catch {
      toast.error("Failed to load revision history");
    } finally { setRevisionsLoading(false); }
  };

  const restoreRevision = async (revisionId) => {
    if (!window.confirm("Restore this revision? The current version will be saved automatically as a pre-restore snapshot so you can undo.")) return;
    setRestoringId(revisionId);
    try {
      await apiClient.post(`/admin/blog/articles/${id}/revisions/${revisionId}/restore`);
      toast.success("Revision restored");
      // Reload article + revisions
      const [art, revs] = await Promise.all([
        apiClient.get(`/admin/blog/articles/${id}`),
        apiClient.get(`/admin/blog/articles/${id}/revisions`),
      ]);
      setForm({ ...initial, ...art.data, de: { ...emptyLC, ...(art.data.de || {}) }, en: { ...emptyLC, ...(art.data.en || {}) } });
      setSlugTouched({ de: !!(art.data.de?.slug), en: !!(art.data.en?.slug) });
      setRevisions(revs.data || []);
    } catch (err) {
      toast.error(formatApiErrorDetail(err.response?.data?.detail) || "Restore failed");
    } finally { setRestoringId(null); }
  };

  const toggleCompare = (rid) => {
    setCompareSel((prev) => {
      if (prev.includes(rid)) return prev.filter((x) => x !== rid);
      if (prev.length === 2) return [prev[1], rid]; // FIFO: drop oldest, add newest
      return [...prev, rid];
    });
  };

  const openDiff = async () => {
    if (compareSel.length !== 2) return;
    try {
      const [ra, rb] = await Promise.all(
        compareSel.map((rid) => apiClient.get(`/admin/blog/articles/${id}/revisions/${rid}`).then((r) => r.data)),
      );
      // Chronological order: older on the left
      const [older, newer] = new Date(ra.created_at) < new Date(rb.created_at) ? [ra, rb] : [rb, ra];
      setDiffModal({ older, newer, diffs: computeArticleDiffs(older.snapshot, newer.snapshot) });
    } catch {
      toast.error("Failed to load revisions to compare");
    }
  };

  const openPreview = async () => {
    try {
      if (isNew) { toast.error("Save the article first, then generate a preview."); return; }
      const r = await apiClient.post(`/admin/blog/preview-token/${id}`);
      const url = `/${activeLang === "de" ? "" : "en/"}blog/${form[activeLang].slug || "preview"}?preview=${r.data.token}`;
      window.open(url, "_blank");
    } catch { toast.error("Could not generate preview"); }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-cream-50 text-coal-600">Loading…</div>;

  const lc = form[activeLang];

  return (
    <div className="min-h-screen bg-cream-50 text-coal-900">
      <header className="border-b border-coal-900/10 bg-ivory sticky top-0 z-30">
        <div className="px-6 lg:px-10 h-16 flex items-center justify-between max-w-7xl mx-auto gap-4">
          <Link to="/admin/articles" className="flex items-center gap-2 text-coal-700 hover:text-coal-900 text-xs uppercase tracking-[0.22em]"><ArrowLeft size={14} /> Articles</Link>
          <div className="flex items-center gap-3">
            <span
              data-testid="save-status-pill"
              className={`hidden md:inline-flex items-center gap-1.5 px-2 py-1 text-[10px] uppercase tracking-[0.22em] border ${
                saving
                  ? "bg-amber-50 text-amber-800 border-amber-300"
                  : isDirty
                    ? "bg-orange-50 text-orange-800 border-orange-300"
                    : "bg-emerald-50 text-emerald-700 border-emerald-300"
              }`}
              title={saving ? "Saving…" : isDirty ? "Local backup kept — click Draft or Publish to save to server" : "All changes saved"}
            >
              {saving ? "Saving…" : isDirty ? "Unsaved" : "Saved"}
            </span>
            <div className="flex border border-coal-900/15">
              {["de", "en"].map((l) => (
                <button key={l} onClick={() => setActiveLang(l)} data-testid={`lang-tab-${l}`}
                  className={`px-4 py-2 text-xs uppercase tracking-[0.22em] ${activeLang === l ? "bg-coal-900 text-cream-50" : "bg-ivory text-coal-800 hover:text-brand-red"}`}>
                  {l.toUpperCase()} {form[l].title ? <CheckCircle2 size={11} className="inline ml-1 text-emerald-500" /> : null}
                </button>
              ))}
            </div>
            <button onClick={() => setPreview((p) => !p)} className={`inline-flex items-center gap-2 px-3 py-2 border text-xs uppercase tracking-[0.22em] ${preview ? "bg-coal-900 text-cream-50 border-coal-900" : "bg-ivory text-coal-800 border-coal-900/15 hover:border-brand-red"}`}><Eye size={13} /> {preview ? "Edit" : "Preview"}</button>
            <button onClick={openPreview} className="inline-flex items-center gap-2 px-3 py-2 border border-coal-900/15 bg-ivory text-coal-800 hover:border-brand-red text-xs uppercase tracking-[0.22em]"><Link2 size={13} /> Live</button>
            <button
              onClick={openHistory}
              data-testid="history-btn"
              disabled={isNew}
              title={isNew ? "Save the article first" : "View revision history"}
              className="inline-flex items-center gap-2 px-3 py-2 border border-coal-900/15 bg-ivory text-coal-800 hover:border-brand-red text-xs uppercase tracking-[0.22em] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <History size={13} /> History
            </button>
            <button disabled={saving} onClick={() => save("draft")} className="inline-flex items-center gap-2 px-3 py-2 border border-coal-900/15 bg-ivory text-coal-800 hover:border-brand-red text-xs uppercase tracking-[0.22em] disabled:opacity-50"><Save size={13} /> Draft</button>
            <button
              disabled={saving}
              onClick={() => save("scheduled")}
              data-testid="schedule-btn"
              title="Publish automatically at Auto-publish date/time"
              className="inline-flex items-center gap-2 px-3 py-2 border border-coal-900/15 bg-ivory text-coal-800 hover:border-brand-red text-xs uppercase tracking-[0.22em] disabled:opacity-50"
            >
              <Clock size={13} /> Schedule
            </button>
            <button disabled={saving} onClick={() => save("published")} data-testid="publish-btn" className="inline-flex items-center gap-2 px-4 py-2 bg-brand-red hover:bg-brand-redBright text-white text-xs uppercase tracking-[0.22em] font-semibold disabled:opacity-50">
              {form.status === "published" && !isNew ? "Update Live" : "Publish"}
            </button>
          </div>
        </div>
      </header>

      <main className="px-6 lg:px-10 py-8 max-w-7xl mx-auto">
        {pendingRestore && (
          <div
            data-testid="unsaved-restore-banner"
            className="mb-6 border-2 border-amber-400 bg-amber-50 px-5 py-4 flex flex-wrap items-center gap-4"
          >
            <div className="flex-1 min-w-[240px]">
              <div className="text-[10px] uppercase tracking-[0.28em] text-amber-800 font-semibold mb-1">
                Unsaved changes found
              </div>
              <div className="text-sm text-amber-900">
                You have local changes from your previous session (saved{" "}
                {new Date(pendingRestore.savedAt).toLocaleString()}) that were never
                sent to the server. Restore them, or keep the current server version.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={applyPendingRestore}
                data-testid="restore-unsaved-btn"
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs uppercase tracking-[0.22em] font-semibold"
              >
                Restore
              </button>
              <button
                onClick={discardPendingRestore}
                data-testid="discard-unsaved-btn"
                className="px-4 py-2 border border-amber-500 text-amber-800 hover:bg-amber-100 text-xs uppercase tracking-[0.22em]"
              >
                Discard
              </button>
            </div>
          </div>
        )}
        {(validate.errors.length > 0 || validate.warnings.length > 0) && (
          <div className="mb-6 border border-coal-900/10 bg-ivory p-4">
            <div className="text-[10px] uppercase tracking-[0.28em] text-coal-600 mb-3 flex items-center gap-2"><AlertTriangle size={12} /> SEO Validation</div>
            {validate.errors.map((e, i) => <div key={`e${i}`} className="text-sm text-brand-red">⛔ {e}</div>)}
            {validate.warnings.map((w, i) => <div key={`w${i}`} className="text-sm text-amber-700">⚠ {w}</div>)}
            {validate.errors.length === 0 && validate.warnings.length === 0 && <div className="text-sm text-emerald-700">✓ All checks passed</div>}
          </div>
        )}

        <form onSubmit={(e) => e.preventDefault()} className="grid lg:grid-cols-[1fr_320px] gap-6">
          <div className="space-y-5">
            <Field label={`Title (${activeLang.toUpperCase()})`} required>
              <input value={lc.title} onChange={(e) => onTitleChange(activeLang, e.target.value)} className={inputCls} data-testid={`title-${activeLang}`} />
            </Field>
            <Field label={`Slug (${activeLang.toUpperCase()})`} required>
              <div className="flex items-center border-b border-coal-900/20 focus-within:border-brand-red">
                <span className="text-coal-600 pr-2 text-sm">{activeLang === "de" ? "/blog/" : "/en/blog/"}</span>
                <input value={lc.slug} onChange={(e) => { setSlugTouched((s) => ({ ...s, [activeLang]: true })); setLC(activeLang, "slug", toSlug(e.target.value)); }} className="flex-1 bg-transparent py-3 focus:outline-none" data-testid={`slug-${activeLang}`} />
              </div>
            </Field>
            <Field label={`H1 (${activeLang.toUpperCase()}) — falls back to title`}>
              <input value={lc.h1} onChange={(e) => setLC(activeLang, "h1", e.target.value)} className={inputCls} />
            </Field>
            <Field label={`Excerpt (${activeLang.toUpperCase()})`}>
              <textarea rows={3} value={lc.excerpt} onChange={(e) => setLC(activeLang, "excerpt", e.target.value)} className={`${inputCls} resize-none`} />
            </Field>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] uppercase tracking-[0.28em] text-coal-600">Content ({activeLang.toUpperCase()}) <span className="text-brand-red">*</span></span>
                <div className="flex gap-2 flex-wrap">
                  <button type="button" onClick={() => openLinkPicker(activeLang)} className="text-[10px] uppercase tracking-[0.24em] text-brand-red hover:underline">+ Internal Link</button>
                  <button type="button" onClick={() => insertCta("apply")} className="text-[10px] uppercase tracking-[0.24em] text-brand-red hover:underline">+ CTA: Apply</button>
                  <button type="button" onClick={() => insertCta("recruiter")} className="text-[10px] uppercase tracking-[0.24em] text-brand-red hover:underline">+ CTA: Recruiter</button>
                  <button type="button" onClick={() => insertCta("conditions")} className="text-[10px] uppercase tracking-[0.24em] text-brand-red hover:underline">+ CTA: Conditions</button>
                </div>
              </div>
              <RichTextEditor value={lc.content_html} onChange={(html) => setLC(activeLang, "content_html", html)} placeholder="Start writing your article… (H2 & H3 only; no H1 in body)" />
              <div className="mt-2 text-xs text-coal-600">Words: {wordCount(lc.content_html)}</div>
            </div>

            <div className="bg-ivory border border-coal-900/10 p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-serif text-lg">FAQs (bilingual pairs)</h3>
                <button type="button" onClick={addFaq} className="text-xs uppercase tracking-[0.22em] text-brand-red hover:underline flex items-center gap-1"><Plus size={13} /> Add FAQ</button>
              </div>
              {form.faqs.length === 0 && <p className="text-sm text-coal-600">No FAQs yet. Add pairs to power the FAQ accordion and FAQPage schema.</p>}
              {form.faqs.map((f, i) => (
                <div key={i} className="border border-coal-900/10 p-4 mb-3 grid sm:grid-cols-2 gap-3">
                  <input placeholder="Frage (DE)" value={f.q_de} onChange={(e) => setFaq(i, "q_de", e.target.value)} className={inputCls} />
                  <input placeholder="Question (EN)" value={f.q_en} onChange={(e) => setFaq(i, "q_en", e.target.value)} className={inputCls} />
                  <textarea rows={2} placeholder="Antwort (DE)" value={f.a_de} onChange={(e) => setFaq(i, "a_de", e.target.value)} className={`${inputCls} resize-none`} />
                  <textarea rows={2} placeholder="Answer (EN)" value={f.a_en} onChange={(e) => setFaq(i, "a_en", e.target.value)} className={`${inputCls} resize-none`} />
                  <div className="sm:col-span-2 flex items-center gap-3 text-xs">
                    <button type="button" onClick={() => moveFaq(i, -1)} className="text-coal-600 hover:text-brand-red flex items-center gap-1"><ArrowUp size={12} /> Up</button>
                    <button type="button" onClick={() => moveFaq(i, 1)} className="text-coal-600 hover:text-brand-red flex items-center gap-1"><ArrowDown size={12} /> Down</button>
                    <button type="button" onClick={() => rmFaq(i)} className="text-coal-600 hover:text-brand-red flex items-center gap-1 ml-auto"><Trash2 size={12} /> Remove</button>
                    {(!f.q_de || !f.q_en || !f.a_de || !f.a_en) && <span className="text-amber-700">⚠ Missing translation</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <aside className="space-y-5">
            <div className="bg-ivory border border-coal-900/10 p-5">
              <h3 className="font-serif text-lg mb-4">Publishing</h3>
              <Field label="Status">
                <select value={form.status} onChange={(e) => setTop("status", e.target.value)} className={inputCls} data-testid="status-select">
                  <option value="draft">Draft</option><option value="published">Published</option>
                  <option value="scheduled">Scheduled</option><option value="archived">Archived</option>
                </select>
              </Field>
              <Field label="Publish date (past = already live, future = scheduled)">
                <input type="datetime-local" value={isoToLocalInput(form.published_at)}
                  onChange={(e) => setTop("published_at", localInputToIso(e.target.value))} className={inputCls} data-testid="published-at" />
              </Field>
              <Field label={<span>Auto-publish at <span className="text-coal-500 normal-case tracking-normal">(required when status = Scheduled)</span></span>}>
                <input
                  type="datetime-local"
                  value={isoToLocalInput(form.scheduled_at)}
                  onChange={(e) => setTop("scheduled_at", localInputToIso(e.target.value))}
                  className={inputCls}
                  data-testid="scheduled-at"
                />
              </Field>
              <Field label={<span>Auto-unpublish at <span className="text-coal-500 normal-case tracking-normal">(optional — article becomes archived at this time)</span></span>}>
                <input
                  type="datetime-local"
                  value={isoToLocalInput(form.unpublish_at)}
                  onChange={(e) => setTop("unpublish_at", localInputToIso(e.target.value))}
                  className={inputCls}
                  data-testid="unpublish-at"
                />
              </Field>
              <Field label="Author">
                <input value={form.author || ""} onChange={(e) => setTop("author", e.target.value)} className={inputCls} />
              </Field>
              <label className="flex items-center gap-2 text-sm text-coal-700 mt-3">
                <input type="checkbox" checked={form.index_flag} onChange={(e) => setTop("index_flag", e.target.checked)} className="accent-brand-red" /> Index (Google may index)
              </label>
              <label className="flex items-center gap-2 text-sm text-coal-700">
                <input type="checkbox" checked={form.follow_flag} onChange={(e) => setTop("follow_flag", e.target.checked)} className="accent-brand-red" /> Follow links
              </label>
            </div>

            <div className="bg-ivory border border-coal-900/10 p-5">
              <h3 className="font-serif text-lg mb-4">Cover Image</h3>
              {form.cover_image ? (
                <div className="relative mb-3">
                  <img src={form.cover_image} alt={lc.cover_alt} className="w-full aspect-[16/10] object-cover" />
                  <button type="button" onClick={() => setTop("cover_image", "")} className="absolute top-2 right-2 w-7 h-7 bg-coal-900/90 hover:bg-brand-red text-white flex items-center justify-center"><X size={13} /></button>
                </div>
              ) : (
                <button type="button" onClick={() => fileRef.current?.click()} className="w-full aspect-[16/10] border border-dashed border-coal-900/20 hover:border-brand-red flex flex-col items-center justify-center gap-2 text-coal-600 mb-3">
                  <Upload size={20} /><span className="text-[10px] uppercase tracking-[0.25em]">Upload cover</span>
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={onCoverPick} />
              <Field label={`Cover ALT (${activeLang.toUpperCase()})`}>
                <input value={lc.cover_alt} onChange={(e) => setLC(activeLang, "cover_alt", e.target.value)} className={inputCls} placeholder="Describe the image" />
              </Field>
            </div>

            <div className="bg-ivory border border-coal-900/10 p-5">
              <h3 className="font-serif text-lg mb-4">SEO ({activeLang.toUpperCase()})</h3>
              <Field label="Meta title">
                <input value={lc.meta_title} onChange={(e) => setLC(activeLang, "meta_title", e.target.value)} maxLength={70} className={inputCls} />
                <span className="text-[10px] text-coal-500">{lc.meta_title.length}/70</span>
              </Field>
              <Field label="Meta description">
                <textarea rows={3} value={lc.meta_description} onChange={(e) => setLC(activeLang, "meta_description", e.target.value)} maxLength={160} className={`${inputCls} resize-none`} />
                <span className="text-[10px] text-coal-500">{lc.meta_description.length}/160</span>
              </Field>
              <Field label="OG title">
                <input value={lc.og_title} onChange={(e) => setLC(activeLang, "og_title", e.target.value)} className={inputCls} placeholder="Falls back to meta title" />
              </Field>
              <Field label="OG description">
                <textarea rows={2} value={lc.og_description} onChange={(e) => setLC(activeLang, "og_description", e.target.value)} className={`${inputCls} resize-none`} placeholder="Falls back to meta description" />
              </Field>
              <Field label="Category">
                <input value={lc.category} onChange={(e) => setLC(activeLang, "category", e.target.value)} className={inputCls} placeholder="e.g. Career, Lifestyle" />
              </Field>
              <Field label="Tags (comma-separated)">
                <input value={(lc.tags || []).join(", ")} onChange={(e) => setLC(activeLang, "tags", e.target.value.split(",").map((t) => t.trim()).filter(Boolean))} className={inputCls} />
              </Field>
            </div>
          </aside>
        </form>
      </main>

      {historyOpen && (
        <div
          data-testid="history-drawer-overlay"
          className="fixed inset-0 bg-black/50 z-50 flex justify-end"
          onClick={() => setHistoryOpen(false)}
        >
          <aside
            data-testid="history-drawer"
            className="bg-ivory w-full max-w-md h-full overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-coal-900/10 flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-[0.28em] text-coal-600">Revision</div>
                <h3 className="font-serif text-2xl">History</h3>
              </div>
              <button
                data-testid="history-close-btn"
                onClick={() => setHistoryOpen(false)}
                className="w-8 h-8 flex items-center justify-center hover:bg-coal-900/5"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6">
              {revisionsLoading ? (
                <p className="text-sm text-coal-600">Loading…</p>
              ) : revisions.length === 0 ? (
                <p className="text-sm text-coal-600">
                  No revisions yet. The next time you save this article, a snapshot will appear here.
                </p>
              ) : (
                <>
                  <div
                    data-testid="compare-bar"
                    className="mb-4 p-3 border border-coal-900/10 bg-cream-50 flex items-center gap-3 text-xs"
                  >
                    <GitCompare size={14} className="text-coal-700 shrink-0" />
                    <span className="text-coal-700 flex-1">
                      {compareSel.length === 0
                        ? "Tick two revisions to compare."
                        : compareSel.length === 1
                        ? "Tick one more revision."
                        : "Two revisions selected."}
                    </span>
                    <button
                      data-testid="compare-open-btn"
                      disabled={compareSel.length !== 2}
                      onClick={openDiff}
                      className="px-3 py-1.5 bg-coal-900 hover:bg-brand-red text-white uppercase tracking-[0.24em] text-[10px] disabled:opacity-40"
                    >
                      Compare
                    </button>
                  </div>
                  <ul className="space-y-3">
                    {revisions.map((r, idx) => {
                      const s = r.summary || {};
                      const ts = r.created_at ? new Date(r.created_at) : null;
                      const isCurrent = idx === 0;
                      const checked = compareSel.includes(r.id);
                      return (
                        <li
                          key={r.id}
                          data-testid={`revision-item-${r.id}`}
                          className={`border p-4 transition-colors ${checked ? "border-brand-red bg-cream-50" : "border-coal-900/10 bg-cream-50"}`}
                        >
                          <div className="flex items-start justify-between gap-3 mb-2">
                            <label className="flex items-start gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleCompare(r.id)}
                                data-testid={`compare-check-${r.id}`}
                                className="mt-1 accent-brand-red"
                              />
                              <div>
                                <div className="text-[10px] uppercase tracking-[0.28em] text-brand-red mb-1">
                                  {r.kind === "create"
                                    ? "Created"
                                    : r.kind === "pre-restore"
                                    ? "Auto-saved before restore"
                                    : r.kind === "schedule-publish"
                                    ? "Auto-published by scheduler"
                                    : r.kind === "schedule-unpublish"
                                    ? "Auto-archived by scheduler"
                                    : "Edited"}
                                  {isCurrent && (
                                    <span className="ml-2 text-emerald-700 tracking-[0.22em]">· latest</span>
                                  )}
                                </div>
                                <div className="text-sm text-coal-900">
                                  {ts ? ts.toLocaleString() : ""}
                                </div>
                                <div className="text-xs text-coal-600 mt-0.5">
                                  by {r.author_name || r.author_email || "admin"}
                                </div>
                              </div>
                            </label>
                            <button
                              data-testid={`restore-btn-${r.id}`}
                              onClick={() => restoreRevision(r.id)}
                              disabled={restoringId === r.id}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-coal-900 hover:bg-brand-red text-white text-[10px] uppercase tracking-[0.24em] disabled:opacity-50"
                            >
                              <RotateCcw size={11} /> {restoringId === r.id ? "Restoring…" : "Restore"}
                            </button>
                          </div>
                          <div className="text-xs text-coal-700 space-y-0.5 mt-2 pt-2 border-t border-coal-900/10">
                            <div>
                              <span className="text-coal-500">Status:</span> {s.status || "—"}
                            </div>
                            {s.de_title && (
                              <div>
                                <span className="text-coal-500">DE:</span> {s.de_title}
                                <span className="text-coal-500"> · </span>
                                {s.word_count_de || 0} words
                              </div>
                            )}
                            {s.en_title && (
                              <div>
                                <span className="text-coal-500">EN:</span> {s.en_title}
                                <span className="text-coal-500"> · </span>
                                {s.word_count_en || 0} words
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {diffModal && (
        <div
          data-testid="diff-modal-overlay"
          className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4"
          onClick={() => setDiffModal(null)}
        >
          <div
            data-testid="diff-modal"
            className="bg-ivory w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-coal-900/10 flex items-center justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-[0.28em] text-coal-600">Compare Revisions</div>
                <h3 className="font-serif text-2xl">What changed</h3>
                <div className="mt-1 text-xs text-coal-600">
                  <span className="inline-flex items-center gap-1">
                    <span className="inline-block w-2 h-2 bg-rose-200 border border-rose-300"></span> removed
                  </span>
                  <span className="mx-3 inline-flex items-center gap-1">
                    <span className="inline-block w-2 h-2 bg-emerald-200 border border-emerald-300"></span> added
                  </span>
                  <span className="text-coal-500">
                    Older: {new Date(diffModal.older.created_at).toLocaleString()} · Newer: {new Date(diffModal.newer.created_at).toLocaleString()}
                  </span>
                </div>
              </div>
              <button
                data-testid="diff-close-btn"
                onClick={() => setDiffModal(null)}
                className="w-8 h-8 flex items-center justify-center hover:bg-coal-900/5"
              >
                <X size={16} />
              </button>
            </div>
            <div className="overflow-y-auto px-6 py-5">
              {diffModal.diffs.length === 0 ? (
                <p className="text-sm text-coal-600">No differences in the tracked fields.</p>
              ) : (
                <div className="space-y-6">
                  {diffModal.diffs.map((d) => (
                    <div key={d.key} data-testid={`diff-field-${d.key}`}>
                      <div className="text-[10px] uppercase tracking-[0.28em] text-coal-600 mb-2">
                        {d.field}
                      </div>
                      <pre className="text-sm text-coal-900 whitespace-pre-wrap break-words font-sans leading-relaxed border border-coal-900/10 bg-cream-50 p-3">
                        {d.parts.map((p, i) => (
                          <span
                            key={i}
                            className={
                              p.added
                                ? "bg-emerald-100 text-emerald-900"
                                : p.removed
                                ? "bg-rose-100 text-rose-900 line-through"
                                : ""
                            }
                          >
                            {p.value}
                          </span>
                        ))}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {linkPicker && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-6" onClick={() => setLinkPicker(null)}>
          <div className="bg-ivory max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif text-2xl mb-4">Internal Link Picker ({linkPicker.lang.toUpperCase()})</h3>
            <div className="text-[10px] uppercase tracking-[0.28em] text-coal-600 mb-2">Landmarks</div>
            <ul className="mb-6 space-y-2">
              {linkPicker.landmarks.map((l, i) => (
                <li key={i}><button type="button" onClick={() => insertLink(l.url, l.title)} className="text-brand-red hover:underline">{l.title} <span className="text-coal-600 text-sm">{l.url}</span></button></li>
              ))}
            </ul>
            <div className="text-[10px] uppercase tracking-[0.28em] text-coal-600 mb-2">Published Articles</div>
            {linkPicker.articles.length === 0 ? <p className="text-sm text-coal-600">No published articles in this language yet.</p> : (
              <ul className="space-y-2">
                {linkPicker.articles.map((a, i) => (
                  <li key={i}><button type="button" onClick={() => insertLink(a.url, a.title)} className="text-brand-red hover:underline">{a.title} <span className="text-coal-600 text-sm">{a.url}</span></button></li>
                ))}
              </ul>
            )}
            <div className="mt-6 text-right"><button onClick={() => setLinkPicker(null)} className="px-5 py-2 text-xs uppercase tracking-[0.22em] text-coal-700">Close</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

const inputCls = "w-full bg-transparent border-0 border-b border-coal-900/20 focus:border-brand-red px-0 py-2.5 text-coal-900 placeholder-coal-500 focus:outline-none text-base";

function Field({ label, required, children }) {
  return <label className="block mb-3"><span className="text-[10px] uppercase tracking-[0.28em] text-coal-600 mb-1.5 block">{label} {required && <span className="text-brand-red">*</span>}</span>{children}</label>;
}
