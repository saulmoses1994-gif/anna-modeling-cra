"use client";

import React from "react";
import { Quote } from "lucide-react";
import { useT } from "@/src/contexts/LangContext";

const META = [
  { initial: "L.", age: 26, city: "München" },
  { initial: "S.", age: 24, city: "Berlin" },
  { initial: "M.", age: 29, city: "Frankfurt" },
];

export default function Testimonials() {
  const { t } = useT();
  return (
    <section id="voices" data-testid="testimonials-section" className="relative section overflow-hidden bg-cream-100">
      <div className="absolute inset-0 opacity-10">
        <img
          src="https://images.unsplash.com/photo-1768400595620-fc620f445b97?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NTZ8MHwxfHNlYXJjaHwyfHxjaGFtcGFnbmUlMjBnbGFzcyUyMGRhcmslMjBtb29keXxlbnwwfHx8fDE3Nzg1MzEyODV8MA&ixlib=rb-4.1.0&q=85"
          alt=""
          className="w-full h-full object-cover mix-blend-multiply"
        />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-12">
        <div className="max-w-2xl mb-16">
          <div className="overline mb-6">{t("voices.overline")}</div>
          <h2 className="headline text-4xl sm:text-5xl lg:text-6xl text-coal-900">
            {t("voices.line1")}
            <br />
            <span className="italic text-brand-red">{t("voices.line2")}</span>
          </h2>
        </div>

        <div className="grid lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
          {META.map((m, i) => (
            <figure
              key={i}
              data-testid={`testimonial-${i}`}
              className="relative p-6 sm:p-8 lg:p-10 bg-ivory border border-coal-900/8 flex flex-col shadow-sm hover:shadow-md transition-shadow duration-500"
            >
              <Quote className="text-brand-red/60 mb-6" size={28} strokeWidth={1.2} />
              <blockquote className="font-serif text-lg sm:text-xl lg:text-2xl text-coal-900 leading-snug italic mb-6 sm:mb-8 flex-1">
                &ldquo;{t(`voices.t${i + 1}.text`)}&rdquo;
              </blockquote>
              <div className="flex items-center gap-4 pt-6 border-t border-coal-900/10">
                <div className="w-10 h-10 rounded-full bg-brand-red/10 border border-brand-red/30 flex items-center justify-center text-brand-red font-serif text-lg">
                  {m.initial}
                </div>
                <div>
                  <div className="text-sm text-coal-900">{t("voices.anonymous")} · {m.age}</div>
                  <div className="text-xs text-coal-600 uppercase tracking-[0.2em]">{m.city}</div>
                </div>
              </div>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
