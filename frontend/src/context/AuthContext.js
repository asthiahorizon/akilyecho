import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";

const AuthContext = createContext(null);

const PREMIUM_EMAILS = ["guillaume.david@icloud.com"];

async function loadProfile(user) {
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  const isForcedPremium = PREMIUM_EMAILS.includes((user.email || "").toLowerCase());
  return {
    id: user.id,
    email: user.email,
    name: profile?.name || user.user_metadata?.name || (user.email || "").split("@")[0],
    plan: isForcedPremium ? "premium" : (profile?.plan || "free"),
    created_at: profile?.created_at || user.created_at,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const profile = await loadProfile(session.user);
      setUser(profile);
    } else {
      setUser(false);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    refresh();
    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        const profile = await loadProfile(session.user);
        setUser(profile);
      } else {
        setUser(false);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [refresh]);

  const login = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.toLowerCase(), password });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  };

  const register = async (email, password, name) => {
    const { error } = await supabase.auth.signUp({
      email: email.toLowerCase(),
      password,
      options: { data: { name: name || "" } },
    });
    if (error) return { ok: false, error: error.message };
    // Try to auto-sign-in if email confirmation is disabled
    await supabase.auth.signInWithPassword({ email: email.toLowerCase(), password });
    return { ok: true };
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(false);
  };

  const forgot = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  };

  const reset = async (newPassword) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  };

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout, forgot, reset, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
