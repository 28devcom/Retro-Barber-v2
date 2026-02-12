// User Types
export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'client' | 'barber' | 'admin';
  avatar?: string;
  createdAt: string;
}

export interface Client extends User {
  role: 'client';
  loyaltyPoints: number;
  loyaltyLevel: 'bronze' | 'silver' | 'gold' | 'diamond';
  totalVisits: number;
  favoriteBarberId?: string;
}

// Service Types
export interface Service {
  id: string;
  name: string;
  description: string;
  duration: number;
  price: number;
  image?: string;
  category: string;
  isActive: boolean;
}

// Barber Types
export interface Barber {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  role: 'barber';
  avatar: string;
  specialties: string[];
  bio: string;
  rating: number;
  totalReviews: number;
  experienceYears: number;
  isActive: boolean;
  schedule?: BarberSchedule[];
  createdAt: string;
}

export interface BarberSchedule {
  id: string;
  barberId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

// Appointment Types
export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface Appointment {
  id: string;
  clientId: string;
  clientName: string;
  barberId: string;
  barberName: string;
  barberAvatar?: string;
  serviceId: string;
  serviceName: string;
  servicePrice: number;
  date: string;
  time: string;
  duration: number;
  status: AppointmentStatus;
  notes?: string;
  confirmationCode: string;
  createdAt: string;
}

// Review Types
export interface Review {
  id: string;
  clientId: string;
  clientName: string;
  clientAvatar?: string;
  barberId: string;
  appointmentId: string;
  rating: number;
  comment: string;
  photos?: string[];
  createdAt: string;
}

// Notification Types
export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  isRead: boolean;
  createdAt: string;
}

// Dashboard Stats
export interface DashboardStats {
  totalRevenue: number;
  totalAppointments: number;
  newClients: number;
  occupancyRate: number;
  revenueChange: number;
  appointmentsChange: number;
  clientsChange: number;
}

// Financial Types
export interface Transaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  description: string;
  category: string;
  date: string;
  createdAt: string;
}

// Loyalty Types
export interface LoyaltyReward {
  id: string;
  name: string;
  description: string;
  pointsCost: number;
  discount: number;
  isActive: boolean;
}

// Form Types
export interface LoginFormData {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterFormData {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

export interface ScheduleFormData {
  serviceId: string;
  barberId: string;
  date: string;
  time: string;
  notes?: string;
}

// AI Assistant Enums
export type AIConversationStatus = 'active' | 'paused' | 'transferred' | 'closed';
export type AIConversationPriority = 'low' | 'normal' | 'high' | 'urgent';
export type AIMessageDirection = 'inbound' | 'outbound';
export type AIMessageSenderType = 'client' | 'ai' | 'agent' | 'system';
export type AIMessageContentType = 'text' | 'image' | 'audio' | 'video' | 'document' | 'template' | 'location';
export type AIMessageSentiment = 'positive' | 'neutral' | 'negative';
export type TransferRuleTriggerType = 'keyword' | 'sentiment' | 'intent' | 'no_resolution' | 'explicit_request' | 'business_hours' | 'queue_full';
export type TransferRuleAction = 'transfer' | 'notify' | 'tag' | 'close';
export type ClientActivationStatus = 'pending' | 'sent' | 'responded' | 'activated' | 'expired' | 'failed';
export type WaitlistStatus = 'waiting' | 'notified' | 'converted' | 'expired' | 'cancelled';
export type WaitlistUrgency = 'low' | 'normal' | 'high';
export type AlertType = 
  | 'transfer' 
  | 'system' 
  | 'business_hours' 
  | 'queue_full' 
  | 'sentiment_alert' 
  | 'custom'
  // Transactional alerts
  | 'appointment_confirmation'
  | 'appointment_reminder_1day'
  | 'appointment_reminder_1hour'
  | 'appointment_cancellation'
  | 'appointment_changed'
  // Loyalty alerts
  | 'loyalty_levelup'
  | 'loyalty_points_expiring'
  | 'loyalty_redemption'
  // Operational alerts
  | 'waitlist_notification'
  | 'special_promotion'
  // Opt-out/in
  | 'opt_out'
  | 'opt_in';
export type AlertChannel = 'whatsapp' | 'email' | 'dashboard' | 'push';
export type AlertStatus = 'pending' | 'sent' | 'delivered' | 'failed' | 'read';

// AI Bot Configuration
export interface AIBotConfig {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  model: string;
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  topP: number;
  frequencyPenalty: number;
  presencePenalty: number;
  isActive: boolean;
  autoReplyEnabled: boolean;
  handoffEnabled: boolean;
  businessHoursOnly: boolean;
  businessHoursStart: string;
  businessHoursEnd: string;
  businessDays: number[];
  responseDelaySeconds: number;
  createdAt: string;
  updatedAt: string;
}

// AI Conversation
export interface AIConversation {
  id: string;
  tenantId: string;
  clientPhone: string;
  clientName?: string;
  whatsappSessionId?: string;
  chatId?: string;
  status: AIConversationStatus;
  priority: AIConversationPriority;
  assignedAgentId?: string;
  aiBotConfigId?: string;
  context: Record<string, unknown>;
  metadata: Record<string, unknown>;
  lastMessageAt?: string;
  transferredAt?: string;
  transferReason?: string;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// AI Message
export interface AIMessage {
  id: string;
  tenantId: string;
  conversationId: string;
  direction: AIMessageDirection;
  senderType: AIMessageSenderType;
  senderId?: string;
  content: string;
  contentType: AIMessageContentType;
  tokensUsed?: number;
  latencyMs?: number;
  model?: string;
  sentiment?: AIMessageSentiment;
  intent?: string;
  confidence?: number;
  metadata: Record<string, unknown>;
  externalId?: string;
  deliveredAt?: string;
  readAt?: string;
  failedAt?: string;
  failureReason?: string;
  createdAt: string;
}

// Transfer Rule
export interface TransferRule {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  triggerType: TransferRuleTriggerType;
  triggerConditions: Record<string, unknown>;
  keywords?: string[];
  sentimentThreshold?: 'any' | 'negative' | 'very_negative';
  intentPatterns?: string[];
  noResolutionCount?: number;
  action: TransferRuleAction;
  targetQueueId?: string;
  targetAgentId?: string;
  priorityOverride?: AIConversationPriority;
  messageTemplate?: string;
  isActive: boolean;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
}

// Client WhatsApp Activation
export interface ClientWhatsAppActivation {
  id: string;
  tenantId: string;
  clientPhone: string;
  clientName?: string;
  status: ClientActivationStatus;
  invitationMessage: string;
  activationCode?: string;
  invitationSentAt?: string;
  respondedAt?: string;
  activatedAt?: string;
  conversationId?: string;
  source: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

// Waitlist Entry
export interface WaitlistEntry {
  id: string;
  tenantId: string;
  clientPhone: string;
  clientName?: string;
  preferredService?: string;
  preferredBarberId?: string;
  preferredDate?: string;
  preferredTimeStart?: string;
  preferredTimeEnd?: string;
  urgency: WaitlistUrgency;
  notes?: string;
  status: WaitlistStatus;
  notificationCount: number;
  lastNotifiedAt?: string;
  convertedToAppointmentId?: string;
  conversationId?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

// Alert Template
export interface AlertTemplate {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  alertType: AlertType;
  channel: AlertChannel;
  subjectTemplate?: string;
  bodyTemplate: string;
  variables: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// Alert Log
export interface AlertLog {
  id: string;
  tenantId: string;
  alertTemplateId?: string;
  alertType: AlertType;
  channel: AlertChannel;
  recipient: string;
  subject?: string;
  content: string;
  status: AlertStatus;
  sentAt?: string;
  deliveredAt?: string;
  readAt?: string;
  failedAt?: string;
  failureReason?: string;
  metadata: Record<string, unknown>;
  relatedConversationId?: string;
  relatedMessageId?: string;
  createdAt: string;
}

// AI Flow Node Types
export type FlowNodeType = 
  | 'start' 
  | 'message' 
  | 'question' 
  | 'condition' 
  | 'action' 
  | 'transfer' 
  | 'end';

// Flow Node
export interface FlowNode {
  id: string;
  type: FlowNodeType;
  position: { x: number; y: number };
  data: {
    label: string;
    content?: string;
    variable?: string;
    condition?: {
      variable: string;
      operator: 'equals' | 'contains' | 'greater_than' | 'less_than' | 'exists';
      value?: string;
    };
    actionType?: 'book_appointment' | 'check_availability' | 'cancel_appointment' | 'check_loyalty' | 'custom';
    actionConfig?: Record<string, unknown>;
    waitForReply?: boolean;
    saveToContext?: boolean;
    messageTemplate?: string;
    fallbackMessage?: string;
    timeout?: number;
    retryCount?: number;
  };
}

// Flow Edge
export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  condition?: string;
  animated?: boolean;
  style?: Record<string, unknown>;
}

// AI Flow
export interface AIFlow {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  triggerType: 'keyword' | 'intent' | 'always' | 'manual';
  triggers?: string[];
  nodes: FlowNode[];
  edges: FlowEdge[];
  isActive: boolean;
  isDefault: boolean;
  category?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

// AI Assistant API Request/Response Types
export interface AIChatRequest {
  message: string;
  conversationId?: string;
  context?: Record<string, unknown>;
}

export interface AIChatResponse {
  message: AIMessage;
  conversation: AIConversation;
  shouldTransfer: boolean;
  transferReason?: string;
}

export interface AITransferRequest {
  conversationId: string;
  reason: string;
  targetAgentId?: string;
  targetQueueId?: string;
  priority?: AIConversationPriority;
}

export interface AIInsight {
  conversationId: string;
  sentiment: AIMessageSentiment;
  intent: string;
  confidence: number;
  suggestedActions: string[];
  summary?: string;
}
