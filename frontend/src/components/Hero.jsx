import React from "react";
import { ArrowRight } from "lucide-react";

export default function Hero() {
  return (
    <section
      id="top"
      data-testid="hero-section"
      className="relative min-h-screen w-full overflow-hidden flex items-center"
    >
      {/* Background image */}
      <div className="absolute inset-0">
        <img
          src="https://images.pexels.com/photos/16776462/pexels-photo-16776462/free-photo-of-portrait-of-blonde-woman.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=1080&w=1920"
          alt="Editorial portrait"
          className="w-full h-full object-cover object-[center_15%]"
        />
        <div className="absolute inset-0 hero-overlay" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black" />
      </div>

      {/* Subtle red glow */}
      <div className="absolute -left-32 top-1/3 w-[480px] h-[480px] rounded-full bg-brand-red/20 blur-[120px] pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-12 w-full pt-28 pb-20 lg:pt-32 lg:pb-24">
        <div className="max-w-3xl">
          <div className="overline mb-6 opacity-0 animate-fade-up" style={{ animationDelay: "0.1s" }}>
            Now Casting · Germany · 2026
          </div>

          <h1
            data-testid="hero-headline"
            className="headline text-white text-5xl sm:text-6xl lg:text-7xl xl:text-[88px] mb-8 opacity-0 animate-fade-up"
            style={{ animationDelay: "0.25s" }}
          >
            Elevate Your
            <br />
            <span className="italic text-brand-red">Lifestyle.</span>{" "}
            <span className="text-white/90">On Your Terms.</span>
          </h1>

          <p
            className="text-white/70 text-lg sm:text-xl leading-relaxed max-w-xl mb-10 opacity-0 animate-fade-up"
            style={{ animationDelay: "0.4s" }}
          >
            Anna Models is a private, Germany-based agency representing
            exceptional women. Earn up to <span className="text-white font-medium">€20,000 per month</span> with
            absolute discretion and premium clientele.
          </p>

          <div
            className="flex flex-col sm:flex-row items-start sm:items-center gap-5 opacity-0 animate-fade-up"
            style={{ animationDelay: "0.55s" }}
          >
            <a
              href="#apply"
              data-testid="hero-apply-btn"
              className="group inline-flex items-center gap-3 px-9 py-4 bg-brand-red hover:bg-[#ED1C24] text-white text-xs uppercase tracking-[0.32em] font-semibold transition-all duration-500 hover:shadow-[0_0_40px_rgba(217,22,39,0.55)] hover:scale-[1.02]"
            >
              Begin Application
              <ArrowRight
                size={16}
                className="transition-transform duration-500 group-hover:translate-x-1"
              />
            </a>
            <a
              href="#earnings"
              data-testid="hero-learn-btn"
              className="text-white/70 hover:text-white text-xs uppercase tracking-[0.32em] font-semibold transition link-underline"
            >
              See Earnings
            </a>
          </div>

          {/* Stat strip */}
          <div
            className="mt-20 grid grid-cols-3 gap-6 max-w-2xl opacity-0 animate-fade-up"
            style={{ animationDelay: "0.75s" }}
          >
            {[
              { v: "€500", l: "Per Hour" },
              { v: "€20K+", l: "Per Month" },
              { v: "100%", l: "Discretion" },
            ].map((s) => (
              <div key={s.l} className="border-l border-white/15 pl-4">
                <div className="font-serif text-3xl sm:text-4xl text-white">
                  {s.v}
                </div>
                <div className="text-[10px] uppercase tracking-[0.28em] text-white/50 mt-1">
                  {s.l}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Scroll indicator */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 hidden md:flex flex-col items-center gap-2 text-white/40">
        <div className="text-[10px] uppercase tracking-[0.3em]">Scroll</div>
        <div className="w-px h-12 bg-gradient-to-b from-white/50 to-transparent" />
      </div>
    </section>
  );
}
