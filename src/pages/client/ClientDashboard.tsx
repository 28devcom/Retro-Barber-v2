import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Scissors,
  Star,
  TrendingUp,
  ChevronRight,
  Gift,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Sidebar } from '@/components/layout/Sidebar';
import { useAuthStore } from '@/store/authStore';
import { useDataStore } from '@/store/dataStore';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export function ClientDashboard() {
  const { user } = useAuthStore();
  const { getAppointmentsByClient } = useDataStore();
  
  const client = user as { loyaltyPoints: number; loyaltyLevel: string; totalVisits: number };
  const appointments = getAppointmentsByClient(user?.id || '');
  
  const upcomingAppointments = appointments
    .filter(a => ['pending', 'confirmed'].includes(a.status))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 3);
  
  const recentAppointments = appointments
    .filter(a => a.status === 'completed')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 3);

  const getLoyaltyColor = (level: string) => {
    switch (level) {
      case 'bronze': return 'text-amber-600';
      case 'silver': return 'text-gray-400';
      case 'gold': return 'text-gold';
      case 'diamond': return 'text-blue-400';
      default: return 'text-white';
    }
  };

  const getLoyaltyProgress = (points: number) => {
    if (points >= 3000) return 100;
    if (points >= 1500) return ((points - 1500) / 1500) * 100;
    if (points >= 500) return ((points - 500) / 1000) * 100;
    return (points / 500) * 100;
  };

  return (
    <div className="min-h-screen bg-dark flex">
      <Sidebar type="client" />
      
      <main className="flex-1 lg:ml-64">
        <div className="p-6 lg:p-8">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <h1 className="text-3xl font-bold text-white">
              Bem-vindo, <span className="text-gold">{user?.name.split(' ')[0]}</span>
            </h1>
            <p className="text-white/60 mt-1">
              Aqui está o resumo da sua conta
            </p>
          </motion.div>

          {/* Quick Actions */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <Link to="/client/schedule">
              <Button 
                size="lg" 
                className="w-full sm:w-auto bg-gold text-dark hover:bg-gold-light font-semibold text-lg px-8"
              >
                <Calendar className="w-5 h-5 mr-2" />
                Agendar Novo Serviço
              </Button>
            </Link>
          </motion.div>

          {/* Stats Grid */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
          >
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-gold/10 flex items-center justify-center">
                    <Calendar className="w-6 h-6 text-gold" />
                  </div>
                  <div>
                    <p className="text-white/60 text-sm">Próximos</p>
                    <p className="text-2xl font-bold text-white">
                      {upcomingAppointments.length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-blue-500/10 flex items-center justify-center">
                    <Scissors className="w-6 h-6 text-blue-400" />
                  </div>
                  <div>
                    <p className="text-white/60 text-sm">Total de Visitas</p>
                    <p className="text-2xl font-bold text-white">
                      {client?.totalVisits || 0}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-green-500/10 flex items-center justify-center">
                    <Gift className="w-6 h-6 text-green-400" />
                  </div>
                  <div>
                    <p className="text-white/60 text-sm">Pontos</p>
                    <p className="text-2xl font-bold text-white">
                      {client?.loyaltyPoints || 0}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-purple-500/10 flex items-center justify-center">
                    <Star className="w-6 h-6 text-purple-400" />
                  </div>
                  <div>
                    <p className="text-white/60 text-sm">Nível</p>
                    <p className={`text-2xl font-bold capitalize ${getLoyaltyColor(client?.loyaltyLevel || 'bronze')}`}>
                      {client?.loyaltyLevel || 'Bronze'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Upcoming Appointments */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="lg:col-span-2"
            >
              <Card className="bg-dark-card border-dark-border">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-white">Próximos Agendamentos</CardTitle>
                  <Link to="/client/appointments">
                    <Button variant="ghost" size="sm" className="text-gold hover:text-gold-light">
                      Ver todos
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </Link>
                </CardHeader>
                <CardContent>
                  {upcomingAppointments.length > 0 ? (
                    <div className="space-y-4">
                      {upcomingAppointments.map((appointment) => (
                        <div
                          key={appointment.id}
                          className="flex items-center gap-4 p-4 bg-dark rounded-lg border border-dark-border hover:border-gold/30 transition-colors"
                        >
                          <div className="w-14 h-14 rounded-lg bg-gold/10 flex flex-col items-center justify-center flex-shrink-0">
                            <span className="text-gold text-xs uppercase">
                              {format(parseISO(appointment.date), 'MMM', { locale: ptBR })}
                            </span>
                            <span className="text-white text-xl font-bold">
                              {format(parseISO(appointment.date), 'dd')}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-white font-medium truncate">
                              {appointment.serviceName}
                            </h4>
                            <p className="text-white/60 text-sm">
                              {appointment.barberName} • {appointment.time}
                            </p>
                          </div>
                          <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                            appointment.status === 'confirmed'
                              ? 'bg-green-500/10 text-green-400'
                              : 'bg-yellow-500/10 text-yellow-400'
                          }`}>
                            {appointment.status === 'confirmed' ? 'Confirmado' : 'Pendente'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Calendar className="w-12 h-12 text-white/20 mx-auto mb-3" />
                      <p className="text-white/60">Nenhum agendamento próximo</p>
                      <Link to="/client/schedule">
                        <Button variant="link" className="text-gold mt-2">
                          Agendar agora
                        </Button>
                      </Link>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>

            {/* Loyalty Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <Card className="bg-dark-card border-dark-border">
                <CardHeader>
                  <CardTitle className="text-white flex items-center gap-2">
                    <Gift className="w-5 h-5 text-gold" />
                    Programa de Fidelidade
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center">
                    <p className={`text-4xl font-bold capitalize ${getLoyaltyColor(client?.loyaltyLevel || 'bronze')}`}>
                      {client?.loyaltyLevel || 'Bronze'}
                    </p>
                    <p className="text-white/60 text-sm mt-1">
                      {client?.loyaltyPoints || 0} pontos acumulados
                    </p>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs text-white/60">
                      <span>Progresso</span>
                      <span>{Math.round(getLoyaltyProgress(client?.loyaltyPoints || 0))}%</span>
                    </div>
                    <div className="h-2 bg-dark rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gold rounded-full transition-all duration-500"
                        style={{ width: `${getLoyaltyProgress(client?.loyaltyPoints || 0)}%` }}
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-dark-border">
                    <p className="text-white/60 text-sm mb-3">Benefícios atuais:</p>
                    <ul className="space-y-2">
                      {[
                        'Desconto de 5% em todos os serviços',
                        'Prioridade no agendamento',
                        'Acesso a promoções exclusivas',
                      ].map((benefit, i) => (
                        <li key={i} className="flex items-center gap-2 text-white/80 text-sm">
                          <TrendingUp className="w-4 h-4 text-gold" />
                          {benefit}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link to="/client/loyalty">
                    <Button variant="outline" className="w-full border-gold text-gold hover:bg-gold hover:text-dark">
                      Ver Recompensas
                    </Button>
                  </Link>
                </CardContent>
              </Card>

              {/* Recent History */}
              <Card className="bg-dark-card border-dark-border mt-6">
                <CardHeader>
                  <CardTitle className="text-white text-base">Histórico Recente</CardTitle>
                </CardHeader>
                <CardContent>
                  {recentAppointments.length > 0 ? (
                    <div className="space-y-3">
                      {recentAppointments.map((appointment) => (
                        <div
                          key={appointment.id}
                          className="flex items-center justify-between p-3 bg-dark rounded-lg"
                        >
                          <div>
                            <p className="text-white text-sm">{appointment.serviceName}</p>
                            <p className="text-white/50 text-xs">
                              {format(parseISO(appointment.date), 'dd/MM/yyyy')}
                            </p>
                          </div>
                          <span className="text-gold text-sm font-medium">
                            R$ {appointment.servicePrice}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-white/40 text-sm text-center py-4">
                      Nenhum histórico disponível
                    </p>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </main>
    </div>
  );
}
