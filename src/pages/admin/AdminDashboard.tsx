import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  DollarSign,
  Calendar,
  Users,
  Scissors,
  BarChart3,
  ArrowUpRight,
  ArrowDownRight,
  Zap,
  Clock,
  ListTodo,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Sidebar } from '@/components/layout/Sidebar';
import { useDataStore } from '@/store/dataStore';
import { useAIAssistantStore } from '@/store/aiAssistantStore';
import { useEffect, useState } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

// Mock data for charts
const revenueData = [
  { name: 'Seg', value: 450 },
  { name: 'Ter', value: 680 },
  { name: 'Qua', value: 520 },
  { name: 'Qui', value: 890 },
  { name: 'Sex', value: 1200 },
  { name: 'Sáb', value: 1500 },
  { name: 'Dom', value: 0 },
];

const appointmentsData = [
  { name: 'Seg', value: 8 },
  { name: 'Ter', value: 12 },
  { name: 'Qua', value: 10 },
  { name: 'Qui', value: 15 },
  { name: 'Sex', value: 20 },
  { name: 'Sáb', value: 25 },
  { name: 'Dom', value: 0 },
];

const servicesData = [
  { name: 'Corte Clássico', value: 45 },
  { name: 'Barba', value: 25 },
  { name: 'Combo', value: 20 },
  { name: 'Tratamentos', value: 10 },
];

const COLORS = ['#C9A962', '#3B82F6', '#10B981', '#8B5CF6'];

export function AdminDashboard() {
  const { dashboardStats, appointments } = useDataStore();
  const { waitlistEntries, fetchWaitlistEntries } = useAIAssistantStore();
  const [waitlistCount, setWaitlistCount] = useState(0);
  
  useEffect(() => {
    fetchWaitlistEntries('waiting');
  }, [fetchWaitlistEntries]);
  
  useEffect(() => {
    setWaitlistCount(waitlistEntries.filter(e => e.status === 'waiting').length);
  }, [waitlistEntries]);

  const recentAppointments = appointments
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const StatCard = ({ 
    title, 
    value, 
    change, 
    icon: Icon,
    trend 
  }: { 
    title: string; 
    value: string; 
    change: string; 
    icon: React.ElementType;
    trend: 'up' | 'down';
  }) => (
    <Card className="bg-dark-card border-dark-border">
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-white/60 text-sm">{title}</p>
            <p className="text-2xl font-bold text-white mt-1">{value}</p>
            <div className={`flex items-center gap-1 mt-2 ${
              trend === 'up' ? 'text-green-400' : 'text-red-400'
            }`}>
              {trend === 'up' ? (
                <ArrowUpRight className="w-4 h-4" />
              ) : (
                <ArrowDownRight className="w-4 h-4" />
              )}
              <span className="text-sm">{change}</span>
            </div>
          </div>
          <div className="w-12 h-12 rounded-lg bg-gold/10 flex items-center justify-center">
            <Icon className="w-6 h-6 text-gold" />
          </div>
        </div>
      </CardContent>
    </Card>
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
            <h1 className="text-3xl font-bold text-white">
              Dashboard <span className="text-gold">Administrativo</span>
            </h1>
            <p className="text-white/60 mt-1">
              Visão geral do desempenho da barbearia
            </p>
          </motion.div>

          {/* Quick Actions */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="mb-6"
          >
            <Link to="/admin/counter">
              <Button 
                size="lg" 
                className="w-full sm:w-auto bg-gold text-dark hover:bg-gold-light font-semibold text-lg px-8"
              >
                <Zap className="w-5 h-5 mr-2" />
                Modo Balcão - Novo Agendamento
              </Button>
            </Link>
          </motion.div>

          {/* Stats Grid */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8"
          >
            <StatCard
              title="Receita Mensal"
              value={`R$ ${dashboardStats.totalRevenue.toLocaleString()}`}
              change={`+${dashboardStats.revenueChange}%`}
              icon={DollarSign}
              trend="up"
            />
            <StatCard
              title="Agendamentos"
              value={dashboardStats.totalAppointments.toString()}
              change={`+${dashboardStats.appointmentsChange}%`}
              icon={Calendar}
              trend="up"
            />
            <StatCard
              title="Clientes Novos"
              value={dashboardStats.newClients.toString()}
              change={`+${dashboardStats.clientsChange}%`}
              icon={Users}
              trend="up"
            />
            <StatCard
              title="Ocupação"
              value={`${dashboardStats.occupancyRate}%`}
              change="+5%"
              icon={BarChart3}
              trend="up"
            />
            <Link to="/admin/waitlist">
              <Card className="bg-dark-card border-dark-border hover:border-gold/50 transition-all cursor-pointer h-full">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-white/60 text-sm">Na Lista de Espera</p>
                      <p className="text-2xl font-bold text-white mt-1">{waitlistCount}</p>
                      <div className="flex items-center gap-1 mt-2 text-gold">
                        <ListTodo className="w-4 h-4" />
                        <span className="text-sm">Ver lista</span>
                      </div>
                    </div>
                    <div className="w-12 h-12 rounded-lg bg-gold/10 flex items-center justify-center">
                      <Clock className="w-6 h-6 text-gold" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </motion.div>

          {/* Charts Row 1 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6"
          >
            {/* Revenue Chart */}
            <Card className="bg-dark-card border-dark-border">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-gold" />
                  Receita da Semana
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={revenueData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="name" stroke="#666" />
                    <YAxis stroke="#666" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#1a1a1a', 
                        border: '1px solid #333',
                        borderRadius: '8px'
                      }}
                      formatter={(value: number) => `R$ ${value}`}
                    />
                    <Bar dataKey="value" fill="#C9A962" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Appointments Chart */}
            <Card className="bg-dark-card border-dark-border">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-gold" />
                  Agendamentos por Dia
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={appointmentsData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="name" stroke="#666" />
                    <YAxis stroke="#666" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#1a1a1a', 
                        border: '1px solid #333',
                        borderRadius: '8px'
                      }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="value" 
                      stroke="#C9A962" 
                      strokeWidth={2}
                      dot={{ fill: '#C9A962', strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>

          {/* Charts Row 2 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-6"
          >
            {/* Services Pie Chart */}
            <Card className="bg-dark-card border-dark-border">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Scissors className="w-5 h-5 text-gold" />
                  Serviços Populares
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={servicesData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {servicesData.map((_entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#1a1a1a', 
                        border: '1px solid #333',
                        borderRadius: '8px'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap justify-center gap-3 mt-4">
                  {servicesData.map((entry, index) => (
                    <div key={entry.name} className="flex items-center gap-1">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: COLORS[index] }}
                      />
                      <span className="text-white/60 text-xs">{entry.name}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Recent Appointments */}
            <Card className="bg-dark-card border-dark-border lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-gold" />
                  Agendamentos Recentes
                </CardTitle>
                <Link to="/admin/appointments">
                  <Button variant="ghost" size="sm" className="text-gold hover:text-gold-light">
                    Ver todos
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {recentAppointments.map((appointment) => (
                    <div
                      key={appointment.id}
                      className="flex items-center justify-between p-3 bg-dark rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={appointment.barberAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${appointment.barberName}`}
                          alt={appointment.barberName}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                        <div>
                          <p className="text-white text-sm font-medium">
                            {appointment.clientName}
                          </p>
                          <p className="text-white/60 text-xs">
                            {appointment.serviceName} • {appointment.barberName}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-gold text-sm font-medium">
                          R$ {appointment.servicePrice}
                        </p>
                        <p className="text-white/40 text-xs">
                          {appointment.date} • {appointment.time}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>
    </div>
  );
}
