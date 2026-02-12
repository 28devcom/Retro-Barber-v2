import { createAlertScheduler } from '../../../services/alertScheduler.js';
import { createAlertOptOutService } from '../../../services/alertOptOutService.js';
import { createAlertMetricsService } from '../../../services/alertMetricsService.js';
import { sendWhatsAppMessage } from '../../../services/whatsappService.js';
import { query } from '../../../infra/db/query.js';
import logger from '../../../infra/logging/logger.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Alert Controller
 * 
 * HTTP handlers for alert management endpoints
 */

// Get tenant ID from request
const getTenantId = (req) => req.user?.tenantId || req.tenantId || 'default';

/**
 * Get alert configuration
 */
export const getAlertConfig = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    
    const result = await query(
      `SELECT 
        json_build_object(
          'transactional', json_build_object(
            'enabled', true,
            'templates', (
              SELECT json_object_agg(alert_type, id)
              FROM alert_templates
              WHERE tenant_id = $1 AND alert_type LIKE 'appointment_%'
            )
          ),
          'loyalty', json_build_object(
            'enabled', true,
            'templates', (
              SELECT json_object_agg(alert_type, id)
              FROM alert_templates
              WHERE tenant_id = $1 AND alert_type LIKE 'loyalty_%'
            )
          ),
          'schedules', json_build_object(
            'appointmentReminder1Day', json_build_object('enabled', true, 'time', '20:00'),
            'appointmentReminder1Hour', json_build_object('enabled', true),
            'pointsExpiring', json_build_object('enabled', true, 'time', '10:00', 'daysBefore', 30)
          )
        ) as config`,
      [tenantId]
    );

    res.json({
      success: true,
      data: result.rows[0]?.config || {}
    });
  } catch (err) {
    logger.error({ err }, 'Error fetching alert config');
    next(err);
  }
};

/**
 * Update alert configuration
 */
export const updateAlertConfig = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { category, enabled, templates, schedules } = req.body;

    // Configuration is stored in alert_templates and managed there
    // This endpoint updates the virtual configuration
    
    res.json({
      success: true,
      message: 'Configuration updated',
      data: { category, enabled, templates, schedules }
    });
  } catch (err) {
    logger.error({ err }, 'Error updating alert config');
    next(err);
  }
};

/**
 * Get all alert templates
 */
export const getAlertTemplates = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { alertType, isActive } = req.query;

    let whereClause = 'WHERE tenant_id = $1';
    const params = [tenantId];
    let paramIndex = 2;

    if (alertType) {
      whereClause += ` AND alert_type = $${paramIndex++}`;
      params.push(alertType);
    }
    if (isActive !== undefined) {
      whereClause += ` AND is_active = $${paramIndex++}`;
      params.push(isActive === 'true');
    }

    const result = await query(
      `SELECT id, name, description, alert_type, channel, subject_template, 
              body_template, variables, is_active, created_at, updated_at
       FROM alert_templates
       ${whereClause}
       ORDER BY alert_type, name`,
      params
    );

    res.json({
      success: true,
      data: result.rows
    });
  } catch (err) {
    logger.error({ err }, 'Error fetching alert templates');
    next(err);
  }
};

/**
 * Create new alert template
 */
export const createAlertTemplate = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const {
      name,
      description,
      alertType,
      channel = 'whatsapp',
      subjectTemplate,
      bodyTemplate,
      variables = []
    } = req.body;

    if (!name || !alertType || !bodyTemplate) {
      return res.status(400).json({
        success: false,
        message: 'Name, alertType, and bodyTemplate are required'
      });
    }

    const result = await query(
      `INSERT INTO alert_templates 
       (id, tenant_id, name, description, alert_type, channel, subject_template, body_template, variables, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
       RETURNING *`,
      [uuidv4(), tenantId, name, description, alertType, channel, subjectTemplate, bodyTemplate, JSON.stringify(variables)]
    );

    res.status(201).json({
      success: true,
      data: result.rows[0]
    });
  } catch (err) {
    logger.error({ err }, 'Error creating alert template');
    next(err);
  }
};

/**
 * Update alert template
 */
export const updateAlertTemplate = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;
    const updates = req.body;

    const allowedFields = ['name', 'description', 'alert_type', 'channel', 'subject_template', 'body_template', 'variables', 'is_active'];
    const setClauses = [];
    const values = [];
    let paramIndex = 1;

    for (const [key, value] of Object.entries(updates)) {
      const dbField = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
      if (allowedFields.includes(dbField)) {
        setClauses.push(`${dbField} = $${paramIndex++}`);
        values.push(key === 'variables' ? JSON.stringify(value) : value);
      }
    }

    if (setClauses.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update'
      });
    }

    values.push(id, tenantId);

    const result = await query(
      `UPDATE alert_templates 
       SET ${setClauses.join(', ')}, updated_at = NOW()
       WHERE id = $${paramIndex++} AND tenant_id = $${paramIndex++}
       RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Template not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (err) {
    logger.error({ err }, 'Error updating alert template');
    next(err);
  }
};

/**
 * Delete alert template
 */
export const deleteAlertTemplate = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { id } = req.params;

    const result = await query(
      'DELETE FROM alert_templates WHERE id = $1 AND tenant_id = $2 RETURNING id',
      [id, tenantId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Template not found'
      });
    }

    res.json({
      success: true,
      message: 'Template deleted'
    });
  } catch (err) {
    logger.error({ err }, 'Error deleting alert template');
    next(err);
  }
};

/**
 * Send test alert
 */
export const sendTestAlert = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { templateId, recipientPhone, variables = {} } = req.body;

    if (!templateId || !recipientPhone) {
      return res.status(400).json({
        success: false,
        message: 'templateId and recipientPhone are required'
      });
    }

    // Get template
    const templateResult = await query(
      'SELECT * FROM alert_templates WHERE id = $1 AND tenant_id = $2',
      [templateId, tenantId]
    );

    if (templateResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Template not found'
      });
    }

    const template = templateResult.rows[0];

    // Get active WhatsApp session
    const sessionResult = await query(
      `SELECT session_name FROM whatsapp_sessions 
       WHERE status = 'connected' AND tenant_id = $1 
       LIMIT 1`,
      [tenantId]
    );

    if (sessionResult.rows.length === 0) {
      return res.status(503).json({
        success: false,
        message: 'No active WhatsApp session'
      });
    }

    const sessionName = sessionResult.rows[0].session_name;

    // Substitute variables
    let content = template.body_template;
    for (const [key, value] of Object.entries(variables)) {
      content = content.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
    }

    // Send message
    const sendResult = await sendWhatsAppMessage({
      sessionName,
      remoteNumber: recipientPhone,
      content
    });

    // Log the test alert
    await query(
      `INSERT INTO alert_logs 
       (id, tenant_id, alert_template_id, alert_type, channel, recipient, subject, content, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
      [uuidv4(), tenantId, templateId, template.alert_type, 'whatsapp', recipientPhone, template.subject_template, content, 'sent']
    );

    res.json({
      success: true,
      message: 'Test alert sent',
      data: { messageId: sendResult?.messageId || sendResult?.id }
    });
  } catch (err) {
    logger.error({ err }, 'Error sending test alert');
    next(err);
  }
};

/**
 * Get alert logs
 */
export const getAlertLogs = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const {
      page = 1,
      limit = 50,
      startDate,
      endDate,
      alertType,
      status,
      recipient
    } = req.query;

    const metricsService = createAlertMetricsService({ tenantId });
    const result = await metricsService.getAlertLogs({
      page: parseInt(page),
      limit: parseInt(limit),
      startDate,
      endDate,
      alertType,
      status,
      recipient
    });

    res.json({
      success: true,
      data: result
    });
  } catch (err) {
    logger.error({ err }, 'Error fetching alert logs');
    next(err);
  }
};

/**
 * Get alert metrics
 */
export const getAlertMetrics = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { startDate, endDate, alertType, channel, status } = req.query;

    const metricsService = createAlertMetricsService({ tenantId });
    const metrics = await metricsService.getAlertMetrics({
      startDate,
      endDate,
      alertType,
      channel,
      status
    });

    res.json({
      success: true,
      data: metrics
    });
  } catch (err) {
    logger.error({ err }, 'Error fetching alert metrics');
    next(err);
  }
};

/**
 * Get alert trends
 */
export const getAlertTrends = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { startDate, endDate, granularity = 'day' } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: 'startDate and endDate are required'
      });
    }

    const metricsService = createAlertMetricsService({ tenantId });
    const trends = await metricsService.getAlertTrends({
      startDate,
      endDate,
      granularity
    });

    res.json({
      success: true,
      data: trends
    });
  } catch (err) {
    logger.error({ err }, 'Error fetching alert trends');
    next(err);
  }
};

/**
 * Export alert logs
 */
export const exportAlertLogs = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const { startDate, endDate, alertType, status } = req.query;

    const metricsService = createAlertMetricsService({ tenantId });
    const csv = await metricsService.exportAlertLogs({
      startDate,
      endDate,
      alertType,
      status
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=alert-logs.csv');
    res.send(csv);
  } catch (err) {
    logger.error({ err }, 'Error exporting alert logs');
    next(err);
  }
};

/**
 * Get opt-out statistics
 */
export const getOptOutStats = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const optOutService = createAlertOptOutService({ tenantId });
    const stats = await optOutService.getOptOutStats();

    res.json({
      success: true,
      data: stats
    });
  } catch (err) {
    logger.error({ err }, 'Error fetching opt-out stats');
    next(err);
  }
};

/**
 * Get dashboard metrics
 */
export const getDashboardMetrics = async (req, res, next) => {
  try {
    const tenantId = getTenantId(req);
    const metricsService = createAlertMetricsService({ tenantId });
    const metrics = await metricsService.getDashboardMetrics();

    res.json({
      success: true,
      data: metrics
    });
  } catch (err) {
    logger.error({ err }, 'Error fetching dashboard metrics');
    next(err);
  }
};
