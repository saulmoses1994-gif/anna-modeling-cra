import React from "react";
import { TrendingUp } from "lucide-react";

const TIERS = [
  {
    label: "Hourly Engagement",
    value: "€500",
    sub: "per hour",
    detail: "Standard rate for evening engagements within Germany.",
  },
  {
    label: "Overnight",
    value: "€3,500",
    sub: "per booking",
    detail: "Dinner, social events and overnight companionship.",
  },
  {
    label: "Travel & Weekly",
    value: "€20,000+",
    sub: "per month",
    detail: "Top earners with consistent bookings & international travel.",
  },
];

export default function Earnings() {
  return (
    <section
      id="earnings"
      data-testid="earnings-section"
      className="relative section overflow-hidden bg-sand"
    >
      <div className="absolute inset-0 z-0 opacity-30">
        <img
          src="https://images.unsplash.com/photo-1723516908282-b3c795e9416a?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1Nzd8MHwxfHNlYXJjaHw0fHxsdXh1cnklMjBob3RlbCUyMGxvYmJ5JTIwZGFya3xlbnwwfHx8fDE3Nzg1MzEyODV8MA&ixlib=rb-4.1.0&q=85"
          alt=""
          className="w-full h-full object-cover mix-blend-multiply"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-sand via-sand/85 to-sand/40" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-12">
        <div className="max-w-3xl mb-20">
          <div className="overline mb-6 flex items-center gap-3">
            <TrendingUp size={14} /> Compensation
          </div>
          <h2 className="headline text-4xl sm:text-5xl lg:text-6xl text-coal-900 mb-6">
            Earn what you are
            <br />
            <span className="italic text-brand-red">truly worth.</span>
          </h2>
          <p className="text-coal-700 text-lg leading-relaxed max-w-2xl">
            Transparent rates. Weekly payouts in cash or wire transfer. No
            hidden fees, no deductions for marketing or platform usage.
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
          {TIERS.map((t, i) => (
            <div
              key={t.label}
              data-testid={`earnings-card-${i}`}
              className={`relative p-6 sm:p-8 lg:p-10 border transition-all duration-500 hover:-translate-y-1 ${
                i === 2
                  ? "bg-coal-900 text-cream-50 border-brand-red/40 lg:scale-[1.04] shadow-2xl"
                  : "bg-ivory border-coal-900/10 hover:border-brand-red/40 hover:shadow-xl"
              }`}
            >
              {i === 2 && (
                <div className="absolute -top-3 left-6 sm:left-10 px-3 py-1 bg-brand-red text-white text-[10px] uppercase tracking-[0.3em] font-semibold">
                  Top Tier
                </div>
              )}
              <div className={`text-[10px] uppercase tracking-[0.3em] mb-4 sm:mb-6 ${i === 2 ? "text-cream-200" : "text-coal-600"}`}>
                {t.label}
              </div>
              <div className="flex items-baseline gap-2 mb-3">
                <span className={`font-serif text-5xl sm:text-6xl ${i === 2 ? "text-cream-50" : "text-coal-900"}`}>{t.value}</span>
              </div>
              <div className="text-brand-red text-xs uppercase tracking-[0.25em] mb-4 sm:mb-6">{t.sub}</div>
              <div className={`h-px w-12 mb-4 sm:mb-6 ${i === 2 ? "bg-cream-200/30" : "bg-coal-900/15"}`} />
              <p className={`text-sm leading-relaxed ${i === 2 ? "text-cream-100" : "text-coal-700"}`}>{t.detail}</p>
            </div>
          ))}
        </div>

        <div className="mt-16 flex flex-wrap items-center gap-x-12 gap-y-4 text-sm text-coal-700">
          <div className="flex items-center gap-2">
            <span className="w-1 h-1 bg-brand-red rounded-full" /> Weekly payouts
          </div>
          <div className="flex items-center gap-2">
            <span className="w-1 h-1 bg-brand-red rounded-full" /> Cash or SEPA wire
          </div>
          <div className="flex items-center gap-2">
            <span className="w-1 h-1 bg-brand-red rounded-full" /> Travel fully covered
          </div>
          <div className="flex items-center gap-2">
            <span className="w-1 h-1 bg-brand-red rounded-full" /> Generous gifting culture
          </div>
        </div>
      </div>
    </section>
  );
}
