import { query } from '../infra/db/query.js';
import redisClient from '../infra/cache/redisClient.js';
import logger from '../infra/logging/logger.js';
import { sendWhatsAppMessage } from './whatsappService.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Alert Opt-Out Service
 * 
 * Handles client opt-out and opt-in for automated alerts.
 * Supports keywords: PARAR/STOP (opt-out), ATIVAR/START (opt-in)
 */

const OPT_OUT_KEYWORDS = ['parar', 'stop', 'cancelar', 'desativar'];
const OPT_IN_KEYWORDS = ['ativar', 'start', 'receber', 'ativar alertas'];
const PAUSE_OPTIONS = {
  '1 semana': 7,
  '1 semana ': 7,
  '1 week': 7,
  '1 mes': 30,
  '1 mês': 30,
  '1 month': 30,
  '3 meses': 90,
  '3 months': 90,
  'para sempre': -1, // -1 means indefinite
  'forever': -1,
  'always': -1
};

const OPT_OUT_RESPONSE = `Você pode pausar os alertas por:
• 1 semana
• 1 mês  
• 3 meses
• Para sempre

Responda com o período desejado.`;

const OPT_OUT_CONFIRMATION = `✅ Alertas pausados com sucesso!

Você não receberá mais mensagens automáticas até {data_reativacao}.

Para reativar, envie ATIVAR a qualquer momento.`;

const OPT_IN_CONFIRMATION = `✅ Alertas reativados!

Você voltará a receber:
• Lembretes de agendamento
• Notificações de fidelidade
• Atualizações importantes

Obrigado por estar conosco! 💈`;

class AlertOptOutService {
  constructor({ tenantId = 'default' } = {}) {
    this.tenantId = tenantId;
  }

  /**
   * Get active WhatsApp session
   */
  async getActiveWhatsAppSession() {
    try {
      const result = await query(
        `SELECT session_name FROM whatsapp_sessions 
         WHERE status = 'connected' AND tenant_id = $1 
         LIMIT 1`,
        [this.tenantId]
      );
      return result.rows[0]?.session_name || null;
    } catch (err) {
      logger.error({ err }, 'Error fetching WhatsApp session');
      return null;
    }
  }

  /**
   * Send WhatsApp message
   */
  async sendMessage(clientPhone, content) {
    const sessionName = await this.getActiveWhatsAppSession();
    if (!sessionName) {
      logger.warn({ clientPhone }, 'No active WhatsApp session for opt-out response');
      return false;
    }

    try {
      await sendWhatsAppMessage({
        sessionName,
        remoteNumber: clientPhone,
        content
      });
      return true;
    } catch (err) {
      logger.error({ err, clientPhone }, 'Error sending opt-out response');
      return false;
    }
  }

  /**
   * Detect opt-out keyword in message
   */
  detectOptOutKeyword(message) {
    if (!message) return false;
    const normalized = message.toLowerCase().trim();
    return OPT_OUT_KEYWORDS.some(keyword => 
      normalized === keyword || 
      normalized.startsWith(keyword + ' ') ||
      normalized.includes(' ' + keyword + ' ')
    );
  }

  /**
   * Detect opt-in keyword in message
   */
  detectOptInKeyword(message) {
    if (!message) return false;
    const normalized = message.toLowerCase().trim();
    return OPT_IN_KEYWORDS.some(keyword => 
      normalized === keyword || 
      normalized.startsWith(keyword + ' ') ||
      normalized.includes(' ' + keyword + ' ')
    );
  }

  /**
   * Parse pause period from message
   */
  parsePausePeriod(message) {
    if (!message) return null;
    const normalized = message.toLowerCase().trim();
    
    for (const [option, days] of Object.entries(PAUSE_OPTIONS)) {
      if (normalized.includes(option.toLowerCase())) {
        return days;
      }
    }
    return null;
  }

  /**
   * Store pending opt-out in Redis
   */
  async setPendingOptOut(clientPhone) {
    const key = `optout:pending:${this.tenantId}:${clientPhone}`;
    await redisClient.set(key, '1', { EX: 300 }); // 5 minutes expiry
  }

  /**
   * Check if there's a pending opt-out
   */
  async hasPendingOptOut(clientPhone) {
    const key = `optout:pending:${this.tenantId}:${clientPhone}`;
    const exists = await redisClient.get(key);
    return exists !== null;
  }

  /**
   * Clear pending opt-out
   */
  async clearPendingOptOut(clientPhone) {
    const key = `optout:pending:${this.tenantId}:${clientPhone}`;
    await redisClient.del(key);
  }

  /**
   * Get client activation record
   */
  async getClientActivation(clientPhone) {
    try {
      const result = await query(
        `SELECT id, client_name, alerts_paused_until, alerts_opt_out_count 
         FROM client_whatsapp_activation 
         WHERE tenant_id = $1 AND client_phone = $2`,
        [this.tenantId, clientPhone]
      );
      return result.rows[0] || null;
    } catch (err) {
      logger.error({ err, clientPhone }, 'Error fetching client activation');
      return null;
    }
  }

  /**
   * Log opt-out/opt-in action
   */
  async logAction({ clientPhone, actionType, reason = null }) {
    try {
      await query(
        `INSERT INTO alert_logs 
         (id, tenant_id, alert_type, channel, recipient, content, status, metadata, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
        [
          uuidv4(),
          this.tenantId,
          actionType,
          'whatsapp',
          clientPhone,
          actionType === 'opt_out' ? 'Client opted out of alerts' : 'Client opted in to alerts',
          'sent',
          JSON.stringify({ reason })
        ]
      );
    } catch (err) {
      logger.error({ err, clientPhone, actionType }, 'Error logging opt action');
    }
  }

  /**
   * Handle opt-out keyword - send options
   */
  async handleOptOutKeyword(clientPhone, message) {
    if (!this.detectOptOutKeyword(message)) {
      return false;
    }

    logger.info({ clientPhone }, 'Opt-out keyword detected');
    
    await this.setPendingOptOut(clientPhone);
    await this.sendMessage(clientPhone, OPT_OUT_RESPONSE);
    
    return true;
  }

  /**
   * Process pause period selection
   */
  async processPausePeriod(clientPhone, periodMessage) {
    if (!await this.hasPendingOptOut(clientPhone)) {
      return false;
    }

    const days = this.parsePausePeriod(periodMessage);
    if (days === null) {
      // Invalid period, send options again
      await this.sendMessage(clientPhone, 'Período não reconhecido. ' + OPT_OUT_RESPONSE);
      return true;
    }

    let pausedUntil;
    if (days === -1) {
      // Indefinite
      pausedUntil = new Date('2099-12-31');
    } else {
      pausedUntil = new Date();
      pausedUntil.setDate(pausedUntil.getDate() + days);
    }

    const formattedDate = pausedUntil.toLocaleDateString('pt-BR');

    try {
      // Get or create client activation
      const activation = await this.getClientActivation(clientPhone);
      
      if (activation) {
        await query(
          `UPDATE client_whatsapp_activation 
           SET alerts_paused_until = $1, 
               alerts_opt_out_count = alerts_opt_out_count + 1,
               updated_at = NOW()
           WHERE id = $2`,
          [pausedUntil, activation.id]
        );
      } else {
        // Create new record
        await query(
          `INSERT INTO client_whatsapp_activation 
           (id, tenant_id, client_phone, status, alerts_paused_until, alerts_opt_out_count, created_at, updated_at)
           VALUES ($1, $2, $3, 'pending', $4, 1, NOW(), NOW())`,
          [uuidv4(), this.tenantId, clientPhone, pausedUntil]
        );
      }

      await this.clearPendingOptOut(clientPhone);
      
      const confirmationMessage = OPT_OUT_CONFIRMATION.replace('{data_reativacao}', 
        days === -1 ? 'você reativar' : formattedDate
      );
      
      await this.sendMessage(clientPhone, confirmationMessage);
      await this.logAction({ clientPhone, actionType: 'opt_out', reason: `${days} days` });
      
      logger.info({ clientPhone, days, pausedUntil }, 'Client opted out of alerts');
      return true;
    } catch (err) {
      logger.error({ err, clientPhone }, 'Error processing pause period');
      await this.sendMessage(clientPhone, 'Erro ao processar. Por favor, tente novamente.');
      return true;
    }
  }

  /**
   * Handle opt-in keyword
   */
  async handleOptInKeyword(clientPhone, message) {
    if (!this.detectOptInKeyword(message)) {
      return false;
    }

    logger.info({ clientPhone }, 'Opt-in keyword detected');

    try {
      const activation = await this.getClientActivation(clientPhone);
      
      if (activation) {
        await query(
          `UPDATE client_whatsapp_activation 
           SET alerts_paused_until = NULL, 
               updated_at = NOW()
           WHERE id = $1`,
          [activation.id]
        );
      } else {
        // Create new record with active status
        await query(
          `INSERT INTO client_whatsapp_activation 
           (id, tenant_id, client_phone, status, alerts_paused_until, created_at, updated_at)
           VALUES ($1, $2, $3, 'pending', NULL, NOW(), NOW())`,
          [uuidv4(), this.tenantId, clientPhone]
        );
      }

      await this.clearPendingOptOut(clientPhone);
      await this.sendMessage(clientPhone, OPT_IN_CONFIRMATION);
      await this.logAction({ clientPhone, actionType: 'opt_in' });
      
      logger.info({ clientPhone }, 'Client opted in to alerts');
      return true;
    } catch (err) {
      logger.error({ err, clientPhone }, 'Error processing opt-in');
      await this.sendMessage(clientPhone, 'Erro ao processar. Por favor, tente novamente.');
      return true;
    }
  }

  /**
   * Check if client is opted out
   */
  async isClientOptedOut(clientPhone) {
    try {
      const activation = await this.getClientActivation(clientPhone);
      if (!activation || !activation.alerts_paused_until) {
        return false;
      }
      return new Date() < new Date(activation.alerts_paused_until);
    } catch (err) {
      logger.error({ err, clientPhone }, 'Error checking opt-out status');
      return false;
    }
  }

  /**
   * Get opt-out statistics
   */
  async getOptOutStats() {
    try {
      const result = await query(
        `SELECT 
          COUNT(*) as total_opted_out,
          COUNT(CASE WHEN alerts_paused_until > NOW() THEN 1 END) as currently_paused,
          SUM(alerts_opt_out_count) as total_opt_out_actions
         FROM client_whatsapp_activation 
         WHERE tenant_id = $1`,
        [this.tenantId]
      );
      return result.rows[0] || { total_opted_out: 0, currently_paused: 0, total_opt_out_actions: 0 };
    } catch (err) {
      logger.error({ err }, 'Error fetching opt-out stats');
      return { total_opted_out: 0, currently_paused: 0, total_opt_out_actions: 0 };
    }
  }

  /**
   * Main entry point - process message for opt-out/opt-in
   * Returns true if message was handled (should skip AI processing)
   */
  async processMessage(clientPhone, message) {
    // Check for opt-in first (higher priority)
    if (await this.handleOptInKeyword(clientPhone, message)) {
      return true;
    }

    // Check for pending opt-out + period selection
    if (await this.hasPendingOptOut(clientPhone)) {
      if (await this.processPausePeriod(clientPhone, message)) {
        return true;
      }
    }

    // Check for opt-out keyword
    if (await this.handleOptOutKeyword(clientPhone, message)) {
      return true;
    }

    return false;
  }
}

export const createAlertOptOutService = (options = {}) => new AlertOptOutService(options);
export default AlertOptOutService;
