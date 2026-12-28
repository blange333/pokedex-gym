// M2-K3 & K4: Krok 4 (kafelki 14 klocków, zdania EN/PL, pasek siły, znaczek MOCNA) + Krok 5 (Zapisz, Moje karty, Dodaj do talii, Wypróbuj).
import * as KL from "./klocki.js";
import * as KF from "./kreator-foto.js";

let catP = null;
export function loadCatalog(url = "./data/klocki.json") {
  if (!catP) catP = fetch(url).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).catch(e => { catP = null; throw e; });
  return catP;
}

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const BLOCK_ICO = {
  stan: "energy", wiecej_za: "plus", monety_x: "coin", lawka: "target", dla_siebie: "flame",
  dobierz_atak: "cards", wylecz_siebie: "heart", odrzuc_energie: "flame",
  mniej_obrazen: "shield", kolce: "swords", przetrwa: "star", drozsze_wycofanie: "anchor",
  leczenie_trener: "heart", dobierz_trener: "cards", szukaj_pokemon: "search",
  gust_trener: "target", zamien_aktywnego: "swap", odrzuc_reke_dobierz: "refresh",
  odrzuc_energie_rywala: "ban", dolacz_energie_odrzuc: "energy", obrona_trener: "shield",
  tool_hp: "heart", tool_ucieczka: "retreat", tool_obrazenia: "swords",
  stadion_hp_stage2: "mountain", stadion_bez_tooli: "ban"
};
function blockIco(id) {
  const n = BLOCK_ICO[id] || "spark";
  if (typeof window !== "undefined" && typeof window.uiIcon === "function") return window.uiIcon(n);
  return "";
}

function syncCardFromBlocks(state, catalog) {
  const texts = KL.renderCardTexts(state, catalog);
  if ((state.typ || "pokemon") === "pokemon") {
    state.at = texts.at;
    state.ab = texts.ab;
  } else {
    state.e = texts.e;
    state.epl = texts.epl;
  }
  state.moc = KL.calcPower(state, catalog);
}

export async function renderPowerStep(slotEl, api) {
  if (!slotEl) return;
  const { state, atkIdx = 0, setAtkIdx, setLayout, basePath = "./tools/karty/", typy = ["Grass", "Fire", "Water", "Lightning", "Psychic", "Fighting", "Darkness", "Metal", "Dragon", "Colorless"], pushUndo, saveDraft, render, updatePreview, uiLang } = api;
  const en = uiLang() === "en";
  let catalog;
  try { catalog = await loadCatalog(); } catch (e) { slotEl.innerHTML = `<p class="hint">Błąd katalogu klocków: ${esc(e.message)}</p>`; return; }
  syncCardFromBlocks(state, catalog);
  const map = KL.byId(catalog);
  const isP = (state.typ || "pokemon") === "pokemon";
  const curAtkIdx = isP && state.at && state.at[atkIdx] ? atkIdx : 0;
  const where = isP ? "atak" : (state.typ || "item");
  const eligible = catalog.klocki.filter(k => k.gdzie.includes(where));
  const targetArr = isP ? ((state.at && state.at[curAtkIdx] && (state.at[curAtkIdx].klocki || (state.at[curAtkIdx].klocki = []))) || []) : (state.klocki || (state.klocki = []));
  const abEligible = isP ? catalog.klocki.filter(k => k.gdzie.includes("zdolnosc")) : [];
  const abArr = isP && state.ab && state.ab[0] ? (state.ab[0].klocki || []) : [];

  const moc = state.moc || KL.calcPower(state, catalog);
  const pct = Math.min(100, Math.round((moc.punkty / Math.max(1, moc.budzet)) * 100));
  const plPrev = isP ? ((state.at && state.at[curAtkIdx] && state.at[curAtkIdx].epl) || "") : (state.epl || "");
  const abPlPrev = isP && state.ab && state.ab[0] ? (state.ab[0].epl || "") : "";

  const paramControls = (spec, inst, scope, idx) => {
    const pola = spec.pola || {};
    return Object.entries(pola).map(([pk, def]) => {
      const val = inst[pk];
      if (def === "bool") {
        return `<label class="kr-row" style="font-size:13px"><input type="checkbox" data-kp="${scope}:${idx}:${pk}" ${val ? "checked" : ""}> ${en ? "Coin flip" : "Rzut monetą"}</label>`;
      }
      if (Array.isArray(def)) {
        return `<div class="kr-row" style="font-size:13px"><span>${esc(pk)}:</span>${def.map(opt => `<button type="button" class="kr-btn${val === opt ? " pri" : ""}" style="padding:4px 8px;font-size:12px" data-kpv="${scope}:${idx}:${pk}:${esc(opt)}">${esc(opt)}</button>`).join("")}</div>`;
      }
      return "";
    }).join("");
  };

  const has2Atks = isP && Array.isArray(state.at) && state.at.length >= 2;
  const curAtk = isP && state.at && state.at[curAtkIdx] ? state.at[curAtkIdx] : null;
  const dmgNum = curAtk ? (parseInt(curAtk.d, 10) || 0) : 0;
  const eBtn = ty => `<button type="button" class="kr-ebtn" data-kpaddc="${ty}" aria-label="${KL.typNazwa(ty, en)}" title="${KL.typNazwa(ty, en)}"><img src="${basePath}energie/${ty}${ty === "Darkness" || ty === "Metal" ? ".svg" : ".webp"}" alt=""></button>`;
  const atkEditorHtml = curAtk ? `
    <div style="display:flex;flex-direction:column;gap:8px;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--bg)">
      <div><b>${en ? "Attack name" : "Nazwa ataku"} (${curAtkIdx + 1})</b><input class="kr-inp" id="kpAtkN" value="${esc(curAtk.n || "")}"></div>
      <div><b>${en ? "Attack damage" : "Obrażenia ataku"}</b>
        <div class="kr-slider"><button type="button" class="kr-btn" data-kpdmg="-10">−</button><input type="range" id="kpDmg" min="0" max="260" step="10" value="${dmgNum}"><button type="button" class="kr-btn" data-kpdmg="10">+</button><span class="kr-val" id="kpDmgVal">${dmgNum}</span></div>
      </div>
      <div><b>${en ? "Energy cost" : "Koszt Energii"}</b>
        <div class="kr-egrid" style="margin-top:4px">${typy.map(eBtn).join("")}</div>
        <div class="kr-row" style="margin-top:6px">${(curAtk.cost || []).map((ty, i) => `<button type="button" class="kr-btn" data-kpdelc="${i}">${esc(KL.typNazwa(ty, en))} ✕</button>`).join("")}${(curAtk.cost || []).length ? `<button type="button" class="kr-btn" data-kpclrc="1">${en ? "Clear" : "Wyczyść"}</button>` : ""}</div>
      </div>
    </div>` : "";
  slotEl.innerHTML = `
    <div class="kr-row" style="justify-content:space-between">
      <b id="kpPowTxt">${en ? "Power budget" : "Siła karty"}: ${moc.punkty} / ${moc.budzet}</b>
      <span id="kpPowBadge" class="${moc.mocna ? "kr-badge-strong" : "kr-badge-ok"}">${moc.mocna ? "MOCNA" : (en ? "Balanced ✓" : "W budżecie ✓")}</span>
    </div>
    <div class="kr-pbar${moc.mocna ? " over" : ""}" id="kpPowBar"><i style="width:${pct}%"></i></div>
    ${isP ? `<div class="kr-row" style="margin-top:4px">
      <button type="button" class="kr-btn${!has2Atks ? " pri" : ""}" data-kplay="1">${en ? "1 Attack + Ability" : "1 atak + Zdolność"}</button>
      <button type="button" class="kr-btn${has2Atks ? " pri" : ""}" data-kplay="2">${en ? "2 Attacks (no Ability)" : "2 ataki (bez Zdolności)"}</button>
    </div>` : ""}
    ${has2Atks ? `<div class="kr-row">${state.at.map((a, i) => `<button type="button" class="kr-btn${i === curAtkIdx ? " pri" : ""}" data-kpatk="${i}">${en ? "Attack" : "Atak"} ${i + 1}: ${esc(a.n || ("#" + (i + 1)))}</button>`).join("")}</div>` : ""}
    ${atkEditorHtml}
    <p style="margin:4px 0 0;font-weight:600">${isP ? (en ? `Attack ${curAtkIdx + 1} effects (max 2):` : `Efekty ataku ${curAtkIdx + 1} (maks. 2):`) : (en ? "Card effect blocks (max 2):" : "Klocki efektu (maks. 2):")}</p>
    <div class="kr-grid">${eligible.map(k => {
      const on = targetArr.some(x => x.id === k.id);
      return `<button type="button" class="kr-tile${on ? " on" : ""}" data-ktog="main:${k.id}"><span style="display:inline-flex;align-items:center;gap:6px">${blockIco(k.id)}<span>${esc(en ? k.nazwa_en : k.nazwa)}</span></span><small>${k.wada ? (en ? "Drawback (−pts)" : "Wada (−pkt)") : (en ? "Effect" : "Efekt")}</small></button>`;
    }).join("")}</div>
    ${targetArr.map((inst, i) => {
      const sp = map.get(inst.id); if (!sp) return "";
      return `<div style="border:1px solid var(--line);border-radius:10px;padding:8px;display:flex;flex-direction:column;gap:6px"><b style="display:inline-flex;align-items:center;gap:6px">${blockIco(sp.id)}<span>${esc(en ? sp.nazwa_en : sp.nazwa)}</span></b>${paramControls(sp, inst, "main", i)}</div>`;
    }).join("")}
    ${plPrev ? `<p style="margin:0;padding:8px 10px;border-radius:10px;background:var(--bg);font-size:13.5px">„${esc(plPrev)}”</p>` : ""}
    ${isP && !has2Atks ? `
      <p style="margin:6px 0 0;font-weight:600">${en ? "Optional Ability (max 1):" : "Opcjonalna Zdolność (maks. 1):"}</p>
      <div class="kr-grid">${abEligible.map(k => {
        const on = abArr.some(x => x.id === k.id);
        return `<button type="button" class="kr-tile${on ? " on" : ""}" data-ktog="ab:${k.id}"><span style="display:inline-flex;align-items:center;gap:6px">${blockIco(k.id)}<span>${esc(en ? k.nazwa_en : k.nazwa)}</span></span><small>${en ? "Passive Ability" : "Zdolność pasywna"}</small></button>`;
      }).join("")}</div>
      ${abArr.map((inst, i) => {
        const sp = map.get(inst.id); if (!sp) return "";
        return `<div style="border:1px solid var(--line);border-radius:10px;padding:8px;display:flex;flex-direction:column;gap:6px"><b style="display:inline-flex;align-items:center;gap:6px">${blockIco(sp.id)}<span>${esc(en ? sp.nazwa_en : sp.nazwa)}</span></b>${paramControls(sp, inst, "ab", i)}</div>`;
      }).join("")}
      ${abPlPrev ? `<p style="margin:0;padding:8px 10px;border-radius:10px;background:var(--bg);font-size:13.5px">„${esc(abPlPrev)}”</p>` : ""}
    ` : ""}`;

  const syncPowUi = () => {
    state.moc = KL.calcPower(state, catalog);
    const m0 = state.moc, p0 = Math.min(100, Math.round((m0.punkty / Math.max(1, m0.budzet)) * 100));
    const t = slotEl.querySelector("#kpPowTxt"), b = slotEl.querySelector("#kpPowBadge"), bar = slotEl.querySelector("#kpPowBar");
    if (t) t.textContent = `${en ? "Power budget" : "Siła karty"}: ${m0.punkty} / ${m0.budzet}`;
    if (b) { b.className = m0.mocna ? "kr-badge-strong" : "kr-badge-ok"; b.textContent = m0.mocna ? "MOCNA" : (en ? "Balanced ✓" : "W budżecie ✓"); }
    if (bar) { bar.classList.toggle("over", m0.mocna); const ii = bar.querySelector("i"); if (ii) ii.style.width = p0 + "%"; }
  };
  slotEl.querySelector("#kpAtkN")?.addEventListener("input", e => { if (!curAtk) return; curAtk.n = e.target.value; saveDraft(); updatePreview(); });
  slotEl.querySelector("#kpDmg")?.addEventListener("input", e => {
    if (!curAtk) return;
    curAtk.d = String(+e.target.value);
    const v = slotEl.querySelector("#kpDmgVal"); if (v) v.textContent = curAtk.d;
    syncPowUi(); saveDraft(); updatePreview();
  });
  slotEl.querySelectorAll("[data-kpdmg]").forEach(b => b.addEventListener("click", () => {
    if (!curAtk) return;
    pushUndo(); curAtk.d = String(Math.max(0, Math.min(260, (parseInt(curAtk.d, 10) || 0) + (+b.dataset.kpdmg))));
    syncCardFromBlocks(state, catalog); saveDraft(); render();
  }));
  slotEl.querySelectorAll("[data-kpaddc]").forEach(b => b.addEventListener("click", () => {
    if (!curAtk || (curAtk.cost || []).length >= 5) return;
    pushUndo(); curAtk.cost = [...(curAtk.cost || []), b.dataset.kpaddc];
    syncCardFromBlocks(state, catalog); saveDraft(); render();
  }));
  slotEl.querySelectorAll("[data-kpdelc]").forEach(b => b.addEventListener("click", () => {
    if (!curAtk) return;
    pushUndo(); curAtk.cost.splice(+b.dataset.kpdelc, 1);
    syncCardFromBlocks(state, catalog); saveDraft(); render();
  }));
  slotEl.querySelectorAll("[data-kpclrc]").forEach(b => b.addEventListener("click", () => {
    if (!curAtk) return;
    pushUndo(); curAtk.cost = [];
    syncCardFromBlocks(state, catalog); saveDraft(); render();
  }));
  slotEl.querySelectorAll("[data-kplay]").forEach(b => b.addEventListener("click", () => { if (setLayout) setLayout(b.dataset.kplay === "2"); }));
  slotEl.querySelectorAll("[data-kpatk]").forEach(b => b.addEventListener("click", () => { if (setAtkIdx) setAtkIdx(+b.dataset.kpatk); }));
  slotEl.querySelectorAll("[data-ktog]").forEach(b => b.addEventListener("click", () => {
    const [scope, id] = b.dataset.ktog.split(":");
    const sp = map.get(id); if (!sp) return;
    pushUndo();
    if (scope === "main") {
      const ix = targetArr.findIndex(x => x.id === id);
      if (ix >= 0) targetArr.splice(ix, 1);
      else if (targetArr.length < 2) targetArr.push({ id, ...(sp.domyslne || {}) });
    } else {
      const cur = state.ab && state.ab[0] && state.ab[0].klocki && state.ab[0].klocki[0];
      if (cur && cur.id === id) state.ab = [];
      else state.ab = [{ n: sp.nazwa_en || "Ability", klocki: [{ id, ...(sp.domyslne || {}) }], e: "", epl: "" }];
    }
    syncCardFromBlocks(state, catalog);
    saveDraft();
    render();
  }));

  slotEl.querySelectorAll("[data-kp]").forEach(cb => cb.addEventListener("change", () => {
    const [scope, idxS, pk] = cb.dataset.kp.split(":");
    const arr = scope === "ab" ? (state.ab[0]?.klocki || []) : targetArr;
    if (!arr[+idxS]) return;
    pushUndo(); arr[+idxS][pk] = !!cb.checked;
    syncCardFromBlocks(state, catalog); saveDraft(); render();
  }));

  slotEl.querySelectorAll("[data-kpv]").forEach(btn => btn.addEventListener("click", () => {
    const [scope, idxS, pk, rawV] = btn.dataset.kpv.split(":");
    const arr = scope === "ab" ? (state.ab[0]?.klocki || []) : targetArr;
    if (!arr[+idxS]) return;
    const sp = map.get(arr[+idxS].id);
    const def = sp && sp.pola && sp.pola[pk];
    const parsed = Array.isArray(def) && typeof def[0] === "number" ? Number(rawV) : rawV;
    pushUndo(); arr[+idxS][pk] = parsed;
    syncCardFromBlocks(state, catalog); saveDraft(); render();
  }));

  updatePreview();
}

export async function renderFinishExtra(slotEl, api) {
  if (!slotEl) return;
  const { state, imgUrlCache, saveDraft, render, uiLang, cardImageDataUrl } = api;
  const en = uiLang() === "en";
  let catalog = null;
  try { catalog = await loadCatalog(); syncCardFromBlocks(state, catalog); } catch {}
  const saved = await KF.listFanCards().catch(() => []);

  const syncImgOn = !window.FAN_REG || typeof window.FAN_REG.syncImgWlaczone !== "function" || window.FAN_REG.syncImgWlaczone();
  slotEl.innerHTML = `
    <div class="kr-row" style="margin-top:4px">
      <button type="button" class="kr-btn pri" id="krSaveFan">${en ? "Save to My Cards" : "Zapisz w Moich kartach"}</button>
      <button type="button" class="kr-btn" id="krAddDeck">${en ? "Add to Deck" : "Dodaj do talii"}</button>
      <button type="button" class="kr-btn" id="krTryCard">${en ? "Try in Gym" : "Wypróbuj"}</button>
    </div>
    <label class="kr-row" style="font-size:12.5px;margin-top:4px;color:var(--muted)"><input type="checkbox" id="krSyncImg" ${syncImgOn ? "checked" : ""}> ${en ? "Sync custom photos with account (when signed in with code)" : "Synchronizuj własne zdjęcia z kontem (przy wpisaniu kodu)"}</label>
    <p class="hint" id="krK4Msg" style="margin:4px 0 0"></p>
    ${saved.length ? `<div style="margin-top:8px"><b>${en ? "My fan cards" : "Moje karty"} (${saved.length}):</b>
      <div class="kr-grid" style="margin-top:6px">${saved.slice(0, 12).map(fc => `
        <div class="kr-tile" style="cursor:default">
          <span>${esc(fc.n)}${fc.moc && fc.moc.mocna ? ' <span class="kr-badge-strong">MOCNA</span>' : ""}</span>
          <small>${esc(fc.k)}</small>
          <div class="kr-row" style="margin-top:4px">
            <button type="button" class="kr-btn" style="padding:4px 8px;font-size:12px" data-kredit="${esc(fc.k)}">${en ? "Edit" : "Edytuj"}</button>
            <button type="button" class="kr-btn" style="padding:4px 8px;font-size:12px" data-kraddk="${esc(fc.k)}">+1</button>
            <button type="button" class="kr-btn" style="padding:4px 8px;font-size:12px" data-krdelk="${esc(fc.k)}">✕</button>
          </div>
        </div>`).join("")}</div></div>` : ""}`;

  const msg = t => { const el = slotEl.querySelector("#krK4Msg"); if (el) el.textContent = t; };
  const doSave = async () => {
    const oldK = state.k || null;
    if (catalog) syncCardFromBlocks(state, catalog);
    const newK = KL.fanCardHash(state);
    state.k = newK;
    state.ver = (state.ver || 0) + 1;
    let imgUrl = "";
    if (state.il && state.il.rodzaj === "zdjecie" && imgUrlCache.has(state.il.id)) imgUrl = imgUrlCache.get(state.il.id);
    if (oldK && oldK !== newK) {
      await KF.deleteFanCard(oldK).catch(() => {});
      if (window.FAN_REG) window.FAN_REG.fanUsun(oldK);
    }
    // Gotowy obraz całej karty do gry (bg() w grze czyta pr.art): bez niego karta w ręce i na planszy jest pusta.
    try { state.cardImgDataUrl = await cardImageDataUrl(state, imgUrlCache); } catch { state.cardImgDataUrl = ""; }
    await KF.saveFanCard(state);
    if (window.FAN_REG) {
      window.FAN_REG.fanDodaj(state, imgUrl);
      if (oldK && oldK !== newK) window.FAN_REG.fanPodmienWTaliach(oldK, newK);
      if (typeof window.FAN_REG.syncZapisz === "function") {
        let imgBlob = null;
        if (state.il && state.il.rodzaj === "zdjecie" && state.il.id) {
          const rec = await KF.loadImage(state.il.id).catch(() => null);
          if (rec && rec.blob) imgBlob = rec.blob;
        }
        window.FAN_REG.syncZapisz(state, imgBlob).catch(() => {});
      }
    }
    saveDraft();
    msg(en ? `Saved (${newK})` : `Zapisano (${newK})`);
    return newK;
  };

  slotEl.querySelector("#krSyncImg")?.addEventListener("change", e => {
    if (window.FAN_REG && typeof window.FAN_REG.syncImgUstaw === "function") window.FAN_REG.syncImgUstaw(!!e.target.checked);
  });
  slotEl.querySelector("#krSaveFan")?.addEventListener("click", async () => { await doSave(); render(); });
  slotEl.querySelector("#krAddDeck")?.addEventListener("click", async () => {
    const k = await doSave();
    if (typeof window.addCard === "function") window.addCard(k, 1);
    else msg(`Zarejestrowano ${k}`);
  });
  slotEl.querySelector("#krTryCard")?.addEventListener("click", async () => {
    const k = await doSave();
    if (window.FAN_REG && window.FAN_REG.wyprobuj(k)) return;
    location.hash = "#gym";
  });
  slotEl.querySelectorAll("[data-kredit]").forEach(b => b.addEventListener("click", () => {
    const fc = saved.find(x => x.k === b.dataset.kredit);
    if (!fc) return;
    Object.assign(state, JSON.parse(JSON.stringify(fc)));
    saveDraft(); render();
  }));
  slotEl.querySelectorAll("[data-kraddk]").forEach(b => b.addEventListener("click", () => {
    if (typeof window.addCard === "function") window.addCard(b.dataset.kraddk, 1);
  }));
  slotEl.querySelectorAll("[data-krdelk]").forEach(b => b.addEventListener("click", async () => {
    const k = b.dataset.krdelk;
    const wTaliach = typeof DECKS !== "undefined" ? Object.values(DECKS).filter(d => d && d.cards && d.cards[k]).length : 0;
    if (wTaliach && !confirm(en
      ? `This card is in ${wTaliach} of your decks. Deleting it leaves those decks without it. Delete anyway?`
      : `Ta karta jest w ${wTaliach} ${wTaliach === 1 ? "talii" : "taliach"}. Po usunięciu talie zostaną bez niej. Usunąć mimo to?`)) return;
    await KF.deleteFanCard(k).catch(() => {});
    if (window.FAN_REG) {
      window.FAN_REG.fanUsun(k);
      if (typeof window.FAN_REG.syncUsun === "function") window.FAN_REG.syncUsun(k).catch(() => {});
    }
    render();
  }));
}

window.KREATOR_POWER_HOOK = renderPowerStep;
window.KREATOR_FINISH_HOOK = renderFinishExtra;
