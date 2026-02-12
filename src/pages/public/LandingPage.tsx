import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Hero } from '@/sections/landing/Hero';
import { Services } from '@/sections/landing/Services';
import { About } from '@/sections/landing/About';
import { Team } from '@/sections/landing/Team';
import { Testimonials } from '@/sections/landing/Testimonials';
import { Contact } from '@/sections/landing/Contact';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-dark">
      <Navbar />
      <main>
        <Hero />
        <Services />
        <About />
        <Team />
        <Testimonials />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}
