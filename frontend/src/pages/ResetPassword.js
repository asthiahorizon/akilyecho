import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";

export default function ResetPassword() {
  const { reset } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const token = params.get("token") || "";

  const onSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("6 caractères minimum");
    setLoading(true);
    const res = await reset(token, password);
    setLoading(false);
    if (res.ok) { toast.success("Mot de passe mis à jour"); navigate("/login"); }
    else toast.error(res.error);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F5F0] px-6">
      <div className="w-full max-w-md">
        <Link to="/"><Logo /></Link>
        <h1 className="font-serif-display text-4xl mt-12">Nouveau mot de passe</h1>
        <form onSubmit={onSubmit} className="mt-10 space-y-5">
          <div>
            <label className="label-eyebrow">Nouveau mot de passe</label>
            <input type="password" required minLength={6} value={password} onChange={(e)=>setPassword(e.target.value)} className="au-input mt-2" data-testid="reset-password" />
          </div>
          <button type="submit" disabled={loading || !token} className="au-button-primary w-full" data-testid="reset-submit">
            {loading ? "Mise à jour…" : "Réinitialiser"}
          </button>
        </form>
      </div>
    </div>
  );
}
