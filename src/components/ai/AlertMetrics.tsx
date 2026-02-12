import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  TrendingUp,
  Send,
  CheckCircle,
  XCircle,
  Eye,
  Users,
  Download,
  Loader2,
  MessageSquare,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { useAIAssistantStore } from '@/store/aiAssistantStore';

interface MetricsData {
  totalAlerts: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  pendingCount: number;
  deliveryRate: string;
  readRate: string;
  failureRate: string;
  avgDeliveryTimeSeconds: string | null;
  uniqueRecipients: number;
}

interface TrendData {
  date: string;
  total: number;
  sent: number;
  delivered: number;
  failed: number;
}

interface TypeBreakdown {
  alertType: string;
  count: number;
  delivered: number;
}

const formatNumber = (num: number): string => {
  return new Intl.NumberFormat('pt-BR').format(num);
};

const formatDate = (dateStr: string): string => {
  return new Date(dateStr).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short'
  });
};

export function AlertMetrics() {
  const {
    alertLogs,
    isLoadingAlertLogs,
  } = useAIAssistantStore();

  const [metrics, setMetrics] = useState<MetricsData>({
    totalAlerts: 0,
    sentCount: 0,
    deliveredCount: 0,
    readCount: 0,
    failedCount: 0,
    pendingCount: 0,
    deliveryRate: '0.00',
    readRate: '0.00',
    failureRate: '0.00',
    avgDeliveryTimeSeconds: null,
    uniqueRecipients: 0,
  });

  const [trends, setTrends] = useState<TrendData[]>([]);
  const [typeBreakdown, setTypeBreakdown] = useState<TypeBreakdown[]>([]);
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d'>('7d');
  const [isExporting, setIsExporting] = useState(false);

  // Calculate metrics from logs
  useEffect(() => {
    if (!alertLogs.length) return;

    const now = new Date();
    const daysBack = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : 90;
    const cutoffDate = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);

    const filteredLogs = alertLogs.filter(
      (log) => new Date(log.createdAt) >= cutoffDate
    );

    const total = filteredLogs.length;
    const sent = filteredLogs.filter((l) => l.status === 'sent').length;
    const delivered = filteredLogs.filter((l) => l.status === 'delivered').length;
    const read = filteredLogs.filter((l) => l.status === 'read').length;
    const failed = filteredLogs.filter((l) => l.status === 'failed').length;
    const pending = filteredLogs.filter((l) => l.status === 'pending').length;

    const uniqueRecipients = new Set(filteredLogs.map((l) => l.recipient)).size;

    setMetrics({
      totalAlerts: total,
      sentCount: sent,
      deliveredCount: delivered,
      readCount: read,
      failedCount: failed,
      pendingCount: pending,
      deliveryRate: total > 0 ? (((delivered + read) / total) * 100).toFixed(2) : '0.00',
      readRate: total > 0 ? ((read / total) * 100).toFixed(2) : '0.00',
      failureRate: total > 0 ? ((failed / total) * 100).toFixed(2) : '0.00',
      avgDeliveryTimeSeconds: null,
      uniqueRecipients,
    });

    // Calculate trends (group by day)
    const trendsMap = new Map<string, { total: number; sent: number; delivered: number; failed: number }>();
    
    for (let i = 0; i < daysBack; i++) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateKey = date.toISOString().split('T')[0];
      trendsMap.set(dateKey, { total: 0, sent: 0, delivered: 0, failed: 0 });
    }

    filteredLogs.forEach((log) => {
      const dateKey = new Date(log.createdAt).toISOString().split('T')[0];
      const current = trendsMap.get(dateKey) || { total: 0, sent: 0, delivered: 0, failed: 0 };
      current.total++;
      if (log.status === 'sent') current.sent++;
      if (log.status === 'delivered' || log.status === 'read') current.delivered++;
      if (log.status === 'failed') current.failed++;
      trendsMap.set(dateKey, current);
    });

    const trendsArray = Array.from(trendsMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    
    setTrends(trendsArray);

    // Calculate type breakdown
    const typeMap = new Map<string, { count: number; delivered: number }>();
    filteredLogs.forEach((log) => {
      const current = typeMap.get(log.alertType) || { count: 0, delivered: 0 };
      current.count++;
      if (log.status === 'delivered' || log.status === 'read') current.delivered++;
      typeMap.set(log.alertType, current);
    });

    setTypeBreakdown(
      Array.from(typeMap.entries()).map(([alertType, data]) => ({
        alertType,
        ...data,
      }))
    );
  }, [alertLogs, dateRange]);

  const handleExport = async () => {
    try {
      setIsExporting(true);
      
      // Create CSV content
      const headers = ['Data', 'Tipo', 'Canal', 'Destinatário', 'Status', 'Conteúdo'];
      const rows = alertLogs.map((log) => [
        new Date(log.createdAt).toLocaleString('pt-BR'),
        log.alertType,
        log.channel,
        log.recipient,
        log.status,
        `"${(log.content || '').replace(/"/g, '""')}"`,
      ]);

      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      
      // Download
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `alert-logs-${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
      
      toast.success('Exportação concluída!');
    } catch (error) {
      toast.error('Erro ao exportar');
    } finally {
      setIsExporting(false);
    }
  };

  const getAlertTypeLabel = (type: string): string => {
    const labels: Record<string, string> = {
      appointment_confirmation: 'Confirmação',
      appointment_reminder_1day: 'Lembrete 1 dia',
      appointment_reminder_1hour: 'Lembrete 1 hora',
      appointment_cancellation: 'Cancelamento',
      loyalty_levelup: 'Level Up',
      loyalty_points_expiring: 'Pontos Expirando',
      opt_out: 'Opt-Out',
      opt_in: 'Opt-In',
    };
    return labels[type] || type;
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'sent':
        return 'text-blue-400';
      case 'delivered':
        return 'text-green-400';
      case 'read':
        return 'text-purple-400';
      case 'failed':
        return 'text-red-400';
      default:
        return 'text-white/60';
    }
  };

  if (isLoadingAlertLogs) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 text-gold animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-lg font-semibold text-white">Métricas de Alertas</h3>
          <p className="text-white/60 text-sm">
            Acompanhe o desempenho dos alertas automatizados
          </p>
        </div>
        <div className="flex gap-2">
          <div className="flex bg-dark-card rounded-lg border border-dark-border p-1">
            {(['7d', '30d', '90d'] as const).map((range) => (
              <button
                key={range}
                onClick={() => setDateRange(range)}
                className={`px-3 py-1 text-sm rounded-md transition-colors ${
                  dateRange === range
                    ? 'bg-gold text-black'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                {range === '7d' ? '7 dias' : range === '30d' ? '30 dias' : '90 dias'}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            onClick={handleExport}
            disabled={isExporting}
            className="border-white/20 text-white"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            Exportar
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card className="bg-dark-card border-dark-border">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-white/60 text-sm">Total Enviados</p>
                  <p className="text-2xl font-bold text-white">
                    {formatNumber(metrics.totalAlerts)}
                  </p>
                </div>
                <Send className="w-8 h-8 text-blue-400" />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="bg-dark-card border-dark-border">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-white/60 text-sm">Taxa de Entrega</p>
                  <p className="text-2xl font-bold text-green-400">
                    {metrics.deliveryRate}%
                  </p>
                </div>
                <CheckCircle className="w-8 h-8 text-green-400" />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card className="bg-dark-card border-dark-border">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-white/60 text-sm">Taxa de Falha</p>
                  <p className="text-2xl font-bold text-red-400">
                    {metrics.failureRate}%
                  </p>
                </div>
                <XCircle className="w-8 h-8 text-red-400" />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card className="bg-dark-card border-dark-border">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-white/60 text-sm">Destinatários Únicos</p>
                  <p className="text-2xl font-bold text-purple-400">
                    {formatNumber(metrics.uniqueRecipients)}
                  </p>
                </div>
                <Users className="w-8 h-8 text-purple-400" />
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Trend Chart */}
        <Card className="bg-dark-card border-dark-border">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-gold" />
              Tendência de Envios
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {trends.length > 0 ? (
                <div className="flex items-end justify-between h-full gap-2">
                  {trends.map((day) => {
                    const maxTotal = Math.max(...trends.map((t) => t.total), 1);
                    
                    return (
                      <div
                        key={day.date}
                        className="flex-1 flex flex-col items-center gap-1"
                      >
                        <div className="relative w-full flex items-end justify-center">
                          {/* Stacked bars */}
                          <div
                            className="w-full bg-green-500/80 rounded-t"
                            style={{
                              height: `${(day.delivered / maxTotal) * 100}%`,
                              minHeight: day.delivered > 0 ? 4 : 0,
                            }}
                          />
                          <div
                            className="absolute bottom-0 w-full bg-blue-500/60 rounded-t"
                            style={{
                              height: `${(day.sent / maxTotal) * 100}%`,
                              minHeight: day.sent > 0 ? 4 : 0,
                            }}
                          />
                        </div>
                        <span className="text-xs text-white/40 rotate-45 origin-left translate-y-2">
                          {formatDate(day.date)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center justify-center h-full text-white/40">
                  Sem dados para o período selecionado
                </div>
              )}
            </div>
            <div className="flex gap-4 mt-8 justify-center">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500/80 rounded" />
                <span className="text-sm text-white/60">Entregue</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-500/60 rounded" />
                <span className="text-sm text-white/60">Enviado</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Type Breakdown */}
        <Card className="bg-dark-card border-dark-border">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-gold" />
              Distribuição por Tipo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {typeBreakdown.length > 0 ? (
                typeBreakdown
                  .sort((a, b) => b.count - a.count)
                  .map((type) => {
                    const percentage =
                      metrics.totalAlerts > 0
                        ? ((type.count / metrics.totalAlerts) * 100).toFixed(1)
                        : '0.0';
                    return (
                      <div key={type.alertType} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="text-white">
                            {getAlertTypeLabel(type.alertType)}
                          </span>
                          <span className="text-white/60">
                            {formatNumber(type.count)} ({percentage}%)
                          </span>
                        </div>
                        <div className="h-2 bg-dark rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gold rounded-full transition-all"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
              ) : (
                <div className="text-center py-8 text-white/40">
                  Sem dados para o período selecionado
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Status Breakdown */}
      <Card className="bg-dark-card border-dark-border">
        <CardHeader>
          <CardTitle className="text-white">Status dos Alertas</CardTitle>
          <CardDescription className="text-white/60">
            Detalhamento por status de entrega
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {[
              { label: 'Total', value: metrics.totalAlerts, color: 'text-white', icon: Send },
              { label: 'Enviados', value: metrics.sentCount, color: 'text-blue-400', icon: Send },
              { label: 'Entregues', value: metrics.deliveredCount, color: 'text-green-400', icon: CheckCircle },
              { label: 'Lidos', value: metrics.readCount, color: 'text-purple-400', icon: Eye },
              { label: 'Falhas', value: metrics.failedCount, color: 'text-red-400', icon: XCircle },
            ].map((item) => (
              <div
                key={item.label}
                className="text-center p-4 rounded-lg bg-dark border border-dark-border"
              >
                <item.icon className={`w-6 h-6 mx-auto mb-2 ${item.color}`} />
                <p className="text-2xl font-bold text-white">
                  {formatNumber(item.value)}
                </p>
                <p className={`text-sm ${item.color}`}>{item.label}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Logs */}
      <Card className="bg-dark-card border-dark-border">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-gold" />
            Alertas Recentes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {alertLogs.slice(0, 10).map((log) => (
              <div
                key={log.id}
                className="flex items-center gap-4 p-3 rounded-lg bg-dark/50 border border-dark-border hover:border-white/10 transition-colors"
              >
                <Badge
                  variant="outline"
                  className={`${getStatusColor(log.status)} border-current`}
                >
                  {log.status}
                </Badge>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm truncate">
                    {getAlertTypeLabel(log.alertType)}
                  </p>
                  <p className="text-white/40 text-xs">{log.recipient}</p>
                </div>
                <span className="text-white/40 text-xs">
                  {new Date(log.createdAt).toLocaleString('pt-BR')}
                </span>
              </div>
            ))}
            {alertLogs.length === 0 && (
              <div className="text-center py-8 text-white/40">
                Nenhum alerta enviado ainda
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
