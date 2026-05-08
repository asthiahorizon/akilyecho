import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { MapPin, Headphones, Languages, QrCode, Sparkles, ArrowRight, Compass, Trees, Footprints, Volume2 } from "lucide-react";
import NavBar from "../components/NavBar";

const HERO_IMG = "https://images.unsplash.com/photo-1763202367778-23a718c8576a?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA2ODl8MHwxfHNlYXJjaHwzfHxtaXN0eSUyMGZvcmVzdCUyMHBhdGglMjBuYXR1cmUlMjBsYW5kc2NhcGV8ZW58MHx8fHwxNzc4MjE1MzQ0fDA&ixlib=rb-4.1.0&q=85";
const HOW_IMG = "https://images.unsplash.com/photo-1637279885437-41ab93aa1bf2?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA2MTJ8MHwxfHNlYXJjaHwyfHxwZXJzb24lMjBsaXN0ZW5pbmclMjB0byUyMGhlYWRwaG9uZXMlMjBpbiUyMG5hdHVyZSUyMG91dGRvb3J8ZW58MHx8fHwxNzc4MjE1MzQ0fDA&ixlib=rb-4.1.0&q=85";

const features = [
  { icon: MapPin, title: "Carte interactive", text: "Placez vos points GPS d'un simple clic. Définissez le rayon de déclenchement à la seconde près." },
  { icon: Headphones, title: "Audio géolocalisé", text: "Chaque audio se déclenche automatiquement lorsque le visiteur entre dans la zone." },
  { icon: Languages, title: "Multilingue natif", text: "Français, Anglais, Allemand, Italien — un parcours, plusieurs voix." },
  { icon: QrCode, title: "QR Code unique", text: "Partagez votre expérience d'un scan. Aucune installation requise." },
  { icon: Volume2, title: "Ambiance continue", text: "Une trame sonore globale qui sublime tout le parcours en arrière-plan." },
  { icon: Sparkles, title: "Sans code", text: "Studio glisser-déposer. Vous racontez, Auralia s'occupe du reste." },
];

const usecases = [
  { icon: Trees, title: "Balades en forêt", text: "Sentiers méditatifs, retraites en pleine nature." },
  { icon: Compass, title: "Tourisme & culture", text: "Parcours historiques, visites de villages, expositions outdoor." },
  { icon: Footprints, title: "Aventures narratives", text: "Storytelling immersif, escape games géolocalisés." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#111]">
      <NavBar />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img src={HERO_IMG} alt="Forêt brumeuse" className="w-full h-full object-cover" />
          <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(17,17,17,0.55) 0%, rgba(17,17,17,0.35) 40%, rgba(245,245,240,0.95) 100%)" }} />
        </div>

        <div className="relative max-w-7xl mx-auto px-6 md:px-12 lg:px-16 pt-24 md:pt-36 pb-32 md:pb-48">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            className="max-w-3xl"
          >
            <span className="label-eyebrow text-white/80" data-testid="hero-eyebrow">Audio · Géolocalisation · Émotion</span>
            <h1 className="font-serif-display text-white text-5xl md:text-7xl lg:text-8xl mt-6 leading-[0.95]">
              Le monde réel,<br />
              <em className="font-light italic">raconté.</em>
            </h1>
            <p className="text-white/85 text-lg md:text-xl mt-8 max-w-xl leading-relaxed">
              Auralia transforme un sentier, un village, un musée en expérience audio immersive.
              Vos visiteurs marchent — l'histoire se déclenche d'elle-même.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link to="/register" className="au-button-primary" data-testid="hero-cta-register">
                Créer mon expérience <ArrowRight size={16} />
              </Link>
              <a href="#how" className="text-white/90 hover:text-white text-sm underline-offset-8 underline decoration-white/40" data-testid="hero-cta-how">
                Voir comment ça marche
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="py-24 md:py-36">
        <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-16 grid md:grid-cols-2 gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="relative"
          >
            <img src={HOW_IMG} alt="Marcheur avec casque" className="w-full h-[460px] md:h-[560px] object-cover rounded-3xl" />
            <div className="absolute -bottom-6 -right-6 hidden md:block">
              <div className="au-card p-5 w-64">
                <div className="label-eyebrow">En direct</div>
                <div className="font-serif-display text-2xl mt-2">Vallée des Échos</div>
                <div className="text-sm text-[#595959] mt-1">Point 3 / 7 — Lecture</div>
                <div className="mt-3 h-1 bg-[#E2E2D9] rounded-full overflow-hidden">
                  <div className="h-full bg-[#2E4A3D] w-2/3" />
                </div>
              </div>
            </div>
          </motion.div>

          <div>
            <span className="label-eyebrow">Comment ça marche</span>
            <h2 className="font-serif-display text-4xl md:text-5xl mt-4">Quatre étapes,<br/>une émotion durable.</h2>
            <ol className="mt-10 space-y-8">
              {[
                { n: "01", t: "Vous dessinez le parcours", d: "Sur une carte, vous posez les points où vos histoires doivent vivre." },
                { n: "02", t: "Vous donnez votre voix", d: "Téléchargez vos audios — narration, musique, ambiances. Plusieurs langues si vous le souhaitez." },
                { n: "03", t: "Vous partagez un QR", d: "Un seul scan ouvre l'expérience dans le navigateur, sans installation." },
                { n: "04", t: "Le visiteur marche", d: "Les audios se déclenchent au bon endroit, au bon moment. Pure magie." },
              ].map((s) => (
                <li key={s.n} className="flex gap-6" data-testid={`how-step-${s.n}`}>
                  <div className="font-serif-display text-3xl text-[#2E4A3D]">{s.n}</div>
                  <div>
                    <div className="font-medium text-lg">{s.t}</div>
                    <div className="text-[#595959] mt-1 leading-relaxed">{s.d}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="py-24 md:py-32 bg-white border-y border-[#E2E2D9]">
        <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-16">
          <div className="max-w-2xl">
            <span className="label-eyebrow">Le studio Auralia</span>
            <h2 className="font-serif-display text-4xl md:text-5xl mt-4">Tout ce qu'il faut pour <em>raconter un lieu</em>.</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mt-16">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.05 }}
                className="au-card p-8"
                data-testid={`feature-card-${i}`}
              >
                <f.icon size={22} strokeWidth={1.5} className="text-[#2E4A3D]" />
                <div className="font-serif-display text-2xl mt-6">{f.title}</div>
                <div className="text-[#595959] mt-2 leading-relaxed text-[0.95rem]">{f.text}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* USE CASES */}
      <section id="usecases" className="py-24 md:py-32">
        <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-16">
          <div className="max-w-2xl">
            <span className="label-eyebrow">Pour qui</span>
            <h2 className="font-serif-display text-4xl md:text-5xl mt-4">Une plateforme, mille histoires.</h2>
            <p className="text-[#595959] mt-4 leading-relaxed">Offices de tourisme, créateurs d'expériences, guides indépendants, musées, professeurs, conteurs.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6 mt-16">
            {usecases.map((u, i) => (
              <div key={u.title} className="au-card p-10" data-testid={`usecase-${i}`}>
                <u.icon size={28} strokeWidth={1.4} className="text-[#2E4A3D]" />
                <div className="font-serif-display text-3xl mt-6">{u.title}</div>
                <div className="text-[#595959] mt-3 leading-relaxed">{u.text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="py-24 md:py-32 bg-[#111] text-[#F5F5F0]">
        <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-16">
          <div className="max-w-2xl">
            <span className="label-eyebrow text-white/60">Tarifs</span>
            <h2 className="font-serif-display text-4xl md:text-5xl mt-4">Commencez gratuitement.<br/><em className="italic font-light">Évoluez à votre rythme.</em></h2>
          </div>
          <div className="grid md:grid-cols-2 gap-6 mt-16">
            <div className="rounded-3xl p-10 border border-white/10" data-testid="pricing-free">
              <div className="label-eyebrow text-white/50">Découverte</div>
              <div className="font-serif-display text-5xl mt-3">Gratuit</div>
              <ul className="mt-8 space-y-3 text-white/80">
                <li>· 1 expérience publiée</li>
                <li>· Jusqu'à 5 points GPS</li>
                <li>· 1 langue</li>
                <li>· QR code & lien public</li>
              </ul>
              <Link to="/register" className="au-button-ghost mt-10 border-white/30 text-white hover:bg-white/10" data-testid="pricing-free-cta">
                Créer mon compte
              </Link>
            </div>
            <div className="rounded-3xl p-10 border border-[#D4AF37]/40 bg-gradient-to-b from-white/5 to-transparent" data-testid="pricing-premium">
              <div className="label-eyebrow text-[#D4AF37]">Premium · bientôt</div>
              <div className="font-serif-display text-5xl mt-3">Auralia Pro</div>
              <ul className="mt-8 space-y-3 text-white/80">
                <li>· Expériences illimitées</li>
                <li>· Points illimités</li>
                <li>· Multilingue complet</li>
                <li>· Branding personnalisé</li>
                <li>· Analytics visiteurs</li>
              </ul>
              <button className="au-button-primary mt-10 bg-[#D4AF37] text-[#111] hover:bg-[#c19a2c]" data-testid="pricing-premium-cta">
                M'avertir au lancement
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 md:py-32">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <span className="label-eyebrow">Prêt&nbsp;?</span>
          <h2 className="font-serif-display text-5xl md:text-7xl mt-6 leading-[1]">Donnez une voix<br/><em className="italic">aux lieux que vous aimez.</em></h2>
          <div className="mt-10 flex justify-center gap-4">
            <Link to="/register" className="au-button-primary" data-testid="footer-cta-register">Commencer gratuitement <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E2E2D9] py-10">
        <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-16 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-[#595959]">
          <div className="flex items-center gap-2">
            <span className="font-serif-display text-lg text-[#111]">Auralia</span>
            <span>· Le monde, raconté.</span>
          </div>
          <div className="flex gap-6">
            <a href="/login" className="hover:text-[#111]">Connexion</a>
            <a href="/register" className="hover:text-[#111]">Inscription</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
