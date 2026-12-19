-- L.A.R. Smart Network - Estensione Relazionale Completa 003 (PostgreSQL / Neon)
-- Crea tabelle SQL dedicate con colonne tipizzate, Foreign Key reali e indici secondari
-- per ogni modulo dell'applicazione precedentemente salvato solo in JSONB.
-- Completamente idempotente e compatibile con il driver HTTPS @neondatabase/serverless.

-- ============================================================================
-- A. COLLEGAMENTI FOREIGN KEY & INDICI SULLE TABELLE ESISTENTI (001 & 002)
-- ============================================================================

ALTER TABLE copilot_docs
  ADD COLUMN IF NOT EXISTS structure_uuid UUID NULL;
ALTER TABLE copilot_docs DROP CONSTRAINT IF EXISTS fk_copilot_docs_structure;
ALTER TABLE copilot_docs
  ADD CONSTRAINT fk_copilot_docs_structure
  FOREIGN KEY (structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_copilot_docs_structure_uuid ON copilot_docs(structure_uuid);

ALTER TABLE network_exchanges
  ADD COLUMN IF NOT EXISTS from_structure_uuid UUID NULL;
ALTER TABLE network_exchanges
  ADD COLUMN IF NOT EXISTS to_structure_uuid UUID NULL;
ALTER TABLE network_exchanges DROP CONSTRAINT IF EXISTS fk_network_exchanges_from_structure;
ALTER TABLE network_exchanges
  ADD CONSTRAINT fk_network_exchanges_from_structure
  FOREIGN KEY (from_structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
ALTER TABLE network_exchanges DROP CONSTRAINT IF EXISTS fk_network_exchanges_to_structure;
ALTER TABLE network_exchanges
  ADD CONSTRAINT fk_network_exchanges_to_structure
  FOREIGN KEY (to_structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_network_exchanges_from_uuid ON network_exchanges(from_structure_uuid);
CREATE INDEX IF NOT EXISTS idx_network_exchanges_to_uuid ON network_exchanges(to_structure_uuid);
CREATE INDEX IF NOT EXISTS idx_network_exchanges_status ON network_exchanges(status);

ALTER TABLE surplus_listings
  ADD COLUMN IF NOT EXISTS structure_uuid UUID NULL;
ALTER TABLE surplus_listings
  ADD COLUMN IF NOT EXISTS claimed_by_structure_uuid UUID NULL;
ALTER TABLE surplus_listings DROP CONSTRAINT IF EXISTS fk_surplus_listings_structure;
ALTER TABLE surplus_listings
  ADD CONSTRAINT fk_surplus_listings_structure
  FOREIGN KEY (structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
ALTER TABLE surplus_listings DROP CONSTRAINT IF EXISTS fk_surplus_listings_claimed_by;
ALTER TABLE surplus_listings
  ADD CONSTRAINT fk_surplus_listings_claimed_by
  FOREIGN KEY (claimed_by_structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_surplus_listings_agriturismo_id ON surplus_listings(agriturismo_id);
CREATE INDEX IF NOT EXISTS idx_surplus_listings_structure_uuid ON surplus_listings(structure_uuid);
CREATE INDEX IF NOT EXISTS idx_surplus_listings_status ON surplus_listings(status);

ALTER TABLE energy_readings
  ADD COLUMN IF NOT EXISTS structure_uuid UUID NULL;
ALTER TABLE energy_readings DROP CONSTRAINT IF EXISTS fk_energy_readings_structure;
ALTER TABLE energy_readings
  ADD CONSTRAINT fk_energy_readings_structure
  FOREIGN KEY (structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_energy_readings_structure_uuid ON energy_readings(structure_uuid);
CREATE INDEX IF NOT EXISTS idx_energy_readings_utility_type ON energy_readings(utility_type);

ALTER TABLE gift_cards
  ADD COLUMN IF NOT EXISTS structure_uuid UUID NULL;
ALTER TABLE gift_cards DROP CONSTRAINT IF EXISTS fk_gift_cards_structure;
ALTER TABLE gift_cards
  ADD CONSTRAINT fk_gift_cards_structure
  FOREIGN KEY (structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_gift_cards_agriturismo_id ON gift_cards(agriturismo_id);
CREATE INDEX IF NOT EXISTS idx_gift_cards_structure_uuid ON gift_cards(structure_uuid);

ALTER TABLE adoptable_projects
  ADD COLUMN IF NOT EXISTS structure_uuid UUID NULL;
ALTER TABLE adoptable_projects DROP CONSTRAINT IF EXISTS fk_adoptable_projects_structure;
ALTER TABLE adoptable_projects
  ADD CONSTRAINT fk_adoptable_projects_structure
  FOREIGN KEY (structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_adoptable_projects_agriturismo_id ON adoptable_projects(agriturismo_id);
CREATE INDEX IF NOT EXISTS idx_adoptable_projects_structure_uuid ON adoptable_projects(structure_uuid);

ALTER TABLE adoptions
  ADD COLUMN IF NOT EXISTS structure_uuid UUID NULL;
ALTER TABLE adoptions DROP CONSTRAINT IF EXISTS fk_adoptions_structure;
ALTER TABLE adoptions
  ADD CONSTRAINT fk_adoptions_structure
  FOREIGN KEY (structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_adoptions_agriturismo_id ON adoptions(agriturismo_id);
CREATE INDEX IF NOT EXISTS idx_adoptions_structure_uuid ON adoptions(structure_uuid);

ALTER TABLE field_logs
  ADD COLUMN IF NOT EXISTS structure_uuid UUID NULL;
ALTER TABLE field_logs DROP CONSTRAINT IF EXISTS fk_field_logs_structure;
ALTER TABLE field_logs
  ADD CONSTRAINT fk_field_logs_structure
  FOREIGN KEY (structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_field_logs_structure_uuid ON field_logs(structure_uuid);
CREATE INDEX IF NOT EXISTS idx_field_logs_category ON field_logs(category);

ALTER TABLE maintenance_items
  ADD COLUMN IF NOT EXISTS structure_uuid UUID NULL;
ALTER TABLE maintenance_items DROP CONSTRAINT IF EXISTS fk_maintenance_items_structure;
ALTER TABLE maintenance_items
  ADD CONSTRAINT fk_maintenance_items_structure
  FOREIGN KEY (structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_maintenance_items_agriturismo_id ON maintenance_items(agriturismo_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_items_structure_uuid ON maintenance_items(structure_uuid);

ALTER TABLE equipment_bookings
  ADD COLUMN IF NOT EXISTS owner_structure_uuid UUID NULL;
ALTER TABLE equipment_bookings
  ADD COLUMN IF NOT EXISTS borrower_structure_uuid UUID NULL;
ALTER TABLE equipment_bookings DROP CONSTRAINT IF EXISTS fk_equipment_bookings_owner;
ALTER TABLE equipment_bookings
  ADD CONSTRAINT fk_equipment_bookings_owner
  FOREIGN KEY (owner_structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
ALTER TABLE equipment_bookings DROP CONSTRAINT IF EXISTS fk_equipment_bookings_borrower;
ALTER TABLE equipment_bookings
  ADD CONSTRAINT fk_equipment_bookings_borrower
  FOREIGN KEY (borrower_structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_equipment_bookings_equipment_id ON equipment_bookings(equipment_id);
CREATE INDEX IF NOT EXISTS idx_equipment_bookings_owner_uuid ON equipment_bookings(owner_structure_uuid);
CREATE INDEX IF NOT EXISTS idx_equipment_bookings_borrower_uuid ON equipment_bookings(borrower_structure_uuid);

ALTER TABLE academy_completions
  ADD COLUMN IF NOT EXISTS user_uuid UUID NULL;
ALTER TABLE academy_completions DROP CONSTRAINT IF EXISTS fk_academy_completions_course;
ALTER TABLE academy_completions
  ADD CONSTRAINT fk_academy_completions_course
  FOREIGN KEY (course_id) REFERENCES academy_courses(id) ON DELETE CASCADE NOT VALID;
ALTER TABLE academy_completions DROP CONSTRAINT IF EXISTS fk_academy_completions_user;
ALTER TABLE academy_completions
  ADD CONSTRAINT fk_academy_completions_user
  FOREIGN KEY (user_uuid) REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_academy_completions_course_id ON academy_completions(course_id);
CREATE INDEX IF NOT EXISTS idx_academy_completions_user_uuid ON academy_completions(user_uuid);

ALTER TABLE compliance_records
  ADD COLUMN IF NOT EXISTS structure_uuid UUID NULL;
ALTER TABLE compliance_records DROP CONSTRAINT IF EXISTS fk_compliance_records_structure;
ALTER TABLE compliance_records
  ADD CONSTRAINT fk_compliance_records_structure
  FOREIGN KEY (structure_uuid) REFERENCES structures(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_compliance_records_structure_uuid ON compliance_records(structure_uuid);

-- ============================================================================
-- B. NUOVE TABELLE RELAZIONALI DEDICATE (EX network_workspace_state)
-- ============================================================================

-- 26. Bandi nazionali e regionali
CREATE TABLE IF NOT EXISTS grants (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL DEFAULT '',
  program TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  focus_area TEXT NOT NULL DEFAULT 'Qualità & Digitale',
  aid_intensity_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  max_grant_eur NUMERIC(12, 2) NOT NULL DEFAULT 0,
  deadline_label TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT 'Nazionale',
  eligible_provinces TEXT[] NOT NULL DEFAULT '{}',
  eligible_cities TEXT[] NOT NULL DEFAULT '{}',
  summary TEXT NOT NULL DEFAULT '',
  published BOOLEAN NOT NULL DEFAULT TRUE,
  staff_note TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_grants_region ON grants(region);
CREATE INDEX IF NOT EXISTS idx_grants_published ON grants(published);

-- 27. Dossier / Pratiche Bandi per agriturismo
CREATE TABLE IF NOT EXISTS grant_dossiers (
  id TEXT PRIMARY KEY,
  grant_id TEXT NULL REFERENCES grants(id) ON DELETE SET NULL,
  grant_title TEXT NOT NULL,
  agriturismo_id TEXT NOT NULL,
  structure_uuid UUID NULL REFERENCES structures(id) ON DELETE SET NULL,
  agriturismo_name TEXT NOT NULL DEFAULT '',
  compatibility_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  estimated_grant_eur NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'in_preparazione' CHECK (status IN ('in_preparazione', 'inviato')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_grant_dossiers_grant_id ON grant_dossiers(grant_id);
CREATE INDEX IF NOT EXISTS idx_grant_dossiers_structure_uuid ON grant_dossiers(structure_uuid);

-- 28. Eventi e degustazioni
CREATE TABLE IF NOT EXISTS farm_events (
  id TEXT PRIMARY KEY,
  agriturismo_id TEXT NOT NULL,
  structure_uuid UUID NULL REFERENCES structures(id) ON DELETE SET NULL,
  agriturismo_name TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  date_label TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Degustazione',
  seats_left INT NOT NULL DEFAULT 0 CHECK (seats_left >= 0),
  price_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_farm_events_structure_uuid ON farm_events(structure_uuid);
CREATE INDEX IF NOT EXISTS idx_farm_events_agriturismo_id ON farm_events(agriturismo_id);

-- 29. Prenotazioni eventi
CREATE TABLE IF NOT EXISTS booked_events (
  event_id TEXT PRIMARY KEY REFERENCES farm_events(id) ON DELETE CASCADE,
  booked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 30. Foto danni meteo ARPAE (geolocalizzate con impronta SHA-256)
CREATE TABLE IF NOT EXISTS damage_photos (
  id TEXT PRIMARY KEY,
  agriturismo_id TEXT NOT NULL,
  structure_uuid UUID NULL REFERENCES structures(id) ON DELETE SET NULL,
  agriturismo_name TEXT NOT NULL DEFAULT '',
  event_type TEXT NOT NULL,
  asset_affected TEXT NOT NULL DEFAULT '',
  latitude NUMERIC(10, 7) NOT NULL DEFAULT 0,
  longitude NUMERIC(10, 7) NOT NULL DEFAULT 0,
  gps_accuracy_label TEXT NOT NULL DEFAULT '',
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  timestamp_display TEXT NOT NULL DEFAULT '',
  sha256_fingerprint TEXT NOT NULL DEFAULT '',
  photo_data_url TEXT NULL,
  notes TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_damage_photos_structure_uuid ON damage_photos(structure_uuid);
CREATE INDEX IF NOT EXISTS idx_damage_photos_captured_at ON damage_photos(captured_at DESC);

-- 31. Registro Economia Circolare & codici CER
CREATE TABLE IF NOT EXISTS circular_waste_entries (
  id TEXT PRIMARY KEY,
  agriturismo_id TEXT NOT NULL,
  structure_uuid UUID NULL REFERENCES structures(id) ON DELETE SET NULL,
  agriturismo_name TEXT NOT NULL DEFAULT '',
  stream_type TEXT NOT NULL,
  material_label TEXT NOT NULL,
  cer_code TEXT NOT NULL DEFAULT '',
  quantity_kg NUMERIC(12, 2) NOT NULL DEFAULT 0,
  destination TEXT NOT NULL DEFAULT 'scambio_socio_lar',
  partner_name TEXT NOT NULL DEFAULT '',
  co2_saved_kg NUMERIC(12, 2) NOT NULL DEFAULT 0,
  iso_21401_points NUMERIC(6, 2) NOT NULL DEFAULT 0,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'disponibile' CHECK (status IN ('disponibile', 'prenotato_socio', 'conferito'))
);
CREATE INDEX IF NOT EXISTS idx_circular_waste_structure_uuid ON circular_waste_entries(structure_uuid);
CREATE INDEX IF NOT EXISTS idx_circular_waste_cer_code ON circular_waste_entries(cer_code);
CREATE INDEX IF NOT EXISTS idx_circular_waste_recorded_at ON circular_waste_entries(recorded_at DESC);

-- 32. Turni staff
CREATE TABLE IF NOT EXISTS staff_shifts (
  id TEXT PRIMARY KEY,
  agriturismo_id TEXT NOT NULL,
  structure_uuid UUID NULL REFERENCES structures(id) ON DELETE SET NULL,
  staff_name TEXT NOT NULL,
  area TEXT NOT NULL,
  shift_date TEXT NOT NULL,
  start_time TEXT NOT NULL DEFAULT '',
  end_time TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'programmato' CHECK (status IN ('programmato', 'completato'))
);
CREATE INDEX IF NOT EXISTS idx_staff_shifts_structure_uuid ON staff_shifts(structure_uuid);
CREATE INDEX IF NOT EXISTS idx_staff_shifts_shift_date ON staff_shifts(shift_date DESC);

-- 33. Registro Istituzionale Questura (Alloggiati Web 168 char) & ISTAT Ross 1000
CREATE TABLE IF NOT EXISTS institutional_guest_records (
  id TEXT PRIMARY KEY,
  agriturismo_id TEXT NOT NULL,
  structure_uuid UUID NULL REFERENCES structures(id) ON DELETE SET NULL,
  agriturismo_name TEXT NOT NULL DEFAULT '',
  istat_structure_code TEXT NOT NULL DEFAULT '',
  surname TEXT NOT NULL,
  first_name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('M', 'F')),
  birth_date TEXT NOT NULL DEFAULT '',
  birth_place TEXT NOT NULL DEFAULT '',
  birth_municipality_code TEXT NULL,
  birth_province_code TEXT NULL,
  birth_country_code TEXT NULL,
  residence TEXT NULL,
  citizenship TEXT NOT NULL DEFAULT '',
  citizenship_code TEXT NULL,
  document_type TEXT NOT NULL DEFAULT '',
  document_number TEXT NOT NULL DEFAULT '',
  issuing_authority TEXT NOT NULL DEFAULT '',
  issuing_place_code TEXT NULL,
  arrival_date TEXT NOT NULL DEFAULT '',
  nights_count INT NOT NULL DEFAULT 1,
  guest_kind_code TEXT NOT NULL DEFAULT '16' CHECK (guest_kind_code IN ('16', '17', '18', '19', '20')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_institutional_guests_structure_uuid ON institutional_guest_records(structure_uuid);
CREATE INDEX IF NOT EXISTS idx_institutional_guests_arrival_date ON institutional_guest_records(arrival_date DESC);

-- 34. Tabelle codici ministeriali importate (Comuni, Stati, Documenti, Alloggiati, Tipi Alloggio)
CREATE TABLE IF NOT EXISTS institutional_code_tables (
  table_key TEXT PRIMARY KEY,
  entries JSONB NOT NULL DEFAULT '[]'::jsonb,
  imported_at TIMESTAMPTZ NULL,
  source_note TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 35. Navetta bagagli cicloturisti
CREATE TABLE IF NOT EXISTS luggage_transfers (
  id TEXT PRIMARY KEY,
  from_agriturismo TEXT NOT NULL,
  to_agriturismo TEXT NOT NULL,
  from_structure_uuid UUID NULL REFERENCES structures(id) ON DELETE SET NULL,
  to_structure_uuid UUID NULL REFERENCES structures(id) ON DELETE SET NULL,
  traveler_name TEXT NOT NULL,
  transfer_date TEXT NOT NULL,
  bags_count INT NOT NULL DEFAULT 1,
  route_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'prenotato' CHECK (status IN ('prenotato', 'in_viaggio', 'consegnato')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_luggage_transfers_from_uuid ON luggage_transfers(from_structure_uuid);
CREATE INDEX IF NOT EXISTS idx_luggage_transfers_to_uuid ON luggage_transfers(to_structure_uuid);

-- 36. Ordini tavolo & bottega
CREATE TABLE IF NOT EXISTS table_orders (
  id TEXT PRIMARY KEY,
  agriturismo_id TEXT NULL,
  structure_uuid UUID NULL REFERENCES structures(id) ON DELETE SET NULL,
  agriturismo_name TEXT NOT NULL DEFAULT '',
  table_number TEXT NOT NULL DEFAULT '',
  lot_code TEXT NOT NULL DEFAULT '',
  product_name TEXT NOT NULL DEFAULT '',
  quantity INT NOT NULL DEFAULT 1,
  guest_name TEXT NOT NULL DEFAULT '',
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  cashback_earned_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'registrato',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE table_orders ADD COLUMN IF NOT EXISTS lot_code TEXT NOT NULL DEFAULT '';
ALTER TABLE table_orders ADD COLUMN IF NOT EXISTS product_name TEXT NOT NULL DEFAULT '';
ALTER TABLE table_orders ADD COLUMN IF NOT EXISTS quantity INT NOT NULL DEFAULT 1;
ALTER TABLE table_orders ADD COLUMN IF NOT EXISTS cashback_earned_eur NUMERIC(10, 2) NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_table_orders_structure_uuid ON table_orders(structure_uuid);
CREATE INDEX IF NOT EXISTS idx_table_orders_created_at ON table_orders(created_at DESC);

-- 37. Recensioni ospiti
CREATE TABLE IF NOT EXISTS guest_reviews (
  id TEXT PRIMARY KEY,
  structure_uuid UUID NULL REFERENCES structures(id) ON DELETE SET NULL,
  platform TEXT NOT NULL,
  author_name TEXT NOT NULL,
  rating NUMERIC(3, 1) NOT NULL DEFAULT 5.0,
  date_label TEXT NOT NULL DEFAULT '',
  review_text TEXT NOT NULL DEFAULT '',
  reply_draft TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_guest_reviews_platform ON guest_reviews(platform);

-- 38. Percorsi logistici ottimizzati (QUBO / Quantum routing)
CREATE TABLE IF NOT EXISTS quantum_routes (
  id TEXT PRIMARY KEY,
  depot_name TEXT NOT NULL,
  ordered_stops TEXT[] NOT NULL DEFAULT '{}',
  total_distance_km NUMERIC(10, 2) NOT NULL DEFAULT 0,
  baseline_distance_km NUMERIC(10, 2) NOT NULL DEFAULT 0,
  qubo_energy NUMERIC(12, 4) NOT NULL DEFAULT 0,
  iterations INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_quantum_routes_created_at ON quantum_routes(created_at DESC);

-- 39. Documenti cifrati AES-GCM 256 / PQC hybrid
CREATE TABLE IF NOT EXISTS encrypted_vault_documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  agriturismo_name TEXT NOT NULL DEFAULT '',
  structure_uuid UUID NULL REFERENCES structures(id) ON DELETE SET NULL,
  algorithm TEXT NOT NULL DEFAULT 'AES-GCM-256',
  pqc_hybrid_mode TEXT NOT NULL DEFAULT '',
  iv_base64 TEXT NOT NULL,
  ciphertext_base64 TEXT NOT NULL,
  sha256_digest TEXT NOT NULL,
  key_fingerprint TEXT NOT NULL,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_encrypted_docs_structure_uuid ON encrypted_vault_documents(structure_uuid);

-- 40 & 41. Portafoglio Fidelity & movimenti cashback
CREATE TABLE IF NOT EXISTS fidelity_wallets (
  passport_code TEXT PRIMARY KEY,
  holder_name TEXT NOT NULL DEFAULT '',
  balance_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  tier_label TEXT NOT NULL DEFAULT 'Base',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fidelity_movements (
  id TEXT PRIMARY KEY,
  wallet_code TEXT NOT NULL REFERENCES fidelity_wallets(passport_code) ON DELETE CASCADE,
  label TEXT NOT NULL,
  amount_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  kind TEXT NOT NULL CHECK (kind IN ('accredito', 'utilizzo')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_fidelity_movements_wallet_code ON fidelity_movements(wallet_code);

-- 42. Stato checklist Modalità Emergenza
CREATE TABLE IF NOT EXISTS emergency_checklist_states (
  step_id TEXT PRIMARY KEY,
  checked BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 43. Metadati e date ultime verifiche normative (ISO, NIS2, Legale, Bandi)
CREATE TABLE IF NOT EXISTS system_meta_timestamps (
  meta_key TEXT PRIMARY KEY,
  meta_value TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- C. COLLEGAMENTO AUTOMATICO RECORD ESISTENTI ALLE FOREIGN KEY structures(id)
-- ============================================================================

UPDATE copilot_docs d
SET structure_uuid = s.id
FROM structures s
WHERE d.structure_uuid IS NULL
  AND d.topic_type = 'agriturismo'
  AND LOWER(d.target_name) = LOWER(s.name);

UPDATE surplus_listings x
SET structure_uuid = s.id
FROM structures s
WHERE x.structure_uuid IS NULL
  AND (x.agriturismo_id = s.slug OR x.agriturismo_id = s.id::text OR LOWER(x.agriturismo_name) = LOWER(s.name));

UPDATE energy_readings x
SET structure_uuid = s.id
FROM structures s
WHERE x.structure_uuid IS NULL
  AND (x.agriturismo_id = s.slug OR x.agriturismo_id = s.id::text OR LOWER(x.agriturismo_name) = LOWER(s.name));

UPDATE gift_cards x
SET structure_uuid = s.id
FROM structures s
WHERE x.structure_uuid IS NULL
  AND (x.agriturismo_id = s.slug OR x.agriturismo_id = s.id::text OR (x.agriturismo_name IS NOT NULL AND LOWER(x.agriturismo_name) = LOWER(s.name)));

UPDATE adoptable_projects x
SET structure_uuid = s.id
FROM structures s
WHERE x.structure_uuid IS NULL
  AND (x.agriturismo_id = s.slug OR x.agriturismo_id = s.id::text OR LOWER(x.agriturismo_name) = LOWER(s.name));

UPDATE adoptions x
SET structure_uuid = s.id
FROM structures s
WHERE x.structure_uuid IS NULL
  AND (x.agriturismo_id = s.slug OR x.agriturismo_id = s.id::text OR LOWER(x.agriturismo_name) = LOWER(s.name));

UPDATE field_logs x
SET structure_uuid = s.id
FROM structures s
WHERE x.structure_uuid IS NULL
  AND (x.agriturismo_id = s.slug OR x.agriturismo_id = s.id::text OR LOWER(x.agriturismo_name) = LOWER(s.name));

UPDATE maintenance_items x
SET structure_uuid = s.id
FROM structures s
WHERE x.structure_uuid IS NULL
  AND (x.agriturismo_id = s.slug OR x.agriturismo_id = s.id::text OR LOWER(x.agriturismo_name) = LOWER(s.name));

UPDATE network_exchanges x
SET from_structure_uuid = s.id
FROM structures s
WHERE x.from_structure_uuid IS NULL
  AND LOWER(x.from_agriturismo) = LOWER(s.name);

UPDATE network_exchanges x
SET to_structure_uuid = s.id
FROM structures s
WHERE x.to_structure_uuid IS NULL
  AND LOWER(x.to_agriturismo) = LOWER(s.name);

UPDATE equipment_bookings x
SET owner_structure_uuid = s.id
FROM structures s
WHERE x.owner_structure_uuid IS NULL
  AND LOWER(x.owner_agriturismo_name) = LOWER(s.name);

UPDATE equipment_bookings x
SET borrower_structure_uuid = s.id
FROM structures s
WHERE x.borrower_structure_uuid IS NULL
  AND LOWER(x.borrower_agriturismo_name) = LOWER(s.name);

UPDATE compliance_records c
SET structure_uuid = s.id
FROM structures s
WHERE c.structure_uuid IS NULL
  AND c.structure_scope <> 'ALL'
  AND (c.structure_scope = s.slug OR c.structure_scope = s.id::text);
