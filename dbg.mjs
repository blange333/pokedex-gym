// dbg.mjs <site> <script.js> — ładuje stronę w VM i wykonuje skrypt (do debugowania Deck Lab)
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path";
const src = fs.readFileSync(new URL("./bench_v32.mjs", import.meta.url), "utf8");
const a = src.indexOf("function loadPage"), b = src.indexOf("async function waitReady");
const loadPage = new Function("fs","path","vm", src.slice(a,b)+"\nreturn loadPage;")(fs,path,vm);
const site = path.resolve(process.argv[2]);
const ctx = loadPage(site);
for (let i=0;i<400;i++){ if (vm.runInContext("typeof READY!=='undefined'&&READY===true",ctx)) break; await new Promise(r=>setTimeout(r,25)); }
await vm.runInContext("labLoadEff()",ctx); await vm.runInContext("LABV3.loadMeta36()",ctx);
const { BENCH_DECKS } = await import("./bench_decks.mjs");
ctx.__DECKS = BENCH_DECKS;
const t36 = JSON.parse(fs.readFileSync(path.join(site,"data/talie-36-limitless.json"),"utf8")).decks;
ctx.__T36 = t36;
const out = vm.runInContext(fs.readFileSync(process.argv[3],"utf8"), ctx);
console.log(typeof out === "string" ? out : JSON.stringify(out,null,1));
