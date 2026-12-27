// M1-K1 & K2: Kreator kart fanowskich (5 kroków, mobile-first 360px + 1280px 2-kolumnowy, PL/EN, Jasny/Ciemny/Retro).
// Moduł ładowany leniwie przez 20-kreator-boot.js; korzysta ze wspólnego src/karta-widok.js i src/kreator-foto.js.
import * as KV from "./karta-widok.js";
import * as KF from "./kreator-foto.js";
import "./kreator-moc.js";

const DRAFT_KEY = "ptcg-kreator-draft-v1";
const LIB_IL = ["fire-3", "water-3", "grass-3", "elec-3", "psychic-3", "fighting-3", "dark-3", "dragon-3", "league-1", "league-2", "league-3", "johto-1"];
const LIB_PO = ["fire-3", "water-3", "grass-3", "elec-3", "psychic-3", "fighting-3", "dark-3", "dragon-3", "league-1", "johto-1"];

const TXT = {
  pl: {
    steps: ["Rodzaj", "Obraz", "Typ i życie", "Moc", "Gotowe"],
    tapZoom: "Dotknij kartę, aby powiększyć",
    undo: "Cofnij",
    back: "Wstecz",
    next: "Dalej",
    saveCard: "Zapisz kartę",
    slimOn: "Rozwiń",
    slimOff: "Zwiń",
    pickKind: "Wybierz rodzaj karty (gotowy szablon startowy):",
    kinds: {
      pokemon: ["Pokémon Basic", "HP, typ, słabość, koszt ucieczki i ataki"],
      supporter: ["Trener (Supporter)", "Jednorazowe wsparcie na turę"],
      item: ["Trener (Item)", "Przedmiot – dowolna liczba na turę"],
      tool: ["Narzędzie (Tool)", "Dołączane do Pokémona"],
      stadium: ["Stadion (Stadium)", "Wspólna arena dla obu graczy"]
    },
    pickImg: "Wybierz grafikę z biblioteki, z Pokédexu albo wgraj własne zdjęcie:",
    uploadBtn: "Aparat / Galeria",
    dexBtn: "Z karty w Pokédexie",
    dexPh: "Szukaj karty (np. Pikachu, Charizard, Iono)...",
    dexEmpty: "Brak pasujących kart w Pokédexie.",
    dexLoading: "Wczytuję grafikę karty...",
    dexApplied: "Wczytano grafikę z Pokédexu — możesz dopasować kadr poniżej",
    cropHint: "Przesuń i powiększ w ramce 690×430 (EXIF/GPS usuwane automatycznie, ≤ 100 KB).",
    applyCrop: "Zapisz kadr",
    zoomLbl: "Powiększenie",
    portraitLbl: "Ikonka właściciela karty (tylko Pokémon, opcjonalnie):",
    portraitNone: "Bez ikonki",
    portraitUpload: "Wgraj własną ikonkę",
    portraitSaved: "Własna ikonka zapisana",
    prizeLbl: "Nagrody za znokautowanie (wariant)",
    prizes: [["", "1 nagroda · Zwykły"], ["ex", "2 nagrody · ex"], ["mega", "3 nagrody · Mega ex"]],
    hpLbl: "Punkty życia (HP)",
    typeLbl: "Typ Pokémona",
    weakLbl: "Słabość (×2)",
    none: "Brak",
    rcLbl: "Koszt wycofania",
    atkName: "Nazwa ataku",
    atkDmg: "Obrażenia ataku",
    atkCost: "Koszt Energii (kliknij, aby dodać; kliknij poniżej, aby usunąć)",
    clearCost: "Wyczyść koszt",
    layoutLbl: "Układ Pokémona (Zdolność albo 2. atak)",
    layout1: "1 atak + Zdolność",
    layout2: "2 ataki (bez Zdolności)",
    atkTab: "Atak",
    powerSlot: "Krok 4 (Moc i klocki efektów) — aktywny po podpięciu katalogu klocków (K3).",
    atkText: "Opis efektu (EN na karcie):",
    cardName: "Nazwa karty",
    authorName: "Autor / Trener",
    dlPng: "Pobierz PNG",
    dlWebp: "Pobierz WebP",
    dlPrintA4: "Plik do druku (A4 · 63×88 mm)",
    printNow: "Drukuj (63×88 mm)",
    savedDraft: "Szkic zapisany automatycznie",
    imgSaved: "Zdjęcie zapisane bez EXIF",
    errImg: "Błąd obrazka: "
  },
  en: {
    steps: ["Type", "Image", "Type & HP", "Power", "Finish"],
    tapZoom: "Tap card to enlarge",
    undo: "Undo",
    back: "Back",
    next: "Next",
    saveCard: "Save card",
    slimOn: "Expand",
    slimOff: "Collapse",
    pickKind: "Choose card type (starter template):",
    kinds: {
      pokemon: ["Basic Pokémon", "HP, type, weakness, retreat cost & attacks"],
      supporter: ["Trainer (Supporter)", "One per turn support effect"],
      item: ["Trainer (Item)", "Play any number per turn"],
      tool: ["Pokémon Tool", "Attach to one of your Pokémon"],
      stadium: ["Stadium", "Shared arena for both players"]
    },
    pickImg: "Pick from library, Pokédex card, or upload your own photo:",
    uploadBtn: "Camera / Gallery",
    dexBtn: "From Pokédex card",
    dexPh: "Search card (e.g. Pikachu, Charizard, Iono)...",
    dexEmpty: "No matching cards in Pokédex.",
    dexLoading: "Loading card artwork...",
    dexApplied: "Loaded Pokédex artwork — you can adjust the crop below",
    cropHint: "Drag and zoom inside the 690×430 frame (EXIF/GPS stripped automatically, ≤ 100 KB).",
    applyCrop: "Apply crop",
    zoomLbl: "Zoom",
    portraitLbl: "Card owner icon (Pokémon only, optional):",
    portraitNone: "No icon",
    portraitUpload: "Upload own icon",
    portraitSaved: "Custom icon saved",
    prizeLbl: "Prizes on KO (card tier)",
    prizes: [["", "1 Prize · Regular"], ["ex", "2 Prizes · ex"], ["mega", "3 Prizes · Mega ex"]],
    hpLbl: "Hit Points (HP)",
    typeLbl: "Pokémon Type",
    weakLbl: "Weakness (×2)",
    none: "None",
    rcLbl: "Retreat Cost",
    atkName: "Attack name",
    atkDmg: "Attack damage",
    atkCost: "Energy cost (tap to add; tap chips below to remove)",
    clearCost: "Clear cost",
    layoutLbl: "Pokémon layout (Ability or 2nd attack)",
    layout1: "1 Attack + Ability",
    layout2: "2 Attacks (no Ability)",
    atkTab: "Attack",
    powerSlot: "Step 4 (Power & effect blocks) — enabled with the blocks catalog (K3).",
    atkText: "Effect text (EN on card):",
    cardName: "Card name",
    authorName: "Author / Trainer",
    dlPng: "Download PNG",
    dlWebp: "Download WebP",
    dlPrintA4: "Print sheet (A4 · 63×88 mm)",
    printNow: "Print (63×88 mm)",
    savedDraft: "Draft auto-saved",
    imgSaved: "Photo saved without EXIF",
    errImg: "Image error: "
  }
};

function uiLang() {
  const l = (document.documentElement.lang || localStorage.getItem("ptcg-ui-lang") || "pl").toLowerCase();
  return l.startsWith("en") ? "en" : "pl";
}

export function starterTemplate(typ = "pokemon") {
  if (typ === "supporter") return { schema: "fancard/v1", typ: "supporter", n: "Tosia's Cheer", autor: "Tosia", e: "Draw 3 cards.", epl: "Dobierz 3 karty.", il: { rodzaj: "biblioteka", id: "league-1", kadr: [0.5, 0.5, 1] }, klocki: [{ id: "dobierz_trener", ile: 3 }] };
  if (typ === "item") return { schema: "fancard/v1", typ: "item", n: "Super Snack", autor: "Tosia", e: "Heal 40 damage from 1 of your Pokémon.", epl: "Wylecz 40 obrażeń z 1 swojego Pokémona.", il: { rodzaj: "biblioteka", id: "grass-3", kadr: [0.5, 0.5, 1] }, klocki: [{ id: "leczenie_trener", ile: 40 }] };
  if (typ === "tool") return { schema: "fancard/v1", typ: "tool", n: "Lucky Scarf", autor: "Tosia", e: "The Pokémon this card is attached to gets +30 HP.", epl: "Pokémon z tym narzędziem ma +30 PŻ.", il: { rodzaj: "biblioteka", id: "water-3", kadr: [0.5, 0.5, 1] }, klocki: [{ id: "tool_hp", ile: 30 }] };
  if (typ === "stadium") return { schema: "fancard/v1", typ: "stadium", n: "Tosia's Arena", autor: "Tosia", t: "Fire", e: "Each Stage 2 Pokémon in play (both yours and your opponent's) gets -30 HP.", epl: "Każdy Pokémon Stage 2 w grze ma o 30 PŻ mniej.", il: { rodzaj: "biblioteka", id: "fire-3", kadr: [0.5, 0.5, 1] }, klocki: [{ id: "stadion_hp_stage2", ile: 30 }] };
  return {
    schema: "fancard/v1", typ: "pokemon", n: "Tosia's Sparky", autor: "Tosia",
    etap: "Basic", odmiana: null, ewolucja: null,
    hp: 90, t: "Lightning", w: "Fighting", rc: 1,
    ab: [],
    at: [{ n: "Spark Jump", cost: ["Lightning", "Colorless"], d: "40", e: "", klocki: [] }],
    il: { rodzaj: "biblioteka", id: "elec-3", kadr: [0.5, 0.5, 1] },
    portret: ""
  };
}

export function toRenderModel(card, extra = {}) {
  const base = {
    typ: card.typ || "pokemon",
    n: card.n || "Fan Card",
    boss: false,
    lv: (card.moc && card.moc.mocna ? "MOCNA · " : "") + "Fan-made",
    il: card.il && card.il.id ? card.il.id : "fire-3"
  };
  if (base.typ !== "pokemon") {
    return { ...base, t: card.t || undefined, e: card.e || "Draw 2 cards.", ...extra };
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
    rc: Number.isInteger(card.rc) ? card.rc : 1,
    ab: Array.isArray(card.ab) ? card.ab : [],
    at: Array.isArray(card.at) ? card.at : [],
    portret: card.portret || "",
    ...extra
  };
}

const escH = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const svgIco = name => (typeof window !== "undefined" && typeof window.uiIcon === "function") ? window.uiIcon(name) : "";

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
  const tmp = document.createElement("div");
  tmp.innerHTML = bodyHtml;
  const xhtml = new XMLSerializer().serializeToString(tmp.firstElementChild);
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

export function mount(rootEl, opts = {}) {
  if (!rootEl) return;
  const basePath = opts.basePath || "./tools/karty/";
  const imgUrlCache = new Map(); // id -> dataURL
  let step = 0;
  let atkIdx = 0;
  let undoStack = [];
  let state = loadDraft();
  let cropSrcImg = null, cropRawUrl = null, cropState = [0.5, 0.5, 1];
  let dexOpen = false, dexQ = "";
  let previewSlim = false, slimManual = false;
  let statusMsg = "";
  let powerHook = opts.powerHook || window.KREATOR_POWER_HOOK || null;

  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) { const d = JSON.parse(raw); if (d && d.typ) return d; }
    } catch {}
    return starterTemplate("pokemon");
  }
  function saveDraft() {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(state)); } catch {}
  }
  function pushUndo() {
    undoStack.push(JSON.stringify(state));
    if (undoStack.length > 25) undoStack.shift();
  }
  function doUndo() {
    if (!undoStack.length) return;
    state = JSON.parse(undoStack.pop());
    saveDraft();
    if (!window.__krScrollBound) {
    window.__krScrollBound = true;
    window.addEventListener("scroll", () => {
      if (innerWidth >= 960 || slimManual || step < 1) return;
      const want = window.scrollY > 90;
      if (want !== previewSlim) {
        previewSlim = want;
        const bar = rootEl.querySelector("#krPrevBar");
        if (bar) bar.classList.toggle("slim", previewSlim);
        const b = rootEl.querySelector("#krSlimTog");
        if (b) { const L0 = TXT[uiLang()]; b.textContent = previewSlim ? L0.slimOn : L0.slimOff; }
      }
    }, { passive: true });
  }

  render();
  }

  async function ensurePhotoLoaded() {
    if (state.il && state.il.rodzaj === "zdjecie" && state.il.id && !imgUrlCache.has(state.il.id)) {
      try {
        const rec = await KF.loadImage(state.il.id);
        if (rec && rec.blob) imgUrlCache.set(state.il.id, await KF.blobToDataUrl(rec.blob));
      } catch {}
    }
    if (state.portret && String(state.portret).startsWith("po-") && !imgUrlCache.has(state.portret)) {
      try {
        const rec = await KF.loadImage(state.portret);
        if (rec && rec.blob) imgUrlCache.set(state.portret, await KF.blobToDataUrl(rec.blob));
      } catch {}
    }
  }

  const zas = {
    plik: p => basePath + p,
    obraz: (kat, id) => {
      if (kat === "ilustracje" && state.il && state.il.rodzaj === "zdjecie" && imgUrlCache.has(id)) return imgUrlCache.get(id);
      if (kat === "portrety" && id && imgUrlCache.has(id)) return imgUrlCache.get(id);
      return `${basePath}${kat}/${id}.webp`;
    }
  };

  async function updatePreview() {
    await ensurePhotoLoaded();
    const stg = rootEl.querySelector(".kr-stage");
    if (!stg) return;
    try {
      await KV.wstaw(stg, toRenderModel(state), zas);
    } catch (e) {
      stg.textContent = String(e && e.message || e);
    }
  }

  function openFullscreen() {
    const ov = document.createElement("div");
    ov.className = "kr-zoomov";
    ov.innerHTML = `<div class="kr-zcard"></div>`;
    ov.addEventListener("click", () => ov.remove());
    document.body.appendChild(ov);
    KV.wstaw(ov.querySelector(".kr-zcard"), toRenderModel(state), zas).catch(() => {});
  }

  function renderStepBody(L) {
    if (step === 0) {
      const kinds = ["pokemon", "supporter", "item", "tool", "stadium"];
      return `<p style="margin:0;font-weight:600">${escH(L.pickKind)}</p>
        <div class="kr-grid">${kinds.map(k => `<button type="button" class="kr-tile${state.typ === k ? " on" : ""}" data-krkind="${k}"><span>${escH(L.kinds[k][0])}</span><small>${escH(L.kinds[k][1])}</small></button>`).join("")}</div>`;
    }
    if (step === 1) {
      const cropUi = cropSrcImg ? `
        <p class="hint" style="margin:0">${escH(L.cropHint)}</p>
        <div class="kr-cropbox" id="krCropBox"><img id="krCropImg" src="${cropRawUrl}" alt=""></div>
        <div class="kr-slider"><span>${escH(L.zoomLbl)}</span><input type="range" id="krZoom" min="1" max="4" step="0.05" value="${cropState[2]}"><span class="kr-val">${Math.round(cropState[2] * 100)}%</span></div>
        <div class="kr-row"><button type="button" class="kr-btn pri" id="krApplyCrop">${escH(L.applyCrop)}</button></div>` : "";
      const hasDex = typeof CARDS !== "undefined" && Array.isArray(CARDS) && CARDS.length > 0 && typeof PRINTS !== "undefined";
      const dexPicker = hasDex && dexOpen ? renderDexPicker(L) : "";
      const portUi = state.typ === "pokemon" ? `
        <p style="margin:6px 0 0;font-weight:600">${escH(L.portraitLbl)}</p>
        <div class="kr-row">
          <label class="kr-btn" style="cursor:pointer">${escH(L.portraitUpload)}<input type="file" id="krPoFile" accept="image/*" hidden></label>
        </div>
        <div class="kr-thumbs">
          <button type="button" class="kr-thumb${!state.portret ? " on" : ""}" data-krpo="" aria-label="${escH(L.portraitNone)}" style="display:flex;align-items:center;justify-content:center;font:600 12px/1.1 inherit;color:var(--fg);padding:4px;text-align:center">${escH(L.portraitNone)}</button>
          ${state.portret && String(state.portret).startsWith("po-") && imgUrlCache.has(state.portret) ? `<button type="button" class="kr-thumb on" data-krpo="${escH(state.portret)}" aria-label="Custom icon"><img src="${imgUrlCache.get(state.portret)}" alt=""></button>` : ""}
          ${LIB_PO.map(id => `<button type="button" class="kr-thumb${state.portret === id ? " on" : ""}" data-krpo="${id}" aria-label="${id}"><img src="${basePath}portrety/${id}.webp" alt=""></button>`).join("")}
        </div>` : "";
      return `<p style="margin:0;font-weight:600">${escH(L.pickImg)}</p>
        <div class="kr-row">
          <label class="kr-btn pri" style="cursor:pointer">${escH(L.uploadBtn)}<input type="file" id="krFile" accept="image/*" hidden></label>
          ${hasDex ? `<button type="button" class="kr-btn${dexOpen ? " pri" : ""}" id="krDexToggle">${svgIco("book")} ${escH(L.dexBtn)}</button>` : ""}
          ${statusMsg ? `<span class="hint">${escH(statusMsg)}</span>` : ""}
        </div>
        ${dexPicker}
        ${cropUi}
        <div class="kr-thumbs">${LIB_IL.map(id => `<button type="button" class="kr-thumb${state.il && state.il.rodzaj === "biblioteka" && state.il.id === id ? " on" : ""}" data-kril="${id}" aria-label="${id}"><img src="${basePath}ilustracje/${id}.webp" alt=""></button>`).join("")}</div>
        ${portUi}`;
    }
    if (step === 2) {
      if (state.typ !== "pokemon") {
        return `<label style="font-weight:600">${escH(L.atkText)}<textarea class="kr-inp" id="krTrainerE" rows="3">${escH(state.e || "")}</textarea></label>`;
      }
      const eBtn = (ty, attr, active) => `<button type="button" class="kr-ebtn${active ? " on" : ""}" ${attr}="${ty}" aria-label="${ty}" title="${ty}"><img src="${basePath}energie/${ty}${ty === "Darkness" || ty === "Metal" ? ".svg" : ".webp"}" alt=""></button>`;
      const curOdm = state.odmiana || "";
      return `
        <div><b>${escH(L.prizeLbl)}</b>
          <div class="kr-row">${L.prizes.map(([val, lbl]) => `<button type="button" class="kr-btn${curOdm === val ? " pri" : ""}" data-krodm="${val}">${escH(lbl)}</button>`).join("")}</div>
        </div>
        <div><b>${escH(L.hpLbl)}</b>
          <div class="kr-slider"><button type="button" class="kr-btn" data-krhp="-10">−</button><input type="range" id="krHp" min="30" max="380" step="10" value="${state.hp}"><button type="button" class="kr-btn" data-krhp="10">+</button><span class="kr-val">${state.hp}</span></div>
        </div>
        <div><b>${escH(L.typeLbl)}</b><div class="kr-egrid">${KV.TYPY.map(ty => eBtn(ty, "data-krtype", state.t === ty)).join("")}</div></div>
        <div><b>${escH(L.weakLbl)}</b><div class="kr-egrid"><button type="button" class="kr-btn${!state.w ? " pri" : ""}" data-krweak="">${escH(L.none)}</button>${KV.TYPY.filter(x => x !== "Colorless").map(ty => eBtn(ty, "data-krweak", state.w === ty)).join("")}</div></div>
        <div><b>${escH(L.rcLbl)}</b><div class="kr-row">${[0, 1, 2, 3, 4].map(n => `<button type="button" class="kr-btn${state.rc === n ? " pri" : ""}" data-krrc="${n}">${n}</button>`).join("")}</div></div>`;
    }
    if (step === 3) {
      if (typeof powerHook === "function") return `<div id="krPowerSlot"></div>`;
      const curE = state.typ === "pokemon" ? ((state.at && state.at[0] && state.at[0].e) || "") : (state.e || "");
      return `<p class="hint" style="margin:0">${escH(L.powerSlot)}</p>
        <label style="font-weight:600">${escH(L.atkText)}<textarea class="kr-inp" id="krEffText" rows="3">${escH(curE)}</textarea></label>`;
    }
    return `
      <label style="font-weight:600">${escH(L.cardName)}<input class="kr-inp" id="krName" value="${escH(state.n || "")}"></label>
      <label style="font-weight:600">${escH(L.authorName)}<input class="kr-inp" id="krAuthor" value="${escH(state.autor || "")}"></label>
      <div class="kr-row">
        <button type="button" class="kr-btn pri" id="krDlPng">${escH(L.dlPng)}</button>
        <button type="button" class="kr-btn" id="krDlWebp">${escH(L.dlWebp)}</button>
        <button type="button" class="kr-btn" id="krDlA4">${svgIco("printer")} ${escH(L.dlPrintA4)}</button>
        <button type="button" class="kr-btn" id="krPrintNow">${escH(L.printNow)}</button>
      </div>
      <div id="krFinishExtra"></div>
      <p class="hint" style="margin:0">${escH(statusMsg || L.savedDraft)}</p>`;
  }

  function dexCardsList() {
    if (typeof CARDS === "undefined" || !Array.isArray(CARDS) || typeof PRINTS === "undefined") return [];
    const q = dexQ.trim().toLowerCase();
    const out = [];
    for (const c of CARDS) {
      if (!c || c.fan || !c.p || !c.p.length) continue;
      if (q && !(c.n || "").toLowerCase().includes(q)) continue;
      const pid = c.p.find(id => PRINTS[id] && (PRINTS[id].im || PRINTS[id].art));
      if (!pid) continue;
      out.push({ c, p: PRINTS[pid] });
      if (out.length >= 18) break;
    }
    return out;
  }

  function renderDexGrid(L) {
    const items = dexCardsList();
    if (!items.length) return `<p class="hint" style="margin:4px 0">${escH(L.dexEmpty)}</p>`;
    return `<div class="kr-thumbs" style="grid-template-columns:repeat(auto-fill,minmax(76px,1fr))">${items.map(({ c, p }) => {
      const st = typeof bg === "function" ? bg(p, "t") : "";
      return `<button type="button" class="kr-thumb" data-krdex="${escH(p.id)}" title="${escH(c.n)}" aria-label="${escH(c.n)}" style="aspect-ratio:63/88;position:relative;${st}"><span style="position:absolute;inset:auto 0 0 0;background:rgba(0,0,0,.68);color:#fff;font-size:10px;line-height:1.15;padding:2px 3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escH(c.n)}</span></button>`;
    }).join("")}</div>`;
  }

  function renderDexPicker(L) {
    return `<div id="krDexBox" style="display:flex;flex-direction:column;gap:8px;padding:8px;border:1px solid var(--line);border-radius:10px;background:var(--bg,#151822)">
      <input type="search" class="kr-inp" id="krDexSearch" value="${escH(dexQ)}" placeholder="${escH(L.dexPh)}" autocomplete="off">
      <div id="krDexResults">${renderDexGrid(L)}</div>
    </div>`;
  }

  async function loadDexCardImage(p) {
    const tcgdexUrl = () => {
      const s = (p.s || "").slice(0, 2) === "me" || p.s === "30th" ? "me" : "sv";
      return `https://assets.tcgdex.net/en/${s}/${p.s}/${p.n}/high.webp`;
    };
    if (p.art) return await KF.loadImgElement(p.art);
    if (typeof PAGES !== "undefined" && PAGES && typeof pgImg === "function") {
      return await KF.loadImgElement(pgImg(p, "l"));
    }
    if (p.im && Array.isArray(p.im[1])) {
      try {
        const [sh, idx] = p.im[1];
        const sheet = await KF.loadImgElement(`img/l${sh}.webp`);
        const tw = sheet.naturalWidth / 4, th = sheet.naturalHeight / 3;
        const col = idx % 4, row = Math.floor(idx / 4);
        const c = document.createElement("canvas");
        c.width = Math.round(tw); c.height = Math.round(th);
        c.getContext("2d").drawImage(sheet, col * tw, row * th, tw, th, 0, 0, c.width, c.height);
        const url = c.toDataURL("image/png");
        return await KF.loadImgElement(url);
      } catch {}
    }
    return await KF.loadImgElement(tcgdexUrl());
  }

  function updateCropTransform() {
    const box = rootEl.querySelector("#krCropBox"), img = rootEl.querySelector("#krCropImg");
    if (!box || !img || !cropSrcImg) return;
    const bw = box.clientWidth || 300, bh = box.clientHeight || (bw * KF.CROP_H / KF.CROP_W);
    const nw = cropSrcImg.naturalWidth, nh = cropSrcImg.naturalHeight;
    const scaleCover = Math.max(bw / nw, bh / nh) * cropState[2];
    const dw = nw * scaleCover, dh = nh * scaleCover;
    const dx = -cropState[0] * Math.max(0, dw - bw), dy = -cropState[1] * Math.max(0, dh - bh);
    img.style.width = dw + "px"; img.style.height = dh + "px";
    img.style.transform = `translate(${dx}px,${dy}px)`;
  }

  function wireCropDrag() {
    const box = rootEl.querySelector("#krCropBox");
    if (!box || !cropSrcImg) return;
    updateCropTransform();
    let drag = null;
    box.addEventListener("pointerdown", e => { box.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, ox: cropState[0], oy: cropState[1] }; });
    box.addEventListener("pointermove", e => {
      if (!drag) return;
      const bw = box.clientWidth || 300, bh = box.clientHeight || 180;
      const dx = (e.clientX - drag.x) / bw, dy = (e.clientY - drag.y) / bh;
      cropState[0] = Math.max(0, Math.min(1, drag.ox - dx));
      cropState[1] = Math.max(0, Math.min(1, drag.oy - dy));
      updateCropTransform();
    });
    box.addEventListener("pointerup", () => { drag = null; });
    const z = rootEl.querySelector("#krZoom");
    if (z) z.addEventListener("input", () => { cropState[2] = parseFloat(z.value) || 1; const v = z.nextElementSibling; if (v) v.textContent = Math.round(cropState[2] * 100) + "%"; updateCropTransform(); });
  }

  function render() {
    const L = TXT[uiLang()];
    powerHook = opts.powerHook || window.KREATOR_POWER_HOOK || null;
    rootEl.innerHTML = `<div class="kr-wrap">
      <div class="kr-prevbar${previewSlim ? " slim" : ""}" id="krPrevBar">
        <div class="kr-stage" title="${escH(L.tapZoom)}" role="button" tabindex="0" aria-label="${escH(L.tapZoom)}"></div>
        <div class="kr-prevmeta"><span class="kr-prevhint">${escH(L.tapZoom)}</span><button type="button" class="kr-btn kr-slim-btn" id="krSlimTog" style="padding:6px 10px;font-size:12px">${escH(previewSlim ? L.slimOn : L.slimOff)}</button><button type="button" class="kr-btn" id="krUndo" ${undoStack.length ? "" : "disabled"}>${escH(L.undo)}</button></div>
      </div>
      <div class="kr-main">
        <div class="kr-steps" role="tablist">${L.steps.map((s, i) => `<button type="button" role="tab" aria-selected="${i === step}" class="kr-step${i === step ? " on" : ""}" data-krstep="${i}"><b class="kr-sn">${i + 1}</b><span>${escH(s)}</span></button>`).join("")}</div>
        <div class="kr-body">${renderStepBody(L)}</div>
        <div class="kr-nav">
          <button type="button" class="kr-btn" id="krBack" ${step === 0 ? "disabled" : ""}>${escH(L.back)}</button>
          <span>${step + 1} / 5</span>
          ${step === 4 ? `<button type="button" class="kr-btn pri" id="krNavSave">${escH(L.saveCard)}</button>` : `<button type="button" class="kr-btn pri" id="krNext">${escH(L.next)}</button>`}
        </div>
      </div>
    </div>`;

    rootEl.querySelector(".kr-stage").addEventListener("click", openFullscreen);
    rootEl.querySelector("#krSlimTog")?.addEventListener("click", () => {
      previewSlim = !previewSlim; slimManual = true;
      rootEl.querySelector("#krPrevBar")?.classList.toggle("slim", previewSlim);
      const b = rootEl.querySelector("#krSlimTog"); if (b) b.textContent = previewSlim ? L.slimOn : L.slimOff;
    });
    rootEl.querySelector("#krUndo").addEventListener("click", doUndo);
    rootEl.querySelector("#krBack").addEventListener("click", () => { if (step > 0) { step--; slimManual = false; render(); } });
    rootEl.querySelector("#krNext")?.addEventListener("click", () => { if (step < 4) { step++; slimManual = false; render(); } });
    rootEl.querySelector("#krNavSave")?.addEventListener("click", () => {
      const btn = rootEl.querySelector("#krSaveFan");
      if (btn) btn.click();
      else { saveDraft(); statusMsg = L.savedDraft; render(); }
    });
    rootEl.querySelectorAll("[data-krstep]").forEach(b => b.addEventListener("click", () => { step = +b.dataset.krstep; slimManual = false; render(); }));

    // Zwijanie podglądu przy focusie pola tekstowego na telefonie (<= 959px)
    rootEl.querySelectorAll("input[type=text],input:not([type]),textarea").forEach(inp => {
      inp.addEventListener("focus", () => { if (innerWidth < 960) rootEl.querySelector("#krPrevBar")?.classList.add("slim"); });
      inp.addEventListener("blur", () => { rootEl.querySelector("#krPrevBar")?.classList.remove("slim"); });
    });

    // Krok 1
    rootEl.querySelectorAll("[data-krkind]").forEach(b => b.addEventListener("click", () => {
      pushUndo(); state = starterTemplate(b.dataset.krkind); saveDraft(); render();
    }));
    // Krok 2
    rootEl.querySelectorAll("[data-kril]").forEach(b => b.addEventListener("click", () => {
      pushUndo(); state.il = { rodzaj: "biblioteka", id: b.dataset.kril, kadr: [0.5, 0.5, 1] }; saveDraft(); render();
    }));
    rootEl.querySelectorAll("[data-krpo]").forEach(b => b.addEventListener("click", () => {
      pushUndo(); state.portret = b.dataset.krpo; saveDraft(); render();
    }));
    const poFi = rootEl.querySelector("#krPoFile");
    if (poFi) poFi.addEventListener("change", async () => {
      const f = poFi.files && poFi.files[0]; if (!f) return;
      const tmpUrl = URL.createObjectURL(f);
      try {
        const img = await KF.loadImgElement(tmpUrl);
        const blob = await KF.cropPortraitSquare(img);
        const id = KF.genImageId("po-");
        await KF.saveImage(id, blob, { portrait: true });
        imgUrlCache.set(id, await KF.blobToDataUrl(blob));
        pushUndo();
        state.portret = id;
        saveDraft();
        statusMsg = `${L.portraitSaved} (${Math.round(blob.size / 1024)} KB)`;
        render();
      } catch (e) { statusMsg = L.errImg + (e.message || e); render(); }
      finally { URL.revokeObjectURL(tmpUrl); }
    });
    const fi = rootEl.querySelector("#krFile");
    if (fi) fi.addEventListener("change", async () => {
      const f = fi.files && fi.files[0]; if (!f) return;
      try {
        if (cropRawUrl) URL.revokeObjectURL(cropRawUrl);
        cropRawUrl = URL.createObjectURL(f);
        cropSrcImg = await KF.loadImgElement(cropRawUrl);
        cropState = [0.5, 0.5, 1];
        statusMsg = "";
        if (!window.__krScrollBound) {
    window.__krScrollBound = true;
    window.addEventListener("scroll", () => {
      if (innerWidth >= 960 || slimManual || step < 1) return;
      const want = window.scrollY > 90;
      if (want !== previewSlim) {
        previewSlim = want;
        const bar = rootEl.querySelector("#krPrevBar");
        if (bar) bar.classList.toggle("slim", previewSlim);
        const b = rootEl.querySelector("#krSlimTog");
        if (b) { const L0 = TXT[uiLang()]; b.textContent = previewSlim ? L0.slimOn : L0.slimOff; }
      }
    }, { passive: true });
  }

  render();
      } catch (e) { statusMsg = L.errImg + (e.message || e); render(); }
    });
    const apCrop = rootEl.querySelector("#krApplyCrop");
    if (apCrop) apCrop.addEventListener("click", async () => {
      if (!cropSrcImg) return;
      try {
        const blob = await KF.cropAndStripExif(cropSrcImg, cropState);
        const id = KF.genImageId();
        await KF.saveImage(id, blob, { kadr: cropState.slice() });
        imgUrlCache.set(id, await KF.blobToDataUrl(blob));
        pushUndo();
        state.il = { rodzaj: "zdjecie", id, kadr: cropState.slice() };
        saveDraft();
        statusMsg = `${L.imgSaved} (${Math.round(blob.size / 1024)} KB)`;
        cropSrcImg = null;
        if (!window.__krScrollBound) {
    window.__krScrollBound = true;
    window.addEventListener("scroll", () => {
      if (innerWidth >= 960 || slimManual || step < 1) return;
      const want = window.scrollY > 90;
      if (want !== previewSlim) {
        previewSlim = want;
        const bar = rootEl.querySelector("#krPrevBar");
        if (bar) bar.classList.toggle("slim", previewSlim);
        const b = rootEl.querySelector("#krSlimTog");
        if (b) { const L0 = TXT[uiLang()]; b.textContent = previewSlim ? L0.slimOn : L0.slimOff; }
      }
    }, { passive: true });
  }

  render();
      } catch (e) { statusMsg = L.errImg + (e.message || e); render(); }
    });
    const dexTgl = rootEl.querySelector("#krDexToggle");
    if (dexTgl) dexTgl.addEventListener("click", () => { dexOpen = !dexOpen; render(); });
    const wireDexClicks = () => {
      rootEl.querySelectorAll("[data-krdex]").forEach(b => b.addEventListener("click", async () => {
        const p = typeof PRINTS !== "undefined" && PRINTS[b.dataset.krdex];
        if (!p) return;
        statusMsg = L.dexLoading;
        if (!window.__krScrollBound) {
    window.__krScrollBound = true;
    window.addEventListener("scroll", () => {
      if (innerWidth >= 960 || slimManual || step < 1) return;
      const want = window.scrollY > 90;
      if (want !== previewSlim) {
        previewSlim = want;
        const bar = rootEl.querySelector("#krPrevBar");
        if (bar) bar.classList.toggle("slim", previewSlim);
        const b = rootEl.querySelector("#krSlimTog");
        if (b) { const L0 = TXT[uiLang()]; b.textContent = previewSlim ? L0.slimOn : L0.slimOff; }
      }
    }, { passive: true });
  }

  render();
        try {
          const img = await loadDexCardImage(p);
          if (cropRawUrl && cropRawUrl.startsWith("blob:")) URL.revokeObjectURL(cropRawUrl);
          cropSrcImg = img;
          cropRawUrl = img.src;
          cropState = [0.5, 0.20, 1.18];
          const blob = await KF.cropAndStripExif(img, cropState);
          const id = KF.genImageId();
          await KF.saveImage(id, blob, { kadr: cropState.slice(), dex: p.id });
          imgUrlCache.set(id, await KF.blobToDataUrl(blob));
          pushUndo();
          state.il = { rodzaj: "zdjecie", id, kadr: cropState.slice() };
          saveDraft();
          dexOpen = false;
          statusMsg = `${L.dexApplied} (${Math.round(blob.size / 1024)} KB)`;
          if (!window.__krScrollBound) {
    window.__krScrollBound = true;
    window.addEventListener("scroll", () => {
      if (innerWidth >= 960 || slimManual || step < 1) return;
      const want = window.scrollY > 90;
      if (want !== previewSlim) {
        previewSlim = want;
        const bar = rootEl.querySelector("#krPrevBar");
        if (bar) bar.classList.toggle("slim", previewSlim);
        const b = rootEl.querySelector("#krSlimTog");
        if (b) { const L0 = TXT[uiLang()]; b.textContent = previewSlim ? L0.slimOn : L0.slimOff; }
      }
    }, { passive: true });
  }

  render();
        } catch (e) { statusMsg = L.errImg + (e.message || e); render(); }
      }));
    };
    const dexIn = rootEl.querySelector("#krDexSearch");
    if (dexIn) {
      dexIn.addEventListener("input", () => {
        dexQ = dexIn.value;
        const box = rootEl.querySelector("#krDexResults");
        if (box) { box.innerHTML = renderDexGrid(L); wireDexClicks(); }
      });
    }
    wireDexClicks();
    wireCropDrag();

    // Krok 3
    const setHp = v => { pushUndo(); state.hp = Math.max(30, Math.min(380, Math.round(v / 10) * 10)); saveDraft(); render(); };
    rootEl.querySelectorAll("[data-krodm]").forEach(b => b.addEventListener("click", () => {
      pushUndo();
      state.odmiana = b.dataset.krodm || null;
      saveDraft(); render();
    }));
    const hpR = rootEl.querySelector("#krHp");
    if (hpR) hpR.addEventListener("input", () => { state.hp = +hpR.value; hpR.nextElementSibling.nextElementSibling.textContent = state.hp; saveDraft(); updatePreview(); });
    rootEl.querySelectorAll("[data-krhp]").forEach(b => b.addEventListener("click", () => setHp(state.hp + (+b.dataset.krhp))));
    rootEl.querySelectorAll("[data-krtype]").forEach(b => b.addEventListener("click", () => { pushUndo(); state.t = b.dataset.krtype; saveDraft(); render(); }));
    rootEl.querySelectorAll("[data-krweak]").forEach(b => b.addEventListener("click", () => { pushUndo(); state.w = b.dataset.krweak || null; saveDraft(); render(); }));
    rootEl.querySelectorAll("[data-krrc]").forEach(b => b.addEventListener("click", () => { pushUndo(); state.rc = +b.dataset.krrc; saveDraft(); render(); }));
    const a0 = state.typ === "pokemon" && state.at && state.at[atkIdx];
    const setLayout = two => {
      if (state.typ !== "pokemon") return;
      if (two) {
        if (state.at.length >= 2 && !(state.ab && state.ab.length)) return;
        pushUndo();
        state.ab = [];
        if (state.at.length < 2) {
          const ty = state.t || "Colorless";
          state.at.push({ n: "Power Strike", cost: [ty, ty, "Colorless"], d: "80", e: "", klocki: [] });
        }
        atkIdx = 1;
      } else {
        if (state.at.length <= 1) return;
        pushUndo();
        state.at = state.at.slice(0, 1);
        atkIdx = 0;
      }
      saveDraft(); render();
    };
    rootEl.querySelectorAll("[data-krlay]").forEach(b => b.addEventListener("click", () => setLayout(b.dataset.krlay === "2")));
    rootEl.querySelectorAll("[data-kratk]").forEach(b => b.addEventListener("click", () => { atkIdx = +b.dataset.kratk; render(); }));
    const an = rootEl.querySelector("#krAtkN");
    if (an && a0) an.addEventListener("input", () => { a0.n = an.value; saveDraft(); updatePreview(); });
    const dr = rootEl.querySelector("#krDmg");
    if (dr && a0) dr.addEventListener("input", () => { a0.d = String(+dr.value); dr.nextElementSibling.nextElementSibling.textContent = a0.d; saveDraft(); updatePreview(); });
    rootEl.querySelectorAll("[data-krdmg]").forEach(b => b.addEventListener("click", () => {
      if (!a0) return; pushUndo(); a0.d = String(Math.max(0, Math.min(260, (parseInt(a0.d, 10) || 0) + (+b.dataset.krdmg)))); saveDraft(); render();
    }));
    rootEl.querySelectorAll("[data-kraddc]").forEach(b => b.addEventListener("click", () => {
      if (!a0 || (a0.cost || []).length >= 5) return; pushUndo(); a0.cost = [...(a0.cost || []), b.dataset.kraddc]; saveDraft(); render();
    }));
    rootEl.querySelectorAll("[data-krdelc]").forEach(b => b.addEventListener("click", () => {
      if (!a0) return; pushUndo(); a0.cost.splice(+b.dataset.krdelc, 1); saveDraft(); render();
    }));
    rootEl.querySelectorAll("[data-krclrc]").forEach(b => b.addEventListener("click", () => {
      if (!a0) return; pushUndo(); a0.cost = []; saveDraft(); render();
    }));
    const te = rootEl.querySelector("#krTrainerE");
    if (te) te.addEventListener("input", () => { state.e = te.value; saveDraft(); updatePreview(); });

    // Krok 4
    if (step === 3 && typeof powerHook === "function") {
      powerHook(rootEl.querySelector("#krPowerSlot"), { state, atkIdx, setAtkIdx: i => { atkIdx = i; render(); }, setLayout, basePath, typy: KV.TYPY, pushUndo, saveDraft, render, updatePreview, uiLang });
    } else {
      const ef = rootEl.querySelector("#krEffText");
      if (ef) ef.addEventListener("input", () => { if (state.typ === "pokemon" && state.at && state.at[0]) state.at[0].e = ef.value; else state.e = ef.value; saveDraft(); updatePreview(); });
    }

    // Krok 5
    const nmI = rootEl.querySelector("#krName");
    if (nmI) nmI.addEventListener("input", () => { state.n = nmI.value; saveDraft(); updatePreview(); });
    const auI = rootEl.querySelector("#krAuthor");
    if (auI) auI.addEventListener("input", () => { state.autor = auI.value; saveDraft(); updatePreview(); });
    const doDl = async (mime, ext) => {
      try {
        await ensurePhotoLoaded();
        const blob = await exportCardBlob(state, imgUrlCache, mime, basePath);
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = (state.n || "fancard").replace(/[^a-z0-9_-]+/gi, "-").toLowerCase() + "." + ext;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      } catch (e) { statusMsg = String(e.message || e); render(); }
    };
    const bPng = rootEl.querySelector("#krDlPng"), bWebp = rootEl.querySelector("#krDlWebp"), bA4 = rootEl.querySelector("#krDlA4"), bPr = rootEl.querySelector("#krPrintNow");
    if (bPng) bPng.addEventListener("click", () => doDl("image/png", "png"));
    if (bWebp) bWebp.addEventListener("click", () => doDl("image/webp", "webp"));
    if (bA4) bA4.addEventListener("click", async () => {
      try {
        await ensurePhotoLoaded();
        const blob = await exportPrintSheetBlob(state, imgUrlCache, 4, basePath);
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = (state.n || "fancard").replace(/[^a-z0-9_-]+/gi, "-").toLowerCase() + "-a4-druk.png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      } catch (e) { statusMsg = String(e.message || e); render(); }
    });
    if (bPr) bPr.addEventListener("click", async () => {
      try {
        await ensurePhotoLoaded();
        const blob = await exportCardBlob(state, imgUrlCache, "image/png", basePath);
        const dataUrl = await KF.blobToDataUrl(blob);
        const w = window.open("", "_blank");
        if (!w) { statusMsg = "Zezwól na okno drukowania w przeglądarce."; render(); return; }
        w.document.write(`<!doctype html><title>${escH(state.n || "Karta")} – druk 63×88 mm</title><style>@page{size:A4;margin:10mm}body{margin:0;display:flex;flex-wrap:wrap;gap:6mm;justify-content:center;background:#fff}img{width:63mm;height:88mm;border:0.2mm dashed #888;display:block}</style>${`<img src="${dataUrl}">`.repeat(4)}<script>window.onload=()=>setTimeout(()=>window.print(),150)</script>`);
        w.document.close();
      } catch (e) { statusMsg = String(e.message || e); render(); }
    });
    if (step === 4 && typeof window.KREATOR_FINISH_HOOK === "function") {
      window.KREATOR_FINISH_HOOK(rootEl.querySelector("#krFinishExtra"), { state, imgUrlCache, saveDraft, render, uiLang, cardImageDataUrl });
    }

    updatePreview();
  }

  if (!window.__krScrollBound) {
    window.__krScrollBound = true;
    window.addEventListener("scroll", () => {
      if (innerWidth >= 960 || slimManual || step < 1) return;
      const want = window.scrollY > 90;
      if (want !== previewSlim) {
        previewSlim = want;
        const bar = rootEl.querySelector("#krPrevBar");
        if (bar) bar.classList.toggle("slim", previewSlim);
        const b = rootEl.querySelector("#krSlimTog");
        if (b) { const L0 = TXT[uiLang()]; b.textContent = previewSlim ? L0.slimOn : L0.slimOff; }
      }
    }, { passive: true });
  }

  render();
  return { getState: () => state, setState: s => { pushUndo(); state = s; saveDraft(); render(); }, render, exportCardBlob: (m) => exportCardBlob(state, imgUrlCache, m, basePath) };
}
