import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Plus, MapPin, Languages, Trash2, Edit3, Share2, Crown, X, Search, LayoutGrid, List, Folder } from "lucide-react";
import NavBar from "../components/NavBar";
import { useAuth } from "../context/AuthContext";
import { listProjects, createProject, deleteProject, planFor } from "../lib/db";
import { publicUrl } from "../lib/supabase";
import { useI18n } from "../lib/i18n";
import { QRImage, DownloadQRButton } from "../components/QRCode";

export default function Dashboard() {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [view, setView] = useState("list");
  const [search, setSearch] = useState("");

  const load = async () => {
    if (!user?.id) return;
    setLoading(true);
    try { setProjects(await listProjects(user.id)); }
    catch (e) { toast.error(e.message || t("error")); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (user) load(); }, [user?.id]);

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

  const onDelete = async (id, e) => {
    e?.stopPropagation();
    if (!window.confirm(t("delete_confirm"))) return;
    try {
      await deleteProject(id);
      toast.success(t("deleted"));
      setProjects(projects.filter(p => p.id !== id));
    } catch (e) { toast.error(e.message); }
  };

  const limits = planFor(user);
  const isPremium = limits === planFor({ ...user, plan: "premium" });
  const realIsPremium = user?.plan === "premium" || (user && limits.allow_ai);
  const filtered = projects.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  const totalPoints = projects.reduce((s, p) => s + (p.points_count || 0), 0);

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#F4F4F5]">
      <NavBar />

      <div className="max-w-7xl mx-auto px-5 md:px-8 py-8 md:py-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-medium tracking-tight">{t("dash_studio")}</h1>
              <span className={realIsPremium ? "au-chip au-chip-red" : "au-chip"} data-testid="dashboard-plan-badge">
                {realIsPremium ? (<><Crown size={11}/> Pro</>) : t("dash_free")}
              </span>
            </div>
            <p className="text-sm text-[#A1A1AA] mt-1">{t("dash_welcome")} {user?.name || ""} · {projects.length} {t("dash_experiences")} · {totalPoints} {t("dash_points")}</p>
          </div>
          <button onClick={()=>setCreateOpen(true)} className="au-button-primary" data-testid="dashboard-new-project">
            <Plus size={15}/> {t("dash_new")}
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-[#26262C] border border-[#26262C] rounded-xl overflow-hidden mt-6">
          {[
            { l: t("dash_total_exp"), v: projects.length, max: realIsPremium ? "5" : "1" },
            { l: t("dash_total_pts"), v: totalPoints, max: realIsPremium ? "∞" : `${projects.length * 5}` },
            { l: t("dash_plan"), v: realIsPremium ? "Pro" : t("dash_free") },
            { l: t("dash_member"), v: user?.created_at ? new Date(user.created_at).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : "—" },
          ].map((s, i) => (
            <div key={i} className="bg-[#0A0A0B] p-4">
              <div className="text-xs text-[#71717A]">{s.l}</div>
              <div className="text-lg font-medium tracking-tight mt-1">
                {s.v}{s.max && <span className="text-[#52525B] text-sm font-normal"> / {s.max}</span>}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 mt-8">
          <div className="relative flex-1 max-w-md">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]" />
            <input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder={t("dash_search")} className="au-input pl-9 text-sm" data-testid="dashboard-search" />
          </div>
          <div className="flex items-center bg-[#131316] border border-[#26262C] rounded-md p-0.5">
            <button onClick={()=>setView("list")} className={`p-1.5 rounded ${view === "list" ? "bg-[#26262C] text-white" : "text-[#71717A]"}`} data-testid="dashboard-view-list"><List size={14}/></button>
            <button onClick={()=>setView("grid")} className={`p-1.5 rounded ${view === "grid" ? "bg-[#26262C] text-white" : "text-[#71717A]"}`} data-testid="dashboard-view-grid"><LayoutGrid size={14}/></button>
          </div>
        </div>

        <div className="mt-5">
          {loading ? (
            <div className="text-[#71717A] py-20 text-center text-sm" data-testid="dashboard-loading">{t("loading")}</div>
          ) : filtered.length === 0 ? (
            <EmptyState onCreate={()=>setCreateOpen(true)} hasProjects={projects.length > 0} />
          ) : view === "list" ? (
            <div className="border border-[#26262C] rounded-xl overflow-hidden bg-[#131316]" data-testid="dashboard-projects-list">
              <div className="grid au-row text-[11px] text-[#71717A] uppercase tracking-wider font-medium" style={{ gridTemplateColumns: "1fr 90px 80px 130px 130px" }}>
                <div>{t("col_exp")}</div><div>{t("col_pts")}</div><div>{t("col_lang")}</div><div>{t("col_created")}</div><div className="text-right">{t("col_actions")}</div>
              </div>
              {filtered.map((p) => (
                <ListRow key={p.id} project={p} onShare={()=>setShareOpen(p)} onDelete={(e)=>onDelete(p.id, e)} navigate={navigate} />
              ))}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="dashboard-projects-grid">
              {filtered.map((p) => (
                <GridCard key={p.id} project={p} onShare={()=>setShareOpen(p)} onDelete={(e)=>onDelete(p.id, e)} />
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
              <p className="text-[#A1A1AA] mt-1 text-sm">{t("create_sub")}</p>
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
        </AnimatePresence>
      </ModalPortal>
    </div>
  );
}

function ListRow({ project, onShare, onDelete, navigate }) {
  const { t } = useI18n();
  const goto = () => navigate(`/editor/${project.id}`);
  return (
    <div onClick={goto} className="grid au-row text-sm cursor-pointer" style={{ gridTemplateColumns: "1fr 90px 80px 130px 130px" }} data-testid={`project-row-${project.id}`}>
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-md bg-[#1A1A1E] border border-[#26262C] flex items-center justify-center text-[#6366F1] flex-shrink-0 overflow-hidden">
          {project.cover_image ? <img src={publicUrl(project.cover_image)} alt="" className="w-full h-full object-cover" /> : <Folder size={14}/>}
        </div>
        <div className="min-w-0">
          <div className="font-medium truncate">{project.name}</div>
          <div className="text-xs text-[#71717A] truncate">{project.description || t("no_desc")}</div>
        </div>
      </div>
      <div className="text-[#D4D4D8] flex items-center gap-1.5 text-xs"><MapPin size={12} className="text-[#71717A]"/> {project.points_count || 0}</div>
      <div className="text-[#D4D4D8] flex items-center gap-1.5 text-xs"><Languages size={12} className="text-[#71717A]"/> {project.languages?.length || 1}</div>
      <div className="text-[#A1A1AA] text-xs">{new Date(project.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</div>
      <div className="flex items-center justify-end gap-1" onClick={(e)=>e.stopPropagation()}>
        <button onClick={(e)=>{e.stopPropagation(); navigate(`/editor/${project.id}`);}} className="p-1.5 hover:bg-[#26262C] rounded-md text-[#A1A1AA] hover:text-white" data-testid={`edit-project-${project.id}`}><Edit3 size={13}/></button>
        <button onClick={(e)=>{e.stopPropagation(); onShare();}} className="p-1.5 hover:bg-[#26262C] rounded-md text-[#A1A1AA] hover:text-white" data-testid={`share-project-${project.id}`}><Share2 size={13}/></button>
        <button onClick={onDelete} className="p-1.5 hover:bg-[#26262C] rounded-md text-[#A1A1AA] hover:text-[#C7D2FE]" data-testid={`delete-project-${project.id}`}><Trash2 size={13}/></button>
      </div>
    </div>
  );
}

function GridCard({ project, onShare, onDelete }) {
  const { t } = useI18n();
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="au-card overflow-hidden flex flex-col" data-testid={`project-card-${project.id}`}>
      <Link to={`/editor/${project.id}`} className="block">
        <div className="h-36 bg-[#0E0E11] relative overflow-hidden">
          {project.cover_image ? (
            <img src={publicUrl(project.cover_image)} alt="" className="w-full h-full object-cover opacity-90" />
          ) : (
            <div className="absolute inset-0 au-grid-bg opacity-50" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#0A0A0B]" />
          <div className="absolute top-2.5 left-2.5 flex gap-1.5">
            <span className="au-chip backdrop-blur bg-black/50 border-white/10 text-white"><MapPin size={10}/> {project.points_count || 0}</span>
            <span className="au-chip backdrop-blur bg-black/50 border-white/10 text-white"><Languages size={10}/> {project.languages?.length || 1}</span>
          </div>
        </div>
      </Link>
      <div className="p-4 flex-1 flex flex-col">
        <div className="font-medium truncate">{project.name}</div>
        <div className="text-xs text-[#71717A] mt-1 line-clamp-2 min-h-[32px]">{project.description || t("no_desc")}</div>
        <div className="mt-3 text-[11px] text-[#52525B] font-mono">{new Date(project.created_at).toLocaleDateString()}</div>
        <div className="mt-3 flex items-center gap-1.5 pt-3 border-t border-[#26262C]">
          <Link to={`/editor/${project.id}`} className="flex-1 au-button-soft text-xs py-1.5"><Edit3 size={12}/></Link>
          <button onClick={onShare} className="au-button-soft text-xs py-1.5 px-2.5"><Share2 size={12}/></button>
          <button onClick={onDelete} className="au-button-soft text-xs py-1.5 px-2.5 hover:!text-[#C7D2FE]"><Trash2 size={12}/></button>
        </div>
      </div>
    </motion.div>
  );
}

function EmptyState({ onCreate, hasProjects }) {
  const { t } = useI18n();
  return (
    <div className="text-center py-20 border border-dashed border-[#26262C] rounded-xl bg-[#131316]" data-testid="dashboard-empty">
      <div className="w-12 h-12 rounded-full bg-[#1A1A1E] border border-[#26262C] flex items-center justify-center text-[#6366F1] mx-auto"><Plus size={20}/></div>
      <div className="mt-5 text-xl font-medium tracking-tight">{hasProjects ? t("no_results") : t("empty_title")}</div>
      <p className="text-[#A1A1AA] text-sm mt-2 max-w-md mx-auto">{hasProjects ? t("no_results_sub") : t("empty_sub")}</p>
      {!hasProjects && <button onClick={onCreate} className="au-button-primary mt-6" data-testid="dashboard-empty-cta"><Plus size={14}/> {t("empty_cta")}</button>}
    </div>
  );
}

export function ModalPortal({ children }) {
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}

export function Modal({ children, onClose, testId }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-sm px-4" onClick={onClose} data-testid={testId}>
      <motion.div initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }} className="bg-[#131316] rounded-2xl p-7 w-full max-w-lg relative border border-[#26262C] shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e)=>e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-3 right-3 p-1.5 hover:bg-[#26262C] rounded-md text-[#A1A1AA]" data-testid="modal-close"><X size={16}/></button>
        {children}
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
      <p className="text-[#A1A1AA] mt-1 text-sm">{t("share_sub")}</p>
      <div className="mt-6 flex flex-col items-center">
        <div className="bg-white p-3 rounded-xl border border-[#26262C]">
          <QRImage value={url} size={208} />
        </div>
        <DownloadQRButton value={url} name={`akily-echo-${project.slug}`} className="au-button-ghost mt-3 text-xs" data-testid="share-qr-download">
          {t("share_download_qr")}
        </DownloadQRButton>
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
