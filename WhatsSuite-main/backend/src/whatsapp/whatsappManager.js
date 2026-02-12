// Lógica WhatsApp eliminada — será reemplazada por nueva arquitectura persistente en PostgreSQL
// Stub de manager sin conexiones ni listeners activos.
import logger from '../infra/logging/logger.js';
import { ConnectionStatus, initialState } from './connectionState.js';

class WhatsAppManager {
  constructor() {
    this.state = { ...initialState, qr: null };
    this.connectionId = null;
  }

  getStatus() {
    return { ...this.state };
  }

  async start(connectionId) {
    this.connectionId = connectionId || null;
    this.state = {
      status: ConnectionStatus.DISABLED,
      lastError: null,
      details: 'WhatsApp module disabled during rebuild',
      qr: null
    };
    return this.getStatus();
  }

  async stop() {
    this.connectionId = null;
    this.state = { ...initialState, qr: null };
    return this.getStatus();
  }
}

const manager = new WhatsAppManager();

/**
 * Send a WhatsApp message
 * Stub implementation - will be replaced when WhatsApp module is rebuilt
 */
export const sendWhatsAppMessage = async ({ sessionName, to, text, media = null }) => {
  // TODO: Implement actual WhatsApp message sending when module is rebuilt
  logger.info({ sessionName, to, hasMedia: !!media, textLength: text?.length }, 'WhatsApp message send requested (stub)');
  
  // For now, just return a mock success
  return {
    messageId: `stub-${Date.now()}`,
    status: 'sent',
    timestamp: new Date().toISOString(),
  };
};

export default manager;
