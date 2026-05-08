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
    <div className="min-h-screen flex items-center justify-center bg-[#F5F5F0] px-6">
      <div className="w-full max-w-md">
        <Link to="/"><Logo /></Link>
        <h1 className="font-serif-display text-4xl mt-12">Mot de passe oublié&nbsp;?</h1>
        <p className="text-[#595959] mt-2">Entrez votre email — nous vous envoyons un lien sécurisé.</p>
        {!sent ? (
          <form onSubmit={onSubmit} className="mt-10 space-y-5">
            <div>
              <label className="label-eyebrow">Email</label>
              <input type="email" required value={email} onChange={(e)=>setEmail(e.target.value)} className="au-input mt-2" placeholder="vous@exemple.com" data-testid="forgot-email" />
            </div>
            <button type="submit" disabled={loading} className="au-button-primary w-full" data-testid="forgot-submit">
              {loading ? "Envoi…" : "Envoyer le lien"}
            </button>
          </form>
        ) : (
          <div className="mt-10 au-card p-8" data-testid="forgot-sent">
            <p className="text-sm">Vérifiez votre boîte mail. Le lien expire dans 1 heure.</p>
          </div>
        )}
        <p className="text-sm text-[#595959] mt-8">
          <Link to="/login" className="text-[#111] underline underline-offset-4">Retour à la connexion</Link>
        </p>
      </div>
    </div>
  );
}
