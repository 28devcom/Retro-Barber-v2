import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  DollarSign,
  TrendingUp,
  Percent,
  Download,
  Check,
  AlertCircle,
  Scissors,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Sidebar } from '@/components/layout/Sidebar';
import { useDataStore } from '@/store/dataStore';
import { toast } from 'sonner';
import { format, parseISO, startOfMonth, endOfMonth } from 'date-fns';

// Commission rates by service category
const COMMISSION_RATES: Record<string, number> = {
  corte: 0.40,      // 40% para cortes
  barba: 0.40,      // 40% para barba
  combo: 0.35,      // 35% para combos
  tratamento: 0.30, // 30% para tratamentos
  default: 0.35,    // 35% padrão
};

interface BarberCommission {
  barberId: string;
  barberName: string;
  barberAvatar: string;
  totalServices: number;
  totalRevenue: number;
  totalCommission: number;
  servicesByCategory: Record<string, { count: number; revenue: number; commission: number }>;
  paidAmount: number;
  pendingAmount: number;
}

export function AdminCommissions() {
  const { barbers, appointments, services } = useDataStore();
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [selectedBarber, setSelectedBarber] = useState<string | null>(null);
  
  // Calculate commissions
  const commissions = useMemo(() => {
    const monthStart = startOfMonth(parseISO(`${selectedMonth}-01`));
    const monthEnd = endOfMonth(monthStart);
    
    const monthAppointments = appointments.filter(apt => {
      const aptDate = parseISO(apt.date);
      return aptDate >= monthStart && aptDate <= monthEnd && apt.status === 'completed';
    });
    
    const barberCommissions: Record<string, BarberCommission> = {};
    
    // Initialize all barbers
    barbers.forEach(barber => {
      barberCommissions[barber.id] = {
        barberId: barber.id,
        barberName: barber.name,
        barberAvatar: barber.avatar,
        totalServices: 0,
        totalRevenue: 0,
        totalCommission: 0,
        servicesByCategory: {},
        paidAmount: 0,
        pendingAmount: 0,
      };
    });
    
    // Calculate commissions for each appointment
    monthAppointments.forEach(apt => {
      const service = services.find(s => s.id === apt.serviceId);
      if (!service) return;
      
      const commissionRate = COMMISSION_RATES[service.category] || COMMISSION_RATES.default;
      const commissionAmount = apt.servicePrice * commissionRate;
      
      const barber = barberCommissions[apt.barberId];
      if (barber) {
        barber.totalServices++;
        barber.totalRevenue += apt.servicePrice;
        barber.totalCommission += commissionAmount;
        barber.pendingAmount += commissionAmount;
        
        if (!barber.servicesByCategory[service.category]) {
          barber.servicesByCategory[service.category] = { count: 0, revenue: 0, commission: 0 };
        }
        barber.servicesByCategory[service.category].count++;
        barber.servicesByCategory[service.category].revenue += apt.servicePrice;
        barber.servicesByCategory[service.category].commission += commissionAmount;
      }
    });
    
    return Object.values(barberCommissions).filter(b => b.totalServices > 0);
  }, [appointments, barbers, services, selectedMonth]);
  
  const totalCommissions = commissions.reduce((acc, c) => acc + c.totalCommission, 0);
  const totalRevenue = commissions.reduce((acc, c) => acc + c.totalRevenue, 0);
  const totalPending = commissions.reduce((acc, c) => acc + c.pendingAmount, 0);
  
  const handlePayCommission = (_barberId: string) => {
    toast.success('Comissão marcada como paga!');
  };
  
  const handleExport = () => {
    toast.info('Exportação de relatório em desenvolvimento');
  };
  
  const selectedBarberData = selectedBarber 
    ? commissions.find(c => c.barberId === selectedBarber)
    : null;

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
              <span className="text-gold">Comissões</span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h1 className="text-3xl font-bold text-white">Comissões dos Barbeiros</h1>
              <div className="flex gap-2">
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="bg-dark-card border border-dark-border rounded-lg px-4 py-2 text-white"
                />
                <Button
                  variant="outline"
                  onClick={handleExport}
                  className="border-gold text-gold hover:bg-gold hover:text-dark"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Exportar
                </Button>
              </div>
            </div>
          </motion.div>

          {/* Summary Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8"
          >
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white/60 text-sm">Total em Comissões</p>
                    <p className="text-2xl font-bold text-gold">
                      R$ {totalCommissions.toFixed(2)}
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-lg bg-gold/10 flex items-center justify-center">
                    <DollarSign className="w-6 h-6 text-gold" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white/60 text-sm">Faturamento Total</p>
                    <p className="text-2xl font-bold text-green-400">
                      R$ {totalRevenue.toFixed(2)}
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-lg bg-green-500/10 flex items-center justify-center">
                    <TrendingUp className="w-6 h-6 text-green-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white/60 text-sm">Pendentes de Pagamento</p>
                    <p className="text-2xl font-bold text-orange-400">
                      R$ {totalPending.toFixed(2)}
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-lg bg-orange-500/10 flex items-center justify-center">
                    <AlertCircle className="w-6 h-6 text-orange-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Commission Rates Info */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mb-6"
          >
            <Card className="bg-dark-card border-dark-border">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Percent className="w-5 h-5 text-gold" />
                  Taxas de Comissão
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  <div className="px-4 py-2 rounded-lg bg-dark">
                    <span className="text-white/60 text-sm">Corte:</span>
                    <span className="text-gold font-bold ml-2">40%</span>
                  </div>
                  <div className="px-4 py-2 rounded-lg bg-dark">
                    <span className="text-white/60 text-sm">Barba:</span>
                    <span className="text-gold font-bold ml-2">40%</span>
                  </div>
                  <div className="px-4 py-2 rounded-lg bg-dark">
                    <span className="text-white/60 text-sm">Combo:</span>
                    <span className="text-gold font-bold ml-2">35%</span>
                  </div>
                  <div className="px-4 py-2 rounded-lg bg-dark">
                    <span className="text-white/60 text-sm">Tratamento:</span>
                    <span className="text-gold font-bold ml-2">30%</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Commissions Table */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="bg-dark-card border-dark-border">
              <CardHeader>
                <CardTitle className="text-white">Resumo por Barbeiro</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-dark-border hover:bg-transparent">
                        <TableHead className="text-white/60">Barbeiro</TableHead>
                        <TableHead className="text-white/60 text-center">Serviços</TableHead>
                        <TableHead className="text-white/60 text-right">Faturamento</TableHead>
                        <TableHead className="text-white/60 text-right">Comissão</TableHead>
                        <TableHead className="text-white/60 text-right">%</TableHead>
                        <TableHead className="text-white/60 text-center">Status</TableHead>
                        <TableHead className="text-white/60 text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {commissions.map((commission) => (
                        <TableRow 
                          key={commission.barberId} 
                          className="border-dark-border cursor-pointer hover:bg-dark/50"
                          onClick={() => setSelectedBarber(commission.barberId)}
                        >
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <img
                                src={commission.barberAvatar}
                                alt={commission.barberName}
                                className="w-10 h-10 rounded-full object-cover"
                              />
                              <span className="text-white font-medium">{commission.barberName}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-center text-white">
                            {commission.totalServices}
                          </TableCell>
                          <TableCell className="text-right text-white">
                            R$ {commission.totalRevenue.toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right text-gold font-bold">
                            R$ {commission.totalCommission.toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right text-white/60">
                            {((commission.totalCommission / commission.totalRevenue) * 100).toFixed(0)}%
                          </TableCell>
                          <TableCell className="text-center">
                            {commission.pendingAmount > 0 ? (
                              <span className="px-2 py-1 rounded-full bg-orange-500/10 text-orange-400 text-xs">
                                Pendente
                              </span>
                            ) : (
                              <span className="px-2 py-1 rounded-full bg-green-500/10 text-green-400 text-xs">
                                Pago
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePayCommission(commission.barberId);
                              }}
                              disabled={commission.pendingAmount === 0}
                              className="bg-gold text-dark hover:bg-gold-light disabled:opacity-50"
                            >
                              <Check className="w-4 h-4 mr-1" />
                              Pagar
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {commissions.length === 0 && (
                  <div className="text-center py-12">
                    <Scissors className="w-16 h-16 text-white/20 mx-auto mb-4" />
                    <h3 className="text-white text-lg font-medium mb-2">
                      Nenhuma comissão no período
                    </h3>
                    <p className="text-white/60">
                      Não há serviços concluídos neste mês
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Selected Barber Details */}
          {selectedBarberData && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-6"
            >
              <Card className="bg-dark-card border-dark-border">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-white flex items-center gap-3">
                    <img
                      src={selectedBarberData.barberAvatar}
                      alt={selectedBarberData.barberName}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    Detalhes: {selectedBarberData.barberName}
                  </CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedBarber(null)}
                    className="text-white/60"
                  >
                    Fechar
                  </Button>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {Object.entries(selectedBarberData.servicesByCategory).map(([category, data]) => (
                      <div key={category} className="p-4 bg-dark rounded-lg">
                        <p className="text-white/60 text-sm capitalize mb-1">{category}</p>
                        <p className="text-white font-bold">{data.count} serviços</p>
                        <p className="text-gold text-sm">R$ {data.commission.toFixed(2)}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}
