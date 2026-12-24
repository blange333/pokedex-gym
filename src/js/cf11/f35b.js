/* flow-cf11-35b-start */
/* CardFlow 1.1g – Fala 3.5b: efekty wyzwalane zdarzeniem (on_event) wykonywane przez silnik CardFlow.
   Zdarzenia: evolved (ewolucja Z RĘKI), put_on_bench (zagranie z ręki na Ławkę), damaged (Narzędzie po obrażeniach od ataku rywala; Aktywny).
   Kształty (sh): draw, gust, punk | tutor, stad, accel, dig | tdraw, tfan. Kształt = dokładny wzorzec v2 + ciąg bloków drzewa + zgodność z parserem starego toru (c._S / c._sup / c.e);
   cokolwiek innego (drugi efekt, inny parametr, inne zdarzenie) = brak kompilacji = fallback na stary tor.
   Wykonanie: blok ev_do (engine-glue 3.5b: fxEvGo / fxToolEv); decyzje człowieka i bota = funkcje starego toru (flow nie dodaje heurystyk). */
(function(root){
"use strict";
const isObj=o=>o&&typeof o==="object"&&!Array.isArray(o);
const J=JSON.stringify;
const EVENTS={evolved:"onEvolve",put_on_bench:"onBench",damaged:"onEvent"};
const EK=(o,keys)=>isObj(o)&&Object.keys(o).every(k=>keys.includes(k));
const PLAYED=g=>isObj(g)&&EK(g,["subject","predicate","kind","from"])&&g.subject==="this_pokemon"&&g.predicate==="played_card"&&(g.kind==="Pokémon"||g.kind==="Pokemon")&&g.from==="hand";
const GATE_T=g=>J(g)===J({op:"AND",args:[{subject:"attached_to",predicate:"in_zone",zone:"active"},{subject:"attached_to",predicate:"damaged_by_attack",source:{owner:"opp"}}]});
const ENF=/^Basic \{[A-Z]\} Energy$/;
const strip=e=>{ const o=Object.assign({},e); delete o.i; delete o.sentence; delete o.notes; return o; };
/* wzorce efektów v2 → [sh, ciąg operacji drzewa] */
const PAT={
  draw:{ ev:["evolved"], ops:[["draw"]], m:E=>E.length===1&&EK(E[0],["target","action","n"])&&E[0].target==="own_player"&&E[0].action==="draw"&&Number.isInteger(E[0].n)&&E[0].n>=1 },
  gust:{ ev:["evolved"], ops:[["gust"],["switch_gust"]], m:E=>E.length===1&&J(E[0])===J({target:"opp_bench",scope:"chosen",action:"gust"}) },
  punk:{ ev:["evolved"], ops:[["choose_cards","move_card","did","energy_attach","shuffle_deck"]], m:E=>E.length===3&&
      EK(E[0],["target","action","n","up_to","filter","to"])&&E[0].target==="own_player"&&E[0].action==="search_deck"&&Number.isInteger(E[0].n)&&E[0].up_to===true&&ENF.test(E[0].filter||"")&&E[0].to==="chosen_card"&&
      EK(E[1],["target","players","filter","action","from","if_succeeded"])&&E[1].target==="all_pokemon"&&E[1].players==="own"&&/^[A-Z][a-z]+'s$/.test(E[1].filter||"")&&E[1].action==="energy_attach"&&E[1].from==="chosen_card"&&E[1].if_succeeded===0&&
      J(E[2])===J({target:"own_player",action:"shuffle_deck",who:"own",after:1}) },
  tutor:{ ev:["put_on_bench"], ops:[["choose_cards","reveal","move_card","shuffle_deck"],["choose_cards","move_card","shuffle_deck"]], m:E=>E.length===3&&
      J(E[0])===J({target:"own_player",action:"search_deck",n:1,filter:"Supporter",to:"hand"})&&J(E[1])===J({target:"own_player",action:"reveal",what:"chosen_card",after:0})&&J(E[2])===J({target:"own_player",action:"shuffle_deck",who:"own",after:1}) },
  stad:{ ev:["put_on_bench"], ops:[["discard"]], m:E=>E.length===1&&J(E[0])===J({target:"both_players",action:"discard",what:"stadium"}) },
  accel:{ ev:["put_on_bench"], ops:[["energy_attach"]], m:E=>E.length===1&&EK(E[0],["target","action","from","filter","n","up_to"])&&E[0].target==="this_pokemon"&&E[0].action==="energy_attach"&&E[0].from==="hand"&&ENF.test(E[0].filter||"")&&E[0].n===2&&E[0].up_to===true },
  dig:{ ev:["put_on_bench"], ops:[["choose_cards","move_card","shuffle_deck"]], m:E=>E.length===2&&
      EK(E[0],["target","action","to","filter","n","up_to"])&&E[0].target==="own_player"&&E[0].action==="search_deck"&&E[0].to==="discard"&&ENF.test(E[0].filter||"")&&Number.isInteger(E[0].n)&&E[0].up_to===true&&
      J(E[1])===J({target:"own_player",action:"shuffle_deck",who:"own",after:0}) },
  tdraw:{ ev:["damaged"], ops:[["draw"]], m:E=>E.length===1&&EK(E[0],["target","action","n"])&&E[0].target==="own_player"&&E[0].action==="draw"&&Number.isInteger(E[0].n)&&E[0].n>=1 },
  tfan:{ ev:["damaged"], ops:[["energy_move"]], m:E=>E.length===1&&J(E[0])===J({target:"opp_bench",scope:"chosen",action:"energy_move",from:"attached",n:1}) }
};
/* kształt v2 → {sh,event} | null  (adapter: exec.ok; kompilator: wspólna część) */
function v2Shape(x){
  if(!isObj(x)||!isObj(x.when)||x.when.type!=="on_event") return null;
  const w=x.when, ev=w.event; if(!EVENTS[ev]) return null;
  if(!EK(w,["type","event","who","during","optional"])||w.who!=="own"||(w.during!==undefined&&w.during!=="own_turn")) return null;
  if(x.flip!=null||x.requires!=null||(x.mode&&x.mode!=="if")) return null;
  const tool=x.kind==="tool"; if(!tool&&x.kind!=="ability") return null;
  if(tool!==(ev==="damaged")) return null;
  if(tool){ if(!GATE_T(x.condition)||(x.restrictions||[]).length) return null; }
  else { if(x.condition!=null&&!PLAYED(x.condition)) return null;
    for(const r of x.restrictions||[]) if(!EK(r,["sentence","type","scope","notes"])||r.type!=="once_per_turn"||(r.scope!=="turn"&&r.scope!=="same_name")) return null; }
  if(!Array.isArray(x.effects)) return null;
  const E=x.effects.map(strip);
  for(const sh of Object.keys(PAT)) if(PAT[sh].ev.includes(ev)&&PAT[sh].m(E)) return {sh,event:ev,E};
  return null; }
function evOk(x,kind){ if(API.off) return false; const s=v2Shape(x); return !!s&&(kind===undefined||kind===x.kind); }
/* ---- kompilator ---- */
const flatOps=(eff)=>{ const by={},out={}; for(const n of eff.nodes) by[n.id]=n; for(const e of eff.edges){ if(!by[e.from]||!by[e.to]) return null; (out[e.from+"|"+e.out]=out[e.from+"|"+e.out]||[]).push(e.to); }
  const tr=eff.nodes.find(n=>n.cat==="trigger"); if(!tr) return null; const ops=[], seen=new Set();
  const chain=(from,o)=>{ let cur=(out[from+"|"+o]||[])[0]; while(cur){ if(seen.has(cur)) return false; seen.add(cur); const n=by[cur]; if(n.cat==="raw_unparsed"||n.st==="raw"||n.st==="eng") return false;
      if(n.cat==="if"){ if(n.op==="gate"){ ops.push("gate"); } else ops.push(n.op); if(chain(n.id,"then")===false||chain(n.id,"else")===false) return false; } else ops.push(n.op); cur=(out[n.id+"|flow"]||[])[0]; } return true; };
  if(chain(tr.id,"flow")===false||seen.size!==eff.nodes.length-1) return null; return {ops,tr}; };
const norm=s=>String(s||"").replace(/\s+/g," ").replace(/’/g,"'").trim();
/* zgodność z parserem starego toru: dokładne _S (bez drugiego efektu) i tekst */
function oldOk(c,sh,E,eff){ const S=c&&c._S, txt=norm(c&&(c.c==="T"?c.e:c._sup)), src=norm((eff.sents||[]).map(s=>s.t).join(" ")||eff.srcText);
  if(!S||!txt||txt!==src) return false;
  const keys=Object.keys(S), only=k=>keys.length===1&&keys[0]===k;
  const TL={Fire:"R",Water:"W",Grass:"G",Lightning:"L",Psychic:"P",Fighting:"F",Darkness:"D",Metal:"M",Dragon:"N"}, tf=f=>(f.match(/\{([A-Z])\}/)||[])[1];
  switch(sh){
    case "draw": { const d=S.draw; return only("draw")&&!!d&&J(Object.keys(d).sort())===J(["mode","n","onEvo"])&&d.mode==="add"&&d.onEvo===true&&d.n===E[0].n; }
    case "gust": return keys.length===0&&/when you play this Pokémon from your hand to evolve 1 of your Pokémon(?:, you may use this Ability\.| during your turn, you may) switch in 1 of your opponent's Benched Pokémon to the Active Spot/i.test(c._sup||"");
    case "punk": { const A=S.accel; return only("accel")&&!!A&&A.onEvo===true&&A.from==="deck"&&A.n===E[0].n&&A.n>1&&A.owner===E[1].filter&&!A.cond&&!A.self&&A.types.length===1&&TL[A.types[0]]===tf(E[0].filter); }
    case "tutor": { const t=S.tutor; return only("tutor")&&!!t&&t.onPlay===true&&t.n===1&&J(t.kinds)===J(["Supporter"])&&!t.name&&!t.sec1&&J(Object.keys(t).sort())===J(["kinds","n","name","onPlay","sec1"]); }
    case "stad": return only("snowSink")&&S.snowSink===1;
    case "accel": { const A=S.accel; return only("accel")&&!!A&&A.onPlay===true&&A.self===true&&A.from==="hand"&&!A.cond&&A.n===E[0].n&&A.types.length===1&&TL[A.types[0]]===tf(E[0].filter); }
    case "dig": { const D=S.digE; return only("digE")&&!!D&&D.n===E[0].n&&J(Object.keys(D).sort())===J(["n","type"])&&D.type&&TL[D.type]===tf(E[0].filter); }
    case "tdraw": { const m=/is damaged by an attack from your opponent's Pokémon[^.]*, draw (\d+) cards/i.exec(c.e||""); return keys.length===0&&!!m&&+m[1]===E[0].n&&!/Weakness/i.test(c.e); }
    case "tfan": return keys.length===0&&/move an Energy from the Attacking Pokémon to 1 of your opponent's Benched Pokémon/i.test(c.e||"");
  } return false; }
function compile(prev,c,eff,src){
  if(!eff||(eff.kind!=="ability"&&eff.kind!=="tool")||!Array.isArray(eff.nodes)||!eff.nodes.some(n=>n.cat==="trigger"&&(n.op==="onEvolve"||n.op==="onBench"||n.op==="onEvent"||n.op==="onKO"))) return prev(c,eff,src);
  const bad=why=>({ok:false,why,tree:null,src});
  if(API.off) return bad("rodzaj "+eff.kind+" poza 4C");
  if(!eff.v2||eff.v2stale) return bad("on_event: brak świeżego v2");
  const sh=v2Shape(eff.v2); if(!sh) return bad("on_event: kształt poza torem 3.5b");
  const F=flatOps(eff); if(!F) return bad("on_event: drzewo");
  if(F.tr.op!==EVENTS[sh.event]) return bad("on_event: wyzwalacz "+F.tr.op);
  const got=F.ops.filter(o=>o!=="once_per_turn"&&o!=="gate");
  if(!PAT[sh.sh].ops.some(w=>J(w)===J(got))) return bad("on_event: ciąg bloków "+got.join(",")+" poza wzorcem "+sh.sh);
  if(!oldOk(c,sh.sh,sh.E,eff)) return bad("on_event: stary tor ma inny efekt karty (fallback)");
  return {ok:true,why:"",tree:[{n:{id:"ev1",cat:"effect",op:"ev_do",params:{sh:sh.sh,event:sh.event,i:0},st:"ok"},then:null,else:null}],src,ops:["ev_do"],evt:{sh:sh.sh,event:sh.event}}; }
const API={off:false,evOk,v2Shape,compile,PAT,oldOk};
root.CF11T35B=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
{ const fx35b=fxCompile; fxCompile=function(c,eff,src){ return CF11T35B.compile(fx35b,c,eff,src); }; }   /* 3.5b: on_event (ability/tool) */
/* flow-cf11-35b-end */
