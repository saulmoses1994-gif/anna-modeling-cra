"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import { useT } from "@/src/contexts/LangContext";

export default function Hero() {
  const { t } = useT();
  return (
    <section
      id="top"
      data-testid="hero-section"
      className="hero-section relative w-full overflow-hidden flex items-end md:items-center"
    >
      <div className="absolute inset-0">
        <img
          src="https://images.pexels.com/photos/16776462/pexels-photo-16776462/free-photo-of-portrait-of-blonde-woman.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=1080&w=1920"
          alt="Editorial portrait"
          className="w-full h-full object-cover object-[60%_15%] md:object-[center_15%]"
        />
        <div className="absolute inset-0 hero-overlay-light" />
        <div className="absolute inset-0 hero-overlay-bottom" />
      </div>

      <div className="absolute left-0 md:-left-32 top-1/4 md:top-1/3 w-[280px] h-[280px] md:w-[480px] md:h-[480px] rounded-full bg-brand-red/10 blur-[100px] md:blur-[120px] pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-6 lg:px-12 w-full pt-24 pb-10 sm:pt-28 sm:pb-20 lg:pt-32 lg:pb-24">
        <div className="max-w-3xl">
          <div className="overline mb-4 sm:mb-6 opacity-0 animate-fade-up text-[10px] sm:text-xs" style={{ animationDelay: "0.1s" }}>
            {t("hero.overline")}
          </div>

          <h1
            data-testid="hero-headline"
            className="headline text-coal-900 text-[2.5rem] leading-[1.05] sm:text-5xl sm:leading-tight lg:text-7xl xl:text-[88px] mb-5 sm:mb-8 opacity-0 animate-fade-up"
            style={{ animationDelay: "0.25s" }}
          >
            {t("hero.line1")}
            <br />
            <span className="italic text-brand-red">{t("hero.line2")}</span>{" "}
            <span className="text-coal-800">{t("hero.line3")}</span>
          </h1>

          <p
            className="text-coal-900 text-base sm:text-lg lg:text-xl leading-relaxed max-w-xl mb-7 sm:mb-10 opacity-0 animate-fade-up font-medium"
            style={{ animationDelay: "0.4s" }}
          >
            {t("hero.subtitlePrefix")}
            <span className="text-brand-red font-semibold">{t("hero.subtitleHighlight")}</span>
            {t("hero.subtitleSuffix")}
          </p>

          <div
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 sm:gap-5 opacity-0 animate-fade-up"
            style={{ animationDelay: "0.55s" }}
          >
            <a
              href="#apply"
              data-testid="hero-apply-btn"
              className="group inline-flex items-center justify-center gap-3 px-8 py-4 sm:px-9 bg-brand-red hover:bg-brand-redBright text-white text-xs uppercase tracking-[0.3em] sm:tracking-[0.32em] font-semibold transition-all duration-500 hover:shadow-[0_0_40px_rgba(179,0,22,0.4)] hover:scale-[1.02]"
            >
              {t("hero.ctaApply")}
              <ArrowRight size={16} className="transition-transform duration-500 group-hover:translate-x-1" />
            </a>
            <a
              href="#earnings"
              data-testid="hero-learn-btn"
              className="text-coal-700 hover:text-coal-900 text-xs uppercase tracking-[0.3em] sm:tracking-[0.32em] font-semibold transition link-underline text-center sm:text-left py-2 sm:py-0"
            >
              {t("hero.ctaEarnings")}
            </a>
          </div>

          <div
            className="mt-10 sm:mt-16 lg:mt-20 grid grid-cols-3 gap-3 sm:gap-6 max-w-2xl opacity-0 animate-fade-up"
            style={{ animationDelay: "0.75s" }}
          >
            {[
              { v: "€500", l: t("hero.statHour") },
              { v: "€20K+", l: t("hero.statMonth") },
              { v: "100%", l: t("hero.statDiscretion") },
            ].map((s) => (
              <div key={s.l} className="border-l border-coal-900/15 pl-3 sm:pl-4">
                <div className="font-serif text-2xl sm:text-3xl lg:text-4xl text-coal-900 leading-tight">{s.v}</div>
                <div className="text-[9px] sm:text-[10px] uppercase tracking-[0.22em] sm:tracking-[0.28em] text-coal-600 mt-1">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 hidden md:flex flex-col items-center gap-2 text-coal-600/70">
        <div className="text-[10px] uppercase tracking-[0.3em]">{t("hero.scroll")}</div>
        <div className="w-px h-12 bg-gradient-to-b from-coal-700/40 to-transparent" />
      </div>
    </section>
  );
}
