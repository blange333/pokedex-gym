// multi-zgodnosc.js – dwa „telefony” grają tę samą partię Multiplayer tylko przez listę ruchów z serwera; po każdym ruchu stół musi być identyczny,
// a partia ma dojść do końca (nokauty, wybór nowego Aktywnego, ataki z wyborem). Użycie: node tests/multi-zgodnosc.js [strona.html] [liczba partii]
const path = require("path"); process.env.SITE = process.env.SITE || path.resolve(__dirname, "..");
const { loadPage, ev, ready } = require("./flow-node.js"); const N = +process.argv[3] || 24, HTML = process.argv[2] || path.join(__dirname, "../dist/pages-live/index.html");
(async () => {
  const T = [loadPage(HTML), loadPage(HTML)]; for (const P of T) await ready(P);
  T.forEach((P, i) => ev(P, `renderGym=()=>{}; toast=()=>{}; mpApi=async()=>({ok:true,status:200,data:{}}); flowGotowe=()=>true; GP.coinMute=true; window.__los=(s)=>()=>{ s=(s*1103515245+12345)&0x7fffffff; return s/0x7fffffff; };
    window.__stan=()=>{ const G=GP.G, f=x=>x?[x.c.n,x.dmg,x.att.map(c=>c.n).sort().join("+"),x.tool&&x.tool.n,G.stOf(x).sp,G.stOf(x).poison,G.stOf(x).burn]:null; return JSON.stringify({T:G.T,cur:G.cur,over:G.over&&G.over.w,pend:G.pend&&[G.pend.p,G.pend.options.length],P:G.P.map(p=>[f(p.act),p.bench.map(f),p.hand.map(c=>c&&c.n),p.deck.map(c=>c.n).join("|").length,p.deck.length&&p.deck[p.deck.length-1].n,p.discard.length,p.taken])}); }; 1`));
  let zle = 0, konce = 0, ko = 0, wyb = 0, stoi = 0; const opis = [];
  for (let g = 0; g < N; g++) {
    const seed = 5000 + g * 37, talie = JSON.parse(ev(T[0], `JSON.stringify([gpDeckObj("td${g % 10}"),gpDeckObj("td${(g * 3 + 1) % 10}")])`)), R = [null, null]; let seq = 0;
    T.forEach((P, i) => ev(P, `GP.pvp=null; GP.G=null; MP.rid="1"; MP.seat=${i}; MP.token="t"; MP.seq=0; MP.room={status:"playing",decks:${JSON.stringify(talie)},seed:${seed},calls:[]}; mpSyncRoom(); 1`));
    const los = (() => { let s = seed; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; })();
    const graj = call => { seq++; for (const P of T) ev(P, `MP.room={...MP.room,calls:[{seq:${seq},call:${JSON.stringify(call)}}]}; mpSyncRoom(); 1`); };
    const zgodne = co => { const a = ev(T[0], "__stan()"), b = ev(T[1], "__stan()"); if (a === b) return true; zle++; if (opis.length < 4) { let i = 0; while (a[i] === b[i]) i++; opis.push(`partia ${g}, ruch ${seq} (${co}): …${a.slice(Math.max(0, i - 60), i + 60)} ≠ …${b.slice(Math.max(0, i - 60), i + 60)}`); } return false; };
    try {
      for (const s of [0, 1]) graj(["setup", s, +ev(T[s], `GP.G.P[${s}].hand.findIndex(c=>c&&GP.G.isSetA(c))`), []]); let dobrze = zgodne("start"), bez = 0;
      for (let k = 0; k < 600 && dobrze; k++) {
        const st = JSON.parse(ev(T[0], "__stan()")); if (st.over != null) { konce++; break; } if (k === 599) { stoi++; if (opis.length < 4) opis.push(`partia ${g}: brak końca, tura ${st.T}`); }
        if (st.pend) { wyb++; const i = JSON.parse(ev(T[st.pend[0]], `JSON.stringify((()=>{ const P=GP.G.pend; return {min:P.min,max:P.max,n:P.options.length,t:P.title}; })())`)); if (/nowego Aktywnego/.test(i.t)) ko++; const L = [...Array(i.n).keys()].sort(() => los() - .5); graj(["choose", L.slice(0, Math.max(i.min, Math.min(i.max, i.n, 1)))]); dobrze = zgodne("wybór: " + i.t); continue; }
        if (!st.P[st.cur][0]) { stoi++; if (opis.length < 4) opis.push(`partia ${g}: gracz ${st.cur + 1} bez Aktywnego i bez pytania, tura ${st.T}`); break; }
        const L = JSON.parse(ev(T[st.cur], `JSON.stringify(GP.G.legal().map(x=>({id:x.id,k:x.k})))`)); const inne = L.filter(x => x.k !== "end" && x.k !== "attack" && x.k !== "retreat"), at = L.filter(x => x.k === "attack"); let r = null;
        if (inne.length && bez < 6) { r = inne[Math.floor(los() * inne.length)]; bez++; } else { r = at.length ? at[at.length - 1] : L.find(x => x.k === "end"); bez = 0; } if (!r) { stoi++; opis.push(`partia ${g}: brak ruchów`); break; }
        graj(["act", r.id]); dobrze = zgodne(r.k); }
    } catch (e) { zle++; if (opis.length < 4) opis.push(`partia ${g}, ruch ${seq}: ${String(e.stack || e).slice(0, 260)}`); } }
  console.log(JSON.stringify({ partie: N, zakonczone: konce, rozjazdy: zle, zawieszone: stoi, wybory: wyb, nowyAktywny: ko })); opis.forEach(x => console.log("  " + x));
  const ok = !zle && !stoi && konce === N && ko > 0; console.log(ok ? "multi-zgodnosc: OK" : "multi-zgodnosc: BŁĄD"); process.exit(ok ? 0 : 1);
})().catch(e => { console.log(String(e.stack).slice(0, 500)); process.exit(1); });
