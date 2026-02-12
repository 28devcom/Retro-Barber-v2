import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Star, Instagram } from 'lucide-react';
import { useDataStore } from '@/store/dataStore';

export function Team() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-100px' });
  const { barbers } = useDataStore();

  return (
    <section className="py-24 bg-dark">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <span className="text-gold text-sm font-semibold uppercase tracking-wider">
            Nossa Equipe
          </span>
          <h2 className="font-display text-4xl sm:text-5xl font-bold text-white mt-3">
            Os Mestres da Arte
          </h2>
          <p className="text-white/60 mt-4 max-w-2xl mx-auto">
            Conheça nossos barbeiros, verdadeiros artistas dedicados a transformar 
            sua experiência em algo único.
          </p>
        </motion.div>

        {/* Team Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {barbers.map((barber, index) => (
            <motion.div
              key={barber.id}
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="group relative"
            >
              <div className="relative bg-dark-card border border-dark-border rounded-xl overflow-hidden card-hover">
                {/* Image */}
                <div className="relative h-64 overflow-hidden">
                  <img
                    src={barber.avatar}
                    alt={barber.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-dark-card via-transparent to-transparent" />
                  
                  {/* Social Link */}
                  <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                    <a
                      href="https://instagram.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 rounded-full bg-dark/80 backdrop-blur-sm flex items-center justify-center text-white hover:text-gold transition-colors"
                    >
                      <Instagram className="w-5 h-5" />
                    </a>
                  </div>
                </div>

                {/* Content */}
                <div className="p-5">
                  <h3 className="text-lg font-semibold text-white">{barber.name}</h3>
                  
                  {/* Specialties */}
                  <div className="flex flex-wrap gap-1 mt-2">
                    {barber.specialties.slice(0, 2).map((specialty) => (
                      <span
                        key={specialty}
                        className="px-2 py-0.5 rounded-full bg-gold/10 text-gold text-xs"
                      >
                        {specialty}
                      </span>
                    ))}
                  </div>

                  {/* Rating */}
                  <div className="flex items-center gap-2 mt-3">
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4 text-gold fill-gold" />
                      <span className="text-white font-medium">{barber.rating}</span>
                    </div>
                    <span className="text-white/40 text-sm">
                      ({barber.totalReviews} avaliações)
                    </span>
                  </div>

                  {/* Experience */}
                  <p className="text-white/50 text-sm mt-2">
                    {barber.experienceYears} anos de experiência
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
