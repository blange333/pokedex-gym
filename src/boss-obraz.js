// Karta bossa = ramka z pustym oknem (img/boss) + ilustracja z prawdziwej karty, pobrana z adresu w data/boss-cards.json (pole obraz).
// Bez sieci okno dostaje spokojne tło w kolorze typu; po powrocie sieci następna partia spróbuje ponownie.
const OKNO = [66, 112, 694, 432], SZER = 822, WYS = 1150, CZAS = 5000, gotowe = new Map();
const TLO = { Grass: "#7fae6a", Fire: "#c9684a", Water: "#6fa3c4", Lightning: "#dcb84e", Psychic: "#9a7bb0", Fighting: "#b57f52", Darkness: "#5b5f6e", Metal: "#9aa3aa", Dragon: "#a99a4a", Colorless: "#b9b4a8" };
const wczytaj = (u, zdalny) => new Promise((ok, zle) => { const i = new Image(), t = setTimeout(() => zle(new Error("za długo: " + u)), CZAS); if (zdalny) i.crossOrigin = "anonymous"; i.onload = () => { clearTimeout(t); ok(i); }; i.onerror = () => { clearTimeout(t); zle(new Error("brak obrazu: " + u)); }; i.src = u; });
export function zloz(ramka, o, typ) {
  if (!gotowe.has(ramka)) gotowe.set(ramka, (async () => {
    const [r, il] = await Promise.all([wczytaj(ramka), o && o.url ? wczytaj(o.url, true).catch(e => { console.warn(e.message); return null; }) : null]);
    const c = document.createElement("canvas"); c.width = r.naturalWidth; c.height = r.naturalHeight; const g = c.getContext("2d"), sx = c.width / SZER, sy = c.height / WYS, [x, y, w, h] = OKNO, cel = [x * sx, y * sy, w * sx, h * sy];
    g.imageSmoothingQuality = "high"; g.fillStyle = TLO[typ] || TLO.Colorless; g.fillRect(...cel); if (il) g.drawImage(il, ...o.kadr, ...cel); g.drawImage(r, 0, 0);
    const b = await new Promise(z => c.toBlob(z, "image/webp", .9)); if (!b) throw new Error("nie udało się złożyć karty"); if (!il) gotowe.delete(ramka); return URL.createObjectURL(b);
  })().catch(e => { gotowe.delete(ramka); throw e; }));
  return gotowe.get(ramka);
}
