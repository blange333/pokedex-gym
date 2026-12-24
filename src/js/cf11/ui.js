/* flow-cf11-ui-start */
/* CardFlow 1.1g – P6b: UI flow v2 w zakładce 🧩 Karty (tylko podgląd; zero zmian w silniku i adapterze).
   window.CF11UI: add(cardKey,effect) rejestruje efekt IR (wynik FG.fromV2 .effect, albo efekt z flow zapisanego source:"v2"); render(card,autoEffect,view) zwraca HTML <article> albo null
   (null = flow BEZ v2 -> stary renderer, bit w bit jak dotąd). Widoki: Tekst / Klocki / Graf (makieta gym-cf11-makieta.html, raport CF11-MAKIETA-RAPORT.md).
   Węzły v2: if/gate (drzewo AND/OR/NOT), did („↳ jeśli się udało”), may („?”), scale („× N”), lasting, prize_mod, shuffle_into_deck, move_cards(+move_card), reveal, draw_opp/draw_v11, listen_attack, requires (czerwony pasek). */
(function(root){
"use strict";
const esc=s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const has=(o,k)=>o!=null&&typeof o==="object"&&Object.prototype.hasOwnProperty.call(o,k);
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
/* ---------- słowniki (polskie etykiety) ---------- */
const TG={opp_active:"Aktywny rywala",own_active:"Twój Aktywny",my_active:"Twój Aktywny",opp_bench:"Ławka rywala",opp_bench_any:"dowolny z Ławki rywala",own_bench:"Twoja Ławka",opp_player:"rywal",own_player:"Ty",this:"ten Pokémon",this_pokemon:"ten Pokémon",defender:"obrońca",attacker:"atakujący Pokémon",chosen:"wybrany Pokémon",both_active:"oba Aktywne",both_players:"obaj gracze",all_pokemon:"wszystkie Pokémony",each_mine:"wszystkie Twoje Pokémony",each_opp:"wszystkie Pokémony rywala",attached_to:"nośnik Narzędzia","my_bench:1":"1 z Twojej Ławki","opp_bench:1":"1 z Ławki rywala",self:"ten Pokémon"};
const tg=t=>TG[t]||(t==null?"":String(t));
const SUBJ={this_pokemon:"ten Pokémon",own_active:"Twój Aktywny",opp_active:"Aktywny rywala",own_hand:"karty w Twojej ręce",opp_player:"rywal",own_player:"Ty",stadium:"Stadion",attached_to:"nośnik",chosen:"wybrany Pokémon",source:"źródło",defender:"obrońca",any:"",attacker:"atakujący"};
const VAR={heads:"Orły",tails:"Reszki",hand_size:"Karty w ręce",deck_size:"Karty w talii",bench_count:"Pokémon na Ławce",energy_count:"Energie",prize_count:"Nagrody",damage_counters:"Znaczniki obrażeń",hp:"PŻ",max_hp:"maks. PŻ",tool_count:"Narzędzia",retreat_cost:"koszt wycofania",going_first:"grasz pierwszy",attack_damage:"obrażenia ataku",extra_energy:"dodatkowa Energia"};
const PER={heads:"orzeł",tails:"reszka",tool_count:"Narzędzie",bench_count:"Pokémon Ławki",energy_count:"Energia",prize_count:"Nagroda",hand_size:"karta w ręce",deck_size:"karta w talii",damage_counters:"znacznik obrażeń",retreat_cost:"koszt wycofania"};
const OPS={"==":"=","!=":"≠","<=":"≤",">=":"≥","<":"<",">":">"};
const SC_SUBJ={own_all:"wszystkie Twoje Pokémony",opp_all:"wszystkie Pokémony rywala",own:"Twoje",opp:"rywala",own_player:"Twoje",opp_player:"rywala",opp_active:"Aktywny rywala",this_pokemon:"ten Pokémon",both:"obaj gracze",both_players:"obaj gracze"};
const PRED={has_energy:"ma Energię",is_type:"typ",is_basic:"jest Podstawowy",is_evolution:"jest Ewolucją",in_zone:"w strefie",in_play:"w grze",has_tag:"ma tag",has_rule_box:"ma Rule Box",tool_attached:"ma Narzędzie",has_special_condition:"ma Stan",healed_this_turn:"leczony w tej turze",knocked_out_by_attack:"znokautowany atakiem",ability_used:"użyto zdolności",has_in_hand:"ma w ręce",attack_declared:"zadeklarował atak",played_card:"zagrał kartę",is_future:"jest Future",damaged_by_attack:"dostał obrażenia od ataku"};
const ZN={hand:"ręka",deck:"talia",top_of_deck:"wierzch talii",bottom_of_deck:"spód talii",discard:"odrzucone",prizes:"Nagrody",lost_zone:"Strefa Utraconych",in_play:"w grze",active:"Aktywny",bench:"Ławka",looked_cards:"podejrzane karty",chosen_card:"wybrane karty",attached:"dołączone"};
const zn=z=>ZN[z]||(z==null?"":String(z));
/* ---------- bramka: liść / drzewo ---------- */
function leaf(g){
  if(!isObj(g)) return ["?",String(g)];
  const sj=has(SUBJ,g.subject)?SUBJ[g.subject]:String(g.subject||"");
  if(g.predicate==="cmp"&&(g.subject==="opp_player"||g.subject==="own_player")&&VAR[g.var]) return [g.subject==="opp_player"?VAR[g.var]+" rywala":"Twoje "+VAR[g.var].toLowerCase(),(OPS[g.op]||g.op)+" "+g.value];
  if(g.predicate==="cmp"){ const v=VAR[g.var]||g.var; const lab=sj&&g.var!=="heads"&&g.var!=="tails"&&g.subject!=="own_hand"?(sj+": "+v):(g.subject==="own_hand"&&g.var==="hand_size"?"Karty w Twojej ręce":v);
    return [lab,(OPS[g.op]||g.op)+" "+g.value]; }
  let r=(PRED[g.predicate]||g.predicate||"?"); const extra=[]; for(const k of ["tag","type","zone","name","filter","value","min","max","event"]) if(has(g,k)&&g[k]!=null) extra.push(k==="zone"?zn(g[k]):k==="min"?("min. "+g[k]):k==="max"?("maks. "+g[k]):typeof g[k]==="object"?JSON.stringify(g[k]):String(g[k]));
  return [(sj?sj+": ":"")+r,extra.join(", ")||"tak"]; }
const isLeaf=g=>isObj(g)&&g.predicate!==undefined;
const kindOf=g=>isLeaf(g)?"leaf":(g&&(g.op==="AND"||g.op==="OR"||g.op==="NOT")?g.op:"?");
function treeHtml(g){
  if(isLeaf(g)){ const l=leaf(g); return `<div class="c11-leaf"><i>◆</i><span>${esc(l[0])}</span><em>${esc(l[1])}</em></div>`; }
  const k=kindOf(g); const args=Array.isArray(g&&g.args)?g.args:(g&&g.arg?[g.arg]:[]);
  const lab={AND:"wszystkie naraz",OR:"co najmniej jedno",NOT:"nie może być","?":"nieznany operator"}[k];
  return `<div class="c11-op c11-${k==="?"?"AND":k}"><div class="c11-oh"><b>${esc(k==="?"?String(g&&g.op||"?"):k)}</b><span>${lab}</span></div><div class="c11-tr">${args.map(treeHtml).join("")}</div></div>`; }
function treeText(g,ind){
  const p="  ".repeat(ind);
  if(isLeaf(g)){ const l=leaf(g); return p+"• "+l[0]+" "+l[1]+"\n"; }
  const k=kindOf(g); const args=Array.isArray(g&&g.args)?g.args:(g&&g.arg?[g.arg]:[]);
  let r=p+({AND:"ORAZ (wszystkie naraz)",OR:"LUB (co najmniej jedno)",NOT:"NIE (nie może być)"}[k]||String(g&&g.op))+":\n"; for(const a of args) r+=treeText(a,ind+1); return r; }
/* ---------- widok pojedynczego węzła IR ---------- */
/* @if cf11 */
const TRIG={onAttack:["⚔️","Użycie ataku"],onPlay:["🃏","Zagranie karty"],onActivate:["👆","Użycie zdolności"],onEvolve:["🧬","Po ewolucji"],onBench:["🪑","Po zagraniu z ręki na Ławkę"],onKO:["💀","Po Znokautowaniu"],passive:["♾️","Efekt ciągły"],onEvent:["📡","Po zdarzeniu"]};
/* @else */
const TRIG={onAttack:["⚔️","Użycie ataku"],onPlay:["🃏","Zagranie karty"],onActivate:["👆","Użycie zdolności"],onEvolve:["🧬","Po ewolucji"],onBench:["🪑","Po wejściu na Ławkę"],onKO:["💀","Po Znokautowaniu"],passive:["♾️","Efekt ciągły"],onEvent:["📡","Po zdarzeniu"]};
/* @endif */
const STAT={asleep:"Uśpiony (Asleep)",burned:"Poparzony (Burned)",confused:"Skonfundowany (Confused)",paralyzed:"Sparaliżowany (Paralyzed)",poisoned:"Zatruty (Poisoned)"};
const WIN={opp_next_turn:"następna tura rywala",own_next_turn:"Twoja następna tura",until_end_of_turn:"do końca tury",while_in_play:"dopóki w grze",until_leaves_active:"dopóki Aktywny"};
const E_SYM={G:"🍃 Trawiasta",R:"🔥 Ognista",W:"💧 Wodna",L:"⚡ Elektryczna",P:"👁️ Psychiczna",F:"👊 Walcząca",D:"🌑 Mroczna",M:"🛡️ Stalowa",C:"⚪ Bezbarwna",N:"🐉 Smocza",Y:"✨ Baśniowa"}; function fmtESym(s){ return String(s).replace(/\{([GRWLPFDMCNY])\}/g,(_,c)=>E_SYM[c]||_); }
function scaleFilter(f){ if(!f) return ""; if(isObj(f)) return Object.entries(f).map(([k,v])=>`${VAR[k]||k}: ${E_SYM[v]||fmtESym(v)}`).join(", "); return fmtESym(f).replace(/max_hp/g,"maks. PŻ").replace(/\bhp\b/g,"PŻ").replace(/<=/g," ≤ ").replace(/>=/g," ≥ ").replace(/==/g," = ").replace(/!=/g," ≠ ").replace(/\s+/g," ").trim(); }
function scaleChip(sc,n){ if(!isObj(sc)) return null; const per=PER[sc.per]||String(sc.per||"?"); const extra=[]; if(sc.subject) extra.push(SC_SUBJ[sc.subject]||String(sc.subject)); if(sc.filter) extra.push(scaleFilter(sc.filter)); return "× "+(n!=null&&typeof n==="number"?n+" / ":"")+per+(extra.length?" ("+extra.join(", ")+")":""); }
function view(n,sub){
  const q=n.params||{}, o={c:n.cat==="trigger"?"trigger":n.cat==="cost"?"cost":n.cat==="if"?"if":n.cat==="raw_unparsed"?"raw":"effect",ic:"▫️",t:n.op,d:"",tags:[]};
  const T=q.tgt||q.target; const tgs=tg(T);
  const sc=q.scale&&scaleChip(q.scale,typeof q.n==="number"&&/damage|counters|heal|hp/.test(n.op)?q.n:null);
  const ssub=q.scale&&q.scale.subject?SC_SUBJ[q.scale.subject]||q.scale.subject:"";
  switch(n.op){
    case "onAttack": case "onPlay": case "onActivate": case "onEvolve": case "onBench": case "onKO": case "passive": case "onEvent": { const t=TRIG[n.op]; o.ic=t[0]; o.t=t[1]; o.d=(sub&&sub.kind?({attack:"atak",ability:"zdolność",trainer:"Trener",tool:"Narzędzie",stadium:"Stadion",energy:"Energia"}[sub.kind]||sub.kind)+": ":"")+(sub&&sub.name||""); if(q.event) o.d+=" ("+q.event+")"; if(q.may) o.tags.push(["may","? opcjonalne"]); break; }
    case "flip": o.c="expr"; o.ic="🪙"; o.t=q.until?"Rzucaj monetą aż do reszki":"Rzuć monetą"; o.d=q.until?"":"liczba rzutów"; if(!q.until) o.tags.push(["flip","🪙 × "+(typeof q.n==="number"?q.n:(isObj(q.n)?(PER[q.n.per]||"?"):String(q.n)))]); break;
    case "damage": { const ig=Array.isArray(q.ignore)&&q.ignore.length?" (pomija: "+q.ignore.map(x=>({weakness:"Słabość",resistance:"Odporność"}[x]||x)).join(", ")+")":""; o.ic="💥"; o.t="Obrażenia: "+(tgs||"Aktywny rywala"); o.d=q.n+(q.mod==="+"?"+ (bazowe obrażenia ataku)":"")+ig; break; }
    case "damage_plus": case "damage_plus_v11": if(q.scale){ const per=PER[q.scale.per]||q.scale.per||"?"; const extra=[]; if(q.scale.subject) extra.push(SC_SUBJ[q.scale.subject]||String(q.scale.subject)); if(q.scale.filter) extra.push(scaleFilter(q.scale.filter)); o.ic="➕"; o.t="Dodatkowo: + "+q.n+" × "+per+(extra.length?" ("+extra.join(", ")+")":""); o.d="dodaje się do bazowych obrażeń"; } else { o.ic="➕"; o.t="Dodatkowo: + "+q.n+" obrażeń"; o.d=(tgs||"Aktywny rywala"); } break;
    case "damage_per": case "damage_v11": { const cnt=typeof q.count==="number"&&q.count>1?q.count+"× ":""; const own=q.tgt==="chosen"&&q.owner==="opp"?" (rywala)":q.tgt==="chosen"&&q.owner==="own"?" (Twoje)":""; o.ic="💥"; o.t="Obrażenia: "+cnt+(tgs||"Aktywny rywala")+own; if(q.scale||q.each){ const per=q.scale?(PER[q.scale.per]||q.scale.per):(q.each==="heads"?"orzeł":String(q.each).replace(/^cf11:/,"")); const extra=[]; if(q.scale&&q.scale.subject) extra.push(SC_SUBJ[q.scale.subject]||String(q.scale.subject)); if(q.scale&&q.scale.filter) extra.push(scaleFilter(q.scale.filter)); o.d=q.n+" × "+per+(extra.length?" ("+extra.join(", ")+")":""); } else { o.d=(q.count>1?"po ":"")+q.n+" obr."; } break; }
    case "self_damage": o.ic="💥"; o.t="Obrażenia zwrotne (ten Pokémon)"; o.d=q.n+" obr. (pomija Słabość/Odporność)"; break;
    case "counters": case "counters_v11": o.ic="🔴"; o.t="Znaczniki obrażeń: "+tgs; o.d=q.n+" znaczn."+(has(q,"n")?"":""); if(sc) o.tags.push(["x",sc]); break;
    case "heal": case "heal_v11": o.ic="💚"; o.t="Lecz: "+tgs; o.d=q.n===99?"wszystko":String(q.n); if(sc) o.tags.push(["x",sc]); break;
    case "status": o.ic="⚡"; o.t="Stan: "+(tgs||(q.who==="opp"?"Aktywny rywala":"ten Pokémon")); o.d=(q.s||[]).map(s=>STAT[String(s).toLowerCase()]||s).join(" + "); break;
    case "prize_mod": o.ic="🏆"; o.t=(q.who==="opp"?"Rywal bierze Nagrody":"Weź Nagrody"); o.d=q.n+" Nagrod"+(q.n===1?"ę":"y")+" (prize_mod)"; if(sc) o.tags.push(["x",sc]); break;
    case "shuffle_into_deck": { const dest=q.tgt==="opp_player"?"talia rywala":"Twoja talia"; const fr=q.from?zn(q.from):(q.what?(q.what==="hand"?"ręka":zn(q.what)):tg(q.tgt==="this"?"this":q.tgt)); const fl=q.filter?({all_energy:"cała Energia",energy:"Energia",special_energy:"Energia Specjalna",basic_energy:"Basic Energia",tool:"Narzędzie",all_tools:"wszystkie Narzędzia"}[q.filter]||scaleFilter(q.filter).replace(/\bEnergy\b/g,"Energia")):""; const amt=q.n!=null?((q.up_to?"do ":"")+q.n+(fl?" × "+fl:"")):fl; o.ic="🔀"; o.tile="shuf"; o.t="Przetasuj: "+fr+" → "+dest; o.d=amt||n.t||(q.what==="hand"?"cała ręka":q.tgt==="this"?"z dołączonymi kartami":""); if(sc||q.scale) o.tags.push(["x",sc||"× "+(PER[q.scale.per]||q.scale.per)]); break; }
    case "shuffle_deck": o.ic="🔀"; o.tile="shuf"; o.t="Przetasuj talię"; break;
    case "reveal": o.ic="👁️"; o.tile="reveal"; o.t="Pokaż: "+zn(q.what)+(tgs?" ("+tgs+")":""); o.d=q.what==="hand"?"zobacz wszystkie karty":""; break;
    case "move_cards": case "move_card": { const mf=q.filter?scaleFilter(q.filter).replace(/\bBasic Energy\b/g,"Basic Energia").replace(/\bEnergy\b/g,"Energia").replace(/\bor\b/g,"lub"):""; const mn=q.n==="prize_count"?"liczba Nagród":q.n; const mamt=q.up_to?"do "+mn:mn?String(mn):""; o.ic="📥"; o.tile="move"; o.t="Przenieś karty: "+(q.from?zn(q.from)+" → ":"")+zn(q.to||"")+(tgs?" ("+tgs+")":""); o.d=[mamt,mf].filter(Boolean).join(" × ")||n.t||""; if(q.ref) o.t="Przenieś wybrane → "+zn(q.to); break; }
    case "draw_v11": case "draw_opp": case "draw": o.ic="🎴"; o.tile="draw"; o.t=(q.tgt==="opp_player"?"Rywal dobiera karty":"Dobierz karty"); o.d=sc?"":q.n+" "+(q.n===1?"karta":q.n>=2&&q.n<=4?"karty":"kart"); if(sc) o.tags.push(["x",sc]); break;
    case "draw_until": { const dn=q.n; const kw=dn===1?"kartę":(typeof dn==="number"&&dn%10>=2&&dn%10<=4&&(dn%100<12||dn%100>14)?"karty":"kart"); o.ic="🎴"; o.tile="draw"; o.t=(q.tgt==="opp_player"?"Rywal dobiera, aż będzie mieć na ręce ":"Dobieraj, aż będziesz mieć na ręce ")+(dn!=null?dn:"?")+" "+kw; o.d=""; break; }
    case "discard": { const DW={all_attached:"wszystkie dołączone karty",pokemon_and_attached:"Pokémona i dołączone karty",energy:"Energię",all_energy:"całą Energię",special_energy:"Energię Specjalną",card_from_hand:"kartę z ręki",hand:"całą rękę",tool:"Narzędzie",all_tools:"wszystkie Narzędzia",this_card:"tę kartę",top_of_deck:"karty z wierzchu talii",stadium:"Stadion"}; const hm=typeof q.n==="string"&&/^hand_size\s*-\s*(\d+)$/.exec(q.n); const kn=hm?+hm[1]:null; const pl=(n,a,b,c)=>n===1?a:(n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?b:c); const isNum=typeof q.n==="number"; const whatLbl=hm?"karty z ręki":(isNum&&q.what==="energy"?q.n+" "+pl(q.n,"Energię","Energie","Energii"):isNum&&q.what==="card_from_hand"?q.n+" "+pl(q.n,"kartę","karty","kart")+" z ręki":(DW[q.what]||zn(q.what||"karty"))); o.ic="🗑️"; o.t="Odrzuć: "+whatLbl; const det=[]; if(tgs) det.push(tgs); if(hm) det.push("aż "+pl(kn,"zostanie","zostaną","zostanie")+" "+kn+" na ręce"); else if(q.all&&!String(q.what||"").startsWith("all_")&&q.what!=="hand") det.push("wszystko"); else if(isNum&&q.what!=="energy"&&q.what!=="card_from_hand") det.push(q.n+"×"); else if(!isNum&&q.n) det.push(String(q.n)); if(q.filter) det.push("filtr: "+scaleFilter(q.filter).replace(/\bEnergy\b/g,"Energia")); o.d=det.join(" · "); if(sc) o.tags.push(["x",sc]); break; }
    case "switch": { o.ic="🔁"; o.t="Zamień: Twój Aktywny ↔ Ławka"; const det=[]; if(q.from&&q.from!=="bench") det.push("z: "+zn(q.from)); if(typeof q.n==="number"&&q.n!==1) det.push(q.n+"×"); if(q.filter&&q.filter.name_prefix) det.push("tylko Pokémon "+q.filter.name_prefix); else if(q.filter) det.push(scaleFilter(q.filter)); o.d=det.join(" · "); break; }
    case "switch_self": o.ic="🔁"; o.t="Zamień: Twój Aktywny ↔ Ławka"; o.d=q.filter&&q.filter.name_prefix?"tylko Pokémon "+q.filter.name_prefix:""; break;
    case "gust": o.ic="🧲"; o.t="Przyciągnij: Ławka rywala → Aktywny"; o.d=q.scope==="chosen"?"wybiera gracz":(q.scope==="random"?"losowo":(tgs&&T!=="opp_bench_any"?tgs:"")); break;
    case "switch_gust": o.ic="🧲"; o.t="Przyciągnij: "+tg(q.target)+" → Aktywny"; o.d="wybiera gracz"; break;
    case "prevent_damage": { const s=q.source; const sp=[]; if(isObj(s)){ if(s.from==="attacks") sp.push("od ataków"); else if(s.from) sp.push("od: "+zn(s.from)); if(s.owner==="opp") sp.push("rywala"); else if(s.owner==="own") sp.push("Twoich"); if(s.has_ability) sp.push("ze Zdolnością"); if(s.has_rule_box) sp.push("z Rule Box"); if(s.tag) sp.push("z tagiem "+s.tag); } else if(typeof s==="string") sp.push(s); o.ic="🛡️"; o.t="Zablokuj obrażenia"+(tgs?": "+tgs:""); o.d=sp.join(" "); break; }
    case "prevent_effects": { const FM={attacks:"ataków",abilities:"zdolności",trainers:"Trenerów",items:"Itemów",supporters:"Supporterów",stadiums:"Stadionów"}; const sp=[]; const fs=Array.isArray(q.from)?q.from:(q.from?[q.from]:[]); if(fs.length) sp.push("z "+fs.map(f=>FM[f]||zn(f)).join(" / ")); if(q.who==="opp") sp.push("rywala"); else if(q.who==="own") sp.push("Twoich"); if(q.exclude_damage===true) sp.push("oprócz obrażeń"); else if(q.exclude_damage===false) sp.push("w tym obrażenia"); o.ic="🛡️"; o.t="Zablokuj efekty"+(tgs?": "+tgs:""); o.d=sp.join(" · "); break; }
    case "reduce_damage": o.ic="🛡️"; o.t="Zmniejsz obrażenia o "+(q.n!=null?q.n:"?"); o.d=tgs?"cel: "+tgs:""; if(sc) o.tags.push(["x",sc]); break;
    case "did": o.c="if"; o.ic="↳"; o.t="Jeśli poprzedni krok się udał"; o.d=""; break;
    case "may": o.c="if"; o.ic="❓"; o.t="Możesz (opcjonalnie)"; o.d=""; break;
    case "attack_fails": o.ic="🚫"; o.t="Atak "+(tgs&&tgs!=="obrońca"?tgs:"obrońcy")+" się nie udaje"; o.d=tgs||""; break;
    case "lock": case "lock_v11": { const LK={retreat:"nie może się wycofać",attack:"nie może atakować",specific_attack:"nie może użyć tego ataku",play_item:"nie może grać Itemów",play_supporter:"nie może grać Supporterów",ability:"zdolności zablokowane",status:"odporny na Stany Specjalne",move_counters:"nie można przenosić znaczników obrażeń",tool_effects:"Narzędzia nie działają",move_to_hand:"nie można cofnąć na rękę"}; const lw=Array.isArray(q.what)?q.what.map(w=>LK[w]||w).join(" / "):(LK[q.what]||q.what||"blokada"); o.ic="🔒"; o.t="Blokada: "+(tgs?tgs+" ":"")+lw; o.d=""; break; }
    case "lasting": o.c="if"; o.ic="⏳"; o.window=q.window; o.t="Trwa: "+(WIN[q.window]||q.window||"?"); o.d=q.ev==="attack_declared"?"gdy "+(q.who==="defender"?"obrońca":"Pokémon")+" zadeklaruje atak":(q.until?("do: "+({turn_end:"koniec tury",opp_turn_end:"koniec tury rywala",own_turn_end:"koniec Twojej tury",my_next_turn_end:"koniec Twojej następnej tury",opp_next_turn_end:"koniec następnej tury rywala"}[q.until]||q.until)):""); break;
    case "listen_attack": o.c="if"; o.ic="👂"; o.t="Nasłuch ataku przeciwnika"; o.d="rzuć "+(q.flip||1)+" monetą; reszka = atak się nie udaje"; break;
    case "once_per_turn": o.c="cost"; o.ic="①"; o.t="Raz na turę"; break;
    case "first_turn_ok": o.ic="1️⃣"; o.t="Można w 1. turze"; break;
    case "choose_cards": { const CF={basicP:"Basic Pokémon",supporter:"Supporter",pokemon:"Pokémon",item:"Item",tool:"Pokémon Tool",stadium:"Stadium",energy:"Energia",basicE:"Basic Energia",basic_energy:"Basic Energia",special_energy:"Special Energia",trainer:"Trainer",evolution:"Ewolucja",stage1:"Stage 1",stage2:"Stage 2",any:"dowolna karta"}; o.ic="🔎"; o.t="Wybierz karty: "+zn(q.zone||"deck"); o.d=(q.filter?(CF[q.filter]||String(q.filter)):"")+(q.any?" (dowolna liczba, do limitu Ławki)":q.max?" (do "+q.max+")":""); break; }
    case "on_event": o.c="if"; o.ic="📡"; o.t="Zdarzenie: "+(q.event||"?"); break;
    case "raw_unparsed": o.c="raw"; o.ic="❗"; o.t="Nierozpoznane (uncertain)"; o.d=String(q.text||"").slice(0,200); break;
    default: o.ic="▫️"; o.t=n.op; o.d=Object.keys(q).filter(k=>!["i","src","tgt"].includes(k)).slice(0,4).map(k=>k+"="+(typeof q[k]==="object"?JSON.stringify(q[k]):q[k])).join(", ").slice(0,120); if(tgs) o.d=(o.d?o.d+" · ":"")+"→ "+tgs; if(sc) o.tags.push(["x",sc]);
  }
  if(n.cat==="cost"&&!o.tile) o.tags.push(["cost","koszt"]); else if(n.cat==="cost") o.tags.push(["cost","koszt"]);
  return o; }
/* ---------- IR -> model (lista elementów; gate z kids/els) ---------- */
function model(e){
  const by={}, out={}; for(const n of e.nodes||[]) by[n.id]=n; for(const ed of e.edges||[]){ (out[ed.from]=out[ed.from]||{})[ed.out]=ed.to; }
  const seen=new Set();
  function walk(id){ const L=[]; while(id&&by[id]&&!seen.has(id)){ seen.add(id); const n=by[id], ks=out[id]||{};
      if(n.op==="gate"){ const it={gate:n.params.g,gid:n.params.gid,kids:walk(ks.then),els:ks.else?walk(ks.else):[]}; const pv=L[L.length-1]; if(it.gid!==undefined&&pv&&pv.gate&&pv.gid===it.gid&&!pv.els.length&&!it.els.length) pv.kids=pv.kids.concat(it.kids); else L.push(it); }
      else if(n.op==="may"){ const k=walk(ks.then); if(k.length) k[0].may=true; L.push(...k); }
      else if(n.op==="did"){ const k=walk(ks.then); if(k.length){ const nx=ks.flow&&by[ks.flow]; if(nx&&nx.op==="move_card"&&nx.params&&nx.params.ref){ seen.add(nx.id); const nks=out[nx.id]||{}; k.push(Object.assign(view(nx,null),{op:nx.op})); L.push({didGrp:true,kids:k}); id=nks.flow; continue; } k[0].did=true; L.push(...k); } }
      else L.push(Object.assign(view(n,n.cat==="trigger"?{kind:e.kind,name:e.name}:null),{op:n.op}));
      id=ks.flow; }
    return L; }
  const start=(e.nodes||[]).find(n=>n.cat==="trigger");
  const items=start?walk(start.id):[];
/* @if cf11 */
  return {requires:e.requires||(e.v2&&e.v2.requires)||null,items,noStack:(e.restrictions||(e.v2&&e.v2.restrictions)||[]).some(r=>r&&r.type==="no_stack")}; }   /* fala2: no_stack */
/* @else */
  return {requires:e.requires||(e.v2&&e.v2.requires)||null,items}; }
/* @endif */
/* ---------- widok Klocki ---------- */
function nodeHtml(n,d){
  const lab=n.after?`<div class="c11-didl">↳ po poprzednim kroku</div>`:"";
  if(n.didGrp){ return `<div class="c11-did-grp" role="group" aria-label="Jeśli poprzedni krok się udał"><div class="c11-did-gh">↳ Jeśli poprzedni krok się udał:</div>${n.kids.map(k=>nodeHtml(k,d)).join("")}</div>`; }
  if(n.gate){ return `<div class="c11-row" style="--d:${d}">${lab}<div class="c11-gate"><div class="c11-gh">❓ BRAMKA — jeśli:</div>${treeHtml(n.gate)}</div></div>`+n.kids.map(k=>nodeHtml(k,d+1)).join("")+(n.els.length?`<div class="c11-row c11-else" style="--d:${d}"><div class="c11-didl c11-no">W przeciwnym razie:</div></div>`+n.els.map(k=>nodeHtml(k,d+1)).join(""):""); }
  const tags=n.tags&&n.tags.length?`<div class="c11-tags">${n.tags.map(k=>`<span class="c11-chip c11-${k[0]}">${esc(k[1])}</span>`).join("")}</div>`:"";
  const box=`<div class="c11-row" style="--d:${d}">${lab}<div class="c11-n c11-c-${n.c}${n.tile?" c11-tile c11-"+n.tile:""}${n.may?" c11-mayn":""}"><div class="c11-ic">${n.ic}</div><div class="c11-t"><b>${esc(n.t)}</b>${n.d?`<small>${esc(n.d)}</small>`:""}${tags}</div>${n.may?`<div class="c11-qm" title="opcjonalne (decyduje gracz)">?</div>`:""}</div></div>`; return n.did?`<div class="c11-did-grp" role="group" aria-label="Jeśli poprzedni krok się udał"><div class="c11-did-gh">↳ Jeśli poprzedni krok się udał:</div>${box}</div>`:n.may?`<div class="c11-did-grp" role="group" aria-label="Opcjonalnie" style="border-left-color:#9b6dd9;border-color:rgba(155,109,217,.55);background:rgba(155,109,217,.08)"><div class="c11-did-gh" style="color:#c9a8f5">❓ Opcjonalnie (możesz):</div>${box}</div>`:box; }
/* @if cf11 */
const NOSTACK_TXT="Nie kumuluje się — nawet przy kilku kopiach w grze liczy się raz.";   /* fala2: restrictions[no_stack] (Hop's Snorlax: Extra Helpings) */
const noStackHtml=()=>`<div class="c11-req c11-nostack" role="note"><i>♻️</i><div><b>Nie kumuluje się</b><small>${esc(NOSTACK_TXT)}</small></div></div>`;
/* @endif */
function reqHtml(rq,now){ if(!rq) return ""; const l=isLeaf(rq)?leaf(rq):null; const hs=isLeaf(rq)&&rq.var==="hand_size"?" (bez tej karty)":""; const txt=l?l[0]+hs+" "+l[1]:"złożony warunek (drzewo poniżej)";
  return `<div class="c11-req" role="note"><i>🚫</i><div><b>Warunek zagrania: ${esc(txt)}</b><small>${now?esc(now):"Karta nie daje się zagrać, dopóki warunek (requires) nie jest spełniony."}</small></div></div>`; }
function groupLasting(items){
  const out=[]; let cur=null;
  for(const it of items){
    if(it.op==="lasting"){ cur={lasting:it,kids:[]}; out.push(cur); }
    else if(cur) cur.kids.push(it);
    else out.push(it);
  }
  return out; }
function lastingHead(n){
  const w=n.window==="opp_next_turn"?"W następnej turze rywala":n.window==="own_next_turn"?"W Twojej następnej turze":n.t;
  return `${n.ic||"⏳"} ${w}${n.d?` (${n.d})`:""}:`; }
function stackHtml(m){
  const body=groupLasting(m.items).map(n=>{
    if(n.lasting){
      const hd=lastingHead(n.lasting);
      const inner=n.kids.length?`<div class="c11-lasting-b">${n.kids.map(k=>nodeHtml(k,1)).join("")}</div>`:"";
      return `<div class="c11-lasting-grp" role="group" aria-label="${esc(hd)}"><div class="c11-lasting-h">${esc(hd)}</div>${inner}</div>`;
    }
    return nodeHtml(n,0);
  }).join("");
  return (m.requires&&!isLeaf(m.requires)?`<div class="c11-row"><div class="c11-gate"><div class="c11-gh">🚫 WARUNEK ZAGRANIA:</div>${treeHtml(m.requires)}</div></div>`:"")+`<div class="c11-stack">${body}</div>`; }
/* ---------- widok Tekst ---------- */
function textView(m){
  let r="",i=0; const nd=(n,ind)=>{ const p="  ".repeat(ind); const pre=n.did?"↳ jeśli się udało: ":n.after?"↳ po poprzednim kroku: ":""; const tg=(n.tags||[]).map(k=>" ["+k[1]+"]").join("");
    if(n.gate){ let s=p+(pre?pre+"\n"+p:"")+"JEŚLI:\n"+treeText(n.gate,ind+1)+p+"WTEDY:\n"; for(const k of n.kids) s+=nd(k,ind+1); if(n.els.length){ s+=p+"W PRZECIWNYM RAZIE:\n"; for(const k of n.els) s+=nd(k,ind+1); } else s+=p+"W PRZECIWNYM RAZIE: nic.\n"; return s; }
    return p+(++i)+". "+n.ic+" "+pre+n.t+(n.d?" — "+n.d:"")+tg+(n.may?" (? opcjonalne)":"")+"\n"; };
  if(m.requires) r+="WARUNEK ZAGRANIA:\n"+treeText(m.requires,1)+"\n";
/* @if cf11 */
  if(m.noStack) r+="NIE KUMULUJE SIĘ: "+NOSTACK_TXT+"\n";
/* @endif */
  for(const n of groupLasting(m.items)){
    if(n.lasting){ r+=lastingHead(n.lasting)+"\n"; for(const k of n.kids) r+=nd(k,1); }
    else r+=nd(n,0);
  }
  return r; }
/* ---------- widok Graf (SVG; romby bramek z gałęziami tak/nie) ---------- */
function wrapT(s,K){ const l=[]; let cur=""; String(s).split(/\s+/).forEach(x=>{ while(x.length>K){ if(cur){ l.push(cur); cur=""; } l.push(x.slice(0,K)); x=x.slice(K); } if(!x) return; if(cur&&(cur+" "+x).length>K){ l.push(cur); cur=x; } else cur=cur?cur+" "+x:x; }); if(cur) l.push(cur); return l.length?l:[""]; }
function gmodel(m){
  const END=tx=>({t:"end",text:tx,out:[]});
  const lab=b=>b.t==="act"?(b.n.did?"did":b.n.after?"aft":null):null;
  const link=(a,b)=>a.out.push({to:b,lab:lab(b)});
  function comp(g,yes,no,ctx){
    if(isLeaf(g)){ const l=leaf(g); return {t:"dia",text:l[0]+" "+l[1]+"?",badge:ctx,out:[{to:yes,lab:"tak"},{to:no,lab:"nie"}]}; }
    const k=kindOf(g), args=Array.isArray(g&&g.args)?g.args:(g&&g.arg?[g.arg]:[]);
    if(k==="NOT") return args.length?comp(args[0],no,yes,"NOT"):{t:"dia",text:"NOT ?",badge:null,out:[{to:yes,lab:"tak"},{to:no,lab:"nie"}]};
    if(!args.length) return {t:"dia",text:String(g&&g.op||"?")+" ?",badge:null,out:[{to:yes,lab:"tak"},{to:no,lab:"nie"}]};
    let ex,i; if(k==="AND"){ let ny=yes; for(i=args.length-1;i>=0;i--){ ex=comp(args[i],ny,no,"AND"); ny=ex; } return ex; }
    let nn=no; for(i=args.length-1;i>=0;i--){ ex=comp(args[i],yes,nn,"OR"); nn=ex; } return ex; }
  /* seq: lista elementów -> wejście grafu; next = co po liście (null = koniec) */
  function seq(items,next,endTx){
    let nx=next;
    for(let i=items.length-1;i>=0;i--){ const it=items[i];
      if(it.gate){ const ch=seq(it.kids,nx,"koniec"); const no=it.els&&it.els.length?seq(it.els,nx,"bez efektu"):(nx||END(endTx||"bez efektu"));
        const yesT=it.kids.length?ch:(nx||END("koniec")); const en=comp(it.gate,yesT,no,null); if(it.did||it.after) en.preLab=it.did?"did":"aft"; nx=en; }
      else { const a={t:"act",n:it,out:[]}; if(nx) link(a,nx); nx=a; } }
    return nx; }
  let items=m.items; let root;
  if(m.requires){ const rest=seq(items,null,"bez efektu"); const rq=comp(m.requires,rest||END("koniec"),END("nie można zagrać"),null); root=rq; } else root=seq(items,null,"bez efektu");
  if(!root) root=END("brak kroków");
  const list=[], seen=[];
  (function dfs(n){ if(seen.indexOf(n)>=0) return; seen.push(n); list.push(n);
    n.out.forEach(ed=>{ if(ed.to.t==="end"){ const cl=END(ed.to.text); cl.par=n; ed.to=cl; list.push(cl); } else dfs(ed.to); }); })(root);
  return {root,list}; }
const GW=190,GG=36,CG=18;
function gsize(n){
  if(n.t==="act"){ const a=n.n, K=a.may?19:22, t1=wrapT(a.ic+"  "+a.t,K), t2=a.d?wrapT(a.d,K+4):[], tg2=a.tags||[]; n.l1=t1; n.l2=t2; n.w=GW; n.h=Math.max(46,12+t1.length*15+t2.length*13+(tg2.length?24:0)+6); return; }
  if(n.t==="dia"){ const l=wrapT(n.text,17), hh=l.length*13/2; n.l1=l; n.w=GW; n.h=Math.max(72,Math.round(2*(hh+4)/0.42)); return; }
  const l2=wrapT(n.text,12); n.l1=l2; n.w=86; n.h=14+l2.length*13; }
function graphSvg(m,title){
  const g=gmodel(m), L=g.list; let i; L.forEach(gsize);
  g.root.rank=0; let ch=true, gg=0;
  while(ch&&gg++<80){ ch=false; L.forEach(n=>{ if(n.t==="end"||n.rank==null) return; n.out.forEach(e=>{ const t=e.to; if(t.t==="end") return; if(t.rank==null||t.rank<n.rank+1){ t.rank=n.rank+1; ch=true; } }); }); }
  L.forEach(n=>{ if(n.t==="end") n.rank=(n.par.rank||0)+1; });
  g.root.col=0;
  L.filter(n=>n.t!=="end").sort((a,b)=>a.rank-b.rank).forEach(n=>{ let used=false; n.out.forEach(e=>{ const t=e.to; if(t.t==="end"){ t.col=n.col===0?1:n.col; return; } if(t.col==null){ t.col=used?n.col+1:n.col; used=true; } }); });
  let nc=0,nr=0; L.forEach(n=>{ if(n.col==null) n.col=0; nc=Math.max(nc,n.col); nr=Math.max(nr,n.rank); });
  const cw=[],rh=[]; for(i=0;i<=nc;i++) cw[i]=0; for(i=0;i<=nr;i++) rh[i]=0;
  L.forEach(n=>{ cw[n.col]=Math.max(cw[n.col],n.w); rh[n.rank]=Math.max(rh[n.rank],n.h); });
  const cx=[]; let x=6; for(i=0;i<=nc;i++){ cx[i]=x; x+=cw[i]+CG; }
  const ry=[]; let y=8; for(i=0;i<=nr;i++){ ry[i]=y; y+=rh[i]+GG; }
  const W=x-CG+6, H=y-GG+8;
  L.forEach(n=>{ n.x=cx[n.col]+(cw[n.col]-n.w)/2; n.y=ry[n.rank]+(rh[n.rank]-n.h)/2; n.cx=n.x+n.w/2; n.cy=n.y+n.h/2; });
  let s=`<svg class="c11-gsvg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Graf działania karty: ${esc(title)}">`, pills="";
  L.forEach(n=>{ n.out.forEach(e=>{ const t=e.to; let d,lx,ly,an="start"; const tx=t.cx, ty=t.y, yes=e.lab==="tak", no=e.lab==="nie";
    if(t.col===n.col){ d="M"+n.cx+","+(n.y+n.h)+" V"+(ty-1); lx=n.cx+6; ly=n.y+n.h+13; }
    else if(t.col>n.col){ d="M"+(n.x+n.w)+","+n.cy+" H"+tx+" V"+(ty-1); lx=n.x+n.w+6; ly=n.cy-5; }
    else { d="M"+n.x+","+n.cy+" H"+tx+" V"+(ty-1); lx=n.x-6; ly=n.cy-5; an="end"; }
    s+=`<path class="c11-ge${no?" c11-no":""}" d="${d}"/><polygon class="c11-ga" points="${tx-4.5},${ty-8} ${tx+4.5},${ty-8} ${tx},${ty}"/>`;
    if(yes||no) s+=`<text class="c11-gel ${yes?"c11-y":"c11-nn"}" x="${lx}" y="${ly}" text-anchor="${an}">${e.lab}</text>`;
    else if(e.lab){ const tt=e.lab==="did"?"↳ jeśli się udało":"↳ po poprzednim kroku", pw=tt.length*5.6+16, py=(n.y+n.h+ty)/2-9; pills+=`<g class="c11-gp c11-${e.lab}"><rect x="${tx-pw/2}" y="${py}" width="${pw}" height="18" rx="9"/><text x="${tx}" y="${py+13}" text-anchor="middle">${tt}</text></g>`; } }); });
  s+=pills;
  L.forEach(n=>{
    if(n.t==="act"){ const a=n.n; let bar={trigger:"#3b82f6","if":"#a855f7",cost:"#f59e0b",expr:"#14b8a6",effect:"#22a05b",raw:"#d33"}[a.c]||"#888"; if(a.tile) bar={reveal:"#eab308",move:"#6366f1",draw:"#ec4899",shuf:"#06b6d4"}[a.tile];
      s+=`<g class="c11-gn${a.may?" c11-may":""}" transform="translate(${n.x},${n.y})"><rect class="c11-bg" width="${n.w}" height="${n.h}" rx="9"/><rect width="6" height="${n.h}" rx="3" fill="${bar}"/>`;
      n.l1.forEach((l,k)=>{ s+=`<text class="c11-t1" x="16" y="${21+k*15}">${esc(l)}</text>`; });
      const y0=21+(n.l1.length-1)*15+15; n.l2.forEach((l,k)=>{ s+=`<text class="c11-t2" x="16" y="${y0+k*13}">${esc(l)}</text>`; });
      const ty=y0+(n.l2.length?(n.l2.length-1)*13:-8)+9; let tx=16;
      (a.tags||[]).forEach(k=>{ const w=k[1].length*6.4+14; s+=`<g class="c11-ch c11-${k[0]}" transform="translate(${tx},${ty})"><rect width="${w}" height="17" rx="8.5"/><text x="7" y="12.5">${esc(k[1])}</text></g>`; tx+=w+4; });
      if(a.may) s+=`<circle class="c11-qm2" cx="${n.w-16}" cy="16" r="11"/><text class="c11-qt" x="${n.w-16}" y="21" text-anchor="middle">?</text>`;
      s+=`</g>`; }
    else if(n.t==="dia"){ const pts=n.cx+","+n.y+" "+(n.x+n.w)+","+n.cy+" "+n.cx+","+(n.y+n.h)+" "+n.x+","+n.cy;
      s+=`<g class="c11-gd${n.badge?" c11-"+n.badge:""}"><polygon class="c11-bg" points="${pts}"/>`;
      n.l1.forEach((l,k)=>{ s+=`<text x="${n.cx}" y="${n.cy-(n.l1.length-1)*6.5+k*13+4}" text-anchor="middle">${esc(l)}</text>`; });
      if(n.badge) s+=`<g class="c11-bd"><rect x="${n.x}" y="${n.y}" width="${n.badge.length*7+12}" height="16" rx="8"/><text x="${n.x+6}" y="${n.y+11.5}">${n.badge}</text></g>`; s+=`</g>`; }
    else { s+=`<g class="c11-ge2"><rect class="c11-bg" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${Math.min(14,n.h/2)}"/>`; n.l1.forEach((l,k)=>{ s+=`<text x="${n.cx}" y="${n.cy-(n.l1.length-1)*6.5+k*13+4}" text-anchor="middle">${esc(l)}</text>`; }); s+=`</g>`; } });
  return s+"</svg>"; }
/* ---------- rejestr i render ---------- */
const REG=Object.create(null);
function add(cardKey,effect){ if(!cardKey||!isObj(effect)||!Array.isArray(effect.nodes)) return false; const L=REG[cardKey]=REG[cardKey]||[]; const i=L.findIndex(x=>x.kind===effect.kind&&String(x.name).toLowerCase()===String(effect.name).toLowerCase()); if(i>=0) L[i]=effect; else L.push(effect); return true; }
function regFlow(flow){ let n=0; if(flow&&Array.isArray(flow.effects)&&flow.cardKey) for(const e of flow.effects) if(e&&e.v2&&add(flow.cardKey,e)) n++; return n; }
function find(card,ae){ const L=card&&REG[card.k||card.n]; if(!L) return null; const nm=String(ae.name||"").toLowerCase(); return L.find(x=>x.kind===ae.kind&&String(x.name||"").toLowerCase()===nm)||(["trainer","tool","stadium","energy"].includes(ae.kind)?L.find(x=>x.kind===ae.kind):null)||null; }
const KIND={attack:"Atak",ability:"Zdolność",trainer:"Trener",tool:"Narzędzie",stadium:"Stadion",energy:"Energia"};
const VIEWS=[["txt","Tekst"],["stk","Klocki"],["gr","Graf"]];
function render(card,ae,fview,opts){
  const v2=find(card,ae); if(!v2) return null; opts=opts||{};
  const m=model(v2); const raw=v2.status==="raw";
  const dv=opts.view||(fview==="graph"?"gr":"stk");
  const cost=opts.costHtml?`<span class="fl-cost">${opts.costHtml}</span>`:""; const dm=ae.dmg?`<span class="fl-dmg">${esc(ae.dmg)}</span>`:"";
  const head=`<header><span class="fl-kind">${KIND[v2.kind]||esc(v2.kind)}</span><b>${esc(v2.name||ae.name)}</b>${cost}${dm}<span class="fl-chip c11-pill${raw?" c11-warn":""}">${raw?"flow v2 · uncertain":"flow v2"}</span></header>`;
  const sw=`<div class="c11-vsw" role="group" aria-label="Widok flow v2">${VIEWS.map(([k,l])=>`<button type="button" data-c11v="${k}" aria-pressed="${k===dv}">${l}</button>`).join("")}</div>`;
  const src=ae.srcText||v2.srcText||"";
/* @if cf11 */
  return `<article class="fl-eff c11-eff st-${raw?"raw":"full"}" data-eid="${esc(ae.id||v2.id||"")}" data-c11="1" data-c11m="${esc(opts.stamp||"")}">${head}<p class="fl-src c11-src">${opts.srcHtml||esc(src)}</p>${sw}${reqHtml(m.requires,opts.now)}${m.noStack?noStackHtml():""}`
/* @else */
  return `<article class="fl-eff c11-eff st-${raw?"raw":"full"}" data-eid="${esc(ae.id||v2.id||"")}" data-c11="1" data-c11m="${esc(opts.stamp||"")}">${head}<p class="fl-src c11-src">${opts.srcHtml||esc(src)}</p>${sw}${reqHtml(m.requires,opts.now)}`
/* @endif */
   +`<div class="c11-pane" data-c11p="stk"${dv==="stk"?"":" hidden"}>${stackHtml(m)}</div><pre class="c11-txt" data-c11p="txt"${dv==="txt"?"":" hidden"}>${esc(textView(m))}</pre>`
   +`<div class="c11-pane" data-c11p="gr"${dv==="gr"?"":" hidden"}><div class="c11-gr">${graphSvg(m,v2.name||ae.name)}</div><div class="c11-gleg">Graf: ◇ bramka (tak/nie) · ▭ akcja · ? opcjonalne · × N skala · przewiń w bok, jeśli szeroki</div></div></article>`; }
/* przełącznik widoków (delegacja; tylko w obrębie <article data-c11>) */
const LASTING_CSS=".c11-lasting-grp{border:1px solid #a855f7;border-left:5px solid #a855f7;border-radius:10px;background:rgba(168,85,247,.07);padding:8px;margin-top:2px;min-width:0}"
  +".c11-lasting-h{font-size:13px;font-weight:800;color:#a855f7;margin-bottom:6px;line-height:1.3;overflow-wrap:anywhere}"
  +".c11-lasting-b{display:flex;flex-direction:column;gap:5px;min-width:0}.c11-did-grp{margin:2px 0 2px 14px;padding:5px 7px;border:1px dashed rgba(217,155,38,.55);border-left:3px solid #d99b26;border-radius:8px;background:rgba(217,155,38,.07)}.c11-did-gh{font-size:11px;font-weight:700;color:#e5b24d;margin-bottom:3px}";
if(typeof document!=="undefined"){
  if(!document.getElementById("c11-lasting-css")){ const st=document.createElement("style"); st.id="c11-lasting-css"; st.textContent=LASTING_CSS; (document.head||document.documentElement).appendChild(st); }
  document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("button[data-c11v]"); if(!b) return; const a=b.closest("article[data-c11]"); if(!a) return; const v=b.dataset.c11v;
  a.querySelectorAll("button[data-c11v]").forEach(x=>x.setAttribute("aria-pressed",x===b)); a.querySelectorAll("[data-c11p]").forEach(p=>{ p.hidden=p.dataset.c11p!==v; }); });
}
const API={add,regFlow,render,model,textView,graphSvg,leaf,reg:REG,version:"P6b"};
root.CF11UI=API;
})(typeof window!=="undefined"?window:globalThis);
/* flow-cf11-ui-end */
