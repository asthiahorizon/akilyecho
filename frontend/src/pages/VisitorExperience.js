import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import { motion, AnimatePresence } from "framer-motion";
import { Headphones, Play, Pause, MapPin, Check, Volume2, VolumeX } from "lucide-react";
import { api, fileUrl } from "../lib/api";

const TILE_URL = "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";
const TILE_ATTR = '&copy; OSM &copy; CARTO';

const LANGUAGES = [
  { code: "fr", label: "Français" },
  { code: "en", label: "English" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
];

const VISITOR_HERO = "https://images.unsplash.com/photo-1637279885437-41ab93aa1bf2?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA2MTJ8MHwxfHNlYXJjaHwyfHxwZXJzb24lMjBsaXN0ZW5pbmclMjB0byUyMGhlYWRwaG9uZXMlMjBpbiUyMG5hdHVyZSUyMG91dGRvb3J8ZW58MHx8fHwxNzc4MjE1MzQ0fDA&ixlib=rb-4.1.0&q=85";

const visitedIcon = (n, visited) => L.divIcon({
  html: `<div class="au-marker" style="background:${visited ? "#21362C" : "#2E4A3D"}; opacity:${visited ? 0.7 : 1}">${n}</div>`,
  className: "au-marker-wrapper",
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const userIcon = L.divIcon({
  html: `<div class="au-marker-user"></div>`,
  className: "au-user-wrapper",
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function FollowUser({ position }) {
  const map = useMap();
  useEffect(() => { if (position) map.panTo(position, { animate: true, duration: 0.6 }); }, [position]);
  return null;
}

function distanceMeters(a, b) {
  if (!a || !b) return Infinity;
  const R = 6371000;
  const toRad = (d) => d * Math.PI / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]), lat2 = toRad(b[0]);
  const x = Math.sin(dLat/2)**2 + Math.sin(dLon/2)**2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(x));
}

export default function VisitorExperience() {
  const { slug } = useParams();
  const [project, setProject] = useState(null);
  const [error, setError] = useState(null);
  const [step, setStep] = useState("welcome"); // welcome | language | gps | live
  const [language, setLanguage] = useState("fr");
  const [userPos, setUserPos] = useState(null);
  const [gpsError, setGpsError] = useState(null);
  const [activePoint, setActivePoint] = useState(null); // currently triggered
  const [visited, setVisited] = useState(new Set());
  const [muted, setMuted] = useState(false);
  const [ambiancePlaying, setAmbiancePlaying] = useState(false);
  const audioRef = useRef(null);
  const ambianceRef = useRef(null);
  const watchIdRef = useRef(null);

  useEffect(() => {
    api.get(`/public/projects/${slug}`)
      .then(r => {
        setProject(r.data);
        const langs = r.data.languages || ["fr"];
        if (!langs.includes(language)) setLanguage(langs[0]);
      })
      .catch(() => setError("Expérience introuvable"));
  }, [slug]);

  // Effective language
  useEffect(() => { if (project) setLanguage(project.languages?.[0] || "fr"); }, [project]);

  const projectTr = project?.translations?.find(t => t.language === language) || {};
  const projectName = projectTr.name || project?.name;
  const projectDesc = projectTr.description || project?.description;

  // GPS watch
  useEffect(() => {
    if (step !== "live") return;
    if (!navigator.geolocation) { setGpsError("Géolocalisation non supportée"); return; }
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => { setUserPos([pos.coords.latitude, pos.coords.longitude]); setGpsError(null); },
      (err) => setGpsError(err.message || "GPS refusé"),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 }
    );
    return () => {
      if (watchIdRef.current != null) navigator.geolocation.clearWatch(watchIdRef.current);
    };
  }, [step]);

  // Trigger detection
  useEffect(() => {
    if (!userPos || !project) return;
    if (activePoint) return; // don't override
    for (const pt of project.points || []) {
      if (visited.has(pt.id)) continue;
      const d = distanceMeters(userPos, [pt.latitude, pt.longitude]);
      if (d <= pt.trigger_radius) {
        setActivePoint(pt);
        setVisited(prev => new Set(prev).add(pt.id));
        break;
      }
    }
  }, [userPos, project, visited, activePoint]);

  const startExperience = () => {
    // Try to start ambiance with user gesture
    if (project?.ambiance_audio && ambianceRef.current) {
      ambianceRef.current.volume = 0.35;
      ambianceRef.current.loop = true;
      ambianceRef.current.play().then(() => setAmbiancePlaying(true)).catch(() => {});
    }
    setStep("gps");
  };

  const allowGps = () => {
    if (!navigator.geolocation) { setGpsError("GPS non supporté"); setStep("live"); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => { setUserPos([pos.coords.latitude, pos.coords.longitude]); setStep("live"); },
      (err) => { setGpsError(err.message || "Permission refusée"); setStep("live"); },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const closeActive = () => setActivePoint(null);

  // Mute toggle
  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
    if (ambianceRef.current) ambianceRef.current.muted = muted;
  }, [muted]);

  if (error) {
    return <div className="min-h-screen flex items-center justify-center bg-[#111] text-white p-6 text-center"><div><div className="font-serif-display text-3xl">Expérience introuvable</div><p className="mt-4 text-white/70">Le lien semble invalide ou supprimé.</p></div></div>;
  }
  if (!project) return <div className="min-h-screen flex items-center justify-center bg-[#F5F5F0]" data-testid="visitor-loading">…</div>;

  const center = project.points?.length ? [project.points[0].latitude, project.points[0].longitude] : [46.603354, 1.888334];

  return (
    <div className="min-h-screen bg-[#111] text-white">
      {/* Hidden ambiance audio */}
      {project.ambiance_audio && <audio ref={ambianceRef} src={fileUrl(project.ambiance_audio)} preload="auto" />}

      <AnimatePresence mode="wait">
        {step === "welcome" && (
          <motion.section
            key="welcome"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="relative min-h-screen flex flex-col"
            data-testid="visitor-welcome"
          >
            <div className="absolute inset-0">
              <img src={project.cover_image ? fileUrl(project.cover_image) : VISITOR_HERO} alt="" className="w-full h-full object-cover" />
              <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.7) 100%)" }} />
            </div>
            <div className="relative flex-1 flex flex-col justify-end p-8 pb-16 max-w-xl">
              <span className="label-eyebrow text-white/70">Auralia · Expérience immersive</span>
              <h1 className="font-serif-display text-5xl md:text-7xl mt-4 leading-[0.95]">{projectName}</h1>
              {projectDesc && <p className="text-white/85 mt-6 leading-relaxed">{projectDesc}</p>}
              <div className="mt-2 text-white/60 text-sm flex items-center gap-3">
                <span className="flex items-center gap-1"><MapPin size={12}/> {project.points?.length || 0} points</span>
              </div>
            </div>
            <div className="relative p-6 pb-10">
              {project.languages && project.languages.length > 1 && (
                <div className="mb-5 flex flex-wrap gap-2 justify-center">
                  {project.languages.map(l => {
                    const meta = LANGUAGES.find(x => x.code === l);
                    return (
                      <button key={l} onClick={()=>setLanguage(l)} className={`px-4 py-1.5 rounded-full text-xs border ${language === l ? "bg-white text-black border-white" : "border-white/30 text-white/80"}`} data-testid={`visitor-lang-${l}`}>{meta?.label || l}</button>
                    );
                  })}
                </div>
              )}
              <button onClick={startExperience} className="w-full au-button-primary bg-white text-black hover:bg-[#F5F5F0]" data-testid="visitor-start">
                <Headphones size={16}/> Commencer l'expérience
              </button>
              <p className="text-center text-white/50 text-xs mt-4">Casque conseillé · GPS requis</p>
            </div>
          </motion.section>
        )}

        {step === "gps" && (
          <motion.section
            key="gps"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="min-h-screen flex flex-col items-center justify-center p-8 text-center"
            data-testid="visitor-gps"
          >
            <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-8">
              <MapPin size={28} />
            </div>
            <h2 className="font-serif-display text-4xl">Activons votre position</h2>
            <p className="text-white/70 mt-4 max-w-sm leading-relaxed">L'expérience se déclenche en suivant vos pas. Votre position n'est jamais enregistrée.</p>
            <button onClick={allowGps} className="au-button-primary bg-white text-black hover:bg-[#F5F5F0] mt-10" data-testid="visitor-gps-allow">
              Autoriser la géolocalisation
            </button>
            <button onClick={()=>setStep("live")} className="text-white/60 mt-5 text-sm" data-testid="visitor-gps-skip">Continuer sans GPS</button>
          </motion.section>
        )}

        {step === "live" && (
          <motion.section
            key="live"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="relative h-screen w-screen overflow-hidden"
            data-testid="visitor-live"
          >
            <MapContainer center={userPos || center} zoom={16} className="h-full w-full" zoomControl={false} attributionControl={false}>
              <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
              {project.points?.map((p, i) => (
                <React.Fragment key={p.id}>
                  <Marker position={[p.latitude, p.longitude]} icon={visitedIcon(i+1, visited.has(p.id))} />
                  <Circle center={[p.latitude, p.longitude]} radius={p.trigger_radius} pathOptions={{ color: visited.has(p.id) ? "#21362C" : "#2E4A3D", fillColor: "#2E4A3D", fillOpacity: 0.06, weight: 1 }} />
                </React.Fragment>
              ))}
              {userPos && <Marker position={userPos} icon={userIcon} />}
              {userPos && <FollowUser position={userPos} />}
            </MapContainer>

            {/* TOP BAR */}
            <div className="absolute top-0 left-0 right-0 p-4 flex items-center justify-between bg-gradient-to-b from-black/50 to-transparent text-white pointer-events-none">
              <div className="pointer-events-auto">
                <div className="text-xs text-white/70 label-eyebrow">{visited.size}/{project.points?.length || 0} points</div>
                <div className="font-serif-display text-xl mt-1 truncate max-w-[200px]">{projectName}</div>
              </div>
              <button onClick={()=>setMuted(m => !m)} className="pointer-events-auto w-10 h-10 rounded-full bg-white/20 backdrop-blur flex items-center justify-center" data-testid="visitor-mute">
                {muted ? <VolumeX size={16}/> : <Volume2 size={16}/>}
              </button>
            </div>

            {gpsError && (
              <div className="absolute bottom-32 left-4 right-4 mx-auto max-w-md bg-[#8C3A3A]/90 text-white p-3 rounded-2xl text-sm" data-testid="visitor-gps-error">
                {gpsError}
              </div>
            )}

            {/* AUDIO PLAYER SHEET */}
            <AnimatePresence>
              {activePoint && (
                <PlayerSheet
                  key={activePoint.id}
                  point={activePoint}
                  language={language}
                  index={(project.points || []).findIndex(p => p.id === activePoint.id) + 1}
                  audioRef={audioRef}
                  onClose={closeActive}
                />
              )}
            </AnimatePresence>

            {/* INSTRUCTIONS */}
            {!activePoint && !gpsError && (
              <motion.div
                initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                className="absolute bottom-6 left-4 right-4 mx-auto max-w-md au-glass border border-white/10 bg-black/40 text-white p-4 rounded-2xl text-center text-sm pointer-events-none"
                data-testid="visitor-instructions"
              >
                <div className="label-eyebrow text-white/60">{userPos ? "Position détectée" : "En attente du GPS…"}</div>
                <div className="mt-1">Approchez-vous d'un point pour déclencher l'audio</div>
              </motion.div>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

function PlayerSheet({ point, language, index, audioRef, onClose }) {
  const tr = point.translations?.find(t => t.language === language) || point.translations?.[0] || {};
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => { setProgress(a.currentTime); setDuration(a.duration || 0); };
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onTime);
    a.addEventListener("ended", () => setPlaying(false));
    a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.pause();
    };
  }, [point.id]);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) { a.pause(); setPlaying(false); }
    else { a.play(); setPlaying(true); }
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
      className="absolute bottom-0 left-0 right-0 rounded-t-3xl border-t border-white/30 shadow-[0_-12px_40px_rgba(0,0,0,0.4)] text-[#111]"
      style={{ background: "rgba(245,245,240,0.92)", backdropFilter: "saturate(180%) blur(24px)" }}
      data-testid="visitor-player"
    >
      {tr.audio_url && <audio ref={audioRef} src={fileUrl(tr.audio_url)} preload="auto" />}
      <div className="w-12 h-1 bg-black/15 rounded-full mx-auto mt-3" />
      <div className="px-6 pt-5 pb-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="label-eyebrow flex items-center gap-2"><Check size={11} className="text-[#2E4A3D]"/> Point {index} · Lecture</div>
            <h3 className="font-serif-display text-3xl mt-2">{tr.title || `Point ${index}`}</h3>
            {tr.description && <p className="text-[#595959] mt-2 leading-relaxed text-sm">{tr.description}</p>}
          </div>
          <button onClick={onClose} className="text-[#595959] text-sm" data-testid="visitor-player-close">Masquer</button>
        </div>

        <div className="mt-6">
          <div className="h-1.5 bg-black/10 rounded-full overflow-hidden">
            <div className="h-full bg-[#2E4A3D] transition-all" style={{ width: duration ? `${(progress/duration)*100}%` : "0%" }} />
          </div>
          <div className="flex items-center justify-between text-xs text-[#595959] mt-2">
            <span>{fmt(progress)}</span>
            <span>{fmt(duration)}</span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-center gap-4">
          {!tr.audio_url ? (
            <div className="text-sm text-[#595959]">Aucun audio pour cette langue</div>
          ) : (
            <button onClick={toggle} className="w-16 h-16 rounded-full bg-[#111] text-white flex items-center justify-center hover:bg-[#2E4A3D] transition-colors" data-testid="visitor-player-toggle">
              {playing ? <Pause size={22} fill="white"/> : <Play size={22} fill="white" className="ml-1"/>}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
