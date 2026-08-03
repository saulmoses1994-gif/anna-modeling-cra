"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Globe, Check } from "lucide-react";
import { useT } from "@/src/contexts/LangContext";

export default function LanguageSwitcher({ variant = "navbar" }) {
  const { lang, setLang, langs } = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const current = langs.find((l) => l.code === lang) || langs[0];

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        data-testid="lang-switcher-toggle"
        aria-haspopup="listbox"
        aria-expanded={open}
        className={
          variant === "navbar"
            ? "flex items-center gap-2 bg-ivory text-coal-900 hover:bg-brand-red hover:text-white text-xs uppercase tracking-[0.22em] font-semibold transition-all duration-300 px-3 sm:px-4 py-2.5 border border-coal-900/15 hover:border-brand-red shadow-sm"
            : "flex items-center gap-2 text-coal-800 text-[11px] uppercase tracking-[0.22em] border border-coal-900/15 px-3 py-2"
        }
      >
        <Globe size={14} />
        <span className="font-bold">{current.flag}</span>
        <span className="hidden sm:inline normal-case tracking-normal">{current.label}</span>
        <ChevronDown size={12} className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul
          role="listbox"
          data-testid="lang-switcher-menu"
          className="absolute right-0 mt-2 min-w-[180px] bg-ivory border border-coal-900/10 shadow-xl py-2 z-50"
        >
          {langs.map((l) => (
            <li key={l.code}>
              <button
                type="button"
                role="option"
                aria-selected={l.code === lang}
                data-testid={`lang-option-${l.code}`}
                onClick={() => {
                  setLang(l.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-4 px-4 py-2.5 text-sm transition-colors ${
                  l.code === lang
                    ? "bg-brand-red/5 text-brand-red"
                    : "text-coal-800 hover:bg-cream-100"
                }`}
              >
                <span className="flex items-center gap-3">
                  <span className="text-[10px] uppercase tracking-[0.25em] text-coal-600 w-6">{l.flag}</span>
                  <span>{l.label}</span>
                </span>
                {l.code === lang && <Check size={14} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
