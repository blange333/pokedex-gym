-- M5 (E4–E6): Migracja Cloudflare D1 (`gym-zbieracz`) dla publicznego Edytora CardFlow i ról pomocników.
-- Zastosowanie:
--   npx wrangler d1 execute gym-zbieracz --remote --file=docs/M5-CLOUDFLARE-EDYTOR.sql

-- Kolumna roli w tabeli kodów ('gracz' | 'edytor' | 'opiekun'); domyślnie tylko opiekun ma uprawnienia zatwierdzania.
ALTER TABLE kody ADD COLUMN rola TEXT NOT NULL DEFAULT 'gracz';

-- Kolejka propozycji poprawek flow (szkice v2 przesyłane przez kody z rolą 'edytor' lub 'opiekun').
CREATE TABLE IF NOT EXISTS flow_propozycje (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  card_key    TEXT NOT NULL,
  kod         TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'approved' | 'rejected'
  v2_json     TEXT NOT NULL,
  e3_diff_n   INTEGER,
  note        TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_flow_prop_status ON flow_propozycje (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_flow_prop_card   ON flow_propozycje (card_key, created_at DESC);

-- Kontrakt endpointów Workera (M5):
--   GET  /edytor/rola              (X-Kod) -> { rola: "gracz"|"edytor"|"opiekun" }
--   POST /edytor/propozycje        (X-Kod, rola >= edytor) -> zapisuje propozycję v2 do `flow_propozycje`
--   GET  /edytor/propozycje        (X-Kod, rola == opiekun) -> lista propozycji do zatwierdzenia i eksportu do card-flows.json
--   POST /edytor/propozycje/:id    (X-Kod, rola == opiekun) -> { status: "approved"|"rejected" }
