// Edytor CardFlow v2 (src/edytor5.js, flaga edytor5): wszystkie efekty i pola, każda opcja panelu, 360 px, motywy, zero zapisów na serwer.
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { chromium } = createRequire(path.join(process.env.PW_DIR || path.join(process.env.HOME, "lab/gym-testy"), "x.js"))("playwright");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".json": "application/json" };
const srv = http.createServer(async (q, s) => {
  const u = decodeURIComponent(q.url.split("?")[0]), fp = u === "/" ? path.join(R, "dist/homelab/index.html") : path.join(R, path.normalize(u));
  try { const b = await fs.readFile(fp); s.writeHead(200, { "content-type": MIME[path.extname(fp)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404).end(); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const URL0 = `http://127.0.0.1:${srv.address().port}/`, SHOT = process.env.SHOT;
let zle = 0; const ok = (n, c, d = "") => { console.log((c ? "OK   " : "BŁĄD ") + n + (c ? "" : "  → " + JSON.stringify(d).slice(0, 1500))); if (!c) zle++; };
const br = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const pg = await br.newPage({ viewport: { width: 360, height: 780 } }), errs = [], zapisy = [];
  pg.on("pageerror", e => errs.push(String(e).slice(0, 300))); pg.on("request", r => { if (r.method() !== "GET") zapisy.push(r.method() + " " + r.url()); });
  const shot = async n => { if (SHOT) await pg.screenshot({ path: path.join(SHOT, n + ".png") }); };
  await pg.addInitScript(() => { try { localStorage.setItem("ptcg-ui2", JSON.stringify({ lang: "en", sort: "set" })); } catch {} window.ED5_SPR = true; });
  await pg.goto(URL0 + "#flow-edit", { waitUntil: "domcontentloaded" });
  await pg.waitForSelector("#ed5 .e5-row", { timeout: 60000 }); await shot("1-lista");
  await pg.evaluate(async () => { window.E5 = await (await import("/src/edytor5.js")).mount(document.getElementById("ed5"), {}); });
  const L = await pg.evaluate(() => ({ n: E5.items().length, v2: E5.items().filter(c => c.v).length, w: document.documentElement.scrollWidth, inne: [...document.body.children].filter(e => e.id !== "ed5" && e.offsetHeight).length }));
  ok("lista: 899 efektów z opisem, reszta strony ukryta, bez przewijania w bok", L.v2 === 899 && L.n > 1900 && L.w <= 360 && !L.inne, L);

  // A0. lista „To check”: zgodne karty nie trafiają, każda zła zmiana trafia
  const Q = await pg.evaluate(async () => {
    const Z = await import("/src/cardflow-zdania.js"), box = document.getElementById("ed5"), tab = t => { [...box.querySelectorAll(".e5-tabs button")].find(b => b.textContent === t).click(); return +/^(\d+)/.exec(box.querySelector(".e5-hdr p").textContent)[1]; };
    const n = { fix: tab("To check"), ed: tab("Drafts"), no: tab("No steps"), all: tab("All") }, st = E5.state().st0, zle = E5.items().filter(c => ["differs", "form"].includes(st.get(c.id))).length, bezV = E5.items().filter(c => !c.v).length;
    let zm = 0; const cicho = [], ED = E5.state().ED; for (const c of E5.items()) { if (!c.v || !["same", "wording"].includes(st.get(c.id))) continue; const i = c.v.effects.findIndex(x => typeof x.n === "number"); if (i < 0) continue; const v = JSON.parse(JSON.stringify(c.v)); v.effects[i].n += 1; ED[c.id] = v; zm++; }
    const po = tab("To check"), dr = tab("Drafts"), w = document.documentElement.scrollWidth, tagi = box.querySelectorAll(".e5-row .e5-tag.e5-bad").length, wier = box.querySelectorAll(".e5-row").length; for (const k of Object.keys(ED)) { const c = E5.items().find(x => x.id === k); if (!["differs", "form"].includes(Z.compare(ED[k], c.src, { d: c.d, kind: c.kd }).state)) cicho.push(c.n); delete ED[k]; } tab("To check");
    return { n, zle, bezV, zm, po, dr, cicho, w, tagi, wier };
  });
  ok(`„To check”: ${Q.n.fix} kart przed zmianami; po ${Q.zm} złych zmianach ${Q.po}`, Q.n.fix === Q.zle && Q.n.fix < 40 && Q.n.ed === 0 && Q.n.no === Q.bezV && Q.zm > 500 && Q.po === Q.n.fix + Q.zm && Q.dr === Q.zm && !Q.cicho.length && Q.w <= 360 && Q.tagi === Q.wier, Q);

  // A. każdy efekt i każde pole
  const A = await pg.evaluate(() => {
    const bad = [], ov = []; let refs = 0, zg = 0;
    for (const c of E5.items()) try {
      history.replaceState(null, "", "#flow-edit/" + c.id); E5.nav(); if (document.documentElement.scrollWidth > 360) ov.push(c.n); if (document.querySelector("#ed5 .e5-note.e5-ok")) zg++;
      if (!c.v) continue;
      for (const r of [...document.querySelectorAll("#ed5 .e5-sl")].map(e => e.dataset.ref)) { refs++; E5.open(c, r); const s = document.querySelector("#ed5 .e5-sh"); if (s.children.length < 2) bad.push(c.n + " pusty " + r); if (s.scrollWidth > 360) ov.push(c.n + " " + r); if (/undefined|NaN|\[object/.test(s.innerText)) bad.push(c.n + " " + r + " tekst"); E5.close(); }
    } catch (e) { bad.push(c.n + ": " + e.message); }
    return { bad, ov, refs, zg, zmian: Object.keys(E5.state().ED).length };
  });
  ok(`otwarto ${A.refs} pól bez błędu i bez wystawania; zgodnych z kartą: ${A.zg}`, !A.bad.length && !A.ov.length && A.zg >= 860 && !A.zmian, { ...A, bad: A.bad.slice(0, 10), ov: A.ov.slice(0, 10) });

  // B. każda opcja każdego panelu (po jednym efekcie na kształt opisu); wynik musi mieć pełne zdanie i poprawne odwołania
  const B = await pg.evaluate(async () => {
    const Z = await import("/src/cardflow-zdania.js"), seen = new Set(), bad = []; let klik = 0, ksz = 0; const box = document.getElementById("ed5");
    const undo = () => { let b; while ((b = [...box.querySelectorAll(".e5-bar button")].find(x => x.textContent === "Undo")) && !b.disabled) b.click(); };
    for (const c of E5.items()) {
      if (!c.v) continue; const base = Z.sentences(c.v, { d: c.d, kind: c.kd }); if (base.missing.length) continue;
      const key = JSON.stringify([c.kd, c.v.flip, c.v.when, c.v.condition, c.v.effects.map(x => Object.fromEntries(Object.entries(x).filter(([k]) => !["n", "sentence", "notes"].includes(k))))]).replace(/"value":\d+/g, ""); if (seen.has(key)) continue; seen.add(key); ksz++;
      history.replaceState(null, "", "#flow-edit/" + c.id); E5.nav();
      const refs = [...box.querySelectorAll(".e5-sl")].map(e => e.dataset.ref);
      for (const r of refs) for (let t = 0; t < 7; t++) {
        E5.open(c, r); const tb = box.querySelector(`.e5-sh .e5-seg [data-f="t${t}"]`); if (t && !tb) { E5.close(); break; } if (tb) tb.click();
        const N = box.querySelectorAll(".e5-sh button").length; E5.close();
        for (let i = 1; i < N; i++) {
          E5.open(c, r); const t2 = box.querySelector(`.e5-sh .e5-seg [data-f="t${t}"]`); if (t2) t2.click(); const b = box.querySelectorAll(".e5-sh button")[i]; if (!b || b.disabled || b.closest(".e5-seg")) { E5.close(); continue; }
          const nazwa = b.textContent; klik++; try {
            b.click(); const v = E5.cur(c), g = Z.sentences(v, { d: c.d, kind: c.kd, split: 1 }), idx = g.groups.flat().sort((a, b) => a - b), w = `${c.n} ${r} „${nazwa}”`;
            if (g.missing.length) bad.push(w + ": " + g.missing[0]); if (/undefined|NaN|\[object/.test(g.steps.join())) bad.push(w + ": " + g.steps.join(" "));
            if (idx.join() !== v.effects.map((_, k) => k).join() || v.effects.some((x, k) => x.i !== undefined && x.i !== k && c.v.effects[k] && c.v.effects[k].i === k) || v.effects.some((x, k) => ["if_succeeded", "after"].some(q => x[q] >= k))) bad.push(w + ": odwołania");
          } catch (e) { bad.push(c.n + " " + r + " " + nazwa + ": " + e.message); }
          E5.close(); undo(); if (JSON.stringify(E5.cur(c)) !== JSON.stringify(c.v)) { bad.push(c.n + " " + r + " " + nazwa + ": Undo nie przywrócił"); break; }
        }
      }
    }
    return { bad, klik, ksz };
  });
  ok(`kliknięto ${B.klik} opcji w ${B.ksz} kształtach opisu`, !B.bad.length, { n: B.bad.length, L: [...new Set(B.bad.map(s => s))].slice(0, 25) });

  // C. ścieżka użytkownika prawdziwymi kliknięciami
  const go = async n => { await pg.evaluate(n => { const c = E5.items().find(c => c.n === n && c.v); location.hash = "#flow-edit/" + c.id; }, n); await pg.waitForFunction(n => document.querySelector("#ed5 h1").textContent === n, n); };
  const S = () => pg.evaluate(() => [...document.querySelectorAll("#ed5 .e5-sen")].map(e => e.innerText.replace(/\s+/g, " ").trim()).join(" | "));
  const nota = () => pg.evaluate(() => [...document.querySelectorAll("#ed5 .e5-note span")].map(e => e.innerText).join("|"));
  await go("Squirtle"); const s0 = await S(); await shot("2-edytor");
  await pg.click('#ed5 [data-ref="s0.d"]'); await pg.waitForTimeout(100);
  const wid = await pg.evaluate(() => { const a = document.querySelector("#ed5 .e5-act").getBoundingClientRect(), s = document.querySelector("#ed5 .e5-sh").getBoundingClientRect(); return a.top >= 60 && a.bottom <= s.top; });
  ok("edytowane pole widoczne nad panelem", wid); await shot("3-panel");
  await pg.click('#ed5 .e5-sh .e5-op:has-text("Burned")'); const s1 = await S();
  ok("zmiana stanu widoczna w zdaniu i zgłoszona", s1 !== s0 && /Burned/.test(s1) && /Different from the card text/.test(await nota()), { s0, s1, n: await nota() }); await shot("4-roznica");
  await pg.reload({ waitUntil: "domcontentloaded" }); await pg.waitForSelector("#ed5 .e5-sen", { timeout: 60000 }); ok("szkic przetrwał odświeżenie", await S() === s1, await S());
  await pg.evaluate(async () => { window.E5 = await (await import("/src/edytor5.js")).mount(document.getElementById("ed5"), {}); });
  await pg.click('#ed5 .e5-bar .e5-pri'); await pg.waitForSelector("#ed5 ins"); await shot("5-przeglad"); await pg.click('#ed5 .e5-bar button:has-text("Edit")');
  await pg.click('#ed5 .e5-note button'); ok("Match card przywraca opis karty", await S() === s0, await S());
  await pg.click('#ed5 [data-ref="add"]'); await pg.click('#ed5 .e5-sh .e5-seg button:has-text("Get cards")'); await shot("6-dodaj"); await pg.click('#ed5 .e5-sh .e5-pk button:has-text("Search your deck")'); await pg.click('#ed5 .e5-sh .e5-seg button:has-text("Energy") >> nth=0'); await pg.click('#ed5 .e5-sh .e5-pk button:has-text("Basic")'); await shot("7-szukanie"); await pg.click('#ed5 .e5-sh .e5-pri');
  const s2 = await S(); ok("szukanie w talii dodane jako dwa kroki", /search your deck for a Basic Energy card, reveal it, and put it into your hand\. \| Then, shuffle your deck\./.test(s2), s2);
  await pg.click('#ed5 [data-ref="m1"]'); await pg.click('#ed5 [data-ref="up"]'); const s3 = await S(); ok("przesunięcie kroku zabiera ukrytą część (reveal)", /^Flip a coin\. If heads, search your deck.*reveal it.*hand\. .*\| /.test(s3), s3);
  await pg.click('#ed5 .e5-tb button:has-text("Delete step")'); const s4 = await S(); ok("usunięcie kroku usuwa całą grupę", !/reveal|search/.test(s4) && await pg.evaluate(() => !E5.cur(E5.items().find(c => c.n === "Squirtle" && c.v)).effects.some(x => x.action === "reveal")), s4);
  await pg.evaluate(() => { let b; while (!(b = document.querySelector("#ed5 .e5-bar button")).disabled) b.click(); }); ok("Undo cofa do szkicu sprzed zmian tej sesji", await S() === s1, await S()); await pg.click("#ed5 .e5-note button");

  // D. karta bez opisu v2: budowa od zera, także atak bez efektów w opisie
  await pg.evaluate(() => { location.hash = "#flow-edit/" + E5.items().find(c => !c.v && c.kd === "attack").id; }); await pg.waitForSelector("#ed5 [data-ref=add]"); await pg.waitForTimeout(100);
  await pg.click('#ed5 [data-ref="add"]'); await pg.click('#ed5 .e5-sh .e5-pk button:has-text("More damage")'); await pg.click('#ed5 .e5-sh .e5-pri'); ok("nowy opis od zera", /this attack does 30 more damage/i.test(await S()), await S()); await pg.click('#ed5 .e5-bar button');

  // E. szablony „+ Step” dla każdego rodzaju karty mają pełne zdanie
  const E = await pg.evaluate(async () => { const Z = await import("/src/cardflow-zdania.js"), bad = []; let n = 0; for (const kd of ["attack", "trainer"]) { const c = E5.items().find(c => !c.v && c.kd === kd); location.hash = "#flow-edit/" + c.id; await new Promise(r => setTimeout(r, 200)); for (let t = 0; t < 8; t++) for (let o = 0; o < 6; o++) { document.querySelector("#ed5 [data-ref=add]").click(); const T = document.querySelector(`#ed5 .e5-sh [data-f="t${t}"]`); if (T) T.click(); const b = T && document.querySelector(`#ed5 .e5-sh [data-f="o${o}"]`); if (!b) { E5.close(); continue; } const x = b.textContent; b.click(); n++; const g = Z.sentences(E5.cur(c), { d: c.d, kind: kd }); if (g.missing.length) bad.push(kd + " " + x + ": " + g.missing[0]); E5.close(); document.querySelector("#ed5 .e5-bar button").click(); } } return { bad, n }; });
  ok(`szablony kroków: ${E.n}`, E.n > 40 && !E.bad.length, E.bad);

  // F. motywy: kontrast tekstu pól co najmniej 4,5
  await go("Squirtle"); const K = {};
  for (const [n, th, sk] of [["jasny", "light", ""], ["ciemny", "dark", ""], ["retro", "light", "gb"], ["retro-ciemny", "dark", "gb"]]) {
    K[n] = await pg.evaluate(async ([th, sk]) => { const d = document.documentElement; d.dataset.theme = th; if (sk) d.dataset.skin = sk; else delete d.dataset.skin; await new Promise(r => setTimeout(r, 80)); const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), rgb = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; }, lum = c => { const [r, g, b] = c.map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }; let min = 99, kto = ""; for (const e of document.querySelectorAll("#ed5 .e5-sl,#ed5 .e5-note span,#ed5 h2,#ed5 .e5-sen,#ed5 .e5-hdr p,#ed5 .e5-pri,#ed5 .e5-chip,#ed5 .e5-oc div")) { if (e.closest(":disabled")) continue; let p = e, bg; while (p && (bg = rgb(getComputedStyle(p).backgroundColor))[3] < 255) p = p.parentElement; const a = lum(rgb(getComputedStyle(e).color)), b = lum(bg || [255, 255, 255]), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); if (k < min) { min = k; kto = e.className + " " + e.textContent.slice(0, 30); } } return [Math.round(min * 10) / 10, kto, d.scrollWidth <= 360]; }, [th, sk]); await shot("8-" + n);
  }
  ok("kontrast ≥ 4,5 w 4 motywach, bez przewijania w bok", Object.values(K).every(x => x[0] >= 4.5 && x[2]), K);

  // G. wyjście, przycisk w starym widoku, brak zapisów
  await pg.click("#ed5 .e5-back"); await pg.waitForSelector("#ed5 .e5-row"); await pg.click("#ed5 .e5-back"); await pg.waitForFunction(() => !document.body.classList.contains("ed5-on") && document.getElementById("flow").offsetHeight > 0);
  await pg.waitForSelector("#flowList [data-flc]"); await pg.click("#flowList [data-flc]"); await pg.waitForSelector("#flowEd5"); await pg.click("#flowEd5"); await pg.waitForSelector("#ed5 .e5-sen, #ed5 .e5-chip"); ok("wyjście do #flow i wejście przyciskiem z karty", true);
  await pg.evaluate(() => { const S = new Set(E5.items().map(c => c.k)); location.hash = "#flow-edit/" + CARDS.find(c => !S.has(c.k)).k; }); await pg.waitForSelector("#ed5 .e5-empty"); ok("karta bez tekstu efektu ma komunikat", /no effect text/.test(await pg.textContent("#ed5 .e5-empty")));
  { const br5 = await pg.evaluate(async () => [...(await import("/src/edytor5-pl.js")).BRAK]); ok("każdy pokazany napis ma polskie tłumaczenie", !br5.length, br5);
    const jez = async l => { await pg.evaluate(async l => { location.hash = "#flow"; await new Promise(r => setTimeout(r, 200)); document.querySelector(`#langSeg button[data-l="${l}"]`).click(); await new Promise(r => setTimeout(r, 200)); location.hash = "#flow-edit"; }, l); await pg.waitForSelector("#ed5 .e5-tabs"); await pg.waitForTimeout(200); }, napisy = () => pg.evaluate(async () => { const c = E5.items().find(c => c.v && c.kd === "attack" && c.v.effects.length > 1), o = { lista: document.querySelector("#ed5 .e5-tabs").innerText + " " + document.querySelector("#ed5 .e5-q").placeholder }; location.hash = "#flow-edit/" + c.id; await new Promise(r => setTimeout(r, 300)); o.zdanie = document.querySelector("#ed5 .e5-sen").innerText; o.pasek = document.querySelector("#ed5 .e5-bar").innerText; document.querySelector("#ed5 [data-ref=add]").click(); o.panel = document.querySelector("#ed5 .e5-sh").innerText; o.szer = document.documentElement.scrollWidth; E5.close(); location.hash = "#flow-edit"; await new Promise(r => setTimeout(r, 200)); return o; });
    await jez("en"); const a = await napisy(); await jez("pl"); const p = await napisy(); if (SHOT) { await pg.evaluate(() => { location.hash = "#flow-edit/" + E5.items().find(c => c.v && c.kd === "attack" && c.v.effects.length > 1).id; }); await pg.waitForTimeout(400); await pg.screenshot({ path: path.join(SHOT, "e5-pl.png") }); }
    ok("język z ustawień: po polsku lista, panel i przyciski, zdania kart bez zmian", /To check/.test(a.lista) && /Undo/.test(a.pasek) && /Sprawdź.*Nazwa, atak/s.test(p.lista) && /Cofnij/.test(p.pasek) && /Dodaj krok/.test(p.panel) && p.zdanie === a.zdanie && p.szer <= 360, { a, p }); await jez("en"); ok("powrót na angielski", /To check/.test((await napisy()).lista)); }
  ok("0 żądań zapisu do serwera", !zapisy.length, zapisy); ok("0 błędów JS", !errs.length, errs.slice(0, 5));
} catch (e) { ok("wyjątek testu", false, String(e).slice(0, 700)); } finally { await br.close(); srv.close(); }
console.log(zle ? `\n${zle} BŁĘDÓW` : "\nOK"); process.exit(zle ? 1 : 0);
