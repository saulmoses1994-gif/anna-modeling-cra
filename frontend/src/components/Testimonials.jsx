import React from "react";
import { Quote } from "lucide-react";

const TESTIMONIALS = [
  {
    initial: "L.",
    age: 26,
    city: "München",
    text:
      "I came from a finance background looking for something more flexible. Six months in I've cleared more than my old yearly salary — and the team treats me like family.",
  },
  {
    initial: "S.",
    age: 24,
    city: "Berlin",
    text:
      "What sets Anna apart is the respect. Clients are vetted, drivers are professional, and I can say no to any booking with zero pushback.",
  },
  {
    initial: "M.",
    age: 29,
    city: "Frankfurt",
    text:
      "I travel internationally most weeks now. First class flights, suites, allowance for wardrobe — it stopped feeling like work a long time ago.",
  },
];

export default function Testimonials() {
  return (
    <section
      id="voices"
      data-testid="testimonials-section"
      className="relative section overflow-hidden"
    >
      <div className="absolute inset-0">
        <img
          src="https://images.unsplash.com/photo-1768400595620-fc620f445b97?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NTZ8MHwxfHNlYXJjaHwyfHxjaGFtcGFnbmUlMjBnbGFzcyUyMGRhcmslMjBtb29keXxlbnwwfHx8fDE3Nzg1MzEyODV8MA&ixlib=rb-4.1.0&q=85"
          alt=""
          className="w-full h-full object-cover opacity-15"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-ink-900 via-ink-900/95 to-ink-900" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-12">
        <div className="max-w-2xl mb-16">
          <div className="overline mb-6">Voices From Within</div>
          <h2 className="headline text-4xl sm:text-5xl lg:text-6xl text-white">
            Real women.
            <br />
            <span className="italic text-brand-red">Real lives.</span>
          </h2>
        </div>

        <div className="grid lg:grid-cols-3 gap-6 lg:gap-8">
          {TESTIMONIALS.map((t, i) => (
            <figure
              key={i}
              data-testid={`testimonial-${i}`}
              className="relative p-10 bg-ink-800/40 backdrop-blur-md border border-white/8 flex flex-col"
            >
              <Quote className="text-brand-red/60 mb-6" size={28} strokeWidth={1.2} />
              <blockquote className="font-serif text-xl lg:text-2xl text-white/90 leading-snug italic mb-8 flex-1">
                "{t.text}"
              </blockquote>
              <div className="flex items-center gap-4 pt-6 border-t border-white/10">
                <div className="w-10 h-10 rounded-full bg-brand-wine/40 border border-brand-red/30 flex items-center justify-center text-brand-red font-serif text-lg">
                  {t.initial}
                </div>
                <div>
                  <div className="text-sm text-white">Anonymous · {t.age}</div>
                  <div className="text-xs text-white/40 uppercase tracking-[0.2em]">{t.city}</div>
                </div>
              </div>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
