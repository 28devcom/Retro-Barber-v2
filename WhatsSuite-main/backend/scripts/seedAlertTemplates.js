import { query } from '../src/infra/db/query.js';
import logger from '../src/infra/logging/logger.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Seed default alert templates
 * 
 * This script creates default templates for common alert types
 * if they don't already exist in the database.
 */

const DEFAULT_TEMPLATES = [
  // Transactional Alerts
  {
    name: 'Confirmação de Agendamento',
    description: 'Sent when a new appointment is created',
    alert_type: 'appointment_confirmation',
    channel: 'whatsapp',
    subject_template: null,
    body_template: 'Olá {nome}! ✅\n\nSeu agendamento foi confirmado:\n\n📅 Data: {data}\n⏰ Horário: {hora}\n💈 Barbeiro: {barbeiro}\n✂️ Serviço: {servico}\n🎫 Código: {codigo_confirmacao}\n\nNos vemos lá! 💈',
    variables: ['nome', 'data', 'hora', 'barbeiro', 'servico', 'codigo_confirmacao']
  },
  {
    name: 'Lembrete de Agendamento - 1 Dia',
    description: 'Reminder sent 1 day before appointment',
    alert_type: 'appointment_reminder_1day',
    channel: 'whatsapp',
    subject_template: null,
    body_template: 'Olá {nome}! 👋\n\nLembrete: você tem agendamento amanhã!\n\n📅 {data} às {hora}\n💈 com {barbeiro}\n✂️ Serviço: {servico}\n\nNos vemos lá! 💈',
    variables: ['nome', 'data', 'hora', 'barbeiro', 'servico']
  },
  {
    name: 'Lembrete de Agendamento - 1 Hora',
    description: 'Urgent reminder sent 1 hour before appointment',
    alert_type: 'appointment_reminder_1hour',
    channel: 'whatsapp',
    subject_template: null,
    body_template: '⏰ Olá {nome}!\n\nSeu horário é daqui a 1 hora!\n\n{hora} com {barbeiro}\n\nEstamos te esperando! 💈',
    variables: ['nome', 'hora', 'barbeiro']
  },
  {
    name: 'Cancelamento de Agendamento',
    description: 'Sent when an appointment is cancelled',
    alert_type: 'appointment_cancellation',
    channel: 'whatsapp',
    subject_template: null,
    body_template: 'Olá {nome}.\n\nSeu agendamento para {data} às {hora} foi cancelado.\n\nPara reagendar, entre em contato conosco.',
    variables: ['nome', 'data', 'hora']
  },
  
  // Loyalty Alerts
  {
    name: 'Level Up - Fidelidade',
    description: 'Sent when client reaches new loyalty level',
    alert_type: 'loyalty_levelup',
    channel: 'whatsapp',
    subject_template: null,
    body_template: '🎉 Parabéns {nome}!\n\nVocê subiu de nível!\n\n⭐ {nivel_anterior} → {nivel_novo}\n\nSeus benefícios agora incluem:\n{beneficios}\n\nContinue acumulando pontos! 💎',
    variables: ['nome', 'nivel_anterior', 'nivel_novo', 'beneficios']
  },
  {
    name: 'Pontos Expirando',
    description: 'Warning about points expiring soon',
    alert_type: 'loyalty_points_expiring',
    channel: 'whatsapp',
    subject_template: null,
    body_template: '⚠️ Atenção {nome}!\n\nVocê tem {pontos} pontos que expiram em 30 dias ({data_expiracao}).\n\nNão perca! Agende já e aproveite seus benefícios! 💎',
    variables: ['nome', 'pontos', 'data_expiracao']
  },
  {
    name: 'Resgate de Recompensa',
    description: 'Confirmation of reward redemption',
    alert_type: 'loyalty_redemption',
    channel: 'whatsapp',
    subject_template: null,
    body_template: '🎁 Olá {nome}!\n\nVocê resgatou: {recompensa}\n\nPontos utilizados: {pontos_usados}\nPontos restantes: {pontos_restantes}\n\nAproveite! 🎉',
    variables: ['nome', 'recompensa', 'pontos_usados', 'pontos_restantes']
  },
  
  // Operational Alerts
  {
    name: 'Notificação de Lista de Espera',
    description: 'Sent when a slot becomes available for waitlisted client',
    alert_type: 'waitlist_notification',
    channel: 'whatsapp',
    subject_template: null,
    body_template: '📢 Boa notícia {nome}!\n\nUm horário ficou disponível:\n\n📅 {data} às {hora}\n💈 com {barbeiro}\n\nResponda SIM para confirmar ou NÃO para recusar.',
    variables: ['nome', 'data', 'hora', 'barbeiro']
  },
  {
    name: 'Alteração de Horário',
    description: 'Sent when appointment time is changed',
    alert_type: 'appointment_changed',
    channel: 'whatsapp',
    subject_template: null,
    body_template: 'Olá {nome},\n\nSeu agendamento foi alterado:\n\nDe: {data_anterior} às {hora_anterior}\nPara: {data_nova} às {hora_nova}\n\nCódigo: {codigo_confirmacao}',
    variables: ['nome', 'data_anterior', 'hora_anterior', 'data_nova', 'hora_nova', 'codigo_confirmacao']
  },
  {
    name: 'Promoção Especial',
    description: 'Special promotions and offers',
    alert_type: 'special_promotion',
    channel: 'whatsapp',
    subject_template: null,
    body_template: '🎉 Oferta especial para você, {nome}!\n\n{descricao_promocao}\n\nVálido até: {validade}\n\nAproveite! 💈',
    variables: ['nome', 'descricao_promocao', 'validade']
  }
];

/**
 * Check if templates already exist
 */
async function templatesExist(tenantId) {
  try {
    const result = await query(
      'SELECT COUNT(*) as count FROM alert_templates WHERE tenant_id = $1',
      [tenantId]
    );
    return parseInt(result.rows[0].count) > 0;
  } catch (err) {
    logger.error({ err }, 'Error checking existing templates');
    return false;
  }
}

/**
 * Get or create default tenant
 */
async function getDefaultTenantId() {
  try {
    const result = await query(
      "SELECT id FROM tenants WHERE name = 'default' LIMIT 1"
    );
    if (result.rows.length > 0) {
      return result.rows[0].id;
    }
    
    // Create default tenant if not exists
    const insertResult = await query(
      "INSERT INTO tenants (name) VALUES ('default') RETURNING id"
    );
    return insertResult.rows[0].id;
  } catch (err) {
    logger.error({ err }, 'Error getting default tenant');
    throw err;
  }
}

/**
 * Seed default templates
 */
async function seedAlertTemplates(tenantId = null) {
  try {
    const targetTenantId = tenantId || await getDefaultTenantId();
    
    // Check if templates already exist
    if (await templatesExist(targetTenantId)) {
      logger.info({ tenantId: targetTenantId }, 'Templates already exist, skipping seed');
      return { seeded: false, reason: 'templates_already_exist' };
    }

    logger.info({ tenantId: targetTenantId, count: DEFAULT_TEMPLATES.length }, 'Seeding alert templates');

    let seededCount = 0;
    for (const template of DEFAULT_TEMPLATES) {
      try {
        await query(
          `INSERT INTO alert_templates 
           (id, tenant_id, name, description, alert_type, channel, subject_template, body_template, variables, is_active, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, NOW(), NOW())`,
          [
            uuidv4(),
            targetTenantId,
            template.name,
            template.description,
            template.alert_type,
            template.channel,
            template.subject_template,
            template.body_template,
            JSON.stringify(template.variables)
          ]
        );
        seededCount++;
      } catch (err) {
        logger.error({ err, template: template.name }, 'Error seeding template');
      }
    }

    logger.info({ seededCount, tenantId: targetTenantId }, 'Alert templates seeded successfully');
    return { seeded: true, count: seededCount };
  } catch (err) {
    logger.error({ err }, 'Error seeding alert templates');
    throw err;
  }
}

/**
 * Add a single template if it doesn't exist
 */
async function addTemplateIfNotExists(template, tenantId) {
  try {
    const existing = await query(
      'SELECT id FROM alert_templates WHERE tenant_id = $1 AND alert_type = $2 AND name = $3',
      [tenantId, template.alert_type, template.name]
    );
    
    if (existing.rows.length === 0) {
      await query(
        `INSERT INTO alert_templates 
         (id, tenant_id, name, description, alert_type, channel, subject_template, body_template, variables, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, NOW(), NOW())`,
        [
          uuidv4(),
          tenantId,
          template.name,
          template.description,
          template.alert_type,
          template.channel,
          template.subject_template,
          template.body_template,
          JSON.stringify(template.variables)
        ]
      );
      return true;
    }
    return false;
  } catch (err) {
    logger.error({ err, template: template.name }, 'Error adding template');
    return false;
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  seedAlertTemplates()
    .then(result => {
      console.log('Seed result:', result);
      process.exit(0);
    })
    .catch(err => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

export { seedAlertTemplates, addTemplateIfNotExists, DEFAULT_TEMPLATES };
export default seedAlertTemplates;
