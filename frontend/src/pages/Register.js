import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import Logo from "../components/Logo";
import { LangSwitcher } from "../components/NavBar";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../lib/i18n";

export default function Register() {
  const { register } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) { toast.error(t("auth_pass_min")); return; }
    setLoading(true);
    const res = await register(email, password, name);
    setLoading(false);
    if (res.ok) { toast.success(t("auth_welcome")); navigate("/dashboard"); }
    else toast.error(res.error);
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#0A0A0B]">
      <div className="absolute inset-0 au-glow-red pointer-events-none" />
      <div className="absolute inset-0 au-grid-bg opacity-40 pointer-events-none" />
      <div className="absolute top-4 right-4 z-10"><LangSwitcher /></div>
      <div className="relative min-h-screen flex items-center justify-center px-5 py-12">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-md">
          <Link to="/"><Logo size={20} /></Link>
          <div className="mt-12">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full border border-[#26262C] bg-[#131316] text-[11px] text-[#A1A1AA]">
              <span className="au-dot" /> {t("auth_free_no_cc")}
            </div>
            <h1 className="mt-5 text-3xl md:text-4xl font-medium tracking-tight">{t("auth_create_studio")}</h1>
            <p className="text-[#A1A1AA] mt-2 text-sm">{t("auth_register_sub")}</p>
          </div>

          <form onSubmit={onSubmit} className="mt-8 space-y-4 au-card-elevated p-7">
            <div>
              <label className="label-eyebrow">{t("auth_name")}</label>
              <input value={name} onChange={(e)=>setName(e.target.value)} className="au-input mt-2" data-testid="register-name" />
            </div>
            <div>
              <label className="label-eyebrow">{t("auth_email")}</label>
              <input type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} className="au-input mt-2" placeholder="vous@exemple.com" data-testid="register-email" />
            </div>
            <div>
              <label className="label-eyebrow">{t("auth_password")}</label>
              <input type="password" required minLength={6} value={password} onChange={(e)=>setPassword(e.target.value)} className="au-input mt-2" placeholder={t("auth_pass_min")} data-testid="register-password" />
            </div>
            <button type="submit" disabled={loading} className="au-button-primary w-full" data-testid="register-submit">
              {loading ? "…" : (<>{t("auth_create")} <ArrowRight size={14}/></>)}
            </button>
          </form>

          <p className="text-sm text-[#A1A1AA] mt-6 text-center">
            {t("auth_already")}{" "}
            <Link to="/login" className="text-white underline underline-offset-4 decoration-[#6366F1]/50" data-testid="register-login-link">{t("auth_login2")}</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
