import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Plus,
  Edit3,
  Trash2,
  Save,
  X,
  MessageSquare,
  Gift,
  Settings,
  Variable,
  Eye,
  CheckCircle,
  Loader2,
  Search,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { useAIAssistantStore } from '@/store/aiAssistantStore';
import type { AlertTemplate, AlertType, AlertChannel } from '@/types';

const ALERT_CATEGORIES = {
  transactional: {
    name: 'Transacional',
    icon: MessageSquare,
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/30',
    types: ['appointment_confirmation', 'appointment_reminder_1day', 'appointment_reminder_1hour', 'appointment_cancellation', 'appointment_changed'],
  },
  loyalty: {
    name: 'Fidelidade',
    icon: Gift,
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/10',
    borderColor: 'border-purple-500/30',
    types: ['loyalty_levelup', 'loyalty_points_expiring', 'loyalty_redemption'],
  },
  operational: {
    name: 'Operacional',
    icon: Settings,
    color: 'text-green-400',
    bgColor: 'bg-green-500/10',
    borderColor: 'border-green-500/30',
    types: ['waitlist_notification', 'special_promotion', 'custom'],
  },
};

const ALERT_TYPE_LABELS: Record<string, string> = {
  appointment_confirmation: 'Confirmação de Agendamento',
  appointment_reminder_1day: 'Lembrete (1 dia)',
  appointment_reminder_1hour: 'Lembrete (1 hora)',
  appointment_cancellation: 'Cancelamento',
  appointment_changed: 'Alteração de Horário',
  loyalty_levelup: 'Level Up',
  loyalty_points_expiring: 'Pontos Expirando',
  loyalty_redemption: 'Resgate de Recompensa',
  waitlist_notification: 'Lista de Espera',
  special_promotion: 'Promoção Especial',
  custom: 'Personalizado',
};

const AVAILABLE_VARIABLES: Record<string, string[]> = {
  appointment_confirmation: ['nome', 'data', 'hora', 'barbeiro', 'servico', 'codigo_confirmacao'],
  appointment_reminder_1day: ['nome', 'data', 'hora', 'barbeiro', 'servico'],
  appointment_reminder_1hour: ['nome', 'hora', 'barbeiro'],
  appointment_cancellation: ['nome', 'data', 'hora'],
  appointment_changed: ['nome', 'data_anterior', 'hora_anterior', 'data_nova', 'hora_nova', 'codigo_confirmacao'],
  loyalty_levelup: ['nome', 'nivel_anterior', 'nivel_novo', 'beneficios'],
  loyalty_points_expiring: ['nome', 'pontos', 'data_expiracao'],
  loyalty_redemption: ['nome', 'recompensa', 'pontos_usados', 'pontos_restantes'],
  waitlist_notification: ['nome', 'data', 'hora', 'barbeiro'],
  special_promotion: ['nome', 'descricao_promocao', 'validade'],
  custom: ['nome', 'data', 'hora'],
};

const SAMPLE_DATA: Record<string, string> = {
  nome: 'João Silva',
  data: '15/02/2026',
  hora: '14:30',
  barbeiro: 'Carlos',
  servico: 'Corte + Barba',
  codigo_confirmacao: 'ABC123',
  data_anterior: '10/02/2026',
  hora_anterior: '10:00',
  data_nova: '12/02/2026',
  hora_nova: '15:00',
  nivel_anterior: 'Bronze',
  nivel_novo: 'Prata',
  beneficios: '10% de desconto, prioridade no agendamento',
  pontos: '150',
  data_expiracao: '15/03/2026',
  recompensa: 'Corte Grátis',
  pontos_usados: '100',
  pontos_restantes: '250',
  descricao_promocao: '20% OFF em todos os serviços',
  validade: '28/02/2026',
};

interface TemplateFormData {
  name: string;
  description: string;
  alertType: AlertType;
  channel: AlertChannel;
  subjectTemplate: string;
  bodyTemplate: string;
  isActive: boolean;
}

const emptyFormData: TemplateFormData = {
  name: '',
  description: '',
  alertType: 'custom',
  channel: 'whatsapp',
  subjectTemplate: '',
  bodyTemplate: '',
  isActive: true,
};

export function AlertTemplateEditor() {
  const {
    alertTemplates,
    isLoadingAlertTemplates,
    fetchAlertTemplates,
    addAlertTemplate,
    updateAlertTemplate,
    removeAlertTemplate,
  } = useAIAssistantStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<AlertTemplate | null>(null);
  const [formData, setFormData] = useState<TemplateFormData>(emptyFormData);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState<string | null>(null);

  useEffect(() => {
    fetchAlertTemplates();
  }, [fetchAlertTemplates]);

  const getCategoryForType = (type: AlertType): string => {
    for (const [category, config] of Object.entries(ALERT_CATEGORIES)) {
      if (config.types.includes(type)) return category;
    }
    return 'operational';
  };

  const filteredTemplates = alertTemplates.filter((template) => {
    const matchesSearch = 
      template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || getCategoryForType(template.alertType) === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const groupedTemplates = filteredTemplates.reduce((acc, template) => {
    const category = getCategoryForType(template.alertType);
    if (!acc[category]) acc[category] = [];
    acc[category].push(template);
    return acc;
  }, {} as Record<string, AlertTemplate[]>);

  const handleOpenDialog = (template?: AlertTemplate) => {
    if (template) {
      setEditingTemplate(template);
      setFormData({
        name: template.name,
        description: template.description || '',
        alertType: template.alertType,
        channel: template.channel,
        subjectTemplate: template.subjectTemplate || '',
        bodyTemplate: template.bodyTemplate,
        isActive: template.isActive,
      });
    } else {
      setEditingTemplate(null);
      setFormData(emptyFormData);
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingTemplate(null);
    setFormData(emptyFormData);
  };

  const substituteVariables = (template: string): string => {
    return template.replace(/\{(\w+)\}/g, (match, key) => {
      return SAMPLE_DATA[key] || match;
    });
  };

  const insertVariable = (variable: string) => {
    setFormData((prev) => ({
      ...prev,
      bodyTemplate: prev.bodyTemplate + `{${variable}}`,
    }));
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);

      const templateData: Omit<import('@/types').AlertTemplate, 'id' | 'createdAt' | 'updatedAt'> = {
        tenantId: 'default',
        name: formData.name,
        description: formData.description,
        alertType: formData.alertType,
        channel: formData.channel,
        subjectTemplate: formData.subjectTemplate || undefined,
        bodyTemplate: formData.bodyTemplate,
        variables: AVAILABLE_VARIABLES[formData.alertType] || [],
        isActive: formData.isActive,
      };

      if (editingTemplate) {
        await updateAlertTemplate(editingTemplate.id, templateData);
        toast.success('Template atualizado com sucesso!');
      } else {
        await addAlertTemplate(templateData);
        toast.success('Template criado com sucesso!');
      }

      handleCloseDialog();
    } catch (error) {
      toast.error('Erro ao salvar template');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!templateToDelete) return;

    try {
      setIsDeleting(true);
      await removeAlertTemplate(templateToDelete);
      toast.success('Template excluído com sucesso!');
      setTemplateToDelete(null);
    } catch (error) {
      toast.error('Erro ao excluir template');
    } finally {
      setIsDeleting(false);
    }
  };

  const availableVars = AVAILABLE_VARIABLES[formData.alertType] || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-lg font-semibold text-white">Templates de Alerta</h3>
          <p className="text-white/60 text-sm">
            Gerencie os modelos de mensagens automatizadas
          </p>
        </div>
        <Button
          onClick={() => handleOpenDialog()}
          className="bg-gold hover:bg-gold/90 text-black"
        >
          <Plus className="w-4 h-4 mr-2" />
          Novo Template
        </Button>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar templates..."
            className="pl-10 bg-dark border-dark-border text-white"
          />
        </div>
        <div className="flex gap-2">
          {Object.entries(ALERT_CATEGORIES).map(([key, config]) => {
            const Icon = config.icon;
            return (
              <button
                key={key}
                onClick={() => setSelectedCategory(selectedCategory === key ? null : key)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                  selectedCategory === key
                    ? `${config.bgColor} ${config.color} border ${config.borderColor}`
                    : 'text-white/60 hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4" />
                {config.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Templates List */}
      {isLoadingAlertTemplates ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-gold animate-spin" />
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedTemplates).map(([category, templates]) => {
            const config = ALERT_CATEGORIES[category as keyof typeof ALERT_CATEGORIES];
            const Icon = config.icon;

            return (
              <Card key={category} className="bg-dark-card border-dark-border">
                <CardHeader className="pb-3">
                  <CardTitle className={`text-white flex items-center gap-2 ${config.color}`}>
                    <Icon className="w-5 h-5" />
                    {config.name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {templates.map((template) => (
                      <motion.div
                        key={template.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`p-4 rounded-lg border ${config.borderColor} ${config.bgColor} hover:border-gold/30 transition-all`}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <h4 className="text-white font-medium">{template.name}</h4>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenDialog(template)}
                              className="h-8 w-8 p-0 text-white/60 hover:text-white"
                            >
                              <Edit3 className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setTemplateToDelete(template.id)}
                              className="h-8 w-8 p-0 text-red-400 hover:text-red-300"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-white/60 text-sm mb-3 line-clamp-2">
                          {template.description}
                        </p>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className={`text-xs ${config.borderColor} ${config.color}`}>
                            {ALERT_TYPE_LABELS[template.alertType] || template.alertType}
                          </Badge>
                          <Badge variant="outline" className="text-xs border-white/20 text-white/60">
                            {template.channel}
                          </Badge>
                          {template.isActive ? (
                            <CheckCircle className="w-4 h-4 text-green-400 ml-auto" />
                          ) : (
                            <X className="w-4 h-4 text-red-400 ml-auto" />
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {Object.keys(groupedTemplates).length === 0 && (
            <div className="text-center py-12">
              <MessageSquare className="w-12 h-12 text-white/20 mx-auto mb-4" />
              <h3 className="text-white text-lg font-medium mb-2">
                Nenhum template encontrado
              </h3>
              <p className="text-white/60 mb-4">
                {searchQuery ? 'Tente ajustar sua busca' : 'Crie seu primeiro template de alerta'}
              </p>
              <Button
                onClick={() => handleOpenDialog()}
                variant="outline"
                className="border-gold/50 text-gold"
              >
                <Plus className="w-4 h-4 mr-2" />
                Criar Template
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="bg-dark-card border-dark-border text-white max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white">
              {editingTemplate ? 'Editar Template' : 'Novo Template de Alerta'}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 py-4">
            {/* Left Column - Form */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="template-name">Nome do Template</Label>
                <Input
                  id="template-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Confirmação de Agendamento"
                  className="bg-dark border-dark-border text-white"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="template-description">Descrição</Label>
                <Input
                  id="template-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Breve descrição do template..."
                  className="bg-dark border-dark-border text-white"
                />
              </div>

              <div className="space-y-2">
                <Label>Tipo de Alerta</Label>
                <Select
                  value={formData.alertType}
                  onValueChange={(value: AlertType) =>
                    setFormData({ ...formData, alertType: value })
                  }
                >
                  <SelectTrigger className="bg-dark border-dark-border text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-dark-card border-dark-border">
                    {Object.entries(ALERT_CATEGORIES).map(([category, config]) => (
                      <div key={category}>
                        <div className="px-2 py-1 text-xs font-semibold text-white/40 uppercase">
                          {config.name}
                        </div>
                        {config.types.map((type) => (
                          <SelectItem key={type} value={type}>
                            {ALERT_TYPE_LABELS[type] || type}
                          </SelectItem>
                        ))}
                      </div>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Canal</Label>
                <Select
                  value={formData.channel}
                  onValueChange={(value: AlertChannel) =>
                    setFormData({ ...formData, channel: value })
                  }
                >
                  <SelectTrigger className="bg-dark border-dark-border text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-dark-card border-dark-border">
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="dashboard">Dashboard</SelectItem>
                    <SelectItem value="push">Push Notification</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {formData.channel === 'email' && (
                <div className="space-y-2">
                  <Label htmlFor="subject-template">Assunto</Label>
                  <Input
                    id="subject-template"
                    value={formData.subjectTemplate}
                    onChange={(e) => setFormData({ ...formData, subjectTemplate: e.target.value })}
                    placeholder="Assunto do email..."
                    className="bg-dark border-dark-border text-white"
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="body-template">Conteúdo da Mensagem</Label>
                <Textarea
                  id="body-template"
                  value={formData.bodyTemplate}
                  onChange={(e) => setFormData({ ...formData, bodyTemplate: e.target.value })}
                  placeholder="Digite o conteúdo do template... Use {variaveis} para personalização"
                  className="bg-dark border-dark-border text-white min-h-[150px]"
                />
              </div>

              {/* Variable Picker */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Variable className="w-4 h-4" />
                  Variáveis Disponíveis
                </Label>
                <div className="flex flex-wrap gap-2">
                  {availableVars.map((variable) => (
                    <button
                      key={variable}
                      onClick={() => insertVariable(variable)}
                      className="px-2 py-1 text-xs rounded bg-gold/10 text-gold hover:bg-gold/20 transition-colors"
                    >
                      {'{'}{variable}{'}'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-dark-border p-4 bg-dark/50">
                <div className="space-y-0.5">
                  <Label className="text-base">Template Ativo</Label>
                  <p className="text-sm text-white/60">
                    Ative para usar este template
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

            {/* Right Column - Preview */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-white/60" />
                <Label>Pré-visualização</Label>
              </div>

              <div className="bg-dark rounded-lg p-4 border border-dark-border min-h-[200px]">
                <div className="text-white/40 text-sm mb-2">Exemplo com dados simulados:</div>
                <div className="text-white whitespace-pre-wrap">
                  {substituteVariables(formData.bodyTemplate) || 'Adicione conteúdo ao template para ver a pré-visualização...'}
                </div>
              </div>

              <div className="rounded-lg border border-dark-border p-4 bg-dark/50">
                <h4 className="text-white font-medium mb-2">Dicas</h4>
                <ul className="text-sm text-white/60 space-y-1">
                  <li>• Use chaves {'{'} {'}'} para variáveis</li>
                  <li>• Clique nas variáveis para inserir</li>
                  <li>• Visualize antes de salvar</li>
                  <li>• Mantenha mensagens curtas no WhatsApp</li>
                </ul>
              </div>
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
              disabled={isSaving || !formData.name || !formData.bodyTemplate}
              className="bg-gold hover:bg-gold/90 text-black"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Salvar Template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!templateToDelete} onOpenChange={() => setTemplateToDelete(null)}>
        <AlertDialogContent className="bg-dark-card border-dark-border text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Template?</AlertDialogTitle>
            <AlertDialogDescription className="text-white/60">
              Esta ação não pode ser desfeita. O template será permanentemente removido.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-white/20 text-white hover:bg-white/10">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-red-500 hover:bg-red-600 text-white"
            >
              {isDeleting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-2" />
              )}
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
