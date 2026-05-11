import React from "react";
import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import Benefits from "../components/Benefits";
import Earnings from "../components/Earnings";
import Discretion from "../components/Discretion";
import Testimonials from "../components/Testimonials";
import FAQ from "../components/FAQ";
import ApplicationForm from "../components/ApplicationForm";
import Footer from "../components/Footer";
import FloatingContacts from "../components/FloatingContacts";
import MobileStickyCTA from "../components/MobileStickyCTA";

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
