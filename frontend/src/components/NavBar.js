import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";

export default function NavBar({ minimal = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 au-glass border-b border-[#26262C]">
      <div className="max-w-7xl mx-auto px-5 md:px-8 h-14 flex items-center justify-between">
        <Link to="/" data-testid="nav-logo">
          <Logo />
        </Link>
        {!minimal && (
          <nav className="hidden md:flex items-center gap-7 text-[13px] text-[#A1A1AA]">
            <a href="/#features" className="hover:text-white transition-colors" data-testid="nav-features">Produit</a>
            <a href="/#usecases" className="hover:text-white transition-colors" data-testid="nav-usecases">Cas d'usage</a>
            <a href="/#pricing" className="hover:text-white transition-colors" data-testid="nav-pricing">Tarifs</a>
            <a href="/#how" className="hover:text-white transition-colors" data-testid="nav-how">Comment ça marche</a>
          </nav>
        )}
        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link to="/dashboard" className="au-button-ghost" data-testid="nav-dashboard">Studio</Link>
              <button className="au-button-soft" onClick={async () => { await logout(); navigate("/"); }} data-testid="nav-logout">Déconnexion</button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-[13px] text-[#A1A1AA] hover:text-white transition-colors px-3" data-testid="nav-login">Connexion</Link>
              <Link to="/register" className="au-button-primary" data-testid="nav-register">Démarrer →</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
