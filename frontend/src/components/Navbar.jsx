import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";

const NAV_LINKS = [
  { label: "Vision", href: "#vision" },
  { label: "Earnings", href: "#earnings" },
  { label: "Discretion", href: "#discretion" },
  { label: "Voices", href: "#voices" },
  { label: "FAQ", href: "#faq" },
];

export default function Navbar() {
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

  return (
    <header
      data-testid="site-navbar"
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
        scrolled
          ? "bg-black/70 backdrop-blur-xl border-b border-white/5"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-12 h-20 flex items-center justify-between">
        <a
          href="#top"
          data-testid="navbar-logo"
          className="flex items-baseline gap-2 group"
        >
          <span className="font-serif text-2xl text-white tracking-tight">Anna</span>
          <span className="font-serif text-2xl text-brand-red italic">Models</span>
        </a>

        <nav className="hidden md:flex items-center gap-10">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              data-testid={`nav-${l.label.toLowerCase()}`}
              className="text-[13px] uppercase tracking-[0.22em] text-white/70 hover:text-white link-underline transition-colors"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-4">
          <a
            href="#apply"
            data-testid="navbar-apply-btn"
            className="px-6 py-3 bg-brand-red hover:bg-[#ED1C24] text-white text-[11px] uppercase tracking-[0.28em] font-semibold transition-all duration-300 hover:shadow-[0_0_30px_rgba(217,22,39,0.45)]"
          >
            Apply Now
          </a>
        </div>

        <button
          data-testid="navbar-menu-toggle"
          className="md:hidden text-white"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {open && (
        <div
          data-testid="navbar-mobile-menu"
          className="md:hidden bg-black/95 backdrop-blur-xl border-t border-white/5"
        >
          <div className="px-6 py-6 flex flex-col gap-5">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="text-sm uppercase tracking-[0.22em] text-white/80"
              >
                {l.label}
              </a>
            ))}
            <a
              href="#apply"
              className="mt-2 px-6 py-3 bg-brand-red text-white text-xs uppercase tracking-[0.28em] font-semibold text-center"
            >
              Apply Now
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
