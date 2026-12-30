// Kreator kart v2: „karta jest edytorem” (flaga kreator2). Dotykasz części karty, od dołu wysuwa się jej panel. PL i EN, telefon i komputer.
import * as KV from "./karta-widok.js";
import * as KF from "./kreator-foto.js";
import * as KL from "./klocki.js";
import { MAX_KART, createStore, saveCard, syncCardFromBlocks, starterTemplate, powerParts, advice, usunKlocek, mnozy, gryzaSie } from "./kreator-stan.js";
import { toRenderModel, exportCardBlob, exportPrintSheetBlob, cardImageDataUrl } from "./kreator-eksport.js";
import { kartyDoPliku, kartyZPliku } from "./kreator-plik.js";
import { maDex, dexCardsList, loadDexCardImage } from "./kreator-dex.js";

const cl = o => JSON.parse(JSON.stringify(o)), BAZA = "./tools/karty/", SZKICE = "ptcg-kreator-szkice-v1";
const en = () => (document.documentElement.lang || "pl").toLowerCase().startsWith("en"), t = (p, e) => (en() ? e : p);
/* Biblioteka obrazów: własne stworzenia, przedmioty i miejsca. STARE nie są już do wyboru, ale zrobione wcześniej karty dalej ich używają. */
const STW = ["st-fire-1", "st-fire-2", "st-water-1", "st-grass-1", "st-grass-2", "st-elec-1", "st-psychic-1", "st-fighting-1", "st-dark-1", "st-metal-1", "st-dragon-1", "st-colorless-1", "st-colorless-2", "st-colorless-3"];
const PRZ = ["ace-elec-3", "ace-psychic-3", "ace-league-1", "ace-fire-3", "ace-water-3", "ace-grass-3", "ace-fighting-3", "ace-dark-3", "ace-dragon-3", "ace-league-2", "ace-league-3", "ace-johto-1", "ace-johto-2", "ace-johto-3"];
const MIE = ["stad-fire-3", "stad-water-3", "stad-grass-3", "stad-elec-3", "stad-psychic-3", "stad-fighting-3", "stad-dark-3", "stad-dragon-3"];
const STARE = ["fire-3", "water-3", "grass-3", "elec-3", "psychic-3", "fighting-3", "dark-3", "dragon-3", "league-1", "league-2", "league-3", "johto-1", "johto-2", "johto-3"];
const BIB = typ => (typ === "stadium" ? [...MIE, ...PRZ, ...STW] : typ === "item" || typ === "tool" ? [...PRZ, ...STW, ...MIE] : [...STW, ...PRZ, ...MIE]);
const PO = ["fire-3", "water-3", "grass-3", "elec-3", "psychic-3", "fighting-3", "dark-3", "dragon-3", "league-1", "johto-1"];
const IK = {
  nazwa: "M5 6h14M12 6v13M9 19h6", zycie: "M12 20s-7-4.600-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.400-7 10-7 10z", obraz: "M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5",
  zdolnosc: "M12 4l2.400 5 5.600.7-4.100 3.800 1.100 5.500-5-2.800-5 2.800 1.100-5.500L4 9.700l5.600-.7z", atak: "M13 3L5 14h6l-1 7 8-11h-6z", slabosc: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z",
  plus: "M12 5v14M5 12h14", minus: "M5 12h14", x: "M6 6l12 12M18 6L6 18", wstecz: "M15 5l-7 7 7 7", dalej: "M9 5l7 7-7 7", dol: "M6 9l6 6 6-6", cofnij: "M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3", ponow: "M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h3",
  kosz: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13", talia: "M8 4h11v14H8zM5 7v14h11", pobierz: "M12 4v11M7 11l5 5 5-5M5 20h14", druk: "M7 9V4h10v5M7 17H4v-8h16v8h-3M7 14h10v6H7z", graj: "M8 5l11 7-11 7z", aparat: "M4 8h4l2-3h4l2 3h4v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"
};
const STAN = { Paralyzed: "Paraliż", Poisoned: "Trucizna", Asleep: "Sen", Burned: "Oparzenie", Confused: "Dezorientacja" };
const GR = { stan: 0, lawka: 0, kolce_atak: 0, wiecej_za: 1, wiecej_gdy: 1, za_energie: 1, monety_x: 1, zamiana_atak: 2, dobierz_atak: 2, wylecz_siebie: 2, dla_siebie: 3, odrzuc_energie: 3 }, GRN = [["Osłab rywala", "Weaken your opponent"], ["Bij mocniej", "Hit harder"], ["Pomóż sobie", "Help yourself"], ["Dodaj wadę, obniża siłę", "Add a drawback to lower the power"]];
const AB = { mniej_obrazen: "Tough Fur", kolce: "Spiky Hide", przetrwa: "Last Stand", drozsze_wycofanie: "Sticky Web", ab_dobierz: "Bright Idea", ab_szukaj: "Call a Friend", ab_energia: "Second Spark", ab_lecz: "Gentle Care", ab_wskakuje: "Leap In", ab_zamiana: "Quick Swap", ab_wycofanie: "Light Steps", ab_sila: "Team Spirit", ab_wscieklosc: "Boiling Rage", ab_nagroda: "Lucky Find", ab_klatwa: "Last Curse", ab_stan: "Strange Mist", ab_odwet: "Risky Touch", ab_przyciagnij: "Come Here", ab_bez_item: "Heavy Stare", ab_tarcza: "Bench Guard" };
const ABG = { mniej_obrazen: 0, przetrwa: 0, ab_tarcza: 0, ab_lecz: 0, ab_dobierz: 1, ab_szukaj: 1, ab_energia: 1, ab_wskakuje: 1, ab_zamiana: 1, ab_wycofanie: 1, ab_sila: 2, ab_wscieklosc: 2, ab_nagroda: 2, ab_klatwa: 2 }, ABN = [["Chroń się i lecz", "Protect and heal"], ["Pomóż swojej drużynie", "Help your team"], ["Bij mocniej i zdobywaj Nagrody", "Hit harder and take Prizes"], ["Przeszkadzaj rywalowi", "Get in your opponent's way"]];

/* ===== wzory nowych kart ===== */
const kl = (id, o) => ({ id, ...o }), at = (n, cost, d, klocki = []) => ({ n, cost, d: String(d), e: "", klocki });
const pok = (n, ty, il, hp, w, o = {}) => ({ schema: "fancard/v1", typ: "pokemon", n, etap: "Basic", odmiana: null, ewolucja: null, hp, t: ty, w, rc: 1, ab: [], at: [], il: { rodzaj: "biblioteka", id: il, kadr: [0.5, 0.5, 1] }, portret: "", ...o });
const tre = (typ, n, il, k, o = {}) => ({ schema: "fancard/v1", typ, n, e: "", epl: "", il: { rodzaj: "biblioteka", id: il, kadr: [0.5, 0.5, 1] }, klocki: [k], ...o });
const WZ = {
  pierwsza: () => pok("Sparky", "Lightning", "st-elec-1", 90, "Fighting", { at: [at("Spark Jump", ["Lightning", "Colorless"], 40)] }),
  pokemon: () => pok("New Pokémon", "Colorless", "st-colorless-1", 70, "Fighting", { at: [at("Tackle", ["Colorless"], 20)] }),
  supporter: () => tre("supporter", "Coach's Advice", "st-fighting-1", kl("dobierz_trener", { ile: 3 })), item: () => tre("item", "Super Snack", "ace-fighting-3", kl("leczenie_trener", { ile: 40 })),
  ace: () => tre("tool", "Victory Cape", "ace-dragon-3", kl("tool_nagroda"), { ace: true }),
  tool: () => tre("tool", "Lucky Shell", "ace-psychic-3", kl("tool_hp", { ile: 50 })), stadium: () => tre("stadium", "Lava Arena", "stad-fire-3", kl("stadion_hp_stage2", { ile: 30 }), { t: "Fire" }),
  lawka: () => pok("Splash Hippo", "Water", "st-water-1", 90, "Lightning", { at: [at("Long Splash", ["Water"], 30, [kl("lawka", { ile: 20 })])] }),
  mur: () => pok("Steady Ram", "Fighting", "st-fighting-1", 130, "Grass", { rc: 3, ab: [{ n: "Spiky Hide", e: "", klocki: [kl("kolce", { ile: 2 })] }], at: [at("Bucket Swing", ["Fighting", "Fighting", "Colorless"], 70)] }),
  trucizna: () => pok("Fern Snail", "Grass", "st-grass-2", 80, "Fire", { at: [at("Spore Cloud", ["Grass"], 20, [kl("stan", { stan: "Poisoned", moneta: false }), kl("wylecz_siebie", { ile: 20 })])] })
};

/* ===== style (| = #kr2) ===== */
const CSS = `
|{--b:#eef0f3;--s:#fff;--s2:#e3e6eb;--fg2:#1b1d22;--m:#5b616d;--l:#c9ced7;--a:#c62828;--af:#fff;--w:#a34a22;--o:#1f7a52;position:fixed;left:0;right:0;top:0;height:100%;overflow:hidden;background:var(--b);color:var(--fg2);font:15px/1.4 var(--f-body,Inter,system-ui,sans-serif);z-index:5}
|.dark{--b:#121317;--s:#1c1d23;--s2:#2b2d35;--fg2:#eceef2;--m:#a2a7b2;--l:#434752;--a:#ff6b61;--af:#1a0505;--w:#f0935f;--o:#3fbf86}
|.gb{--b:var(--bg);--s:var(--surface);--s2:color-mix(in srgb,var(--fg) 14%,var(--surface));--fg2:var(--fg);--m:var(--fg);--l:var(--fg);--a:var(--fg);--af:var(--bg);--w:var(--fg);--o:var(--fg)}
| *{box-sizing:border-box}
| button,| input{font:inherit;color:inherit;margin:0;letter-spacing:normal;text-transform:none}
| button{cursor:pointer;box-shadow:none}
| button:focus-visible,| input:focus-visible,| label.pi:focus-within{outline:3px solid var(--fg2);outline-offset:2px}
| h1,| h2,| h3,| p{margin:0;letter-spacing:normal;text-transform:none;color:inherit}
| svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;display:block;flex:none}
| .hd{position:absolute;left:0;right:0;top:0;height:56px;padding:0 8px;display:flex;align-items:center;gap:2px;background:var(--b);z-index:3}
| .hd .n{flex:1;min-width:0;line-height:1.2}
| .hd .n strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
| .hd .n span{font-size:12px;color:var(--m)}
| .ik{width:44px;height:44px;border:0;padding:0;background:transparent;border-radius:12px;display:grid;place-items:center;flex:none}
| button:disabled{opacity:.38;cursor:default}
| .gl{min-height:48px;padding:8px 18px;border:0;border-radius:12px;background:var(--a);color:var(--af);font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:8px}
| .hd .gl{min-height:44px;padding:6px 14px;margin-left:4px}
| .pi{min-height:44px;min-width:44px;padding:6px 12px;border:1.5px solid var(--l);background:var(--s);border-radius:12px;font-weight:600;font-size:14px;line-height:1.2;display:inline-flex;align-items:center;justify-content:center;gap:7px;cursor:pointer}
| .pi[aria-pressed=true]{background:var(--fg2);color:var(--b);border-color:var(--fg2)}
| .sc{position:absolute;left:0;right:0;top:56px;bottom:0;overflow:auto;overscroll-behavior:contain;padding:8px 8px 24px;scrollbar-width:none}
| .kt{position:relative;margin:0 auto}
| .kt>.k{border-radius:12px;overflow:hidden;box-shadow:0 4px 16px rgba(20,24,34,.22)}
| .zo{position:absolute;padding:0;border:2px solid transparent;border-radius:9px;background:transparent}
| .zo[aria-pressed=true]{border-color:#fff;box-shadow:0 0 0 2.5px #1b1d22,inset 0 0 0 1.5px #1b1d22}
@media (hover:hover){| .zo:hover{border-color:#fff;box-shadow:0 0 0 2px #1b1d22}}
| .zo.dr{touch-action:none;cursor:grab}
| .pl{max-width:420px;margin:12px auto 0;font-size:14px;line-height:1.45}
| .et{font-size:13px;font-weight:600;color:var(--m);display:block}
| .si{position:absolute;left:8px;right:8px;bottom:72px;height:52px;border:0;border-radius:14px;background:var(--s);padding:7px 14px;display:flex;flex-direction:column;justify-content:center;gap:6px;text-align:left;box-shadow:0 0 0 1px var(--l);z-index:2}
| .si>span:first-child{display:flex;justify-content:space-between;font-size:14px;line-height:1.2;width:100%;font-weight:700;font-variant-numeric:tabular-nums}
| .pa{display:block;width:100%;height:8px;border-radius:4px;background:var(--s2);overflow:hidden}
| .pa i{display:block;height:8px;border-radius:4px;background:currentColor}
| .ok{color:var(--o)}
| .za{color:var(--w)}
| .nv{position:absolute;left:0;right:0;bottom:0;height:64px;background:var(--s);border-top:1px solid var(--l);display:flex;z-index:2}
| .nv button{flex:1;min-width:0;padding:0;border:0;background:transparent;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:11.5px;font-weight:600;line-height:1}
| .nv small{display:none}
| .nv .pu{color:var(--m)}
| .pn{position:absolute;left:0;right:0;bottom:0;background:var(--s);border-radius:20px 20px 0 0;box-shadow:0 -8px 28px rgba(20,24,34,.28);display:flex;flex-direction:column;z-index:4}
| .pn>.g{flex:none;height:52px;padding:0 8px 0 16px;display:flex;align-items:center;justify-content:space-between}
| h2.d,| h1.d,| .li{font-family:var(--f-display,"Barlow Condensed","Arial Narrow",sans-serif);font-weight:700;line-height:1.05}
| h2.d{font-size:23px;outline:0}
| .cb{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:4px 16px 16px;display:flex;flex-direction:column;gap:12px}
| .cb>*{flex:none}
| .st{flex:none;padding:8px 16px calc(10px + env(safe-area-inset-bottom,0px));display:flex;gap:8px;border-top:1px solid var(--l)}
| .st .pi{min-height:48px}
| .st .pi:last-child{flex:1}
| .wp{width:100%;height:48px;border:1.5px solid var(--l);border-radius:12px;background:var(--s);color:var(--fg2);padding:0 14px;font:600 16px/1.2 var(--f-body,Inter,system-ui,sans-serif)}
| label.f{display:flex;flex-direction:column;gap:5px}
| .wi{width:100%;min-height:60px;padding:9px 12px;border:1.5px solid var(--l);border-radius:12px;background:var(--s);text-align:left;display:flex;align-items:center;gap:11px}
| .wi[aria-pressed=true]{border-color:var(--fg2);box-shadow:inset 0 0 0 1.5px var(--fg2)}
| .wi>span{flex:1;min-width:0}
| .wi strong{display:block;font-size:14px;line-height:1.3}
| .wi small{display:block;font-size:13px;color:var(--m);line-height:1.35;font-weight:400}
| .wi>b{font-size:14px;font-variant-numeric:tabular-nums}
| .r2,| .r3,| .r4,| .r5{display:grid;gap:8px;grid-template-columns:repeat(2,minmax(0,1fr))}
| .r3{grid-template-columns:repeat(3,minmax(0,1fr))}
| .r4{grid-template-columns:repeat(4,minmax(0,1fr))}
| .r5{grid-template-columns:repeat(5,minmax(0,1fr));justify-items:center}
| .r5 .pi{width:100%}
| .ro{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
| .rw{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
| .li{font-size:36px;font-variant-numeric:tabular-nums;text-align:center;min-width:64px}
| .en{width:48px;height:48px;padding:5px;border:3px solid transparent;background:var(--s2);border-radius:50%;display:grid;place-items:center}
| .en[aria-pressed=true]{border-color:var(--fg2)}
| .en img{width:32px;height:32px;display:block}
| .en.pu{background:transparent;border:2px dashed var(--m)}
| .ef{background:var(--b);border-radius:14px;padding:4px 4px 12px 14px;display:flex;flex-direction:column;gap:6px}
| .ob{padding:0;border:3px solid transparent;border-radius:10px;overflow:hidden;background:var(--s2) center/cover;height:56px;position:relative}
| .ob[aria-pressed=true]{border-color:var(--fg2)}
| .ob img{width:100%;height:100%;object-fit:cover;display:block}
| .ob.dx{height:auto;aspect-ratio:63/88}
| input[type=range]{width:100%;height:44px;accent-color:var(--fg2)}
| .sk{min-height:44px;border:0;border-bottom:1px solid var(--l);background:transparent;padding:0;display:grid;grid-template-columns:minmax(0,130px) 1fr 44px;gap:10px;align-items:center;text-align:left;font-size:14px;width:100%}
| .sk b:last-child{text-align:right;font-variant-numeric:tabular-nums}
| .ms{font-size:14px;font-weight:600;padding:9px 12px;border-radius:10px;background:var(--s2)}
| .ek{position:absolute;inset:0;overflow:auto;padding:10px 16px 28px}
| .ek>.w{max-width:560px;margin:0 auto;display:flex;flex-direction:column;gap:14px}
| .ek h1.d{font-size:30px}
| .ek h2{font:700 16px/1.3 var(--f-body,Inter,system-ui,sans-serif)}
| .mi{position:relative;display:flex;flex-direction:column;gap:5px;min-width:0}
| .mi img.k{width:100%;aspect-ratio:822/1150;border-radius:7px;display:block;object-fit:cover;background:var(--s2)}
| .mi>button.c{border:0;padding:0;background:transparent;text-align:left;border-radius:8px;display:flex;flex-direction:column;gap:5px}
| .k{width:100%;aspect-ratio:822/1150}
| .kn{align-items:center;text-align:center}
@media (max-width:959px){|.pan .nv,|.pan .si{visibility:hidden}}
@media (min-width:960px){
| .sc{left:256px;right:392px;bottom:84px}
| .si{left:272px;right:408px;bottom:16px}
| .nv{top:56px;height:auto;right:auto;width:256px;flex-direction:column;padding:16px 12px;gap:4px;border-right:1px solid var(--l)}
| .nv button{flex:none;min-height:60px;flex-direction:row;justify-content:flex-start;padding:8px 12px;border-radius:12px;gap:12px;text-align:left;font-size:15px;line-height:1.3}
| .nv button[aria-pressed=true]{background:var(--s2)}
| .nv button>span{min-width:0}
| .nv small{display:block;font-size:13px;font-weight:400;color:var(--m);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
| .pn{left:auto;width:392px;top:56px;height:auto!important;border-radius:0;box-shadow:none;border:1px solid var(--l);border-width:1px 0 0 1px}
| .pn .zw{display:none}
}`;

let inst = null;
export async function mount(root) { if (!inst) inst = widok(root); await inst.ready; inst.show(); return inst; }
export function hide() { if (inst) inst.hide(); }

function widok(root) {
  const s0 = document.createElement("style"); s0.textContent = CSS.replace(/\.([a-z][a-z0-9]*)/g, (m, x) => ".r-" + x).replace(/\|/g, "#kr2") + "body.kr2-on{overflow:hidden}body.kr2-on>*:not(#kr2){display:none!important}body:not(.kr2-on)>#kr2{display:none}"; document.head.append(s0);
  root.setAttribute("data-no-i18n", "");
  const cx = s => s.split(" ").filter(Boolean).map(x => "r-" + x).join(" ");
  const h = (tag, p, ...ch) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(p || {})) { if (k === "on") e.onclick = v; else if (k === "c") e.className = cx(v); else if (k === "live") zywe.push([e, v]), e.append(v()); else if (v === true) e.setAttribute(k, ""); else if (v !== false && v != null) e.setAttribute(k, v); } for (const x of ch.flat(Infinity)) if (x != null && x !== false && x !== "") e.append(x); return e; };
  const ico = (n, w = 22) => { const e = document.createElementNS("http://www.w3.org/2000/svg", "svg"), d = document.createElementNS("http://www.w3.org/2000/svg", "path"); e.setAttribute("viewBox", "0 0 24 24"); e.setAttribute("width", w); e.setAttribute("height", w); e.setAttribute("aria-hidden", "true"); d.setAttribute("d", IK[n]); e.append(d); return e; };
  const btn = (p, ...ch) => { const b = h("button", { type: "button", ...p }, ...ch); if (!b.dataset.f) b.dataset.f = p["aria-label"] || b.textContent; return b; };
  const pil = (n, on, go) => btn({ c: "pi", "aria-pressed": String(!!on), on: go }, n), ob = (n, i, go, p = {}) => btn({ c: "pi", "aria-label": n, on: go, ...p }, ico(i, 20));
  const liczba = x => String(Math.round(x * 10) / 10).replace(".", en() ? "." : ",").replace("-", "−"), zn = x => (Math.round(x * 10) > 0 ? "+" : "") + liczba(x);
  const eImg = ty => h("img", { alt: "", src: `${BAZA}energie/${ty}${ty === "Darkness" || ty === "Metal" ? ".svg" : ".webp"}` });
  const typBtn = (ty, on, go, pre = "") => btn({ c: "en", "aria-label": pre + KL.typNazwa(ty, en()), title: KL.typNazwa(ty, en()), "aria-pressed": on == null ? null : String(on), on: go }, eImg(ty));

  /* ---- stan ---- */
  let zywe = [], kat = null, map = null, ekran = "edytor", lista = "nowa", panel = "", ai = 0, plusE = false, zrodlo = "bib", dexQ = "", kom = "", src = null, przec = null, saveErr = "", zajety = false, zapisana = null, komStart = "", wer = 0, tknal = false;
  const S = createStore({ storage: localStorage, start: WZ.pierwsza }), foto = new Map(), K = () => S.get(), isP = (k = K()) => (k.typ || "pokemon") === "pokemon";
  const waski = () => root.clientWidth < 960, spec = id => map.get(id), nazwaK = id => { if (id === "v2") return t("Klocki", "Blocks"); const x = spec(id); return x ? t(x.nazwa, x.nazwa_en) : id; };
  const zas = { plik: p => BAZA + p, obraz: (g, id) => foto.get(id) || `${BAZA}${g}/${id}.webp` };
  async function wczytajFoto(k) { for (const id of [k.il && k.il.rodzaj === "zdjecie" && k.il.id, String(k.portret || "").startsWith("po-") && k.portret]) if (id && !foto.has(id)) try { const r = await KF.loadImage(id); if (r && r.blob) foto.set(id, await KF.blobToDataUrl(r.blob)); } catch (e) { console.warn(e); } }
  /* karta Trenera bez efektu nie może udawać gotowego tekstu */
  const model = k => { const m = toRenderModel(k); if (!isP(k) && !k.e) m.e = " "; if (m.il && k.il && k.il.rodzaj === "zdjecie" && !foto.has(m.il)) m.il = "st-colorless-1"; if (m.portret && m.portret.startsWith("po-") && !foto.has(m.portret)) m.portret = ""; return m; };
  const pusta = (k = K()) => !isP(k) && !(k.klocki || []).length && !k.e && !k.v2;
  /* zmiana karty: g = grupa cofania (pisanie, suwak); trzymaj = nie przebudowuj panelu, bo palec albo kursor jest w polu */
  function ed(fn, g = null, trzymaj = false) { kom = ""; S.change(k => { fn(k); syncCardFromBlocks(k, kat); }, g); odswiez(trzymaj); }

  /* ---- szkielet ---- */
  const hd = h("header", { c: "hd" }), kh = h("div", { c: "k" }), zo = h("div"), kt = h("div", { c: "kt" }, kh, zo), pl = h("div", { c: "pl" }), sc = h("div", { c: "sc" }, kt, pl), si = btn({ c: "si", on: () => idz("sila") }), nv = h("nav", { c: "nv" }), pn = h("section", { c: "pn", hidden: true }), ek = h("div", { c: "ek", hidden: true });
  const edEl = h("div", {}, sc, hd, si, nv, pn); root.replaceChildren(edEl, ek);
  const motyw = () => { const d = document.documentElement.dataset, c = d.theme ? d.theme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches; root.classList.toggle("r-dark", c); root.classList.toggle("r-gb", d.skin === "gb"); };
  motyw(); new MutationObserver(motyw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-skin"] }); try { matchMedia("(prefers-color-scheme:dark)").addEventListener("change", motyw); } catch {}
  new MutationObserver(() => { if (widac()) rysuj(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  const widac = () => document.body.classList.contains("kr2-on");
  /* klawiatura telefonu zmniejsza visualViewport: cała warstwa dopasowuje się do niego, więc panel stoi nad klawiaturą */
  const VV = window.visualViewport; const rozmiar = () => { if (!widac()) return; if (VV) { root.style.height = VV.height + "px"; root.style.top = VV.offsetTop + "px"; } uklad(); };
  if (VV) { VV.addEventListener("resize", rozmiar); VV.addEventListener("scroll", rozmiar); } window.addEventListener("resize", rozmiar);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && widac() && panel && waski()) idz(""); });

  /* ---- karta i strefy dotyku ---- */
  let ryje = false, brudna = false;
  async function karta() {
    if (ryje) { brudna = true; return; } ryje = true;
    do { brudna = false; const k = cl(K()); try { await wczytajFoto(k); await KV.wstaw(kh, model(k), zas); if (przec && przec.live) kadrNaZywo(); strefy(); } catch (e) { console.error(e); } } while (brudna);
    ryje = false; wer++;
  }
  const czesci = () => (isP() ? ["nazwa", "zycie", "obraz", "zdolnosc", "atak", "slabosc"] : ["nazwa", "obraz", "atak"]);
  const NA = c => ({ nazwa: t("Nazwa", "Name"), zycie: t("Życie", "HP"), obraz: t("Obraz", "Image"), zdolnosc: t("Zdolność", "Ability"), atak: isP() ? t("Atak", "Attack") : t("Działanie", "Effect"), slabosc: t("Słabość", "Weakness") }[c]);
  const TP = p => ({ zycie: t("Życie i typ", "HP and type"), atak: isP() ? (K().at.length > 1 ? t("Ataki", "Attacks") : t("Atak", "Attack")) : t("Co robi ta karta", "What this card does"), slabosc: t("Słabość i odporność", "Weakness and resistance"), efekt: t("Wybierz efekt", "Choose an effect"), sila: t("Siła karty", "Card power") }[p] || NA(p));
  function strefy() {
    const r = kh.shadowRoot, ram = r && r.querySelector(".kw"); if (!ram) return; const o = kh.getBoundingClientRect(), sk = o.width / KV.SZER; if (!sk) return;
    const Z = [], z = (c, x, y, w, hh, i = 0, n = NA(c)) => { const min = 44 / sk; if (hh < min) { y -= (min - hh) / 2; hh = min; } x = Math.max(0, x); y = Math.max(0, Math.min(KV.WYS - hh, y)); Z.push([c, i, n, x, y, Math.min(w, KV.SZER - x), hh]); };
    const b = e => { const q = e.getBoundingClientRect(); return [(q.left - o.left) / sk, (q.top - o.top) / sk, q.width / sk, q.height / sk]; };
    const il = b(r.querySelector(".il")); z("obraz", il[0], il[1], il[2], il[3]);
    if (isP()) {
      z("nazwa", 30, 0, 560, 110); z("zycie", 596, 0, 200, 110);
      const A = [...r.querySelectorAll(".tr>div")].map(e => { const q = b(e), ab = !!e.querySelector(".ab"); return [ab, q]; }); let i = 0;
      for (const [ab, q] of A) ab ? z("zdolnosc", 46, q[1] - 8, 730, q[3] + 16) : z("atak", 46, q[1] - 8, 730, q[3] + 16, i++, NA("atak") + (K().at.length > 1 ? " " + (i) : ""));
      z("slabosc", 40, 972, 740, 70);
    } else { z("nazwa", 30, 70, 760, 88); z("atak", 46, 596, 730, 400); }
    const akt = panel === "efekt" ? "atak" : panel, f = zo.contains(document.activeElement) ? document.activeElement.dataset.f : null;
    zo.replaceChildren(...Z.map(([c, i, n, x, y, w, hh]) => { const e = btn({ c: "zo" + (c === "obraz" && akt === "obraz" ? " dr" : ""), "data-z": c + (c === "atak" ? i : ""), "data-f": "z" + c + i, "aria-label": t("Zmień: ", "Edit: ") + n, "aria-pressed": String(akt === c && (c !== "atak" || i === ai || !isP())), on: () => { if (!(przec && przec.ruch)) idz(c, i); } }); Object.assign(e.style, { left: x * sk + "px", top: y * sk + "px", width: w * sk + "px", height: hh * sk + "px" }); if (c === "obraz") ciagnij(e); return e; }));
    if (f) { const e = zo.querySelector(`[data-f="${f}"]`); if (e) e.focus({ preventScroll: true }); }
  }
  function uklad() {
    const W = root.clientWidth, H = root.clientHeight, m = waski(); if (!W) return; root.classList.toggle("r-pan", !!panel && m);
    const kw = Math.floor(m ? Math.min(W - 16, 420, Math.max(250, (H - 56 - 64 - 72) * KV.SZER / KV.WYS)) : Math.min(420, (H - 56 - 100) * KV.SZER / KV.WYS)); kt.style.width = kw + "px";
    if (m) { const PH = { nazwa: 400, zycie: 470, obraz: 440, zdolnosc: 452, atak: isP() ? 480 : 420, efekt: 500, slabosc: 400, sila: 480 }, ph = panel ? Math.round(Math.min(PH[panel], Math.max(H * 0.6, Math.min(H - 56 - 60, 230)))) : 0; pn.style.height = ph + "px"; sc.style.bottom = (panel ? ph : 124) + "px"; } else { pn.style.height = ""; sc.style.bottom = ""; }
    strefy(); if (m) { const c = panel === "efekt" ? "atak" + ai : panel === "atak" ? "atak" + (isP() ? ai : 0) : panel, e = c && zo.querySelector(`[data-z="${c}"]`); const y = e ? e.offsetTop + e.offsetHeight / 2 + 8 - sc.clientHeight / 2 : panel === "zdolnosc" ? kt.offsetHeight * 0.68 - sc.clientHeight / 2 : 0; sc.scrollTo({ top: Math.max(0, y), behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }
  }

  /* karta skaluje się w swoim ResizeObserverze; strefy liczymy klatkę później, na gotowym rozmiarze */
  new ResizeObserver(() => requestAnimationFrame(() => { if (widac() && ekran === "edytor") strefy(); })).observe(kh);

  /* ---- obraz: kadr przesuwany wprost na karcie ---- */
  async function zrodloObrazu() {
    const id = K().il.id; if (src && src.id === id) return src; await wczytajFoto(K()); const img = await KF.loadImgElement(zas.obraz("ilustracje", id)); return (src = { id, img, kadr: [0.5, 0.5, 1] });
  }
  function kadrNaZywo() {
    if (!src || !kh.shadowRoot) return; const { img, kadr: [x, y, z] } = src, s = Math.max(694 / img.naturalWidth, 432 / img.naturalHeight) * z;
    for (const e of kh.shadowRoot.querySelectorAll(".il")) { e.style.backgroundImage = `url("${img.src}")`; e.style.backgroundSize = `${img.naturalWidth * s}px ${img.naturalHeight * s}px`; e.style.backgroundPosition = `${x * 100}% ${y * 100}%`; }
  }
  async function kadrZapisz() {
    if (!src) return; const s = src;
    try { const blob = await KF.cropAndStripExif(s.img, s.kadr), id = KF.genImageId(); await KF.saveImage(id, blob, { kadr: s.kadr.slice() }); foto.set(id, await KF.blobToDataUrl(blob)); if (src !== s) return; s.id = id; przec = null; ed(k => { k.il = { rodzaj: "zdjecie", id, kadr: s.kadr.slice() }; }); }
    catch (e) { console.error(e); przec = null; kom = t("Nie udało się zapisać obrazu. Zwolnij miejsce na urządzeniu i spróbuj ponownie.", "The image wasn't saved. Free up some space on this device and try again."); karta(); panelRys(); }
  }
  function ciagnij(e) {
    e.onpointerdown = async p => {
      if (panel !== "obraz") return; e.setPointerCapture(p.pointerId); const s = src && src.id === K().il.id ? src : null; if (!s) return void zrodloObrazu().catch(() => {});
      const sk = kh.clientWidth / KV.SZER, q = Math.max(694 / s.img.naturalWidth, 432 / s.img.naturalHeight) * s.kadr[2], nx = (s.img.naturalWidth * q - 694) * sk, ny = (s.img.naturalHeight * q - 432) * sk, o = [p.clientX, p.clientY, ...s.kadr], g = x => Math.max(0, Math.min(1, x)); przec = { ruch: false, live: true };
      e.onpointermove = m => { const dx = m.clientX - o[0], dy = m.clientY - o[1]; if (!przec || !przec.ruch && Math.hypot(dx, dy) < 6) return; przec.ruch = true; if (nx > 1) s.kadr[0] = g(o[2] - dx / nx); if (ny > 1) s.kadr[1] = g(o[3] - dy / ny); kadrNaZywo(); };
      e.onpointerup = e.onpointercancel = () => { e.onpointermove = e.onpointerup = e.onpointercancel = null; if (przec && przec.ruch) setTimeout(kadrZapisz, 0); else przec = null; };
    };
  }
  async function nowyObraz(img, kadr) { src = { id: "", img, kadr }; przec = { live: true }; kadrNaZywo(); await kadrZapisz(); }
  async function zPliku(inp, portret) {
    const f = inp.files && inp.files[0]; if (!f) return; const u = URL.createObjectURL(f);
    try { const img = await KF.loadImgElement(u); if (!portret) return await nowyObraz(img, [0.5, 0.5, 1]); const b = await KF.cropPortraitSquare(img), id = KF.genImageId("po-"); await KF.saveImage(id, b, { portrait: true }); foto.set(id, await KF.blobToDataUrl(b)); ed(k => { k.portret = id; }); }
    catch (e) { console.error(e); kom = t("Nie udało się otworzyć tego zdjęcia. Wybierz inne.", "This photo couldn't be opened. Choose another one."); panelRys(); } finally { if (portret) URL.revokeObjectURL(u); }
  }

  /* ---- panele ---- */
  const pole = (lab, val, zm, g, p = {}) => { const i = h("input", { c: "wp", type: "text", maxlength: 40, autocomplete: "off", "data-f": g, ...p }); i.value = val || ""; i.oninput = () => ed(k => zm(k, i.value), g, true); return h("label", { c: "f" }, h("span", { c: "et" }, lab), i); };
  const suwak = (lab, val, min, max, step, on, p = {}) => { const i = h("input", { type: "range", min, max, step, "aria-label": lab, "data-f": lab, ...p }); i.value = val; i.oninput = () => on(+i.value); return i; };
  const OPIS = { kogo: x => (x === "aktywny" ? t("Aktywnego", "Your Active") : t("Dowolnego", "Any of yours")), kto: x => (x === "sam" ? t("Tylko ten, bez Energii", "Only this one, with no Energy") : t("Wszystkie Podstawowe", "All your Basic")), war: x => ({ moneta: t("Po rzucie monetą", "On a coin flip"), podstawowy: t("Za Podstawowego Pokémona", "For a Basic Pokémon"), pusta_reka: t("masz pustą rękę", "your hand is empty"), rywal_ranny: t("rywal jest już ranny", "they're already damaged"), rywal_ex: t("rywal to Pokémon ex", "they're a Pokémon ex") }[x] || x), typ: x => (x === "dowolna" ? t("Każda Energia", "Any Energy") : KL.typNazwa(x, en())), stan: x => t(STAN[x] || x, x), moneta: x => (x ? t("Po rzucie monetą", "On a coin flip") : t("Zawsze", "Always")), co: x => ({ energia: t("za Energię", "per Energy"), znaczniki: t("za znacznik obrażeń", "per damage counter"), nagrody: t("za Nagrodę rywala", "per Prize they took") }[x] || x), rodzaj: x => ({ "Basic Pokémon": t("Podstawowy", "Basic"), "Pokémon": t("Dowolny", "Any"), "Evolution Pokémon": t("Ewolucja", "Evolution") }[x] || x), cel: x => (x === "zraniony" ? t("Tylko już zraniony", "Only already damaged") : t("Dowolny", "Any")), rzuty: x => x + t(x > 4 ? " monet" : " monety", " coins"), za: x => x + t(" za orła", " per heads") };
  const parametry = (b, gdzie) => Object.entries((spec(b.id) || {}).pola || {}).map(([p, def]) => h("div", { c: "rw", role: "group" }, (def === "bool" ? [true, false] : def).map(x => { const e = pil((OPIS[p] || String)(x), (b[p] ?? spec(b.id).domyslne[p]) === x, () => ed(k => { gdzie(k)[p] = x; })); e.dataset.f = p + x; return e; })));
  const zdanie = b => t(KL.renderBlockPl(spec(b.id), b), KL.renderBlockEn(spec(b.id), b).replace(/\{\w\} /, () => b.typ + " ")), punkty = b => KL.blockPower(spec(b.id), b);
  /* ACE SPEC: mocniejszy Item, Narzędzie albo Stadion. Efekt tylko dla ACE SPEC włącza go sam, a zwykła karta traci takie efekty. */
  const aceWybor = k => { const N = KL.aceKlocek(k, map), p = (ace, n) => { const e = pil(n, !!k.ace === ace, () => ed(c => { if (ace) c.ace = true; else { delete c.ace; if (!c.v2) c.klocki = (c.klocki || []).filter(b => !spec(b.id).ace); if (!c.klocki.length && !c.v2) c.klocki = WZ[c.typ]().klocki; } })); e.dataset.f = "ace" + ace; return e; };
    return [h("span", { c: "et" }, t("Rodzaj karty", "Kind of card")), h("div", { c: "r2" }, p(false, t("Zwykła", "Regular")), p(true, "ACE SPEC")), k.ace && h("div", { c: "r3" }, [["item", "Item"], ["tool", t("Narzędzie", "Tool")], ["stadium", t("Stadion", "Stadium")]].map(([v, n]) => { const e = pil(n, k.typ === v, () => ed(c => { if (c.typ === v) return; c.typ = v; delete c.v2; if (v === "stadium") c.t = "Fire"; else delete c.t; c.klocki = [{ id: { item: "item_nagroda", tool: "tool_nagroda", stadium: "stadion_nagroda" }[v] }]; })); e.dataset.f = "acet" + v; return e; })), k.ace && h("p", { c: "et" }, t("W talii może być tylko 1 karta ACE SPEC.", "A deck can have only 1 ACE SPEC card.") + (N ? t(" Ten efekt jest tylko na ACE SPEC.", " This effect only comes on an ACE SPEC.") : ""))]; };
  /* działanie z klocków: ten sam edytor co w Kartach, otwarty nad kreatorem */
  const klocki = async (kd, i) => { if (zajety) return; zajety = true; try { const M = await import("./kreator-klocki.js"), k = cl(K()), a = kd === "attack" ? k.at[i] : kd === "trainer" ? { n: k.n, klocki: k.klocki, v2: k.v2 } : k.ab[0] || { n: "Special Move", klocki: [] }, wloz = (c, v2, epl) => { const x = v2 ? { klocki: [], v2, epl } : { klocki: [], v2: undefined, e: "", epl: "" }; if (kd === "trainer") Object.assign(c, x); else if (kd !== "attack") { c.at = c.at.slice(0, 1); c.ab = [{ n: a.n, e: "", ...x }]; } else Object.assign(c.at[i], x); };
    await wczytajFoto(k); const podglad = { karta: v2 => { const c = cl(k); wloz(c, v2, ""); const o = cl(c); syncCardFromBlocks(o, kat); return o; }, rysuj: (e, c) => { KV.wstaw(e, model(c), zas).catch(x => console.warn(x)); }, moc: c => KL.calcPower(c, kat) };
    const w = await M.uloz({ karta: k, a, kd, podglad }); if (w) ed(c => wloz(c, w.v2, w.epl)); } catch (e) { console.error(e); kom = t("Nie udało się otworzyć klocków. Sprawdź internet i spróbuj ponownie.", "The blocks didn't open. Check your internet and try again."); } zajety = false; idz(kd === "attack" || kd === "trainer" ? "atak" : "zdolnosc", i || 0); };
  const klockiPole = (a, kd, i) => (a && a.v2 ? h("div", { c: "ef" }, h("div", { c: "ro" }, h("strong", {}, t("Własne działanie z klocków", "Your own effect from blocks")), h("div", { c: "rw", style: "gap:2px" }, h("strong", {}, zn(KL.mocV2(a.v2) * KL.krotnosc(a.v2, kd))), btn({ c: "ik", "aria-label": t("Usuń działanie z klocków", "Remove the blocks"), on: () => ed(c => { if (kd === "ability") c.ab = []; else if (kd === "trainer") { delete c.v2; c.e = c.epl = ""; c.klocki = WZ[c.typ]().klocki; } else { const x = c.at[i]; delete x.v2; x.e = x.epl = ""; } }) }, ico("x", 20)))), h("p", {}, t(a.epl || a.e, a.e)), btn({ c: "pi", "data-f": "klocki", on: () => klocki(a.v2.rodzaj === "stala" ? "passive" : kd, i) }, t("Zmień klocki", "Change the blocks"))) : kd === "ability" ? h("div", { c: "ef" }, h("strong", {}, t("Zaawansowane: ułóż z klocków", "Advanced: build with blocks")), h("div", { c: "r2" }, btn({ c: "pi", "data-f": "klocki", on: () => klocki("ability", 0) }, t("Raz na turę", "Once per turn")), btn({ c: "pi", "data-f": "klockistale", on: () => klocki("passive", 0) }, t("Cały czas", "All the time")))) : btn({ c: "pi", "data-f": "klocki", on: () => klocki(kd, i) }, ico("plus", 18), t("Zaawansowane: ułóż z klocków", "Advanced: build with blocks")));
  const dodajAtak = () => { ed(k => { k.ab = []; k.at.push(at("Power Strike", [k.t || "Colorless", k.t || "Colorless", "Colorless"], 60)); }); idz("atak", 1); };
  /* Z czego może ewoluować: Stage 1 z Podstawowych, Stage 2 ze Stage 1; także z własnych kart. Gra łączy karty po dokładnej nazwie. */
  const poprz = e => new Map((typeof CARDS !== "undefined" ? CARDS : []).filter(c => c && c.c === "P" && c.stage === (e === "Stage 1" ? "Basic" : "Stage 1") && c.k !== K().k && !/ ex$/.test(c.n)).map(c => [c.n, c]));
  const domyslnyPoprz = (e, ty) => { const M = [...poprz(e).values()], x = M.find(c => (c.t || [])[0] === ty && c.n.length < 12 && !/['’ ]/.test(c.n)) || M[0]; return x ? x.n : ""; };
  const zlaEwo = (k = K()) => isP(k) && (k.etap || "Basic") !== "Basic" && !poprz(k.etap).has(String(k.ewolucja || "").trim());
  function ewolucja(k) {
    const M = poprz(k.etap), L = h("div", { c: "rw" }), st = h("p", { c: "et", role: "status" }), rys = v => { const q = String(v || "").trim(), T = [...M.keys()], f = q.toLowerCase(), dobra = M.has(q), W = dobra ? [] : [...T.filter(n => n.toLowerCase().startsWith(f)), ...T.filter(n => !n.toLowerCase().startsWith(f) && n.toLowerCase().includes(f))].slice(0, 6);
      st.textContent = dobra ? t(`W grze zagrasz tę kartę na: ${q}.`, `In the game, you play this card onto ${q}.`) : W.length ? t("Wybierz kartę z gry:", "Choose a card from the game:") : t("Nie ma takiej karty w grze. Wpisz inną nazwę.", "There's no such card in the game. Enter another name."); L.replaceChildren(...W.map(n => pil(n, false, () => ed(c => { c.ewolucja = n; })))); };
    const f = pole(t("Ewoluuje z", "Evolves from"), k.ewolucja, (c, v) => { c.ewolucja = v; }, "ewo"), i = f.querySelector("input"), o = i.oninput; i.oninput = () => { o(); rys(i.value); }; rys(k.ewolucja); return [f, st, L];
  }
  const P = {
    nazwa: k => [pole(t("Nazwa karty", "Card name"), k.n, (c, v) => { c.n = v; }, "nazwa"), pole(isP() ? t("Autor, podpis pod obrazem", "Author, shown under the image") : t("Autor", "Author"), k.autor, (c, v) => { c.autor = v; }, "autor"),
      isP() && [h("span", { c: "et" }, t("Ikonka trenera, jeśli chcesz", "Trainer icon, optional")), h("div", { c: "r5" }, pil(t("Brak", "None"), !k.portret, () => ed(c => { c.portret = ""; })), [...(String(k.portret || "").startsWith("po-") ? [k.portret] : []), ...PO].map((id, i) => obrazek(zas.obraz("portrety", id), t("Ikonka ", "Icon ") + (i + 1), k.portret === id, () => ed(c => { c.portret = id; }), "width:100%")), plik(t("Własna ikonka", "Your own icon"), "plus", true, {}))]],
    zycie: k => [h("div", { c: "ro" }, ob(t("Mniej życia", "Less HP"), "minus", () => ed(c => { c.hp = Math.max(30, c.hp - 10); }), { disabled: k.hp <= 30 }), h("strong", { c: "li", live: () => K().hp + " HP" }), ob(t("Więcej życia", "More HP"), "plus", () => ed(c => { c.hp = Math.min(380, c.hp + 10); }), { disabled: k.hp >= 380 })), suwak(t("Punkty życia", "Hit points"), k.hp, 30, 380, 10, v => ed(c => { c.hp = v; }, "hp", true)),
      h("span", { c: "et" }, t("Typ", "Type")), h("div", { c: "r5" }, KV.TYPY.map(ty => typBtn(ty, k.t === ty, () => ed(c => { const st = c.t; c.t = ty; if (st !== "Colorless") for (const a of c.at) a.cost = (a.cost || []).map(x => (x === st ? ty : x)); })))),
      h("span", { c: "et" }, t("Ile Nagród za nokaut", "Prizes for a Knock Out")), h("div", { c: "r2" }, [["", "1"], ["ex", "2, ex"], ["tera", "2, Tera ex"], ["mega", "3, Mega"]].map(([v, n]) => { const e = pil(n, (k.odmiana || "") === v, () => ed(c => { c.odmiana = v || null; })); e.dataset.f = "od" + v; return e; })), k.odmiana === "tera" && h("p", { c: "et" }, t("Tera: na Ławce ten Pokémon nie dostaje obrażeń od ataków, także Twoich.", "Tera: on the Bench, this Pokémon takes no damage from attacks, including yours.")),
      h("span", { c: "et" }, t("Etap ewolucji", "Evolution stage")), h("div", { c: "r3" }, ["Basic", "Stage 1", "Stage 2"].map(e => pil(e, (k.etap || "Basic") === e, () => ed(c => { c.etap = e; c.ewolucja = e === "Basic" ? null : poprz(e).has(c.ewolucja) ? c.ewolucja : domyslnyPoprz(e, c.t); })))), (k.etap || "Basic") !== "Basic" && ewolucja(k)],
    obraz: k => {
      const dex = maDex(), Z = [["bib", t("Biblioteka", "Library")], ...(dex ? [["dex", t("Pokédex", "Pokédex")]] : []), ["zdj", t("Zdjęcie", "Photo")]], siatka = h("div", { c: "r4" }), wyp = () => siatka.replaceChildren(...dexCardsList(dexQ, 24).map(({ c, p }) => { const e = btn({ c: "ob dx", "aria-label": c.n, title: c.n, on: async () => { kom = t("Wczytuję obraz…", "Loading the image…"); panelRys(); try { await nowyObraz(await loadDexCardImage(p), [0.5, 0.2, 1.18]); } catch (x) { console.error(x); przec = null; kom = t("Nie udało się wczytać tego obrazu. Wybierz inną kartę.", "This image didn't load. Choose another card."); karta(); panelRys(); } } }); if (typeof bg === "function") e.style.cssText += bg(p, "t"); return e; }));
      if (zrodlo === "bib") siatka.replaceChildren(...BIB(k.typ || "pokemon").map((id, i) => obrazek(`${BAZA}ilustracje/${id}.webp`, t("Obraz ", "Image ") + (i + 1), k.il.rodzaj === "biblioteka" && k.il.id === id, () => { src = null; ed(c => { c.il = { rodzaj: "biblioteka", id, kadr: [0.5, 0.5, 1] }; }); }))); else if (zrodlo === "dex") wyp();
      const q = zrodlo === "dex" && h("input", { c: "wp", type: "search", "aria-label": t("Szukaj karty w Pokédexie", "Search the Pokédex"), placeholder: t("Szukaj karty, np. Dragonite", "Search for a card, like Dragonite"), "data-f": "dexq" }); if (q) { q.value = dexQ; q.oninput = () => { dexQ = q.value; wyp(); }; }
      zrodloObrazu().then(s => { const r = pn.querySelector("[data-f=zoom]"); if (r) { r.disabled = false; r.value = s.kadr[2]; } }).catch(e => console.warn(e)); const zoom = suwak(t("Powiększenie", "Zoom"), src && src.id === k.il.id ? src.kadr[2] : 1, 1, 4, 0.05, v => { if (!src) return; src.kadr[2] = v; przec = { live: true }; kadrNaZywo(); }, { "data-f": "zoom", disabled: !(src && src.id === k.il.id) }); zoom.onchange = () => kadrZapisz();
      return [h("div", { c: Z.length > 2 ? "r3" : "r2" }, Z.map(([v, n]) => pil(n, zrodlo === v, () => { zrodlo = v; kom = ""; panelRys(); }))), zrodlo === "zdj" ? [h("div", { c: "r2" }, plik(t("Zrób zdjęcie", "Take a photo"), "aparat", false, { capture: "environment" }), plik(t("Wybierz z galerii", "Choose from gallery"), "obraz", false, {})), h("p", { c: "et" }, t("Miejsce i dane aparatu usuwamy ze zdjęcia przed zapisem.", "We remove the location and camera data before saving."))] : [q, siatka],
        h("label", { c: "f" }, h("span", { c: "et" }, t("Powiększenie. Przesuwaj obraz palcem na karcie.", "Zoom. Drag the image on the card to move it.")), zoom)];
    },
    zdolnosc: k => { const a = k.ab[0], b0 = a && (a.klocki || [])[0]; return [h("p", { c: "et" }, k.at.length > 1 ? t("Nie kosztuje Energii. Zastąpi drugi atak.", "Costs no Energy. It replaces the second attack.") : t("Nie kosztuje Energii.", "Costs no Energy.")), a && pole(t("Nazwa zdolności", "Ability name"), a.n, (c, v) => { c.ab[0].n = v; }, "abn"),
      klockiPole(a, "ability", 0), ABN.map((g, i) => [h("span", { c: "et" }, t(...g)), kat.klocki.filter(x => x.gdzie.includes("zdolnosc") && (ABG[x.id] ?? 3) === i).map(x => { const on = !!b0 && b0.id === x.id, b = on ? b0 : { id: x.id, ...x.domyslne }; return [wiersz(b, on, () => { if (!on) ed(c => { c.at = c.at.slice(0, 1); c.ab = [{ n: AB[x.id] || x.nazwa_en, e: "", epl: "", klocki: [b] }]; }); }), on && parametry(b, c => c.ab[0].klocki[0])]; })]),
      a && btn({ c: "pi", on: () => ed(c => { c.ab = []; }) }, t("Usuń zdolność", "Remove Ability")), !a && k.at.length === 1 && btn({ c: "pi", on: dodajAtak }, t("Wolę drugi atak", "Add a second attack instead"))]; },
    atak: k => {
      const a = isP() ? k.at[ai] : null, L = (a ? a.klocki : k.klocki) || [], gdzie = c => (isP(c) ? c.at[ai] : c), moze = a && (a.cost || []).length < 5, d = a ? parseInt(a.d, 10) || 0 : 0;
      return [a && k.at.length > 1 && h("div", { c: "ro", style: "flex-wrap:nowrap" }, k.at.map((x, i) => { const e = pil(x.n || t("Atak ", "Attack ") + (i + 1), i === ai, () => idz("atak", i)); e.style.flex = "1"; e.style.minWidth = "0"; return e; }), btn({ c: "ik", "aria-label": t("Usuń ten atak", "Remove this attack"), on: () => { const i = ai; ai = 0; ed(c => { c.at.splice(i, 1); }); } }, ico("kosz"))),
        a && [pole(t("Nazwa ataku", "Attack name"), a.n, (c, v) => { c.at[ai].n = v; }, "atn" + ai), mnozy(a) ? h("div", { c: "ro" }, h("span", { c: "et" }, t("Obrażenia ustawia efekt niżej", "Damage is set by the effect below")), h("strong", { c: "li" }, a.d)) : h("div", { c: "ro" }, h("span", { c: "et" }, t("Obrażenia", "Damage")), h("div", { c: "rw" }, ob(t("Mniej obrażeń", "Less damage"), "minus", () => ed(c => { c.at[ai].d = String(Math.max(0, d - 10)); }), { disabled: d <= 0 }), h("strong", { c: "li" }, String(d)), ob(t("Więcej obrażeń", "More damage"), "plus", () => ed(c => { c.at[ai].d = String(Math.min(260, d + 10)); }), { disabled: d >= 260 }))),
          h("span", { c: "et" }, t("Koszt. Dotknij Energii, żeby ją zdjąć.", "Cost. Tap an Energy to remove it.")), h("div", { c: "rw" }, (a.cost || []).map((ty, i) => typBtn(ty, null, () => ed(c => { c.at[ai].cost.splice(i, 1); }), t("Zdejmij Energię: ", "Remove Energy: "))), moze && btn({ c: "en pu", "aria-label": t("Dodaj Energię", "Add Energy"), "aria-expanded": String(plusE), on: () => { plusE = !plusE; panelRys(); } }, ico("plus", 20))),
          plusE && moze && h("div", { c: "r5" }, [...new Set([k.t, "Colorless", ...KV.TYPY])].map(ty => typBtn(ty, null, () => ed(c => { const x = c.at[ai]; x.cost = [...(x.cost || []), ty].sort((p, q) => (p === "Colorless") - (q === "Colorless")); }), t("Dodaj Energię: ", "Add Energy: "))))],
        KL.ACE_TYP.includes(k.typ) && aceWybor(k),
        !(a || k).v2 && h("span", { c: "et" }, a ? t("Efekty, najwyżej 2", "Effects, up to 2") : t("Najwyżej 2 efekty", "Up to 2 effects")), L.map((b, i) => h("div", { c: "ef" }, h("div", { c: "ro" }, h("strong", {}, nazwaK(b.id)), h("div", { c: "rw", style: "gap:2px" }, h("strong", {}, zn(punkty(b))), btn({ c: "ik", "aria-label": t("Usuń efekt: ", "Remove effect: ") + nazwaK(b.id), on: () => ed(c => usunKlocek(c, ai, i)) }, ico("x", 20)))), h("p", {}, zdanie(b)), parametry(b, c => gdzie(c).klocki[i]))),
        L.length < 2 && !(a || k).v2 && btn({ c: "pi", on: () => idz("efekt", ai) }, ico("plus", 18), t("Dodaj efekt", "Add an effect")), a ? klockiPole(a, "attack", ai) : ["item", "supporter"].includes(k.typ) && klockiPole({ ...k, n: k.n }, "trainer", 0), a && k.at.length === 1 && !k.ab.length && btn({ c: "pi", on: dodajAtak }, t("Dodaj drugi atak", "Add a second attack"))];
    },
    efekt: k => { const w = isP() ? "atak" : k.typ, mam = ((isP() ? k.at[ai].klocki : k.klocki) || []).map(b => b.id), L = kat.klocki.filter(x => x.gdzie.includes(w) && !mam.includes(x.id) && !mam.some(m => gryzaSie(m, x.id))), G = isP() ? GRN.map((n, i) => [t(...n), L.filter(x => (GR[x.id] ?? 2) === i)]) : [[t("Efekty tylko na ACE SPEC, 1 taka karta w talii", "ACE SPEC only, 1 per deck"), L.filter(x => x.ace)], [L.some(x => x.ace) ? t("Zwykłe efekty", "Regular effects") : "", L.filter(x => !x.ace)]];
      const ukr = kat.klocki.some(x => x.gdzie.includes(w) && !mam.includes(x.id) && mam.some(m => gryzaSie(m, x.id)));
      return [ukr && h("p", { c: "et" }, t("Niektórych efektów nie ma na liście, bo nie działają razem z: ", "Some effects are hidden because they don't work together with: ") + mam.map(nazwaK).join(", ") + ".")].concat(G.filter(([, l]) => l.length).map(([n, l]) => [n && h("span", { c: "et" }, n), l.map(x => { const b = { id: x.id, ...x.domyslne }; if (x.id === "za_energie" && x.pola.typ.includes(k.t)) b.typ = k.t; return wiersz(b, null, () => { ed(c => { const o = isP(c) ? c.at[ai] : c; (o.klocki = o.klocki || []).push(b); }); idz("atak", ai); }); })])); },
    slabosc: k => [h("span", { c: "et" }, t("Słabość, obrażenia ×2 od typu", "Weakness, takes ×2 damage from")), h("div", { c: "r5" }, KV.TYPY.filter(x => x !== "Colorless").map(ty => typBtn(ty, k.w === ty, () => ed(c => { c.w = ty; if (c.r === ty) delete c.r; })))), pil(t("Bez słabości", "No Weakness"), !k.w, () => ed(c => { c.w = null; })), h("span", { c: "et" }, t("Odporność, obrażenia o 30 mniejsze od typu", "Resistance, takes 30 less damage from")), h("div", { c: "r5" }, KV.TYPY.filter(x => x !== "Colorless").map(ty => { const b = typBtn(ty, k.r === ty, () => ed(c => { c.r = ty; if (c.w === ty) c.w = null; }), t("Odporność: ", "Resistance: ")); b.dataset.f = "r" + ty; return b; })), pil(t("Bez odporności", "No Resistance"), !k.r, () => ed(c => { delete c.r; })), h("span", { c: "et" }, t("Koszt wycofania w Energiach", "Retreat Cost in Energy")), h("div", { c: "r5" }, [0, 1, 2, 3, 4].map(n => pil(String(n), k.rc === n, () => ed(c => { c.rc = n; }))))],
    sila: k => { const m = KL.calcPower(k, kat), za = m.punkty > m.budzet, C = powerParts(k, kat), mx = Math.max(1, ...C.map(c => c.v)), N = c => (c.typ === "klocek" ? nazwaK(c.id) : { zycie: t("Życie", "HP"), obrazenia: t("Obrażenia", "Damage") + (k.at.length > 1 ? " " + (c.i + 1) : ""), wycofanie: t("Wycofanie", "Retreat"), odpornosc: t("Odporność", "Resistance"), tera: t("Tera, ochrona na Ławce", "Tera, Bench protection") }[c.typ]);
      const R = r => ({ obrazenia: t("Obrażenia ", "Damage ") + r.z + " → " + r.na, koszt: t("Atak droższy o 1 Energię", "Attack costs 1 more Energy"), zycie: t("Życie ", "HP ") + r.z + " → " + r.na, moneta: OPIS.stan(r.stan) + t(" tylko po rzucie monetą", " only on a coin flip"), bez: t("Bez efektu: ", "Without: ") + nazwaK(r.id) }[r.typ]);
      return [h("p", {}, za ? t(`Budżet to ${m.budzet}, a karta ma ${liczba(m.punkty)}. Możesz ją zostawić, wtedy dostanie znaczek MOCNA.`, `The budget is ${m.budzet} and this card has ${liczba(m.punkty)}. You can keep it, and it gets a MOCNA (strong) badge.`) : t(`Karta mieści się w budżecie ${m.budzet}. Zostało ${liczba(m.budzet - m.punkty)} na kolejne efekty.`, `This card fits its budget of ${m.budzet}. You have ${liczba(m.budzet - m.punkty)} left for more effects.`)),
        h("div", {}, C.map(c => btn({ c: "sk", on: () => idz(c.p, c.i || 0) }, h("b", {}, N(c)), h("span", { c: "pa" }, h("i", { style: `width:${Math.max(0, c.v / mx * 100)}%` })), h("b", {}, liczba(c.v))))), za && [h("span", { c: "et" }, t("Szybkie sposoby na osłabienie", "Quick ways to weaken it")), advice(k, kat).map(r => btn({ c: "wi", on: () => ed(r.fn) }, h("span", {}, h("strong", {}, R(r))), h("b", { c: "ok" }, zn(r.v))))]]; }
  };
  const wiersz = (b, on, go) => btn({ c: "wi", "aria-pressed": on == null ? null : String(on), "data-f": "k" + b.id, "data-k": b.id, on: go }, h("span", {}, h("strong", {}, nazwaK(b.id)), h("small", {}, zdanie(b))), h("b", { c: punkty(b) < 0 ? "ok" : "" }, zn(punkty(b))));
  const obrazek = (u, n, on, go, st) => btn({ c: "ob", "aria-label": n, "aria-pressed": String(on), on: go, style: st }, h("img", { src: u, alt: "", loading: "lazy" }));
  const plik = (n, i, portret, p) => { const f = h("input", { type: "file", accept: "image/*", "aria-label": n, style: "position:absolute;width:1px;height:1px;opacity:0", ...p }); f.onchange = () => zPliku(f, portret); return h("label", { c: "pi", style: "position:relative;" + (portret ? "width:100%" : "flex-direction:column;min-height:92px"), title: n }, ico(i, portret ? 20 : 26), portret ? "" : n, f); };

  function panelRys() {
    zywe = zywe.filter(([e]) => !pn.contains(e)); pn.hidden = !panel; if (!panel) return void pn.replaceChildren();
    const st = pn.dataset.p === panel + ai ? pn.querySelector(".r-cb") : null, y = st ? st.scrollTop : 0, a = document.activeElement, f = a && pn.contains(a) ? a.dataset.f : null, L = czesci(), i = L.indexOf(panel); pn.dataset.p = panel + ai; pn.setAttribute("aria-label", TP(panel));
    const cb = h("div", { c: "cb" }, kom && h("p", { c: "ms", role: "status" }, kom), P[panel](K()));
    const dol = i < 0 ? btn({ c: "pi", on: () => idz(panel === "efekt" ? "atak" : waski() ? "" : "atak", panel === "efekt" ? ai : 0) }, panel === "efekt" ? t("Wróć bez dodawania", "Back without adding") : t("Wróć do karty", "Back to the card")) : [btn({ c: "pi", "aria-label": t("Poprzednia część", "Previous part"), disabled: i === 0, on: () => idz(L[i - 1]) }, ico("wstecz", 20)), btn({ c: "pi", "data-f": "dalej", on: () => (i === L.length - 1 ? gotowe() : idz(L[i + 1])) }, i === L.length - 1 ? t("Gotowe", "Done") : t("Dalej: ", "Next: ") + NA(L[i + 1]), ico("dalej", 18))];
    pn.replaceChildren(h("div", { c: "g" }, h("h2", { c: "d", tabindex: "-1" }, TP(panel)), btn({ c: "ik zw", "aria-label": t("Schowaj panel", "Hide panel"), on: () => idz("") }, ico("dol", 24))), cb, h("div", { c: "st" }, dol)); cb.scrollTop = y;
    if (f) { const e = [...pn.querySelectorAll("[data-f]")].find(e => e.dataset.f === f); (e && !e.disabled ? e : pn.querySelector("h2")).focus({ preventScroll: true }); }
  }
  function idz(p, i = 0) { const byl = panel; tknal = true; if (!p && !waski()) p = "atak"; panel = p; ai = isP() ? Math.min(i, K().at.length - 1) : 0; plusE = false; kom = ""; panelRys(); belki(); uklad(); if (p) pn.querySelector("h2").focus({ preventScroll: true }); else { const e = nv.querySelector(`[data-c="${byl === "efekt" ? "atak" : byl}"]`); if (e) e.focus({ preventScroll: true }); } }

  function belki() {
    const k = K(), m = KL.calcPower(k, kat), za = m.punkty > m.budzet, akt = panel === "efekt" ? "atak" : panel, fh = hd.contains(document.activeElement) ? document.activeElement.dataset.f : null;
    hd.replaceChildren(btn({ c: "ik", "aria-label": t("Wróć do listy kart", "Back to your cards"), on: () => { ekran = "start"; lista = "nowa"; rysuj(); } }, ico("wstecz", 24)), h("div", { c: "n" }, h("strong", {}, k.n || t("Bez nazwy", "No name")), h("span", { role: "status" }, S.draftSaved() ? (tknal ? t("Szkic zapisany", "Draft saved") : t("Dotknij części karty", "Tap a part of the card")) : t("Brak miejsca, szkic nie jest zapisany", "No space, the draft isn't saved"))),
      btn({ c: "ik", "aria-label": t("Cofnij", "Undo"), disabled: !S.canUndo(), on: () => { S.undo(); popraw(); } }, ico("cofnij")), btn({ c: "ik", "aria-label": t("Ponów", "Redo"), disabled: !S.canRedo(), on: () => { S.redo(); popraw(); } }, ico("ponow")), btn({ c: "gl", "data-f": "gotowe", disabled: zajety, on: gotowe }, t("Gotowe", "Done")));
    if (fh) { const e = hd.querySelector(`[data-f="${fh}"]`); if (e && !e.disabled) e.focus(); }
    si.replaceChildren(h("span", {}, h("span", {}, t(`Siła ${liczba(m.punkty)} z ${m.budzet}`, `Power ${liczba(m.punkty)} of ${m.budzet}`)), h("span", { c: za ? "za" : "ok" }, za ? t("Mocna o ", "Over by ") + liczba(m.punkty - m.budzet) : t("Zostało ", "Left: ") + liczba(m.budzet - m.punkty))), h("span", { c: "pa " + (za ? "za" : "ok") }, h("i", { style: `width:${Math.min(100, m.punkty / m.budzet * 100)}%` })));
    const O = isP() ? { nazwa: k.n, zycie: k.hp + " HP, " + KL.typNazwa(k.t, en()), obraz: k.il.rodzaj === "zdjecie" ? t("Własny", "Your own") : t("Z biblioteki", "From the library"), zdolnosc: k.ab[0] ? k.ab[0].n : t("Brak", "None"), atak: k.at.map(a => a.n + " " + a.d).join(", "), slabosc: (k.w ? KL.typNazwa(k.w, en()) + " ×2" : t("Brak", "None")) + (k.r ? ", " + KL.typNazwa(k.r, en()) + " −30" : "") } : { nazwa: k.n, obraz: "", atak: (k.klocki || []).map(b => nazwaK(b.id)).join(", ") };
    nv.setAttribute("aria-label", t("Części karty", "Card parts")); const fn = nv.contains(document.activeElement) ? document.activeElement.dataset.c : null; nv.replaceChildren(...czesci().map(c => { const pu = c === "zdolnosc" && !k.ab.length; return btn({ c: pu ? "pu" : "", "data-c": c, "aria-pressed": String(akt === c), on: () => idz(c) }, ico(pu ? "plus" : c), h("span", {}, NA(c), h("small", {}, O[c]))); })); if (fn) { const e = nv.querySelector(`[data-c="${fn}"]`); if (e) e.focus({ preventScroll: true }); }
    const T = isP() ? [...k.ab, ...k.at].map(a => a.epl).filter(Boolean).join(" ") : k.epl; pl.replaceChildren(...(en() ? [h("span", { c: "et" }, "Tap any part of the card to change it.")] : [T && h("span", { c: "et" }, "Po polsku"), T && h("p", {}, T), h("span", { c: "et" }, "Dotknij dowolnej części karty, żeby ją zmienić.")].filter(Boolean)));
  }
  const pasuj = () => { if (panel && !["efekt", "sila"].includes(panel) && !czesci().includes(panel)) panel = "atak"; };
  function popraw() { ai = isP() ? Math.min(ai, K().at.length - 1) : 0; pasuj(); kom = ""; src = null; odswiez(); uklad(); }
  function odswiez(trzymaj) { belki(); if (trzymaj) for (const [e, f] of zywe) e.textContent = f(); else panelRys(); karta(); }

  /* ---- start: nowa karta, pomysły, moje karty ---- */
  const szkice = () => { try { return JSON.parse(localStorage.getItem(SZKICE) || "[]").filter(x => x && x.typ); } catch { return []; } }, szkiceZap = L => { try { localStorage.setItem(SZKICE, JSON.stringify(L.slice(0, 10))); return true; } catch { return false; } };
  const skrot = k => { const c = cl(k); syncCardFromBlocks(c, kat); return KL.fanCardHash(c); };
  const niezapisana = k => { const s = skrot(k); return s !== k.k && ![...Object.values(WZ).map(f => f()), ...["pokemon", "supporter", "item", "tool", "stadium"].map(starterTemplate)].some(w => skrot(w) === s); };
  /* nowa karta nie kasuje pracy: niezapisana zostaje na liście szkiców */
  function otworz(k, p = "nazwa", nowa = false) { const s = cl(K()); if (niezapisana(s) && skrot(s) !== skrot(k)) { delete s.cardImgDataUrl; if (!szkiceZap([s, ...szkice().filter(x => skrot(x) !== skrot(s))]) && !confirm(t("Brakuje miejsca, więc obecny szkic zniknie. Kontynuować?", "There's no space left, so the current draft will be lost. Continue?"))) return; } const n = cl(k); if (nowa) n.autor = s.autor || ""; syncCardFromBlocks(n, kat); S.replace(n); src = null; ekran = "edytor"; panel = waski() ? p : p || "atak"; ai = 0; rysuj(); }
  const mini = (k, st = "") => { const e = h("div", { c: "k", style: st, "aria-hidden": "true" }); const c = cl(k); syncCardFromBlocks(c, kat); wczytajFoto(c).then(() => KV.wstaw(e, model(c), zas)).catch(x => console.warn(x)); return e; };
  async function start() {
    const w = h("div", { c: "w" }), k = K(), nr = ++start.nr; ek.replaceChildren(w); const Z = (id, n) => pil(n, lista === id, () => { lista = id; start(); });
    w.append(h("div", { c: "ro", style: "flex-wrap:nowrap;justify-content:flex-start;margin-left:-10px" }, btn({ c: "ik", "aria-label": t("Zamknij kreator", "Close card maker"), on: () => { location.hash = "#flow"; } }, ico("wstecz", 24)), h("h1", { c: "d" }, t("Kreator kart", "Card maker"))), h("div", { c: "r2" }, Z("nowa", t("Nowa karta", "New card")), Z("moje", t("Moje karty", "My cards"))));
    if (lista === "moje" && window.FAN_REG && FAN_REG.syncOpis) { const o = FAN_REG.syncOpis(), T = { konto: t("Karty są zapisane na Twoim koncie i będą na każdym urządzeniu.", "Your cards are saved to your account and available on every device."), czeka: t("Czekam na połączenie z kontem. Karty są na razie na tym urządzeniu.", "Waiting for your account. For now the cards are on this device."), limit: t(`Na koncie mieści się ${MAX_KART} kart. Pozostałe są tylko na tym urządzeniu.`, `Your account holds ${MAX_KART} cards. The rest are only on this device.`), pelno: t("Na serwerze skończyło się miejsce na karty graczy. Nowe karty są na razie tylko na tym urządzeniu.", "The server has run out of space for player cards. For now, new cards are only on this device."), kod: t("Kod gracza nie działa, więc karty są tylko na tym urządzeniu.", "Your player code doesn't work, so the cards are only on this device."), bez: typeof PAGES !== "undefined" && PAGES ? t("Karty są tylko na tym urządzeniu. Wpisz kod gracza w ustawieniach, żeby mieć je wszędzie.", "The cards are only on this device. Enter your player code in settings to have them everywhere.") : "" }; if (T[o]) w.append(h("p", { c: "et", role: "status", "data-sync": o }, T[o])); }
    if (lista === "nowa") {
      const R = [["supporter", "Supporter", t("Jeden na turę", "One per turn")], ["item", "Item", t("Dowolnie wiele na turę", "Any number per turn")], ["tool", t("Narzędzie", "Tool"), t("Zakładasz Pokémonowi", "Attach it to a Pokémon")], ["stadium", t("Stadion", "Stadium"), t("Działa na obu graczy", "Affects both players")], ["ace", "ACE SPEC", t("Item, Narzędzie lub Stadion, 1 w talii", "Item, Tool or Stadium, 1 per deck")]];
      w.append(h("div", { style: "display:flex;gap:14px;align-items:center;background:var(--s);border-radius:16px;padding:12px" }, mini(k, "width:84px;flex:none"), h("div", { style: "flex:1;min-width:0;display:flex;flex-direction:column;gap:3px" }, h("span", { c: "et" }, niezapisana(k) ? t("Niedokończona karta", "Unfinished card") : t("Ostatnia karta", "Last card")), h("strong", { style: "font-size:18px" }, k.n || t("Bez nazwy", "No name")), btn({ c: "gl", style: "margin-top:6px", on: () => { ekran = "edytor"; panel = waski() ? "" : "atak"; rysuj(); } }, niezapisana(k) ? t("Dokończ", "Finish it") : t("Otwórz", "Open")))),
        h("h2", {}, t("Zacznij od pustej", "Start from scratch")), btn({ c: "wi", on: () => otworz(WZ.pokemon(), "nazwa", true) }, ico("atak", 26), h("span", {}, h("strong", {}, "Pokémon"), h("small", {}, t("Życie, ataki i zdolność", "HP, attacks and an Ability")))), h("div", { c: "r2" }, R.map(([id, n, o]) => btn({ c: "wi", style: id === "ace" ? "grid-column:1/-1" : "", on: () => otworz(WZ[id](), "nazwa", true) }, h("span", {}, h("strong", {}, n), h("small", {}, o))))),
        h("h2", {}, t("Albo od gotowego pomysłu", "Or start from an idea")), h("div", { c: "r3" }, [["lawka", t("Trafia Ławkę", "Hits the Bench")], ["mur", t("Twardy mur", "Tough wall")], ["trucizna", t("Truciciel", "Poisoner")]].map(([id, o]) => h("div", { c: "mi" }, btn({ c: "c", "aria-label": t("Zacznij od pomysłu: ", "Start from: ") + o, on: () => otworz(WZ[id](), "", true) }, mini(WZ[id]()), h("strong", { style: "font-size:13px;text-align:center" }, o))))));
      return;
    }
    let M = []; try { M = (await KF.listFanCards()).sort((a, b) => (b.updated || 0) - (a.updated || 0)); } catch (e) { console.warn(e); } if (nr !== start.nr || lista !== "moje" || ekran !== "start") return; const D = szkice(), FR = window.FAN_REG;
    const kafel = (c, obraz, op, go, us) => h("div", { c: "mi" }, btn({ c: "c", "aria-label": t("Otwórz kartę ", "Open card ") + c.n, on: go }, obraz, h("strong", { style: "font-size:14px" }, c.n || t("Bez nazwy", "No name")), h("span", { c: "et" }, op)), btn({ c: "pi", "aria-label": t("Usuń kartę ", "Delete card ") + c.n, on: us }, ico("kosz", 18), t("Usuń", "Delete")));
    if (D.length) w.append(h("h2", {}, t("Szkice", "Drafts")), h("div", { c: "r2" }, D.map(c => kafel(c, mini(c), t("Niezapisana", "Not saved"), () => { szkiceZap(szkice().filter(x => skrot(x) !== skrot(c))); otworz(c, ""); }, () => { if (!confirm(t(`Usunąć szkic „${c.n}”?`, `Delete the draft “${c.n}”?`))) return; szkiceZap(szkice().filter(x => skrot(x) !== skrot(c))); start(); }))));
    if (M.length) w.append(h("h2", { "data-f": "ile" }, t(`Zapisane: ${M.length} z ${MAX_KART}`, `Saved: ${M.length} of ${MAX_KART}`)), h("div", { c: "r2" }, M.map(c => kafel(c, c.cardImgDataUrl ? h("img", { c: "k", src: c.cardImgDataUrl, alt: "" }) : mini(c), c.moc && c.moc.mocna ? t("Mocna", "Strong") : t("W normie", "Balanced"), () => { const o = cl(c); delete o.updated; otworz(o, ""); }, async () => {
      const n = typeof DECKS !== "undefined" ? Object.values(DECKS).filter(d => d && d.cards && d.cards[c.k]).length : 0; if (!confirm(t(`Usunąć kartę „${c.n}”?`, `Delete “${c.n}”?`) + (n ? t(` Jest w Twoich taliach (${n}) i z nich też zniknie.`, ` It's in your decks (${n}) and will be missing from them.`) : ""))) return;
      try { await KF.deleteFanCard(c.k); if (n) { for (const d of Object.values(DECKS)) if (d && d.cards && d.cards[c.k]) { delete d.cards[c.k]; persist(d); } if (DECK) afterDeckChange([]); } if (FR) { FR.fanUsun(c.k); if (FR.syncUsun) FR.syncUsun(c.k).catch(() => {}); } } catch (e) { console.error(e); alert(t("Nie udało się usunąć karty. Spróbuj ponownie.", "The card wasn't deleted. Try again.")); } start(); }))));
    if (!D.length && !M.length) w.append(h("p", {}, t("Tu pojawią się Twoje karty, gdy dotkniesz „Gotowe”.", "Your cards appear here after you tap “Done”.")));
    { const st = h("p", { c: "ms", role: "status", hidden: true }), mow = x => { st.hidden = !x; st.textContent = x; }, f = h("input", { type: "file", accept: ".json,application/json", "aria-label": t("Wczytaj karty z pliku", "Import cards from a file"), style: "position:absolute;width:1px;height:1px;opacity:0" });
      f.onchange = async () => { const p = f.files && f.files[0]; if (!p) return; mow(t("Wczytuję karty…", "Importing cards…")); let x; try { const r = await zPlikuKarty(p); x = [r.nowe ? t(`Dodane karty: ${r.nowe}.`, `Cards added: ${r.nowe}.`) : "", r.byly ? t(`Te już masz: ${r.byly}.`, `Already here: ${r.byly}.`) : "", r.pelno ? t(`Nie zmieściły się: ${r.pelno}. Możesz mieć najwyżej ${MAX_KART} kart.`, `Didn't fit: ${r.pelno}. You can have up to ${MAX_KART} cards.`) : "", r.zle ? t(`Nie udało się wczytać: ${r.zle}.`, `Couldn't be imported: ${r.zle}.`) : ""].filter(Boolean).join(" "); } catch (e) { console.warn(e); x = t("To nie jest plik z kartami z kreatora.", "This isn't a card file from the card maker."); } komStart = x; if (ekran === "start") start(); };
      w.append(h("h2", {}, t("Plik z kartami", "Card file")), h("p", { c: "et" }, t("Przenieś karty na inne konto albo urządzenie. Zdjęcia są w pliku.", "Move your cards to another account or device. Photos are included.")), h("div", { c: "r2" }, btn({ c: "pi", disabled: !M.length, on: async () => { try { await doPliku(M, "moje-karty"); mow(t(`Zapisano plik, kart: ${M.length}.`, `File saved, cards: ${M.length}.`)); } catch (e) { console.error(e); mow(t("Nie udało się przygotować pliku. Spróbuj ponownie.", "The file couldn't be made. Try again.")); } } }, ico("pobierz", 18), t("Zapisz wszystkie", "Export all")), h("label", { c: "pi", style: "position:relative" }, ico("talia", 18), t("Wczytaj z pliku", "Import"), f)), st); if (komStart) { mow(komStart); komStart = ""; } }
    if (FR && FR.syncImgUstaw) { const c = h("input", { type: "checkbox", style: "width:22px;height:22px" }); c.checked = FR.syncImgWlaczone(); c.onchange = () => FR.syncImgUstaw(c.checked); w.append(h("label", { c: "rw", style: "min-height:44px;flex-wrap:nowrap" }, c, h("span", {}, t("Zapisuj zdjęcia z kart na koncie", "Save card photos to my account")))); }
  }
  start.nr = 0;

  /* ---- plik z kartami: kopia albo przeniesienie na inne konto i urządzenie ---- */
  function zapiszPlik(b, n) { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); }
  const doPliku = async (L, n) => zapiszPlik(await kartyDoPliku(L), n + ".karty.json");
  async function zPlikuKarty(plik) {
    const r = await kartyZPliku(plik, { kat, obrazy: [...STW, ...PRZ, ...MIE, ...STARE], portrety: PO }), FR = window.FAN_REG; let nowe = 0, byly = 0, blad = 0, pelno = 0; const mam = new Set((await KF.listFanCards()).map(c => c.k));
    for (const k of r.karty) try { syncCardFromBlocks(k, kat); await wczytajFoto(k); const s = KL.fanCardHash(k); if (mam.has(s)) { byly++; continue; } await saveCard(k, { image: c => cardImageDataUrl(c, foto), photoUrl: k.il.rodzaj === "zdjecie" ? foto.get(k.il.id) || "" : "", reg: FR }); mam.add(s); nowe++; } catch (e) { if (e.limit) { pelno++; continue; } console.error(e); blad++; }
    return { nowe, byly, zle: r.zle + blad, pelno };
  }

  /* ---- zapis i ekran końcowy ---- */
  async function gotowe() {
    if (zajety) return; if (pusta()) { idz("atak"); kom = t("Dodaj przynajmniej 1 efekt, żeby karta coś robiła.", "Add at least 1 effect so the card does something."); panelRys(); return; } if (!(K().n || "").trim()) { idz("nazwa"); kom = t("Karta potrzebuje nazwy.", "The card needs a name."); panelRys(); return; }
    if (zlaEwo()) { idz("zycie"); kom = t("Wybierz, z jakiej karty ewoluuje ten Pokémon. Bez tego nie da się go zagrać.", "Choose which card this Pokémon evolves from. Without it, the card can't be played."); panelRys(); return; }
    zajety = true; belki(); const k = cl(K()); syncCardFromBlocks(k, kat); await wczytajFoto(k); saveErr = "";
    try { zapisana = await saveCard(k, { image: c => cardImageDataUrl(c, foto), photoUrl: k.il.rodzaj === "zdjecie" ? foto.get(k.il.id) || "" : "", reg: window.FAN_REG }); S.commit(zapisana); ekran = "gotowe"; } catch (e) { console.error(e); saveErr = e.limit ? t(`Masz już ${MAX_KART} kart, więcej się nie zmieści. Usuń jedną w „Moich kartach”. Ten szkic jest bezpieczny.`, `You already have ${MAX_KART} cards, and that's the limit. Delete one in “My cards”. This draft is safe.`) : t("Nie udało się zapisać karty. Szkic i poprzednia wersja są bezpieczne. Zwolnij miejsce na urządzeniu i spróbuj ponownie.", "The card wasn't saved. Your draft and the previous version are safe. Free up some space on this device and try again."); }
    zajety = false; if (saveErr) { idz("nazwa"); kom = saveErr; panelRys(); belki(); } else rysuj();
  }
  function koniec() {
    const k = zapisana, m = KL.calcPower(k, kat), st = h("p", { role: "status", style: "min-height:22px;font-weight:600" }), mow = x => { st.textContent = x; }, plikNazwa = (k.n || "karta").replace(/[^a-z0-9_-]+/gi, "-").toLowerCase();
    const pobierz = async (f, n, ok) => { mow(t("Przygotowuję plik…", "Preparing the file…")); try { const b = await f(), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = plikNazwa + n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); mow(ok); } catch (e) { console.error(e); mow(t("Nie udało się przygotować pliku. Spróbuj ponownie.", "The file couldn't be made. Try again.")); } };
    const akc = (n, i, go) => btn({ c: "pi", style: "flex-direction:column;min-height:72px;font-size:13px", on: go }, ico(i), n);
    ek.replaceChildren(h("div", { c: "w kn" }, h("div", { style: "align-self:stretch;margin-left:-10px;display:flex;align-items:center;gap:4px" }, btn({ c: "ik", "aria-label": t("Popraw kartę", "Edit the card"), on: () => { ekran = "edytor"; panel = waski() ? "" : "atak"; rysuj(); } }, ico("wstecz", 24)), h("strong", {}, t("Popraw kartę", "Edit the card"))), k.cardImgDataUrl ? h("img", { c: "k", src: k.cardImgDataUrl, alt: k.n, style: "width:min(248px,60vw);border-radius:10px" }) : mini(k, "width:min(248px,60vw)"),
      h("div", {}, h("h1", { c: "d", style: "font-size:26px" }, t(`${k.n} jest w Moich kartach`, `${k.n} is in My cards`)), h("p", { c: "et" }, t(`Siła ${liczba(m.punkty)} z ${m.budzet}, `, `Power ${liczba(m.punkty)} of ${m.budzet}, `) + (m.mocna ? t("ma znaczek MOCNA", "with a MOCNA (strong) badge") : t("w normie", "balanced")))), btn({ c: "gl", style: "width:100%;max-width:420px;min-height:54px;font-size:16px", on: () => { if (!(window.FAN_REG && window.FAN_REG.wyprobuj(k.k))) mow(t("Nie udało się otworzyć partii.", "The game didn't open.")); } }, ico("graj", 20), t("Wypróbuj w Gym", "Try it in Gym")),
      h("div", { c: "r2", style: "width:100%;max-width:420px" }, akc(t("Do talii", "Add to deck"), "talia", () => { const ile = () => (typeof DECK !== "undefined" && DECK && DECK.cards[k.k]) || 0, p = ile(); addCard(k.k, 1); mow(ile() > p ? t(`W talii „${DECK.name}” masz teraz ${ile()} szt.`, `Your deck “${DECK.name}” now has ${ile()}.`) : t("W talii są już 4 takie karty.", "The deck already has 4 of this card.")); }), akc(t("Zapisz obraz", "Save image"), "pobierz", () => pobierz(() => exportCardBlob(k, foto, "image/png"), ".png", t("Obraz PNG zapisany.", "PNG image saved."))), akc(t("Drukuj", "Print"), "druk", () => pobierz(() => exportPrintSheetBlob(k, foto, 4), "-a4.png", t("Zapisano arkusz A4 z 4 kopiami, 63 × 88 mm.", "Saved an A4 sheet with 4 copies, 63 × 88 mm."))), akc(t("Plik karty", "Card file"), "obraz", async () => { try { await doPliku([k], plikNazwa); mow(t("Zapisano plik. Wczytasz go w Moich kartach na innym koncie.", "File saved. Import it under My cards on another account.")); } catch (e) { console.error(e); mow(t("Nie udało się przygotować pliku. Spróbuj ponownie.", "The file couldn't be made. Try again.")); } })), st, btn({ c: "pi", style: "width:100%;max-width:420px;min-height:48px", on: () => { ekran = "start"; lista = "nowa"; rysuj(); } }, t("Zrób następną kartę", "Make another card"))));
  }
  function rysuj() { root.lang = en() ? "en" : "pl"; const e = ekran === "edytor"; edEl.hidden = !e; ek.hidden = e; if (e) { if (!panel && !waski()) panel = "atak"; pasuj(); ai = isP() ? Math.min(ai, K().at.length - 1) : 0; odswiez(); uklad(); } else { ek.scrollTop = 0; ekran === "start" ? start() : koniec(); } }

  window.addEventListener("fan-sync", () => { if (widac() && ekran === "start" && lista === "moje") start(); });
  const ready = KL.loadCatalog().then(c => { kat = c; map = KL.byId(c); });
  return { ready, show() { document.title = t("Kreator kart", "Card maker"); if (ekran === "gotowe") { ekran = "edytor"; panel = ""; } rozmiar(); rysuj(); }, hide() {}, store: S, wersja: () => wer, rysuje: () => ryje, catalog: () => kat, zdjecie: nowyObraz, ed };
}
