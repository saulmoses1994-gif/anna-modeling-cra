"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useT } from "@/src/contexts/LangContext";

/**
 * Sticky bottom-of-screen "Apply Now" bar shown on mobile only,
 * appearing after the user scrolls past the hero. Hidden once
 * the application section is on screen so it never overlaps the form.
 */
export default function MobileStickyCTA() {
  const { t } = useT();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const apply = document.getElementById("apply");
      const past = window.scrollY > window.innerHeight * 0.6;
      let inApply = false;
      if (apply) {
        const r = apply.getBoundingClientRect();
        inApply = r.top < window.innerHeight && r.bottom > 0;
      }
      setShow(past && !inApply);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      data-testid="mobile-sticky-cta"
      className={`fixed bottom-0 inset-x-0 z-30 md:hidden px-4 pb-4 pt-3 bg-gradient-to-t from-cream-50 via-cream-50/95 to-cream-50/0 transition-all duration-500 ${
        show ? "translate-y-0 opacity-100" : "translate-y-full opacity-0 pointer-events-none"
      }`}
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 1rem)" }}
    >
      <a
        href="#apply"
        data-testid="mobile-sticky-apply-btn"
        className="flex items-center justify-center gap-3 w-full bg-brand-red text-white py-4 text-xs uppercase tracking-[0.3em] font-semibold shadow-[0_8px_30px_rgba(179,0,22,0.4)]"
      >
        {t("cta.applyNow")} <ArrowRight size={16} />
      </a>
    </div>
  );
}
