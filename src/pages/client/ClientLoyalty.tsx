import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  Gift,
  Star,
  TrendingUp,
  Award,
  Crown,
  Diamond,
  Medal,
  Lock,
  Check,
  History,
  Calendar,
  Zap,
  Info,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Sidebar } from '@/components/layout/Sidebar';
import { useAuthStore } from '@/store/authStore';
import { useLoyaltyStore, LOYALTY_LEVELS, type LoyaltyLevel, type Reward } from '@/store/loyaltyStore';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const levelIcons: Record<LoyaltyLevel, React.ElementType> = {
  bronze: Medal,
  silver: Award,
  gold: Crown,
  diamond: Diamond,
  platinum: Star,
};

const levelColors: Record<LoyaltyLevel, string> = {
  bronze: 'text-amber-600',
  silver: 'text-gray-400',
  gold: 'text-yellow-400',
  diamond: 'text-cyan-400',
  platinum: 'text-slate-300',
};

const levelBgColors: Record<LoyaltyLevel, string> = {
  bronze: 'bg-amber-600/10',
  silver: 'bg-gray-400/10',
  gold: 'bg-yellow-400/10',
  diamond: 'bg-cyan-400/10',
  platinum: 'bg-slate-300/10',
};

export function ClientLoyalty() {
  const { user } = useAuthStore();
  const loyalty = useLoyaltyStore();
  const [selectedReward, setSelectedReward] = useState<Reward | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showRules, setShowRules] = useState(false);
  
  // Initialize client if not exists
  useEffect(() => {
    if (user?.id && !loyalty.getClientLoyalty(user.id)) {
      loyalty.initializeClient(user.id);
    }
  }, [user?.id, loyalty]);
  
  const clientData = user?.id ? loyalty.getClientLoyalty(user.id) : null;
  const currentLevel = user?.id ? loyalty.getClientLevel(user.id) : LOYALTY_LEVELS.bronze;
  const progress = user?.id ? loyalty.getProgressToNextLevel(user.id) : 0;
  const pointsToNext = user?.id ? loyalty.getPointsToNextLevel(user.id) : 500;
  const allRewards = loyalty.rewards.filter(r => r.isActive);
  
  const handleRedeem = (reward: Reward) => {
    if (!user?.id) return;
    
    const result = loyalty.redeemReward(user.id, reward.id);
    if (result.success) {
      toast.success(result.message);
      setSelectedReward(null);
    } else {
      toast.error(result.message);
    }
  };
  
  const getNextLevel = () => {
    const levels: LoyaltyLevel[] = ['bronze', 'silver', 'gold', 'diamond', 'platinum'];
    const currentIndex = levels.indexOf(clientData?.level || 'bronze');
    return levels[currentIndex + 1] || null;
  };
  
  const nextLevel = getNextLevel();
  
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
              <span className="text-gold">Programa de Fidelidade</span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h1 className="text-3xl font-bold text-white">Meus Pontos</h1>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowHistory(true)}
                  className="border-dark-border text-white/60"
                >
                  <History className="w-4 h-4 mr-2" />
                  Histórico
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowRules(true)}
                  className="border-dark-border text-white/60"
                >
                  <Info className="w-4 h-4 mr-2" />
                  Regras
                </Button>
              </div>
            </div>
          </motion.div>

          {/* Level Status Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <Card className={`${levelBgColors[clientData?.level || 'bronze']} border-${currentLevel.color}`}>
              <CardContent className="p-8">
                <div className="flex flex-col md:flex-row items-center gap-8">
                  {/* Level Badge */}
                  <div className={`w-32 h-32 rounded-full ${levelBgColors[clientData?.level || 'bronze']} border-4 border-${currentLevel.color} flex flex-col items-center justify-center flex-shrink-0`}>
                    <span className="text-4xl mb-1">{currentLevel.icon}</span>
                    <span className={`text-lg font-bold ${levelColors[clientData?.level || 'bronze']}`}>
                      {currentLevel.name}
                    </span>
                  </div>

                  {/* Progress */}
                  <div className="flex-1 w-full">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="text-white text-3xl font-bold">
                          {clientData?.availablePoints || 0} pontos
                        </p>
                        <p className="text-white/60">
                          {clientData?.lifetimePoints || 0} pontos acumulados no total
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={`text-2xl font-bold ${levelColors[clientData?.level || 'bronze']}`}>
                          {Math.round(progress)}%
                        </p>
                      </div>
                    </div>
                    
                    <div className="h-4 bg-dark rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 1, delay: 0.3 }}
                        className={`h-full rounded-full`}
                        style={{ backgroundColor: currentLevel.color }}
                      />
                    </div>

                    {nextLevel && (
                      <p className="text-white/60 mt-2">
                        Faltam <span className="text-gold font-bold">{pointsToNext} pontos</span> para {LOYALTY_LEVELS[nextLevel].name}
                      </p>
                    )}
                    
                    {!nextLevel && (
                      <p className="text-gold mt-2 font-medium">
                        🎉 Você atingiu o nível máximo!
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Current Benefits */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mb-8"
          >
            <Card className="bg-dark-card border-dark-border">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-gold" />
                  Seus Benefícios Atuais
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {currentLevel.benefits.map((benefit, i) => (
                    <div key={i} className="flex items-start gap-3 p-4 bg-dark rounded-lg">
                      <Check className="w-5 h-5 text-gold flex-shrink-0 mt-0.5" />
                      <span className="text-white/80">{benefit}</span>
                    </div>
                  ))}
                </div>
                
                {currentLevel.discount > 0 && (
                  <div className="mt-4 p-4 bg-gold/10 rounded-lg border border-gold/30">
                    <div className="flex items-center justify-between">
                      <span className="text-white">Seu desconto atual:</span>
                      <span className="text-gold text-2xl font-bold">{currentLevel.discount}%</span>
                    </div>
                    <p className="text-white/60 text-sm mt-1">
                      Aplicado automaticamente em todos os serviços
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* All Levels */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-8"
          >
            <h2 className="text-xl font-semibold text-white mb-4">Todos os Níveis</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {(Object.keys(LOYALTY_LEVELS) as LoyaltyLevel[]).map((level) => {
                const levelData = LOYALTY_LEVELS[level];
                const isCurrent = clientData?.level === level;
                const isUnlocked = (clientData?.lifetimePoints || 0) >= levelData.minPoints;
                const LevelIcon = levelIcons[level];

                return (
                  <Card 
                    key={level}
                    className={`${levelBgColors[level]} border-${isCurrent ? 'gold' : 'dark-border'} ${isCurrent ? 'ring-2 ring-gold' : ''}`}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3 mb-3">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center`}>
                          <LevelIcon className={`w-6 h-6 ${levelColors[level]}`} />
                        </div>
                        <div>
                          <h3 className={`font-semibold ${isUnlocked ? 'text-white' : 'text-white/40'}`}>
                            {levelData.name}
                          </h3>
                          <p className="text-white/40 text-xs">
                            {levelData.minPoints}+ pts
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <p className="text-white/60 text-xs">
                          {levelData.pointsMultiplier}x pontos
                        </p>
                        {levelData.discount > 0 && (
                          <p className="text-gold text-xs font-medium">
                            {levelData.discount}% desconto
                          </p>
                        )}
                      </div>

                      {isCurrent && (
                        <div className="mt-3 pt-3 border-t border-white/10">
                          <span className="text-gold text-xs font-medium">
                            Seu nível atual
                          </span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </motion.div>

          {/* Rewards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
          >
            <h2 className="text-xl font-semibold text-white mb-4">Recompensas Disponíveis</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {allRewards.map((reward) => {
                const canRedeem = (clientData?.availablePoints || 0) >= reward.pointsCost;
                const isLowStock = reward.stock !== undefined && reward.stock <= 3 && reward.stock > 0;
                
                return (
                  <Card 
                    key={reward.id} 
                    className={`bg-dark-card border-dark-border overflow-hidden ${
                      canRedeem ? 'hover:border-gold/50' : 'opacity-60'
                    }`}
                  >
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-4">
                        <div className="w-12 h-12 rounded-lg bg-gold/10 flex items-center justify-center">
                          <Gift className="w-6 h-6 text-gold" />
                        </div>
                        <div className="text-right">
                          <span className="text-gold font-bold text-lg">
                            {reward.pointsCost}
                          </span>
                          <p className="text-white/40 text-xs">pontos</p>
                        </div>
                      </div>

                      <h3 className="text-white font-semibold mb-1">{reward.name}</h3>
                      <p className="text-white/60 text-sm mb-4">{reward.description}</p>

                      {reward.stock !== undefined && (
                        <p className={`text-xs mb-3 ${isLowStock ? 'text-orange-400' : 'text-white/40'}`}>
                          {reward.stock === 0 ? 'Esgotado' : `${reward.stock} disponíveis`}
                        </p>
                      )}

                      <Button
                        className={`w-full ${
                          canRedeem && reward.stock !== 0
                            ? 'bg-gold text-dark hover:bg-gold-light'
                            : 'bg-dark-border text-white/40 cursor-not-allowed'
                        }`}
                        disabled={!canRedeem || reward.stock === 0}
                        onClick={() => setSelectedReward(reward)}
                      >
                        {canRedeem && reward.stock !== 0 ? (
                          <>
                            <Check className="w-4 h-4 mr-2" />
                            Resgatar
                          </>
                        ) : reward.stock === 0 ? (
                          <>
                            <Lock className="w-4 h-4 mr-2" />
                            Esgotado
                          </>
                        ) : (
                          <>
                            <Lock className="w-4 h-4 mr-2" />
                            Faltam {reward.pointsCost - (clientData?.availablePoints || 0)} pts
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </motion.div>

          {/* How to Earn */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mt-8"
          >
            <Card className="bg-dark-card border-dark-border">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Zap className="w-5 h-5 text-gold" />
                  Como Ganhar Pontos
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-lg bg-gold/10 flex items-center justify-center flex-shrink-0">
                      <TrendingUp className="w-5 h-5 text-gold" />
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">Agendamentos</h4>
                      <p className="text-white/60 text-sm">
                        Ganhe {currentLevel.pointsMultiplier}x pontos por R$ 1 gasto
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-lg bg-gold/10 flex items-center justify-center flex-shrink-0">
                      <Calendar className="w-5 h-5 text-gold" />
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">Frequência</h4>
                      <p className="text-white/60 text-sm">
                        +10 pts se voltar na mesma semana<br />
                        +5 pts se voltar no mesmo mês
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-lg bg-gold/10 flex items-center justify-center flex-shrink-0">
                      <Gift className="w-5 h-5 text-gold" />
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">Aniversário</h4>
                      <p className="text-white/60 text-sm">
                        Ganhe 100 pontos de bônus no seu aniversário!
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-lg bg-gold/10 flex items-center justify-center flex-shrink-0">
                      <UserPlus className="w-5 h-5 text-gold" />
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">Indicações</h4>
                      <p className="text-white/60 text-sm">
                        Ganhe 50 pontos por cada amigo indicado
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>

      {/* Redeem Dialog */}
      <Dialog open={!!selectedReward} onOpenChange={() => setSelectedReward(null)}>
        <DialogContent className="bg-dark-card border-dark-border text-white">
          <DialogHeader>
            <DialogTitle>Confirmar Resgate</DialogTitle>
          </DialogHeader>
          {selectedReward && (
            <div className="space-y-4 py-4">
              <div className="p-4 bg-dark rounded-lg">
                <h3 className="text-white font-semibold">{selectedReward.name}</h3>
                <p className="text-white/60 text-sm">{selectedReward.description}</p>
              </div>
              
              <div className="flex justify-between items-center p-4 bg-gold/10 rounded-lg">
                <span className="text-white">Custo:</span>
                <span className="text-gold font-bold text-xl">{selectedReward.pointsCost} pontos</span>
              </div>
              
              <div className="flex justify-between items-center p-4 bg-dark rounded-lg">
                <span className="text-white">Seus pontos:</span>
                <span className="text-white font-bold">{clientData?.availablePoints || 0} pontos</span>
              </div>
              
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => setSelectedReward(null)}
                  className="flex-1 border-dark-border text-white"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={() => handleRedeem(selectedReward)}
                  className="flex-1 bg-gold text-dark hover:bg-gold-light"
                >
                  <Check className="w-4 h-4 mr-2" />
                  Confirmar Resgate
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* History Dialog */}
      <Dialog open={showHistory} onOpenChange={setShowHistory}>
        <DialogContent className="bg-dark-card border-dark-border text-white max-w-lg max-h-[80vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Histórico de Pontos</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-4">
            {clientData?.transactions.slice().reverse().map((transaction) => (
              <div
                key={transaction.id}
                className="flex items-center gap-3 p-3 bg-dark rounded-lg"
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                  transaction.type === 'earned' ? 'bg-green-500/10' :
                  transaction.type === 'redeemed' ? 'bg-red-500/10' :
                  transaction.type === 'bonus' ? 'bg-gold/10' :
                  'bg-gray-500/10'
                }`}>
                  {transaction.type === 'earned' && <TrendingUp className="w-5 h-5 text-green-400" />}
                  {transaction.type === 'redeemed' && <Gift className="w-5 h-5 text-red-400" />}
                  {transaction.type === 'bonus' && <Sparkles className="w-5 h-5 text-gold" />}
                  {transaction.type === 'expired' && <Lock className="w-5 h-5 text-gray-400" />}
                </div>
                <div className="flex-1">
                  <p className="text-white text-sm">{transaction.description}</p>
                  <p className="text-white/40 text-xs">
                    {format(new Date(transaction.createdAt), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                  </p>
                </div>
                <div className={`font-bold ${
                  transaction.points > 0 ? 'text-green-400' : 'text-red-400'
                }`}>
                  {transaction.points > 0 ? '+' : ''}{transaction.points}
                </div>
              </div>
            ))}
            
            {(!clientData?.transactions || clientData.transactions.length === 0) && (
              <div className="text-center py-8">
                <History className="w-12 h-12 text-white/20 mx-auto mb-2" />
                <p className="text-white/60">Nenhuma transação ainda</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Rules Dialog */}
      <Dialog open={showRules} onOpenChange={setShowRules}>
        <DialogContent className="bg-dark-card border-dark-border text-white max-w-lg max-h-[80vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Regras do Programa</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4 text-white/80">
            <section>
              <h3 className="text-gold font-semibold mb-2">Como Ganhar Pontos</h3>
              <ul className="space-y-2 text-sm">
                <li>• 1 ponto por R$ 1 gasto (multiplicado pelo seu nível)</li>
                <li>• +5 pontos por combo</li>
                <li>• +10 pontos por tratamento</li>
                <li>• +10 pontos se voltar na mesma semana</li>
                <li>• +5 pontos se voltar no mesmo mês</li>
                <li>• +100 pontos no seu aniversário</li>
                <li>• +50 pontos por indicação</li>
              </ul>
            </section>
            
            <section>
              <h3 className="text-gold font-semibold mb-2">Validade dos Pontos</h3>
              <p className="text-sm">Os pontos ganhos expiram após 1 ano da data de aquisição.</p>
            </section>
            
            <section>
              <h3 className="text-gold font-semibold mb-2">Níveis e Benefícios</h3>
              <div className="space-y-2">
                {(Object.keys(LOYALTY_LEVELS) as LoyaltyLevel[]).map((level) => (
                  <div key={level} className="p-2 bg-dark rounded text-sm">
                    <span className="font-medium">{LOYALTY_LEVELS[level].name}:</span>
                    {' '}{LOYALTY_LEVELS[level].minPoints}+ pontos
                    {' • '}{LOYALTY_LEVELS[level].pointsMultiplier}x multiplicador
                    {LOYALTY_LEVELS[level].discount > 0 && ` • ${LOYALTY_LEVELS[level].discount}% desconto`}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
