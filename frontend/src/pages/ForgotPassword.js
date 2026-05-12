import React, { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import Logo from "../components/Logo";
import { LangSwitcher } from "../components/NavBar";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../lib/i18n";

export default function ForgotPassword() {
  const { forgot } = useAuth();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await forgot(email);
    setLoading(false);
    if (res.ok) { setSent(true); toast.success(t("auth_check_inbox")); }
    else toast.error(res.error);
  };

  return (
    <div className="min-h-screen relative bg-[#1E1E36] overflow-hidden">
      <div className="absolute inset-0 au-glow-red pointer-events-none" />
      <div className="absolute top-4 right-4 z-10"><LangSwitcher /></div>
      <div className="relative min-h-screen flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <Link to="/"><Logo size={20} /></Link>
          <h1 className="text-3xl md:text-4xl font-medium tracking-tight mt-12">{t("auth_forgot_title")}</h1>
          <p className="text-[#D2D2E0] mt-2 text-sm">{t("auth_forgot_sub")}</p>
          {!sent ? (
            <form onSubmit={onSubmit} className="mt-8 space-y-4 au-card-elevated p-7">
              <div>
                <label className="label-eyebrow">{t("auth_email")}</label>
                <input type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} className="au-input mt-2" data-testid="forgot-email" />
              </div>
              <button type="submit" disabled={loading} className="au-button-primary w-full" data-testid="forgot-submit">
                {loading ? "…" : t("auth_send_link")}
              </button>
            </form>
          ) : (
            <div className="mt-8 au-card p-7" data-testid="forgot-sent">
              <p className="text-sm text-[#E8E8F2]">{t("auth_check_inbox")}</p>
            </div>
          )}
          <p className="text-sm text-[#D2D2E0] mt-6">
            <Link to="/login" className="text-white underline underline-offset-4 decoration-[#6366F1]/50">{t("auth_back_login")}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
