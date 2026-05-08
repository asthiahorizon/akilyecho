import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import { motion, AnimatePresence } from "framer-motion";
import { Headphones, Play, Pause, MapPin, Check, Volume2, VolumeX, ArrowRight } from "lucide-react";
import { api, fileUrl } from "../lib/api";

const TILE_URL = "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
const TILE_ATTR = '&copy; OSM &copy; CARTO';

const LANGUAGES = [
  { code: "fr", label: "Français", flag: "FR" },
  { code: "en", label: "English", flag: "EN" },
  { code: "de", label: "Deutsch", flag: "DE" },
  { code: "it", label: "Italiano", flag: "IT" },
];

const visitedIcon = (n, visited) => L.divIcon({
  html: `<div class="au-marker" style="opacity:${visited ? 0.55 : 1}; ${visited ? "background:#7F1D1D;" : ""}">${n}</div>`,
  className: "au-marker-wrapper",
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const userIcon = L.divIcon({
  html: `<div class="au-marker-user"></div>`,
  className: "au-user-wrapper",
  iconSize: [16, 16],
  iconAnchor: [8, 8],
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
  const [step, setStep] = useState("welcome");
  const [language, setLanguage] = useState("fr");
  const [userPos, setUserPos] = useState(null);
  const [gpsError, setGpsError] = useState(null);
  const [activePoint, setActivePoint] = useState(null);
  const [visited, setVisited] = useState(new Set());
  const [muted, setMuted] = useState(false);
  const audioRef = useRef(null);
  const ambianceRef = useRef(null);
  const watchIdRef = useRef(null);

  useEffect(() => {
    api.get(`/public/projects/${slug}`)
      .then(r => {
        setProject(r.data);
        const langs = r.data.languages || ["fr"];
        setLanguage(langs[0]);
      })
      .catch(() => setError("Expérience introuvable"));
  }, [slug]);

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
    return () => { if (watchIdRef.current != null) navigator.geolocation.clearWatch(watchIdRef.current); };
  }, [step]);

  useEffect(() => {
    if (!userPos || !project) return;
    if (activePoint) return;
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
    if (project?.ambiance_audio && ambianceRef.current) {
      ambianceRef.current.volume = 0.3;
      ambianceRef.current.loop = true;
      ambianceRef.current.play().catch(() => {});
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

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
    if (ambianceRef.current) ambianceRef.current.muted = muted;
  }, [muted]);

  if (error) return (
    <div className="min-h-screen flex items-center justify-center bg-[#0A0A0B] text-white p-6 text-center">
      <div>
        <div className="text-3xl font-medium tracking-tight">Expérience introuvable</div>
        <p className="mt-3 text-[#A1A1AA] text-sm">Le lien semble invalide ou supprimé.</p>
      </div>
    </div>
  );
  if (!project) return <div className="min-h-screen flex items-center justify-center bg-[#0A0A0B] text-[#71717A]" data-testid="visitor-loading">…</div>;

  const center = project.points?.length ? [project.points[0].latitude, project.points[0].longitude] : [46.603354, 1.888334];

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#F4F4F5]">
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
              {project.cover_image ? (
                <>
                  <img src={fileUrl(project.cover_image)} alt="" className="w-full h-full object-cover" />
                  <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(10,10,11,0.3) 0%, rgba(10,10,11,0.95) 100%)" }} />
                </>
              ) : (
                <>
                  <div className="absolute inset-0 au-glow-red" />
                  <div className="absolute inset-0 au-grid-bg opacity-30" />
                </>
              )}
            </div>
            <div className="relative flex-1 flex flex-col justify-end p-6 pb-12 max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/15 bg-black/40 backdrop-blur text-xs text-white/80 self-start">
                <span className="au-dot" /> Auralia · Expérience immersive
              </div>
              <h1 className="text-5xl md:text-7xl mt-5 leading-[0.95] font-medium tracking-tight">{projectName}</h1>
              {projectDesc && <p className="text-white/85 mt-5 leading-relaxed text-sm md:text-base">{projectDesc}</p>}
              <div className="mt-3 text-white/60 text-xs flex items-center gap-3">
                <span className="flex items-center gap-1.5"><MapPin size={12}/> {project.points?.length || 0} points</span>
                <span>·</span>
                <span>Casque conseillé</span>
              </div>
            </div>
            <div className="relative p-5 pb-8">
              {project.languages && project.languages.length > 1 && (
                <div className="mb-4 flex flex-wrap gap-1.5 justify-center">
                  {project.languages.map(l => {
                    const meta = LANGUAGES.find(x => x.code === l);
                    return (
                      <button key={l} onClick={()=>setLanguage(l)} className={`px-3 py-1 rounded-md text-xs border transition-colors ${language === l ? "bg-white text-black border-white" : "border-white/20 text-white/80 hover:border-white/40"}`} data-testid={`visitor-lang-${l}`}>
                        <span className="font-mono mr-1.5 opacity-60">{meta?.flag || l.toUpperCase()}</span>
                        {meta?.label || l}
                      </button>
                    );
                  })}
                </div>
              )}
              <button onClick={startExperience} className="au-button-primary w-full" data-testid="visitor-start">
                <Headphones size={15}/> Commencer l'expérience <ArrowRight size={14}/>
              </button>
            </div>
          </motion.section>
        )}

        {step === "gps" && (
          <motion.section
            key="gps"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="min-h-screen flex flex-col items-center justify-center p-8 text-center relative"
            data-testid="visitor-gps"
          >
            <div className="absolute inset-0 au-glow-red pointer-events-none" />
            <div className="relative">
              <div className="w-16 h-16 rounded-full bg-[#B91C1C]/15 border border-[#B91C1C]/40 flex items-center justify-center mb-6 mx-auto text-[#B91C1C] relative">
                <MapPin size={24} />
                <span className="au-pulse-ring" />
              </div>
              <h2 className="text-3xl md:text-4xl font-medium tracking-tight">Activons votre position</h2>
              <p className="text-[#A1A1AA] mt-3 max-w-sm leading-relaxed text-sm mx-auto">L'expérience se déclenche en suivant vos pas. Votre position n'est jamais enregistrée.</p>
              <button onClick={allowGps} className="au-button-primary mt-8" data-testid="visitor-gps-allow">
                Autoriser la géolocalisation
              </button>
              <div>
                <button onClick={()=>setStep("live")} className="text-[#71717A] mt-4 text-xs hover:text-white" data-testid="visitor-gps-skip">Continuer sans GPS</button>
              </div>
            </div>
          </motion.section>
        )}

        {step === "live" && (
          <motion.section
            key="live"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="relative h-screen w-screen overflow-hidden"
            data-testid="visitor-live"
          >
            <MapContainer
              key={`visitor-map-${slug}`}
              center={userPos || center}
              zoom={16}
              className="h-full w-full"
              zoomControl={false}
              attributionControl={false}
            >
              <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
              {project.points?.map((p, i) => (
                <React.Fragment key={p.id}>
                  <Marker position={[p.latitude, p.longitude]} icon={visitedIcon(i+1, visited.has(p.id))} />
                  <Circle center={[p.latitude, p.longitude]} radius={p.trigger_radius} pathOptions={{ color: visited.has(p.id) ? "#7F1D1D" : "#B91C1C", fillColor: "#B91C1C", fillOpacity: 0.06, weight: 1 }} />
                </React.Fragment>
              ))}
              {userPos && <Marker position={userPos} icon={userIcon} />}
              {userPos && <FollowUser position={userPos} />}
            </MapContainer>

            <div className="absolute top-0 left-0 right-0 p-3 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent text-white pointer-events-none">
              <div className="pointer-events-auto au-glass border border-[#26262C] rounded-lg px-3 py-2">
                <div className="text-[10px] text-[#A1A1AA] uppercase tracking-wider">{visited.size}/{project.points?.length || 0} points</div>
                <div className="text-sm font-medium mt-0.5 truncate max-w-[200px]">{projectName}</div>
              </div>
              <button onClick={()=>setMuted(m => !m)} className="pointer-events-auto w-10 h-10 rounded-lg bg-black/60 border border-[#26262C] backdrop-blur flex items-center justify-center" data-testid="visitor-mute">
                {muted ? <VolumeX size={15}/> : <Volume2 size={15}/>}
              </button>
            </div>

            {gpsError && (
              <div className="absolute bottom-32 left-3 right-3 mx-auto max-w-md bg-[#7F1D1D] text-white p-3 rounded-lg text-xs border border-[#B91C1C]" data-testid="visitor-gps-error">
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
                  onClose={closeActive}
                />
              )}
            </AnimatePresence>

            {!activePoint && !gpsError && (
              <motion.div
                initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                className="absolute bottom-5 left-3 right-3 mx-auto max-w-md au-glass border border-[#26262C] text-white p-3 rounded-xl text-center text-xs pointer-events-none"
                data-testid="visitor-instructions"
              >
                <div className="label-eyebrow text-[10px] text-[#A1A1AA]">{userPos ? "Position détectée" : "En attente du GPS…"}</div>
                <div className="mt-0.5 text-[#E4E4E7]">Approchez-vous d'un point pour déclencher l'audio</div>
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
    return () => { a.removeEventListener("timeupdate", onTime); a.pause(); };
  }, [point.id]);

  const toggle = () => {
    const a = audioRef.current; if (!a) return;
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
      className="absolute bottom-0 left-0 right-0 rounded-t-2xl border-t border-[#26262C] shadow-[0_-12px_40px_rgba(0,0,0,0.6)] text-[#F4F4F5]"
      style={{ background: "rgba(10,10,11,0.92)", backdropFilter: "saturate(180%) blur(24px)" }}
      data-testid="visitor-player"
    >
      {tr.audio_url && <audio ref={audioRef} src={fileUrl(tr.audio_url)} preload="auto" />}
      <div className="w-10 h-1 bg-white/15 rounded-full mx-auto mt-3" />
      <div className="px-5 pt-4 pb-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="label-eyebrow flex items-center gap-2"><Check size={11} className="text-[#B91C1C]"/> Point {index} · Lecture</div>
            <h3 className="text-2xl font-medium mt-2 tracking-tight">{tr.title || `Point ${index}`}</h3>
            {tr.description && <p className="text-[#A1A1AA] mt-2 leading-relaxed text-sm">{tr.description}</p>}
          </div>
          <button onClick={onClose} className="text-[#71717A] hover:text-white text-xs" data-testid="visitor-player-close">Masquer</button>
        </div>

        <div className="mt-5">
          <div className="h-1 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-[#B91C1C] transition-all" style={{ width: duration ? `${(progress/duration)*100}%` : "0%" }} />
          </div>
          <div className="flex items-center justify-between text-xs text-[#71717A] mt-2 font-mono">
            <span>{fmt(progress)}</span>
            <span>{fmt(duration)}</span>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center">
          {!tr.audio_url ? (
            <div className="text-sm text-[#71717A]">Aucun audio pour cette langue</div>
          ) : (
            <button onClick={toggle} className="w-14 h-14 rounded-full bg-[#B91C1C] text-white flex items-center justify-center hover:bg-[#991B1B] transition-colors shadow-[0_0_0_4px_rgba(185,28,28,0.25)]" data-testid="visitor-player-toggle">
              {playing ? <Pause size={20} fill="white"/> : <Play size={20} fill="white" className="ml-0.5"/>}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
