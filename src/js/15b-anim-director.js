/* src/js/15b-anim-director.js — Warstwa widokowa AnimDirector (bez zmian w silniku/botach) */
const GB_HP_PREV = new Map();
const GB_HAND_PREV = new Set();
let GB_HAND_READY = false;
let GB_HP_GAME = null;
let GB_LOG_SEEN = 0;

function gbAnimResetGame(G) {
  if (GB_HP_GAME !== G) {
    GB_HP_PREV.clear();
    GB_HAND_PREV.clear();
    GB_HAND_READY = false;
    GB_HP_GAME = G;
    GB_LOG_SEEN = 0;
  }
}

function gbAnimOff() {
  try {
    return (typeof GP !== "undefined" && (GP.speed === 0 || GP.skip || GP.noFx)) ||
      (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion:reduce)").matches);
  } catch (e) { return true; }
}

/* 1) Dwuwarstwowy pasek HP (.gb-hpb-lag) */
function gbHpLagSync(G) {
  try {
    gbAnimResetGame(G);
    const B = document.querySelector("#gymMain .gb-board:not(.gb-curtain)");
    if (!B) return;
    const off = gbAnimOff();
    const seen = new Set();
    B.querySelectorAll(".gb-mon[data-gbu]").forEach(mon => {
      const uid = mon.getAttribute("data-gbu");
      const bar = mon.querySelector(".gb-hpb > i");
      if (!uid || !bar) return;
      seen.add(uid);
      const w = parseFloat(bar.style.width);
      const cur = Number.isFinite(w) ? Math.max(0, Math.min(100, w)) : 100;
      const prev = GB_HP_PREV.get(uid);
      GB_HP_PREV.set(uid, cur);
      if (off || prev == null || cur >= prev) return;
      const hpb = bar.parentElement;
      if (!hpb) return;
      hpb.querySelectorAll(".gb-hpb-lag").forEach(x => x.remove());
      const lag = document.createElement("span");
      lag.className = "gb-hpb-lag";
      lag.setAttribute("aria-hidden", "true");
      lag.style.width = prev + "%";
      hpb.insertBefore(lag, bar);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (lag.isConnected) lag.style.width = cur + "%";
      }));
      setTimeout(() => { try { lag.remove(); } catch (e) {} }, 700);
    });
    for (const k of [...GB_HP_PREV.keys()]) {
      if (!seen.has(k)) GB_HP_PREV.delete(k);
    }
  } catch (e) {}
}

/* 2) Błysk Słabości ×2 (.gb-weak-burst) */
const GB_WEAK_RE = /(słabość|słabości|weakness|×\s*2|\bx2\b)/i;
function gbHasWeakLog() {
  try {
    const cap = (typeof GP !== "undefined" && GP.cap) ? String(GP.cap) : "";
    const lg = (typeof GP !== "undefined" && Array.isArray(GP.log)) ? GP.log : [];
    const end = (typeof GP !== "undefined" && GP.logN != null) ? GP.logN : lg.length;
    const start = Math.max(GB_LOG_SEEN, end - 3, 0);
    let hit = GB_WEAK_RE.test(cap);
    for (let i = start; i < Math.min(end, lg.length); i++) {
      const txt = typeof lg[i] === "string" ? lg[i] : (lg[i] && lg[i].t) || "";
      if (GB_WEAK_RE.test(txt)) { hit = true; break; }
    }
    GB_LOG_SEEN = end;
    return hit;
  } catch (e) {}
  return false;
}
function gbWeakBurst(targetKey) {
  try {
    if (gbAnimOff()) return false;
    if (!gbHasWeakLog()) return false;
    const root = (typeof GB_CUR !== "undefined" && GB_CUR.el) ? GB_CUR.el : document.querySelector("#gymMain .gb-board");
    if (!root) return false;
    const mon = targetKey ? root.querySelector(`.gb-mon[data-gbm="${targetKey}"]`) : root.querySelector(".gb-side.op .gb-act .gb-mon");
    if (!mon) return false;
    mon.classList.remove("gb-weak-burst");
    void mon.offsetWidth;
    mon.classList.add("gb-weak-burst");
    setTimeout(() => { try { mon.classList.remove("gb-weak-burst"); } catch (e) {} }, 460);
    return true;
  } catch (e) { return false; }
}

/* 3) Krawędź maty od aktywnego Stadionu (data-stad-type) */
function gbStadType(st) {
  if (!st || !st.c) return "";
  const nm = String(st.c.n || "").toLowerCase();
  const tx = String(st.c.e || "").toLowerCase();
  const hay = nm + " " + tx;
  if (/\b(fire|pyro|flame|magma|volcan|furnace|ember|ogień|ognist)\b|\{r\}/i.test(hay)) return "fire";
  if (/\b(water|ocean|tide|sea|lake|river|rain|ice|wod[ay]|lodow)\b|\{w\}/i.test(hay)) return "water";
  if (/\b(grass|forest|jungle|garden|grove|woods|traw|las|puszcz)\b|\{g\}/i.test(hay)) return "grass";
  if (/\b(psychic|mesagoza|temple|altar|shrine|dream|ghost|psych|świątyn)\b|\{p\}/i.test(hay)) return "psychic";
  if (/\b(dark|darkness|night|shadow|rocket|watchtower|ruin|cave|mrok|ciem)\b|\{d\}/i.test(hay)) return "darkness";
  if (/\b(lightning|electric|storm|thunder|power plant|bolt|piorun|elektr)\b|\{l\}/i.test(hay)) return "lightning";
  return "neutral";
}
function gbStadSync(G) {
  try {
    const w = document.querySelector("#gymMain .gb-wrap");
    if (!w) return;
    const st = G && typeof G.stadium === "function" ? G.stadium() : null;
    if (!st) { w.removeAttribute("data-stad-type"); return; }
    w.setAttribute("data-stad-type", gbStadType(st));
  } catch (e) {}
}

/* 4) Proceduralne Mikro-SFX (Web Audio API, 0 plików zewnętrznych) */
const GB_SFX_KEY = "ptcg-gym-sfx";
const GB_SFX = {
  ctx: null,
  on: (function () { try { return localStorage.getItem(GB_SFX_KEY) === "1"; } catch (e) { return false; } })()
};

function gbSfxSyncBtn() {
  try {
    document.querySelectorAll("[data-gymsfx]").forEach(b => {
      b.setAttribute("aria-pressed", GB_SFX.on ? "true" : "false");
      b.title = GB_SFX.on ? "Dźwięki Gym: włączone" : "Dźwięki Gym: wyłączone";
      b.innerHTML = (typeof uiIcon === "function") ? uiIcon(GB_SFX.on ? "volOn" : "volOff") : (GB_SFX.on ? "SFX ON" : "SFX OFF");
    });
  } catch (e) {}
}

function gbSfx(kind) {
  try {
    if (!GB_SFX.on || gbAnimOff()) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!GB_SFX.ctx) GB_SFX.ctx = new AC();
    const ctx = GB_SFX.ctx;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const retro = document.documentElement.dataset.skin === "gb";
    const t0 = ctx.currentTime;
    const tone = (f0, f1, dur, vol, delay = 0, type = null) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || (retro ? "square" : "triangle");
      o.frequency.setValueAtTime(f0, t0 + delay);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + delay + dur);
      g.gain.setValueAtTime(0.0001, t0 + delay);
      g.gain.linearRampToValueAtTime(vol, t0 + delay + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(t0 + delay); o.stop(t0 + delay + dur + 0.02);
    };
    if (kind === "hit") { tone(190, 82, 0.11, 0.09); }
    else if (kind === "weak") { tone(320, 620, 0.09, 0.08); tone(540, 210, 0.14, 0.09, 0.06); }
    else if (kind === "ko") { tone(240, 60, 0.28, 0.12); tone(140, 48, 0.34, 0.09, 0.08); }
    else if (kind === "prize") { tone(523, 523, 0.09, 0.07, 0); tone(659, 659, 0.09, 0.07, 0.07); tone(784, 784, 0.16, 0.08, 0.14); }
    else if (kind === "card") { tone(420, 280, 0.05, 0.04, 0, retro ? "square" : "sine"); }
  } catch (e) {}
}

if (typeof document !== "undefined") {
  document.addEventListener("click", e => {
    const b = e.target && e.target.closest && e.target.closest("[data-gymsfx]");
    if (!b) return;
    GB_SFX.on = !GB_SFX.on;
    try { localStorage.setItem(GB_SFX_KEY, GB_SFX.on ? "1" : "0"); } catch (_) {}
    gbSfxSyncBtn();
    if (GB_SFX.on) gbSfx("card");
  });
  setTimeout(gbSfxSyncBtn, 0);
}

/* ===== 5) VFX: błysk ewolucji, żywiołowe trafienia, holo (tylko widok, nieblokujące, bez dźwięku) ===== */
const gbRetro = () => document.documentElement.dataset.skin === "gb";
const gbLiveBoard = () => document.querySelector("#gymMain .gb-board:not(.gb-curtain)");
function gbVfxLayer(cls, r, html, ms) {
  const e = document.createElement("i");
  e.className = "gb-vfx " + cls;
  e.setAttribute("aria-hidden", "true");
  e.innerHTML = html;
  e.style.left = r.left + "px"; e.style.top = r.top + "px";
  e.style.width = r.width + "px"; e.style.height = r.height + "px";
  document.body.appendChild(e);
  setTimeout(() => { try { e.remove(); } catch (x) {} }, ms);
  return e;
}

/* wycięcia w warstwie: PŻ, pasek PŻ i etykiety są zawsze czytelne */
function gbVfxClip(e, mon, r) {
  let d = "M-400-400H800V800H-400Z";
  mon.querySelectorAll(".gb-hp,.gb-hpb,.gb-tags span").forEach(q => {
    const b = q.getBoundingClientRect();
    if (!b.width || !b.height) return;
    const c = Math.min(b.height / 2, b.width / 2, parseFloat(getComputedStyle(q).borderTopLeftRadius) || 0), f = v => v.toFixed(1);
    d += `M${f(b.left - r.left + c)} ${f(b.top - r.top)}h${f(b.width - 2 * c)}a${f(c)} ${f(c)} 0 0 1 ${f(c)} ${f(c)}v${f(b.height - 2 * c)}a${f(c)} ${f(c)} 0 0 1 ${f(-c)} ${f(c)}h${f(2 * c - b.width)}a${f(c)} ${f(c)} 0 0 1 ${f(-c)} ${f(-c)}v${f(2 * c - b.height)}a${f(c)} ${f(c)} 0 0 1 ${f(c)} ${f(-c)}Z`;
  });
  e.style.clipPath = `path(evenodd,"${d}")`;
}

/* 5a) Ewolucja: stara karta -> światło -> nowa */
function gbEvoFlash(x) {
  const B = gbLiveBoard(), mon = B && B.querySelector(`.gb-mon[data-gbm="${x.k}"]`);
  if (!mon) return;
  const r = mon.getBoundingClientRect();
  if (!r.width) return;
  const old = PRINTS[x.o.id] ? bg(PRINTS[x.o.id], "t") : "";
  const n = 6, sparks = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 3, d = r.width * (i % 2 ? 0.78 : 0.95);
    return `<i class="sp" style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d)}px"></i>`;
  }).join("");
  gbVfxClip(gbVfxLayer("gb-evo-fx", r, `<i class="ring"></i><i class="old" style='${old}'></i><i class="lit"></i>${sparks}`, 550), mon, r);
}

/* 5b) Trafienia. Skórki Light/Dark: warstwowe SVG 80×80 (.c rdzeń, .w fala, .p cząstki lecące o --x/--y) */
const gbVPart = (list, shape) => list.map(([x, y, rot]) =>
  `<g class="p" style="--x:${x}px;--y:${y}px"><g transform="translate(40 40) rotate(${rot || 0})">${shape}</g></g>`).join("");
const gbVRad = (n, d, a0 = 0) => Array.from({ length: n }, (_, i) => {
  const a = a0 + i * 360 / n, q = a * Math.PI / 180;
  return [Math.round(Math.cos(q) * d), Math.round(Math.sin(q) * d), Math.round(a)];
});
const gbVStar = (n, R, q, a0 = -90) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (a0 + i * 180 / n) * Math.PI / 180, d = i % 2 ? q : R;
  return (40 + Math.cos(a) * d).toFixed(1) + "," + (40 + Math.sin(a) * d).toFixed(1);
}).join(" ");
const gbVRing = (r, col, w, cls = "") => `<circle class="w ${cls}" cx="40" cy="40" r="${r}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
const GB_VFX_SVG = {
  Fire: () => `<g class="c rise"><path d="M41 10C45 23 60 31 60 48a20 20 0 0 1-40 0C20 38 28 33 30 23c5 3 6 8 6 12 5-6 7-14 5-25Z" fill="#f2541b" stroke="#6d1504" stroke-width="2.5" stroke-linejoin="round"/></g>` +
    `<g class="c rise late"><path d="M40 34c3 7 10 10 10 18a10 10 0 0 1-20 0c0-7 6-9 10-18Z" fill="#ffd44d"/></g>` +
    gbVPart([[-25, -20], [-13, -33], [14, -34], [26, -18]], `<path d="M0-5 3 0 0 5-3 0Z" fill="#ffb52e" stroke="#8a2505"/>`),
  Water: () => gbVRing(27, "#0d47a1", 7) + gbVRing(27, "#6fd0ff", 4) + gbVRing(16, "#e3f6ff", 3, "late") +
    `<g class="c"><path d="M40 24c6 9 11 14 11 20a11 11 0 0 1-22 0c0-6 5-11 11-20Z" fill="#2f9bf0" stroke="#0d3f86" stroke-width="2.5"/><path d="M34 44a6 6 0 0 0 5 6" fill="none" stroke="#e3f6ff" stroke-width="2.5" stroke-linecap="round"/></g>` +
    gbVPart(gbVRad(4, 31, 45), `<path d="M7 0C3-5-3-4-3 0s6 5 10 0Z" fill="#6fd0ff" stroke="#0d3f86" stroke-width="1.5"/>`),
  Grass: () => `<g class="c spin">${[0, 90, 180, 270].map(a => `<g transform="rotate(${a} 40 40)"><path d="M43 37C45 22 57 12 71 12 71 27 59 38 43 37Z" fill="#43b649" stroke="#114d1c" stroke-width="2.2" stroke-linejoin="round"/><path d="M46 34 65 17" stroke="#d6f5a8" stroke-width="1.8"/></g>`).join("")}</g>` +
    `<path class="s" pathLength="1" d="M13 52A30 30 0 0 0 62 60" fill="none" stroke="#d6f5a8" stroke-width="3" stroke-linecap="round"/><path class="s" pathLength="1" d="M67 28A30 30 0 0 0 18 20" fill="none" stroke="#d6f5a8" stroke-width="3" stroke-linecap="round"/>`,
  Lightning: () => `<g class="c flick"><path d="M48 5 20 44h16l-7 31 32-43H44Z" fill="#ffdc2e" stroke="#5c4300" stroke-width="3" stroke-linejoin="round"/><path d="M44 17 30 39h12l-4 15" fill="none" stroke="#fffbe0" stroke-width="2.5"/></g>` +
    gbVPart([[-27, -15, 30], [28, -9, -20], [-24, 21, -35], [25, 25, 40]], `<path d="M-6 0-1-3 0 2 6-1" fill="none" stroke="#5c4300" stroke-width="4"/><path d="M-6 0-1-3 0 2 6-1" fill="none" stroke="#ffe75c" stroke-width="2"/>`),
  Psychic: () => gbVRing(28, "#6a1b9a", 6) + gbVRing(28, "#f3a6ff", 2.5) + gbVRing(17, "#d24be0", 4, "late") +
    `<g class="c"><polygon points="${gbVStar(4, 24, 6)}" fill="#fbe6ff" stroke="#7b1fa2" stroke-width="2.5" stroke-linejoin="round"/></g>`,
  Darkness: () => [["M13 10C33 22 53 44 63 70 43 55 24 34 13 10Z", ""], ["M33 7C49 18 64 35 71 57 55 45 41 27 33 7Z", " late"]].map(([d, l]) =>
    `<g class="c slash${l}"><path d="${d}" fill="#2c1145" stroke="#f0436f" stroke-width="2.6" stroke-linejoin="round"/></g>`).join("") +
    gbVPart([[-20, 17], [22, 26], [27, -20]], `<path d="M0-4 3 0 0 4-3 0Z" fill="#8e3fd0" stroke="#1c0a2e"/>`),
  Fighting: () => `<g class="c"><polygon points="${gbVStar(9, 33, 17)}" fill="#d9531e" stroke="#571a04" stroke-width="2.5" stroke-linejoin="round"/></g><g class="c late"><polygon points="${gbVStar(7, 19, 10)}" fill="#ffe9b8"/></g>` +
    gbVPart(gbVRad(6, 30, 20), `<path d="M-4 0H7" stroke="#571a04" stroke-width="5" stroke-linecap="round"/><path d="M-4 0H7" stroke="#ffc46b" stroke-width="2.5" stroke-linecap="round"/>`),
  Metal: () => `<g class="c"><polygon points="${gbVStar(4, 36, 6)}" fill="#dfe8ef" stroke="#37474f" stroke-width="2.2" stroke-linejoin="round"/><path d="M40 8v64M8 40h64" stroke="#fff" stroke-width="1.6"/></g><g class="c late"><polygon points="${gbVStar(4, 20, 5, -45)}" fill="#9fb3c1" stroke="#37474f" stroke-width="1.8"/></g>` +
    gbVPart([[25, 17, 35], [29, 25, 42], [-24, -19, 38], [18, 28, 58]], `<path d="M-6 0H6" stroke="#6b3a00" stroke-width="3.6"/><path d="M-6 0H6" stroke="#ffc861" stroke-width="2"/>`),
  Dragon: () => `<g class="c spin">${[["#10316b", 8], ["#f0b429", 4.5]].map(([c, w]) => `<path d="M40 40C40 31 53 30 55 41 57 55 38 62 27 52 14 39 24 16 44 14" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`).join("")}` +
    `<g transform="rotate(180 40 40)">${[["#f0d9a0", 7], ["#2456c4", 4.5]].map(([c, w]) => `<path d="M40 40C40 31 53 30 55 41 57 55 38 62 27 52 14 39 24 16 44 14" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`).join("")}</g></g>` + gbVRing(30, "#f0b429", 3),
  Colorless: () => gbVRing(25, "#454b55", 7) + gbVRing(25, "#fff", 4) + `<g class="c"><polygon points="${gbVStar(6, 15, 7)}" fill="#fff" stroke="#454b55" stroke-width="2"/></g>` +
    gbVPart(gbVRad(8, 31, 22.5), `<path d="M-4 0H5" stroke="#454b55" stroke-width="4.5" stroke-linecap="round"/><path d="M-4 0H5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`)
};
/* Retro: sprite'y pikselowe w 3 klatkach; o = --surface, k = --pko, obrys liczony = --fg */
const GB_VFX_PX = {
  Fire: "...o......|...oo...o.|o..ooo.oo.|oo.oooooo.|ooooookooo|ooookkkooo|oookkkkkoo|ookkkkkkoo|.ookkkkoo.|..oooooo..",
  Water: "....oo....|....oo....|...oooo...|..oooooo..|..oooooo..|.oooooooo.|.okoooooo.|.okkooooo.|..okkooo..|...oooo...",
  Grass: "......oooo|....oooooo|...ooookoo|..ooookooo|..oookooo.|.oookoooo.|.ookoooo..|.okoooo...|.kooo.....|k.........",
  Lightning: "......ooo.|.....ooo..|....ooo...|...ooo....|..ooooooo.|.....ooo..|....ooo...|...ooo....|..oo......|.o........",
  Psychic: "...oooo...|.oo....oo.|.o......o.|o...kk...o|o..kkkk..o|o..kkkk..o|o...kk...o|.o......o.|.oo....oo.|...oooo...",
  Darkness: "o...o...o.|oo..oo..oo|.oo..oo..o|.oo..oo..o|..oo..oo..|..oo..oo..|...oo..oo.|...oo..oo.|....o...oo|........o.",
  Fighting: "o...oo...o|.oo.oo.oo.|.oooooooo.|..ookkoo..|ooookkoooo|ooookkoooo|..ookkoo..|.oooooooo.|.oo.oo.oo.|o...oo...o",
  Metal: "....oo....|....oo....|....oo....|...okko...|oookkkkooo|oookkkkooo|...okko...|....oo....|....oo....|....oo....",
  Dragon: "..oooooo..|.oo....oo.|oo..kk..oo|o..kkkk..o|o.kk..k..o|o.kk....oo|oo.kk..oo.|.oo.kkkk..|..oo......|...oooooo.",
  Colorless: "....oo....|..........|..oooooo..|..o....o..|o.o.kk.o.o|o.o.kk.o.o|..o....o..|..oooooo..|..........|....oo...."
};
function gbVfxPx(type) {
  const rows = GB_VFX_PX[type].split("|"), at = (x, y) => { const c = rows[y] && rows[y][x]; return c && c !== "." ? c : ""; };
  const d = { f: "", o: "", k: "" }, cell = (x, y) => `M${(x + 3) * 5} ${(y + 3) * 5}h5v5h-5z`;
  for (let y = -1; y <= 10; y++) for (let x = -1; x <= 10; x++) {
    const c = at(x, y);
    if (c) d[c] += cell(x, y);
    else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) d.f += cell(x, y);
  }
  const dots = (l, s) => l.map(([x, y]) => `M${x} ${y}h${s}v${s}h-${s}z`).join("");
  const far = [[5, 5], [65, 5], [5, 65], [65, 65], [35, 0], [35, 70], [0, 35], [70, 35]];
  return `<g class="f1"><path class="f" d="M30 20h20v10h10v20H50v10H30V50H20V30h10z"/><path class="o" d="M35 25h10v10h10v10H45v10H35V45H25V35h10z"/></g>` +
    `<g class="f2"><path class="f" d="${d.f}"/><path class="o" d="${d.o}"/><path class="k" d="${d.k}"/></g>` +
    `<g class="f3"><path class="f" d="${dots(far, 10)}"/><path class="o" d="${dots(far.map(([x, y]) => [x + 2.5, y + 2.5]), 5)}"/></g>`;
}
function gbCardOf(pid) { const p = pid && PRINTS[pid]; return (p && BYKEY[p.k]) || null; }
function gbAtkType(G, AK, root) {
  let t = null;
  try { /* najpierw stół: tura bota leci z klatek, a G jest już po turze */
    const m = root && root.querySelector(`.gb-mon[data-gbm="${AK}:-1"]`), c = m && gbCardOf(m.dataset.gbz);
    t = (c && c.t && c.t[0]) || G.P[AK]?.act?.c?.t?.[0];
  } catch (e) {}
  return GB_VFX_SVG[t] ? t : "Colorless";
}
const GB_VFX_IMPACT = 110; /* ms: styk w wypadzie atakującego (gbLunge) */
function gbElemHits(G, AK, hit, ctx) {
  const live = gbLiveBoard(), cur = typeof GB_CUR !== "undefined" ? GB_CUR.el : null, root = cur || live;
  if (!root) return;
  const dm = ctx.dm || [], pos = dm.filter(x => x.dd > 0), T = new Map();
  /* przesunięcie znaczników to nie cios (gbDmgMove) */
  const neg = dm.filter(x => x.dd < 0);
  if (!(neg.length === 1 && pos.length === 1 && -neg[0].dd === pos[0].dd)) pos.forEach(x => {
    const mon = root.querySelector(`.gb-mon[data-gbu="${x.m.u}"]`);
    if (mon) T.set(String(x.m.u), { mon, big: x.dd >= 120 });
  });
  if (ctx.ko && cur) { /* pokonanych nie ma już w dm: są na zasłonie, a nie na nowym stole */
    const done = cur.__vfxKo || (cur.__vfxKo = new Set());
    cur.querySelectorAll(".gb-mon[data-gbu]").forEach(mon => {
      const u = mon.dataset.gbu;
      if (done.has(u) || (live && live.querySelector(`.gb-mon[data-gbu="${u}"]`))) return;
      done.add(u); T.set(u, { mon, big: true });
    });
  }
  if (!T.size) return;
  const type = hit ? gbAtkType(G, AK, root) : "Colorless", retro = gbRetro(), wait = hit ? GB_VFX_IMPACT : 0, sides = new Set();
  const svg = `<svg viewBox="0 0 80 80"${retro ? ' shape-rendering="crispEdges"' : ""}>${retro ? gbVfxPx(type) : GB_VFX_SVG[type]()}</svg>`;
  T.forEach(({ mon, big }) => {
    const r = mon.getBoundingClientRect();
    if (!r.width) return;
    const bench = !/:-1$/.test(mon.dataset.gbm || ""), w = r.width * 1.35 * (bench ? 0.78 : 1);
    const q = { left: r.left + (r.width - w) / 2, top: r.top + (r.height - w) / 2, width: w, height: w };
    const e = gbVfxLayer("gb-elem-fx", q, svg, wait + 480);
    gbVfxClip(e, mon, q);
    e.dataset.el = type; e.style.setProperty("--w", wait + "ms");
    if (!big) return;
    if (retro) {
      if (mon.animate) mon.animate([0, 1, 0, 1, 0, 1].map((o, i) => ({ opacity: o, offset: i / 6, easing: "steps(1,end)" })).concat({ opacity: 1, offset: 1 }), { duration: 260, delay: wait });
    } else {
      mon.style.setProperty("--w", wait + "ms"); mon.classList.add("gb-hitflash");
      setTimeout(() => { try { mon.classList.remove("gb-hitflash"); } catch (x) {} }, wait + 110);
      const sd = !bench && mon.closest(".gb-side"); if (sd) sides.add(sd);
    }
  });
  sides.forEach(sd => { if (sd.animate) sd.animate(["0,0", "3px,-1px", "-3px,1px", "2px,0", "-1px,0", "0,0"].map(t => ({ transform: `translate(${t})` })), { duration: 190, delay: wait, easing: "linear" }); });
}

/* 5c) Holo na ex / ACE SPEC oraz zgoda na animacje aur (data-vfx); --vt i --sd trzymają fazę między renderami */
const GB_EX_RE = /\bex$/i;
const gbSheen = seed => { const s = document.createElement("span"); s.className = "gb-sheen"; s.setAttribute("aria-hidden", "true"); s.style.setProperty("--sd", -((Date.now() + seed * 1370) % 5600) + "ms"); return s; };
function gbHoloSync(G) {
  const B = gbLiveBoard();
  if (!B) return;
  if (gbAnimOff()) { B.removeAttribute("data-vfx"); B.querySelectorAll(".gb-sheen").forEach(e => e.remove()); return; }
  if (!B.hasAttribute("data-vfx")) { B.setAttribute("data-vfx", "1"); B.style.setProperty("--vt", -(Date.now() % 12000) + "ms"); }
  const ace = new Set();
  G.P.forEach(p => [p.act, ...p.bench].forEach(f => { if (f && ((f.tool && f.tool.ace) || (f.att || []).some(c => c && c.ace))) ace.add(String(gbUid(f))); }));
  B.querySelectorAll(".gb-mon[data-gbn]").forEach(m => {
    const im = m.querySelector(".im");
    if (!im || im.querySelector(".gb-sheen")) return;
    if (GB_EX_RE.test(m.dataset.gbn) || ace.has(m.dataset.gbu)) im.appendChild(gbSheen(+m.dataset.gbu || 0));
  });
}
function gbHoloZoom(im, p) {
  const c = p && BYKEY[p.k];
  if (!c || gbAnimOff() || !(GB_EX_RE.test(c.n || "") || c.ace)) return;
  im.classList.add("gb-holo"); im.appendChild(gbSheen(0));
}

/* 6) Podświetlenie świeżo dobranej karty na ręce (.gb-hand-new) + mikro-puls talii (.gb-deck-draw) */
function gbHandSync(G) {
  try {
    gbAnimResetGame(G);
    const B = gbLiveBoard();
    if (!B) return;
    const cards = B.querySelectorAll(".gb-hand [data-gph]");
    const cur = new Set();
    const fresh = [];
    cards.forEach(el => {
      const k = el.getAttribute("data-gph");
      if (!k) return;
      cur.add(k);
      if (GB_HAND_READY && !GB_HAND_PREV.has(k)) fresh.push(el);
    });
    GB_HAND_PREV.clear();
    cur.forEach(k => GB_HAND_PREV.add(k));
    if (!GB_HAND_READY) { GB_HAND_READY = true; return; }
    if (gbAnimOff() || !fresh.length) return;
    fresh.forEach(el => {
      el.classList.remove("gb-hand-new");
      void el.offsetWidth;
      el.classList.add("gb-hand-new");
      setTimeout(() => { try { el.classList.remove("gb-hand-new"); } catch (e) {} }, 420);
    });
    const deck = B.querySelector(".gb-side.me .gb-pile:not(.disc)");
    if (deck) {
      deck.classList.remove("gb-deck-draw");
      void deck.offsetWidth;
      deck.classList.add("gb-deck-draw");
      setTimeout(() => { try { deck.classList.remove("gb-deck-draw"); } catch (e) {} }, 320);
    }
    try { gbSfx("card"); } catch (e) {}
  } catch (e) {}
}

/* Zbiorczy hook wywoływany z gbFx */
function gbAnimDirPost(G, AK, hit, ctx) {
  try { gbHoloSync(G); } catch (e) {}
  try {
    if (ctx && !gbAnimOff()) {
      if (!(typeof GB_CUR !== "undefined" && GB_CUR.el)) (ctx.evo || []).forEach(gbEvoFlash);
      gbElemHits(G, AK, hit, ctx);
    }
  } catch (e) {}
  try { gbStadSync(G); } catch (e) {}
  try { gbHpLagSync(G); } catch (e) {}
  try { gbHandSync(G); } catch (e) {}
  if (hit && (AK === 0 || AK === 1)) {
    const key = AK === 0 ? "1:-1" : "0:-1";
    const isWeak = gbWeakBurst(key);
    try { gbSfx(isWeak ? "weak" : "hit"); } catch (e) {}
  }
}
