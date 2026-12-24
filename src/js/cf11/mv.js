/* flow-cf11-mv-start */
/* CardFlow 1.1g – P3b: ruchy kart między strefami i ujawnianie: `move_cards` (ręka -> talia / spód / wierzch), `reveal` (ręka rywala),
   `shuffle_into_deck` w wersji „wybrane karty z ręki rywala” (what:"chosen_card", liczba kart ze `scale`), `draw_opp` (rywal dobiera; przepisany z draw_v11 tgt:opp_player).
   Rdzeń bez DOM i bez stanu gry (node + index.html); wymaga window.CF11S (flow-cf11-scale.js) i window.CF11E (flow-cf11-res.js).
   Zasady:
   - reveal: {what:"hand", tgt:"opp_player", i}; informacyjny (log), res.ok = ujawniono >=1 kartę;
   - move_cards: {from:"hand", to: bottom_of_deck | top_of_deck | deck, tgt: opp_player | own_player, i}: CAŁA ręka celu, kolejność tasowana (bottom/top) albo talia tasowana (deck); res.ok = przeniesiono >=1 kartę;
   - shuffle_into_deck {what:"chosen_card", tgt:"opp_player", scale:{per:"heads"}, i}: liczba kart = min(licznik, kart na ręce rywala); człowiek wybiera (pick), bot bierze najcenniejsze dla rywala (cVal);
     0 kart = krok SIĘ WYKONUJE (res[i] = {ok:false,n:0}) – to różni `after` od `if_succeeded`; wymaga wcześniejszego `reveal` (it.i mniejsze) i wcześniejszego `flip` w efekcie;
   - draw_opp {n, i}: rywal dobiera n kart; res.ok = ręka rywala urosła.
   P3c (move_cards z wyborem kart; kształty z danych gold/silver – tabela w CF11-P3c-RAPORT.md):
   - S2: {from:"hand", to: bottom_of_deck | top_of_deck, n:int, tgt: own_player | both_players(+who:"each_player" = gracz używający karty), i}: gracz wybiera n kart z ręki (Kofu p263, Academy at Night w000/m45);
     człowiek: wybór n z M (min=max=min(n,M); gdy M<=n bez pytania), bot: n najmniej wartościowych (cVal rosnąco, deterministycznie); top_of_deck: pierwsza wybrana karta leży na samym wierzchu;
   - S3: {from:"discard", to: hand | top_of_deck | bottom_of_deck | deck, n:int, [up_to:true], [filter:"Pokémon|Energy|Basic Energy|Supporter|Item|Tool|Stadium|Trainer"], tgt:"own_player", i}: karty ze stosu kart odrzuconych
     (decyzja użytkownika; w danych tylko discard->bench z weryf-B, ta forma niezaimplementowana); człowiek wybiera (up_to: min 0), bot bierze k najcenniejszych (cVal malejąco);
   - res.ok = przeniesiono >=1 kartę; res.n = liczba przeniesionych; pusty stos / brak pasujących / pusta ręka => krok się wykonuje, res={ok:false,n:0}.
   P3d (strefa „obejrzane karty” looked_cards = ctx.looked {X,cards[]}; tabela kształtów w CF11-P3d-RAPORT.md). look_top NIE wyjmuje kart z talii (kopia referencji; karty nadal w talii, dopóki nie zostaną przeniesione):
   - L1: look_top {n:1..10, tgt:own_player, [from:"bottom_of_deck"]} (Drakloak, Roto-Stick, Pokégear 3.0, Dusk Ball, Delibird) albo {n:1..10, tgt:opp_player} (Inkay; człowiek widzi w logu, bot nie ujawnia);
   - L2: move_cards {from:looked_cards, to:hand, n:1..10|"any_number", [filter], tgt:own_player}: człowiek wybiera dokładnie min(n,pasujące) (any_number: 0..wszystkie pasujące), bot bierze najcenniejsze (any_number: wszystkie pasujące); `may` robi opakowanie `if may`;
   - L3: move_cards {from:looked_cards, to:bottom_of_deck, [n:1..10], tgt:own_player}: pozostałe obejrzane (bez n: wszystkie, w losowej kolejności = „tasuje i kładzie na spód”; z n: wybór n);
   - L4: shuffle_into_deck {from:looked_cards, tgt:own_player}: pozostałe obejrzane karty „wracają do talii” = tasowanie całej talii; 0 pozostałych => bez tasowania;
   - L5: reveal {what:chosen_card, tgt:own_player} po L2: informacyjny (log kart wziętych na rękę);
   - sukces (ctx.res): look_top ok = obejrzano >=1 karta (n); move_cards/shuffle looked ok = ubyło >=1 obejrzanej karty (n); reveal chosen_card ok = poprzedni krok L2 wziął >=1 kartę. Pusty stos / brak pasujących => krok się wykonuje z {ok:false,n:0}.
   Poza zakresem => odrzucenie z powodem (fallback na stary parser). Stare flow (bez tych operacji) nie zmieniają się ani o bit. */
(function(root){
"use strict";
const has=(o,k)=>o!=null&&typeof o==="object"&&Object.prototype.hasOwnProperty.call(o,k);
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const CF11S=root.CF11S||(typeof require!=="undefined"?require("./flow-cf11-scale.js"):null);
const MOVE_TO=new Set(["bottom_of_deck","top_of_deck","deck"]);
const MOVE_TGT=new Set(["opp_player","own_player"]);
const onlyKeys=(q,ks)=>Object.keys(q).every(k=>ks.includes(k));
const DISC_TO=new Set(["hand","top_of_deck","bottom_of_deck","deck"]);
const HAND_N_TO=new Set(["bottom_of_deck","top_of_deck"]);
/* filtry kart stosu kart odrzuconych (słownik jak w danych: looked_cards/filter) -> predykat na obiekcie karty gry (c.c: P|E|T, c.sub, c.basicE) */
const FILTERS={"Pokémon":c=>c.c==="P","Pokemon":c=>c.c==="P","Energy":c=>c.c==="E","Basic Energy":c=>c.c==="E"&&(!!c.basicE||c.sub==="Basic"),"Supporter":c=>c.sub==="Supporter",
  "Item":c=>c.c==="T"&&c.sub==="Item","Tool":c=>c.sub==="Tool","Stadium":c=>c.sub==="Stadium","Trainer":c=>c.c==="T"};
const cardOk=(c,f)=>!!c&&(f===undefined||(Object.prototype.hasOwnProperty.call(FILTERS,f)&&FILTERS[f](c)));
const posInt=v=>Number.isInteger(v)&&v>=1&&v<=10;

const isChosen=n=>!!n&&n.op==="shuffle_into_deck"&&(n.params||{}).what==="chosen_card";
const isLooked=n=>!!n&&n.op==="shuffle_into_deck"&&(n.params||{}).from==="looked_cards";
const isRevChosen=n=>!!n&&n.op==="reveal"&&(n.params||{}).what==="chosen_card";
const HANDLED=new Set(["reveal","move_cards","draw_opp","look_top"]);
const handles=n=>!!n&&n.cat==="effect"&&(HANDLED.has(n.op)||isChosen(n)||isLooked(n));
const LK_TGT_BOTTOM=new Set(["hand","bottom_of_deck"]);

/* kontrola kształtu węzła (FX_OPS): true = w zakresie P3b */
function opOk(n,k){ const q=(n&&n.params)||{}; if(!Number.isInteger(q.i)) return false;
  switch(n.op){
    case "reveal":
      if(q.what==="chosen_card") return q.tgt==="own_player"&&onlyKeys(q,["what","tgt","i"]);   /* L5 (P3d) */
      return q.what==="hand"&&q.tgt==="opp_player"&&onlyKeys(q,["what","tgt","i"]);
    case "look_top":   /* L1 (P3d) */
      if(!posInt(q.n)) return false;
      if(q.tgt==="own_player") return onlyKeys(q,["n","tgt","i","from"])&&(!has(q,"from")||q.from==="bottom_of_deck");
      return q.tgt==="opp_player"&&onlyKeys(q,["n","tgt","i"]);
    case "move_cards":
      if(q.from==="looked_cards"){ if(q.tgt!=="own_player"||!LK_TGT_BOTTOM.has(q.to)) return false;   /* L2/L3 (P3d) */
        if(q.to==="hand") return (posInt(q.n)||q.n==="any_number")&&onlyKeys(q,["from","to","tgt","i","n","filter"])&&(!has(q,"filter")||(typeof q.filter==="string"&&Object.prototype.hasOwnProperty.call(FILTERS,q.filter)));
        return (!has(q,"n")||posInt(q.n))&&onlyKeys(q,["from","to","tgt","i","n"]); }
/* @if cf11 */
      if(q.from==="prizes") return q.to==="bottom_of_deck"&&q.n==="prize_count"&&q.tgt==="own_player"&&onlyKeys(q,["from","to","tgt","i","n"]);   /* fala2 S131: Nagrody -> spód talii */
      if(q.from==="top_of_deck") return q.to==="prizes"&&q.n==="prize_count"&&q.tgt==="own_player"&&onlyKeys(q,["from","to","tgt","i","n"]);   /* fala2 S131: wierzch talii -> Nagrody */
/* @endif */
      if(q.from==="hand"&&!has(q,"n")) return MOVE_TO.has(q.to)&&MOVE_TGT.has(q.tgt)&&onlyKeys(q,["from","to","tgt","i"]);   /* S1 (P3b): cała ręka */
      if(q.from==="hand") return posInt(q.n)&&HAND_N_TO.has(q.to)&&onlyKeys(q,["from","to","tgt","i","n","who"])&&                /* S2: n kart z własnej ręki */
        ((q.tgt==="own_player"&&!has(q,"who"))||(q.tgt==="both_players"&&q.who==="each_player"));
      if(q.from==="discard") return posInt(q.n)&&DISC_TO.has(q.to)&&q.tgt==="own_player"&&onlyKeys(q,["from","to","tgt","i","n","up_to","filter"])&&   /* S3: stos kart odrzuconych */
        (!has(q,"up_to")||q.up_to===true)&&(!has(q,"filter")||(typeof q.filter==="string"&&Object.prototype.hasOwnProperty.call(FILTERS,q.filter)));
      return false;
    case "draw_opp": return Number.isInteger(q.n)&&q.n>=1&&q.n<=60&&onlyKeys(q,["n","tgt","i"])&&(q.tgt===undefined||q.tgt==="opp_player");
    case "shuffle_into_deck":
      if(q.from==="looked_cards") return q.tgt==="own_player"&&onlyKeys(q,["from","tgt","i"]);   /* L4 (P3d) */
      return q.what==="chosen_card"&&k==="attack"&&q.tgt==="opp_player"&&isObj(q.scale)&&q.scale.per==="heads"&&onlyKeys(q.scale,["per"])&&onlyKeys(q,["what","tgt","scale","i"]);
  } return false; }

/* nakładka na fxCompile: draw_v11{tgt:opp_player} -> draw_opp; kontrola kolejności reveal/flip przed shuffle chosen_card */
function rewrite(eff){
  if(!eff||!Array.isArray(eff.nodes)) return {eff};
  let touched=false; const out=[];
  for(const n of eff.nodes){
    if(n&&n.cat==="effect"&&n.op==="draw_v11"&&n.params&&n.params.tgt==="opp_player"){ const q=n.params;
      if(has(q,"scale")) return {why:"draw rywala: scale poza zakresem P3b"};
      if(!Number.isInteger(q.n)||q.n<1||q.n>60||!Number.isInteger(q.i)||!onlyKeys(q,["n","tgt","i"])) return {why:"draw rywala: parametry poza zakresem P3b"};
      touched=true; out.push(Object.assign({},n,{op:"draw_opp",params:{n:q.n,tgt:"opp_player",i:q.i}})); continue; }
    out.push(n); }
  const L=touched?out:eff.nodes;
  for(const n of L){ if(!isChosen(n)) continue; const q=n.params||{};
    if(!Number.isInteger(q.i)) continue;
    if(!L.some(x=>x&&x.cat==="effect"&&x.op==="reveal"&&Number.isInteger((x.params||{}).i)&&x.params.i<q.i)) return {why:"shuffle_into_deck chosen_card bez wcześniejszego reveal"};
    const fl=L.findIndex(x=>x&&x.op==="flip"), me=L.indexOf(n); if(fl<0||fl>me) return {why:"scale heads bez wcześniejszego rzutu"};
    const w=CF11S?CF11S.scaleCheck(q.scale,eff.kind):""; if(w) return {why:"scale: "+w}; }
  /* P3d: węzły ze źródłem looked_cards wymagają wcześniejszego look_top; reveal chosen_card – wcześniejszego move_cards looked->hand */
  const isEff=(x,op)=>x&&x.cat==="effect"&&x.op===op&&Number.isInteger((x.params||{}).i);
  for(const n of L){ if(!n||n.cat!=="effect") continue; const q=n.params||{}; if(!Number.isInteger(q.i)) continue;
    const lk=(n.op==="move_cards"&&q.from==="looked_cards")||isLooked(n);
    if(lk&&!L.some(x=>isEff(x,"look_top")&&x.params.i<q.i)) return {why:n.op+" z looked_cards bez wcześniejszego look_top"};
    if(isRevChosen(n)&&!L.some(x=>isEff(x,"move_cards")&&x.params.from==="looked_cards"&&x.params.to==="hand"&&x.params.i<q.i)) return {why:"reveal chosen_card bez wcześniejszego move_cards looked_cards->hand"}; }
/* @if cf11 */
  for(const n of L){ if(!n||n.cat!=="effect"||n.op!=="move_cards") continue; const q=n.params||{};   /* fala2 S131: liczba Nagród zapamiętana krokiem Nagrody->talia */
    if(q.from==="top_of_deck"&&q.to==="prizes"&&!L.some(x=>isEff(x,"move_cards")&&x.params.from==="prizes"&&x.params.to==="bottom_of_deck"&&x.params.i<q.i)) return {why:"move_cards top_of_deck->prizes bez wcześniejszego prizes->bottom_of_deck"}; }
/* @endif */
  return touched?{eff:Object.assign({},eff,{nodes:out})}:{eff}; }
function wrapCompile(prev){ return function(c,eff,src){ const r=rewrite(eff); if(r.why) return {ok:false,why:r.why,tree:null,src}; return prev(c,r.eff,src); }; }

/* ---- silnik ----
   env = {fxLog, esc, nm, draw(p,n), shuffleArr(a), cVal(p,c), ask(p,title,opts,min,max,then), count(ctx,scale)} */
function makeRuntime(env){
  const handArr=p=>p.hand.filter(Boolean);
  const handN=p=>handArr(p).length;
  const who=(ctx,q)=>q.tgt==="own_player"?ctx.p:ctx.o;
  const kw=k=>k===1?"kartę":(k%10>=2&&k%10<=4&&(k<10||k>20)?"karty":"kart");

  function reveal(ctx,q,nx){ if(q.what==="chosen_card") return revealChosen(ctx,q,nx);
    const X=who(ctx,q), L=handArr(X); ctx.revealed=L.slice();
    env.fxLog(`… Ręka rywala (${env.esc(X.name)}): ${L.map(env.nm).join(", ")||"pusta"}.`); return nx(); }

  /* S2/S3: wybór n kart (człowiek: pick, bot: cVal) z ręki albo stosu kart odrzuconych własnego gracza (ctx.p) */
  const DEST={bottom_of_deck:"na spód talii",top_of_deck:"na wierzch talii",deck:"do talii (talia przetasowana)",hand:"na rękę"};
  function moveChoose(ctx,q,nx){ const X=ctx.p, fromHand=q.from==="hand", zone=fromHand?X.hand:X.discard;
    const src=zone.filter(c=>c&&(fromHand||cardOk(c,q.filter))), zn=fromHand?"z ręki":"ze stosu kart odrzuconych";
    const k=Math.min((window.CF38_OLD&&!ctx.hum&&ctx.kind==="trainer"&&q.from==="discard"?1:q.n),src.length); /* cf11 3.8bot: opcja CF38_OLD */
    if(k<=0){ env.fxLog(src.length||!has(q,"filter")?`… ${env.esc(X.name)} nie ma kart ${fromHand?"na ręce":"w stosie kart odrzuconych"} – nic się nie dzieje.`:`… ${env.esc(X.name)}: brak pasujących kart w stosie kart odrzuconych (${env.esc(q.filter)}).`); return nx(); }
    const fin=cards=>{ const moved=[]; for(const c of cards){ const i=zone.indexOf(c); if(i>=0){ zone.splice(i,1); moved.push(c); } }
      if(moved.length){
        if(q.to==="top_of_deck") X.deck.push(...moved.slice().reverse());
        else if(q.to==="bottom_of_deck") X.deck.unshift(...moved);
        else if(q.to==="deck"){ X.deck.push(...moved); env.shuffleArr(X.deck); }
        else X.hand.push(...moved);
        env.fxLog(`… ${env.esc(X.name)}: ${moved.map(env.nm).join(", ")} ${zn} ${DEST[q.to]}.`); }
      return nx(); };
    const exact=!q.up_to;
    if(exact&&k>=src.length) return fin(src.slice());
    if(!ctx.hum){ const sgn=fromHand?1:-1;   /* ręka: oddajemy najmniej wartościowe; stos: bierzemy najcenniejsze */
      const pick=src.map((c,i)=>({c,i,v:env.cVal(X,c)})).sort((a,b)=>sgn*(a.v-b.v)||a.i-b.i).slice(0,k).sort((a,b)=>b.v-a.v||a.i-b.i).map(x=>x.c);   /* pierwsza = najcenniejsza (na wierzch) */
      return fin(pick); }
    return env.ask(ctx.p,`${ctx.name}: wybierz ${exact?"":"do "}${k} ${kw(k)} ${zn} (${DEST[q.to]})`,src.map(c=>({c})),exact?k:0,k,sel=>fin(sel.map(s=>s.c))); }

  /* ---- P3d: strefa looked_cards (ctx.looked = {X: właściciel talii, cards: obejrzane karty nadal w talii, top first}) ---- */
  const lkAlive=ctx=>ctx.looked?ctx.looked.cards.slice():[];   /* obejrzane karty nadal w talii (lista prowadzona przez strefę; referencje mogą się powtarzać) */
  const lkCount=ctx=>ctx.looked?lkAlive(ctx).length:0;
  function lookTop(ctx,q,nx){ const X=q.tgt==="own_player"?ctx.p:ctx.o, D=X.deck, k=Math.min(q.n,D.length), bot=q.from==="bottom_of_deck";
    const L=bot?D.slice(0,k):D.slice(D.length-k).reverse();   /* wierzch = koniec tablicy; lista: od najwyższej */
    ctx.looked={X,cards:L.slice(),end:bot?"bottom":"top"}; ctx.picked=[];
    const sk=bot?"spodu":"wierzchu", show=ctx.hum?`: ${L.map(env.nm).join(", ")}`:"";
    env.fxLog(k?`… ${env.esc(ctx.p.name)} ogląda ${k} ${kw(k)} z${bot?"e spodu":" wierzchu"} talii${X===ctx.p?"":" rywala"}${show}.`:`… ${env.esc(X.name)}: talia jest pusta – nic do obejrzenia.`);
    return nx(); }
  function moveLooked(ctx,q,nx){ const Lk=ctx.looked, X=Lk?Lk.X:ctx.p, alive=lkAlive(ctx), toHand=q.to==="hand";
    ctx.picked=toHand?[]:ctx.picked||[];
    const cand=toHand?alive.filter(c=>cardOk(c,q.filter)):alive, any=q.n==="any_number";
    const drop=cards=>{ for(const c of cards){ const i=Lk.end==="bottom"?X.deck.indexOf(c):X.deck.lastIndexOf(c);   /* od strony obejrzanych kart (duplikaty referencji) */ if(i>=0) X.deck.splice(i,1); const j=Lk.cards.indexOf(c); if(j>=0) Lk.cards.splice(j,1); } };
    if(!cand.length){ env.fxLog(!alive.length?`… ${env.esc(X.name)}: brak obejrzanych kart – nic się nie dzieje.`:`… ${env.esc(X.name)}: wśród obejrzanych kart nie ma pasującej${has(q,"filter")?" ("+env.esc(q.filter)+")":""}.`); return nx(); }
    const fin=cards=>{ if(!cards.length){ env.fxLog(`… ${env.esc(X.name)} nic nie bierze.`); return nx(); }
      drop(cards);
      if(toHand){ X.hand.push(...cards); ctx.picked=cards.slice(); env.fxLog(`… ${env.esc(X.name)} pokazuje i bierze na rękę: ${cards.map(env.nm).join(", ")}.`); }
      else{ const L=cards.slice(); if(!has(q,"n")) env.shuffleArr(L); X.deck.unshift(...L); env.fxLog(`… ${env.esc(X.name)} kładzie na spód talii ${L.length} ${kw(L.length)}${has(q,"n")?"":" (w losowej kolejności)"}.`); }
      return nx(); };
    const k=any?cand.length:Math.min(q.n,cand.length);
    if(!has(q,"n")||(any&&!ctx.hum)||(!any&&k>=cand.length)) return fin(cand.slice());   /* wszystkie / bez pytania */
    if(!ctx.hum){ const v=c=>env.cVal(X,c), srt=cand.map((c,i)=>({c,i,v:v(c)})).sort((a,b)=>(toHand?b.v-a.v:a.v-b.v)||a.i-b.i);
      return fin(srt.slice(0,k).map(x=>x.c)); }
    return env.ask(ctx.p,`${ctx.name}: wybierz ${any?"dowolną liczbę":k} ${any?"":kw(k)+" "}spośród obejrzanych (${toHand?"na rękę":"na spód talii"})`.replace("  "," "),cand.map(c=>({c})),any?0:k,k,sel=>fin(sel.map(s=>s.c))); }
  function shuffleLooked(ctx,q,nx){ const Lk=ctx.looked, X=Lk?Lk.X:ctx.p, n=lkCount(ctx);
    if(!n){ env.fxLog(`… ${env.esc(X.name)}: brak pozostałych obejrzanych kart – talia nie jest tasowana.`); if(Lk) Lk.cards=[]; return nx(); }
    env.shuffleArr(X.deck); Lk.cards=[]; env.fxLog(`… ${env.esc(X.name)} tasuje pozostałe obejrzane karty (${n}) z powrotem do talii.`); return nx(); }
  function revealChosen(ctx,q,nx){ const L=ctx.picked||[]; env.fxLog(L.length?`… ${env.esc(ctx.p.name)} pokazuje rywalowi: ${L.map(env.nm).join(", ")}.`:`… ${env.esc(ctx.p.name)}: nie ma czego pokazać.`); return nx(); }

/* @if cf11 */
  /* fala2 S131 (Redeemable Ticket): Nagrody (przetasowane) na spód talii; potem tyle kart z wierzchu talii zakrytych jako Nagrody (liczba zapamiętana PRZED krokiem 0: ctx.pcap) */
  function prizesToDeck(ctx,q,nx){ const X=ctx.p, L=(X.prizes||[]).filter(Boolean); ctx.pcap=L.length;
    if(!L.length){ env.fxLog(`… ${env.esc(X.name)} nie ma Nagród – nic się nie dzieje.`); return nx(); }
    X.prizes.length=0; env.shuffleArr(L); X.deck.unshift(...L); env.fxLog(`… ${env.esc(X.name)} tasuje swoje Nagrody (${L.length}) i wkłada je na spód talii.`); return nx(); }
  function deckToPrizes(ctx,q,nx){ const X=ctx.p, want=ctx.pcap||0, k=Math.min(want,X.deck.length);
    if(k<=0){ env.fxLog(`… ${env.esc(X.name)}: brak kart do odłożenia jako Nagrody.`); return nx(); }
    const L=X.deck.splice(X.deck.length-k,k); X.prizes.push(...L); env.fxLog(`… ${env.esc(X.name)} odkłada ${k} ${kw(k)} z wierzchu talii zakrytych jako Nagrody.`); return nx(); }
  function moveCards(ctx,q,nx){ if(q.from==="prizes") return prizesToDeck(ctx,q,nx); if(q.from==="top_of_deck") return deckToPrizes(ctx,q,nx); if(q.from==="looked_cards") return moveLooked(ctx,q,nx); if(has(q,"n")) return moveChoose(ctx,q,nx);
/* @else */
  function moveCards(ctx,q,nx){ if(q.from==="looked_cards") return moveLooked(ctx,q,nx); if(has(q,"n")) return moveChoose(ctx,q,nx);
/* @endif */
    const X=who(ctx,q), L=handArr(X);
    if(!L.length){ env.fxLog(`… ${env.esc(X.name)} nie ma kart na ręce – nic się nie dzieje.`); return nx(); }
    X.hand.length=0;
    if(q.to==="bottom_of_deck"){ env.shuffleArr(L); X.deck.unshift(...L); env.fxLog(`… ${env.esc(X.name)} tasuje rękę i wkłada ${L.length} ${kw(L.length)} na spód talii.`); }
    else if(q.to==="top_of_deck"){ env.shuffleArr(L); X.deck.push(...L); env.fxLog(`… ${env.esc(X.name)} tasuje rękę i kładzie ${L.length} ${kw(L.length)} na wierzch talii.`); }
    else { X.deck.push(...L); env.shuffleArr(X.deck); env.fxLog(`… ${env.esc(X.name)} tasuje rękę (${L.length}) do talii.`); }
    return nx(); }

  function drawOpp(ctx,q,nx){ const X=ctx.o, k0=handN(X); env.draw(X,q.n); const k=handN(X)-k0;
    env.fxLog(k?`… ${env.esc(X.name)} dobiera ${k} ${kw(k)}.`:`… ${env.esc(X.name)} nie ma czego dobrać.`); return nx(); }

  function shuffleChosen(ctx,q,nx){ const X=ctx.o, H=handArr(X);
    const want=Math.max(0,env.count(ctx,q.scale)), k=Math.min(want,H.length);
    const fin=cards=>{ const moved=[]; for(const c of cards){ const i=X.hand.indexOf(c); if(i>=0){ X.hand.splice(i,1); moved.push(c); } }
      if(moved.length){ X.deck.push(...moved); env.shuffleArr(X.deck); env.fxLog(`… ${env.esc(X.name)}: ${moved.map(env.nm).join(", ")} wraca do talii (talia przetasowana).`); }
      else env.fxLog(want>0?`… ${env.esc(X.name)} nie ma kart na ręce – nic nie wraca do talii.`:`… ${ctx.name}: 0 kart do talii rywala.`);
      return nx(); };
    if(k<=0) return fin([]);
    if(k>=H.length) return fin(H.slice());
    if(!ctx.hum){ const top=H.map((c,i)=>({c,i,v:env.cVal(X,c)})).sort((a,b)=>b.v-a.v||a.i-b.i).slice(0,k).map(x=>x.c); return fin(top); }
    return env.ask(ctx.p,`${ctx.name}: wybierz ${k} ${kw(k)} z ręki rywala (wrócą do jego talii)`,H.map(c=>({c})),k,k,sel=>fin(sel.map(s=>s.c))); }

  function run(ctx,n,q,nx){
    switch(n.op){
      case "reveal": return reveal(ctx,q,nx);
      case "move_cards": return moveCards(ctx,q,nx);
      case "draw_opp": return drawOpp(ctx,q,nx);
      case "shuffle_into_deck": return q.from==="looked_cards"?shuffleLooked(ctx,q,nx):shuffleChosen(ctx,q,nx);
      case "look_top": return lookTop(ctx,q,nx);
    } return nx(); }

  /* wpisy tabeli sukcesu (P2: ctx.res) dla operacji P3b; wołane przez CF11R.RES_OK (ten sam obiekt) */
  const tgtOf=(c,q)=>(q.tgt==="own_player"||q.tgt==="both_players")?c.p:c.o;
/* @if cf11 */
  const srcN=(c,q)=>q.from==="prizes"?(c.p.prizes||[]).filter(Boolean).length:q.from==="top_of_deck"?c.p.deck.length:q.from==="looked_cards"?lkCount(c):q.from==="discard"?tgtOf(c,q).discard.filter(Boolean).length:handN(tgtOf(c,q));
/* @else */
  const srcN=(c,q)=>q.from==="looked_cards"?lkCount(c):q.from==="discard"?tgtOf(c,q).discard.filter(Boolean).length:handN(tgtOf(c,q));
/* @endif */
  const delta=(f)=>({pre:f.pre,post:(c,q,s)=>{ const k=f.diff(c,q,s); return {ok:k>0,n:Math.max(0,k)}; }});
  const RES={
    reveal:{pre:(c,q)=>q.what==="chosen_card"?0:handN(tgtOf(c,q)),post:(c,q,s)=>q.what==="chosen_card"?{ok:(c.picked||[]).length>0,n:(c.picked||[]).length}:({ok:s>0,n:s})},
    look_top:{pre:()=>0,post:(c)=>{ const k=c.looked?c.looked.cards.length:0; return {ok:k>0,n:k}; }},   /* P3d */
    move_cards:delta({pre:(c,q)=>srcN(c,q),diff:(c,q,s)=>s-srcN(c,q)}),   /* P3c: źródło = ręka albo stos kart odrzuconych; sukces = ubyło >=1 kart */
    draw_opp:delta({pre:c=>handN(c.o),diff:(c,q,s)=>handN(c.o)-s}),
  };
  function install(R){ if(!R) return;
    const RO=R.RES_OK; Object.assign(RO,RES);
    const S0=RO.shuffle_into_deck;
    RO.shuffle_into_deck={pre:(c,q,n)=>q.from==="looked_cards"?lkCount(c):q.what==="chosen_card"?handN(c.o):S0.pre(c,q,n),
      post:(c,q,s,n)=>{ if(q.from==="looked_cards"){ const k=s-lkCount(c); return {ok:k>0,n:Math.max(0,k)}; } if(q.what!=="chosen_card") return S0.post(c,q,s,n); const k=s-handN(c.o); return {ok:k>0,n:Math.max(0,k)}; }};
    if(R.DID_SRC) R.DID_SRC.add("move_cards"); }

  return {run,handles,reveal,moveCards,drawOpp,shuffleChosen,RES,install}; }

if(root.CF11E&&root.CF11E.DID_SRC) root.CF11E.DID_SRC.add("move_cards");   /* move_cards może być źródłem `did` (if_succeeded) */
const API={opOk,rewrite,wrapCompile,handles,isChosen,isLooked,isRevChosen,makeRuntime,MOVE_TO,MOVE_TGT,FILTERS,cardOk};
root.CF11M=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);

fxCompile=CF11M.wrapCompile(fxCompile);
V2_ONLY_OPS.add("reveal"); V2_ONLY_OPS.add("move_cards"); V2_ONLY_OPS.add("draw_opp");   /* tylko z params.i (v2) – stare flow bez zmian */
FX_OPS.reveal=(n,k)=>CF11M.opOk(n,k); FX_OPS.move_cards=(n,k)=>CF11M.opOk(n,k); FX_OPS.draw_opp=(n,k)=>CF11M.opOk(n,k);
{ const sh0=FX_OPS.shuffle_into_deck; FX_OPS.shuffle_into_deck=(n,k)=>(CF11M.isChosen(n)||CF11M.isLooked(n))?CF11M.opOk(n,k):sh0(n,k); }
V2_ONLY_OPS.add("look_top"); FX_OPS.look_top=(n,k)=>CF11M.opOk(n,k);   /* P3d */
/* flow-cf11-mv-end */
