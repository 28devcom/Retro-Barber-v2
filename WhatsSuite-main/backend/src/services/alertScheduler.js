import EventEmitter from 'node:events';
import logger from '../infra/logging/logger.js';
import { ensureRedisConnection } from '../infra/cache/redisClient.js';
import redisClient from '../infra/cache/redisClient.js';
import { createWorkerQueue } from '../infra/queues/workerQueue.js';
import { sendWhatsAppMessage } from './whatsappService.js';
import { query } from '../infra/db/query.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Alert Scheduler Service
 * 
 * Handles scheduled alerts for appointments and loyalty points.
 * Modeled after warmupScheduler.js with similar patterns.
 */

// Redis key patterns
const alertSentKey = (type, clientPhone, date) => `alert:sent:${type}:${clientPhone}:${date}`;
const alertConfigKey = (tenantId) => `alert:config:${tenantId}`;

// Alert types configuration
const ALERT_TYPES = {
  APPOINTMENT_REMINDER_1DAY: 'appointment_reminder_1day',
  APPOINTMENT_REMINDER_1HOUR: 'appointment_reminder_1hour',
  LOYALTY_POINTS_EXPIRING: 'loyalty_points_expiring'
};

export class AlertScheduler extends EventEmitter {
  constructor({
    name = 'alert-scheduler',
    frequencyMs = 60000, // 1 minute default
    concurrency = 3,
    enabledAlertTypes = Object.values(ALERT_TYPES),
    loggerInstance = logger,
    tenantId = 'default'
  } = {}) {
    super();
    this.name = name;
    this.frequencyMs = frequencyMs;
    this.enabledAlertTypes = enabledAlertTypes;
    this.logger = loggerInstance;
    this.tenantId = tenantId;
    this.timer = null;
    this.paused = false;
    this.running = false;
    this.queue = createWorkerQueue({ concurrency, maxQueue: concurrency * 5, name, logger: this.logger });
  }

  ensureTimer() {
    if (!this.timer) {
      this.timer = setInterval(() => this.scheduleCycle(), this.frequencyMs);
    }
  }

  start() {
    this.paused = false;
    this.ensureTimer();
    this.logger.info({ scheduler: this.name, frequencyMs: this.frequencyMs }, 'Alert scheduler started');
    this.emit('started', { name: this.name });
    this.scheduleCycle();
  }

  pause() {
    this.paused = true;
    this.emit('paused', { name: this.name });
    this.logger.info({ scheduler: this.name }, 'Alert scheduler paused');
  }

  resume() {
    this.paused = false;
    this.ensureTimer();
    this.emit('resumed', { name: this.name });
    this.logger.info({ scheduler: this.name }, 'Alert scheduler resumed');
    this.scheduleCycle();
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.emit('stopped', { name: this.name });
    this.logger.info({ scheduler: this.name }, 'Alert scheduler stopped');
  }

  async scheduleCycle() {
    if (this.paused) return;
    try {
      await this.queue.enqueue(() => this.runCycle());
    } catch (err) {
      this.logger.warn({ err, scheduler: this.name }, 'Alert cycle enqueue failed');
    }
  }

  /**
   * Check if alert was already sent (duplicate prevention)
   */
  async wasAlertSent(type, clientPhone, date) {
    await ensureRedisConnection();
    const key = alertSentKey(type, clientPhone, date);
    const exists = await redisClient.get(key);
    return exists !== null;
  }

  /**
   * Mark alert as sent in Redis (with TTL)
   */
  async markAlertSent(type, clientPhone, date, ttlSeconds = 86400) {
    await ensureRedisConnection();
    const key = alertSentKey(type, clientPhone, date);
    await redisClient.set(key, '1', { EX: ttlSeconds });
  }

  /**
   * Check if client has opted out of alerts
   */
  async isClientOptedOut(clientPhone) {
    try {
      const result = await query(
        `SELECT alerts_paused_until FROM client_whatsapp_activation 
         WHERE tenant_id = $1 AND client_phone = $2`,
        [this.tenantId, clientPhone]
      );
      
      if (result.rows.length === 0) return false;
      
      const { alerts_paused_until } = result.rows[0];
      if (!alerts_paused_until) return false;
      
      return new Date() < new Date(alerts_paused_until);
    } catch (err) {
      this.logger.error({ err, clientPhone }, 'Error checking opt-out status');
      return false; // Fail open - send alert if we can't verify
    }
  }

  /**
   * Fetch active WhatsApp session for sending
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
      this.logger.error({ err }, 'Error fetching WhatsApp session');
      return null;
    }
  }

  /**
   * Get alert template by type
   */
  async getAlertTemplate(alertType) {
    try {
      const result = await query(
        `SELECT id, body_template, subject_template, channel, variables 
         FROM alert_templates 
         WHERE tenant_id = $1 AND alert_type = $2 AND is_active = true 
         LIMIT 1`,
        [this.tenantId, alertType]
      );
      return result.rows[0] || null;
    } catch (err) {
      this.logger.error({ err, alertType }, 'Error fetching alert template');
      return null;
    }
  }

  /**
   * Substitute variables in template
   */
  substituteVariables(template, variables) {
    if (!template) return '';
    return template.replace(/\{(\w+)\}/g, (match, key) => {
      return variables[key] !== undefined ? variables[key] : match;
    });
  }

  /**
   * Log alert to database
   */
  async logAlert({
    templateId,
    alertType,
    channel,
    recipient,
    subject,
    content,
    status,
    metadata = {},
    externalId = null
  }) {
    try {
      await query(
        `INSERT INTO alert_logs 
         (id, tenant_id, alert_template_id, alert_type, channel, recipient, subject, content, status, metadata, external_id, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())`,
        [uuidv4(), this.tenantId, templateId, alertType, channel, recipient, subject, content, status, JSON.stringify(metadata), externalId]
      );
    } catch (err) {
      this.logger.error({ err, alertType, recipient }, 'Error logging alert');
    }
  }

  /**
   * Send WhatsApp alert
   */
  async sendWhatsAppAlert({ clientPhone, content, alertType, templateId, variables }) {
    const sessionName = await this.getActiveWhatsAppSession();
    if (!sessionName) {
      this.logger.warn({ clientPhone, alertType }, 'No active WhatsApp session');
      await this.logAlert({
        templateId,
        alertType,
        channel: 'whatsapp',
        recipient: clientPhone,
        content,
        status: 'failed',
        metadata: { error: 'No active WhatsApp session', variables }
      });
      return { success: false, error: 'No active WhatsApp session' };
    }

    try {
      const result = await sendWhatsAppMessage({
        sessionName,
        remoteNumber: clientPhone,
        content
      });

      const externalId = result?.messageId || result?.id || null;

      await this.logAlert({
        templateId,
        alertType,
        channel: 'whatsapp',
        recipient: clientPhone,
        content,
        status: 'sent',
        metadata: { variables },
        externalId
      });

      this.emit('alert_sent', { alertType, clientPhone, externalId });
      return { success: true, externalId };
    } catch (err) {
      this.logger.error({ err, clientPhone, alertType }, 'Error sending WhatsApp alert');
      await this.logAlert({
        templateId,
        alertType,
        channel: 'whatsapp',
        recipient: clientPhone,
        content,
        status: 'failed',
        metadata: { error: err.message, variables }
      });
      return { success: false, error: err.message };
    }
  }

  /**
   * Process 1-day appointment reminders (sent at 20:00)
   */
  async processAppointmentReminders1Day() {
    if (!this.enabledAlertTypes.includes(ALERT_TYPES.APPOINTMENT_REMINDER_1DAY)) return;

    const now = new Date();
    const currentHour = now.getHours();
    
    // Only run at 20:00 (8 PM)
    if (currentHour !== 20) return;

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateStr = tomorrow.toISOString().split('T')[0];

    try {
      const template = await this.getAlertTemplate('appointment_reminder_1day');
      if (!template) {
        this.logger.warn('No template found for appointment_reminder_1day');
        return;
      }

      // Query appointments for tomorrow
      const result = await query(
        `SELECT a.id, a.client_phone, a.client_name, a.date, a.time, a.service_name, u.full_name as barber_name
         FROM appointments a
         JOIN users u ON a.barber_id = u.id
         WHERE a.tenant_id = $1 
           AND a.date = $2 
           AND a.status IN ('confirmed', 'pending')
           AND a.reminder_1day_sent = false`,
        [this.tenantId, dateStr]
      );

      this.logger.info({ count: result.rows.length }, 'Processing 1-day appointment reminders');

      for (const appt of result.rows) {
        // Check duplicate prevention
        if (await this.wasAlertSent(ALERT_TYPES.APPOINTMENT_REMINDER_1DAY, appt.client_phone, dateStr)) {
          continue;
        }

        // Check opt-out
        if (await this.isClientOptedOut(appt.client_phone)) {
          this.logger.info({ clientPhone: appt.client_phone }, 'Client opted out, skipping alert');
          continue;
        }

        const variables = {
          nome: appt.client_name,
          data: appt.date,
          hora: appt.time,
          barbeiro: appt.barber_name,
          servico: appt.service_name
        };

        const content = this.substituteVariables(template.body_template, variables);
        
        const result = await this.sendWhatsAppAlert({
          clientPhone: appt.client_phone,
          content,
          alertType: ALERT_TYPES.APPOINTMENT_REMINDER_1DAY,
          templateId: template.id,
          variables
        });

        if (result.success) {
          await this.markAlertSent(ALERT_TYPES.APPOINTMENT_REMINDER_1DAY, appt.client_phone, dateStr);
          // Mark appointment as reminded
          await query(
            'UPDATE appointments SET reminder_1day_sent = true WHERE id = $1',
            [appt.id]
          );
        }
      }
    } catch (err) {
      this.logger.error({ err }, 'Error processing 1-day appointment reminders');
    }
  }

  /**
   * Process 1-hour appointment reminders
   */
  async processAppointmentReminders1Hour() {
    if (!this.enabledAlertTypes.includes(ALERT_TYPES.APPOINTMENT_REMINDER_1HOUR)) return;

    const now = new Date();
    const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);
    const dateStr = oneHourFromNow.toISOString().split('T')[0];
    const timeStr = oneHourFromNow.toTimeString().slice(0, 5); // HH:MM

    try {
      const template = await this.getAlertTemplate('appointment_reminder_1hour');
      if (!template) {
        this.logger.warn('No template found for appointment_reminder_1hour');
        return;
      }

      // Query appointments in 1 hour
      const result = await query(
        `SELECT a.id, a.client_phone, a.client_name, a.date, a.time, a.service_name, u.full_name as barber_name
         FROM appointments a
         JOIN users u ON a.barber_id = u.id
         WHERE a.tenant_id = $1 
           AND a.date = $2 
           AND a.time BETWEEN $3 AND $4
           AND a.status IN ('confirmed', 'pending')
           AND a.reminder_1hour_sent = false`,
        [this.tenantId, dateStr, timeStr, `${parseInt(timeStr.split(':')[0]) + 1}:00`]
      );

      this.logger.info({ count: result.rows.length }, 'Processing 1-hour appointment reminders');

      for (const appt of result.rows) {
        // Check duplicate prevention
        const alertKey = `${appt.id}-${dateStr}-${appt.time}`;
        if (await this.wasAlertSent(ALERT_TYPES.APPOINTMENT_REMINDER_1HOUR, appt.client_phone, alertKey)) {
          continue;
        }

        // Check opt-out
        if (await this.isClientOptedOut(appt.client_phone)) {
          continue;
        }

        const variables = {
          nome: appt.client_name,
          data: appt.date,
          hora: appt.time,
          barbeiro: appt.barber_name,
          servico: appt.service_name
        };

        const content = this.substituteVariables(template.body_template, variables);
        
        const result = await this.sendWhatsAppAlert({
          clientPhone: appt.client_phone,
          content,
          alertType: ALERT_TYPES.APPOINTMENT_REMINDER_1HOUR,
          templateId: template.id,
          variables
        });

        if (result.success) {
          await this.markAlertSent(ALERT_TYPES.APPOINTMENT_REMINDER_1HOUR, appt.client_phone, alertKey);
          // Mark appointment as reminded
          await query(
            'UPDATE appointments SET reminder_1hour_sent = true WHERE id = $1',
            [appt.id]
          );
        }
      }
    } catch (err) {
      this.logger.error({ err }, 'Error processing 1-hour appointment reminders');
    }
  }

  /**
   * Process loyalty points expiring alerts (sent at 10:00)
   */
  async processLoyaltyPointsExpiring() {
    if (!this.enabledAlertTypes.includes(ALERT_TYPES.LOYALTY_POINTS_EXPIRING)) return;

    const now = new Date();
    const currentHour = now.getHours();
    
    // Only run at 10:00 AM
    if (currentHour !== 10) return;

    const thirtyDaysFromNow = new Date(now);
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    const expiryDateStr = thirtyDaysFromNow.toISOString().split('T')[0];

    try {
      const template = await this.getAlertTemplate('loyalty_points_expiring');
      if (!template) {
        this.logger.warn('No template found for loyalty_points_expiring');
        return;
      }

      // Query loyalty points expiring in 30 days
      const result = await query(
        `SELECT lp.id, lp.client_phone, lp.client_name, lp.points, lp.level, lp.points_expiry_date
         FROM loyalty_points lp
         WHERE lp.tenant_id = $1 
           AND lp.points > 0
           AND lp.points_expiry_date <= $2
           AND lp.points_expiry_date > NOW()
           AND lp.expiring_alert_sent = false`,
        [this.tenantId, expiryDateStr]
      );

      this.logger.info({ count: result.rows.length }, 'Processing loyalty points expiring alerts');

      for (const record of result.rows) {
        // Check duplicate prevention
        if (await this.wasAlertSent(ALERT_TYPES.LOYALTY_POINTS_EXPIRING, record.client_phone, expiryDateStr)) {
          continue;
        }

        // Check opt-out
        if (await this.isClientOptedOut(record.client_phone)) {
          continue;
        }

        const variables = {
          nome: record.client_name,
          pontos: record.points,
          nivel: record.level,
          data_expiracao: record.points_expiry_date
        };

        const content = this.substituteVariables(template.body_template, variables);
        
        const result = await this.sendWhatsAppAlert({
          clientPhone: record.client_phone,
          content,
          alertType: ALERT_TYPES.LOYALTY_POINTS_EXPIRING,
          templateId: template.id,
          variables
        });

        if (result.success) {
          await this.markAlertSent(ALERT_TYPES.LOYALTY_POINTS_EXPIRING, record.client_phone, expiryDateStr);
          // Mark as alerted
          await query(
            'UPDATE loyalty_points SET expiring_alert_sent = true WHERE id = $1',
            [record.id]
          );
        }
      }
    } catch (err) {
      this.logger.error({ err }, 'Error processing loyalty points expiring alerts');
    }
  }

  /**
   * Main run cycle
   */
  async runCycle() {
    if (this.running) {
      this.logger.debug({ scheduler: this.name }, 'Alert cycle skipped (already running)');
      return;
    }
    this.running = true;
    const startedAt = Date.now();

    try {
      this.logger.info({ scheduler: this.name }, 'Starting alert cycle');

      // Process each alert type
      await this.processAppointmentReminders1Day();
      await this.processAppointmentReminders1Hour();
      await this.processLoyaltyPointsExpiring();

      this.emit('cycle_complete', {
        scheduler: this.name,
        durationMs: Date.now() - startedAt
      });

      this.logger.info({ scheduler: this.name, durationMs: Date.now() - startedAt }, 'Alert cycle complete');
    } catch (err) {
      this.logger.error({ err, scheduler: this.name }, 'Alert cycle failed');
      this.emit('cycle_failed', { scheduler: this.name, err });
    } finally {
      this.running = false;
    }
  }
}

export const createAlertScheduler = (options = {}) => new AlertScheduler(options);

export default createAlertScheduler;
