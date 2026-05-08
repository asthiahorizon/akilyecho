import React, { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";

export default function ForgotPassword() {
  const { forgot } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await forgot(email);
    setLoading(false);
    if (res.ok) { setSent(true); toast.success("Si ce compte existe, un email a été envoyé."); }
    else toast.error(res.error);
  };

  return (
    <div className="min-h-screen relative bg-[#0A0A0B] overflow-hidden">
      <div className="absolute inset-0 au-glow-red pointer-events-none" />
      <div className="relative min-h-screen flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <Link to="/"><Logo size={20} /></Link>
          <h1 className="text-3xl md:text-4xl font-medium tracking-tight mt-12">Mot de passe oublié&nbsp;?</h1>
          <p className="text-[#A1A1AA] mt-2 text-sm">Entrez votre email — nous vous envoyons un lien sécurisé.</p>
          {!sent ? (
            <form onSubmit={onSubmit} className="mt-8 space-y-4 au-card-elevated p-7">
              <div>
                <label className="label-eyebrow">Email</label>
                <input type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} className="au-input mt-2" placeholder="vous@exemple.com" data-testid="forgot-email" />
              </div>
              <button type="submit" disabled={loading} className="au-button-primary w-full" data-testid="forgot-submit">
                {loading ? "Envoi…" : "Envoyer le lien"}
              </button>
            </form>
          ) : (
            <div className="mt-8 au-card p-7" data-testid="forgot-sent">
              <p className="text-sm text-[#D4D4D8]">Vérifiez votre boîte mail. Le lien expire dans 1 heure.</p>
            </div>
          )}
          <p className="text-sm text-[#A1A1AA] mt-6">
            <Link to="/login" className="text-white underline underline-offset-4 decoration-[#B91C1C]/50">Retour à la connexion</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
