// K2: Obsługa zdjęć użytkownika (aparat/galeria), kadrowanie 690x430, usunięcie EXIF przez canvas, kompresja <= 100 KB i zapis w IndexedDB.
export const CROP_W = 690, CROP_H = 430, MAX_BYTES = 100 * 1024;
const DB_NAME = "ptcg-fankarty-v1", DB_VER = 1;
let dbP = null;

export function openDb() {
  if (dbP) return dbP;
  dbP = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("obrazy")) db.createObjectStore("obrazy", { keyPath: "id" });
      if (!db.objectStoreNames.contains("karty")) db.createObjectStore("karty", { keyPath: "k" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbP = null; reject(req.error); };
  });
  return dbP;
}

function txDone(tx, resFn) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(resFn ? resFn() : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("IDB abort"));
  });
}

export async function saveImage(id, blob, meta = {}) {
  const db = await openDb();
  const tx = db.transaction("obrazy", "readwrite");
  tx.objectStore("obrazy").put({ id, blob, type: blob.type, bytes: blob.size, updated: Date.now(), ...meta });
  await txDone(tx);
  return { id, bytes: blob.size, type: blob.type };
}

export async function loadImage(id) {
  const db = await openDb();
  const tx = db.transaction("obrazy", "readonly");
  const req = tx.objectStore("obrazy").get(id);
  return txDone(tx, () => req.result || null);
}

export async function listImages() {
  const db = await openDb();
  const tx = db.transaction("obrazy", "readonly");
  const req = tx.objectStore("obrazy").getAll();
  return txDone(tx, () => req.result || []);
}

export async function deleteImage(id) {
  const db = await openDb();
  const tx = db.transaction("obrazy", "readwrite");
  tx.objectStore("obrazy").delete(id);
  await txDone(tx);
}

/* Karty należą do gracza, a nie do przeglądarki. Pola tylko w bazie: wl = właściciele ("" = bez kodu), nie = kto usunął kartę wspólną.
   Rekord bez wl powstał przed tym podziałem: widzi go każdy, dopóki sam go nie usunie. */
const ja = () => (typeof window !== "undefined" && window.FAN_REG && window.FAN_REG.wlasciciel ? window.FAN_REG.wlasciciel() : "");
const widzi = (r, kto) => (r.wl ? r.wl.includes(kto) || r.wl.includes("") : !(r.nie || []).includes(kto));
const czysta = ({ wl, nie, ...c }) => c;
async function naKarcie(k, fn) {
  const db = await openDb(), tx = db.transaction("karty", "readwrite"), st = tx.objectStore("karty"), q = st.get(k); let blad = null;
  q.onsuccess = () => { try { const n = fn(q.result); if (n === null) st.delete(k); else if (n) st.put(n); } catch (e) { blad = e; try { tx.abort(); } catch {} } };   // np. brak miejsca: nic się nie zmienia
  try { await txDone(tx); } catch (e) { throw blad || e; }
}

export async function saveFanCard(card) {
  const kto = ja(), c = czysta(card);
  await naKarcie(c.k, s => { const n = { ...c, updated: Date.now() }; if (!s) n.wl = [kto]; else if (s.wl) n.wl = [...new Set([...s.wl, kto])]; else n.nie = (s.nie || []).filter(x => x !== kto); return n; });
}

/* Obraz dorobiony w tle: nie zmienia właściciela. W tym czasie na urządzeniu mógł się zalogować ktoś inny, a karta mogła zniknąć. */
export async function dopiszObraz(k, url) { await naKarcie(k, s => (s ? { ...s, cardImgDataUrl: url } : undefined)); }

export async function listFanCards() {
  const db = await openDb(), tx = db.transaction("karty", "readonly"), req = tx.objectStore("karty").getAll(), kto = ja();
  return txDone(tx, () => (req.result || []).filter(r => widzi(r, kto)).map(czysta));
}

export async function deleteFanCard(k) {
  const kto = ja();
  await naKarcie(k, s => { if (!s) return undefined; if (!s.wl) return { ...s, nie: [...new Set([...(s.nie || []), kto])] }; const wl = s.wl.filter(x => x !== kto && x !== ""); return wl.length ? { ...s, wl } : null; });
}
/* Serwer potwierdził kod: karty zrobione bez kodu przechodzą na tego gracza (tak samo jak talie). */
export async function przejmijKarty(kto) {
  const db = await openDb(), tx = db.transaction("karty", "readwrite"), st = tx.objectStore("karty"), q = st.getAll(); let n = 0;
  q.onsuccess = () => { for (const r of q.result || []) if (r.wl && r.wl.includes("")) { st.put({ ...r, wl: [...new Set([...r.wl.filter(x => x !== ""), kto])] }); n++; } }; await txDone(tx); return n;
}

// Dekoduje plik obrazka (bez EXIF po przerysowaniu na canvas) i zwraca HTMLImageElement + wymiary.
export function loadImgElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Nie udało się wczytać obrazka"));
    img.src = src;
  });
}

// Przerysowuje wycinek obrazu do 690x430 (canvas usuwa wszelkie metadane EXIF/GPS) i kompresuje do <= 100 KB.
// kadr = [ox, oy, zoom]: ox, oy w [0..1] (przesunięcie okna), zoom >= 1.
export async function cropAndStripExif(img, kadr = [0.5, 0.5, 1]) {
  const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;
  if (!nw || !nh) throw new Error("Pusty obraz");
  const [ox = 0.5, oy = 0.5, zoomRaw = 1] = kadr;
  const zoom = Math.max(1, Math.min(5, Number(zoomRaw) || 1));
  const targetRatio = CROP_W / CROP_H;
  const srcRatio = nw / nh;
  let baseW, baseH;
  if (srcRatio > targetRatio) { baseH = nh; baseW = nh * targetRatio; }
  else { baseW = nw; baseH = nw / targetRatio; }
  const sw = baseW / zoom, sh = baseH / zoom;
  const maxX = Math.max(0, nw - sw), maxY = Math.max(0, nh - sh);
  const sx = Math.max(0, Math.min(maxX, ox * maxX));
  const sy = Math.max(0, Math.min(maxY, oy * maxY));

  const c = document.createElement("canvas");
  c.width = CROP_W; c.height = CROP_H;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#111";
  g.fillRect(0, 0, CROP_W, CROP_H);
  g.drawImage(img, sx, sy, sw, sh, 0, 0, CROP_W, CROP_H);

  // Próbuj WebP, potem JPEG, schodząc z jakością aż blob <= MAX_BYTES (100 KB)
  const tryType = async (mime) => {
    for (const q of [0.86, 0.78, 0.68, 0.58, 0.48, 0.38]) {
      const b = await new Promise(r => c.toBlob(r, mime, q));
      if (!b || b.type !== mime) return null;
      if (b.size <= MAX_BYTES) return b;
    }
    return await new Promise(r => c.toBlob(r, mime, 0.3));
  };
  let blob = await tryType("image/webp");
  if (!blob || blob.size > MAX_BYTES) {
    const jpg = await tryType("image/jpeg");
    if (jpg && (!blob || jpg.size < blob.size)) blob = jpg;
  }
  if (!blob) throw new Error("Nie udało się zakodować obrazu");
  return blob;
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export async function cropPortraitSquare(img) {
  const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;
  if (!nw || !nh) throw new Error("Pusty obraz");
  const side = Math.min(nw, nh);
  const sx = (nw - side) / 2, sy = (nh - side) / 2;
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, sx, sy, side, side, 0, 0, 256, 256);
  let out = await new Promise(r => c.toBlob(r, "image/webp", 0.85));
  if (!out || out.type !== "image/webp") out = await new Promise(r => c.toBlob(r, "image/jpeg", 0.85));
  if (!out) throw new Error("Nie udało się zapisać ikonki");
  return out;
}

export function genImageId(prefix = "img-") {
  const a = new Uint8Array(6);
  (crypto.getRandomValues ? crypto.getRandomValues(a) : a.fill(Math.floor(Math.random() * 255)));
  return prefix + Array.from(a, x => x.toString(16).padStart(2, "0")).join("");
}
