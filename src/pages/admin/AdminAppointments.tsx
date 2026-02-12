import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  Search,
  Calendar,
  Check,
  X,
  MoreHorizontal,
  Download,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sidebar } from '@/components/layout/Sidebar';
import { useDataStore } from '@/store/dataStore';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';

export function AdminAppointments() {
  const { appointments, updateAppointmentStatus, cancelAppointment } = useDataStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filteredAppointments = appointments.filter(appointment => {
    const matchesSearch = 
      appointment.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      appointment.barberName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      appointment.serviceName.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || appointment.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const handleConfirm = (id: string) => {
    updateAppointmentStatus(id, 'confirmed');
    toast.success('Agendamento confirmado');
  };

  const handleComplete = (id: string) => {
    updateAppointmentStatus(id, 'completed');
    toast.success('Agendamento marcado como concluído');
  };

  const handleCancel = (id: string) => {
    if (confirm('Tem certeza que deseja cancelar este agendamento?')) {
      cancelAppointment(id);
      toast.success('Agendamento cancelado');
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

  return (
    <div className="min-h-screen bg-dark flex">
      <Sidebar type="admin" />
      
      <main className="flex-1 lg:ml-64">
        <div className="p-6 lg:p-8">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="flex items-center gap-2 text-white/60 mb-2">
              <Link to="/admin/dashboard" className="hover:text-gold transition-colors">
                Dashboard
              </Link>
              <ChevronLeft className="w-4 h-4 rotate-180" />
              <span className="text-gold">Agendamentos</span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h1 className="text-3xl font-bold text-white">Gerenciar Agendamentos</h1>
              <Button 
                variant="outline" 
                className="border-gold text-gold hover:bg-gold hover:text-dark"
                onClick={() => toast.info('Exportação em desenvolvimento')}
              >
                <Download className="w-4 h-4 mr-2" />
                Exportar
              </Button>
            </div>
          </motion.div>

          {/* Filters */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="flex flex-col sm:flex-row gap-4 mb-6"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
              <Input
                type="text"
                placeholder="Buscar por cliente, barbeiro ou serviço..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-dark-card border-dark-border text-white"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-dark-card border border-dark-border rounded-lg px-4 py-2 text-white focus:border-gold focus:outline-none"
              >
                <option value="all">Todos os status</option>
                <option value="pending">Pendente</option>
                <option value="confirmed">Confirmado</option>
                <option value="completed">Concluído</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>
          </motion.div>

          {/* Table */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-dark-border hover:bg-transparent">
                        <TableHead className="text-white/60">Cliente</TableHead>
                        <TableHead className="text-white/60">Serviço</TableHead>
                        <TableHead className="text-white/60">Barbeiro</TableHead>
                        <TableHead className="text-white/60">Data/Hora</TableHead>
                        <TableHead className="text-white/60">Valor</TableHead>
                        <TableHead className="text-white/60">Status</TableHead>
                        <TableHead className="text-white/60 text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAppointments.map((appointment) => (
                        <TableRow key={appointment.id} className="border-dark-border">
                          <TableCell className="text-white">
                            {appointment.clientName}
                          </TableCell>
                          <TableCell className="text-white">
                            {appointment.serviceName}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <img
                                src={appointment.barberAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${appointment.barberName}`}
                                alt={appointment.barberName}
                                className="w-8 h-8 rounded-full object-cover"
                              />
                              <span className="text-white">{appointment.barberName}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-white">
                              {format(parseISO(appointment.date), 'dd/MM/yyyy')}
                            </div>
                            <div className="text-white/60 text-sm">{appointment.time}</div>
                          </TableCell>
                          <TableCell className="text-gold font-medium">
                            R$ {appointment.servicePrice}
                          </TableCell>
                          <TableCell>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(appointment.status)}`}>
                              {getStatusLabel(appointment.status)}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className="text-white/60 hover:text-white">
                                  <MoreHorizontal className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent className="bg-dark-card border-dark-border">
                                {appointment.status === 'pending' && (
                                  <DropdownMenuItem 
                                    onClick={() => handleConfirm(appointment.id)}
                                    className="text-green-400 focus:text-green-400 focus:bg-green-500/10"
                                  >
                                    <Check className="w-4 h-4 mr-2" />
                                    Confirmar
                                  </DropdownMenuItem>
                                )}
                                {appointment.status === 'confirmed' && (
                                  <DropdownMenuItem 
                                    onClick={() => handleComplete(appointment.id)}
                                    className="text-blue-400 focus:text-blue-400 focus:bg-blue-500/10"
                                  >
                                    <Check className="w-4 h-4 mr-2" />
                                    Marcar Concluído
                                  </DropdownMenuItem>
                                )}
                                {['pending', 'confirmed'].includes(appointment.status) && (
                                  <DropdownMenuItem 
                                    onClick={() => handleCancel(appointment.id)}
                                    className="text-red-400 focus:text-red-400 focus:bg-red-500/10"
                                  >
                                    <X className="w-4 h-4 mr-2" />
                                    Cancelar
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {filteredAppointments.length === 0 && (
                  <div className="text-center py-12">
                    <Calendar className="w-16 h-16 text-white/20 mx-auto mb-4" />
                    <h3 className="text-white text-lg font-medium mb-2">
                      Nenhum agendamento encontrado
                    </h3>
                    <p className="text-white/60">
                      Tente ajustar os filtros de busca
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>
    </div>
  );
}
