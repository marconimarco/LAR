-- L.A.R. Smart Network - Schema relazionale PostgreSQL (Google Cloud SQL)
-- Eseguire su PostgreSQL 15+ con estensione pgcrypto abilitata.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Utenti & RBAC
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'member', 'staff', 'guest')),
  name TEXT NOT NULL,
  structure_id UUID NULL,
  email TEXT NOT NULL UNIQUE,
  two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  two_factor_required BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Strutture Agrituristiche L.A.R.
CREATE TABLE IF NOT EXISTS structures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  province TEXT NOT NULL CHECK (province IN ('BO', 'MO', 'FE', 'RA', 'PR', 'PC', 'RE', 'FC', 'RN')),
  address TEXT NOT NULL,
  owner_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'attivo' CHECK (status IN ('attivo', 'in_revisione', 'sospeso')),
  rooms_total INT NOT NULL DEFAULT 6 CHECK (rooms_total >= 0),
  annual_fee_eur NUMERIC(10, 2) NOT NULL DEFAULT 650.00,
  fee_paid BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users
  DROP CONSTRAINT IF EXISTS fk_users_structure;

ALTER TABLE users
  ADD CONSTRAINT fk_users_structure
  FOREIGN KEY (structure_id) REFERENCES structures(id) ON DELETE SET NULL;

-- 3. Prenotazioni & Self Check-in
CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  structure_id UUID NOT NULL REFERENCES structures(id) ON DELETE CASCADE,
  guest_name TEXT NOT NULL,
  guest_email TEXT NULL,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  pin_hash TEXT NULL,
  status TEXT NOT NULL DEFAULT 'in_attesa' CHECK (status IN ('in_attesa', 'confermata', 'annullata')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Voci Menù Digitale QR
CREATE TABLE IF NOT EXISTS menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  structure_id UUID NOT NULL REFERENCES structures(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  allergens TEXT[] NOT NULL DEFAULT '{}',
  price_cents INT NOT NULL CHECK (price_cents >= 0),
  language TEXT NOT NULL DEFAULT 'it' CHECK (language IN ('it', 'en', 'de', 'fr')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Audit ISO & Qualità di Rete
CREATE TABLE IF NOT EXISTS iso_audits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  structure_id UUID NOT NULL REFERENCES structures(id) ON DELETE CASCADE,
  iso_standard TEXT NOT NULL CHECK (iso_standard IN ('ISO_21401', 'ISO_22000', 'ISO_9001')),
  score INT NOT NULL CHECK (score >= 0 AND score <= 100),
  findings JSONB NOT NULL DEFAULT '{}'::jsonb,
  draft_manual TEXT NOT NULL DEFAULT '',
  reviewed_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Registro Prevalenza Agrituristica Regionale (L.R. 4/2009 Emilia-Romagna)
CREATE TABLE IF NOT EXISTS prevalence_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  structure_id UUID NOT NULL REFERENCES structures(id) ON DELETE CASCADE,
  self_produced_pct NUMERIC(5, 2) NOT NULL CHECK (self_produced_pct >= 0 AND self_produced_pct <= 100),
  lar_members_pct NUMERIC(5, 2) NOT NULL CHECK (lar_members_pct >= 0 AND lar_members_pct <= 100),
  third_party_pct NUMERIC(5, 2) NOT NULL CHECK (third_party_pct >= 0 AND third_party_pct <= 100),
  period DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Output AI generati (Tracciabilità AI Act Reg. UE 2024/1689)
CREATE TABLE IF NOT EXISTS ai_outputs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  module TEXT NOT NULL,
  prompt TEXT NOT NULL,
  output TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Decisioni Umane su Output AI (Supervisione Umana Art. 14 AI Act)
CREATE TABLE IF NOT EXISTS ai_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ai_output_id UUID NOT NULL REFERENCES ai_outputs(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'edited', 'rejected')),
  reviewer_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  final_output TEXT NULL,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Messaggi cifrati L.A.R. Secure Vault
CREATE TABLE IF NOT EXISTS vault_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  encrypted_payload TEXT NOT NULL,
  iv TEXT NOT NULL,
  expires_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Log di sicurezza autenticazione & MFA
CREATE TABLE IF NOT EXISTS auth_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  event TEXT NOT NULL,
  ip TEXT NOT NULL DEFAULT '0.0.0.0',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Coda di sincronizzazione offline
CREATE TABLE IF NOT EXISTS sync_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indici su chiavi esterne (FK) e timestamp created_at/decided_at
CREATE INDEX IF NOT EXISTS idx_users_structure_id ON users(structure_id);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_structures_owner_user_id ON structures(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_structures_created_at ON structures(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reservations_structure_id ON reservations(structure_id);
CREATE INDEX IF NOT EXISTS idx_reservations_created_at ON reservations(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_menu_items_structure_id ON menu_items(structure_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_created_at ON menu_items(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_iso_audits_structure_id ON iso_audits(structure_id);
CREATE INDEX IF NOT EXISTS idx_iso_audits_reviewed_by ON iso_audits(reviewed_by);
CREATE INDEX IF NOT EXISTS idx_iso_audits_created_at ON iso_audits(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_prevalence_records_structure_id ON prevalence_records(structure_id);
CREATE INDEX IF NOT EXISTS idx_prevalence_records_created_at ON prevalence_records(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_outputs_user_id ON ai_outputs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_outputs_created_at ON ai_outputs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_decisions_ai_output_id ON ai_decisions(ai_output_id);
CREATE INDEX IF NOT EXISTS idx_ai_decisions_reviewer_id ON ai_decisions(reviewer_id);
CREATE INDEX IF NOT EXISTS idx_ai_decisions_decided_at ON ai_decisions(decided_at DESC);

CREATE INDEX IF NOT EXISTS idx_vault_messages_sender_id ON vault_messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_vault_messages_created_at ON vault_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_vault_messages_expires_at ON vault_messages(expires_at);

CREATE INDEX IF NOT EXISTS idx_auth_logs_user_id ON auth_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_auth_logs_created_at ON auth_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_sync_queue_user_id ON sync_queue(user_id);
CREATE INDEX IF NOT EXISTS idx_sync_queue_created_at ON sync_queue(created_at DESC);

-- Isolamento multi-tenant: Row Level Security (RLS) + viste parametrizzate per struttura
ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE iso_audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE prevalence_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_reservations_tenant ON reservations;
CREATE POLICY rls_reservations_tenant ON reservations
  USING (
    current_setting('app.current_role', true) = 'admin'
    OR structure_id::text = current_setting('app.current_structure_id', true)
  );

DROP POLICY IF EXISTS rls_menu_items_tenant ON menu_items;
CREATE POLICY rls_menu_items_tenant ON menu_items
  USING (
    current_setting('app.current_role', true) IN ('admin', 'guest')
    OR structure_id::text = current_setting('app.current_structure_id', true)
  );

DROP POLICY IF EXISTS rls_iso_audits_tenant ON iso_audits;
CREATE POLICY rls_iso_audits_tenant ON iso_audits
  USING (
    current_setting('app.current_role', true) = 'admin'
    OR structure_id::text = current_setting('app.current_structure_id', true)
  );

DROP POLICY IF EXISTS rls_prevalence_records_tenant ON prevalence_records;
CREATE POLICY rls_prevalence_records_tenant ON prevalence_records
  USING (
    current_setting('app.current_role', true) = 'admin'
    OR structure_id::text = current_setting('app.current_structure_id', true)
  );

CREATE OR REPLACE VIEW v_tenant_reservations AS
SELECT r.*
FROM reservations r
WHERE current_setting('app.current_role', true) = 'admin'
   OR r.structure_id::text = current_setting('app.current_structure_id', true);

CREATE OR REPLACE VIEW v_tenant_iso_audits AS
SELECT a.*
FROM iso_audits a
WHERE current_setting('app.current_role', true) = 'admin'
   OR a.structure_id::text = current_setting('app.current_structure_id', true);

CREATE OR REPLACE VIEW v_tenant_prevalence_records AS
SELECT p.*
FROM prevalence_records p
WHERE current_setting('app.current_role', true) = 'admin'
   OR p.structure_id::text = current_setting('app.current_structure_id', true);
