import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Calendar,
  Clock,
  User,
  ListTodo,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Sidebar } from '@/components/layout/Sidebar';
import { useAuthStore } from '@/store/authStore';
import { useDataStore } from '@/store/dataStore';
import { useAIAssistantStore } from '@/store/aiAssistantStore';
import { toast } from 'sonner';
import { format, addDays, startOfWeek, addWeeks, subWeeks, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

type Step = 'service' | 'barber' | 'datetime' | 'confirm';

export function ClientSchedule() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { services, barbers, addAppointment, getAvailableSlots } = useDataStore();
  const { addWaitlistEntry } = useAIAssistantStore();
  
  const [currentStep, setCurrentStep] = useState<Step>('service');
  const [selectedService, setSelectedService] = useState<string>('');
  const [selectedBarber, setSelectedBarber] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [currentWeek, setCurrentWeek] = useState(new Date());
  
  // Waitlist form state
  const [showWaitlistForm, setShowWaitlistForm] = useState(false);
  const [waitlistPhone, setWaitlistPhone] = useState(user?.phone || '');
  const [waitlistNotes, setWaitlistNotes] = useState('');
  const [waitlistUrgency, setWaitlistUrgency] = useState<'low' | 'normal' | 'high'>('normal');
  const [waitlistSubmitted, setWaitlistSubmitted] = useState(false);

  const steps: { id: Step; label: string }[] = [
    { id: 'service', label: 'Serviço' },
    { id: 'barber', label: 'Barbeiro' },
    { id: 'datetime', label: 'Data e Hora' },
    { id: 'confirm', label: 'Confirmar' },
  ];

  const service = services.find(s => s.id === selectedService);
  const barber = barbers.find(b => b.id === selectedBarber);

  const generateWeekDays = () => {
    const start = startOfWeek(currentWeek, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  };

  const weekDays = generateWeekDays();
  const availableSlots = selectedBarber && selectedDate 
    ? getAvailableSlots(selectedBarber, selectedDate)
    : [];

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

  const handleConfirm = () => {
    if (!service || !barber || !selectedDate || !selectedTime) return;

    const appointment = addAppointment({
      clientId: user?.id || '',
      clientName: user?.name || '',
      barberId: barber.id,
      barberName: barber.name,
      barberAvatar: barber.avatar,
      serviceId: service.id,
      serviceName: service.name,
      servicePrice: service.price,
      date: selectedDate,
      time: selectedTime,
      duration: service.duration,
      status: 'pending',
      notes,
    });

    toast.success('Agendamento realizado com sucesso!', {
      description: `Código: ${appointment.confirmationCode}`,
    });
    
    navigate('/client/appointments');
  };

  const canProceed = () => {
    switch (currentStep) {
      case 'service': return selectedService;
      case 'barber': return selectedBarber;
      case 'datetime': return (selectedDate && selectedTime) || waitlistSubmitted;
      case 'confirm': return true;
      default: return false;
    }
  };
  
  const handleAddToWaitlist = async () => {
    const service = services.find(s => s.id === selectedService);
    if (!service) return;
    
    const entryData = {
      tenantId: 'default',
      clientPhone: waitlistPhone.replace(/\D/g, ''),
      clientName: user?.name || 'Cliente',
      preferredService: service.name,
      preferredBarberId: selectedBarber || undefined,
      preferredDate: selectedDate || undefined,
      preferredTimeStart: selectedTime || undefined,
      preferredTimeEnd: selectedTime 
        ? `${String(parseInt(selectedTime.split(':')[0]) + 1).padStart(2, '0')}:${selectedTime.split(':')[1]}`
        : undefined,
      urgency: waitlistUrgency,
      notes: waitlistNotes || undefined,
      status: 'waiting' as const,
      notificationCount: 0,
      source: 'website' as const,
      metadata: {},
    };
    
    const success = await addWaitlistEntry(entryData);
    if (success) {
      setWaitlistSubmitted(true);
      setShowWaitlistForm(false);
      toast.success('Você foi adicionado à lista de espera!', {
        description: 'Entraremos em contato assim que houver disponibilidade.',
      });
    }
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
            <div className="flex items-center gap-2 text-white/60 mb-2">
              <Link to="/client/dashboard" className="hover:text-gold transition-colors">
                Dashboard
              </Link>
              <ChevronRight className="w-4 h-4" />
              <span className="text-gold">Agendar</span>
            </div>
            <h1 className="text-3xl font-bold text-white">Agendar Serviço</h1>
          </motion.div>

          {/* Progress */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              {steps.map((step, index) => (
                <div key={step.id} className="flex items-center">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm ${
                      steps.findIndex(s => s.id === currentStep) >= index
                        ? 'bg-gold text-dark'
                        : 'bg-dark-card text-white/40 border border-dark-border'
                    }`}
                  >
                    {steps.findIndex(s => s.id === currentStep) > index ? (
                      <Check className="w-5 h-5" />
                    ) : (
                      index + 1
                    )}
                  </div>
                  <span
                    className={`ml-2 text-sm hidden sm:block ${
                      steps.findIndex(s => s.id === currentStep) >= index
                        ? 'text-white'
                        : 'text-white/40'
                    }`}
                  >
                    {step.label}
                  </span>
                  {index < steps.length - 1 && (
                    <div
                      className={`w-12 sm:w-20 h-0.5 mx-2 sm:mx-4 ${
                        steps.findIndex(s => s.id === currentStep) > index
                          ? 'bg-gold'
                          : 'bg-dark-border'
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Step Content */}
          <AnimatePresence mode="wait">
            {currentStep === 'service' && (
              <motion.div
                key="service"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <h2 className="text-xl font-semibold text-white mb-6">
                  Escolha um serviço
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {services.filter(s => s.isActive).map((service) => (
                    <Card
                      key={service.id}
                      className={`cursor-pointer transition-all ${
                        selectedService === service.id
                          ? 'bg-gold/10 border-gold'
                          : 'bg-dark-card border-dark-border hover:border-gold/30'
                      }`}
                      onClick={() => setSelectedService(service.id)}
                    >
                      <CardContent className="p-5">
                        <div className="flex items-start gap-4">
                          <div className="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0">
                            <img
                              src={service.image}
                              alt={service.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1">
                            <h3 className="text-white font-medium">{service.name}</h3>
                            <p className="text-white/60 text-sm line-clamp-2 mt-1">
                              {service.description}
                            </p>
                            <div className="flex items-center justify-between mt-3">
                              <span className="text-gold font-bold">
                                R$ {service.price}
                              </span>
                              <span className="text-white/40 text-sm flex items-center gap-1">
                                <Clock className="w-4 h-4" />
                                {service.duration}min
                              </span>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </motion.div>
            )}

            {currentStep === 'barber' && (
              <motion.div
                key="barber"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <h2 className="text-xl font-semibold text-white mb-6">
                  Escolha um barbeiro
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {barbers.filter(b => b.isActive).map((barber) => (
                    <Card
                      key={barber.id}
                      className={`cursor-pointer transition-all ${
                        selectedBarber === barber.id
                          ? 'bg-gold/10 border-gold'
                          : 'bg-dark-card border-dark-border hover:border-gold/30'
                      }`}
                      onClick={() => setSelectedBarber(barber.id)}
                    >
                      <CardContent className="p-5 text-center">
                        <div className="w-20 h-20 rounded-full overflow-hidden mx-auto mb-4">
                          <img
                            src={barber.avatar}
                            alt={barber.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <h3 className="text-white font-medium">{barber.name}</h3>
                        <div className="flex flex-wrap justify-center gap-1 mt-2">
                          {barber.specialties.slice(0, 2).map(s => (
                            <span
                              key={s}
                              className="px-2 py-0.5 rounded-full bg-gold/10 text-gold text-xs"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                        <div className="flex items-center justify-center gap-1 mt-3">
                          <span className="text-gold">★</span>
                          <span className="text-white text-sm">{barber.rating}</span>
                          <span className="text-white/40 text-sm">
                            ({barber.totalReviews})
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </motion.div>
            )}

            {currentStep === 'datetime' && (
              <motion.div
                key="datetime"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <h2 className="text-xl font-semibold text-white mb-6">
                  Escolha data e horário
                </h2>

                {/* Calendar */}
                <Card className="bg-dark-card border-dark-border mb-6">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setCurrentWeek(subWeeks(currentWeek, 1))}
                        className="text-white/60 hover:text-white"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </Button>
                      <span className="text-white font-medium">
                        {format(weekDays[0], 'MMMM yyyy', { locale: ptBR })}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setCurrentWeek(addWeeks(currentWeek, 1))}
                        className="text-white/60 hover:text-white"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-7 gap-2">
                      {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(day => (
                        <div key={day} className="text-center text-white/40 text-sm py-2">
                          {day}
                        </div>
                      ))}
                      {weekDays.map((day) => {
                        const dateStr = format(day, 'yyyy-MM-dd');
                        const isSelected = selectedDate === dateStr;
                        const isPast = day < new Date();
                        
                        return (
                          <button
                            key={dateStr}
                            disabled={isPast}
                            onClick={() => {
                              setSelectedDate(dateStr);
                              setSelectedTime('');
                            }}
                            className={`p-3 rounded-lg text-center transition-all ${
                              isSelected
                                ? 'bg-gold text-dark'
                                : isPast
                                ? 'text-white/20 cursor-not-allowed'
                                : 'text-white hover:bg-dark-border'
                            }`}
                          >
                            <span className="text-lg font-medium">
                              {format(day, 'dd')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>

                {/* Time Slots */}
                {selectedDate && (
                  <Card className="bg-dark-card border-dark-border">
                    <CardContent className="p-6">
                      <h3 className="text-white font-medium mb-4">
                        Horários disponíveis
                      </h3>
                      {availableSlots.length > 0 ? (
                        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                          {availableSlots.map((time) => (
                            <button
                              key={time}
                              onClick={() => {
                                setSelectedTime(time);
                                setWaitlistSubmitted(false);
                              }}
                              className={`p-2 rounded-lg text-sm transition-all ${
                                selectedTime === time
                                  ? 'bg-gold text-dark font-medium'
                                  : 'bg-dark text-white hover:bg-dark-border'
                              }`}
                            >
                              {time}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-6">
                          <div className="w-16 h-16 rounded-full bg-yellow-500/10 flex items-center justify-center mx-auto mb-4">
                            <ListTodo className="w-8 h-8 text-yellow-400" />
                          </div>
                          <h4 className="text-white font-medium mb-2">
                            Nenhum horário disponível
                          </h4>
                          <p className="text-white/60 text-sm mb-4">
                            Que tal entrar na nossa lista de espera? Entraremos em contato assim que houver disponibilidade.
                          </p>
                          {!showWaitlistForm && !waitlistSubmitted && (
                            <Button
                              onClick={() => setShowWaitlistForm(true)}
                              className="bg-gold text-dark hover:bg-gold-light"
                            >
                              <ListTodo className="w-4 h-4 mr-2" />
                              Entrar na lista de espera
                            </Button>
                          )}
                          {waitlistSubmitted && (
                            <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
                              <Check className="w-5 h-5 text-green-400 mx-auto mb-2" />
                              <p className="text-green-400 font-medium">
                                Você está na lista de espera!
                              </p>
                              <p className="text-white/60 text-sm mt-1">
                                Entraremos em contato em breve.
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                      
                      {/* Waitlist Form Modal */}
                      {showWaitlistForm && (
                        <div className="mt-6 p-4 bg-dark rounded-lg border border-dark-border">
                          <div className="flex items-center justify-between mb-4">
                            <h4 className="text-white font-medium flex items-center gap-2">
                              <ListTodo className="w-5 h-5 text-gold" />
                              Lista de Espera
                            </h4>
                            <button
                              onClick={() => setShowWaitlistForm(false)}
                              className="text-white/40 hover:text-white"
                            >
                              <X className="w-5 h-5" />
                            </button>
                          </div>
                          
                          <div className="space-y-4">
                            <div>
                              <label className="text-white/60 text-sm mb-1 block">
                                Seu nome
                              </label>
                              <Input
                                value={user?.name || ''}
                                disabled
                                className="bg-dark-card border-dark-border text-white/60"
                              />
                            </div>
                            
                            <div>
                              <label className="text-white/60 text-sm mb-1 block">
                                Telefone para contato *
                              </label>
                              <Input
                                value={waitlistPhone}
                                onChange={(e) => {
                                  let value = e.target.value.replace(/\D/g, '');
                                  if (value.length <= 11) {
                                    value = value.replace(/(\d{2})(\d)/, '($1) $2');
                                    value = value.replace(/(\d{5})(\d)/, '$1-$2');
                                    setWaitlistPhone(value);
                                  }
                                }}
                                placeholder="(11) 99999-9999"
                                className="bg-dark-card border-dark-border text-white"
                              />
                            </div>
                            
                            <div>
                              <label className="text-white/60 text-sm mb-1 block">
                                Urgência
                              </label>
                              <div className="flex gap-2">
                                {[
                                  { value: 'low', label: 'Normal' },
                                  { value: 'normal', label: 'Importante' },
                                  { value: 'high', label: 'Urgente' },
                                ].map((option) => (
                                  <button
                                    key={option.value}
                                    onClick={() => setWaitlistUrgency(option.value as 'low' | 'normal' | 'high')}
                                    className={`flex-1 py-2 rounded-lg border text-sm transition-all ${
                                      waitlistUrgency === option.value
                                        ? 'border-gold bg-gold/20 text-gold'
                                        : 'border-dark-border text-white/60 hover:border-gold/50'
                                    }`}
                                  >
                                    {option.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                            
                            <div>
                              <label className="text-white/60 text-sm mb-1 block">
                                Observações (opcional)
                              </label>
                              <textarea
                                value={waitlistNotes}
                                onChange={(e) => setWaitlistNotes(e.target.value)}
                                placeholder="Alguma preferência especial?"
                                className="w-full bg-dark-card border border-dark-border rounded-lg p-3 text-white placeholder:text-white/30 focus:border-gold focus:outline-none resize-none"
                                rows={3}
                              />
                            </div>
                            
                            <div className="text-sm text-white/40">
                              <p>Preferências:</p>
                              <ul className="mt-1 space-y-1">
                                <li>• Serviço: {services.find(s => s.id === selectedService)?.name}</li>
                                {selectedBarber && (
                                  <li>• Barbeiro: {barbers.find(b => b.id === selectedBarber)?.name}</li>
                                )}
                                <li>• Data: {format(parseISO(selectedDate), 'dd/MM/yyyy')}</li>
                              </ul>
                            </div>
                            
                            <Button
                              onClick={handleAddToWaitlist}
                              disabled={!waitlistPhone || waitlistPhone.replace(/\D/g, '').length < 10}
                              className="w-full bg-gold text-dark hover:bg-gold-light disabled:opacity-50"
                            >
                              <Check className="w-4 h-4 mr-2" />
                              Confirmar inscrição
                            </Button>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </motion.div>
            )}

            {currentStep === 'confirm' && service && barber && (
              <motion.div
                key="confirm"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <h2 className="text-xl font-semibold text-white mb-6">
                  Confirme seu agendamento
                </h2>

                <Card className="bg-dark-card border-dark-border">
                  <CardContent className="p-6 space-y-6">
                    {/* Service Summary */}
                    <div className="flex items-center gap-4 pb-6 border-b border-dark-border">
                      <div className="w-16 h-16 rounded-lg overflow-hidden">
                        <img
                          src={service.image}
                          alt={service.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div>
                        <h3 className="text-white font-medium">{service.name}</h3>
                        <p className="text-white/60 text-sm">{service.duration} minutos</p>
                        <p className="text-gold font-bold">R$ {service.price}</p>
                      </div>
                    </div>

                    {/* Details */}
                    <div className="space-y-4">
                      <div className="flex items-center gap-3">
                        <User className="w-5 h-5 text-gold" />
                        <div>
                          <p className="text-white/60 text-sm">Barbeiro</p>
                          <p className="text-white">{barber.name}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Calendar className="w-5 h-5 text-gold" />
                        <div>
                          <p className="text-white/60 text-sm">Data</p>
                          <p className="text-white">
                            {selectedDate && format(parseISO(selectedDate), 'dd/MM/yyyy')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Clock className="w-5 h-5 text-gold" />
                        <div>
                          <p className="text-white/60 text-sm">Horário</p>
                          <p className="text-white">{selectedTime}</p>
                        </div>
                      </div>
                    </div>

                    {/* Notes */}
                    <div>
                      <label className="block text-white/60 text-sm mb-2">
                        Observações (opcional)
                      </label>
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Alguma preferência especial?"
                        className="w-full bg-dark border border-dark-border rounded-lg p-3 text-white placeholder:text-white/30 focus:border-gold focus:outline-none resize-none"
                        rows={3}
                      />
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Navigation Buttons */}
          <div className="flex justify-between mt-8">
            <Button
              variant="outline"
              onClick={handleBack}
              disabled={currentStep === 'service'}
              className="border-dark-border text-white hover:bg-dark"
            >
              <ChevronLeft className="w-4 h-4 mr-2" />
              Voltar
            </Button>

            {currentStep === 'confirm' ? (
              <Button
                onClick={handleConfirm}
                className="bg-gold text-dark hover:bg-gold-light font-semibold"
              >
                <Check className="w-4 h-4 mr-2" />
                Confirmar Agendamento
              </Button>
            ) : (
              <Button
                onClick={handleNext}
                disabled={!canProceed()}
                className="bg-gold text-dark hover:bg-gold-light font-semibold disabled:opacity-50"
              >
                Avançar
                <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
