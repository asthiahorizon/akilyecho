import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) { toast.error("Le mot de passe doit contenir au moins 6 caractères"); return; }
    setLoading(true);
    const res = await register(email, password, name);
    setLoading(false);
    if (res.ok) { toast.success("Bienvenue chez Auralia"); navigate("/dashboard"); }
    else toast.error(res.error);
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#0A0A0B]">
      <div className="absolute inset-0 au-glow-red pointer-events-none" />
      <div className="absolute inset-0 au-grid-bg opacity-40 pointer-events-none" />
      <div className="relative min-h-screen flex items-center justify-center px-5 py-12">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-md">
          <Link to="/"><Logo size={20} /></Link>
          <div className="mt-12">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full border border-[#26262C] bg-[#131316] text-[11px] text-[#A1A1AA]">
              <span className="au-dot" /> Gratuit · sans carte bancaire
            </div>
            <h1 className="mt-5 text-3xl md:text-4xl font-medium tracking-tight">Créez votre studio.</h1>
            <p className="text-[#A1A1AA] mt-2 text-sm">Première expérience publiée en moins de 5 minutes.</p>
          </div>

          <form onSubmit={onSubmit} className="mt-8 space-y-4 au-card-elevated p-7">
            <div>
              <label className="label-eyebrow">Nom</label>
              <input value={name} onChange={(e)=>setName(e.target.value)} className="au-input mt-2" placeholder="Votre nom" data-testid="register-name" />
            </div>
            <div>
              <label className="label-eyebrow">Email</label>
              <input type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} className="au-input mt-2" placeholder="vous@exemple.com" data-testid="register-email" />
            </div>
            <div>
              <label className="label-eyebrow">Mot de passe</label>
              <input type="password" required minLength={6} value={password} onChange={(e)=>setPassword(e.target.value)} className="au-input mt-2" placeholder="6 caractères minimum" data-testid="register-password" />
            </div>
            <button type="submit" disabled={loading} className="au-button-primary w-full" data-testid="register-submit">
              {loading ? "Création…" : (<>Créer mon compte <ArrowRight size={14}/></>)}
            </button>
          </form>

          <p className="text-sm text-[#A1A1AA] mt-6 text-center">
            Déjà un compte&nbsp;?{" "}
            <Link to="/login" className="text-white underline underline-offset-4 decoration-[#B91C1C]/50" data-testid="register-login-link">Se connecter</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
