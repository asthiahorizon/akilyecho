import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import Logo from "../components/Logo";
import { LangSwitcher } from "../components/NavBar";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../lib/i18n";

export default function Login() {
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);
    if (res.ok) { toast.success(t("auth_login_success")); navigate("/dashboard"); }
    else toast.error(res.error || t("auth_invalid"));
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#1E1E36]">
      <div className="absolute inset-0 au-glow-red pointer-events-none" />
      <div className="absolute inset-0 au-grid-bg opacity-40 pointer-events-none" />
      <div className="absolute top-4 right-4 z-10"><LangSwitcher /></div>
      <div className="relative min-h-screen flex items-center justify-center px-5 py-12">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-md">
          <Link to="/"><Logo size={20} /></Link>
          <div className="mt-12">
            <h1 className="text-3xl md:text-4xl font-medium tracking-tight">{t("auth_welcome_back")}</h1>
            <p className="text-[#D2D2E0] mt-2 text-sm">{t("auth_login_sub")}</p>
          </div>

          <form onSubmit={onSubmit} className="mt-8 space-y-4 au-card-elevated p-7">
            <div>
              <label className="label-eyebrow">{t("auth_email")}</label>
              <input type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} className="au-input mt-2" placeholder="vous@exemple.com" data-testid="login-email" />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="label-eyebrow">{t("auth_password")}</label>
                <Link to="/forgot-password" className="text-xs text-[#6366F1] hover:underline" data-testid="login-forgot-link">{t("auth_forgot")}</Link>
              </div>
              <input type="password" required value={password} onChange={(e)=>setPassword(e.target.value)} className="au-input mt-2" placeholder="••••••••" data-testid="login-password" />
            </div>
            <button type="submit" disabled={loading} className="au-button-primary w-full" data-testid="login-submit">
              {loading ? "…" : (<>{t("auth_login")} <ArrowRight size={14}/></>)}
            </button>
          </form>

          <p className="text-sm text-[#D2D2E0] mt-6 text-center">
            {t("auth_no_account")}{" "}
            <Link to="/register" className="text-white underline underline-offset-4 decoration-[#6366F1]/50" data-testid="login-register-link">{t("auth_signup")}</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
