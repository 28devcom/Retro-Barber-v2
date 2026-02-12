import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  Search,
  User,
  Mail,
  Phone,
  Calendar,
  Star,
  MoreHorizontal,
  Send,
  RefreshCw,
  CheckCircle,
  Clock,
  XCircle,
  TrendingUp,
  Link2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Sidebar } from '@/components/layout/Sidebar';
import { toast } from 'sonner';

// Mock clients data
const mockClients = [
  {
    id: '1',
    name: 'João Silva',
    email: 'joao@email.com',
    phone: '(11) 98888-8888',
    totalVisits: 24,
    loyaltyPoints: 850,
    loyaltyLevel: 'gold',
    lastVisit: '2025-01-20',
    createdAt: '2023-03-15',
  },
  {
    id: '2',
    name: 'Pedro Almeida',
    email: 'pedro@email.com',
    phone: '(11) 97777-7777',
    totalVisits: 15,
    loyaltyPoints: 420,
    loyaltyLevel: 'silver',
    lastVisit: '2025-01-18',
    createdAt: '2023-06-20',
  },
  {
    id: '3',
    name: 'Marcos Lima',
    email: 'marcos@email.com',
    phone: '(11) 96666-6666',
    totalVisits: 8,
    loyaltyPoints: 180,
    loyaltyLevel: 'bronze',
    lastVisit: '2025-01-15',
    createdAt: '2024-01-10',
  },
  {
    id: '4',
    name: 'Rafael Santos',
    email: 'rafael@email.com',
    phone: '(11) 95555-5555',
    totalVisits: 32,
    loyaltyPoints: 1200,
    loyaltyLevel: 'gold',
    lastVisit: '2025-01-25',
    createdAt: '2022-11-05',
  },
  {
    id: '5',
    name: 'Lucas Oliveira',
    email: 'lucas@email.com',
    phone: '(11) 94444-4444',
    totalVisits: 5,
    loyaltyPoints: 80,
    loyaltyLevel: 'bronze',
    lastVisit: '2025-01-10',
    createdAt: '2024-08-15',
  },
];

interface ActivationMetrics {
  total: number;
  sent: number;
  activated: number;
  expired: number;
  pending: number;
  activationRate: number;
  avgTimeToActivate: number;
}

interface ClientActivation {
  id: string;
  clientPhone: string;
  clientName?: string;
  status: 'pending' | 'sent' | 'responded' | 'activated' | 'expired' | 'failed';
  invitationSentAt?: string;
  activatedAt?: string;
  expiresAt?: string;
}

export function AdminClients() {
  const [searchTerm, setSearchTerm] = useState('');
  const [activations, setActivations] = useState<Record<string, ClientActivation>>({});
  const [metrics, setMetrics] = useState<ActivationMetrics>({
    total: 0,
    sent: 0,
    activated: 0,
    expired: 0,
    pending: 0,
    activationRate: 0,
    avgTimeToActivate: 0,
  });
  const [sendingActivation, setSendingActivation] = useState<string | null>(null);

  // Load activations on mount
  useEffect(() => {
    loadActivations();
  }, []);

  const loadActivations = async () => {
    try {
      // Fetch activations from API
      const response = await fetch('/api/v1/activations?limit=1000');
      const data = await response.json();
      
      if (data.success) {
        const activationMap: Record<string, ClientActivation> = {};
        data.data.forEach((activation: ClientActivation) => {
          activationMap[activation.clientPhone] = activation;
        });
        setActivations(activationMap);
      }

      // Fetch metrics
      const metricsResponse = await fetch('/api/v1/activations/metrics');
      const metricsData = await metricsResponse.json();
      
      if (metricsData.success) {
        setMetrics(metricsData.data);
      }
    } catch (error) {
      console.error('Error loading activations:', error);
      toast.error('Erro ao carregar ativações');
    } finally {
      // Loading complete
    }
  };

  const handleSendActivation = async (client: typeof mockClients[0]) => {
    try {
      setSendingActivation(client.id);
      
      // Create activation via API
      const response = await fetch(`/api/v1/clients/${client.id}/activate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phone: client.phone,
          name: client.name,
        }),
      });

      const data = await response.json();

      if (data.success) {
        toast.success(`Convite de ativação enviado para ${client.name}`);
        // Reload activations
        loadActivations();
      } else {
        toast.error(data.message || 'Erro ao enviar ativação');
      }
    } catch (error) {
      console.error('Error sending activation:', error);
      toast.error('Erro ao enviar convite de ativação');
    } finally {
      setSendingActivation(null);
    }
  };

  const handleResendActivation = async (client: typeof mockClients[0]) => {
    const activation = activations[client.phone];
    if (!activation) return;

    try {
      setSendingActivation(client.id);
      
      // Resend via API
      const response = await fetch(`/api/v1/activations/${activation.id}/resend`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (data.success) {
        toast.success(`Convite reenviado para ${client.name}`);
        loadActivations();
      } else {
        toast.error(data.message || 'Erro ao reenviar');
      }
    } catch (error) {
      console.error('Error resending activation:', error);
      toast.error('Erro ao reenviar convite');
    } finally {
      setSendingActivation(null);
    }
  };

  const getActivationStatusBadge = (status?: string) => {
    switch (status) {
      case 'activated':
        return <Badge className="bg-green-500/20 text-green-400 border-green-500/30"><CheckCircle className="w-3 h-3 mr-1" /> Ativado</Badge>;
      case 'sent':
        return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30"><Send className="w-3 h-3 mr-1" /> Enviado</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30"><Clock className="w-3 h-3 mr-1" /> Pendente</Badge>;
      case 'expired':
        return <Badge className="bg-red-500/20 text-red-400 border-red-500/30"><XCircle className="w-3 h-3 mr-1" /> Expirado</Badge>;
      default:
        return <Badge variant="outline" className="text-white/40">Não enviado</Badge>;
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'bronze': return 'text-amber-600';
      case 'silver': return 'text-gray-400';
      case 'gold': return 'text-gold';
      case 'diamond': return 'text-blue-400';
      default: return 'text-white';
    }
  };

  const filteredClients = mockClients.filter(client =>
    client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.phone.includes(searchTerm)
  );

  return (
    <div className="min-h-screen bg-dark flex">
      <Sidebar type="admin" />
      
      <main className="flex-1 lg:ml-64">
        <div className="p-6 lg:p-8">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="flex items-center gap-2 text-white/60 mb-2">
              <Link to="/admin/dashboard" className="hover:text-gold transition-colors">
                Dashboard
              </Link>
              <ChevronLeft className="w-4 h-4 rotate-180" />
              <span className="text-gold">Clientes</span>
            </div>
            <h1 className="text-3xl font-bold text-white">Gerenciar Clientes</h1>
          </motion.div>

          {/* Activation Metrics */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6"
          >
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white/60 text-sm">Links Enviados</p>
                    <p className="text-2xl font-bold text-white">{metrics.sent}</p>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                    <Link2 className="w-5 h-5 text-blue-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white/60 text-sm">Taxa de Ativação</p>
                    <p className="text-2xl font-bold text-gold">{metrics.activationRate}%</p>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-gold/20 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-gold" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white/60 text-sm">Ativados</p>
                    <p className="text-2xl font-bold text-green-400">{metrics.activated}</p>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white/60 text-sm">Tempo Médio</p>
                    <p className="text-2xl font-bold text-white">{metrics.avgTimeToActivate}h</p>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-purple-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Filters */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-6"
          >
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
              <Input
                type="text"
                placeholder="Buscar por nome, email ou telefone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-dark-card border-dark-border text-white"
              />
            </div>
          </motion.div>

          {/* Clients Table */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-dark-border hover:bg-transparent">
                        <TableHead className="text-white/60">Cliente</TableHead>
                        <TableHead className="text-white/60">Contato</TableHead>
                        <TableHead className="text-white/60">Status Ativação</TableHead>
                        <TableHead className="text-white/60">Visitas</TableHead>
                        <TableHead className="text-white/60">Pontos</TableHead>
                        <TableHead className="text-white/60">Nível</TableHead>
                        <TableHead className="text-white/60 text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredClients.map((client) => {
                        const activation = activations[client.phone];
                        return (
                          <TableRow key={client.id} className="border-dark-border">
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-gold/10 flex items-center justify-center">
                                  <User className="w-5 h-5 text-gold" />
                                </div>
                                <div>
                                  <p className="text-white font-medium">{client.name}</p>
                                  <p className="text-white/60 text-sm">
                                    Desde {new Date(client.createdAt).toLocaleDateString('pt-BR')}
                                  </p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="text-white text-sm">
                                <div className="flex items-center gap-1">
                                  <Mail className="w-3 h-3 text-white/40" />
                                  {client.email}
                                </div>
                                <div className="flex items-center gap-1 text-white/60">
                                  <Phone className="w-3 h-3" />
                                  {client.phone}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              {getActivationStatusBadge(activation?.status)}
                              {activation?.invitationSentAt && (
                                <p className="text-xs text-white/40 mt-1">
                                  Enviado em {new Date(activation.invitationSentAt).toLocaleDateString('pt-BR')}
                                </p>
                              )}
                            </TableCell>
                            <TableCell className="text-white">
                              {client.totalVisits}
                            </TableCell>
                            <TableCell className="text-gold font-medium">
                              {client.loyaltyPoints}
                            </TableCell>
                            <TableCell>
                              <span className={`capitalize font-medium ${getLevelColor(client.loyaltyLevel)}`}>
                                {client.loyaltyLevel}
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm" className="text-white/60 hover:text-white">
                                    <MoreHorizontal className="w-4 h-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent className="bg-dark-card border-dark-border">
                                  {activation?.status === 'activated' ? (
                                    <DropdownMenuItem 
                                      onClick={() => toast.info('Cliente já ativado')}
                                      className="text-green-400 focus:text-green-400 focus:bg-dark"
                                      disabled
                                    >
                                      <CheckCircle className="w-4 h-4 mr-2" />
                                      Já Ativado
                                    </DropdownMenuItem>
                                  ) : activation?.status === 'sent' || activation?.status === 'pending' ? (
                                    <DropdownMenuItem 
                                      onClick={() => handleResendActivation(client)}
                                      disabled={sendingActivation === client.id}
                                      className="text-white focus:text-white focus:bg-dark"
                                    >
                                      <RefreshCw className={`w-4 h-4 mr-2 ${sendingActivation === client.id ? 'animate-spin' : ''}`} />
                                      {sendingActivation === client.id ? 'Reenviando...' : 'Reenviar Convite'}
                                    </DropdownMenuItem>
                                  ) : (
                                    <DropdownMenuItem 
                                      onClick={() => handleSendActivation(client)}
                                      disabled={sendingActivation === client.id}
                                      className="text-white focus:text-white focus:bg-dark"
                                    >
                                      <Send className={`w-4 h-4 mr-2 ${sendingActivation === client.id ? 'animate-spin' : ''}`} />
                                      {sendingActivation === client.id ? 'Enviando...' : 'Enviar Convite'}
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuItem 
                                    onClick={() => toast.info('Ver histórico em desenvolvimento')}
                                    className="text-white focus:text-white focus:bg-dark"
                                  >
                                    <Calendar className="w-4 h-4 mr-2" />
                                    Ver Histórico
                                  </DropdownMenuItem>
                                  <DropdownMenuItem 
                                    onClick={() => toast.info('Ver avaliações em desenvolvimento')}
                                    className="text-white focus:text-white focus:bg-dark"
                                  >
                                    <Star className="w-4 h-4 mr-2" />
                                    Ver Avaliações
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {filteredClients.length === 0 && (
                  <div className="text-center py-12">
                    <User className="w-16 h-16 text-white/20 mx-auto mb-4" />
                    <h3 className="text-white text-lg font-medium mb-2">
                      Nenhum cliente encontrado
                    </h3>
                    <p className="text-white/60">
                      Tente ajustar os filtros de busca
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>
    </div>
  );
}
