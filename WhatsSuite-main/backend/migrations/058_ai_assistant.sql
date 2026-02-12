-- AI Assistant tables: bot configuration, conversations, messages, transfer rules, client activation, waitlist, alerts.

-- Ensure default tenant exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tenants WHERE name = 'default') THEN
    INSERT INTO tenants (name) VALUES ('default');
  END IF;
END $$;

-- AI Bot Configuration per tenant
CREATE TABLE IF NOT EXISTS ai_bot_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL DEFAULT 'AI Assistant',
  description TEXT,
  model VARCHAR(100) NOT NULL DEFAULT 'llama-3.3-70b-versatile',
  system_prompt TEXT NOT NULL DEFAULT 'You are a helpful AI assistant for a barbershop. You help customers with booking appointments, answering questions about services, and providing information about the business.',
  temperature DECIMAL(3,2) NOT NULL DEFAULT 0.7 CHECK (temperature >= 0 AND temperature <= 2),
  max_tokens INTEGER NOT NULL DEFAULT 1024,
  top_p DECIMAL(3,2) NOT NULL DEFAULT 1.0 CHECK (top_p >= 0 AND top_p <= 1),
  frequency_penalty DECIMAL(3,2) NOT NULL DEFAULT 0 CHECK (frequency_penalty >= -2 AND frequency_penalty <= 2),
  presence_penalty DECIMAL(3,2) NOT NULL DEFAULT 0 CHECK (presence_penalty >= -2 AND presence_penalty <= 2),
  is_active BOOLEAN NOT NULL DEFAULT true,
  auto_reply_enabled BOOLEAN NOT NULL DEFAULT true,
  handoff_enabled BOOLEAN NOT NULL DEFAULT true,
  business_hours_only BOOLEAN NOT NULL DEFAULT false,
  business_hours_start TIME NOT NULL DEFAULT '09:00',
  business_hours_end TIME NOT NULL DEFAULT '18:00',
  business_days INTEGER[] NOT NULL DEFAULT '{1,2,3,4,5}',
  response_delay_seconds INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_ai_bot_config_tenant ON ai_bot_config(tenant_id);
CREATE INDEX IF NOT EXISTS idx_ai_bot_config_active ON ai_bot_config(is_active);

-- AI Conversations
CREATE TABLE IF NOT EXISTS ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_phone VARCHAR(32) NOT NULL,
  client_name VARCHAR(255),
  whatsapp_session_id VARCHAR(255),
  chat_id UUID,
  status VARCHAR(32) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'transferred', 'closed')),
  priority VARCHAR(16) NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  assigned_agent_id UUID,
  ai_bot_config_id UUID REFERENCES ai_bot_config(id) ON DELETE SET NULL,
  context JSONB DEFAULT '{}',
  metadata JSONB DEFAULT '{}',
  last_message_at TIMESTAMPTZ,
  transferred_at TIMESTAMPTZ,
  transfer_reason TEXT,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_tenant ON ai_conversations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_phone ON ai_conversations(client_phone);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_status ON ai_conversations(status);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_chat ON ai_conversations(chat_id);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_agent ON ai_conversations(assigned_agent_id);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_last_message ON ai_conversations(last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_created ON ai_conversations(created_at DESC);

-- AI Messages
CREATE TABLE IF NOT EXISTS ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  direction VARCHAR(16) NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  sender_type VARCHAR(32) NOT NULL CHECK (sender_type IN ('client', 'ai', 'agent', 'system')),
  sender_id UUID,
  content TEXT NOT NULL,
  content_type VARCHAR(32) NOT NULL DEFAULT 'text' CHECK (content_type IN ('text', 'image', 'audio', 'video', 'document', 'template', 'location')),
  tokens_used INTEGER,
  latency_ms INTEGER,
  model VARCHAR(100),
  sentiment VARCHAR(16) CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  intent VARCHAR(64),
  confidence DECIMAL(4,3) CHECK (confidence >= 0 AND confidence <= 1),
  metadata JSONB DEFAULT '{}',
  external_id VARCHAR(255),
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_tenant ON ai_messages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation ON ai_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_ai_messages_created ON ai_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_messages_sender ON ai_messages(sender_type, sender_id);
CREATE INDEX IF NOT EXISTS idx_ai_messages_external ON ai_messages(external_id);

-- AI Transfer Rules
CREATE TABLE IF NOT EXISTS ai_transfer_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  trigger_type VARCHAR(32) NOT NULL CHECK (trigger_type IN ('keyword', 'sentiment', 'intent', 'no_resolution', 'explicit_request', 'business_hours', 'queue_full')),
  trigger_conditions JSONB NOT NULL DEFAULT '{}',
  keywords TEXT[],
  sentiment_threshold VARCHAR(16) CHECK (sentiment_threshold IN ('any', 'negative', 'very_negative')),
  intent_patterns TEXT[],
  no_resolution_count INTEGER,
  action VARCHAR(32) NOT NULL DEFAULT 'transfer' CHECK (action IN ('transfer', 'notify', 'tag', 'close')),
  target_queue_id UUID,
  target_agent_id UUID,
  priority_override VARCHAR(16) CHECK (priority_override IN ('low', 'normal', 'high', 'urgent')),
  message_template TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_transfer_rules_tenant ON ai_transfer_rules(tenant_id);
CREATE INDEX IF NOT EXISTS idx_ai_transfer_rules_active ON ai_transfer_rules(is_active);
CREATE INDEX IF NOT EXISTS idx_ai_transfer_rules_trigger ON ai_transfer_rules(trigger_type);
CREATE INDEX IF NOT EXISTS idx_ai_transfer_rules_order ON ai_transfer_rules(order_index);

-- Client WhatsApp Activation
CREATE TABLE IF NOT EXISTS client_whatsapp_activation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_phone VARCHAR(32) NOT NULL,
  client_name VARCHAR(255),
  status VARCHAR(32) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'responded', 'activated', 'expired', 'failed')),
  invitation_message TEXT NOT NULL DEFAULT 'Hello! Welcome to our barbershop. Reply YES to start chatting with our AI assistant for quick booking and support.',
  activation_code VARCHAR(32),
  invitation_sent_at TIMESTAMPTZ,
  responded_at TIMESTAMPTZ,
  activated_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  conversation_id UUID REFERENCES ai_conversations(id) ON DELETE SET NULL,
  source VARCHAR(64) DEFAULT 'manual',
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, client_phone)
);

CREATE INDEX IF NOT EXISTS idx_client_whatsapp_activation_tenant ON client_whatsapp_activation(tenant_id);
CREATE INDEX IF NOT EXISTS idx_client_whatsapp_activation_phone ON client_whatsapp_activation(client_phone);
CREATE INDEX IF NOT EXISTS idx_client_whatsapp_activation_status ON client_whatsapp_activation(status);
CREATE INDEX IF NOT EXISTS idx_client_whatsapp_activation_conversation ON client_whatsapp_activation(conversation_id);
CREATE INDEX IF NOT EXISTS idx_client_whatsapp_activation_code ON client_whatsapp_activation(tenant_id, activation_code);

-- Waitlist Entries
CREATE TABLE IF NOT EXISTS waitlist_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_phone VARCHAR(32) NOT NULL,
  client_name VARCHAR(255),
  preferred_service VARCHAR(255),
  preferred_barber_id UUID,
  preferred_date DATE,
  preferred_time_start TIME,
  preferred_time_end TIME,
  urgency VARCHAR(16) NOT NULL DEFAULT 'normal' CHECK (urgency IN ('low', 'normal', 'high')),
  notes TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'notified', 'converted', 'expired', 'cancelled')),
  notification_count INTEGER NOT NULL DEFAULT 0,
  last_notified_at TIMESTAMPTZ,
  converted_to_appointment_id UUID,
  conversation_id UUID REFERENCES ai_conversations(id) ON DELETE SET NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_waitlist_entries_tenant ON waitlist_entries(tenant_id);
CREATE INDEX IF NOT EXISTS idx_waitlist_entries_phone ON waitlist_entries(client_phone);
CREATE INDEX IF NOT EXISTS idx_waitlist_entries_status ON waitlist_entries(status);
CREATE INDEX IF NOT EXISTS idx_waitlist_entries_date ON waitlist_entries(preferred_date);
CREATE INDEX IF NOT EXISTS idx_waitlist_entries_urgency ON waitlist_entries(urgency);
CREATE INDEX IF NOT EXISTS idx_waitlist_entries_created ON waitlist_entries(created_at DESC);

-- Alert Templates
CREATE TABLE IF NOT EXISTS alert_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  alert_type VARCHAR(32) NOT NULL CHECK (alert_type IN ('transfer', 'system', 'business_hours', 'queue_full', 'sentiment_alert', 'custom', 'appointment_confirmation', 'appointment_reminder_1day', 'appointment_reminder_1hour', 'appointment_cancellation', 'appointment_changed', 'loyalty_levelup', 'loyalty_points_expiring', 'loyalty_redemption', 'waitlist_notification', 'special_promotion', 'opt_out', 'opt_in')),
  channel VARCHAR(32) NOT NULL DEFAULT 'whatsapp' CHECK (channel IN ('whatsapp', 'email', 'dashboard', 'push')),
  subject_template VARCHAR(500),
  body_template TEXT NOT NULL,
  variables JSONB DEFAULT '[]',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alert_templates_tenant ON alert_templates(tenant_id);
CREATE INDEX IF NOT EXISTS idx_alert_templates_type ON alert_templates(alert_type);
CREATE INDEX IF NOT EXISTS idx_alert_templates_active ON alert_templates(is_active);

-- Alert Logs
CREATE TABLE IF NOT EXISTS alert_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  alert_template_id UUID REFERENCES alert_templates(id) ON DELETE SET NULL,
  alert_type VARCHAR(32) NOT NULL,
  channel VARCHAR(32) NOT NULL,
  recipient VARCHAR(255) NOT NULL,
  subject TEXT,
  content TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'read')),
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ,
  failure_reason TEXT,
  metadata JSONB DEFAULT '{}',
  related_conversation_id UUID REFERENCES ai_conversations(id) ON DELETE SET NULL,
  related_message_id UUID REFERENCES ai_messages(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alert_logs_tenant ON alert_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_alert_logs_template ON alert_logs(alert_template_id);
CREATE INDEX IF NOT EXISTS idx_alert_logs_status ON alert_logs(status);
CREATE INDEX IF NOT EXISTS idx_alert_logs_created ON alert_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alert_logs_conversation ON alert_logs(related_conversation_id);

-- Foreign key constraints for ai_conversations
ALTER TABLE ai_conversations
  DROP CONSTRAINT IF EXISTS fk_ai_conversations_agent,
  ADD CONSTRAINT fk_ai_conversations_agent FOREIGN KEY (assigned_agent_id) REFERENCES users(id) ON DELETE SET NULL;

-- Foreign key constraints for ai_transfer_rules
ALTER TABLE ai_transfer_rules
  DROP CONSTRAINT IF EXISTS fk_transfer_rules_queue,
  ADD CONSTRAINT fk_transfer_rules_queue FOREIGN KEY (target_queue_id) REFERENCES queues(id) ON DELETE SET NULL;

ALTER TABLE ai_transfer_rules
  DROP CONSTRAINT IF EXISTS fk_transfer_rules_agent,
  ADD CONSTRAINT fk_transfer_rules_agent FOREIGN KEY (target_agent_id) REFERENCES users(id) ON DELETE SET NULL;

-- Foreign key constraints for waitlist_entries
ALTER TABLE waitlist_entries
  DROP CONSTRAINT IF EXISTS fk_waitlist_barber,
  ADD CONSTRAINT fk_waitlist_barber FOREIGN KEY (preferred_barber_id) REFERENCES users(id) ON DELETE SET NULL;

-- Add opt-out columns to client_whatsapp_activation
ALTER TABLE client_whatsapp_activation
ADD COLUMN IF NOT EXISTS alerts_paused_until TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS alerts_opt_out_reason VARCHAR(255),
ADD COLUMN IF NOT EXISTS alerts_opt_out_count INTEGER DEFAULT 0;

-- Add appointment reminder tracking columns (if appointments table exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'appointments') THEN
    ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS reminder_1day_sent BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS reminder_1hour_sent BOOLEAN DEFAULT false;
  END IF;
END $$;

-- Add loyalty points expiry tracking (if loyalty_points table exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'loyalty_points') THEN
    ALTER TABLE loyalty_points
    ADD COLUMN IF NOT EXISTS points_expiry_date DATE,
    ADD COLUMN IF NOT EXISTS expiring_alert_sent BOOLEAN DEFAULT false;
  END IF;
END $$;

-- Create indexes for opt-out queries
CREATE INDEX IF NOT EXISTS idx_client_whatsapp_activation_paused 
  ON client_whatsapp_activation(alerts_paused_until) 
  WHERE alerts_paused_until IS NOT NULL;

-- Comments for documentation
COMMENT ON TABLE ai_bot_config IS 'Configuration for AI assistant bot per tenant';
COMMENT ON TABLE ai_conversations IS 'Conversations handled by AI assistant';
COMMENT ON TABLE ai_messages IS 'Messages within AI conversations';
COMMENT ON TABLE ai_transfer_rules IS 'Rules for transferring conversations from AI to human agents';
COMMENT ON TABLE client_whatsapp_activation IS 'Tracking client opt-in for WhatsApp AI assistant';
COMMENT ON TABLE waitlist_entries IS 'Waitlist for clients when no appointments available';
COMMENT ON TABLE alert_templates IS 'Templates for AI assistant alerts and notifications';
COMMENT ON TABLE alert_logs IS 'Log of sent alerts and notifications';

COMMENT ON COLUMN client_whatsapp_activation.alerts_paused_until IS 'Timestamp until which alerts are paused (opt-out)';
COMMENT ON COLUMN client_whatsapp_activation.alerts_opt_out_count IS 'Number of times client has opted out';
