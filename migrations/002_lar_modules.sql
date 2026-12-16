-- L.A.R. Smart Network - Tabelle operative Neon PostgreSQL (Estensione 002)
-- Copre scambi di rete, eccedenze, smart energy, gift card, adozioni,
-- diario campagna/cantina, manutenzioni, academy, compliance e workspace.

-- 13. Scambi B2B di prodotti tra agriturismi
CREATE TABLE IF NOT EXISTS network_exchanges (
  id TEXT PRIMARY KEY,
  from_agriturismo TEXT NOT NULL,
  to_agriturismo TEXT NOT NULL,
  product TEXT NOT NULL,
  quantity NUMERIC(12, 2) NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'kg',
  estimated_value_eur NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'richiesto' CHECK (status IN ('richiesto', 'in_transito', 'consegnato')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Bacheca Dare (eccedenza) & Avere (urgenza)
CREATE TABLE IF NOT EXISTS surplus_listings (
  id TEXT PRIMARY KEY,
  listing_type TEXT NOT NULL CHECK (listing_type IN ('eccedenza', 'urgenza')),
  agriturismo_id TEXT NOT NULL,
  agriturismo_name TEXT NOT NULL,
  province TEXT NOT NULL DEFAULT '',
  product_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Ortofrutta',
  quantity NUMERIC(12, 2) NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'kg',
  expiry_date TEXT NOT NULL DEFAULT '',
  pickup_window TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'aperto' CHECK (status IN ('aperto', 'prenotato', 'completato')),
  claimed_by_structure TEXT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Consumi energetici e bollette (luce, gas, acqua, fotovoltaico)
CREATE TABLE IF NOT EXISTS energy_readings (
  id TEXT PRIMARY KEY,
  agriturismo_id TEXT NOT NULL,
  agriturismo_name TEXT NOT NULL,
  pod_code TEXT NOT NULL DEFAULT '',
  month_label TEXT NOT NULL,
  utility_type TEXT NOT NULL DEFAULT 'Elettricità',
  consumption_unit TEXT NOT NULL DEFAULT 'kWh',
  kwh_consumed NUMERIC(12, 2) NOT NULL DEFAULT 0,
  kwh_produced_solar NUMERIC(12, 2) NOT NULL DEFAULT 0,
  kwh_shared_cer NUMERIC(12, 2) NOT NULL DEFAULT 0,
  bill_total_eur NUMERIC(12, 2) NOT NULL DEFAULT 0,
  peak_alert BOOLEAN NOT NULL DEFAULT FALSE,
  peak_note TEXT NOT NULL DEFAULT '',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Gift Card digitali L.A.R.
CREATE TABLE IF NOT EXISTS gift_cards (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  amount_eur NUMERIC(10, 2) NOT NULL CHECK (amount_eur > 0),
  remaining_eur NUMERIC(10, 2) NOT NULL CHECK (remaining_eur >= 0),
  recipient_name TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  agriturismo_id TEXT NULL,
  agriturismo_name TEXT NULL,
  province TEXT NULL,
  region TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. Progetti agricoli adottabili
CREATE TABLE IF NOT EXISTS adoptable_projects (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('Filare', 'Alveare', 'Albero')),
  agriturismo_id TEXT NOT NULL,
  agriturismo_name TEXT NOT NULL,
  title TEXT NOT NULL,
  annual_contribution_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  reward_included TEXT NOT NULL DEFAULT '',
  available_units INT NOT NULL DEFAULT 1,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. Adozioni sottoscritte dagli ospiti
CREATE TABLE IF NOT EXISTS adoptions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('Filare', 'Alveare', 'Albero')),
  agriturismo_id TEXT NOT NULL,
  agriturismo_name TEXT NOT NULL,
  adopter_name TEXT NOT NULL,
  dedication TEXT NOT NULL DEFAULT '',
  annual_contribution_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  reward_included TEXT NOT NULL DEFAULT '',
  certificate_code TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. Diario lavori Campagna & Cantina + Calendario
CREATE TABLE IF NOT EXISTS field_logs (
  id TEXT PRIMARY KEY,
  agriturismo_id TEXT NOT NULL,
  agriturismo_name TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  author_role TEXT NOT NULL DEFAULT 'member',
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  quantity_label TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  scheduled_date TEXT NOT NULL DEFAULT '',
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. Scadenze manutenzione mezzi & impianti
CREATE TABLE IF NOT EXISTS maintenance_items (
  id TEXT PRIMARY KEY,
  agriturismo_id TEXT NOT NULL,
  agriturismo_name TEXT NOT NULL,
  asset_name TEXT NOT NULL,
  category TEXT NOT NULL,
  due_date TEXT NOT NULL,
  interval_months INT NOT NULL DEFAULT 12,
  meter_reading TEXT NOT NULL DEFAULT '',
  last_completed_at TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. Scambio e prenotazione attrezzature tra agriturismi
CREATE TABLE IF NOT EXISTS equipment_bookings (
  id TEXT PRIMARY KEY,
  equipment_id TEXT NOT NULL,
  equipment_name TEXT NOT NULL,
  owner_agriturismo_name TEXT NOT NULL,
  borrower_agriturismo_name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'prenotata' CHECK (status IN ('prenotata', 'restituita')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. Corsi, manuali operativi e quiz creati dal proprietario (Academy Interna)
CREATE TABLE IF NOT EXISTS academy_courses (
  id TEXT PRIMARY KEY,
  topic TEXT NOT NULL,
  title TEXT NOT NULL,
  duration_minutes INT NOT NULL DEFAULT 15,
  summary TEXT NOT NULL DEFAULT '',
  key_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  manual_sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  fallback_quiz JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 23. Completamenti quiz Academy
CREATE TABLE IF NOT EXISTS academy_completions (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL,
  learner_email TEXT NOT NULL DEFAULT '',
  learner_name TEXT NOT NULL DEFAULT '',
  score INT NOT NULL DEFAULT 0,
  total INT NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 24. Checklist & registri Compliance (ISO, NIS2, Fornitori ICT, Incidenti, AI Act/GDPR)
CREATE TABLE IF NOT EXISTS compliance_records (
  id TEXT PRIMARY KEY,
  record_kind TEXT NOT NULL CHECK (record_kind IN ('iso_checklist', 'nis2_checklist', 'ict_supplier', 'nis2_incident', 'legal_section')),
  structure_scope TEXT NOT NULL DEFAULT 'ALL',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 25. Stato persistente moduli operativi complementari (Bandi, Danni Meteo, Eventi, Turni, Circolare, Vault, Fidelity)
CREATE TABLE IF NOT EXISTS network_workspace_state (
  module_key TEXT PRIMARY KEY,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_network_exchanges_requested_at ON network_exchanges(requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_surplus_listings_created_at ON surplus_listings(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_energy_readings_agriturismo_id ON energy_readings(agriturismo_id);
CREATE INDEX IF NOT EXISTS idx_energy_readings_recorded_at ON energy_readings(recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_gift_cards_created_at ON gift_cards(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_adoptions_created_at ON adoptions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_field_logs_agriturismo_id ON field_logs(agriturismo_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_items_due_date ON maintenance_items(due_date ASC);
CREATE INDEX IF NOT EXISTS idx_equipment_bookings_created_at ON equipment_bookings(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_academy_courses_created_at ON academy_courses(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_compliance_records_kind ON compliance_records(record_kind);
