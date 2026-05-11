import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { BarChart3, Eye, Headphones, ArrowLeft, MapPin, ExternalLink } from "lucide-react";
import NavBar from "../components/NavBar";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../lib/i18n";
import { getProjectAnalytics } from "../lib/db";

export default function Analytics() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) return;
    setLoading(true);
    getProjectAnalytics(user.id)
      .then(setData)
      .catch((e) => toast.error(e.message || t("error")))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const totals = data?.totals || { views: 0, listens: 0 };
  const projects = data?.projects || [];
  const engagementRate = totals.views > 0 ? Math.round((totals.listens / totals.views) * 100) : 0;

  return (
    <div className="min-h-screen bg-[var(--au-bg)] text-[var(--au-ink)] relative overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 -z-0">
        <div className="absolute -top-40 -right-40 w-[640px] h-[640px] rounded-full bg-[#6366F1]/[0.10] blur-[140px]" />
        <div className="absolute top-1/3 -left-40 w-[520px] h-[520px] rounded-full bg-[#8B5CF6]/[0.08] blur-[140px]" />
      </div>

      <NavBar />

      <div className="relative max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-14">
        <Link to="/dashboard" className="inline-flex items-center gap-2 text-xs text-[var(--au-ink-mute)] hover:text-white transition-colors" data-testid="analytics-back">
          <ArrowLeft size={12}/> {t("nav_studio")}
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-5"
        >
          <div className="flex items-center gap-3">
            <span className="label-eyebrow">{t("analytics_eyebrow")}</span>
          </div>
          <h1 className="text-3xl md:text-[2.4rem] font-medium tracking-tight mt-3 leading-tight">
            {t("analytics_title")}
          </h1>
          <p className="text-sm text-[var(--au-ink-soft)] mt-1.5">
            {t("analytics_sub")}
          </p>
        </motion.div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-8">
          <KpiCard
            label={t("analytics_total_views")}
            value={totals.views}
            icon={<Eye size={16}/>}
            tint="indigo"
            delay={0}
          />
          <KpiCard
            label={t("analytics_total_listens")}
            value={totals.listens}
            icon={<Headphones size={16}/>}
            tint="violet"
            delay={0.05}
          />
          <KpiCard
            label={t("analytics_engagement")}
            value={`${engagementRate}%`}
            sub={t("analytics_engagement_sub")}
            icon={<BarChart3 size={16}/>}
            tint="emerald"
            delay={0.1}
          />
        </div>

        {/* By project */}
        <div className="mt-12">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium tracking-tight">{t("analytics_by_project")}</h2>
            <span className="text-xs text-[var(--au-ink-mute)]">{projects.length} {t("dash_experiences")}</span>
          </div>

          {loading ? (
            <div className="text-[var(--au-ink-mute)] py-16 text-center text-sm" data-testid="analytics-loading">{t("loading")}</div>
          ) : projects.length === 0 ? (
            <div className="rounded-2xl bg-[var(--au-surface)]/40 backdrop-blur-xl border border-white/[0.05] py-20 text-center mt-5" data-testid="analytics-empty">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white mx-auto"><BarChart3 size={20}/></div>
              <div className="mt-5 text-xl font-medium tracking-tight">{t("analytics_no_data")}</div>
              <p className="text-[var(--au-ink-soft)] text-sm mt-2 max-w-md mx-auto">{t("analytics_no_data_sub")}</p>
              <Link to="/dashboard" className="au-button-primary mt-6 inline-flex" data-testid="analytics-empty-cta">{t("nav_studio")}</Link>
            </div>
          ) : (
            <div className="mt-5 rounded-2xl bg-[var(--au-surface)]/50 backdrop-blur-xl border border-white/[0.05] overflow-hidden" data-testid="analytics-table">
              <div className="grid px-5 py-3 text-[11px] text-[var(--au-ink-mute)] uppercase tracking-[0.14em] font-medium border-b border-white/[0.05]" style={{ gridTemplateColumns: "1fr 100px 100px 100px 60px" }}>
                <div>{t("col_exp")}</div>
                <div className="text-right">{t("analytics_views")}</div>
                <div className="text-right">{t("analytics_listens")}</div>
                <div className="text-right">{t("analytics_engagement_short")}</div>
                <div></div>
              </div>
              {projects.map((p, i) => {
                const eng = p.views > 0 ? Math.round((p.listens / p.views) * 100) : 0;
                return (
                  <ProjectRow key={p.id} project={p} engagement={eng} isLast={i === projects.length - 1} />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KpiCard({ label, value, sub, icon, tint = "indigo", delay = 0 }) {
  const tints = {
    indigo: { bg: "from-[#6366F1]/15 to-transparent", glow: "rgba(99,102,241,0.25)", color: "#A5B4FC" },
    violet: { bg: "from-[#8B5CF6]/15 to-transparent", glow: "rgba(139,92,246,0.25)", color: "#C4B5FD" },
    emerald: { bg: "from-[#10B981]/15 to-transparent", glow: "rgba(16,185,129,0.25)", color: "#6EE7B7" },
  }[tint];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="relative rounded-2xl bg-[var(--au-surface)]/70 backdrop-blur-xl border border-white/[0.06] p-5 hover:border-white/[0.12] transition-all overflow-hidden"
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${tints.bg} pointer-events-none`} />
      <div className="relative">
        <div className="flex items-center justify-between">
          <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--au-ink-mute)]">{label}</span>
          <span style={{ color: tints.color }}>{icon}</span>
        </div>
        <div className="text-3xl font-medium tracking-tight mt-3" data-testid={`kpi-${label.toLowerCase().replace(/\s/g, '-')}`}>{value}</div>
        {sub && <div className="text-[11px] text-[var(--au-ink-mute)] mt-1">{sub}</div>}
      </div>
    </motion.div>
  );
}

function ProjectRow({ project, engagement, isLast }) {
  const bar = Math.min(100, engagement);
  return (
    <div
      className={`grid items-center px-5 py-3.5 text-sm transition-colors hover:bg-white/[0.03] ${isLast ? "" : "border-b border-white/[0.04]"}`}
      style={{ gridTemplateColumns: "1fr 100px 100px 100px 60px" }}
      data-testid={`analytics-row-${project.id}`}
    >
      <div className="min-w-0">
        <div className="font-medium truncate text-[var(--au-ink)]">{project.name}</div>
        <div className="text-[11px] text-[var(--au-ink-mute)]/80 font-mono truncate mt-0.5">/e/{project.slug}</div>
      </div>
      <div className="text-right text-[var(--au-ink)] flex items-center justify-end gap-1.5 text-sm">
        <Eye size={11} className="text-[var(--au-ink-mute)]"/> {project.views}
      </div>
      <div className="text-right text-[var(--au-ink)] flex items-center justify-end gap-1.5 text-sm">
        <Headphones size={11} className="text-[var(--au-ink-mute)]"/> {project.listens}
      </div>
      <div className="text-right text-[var(--au-ink)] flex items-center justify-end gap-2 text-sm">
        <div className="w-14 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
          <div className="h-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]" style={{ width: `${bar}%` }} />
        </div>
        <span className="font-mono text-xs">{engagement}%</span>
      </div>
      <div className="flex items-center justify-end">
        <Link to={`/e/${project.slug}`} target="_blank" rel="noreferrer" className="p-1.5 hover:bg-white/[0.06] rounded-full text-[var(--au-ink-soft)] hover:text-white" data-testid={`analytics-open-${project.id}`}>
          <ExternalLink size={13}/>
        </Link>
      </div>
    </div>
  );
}
