// Kreator kart: obrazy z kart Pokédexu (korzysta z globalnych CARDS, PRINTS, PAGES gry).
import * as KF from "./kreator-foto.js";

export const maDex = () => typeof CARDS !== "undefined" && Array.isArray(CARDS) && CARDS.length > 0 && typeof PRINTS !== "undefined";
export function dexCardsList(szukaj, max = 18) {
  if (!maDex()) return [];
  const q = String(szukaj || "").trim().toLowerCase(), out = [];
  for (const c of CARDS) {
    if (!c || c.fan || !c.p || !c.p.length) continue;
    if (q && !(c.n || "").toLowerCase().includes(q)) continue;
    const pid = c.p.find(id => PRINTS[id] && (PRINTS[id].im || PRINTS[id].art));
    if (!pid) continue;
    out.push({ c, p: PRINTS[pid] });
    if (out.length >= max) break;
  }
  return out;
}

export async function loadDexCardImage(p) {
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
