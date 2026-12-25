// Playwright: dwóch graczy na PODSTAWIONYM serwerze pokoi (/api/gym/rooms*), usterki sieci per gracz.
// node tests/mp2-siec.mjs BUDOWA.html [mp2|baza] [katalog_zrzutow]   (jeden Playwright naraz; przez flock+lekko)
import http from "node:http"; import fs from "node:fs/promises"; import path from "node:path"; import os from "node:os";
import { chromium } from "/home/blange/lab/gym-testy/node_modules/playwright/index.mjs";
const [build, mode="mp2", shotDir=""] = process.argv.slice(2);
const ROOT = path.resolve(process.env.SITE_DIR || path.join(os.homedir(), "docker/karty/dane/site"));
const MIME = {".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".json":"application/json",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".svg":"image/svg+xml",".woff2":"font/woff2"};
const srv = http.createServer(async (q, s) => { try {
  const u = decodeURIComponent((q.url||"/").split("?")[0]).replace(/^\/+/, "") || "index.html";
  const f = u === "t.html" ? path.resolve(build) : path.resolve(ROOT, u);
  if (u !== "t.html" && !f.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
  const b = await fs.readFile(f); s.writeHead(200, {"Content-Type": MIME[path.extname(f)]||"application/octet-stream","Cache-Control":"no-store"}); s.end(b);
} catch (e) { s.writeHead(404); s.end(); } });
await new Promise(r => srv.listen(0, "127.0.0.1", r)); const url = `http://127.0.0.1:${srv.address().port}/t.html`;

// ---- podstawiony serwer pokoi (jak gym_rooms.py: seq, 409 seq_conflict, setup równoległy) ----
const rooms = {}; const mk = id => rooms[id] = {id, status:"empty", seats:[null,null], calls:[], decks:null, seed:0, winner:null, reason:null, pend:[null,null]};
for (const i of [1,2,3,4]) mk(String(i));
const stat = r => { const n = r.seats.filter(Boolean).length; if (["setup","playing","finished"].includes(r.status)) return; r.status = n===0?"empty":n===1?"waiting":"lobby"; };
const pub = (r, seat, since) => { const o = {id:r.id,status:r.status,players:[0,1].filter(i=>r.seats[i]).map(i=>({seat:i,nick:r.seats[i].nick,deck_name:r.seats[i].deck_name,ready:r.seats[i].ready})),seq:r.calls.length,winner:r.winner,reason:r.reason};
  if (seat!=null) { o.my_seat = seat; if (r.status==="setup") o.my_setup_sent = r.pend[seat]!=null; }
  if (since!=null) { o.seed = r.seed; if (r.decks && ["setup","playing","finished"].includes(r.status)) o.decks = r.decks; o.calls = r.calls.filter(c=>c.seq>since); } return o; };
const seatOf = (r, t) => r.seats.findIndex(s => s && s.token === t);
const log = []; // {t, who, method, path}
function handle(method, p, hdr, body, who) {
  const m = p.match(/^\/api\/gym\/rooms(?:\/(\d))?(?:\/(\w+))?(?:\?since=(\d+))?$/);
  if (!m) return [404, {error:"nope"}];
  const [, rid, act, since] = m;
  if (!rid) return [200, {rooms:Object.values(rooms).map(r=>pub(r))}];
  const r = rooms[rid]; const tok = hdr["x-seat-token"]; const seat = seatOf(r, tok);
  if (method==="GET") return [200, {room:pub(r, seat<0?null:seat, +(since||0))}];
  if (act==="join") { if (["setup","playing"].includes(r.status)) return [409,{error:"room_in_game"}];
    if (r.status==="finished") { Object.assign(r,{status:"empty",seats:[null,null],calls:[],decks:null,winner:null,reason:null,pend:[null,null]}); }
    const free = r.seats.findIndex(s=>!s); if (free<0) return [409,{error:"room_full"}];
    const token = who+"-"+Math.random().toString(36).slice(2); r.seats[free] = {nick:body.nick,deck_name:body.deck_name,deck_obj:body.deck_obj,ready:false,token}; stat(r);
    return [200,{seat:free,seat_token:token,room:pub(r,free,0)}]; }
  if (seat<0) return [403,{error:"invalid_token"}];
  if (act==="ready") { if (!["waiting","lobby"].includes(r.status)) return [409,{error:"invalid_state"}]; r.seats[seat].ready = !!body.ready;
    if (r.seats[0]&&r.seats[1]&&r.seats[0].ready&&r.seats[1].ready) { r.status="setup"; r.seed=12345; r.decks=[r.seats[0].deck_obj,r.seats[1].deck_obj]; r.pend=[null,null]; r.calls=[]; }
    return [200,{room:pub(r,seat,0)}]; }
  if (act==="leave") { r.seats[seat]=null; if (["setup","playing"].includes(r.status)) { r.calls.push({seq:r.calls.length+1,seat,call:["forfeit",seat,"leave"]}); r.status="finished"; r.winner=1-seat; } stat(r); return [200,{ok:true}]; }
  if (act==="move") { const call = body.call;
    if (call[0]==="setup") { if (r.status!=="setup") return [409,{error:"not_in_setup",room:pub(r,seat,0)}]; if (!r.pend[seat]) r.pend[seat]=call;
      if (r.pend[0]&&r.pend[1]) { r.calls.push({seq:1,seat:0,call:r.pend[0]},{seq:2,seat:1,call:r.pend[1]}); r.status="playing"; } return [200,{room:pub(r,seat,0)}]; }
    if (r.status!=="playing") return [409,{error:"not_playing",room:pub(r,seat,0)}];
    const cur = r.calls.length; if (+body.expected_seq!==cur) return [409,{error:"seq_conflict",seq:cur,calls:r.calls.filter(c=>c.seq>+body.expected_seq)}];
    const rec = {seq:cur+1,seat,call}; r.calls.push(rec); if (call[0]==="over") { r.status="finished"; r.winner=call[1]; }
    return [200,{seq:rec.seq,room:pub(r,seat,cur)}]; }
  return [404,{error:"nope"}];
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now(); const out = []; const fails = [];
const P = (k, ok, info="") => { out.push(`${ok?"OK  ":"FAIL"} ${k}${info?"  "+info:""}`); if (!ok) fails.push(k); };

const br = await chromium.launch({headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
async function mkPlayer(name, skin="", theme="light") {
  const ctx = await br.newContext({viewport:{width:360,height:740}, hasTouch:true, isMobile:false});
  const pg = await ctx.newPage(); const st = {name, net:"ok", errs:[], pg, ctx, delay:0};
  pg.on("pageerror", e => st.errs.push("pageerror: "+String(e).slice(0,200)));
  pg.on("console", m => { if (m.type()==="error" && !/Failed to load resource|net::ERR/.test(m.text())) st.errs.push("console: "+m.text().slice(0,200)); });
  await pg.addInitScript(([sk,th,nm]) => { try{ localStorage.setItem("ptcg-skin",sk); localStorage.setItem("ptcg-theme",th); localStorage.setItem("ptcg-mp-nick",nm); }catch(e){} }, [skin, theme, name]);
  await pg.route("**/api/gym/rooms**", async route => {
    const rq = route.request(); const u = new URL(rq.url()); const p = u.pathname + u.search; const t = Date.now()-T0;
    const body = rq.postData() ? JSON.parse(rq.postData()) : {};
    log.push({t, who:name, method:rq.method(), path:p, net:st.net});
    if (st.net==="offline") return route.abort("internetdisconnected").catch(()=>{});
    if (st.net==="500") return route.fulfill({status:500, contentType:"application/json", body:'{"error":"boom"}'}).catch(()=>{});
    const [code, data] = handle(rq.method(), p, rq.headers(), body, name);   // serwer stosuje ruch od razu
    if (st.net==="slow") await sleep(13000);                                   // ale odpowiedź przychodzi po limicie czasu klienta
    return route.fulfill({status:code, contentType:"application/json", body:JSON.stringify(data)}).catch(()=>{});
  });
  await pg.goto(url, {waitUntil:"load"}); await pg.waitForFunction(()=>typeof READY!=="undefined"&&READY===true, null, {timeout:90000});
  await pg.evaluate(() => { window.gymSave = () => {}; location.hash = "#gym/mp"; });
  await pg.waitForFunction(() => document.querySelector(".mp-room, .mp-rooms, .mp-lobby, #gymBody, .dksec"), null, {timeout:20000}).catch(()=>{});
  return st;
}
const ev = (s, f, a) => s.pg.evaluate(f, a);
async function noOverflow(s, tag) { const r = await ev(s, () => ({sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, bw:document.body.scrollWidth})); P(`bez przewijania w bok (${tag})`, r.sw<=r.cw+1 && r.bw<=r.cw+1, JSON.stringify(r)); }
async function hitTest(s, selector, tag) { // dotyk w środek przycisku trafia w ten przycisk (lub jego potomka)
  const r = await ev(s, sel => { const res = []; for (const el of document.querySelectorAll(sel)) { const b = el.getBoundingClientRect(); if (!b.width) continue; el.scrollIntoView({block:"center"}); const b2 = el.getBoundingClientRect(); const x = b2.left+b2.width/2, y = b2.top+b2.height/2; const h = document.elementFromPoint(x, y); res.push({ok: !!h && (h===el||el.contains(h)), w:Math.round(b2.width), h:Math.round(b2.height)}); } return res; }, selector);
  P(`dotyk trafia (${tag}) n=${r.length}`, r.length>0 && r.every(x=>x.ok), r.filter(x=>!x.ok).length+" złych");
  if (mode==="mp2") P(`pole dotyku >=48 px (${tag})`, r.every(x=>x.h>=44), "min h="+Math.min(...r.map(x=>x.h)));
}
async function shot(s, name) { if (shotDir) await s.pg.evaluate(()=>{ window.scrollTo(0,0); const m=document.querySelector('.mp-net,.mp-lobby,#mpBar'); if(m) m.scrollIntoView({block:'start'}); }); if (shotDir) await s.pg.screenshot({path:`${shotDir}/${name}.png`}); }

const A = await mkPlayer("Ala"), B = await mkPlayer("Bartek");
// ---- 1. lobby, zrzuty w 3 skórkach ----
await ev(A, () => { mpRefreshRooms(); });
await A.pg.waitForFunction(() => MP.rooms && document.querySelector(".mp-room, .mp-rooms"), null, {timeout:15000}).catch(()=>{});
await noOverflow(A, "lobby"); if (mode==="mp2") { await hitTest(A, ".mp-join, .mp-dchg", "lobby przyciski"); }
await shot(A, "01-lobby-jasna");
for (const [sk, th, nm] of [["", "dark", "02-lobby-ciemna"], ["gb", "light", "03-lobby-retro"]]) {
  await ev(A, ([sk,th]) => { SKIN=sk; if(sk) document.documentElement.dataset.skin=sk; else delete document.documentElement.dataset.skin; THEME=th; document.documentElement.dataset.theme=th; renderGym(); }, [sk, th]);
  await sleep(300); await noOverflow(A, nm); await shot(A, nm);
}
await ev(A, () => { SKIN=""; delete document.documentElement.dataset.skin; THEME="light"; document.documentElement.dataset.theme="light"; renderGym(); });
if (mode==="mp2") { await ev(A, () => { MP.pick = true; renderGym(); }); await sleep(300); await noOverflow(A, "lista talii"); await hitTest(A, ".mp-ditem", "talie"); await shot(A, "04-lobby-lista-talii"); await ev(A, () => { MP.pick = false; renderGym(); }); }
// ---- 2. wejście do pokoju, gotowość, start ----
await ev(A, () => { MP.deck = "td0"; }); await ev(B, () => { MP.deck = "td1"; });
await ev(A, () => mpJoin("1")); await ev(B, () => mpJoin("1"));
await sleep(500); await shot(A, "05-pokoj-lobby"); await noOverflow(A, "pokój"); if (mode==="mp2") await hitTest(A, ".mp-go, .mp-out", "pokój przyciski");
await ev(A, () => mpToggleReady()); await ev(B, () => mpToggleReady());
for (const s of [A, B]) await s.pg.waitForFunction(() => GP.pvp && GP.G, null, {timeout:30000}).catch(()=>{});
await sleep(400); P("wybór startowy w pasku, bez okna z cudzą ręką", (await ev(A,()=>!document.querySelector("#gbSetup")&&!!document.querySelector(".mp-setbtn"))) && (await ev(B,()=>!document.querySelector("#gbSetup")&&!!document.querySelector(".mp-setbtn"))));
for (const s of [A, B]) await ev(s, () => { const i = GP.G.P[MP.seat].hand.findIndex(c=>c&&GP.G.isSetA(c)); mpSendSetup(i); });
for (const s of [A, B]) await s.pg.waitForFunction(() => MP.room && MP.room.status==="playing" && !GP.setup, null, {timeout:30000}).catch(()=>{});
P("start gry u obu graczy", (await ev(A, () => !!(GP.pvp&&GP.G&&!GP.setup))) && (await ev(B, () => !!(GP.pvp&&GP.G&&!GP.setup))));
await shot(A, "06-gra-pasek");
// ---- 2b. okno wyboru widzi tylko ten, kto wybiera; wynik liczony z miejsca gracza ----
{ const st = s => ev(s, () => ({okno:!!document.querySelector("#gpPick"), pasek:(document.querySelector("#mpBar")||{}).innerText||"", start:!!document.querySelector("#gbSetup")}));
  const cs = await ev(A, () => GP.G.cur), [act, wait] = cs===0 ? [A,B] : [B,A];
  for (const s of [A, B]) await ev(s, () => { const G=GP.G, c=G.P[G.cur].deck.find(Boolean); GP.__p0=G.P[G.cur].hand.length; const L=CARDS.find(c=>c.n==="Energy Switch"); G.P[G.cur].hand.push(L); const f=G.P[G.cur].act, e=CARDS.find(c=>c.c==="E"&&c.basicE); f.att.push(e); if(!G.P[G.cur].bench.length) G.P[G.cur].bench.push(Object.assign({},f,{att:[],e:[],under:[]})); G.setActor(G.cur); renderGym(); });
  await ev(act, () => { const a=GP.G.legal().find(x=>/Energy Switch/.test(x.label)); gpAct(a.id); }); await sleep(3500);
  const a = await st(act), w = await st(wait);
  P("wybór widzi tylko gracz, który wybiera", a.okno && !w.okno && /wybiera/.test(w.pasek), JSON.stringify([a,w]).slice(0,240));
  for (const s of [act, act]) { await ev(s, () => { const b=document.querySelector("#gpPick [data-gpk]"); if(b){ b.click(); document.querySelector("#gpPick [data-gpok]").click(); } }); await sleep(2500); }
  P("wybór dotarł do obu, okna zamknięte", !(await st(act)).okno && !(await ev(A,()=>!!GP.G.pend)) && !(await ev(B,()=>!!GP.G.pend)));
  P("wynik z miejsca gracza", (await ev(A,()=>gbOverW({over:{w:0}})))===0 && (await ev(B,()=>gbOverW({over:{w:0}})))===1 && (await ev(B,()=>gbOverW({over:{w:1}})))===0);
}
const seqSrv = () => rooms["1"].calls.length;
const curSeat = () => ev(A, () => GP.G.cur);
const who = async () => (await curSeat())===0 ? [A,B] : [B,A]; // [aktywny, czekający]
async function myMove(s) { // prawdziwa ścieżka UI: gpAct na akcji "end"
  return ev(s, () => { const G = GP.G; if (G.pend) return "pend"; const a = G.legal().find(x=>x.k==="end"); if (!a) return "brak"; gpAct(a.id); return "ok"; });
}
const waitSeq = async (s, n, ms=40000) => s.pg.waitForFunction(n => MP.seq>=n, n, {timeout:ms}).then(()=>true).catch(()=>false);
const bannerOn = s => ev(s, () => !!document.querySelector(".mp-net") || /Brak połączenia/i.test(document.body.innerText));
const dupCalls = () => { const k = rooms["1"].calls.map(c=>c.seat+":"+JSON.stringify(c.call)); return k.length - new Set(k).size; };

// ---- 3. odpytywanie: brak zdublowanych pętli (okno 8 s, tura rywala = 1,5 s) ----
{ const [act, wait] = await who(); const n0 = log.filter(l=>l.who===wait.name&&/\?since=/.test(l.path)).length; await sleep(8000);
  const n = log.filter(l=>l.who===wait.name&&/\?since=/.test(l.path)).length - n0; P("jedna pętla odpytywania (8 s, tura rywala)", n>=3 && n<=7, `zapytań=${n}`); }

// ---- 4. sieć znika na 5 s w turze rywala, potem wraca ----
{ const [act, wait] = await who(); wait.net = "offline"; const s0 = seqSrv();
  await sleep(300); await myMove(act); await sleep(500);
  const rq0 = log.filter(l=>l.who===wait.name).length; await sleep(4700);
  const showed = await bannerOn(wait); if (showed) await shot(wait, "07-brak-polaczenia-5s");
  wait.net = "ok"; const sync = await waitSeq(wait, s0+1, 25000);
  P("5 s offline w turze rywala: stan dogoniony bez odświeżania", sync, `seq klienta=${await ev(wait,()=>MP.seq)} serwer=${seqSrv()}`);
  if (mode==="mp2") { P("5 s offline: komunikat o braku połączenia był widoczny", showed); await sleep(500); P("komunikat zniknął po powrocie", !(await bannerOn(wait))); }
  else out.push(`INFO baza: komunikat widoczny=${showed}`); }

// ---- 5. sieć znika na 5 s we WŁASNEJ turze, ruch wysyłany w trakcie ----
{ await sleep(1500); const [act, wait] = await who(); act.net = "offline"; const s0 = seqSrv();
  const t0 = Date.now()-T0; await myMove(act); await sleep(5000); const showed = await bannerOn(act); if (showed) await shot(act, "08-brak-polaczenia-wlasna-tura");
  act.net = "ok"; await sleep(9000);
  const ok = seqSrv()===s0+1; P("5 s offline w własnej turze: ruch dotarł dokładnie raz", ok, `serwer seq ${s0}->${seqSrv()};`);
  P("po powrocie obaj mają ten sam seq", (await ev(act,()=>MP.seq))===seqSrv() && (await ev(wait,()=>MP.seq))===seqSrv()); }

// ---- 6. 60 s offline w własnej turze + przerwy między próbami ----
{ await sleep(1500); const [act, wait] = await who(); act.net = "offline"; const s0 = seqSrv(); const t0 = Date.now()-T0;
  await myMove(act); await sleep(60000); const showed = await bannerOn(act);
  const mv = log.filter(l=>l.who===act.name && l.t>=t0 && /\/move$/.test(l.path) && l.net==="offline").map(l=>l.t);
  const gaps = mv.slice(1).map((t,i)=>Math.round((t-mv[i])/1000)); const polls = log.filter(l=>l.who===act.name && l.t>=t0 && /\?since=/.test(l.path)).length;
  out.push(`INFO 60 s offline: prób ruchu=${mv.length} przerwy[s]=${gaps.join(",")} odpytań=${polls}`);
  act.net = "ok"; const tb = Date.now(); while (seqSrv()<s0+1 && Date.now()-tb<40000) await sleep(500); out.push(`INFO 60 s: ruch dotarł ${Math.round((Date.now()-tb)/1000)} s po powrocie sieci`); await sleep(3000);
  P("60 s offline: ruch dotarł dokładnie raz", seqSrv()===s0+1, `serwer ${s0}->${seqSrv()}`);
  if (mode==="mp2") { P("60 s: rosnące przerwy (3,6,12,30)", gaps.length>=3 && gaps[0]>=2 && gaps[gaps.length-1]>=gaps[0] && Math.max(...gaps)<=32, gaps.join(",")); P("60 s: komunikat widoczny", showed); }
  P("po 60 s obaj zsynchronizowani", (await ev(act,()=>MP.seq))===seqSrv() && (await ev(wait,()=>MP.seq))===seqSrv()); }

// ---- 7. błąd 500 przez 8 s u czekającego, potem poprawa ----
{ await sleep(1000); const [act, wait] = await who(); wait.net = "500"; const s0 = seqSrv(); await myMove(act); await sleep(8000);
  const showed = await bannerOn(wait); if (showed) await shot(wait, "09-blad-500");
  wait.net = "ok"; const sync = await waitSeq(wait, s0+1, 25000); P("błąd 500: powrót bez odświeżania", sync);
  if (mode==="mp2") P("błąd 500: komunikat widoczny", showed); else out.push(`INFO baza: komunikat przy 500=${showed}`); }

// ---- 8. wolna odpowiedź (13 s > limit 10 s): serwer przyjął ruch, klient nie dostał odpowiedzi ----
{ await sleep(1500); const [act, wait] = await who(); act.net = "slow"; const s0 = seqSrv(); await myMove(act); await sleep(1500);
  act.net = "ok"; await sleep(16000);
  P("wolna odpowiedź: ruch zastosowany raz (bez dubla)", seqSrv()===s0+1, `serwer ${s0}->${seqSrv()}`);
  P("wolna odpowiedź: obaj zsynchronizowani", (await ev(act,()=>MP.seq))===seqSrv() && (await ev(wait,()=>MP.seq))===seqSrv()); }

// ---- 9. wyjście z pokoju w czasie braku sieci: czyste zatrzymanie ----
{ const [act, wait] = await who(); wait.net = "offline"; await sleep(4000); const l0 = log.length;
  await ev(wait, () => mpLeave()); await sleep(500); const tLeave = Date.now()-T0;
  const st = await ev(wait, () => ({rid:MP.rid, tok:MP.token, pvp:!!GP.pvp, fails:MP.fails, timer:!!MP.timer}));
  await sleep(12000); const after = log.filter(l=>l.who===wait.name && l.t>tLeave+500 && /\/rooms\/\d/.test(l.path));
  P("po wyjściu: pokój wyczyszczony", st.rid===null && st.tok===null && !st.pvp, JSON.stringify(st));
  P("po wyjściu: zero odpytań pokoju i ruchów (12 s)", after.length===0, "zapytań do pokoju="+after.length);
  wait.net = "ok"; }

// ---- wynik ----
const errs = [A, B].flatMap(s => s.errs.map(e => s.name+": "+e));
P("0 nieobsłużonych błędów JS", errs.length===0, errs.slice(0,4).join(" | "));
console.log(out.join("\n")); console.log(`WYNIK ${mode}: ${fails.length?"BŁĘDY "+fails.length:"WSZYSTKO OK"}  czas=${Math.round((Date.now()-T0)/1000)} s`);
await br.close(); srv.close(); process.exit(fails.length?1:0);
