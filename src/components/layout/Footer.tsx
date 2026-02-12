import { Link } from 'react-router-dom';
import { Scissors, MapPin, Phone, Mail, Instagram, Facebook, Clock } from 'lucide-react';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-dark-card border-t border-dark-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="flex items-center gap-2">
              <Scissors className="w-8 h-8 text-gold" />
              <span className="font-display text-2xl font-bold text-white">
                Elegance
              </span>
            </Link>
            <p className="text-white/60 text-sm leading-relaxed">
              Tradição e modernidade para o homem que valoriza sua imagem. 
              Mais de 10 anos de excelência em barbearia.
            </p>
            <div className="flex gap-4">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-dark border border-dark-border flex items-center justify-center text-white/60 hover:text-gold hover:border-gold transition-all"
              >
                <Instagram className="w-5 h-5" />
              </a>
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-dark border border-dark-border flex items-center justify-center text-white/60 hover:text-gold hover:border-gold transition-all"
              >
                <Facebook className="w-5 h-5" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-white font-semibold mb-4">Links Rápidos</h3>
            <ul className="space-y-3">
              <li>
                <a href="#services" className="text-white/60 hover:text-gold transition-colors text-sm">
                  Nossos Serviços
                </a>
              </li>
              <li>
                <a href="#about" className="text-white/60 hover:text-gold transition-colors text-sm">
                  Sobre Nós
                </a>
              </li>
              <li>
                <a href="#testimonials" className="text-white/60 hover:text-gold transition-colors text-sm">
                  Depoimentos
                </a>
              </li>
              <li>
                <Link to="/login" className="text-white/60 hover:text-gold transition-colors text-sm">
                  Área do Cliente
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-white font-semibold mb-4">Contato</h3>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-gold flex-shrink-0 mt-0.5" />
                <span className="text-white/60 text-sm">
                  Av. Paulista, 1000<br />
                  São Paulo, SP - 01310-100
                </span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-gold flex-shrink-0" />
                <span className="text-white/60 text-sm">(11) 99999-9999</span>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-gold flex-shrink-0" />
                <span className="text-white/60 text-sm">contato@elegance.com</span>
              </li>
            </ul>
          </div>

          {/* Hours */}
          <div>
            <h3 className="text-white font-semibold mb-4">Horário de Funcionamento</h3>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-gold flex-shrink-0 mt-0.5" />
                <div className="text-white/60 text-sm">
                  <p>Segunda - Sexta: 9h às 20h</p>
                  <p>Sábado: 9h às 18h</p>
                  <p>Domingo: Fechado</p>
                </div>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom */}
        <div className="mt-12 pt-8 border-t border-dark-border flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-white/40 text-sm">
            {currentYear} Retro Barber. Todos os direitos reservados.
          </p>
          <div className="flex gap-6">
            <Link to="/" className="text-white/40 hover:text-gold text-sm transition-colors">
              Termos de Uso
            </Link>
            <Link to="/" className="text-white/40 hover:text-gold text-sm transition-colors">
              Política de Privacidade
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
