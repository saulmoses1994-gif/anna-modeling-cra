"use client";

import React from "react";
import Navbar from "@/src/components/Navbar";
import Hero from "@/src/components/Hero";
import Benefits from "@/src/components/Benefits";
import Earnings from "@/src/components/Earnings";
import Discretion from "@/src/components/Discretion";
import Testimonials from "@/src/components/Testimonials";
import FAQ from "@/src/components/FAQ";
import ApplicationForm from "@/src/components/ApplicationForm";
import Footer from "@/src/components/Footer";
import FloatingContacts from "@/src/components/FloatingContacts";
import MobileStickyCTA from "@/src/components/MobileStickyCTA";

export default function Landing() {
  return (
    <div className="min-h-screen bg-cream-50 text-coal-900" data-testid="landing-page">
      <Navbar />
      <main>
        <Hero />
        <Benefits />
        <Earnings />
        <Discretion />
        <Testimonials />
        <FAQ />
        <ApplicationForm />
      </main>
      <Footer />
      <FloatingContacts />
      <MobileStickyCTA />
    </div>
  );
}
