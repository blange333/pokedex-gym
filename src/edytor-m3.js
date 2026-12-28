// M3-E1, E2, E3: Działający edytor CardFlow (E1 przeliczanie adapterem + piaskownica ze szkicu),
// E2 wizualny diff tekstu (wskaźnik dla człowieka, nie twarda blokada),
// E3 twarde porównanie zachowania w silniku (ta sama partia przed i po zmianie).

let adapterP = null;
export async function loadAdapter(url = "./src/js/cf11/adapter.js") {
  if (typeof window !== "undefined" && window.FG && window.FG.cf11) return window.FG.cf11;
  if (!adapterP) {
    adapterP = new Promise((resolve, reject) => {
      if (typeof document === "undefined") return reject(new Error("Brak document — podaj adapter ręcznie w Node"));
      const s = document.createElement("script");
      s.src = url;
      s.onload = () => (window.FG && window.FG.cf11 ? resolve(window.FG.cf11) : reject(new Error("Adapter nie zarejestrował FG.cf11")));
      s.onerror = () => { adapterP = null; reject(new Error("Nie udało się załadować " + url)); };
      document.head.appendChild(s);
    });
  }
  return adapterP;
}

/* ===== E1: Przeliczanie szkicu v2 -> IR + kompilacja + piaskownica bez zapisu ===== */
export function recalcDraft(adapter, card, effMeta, v2Obj, compiler = (typeof window !== "undefined" && window.FLOWX)) {
  if (!adapter || typeof adapter.fromV2 !== "function") throw new Error("Brak adaptera FG.cf11");
  const par = { kind: effMeta.kind || "attack", name: effMeta.name || (card && card.n) || "", ...(v2Obj || {}) };
  const res = adapter.fromV2(par, card, { sentences: v2Obj && v2Obj.sentences, name: par.name });
  if (!res || res.status !== "ok" || !res.effect) {
    return { status: res ? res.status : "error", effect: null, ok: false, why: (res && res.errors && res.errors[0]) || "adapter odrzucił szkic" };
  }
  let ok = true, why = "", compiled = null;
  if (compiler && typeof compiler.compile === "function") {
    const pre = typeof window !== "undefined" && typeof window.fxPre === "function" ? window.fxPre(res.effect) : res.effect;
    compiled = compiler.compile(card, pre, "szkic");
    ok = !!(compiled && compiled.ok);
    why = ok ? "" : (compiled && compiled.why) || "nieobsługiwane";
  }
  return { status: "ok", effect: res.effect, compiled, ok, why };
}

export function withDraftInSaved(cardKey, draftFlow, fn, flowx = (typeof window !== "undefined" && window.FLOWX)) {
  if (!flowx || !flowx.saved) return fn();
  const prev = flowx.saved.get(cardKey);
  const had = flowx.saved.has(cardKey);
  const prevFlag = flowx.flag;
  flowx.saved.set(cardKey, draftFlow);
  flowx.flag = true;
  try {
    return fn();
  } finally {
    flowx.flag = prevFlag;
    if (had) flowx.saved.set(cardKey, prev);
    else flowx.saved.delete(cardKey);
  }
}

/* Stół próbny ze szkicem: szkic zastępuje zapisany opis tylko dopóki trwa ta próba i widać Gym.
   Nowa partia albo wyjście z Gym przywraca zapisaną wersję. */
let stopDraft = null;
export function sandboxWithDraft(cardKey, draftFlow, W = window) {
  if (stopDraft) stopDraft();
  const S = W.FLOWX.saved, had = S.has(cardKey), prev = S.get(cardKey);
  const put = on => { if (on) S.set(cardKey, draftFlow); else if (S.get(cardKey) === draftFlow) { if (had) S.set(cardKey, prev); else S.delete(cardKey); } };
  put(true); let G = null; try { G = W.cfSandboxStart(cardKey); } finally { if (!G) put(false); }
  if (!G) return null;
  const now = () => (typeof GP !== "undefined" ? GP.G : null);
  const check = () => { if (now() !== G) return stopDraft && stopDraft(); put(W.location.hash.startsWith("#gym")); };
  const t = setInterval(check, 100); W.addEventListener("hashchange", check);
  stopDraft = () => { clearInterval(t); W.removeEventListener("hashchange", check); put(false); stopDraft = null; };
  return G;
}

/* ===== E2: Generator tekstu z klocków v2 + wizualny diff słów (NIE twarda blokada) ===== */
const TG_EN = {
  opp_active: "your opponent's Active Pokémon",
  opp_bench: "1 of your opponent's Benched Pokémon",
  opp_player: "your opponent",
  own_active: "your Active Pokémon",
  own_bench: "1 of your Benched Pokémon",
  own_player: "you",
  this_pokemon: "this Pokémon",
  both_active: "both Active Pokémon",
  both_players: "each player",
  attached_to: "the Pokémon this card is attached to",
  all_pokemon: "all Pokémon"
};

export function effectToClause(e) {
  if (!e || typeof e !== "object") return "";
  const tg = TG_EN[e.target] || e.target || "";
  const pre = e.may ? "You may " : "";
  switch (e.action) {
    case "damage":
      if (e.op === "+") return `${pre}this attack does ${e.n} more damage to ${tg}.`;
      if (e.op === "x") return `${pre}this attack does ${e.n} damage for each.`;
      return `${pre}this attack does ${e.n} damage to ${tg}.`;
    case "counters":
      return `${pre}put ${e.n} damage ${e.n === 1 ? "counter" : "counters"} on ${tg}.`;
    case "heal":
      return `${pre}heal ${e.n === 99 || e.n === "all" ? "all" : e.n} damage from ${tg}.`;
    case "status":
      return `${pre}${tg} is now ${e.cond}.`;
    case "draw":
      return `${pre}draw ${e.n === 1 ? "a card" : `${e.n} cards`}.`;
    case "draw_until":
      return `${pre}draw cards until you have ${e.n} cards in your hand.`;
    case "search_deck":
      return `${pre}search your deck for ${e.up_to ? "up to " : ""}${e.n || 1} ${e.filter || "card"}${e.to ? " and put it into your " + e.to : ""}.`;
    case "shuffle_deck":
      return "Then, shuffle your deck.";
    case "discard":
      return `${pre}discard ${e.n || 1} ${e.what || "card"} from ${tg}.`;
    case "energy_discard":
      return `${pre}discard ${e.n === "all" ? "all" : (e.n || 1)} ${e.filter || "Energy"} from ${tg}.`;
    case "energy_attach":
      return `${pre}attach ${e.n || 1} ${e.filter || "Energy"} from ${e.from || "hand"} to ${tg}.`;
    case "energy_move":
      return `${pre}move ${e.n || 1} Energy to ${tg}.`;
    case "switch":
      return `${pre}switch ${tg} with 1 of your Benched Pokémon.`;
    case "gust":
      return `${pre}switch in 1 of your opponent's Benched Pokémon to the Active Spot.`;
    case "prevent_damage":
      return `Prevent all damage done to ${tg} by attacks.`;
    case "reduce_damage":
      return `${tg} takes ${e.n} less damage from attacks.`;
    case "hp_bonus":
      return `${tg} gets ${e.n >= 0 ? "+" : ""}${e.n} HP.`;
    case "lock":
      return `${tg} can't ${e.what || "act"}.`;
    case "attack_fails":
      return "This attack does nothing.";
    default:
      return `${e.action}${e.n != null ? " " + e.n : ""}${tg ? " (" + tg + ")" : ""}.`;
  }
}

export function v2ToText(v2Obj) {
  if (!v2Obj || typeof v2Obj !== "object") return "";
  const parts = [];
  if (v2Obj.flip) {
    parts.push(v2Obj.flip.n === 1 ? "Flip a coin." : `Flip ${v2Obj.flip.n} coins.`);
  }
  for (const e of (v2Obj.effects || [])) {
    const c = effectToClause(e);
    if (c) parts.push(c);
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

const escH = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function wordDiff(origText, genText) {
  const tok = s => String(s || "").trim().split(/\s+/).filter(Boolean);
  const A = tok(origText), B = tok(genText);
  const n = A.length, m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = A[i].toLowerCase() === B[j].toLowerCase() ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const tokens = [];
  let i = 0, j = 0, same = 0;
  while (i < n && j < m) {
    if (A[i].toLowerCase() === B[j].toLowerCase()) { tokens.push({ t: "eq", w: A[i] }); i++; j++; same++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { tokens.push({ t: "del", w: A[i++] }); }
    else { tokens.push({ t: "add", w: B[j++] }); }
  }
  while (i < n) tokens.push({ t: "del", w: A[i++] });
  while (j < m) tokens.push({ t: "add", w: B[j++] });
  const denom = Math.max(1, Math.max(n, m));
  const matchPct = Math.round(1000 * same / denom) / 10;
  const html = tokens.map(x => x.t === "eq" ? escH(x.w) : x.t === "del" ? `<del style="background:#fecaca;color:#7f1d1d;padding:0 2px;border-radius:3px">${escH(x.w)}</del>` : `<ins style="background:#bbf7d0;color:#14532d;text-decoration:none;padding:0 2px;border-radius:3px">${escH(x.w)}</ins>`).join(" ");
  return { equal: same === n && same === m, matchPct, tokens, html };
}

/* ===== E3: Twarda bramka porównania w silniku (ta sama partia przed i po zmianie) =====
   Wynik ma status: "pass" (przepływ bez zmian i efekt użyty), "diff" (zmiana dociera do silnika, są różnice),
   "unchecked" (NIE SPRAWDZONO: karta nie użyła efektu w żadnej partii albo zmiana nie zmieniła przebiegu), "error".
   „PASS” nigdy nie oznacza, że zmianę pominięto. */
export function compareInEngine(card, origFlow, draftFlow, opts = {}) {
  const nGames = opts.nGames || 10;
  const seedBase = opts.seedBase || 2026;
  const env = opts.env || (typeof window !== "undefined" ? window : globalThis);
  const { tdDeck, duelSide, duelGame, botLvlW, FLOWX } = env;
  if (!tdDeck || !duelSide || !duelGame || !FLOWX) throw new Error("Brak funkcji silnika (tdDeck/duelSide/duelGame/FLOWX)");

  // które efekty różnią się między przepływami (to je trzeba zobaczyć w logu partii)
  const effKey = e => (e && e.kind || "") + "|" + (e && e.name || "");
  const jo = new Map(((origFlow && origFlow.effects) || []).map(e => [effKey(e), JSON.stringify(e)]));
  const zmienione = ((draftFlow && draftFlow.effects) || []).filter(e => jo.get(effKey(e)) !== JSON.stringify(e));
  const changed = zmienione.length > 0 || ((origFlow && origFlow.effects) || []).length !== ((draftFlow && draftFlow.effects) || []).length;
  // Adapter potrafi nazwać efekt nazwą karty, więc ataki bierzemy z samej karty, a nie z nazwy efektu.
  const atakuje = zmienione.some(e => e && e.kind === "attack");
  const nazwyAtakow = [...new Set([...(card.at || []).map(a => a.n), ...zmienione.filter(e => e && e.kind === "attack").map(e => e.name)])].filter(Boolean);
  const uzyty = (log) => atakuje ? nazwyAtakow.some(n => log.includes("„" + n + "”")) : log.includes(card.n);

  const dA = tdDeck(0), dB = tdDeck(1);
  const mkList = (d) => {
    const s = duelSide(d);
    const L = s.list.slice();
    // Wstaw 4 kopie badanej karty do talii A, jeśli jeszcze jej tam nie ma
    if (!L.some(x => x && x.k === card.k)) {
      let rep = 0;
      for (let i = 0; i < L.length && rep < 4; i++) {
        if (L[i].c === card.c && (card.c !== "P" || L[i].stage === card.stage)) { L[i] = card; rep++; }
      }
      if (rep === 0) for (let i = 0; i < 4 && i < L.length; i++) L[i] = card;
    }
    return L;
  };
  const listA = opts.listA ? opts.listA.slice() : mkList(dA), listB = duelSide(dB).list.slice();

  const runBatch = (flowObj) => {
    const results = [], errors = [];
    withDraftInSaved(card.k, flowObj, () => {
      for (let i = 0; i < nGames; i++) {
        const sA = duelSide(dA); sA.list = listA.slice(); sA.W = typeof botLvlW === "function" ? botLvlW("normalny") : {}; sA.W.flowOn = 1;
        const sB = duelSide(dB); sB.list = listB.slice(); sB.W = typeof botLvlW === "function" ? botLvlW("normalny") : {}; sB.W.flowOn = 1;
        const lg = [];
        try {
          const ov = duelGame(sA, sB, seedBase + i * 13, lg);
          const txt = lg.join("\n");
          results.push({ seed: seedBase + i * 13, w: ov && ov.w, T: ov && ov.T, why: ov && ov.why, logLen: lg.length, log: txt, used: uzyty(txt) });
        } catch (e) {
          errors.push({ seed: seedBase + i * 13, err: String(e && e.message || e) });
          results.push({ seed: seedBase + i * 13, err: String(e && e.message || e), log: "", used: false });
        }
      }
    }, FLOWX);
    return { results, errors };
  };

  const before = runBatch(origFlow);
  const after = runBatch(draftFlow);
  const diffs = [];
  let used = 0;
  for (let i = 0; i < nGames; i++) {
    const a = before.results[i], b = after.results[i];
    if (a.used || b.used) used++;
    if (a.w !== b.w || a.T !== b.T || a.why !== b.why || a.logLen !== b.logLen || a.err !== b.err || a.log !== b.log) {
      diffs.push({ seed: a.seed, before: { ...a, log: undefined }, after: { ...b, log: undefined } });
    }
  }
  const errors = [...before.errors, ...after.errors];
  let status, reason = "";
  if (errors.length) { status = "error"; reason = "silnik zgłosił błąd w " + errors.length + " partiach"; }
  else if (diffs.length) { status = "diff"; }
  else if (!used) { status = "unchecked"; reason = `karta ${card.n} nie użyła tego efektu w żadnej z ${nGames} partii (np. była na ławce albo nie wylosowana)`; }
  else if (changed) { status = "unchecked"; reason = "efekt był użyty, ale zmiana nie zmieniła przebiegu żadnej partii (jej warunek mógł nie wystąpić albo zmiana nie dociera do silnika)"; }
  else { status = "pass"; }
  return { status, reason, pass: status === "pass", nGames, used, changed, identical: nGames - diffs.length, diffs, errors };
}

/* ===== Widok 3-strefowy (1280px) / 3-zakładkowy (360px) dla Edytora CardFlow ===== */
export async function renderM3Panel(hostEl, card, effMeta, origFlow, v2Obj) {
  if (!hostEl || !card || !v2Obj) return;
  const origText = effMeta.srcText || (effMeta.kind === "attack" ? ((card.at || []).find(a => a.n === effMeta.name)?.e || "") : (card.e || ""));
  const genText = v2ToText(v2Obj);
  const diff = wordDiff(origText, genText);
  let rec = { ok: false, why: "Ładowanie adaptera…" };
  try {
    const ad = await loadAdapter();
    rec = recalcDraft(ad, card, effMeta, v2Obj);
  } catch (e) { rec = { ok: false, why: String(e.message || e) }; }

  hostEl.innerHTML = `<div class="e3-grid" style="display:grid;gap:10px;margin:10px 0;padding:10px;border:1px solid var(--line);border-radius:12px;background:var(--surface)">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
      <b>Silnik (E1): ${rec.ok ? '<span style="color:#16a34a">działa ✓</span>' : `<span style="color:#dc2626">nieobsługiwane: ${escH(rec.why)}</span>`}</b>
      <button type="button" class="btn" id="e3CmpBtn">Porównaj w silniku (E3)</button>
    </div>
    <div style="font-size:13px">
      <div><b>Tekst karty vs klocki (E2, zgodność ${diff.matchPct}% — podgląd):</b></div>
      <div style="margin-top:4px;padding:6px 8px;border-radius:8px;background:var(--bg)">${diff.html}</div>
    </div>
    <div id="e3Out" class="hint" style="font-size:12.5px"></div>
  </div>`;

  hostEl.querySelector("#e3CmpBtn")?.addEventListener("click", () => {
    const out = hostEl.querySelector("#e3Out");
    if (!rec.ok || !rec.effect) { out.textContent = "Najpierw napraw szkic, aby silnik go skompilował."; return; }
    const draftFlow = JSON.parse(JSON.stringify(origFlow || { effects: [] }));
    const ix = (draftFlow.effects || []).findIndex(e => e && e.name === effMeta.name && e.kind === effMeta.kind);
    if (ix >= 0) draftFlow.effects[ix] = rec.effect; else draftFlow.effects.push(rec.effect);
    const r = compareInEngine(card, origFlow, draftFlow, { nGames: 16 });
    out.textContent = r.status === "pass"
      ? `E3 PASS: ${r.identical}/${r.nGames} identycznych partii (efekt użyty w ${r.used}, 0 różnic, 0 błędów).`
      : r.status === "diff"
        ? `E3 WYKRYŁ RÓŻNICE: ${r.diffs.length}/${r.nGames} partii zmienionych, błędy=${r.errors.length}.`
        : r.status === "error"
          ? `E3 BŁĄD: ${r.reason}.`
          : `E3 NIE SPRAWDZONO: ${r.reason}.`;
  });
  return { rec, diff };
}
