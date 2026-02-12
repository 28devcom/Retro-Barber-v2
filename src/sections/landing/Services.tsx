import { motion } from 'framer-motion';
import { useInView } from 'framer-motion';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Scissors, Sparkles, Crown, Droplets, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDataStore } from '@/store/dataStore';

const iconMap: Record<string, React.ElementType> = {
  corte: Scissors,
  barba: Sparkles,
  combo: Crown,
  tratamento: Droplets,
  default: Star,
};

export function Services() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-100px' });
  const { services } = useDataStore();

  return (
    <section id="services" className="py-24 bg-dark">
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
            Nossos Serviços
          </span>
          <h2 className="font-display text-4xl sm:text-5xl font-bold text-white mt-3">
            Experiências Pensadas para Você
          </h2>
          <p className="text-white/60 mt-4 max-w-2xl mx-auto">
            Cada serviço é uma jornada de cuidado e atenção aos detalhes. 
            Escolha o que melhor se adapta às suas necessidades.
          </p>
        </motion.div>

        {/* Services Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((service, index) => {
            const Icon = iconMap[service.category] || iconMap.default;
            
            return (
              <motion.div
                key={service.id}
                initial={{ opacity: 0, y: 30 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                className="group relative bg-dark-card border border-dark-border rounded-xl overflow-hidden card-hover"
              >
                {/* Image */}
                <div className="relative h-48 overflow-hidden">
                  <img
                    src={service.image}
                    alt={service.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-dark-card to-transparent" />
                  
                  {/* Duration Badge */}
                  <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-dark/80 backdrop-blur-sm text-white text-xs font-medium">
                    {service.duration} min
                  </div>
                </div>

                {/* Content */}
                <div className="p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-gold/10 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-gold" />
                    </div>
                    <h3 className="text-xl font-semibold text-white">{service.name}</h3>
                  </div>
                  
                  <p className="text-white/60 text-sm mb-4 line-clamp-2">
                    {service.description}
                  </p>

                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-gold text-2xl font-bold">
                        R$ {service.price}
                      </span>
                    </div>
                    <Link to="/register">
                      <Button 
                        size="sm" 
                        className="bg-gold text-dark hover:bg-gold-light"
                      >
                        Agendar
                      </Button>
                    </Link>
                  </div>
                </div>

                {/* Hover Border Effect */}
                <div className="absolute inset-0 rounded-xl border-2 border-gold/0 group-hover:border-gold/50 transition-colors duration-300 pointer-events-none" />
              </motion.div>
            );
          })}
        </div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="text-center mt-12"
        >
          <Link to="/register">
            <Button 
              variant="outline" 
              size="lg"
              className="border-gold text-gold hover:bg-gold hover:text-dark"
            >
              Ver Todos os Serviços
            </Button>
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
