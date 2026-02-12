import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  Search,
  Plus,
  Edit,
  Trash2,
  MoreHorizontal,
  Clock,
  Power,
  Scissors,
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
import type { Service } from '@/types';

export function AdminServices() {
  const { services } = useDataStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const filteredServices = services.filter(service =>
    service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    service.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleToggleStatus = (service: Service) => {
    toast.success(`Serviço ${service.isActive ? 'desativado' : 'ativado'} com sucesso`);
  };

  const handleDelete = (service: Service) => {
    if (confirm(`Tem certeza que deseja remover ${service.name}?`)) {
      toast.success('Serviço removido com sucesso');
    }
  };

  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      corte: 'Corte',
      barba: 'Barba',
      combo: 'Combo',
      tratamento: 'Tratamento',
    };
    return labels[category] || category;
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
              <span className="text-gold">Serviços</span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h1 className="text-3xl font-bold text-white">Gerenciar Serviços</h1>
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-gold text-dark hover:bg-gold-light">
                    <Plus className="w-4 h-4 mr-2" />
                    Adicionar Serviço
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-dark-card border-dark-border text-white">
                  <DialogHeader>
                    <DialogTitle>Adicionar Novo Serviço</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <p className="text-white/60 text-sm">
                      Funcionalidade em desenvolvimento. Em breve você poderá adicionar novos serviços.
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
                placeholder="Buscar por nome ou categoria..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-dark-card border-dark-border text-white"
              />
            </div>
          </motion.div>

          {/* Services Table */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="bg-dark-card border-dark-border">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-dark-border hover:bg-transparent">
                        <TableHead className="text-white/60">Serviço</TableHead>
                        <TableHead className="text-white/60">Categoria</TableHead>
                        <TableHead className="text-white/60">Duração</TableHead>
                        <TableHead className="text-white/60">Preço</TableHead>
                        <TableHead className="text-white/60">Status</TableHead>
                        <TableHead className="text-white/60 text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredServices.map((service) => (
                        <TableRow key={service.id} className="border-dark-border">
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-lg overflow-hidden">
                                <img
                                  src={service.image}
                                  alt={service.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div>
                                <p className="text-white font-medium">{service.name}</p>
                                <p className="text-white/60 text-sm line-clamp-1">
                                  {service.description}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="px-2 py-1 rounded-full bg-gold/10 text-gold text-xs">
                              {getCategoryLabel(service.category)}
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1 text-white">
                              <Clock className="w-4 h-4 text-white/40" />
                              {service.duration} min
                            </div>
                          </TableCell>
                          <TableCell className="text-gold font-medium">
                            R$ {service.price}
                          </TableCell>
                          <TableCell>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              service.isActive 
                                ? 'bg-green-500/10 text-green-400' 
                                : 'bg-red-500/10 text-red-400'
                            }`}>
                              {service.isActive ? 'Ativo' : 'Inativo'}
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
                                <DropdownMenuItem 
                                  onClick={() => toast.info('Edição em desenvolvimento')}
                                  className="text-white focus:text-white focus:bg-dark"
                                >
                                  <Edit className="w-4 h-4 mr-2" />
                                  Editar
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                  onClick={() => handleToggleStatus(service)}
                                  className="text-white focus:text-white focus:bg-dark"
                                >
                                  <Power className="w-4 h-4 mr-2" />
                                  {service.isActive ? 'Desativar' : 'Ativar'}
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                  onClick={() => handleDelete(service)}
                                  className="text-red-400 focus:text-red-400 focus:bg-red-500/10"
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />
                                  Remover
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {filteredServices.length === 0 && (
                  <div className="text-center py-12">
                    <Scissors className="w-16 h-16 text-white/20 mx-auto mb-4" />
                    <h3 className="text-white text-lg font-medium mb-2">
                      Nenhum serviço encontrado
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
