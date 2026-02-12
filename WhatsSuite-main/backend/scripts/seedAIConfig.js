import 'dotenv/config';
import pg from 'pg';
import { v4 as uuidv4 } from 'uuid';

const { Pool } = pg;

// Configure PostgreSQL Pool
const pool = new Pool({
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
  user: process.env.POSTGRES_USER || 'postgres',
  password: process.env.POSTGRES_PASSWORD || 'postgres',
  database: process.env.POSTGRES_DB || 'whatssuite',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

// Cache for default tenant ID
let defaultTenantIdCache = null;

/**
 * Get or create default tenant ID
 * @param {pg.Client} client - PostgreSQL client
 * @returns {Promise<string>} tenantId
 */
async function getDefaultTenantId(client) {
  if (defaultTenantIdCache) {
    return defaultTenantIdCache;
  }

  // Try to find existing default tenant
  const existingResult = await client.query(
    "SELECT id FROM tenants WHERE slug = 'default' LIMIT 1"
  );

  if (existingResult.rows.length > 0) {
    defaultTenantIdCache = existingResult.rows[0].id;
    console.log('📊 Tenant ID (existing):', defaultTenantIdCache);
    return defaultTenantIdCache;
  }

  // Create default tenant if not exists
  const tenantId = uuidv4();
  await client.query(
    `INSERT INTO tenants (id, name, slug, is_active, created_at, updated_at)
     VALUES ($1, $2, $3, $4, NOW(), NOW())
     ON CONFLICT (slug) DO NOTHING`,
    [tenantId, 'Default Tenant', 'default', true]
  );

  // Fetch again in case of conflict
  const result = await client.query(
    "SELECT id FROM tenants WHERE slug = 'default' LIMIT 1"
  );
  defaultTenantIdCache = result.rows[0].id;
  console.log('📊 Tenant ID (created):', defaultTenantIdCache);
  return defaultTenantIdCache;
}

/**
 * Seed bot configuration for a tenant
 * @param {pg.Client} client - PostgreSQL client
 * @param {string} tenantId - Tenant UUID
 * @returns {Promise<{seeded: boolean, configId: string|null}>}
 */
async function seedBotConfig(client, tenantId) {
  // Check if config already exists
  const existingResult = await client.query(
    'SELECT id FROM ai_bot_config WHERE tenant_id = $1 LIMIT 1',
    [tenantId]
  );

  if (existingResult.rows.length > 0) {
    console.log('✓ Bot config: já existe');
    return { seeded: false, configId: existingResult.rows[0].id };
  }

  const configId = uuidv4();
  const systemPrompt = `Você é um assistente virtual inteligente de uma barbearia moderna. Suas responsabilidades incluem:

1. AGENDAMENTOS: Ajudar clientes a agendar, reagendar ou cancelar horários
2. INFORMAÇÕES: Responder sobre serviços, preços, horários de funcionamento
3. FIDELIDADE: Informar sobre programa de pontos e recompensas
4. ATENDIMENTO: Ser cordial, profissional e eficiente

DIRETRIZES:
- Sempre cumprimente o cliente pelo nome quando disponível
- Seja objetivo mas amigável
- Use emojis moderadamente (💈 ✂️ 📅 ⏰)
- Se não souber responder, ofereça transferir para atendente humano
- Confirme informações importantes antes de finalizar

TRANSFERÊNCIA PARA HUMANO:
- Cliente solicita explicitamente
- Questão complexa fora do seu escopo
- Cliente demonstra frustração
- Após 3 tentativas sem resolver o problema

Responda sempre em português brasileiro.`;

  await client.query(
    `INSERT INTO ai_bot_config (
      id, tenant_id, name, description, model, system_prompt,
      temperature, max_tokens, is_active, auto_reply_enabled,
      handoff_enabled, business_hours_only, business_hours_start,
      business_hours_end, business_days, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())`,
    [
      configId,
      tenantId,
      'Assistente AI Barbearia',
      'Assistente inteligente para agendamentos e atendimento',
      'llama-3.3-70b-versatile',
      systemPrompt,
      0.7,
      1024,
      true,
      true,
      true,
      false,
      '09:00',
      '18:00',
      [1, 2, 3, 4, 5],
    ]
  );

  console.log('✓ Bot config: criado');
  return { seeded: true, configId };
}

/**
 * Seed transfer rules for a tenant
 * @param {pg.Client} client - PostgreSQL client
 * @param {string} tenantId - Tenant UUID
 * @returns {Promise<{seeded: number, total: number}>}
 */
async function seedTransferRules(client, tenantId) {
  const rules = [
    {
      name: 'Transferir por Palavras-chave',
      description: 'Transfere quando cliente solicita atendente humano',
      trigger_type: 'keyword',
      keywords: ['atendente', 'humano', 'pessoa', 'falar com alguém', 'supervisor'],
      action: 'transfer',
      is_active: true,
      order_index: 0,
      message_template: 'Entendi! Vou transferir você para um atendente humano. Aguarde um momento.',
      no_resolution_count: null,
      sentiment_threshold: null,
      trigger_conditions: {},
    },
    {
      name: 'Transferir após 3 Tentativas',
      description: 'Transfere após 3 mensagens sem resolução',
      trigger_type: 'no_resolution',
      keywords: null,
      action: 'transfer',
      is_active: true,
      order_index: 1,
      message_template: 'Vejo que ainda não consegui ajudar. Vou transferir para um especialista.',
      no_resolution_count: 3,
      sentiment_threshold: null,
      trigger_conditions: { maxAttempts: 3 },
    },
    {
      name: 'Notificar Fora do Horário',
      description: 'Notifica admin quando mensagem chega fora do horário',
      trigger_type: 'business_hours',
      keywords: null,
      action: 'notify',
      is_active: true,
      order_index: 2,
      message_template: 'No momento estamos fora do horário de atendimento. Retornaremos em breve!',
      no_resolution_count: null,
      sentiment_threshold: null,
      trigger_conditions: { 
        action: 'schedule_callback',
        callbackOptions: ['09:00', '14:00', '17:00']
      },
    },
  ];

  let seededCount = 0;

  for (const rule of rules) {
    // Check if rule already exists (by tenant_id and name)
    const existingResult = await client.query(
      'SELECT id FROM ai_transfer_rules WHERE tenant_id = $1 AND name = $2 LIMIT 1',
      [tenantId, rule.name]
    );

    if (existingResult.rows.length > 0) {
      continue;
    }

    const ruleId = uuidv4();
    await client.query(
      `INSERT INTO ai_transfer_rules (
        id, tenant_id, name, description, trigger_type, keywords,
        no_resolution_count, sentiment_threshold, trigger_conditions,
        action, message_template, is_active, order_index, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())`,
      [
        ruleId,
        tenantId,
        rule.name,
        rule.description,
        rule.trigger_type,
        rule.keywords,
        rule.no_resolution_count,
        rule.sentiment_threshold,
        rule.trigger_conditions,
        rule.action,
        rule.message_template,
        rule.is_active,
        rule.order_index,
      ]
    );
    seededCount++;
  }

  console.log(`✓ Regras de transferência: ${seededCount}/${rules.length}`);
  return { seeded: seededCount, total: rules.length };
}

/**
 * Seed alert templates for a tenant
 * @param {pg.Client} client - PostgreSQL client
 * @param {string} tenantId - Tenant UUID
 * @returns {Promise<{seeded: number, total: number}>}
 */
async function seedAlertTemplates(client, tenantId) {
  const templates = [
    {
      name: 'Confirmação de Agendamento',
      alert_type: 'appointment_confirmation',
      channel: 'whatsapp',
      subject_template: null,
      body_template: `Olá {nome}! ✅

Seu agendamento foi confirmado:

📅 Data: {data}
⏰ Horário: {hora}
💈 Barbeiro: {barbeiro}
✂️ Serviço: {servico}

Nos vemos lá! 💈`,
      variables: JSON.stringify(['nome', 'data', 'hora', 'barbeiro', 'servico']),
      is_active: true,
    },
    {
      name: 'Lembrete de Agendamento - 1 Dia',
      alert_type: 'appointment_reminder_1day',
      channel: 'whatsapp',
      subject_template: null,
      body_template: `Olá {nome}! 👋

Lembrete: você tem agendamento amanhã!

📅 {data} às {hora}
💈 com {barbeiro}

Nos vemos lá! 💈`,
      variables: JSON.stringify(['nome', 'data', 'hora', 'barbeiro']),
      is_active: true,
    },
    {
      name: 'Lembrete de Agendamento - 1 Hora',
      alert_type: 'appointment_reminder_1hour',
      channel: 'whatsapp',
      subject_template: null,
      body_template: `⏰ Olá {nome}!

Seu horário é daqui a 1 hora!

{hora} com {barbeiro}

Estamos te esperando! 💈`,
      variables: JSON.stringify(['nome', 'hora', 'barbeiro']),
      is_active: true,
    },
    {
      name: 'Notificação de Lista de Espera',
      alert_type: 'waitlist_notification',
      channel: 'whatsapp',
      subject_template: null,
      body_template: `📢 Boa notícia {nome}!

Um horário ficou disponível:

📅 {data} às {hora}
💈 com {barbeiro}

Responda SIM para confirmar em até 30 minutos.`,
      variables: JSON.stringify(['nome', 'data', 'hora', 'barbeiro']),
      is_active: true,
    },
    {
      name: 'Level Up - Fidelidade',
      alert_type: 'loyalty_levelup',
      channel: 'whatsapp',
      subject_template: null,
      body_template: `🎉 Parabéns {nome}!

Você subiu de nível!

⭐ {nivel_anterior} → {nivel_novo}

Continue acumulando pontos! 💎`,
      variables: JSON.stringify(['nome', 'nivel_anterior', 'nivel_novo']),
      is_active: true,
    },
  ];

  let seededCount = 0;

  for (const template of templates) {
    // Check if template already exists (by tenant_id, alert_type and name)
    const existingResult = await client.query(
      'SELECT id FROM alert_templates WHERE tenant_id = $1 AND alert_type = $2 AND name = $3 LIMIT 1',
      [tenantId, template.alert_type, template.name]
    );

    if (existingResult.rows.length > 0) {
      continue;
    }

    const templateId = uuidv4();
    await client.query(
      `INSERT INTO alert_templates (
        id, tenant_id, name, alert_type, channel, subject_template,
        body_template, variables, is_active, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())`,
      [
        templateId,
        tenantId,
        template.name,
        template.alert_type,
        template.channel,
        template.subject_template,
        template.body_template,
        template.variables,
        template.is_active,
      ]
    );
    seededCount++;
  }

  console.log(`✓ Templates de alerta: ${seededCount}/${templates.length}`);
  return { seeded: seededCount, total: templates.length };
}

/**
 * Main execution function
 */
async function run() {
  console.log('🤖 Iniciando seed de configuração AI...\n');

  let client;
  try {
    client = await pool.connect();
    console.log('✓ Conectado ao PostgreSQL\n');

    // Begin transaction
    await client.query('BEGIN');
    console.log('▶ Transação iniciada\n');

    // Get or create default tenant
    const tenantId = await getDefaultTenantId(client);
    console.log('');

    // Seed bot config
    console.log('📦 Seed bot config...');
    const botResult = await seedBotConfig(client, tenantId);

    // Seed transfer rules
    console.log('📦 Seed regras de transferência...');
    const rulesResult = await seedTransferRules(client, tenantId);

    // Seed alert templates
    console.log('📦 Seed templates de alerta...');
    const templatesResult = await seedAlertTemplates(client, tenantId);

    // Commit transaction
    await client.query('COMMIT');
    console.log('\n✅ Seed concluído com sucesso!');

    // Log summary
    console.log('\n📊 Resumo:');
    console.log(`  • Bot config: ${botResult.seeded ? 'criado' : 'já existia'}`);
    console.log(`  • Regras de transferência: ${rulesResult.seeded}/${rulesResult.total}`);
    console.log(`  • Templates de alerta: ${templatesResult.seeded}/${templatesResult.total}`);
    console.log(`  • Tenant ID: ${tenantId}`);

  } catch (error) {
    // Rollback on error
    if (client) {
      await client.query('ROLLBACK').catch(() => {});
    }
    console.error('\n❌ Erro durante o seed:');
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    if (client) {
      client.release();
    }
    await pool.end();
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  run();
}

// Export functions for programmatic use
export {
  seedBotConfig,
  seedTransferRules,
  seedAlertTemplates,
  getDefaultTenantId,
  run,
};
