import React from "react";

export default function Footer() {
  return (
    <footer className="bg-coal-900 text-cream-100 py-16 border-t border-coal-900/10">
      <div className="max-w-7xl mx-auto px-6 lg:px-12">
        <div className="flex flex-col lg:flex-row justify-between items-start gap-12 mb-14">
          <div>
            <div className="flex items-baseline gap-2 mb-5">
              <span className="font-serif text-3xl text-cream-50">Anna</span>
              <span className="font-serif text-3xl text-brand-red italic">Models</span>
            </div>
            <p className="text-cream-200/80 text-sm max-w-md leading-relaxed">
              A discreet, women-led recruitment agency representing exceptional companions
              across Germany. Operating with the highest standards of safety and privacy.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-12">
            <div>
              <div className="overline mb-4">Explore</div>
              <ul className="space-y-3 text-sm text-cream-200/80">
                <li><a href="#vision" className="hover:text-cream-50 link-underline">Our Vision</a></li>
                <li><a href="#earnings" className="hover:text-cream-50 link-underline">Compensation</a></li>
                <li><a href="#discretion" className="hover:text-cream-50 link-underline">Discretion</a></li>
                <li><a href="#faq" className="hover:text-cream-50 link-underline">FAQ</a></li>
              </ul>
            </div>
            <div>
              <div className="overline mb-4">Apply</div>
              <ul className="space-y-3 text-sm text-cream-200/80">
                <li><a href="#apply" className="hover:text-cream-50 link-underline">Submit Application</a></li>
                <li><a href="/admin/login" className="hover:text-cream-50 link-underline">Agency Portal</a></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-cream-200/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs text-cream-200/60">
          <div>© {new Date().getFullYear()} Anna Models · All rights reserved</div>
          <div className="flex gap-6 uppercase tracking-[0.25em]">
            <span>Germany</span>
            <span>Established 2019</span>
            <span>18+ Only</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
