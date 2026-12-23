// Playwright: partia z botem „trudny", kilka tur; mierzy najdłuższe zablokowanie wątku głównego w turze bota.
// node tests/p8-e2e.mjs STRONA.html SZER WYS [anim=0|1] [tryb=normal|fallback] [tury=3] [sqNb=120]
// Serwer statyczny jak w ~/lab/gym-testy/smoke-e2e.mjs; katalog: SITE_DIR (domyślnie ~/docker/karty/dane/site).
import http from "node:http"; import fs from "node:fs/promises"; import path from "node:path"; import os from "node:os";
import { chromium } from "/home/blange/lab/gym-testy/node_modules/playwright/index.mjs";
const [page0="gym-p8-b.html",W=360,H=740,anim="0",tryb="normal",turyN="3",nb="120"]=process.argv.slice(2);
const ROOT=path.resolve(process.env.SITE_DIR||path.join(os.homedir(),"docker/karty/dane/site"));
const MIME={".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".json":"application/json",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".svg":"image/svg+xml",".woff2":"font/woff2"};
const srv=http.createServer(async(q,s)=>{ try{ const u=decodeURIComponent((q.url||"/").split("?")[0]).replace(/^\/+/,"")||"index.html"; const f=path.resolve(ROOT,u); if(!f.startsWith(ROOT)){ s.writeHead(403).end(); return; }
  const b=await fs.readFile(f); s.writeHead(200,{"Content-Type":MIME[path.extname(f)]||"application/octet-stream","Cache-Control":"no-store"}); s.end(b); }catch(e){ s.writeHead(404).end(); } });
await new Promise(r=>srv.listen(0,"127.0.0.1",r)); const url=`http://127.0.0.1:${srv.address().port}/${page0}`;
const br=await chromium.launch({headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const ctx=await br.newContext({viewport:{width:+W,height:+H}}); const pg=await ctx.newPage(); const errs=[];
pg.on("pageerror",e=>errs.push("pageerror: "+String(e).slice(0,200))); let n404=0; pg.on("console",m=>{ if(m.type()!=="error") return; if(/Failed to load resource/.test(m.text())){ n404++; return; } errs.push("console: "+m.text().slice(0,200)); });
await pg.goto(url,{waitUntil:"load"}); await pg.waitForFunction(()=>typeof READY!=="undefined"&&READY===true,null,{timeout:60000});
await pg.evaluate(({tryb})=>{ window.__lt=[]; try{ new PerformanceObserver(l=>{ for(const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({entryTypes:["longtask"]}); }catch(e){}
  window.__gap=0; let last=performance.now(); const f=()=>{ const n=performance.now(); window.__gap=Math.max(window.__gap,n-last); last=n; requestAnimationFrame(f); }; requestAnimationFrame(f);
  if(tryb==="fallback"){ window.Worker=class{ constructor(){ throw new Error("Worker zablokowany w teście"); } }; } },{tryb});
await pg.evaluate(async({anim,nb})=>{ location.hash="#gym/play"; await new Promise(r=>setTimeout(r,400)); const o=botLvlW; window.botLvlW=id=>Object.assign(o(id),id==="trudny"?{sqNb:+nb}:{});
  GP.who="bot"; GP.lvl="trudny"; GP.me="td1"; GP.opp="td5"; window.gymSave=()=>{}; GP.coinMute=true; GP.anim=anim==="1";
  const mr=Math.random; let k=0; Math.random=()=>{ k++; return k===1?0.5:mr(); }; try{ gpStart(); } finally{ Math.random=mr; }
  const g=GP.G; if(GP.setup){ let n=0; if(!g.pend) g.setupSide(g.P[0]); while(g.pend&&n++<10) g.choose(n===1||g.pend.min>0?[0]:[]); if(GP.setup) gpAfterSetup(); } },{anim,nb});
const res=[]; let planUsed=0, workerSeen=false;
for(let t=0;t<+turyN;t++){
  await pg.waitForFunction(()=>{ const G=GP.G; return G&&(G.over||(G.cur===0&&!GP.busy&&!G.pend&&G.legal().some(x=>x.k==="end"))); },null,{timeout:120000,polling:200});
  const over=await pg.evaluate(()=>!!GP.G.over); if(over) break;
  const Tend=await pg.evaluate(()=>{ window.__lt.length=0; window.__gap=0; const L=GP.G.legal(), a=L.find(x=>x.k==="end"); if(!a) throw new Error("brak end: "+JSON.stringify(L.map(x=>x.k))+" cur="+GP.G.cur+" busy="+GP.busy+" T="+GP.G.T+" setup="+GP.setup); gpAct(a.id); return GP.rec.calls.filter(c=>c[0]==='botTurn').length; });
  await pg.waitForFunction(()=>GP.G.over||GP.busy||GP.G.cur===1,null,{timeout:5000}).catch(()=>{});
  workerSeen=workerSeen||await pg.evaluate(()=>typeof BW_ST!=="undefined"&&!!BW_ST.w);
  await pg.waitForFunction(te=>{ const G=GP.G; return G.over||(GP.rec.calls.filter(c=>c[0]==='botTurn').length>te&&G.cur===0&&!GP.busy&&!G.pend&&G.legal().some(x=>x.k==="end")); },Tend,{timeout:120000,polling:200});
  await pg.waitForTimeout(700); await pg.waitForFunction(()=>GP.G.over||(!GP.busy&&GP.G.cur===0&&GP.G.legal().some(x=>x.k==="end")),null,{timeout:30000,polling:200});
  const m=await pg.evaluate(()=>({lt:Math.max(0,...window.__lt),n:window.__lt.length,gap:Math.round(window.__gap),T:GP.G.T,pl:typeof BW_ST!=="undefined"&&GP.G.planSt?GP.G.planSt():null}));
  res.push(m); }
const fin=await pg.evaluate(()=>({T:GP.G.T,over:!!GP.G.over,busy:GP.busy,worker:typeof BW_ST!=="undefined"?{w:!!BW_ST.w,off:BW_ST.off,fail:BW_ST.fail}:null,plan:GP.G.planSt?GP.G.planSt():null}));
console.log(JSON.stringify({strona:page0,vp:W+"x"+H,anim,tryb,nb:+nb,tury:res,maxLongtaskMs:Math.max(0,...res.map(x=>x.lt)),maxRafGapMs:Math.max(0,...res.map(x=>x.gap)),workerSeen,fin,bledyJS:errs.length,zasoby404:n404,errs:errs.slice(0,5)}));
await br.close(); srv.close(); process.exit(errs.length?1:0);
