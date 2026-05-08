import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);
    if (res.ok) { toast.success("Bon retour parmi nous"); navigate("/dashboard"); }
    else toast.error(res.error || "Identifiants invalides");
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#0A0A0B]">
      <div className="absolute inset-0 au-glow-red pointer-events-none" />
      <div className="absolute inset-0 au-grid-bg opacity-40 pointer-events-none" />
      <div className="relative min-h-screen flex items-center justify-center px-5 py-12">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-md">
          <Link to="/"><Logo size={20} /></Link>
          <div className="mt-12">
            <h1 className="text-3xl md:text-4xl font-medium tracking-tight">Bon retour.</h1>
            <p className="text-[#A1A1AA] mt-2 text-sm">Connectez-vous à votre studio Auralia.</p>
          </div>

          <form onSubmit={onSubmit} className="mt-8 space-y-4 au-card-elevated p-7">
            <div>
              <label className="label-eyebrow">Email</label>
              <input type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} className="au-input mt-2" placeholder="vous@exemple.com" data-testid="login-email" />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="label-eyebrow">Mot de passe</label>
                <Link to="/forgot-password" className="text-xs text-[#B91C1C] hover:underline" data-testid="login-forgot-link">Oublié&nbsp;?</Link>
              </div>
              <input type="password" required value={password} onChange={(e)=>setPassword(e.target.value)} className="au-input mt-2" placeholder="••••••••" data-testid="login-password" />
            </div>
            <button type="submit" disabled={loading} className="au-button-primary w-full" data-testid="login-submit">
              {loading ? "Connexion…" : (<>Se connecter <ArrowRight size={14}/></>)}
            </button>
          </form>

          <p className="text-sm text-[#A1A1AA] mt-6 text-center">
            Pas encore de compte&nbsp;?{" "}
            <Link to="/register" className="text-white underline underline-offset-4 decoration-[#B91C1C]/50" data-testid="login-register-link">S'inscrire</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
