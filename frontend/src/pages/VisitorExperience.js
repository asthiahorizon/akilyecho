import React, { useEffect, useRef, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import { GoogleMap, useJsApiLoader, Marker, Circle, InfoWindow } from "@react-google-maps/api";
import { motion, AnimatePresence } from "framer-motion";
import { Headphones, Play, Pause, MapPin, Check, Volume2, VolumeX, ArrowRight } from "lucide-react";
import { getPublicProjectBySlug, trackEvent } from "../lib/db";
import { publicUrl } from "../lib/supabase";
import { langMeta } from "../lib/languages";
import { useI18n, UI_LANGUAGES } from "../lib/i18n";
import { LangSwitcher } from "../components/NavBar";

const GOOGLE_MAPS_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;

const LIGHT_MAP_STYLES = [
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "poi.medical", stylers: [{ visibility: "off" }] },
  { featureType: "poi.school", stylers: [{ visibility: "off" }] },
  { featureType: "poi.attraction", elementType: "labels", stylers: [{ visibility: "simplified" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
];

const MAP_OPTIONS = {
  styles: LIGHT_MAP_STYLES,
  disableDefaultUI: true,
  zoomControl: false,
  clickableIcons: false,
  gestureHandling: "greedy",
  backgroundColor: "#ECECE5",
};

const containerStyle = { width: "100%", height: "100%" };

function distanceMeters(a, b) {
  if (!a || !b) return Infinity;
  const R = 6371000;
  const toRad = (d) => d * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat), lat2 = toRad(b.lat);
  const x = Math.sin(dLat/2)**2 + Math.sin(dLon/2)**2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(x));
}

export default function VisitorExperience() {
  const { slug } = useParams();
  const { t } = useI18n();
  const [project, setProject] = useState(null);
  const [error, setError] = useState(null);
  const [step, setStep] = useState("welcome");
  const [language, setLanguage] = useState("fr");
  const [userPos, setUserPos] = useState(null);
  const [gpsError, setGpsError] = useState(null);
  const [activePoint, setActivePoint] = useState(null);
  const [tappedPoint, setTappedPoint] = useState(null); // popup on marker click
  const [visited, setVisited] = useState(new Set());
  const [muted, setMuted] = useState(false);
  const [isPointPlaying, setIsPointPlaying] = useState(false);
  const audioRef = useRef(null);
  const ambianceRef = useRef(null);
  const watchIdRef = useRef(null);
  const mapRef = useRef(null);
  const initialFitDone = useRef(false);

  const { isLoaded: mapsLoaded } = useJsApiLoader({
    googleMapsApiKey: GOOGLE_MAPS_KEY,
    id: "akily-echo-google-maps",
  });

  useEffect(() => {
    getPublicProjectBySlug(slug)
      .then(d => {
        setProject(d);
        setLanguage(d.languages?.[0] || "fr");
        trackEvent({ projectId: d.id, eventType: "view" });
      })
      .catch(() => setError(t("v_not_found")));
  }, [slug]);

  const projectTr = project?.translations?.find(tt => tt.language === language) || {};
  // FREE plan = no cover. The visitor should see "Akily Echo" by default.
  const projectName = projectTr.name || project?.name;
  const projectDesc = projectTr.description || project?.description;
  const hasCover = !!project?.cover_image;

  useEffect(() => {
    if (step !== "live") return;
    if (!navigator.geolocation) { setGpsError(t("v_no_audio")); return; }
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => { setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGpsError(null); },
      (err) => setGpsError(err.message || t("v_gps_skip")),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 }
    );
    return () => { if (watchIdRef.current != null) navigator.geolocation.clearWatch(watchIdRef.current); };
  }, [step]);

  useEffect(() => {
    if (!userPos || !project || activePoint) return;
    for (const pt of project.points || []) {
      if (visited.has(pt.id)) continue;
      const d = distanceMeters(userPos, { lat: pt.latitude, lng: pt.longitude });
      if (d <= pt.trigger_radius) {
        setActivePoint(pt);
        setVisited(prev => new Set(prev).add(pt.id));
        trackEvent({ projectId: project.id, pointId: pt.id, eventType: "listen" });
        break;
      }
    }
  }, [userPos, project, visited, activePoint]);

  // Audio ducking: when point audio plays, MUTE ambiance (= volume 0). Restore when paused/closed.
  useEffect(() => {
    const amb = ambianceRef.current;
    if (!amb) return;
    if (isPointPlaying) {
      amb.volume = 0;
    } else {
      amb.volume = muted ? 0 : 0.3;
    }
  }, [isPointPlaying, muted]);

  const startExperience = () => {
    if (project?.ambiance_audio && ambianceRef.current) {
      ambianceRef.current.volume = 0.3;
      ambianceRef.current.loop = true;
      ambianceRef.current.play().catch(() => {});
    }
    setStep("gps");
  };

  const allowGps = () => {
    if (!navigator.geolocation) { setStep("live"); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => { setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setStep("live"); },
      () => { setStep("live"); },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const onMapLoad = useCallback((map) => {
    mapRef.current = map;
    if (initialFitDone.current) return;
    initialFitDone.current = true;
    if (project?.points?.length > 0) {
      if (project.points.length === 1) {
        map.setCenter({ lat: project.points[0].latitude, lng: project.points[0].longitude });
        map.setZoom(16);
      } else {
        const bounds = new window.google.maps.LatLngBounds();
        project.points.forEach(p => bounds.extend({ lat: p.latitude, lng: p.longitude }));
        map.fitBounds(bounds, 60);
      }
    } else if (userPos) {
      map.setCenter(userPos);
      map.setZoom(16);
    }
  }, [project, userPos]);

  useEffect(() => {
    if (mapRef.current && userPos) mapRef.current.panTo(userPos);
  }, [userPos]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
    if (ambianceRef.current && !isPointPlaying) ambianceRef.current.muted = muted;
  }, [muted, isPointPlaying]);

  const onMarkerClick = (point) => setTappedPoint(point);
  const onListenTapped = () => {
    if (!tappedPoint) return;
    setActivePoint(tappedPoint);
    setVisited(prev => new Set(prev).add(tappedPoint.id));
    trackEvent({ projectId: project.id, pointId: tappedPoint.id, eventType: "listen" });
    setTappedPoint(null);
  };

  if (error) return (
    <div className="min-h-screen flex items-center justify-center bg-[#1E1E36] text-white p-6 text-center">
      <div>
        <div className="text-3xl font-medium tracking-tight">{t("v_not_found")}</div>
        <p className="mt-3 text-[#D2D2E0] text-sm">{t("v_not_found_sub")}</p>
      </div>
    </div>
  );
  if (!project) return <div className="min-h-screen flex items-center justify-center bg-[#1E1E36] text-[#A0A0B8]" data-testid="visitor-loading">{t("loading")}</div>;

  return (
    <div className="min-h-screen bg-[#1E1E36] text-[#FAFAFD]">
      {project.ambiance_audio && <audio ref={ambianceRef} src={publicUrl(project.ambiance_audio)} preload="auto" />}

      <AnimatePresence mode="wait">
        {step === "welcome" && (
          <motion.section key="welcome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative min-h-screen flex flex-col" data-testid="visitor-welcome">
            <div className="absolute top-4 right-4 z-20"><LangSwitcher /></div>
            <div className="absolute inset-0">
              {hasCover ? (
                <>
                  <img src={publicUrl(project.cover_image)} alt="" className="w-full h-full object-cover" />
                  <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(10,10,11,0.3) 0%, rgba(10,10,11,0.95) 100%)" }} />
                </>
              ) : (
                <>
                  <div className="absolute inset-0 au-glow-red" />
                  <div className="absolute inset-0 au-grid-bg opacity-30" />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="text-[18vw] md:text-[12vw] font-medium tracking-[-0.05em] text-[#6366F1]/15 select-none">Akily Echo</div>
                  </div>
                </>
              )}
            </div>
            <div className="relative flex-1 flex flex-col justify-end p-6 pb-12 max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/15 bg-black/40 backdrop-blur text-xs text-white/80 self-start">
                <span className="au-dot" /> {t("v_immersive")}
              </div>
              <h1 className="text-5xl md:text-7xl mt-5 leading-[0.95] font-medium tracking-tight">{projectName}</h1>
              {projectDesc && <p className="text-white/85 mt-5 leading-relaxed text-sm md:text-base">{projectDesc}</p>}
              <div className="mt-3 text-white/60 text-xs flex items-center gap-3">
                <span className="flex items-center gap-1.5"><MapPin size={12}/> {project.points?.length || 0} {t("v_points")}</span>
                <span>·</span>
                <span>{t("v_headphones")}</span>
              </div>
            </div>
            <div className="relative p-5 pb-8">
              {project.languages && project.languages.length > 1 && (
                <div className="mb-4 flex flex-wrap gap-1.5 justify-center">
                  {project.languages.map(l => {
                    const meta = langMeta(l);
                    return (
                      <button key={l} onClick={()=>setLanguage(l)} className={`px-3 py-1 rounded-md text-xs border transition-colors ${language === l ? "bg-white text-black border-white" : "border-white/20 text-white/80 hover:border-white/40"}`} data-testid={`visitor-lang-${l}`}>
                        <span className="font-mono mr-1.5 opacity-60">{meta.flag}</span>
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              )}
              <button onClick={startExperience} className="au-button-primary w-full" data-testid="visitor-start">
                <Headphones size={15}/> {t("v_start")} <ArrowRight size={14}/>
              </button>
            </div>
          </motion.section>
        )}

        {step === "gps" && (
          <motion.section key="gps" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="min-h-screen flex flex-col items-center justify-center p-8 text-center relative" data-testid="visitor-gps">
            <div className="absolute inset-0 au-glow-red pointer-events-none" />
            <div className="relative">
              <div className="w-16 h-16 rounded-full bg-[#6366F1]/15 border border-[#6366F1]/40 flex items-center justify-center mb-6 mx-auto text-[#6366F1] relative">
                <MapPin size={24} />
                <span className="au-pulse-ring" />
              </div>
              <h2 className="text-3xl md:text-4xl font-medium tracking-tight">{t("v_gps_title")}</h2>
              <p className="text-[#D2D2E0] mt-3 max-w-sm leading-relaxed text-sm mx-auto">{t("v_gps_sub")}</p>
              <button onClick={allowGps} className="au-button-primary mt-8" data-testid="visitor-gps-allow">{t("v_gps_allow")}</button>
              <div>
                <button onClick={()=>setStep("live")} className="text-[#A0A0B8] mt-4 text-xs hover:text-white" data-testid="visitor-gps-skip">{t("v_gps_skip")}</button>
              </div>
            </div>
          </motion.section>
        )}

        {step === "live" && (
          <motion.section key="live" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative h-screen w-screen overflow-hidden" data-testid="visitor-live">
            {!mapsLoaded ? (
              <div className="h-full w-full flex items-center justify-center bg-[#ECECE5] text-[#A0A0B8] text-sm">{t("loading")}</div>
            ) : (
              <GoogleMap mapContainerStyle={containerStyle} options={MAP_OPTIONS} onLoad={onMapLoad}>
                {project.points?.map((p, i) => (
                  <React.Fragment key={p.id}>
                    <Marker
                      position={{ lat: p.latitude, lng: p.longitude }}
                      label={{ text: String(i+1), color: "#FFFFFF", fontSize: "11px", fontWeight: "700" }}
                      icon={{
                        path: window.google?.maps.SymbolPath.CIRCLE,
                        scale: 14,
                        fillColor: visited.has(p.id) ? "#4338CA" : "#6366F1",
                        fillOpacity: visited.has(p.id) ? 0.6 : 1,
                        strokeColor: "#FFFFFF",
                        strokeWeight: 3,
                      }}
                      onClick={()=>onMarkerClick(p)}
                    />
                    <Circle
                      center={{ lat: p.latitude, lng: p.longitude }}
                      radius={p.trigger_radius}
                      options={{
                        strokeColor: visited.has(p.id) ? "#4338CA" : "#6366F1",
                        strokeOpacity: 0.5,
                        strokeWeight: 1,
                        fillColor: "#6366F1",
                        fillOpacity: 0.06,
                        clickable: false,
                      }}
                    />
                  </React.Fragment>
                ))}
                {userPos && (
                  <Marker
                    position={userPos}
                    icon={{
                      path: window.google?.maps.SymbolPath.CIRCLE,
                      scale: 8,
                      fillColor: "#1f6feb",
                      fillOpacity: 1,
                      strokeColor: "#FFFFFF",
                      strokeWeight: 3,
                    }}
                  />
                )}
                {tappedPoint && (
                  <InfoWindow
                    position={{ lat: tappedPoint.latitude, lng: tappedPoint.longitude }}
                    onCloseClick={()=>setTappedPoint(null)}
                    options={{ pixelOffset: new window.google.maps.Size(0, -22) }}
                  >
                    <div style={{ padding: 0, minWidth: 220, maxWidth: 260, fontFamily: "'Geist', sans-serif", borderRadius: 10, overflow: "hidden" }}>
                      {tappedPoint.image_url && (
                        <div style={{ width: "100%", height: 120, marginBottom: 8, background: "#FAFAFD", overflow: "hidden", borderRadius: 8 }}>
                          <img
                            src={publicUrl(tappedPoint.image_url)}
                            alt=""
                            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            data-testid="visitor-popup-image"
                          />
                        </div>
                      )}
                      <div style={{ padding: tappedPoint.image_url ? "0 4px 4px" : 4 }}>
                        <div style={{ fontWeight: 600, fontSize: 14, color: "#1E1E36" }}>
                          {tappedPoint.translations?.find(tt => tt.language === language)?.title || `${t("editor_point")} ${(project.points || []).findIndex(p => p.id === tappedPoint.id) + 1}`}
                        </div>
                        {(tappedPoint.translations?.find(tt => tt.language === language)?.description) && (
                          <div style={{ fontSize: 12, color: "#8E8EA8", marginTop: 4, lineHeight: 1.4 }}>
                            {tappedPoint.translations.find(tt => tt.language === language).description}
                          </div>
                        )}
                        <button
                          onClick={onListenTapped}
                          style={{ marginTop: 10, width: "100%", padding: "8px 10px", background: "linear-gradient(135deg, #6366F1, #8B5CF6)", color: "#fff", border: 0, borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, boxShadow: "0 4px 14px -4px rgba(99,102,241,0.55)" }}
                          data-testid="visitor-popup-listen"
                        >
                          ▶ {t("v_listen_btn")}
                        </button>
                      </div>
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            )}

            <div className="absolute top-0 left-0 right-0 p-3 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent text-white pointer-events-none">
              <div className="pointer-events-auto au-glass border border-[#484868] rounded-lg px-3 py-2">
                <div className="text-[10px] text-[#D2D2E0] uppercase tracking-wider">{visited.size}/{project.points?.length || 0} {t("v_points")}</div>
                <div className="text-sm font-medium mt-0.5 truncate max-w-[200px]">{projectName}</div>
              </div>
              <div className="pointer-events-auto flex items-center gap-2">
                {project.languages?.length > 1 && (
                  <select value={language} onChange={(e)=>setLanguage(e.target.value)} className="au-input text-xs py-1 px-2 max-w-[110px]" data-testid="visitor-lang-select">
                    {project.languages.map(l => <option key={l} value={l}>{langMeta(l).flag} {langMeta(l).label}</option>)}
                  </select>
                )}
                <button onClick={()=>setMuted(m => !m)} className="w-9 h-9 rounded-lg bg-black/60 border border-[#484868] backdrop-blur flex items-center justify-center" data-testid="visitor-mute">
                  {muted ? <VolumeX size={14}/> : <Volume2 size={14}/>}
                </button>
              </div>
            </div>

            {gpsError && (
              <div className="absolute bottom-32 left-3 right-3 mx-auto max-w-md bg-[#4338CA] text-white p-3 rounded-lg text-xs border border-[#6366F1]" data-testid="visitor-gps-error">
                {gpsError}
              </div>
            )}

            <AnimatePresence>
              {activePoint && (
                <PlayerSheet
                  key={activePoint.id}
                  point={activePoint}
                  language={language}
                  index={(project.points || []).findIndex(p => p.id === activePoint.id) + 1}
                  audioRef={audioRef}
                  onClose={()=>{ setActivePoint(null); setIsPointPlaying(false); }}
                  onPlayingChange={setIsPointPlaying}
                />
              )}
            </AnimatePresence>

            {!activePoint && !gpsError && (
              <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="absolute bottom-5 left-3 right-3 mx-auto max-w-md au-glass border border-[#484868] text-white p-3 rounded-xl text-center text-xs pointer-events-none" data-testid="visitor-instructions">
                <div className="label-eyebrow text-[10px] text-[#D2D2E0]">{userPos ? t("v_position_ok") : t("v_position_wait")}</div>
                <div className="mt-0.5 text-[#E4E4E7]">{t("v_approach")}</div>
              </motion.div>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

function PlayerSheet({ point, language, index, audioRef, onClose, onPlayingChange }) {
  const { t } = useI18n();
  const tr = point.translations?.find(tt => tt.language === language) || point.translations?.[0] || {};
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const a = audioRef.current; if (!a) return;
    const onTime = () => { setProgress(a.currentTime); setDuration(a.duration || 0); };
    const onPlay = () => { setPlaying(true); onPlayingChange?.(true); };
    const onPause = () => { setPlaying(false); onPlayingChange?.(false); };
    const onEnded = () => { setPlaying(false); onPlayingChange?.(false); };
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onTime);
    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    a.addEventListener("ended", onEnded);
    a.play().then(() => { setPlaying(true); onPlayingChange?.(true); }).catch(() => setPlaying(false));
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
      a.removeEventListener("ended", onEnded);
      a.pause();
      onPlayingChange?.(false);
    };
  }, [point.id]);

  const toggle = () => {
    const a = audioRef.current; if (!a) return;
    if (playing) a.pause(); else a.play();
  };

  const fmt = (s) => {
    if (!s || !isFinite(s)) return "0:00";
    const m = Math.floor(s / 60);
    const ss = Math.floor(s % 60).toString().padStart(2, "0");
    return `${m}:${ss}`;
  };

  return (
    <motion.div
      initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
      transition={{ type: "spring", damping: 28, stiffness: 220 }}
      drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={0.2}
      onDragEnd={(_, info) => { if (info.offset.y > 120) onClose(); }}
      className="absolute bottom-0 left-0 right-0 rounded-t-2xl border-t border-[#484868] shadow-[0_-12px_40px_rgba(0,0,0,0.6)] text-[#FAFAFD]"
      style={{ background: "rgba(10,10,11,0.92)", backdropFilter: "saturate(180%) blur(24px)" }}
      data-testid="visitor-player"
    >
      {tr.audio_url && <audio ref={audioRef} src={publicUrl(tr.audio_url)} preload="auto" />}
      <div className="w-10 h-1 bg-white/15 rounded-full mx-auto mt-3" />
      <div className="px-5 pt-4 pb-7">
        {point.image_url && (
          <div className="w-full h-44 rounded-xl overflow-hidden mb-4 -mt-1 bg-[#353555] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)]">
            <img src={publicUrl(point.image_url)} alt="" className="w-full h-full object-cover" data-testid="visitor-player-image" />
          </div>
        )}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="label-eyebrow flex items-center gap-2"><Check size={11} className="text-[#6366F1]"/> {t("editor_point")} {index} · {t("v_player_listen")}</div>
            <h3 className="text-2xl font-medium mt-2 tracking-tight">{tr.title || `${t("editor_point")} ${index}`}</h3>
            {tr.description && <p className="text-[#D2D2E0] mt-2 leading-relaxed text-sm">{tr.description}</p>}
          </div>
          <button onClick={onClose} className="text-[#A0A0B8] hover:text-white text-xs" data-testid="visitor-player-close">{t("v_player_close")}</button>
        </div>

        <div className="mt-5">
          <div className="h-1 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-[#6366F1] transition-all" style={{ width: duration ? `${(progress/duration)*100}%` : "0%" }} />
          </div>
          <div className="flex items-center justify-between text-xs text-[#A0A0B8] mt-2 font-mono">
            <span>{fmt(progress)}</span>
            <span>{fmt(duration)}</span>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center">
          {!tr.audio_url ? (
            <div className="text-sm text-[#A0A0B8]">{t("v_no_audio")}</div>
          ) : (
            <button onClick={toggle} className="w-14 h-14 rounded-full bg-[#6366F1] text-white flex items-center justify-center hover:bg-[#4F46E5] transition-colors shadow-[0_0_0_4px_rgba(99,102,241,0.25)]" data-testid="visitor-player-toggle">
              {playing ? <Pause size={20} fill="white"/> : <Play size={20} fill="white" className="ml-0.5"/>}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
