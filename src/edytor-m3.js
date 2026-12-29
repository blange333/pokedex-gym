// Edytor CardFlow, część silnikowa: E1 przeliczanie adapterem i piaskownica ze szkicu,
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
