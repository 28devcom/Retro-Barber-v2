import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Calendar,
  CalendarDays,
  User,
  Gift,
  Scissors,
  Users,
  Wallet,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Zap,
  DollarSign,
  Percent,
  Clock,
  Brain,
  MessageSquare,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuthStore } from '@/store/authStore';
import { useAIAssistantStore } from '@/store/aiAssistantStore';
import { Button } from '@/components/ui/button';

interface SidebarProps {
  type: 'client' | 'admin';
}

const clientMenuItems = [
  { name: 'Dashboard', icon: LayoutDashboard, href: '/client/dashboard' },
  { name: 'Agendar', icon: Calendar, href: '/client/schedule' },
  { name: 'Meus Agendamentos', icon: CalendarDays, href: '/client/appointments' },
  { name: 'Meu Perfil', icon: User, href: '/client/profile' },
  { name: 'Fidelidade', icon: Gift, href: '/client/loyalty' },
];

const adminMenuItems = [
  { name: 'Dashboard', icon: LayoutDashboard, href: '/admin/dashboard' },
  { name: 'Modo Balcão', icon: Zap, href: '/admin/counter' },
  { name: 'Caixa', icon: DollarSign, href: '/admin/cash-register' },
  { name: 'Agendamentos', icon: CalendarDays, href: '/admin/appointments' },
  { name: 'Lista de Espera', icon: Clock, href: '/admin/waitlist', badge: 'waitlist' },
  { name: 'Barbeiros', icon: Scissors, href: '/admin/barbers' },
  { name: 'Serviços', icon: Settings, href: '/admin/services' },
  { name: 'Clientes', icon: Users, href: '/admin/clients' },
  { name: 'Comissões', icon: Percent, href: '/admin/commissions' },
  { name: 'Financeiro', icon: Wallet, href: '/admin/finance' },
  { name: 'Conversas IA', icon: MessageSquare, href: '/admin/ai-conversations' },
  { name: 'Assistente AI', icon: Brain, href: '/admin/ai-config' },
];

export function Sidebar({ type }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [waitlistCount, setWaitlistCount] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, user } = useAuthStore();
  const { waitlistEntries, fetchWaitlistEntries } = useAIAssistantStore();

  // Fetch waitlist count for admin sidebar
  useEffect(() => {
    if (type === 'admin') {
      fetchWaitlistEntries('waiting');
    }
  }, [type, fetchWaitlistEntries]);
  
  useEffect(() => {
    setWaitlistCount(waitlistEntries.filter(e => e.status === 'waiting').length);
  }, [waitlistEntries]);

  const menuItems = type === 'client' ? clientMenuItems : adminMenuItems;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <motion.aside
      initial={{ x: -250 }}
      animate={{ x: 0 }}
      transition={{ duration: 0.3 }}
      className={`fixed left-0 top-0 h-screen bg-dark-card border-r border-dark-border z-40 transition-all duration-300 ${
        isCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className="h-20 flex items-center justify-center border-b border-dark-border px-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-gold/10 flex items-center justify-center flex-shrink-0">
              <Scissors className="w-6 h-6 text-gold" />
            </div>
            {!isCollapsed && (
              <span className="font-display text-xl font-bold text-white">
                Elegance
              </span>
            )}
          </Link>
        </div>

        {/* User Info */}
        {!isCollapsed && (
          <div className="p-4 border-b border-dark-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gold/20 flex items-center justify-center">
                <User className="w-5 h-5 text-gold" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white font-medium text-sm truncate">{user?.name}</p>
                <p className="text-white/50 text-xs capitalize">{type === 'admin' ? 'Administrador' : 'Cliente'}</p>
              </div>
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {menuItems.map((item) => {
            const isActive = location.pathname === item.href;
            const Icon = item.icon;

            return (
              <Link
                key={item.name}
                to={item.href}
                className={`flex items-center gap-3 px-3 py-3 rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-gold/10 text-gold border border-gold/30'
                    : 'text-white/70 hover:bg-dark hover:text-white'
                }`}
                title={isCollapsed ? item.name : undefined}
              >
                <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-gold' : ''}`} />
                {!isCollapsed && (
                  <span className="text-sm font-medium flex-1">{item.name}</span>
                )}
                {!isCollapsed && (item as any).badge === 'waitlist' && waitlistCount > 0 && (
                  <span className="ml-auto bg-gold text-dark text-xs font-bold px-2 py-0.5 rounded-full">
                    {waitlistCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Actions */}
        <div className="p-3 border-t border-dark-border space-y-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="w-full text-white/50 hover:text-white hover:bg-dark"
          >
            {isCollapsed ? (
              <ChevronRight className="w-5 h-5" />
            ) : (
              <>
                <ChevronLeft className="w-5 h-5 mr-2" />
                <span className="text-sm">Recolher</span>
              </>
            )}
          </Button>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="w-full text-red-400 hover:text-red-300 hover:bg-red-500/10"
          >
            <LogOut className="w-5 h-5 mr-2" />
            {!isCollapsed && <span className="text-sm">Sair</span>}
          </Button>
        </div>
      </div>
    </motion.aside>
  );
}
