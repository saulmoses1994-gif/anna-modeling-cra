"use client";

import React from "react";
import { Navigate } from "@/src/lib/router-shim";
import { useAuth } from "@/src/contexts/AuthContext";

export default function ProtectedRoute({ children }) {
  const { user, bootstrapped } = useAuth();

  if (!bootstrapped) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ink-900">
        <div className="text-white/50 text-sm uppercase tracking-[0.3em]">Loading</div>
      </div>
    );
  }
  if (!user) return <Navigate to="/admin/login" replace />;
  return children;
}
