import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  Calendar,
  Clock,
  X,
  RotateCcw,
  Star,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sidebar } from '@/components/layout/Sidebar';
import { useAuthStore } from '@/store/authStore';
import { useDataStore } from '@/store/dataStore';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Appointment } from '@/types';

export function ClientAppointments() {
  const { user } = useAuthStore();
  const { getAppointmentsByClient, cancelAppointment } = useDataStore();
  const [activeTab, setActiveTab] = useState('upcoming');
  
  const appointments = getAppointmentsByClient(user?.id || '');
  
  const upcomingAppointments = appointments
    .filter(a => ['pending', 'confirmed'].includes(a.status))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  
  const completedAppointments = appointments
    .filter(a => a.status === 'completed')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  
  const cancelledAppointments = appointments
    .filter(a => a.status === 'cancelled')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const handleCancel = (appointment: Appointment) => {
    if (confirm('Tem certeza que deseja cancelar este agendamento?')) {
      cancelAppointment(appointment.id);
      toast.success('Agendamento cancelado com sucesso');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'bg-green-500/10 text-green-400';
      case 'pending': return 'bg-yellow-500/10 text-yellow-400';
      case 'completed': return 'bg-blue-500/10 text-blue-400';
      case 'cancelled': return 'bg-red-500/10 text-red-400';
      default: return 'bg-white/10 text-white';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'confirmed': return 'Confirmado';
      case 'pending': return 'Pendente';
      case 'completed': return 'Concluído';
      case 'cancelled': return 'Cancelado';
      default: return status;
    }
  };

  const AppointmentCard = ({ appointment }: { appointment: Appointment }) => (
    <Card className="bg-dark-card border-dark-border overflow-hidden">
      <CardContent className="p-0">
        <div className="flex flex-col sm:flex-row">
          {/* Date Block */}
          <div className="sm:w-24 bg-gold/10 flex sm:flex-col items-center justify-center p-4 border-b sm:border-b-0 sm:border-r border-dark-border">
            <span className="text-gold text-xs uppercase font-medium">
              {format(parseISO(appointment.date), 'MMM', { locale: ptBR })}
            </span>
            <span className="text-white text-2xl font-bold sm:mt-1">
              {format(parseISO(appointment.date), 'dd')}
            </span>
            <span className="text-white/60 text-sm sm:mt-1 ml-2 sm:ml-0">
              {appointment.time}
            </span>
          </div>

          {/* Content */}
          <div className="flex-1 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={appointment.barberAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${appointment.barberName}`}
                  alt={appointment.barberName}
                  className="w-12 h-12 rounded-full object-cover"
                />
                <div>
                  <h4 className="text-white font-medium">{appointment.serviceName}</h4>
                  <p className="text-white/60 text-sm">{appointment.barberName}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(appointment.status)}`}>
                  {getStatusLabel(appointment.status)}
                </span>
                <span className="text-gold font-bold">
                  R$ {appointment.servicePrice}
                </span>
              </div>
            </div>

            {/* Actions */}
            {['pending', 'confirmed'].includes(appointment.status) && (
              <div className="flex gap-2 mt-4 pt-4 border-t border-dark-border">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCancel(appointment)}
                  className="border-red-500/50 text-red-400 hover:bg-red-500/10"
                >
                  <X className="w-4 h-4 mr-1" />
                  Cancelar
                </Button>
                <Link to="/client/schedule">
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-dark-border text-white hover:bg-dark"
                  >
                    <RotateCcw className="w-4 h-4 mr-1" />
                    Reagendar
                  </Button>
                </Link>
              </div>
            )}

            {appointment.status === 'completed' && (
              <div className="flex gap-2 mt-4 pt-4 border-t border-dark-border">
                <Button
                  size="sm"
                  className="bg-gold text-dark hover:bg-gold-light"
                  onClick={() => toast.info('Funcionalidade em desenvolvimento')}
                >
                  <Star className="w-4 h-4 mr-1" />
                  Avaliar
                </Button>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );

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
            <div className="flex items-center gap-2 text-white/60 mb-2">
              <Link to="/client/dashboard" className="hover:text-gold transition-colors">
                Dashboard
              </Link>
              <ChevronLeft className="w-4 h-4 rotate-180" />
              <span className="text-gold">Meus Agendamentos</span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h1 className="text-3xl font-bold text-white">Meus Agendamentos</h1>
              <Link to="/client/schedule">
                <Button className="bg-gold text-dark hover:bg-gold-light">
                  <Calendar className="w-4 h-4 mr-2" />
                  Novo Agendamento
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="bg-dark-card border border-dark-border">
              <TabsTrigger 
                value="upcoming" 
                className="data-[state=active]:bg-gold data-[state=active]:text-dark"
              >
                Próximos ({upcomingAppointments.length})
              </TabsTrigger>
              <TabsTrigger 
                value="completed"
                className="data-[state=active]:bg-gold data-[state=active]:text-dark"
              >
                Concluídos ({completedAppointments.length})
              </TabsTrigger>
              <TabsTrigger 
                value="cancelled"
                className="data-[state=active]:bg-gold data-[state=active]:text-dark"
              >
                Cancelados ({cancelledAppointments.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="upcoming" className="space-y-4">
              {upcomingAppointments.length > 0 ? (
                upcomingAppointments.map((appointment) => (
                  <AppointmentCard key={appointment.id} appointment={appointment} />
                ))
              ) : (
                <div className="text-center py-12">
                  <Calendar className="w-16 h-16 text-white/20 mx-auto mb-4" />
                  <h3 className="text-white text-lg font-medium mb-2">
                    Nenhum agendamento próximo
                  </h3>
                  <p className="text-white/60 mb-4">
                    Você não tem agendamentos futuros
                  </p>
                  <Link to="/client/schedule">
                    <Button className="bg-gold text-dark hover:bg-gold-light">
                      Agendar agora
                    </Button>
                  </Link>
                </div>
              )}
            </TabsContent>

            <TabsContent value="completed" className="space-y-4">
              {completedAppointments.length > 0 ? (
                completedAppointments.map((appointment) => (
                  <AppointmentCard key={appointment.id} appointment={appointment} />
                ))
              ) : (
                <div className="text-center py-12">
                  <Clock className="w-16 h-16 text-white/20 mx-auto mb-4" />
                  <h3 className="text-white text-lg font-medium mb-2">
                    Nenhum agendamento concluído
                  </h3>
                  <p className="text-white/60">
                    Seu histórico de atendimentos aparecerá aqui
                  </p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="cancelled" className="space-y-4">
              {cancelledAppointments.length > 0 ? (
                cancelledAppointments.map((appointment) => (
                  <AppointmentCard key={appointment.id} appointment={appointment} />
                ))
              ) : (
                <div className="text-center py-12">
                  <X className="w-16 h-16 text-white/20 mx-auto mb-4" />
                  <h3 className="text-white text-lg font-medium mb-2">
                    Nenhum agendamento cancelado
                  </h3>
                  <p className="text-white/60">
                    Você não tem agendamentos cancelados
                  </p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
