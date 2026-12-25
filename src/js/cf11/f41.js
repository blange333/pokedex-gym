/* flow-cf11-41-start */
/* CardFlow 1.1g – paczka 41 (noc 24/25.12.2026): wykonanie ZGODNE Z TEKSTEM KARTY dla ośmiu efektów, w których stary tor od niego odbiega.
   Wariant do decyzji użytkownika: całość za przełącznikiem CF41.on (domyślnie false = stary tor, kompilator odrzuca kształty jak dotąd).
   CF41.only = null | ["lana",...] – ogranicza do wybranych kart (pomiar karta po karcie). Dopasowanie ŚCISŁE: podpis węzłów adaptera + pełny tekst karty; cokolwiek innego = brak fuzji = stary tor.
   Karty: lana S42, tarragon S174, lantern S183, box b2_14, canari S184, hilda b2_13, dawn S20, larry S110. */
(function(root){
"use strict";
const J=JSON.stringify;
const TAB={
"lana": {
"key": "d0df595fac",
"name": "Lana's Aid",
"sig": "[[\"trigger\",\"onPlay\",{}],[\"effect\",\"move_cards\",{\"from\":\"discard\",\"to\":\"hand\",\"n\":3,\"up_to\":true,\"filter\":\"Pokémon without Rule Box or Basic Energy\",\"tgt\":\"own_player\",\"i\":0}]]|[[0,\"flow\",1]]|null",
"txt": "Put up to 3 in any combination of Pokémon that don't have a Rule Box and Basic Energy cards from your discard pile into your hand. (Pokémon ex, Pokémon V, etc. have Rule Boxes.)"
},
"tarragon": {
"key": "3506d98eb4",
"name": "Tarragon",
"sig": "[[\"trigger\",\"onPlay\",{}],[\"effect\",\"move_cards\",{\"from\":\"discard\",\"to\":\"hand\",\"n\":4,\"up_to\":true,\"filter\":\"{F} Pokémon or Basic {F} Energy\",\"tgt\":\"own_player\",\"i\":0}]]|[[0,\"flow\",1]]|null",
"txt": "Put up to 4 in any combination of {F} Pokémon and Basic {F} Energy cards from your discard pile into your hand."
},
"lantern": {
"key": "482a1a89ce",
"name": "Adventure Lantern",
"sig": "[[\"trigger\",\"onPlay\",{}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"Basic {R} Energy\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":0}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":0}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"Basic {L} Energy\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":1}],[\"effect\",\"reveal\",{\"what\":\"chosen_card\",\"tgt\":\"own_player\",\"i\":2}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":1}],[\"effect\",\"shuffle_deck\",{\"who\":\"me\",\"i\":3}]]|[[0,\"flow\",1],[1,\"flow\",2],[2,\"flow\",3],[3,\"flow\",4],[4,\"flow\",5],[5,\"flow\",6]]|null",
"txt": "Search your deck for a Basic {R} Energy card and a Basic {L} Energy card, reveal them, and put them into your hand. Then, shuffle your deck."
},
"box": {
"key": "7d70de344c",
"name": "Secret Box",
"sig": "[[\"trigger\",\"onPlay\",{}],[\"cost\",\"discard\",{\"what\":\"card_from_hand\",\"n\":3,\"tgt\":\"own_player\",\"i\":0}],[\"if\",\"did\",{\"ref\":0,\"src\":\"v2\"}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"item\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":1}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":1}],[\"if\",\"did\",{\"ref\":0,\"src\":\"v2\"}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"Pokémon Tool\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":2}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":2}],[\"if\",\"did\",{\"ref\":0,\"src\":\"v2\"}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"supporter\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":3}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":3}],[\"if\",\"did\",{\"ref\":0,\"src\":\"v2\"}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"stadium\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":4}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":4}],[\"effect\",\"reveal\",{\"what\":\"chosen_card\",\"tgt\":\"own_player\",\"i\":5}],[\"effect\",\"shuffle_deck\",{\"who\":\"me\",\"i\":6}]]|[[0,\"flow\",1],[1,\"flow\",2],[2,\"then\",3],[3,\"flow\",4],[2,\"flow\",5],[5,\"then\",6],[6,\"flow\",7],[5,\"flow\",8],[8,\"then\",9],[9,\"flow\",10],[8,\"flow\",11],[11,\"then\",12],[12,\"flow\",13],[11,\"flow\",14],[14,\"flow\",15]]|{\"subject\":\"own_hand\",\"predicate\":\"cmp\",\"var\":\"hand_size\",\"op\":\">=\",\"value\":4}",
"txt": "You can use this card only if you discard 3 other cards from your hand.\n\nSearch your deck for an Item card, a Pokémon Tool card, a Supporter card, and a Stadium card, reveal them, and put them into your hand. Then, shuffle your deck."
},
"canari": {
"key": "20f9466784",
"name": "Canari",
"sig": "[[\"trigger\",\"onPlay\",{}],[\"cost\",\"discard\",{\"what\":\"card_from_hand\",\"n\":1,\"tgt\":\"own_player\",\"i\":0}],[\"if\",\"did\",{\"ref\":0,\"src\":\"v2\"}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"{L} Pokemon\",\"min\":0,\"max\":4,\"out\":\"sel\",\"i\":1}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":1}],[\"if\",\"did\",{\"ref\":1,\"src\":\"v2\"}],[\"effect\",\"reveal\",{\"what\":\"chosen_card\",\"tgt\":\"own_player\",\"i\":2}],[\"effect\",\"shuffle_deck\",{\"who\":\"me\",\"i\":3}]]|[[0,\"flow\",1],[1,\"flow\",2],[2,\"then\",3],[3,\"flow\",4],[2,\"flow\",5],[5,\"then\",6],[5,\"flow\",7]]|{\"subject\":\"own_hand\",\"predicate\":\"cmp\",\"var\":\"hand_size\",\"op\":\">=\",\"value\":2}",
"txt": "You can use this card only if you discard another card from your hand.\n\nSearch your deck for up to 4 {L} Pokémon, reveal them, and put them into your hand. Then, shuffle your deck."
},
"hilda": {
"key": "c8ab4e484b",
"name": "Hilda",
"sig": "[[\"trigger\",\"onPlay\",{}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"Evolution Pokémon\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":0}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":0}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"energy\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":1}],[\"effect\",\"reveal\",{\"what\":\"chosen_card\",\"tgt\":\"own_player\",\"i\":2}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":1}],[\"effect\",\"shuffle_deck\",{\"who\":\"me\",\"i\":3}]]|[[0,\"flow\",1],[1,\"flow\",2],[2,\"flow\",3],[3,\"flow\",4],[4,\"flow\",5],[5,\"flow\",6]]|null",
"txt": "Search your deck for an Evolution Pokémon and an Energy card, reveal them, and put them into your hand. Then, shuffle your deck."
},
"dawn": {
"key": "1587c64b15",
"name": "Dawn",
"sig": "[[\"trigger\",\"onPlay\",{}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"basicP\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":0}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":0}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"Stage 1 Pokémon\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":1}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":1}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"Stage 2 Pokémon\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":2}],[\"effect\",\"reveal\",{\"what\":\"chosen_card\",\"tgt\":\"own_player\",\"i\":3}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":2}],[\"effect\",\"shuffle_deck\",{\"who\":\"me\",\"i\":4}]]|[[0,\"flow\",1],[1,\"flow\",2],[2,\"flow\",3],[3,\"flow\",4],[4,\"flow\",5],[5,\"flow\",6],[6,\"flow\",7],[7,\"flow\",8]]|null",
"txt": "Search your deck for a Basic Pokémon, a Stage 1 Pokémon, and a Stage 2 Pokémon, reveal them, and put them into your hand. Then, shuffle your deck."
},
"larry": {
"key": "325917c48c",
"name": "Larry's Skill",
"sig": "[[\"trigger\",\"onPlay\",{}],[\"effect\",\"discard\",{\"what\":\"hand\",\"tgt\":\"own_player\",\"i\":0}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"pokemon\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":1}],[\"if\",\"did\",{\"ref\":1,\"src\":\"v2\"}],[\"effect\",\"reveal\",{\"what\":\"chosen_card\",\"tgt\":\"own_player\",\"i\":2}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":1}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"supporter\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":3}],[\"if\",\"did\",{\"ref\":3,\"src\":\"v2\"}],[\"effect\",\"reveal\",{\"what\":\"chosen_card\",\"tgt\":\"own_player\",\"i\":4}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":3}],[\"effect\",\"choose_cards\",{\"who\":\"me\",\"zone\":\"deck\",\"filter\":\"basicE\",\"min\":1,\"max\":1,\"out\":\"sel\",\"i\":5}],[\"if\",\"did\",{\"ref\":5,\"src\":\"v2\"}],[\"effect\",\"reveal\",{\"what\":\"chosen_card\",\"tgt\":\"own_player\",\"i\":6}],[\"effect\",\"move_card\",{\"ref\":\"$sel\",\"to\":\"hand\",\"i\":5}],[\"effect\",\"shuffle_deck\",{\"who\":\"me\",\"i\":7}]]|[[0,\"flow\",1],[1,\"flow\",2],[2,\"flow\",3],[3,\"then\",4],[3,\"flow\",5],[5,\"flow\",6],[6,\"flow\",7],[7,\"then\",8],[7,\"flow\",9],[9,\"flow\",10],[10,\"flow\",11],[11,\"then\",12],[11,\"flow\",13],[13,\"flow\",14]]|null",
"txt": "Discard your hand and search your deck for a Pokémon, a Supporter card, and a Basic Energy card, reveal them, and put them into your hand. Then, shuffle your deck."
}
};
const CF41=root.CF41||(root.CF41={on:false,only:null});
if(CF41.on===undefined) CF41.on=false; if(CF41.only===undefined) CF41.only=null;
const BYKEY={}; for(const k of Object.keys(TAB)) BYKEY[TAB[k].key]=k;
/* id karty (lana…) dla klucza karty; null, gdy karta nie jest objęta albo przełącznik wyłączony / karta poza CF41.only */
CF41.id=c=>{ const k=c&&BYKEY[c.k]; return k&&CF41.on&&(!CF41.only||CF41.only.includes(k))?k:null; };
CF41.is=(c,k)=>CF41.id(c)===k;
/* S120 Sinistcha Matcha Spin: bot ma umieć rozważyć atak z fx.matcha (stary tor: atks() odrzuca ataki bez obrażeń bazowych) */
CF41.matcha=()=>!!CF41.on&&(!CF41.only||CF41.only.includes("matcha"));
const sigOf=eff=>{ const ix=new Map(eff.nodes.map((n,i)=>[n.id,i])); return J(eff.nodes.map(n=>[n.cat,n.op,n.params]))+"|"+J((eff.edges||[]).map(x=>[ix.get(x.from),x.out,ix.get(x.to)]))+"|"+J(eff.requires||null); };
/* pre(eff): działa w rurze fxPre PRZED wcześniejszymi fuzjami (które usuwają węzły reveal i zmieniają kształt) – widzi surowy kształt adaptera; kartę (c) sprawdza dopiero compile */
function pre(eff){ if(!CF41.on||!eff||!Array.isArray(eff.nodes)||eff.nodes.length<2||(eff.kind&&eff.kind!=="trainer")) return eff;
  let s=""; try{ s=sigOf(eff); }catch(e){ return eff; }
  const k=Object.keys(TAB).find(x=>TAB[x].sig===s); if(!k||!(!CF41.only||CF41.only.includes(k))||eff.name!==TAB[k].name) return eff;
  const tr=eff.nodes[0]; if(!(tr&&tr.cat==="trigger"&&tr.op==="onPlay")) return eff;
  const n={id:eff.nodes[1].id,cat:"effect",st:"ok",op:"x41",params:{k,i:0}};
  const r=Object.assign({},eff,{nodes:[tr,n],edges:[{from:tr.id,out:"flow",to:n.id}]}); delete r.requires; return r; }   /* koszt (hand_size) sprawdza sam x41 / legal starego toru; „requires” flow liczyłby rękę o 1 inaczej */
/* compile: węzeł x41 przechodzi tylko dla tej jednej karty (klucz + pełny tekst), przy włączonym przełączniku */
function compile(prev,c,eff,src){ if(CF41.matcha()&&c&&c.k==="30bc48037f"&&eff&&eff.kind==="attack"&&root.CF11T36ATK&&root.CF11T36ATK.fuseMatcha){ let f=null; try{ f=root.CF11T36ATK.fuseMatcha(c,eff); }catch(e){ f=null; } if(f) eff=f; }   /* S120: fuzja x36 matcha (kopia fx.matcha) tylko przy przełączniku */
  const n=eff&&Array.isArray(eff.nodes)&&eff.nodes.find(x=>x.op==="x41"); if(n){ const t=TAB[(n.params||{}).k]; if(!t||!c||c.k!==t.key||c.e!==t.txt||!CF41.id(c)) return {ok:false,why:"x41: karta nie pasuje do wzorca",tree:null,src}; } return prev(c,eff,src); }
const API={pre,compile,sigOf,TAB};
root.CF11T41=API;
if(typeof module!=="undefined"&&module.exports) module.exports=API;
})(typeof window!=="undefined"?window:globalThis);
FX_OPS.x41=(n,k)=>{ const q=n.params||{}; return k==="trainer"&&Number.isInteger(q.i)&&Object.keys(q).every(x=>x==="k"||x==="i")&&["lana","tarragon","lantern","box","canari","hilda","dawn","larry"].includes(q.k); };
/* flow-cf11-41-end */
