import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  MessageCircle, 
  Crown, 
  Sparkles, 
  Briefcase,
  Check,
  Smartphone,
  Save,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { ErrorState } from './ErrorState';
import { AI_MESSAGES } from '@/constants/aiMessages';
import { useAIAssistantStore } from '@/store/aiAssistantStore';

type PersonalityType = 'casual' | 'formal' | 'fun' | 'luxury';

interface PersonalityPreset {
  id: PersonalityType;
  name: string;
  description: string;
  icon: React.ReactNode;
  features: string[];
  systemPrompt: string;
}

const personalities: PersonalityPreset[] = [
  {
    id: 'casual',
    name: 'Descontraído',
    description: 'Tom amigável e próximo, ideal para barbearias com ambiente relaxado',
    icon: <MessageCircle className="w-8 h-8" />,
    features: ['Emojis moderados', 'Linguagem simples', 'Tom amigável'],
    systemPrompt: 'Você é um assistente virtual descontraído de uma barbearia. Use linguagem simples e amigável, com emojis moderados. Seja próximo do cliente mas mantenha o profissionalismo.',
  },
  {
    id: 'formal',
    name: 'Profissional',
    description: 'Tom respeitoso e elegante, ideal para barbearias premium',
    icon: <Briefcase className="w-8 h-8" />,
    features: ['Sem emojis', 'Respostas completas', 'Vocabulário refinado'],
    systemPrompt: 'Você é um assistente virtual profissional de uma barbearia de alto padrão. Use linguagem formal, elegante e respeitosa. Não use emojis. Forneça respostas completas e bem estruturadas.',
  },
  {
    id: 'fun',
    name: 'Divertido',
    description: 'Tom jovem e energético, perfeito para público mais novo',
    icon: <Sparkles className="w-8 h-8" />,
    features: ['Emojis frequentes', 'Gírias leves', 'Tom energético'],
    systemPrompt: 'Você é um assistente virtual divertido e energético de uma barbearia moderna. Use emojis frequentemente, gírias leves e mantenha um tom jovem e descontraído. Seja criativo nas respostas!',
  },
  {
    id: 'luxury',
    name: 'Luxo',
    description: 'Experiência premium exclusiva, para clientes VIP',
    icon: <Crown className="w-8 h-8" />,
    features: ['Vocabulário sofisticado', 'Tratamento VIP', 'Experiência exclusiva'],
    systemPrompt: 'Você é um concierge virtual de uma barbearia de luxo exclusiva. Use vocabulário sofisticado e refinado. Trate cada cliente como VIP, oferecendo uma experiência premium e personalizada.',
  },
];

const scenarios = [
  {
    id: 1,
    title: 'Saudação inicial',
    clientMessage: 'Oi',
  },
  {
    id: 2,
    title: 'Consulta de preço',
    clientMessage: 'Quanto custa um corte?',
  },
  {
    id: 3,
    title: 'Cancelamento',
    clientMessage: 'Preciso cancelar meu horário',
  },
];

const generateBotResponse = (scenarioId: number, personality: PersonalityType, useEmojis: boolean): string => {
  const responses: Record<number, Record<PersonalityType, string>> = {
    1: {
      casual: useEmojis 
        ? 'Oi! 👋 Tudo bem? Sou o assistente da Barbearia Elegance. Como posso te ajudar hoje?' 
        : 'Olá! Tudo bem? Sou o assistente da Barbearia Elegance. Como posso te ajudar hoje?',
      formal: 'Olá. Bem-vindo à Barbearia Elegance. Como posso ajudá-lo neste momento?',
      fun: useEmojis 
        ? 'E aí! 🎉 Beleza? Sou o assistente aqui da Elegance! Bora agendar aquele corte? 💈' 
        : 'E aí! Beleza? Sou o assistente aqui da Elegance! Bora agendar aquele corte?',
      luxury: 'Saudações. É um prazer recebê-lo na Barbearia Elegance. Em que posso ser útil?',
    },
    2: {
      casual: useEmojis
        ? 'Nosso corte custa R$ 45! ✂️ Inclui lavagem e finalização. Quer agendar?' 
        : 'Nosso corte custa R$ 45! Inclui lavagem e finalização. Quer agendar?',
      formal: 'O serviço de corte tem o valor de R$ 45,00, incluindo lavagem e finalização. Gostaria de agendar um horário?',
      fun: useEmojis
        ? 'O corte tá R$ 45! 💰 Mas vale cada centavo, o trampo é top! 🔥 Quer marcar?' 
        : 'O corte tá R$ 45! Mas vale cada centavo, o trampo é top! Quer marcar?',
      luxury: 'Nosso corte exclusivo é de R$ 45,00, incluindo lavagem premium com produtos importados e finalização personalizada. Posso reservar um horário para o senhor?',
    },
    3: {
      casual: useEmojis
        ? 'Sem problemas! 😊 Qual horário você gostaria de cancelar? Vou verificar aqui pra você.' 
        : 'Sem problemas! Qual horário você gostaria de cancelar? Vou verificar aqui pra você.',
      formal: 'Entendido. Poderia informar o horário do agendamento que deseja cancelar? Assim poderei verificar a disponibilidade para remarcação, se desejado.',
      fun: useEmojis
        ? 'Tranquilo! 👍 Acontece! Me passa o horário que você quer cancelar que eu resolvo isso rapidinho! ⚡' 
        : 'Tranquilo! Acontece! Me passa o horário que você quer cancelar que eu resolvo isso rapidinho!',
      luxury: 'Compreendo perfeitamente. Poderia informar o horário da sua reserva para que eu possa cancelá-la imediatamente? Estamos à disposição para remarcar quando for conveniente.',
    },
  };
  
  return responses[scenarioId][personality];
};

export function PersonalityConfig() {
  const { botConfig, updateBotConfig, fetchBotConfig, isLoadingBotConfig } = useAIAssistantStore();
  
  const [selectedPersonality, setSelectedPersonality] = useState<PersonalityType>('casual');
  const [botName, setBotName] = useState('AI Assistant');
  const [useEmojis, setUseEmojis] = useState(true);
  const [responseLength, setResponseLength] = useState('medium');
  const [personalizedGreetings, setPersonalizedGreetings] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  // Fetch bot config on mount
  useEffect(() => {
    const loadConfig = async () => {
      try {
        setHasError(false);
        await fetchBotConfig();
      } catch (error) {
        setHasError(true);
        toast.error(AI_MESSAGES.error.botConfig);
      } finally {
        setConfigLoaded(true);
      }
    };
    loadConfig();
  }, [fetchBotConfig]);

  // Derive personality from loaded config
  useEffect(() => {
    if (botConfig && configLoaded) {
      setBotName(botConfig.name || 'AI Assistant');
      // Try to detect personality from system prompt
      const prompt = botConfig.systemPrompt?.toLowerCase() || '';
      if (prompt.includes('formal') || prompt.includes('elegante') || prompt.includes('respeitoso')) {
        setSelectedPersonality('formal');
      } else if (prompt.includes('divertido') || prompt.includes('energético') || prompt.includes('jovem')) {
        setSelectedPersonality('fun');
      } else if (prompt.includes('luxo') || prompt.includes('premium') || prompt.includes('sofisticado')) {
        setSelectedPersonality('luxury');
      } else {
        setSelectedPersonality('casual');
      }
      
      // Detect emoji usage
      setUseEmojis(!prompt.includes('não use emojis') && !prompt.includes('sem emojis'));
    }
  }, [botConfig, configLoaded]);

  const handleSave = async () => {
    try {
      setIsSaving(true);
      
      const personality = personalities.find(p => p.id === selectedPersonality);
      if (!personality) return;

      // Build custom system prompt based on settings
      let systemPrompt = personality.systemPrompt;
      
      if (!useEmojis) {
        systemPrompt += ' Não use emojis nas respostas.';
      }
      
      if (responseLength === 'short') {
        systemPrompt += ' Mantenha as respostas curtas e diretas.';
      } else if (responseLength === 'long') {
        systemPrompt += ' Forneça respostas detalhadas e completas.';
      }
      
      if (personalizedGreetings) {
        systemPrompt += ' Use saudações personalizadas quando possível.';
      }

      await updateBotConfig({
        name: botName,
        systemPrompt,
      });
      
      toast.success('Configuração de personalidade salva com sucesso!');
    } catch (error) {
      toast.error('Erro ao salvar configuração');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Loading State */}
      {(isLoadingBotConfig || !configLoaded) && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center h-[400px]"
        >
          <Loader2 className="w-8 h-8 text-gold animate-spin mb-4" />
          <p className="text-white/60">{AI_MESSAGES.loading.botConfig}</p>
        </motion.div>
      )}

      {/* Error State */}
      {!isLoadingBotConfig && configLoaded && hasError && (
        <ErrorState
          message={AI_MESSAGES.error.botConfig}
          onRetry={async () => {
            setIsRetrying(true);
            try {
              setHasError(false);
              await fetchBotConfig();
            } catch (error) {
              setHasError(true);
              toast.error(AI_MESSAGES.error.botConfig);
            } finally {
              setIsRetrying(false);
            }
          }}
          isRetrying={isRetrying}
        />
      )}

      {/* Main Content - only show when config is loaded */}
      {configLoaded && botConfig && (<>
      {/* Personality Selection -->
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {personalities.map((personality) => (
          <motion.div
            key={personality.id}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Card
              className={`cursor-pointer transition-all duration-300 h-full ${
                selectedPersonality === personality.id
                  ? 'border-gold bg-gold/5 ring-2 ring-gold/50'
                  : 'border-dark-border bg-dark-card hover:border-gold/50'
              }`}
              onClick={() => setSelectedPersonality(personality.id)}
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-3 rounded-lg ${
                    selectedPersonality === personality.id
                      ? 'bg-gold/20 text-gold'
                      : 'bg-white/5 text-white/60'
                  }`}>
                    {personality.icon}
                  </div>
                  {selectedPersonality === personality.id && (
                    <Check className="w-5 h-5 text-gold" />
                  )}
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">
                  {personality.name}
                </h3>
                <p className="text-white/60 text-sm mb-4">
                  {personality.description}
                </p>
                <div className="flex flex-wrap gap-2">
                  {personality.features.map((feature) => (
                    <Badge
                      key={feature}
                      variant="outline"
                      className="text-xs border-white/20 text-white/70"
                    >
                      {feature}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Preview Section */}
      <Card className="bg-dark-card border-dark-border">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-gold" />
            Preview de Respostas
          </CardTitle>
          <CardDescription className="text-white/60">
            Veja como o bot responderá em diferentes situações
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {scenarios.map((scenario) => (
              <div
                key={scenario.id}
                className="bg-dark/50 rounded-lg p-4 space-y-3"
              >
                <div className="text-sm text-white/60 font-medium">
                  {scenario.title}
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-gold/20 flex items-center justify-center flex-shrink-0">
                    <span className="text-gold text-xs font-bold">C</span>
                  </div>
                  <div className="bg-white/5 rounded-lg rounded-tl-none px-4 py-2">
                    <p className="text-white">{scenario.clientMessage}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-400 text-xs font-bold">B</span>
                  </div>
                  <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg rounded-tl-none px-4 py-2 max-w-lg">
                    <p className="text-white">
                      {generateBotResponse(scenario.id, selectedPersonality, useEmojis)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Advanced Settings */}
      <Card className="bg-dark-card border-dark-border">
        <CardHeader>
          <CardTitle className="text-white">Configurações Avançadas</CardTitle>
          <CardDescription className="text-white/60">
            Personalize detalhes adicionais do comportamento do bot
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Bot Name */}
          <div className="space-y-2">
            <Label htmlFor="bot-name" className="text-white">
              Nome do Bot
            </Label>
            <Input
              id="bot-name"
              value={botName}
              onChange={(e) => setBotName(e.target.value)}
              placeholder="Ex: Assistente Virtual"
              className="bg-dark border-dark-border text-white"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Emoji Toggle */}
            <div className="flex items-center justify-between space-y-0 rounded-lg border border-dark-border p-4 bg-dark/50">
              <div className="space-y-0.5">
                <Label className="text-white text-base">Usar Emojis</Label>
                <p className="text-sm text-white/60">
                  Permitir emojis nas respostas
                </p>
              </div>
              <Switch
                checked={useEmojis}
                onCheckedChange={setUseEmojis}
              />
            </div>

            {/* Response Length */}
            <div className="space-y-2 rounded-lg border border-dark-border p-4 bg-dark/50">
              <Label className="text-white">Tamanho das Respostas</Label>
              <Select value={responseLength} onValueChange={setResponseLength}>
                <SelectTrigger className="bg-dark border-dark-border text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-dark-card border-dark-border">
                  <SelectItem value="short">Curtas</SelectItem>
                  <SelectItem value="medium">Médias</SelectItem>
                  <SelectItem value="long">Longas</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Personalized Greetings */}
            <div className="flex items-center justify-between space-y-0 rounded-lg border border-dark-border p-4 bg-dark/50">
              <div className="space-y-0.5">
                <Label className="text-white text-base">Saudações Personalizadas</Label>
                <p className="text-sm text-white/60">
                  Usar nome do cliente quando disponível
                </p>
              </div>
              <Switch
                checked={personalizedGreetings}
                onCheckedChange={setPersonalizedGreetings}
              />
            </div>
          </div>

          {/* Save Button */}
          <div className="flex justify-end">
            <Button
              onClick={handleSave}
              disabled={isSaving || isLoadingBotConfig || !configLoaded || !botConfig}
              className="bg-gold hover:bg-gold/90 text-black font-semibold"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  Salvar Configurações
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
      </>)}
    </div>
  );
}
