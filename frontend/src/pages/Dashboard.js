import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Plus, MapPin, Languages, Trash2, Edit3, Share2, Crown, X } from "lucide-react";
import NavBar from "../components/NavBar";
import { api, fileUrl } from "../lib/api";
import { useAuth } from "../context/AuthContext";

const PROJECT_PLACEHOLDER = "https://images.unsplash.com/photo-1749738994328-ddbe4a0a1420?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA2ODl8MHwxfHNlYXJjaHwyfHxtaXN0eSUyMGZvcmVzdCUyMHBhdGglMjBuYXR1cmUlMjBsYW5kc2NhcGV8ZW58MHx8fHwxNzc4MjE1MzQ0fDA&ixlib=rb-4.1.0&q=85";

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(null); // project obj
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/projects");
      setProjects(data);
    } catch {
      toast.error("Impossible de charger les projets");
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const onCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const { data } = await api.post("/projects", { name, description, languages: ["fr"], translations: [{ language: "fr", name, description }] });
      toast.success("Expérience créée");
      setCreateOpen(false);
      setName(""); setDescription("");
      navigate(`/editor/${data.id}`);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Erreur de création");
    } finally { setCreating(false); }
  };

  const onDelete = async (id) => {
    if (!window.confirm("Supprimer cette expérience ?")) return;
    try {
      await api.delete(`/projects/${id}`);
      toast.success("Supprimée");
      setProjects(projects.filter(p => p.id !== id));
    } catch { toast.error("Erreur"); }
  };

  const isPremium = user?.plan === "premium";

  return (
    <div className="min-h-screen bg-[#F5F5F0]">
      <NavBar />

      <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-16 py-12 md:py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="label-eyebrow">Bienvenue {user?.name || ""}</span>
            <h1 className="font-serif-display text-5xl md:text-6xl mt-3">Vos expériences</h1>
            <p className="text-[#595959] mt-2">{projects.length} expérience{projects.length > 1 ? "s" : ""} · Plan {isPremium ? "Premium" : "Gratuit"}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className={isPremium ? "au-chip au-chip-gold" : "au-chip"} data-testid="dashboard-plan-badge">
              {isPremium ? <><Crown size={12}/> Premium</> : "Gratuit"}
            </span>
            <button onClick={()=>setCreateOpen(true)} className="au-button-primary" data-testid="dashboard-new-project">
              <Plus size={16}/> Nouvelle expérience
            </button>
          </div>
        </div>

        <div className="au-divider my-10" />

        {loading ? (
          <div className="text-[#595959]" data-testid="dashboard-loading">Chargement…</div>
        ) : projects.length === 0 ? (
          <EmptyState onCreate={()=>setCreateOpen(true)} />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="dashboard-projects-grid">
            {projects.map((p) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="au-card overflow-hidden flex flex-col"
                data-testid={`project-card-${p.id}`}
              >
                <div className="h-44 bg-[#ECECE5] relative overflow-hidden">
                  <img src={p.cover_image ? fileUrl(p.cover_image) : PROJECT_PLACEHOLDER} alt={p.name} className="w-full h-full object-cover" />
                  <div className="absolute top-3 left-3 flex gap-2">
                    <span className="au-chip backdrop-blur bg-white/70">
                      <MapPin size={11}/> {p.points_count || 0}
                    </span>
                    <span className="au-chip backdrop-blur bg-white/70">
                      <Languages size={11}/> {p.languages?.length || 1}
                    </span>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="font-serif-display text-2xl">{p.name}</div>
                  <div className="text-sm text-[#595959] mt-1 line-clamp-2 min-h-[40px]">{p.description || "Sans description"}</div>
                  <div className="mt-3 text-xs text-[#595959]">Créée le {new Date(p.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</div>
                  <div className="mt-5 flex items-center gap-2 pt-4 border-t border-[#E2E2D9]">
                    <Link to={`/editor/${p.id}`} className="flex-1 au-button-ghost text-sm py-2" data-testid={`edit-project-${p.id}`}>
                      <Edit3 size={14}/> Éditer
                    </Link>
                    <button onClick={()=>setShareOpen(p)} className="au-button-ghost text-sm py-2 px-3" title="Partager" data-testid={`share-project-${p.id}`}>
                      <Share2 size={14}/>
                    </button>
                    <button onClick={()=>onDelete(p.id)} className="au-button-ghost text-sm py-2 px-3 hover:text-[#8C3A3A]" title="Supprimer" data-testid={`delete-project-${p.id}`}>
                      <Trash2 size={14}/>
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Create modal */}
      <AnimatePresence>
        {createOpen && (
          <Modal onClose={()=>setCreateOpen(false)} testId="create-modal">
            <div className="font-serif-display text-3xl">Nouvelle expérience</div>
            <p className="text-[#595959] mt-2 text-sm">Donnez-lui un nom — vous pourrez tout modifier ensuite.</p>
            <form onSubmit={onCreate} className="mt-8 space-y-5">
              <div>
                <label className="label-eyebrow">Nom</label>
                <input value={name} onChange={(e)=>setName(e.target.value)} className="au-input mt-2" placeholder="Sentier des échos" required data-testid="create-project-name" />
              </div>
              <div>
                <label className="label-eyebrow">Description (optionnelle)</label>
                <textarea value={description} onChange={(e)=>setDescription(e.target.value)} className="au-input mt-2 min-h-[100px]" placeholder="Quelques mots pour présenter votre expérience…" data-testid="create-project-description" />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button type="button" onClick={()=>setCreateOpen(false)} className="au-button-ghost" data-testid="create-project-cancel">Annuler</button>
                <button type="submit" disabled={creating} className="au-button-primary" data-testid="create-project-submit">{creating ? "Création…" : "Créer"}</button>
              </div>
            </form>
          </Modal>
        )}
        {shareOpen && (
          <ShareModal project={shareOpen} onClose={()=>setShareOpen(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

function Modal({ children, onClose, testId }) {
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11111199] backdrop-blur-sm px-4"
      onClick={onClose}
      data-testid={testId}
    >
      <motion.div
        initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}
        className="bg-[#F5F5F0] rounded-3xl p-8 md:p-10 w-full max-w-lg relative border border-[#E2E2D9]"
        onClick={(e)=>e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-4 right-4 p-2 hover:bg-black/5 rounded-full" data-testid="modal-close"><X size={18}/></button>
        {children}
      </motion.div>
    </motion.div>
  );
}

function ShareModal({ project, onClose }) {
  const [data, setData] = useState(null);
  const qrUrl = `${process.env.REACT_APP_BACKEND_URL}/api/projects/${project.id}/qr`;

  useEffect(() => {
    api.get(`/projects/${project.id}/share`).then(r => setData(r.data));
  }, [project.id]);

  const onCopy = () => {
    navigator.clipboard.writeText(data?.url || "");
    toast.success("Lien copié");
  };

  return (
    <Modal onClose={onClose} testId="share-modal">
      <div className="font-serif-display text-3xl">Partager «&nbsp;{project.name}&nbsp;»</div>
      <p className="text-[#595959] mt-2 text-sm">Un scan, et l'expérience commence.</p>
      <div className="mt-8 flex flex-col items-center">
        <div className="bg-white p-4 rounded-2xl border border-[#E2E2D9]">
          <img src={qrUrl} alt="QR Code" className="w-56 h-56" data-testid="share-qr-image" />
        </div>
        <a href={qrUrl} download={`auralia-${project.slug}.png`} className="au-button-ghost mt-4 text-sm" data-testid="share-qr-download">Télécharger le QR</a>
      </div>
      <div className="mt-6">
        <label className="label-eyebrow">Lien public</label>
        <div className="flex items-center gap-2 mt-2">
          <input readOnly value={data?.url || ""} className="au-input flex-1 text-sm" data-testid="share-url" />
          <button onClick={onCopy} className="au-button-primary text-sm" data-testid="share-copy">Copier</button>
        </div>
      </div>
    </Modal>
  );
}

function EmptyState({ onCreate }) {
  return (
    <div className="text-center py-24 border border-dashed border-[#E2E2D9] rounded-3xl bg-white" data-testid="dashboard-empty">
      <div className="font-serif-display text-4xl">Le silence avant l'histoire.</div>
      <p className="text-[#595959] mt-3 max-w-md mx-auto">Aucune expérience pour l'instant. Créez votre premier parcours immersif en moins de 5 minutes.</p>
      <button onClick={onCreate} className="au-button-primary mt-8" data-testid="dashboard-empty-cta"><Plus size={16}/> Créer ma première expérience</button>
    </div>
  );
}
