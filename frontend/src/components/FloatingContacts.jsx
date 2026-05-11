import React, { useEffect, useState } from "react";
import { Mail, MessageCircle, Send, X } from "lucide-react";
import { apiClient } from "../lib/api";

export default function FloatingContacts() {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState({
    whatsapp: "+49 151 0000 0000",
    telegram: "annamodels",
    email: "contact@annamodels.de",
  });

  useEffect(() => {
    apiClient.get("/settings").then((r) => setSettings((s) => ({ ...s, ...r.data }))).catch(() => {});
  }, []);

  const waNum = (settings.whatsapp || "").replace(/[^\d+]/g, "");
  const tgUser = (settings.telegram || "").replace(/^@/, "");

  const items = [
    {
      key: "whatsapp",
      label: "WhatsApp",
      href: `https://wa.me/${waNum.replace(/^\+/, "")}?text=${encodeURIComponent("Hello, I would like to apply to Anna Models.")}`,
      bg: "bg-[#25D366]",
      icon: <WhatsAppIcon />,
    },
    {
      key: "telegram",
      label: "Telegram",
      href: `https://t.me/${tgUser}`,
      bg: "bg-[#229ED9]",
      icon: <Send size={20} />,
    },
    {
      key: "email",
      label: "Email",
      href: `mailto:${settings.email}?subject=${encodeURIComponent("Anna Models Application Inquiry")}`,
      bg: "bg-brand-red",
      icon: <Mail size={20} />,
    },
  ];

  return (
    <div className="fixed bottom-24 right-4 sm:bottom-20 sm:right-6 z-40 flex flex-col items-end gap-3" data-testid="floating-contacts">
      {open && (
        <div className="flex flex-col gap-3 animate-fade-up">
          {items.map((it) => (
            <a
              key={it.key}
              href={it.href}
              target="_blank"
              rel="noopener noreferrer"
              data-testid={`contact-${it.key}-btn`}
              className="group flex items-center gap-3"
            >
              <span className="bg-coal-900 text-cream-50 text-[10px] uppercase tracking-[0.25em] px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 hidden sm:inline-block">
                {it.label}
              </span>
              <span
                className={`w-12 h-12 sm:w-14 sm:h-14 ${it.bg} text-white rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-transform duration-300`}
              >
                {it.icon}
              </span>
            </a>
          ))}
        </div>
      )}

      <button
        data-testid="floating-toggle-btn"
        onClick={() => setOpen(!open)}
        aria-label="Open contact menu"
        className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full text-white flex items-center justify-center shadow-[0_8px_30px_rgba(179,0,22,0.45)] transition-all duration-300 ${
          open ? "bg-coal-900 rotate-90" : "bg-brand-red hover:scale-110 animate-glow-pulse"
        }`}
      >
        {open ? <X size={22} /> : <MessageCircle size={22} fill="white" strokeWidth={1.2} />}
      </button>
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
      <path d="M19.11 4.91A10.05 10.05 0 0 0 12 2C6.5 2 2 6.5 2 12c0 1.77.46 3.48 1.34 4.99L2 22l5.16-1.31A10.04 10.04 0 0 0 12 22c5.5 0 10-4.5 10-10 0-2.67-1.04-5.18-2.89-7.09zM12 20.2c-1.55 0-3.07-.42-4.4-1.21l-.31-.18-3.06.78.82-2.98-.2-.32A8.18 8.18 0 0 1 3.8 12C3.8 7.49 7.49 3.8 12 3.8c2.19 0 4.25.85 5.8 2.4A8.16 8.16 0 0 1 20.2 12c0 4.51-3.69 8.2-8.2 8.2zm4.49-6.13c-.25-.12-1.47-.72-1.69-.8-.23-.08-.4-.12-.56.12-.16.25-.64.8-.78.97-.14.16-.29.18-.53.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.37-1.72-.14-.25-.02-.39.1-.51.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.49-.4-.42-.56-.43h-.48c-.16 0-.43.06-.66.31-.22.25-.85.83-.85 2.02 0 1.19.87 2.34.99 2.5.12.16 1.71 2.61 4.15 3.66.58.25 1.03.4 1.39.51.58.18 1.11.16 1.53.1.47-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.07-.1-.23-.16-.48-.28z" />
    </svg>
  );
}
