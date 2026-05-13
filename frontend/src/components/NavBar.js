import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Globe, ChevronDown } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useI18n, UI_LANGUAGES } from "../lib/i18n";
import Logo from "./Logo";

export default function NavBar({ minimal = false }) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 au-glass border-b border-[#484868]">
      <div className="max-w-7xl mx-auto px-4 md:px-8 h-14 flex items-center justify-between gap-2">
        <Link to="/" data-testid="nav-logo" className="flex-shrink-0">
          <Logo />
        </Link>
        {!minimal && (
          <nav className="hidden md:flex items-center gap-7 text-[13px] text-[#D2D2E0]">
            <a href="/#features" className="hover:text-white transition-colors" data-testid="nav-features">{t("nav_product")}</a>
            <a href="/#usecases" className="hover:text-white transition-colors" data-testid="nav-usecases">{t("nav_usecases")}</a>
            <a href="/#pricing" className="hover:text-white transition-colors" data-testid="nav-pricing">{t("nav_pricing")}</a>
            <a href="/#how" className="hover:text-white transition-colors" data-testid="nav-how">{t("nav_how")}</a>
          </nav>
        )}
        <div className="flex items-center gap-1.5 md:gap-2 flex-shrink-0">
          <LangSwitcher />
          {user ? (
            <>
              <Link to="/dashboard" className="au-button-ghost text-xs md:text-sm" data-testid="nav-dashboard">{t("nav_studio")}</Link>
              <button className="au-button-soft hidden md:inline-flex" onClick={async () => { await logout(); navigate("/"); }} data-testid="nav-logout">{t("nav_logout")}</button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-xs md:text-[13px] text-[#D2D2E0] hover:text-white transition-colors px-2 md:px-3" data-testid="nav-login">{t("nav_login")}</Link>
              <Link to="/register" className="au-button-primary text-xs md:text-sm" data-testid="nav-register"><span className="hidden sm:inline">{t("nav_register")} →</span><span className="sm:hidden">→</span></Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function LangSwitcher() {
  const { lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const current = UI_LANGUAGES.find(l => l.code === lang) || UI_LANGUAGES[0];
  return (
    <div className="relative">
      <button onClick={()=>setOpen(o => !o)} onBlur={()=>setTimeout(()=>setOpen(false), 180)} className="au-button-ghost text-xs px-2.5 py-1.5" data-testid="lang-switcher">
        <Globe size={12} /> <span className="font-mono">{current.flag}</span> <ChevronDown size={11} />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 bg-[#292946] border border-[#484868] rounded-lg p-1 shadow-2xl z-50 min-w-[140px]">
          {UI_LANGUAGES.map(l => (
            <button
              key={l.code}
              onMouseDown={(e)=>e.preventDefault()}
              onClick={()=>{ setLang(l.code); setOpen(false); }}
              className={`w-full text-left px-3 py-1.5 rounded-md text-xs flex items-center gap-2 ${lang === l.code ? "bg-[#6366F1]/15 text-white" : "text-[#D2D2E0] hover:bg-[#353555] hover:text-white"}`}
              data-testid={`lang-switcher-${l.code}`}
            >
              <span className="font-mono opacity-70">{l.flag}</span> {l.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
