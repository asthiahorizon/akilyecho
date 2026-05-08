import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, MapPin, Trash2, Save, Upload, Music, Image as ImageIcon, Share2, Languages as LangIcon, Plus, X, Settings2 } from "lucide-react";
import { api, fileUrl } from "../lib/api";
import Logo from "../components/Logo";

const LANGUAGES = [
  { code: "fr", label: "Français", flag: "FR" },
  { code: "en", label: "English", flag: "EN" },
  { code: "de", label: "Deutsch", flag: "DE" },
  { code: "it", label: "Italiano", flag: "IT" },
];

// Dark CartoDB tiles (no API key required)
const TILE_URL = "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

const buildIcon = (n) => L.divIcon({
  html: `<div class="au-marker">${n}</div>`,
  className: "au-marker-wrapper",
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

function MapClickHandler({ onClick, disabled }) {
  useMapEvents({
    click(e) { if (!disabled) onClick(e.latlng); },
  });
  return null;
}

function FlyTo({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.flyTo(center, zoom || map.getZoom(), { duration: 0.7 });
  }, [center, zoom, map]);
  return null;
}

function DraggableMarker({ position, icon, onDragEnd, onClick }) {
  const ref = useRef(null);
  const eventHandlers = useMemo(() => ({
    click() { if (onClick) onClick(); },
    dragend() {
      const m = ref.current;
      if (m) {
        const ll = m.getLatLng();
        onDragEnd?.(ll);
      }
    }
  }), [onClick, onDragEnd]);
  return (
    <Marker
      ref={ref}
      position={position}
      icon={icon}
      draggable={true}
      eventHandlers={eventHandlers}
    />
  );
}

export default function ProjectEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [points, setPoints] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeLang, setActiveLang] = useState("fr");
  const [shareOpen, setShareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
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
    : [46.603354, 1.888334];

  const onMapClick = async (latlng) => {
    if (!project) return;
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
    if (idx === -1) trs.push({ language: lang, title: "", description: "", audio_url: "", [field]: value });
    else trs[idx] = { ...trs[idx], [field]: value };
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
    } finally { e.target.value = ""; }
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
    } catch (err) { toast.dismiss(t); toast.error(err.response?.data?.detail || "Échec upload"); }
    finally { e.target.value = ""; }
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
    } catch (err) { toast.dismiss(t); toast.error(err.response?.data?.detail || "Échec upload"); }
    finally { e.target.value = ""; }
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
    } catch (e) { toast.error(e.response?.data?.detail || "Erreur"); }
  };

  const toggleLanguage = (code) => {
    const langs = project.languages.includes(code)
      ? project.languages.filter(l => l !== code)
      : [...project.languages, code];
    if (langs.length === 0) { toast.error("Au moins une langue"); return; }
    saveProject({ languages: langs });
  };

  if (loading || !project) {
    return <div className="min-h-screen flex items-center justify-center bg-[#0A0A0B] text-[#71717A]">…</div>;
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#0A0A0B] text-[#F4F4F5]">
      {/* TOP BAR */}
      <div className="h-14 px-4 md:px-6 flex items-center justify-between border-b border-[#26262C] bg-[#0A0A0B] z-30 flex-shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/dashboard" className="p-1.5 hover:bg-[#26262C] rounded-md text-[#A1A1AA] hover:text-white" data-testid="editor-back"><ArrowLeft size={16}/></Link>
          <div className="hidden md:block"><Logo size={18}/></div>
          <div className="h-4 w-px bg-[#26262C] hidden md:block" />
          <input
            value={project.name}
            onChange={(e)=>setProject({...project, name: e.target.value})}
            onBlur={()=>saveProject()}
            className="font-medium text-base bg-transparent outline-none truncate min-w-0 hover:bg-[#131316] focus:bg-[#131316] px-2 py-1 rounded-md"
            data-testid="editor-project-name"
          />
          <span className="au-chip text-[10px] hidden md:inline-flex">
            <span className="au-dot au-dot-live" /> auto-save
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={()=>setSettingsOpen(true)} className="au-button-soft" data-testid="editor-settings"><Settings2 size={13}/> Réglages</button>
          <button onClick={()=>setShareOpen(true)} className="au-button-soft" data-testid="editor-share"><Share2 size={13}/> Partager</button>
        </div>
      </div>

      {/* MAIN */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-[260px_1fr] lg:grid-cols-[260px_1fr_380px] overflow-hidden">
        {/* LEFT SIDEBAR */}
        <aside className="border-r border-[#26262C] bg-[#0E0E11] overflow-y-auto p-4 hidden md:block">
          <div className="text-[11px] uppercase tracking-wider text-[#71717A] font-medium px-2 mb-2">Points · {points.length}</div>
          <div className="space-y-0.5">
            {points.map((p, i) => {
              const tr = p.translations?.find(t => t.language === activeLang) || p.translations?.[0];
              return (
                <button
                  key={p.id}
                  onClick={()=>setSelectedId(p.id)}
                  className={`w-full text-left p-2 rounded-md text-sm transition-colors flex items-center gap-2.5 ${selectedId === p.id ? "bg-[#B91C1C]/15 border border-[#B91C1C]/40" : "border border-transparent hover:bg-[#1A1A1E]"}`}
                  data-testid={`editor-point-list-${p.id}`}
                >
                  <span className="w-5 h-5 rounded-full bg-[#B91C1C] text-white text-[10px] flex items-center justify-center flex-shrink-0">{i+1}</span>
                  <span className="truncate">{tr?.title || `Point ${i+1}`}</span>
                </button>
              );
            })}
            {points.length === 0 && (
              <div className="text-xs text-[#71717A] p-3 border border-dashed border-[#26262C] rounded-md text-center">
                Cliquez sur la carte pour ajouter votre premier point.
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-[#26262C]">
            <div className="text-[11px] uppercase tracking-wider text-[#71717A] font-medium px-2 mb-2 flex items-center gap-1.5"><LangIcon size={11}/> Langues</div>
            <div className="grid grid-cols-2 gap-1.5">
              {LANGUAGES.map(l => {
                const active = project.languages.includes(l.code);
                return (
                  <button
                    key={l.code}
                    onClick={()=>toggleLanguage(l.code)}
                    className={`px-2.5 py-1.5 rounded-md text-xs border transition-colors ${active ? "bg-[#B91C1C]/15 text-white border-[#B91C1C]/40" : "bg-[#131316] text-[#A1A1AA] border-[#26262C] hover:border-[#34343A]"}`}
                    data-testid={`editor-lang-${l.code}`}
                  >
                    <span className="font-mono text-[10px] mr-1.5 opacity-60">{l.flag}</span>
                    {l.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#26262C]">
            <div className="text-[11px] uppercase tracking-wider text-[#71717A] font-medium px-2 mb-2 flex items-center gap-1.5"><Music size={11}/> Ambiance globale</div>
            <button onClick={()=>ambianceInputRef.current?.click()} className="au-button-soft w-full text-xs" data-testid="editor-ambiance-upload">
              <Upload size={12}/> {project.ambiance_audio ? "Remplacer" : "Ajouter"} un audio
            </button>
            <input ref={ambianceInputRef} type="file" accept="audio/*" hidden onChange={onUploadAmbiance} />
            {project.ambiance_audio && (
              <audio controls className="w-full mt-2" src={fileUrl(project.ambiance_audio)} />
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-[#26262C]">
            <div className="text-[11px] uppercase tracking-wider text-[#71717A] font-medium px-2 mb-2">Cover</div>
            <button onClick={()=>coverInputRef.current?.click()} className="w-full h-24 rounded-md border border-dashed border-[#26262C] flex items-center justify-center bg-[#131316] overflow-hidden relative group hover:border-[#34343A]" data-testid="editor-cover-upload">
              {project.cover_image ? (
                <img src={fileUrl(project.cover_image)} alt="cover" className="w-full h-full object-cover" />
              ) : (
                <div className="text-center text-[#71717A] text-xs flex flex-col items-center gap-1"><ImageIcon size={16}/> Ajouter</div>
              )}
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs">Changer</div>
            </button>
            <input ref={coverInputRef} type="file" accept="image/*" hidden onChange={onUploadCover} />
          </div>
        </aside>

        {/* MAP */}
        <div className="relative">
          <MapContainer
            key={`map-${id}`}
            center={center}
            zoom={points.length ? 15 : 6}
            className="h-full w-full"
            zoomControl={true}
          >
            <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
            <MapClickHandler onClick={onMapClick} />
            {points.map((p, i) => (
              <React.Fragment key={p.id}>
                <DraggableMarker
                  position={[p.latitude, p.longitude]}
                  icon={buildIcon(i+1)}
                  onClick={()=>setSelectedId(p.id)}
                  onDragEnd={(ll)=>updatePoint(p.id, { latitude: ll.lat, longitude: ll.lng })}
                />
                <Circle
                  center={[p.latitude, p.longitude]}
                  radius={p.trigger_radius}
                  pathOptions={{ color: "#B91C1C", fillColor: "#B91C1C", fillOpacity: selectedId === p.id ? 0.22 : 0.08, weight: selectedId === p.id ? 1.6 : 1 }}
                />
              </React.Fragment>
            ))}
            {selectedPoint && <FlyTo center={[selectedPoint.latitude, selectedPoint.longitude]} zoom={16} />}
          </MapContainer>
          <div className="absolute top-3 left-3 right-3 md:left-auto md:right-3 md:max-w-xs au-glass border border-[#26262C] rounded-lg p-3 text-xs pointer-events-none">
            <div className="label-eyebrow text-[10px]">Astuce</div>
            <div className="mt-0.5 text-[#E4E4E7]">Cliquez sur la carte pour ajouter un point. Glissez les marqueurs pour les déplacer.</div>
          </div>
        </div>

        {/* RIGHT PANEL */}
        <AnimatePresence>
          {selectedPoint && (
            <motion.aside
              initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 30, opacity: 0 }}
              className="border-l border-[#26262C] bg-[#0E0E11] overflow-y-auto p-5 absolute right-0 top-0 bottom-0 w-full max-w-[400px] lg:relative lg:max-w-none z-20"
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
        {settingsOpen && (
          <SettingsModal
            project={project}
            setProject={setProject}
            saveProject={saveProject}
            onClose={()=>setSettingsOpen(false)}
          />
        )}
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
          <div className="w-7 h-7 rounded-full bg-[#B91C1C] text-white text-xs flex items-center justify-center">{index}</div>
          <div className="text-base font-medium">Point {index}</div>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-[#26262C] rounded-md text-[#A1A1AA] hover:text-white" data-testid="editor-point-close"><X size={14}/></button>
      </div>

      {/* Lang tabs */}
      <div className="mt-5 flex border-b border-[#26262C] gap-3 overflow-x-auto">
        {project.languages.map(l => {
          const lang = LANGUAGES.find(x => x.code === l);
          const active = activeLang === l;
          return (
            <button
              key={l}
              onClick={()=>setActiveLang(l)}
              className={`pb-2 text-xs font-medium uppercase tracking-wider transition-colors whitespace-nowrap ${active ? "text-white border-b-2 border-[#B91C1C] -mb-px" : "text-[#71717A] hover:text-white"}`}
              data-testid={`editor-tab-${l}`}
            >
              <span className="font-mono mr-1.5 opacity-70">{lang?.flag || l.toUpperCase()}</span>
              {lang?.label || l.toUpperCase()}
            </button>
          );
        })}
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <label className="label-eyebrow">Titre</label>
          <input value={tr.title || ""} onChange={(e)=>onUpdateTranslation("title", e.target.value)} className="au-input mt-2" placeholder="Titre du point" data-testid="editor-point-title" />
        </div>
        <div>
          <label className="label-eyebrow">Description</label>
          <textarea value={tr.description || ""} onChange={(e)=>onUpdateTranslation("description", e.target.value)} className="au-input mt-2 min-h-[70px]" placeholder="Texte affiché dans l'app visiteur" data-testid="editor-point-description" />
        </div>

        <div>
          <label className="label-eyebrow flex items-center justify-between">
            <span>Rayon de déclenchement</span>
            <span className="text-white font-mono text-xs" data-testid="editor-radius-value">{radius} m</span>
          </label>
          <input type="range" min={5} max={200} step={5} value={radius} onChange={(e)=>onUpdate({ trigger_radius: parseInt(e.target.value) })} className="w-full mt-3" data-testid="editor-radius-slider" />
        </div>

        <div>
          <label className="label-eyebrow flex items-center gap-1"><Music size={11}/> Audio · {LANGUAGES.find(x=>x.code===activeLang)?.label}</label>
          <button onClick={()=>audioInputRef.current?.click()} className="au-button-soft w-full text-xs mt-2" data-testid="editor-point-audio-upload">
            <Upload size={12}/> {tr.audio_url ? "Remplacer l'audio" : "Téléverser un audio"}
          </button>
          <input ref={audioInputRef} type="file" accept="audio/*" hidden onChange={onUploadAudio} />
          {tr.audio_url && <audio controls className="w-full mt-2" src={fileUrl(tr.audio_url)} data-testid="editor-point-audio-preview" />}
        </div>

        <div>
          <label className="label-eyebrow">Position GPS</label>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <input type="number" step="0.000001" value={point.latitude} onChange={(e)=>onUpdate({ latitude: parseFloat(e.target.value) })} className="au-input text-xs font-mono" data-testid="editor-point-lat" />
            <input type="number" step="0.000001" value={point.longitude} onChange={(e)=>onUpdate({ longitude: parseFloat(e.target.value) })} className="au-input text-xs font-mono" data-testid="editor-point-lng" />
          </div>
        </div>

        <div className="pt-4 border-t border-[#26262C]">
          <button onClick={onDelete} className="au-button-soft w-full text-xs hover:!text-[#FCA5A5] hover:!border-[#7F1D1D]" data-testid="editor-point-delete">
            <Trash2 size={12}/> Supprimer ce point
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
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4" onClick={onClose}>
      <motion.div initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }} onClick={(e)=>e.stopPropagation()} className="bg-[#131316] rounded-2xl p-7 w-full max-w-lg border border-[#26262C]" data-testid="editor-share-modal">
        <div className="flex items-center justify-between">
          <div className="text-2xl font-medium tracking-tight">Partager</div>
          <button onClick={onClose} className="p-1.5 hover:bg-[#26262C] rounded-md text-[#A1A1AA]"><X size={14}/></button>
        </div>
        <p className="text-[#A1A1AA] text-sm mt-1">«&nbsp;{project.name}&nbsp;»</p>
        <div className="mt-5 flex flex-col items-center">
          <div className="bg-[#F4F4F5] p-3 rounded-xl border border-[#26262C]">
            <img src={qrUrl} alt="QR" className="w-52 h-52" />
          </div>
          <a href={qrUrl} download={`auralia-${project.slug}.png`} className="au-button-ghost mt-3 text-xs">Télécharger le QR</a>
        </div>
        <div className="mt-5">
          <label className="label-eyebrow">Lien public</label>
          <div className="flex items-center gap-2 mt-2">
            <input readOnly value={data?.url || ""} className="au-input flex-1 text-xs font-mono" />
            <button onClick={()=>{ navigator.clipboard.writeText(data?.url || ""); toast.success("Copié"); }} className="au-button-primary text-xs">Copier</button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function SettingsModal({ project, setProject, saveProject, onClose }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4" onClick={onClose}>
      <motion.div initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }} onClick={(e)=>e.stopPropagation()} className="bg-[#131316] rounded-2xl p-7 w-full max-w-lg border border-[#26262C]">
        <div className="flex items-center justify-between">
          <div className="text-2xl font-medium tracking-tight">Réglages du projet</div>
          <button onClick={onClose} className="p-1.5 hover:bg-[#26262C] rounded-md text-[#A1A1AA]"><X size={14}/></button>
        </div>
        <div className="mt-5 space-y-4">
          <div>
            <label className="label-eyebrow">Description publique</label>
            <textarea
              value={project.description || ""}
              onChange={(e)=>setProject({...project, description: e.target.value})}
              onBlur={()=>saveProject()}
              className="au-input mt-2 min-h-[90px]"
              placeholder="Présentation publique"
              data-testid="editor-project-description"
            />
          </div>
          <div className="text-xs text-[#71717A] p-3 bg-[#0E0E11] rounded-md border border-[#26262C] font-mono">
            slug: {project.slug}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
