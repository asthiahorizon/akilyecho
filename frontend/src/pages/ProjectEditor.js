import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { GoogleMap, useJsApiLoader, Marker, Circle } from "@react-google-maps/api";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, Trash2, Upload, Music, Image as ImageIcon, Share2, Languages as LangIcon, X, Settings2, Plus, Search, Check } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getProject, updateProject, createPoint, updatePoint as savePoint, deletePoint, uploadFile } from "../lib/db";
import { publicUrl } from "../lib/supabase";
import { LANGUAGES, langMeta } from "../lib/languages";
import Logo from "../components/Logo";
import { ModalPortal, Modal, QRImage } from "./Dashboard";

const GOOGLE_MAPS_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;

// Dark map style (Google Maps custom styling)
const DARK_MAP_STYLES = [
  { elementType: "geometry", stylers: [{ color: "#1d1d20" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1d1d20" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#a1a1aa" }] },
  { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#d4d4d8" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#71717a" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#22312a" }] },
  { featureType: "poi.park", elementType: "labels.text.fill", stylers: [{ color: "#6b7864" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#2a2a2e" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#1d1d20" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#9ca3af" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#3a3a3e" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#262626" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0a0a0b" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#3f3f46" }] },
];

const MAP_OPTIONS = {
  styles: DARK_MAP_STYLES,
  disableDefaultUI: false,
  zoomControl: true,
  mapTypeControl: false,
  fullscreenControl: false,
  streetViewControl: false,
  clickableIcons: false,
  gestureHandling: "greedy",
  backgroundColor: "#0e0e11",
};

const containerStyle = { width: "100%", height: "100%" };

const FRANCE_CENTER = { lat: 46.603354, lng: 1.888334 };

export default function ProjectEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [points, setPoints] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeLang, setActiveLang] = useState("fr");
  const [shareOpen, setShareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [langPickerOpen, setLangPickerOpen] = useState(false);
  const coverInputRef = useRef(null);
  const ambianceInputRef = useRef(null);
  const mapRef = useRef(null);

  const { isLoaded: mapsLoaded } = useJsApiLoader({
    googleMapsApiKey: GOOGLE_MAPS_KEY,
    id: "auralia-google-maps",
  });

  const load = async () => {
    setLoading(true);
    try {
      const data = await getProject(id);
      setProject(data);
      setPoints(data.points || []);
      setActiveLang(data.languages?.[0] || "fr");
    } catch (e) {
      toast.error(e.message || "Projet introuvable");
      navigate("/dashboard");
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [id]);

  const selectedPoint = useMemo(() => points.find(p => p.id === selectedId), [points, selectedId]);

  // Default map: fit bounds to all points OR locate user OR France
  const onMapLoad = useCallback((map) => {
    mapRef.current = map;
    fitMapToContext(map, points);
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    fitMapToContext(mapRef.current, points);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points.length]);

  function fitMapToContext(map, pts) {
    if (!map || !window.google) return;
    if (pts && pts.length > 0) {
      if (pts.length === 1) {
        map.setCenter({ lat: pts[0].latitude, lng: pts[0].longitude });
        map.setZoom(15);
      } else {
        const bounds = new window.google.maps.LatLngBounds();
        pts.forEach(p => bounds.extend({ lat: p.latitude, lng: p.longitude }));
        map.fitBounds(bounds, 80);
      }
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          map.setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          map.setZoom(15);
        },
        () => { map.setCenter(FRANCE_CENTER); map.setZoom(6); },
        { timeout: 6000 }
      );
    } else {
      map.setCenter(FRANCE_CENTER);
      map.setZoom(6);
    }
  }

  const onMapClick = async (e) => {
    if (!project || !user) return;
    try {
      const data = await createPoint(id, user.plan, {
        latitude: e.latLng.lat(),
        longitude: e.latLng.lng(),
        trigger_radius: 25,
        point_order: points.length,
        translations: project.languages.map(l => ({ language: l, title: `Point ${points.length + 1}`, description: "", audio_url: "" })),
      });
      setPoints([...points, data]);
      setSelectedId(data.id);
      toast.success("Point ajouté");
    } catch (err) {
      toast.error(err.message || "Erreur");
    }
  };

  const onPointDrag = async (pointId, latLng) => {
    const point = points.find(p => p.id === pointId);
    if (!point) return;
    const updated = { ...point, latitude: latLng.lat(), longitude: latLng.lng() };
    setPoints(points.map(p => p.id === pointId ? updated : p));
    try {
      await savePoint(pointId, updated);
    } catch { toast.error("Erreur"); }
  };

  const updateLocalPoint = async (pid, patch) => {
    const point = points.find(p => p.id === pid);
    if (!point) return;
    const updated = { ...point, ...patch };
    setPoints(points.map(p => p.id === pid ? updated : p));
    try { await savePoint(pid, updated); }
    catch { toast.error("Erreur"); }
  };

  const updateTranslation = (pid, lang, field, value) => {
    const point = points.find(p => p.id === pid);
    if (!point) return;
    const trs = [...(point.translations || [])];
    let idx = trs.findIndex(t => t.language === lang);
    if (idx === -1) trs.push({ language: lang, title: "", description: "", audio_url: "", [field]: value });
    else trs[idx] = { ...trs[idx], [field]: value };
    updateLocalPoint(pid, { translations: trs });
  };

  const onDeletePoint = async (pid) => {
    if (!window.confirm("Supprimer ce point ?")) return;
    try {
      await deletePoint(pid);
      setPoints(points.filter(p => p.id !== pid));
      setSelectedId(null);
      toast.success("Point supprimé");
    } catch (e) { toast.error(e.message); }
  };

  const onUploadAudio = async (e, pid) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const t = toast.loading("Upload audio…");
    try {
      const { path } = await uploadFile(user.id, "audio", file);
      toast.dismiss(t); toast.success("Audio uploadé");
      updateTranslation(pid, activeLang, "audio_url", path);
    } catch (err) { toast.dismiss(t); toast.error(err.message); }
    finally { e.target.value = ""; }
  };

  const onUploadCover = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const t = toast.loading("Upload image…");
    try {
      const { path } = await uploadFile(user.id, "image", file);
      toast.dismiss(t); toast.success("Image uploadée");
      saveProject({ cover_image: path });
    } catch (err) { toast.dismiss(t); toast.error(err.message); }
    finally { e.target.value = ""; }
  };

  const onUploadAmbiance = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const t = toast.loading("Upload ambiance…");
    try {
      const { path } = await uploadFile(user.id, "audio", file);
      toast.dismiss(t); toast.success("Ambiance uploadée");
      saveProject({ ambiance_audio: path });
    } catch (err) { toast.dismiss(t); toast.error(err.message); }
    finally { e.target.value = ""; }
  };

  const saveProject = async (patch = {}) => {
    if (!project || !user) return;
    const merged = { ...project, ...patch };
    try {
      await updateProject(id, user.plan, merged);
      setProject(merged);
    } catch (e) { toast.error(e.message); }
  };

  const toggleLanguage = (code) => {
    if (!project) return;
    const langs = project.languages.includes(code)
      ? project.languages.filter(l => l !== code)
      : [...project.languages, code];
    if (langs.length === 0) { toast.error("Au moins une langue"); return; }
    saveProject({ languages: langs });
    setActiveLang(langs.includes(activeLang) ? activeLang : langs[0]);
  };

  if (loading || !project) {
    return <div className="min-h-screen flex items-center justify-center bg-[#0A0A0B] text-[#71717A]">…</div>;
  }

  const projectLangMetas = project.languages.map(l => langMeta(l));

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
          <span className="au-chip text-[10px] hidden md:inline-flex"><span className="au-dot au-dot-live" /> auto-save</span>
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
            <div className="text-[11px] uppercase tracking-wider text-[#71717A] font-medium px-2 mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5"><LangIcon size={11}/> Langues · {project.languages.length}</span>
              <button onClick={()=>setLangPickerOpen(true)} className="text-[#A1A1AA] hover:text-white" data-testid="editor-add-lang"><Plus size={12}/></button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {projectLangMetas.map(l => (
                <button
                  key={l.code}
                  onClick={()=>toggleLanguage(l.code)}
                  className="px-2 py-1 rounded-md text-[11px] border bg-[#B91C1C]/15 text-white border-[#B91C1C]/40 hover:bg-[#B91C1C]/25 group flex items-center gap-1.5"
                  data-testid={`editor-lang-${l.code}`}
                >
                  <span className="font-mono opacity-60">{l.flag}</span>
                  <span className="max-w-[60px] truncate">{l.label}</span>
                  <X size={10} className="opacity-0 group-hover:opacity-70" />
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#26262C]">
            <div className="text-[11px] uppercase tracking-wider text-[#71717A] font-medium px-2 mb-2 flex items-center gap-1.5"><Music size={11}/> Ambiance globale</div>
            <button onClick={()=>ambianceInputRef.current?.click()} className="au-button-soft w-full text-xs" data-testid="editor-ambiance-upload">
              <Upload size={12}/> {project.ambiance_audio ? "Remplacer" : "Ajouter"} un audio
            </button>
            <input ref={ambianceInputRef} type="file" accept="audio/*" hidden onChange={onUploadAmbiance} />
            {project.ambiance_audio && <audio controls className="w-full mt-2" src={publicUrl(project.ambiance_audio)} />}
          </div>

          <div className="mt-6 pt-4 border-t border-[#26262C]">
            <div className="text-[11px] uppercase tracking-wider text-[#71717A] font-medium px-2 mb-2">Cover</div>
            <button onClick={()=>coverInputRef.current?.click()} className="w-full h-24 rounded-md border border-dashed border-[#26262C] flex items-center justify-center bg-[#131316] overflow-hidden relative group hover:border-[#34343A]" data-testid="editor-cover-upload">
              {project.cover_image ? (
                <img src={publicUrl(project.cover_image)} alt="cover" className="w-full h-full object-cover" />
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
          {!mapsLoaded ? (
            <div className="h-full w-full flex items-center justify-center bg-[#0E0E11] text-[#71717A] text-sm">Chargement de la carte…</div>
          ) : (
            <GoogleMap
              mapContainerStyle={containerStyle}
              options={MAP_OPTIONS}
              onLoad={onMapLoad}
              onClick={onMapClick}
            >
              {points.map((p, i) => (
                <React.Fragment key={p.id}>
                  <Marker
                    position={{ lat: p.latitude, lng: p.longitude }}
                    label={{ text: String(i+1), color: "#FFFFFF", fontSize: "11px", fontWeight: "700" }}
                    icon={{
                      path: window.google?.maps.SymbolPath.CIRCLE,
                      scale: 14,
                      fillColor: "#B91C1C",
                      fillOpacity: 1,
                      strokeColor: "#0A0A0B",
                      strokeWeight: 3,
                    }}
                    draggable
                    onClick={()=>setSelectedId(p.id)}
                    onDragEnd={(e)=>onPointDrag(p.id, e.latLng)}
                  />
                  <Circle
                    center={{ lat: p.latitude, lng: p.longitude }}
                    radius={p.trigger_radius}
                    options={{
                      strokeColor: "#B91C1C",
                      strokeOpacity: selectedId === p.id ? 0.7 : 0.4,
                      strokeWeight: selectedId === p.id ? 1.6 : 1,
                      fillColor: "#B91C1C",
                      fillOpacity: selectedId === p.id ? 0.18 : 0.08,
                      clickable: false,
                    }}
                  />
                </React.Fragment>
              ))}
            </GoogleMap>
          )}
          <div className="absolute top-3 left-3 right-3 md:left-auto md:right-3 md:max-w-xs au-glass border border-[#26262C] rounded-lg p-3 text-xs pointer-events-none z-10">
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
                onUpdate={(patch) => updateLocalPoint(selectedPoint.id, patch)}
                onUpdateTranslation={(field, value) => updateTranslation(selectedPoint.id, activeLang, field, value)}
                onUploadAudio={(e) => onUploadAudio(e, selectedPoint.id)}
                onClose={() => setSelectedId(null)}
                onDelete={() => onDeletePoint(selectedPoint.id)}
              />
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* MODALS via Portal so they always appear on top */}
      <ModalPortal>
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
          {langPickerOpen && (
            <LanguagePickerModal
              selected={project.languages}
              onToggle={toggleLanguage}
              onClose={()=>setLangPickerOpen(false)}
            />
          )}
        </AnimatePresence>
      </ModalPortal>
    </div>
  );
}

function PointPanel({ point, project, index, activeLang, setActiveLang, onUpdate, onUpdateTranslation, onUploadAudio, onClose, onDelete }) {
  const tr = point.translations?.find(t => t.language === activeLang) || { title: "", description: "", audio_url: "" };
  const radius = point.trigger_radius;
  const audioInputRef = useRef(null);
  const projectLangs = project.languages.map(l => langMeta(l));

  return (
    <div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-full bg-[#B91C1C] text-white text-xs flex items-center justify-center">{index}</div>
          <div className="text-base font-medium">Point {index}</div>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-[#26262C] rounded-md text-[#A1A1AA] hover:text-white" data-testid="editor-point-close"><X size={14}/></button>
      </div>

      <div className="mt-5 flex border-b border-[#26262C] gap-3 overflow-x-auto pb-px">
        {projectLangs.map(l => {
          const active = activeLang === l.code;
          return (
            <button
              key={l.code}
              onClick={()=>setActiveLang(l.code)}
              className={`pb-2 text-xs font-medium uppercase tracking-wider transition-colors whitespace-nowrap ${active ? "text-white border-b-2 border-[#B91C1C] -mb-px" : "text-[#71717A] hover:text-white"}`}
              data-testid={`editor-tab-${l.code}`}
            >
              <span className="font-mono mr-1.5 opacity-70">{l.flag}</span>
              {l.label}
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
          <input type="range" min={5} max={500} step={5} value={radius} onChange={(e)=>onUpdate({ trigger_radius: parseInt(e.target.value) })} className="w-full mt-3" data-testid="editor-radius-slider" />
        </div>

        <div>
          <label className="label-eyebrow flex items-center gap-1"><Music size={11}/> Audio · {langMeta(activeLang).label}</label>
          <button onClick={()=>audioInputRef.current?.click()} className="au-button-soft w-full text-xs mt-2" data-testid="editor-point-audio-upload">
            <Upload size={12}/> {tr.audio_url ? "Remplacer l'audio" : "Téléverser un audio"}
          </button>
          <input ref={audioInputRef} type="file" accept="audio/*" hidden onChange={onUploadAudio} />
          {tr.audio_url && <audio controls className="w-full mt-2" src={publicUrl(tr.audio_url)} data-testid="editor-point-audio-preview" />}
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
  const url = `${window.location.origin}/e/${project.slug}`;
  return (
    <Modal onClose={onClose} testId="editor-share-modal">
      <div className="text-2xl font-medium tracking-tight">Partager</div>
      <p className="text-[#A1A1AA] text-sm mt-1">«&nbsp;{project.name}&nbsp;»</p>
      <div className="mt-5 flex flex-col items-center">
        <div className="bg-white p-3 rounded-xl border border-[#26262C]">
          <QRImage value={url} size={208} />
        </div>
      </div>
      <div className="mt-5">
        <label className="label-eyebrow">Lien public</label>
        <div className="flex items-center gap-2 mt-2">
          <input readOnly value={url} className="au-input flex-1 text-xs font-mono" data-testid="editor-share-url" />
          <button onClick={()=>{ navigator.clipboard.writeText(url); toast.success("Copié"); }} className="au-button-primary text-xs" data-testid="editor-share-copy">Copier</button>
        </div>
      </div>
    </Modal>
  );
}

function SettingsModal({ project, setProject, saveProject, onClose }) {
  const [activeLang, setActiveLang] = useState(project.languages?.[0] || "fr");
  const projectLangs = project.languages.map(l => langMeta(l));

  const getTr = (lang) => project.translations?.find(t => t.language === lang) || {};
  const updateTr = (lang, field, value) => {
    const trs = [...(project.translations || [])];
    let idx = trs.findIndex(t => t.language === lang);
    if (idx === -1) trs.push({ language: lang, name: project.name, description: "", [field]: value });
    else trs[idx] = { ...trs[idx], [field]: value };
    setProject({ ...project, translations: trs });
  };

  const onBlurSave = () => saveProject();

  const tr = getTr(activeLang);

  return (
    <Modal onClose={onClose} testId="editor-settings-modal">
      <div className="text-2xl font-medium tracking-tight">Réglages du projet</div>
      <p className="text-[#A1A1AA] text-sm mt-1">Description publique multilingue & informations.</p>

      <div className="mt-6 flex border-b border-[#26262C] gap-3 overflow-x-auto pb-px">
        {projectLangs.map(l => (
          <button
            key={l.code}
            onClick={()=>setActiveLang(l.code)}
            className={`pb-2 text-xs font-medium uppercase tracking-wider transition-colors whitespace-nowrap ${activeLang === l.code ? "text-white border-b-2 border-[#B91C1C] -mb-px" : "text-[#71717A] hover:text-white"}`}
            data-testid={`settings-tab-${l.code}`}
          >
            <span className="font-mono mr-1.5 opacity-70">{l.flag}</span>
            {l.label}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <label className="label-eyebrow">Nom · {langMeta(activeLang).label}</label>
          <input
            value={tr.name || ""}
            onChange={(e)=>updateTr(activeLang, "name", e.target.value)}
            onBlur={onBlurSave}
            className="au-input mt-2"
            placeholder={project.name}
            data-testid="settings-translation-name"
          />
          <div className="text-[11px] text-[#71717A] mt-1">Si vide, utilise le nom principal : « {project.name} »</div>
        </div>
        <div>
          <label className="label-eyebrow">Description publique · {langMeta(activeLang).label}</label>
          <textarea
            value={tr.description || ""}
            onChange={(e)=>updateTr(activeLang, "description", e.target.value)}
            onBlur={onBlurSave}
            className="au-input mt-2 min-h-[110px]"
            placeholder="Quelques mots affichés au visiteur dans cette langue…"
            data-testid="settings-translation-description"
          />
        </div>
        <div className="text-xs text-[#71717A] p-3 bg-[#0E0E11] rounded-md border border-[#26262C] font-mono break-all">
          slug: {project.slug}
        </div>
      </div>
    </Modal>
  );
}

function LanguagePickerModal({ selected, onToggle, onClose }) {
  const [search, setSearch] = useState("");
  const filtered = LANGUAGES.filter(l =>
    l.label.toLowerCase().includes(search.toLowerCase()) ||
    l.code.toLowerCase().includes(search.toLowerCase())
  );
  return (
    <Modal onClose={onClose} testId="lang-picker-modal">
      <div className="text-2xl font-medium tracking-tight">Ajouter des langues</div>
      <p className="text-[#A1A1AA] text-sm mt-1">{LANGUAGES.length} langues disponibles · {selected.length} sélectionnée(s)</p>
      <div className="mt-5 relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71717A]" />
        <input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Rechercher une langue…" className="au-input pl-9 text-sm" data-testid="lang-picker-search" autoFocus />
      </div>
      <div className="mt-4 max-h-[50vh] overflow-y-auto -mx-2">
        <div className="grid grid-cols-2 gap-1.5 px-2">
          {filtered.map(l => {
            const active = selected.includes(l.code);
            return (
              <button
                key={l.code}
                onClick={()=>onToggle(l.code)}
                className={`px-3 py-2 rounded-md text-xs border transition-colors flex items-center gap-2 ${active ? "bg-[#B91C1C]/15 text-white border-[#B91C1C]/40" : "bg-[#0E0E11] text-[#A1A1AA] border-[#26262C] hover:border-[#34343A] hover:text-white"}`}
                data-testid={`lang-picker-${l.code}`}
              >
                {active && <Check size={11} className="text-[#B91C1C]" />}
                <span className="font-mono opacity-60">{l.flag}</span>
                <span className="truncate">{l.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
