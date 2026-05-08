import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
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
    if (res.ok) {
      toast.success("Bon retour parmi nous");
      navigate("/dashboard");
    } else {
      toast.error(res.error || "Identifiants invalides");
    }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <div className="relative hidden md:block">
        <img src="https://images.unsplash.com/photo-1749738994328-ddbe4a0a1420?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA2ODl8MHwxfHNlYXJjaHwyfHxtaXN0eSUyMGZvcmVzdCUyMHBhdGglMjBuYXR1cmUlMjBsYW5kc2NhcGV8ZW58MHx8fHwxNzc4MjE1MzQ0fDA&ixlib=rb-4.1.0&q=85" alt="Forêt" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(17,17,17,0.45), rgba(17,17,17,0.65))" }} />
        <div className="absolute bottom-12 left-12 right-12 text-white">
          <span className="label-eyebrow text-white/70">Auralia Studio</span>
          <p className="font-serif-display text-4xl mt-4 leading-tight">« Un sentier devient un poème, un village une mémoire. »</p>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-12 bg-[#F5F5F0]">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-md">
          <Link to="/"><Logo /></Link>
          <h1 className="font-serif-display text-4xl mt-12">Bon retour.</h1>
          <p className="text-[#595959] mt-2">Connectez-vous à votre studio Auralia.</p>

          <form onSubmit={onSubmit} className="mt-10 space-y-5">
            <div>
              <label className="label-eyebrow">Email</label>
              <input type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} className="au-input mt-2" placeholder="vous@exemple.com" data-testid="login-email" />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="label-eyebrow">Mot de passe</label>
                <Link to="/forgot-password" className="text-xs text-[#2E4A3D] hover:underline" data-testid="login-forgot-link">Oublié&nbsp;?</Link>
              </div>
              <input type="password" required value={password} onChange={(e)=>setPassword(e.target.value)} className="au-input mt-2" placeholder="••••••••" data-testid="login-password" />
            </div>
            <button type="submit" disabled={loading} className="au-button-primary w-full" data-testid="login-submit">
              {loading ? "Connexion…" : "Se connecter"}
            </button>
          </form>

          <p className="text-sm text-[#595959] mt-8">
            Pas encore de compte&nbsp;?{" "}
            <Link to="/register" className="text-[#111] underline underline-offset-4" data-testid="login-register-link">S'inscrire</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
