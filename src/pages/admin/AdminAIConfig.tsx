import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Brain,
  Workflow,
  ArrowLeftRight,
  Bell,
  Sparkles,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  PersonalityConfig,
  FlowEditor,
  TransferRulesConfig,
  AlertSettings,
} from '@/components/ai';

const tabs = [
  { id: 'personality', label: 'Personalidade', icon: Sparkles },
  { id: 'flow', label: 'Fluxos', icon: Workflow },
  { id: 'rules', label: 'Regras de Transferência', icon: ArrowLeftRight },
  { id: 'alerts', label: 'Alertas', icon: Bell },
];

export function AdminAIConfig() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('personality');

  const renderTabContent = () => {
    switch (activeTab) {
      case 'personality':
        return <PersonalityConfig />;
      case 'flow':
        return <FlowEditor />;
      case 'rules':
        return <TransferRulesConfig />;
      case 'alerts':
        return <AlertSettings />;
      default:
        return <PersonalityConfig />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gold/10 flex items-center justify-center">
            <Brain className="w-6 h-6 text-gold" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Assistente AI</h1>
            <p className="text-white/60">
              Configure o comportamento e fluxos do assistente virtual
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => navigate('/admin/dashboard')}
          className="border-white/20 text-white hover:bg-white/10"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Voltar ao Dashboard
        </Button>
      </motion.div>

      {/* Tabs */}
      <div className="border-b border-dark-border">
        <div className="flex gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  flex items-center gap-2 px-4 py-3 text-sm font-medium transition-all
                  border-b-2 -mb-[2px]
                  ${
                    activeTab === tab.id
                      ? 'border-gold text-gold'
                      : 'border-transparent text-white/60 hover:text-white hover:border-white/20'
                  }
                `}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {renderTabContent()}
      </motion.div>
    </div>
  );
}
