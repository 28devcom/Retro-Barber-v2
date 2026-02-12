import { create } from 'zustand';
import type { 
  Service, 
  Barber, 
  Appointment, 
  Review, 
  DashboardStats,
  Transaction,
  LoyaltyReward,
  Client 
} from '@/types';
import { useAIAssistantStore } from './aiAssistantStore';

// Mock Services
const mockServices: Service[] = [
  {
    id: '1',
    name: 'Corte Clássico',
    description: 'Corte tradicional com acabamento perfeito',
    duration: 30,
    price: 45,
    category: 'corte',
    isActive: true,
    image: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=400&h=300&fit=crop',
  },
  {
    id: '2',
    name: 'Barba Premium',
    description: 'Barba completa com toalha quente e produtos premium',
    duration: 25,
    price: 35,
    category: 'barba',
    isActive: true,
    image: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=400&h=300&fit=crop',
  },
  {
    id: '3',
    name: 'Combo Elegance',
    description: 'Corte + Barba com tratamento completo',
    duration: 50,
    price: 70,
    category: 'combo',
    isActive: true,
    image: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=400&h=300&fit=crop',
  },
  {
    id: '4',
    name: 'Tratamento Capilar',
    description: 'Hidratação e cuidados especiais para seus cabelos',
    duration: 40,
    price: 55,
    category: 'tratamento',
    isActive: true,
    image: 'https://images.unsplash.com/photo-1560869713-bf09f5c7af57?w=400&h=300&fit=crop',
  },
  {
    id: '5',
    name: 'Design de Sobrancelha',
    description: 'Modelagem perfeita para realçar seu olhar',
    duration: 15,
    price: 25,
    category: 'tratamento',
    isActive: true,
    image: 'https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?w=400&h=300&fit=crop',
  },
  {
    id: '6',
    name: 'Pacote VIP',
    description: 'Experiência completa com todos os serviços',
    duration: 90,
    price: 120,
    category: 'combo',
    isActive: true,
    image: 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=400&h=300&fit=crop',
  },
];

// Mock Barbers
const mockBarbers: Barber[] = [
  {
    id: '1',
    userId: '3',
    name: 'Carlos Mendes',
    email: 'carlos@elegance.com',
    phone: '(11) 97777-7777',
    role: 'barber' as const,
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&h=200&fit=crop',
    specialties: ['Corte Clássico', 'Barba', 'Degradê'],
    bio: 'Especialista em cortes clássicos com 8 anos de experiência.',
    rating: 4.9,
    totalReviews: 156,
    experienceYears: 8,
    isActive: true,
    createdAt: '2019-01-10T00:00:00Z',
  },
  {
    id: '2',
    userId: '4',
    name: 'Ricardo Oliveira',
    email: 'ricardo@elegance.com',
    phone: '(11) 98888-8888',
    role: 'barber' as const,
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&h=200&fit=crop',
    specialties: ['Degradê', 'Navalhado', 'Barba'],
    bio: 'Mestre em degradês e estilos modernos.',
    rating: 4.8,
    totalReviews: 132,
    experienceYears: 6,
    isActive: true,
    createdAt: '2019-06-20T00:00:00Z',
  },
  {
    id: '3',
    userId: '5',
    name: 'André Santos',
    email: 'andre@elegance.com',
    phone: '(11) 96666-6666',
    role: 'barber' as const,
    avatar: 'https://images.unsplash.com/photo-1507591064344-4c6ce005b128?w=200&h=200&fit=crop',
    specialties: ['Corte Social', 'Tratamentos', 'Coloração'],
    bio: 'Especialista em tratamentos capilares e coloração.',
    rating: 4.7,
    totalReviews: 98,
    experienceYears: 5,
    isActive: true,
    createdAt: '2020-01-15T00:00:00Z',
  },
  {
    id: '4',
    userId: '6',
    name: 'Felipe Costa',
    email: 'felipe@elegance.com',
    phone: '(11) 95555-5555',
    role: 'barber' as const,
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=200&h=200&fit=crop',
    specialties: ['Barba', 'Bigode', 'Tratamento'],
    bio: 'Especialista em barbas e cuidados masculinos.',
    rating: 4.9,
    totalReviews: 87,
    experienceYears: 4,
    isActive: true,
    createdAt: '2021-03-10T00:00:00Z',
  },
];

// Mock Clients
const mockClients: Client[] = [
  {
    id: '2',
    name: 'João Silva',
    email: 'joao@email.com',
    phone: '(11) 98888-8888',
    role: 'client',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop',
    loyaltyPoints: 850,
    loyaltyLevel: 'gold',
    totalVisits: 24,
    favoriteBarberId: '1',
    createdAt: '2023-01-15T00:00:00Z',
  },
  {
    id: '7',
    name: 'Pedro Almeida',
    email: 'pedro@email.com',
    phone: '(11) 97777-7777',
    role: 'client',
    avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=100&h=100&fit=crop',
    loyaltyPoints: 450,
    loyaltyLevel: 'silver',
    totalVisits: 12,
    createdAt: '2023-03-20T00:00:00Z',
  },
  {
    id: '8',
    name: 'Marcos Lima',
    email: 'marcos@email.com',
    phone: '(11) 96666-6666',
    role: 'client',
    avatar: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=100&h=100&fit=crop',
    loyaltyPoints: 1200,
    loyaltyLevel: 'diamond',
    totalVisits: 45,
    favoriteBarberId: '2',
    createdAt: '2022-06-10T00:00:00Z',
  },
];

// Mock Appointments
const mockAppointments: Appointment[] = [
  {
    id: '1',
    clientId: '2',
    clientName: 'João Silva',
    barberId: '1',
    barberName: 'Carlos Mendes',
    barberAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop',
    serviceId: '1',
    serviceName: 'Corte Clássico',
    servicePrice: 45,
    date: '2025-02-05',
    time: '14:00',
    duration: 30,
    status: 'confirmed',
    confirmationCode: 'ELG250201',
    createdAt: '2025-02-01T10:00:00Z',
  },
  {
    id: '2',
    clientId: '2',
    clientName: 'João Silva',
    barberId: '2',
    barberName: 'Ricardo Oliveira',
    barberAvatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=100&h=100&fit=crop',
    serviceId: '3',
    serviceName: 'Combo Elegance',
    servicePrice: 70,
    date: '2025-02-12',
    time: '10:00',
    duration: 50,
    status: 'pending',
    confirmationCode: 'ELG250202',
    createdAt: '2025-02-01T11:00:00Z',
  },
  {
    id: '3',
    clientId: '2',
    clientName: 'João Silva',
    barberId: '1',
    barberName: 'Carlos Mendes',
    serviceId: '2',
    serviceName: 'Barba Premium',
    servicePrice: 35,
    date: '2025-01-20',
    time: '16:00',
    duration: 25,
    status: 'completed',
    confirmationCode: 'ELG250103',
    createdAt: '2025-01-15T09:00:00Z',
  },
];

// Mock Reviews
const mockReviews: Review[] = [
  {
    id: '1',
    clientId: '2',
    clientName: 'João Silva',
    clientAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop',
    barberId: '1',
    appointmentId: '3',
    rating: 5,
    comment: 'Atendimento excelente! Carlos é um profissional incrível.',
    createdAt: '2025-01-20T18:00:00Z',
  },
  {
    id: '2',
    clientId: '7',
    clientName: 'Pedro Almeida',
    clientAvatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=100&h=100&fit=crop',
    barberId: '2',
    appointmentId: '4',
    rating: 5,
    comment: 'Melhor degradê da cidade! Super recomendo.',
    createdAt: '2025-01-18T15:00:00Z',
  },
  {
    id: '3',
    clientId: '8',
    clientName: 'Marcos Lima',
    clientAvatar: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=100&h=100&fit=crop',
    barberId: '3',
    appointmentId: '5',
    rating: 4,
    comment: 'Ótimo atendimento, ambiente muito agradável.',
    createdAt: '2025-01-15T14:00:00Z',
  },
];

// Mock Dashboard Stats
const mockDashboardStats: DashboardStats = {
  totalRevenue: 15890,
  totalAppointments: 234,
  newClients: 28,
  occupancyRate: 78,
  revenueChange: 12.5,
  appointmentsChange: 8.3,
  clientsChange: 15.2,
};

// Mock Transactions
const mockTransactions: Transaction[] = [
  {
    id: '1',
    type: 'income',
    amount: 450,
    description: 'Agendamentos do dia',
    category: 'servicos',
    date: '2025-02-01',
    createdAt: '2025-02-01T20:00:00Z',
  },
  {
    id: '2',
    type: 'expense',
    amount: 120,
    description: 'Produtos de limpeza',
    category: 'suprimentos',
    date: '2025-02-01',
    createdAt: '2025-02-01T10:00:00Z',
  },
  {
    id: '3',
    type: 'income',
    amount: 680,
    description: 'Agendamentos do dia',
    category: 'servicos',
    date: '2025-01-31',
    createdAt: '2025-01-31T20:00:00Z',
  },
];

// Mock Loyalty Rewards
const mockLoyaltyRewards: LoyaltyReward[] = [
  {
    id: '1',
    name: 'Desconto 10%',
    description: '10% de desconto em qualquer serviço',
    pointsCost: 100,
    discount: 10,
    isActive: true,
  },
  {
    id: '2',
    name: 'Corte Grátis',
    description: 'Um corte clássico gratuitamente',
    pointsCost: 500,
    discount: 45,
    isActive: true,
  },
  {
    id: '3',
    name: 'Combo Elegance Grátis',
    description: 'Combo completo cortesia',
    pointsCost: 1000,
    discount: 70,
    isActive: true,
  },
];

interface DataState {
  services: Service[];
  barbers: Barber[];
  appointments: Appointment[];
  reviews: Review[];
  dashboardStats: DashboardStats;
  transactions: Transaction[];
  loyaltyRewards: LoyaltyReward[];
  clients: Client[];
  
  // Actions
  getServiceById: (id: string) => Service | undefined;
  getBarberById: (id: string) => Barber | undefined;
  getAppointmentsByClient: (clientId: string) => Appointment[];
  getAppointmentsByBarber: (barberId: string) => Appointment[];
  getReviewsByBarber: (barberId: string) => Review[];
  addAppointment: (appointment: Omit<Appointment, 'id' | 'confirmationCode' | 'createdAt'>) => Appointment;
  updateAppointmentStatus: (id: string, status: Appointment['status']) => void;
  cancelAppointment: (id: string) => Promise<void>;
  addReview: (review: Omit<Review, 'id' | 'createdAt'>) => void;
  getAvailableSlots: (barberId: string, date: string) => string[];
  sendAppointmentAlert: (appointmentId: string, templateType: string) => Promise<void>;
  // Client lookup by phone
  findClientByPhone: (phone: string) => Client | undefined;
  normalizePhone: (phone: string) => string;
  // Client management
  addClient: (client: Omit<Client, 'id' | 'createdAt' | 'loyaltyPoints' | 'loyaltyLevel' | 'totalVisits'>) => Client;
  // Waitlist integration
  checkWaitlistForSlot: (date: string, time: string, barberId?: string) => Promise<void>;
}

export const useDataStore = create<DataState>((set, get) => ({
  services: mockServices,
  barbers: mockBarbers,
  appointments: mockAppointments,
  reviews: mockReviews,
  dashboardStats: mockDashboardStats,
  transactions: mockTransactions,
  loyaltyRewards: mockLoyaltyRewards,
  clients: mockClients,

  getServiceById: (id) => {
    return get().services.find(s => s.id === id);
  },

  getBarberById: (id) => {
    return get().barbers.find(b => b.id === id);
  },

  getAppointmentsByClient: (clientId) => {
    return get().appointments.filter(a => a.clientId === clientId);
  },

  getAppointmentsByBarber: (barberId) => {
    return get().appointments.filter(a => a.barberId === barberId);
  },

  getReviewsByBarber: (barberId) => {
    return get().reviews.filter(r => r.barberId === barberId);
  },

  addAppointment: (appointmentData) => {
    const newAppointment: Appointment = {
      ...appointmentData,
      id: Math.random().toString(36).substr(2, 9),
      confirmationCode: `ELG${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
    };
    
    set(state => ({
      appointments: [...state.appointments, newAppointment],
    }));
    
    // Send appointment confirmation alert (non-blocking)
    const aiStore = useAIAssistantStore.getState();
    if (aiStore.alertConfig?.transactional?.enabled !== false) {
      // Find the confirmation template
      const confirmationTemplate = aiStore.alertTemplates.find(
        t => t.alertType === 'appointment_confirmation' && t.isActive
      );
      
      if (confirmationTemplate) {
        // Get client phone from client data or use clientId
        const clientPhone = appointmentData.clientId; // In real app, lookup client phone
        
        aiStore.sendAlert({
          templateId: confirmationTemplate.id,
          recipient: clientPhone,
          variables: {
            nome: appointmentData.clientName,
            data: appointmentData.date,
            hora: appointmentData.time,
            barbeiro: appointmentData.barberName,
            servico: appointmentData.serviceName,
            codigo_confirmacao: newAppointment.confirmationCode,
          },
        }).catch(err => console.error('Error sending appointment confirmation alert:', err));
      }
    }
    
    return newAppointment;
  },

  updateAppointmentStatus: (id, status) => {
    set(state => ({
      appointments: state.appointments.map(a =>
        a.id === id ? { ...a, status } : a
      ),
    }));
  },

  cancelAppointment: async (id) => {
    const appointment = get().appointments.find(a => a.id === id);
    
    set(state => ({
      appointments: state.appointments.map(a =>
        a.id === id ? { ...a, status: 'cancelled' } : a
      ),
    }));
    
    // Send cancellation confirmation alert (non-blocking)
    if (appointment) {
      const aiStore = useAIAssistantStore.getState();
      if (aiStore.alertConfig?.transactional?.enabled !== false) {
        const cancellationTemplate = aiStore.alertTemplates.find(
          t => t.alertType === 'appointment_cancellation' && t.isActive
        );
        
        if (cancellationTemplate) {
          aiStore.sendAlert({
            templateId: cancellationTemplate.id,
            recipient: appointment.clientId,
            variables: {
              nome: appointment.clientName,
              data: appointment.date,
              hora: appointment.time,
            },
          }).catch(err => console.error('Error sending cancellation alert:', err));
        }
      }
      
      // Trigger waitlist notification with 30-minute window and queue progression
      await get().checkWaitlistForSlot(appointment.date, appointment.time, appointment.barberId);
    }
  },
  
  // Helper function to check waitlist for a slot and manage notification queue
  checkWaitlistForSlot: async (date: string, time: string, barberId?: string) => {
    const aiStore = useAIAssistantStore.getState();
    
    try {
      // Fetch waiting entries
      await aiStore.fetchWaitlistEntries('waiting');
      const entries = aiStore.waitlistEntries.filter(e => e.status === 'waiting');
      
      // Filter entries matching the slot criteria
      let matchingEntries = entries.filter(e => {
        // Match date
        if (e.preferredDate && e.preferredDate !== date) return false;
        
        // Match time range if specified
        if (e.preferredTimeStart && e.preferredTimeEnd) {
          return time >= e.preferredTimeStart && time <= e.preferredTimeEnd;
        }
        
        // Match barber preference if specified
        if (e.preferredBarberId && barberId && e.preferredBarberId !== barberId) {
          return false;
        }
        
        return true;
      });
      
      // Sort by urgency (high -> normal -> low) then by creation time (oldest first)
      const urgencyOrder = { high: 0, normal: 1, low: 2 };
      matchingEntries.sort((a, b) => {
        const urgencyDiff = urgencyOrder[a.urgency] - urgencyOrder[b.urgency];
        if (urgencyDiff !== 0) return urgencyDiff;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
      
      // Process notification queue
      const processQueue = async (entries: typeof matchingEntries) => {
        if (entries.length === 0) return;
        
        const firstEntry = entries[0];
        const waitlistTemplate = aiStore.alertTemplates.find(
          t => t.alertType === 'waitlist_notification' && t.isActive
        );
        
        if (!waitlistTemplate) {
          console.error('Waitlist notification template not found');
          return;
        }
        
        const now = new Date().toISOString();
        
        try {
          // Send notification
          await aiStore.sendAlert({
            templateId: waitlistTemplate.id,
            recipient: firstEntry.clientPhone,
            variables: {
              nome: firstEntry.clientName || 'Cliente',
              data: date,
              hora: time,
              barbeiro: barberId || 'qualquer barbeiro',
            },
          });
          
          // Update entry status to notified
          await aiStore.updateWaitlistEntry(firstEntry.id, {
            status: 'notified',
            lastNotifiedAt: now,
            notificationCount: (firstEntry.notificationCount || 0) + 1,
          });
          
          // Set 30-minute timeout to check for response
          setTimeout(async () => {
            // Refresh entry status
            await aiStore.fetchWaitlistEntries('waiting');
            const updatedEntry = aiStore.waitlistEntries.find(e => e.id === firstEntry.id);
            
            if (updatedEntry && updatedEntry.status === 'notified') {
              // No response - mark as expired and notify next
              await aiStore.updateWaitlistEntry(firstEntry.id, { status: 'expired' });
              
              // Notify next entry in queue
              const remainingEntries = entries.slice(1);
              if (remainingEntries.length > 0) {
                await processQueue(remainingEntries);
              }
            }
            // If status is 'converted', client responded - do nothing
          }, 30 * 60 * 1000); // 30 minutes
          
        } catch (err) {
          console.error('Error sending waitlist notification:', err);
        }
      };
      
      await processQueue(matchingEntries);
      
    } catch (err) {
      console.error('Error checking waitlist:', err);
    }
  },

  addReview: (reviewData) => {
    const newReview: Review = {
      ...reviewData,
      id: Math.random().toString(36).substr(2, 9),
      createdAt: new Date().toISOString(),
    };
    
    set(state => ({
      reviews: [...state.reviews, newReview],
    }));
  },

  getAvailableSlots: (barberId, date) => {
    // Mock available slots
    const allSlots = [
      '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
      '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00'
    ];
    
    const bookedSlots = get().appointments
      .filter(a => a.barberId === barberId && a.date === date && a.status !== 'cancelled')
      .map(a => a.time);
    
    return allSlots.filter(slot => !bookedSlots.includes(slot));
  },

  /**
   * Normalize phone number for comparison
   * Removes all non-digit characters and handles country codes
   */
  normalizePhone: (phone: string): string => {
    if (!phone) return '';
    // Remove all non-digit characters
    const digits = phone.replace(/\D/g, '');
    // Handle Brazilian numbers - if starts with 55, keep it; otherwise assume it's a local number
    if (digits.length >= 12 && digits.startsWith('55')) {
      return digits;
    }
    // If starts with 0, remove it
    if (digits.startsWith('0')) {
      return digits.substring(1);
    }
    return digits;
  },

  /**
   * Find client by phone number
   * Normalizes the phone number before comparison
   */
  findClientByPhone: (phone: string): Client | undefined => {
    const { clients, normalizePhone } = get();
    const normalizedSearch = normalizePhone(phone);
    
    return clients.find(client => {
      const normalizedClient = normalizePhone(client.phone);
      return normalizedClient === normalizedSearch;
    });
  },

  /**
   * Add a new client and send activation invite automatically
   */
  addClient: (clientData) => {
    const newClient: Client = {
      ...clientData,
      id: Math.random().toString(36).substr(2, 9),
      loyaltyPoints: 0,
      loyaltyLevel: 'bronze',
      totalVisits: 0,
      createdAt: new Date().toISOString(),
    };
    
    set(state => ({
      clients: [...state.clients, newClient],
    }));
    
    // Send activation invite automatically after persisting client
    try {
      const aiStore = useAIAssistantStore.getState();
      if (aiStore.sendActivationInvite) {
        aiStore.sendActivationInvite(newClient.phone, newClient.name)
          .then(() => {
            console.log(`Activation invite sent to ${newClient.name} (${newClient.phone})`);
          })
          .catch((error: Error) => {
            console.error('Failed to send activation invite:', error);
          });
      }
    } catch (error) {
      console.error('Error triggering activation invite:', error);
    }
    
    return newClient;
  },

  /**
   * Send appointment alert using specified template
   */
  sendAppointmentAlert: async (appointmentId, templateType) => {
    const appointment = get().appointments.find(a => a.id === appointmentId);
    if (!appointment) {
      console.error('Appointment not found:', appointmentId);
      return;
    }

    const aiStore = useAIAssistantStore.getState();
    const template = aiStore.alertTemplates.find(
      t => t.alertType === templateType && t.isActive
    );

    if (!template) {
      console.error('Template not found:', templateType);
      return;
    }

    await aiStore.sendAlert({
      templateId: template.id,
      recipient: appointment.clientId,
      variables: {
        nome: appointment.clientName,
        data: appointment.date,
        hora: appointment.time,
        barbeiro: appointment.barberName,
        servico: appointment.serviceName,
        codigo_confirmacao: appointment.confirmationCode,
      },
    });
  },
}));
