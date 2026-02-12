import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  MessageSquare,
  Calendar,
  CheckCircle,
  Clock,
  AlertTriangle,
  Users,
  ArrowUpRight,
  ArrowDownRight,
  Search,
  Filter,
  Eye,
  UserPlus,
  RefreshCw,
  Zap,
  Brain,
  Crown,
  Gift,
  Download,
  Settings,
  Wifi,
  WifiOff,
  ChevronDown,
  ChevronUp,
  Bell,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { useAIAssistantStore } from '@/store/aiAssistantStore';
import { useDataStore } from '@/store/dataStore';
import { useLoyaltyStore } from '@/store/loyaltyStore';
import { useAuthStore } from '@/store/authStore';
import { TransferRulesConfig } from '@/components/ai';
import type { AIConversation, AIMessage, AIConversationStatus, AIConversationPriority } from '@/types';

// Import the real socket client
import { getEventsSocket } from '@/lib/eventsSocket';

// ============================================
// Types & Interfaces
// ============================================

interface MetricCardProps {
  title: string;
  value: string | number;
  change: string;
  trend: 'up' | 'down';
  icon: React.ElementType;
  loading?: boolean;
}

interface AlertItem {
  id: string;
  type: 'transfer' | 'timeout' | 'sentiment' | 'system';
  message: string;
  conversationId: string;
  timestamp: string;
}

interface ConversationFilters {
  status: AIConversationStatus | 'all';
  priority: AIConversationPriority | 'all';
  search: string;
  dateRange: 'today' | 'week' | 'month' | 'all';
}

// ============================================
// Utility Functions
// ============================================

const formatRelativeTime = (date: string): string => {
  const now = new Date();
  const past = new Date(date);
  const diffMs = now.getTime() - past.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'agora';
  if (diffMins < 60) return `há ${diffMins} min`;
  if (diffHours < 24) return `há ${diffHours}h`;
  return `há ${diffDays}d`;
};

const getStatusConfig = (status: AIConversationStatus) => {
  const configs = {
    active: { color: 'bg-green-500/20 text-green-400 border-green-500/30', icon: Zap, label: 'Ativo' },
    paused: { color: 'bg-blue-500/20 text-blue-400 border-blue-500/30', icon: Clock, label: 'Pausado' },
    transferred: { color: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30', icon: UserPlus, label: 'Transferido' },
    closed: { color: 'bg-gray-500/20 text-gray-400 border-gray-500/30', icon: CheckCircle, label: 'Encerrado' },
  };
  return configs[status] || configs.active;
};

const getPriorityConfig = (priority: AIConversationPriority) => {
  const configs = {
    low: { color: 'bg-gray-500/20 text-gray-400', label: 'Baixa' },
    normal: { color: 'bg-blue-500/20 text-blue-400', label: 'Normal' },
    high: { color: 'bg-yellow-500/20 text-yellow-400', label: 'Alta' },
    urgent: { color: 'bg-red-500/20 text-red-400', label: 'Urgente' },
  };
  return configs[priority] || configs.normal;
};

// ============================================
// Metric Card Component
// ============================================

const MetricCard = ({ title, value, change, trend, icon: Icon, loading }: MetricCardProps) => (
  <Card className="bg-[#1a1a1a] border-[#333] rounded-xl">
    <CardContent className="p-6">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-[#999] text-sm">{title}</p>
          {loading ? (
            <Skeleton className="h-8 w-24 mt-1 bg-[#333]" />
          ) : (
            <p className="text-2xl font-bold text-white mt-1">{value}</p>
          )}
          {!loading && (
            <div className={`flex items-center gap-1 mt-2 ${trend === 'up' ? 'text-green-400' : 'text-red-400'}`}>
              {trend === 'up' ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
              <span className="text-sm">{change}</span>
            </div>
          )}
        </div>
        <div className="w-12 h-12 rounded-lg bg-[#C9A962]/10 flex items-center justify-center">
          <Icon className="w-6 h-6 text-[#C9A962]" />
        </div>
      </div>
    </CardContent>
  </Card>
);

// ============================================
// Alerts Panel Component
// ============================================

const AlertsPanel = ({ 
  alerts, 
  onViewConversation, 
  isExpanded, 
  onToggle 
}: { 
  alerts: AlertItem[]; 
  onViewConversation: (id: string) => void;
  isExpanded: boolean;
  onToggle: () => void;
}) => {
  const getAlertIcon = (type: AlertItem['type']) => {
    switch (type) {
      case 'transfer': return <UserPlus className="w-4 h-4 text-yellow-400" />;
      case 'timeout': return <Clock className="w-4 h-4 text-red-400" />;
      case 'sentiment': return <AlertTriangle className="w-4 h-4 text-orange-400" />;
      default: return <Bell className="w-4 h-4 text-blue-400" />;
    }
  };

  const getAlertColor = (type: AlertItem['type']) => {
    switch (type) {
      case 'transfer': return 'border-yellow-500/30 bg-yellow-500/10';
      case 'timeout': return 'border-red-500/30 bg-red-500/10';
      case 'sentiment': return 'border-orange-500/30 bg-orange-500/10';
      default: return 'border-blue-500/30 bg-blue-500/10';
    }
  };

  const displayAlerts = isExpanded ? alerts : alerts.slice(0, 5);

  return (
    <Card className="bg-[#1a1a1a] border-[#333] rounded-xl overflow-hidden">
      <CardHeader className="pb-3 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#C9A962]" />
          <CardTitle className="text-white text-lg">Alertas Recentes</CardTitle>
          {alerts.length > 0 && (
            <Badge className="bg-[#C9A962] text-black">{alerts.length}</Badge>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={onToggle} className="text-[#999]">
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </Button>
      </CardHeader>
      <CardContent className="pt-0">
        {alerts.length === 0 ? (
          <div className="text-center py-8 text-[#666]">
            <CheckCircle className="w-8 h-8 mx-auto mb-2" />
            <p>Nenhum alerta no momento</p>
          </div>
        ) : (
          <div className="space-y-2">
            {displayAlerts.map((alert) => (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className={`flex items-center gap-3 p-3 rounded-lg border ${getAlertColor(alert.type)}`}
              >
                {getAlertIcon(alert.type)}
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm truncate">{alert.message}</p>
                  <p className="text-[#666] text-xs">{formatRelativeTime(alert.timestamp)}</p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onViewConversation(alert.conversationId)}
                  className="text-[#C9A962] hover:text-[#C9A962] hover:bg-[#C9A962]/10"
                >
                  <Eye className="w-4 h-4" />
                </Button>
              </motion.div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

// ============================================
// Conversation Detail Modal
// ============================================

const ConversationDetailModal = ({
  conversation,
  isOpen,
  onClose,
  onTakeover,
  messages,
  isLoading,
}: {
  conversation: AIConversation | null;
  isOpen: boolean;
  onClose: () => void;
  onTakeover: (reason: string) => void;
  messages: AIMessage[];
  isLoading: boolean;
}) => {
  const { clients } = useDataStore();
  const { clients: loyaltyClients } = useLoyaltyStore();
  
  if (!conversation) return null;

  const client = clients.find(c => c.phone === conversation.clientPhone);
  const loyaltyClient = loyaltyClients[client?.id || ''];
  const statusConfig = getStatusConfig(conversation.status);

  const handleTakeover = () => onTakeover('manual_takeover');
  const handleTransfer = () => onTakeover('explicit_transfer');

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#1a1a1a] border-[#333] text-white max-w-4xl max-h-[90vh] p-0 gap-0">
        <DialogHeader className="p-6 border-b border-[#333]">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <Avatar className="w-12 h-12 bg-[#C9A962]/20">
                <AvatarFallback className="bg-[#C9A962]/20 text-[#C9A962]">
                  {(conversation.clientName || conversation.clientPhone).slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <DialogTitle className="text-white text-xl">
                  {conversation.clientName || conversation.clientPhone}
                </DialogTitle>
                <div className="flex items-center gap-2 mt-1">
                  <Badge className={statusConfig.color}>
                    <statusConfig.icon className="w-3 h-3 mr-1" />
                    {statusConfig.label}
                  </Badge>
                  {loyaltyClient && (
                    <Badge className="bg-[#C9A962]/20 text-[#C9A962]">
                      <Crown className="w-3 h-3 mr-1" />
                      {loyaltyClient.level}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="text-right text-sm text-[#666]">
              <p>ID: {conversation.id.slice(0, 8)}</p>
              <p>Iniciado {formatRelativeTime(conversation.createdAt)}</p>
            </div>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-3 h-[60vh]">
          {/* Client Context Panel */}
          <div className="border-r border-[#333] p-4 space-y-4">
            <h3 className="text-[#C9A962] font-medium flex items-center gap-2">
              <Users className="w-4 h-4" />
              Contexto do Cliente
            </h3>
            
            {client ? (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#666]">Telefone</span>
                  <span className="text-white">{client.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#666]">Visitas</span>
                  <span className="text-white">{loyaltyClient?.visits || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#666]">Pontos</span>
                  <span className="text-[#C9A962]">{loyaltyClient?.availablePoints || 0}</span>
                </div>
                {loyaltyClient?.lastVisitDate && (
                  <div className="flex justify-between">
                    <span className="text-[#666]">Última visita</span>
                    <span className="text-white">{formatRelativeTime(loyaltyClient.lastVisitDate)}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[#666] text-sm">Cliente não encontrado na base</p>
            )}

            <Separator className="bg-[#333]" />

            <h3 className="text-[#C9A962] font-medium flex items-center gap-2">
              <Gift className="w-4 h-4" />
              Benefícios Fidelidade
            </h3>
            {loyaltyClient ? (
              <div className="text-sm space-y-1">
                {Object.entries(loyaltyClient).length > 0 ? (
                  <p className="text-white">Nível: <span className="text-[#C9A962]">{loyaltyClient.level}</span></p>
                ) : (
                  <p className="text-[#666]">Sem dados de fidelidade</p>
                )}
              </div>
            ) : (
              <p className="text-[#666] text-sm">Programa de fidelidade não ativo</p>
            )}
          </div>

          {/* Message History */}
          <div className="col-span-2 flex flex-col">
            <ScrollArea className="flex-1 p-4">
              {isLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-16 bg-[#333]" />
                  ))}
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-12 text-[#666]">
                  <MessageSquare className="w-8 h-8 mx-auto mb-2" />
                  <p>Sem mensagens</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((msg, idx) => {
                    const isClient = msg.senderType === 'client';
                    const isSystem = msg.senderType === 'system';
                    const hasIssue = msg.sentiment === 'negative' || (msg.confidence && msg.confidence < 0.5);

                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        className={`flex ${isClient ? 'justify-start' : isSystem ? 'justify-center' : 'justify-end'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-lg p-3 ${
                            isClient
                              ? 'bg-[#333] text-white'
                              : isSystem
                              ? 'bg-[#222] text-[#666] text-sm'
                              : 'bg-[#C9A962]/20 text-white border border-[#C9A962]/30'
                          } ${hasIssue ? 'border-red-500/50' : ''}`}
                        >
                          {hasIssue && (
                            <div className="flex items-center gap-1 text-red-400 text-xs mb-1">
                              <AlertTriangle className="w-3 h-3" />
                              <span>Problema detectado</span>
                            </div>
                          )}
                          <p>{msg.content}</p>
                          <span className="text-xs text-[#666] mt-1 block">
                            {formatRelativeTime(msg.createdAt)}
                          </span>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>

            {/* Action Buttons */}
            {conversation.status === 'active' || conversation.status === 'paused' ? (
              <div className="p-4 border-t border-[#333] flex gap-3">
                <Button
                  variant="outline"
                  onClick={onClose}
                  className="border-[#333] text-white hover:bg-[#333]"
                >
                  Deixar bot continuar
                </Button>
                <Button
                  onClick={handleTakeover}
                  className="bg-[#C9A962] text-black hover:bg-[#C9A962]/90"
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Assumir conversa
                </Button>
                <Button
                  variant="outline"
                  onClick={handleTransfer}
                  className="border-yellow-500/50 text-yellow-400 hover:bg-yellow-500/10"
                >
                  Transferir para humano
                </Button>
              </div>
            ) : (
              <div className="p-4 border-t border-[#333]">
                <Badge className="bg-gray-500/20 text-gray-400">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Conversa {conversation.status === 'closed' ? 'encerrada' : 'transferida'}
                </Badge>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// ============================================
// Main Dashboard Component
// ============================================

export function AdminConversationsAI() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const {
    conversations,
    messages,
    isLoadingConversations,
    isLoadingMessages,
    fetchConversations,
    setCurrentConversation,
    fetchMessages,
    transferConversation,
    fetchTransferRules,
    addConversation,
    updateConversation,
    addMessage,
  } = useAIAssistantStore();

  const { appointments } = useDataStore();

  // State
  const [activeTab, setActiveTab] = useState('conversations');
  const [selectedConversation, setSelectedConversation] = useState<AIConversation | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAlertsExpanded, setIsAlertsExpanded] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [apiStatus, setApiStatus] = useState({ groq: true, whatssuite: true });
  
  const [filters, setFilters] = useState<ConversationFilters>({
    status: 'all',
    priority: 'all',
    search: '',
    dateRange: 'today',
  });

  // Real Socket.IO Connection
  useEffect(() => {
    let socket: ReturnType<typeof getEventsSocket> extends Promise<infer T> ? T : never;
    
    const setupSocket = async () => {
      const token = localStorage.getItem('token');
      if (!token) return;

      // Get the shared socket instance
      socket = await getEventsSocket(token);
      
      if (!socket) {
        setIsConnected(false);
        return;
      }

      // Set initial connection state
      setIsConnected(socket.connected);

      // Register connection event handlers
      const handleConnect = () => {
        setIsConnected(true);
        console.log('[Socket] Connected to events namespace');
      };

      const handleDisconnect = () => {
        setIsConnected(false);
        console.log('[Socket] Disconnected from events namespace');
      };

      // Register conversation event handlers
      const handleConversationNew = (data: { conversation: AIConversation }) => {
        console.log('[Socket] New conversation:', data.conversation.id);
        addConversation(data.conversation);
        toast.info(`Nova conversa iniciada: ${data.conversation.clientName || data.conversation.clientPhone}`);
      };

      const handleConversationUpdated = (data: { conversation: AIConversation }) => {
        console.log('[Socket] Conversation updated:', data.conversation.id);
        updateConversation(data.conversation.id, data.conversation);
      };

      const handleConversationMessage = (data: { conversationId: string; message: AIMessage }) => {
        console.log('[Socket] New message in conversation:', data.conversationId);
        addMessage(data.conversationId, data.message);
      };

      const handleConversationTransferred = (data: { conversationId: string; reason: string; transferredBy?: string }) => {
        console.log('[Socket] Conversation transferred:', data.conversationId);
        updateConversation(data.conversationId, {
          status: 'transferred',
          transferredAt: new Date().toISOString(),
          transferReason: data.reason,
          assignedAgentId: data.transferredBy,
        });
        toast.warning(`Conversa transferida: ${data.reason}`);
      };

      const handleConversationTimeout = (data: { conversationId: string; reason: string }) => {
        console.log('[Socket] Conversation timeout:', data.conversationId);
        toast.error(`Timeout na conversa: ${data.reason}`);
      };

      // Attach event listeners
      socket.on('connect', handleConnect);
      socket.on('disconnect', handleDisconnect);
      socket.on('conversation:new', handleConversationNew);
      socket.on('conversation:updated', handleConversationUpdated);
      socket.on('conversation:message', handleConversationMessage);
      socket.on('conversation:transferred', handleConversationTransferred);
      socket.on('conversation:timeout', handleConversationTimeout);
    };

    setupSocket();

    // Cleanup on unmount
    return () => {
      if (socket) {
        socket.off('connect');
        socket.off('disconnect');
        socket.off('conversation:new');
        socket.off('conversation:updated');
        socket.off('conversation:message');
        socket.off('conversation:transferred');
        socket.off('conversation:timeout');
      }
    };
  }, [addConversation, updateConversation, addMessage]);

  // Initial data fetch
  useEffect(() => {
    fetchConversations();
    fetchTransferRules();
  }, [fetchConversations, fetchTransferRules]);

  // API Status polling
  useEffect(() => {
    const checkApiStatus = async () => {
      try {
        const [groqRes, healthRes] = await Promise.all([
          fetch('/api/v1/ai/health/groq').catch(() => null),
          fetch('/api/v1/health').catch(() => null),
        ]);

        setApiStatus({
          groq: groqRes?.ok || false,
          whatssuite: healthRes?.ok || false,
        });
      } catch {
        setApiStatus({ groq: false, whatssuite: false });
      }
    };

    checkApiStatus();
    const interval = setInterval(checkApiStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  // Metrics calculation
  const metrics = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const activeCount = conversations.filter(c => c.status === 'active').length;
    const appointmentsToday = appointments.filter(a => a.date === today && a.status !== 'cancelled').length;
    
    const closedConversations = conversations.filter(c => c.status === 'closed');
    const successRate = closedConversations.length > 0
      ? Math.round((closedConversations.filter(c => !c.transferReason).length / closedConversations.length) * 100)
      : 0;

    const aiMessages = Object.values(messages).flat().filter(m => m.senderType === 'ai');
    const avgLatency = aiMessages.length > 0
      ? Math.round(aiMessages.reduce((acc, m) => acc + (m.latencyMs || 0), 0) / aiMessages.length)
      : 0;

    return {
      activeConversations: activeCount,
      appointmentsToday,
      successRate,
      avgResponseTime: avgLatency,
    };
  }, [conversations, appointments, messages]);

  // Generate alerts from conversations
  const alerts = useMemo<AlertItem[]>(() => {
    const items: AlertItem[] = [];
    
    conversations.forEach(conv => {
      if (conv.status === 'transferred') {
        items.push({
          id: `transfer-${conv.id}`,
          type: 'transfer',
          message: `${conv.clientName || conv.clientPhone} foi transferido`,
          conversationId: conv.id,
          timestamp: conv.transferredAt || conv.updatedAt,
        });
      }
      
      const convMessages = messages[conv.id] || [];
      const lastMessage = convMessages[convMessages.length - 1];
      if (lastMessage?.sentiment === 'negative') {
        items.push({
          id: `sentiment-${conv.id}`,
          type: 'sentiment',
          message: `Sentimento negativo detectado em ${conv.clientName || conv.clientPhone}`,
          conversationId: conv.id,
          timestamp: lastMessage.createdAt,
        });
      }
    });

    return items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 10);
  }, [conversations, messages]);

  // Filter conversations
  const filteredConversations = useMemo(() => {
    return conversations.filter(conv => {
      if (filters.status !== 'all' && conv.status !== filters.status) return false;
      if (filters.priority !== 'all' && conv.priority !== filters.priority) return false;
      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        const matchName = conv.clientName?.toLowerCase().includes(searchLower);
        const matchPhone = conv.clientPhone.toLowerCase().includes(searchLower);
        if (!matchName && !matchPhone) return false;
      }
      if (filters.dateRange !== 'all') {
        const days = filters.dateRange === 'today' ? 1 : filters.dateRange === 'week' ? 7 : 30;
        const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        if (new Date(conv.createdAt) < cutoff) return false;
      }
      return true;
    });
  }, [conversations, filters]);

  // Handlers
  const handleViewConversation = useCallback(async (conv: AIConversation) => {
    setSelectedConversation(conv);
    setCurrentConversation(conv);
    await fetchMessages(conv.id);
    setIsModalOpen(true);
  }, [fetchMessages, setCurrentConversation]);

  // Updated takeover handler that calls the real backend API
  const handleTakeover = useCallback(async (reason: string) => {
    if (!selectedConversation) return;
    
    try {
      // Call the real backend transfer endpoint
      const success = await transferConversation(selectedConversation.id, reason, user?.id);
      
      if (success) {
        toast.success('Conversa assumida com sucesso!');
        setIsModalOpen(false);
        // Refresh conversations to get updated state
        fetchConversations();
      }
    } catch (error) {
      toast.error('Erro ao assumir conversa');
    }
  }, [selectedConversation, transferConversation, user?.id, fetchConversations]);

  const handleExport = useCallback(() => {
    const data = filteredConversations.map(conv => ({
      id: conv.id,
      client: conv.clientName || conv.clientPhone,
      status: conv.status,
      priority: conv.priority,
      createdAt: conv.createdAt,
      lastMessageAt: conv.lastMessageAt,
    }));
    
    const csv = [
      ['ID', 'Cliente', 'Status', 'Prioridade', 'Criado em', 'Última mensagem'].join(','),
      ...data.map(d => Object.values(d).join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `conversations-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exportação concluída!');
  }, [filteredConversations]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsModalOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        document.getElementById('search-input')?.focus();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'r') {
        e.preventDefault();
        fetchConversations();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fetchConversations]);

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-6 border-b border-[#333]"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#C9A962]/10 flex items-center justify-center">
              <Brain className="w-6 h-6 text-[#C9A962]" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Conversas IA</h1>
              <p className="text-[#999]">Monitoramento em tempo real de conversações com o assistente virtual</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {/* API Status */}
            <div className="flex items-center gap-3 text-sm">
              <div className="flex items-center gap-2">
                {apiStatus.groq ? (
                  <Wifi className="w-4 h-4 text-green-400" />
                ) : (
                  <WifiOff className="w-4 h-4 text-red-400" />
                )}
                <span className={apiStatus.groq ? 'text-green-400' : 'text-red-400'}>
                  Groq API
                </span>
              </div>
              <div className="flex items-center gap-2">
                {apiStatus.whatssuite ? (
                  <Wifi className="w-4 h-4 text-green-400" />
                ) : (
                  <WifiOff className="w-4 h-4 text-red-400" />
                )}
                <span className={apiStatus.whatssuite ? 'text-green-400' : 'text-red-400'}>
                  WhatsSuite
                </span>
              </div>
              {/* Connection Status Indicator */}
              <div className="flex items-center gap-2 ml-2">
                {isConnected ? (
                  <>
                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    <span className="text-green-400">Conectado</span>
                  </>
                ) : (
                  <>
                    <div className="w-2 h-2 rounded-full bg-red-400" />
                    <span className="text-red-400">Desconectado</span>
                  </>
                )}
              </div>
            </div>

            <Button
              variant="ghost"
              onClick={() => navigate('/admin/dashboard')}
              className="text-white/80 hover:text-white hover:bg-white/10"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Voltar ao Dashboard
            </Button>
            <Button
              variant="outline"
              onClick={handleExport}
              className="border-[#333] text-white hover:bg-[#333]"
            >
              <Download className="w-4 h-4 mr-2" />
              Exportar
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="px-6 pt-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-[#1a1a1a] border border-[#333]">
            <TabsTrigger value="conversations" className="data-[state=active]:bg-[#C9A962] data-[state=active]:text-black">
              <MessageSquare className="w-4 h-4 mr-2" />
              Conversas
            </TabsTrigger>
            <TabsTrigger value="transfer-rules" className="data-[state=active]:bg-[#C9A962] data-[state=active]:text-black">
              <Settings className="w-4 h-4 mr-2" />
              Regras de Transferência
            </TabsTrigger>
          </TabsList>

          <TabsContent value="conversations" className="mt-6 space-y-6">
            {/* Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                title="Conversas Ativas"
                value={metrics.activeConversations}
                change="+12%"
                trend="up"
                icon={MessageSquare}
                loading={isLoadingConversations}
              />
              <MetricCard
                title="Agendamentos Hoje"
                value={metrics.appointmentsToday}
                change="+5%"
                trend="up"
                icon={Calendar}
                loading={isLoadingConversations}
              />
              <MetricCard
                title="Taxa de Sucesso"
                value={`${metrics.successRate}%`}
                change="+3%"
                trend="up"
                icon={CheckCircle}
                loading={isLoadingConversations}
              />
              <MetricCard
                title="Tempo Médio de Resposta"
                value={`${metrics.avgResponseTime}ms`}
                change="-15%"
                trend="down"
                icon={Clock}
                loading={isLoadingConversations}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Alerts Panel */}
              <div className="lg:col-span-1">
                <AlertsPanel
                  alerts={alerts}
                  onViewConversation={(id) => {
                    const conv = conversations.find(c => c.id === id);
                    if (conv) handleViewConversation(conv);
                  }}
                  isExpanded={isAlertsExpanded}
                  onToggle={() => setIsAlertsExpanded(!isAlertsExpanded)}
                />
              </div>

              {/* Conversations Table */}
              <div className="lg:col-span-3">
                <Card className="bg-[#1a1a1a] border-[#333] rounded-xl">
                  <CardHeader className="pb-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <CardTitle className="text-white">Conversas</CardTitle>
                      
                      {/* Filters */}
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#666]" />
                          <Input
                            id="search-input"
                            placeholder="Buscar cliente..."
                            value={filters.search}
                            onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
                            className="pl-10 bg-[#0a0a0a] border-[#333] text-white w-48"
                          />
                        </div>
                        
                        <Select
                          value={filters.status}
                          onValueChange={(v) => setFilters(f => ({ ...f, status: v as any }))}
                        >
                          <SelectTrigger className="w-32 bg-[#0a0a0a] border-[#333] text-white">
                            <Filter className="w-4 h-4 mr-2" />
                            <SelectValue placeholder="Status" />
                          </SelectTrigger>
                          <SelectContent className="bg-[#1a1a1a] border-[#333]">
                            <SelectItem value="all">Todos</SelectItem>
                            <SelectItem value="active">Ativo</SelectItem>
                            <SelectItem value="paused">Pausado</SelectItem>
                            <SelectItem value="transferred">Transferido</SelectItem>
                            <SelectItem value="closed">Encerrado</SelectItem>
                          </SelectContent>
                        </Select>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => fetchConversations()}
                          className="text-[#999]"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  
                  <CardContent>
                    {isLoadingConversations ? (
                      <div className="space-y-2">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <Skeleton key={i} className="h-12 bg-[#333]" />
                        ))}
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow className="border-[#333] hover:bg-transparent">
                            <TableHead className="text-[#999]">Cliente</TableHead>
                            <TableHead className="text-[#999]">Status</TableHead>
                            <TableHead className="text-[#999]">Prioridade</TableHead>
                            <TableHead className="text-[#999]">Última Mensagem</TableHead>
                            <TableHead className="text-[#999] text-right">Ações</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredConversations.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={5} className="text-center py-12 text-[#666]">
                                <MessageSquare className="w-8 h-8 mx-auto mb-2" />
                                <p>Nenhuma conversa encontrada</p>
                              </TableCell>
                            </TableRow>
                          ) : (
                            filteredConversations.map((conv) => {
                              const statusConfig = getStatusConfig(conv.status);
                              const priorityConfig = getPriorityConfig(conv.priority);
                              
                              return (
                                <TableRow key={conv.id} className="border-[#333] hover:bg-[#222]">
                                  <TableCell>
                                    <div className="flex items-center gap-3">
                                      <Avatar className="w-8 h-8 bg-[#333]">
                                        <AvatarFallback className="bg-[#333] text-[#999] text-xs">
                                          {(conv.clientName || conv.clientPhone).slice(0, 2).toUpperCase()}
                                        </AvatarFallback>
                                      </Avatar>
                                      <div>
                                        <p className="text-white font-medium">
                                          {conv.clientName || conv.clientPhone}
                                        </p>
                                        {conv.clientName && (
                                          <p className="text-[#666] text-xs">{conv.clientPhone}</p>
                                        )}
                                      </div>
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    <Badge className={statusConfig.color}>
                                      <statusConfig.icon className="w-3 h-3 mr-1" />
                                      {statusConfig.label}
                                    </Badge>
                                  </TableCell>
                                  <TableCell>
                                    <Badge className={priorityConfig.color}>
                                      {priorityConfig.label}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="text-[#999]">
                                    {conv.lastMessageAt ? formatRelativeTime(conv.lastMessageAt) : '-'}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <div className="flex items-center justify-end gap-2">
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => handleViewConversation(conv)}
                                        className="text-[#C9A962] hover:text-[#C9A962] hover:bg-[#C9A962]/10"
                                      >
                                        <Eye className="w-4 h-4 mr-1" />
                                        Ver
                                      </Button>
                                      {(conv.status === 'active' || conv.status === 'paused') && (
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => handleViewConversation(conv)}
                                          className="text-yellow-400 hover:text-yellow-400 hover:bg-yellow-400/10"
                                        >
                                          <UserPlus className="w-4 h-4 mr-1" />
                                          Assumir
                                        </Button>
                                      )}
                                    </div>
                                  </TableCell>
                                </TableRow>
                              );
                            })
                          )}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="transfer-rules" className="mt-6">
            <TransferRulesConfig />
          </TabsContent>
        </Tabs>
      </div>

      {/* Connection Status */}
      {!isConnected && (
        <Alert className="fixed bottom-4 right-4 bg-red-500/20 border-red-500/50 w-auto">
          <WifiOff className="w-4 h-4 text-red-400" />
          <AlertDescription className="text-red-400">
            Desconectado do servidor. Tentando reconectar...
          </AlertDescription>
        </Alert>
      )}

      {/* Conversation Detail Modal */}
      <ConversationDetailModal
        conversation={selectedConversation}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onTakeover={handleTakeover}
        messages={selectedConversation ? messages[selectedConversation.id] || [] : []}
        isLoading={isLoadingMessages}
      />
    </div>
  );
}
