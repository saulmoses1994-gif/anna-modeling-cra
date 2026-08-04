"use client";

import React, { useState } from "react";
import { Navigate, useNavigate } from "@/src/lib/router-shim";
import { useAuth } from "@/src/contexts/AuthContext";
import { Loader2, Lock } from "lucide-react";

export default function AdminLogin() {
  const { user, login, bootstrapped } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (bootstrapped && user) return <Navigate to="/admin" replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    const res = await login(email, password);
    setSubmitting(false);
    if (res.ok) navigate("/admin");
    else setError(res.error || "Login failed");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-ink-900 px-6">
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-brand-red/10 blur-[140px]" />
      </div>

      <div className="relative w-full max-w-md">
        <a href="/" className="flex items-baseline justify-center gap-2 mb-12">
          <span className="font-serif text-3xl text-white">Anna</span>
          <span className="font-serif text-3xl text-brand-red italic">Modeling</span>
        </a>

        <div className="bg-ink-800/60 backdrop-blur-md border border-white/10 p-10">
          <div className="flex items-center gap-3 mb-2">
            <Lock size={16} className="text-brand-red" />
            <span className="overline">Agency Portal</span>
          </div>
          <h1 className="headline text-3xl text-white mb-8">Sign in</h1>

          <form onSubmit={onSubmit} className="space-y-6" data-testid="admin-login-form">
            <label className="block">
              <span className="text-[10px] uppercase tracking-[0.28em] text-white/50 mb-2 block">Email</span>
              <input
                data-testid="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-transparent border-0 border-b border-white/15 focus:border-brand-red px-0 py-3 text-white focus:outline-none focus:ring-0"
              />
            </label>
            <label className="block">
              <span className="text-[10px] uppercase tracking-[0.28em] text-white/50 mb-2 block">Password</span>
              <input
                data-testid="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-transparent border-0 border-b border-white/15 focus:border-brand-red px-0 py-3 text-white focus:outline-none focus:ring-0"
              />
            </label>

            {error && (
              <div data-testid="login-error" className="text-sm text-brand-red border border-brand-red/30 bg-brand-red/10 px-4 py-3">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              data-testid="login-submit-btn"
              className="w-full inline-flex items-center justify-center gap-3 px-6 py-4 bg-brand-red hover:bg-[#ED1C24] disabled:opacity-60 text-white text-xs uppercase tracking-[0.32em] font-semibold transition-all"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : "Sign in"}
            </button>
          </form>
        </div>

        <a href="/" className="block text-center mt-8 text-xs uppercase tracking-[0.3em] text-white/40 hover:text-white link-underline">
          ← Back to site
        </a>
      </div>
    </div>
  );
}
