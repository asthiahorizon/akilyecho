import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";

export default function NavBar({ minimal = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 au-glass border-b border-[#11111110]">
      <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-16 h-16 flex items-center justify-between">
        <Link to="/" data-testid="nav-logo">
          <Logo />
        </Link>
        {!minimal && (
          <nav className="hidden md:flex items-center gap-8 text-sm text-[#595959]">
            <a href="/#features" className="hover:text-[#111] transition-colors" data-testid="nav-features">Fonctionnalités</a>
            <a href="/#usecases" className="hover:text-[#111] transition-colors" data-testid="nav-usecases">Cas d'usage</a>
            <a href="/#pricing" className="hover:text-[#111] transition-colors" data-testid="nav-pricing">Tarifs</a>
          </nav>
        )}
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <Link to="/dashboard" className="au-button-ghost text-sm" data-testid="nav-dashboard">Mon studio</Link>
              <button className="au-button-primary text-sm" onClick={async () => { await logout(); navigate("/"); }} data-testid="nav-logout">Déconnexion</button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm text-[#111] hover:text-[#2E4A3D] transition-colors" data-testid="nav-login">Connexion</Link>
              <Link to="/register" className="au-button-primary text-sm" data-testid="nav-register">Commencer</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
