import React, { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";

export default function ResetPassword() {
  const { reset } = useAuth();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("6 caractères minimum");
    setLoading(true);
    const res = await reset(password);
    setLoading(false);
    if (res.ok) { toast.success("Mot de passe mis à jour"); setDone(true); }
    else toast.error(res.error);
  };

  return (
    <div className="min-h-screen relative bg-[#17172A] overflow-hidden">
      <div className="absolute inset-0 au-glow-red pointer-events-none" />
      <div className="relative min-h-screen flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <Link to="/"><Logo size={20} /></Link>
          <h1 className="text-3xl md:text-4xl font-medium tracking-tight mt-12">Nouveau mot de passe</h1>
          <p className="text-[#C6C6D8] text-sm mt-2">Définissez votre nouveau mot de passe pour continuer.</p>
          {!done ? (
            <form onSubmit={onSubmit} className="mt-8 space-y-4 au-card-elevated p-7">
              <div>
                <label className="label-eyebrow">Nouveau mot de passe</label>
                <input type="password" required minLength={6} value={password} onChange={(e)=>setPassword(e.target.value)} className="au-input mt-2" data-testid="reset-password" />
              </div>
              <button type="submit" disabled={loading} className="au-button-primary w-full" data-testid="reset-submit">
                {loading ? "Mise à jour…" : "Réinitialiser"}
              </button>
            </form>
          ) : (
            <div className="mt-8 au-card-elevated p-7">
              <p className="text-sm text-[#E0E0EC]">Mot de passe mis à jour. <Link to="/dashboard" className="text-[#6366F1] underline">Aller au studio →</Link></p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
