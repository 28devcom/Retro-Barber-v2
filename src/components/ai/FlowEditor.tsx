import { useState, useCallback, useRef, useEffect } from 'react';

import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Node,
  ReactFlowProvider,
  Panel,
  type NodeTypes,
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
  MessageSquare,
  HelpCircle,
  GitBranch,
  Zap,
  UserCircle,
  Play,
  Save,
  Loader2,
  Plus,
  Trash2,
  Settings,
  X,
  Send,
  User,
  CheckCircle,
  Rocket,
  Bot,
  AlertCircle,
  MousePointerClick,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { useAIAssistantStore } from '@/store/aiAssistantStore';
import { ErrorState } from './ErrorState';
import { AI_MESSAGES } from '@/constants/aiMessages';
import type { FlowNode, FlowEdge } from '@/types';

// Custom Node Types
interface NodeData {
  label: string;
  content?: string;
  condition?: string;
  action?: string;
  questionType?: string;
}

const MessageNode = ({ data, selected }: { data: NodeData; selected: boolean }) => (
  <div className={`p-4 rounded-lg border-2 min-w-[200px] ${
    selected ? 'border-gold bg-gold/10' : 'border-blue-500/50 bg-blue-500/10'
  }`}>
    <div className="flex items-center gap-2 mb-2">
      <MessageSquare className="w-4 h-4 text-blue-400" />
      <span className="font-semibold text-white">Mensagem</span>
    </div>
    <p className="text-sm text-white/70 truncate">{data.content || 'Sem conteúdo'}</p>
  </div>
);

const QuestionNode = ({ data, selected }: { data: NodeData; selected: boolean }) => (
  <div className={`p-4 rounded-lg border-2 min-w-[200px] ${
    selected ? 'border-gold bg-gold/10' : 'border-purple-500/50 bg-purple-500/10'
  }`}>
    <div className="flex items-center gap-2 mb-2">
      <HelpCircle className="w-4 h-4 text-purple-400" />
      <span className="font-semibold text-white">Pergunta</span>
    </div>
    <p className="text-sm text-white/70 truncate">{data.content || 'Sem pergunta'}</p>
    <Badge variant="outline" className="mt-2 text-xs border-purple-500/30 text-purple-300">
      {data.questionType === 'list' ? 'Lista' : data.questionType === 'date' ? 'Data' : 'Texto'}
    </Badge>
  </div>
);

const ConditionNode = ({ data, selected }: { data: NodeData; selected: boolean }) => (
  <div className={`p-4 rounded-lg border-2 min-w-[200px] ${
    selected ? 'border-gold bg-gold/10' : 'border-yellow-500/50 bg-yellow-500/10'
  }`}>
    <div className="flex items-center gap-2 mb-2">
      <GitBranch className="w-4 h-4 text-yellow-400" />
      <span className="font-semibold text-white">Condição</span>
    </div>
    <p className="text-sm text-white/70 truncate">{data.condition || 'Sem condição'}</p>
  </div>
);

const ActionNode = ({ data, selected }: { data: NodeData; selected: boolean }) => (
  <div className={`p-4 rounded-lg border-2 min-w-[200px] ${
    selected ? 'border-gold bg-gold/10' : 'border-green-500/50 bg-green-500/10'
  }`}>
    <div className="flex items-center gap-2 mb-2">
      <Zap className="w-4 h-4 text-green-400" />
      <span className="font-semibold text-white">Ação</span>
    </div>
    <p className="text-sm text-white/70 truncate">{data.action || 'Sem ação'}</p>
  </div>
);

const TransferNode = ({ data, selected }: { data: NodeData; selected: boolean }) => (
  <div className={`p-4 rounded-lg border-2 min-w-[200px] ${
    selected ? 'border-gold bg-gold/10' : 'border-red-500/50 bg-red-500/10'
  }`}>
    <div className="flex items-center gap-2 mb-2">
      <UserCircle className="w-4 h-4 text-red-400" />
      <span className="font-semibold text-white">Transferir</span>
    </div>
    <p className="text-sm text-white/70 truncate">{data.content || 'Transferir para humano'}</p>
  </div>
);

const nodeTypes: NodeTypes = {
  message: MessageNode,
  question: QuestionNode,
  condition: ConditionNode,
  action: ActionNode,
  transfer: TransferNode,
};

// Block Palette Items
const blockTypes = [
  { type: 'message', label: 'Mensagem', icon: <MessageSquare className="w-5 h-5" />, color: 'text-blue-400', category: 'Comunicação' },
  { type: 'question', label: 'Pergunta', icon: <HelpCircle className="w-5 h-5" />, color: 'text-purple-400', category: 'Comunicação' },
  { type: 'condition', label: 'Condição', icon: <GitBranch className="w-5 h-5" />, color: 'text-yellow-400', category: 'Lógica' },
  { type: 'action', label: 'Ação', icon: <Zap className="w-5 h-5" />, color: 'text-green-400', category: 'Ações' },
  { type: 'transfer', label: 'Transferir', icon: <UserCircle className="w-5 h-5" />, color: 'text-red-400', category: 'Ações' },
];

// Mock clients for beta activation
const mockClients = [
  { id: '1', name: 'João Silva', phone: '+5511999999991' },
  { id: '2', name: 'Maria Santos', phone: '+5511999999992' },
  { id: '3', name: 'Pedro Costa', phone: '+5511999999993' },
  { id: '4', name: 'Ana Oliveira', phone: '+5511999999994' },
  { id: '5', name: 'Carlos Lima', phone: '+5511999999995' },
];

function FlowEditorContent() {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNode, setSelectedNode] = useState<Node<NodeData> | null>(null);
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null);
  
  // Flow metadata
  const [flowName, setFlowName] = useState('Novo Fluxo');
  const [flowDescription, setFlowDescription] = useState('');
  const [currentFlowId, setCurrentFlowId] = useState<string | null>(null);
  
  // Store integration
  const { 
    flows,
    currentFlow, 
    isLoadingFlows, 
    fetchFlows, 
    addFlow, 
    updateFlow, 
    activateFlow,
    setCurrentFlow 
  } = useAIAssistantStore();

  // Test modal state
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [testMessages, setTestMessages] = useState<Array<{ role: 'user' | 'bot'; content: string }>>([]);
  const [testInput, setTestInput] = useState('');
  const [isTestRunning, setIsTestRunning] = useState(false);
  const [currentTestNode, setCurrentTestNode] = useState<string | null>(null);

  // Beta activation modal state
  const [isBetaModalOpen, setIsBetaModalOpen] = useState(false);
  const [selectedTestClients, setSelectedTestClients] = useState<string[]>([]);
  const [isActivating, setIsActivating] = useState(false);
  
  // Error state
  const [hasError, setHasError] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  // Load flows on mount
  useEffect(() => {
    const loadFlows = async () => {
      try {
        setHasError(false);
        await fetchFlows();
      } catch (error) {
        setHasError(true);
        toast.error(AI_MESSAGES.error.flows);
      }
    };
    loadFlows();
  }, [fetchFlows]);

  // Load current flow if exists
  useEffect(() => {
    if (currentFlow) {
      setCurrentFlowId(currentFlow.id);
      setFlowName(currentFlow.name);
      setFlowDescription(currentFlow.description || '');
      
      // Convert stored nodes/edges to React Flow format
      if (currentFlow.nodes && currentFlow.nodes.length > 0) {
        const rfNodes = currentFlow.nodes.map((n: FlowNode) => ({
          id: n.id,
          type: n.type,
          position: n.position,
          data: n.data,
        }));
        setNodes(rfNodes);
      }
      
      if (currentFlow.edges && currentFlow.edges.length > 0) {
        const rfEdges = currentFlow.edges.map((e: FlowEdge) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.label,
          animated: e.animated,
        }));
        setEdges(rfEdges);
      }
    }
  }, [currentFlow, setNodes, setEdges]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true }, eds)),
    [setEdges]
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const type = event.dataTransfer.getData('application/reactflow');

      if (typeof type === 'undefined' || !type) {
        return;
      }

      const position = reactFlowInstance?.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      }) || { x: 0, y: 0 };

      const newNode: Node<NodeData> = {
        id: `${type}-${Date.now()}`,
        type,
        position,
        data: { label: `${type}-${nodes.length + 1}`, content: '' },
      };

      setNodes((nds) => nds.concat(newNode));
    },
    [reactFlowInstance, nodes, setNodes]
  );

  const onNodeClick = useCallback((_event: React.MouseEvent, node: Node<NodeData>) => {
    setSelectedNode(node);
  }, []);

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
  }, []);

  const onDragStart = (event: React.DragEvent, nodeType: string) => {
    event.dataTransfer.setData('application/reactflow', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  const updateNodeData = (key: string, value: string) => {
    if (!selectedNode) return;
    
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === selectedNode.id) {
          return {
            ...node,
            data: {
              ...node.data,
              [key]: value,
            },
          };
        }
        return node;
      })
    );
    
    setSelectedNode((prev) =>
      prev ? { ...prev, data: { ...prev.data, [key]: value } } : null
    );
  };

  const deleteNode = () => {
    if (!selectedNode) return;
    setNodes((nds) => nds.filter((n) => n.id !== selectedNode.id));
    setEdges((eds) => eds.filter((e) => e.source !== selectedNode.id && e.target !== selectedNode.id));
    setSelectedNode(null);
  };

  // Convert ReactFlow nodes/edges to store format
  const convertToStoreFormat = (): { nodes: FlowNode[]; edges: FlowEdge[] } => {
    const storeNodes: FlowNode[] = nodes.map((n) => ({
      id: n.id,
      type: n.type as FlowNode['type'],
      position: n.position,
      data: {
        label: n.data.label,
        content: n.data.content,
        variable: undefined,
        condition: n.data.condition ? {
          variable: 'input',
          operator: 'equals',
          value: n.data.condition,
        } : undefined,
        actionType: n.data.action as FlowNode['data']['actionType'],
        waitForReply: n.type === 'question',
        saveToContext: true,
        messageTemplate: n.data.content,
      },
    }));

    const storeEdges: FlowEdge[] = edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: typeof e.label === 'string' ? e.label : undefined,
      condition: typeof e.label === 'string' ? e.label : undefined,
      animated: e.animated,
    }));

    return { nodes: storeNodes, edges: storeEdges };
  };

  const handleSave = async () => {
    try {
      const { nodes: storeNodes, edges: storeEdges } = convertToStoreFormat();
      
      const flowData = {
        tenantId: 'default',
        name: flowName,
        description: flowDescription,
        triggerType: 'manual' as const,
        triggers: [],
        nodes: storeNodes,
        edges: storeEdges,
        isActive: false,
        isDefault: false,
        metadata: {},
      };

      if (currentFlowId) {
        // Update existing flow
        const success = await updateFlow(currentFlowId, flowData);
        if (success) {
          toast.success('Fluxo atualizado com sucesso!');
        }
      } else {
        // Create new flow
        const newFlow = await addFlow(flowData);
        if (newFlow) {
          setCurrentFlowId(newFlow.id);
          setCurrentFlow(newFlow);
          toast.success('Fluxo criado com sucesso!');
        }
      }
    } catch (error) {
      toast.error('Erro ao salvar fluxo');
    }
  };

  const handleTest = () => {
    setTestMessages([]);
    setTestInput('');
    setCurrentTestNode(null);
    setIsTestModalOpen(true);
    
    // Start with first message node if exists
    const firstNode = nodes.find(n => n.type === 'message');
    if (firstNode?.data.content) {
      setTestMessages([{ role: 'bot', content: firstNode.data.content }]);
      setCurrentTestNode(firstNode.id);
    }
  };

  const handleTestSend = () => {
    if (!testInput.trim()) return;
    
    setIsTestRunning(true);
    const userMessage = testInput.trim();
    setTestMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setTestInput('');

    // Simulate flow traversal
    setTimeout(() => {
      // Find next node based on current node and edges
      const outgoingEdges = edges.filter(e => e.source === currentTestNode);
      
      if (outgoingEdges.length > 0) {
        const nextNodeId = outgoingEdges[0].target;
        const nextNode = nodes.find(n => n.id === nextNodeId);
        
        if (nextNode?.data.content) {
          setTestMessages(prev => [...prev, { role: 'bot', content: nextNode.data.content! }]);
          setCurrentTestNode(nextNodeId);
        } else if (nextNode?.type === 'transfer') {
          setTestMessages(prev => [...prev, { 
            role: 'bot', 
            content: nextNode.data.content || 'Transferindo para um atendente humano...' 
          }]);
        }
      } else {
        setTestMessages(prev => [...prev, { 
          role: 'bot', 
          content: 'Fluxo concluído. Obrigado!' 
        }]);
      }
      
      setIsTestRunning(false);
    }, 800);
  };

  const handleBetaActivate = () => {
    setSelectedTestClients([]);
    setIsBetaModalOpen(true);
  };

  const toggleClientSelection = (clientId: string) => {
    setSelectedTestClients(prev => 
      prev.includes(clientId) 
        ? prev.filter(id => id !== clientId)
        : [...prev, clientId]
    );
  };

  const confirmBetaActivation = async () => {
    if (selectedTestClients.length === 0) {
      toast.error('Selecione pelo menos um cliente para teste');
      return;
    }

    try {
      setIsActivating(true);
      
      // Save flow first if not saved
      if (!currentFlowId) {
        const { nodes: storeNodes, edges: storeEdges } = convertToStoreFormat();
        const newFlow = await addFlow({
          tenantId: 'default',
          name: flowName,
          description: flowDescription,
          triggerType: 'manual',
          triggers: [],
          nodes: storeNodes,
          edges: storeEdges,
          isActive: false,
          isDefault: false,
          metadata: { betaTesters: selectedTestClients },
        });
        
        if (newFlow) {
          setCurrentFlowId(newFlow.id);
          // Activate for beta testers
          await activateFlow(newFlow.id);
        }
      } else {
        // Update with beta testers
        await updateFlow(currentFlowId, {
          metadata: { betaTesters: selectedTestClients },
        });
        await activateFlow(currentFlowId);
      }
      
      toast.success(`Fluxo ativado para ${selectedTestClients.length} cliente(s) de teste!`);
      setIsBetaModalOpen(false);
    } catch (error) {
      toast.error('Erro ao ativar fluxo');
    } finally {
      setIsActivating(false);
    }
  };

  const groupedBlocks = blockTypes.reduce((acc, block) => {
    if (!acc[block.category]) acc[block.category] = [];
    acc[block.category].push(block);
    return acc;
  }, {} as Record<string, typeof blockTypes>);

  if (isLoadingFlows) {
    return (
      <div className="flex flex-col items-center justify-center h-[600px]">
        <Loader2 className="w-8 h-8 text-gold animate-spin mb-4" />
        <p className="text-white/60">{AI_MESSAGES.loading.flows}</p>
      </div>
    );
  }

  // Error State - When fetch failed
  if (hasError) {
    return (
      <ErrorState
        message={AI_MESSAGES.error.flows}
        onRetry={async () => {
          setIsRetrying(true);
          try {
            setHasError(false);
            await fetchFlows();
          } catch (error) {
            setHasError(true);
            toast.error(AI_MESSAGES.error.flows);
          } finally {
            setIsRetrying(false);
          }
        }}
        isRetrying={isRetrying}
      />
    );
  }

  // Empty State - When no flows exist
  if (!isLoadingFlows && flows.length === 0 && !currentFlow) {
    return (
      <div className="flex flex-col items-center justify-center h-[600px]">
        <div className="w-16 h-16 rounded-xl bg-dark-card border border-dark-border flex items-center justify-center mb-4">
          <MousePointerClick className="w-8 h-8 text-white/40" />
        </div>
        <h3 className="text-white text-lg font-medium mb-2">
          {AI_MESSAGES.empty.flows}
        </h3>
        <p className="text-white/60 text-sm mb-2">
          Crie seu primeiro fluxo de conversação
        </p>
        <p className="text-white/40 text-xs mb-6">
          Arraste blocos da paleta para começar
        </p>
        <Button
          onClick={() => {
            setNodes([]);
            setEdges([]);
            setCurrentFlowId(null);
            setFlowName('Novo Fluxo');
            setFlowDescription('');
          }}
          className="bg-gold hover:bg-gold/90 text-black"
        >
          <Plus className="w-4 h-4 mr-2" />
          Criar Fluxo
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="flex h-[600px] gap-4">
        {/* Left Sidebar - Block Palette */}
        <Card className="w-64 bg-dark-card border-dark-border flex-shrink-0">
          <CardHeader className="pb-3">
            <CardTitle className="text-white text-lg">Blocos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 overflow-y-auto max-h-[500px]">
            {Object.entries(groupedBlocks).map(([category, blocks]) => (
              <div key={category}>
                <h3 className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-2">
                  {category}
                </h3>
                <div className="space-y-2">
                  {blocks.map((block) => (
                    <div
                      key={block.type}
                      className="flex items-center gap-3 p-3 rounded-lg bg-dark hover:bg-dark/50 cursor-move transition-colors border border-dark-border hover:border-gold/30"
                      draggable
                      onDragStart={(e) => onDragStart(e, block.type)}
                    >
                      <span className={block.color}>{block.icon}</span>
                      <span className="text-white text-sm">{block.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Center Canvas */}
        <Card className="flex-1 bg-dark-card border-dark-border overflow-hidden">
          <div className="h-full" ref={reactFlowWrapper}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onInit={setReactFlowInstance}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onNodeClick={onNodeClick}
              onPaneClick={onPaneClick}
              nodeTypes={nodeTypes}
              fitView
              className="bg-dark"
            >
              <Background color="#333" gap={16} size={1} />
              <Controls className="bg-dark-card border-dark-border" />
              <MiniMap 
                className="bg-dark-card border-dark-border" 
                nodeColor={(n) => {
                  if (n.type === 'message') return '#3b82f6';
                  if (n.type === 'question') return '#a855f7';
                  if (n.type === 'condition') return '#eab308';
                  if (n.type === 'action') return '#22c55e';
                  if (n.type === 'transfer') return '#ef4444';
                  return '#666';
                }}
              />
              <Panel position="top-right" className="m-4">
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleTest}
                    disabled={nodes.length === 0}
                    className="border-blue-500/50 text-blue-400 hover:bg-blue-500/10"
                  >
                    <Play className="w-4 h-4 mr-1" />
                    Testar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleBetaActivate}
                    disabled={nodes.length === 0}
                    className="border-purple-500/50 text-purple-400 hover:bg-purple-500/10"
                  >
                    <Rocket className="w-4 h-4 mr-1" />
                    Beta
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={!flowName.trim()}
                    className="bg-gold hover:bg-gold/90 text-black"
                  >
                    <Save className="w-4 h-4 mr-1" />
                    Salvar
                  </Button>
                </div>
              </Panel>
              {nodes.length === 0 && (
                <Panel position="top-center">
                  <div className="flex flex-col items-center justify-center text-center p-8 rounded-xl bg-dark-card/50 border border-dark-border border-dashed mt-20">
                    <MousePointerClick className="w-12 h-12 text-white/20 mb-4" />
                    <p className="text-white/60 text-lg font-medium">
                      Arraste blocos da paleta para começar
                    </p>
                    <p className="text-white/40 text-sm mt-2">
                      Crie seu fluxo de conversação arrastando blocos
                    </p>
                  </div>
                </Panel>
              )}
            </ReactFlow>
          </div>
        </Card>

        {/* Right Sidebar - Properties Panel */}
        <Card className="w-72 bg-dark-card border-dark-border flex-shrink-0">
          <CardHeader className="pb-3">
            <CardTitle className="text-white text-lg flex items-center gap-2">
              <Settings className="w-5 h-5 text-gold" />
              Propriedades
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Flow Info */}
            <div className="space-y-2 border-b border-dark-border pb-4">
              <Label className="text-white text-sm">Nome do Fluxo</Label>
              <Input
                value={flowName}
                onChange={(e) => setFlowName(e.target.value)}
                placeholder="Nome do fluxo..."
                className="bg-dark border-dark-border text-white"
              />
              <Label className="text-white text-sm">Descrição</Label>
              <Textarea
                value={flowDescription}
                onChange={(e) => setFlowDescription(e.target.value)}
                placeholder="Descrição opcional..."
                className="bg-dark border-dark-border text-white min-h-[60px]"
              />
            </div>

            {selectedNode ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="border-gold/50 text-gold">
                    {selectedNode.type === 'message' && 'Mensagem'}
                    {selectedNode.type === 'question' && 'Pergunta'}
                    {selectedNode.type === 'condition' && 'Condição'}
                    {selectedNode.type === 'action' && 'Ação'}
                    {selectedNode.type === 'transfer' && 'Transferir'}
                  </Badge>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={deleteNode}
                    className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>

                {(selectedNode.type === 'message' || selectedNode.type === 'transfer') && (
                  <div className="space-y-2">
                    <Label className="text-white">Conteúdo</Label>
                    <Textarea
                      value={selectedNode.data.content || ''}
                      onChange={(e) => updateNodeData('content', e.target.value)}
                      placeholder="Digite a mensagem..."
                      className="bg-dark border-dark-border text-white min-h-[100px]"
                    />
                  </div>
                )}

                {selectedNode.type === 'question' && (
                  <>
                    <div className="space-y-2">
                      <Label className="text-white">Pergunta</Label>
                      <Textarea
                        value={selectedNode.data.content || ''}
                        onChange={(e) => updateNodeData('content', e.target.value)}
                        placeholder="Digite a pergunta..."
                        className="bg-dark border-dark-border text-white"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-white">Tipo de Resposta</Label>
                      <Select
                        value={selectedNode.data.questionType || 'text'}
                        onValueChange={(value) => updateNodeData('questionType', value)}
                      >
                        <SelectTrigger className="bg-dark border-dark-border text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-dark-card border-dark-border">
                          <SelectItem value="text">Texto</SelectItem>
                          <SelectItem value="list">Lista de Opções</SelectItem>
                          <SelectItem value="date">Data</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}

                {selectedNode.type === 'condition' && (
                  <div className="space-y-2">
                    <Label className="text-white">Condição</Label>
                    <Select
                      value={selectedNode.data.condition || 'equals'}
                      onValueChange={(value) => updateNodeData('condition', value)}
                    >
                      <SelectTrigger className="bg-dark border-dark-border text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-dark-card border-dark-border">
                        <SelectItem value="equals">Igual a</SelectItem>
                        <SelectItem value="contains">Contém</SelectItem>
                        <SelectItem value="greater">Maior que</SelectItem>
                        <SelectItem value="less">Menor que</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      placeholder="Valor para comparar"
                      className="bg-dark border-dark-border text-white mt-2"
                    />
                  </div>
                )}

                {selectedNode.type === 'action' && (
                  <div className="space-y-2">
                    <Label className="text-white">Ação</Label>
                    <Select
                      value={selectedNode.data.action || 'create_appointment'}
                      onValueChange={(value) => updateNodeData('action', value)}
                    >
                      <SelectTrigger className="bg-dark border-dark-border text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-dark-card border-dark-border">
                        <SelectItem value="create_appointment">Criar Agendamento</SelectItem>
                        <SelectItem value="add_points">Adicionar Pontos</SelectItem>
                        <SelectItem value="send_email">Enviar Email</SelectItem>
                        <SelectItem value="update_client">Atualizar Cliente</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-white/50">
                <Plus className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>Selecione um bloco no canvas</p>
                <p className="text-sm mt-2">ou arraste um novo da paleta</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Test Modal */}
      <Dialog open={isTestModalOpen} onOpenChange={setIsTestModalOpen}>
        <DialogContent className="bg-dark-card border-dark-border text-white max-w-md">
          <DialogHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Bot className="w-5 h-5 text-gold" />
              Testar Fluxo
            </CardTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Chat Area */}
            <div className="h-80 overflow-y-auto bg-dark rounded-lg p-4 space-y-3 border border-dark-border">
              {testMessages.length === 0 ? (
                <div className="text-center text-white/50 py-8">
                  <p>Clique em "Iniciar" para começar o teste</p>
                </div>
              ) : (
                testMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-lg p-3 ${
                        msg.role === 'user'
                          ? 'bg-gold text-black'
                          : 'bg-dark-card border border-dark-border'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        {msg.role === 'bot' ? (
                          <Bot className="w-4 h-4 text-gold" />
                        ) : (
                          <User className="w-4 h-4" />
                        )}
                        <span className="text-xs font-medium">
                          {msg.role === 'bot' ? 'Assistente' : 'Você'}
                        </span>
                      </div>
                      <p className="text-sm">{msg.content}</p>
                    </div>
                  </div>
                ))
              )}
              {isTestRunning && (
                <div className="flex justify-start">
                  <div className="bg-dark-card border border-dark-border rounded-lg p-3">
                    <Loader2 className="w-5 h-5 text-gold animate-spin" />
                  </div>
                </div>
              )}
            </div>

            {/* Input Area */}
            <div className="flex gap-2">
              <Input
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleTestSend()}
                placeholder="Digite uma resposta..."
                className="bg-dark border-dark-border text-white flex-1"
                disabled={isTestRunning}
              />
              <Button
                onClick={handleTestSend}
                disabled={!testInput.trim() || isTestRunning}
                className="bg-gold hover:bg-gold/90 text-black"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsTestModalOpen(false)}
              className="border-white/20 text-white"
            >
              <X className="w-4 h-4 mr-2" />
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Beta Activation Modal */}
      <Dialog open={isBetaModalOpen} onOpenChange={setIsBetaModalOpen}>
        <DialogContent className="bg-dark-card border-dark-border text-white max-w-md">
          <DialogHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Rocket className="w-5 h-5 text-purple-400" />
              Ativação Beta
            </CardTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <p className="text-white/70 text-sm">
              Selecione os clientes que participarão do teste beta deste fluxo:
            </p>

            {/* Client List */}
            <div className="max-h-64 overflow-y-auto space-y-2 border border-dark-border rounded-lg p-2">
              {mockClients.map((client) => (
                <div
                  key={client.id}
                  className="flex items-center gap-3 p-2 rounded hover:bg-dark cursor-pointer"
                  onClick={() => toggleClientSelection(client.id)}
                >
                  <Checkbox
                    checked={selectedTestClients.includes(client.id)}
                    onCheckedChange={() => toggleClientSelection(client.id)}
                  />
                  <div className="flex-1">
                    <p className="text-white text-sm font-medium">{client.name}</p>
                    <p className="text-white/50 text-xs">{client.phone}</p>
                  </div>
                  {selectedTestClients.includes(client.id) && (
                    <CheckCircle className="w-4 h-4 text-green-400" />
                  )}
                </div>
              ))}
            </div>

            <div className="text-sm text-white/50">
              {selectedTestClients.length} cliente(s) selecionado(s)
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsBetaModalOpen(false)}
              className="border-white/20 text-white"
            >
              <X className="w-4 h-4 mr-2" />
              Cancelar
            </Button>
            <Button
              onClick={confirmBetaActivation}
              disabled={selectedTestClients.length === 0 || isActivating}
              className="bg-purple-500 hover:bg-purple-600 text-white"
            >
              {isActivating ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Rocket className="w-4 h-4 mr-2" />
              )}
              Ativar para Clientes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function FlowEditor() {
  return (
    <ReactFlowProvider>
      <FlowEditorContent />
    </ReactFlowProvider>
  );
}
