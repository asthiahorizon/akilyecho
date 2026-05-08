import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, MapPin, Trash2, Save, Upload, Music, Image as ImageIcon, Share2, Languages as LangIcon, Plus } from "lucide-react";
import { api, fileUrl } from "../lib/api";
import Logo from "../components/Logo";

const LANGUAGES = [
  { code: "fr", label: "Français" },
  { code: "en", label: "English" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
];

const TILE_URL = "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";
const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

const buildIcon = (n) => L.divIcon({
  html: `<div class="au-marker">${n}</div>`,
  className: "au-marker-wrapper",
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function MapClickHandler({ onClick, disabled }) {
  useMapEvents({
    click(e) {
      if (disabled) return;
      onClick(e.latlng);
    },
  });
  return null;
}

function FlyTo({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.flyTo(center, zoom || map.getZoom(), { duration: 0.8 });
  }, [center, zoom, map]);
  return null;
}

export default function ProjectEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [points, setPoints] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeLang, setActiveLang] = useState("fr");
  const [editingProject, setEditingProject] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const fileInputRef = useRef(null);
  const coverInputRef = useRef(null);
  const ambianceInputRef = useRef(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/projects/${id}`);
      setProject(data);
      setPoints(data.points || []);
      setActiveLang(data.languages?.[0] || "fr");
    } catch {
      toast.error("Projet introuvable");
      navigate("/dashboard");
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [id]);

  const selectedPoint = useMemo(() => points.find(p => p.id === selectedId), [points, selectedId]);

  const center = points.length > 0
    ? [points[0].latitude, points[0].longitude]
    : [46.603354, 1.888334]; // France center

  const onMapClick = async (latlng) => {
    try {
      const { data } = await api.post(`/projects/${id}/points`, {
        latitude: latlng.lat,
        longitude: latlng.lng,
        trigger_radius: 25,
        point_order: points.length,
        translations: project.languages.map(l => ({ language: l, title: `Point ${points.length + 1}`, description: "", audio_url: "" })),
      });
      setPoints([...points, data]);
      setSelectedId(data.id);
      toast.success("Point ajouté");
    } catch (e) {
      toast.error(e.response?.data?.detail || "Limite atteinte — passez Premium");
    }
  };

  const updatePoint = async (pid, patch) => {
    const point = points.find(p => p.id === pid);
    if (!point) return;
    const updated = { ...point, ...patch };
    setPoints(points.map(p => p.id === pid ? updated : p));
    try {
      await api.put(`/projects/${id}/points/${pid}`, {
        latitude: updated.latitude,
        longitude: updated.longitude,
        trigger_radius: updated.trigger_radius,
        point_order: updated.point_order,
        translations: updated.translations,
      });
    } catch { toast.error("Erreur de sauvegarde"); }
  };

  const updateTranslation = (pid, lang, field, value) => {
    const point = points.find(p => p.id === pid);
    if (!point) return;
    const trs = [...(point.translations || [])];
    let idx = trs.findIndex(t => t.language === lang);
    if (idx === -1) {
      trs.push({ language: lang, title: "", description: "", audio_url: "", [field]: value });
    } else {
      trs[idx] = { ...trs[idx], [field]: value };
    }
    updatePoint(pid, { translations: trs });
  };

  const deletePoint = async (pid) => {
    if (!window.confirm("Supprimer ce point ?")) return;
    try {
      await api.delete(`/projects/${id}/points/${pid}`);
      setPoints(points.filter(p => p.id !== pid));
      setSelectedId(null);
      toast.success("Point supprimé");
    } catch { toast.error("Erreur"); }
  };

  const onUploadAudio = async (e, pid) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const t = toast.loading("Upload audio…");
    try {
      const { data } = await api.post("/upload/audio", fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.dismiss(t); toast.success("Audio uploadé");
      updateTranslation(pid, activeLang, "audio_url", data.path);
    } catch (err) {
      toast.dismiss(t); toast.error(err.response?.data?.detail || "Échec upload");
    } finally {
      e.target.value = "";
    }
  };

  const onUploadCover = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const t = toast.loading("Upload image…");
    try {
      const { data } = await api.post("/upload/image", fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.dismiss(t); toast.success("Image uploadée");
      saveProject({ cover_image: data.path });
    } catch (err) {
      toast.dismiss(t); toast.error(err.response?.data?.detail || "Échec upload");
    } finally { e.target.value = ""; }
  };

  const onUploadAmbiance = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const t = toast.loading("Upload ambiance…");
    try {
      const { data } = await api.post("/upload/audio", fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.dismiss(t); toast.success("Ambiance uploadée");
      saveProject({ ambiance_audio: data.path });
    } catch (err) {
      toast.dismiss(t); toast.error(err.response?.data?.detail || "Échec upload");
    } finally { e.target.value = ""; }
  };

  const saveProject = async (patch = {}) => {
    if (!project) return;
    const merged = { ...project, ...patch };
    try {
      await api.put(`/projects/${id}`, {
        name: merged.name,
        description: merged.description || "",
        cover_image: merged.cover_image || "",
        ambiance_audio: merged.ambiance_audio || "",
        languages: merged.languages,
        translations: merged.translations || [],
      });
      setProject(merged);
      toast.success("Sauvegardé");
    } catch (e) { toast.error(e.response?.data?.detail || "Erreur"); }
  };

  const toggleLanguage = (code) => {
    const langs = project.languages.includes(code)
      ? project.languages.filter(l => l !== code)
      : [...project.languages, code];
    if (langs.length === 0) { toast.error("Au moins une langue"); return; }
    saveProject({ languages: langs });
  };

  if (loading || !project) return <div className="min-h-screen flex items-center justify-center bg-[#F5F5F0]">…</div>;

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#F5F5F0]">
      {/* TOP BAR */}
      <div className="h-16 px-4 md:px-8 flex items-center justify-between border-b border-[#E2E2D9] bg-white/80 backdrop-blur-md z-30">
        <div className="flex items-center gap-4 min-w-0">
          <Link to="/dashboard" className="p-2 hover:bg-black/5 rounded-full" data-testid="editor-back"><ArrowLeft size={18}/></Link>
          <div className="hidden md:block"><Logo /></div>
          <div className="h-6 w-px bg-[#E2E2D9] hidden md:block" />
          <input
            value={project.name}
            onChange={(e)=>setProject({...project, name: e.target.value})}
            onBlur={()=>saveProject()}
            className="font-serif-display text-2xl bg-transparent outline-none truncate min-w-0"
            data-testid="editor-project-name"
          />
        </div>
        <div className="flex items-center gap-2">
          <button onClick={()=>setShareOpen(true)} className="au-button-ghost text-sm" data-testid="editor-share"><Share2 size={14}/> Partager</button>
          <button onClick={()=>saveProject()} className="au-button-primary text-sm" data-testid="editor-save"><Save size={14}/> Enregistrer</button>
        </div>
      </div>

      {/* MAIN */}
      <div className="flex-1 grid md:grid-cols-[320px_1fr] lg:grid-cols-[320px_1fr_400px] overflow-hidden">
        {/* LEFT SIDEBAR */}
        <aside className="border-r border-[#E2E2D9] bg-white overflow-y-auto p-6 hidden md:block">
          <span className="label-eyebrow">Cover</span>
          <button onClick={()=>coverInputRef.current?.click()} className="mt-3 w-full h-32 rounded-2xl border border-dashed border-[#E2E2D9] flex items-center justify-center bg-[#F5F5F0] overflow-hidden relative group" data-testid="editor-cover-upload">
            {project.cover_image ? (
              <img src={fileUrl(project.cover_image)} alt="cover" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center text-[#595959] text-sm flex flex-col items-center gap-1"><ImageIcon size={20}/> Ajouter une image</div>
            )}
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs">Changer</div>
          </button>
          <input ref={coverInputRef} type="file" accept="image/*" hidden onChange={onUploadCover} />

          <div className="mt-8">
            <span className="label-eyebrow">Description</span>
            <textarea
              value={project.description || ""}
              onChange={(e)=>setProject({...project, description: e.target.value})}
              onBlur={()=>saveProject()}
              className="au-input mt-2 min-h-[80px] text-sm"
              placeholder="Présentation publique de l'expérience"
              data-testid="editor-project-description"
            />
          </div>

          <div className="mt-8">
            <span className="label-eyebrow flex items-center gap-1"><LangIcon size={11}/> Langues</span>
            <div className="mt-3 flex flex-wrap gap-2">
              {LANGUAGES.map(l => (
                <button
                  key={l.code}
                  onClick={()=>toggleLanguage(l.code)}
                  className={`px-3 py-1 rounded-full text-xs border transition-colors ${project.languages.includes(l.code) ? "bg-[#2E4A3D] text-white border-[#2E4A3D]" : "bg-white text-[#595959] border-[#E2E2D9] hover:border-[#2E4A3D]"}`}
                  data-testid={`editor-lang-${l.code}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8">
            <span className="label-eyebrow flex items-center gap-1"><Music size={11}/> Ambiance globale</span>
            <button onClick={()=>ambianceInputRef.current?.click()} className="au-button-ghost mt-3 w-full text-sm" data-testid="editor-ambiance-upload">
              <Upload size={14}/> {project.ambiance_audio ? "Remplacer" : "Ajouter"} un audio
            </button>
            <input ref={ambianceInputRef} type="file" accept="audio/*" hidden onChange={onUploadAmbiance} />
            {project.ambiance_audio && (
              <audio controls className="w-full mt-3" src={fileUrl(project.ambiance_audio)} />
            )}
          </div>

          <div className="mt-8">
            <span className="label-eyebrow">Points GPS · {points.length}</span>
            <div className="mt-3 space-y-1">
              {points.map((p, i) => {
                const tr = p.translations?.find(t => t.language === activeLang) || p.translations?.[0];
                return (
                  <button
                    key={p.id}
                    onClick={()=>setSelectedId(p.id)}
                    className={`w-full text-left p-3 rounded-xl border text-sm transition-colors ${selectedId === p.id ? "border-[#2E4A3D] bg-[#2E4A3D]/5" : "border-transparent hover:bg-black/5"}`}
                    data-testid={`editor-point-list-${p.id}`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#2E4A3D] text-white text-[10px] flex items-center justify-center">{i+1}</span>
                      <span className="font-medium truncate">{tr?.title || `Point ${i+1}`}</span>
                    </div>
                  </button>
                );
              })}
              {points.length === 0 && (
                <div className="text-xs text-[#595959] p-3">Cliquez sur la carte pour ajouter votre premier point.</div>
              )}
            </div>
          </div>
        </aside>

        {/* MAP */}
        <div className="relative">
          <MapContainer center={center} zoom={points.length ? 15 : 6} className="h-full w-full" zoomControl={true}>
            <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
            <MapClickHandler onClick={onMapClick} />
            {points.map((p, i) => (
              <React.Fragment key={p.id}>
                <Marker
                  position={[p.latitude, p.longitude]}
                  icon={buildIcon(i+1)}
                  eventHandlers={{ click: () => setSelectedId(p.id) }}
                  draggable
                  ref={null}
                  
                />
                <Circle
                  center={[p.latitude, p.longitude]}
                  radius={p.trigger_radius}
                  pathOptions={{ color: "#2E4A3D", fillColor: "#2E4A3D", fillOpacity: selectedId === p.id ? 0.18 : 0.08, weight: selectedId === p.id ? 2 : 1 }}
                />
              </React.Fragment>
            ))}
            {selectedPoint && <FlyTo center={[selectedPoint.latitude, selectedPoint.longitude]} zoom={16} />}
          </MapContainer>
          <div className="absolute top-4 left-4 right-4 md:left-auto md:right-4 md:max-w-xs au-glass border border-[#E2E2D9] rounded-2xl p-4 text-xs text-[#595959] pointer-events-none">
            <div className="label-eyebrow text-[10px]">Astuce</div>
            <div className="mt-1 text-[#111] text-sm">Cliquez sur la carte pour ajouter un point GPS.</div>
          </div>
        </div>

        {/* RIGHT PANEL */}
        <AnimatePresence>
          {selectedPoint && (
            <motion.aside
              initial={{ x: 50, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 50, opacity: 0 }}
              className="border-l border-[#E2E2D9] bg-white overflow-y-auto p-6 absolute right-0 top-0 bottom-0 w-full max-w-[400px] lg:relative lg:max-w-none z-20"
              data-testid="editor-point-panel"
            >
              <PointPanel
                key={selectedPoint.id}
                point={selectedPoint}
                project={project}
                index={points.findIndex(p => p.id === selectedPoint.id) + 1}
                activeLang={activeLang}
                setActiveLang={setActiveLang}
                onUpdate={(patch) => updatePoint(selectedPoint.id, patch)}
                onUpdateTranslation={(field, value) => updateTranslation(selectedPoint.id, activeLang, field, value)}
                onUploadAudio={(e) => onUploadAudio(e, selectedPoint.id)}
                onClose={() => setSelectedId(null)}
                onDelete={() => deletePoint(selectedPoint.id)}
              />
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {shareOpen && <ShareModalEditor project={project} onClose={()=>setShareOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}

function PointPanel({ point, project, index, activeLang, setActiveLang, onUpdate, onUpdateTranslation, onUploadAudio, onClose, onDelete }) {
  const tr = point.translations?.find(t => t.language === activeLang) || { title: "", description: "", audio_url: "" };
  const radius = point.trigger_radius;
  const audioInputRef = useRef(null);

  return (
    <div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[#2E4A3D] text-white text-sm flex items-center justify-center">{index}</div>
          <div className="font-serif-display text-2xl">Point {index}</div>
        </div>
        <button onClick={onClose} className="text-[#595959] hover:text-[#111] text-sm" data-testid="editor-point-close">Fermer</button>
      </div>

      {/* Lang tabs */}
      <div className="mt-6 flex border-b border-[#E2E2D9] gap-4">
        {project.languages.map(l => {
          const lang = LANGUAGES.find(x => x.code === l);
          const active = activeLang === l;
          return (
            <button
              key={l}
              onClick={()=>setActiveLang(l)}
              className={`pb-2 text-sm transition-colors ${active ? "text-[#111] border-b-2 border-[#2E4A3D] -mb-px" : "text-[#595959] hover:text-[#111]"}`}
              data-testid={`editor-tab-${l}`}
            >
              {lang?.label || l.toUpperCase()}
            </button>
          );
        })}
      </div>

      <div className="mt-6 space-y-5">
        <div>
          <label className="label-eyebrow">Titre</label>
          <input
            value={tr.title || ""}
            onChange={(e)=>onUpdateTranslation("title", e.target.value)}
            className="au-input mt-2"
            placeholder="Titre du point"
            data-testid="editor-point-title"
          />
        </div>
        <div>
          <label className="label-eyebrow">Description (optionnelle)</label>
          <textarea
            value={tr.description || ""}
            onChange={(e)=>onUpdateTranslation("description", e.target.value)}
            className="au-input mt-2 min-h-[80px]"
            placeholder="Texte affiché sous le point dans l'app visiteur"
            data-testid="editor-point-description"
          />
        </div>

        <div>
          <label className="label-eyebrow flex items-center justify-between">
            <span>Rayon de déclenchement</span>
            <span className="text-[#111] font-medium" data-testid="editor-radius-value">{radius} m</span>
          </label>
          <input
            type="range" min={5} max={200} step={5}
            value={radius}
            onChange={(e)=>onUpdate({ trigger_radius: parseInt(e.target.value) })}
            className="w-full mt-3 accent-[#2E4A3D]"
            data-testid="editor-radius-slider"
          />
        </div>

        <div>
          <label className="label-eyebrow flex items-center gap-1"><Music size={11}/> Audio · {LANGUAGES.find(x=>x.code===activeLang)?.label}</label>
          <button onClick={()=>audioInputRef.current?.click()} className="au-button-ghost mt-3 w-full text-sm" data-testid="editor-point-audio-upload">
            <Upload size={14}/> {tr.audio_url ? "Remplacer l'audio" : "Téléverser un audio"}
          </button>
          <input ref={audioInputRef} type="file" accept="audio/*" hidden onChange={onUploadAudio} />
          {tr.audio_url && (
            <audio controls className="w-full mt-3" src={fileUrl(tr.audio_url)} data-testid="editor-point-audio-preview" />
          )}
        </div>

        <div>
          <label className="label-eyebrow">Position GPS</label>
          <div className="grid grid-cols-2 gap-3 mt-2">
            <input type="number" step="0.000001" value={point.latitude} onChange={(e)=>onUpdate({ latitude: parseFloat(e.target.value) })} className="au-input text-xs" data-testid="editor-point-lat" />
            <input type="number" step="0.000001" value={point.longitude} onChange={(e)=>onUpdate({ longitude: parseFloat(e.target.value) })} className="au-input text-xs" data-testid="editor-point-lng" />
          </div>
        </div>

        <div className="pt-6 border-t border-[#E2E2D9]">
          <button onClick={onDelete} className="au-button-ghost w-full text-sm hover:text-[#8C3A3A] hover:border-[#8C3A3A]" data-testid="editor-point-delete">
            <Trash2 size={14}/> Supprimer ce point
          </button>
        </div>
      </div>
    </div>
  );
}

function ShareModalEditor({ project, onClose }) {
  const qrUrl = `${process.env.REACT_APP_BACKEND_URL}/api/projects/${project.id}/qr`;
  const [data, setData] = useState(null);
  useEffect(() => { api.get(`/projects/${project.id}/share`).then(r => setData(r.data)); }, [project.id]);
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11111199] backdrop-blur-sm px-4" onClick={onClose}
    >
      <motion.div
        initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}
        onClick={(e)=>e.stopPropagation()}
        className="bg-[#F5F5F0] rounded-3xl p-10 w-full max-w-lg border border-[#E2E2D9]"
        data-testid="editor-share-modal"
      >
        <div className="font-serif-display text-3xl">Partager «&nbsp;{project.name}&nbsp;»</div>
        <div className="mt-8 flex flex-col items-center">
          <div className="bg-white p-4 rounded-2xl border border-[#E2E2D9]">
            <img src={qrUrl} alt="QR" className="w-56 h-56" />
          </div>
          <a href={qrUrl} download={`auralia-${project.slug}.png`} className="au-button-ghost mt-4 text-sm">Télécharger le QR</a>
        </div>
        <div className="mt-6">
          <label className="label-eyebrow">Lien public</label>
          <div className="flex items-center gap-2 mt-2">
            <input readOnly value={data?.url || ""} className="au-input flex-1 text-sm" />
            <button onClick={()=>{ navigator.clipboard.writeText(data?.url || ""); toast.success("Copié"); }} className="au-button-primary text-sm">Copier</button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
