import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { toast } from 'sonner';
import type {
  AIBotConfig,
  AIConversation,
  AIMessage,
  TransferRule,
  ClientWhatsAppActivation,
  WaitlistEntry,
  AlertTemplate,
  AlertLog,
  AIFlow,
  AIConversationStatus,
  AIConversationPriority,
  AIMessageSenderType,
  ClientActivationStatus,
  WaitlistStatus,
  AlertType,
  AIInsight,
} from '@/types';

// ============================================
// AI ASSISTANT STORE
// ============================================

interface AIAssistantState {
  // Bot Configuration
  botConfig: AIBotConfig | null;
  isLoadingBotConfig: boolean;

  // Conversations
  conversations: AIConversation[];
  currentConversation: AIConversation | null;
  isLoadingConversations: boolean;

  // Messages
  messages: Record<string, AIMessage[]>; // keyed by conversationId
  isLoadingMessages: boolean;

  // Transfer Rules
  transferRules: TransferRule[];
  isLoadingTransferRules: boolean;

  // Client Activations
  clientActivations: ClientWhatsAppActivation[];
  isLoadingActivations: boolean;

  // Waitlist
  waitlistEntries: WaitlistEntry[];
  isLoadingWaitlist: boolean;

  // Alert Templates
  alertTemplates: AlertTemplate[];
  isLoadingAlertTemplates: boolean;

  // Alert Logs
  alertLogs: AlertLog[];
  isLoadingAlertLogs: boolean;

  // Alert Configuration
  alertConfig: {
    transactional: { enabled: boolean; templates: Record<string, string> };
    loyalty: { enabled: boolean; templates: Record<string, string> };
    operational: { enabled: boolean; templates: Record<string, string> };
    schedules: {
      appointmentReminder1Day: { enabled: boolean; time: string };
      appointmentReminder1Hour: { enabled: boolean };
      pointsExpiring: { enabled: boolean; time: string; daysBefore: number };
    };
  };

  // Flows
  flows: AIFlow[];
  currentFlow: AIFlow | null;
  isLoadingFlows: boolean;

  // Insights
  currentInsight: AIInsight | null;

  // Actions - Bot Configuration
  setBotConfig: (config: AIBotConfig | null) => void;
  updateBotConfig: (updates: Partial<AIBotConfig>) => Promise<boolean>;
  fetchBotConfig: () => Promise<void>;
  toggleAutoReply: (enabled: boolean) => Promise<boolean>;
  toggleHandoff: (enabled: boolean) => Promise<boolean>;

  // Actions - Conversations
  setConversations: (conversations: AIConversation[]) => void;
  addConversation: (conversation: AIConversation) => void;
  updateConversation: (id: string, updates: Partial<AIConversation>) => void;
  removeConversation: (id: string) => void;
  setCurrentConversation: (conversation: AIConversation | null) => void;
  fetchConversations: (filters?: { status?: AIConversationStatus; assignedToMe?: boolean; priority?: AIConversationPriority; search?: string }) => Promise<void>;
  transferConversation: (conversationId: string, reason: string, targetAgentId?: string) => Promise<boolean>;
  closeConversation: (conversationId: string) => Promise<boolean>;
  updateConversationPriority: (conversationId: string, priority: AIConversationPriority) => Promise<boolean>;

  // Actions - Messages
  setMessages: (conversationId: string, messages: AIMessage[]) => void;
  addMessage: (conversationId: string, message: AIMessage) => void;
  fetchMessages: (conversationId: string, limit?: number) => Promise<void>;
  sendMessage: (conversationId: string, content: string, senderType?: AIMessageSenderType) => Promise<AIMessage | null>;
  markMessageAsRead: (messageId: string) => Promise<boolean>;

  // Actions - Transfer Rules
  setTransferRules: (rules: TransferRule[]) => void;
  addTransferRule: (rule: Omit<TransferRule, 'id' | 'createdAt' | 'updatedAt'>) => Promise<boolean>;
  updateTransferRule: (id: string, updates: Partial<TransferRule>) => Promise<boolean>;
  removeTransferRule: (id: string) => Promise<boolean>;
  reorderTransferRules: (ruleIds: string[]) => Promise<boolean>;
  fetchTransferRules: () => Promise<void>;
  evaluateTransferRules: (conversationId: string, messageContent: string) => Promise<TransferRule | null>;

  // Actions - Client Activations
  setClientActivations: (activations: ClientWhatsAppActivation[]) => void;
  addClientActivation: (activation: Omit<ClientWhatsAppActivation, 'id' | 'createdAt' | 'updatedAt'>) => Promise<boolean>;
  updateClientActivation: (id: string, updates: Partial<ClientWhatsAppActivation>) => void;
  fetchClientActivations: (status?: ClientActivationStatus) => Promise<void>;
  sendActivationInvite: (clientPhone: string, clientName?: string) => Promise<boolean>;
  activateClient: (clientPhone: string) => Promise<boolean>;

  // Actions - Waitlist
  setWaitlistEntries: (entries: WaitlistEntry[]) => void;
  addWaitlistEntry: (entry: Omit<WaitlistEntry, 'id' | 'createdAt' | 'updatedAt'>) => Promise<boolean>;
  updateWaitlistEntry: (id: string, updates: Partial<WaitlistEntry>) => Promise<boolean>;
  removeWaitlistEntry: (id: string) => Promise<boolean>;
  fetchWaitlistEntries: (status?: WaitlistStatus) => Promise<void>;
  notifyWaitlistEntry: (entryId: string) => Promise<boolean>;
  convertWaitlistToAppointment: (entryId: string, appointmentId: string) => Promise<boolean>;

  // Actions - Alert Templates
  setAlertTemplates: (templates: AlertTemplate[]) => void;
  addAlertTemplate: (template: Omit<AlertTemplate, 'id' | 'createdAt' | 'updatedAt'>) => Promise<boolean>;
  updateAlertTemplate: (id: string, updates: Partial<AlertTemplate>) => Promise<boolean>;
  removeAlertTemplate: (id: string) => Promise<boolean>;
  fetchAlertTemplates: (alertType?: AlertType) => Promise<void>;

  // Actions - Alert Logs
  setAlertLogs: (logs: AlertLog[]) => void;
  addAlertLog: (log: AlertLog) => void;
  fetchAlertLogs: (filters?: { status?: string; conversationId?: string }) => Promise<void>;
  sendAlert: (params: { templateId: string; recipient: string; variables: Record<string, string> }) => Promise<boolean>;

  // Actions - Alert Configuration
  updateAlertConfig: (category: string, updates: Partial<{ enabled: boolean; templates: Record<string, string> }>) => void;
  toggleAlertCategory: (category: 'transactional' | 'loyalty' | 'operational', enabled: boolean) => void;
  setAlertSchedule: (alertType: string, schedule: { enabled?: boolean; time?: string; daysBefore?: number }) => void;
  testAlert: (templateId: string, recipientPhone: string) => Promise<boolean>;

  // Actions - Flows
  setFlows: (flows: AIFlow[]) => void;
  setCurrentFlow: (flow: AIFlow | null) => void;
  addFlow: (flow: Omit<AIFlow, 'id' | 'createdAt' | 'updatedAt'>) => Promise<AIFlow | null>;
  updateFlow: (id: string, updates: Partial<AIFlow>) => Promise<boolean>;
  removeFlow: (id: string) => Promise<boolean>;
  fetchFlows: (isActive?: boolean) => Promise<void>;
  activateFlow: (id: string) => Promise<boolean>;
  duplicateFlow: (id: string) => Promise<AIFlow | null>;

  // Actions - Insights
  setCurrentInsight: (insight: AIInsight | null) => void;
  analyzeConversation: (conversationId: string) => Promise<AIInsight | null>;

  // Actions - General
  resetStore: () => void;
}

// Default bot configuration (for reference)
// const defaultBotConfig: Partial<AIBotConfig> = {
//   name: 'AI Assistant',
//   description: 'Assistente virtual inteligente para a barbearia',
//   model: 'llama-3.3-70b-versatile',
//   systemPrompt: `Você é um assistente virtual de uma barbearia de alta qualidade...`,
//   temperature: 0.7,
//   maxTokens: 1024,
//   isActive: true,
//   autoReplyEnabled: true,
//   handoffEnabled: true,
// };

// Helper to generate unique IDs (kept for potential future use)
// const generateId = () => Math.random().toString(36).substr(2, 9);

// API helper functions
const apiRequest = async <T>(endpoint: string, options: RequestInit = {}): Promise<T> => {
  const token = localStorage.getItem('token');
  const response = await fetch(`/api/v1${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Unknown error' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  return response.json();
};

export const useAIAssistantStore = create<AIAssistantState>()(
  persist(
    (set, get) => ({
      // Initial State
      botConfig: null,
      isLoadingBotConfig: false,
      conversations: [],
      currentConversation: null,
      isLoadingConversations: false,
      messages: {},
      isLoadingMessages: false,
      transferRules: [],
      isLoadingTransferRules: false,
      clientActivations: [],
      isLoadingActivations: false,
      waitlistEntries: [],
      isLoadingWaitlist: false,
      alertTemplates: [],
      isLoadingAlertTemplates: false,
      alertLogs: [],
      isLoadingAlertLogs: false,
      alertConfig: {
        transactional: { enabled: true, templates: {} },
        loyalty: { enabled: true, templates: {} },
        operational: { enabled: false, templates: {} },
        schedules: {
          appointmentReminder1Day: { enabled: true, time: '20:00' },
          appointmentReminder1Hour: { enabled: true },
          pointsExpiring: { enabled: true, time: '10:00', daysBefore: 30 },
        },
      },
      flows: [],
      currentFlow: null,
      isLoadingFlows: false,
      currentInsight: null,

      // Bot Configuration Actions
      setBotConfig: (config) => set({ botConfig: config }),

      updateBotConfig: async (updates) => {
        set({ isLoadingBotConfig: true });
        try {
          const result = await apiRequest<AIBotConfig>('/ai/bot-config', {
            method: 'PUT',
            body: JSON.stringify(updates),
          });
          set({ botConfig: result });
          toast.success('Configuração do bot atualizada');
          return true;
        } catch (error) {
          toast.error('Erro ao atualizar configuração do bot');
          return false;
        } finally {
          set({ isLoadingBotConfig: false });
        }
      },

      fetchBotConfig: async () => {
        set({ isLoadingBotConfig: true });
        try {
          const result = await apiRequest<AIBotConfig>('/ai/bot-config');
          set({ botConfig: result });
        } catch (error) {
          toast.error('Erro ao carregar configuração do bot');
        } finally {
          set({ isLoadingBotConfig: false });
        }
      },

      toggleAutoReply: async (enabled) => {
        return get().updateBotConfig({ autoReplyEnabled: enabled });
      },

      toggleHandoff: async (enabled) => {
        return get().updateBotConfig({ handoffEnabled: enabled });
      },

      // Conversation Actions
      setConversations: (conversations) => set({ conversations }),

      addConversation: (conversation) => {
        set((state) => ({
          conversations: [conversation, ...state.conversations],
        }));
      },

      updateConversation: (id, updates) => {
        set((state) => ({
          conversations: state.conversations.map((conv) =>
            conv.id === id ? { ...conv, ...updates, updatedAt: new Date().toISOString() } : conv
          ),
          currentConversation:
            state.currentConversation?.id === id
              ? { ...state.currentConversation, ...updates, updatedAt: new Date().toISOString() }
              : state.currentConversation,
        }));
      },

      removeConversation: (id) => {
        set((state) => ({
          conversations: state.conversations.filter((conv) => conv.id !== id),
          currentConversation: state.currentConversation?.id === id ? null : state.currentConversation,
        }));
      },

      setCurrentConversation: (conversation) => set({ currentConversation: conversation }),

      fetchConversations: async (filters) => {
        set({ isLoadingConversations: true });
        try {
          const params = new URLSearchParams();
          if (filters?.status) params.append('status', filters.status);
          if (filters?.priority) params.append('priority', filters.priority);
          if (filters?.assignedToMe) params.append('assignedToMe', 'true');
          if (filters?.search) params.append('search', filters.search);
          
          const result = await apiRequest<{ conversations: AIConversation[] }>(`/ai/conversations?${params.toString()}`);
          set({ conversations: result.conversations });
        } catch (error) {
          toast.error('Erro ao carregar conversas');
        } finally {
          set({ isLoadingConversations: false });
        }
      },

      transferConversation: async (conversationId, reason, targetAgentId) => {
        try {
          await apiRequest<{ conversation: AIConversation }>(`/ai/conversations/${conversationId}/transfer`, {
            method: 'POST',
            body: JSON.stringify({ reason, targetAgentId }),
          });
          
          // Update local state
          get().updateConversation(conversationId, {
            status: 'transferred',
            transferredAt: new Date().toISOString(),
            transferReason: reason,
            assignedAgentId: targetAgentId,
          });
          
          toast.success('Conversa transferida com sucesso');
          return true;
        } catch (error) {
          toast.error('Erro ao transferir conversa');
          return false;
        }
      },

      closeConversation: async (conversationId) => {
        try {
          await apiRequest<{ conversation: AIConversation }>(`/ai/conversations/${conversationId}/close`, {
            method: 'POST',
          });
          
          get().updateConversation(conversationId, {
            status: 'closed',
            closedAt: new Date().toISOString(),
          });
          
          toast.success('Conversa encerrada');
          return true;
        } catch (error) {
          toast.error('Erro ao encerrar conversa');
          return false;
        }
      },

      updateConversationPriority: async (conversationId, priority) => {
        try {
          await apiRequest<{ conversation: AIConversation }>(`/ai/conversations/${conversationId}/priority`, {
            method: 'PUT',
            body: JSON.stringify({ priority }),
          });
          
          get().updateConversation(conversationId, { priority });
          toast.success('Prioridade atualizada');
          return true;
        } catch (error) {
          toast.error('Erro ao atualizar prioridade');
          return false;
        }
      },

      // Message Actions
      setMessages: (conversationId, messages) => {
        set((state) => ({
          messages: { ...state.messages, [conversationId]: messages },
        }));
      },

      addMessage: (conversationId, message) => {
        set((state) => ({
          messages: {
            ...state.messages,
            [conversationId]: [...(state.messages[conversationId] || []), message],
          },
        }));
        // Update conversation lastMessageAt
        get().updateConversation(conversationId, {
          lastMessageAt: message.createdAt,
        });
      },

      fetchMessages: async (conversationId, limit = 50) => {
        set({ isLoadingMessages: true });
        try {
          const result = await apiRequest<{ messages: AIMessage[] }>(`/ai/conversations/${conversationId}/messages?limit=${limit}`);
          set((state) => ({
            messages: { ...state.messages, [conversationId]: result.messages },
          }));
        } catch (error) {
          toast.error('Erro ao carregar mensagens');
        } finally {
          set({ isLoadingMessages: false });
        }
      },

      sendMessage: async (conversationId, content, senderType = 'agent') => {
        try {
          const result = await apiRequest<{ message: AIMessage }>(`/ai/conversations/${conversationId}/messages`, {
            method: 'POST',
            body: JSON.stringify({ content, senderType }),
          });
          
          get().addMessage(conversationId, result.message);
          return result.message;
        } catch (error) {
          toast.error('Erro ao enviar mensagem');
          return null;
        }
      },

      markMessageAsRead: async (messageId) => {
        try {
          await apiRequest(`/ai/messages/${messageId}/read`, {
            method: 'PUT',
          });
          
          // Update message read status in the store
          set((state) => ({
            messages: Object.fromEntries(
              Object.entries(state.messages).map(([convId, msgs]) => [
                convId,
                msgs.map((m) => (m.id === messageId ? { ...m, readAt: new Date().toISOString() } : m)),
              ])
            ),
          }));
          return true;
        } catch (error) {
          return false;
        }
      },

      // Transfer Rule Actions
      setTransferRules: (rules) => set({ transferRules: rules }),

      addTransferRule: async (rule) => {
        try {
          const result = await apiRequest<{ rule: TransferRule }>('/ai/transfer-rules', {
            method: 'POST',
            body: JSON.stringify(rule),
          });
          
          set((state) => ({
            transferRules: [...state.transferRules, result.rule],
          }));
          toast.success('Regra de transferência criada');
          return true;
        } catch (error) {
          toast.error('Erro ao criar regra');
          return false;
        }
      },

      updateTransferRule: async (id, updates) => {
        try {
          const result = await apiRequest<{ rule: TransferRule }>(`/ai/transfer-rules/${id}`, {
            method: 'PUT',
            body: JSON.stringify(updates),
          });
          
          set((state) => ({
            transferRules: state.transferRules.map((rule) =>
              rule.id === id ? result.rule : rule
            ),
          }));
          toast.success('Regra atualizada');
          return true;
        } catch (error) {
          toast.error('Erro ao atualizar regra');
          return false;
        }
      },

      removeTransferRule: async (id) => {
        try {
          await apiRequest(`/ai/transfer-rules/${id}`, {
            method: 'DELETE',
          });
          
          set((state) => ({
            transferRules: state.transferRules.filter((rule) => rule.id !== id),
          }));
          toast.success('Regra removida');
          return true;
        } catch (error) {
          toast.error('Erro ao remover regra');
          return false;
        }
      },

      reorderTransferRules: async (ruleIds) => {
        try {
          await apiRequest('/ai/transfer-rules/reorder', {
            method: 'PUT',
            body: JSON.stringify({ ruleIds }),
          });
          
          set((state) => ({
            transferRules: ruleIds
              .map((id) => state.transferRules.find((r) => r.id === id))
              .filter((r): r is TransferRule => !!r)
              .map((r, index) => ({ ...r, orderIndex: index })),
          }));
          toast.success('Ordem das regras atualizada');
          return true;
        } catch (error) {
          toast.error('Erro ao reordenar regras');
          return false;
        }
      },

      fetchTransferRules: async () => {
        set({ isLoadingTransferRules: true });
        try {
          const result = await apiRequest<{ rules: TransferRule[] }>('/ai/transfer-rules');
          set({ transferRules: result.rules });
        } catch (error) {
          toast.error('Erro ao carregar regras');
        } finally {
          set({ isLoadingTransferRules: false });
        }
      },

      evaluateTransferRules: async (_conversationId, messageContent) => {
        try {
          const rules = get().transferRules.filter((r) => r.isActive).sort((a, b) => a.orderIndex - b.orderIndex);
          // Simple evaluation logic - in real implementation, this would be more sophisticated
          for (const rule of rules) {
            if (rule.triggerType === 'keyword' && rule.keywords) {
              const hasKeyword = rule.keywords.some((kw) => messageContent.toLowerCase().includes(kw.toLowerCase()));
              if (hasKeyword) return rule;
            }
          }
          return null;
        } catch (error) {
          return null;
        }
      },

      // Client Activation Actions
      setClientActivations: (activations) => set({ clientActivations: activations }),

      addClientActivation: async (activation) => {
        try {
          const result = await apiRequest<{ activation: ClientWhatsAppActivation }>('/ai/client-activations', {
            method: 'POST',
            body: JSON.stringify(activation),
          });
          
          set((state) => ({
            clientActivations: [...state.clientActivations, result.activation],
          }));
          return true;
        } catch (error) {
          toast.error('Erro ao criar ativação');
          return false;
        }
      },

      updateClientActivation: (id, updates) => {
        set((state) => ({
          clientActivations: state.clientActivations.map((act) =>
            act.id === id ? { ...act, ...updates, updatedAt: new Date().toISOString() } : act
          ),
        }));
      },

      fetchClientActivations: async (status) => {
        set({ isLoadingActivations: true });
        try {
          const params = status ? `?status=${status}` : '';
          const result = await apiRequest<{ activations: ClientWhatsAppActivation[] }>(`/ai/client-activations${params}`);
          set({ clientActivations: result.activations });
        } catch (error) {
          toast.error('Erro ao carregar ativações');
        } finally {
          set({ isLoadingActivations: false });
        }
      },

      sendActivationInvite: async (clientPhone, clientName) => {
        try {
          await apiRequest('/ai/client-activations/invite', {
            method: 'POST',
            body: JSON.stringify({ clientPhone, clientName }),
          });
          
          await get().fetchClientActivations();
          toast.success('Convite enviado com sucesso');
          return true;
        } catch (error) {
          toast.error('Erro ao enviar convite');
          return false;
        }
      },

      activateClient: async (clientPhone) => {
        try {
          await apiRequest('/ai/client-activations/activate', {
            method: 'POST',
            body: JSON.stringify({ clientPhone }),
          });
          
          await get().fetchClientActivations();
          toast.success('Cliente ativado com sucesso');
          return true;
        } catch (error) {
          toast.error('Erro ao ativar cliente');
          return false;
        }
      },

      // Waitlist Actions
      setWaitlistEntries: (entries) => set({ waitlistEntries: entries }),

      addWaitlistEntry: async (entry) => {
        try {
          const result = await apiRequest<{ entry: WaitlistEntry }>('/waitlist', {
            method: 'POST',
            body: JSON.stringify(entry),
          });
          
          set((state) => ({
            waitlistEntries: [...state.waitlistEntries, result.entry],
          }));
          toast.success('Entrada adicionada à lista de espera');
          return true;
        } catch (error) {
          toast.error('Erro ao adicionar à lista de espera');
          return false;
        }
      },

      updateWaitlistEntry: async (id, updates) => {
        try {
          const result = await apiRequest<{ entry: WaitlistEntry }>(`/waitlist/${id}`, {
            method: 'PUT',
            body: JSON.stringify(updates),
          });
          
          set((state) => ({
            waitlistEntries: state.waitlistEntries.map((entry) =>
              entry.id === id ? result.entry : entry
            ),
          }));
          toast.success('Entrada atualizada');
          return true;
        } catch (error) {
          toast.error('Erro ao atualizar entrada');
          return false;
        }
      },

      removeWaitlistEntry: async (id) => {
        try {
          await apiRequest(`/waitlist/${id}`, {
            method: 'DELETE',
          });
          
          set((state) => ({
            waitlistEntries: state.waitlistEntries.filter((entry) => entry.id !== id),
          }));
          toast.success('Entrada removida');
          return true;
        } catch (error) {
          toast.error('Erro ao remover entrada');
          return false;
        }
      },

      fetchWaitlistEntries: async (status) => {
        set({ isLoadingWaitlist: true });
        try {
          const params = status ? `?status=${status}` : '';
          const result = await apiRequest<{ entries: WaitlistEntry[] }>(`/waitlist${params}`);
          set({ waitlistEntries: result.entries });
        } catch (error) {
          toast.error('Erro ao carregar lista de espera');
        } finally {
          set({ isLoadingWaitlist: false });
        }
      },

      notifyWaitlistEntry: async (entryId) => {
        try {
          await apiRequest(`/waitlist/${entryId}/notify`, {
            method: 'POST',
          });
          
          await get().fetchWaitlistEntries();
          toast.success('Notificação enviada');
          return true;
        } catch (error) {
          toast.error('Erro ao enviar notificação');
          return false;
        }
      },

      convertWaitlistToAppointment: async (entryId, appointmentId) => {
        try {
          await apiRequest(`/waitlist/${entryId}/convert`, {
            method: 'POST',
            body: JSON.stringify({ appointmentId }),
          });
          
          await get().fetchWaitlistEntries();
          toast.success('Convertido para agendamento');
          return true;
        } catch (error) {
          toast.error('Erro ao converter entrada');
          return false;
        }
      },

      // Alert Template Actions
      setAlertTemplates: (templates) => set({ alertTemplates: templates }),

      addAlertTemplate: async (template) => {
        try {
          const result = await apiRequest<{ template: AlertTemplate }>('/ai/alert-templates', {
            method: 'POST',
            body: JSON.stringify(template),
          });
          
          set((state) => ({
            alertTemplates: [...state.alertTemplates, result.template],
          }));
          toast.success('Template de alerta criado');
          return true;
        } catch (error) {
          toast.error('Erro ao criar template');
          return false;
        }
      },

      updateAlertTemplate: async (id, updates) => {
        try {
          const result = await apiRequest<{ template: AlertTemplate }>(`/ai/alert-templates/${id}`, {
            method: 'PUT',
            body: JSON.stringify(updates),
          });
          
          set((state) => ({
            alertTemplates: state.alertTemplates.map((t) =>
              t.id === id ? result.template : t
            ),
          }));
          toast.success('Template atualizado');
          return true;
        } catch (error) {
          toast.error('Erro ao atualizar template');
          return false;
        }
      },

      removeAlertTemplate: async (id) => {
        try {
          await apiRequest(`/ai/alert-templates/${id}`, {
            method: 'DELETE',
          });
          
          set((state) => ({
            alertTemplates: state.alertTemplates.filter((t) => t.id !== id),
          }));
          toast.success('Template removido');
          return true;
        } catch (error) {
          toast.error('Erro ao remover template');
          return false;
        }
      },

      fetchAlertTemplates: async (alertType) => {
        set({ isLoadingAlertTemplates: true });
        try {
          const params = alertType ? `?alertType=${alertType}` : '';
          const result = await apiRequest<{ templates: AlertTemplate[] }>(`/ai/alert-templates${params}`);
          set({ alertTemplates: result.templates });
        } catch (error) {
          toast.error('Erro ao carregar templates');
        } finally {
          set({ isLoadingAlertTemplates: false });
        }
      },

      // Alert Log Actions
      setAlertLogs: (logs) => set({ alertLogs: logs }),

      addAlertLog: (log) => {
        set((state) => ({
          alertLogs: [log, ...state.alertLogs],
        }));
      },

      fetchAlertLogs: async (filters) => {
        set({ isLoadingAlertLogs: true });
        try {
          const params = new URLSearchParams();
          if (filters?.status) params.append('status', filters.status);
          if (filters?.conversationId) params.append('conversationId', filters.conversationId);
          
          const result = await apiRequest<{ logs: AlertLog[] }>(`/ai/alert-logs?${params.toString()}`);
          set({ alertLogs: result.logs });
        } catch (error) {
          toast.error('Erro ao carregar logs de alerta');
        } finally {
          set({ isLoadingAlertLogs: false });
        }
      },

      sendAlert: async ({ templateId, recipient, variables }) => {
        try {
          await apiRequest('/ai/alerts/send', {
            method: 'POST',
            body: JSON.stringify({ templateId, recipient, variables }),
          });
          
          toast.success('Alerta enviado');
          return true;
        } catch (error) {
          toast.error('Erro ao enviar alerta');
          return false;
        }
      },

      // Insight Actions
      setCurrentInsight: (insight) => set({ currentInsight: insight }),

      analyzeConversation: async (conversationId) => {
        try {
          const result = await apiRequest<{ insight: AIInsight }>(`/ai/conversations/${conversationId}/analyze`);
          set({ currentInsight: result.insight });
          return result.insight;
        } catch (error) {
          toast.error('Erro ao analisar conversa');
          return null;
        }
      },

      // Flow Actions
      setFlows: (flows) => set({ flows }),
      setCurrentFlow: (flow) => set({ currentFlow: flow }),

      addFlow: async (flow) => {
        try {
          const result = await apiRequest<{ flow: AIFlow }>('/ai/flows', {
            method: 'POST',
            body: JSON.stringify(flow),
          });
          
          set((state) => ({
            flows: [...state.flows, result.flow],
          }));
          toast.success('Fluxo criado com sucesso');
          return result.flow;
        } catch (error) {
          toast.error('Erro ao criar fluxo');
          return null;
        }
      },

      updateFlow: async (id, updates) => {
        try {
          const result = await apiRequest<{ flow: AIFlow }>(`/ai/flows/${id}`, {
            method: 'PUT',
            body: JSON.stringify(updates),
          });
          
          set((state) => ({
            flows: state.flows.map((flow) =>
              flow.id === id ? result.flow : flow
            ),
            currentFlow: state.currentFlow?.id === id ? result.flow : state.currentFlow,
          }));
          toast.success('Fluxo atualizado');
          return true;
        } catch (error) {
          toast.error('Erro ao atualizar fluxo');
          return false;
        }
      },

      removeFlow: async (id) => {
        try {
          await apiRequest(`/ai/flows/${id}`, {
            method: 'DELETE',
          });
          
          set((state) => ({
            flows: state.flows.filter((flow) => flow.id !== id),
            currentFlow: state.currentFlow?.id === id ? null : state.currentFlow,
          }));
          toast.success('Fluxo removido');
          return true;
        } catch (error) {
          toast.error('Erro ao remover fluxo');
          return false;
        }
      },

      fetchFlows: async (isActive) => {
        set({ isLoadingFlows: true });
        try {
          const params = isActive !== undefined ? `?isActive=${isActive}` : '';
          const result = await apiRequest<{ flows: AIFlow[] }>(`/ai/flows${params}`);
          set({ flows: result.flows });
        } catch (error) {
          toast.error('Erro ao carregar fluxos');
        } finally {
          set({ isLoadingFlows: false });
        }
      },

      activateFlow: async (id) => {
        try {
          await apiRequest(`/ai/flows/${id}/activate`, {
            method: 'POST',
          });
          
          // Refresh flows to get updated state
          await get().fetchFlows();
          toast.success('Fluxo ativado');
          return true;
        } catch (error) {
          toast.error('Erro ao ativar fluxo');
          return false;
        }
      },

      duplicateFlow: async (id) => {
        try {
          const result = await apiRequest<{ flow: AIFlow }>(`/ai/flows/${id}/duplicate`, {
            method: 'POST',
          });
          
          set((state) => ({
            flows: [...state.flows, result.flow],
          }));
          toast.success('Fluxo duplicado');
          return result.flow;
        } catch (error) {
          toast.error('Erro ao duplicar fluxo');
          return null;
        }
      },

      // Alert Configuration Actions
      updateAlertConfig: (category, updates) => {
        set((state) => ({
          alertConfig: {
            ...state.alertConfig,
            [category]: { ...state.alertConfig[category as keyof typeof state.alertConfig], ...updates },
          },
        }));
      },

      toggleAlertCategory: (category, enabled) => {
        set((state) => ({
          alertConfig: {
            ...state.alertConfig,
            [category]: { ...state.alertConfig[category], enabled },
          },
        }));
        toast.success(`${category} ${enabled ? 'ativado' : 'desativado'}`);
      },

      setAlertSchedule: (alertType, schedule) => {
        set((state) => ({
          alertConfig: {
            ...state.alertConfig,
            schedules: {
              ...state.alertConfig.schedules,
              [alertType]: { ...state.alertConfig.schedules[alertType as keyof typeof state.alertConfig.schedules], ...schedule },
            },
          },
        }));
      },

      testAlert: async (templateId, recipientPhone) => {
        try {
          await apiRequest('/ai/alerts/test', {
            method: 'POST',
            body: JSON.stringify({ templateId, recipientPhone }),
          });
          
          toast.success('Alerta de teste enviado!');
          return true;
        } catch (error) {
          toast.error('Erro ao enviar alerta de teste');
          return false;
        }
      },

      // General Actions
      resetStore: () => {
        set({
          botConfig: null,
          conversations: [],
          currentConversation: null,
          messages: {},
          transferRules: [],
          clientActivations: [],
          waitlistEntries: [],
          alertTemplates: [],
          alertLogs: [],
          flows: [],
          currentFlow: null,
          currentInsight: null,
        });
      },
    }),
    {
      name: 'ai-assistant-storage',
      partialize: (state) => ({
        botConfig: state.botConfig,
        alertConfig: state.alertConfig,
      }),
    }
  )
);
