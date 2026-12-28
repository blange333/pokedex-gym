// M4 (K6 + K7): Testy jednostkowe synchronizacji kart fanowskich z kontem i transferu/zgody w pokoju Multi.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const src = fs.readFileSync(path.join(ROOT, "src/js/20b-fan-rejestr.js"), "utf8");

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log("  ok  ", name); }
  else { fail++; console.error("  FAIL", name, extra || ""); }
}

const ls = new Map();
const fetchCalls = [];
const sandbox = {
  window: {},
  document: { addEventListener() {} },
  localStorage: { getItem: k => ls.has(k) ? ls.get(k) : null, setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k) },
  PAGES: true,
  pgAcc: () => true,
  pgBase: () => "https://example.test",
  pgKod: () => "TESTKOD",
  CARDS: [],
  PRINTS: {},
  BYKEY: {},
  NAME2C: {},
  DECKS: {},
  fetch: async (url, opts = {}) => {
    fetchCalls.push({ url, method: opts.method || "GET", headers: opts.headers || {}, body: opts.body });
    if (url.endsWith("/fankarty") && (!opts.method || opts.method === "GET")) {
      return { ok: true, status: 200, json: async () => ({ cards: [{ k: "fan-remote1", json: JSON.stringify({ k: "fan-remote1", typ: "pokemon", n: "Remote Sparky", hp: 90, t: "Lightning", rc: 1, at: [{ n: "Zap", cost: ["Lightning"], d: "30", e: "" }], il: { rodzaj: "biblioteka", id: "elec-3" } }), img_url: "https://example.test/fanobrazy/r1.webp" }] }) };
    }
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  },
  console
};
sandbox.window = sandbox;
vm.runInNewContext(src, sandbox);
const R = sandbox.FAN_REG;

// 1. K6: syncZapisz (JSON + photo when enabled, skips photo when disabled)
const cardPhoto = { k: "fan-p1", typ: "pokemon", n: "Photo Mon", hp: 80, t: "Fire", rc: 1, at: [{ n: "Hit", cost: ["Fire"], d: "30", e: "" }], il: { rodzaj: "zdjecie", id: "img-abc" }, cardImgDataUrl: "data:image/webp;base64,HUGE" };
const fakeBlob = { size: 2048, type: "image/webp" };
const r1 = await R.syncZapisz(cardPhoto, fakeBlob);
ok("K6: syncZapisz wysyła obraz do /fanobrazy i JSON (bez cardImgDataUrl) do /fankarty z X-Kod",
  r1.ok && fetchCalls.length === 2 &&
  fetchCalls[0].url.includes("/fanobrazy/img-abc") && fetchCalls[0].headers["X-Kod"] === "TESTKOD" &&
  fetchCalls[1].url.includes("/fankarty/fan-p1") && !fetchCalls[1].body.includes("cardImgDataUrl"),
  fetchCalls);

fetchCalls.length = 0;
R.syncImgUstaw(false);
await R.syncZapisz(cardPhoto, fakeBlob);
ok("K6: wyłączenie syncImg pomija /fanobrazy, nadal wysyła JSON",
  fetchCalls.length === 1 && fetchCalls[0].url.includes("/fankarty/fan-p1"), fetchCalls);
R.syncImgUstaw(true);

// 2. K6: syncPobierz rejestruje kartę z konta
const r2 = await R.syncPobierz();
ok("K6: syncPobierz pobiera i rejestruje kartę z D1", r2.ok && r2.count === 1 && !!sandbox.BYKEY["fan-remote1"], { r2 });

// 3. K6: syncUsun
fetchCalls.length = 0;
const r3 = await R.syncUsun("fan-p1");
ok("K6: syncUsun wysyła DELETE /fankarty/:k", r3.ok && fetchCalls[0].method === "DELETE" && fetchCalls[0].url.endsWith("/fankarty/fan-p1"), fetchCalls);

// 4. K7: eksportDoPokoju — limit 15 własnych zdjęć dotyczy TYLKO rodzaj === "zdjecie" (Plan v2 pkt 5)
const deckLib = { cards: {} };
for (let i = 0; i < 18; i++) {
  const k = "fan-lib" + i;
  R.fanDodaj({ k, typ: "pokemon", n: "Lib " + i, hp: 70, t: "Water", rc: 1, at: [], il: { rodzaj: "biblioteka", id: "water-3" } }, "");
  deckLib.cards[k] = 1;
}
const exLib = R.eksportDoPokoju(deckLib);
ok("K7: 18 kart z biblioteki przechodzi (0 własnych zdjęć <= 15)", exLib.ok && exLib.photos === 0 && exLib.fan_cards.length === 18, exLib);

const deckPh = { cards: {} };
for (let i = 0; i < 16; i++) {
  const k = "fan-ph" + i;
  R.fanDodaj({ k, typ: "pokemon", n: "Ph " + i, hp: 70, t: "Fire", rc: 1, at: [], il: { rodzaj: "zdjecie", id: "img-" + i } }, "");
  deckPh.cards[k] = 1;
}
const exPh = R.eksportDoPokoju(deckPh);
ok("K7: 16 kart z własnymi zdjęciami zostaje odrzucone (photo_limit)", !exPh.ok && exPh.reason === "photo_limit" && exPh.photos === 16, exPh);

// 5. K7: wczytajZPokoju + wyczyscZPokoju (nie usuwa własnych kart gracza)
const added = R.wczytajZPokoju([{ k: "fan-opp1", typ: "pokemon", n: "Opp Mon", hp: 100, t: "Grass", rc: 1, at: [], il: { rodzaj: "biblioteka", id: "grass-3" } }]);
const hadOpp = !!sandbox.BYKEY["fan-opp1"];
const removed = R.wyczyscZPokoju();
ok("K7: wczytajZPokoju + wyczyscZPokoju sprząta tylko tymczasowe karty rywala",
  added === 1 && hadOpp && removed === 1 && !sandbox.BYKEY["fan-opp1"] && !!sandbox.BYKEY["fan-remote1"],
  { added, hadOpp, removed });

console.log(`\ntest_m4_k6_k7: ${pass}/${pass + fail} OK`);
if (fail) process.exit(1);
