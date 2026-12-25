const fs=require("fs"), vm=require("vm"), path=require("path"); const SITE=process.env.SITE||path.resolve(__dirname,"..","..");
function loadPage(file){
  const html=fs.readFileSync(file,"utf8"); const bl=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]); const app=bl.sort((a,b)=>b.length-a.length)[0];
  const h={get(t,k){ if(k===Symbol.toPrimitive) return ()=>""; if(k==="length") return 0; if(k===Symbol.iterator) return function*(){}; if(k==="then") return undefined; return D; }, apply(){ return D; }, construct(){ return D; }, set(){ return true; }, has(){ return true; }};
  const D=new Proxy(function(){},h);
  const BASE_SITE=path.resolve(SITE);
  const fetchF=(u)=>{ u=String(u).replace(/^\.?\//,"").split("?")[0]; const p=path.resolve(BASE_SITE,u);
    if((p!==BASE_SITE&&!p.startsWith(BASE_SITE+path.sep))||!fs.existsSync(p)) return Promise.resolve({ok:false,status:404,json:async()=>null,text:async()=>""});
    const t=fs.readFileSync(p,"utf8"); return Promise.resolve({ok:true,status:200,json:async()=>JSON.parse(t),text:async()=>t}); };
  const ls={getItem:()=>null,setItem(){},removeItem(){},key:()=>null,length:0};
  const ctx={console:{log(){},warn(){},error(){},info(){}}, setTimeout:(f,ms)=>setTimeout(f,Math.min(ms||0,50)), clearTimeout, setInterval:()=>0, clearInterval(){}, requestAnimationFrame:()=>0,
    fetch:fetchF, localStorage:ls, sessionStorage:ls, navigator:D, location:{hash:"",href:"http://x/",search:"",pathname:"/",origin:"http://x"}, history:{replaceState(){},pushState(){}},
    document:new Proxy({},{get:(t,k)=>k==="readyState"?"complete":k==="querySelectorAll"||k==="getElementsByTagName"?()=>[]:k==="cookie"?"":D,set:()=>true}),
    addEventListener(){}, removeEventListener(){}, matchMedia:()=>({matches:false,addEventListener(){},addListener(){}}), getComputedStyle:()=>D, innerWidth:1200, innerHeight:800,
    Math, Date, JSON, Promise, URL, URLSearchParams, TextEncoder, TextDecoder, Intl, structuredClone, performance, Blob:D, Worker:D };
  for(const k of ["IntersectionObserver","ResizeObserver","MutationObserver","Image","Audio","HTMLElement","Element","Node","Event","CustomEvent","DOMParser","alert","confirm","prompt","scrollTo","open","print","CSS","visualViewport","screen","speechSynthesis","Option"]) ctx[k]=D;
  ctx.window=ctx; ctx.self=ctx; ctx.globalThis=ctx; vm.createContext(ctx);
  try{ vm.runInContext(app,ctx,{filename:path.basename(file)}); }catch(e){ throw new Error("kod strony przerwał się przy starcie: "+String(e).slice(0,200)); }
  return ctx; }
const ev=(ctx,s)=>vm.runInContext(s,ctx);
async function ready(ctx){ for(let i=0;i<400;i++){ if(ev(ctx,"typeof READY!=='undefined'&&READY===true")) return; await new Promise(r=>setTimeout(r,25)); } throw new Error("strona nie wstała (READY)"); }
async function ready(ctx){ for(let i=0;i<400;i++){ if(ev(ctx,"typeof READY!=='undefined'&&READY===true")) return; await new Promise(r=>setTimeout(r,25)); } throw new Error("strona nie wstała (READY)"); }
module.exports={loadPage,ev,ready};
