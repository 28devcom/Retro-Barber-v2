import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { toast } from 'sonner';
import { useAIAssistantStore } from './aiAssistantStore';

// ============================================
// REGRAS DE PONTOS - SISTEMA DE FIDELIDADE
// ============================================

// Pontos ganhos por real gasto
export const POINTS_PER_REAL = 1; // 1 ponto por R$ 1

// Bônus por tipo de serviço
export const SERVICE_BONUS: Record<string, number> = {
  corte: 0,      // Sem bônus
  barba: 0,      // Sem bônus
  combo: 5,      // +5 pontos por combo
  tratamento: 10, // +10 pontos por tratamento
  vip: 20,       // +20 pontos por pacote VIP
};

// Bônus por frequência
export const FREQUENCY_BONUS = {
  weekly: 10,    // +10 pontos se volta na mesma semana
  monthly: 5,    // +5 pontos se volta no mesmo mês
};

// Bônus de aniversário
export const BIRTHDAY_BONUS = 100;

// Bônus de indicação
export const REFERRAL_BONUS = 50;

// ============================================
// NÍVEIS DO PROGRAMA
// ============================================

export type LoyaltyLevel = 'bronze' | 'silver' | 'gold' | 'diamond' | 'platinum';

export interface LevelConfig {
  name: string;
  minPoints: number;
  color: string;
  bgColor: string;
  textColor: string;
  icon: string;
  benefits: string[];
  discount: number;
  pointsMultiplier: number;
}

export const LOYALTY_LEVELS: Record<LoyaltyLevel, LevelConfig> = {
  bronze: {
    name: 'Bronze',
    minPoints: 0,
    color: '#CD7F32',
    bgColor: 'bg-amber-700/10',
    textColor: 'text-amber-600',
    icon: '🥉',
    benefits: [
      '1 ponto por R$ 1 gasto',
      'Acesso a promoções exclusivas',
    ],
    discount: 0,
    pointsMultiplier: 1,
  },
  silver: {
    name: 'Prata',
    minPoints: 500,
    color: '#C0C0C0',
    bgColor: 'bg-gray-400/10',
    textColor: 'text-gray-400',
    icon: '🥈',
    benefits: [
      '1.2x pontos por real gasto',
      '5% de desconto em todos os serviços',
      'Prioridade no agendamento',
      'Acesso a promoções exclusivas',
    ],
    discount: 5,
    pointsMultiplier: 1.2,
  },
  gold: {
    name: 'Ouro',
    minPoints: 1500,
    color: '#FFD700',
    bgColor: 'bg-yellow-500/10',
    textColor: 'text-yellow-400',
    icon: '🥇',
    benefits: [
      '1.5x pontos por real gasto',
      '10% de desconto em todos os serviços',
      'Corte gratuito a cada 10 visitas',
      'Prioridade no agendamento',
      'Acesso a promoções exclusivas',
    ],
    discount: 10,
    pointsMultiplier: 1.5,
  },
  diamond: {
    name: 'Diamante',
    minPoints: 3000,
    color: '#B9F2FF',
    bgColor: 'bg-cyan-400/10',
    textColor: 'text-cyan-400',
    icon: '💎',
    benefits: [
      '2x pontos por real gasto',
      '15% de desconto em todos os serviços',
      'Corte gratuito a cada 5 visitas',
      'Produtos exclusivos',
      'Convites para eventos VIP',
      'Prioridade máxima no agendamento',
    ],
    discount: 15,
    pointsMultiplier: 2,
  },
  platinum: {
    name: 'Platina',
    minPoints: 6000,
    color: '#E5E4E2',
    bgColor: 'bg-slate-300/10',
    textColor: 'text-slate-300',
    icon: '👑',
    benefits: [
      '3x pontos por real gasto',
      '20% de desconto em todos os serviços',
      'Corte gratuito a cada 3 visitas',
      'Produtos exclusivos premium',
      'Convites para eventos VIP',
      'Atendimento prioritário 24h',
      'Barbeiro exclusivo (opcional)',
    ],
    discount: 20,
    pointsMultiplier: 3,
  },
};

// ============================================
// RECOMPENSAS
// ============================================

export interface Reward {
  id: string;
  name: string;
  description: string;
  pointsCost: number;
  type: 'discount' | 'free_service' | 'product';
  value: number;
  serviceId?: string;
  isActive: boolean;
  stock?: number;
  image?: string;
}

export const DEFAULT_REWARDS: Reward[] = [
  {
    id: 'reward-1',
    name: 'Desconto de R$ 10',
    description: 'R$ 10 de desconto em qualquer serviço',
    pointsCost: 100,
    type: 'discount',
    value: 10,
    isActive: true,
  },
  {
    id: 'reward-2',
    name: 'Desconto de R$ 25',
    description: 'R$ 25 de desconto em qualquer serviço',
    pointsCost: 250,
    type: 'discount',
    value: 25,
    isActive: true,
  },
  {
    id: 'reward-3',
    name: 'Desconto de R$ 50',
    description: 'R$ 50 de desconto em qualquer serviço',
    pointsCost: 500,
    type: 'discount',
    value: 50,
    isActive: true,
  },
  {
    id: 'reward-4',
    name: 'Corte Clássico Grátis',
    description: 'Um corte clássico cortesia',
    pointsCost: 450,
    type: 'free_service',
    value: 45,
    serviceId: '1',
    isActive: true,
  },
  {
    id: 'reward-5',
    name: 'Barba Premium Grátis',
    description: 'Uma barba premium cortesia',
    pointsCost: 350,
    type: 'free_service',
    value: 35,
    serviceId: '2',
    isActive: true,
  },
  {
    id: 'reward-6',
    name: 'Combo Elegance Grátis',
    description: 'Um combo completo cortesia',
    pointsCost: 700,
    type: 'free_service',
    value: 70,
    serviceId: '3',
    isActive: true,
  },
  {
    id: 'reward-7',
    name: 'Pomada Modeladora',
    description: 'Pomada modeladora para cabelo',
    pointsCost: 800,
    type: 'product',
    value: 45,
    isActive: true,
    stock: 10,
  },
  {
    id: 'reward-8',
    name: 'Óleo para Barba',
    description: 'Óleo hidratante para barba',
    pointsCost: 600,
    type: 'product',
    value: 35,
    isActive: true,
    stock: 15,
  },
];

// ============================================
// TIPOS
// ============================================

export interface PointsTransaction {
  id: string;
  clientId: string;
  type: 'earned' | 'redeemed' | 'bonus' | 'expired';
  points: number;
  description: string;
  relatedAppointmentId?: string;
  relatedRewardId?: string;
  createdAt: string;
  expiresAt?: string;
}

export interface ClientLoyalty {
  clientId: string;
  totalPoints: number;
  availablePoints: number;
  lifetimePoints: number;
  level: LoyaltyLevel;
  visits: number;
  lastVisitDate?: string;
  birthDate?: string;
  referredBy?: string;
  referralsMade: number;
  transactions: PointsTransaction[];
}

// ============================================
// STORE
// ============================================

interface LoyaltyState {
  clients: Record<string, ClientLoyalty>;
  rewards: Reward[];
  
  // Getters
  getClientLoyalty: (clientId: string) => ClientLoyalty | undefined;
  getClientLevel: (clientId: string) => LevelConfig;
  getPointsToNextLevel: (clientId: string) => number;
  getProgressToNextLevel: (clientId: string) => number;
  getAvailableRewards: (clientId: string) => Reward[];
  
  // Actions
  initializeClient: (clientId: string, birthDate?: string) => void;
  earnPoints: (clientId: string, amount: number, description: string, appointmentId?: string) => void;
  earnPointsFromPurchase: (clientId: string, servicePrice: number, serviceCategory: string, appointmentId: string) => number;
  redeemPoints: (clientId: string, points: number, description: string, rewardId?: string) => boolean;
  redeemReward: (clientId: string, rewardId: string) => { success: boolean; message: string; discount?: number };
  addBonusPoints: (clientId: string, points: number, description: string) => void;
  recordVisit: (clientId: string) => void;
  expireOldPoints: () => void;
  
  // Admin
  addReward: (reward: Omit<Reward, 'id'>) => void;
  updateReward: (rewardId: string, updates: Partial<Reward>) => void;
  removeReward: (rewardId: string) => void;
}

// Helper to get level from points
const getLevelFromPoints = (points: number): LoyaltyLevel => {
  if (points >= LOYALTY_LEVELS.platinum.minPoints) return 'platinum';
  if (points >= LOYALTY_LEVELS.diamond.minPoints) return 'diamond';
  if (points >= LOYALTY_LEVELS.gold.minPoints) return 'gold';
  if (points >= LOYALTY_LEVELS.silver.minPoints) return 'silver';
  return 'bronze';
};

export const useLoyaltyStore = create<LoyaltyState>()(
  persist(
    (set, get) => ({
      clients: {},
      rewards: DEFAULT_REWARDS,

      getClientLoyalty: (clientId) => {
        return get().clients[clientId];
      },

      getClientLevel: (clientId) => {
        const client = get().clients[clientId];
        if (!client) return LOYALTY_LEVELS.bronze;
        return LOYALTY_LEVELS[client.level];
      },

      getPointsToNextLevel: (clientId) => {
        const client = get().clients[clientId];
        if (!client) return LOYALTY_LEVELS.silver.minPoints;
        
        const levels: LoyaltyLevel[] = ['bronze', 'silver', 'gold', 'diamond', 'platinum'];
        const currentIndex = levels.indexOf(client.level);
        if (currentIndex >= levels.length - 1) return 0;
        
        const nextLevel = levels[currentIndex + 1];
        return LOYALTY_LEVELS[nextLevel].minPoints - client.lifetimePoints;
      },

      getProgressToNextLevel: (clientId) => {
        const client = get().clients[clientId];
        if (!client) return 0;
        
        const levels: LoyaltyLevel[] = ['bronze', 'silver', 'gold', 'diamond', 'platinum'];
        const currentIndex = levels.indexOf(client.level);
        if (currentIndex >= levels.length - 1) return 100;
        
        const currentMin = LOYALTY_LEVELS[client.level].minPoints;
        const nextMin = LOYALTY_LEVELS[levels[currentIndex + 1]].minPoints;
        const progress = ((client.lifetimePoints - currentMin) / (nextMin - currentMin)) * 100;
        return Math.min(100, Math.max(0, progress));
      },

      getAvailableRewards: (clientId) => {
        const client = get().clients[clientId];
        if (!client) return get().rewards.filter(r => r.isActive);
        return get().rewards.filter(r => r.isActive && r.pointsCost <= client.availablePoints);
      },

      initializeClient: (clientId, birthDate) => {
        set((state) => {
          if (state.clients[clientId]) return state;
          
          return {
            clients: {
              ...state.clients,
              [clientId]: {
                clientId,
                totalPoints: 0,
                availablePoints: 0,
                lifetimePoints: 0,
                level: 'bronze',
                visits: 0,
                birthDate,
                referralsMade: 0,
                transactions: [],
              },
            },
          };
        });
      },

      earnPoints: (clientId, amount, description, appointmentId) => {
        const oldClient = get().clients[clientId];
        const oldLevel = oldClient?.level;
        
        set((state) => {
          const client = state.clients[clientId];
          if (!client) return state;

          const transaction: PointsTransaction = {
            id: Math.random().toString(36).substr(2, 9),
            clientId,
            type: 'earned',
            points: amount,
            description,
            relatedAppointmentId: appointmentId,
            createdAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(), // 1 year
          };

          const newLifetimePoints = client.lifetimePoints + amount;
          const newLevel = getLevelFromPoints(newLifetimePoints);

          return {
            clients: {
              ...state.clients,
              [clientId]: {
                ...client,
                totalPoints: client.totalPoints + amount,
                availablePoints: client.availablePoints + amount,
                lifetimePoints: newLifetimePoints,
                level: newLevel,
                transactions: [...client.transactions, transaction],
              },
            },
          };
        });

        toast.success(`+${amount} pontos ganhos!`, { description });
        
        // Check if client leveled up and send alert
        const newClient = get().clients[clientId];
        if (newClient && oldLevel && newClient.level !== oldLevel) {
          const aiStore = useAIAssistantStore.getState();
          if (aiStore.alertConfig?.loyalty?.enabled !== false) {
            const levelUpTemplate = aiStore.alertTemplates.find(
              t => t.alertType === 'loyalty_levelup' && t.isActive
            );
            
            if (levelUpTemplate) {
              const oldLevelConfig = LOYALTY_LEVELS[oldLevel];
              const newLevelConfig = LOYALTY_LEVELS[newClient.level];
              
              aiStore.sendAlert({
                templateId: levelUpTemplate.id,
                recipient: clientId, // In real app, lookup client phone
                variables: {
                  nome: newClient.clientId, // In real app, use client name
                  nivel_anterior: oldLevelConfig.name,
                  nivel_novo: newLevelConfig.name,
                  pontos: String(newClient.availablePoints),
                  beneficios: newLevelConfig.benefits.join(', '),
                },
              }).catch(err => console.error('Error sending level-up alert:', err));
            }
          }
        }
      },

      earnPointsFromPurchase: (clientId, servicePrice, serviceCategory, appointmentId) => {
        const client = get().clients[clientId];
        if (!client) {
          get().initializeClient(clientId);
        }

        const level = get().getClientLevel(clientId);
        
        // Base points
        let points = Math.floor(servicePrice * POINTS_PER_REAL * level.pointsMultiplier);
        
        // Service bonus
        const serviceBonus = SERVICE_BONUS[serviceCategory] || 0;
        points += serviceBonus;

        // Frequency bonus
        const lastVisit = client?.lastVisitDate;
        if (lastVisit) {
          const daysSinceLastVisit = Math.floor(
            (Date.now() - new Date(lastVisit).getTime()) / (1000 * 60 * 60 * 24)
          );
          if (daysSinceLastVisit <= 7) {
            points += FREQUENCY_BONUS.weekly;
          } else if (daysSinceLastVisit <= 30) {
            points += FREQUENCY_BONUS.monthly;
          }
        }

        get().earnPoints(clientId, points, `Compra: R$ ${servicePrice.toFixed(2)}`, appointmentId);
        return points;
      },

      redeemPoints: (clientId, points, description, rewardId) => {
        const client = get().clients[clientId];
        if (!client || client.availablePoints < points) {
          toast.error('Pontos insuficientes!');
          return false;
        }

        set((state) => {
          const transaction: PointsTransaction = {
            id: Math.random().toString(36).substr(2, 9),
            clientId,
            type: 'redeemed',
            points: -points,
            description,
            relatedRewardId: rewardId,
            createdAt: new Date().toISOString(),
          };

          return {
            clients: {
              ...state.clients,
              [clientId]: {
                ...client,
                availablePoints: client.availablePoints - points,
                transactions: [...client.transactions, transaction],
              },
            },
          };
        });

        toast.success(`${points} pontos resgatados!`, { description });
        return true;
      },

      redeemReward: (clientId, rewardId) => {
        const reward = get().rewards.find(r => r.id === rewardId);
        if (!reward || !reward.isActive) {
          return { success: false, message: 'Recompensa não encontrada' };
        }

        if (reward.stock !== undefined && reward.stock <= 0) {
          return { success: false, message: 'Recompensa esgotada' };
        }

        const client = get().clients[clientId];
        const success = get().redeemPoints(clientId, reward.pointsCost, `Resgate: ${reward.name}`, rewardId);
        
        if (success) {
          // Decrease stock if applicable
          if (reward.stock !== undefined) {
            set((state) => ({
              rewards: state.rewards.map(r =>
                r.id === rewardId ? { ...r, stock: (r.stock || 0) - 1 } : r
              ),
            }));
          }

          // Send redemption confirmation alert
          const aiStore = useAIAssistantStore.getState();
          if (aiStore.alertConfig?.loyalty?.enabled !== false) {
            const redemptionTemplate = aiStore.alertTemplates.find(
              t => t.alertType === 'loyalty_redemption' && t.isActive
            );
            
            if (redemptionTemplate && client) {
              const updatedClient = get().clients[clientId];
              aiStore.sendAlert({
                templateId: redemptionTemplate.id,
                recipient: clientId,
                variables: {
                  nome: clientId,
                  recompensa: reward.name,
                  pontos_usados: String(reward.pointsCost),
                  pontos_restantes: String(updatedClient?.availablePoints || 0),
                },
              }).catch(err => console.error('Error sending redemption alert:', err));
            }
          }

          return {
            success: true,
            message: `${reward.name} resgatado com sucesso!`,
            discount: reward.type === 'discount' ? reward.value : undefined,
          };
        }

        return { success: false, message: 'Erro ao resgatar recompensa' };
      },

      addBonusPoints: (clientId, points, description) => {
        set((state) => {
          const client = state.clients[clientId];
          if (!client) return state;

          const transaction: PointsTransaction = {
            id: Math.random().toString(36).substr(2, 9),
            clientId,
            type: 'bonus',
            points,
            description,
            createdAt: new Date().toISOString(),
          };

          const newLifetimePoints = client.lifetimePoints + points;
          const newLevel = getLevelFromPoints(newLifetimePoints);

          return {
            clients: {
              ...state.clients,
              [clientId]: {
                ...client,
                totalPoints: client.totalPoints + points,
                availablePoints: client.availablePoints + points,
                lifetimePoints: newLifetimePoints,
                level: newLevel,
                transactions: [...client.transactions, transaction],
              },
            },
          };
        });

        toast.success(`+${points} pontos bônus!`, { description });
      },

      recordVisit: (clientId) => {
        set((state) => {
          const client = state.clients[clientId];
          if (!client) return state;

          const newVisits = client.visits + 1;
          
          // Check for free haircut milestones
          let bonusMessage = '';
          
          if (client.level === 'gold' && newVisits % 10 === 0) {
            bonusMessage = 'Parabéns! Você ganhou um corte gratuito!';
          } else if (client.level === 'diamond' && newVisits % 5 === 0) {
            bonusMessage = 'Parabéns! Você ganhou um corte gratuito!';
          } else if (client.level === 'platinum' && newVisits % 3 === 0) {
            bonusMessage = 'Parabéns! Você ganhou um corte gratuito!';
          }

          if (bonusMessage) {
            toast.success(bonusMessage);
          }

          return {
            clients: {
              ...state.clients,
              [clientId]: {
                ...client,
                visits: newVisits,
                lastVisitDate: new Date().toISOString(),
              },
            },
          };
        });
      },

      expireOldPoints: () => {
        const now = new Date().toISOString();
        set((state) => {
          const updatedClients = { ...state.clients };
          
          Object.values(updatedClients).forEach((client) => {
            let expiredPoints = 0;
            
            client.transactions.forEach((transaction) => {
              if (
                transaction.type === 'earned' &&
                transaction.expiresAt &&
                transaction.expiresAt < now
              ) {
                expiredPoints += transaction.points;
              }
            });

            if (expiredPoints > 0) {
              const expireTransaction: PointsTransaction = {
                id: Math.random().toString(36).substr(2, 9),
                clientId: client.clientId,
                type: 'expired',
                points: -expiredPoints,
                description: 'Pontos expirados',
                createdAt: now,
              };

              updatedClients[client.clientId] = {
                ...client,
                availablePoints: Math.max(0, client.availablePoints - expiredPoints),
                transactions: [...client.transactions, expireTransaction],
              };
            }
          });

          return { clients: updatedClients };
        });
      },

      addReward: (reward) => {
        set((state) => ({
          rewards: [
            ...state.rewards,
            { ...reward, id: `reward-${Date.now()}` },
          ],
        }));
        toast.success('Recompensa adicionada!');
      },

      updateReward: (rewardId, updates) => {
        set((state) => ({
          rewards: state.rewards.map(r =>
            r.id === rewardId ? { ...r, ...updates } : r
          ),
        }));
      },

      removeReward: (rewardId) => {
        set((state) => ({
          rewards: state.rewards.filter(r => r.id !== rewardId),
        }));
        toast.success('Recompensa removida!');
      },
    }),
    {
      name: 'loyalty-storage',
    }
  )
);
