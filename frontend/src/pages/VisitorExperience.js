import React, { useEffect, useRef, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import { GoogleMap, useJsApiLoader, Marker, Circle, InfoWindow } from "@react-google-maps/api";
import { motion, AnimatePresence } from "framer-motion";
import { Headphones, Play, Pause, MapPin, Check, Volume2, VolumeX, ArrowRight, X, DoorOpen } from "lucide-react";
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
  const [completed, setCompleted] = useState(false);
  const [quitConfirm, setQuitConfirm] = useState(false);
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

  // Sequential progression: a point is "playable" only if all previous ones are visited.
  const orderedPoints = project?.points || [];
  const totalPoints = orderedPoints.length;
  const nextRequiredIndex = orderedPoints.findIndex(p => !visited.has(p.id));
  const isUnlocked = (point) => {
    const idx = orderedPoints.findIndex(p => p.id === point.id);
    if (idx < 0) return false;
    return idx <= nextRequiredIndex || nextRequiredIndex === -1;
  };
  const isVisitedPoint = (point) => visited.has(point.id);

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
    // Only auto-trigger the NEXT required point in the sequence.
    const next = orderedPoints[nextRequiredIndex];
    if (!next) return;
    const d = distanceMeters(userPos, { lat: next.latitude, lng: next.longitude });
    if (d <= next.trigger_radius) {
      setActivePoint(next);
      setVisited(prev => new Set(prev).add(next.id));
      trackEvent({ projectId: project.id, pointId: next.id, eventType: "listen" });
    }
  }, [userPos, project, visited, activePoint]); // eslint-disable-line react-hooks/exhaustive-deps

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
    // First-time listen is GPS-only (handled in useEffect). The popup only allows replay of already-visited points.
    if (!isVisitedPoint(tappedPoint)) return;
    setActivePoint(tappedPoint);
    trackEvent({ projectId: project.id, pointId: tappedPoint.id, eventType: "listen" });
    setTappedPoint(null);
  };

  const onPlayerClose = () => {
    const wasLast = activePoint && totalPoints > 0 && visited.size >= totalPoints;
    setActivePoint(null);
    setIsPointPlaying(false);
    if (wasLast && !completed) setCompleted(true);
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
              <h1 className="text-4xl sm:text-5xl md:text-7xl mt-5 leading-[0.95] font-medium tracking-tight">{projectName}</h1>
              {projectDesc && <p className="text-white/85 mt-5 leading-relaxed text-sm md:text-base">{projectDesc}</p>}
              <div className="mt-3 text-white/60 text-xs flex items-center gap-3">
                <span className="flex items-center gap-1.5"><MapPin size={12}/> {project.points?.length || 0} {t("v_points")}</span>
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
                {project.points?.map((p, i) => {
                  const v = visited.has(p.id);
                  const unlocked = isUnlocked(p);
                  return (
                  <React.Fragment key={p.id}>
                    <Marker
                      position={{ lat: p.latitude, lng: p.longitude }}
                      label={{ text: String(i+1), color: "#FFFFFF", fontSize: "11px", fontWeight: "700" }}
                      icon={{
                        path: window.google?.maps.SymbolPath.CIRCLE,
                        scale: 14,
                        fillColor: v ? "#10B981" : (unlocked ? "#6366F1" : "#6B7280"),
                        fillOpacity: v ? 0.85 : (unlocked ? 1 : 0.55),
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
                );})}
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
                {tappedPoint && (() => {
                  const tappedIdx = orderedPoints.findIndex(p => p.id === tappedPoint.id);
                  const isVisited = isVisitedPoint(tappedPoint);
                  const isUnlk = isUnlocked(tappedPoint);
                  const lockedRequiredIdx = nextRequiredIndex; // 0-based
                  const inRange = userPos ? distanceMeters(userPos, { lat: tappedPoint.latitude, lng: tappedPoint.longitude }) <= tappedPoint.trigger_radius : false;
                  const distM = userPos ? Math.round(distanceMeters(userPos, { lat: tappedPoint.latitude, lng: tappedPoint.longitude })) : null;
                  const distLabel = distM == null ? "—" : (distM < 1000 ? `${distM} m` : `${(distM/1000).toFixed(1)} km`);
                  return (
                  <InfoWindow
                    position={{ lat: tappedPoint.latitude, lng: tappedPoint.longitude }}
                    onCloseClick={()=>setTappedPoint(null)}
                    options={{ pixelOffset: new window.google.maps.Size(0, -22) }}
                  >
                    <div style={{ padding: 0, minWidth: 220, maxWidth: 260, fontFamily: "'Geist', sans-serif", borderRadius: 10, overflow: "hidden" }}>
                      {tappedPoint.image_url && (
                        <div style={{ width: "100%", height: 120, marginBottom: 8, background: "#FAFAFD", overflow: "hidden", borderRadius: 8, position: "relative" }}>
                          <img
                            src={publicUrl(tappedPoint.image_url)}
                            alt=""
                            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", filter: !isVisited && !isUnlk ? "grayscale(1) brightness(0.7)" : "none" }}
                            data-testid="visitor-popup-image"
                          />
                          {!isVisited && !isUnlk && (
                            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(30,30,54,0.55)", color: "#fff", fontSize: 22 }}>
                              🔒
                            </div>
                          )}
                        </div>
                      )}
                      <div style={{ padding: tappedPoint.image_url ? "0 4px 4px" : 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600, fontSize: 14, color: "#1E1E36" }}>
                          {isVisited && <span style={{ width: 16, height: 16, borderRadius: 16, background: "#10B981", color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 10 }}>✓</span>}
                          {tappedPoint.translations?.find(tt => tt.language === language)?.title || `${t("v_step")} ${tappedIdx + 1}`}
                        </div>
                        {(tappedPoint.translations?.find(tt => tt.language === language)?.description) && (
                          <div style={{ fontSize: 12, color: "#8E8EA8", marginTop: 4, lineHeight: 1.4 }}>
                            {tappedPoint.translations.find(tt => tt.language === language).description}
                          </div>
                        )}

                        {!isVisited && !isUnlk ? (
                          <div style={{ marginTop: 10, padding: "8px 10px", background: "#F3F4F6", border: "1px solid #E5E7EB", borderRadius: 8, fontSize: 11, color: "#6B7280", display: "flex", alignItems: "center", gap: 6 }} data-testid="visitor-popup-locked">
                            <span style={{ fontSize: 13 }}>🔒</span>
                            {t("v_popup_locked").replace("{n}", String(lockedRequiredIdx + 1))}
                          </div>
                        ) : isVisited ? (
                          // Already visited: replay anywhere.
                          <button
                            onClick={onListenTapped}
                            style={{ marginTop: 10, width: "100%", padding: "8px 10px", background: "linear-gradient(135deg, #475569, #334155)", color: "#fff", border: 0, borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, boxShadow: "0 4px 14px -4px rgba(71,85,105,0.45)" }}
                            data-testid="visitor-popup-replay"
                          >
                            ↻ {t("v_popup_replay")}
                          </button>
                        ) : (
                          // Unlocked but NOT yet visited: only inform — audio triggers automatically by GPS once inside the radius.
                          <div
                            style={{ marginTop: 10, padding: "10px 12px", background: inRange ? "linear-gradient(135deg, rgba(99,102,241,0.10), rgba(139,92,246,0.10))" : "#F3F4F6", border: inRange ? "1px solid rgba(99,102,241,0.35)" : "1px solid #E5E7EB", borderRadius: 8, fontSize: 11, color: inRange ? "#4338CA" : "#6B7280" }}
                            data-testid="visitor-popup-approach"
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
                              <span style={{ fontSize: 13 }}>{inRange ? "🎧" : "📍"}</span>
                              {inRange ? t("v_popup_inrange") : t("v_popup_approach").replace("{d}", distLabel)}
                            </div>
                            <div style={{ marginTop: 4, fontSize: 10, color: inRange ? "#6366F1" : "#9CA3AF" }}>
                              {t("v_popup_auto_hint")}
                            </div>
                          </div>
                        )}

                        <button
                          onClick={()=>setTappedPoint(null)}
                          style={{ marginTop: 6, width: "100%", padding: "6px 10px", background: "transparent", color: "#6B7280", border: "1px solid #E5E7EB", borderRadius: 8, fontSize: 11, fontWeight: 500, cursor: "pointer" }}
                          data-testid="visitor-popup-close"
                        >
                          {t("v_popup_close")}
                        </button>
                      </div>
                    </div>
                  </InfoWindow>
                );})()}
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
                  onClose={onPlayerClose}
                  onQuit={() => setQuitConfirm(true)}
                  onPlayingChange={setIsPointPlaying}
                />
              )}
            </AnimatePresence>

            <AnimatePresence>
              {completed && (
                <CompletionModal
                  projectName={projectName}
                  totalPoints={totalPoints}
                  onReplay={() => { setCompleted(false); setVisited(new Set()); }}
                  onClose={() => setCompleted(false)}
                />
              )}
            </AnimatePresence>

            <AnimatePresence>
              {quitConfirm && (
                <QuitConfirmModal
                  onCancel={() => setQuitConfirm(false)}
                  onConfirm={() => {
                    setQuitConfirm(false);
                    setActivePoint(null);
                    setIsPointPlaying(false);
                    setVisited(new Set());
                    setCompleted(false);
                    // Scroll back to top so visitor lands on the welcome screen
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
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

function PlayerSheet({ point, language, index, audioRef, onClose, onQuit, onPlayingChange }) {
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
        <div>
          <div className="label-eyebrow flex items-center gap-2"><Check size={11} className="text-[#6366F1]"/> {t("v_step")} {index} · {t("v_player_listen")}</div>
          <h3 className="text-2xl font-medium mt-2 tracking-tight">{tr.title || `${t("v_step")} ${index}`}</h3>
          {tr.description && <p className="text-[#D2D2E0] mt-2 leading-relaxed text-sm">{tr.description}</p>}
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

        <div className="mt-5 pt-4 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-center gap-2">
          <button
            onClick={onClose}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white/[0.04] hover:bg-white/[0.10] border border-white/[0.08] text-[var(--au-ink-soft)] hover:text-white text-xs font-medium transition-all w-full sm:w-auto"
            data-testid="visitor-player-close"
          >
            <X size={13}/> {t("v_player_close")}
          </button>
          <button
            onClick={onQuit}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-transparent border border-transparent text-[var(--au-ink-mute)] hover:text-[#FCA5A5] hover:bg-[#7F1D1D]/15 text-xs font-medium transition-all w-full sm:w-auto"
            data-testid="visitor-player-quit"
          >
            <DoorOpen size={13}/> {t("v_player_quit")}
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function CompletionModal({ projectName, totalPoints, onReplay, onClose }) {
  const { t } = useI18n();
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="absolute inset-0 z-30 flex items-center justify-center px-5"
      style={{ background: "radial-gradient(circle at center, rgba(99,102,241,0.20) 0%, rgba(10,10,20,0.92) 70%)" }}
      data-testid="visitor-completion-modal"
    >
      <motion.div
        initial={{ y: 20, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 20, opacity: 0 }}
        transition={{ type: "spring", damping: 22, stiffness: 240 }}
        className="relative bg-[#1E1E36]/95 backdrop-blur-2xl border border-[#484868] rounded-3xl p-8 max-w-md w-full text-center shadow-[0_30px_80px_-20px_rgba(99,102,241,0.45)]"
      >
        <div className="absolute inset-0 rounded-3xl pointer-events-none" style={{ background: "linear-gradient(135deg, rgba(99,102,241,0.10), transparent 60%)" }} />
        <div className="relative">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white mx-auto shadow-[0_10px_30px_-8px_rgba(99,102,241,0.7)]">
            <Check size={26}/>
          </div>
          <div className="label-eyebrow text-[10px] text-[#A0A0B8] mt-5">{t("v_done_eyebrow")}</div>
          <h3 className="text-2xl md:text-3xl font-medium tracking-tight mt-2 leading-tight">{t("v_done_title")}</h3>
          <p className="text-[#D2D2E0] mt-3 text-sm leading-relaxed">
            {t("v_done_sub").replace("{n}", String(totalPoints)).replace("{name}", projectName || "Akily Echo")}
          </p>

          <div className="mt-7 grid grid-cols-2 gap-2">
            <button onClick={onReplay} className="au-button-soft text-xs py-2.5" data-testid="visitor-done-replay">
              ↻ {t("v_done_replay")}
            </button>
            <button onClick={onClose} className="au-button-primary text-xs py-2.5" data-testid="visitor-done-close">
              {t("v_done_close")}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function QuitConfirmModal({ onCancel, onConfirm }) {
  const { t } = useI18n();
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="absolute inset-0 z-40 flex items-center justify-center px-5"
      style={{ background: "rgba(10,10,20,0.78)", backdropFilter: "blur(8px)" }}
      onClick={onCancel}
      data-testid="visitor-quit-modal"
    >
      <motion.div
        initial={{ y: 18, opacity: 0, scale: 0.97 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 18, opacity: 0 }}
        transition={{ type: "spring", damping: 22, stiffness: 240 }}
        className="relative bg-[#1E1E36] border border-[#484868] rounded-2xl p-6 max-w-sm w-full shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#7F1D1D]/40 to-[#4338CA]/20 border border-[#7F1D1D]/40 flex items-center justify-center text-[#FCA5A5] flex-shrink-0">
            <DoorOpen size={18}/>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-lg font-medium tracking-tight">{t("v_quit_title")}</div>
            <p className="text-[var(--au-ink-soft)] mt-1 text-sm">{t("v_quit_sub")}</p>
          </div>
        </div>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            className="au-button-ghost text-xs"
            data-testid="visitor-quit-cancel"
          >
            {t("v_quit_cancel")}
          </button>
          <button
            onClick={onConfirm}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#9F1239] text-white font-medium text-xs border border-[#7F1D1D] hover:brightness-110 shadow-[0_8px_24px_-8px_rgba(220,38,38,0.5)] transition-all"
            data-testid="visitor-quit-confirm"
          >
            <DoorOpen size={12}/> {t("v_quit_confirm")}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

