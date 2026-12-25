// Playwright: Kampania „Przygoda” (flaga przygoda2). Użycie: node tests/przygoda2-e2e.mjs SZER WYS SKORKA(light|dark|gb) KAT_SITE KAT_ZRZUTOW
// Walki startują prawdziwą ścieżką UI (przycisk „Walcz!/Rewanż”), koniec walki wymuszany silnikiem (taken=6 + checkWin: zwykłe zwycięstwo przez nagrody), by nie liczyć pełnych partii.
import http from "node:http"; import fs from "node:fs/promises"; import path from "node:path";
import { chromium } from "/home/blange/lab/gym-testy/node_modules/playwright/index.mjs";
const [W=360,H=740,skin="light",SITE="/tmp/p2site",OUT="/tmp/p2out"]=process.argv.slice(2);
await fs.mkdir(OUT,{recursive:true});
const MIME={".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".json":"application/json",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".svg":"image/svg+xml"};
const srv=http.createServer(async(q,s)=>{ try{ const u=decodeURIComponent((q.url||"/").split("?")[0]).replace(/^\/+/,"")||"index.html"; const f=path.join(SITE,u); const b=await fs.readFile(f); s.writeHead(200,{"Content-Type":MIME[path.extname(f)]||"application/octet-stream","Cache-Control":"no-store"}); s.end(b); }catch(e){ s.writeHead(404).end(); } });
await new Promise(r=>srv.listen(0,"127.0.0.1",r)); const base=`http://127.0.0.1:${srv.address().port}/`;
const br=await chromium.launch({headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const res=[]; const errs=[]; let fail=0;
const ok=(n,c,d="")=>{ res.push((c?"OK   ":"FAIL ")+n+(d?" :: "+d:"")); if(!c) fail++; };
const tag=`${W}x${H}-${skin}`;
let DBG=null; process.on('uncaughtException',async e=>{ console.log(res.join('\n')); console.log('ERRS',errs.slice(0,4).join(' / ')); console.log('CRASH',tag,String(e.message).split('\n')[0].slice(0,200)); if(DBG) console.log('STAN',JSON.stringify(await DBG().catch(x=>String(x)))); process.exit(2); });

async function newPage(ls){   // ls: {klucz:wartość} wpisane przed startem strony
  const ctx=await br.newContext({viewport:{width:+W,height:+H},hasTouch:true,isMobile:false,colorScheme:skin==="dark"?"dark":"light"});
  await ctx.addInitScript(({ls,skin})=>{ if(!sessionStorage.__p2init){ sessionStorage.__p2init="1"; localStorage.clear(); localStorage.setItem("ptcg-theme",skin==="dark"?"dark":"light"); if(skin==="gb") localStorage.setItem("ptcg-skin","gb"); for(const k in ls) localStorage.setItem(k,ls[k]); } },{ls,skin});
  const pg=await ctx.newPage();
  pg.on("pageerror",e=>errs.push("pageerror: "+String(e).slice(0,200)));
  pg.on("console",m=>{ if(m.type()==="error"&&!/Failed to load resource/.test(m.text())) errs.push("console: "+m.text().slice(0,200)); });
  await pg.goto(base,{waitUntil:"load"}); await pg.waitForFunction(()=>typeof READY!=="undefined"&&READY===true,null,{timeout:60000});
  await pg.evaluate(async()=>{ window.gymSave=()=>{}; location.hash="#gym/play"; await new Promise(r=>setTimeout(r,300)); GP.coinMute=true; GP.anim=false; GYM.tab="camp"; await campEnsure(); renderGym(); });
  await pg.waitForSelector(".camp",{timeout:20000});
  return {pg,ctx};
}
const shot=(pg,n)=>pg.screenshot({path:`${OUT}/${tag}-${n}.png`,fullPage:false});
async function noHScroll(pg,n){ const r=await pg.evaluate(()=>({sw:document.documentElement.scrollWidth,iw:innerWidth,bw:document.body.scrollWidth})); ok(`[${n}] brak przewijania w bok`,r.sw<=r.iw&&r.bw<=r.iw,JSON.stringify(r)); }
// dotyk: środek każdego widocznego przycisku / pola mapy musi trafiać w ten element (lub jego potomka); min. 44 px
async function hits(pg,sel,n){
  const r=await pg.evaluate(sel=>{ const out=[]; document.querySelectorAll(sel).forEach(e=>{ if(e.disabled||e.getAttribute("aria-disabled")==="true") return; e.scrollIntoView({block:"center"}); const b=e.getBoundingClientRect(); if(b.width<1||b.height<1) return; const x=b.left+b.width/2,y=b.top+b.height/2; const t=document.elementFromPoint(x,y); out.push({id:e.id||e.className.toString().slice(0,30)||e.tagName,ok:!!t&&(t===e||e.contains(t)),w:Math.round(b.width),h:Math.round(b.height),top:t?(t.id||t.className.toString().slice(0,30)||t.tagName):null}); }); return out; },sel);
  ok(`[${n}] trafienie dotykiem (${r.length} elem.)`,r.length>0&&r.every(x=>x.ok),JSON.stringify(r.filter(x=>!x.ok)));
  return r;
}
async function setup(pg){ await pg.evaluate(()=>{ const g=GP.G; if(GP.setup){ let n=0; if(!g.pend) g.setupSide(g.P[0]); while(g.pend&&n++<10) g.choose(n===1||g.pend.min>0?[0]:[]); if(GP.setup) gpAfterSetup(); } }); }
async function endFight(pg,win,name,close=true){
  await pg.evaluate(win=>{ const G=GP.G; G.P[win?0:1].taken=6; G.checkWin(); renderGym(); },win);
  try{ await pg.waitForSelector("#campRematchPop",{timeout:30000}); }catch(e){ console.log("DEBUG koniec walki:",JSON.stringify(await pg.evaluate(()=>({tab:GYM.tab,over:!!GP.G.over,bar:(document.querySelector("#campBar")||{}).innerText,ok:GBE.ok===GP.G,busy:gbEndBusy()}))),errs.slice(0,5)); throw e; }
  await noHScroll(pg,name+"-okno"); await hits(pg,".gb-dlg .btn","\u0020"+name+"-okno"); await shot(pg,name+"-okno-konca");
  ok(`[${name}] okno końca ma Rewanż i Powrót do mapy`,await pg.evaluate(()=>!!document.querySelector("#campRematchPop")&&!!document.querySelector("#campBackPop")));
  if(close){ await pg.locator("[data-gbclose]").click(); await pg.waitForSelector("#campRematch",{state:"visible"});
    await noHScroll(pg,name+"-pasek"); await hits(pg,"#campBar .btn",name+"-pasek"); await shot(pg,name+"-pasek"); }
}
const ls=pg=>pg.evaluate(()=>({save:JSON.parse(localStorage.getItem("ptcg-camp-v1")||"{}"),stats:JSON.parse(localStorage.getItem("ptcg-camp-stats-v1")||"null")}));
const keysDone=o=>Object.keys((o.save&&o.save.done)||{}).sort().join(",");

/* ---- A: nowa kampania ---- */
{ const {pg,ctx}=await newPage({});
  ok("A flaga przygoda2 włączona (pg2Stat istnieje)",await pg.evaluate(()=>typeof pg2Stat==="function"));
  ok("A mapa i panel odznak widoczne",await pg.evaluate(()=>!!document.querySelector(".cmpx")&&campBadgesCount()===0));
  await noHScroll(pg,"A-mapa"); await hits(pg,".camp .btn,.cmpx .cm-hit","A-mapa"); await shot(pg,"A-mapa");
  await pg.evaluate(()=>{ CAMP.view="fire"; renderGym(); }); await pg.waitForSelector("#pg2Stats");
  ok("A statystyki zerowe",await pg.evaluate(()=>/0\s*walk/.test(document.querySelector("#pg2Stats").innerText.replace(/\n/g," "))));
  await noHScroll(pg,"A-sala"); await hits(pg,".camp .btn,.cm-hit","A-sala"); await shot(pg,"A-sala");
  // prawdziwy klik „Walcz!” w kroku 1
  await pg.locator(".camp-step .pg2-btn").first().scrollIntoViewIfNeeded(); await pg.locator(".camp-step .pg2-btn").first().click();
  await pg.waitForFunction(()=>GP.G&&GP.camp,null,{timeout:30000}); await setup(pg);
  await pg.waitForSelector("#campBar",{timeout:20000}); await pg.waitForTimeout(400);
  ok("A start: wasDone=false",await pg.evaluate(()=>GP.camp.wasDone===false));
  // reakcje: ex lidera, ex gracza, 2 nagrody do końca
  await pg.waitForFunction(()=>!GP.setup&&GP.G.P[0].act&&GP.G.P[1].act,null,{timeout:15000}).catch(async()=>console.log("DEBUG setup:",JSON.stringify(await pg.evaluate(()=>({setup:GP.setup,T:GP.G.T,pend:!!GP.G.pend,a0:!!GP.G.P[0].act,a1:!!GP.G.P[1].act,cur:GP.G.cur})))));
  await pg.evaluate(()=>{ renderGym(); GP.camp.line=GP.camp.step.quote; GP.camp.lastT=GP.G.T; renderGym(); });
  const l0=await pg.evaluate(()=>document.querySelector("#campBar").dataset.line);
  await pg.evaluate(()=>{ const P=GP.G.P[1],f=P.act; P.bench.push(Object.assign({},f,{c:Object.assign({},f.c,{n:"Test ex",_prizes:2})})); renderGym(); }); 
  const l1=await pg.evaluate(()=>document.querySelector("#campBar").dataset.line);
  const r=await pg.evaluate(()=>GP.camp.step.react);
  ok("A reakcja na ex lidera",r.ex.some(t=>l1.includes(t))&&l1!==l0,l1);
  await pg.evaluate(()=>{ const P=GP.G.P[0],f=P.act; P.bench.push(Object.assign({},f,{c:Object.assign({},f.c,{n:"Moj ex",_prizes:2})})); renderGym(); });
  ok("A reakcja na ex gracza",await pg.evaluate(()=>GP.camp.step.react.exMe.some(t=>document.querySelector("#campBar").dataset.line.includes(t))));
  await pg.evaluate(()=>{ GP.G.P[0].prizes.length=2; renderGym(); });
  ok("A reakcja: 2 nagrody do wygranej",await pg.evaluate(()=>GP.camp.step.react.closeMe.some(t=>document.querySelector("#campBar").dataset.line.includes(t))));
  await noHScroll(pg,"A-walka"); if(await pg.evaluate(()=>!document.querySelector(".gb-ov"))) await hits(pg,"#campBar .btn","A-walka"); else res.push("INFO A-walka: okno wyboru gry (mulligan) przykrywa pasek - zamierzone, test dotyku pominięty"); await shot(pg,"A-walka-reakcja");
  // przegrana
  await endFight(pg,false,"A-przegrana");
  let s=await ls(pg);
  ok("A przegrana: brak odznaki/postępu",keysDone(s)===""&&s.stats.s["fire-1"].t===1&&s.stats.s["fire-1"].l===1&&s.stats.s["fire-1"].w===0,JSON.stringify(s.stats));
  ok("A przegrana: komunikat",await pg.evaluate(()=>/Porażka/.test(document.querySelector("#campBar").innerText)));
  // rewanż przyciskiem na pasku (prawdziwy klik) -> wygrana
  await pg.locator("#campRematch").click(); await pg.waitForFunction(()=>GP.G&&GP.camp&&!GP.G.over,null,{timeout:30000}); await setup(pg);
  await endFight(pg,true,"A-wygrana"); s=await ls(pg);
  ok("A wygrana: krok zapisany, statystyki 2 próby/1 wygrana/pierwsza w próbie 2",keysDone(s)==="fire-1"&&s.stats.s["fire-1"].t===2&&s.stats.s["fire-1"].w===1&&s.stats.s["fire-1"].first===2&&s.stats.s["fire-1"].best>=0,JSON.stringify(s.stats.s["fire-1"]));
  ok("A wygrana: przycisk Następna walka",await pg.evaluate(()=>!!document.querySelector("#campNext")));
  await ctx.close(); }

/* ---- B: stary zapis (bez statystyk) + rewanż z pokonanym liderem ---- */
{ const old={done:{"fire-1":true,"fire-2":true,"fire-3":true,"elec-1":true}}; const oldRaw=JSON.stringify(old);
  const {pg,ctx}=await newPage({"ptcg-camp-v1":oldRaw,"ptcg-camp-diff":"pro"});
  ok("B stary zapis: 1 odznaka, krok elec-1 zaliczony",await pg.evaluate(()=>campBadgesCount()===1&&campDone("elec-1")&&campDone("fire-3")));
  ok("B stary zapis: zapis odznak nietknięty po załadowaniu",(await ls(pg)).save&&JSON.stringify((await ls(pg)).save)===oldRaw);
  ok("B stary zapis: statystyki z dawnej wygranej (1/1)",await pg.evaluate(()=>{ const x=pg2Stat("fire-3"); return x.t===1&&x.w===1; }));
  await pg.evaluate(()=>{ CAMP.view="fire"; renderGym(); }); await pg.waitForSelector("#pg2Stats");
  ok("B Sala: odznaka ✓ i etykiety Rewanż",await pg.evaluate(()=>/✓/.test(document.querySelector("#pg2Stats").innerText)&&[...document.querySelectorAll(".camp-step .pg2-btn")].every(b=>/Rewanż/.test(b.innerText))));
  await noHScroll(pg,"B-sala"); await hits(pg,".camp .btn,.cm-hit","B-sala"); await shot(pg,"B-stary-zapis-sala");
  // uszkodzone statystyki nie psują kampanii
  const ctxBad=await newPage({"ptcg-camp-v1":oldRaw,"ptcg-camp-stats-v1":"{{nie-json"}); ok("B uszkodzone statystyki: kampania działa",await ctxBad.pg.evaluate(()=>campBadgesCount()===1&&pg2Stat("fire-1").t===1)); await ctxBad.ctx.close();
  // rewanż z bossem (Blaine, krok 3 Sali): prawdziwy klik
  await pg.locator('.camp-step[data-step="fire-3"] .pg2-btn').scrollIntoViewIfNeeded(); await pg.locator('.camp-step[data-step="fire-3"] .pg2-btn').click();
  await pg.waitForFunction(()=>GP.G&&GP.camp&&GP.camp.step.id==="fire-3",null,{timeout:30000}); await setup(pg); await pg.waitForSelector("#campBar"); await pg.waitForTimeout(300);
  ok("B rewanż: wasDone=true i linia startowa z rewanżu",await pg.evaluate(()=>GP.camp.wasDone===true&&[].concat(GP.camp.step.react.rematch,GP.camp.step.react.ex,GP.camp.step.react.exMe).some(t=>document.querySelector("#campBar").dataset.line.includes(t))),await pg.evaluate(()=>document.querySelector("#campBar").dataset.line+" T="+GP.G.T));
  await shot(pg,"B-rewanz-start");
  await endFight(pg,true,"B-rewanz-wygrany"); let s=await ls(pg);
  ok("B rewanż wygrany: zapis odznak bez zmian (brak drugiej odznaki)",JSON.stringify(s.save)===oldRaw&&await pg.evaluate(()=>campBadgesCount()===1));
  ok("B rewanż wygrany: komunikat bez nowej odznaki, statystyki 2/2 + rewanż",await pg.evaluate(()=>/Rewanż wygrany/.test(document.querySelector("#campBar").innerText)&&!/Zdobywasz/.test(document.querySelector("#campBar").innerText))&&s.stats.s["fire-3"].t===2&&s.stats.s["fire-3"].w===2&&s.stats.s["fire-3"].r===1,JSON.stringify(s.stats.s["fire-3"]));
  // rewanż przegrany: odznaka zostaje; start rewanżu z wiersza Sali, powrót rewanżem z okna końca
  await pg.locator("#campSala").click(); await pg.waitForSelector("#pg2Stats");
  ok("B Do Sali: widok Sali, nie mapa",await pg.evaluate(()=>CAMP.view==="fire"&&/rewanży/.test(document.querySelector("#pg2Stats").innerText)));
  await shot(pg,"B-sala-po-rewanzu");
  await pg.locator('.camp-step[data-step="fire-3"] .pg2-btn').scrollIntoViewIfNeeded(); await pg.locator('.camp-step[data-step="fire-3"] .pg2-btn').click();
  await pg.waitForFunction(()=>GP.G&&GP.camp&&!GP.G.over&&GP.camp.step.id==="fire-3",null,{timeout:30000}); await setup(pg);
  await endFight(pg,false,"B-rewanz-przegrany",false); s=await ls(pg);
  ok("B rewanż przegrany: odznaka i zapis nietknięte",JSON.stringify(s.save)===oldRaw&&await pg.evaluate(()=>campBadgesCount()===1&&campBadgeWon(CAMP.data.gyms[0])));
  ok("B rewanż przegrany: komunikat o bezpiecznych odznakach",await pg.evaluate(()=>/odznaki są bezpieczne/.test(document.querySelector("#campBar").innerText)));
  DBG=()=>pg.evaluate(()=>({cs:window.__cs,tab:GYM.tab,hasG:!!GP.G,over:GP.G&&!!GP.G.over,camp:GP.camp&&{id:GP.camp.step.id,was:GP.camp.wasDone},setup:GP.setup,toast:(document.querySelector(".toast,#toast")||{}).innerText,ov:(document.querySelector(".gb-ov")||{}).innerText&&document.querySelector(".gb-ov").innerText.slice(0,80)}));
  await pg.locator("#campRematchPop").click();
  await pg.waitForFunction(()=>GP.G&&GP.camp&&!GP.G.over&&GP.camp.wasDone===true,null,{timeout:30000});
  ok("B rewanż z okna końca: nowa walka rozpoczęta, bez powrotu na mapę",await pg.evaluate(()=>GYM.tab==="play"&&GP.camp.step.id==="fire-3"));
  // pierwsza odznaka dopiero po 3. kroku w nowym zapisie: boss „pierwszy raz” daje odznakę raz
  await ctx.close(); }
{ const {pg,ctx}=await newPage({"ptcg-camp-v1":JSON.stringify({done:{"fire-1":true,"fire-2":true}})});
  await pg.evaluate(()=>{ CAMP.view="fire"; renderGym(); }); await pg.locator('.camp-step[data-step="fire-3"] .pg2-btn').click();
  await pg.waitForFunction(()=>GP.G&&GP.camp,null,{timeout:30000}); await setup(pg); await endFight(pg,true,"C-odznaka");
  ok("C boss pierwszy raz: odznaka + komunikat",await pg.evaluate(()=>campBadgesCount()===1&&/Zdobywasz/.test(document.querySelector("#campBar").innerText)));
  await shot(pg,"C-odznaka-zdobyta"); await ctx.close(); }

console.log(res.join("\n")); console.log(`WYNIK ${tag}: ${fail?"FAIL "+fail:"PASS"} · bledyJS=${errs.length}`); if(errs.length) console.log(errs.slice(0,5).join("\n"));
await br.close(); srv.close(); process.exit(fail||errs.length?1:0);
