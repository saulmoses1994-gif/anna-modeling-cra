import React from "react";
import { ShieldCheck, Sparkles, Clock, Plane, Crown, HeartHandshake } from "lucide-react";

const ITEMS = [
  {
    icon: Crown,
    title: "Premium Clientele",
    text: "Vetted gentlemen — executives, diplomats and discerning travelers. Quality over quantity.",
  },
  {
    icon: ShieldCheck,
    title: "Absolute Discretion",
    text: "Encrypted communication, NDA-protected bookings, and a complete privacy shield.",
  },
  {
    icon: Clock,
    title: "Flexible Schedule",
    text: "You choose when, where and with whom. Work part-time, weekends, or full schedule.",
  },
  {
    icon: Plane,
    title: "Travel Opportunities",
    text: "International bookings across Europe and the Middle East. First-class travel included.",
  },
  {
    icon: HeartHandshake,
    title: "Genuine Support",
    text: "24/7 dedicated coordinator, security protocols and a trusted female-led team.",
  },
  {
    icon: Sparkles,
    title: "Career Coaching",
    text: "Professional photoshoots, styling, etiquette training and personal brand development.",
  },
];

export default function Benefits() {
  return (
    <section
      id="vision"
      data-testid="benefits-section"
      className="relative section bg-ink-900"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-12">
        <div className="grid lg:grid-cols-[1fr_1.4fr] gap-16 lg:gap-24 items-start mb-20">
          <div>
            <div className="overline mb-6">A New Standard</div>
            <h2 className="headline text-4xl sm:text-5xl lg:text-6xl text-white mb-8">
              Built for the women who refuse to settle for less.
            </h2>
            <div className="divider" />
          </div>
          <p className="text-white/65 text-lg leading-relaxed font-light">
            Anna Models was founded by women, for women. We believe in dignity,
            autonomy and excellence. Our promise: <span className="text-white">no exposure, no
            obligation, no compromise</span>. You decide the pace, we provide the
            infrastructure — security, clients, logistics and unwavering support.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-white/5">
          {ITEMS.map((it, i) => (
            <div
              key={it.title}
              data-testid={`benefit-card-${i}`}
              className="group bg-ink-900 hover:bg-ink-800 p-10 transition-all duration-500 relative overflow-hidden"
            >
              <div className="absolute -top-20 -right-20 w-40 h-40 rounded-full bg-brand-red/10 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
              <div className="relative">
                <div className="w-12 h-12 flex items-center justify-center border border-brand-red/30 text-brand-red mb-6 group-hover:bg-brand-red/10 transition-colors">
                  <it.icon size={20} strokeWidth={1.4} />
                </div>
                <h3 className="font-serif text-2xl text-white mb-3">{it.title}</h3>
                <p className="text-white/55 text-sm leading-relaxed">{it.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
