/* src/js/15b-anim-director.js — Warstwa widokowa AnimDirector (bez zmian w silniku/botach) */
const GB_HP_PREV = new Map();
let GB_HP_GAME = null;
let GB_LOG_SEEN = 0;

function gbAnimOff() {
  try {
    return (typeof GP !== "undefined" && (GP.speed === 0 || GP.skip || GP.noFx)) ||
      (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion:reduce)").matches);
  } catch (e) { return true; }
}

/* 1) Dwuwarstwowy pasek HP (.gb-hpb-lag) */
function gbHpLagSync(G) {
  try {
    if (GB_HP_GAME !== G) { GB_HP_PREV.clear(); GB_HP_GAME = G; GB_LOG_SEEN = 0; }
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

/* Zbiorczy hook wywoływany z gbFx */
function gbAnimDirPost(G, AK, hit) {
  try { gbStadSync(G); } catch (e) {}
  try { gbHpLagSync(G); } catch (e) {}
  if (hit && (AK === 0 || AK === 1)) {
    const key = AK === 0 ? "1:-1" : "0:-1";
    const isWeak = gbWeakBurst(key);
    try { gbSfx(isWeak ? "weak" : "hit"); } catch (e) {}
  }
}
