"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { apiClient, formatApiErrorDetail } from "@/src/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = unknown/loading, false = guest
  const [bootstrapped, setBootstrapped] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("anna_admin_token");
    if (!token) {
      setUser(false);
      setBootstrapped(true);
      return;
    }
    apiClient
      .get("/auth/me")
      .then((res) => setUser(res.data))
      .catch(() => {
        localStorage.removeItem("anna_admin_token");
        setUser(false);
      })
      .finally(() => setBootstrapped(true));
  }, []);

  const login = async (email, password) => {
    try {
      const { data } = await apiClient.post("/auth/login", { email, password });
      localStorage.setItem("anna_admin_token", data.token);
      setUser(data.user);
      return { ok: true };
    } catch (e) {
      return {
        ok: false,
        error: formatApiErrorDetail(e.response?.data?.detail) || e.message,
      };
    }
  };

  const logout = () => {
    localStorage.removeItem("anna_admin_token");
    setUser(false);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, bootstrapped }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (ctx) return ctx;
  // SSR/static prerender fallback.
  return { user: null, bootstrapped: false, login: async () => ({ ok: false, error: "not ready" }), logout: () => {} };
}
