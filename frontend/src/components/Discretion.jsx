import React from "react";
import { Lock, FileLock2, EyeOff, ShieldHalf } from "lucide-react";

const POINTS = [
  {
    icon: Lock,
    title: "End-to-End Encryption",
    text: "All client communication runs through encrypted, ephemeral channels.",
  },
  {
    icon: EyeOff,
    title: "Identity Protection",
    text: "Your real name, address and personal social profiles are never shared.",
  },
  {
    icon: FileLock2,
    title: "Mandatory NDAs",
    text: "Every client signs a binding non-disclosure agreement before introductions.",
  },
  {
    icon: ShieldHalf,
    title: "Security First",
    text: "Comprehensive client vetting, ID verification and on-call security team.",
  },
];

export default function Discretion() {
  return (
    <section
      id="discretion"
      data-testid="discretion-section"
      className="relative section bg-cream-50 border-t border-coal-900/8"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-12 grid lg:grid-cols-2 gap-16 lg:gap-24 items-center">
        <div>
          <div className="overline mb-6">Privacy & Safety</div>
          <h2 className="headline text-4xl sm:text-5xl lg:text-6xl text-coal-900 mb-8">
            Your name belongs <span className="italic text-brand-red">only to you.</span>
          </h2>
          <p className="text-coal-700 text-lg leading-relaxed mb-8">
            We have spent years building the most discreet operational model in the
            industry. Nothing about your work with Anna Models is ever exposed
            online, geo-tagged, or stored beyond what regulation strictly requires.
          </p>
          <div className="flex flex-wrap gap-3">
            {["GDPR compliant", "No social media presence required", "Verified bookings only", "Optional ID"].map(
              (tag) => (
                <span
                  key={tag}
                  className="px-4 py-2 border border-coal-900/15 text-xs uppercase tracking-[0.2em] text-coal-700"
                >
                  {tag}
                </span>
              ),
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-coal-900/10">
          {POINTS.map((p) => (
            <div key={p.title} className="bg-ivory p-6 sm:p-8 hover:bg-cream-100 transition-colors duration-500">
              <p.icon className="text-brand-red mb-5" size={22} strokeWidth={1.5} />
              <h3 className="font-serif text-xl text-coal-900 mb-2">{p.title}</h3>
              <p className="text-coal-700 text-sm leading-relaxed">{p.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
