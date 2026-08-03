"use client";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/src/contexts/AuthContext";
import { LangProvider } from "@/src/contexts/LangContext";

export function Providers({ children }) {
  return (
    <LangProvider>
      <AuthProvider>
        {children}
        <Toaster richColors position="top-right" />
      </AuthProvider>
    </LangProvider>
  );
}
