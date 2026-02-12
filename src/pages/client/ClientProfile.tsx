import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  User,
  Mail,
  Phone,
  Camera,
  Save,
  Bell,
  Lock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Sidebar } from '@/components/layout/Sidebar';
import { useAuthStore } from '@/store/authStore';
import { toast } from 'sonner';

export function ClientProfile() {
  const { user, updateUser } = useAuthStore();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });

  const handleSave = () => {
    updateUser(formData);
    setIsEditing(false);
    toast.success('Perfil atualizado com sucesso!');
  };

  return (
    <div className="min-h-screen bg-dark flex">
      <Sidebar type="client" />
      
      <main className="flex-1 lg:ml-64">
        <div className="p-6 lg:p-8">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="flex items-center gap-2 text-white/60 mb-2">
              <Link to="/client/dashboard" className="hover:text-gold transition-colors">
                Dashboard
              </Link>
              <ChevronLeft className="w-4 h-4 rotate-180" />
              <span className="text-gold">Meu Perfil</span>
            </div>
            <h1 className="text-3xl font-bold text-white">Meu Perfil</h1>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Profile Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="lg:col-span-1"
            >
              <Card className="bg-dark-card border-dark-border">
                <CardContent className="p-6 text-center">
                  <div className="relative inline-block mb-4">
                    <div className="w-32 h-32 rounded-full overflow-hidden bg-gold/10 border-4 border-gold/30 mx-auto">
                      <img
                        src={user?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.name}`}
                        alt={user?.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <button 
                      className="absolute bottom-0 right-0 w-10 h-10 rounded-full bg-gold text-dark flex items-center justify-center hover:bg-gold-light transition-colors"
                      onClick={() => toast.info('Upload de foto em desenvolvimento')}
                    >
                      <Camera className="w-5 h-5" />
                    </button>
                  </div>
                  
                  <h2 className="text-xl font-bold text-white">{user?.name}</h2>
                  <p className="text-white/60">{user?.email}</p>
                  
                  <div className="mt-6 pt-6 border-t border-dark-border">
                    <p className="text-white/40 text-sm mb-2">Membro desde</p>
                    <p className="text-white">
                      {new Date(user?.createdAt || Date.now()).toLocaleDateString('pt-BR', {
                        month: 'long',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Edit Form */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="lg:col-span-2"
            >
              <Card className="bg-dark-card border-dark-border">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-white">Informações Pessoais</CardTitle>
                  <Button
                    variant={isEditing ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => isEditing ? handleSave() : setIsEditing(true)}
                    className={isEditing ? 'bg-gold text-dark hover:bg-gold-light' : 'border-gold text-gold hover:bg-gold hover:text-dark'}
                  >
                    {isEditing ? (
                      <>
                        <Save className="w-4 h-4 mr-2" />
                        Salvar
                      </>
                    ) : (
                      'Editar'
                    )}
                  </Button>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Name */}
                  <div>
                    <label className="block text-white/70 text-sm mb-2">Nome Completo</label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                      <Input
                        type="text"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        disabled={!isEditing}
                        className="pl-10 bg-dark border-dark-border text-white disabled:opacity-50"
                      />
                    </div>
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-white/70 text-sm mb-2">Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                      <Input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        disabled={!isEditing}
                        className="pl-10 bg-dark border-dark-border text-white disabled:opacity-50"
                      />
                    </div>
                  </div>

                  {/* Phone */}
                  <div>
                    <label className="block text-white/70 text-sm mb-2">Telefone</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                      <Input
                        type="tel"
                        value={formData.phone}
                        onChange={(e) => {
                          let value = e.target.value.replace(/\D/g, '');
                          if (value.length <= 11) {
                            value = value.replace(/(\d{2})(\d)/, '($1) $2');
                            value = value.replace(/(\d{5})(\d)/, '$1-$2');
                            setFormData({ ...formData, phone: value });
                          }
                        }}
                        disabled={!isEditing}
                        className="pl-10 bg-dark border-dark-border text-white disabled:opacity-50"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Preferences */}
              <Card className="bg-dark-card border-dark-border mt-6">
                <CardHeader>
                  <CardTitle className="text-white">Preferências</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-dark rounded-lg">
                    <div className="flex items-center gap-3">
                      <Bell className="w-5 h-5 text-gold" />
                      <div>
                        <p className="text-white font-medium">Notificações</p>
                        <p className="text-white/60 text-sm">Receber lembretes de agendamento</p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" className="sr-only peer" defaultChecked />
                      <div className="w-11 h-6 bg-dark-border peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-gold"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-dark rounded-lg">
                    <div className="flex items-center gap-3">
                      <Mail className="w-5 h-5 text-gold" />
                      <div>
                        <p className="text-white font-medium">Email Marketing</p>
                        <p className="text-white/60 text-sm">Receber promoções e novidades</p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" className="sr-only peer" defaultChecked />
                      <div className="w-11 h-6 bg-dark-border peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-gold"></div>
                    </label>
                  </div>
                </CardContent>
              </Card>

              {/* Security */}
              <Card className="bg-dark-card border-dark-border mt-6">
                <CardHeader>
                  <CardTitle className="text-white">Segurança</CardTitle>
                </CardHeader>
                <CardContent>
                  <Button
                    variant="outline"
                    className="w-full border-dark-border text-white hover:bg-dark"
                    onClick={() => toast.info('Funcionalidade em desenvolvimento')}
                  >
                    <Lock className="w-4 h-4 mr-2" />
                    Alterar Senha
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </main>
    </div>
  );
}
