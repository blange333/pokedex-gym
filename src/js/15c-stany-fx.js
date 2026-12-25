/* src/js/15c-stany-fx.js — Stany Specjalne: własny efekt i osobna chwila (po ataku / między turami / przed atakiem).
   Tylko widok: silnik kończy turę od razu, a stół odtwarzamy z klatek zapisanych przy wpisach logu (jak w gbBotAnim). */
const GB_ST_TXT = { poison: "☠️ Trucizna", burn: "🔥 Oparzenie", asleep: "💤 Sen", still: "💤 Śpi dalej", wake: "☀️ Budzi się!", confused: "💫 Dezorientacja", selfhit: "💫 Trafia siebie!", paralyzed: "⚡ Paraliż", paroff: "⚡ Paraliż mija", burnon: "🔥 Dalej się pali", burnoff: "💨 Oparzenie mija" };
const GB_ST_LOG = [[/ – trucizna: \d+ obrażeń|obrażeń od trucizny/, "poison"], [/ – oparzenie: \d+ obrażeń|obrażeń od oparzenia/, "burn"], [/: oparzenie mija\.$/, "burnoff"], [/ budzi się\.$/, "wake"], [/nie jest już sparaliżowany\.$/, "paroff"], [/jest zdezorientowany – reszka/, "selfhit"]];
const gbStKind = cap => { const x = GB_ST_LOG.find(r => r[0].test(cap)); return x ? x[1] : null; };
const GB_ST_SVG = (() => {
  const bub = [[24, 60, 7, 0], [40, 66, 9, 90], [56, 60, 6, 180], [32, 50, 5, 260], [49, 48, 7, 340]].map(([x, y, r, d]) => `<g class="up" style="--d:${d}ms"><circle class="m s" cx="${x}" cy="${y}" r="${r}"/><circle class="l" cx="${x - r * .3}" cy="${y - r * .3}" r="${r * .3}"/></g>`).join("");
  const fl = (x, s, d) => `<g class="fl" style="--d:${d}ms;transform-origin:${x}px 74px"><g transform="translate(${x} 74) scale(${s})"><path class="m s" d="M1-46C5-33 17-26 17-12A17 13 0 0 1-17-12C-17-22-9-27-7-36-2-33-1-28-1-24 4-31 5-38 1-46Z"/><path class="l" d="M0-22C3-15 8-12 8-6A8 6 0 0 1-8-6C-8-12-3-14 0-22Z"/></g></g>`;
  const z = (x, y, s, d) => `<g class="zz" style="--d:${d}ms"><path class="s0" transform="translate(${x} ${y}) scale(${s})" d="M0 0H14L2 16H15"/><path class="s1" transform="translate(${x} ${y}) scale(${s})" d="M0 0H14L2 16H15"/></g>`;
  const star = (R, q) => Array.from({ length: 10 }, (_, i) => { const a = (i * 36 - 90) * Math.PI / 180, d = i % 2 ? q : R; return (Math.cos(a) * d).toFixed(1) + "," + (Math.sin(a) * d).toFixed(1); }).join(" ");
  const orb = [0, 1, 2].map(i => `<g class="orb" style="--d:${-i * 300}ms"><polygon class="m s" points="${star(8, 3.6)}"/></g>`).join("");
  const conf = `<g transform="translate(40 26)">${orb}</g>`;
  const rays = Array.from({ length: 8 }, (_, i) => `<path class="s1" transform="rotate(${i * 45} 40 40)" d="M40 6V17"/>`).join("");
  const puff = [[28, 60, 9, 0], [44, 56, 11, 90], [54, 64, 8, 180]].map(([x, y, r, d]) => `<circle class="m s up" style="--d:${d}ms" cx="${x}" cy="${y}" r="${r}"/>`).join("");
  const bolt = `<g class="fl" style="--d:0ms;transform-origin:40px 40px"><path class="m s" d="M48 5 20 44h16l-7 31 32-43H44Z"/></g>`;
  const fire = fl(20, .8, 60) + fl(61, .85, 120) + fl(40, 1.15, 0), zzz = z(18, 48, 1, 0) + z(36, 30, 1.25, 160) + z(56, 8, 1.6, 320);
  return { poison: bub, burn: fire, burnon: fire, asleep: zzz, still: zzz, wake: `<g class="pop"><circle class="m s" cx="40" cy="40" r="15"/>${rays}</g>`, confused: conf, selfhit: conf, paralyzed: bolt, paroff: puff, burnoff: puff };
})();
/* efekt na Pokémonie „strona:miejsce”; zwraca czas trwania [ms] */
function gbStFx(kind, key) {
  try {
    if (!GB_ST_SVG[kind] || GP.skip) return 0;
    const root = GB_CUR.el || gbLiveBoard(), mon = root && root.querySelector(`.gb-mon[data-gbm="${key}"]`), r = mon && mon.getBoundingClientRect();
    if (!r || !r.width) return 0;
    const red = matchMedia("(prefers-reduced-motion:reduce)").matches, ms = GP.speed === 2 ? 1150 : 850, w = r.width * 1.1;
    const q = { left: r.left + (r.width - w) / 2, top: r.top + (r.height - w) / 2, width: w, height: w };
    if (!red) { const e = gbVfxLayer("gb-stfx", q, `<svg viewBox="0 0 80 80">${GB_ST_SVG[kind]}</svg>`, ms); e.dataset.st = kind; e.style.setProperty("--ms", ms + "ms"); }
    const t = gbFxEl("gb-stlab", null, GB_ST_TXT[kind]); t.dataset.st = kind; t.style.setProperty("--ms", ms + "ms");
    const half = t.offsetWidth / 2 + 6; t.style.left = Math.max(half, Math.min(innerWidth - half, r.left + r.width / 2)) + "px"; t.style.top = (r.top + r.height * .8) + "px";
    setTimeout(() => t.remove(), ms); (GB_FX.stl || (GB_FX.stl = [])).push({ t: Date.now(), kind, key }); GB_FX.stl = GB_FX.stl.slice(-40);
    gbHold(ms); return ms;
  } catch (e) { return 0; }
}
/* wołane z gbFx po narysowaniu stołu. st = rodzaj klatki stanu; atk = render ataku (wtedy nowy stan pokazujemy dopiero po ciosie) */
function gbStAfter(G, a, b, dm, st, atk) {
  const act = k => /:-1$/.test(k);
  if (st) { const x = dm.find(d => d.dd > 0 && act(d.k)); if (x) gbStFx(st, x.k); }
  let n = 0;
  b.mons.forEach((m, k) => {
    const o = a.mons.get(k); if (!o || o.u !== m.u || !act(k)) return;
    if (st === "wake" && o.st.has("asleep") && !m.st.has("asleep")) gbStFx("wake", k);
    if (st === "burnoff" && o.st.has("burn") && !m.st.has("burn")) gbStFx("burnoff", k);
    if (st === "paroff" && o.st.has("paralyzed") && !m.st.has("paralyzed")) gbStFx("paroff", k);
    m.st.forEach(s => {
      if (o.st.has(s) || !GB_ST_SVG[s]) return;
      const wait = (atk ? 900 + gbPad(PAD_ATK_PO) : 0) + n++ * 500, sel = `.gb-mon[data-gbu="${m.u}"]`;
      if (!wait) { gbStFx(s, k); return; }
      const B = gbLiveBoard(), hid = B ? [...B.querySelectorAll(`${sel} .st-${s}`)] : []; hid.forEach(e => { e.classList.remove("st-" + s); e.classList.add("st-wait"); });
      gbHold(wait + (GP.speed === 2 ? 1150 : 850));
      setTimeout(() => { hid.forEach(e => { e.classList.remove("st-wait"); e.classList.add("st-" + s); }); const L = gbLiveBoard(); if (GP.G === G && L && L.querySelector(`${sel}[data-gbm="${k}"] .st-${s}`)) gbStFx(s, k); }, wait);
    });
  });
}
/* dezorientacja: efekt na atakującym, zanim poleci moneta */
async function gbStPre(kind, key) { const ms = gbStFx(kind, key); if (ms) await gbWait(ms * .75); }
const gbStAny = G => G.P.some(p => { const f = p.act, s = f && G.stOf(f); return !!s && !!(s.poison || s.burn || s.sp); });
const gbStPz = G => { const i = gpMeIdx(); return [G.P[i].taken || 0, G.P[1 - i].taken || 0]; }; /* [moje, rywala] */
async function gbStSettle(min) { await gbWait(Math.max(min, GB_FX.until - Date.now())); await gbKoIdle(); }
/* koniec tury z osobno pokazanymi stanami; pre = najpierw pokaż stół po ataku (gracz albo rywal bez animacji). Potem done() */
function gbStEnd(G, pre, done) {
  if (GP.pvp || GP.replay || GP.skip || GP.noFx || document.hidden || GYM.tab !== "play" || !gbLiveBoard() || !gbStAny(G)) { G.endTurn(); done(); return; }
  const L = GP.log, own = Object.prototype.hasOwnProperty.call(L, "push"), orig = L.push, fr = [], used = new Set(), b0 = GP.busy;
  GP.busy = true;
  const first = { html: gbBoardHtml(), n: L.length, pz: gbStPz(G) }; let pz = first.pz;
  const who = c => { const w = c === "sen" ? "asleep" : "burn"; for (const i of [0, 1]) { const f = G.P[i].act, s = f && G.stOf(f); if (s && !used.has(w + i) && (w === "burn" ? s.burn : s.sp === "asleep")) { used.add(w + i); return i; } } return null; };
  L.push = function (...x) {
    GP.coinDefer = []; let r, coins; try { r = orig.apply(this, x); } finally { coins = GP.coinDefer; GP.coinDefer = null; }
    try {
      const cap = plain(x[x.length - 1]), k = gbStKind(cap), now = gbStPz(G), w = coins.length && /^(sen|oparzenie)$/.test(coins[0].why) ? who(coins[0].why) : null;
      if (w != null) coins.forEach(c => { c.who = w; });
      if (k || coins.length || now[0] !== pz[0] || now[1] !== pz[1]) {
        const f = { html: gbBoardHtml(), n: this.length, pz: now, k, coins, w }, last = fr[fr.length - 1];
        if (cap[0] === "…" && k && last && last.k === k) fr.pop(); /* dodatkowa trucizna / oparzenie: jedna wspólna liczba */
        fr.push(f); pz = now;
      }
    } catch (e) {}
    return r;
  };
  try { G.endTurn(); } finally { if (own) L.push = orig; else delete L.push; }
  const show = (f, k) => { GP.frame = f.html; GP.logN = f.n; GP.framePz = f.pz; GB_FX.st = k; renderGym(); };
  (async () => {
    const stop = () => GP.skip || GP.G !== G, min = GP.speed === 2 ? 900 : 550;
    try {
      if (pre) { show(first, GB_FX.st || null); await gbStSettle(fr.length ? min : 0); }
      for (const f of fr) {
        if (stop()) break;
        if (f.coins.length) {
          const sen = f.coins[0].why === "sen", key = f.w + ":-1"; if (f.w != null && sen) await gbStPre("asleep", key);
          await gbCoinPlay(f.coins); if (stop()) break;
          if (f.w != null && !f.coins[f.coins.length - 1].h) await gbStPre(sen ? "still" : "burnon", key);
        }
        if (!f.k && f.pz.join() === (GP.framePz || first.pz).join()) continue;
        show(f, f.k); await gbStSettle(min);
      }
    } catch (e) {}
    if (GP.G !== G) return;
    GP.frame = null; GP.logN = null; GP.framePz = null; GB_FX.st = null; GP.busy = b0; if (pre && !b0) GP.skip = false;
    done();
  })();
}
