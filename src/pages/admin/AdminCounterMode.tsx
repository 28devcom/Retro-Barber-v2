import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  Search,
  User,
  Calendar,
  Clock,
  Scissors,
  Plus,
  X,
  Check,
  Maximize2,
  Minimize2,
  ArrowRight,
  RotateCcw,
  Printer,
  CreditCard,
  Banknote,
  QrCode,
  UserPlus,
  History,
  Star,
  Zap,
  TrendingUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Sidebar } from '@/components/layout/Sidebar';
import { useDataStore } from '@/store/dataStore';
import { useLoyaltyStore, LOYALTY_LEVELS } from '@/store/loyaltyStore';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';
import type { Service, Barber } from '@/types';

// Mock clients database for quick search
const mockClientsDB = [
  { id: '1', name: 'João Silva', phone: '(11) 98888-8888', visits: 24, favoriteBarber: '1', lastVisit: '2025-01-20' },
  { id: '2', name: 'Pedro Almeida', phone: '(11) 97777-7777', visits: 15, favoriteBarber: '2', lastVisit: '2025-01-18' },
  { id: '3', name: 'Marcos Lima', phone: '(11) 96666-6666', visits: 8, favoriteBarber: '1', lastVisit: '2025-01-15' },
  { id: '4', name: 'Rafael Santos', phone: '(11) 95555-5555', visits: 32, favoriteBarber: '3', lastVisit: '2025-01-25' },
  { id: '5', name: 'Lucas Oliveira', phone: '(11) 94444-4444', visits: 5, favoriteBarber: '2', lastVisit: '2025-01-10' },
  { id: '6', name: 'Gabriel Costa', phone: '(11) 93333-3333', visits: 12, favoriteBarber: '1', lastVisit: '2025-01-22' },
  { id: '7', name: 'Matheus Souza', phone: '(11) 92222-2222', visits: 18, favoriteBarber: '4', lastVisit: '2025-01-19' },
  { id: '8', name: 'Felipe Pereira', phone: '(11) 91111-1111', visits: 3, favoriteBarber: '2', lastVisit: '2025-01-05' },
];

type Step = 'client' | 'service' | 'barber' | 'datetime' | 'payment' | 'confirm';
type PaymentMethod = 'cash' | 'card' | 'pix' | 'loyalty';

export function AdminCounterMode() {
  const { services, barbers, addAppointment, getAvailableSlots } = useDataStore();
  const loyalty = useLoyaltyStore();
  
  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  // Wizard state
  const [currentStep, setCurrentStep] = useState<Step>('client');
  
  // Client state
  const [clientSearch, setClientSearch] = useState('');
  const [selectedClient, setSelectedClient] = useState<typeof mockClientsDB[0] | null>(null);
  const [isWalkIn, setIsWalkIn] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  
  // Service state
  const [selectedServices, setSelectedServices] = useState<Service[]>([]);
  
  // Barber state
  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(null);
  
  // Date/Time state
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedTime, setSelectedTime] = useState('');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  
  // Payment state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [discount, setDiscount] = useState(0);
  
  // Notes
  const [notes, setNotes] = useState('');
  
  // Points
  const [earnedPoints, setEarnedPoints] = useState(0);
  
  // Today's appointments preview
  const { appointments } = useDataStore();
  const todayAppointments = appointments.filter(a => a.date === format(new Date(), 'yyyy-MM-dd'));
  
  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // ESC to exit fullscreen
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
      // F11 to toggle fullscreen
      if (e.key === 'F11') {
        e.preventDefault();
        setIsFullscreen(!isFullscreen);
      }
      // F2 for new appointment
      if (e.key === 'F2') {
        e.preventDefault();
        resetAndStartNew();
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);
  
  // Update available slots when barber or date changes
  useEffect(() => {
    if (selectedBarber) {
      const slots = getAvailableSlots(selectedBarber.id, selectedDate);
      setAvailableSlots(slots);
    }
  }, [selectedBarber, selectedDate, getAvailableSlots]);
  
  // Filter clients
  const filteredClients = clientSearch.length >= 2
    ? mockClientsDB.filter(c => 
        c.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
        c.phone.includes(clientSearch.replace(/\D/g, ''))
      )
    : [];
  
  const resetAndStartNew = () => {
    setCurrentStep('client');
    setSelectedClient(null);
    setIsWalkIn(false);
    setWalkInName('');
    setWalkInPhone('');
    setSelectedServices([]);
    setSelectedBarber(null);
    setSelectedTime('');
    setPaymentMethod('cash');
    setDiscount(0);
    setNotes('');
    setClientSearch('');
  };
  
  const getTotalPrice = () => {
    return selectedServices.reduce((acc, s) => acc + s.price, 0);
  };
  
  const getTotalDuration = () => {
    return selectedServices.reduce((acc, s) => acc + s.duration, 0);
  };
  
  const getFinalPrice = () => {
    return getTotalPrice() - discount;
  };
  
  const handleAddService = (service: Service) => {
    if (!selectedServices.find(s => s.id === service.id)) {
      setSelectedServices([...selectedServices, service]);
    }
  };
  
  const handleRemoveService = (serviceId: string) => {
    setSelectedServices(selectedServices.filter(s => s.id !== serviceId));
  };
  
  const handleConfirm = () => {
    if (!selectedBarber || selectedServices.length === 0 || !selectedTime) return;
    
    const clientName = isWalkIn ? walkInName : (selectedClient?.name || 'Cliente');
    const clientId = isWalkIn ? 'walk-in' : (selectedClient?.id || 'unknown');
    
    // Create appointment for each service or combine them
    const mainService = selectedServices[0];
    
    const appointment = addAppointment({
      clientId,
      clientName,
      barberId: selectedBarber.id,
      barberName: selectedBarber.name,
      barberAvatar: selectedBarber.avatar,
      serviceId: mainService.id,
      serviceName: selectedServices.length > 1 
        ? `${mainService.name} +${selectedServices.length - 1}` 
        : mainService.name,
      servicePrice: getFinalPrice(),
      date: selectedDate,
      time: selectedTime,
      duration: getTotalDuration(),
      status: 'confirmed',
      notes: notes + (selectedServices.length > 1 ? ` | Serviços: ${selectedServices.map(s => s.name).join(', ')}` : ''),
    });
    
    // Calculate and award points for registered clients
    let pointsEarned = 0;
    if (!isWalkIn && selectedClient) {
      // Initialize client if needed
      if (!loyalty.getClientLoyalty(selectedClient.id)) {
        loyalty.initializeClient(selectedClient.id);
      }
      
      // Award points for each service
      selectedServices.forEach(service => {
        const servicePoints = loyalty.earnPointsFromPurchase(
          selectedClient.id,
          service.price,
          service.category,
          appointment.id
        );
        pointsEarned += servicePoints;
      });
      
      // Record visit
      loyalty.recordVisit(selectedClient.id);
      
      setEarnedPoints(pointsEarned);
    }
    
    toast.success('Agendamento criado com sucesso!', {
      description: `Código: ${appointment.confirmationCode}${pointsEarned > 0 ? ` | +${pointsEarned} pontos` : ''}`,
    });
    
    setCurrentStep('confirm');
  };
  
  const handlePrint = () => {
    toast.info('Imprimindo comprovante...');
  };
  
  const steps: { id: Step; label: string; icon: React.ElementType }[] = [
    { id: 'client', label: 'Cliente', icon: User },
    { id: 'service', label: 'Serviço', icon: Scissors },
    { id: 'barber', label: 'Barbeiro', icon: User },
    { id: 'datetime', label: 'Data/Hora', icon: Calendar },
    { id: 'payment', label: 'Pagamento', icon: CreditCard },
  ];
  
  const canProceed = () => {
    switch (currentStep) {
      case 'client':
        return isWalkIn ? (walkInName && walkInPhone) : selectedClient !== null;
      case 'service':
        return selectedServices.length > 0;
      case 'barber':
        return selectedBarber !== null;
      case 'datetime':
        return selectedTime !== '';
      case 'payment':
        return true;
      default:
        return false;
    }
  };
  
  const handleNext = () => {
    const currentIndex = steps.findIndex(s => s.id === currentStep);
    if (currentIndex < steps.length - 1) {
      setCurrentStep(steps[currentIndex + 1].id);
    }
  };
  
  const handleBack = () => {
    const currentIndex = steps.findIndex(s => s.id === currentStep);
    if (currentIndex > 0) {
      setCurrentStep(steps[currentIndex - 1].id);
    }
  };
  
  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };
  
  return (
    <div className={`min-h-screen bg-dark flex ${isFullscreen ? 'fixed inset-0 z-50' : ''}`}>
      {!isFullscreen && <Sidebar type="admin" />}
      
      <main className={`flex-1 ${!isFullscreen ? 'lg:ml-64' : ''} flex flex-col`}>
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-dark-card border-b border-dark-border p-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {!isFullscreen && (
                <>
                  <Link to="/admin/dashboard">
                    <Button variant="ghost" size="sm" className="text-white/60 hover:text-white">
                      <ChevronLeft className="w-5 h-5" />
                    </Button>
                  </Link>
                  <div>
                    <h1 className="text-xl font-bold text-white">Modo Balcão</h1>
                    <p className="text-white/60 text-sm">Atendimento rápido</p>
                  </div>
                </>
              )}
              {isFullscreen && (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gold/10 flex items-center justify-center">
                    <Zap className="w-5 h-5 text-gold" />
                  </div>
                  <div>
                    <h1 className="text-xl font-bold text-white">Retro Barber</h1>
                    <p className="text-white/60 text-sm">Modo Balcão - Atendimento Rápido</p>
                  </div>
                </div>
              )}
            </div>
            
            <div className="flex items-center gap-2">
              {/* Today's stats */}
              <div className="hidden md:flex items-center gap-4 mr-4 px-4 py-2 bg-dark rounded-lg">
                <div className="text-center">
                  <p className="text-gold font-bold">{todayAppointments.length}</p>
                  <p className="text-white/40 text-xs">Hoje</p>
                </div>
                <div className="w-px h-8 bg-dark-border" />
                <div className="text-center">
                  <p className="text-green-400 font-bold">
                    R$ {todayAppointments.reduce((acc, a) => acc + a.servicePrice, 0)}
                  </p>
                  <p className="text-white/40 text-xs">Receita</p>
                </div>
              </div>
              
              <Button
                variant="outline"
                size="sm"
                onClick={toggleFullscreen}
                className="border-dark-border text-white hover:bg-dark"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-4 h-4 mr-2" />
                    Sair Fullscreen
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-4 h-4 mr-2" />
                    Fullscreen
                  </>
                )}
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={resetAndStartNew}
                className="border-gold text-gold hover:bg-gold hover:text-dark"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Novo (F2)
              </Button>
            </div>
          </div>
          
          {/* Progress Steps */}
          <div className="flex items-center justify-center gap-2 mt-4">
            {steps.map((step, index) => {
              const StepIcon = step.icon;
              const isActive = step.id === currentStep;
              const isCompleted = steps.findIndex(s => s.id === currentStep) > index;
              
              return (
                <div key={step.id} className="flex items-center">
                  <button
                    onClick={() => {
                      // Only allow going back to completed steps
                      if (isCompleted || step.id === currentStep) {
                        setCurrentStep(step.id);
                      }
                    }}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                      isActive
                        ? 'bg-gold text-dark'
                        : isCompleted
                        ? 'bg-gold/20 text-gold'
                        : 'bg-dark text-white/40'
                    }`}
                  >
                    <StepIcon className="w-4 h-4" />
                    <span className="hidden sm:inline text-sm font-medium">{step.label}</span>
                    {isCompleted && <Check className="w-4 h-4" />}
                  </button>
                  {index < steps.length - 1 && (
                    <div className={`w-8 h-0.5 mx-1 ${
                      isCompleted ? 'bg-gold' : 'bg-dark-border'
                    }`} />
                  )}
                </div>
              );
            })}
          </div>
        </motion.header>
        
        {/* Main Content */}
        <div className="flex-1 p-4 lg:p-6 overflow-auto">
          <AnimatePresence mode="wait">
            {/* STEP 1: CLIENT */}
            {currentStep === 'client' && (
              <motion.div
                key="client"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="max-w-4xl mx-auto"
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Search Client */}
                  <Card className="bg-dark-card border-dark-border">
                    <CardContent className="p-6">
                      <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                        <Search className="w-5 h-5 text-gold" />
                        Buscar Cliente
                      </h2>
                      
                      <div className="relative mb-4">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                        <Input
                          type="text"
                          placeholder="Digite nome ou telefone..."
                          value={clientSearch}
                          onChange={(e) => setClientSearch(e.target.value)}
                          className="pl-10 bg-dark border-dark-border text-white text-lg"
                          autoFocus
                        />
                      </div>
                      
                      {/* Client Results */}
                      <div className="space-y-2 max-h-64 overflow-auto">
                        {filteredClients.map((client) => {
                          const clientLoyalty = loyalty.getClientLoyalty(client.id);
                          const levelConfig = clientLoyalty ? LOYALTY_LEVELS[clientLoyalty.level] : null;
                          
                          return (
                            <button
                              key={client.id}
                              onClick={() => {
                                setSelectedClient(client);
                                setIsWalkIn(false);
                              }}
                              className={`w-full p-3 rounded-lg flex items-center gap-3 transition-all ${
                                selectedClient?.id === client.id
                                  ? 'bg-gold/20 border border-gold'
                                  : 'bg-dark hover:bg-dark-border'
                              }`}
                            >
                              <div className="w-10 h-10 rounded-full bg-gold/10 flex items-center justify-center">
                                <User className="w-5 h-5 text-gold" />
                              </div>
                              <div className="flex-1 text-left">
                                <p className="text-white font-medium">{client.name}</p>
                                <p className="text-white/60 text-sm">{client.phone}</p>
                              </div>
                              <div className="text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <p className="text-gold text-sm">{client.visits} visitas</p>
                                  {levelConfig && (
                                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                      clientLoyalty?.level === 'bronze' ? 'bg-amber-700/30 text-amber-600' :
                                      clientLoyalty?.level === 'silver' ? 'bg-slate-400/30 text-slate-300' :
                                      clientLoyalty?.level === 'gold' ? 'bg-yellow-500/30 text-yellow-400' :
                                      clientLoyalty?.level === 'diamond' ? 'bg-cyan-400/30 text-cyan-300' :
                                      'bg-purple-500/30 text-purple-400'
                                    }`}>
                                      {levelConfig.name}
                                    </span>
                                  )}
                                </div>
                                <p className="text-white/40 text-xs">Favorito: {barbers.find(b => b.id === client.favoriteBarber)?.name}</p>
                                {clientLoyalty && (
                                  <p className="text-gold/70 text-xs">{clientLoyalty.availablePoints} pts disponíveis</p>
                                )}
                              </div>
                            </button>
                          );
                        })}
                        
                        {clientSearch.length >= 2 && filteredClients.length === 0 && (
                          <div className="text-center py-4">
                            <p className="text-white/60">Nenhum cliente encontrado</p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                  
                  {/* Walk-in / New Client */}
                  <Card className="bg-dark-card border-dark-border">
                    <CardContent className="p-6">
                      <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                        <UserPlus className="w-5 h-5 text-gold" />
                        Cliente sem Cadastro
                      </h2>
                      
                      <button
                        onClick={() => {
                          setIsWalkIn(true);
                          setSelectedClient(null);
                        }}
                        className={`w-full p-4 rounded-lg border-2 border-dashed transition-all mb-4 ${
                          isWalkIn
                            ? 'border-gold bg-gold/10'
                            : 'border-dark-border hover:border-gold/50'
                        }`}
                      >
                        <div className="flex flex-col items-center gap-2">
                          <UserPlus className="w-8 h-8 text-gold" />
                          <span className="text-white font-medium">Walk-in (Sem cadastro)</span>
                        </div>
                      </button>
                      
                      {isWalkIn && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          className="space-y-4"
                        >
                          <div>
                            <label className="text-white/60 text-sm mb-1 block">Nome</label>
                            <Input
                              type="text"
                              placeholder="Nome do cliente"
                              value={walkInName}
                              onChange={(e) => setWalkInName(e.target.value)}
                              className="bg-dark border-dark-border text-white"
                            />
                          </div>
                          <div>
                            <label className="text-white/60 text-sm mb-1 block">Telefone</label>
                            <Input
                              type="tel"
                              placeholder="(11) 99999-9999"
                              value={walkInPhone}
                              onChange={(e) => {
                                let value = e.target.value.replace(/\D/g, '');
                                if (value.length <= 11) {
                                  value = value.replace(/(\d{2})(\d)/, '($1) $2');
                                  value = value.replace(/(\d{5})(\d)/, '$1-$2');
                                  setWalkInPhone(value);
                                }
                              }}
                              className="bg-dark border-dark-border text-white"
                            />
                          </div>
                        </motion.div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </motion.div>
            )}
            
            {/* STEP 2: SERVICE */}
            {currentStep === 'service' && (
              <motion.div
                key="service"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                {/* Selected Services Summary */}
                {selectedServices.length > 0 && (
                  <Card className="bg-gold/10 border-gold mb-6">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-white/60 text-sm">Serviços selecionados</p>
                          <p className="text-white font-medium">
                            {selectedServices.map(s => s.name).join(' + ')}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-gold text-2xl font-bold">R$ {getTotalPrice()}</p>
                          <p className="text-white/60 text-sm">{getTotalDuration()} min</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
                
                {/* Services Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
                  {services.filter(s => s.isActive).map((service) => {
                    const isSelected = selectedServices.find(s => s.id === service.id);
                    
                    return (
                      <button
                        key={service.id}
                        onClick={() => handleAddService(service)}
                        className={`p-4 rounded-xl border-2 transition-all text-left ${
                          isSelected
                            ? 'border-gold bg-gold/10'
                            : 'border-dark-border bg-dark-card hover:border-gold/50'
                        }`}
                      >
                        <div className="w-12 h-12 rounded-lg overflow-hidden mb-3">
                          <img
                            src={service.image}
                            alt={service.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <h3 className="text-white font-medium text-sm mb-1">{service.name}</h3>
                        <p className="text-gold font-bold">R$ {service.price}</p>
                        <p className="text-white/40 text-xs">{service.duration} min</p>
                        
                        {isSelected && (
                          <div className="mt-2 flex items-center gap-1 text-gold text-xs">
                            <Check className="w-3 h-3" />
                            Selecionado
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
                
                {/* Selected Services List with Remove */}
                {selectedServices.length > 0 && (
                  <div className="mt-6">
                    <h3 className="text-white/60 text-sm mb-3">Clique para remover:</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedServices.map((service) => (
                        <button
                          key={service.id}
                          onClick={() => handleRemoveService(service.id)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gold/20 text-gold hover:bg-red-500/20 hover:text-red-400 transition-colors"
                        >
                          <span className="text-sm">{service.name}</span>
                          <X className="w-4 h-4" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
            
            {/* STEP 3: BARBER */}
            {currentStep === 'barber' && (
              <motion.div
                key="barber"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                {/* Suggest favorite barber */}
                {!isWalkIn && selectedClient?.favoriteBarber && (
                  <Card className="bg-gold/10 border-gold mb-6">
                    <CardContent className="p-4">
                      <p className="text-white/60 text-sm mb-2">Barbeiro favorito do cliente</p>
                      <button
                        onClick={() => {
                          const favBarber = barbers.find(b => b.id === selectedClient.favoriteBarber);
                          if (favBarber) setSelectedBarber(favBarber);
                        }}
                        className="flex items-center gap-3"
                      >
                        <img
                          src={barbers.find(b => b.id === selectedClient.favoriteBarber)?.avatar}
                          alt=""
                          className="w-10 h-10 rounded-full object-cover"
                        />
                        <div className="text-left">
                          <p className="text-white font-medium">
                            {barbers.find(b => b.id === selectedClient.favoriteBarber)?.name}
                          </p>
                          <p className="text-gold text-sm">Clique para selecionar</p>
                        </div>
                      </button>
                    </CardContent>
                  </Card>
                )}
                
                {/* Barbers Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {barbers.filter(b => b.isActive).map((barber) => (
                    <button
                      key={barber.id}
                      onClick={() => setSelectedBarber(barber)}
                      className={`p-4 rounded-xl border-2 transition-all text-center ${
                        selectedBarber?.id === barber.id
                          ? 'border-gold bg-gold/10'
                          : 'border-dark-border bg-dark-card hover:border-gold/50'
                      }`}
                    >
                      <div className="w-20 h-20 rounded-full overflow-hidden mx-auto mb-3">
                        <img
                          src={barber.avatar}
                          alt={barber.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <h3 className="text-white font-medium">{barber.name}</h3>
                      <div className="flex items-center justify-center gap-1 mt-1">
                        <Star className="w-4 h-4 text-gold fill-gold" />
                        <span className="text-white text-sm">{barber.rating}</span>
                      </div>
                      <div className="flex flex-wrap justify-center gap-1 mt-2">
                        {barber.specialties.slice(0, 2).map(s => (
                          <span key={s} className="px-2 py-0.5 rounded-full bg-gold/10 text-gold text-xs">
                            {s}
                          </span>
                        ))}
                      </div>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
            
            {/* STEP 4: DATE/TIME */}
            {currentStep === 'datetime' && (
              <motion.div
                key="datetime"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="max-w-4xl mx-auto"
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Date Selection */}
                  <Card className="bg-dark-card border-dark-border">
                    <CardContent className="p-6">
                      <h2 className="text-lg font-semibold text-white mb-4">Data</h2>
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => {
                          setSelectedDate(e.target.value);
                          setSelectedTime('');
                        }}
                        className="w-full bg-dark border border-dark-border rounded-lg p-3 text-white"
                      />
                      
                      {/* Quick date buttons */}
                      <div className="flex gap-2 mt-4">
                        <button
                          onClick={() => {
                            setSelectedDate(format(new Date(), 'yyyy-MM-dd'));
                            setSelectedTime('');
                          }}
                          className="px-3 py-2 rounded-lg bg-dark text-white text-sm hover:bg-gold/20 hover:text-gold transition-colors"
                        >
                          Hoje
                        </button>
                        <button
                          onClick={() => {
                            const tomorrow = new Date();
                            tomorrow.setDate(tomorrow.getDate() + 1);
                            setSelectedDate(format(tomorrow, 'yyyy-MM-dd'));
                            setSelectedTime('');
                          }}
                          className="px-3 py-2 rounded-lg bg-dark text-white text-sm hover:bg-gold/20 hover:text-gold transition-colors"
                        >
                          Amanhã
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                  
                  {/* Time Slots */}
                  <Card className="bg-dark-card border-dark-border">
                    <CardContent className="p-6">
                      <h2 className="text-lg font-semibold text-white mb-4">
                        Horários Disponíveis
                        {selectedBarber && (
                          <span className="text-white/60 text-sm font-normal ml-2">
                            - {selectedBarber.name}
                          </span>
                        )}
                      </h2>
                      
                      {availableSlots.length > 0 ? (
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                          {availableSlots.map((time) => (
                            <button
                              key={time}
                              onClick={() => setSelectedTime(time)}
                              className={`p-3 rounded-lg text-center transition-all ${
                                selectedTime === time
                                  ? 'bg-gold text-dark font-bold'
                                  : 'bg-dark text-white hover:bg-gold/20 hover:text-gold'
                              }`}
                            >
                              {time}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-8">
                          <Clock className="w-12 h-12 text-white/20 mx-auto mb-2" />
                          <p className="text-white/60">Nenhum horário disponível</p>
                          <p className="text-white/40 text-sm">Tente outra data ou barbeiro</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
                
                {/* Today's Schedule Preview */}
                {selectedDate === format(new Date(), 'yyyy-MM-dd') && (
                  <Card className="bg-dark-card border-dark-border mt-6">
                    <CardContent className="p-4">
                      <h3 className="text-white/60 text-sm mb-3 flex items-center gap-2">
                        <History className="w-4 h-4" />
                        Agenda de hoje - {selectedBarber?.name}
                      </h3>
                      <div className="flex gap-2 overflow-x-auto pb-2">
                        {todayAppointments
                          .filter(a => a.barberId === selectedBarber?.id)
                          .sort((a, b) => a.time.localeCompare(b.time))
                          .map(apt => (
                            <div
                              key={apt.id}
                              className="flex-shrink-0 px-3 py-2 rounded-lg bg-dark text-sm"
                            >
                              <span className="text-gold font-medium">{apt.time}</span>
                              <span className="text-white/60 ml-2">{apt.clientName}</span>
                            </div>
                          ))}
                        {todayAppointments.filter(a => a.barberId === selectedBarber?.id).length === 0 && (
                          <span className="text-white/40 text-sm">Nenhum agendamento hoje</span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </motion.div>
            )}
            
            {/* STEP 5: PAYMENT */}
            {currentStep === 'payment' && (
              <motion.div
                key="payment"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="max-w-2xl mx-auto"
              >
                {/* Summary */}
                <Card className="bg-dark-card border-dark-border mb-6">
                  <CardContent className="p-6">
                    <h2 className="text-lg font-semibold text-white mb-4">Resumo do Agendamento</h2>
                    
                    <div className="space-y-3">
                      <div className="flex justify-between text-white">
                        <span>Cliente:</span>
                        <span className="font-medium">
                          {isWalkIn ? walkInName : selectedClient?.name}
                        </span>
                      </div>
                      <div className="flex justify-between text-white">
                        <span>Serviço(s):</span>
                        <span className="font-medium">
                          {selectedServices.map(s => s.name).join(', ')}
                        </span>
                      </div>
                      <div className="flex justify-between text-white">
                        <span>Barbeiro:</span>
                        <span className="font-medium">{selectedBarber?.name}</span>
                      </div>
                      <div className="flex justify-between text-white">
                        <span>Data/Hora:</span>
                        <span className="font-medium">
                          {format(parseISO(selectedDate), 'dd/MM/yyyy')} às {selectedTime}
                        </span>
                      </div>
                      <div className="flex justify-between text-white">
                        <span>Duração:</span>
                        <span className="font-medium">{getTotalDuration()} minutos</span>
                      </div>
                    </div>
                    
                    <div className="border-t border-dark-border mt-4 pt-4">
                      <div className="flex justify-between text-white text-lg">
                        <span>Subtotal:</span>
                        <span>R$ {getTotalPrice()}</span>
                      </div>
                      
                      {/* Loyalty Level Discount */}
                      {!isWalkIn && selectedClient && (() => {
                        const clientLoyalty = loyalty.getClientLoyalty(selectedClient.id);
                        if (!clientLoyalty) return null;
                        const levelConfig = LOYALTY_LEVELS[clientLoyalty.level];
                        if (levelConfig.discount === 0) return null;
                        const autoDiscount = Math.round(getTotalPrice() * (levelConfig.discount / 100));
                        
                        return (
                          <div className="mt-3 p-3 bg-gold/10 rounded-lg border border-gold/30">
                            <div className="flex items-center gap-2 mb-1">
                              <Star className="w-4 h-4 text-gold" />
                              <span className="text-gold text-sm font-medium">
                                Desconto {levelConfig.name} ({levelConfig.discount}%)
                              </span>
                            </div>
                            <div className="flex justify-between text-white">
                              <span className="text-white/60 text-sm">- R$ {autoDiscount}</span>
                              <button 
                                onClick={() => setDiscount(autoDiscount)}
                                className="text-gold text-xs hover:underline"
                              >
                                Aplicar
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                      
                      {/* Manual Discount */}
                      <div className="mt-3">
                        <label className="text-white/60 text-sm">Desconto Manual (R$)</label>
                        <Input
                          type="number"
                          value={discount}
                          onChange={(e) => setDiscount(Number(e.target.value))}
                          className="bg-dark border-dark-border text-white mt-1"
                          placeholder="0,00"
                        />
                      </div>
                      
                      {/* Points Preview */}
                      {!isWalkIn && selectedClient && (() => {
                        const clientLoyalty = loyalty.getClientLoyalty(selectedClient.id);
                        if (!clientLoyalty) return null;
                        const levelConfig = LOYALTY_LEVELS[clientLoyalty.level];
                        const basePoints = Math.floor(getFinalPrice());
                        const bonusPoints = selectedServices.reduce((acc, s) => {
                          const serviceBonus = { corte: 0, barba: 0, combo: 5, tratamento: 10, vip: 20 };
                          return acc + (serviceBonus[s.category as keyof typeof serviceBonus] || 0);
                        }, 0);
                        const totalPoints = Math.floor((basePoints + bonusPoints) * levelConfig.pointsMultiplier);
                        
                        return (
                          <div className="mt-3 p-3 bg-green-500/10 rounded-lg border border-green-500/30">
                            <div className="flex items-center gap-2 mb-1">
                              <TrendingUp className="w-4 h-4 text-green-400" />
                              <span className="text-green-400 text-sm font-medium">
                                Pontos a ganhar
                              </span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-white font-bold text-lg">+{totalPoints} pts</span>
                              <span className="text-white/40 text-xs">
                                {levelConfig.pointsMultiplier > 1 && `${levelConfig.pointsMultiplier}x multiplicador`}
                              </span>
                            </div>
                          </div>
                        );
                      })()}
                      
                      <div className="flex justify-between text-gold text-2xl font-bold mt-4">
                        <span>Total:</span>
                        <span>R$ {getFinalPrice()}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                {/* Payment Methods */}
                <Card className="bg-dark-card border-dark-border">
                  <CardContent className="p-6">
                    <h2 className="text-lg font-semibold text-white mb-4">Forma de Pagamento</h2>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <button
                        onClick={() => setPaymentMethod('cash')}
                        className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${
                          paymentMethod === 'cash'
                            ? 'border-gold bg-gold/10'
                            : 'border-dark-border hover:border-gold/50'
                        }`}
                      >
                        <Banknote className="w-8 h-8 text-gold" />
                        <span className="text-white text-sm">Dinheiro</span>
                      </button>
                      
                      <button
                        onClick={() => setPaymentMethod('card')}
                        className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${
                          paymentMethod === 'card'
                            ? 'border-gold bg-gold/10'
                            : 'border-dark-border hover:border-gold/50'
                        }`}
                      >
                        <CreditCard className="w-8 h-8 text-gold" />
                        <span className="text-white text-sm">Cartão</span>
                      </button>
                      
                      <button
                        onClick={() => setPaymentMethod('pix')}
                        className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${
                          paymentMethod === 'pix'
                            ? 'border-gold bg-gold/10'
                            : 'border-dark-border hover:border-gold/50'
                        }`}
                      >
                        <QrCode className="w-8 h-8 text-gold" />
                        <span className="text-white text-sm">PIX</span>
                      </button>
                      
                      {!isWalkIn && selectedClient && (
                        <button
                          onClick={() => setPaymentMethod('loyalty')}
                          className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${
                            paymentMethod === 'loyalty'
                              ? 'border-gold bg-gold/10'
                              : 'border-dark-border hover:border-gold/50'
                          }`}
                        >
                          <Star className="w-8 h-8 text-gold" />
                          <span className="text-white text-sm">Pontos</span>
                        </button>
                      )}
                    </div>
                    
                    {/* Notes */}
                    <div className="mt-6">
                      <label className="text-white/60 text-sm">Observações</label>
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Alguma observação especial..."
                        className="w-full bg-dark border border-dark-border rounded-lg p-3 text-white mt-1 resize-none"
                        rows={2}
                      />
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
            
            {/* STEP 6: CONFIRMATION */}
            {currentStep === 'confirm' && (
              <motion.div
                key="confirm"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="max-w-md mx-auto text-center"
              >
                <div className="w-24 h-24 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-6">
                  <Check className="w-12 h-12 text-green-400" />
                </div>
                
                <h2 className="text-2xl font-bold text-white mb-2">
                  Agendamento Confirmado!
                </h2>
                <p className="text-white/60 mb-6">
                  O agendamento foi criado com sucesso.
                </p>
                
                {/* Points Earned Card */}
                {!isWalkIn && selectedClient && earnedPoints > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                  >
                    <Card className="bg-gradient-to-br from-gold/20 to-gold/5 border-gold mb-6 overflow-hidden relative">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-gold/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                      <CardContent className="p-6 relative">
                        <div className="flex items-center justify-center gap-2 mb-3">
                          <Star className="w-6 h-6 text-gold fill-gold" />
                          <span className="text-gold font-bold text-lg">Parabéns!</span>
                          <Star className="w-6 h-6 text-gold fill-gold" />
                        </div>
                        
                        <p className="text-white/80 mb-4">
                          Você ganhou pontos nesta compra
                        </p>
                        
                        <div className="text-5xl font-bold text-gold mb-2">
                          +{earnedPoints}
                        </div>
                        <p className="text-white/60 text-sm mb-4">pontos</p>
                        
                        {/* Current Level */}
                        {(() => {
                          const clientLoyalty = loyalty.getClientLoyalty(selectedClient.id);
                          if (!clientLoyalty) return null;
                          const levelConfig = LOYALTY_LEVELS[clientLoyalty.level];
                          const nextLevel = Object.values(LOYALTY_LEVELS).find(
                            l => l.minPoints > clientLoyalty.lifetimePoints
                          );
                          const progress = nextLevel 
                            ? ((clientLoyalty.lifetimePoints - levelConfig.minPoints) / 
                               (nextLevel.minPoints - levelConfig.minPoints)) * 100
                            : 100;
                          
                          return (
                            <div className="bg-dark/50 rounded-lg p-4">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-white/60 text-sm">Nível Atual</span>
                                <span className="text-gold font-bold">{levelConfig.name}</span>
                              </div>
                              <div className="h-2 bg-dark rounded-full overflow-hidden mb-2">
                                <div 
                                  className="h-full bg-gradient-to-r from-gold to-gold-light rounded-full transition-all"
                                  style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
                                />
                              </div>
                              <div className="flex justify-between text-xs">
                                <span className="text-white/40">
                                  {clientLoyalty.lifetimePoints} pts
                                </span>
                                <span className="text-white/40">
                                  {nextLevel ? `${nextLevel.minPoints} pts` : 'Máximo'}
                                </span>
                              </div>
                              <div className="mt-3 pt-3 border-t border-dark-border">
                                <div className="flex items-center justify-between">
                                  <span className="text-white/60 text-sm">Saldo disponível</span>
                                  <span className="text-gold font-bold text-lg">
                                    {clientLoyalty.availablePoints} pts
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </CardContent>
                    </Card>
                  </motion.div>
                )}
                
                <Card className="bg-dark-card border-dark-border mb-6">
                  <CardContent className="p-6 text-left">
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-white/60">Cliente:</span>
                        <span className="text-white">
                          {isWalkIn ? walkInName : selectedClient?.name}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-white/60">Serviço:</span>
                        <span className="text-white">
                          {selectedServices.map(s => s.name).join(', ')}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-white/60">Barbeiro:</span>
                        <span className="text-white">{selectedBarber?.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-white/60">Data/Hora:</span>
                        <span className="text-white">
                          {format(parseISO(selectedDate), 'dd/MM')} às {selectedTime}
                        </span>
                      </div>
                      <div className="flex justify-between text-lg font-bold border-t border-dark-border pt-2 mt-2">
                        <span className="text-gold">Total:</span>
                        <span className="text-gold">R$ {getFinalPrice()}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                <div className="flex gap-3">
                  <Button
                    onClick={handlePrint}
                    variant="outline"
                    className="flex-1 border-dark-border text-white hover:bg-dark"
                  >
                    <Printer className="w-4 h-4 mr-2" />
                    Imprimir
                  </Button>
                  <Button
                    onClick={resetAndStartNew}
                    className="flex-1 bg-gold text-dark hover:bg-gold-light"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Novo Agendamento
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        
        {/* Footer Actions */}
        {currentStep !== 'confirm' && (
          <div className="bg-dark-card border-t border-dark-border p-4">
            <div className="flex justify-between max-w-4xl mx-auto">
              <Button
                variant="outline"
                onClick={handleBack}
                disabled={currentStep === 'client'}
                className="border-dark-border text-white hover:bg-dark disabled:opacity-50"
              >
                Voltar
              </Button>
              
              <Button
                onClick={currentStep === 'payment' ? handleConfirm : handleNext}
                disabled={!canProceed()}
                className="bg-gold text-dark hover:bg-gold-light disabled:opacity-50"
              >
                {currentStep === 'payment' ? (
                  <>
                    <Check className="w-4 h-4 mr-2" />
                    Confirmar Agendamento
                  </>
                ) : (
                  <>
                    Avançar
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
