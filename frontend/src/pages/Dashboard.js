import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Plus, MapPin, Languages, Trash2, Edit3, Share2, Crown, X, Search, LayoutGrid, List, Folder, Download, BarChart3, Sparkles } from "lucide-react";
import NavBar from "../components/NavBar";
import { useAuth } from "../context/AuthContext";
import { listProjects, createProject, deleteProject, planFor, createCheckoutSession, pollCheckoutStatus } from "../lib/db";
import { publicUrl } from "../lib/supabase";
import { useI18n } from "../lib/i18n";
import { QRImage, DownloadQRButton, DownloadQRSVGButton } from "../components/QRCode";

export default function Dashboard() {
  const { user, refresh } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [view, setView] = useState("list");
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [upgradeLoading, setUpgradeLoading] = useState(false);
  const [checkoutVerifying, setCheckoutVerifying] = useState(false);

  const load = async () => {
    if (!user?.id) return;
    setLoading(true);
    try { setProjects(await listProjects(user.id)); }
    catch (e) { toast.error(e.message || t("error")); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (user) load(); }, [user?.id]);

  // Handle Stripe checkout return: /dashboard?checkout=success&session_id=...
  useEffect(() => {
    const checkout = searchParams.get("checkout");
    const sessionId = searchParams.get("session_id");
    if (checkout === "cancel") {
      toast.info(t("checkout_cancelled"));
      searchParams.delete("checkout");
      setSearchParams(searchParams, { replace: true });
      return;
    }
    if (checkout === "success" && sessionId) {
      setCheckoutVerifying(true);
      pollCheckoutStatus(sessionId)
        .then(async ({ ok }) => {
          if (ok) {
            await refresh();
            toast.success(t("checkout_success"));
          } else {
            toast.error(t("checkout_pending"));
          }
        })
        .finally(() => {
          setCheckoutVerifying(false);
          searchParams.delete("checkout");
          searchParams.delete("session_id");
          setSearchParams(searchParams, { replace: true });
        });
    }
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const onUpgrade = async () => {
    setUpgradeLoading(true);
    try {
      const { url } = await createCheckoutSession();
      window.location.href = url;
    } catch (e) {
      toast.error(e.message || t("error"));
      setUpgradeLoading(false);
    }
  };

  const onCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const data = await createProject(user, {
        name, description, languages: ["fr"],
        translations: [{ language: "fr", name, description }],
      });
      toast.success(t("create"));
      setCreateOpen(false);
      setName(""); setDescription("");
      navigate(`/editor/${data.id}`);
    } catch (e) {
      toast.error(e.message || t("error"));
    } finally { setCreating(false); }
  };

  const askDelete = (project, e) => {
    e?.stopPropagation();
    setDeleteTarget(project);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProject(deleteTarget.id);
      toast.success(t("deleted"));
      setProjects(projects.filter(p => p.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (e) { toast.error(e.message); }
    finally { setDeleting(false); }
  };

  const limits = planFor(user);
  const isPremium = limits === planFor({ ...user, plan: "premium" });
  const realIsPremium = user?.plan === "premium" || (user && limits.allow_ai);
  const filtered = projects.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  const totalPoints = projects.reduce((s, p) => s + (p.points_count || 0), 0);

  return (
    <div className="min-h-screen bg-[var(--au-bg)] text-[var(--au-ink)] relative overflow-x-hidden">
      {/* Ambient indigo/violet glow */}
      <div className="pointer-events-none fixed inset-0 -z-0">
        <div className="absolute -top-40 -right-40 w-[640px] h-[640px] rounded-full bg-[#6366F1]/[0.10] blur-[140px]" />
        <div className="absolute top-1/3 -left-40 w-[520px] h-[520px] rounded-full bg-[#8B5CF6]/[0.08] blur-[140px]" />
      </div>

      <NavBar />

      <div className="relative max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-14">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-5"
        >
          <div>
            <div className="flex items-center gap-3">
              <span className="label-eyebrow">{t("nav_studio")}</span>
              <span className={realIsPremium ? "au-chip au-chip-red" : "au-chip"} data-testid="dashboard-plan-badge">
                {realIsPremium ? (<><Crown size={11}/> Pro</>) : t("dash_free")}
              </span>
            </div>
            <h1 className="text-3xl md:text-[2.4rem] font-medium tracking-tight mt-3 leading-tight">
              {t("dash_welcome")} <span className="bg-gradient-to-r from-[#A5B4FC] to-[#C4B5FD] bg-clip-text text-transparent">{user?.name || ""}</span>
            </h1>
            <p className="text-sm text-[var(--au-ink-soft)] mt-1.5">
              {projects.length} {t("dash_experiences")} · {totalPoints} {t("dash_points")}
            </p>
          </div>
          <div className="flex items-center gap-2 self-start md:self-auto">
            <Link to="/analytics" className="au-button-ghost" data-testid="dashboard-analytics-link">
              <BarChart3 size={14}/> {t("analytics_link")}
            </Link>
            <button onClick={()=>setCreateOpen(true)} className="au-button-primary" data-testid="dashboard-new-project">
              <Plus size={15}/> {t("dash_new")}
            </button>
          </div>
        </motion.div>

        {/* Stripe checkout verifying state */}
        {checkoutVerifying && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 rounded-2xl bg-gradient-to-r from-[#6366F1]/15 to-[#8B5CF6]/15 backdrop-blur-xl border border-[#6366F1]/30 px-5 py-4 flex items-center gap-3"
            data-testid="dashboard-checkout-verifying"
          >
            <div className="w-2 h-2 rounded-full bg-[#A5B4FC] animate-pulse" />
            <div className="text-sm">{t("checkout_verifying")}</div>
          </motion.div>
        )}

        {/* Upgrade banner — only for Free users */}
        {!realIsPremium && !checkoutVerifying && user && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mt-6 relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#6366F1]/15 via-[#7C3AED]/10 to-[#8B5CF6]/15 backdrop-blur-xl border border-[#6366F1]/30 p-5 md:p-6"
            data-testid="dashboard-upgrade-banner"
          >
            <div className="absolute top-0 right-0 w-72 h-72 rounded-full bg-[#8B5CF6]/[0.18] blur-[100px] pointer-events-none" />
            <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-4 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white flex-shrink-0 shadow-[0_8px_24px_-8px_rgba(99,102,241,0.6)]">
                  <Sparkles size={18}/>
                </div>
                <div className="min-w-0">
                  <div className="text-base md:text-lg font-medium tracking-tight">{t("upgrade_title")}</div>
                  <div className="text-sm text-[var(--au-ink-soft)] mt-1">{t("upgrade_sub")}</div>
                </div>
              </div>
              <button
                onClick={onUpgrade}
                disabled={upgradeLoading}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white font-medium text-sm shadow-[0_8px_24px_-8px_rgba(99,102,241,0.6)] hover:brightness-110 transition-all disabled:opacity-60 flex-shrink-0"
                data-testid="dashboard-upgrade-cta"
              >
                <Crown size={14}/> {upgradeLoading ? t("loading") : t("upgrade_cta")}
              </button>
            </div>
          </motion.div>
        )}

        {/* Floating stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mt-8">
          {[
            { l: t("dash_total_exp"), v: projects.length, max: realIsPremium ? "5" : "1", icon: <Folder size={14}/> },
            { l: t("dash_total_pts"), v: totalPoints, max: realIsPremium ? "∞" : `${projects.length * 5}`, icon: <MapPin size={14}/> },
            { l: t("dash_plan"), v: realIsPremium ? "Pro" : t("dash_free"), icon: <Crown size={14}/> },
            { l: t("dash_member"), v: user?.created_at ? new Date(user.created_at).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : "—", icon: <Languages size={14}/> },
          ].map((s, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.05 * i }}
              className="relative rounded-2xl bg-[var(--au-surface)]/70 backdrop-blur-xl border border-white/[0.06] p-4 md:p-5 hover:border-white/[0.12] hover:bg-[var(--au-surface-2)]/80 transition-all duration-300"
            >
              <div className="flex items-center gap-2 text-[var(--au-ink-mute)]">
                <span className="text-[#A5B4FC]/80">{s.icon}</span>
                <span className="text-[11px] uppercase tracking-[0.14em]">{s.l}</span>
              </div>
              <div className="text-2xl font-medium tracking-tight mt-2.5">
                {s.v}
                {s.max && <span className="text-[var(--au-ink-mute)] text-base font-normal ml-1.5">/ {s.max}</span>}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Search + view toggle */}
        <div className="flex items-center justify-between gap-3 mt-10 md:mt-12">
          <div className="relative flex-1 max-w-md">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--au-ink-mute)]" />
            <input
              value={search}
              onChange={(e)=>setSearch(e.target.value)}
              placeholder={t("dash_search")}
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[var(--au-surface)]/60 backdrop-blur-xl border border-white/[0.06] text-sm placeholder:text-[var(--au-ink-mute)] focus:outline-none focus:border-[var(--au-indigo)]/60 focus:bg-[var(--au-surface-2)]/80 transition-all"
              data-testid="dashboard-search"
            />
          </div>
          <div className="flex items-center bg-[var(--au-surface)]/60 backdrop-blur-xl border border-white/[0.06] rounded-full p-1">
            <button onClick={()=>setView("list")} className={`p-1.5 rounded-full transition-all ${view === "list" ? "bg-white/[0.08] text-white shadow-inner" : "text-[var(--au-ink-mute)] hover:text-white"}`} data-testid="dashboard-view-list"><List size={14}/></button>
            <button onClick={()=>setView("grid")} className={`p-1.5 rounded-full transition-all ${view === "grid" ? "bg-white/[0.08] text-white shadow-inner" : "text-[var(--au-ink-mute)] hover:text-white"}`} data-testid="dashboard-view-grid"><LayoutGrid size={14}/></button>
          </div>
        </div>

        {/* Projects */}
        <div className="mt-6">
          {loading ? (
            <div className="text-[var(--au-ink-mute)] py-24 text-center text-sm" data-testid="dashboard-loading">{t("loading")}</div>
          ) : filtered.length === 0 ? (
            <EmptyState onCreate={()=>setCreateOpen(true)} hasProjects={projects.length > 0} />
          ) : view === "list" ? (
            <div className="rounded-2xl bg-[var(--au-surface)]/50 backdrop-blur-xl border border-white/[0.05] overflow-hidden" data-testid="dashboard-projects-list">
              <div className="grid px-5 py-3 text-[11px] text-[var(--au-ink-mute)] uppercase tracking-[0.14em] font-medium border-b border-white/[0.05]" style={{ gridTemplateColumns: "1fr 90px 80px 130px 130px" }}>
                <div>{t("col_exp")}</div><div>{t("col_pts")}</div><div>{t("col_lang")}</div><div>{t("col_created")}</div><div className="text-right">{t("col_actions")}</div>
              </div>
              {filtered.map((p, i) => (
                <ListRow key={p.id} project={p} onShare={()=>setShareOpen(p)} onDelete={(e)=>askDelete(p, e)} navigate={navigate} isLast={i === filtered.length - 1} />
              ))}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5" data-testid="dashboard-projects-grid">
              {filtered.map((p, i) => (
                <GridCard key={p.id} project={p} index={i} onShare={()=>setShareOpen(p)} onDelete={(e)=>askDelete(p, e)} />
              ))}
            </div>
          )}
        </div>
      </div>

      <ModalPortal>
        <AnimatePresence>
          {createOpen && (
            <Modal onClose={()=>setCreateOpen(false)} testId="create-modal">
              <div className="text-2xl font-medium tracking-tight">{t("create_title")}</div>
              <p className="text-[#D2D2E0] mt-1 text-sm">{t("create_sub")}</p>
              <form onSubmit={onCreate} className="mt-6 space-y-4">
                <div>
                  <label className="label-eyebrow">{t("create_name")}</label>
                  <input value={name} onChange={(e)=>setName(e.target.value)} className="au-input mt-2" placeholder={t("create_name_ph")} required data-testid="create-project-name" />
                </div>
                <div>
                  <label className="label-eyebrow">{t("create_desc")}</label>
                  <textarea value={description} onChange={(e)=>setDescription(e.target.value)} className="au-input mt-2 min-h-[90px]" placeholder={t("create_desc_ph")} data-testid="create-project-description" />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button type="button" onClick={()=>setCreateOpen(false)} className="au-button-ghost" data-testid="create-project-cancel">{t("cancel")}</button>
                  <button type="submit" disabled={creating} className="au-button-primary" data-testid="create-project-submit">{creating ? t("creating") : t("create")}</button>
                </div>
              </form>
            </Modal>
          )}
          {shareOpen && <ShareModal project={shareOpen} onClose={()=>setShareOpen(null)} />}
          {deleteTarget && <DeleteConfirmModal project={deleteTarget} onClose={()=>setDeleteTarget(null)} onConfirm={confirmDelete} loading={deleting} />}
        </AnimatePresence>
      </ModalPortal>
    </div>
  );
}

function ListRow({ project, onShare, onDelete, navigate, isLast }) {
  const { t } = useI18n();
  const goto = () => navigate(`/editor/${project.id}`);
  return (
    <div
      onClick={goto}
      className={`grid items-center px-5 py-3.5 text-sm cursor-pointer transition-colors hover:bg-white/[0.03] ${isLast ? "" : "border-b border-white/[0.04]"}`}
      style={{ gridTemplateColumns: "1fr 90px 80px 130px 130px" }}
      data-testid={`project-row-${project.id}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#353555] to-[#232340] border border-white/[0.06] flex items-center justify-center text-[#A5B4FC] flex-shrink-0 overflow-hidden shadow-inner">
          {project.cover_image ? <img src={publicUrl(project.cover_image)} alt="" className="w-full h-full object-cover" /> : <Folder size={14}/>}
        </div>
        <div className="min-w-0">
          <div className="font-medium truncate text-[var(--au-ink)]">{project.name}</div>
          <div className="text-xs text-[var(--au-ink-mute)] truncate mt-0.5">{project.description || t("no_desc")}</div>
        </div>
      </div>
      <div className="text-[var(--au-ink-soft)] flex items-center gap-1.5 text-xs"><MapPin size={12} className="text-[var(--au-ink-mute)]"/> {project.points_count || 0}</div>
      <div className="text-[var(--au-ink-soft)] flex items-center gap-1.5 text-xs"><Languages size={12} className="text-[var(--au-ink-mute)]"/> {project.languages?.length || 1}</div>
      <div className="text-[var(--au-ink-mute)] text-xs">{new Date(project.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</div>
      <div className="flex items-center justify-end gap-1" onClick={(e)=>e.stopPropagation()}>
        <button onClick={(e)=>{e.stopPropagation(); navigate(`/editor/${project.id}`);}} className="p-2 hover:bg-white/[0.06] rounded-full text-[var(--au-ink-soft)] hover:text-white transition-colors" data-testid={`edit-project-${project.id}`}><Edit3 size={13}/></button>
        <button onClick={(e)=>{e.stopPropagation(); onShare();}} className="p-2 hover:bg-white/[0.06] rounded-full text-[var(--au-ink-soft)] hover:text-white transition-colors" data-testid={`share-project-${project.id}`}><Share2 size={13}/></button>
        <button onClick={onDelete} className="p-2 hover:bg-white/[0.06] rounded-full text-[var(--au-ink-soft)] hover:text-[#FCA5A5] transition-colors" data-testid={`delete-project-${project.id}`}><Trash2 size={13}/></button>
      </div>
    </div>
  );
}

function GridCard({ project, onShare, onDelete, index = 0 }) {
  const { t } = useI18n();
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.04 * index }}
      whileHover={{ y: -3 }}
      className="group relative rounded-2xl bg-[var(--au-surface)]/60 backdrop-blur-xl border border-white/[0.06] hover:border-[#6366F1]/30 overflow-hidden flex flex-col transition-all duration-300 shadow-[0_4px_24px_-12px_rgba(0,0,0,0.6)] hover:shadow-[0_12px_40px_-12px_rgba(99,102,241,0.35)]"
      data-testid={`project-card-${project.id}`}
    >
      <Link to={`/editor/${project.id}`} className="block">
        <div className="h-40 bg-gradient-to-br from-[#292946] to-[#353555] relative overflow-hidden">
          {project.cover_image ? (
            <img src={publicUrl(project.cover_image)} alt="" className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-700" />
          ) : (
            <>
              <div className="absolute inset-0 au-grid-bg opacity-40" />
              <div className="absolute inset-0 bg-gradient-to-br from-[#6366F1]/[0.12] via-transparent to-[#8B5CF6]/[0.10]" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[3rem] font-medium tracking-[-0.05em] text-white/[0.06] select-none">Akily</div>
            </>
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[var(--au-bg)]/90" />
          <div className="absolute top-3 left-3 flex gap-1.5">
            <span className="au-chip backdrop-blur-md bg-black/40 border-white/10 text-white"><MapPin size={10}/> {project.points_count || 0}</span>
            <span className="au-chip backdrop-blur-md bg-black/40 border-white/10 text-white"><Languages size={10}/> {project.languages?.length || 1}</span>
          </div>
        </div>
      </Link>
      <div className="p-5 flex-1 flex flex-col">
        <div className="font-medium truncate text-[var(--au-ink)]">{project.name}</div>
        <div className="text-xs text-[var(--au-ink-mute)] mt-2 line-clamp-2 min-h-[32px]">{project.description || t("no_desc")}</div>
        <div className="mt-3 text-[11px] text-[var(--au-ink-mute)]/80 font-mono">{new Date(project.created_at).toLocaleDateString()}</div>
        <div className="mt-4 flex items-center gap-1.5 pt-4 border-t border-white/[0.05]">
          <Link to={`/editor/${project.id}`} className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-full bg-white/[0.04] hover:bg-white/[0.08] text-xs text-[var(--au-ink-soft)] hover:text-white transition-all"><Edit3 size={12}/></Link>
          <button onClick={onShare} className="inline-flex items-center justify-center py-2 px-3 rounded-full bg-white/[0.04] hover:bg-white/[0.08] text-xs text-[var(--au-ink-soft)] hover:text-white transition-all"><Share2 size={12}/></button>
          <button onClick={onDelete} className="inline-flex items-center justify-center py-2 px-3 rounded-full bg-white/[0.04] hover:bg-[#7F1D1D]/30 text-xs text-[var(--au-ink-soft)] hover:text-[#FCA5A5] transition-all"><Trash2 size={12}/></button>
        </div>
      </div>
    </motion.div>
  );
}

function EmptyState({ onCreate, hasProjects }) {
  const { t } = useI18n();
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative text-center py-24 rounded-2xl bg-[var(--au-surface)]/40 backdrop-blur-xl border border-white/[0.05] overflow-hidden"
      data-testid="dashboard-empty"
    >
      <div className="absolute inset-0 au-grid-bg opacity-30" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[260px] h-[260px] rounded-full bg-[#6366F1]/[0.12] blur-[80px]" />
      <div className="relative">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white mx-auto shadow-[0_8px_28px_-8px_rgba(99,102,241,0.6)]"><Plus size={22}/></div>
        <div className="mt-6 text-xl font-medium tracking-tight">{hasProjects ? t("no_results") : t("empty_title")}</div>
        <p className="text-[var(--au-ink-soft)] text-sm mt-2 max-w-md mx-auto">{hasProjects ? t("no_results_sub") : t("empty_sub")}</p>
        {!hasProjects && <button onClick={onCreate} className="au-button-primary mt-7" data-testid="dashboard-empty-cta"><Plus size={14}/> {t("empty_cta")}</button>}
      </div>
    </motion.div>
  );
}

export function ModalPortal({ children }) {
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}

export function Modal({ children, onClose, testId }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-md px-4" onClick={onClose} data-testid={testId}>
      <motion.div initial={{ y: 16, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 16, opacity: 0, scale: 0.98 }} transition={{ duration: 0.22, ease: "easeOut" }} className="relative bg-[var(--au-surface)]/95 backdrop-blur-2xl rounded-3xl p-8 w-full max-w-lg border border-white/[0.08] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.8),0_0_0_1px_rgba(99,102,241,0.06)] max-h-[90vh] overflow-y-auto" onClick={(e)=>e.stopPropagation()}>
        <div className="absolute inset-0 rounded-3xl pointer-events-none bg-gradient-to-br from-[#6366F1]/[0.04] via-transparent to-transparent" />
        <button onClick={onClose} className="absolute top-4 right-4 p-2 hover:bg-white/[0.06] rounded-full text-[var(--au-ink-soft)] hover:text-white transition-colors" data-testid="modal-close"><X size={16}/></button>
        <div className="relative">{children}</div>
      </motion.div>
    </motion.div>
  );
}

function ShareModal({ project, onClose }) {
  const { t } = useI18n();
  const url = `${window.location.origin}/e/${project.slug}`;
  const onCopy = () => {
    navigator.clipboard.writeText(url);
    toast.success(t("share_copied"));
  };
  return (
    <Modal onClose={onClose} testId="share-modal">
      <div className="text-2xl font-medium tracking-tight">{t("share_title")} «&nbsp;{project.name}&nbsp;»</div>
      <p className="text-[var(--au-ink-soft)] mt-1 text-sm">{t("share_sub")}</p>
      <div className="mt-6 flex flex-col items-center">
        <div className="relative bg-white p-3 rounded-2xl shadow-[0_8px_28px_-8px_rgba(99,102,241,0.35)] ring-1 ring-[#6366F1]/15">
          <QRImage value={url} size={208} />
        </div>
        <DownloadQRButton value={url} name={`akily-echo-${project.slug}`} className="au-button-ghost mt-4 text-xs" data-testid="share-qr-download">
          <Download size={11}/> {t("share_download_qr")} · {t("share_download_qr_png")}
        </DownloadQRButton>
        <DownloadQRSVGButton value={url} name={`akily-echo-${project.slug}`} className="text-xs text-[var(--au-ink-mute)] hover:text-[#A5B4FC] underline-offset-2 hover:underline mt-2 inline-flex items-center gap-1.5" data-testid="share-qr-download-svg">
          <Download size={11}/> {t("share_download_qr")} · {t("share_download_qr_svg")}
        </DownloadQRSVGButton>
      </div>
      <div className="mt-5">
        <label className="label-eyebrow">{t("share_link")}</label>
        <div className="flex items-center gap-2 mt-2">
          <input readOnly value={url} className="au-input flex-1 text-xs font-mono" data-testid="share-url" />
          <button onClick={onCopy} className="au-button-primary text-xs" data-testid="share-copy">{t("share_copy")}</button>
        </div>
      </div>
    </Modal>
  );
}

function DeleteConfirmModal({ project, onClose, onConfirm, loading }) {
  const { t } = useI18n();
  return (
    <Modal onClose={onClose} testId="delete-confirm-modal">
      <div className="flex items-start gap-4">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#7F1D1D]/40 to-[#4338CA]/20 border border-[#7F1D1D]/40 flex items-center justify-center text-[#FCA5A5] flex-shrink-0">
          <Trash2 size={18}/>
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xl font-medium tracking-tight">{t("delete_title")}</div>
          <p className="text-[var(--au-ink-soft)] mt-1.5 text-sm">{t("delete_irreversible")}</p>
        </div>
      </div>
      <div className="mt-5 px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
        <div className="text-[11px] uppercase tracking-[0.14em] text-[var(--au-ink-mute)]">{t("col_exp")}</div>
        <div className="mt-1 font-medium truncate">{project.name}</div>
      </div>
      <div className="mt-6 flex items-center justify-end gap-2">
        <button onClick={onClose} className="au-button-ghost" data-testid="delete-cancel">{t("cancel")}</button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#9F1239] text-white font-medium text-sm border border-[#7F1D1D] hover:brightness-110 shadow-[0_8px_24px_-8px_rgba(220,38,38,0.5)] transition-all disabled:opacity-50"
          data-testid="delete-confirm"
        >
          <Trash2 size={14}/> {loading ? "…" : t("delete_btn")}
        </button>
      </div>
    </Modal>
  );
}
