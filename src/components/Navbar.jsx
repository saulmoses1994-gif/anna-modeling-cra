"use client";

import React, { useEffect, useState } from "react";
import { useLocation } from "@/src/lib/router-shim";
import { Menu, X } from "lucide-react";
import LanguageSwitcher from "./LanguageSwitcher";
import { useT } from "@/src/contexts/LangContext";

export default function Navbar() {
  const { t } = useT();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const NAV_LINKS = [
    { key: "vision", href: "/#vision" },
    { key: "earnings", href: "/#earnings" },
    { key: "discretion", href: "/#discretion" },
    { key: "voices", href: "/#voices" },
    { key: "blog", href: "/blog", isRoute: true },
    { key: "faq", href: "/#faq" },
  ];

  return (
    <header
      data-testid="site-navbar"
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
        scrolled
          ? "bg-cream-50/85 backdrop-blur-xl border-b border-coal-900/8"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-12 h-20 flex items-center justify-between">
        <a
          href="/"
          data-testid="navbar-logo"
          className="flex items-baseline gap-2 group"
        >
          <span className="font-serif text-2xl text-coal-900 tracking-tight">Anna</span>
          <span className="font-serif text-2xl text-brand-red italic">Modeling</span>
        </a>

        <nav className="hidden lg:flex items-center gap-8 xl:gap-10">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              data-testid={`nav-${l.key}`}
              className="text-[12px] uppercase tracking-[0.22em] text-coal-700 hover:text-coal-900 link-underline transition-colors"
            >
              {t(`nav.${l.key}`)}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <LanguageSwitcher />
          <a
            href="/#apply"
            data-testid="navbar-apply-btn"
            className="px-5 py-3 bg-brand-red hover:bg-brand-redBright text-white text-[11px] uppercase tracking-[0.28em] font-semibold transition-all duration-300 hover:shadow-[0_0_30px_rgba(179,0,22,0.35)]"
          >
            {t("nav.apply")}
          </a>
        </div>

        <div className="md:hidden flex items-center gap-3">
          <LanguageSwitcher />
          <button
            data-testid="navbar-menu-toggle"
            className="text-coal-900"
            onClick={() => setOpen(!open)}
            aria-label="Menu"
          >
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {open && (
        <div
          data-testid="navbar-mobile-menu"
          className="md:hidden bg-cream-50/97 backdrop-blur-xl border-t border-coal-900/8"
        >
          <div className="px-6 py-6 flex flex-col gap-5">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="text-sm uppercase tracking-[0.22em] text-coal-800"
              >
                {t(`nav.${l.key}`)}
              </a>
            ))}
            <a
              href="/#apply"
              className="mt-2 px-6 py-3 bg-brand-red text-white text-xs uppercase tracking-[0.28em] font-semibold text-center"
            >
              {t("nav.apply")}
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
