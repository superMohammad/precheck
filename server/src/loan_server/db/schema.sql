-- Loan Assistant persistence. SQLite, WAL mode.
-- The audit_log is append-only: UPDATE/DELETE are rejected by triggers and
-- rows are sha256 hash-chained (prev_hash -> hash), so tampering is evident.

CREATE TABLE customers (
  id                   TEXT PRIMARY KEY,          -- 'CUST·4471' personas, 'CUST·D0001'… dataset rows
  name_en              TEXT NOT NULL,
  name_ar              TEXT NOT NULL,
  employer_en          TEXT NOT NULL,
  employer_ar          TEXT NOT NULL,
  age                  INTEGER NOT NULL,
  monthly_income       REAL NOT NULL,
  monthly_obligations  REAL NOT NULL,             -- existing debt service, excluding the requested loan
  salary_tenure_months INTEGER NOT NULL,
  is_demo              INTEGER NOT NULL,
  source_row           INTEGER                    -- bank_data.csv row index; NULL for named personas
);

CREATE TABLE salary_history (
  customer_id TEXT NOT NULL REFERENCES customers(id),
  month       TEXT NOT NULL,                      -- 'YYYY-MM'
  amount      REAL NOT NULL,
  PRIMARY KEY (customer_id, month)
);

CREATE TABLE credit_file (
  customer_id             TEXT PRIMARY KEY REFERENCES customers(id),
  simah_grade             TEXT NOT NULL CHECK (simah_grade IN ('fair','good','excellent')),
  income_verified_on_file INTEGER NOT NULL,
  open_loans              INTEGER NOT NULL,
  last_updated            TEXT NOT NULL
);

CREATE TABLE chat_sessions (
  id          TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  locale      TEXT NOT NULL CHECK (locale IN ('en','ar')),
  stage       TEXT NOT NULL,                      -- product|amount|tenor|assessing|assessed|submitted
  product     TEXT,                               -- draft slots gathered by the agent
  amount      INTEGER,
  tenor       INTEGER,
  created_at  TEXT NOT NULL
);

CREATE TABLE chat_messages (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id   TEXT NOT NULL REFERENCES chat_sessions(id),
  kind         TEXT NOT NULL CHECK (kind IN ('agent','customer','system','card','decision')),
  payload_json TEXT NOT NULL,                     -- LocalizedText | {verdict, snapshotHash} | decision fields
  created_at   TEXT NOT NULL
);

CREATE TABLE documents (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES chat_sessions(id),
  doc_type   TEXT NOT NULL,
  status     TEXT NOT NULL,                       -- received | verified
  created_at TEXT NOT NULL
);

CREATE TABLE cases (
  id              TEXT PRIMARY KEY,               -- 'C-4821'
  ref             TEXT NOT NULL,
  product         TEXT NOT NULL,
  amount          INTEGER NOT NULL,
  ai_status       TEXT NOT NULL,
  conf            TEXT NOT NULL,
  flagged         INTEGER NOT NULL,
  needs_docs      INTEGER NOT NULL,
  has_docs        INTEGER NOT NULL,
  verdict_json    TEXT NOT NULL,
  snapshot_json   TEXT NOT NULL,                  -- frozen facts + verdict (+ full sha256 for live cases)
  snapshot_hash   TEXT NOT NULL,                  -- display form shown in both UIs, e.g. '0x3B1…9AC'
  transcript_json TEXT NOT NULL,
  brief_json      TEXT NOT NULL,
  req_id          TEXT,
  is_customer     INTEGER NOT NULL,
  sent            INTEGER NOT NULL,
  decision_type   TEXT,
  created_at      TEXT NOT NULL
);

CREATE TABLE requests (
  id            TEXT PRIMARY KEY,                 -- '#4821'
  case_id       TEXT NOT NULL UNIQUE REFERENCES cases(id),
  session_id    TEXT NOT NULL REFERENCES chat_sessions(id),
  customer_id   TEXT NOT NULL REFERENCES customers(id),
  product       TEXT NOT NULL,
  amount        INTEGER NOT NULL,
  tenor         INTEGER,
  status        TEXT NOT NULL,                    -- under_review|approved|declined|needs_docs
  forced        INTEGER NOT NULL,
  verdict_json  TEXT NOT NULL,
  snapshot_hash TEXT NOT NULL,
  date          TEXT NOT NULL,                    -- display date, e.g. '16 Jul 2026, 14:30'
  created_at    TEXT NOT NULL
);

CREATE TABLE decisions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id    TEXT NOT NULL REFERENCES cases(id),
  type       TEXT NOT NULL CHECK (type IN ('approve','decline','docs')),
  reason     TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  amount     INTEGER NOT NULL,
  officer    TEXT NOT NULL,
  body       TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE notifications (
  seq          INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id  TEXT NOT NULL REFERENCES customers(id),
  request_id   TEXT NOT NULL REFERENCES requests(id),
  payload_json TEXT NOT NULL,
  created_at   TEXT NOT NULL
);

CREATE TABLE counters (
  name  TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);

CREATE TABLE rulebook_versions (
  version     TEXT PRIMARY KEY,
  config_json TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

CREATE TABLE audit_log (
  seq          INTEGER PRIMARY KEY AUTOINCREMENT,
  ts           TEXT NOT NULL,
  actor        TEXT NOT NULL,                     -- 'customer:CUST·4471'|'agent'|'engine'|'officer:…'|'system'
  event_type   TEXT NOT NULL,
  session_id   TEXT,
  case_id      TEXT,
  payload_json TEXT NOT NULL,
  prev_hash    TEXT NOT NULL,
  hash         TEXT NOT NULL
);

CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'audit_log is append-only');
END;

CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'audit_log is append-only');
END;

CREATE INDEX idx_messages_session ON chat_messages(session_id);
CREATE INDEX idx_requests_customer ON requests(customer_id);
CREATE INDEX idx_notifications_customer ON notifications(customer_id, seq);
CREATE INDEX idx_audit_session ON audit_log(session_id);
CREATE INDEX idx_audit_case ON audit_log(case_id);
