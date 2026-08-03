"use client";

import React from "react";
import { Lock, FileLock2, EyeOff, ShieldHalf } from "lucide-react";
import { useT } from "@/src/contexts/LangContext";

const ICONS = [Lock, EyeOff, FileLock2, ShieldHalf];

export default function Discretion() {
  const { t } = useT();
  return (
    <section
      id="discretion"
      data-testid="discretion-section"
      className="relative section bg-cream-50 border-t border-coal-900/8 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-12 grid lg:grid-cols-2 gap-16 lg:gap-24 items-center">
        <div>
          <div className="overline mb-6">{t("discretion.overline")}</div>
          <h2 className="headline text-4xl sm:text-5xl lg:text-6xl text-coal-900 mb-8">
            {t("discretion.line1")} <span className="italic text-brand-red">{t("discretion.line2")}</span>
          </h2>
          <p className="text-coal-700 text-lg leading-relaxed mb-8">{t("discretion.intro")}</p>
          <div className="flex flex-wrap gap-3">
            {[1, 2, 3, 4].map((n) => (
              <span
                key={n}
                className="px-4 py-2 border border-coal-900/15 text-xs uppercase tracking-[0.2em] text-coal-700"
              >
                {t(`discretion.tag${n}`)}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-coal-900/10">
          {ICONS.map((Icon, i) => (
            <div key={i} className="bg-ivory p-6 sm:p-8 hover:bg-cream-100 transition-colors duration-500">
              <Icon className="text-brand-red mb-5" size={22} strokeWidth={1.5} />
              <h3 className="font-serif text-xl text-coal-900 mb-2">{t(`discretion.p${i + 1}.title`)}</h3>
              <p className="text-coal-700 text-sm leading-relaxed">{t(`discretion.p${i + 1}.text`)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
