import pool from '../infra/db/postgres.js';
import logger from '../infra/logging/logger.js';
import { generateSummary } from './groqApiService.js';

// ============================================
// Context Builder Service
// Builds comprehensive context for AI conversations including:
// - Client history and preferences
// - Loyalty program data
// - Past appointments
// - Conversation summaries (7+ days old)
// ============================================

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Get client loyalty information
 */
export const getClientLoyaltyContext = async (tenantId, clientPhone) => {
  try {
    // Get loyalty points and level from the client data
    const { rows: clientRows } = await pool.query(
      `SELECT 
        c.id as client_id,
        c.name as client_name,
        c.phone,
        c.loyalty_points,
        c.loyalty_level,
        c.total_visits,
        c.favorite_barber_id,
        c.created_at as client_since
       FROM clients c
       WHERE c.tenant_id = $1 AND c.phone = $2
       LIMIT 1`,
      [tenantId, clientPhone]
    );

    if (clientRows.length === 0) {
      return null;
    }

    const client = clientRows[0];

    // Get recent transactions
    const { rows: transactions } = await pool.query(
      `SELECT 
        type,
        points,
        description,
        created_at
       FROM loyalty_transactions
       WHERE tenant_id = $1 AND client_id = $2
       ORDER BY created_at DESC
       LIMIT 10`,
      [tenantId, client.client_id]
    );

    // Get available rewards for client's level
    const { rows: rewards } = await pool.query(
      `SELECT 
        name,
        points_cost,
        type,
        value
       FROM loyalty_rewards
       WHERE tenant_id = $1 
         AND is_active = true
         AND points_cost <= $3
         AND (min_level IS NULL OR min_level <= $2)
       ORDER BY points_cost ASC
       LIMIT 5`,
      [tenantId, client.loyalty_level || 'bronze', client.loyalty_points || 0]
    );

    return {
      clientId: client.client_id,
      name: client.client_name,
      phone: client.phone,
      points: client.loyalty_points || 0,
      level: client.loyalty_level || 'bronze',
      totalVisits: client.total_visits || 0,
      favoriteBarberId: client.favorite_barber_id,
      clientSince: client.client_since,
      recentTransactions: transactions.map(t => ({
        type: t.type,
        points: t.points,
        description: t.description,
        date: t.created_at,
      })),
      availableRewards: rewards.map(r => ({
        name: r.name,
        pointsCost: r.points_cost,
        type: r.type,
        value: r.value,
      })),
    };
  } catch (error) {
    logger.error({ error: error.message, tenantId, clientPhone }, 'Failed to build loyalty context');
    return null;
  }
};

/**
 * Get client appointment history
 */
export const getClientAppointmentContext = async (tenantId, clientPhone, limit = 10) => {
  try {
    const { rows: appointments } = await pool.query(
      `SELECT 
        a.id,
        a.date,
        a.time,
        a.status,
        a.notes,
        s.name as service_name,
        s.price as service_price,
        s.duration as service_duration,
        b.name as barber_name,
        a.created_at as booked_at
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       JOIN barbers br ON a.barber_id = br.id
       JOIN users b ON br.user_id = b.id
       WHERE a.tenant_id = $1 AND a.client_phone = $2
       ORDER BY a.date DESC, a.time DESC
       LIMIT $3`,
      [tenantId, clientPhone, limit]
    );

    // Get upcoming appointments
    const { rows: upcoming } = await pool.query(
      `SELECT 
        a.id,
        a.date,
        a.time,
        s.name as service_name,
        b.name as barber_name
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       JOIN barbers br ON a.barber_id = br.id
       JOIN users b ON br.user_id = b.id
       WHERE a.tenant_id = $1 
         AND a.client_phone = $2
         AND a.date >= CURRENT_DATE
         AND a.status IN ('confirmed', 'pending')
       ORDER BY a.date ASC, a.time ASC
       LIMIT 3`,
      [tenantId, clientPhone]
    );

    // Get preferred services
    const { rows: preferences } = await pool.query(
      `SELECT 
        s.name as service_name,
        COUNT(*) as booking_count
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       WHERE a.tenant_id = $1 AND a.client_phone = $2
       GROUP BY s.name
       ORDER BY booking_count DESC
       LIMIT 3`,
      [tenantId, clientPhone]
    );

    // Get preferred barber
    const { rows: barberPreference } = await pool.query(
      `SELECT 
        b.name as barber_name,
        COUNT(*) as booking_count
       FROM appointments a
       JOIN barbers br ON a.barber_id = br.id
       JOIN users b ON br.user_id = b.id
       WHERE a.tenant_id = $1 AND a.client_phone = $2
       GROUP BY b.name
       ORDER BY booking_count DESC
       LIMIT 1`,
      [tenantId, clientPhone]
    );

    return {
      history: appointments.map(a => ({
        id: a.id,
        date: a.date,
        time: a.time,
        status: a.status,
        service: a.service_name,
        price: a.service_price,
        duration: a.service_duration,
        barber: a.barber_name,
        notes: a.notes,
        bookedAt: a.booked_at,
      })),
      upcoming: upcoming.map(a => ({
        id: a.id,
        date: a.date,
        time: a.time,
        service: a.service_name,
        barber: a.barber_name,
      })),
      preferredServices: preferences.map(p => p.service_name),
      preferredBarber: barberPreference[0]?.barber_name || null,
      totalAppointments: appointments.length,
    };
  } catch (error) {
    logger.error({ error: error.message, tenantId, clientPhone }, 'Failed to build appointment context');
    return { history: [], upcoming: [], preferredServices: [], totalAppointments: 0 };
  }
};

/**
 * Get conversation history with summarization for old messages
 */
export const getConversationContext = async (tenantId, conversationId, botConfig = {}) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - SEVEN_DAYS_MS);

    // Get recent messages (last 7 days)
    const { rows: recentMessages } = await pool.query(
      `SELECT 
        id,
        direction,
        sender_type,
        content,
        sentiment,
        intent,
        created_at
       FROM ai_messages
       WHERE tenant_id = $1 
         AND conversation_id = $2
         AND created_at >= $3
       ORDER BY created_at ASC`,
      [tenantId, conversationId, sevenDaysAgo]
    );

    // Get old messages (older than 7 days) that need summarization
    const { rows: oldMessages } = await pool.query(
      `SELECT 
        id,
        direction,
        sender_type,
        content,
        created_at
       FROM ai_messages
       WHERE tenant_id = $1 
         AND conversation_id = $2
         AND created_at < $3
       ORDER BY created_at ASC`,
      [tenantId, conversationId, sevenDaysAgo]
    );

    let summary = null;
    let summaryMessageCount = 0;

    // Generate summary if there are old messages
    if (oldMessages.length > 0) {
      const messagesForSummary = oldMessages.map(m => ({
        senderType: m.sender_type,
        content: m.content,
        createdAt: m.created_at,
      }));

      summary = await generateSummary(messagesForSummary, botConfig);
      summaryMessageCount = oldMessages.length;

      // Store summary in conversation context
      await pool.query(
        `UPDATE ai_conversations
         SET context = jsonb_set(
           COALESCE(context, '{}'::jsonb),
           '{history_summary}',
           $3::jsonb
         ),
         updated_at = NOW()
         WHERE tenant_id = $1 AND id = $2`,
        [
          tenantId,
          conversationId,
          JSON.stringify({
            summary,
            messageCount: summaryMessageCount,
            summarizedAt: new Date().toISOString(),
          }),
        ]
      );
    } else {
      // Check if there's an existing summary in context
      const { rows: contextRow } = await pool.query(
        `SELECT context->'history_summary' as existing_summary
         FROM ai_conversations
         WHERE tenant_id = $1 AND id = $2`,
        [tenantId, conversationId]
      );

      if (contextRow[0]?.existing_summary) {
        summary = contextRow[0].existing_summary.summary;
        summaryMessageCount = contextRow[0].existing_summary.messageCount || 0;
      }
    }

    // Map recent messages
    const mappedRecent = recentMessages.map(m => ({
      id: m.id,
      direction: m.direction,
      senderType: m.sender_type,
      content: m.content,
      sentiment: m.sentiment,
      intent: m.intent,
      createdAt: m.created_at,
    }));

    return {
      summary,
      summaryMessageCount,
      recentMessages: mappedRecent,
      totalRecentMessages: recentMessages.length,
    };
  } catch (error) {
    logger.error({ error: error.message, tenantId, conversationId }, 'Failed to build conversation context');
    return { summary: null, recentMessages: [], totalRecentMessages: 0 };
  }
};

/**
 * Get business context (services, barbers, hours)
 */
export const getBusinessContext = async (tenantId) => {
  try {
    // Get active services
    const { rows: services } = await pool.query(
      `SELECT 
        id,
        name,
        description,
        duration,
        price,
        category
       FROM services
       WHERE tenant_id = $1 AND is_active = true
       ORDER BY category, name`,
      [tenantId]
    );

    // Get active barbers
    const { rows: barbers } = await pool.query(
      `SELECT 
        b.id,
        u.name,
        b.bio,
        b.specialties,
        b.rating,
        b.experience_years
       FROM barbers b
       JOIN users u ON b.user_id = u.id
       WHERE b.tenant_id = $1 AND b.is_active = true
       ORDER BY b.rating DESC`,
      [tenantId]
    );

    // Get business hours/settings
    const { rows: settings } = await pool.query(
      `SELECT 
        business_hours_start,
        business_hours_end,
        business_days,
        timezone
       FROM tenant_settings
       WHERE tenant_id = $1
       LIMIT 1`,
      [tenantId]
    );

    return {
      services: services.map(s => ({
        id: s.id,
        name: s.name,
        description: s.description,
        duration: s.duration,
        price: s.price,
        category: s.category,
      })),
      barbers: barbers.map(b => ({
        id: b.id,
        name: b.name,
        bio: b.bio,
        specialties: b.specialties || [],
        rating: b.rating,
        experienceYears: b.experience_years,
      })),
      businessHours: settings[0] ? {
        start: settings[0].business_hours_start,
        end: settings[0].business_hours_end,
        days: settings[0].business_days || [1, 2, 3, 4, 5],
        timezone: settings[0].timezone || 'America/Sao_Paulo',
      } : null,
    };
  } catch (error) {
    logger.error({ error: error.message, tenantId }, 'Failed to build business context');
    return { services: [], barbers: [], businessHours: null };
  }
};

/**
 * Build complete context for AI conversation
 */
export const buildCompleteContext = async (tenantId, clientPhone, conversationId, botConfig = {}) => {
  const startTime = Date.now();

  try {
    const [loyalty, appointments, conversation, business] = await Promise.all([
      getClientLoyaltyContext(tenantId, clientPhone),
      getClientAppointmentContext(tenantId, clientPhone),
      getConversationContext(tenantId, conversationId, botConfig),
      getBusinessContext(tenantId),
    ]);

    const context = {
      client: loyalty,
      appointments,
      conversation,
      business,
      builtAt: new Date().toISOString(),
    };

    logger.info(
      { 
        tenantId, 
        clientPhone, 
        conversationId,
        buildTimeMs: Date.now() - startTime,
        hasHistory: !!conversation.summary,
        recentMessageCount: conversation.totalRecentMessages,
      },
      'Context built successfully'
    );

    return context;
  } catch (error) {
    logger.error({ error: error.message, tenantId, clientPhone }, 'Failed to build complete context');
    // Return minimal context on error
    return {
      client: null,
      appointments: { history: [], upcoming: [], preferredServices: [], totalAppointments: 0 },
      conversation: { summary: null, recentMessages: [], totalRecentMessages: 0 },
      business: { services: [], barbers: [], businessHours: null },
      builtAt: new Date().toISOString(),
      buildError: error.message,
    };
  }
};

/**
 * Format context for AI system prompt
 */
export const formatContextForPrompt = (context) => {
  const parts = [];

  // Client information
  if (context.client) {
    parts.push(`## Informações do Cliente`);
    parts.push(`Nome: ${context.client.name || 'Não informado'}`);
    parts.push(`Nível de Fidelidade: ${context.client.level || 'bronze'}`);
    parts.push(`Pontos Acumulados: ${context.client.points || 0}`);
    parts.push(`Total de Visitas: ${context.client.totalVisits || 0}`);
    
    if (context.client.preferredBarberId) {
      parts.push(`Barbeiro Preferido: ${context.client.preferredBarberId}`);
    }
    
    if (context.client.availableRewards?.length > 0) {
      parts.push(`\nRecompensas Disponíveis:`);
      context.client.availableRewards.forEach(r => {
        parts.push(`- ${r.name} (${r.pointsCost} pontos)`);
      });
    }
    parts.push('');
  }

  // Appointment history
  if (context.appointments) {
    if (context.appointments.upcoming?.length > 0) {
      parts.push(`## Agendamentos Futuros`);
      context.appointments.upcoming.forEach(a => {
        parts.push(`- ${a.date} às ${a.time}: ${a.service} com ${a.barber}`);
      });
      parts.push('');
    }

    if (context.appointments.preferredBarber) {
      parts.push(`Barbeiro Mais Frequente: ${context.appointments.preferredBarber}`);
    }

    if (context.appointments.preferredServices?.length > 0) {
      parts.push(`Serviços Preferidos: ${context.appointments.preferredServices.join(', ')}`);
    }
    parts.push('');
  }

  // Conversation history summary
  if (context.conversation?.summary) {
    parts.push(`## Resumo da Conversa Anterior`);
    parts.push(context.conversation.summary);
    parts.push(`(${context.conversation.summaryMessageCount} mensagens resumidas)`);
    parts.push('');
  }

  // Recent conversation
  if (context.conversation?.recentMessages?.length > 0) {
    parts.push(`## Mensagens Recentes (últimos 7 dias)`);
    context.conversation.recentMessages.forEach(m => {
      const sender = m.senderType === 'client' ? 'Cliente' : 'Assistente';
      parts.push(`${sender}: ${m.content}`);
    });
    parts.push('');
  }

  // Business information
  if (context.business) {
    parts.push(`## Serviços Disponíveis`);
    context.business.services.forEach(s => {
      parts.push(`- ${s.name}: R$ ${s.price} (${s.duration}min) - ${s.description || ''}`);
    });
    parts.push('');

    parts.push(`## Barbeiros`);
    context.business.barbers.forEach(b => {
      parts.push(`- ${b.name}: ${b.specialties?.join(', ')} (${b.experienceYears} anos de experiência, nota ${b.rating})`);
    });
    parts.push('');

    if (context.business.businessHours) {
      const days = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      const activeDays = context.business.businessHours.days.map(d => days[d]).join(', ');
      parts.push(`Horário de Funcionamento: ${context.business.businessHours.start} - ${context.business.businessHours.end}`);
      parts.push(`Dias de Funcionamento: ${activeDays}`);
    }
  }

  return parts.join('\n');
};

export default {
  getClientLoyaltyContext,
  getClientAppointmentContext,
  getConversationContext,
  getBusinessContext,
  buildCompleteContext,
  formatContextForPrompt,
};
