import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  Clock,
  User,
  Phone,
  Check,
  X,
  Bell,
  Plus,
  Search,
  Timer,
  Scissors,
  Loader2,
  History,
  Crown,
  TrendingUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Sidebar } from '@/components/layout/Sidebar';
import { useDataStore } from '@/store/dataStore';
import { useAIAssistantStore } from '@/store/aiAssistantStore';
import { toast } from 'sonner';
import { format } from 'date-fns';
import type { WaitlistEntry } from '@/types';

// Component interface for display (maps from WaitlistEntry)
interface WaitlistItem {
  id: string;
  name: string;
  phone: string;
  preferredTime: string;
  serviceId: string;
  serviceName: string;
  barberId?: string;
  barberName?: string;
  notes?: string;
  priority: 'normal' | 'high' | 'vip';
  createdAt: string;
  notified: boolean;
  status: 'waiting' | 'notified' | 'converted' | 'expired' | 'cancelled';
  preferredDate?: string;
  lastNotifiedAt?: string;
  notificationCount?: number;
}

// Countdown Timer Component for 30-minute notification window
function NotificationCountdown({ lastNotifiedAt }: { lastNotifiedAt: string }) {
  const [remaining, setRemaining] = useState(30 * 60 * 1000); // 30 minutes in ms
  
  useEffect(() => {
    const notifiedTime = new Date(lastNotifiedAt).getTime();
    const endTime = notifiedTime + 30 * 60 * 1000; // 30 minutes later
    
    const updateRemaining = () => {
      const now = Date.now();
      const diff = endTime - now;
      setRemaining(Math.max(0, diff));
    };
    
    updateRemaining();
    const interval = setInterval(updateRemaining, 1000);
    
    return () => clearInterval(interval);
  }, [lastNotifiedAt]);
  
  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  const isUrgent = remaining < 5 * 60 * 1000; // Less than 5 minutes
  
  if (remaining === 0) {
    return <span className="text-red-400 text-xs">Expirado</span>;
  }
  
  return (
    <span className={`text-xs font-mono ${isUrgent ? 'text-red-400 animate-pulse' : 'text-yellow-400'}`}>
      ⏱️ {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
    </span>
  );
}

export function AdminWaitlist() {
  const { services, barbers, addAppointment } = useDataStore();
  const {
    waitlistEntries,
    isLoadingWaitlist,
    fetchWaitlistEntries,
    addWaitlistEntry,
    removeWaitlistEntry,
    notifyWaitlistEntry,
    convertWaitlistToAppointment,
    updateWaitlistEntry,
  } = useAIAssistantStore();
  
  // Local state for UI
  const [waitlist, setWaitlist] = useState<WaitlistItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [selectedWaitlistItem, setSelectedWaitlistItem] = useState<WaitlistItem | null>(null);
  const [showHistoryDialog, setShowHistoryDialog] = useState(false);
  const [historyEntry, setHistoryEntry] = useState<WaitlistItem | null>(null);
  const [metrics, setMetrics] = useState({
    total: 0,
    waiting: 0,
    notified: 0,
    converted: 0,
    conversionRate: 0,
    slotsFilledLast30Days: 0,
  });
  
  // New waitlist form
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newService, setNewService] = useState('');
  const [newBarber, setNewBarber] = useState('');
  const [newTime, setNewTime] = useState('');
  const [newPriority, setNewPriority] = useState<'normal' | 'high' | 'vip'>('normal');
  
  // Fetch waitlist entries and metrics on mount
  useEffect(() => {
    fetchWaitlistEntries('waiting');
    fetchMetrics();
  }, [fetchWaitlistEntries]);
  
  // Fetch metrics
  const fetchMetrics = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/v1/waitlist/metrics', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          setMetrics(result.data);
        }
      }
    } catch (err) {
      console.error('Error fetching metrics:', err);
    }
  };
  
  // Map store entries to component format
  useEffect(() => {
    const mapped = waitlistEntries.map((entry: WaitlistEntry) => ({
      id: entry.id,
      name: entry.clientName || 'Cliente',
      phone: entry.clientPhone,
      preferredTime: entry.preferredTimeStart || 'Qualquer',
      serviceId: entry.preferredService || '',
      serviceName: entry.preferredService || 'Serviço não especificado',
      barberId: entry.preferredBarberId || undefined,
      barberName: entry.preferredBarberId 
        ? barbers.find(b => b.id === entry.preferredBarberId)?.name 
        : undefined,
      notes: entry.notes,
      priority: (entry.urgency === 'high' ? 'vip' : entry.urgency === 'normal' ? 'high' : 'normal') as 'normal' | 'high' | 'vip',
      createdAt: entry.createdAt,
      notified: entry.status === 'notified' || entry.status === 'converted',
      status: entry.status,
      preferredDate: entry.preferredDate,
      lastNotifiedAt: entry.lastNotifiedAt,
      notificationCount: entry.notificationCount,
    }));
    setWaitlist(mapped);
  }, [waitlistEntries, barbers]);
  
  const filteredWaitlist = useMemo(() => {
    let filtered = waitlist.filter(item =>
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.phone.includes(searchTerm)
    );
    
    // Sort by priority and creation time
    const priorityOrder = { vip: 0, high: 1, normal: 2 };
    filtered.sort((a, b) => {
      if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      }
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
    
    return filtered;
  }, [waitlist, searchTerm]);
  
  const handleAddToWaitlist = async () => {
    if (!newName || !newPhone || !newService) {
      toast.error('Preencha todos os campos obrigatórios');
      return;
    }
    
    const service = services.find(s => s.id === newService);
    const barber = newBarber ? barbers.find(b => b.id === newBarber) : undefined;
    
    // Calculate preferredTimeEnd (30 minutes after start)
    let preferredTimeEnd: string | undefined;
    if (newTime) {
      const [hours, minutes] = newTime.split(':').map(Number);
      const endDate = new Date();
      endDate.setHours(hours, minutes + 30);
      preferredTimeEnd = `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`;
    }
    
    // Map priority to urgency
    const urgency: 'low' | 'normal' | 'high' = newPriority === 'vip' ? 'high' : newPriority === 'high' ? 'normal' : 'low';
    
    const entryData = {
      tenantId: 'default',
      clientPhone: newPhone.replace(/\D/g, ''),
      clientName: newName,
      preferredService: service?.name,
      preferredBarberId: barber?.id,
      preferredDate: newTime ? format(new Date(), 'yyyy-MM-dd') : undefined,
      preferredTimeStart: newTime || undefined,
      preferredTimeEnd,
      urgency,
      notes: undefined,
      status: 'waiting' as const,
      notificationCount: 0,
      source: 'manual' as const,
      metadata: {},
    };
    
    const success = await addWaitlistEntry(entryData);
    if (success) {
      setShowAddDialog(false);
      resetForm();
      await fetchWaitlistEntries('waiting');
      await fetchMetrics();
      toast.success('Cliente adicionado à lista de espera!');
    }
  };
  
  const resetForm = () => {
    setNewName('');
    setNewPhone('');
    setNewService('');
    setNewBarber('');
    setNewTime('');
    setNewPriority('normal');
  };
  
  const handleRemove = async (id: string) => {
    const success = await removeWaitlistEntry(id);
    if (success) {
      await fetchWaitlistEntries('waiting');
      await fetchMetrics();
      toast.success('Removido da lista de espera');
    }
  };
  
  const handleNotify = async (item: WaitlistItem) => {
    const success = await notifyWaitlistEntry(item.id);
    if (success) {
      await fetchWaitlistEntries('waiting');
      await fetchMetrics();
      toast.success(`Notificação enviada para ${item.name}`);
    }
  };
  
  const handlePrioritize = async (item: WaitlistItem) => {
    const success = await updateWaitlistEntry(item.id, { urgency: 'high' });
    if (success) {
      await fetchWaitlistEntries('waiting');
      toast.success(`${item.name} movido para prioridade VIP`);
    }
  };
  
  const handleConvertToAppointment = (item: WaitlistItem) => {
    setSelectedWaitlistItem(item);
  };
  
  const openHistory = (item: WaitlistItem) => {
    setHistoryEntry(item);
    setShowHistoryDialog(true);
  };
  
  const confirmConversion = async (date: string, time: string, barberId: string) => {
    if (!selectedWaitlistItem) return;
    
    const barber = barbers.find(b => b.id === barberId);
    const service = services.find(s => s.id === selectedWaitlistItem.serviceId);
    
    if (!barber || !service) return;
    
    const newAppointment = addAppointment({
      clientId: 'walk-in',
      clientName: selectedWaitlistItem.name,
      barberId: barber.id,
      barberName: barber.name,
      barberAvatar: barber.avatar,
      serviceId: service.id,
      serviceName: service.name,
      servicePrice: service.price,
      date,
      time,
      duration: service.duration,
      status: 'confirmed',
      notes: `Convertido da lista de espera. Tel: ${selectedWaitlistItem.phone}`,
    });
    
    if (newAppointment) {
      await convertWaitlistToAppointment(selectedWaitlistItem.id, newAppointment.id);
      await fetchWaitlistEntries('waiting');
      await fetchMetrics();
      setSelectedWaitlistItem(null);
      toast.success('Agendamento criado com sucesso!');
    }
  };
  
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'vip': return 'bg-purple-500/10 text-purple-400 border-purple-500/30';
      case 'high': return 'bg-orange-500/10 text-orange-400 border-orange-500/30';
      default: return 'bg-blue-500/10 text-blue-400 border-blue-500/30';
    }
  };
  
  const getWaitingTime = (createdAt: string) => {
    const diff = Date.now() - new Date(createdAt).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${minutes}min`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ${minutes % 60}min`;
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
              <span className="text-gold">Lista de Espera</span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h1 className="text-3xl font-bold text-white">Lista de Espera</h1>
              <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
                <DialogTrigger asChild>
                  <Button className="bg-gold text-dark hover:bg-gold-light">
                    <Plus className="w-4 h-4 mr-2" />
                    Adicionar
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-dark-card border-dark-border text-white max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Adicionar à Lista de Espera</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-white/60 text-sm mb-1 block">Nome</label>
                        <Input
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          className="bg-dark border-dark-border text-white"
                          placeholder="Nome do cliente"
                        />
                      </div>
                      <div>
                        <label className="text-white/60 text-sm mb-1 block">Telefone</label>
                        <Input
                          value={newPhone}
                          onChange={(e) => {
                            let value = e.target.value.replace(/\D/g, '');
                            if (value.length <= 11) {
                              value = value.replace(/(\d{2})(\d)/, '($1) $2');
                              value = value.replace(/(\d{5})(\d)/, '$1-$2');
                              setNewPhone(value);
                            }
                          }}
                          className="bg-dark border-dark-border text-white"
                          placeholder="(11) 99999-9999"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <label className="text-white/60 text-sm mb-1 block">Serviço</label>
                      <select
                        value={newService}
                        onChange={(e) => setNewService(e.target.value)}
                        className="w-full bg-dark border border-dark-border rounded-lg px-3 py-2 text-white"
                      >
                        <option value="">Selecione um serviço</option>
                        {services.filter(s => s.isActive).map(s => (
                          <option key={s.id} value={s.id}>{s.name} - R$ {s.price}</option>
                        ))}
                      </select>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-white/60 text-sm mb-1 block">Barbeiro (opcional)</label>
                        <select
                          value={newBarber}
                          onChange={(e) => setNewBarber(e.target.value)}
                          className="w-full bg-dark border border-dark-border rounded-lg px-3 py-2 text-white"
                        >
                          <option value="">Qualquer</option>
                          {barbers.filter(b => b.isActive).map(b => (
                            <option key={b.id} value={b.id}>{b.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-white/60 text-sm mb-1 block">Horário preferido</label>
                        <Input
                          type="time"
                          value={newTime}
                          onChange={(e) => setNewTime(e.target.value)}
                          className="bg-dark border-dark-border text-white"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <label className="text-white/60 text-sm mb-1 block">Prioridade</label>
                      <div className="flex gap-2">
                        {(['normal', 'high', 'vip'] as const).map(p => (
                          <button
                            key={p}
                            onClick={() => setNewPriority(p)}
                            className={`flex-1 py-2 rounded-lg border capitalize transition-all ${
                              newPriority === p
                                ? 'border-gold bg-gold/20 text-gold'
                                : 'border-dark-border text-white/60 hover:border-gold/50'
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>
                    
                    <Button
                      onClick={handleAddToWaitlist}
                      className="w-full bg-gold text-dark hover:bg-gold-light"
                    >
                      Adicionar à Lista
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </motion.div>

          {/* Stats Grid */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-6"
          >
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4">
                <p className="text-white/60 text-sm">Total na Fila</p>
                <p className="text-2xl font-bold text-white">
                  {isLoadingWaitlist ? <Loader2 className="w-6 h-6 animate-spin" /> : metrics.total}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4">
                <p className="text-white/60 text-sm">VIP</p>
                <p className="text-2xl font-bold text-purple-400">
                  {isLoadingWaitlist ? '-' : waitlist.filter(w => w.priority === 'vip').length}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4">
                <p className="text-white/60 text-sm">Aguardando</p>
                <p className="text-2xl font-bold text-gold">
                  {isLoadingWaitlist ? '-' : metrics.waiting}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4">
                <p className="text-white/60 text-sm">Notificados</p>
                <p className="text-2xl font-bold text-blue-400">
                  {isLoadingWaitlist ? '-' : metrics.notified}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4">
                <p className="text-white/60 text-sm">Conversão</p>
                <p className="text-2xl font-bold text-green-400">
                  {isLoadingWaitlist ? '-' : `${metrics.conversionRate}%`}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4">
                <p className="text-white/60 text-sm">Vagas Preenchidas (30d)</p>
                <p className="text-2xl font-bold text-cyan-400">
                  {isLoadingWaitlist ? '-' : metrics.slotsFilledLast30Days}
                </p>
              </CardContent>
            </Card>
          </motion.div>

          {/* Search */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mb-6"
          >
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
              <Input
                type="text"
                placeholder="Buscar por nome ou telefone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-dark-card border-dark-border text-white"
              />
            </div>
          </motion.div>

          {/* Waitlist */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="space-y-3"
          >
            {isLoadingWaitlist ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-gold animate-spin" />
              </div>
            ) : (
              <>
                <AnimatePresence>
                  {filteredWaitlist.map((item, index) => (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ delay: index * 0.05 }}
                      className={`p-4 rounded-xl border ${getPriorityColor(item.priority)} bg-dark-card`}
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-full bg-dark flex items-center justify-center flex-shrink-0">
                            <User className="w-6 h-6 text-gold" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-white font-medium">{item.name}</h3>
                              <span className={`px-2 py-0.5 rounded-full text-xs uppercase ${getPriorityColor(item.priority)}`}>
                                {item.priority}
                              </span>
                              {item.status === 'notified' && (
                                <span className="px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-400 text-xs">
                                  Aguardando Resposta
                                </span>
                              )}
                              {item.status === 'converted' && (
                                <span className="px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 text-xs">
                                  Convertido
                                </span>
                              )}
                              {item.status === 'expired' && (
                                <span className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 text-xs">
                                  Expirado
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-4 mt-1 text-sm text-white/60">
                              <span className="flex items-center gap-1">
                                <Phone className="w-4 h-4" />
                                {item.phone}
                              </span>
                              <span className="flex items-center gap-1">
                                <Scissors className="w-4 h-4" />
                                {item.serviceName}
                              </span>
                              {item.barberName && (
                                <span className="flex items-center gap-1">
                                  <User className="w-4 h-4" />
                                  {item.barberName}
                                </span>
                              )}
                            </div>
                            {item.status === 'notified' && item.lastNotifiedAt && (
                              <div className="mt-2">
                                <NotificationCountdown lastNotifiedAt={item.lastNotifiedAt} />
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className="flex items-center gap-1 text-white/60 text-sm">
                              <Timer className="w-4 h-4" />
                              Aguardando {getWaitingTime(item.createdAt)}
                            </div>
                            {item.preferredTime !== 'Qualquer' && (
                              <div className="flex items-center gap-1 text-gold text-sm">
                                <Clock className="w-4 h-4" />
                                Preferência: {item.preferredTime}
                              </div>
                            )}
                            {item.notificationCount && item.notificationCount > 0 && (
                              <div className="flex items-center gap-1 text-blue-400 text-xs mt-1">
                                <Bell className="w-3 h-3" />
                                {item.notificationCount} notificação(ões)
                              </div>
                            )}
                          </div>
                          
                          <div className="flex gap-2">
                            {item.status === 'waiting' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handlePrioritize(item)}
                                  className="border-purple-500/50 text-purple-400 hover:bg-purple-500/10"
                                  title="Priorizar (VIP)"
                                >
                                  <Crown className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleNotify(item)}
                                  className="border-blue-500/50 text-blue-400 hover:bg-blue-500/10"
                                  title="Notificar"
                                >
                                  <Bell className="w-4 h-4" />
                                </Button>
                              </>
                            )}
                            {item.status === 'notified' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openHistory(item)}
                                className="border-gray-500/50 text-gray-400 hover:bg-gray-500/10"
                                title="Ver Histórico"
                              >
                                <History className="w-4 h-4" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              onClick={() => handleConvertToAppointment(item)}
                              disabled={item.status === 'converted'}
                              className="bg-gold text-dark hover:bg-gold-light disabled:opacity-50"
                            >
                              <Check className="w-4 h-4 mr-1" />
                              Agendar
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRemove(item.id)}
                              className="border-red-500/50 text-red-400 hover:bg-red-500/10"
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                
                {filteredWaitlist.length === 0 && (
                  <div className="text-center py-12">
                    <Clock className="w-16 h-16 text-white/20 mx-auto mb-4" />
                    <h3 className="text-white text-lg font-medium mb-2">
                      Lista de espera vazia
                    </h3>
                    <p className="text-white/60">
                      Ninguém aguardando no momento
                    </p>
                  </div>
                )}
              </>
            )}
          </motion.div>
        </div>
      </main>
      
      {/* Convert Dialog */}
      {selectedWaitlistItem && (
        <Dialog open={!!selectedWaitlistItem} onOpenChange={() => setSelectedWaitlistItem(null)}>
          <DialogContent className="bg-dark-card border-dark-border text-white max-w-lg">
            <DialogHeader>
              <DialogTitle>Converter em Agendamento</DialogTitle>
            </DialogHeader>
            <ConvertToAppointment
              item={selectedWaitlistItem}
              barbers={barbers}
              onConfirm={confirmConversion}
              onCancel={() => setSelectedWaitlistItem(null)}
            />
          </DialogContent>
        </Dialog>
      )}
      
      {/* History Dialog */}
      {showHistoryDialog && historyEntry && (
        <Dialog open={showHistoryDialog} onOpenChange={() => setShowHistoryDialog(false)}>
          <DialogContent className="bg-dark-card border-dark-border text-white max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <History className="w-5 h-5" />
                Histórico de Notificações
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="p-4 bg-dark rounded-lg">
                <p className="text-white/60 text-sm">Cliente</p>
                <p className="text-white font-medium">{historyEntry.name}</p>
                <p className="text-white/60 text-sm">{historyEntry.phone}</p>
              </div>
              
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-dark rounded-lg">
                  <div className="flex items-center gap-3">
                    <Bell className="w-4 h-4 text-blue-400" />
                    <div>
                      <p className="text-white text-sm">Notificação Enviada</p>
                      {historyEntry.lastNotifiedAt && (
                        <p className="text-white/60 text-xs">
                          {format(new Date(historyEntry.lastNotifiedAt), 'dd/MM/yyyy HH:mm')}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 text-xs">
                    Enviada
                  </span>
                </div>
                
                {historyEntry.status === 'notified' && historyEntry.lastNotifiedAt && (
                  <div className="flex items-center justify-between p-3 bg-dark rounded-lg">
                    <div className="flex items-center gap-3">
                      <Timer className="w-4 h-4 text-yellow-400" />
                      <div>
                        <p className="text-white text-sm">Tempo Restante</p>
                        <NotificationCountdown lastNotifiedAt={historyEntry.lastNotifiedAt} />
                      </div>
                    </div>
                  </div>
                )}
                
                <div className="flex items-center justify-between p-3 bg-dark rounded-lg">
                  <div className="flex items-center gap-3">
                    <TrendingUp className="w-4 h-4 text-purple-400" />
                    <div>
                      <p className="text-white text-sm">Total de Notificações</p>
                      <p className="text-white/60 text-xs">
                        {historyEntry.notificationCount || 0} notificação(ões) enviada(s)
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// Sub-component for converting waitlist to appointment
function ConvertToAppointment({
  item,
  barbers,
  onConfirm,
  onCancel,
}: {
  item: WaitlistItem;
  barbers: Array<{ id: string; name: string; isActive: boolean; avatar: string }>;
  onConfirm: (date: string, time: string, barberId: string) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [time, setTime] = useState(item.preferredTime !== 'Qualquer' ? item.preferredTime : '09:00');
  const [barberId, setBarberId] = useState(item.barberId || barbers[0]?.id || '');
  
  return (
    <div className="space-y-4 py-4">
      <div className="p-4 bg-dark rounded-lg">
        <p className="text-white/60 text-sm">Cliente</p>
        <p className="text-white font-medium">{item.name}</p>
        <p className="text-white/60 text-sm">{item.serviceName}</p>
      </div>
      
      <div>
        <label className="text-white/60 text-sm mb-1 block">Data</label>
        <Input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="bg-dark border-dark-border text-white"
        />
      </div>
      
      <div>
        <label className="text-white/60 text-sm mb-1 block">Horário</label>
        <Input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="bg-dark border-dark-border text-white"
        />
      </div>
      
      <div>
        <label className="text-white/60 text-sm mb-1 block">Barbeiro</label>
        <select
          value={barberId}
          onChange={(e) => setBarberId(e.target.value)}
          className="w-full bg-dark border border-dark-border rounded-lg px-3 py-2 text-white"
        >
          {barbers.filter((b: { isActive: boolean }) => b.isActive).map((b: { id: string; name: string }) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </div>
      
      <div className="flex gap-3">
        <Button
          variant="outline"
          onClick={onCancel}
          className="flex-1 border-dark-border text-white"
        >
          <X className="w-4 h-4 mr-2" />
          Cancelar
        </Button>
        <Button
          onClick={() => onConfirm(date, time, barberId)}
          className="flex-1 bg-gold text-dark hover:bg-gold-light"
        >
          <Check className="w-4 h-4 mr-2" />
          Confirmar
        </Button>
      </div>
    </div>
  );
}
