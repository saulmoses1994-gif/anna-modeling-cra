"use client";

import React from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useT } from "@/src/contexts/LangContext";

export default function FAQ() {
  const { t } = useT();
  const ITEMS = [1, 2, 3, 4, 5, 6, 7];

  return (
    <section id="faq" data-testid="faq-section" className="section bg-cream-50 border-t border-coal-900/8 overflow-hidden">
      <div className="max-w-5xl mx-auto px-6 lg:px-12">
        <div className="mb-16 max-w-2xl">
          <div className="overline mb-6">{t("faq.overline")}</div>
          <h2 className="headline text-4xl sm:text-5xl lg:text-6xl text-coal-900">
            {t("faq.line1")} <span className="italic text-brand-red">{t("faq.line2")}</span>
          </h2>
        </div>

        <Accordion type="single" collapsible className="w-full">
          {ITEMS.map((n, i) => (
            <AccordionItem
              key={n}
              value={`item-${i}`}
              className="border-b border-coal-900/12"
              data-testid={`faq-item-${i}`}
            >
              <AccordionTrigger className="text-left font-serif text-xl lg:text-2xl text-coal-900 hover:text-brand-red hover:no-underline py-7">
                {t(`faq.q${n}`)}
              </AccordionTrigger>
              <AccordionContent className="text-coal-700 text-base leading-relaxed pb-8 pr-8">
                {t(`faq.a${n}`)}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
