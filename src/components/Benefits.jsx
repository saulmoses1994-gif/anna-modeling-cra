"use client";

import React from "react";
import { ShieldCheck, Sparkles, Clock, Plane, Crown, HeartHandshake } from "lucide-react";
import { useT } from "@/src/contexts/LangContext";

const ICONS = [Crown, ShieldCheck, Clock, Plane, HeartHandshake, Sparkles];

export default function Benefits() {
  const { t } = useT();
  return (
    <section id="vision" data-testid="benefits-section" className="relative section bg-cream-50 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 lg:px-12">
        <div className="grid lg:grid-cols-[1fr_1.4fr] gap-16 lg:gap-24 items-start mb-20">
          <div>
            <div className="overline mb-6">{t("benefits.overline")}</div>
            <h2 className="headline text-4xl sm:text-5xl lg:text-6xl text-coal-900 mb-8">
              {t("benefits.headline")}
            </h2>
            <div className="divider" />
          </div>
          <p
            className="text-coal-700 text-lg leading-relaxed font-light"
            dangerouslySetInnerHTML={{ __html: t("benefits.intro") }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-coal-900/10">
          {ICONS.map((Icon, i) => (
            <div
              key={i}
              data-testid={`benefit-card-${i}`}
              className="group bg-ivory hover:bg-cream-100 p-6 sm:p-8 lg:p-10 transition-all duration-500 relative overflow-hidden"
            >
              <div className="absolute -top-20 -right-20 w-40 h-40 rounded-full bg-brand-red/8 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
              <div className="relative">
                <div className="w-12 h-12 flex items-center justify-center border border-brand-red/40 text-brand-red mb-6 group-hover:bg-brand-red/8 transition-colors">
                  <Icon size={20} strokeWidth={1.4} />
                </div>
                <h3 className="font-serif text-2xl text-coal-900 mb-3">{t(`benefits.${i + 1}.title`)}</h3>
                <p className="text-coal-700 text-sm leading-relaxed">{t(`benefits.${i + 1}.text`)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
