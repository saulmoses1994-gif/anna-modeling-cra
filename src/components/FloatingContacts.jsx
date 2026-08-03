"use client";

import React, { useEffect, useState } from "react";
import { apiClient } from "@/src/lib/api";
import { useT } from "@/src/contexts/LangContext";

export default function FloatingContacts() {
  const { t } = useT();
  const [settings, setSettings] = useState({ whatsapp: "+49 151 0000 0000" });

  useEffect(() => {
    apiClient
      .get("/settings")
      .then((r) => setSettings((s) => ({ ...s, ...r.data })))
      .catch(() => {});
  }, []);

  const waNum = (settings.whatsapp || "").replace(/[^\d+]/g, "").replace(/^\+/, "");
  const href = `https://wa.me/${waNum}?text=${encodeURIComponent(t("contacts.message"))}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp"
      data-testid="floating-whatsapp-btn"
      className="group fixed z-40 flex items-center gap-3"
      style={{
        right: "max(1rem, env(safe-area-inset-right))",
        bottom: "calc(env(safe-area-inset-bottom) + 6rem)",
      }}
    >
      <span className="hidden sm:inline-flex items-center bg-coal-900 text-cream-50 text-[10px] uppercase tracking-[0.25em] px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
        {t("contacts.whatsapp")}
      </span>
      <span className="w-14 h-14 sm:w-16 sm:h-16 bg-[#25D366] text-white rounded-full flex items-center justify-center shadow-[0_8px_30px_rgba(37,211,102,0.45)] hover:scale-110 transition-transform duration-300 animate-glow-pulse">
        <WhatsAppIcon />
      </span>
    </a>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true">
      <path d="M19.11 4.91A10.05 10.05 0 0 0 12 2C6.5 2 2 6.5 2 12c0 1.77.46 3.48 1.34 4.99L2 22l5.16-1.31A10.04 10.04 0 0 0 12 22c5.5 0 10-4.5 10-10 0-2.67-1.04-5.18-2.89-7.09zM12 20.2c-1.55 0-3.07-.42-4.4-1.21l-.31-.18-3.06.78.82-2.98-.2-.32A8.18 8.18 0 0 1 3.8 12C3.8 7.49 7.49 3.8 12 3.8c2.19 0 4.25.85 5.8 2.4A8.16 8.16 0 0 1 20.2 12c0 4.51-3.69 8.2-8.2 8.2zm4.49-6.13c-.25-.12-1.47-.72-1.69-.8-.23-.08-.4-.12-.56.12-.16.25-.64.8-.78.97-.14.16-.29.18-.53.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.37-1.72-.14-.25-.02-.39.1-.51.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.49-.4-.42-.56-.43h-.48c-.16 0-.43.06-.66.31-.22.25-.85.83-.85 2.02 0 1.19.87 2.34.99 2.5.12.16 1.71 2.61 4.15 3.66.58.25 1.03.4 1.39.51.58.18 1.11.16 1.53.1.47-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.07-.1-.23-.16-.48-.28z" />
    </svg>
  );
}
