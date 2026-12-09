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

-- Warehouse stock for price-list items that are shelved. Special-order items have no row.
CREATE TABLE inventory (
  item_id          TEXT PRIMARY KEY REFERENCES price_items (id) ON DELETE CASCADE,
  -- Count before the first recorded move. on_hand = opening_on_hand + the signed sum of the move lines.
  opening_on_hand  INTEGER NOT NULL CHECK (opening_on_hand >= 0),
  -- Maintained by trg_move_line_stock; a pull that would take it below zero is rejected.
  on_hand          INTEGER NOT NULL CHECK (on_hand >= 0),
  reorder_point    INTEGER NOT NULL CHECK (reorder_point >= 0),
  location         TEXT NOT NULL,
  last_counted     TEXT NOT NULL CHECK (last_counted GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  -- NULL = not priced yet. Flagged in the app and left out of stock value.
  unit_cost_cents  INTEGER CHECK (unit_cost_cents IS NULL OR unit_cost_cents >= 0),
  do_not_reorder   INTEGER NOT NULL DEFAULT 0 CHECK (do_not_reorder IN (0, 1))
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

-- ---------------------------------------------------------------- smart orders

-- Roof take-off for a replacement job. A Smart Order starts from these numbers.
CREATE TABLE job_measurements (
  job_id           TEXT PRIMARY KEY REFERENCES jobs (id) ON DELETE CASCADE,
  pitch            INTEGER NOT NULL CHECK (pitch BETWEEN 2 AND 14),
  ridge_lf         REAL NOT NULL CHECK (ridge_lf >= 0),
  hip_lf           REAL NOT NULL CHECK (hip_lf >= 0),
  rakes_lf         REAL NOT NULL CHECK (rakes_lf >= 0),
  eaves_lf         REAL NOT NULL CHECK (eaves_lf >= 0),
  valleys_lf       REAL NOT NULL CHECK (valleys_lf >= 0),
  step_flashing_lf REAL NOT NULL CHECK (step_flashing_lf >= 0),
  pipe_boots       INTEGER NOT NULL CHECK (pipe_boots >= 0),
  vents            INTEGER NOT NULL CHECK (vents >= 0)
) WITHOUT ROWID;

-- A supplier material order. job_id is NULL for an order not tied to a job.
CREATE TABLE material_orders (
  id                 TEXT PRIMARY KEY,
  number             TEXT NOT NULL UNIQUE,
  job_id             TEXT REFERENCES jobs (id),
  customer           TEXT NOT NULL,
  address            TEXT NOT NULL,
  status             TEXT NOT NULL CHECK (status IN ('draft', 'ordered', 'delivered')),
  created_on         TEXT NOT NULL CHECK (created_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  -- 1 = the supplier delivers to the job, 0 = will call at the yard.
  delivery           INTEGER NOT NULL CHECK (delivery IN (0, 1)),
  delivery_date      TEXT NOT NULL CHECK (delivery_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  instructions       TEXT NOT NULL DEFAULT '',
  crew_notes         TEXT NOT NULL DEFAULT '',
  notes              TEXT NOT NULL DEFAULT '',
  squares            REAL NOT NULL CHECK (squares >= 0),
  pitch              INTEGER NOT NULL CHECK (pitch BETWEEN 2 AND 14),
  waste_pct          REAL NOT NULL CHECK (waste_pct BETWEEN 0 AND 30),
  ridge_lf           REAL NOT NULL DEFAULT 0 CHECK (ridge_lf >= 0),
  hip_lf             REAL NOT NULL DEFAULT 0 CHECK (hip_lf >= 0),
  rakes_lf           REAL NOT NULL DEFAULT 0 CHECK (rakes_lf >= 0),
  eaves_lf           REAL NOT NULL DEFAULT 0 CHECK (eaves_lf >= 0),
  valleys_lf         REAL NOT NULL DEFAULT 0 CHECK (valleys_lf >= 0),
  step_flashing_lf   REAL NOT NULL DEFAULT 0 CHECK (step_flashing_lf >= 0),
  -- Sales tax in basis points (750 = 7.5%).
  tax_bp             INTEGER NOT NULL CHECK (tax_bp BETWEEN 0 AND 1500),
  delivery_fee_cents INTEGER NOT NULL CHECK (delivery_fee_cents >= 0),
  -- 1 for the sample orders in the seed, 0 for orders saved in the session.
  seeded             INTEGER NOT NULL DEFAULT 0 CHECK (seeded IN (0, 1)),
  CHECK (delivery_date >= created_on),
  -- Will-call orders carry no delivery fee.
  CHECK (delivery = 1 OR delivery_fee_cents = 0)
) WITHOUT ROWID;

CREATE INDEX idx_material_orders_job ON material_orders (job_id);

CREATE TABLE material_order_lines (
  order_id    TEXT NOT NULL REFERENCES material_orders (id) ON DELETE CASCADE,
  position    INTEGER NOT NULL CHECK (position >= 1),
  item_id     TEXT NOT NULL REFERENCES price_items (id),
  description TEXT NOT NULL,
  -- How the quantity was worked out, shown beside the line.
  basis       TEXT NOT NULL,
  qty         INTEGER NOT NULL CHECK (qty > 0),
  unit        TEXT NOT NULL,
  unit_cents  INTEGER NOT NULL CHECK (unit_cents >= 0),
  -- 1 when the quantity was typed over the calculated one.
  edited      INTEGER NOT NULL DEFAULT 0 CHECK (edited IN (0, 1)),
  PRIMARY KEY (order_id, position)
) WITHOUT ROWID;

-- Materials subtotal per order in cents. Tax and delivery are added in the query layer.
CREATE VIEW material_order_totals AS
SELECT order_id, COUNT(*) AS line_count, SUM(qty * unit_cents) AS materials_cents
FROM material_order_lines
GROUP BY order_id;

-- ---------------------------------------------------------------- inventory moves

CREATE TABLE inventory_moves (
  id       TEXT PRIMARY KEY,
  -- pull: warehouse to job. return: job to warehouse. adjustment: count correction. receive: supplier delivery.
  type     TEXT NOT NULL CHECK (type IN ('pull', 'return', 'adjustment', 'receive')),
  moved_on TEXT NOT NULL CHECK (moved_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  job_id   TEXT REFERENCES jobs (id),
  -- The material order a receive came from. At most one receive per order.
  order_id TEXT REFERENCES material_orders (id),
  note     TEXT NOT NULL DEFAULT '',
  -- A pull or return belongs to a job; the other two do not.
  CHECK ((type IN ('pull', 'return') AND job_id IS NOT NULL) OR (type IN ('adjustment', 'receive') AND job_id IS NULL)),
  CHECK (order_id IS NULL OR type = 'receive')
) WITHOUT ROWID;

CREATE INDEX idx_inventory_moves_job ON inventory_moves (job_id);
CREATE UNIQUE INDEX idx_inventory_moves_receipt ON inventory_moves (order_id) WHERE order_id IS NOT NULL;

CREATE TABLE inventory_move_lines (
  move_id      TEXT NOT NULL REFERENCES inventory_moves (id) ON DELETE CASCADE,
  item_id      TEXT NOT NULL REFERENCES inventory (item_id),
  -- Positive for pull, return and receive. A signed difference for an adjustment (never zero).
  qty          INTEGER NOT NULL CHECK (qty <> 0),
  -- The counted quantity, for adjustments only.
  counted_qty  INTEGER CHECK (counted_qty IS NULL OR counted_qty >= 0),
  PRIMARY KEY (move_id, item_id)
) WITHOUT ROWID;

CREATE INDEX idx_inventory_move_lines_item ON inventory_move_lines (item_id);

-- Every line changes stock the moment it is inserted: a pull takes it out, the other types add
-- the quantity (signed for an adjustment). An adjustment also stamps the count date.
CREATE TRIGGER trg_move_line_stock AFTER INSERT ON inventory_move_lines
BEGIN
  UPDATE inventory
  SET on_hand = on_hand + (SELECT CASE m.type WHEN 'pull' THEN -NEW.qty ELSE NEW.qty END FROM inventory_moves m WHERE m.id = NEW.move_id),
      last_counted = CASE
        WHEN (SELECT m.type FROM inventory_moves m WHERE m.id = NEW.move_id) = 'adjustment'
        THEN MAX(last_counted, (SELECT m.moved_on FROM inventory_moves m WHERE m.id = NEW.move_id))
        ELSE last_counted END
  WHERE item_id = NEW.item_id;
END;
