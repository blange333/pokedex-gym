/* flow-cf11-edytor4e-start */
/* CardFlow 4E (MVP): wizualny edytor klocków opisu v2 w zakładce #flow (flaga edytor4e). Edytuje TYLKO e.v2 zapisanego flow (nie dotyka IR nodes/edges),
   zapisuje wyłącznie szkic (approved:false + v2stale:true) przez PUT api/card-flows/<k>. Pola spoza list ze schematu v2 są zachowywane i pokazywane jako zablokowane. */
const E4={ST:{},CSS:false};
const e4esc=s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const e4has=(o,k)=>o!=null&&typeof o==="object"&&Object.prototype.hasOwnProperty.call(o,k);
const e4obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const e4cl=o=>JSON.parse(JSON.stringify(o));
/* ---------- słowniki (wartości angielskie jak w schemacie, etykiety polskie) ---------- */
const E4_ACT={damage:["💥","Obrażenia"],counters:["🔴","Znaczniki obrażeń"],heal:["💚","Leczenie"],status:["⚡","Stan specjalny"],draw:["🎴","Dobierz karty"],draw_until:["🎴","Dobieraj do liczby kart"],search_deck:["🔎","Szukaj w talii"],look_top:["👁️","Podejrzyj wierzch talii"],move_cards:["📥","Przenieś karty"],shuffle_into_deck:["🔀","Wtasuj do talii"],shuffle_deck:["🔀","Przetasuj talię"],discard:["🗑️","Odrzuć"],energy_attach:["🔋","Dołącz Energię"],energy_move:["🔋","Przenieś Energię"],energy_discard:["🔋","Odrzuć Energię"],energy_provides:["🔋","Energia daje"],lock:["🔒","Blokada"],prevent_damage:["🛡️","Zablokuj obrażenia"],reduce_damage:["🛡️","Zmniejsz obrażenia"],hp_bonus:["❤️","Bonus do PŻ"],switch:["🔁","Zamień Aktywnego"],gust:["🧲","Przyciągnij z Ławki"],evolve:["🧬","Ewoluuj"],put_into_play:["🃏","Połóż do gry"],reveal:["👁️","Pokaż"],retreat_cost_mod:["🏃","Zmień koszt wycofania"],prize_mod:["🏆","Zmień Nagrody"],repeat_attack:["🔂","Powtórz atak"],attack_again:["🔂","Atakuj ponownie"],opp_choose_active:["👆","Rywal wybiera Aktywnego"],use_attack_of:["⚔️","Użyj ataku innego"],modify_effect:["🛠️","Zmień efekt"],attack_fails:["🚫","Atak się nie udaje"],retreat_no_effect:["🏃","Wycofanie bez skutku"],choose:["👉","Wybierz"],knock_out:["💀","Znokautuj"],prevent_ko:["🛡️","Zapobiegnij KO"],set_hp:["❤️","Ustaw PŻ"],end_turn:["⏹️","Zakończ turę"],move_counters:["🔴","Przenieś znaczniki"],set_weakness:["⚠️","Ustaw Słabość"],bench_size_mod:["🪑","Zmień rozmiar Ławki"],ignore_effects:["🙈","Ignoruj efekty"],evolve_same_turn:["🧬","Ewolucja w tej samej turze"],no_stack:["♻️","Nie kumuluje się"],devolve:["⏪","Cofnij ewolucję"],other:["▫️","Inny efekt"],remove_status:["🩹","Usuń Stany"],use_effect_of:["🃏","Użyj efektu karty"],grant_attack:["🎁","Daj atak"],prevent_effects:["🛡️","Zablokuj efekty"],attack_cost_mod:["🔋","Zmień koszt ataku"]};
const E4_TG={opp_active:"Aktywny rywala",opp_bench:"Ławka rywala",opp_player:"Rywal (gracz)",own_active:"Twój Aktywny",own_bench:"Twoja Ławka",own_player:"Ty (gracz)",this_pokemon:"Ten Pokémon",both_active:"Oba Aktywne",both_players:"Obaj gracze",attacker:"Atakujący",defender:"Obrońca",chosen:"Wybrany Pokémon",attached_to:"Nośnik Narzędzia",other_effect:"Inny efekt",all_pokemon:"Wszystkie Pokémony",stadium:"Stadion"};
const E4_ZN={hand:"ręka",deck:"talia",top_of_deck:"wierzch talii",bottom_of_deck:"spód talii",discard:"odrzucone",prizes:"Nagrody",lost_zone:"Strefa Utraconych",in_play:"w grze",active:"Aktywny",bench:"Ławka",looked_cards:"podejrzane karty",chosen_card:"wybrane karty",attached:"dołączone"};
const E4_DW={all_tools:"wszystkie Narzędzia",tool:"Narzędzie",energy:"Energia",all_energy:"cała Energia",special_energy:"Energia Specjalna",card_from_hand:"karta z ręki",hand:"cała ręka",this_card:"ta karta",top_of_deck:"wierzch talii",stadium:"Stadion",pokemon_and_attached:"Pokémon z dołączonymi",all_attached:"wszystkie dołączone"};
const E4_LK={attack:"atak",specific_attack:"konkretny atak",retreat:"wycofanie",ability:"zdolności",play_item:"Itemy",play_supporter:"Supportery",play_stadium:"Stadiony",play_tool:"Narzędzia",play_energy:"Energie",attach_energy:"dołączanie Energii",evolve:"ewolucja",use_special_energy:"Energie Specjalne",heal:"leczenie",status:"Stany specjalne",move_counters:"przenoszenie znaczników",tool_effects:"efekty Narzędzi",move_to_hand:"cofnięcie na rękę",specific_ability:"konkretna zdolność"};
const E4_ST={Asleep:"Uśpiony",Burned:"Poparzony",Confused:"Skonfundowany",Paralyzed:"Sparaliżowany",Poisoned:"Zatruty"};
const E4_RS={all:"wszystkie",asleep:"Uśpiony",burned:"Poparzony",confused:"Skonfundowany",paralyzed:"Sparaliżowany",poisoned:"Zatruty"};
const E4_VAR={heads:"Orły",tails:"Reszki",hand_size:"Karty w ręce",deck_size:"Karty w talii",bench_count:"Pokémon na Ławce",energy_count:"Energie",prize_count:"Nagrody",damage_counters:"Znaczniki obrażeń",hp:"PŻ",tool_count:"Narzędzia",retreat_cost:"Koszt wycofania",going_first:"Grasz pierwszy",attack_damage:"Obrażenia ataku",extra_energy:"Dodatkowa Energia"};
const E4_SUBJ={this_pokemon:"ten Pokémon",own_active:"Twój Aktywny",opp_active:"Aktywny rywala",own_hand:"Twoja ręka",opp_player:"rywal",own_player:"Ty",stadium:"Stadion",attached_to:"nośnik",chosen:"wybrany",source:"źródło",defender:"obrońca",attacker:"atakujący",any:"dowolny"};
const E4_OP={"==":"=","!=":"≠","<=":"≤",">=":"≥","<":"<",">":">"};
const E4_DOP={"+":"+ (dodaj do obrażeń ataku)","-":"− (odejmij)","x":"× (razy)","=":"= (ustaw na)"};
const E4_FILT=["Pokémon","Basic Pokémon","Supporter","Item","Pokémon Tool","Stadium","Trainer","Energy","Basic Energy","Special Energy","Evolution Pokémon"];
const E4_WT={on_use:"po użyciu",passive:"stale (pasywnie)",on_event:"po zdarzeniu",lasting:"trwa przez czas"};
const E4_WIN={own_next_turn:"Twoja następna tura",opp_next_turn:"następna tura rywala",until_end_of_turn:"do końca tury",while_in_play:"dopóki w grze",until_leaves_active:"dopóki Aktywny"};
const E4_NUMSTEP={damage:10,heal:10,reduce_damage:10,hp_bonus:10,set_hp:10};
const E4_OWN=["own","opp","any"];
/* pola edytowalne: klucz -> {t: typ, lab: etykieta, list: [wartości]} */
function e4List(k,x){
  switch(k){
    case "target": return Object.keys(E4_TG);
    case "from": case "to": return Object.keys(E4_ZN);
    case "what": if(x.action==="discard") return Object.keys(E4_DW); if(x.action==="lock") return Object.keys(E4_LK); if(x.action==="reveal"||x.action==="shuffle_into_deck") return Object.keys(E4_ZN); return null;
    case "cond": return x.action==="remove_status"?Object.keys(E4_RS):Object.keys(E4_ST);
    case "op": return x.action==="damage"?Object.keys(E4_DOP):null;
    case "who": return ["own","opp"];
    case "scope": return ["each","chosen","distribute"];
    case "owner": return E4_OWN;
    case "role": return ["effect","cost"];
    case "filter": return E4_FILT;
  } return null; }
const E4_LAB={target:"Cel",n:"Liczba",op:"Działanie",filter:"Filtr",what:"Co",from:"Skąd",to:"Dokąd",who:"Kto",scope:"Zakres",owner:"Czyje",role:"Rola",cond:"Stan",up_to:"„do” (może być mniej)",may:"Może (opcjonalne)",if_succeeded:"Jeśli się uda (krok)",after:"Po kroku",count:"Powtórzeń",exclude_damage:"Oprócz obrażeń",ignore:"Pomija"};
const e4lab=(k,v,m)=>{ const t={target:E4_TG,from:E4_ZN,to:E4_ZN,what:Object.assign({},E4_ZN,E4_DW,E4_LK),cond:Object.assign({},E4_ST,E4_RS),op:E4_DOP}[k]; return (t&&t[v])||String(v); };
/* ---------- stan ---------- */
function e4Sd(k){ return fsSt(k); }
function e4Items(k){ const s=e4Sd(k); if(!s.data||!Array.isArray(s.data.effects)) return []; const L=[]; s.data.effects.forEach((e,i)=>{ if(e&&e4obj(e.v2)&&Array.isArray(e.v2.effects)) L.push(i); }); return L; }
function e4St(k){
  const s=e4Sd(k); let st=E4.ST[k]; const idx=e4Items(k); let keep=st?st.sel:null;
  if(st&&st.dataRef!==s.data&&!Object.keys(st.items).some(i=>st.items[i].dirtyNow())) st=null;
  if(!st) st=E4.ST[k]={dataRef:s.data,sel:keep,items:{},open:true,msg:"",busy:false};
  for(const i of idx){ if(!st.items[i]){ const o=e4cl(s.data.effects[i].v2); const it={orig:o,cur:e4cl(o),undo:[]}; it.dirtyNow=()=>JSON.stringify(it.cur)!==JSON.stringify(it.orig); st.items[i]=it; } }
  if(st.sel==null||!st.items[st.sel]) st.sel=idx[0]!=null?idx[0]:null;
  return st; }
function e4Cur(k){ const st=e4St(k); return st.sel!=null?st.items[st.sel]:null; }
function e4Push(it){ it.undo.push(JSON.stringify(it.cur)); if(it.undo.length>60) it.undo.shift(); }
/* ---------- walidacja prostym językiem ---------- */
function e4Gate(g,scope,out,flipOn){
  if(g==null) return;
  if(!e4obj(g)){ out.push({l:"err",m:scope+": warunek ma nieprawidłową postać."}); return; }
  if(g.op==="AND"||g.op==="OR"||g.op==="NOT"){ const a=Array.isArray(g.args)?g.args:(g.arg?[g.arg]:[]); if(!a.length) out.push({l:"err",m:scope+": pusty warunek ("+g.op+")."}); a.forEach(x=>e4Gate(x,scope,out,flipOn)); return; }
  if(g.predicate==="cmp"){
    if(!E4_VAR[g.var]) out.push({l:"warn",m:scope+": nieznana wielkość „"+g.var+"” – gra nie rozpozna warunku."});
    if(!E4_OP[g.op]) out.push({l:"err",m:scope+": nieznane porównanie „"+g.op+"”."});
    if(typeof g.value==="number"&&!(g.value>=0)) out.push({l:"err",m:scope+": liczba w warunku nie może być ujemna."});
    if(g.value===undefined||g.value===null||g.value==="") out.push({l:"err",m:scope+": w warunku brakuje liczby."});
    if((g.var==="heads"||g.var==="tails")&&!flipOn) out.push({l:"warn",m:scope+": warunek liczy "+(g.var==="heads"?"orły":"reszki")+", ale karta nie rzuca monetą."});
  } else if(!g.predicate) out.push({l:"err",m:scope+": warunek bez rodzaju (predicate)."});
  try{ const C=window.CF11; if(C&&typeof C.gateCheck==="function"){ const w=C.gateCheck(g); if(w) out.push({l:"warn",m:scope+": silnik nie wykona tego warunku ("+w+")."}); } }catch(e){} }
function e4Validate(v){
  const out=[]; if(!e4obj(v)) return [{l:"err",m:"Opis karty jest uszkodzony."}];
  const L=Array.isArray(v.effects)?v.effects:[]; if(!L.length) out.push({l:"warn",m:"Brak klocków – opis nic nie robi."});
  const fl=v.flip; if(fl!=null){ if(!e4obj(fl)||!(fl.n==="until_tails"||(Number.isInteger(fl.n)&&fl.n>=1&&fl.n<=20)||typeof fl.n==="string")) out.push({l:"err",m:"Rzut monetą: liczba rzutów musi być od 1 do 20."}); }
  const flipOn=!!fl;
  if(v.when&&v.when.type==="lasting"&&!E4_WIN[v.when.window]) out.push({l:"err",m:"Efekt trwały musi mieć wybrany czas trwania."});
  if(v.when&&v.when.type&&!E4_WT[v.when.type]) out.push({l:"warn",m:"Nieznany moment działania „"+v.when.type+"”."});
  e4Gate(v.requires,"Warunek zagrania",out,flipOn); e4Gate(v.condition,"Warunek efektów",out,flipOn);
  L.forEach((x,i)=>{ const p="Klocek "+(i+1)+": "; if(!e4obj(x)){ out.push({l:"err",m:p+"uszkodzony."}); return; }
    if(!E4_ACT[x.action]) out.push({l:"warn",m:p+"nieznana akcja „"+x.action+"” – zostaje stary sposób."});
    if(!E4_TG[x.target]) out.push({l:"warn",m:p+"nieznany cel „"+x.target+"” – zostaje stary sposób."});
    if(E4_NUMSTEP[x.action]!==undefined||["counters","draw","draw_until","prize_mod","repeat_attack"].includes(x.action)){
      if(x.n===undefined||x.n===null) out.push({l:"err",m:p+"brakuje liczby."}); }
    if(typeof x.n==="number"&&!(x.n>=0)) out.push({l:"err",m:p+"liczba nie może być ujemna."});
    if(typeof x.n==="string"&&!/^[a-z_]+(\s*[-+*]\s*\d+)?$|^\d+\s*[-+*]\s*[a-z_]+$/i.test(x.n)&&x.n!=="any_number"&&x.n!=="all") out.push({l:"warn",m:p+"liczba „"+x.n+"” to nietypowe wyrażenie."});
    for(const k of ["from","to"]) if(typeof x[k]==="string"&&!E4_ZN[x[k]]) out.push({l:"warn",m:p+"nieznana strefa „"+x[k]+"”."});
    if(x.action==="damage"&&x.op!==undefined&&!E4_DOP[x.op]) out.push({l:"err",m:p+"nieznane działanie obrażeń „"+x.op+"”."});
    for(const k of ["if_succeeded","after"]) if(x[k]!==undefined){ if(!Number.isInteger(x[k])||x[k]<0||x[k]>=L.length) out.push({l:"err",m:p+"„"+E4_LAB[k]+"” wskazuje na nieistniejący krok."}); else if(x[k]===i) out.push({l:"err",m:p+"krok nie może zależeć od samego siebie."}); }
    if(x.condition!==undefined) e4Gate(x.condition,p+"warunek klocka",out,flipOn); });
  /* cykle w zależnościach */
  const dep=i=>{ const x=L[i]||{}; return ["if_succeeded","after"].map(k=>x[k]).filter(j=>Number.isInteger(j)&&j>=0&&j<L.length&&j!==i); };
  for(let i=0;i<L.length;i++){ const seen=new Set(); const st=[i]; let cyc=false; while(st.length&&!cyc){ const a=st.pop(); for(const b of dep(a)){ if(b===i){ cyc=true; break; } if(!seen.has(b)){ seen.add(b); st.push(b); } } } if(cyc){ out.push({l:"err",m:"Klocek "+(i+1)+": kroki zależą od siebie w kółko."}); break; } }
  return out; }
/* ---------- zamiana numerów po dodaniu/usunięciu/przesunięciu ---------- */
function e4Renum(v,map){ /* map: stary indeks -> nowy indeks (undefined = usunięty) */
  v.effects.forEach((x,i)=>{ x.i=i; for(const k of ["if_succeeded","after","replaces"]) if(Number.isInteger(x[k])){ const n=map[x[k]]; if(n===undefined||n===i) delete x[k]; else x[k]=n; } }); }
function e4Move(it,i,d){ const v=it.cur, L=v.effects, j=i+d; if(j<0||j>=L.length) return; e4Push(it); const map=L.map((_,a)=>a); map[i]=j; map[j]=i; const t=L[i]; L[i]=L[j]; L[j]=t; e4Renum(v,map); }
function e4Del(it,i){ const v=it.cur, L=v.effects; e4Push(it); const map=L.map((_,a)=>a<i?a:(a===i?undefined:a-1)); L.splice(i,1); e4Renum(v,map); }
/* ---------- kategorie LEGO SPIKE (kolorowe klocki z wcięciem) ---------- */
const E4_CAT = {
  combat: { name: "Walka", col: "#2563eb", bd: "#1d4ed8", acts: ["damage","counters","knock_out","repeat_attack","attack_again","use_attack_of","grant_attack","move_counters"] },
  cards:  { name: "Karty", col: "#7c3aed", bd: "#5b21b6", acts: ["draw","draw_until","search_deck","look_top","move_cards","shuffle_into_deck","shuffle_deck","discard","reveal","put_into_play","choose","use_effect_of"] },
  energy: { name: "Energia i ruch", col: "#ea580c", bd: "#c2410c", acts: ["energy_attach","energy_move","energy_discard","energy_provides","switch","gust","opp_choose_active","retreat_cost_mod","retreat_no_effect","attack_cost_mod"] },
  heal:   { name: "Leczenie i tarcza", col: "#16a34a", bd: "#15803d", acts: ["heal","prevent_damage","reduce_damage","prevent_effects","prevent_ko","hp_bonus","set_hp","remove_status","evolve","evolve_same_turn"] },
  status: { name: "Stany i blokady", col: "#e11d48", bd: "#be123c", acts: ["status","lock","attack_fails","end_turn","devolve","prize_mod","set_weakness","bench_size_mod","ignore_effects","modify_effect","no_stack","other"] }
};
const E4_QUICK = {
  combat: [["damage","Obrażenia",30,"opp_active"],["counters","Znaczniki",2,"opp_active"],["repeat_attack","Powtórz atak",1,"own_active"]],
  cards:  [["draw","Dobierz karty",2,"own_player"],["search_deck","Szukaj w talii",1,"own_player"],["discard","Odrzuć",1,"own_player"]],
  energy: [["energy_attach","Dołącz Energię",1,"own_active"],["energy_discard","Odrzuć Energię",1,"opp_active"],["switch","Zamień Aktywnego",null,"own_active"],["gust","Przyciągnij z Ławki",null,"opp_bench"]],
  heal:   [["heal","Leczenie",30,"this_pokemon"],["reduce_damage","Zmniejsz obrażenia",30,"this_pokemon"],["prevent_damage","Zablokuj obrażenia",null,"this_pokemon"]],
  status: [["status","Stan specjalny",null,"opp_active"],["lock","Blokada",null,"opp_active"],["attack_fails","Atak się nie udaje",null,"this_pokemon"]]
};
function e4CatOf(act){ for(const [cid,c] of Object.entries(E4_CAT)) if(c.acts.includes(act)) return cid; return "status"; }
function e4Ico(n){ return typeof uiIcon==="function" ? uiIcon(n) : ""; }
function e4AddAct(it, act, nVal, tg){ const v=it.cur, L=v.effects; e4Push(it); const last=L[L.length-1]; const x={i:L.length,sentence:last&&Number.isInteger(last.sentence)?last.sentence:0,target:tg||"opp_active",action:act||"damage"}; if(nVal!=null) x.n=nVal; e4Defaults(x,x.action); L.push(x); }
function e4Add(it){ e4AddAct(it,"damage",10,"opp_active"); }
function e4Defaults(x,a){ x.action=a; if(E4_NUMSTEP[a]!==undefined||["counters","draw","draw_until","prize_mod","repeat_attack","look_top"].includes(a)){ if(typeof x.n!=="number"&&typeof x.n!=="string") x.n=E4_NUMSTEP[a]||1; } if(a==="damage"&&!x.op) x.op="+"; if(a==="status"&&!x.cond) x.cond="Confused"; }
/* ---------- widok LEGO SPIKE ---------- */
function e4Css(){ if(E4.CSS||typeof document==="undefined") return; E4.CSS=true; const st=document.createElement("style"); st.id="e4-css";
  st.textContent=`#flowEd4e{margin:10px 0;min-width:0}#flowEd4e summary{cursor:pointer;font-weight:800;padding:8px 0;min-height:44px;display:flex;align-items:center;gap:6px}
#flowEd4e .e4{display:flex;flex-direction:column;gap:10px;min-width:0}#flowEd4e .e4 *{min-width:0;box-sizing:border-box}
#flowEd4e .e4-src{background:var(--surface);border:1px solid var(--line);border-left:4px solid #f59e0b;border-radius:10px;padding:8px 12px;font-size:13px;overflow-wrap:anywhere}
#flowEd4e .e4-src b{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.4px;color:var(--muted);margin-bottom:2px}
#flowEd4e .e4-tabs,#flowEd4e .e4-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#flowEd4e button{min-height:38px;min-width:38px;padding:6px 11px;border-radius:999px;border:1px solid var(--line);background:var(--surface-2);color:var(--fg);cursor:pointer;font:700 13px/1.2 inherit;display:inline-flex;align-items:center;justify-content:center;gap:5px}
#flowEd4e button[aria-pressed=true]{background:var(--accent);color:var(--accent-fg);border-color:var(--accent)}
#flowEd4e button:disabled{opacity:.42;cursor:not-allowed}
#flowEd4e .e4-pri{background:#16a34a;color:#fff;border-color:#15803d}
#flowEd4e .sp-canvas{background:var(--bg);background-image:radial-gradient(color-mix(in srgb,var(--fg) 14%,transparent) 1.4px,transparent 1.4px);background-size:18px 18px;border:1px solid var(--line);border-radius:16px;padding:14px 12px 16px;display:flex;flex-direction:column;gap:0}
#flowEd4e .sp-hat{position:relative;background:#f59e0b;border:2px solid #b45309;color:#1f1300;border-radius:26px 26px 10px 10px;padding:10px 12px 12px;display:flex;flex-direction:column;gap:8px;box-shadow:0 3px 0 #b45309;z-index:2}
#flowEd4e .sp-hat::after{content:"";position:absolute;left:24px;bottom:-8px;width:28px;height:8px;background:#f59e0b;border:2px solid #b45309;border-top:none;border-radius:0 0 8px 8px}
#flowEd4e .sp-blk{position:relative;background:var(--sp-c,#2563eb);border:2px solid var(--sp-b,#1d4ed8);color:#fff;border-radius:10px;padding:12px 10px 10px;margin-top:4px;display:flex;flex-direction:column;gap:7px;box-shadow:0 3px 0 var(--sp-b,#1d4ed8)}
#flowEd4e .sp-blk::before{content:"";position:absolute;left:24px;top:-2px;width:28px;height:7px;background:var(--bg);border:2px solid var(--sp-b,#1d4ed8);border-top:none;border-radius:0 0 7px 7px}
#flowEd4e .sp-blk::after{content:"";position:absolute;left:24px;bottom:-8px;width:28px;height:8px;background:var(--sp-c,#2563eb);border:2px solid var(--sp-b,#1d4ed8);border-top:none;border-radius:0 0 8px 8px;z-index:2}
#flowEd4e .sp-blk:last-of-type::after{display:none}
#flowEd4e .sp-blk.sp-dep{margin-left:18px}
#flowEd4e .sp-blk.sp-dep::before{left:14px}
#flowEd4e .sp-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
#flowEd4e .sp-lbl{font:700 12.5px/1.2 inherit;opacity:.92}
#flowEd4e .sp-idx{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:rgba(0,0,0,.22);font:800 12px/1 inherit;flex:0 0 auto}
#flowEd4e .sp-pill{min-height:32px;height:32px;padding:0 10px;border-radius:999px;border:none;background:rgba(255,255,255,.94);color:#111827;font:700 12.5px/1 inherit;max-width:100%;width:auto;cursor:pointer}
#flowEd4e select.sp-pill{padding-right:22px}
#flowEd4e .sp-num{display:inline-flex;align-items:center;gap:2px;background:rgba(255,255,255,.94);color:#111827;border-radius:999px;padding:2px 4px;height:32px}
#flowEd4e .sp-num button{min-height:26px;min-width:26px;height:26px;width:26px;padding:0;border:none;border-radius:50%;background:rgba(0,0,0,.1);color:#111827;font:800 14px/1 inherit}
#flowEd4e .sp-num output{min-width:28px;text-align:center;font:800 13px/1 inherit;color:#111827}
#flowEd4e .sp-mini{min-height:28px;min-width:28px;height:28px;padding:0 8px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.18);color:#fff;font:700 11.5px/1 inherit}
#flowEd4e .sp-hat .sp-mini{border-color:rgba(0,0,0,.25);background:rgba(0,0,0,.12);color:#1f1300}
#flowEd4e .sp-ctrl{margin-left:auto;display:inline-flex;gap:4px}
#flowEd4e .sp-gate{background:rgba(0,0,0,.16);border-radius:10px;padding:6px 8px;display:flex;flex-wrap:wrap;align-items:center;gap:5px}
#flowEd4e .sp-lock{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:3px 9px;font:600 11.5px/1.2 inherit;background:rgba(0,0,0,.2);color:inherit;max-width:100%;overflow-wrap:anywhere}
#flowEd4e .sp-pal{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:8px}
#flowEd4e .sp-cats{display:flex;flex-wrap:wrap;gap:6px}
#flowEd4e .sp-cat{min-height:34px;padding:4px 10px;border-radius:999px;border:2px solid var(--cc);background:transparent;color:var(--fg);font:700 12px/1 inherit}
#flowEd4e .sp-cat.on{background:var(--cc);color:#fff}
#flowEd4e .sp-qgrid{display:flex;flex-wrap:wrap;gap:6px}
#flowEd4e .sp-qbtn{min-height:36px;padding:5px 12px;border-radius:10px;border:none;background:var(--cc);color:#fff;font:700 12.5px/1.2 inherit;box-shadow:0 2px 0 rgba(0,0,0,.28)}
#flowEd4e .e4-eng{display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:10px;background:var(--surface-2);border-left:4px solid var(--lens);font-size:12.5px;overflow-wrap:anywhere}
#flowEd4e .sp-mtabs{display:none;gap:4px;margin-bottom:4px}
#flowEd4e .sp-mtabs button{flex:1;min-height:38px;font-size:12px;padding:4px 6px}
@media (max-width:759px){
  #flowEd4e .sp-mtabs{display:flex}
  #flowEd4e .e4[data-mtab="blocks"] .sp-z-text,#flowEd4e .e4[data-mtab="blocks"] .sp-z-test{display:none}
  #flowEd4e .e4[data-mtab="text"] .sp-z-blocks,#flowEd4e .e4[data-mtab="text"] .sp-z-test{display:none}
  #flowEd4e .e4[data-mtab="test"] .sp-z-blocks,#flowEd4e .e4[data-mtab="test"] .sp-z-text{display:none}
}
#flowEd4e .e4-v{display:flex;flex-direction:column;gap:4px;font-size:12.5px}#flowEd4e .e4-v .err{color:var(--bad)}#flowEd4e .e4-v .warn{color:var(--warn)}#flowEd4e .e4-v .ok{color:#16a34a;font-weight:700}
#flowEd4e .e4-msg{font-size:12.5px;color:var(--muted);overflow-wrap:anywhere}
`; (document.head||document.documentElement).appendChild(st); }
const e4num=(attrs,val,label,min,dis)=>`<span class="sp-num"><button type="button" ${attrs} data-d="-1" aria-label="${e4esc(label)} mniej"${val<=min||dis?" disabled":""}>−</button><output>${e4esc(val)}</output><button type="button" ${attrs} data-d="1" aria-label="${e4esc(label)} więcej"${dis?" disabled":""}>+</button></span>`;
function e4sel(attrs,list,cur,labf,id){ const L=list.slice(); if(cur!==undefined&&cur!==null&&!L.includes(cur)) L.unshift(cur); return `<select class="sp-pill" ${attrs} aria-label="${e4esc(id)}">${L.map(v=>`<option value="${e4esc(v)}"${v===cur?" selected":""}>${e4esc(labf(v)+(list.includes(v)?"":" (obecne)"))}</option>`).join("")}</select>`; }
const e4lock=(k,v)=>`<span class="sp-lock" title="Pole zablokowane – edytor go nie zmienia">${e4Ico("lock")} ${e4esc(k)}: ${e4esc((typeof v==="string"?v:JSON.stringify(v)).slice(0,70))}</span>`;
function e4Leaf(g){ try{ const l=window.CF11UI&&window.CF11UI.leaf(g); if(l) return l[0]+" "+l[1]; }catch(e){} return JSON.stringify(g).slice(0,70); }
function e4GateHtml(g,scope,path){
  const ps=path.join("."); const at=`data-sc="${e4esc(scope)}" data-gp="${ps}"`;
  if(!e4obj(g)) return e4lock("warunek",g);
  if(g.op==="AND"||g.op==="OR"||g.op==="NOT"){ const a=Array.isArray(g.args)?g.args:(g.arg?[g.arg]:[]); const lab={AND:"wszystkie",OR:"jedno z",NOT:"nie"}[g.op]; return `<div class="sp-gate"><span class="sp-lock">${e4esc(lab)}</span>${a.map((x,i)=>e4GateHtml(x,scope,path.concat(i))).join("")}</div>`; }
  if(g.predicate==="cmp"){ const numVal=typeof g.value==="number";
    return `<div class="sp-gate"><span class="sp-lbl">Jeśli</span>${e4sel(`data-e4="gset" data-f="var" ${at}`,Object.keys(E4_VAR),g.var,v=>E4_VAR[v]||v,"Wielkość")}`
      +(e4has(g,"subject")?e4sel(`data-e4="gset" data-f="subject" ${at}`,Object.keys(E4_SUBJ),g.subject,v=>E4_SUBJ[v]||v,"Dotyczy"):"")
      +e4sel(`data-e4="gset" data-f="op" ${at}`,Object.keys(E4_OP),g.op,v=>E4_OP[v]||v,"Porównanie")
      +(numVal?e4num(`data-e4="gstep" ${at}`,g.value,"Liczba w warunku",0):e4lock("wartość",g.value))+`</div>`; }
  return `<div class="sp-gate">${e4lock("warunek",e4Leaf(g))}</div>`; }
function e4Block(v,x,i,n){
  const at=`data-ei="${i}"`, cid=e4CatOf(x.action), cat=E4_CAT[cid]||E4_CAT.status;
  const isDep=Number.isInteger(x.if_succeeded)||Number.isInteger(x.after)||!!x.condition;
  let pills=`<span class="sp-idx">${i+1}</span>${e4sel(`data-e4="eact" ${at}`,Object.keys(E4_ACT),x.action,a=>(E4_ACT[a]||["",a])[1],"Akcja klocka "+(i+1))}`;
  const keys=Object.keys(x), known=["target","n","op","filter","what","from","to","who","scope","owner","role","cond","count"];
  let extra="";
  for(const k of keys){ if(["i","sentence","action"].includes(k)) continue; const val=x[k]; const fa=`data-e4="eset" ${at} data-f="${k}"`;
    if(k==="n"){ pills+=typeof val==="number"?e4num(`data-e4="estep" ${at} data-f="n"`,val,"Liczba",0):e4lock("n",val); continue; }
    if(k==="count"){ pills+=`<span class="sp-lbl">×</span>`+(typeof val==="number"?e4num(`data-e4="estep" ${at} data-f="count"`,val,"Powtórzeń",1):e4lock(k,val)); continue; }
    if(known.includes(k)&&typeof val==="string"){ const L=e4List(k,x); if(L) pills+=(k==="target"?`<span class="sp-lbl">→</span>`:k==="from"?`<span class="sp-lbl">z</span>`:k==="to"?`<span class="sp-lbl">do</span>`:"")+e4sel(fa,L,val,v=>e4lab(k,v),E4_LAB[k]); else extra+=e4lock(k,val); continue; }
    if((k==="may"||k==="up_to"||k==="exclude_damage")&&typeof val==="boolean"){ pills+=`<button type="button" class="sp-mini" data-e4="etog" ${at} data-f="${k}" aria-pressed="${val}">${e4esc(k==="may"?"może":k==="up_to"?"do":"bez obr.")}: ${val?"TAK":"NIE"}</button>`; continue; }
    if((k==="if_succeeded"||k==="after")&&Number.isInteger(val)){ const o=[]; for(let j=0;j<n;j++) if(j!==i) o.push(j); extra+=`<div class="sp-gate"><span class="sp-lbl">${e4esc(E4_LAB[k])}</span>${e4sel(`data-e4="eref" ${at} data-f="${k}"`,o.map(String),String(val),j=>"krok "+(+j+1),E4_LAB[k])}<button type="button" class="sp-mini" data-e4="edelf" ${at} data-f="${k}">✕</button></div>`; continue; }
    if(k==="condition"){ extra+=`<div class="sp-row">${e4GateHtml(val,"e"+i,[])}<button type="button" class="sp-mini" data-e4="gdel" data-sc="e${i}">✕</button></div>`; continue; }
    extra+=e4lock(k,val); }
  const addable=[]; if(!e4has(x,"may")) addable.push(["may","+ może"]); if(!e4has(x,"up_to")&&typeof x.n==="number") addable.push(["up_to","+ do"]); if(!e4has(x,"filter")&&["search_deck","discard","move_cards","shuffle_into_deck","choose"].includes(x.action)) addable.push(["filter","+ filtr"]); if(!e4has(x,"if_succeeded")&&n>1) addable.push(["if_succeeded","+ jeśli się uda"]); if(!e4has(x,"condition")) addable.push(["condition","+ warunek"]);
  return `<div class="sp-blk${isDep?" sp-dep":""}" data-blk="${i}" style="--sp-c:${cat.col};--sp-b:${cat.bd}">
    <div class="sp-row">${pills}<span class="sp-ctrl"><button type="button" class="sp-mini" data-e4="eup" ${at} aria-label="W górę"${i===0?" disabled":""}>▲</button><button type="button" class="sp-mini" data-e4="edn" ${at} aria-label="W dół"${i===n-1?" disabled":""}>▼</button><button type="button" class="sp-mini" data-e4="edel" ${at} aria-label="Usuń">✕</button></span></div>
    ${extra}
    ${addable.length?`<div class="sp-row">${addable.map(a=>`<button type="button" class="sp-mini" data-e4="eaddf" ${at} data-f="${a[0]}">${e4esc(a[1])}</button>`).join("")}</div>`:""}
  </div>`; }
function e4Engine(c,k,idx,it,issues){
  const s=e4Sd(k), e=s.data.effects[idx], dirty=it.dirtyNow(), ap=s.data.approved===true; const errs=issues.filter(i=>i.l==="err"), warns=issues.filter(i=>i.l==="warn");
  let why="", okNow=null; try{ const X=typeof FLOWX!=="undefined"&&FLOWX; if(X&&X.compile&&(e.kind==="attack"||e.kind==="trainer"||e.kind==="ability"||e.kind==="stadium")){ const pl=X.compile(c,e,"zapisany"); okNow=!!pl.ok; why=pl.ok?"":String(pl.why||""); } }catch(x){}
  let t;
  if(errs.length) t="Ten opis ma błędy (patrz niżej) – tak zmieniony nie nadaje się do zapisu.";
  else if(dirty) t="Po zapisie to będzie tylko szkic: gra go pomija i do zatwierdzenia zostaje „stary sposób” (lub dotychczas zatwierdzona wersja)."+(warns.length?" Uwaga, zostanie stary sposób, bo: "+warns[0].m:" Zmiany nie mają błędów, ale czy nowy silnik je wykona, wyjdzie dopiero przy przeliczeniu po zatwierdzeniu.");
  else if(!ap) t="To jest szkic – gra go pomija, zostaje stary sposób, bo szkic nie jest zatwierdzony.";
  else if(okNow===true) t="Gra wykona tę kartę nowym silnikiem (opis zatwierdzony i obsługiwany).";
  else if(okNow===false) t="Zostaje stary sposób, bo silnik nie obsługuje tego opisu: "+why;
  else t="Zatwierdzony opis; czy silnik go obsłuży – niezweryfikowane dla tego rodzaju karty.";
  if(s.data.effects[idx].v2stale&&!dirty) t+=" (opis edytowany po przeliczeniu – czeka na ponowne przeliczenie)";
  return t; }
function e4MakeEmptyV2(k){
  const c=CARDS.find(x=>x.k===k); if(!c) return false;
  const s=e4Sd(k);
  if(!s.data){
    const base=typeof flowIrOf==="function"?flowIrOf(c):{schema:"cardflow/v1.1",cardKey:c.k,cardName:c.n,source:"manual",effects:[]};
    if(!base.effects||!base.effects.length){
      const srcTx=c.e||(c.at&&c.at[0]&&c.at[0].e)||(c.ab&&c.ab[0]&&c.ab[0].e)||"";
      base.effects=[{id:"e0",kind:c.c==="P"?"attack":"trainer",name:(c.at&&c.at[0]&&c.at[0].n)||c.n,srcText:srcTx,nodes:[],edges:[]}];
    }
    s.data=base; s.loaded=true;
  }
  let any=false;
  for(const e of (s.data.effects||[])){
    if(!e.v2||!Array.isArray(e.v2.effects)){
      e.v2={card:c.n,kind:e.kind||"attack",sentences:e.srcText?[e.srcText]:[],when:{type:"on_use"},effects:[{i:0,sentence:0,target:"opp_active",action:"damage",n:10,op:"+"}]};
      any=true;
    }
  }
  delete E4.ST[k];
  return any;
}
function e4Render(k){
  const c=CARDS.find(x=>x.k===k), s=e4Sd(k); const st=e4St(k); const it=e4Cur(k);
  if(!it) return `<details class="e4d" open><summary>${e4Ico("edit")} Edytor klocków (LEGO SPIKE)</summary><div class="e4-msg">Ta karta nie ma jeszcze opisu v2 — możesz utworzyć pusty szkic i zbudować klocki od zera.</div><div class="e4-bar" style="margin-top:6px"><button type="button" class="e4-pri" data-e4="mknew">${e4Ico("plus")} Utwórz opis v2</button></div></details>`;
  const idx=st.sel, e=s.data.effects[idx], v=it.cur, issues=e4Validate(v), errs=issues.filter(i=>i.l==="err"), dirty=it.dirtyNow(), ap=s.data.approved===true;
  const eff=e4Items(k); const L=Array.isArray(v.effects)?v.effects:[];
  const palCat=st.palCat||"combat", mtab=st.mtab||"blocks";
  const fl=v.flip, flN=fl&&e4obj(fl)?fl.n:null, w=v.when||{};
  let h=`<details class="e4d"${st.open!==false?" open":""}><summary>${e4Ico("edit")} Edytor klocków (LEGO SPIKE)</summary><div class="e4" data-mtab="${e4esc(mtab)}">`;
  h+=`<div class="sp-mtabs" role="tablist"><button type="button" data-e4="mtab" data-f="blocks" aria-pressed="${mtab==="blocks"}">Klocki</button><button type="button" data-e4="mtab" data-f="text" aria-pressed="${mtab==="text"}">Tekst i diff</button><button type="button" data-e4="mtab" data-f="test" aria-pressed="${mtab==="test"}">Karta i test</button></div>`;
  h+=`<div class="e4-src sp-z-text" aria-label="Tekst karty"><b>Oryginalny tekst karty</b>${e4esc(e.srcText||v.sentences&&v.sentences.join(" ")||"")}</div>`;
  if(eff.length>1) h+=`<div class="e4-tabs" role="group" aria-label="Efekt karty">${eff.map(i=>`<button type="button" data-e4="tab" data-ei="${i}" aria-pressed="${i===idx}">${e4esc(s.data.effects[i].name||("Efekt "+(i+1)))}</button>`).join("")}</div>`;
  h+=`<div class="e4-eng sp-z-test" role="status">${e4Ico(errs.length?"ban":"check")} <span>${e4esc(e4Engine(c,k,idx,it,issues))}</span></div>`;
  /* Plansza SPIKE: żółty klocek startowy (Hat) + zapięty stos kolorowych klocków */
  h+=`<div class="sp-canvas sp-z-blocks">`;
  h+=`<div class="sp-hat"><div class="sp-row"><span class="sp-lbl" style="font-size:13.5px">${e4Ico("play")} Kiedy</span>${e4sel(`data-e4="when"`,Object.keys(E4_WT),w.type||"on_use",t=>E4_WT[t]||t,"Moment działania")}${w.type==="lasting"?e4sel(`data-e4="window"`,Object.keys(E4_WIN),w.window,t=>E4_WIN[t]||t,"Czas trwania"):""}`;
  if(fl&&e4obj(fl)){
    h+=`<span class="sp-lbl">· Rzut:</span>${Number.isInteger(flN)?e4num(`data-e4="flipn"`,flN,"Liczba rzutów",1):`<span class="sp-lock">${e4esc(flN)}</span>`}<button type="button" class="sp-mini" data-e4="flipuntil" aria-pressed="${flN==="until_tails"}">do reszki</button><button type="button" class="sp-mini" data-e4="flipoff" aria-label="Usuń rzut">✕</button>`;
  } else {
    h+=`<button type="button" class="sp-mini" data-e4="flipon">+ Rzut monetą</button>`;
  }
  if(!v.requires) h+=`<button type="button" class="sp-mini" data-e4="gadd" data-sc="requires">+ Warunek zagrania</button>`;
  if(!v.condition) h+=`<button type="button" class="sp-mini" data-e4="gadd" data-sc="condition">+ Warunek efektu</button>`;
  h+=`</div>`;
  if(v.requires) h+=`<div class="sp-row"><span class="sp-lbl">Zagrania:</span>${e4GateHtml(v.requires,"requires",[])}<button type="button" class="sp-mini" data-e4="gdel" data-sc="requires">✕</button></div>`;
  if(v.condition) h+=`<div class="sp-row"><span class="sp-lbl">Efektu:</span>${e4GateHtml(v.condition,"condition",[])}${v.mode==="if"||v.mode==="only_if"?e4sel(`data-e4="mode"`,["if","only_if"],v.mode,m=>m==="if"?"jeśli":"tylko jeśli","Tryb"):""}<button type="button" class="sp-mini" data-e4="gdel" data-sc="condition">✕</button></div>`;
  h+=`</div>`;
  h+=L.map((x,i)=>e4Block(v,x,i,L.length)).join("")||`<div class="e4-msg" style="padding:10px 4px">Brak klocków — dodaj pierwszy klocek z palety poniżej.</div>`;
  h+=`</div>`;
  /* Paleta klocków LEGO SPIKE */
  h+=`<div class="sp-pal sp-z-blocks"><div class="sp-cats">${Object.entries(E4_CAT).map(([cid,cat])=>`<button type="button" class="sp-cat${palCat===cid?" on":""}" style="--cc:${cat.col}" data-e4="pcat" data-f="${cid}">${e4esc(cat.name)}</button>`).join("")}</div>`;
  const qList=E4_QUICK[palCat]||[]; const curC=E4_CAT[palCat]||E4_CAT.combat;
  h+=`<div class="sp-qgrid">${qList.map(q=>`<button type="button" class="sp-qbtn" style="--cc:${curC.col}" data-e4="eaddq" data-f="${q[0]}" data-sc="${q[2]==null?"":q[2]}" data-gp="${q[3]||""}">+ ${e4esc(q[1])}</button>`).join("")}</div></div>`;
  /* Zablokowane pola opisu (tylko jeśli istnieją) */
  const known=["id","card","kind","sentences","flip","requires","when","condition","mode","effects","approved","source"]; const lk=Object.keys(v).filter(x=>!known.includes(x));
  if(lk.length||(v.restrictions&&v.restrictions.length)) h+=`<div class="e4-bar sp-z-blocks">${(v.restrictions&&v.restrictions.length?[e4lock("restrictions",v.restrictions)]:[]).concat(lk.filter(x=>x!=="restrictions").map(x=>e4lock(x,v[x]))).join("")}</div>`;
  h+=`<div class="e4-v sp-z-test" role="status" aria-live="polite">${issues.length?issues.map(i=>`<div class="${i.l}">${e4esc(i.m)}</div>`).join(""):`<div class="ok">${e4Ico("check")} Opis jest poprawny.</div>`}</div>`;
  h+=`<div class="e4-bar"><button type="button" data-e4="undo"${it.undo.length?"":" disabled"}>${e4Ico("undo")} Cofnij</button><button type="button" data-e4="reset"${dirty?"":" disabled"}>${e4Ico("refresh")} Oryginał</button><button type="button" data-e4="try">${e4Ico("play")} Wypróbuj${dirty?" (szkic)":""}</button><button type="button" class="e4-pri" data-e4="save"${dirty&&!errs.length&&!st.busy?"":" disabled"}>${e4Ico("check")} Zapisz szkic</button></div>`;
  h+=`<div class="e4-msg" id="e4Msg" role="status">${e4esc(st.msg||(dirty?"Są niezapisane zmiany.":"Gotowy do edycji."))}</div>`;
  return h+`</div></details>`; }
/* ---------- montaż ---------- */
function e4Paint(){
  try{ if(!document.body.classList.contains("flow-mode")) return; const k=FLOW.sel; const card=document.querySelector("#flowDetail .fl-card"); if(!k||!card) return; e4Css(); const s=e4Sd(k);
    let host=document.getElementById("flowEd4e"); const body=card.querySelector(".fl-body")||card;
    if(!host||host.dataset.k!==k||!body.contains(host)){ if(host) host.remove(); host=document.createElement("section"); host.id="flowEd4e"; host.dataset.k=k; const sb=document.getElementById("flowSandboxBtn"), sv=document.getElementById("flowSave"); if(sb&&sb.parentNode) sb.parentNode.insertBefore(host,sb.nextSibling); else if(sv&&sv.parentNode) sv.parentNode.insertBefore(host,sv); else body.appendChild(host); }
    { const sb2=document.getElementById("flowSandboxBtn"); if(sb2&&sb2.parentNode&&sb2.nextSibling!==host) sb2.parentNode.insertBefore(host,sb2.nextSibling); }
    if(!s.loaded){ host.innerHTML=`<details class="e4d" open><summary>✏️ Edytor klocków</summary><div class="e4-msg">Sprawdzam zapis karty…</div></details>`; return; }
    if(!s.data){ host.innerHTML=`<details class="e4d" open><summary>${e4Ico("edit")} Edytor klocków (LEGO SPIKE)</summary><div class="e4-msg">Ta karta nie ma jeszcze zapisu na serwerze — możesz utworzyć szkic v2 od zera.</div><div class="e4-bar" style="margin-top:6px"><button type="button" class="e4-pri" data-e4="mknew">${e4Ico("plus")} Utwórz opis v2</button></div></details>`; return; }
    const act=document.activeElement, fid=act&&host.contains(act)?e4Fid(act):null; const sy=window.scrollY; host.innerHTML=e4Render(k); e4Restore(host,fid); if(fid&&window.scrollY!==sy) window.scrollTo(window.scrollX,sy);
  }catch(e){ console.error("edytor4e",e); } }
function e4Fid(el){ const a=el.dataset||{}; return el.tagName+"|"+["e4","ei","f","sc","gp","d"].map(x=>a[x]||"").join("|"); }
function e4Restore(host,fid){ if(!fid) return; const all=host.querySelectorAll("button,select"); for(const el of all){ if(e4Fid(el)===fid&&!el.disabled){ try{ el.focus({preventScroll:true}); }catch(e){} return; } } }
{ const _fp4=fsPaint; fsPaint=function(){ _fp4(); e4Paint(); }; }
{ const _fd4=flowDetail; flowDetail=function(){ _fd4(); e4Paint(); }; }
/* ---------- zapis (tylko szkic) ---------- */
function e4Build(k){
  const s=e4Sd(k), st=e4St(k); const d=e4cl(s.data); delete d.updatedAt; let any=false;
  for(const i of Object.keys(st.items)){ const it=st.items[i]; if(!it.dirtyNow()) continue; any=true; d.effects[i].v2=e4cl(it.cur); d.effects[i].v2stale=true; }
  if(!any) return null; d.approved=false; d.source="manual"; d.rev=s.rev; return d; }
async function e4Save(k){
  const s=e4Sd(k), st=e4St(k); const d=e4Build(k); if(!d) return; const it=e4Cur(k);
  const errs=e4Validate(it.cur).filter(i=>i.l==="err"); if(errs.length){ st.msg="Popraw błędy przed zapisem."; return e4Paint(); }
  if(s.data.approved===true&&!confirm("Ta karta jest zatwierdzona do gry. Zapis szkicu zdejmie zatwierdzenie (gra wróci do starego sposobu do ponownego zatwierdzenia). Zapisać szkic?")) return;
  const body=JSON.stringify(d); if(body.length>65000){ st.msg="Za duże (limit 64 KB)."; return e4Paint(); }
  st.busy=true; st.msg="Zapisuję…"; e4Paint();
  try{ const r=await fetch(FSURL(k),{method:"PUT",headers:{"Content-Type":"application/json"},body}); const j=await r.json().catch(()=>({})); st.busy=false;
    if(r.ok){ const saved=e4cl(d); s.rev=j.rev; s.data=Object.assign(saved,{rev:j.rev,updatedAt:j.updatedAt}); s.loaded=true; s.draft=null;
      try{ if(typeof FLOWX!=="undefined"){ if(FLOWX.drafts) FLOWX.drafts.set(k,s.data); if(FLOWX.saved) FLOWX.saved.delete(k); if(FLOWX.srv&&FLOWX.saved) FLOWX.srv.n=FLOWX.saved.size; } if(typeof window.cfDfRefresh==="function") window.cfDfRefresh(); }catch(e){}
      try{ if(window.CF11UI){ if(window.CF11UI.reg) delete window.CF11UI.reg[k]; if(window.CF11UI.regFlow) window.CF11UI.regFlow(s.data); } }catch(e){}
      const keep=st.sel; delete E4.ST[k]; const ns=e4St(k); ns.sel=keep; ns.msg="Zapisano SZKIC (wersja "+j.rev+"). Gra go pomija, dopóki nikt go nie zatwierdzi."; if(typeof toast==="function") toast("Szkic zapisany (gra go pomija)"); if(FLOW.sel===k) flowDetail(); else e4Paint(); return; }
    st.msg=r.status===409?"Ktoś zapisał tę kartę w międzyczasie – odśwież kartę i spróbuj ponownie.":"Serwer odrzucił zapis: "+(j.error||("HTTP "+r.status)); }
  catch(e){ st.busy=false; st.msg="Brak połączenia z serwerem: "+e.message; }
  e4Paint(); }
/* ---------- zdarzenia ---------- */
function e4Groot(v,sc){ if(sc==="requires") return v.requires; if(sc==="condition") return v.condition; const x=v.effects[+sc.slice(1)]; return x?x.condition:null; }
function e4Gref(v,sc,path){ let g=e4Groot(v,sc); for(const p of path){ if(!g) return null; const a=Array.isArray(g.args)?g.args:(g.arg?[g.arg]:[]); g=a[p]; } return g; }
function e4Act(el,ev){
  const k=FLOW.sel; if(!k) return; const a=el.dataset.e4;
  if(a==="mknew"){ if(e4MakeEmptyV2(k)) e4Paint(); return; }
  const st=e4St(k), it=e4Cur(k); if(!it) return; const v=it.cur;
  const ei=el.dataset.ei!==undefined?+el.dataset.ei:null, x=ei!=null?v.effects[ei]:null, f=el.dataset.f;
  const val=ev==="change"?el.value:null; const d=el.dataset.d?+el.dataset.d:0;
  const numStep=(o,key,min,max,step)=>{ const n=(typeof o[key]==="number"?o[key]:0)+d*step; return Math.max(min,Math.min(max,n)); };
  const gpath=el.dataset.gp?el.dataset.gp.split(".").filter(s=>s!=="").map(Number):[]; const sc=el.dataset.sc;
  let ch=true;
  switch(a){
    case "tab": st.sel=ei; ch=false; break;
    case "mtab": st.mtab=f||"blocks"; ch=false; break;
    case "undo": if(it.undo.length){ it.cur=JSON.parse(it.undo.pop()); st.msg=""; } else ch=false; break;
    case "reset": if(it.dirtyNow()){ e4Push(it); it.cur=e4cl(it.orig); st.msg="Przywrócono oryginał."; } break;
    case "try": (async()=>{ try{
      if(typeof window.cfSandboxStart!=="function") return;
      if(it.dirtyNow()){
        const m=await import("./src/edytor-m3.js").catch(()=>null);
        const ad=m&&await m.loadAdapter().catch(()=>null);
        const c=CARDS.find(x=>x.k===k), s0=e4Sd(k), effM=s0.data&&s0.data.effects&&s0.data.effects[st.sel];
        if(m&&ad&&c&&effM){
          const rec=m.recalcDraft(ad,c,effM,it.cur);
          if(rec&&rec.ok&&rec.eff){
            const draftFlow=Object.assign({},s0.data,{approved:true,effects:s0.data.effects.map((x,i)=>i===st.sel?rec.eff:x)});
            if(typeof FLOWX!=="undefined"&&FLOWX.saved) FLOWX.saved.set(k,draftFlow);
            window.cfSandboxStart(k);
            return;
          }
        }
      }
      window.cfSandboxStart(k);
    }catch(e){ console.error(e); } })(); ch=false; break;
    case "save": e4Save(k); return;
    case "flipon": e4Push(it); v.flip={n:1}; break;
    case "flipoff": e4Push(it); v.flip=null; break;
    case "flipn": e4Push(it); v.flip.n=numStep(v.flip,"n",1,20,1); break;
    case "flipuntil": e4Push(it); v.flip.n=v.flip.n==="until_tails"?1:"until_tails"; break;
    case "when": if(ev!=="change") return; e4Push(it); v.when=Object.assign({},v.when,{type:val}); if(val==="lasting"&&!v.when.window) v.when.window="opp_next_turn"; if(val!=="lasting") delete v.when.window; break;
    case "window": if(ev!=="change") return; e4Push(it); v.when=Object.assign({},v.when,{window:val}); break;
    case "mode": if(ev!=="change") return; e4Push(it); v.mode=val; break;
    case "gadd": e4Push(it); { const g={subject:"own_player",predicate:"cmp",var:"hand_size",op:">=",value:1}; if(sc==="requires") v.requires=g; else if(sc==="condition") v.condition=g; else v.effects[+sc.slice(1)].condition=g; } break;
    case "gdel": e4Push(it); if(sc==="requires") v.requires=null; else if(sc==="condition") v.condition=null; else delete v.effects[+sc.slice(1)].condition; break;
    case "gset": { if(ev!=="change") return; const g=e4Gref(v,sc,gpath); if(!g) return; e4Push(it); g[f]=val; } break;
    case "gstep": { const g=e4Gref(v,sc,gpath); if(!g||typeof g.value!=="number") return; e4Push(it); g.value=Math.max(0,Math.min(99,g.value+d)); } break;
    case "pcat": st.palCat=f; ch=false; break;
    case "eaddq": e4AddAct(it,f,sc===""?null:+sc,el.dataset.gp||"opp_active"); break;
    case "eadd": e4Add(it); break;
    case "edel": e4Del(it,ei); break;
    case "eup": e4Move(it,ei,-1); break;
    case "edn": e4Move(it,ei,1); break;
    case "eact": if(ev!=="change") return; e4Push(it); e4Defaults(x,val); break;
    case "eset": if(ev!=="change") return; e4Push(it); x[f]=val; break;
    case "estep": { const step=f==="n"?(E4_NUMSTEP[x.action]||1):1; e4Push(it); x[f]=numStep(x,f,f==="count"?1:0,9999,step); } break;
    case "eref": if(ev!=="change") return; e4Push(it); x[f]=+val; break;
    case "etog": e4Push(it); x[f]=!x[f]; break;
    case "edelf": e4Push(it); delete x[f]; break;
    case "eaddf": e4Push(it); if(f==="may"||f==="up_to") x[f]=true; else if(f==="if_succeeded") x[f]=ei>0?ei-1:(v.effects.length>1?1:0); else if(f==="condition") x.condition={subject:"own_player",predicate:"cmp",var:"hand_size",op:">=",value:1}; else if(f==="filter") x.filter=E4_FILT[0]; break;
    default: return; }
  if(ch&&a!=="undo"&&a!=="reset") st.msg="";
  e4Paint(); }
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("#flowEd4e button[data-e4]"); if(!b||b.disabled||!document.body.classList.contains("flow-mode")) return; e4Act(b,"click"); });
document.addEventListener("change",e=>{ const b=e.target.closest&&e.target.closest("#flowEd4e select[data-e4]"); if(!b||!document.body.classList.contains("flow-mode")) return; e4Act(b,"change"); });
document.addEventListener("toggle",e=>{ const d=e.target; if(d&&d.classList&&d.classList.contains("e4d")&&FLOW.sel){ const st=E4.ST[FLOW.sel]; if(st) st.open=d.open; } },true);
window.CF4E={fs:k=>fsSt(k),select:k=>{ FLOW.sel=k; flowDetail(); },card:k=>CARDS.find(c=>c.k===k),build:e4Build,validate:e4Validate,state:e4St,cur:e4Cur,paint:e4Paint,items:e4Items};
/* M3 (E1/E2/E3): leniwe podpięcie src/edytor-m3.js do panelu edytora 4E (tylko przy fladze edytor4e) */
{ const p0=e4Paint; let m3p=null;
  e4Paint=function(){ p0(); const k=FLOW.sel, box=document.getElementById("flowEd4e"); if(!k||!box) return;
    const st=e4St(k), it=e4Cur(k), s=e4Sd(k), c=CARDS.find(x=>x.k===k); if(!it||!s.data||!c) return;
    const effMeta=s.data.effects&&s.data.effects[st.sel]; if(!effMeta) return;
    let h=document.getElementById("flowEdM3"); if(!h){ h=document.createElement("div"); h.id="flowEdM3"; box.prepend(h); }
    (m3p||(m3p=import("./src/edytor-m3.js").catch(()=>{ m3p=null; return null; }))).then(m=>{ if(m&&FLOW.sel===k) m.renderM3Panel(h,c,effMeta,s.data,it.cur); }); }; }
/* flow-cf11-edytor4e-end */
