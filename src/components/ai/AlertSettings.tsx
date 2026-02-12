import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Bell,
  MessageSquare,
  Gift,
  Settings,
  Save,
  Loader2,
  Users,
  ChevronRight,
  Mail,
  Smartphone,
  Play,
  FileText,
  Plus,
  AlertCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { ErrorState } from './ErrorState';
import { EmptyState } from './EmptyState';
import { AI_MESSAGES } from '@/constants/aiMessages';
import { useAIAssistantStore } from '@/store/aiAssistantStore';
import { AlertTemplateEditor } from './AlertTemplateEditor';
import { AlertMetrics } from './AlertMetrics';

interface AlertCategory {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  enabled: boolean;
  templates: string[];
}

interface NotificationChannel {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
}

export function AlertSettings() {
  const {
    alertTemplates,
    fetchAlertTemplates,
    isLoadingAlertTemplates,
  } = useAIAssistantStore();

  const [activeTab, setActiveTab] = useState('general');
  const [isSaving, setIsSaving] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testPhone, setTestPhone] = useState('');
  const [selectedTestTemplate, setSelectedTestTemplate] = useState('');

  // Alert categories state
  const [categories, setCategories] = useState<AlertCategory[]>([
    {
      id: 'transactional',
      name: 'Transacional',
      description: 'Confirmações, lembretes e cancelamentos de agendamentos',
      icon: <MessageSquare className="w-5 h-5" />,
      enabled: true,
      templates: ['appointment_confirmation', 'appointment_reminder_1day', 'appointment_reminder_1hour', 'appointment_cancellation'],
    },
    {
      id: 'loyalty',
      name: 'Fidelidade',
      description: 'Notificações de nível, pontos expirando e resgates',
      icon: <Gift className="w-5 h-5" />,
      enabled: true,
      templates: ['loyalty_levelup', 'loyalty_points_expiring', 'loyalty_redemption'],
    },
    {
      id: 'operational',
      name: 'Operacional',
      description: 'Lista de espera, alterações e promoções',
      icon: <Settings className="w-5 h-5" />,
      enabled: false,
      templates: ['waitlist_notification', 'appointment_changed', 'special_promotion'],
    },
  ]);

  // Notification channels state
  const [channels, setChannels] = useState<NotificationChannel[]>([
    { id: 'whatsapp', name: 'WhatsApp', description: 'Enviar alertas via mensagem no WhatsApp', enabled: true },
    { id: 'email', name: 'E-mail', description: 'Enviar alertas por e-mail', enabled: false },
    { id: 'push', name: 'Push Notification', description: 'Notificações push no navegador', enabled: true },
    { id: 'dashboard', name: 'Dashboard', description: 'Exibir no painel administrativo', enabled: true },
  ]);

  // Schedule configuration
  const [schedules, setSchedules] = useState({
    appointmentReminder1Day: { enabled: true, time: '20:00' },
    appointmentReminder1Hour: { enabled: true },
    pointsExpiring: { enabled: true, time: '10:00', daysBefore: 30 },
  });

  // Opt-out stats
  const [optOutStats, setOptOutStats] = useState({
    totalOptedOut: 0,
    currentlyPaused: 0,
    totalOptOutActions: 0,
  });

  useEffect(() => {
    const loadTemplates = async () => {
      try {
        setHasError(false);
        await fetchAlertTemplates();
      } catch (error) {
        setHasError(true);
        toast.error(AI_MESSAGES.error.templates);
      }
    };
    loadTemplates();
    fetchOptOutStats();
  }, [fetchAlertTemplates]);

  const fetchOptOutStats = async () => {
    try {
      const response = await fetch('/api/v1/alerts/opt-out-stats');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setOptOutStats(data.data);
        }
      }
    } catch (error) {
      console.error('Error fetching opt-out stats:', error);
    }
  };

  const handleToggleCategory = (categoryId: string, enabled: boolean) => {
    setCategories((prev) =>
      prev.map((cat) => (cat.id === categoryId ? { ...cat, enabled } : cat))
    );
  };

  const handleToggleChannel = (channelId: string, enabled: boolean) => {
    setChannels((prev) =>
      prev.map((ch) => (ch.id === channelId ? { ...ch, enabled } : ch))
    );
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      
      const config = {
        categories: categories.reduce((acc, cat) => ({ ...acc, [cat.id]: { enabled: cat.enabled } }), {}),
        channels: channels.reduce((acc, ch) => ({ ...acc, [ch.id]: ch.enabled }), {}),
        schedules,
      };

      const response = await fetch('/api/v1/alerts/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });

      if (response.ok) {
        toast.success('Configurações salvas com sucesso!');
      } else {
        toast.error('Erro ao salvar configurações');
      }
    } catch (error) {
      toast.error('Erro ao salvar configurações');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestAlert = async () => {
    if (!selectedTestTemplate || !testPhone) {
      toast.error('Selecione um template e informe o telefone');
      return;
    }

    try {
      setIsTesting(true);
      
      const response = await fetch('/api/v1/alerts/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: selectedTestTemplate,
          recipientPhone: testPhone,
          variables: {
            nome: 'Teste',
            data: new Date().toLocaleDateString('pt-BR'),
            hora: '14:30',
            barbeiro: 'Carlos',
            servico: 'Corte',
            codigo_confirmacao: 'TEST123',
          },
        }),
      });

      if (response.ok) {
        toast.success('Alerta de teste enviado!');
      } else {
        toast.error('Erro ao enviar alerta de teste');
      }
    } catch (error) {
      toast.error('Erro ao enviar alerta de teste');
    } finally {
      setIsTesting(false);
    }
  };

  const getTemplatesByCategory = (categoryTemplates: string[]) => {
    return alertTemplates.filter((t) => categoryTemplates.includes(t.alertType));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold text-white">Configurações de Alerta</h3>
          <p className="text-white/60 text-sm">
            Configure notificações automatizadas para clientes
          </p>
        </div>
        <Button
          onClick={handleSave}
          disabled={isSaving}
          className="bg-gold hover:bg-gold/90 text-black"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          Salvar Configurações
        </Button>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-dark-card border-dark-border">
          <TabsTrigger value="general" className="data-[state=active]:bg-gold data-[state=active]:text-black">
            Geral
          </TabsTrigger>
          <TabsTrigger value="templates" className="data-[state=active]:bg-gold data-[state=active]:text-black">
            Templates
          </TabsTrigger>
          <TabsTrigger value="metrics" className="data-[state=active]:bg-gold data-[state=active]:text-black">
            Métricas
          </TabsTrigger>
          <TabsTrigger value="optout" className="data-[state=active]:bg-gold data-[state=active]:text-black">
            Opt-Out
          </TabsTrigger>
        </TabsList>

        {/* General Settings Tab */}
        <TabsContent value="general" className="space-y-6">
          {/* Alert Categories */}
          <Card className="bg-dark-card border-dark-border">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Bell className="w-5 h-5 text-gold" />
                Categorias de Alerta
              </CardTitle>
              <CardDescription className="text-white/60">
                Ative ou desative categorias de alertas automatizados
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {categories.map((category, index) => (
                <motion.div
                  key={category.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-start justify-between p-4 rounded-lg bg-dark/50 border border-dark-border"
                >
                  <div className="flex gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      category.enabled ? 'bg-gold/10 text-gold' : 'bg-white/5 text-white/40'
                    }`}>
                      {category.icon}
                    </div>
                    <div>
                      <h4 className="text-white font-medium">{category.name}</h4>
                      <p className="text-sm text-white/60">{category.description}</p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {getTemplatesByCategory(category.templates).map((template) => (
                          <Badge
                            key={template.id}
                            variant="outline"
                            className="text-xs border-white/20 text-white/50"
                          >
                            {template.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                  <Switch
                    checked={category.enabled}
                    onCheckedChange={(checked) => handleToggleCategory(category.id, checked)}
                  />
                </motion.div>
              ))}
            </CardContent>
          </Card>

          {/* Schedule Configuration */}
          <Card className="bg-dark-card border-dark-border">
            <CardHeader>
              <CardTitle className="text-white">Agendamento</CardTitle>
              <CardDescription className="text-white/60">
                Configure quando os alertas agendados serão enviados
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 1 Day Reminder */}
              <div className="flex items-center justify-between p-4 rounded-lg bg-dark/50 border border-dark-border">
                <div>
                  <h4 className="text-white font-medium">Lembrete 1 dia antes</h4>
                  <p className="text-sm text-white/60">
                    Enviado às {schedules.appointmentReminder1Day.time}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <Input
                    type="time"
                    value={schedules.appointmentReminder1Day.time}
                    onChange={(e) =>
                      setSchedules((prev) => ({
                        ...prev,
                        appointmentReminder1Day: { ...prev.appointmentReminder1Day, time: e.target.value },
                      }))
                    }
                    className="w-32 bg-dark border-dark-border text-white"
                  />
                  <Switch
                    checked={schedules.appointmentReminder1Day.enabled}
                    onCheckedChange={(checked) =>
                      setSchedules((prev) => ({
                        ...prev,
                        appointmentReminder1Day: { ...prev.appointmentReminder1Day, enabled: checked },
                      }))
                    }
                  />
                </div>
              </div>

              {/* 1 Hour Reminder */}
              <div className="flex items-center justify-between p-4 rounded-lg bg-dark/50 border border-dark-border">
                <div>
                  <h4 className="text-white font-medium">Lembrete 1 hora antes</h4>
                  <p className="text-sm text-white/60">
                    Enviado automaticamente 1 hora antes do agendamento
                  </p>
                </div>
                <Switch
                  checked={schedules.appointmentReminder1Hour.enabled}
                  onCheckedChange={(checked) =>
                    setSchedules((prev) => ({
                      ...prev,
                      appointmentReminder1Hour: { ...prev.appointmentReminder1Hour, enabled: checked },
                    }))
                  }
                />
              </div>

              {/* Points Expiring */}
              <div className="flex items-center justify-between p-4 rounded-lg bg-dark/50 border border-dark-border">
                <div>
                  <h4 className="text-white font-medium">Pontos expirando</h4>
                  <p className="text-sm text-white/60">
                    Alerta enviado {schedules.pointsExpiring.daysBefore} dias antes da expiração
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <Input
                    type="time"
                    value={schedules.pointsExpiring.time}
                    onChange={(e) =>
                      setSchedules((prev) => ({
                        ...prev,
                        pointsExpiring: { ...prev.pointsExpiring, time: e.target.value },
                      }))
                    }
                    className="w-32 bg-dark border-dark-border text-white"
                  />
                  <Switch
                    checked={schedules.pointsExpiring.enabled}
                    onCheckedChange={(checked) =>
                      setSchedules((prev) => ({
                        ...prev,
                        pointsExpiring: { ...prev.pointsExpiring, enabled: checked },
                      }))
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Notification Channels */}
          <Card className="bg-dark-card border-dark-border">
            <CardHeader>
              <CardTitle className="text-white">Canais de Notificação</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {channels.map((channel) => (
                <div
                  key={channel.id}
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-white/5"
                >
                  <div className="flex items-center gap-3">
                    {channel.id === 'whatsapp' && <Smartphone className="w-5 h-5 text-green-400" />}
                    {channel.id === 'email' && <Mail className="w-5 h-5 text-blue-400" />}
                    {channel.id === 'push' && <Bell className="w-5 h-5 text-purple-400" />}
                    {channel.id === 'dashboard' && <Settings className="w-5 h-5 text-white/60" />}
                    <div>
                      <h4 className="text-white font-medium">{channel.name}</h4>
                      <p className="text-sm text-white/60">{channel.description}</p>
                    </div>
                  </div>
                  <Switch
                    checked={channel.enabled}
                    onCheckedChange={(checked) => handleToggleChannel(channel.id, checked)}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Test Alert */}
          <Card className="bg-dark-card border-dark-border">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Play className="w-5 h-5 text-gold" />
                Testar Alerta
              </CardTitle>
              <CardDescription className="text-white/60">
                Envie um alerta de teste para verificar a configuração
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Template</Label>
                  <Select value={selectedTestTemplate} onValueChange={setSelectedTestTemplate}>
                    <SelectTrigger className="bg-dark border-dark-border text-white">
                      <SelectValue placeholder="Selecione um template" />
                    </SelectTrigger>
                    <SelectContent className="bg-dark-card border-dark-border">
                      {alertTemplates.map((template) => (
                        <SelectItem key={template.id} value={template.id}>
                          {template.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Telefone de Teste</Label>
                  <Input
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    placeholder="+5511999999999"
                    className="bg-dark border-dark-border text-white"
                  />
                </div>
              </div>
              <Button
                onClick={handleTestAlert}
                disabled={isTesting || !selectedTestTemplate || !testPhone}
                className="bg-gold hover:bg-gold/90 text-black"
              >
                {isTesting ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Play className="w-4 h-4 mr-2" />
                )}
                Enviar Teste
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Templates Tab */}
        <TabsContent value="templates">
          {isLoadingAlertTemplates ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-32 bg-dark-card border border-dark-border rounded-lg animate-pulse"
                />
              ))}
            </div>
          ) : hasError ? (
            <ErrorState
              message={AI_MESSAGES.error.templates}
              onRetry={async () => {
                setIsRetrying(true);
                try {
                  setHasError(false);
                  await fetchAlertTemplates();
                } catch (error) {
                  setHasError(true);
                  toast.error(AI_MESSAGES.error.templates);
                } finally {
                  setIsRetrying(false);
                }
              }}
              isRetrying={isRetrying}
            />
          ) : alertTemplates.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-8 h-8" />}
              title={AI_MESSAGES.empty.templates}
              description="Crie templates para automatizar alertas"
              actionLabel="Criar Template"
              onAction={() => {/* TODO: Open template creation dialog */}}
            />
          ) : (
            <AlertTemplateEditor />
          )}
        </TabsContent>

        {/* Metrics Tab */}
        <TabsContent value="metrics">
          <AlertMetrics />
        </TabsContent>

        {/* Opt-Out Tab */}
        <TabsContent value="optout" className="space-y-6">
          <Card className="bg-dark-card border-dark-border">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-gold" />
                Estatísticas de Opt-Out
              </CardTitle>
              <CardDescription className="text-white/60">
                Clientes que optaram por não receber alertas
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-dark/50 border border-dark-border text-center">
                  <p className="text-3xl font-bold text-white">
                    {optOutStats.totalOptedOut}
                  </p>
                  <p className="text-white/60 text-sm">Total de Opt-Outs</p>
                </div>
                <div className="p-4 rounded-lg bg-dark/50 border border-dark-border text-center">
                  <p className="text-3xl font-bold text-red-400">
                    {optOutStats.currentlyPaused}
                  </p>
                  <p className="text-white/60 text-sm">Pausados Atualmente</p>
                </div>
                <div className="p-4 rounded-lg bg-dark/50 border border-dark-border text-center">
                  <p className="text-3xl font-bold text-gold">
                    {optOutStats.totalOptOutActions}
                  </p>
                  <p className="text-white/60 text-sm">Ações de Opt-Out</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-dark-card border-dark-border">
            <CardHeader>
              <CardTitle className="text-white">Gerenciar Opt-Out</CardTitle>
              <CardDescription className="text-white/60">
                Clientes podem optar por não receber alertas enviando "PARAR"
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-lg bg-gold/10 border border-gold/20">
                <h4 className="text-gold font-medium mb-2">Como funciona</h4>
                <ul className="text-white/70 text-sm space-y-2">
                  <li className="flex items-center gap-2">
                    <ChevronRight className="w-4 h-4 text-gold" />
                    Cliente envia "PARAR" para pausar alertas
                  </li>
                  <li className="flex items-center gap-2">
                    <ChevronRight className="w-4 h-4 text-gold" />
                    Opções: 1 semana, 1 mês, 3 meses ou para sempre
                  </li>
                  <li className="flex items-center gap-2">
                    <ChevronRight className="w-4 h-4 text-gold" />
                    Cliente envia "ATIVAR" para reativar alertas
                  </li>
                </ul>
              </div>

              <div className="flex items-center justify-between p-4 rounded-lg bg-dark/50 border border-dark-border">
                <div>
                  <h4 className="text-white font-medium">Permitir Opt-Out</h4>
                  <p className="text-sm text-white/60">
                    Clientes podem optar por não receber alertas
                  </p>
                </div>
                <Switch defaultChecked />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
