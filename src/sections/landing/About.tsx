import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Award, Users, Clock, TrendingUp } from 'lucide-react';

const stats = [
  { icon: Clock, value: '10+', label: 'Anos de Experiência' },
  { icon: Users, value: '5000+', label: 'Clientes Atendidos' },
  { icon: Award, value: '5', label: 'Barbeiros Experts' },
  { icon: TrendingUp, value: '4.9', label: 'Avaliação Média' },
];

export function About() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-100px' });

  return (
    <section id="about" className="py-24 bg-dark-card">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Image */}
          <motion.div
            ref={ref}
            initial={{ opacity: 0, x: -50 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.6 }}
            className="relative"
          >
            <div className="relative rounded-2xl overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=800&q=80"
                alt="Interior da Retro Barber"
                className="w-full h-[500px] object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-dark/50 to-transparent" />
            </div>
            
            {/* Floating Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="absolute -bottom-6 -right-6 bg-dark-card border border-dark-border rounded-xl p-6 shadow-xl"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-gold/10 flex items-center justify-center">
                  <Award className="w-6 h-6 text-gold" />
                </div>
                <div>
                  <p className="text-gold font-bold text-2xl">Desde 2014</p>
                  <p className="text-white/60 text-sm">Tradição em cada corte</p>
                </div>
              </div>
            </motion.div>
          </motion.div>

          {/* Content */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="space-y-6"
          >
            <span className="text-gold text-sm font-semibold uppercase tracking-wider">
              Sobre Nós
            </span>
            
            <h2 className="font-display text-4xl sm:text-5xl font-bold text-white">
              Tradição que
              <span className="text-gradient block">Transcende</span>
            </h2>
            
            <div className="space-y-4 text-white/70 leading-relaxed">
              <p>
                A Retro Barber nasceu em 2014 com uma missão clara: oferecer uma experiência 
                de barbearia que combina tradição e modernidade. Nossos barbeiros são verdadeiros 
                artistas, dedicados a transformar cada visita em um momento de cuidado e relaxamento.
              </p>
              <p>
                Acreditamos que um bom corte vai além da aparência - é sobre confiança, 
                autoestima e o prazer de se sentir bem. Por isso, selecionamos os melhores 
                produtos e investimos constantemente na capacitação da nossa equipe.
              </p>
              <p>
                Nosso ambiente foi cuidadosamente projetado para proporcionar conforto e 
                sofisticação. Aqui, você encontra não apenas um serviço de qualidade, mas 
                um espaço para desconectar do dia a dia e cuidar de si.
              </p>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-4 pt-6">
              {stats.map((stat, index) => {
                const Icon = stat.icon;
                return (
                  <motion.div
                    key={stat.label}
                    initial={{ opacity: 0, y: 20 }}
                    animate={isInView ? { opacity: 1, y: 0 } : {}}
                    transition={{ duration: 0.5, delay: 0.4 + index * 0.1 }}
                    className="bg-dark border border-dark-border rounded-lg p-4"
                  >
                    <Icon className="w-6 h-6 text-gold mb-2" />
                    <p className="text-2xl font-bold text-white">{stat.value}</p>
                    <p className="text-white/50 text-sm">{stat.label}</p>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
