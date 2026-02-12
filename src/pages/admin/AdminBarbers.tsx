import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  Search,
  Plus,
  Star,
  MoreHorizontal,
  Edit,
  Power,
  Trash2,
  Scissors,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sidebar } from '@/components/layout/Sidebar';
import { useDataStore } from '@/store/dataStore';
import { toast } from 'sonner';
import type { Barber } from '@/types';

export function AdminBarbers() {
  const { barbers } = useDataStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const filteredBarbers = barbers.filter(barber =>
    barber.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    barber.specialties.some(s => s.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleToggleStatus = (barber: Barber) => {
    toast.success(`Barbeiro ${barber.isActive ? 'desativado' : 'ativado'} com sucesso`);
  };

  const handleDelete = (barber: Barber) => {
    if (confirm(`Tem certeza que deseja remover ${barber.name}?`)) {
      toast.success('Barbeiro removido com sucesso');
    }
  };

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
              <span className="text-gold">Barbeiros</span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h1 className="text-3xl font-bold text-white">Gerenciar Barbeiros</h1>
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-gold text-dark hover:bg-gold-light">
                    <Plus className="w-4 h-4 mr-2" />
                    Adicionar Barbeiro
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-dark-card border-dark-border text-white">
                  <DialogHeader>
                    <DialogTitle>Adicionar Novo Barbeiro</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <p className="text-white/60 text-sm">
                      Funcionalidade em desenvolvimento. Em breve você poderá adicionar novos barbeiros.
                    </p>
                    <Button 
                      onClick={() => setIsAddDialogOpen(false)}
                      className="w-full bg-gold text-dark hover:bg-gold-light"
                    >
                      Entendi
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </motion.div>

          {/* Filters */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-6"
          >
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
              <Input
                type="text"
                placeholder="Buscar por nome ou especialidade..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-dark-card border-dark-border text-white"
              />
            </div>
          </motion.div>

          {/* Barbers Grid */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {filteredBarbers.map((barber) => (
              <Card 
                key={barber.id} 
                className={`bg-dark-card border-dark-border overflow-hidden ${
                  !barber.isActive ? 'opacity-60' : ''
                }`}
              >
                <CardContent className="p-0">
                  {/* Header with Image */}
                  <div className="relative h-48">
                    <img
                      src={barber.avatar}
                      alt={barber.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-dark-card to-transparent" />
                    
                    {/* Status Badge */}
                    <div className="absolute top-4 left-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                        barber.isActive 
                          ? 'bg-green-500/10 text-green-400' 
                          : 'bg-red-500/10 text-red-400'
                      }`}>
                        {barber.isActive ? 'Ativo' : 'Inativo'}
                      </span>
                    </div>

                    {/* Actions */}
                    <div className="absolute top-4 right-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="bg-dark/80 text-white hover:bg-dark"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="bg-dark-card border-dark-border">
                          <DropdownMenuItem 
                            onClick={() => toast.info('Edição em desenvolvimento')}
                            className="text-white focus:text-white focus:bg-dark"
                          >
                            <Edit className="w-4 h-4 mr-2" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => handleToggleStatus(barber)}
                            className="text-white focus:text-white focus:bg-dark"
                          >
                            <Power className="w-4 h-4 mr-2" />
                            {barber.isActive ? 'Desativar' : 'Ativar'}
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => handleDelete(barber)}
                            className="text-red-400 focus:text-red-400 focus:bg-red-500/10"
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Remover
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-5">
                    <h3 className="text-xl font-semibold text-white mb-1">
                      {barber.name}
                    </h3>
                    <p className="text-white/60 text-sm mb-3">
                      {barber.experienceYears} anos de experiência
                    </p>

                    {/* Specialties */}
                    <div className="flex flex-wrap gap-1 mb-4">
                      {barber.specialties.map((specialty) => (
                        <span
                          key={specialty}
                          className="px-2 py-1 rounded-full bg-gold/10 text-gold text-xs"
                        >
                          {specialty}
                        </span>
                      ))}
                    </div>

                    {/* Stats */}
                    <div className="flex items-center justify-between pt-4 border-t border-dark-border">
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4 text-gold fill-gold" />
                        <span className="text-white font-medium">{barber.rating}</span>
                        <span className="text-white/40 text-sm">
                          ({barber.totalReviews})
                        </span>
                      </div>
                      <div className="text-white/40 text-sm">
                        <Scissors className="w-4 h-4 inline mr-1" />
                        {barber.totalReviews} cortes
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </motion.div>

          {filteredBarbers.length === 0 && (
            <div className="text-center py-12">
              <Scissors className="w-16 h-16 text-white/20 mx-auto mb-4" />
              <h3 className="text-white text-lg font-medium mb-2">
                Nenhum barbeiro encontrado
              </h3>
              <p className="text-white/60">
                Tente ajustar os filtros de busca
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
