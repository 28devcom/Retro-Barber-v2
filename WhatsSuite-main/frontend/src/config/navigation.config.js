import DashboardIcon from '@mui/icons-material/Dashboard';
import ChatIcon from '@mui/icons-material/Chat';
import BoltIcon from '@mui/icons-material/Bolt';
import LinkIcon from '@mui/icons-material/Link';
import PeopleIcon from '@mui/icons-material/People';
import SettingsIcon from '@mui/icons-material/Settings';
import QueueIcon from '@mui/icons-material/Queue';
import QuickreplyIcon from '@mui/icons-material/Quickreply';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';

// Estrutura agrupada para o sidebar; cada seção define sua ordenação interna.
export const navigationSections = [
  {
    title: 'Operação',
    items: [
      { label: 'Painel', path: '/status', icon: DashboardIcon, roles: ['ADMIN', 'SUPERVISOR'], order: 1 },
      { label: 'Conversas', path: '/chat', icon: ChatIcon, roles: ['ADMIN', 'SUPERVISOR', 'AGENTE'], order: 2 },
      { label: 'Broadcast', path: '/broadcast', icon: BoltIcon, roles: ['ADMIN', 'SUPERVISOR'], order: 3 },
      { label: 'Respostas Rápidas', path: '/quick-replies', icon: QuickreplyIcon, roles: ['ADMIN', 'SUPERVISOR'], order: 4 },
      { label: 'Warmup', path: '/warmup', icon: LocalFireDepartmentIcon, roles: ['ADMIN', 'SUPERVISOR'], order: 5 }
    ]
  },
  {
    title: 'Administração',
    items: [
      { label: 'Conexões WhatsApp', path: '/whatsapp', icon: LinkIcon, roles: ['ADMIN', 'SUPERVISOR'], order: 1 },
      { label: 'Filas', path: '/queues', icon: QueueIcon, roles: ['ADMIN', 'SUPERVISOR'], order: 2 },
      { label: 'Usuários', path: '/users', icon: PeopleIcon, roles: ['ADMIN'], order: 3 },
      { label: 'Configurações', path: '/settings', icon: SettingsIcon, roles: ['ADMIN'], order: 4 }
    ]
  }
];

export const filterSectionsByRole = (sections, role) =>
  sections
    .map((section) => ({
      ...section,
      items: section.items
        .filter((item) => item.roles.includes(role))
        .sort((a, b) => (a.order || 0) - (b.order || 0))
    }))
    .filter((section) => section.items.length);
