// Socket.IO client wrapper
// Para habilitar atualizações em tempo real, instale: npm install socket.io-client

let sharedSocket = null;
let sharedToken = null;

const buildBase = () => {
  const base = typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL 
    ? import.meta.env.VITE_API_BASE_URL 
    : (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173');
  return base.replace(/\/$/, '');
};

const dispatchAuthError = (reason = 'socket_auth_error') => {
  try {
    const evt = new CustomEvent('socket-auth-error', { detail: { reason } });
    window.dispatchEvent(evt);
  } catch (_) {
    // no-op
  }
};

// Mock socket para quando socket.io-client não está disponível
const createMockSocket = () => ({
  connected: false,
  on: () => {},
  off: () => {},
  emit: () => {},
  disconnect: () => {},
});

export const getEventsSocket = async (token) => {
  if (!token) return createMockSocket();

  // Reuse existing socket if token matches and still connected/connecting
  if (sharedSocket && sharedToken === token) {
    return sharedSocket;
  }

  if (sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
  }

  // Verificar se socket.io-client está disponível globalmente (window)
  // Isso requer que o socket.io-client seja carregado via CDN ou script tag
  const io = typeof window !== 'undefined' ? window.io : null;
  
  if (!io) {
    // Silenciosamente retornar mock socket - não logar warning para não poluir console
    return createMockSocket();
  }

  try {
    sharedToken = token;
    sharedSocket = io(`${buildBase()}/events`, {
      path: '/socket.io',
      auth: { token },
      query: { token },
      transports: ['websocket', 'polling'],
      upgrade: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000
    });

    sharedSocket.on('connect_error', (err) => {
      const msg = err?.message || err?.data || '';
      if (/jwt expired|no autorizado|unauthorized/i.test(String(msg))) {
        dispatchAuthError('token_expired');
      }
    });

    return sharedSocket;
  } catch (err) {
    console.error('[Socket] Erro ao criar conexão:', err);
    return createMockSocket();
  }
};

export const disconnectEventsSocket = () => {
  if (sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
    sharedToken = null;
  }
};

export default getEventsSocket;
