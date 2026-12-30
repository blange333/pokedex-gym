// Kreator kart: model karty do rysowania i eksport (PNG, WebP, obraz do gry, arkusz A4). Wspólne dla starego i nowego widoku.
import * as KV from "./karta-widok.js";
import * as KF from "./kreator-foto.js";
import { dodaje } from "./kreator-v2.js";

const ACE_SUB = { item: "Item", tool: "Tool", stadium: "Stadium" };
export function toRenderModel(card, extra = {}) {
  const base = {
    typ: card.typ || "pokemon",
    n: card.n || "Fan Card",
    boss: false,
    lv: (card.moc && card.moc.mocna ? "MOCNA · " : "") + "Fan-made",
    il: card.il && card.il.id ? card.il.id : "st-colorless-1"
  };
  if (base.typ !== "pokemon") {
    return { ...base, ...(card.ace && ACE_SUB[base.typ] ? { typ: "ace", sub: ACE_SUB[base.typ] } : {}), t: card.t || undefined, e: card.e || "Draw 2 cards.", ...extra };
  }
  return {
    ...base,
    etap: card.etap || "Basic",
    odmiana: card.odmiana || undefined,
    ewolucja: card.ewolucja || undefined,
    trener: card.autor || "",
    hp: Number(card.hp) || 70,
    t: card.t || "Lightning",
    w: card.w || undefined,
    r: card.r || undefined,
    rc: Number.isInteger(card.rc) ? card.rc : 1,
    // bez epl: polskie tłumaczenie nie jest na karcie, a przełączałoby ją na czcionkę dla polskich znaków
    ab: (Array.isArray(card.ab) ? card.ab : []).map(({ n, e }) => ({ n, e })),
    at: (Array.isArray(card.at) ? card.at : []).map(({ epl, ...a }) => /^\d+$/.test(a.d) && (a.v2 ? dodaje(a.v2) : (a.klocki || []).some(b => b.id === "wiecej_za" || b.id === "wiecej_gdy")) ? { ...a, d: a.d + "+" } : a),
    portret: card.portret || "",
    ...extra
  };
}

// Eksport karty do PNG lub WebP (750×1049) z pełnym osadzeniem zasobów (data URL) przez SVG foreignObject -> Canvas.
export async function exportCardBlob(card, imgDataUrlMap, mime = "image/png", basePath = "./tools/karty/", opt = {}) {
  const cache = new Map();
  const fetchDataUrl = async (url) => {
    if (cache.has(url)) return cache.get(url);
    const r = await fetch(url);
    if (!r.ok) throw new Error("HTTP " + r.status + " " + url);
    const b = await r.blob();
    const u = await KF.blobToDataUrl(b);
    cache.set(url, u);
    return u;
  };
  const rm = toRenderModel(card);
  const needFiles = new Set();
  const T0 = { stadium: "Stadium", supporter: "Supporter", item: "Item", tool: "Tool", tm: "Item", ace: "AceSpec", energy: "Energy" }[rm.typ];
  needFiles.add("plyty/" + (T0 || rm.t) + ".webp");
  if (!T0) needFiles.add("plyty/fan/" + rm.t + ".webp");
  if (rm.ab && rm.ab.length) needFiles.add("ability.webp");
  for (const [, f] of KV.KROJE) needFiles.add("font/" + f);
  for (const ty of KV.TYPY) needFiles.add("energie/" + ty + (ty === "Darkness" || ty === "Metal" ? ".svg" : ".webp"));
  await Promise.all([...needFiles].map(p => fetchDataUrl(basePath + p).catch(() => "")));

  const resolveOb = async (kat, id) => {
    if (kat === "ilustracje" && card.il && card.il.rodzaj === "zdjecie" && imgDataUrlMap.has(id)) return imgDataUrlMap.get(id);
    if (kat === "portrety" && id && imgDataUrlMap.has(id)) return imgDataUrlMap.get(id);
    return await fetchDataUrl(`${basePath}${kat}/${id}.webp`);
  };
  const ilUrl = await resolveOb("ilustracje", rm.il);
  const poUrl = rm.typ === "pokemon" && rm.portret ? await resolveOb("portrety", rm.portret) : "";

  const zasInline = {
    plik: p => cache.get(basePath + p) || (basePath + p),
    obraz: (kat) => kat === "ilustracje" ? ilUrl : poUrl
  };
  const bodyHtml = KV.html(rm, zasInline);
  // Tekst dopasowuje się po ułożeniu na stronie, więc karta trafia na chwilę poza ekran (w shadow DOM, bez stylów aplikacji).
  const poza = document.createElement("div"), tmp = document.createElement("div");
  poza.style.cssText = `position:fixed;left:-9999px;top:0;width:${KV.SZER}px;height:${KV.WYS}px`;
  await KV.wczytajKroje({ plik: p => basePath + p });
  const cien = poza.attachShadow({ mode: "open" }); cien.innerHTML = `<style>${KV.CSS}</style>`; cien.append(tmp); tmp.innerHTML = bodyHtml;
  (document.querySelector("#kr2") || document.body).append(poza);
  let xhtml;
  try { await Promise.all([...tmp.querySelectorAll("img")].map(i => i.decode().catch(() => {}))); if (tmp.firstElementChild.offsetWidth) KV.dopasuj(tmp.firstElementChild); xhtml = new XMLSerializer().serializeToString(tmp.firstElementChild); } finally { poza.remove(); }
  const styleText = KV.krojeCss(zasInline) + KV.CSS;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${KV.SZER}" height="${KV.WYS}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style><![CDATA[${styleText}]]></style>${xhtml}</div></foreignObject></svg>`;
  const svgUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  const img = await KF.loadImgElement(svgUrl);
  const c = document.createElement("canvas");
  const outW = opt.w || 750;
  c.width = outW; c.height = Math.round(KV.WYS * outW / KV.SZER);
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, c.width, c.height);
  const out = await new Promise(r => c.toBlob(r, mime, mime === "image/webp" ? (opt.q || 0.9) : undefined));
  if (!out) throw new Error("Canvas export failed");
  return out;
}

// Obraz całej karty do gry (plansza, ręka, powiększenie): WebP, schodzi z wielkością i jakością aż zmieści się w limicie.
export async function cardImageDataUrl(card, imgDataUrlMap, basePath = "./tools/karty/", maxBytes = 120 * 1024) {
  let last = null;
  for (const [w, q] of [[600, 0.8], [500, 0.7], [420, 0.6], [360, 0.5], [300, 0.4]]) {
    last = await exportCardBlob(card, imgDataUrlMap, "image/webp", basePath, { w, q });
    if (last.size <= maxBytes) break;
  }
  return KF.blobToDataUrl(last);
}

// Eksport arkusza A4 do druku (300 DPI: 2480×3508 px, 4 kopie po 63×88 mm = 744×1039 px ze znacznikami cięcia).
export async function exportPrintSheetBlob(card, imgDataUrlMap, copies = 4, basePath = "./tools/karty/") {
  const cardBlob = await exportCardBlob(card, imgDataUrlMap, "image/png", basePath);
  const url = URL.createObjectURL(cardBlob);
  try {
    const img = await KF.loadImgElement(url);
    const W = 2480, H = 3508, CW = 744, CH = 1039, GAP = 90;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, W, H);
    const cols = 2, rows = Math.ceil(Math.min(4, Math.max(1, copies)) / 2);
    const startX = Math.round((W - (cols * CW + (cols - 1) * GAP)) / 2);
    const startY = Math.round((H - (rows * CH + (rows - 1) * GAP)) / 2);
    g.strokeStyle = "#666666";
    g.lineWidth = 2;
    const mark = (x, y) => {
      const m = 24, o = 8;
      // 4 narożniki cięcia
      for (const [cx, cy, sx, sy] of [[x, y, -1, -1], [x + CW, y, 1, -1], [x, y + CH, -1, 1], [x + CW, y + CH, 1, 1]]) {
        g.beginPath(); g.moveTo(cx + sx * o, cy); g.lineTo(cx + sx * (o + m), cy); g.stroke();
        g.beginPath(); g.moveTo(cx, cy + sy * o); g.lineTo(cx, cy + sy * (o + m)); g.stroke();
      }
    };
    const n = Math.min(4, Math.max(1, copies));
    for (let i = 0; i < n; i++) {
      const x = startX + (i % 2) * (CW + GAP);
      const y = startY + Math.floor(i / 2) * (CH + GAP);
      g.drawImage(img, x, y, CW, CH);
      mark(x, y);
    }
    const out = await new Promise(r => c.toBlob(r, "image/png"));
    if (!out) throw new Error("Print sheet export failed");
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
