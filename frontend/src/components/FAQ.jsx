import React from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "./ui/accordion";

const FAQS = [
  {
    q: "Who can apply?",
    a: "Women aged 18 and older, based anywhere in Germany or willing to relocate. We welcome candidates of all backgrounds — what matters most is presence, intelligence and discretion.",
  },
  {
    q: "Do I need prior experience?",
    a: "Not at all. Many of our most successful models started without any experience. We provide complete onboarding: etiquette, photography, security protocols, and a dedicated mentor.",
  },
  {
    q: "How are clients vetted?",
    a: "Every prospective client goes through identity verification, financial screening and signs a binding NDA. You receive a complete profile and can decline any booking with zero consequence.",
  },
  {
    q: "Can I keep my day job?",
    a: "Absolutely. The majority of our models work part-time and choose their schedule. You can accept as few as one booking per week or work full-time — entirely your decision.",
  },
  {
    q: "What about privacy?",
    a: "Your real name, photos and personal details never leave our encrypted internal system. You work under a stage name. Clients only ever receive curated press-style photos.",
  },
  {
    q: "How and when do I get paid?",
    a: "Weekly payouts in cash or by SEPA transfer. There are no agency fees deducted from your bookings — clients pay an agency fee separately on top of your rate.",
  },
  {
    q: "How long does the application take?",
    a: "Most applications receive a response within 24–48 hours. After a brief video call we organise a complimentary professional photoshoot in your city.",
  },
];

export default function FAQ() {
  return (
    <section id="faq" data-testid="faq-section" className="section bg-cream-50 border-t border-coal-900/8">
      <div className="max-w-5xl mx-auto px-6 lg:px-12">
        <div className="mb-16 max-w-2xl">
          <div className="overline mb-6">Common Questions</div>
          <h2 className="headline text-4xl sm:text-5xl lg:text-6xl text-coal-900">
            Everything you wonder, <span className="italic text-brand-red">answered.</span>
          </h2>
        </div>

        <Accordion type="single" collapsible className="w-full">
          {FAQS.map((f, i) => (
            <AccordionItem
              key={i}
              value={`item-${i}`}
              className="border-b border-coal-900/12"
              data-testid={`faq-item-${i}`}
            >
              <AccordionTrigger className="text-left font-serif text-xl lg:text-2xl text-coal-900 hover:text-brand-red hover:no-underline py-7">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="text-coal-700 text-base leading-relaxed pb-8 pr-8">
                {f.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
