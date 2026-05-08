import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { MapPin, Headphones, Languages, QrCode, Sparkles, ArrowRight, Compass, Trees, Footprints, Volume2, Zap, Activity } from "lucide-react";
import NavBar from "../components/NavBar";
import Logo from "../components/Logo";

const features = [
  { icon: MapPin, title: "Carte interactive", text: "Posez vos points GPS d'un clic. Définissez le rayon de déclenchement à la seconde." },
  { icon: Headphones, title: "Audio géolocalisé", text: "Chaque audio se déclenche automatiquement quand le visiteur entre dans la zone." },
  { icon: Languages, title: "Multilingue natif", text: "Français, Anglais, Allemand, Italien — un parcours, plusieurs voix." },
  { icon: QrCode, title: "QR code unique", text: "Partagez votre expérience d'un scan. Aucune installation, aucun store." },
  { icon: Volume2, title: "Ambiance continue", text: "Une trame sonore globale qui sublime tout le parcours en arrière-plan." },
  { icon: Sparkles, title: "Sans code", text: "Studio glisser-déposer. Vous racontez, Auralia s'occupe du reste." },
];

const usecases = [
  { icon: Trees, title: "Balades en forêt", text: "Sentiers méditatifs, retraites en pleine nature, audioguides botaniques." },
  { icon: Compass, title: "Tourisme & culture", text: "Parcours historiques, visites de villages, expositions outdoor, musées." },
  { icon: Footprints, title: "Aventures narratives", text: "Storytelling immersif, escape games géolocalisés, expériences de marque." },
];

export default function Landing() {
  return (
    <div className="min-h-screen text-[#F4F4F5] bg-[#0A0A0B]">
      <NavBar />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 au-glow-red" />
        <div className="absolute inset-0 au-grid-bg opacity-60" />
        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse at top, rgba(185, 28, 28, 0.20), transparent 55%)" }} />

        <div className="relative max-w-7xl mx-auto px-5 md:px-8 pt-20 md:pt-28 pb-24 md:pb-36">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#26262C] bg-[#131316] text-xs text-[#A1A1AA]">
              <span className="au-dot" />
              Auralia v1 · Disponible en bêta
            </div>
            <h1 className="mt-7 text-5xl md:text-7xl lg:text-[88px] font-medium tracking-[-0.04em] leading-[0.95] max-w-4xl">
              Le studio des expériences<br />
              <span className="text-[#A1A1AA]">audio géolocalisées.</span>
            </h1>
            <p className="text-[#A1A1AA] text-lg md:text-xl mt-7 max-w-2xl leading-relaxed">
              Posez des points sur une carte, ajoutez vos audios, partagez un QR. Vos visiteurs marchent — l'histoire se déclenche d'elle-même.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Link to="/register" className="au-button-primary" data-testid="hero-cta-register">
                Créer une expérience <ArrowRight size={15} />
              </Link>
              <a href="#how" className="au-button-ghost" data-testid="hero-cta-how">Voir comment ça marche</a>
            </div>

            {/* Stats strip */}
            <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-px bg-[#26262C] border border-[#26262C] rounded-xl overflow-hidden max-w-3xl">
              {[
                { k: "20m", l: "rayon GPS minimum" },
                { k: "4", l: "langues supportées" },
                { k: "<5min", l: "pour un parcours" },
                { k: "0€", l: "pour démarrer" },
              ].map((s) => (
                <div key={s.l} className="bg-[#0A0A0B] p-5">
                  <div className="text-2xl md:text-3xl font-medium tracking-tight">{s.k}</div>
                  <div className="text-xs text-[#71717A] mt-1">{s.l}</div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Mock dashboard preview */}
        <div className="relative max-w-7xl mx-auto px-5 md:px-8 pb-24">
          <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.8 }} className="relative">
            <div className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-[#B91C1C]/30 via-transparent to-transparent blur-2xl pointer-events-none" />
            <div className="relative rounded-2xl border border-[#26262C] bg-[#131316] overflow-hidden shadow-2xl">
              <div className="flex items-center justify-between px-5 py-3 border-b border-[#26262C]">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3F3F46]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3F3F46]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3F3F46]" />
                  <span className="text-xs text-[#71717A] ml-3 font-mono">auralia.app/editor/forest-trail</span>
                </div>
                <span className="au-chip au-chip-red"><span className="au-dot au-dot-live" /> live</span>
              </div>
              <div className="grid grid-cols-12 h-[440px]">
                <div className="col-span-3 border-r border-[#26262C] p-4 space-y-3">
                  <div className="label-eyebrow">Points · 7</div>
                  {[
                    { n: 1, t: "L'orée du bois" },
                    { n: 2, t: "Pierre du druide" },
                    { n: 3, t: "Ruisseau d'Argent" },
                    { n: 4, t: "Vieille chapelle" },
                  ].map((p, i) => (
                    <div key={p.n} className={`p-2.5 rounded-lg flex items-center gap-2.5 text-sm ${i === 1 ? "bg-[#B91C1C]/15 border border-[#B91C1C]/40" : "border border-transparent hover:bg-[#1A1A1E]"}`}>
                      <span className="w-5 h-5 rounded-full bg-[#B91C1C] text-white text-[10px] flex items-center justify-center">{p.n}</span>
                      <span className="text-[#E4E4E7] truncate">{p.t}</span>
                    </div>
                  ))}
                </div>
                <div className="col-span-6 relative bg-[#0E0E11]" style={{ backgroundImage: "radial-gradient(circle at 30% 40%, rgba(185, 28, 28, 0.18), transparent 28%), radial-gradient(circle at 60% 65%, rgba(185, 28, 28, 0.12), transparent 22%)" }}>
                  <div className="absolute inset-0 au-grid-bg opacity-40" />
                  {[
                    { x: "28%", y: "38%", n: 1 },
                    { x: "44%", y: "52%", n: 2 },
                    { x: "62%", y: "44%", n: 3 },
                    { x: "70%", y: "70%", n: 4 },
                  ].map((p) => (
                    <div key={p.n} className="absolute" style={{ left: p.x, top: p.y, transform: "translate(-50%,-50%)" }}>
                      <div className="au-marker">{p.n}</div>
                    </div>
                  ))}
                  <div className="absolute bottom-4 left-4 px-3 py-1.5 rounded-md bg-[#0A0A0B]/80 border border-[#26262C] text-[11px] text-[#A1A1AA] font-mono">48.857° N, 2.295° E</div>
                </div>
                <div className="col-span-3 border-l border-[#26262C] p-4 space-y-4">
                  <div className="label-eyebrow">Point sélectionné</div>
                  <div className="text-base font-medium">Pierre du druide</div>
                  <div>
                    <div className="text-[11px] text-[#71717A] mb-1">Rayon</div>
                    <div className="h-1 bg-[#26262C] rounded-full"><div className="h-full bg-[#B91C1C] rounded-full" style={{ width: "55%" }} /></div>
                    <div className="text-xs text-[#A1A1AA] mt-1">35 m</div>
                  </div>
                  <div className="rounded-lg border border-[#26262C] p-3">
                    <div className="text-[11px] text-[#71717A]">Audio · FR</div>
                    <div className="flex items-center gap-2 mt-2">
                      <div className="w-7 h-7 rounded-full bg-[#B91C1C] text-white flex items-center justify-center"><Activity size={12} /></div>
                      <div className="flex-1 h-0.5 bg-[#26262C] rounded"><div className="h-full bg-[#F4F4F5] rounded w-1/3" /></div>
                      <span className="text-[10px] font-mono text-[#71717A]">1:42</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="py-24 md:py-28 border-t border-[#26262C]">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="grid md:grid-cols-2 gap-12 md:gap-20 items-start">
            <div>
              <span className="label-eyebrow">Workflow</span>
              <h2 className="mt-3 text-4xl md:text-5xl font-medium tracking-tight">Quatre étapes,<br/>une émotion durable.</h2>
              <p className="text-[#A1A1AA] mt-5 leading-relaxed">Auralia élimine la complexité des audioguides classiques. Pas de SDK, pas de store, pas d'installation. Juste un lien.</p>
            </div>
            <ol className="space-y-3">
              {[
                { n: "01", t: "Vous dessinez le parcours", d: "Sur une carte, vous posez les points où vos histoires doivent vivre." },
                { n: "02", t: "Vous donnez votre voix", d: "Téléchargez vos audios — narration, musique, ambiances. Plusieurs langues." },
                { n: "03", t: "Vous partagez un QR", d: "Un seul scan ouvre l'expérience dans le navigateur. Aucune installation." },
                { n: "04", t: "Le visiteur marche", d: "Les audios se déclenchent au bon endroit, au bon moment." },
              ].map((s) => (
                <li key={s.n} className="au-card p-6 flex gap-5" data-testid={`how-step-${s.n}`}>
                  <div className="font-mono text-sm text-[#B91C1C] mt-1">{s.n}</div>
                  <div>
                    <div className="font-medium">{s.t}</div>
                    <div className="text-[#A1A1AA] text-sm mt-1 leading-relaxed">{s.d}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="py-24 md:py-28 border-t border-[#26262C]">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="max-w-2xl">
            <span className="label-eyebrow">Le studio</span>
            <h2 className="mt-3 text-4xl md:text-5xl font-medium tracking-tight">Tout pour <span className="text-[#B91C1C]">raconter un lieu</span>.</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-px bg-[#26262C] border border-[#26262C] rounded-xl mt-12 overflow-hidden">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.04 }}
                className="bg-[#0A0A0B] p-7 hover:bg-[#131316] transition-colors"
                data-testid={`feature-card-${i}`}
              >
                <div className="w-9 h-9 rounded-lg bg-[#B91C1C]/15 border border-[#B91C1C]/30 flex items-center justify-center text-[#B91C1C]">
                  <f.icon size={16} strokeWidth={1.7} />
                </div>
                <div className="mt-5 font-medium">{f.title}</div>
                <div className="text-[#A1A1AA] mt-1.5 leading-relaxed text-sm">{f.text}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* USE CASES */}
      <section id="usecases" className="py-24 md:py-28 border-t border-[#26262C]">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="max-w-2xl">
            <span className="label-eyebrow">Pour qui</span>
            <h2 className="mt-3 text-4xl md:text-5xl font-medium tracking-tight">Une plateforme,<br/>mille histoires.</h2>
            <p className="text-[#A1A1AA] mt-5 leading-relaxed">Offices de tourisme, créateurs d'expériences, guides indépendants, musées, professeurs, conteurs.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-4 mt-12">
            {usecases.map((u, i) => (
              <div key={u.title} className="au-card p-7" data-testid={`usecase-${i}`}>
                <u.icon size={22} strokeWidth={1.5} className="text-[#B91C1C]" />
                <div className="mt-5 text-xl font-medium">{u.title}</div>
                <div className="text-[#A1A1AA] mt-2 leading-relaxed text-sm">{u.text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="py-24 md:py-28 border-t border-[#26262C] relative overflow-hidden">
        <div className="absolute inset-0 au-glow-red opacity-50 pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-5 md:px-8">
          <div className="max-w-2xl">
            <span className="label-eyebrow">Tarifs</span>
            <h2 className="mt-3 text-4xl md:text-5xl font-medium tracking-tight">Commencez gratuitement.<br/><span className="text-[#A1A1AA]">Évoluez à votre rythme.</span></h2>
          </div>
          <div className="grid md:grid-cols-2 gap-4 mt-12 max-w-4xl">
            <div className="au-card p-8" data-testid="pricing-free">
              <div className="label-eyebrow">Découverte</div>
              <div className="mt-3 text-4xl font-medium tracking-tight">Gratuit</div>
              <div className="text-sm text-[#71717A] mt-1">Pour toujours</div>
              <ul className="mt-7 space-y-2.5 text-sm text-[#D4D4D8]">
                {["1 expérience publiée", "Jusqu'à 5 points GPS", "1 langue", "QR code & lien public"].map(t => (
                  <li key={t} className="flex items-start gap-2"><Zap size={13} className="text-[#B91C1C] mt-0.5" /> {t}</li>
                ))}
              </ul>
              <Link to="/register" className="au-button-ghost mt-8 w-full" data-testid="pricing-free-cta">Créer mon compte</Link>
            </div>
            <div className="rounded-xl p-8 border border-[#B91C1C]/50 bg-gradient-to-b from-[#B91C1C]/10 to-transparent relative" data-testid="pricing-premium">
              <div className="absolute top-3 right-3 au-chip au-chip-red">Bientôt</div>
              <div className="label-eyebrow text-[#FCA5A5]">Auralia Pro</div>
              <div className="mt-3 text-4xl font-medium tracking-tight">19€<span className="text-base text-[#71717A] font-normal">/mois</span></div>
              <div className="text-sm text-[#71717A] mt-1">Pour les créateurs sérieux</div>
              <ul className="mt-7 space-y-2.5 text-sm text-[#D4D4D8]">
                {["Expériences illimitées", "Points illimités", "Multilingue complet", "Branding personnalisé", "Analytics visiteurs"].map(t => (
                  <li key={t} className="flex items-start gap-2"><Zap size={13} className="text-[#B91C1C] mt-0.5" /> {t}</li>
                ))}
              </ul>
              <button className="au-button-primary mt-8 w-full" data-testid="pricing-premium-cta">M'avertir au lancement</button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 md:py-32 border-t border-[#26262C]">
        <div className="max-w-4xl mx-auto px-5 md:px-8 text-center">
          <span className="label-eyebrow">Prêt&nbsp;?</span>
          <h2 className="mt-4 text-5xl md:text-6xl font-medium tracking-tight leading-[1.05]">Donnez une voix<br/><span className="text-[#B91C1C]">aux lieux que vous aimez.</span></h2>
          <div className="mt-10 flex justify-center gap-3">
            <Link to="/register" className="au-button-primary" data-testid="footer-cta-register">Commencer gratuitement <ArrowRight size={15} /></Link>
            <a href="#how" className="au-button-ghost">Voir le studio</a>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#26262C] py-8">
        <div className="max-w-7xl mx-auto px-5 md:px-8 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-[#71717A]">
          <div className="flex items-center gap-2">
            <Logo size={16} />
            <span className="ml-2">· Le monde, raconté.</span>
          </div>
          <div className="flex gap-5">
            <a href="/login" className="hover:text-white">Connexion</a>
            <a href="/register" className="hover:text-white">Inscription</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
