"use client";

import React from "react";
import { useT } from "@/src/contexts/LangContext";

export default function Footer() {
  const { t } = useT();
  return (
    <footer className="bg-coal-900 text-cream-100 py-16 border-t border-coal-900/10">
      <div className="max-w-7xl mx-auto px-6 lg:px-12">
        <div className="flex flex-col lg:flex-row justify-between items-start gap-12 mb-14">
          <div>
            <div className="flex items-baseline gap-2 mb-5">
              <span className="font-serif text-3xl text-cream-50">Anna</span>
              <span className="font-serif text-3xl text-brand-red italic">Modeling</span>
            </div>
            <p className="text-cream-200/80 text-sm max-w-md leading-relaxed">{t("footer.tagline")}</p>
          </div>

          <div className="grid grid-cols-2 gap-12">
            <div>
              <div className="overline mb-4">{t("footer.explore")}</div>
              <ul className="space-y-3 text-sm text-cream-200/80">
                <li><a href="#vision" className="hover:text-cream-50 link-underline">{t("footer.link.vision")}</a></li>
                <li><a href="#earnings" className="hover:text-cream-50 link-underline">{t("footer.link.earnings")}</a></li>
                <li><a href="#discretion" className="hover:text-cream-50 link-underline">{t("footer.link.discretion")}</a></li>
                <li><a href="#faq" className="hover:text-cream-50 link-underline">{t("footer.link.faq")}</a></li>
              </ul>
            </div>
            <div>
              <div className="overline mb-4">{t("footer.apply")}</div>
              <ul className="space-y-3 text-sm text-cream-200/80">
                <li><a href="#apply" className="hover:text-cream-50 link-underline">{t("footer.link.submit")}</a></li>
                <li><a href="/admin/login" className="hover:text-cream-50 link-underline">{t("footer.link.portal")}</a></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-cream-200/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs text-cream-200/60">
          <div>© {new Date().getFullYear()} Anna Modeling · {t("footer.rights")}</div>
          <div className="flex gap-6 uppercase tracking-[0.25em]">
            <span>{t("footer.germany")}</span>
            <span>{t("footer.since")}</span>
            <span>{t("footer.age")}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
