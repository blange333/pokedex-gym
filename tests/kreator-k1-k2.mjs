// Test M1-K1 & K2: Kreator UI (360px + 1280px, Jasny/Ciemny/Retro, PL/EN, PNG/WebP export) + K2 (kadrowanie 690x430, brak EXIF, 50 kart w IndexedDB).
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { chromium } = createRequire(path.join(process.env.PW_DIR || path.join(process.env.HOME, "lab/gym-testy"), "x.js"))("playwright");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json" };

const srv = http.createServer(async (q, s) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  const fp = u === "/" ? path.join(R, "dist/homelab/index.html") : path.join(R, path.normalize(u));
  try {
    const b = await fs.readFile(fp);
    s.writeHead(200, { "content-type": MIME[path.extname(fp)] || "application/octet-stream" });
    s.end(b);
  } catch { s.writeHead(404).end(); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const URL0 = `http://127.0.0.1:${srv.address().port}/`;

let zle = 0;
const ok = (n, c, d = "") => { console.log((c ? "OK   " : "BŁĄD ") + n + (c ? "" : "  → " + JSON.stringify(d))); if (!c) zle++; };

const br = await chromium.launch({ args: ["--no-sandbox"] });
try {
  // 1. Mobile 360px + motywy + PL/EN + kroki 1..5
  const pg = await br.newPage({ viewport: { width: 360, height: 740 } });
  const errs = [];
  pg.on("pageerror", e => errs.push(String(e)));
  await pg.goto(URL0 + "#kreator", { waitUntil: "domcontentloaded" });
  await pg.waitForSelector(".kr-stage", { timeout: 20000 });
  await pg.waitForFunction(() => !!document.querySelector(".kr-stage")?.shadowRoot?.querySelector(".kw"), null, { timeout: 20000 });

  const m360 = await pg.evaluate(() => {
    const sw = document.documentElement.scrollWidth <= innerWidth + 1;
    const btns = [...document.querySelectorAll(".kr-step, .kr-btn")].every(b => b.getBoundingClientRect().height >= 43);
    const st = document.querySelector(".kr-stage").getBoundingClientRect();
    return { sw, btns, stageH: Math.round(st.height), vh: innerHeight };
  });
  ok("360px: brak przewijania w bok, przyciski >= 44px, podgląd u góry", m360.sw && m360.btns && m360.stageH > 60 && m360.stageH <= m360.vh * 0.45, m360);

  // Motywy (Jasny / Ciemny / Retro) zmieniają UI, nie kartę w shadow DOM
  const cardBgBefore = await pg.evaluate(() => getComputedStyle(document.querySelector(".kr-stage").shadowRoot.querySelector(".kw")).color);
  await pg.evaluate(() => { document.documentElement.dataset.theme = "dark"; document.documentElement.dataset.skin = "gb"; });
  const cardBgAfter = await pg.evaluate(() => getComputedStyle(document.querySelector(".kr-stage").shadowRoot.querySelector(".kw")).color);
  ok("Motywy (Ciemny/Retro) nie zmieniają stylu karty", cardBgBefore === cardBgAfter, { cardBgBefore, cardBgAfter });

  // EN i18n
  await pg.evaluate(() => { document.documentElement.lang = "en"; });
  await pg.click('[data-krstep="2"]');
  const enTxt = await pg.textContent(".kr-body");
  ok("i18n EN w kreatorze działa", /Hit Points|Pokémon Type/.test(enTxt), enTxt.slice(0, 80));
  await pg.evaluate(() => { document.documentElement.lang = "pl"; });

  // Krok 3 (suwaki + Undo) + Krok 5 (PNG & WebP export)
  await pg.click('[data-krstep="2"]');
  await pg.click('[data-krhp="10"]');
  const hpAfter = await pg.evaluate(() => document.querySelector(".kr-stage").shadowRoot.querySelector(".hp").textContent);
  ok("Krok 3: zmiana HP aktualizuje podgląd (90 -> 100)", hpAfter === "100", hpAfter);
  await pg.click("#krUndo");
  await pg.waitForTimeout(250);
  const hpUndo = await pg.evaluate(() => document.querySelector(".kr-stage").shadowRoot.querySelector(".hp").textContent);
  ok("Cofnij (Undo) przywraca HP 90", hpUndo === "90", hpUndo);

  // Eksport PNG i WebP
  const exp = await pg.evaluate(async () => {
    const K = await import("/src/kreator.js");
    const st = K.starterTemplate("pokemon");
    const png = await K.exportCardBlob(st, new Map(), "image/png", "./tools/karty/");
    const webp = await K.exportCardBlob(st, new Map(), "image/webp", "./tools/karty/");
    return { pngType: png.type, pngSize: png.size, webpType: webp.type, webpSize: webp.size };
  });
  ok("Eksport PNG i WebP generuje poprawne obrazy", exp.pngType === "image/png" && exp.pngSize > 10000 && exp.webpSize > 5000, exp);

  // K2: brak EXIF po cropAndStripExif + rozmiar <= 100 KB + 50 kart w IndexedDB
  const k2 = await pg.evaluate(async () => {
    const KF = await import("/src/kreator-foto.js");
    // Syntetyczny JPEG z nagłówkiem EXIF APP1 (0xFF 0xE1 + "Exif\0\0GPS")
    const c = document.createElement("canvas"); c.width = 1200; c.height = 900;
    const g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 1200, 900); gr.addColorStop(0, "#e63946"); gr.addColorStop(1, "#1d3557");
    g.fillStyle = gr; g.fillRect(0, 0, 1200, 900);
    const rawBlob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.9));
    const rawBuf = new Uint8Array(await rawBlob.arrayBuffer());
    const exifSeg = new Uint8Array([0xFF, 0xE1, 0x00, 0x10, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x47, 0x50, 0x53, 0x5F, 0x54, 0x45, 0x53, 0x54]);
    const withExif = new Uint8Array(rawBuf.length + exifSeg.length);
    withExif.set(rawBuf.slice(0, 2), 0); withExif.set(exifSeg, 2); withExif.set(rawBuf.slice(2), 2 + exifSeg.length);
    const u = URL.createObjectURL(new Blob([withExif], { type: "image/jpeg" }));
    const img = await KF.loadImgElement(u);
    URL.revokeObjectURL(u);
    const stripped = await KF.cropAndStripExif(img, [0.25, 0.25, 1.5]);
    const bytes = new Uint8Array(await stripped.arrayBuffer());
    const txt = new TextDecoder("latin1").decode(bytes);
    const hasExif = txt.includes("Exif") || txt.includes("GPS_TEST");
    // 50 kart w IndexedDB
    for (let i = 0; i < 50; i++) await KF.saveFanCard({ k: "fan-t" + i, n: "Card " + i, typ: "pokemon" });
    await KF.saveImage("img-test1", stripped);
    const cards = await KF.listFanCards();
    const gotImg = await KF.loadImage("img-test1");
    return { size: stripped.size, max: KF.MAX_BYTES, hasExif, cardsN: cards.length, imgOk: !!gotImg && gotImg.bytes === stripped.size };
  });
  ok("K2: EXIF/GPS usunięte, rozmiar <= 100 KB, 50 kart w IndexedDB", !k2.hasExif && k2.size <= k2.max && k2.cardsN >= 50 && k2.imgOk, k2);

  // Desktop 1280px 2-kolumnowy układ
  await pg.setViewportSize({ width: 1280, height: 800 });
  await pg.waitForTimeout(200);
  const d1280 = await pg.evaluate(() => {
    const p = document.querySelector(".kr-prevbar").getBoundingClientRect();
    const m = document.querySelector(".kr-main").getBoundingClientRect();
    return { sideBySide: m.left >= p.right - 2, noOverflow: document.documentElement.scrollWidth <= innerWidth + 1 };
  });
  ok("1280px: układ 2-kolumnowy bez przewijania w bok", d1280.sideBySide && d1280.noOverflow, d1280);
  ok("0 błędów JS", errs.length === 0, errs);
  await pg.close();
} finally {
  await br.close();
  srv.close();
}
console.log(zle ? `kreator-k1-k2: BŁĘDY ${zle}` : "kreator-k1-k2: OK");
process.exit(zle ? 1 : 0);
