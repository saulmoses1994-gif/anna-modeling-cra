"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { translations, SUPPORTED_LANGS } from "@/src/i18n/translations";

const STORAGE_KEY = "anna_lang";
const DEFAULT_LANG = "de";
const FALLBACK_LANG = "en";

const LangContext = createContext(null);

function detectInitialLang() {
  if (typeof window === "undefined") return DEFAULT_LANG;
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored && translations[stored]) return stored;
  return DEFAULT_LANG;
}

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(detectInitialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    window.localStorage.setItem(STORAGE_KEY, lang);
  }, [lang]);

  const setLang = useCallback((next) => {
    if (translations[next]) setLangState(next);
  }, []);

  const t = useCallback(
    (key, params) => {
      const table = translations[lang] || translations[FALLBACK_LANG];
      let value = table[key];
      if (value == null) value = translations[FALLBACK_LANG][key];
      if (value == null) return key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          value = value.replaceAll(`{${k}}`, String(v));
        }
      }
      return value;
    },
    [lang],
  );

  return (
    <LangContext.Provider value={{ lang, setLang, t, langs: SUPPORTED_LANGS }}>
      {children}
    </LangContext.Provider>
  );
}

export function useT() {
  const ctx = useContext(LangContext);
  if (ctx) return ctx;
  // Safe fallback for SSR/static prerender pass before hydration.
  const fallback = translations[DEFAULT_LANG] || {};
  return {
    lang: DEFAULT_LANG,
    setLang: () => {},
    t: (k, params) => {
      let v = fallback[k] ?? translations[FALLBACK_LANG][k] ?? k;
      if (params) for (const [pk, pv] of Object.entries(params)) v = String(v).replaceAll(`{${pk}}`, String(pv));
      return v;
    },
    langs: SUPPORTED_LANGS,
  };
}
