import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  DollarSign,
  ArrowUpCircle,
  ArrowDownCircle,
  Lock,
  Unlock,
  History,
  TrendingUp,
  TrendingDown,
  Wallet,
  Plus,
  Minus,
  Printer,
  AlertCircle,
  Check,
  X,
  Banknote,
  CreditCard,
  QrCode,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Sidebar } from '@/components/layout/Sidebar';
import { useCashRegisterStore } from '@/store/cashRegisterStore';
import { useAuthStore } from '@/store/authStore';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export function AdminCashRegister() {
  const { user } = useAuthStore();
  const cashRegister = useCashRegisterStore();
  
  const [openAmount, setOpenAmount] = useState('');
  const [closeAmount, setCloseAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawReason, setWithdrawReason] = useState('');
  const [supplyAmount, setSupplyAmount] = useState('');
  const [supplyReason, setSupplyReason] = useState('');
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  
  const todaySummary = cashRegister.getTodaySummary();
  
  const handleOpen = () => {
    const amount = parseFloat(openAmount);
    if (isNaN(amount) || amount < 0) {
      toast.error('Valor inválido');
      return;
    }
    cashRegister.openCashRegister(amount, user?.name || 'Admin');
    setOpenAmount('');
  };
  
  const handleClose = () => {
    const amount = parseFloat(closeAmount);
    if (isNaN(amount) || amount < 0) {
      toast.error('Valor inválido');
      return;
    }
    cashRegister.closeCashRegister(amount, user?.name || 'Admin');
    setCloseAmount('');
    setShowCloseDialog(false);
  };
  
  const handleWithdraw = () => {
    const amount = parseFloat(withdrawAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error('Valor inválido');
      return;
    }
    if (!withdrawReason.trim()) {
      toast.error('Informe o motivo da retirada');
      return;
    }
    cashRegister.withdraw(amount, withdrawReason, user?.name || 'Admin');
    setWithdrawAmount('');
    setWithdrawReason('');
  };
  
  const handleSupply = () => {
    const amount = parseFloat(supplyAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error('Valor inválido');
      return;
    }
    if (!supplyReason.trim()) {
      toast.error('Informe o motivo do suprimento');
      return;
    }
    cashRegister.supply(amount, supplyReason, user?.name || 'Admin');
    setSupplyAmount('');
    setSupplyReason('');
  };
  
  const getMovementIcon = (type: string) => {
    switch (type) {
      case 'opening': return <Unlock className="w-5 h-5 text-blue-400" />;
      case 'closing': return <Lock className="w-5 h-5 text-purple-400" />;
      case 'income': return <TrendingUp className="w-5 h-5 text-green-400" />;
      case 'expense': return <TrendingDown className="w-5 h-5 text-red-400" />;
      case 'withdrawal': return <ArrowDownCircle className="w-5 h-5 text-orange-400" />;
      case 'supply': return <ArrowUpCircle className="w-5 h-5 text-cyan-400" />;
      default: return <DollarSign className="w-5 h-5 text-white" />;
    }
  };
  
  const getMovementColor = (type: string) => {
    switch (type) {
      case 'opening': return 'text-blue-400';
      case 'closing': return 'text-purple-400';
      case 'income': return 'text-green-400';
      case 'expense': return 'text-red-400';
      case 'withdrawal': return 'text-orange-400';
      case 'supply': return 'text-cyan-400';
      default: return 'text-white';
    }
  };
  
  const getMovementLabel = (type: string) => {
    switch (type) {
      case 'opening': return 'Abertura';
      case 'closing': return 'Fechamento';
      case 'income': return 'Entrada';
      case 'expense': return 'Saída';
      case 'withdrawal': return 'Sangria';
      case 'supply': return 'Suprimento';
      default: return type;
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
              <span className="text-gold">Caixa</span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h1 className="text-3xl font-bold text-white">Controle de Caixa</h1>
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${cashRegister.isOpen ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
                <span className={`font-medium ${cashRegister.isOpen ? 'text-green-400' : 'text-red-400'}`}>
                  {cashRegister.isOpen ? 'CAIXA ABERTO' : 'CAIXA FECHADO'}
                </span>
              </div>
            </div>
          </motion.div>

          {!cashRegister.isOpen ? (
            /* CAIXA FECHADO - Tela de Abertura */
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-md mx-auto"
            >
              <Card className="bg-dark-card border-dark-border">
                <CardContent className="p-8 text-center">
                  <div className="w-20 h-20 rounded-full bg-gold/10 flex items-center justify-center mx-auto mb-6">
                    <Lock className="w-10 h-10 text-gold" />
                  </div>
                  <h2 className="text-2xl font-bold text-white mb-2">Caixa Fechado</h2>
                  <p className="text-white/60 mb-6">
                    Informe o valor inicial em caixa para abrir
                  </p>
                  
                  <div className="space-y-4">
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 text-lg">R$</span>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0,00"
                        value={openAmount}
                        onChange={(e) => setOpenAmount(e.target.value)}
                        className="pl-12 pr-4 py-6 text-2xl text-center bg-dark border-dark-border text-white"
                        autoFocus
                      />
                    </div>
                    <Button
                      onClick={handleOpen}
                      disabled={!openAmount}
                      className="w-full bg-gold text-dark hover:bg-gold-light font-semibold py-6"
                    >
                      <Unlock className="w-5 h-5 mr-2" />
                      Abrir Caixa
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ) : (
            /* CAIXA ABERTO - Dashboard Completo */
            <>
              {/* Status Cards */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6"
              >
                <Card className="bg-dark-card border-dark-border">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-white/60 text-sm">Saldo Atual</p>
                        <p className="text-2xl font-bold text-white">
                          R$ {cashRegister.currentBalance.toFixed(2)}
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-lg bg-gold/10 flex items-center justify-center">
                        <Wallet className="w-6 h-6 text-gold" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-dark-card border-dark-border">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-white/60 text-sm">Entradas Hoje</p>
                        <p className="text-2xl font-bold text-green-400">
                          R$ {todaySummary.totalSales.toFixed(2)}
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
                        <p className="text-white/60 text-sm">Saídas Hoje</p>
                        <p className="text-2xl font-bold text-red-400">
                          R$ {todaySummary.totalExpenses.toFixed(2)}
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-lg bg-red-500/10 flex items-center justify-center">
                        <TrendingDown className="w-6 h-6 text-red-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-dark-card border-dark-border">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-white/60 text-sm">Lucro Líquido</p>
                        <p className={`text-2xl font-bold ${todaySummary.netTotal >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          R$ {todaySummary.netTotal.toFixed(2)}
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-lg bg-blue-500/10 flex items-center justify-center">
                        <DollarSign className="w-6 h-6 text-blue-400" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Payment Methods Summary */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6"
              >
                <Card className="bg-dark-card border-dark-border">
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                      <Banknote className="w-5 h-5 text-green-400" />
                    </div>
                    <div>
                      <p className="text-white/60 text-sm">Dinheiro</p>
                      <p className="text-white font-bold">R$ {todaySummary.totalCash.toFixed(2)}</p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-dark-card border-dark-border">
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                      <CreditCard className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                      <p className="text-white/60 text-sm">Cartão</p>
                      <p className="text-white font-bold">R$ {todaySummary.totalCard.toFixed(2)}</p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-dark-card border-dark-border">
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                      <QrCode className="w-5 h-5 text-purple-400" />
                    </div>
                    <div>
                      <p className="text-white/60 text-sm">PIX</p>
                      <p className="text-white font-bold">R$ {todaySummary.totalPix.toFixed(2)}</p>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Quick Actions */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6"
              >
                {/* Sangria (Retirada) */}
                <Card className="bg-dark-card border-dark-border">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                      <ArrowDownCircle className="w-5 h-5 text-orange-400" />
                      Sangria (Retirada)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="Valor"
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      className="bg-dark border-dark-border text-white"
                    />
                    <Input
                      type="text"
                      placeholder="Motivo (ex: pagamento de entrega)"
                      value={withdrawReason}
                      onChange={(e) => setWithdrawReason(e.target.value)}
                      className="bg-dark border-dark-border text-white"
                    />
                    <Button
                      onClick={handleWithdraw}
                      disabled={!withdrawAmount || !withdrawReason}
                      variant="outline"
                      className="w-full border-orange-500/50 text-orange-400 hover:bg-orange-500/10"
                    >
                      <Minus className="w-4 h-4 mr-2" />
                      Registrar Retirada
                    </Button>
                  </CardContent>
                </Card>

                {/* Suprimento (Entrada) */}
                <Card className="bg-dark-card border-dark-border">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                      <ArrowUpCircle className="w-5 h-5 text-cyan-400" />
                      Suprimento (Entrada)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="Valor"
                      value={supplyAmount}
                      onChange={(e) => setSupplyAmount(e.target.value)}
                      className="bg-dark border-dark-border text-white"
                    />
                    <Input
                      type="text"
                      placeholder="Motivo (ex: troco adicional)"
                      value={supplyReason}
                      onChange={(e) => setSupplyReason(e.target.value)}
                      className="bg-dark border-dark-border text-white"
                    />
                    <Button
                      onClick={handleSupply}
                      disabled={!supplyAmount || !supplyReason}
                      variant="outline"
                      className="w-full border-cyan-500/50 text-cyan-400 hover:bg-cyan-500/10"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Registrar Entrada
                    </Button>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Close Cash Register Button */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
                className="mb-6"
              >
                <Dialog open={showCloseDialog} onOpenChange={setShowCloseDialog}>
                  <DialogTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full border-red-500/50 text-red-400 hover:bg-red-500/10 py-6"
                    >
                      <Lock className="w-5 h-5 mr-2" />
                      Fechar Caixa
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="bg-dark-card border-dark-border text-white">
                    <DialogHeader>
                      <DialogTitle>Fechamento de Caixa</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="p-4 bg-dark rounded-lg">
                        <p className="text-white/60 text-sm">Saldo esperado:</p>
                        <p className="text-2xl font-bold text-white">
                          R$ {cashRegister.currentBalance.toFixed(2)}
                        </p>
                      </div>
                      <div>
                        <label className="text-white/60 text-sm mb-2 block">
                          Valor final contado:
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="0,00"
                          value={closeAmount}
                          onChange={(e) => setCloseAmount(e.target.value)}
                          className="bg-dark border-dark-border text-white text-lg"
                          autoFocus
                        />
                      </div>
                      {closeAmount && (
                        <div className={`p-3 rounded-lg ${
                          Math.abs(parseFloat(closeAmount) - cashRegister.currentBalance) > 5
                            ? 'bg-red-500/10 text-red-400'
                            : 'bg-green-500/10 text-green-400'
                        }`}>
                          <div className="flex items-center gap-2">
                            <AlertCircle className="w-5 h-5" />
                            <span>
                              Diferença: {parseFloat(closeAmount) >= cashRegister.currentBalance ? '+' : ''}
                              R$ {(parseFloat(closeAmount) - cashRegister.currentBalance).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      )}
                      <div className="flex gap-3">
                        <Button
                          variant="outline"
                          onClick={() => setShowCloseDialog(false)}
                          className="flex-1 border-dark-border text-white"
                        >
                          <X className="w-4 h-4 mr-2" />
                          Cancelar
                        </Button>
                        <Button
                          onClick={handleClose}
                          disabled={!closeAmount}
                          className="flex-1 bg-red-500 text-white hover:bg-red-600"
                        >
                          <Check className="w-4 h-4 mr-2" />
                          Confirmar Fechamento
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </motion.div>

              {/* Movement History */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                <Card className="bg-dark-card border-dark-border">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-white flex items-center gap-2">
                      <History className="w-5 h-5 text-gold" />
                      Histórico de Movimentações
                    </CardTitle>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toast.info('Impressão em desenvolvimento')}
                      className="border-dark-border text-white/60"
                    >
                      <Printer className="w-4 h-4 mr-2" />
                      Imprimir
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 max-h-96 overflow-auto">
                      {cashRegister.movements.slice().reverse().map((movement) => (
                        <div
                          key={movement.id}
                          className="flex items-center gap-4 p-3 bg-dark rounded-lg"
                        >
                          <div className="w-10 h-10 rounded-lg bg-dark-border flex items-center justify-center flex-shrink-0">
                            {getMovementIcon(movement.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-white font-medium text-sm">
                              {movement.description}
                            </p>
                            <p className="text-white/40 text-xs">
                              {format(new Date(movement.createdAt), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                              {' • '}
                              {movement.createdBy}
                            </p>
                          </div>
                          <div className={`text-right ${getMovementColor(movement.type)}`}>
                            <p className="font-bold">
                              {movement.amount >= 0 ? '+' : ''}
                              R$ {Math.abs(movement.amount).toFixed(2)}
                            </p>
                            <p className="text-xs">{getMovementLabel(movement.type)}</p>
                          </div>
                        </div>
                      ))}
                      
                      {cashRegister.movements.length === 0 && (
                        <div className="text-center py-8">
                          <History className="w-12 h-12 text-white/20 mx-auto mb-2" />
                          <p className="text-white/60">Nenhuma movimentação hoje</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
