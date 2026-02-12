import { useState, useEffect } from 'react';
import {
  Plus,
  GripVertical,
  Trash2,
  Edit3,
  Save,
  X,
  AlertTriangle,
  MessageSquare,
  RefreshCw,
  CheckCircle,
  Loader2,
  Clock,
  Calendar,
  PhoneOff,
  Inbox,
  AlertCircle,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { ErrorState } from './ErrorState';
import { EmptyState } from './EmptyState';
import { AI_MESSAGES } from '@/constants/aiMessages';
import { useAIAssistantStore } from '@/store/aiAssistantStore';
import type { TransferRule, TransferRuleTriggerType, TransferRuleAction } from '@/types';

// Extended trigger types with business hours and time-based options
const triggerTypes: { value: TransferRuleTriggerType; label: string; icon: React.ReactNode }[] = [
  { value: 'keyword', label: 'Palavra-chave', icon: <MessageSquare className="w-4 h-4" /> },
  { value: 'no_resolution', label: 'Tentativas excedidas', icon: <RefreshCw className="w-4 h-4" /> },
  { value: 'sentiment', label: 'Análise de sentimento', icon: <AlertTriangle className="w-4 h-4" /> },
  { value: 'explicit_request', label: 'Solicitação explícita', icon: <CheckCircle className="w-4 h-4" /> },
  { value: 'business_hours', label: 'Fora do horário comercial', icon: <Clock className="w-4 h-4" /> },
  { value: 'queue_full', label: 'Fila cheia', icon: <PhoneOff className="w-4 h-4" /> },
];

// Extended actions with schedule callback option
const actions: { value: TransferRuleAction; label: string }[] = [
  { value: 'transfer', label: 'Transferir para atendente' },
  { value: 'notify', label: 'Notificar admin (bot continua)' },
  { value: 'tag', label: 'Apenas marcar conversa' },
  { value: 'close', label: 'Encerrar conversa' },
];

interface RuleFormData {
  name: string;
  description?: string;
  triggerType: TransferRuleTriggerType;
  keywords: string;
  noResolutionCount: string;
  sentimentThreshold: 'negative' | 'very_negative' | 'any';
  businessHoursAction: 'transfer' | 'schedule_callback' | 'leave_message';
  callbackTimeOptions: string;
  action: TransferRuleAction;
  messageTemplate: string;
  scheduleTime?: string;
  isActive: boolean;
}

const emptyFormData: RuleFormData = {
  name: '',
  description: '',
  triggerType: 'keyword',
  keywords: '',
  noResolutionCount: '3',
  sentimentThreshold: 'negative',
  businessHoursAction: 'schedule_callback',
  callbackTimeOptions: '09:00,14:00,17:00',
  action: 'transfer',
  messageTemplate: '',
  scheduleTime: '',
  isActive: true,
};

export function TransferRulesConfig() {
  const {
    transferRules,
    isLoadingTransferRules,
    fetchTransferRules,
    addTransferRule,
    updateTransferRule,
    removeTransferRule,
    reorderTransferRules,
  } = useAIAssistantStore();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<TransferRule | null>(null);
  const [formData, setFormData] = useState<RuleFormData>(emptyFormData);
  const [isSaving, setIsSaving] = useState(false);
  const [draggedItem, setDraggedItem] = useState<string | null>(null);

  const [hasError, setHasError] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    const loadRules = async () => {
      try {
        setHasError(false);
        await fetchTransferRules();
      } catch (error) {
        setHasError(true);
        toast.error(AI_MESSAGES.error.rules);
      }
    };
    loadRules();
  }, [fetchTransferRules]);

  const handleOpenDialog = (rule?: TransferRule) => {
    if (rule) {
      setEditingRule(rule);
      setFormData({
        name: rule.name,
        description: rule.description || '',
        triggerType: rule.triggerType,
        keywords: rule.keywords?.join(', ') || '',
        noResolutionCount: rule.noResolutionCount?.toString() || '3',
        sentimentThreshold: rule.sentimentThreshold || 'negative',
        businessHoursAction: (rule.triggerConditions?.action as 'transfer' | 'schedule_callback' | 'leave_message') || 'schedule_callback',
        callbackTimeOptions: (rule.triggerConditions && Array.isArray((rule.triggerConditions as Record<string, unknown>).callbackOptions)) 
          ? ((rule.triggerConditions as Record<string, unknown>).callbackOptions as string[]).join(', ')
          : '09:00,14:00,17:00',
        action: rule.action,
        messageTemplate: rule.messageTemplate || '',
        scheduleTime: (rule.triggerConditions && (rule.triggerConditions as Record<string, unknown>).scheduleTime) 
          ? String((rule.triggerConditions as Record<string, unknown>).scheduleTime)
          : '',
        isActive: rule.isActive,
      });
    } else {
      setEditingRule(null);
      setFormData(emptyFormData);
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingRule(null);
    setFormData(emptyFormData);
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);

      // Build trigger conditions based on trigger type
      const triggerConditions: Record<string, unknown> = {};
      
      if (formData.triggerType === 'keyword') {
        triggerConditions.keywords = formData.keywords.split(',').map(k => k.trim()).filter(Boolean);
      } else if (formData.triggerType === 'no_resolution') {
        triggerConditions.maxAttempts = parseInt(formData.noResolutionCount, 10);
      } else if (formData.triggerType === 'sentiment') {
        triggerConditions.threshold = formData.sentimentThreshold;
      } else if (formData.triggerType === 'business_hours') {
        triggerConditions.action = formData.businessHoursAction;
        triggerConditions.callbackOptions = formData.callbackTimeOptions.split(',').map(t => t.trim()).filter(Boolean);
        if (formData.scheduleTime) {
          triggerConditions.scheduleTime = formData.scheduleTime;
        }
      }

      const ruleData: Partial<TransferRule> = {
        name: formData.name,
        description: formData.description,
        triggerType: formData.triggerType,
        triggerConditions,
        keywords: formData.triggerType === 'keyword' 
          ? formData.keywords.split(',').map(k => k.trim()).filter(Boolean)
          : undefined,
        noResolutionCount: formData.triggerType === 'no_resolution'
          ? parseInt(formData.noResolutionCount, 10)
          : undefined,
        sentimentThreshold: formData.triggerType === 'sentiment'
          ? formData.sentimentThreshold
          : undefined,
        action: formData.action,
        messageTemplate: formData.messageTemplate || undefined,
        isActive: formData.isActive,
      };

      if (editingRule) {
        await updateTransferRule(editingRule.id, ruleData);
        toast.success('Regra atualizada com sucesso!');
      } else {
        await addTransferRule(ruleData as Omit<TransferRule, 'id' | 'createdAt' | 'updatedAt'>);
        toast.success('Regra criada com sucesso!');
      }

      handleCloseDialog();
    } catch (error) {
      toast.error('Erro ao salvar regra');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (ruleId: string) => {
    if (!confirm('Tem certeza que deseja excluir esta regra?')) return;
    
    try {
      await removeTransferRule(ruleId);
      toast.success('Regra excluída com sucesso!');
    } catch (error) {
      toast.error('Erro ao excluir regra');
    }
  };

  const handleToggleActive = async (rule: TransferRule) => {
    try {
      await updateTransferRule(rule.id, { isActive: !rule.isActive });
      toast.success(`Regra ${rule.isActive ? 'desativada' : 'ativada'}!`);
    } catch (error) {
      toast.error('Erro ao alterar status');
    }
  };

  const handleDragStart = (ruleId: string) => {
    setDraggedItem(ruleId);
  };

  const handleDragOver = (e: React.DragEvent, targetRuleId: string) => {
    e.preventDefault();
    if (!draggedItem || draggedItem === targetRuleId) return;
  };

  const handleDrop = async (e: React.DragEvent, targetRuleId: string) => {
    e.preventDefault();
    if (!draggedItem || draggedItem === targetRuleId) {
      setDraggedItem(null);
      return;
    }
    
    // Build new rule order: move dragged item to position of target
    const sortedRules = [...transferRules].sort((a, b) => a.orderIndex - b.orderIndex);
    const draggedIndex = sortedRules.findIndex(r => r.id === draggedItem);
    const targetIndex = sortedRules.findIndex(r => r.id === targetRuleId);
    
    if (draggedIndex === -1 || targetIndex === -1) {
      setDraggedItem(null);
      return;
    }
    
    // Reorder the array
    const [removed] = sortedRules.splice(draggedIndex, 1);
    sortedRules.splice(targetIndex, 0, removed);
    
    // Build the new rule IDs array in order
    const newRuleIds = sortedRules.map(r => r.id);
    
    // Call reorder API
    try {
      await reorderTransferRules(newRuleIds);
      toast.success('Ordem das regras atualizada');
    } catch (error) {
      toast.error('Erro ao reordenar regras');
    }
    
    setDraggedItem(null);
  };

  const getTriggerLabel = (triggerType: TransferRuleTriggerType) => {
    return triggerTypes.find(t => t.value === triggerType)?.label || triggerType;
  };

  const getActionLabel = (action: TransferRuleAction) => {
    return actions.find(a => a.value === action)?.label || action;
  };

  return (
    <div className="space-y-6">
      {/* Header with Add Button */}
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold text-white">Regras de Transferência</h3>
          <p className="text-white/60 text-sm">
            Configure quando o bot deve transferir conversas para atendentes humanos
          </p>
        </div>
        <Button
          onClick={() => handleOpenDialog()}
          className="bg-gold hover:bg-gold/90 text-black"
        >
          <Plus className="w-4 h-4 mr-2" />
          Nova Regra
        </Button>
      </div>

      {/* Rules Table */}
      <Card className="bg-dark-card border-dark-border">
        <CardContent className="p-0">
          {isLoadingTransferRules ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-gold animate-spin mb-4" />
              <p className="text-white/60">{AI_MESSAGES.loading.rules}</p>
            </div>
          ) : hasError ? (
            <ErrorState
              message={AI_MESSAGES.error.rules}
              onRetry={async () => {
                setIsRetrying(true);
                try {
                  setHasError(false);
                  await fetchTransferRules();
                } catch (error) {
                  setHasError(true);
                  toast.error(AI_MESSAGES.error.rules);
                } finally {
                  setIsRetrying(false);
                }
              }}
              isRetrying={isRetrying}
            />
          ) : transferRules.length === 0 ? (
            <EmptyState
              icon={<Inbox className="w-8 h-8" />}
              title={AI_MESSAGES.empty.rules}
              description="Crie sua primeira regra para automatizar transferências"
              actionLabel="Criar Regra"
              onAction={() => handleOpenDialog()}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-dark-border hover:bg-transparent">
                    <TableHead className="text-white/60 w-10"></TableHead>
                    <TableHead className="text-white/60">Nome</TableHead>
                    <TableHead className="text-white/60">Gatilho</TableHead>
                    <TableHead className="text-white/60">Ação</TableHead>
                    <TableHead className="text-white/60">Status</TableHead>
                    <TableHead className="text-white/60 text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transferRules
                    .sort((a, b) => a.orderIndex - b.orderIndex)
                    .map((rule) => (
                    <TableRow
                      key={rule.id}
                      className="border-dark-border"
                      draggable
                      onDragStart={() => handleDragStart(rule.id)}
                      onDragOver={(e) => handleDragOver(e, rule.id)}
                      onDrop={(e) => handleDrop(e, rule.id)}
                    >
                      <TableCell>
                        <GripVertical className="w-4 h-4 text-white/30 cursor-grab" />
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-white">{rule.name}</div>
                        {rule.description && (
                          <div className="text-sm text-white/50">{rule.description}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border-white/20 text-white/70">
                          {getTriggerLabel(rule.triggerType)}
                        </Badge>
                        {rule.keywords && rule.keywords.length > 0 && (
                          <div className="text-xs text-white/50 mt-1">
                            {rule.keywords.slice(0, 3).join(', ')}
                            {rule.keywords.length > 3 && '...'}
                          </div>
                        )}
                        {rule.triggerType === 'business_hours' && rule.triggerConditions && !!(rule.triggerConditions as Record<string, unknown>).action && (
                          <div className="text-xs text-white/50 mt-1">
                            Ação: {String((rule.triggerConditions as Record<string, unknown>).action) === 'schedule_callback' ? 'Agendar retorno' : 
                                   String((rule.triggerConditions as Record<string, unknown>).action) === 'leave_message' ? 'Deixar recado' : 'Transferir'}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border-gold/30 text-gold">
                          {getActionLabel(rule.action)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={rule.isActive}
                          onCheckedChange={() => handleToggleActive(rule)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenDialog(rule)}
                            className="text-white/60 hover:text-white"
                          >
                            <Edit3 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(rule.id)}
                            className="text-red-400 hover:text-red-300"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="bg-dark-card border-dark-border text-white max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white">
              {editingRule ? 'Editar Regra' : 'Nova Regra de Transferência'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Rule Name */}
            <div className="space-y-2">
              <Label htmlFor="rule-name">Nome da Regra</Label>
              <Input
                id="rule-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Ex: Transferir quando cliente menciona cancelar"
                className="bg-dark border-dark-border text-white"
              />
            </div>

            {/* Rule Description */}
            <div className="space-y-2">
              <Label htmlFor="rule-description">Descrição (opcional)</Label>
              <Textarea
                id="rule-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Descreva o objetivo desta regra..."
                className="bg-dark border-dark-border text-white min-h-[60px]"
              />
            </div>

            {/* Trigger Type */}
            <div className="space-y-2">
              <Label>Tipo de Gatilho</Label>
              <Select
                value={formData.triggerType}
                onValueChange={(value: TransferRuleTriggerType) =>
                  setFormData({ ...formData, triggerType: value })
                }
              >
                <SelectTrigger className="bg-dark border-dark-border text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-dark-card border-dark-border">
                  {triggerTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      <div className="flex items-center gap-2">
                        {type.icon}
                        {type.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Dynamic Fields based on Trigger Type */}
            {formData.triggerType === 'keyword' && (
              <div className="space-y-2">
                <Label htmlFor="keywords">Palavras-chave</Label>
                <Textarea
                  id="keywords"
                  value={formData.keywords}
                  onChange={(e) => setFormData({ ...formData, keywords: e.target.value })}
                  placeholder="cancelar, desistir, não quero mais (separadas por vírgula)"
                  className="bg-dark border-dark-border text-white min-h-[80px]"
                />
                <p className="text-xs text-white/50">
                  Separe as palavras-chave por vírgula
                </p>
              </div>
            )}

            {formData.triggerType === 'no_resolution' && (
              <div className="space-y-2">
                <Label htmlFor="retry-count">Número de Tentativas</Label>
                <Input
                  id="retry-count"
                  type="number"
                  min={1}
                  max={10}
                  value={formData.noResolutionCount}
                  onChange={(e) => setFormData({ ...formData, noResolutionCount: e.target.value })}
                  className="bg-dark border-dark-border text-white"
                />
                <p className="text-xs text-white/50">
                  Transferir após o bot não conseguir resolver em X tentativas
                </p>
              </div>
            )}

            {formData.triggerType === 'sentiment' && (
              <div className="space-y-2">
                <Label>Limiar de Sentimento</Label>
                <Select
                  value={formData.sentimentThreshold}
                  onValueChange={(value) =>
                    setFormData({ ...formData, sentimentThreshold: value as 'negative' | 'very_negative' | 'any' })
                  }
                >
                  <SelectTrigger className="bg-dark border-dark-border text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-dark-card border-dark-border">
                    <SelectItem value="negative">Negativo</SelectItem>
                    <SelectItem value="very_negative">Muito Negativo</SelectItem>
                    <SelectItem value="any">Qualquer sentimento negativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {formData.triggerType === 'business_hours' && (
              <>
                <div className="space-y-2">
                  <Label>Ação fora do horário comercial</Label>
                  <Select
                    value={formData.businessHoursAction}
                    onValueChange={(value: 'transfer' | 'schedule_callback' | 'leave_message') =>
                      setFormData({ ...formData, businessHoursAction: value })
                    }
                  >
                    <SelectTrigger className="bg-dark border-dark-border text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-dark-card border-dark-border">
                      <SelectItem value="schedule_callback">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4" />
                          Agendar retorno
                        </div>
                      </SelectItem>
                      <SelectItem value="leave_message">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="w-4 h-4" />
                          Deixar recado
                        </div>
                      </SelectItem>
                      <SelectItem value="transfer">
                        <div className="flex items-center gap-2">
                          <CheckCircle className="w-4 h-4" />
                          Transferir mesmo assim
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {formData.businessHoursAction === 'schedule_callback' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="callback-options">Opções de horário para retorno</Label>
                      <Input
                        id="callback-options"
                        value={formData.callbackTimeOptions}
                        onChange={(e) => setFormData({ ...formData, callbackTimeOptions: e.target.value })}
                        placeholder="09:00,14:00,17:00 (separados por vírgula)"
                        className="bg-dark border-dark-border text-white"
                      />
                      <p className="text-xs text-white/50">
                        Horários disponíveis para o cliente escolher (formato 24h)
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="schedule-time">Horário específico (opcional)</Label>
                      <Input
                        id="schedule-time"
                        type="time"
                        value={formData.scheduleTime || ''}
                        onChange={(e) => setFormData({ ...formData, scheduleTime: e.target.value })}
                        className="bg-dark border-dark-border text-white"
                      />
                      <p className="text-xs text-white/50">
                        Se preenchido, agenda automaticamente para este horário
                      </p>
                    </div>
                  </>
                )}
              </>
            )}

            {formData.triggerType === 'queue_full' && (
              <div className="space-y-2">
                <Label htmlFor="queue-message">Mensagem quando fila estiver cheia</Label>
                <Textarea
                  id="queue-message"
                  value={formData.messageTemplate}
                  onChange={(e) => setFormData({ ...formData, messageTemplate: e.target.value })}
                  placeholder="Nossos atendentes estão ocupados no momento. Por favor, aguarde..."
                  className="bg-dark border-dark-border text-white min-h-[80px]"
                />
              </div>
            )}

            {/* Action */}
            <div className="space-y-2">
              <Label>Ação</Label>
              <Select
                value={formData.action}
                onValueChange={(value: TransferRuleAction) =>
                  setFormData({ ...formData, action: value })
                }
              >
                <SelectTrigger className="bg-dark border-dark-border text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-dark-card border-dark-border">
                  {actions.map((action) => (
                    <SelectItem key={action.value} value={action.value}>
                      {action.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Message Template */}
            {(formData.action === 'transfer' || formData.action === 'notify') && (
              <div className="space-y-2">
                <Label htmlFor="message-template">
                  {formData.action === 'transfer' 
                    ? 'Mensagem de Transferência (opcional)' 
                    : 'Mensagem de Notificação (opcional)'}
                </Label>
                <Textarea
                  id="message-template"
                  value={formData.messageTemplate}
                  onChange={(e) => setFormData({ ...formData, messageTemplate: e.target.value })}
                  placeholder={formData.action === 'transfer' 
                    ? "Estou transferindo você para um atendente..."
                    : "Um atendente foi notificado e entrará em contato..."}
                  className="bg-dark border-dark-border text-white min-h-[80px]"
                />
              </div>
            )}

            {/* Active Toggle */}
            <div className="flex items-center justify-between rounded-lg border border-dark-border p-4 bg-dark/50">
              <div className="space-y-0.5">
                <Label className="text-base">Regra Ativa</Label>
                <p className="text-sm text-white/60">
                  Ative para usar esta regra imediatamente
                </p>
              </div>
              <Switch
                checked={formData.isActive}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, isActive: checked })
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={handleCloseDialog}
              className="border-white/20 text-white hover:bg-white/10"
            >
              <X className="w-4 h-4 mr-2" />
              Cancelar
            </Button>
            <Button
              onClick={handleSave}
              disabled={isSaving || !formData.name}
              className="bg-gold hover:bg-gold/90 text-black"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Salvar Regra
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
