/* CardFlow 1.1g – P0: adapter offline  v2 -> IR  (FG.fromV2(par, card, opts)).
   Zero zmian w silniku: plik nie zależy od DOM ani od index.html (działa w node). Port normalize/validate/validate_text z lab/d1omni/cardflow_tools.py
   + ścisła walidacja (strict). Zasady (decyzje D1–D8 użytkownika):
   - bramka = {cat:"if", op:"gate", params:{g:<bramka v2>}}, flow: schema "cardflow/v1.1" + ir "1.1g", approved ZAWSZE false;
   - wartość spoza słownika / luka w danych => status "uncertain" (efekt nie gra: węzeł raw_unparsed, st:"raw"); nigdy tgtGuess;
   - after = tylko kolejność (sortowanie topologiczne), if_succeeded => if did, may => if may;
   - nazwy operacji z 4C (damage, heal, status, draw…) dostają kształt „legacy” tylko gdy nic nie wychodzi poza 4C; inaczej sufiks _v11,
     żeby kompilator 4C odrzucił węzeł z powodem (bezpieczny fallback na stary parser). */
(function(root){
"use strict";
const SET=s=>new Set(String(s).split(/\s+/).filter(Boolean));
const MAP=o=>Object.assign(Object.create(null),o);
const has=(o,k)=>o!=null&&typeof o==="object"&&Object.prototype.hasOwnProperty.call(o,k);
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const nul=v=>v===undefined?null:v;

/* ---------- słowniki (1:1 z cardflow_tools.py) ---------- */
const TARGET=SET("opp_active opp_bench opp_player own_active own_bench own_player this_pokemon both_active both_players attacker defender chosen attached_to other_effect all_pokemon");
const ACTION=SET("damage counters heal status draw draw_until search_deck look_top move_cards shuffle_into_deck shuffle_deck discard energy_attach energy_move energy_discard energy_provides lock prevent_damage prevent_effects reduce_damage hp_bonus switch gust evolve put_into_play reveal retreat_cost_mod attack_cost_mod prize_mod repeat_attack attack_again opp_choose_active use_attack_of modify_effect attack_fails retreat_no_effect choose knock_out prevent_ko set_hp end_turn move_counters set_weakness bench_size_mod ignore_effects evolve_same_turn no_stack devolve remove_status use_effect_of grant_attack other");
const PRED=SET("cmp has_energy is_type is_basic is_evolution in_zone in_play healed_this_turn knocked_out_by_attack has_special_condition ability_used tool_attached has_in_hand attack_declared played_card has_rule_box is_future damaged_by_attack has_tag entered_active_this_turn");
const WHEN=SET("on_use passive on_event lasting");
const EVENT=SET("knocked_out put_on_bench healed damaged end_of_turn attached evolved attack_declared retreat leaves_play tera_lost moved_to_bench moved_to_active card_played pokemon_checkup");
const ZONE=SET("hand deck top_of_deck bottom_of_deck discard prizes lost_zone in_play active bench looked_cards chosen_card attached");
const RTYPE=SET("no_stack once_per_game once_per_turn not_first_turn only_first_turn allow_first_turn not_if_put_this_turn attach_restriction");
const WINDOWS=SET("own_next_turn opp_next_turn until_end_of_turn while_in_play until_leaves_active");
const SYN_PRED=MAP({has_in_play:"in_play"});
const SYN_ACTION=MAP({reveal_hand:"reveal",damage_counters:"counters"});
const SYN_EVENT=MAP({attach_energy:"attached",end_turn:"end_of_turn",play_card:"card_played",played_card:"card_played",move_to_active:"moved_to_active",damage:"damaged",move_to_bench:"put_on_bench",put_in_play_on_bench:"put_on_bench",knock_out:"knocked_out",ko:"knocked_out",heal:"healed"});
const SYN_ZONE=MAP({attached_to:"attached",this_pokemon:"attached",own_hand:"hand",chosen:"chosen_card",discard_pile:"discard",bench_pokemon:"bench"});
const ZONE_TARGET=MAP({own_hand:"hand",own_deck:"deck",own_discard:"discard"});
const TAGS=new Set(["pokemon ex","ex","mega ex","mega evolution pokemon ex","mega evolution","tera","tera pokemon","hop's","lillie's","steven's","marnie's","n's","team rocket's","arven's","cynthia's","ethan's","misty's","iono's","larry's"]);
/* P3/W7: kanoniczne tagi – ta sama lista co CF11.canonTag w flow-cf11-core.js (adapter jest samodzielny, test cf11-gate-test pilnuje zgodności) */
const TAG_CANON={"pokemon ex":"ex","pokémon ex":"ex","ex":"ex","mega ex":"Mega","mega evolution pokemon ex":"Mega","mega evolution pokémon ex":"Mega","mega evolution":"Mega","mega":"Mega","tera":"Tera","tera pokemon":"Tera","tera pokémon":"Tera","tera ex":"Tera","tera pokemon ex":"Tera"};
function canonTag(t){ if(typeof t!=="string") return null; const k=t.trim().replace(/[’`]/g,"'"); const lo=k.toLowerCase(); if(has(TAG_CANON,lo)) return TAG_CANON[lo]; return /^[A-Z0-9][A-Za-z0-9.&\- ]*'s$/.test(k)?k:null; }
/* słowniki dodatkowe (strict) – ze schematu v2 */
const SUBJ=SET("this_pokemon own_active opp_active own_hand opp_player own_player stadium attached_to chosen source defender any attacker");
const VARS=SET("heads tails hand_size deck_size bench_count energy_count extra_energy prize_count damage_counters hp max_hp tool_count retreat_cost going_first attack_damage");
const CMP_OPS=SET("< <= == != >= >");
const STATUS=SET("Asleep Burned Confused Paralyzed Poisoned");
const LOCK_WHAT=SET("attack specific_attack retreat ability specific_ability play_item play_supporter play_stadium play_tool play_energy attach_energy evolve use_special_energy heal move_to_hand status move_counters tool_effects");
const DISCARD_WHAT=SET("all_tools tool energy all_energy special_energy all_attached pokemon_and_attached card_from_hand hand this_card top_of_deck stadium");
const PREVENT_FROM=SET("attacks abilities supporters items trainers all");
const PREVENT_WHO=SET("opp any");
const ACM_OPS=SET("+ - = ignore");
const ENERGY_TYPES=SET("G R W L P F D M N C Y all");
const SCOPES=SET("game turn each_player same_name");
const SCALE_PER=SET("heads tails bench_count tool_count energy_count damage_counters hand_size prize_count deck_size retreat_cost");
const SCALE_SUBJ=SET("this_pokemon own_active opp_active own_player opp_player both_players own opp own_all opp_all attached_to defender");
const SCALE_FILTER=[/^max_hp<=\d+$/,/^\{[A-Z]\}(?: or \{[A-Z]\})*$/];

/* ---------- normalize (port) ---------- */
function gate(w,n){
  if(!isObj(w)) return w;
  if(w.op==="AND"||w.op==="OR"||w.op==="NOT"){
    const a=(w.args||[]).map(x=>gate(x,n));
    if((w.op==="AND"||w.op==="OR")&&a.length===1) return a[0];
    const o=Object.assign({},w); o.args=a; return o; }
  const o=Object.assign({},w);
  if(o.predicate==="cmp"&&o.var==="tails"&&Number.isInteger(n)&&Number.isInteger(o.value)){
    const flip={"==":"==","!=":"!=",">=":"<=","<=":">=",">":"<","<":">"};
    if(has(flip,o.op)){ o.var="heads"; o.op=flip[o.op]; o.value=n-o.value; } }
  if(o.predicate==="cmp"&&o.var==="heads"&&o.op==="=="&&o.value==="n"){ o.var="tails"; o.value=0; }   /* Q6: „all heads” = tails==0 */
  return o; }
function synPred(w){
  if(!isObj(w)) return w;
  const o=Object.assign({},w);
  if(has(SYN_PRED,o.predicate)) o.predicate=SYN_PRED[o.predicate];
  if(o.predicate==="is_evolution"&&has(o,"stage")&&!has(o,"type")){ o.type=o.stage; delete o.stage; }   /* fala2 S78: Paldean Tauros – „Stage 1” jako type (silnik: c.stage===type, Stage 2 nie wchodzi) */
  if(o.predicate==="is_type"&&(TAGS.has(String(nul(o.type)===null?"":o.type).trim().toLowerCase())||canonTag(o.type))){ o.predicate="has_tag"; o.tag=o.type; delete o.type; }
  if(o.predicate==="has_tag"&&typeof o.tag==="string"){ const ct=canonTag(o.tag); if(ct) o.tag=ct; }   /* P3/W7: kanoniczne tagi (ex, Mega, Tera, Właściciel's) */
  if(Array.isArray(o.args)) o.args=o.args.map(synPred);
  return o; }
function normalize(x0){
  const x=clone(x0); const fl=isObj(x.flip)?x.flip:{}; const n=fl.n;
  const w=x.when; if(isObj(w)&&has(SYN_EVENT,w.event)) w.event=SYN_EVENT[w.event];
  for(const k of ["condition","requires"]) if(has(x,k)) x[k]=gate(synPred(x[k]),n);
  for(const e of (x.effects||[])){
    if(!isObj(e)) continue;
    if(has(e,"condition")) e.condition=gate(synPred(e.condition),n);
    if(has(SYN_ACTION,e.action)){ if(e.action==="reveal_hand"&&!has(e,"what")) e.what="hand"; e.action=SYN_ACTION[e.action]; }
    for(const zk of ["from","to"]) if(has(SYN_ZONE,e[zk])) e[zk]=SYN_ZONE[e[zk]];
    if(e.target==="own_all"||e.target==="opp_all"){ e.players=e.target==="own_all"?"own":"opp"; e.target="all_pokemon"; }
    if(has(ZONE_TARGET,e.target)){ if(!has(e,"notes")) e.notes="target zone: "+ZONE_TARGET[e.target]; e.target="own_player"; }
    if(e.action==="energy_provides"&&e.target==="this_pokemon") e.target="attached_to";
  }
  return x; }

/* ---------- validate (port 1:1; zwraca [pole, wartość]) ---------- */
function preds(w,acc){
  if(isObj(w)){
    if(has(w,"predicate")) acc.push([w.predicate,w]);
    if(w.op==="AND"||w.op==="OR"||w.op==="NOT") for(const a of (w.args||[])) preds(a,acc); }
  return acc; }
function validate(x){
  const bad=[]; const wt=isObj(x.when)?x.when:{};
  if(!WHEN.has(wt.type)) bad.push(["when.type",nul(wt.type)]);
  if(wt.event&&!EVENT.has(wt.event)) bad.push(["when.event",wt.event]);
  if(wt.type==="lasting"&&!WINDOWS.has(wt.window)) bad.push(["when.window",nul(wt.window)]);
  for(const e of (x.effects||[])){
    if(!isObj(e)){ bad.push(["effect","not-dict"]); continue; }
    if(!TARGET.has(e.target)) bad.push(["target",nul(e.target)]);
    if(!ACTION.has(e.action)) bad.push(["action",nul(e.action)]);
    for(const k of ["from","to"]) if(has(e,k)&&!(k==="from"&&e.action==="prevent_effects")&&!ZONE.has(e[k])) bad.push([k,nul(e[k])]);
    for(const [p,w] of preds(e.condition,[])){
      if(!PRED.has(p)) bad.push(["predicate",nul(p)]);
      else if(p==="prior_action_done") bad.push(["predicate","prior_action_done"]);
      else if(Object.keys(w).length<=3&&w.notes) bad.push(["predicate-only-in-notes",p+": "+String(w.notes).slice(0,60)]); }
  }
  for(const key of ["condition","requires"]){
    for(const [p,w] of preds(x[key],[])){
      if(!PRED.has(p)) bad.push(["predicate",nul(p)]);
      else if(Object.keys(w).length<=3&&w.notes) bad.push(["predicate-only-in-notes",p+": "+String(w.notes).slice(0,60)]); } }
  for(const r of (x.restrictions||[])) if(!RTYPE.has(r&&r.type)) bad.push(["restriction",nul(r&&r.type)]);
  return bad; }
function validateText(x,sentences){
  const bad=[]; const t=(sentences||[]).join(" ").toLowerCase();
  const effs=x.effects||[];
  const hasScale=!!x.scale||effs.some(e=>isObj(e)&&e.scale);
  if((t.includes("for each")||t.includes(" per "))&&!hasScale) bad.push(["missing-scale",'text has "for each"/"per"']);
  if(t.includes("flip")&&t.includes("coin")&&!x.flip) bad.push(["missing-flip","text flips coins"]);
  const w=isObj(x.when)?x.when:{};
  if(t.includes("next turn")&&w.type==="lasting"&&!w.window) bad.push(["missing-window","lasting without window"]);
  return bad; }

/* ---------- walidacja ścisła (ponad cardflow_tools.py) ---------- */
const EXPR_RE=/^\s*([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?|\d+)(\s*[-+*]\s*([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?|\d+))*\s*$/;
function exprOk(v){
  if(typeof v==="number") return Number.isFinite(v);
  if(typeof v!=="string"||!EXPR_RE.test(v)) return false;
  return (v.match(/[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?/g)||[]).every(t=>VARS.has(t.includes(".")?t.split(".")[1]:t)); }
const cmpRefOk=v=>isObj(v)&&Object.keys(v).length===2&&has(v,"subject")&&has(v,"var")&&SUBJ.has(v.subject)&&VARS.has(v.var);
function leaves(w,acc){
  if(isObj(w)){ if(w.op==="AND"||w.op==="OR"||w.op==="NOT") for(const a of (w.args||[])) leaves(a,acc); else acc.push(w); }
  return acc; }
function gateShape(w){ /* AND/OR/NOT: poprawna arność */
  const bad=[];
  (function r(g){ if(!isObj(g)) return; if(g.op&&g.predicate===undefined){ if(!["AND","OR","NOT"].includes(g.op)) bad.push("op "+g.op); else if(!Array.isArray(g.args)||!g.args.length) bad.push(g.op+" bez args"); else if(g.op==="NOT"&&g.args.length!==1) bad.push("NOT arność "+g.args.length); (g.args||[]).forEach(r); } })(w);
  return bad; }
function validateStrict(x){
  const R=[]; const add=(code,detail)=>R.push({code,detail:detail===undefined?"":String(detail).slice(0,120)});
  const effs=Array.isArray(x.effects)?x.effects:[];
  if(!effs.length) add("strict:no_effects","");
  if(has(x,"mode")&&x.mode!=="if"&&x.mode!=="only_if") add("strict:mode",x.mode);
  if(has(x,"flip")&&x.flip!==null){
    const n=isObj(x.flip)?x.flip.n:undefined;
    if(!(n==="until_tails"||(Number.isInteger(n)&&n>=1&&n<=10)||(typeof n==="string"&&VARS.has(n)))) add("strict:flip_n",JSON.stringify(x.flip)); }
  const gates=[]; for(const k of ["condition","requires"]) if(x[k]) gates.push([k,x[k]]);
  for(const e of effs) if(isObj(e)&&e.condition) gates.push(["effects[].condition",e.condition]);
  for(const r of (x.restrictions||[])) if(isObj(r)&&r.condition) gates.push(["restrictions[].condition",r.condition]);
  let coinVar=false;
  for(const [where,g] of gates){
    for(const m of gateShape(g)) add("strict:gate_shape",where+": "+m);
    for(const l of leaves(g,[])){
      if(!SUBJ.has(l.subject)) add("strict:subject",l.subject);
      if(l.predicate==="cmp"){
        if(!VARS.has(l.var)) add("strict:cmp_var",l.var);
        if(!CMP_OPS.has(l.op)) add("strict:cmp_op",l.op);
        if(!exprOk(l.value)&&!cmpRefOk(l.value)) add("strict:cmp_value",JSON.stringify(l.value));
        if(l.var==="heads"||l.var==="tails") coinVar=true; }
      if(l.predicate==="in_zone"&&!ZONE.has(l.zone)) add("strict:in_zone_zone",l.zone===undefined?"brak zone":l.zone);
      if(l.predicate==="is_type"&&!(typeof l.type==="string"&&l.type)) add("strict:is_type_type","");
      if(l.predicate==="has_tag"&&!(typeof l.tag==="string"&&l.tag)) add("strict:has_tag_tag","");
      if(l.predicate==="ability_used"&&!(typeof l.name==="string"&&l.name)) add("strict:ability_used_name",""); } }
  const idx=new Map(); effs.forEach((e,p)=>{ if(isObj(e)) idx.set(has(e,"i")?e.i:p,e); });
  const checkScale=(s,where)=>{
    if(!isObj(s)){ add("strict:scale_shape",where); return; }
    if(!SCALE_PER.has(s.per)) add("strict:scale_per",s.per);
    if(has(s,"subject")&&!SCALE_SUBJ.has(s.subject)) add("strict:scale_subject",s.subject);
    if(has(s,"filter")&&!(typeof s.filter==="string"&&SCALE_FILTER.some(re=>re.test(s.filter)))) add("strict:scale_filter",JSON.stringify(s.filter));
    if(s.per==="heads"||s.per==="tails") coinVar=true; };
  if(x.scale) checkScale(x.scale,"scale");
  for(const e of effs){
    if(!isObj(e)) continue;
    if(e.scale) checkScale(e.scale,"effects[].scale");
    const a=e.action;
    if(has(e,"n")&&!exprOk(e.n)&&!(a==="move_cards"&&e.from==="looked_cards"&&e.to==="hand"&&e.n==="any_number")&&!(a==="attack_cost_mod"&&e.n==="all")) add("strict:n",JSON.stringify(e.n));   /* P3d: "any_number" tylko w kształcie L2 (Roto-Stick) */
    if(["damage","counters","heal","draw","draw_until","prize_mod"].includes(a)&&!has(e,"n")&&!e.scale&&!x.scale) add("strict:n_missing",a);
    if(a==="damage"&&has(e,"op")&&!["+","-","x","="].includes(e.op)) add("strict:damage_op",e.op);
    if(a==="damage"&&has(e,"ignore")&&(!Array.isArray(e.ignore)||!e.ignore.length||!e.ignore.every(v=>v==="weakness"||v==="resistance"))) add("strict:damage_ignore",JSON.stringify(e.ignore));
    if(a==="status"&&!STATUS.has(e.cond)) add("strict:status_cond",e.cond);
    if(a==="lock"){ if(!LOCK_WHAT.has(e.what)) add("strict:lock_what",e.what); if(e.what==="specific_attack"&&!e.name) add("strict:lock_name",""); }
    if(a==="discard"){ const L=Array.isArray(e.what)?e.what:[e.what]; for(const w of L) if(!DISCARD_WHAT.has(w)) add("strict:discard_what",w); }
    if(a==="prevent_effects"){ if(!Array.isArray(e.from)||!e.from.length||!e.from.every(v=>typeof v==="string"&&PREVENT_FROM.has(v))) add("strict:prevent_effects_from",JSON.stringify(e.from)); if(has(e,"who")&&!PREVENT_WHO.has(e.who)) add("strict:prevent_effects_who",e.who); if(has(e,"exclude_damage")&&typeof e.exclude_damage!=="boolean") add("strict:prevent_effects_exclude_damage",JSON.stringify(e.exclude_damage)); }
    if(a==="attack_cost_mod"){ if(!ACM_OPS.has(e.op)) add("strict:attack_cost_mod_op",e.op); if(has(e,"n")&&!(Number.isInteger(e.n)||e.n==="all")) add("strict:attack_cost_mod_n",JSON.stringify(e.n)); if(has(e,"types")&&!ENERGY_TYPES.has(e.types)) add("strict:attack_cost_mod_types",JSON.stringify(e.types)); if(has(e,"attack_name")&&!(typeof e.attack_name==="string"&&e.attack_name.trim())) add("strict:attack_cost_mod_attack_name",JSON.stringify(e.attack_name)); }
    if((a==="reveal"||a==="shuffle_into_deck")&&has(e,"what")&&!ZONE.has(e.what)) add("strict:what_not_zone",a+": "+e.what);
    if(!["discard","lock","reveal","shuffle_into_deck"].includes(a)&&has(e,"what")){ const L=Array.isArray(e.what)?e.what:[e.what]; for(const w of L) if(!(typeof w==="string"&&/^[a-z][a-z0-9_]*$/.test(w))) add("strict:what_prose",a+": "+w); }
    if(e.target==="all_pokemon"&&!["own","opp","both"].includes(e.players)) add("strict:players",e.players);
    if(has(e,"scope")&&["opp_bench","own_bench"].includes(e.target)&&!["each","chosen"].includes(e.scope)) add("strict:bench_scope",e.scope);
    if(e.target==="chosen"&&has(e,"owner")&&!["own","opp","any"].includes(e.owner)) add("strict:chosen_owner",e.owner);
    for(const k of ["after","if_succeeded","replaces"]) if(has(e,k)){ if(!idx.has(e[k])||idx.get(e[k])===e) add("strict:ref",k+"="+e[k]); }
    if(has(e,"timing")&&!["before_damage","after_damage","end_of_turn","start_of_turn"].includes(e.timing)) add("strict:timing",e.timing);
    if(has(e,"when")){ const w=e.when; if(!isObj(w)||!WHEN.has(w.type)) add("strict:effect_when",JSON.stringify(w)); else { if(w.event&&!EVENT.has(w.event)) add("strict:effect_when_event",w.event); if(w.type==="lasting"&&!WINDOWS.has(w.window)) add("strict:effect_when_window",nul(w.window)); } }
    if(has(e,"replaces")&&!e.condition) add("strict:replaces_without_condition","i="+e.i);
  }
  for(const r of (x.restrictions||[])){
    if(!isObj(r)) continue;
    if(has(r,"scope")&&!SCOPES.has(r.scope)) add("strict:restriction_scope",r.scope);
    if(has(r,"applies_to")&&!idx.has(r.applies_to)) add("strict:restriction_applies_to",r.applies_to); }
  if(coinVar&&!(isObj(x.flip)&&x.flip.n!==undefined)) add("strict:coin_var_without_flip","");
  return R; }

/* P2 (U2/P2-5): pomocnik wyboru ataku z karty dla obrażeń bazowych (najpierw dokładna nazwa, potem tekst zdań, potem jedyny atak; dla „N+” także jedyny atak z sufiksem + gdy brak nazwy lub podano nazwę karty) */
function findBaseAtk(card,name,sents,plusOnly){
  if(!card||!Array.isArray(card.at)) return null;
  if(name){ const ex=card.at.find(a=>a.n===name); if(ex) return ex; }
  if(sents&&sents.length){ const txt=normWs(sents.join(" ")); const tm=card.at.filter(a=>normWs(a.e)===txt); if(tm.length===1) return tm[0]; }
  if(name&&name!==card.n) return null;
  if(card.at.length===1) return card.at[0];
  if(plusOnly){ const pm=card.at.filter(a=>/^\d+\+$/.test(String(a.d||"").trim())); if(pm.length===1) return pm[0]; }
  return null; }

/* P2 (U2/P2-5): atak „N+” bez bloku `damage =` – adapter dodaje węzeł bazowy z liczbą z karty (silnik zeruje ctx.X przed fazą D, więc bez niego tracimy N) */
function baseDamageItem(effs,card,name,kind,sents){ if(kind!=="attack"||!card||!Array.isArray(card.at)) return null;
  const dm=effs.filter(e=>e.action==="damage"&&e.target==="opp_active");
  if(!dm.some(e=>e.op==="+")||dm.some(e=>e.op===undefined||e.op==="="||e.op==="x")) return null;
  const at=findBaseAtk(card,name,sents,true); const m=at&&/^(\d+)\+$/.exec(String(at.d||"").trim()); if(!m) return null;
  return mkItem("effect","damage",{n:+m[1],mod:"+",tgt:"opp_active"}); }

/* P5 / bloker #2: atak z drukowanym obrażeniem „N” (>0, nie „N+”) i BEZ bazowego efektu damage na opp_active w v2 – silnik zeruje ctx.X przed fazą D, więc flow bez węzła damage zadałby 0.
   Dodajemy węzeł bazowy z liczbą z karty. Dla `lasting` idzie przed `lastingNode`; poza `lasting` po ewentualnych elementach attack_fails / before_damage (w przeciwnym razie na początku). */
function plainBaseItem(effs,card,name,kind,sents){ if(kind!=="attack"||!card||!Array.isArray(card.at)||effs.some(e=>e.action==="damage"&&(!e.target||e.target==="opp_active")&&e.op!=="+")&&!(sents&&/this attack's base damage is \d+/i.test(sents.join(" ")))) return null;   /* 49: „base damage is N” = nadpisanie, baza z karty zostaje */
  const at=findBaseAtk(card,name,sents,false); const m=at&&/^(\d+)$/.exec(String(at.d||"").trim()); if(!m||+m[1]<=0) return null;
  return mkItem("effect","damage",Object.assign({n:+m[1],tgt:"opp_active"},(sents&&/this attack's base damage is \d+/i.test(sents.join(" ")))?{b49:1}:{})); }   /* 49: znacznik bazy przy „base damage is N” (silnik dopuszcza wtedy 2. blok obrażeń w bramce) */
function isBeforeDamageItem(it){
  if(!it) return false;
  if(it.op==="attack_fails"||(it.p&&(it.p.timing==="before_damage"||it.p.before_damage===true))) return true;
  if(Array.isArray(it.then)&&it.then.some(isBeforeDamageItem)) return true;
  if(Array.isArray(it.else)&&it.else.some(isBeforeDamageItem)) return true;
  return false; }
function isRevealChosen(it){
  if(!it) return false;
  if(it.op==="reveal"&&it.p&&it.p.what==="chosen_card") return true;
  if((it.op==="did"||it.op==="may")&&Array.isArray(it.then)&&it.then.length===1) return isRevealChosen(it.then[0]);
  return false; }

/* did: ref na efekt (po aliasie replaces) + alt = lista zastąpionych (U3, P2): wynik efektu zastąpionego też liczy się jako „zrobione” */
function didP(ref,alias){ return alias.has(ref)?{ref:alias.get(ref),alt:[ref],src:"v2"}:{ref,src:"v2"}; }

/* ---------- topologia (after / if_succeeded) ---------- */
function topo(effs,alias){
  const key=e=>e.i, byI=new Map(effs.map(e=>[e.i,e]));
  const dep=new Map(effs.map(e=>[e.i,new Set()]));
  for(const e of effs){ for(const k of ["after","if_succeeded"]) if(has(e,k)){ const d=alias.has(e[k])?alias.get(e[k]):e[k]; if(d!==e.i&&byI.has(d)) dep.get(e.i).add(d); }
    if(has(e,"replaces")){ const r=byI.get(e.replaces); if(r) for(const k of ["after","if_succeeded"]) if(has(r,k)){ const d=alias.has(r[k])?alias.get(r[k]):r[k]; if(d!==e.i) dep.get(e.i).add(d); } } }
  const done=new Set(), out=[]; let left=effs.slice().sort((a,b)=>a.i-b.i);
  while(left.length){ const nx=left.find(e=>[...dep.get(e.i)].every(d=>done.has(d))); if(!nx) return {order:null,cycle:left.map(e=>e.i)}; out.push(nx); done.add(nx.i); left=left.filter(e=>e!==nx); }
  return {order:out}; }

/* ---------- budowa IR ---------- */
const KNOWN4C=SET("onAttack onPlay once_per_turn first_turn_ok flip damage damage_plus damage_per self_damage damage_to heal status discard_energy mill draw draw_until shuffle_deck discard_hand choose_cards move_card lock switch_self switch_gust counters listen_damaged shield");
const STRUCT_KEYS=SET("i sentence target action notes role after if_succeeded may replaces condition when");
/* Fala 3.1: wspólny parser filtrów kart (flow-cf11-f.js). Brak parsera (strona bez bloku 3.1) = filtr nierozumiany = blocker jak dotąd. */
const CF11F_=(()=>{ try{ if(root&&root.CF11F) return root.CF11F; if(typeof require==="function") return require("./flow-cf11-f.js"); }catch(e){} return null; })();
const filterOk=f=>!!(CF11F_&&CF11F_.usable(f));
const R34=(()=>{ try{ if(root&&root.CF11T34) return root.CF11T34; if(typeof require==="function") return require("./flow-cf11-34.js"); }catch(e){} return null; })();   /* Fala 3.4 */
const R52=(()=>{ try{ if(root&&root.CF11T52) return root.CF11T52; if(typeof require==="function") return require("./flow-cf11-52.js"); }catch(e){} return null; })();   /* Fala 5.2 */
const R35B=(()=>{ try{ if(root&&root.CF11T35B) return root.CF11T35B; if(typeof require==="function") return require("./flow-cf11-35b.js"); }catch(e){} return null; })();   /* Fala 3.5b */
const R33=(()=>{ try{ if(root&&root.CF11T33) return root.CF11T33; if(typeof require==="function") return require("./flow-cf11-33.js"); }catch(e){} return null; })();   /* Fala 3.3: reguły pasywne -> bloki rule */
try{ if(typeof require==="function") require("./flow-cf11-35c.js"); }catch(e){}   /* Fala 3.5c: nakładka na CF11T33.post */
try{ if(typeof require==="function") require("./flow-cf11-45.js"); }catch(e){}   /* Fala 4.5: reguły pasywne Fali 2 */
const R39=(()=>{ try{ if(root&&root.CF11T39) return root.CF11T39; if(typeof require==="function") return require("./flow-cf11-39.js"); }catch(e){} return null; })();   /* Fala 3.9 */
const R50=(()=>{ try{ if(root&&root.CF11T50) return root.CF11T50; if(typeof require==="function") return require("./flow-cf11-50.js"); }catch(e){} return null; })();   /* Noc 5.0 */
const R42=(()=>{ try{ if(root&&root.CF11T42) return root.CF11T42; if(typeof require==="function") return require("./flow-cf11-42.js"); }catch(e){} return null; })();   /* Noc 4.2 */
const R51=(()=>{ try{ if(root&&root.CF11T51) return root.CF11T51; if(typeof require==="function") return require("./flow-cf11-51.js"); }catch(e){} return null; })();   /* noc51 */
const R43B=(()=>{ try{ if(root&&root.CF11T43B) return root.CF11T43B; if(typeof require==="function") return require("./flow-cf11-43b.js"); }catch(e){} return null; })();   /* noc43 */
const R43=(()=>{ try{ if(root&&root.CF11T43) return root.CF11T43; if(typeof require==="function") return require("./flow-cf11-43.js"); }catch(e){} return null; })();   /* noc43 */
const R53=(()=>{ try{ if(root&&root.CF11T53) return root.CF11T53; if(typeof require==="function") return require("./flow-cf11-53.js"); }catch(e){} return null; })();   /* Fala 5.3 */
const R48=(()=>{ try{ if(root&&root.CF11T48) return root.CF11T48; if(typeof require==="function") return require("./flow-cf11-48.js"); }catch(e){} return null; })();   /* Fala 4.8 */
const R44B=(()=>{ try{ if(root&&root.CF11T44B) return root.CF11T44B; if(typeof require==="function") return require("./flow-cf11-44b.js"); }catch(e){} return null; })();   /* Fala 4.4b */
const R44=(()=>{ try{ if(root&&root.CF11T44) return root.CF11T44; if(typeof require==="function") return require("./flow-cf11-44.js"); }catch(e){} return null; })();   /* Fala 4.0 */
const R40=(()=>{ try{ if(root&&root.CF11T40) return root.CF11T40; if(typeof require==="function") return require("./flow-cf11-40.js"); }catch(e){} return null; })();   /* Fala 4.0 */
const R49=(()=>{ try{ if(root&&root.CF11T49) return root.CF11T49; if(typeof require==="function") return require("./flow-cf11-49.js"); }catch(e){} return null; })();   /* łatka 49 */
const R38A=(()=>{ try{ if(root&&root.CF11T38A) return root.CF11T38A; if(typeof require==="function") return require("./flow-cf11-38a.js"); }catch(e){} return null; })();   /* Fala 3.8a */
const R37=(()=>{ try{ if(root&&root.CF11T37) return root.CF11T37; if(typeof require==="function") return require("./flow-cf11-37.js"); }catch(e){} return null; })();   /* Fala 3.7 */
const FILT4C=MAP({"Supporter":"supporter","Item":"item","Basic Pokémon":"basicP","Pokémon":"pokemon","Basic Energy":"basicE","Energy":"energy","Stadium":"stadium"});
const TO4C=MAP({hand:"hand",bench:"bench",top_of_deck:"deck_top",discard:"discard"});
const SCALABLE=SET("damage counters heal draw prize_mod hp_bonus");
const POKE_TARGETING=SET("damage counters heal status knock_out move_counters energy_attach energy_move energy_discard devolve evolve put_into_play set_hp hp_bonus prevent_damage reduce_damage");
const DMG_ACT=SET("damage damage_plus damage_per damage_v11 damage_plus_v11");
const DS_OPS=SET("damage damage_plus damage_per damage_v11 damage_plus_v11 flip once_per_turn first_turn_ok");
const gop=n=>KNOWN4C.has(n)?n+"_v11":n;

function usesCoin(g){ return leaves(g,[]).some(l=>l.var==="heads"||l.var==="tails"); }
function extras(e,allowed){ return Object.keys(e).filter(k=>!STRUCT_KEYS.has(k)&&!allowed.includes(k)); }
function params(e,extra){ const p={}; for(const k of Object.keys(e)) if(!STRUCT_KEYS.has(k)) p[k]=clone(e[k]); return Object.assign(p,extra||{}); }
function mkItem(cat,op,p,e,extra){ const it=Object.assign({cat,op,p:p||{},st:"ok"},extra||{}); if(e){ if(e.sentence!==undefined) it.s=e.sentence; if(e.notes) it.t=String(e.notes); } return it; }

/* cel (tgt) bez zgadywania: zwraca {tgt} albo {why} */
function tgtOf(e,ctx){
  const t=e.target;
  switch(t){
    case "opp_active": return {tgt:"opp_active"};
    case "own_active": return {tgt:"my_active"};
    case "this_pokemon": return {tgt:"this"};
    case "defender": case "attacker": case "attached_to": case "both_active": case "own_player": case "opp_player": case "both_players": case "other_effect": return {tgt:t};
    case "all_pokemon": return {tgt:{own:"each_mine",opp:"each_opp",both:"each_both"}[e.players]||null,why:["own","opp","both"].includes(e.players)?null:"players"};
    case "chosen":
      if(has(e,"owner")) return {tgt:"chosen",owner:e.owner};
      if(!POKE_TARGETING.has(e.action)||ctx.priorChoose||ctx.onEvent) return {tgt:"chosen"};
      return {why:"chosen_owner_missing"};
    case "opp_bench": case "own_bench": {
      const side=t==="opp_bench"?"opp":"my";
      if(["gust","switch"].includes(e.action)||e.scope==="chosen") return {tgt:side+"_bench_any"};
      if(e.scope==="each") return {tgt:side+"_bench_each"};
      return {why:"bench_scope_ambiguous"}; }
    default: return {why:"target "+t}; } }

/* efekt v2 -> lista elementów drzewa (korpus, bez opakowań) */
function bodyOf(e,ctx,R,eff){
  const a=e.action; const T=tgtOf(e,ctx);
  if(T.why){ R.push({code:"build:"+(T.why.startsWith("target")?"target":T.why),detail:"i="+e.i+" "+a+"/"+e.target,layer:"build"}); }
  const tgt=T.tgt||null; const own=T.owner?{owner:T.owner}:{};
  const I={i:e.i};
  const sc=eff.scale;       /* scale po przypisaniu (efekt lub akapit) */
  const mk=(op,p,ex)=>mkItem(e.role==="cost"?"cost":"effect",op,Object.assign({},p,I),e,ex);
  const gen=()=>mk(gop(a),Object.assign(params(e),{tgt},own,sc?{scale:clone(sc)}:{}));
  switch(a){
    case "damage": {
      const ex=extras(e,["n","op","scale","ignore"]); const ok=typeof e.n==="number"&&e.target==="opp_active"&&!ex.length;
      const ign=Array.isArray(e.ignore)&&e.ignore.length?{ignore:clone(e.ignore)}:null;
      const perHeads=sc&&sc.per==="heads"&&Object.keys(sc).every(k=>k==="per");
      if(ok&&e.op==="x"&&perHeads) return [mk("damage_per",Object.assign({n:e.n,each:"heads",tgt:"opp_active"},ign))];
      if(ok&&!sc&&(e.op==="="||e.op===undefined)) return [mk("damage",Object.assign({n:e.n,mod:"",tgt:"opp_active"},ign))];
      if(ok&&!sc&&e.op==="+") return [mk("damage_plus",Object.assign({n:e.n,tgt:"opp_active"},ign))];
      if(e.target==="this_pokemon"&&!sc&&!e.each&&Number.isInteger(e.n)&&(e.op===undefined||e.op==="=")&&!extras(e,["n","op"]).length) return [mk("self_damage",{n:e.n})];
      return [mk(e.op==="+"?"damage_plus_v11":"damage_v11",Object.assign(params(e),{tgt,mod:e.op==="x"?"x":e.op==="+"?"+":e.op==="-"?"-":""},own,sc?{scale:clone(sc)}:{}))]; }
    case "counters":
      if(!sc&&typeof e.n==="number"&&e.n>=1&&e.n<=30&&!extras(e,["n"]).length&&(e.target==="opp_active"||e.target==="this_pokemon"))
        return [mk("counters",{n:e.n,target:e.target==="this_pokemon"?"self":"opp_active",tgt})];
      return [gen()];
    case "heal":
      if(!sc&&typeof e.n==="number"&&!extras(e,["n"]).length&&e.target==="this_pokemon") return [mk("heal",{n:e.n,target:"self",tgt})];
      return [gen()];
    case "status":
      if(!sc&&STATUS.has(e.cond)&&!extras(e,["cond"]).length&&(e.target==="opp_active"||e.target==="this_pokemon"||e.target==="attacker"))
        return [mk("status",{who:e.target==="opp_active"?"opp":e.target==="attacker"?"attacker":"self",s:[e.cond.toLowerCase()],tgt})];
      return [gen()];
    case "draw": case "draw_until":
      if(!sc&&e.target==="own_player"&&typeof e.n==="number"&&!extras(e,["n"]).length) return [mk(a,{n:e.n})];
      return [gen()];
    case "shuffle_deck":
      if(!extras(e,["who"]).length&&(e.target==="own_player"||e.target==="opp_player")&&(e.who===undefined||e.who==="own"||e.who==="opp")) return [mk("shuffle_deck",{who:e.target==="opp_player"?"opp":"me"})];
      return [gen()];
    case "switch":
      if(e.target==="own_active"&&e.from==="bench"&&typeof e.filter==="string"&&/^[A-Z][A-Za-z.\- ]*'s$/.test(e.filter)&&(e.scope===undefined||e.scope==="chosen")&&!extras(e,["from","to","filter","scope"]).length) return [mk("switch_self",{with:"my_bench:1",filter:{name_prefix:e.filter}})];   /* P2 (U5): filtr tylko na Ławce */
      if(e.target==="own_active"&&e.from==="bench"&&!extras(e,["from","to"]).length) return [mk("switch_self",{with:"my_bench:1"})];
      return [gen()];
    case "gust":
      if(e.target==="opp_bench"&&!extras(e,[]).length) return [mk("switch_gust",{target:"opp_bench:1"})];
      return [gen()];
    case "shuffle_into_deck":
      if(e.target==="own_player"&&(e.what==="hand"||e.from==="hand")&&!extras(e,["what","from"]).length) return [mk("shuffle_into_deck",{what:"hand",tgt:"own_player"})];   /* P2 (U4): normalizacja from:"hand" */
      return [gen()];
    case "search_deck": {
      const f=FILT4C[e.filter]; const ex=extras(e,["n","up_to","to","filter"]); const sfx=ex.length||sc?"_v11":"";
      const ch=mk("choose_cards"+sfx,{who:e.target==="own_player"?"me":(tgt||"?"),zone:"deck",filter:f||(has(e,"filter")?e.filter:"any"),min:e.up_to?0:(typeof e.n==="number"?e.n:1),max:typeof e.n==="number"?e.n:1,out:"sel"});
      const mv=mk("move_card"+sfx,{ref:"$sel",to:has(TO4C,e.to)?TO4C[e.to]:(e.to||"hand")});
      if(ex.length) ch.p.extra=ex;
      return [ch,mv]; }
    case "prevent_effects":
      return [mk("prevent_effects",{from:clone(e.from),who:e.who||"opp",exclude_damage:e.exclude_damage!==false,tgt})];
    default: return [gen()]; } }

function gateItem(g,then,gid){ const p={g:clone(g),src:"v2"}; if(gid!==undefined) p.gid=gid; return {cat:"if",op:"gate",p,st:"ok",then,else:null}; }
function isD(it){ if(it.cat==="if") return [...(it.then||[]),...(it.else||[])].every(isD); return DS_OPS.has(it.op); }

function layout(tree,kind,trigOp,trigP){
  const nodes=[], edges=[]; let id=0; const nid=()=>"n"+(++id);
  const T={id:nid(),cat:"trigger",op:trigOp,params:trigP||{},st:"ok",x:0,y:0,d:0}; nodes.push(T);
  function lay(list,col,row,parent,out,d){ let prev=null,c=col,rows=1,maxc=col;
    for(const st of list){ st.id=nid(); const n={id:st.id,cat:st.cat,op:st.op,params:st.p,st:st.st,x:c,y:row,d:d,s:st.s}; if(st.t) n.t=st.t; nodes.push(n);
      edges.push({from:prev||parent,out:prev?"flow":out,to:n.id,in:"flow"});
      let w=1,h=1;
      if(st.then||st.else){ let br=row+1,cm=c+1; if(st.then&&st.then.length){ const a=lay(st.then,c+1,br,n.id,"then",d+1); br+=a.rows; cm=Math.max(cm,a.maxc+1); } if(st.else&&st.else.length){ const a=lay(st.else,c+1,br,n.id,"else",d+1); br+=a.rows; cm=Math.max(cm,a.maxc+1); } w=cm-c; h=br-row; }
      rows=Math.max(rows,h); prev=n.id; c+=w; maxc=Math.max(maxc,c-1); }
    return {rows,maxc}; }
  const L=lay(tree,1,0,T.id,"flow",0);
  return {nodes,edges,cols:L.maxc+1,rows:L.rows}; }

/* przewidywana wykonywalność po P1–P5 wg planu (tylko szacunek, nie dotyczy dzisiejszego kompilatora) */
const EXEC_ACT=SET("damage counters heal status draw draw_until shuffle_deck search_deck discard switch gust lock prevent_damage prevent_effects reduce_damage prize_mod reveal shuffle_into_deck move_cards look_top attack_fails");
/* P3d: strefa looked_cards – kształty wykonywalne (lustro CF11M.opOk; poza nimi blocker "looked:<akcja>") */
const LK_FILT2=new Set(["Pokémon","Pokemon","Energy","Basic Energy","Supporter","Item","Tool","Stadium","Trainer"]);
const posN=v=>Number.isInteger(v)&&v>=1&&v<=10;
function lookedShapeOk(e){
  switch(e.action){
    case "look_top": if(!posN(e.n)) return false;
      if(e.target==="own_player") return !extras(e,["n","from"]).length&&(!has(e,"from")||e.from==="bottom_of_deck");
      return e.target==="opp_player"&&!extras(e,["n"]).length;
    case "move_cards": if(e.target!=="own_player") return false;
      if(e.to==="hand") return (posN(e.n)||e.n==="any_number")&&!extras(e,["from","to","n","filter"]).length&&(!has(e,"filter")||LK_FILT2.has(e.filter));
      return e.to==="bottom_of_deck"&&(!has(e,"n")||posN(e.n))&&!extras(e,["from","to","n"]).length;
    case "shuffle_into_deck": return e.target==="own_player"&&!extras(e,["from"]).length;
    case "reveal": return e.what==="chosen_card"&&e.target==="own_player"&&!extras(e,["what"]).length;
  } return true; }
const EXEC_PRED=SET("cmp in_play is_type has_tag is_basic is_evolution has_energy has_rule_box tool_attached has_special_condition in_zone healed_this_turn knocked_out_by_attack");
const EXEC_VARS=SET("heads tails hand_size prize_count bench_count energy_count extra_energy damage_counters");
const EXEC_SUBJ=SET("attacker this_pokemon own_active opp_active defender chosen own_hand opp_player own_player stadium any");
const SUCCESS_ACT=SET("draw draw_until search_deck discard switch gust damage counters status heal shuffle_deck prize_mod shuffle_into_deck move_cards");   /* P3b: move_cards = źródło if_succeeded (tabela sukcesu CF11M) */
const EXEC_WINDOW=SET("opp_next_turn own_next_turn until_end_of_turn");
const EXEC_LOCK=SET("attack retreat status move_counters tool_effects");
const EXEC_DISCARD=SET("energy all_energy all_attached pokemon_and_attached hand card_from_hand");
/* Fala 3.2: obrażenia w wybrany cel – wykonuje je blok `snipe` (funkcje starego toru splitAtk/pick). Kształt ŚCISŁY: atak, [koszt/skutek poprzedzający: odrzucenie całej Energii | N Energii z siebie | potasowanie całej przypiętej Energii do talii], potem „d obrażeń w 1–3 Pokémony rywala” (Aktywny ze Słabością/Odpornością, Ławka bez). */
/* Fala 3.2: knocked_out_by_attack tylko jako „w ostatniej turze rywala” (koLast starego toru: p.koNT===T-1, przedrostek nazwy) */
function koShapeOk(l){ const f=l.filter; const tag=typeof f==="string"?f:(f&&typeof f==="object"&&Object.keys(f).length===1&&typeof f.tag==="string"?f.tag:undefined);
  return l.subject==="own_player"&&l.during==="opp_last_turn"&&(f===undefined||(typeof tag==="string"&&/^[A-Z0-9][A-Za-z0-9.&\- ]*'s$/.test(tag)))&&Object.keys(l).every(k=>["subject","predicate","during","filter","notes"].includes(k)); }
/* Fala 3.2: „ten atak nic nie robi” – tylko brzmienia, które stary tor wykonuje tak samo (fx.coinNo „Flip a coin. If tails…”, fx.need „Lunatone”); reszta (S144, S153…) zostaje uczciwie zablokowana */
const FICKLE_COND=JSON.stringify({op:"NOT",args:[{op:"OR",args:[{subject:"opp_player",predicate:"cmp",var:"prize_count",op:"==",value:3},{subject:"opp_player",predicate:"cmp",var:"prize_count",op:"==",value:4}]}]});
function attackFailsOk(x,e,kind){
  if(kind!=="attack"||!x||x.mode!=="if"||x.requires||(x.restrictions||[]).length||e.target!=="this_pokemon"||has(e,"if_succeeded")||has(e,"after")||extras(e,[]).length) return false;
  const S=(x.sentences||[]).map(String), L=x.effects||[];
  if(S.length===1&&S[0]==="If your opponent doesn't have exactly 3 or 4 Prize cards remaining, this attack does nothing."&&L.length===1&&L[0]===e&&!has(e,"condition")&&JSON.stringify(x.condition)===FICKLE_COND&&!x.flip) return true;   /* Fala 3.2b: fx.fickle */
  if(S.length===2&&S[0]==="Flip a coin."&&S[1]==="If tails, this attack does nothing."&&L.length===1&&L[0]===e&&x.flip&&x.flip.n===1&&!has(e,"condition")) return true;
  if(S.length===2&&S[0]==="If you don't have Lunatone on your Bench, this attack does nothing."&&S[1]==="This attack's damage isn't affected by Weakness or Resistance."&&L.length===2&&L[0]===e&&L[1].action==="damage"&&L[1].target==="opp_active"&&Number.isInteger(L[1].n)&&has(e,"condition")) return true;
  return false; }
/* Fala 3.2: „w następnej turze rywal nie może zagrywać Itemów” = fx.noItem starego toru */
function itemLockOk(x,e,kind){ const S=(x.sentences||[]).map(String), L=x.effects||[];
  return kind==="attack"&&e.what==="play_item"&&e.target==="opp_player"&&x.mode==="if"&&!x.flip&&!x.requires&&!x.condition&&!(x.restrictions||[]).length&&x.when&&x.when.type==="lasting"&&x.when.window==="opp_next_turn"
    &&L.length===1&&L[0]===e&&S.length===1&&S[0]==="During your opponent's next turn, they can't play any Item cards from their hand."&&!extras(e,["what"]).length; }
/* Fala 3.2b: „W Twojej następnej turze ten Pokémon nie może użyć X” = f.rest/f.restA starego toru (fx.rest; blok rest_self) */
function restLockOk(x,e,kind){ const S=(x.sentences||[]).map(String), L=x.effects||[]; let m;
  return kind==="attack"&&e.what==="specific_attack"&&e.target==="this_pokemon"&&typeof e.name==="string"&&x.mode==="if"&&!x.flip&&!x.requires&&!x.condition&&!(x.restrictions||[]).length&&x.when&&x.when.type==="lasting"&&x.when.window==="own_next_turn"
    &&L.length===1&&L[0]===e&&S.length===1&&(m=S[0].match(/^During your next turn, this Pokémon can't use (.+)\.$/))&&m[1]===e.name&&!extras(e,["what","name"]).length; }
function snipeOk(x,e,kind){
  if(kind!=="attack"||!x||x.mode!=="if"||x.flip||x.requires||x.condition||(x.restrictions||[]).length) return false;
  const L=x.effects||[]; if(L.length<1||L.length>2||L[L.length-1]!==e) return false;
  if(e.action!=="damage"||has(e,"each")||has(e,"if_succeeded")||has(e,"condition")||e.role||!Number.isInteger(e.n)||e.n<10||e.n%10) return false;
  const wr=Array.isArray(e.ignore)&&e.ignore.length===2&&e.ignore.includes("weakness")&&e.ignore.includes("resistance");
  let ok=false;
  if(e.target==="chosen"&&e.owner==="opp"&&!has(e,"scope")&&!has(e,"op")&&!has(e,"scale")&&!has(e,"ignore")&&(!has(e,"count")||[1,2,3].includes(e.count))&&!extras(e,["n","count","owner"]).length) ok=true;   /* d obrażeń w N Pokémonów rywala → snipe */
  else if(e.target==="opp_bench"&&e.scope==="chosen"&&(!has(e,"count")||e.count===1)){   /* 1 z Ławki rywala → snipe_bench */
    if(wr&&!has(e,"op")&&!has(e,"scale")&&!extras(e,["n","count","scope","ignore"]).length) ok=true;
    else if(!has(e,"count")&&e.op==="x"&&e.scale&&e.scale.per==="damage_counters"&&e.scale.subject==="defender"&&Object.keys(e.scale).length===2&&(!has(e,"ignore")||wr)&&!extras(e,["n","scope","ignore","op","scale"]).length) ok=true; }
  if(!ok) return false;
  if(L.length===1) return !has(e,"after");
  const a=L[0]; if(e.after!==0||a.i!==0||a.target!=="this_pokemon"||has(a,"if_succeeded")||has(a,"may")||has(a,"condition")) return false;
  if(a.action==="discard"&&a.what==="all_energy") return !extras(a,["what"]).length;
  if(a.action==="discard"&&a.what==="energy"&&Number.isInteger(a.n)&&a.n>=1) return !extras(a,["what","n","role"]).length&&(!a.role||a.role==="cost");
  if(a.action==="shuffle_into_deck"&&a.from==="attached"&&a.what==="attached"&&a.filter==="all_energy") return !extras(a,["from","what","filter"]).length;
  return false; }
function snipeIgnoreOk(x,kind){
  if(kind!=="attack"||!x||x.mode!=="if"||x.flip||x.requires||x.condition||(x.restrictions||[]).length) return false;
  const L=x.effects||[]; if(L.length!==2) return false; const [d,g]=L;
  const wr=Array.isArray(d.ignore)&&d.ignore.length===2&&d.ignore.includes("weakness")&&d.ignore.includes("resistance");
  return d.action==="damage"&&d.target==="chosen"&&d.owner==="opp"&&wr&&Number.isInteger(d.n)&&d.n>=10&&d.n%10===0&&[1,2,3].includes(d.count)&&!has(d,"op")&&!has(d,"scale")&&!has(d,"scope")&&!has(d,"after")&&!has(d,"if_succeeded")&&!d.role&&!extras(d,["n","ignore","count","owner"]).length
    &&g.action==="ignore_effects"&&g.target==="chosen"&&g.owner==="opp"&&g.after===0&&!has(g,"if_succeeded")&&!has(g,"condition")&&!extras(g,["owner"]).length; }
/* Fala 3.2b: KOPIA accelShape z flow-cf11-32b.js (adapter jest wczytywany też jako goły tekst – bez require);ten sam kształt sprawdza A9/A10 w cf11-32b-test.js */
const ACCEL32B=(function(){
"use strict";
const keysIn=null; const API={teraOn:false};
const SYMT={G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",N:"Dragon",C:"Colorless"};
const STRUCT=["i","sentence","notes","if_succeeded","after","may","condition"];
const ex=(e,ok)=>Object.keys(e).filter(k=>!STRUCT.includes(k)&&!ok.includes(k)).length===0;
const REQ_TERA=r=>r&&r.subject==="own_player"&&r.predicate==="in_play"&&r.filter&&Object.keys(r.filter).length===1&&r.filter.tag==="Tera"&&Object.keys(r).length===3;
/* v2 (par z adaptera: sentences, requires, effects, restrictions, flip, condition, when, mode) → A albo null */
function accelShape(v){
  if(!v||v.kind!=="trainer"&&v.kind!=="item"&&v.kind!=="supporter") return null;
  if(v.flip||v.condition||(v.restrictions||[]).length||(v.mode&&v.mode!=="if")||!v.when||v.when.type!=="on_use") return null;
  const L=v.effects||[], S=(v.sentences||[]).map(String); if(L.length!==1) return null; const e=L[0];
  if(e.action!=="energy_attach"||e.from!=="discard"||has(e,"after")||has(e,"if_succeeded")||has(e,"may")||has(e,"condition")) return null;
  const last=S[S.length-1]||""; let m;
  const base={n:1,each:false,from:"discard",types:[],only:[],tera:false,owner:"",cond:false,coin:0,ends:false,often:false,onEvo:false,self:false};
  if(S.length===1&&!v.requires&&e.target==="own_bench"&&e.scope==="chosen"&&e.n===1&&!has(e,"count")&&!has(e,"up_to")&&ex(e,["target","scope","from","n","action","filter"])){
    if((m=last.match(/^Attach a Basic \{([GRWLPFDMN])\} Energy card from your discard pile to 1 of your Benched \{\1\} Pokémon\.$/))&&e.filter==="Basic {"+m[1]+"} Energy") return Object.assign(base,{types:[SYMT[m[1]]],only:[SYMT[m[1]]],bench:1});
    if((m=last.match(/^Attach a Basic Energy card from your discard pile to 1 of your Benched ([A-Z][A-Za-z]*'s) Pokémon\.$/))&&e.filter==="Basic Energy to "+m[1].replace("é","e")+" Pokemon") return Object.assign(base,{owner:m[1],bench:1}); }
  if(API.teraOn&&S.length===2&&REQ_TERA(v.requires)&&e.target==="own_bench"&&e.scope==="chosen"&&e.n===1&&e.count===2&&e.up_to===true&&e.filter==="Basic Energy"&&ex(e,["target","scope","from","n","count","up_to","action","filter"])
     &&(m=last.match(/^Choose up to (2) of your Benched \{([GRWLPFDMNC])\} Pokémon and attach a Basic Energy card from your discard pile to each of them\.$/))) return Object.assign(base,{only:[SYMT[m[2]]],tera:true,bench:1,multi:2});
  if(S.length===2&&v.requires&&v.requires.subject==="own_player"&&v.requires.predicate==="cmp"&&v.requires.var==="prize_count"&&v.requires.op===">"&&JSON.stringify(v.requires.value)==='{"subject":"opp_player","var":"prize_count"}'&&Object.keys(v.requires).length===5&&e.target==="chosen"&&e.owner==="own"&&e.n===2&&e.up_to===true&&e.filter==="Basic Energy"&&!has(e,"count")&&ex(e,["target","owner","from","n","up_to","action","filter"])
     &&(m=last.match(/^Attach up to (2) Basic Energy cards from your discard pile to 1 of your (Stage 2|Stage 1|Basic) Pokémon\.$/))) return Object.assign(base,{n:2,stage:m[2]});
  return null; }

return {accelShape,API}; })();
function blockersOf(x,eff,kind){
  if(R52&&R52.evOk(x,kind)) return [];   /* 5.2: zdolność po obrażeniach od ataku */
  if(R35B&&R35B.evOk(x,kind)) return [];   /* 3.5b: on_event w kształcie obsługiwanym przez CF11T35B (o wykonaniu decyduje kompilator silnika) */
  const B=new Set();
  if(kind!=="attack"&&kind!=="trainer"&&!(kind==="ability"&&(x.when||{}).type==="on_use")) B.add("kind:"+kind);   /* Fala 3.4: zdolność aktywowana (onActivate) – o wykonaniu decyduje kształt w silniku */
  const w=x.when||{};
  if(w.type==="on_event") B.add("when:on_event"); if(w.type==="passive") B.add("when:passive");
  if(w.type==="lasting"&&!EXEC_WINDOW.has(w.window)) B.add("window:"+w.window);
  if(x.mode==="only_if") B.add("mode:only_if");
  const checkG=g=>{ for(const l of leaves(g,[])){ if(!EXEC_PRED.has(l.predicate)) B.add("pred:"+l.predicate); if(l.predicate==="knocked_out_by_attack"&&!koShapeOk(l)) B.add("pred:knocked_out_by_attack"); if(l.predicate==="cmp"&&!EXEC_VARS.has(l.var)) B.add("var:"+l.var); if(l.predicate==="cmp"&&isObj(l.value)){ if(!EXEC_SUBJ.has(l.value.subject)) B.add("subject:"+l.value.subject); if(!EXEC_VARS.has(l.value.var)) B.add("var:"+l.value.var); } if(!EXEC_SUBJ.has(l.subject)) B.add("subject:"+l.subject); } };
  for(const k of ["condition","requires"]) if(x[k]){ if(k==="condition"&&w.type==="lasting"&&x.mode!=="only_if"){ const sp=splitEvent(x[k]); if(sp.ev){ if(sp.rest) checkG(sp.rest); continue; } } checkG(x[k]); }   /* P5: liść zdarzeniowy podniesiony do lasting.ev nie jest blockerem */
  const byI=new Map((x.effects||[]).map(e=>[e.i,e]));
  const accelOK=(kind==="trainer"&&!!ACCEL32B.accelShape(Object.assign({},x,{kind:"trainer"})))||(kind==="ability"&&!!R34&&R34.abAccelOk(x));   /* 3.4: akcelerator zdolności (CF11T34.abAccelOk) */   /* Fala 3.2b: energy_attach z kupki w Trenerze = blok accel_do (stary akcelerator), tylko kształty ścisłe */
  const snipeIE=snipeIgnoreOk(x,kind);   /* Fala 3.2: „d obrażeń w N Pokémonów, bez Słabości/Odporności/efektów” (Iron Crown) */
  for(const e of x.effects||[]){
    if(snipeIE) continue;
    if(accelOK&&e.action==="energy_attach") continue;
    if(!EXEC_ACT.has(e.action)) B.add("act:"+e.action);
    if(e.condition) checkG(e.condition);
    if(e.action==="lock"&&e.what&&!EXEC_LOCK.has(e.what)&&!itemLockOk(x,e,kind)&&!restLockOk(x,e,kind)) B.add("lock:"+e.what);
    if(e.action==="discard"){ for(const w2 of (Array.isArray(e.what)?e.what:[e.what])) if(!EXEC_DISCARD.has(w2)) B.add("discard:"+w2); }
    if(has(e,"if_succeeded")){ const s=byI.get(e.if_succeeded); if(s&&!SUCCESS_ACT.has(s.action)) B.add("did_on:"+s.action); }
    if(e.when&&e.when.type==="on_event") B.add("when:on_event");
    if(e.when&&e.when.type==="lasting"&&!EXEC_WINDOW.has(e.when.window)) B.add("window:"+e.when.window);
    if(e.target==="chosen"&&e.action!=="counters"&&e.action!=="damage") B.add("tgt:chosen_"+e.action);
    /* Fala 3.0: uczciwe blokery kształtów, których silnik NIE wykonuje (kompilator: „damage_v11 bez scale”, attack_fails, heal_v11); zdjąć dopiero po teście równoważności w cf11-30-test.js */
    if(e.action==="damage"&&(e.target==="chosen"||e.scope==="chosen"||((e.target==="opp_bench"||e.target==="any_opp")&&e.scope))&&!snipeOk(x,e,kind)) B.add("dmg:chosen_target");   /* Fala 3.2: snipeOk = jedyny kształt wykonywany przez blok snipe (flow-cf11-32.js) */
    if(e.action==="attack_fails"&&!(x.when&&x.when.type==="lasting")&&!attackFailsOk(x,e,kind)) B.add("act:attack_fails");
    if(e.action==="heal"&&e.target!=="this_pokemon") B.add("heal:target_"+e.target);
    if(e.action==="search_deck"&&!FILT4C[e.filter]&&!filterOk(e.filter)) B.add("filter:text");   /* Fala 3.1: filtr rozumiany przez CF11F.parse (ten sam parser co silnik) przestaje być blokerem */
    if((e.action==="look_top"||((e.action==="move_cards"||e.action==="shuffle_into_deck")&&e.from==="looked_cards")||(e.action==="reveal"&&(e.what==="looked_cards"||(e.what==="chosen_card"&&e.target==="own_player"))))&&!lookedShapeOk(e)) B.add("looked:"+e.action); }
  for(const r of x.restrictions||[]){
    if(!["once_per_turn","not_first_turn","allow_first_turn"].includes(r.type)) B.add("restr:"+r.type);
    else if(r.scope&&r.scope!=="turn"&&!(kind==="ability"&&r.type==="once_per_turn"&&r.scope==="same_name")) B.add("restr_scope:"+r.scope);
    else { /* P4: engine egzekwuje tylko restrykcje bez applies_to; condition tylko przy allow_first_turn; once_per_turn tylko w Trenerze */
      if(has(r,"applies_to")&&r.applies_to!=null) B.add("restr_ap:"+r.type);
      if(has(r,"condition")&&r.condition!=null){ if(r.type!=="allow_first_turn") B.add("restr_ap:"+r.type+"_condition"); else checkG(r.condition); }
      if(r.type==="once_per_turn"&&kind!=="trainer"&&kind!=="ability") B.add("restr_kind:once_per_turn"); } }
  /* P4: requires = warunek zagrania sprawdzany przed wyborem (bez monet i bez chosen) */
  if(x.requires) for(const l of leaves(x.requires,[])){ if(l.subject==="chosen") B.add("req:chosen"); if(l.predicate==="cmp"&&(l.var==="heads"||l.var==="tails")) B.add("req:coin_"+l.var); }
  return R37&&R37.ok(x,kind)?[]:[...B]; }   /* 3.7: dokładne kształty wykonywane przez blok x37 (o wykonaniu decyduje kompilator silnika) */
try{ ACCEL32B.API.teraOn=true; }catch(e){}   /* 3.8a: S16 Glass Trumpet (wymaga Pokémona Tera) */
{ const b50=blockersOf; blockersOf=function(x,eff,kind){ return (R50&&R50.ok(x,kind))?[]:b50(x,eff,kind); }; }   /* 5.0: kształty CF11T50.ok */
{ const b42=blockersOf; blockersOf=function(x,eff,kind){ return (R42&&R42.ok(x,kind))?[]:b42(x,eff,kind); }; }   /* 4.2: kształty CF11T42.ok */
{ const b51x=blockersOf; blockersOf=function(x,eff,kind){ return (R51&&R51.ok(x,kind))?[]:b51x(x,eff,kind); }; }   /* noc51: kształty CF11T51.ok */
{ const b43x=blockersOf; blockersOf=function(x,eff,kind){ return (R43B&&R43B.ok(x,kind))?[]:b43x(x,eff,kind); }; }   /* noc43: kształty CF11T43B.ok */
{ const b40x=blockersOf; blockersOf=function(x,eff,kind){ return (R43&&R43.ok(x,kind))?[]:b40x(x,eff,kind); }; }   /* noc43: kształty CF11T43.ok */
{ const b53=blockersOf; blockersOf=function(x,eff,kind){ return (R53&&R53.ok(x,kind))?[]:b53(x,eff,kind); }; }   /* 5.3: szkice zdolności z tabeli CF11T53 */
{ const b48=blockersOf; blockersOf=function(x,eff,kind){ return (R48&&R48.ok(x,kind))?[]:b48(x,eff,kind); }; }   /* 4.8: szkice zdolności z tabeli CF11T48 */
{ const b44=blockersOf; blockersOf=function(x,eff,kind){ return (R44B&&R44B.ok(x,kind))?[]:b44(x,eff,kind); }; }   /* 4.4b: szkice zdolności z tabeli CF11T44B */
{ const b44=blockersOf; blockersOf=function(x,eff,kind){ return (R44&&R44.ok(x,kind))?[]:b44(x,eff,kind); }; }   /* 4.0: kształty CF11T44.ok */
{ const b40=blockersOf; blockersOf=function(x,eff,kind){ return (R40&&R40.ok(x,kind))?[]:b40(x,eff,kind); }; }   /* 4.0: kształty CF11T40.ok */
{ const b38=blockersOf; blockersOf=function(x,eff,kind){ return (R38A&&R38A.ok(x,kind))?[]:b38(x,eff,kind); }; }   /* 3.8a: kształty CF11T38A.ok */
{ const b39=blockersOf; blockersOf=function(x,eff,kind){ return (R39&&R39.ok(x,kind))?[]:b39(x,eff,kind); }; }   /* 3.9: szkice zdolności z tabeli CF11T39.T39 */

function fail(par,code,detail){ return {id:par&&par.id,status:"uncertain",reasons:[{code,detail:String(detail).slice(0,200),layer:"internal"}],warnings:[],cardKey:null,flow:null,effect:null,exec:{ok:false,blockers:[]},ops:[]}; }

function fromV2(par,card,opts){ if(R49) par=R49.tag(par,opts); const r=fromV2_0(par,card,opts); return R33?R33.post(r,par,opts):r; }   /* 49: owner Stadionu wg zdania */   /* Fala 3.3 */
function fromV2_0(par,card,opts){
  GID_SEQ=0;
  opts=opts||{};
  let x;
  try{ x=normalize(par); }catch(err){ return fail(par,"internal:normalize",err&&err.message); }
  const R=[], W=[];
  try{
    const sents=opts.sentences||par.sentences||null;
    const kind=x.kind;
    if(x.uncertain) R.push({code:"v2:uncertain",detail:String(x.uncertain).slice(0,200),layer:"gap"});
    if(x.schema_gap) R.push({code:"v2:schema_gap",detail:String(x.schema_gap).slice(0,200),layer:"gap"});
    for(const [f,v] of validate(x)) R.push({code:"vocab:"+f,detail:String(v),layer:"vocab"});
    if(sents) for(const [f,v] of validateText(x,sents)) R.push({code:"text:"+f,detail:String(v),layer:"text"});
    else W.push("brak zdań: validate_text pominięte");
    for(const r of validateStrict(x)) R.push(Object.assign(r,{layer:"strict"}));
    if(!["attack","ability","trainer","energy","tool","stadium"].includes(kind)) R.push({code:"strict:kind",detail:String(kind),layer:"strict"});
    /* karta */
    let cardKey=null, cardName=x.card;
    if(card&&card.k){ cardKey=card.k; cardName=card.n||x.card; }
    else if(card&&Array.isArray(card.ambiguous)){ R.push({code:"card:ambiguous",detail:card.ambiguous.join(","),layer:"card"}); }
    else R.push({code:"card:unresolved",detail:x.card+" / "+(opts.name||"?"),layer:"card"});
    /* --- budowa --- */
    const effs=(x.effects||[]).filter(isObj).map((e,p)=>Object.assign({i:p},e));
    const byI=new Map(effs.map(e=>[e.i,e]));
    const alias=new Map(); for(const e of effs) if(has(e,"replaces")&&byI.has(e.replaces)) alias.set(e.replaces,e.i);
    const T=topo(effs,alias);
    if(!T.order) R.push({code:"build:cycle",detail:T.cycle.join(","),layer:"build"});
    /* scale */
    const scaleOf=new Map(); for(const e of effs) if(e.scale) scaleOf.set(e.i,e.scale);
    if(x.scale){ const cand=effs.filter(e=>typeof e.n==="number"&&!e.scale&&SCALABLE.has(e.action));
      if(cand.length===1) scaleOf.set(cand[0].i,x.scale); else R.push({code:"build:scale_ambiguous",detail:cand.length+" kandydatów",layer:"build"}); }
    let tree=[], trigOp="onAttack", trigP={};
    if(T.order){
      const w=x.when||{};
      const onEvent=w.type==="on_event";
      const bodies=new Map(); const wrapNoRepl=(e)=>{
        const ctx={priorChoose:effs.some(o=>o.action==="choose"&&o.i<e.i),onEvent};
        let cur=bodyOf(e,ctx,R,{scale:scaleOf.get(e.i)});
        if(e.may) cur=[{cat:"if",op:"may",p:{prompt:"Zrobić to? ("+e.action+")",i:e.i,src:"v2"},st:"ok",then:cur,else:null,s:e.sentence}];
        return cur; };
      const full=(e,ownCond)=>{ /* korpus + may + condition + did + when */
        let cur=wrapNoRepl(e);
        if(ownCond&&e.condition) cur=[gateItem(e.condition,cur)];
        if(has(e,"if_succeeded")) cur=[{cat:"if",op:"did",p:didP(e.if_succeeded,alias),st:"ok",then:cur,else:null,s:e.sentence}];
        return cur; };
      const items=[];
      for(const e of T.order){
        if(alias.has(e.i)) continue;             /* zastąpiony: wchodzi do else efektu zastępującego */
        let cur;
        if(has(e,"replaces")&&byI.has(e.replaces)){
          const rep=byI.get(e.replaces);
          cur=[gateItem(e.condition,wrapNoRepl(e))]; cur[0].else=full(rep,true);
          if(has(e,"if_succeeded")) cur=[{cat:"if",op:"did",p:didP(e.if_succeeded,alias),st:"ok",then:cur,else:null,s:e.sentence}];
        } else cur=full(e,true);
        if(e.when){ const ew=e.when; const wn=ew.type==="lasting"?lastingItem(ew,effs,e):{cat:"effect",op:"on_event",p:{event:ew.event,who:ew.who,during:ew.during,optional:ew.optional},st:"ok",s:e.sentence};
          items.push(wn); }
        items.push(...cur); }
      /* reveal(chosen_card) przed move_card(to:"hand") dla search_deck: choose_cards → [did →] reveal → move_card(to:"hand") */
      for(let k=0;k+1<items.length;k++){
        const prev=k>0?items[k-1]:null;
        if((items[k].op==="move_card"||items[k].op==="move_card_v11")&&items[k].p&&items[k].p.to==="hand"
           &&prev&&(prev.op==="choose_cards"||prev.op==="choose_cards_v11")&&prev.p&&prev.p.i===items[k].p.i
           &&isRevealChosen(items[k+1])){
          const tmp=items[k]; items[k]=items[k+1]; items[k+1]=tmp; k++; } }
      /* pre: restrykcje wykonywalne w IR */
      const pre=[]; const rs=x.restrictions||[];
      for(const r of rs){ if(r.type==="once_per_turn"&&(!r.scope||r.scope==="turn")&&!has(r,"applies_to")) pre.push({cat:"cost",op:"once_per_turn",p:{},st:"ok"});
        if(r.type==="allow_first_turn"&&!r.condition) pre.push({cat:"effect",op:"first_turn_ok",p:{},st:"ok"}); }
      const flipN=isObj(x.flip)?x.flip.n:undefined;
      const flipItem=flipN===undefined?null:{cat:"effect",op:"flip",p:flipN==="until_tails"?{until:"tails"}:Object.assign({n:flipN},typeof flipN==="string"&&isObj(x.flip)?Object.assign(x.flip.subject?{subject:x.flip.subject}:{},x.flip.filter?{filter:x.flip.filter}:{}):{}),st:"ok"};
      const sp=(w.type==="lasting"&&x.mode!=="only_if"&&x.condition)?splitEvent(x.condition):null;   /* P5 (U4) */
      const g=(x.mode==="only_if")?null:(sp&&sp.ev?sp.rest:x.condition);
      const lastingNode=w.type==="lasting"?lastingItem(w,effs,null,x,sp&&sp.ev):null;
      const plainBase=baseDamageItem(effs,card,opts.name,kind,sents)||plainBaseItem(effs,card,opts.name,kind,sents);      /* P2 (U2 „N+”) / P5 bloker #2 („N”) – zawsze poza bramką akapitu */
      const gated=its=>g?partition(its,g,kind):its;
      if(lastingNode){
        if(g&&usesCoin(g)){
          if(sp&&sp.ev) tree=[...pre,...(plainBase?[plainBase]:[]),lastingNode,...(flipItem?[flipItem]:[]),...gated(items)];
          else tree=[...pre,...(plainBase?[plainBase]:[]),...(flipItem?[flipItem]:[]),...gated([lastingNode,...items])];
        }
        else tree=[...pre,...(plainBase?[plainBase]:[]),lastingNode,...gated([...(flipItem?[flipItem]:[]),...items])];
      } else {
        const gatedItems=gated(items);
        let insertAfter=-1;
        for(let k=0;k<gatedItems.length;k++) if(isBeforeDamageItem(gatedItems[k])) insertAfter=k;
        const withPlain=plainBase?(insertAfter>=0?[...gatedItems.slice(0,insertAfter+1),plainBase,...gatedItems.slice(insertAfter+1)]:[plainBase,...gatedItems]):gatedItems;
        tree=[...pre,...(flipItem?[flipItem]:[]),...withPlain];
      }
      /* wyzwalacz */
      trigOp=kind==="attack"?"onAttack":kind==="trainer"?"onPlay":"passive";
      if(w.type==="on_event"){ trigOp="onEvent"; trigP={event:w.event,who:w.who,during:w.during}; if(w.event==="knocked_out") trigOp="onKO"; if(w.event==="put_on_bench") trigOp="onBench"; if(w.event==="evolved") trigOp="onEvolve"; }
      else if(kind==="ability"&&(w.type==="on_use"||w.type==="lasting")) trigOp="onActivate";
      else if(w.type==="passive"&&kind!=="attack"&&kind!=="trainer") trigOp="passive";
      if(w.optional) trigP.may=true;
      Object.keys(trigP).forEach(k=>trigP[k]===undefined&&delete trigP[k]);
    }
    const bl=blockersOf(x,null,kind);
    const draft=T.order?layout(tree,kind,trigOp,trigP):null;
    const uncertain=R.length>0;
    const name=opts.name||(card&&card.n)||x.card;
    const srcText=(sents||[]).join(" ");
    const sentArr=(sents||[]).map(t=>({t,st:uncertain?"raw":"ok"}));
    const eff={id:"e1",kind,name,srcText,sents:sentArr,v2:x,v2stale:false};
    if(x.requires) eff.requires=clone(x.requires);
    if(x.mode==="only_if") eff.onlyIf=clone(x.condition);
    if((x.restrictions||[]).length) eff.restrictions=clone(x.restrictions);
    if(uncertain||!draft){
      const why=R.map(r=>r.code+(r.detail?"="+r.detail:"")).join("; ").slice(0,500);
      const raw={id:"n2",cat:"raw_unparsed",op:"raw_unparsed",params:{text:why,reasons:R.map(r=>r.code)},st:"raw",x:1,y:0,d:0};
      eff.nodes=[{id:"n1",cat:"trigger",op:trigOp,params:{},st:"ok",x:0,y:0,d:0},raw];
      eff.edges=[{from:"n1",out:"flow",to:"n2",in:"flow"}]; eff.cols=2; eff.rows=1; eff.status="raw";
      if(draft) eff.draft={nodes:draft.nodes,edges:draft.edges};
    } else { eff.nodes=draft.nodes; eff.edges=draft.edges; eff.cols=draft.cols; eff.rows=draft.rows; eff.status="full"; }
    const feats=new Set(); for(const n of (draft?draft.nodes:[])){ if(n.op==="gate") feats.add("gate"); if(n.op==="did"||n.op==="may") feats.add("res"); if(n.params&&n.params.scale) feats.add("scale"); if(n.op==="lasting") feats.add("window"); }
    const flow={schema:"cardflow/v1.1",ir:"1.1g",features:[...feats],cardKey,cardName,source:"v2",approved:false,effects:[eff]};
    return {id:x.id,status:uncertain?"uncertain":"ok",reasons:R,warnings:W,cardKey,cardName,name,kind,flow,effect:eff,
      exec:{ok:!uncertain&&bl.length===0,blockers:uncertain?[]:bl},
      ops:(draft?draft.nodes:[]).filter(n=>n.cat!=="trigger").map(n=>n.cat+":"+n.op)};
  }catch(err){ const r=fail(par,"internal:build",(err&&err.stack||err)); return r; } }

/* P5 (U4): predykaty ZDARZENIOWE (attack_declared, damaged_by_attack) w bramce akapitu `lasting` to zdarzenie okna, nie stan – podnosimy je do lasting.p.ev/p.who.
   Tylko liść na najwyższym poziomie (sam liść albo bezpośredni argument AND); dokładnie jeden taki liść; reszta bramki (stan) zostaje. Inaczej bez zmian (blocker pred:...). */
const EV_PRED=SET("attack_declared damaged_by_attack");
function splitEvent(g){
  if(!isObj(g)) return {ev:null,rest:g};
  if(g.predicate!==undefined) return EV_PRED.has(g.predicate)&&g.subject?{ev:{predicate:g.predicate,subject:g.subject},rest:null}:{ev:null,rest:g};
  if(g.op!=="AND"||!Array.isArray(g.args)) return {ev:null,rest:g};
  const evs=g.args.filter(a=>isObj(a)&&a.predicate!==undefined&&EV_PRED.has(a.predicate)&&a.subject);
  if(evs.length!==1) return {ev:null,rest:g};
  const rest=g.args.filter(a=>a!==evs[0]);
  return {ev:{predicate:evs[0].predicate,subject:evs[0].subject},rest:rest.length===0?null:rest.length===1?rest[0]:Object.assign({},g,{args:rest})}; }

function lastingItem(w,effs,e,x,evl){
  const win=w.window; const defn=effs.some(o=>o.target==="defender")||(x&&leaves(x.condition,[]).some(l=>l.subject==="defender"))||(e&&e.target==="defender");
  const m={opp_next_turn:{until:"opp_turn_end",bind:defn?"defender":"this_instance"},own_next_turn:{until:"my_next_turn_end"},until_end_of_turn:{until:"turn_end"},until_leaves_active:{until:"none",ends_on:["to_bench","evolve","leave_play"]},while_in_play:{until:"none",scope:"while_in_play"}};
  return {cat:"effect",op:"lasting",p:Object.assign({window:win,from:"now"},m[win]||{},evl?{ev:evl.predicate,who:evl.subject}:{}),st:"ok",s:e?e.sentence:undefined}; }

/* bramka akapitu: ataki dzielimy na biegi D (obrażenia) i E (efekty), każdy z kopią bramki – zakaz „mieszanego if” w 4C */
let GID_SEQ=0;
function partition(items,g,kind){
  if(kind!=="attack") return items.length?[gateItem(g,items)]:[];
  const gid="g"+(++GID_SEQ);                      /* wspólny gid kopii D i E: bramka akapitu liczona raz (ctx.gv[gid]) */
  const out=[]; let run=[], rd=null;
  for(const it of items){ const d=isD(it); if(rd===null||d===rd){ run.push(it); rd=d; } else { out.push(gateItem(g,run,gid)); run=[it]; rd=d; } }
  if(run.length) out.push(gateItem(g,run,gid)); return out; }

/* ---------- rozwiązywanie cardKey ---------- */
const normWs=s=>String(s||"").replace(/\s+/g," ").trim();
function buildCardIndex(cards){ const by=new Map(); for(const c of cards||[]){ if(!by.has(c.n)) by.set(c.n,[]); by.get(c.n).push(c); } return by; }
function resolveCard(meta,index){
  /* meta: {karta,rodzaj,nazwa,zdania} */
  const cs=index.get(meta.karta)||[]; const txt=normWs((meta.zdania||[]).join(" "));
  const m=[];
  for(const c of cs){ let L;
    if(meta.rodzaj==="attack") L=(c.at||[]).map(a=>[a.n,a.e]); else if(meta.rodzaj==="ability") L=(c.ab||[]).map(a=>[a.n,a.e]); else L=[[c.n,c.e]];
    for(const [n,e] of L) if(n===meta.nazwa) m.push({c,textMatch:normWs(e)===txt}); }
  if(m.length===0) return {card:{ambiguous:[]},key:null,how:"brak",textMatch:false,candidates:cs.map(c=>c.k)};
  if(m.length===1) return {card:m[0].c,key:m[0].c.k,how:"jedyny",textMatch:m[0].textMatch,candidates:[m[0].c.k]};
  const tm=m.filter(z=>z.textMatch);
  if(tm.length===1) return {card:tm[0].c,key:tm[0].c.k,how:"po_tekście",textMatch:true,candidates:m.map(z=>z.c.k)};
  return {card:{ambiguous:m.map(z=>z.c.k)},key:null,how:"niejednoznaczny",textMatch:false,candidates:m.map(z=>z.c.k)}; }

const API={fromV2,normalize,validate,validateText,validateStrict,resolveCard,buildCardIndex,exprOk,
  V:{TARGET,ACTION,PRED,WHEN,EVENT,ZONE,RTYPE,WINDOWS,SUBJ,VARS,STATUS,LOCK_WHAT,DISCARD_WHAT,KNOWN4C}};
if(typeof window!=="undefined"){ (window.FG=window.FG||{}).fromV2=fromV2; window.FG.cf11=API; }
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof globalThis!=="undefined"?globalThis:this);
