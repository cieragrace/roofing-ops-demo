-- Roofing Operations Demo: SQLite schema.
-- All data is fictional. Money is INTEGER cents. Dates are ISO-8601 TEXT (YYYY-MM-DD).
-- Built into public/demo.db by scripts/build-db.ts and opened in the browser with sql.js.

PRAGMA foreign_keys = ON;

-- Key/value settings, e.g. demo_today (the fixed "today" every report is measured from).
CREATE TABLE meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
) WITHOUT ROWID;

-- ---------------------------------------------------------------- people

CREATE TABLE pms (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  first_name TEXT NOT NULL,
  initials   TEXT NOT NULL,
  territory  TEXT NOT NULL,
  email      TEXT NOT NULL UNIQUE,
  phone      TEXT NOT NULL,
  sort_order INTEGER NOT NULL UNIQUE
) WITHOUT ROWID;

CREATE TABLE contractors (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL UNIQUE,
  trade        TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  email        TEXT NOT NULL,
  phone        TEXT NOT NULL,
  address      TEXT NOT NULL,
  city_line    TEXT NOT NULL,
  terms_days   INTEGER NOT NULL CHECK (terms_days BETWEEN 0 AND 90),
  since        TEXT NOT NULL CHECK (since GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  sort_order   INTEGER NOT NULL UNIQUE
) WITHOUT ROWID;

-- ---------------------------------------------------------------- contractor compliance

-- Which document types each contractor must keep on file (a license only for trades that need one).
CREATE TABLE contractor_required_documents (
  contractor_id TEXT NOT NULL REFERENCES contractors (id) ON DELETE CASCADE,
  doc_type      TEXT NOT NULL CHECK (doc_type IN ('w9', 'coi', 'workers_comp', 'agreement', 'license')),
  PRIMARY KEY (contractor_id, doc_type)
) WITHOUT ROWID;

-- One current document per required type. A missing document is the absence of a row.
-- Only the W-9 has no expiration; every other type renews.
CREATE TABLE contractor_documents (
  id            INTEGER PRIMARY KEY,
  contractor_id TEXT NOT NULL,
  doc_type      TEXT NOT NULL,
  carrier       TEXT,
  reference     TEXT,
  is_exemption  INTEGER NOT NULL DEFAULT 0 CHECK (is_exemption IN (0, 1)),
  received_on   TEXT NOT NULL CHECK (received_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  expires_on    TEXT CHECK (expires_on IS NULL OR expires_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  UNIQUE (contractor_id, doc_type),
  FOREIGN KEY (contractor_id, doc_type) REFERENCES contractor_required_documents (contractor_id, doc_type) ON DELETE CASCADE,
  CHECK ((doc_type = 'w9') = (expires_on IS NULL)),
  CHECK (is_exemption = 0 OR doc_type = 'workers_comp'),
  CHECK (expires_on IS NULL OR expires_on >= received_on)
);

CREATE INDEX idx_contractor_documents_expiry ON contractor_documents (expires_on);

-- ---------------------------------------------------------------- materials

CREATE TABLE price_items (
  id               TEXT PRIMARY KEY,
  sku              TEXT NOT NULL UNIQUE,
  name             TEXT NOT NULL,
  category         TEXT NOT NULL CHECK (category IN ('Shingles', 'Underlayment', 'Ventilation', 'Flashing', 'Fasteners', 'Accessories')),
  unit             TEXT NOT NULL,
  price_cents      INTEGER NOT NULL CHECK (price_cents >= 0),
  coverage         TEXT,
  units_per_square REAL CHECK (units_per_square IS NULL OR units_per_square > 0),
  sort_order       INTEGER NOT NULL UNIQUE
) WITHOUT ROWID;

CREATE TABLE inventory (
  item_id       TEXT PRIMARY KEY REFERENCES price_items (id) ON DELETE CASCADE,
  on_hand       INTEGER NOT NULL CHECK (on_hand >= 0),
  reorder_point INTEGER NOT NULL CHECK (reorder_point >= 0),
  location      TEXT NOT NULL,
  last_counted  TEXT NOT NULL CHECK (last_counted GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
) WITHOUT ROWID;

-- ---------------------------------------------------------------- municipalities

CREATE TABLE municipalities (
  id                     TEXT PRIMARY KEY,
  name                   TEXT NOT NULL UNIQUE,
  county                 TEXT NOT NULL,
  code_edition           TEXT NOT NULL,
  -- 0 where a re-roof needs no permit (the municipality takes a job notice instead).
  reroof_permit_required INTEGER NOT NULL CHECK (reroof_permit_required IN (0, 1)),
  permit_fee_cents       INTEGER NOT NULL CHECK (permit_fee_cents >= 0),
  permit_turnaround_days INTEGER NOT NULL CHECK (permit_turnaround_days >= 0),
  permit_portal          TEXT NOT NULL,
  sort_order             INTEGER NOT NULL UNIQUE,
  -- No permit means no permit fee.
  CHECK (reroof_permit_required = 1 OR permit_fee_cents = 0)
) WITHOUT ROWID;

-- Building inspectors, each working for one municipality.
CREATE TABLE inspectors (
  id      INTEGER PRIMARY KEY,
  muni_id TEXT NOT NULL REFERENCES municipalities (id) ON DELETE CASCADE,
  name    TEXT NOT NULL,
  UNIQUE (muni_id, name)
);

CREATE TABLE licenses (
  id         INTEGER PRIMARY KEY,
  muni_id    TEXT NOT NULL UNIQUE REFERENCES municipalities (id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  number     TEXT NOT NULL UNIQUE CHECK (number LIKE 'DEMO-%'),
  issued     TEXT NOT NULL,
  expiration TEXT NOT NULL,
  CHECK (expiration > issued)
);

CREATE TABLE code_notes (
  muni_id  TEXT NOT NULL REFERENCES municipalities (id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 1),
  note     TEXT NOT NULL,
  PRIMARY KEY (muni_id, position)
) WITHOUT ROWID;

CREATE TABLE permit_steps (
  muni_id  TEXT NOT NULL REFERENCES municipalities (id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 1),
  step     TEXT NOT NULL,
  PRIMARY KEY (muni_id, position)
) WITHOUT ROWID;

-- Which inspections each municipality requires.
CREATE TABLE inspection_requirements (
  muni_id  TEXT NOT NULL REFERENCES municipalities (id) ON DELETE CASCADE,
  type     TEXT NOT NULL CHECK (type IN ('mid-roof', 'final', 'ladder')),
  required INTEGER NOT NULL CHECK (required IN (0, 1)),
  note     TEXT NOT NULL,
  PRIMARY KEY (muni_id, type)
) WITHOUT ROWID;

-- ---------------------------------------------------------------- jobs

CREATE TABLE stages (
  id       TEXT PRIMARY KEY,
  label    TEXT NOT NULL,
  position INTEGER NOT NULL UNIQUE
) WITHOUT ROWID;

CREATE TABLE jobs (
  id              TEXT PRIMARY KEY,
  number          TEXT NOT NULL UNIQUE,
  customer        TEXT NOT NULL,
  address         TEXT NOT NULL,
  town            TEXT NOT NULL,
  muni_id         TEXT NOT NULL REFERENCES municipalities (id),
  pm_id           TEXT NOT NULL REFERENCES pms (id),
  type            TEXT NOT NULL CHECK (type IN ('replace', 'repair')),
  squares         REAL NOT NULL CHECK (squares > 0),
  shingle_item_id TEXT NOT NULL REFERENCES price_items (id),
  -- Current stage. Denormalized from job_stage_events (latest event) for fast filtering.
  stage           TEXT NOT NULL REFERENCES stages (id),
  contract_cents  INTEGER NOT NULL CHECK (contract_cents > 0)
) WITHOUT ROWID;

CREATE INDEX idx_jobs_pm ON jobs (pm_id, type);
CREATE INDEX idx_jobs_stage ON jobs (stage);
CREATE INDEX idx_jobs_muni ON jobs (muni_id);

-- One row per stage a job has reached, with the date it got there.
CREATE TABLE job_stage_events (
  job_id     TEXT NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
  stage      TEXT NOT NULL REFERENCES stages (id),
  reached_on TEXT NOT NULL CHECK (reached_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  PRIMARY KEY (job_id, stage)
) WITHOUT ROWID;

CREATE INDEX idx_stage_events_stage ON job_stage_events (stage, reached_on);

-- Inspection log (what actually happened on a job).
CREATE TABLE inspections (
  id           TEXT PRIMARY KEY,
  muni_id      TEXT NOT NULL REFERENCES municipalities (id),
  job_id       TEXT NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
  inspector_id INTEGER NOT NULL REFERENCES inspectors (id),
  type         TEXT NOT NULL CHECK (type IN ('mid-roof', 'final', 'ladder')),
  date         TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  result       TEXT NOT NULL CHECK (result IN ('pass', 'fail')),
  note         TEXT NOT NULL
) WITHOUT ROWID;

CREATE INDEX idx_inspections_muni ON inspections (muni_id, date);
CREATE INDEX idx_inspections_job ON inspections (job_id);

-- ---------------------------------------------------------------- accounts payable

CREATE TABLE invoices (
  id            TEXT PRIMARY KEY,
  number        TEXT NOT NULL UNIQUE,
  contractor_id TEXT NOT NULL REFERENCES contractors (id),
  job_id        TEXT NOT NULL REFERENCES jobs (id),
  issue_date    TEXT NOT NULL CHECK (issue_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  due_date      TEXT NOT NULL,
  paid_date     TEXT,
  status        TEXT NOT NULL CHECK (status IN ('paid', 'due')),
  memo          TEXT,
  CHECK (due_date >= issue_date),
  -- An invoice is paid exactly when it has a paid date.
  CHECK ((status = 'paid') = (paid_date IS NOT NULL)),
  CHECK (paid_date IS NULL OR paid_date >= issue_date)
) WITHOUT ROWID;

CREATE INDEX idx_invoices_contractor ON invoices (contractor_id, status);
CREATE INDEX idx_invoices_job ON invoices (job_id);
CREATE INDEX idx_invoices_status_due ON invoices (status, due_date);

CREATE TABLE invoice_lines (
  invoice_id  TEXT NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
  position    INTEGER NOT NULL CHECK (position >= 1),
  description TEXT NOT NULL,
  qty         REAL NOT NULL CHECK (qty > 0),
  unit        TEXT NOT NULL,
  unit_cents  INTEGER NOT NULL CHECK (unit_cents >= 0),
  PRIMARY KEY (invoice_id, position)
) WITHOUT ROWID;

-- Invoice totals in cents, so every report sums the same way.
-- Each line is rounded to whole cents first, then summed (the same order the UI uses).
CREATE VIEW invoice_totals AS
SELECT invoice_id, SUM(CAST(ROUND(qty * unit_cents) AS INTEGER)) AS total_cents
FROM invoice_lines
GROUP BY invoice_id;

-- ---------------------------------------------------------------- users and permissions

CREATE TABLE roles (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  sort_order  INTEGER NOT NULL UNIQUE
) WITHOUT ROWID;

CREATE TABLE permissions (
  id          TEXT PRIMARY KEY,
  label       TEXT NOT NULL,
  grp         TEXT NOT NULL,
  description TEXT NOT NULL,
  sort_order  INTEGER NOT NULL UNIQUE
) WITHOUT ROWID;

CREATE TABLE role_permissions (
  role_id       TEXT NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
  permission_id TEXT NOT NULL REFERENCES permissions (id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
) WITHOUT ROWID;

CREATE TABLE users (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE,
  role_id     TEXT NOT NULL REFERENCES roles (id),
  active      INTEGER NOT NULL CHECK (active IN (0, 1)),
  last_active TEXT NOT NULL
) WITHOUT ROWID;

CREATE INDEX idx_users_role ON users (role_id);
