// VAL_NET po dekodowaniu z Base64 musi być === z JSON (wszystkie pola). Użycie: node tests/p8-valnet.mjs [src/js/08a-ml-weights.js]
import fs from "node:fs"; import vm from "node:vm";
const f=process.argv[2]||new URL("../src/js/08a-ml-weights.js",import.meta.url).pathname, L=fs.readFileSync(f,"utf8").split("\n");
const ij=L.findIndex(l=>l.startsWith("const VAL_NET={")), ib=L.findIndex(l=>l.startsWith("const VAL_NET=valNetDecode("));
const J=JSON.parse(L[ij].match(/^const VAL_NET=(\{.*?\});/)[1]);
const iF=L.findIndex(l=>l.startsWith("function valNetDecode")), iE=L.findIndex((l,i)=>i>iF&&l.startsWith("  return {v,n_in"));
const ctx={}; vm.createContext(ctx); vm.runInContext(L.slice(iF,iE+1).join("\n")+"\n"+L[ib].replace("const VAL_NET=","globalThis.D=")+"\n",ctx);
const D=ctx.D; let bad=0,n=0;
for(const k of Object.keys(J)){ const a=J[k], b=D[k]; if(Array.isArray(a)){ if(!Array.isArray(b)||a.length!==b.length){ bad++; console.log("dl",k); continue; } for(let i=0;i<a.length;i++){ n++; if(a[i]!==b[i]){ bad++; if(bad<5) console.log("rozne",k,i,a[i],b[i]); } } } else { n++; if(a!==b){ bad++; console.log("rozne",k,a,b); } } }
if(Object.keys(D).length!==Object.keys(J).length){ bad++; console.log("klucze"); }
console.log(JSON.stringify({pol:Object.keys(J).length,wartosci:n,rozne:bad,b64_znakow:L[ib].length,json_znakow:L[ij].length})); process.exit(bad?1:0);
