import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { MapPin, Headphones, Languages, QrCode, Sparkles, ArrowRight, Compass, Trees, Footprints, Volume2, Zap, Activity, Check } from "lucide-react";
import NavBar from "../components/NavBar";
import Logo from "../components/Logo";
import { useI18n } from "../lib/i18n";
import { useAuth } from "../context/AuthContext";
import { createCheckoutSession } from "../lib/db";

export default function Landing() {
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [proLoading, setProLoading] = React.useState(false);

  const onClickPro = async () => {
    if (!user) { navigate("/register"); return; }
    setProLoading(true);
    try {
      const { url } = await createCheckoutSession();
      window.location.href = url;
    } catch (e) {
      toast.error(e.message || t("error"));
      setProLoading(false);
    }
  };

  const features = [
    { icon: MapPin, title: t("feat_map_t"), text: t("feat_map_d") },
    { icon: Headphones, title: t("feat_audio_t"), text: t("feat_audio_d") },
    { icon: Languages, title: t("feat_lang_t"), text: t("feat_lang_d") },
    { icon: QrCode, title: t("feat_qr_t"), text: t("feat_qr_d") },
    { icon: Volume2, title: t("feat_amb_t"), text: t("feat_amb_d") },
    { icon: Sparkles, title: t("feat_nocode_t"), text: t("feat_nocode_d") },
  ];
  const usecases = [
    { icon: Trees, title: t("uc_forest_t"), text: t("uc_forest_d") },
    { icon: Compass, title: t("uc_culture_t"), text: t("uc_culture_d") },
    { icon: Footprints, title: t("uc_story_t"), text: t("uc_story_d") },
  ];
  const steps = [
    { n: "01", t: t("how_step_1_t"), d: t("how_step_1_d") },
    { n: "02", t: t("how_step_2_t"), d: t("how_step_2_d") },
    { n: "03", t: t("how_step_3_t"), d: t("how_step_3_d") },
    { n: "04", t: t("how_step_4_t"), d: t("how_step_4_d") },
  ];

  return (
    <div className="min-h-screen text-[#FAFAFD] bg-[#1E1E36]">
      <NavBar />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 au-glow-red" />
        <div className="absolute inset-0 au-grid-bg opacity-60" />
        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse at top, rgba(99, 102, 241, 0.20), transparent 55%)" }} />

        <div className="relative max-w-7xl mx-auto px-5 md:px-8 pt-20 md:pt-28 pb-24 md:pb-36">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <h1 className="text-4xl sm:text-5xl md:text-7xl lg:text-[88px] font-medium tracking-[-0.04em] leading-[0.95] max-w-4xl">
              {t("hero_title_1")}<br />
              <span className="text-[#D2D2E0]">{t("hero_title_2")}</span>
            </h1>
            <p className="text-[#D2D2E0] text-lg md:text-xl mt-7 max-w-2xl leading-relaxed">{t("hero_sub")}</p>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Link to="/register" className="au-button-primary" data-testid="hero-cta-register">
                {t("hero_cta")} <ArrowRight size={15} />
              </Link>
              <a href="#how" className="au-button-ghost" data-testid="hero-cta-how">{t("hero_cta_how")}</a>
            </div>

            <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-px bg-[#484868] border border-[#484868] rounded-xl overflow-hidden max-w-3xl">
              {[
                { k: "20m", l: t("stat_radius") },
                { k: "75+", l: t("stat_languages") },
                { k: "<5min", l: t("stat_speed") },
                { k: "0€", l: t("stat_free") },
              ].map((s, i) => (
                <div key={i} className="bg-[#1E1E36] p-5">
                  <div className="text-2xl md:text-3xl font-medium tracking-tight">{s.k}</div>
                  <div className="text-xs text-[#A0A0B8] mt-1">{s.l}</div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Mock dashboard preview */}
        <div className="relative max-w-7xl mx-auto px-5 md:px-8 pb-24">
          <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.8 }} className="relative">
            <div className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-[#6366F1]/30 via-transparent to-transparent blur-2xl pointer-events-none" />
            <div className="relative rounded-2xl border border-[#484868] bg-[#292946] overflow-hidden shadow-2xl">
              <div className="flex items-center justify-between px-5 py-3 border-b border-[#484868]">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3F3F46]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3F3F46]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3F3F46]" />
                  <span className="text-xs text-[#A0A0B8] ml-3 font-mono">akilyecho.app/editor/forest-trail</span>
                </div>
                <span className="au-chip au-chip-red"><span className="au-dot au-dot-live" /> live</span>
              </div>
              <div className="grid grid-cols-12 h-[440px]">
                <div className="col-span-3 border-r border-[#484868] p-4 space-y-3">
                  <div className="label-eyebrow">{t("editor_points")} · 7</div>
                  {[
                    { n: 1, t: "L'orée du bois" },
                    { n: 2, t: "Pierre du druide" },
                    { n: 3, t: "Ruisseau d'Argent" },
                    { n: 4, t: "Vieille chapelle" },
                  ].map((p, i) => (
                    <div key={p.n} className={`p-2.5 rounded-lg flex items-center gap-2.5 text-sm ${i === 1 ? "bg-[#6366F1]/15 border border-[#6366F1]/40" : "border border-transparent hover:bg-[#353555]"}`}>
                      <span className="w-5 h-5 rounded-full bg-[#6366F1] text-white text-[10px] flex items-center justify-center">{p.n}</span>
                      <span className="text-[#E4E4E7] truncate">{p.t}</span>
                    </div>
                  ))}
                </div>
                <div className="col-span-6 relative bg-[#252540]" style={{ backgroundImage: "radial-gradient(circle at 30% 40%, rgba(99, 102, 241, 0.18), transparent 28%), radial-gradient(circle at 60% 65%, rgba(99, 102, 241, 0.12), transparent 22%)" }}>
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
                  <div className="absolute bottom-4 left-4 px-3 py-1.5 rounded-md bg-[#1E1E36]/80 border border-[#484868] text-[11px] text-[#D2D2E0] font-mono">48.857° N, 2.295° E</div>
                </div>
                <div className="col-span-3 border-l border-[#484868] p-4 space-y-4">
                  <div className="label-eyebrow">{t("editor_point")}</div>
                  <div className="text-base font-medium">Pierre du druide</div>
                  <div>
                    <div className="text-[11px] text-[#A0A0B8] mb-1">{t("editor_radius")}</div>
                    <div className="h-1 bg-[#484868] rounded-full"><div className="h-full bg-[#6366F1] rounded-full" style={{ width: "55%" }} /></div>
                    <div className="text-xs text-[#D2D2E0] mt-1">35 m</div>
                  </div>
                  <div className="rounded-lg border border-[#484868] p-3">
                    <div className="text-[11px] text-[#A0A0B8]">Audio · FR</div>
                    <div className="flex items-center gap-2 mt-2">
                      <div className="w-7 h-7 rounded-full bg-[#6366F1] text-white flex items-center justify-center"><Activity size={12} /></div>
                      <div className="flex-1 h-0.5 bg-[#484868] rounded"><div className="h-full bg-[#FAFAFD] rounded w-1/3" /></div>
                      <span className="text-[10px] font-mono text-[#A0A0B8]">1:42</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="py-24 md:py-28 border-t border-[#484868]">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="grid md:grid-cols-2 gap-12 md:gap-20 items-start">
            <div>
              <span className="label-eyebrow">{t("how_eyebrow")}</span>
              <h2 className="mt-3 text-4xl md:text-5xl font-medium tracking-tight">{t("how_title_1")}<br/>{t("how_title_2")}</h2>
              <p className="text-[#D2D2E0] mt-5 leading-relaxed">{t("how_intro")}</p>
            </div>
            <ol className="space-y-3">
              {steps.map((s) => (
                <li key={s.n} className="au-card p-6 flex gap-5" data-testid={`how-step-${s.n}`}>
                  <div className="font-mono text-sm text-[#6366F1] mt-1">{s.n}</div>
                  <div>
                    <div className="font-medium">{s.t}</div>
                    <div className="text-[#D2D2E0] text-sm mt-1 leading-relaxed">{s.d}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="py-24 md:py-28 border-t border-[#484868]">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="max-w-2xl">
            <span className="label-eyebrow">{t("feat_eyebrow")}</span>
            <h2 className="mt-3 text-4xl md:text-5xl font-medium tracking-tight">{t("feat_title_1")} <span className="text-[#6366F1]">{t("feat_title_2")}</span>.</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-px bg-[#484868] border border-[#484868] rounded-xl mt-12 overflow-hidden">
            {features.map((f, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.04 }}
                className="bg-[#1E1E36] p-7 hover:bg-[#292946] transition-colors"
                data-testid={`feature-card-${i}`}
              >
                <div className="w-9 h-9 rounded-lg bg-[#6366F1]/15 border border-[#6366F1]/30 flex items-center justify-center text-[#6366F1]">
                  <f.icon size={16} strokeWidth={1.7} />
                </div>
                <div className="mt-5 font-medium">{f.title}</div>
                <div className="text-[#D2D2E0] mt-1.5 leading-relaxed text-sm">{f.text}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* USE CASES */}
      <section id="usecases" className="py-24 md:py-28 border-t border-[#484868]">
        <div className="max-w-7xl mx-auto px-5 md:px-8">
          <div className="max-w-2xl">
            <span className="label-eyebrow">{t("uc_eyebrow")}</span>
            <h2 className="mt-3 text-4xl md:text-5xl font-medium tracking-tight">{t("uc_title_1")}<br/>{t("uc_title_2")}</h2>
            <p className="text-[#D2D2E0] mt-5 leading-relaxed">{t("uc_sub")}</p>
          </div>
          <div className="grid md:grid-cols-3 gap-4 mt-12">
            {usecases.map((u, i) => (
              <div key={i} className="au-card p-7" data-testid={`usecase-${i}`}>
                <u.icon size={22} strokeWidth={1.5} className="text-[#6366F1]" />
                <div className="mt-5 text-xl font-medium">{u.title}</div>
                <div className="text-[#D2D2E0] mt-2 leading-relaxed text-sm">{u.text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING (2 plans) */}
      <section id="pricing" className="py-24 md:py-28 border-t border-[#484868] relative overflow-hidden">
        <div className="absolute inset-0 au-glow-red opacity-50 pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-5 md:px-8">
          <div className="max-w-2xl">
            <span className="label-eyebrow">{t("pricing_eyebrow")}</span>
            <h2 className="mt-3 text-4xl md:text-5xl font-medium tracking-tight">{t("pricing_title_1")}<br/><span className="text-[#D2D2E0]">{t("pricing_title_2")}</span></h2>
          </div>
          <div className="grid md:grid-cols-2 gap-4 mt-12 max-w-4xl">
            <div className="au-card p-8" data-testid="pricing-free">
              <div className="label-eyebrow">{t("plan_free_sub")}</div>
              <div className="mt-3 text-2xl font-medium tracking-tight">{t("plan_free")}</div>
              <div className="mt-4 text-4xl font-medium tracking-tight">0 CHF<span className="text-base text-[#A0A0B8] font-normal">{t("plan_per_month")}</span></div>
              <div className="text-xs text-[#A0A0B8] mt-1">{t("plan_forever")}</div>
              <ul className="mt-7 space-y-2.5 text-sm text-[#E8E8F2]">
                {[t("plan_free_f1"), t("plan_free_f2"), t("plan_free_f3"), t("plan_free_f4"), t("plan_free_f5"), t("plan_free_f6")].map((line, i) => (
                  <li key={i} className="flex items-start gap-2"><Check size={13} className="text-[#A0A0B8] mt-0.5" /> {line}</li>
                ))}
              </ul>
              <Link to="/register" className="au-button-ghost mt-8 w-full" data-testid="pricing-free-cta">{t("plan_cta_free")}</Link>
            </div>
            <div className="rounded-xl p-8 border border-[#6366F1]/50 bg-gradient-to-b from-[#6366F1]/10 to-transparent relative" data-testid="pricing-premium">
              <div className="absolute top-3 right-3 au-chip au-chip-red">Pro</div>
              <div className="label-eyebrow text-[#C7D2FE]">{t("plan_pro_sub")}</div>
              <div className="mt-3 text-2xl font-medium tracking-tight">{t("plan_pro")}</div>
              <div className="mt-4 text-4xl font-medium tracking-tight">{t("plan_pro_price")}<span className="text-base text-[#A0A0B8] font-normal">{t("plan_per_month")}</span></div>
              <ul className="mt-7 space-y-2.5 text-sm text-[#E8E8F2]">
                {[t("plan_pro_f1"), t("plan_pro_f2"), t("plan_pro_f3"), t("plan_pro_f4"), t("plan_pro_f5"), t("plan_pro_f6")].map((line, i) => (
                  <li key={i} className="flex items-start gap-2"><Zap size={13} className="text-[#6366F1] mt-0.5" /> {line}</li>
                ))}
              </ul>
              <button onClick={onClickPro} disabled={proLoading} className="au-button-primary mt-8 w-full disabled:opacity-60" data-testid="pricing-premium-cta">{proLoading ? t("loading") : t("plan_cta_pro")}</button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 md:py-32 border-t border-[#484868]">
        <div className="max-w-4xl mx-auto px-5 md:px-8 text-center">
          <span className="label-eyebrow">{t("final_eyebrow")}</span>
          <h2 className="mt-4 text-5xl md:text-6xl font-medium tracking-tight leading-[1.05]">{t("final_title_1")}<br/><span className="text-[#6366F1]">{t("final_title_2")}</span></h2>
          <div className="mt-10 flex justify-center gap-3">
            <Link to="/register" className="au-button-primary" data-testid="footer-cta-register">{t("final_cta")} <ArrowRight size={15} /></Link>
            <a href="#how" className="au-button-ghost">{t("final_cta_2")}</a>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#484868] py-8">
        <div className="max-w-7xl mx-auto px-5 md:px-8 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-[#A0A0B8]">
          <div className="flex items-center gap-2">
            <Logo size={16} />
            <span className="ml-2">{t("footer_tagline")}</span>
          </div>
          <div className="flex gap-5">
            <a href="/login" className="hover:text-white">{t("footer_login")}</a>
            <a href="/register" className="hover:text-white">{t("footer_register")}</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
