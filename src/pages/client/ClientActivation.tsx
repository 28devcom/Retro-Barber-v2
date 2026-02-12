import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Loader2, 
  CheckCircle, 
  XCircle, 
  MessageCircle, 
  AlertTriangle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';

interface ActivationStatus {
  valid: boolean;
  activation?: {
    id: string;
    clientPhone: string;
    clientName?: string;
    status: string;
    expiresAt?: string;
  };
  reason?: string;
}

export function ClientActivation() {
  const { activationCode } = useParams<{ activationCode: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);
  const [status, setStatus] = useState<'loading' | 'valid' | 'invalid' | 'already_activated' | 'expired' | 'success' | 'error'>('loading');
  const [activationData, setActivationData] = useState<ActivationStatus | null>(null);

  // Verify activation token on mount
  useEffect(() => {
    verifyActivation();
  }, [activationCode]);

  const verifyActivation = async () => {
    if (!activationCode) {
      setStatus('invalid');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`/api/v1/activations/verify/${activationCode}`);
      const data = await response.json();

      if (data.success && data.data?.valid) {
        setStatus('valid');
        setActivationData(data.data);
      } else {
        // Check specific error cases
        if (data.code === 'VERIFICATION_FAILED') {
          if (data.activation?.status === 'activated') {
            setStatus('already_activated');
          } else if (data.message?.includes('expirado')) {
            setStatus('expired');
          } else {
            setStatus('invalid');
          }
        } else {
          setStatus('invalid');
        }
        setActivationData(data);
      }
    } catch (error) {
      console.error('Error verifying activation:', error);
      setStatus('error');
      toast.error('Erro ao verificar código de ativação');
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = async () => {
    if (!activationCode) return;

    try {
      setActivating(true);
      const response = await fetch(`/api/v1/activations/activate/${activationCode}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (data.success) {
        setStatus('success');
        toast.success('Ativação realizada com sucesso!');
      } else {
        if (data.code === 'ACTIVATION_EXPIRED') {
          setStatus('expired');
        } else if (data.code === 'ALREADY_ACTIVATED') {
          setStatus('already_activated');
        } else {
          setStatus('error');
        }
        toast.error(data.message || 'Erro ao ativar');
      }
    } catch (error) {
      console.error('Error activating:', error);
      setStatus('error');
      toast.error('Erro ao processar ativação');
    } finally {
      setActivating(false);
    }
  };

  const handleGoToWhatsApp = () => {
    const phone = activationData?.activation?.clientPhone;
    if (phone) {
      // Open WhatsApp with the phone number
      const cleanPhone = phone.replace(/\D/g, '');
      window.open(`https://wa.me/${cleanPhone}`, '_blank');
    }
  };

  const handleGoHome = () => {
    navigate('/');
  };

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-dark flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <Loader2 className="w-16 h-16 text-gold animate-spin mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white">Verificando código...</h2>
          <p className="text-white/60 mt-2">Aguarde enquanto validamos seu link de ativação</p>
        </motion.div>
      </div>
    );
  }

  // Invalid code state
  if (status === 'invalid' || status === 'error') {
    return (
      <div className="min-h-screen bg-dark flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <Card className="bg-dark-card border-dark-border">
            <CardContent className="pt-6 text-center">
              <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-white mb-2">Link Inválido</h2>
              <p className="text-white/60 mb-6">
                O código de ativação não foi encontrado ou é inválido. 
                Verifique o link ou entre em contato com a barbearia.
              </p>
              <Button onClick={handleGoHome} className="bg-gold hover:bg-gold/90 text-black">
                Voltar para o Início
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  // Expired code state
  if (status === 'expired') {
    return (
      <div className="min-h-screen bg-dark flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <Card className="bg-dark-card border-dark-border">
            <CardContent className="pt-6 text-center">
              <AlertTriangle className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-white mb-2">Link Expirado</h2>
              <p className="text-white/60 mb-6">
                Este link de ativação expirou. Os links são válidos por 7 dias.
                Entre em contato com a barbearia para receber um novo convite.
              </p>
              <Button onClick={handleGoHome} className="bg-gold hover:bg-gold/90 text-black">
                Voltar para o Início
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  // Already activated state
  if (status === 'already_activated') {
    return (
      <div className="min-h-screen bg-dark flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <Card className="bg-dark-card border-dark-border">
            <CardContent className="pt-6 text-center">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-white mb-2">Já Ativado!</h2>
              <p className="text-white/60 mb-4">
                Seu assistente virtual já está ativo. Você já pode enviar mensagens
                pelo WhatsApp para agendar horários e tirar dúvidas.
              </p>
              <div className="space-y-3">
                <Button 
                  onClick={handleGoToWhatsApp}
                  className="w-full bg-green-600 hover:bg-green-700 text-white"
                >
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Abrir WhatsApp
                </Button>
                <Button onClick={handleGoHome} variant="outline" className="w-full">
                  Voltar para o Início
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  // Success state
  if (status === 'success') {
    return (
      <div className="min-h-screen bg-dark flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <Card className="bg-dark-card border-dark-border">
            <CardHeader className="text-center">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <CardTitle className="text-2xl text-white">Ativação Concluída!</CardTitle>
              <CardDescription className="text-white/60">
                Seu assistente virtual está pronto para ajudar
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-white/80 text-center">
                Agora você pode enviar mensagens pelo WhatsApp para:
              </p>
              <ul className="text-white/60 text-sm space-y-2 list-disc list-inside">
                <li>Agendar horários</li>
                <li>Consultar serviços e preços</li>
                <li>Tirar dúvidas</li>
                <li>Receber lembretes</li>
              </ul>
              <div className="space-y-3 pt-4">
                <Button 
                  onClick={handleGoToWhatsApp}
                  className="w-full bg-green-600 hover:bg-green-700 text-white"
                >
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Abrir WhatsApp
                </Button>
                <Button onClick={handleGoHome} variant="outline" className="w-full">
                  Voltar para o Início
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  // Valid activation - show activation form
  return (
    <div className="min-h-screen bg-dark flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <Card className="bg-dark-card border-dark-border">
          <CardHeader className="text-center">
            <MessageCircle className="w-16 h-16 text-gold mx-auto mb-4" />
            <CardTitle className="text-2xl text-white">Ativar Assistente Virtual</CardTitle>
            <CardDescription className="text-white/60">
              Olá{activationData?.activation?.clientName ? `, ${activationData.activation.clientName}` : ''}! 
              Ative seu assistente virtual para agendar horários pelo WhatsApp.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-dark/50 rounded-lg p-4 space-y-2">
              <h3 className="text-white font-medium">O que você poderá fazer:</h3>
              <ul className="text-white/60 text-sm space-y-1 list-disc list-inside">
                <li>Agendar horários 24/7</li>
                <li>Consultar serviços e preços</li>
                <li>Receber lembretes automáticos</li>
                <li>Tirar dúvidas instantaneamente</li>
              </ul>
            </div>

            <div className="text-center text-sm text-white/40">
              Ao ativar, você concorda em receber mensagens pelo WhatsApp.
            </div>

            <div className="space-y-3 pt-4">
              <Button 
                onClick={handleActivate}
                disabled={activating}
                className="w-full bg-gold hover:bg-gold/90 text-black font-semibold"
              >
                {activating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Ativando...
                  </>
                ) : (
                  'Ativar Assistente Virtual'
                )}
              </Button>
              <Button 
                onClick={handleGoHome} 
                variant="outline" 
                className="w-full"
                disabled={activating}
              >
                Cancelar
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
