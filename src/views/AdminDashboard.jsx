"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Link } from "@/src/lib/router-shim";
import { useAuth } from "@/src/contexts/AuthContext";
import { apiClient } from "@/src/lib/api";
import { toast } from "sonner";
import {
  LogOut,
  Inbox,
  Star,
  CheckCircle,
  XCircle,
  Trash2,
  RefreshCcw,
  Bell,
  ChevronRight,
  Settings,
  FileText,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "shortlisted", label: "Shortlisted" },
  { key: "hired", label: "Hired" },
  { key: "rejected", label: "Rejected" },
];

const STATUS_COLORS = {
  new: "bg-brand-red/15 text-brand-red border-brand-red/40",
  shortlisted: "bg-amber-500/10 text-amber-300 border-amber-500/30",
  hired: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  rejected: "bg-white/5 text-white/50 border-white/15",
};

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState({});
  const [tab, setTab] = useState("all");
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prevUnread, setPrevUnread] = useState(0);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [s, a] = await Promise.all([
        apiClient.get("/admin/stats"),
        apiClient.get("/admin/applications", { params: { status: tab } }),
      ]);
      const newUnread = s.data.unread || 0;
      if (newUnread > prevUnread && prevUnread !== 0) {
        toast.success(`${newUnread - prevUnread} new application${newUnread - prevUnread > 1 ? "s" : ""} received`);
      }
      setPrevUnread(newUnread);
      setStats(s.data);
      setApps(a.data);
    } catch (e) {
      toast.error("Could not load data");
    } finally {
      setLoading(false);
    }
  }, [tab, prevUnread]);

  useEffect(() => {
    fetchAll();
    const id = setInterval(fetchAll, 20000);
    return () => clearInterval(id);
  }, [fetchAll]);

  const openApp = async (id) => {
    setSelectedId(id);
    try {
      const { data } = await apiClient.get(`/admin/applications/${id}`);
      setSelected(data);
      // refresh list in background so unread badge clears
      fetchAll();
    } catch {
      toast.error("Could not load application");
    }
  };

  const setStatus = async (id, status) => {
    try {
      await apiClient.patch(`/admin/applications/${id}/status`, { status });
      toast.success(`Marked as ${status}`);
      setSelected((s) => (s ? { ...s, status } : s));
      fetchAll();
    } catch {
      toast.error("Update failed");
    }
  };

  const deleteApp = async (id) => {
    if (!window.confirm("Delete this application permanently?")) return;
    try {
      await apiClient.delete(`/admin/applications/${id}`);
      toast.success("Application deleted");
      setSelected(null);
      setSelectedId(null);
      fetchAll();
    } catch {
      toast.error("Delete failed");
    }
  };

  return (
    <div className="min-h-screen bg-ink-900 text-white" data-testid="admin-dashboard">
      {/* Top bar */}
      <header className="border-b border-white/10 bg-black/50 backdrop-blur sticky top-0 z-30">
        <div className="px-6 lg:px-10 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="font-serif text-2xl text-white">Anna</span>
            <span className="font-serif text-2xl text-brand-red italic">Modeling</span>
            <span className="ml-4 text-[10px] uppercase tracking-[0.3em] text-white/40 hidden sm:inline">Agency Portal</span>
          </div>
          <div className="flex items-center gap-5">
            <Link
              to="/admin/articles"
              data-testid="nav-articles-btn"
              className="text-white/60 hover:text-white transition flex items-center gap-2 text-xs uppercase tracking-[0.25em]"
            >
              <FileText size={14} /> <span className="hidden sm:inline">Articles</span>
            </Link>
            <button
              data-testid="refresh-btn"
              onClick={fetchAll}
              className="text-white/60 hover:text-white transition flex items-center gap-2 text-xs uppercase tracking-[0.25em]"
            >
              <RefreshCcw size={14} className={loading ? "animate-spin" : ""} /> <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              data-testid="settings-btn"
              onClick={() => setSettingsOpen(true)}
              className="text-white/60 hover:text-white transition flex items-center gap-2 text-xs uppercase tracking-[0.25em]"
            >
              <Settings size={14} /> <span className="hidden sm:inline">Settings</span>
            </button>
            <div className="relative">
              <Bell size={18} className="text-white/70" />
              {stats.unread > 0 && (
                <span
                  data-testid="unread-badge"
                  className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 bg-brand-red text-white text-[10px] font-bold rounded-full flex items-center justify-center"
                >
                  {stats.unread}
                </span>
              )}
            </div>
            <button
              data-testid="logout-btn"
              onClick={logout}
              className="text-white/60 hover:text-white transition flex items-center gap-2 text-xs uppercase tracking-[0.25em]"
            >
              <LogOut size={14} /> <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="px-6 lg:px-10 py-10 max-w-7xl mx-auto">
        <div className="mb-10">
          <div className="overline mb-2">Welcome back</div>
          <h1 className="headline text-4xl text-white">{user?.name || "Administrator"}</h1>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-12">
          <StatCard label="Total" value={stats.total ?? 0} icon={Inbox} />
          <StatCard label="Unread" value={stats.unread ?? 0} icon={Bell} accent />
          <StatCard label="Shortlisted" value={stats.shortlisted ?? 0} icon={Star} />
          <StatCard label="Hired" value={stats.hired ?? 0} icon={CheckCircle} />
          <StatCard label="Rejected" value={stats.rejected ?? 0} icon={XCircle} />
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1 mb-6 border-b border-white/10">
          {STATUS_TABS.map((t) => (
            <button
              key={t.key}
              data-testid={`tab-${t.key}`}
              onClick={() => setTab(t.key)}
              className={`px-5 py-3 text-xs uppercase tracking-[0.25em] transition border-b-2 -mb-px ${
                tab === t.key ? "border-brand-red text-white" : "border-transparent text-white/50 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="border border-white/10 overflow-x-auto" data-testid="applications-table">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-ink-800 text-[10px] uppercase tracking-[0.25em] text-white/50">
              <tr>
                <th className="text-left px-6 py-4">Name</th>
                <th className="text-left px-6 py-4">Age</th>
                <th className="text-left px-6 py-4">City</th>
                <th className="text-left px-6 py-4">Email</th>
                <th className="text-left px-6 py-4">Status</th>
                <th className="text-left px-6 py-4">Date</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading && apps.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-16 text-white/40">Loading...</td></tr>
              ) : apps.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-16 text-white/40">No applications yet.</td></tr>
              ) : (
                apps.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => openApp(a.id)}
                    data-testid={`row-${a.id}`}
                    className={`border-t border-white/5 hover:bg-ink-800/60 cursor-pointer transition ${
                      !a.is_read ? "bg-brand-red/[0.03]" : ""
                    }`}
                  >
                    <td className="px-6 py-4 flex items-center gap-2 text-white">
                      {!a.is_read && <span className="w-2 h-2 rounded-full bg-brand-red" />}
                      {a.name}
                    </td>
                    <td className="px-6 py-4 text-white/70">{a.age}</td>
                    <td className="px-6 py-4 text-white/70">{a.city}</td>
                    <td className="px-6 py-4 text-white/70">{a.email}</td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 text-[10px] uppercase tracking-[0.25em] border ${STATUS_COLORS[a.status]}`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-white/50">{new Date(a.created_at).toLocaleString()}</td>
                    <td className="px-6 py-4 text-white/40"><ChevronRight size={16} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>

      {/* Detail Sheet */}
      <Sheet open={!!selectedId} onOpenChange={(o) => { if (!o) { setSelectedId(null); setSelected(null); } }}>
        <SheetContent side="right" className="w-full sm:max-w-2xl bg-ink-900 border-l border-white/10 text-white overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="font-serif text-3xl text-white">
              {selected?.name || "Loading..."}
            </SheetTitle>
          </SheetHeader>

          {!selected ? (
            <div className="py-20 text-center text-white/40">Loading...</div>
          ) : (
            <div className="mt-6 space-y-8" data-testid="application-detail">
              <div className="flex flex-wrap gap-3">
                {["new", "shortlisted", "hired", "rejected"].map((s) => (
                  <button
                    key={s}
                    data-testid={`status-${s}-btn`}
                    onClick={() => setStatus(selected.id, s)}
                    className={`px-4 py-2 text-[10px] uppercase tracking-[0.25em] border transition ${
                      selected.status === s
                        ? STATUS_COLORS[s]
                        : "border-white/10 text-white/60 hover:border-white/30"
                    }`}
                  >
                    {s}
                  </button>
                ))}
                <button
                  data-testid="delete-btn"
                  onClick={() => deleteApp(selected.id)}
                  className="ml-auto px-4 py-2 text-[10px] uppercase tracking-[0.25em] border border-white/10 text-white/60 hover:text-brand-red hover:border-brand-red flex items-center gap-2"
                >
                  <Trash2 size={12} /> Delete
                </button>
              </div>

              <DetailGroup title="Contact">
                <Row label="Email" value={selected.email} />
                <Row label="Phone" value={selected.phone} />
                <Row label="City" value={selected.city} />
                <Row label="Age" value={selected.age} />
              </DetailGroup>

              <DetailGroup title="Profile">
                <Row label="Height" value={selected.height_cm ? `${selected.height_cm} cm` : "—"} />
                <Row label="Weight" value={selected.weight_kg ? `${selected.weight_kg} kg` : "—"} />
                <Row label="Dress size" value={selected.dress_size || "—"} />
                <Row label="Languages" value={selected.languages || "—"} />
                <Row label="Availability" value={selected.availability || "—"} />
              </DetailGroup>

              {selected.message && (
                <DetailGroup title="Message">
                  <p className="text-white/80 leading-relaxed text-sm">{selected.message}</p>
                </DetailGroup>
              )}

              <DetailGroup title={`Photos (${selected.photos?.length || 0})`}>
                <div className="grid grid-cols-2 gap-3">
                  {(selected.photos || []).map((src, i) => (
                    <a key={i} href={src} target="_blank" rel="noopener noreferrer">
                      <img src={src} alt={`Photo ${i + 1}`} className="w-full aspect-[3/4] object-cover border border-white/10" />
                    </a>
                  ))}
                  {(!selected.photos || selected.photos.length === 0) && (
                    <div className="text-white/40 text-sm">No photos provided.</div>
                  )}
                </div>
              </DetailGroup>

              <div className="text-xs text-white/40">Submitted {new Date(selected.created_at).toLocaleString()}</div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

function StatCard({ label, value, icon: Icon, accent }) {
  return (
    <div className={`p-5 border bg-ink-800/40 ${accent ? "border-brand-red/40" : "border-white/8"}`}>
      <div className="flex items-center justify-between mb-3 text-white/50">
        <span className="text-[10px] uppercase tracking-[0.25em]">{label}</span>
        <Icon size={14} />
      </div>
      <div className="font-serif text-4xl text-white">{value}</div>
    </div>
  );
}

function DetailGroup({ title, children }) {
  return (
    <div>
      <div className="overline mb-4 text-white/50">{title}</div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-baseline gap-4 text-sm border-b border-white/5 pb-2">
      <span className="text-white/40 w-28 shrink-0 text-xs uppercase tracking-[0.2em]">{label}</span>
      <span className="text-white">{value}</span>
    </div>
  );
}

function SettingsDialog({ open, onClose }) {
  const [s, setS] = useState({ whatsapp: "", telegram: "", email: "", hourly_rate_eur: 500, max_monthly_eur: 20000 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) apiClient.get("/settings").then((r) => setS(r.data));
  }, [open]);

  const save = async () => {
    setSaving(true);
    try {
      await apiClient.put("/admin/settings", s);
      toast.success("Settings saved");
      onClose();
    } catch (e) {
      toast.error("Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-ink-900 border border-white/10 text-white max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">Contact Settings</DialogTitle>
        </DialogHeader>
        <div className="space-y-5 mt-3">
          {[
            { k: "whatsapp", l: "WhatsApp number", ph: "+49 ..." },
            { k: "telegram", l: "Telegram username", ph: "annamodels" },
            { k: "email", l: "Email", ph: "contact@annamodels.de" },
          ].map((f) => (
            <label key={f.k} className="block">
              <span className="text-[10px] uppercase tracking-[0.28em] text-white/50 mb-2 block">{f.l}</span>
              <input
                data-testid={`settings-${f.k}`}
                value={s[f.k] || ""}
                placeholder={f.ph}
                onChange={(e) => setS({ ...s, [f.k]: e.target.value })}
                className="w-full bg-transparent border-0 border-b border-white/15 focus:border-brand-red px-0 py-2 text-white focus:outline-none"
              />
            </label>
          ))}
          <div className="flex justify-end gap-3 pt-4">
            <button onClick={onClose} className="px-5 py-2 text-xs uppercase tracking-[0.25em] text-white/60 hover:text-white">Cancel</button>
            <button onClick={save} disabled={saving} data-testid="settings-save-btn" className="px-6 py-3 bg-brand-red hover:bg-[#ED1C24] text-white text-xs uppercase tracking-[0.28em] font-semibold disabled:opacity-60">
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
