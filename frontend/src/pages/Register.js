import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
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
    if (res.ok) {
      toast.success("Bienvenue chez Auralia");
      navigate("/dashboard");
    } else {
      toast.error(res.error);
    }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <div className="flex items-center justify-center px-6 py-12 bg-[#F5F5F0] order-2 md:order-1">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="w-full max-w-md">
          <Link to="/"><Logo /></Link>
          <h1 className="font-serif-display text-4xl mt-12">Créez votre studio.</h1>
          <p className="text-[#595959] mt-2">Gratuit. Sans carte bancaire.</p>

          <form onSubmit={onSubmit} className="mt-10 space-y-5">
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
              {loading ? "Création…" : "Créer mon compte"}
            </button>
          </form>

          <p className="text-sm text-[#595959] mt-8">
            Déjà un compte&nbsp;?{" "}
            <Link to="/login" className="text-[#111] underline underline-offset-4" data-testid="register-login-link">Se connecter</Link>
          </p>
        </motion.div>
      </div>

      <div className="relative hidden md:block order-1 md:order-2">
        <img src="https://images.unsplash.com/photo-1763202367778-23a718c8576a?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA2ODl8MHwxfHNlYXJjaHwzfHxtaXN0eSUyMGZvcmVzdCUyMHBhdGglMjBuYXR1cmUlMjBsYW5kc2NhcGV8ZW58MHx8fHwxNzc4MjE1MzQ0fDA&ixlib=rb-4.1.0&q=85" alt="Forêt" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(17,17,17,0.4), rgba(17,17,17,0.7))" }} />
        <div className="absolute bottom-12 left-12 right-12 text-white">
          <span className="label-eyebrow text-white/70">Sans installation</span>
          <p className="font-serif-display text-4xl mt-4 leading-tight">Vos visiteurs scannent. <em className="italic">Le monde s'éveille.</em></p>
        </div>
      </div>
    </div>
  );
}
