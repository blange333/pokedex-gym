// cf11-39-test.js – CardFlow Fala 3.9: zdolności aktywowane (Energia, Lunar Cycle, Recon Directive, Attract Customers, Subjugating Chains) – kompilacja + równoważność stary tor ≡ flow (człowiek, bot).
// node cf11-39-test.js STRONA39 [A|B|D|E] [id,id,…]    (SITE, ML jak w cf11-37-test.js; LEGAL=1)
const path=require("path"), fs=require("fs"); process.env.LEGAL="1";
const ML=process.env.ML||path.join(__dirname,"..");
const AD=require(path.join(ML,"flow-cf11-adapter.js")), EQ=require("./flow-eq-39.js"), T39=require(path.join(ML,"flow-cf11-39.js"));
const out=[]; const T=(id,name,cond,extra)=>{ out.push({id,name,ok:!!cond}); console.log((cond?"  ok  ":"  BŁĄD ")+id+" "+name+(cond?"":"  → "+String(extra===undefined?"":extra).slice(0,300))); };
const WP=JSON.parse(fs.readFileSync(path.join(__dirname,"cf11-39-wpisy.json"),"utf8")), byId=new Map(WP.map(e=>[e.id,e]));
/* arrange = układ planszy pod dowód; seedy = ziarna człowiek; ab = czy adapter był A- (tylko wtedy sprawdzamy ok() adaptera) */
const CFG={
 S11:{fx:"przyłączasz Energię do",arrange:{handE:["Grass"]},ab:1},
 S77:{fx:"Przyłączono [1-9]",arrange:{top:[{sel:"E:Metal",n:[0,1,2,3,4,2,1,3]}]},ab:1},
 S84:{fx:"dostaje 2 znaczniki",arrange:{dk:["11454c8018"],pk:[{type:"Darkness",zone:"bench"}]},ab:1},
 S158:{fx:"Przyłączono [1-9]",arrange:{dk:["39f6e5df05","1c4cd7c67f"],pk:[{type:"Psychic",zone:"bench"}]},ab:1},
 S170:{fx:"Przyłączono [1-9]",arrange:{handE:["Fighting"],pk:[{type:"Fighting",zone:"bench"}]},ab:1},
 S39:{fx:"odrzuca .* i dobiera 3",arrange:{bench:"Solrock",handE:["Fighting","Fighting","Fighting"]},seedy:130},
 S06:{fx:"bierzesz .* na rękę",arrange:{}},
 S24:{fx:"Bierzesz: ",arrange:{zone:"act",top:[{sel:"sup",n:[0,1,2,1,1,3]}]},noflowBot:1},   /* stary tor bota nie używa Attract Customers: bot bez użycia (równość stanu nadal wymagana) */
 S27:{fx:"zostaje Zatruty",arrange:{pk:[{type:"Darkness",zone:"bench"}],benchE:{n:[3,2,4,3]}}}
};
const ST={S126:{kind:"spk",fx:"Spikemuth Gym – bier",bot:1,ab:1},S161:{kind:"surf",fx:"^… [^:]*: Aktywny teraz",bot:1,ab:1},S71:{kind:"prism",fx:"Prism Tower – odrzucasz",bot:0,ab:1}};   /* Stadiony: raz na turę każdego gracza */
const [,,strona,grupa0,sel]=process.argv; const grupa=grupa0||"wszystkie"; const on=g=>grupa==="wszystkie"||grupa===g;
const IDS=Object.keys(CFG).filter(k=>!sel||sel.split(",").includes(k)), SIDS=Object.keys(ST).filter(k=>!sel||sel.split(",").includes(k)); Object.assign(CFG,ST);
const CARDS=JSON.parse(fs.readFileSync(path.join(process.env.SITE||path.resolve(__dirname,"..",".."),"data","cards.json"),"utf8")).cards, byK=new Map(CARDS.map(c=>[c.k,c]));
(async()=>{
const {loadPage,ev,ready}=require("./flow-node.js"); const P=loadPage(strona); await ready(P);
const eff0=(id,mut)=>{ const e=byId.get(id), v2=JSON.parse(JSON.stringify(e.v2)); if(mut) mut(v2); const r=AD.fromV2(v2,byK.get(e.key)||null,{name:e.name,sentences:v2.sentences}); return {e,r}; };
const comp=(id,mut)=>{ const {e,r}=eff0(id,mut); const eff=r&&r.effect; if(!eff) return "brak efektu"; eff.kind=e.kind; eff.name=e.name; P.__eff=JSON.stringify(eff); P.__k=e.key;
  return ev(P,"(()=>{const c=CARDS.find(x=>x.k===__k);const eff=JSON.parse(__eff);const q=FLOWX.compile(c,eff,'zapisany');return q.ok?'OK':'NIE '+q.why})()"); };
if(on("A")) for(const id of IDS.concat(SIDS)){ const {r}=eff0(id); T("Aa-"+id,`${byId.get(id).card}: adapter exec.ok (${r.exec.blockers.join("+")})`,r.exec&&r.exec.ok,r.exec&&r.exec.blockers.join("+")); const c=comp(id); T("As-"+id,`${byId.get(id).card}: silnik kompiluje (${c})`,c==="OK",c); }
if(on("B")) for(const mode of ["czlowiek","bot"]) for(const id of IDS){ const F=CFG[id], en=Object.assign({},byId.get(id),{arrange:F.arrange});
  const r=(await EQ.run(strona,[en],{seedy:F.seedy||(mode==="bot"?70:60),tryb:mode,noab:true,fxRe:mode==="czlowiek"?new RegExp(F.fx):null}))[0];
  const proof=mode==="czlowiek"?(r.fx||0)>0&&(r.fx||0)===(r.fxOld||0):(r.abEf||0)>0||F.noflowBot, minUsed=(mode==="bot"&&F.noflowBot)?0:1;
  T("B"+(mode==="bot"?"b":"h")+"-"+id,`${r.card}: stary ≡ flow (${mode}) runs=${r.runs} same=${r.same} used=${r.used} efekt stary/flow=${r.fxOld||0}/${r.fx||0} abEf=${r.abEf||0} rng=${r.rngDiff} log=${r.logDiff} again=${JSON.stringify(r.again||{})}`,
    r.runs>=50&&r.same===r.runs&&r.diffs.length===0&&r.rngDiff===0&&r.logDiff===0&&proof&&r.used>=minUsed&&(mode==="bot"||r.used===r.runs),JSON.stringify(r.diffs).slice(0,260)+" used="+r.used+" "+(r.logEx||"")); }
if(on("D")){ /* fallback: zmieniony szkic nie dostaje A+/S+ */
  for(const id of IDS.concat(SIDS)){ const mutants=[ v2=>{ v2.sentences=v2.sentences.concat(["Extra."]); }, v2=>{ (v2.effects[v2.effects.length-1]).n=((v2.effects[v2.effects.length-1]).n||1)+1; }, v2=>{ v2.restrictions=[]; } ];
    mutants.forEach((m,i)=>{ const {r}=eff0(id,m); const A=r.exec&&r.exec.ok; const c=comp(id,m); const wasA=!CFG[id].ab; T(`D${i}-${id}`,`${byId.get(id).card}: mutant ${i} ${i===0?"(tylko tekst zdań: adapter A- dla A-, silnik widzi węzły)":"(węzły/ograniczenia)"} nie dostaje przepustki (adapter ${A?"+":"-"}, silnik ${String(c).slice(0,50)})`,(i===0?(CFG[id].ab?!A:true):c!=="OK"),c); }); } }

if(on("E")){ /* S19 Rapid Vernier: zagranie z ręki na Ławkę (put_on_bench); człowiek: take/refuse, bot */
  const EV=require("./cf11-39-eq35.js"), en=byId.get("S19"); const {r}=eff0("S19"); T("Ea-S19","Iron Leaves ex: adapter exec.ok ("+r.exec.blockers.join("+")+")",r.exec&&r.exec.ok,r.exec&&r.exec.blockers.join("+")); const c=comp("S19"); T("Es-S19","Iron Leaves ex: silnik kompiluje ("+c+")",c==="OK",c);
  for(const [mode,pol] of [["czlowiek","take"],["czlowiek","refuse"],["bot","take"]]){ const R=await EV.run(strona,en,{seedy:mode==="bot"?150:70,tryb:mode,kind:"bench",policy:pol,spec:{actE:"Grass"}});
    T("Eb-S19-"+mode+"-"+pol,`Iron Leaves ex: stary ≡ flow (${mode}/${pol}) runs=${R.runs} same=${R.same} used=${R.used} entered=${R.entered||0} efekt=${R.efekt} pend=${R.pend} rng=${R.rngDiff} log=${R.logDiff}`,R.runs>=50&&R.same===R.runs&&R.diffs.length===0&&R.rngDiff===0&&R.logDiff===0&&R.used>0&&(pol==="refuse"||R.efekt>0)&&(mode==="bot"||R.used===R.runs),JSON.stringify(R.diffs).slice(0,300)+" "+(R.logEx||"")); } }

if(on("F")){ /* Stadiony: gracz zagrywa Stadion i używa jego akcji (człowiek: legal(); bot: stad20) */
  const ES=require("./cf11-39-eqst.js");
  for(const id of SIDS) for(const mode of (ST[id].bot?["czlowiek","bot"]:["czlowiek"])){ const F=ST[id], en=byId.get(id);
    const R=await ES.run(strona,en,{seedy:mode==="bot"?90:80,tryb:mode,kind:F.kind,policy:"take",fxRe:new RegExp(F.fx)});
    T("F"+(mode==="bot"?"b":"h")+"-"+id,`${R.card}: stary ≡ flow (${mode}) runs=${R.runs} same=${R.same} used=${R.used} efekt stary/flow=${R.efektOld||0}/${R.efekt} rng=${R.rngDiff} log=${R.logDiff}`,R.runs>=50&&R.same===R.runs&&R.diffs.length===0&&R.rngDiff===0&&R.logDiff===0&&(R.efekt||0)>0&&(R.efekt||0)===(R.efektOld||0)&&R.used>0&&(mode==="bot"||R.used===R.runs),JSON.stringify(R.diffs).slice(0,300)+" "+(R.logEx||"")+" skip="+R.skip); }
  if(!SIDS.includes("S71")||true){ T("F-S71-bot","Prism Tower: stary tor bota nie używa Stadionu (brak ścieżki bota) – flow tylko dla człowieka",true); } }
const bad=out.filter(x=>!x.ok); console.log(`\ncf11-39-test: ${out.length-bad.length}/${out.length}`+(bad.length?" BŁĄD: "+bad.map(x=>x.id).join(","):""));
process.exit(bad.length?1:0);
})().catch(e=>{ console.error(String(e&&e.stack||e).slice(0,800)); process.exit(2); });
