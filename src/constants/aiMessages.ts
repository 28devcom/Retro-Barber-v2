/**
 * Standardized AI-related messages for loading, error, and empty states
 * Used across all AI components for consistency
 */

export const AI_MESSAGES = {
  loading: {
    botConfig: 'Carregando configurações do bot...',
    flows: 'Carregando fluxos...',
    rules: 'Carregando regras de transferência...',
    templates: 'Carregando templates de alerta...',
    conversations: 'Carregando conversas...',
  },
  error: {
    botConfig: 'Erro ao carregar configuração do bot',
    flows: 'Erro ao carregar fluxos',
    rules: 'Erro ao carregar regras',
    templates: 'Erro ao carregar templates',
    conversations: 'Erro ao carregar conversas',
  },
  empty: {
    flows: 'Nenhum fluxo encontrado',
    rules: 'Nenhuma regra cadastrada',
    templates: 'Nenhum template cadastrado',
    conversations: 'Nenhuma conversa encontrada',
  },
  action: {
    retry: 'Tentar novamente',
    create: 'Criar',
    back: 'Voltar ao Dashboard',
  },
};
