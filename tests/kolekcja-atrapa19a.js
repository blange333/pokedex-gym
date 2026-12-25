/* Atrapa window.KONTA_LOK z NOWYM interfejsem (kolekcja/zmien, przejmij, stan().konto, api czeka na init), tylko do testów
   tests/kolekcja-poprawki.mjs. Dokument czyta świeżo z localStorage przy każdym wywołaniu (jak docelowy 19a), rejestruje wywołania
   w window.__atr.log. Sterowanie: __atr.konto (null|true|false), __atr.blad, __atr.initDelay (ms), __atr.emit(blad,powod). */
(function () {
  const A = window.__atr = { log: [], przedInit: [], konto: null, blad: null, initDelay: 0, subs: [], gotowe: false };
  let cat = null, key = null, io = null;
  const empty = () => ({ schema: "kolekcja/v1", ver: 0, kolekcja: {}, talie: {}, ustawienia: { energia_bez_limitu: true } });
  const load = (k) => { try { const d = JSON.parse(localStorage.getItem(k || key) || "null"); if (d && d.kolekcja) { d.talie ||= {}; d.ustawienia ||= { energia_bez_limitu: true }; return d; } } catch (e) {} return empty(); };
  const save = d => { d.ver = (d.ver || 0) + 1; localStorage.setItem(key, JSON.stringify(d)); A.subs.forEach(f => { try { f(st(), "zapis"); } catch (e) {} }); };
  const st = () => ({ zKodem: A.konto === true, konto: A.konto, niewyslane: 0, blad: A.blad, gotowe: A.gotowe });
  const R = (status, data) => ({ ok: status >= 200 && status < 300, status, data: data || {} });
  const kOf = pid => cat.by_pid[pid] && cat.by_pid[pid].k;
  const need = cards => { const o = {}; for (const [pid, q] of Object.entries(cards || {})) { const k = kOf(pid); if (k) o[k] = (o[k] || 0) + q; } return o; };
  const unl = (d, k) => !!(d.ustawienia.energia_bez_limitu && cat.by_k[k] && cat.by_k[k].basicE);
  const used = (d, k, ex) => Object.entries(d.talie).reduce((s, [id, x]) => s + (x.own && id !== ex ? (need(x.karty)[k] || 0) : 0), 0);
  const opis = (d, id) => { const x = d.talie[id], n = Object.values(x.karty).reduce((s, q) => s + q, 0); return { id, nazwa: x.nazwa, karty: x.karty, own: !!x.own, ver: 1, updated: x.u, n, legalna: n === 60, problemy: [], niepelna: false, braki: [] }; };
  window.KONTA_LOK = {
    async init(o) { A.gotowe = false; cat = o.k; io = o; key = o.klucz; if (A.initDelay) await new Promise(r => setTimeout(r, A.initDelay)); if (A.konto === null && o.pobierz) A.konto = true; if (!o.pobierz) A.konto = null; A.gotowe = true; A.log.push("init " + key); },
    stan: st, naZmiane(f) { A.subs.push(f); return () => { A.subs = A.subs.filter(x => x !== f); }; }, async wyslijTeraz() {},
    async przejmij(src) { A.log.push("przejmij " + src + " konto=" + A.konto); if (A.konto !== true) return 0; const s = load(src), d = load(); let n = 0; for (const [k, q] of Object.entries(s.kolekcja)) { const cur = d.kolekcja[k] || 0; if (q > cur) { n += q - cur; d.kolekcja[k] = q; } } if (n) save(d); return n; },
    async api(m, path, body) {
      if (!A.gotowe) A.przedInit.push(m + " " + path); A.log.push(m + " " + path);
      const [p0, qs] = path.split("?"), q = new URLSearchParams(qs || ""), seg = p0.split("/"), d = load();
      if (m === "GET" && p0 === "kolekcja") return R(200, { karty: { ...d.kolekcja }, ustawienia: { ...d.ustawienia } });
      if (m === "PUT" && p0 === "kolekcja") { d.kolekcja = {}; for (const [k, v] of Object.entries(body.karty || {})) if (cat.by_k[k] && v > 0) d.kolekcja[k] = Math.min(999, v); save(d); return R(200, { karty: d.kolekcja, ostrzezenia: [] }); }
      if (m === "POST" && p0 === "kolekcja/zmien") { const bad = Object.keys(body.karty).filter(k => !cat.by_k[k] && !(k in d.kolekcja)); if (bad.length && !body.pomin) return R(422, { error: "Nieznana karta.", nieznane: bad });
        for (const [k, dl] of Object.entries(body.karty)) { if (bad.includes(k)) continue; const old = d.kolekcja[k] || 0, n = Math.max(0, Math.min(999, old + dl)); const u = used(d, k, null);
          if (n < u && !body.zabierz_z) return R(409, { error: "skad_zabrac", k, nazwa: cat.by_k[k].n, wolne: 0, potrzeba: u - n, zrodla: Object.entries(d.talie).filter(([, x]) => x.own && (need(x.karty)[k] || 0) > 0).map(([id, x]) => ({ typ: "talia", id, nazwa: x.nazwa, print: Object.keys(x.karty).find(z => kOf(z) === k), n: need(x.karty)[k] })) });
          if (n < u && body.zabierz_z) { const x = d.talie[body.zabierz_z.id]; if (x) for (const pid of Object.keys(x.karty)) if (kOf(pid) === k) { x.karty[pid]--; if (x.karty[pid] <= 0) delete x.karty[pid]; break; } }
          if (n) d.kolekcja[k] = n; else delete d.kolekcja[k]; }
        save(d); return R(200, { ostrzezenia: [], pominiete: bad, karty: { ...d.kolekcja } }); }
      if (m === "POST" && p0 === "kolekcja/ustaw") { A.log.push("!USTAW"); return R(200, {}); }
      if (m === "GET" && p0 === "talie") { const o = {}; for (const id of Object.keys(d.talie)) o[id] = opis(d, id); return R(200, { talie: o }); }
      if (seg[0] === "talie" && seg[1]) { const id = decodeURIComponent(seg[1]);
        if (m === "PUT") { d.talie[id] = { nazwa: body.nazwa, karty: body.karty, own: !!body.own, u: Math.floor(Date.now() / 1000) }; save(d); return R(200, opis(d, id)); }
        if (m === "DELETE") { const x = d.talie[id]; delete d.talie[id]; save(d); const zw = x && x.own ? Object.entries(need(x.karty)).map(([k, n]) => ({ k, n })) : []; return R(200, { zwolnione: zw, usunieta: x ? { nazwa: x.nazwa, karty: x.karty, own: !!x.own } : null }); } }
      if (m === "GET" && p0 === "albumy") return R(200, { albumy: [] });
      if (m === "GET" && p0 === "ustawienia") return R(200, { ...d.ustawienia });
      if (m === "PUT" && p0 === "ustawienia") { Object.assign(d.ustawienia, body); save(d); return R(200, { ...d.ustawienia }); }
      if (m === "GET" && p0 === "gdzie") { const k = q.get("k"), mam = d.kolekcja[k] || 0, bez = unl(d, k); return R(200, { k, nazwa: cat.by_k[k].n, mam, wolne: bez ? null : mam, alb: 0, w_taliach: 0, brakuje: 0, bez_limitu: bez, albumy: [], talie: [], dowolne: [] }); }
      return R(404, { error: "brak ścieżki " + m + " " + path });
    }
  };
  { const M = window.KONTA_LOK; Object.defineProperty(window, "KONTA_LOK", { get: () => M, set: () => {}, configurable: true }); }   // prawdziwy 19a ładuje się później i nie nadpisuje atrapy
  A.emit = (blad, powod) => { A.blad = blad; A.subs.forEach(f => f(st(), powod || "stan")); };
})();
