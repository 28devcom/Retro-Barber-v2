import { AppError } from '../shared/errors.js';
import pool from '../infra/db/postgres.js';
import logger from '../infra/logging/logger.js';
import { sendWhatsAppMessage } from './whatsappService.js';
import env from '../config/env.js';

// FRONTEND_URL for activation links
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// Activation expiry in days
const ACTIVATION_EXPIRY_DAYS = 7;

// ============================================
// Client Activation Service
// Handles WhatsApp opt-in/opt-out and client activation workflows
// ============================================

// Mappers
const mapActivation = (row) => ({
  id: row.id,
  tenantId: row.tenant_id,
  clientPhone: row.client_phone,
  clientName: row.client_name,
  status: row.status,
  invitationMessage: row.invitation_message,
  activationCode: row.activation_code,
  invitationSentAt: row.invitation_sent_at,
  respondedAt: row.responded_at,
  activatedAt: row.activated_at,
  expiresAt: row.expires_at,
  conversationId: row.conversation_id,
  source: row.source,
  metadata: row.metadata || {},
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapWaitlistEntry = (row) => ({
  id: row.id,
  tenantId: row.tenant_id,
  clientPhone: row.client_phone,
  clientName: row.client_name,
  preferredService: row.preferred_service,
  preferredBarberId: row.preferred_barber_id,
  preferredDate: row.preferred_date,
  preferredTimeStart: row.preferred_time_start,
  preferredTimeEnd: row.preferred_time_end,
  urgency: row.urgency,
  notes: row.notes,
  status: row.status,
  notificationCount: row.notification_count,
  lastNotifiedAt: row.last_notified_at,
  convertedToAppointmentId: row.converted_to_appointment_id,
  conversationId: row.conversation_id,
  metadata: row.metadata || {},
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapAlertTemplate = (row) => ({
  id: row.id,
  tenantId: row.tenant_id,
  name: row.name,
  description: row.description,
  alertType: row.alert_type,
  channel: row.channel,
  subjectTemplate: row.subject_template,
  bodyTemplate: row.body_template,
  variables: row.variables || [],
  isActive: row.is_active,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapAlertLog = (row) => ({
  id: row.id,
  tenantId: row.tenant_id,
  alertTemplateId: row.alert_template_id,
  alertType: row.alert_type,
  channel: row.channel,
  recipient: row.recipient,
  subject: row.subject,
  content: row.content,
  status: row.status,
  sentAt: row.sent_at,
  deliveredAt: row.delivered_at,
  readAt: row.read_at,
  failedAt: row.failed_at,
  failureReason: row.failure_reason,
  metadata: row.metadata || {},
  relatedConversationId: row.related_conversation_id,
  relatedMessageId: row.related_message_id,
  createdAt: row.created_at,
});

// Activation Code Generator
const generateActivationCode = () => {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
};

// ============================================
// Client WhatsApp Activation Methods
// ============================================

export const getActivationByPhone = async (tenantId, clientPhone) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  const { rows } = await pool.query(
    'SELECT * FROM client_whatsapp_activation WHERE tenant_id = $1 AND client_phone = $2 LIMIT 1',
    [tenantId, clientPhone]
  );
  return rows[0] ? mapActivation(rows[0]) : null;
};

export const getActivationById = async (tenantId, activationId) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  const { rows } = await pool.query(
    'SELECT * FROM client_whatsapp_activation WHERE tenant_id = $1 AND id = $2 LIMIT 1',
    [tenantId, activationId]
  );
  return rows[0] ? mapActivation(rows[0]) : null;
};

export const getActivationByCode = async (activationCode, tenantId = null) => {
  if (!activationCode) throw new AppError('Código de ativação requerido', 400);
  
  let query = 'SELECT * FROM client_whatsapp_activation WHERE activation_code = $1';
  const params = [activationCode];
  
  if (tenantId) {
    query += ' AND tenant_id = $2';
    params.push(tenantId);
  }
  
  query += ' LIMIT 1';
  
  const { rows } = await pool.query(query, params);
  return rows[0] ? mapActivation(rows[0]) : null;
};

export const verifyActivationToken = async (activationCode, tenantId = null) => {
  const activation = await getActivationByCode(activationCode, tenantId);
  
  if (!activation) {
    return { valid: false, reason: 'Código de ativação não encontrado' };
  }
  
  // Check if already activated
  if (activation.status === 'activated') {
    return { valid: false, reason: 'Código já foi ativado anteriormente', activation };
  }
  
  // Check if expired
  if (activation.expiresAt && new Date(activation.expiresAt) < new Date()) {
    return { valid: false, reason: 'Código de ativação expirado', activation };
  }
  
  return { valid: true, activation };
};

export const finalizeActivation = async (activationCode, tenantId = null) => {
  // First verify the token
  const verification = await verifyActivationToken(activationCode, tenantId);
  
  if (!verification.valid) {
    throw new AppError(verification.reason, 400);
  }
  
  const activation = verification.activation;
  const resolvedTenantId = tenantId || activation.tenantId;
  
  // Update status to activated
  const { rows } = await pool.query(
    `UPDATE client_whatsapp_activation 
     SET status = 'activated', activated_at = NOW(), responded_at = NOW(), updated_at = NOW()
     WHERE tenant_id = $1 AND id = $2
     RETURNING *`,
    [resolvedTenantId, activation.id]
  );
  
  logger.info({ tenantId: resolvedTenantId, activationId: activation.id, clientPhone: activation.clientPhone }, 'Client activation finalized');
  return { activated: true, activation: mapActivation(rows[0]) };
};

export const listActivations = async (tenantId, filters = {}) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const { status, source, limit = 50, offset = 0 } = filters;
  let query = 'SELECT * FROM client_whatsapp_activation WHERE tenant_id = $1';
  const params = [tenantId];
  let paramIndex = 1;

  if (status) {
    paramIndex++;
    query += ` AND status = $${paramIndex}`;
    params.push(status);
  }

  if (source) {
    paramIndex++;
    query += ` AND source = $${paramIndex}`;
    params.push(source);
  }

  query += ' ORDER BY created_at DESC';
  paramIndex++;
  query += ` LIMIT $${paramIndex}`;
  params.push(limit);
  paramIndex++;
  query += ` OFFSET $${paramIndex}`;
  params.push(offset);

  const { rows } = await pool.query(query, params);
  return rows.map(mapActivation);
};

export const createActivation = async (tenantId, data) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const {
    clientPhone,
    clientName = null,
    invitationMessage = 'Olá! Bem-vindo à nossa barbearia. Responda SIM para ativar nosso assistente virtual e agendar seus horários de forma rápida e fácil.',
    source = 'manual',
    metadata = {},
  } = data;

  // Generate unique activation code
  let activationCode = generateActivationCode();
  let isUnique = false;
  let attempts = 0;
  const maxAttempts = 10;

  while (!isUnique && attempts < maxAttempts) {
    const { rows } = await pool.query(
      'SELECT 1 FROM client_whatsapp_activation WHERE tenant_id = $1 AND activation_code = $2 LIMIT 1',
      [tenantId, activationCode]
    );
    if (rows.length === 0) {
      isUnique = true;
    } else {
      activationCode = generateActivationCode();
      attempts++;
    }
  }

  if (!isUnique) {
    throw new AppError('Não foi possível gerar um código de ativação único', 500);
  }

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + ACTIVATION_EXPIRY_DAYS);

  const { rows } = await pool.query(
    `INSERT INTO client_whatsapp_activation (
      tenant_id, client_phone, client_name, invitation_message, activation_code, source, metadata, status, expires_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8)
    ON CONFLICT (tenant_id, client_phone) DO UPDATE SET
      client_name = EXCLUDED.client_name,
      invitation_message = EXCLUDED.invitation_message,
      activation_code = EXCLUDED.activation_code,
      source = EXCLUDED.source,
      metadata = EXCLUDED.metadata,
      status = 'pending',
      invitation_sent_at = NULL,
      responded_at = NULL,
      expires_at = EXCLUDED.expires_at,
      updated_at = NOW()
    RETURNING *`,
    [tenantId, clientPhone, clientName, invitationMessage, activationCode, source, metadata, expiresAt]
  );

  logger.info({ tenantId, activationId: rows[0]?.id, clientPhone, source }, 'Client activation record created');
  return mapActivation(rows[0]);
};

export const sendInvitation = async (tenantId, activationId, options = {}) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const activation = await getActivationById(tenantId, activationId);
  if (!activation) {
    throw new AppError('Registro de ativação não encontrado', 404);
  }

  // Check if activation has expired
  if (activation.expiresAt && new Date(activation.expiresAt) < new Date()) {
    throw new AppError('Código de ativação expirado', 410);
  }

  const { customMessage, sessionName } = options;
  
  // Build activation link
  const activationLink = `${FRONTEND_URL}/activate/${activation.activationCode}`;
  
  // Build message with link
  const messageToSend = customMessage || 
    `Olá${activation.clientName ? ' ' + activation.clientName : ''}! 👋\n\n` +
    `Bem-vindo à nossa barbearia! Para ativar seu assistente virtual e agendar horários de forma rápida, ` +
    `clique no link abaixo:\n\n${activationLink}\n\n` +
    `Este link expira em ${ACTIVATION_EXPIRY_DAYS} dias.\n\n` +
    `Ou responda SIM para ativar.`;

  // Send WhatsApp message
  let whatsappSession = sessionName;
  if (!whatsappSession) {
    // Get default session for tenant
    const { rows: sessions } = await pool.query(
      'SELECT session_name FROM whatsapp_sessions WHERE tenant_id = $1 AND status = $2 LIMIT 1',
      [tenantId, 'connected']
    );
    if (sessions.length > 0) {
      whatsappSession = sessions[0].session_name;
    }
  }

  if (!whatsappSession) {
    throw new AppError('Nenhuma sessão WhatsApp disponível para enviar o convite', 503);
  }

  await sendWhatsAppMessage({
    sessionName: whatsappSession,
    remoteNumber: activation.clientPhone,
    content: messageToSend,
  });

  // Update status to sent
  const { rows } = await pool.query(
    `UPDATE client_whatsapp_activation 
     SET status = 'sent', invitation_sent_at = NOW(), updated_at = NOW()
     WHERE tenant_id = $1 AND id = $2
     RETURNING *`,
    [tenantId, activationId]
  );

  logger.info({ tenantId, activationId, clientPhone: activation.clientPhone, activationLink }, 'Activation invitation sent via WhatsApp');
  return mapActivation(rows[0]);
};

export const processActivationResponse = async (tenantId, clientPhone, response) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const activation = await getActivationByPhone(tenantId, clientPhone);
  if (!activation) {
    throw new AppError('Registro de ativação não encontrado', 404);
  }

  // Check if already activated
  if (activation.status === 'activated') {
    return { activated: false, reason: 'already_activated', activation };
  }

  // Check if expired
  if (activation.expiresAt && new Date(activation.expiresAt) < new Date()) {
    return { activated: false, reason: 'expired', activation };
  }

  const normalizedResponse = response.trim().toUpperCase();
  const isPositiveResponse = ['SIM', 'YES', 'S', 'Y', '1', activation.activationCode].includes(normalizedResponse);

  if (isPositiveResponse) {
    const { rows } = await pool.query(
      `UPDATE client_whatsapp_activation 
       SET status = 'activated', activated_at = NOW(), responded_at = NOW(), updated_at = NOW()
       WHERE tenant_id = $1 AND id = $2
       RETURNING *`,
      [tenantId, activation.id]
    );

    logger.info({ tenantId, activationId: activation.id, clientPhone }, 'Client activated successfully');
    return { activated: true, activation: mapActivation(rows[0]) };
  } else {
    // Record the response but don't activate
    await pool.query(
      `UPDATE client_whatsapp_activation 
       SET responded_at = NOW(), updated_at = NOW()
       WHERE tenant_id = $1 AND id = $2`,
      [tenantId, activation.id]
    );

    return { activated: false, activation };
  }
};

export const deactivateClient = async (tenantId, clientPhone) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const { rows } = await pool.query(
    `UPDATE client_whatsapp_activation 
     SET status = 'expired', updated_at = NOW()
     WHERE tenant_id = $1 AND client_phone = $2 AND status = 'activated'
     RETURNING *`,
    [tenantId, clientPhone]
  );

  if (rows.length === 0) {
    throw new AppError('Cliente ativo não encontrado', 404);
  }

  logger.info({ tenantId, clientPhone }, 'Client deactivated');
  return mapActivation(rows[0]);
};

export const linkConversationToActivation = async (tenantId, activationId, conversationId) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const { rows } = await pool.query(
    `UPDATE client_whatsapp_activation 
     SET conversation_id = $1, updated_at = NOW()
     WHERE tenant_id = $2 AND id = $3
     RETURNING *`,
    [conversationId, tenantId, activationId]
  );

  if (rows.length === 0) {
    throw new AppError('Registro de ativação não encontrado', 404);
  }

  return mapActivation(rows[0]);
};

// ============================================
// Waitlist Methods
// ============================================

export const getWaitlistEntryById = async (tenantId, entryId) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  const { rows } = await pool.query(
    'SELECT * FROM waitlist_entries WHERE tenant_id = $1 AND id = $2 LIMIT 1',
    [tenantId, entryId]
  );
  return rows[0] ? mapWaitlistEntry(rows[0]) : null;
};

export const listWaitlistEntries = async (tenantId, filters = {}) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const { status, urgency, preferredDate, limit = 50, offset = 0 } = filters;
  let query = 'SELECT * FROM waitlist_entries WHERE tenant_id = $1';
  const params = [tenantId];
  let paramIndex = 1;

  if (status) {
    paramIndex++;
    query += ` AND status = $${paramIndex}`;
    params.push(status);
  }

  if (urgency) {
    paramIndex++;
    query += ` AND urgency = $${paramIndex}`;
    params.push(urgency);
  }

  if (preferredDate) {
    paramIndex++;
    query += ` AND preferred_date = $${paramIndex}`;
    params.push(preferredDate);
  }

  query += ' ORDER BY 
    CASE urgency WHEN \'high\' THEN 1 WHEN \'normal\' THEN 2 ELSE 3 END,
    created_at ASC';
  paramIndex++;
  query += ` LIMIT $${paramIndex}`;
  params.push(limit);
  paramIndex++;
  query += ` OFFSET $${paramIndex}`;
  params.push(offset);

  const { rows } = await pool.query(query, params);
  return rows.map(mapWaitlistEntry);
};

export const createWaitlistEntry = async (tenantId, data) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const {
    clientPhone,
    clientName = null,
    preferredService = null,
    preferredBarberId = null,
    preferredDate = null,
    preferredTimeStart = null,
    preferredTimeEnd = null,
    urgency = 'normal',
    notes = null,
    conversationId = null,
    metadata = {},
  } = data;

  const { rows } = await pool.query(
    `INSERT INTO waitlist_entries (
      tenant_id, client_phone, client_name, preferred_service, preferred_barber_id,
      preferred_date, preferred_time_start, preferred_time_end, urgency, notes,
      conversation_id, metadata, status
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'waiting') RETURNING *`,
    [
      tenantId, clientPhone, clientName, preferredService, preferredBarberId,
      preferredDate, preferredTimeStart, preferredTimeEnd, urgency, notes,
      conversationId, metadata,
    ]
  );

  logger.info({ tenantId, entryId: rows[0]?.id, clientPhone }, 'Waitlist entry created');
  return mapWaitlistEntry(rows[0]);
};

export const updateWaitlistEntry = async (tenantId, entryId, updates) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const allowedFields = [
    'client_phone', 'client_name', 'preferred_service', 'preferred_barber_id',
    'preferred_date', 'preferred_time_start', 'preferred_time_end', 'urgency',
    'notes', 'status', 'notification_count', 'last_notified_at',
    'converted_to_appointment_id', 'conversation_id', 'metadata'
  ];
  
  const setClauses = [];
  const values = [];
  let paramIndex = 0;

  for (const [key, value] of Object.entries(updates)) {
    const dbField = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
    if (allowedFields.includes(dbField)) {
      paramIndex++;
      setClauses.push(`${dbField} = $${paramIndex}`);
      values.push(value);
    }
  }

  if (setClauses.length === 0) {
    return getWaitlistEntryById(tenantId, entryId);
  }

  paramIndex++;
  values.push(tenantId);
  paramIndex++;
  values.push(entryId);

  const query = `
    UPDATE waitlist_entries 
    SET ${setClauses.join(', ')}, updated_at = NOW()
    WHERE tenant_id = $${paramIndex - 1} AND id = $${paramIndex}
    RETURNING *`;

  const { rows } = await pool.query(query, values);
  
  if (rows.length === 0) {
    throw new AppError('Entrada da lista de espera não encontrada', 404);
  }

  return mapWaitlistEntry(rows[0]);
};

export const notifyWaitlistEntry = async (tenantId, entryId, notificationMessage) => {
  const entry = await getWaitlistEntryById(tenantId, entryId);
  if (!entry) {
    throw new AppError('Entrada da lista de espera não encontrada', 404);
  }

  // TODO: Integrate with WhatsApp/notification service
  // await whatsappService.sendMessage(entry.clientPhone, notificationMessage);

  const updated = await updateWaitlistEntry(tenantId, entryId, {
    notificationCount: entry.notificationCount + 1,
    lastNotifiedAt: new Date().toISOString(),
    status: entry.status === 'waiting' ? 'notified' : entry.status,
  });

  logger.info({ tenantId, entryId, clientPhone: entry.clientPhone }, 'Waitlist entry notified');
  return updated;
};

export const convertWaitlistEntry = async (tenantId, entryId, appointmentId) => {
  const updated = await updateWaitlistEntry(tenantId, entryId, {
    status: 'converted',
    convertedToAppointmentId: appointmentId,
  });

  logger.info({ tenantId, entryId, appointmentId }, 'Waitlist entry converted to appointment');
  return updated;
};

export const cancelWaitlistEntry = async (tenantId, entryId) => {
  const updated = await updateWaitlistEntry(tenantId, entryId, {
    status: 'cancelled',
  });

  logger.info({ tenantId, entryId }, 'Waitlist entry cancelled');
  return updated;
};

// ============================================
// Alert Template Methods
// ============================================

export const getAlertTemplateById = async (tenantId, templateId) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  const { rows } = await pool.query(
    'SELECT * FROM alert_templates WHERE tenant_id = $1 AND id = $2 LIMIT 1',
    [tenantId, templateId]
  );
  return rows[0] ? mapAlertTemplate(rows[0]) : null;
};

export const listAlertTemplates = async (tenantId, filters = {}) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const { alertType, isActive = true } = filters;
  let query = 'SELECT * FROM alert_templates WHERE tenant_id = $1';
  const params = [tenantId];
  let paramIndex = 1;

  if (alertType) {
    paramIndex++;
    query += ` AND alert_type = $${paramIndex}`;
    params.push(alertType);
  }

  if (isActive !== undefined) {
    paramIndex++;
    query += ` AND is_active = $${paramIndex}`;
    params.push(isActive);
  }

  query += ' ORDER BY alert_type, name';

  const { rows } = await pool.query(query, params);
  return rows.map(mapAlertTemplate);
};

export const createAlertTemplate = async (tenantId, data) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const {
    name,
    description = null,
    alertType,
    channel = 'whatsapp',
    subjectTemplate = null,
    bodyTemplate,
    variables = [],
    isActive = true,
  } = data;

  const { rows } = await pool.query(
    `INSERT INTO alert_templates (
      tenant_id, name, description, alert_type, channel, subject_template,
      body_template, variables, is_active
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
    [tenantId, name, description, alertType, channel, subjectTemplate, bodyTemplate, variables, isActive]
  );

  logger.info({ tenantId, templateId: rows[0]?.id, name }, 'Alert template created');
  return mapAlertTemplate(rows[0]);
};

export const updateAlertTemplate = async (tenantId, templateId, updates) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const allowedFields = [
    'name', 'description', 'alert_type', 'channel', 'subject_template',
    'body_template', 'variables', 'is_active'
  ];
  
  const setClauses = [];
  const values = [];
  let paramIndex = 0;

  for (const [key, value] of Object.entries(updates)) {
    const dbField = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
    if (allowedFields.includes(dbField)) {
      paramIndex++;
      setClauses.push(`${dbField} = $${paramIndex}`);
      values.push(value);
    }
  }

  if (setClauses.length === 0) {
    return getAlertTemplateById(tenantId, templateId);
  }

  paramIndex++;
  values.push(tenantId);
  paramIndex++;
  values.push(templateId);

  const query = `
    UPDATE alert_templates 
    SET ${setClauses.join(', ')}, updated_at = NOW()
    WHERE tenant_id = $${paramIndex - 1} AND id = $${paramIndex}
    RETURNING *`;

  const { rows } = await pool.query(query, values);
  
  if (rows.length === 0) {
    throw new AppError('Template de alerta não encontrado', 404);
  }

  return mapAlertTemplate(rows[0]);
};

export const deleteAlertTemplate = async (tenantId, templateId) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const { rowCount } = await pool.query(
    'DELETE FROM alert_templates WHERE tenant_id = $1 AND id = $2',
    [tenantId, templateId]
  );
  
  if (rowCount === 0) {
    throw new AppError('Template de alerta não encontrado', 404);
  }

  logger.info({ tenantId, templateId }, 'Alert template deleted');
  return true;
};

// ============================================
// Alert Log Methods
// ============================================

export const createAlertLog = async (tenantId, data) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const {
    alertTemplateId = null,
    alertType,
    channel,
    recipient,
    subject = null,
    content,
    status = 'pending',
    metadata = {},
    relatedConversationId = null,
    relatedMessageId = null,
  } = data;

  const { rows } = await pool.query(
    `INSERT INTO alert_logs (
      tenant_id, alert_template_id, alert_type, channel, recipient, subject,
      content, status, metadata, related_conversation_id, related_message_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
    [
      tenantId, alertTemplateId, alertType, channel, recipient, subject,
      content, status, metadata, relatedConversationId, relatedMessageId,
    ]
  );

  return mapAlertLog(rows[0]);
};

export const updateAlertStatus = async (tenantId, alertId, status, data = {}) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const fieldMap = {
    sent: 'sent_at',
    delivered: 'delivered_at',
    read: 'read_at',
    failed: 'failed_at',
  };
  
  const updates = [`status = '${status}'`];
  
  if (fieldMap[status]) {
    updates.push(`${fieldMap[status]} = NOW()`);
  }
  
  if (status === 'failed' && data.failureReason) {
    updates.push(`failure_reason = '${data.failureReason}'`);
  }

  const query = `
    UPDATE alert_logs 
    SET ${updates.join(', ')}
    WHERE tenant_id = $1 AND id = $2
    RETURNING *`;

  const { rows } = await pool.query(query, [tenantId, alertId]);
  
  if (rows.length === 0) {
    throw new AppError('Log de alerta não encontrado', 404);
  }

  return mapAlertLog(rows[0]);
};

export const listAlertLogs = async (tenantId, filters = {}) => {
  if (!tenantId) throw new AppError('Tenant requerido', 400);
  
  const { status, alertType, relatedConversationId, limit = 50, offset = 0 } = filters;
  let query = 'SELECT * FROM alert_logs WHERE tenant_id = $1';
  const params = [tenantId];
  let paramIndex = 1;

  if (status) {
    paramIndex++;
    query += ` AND status = $${paramIndex}`;
    params.push(status);
  }

  if (alertType) {
    paramIndex++;
    query += ` AND alert_type = $${paramIndex}`;
    params.push(alertType);
  }

  if (relatedConversationId) {
    paramIndex++;
    query += ` AND related_conversation_id = $${paramIndex}`;
    params.push(relatedConversationId);
  }

  query += ' ORDER BY created_at DESC';
  paramIndex++;
  query += ` LIMIT $${paramIndex}`;
  params.push(limit);
  paramIndex++;
  query += ` OFFSET $${paramIndex}`;
  params.push(offset);

  const { rows } = await pool.query(query, params);
  return rows.map(mapAlertLog);
};

export const sendAlert = async (tenantId, templateId, recipient, variables = {}) => {
  const template = await getAlertTemplateById(tenantId, templateId);
  if (!template) {
    throw new AppError('Template de alerta não encontrado', 404);
  }

  // Replace variables in template
  let content = template.bodyTemplate;
  let subject = template.subjectTemplate;
  
  Object.entries(variables).forEach(([key, value]) => {
    const regex = new RegExp(`{{${key}}}`, 'g');
    content = content.replace(regex, value);
    if (subject) subject = subject.replace(regex, value);
  });

  // Create alert log
  const alertLog = await createAlertLog(tenantId, {
    alertTemplateId: templateId,
    alertType: template.alertType,
    channel: template.channel,
    recipient,
    subject,
    content,
    status: 'sent',
  });

  // TODO: Integrate with actual notification service (WhatsApp, Email, etc.)
  // await notificationService.send({ channel: template.channel, recipient, content, subject });

  logger.info({ tenantId, alertId: alertLog.id, recipient, channel: template.channel }, 'Alert sent');
  return alertLog;
};

export default {
  // Activation
  getActivationByPhone,
  getActivationById,
  getActivationByCode,
  verifyActivationToken,
  finalizeActivation,
  listActivations,
  createActivation,
  sendInvitation,
  processActivationResponse,
  deactivateClient,
  linkConversationToActivation,
  // Waitlist
  getWaitlistEntryById,
  listWaitlistEntries,
  createWaitlistEntry,
  updateWaitlistEntry,
  notifyWaitlistEntry,
  convertWaitlistEntry,
  cancelWaitlistEntry,
  // Alert Templates
  getAlertTemplateById,
  listAlertTemplates,
  createAlertTemplate,
  updateAlertTemplate,
  deleteAlertTemplate,
  // Alert Logs
  createAlertLog,
  updateAlertStatus,
  listAlertLogs,
  sendAlert,
};
