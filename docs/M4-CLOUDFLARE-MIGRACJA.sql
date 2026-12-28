-- M4 (K6 + K7): Migracja Cloudflare D1 (`gym-zbieracz`) dla kart fanowskich i pokoi Multi.
-- Zgodnie z Planem v2 (pkt 3 i 5):
--   * D1 przechowuje wyłącznie lekkie JSON-y (<= 8 KB / karta) i metadane.
--   * Binarne zdjęcia użytkowników (`rodzaj === "zdjecie"`, <= 100 KB WebP, bez EXIF)
--     trafiają do Cloudflare R2 (bucket `fanobrazy`, limit 8 MB / kod gracza).
--
-- Zastosowanie:
--   npx wrangler d1 execute gym-zbieracz --remote --file=docs/M4-CLOUDFLARE-MIGRACJA.sql
--
-- Wymagany wpis w `~/docker/karty/zbieracz/worker/wrangler.toml`:
--   [[r2_buckets]]
--   binding = "FANOBRAZY"
--   bucket_name = "gym-fanobrazy"

CREATE TABLE IF NOT EXISTS fankarty (
  kod        TEXT NOT NULL,
  k          TEXT NOT NULL,
  ver        INTEGER NOT NULL DEFAULT 1,
  json       TEXT NOT NULL,
  img_id     TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (kod, k)
);

CREATE INDEX IF NOT EXISTS idx_fankarty_kod ON fankarty (kod, updated_at DESC);

CREATE TABLE IF NOT EXISTS pokoje_fankarty (
  room_id    TEXT NOT NULL,
  seat       INTEGER NOT NULL,
  k          TEXT NOT NULL,
  json       TEXT NOT NULL,
  img_id     TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (room_id, seat, k)
);

CREATE INDEX IF NOT EXISTS idx_pokoje_fankarty_room ON pokoje_fankarty (room_id);

-- Kontrakt endpointów Workera (M4):
--   GET    /fankarty              (nagłówek X-Kod) -> { cards: [ { k, ver, json, img_url } ] }
--   PUT    /fankarty/:k           (nagłówek X-Kod, body JSON <= 8 KB) -> { ok: true, ver }
--   DELETE /fankarty/:k           (nagłówek X-Kod) -> { ok: true }
--   PUT    /fanobrazy/:id         (nagłówek X-Kod, body WebP/JPEG <= 100 KB, limit 8 MB/kod) -> { ok: true, url }
--   GET    /fanobrazy/:id         -> image/webp (cache-control: public, max-age=31536000, immutable)
--   POST   /rooms/:id/join        -> przyjmuje opcjonalne `fan_cards` (<= 15 zdjęć), zwraca `room.fan_supported = true`
--   POST   /rooms/:id/fan-consent -> { ok: true|false } (ustawia `player.fan_ok`; `ok: false` prosi o zwykłą talię)
