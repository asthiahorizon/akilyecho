import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { GoogleMap, useJsApiLoader, Marker, Circle } from "@react-google-maps/api";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, Trash2, Upload, Music, Image as ImageIcon, Share2, Languages as LangIcon, X, Settings2, Plus, Search, Check, Lock, Sparkles, Download, Leaf, Home, Compass, Moon, Sun, BookOpen, Menu } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getProject, updateProject, createPoint, updatePoint as savePoint, deletePoint, uploadFile, planFor } from "../lib/db";
import { publicUrl } from "../lib/supabase";
import { LANGUAGES, langMeta } from "../lib/languages";
import { AMBIANCE_PRESETS, presetLabel, isPresetUrl, getPresetByUrl } from "../lib/ambiancePresets";
import { useI18n } from "../lib/i18n";
import Logo from "../components/Logo";
import { ModalPortal, Modal } from "./Dashboard";
import { QRImage, DownloadQRButton, DownloadQRSVGButton } from "../components/QRCode";

const GOOGLE_MAPS_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;

// Light, clean Google Maps style — minimal POIs, no transit, no business
const LIGHT_MAP_STYLES = [
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "poi.medical", stylers: [{ visibility: "off" }] },
  { featureType: "poi.attraction", elementType: "labels", stylers: [{ visibility: "simplified" }] },
  { featureType: "poi.school", stylers: [{ visibility: "off" }] },
  { featureType: "poi.sports_complex", stylers: [{ visibility: "off" }] },
  { featureType: "poi.government", stylers: [{ visibility: "off" }] },
  { featureType: "poi.place_of_worship", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
];

const MAP_OPTIONS = {
  styles: LIGHT_MAP_STYLES,
  disableDefaultUI: true,
  zoomControl: true,
  mapTypeControl: false,
  fullscreenControl: false,
  streetViewControl: false,
  rotateControl: false,
  scaleControl: false,
  clickableIcons: false,
  gestureHandling: "greedy",
  backgroundColor: "#ECECE5",
};

const containerStyle = { width: "100%", height: "100%" };
const FRANCE_CENTER = { lat: 46.603354, lng: 1.888334 };

export default function ProjectEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const [project, setProject] = useState(null);
  const [points, setPoints] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeLang, setActiveLang] = useState("fr");
  const [shareOpen, setShareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [langPickerOpen, setLangPickerOpen] = useState(false);
  const [pointToDelete, setPointToDelete] = useState(null);
  const [deletingPoint, setDeletingPoint] = useState(false);
  const coverInputRef = useRef(null);
  const ambianceInputRef = useRef(null);
  const mapRef = useRef(null);
  const initialFitDone = useRef(false);

  const limits = planFor(user);

  const { isLoaded: mapsLoaded } = useJsApiLoader({
    googleMapsApiKey: GOOGLE_MAPS_KEY,
    id: "akily-echo-google-maps",
  });

  const load = async () => {
    setLoading(true);
    try {
      const data = await getProject(id);
      setProject(data);
      setPoints(data.points || []);
      setActiveLang(data.languages?.[0] || "fr");
    } catch (e) {
      toast.error(e.message || t("error"));
      navigate("/dashboard");
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [id]);

  const selectedPoint = useMemo(() => points.find(p => p.id === selectedId), [points, selectedId]);

  const onMapLoad = useCallback((map) => {
    mapRef.current = map;
    // Fit map ONLY on first load. Adding points later does NOT change zoom.
    if (initialFitDone.current) return;
    initialFitDone.current = true;
    if (points && points.length > 0) {
      if (points.length === 1) {
        map.setCenter({ lat: points[0].latitude, lng: points[0].longitude });
        map.setZoom(15);
      } else {
        const bounds = new window.google.maps.LatLngBounds();
        points.forEach(p => bounds.extend({ lat: p.latitude, lng: p.longitude }));
        map.fitBounds(bounds, 80);
      }
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => { map.setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude }); map.setZoom(15); },
        () => { map.setCenter(FRANCE_CENTER); map.setZoom(6); },
        { timeout: 6000 }
      );
    } else {
      map.setCenter(FRANCE_CENTER);
      map.setZoom(6);
    }
  }, [points]);

  const onMapClick = async (e) => {
    if (!project || !user) return;
    try {
      const data = await createPoint(id, user, {
        latitude: e.latLng.lat(),
        longitude: e.latLng.lng(),
        trigger_radius: 25,
        point_order: points.length,
        translations: project.languages.map(l => ({ language: l, title: `${t("editor_point")} ${points.length + 1}`, description: "", audio_url: "" })),
      });
      setPoints([...points, data]);
      setSelectedId(data.id);
      toast.success(t("point_added"));
    } catch (err) {
      toast.error(err.message || t("error"));
    }
  };

  const onPointDrag = async (pointId, latLng) => {
    const point = points.find(p => p.id === pointId);
    if (!point) return;
    const updated = { ...point, latitude: latLng.lat(), longitude: latLng.lng() };
    setPoints(points.map(p => p.id === pointId ? updated : p));
    try { await savePoint(pointId, updated); } catch { toast.error(t("error")); }
  };

  const updateLocalPoint = async (pid, patch) => {
    const point = points.find(p => p.id === pid);
    if (!point) return;
    const updated = { ...point, ...patch };
    setPoints(points.map(p => p.id === pid ? updated : p));
    try { await savePoint(pid, updated); } catch { toast.error(t("error")); }
  };

  const updateTranslation = (pid, lang, field, value) => {
    const point = points.find(p => p.id === pid);
    if (!point) return;
    const trs = [...(point.translations || [])];
    let idx = trs.findIndex(tr => tr.language === lang);
    if (idx === -1) trs.push({ language: lang, title: "", description: "", audio_url: "", [field]: value });
    else trs[idx] = { ...trs[idx], [field]: value };
    updateLocalPoint(pid, { translations: trs });
  };

  const onDeletePoint = (pid) => {
    const p = points.find(x => x.id === pid);
    if (!p) return;
    setPointToDelete(p);
  };

  const confirmDeletePoint = async () => {
    if (!pointToDelete) return;
    setDeletingPoint(true);
    try {
      await deletePoint(pointToDelete.id);
      setPoints(points.filter(p => p.id !== pointToDelete.id));
      setSelectedId(null);
      setPointToDelete(null);
      toast.success(t("point_deleted"));
    } catch (e) { toast.error(e.message); }
    finally { setDeletingPoint(false); }
  };

  const onUploadAudio = async (e, pid) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const tt = toast.loading(t("upload_audio"));
    try {
      const { path } = await uploadFile(user.id, "audio", file);
      toast.dismiss(tt); toast.success(t("uploaded_audio"));
      updateTranslation(pid, activeLang, "audio_url", path);
    } catch (err) { toast.dismiss(tt); toast.error(err.message); }
    finally { e.target.value = ""; }
  };

  const onUploadPointImage = async (e, pid) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const tt = toast.loading(t("upload_image"));
    try {
      const { path } = await uploadFile(user.id, "image", file);
      toast.dismiss(tt); toast.success(t("uploaded_image"));
      const updated = points.map(p => p.id === pid ? { ...p, image_url: path } : p);
      setPoints(updated);
      try { await savePoint(pid, updated.find(p => p.id === pid)); } catch { toast.error(t("error")); }
    } catch (err) { toast.dismiss(tt); toast.error(err.message); }
    finally { e.target.value = ""; }
  };

  const onGenerateTTS = async (pid, voice, text) => {
    if (!limits.allow_ai) { toast.error(t("ai_pro_only")); return; }
    const cleanText = (text || "").trim();
    if (!cleanText) { toast.error(t("ai_need_text")); return; }
    const tt = toast.loading(t("ai_generating"));
    try {
      const { generateTTS } = await import("../lib/db");
      const { path } = await generateTTS({ text: cleanText, voice, language: activeLang });
      toast.dismiss(tt); toast.success(t("ai_generated"));
      updateTranslation(pid, activeLang, "audio_url", path);
    } catch (err) {
      toast.dismiss(tt); toast.error(err.message || t("error"));
    }
  };

  const onUploadCover = async (e) => {
    if (!limits.allow_cover) { toast.error(t("editor_no_cover_free")); return; }
    const file = e.target.files?.[0];
    if (!file) return;
    const tt = toast.loading(t("upload_image"));
    try {
      const { path } = await uploadFile(user.id, "image", file);
      toast.dismiss(tt); toast.success(t("uploaded_image"));
      saveProject({ cover_image: path });
    } catch (err) { toast.dismiss(tt); toast.error(err.message); }
    finally { e.target.value = ""; }
  };

  const onUploadAmbiance = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const tt = toast.loading(t("upload_amb"));
    try {
      const { path } = await uploadFile(user.id, "audio", file);
      toast.dismiss(tt); toast.success(t("uploaded_amb"));
      saveProject({ ambiance_audio: path });
    } catch (err) { toast.dismiss(tt); toast.error(err.message); }
    finally { e.target.value = ""; }
  };

  const saveProject = async (patch = {}) => {
    if (!project || !user) return;
    const merged = { ...project, ...patch };
    try {
      await updateProject(id, user, merged);
      setProject(merged);
    } catch (e) { toast.error(e.message); }
  };

  const toggleLanguage = (code) => {
    if (!project) return;
    const langs = project.languages.includes(code)
      ? project.languages.filter(l => l !== code)
      : [...project.languages, code];
    if (langs.length === 0) { toast.error(t("one_lang_min")); return; }
    if (langs.length > limits.max_languages) {
      toast.error(`Max ${limits.max_languages} → Pro`); return;
    }
    saveProject({ languages: langs });
    setActiveLang(langs.includes(activeLang) ? activeLang : langs[0]);
  };

  if (loading || !project) {
    return <div className="min-h-screen flex items-center justify-center bg-[#1E1E36] text-[#A0A0B8]">{t("loading")}</div>;
  }

  const projectLangMetas = project.languages.map(l => langMeta(l));

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#1E1E36] text-[#FAFAFD]">
      <div className="h-14 px-3 md:px-6 flex items-center justify-between border-b border-[#484868] bg-[#1E1E36] z-30 flex-shrink-0">
        <div className="flex items-center gap-2 md:gap-3 min-w-0">
          <Link to="/dashboard" className="p-1.5 hover:bg-[#484868] rounded-md text-[#D2D2E0] hover:text-white flex-shrink-0" data-testid="editor-back"><ArrowLeft size={16}/></Link>
          <button
            onClick={()=>setSidebarOpen(true)}
            className="md:hidden p-1.5 hover:bg-[#484868] rounded-md text-[#D2D2E0] hover:text-white flex-shrink-0"
            data-testid="editor-sidebar-toggle"
            aria-label="Open menu"
          >
            <Menu size={16}/>
          </button>
          <div className="hidden md:block"><Logo size={18}/></div>
          <div className="h-4 w-px bg-[#484868] hidden md:block" />
          <div className="flex flex-col min-w-0">
            <input value={project.name} onChange={(e)=>setProject({...project, name: e.target.value})} onBlur={()=>saveProject()} className="font-medium text-sm md:text-base bg-transparent outline-none truncate min-w-0 hover:bg-[#292946] focus:bg-[#292946] px-2 py-1 rounded-md max-w-[180px] md:max-w-none" data-testid="editor-project-name" />
            <button
              type="button"
              onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/e/${project.slug}`); toast.success(t("share_copied")); }}
              className="hidden md:inline-flex items-center gap-1.5 text-[10.5px] font-mono text-[var(--au-ink-mute)] hover:text-[#A5B4FC] px-2 py-0.5 rounded-md hover:bg-white/[0.04] transition-colors w-fit -mt-0.5"
              title={t("share_copy")}
              data-testid="editor-slug"
            >
              /e/{project.slug}
            </button>
          </div>
          <span className="au-chip text-[10px] hidden lg:inline-flex"><span className="au-dot au-dot-live" /> {t("editor_autosave")}</span>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button onClick={()=>setSettingsOpen(true)} className="au-button-soft" data-testid="editor-settings"><Settings2 size={13}/> <span className="hidden md:inline">{t("editor_settings")}</span></button>
          <button onClick={()=>setShareOpen(true)} className="au-button-soft" data-testid="editor-share"><Share2 size={13}/> <span className="hidden md:inline">{t("editor_share")}</span></button>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-[260px_1fr] lg:grid-cols-[260px_1fr_380px] overflow-hidden relative">
        {/* Mobile backdrop for sidebar */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-30"
              onClick={()=>setSidebarOpen(false)}
              data-testid="editor-sidebar-backdrop"
            />
          )}
        </AnimatePresence>

        <aside className={`border-r border-[#484868] bg-[#252540] overflow-y-auto p-4 md:block fixed md:relative top-14 md:top-auto bottom-0 left-0 w-72 md:w-auto z-40 md:z-auto transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`} data-testid="editor-sidebar">
          <div className="md:hidden flex items-center justify-between mb-3">
            <Logo size={16}/>
            <button onClick={()=>setSidebarOpen(false)} className="p-1.5 hover:bg-[#3A3A55] rounded-md text-[#D2D2E0]" data-testid="editor-sidebar-close" aria-label="Close menu"><X size={14}/></button>
          </div>
          <div className="text-[11px] uppercase tracking-wider text-[#A0A0B8] font-medium px-2 mb-2">{t("editor_points")} · {points.length}</div>
          <div className="space-y-0.5">
            {points.map((p, i) => {
              const tr = p.translations?.find(tt => tt.language === activeLang) || p.translations?.[0];
              return (
                <button key={p.id} onClick={()=>{ setSelectedId(p.id); setSidebarOpen(false); }} className={`w-full text-left p-2 rounded-md text-sm transition-colors flex items-center gap-2.5 ${selectedId === p.id ? "bg-[#6366F1]/15 border border-[#6366F1]/40" : "border border-transparent hover:bg-[#353555]"}`} data-testid={`editor-point-list-${p.id}`}>
                  <span className="w-5 h-5 rounded-full bg-[#6366F1] text-white text-[10px] flex items-center justify-center flex-shrink-0">{i+1}</span>
                  <span className="truncate">{tr?.title || `${t("editor_point")} ${i+1}`}</span>
                </button>
              );
            })}
            {points.length === 0 && (
              <div className="text-xs text-[#A0A0B8] p-3 border border-dashed border-[#484868] rounded-md text-center">{t("editor_no_points")}</div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-[#484868]">
            <div className="text-[11px] uppercase tracking-wider text-[#A0A0B8] font-medium px-2 mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5"><LangIcon size={11}/> {t("editor_languages")} · {project.languages.length}</span>
              {limits.max_languages > 1 && (<button onClick={()=>setLangPickerOpen(true)} className="text-[#D2D2E0] hover:text-white" data-testid="editor-add-lang"><Plus size={12}/></button>)}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {projectLangMetas.map(l => (
                <button key={l.code} onClick={()=> limits.max_languages > 1 && toggleLanguage(l.code)} className="px-2 py-1 rounded-md text-[11px] border bg-[#6366F1]/15 text-white border-[#6366F1]/40 hover:bg-[#6366F1]/25 group flex items-center gap-1.5" data-testid={`editor-lang-${l.code}`}>
                  <span className="font-mono opacity-60">{l.flag}</span>
                  <span className="max-w-[60px] truncate">{l.label}</span>
                  {limits.max_languages > 1 && <X size={10} className="opacity-0 group-hover:opacity-70" />}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#484868]">
            <div className="text-[11px] uppercase tracking-wider text-[#A0A0B8] font-medium px-2 mb-2 flex items-center gap-1.5"><Music size={11}/> {t("editor_ambiance")}</div>

            {/* Preset picker */}
            <div className="grid grid-cols-2 gap-1.5">
              {AMBIANCE_PRESETS.map(preset => {
                const active = project.ambiance_audio === preset.url;
                const iconMap = { Leaf, Home, Compass, Moon };
                const Icon = iconMap[preset.hint] || Music;
                return (
                  <button
                    key={preset.id}
                    onClick={() => saveProject({ ambiance_audio: active ? "" : preset.url })}
                    className={`px-2 py-2 rounded-md text-[11px] border transition-all flex items-center gap-1.5 ${active ? "bg-[#6366F1]/20 text-white border-[#6366F1]/60 shadow-[0_0_0_1px_rgba(99,102,241,0.3)]" : "bg-[var(--au-surface)] text-[var(--au-ink-soft)] border-white/[0.05] hover:border-[#6366F1]/30 hover:text-white"}`}
                    data-testid={`editor-ambiance-preset-${preset.id}`}
                  >
                    <Icon size={12} className="opacity-80 flex-shrink-0"/>
                    <span className="truncate">{presetLabel(preset, lang)}</span>
                    {active && <Check size={10} className="ml-auto text-[#A5B4FC] flex-shrink-0"/>}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 my-3">
              <div className="flex-1 h-px bg-white/[0.06]" />
              <span className="text-[10px] text-[var(--au-ink-mute)] uppercase tracking-[0.14em]">{t("editor_or_custom")}</span>
              <div className="flex-1 h-px bg-white/[0.06]" />
            </div>

            <button onClick={()=>ambianceInputRef.current?.click()} className="au-button-soft w-full text-xs" data-testid="editor-ambiance-upload">
              <Upload size={12}/> {project.ambiance_audio && !isPresetUrl(project.ambiance_audio) ? t("editor_replace") : t("editor_add")} {t("editor_audio")}
            </button>
            <input ref={ambianceInputRef} type="file" accept="audio/*" hidden onChange={onUploadAmbiance} />
            {project.ambiance_audio && (
              <div className="mt-2">
                {isPresetUrl(project.ambiance_audio) && (
                  <div className="text-[10px] text-[var(--au-ink-mute)] mb-1 font-mono flex items-center gap-1">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#6366F1]"/> {t("editor_preset_active")} · {presetLabel(getPresetByUrl(project.ambiance_audio), lang)}
                  </div>
                )}
                <audio controls className="w-full" src={publicUrl(project.ambiance_audio)} />
                <button
                  onClick={() => saveProject({ ambiance_audio: "" })}
                  className="mt-1 text-[10.5px] text-[var(--au-ink-mute)] hover:text-[#FCA5A5] transition-colors"
                  data-testid="editor-ambiance-clear"
                >
                  {t("editor_remove")}
                </button>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-[#484868]">
            <div className="text-[11px] uppercase tracking-wider text-[#A0A0B8] font-medium px-2 mb-2 flex items-center gap-1.5">{t("editor_cover")} {!limits.allow_cover && <Lock size={10} className="text-[#6366F1]" />}</div>
            {limits.allow_cover ? (
              <>
                <button onClick={()=>coverInputRef.current?.click()} className="w-full h-24 rounded-md border border-dashed border-[#484868] flex items-center justify-center bg-[#292946] overflow-hidden relative group hover:border-[#34343A]" data-testid="editor-cover-upload">
                  {project.cover_image ? (
                    <img src={publicUrl(project.cover_image)} alt="cover" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center text-[#A0A0B8] text-xs flex flex-col items-center gap-1"><ImageIcon size={16}/> {t("editor_add")}</div>
                  )}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs">{t("editor_replace")}</div>
                </button>
                <input ref={coverInputRef} type="file" accept="image/*" hidden onChange={onUploadCover} />
              </>
            ) : (
              <div className="w-full h-20 rounded-md border border-dashed border-[#484868] flex items-center justify-center bg-[#292946] text-[11px] text-[#A0A0B8] text-center px-3" data-testid="editor-cover-locked">
                <span className="flex items-center gap-1.5"><Lock size={11}/> {t("editor_no_cover_free")}</span>
              </div>
            )}
          </div>
        </aside>

        <div className="relative">
          {!mapsLoaded ? (
            <div className="h-full w-full flex items-center justify-center bg-[#252540] text-[#A0A0B8] text-sm">{t("loading")}</div>
          ) : (
            <GoogleMap mapContainerStyle={containerStyle} options={MAP_OPTIONS} onLoad={onMapLoad} onClick={onMapClick}>
              {points.map((p, i) => (
                <React.Fragment key={p.id}>
                  <Marker
                    position={{ lat: p.latitude, lng: p.longitude }}
                    label={{ text: String(i+1), color: "#FFFFFF", fontSize: "11px", fontWeight: "700" }}
                    icon={{ path: window.google?.maps.SymbolPath.CIRCLE, scale: 14, fillColor: "#6366F1", fillOpacity: 1, strokeColor: "#FFFFFF", strokeWeight: 3 }}
                    draggable
                    onClick={()=>setSelectedId(p.id)}
                    onDragEnd={(e)=>onPointDrag(p.id, e.latLng)}
                  />
                  <Circle
                    center={{ lat: p.latitude, lng: p.longitude }}
                    radius={p.trigger_radius}
                    options={{
                      strokeColor: "#6366F1",
                      strokeOpacity: selectedId === p.id ? 0.7 : 0.4,
                      strokeWeight: selectedId === p.id ? 1.6 : 1,
                      fillColor: "#6366F1",
                      fillOpacity: selectedId === p.id ? 0.18 : 0.08,
                      clickable: false,
                    }}
                  />
                </React.Fragment>
              ))}
            </GoogleMap>
          )}
          <div className="absolute top-3 left-3 right-3 md:left-auto md:right-3 md:max-w-xs au-glass border border-[#484868] rounded-lg p-3 text-xs pointer-events-none z-10">
            <div className="label-eyebrow text-[10px]">{t("editor_tip_t")}</div>
            <div className="mt-0.5 text-[#E4E4E7]">{t("editor_tip_d")}</div>
          </div>
        </div>

        <AnimatePresence>
          {selectedPoint && (
            <>
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="lg:hidden absolute inset-0 bg-black/40 backdrop-blur-[2px] z-10"
                onClick={() => setSelectedId(null)}
              />
              <motion.aside initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 30, opacity: 0 }} className="border-l border-[#484868] bg-[#252540] overflow-y-auto p-4 md:p-5 absolute right-0 top-0 bottom-0 w-full sm:max-w-[420px] lg:relative lg:max-w-none z-20" data-testid="editor-point-panel">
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
                  onUploadImage={(e) => onUploadPointImage(e, selectedPoint.id)}
                  onGenerateTTS={(voice, text) => onGenerateTTS(selectedPoint.id, voice, text)}
                  canUseAI={limits.allow_ai}
                  onClose={() => setSelectedId(null)}
                  onDelete={() => onDeletePoint(selectedPoint.id)}
                />
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      </div>

      <ModalPortal>
        <AnimatePresence>
          {shareOpen && <ShareModalEditor project={project} onClose={()=>setShareOpen(false)} />}
          {settingsOpen && (
            <SettingsModal project={project} setProject={setProject} saveProject={saveProject} onClose={()=>setSettingsOpen(false)} />
          )}
          {langPickerOpen && (
            <LanguagePickerModal selected={project.languages} onToggle={toggleLanguage} max={limits.max_languages} onClose={()=>setLangPickerOpen(false)} />
          )}
          {pointToDelete && (
            <DeletePointModal point={pointToDelete} index={points.findIndex(p => p.id === pointToDelete.id) + 1} activeLang={activeLang} loading={deletingPoint} onClose={()=>setPointToDelete(null)} onConfirm={confirmDeletePoint} />
          )}
        </AnimatePresence>
      </ModalPortal>
    </div>
  );
}

function PointPanel({ point, project, index, activeLang, setActiveLang, onUpdate, onUpdateTranslation, onUploadAudio, onUploadImage, onGenerateTTS, canUseAI, onClose, onDelete }) {
  const { t } = useI18n();
  const tr = point.translations?.find(tt => tt.language === activeLang) || { title: "", description: "", audio_url: "" };
  const radius = point.trigger_radius;
  const audioInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiVoice, setAiVoice] = useState("nova");
  const [aiText, setAiText] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const projectLangs = project.languages.map(l => langMeta(l));
  const VoiceIcon = ({ name, size = 12 }) => {
    const map = { Sparkles, Sun, Moon, BookOpen };
    const Cmp = map[name] || Sparkles;
    return <Cmp size={size} className="text-current opacity-80" />;
  };
  const TTS_VOICES = [
    { id: "nova", label: t("ai_voice_nova"), icon: "Sparkles" },
    { id: "shimmer", label: t("ai_voice_shimmer"), icon: "Sun" },
    { id: "onyx", label: t("ai_voice_onyx"), icon: "Moon" },
    { id: "fable", label: t("ai_voice_fable"), icon: "BookOpen" },
  ];

  // When opening the AI panel, prefill the text with the current translation description (or title)
  useEffect(() => {
    if (aiOpen) {
      setAiText((tr.description || tr.title || "").trim());
    }
  }, [aiOpen, activeLang]); // eslint-disable-line react-hooks/exhaustive-deps

  const fireGenerate = async () => {
    setAiBusy(true);
    try { await onGenerateTTS(aiVoice, aiText); setAiOpen(false); }
    finally { setAiBusy(false); }
  };

  const charCount = aiText.length;
  const charLimit = 4000;
  const overLimit = charCount > charLimit;

  return (
    <div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-full bg-[#6366F1] text-white text-xs flex items-center justify-center">{index}</div>
          <div className="text-base font-medium">{t("editor_point")} {index}</div>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-[#484868] rounded-md text-[#D2D2E0] hover:text-white" data-testid="editor-point-close"><X size={14}/></button>
      </div>

      <div className="mt-5 flex border-b border-[#484868] gap-3 overflow-x-auto pb-px">
        {projectLangs.map(l => {
          const active = activeLang === l.code;
          return (
            <button key={l.code} onClick={()=>setActiveLang(l.code)} className={`pb-2 text-xs font-medium uppercase tracking-wider transition-colors whitespace-nowrap ${active ? "text-white border-b-2 border-[#6366F1] -mb-px" : "text-[#A0A0B8] hover:text-white"}`} data-testid={`editor-tab-${l.code}`}>
              <span className="font-mono mr-1.5 opacity-70">{l.flag}</span>
              {l.label}
            </button>
          );
        })}
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <label className="label-eyebrow">{t("editor_title_field")}</label>
          <input value={tr.title || ""} onChange={(e)=>onUpdateTranslation("title", e.target.value)} className="au-input mt-2" placeholder={t("editor_title_ph")} data-testid="editor-point-title" />
        </div>
        <div>
          <label className="label-eyebrow">{t("editor_desc_field")}</label>
          <textarea value={tr.description || ""} onChange={(e)=>onUpdateTranslation("description", e.target.value)} className="au-input mt-2 min-h-[70px]" placeholder={t("editor_desc_ph")} data-testid="editor-point-description" />
        </div>

        <div>
          <label className="label-eyebrow flex items-center justify-between">
            <span>{t("editor_radius")}</span>
            <span className="text-white font-mono text-xs" data-testid="editor-radius-value">{radius} m</span>
          </label>
          <input type="range" min={5} max={500} step={5} value={radius} onChange={(e)=>onUpdate({ trigger_radius: parseInt(e.target.value) })} className="w-full mt-3" data-testid="editor-radius-slider" />
        </div>

        <div>
          <label className="label-eyebrow flex items-center gap-1"><Music size={11}/> {t("editor_audio_for")} · {langMeta(activeLang).label}</label>
          <button onClick={()=>audioInputRef.current?.click()} className="au-button-soft w-full text-xs mt-2" data-testid="editor-point-audio-upload">
            <Upload size={12}/> {tr.audio_url ? t("editor_audio_replace") : t("editor_audio_upload")}
          </button>
          <input ref={audioInputRef} type="file" accept="audio/*" hidden onChange={onUploadAudio} />
          {tr.audio_url && <audio controls className="w-full mt-2" src={publicUrl(tr.audio_url)} data-testid="editor-point-audio-preview" />}

          {/* AI TTS generation — Pro plan only */}
          <button
            onClick={()=>setAiOpen(v => !v)}
            className={`mt-2 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-all ${canUseAI ? "bg-gradient-to-r from-[#6366F1]/15 to-[#8B5CF6]/15 border-[#6366F1]/40 text-[#C7D2FE] hover:from-[#6366F1]/25 hover:to-[#8B5CF6]/25" : "bg-white/[0.03] border-white/[0.06] text-[var(--au-ink-mute)] cursor-not-allowed"}`}
            disabled={!canUseAI}
            data-testid="editor-point-ai-toggle"
            title={canUseAI ? "" : t("ai_pro_only")}
          >
            <Sparkles size={12}/> {t("ai_generate_audio")} {!canUseAI && <Lock size={10}/>}
          </button>

          {aiOpen && canUseAI && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-2 p-3 rounded-lg bg-[var(--au-surface-2)]/60 border border-[#6366F1]/30 space-y-3 overflow-hidden">
              <div>
                <label className="text-[10px] uppercase tracking-[0.14em] text-[var(--au-ink-mute)] flex items-center justify-between">
                  <span>{t("ai_text_label")} · {langMeta(activeLang).label}</span>
                  <span className={`font-mono ${overLimit ? "text-[#FCA5A5]" : "text-[var(--au-ink-mute)]"}`}>{charCount}/{charLimit}</span>
                </label>
                <textarea
                  value={aiText}
                  onChange={(e)=>setAiText(e.target.value)}
                  className="au-input mt-1.5 min-h-[100px] text-[13px] leading-relaxed"
                  placeholder={t("ai_text_ph")}
                  data-testid="editor-ai-text"
                />
                <button
                  type="button"
                  onClick={()=>setAiText((tr.description || tr.title || "").trim())}
                  className="mt-1 text-[10.5px] text-[var(--au-ink-mute)] hover:text-[#A5B4FC] transition-colors"
                  data-testid="editor-ai-use-desc"
                >
                  {t("ai_use_description")} →
                </button>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-[var(--au-ink-mute)] mb-1.5">{t("ai_voice_pick")}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {TTS_VOICES.map(v => (
                    <button
                      key={v.id}
                      onClick={()=>setAiVoice(v.id)}
                      className={`px-2 py-1.5 rounded-md text-[11px] border transition-colors flex items-center gap-1.5 ${aiVoice === v.id ? "bg-[#6366F1]/25 text-white border-[#6366F1]/60" : "bg-[var(--au-surface)] text-[var(--au-ink-soft)] border-white/[0.05] hover:border-[#6366F1]/30"}`}
                      data-testid={`editor-ai-voice-${v.id}`}
                    >
                      <VoiceIcon name={v.icon} size={11} /> {v.label}
                    </button>
                  ))}
                </div>
              </div>
              <button onClick={fireGenerate} disabled={aiBusy || overLimit || !aiText.trim()} className="w-full au-button-primary text-xs py-2 disabled:opacity-50" data-testid="editor-ai-generate">
                <Sparkles size={12}/> {aiBusy ? t("ai_generating") : t("ai_generate_now")}
              </button>
            </motion.div>
          )}
        </div>

        <div>
          <label className="label-eyebrow flex items-center gap-1"><ImageIcon size={11}/> {t("editor_point_image")}</label>
          <div className="mt-2 grid grid-cols-[88px_1fr] gap-2">
            <button
              onClick={()=>imageInputRef.current?.click()}
              className="relative h-[68px] rounded-lg bg-[var(--au-surface-2)]/70 border border-white/[0.06] hover:border-[#6366F1]/40 overflow-hidden flex items-center justify-center text-[var(--au-ink-mute)] hover:text-white transition-all group"
              data-testid="editor-point-image-upload"
            >
              {point.image_url ? (
                <>
                  <img src={publicUrl(point.image_url)} alt="" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-colors flex items-center justify-center text-white opacity-0 group-hover:opacity-100">
                    <Upload size={14}/>
                  </div>
                </>
              ) : (
                <ImageIcon size={18}/>
              )}
            </button>
            <div className="flex flex-col justify-center gap-1.5">
              <button onClick={()=>imageInputRef.current?.click()} className="au-button-soft text-xs" data-testid="editor-point-image-btn">
                <Upload size={11}/> {point.image_url ? t("editor_replace") : t("editor_add")}
              </button>
              {point.image_url && (
                <button
                  onClick={async ()=>{ onUpdate({ image_url: "" }); try { await savePoint(point.id, { ...point, image_url: "" }); } catch (e) { toast.error(e.message); } }}
                  className="text-[11px] text-[var(--au-ink-mute)] hover:text-[#FCA5A5] transition-colors"
                  data-testid="editor-point-image-remove"
                >
                  {t("editor_remove")}
                </button>
              )}
            </div>
          </div>
          <input ref={imageInputRef} type="file" accept="image/*" hidden onChange={onUploadImage} />
        </div>

        <div>
          <label className="label-eyebrow">{t("editor_position")}</label>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <input type="number" step="0.000001" value={point.latitude} onChange={(e)=>onUpdate({ latitude: parseFloat(e.target.value) })} className="au-input text-xs font-mono" data-testid="editor-point-lat" />
            <input type="number" step="0.000001" value={point.longitude} onChange={(e)=>onUpdate({ longitude: parseFloat(e.target.value) })} className="au-input text-xs font-mono" data-testid="editor-point-lng" />
          </div>
        </div>

        <div className="pt-4 border-t border-[#484868]">
          <button onClick={onDelete} className="au-button-soft w-full text-xs hover:!text-[#C7D2FE] hover:!border-[#4338CA]" data-testid="editor-point-delete">
            <Trash2 size={12}/> {t("editor_delete_point")}
          </button>
        </div>
      </div>
    </div>
  );
}

function ShareModalEditor({ project, onClose }) {
  const { t } = useI18n();
  const url = `${window.location.origin}/e/${project.slug}`;
  return (
    <Modal onClose={onClose} testId="editor-share-modal">
      <div className="text-2xl font-medium tracking-tight">{t("share_title")}</div>
      <p className="text-[#D2D2E0] text-sm mt-1">«&nbsp;{project.name}&nbsp;»</p>
      <div className="mt-5 flex flex-col items-center">
        <div className="relative bg-white p-3 rounded-2xl shadow-[0_8px_28px_-8px_rgba(99,102,241,0.35)] ring-1 ring-[#6366F1]/15">
          <QRImage value={url} size={208} />
        </div>
        <DownloadQRButton value={url} name={`akily-echo-${project.slug}`} className="au-button-ghost mt-4 text-xs" data-testid="editor-share-qr-download">
          <Download size={11}/> {t("share_download_qr")} · {t("share_download_qr_png")}
        </DownloadQRButton>
        <DownloadQRSVGButton value={url} name={`akily-echo-${project.slug}`} className="text-xs text-[var(--au-ink-mute)] hover:text-[#A5B4FC] underline-offset-2 hover:underline mt-2 inline-flex items-center gap-1.5" data-testid="editor-share-qr-download-svg">
          <Download size={11}/> {t("share_download_qr")} · {t("share_download_qr_svg")}
        </DownloadQRSVGButton>
      </div>
      <div className="mt-5">
        <label className="label-eyebrow">{t("share_link")}</label>
        <div className="flex items-center gap-2 mt-2">
          <input readOnly value={url} className="au-input flex-1 text-xs font-mono" data-testid="editor-share-url" />
          <button onClick={()=>{ navigator.clipboard.writeText(url); toast.success(t("share_copied")); }} className="au-button-primary text-xs" data-testid="editor-share-copy">{t("share_copy")}</button>
        </div>
      </div>
    </Modal>
  );
}

function SettingsModal({ project, setProject, saveProject, onClose }) {
  const { t } = useI18n();
  const [activeLang, setActiveLang] = useState(project.languages?.[0] || "fr");
  const projectLangs = project.languages.map(l => langMeta(l));

  const getTr = (lang) => project.translations?.find(tt => tt.language === lang) || {};
  const updateTr = (lang, field, value) => {
    const trs = [...(project.translations || [])];
    let idx = trs.findIndex(tt => tt.language === lang);
    if (idx === -1) trs.push({ language: lang, name: project.name, description: "", [field]: value });
    else trs[idx] = { ...trs[idx], [field]: value };
    setProject({ ...project, translations: trs });
  };
  const tr = getTr(activeLang);

  return (
    <Modal onClose={onClose} testId="editor-settings-modal">
      <div className="text-2xl font-medium tracking-tight">{t("settings_title")}</div>
      <p className="text-[#D2D2E0] text-sm mt-1">{t("settings_sub")}</p>

      <div className="mt-6 flex border-b border-[#484868] gap-3 overflow-x-auto pb-px">
        {projectLangs.map(l => (
          <button key={l.code} onClick={()=>setActiveLang(l.code)} className={`pb-2 text-xs font-medium uppercase tracking-wider transition-colors whitespace-nowrap ${activeLang === l.code ? "text-white border-b-2 border-[#6366F1] -mb-px" : "text-[#A0A0B8] hover:text-white"}`} data-testid={`settings-tab-${l.code}`}>
            <span className="font-mono mr-1.5 opacity-70">{l.flag}</span>
            {l.label}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <label className="label-eyebrow">{t("settings_name_for")} · {langMeta(activeLang).label}</label>
          <input value={tr.name || ""} onChange={(e)=>updateTr(activeLang, "name", e.target.value)} onBlur={()=>saveProject()} className="au-input mt-2" placeholder={project.name} data-testid="settings-translation-name" />
          <div className="text-[11px] text-[#A0A0B8] mt-1">{t("settings_name_hint")} « {project.name} »</div>
        </div>
        <div>
          <label className="label-eyebrow">{t("settings_desc_for")} · {langMeta(activeLang).label}</label>
          <textarea value={tr.description || ""} onChange={(e)=>updateTr(activeLang, "description", e.target.value)} onBlur={()=>saveProject()} className="au-input mt-2 min-h-[110px]" placeholder={t("settings_desc_ph")} data-testid="settings-translation-description" />
        </div>
        <div>
          <label className="label-eyebrow">{t("project_url_label")}</label>
          <div className="mt-2 flex items-center gap-2">
            <input
              readOnly
              value={`${window.location.origin}/e/${project.slug}`}
              className="au-input flex-1 text-xs font-mono"
              data-testid="settings-slug-url"
            />
            <button
              type="button"
              onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/e/${project.slug}`); toast.success(t("share_copied")); }}
              className="au-button-soft text-xs"
              data-testid="settings-slug-copy"
            >
              {t("share_copy")}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function DeletePointModal({ point, index, activeLang, onClose, onConfirm, loading }) {
  const { t } = useI18n();
  const tr = point.translations?.find(x => x.language === activeLang) || point.translations?.[0];
  const label = tr?.title || `${t("editor_point")} ${index}`;
  return (
    <Modal onClose={onClose} testId="delete-point-modal">
      <div className="flex items-start gap-4">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#7F1D1D]/40 to-[#4338CA]/20 border border-[#7F1D1D]/40 flex items-center justify-center text-[#FCA5A5] flex-shrink-0">
          <Trash2 size={18}/>
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xl font-medium tracking-tight">{t("point_delete_title")}</div>
          <p className="text-[var(--au-ink-soft)] mt-1.5 text-sm">{t("point_delete_irreversible")}</p>
        </div>
      </div>
      <div className="mt-5 px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
        <div className="text-[11px] uppercase tracking-[0.14em] text-[var(--au-ink-mute)]">{t("editor_point")} {index}</div>
        <div className="mt-1 font-medium truncate">{label}</div>
      </div>
      <div className="mt-6 flex items-center justify-end gap-2">
        <button onClick={onClose} className="au-button-ghost" data-testid="delete-point-cancel">{t("cancel")}</button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#9F1239] text-white font-medium text-sm border border-[#7F1D1D] hover:brightness-110 shadow-[0_8px_24px_-8px_rgba(220,38,38,0.5)] transition-all disabled:opacity-50"
          data-testid="delete-point-confirm"
        >
          <Trash2 size={14}/> {loading ? "…" : t("delete_btn")}
        </button>
      </div>
    </Modal>
  );
}

function LanguagePickerModal({ selected, onToggle, max, onClose }) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const filtered = LANGUAGES.filter(l =>
    l.label.toLowerCase().includes(search.toLowerCase()) ||
    l.code.toLowerCase().includes(search.toLowerCase())
  );
  return (
    <Modal onClose={onClose} testId="lang-picker-modal">
      <div className="text-2xl font-medium tracking-tight">{t("lang_picker_title")}</div>
      <p className="text-[#D2D2E0] text-sm mt-1">{LANGUAGES.length} {t("lang_picker_sub_a")} · {selected.length} {t("lang_picker_sub_b")} {max < 200 && `· max ${max}`}</p>
      <div className="mt-5 relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A0A0B8]" />
        <input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder={t("lang_picker_search")} className="au-input pl-9 text-sm" data-testid="lang-picker-search" autoFocus />
      </div>
      <div className="mt-4 max-h-[50vh] overflow-y-auto -mx-2">
        <div className="grid grid-cols-2 gap-1.5 px-2">
          {filtered.map(l => {
            const active = selected.includes(l.code);
            return (
              <button key={l.code} onClick={()=>onToggle(l.code)} className={`px-3 py-2 rounded-md text-xs border transition-colors flex items-center gap-2 ${active ? "bg-[#6366F1]/15 text-white border-[#6366F1]/40" : "bg-[#252540] text-[#D2D2E0] border-[#484868] hover:border-[#34343A] hover:text-white"}`} data-testid={`lang-picker-${l.code}`}>
                {active && <Check size={11} className="text-[#6366F1]" />}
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
