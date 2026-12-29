/* ---------- deck brain: roles, synergy, statistics ---------- */
const TSYM={Grass:"G",Fire:"R",Water:"W",Lightning:"L",Psychic:"P",Fighting:"F",Darkness:"D",Metal:"M",Dragon:"N",Colorless:"C"};
const SYMT=Object.fromEntries(Object.entries(TSYM).map(([a,b])=>[b,a]));
function tutOk(T,x){ return !!x&&(T.kinds.includes("any")||(x.c==="T"&&(T.kinds.includes("Trainer")||T.kinds.includes(x.sub))))&&(!T.name||x.n.includes(T.name)); } // seria 10
const ROLES=[
 {id:"draw",pl:"Dobieranie kart",why:"daje nowe karty na rękę",min:8,re:/(?<!they |opponent )\bdraws? (?:\d+|a|that many|\w+) cards?\b|draw cards until|draw a card for each|look at the top \d+ cards of your deck and put (?:1|one|any 1) of them into your hand/i},
 {id:"searchP",pl:"Szukanie Pokémonów",why:"znajduje Pokémony w talii",min:6,re:/search your deck for (?:(?!\bcards?\b|Energy|Tool|attach)[^.,])*?Pokémon(?! Tool)/i},
 {id:"switch",pl:"Zamiana Aktywnego",why:"pozwala zmienić Aktywnego Pokémona",min:1,re:/switch your Active Pokémon with 1 of your Benched|switch it with your Active Pokémon/i},
 {id:"gust",pl:"Wyciąganie z Ławki rywala",why:"wyciąga Pokémona przeciwnika z Ławki do walki",min:2,re:/switch in 1 of your opponent's Benched Pokémon to the Active Spot/i},
 {id:"recover",pl:"Odzyskiwanie kart",why:"oddaje karty z kupki odrzuconych",min:1,re:/from your discard pile into your (?:hand|deck)/i},
 {id:"accel",pl:"Szybka Energia",why:"przyczepia dodatkowe Energie",min:0,re:/attach [^.]*?Energy[^.]*?from your (?:deck|discard pile|hand)|attach up to \d+ [^.]*?Energy|search your deck for [^.]*?Basic Energy[^.]*\. Attach the other to|search your deck for [^.]*?Energy cards?[^.]*?and attach (?:it|them) to/i},
 {id:"heal",pl:"Leczenie",why:"leczy obrażenia",min:0,re:/\bheal (?:\d+|all) damage/i},
];
const ROLE=Object.fromEntries(ROLES.map(r=>[r.id,r]));
/* popular, widely played cards (bonus only, never forced) */
/* how often a card is played: [archetypes out of the 15 most played (Limitless, past 3 months), usual copies] */
const META_USE={"Night Stretcher":[14,2],"Boss's Orders":[13,3],"Ultra Ball":[13,3],"Poké Pad":[12,4],"Lillie's Determination":[11,4],"Buddy-Buddy Poffin":[11,3],"Special Red Card":[11,1],"Fezandipiti ex":[9,1],"Judge":[8,2],"Meowth ex":[7,1],"Unfair Stamp":[7,1],"Shaymin":[7,1],"Ciphermaniac's Codebreaking":[6,2],"Switch":[6,1],"Hilda":[6,3],"Air Balloon":[6,2],"Team Rocket's Petrel":[6,3],"Dunsparce":[5,2],"Dudunsparce":[5,2],"Lillie's Clefairy ex":[5,1],"Energy Switch":[5,2],"Team Rocket's Watchtower":[5,2],"Pokégear 3.0":[5,2],"Budew":[4,1],"Latias ex":[4,1],"Black Belt's Training":[4,1],"Secret Box":[4,1],"Crispin":[3,3],"Dudunsparce ex":[3,1],"Dawn":[3,3],"Hero's Cape":[3,1],"Mew ex":[3,1],"Brave Bangle":[3,2],"Battle Cage":[3,3],"Lana's Aid":[3,1],"Kieran":[3,1],"Prism Tower":[3,2]};
const STAPLE={"Prime Catcher":10,"Precious Trolley":8,"Briar":6,"Carmine":8,"Brock's Scouting":8,"Energy Retrieval":8,"Sacred Ash":6,"Pokémon Catcher":6,"Maximum Belt":6,"Fan Rotom":6,"Poké Ball":4,"Dusk Ball":4,"Energy Search":4,"Picnicker":4,"Waitress":4};
const STAPLE_Q={}, STAPLE0={...STAPLE};
function applyMeta(use){ for(const k in STAPLE) delete STAPLE[k]; Object.assign(STAPLE,STAPLE0); for(const k in STAPLE_Q) delete STAPLE_Q[k];
  for(const [n,[a,q]] of Object.entries(use)){ STAPLE[n]=6+2*a; STAPLE_Q[n]=q; } }
applyMeta(META_USE);
/* evolutions missing in the source data */
const EV_FIX={"Arboliva":"Dolliv","Cacturne":"Cacnea","Cherrim":"Cherubi","Cosmoem":"Cosmog","Espeon":"Eevee","Hakamo-o":"Jangmo-o","Hisuian Zoroark":"Hisuian Zorua","Hydreigon":"Zweilous","Jellicent":"Frillish","Jolteon":"Eevee","Kommo-o":"Hakamo-o","Lucario":"Riolu","Lunala":"Cosmoem","Masquerain":"Surskit","Nidoqueen":"Nidorina","Solgaleo":"Cosmoem","Umbreon":"Eevee","Vespiquen":"Combee"};
const NAME2C={}, EVO_TO={};
let FMT_EX_HP=[]; // HP of every ex / Mega in the format (for "one hit" analysis)

/* what a card does in the simulator (parsed once from its English text) */
/* seria gym-karty 2026-11-23: dodatkowe efekty Trenerów i zdolności */
function xSim(c){ const t=c._sup||"", S=c._S; let m;
  if(c.c!=="P"){
    if(/^Move a Basic Energy from 1 of your Pokémon to another of your Pokémon/i.test(t)) S.eswitch=1; // Energy Switch
    if((m=t.match(/^Move up to (\d+) Energy from your Benched Pokémon to your Active Pokémon/i))) S.nplan=+m[1]; // N's Plan
    if((m=t.match(/^Heal (\d+) damage from your Active Pokémon that has (\d+) or more Energy attached/i))) S.heal={n:+m[1],minE:+m[2]}; // Jumbo Ice Cream
    if(/^Heal all damage from 1 of your Mega Evolution Pokémon ex\. If you healed any damage in this way, put all Energy attached to that Pokémon into your hand/i.test(t)) S.wally=1; // Wally's Compassion
    if((m=t.match(/^Shuffle up to (\d+) (Pokémon|Basic Energy cards) from your discard pile into your deck/i))) S.reshuf={n:+m[1],e:/Energy/.test(m[2])}; // Sacred Ash, Energy Recycler
    if(/Your opponent reveals their hand, and you choose an Energy card you find there and put it on the bottom of their deck/i.test(t)) S.swat=1; // Energy Swatter
    if((m=t.match(/^Heal (\d+) damage from your Active Pokémon\. For each (.+?) card \(not including this card\) in your discard pile, heal (\d+) more damage/i))) S.heal={n:+m[1],minE:0,per:{nm:m[2],n:+m[3]}}; // seria 22: Tasty Rice Ball
    if((m=t.match(/^Search your deck for up to (\d+) cards and discard them\. Then, shuffle your deck/i))) S.blend=+m[1]; // seria 26: Brilliant Blender
    if((m=t.match(/^Each player discards cards from their hand until they have (\d+) cards in their hand/i))) S.trim=+m[1]; // seria 27: Hand Trimmer
    if(/^Switch in 1 of your opponent's Benched Basic Pokémon to the Active Spot\. If you do, the new Active Pokémon is now Confused/i.test(t)) S.lisia=1;
    if((m=t.match(/^You can use this card only if your opponent has (\d+) or fewer Prize cards remaining/i))&&/prevent all damage from and effects of attacks done to that Pokémon by your opponent's Pokémon ex/i.test(t)) S.acer=+m[1]; // seria 31: Acerola's Mischief // seria 27: Lisia's Appeal
    if((m=t.match(/^Heal (\d+) damage from 1 of your Pokémon\.( If you healed any damage in this way, discard an Energy from that Pokémon\.)?$/i))) S.spot={n:+m[1],discE:!!m[2]}; // seria 33: Super Potion
    if((m=t.match(/^Heal (\d+) damage from 1 of your Pokémon\.\s*This card can't be put into your hand or deck from the discard pile\.?$/i))) S.spot={n:+m[1],discE:false}; /* seria 47: Poké Vital A */
    if(/^Count your Prize cards, shuffle them, and put them on the bottom of your deck\. Then, take that many cards from the top of your deck and put them face down as your Prize cards/i.test(t)) S.ticket=1; // seria 22: Redeemable Ticket
    if(/^Discard a Pokémon Tool and a Special Energy from 1 of your opponent's Pokémon/i.test(t)) S.ruff=1; // seria 23: Ruffian
    if(c.c==="T"&&(m=t.match(/(?:^|\s)Discard your hand and draw (\d+) cards/i))) S.draw={mode:"discard",n:+m[1]}; // seria 23: Carmine
    if(S.accel&&/put 1 of them into your hand\. Attach the other to 1 of your Pokémon/i.test(t)){ S.crispin=1; S.accel=Object.assign({},S.accel,{n:1}); } // Crispin
    if((m=t.match(/During this turn, attacks used by your (?:\{([A-Z])\} )?Pokémon(?: that don't have a Rule Box)? do (\d+) more damage to your opponent's Active Pokémon/i))) S.buff={n:+m[2],type:m[1]?SYMT[m[1]]:"",noRB:/don't have a Rule Box/i.test(t),last:/only when it is the last card in your hand/i.test(t),nm:c.n}; // Premium Power Pro, Gladion's Final Battle
  if(S.buff&&/Active Pokémon ex\b/i.test(t)) S.buff.ex=true; // Black Belt's Training
  if(/only if your opponent has exactly 2 Prize cards remaining/i.test(c.e||"")&&/by your Tera Pokémon, take 1 more Prize card/i.test(c.e||"")) S.briar=1; // Briar
  if(/^During this turn, if your opponent's Active Pokémon is Knocked Out by damage from an attack used by your Pokémon, take 1 more Prize card/i.test(c.e||"")) S.nagT=1; /* ACE SPEC z kreatora kart */
    if(/Search your deck for a Stadium card and an Energy card/i.test(t)) S.stadE=1; // Colress's Tenacity
    if(S.search&&/for a Tera Pokémon/i.test(t)) S.search.tera=true; // Tera Orb
    if(S.search&&/for a Mega Evolution Pokémon ex/i.test(t)){ S.search.mega=true; S.search.evo=false; } // Mega Signal
    if(/^Both Active non-\{D\} Pokémon are now Confused/i.test(t)) S.dbell=1; // Dark Bell
    if((m=t.match(/^Your opponent discards cards from their hand until they have (\d+) cards in their hand/i))) S.xer=+m[1]; // Xerosic's Machinations
  } else {
    if((m=t.match(/if this Pokémon has any \{([A-Z])\} Energy attached, you may move up to (\d+) damage counters from 1 of your Pokémon to 1 of your opponent's Pokémon/i))) S.adrena={type:SYMT[m[1]],n:+m[2]}; // Munkidori Adrena-Brain
    if((m=t.match(/Once during your turn, you may use this Ability\. Heal (\d+) damage from each of your Pokémon/i))) S.lovely=+m[1]; // Lovely Fragrance
    if((m=t.match(/^Once during your turn, if this Pokémon has any \{([A-Z])\} Energy attached, you may use this Ability\. Heal (\d+) damage from 1 of your Pokémon\.?$/i))) S.juice={ty:SYMT[m[1]],n:+m[2]}; /* seria 67: Fermented Juice */
    if((m=t.match(/^Once during your turn, you may use this Ability\. Heal (\d+) damage from 1 of your Pokémon\.?$/i))) S.juice={ty:null,n:+m[1]}; /* seria 72: Share Happiness */
    if((m=t.match(/^Once during your turn, you may heal (\d+) damage from 1 of your Pokémon\.?$/i))) S.juice={ty:null,n:+m[1]}; /* seria 85: Confectionary Gift */
    if((m=t.match(/When you play this Pokémon from your hand onto your Bench during your turn, you may search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards and discard them/i))) S.digE={n:+m[1],type:SYMT[m[2]]}; // Dig Dig Dig
    if(S.accel&&S.accel.cond&&(m=t.match(/^Once during your turn, if you have ([A-Z][\w' -]*?(?:,? and [A-Z][\w' -]*?)*) in play, you may use this Ability/))&&!/Tera|Pokémon/.test(m[1])){ S.needIn=m[1].split(/,? and |, /).map(x=>x.trim()); S.accel.cond=false; } // seria 9: Moltres
    if(/When you play this Pokémon from your hand onto your Bench during your turn, you may discard a Stadium in play/i.test(t)) S.snowSink=1; // seria 9: Chien-Pao
  } }
const eHp=(x,c)=>{ if(!x||x.basicE) return 0; const m=(x.e||"").match(/The \{([A-Z])\} Pokémon this card is attached to gets \+(\d+) HP/i); return m&&(c.t||[]).includes(SYMT[m[1]])?+m[2]:0; }; // Growing Grass Energy
const eAtk=(x,c)=>{ if(!x||x.basicE) return 0; const m=(x.e||"").match(/Attacks used by the \{([A-Z])\} Pokémon this card is attached to do (\d+) more damage to your opponent's Active Pokémon/i); return m&&(c.t||[]).includes(SYMT[m[1]])?+m[2]:0; }; // Voltaic Lightning Energy
function parseSim(c){
  const t=c._sup||"", S={};
  if(c.n==="Rare Candy") S.candy=true;
  let m;
  const sr=t.match(/search your deck for ((?:(?!\bcards?\b|Energy|Tool|attach)[^.,])*?)Pokémon(?! Tool)/i);
  if(sr){
    const head=sr[1], n=(head.match(/up to (\d+)/i)||[])[1], own=head.match(/((?:Team )?[A-Z][\w-]*'s) $/), ty=head.match(/\{([GRWLPFDMNC])\}/);
    S.search={n:n?+n:/any number/i.test(head)?(/onto your Bench/i.test(t)?8:3):1,basic:/Basic/i.test(head)&&!/Evolution/i.test(head),evo:/Evolution/i.test(head),hp:+((t.match(/(\d+) HP or less/i)||[])[1]||0),need:/if this Pokémon has any Energy attached/i.test(t),
      owner:own?own[1]:"",type:ty?SYMT[ty[1]]:"",first:/during your first turn/i.test(t),noRB:/doesn't have a Rule Box/i.test(t),st:(head.match(/Stage ([12]) $/i)||[])[1]?"Stage "+head.match(/Stage ([12]) $/i)[1]:""}; /* seria 77: st */
    if(/a Basic Pokémon, a Stage 1 Pokémon, and a Stage 2 Pokémon/i.test(t)) S.search={n:3,any:true,dawn:true};
    if(/discard 2 other cards from your hand/i.test(t)) S.search.cost=2; else if(/discard another card from your hand/i.test(t)) S.search.cost=1;
    if(/(?:and|,) (?:an?|1) (?:Basic )?(?:\{[A-Z]\} )?Energy card|and Basic (?:\{[A-Z]\} )?Energy cards/i.test(t)) S.esearch=1; // np. Hilda, Larry's Skill, Ethan's Adventure
    if(/flip a coin/i.test(t)) S.search.coin=true;
  }
  const mkDig=(look,k,sp,x)=>{ const pt=sp.match(/\{([GRWLPFDMN])\} Pokémon/), et=sp.match(/Basic \{([GRWLPFDMN])\} Energy/);
    return Object.assign({look:+look,k,poke:/Pokémon(?! Tool)/.test(sp)?{type:pt?SYMT[pt[1]]:"",basic:/Basic (?:\{[GRWLPFDMN]\} )?Pokémon/.test(sp)}:null,energy:/Energy/.test(sp)?{type:et?SYMT[et[1]]:"",basic:/Basic (?:\{[GRWLPFDMN]\} )?Energy/.test(sp)}:null,sup:/Supporter/.test(sp),trainer:/Trainer/.test(sp)},x||{}); };
  if((m=t.match(/look at the (top|bottom) (\d+) cards of your deck(?:\.|,)? (?:and )?(?:You may )?reveal (up to \d+|any number of|an?|1) ([^.]*?) you find there,? and put (?:it|them) into your hand/i))){
    const sp=m[4], k=/any number/i.test(m[3])?4:/^(?:an?|1)$/i.test(m[3])&&/ and an? /i.test(sp)?2:+((m[3].match(/\d+/)||[1])[0]);
    S.dig=mkDig(m[2],k,sp,{bottom:m[1].toLowerCase()==="bottom"}); }
  else if((m=t.match(/look at the top (\d+) cards of your deck and put ([2-9]) of them into your hand/i))) S.dig={look:+m[1],k:+m[2],any:true,exact:true,discRest:/Discard the other cards/i.test(t)}; // Explorer's Guidance (seria 16: dokładnie k, reszta na kupkę)
  else if((m=t.match(/look at the top (\d+) cards of your deck and put (?:an?|1) ([^.]*?) you find there onto your Bench/i))) S.dig=mkDig(m[1],1,m[2],{bench:true,notFirst:/can't use this card during your first turn/i.test(t)}); // Grimsley's Move
  if(S.dig&&/if this Pokémon is in the Active Spot/i.test(t)) S.dig.active=true;
  // dociąganie Energii z górnych kart (Waitress, Grumpig, Kommo-o, Metang, Mega Rayquaza ex)
  if(!S.accel&&(m=t.match(/look at the top (\d+) cards of your deck and attach (any number of|up to \d+|an?|1) Basic (?:\{([GRWLPFDMN])\} )?Energy cards? you find there to ([^.]*?)(?:\.| in any way)/i))){
    const to=m[4]; S.accel={n:/any number/i.test(m[2])?4:+((m[2].match(/\d+/)||[1])[0]),from:"top",look:+m[1],types:m[3]?[SYMT[m[3]]]:[],only:/Dragon Pokémon/i.test(to)?["Dragon"]:[],tera:false,owner:"",cond:false,coin:0,ends:false,onEvo:false,self:/this Pokémon/i.test(to)}; }
  // szukanie Trenerów (Meowth ex, Call Bell, Team Rocket's Petrel, Aarune, Secret Box) i kart na wierzch talii (Crobat, Ciphermaniac's)
  if(!/Your turn ends/i.test(t)&&(m=t.match(/search your deck for (up to \d+ in any combination of|up to \d+|an?|1) ((?:[^.]*?)(?:Supporter|Trainer|Item|Stadium)[^.]*?) cards?(?:,| that| and put| reveal)/i))&&!/Pokémon Tool cards? that have/i.test(m[2])&&!/Energy/.test(m[2])){
    const sp=m[2], kinds=["Supporter","Item","Stadium","Trainer"].filter(k=>new RegExp(k).test(sp));
    const lst=(sp.match(/\b(?:an?|1) /g)||[]).length; let n=+((m[1].match(/\d+/)||[0])[0])||Math.max(1,lst+(/^(?:an?|1)$/i.test(m[1])?1:0)-1)||1;
    S.tutor={n:Math.min(n,kinds.filter(k=>k!=="Stadium").length>1?2:n),kinds,name:(t.slice(m.index).match(/^[^.]*?that ha(?:s|ve) "([^"]+)" in (?:its|their) names?/)||[])[1]||"",sec1:/only if you go second, and only during your first turn/i.test(t)};
    if(/discard 3 other cards from your hand/i.test(t)) S.tutor.cost=3; if(/Secret Box|Gary's Research Files/.test(c.n)){ S.tutor.n=2; S.tutor.kinds=["Item","Supporter"]; } }
  if(c.c==="T"&&!S.tutor&&(m=t.match(/Search your deck for up to (\d+) cards and put them into your hand/i))) S.tutor={n:+m[1],kinds:["any"],name:""}; /* seria 113: Cassiopeia */
  if(c.c==="T"&&/^You can use this card only when it is the last card in your hand/i.test(t)) S.last=1;
  if(c.c==="T"&&!S.tutor&&/Your turn ends/i.test(t)&&(m=t.match(/search your deck for up to (\d+) (Item|Supporter) cards/i))) S.tutor={n:+m[1],kinds:[m[2]],name:"",ends:1}; /* seria 113: Boxed Order */
  if(c.c==="T"&&(m=t.match(/At the end of this turn, if you have (\d+) or more cards in your hand, discard your hand/i))) S.amarys=+m[1]; /* seria 113: Amarys */
  if(S.tutor&&/if you have no cards in your hand/i.test(t)) S.tutor.empty=1;
  if(!S.tutor&&c.c==="P"&&(m=t.match(/^Once during your turn, you may search your deck for an? ([A-Z][^.]*?) card, reveal it, and put it into your hand/))&&!/Pokémon|Energy|Trainer|Item|Supporter|Tool|Stadium/.test(m[1])) S.tutor={n:1,kinds:["any"],name:m[1]}; // seria 27: Bonded by the Journey
  if(/Switch a card from your hand with the top card of your deck/i.test(t)) S.swapTop=1;
  if((m=t.match(/search your deck for (a|\d+) cards?[.,] shuffle your deck, then put (?:that card|those cards) on top/i))) S.tutor={n:m[1]==="a"?1:+m[1],kinds:["any"],top:true,active:/if this Pokémon is in the Active Spot/i.test(t)};
  // odzyskiwanie z kupki odrzuconych (Night Stretcher, Energy Retrieval, Max Rod, Lana's Aid, Tarragon)
  if((m=t.match(/put (up to \d+|an?|1)(?: in any combination of)? ([^.]*?) from your discard pile into your hand/i))&&/Pokémon|Energy/.test(m[2])&&!/Supporter|Sandwich/.test(m[2])){
    const sp=m[2], ty=sp.match(/\{([GRWLPFDMN])\}/); S.recover={n:+((m[1].match(/\d+/)||[1])[0]),p:/Pokémon/.test(sp),e:/Energy/.test(sp),noRB:/don't have a Rule Box/.test(sp),type:ty?SYMT[ty[1]]:""}; }
  if(/search your deck for a card that has no Abilities and evolves from 1 of your Pokémon, and put it onto that Pokémon to evolve it/i.test(t)) S.salv=true; // Salvatore
  if((m=t.match(/^Search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards, reveal them, and put them into your hand/i))){ S.esearch=+m[1]; S.esT=SYMT[m[2]]; } // seria 44: Firebreather
  if(S.dig&&/You may reveal a Pokémon and a Trainer card you find there/i.test(t)) S.dig.pt=1; // seria 44: Drayton
  if(/^Discard your hand and search your deck for a Pokémon, a Supporter card, and a Basic Energy card/i.test(t)) return {larry:1}; // seria 44: Larry's Skill
  if(c.c==="T"&&(m=t.match(/^Your opponent's Active Pokémon is now ((?:Asleep|Burned|Confused|Paralyzed|Poisoned)(?:(?:,| and|, and) (?:Asleep|Burned|Confused|Paralyzed|Poisoned))*)\.?$/i))) S.laser=[...m[1].matchAll(/Asleep|Burned|Confused|Paralyzed|Poisoned/gi)].map(x=>({asleep:"asleep",burned:"burn",confused:"confused",paralyzed:"paralyzed",poisoned:"poison"})[x[0].toLowerCase()]); // seria 46: Dangerous Laser
  if((m=t.match(/^Heal (\d+) damage from each Pokémon \(both yours and your opponent's\)\.?$/i))) S.healBoth=+m[1]; // seria 47: Grisham
  if((m=t.match(/^Heal (\d+) damage from your Active Pokémon\.?$/i))) S.healTy={n:+m[1],act:1}; /* seria 70: Cook */
  if((m=t.match(/^Heal (\d+) damage from each of your \{([A-Z])\} Pokémon\.?$/i))) S.healTy={n:+m[1],ty:SYMT[m[2]]}; /* seria 70: Clemont's Quick Wit */
  if(/^Put 1 of your Pokémon and all attached cards into your hand\.?$/i.test(t)) S.scoop=1; // seria 45: Scoop Up Cyclone
  if(!S.search&&!S.esearch&&/search your deck for [^.]*?Energy cards?/i.test(t)&&!/and discard them/i.test(t)&&!ROLE.accel.re.test(t)){ const k=(t.match(/up to (\d+)/i)||[])[1]; S.esearch=k?+k:/any number/i.test(t)?2:Math.max(1,(t.match(/Energy card\b/g)||[]).length); }
  if((m=t.match(/^Search your deck for a Basic \{([GRWLPFDMN])\} Energy card and a Basic \{([GRWLPFDMN])\} Energy card/i))) S.esTypes=[SYMT[m[1]],SYMT[m[2]]]; // seria 16: Adventure Lantern
  if(S.search&&(m=t.match(/in any combination of [^.]*?Pokémon and Basic \{([GRWLPFDMN])\} Energy cards/i))){ S.search.combE=SYMT[m[1]]; delete S.esearch; } // seria 16: Ethan's Adventure
  const td=t.replace(/\b(?:they|your opponent|opponent)\s+draws?\b[^.,]*/gi,"").replace(/draw a card for each of your opponent's Mega[^.]*/i,""), co=td.match(/If heads,[^.]*?draws? (\d+) cards?[^.]*\.\s*If tails,[^.]*?draws? (\d+) cards?/i), avg=co?Math.round((+co[1]+ +co[2])/2):0;
  if(/shuffle your hand into your deck|shuffles their hand into their deck|shuffles their hand and puts it on the bottom/i.test(td)&&(co||(m=td.match(/draws? (\d+) cards/i)))){ const m8=td.match(/if you have exactly 6 Prize cards remaining, draw (\d+) cards/i); S.draw={mode:"shuffle",n:m8?+m8[1]:co?avg:+m[1]}; if(m8&&m) S.draw.n5=+m[1]; if(/Each player shuffles their hand into their deck/i.test(td)) S.draw.both=1; } // w symulacji (tury 1–5) nikt nie bierze nagród
  else if((m=td.match(/discard your hand and draw (\d+) cards/i))) S.draw={mode:"discard",n:+m[1]};
  else if(co) S.draw={mode:"add",n:avg};
  else if(/draws? a card for each of (?:your|their) remaining Prize cards/i.test(t)) S.draw={mode:"shuffle",n:5};
  else if((m=td.match(/draw cards until you have (\d+) cards in your hand/i))) S.draw={mode:"refill",n:+m[1]};
  else if(/look at the top \d+ cards of your deck and put (?:1|one|any 1) of them into your hand/i.test(td)) S.draw={mode:"add",n:1};
  else if((m=td.match(/\bdraws? (\d+) cards?\b/i))) S.draw={mode:"add",n:+m[1]};
  else if(/\bdraws? a card\b/i.test(td)) S.draw={mode:"add",n:1};
  if(S.draw&&S.draw.mode==="add"&&(m=td.match(/If your opponent has (\d+) or fewer Prize cards remaining, draw (\d+) more cards/i))) S.draw.oppLow={k:+m[1],n:+m[2]}; /* seria 75: Emcee's Hype */
  if(S.draw&&S.draw.mode==="add"&&/you may have each player draw (a card|\d+ cards)/i.test(td)) S.draw.each=1; /* seria 52: Alluring Light */
  if(S.draw&&S.draw.mode==="add"&&(m=td.match(/look at the top (\d+) cards of your deck and put 1 of them into your hand\. Put the other card on the bottom of your deck/i))) S.draw.recon=+m[1]; /* seria 116: Recon Directive */
  if(/^Each player shuffles their hand and puts it on the bottom of their deck\. If either player put any cards/i.test(t)) S.draw={mode:"lucian",n:5}; // seria 39: Lucian
  if(S.draw&&/Before drawing cards, you may discard any number of cards from your hand/i.test(t)) S.draw.preDisc=1; // naprawa: nie przerywa else-if
  if(c.c==="T"&&S.draw&&/^You can use this card only if you discard another card from your hand/i.test(t)) S.morty=1; /* seria 77: Iris's Fighting Spirit */
  if(c.c==="T"&&S.draw&&/^Put 2 cards from your hand on the bottom of your deck in any order\. If you put 2 cards/i.test(t)) S.kofu=2; /* seria 77: Kofu */
  if((m=t.match(/^Once during your turn, you may use this Ability\. Your opponent shuffles their hand and puts it on the bottom of their deck\. If they put any cards on the bottom of their deck in this way, they draw (\d+) cards/i))){ S.gwing=+m[1]; delete S.draw; } /* seria 77: Grand Wing */
  if(/^Once during your turn, you may switch your Active Pokémon with 1 of your Benched Pokémon\. If you do, switch out your opponent's Active Pokémon to the Bench/i.test(t)) S.whirl=1; /* seria 79: Torrential Whirlpool */
  if(c.c==="T"&&/^Flip a coin\. If heads, put 2 damage counters on 1 of your opponent's Pokémon\. If tails, put 2 damage counters on your Active Pokémon/i.test(t)) S.vbomb=20; /* seria 77: Venture Bomb */
  if(c.c==="T"&&/^Turn 1 of your opponent's face-down Prize cards face up and choose a random card from your opponent's hand/i.test(t)) S.bbot=1; /* seria 80: Bother-Bot */
  if(c.c==="T"&&/^Discard all Pokémon Tools and Special Energy from all of your opponent's Pokémon, and discard a Stadium in play/i.test(t)) S.mblow=1; /* seria 117: Megaton Blower */
  if(c.c==="T"&&/^Your opponent counts the cards in their hand, shuffles those cards, and puts them on the bottom of their deck\. If they do, they draw that many cards/i.test(t)) S.memo=1; /* seria 117: Meddling Memo */
  if(S.draw&&(m=t.match(/If heads, you draw (\d+) cards, and your opponent draws (\d+) cards\. If tails, you draw (\d+) cards, and your opponent draws (\d+) cards/i))) S.draw.harl=[+m[1],+m[2],+m[3],+m[4]]; /* seria 78: Harlequin */
  if(c.c==="T"&&S.draw&&/^Ask your opponent if each player may take a Prize card/i.test(t)) S.surge=1; /* seria 78: Lt. Surge's Bargain */
  if(S.draw&&(m=t.match(/Then, if you have (\d+) or more cards in your hand, draw (\d+) more cards/i))) S.draw.more={at:+m[1],n:+m[2]}; /* seria 82: Billy & O'Nare */
  if(S.draw&&/^Draw a card for each of your Ancient Pokémon in play/i.test(t)) S.draw.perAnc=1; /* seria 82: Awakening Drum */
  if(S.draw&&(m=t.match(/If your opponent has (\d+) or fewer Prize cards remaining, draw (\d+) cards instead/i))) S.draw.oppAlt={k:+m[1],n:+m[2]}; /* seria 99: Lacey */
  if(c.c==="T"&&/^Draw a card for each of your opponent's Mega Evolution Pokémon ex in play/i.test(t)) S.draw={mode:"add",n:0,perOMega:1}; /* seria 99: Jett */
  if((m=t.match(/^Heal (\d+) damage from your Active Pokémon\. If that Pokémon is an Arven's Pokémon, heal (\d+) damage from it instead/i))) S.heal={n:+m[1],minE:0,arv:+m[2]}; /* seria 82: Arven's Sandwich */
  if(S.draw&&(m=t.match(/flip a coin\. If heads, draw (\d+) cards\. If tails, draw (\d+) cards/i))) S.draw.coin=[+m[1],+m[2]]; /* seria 84: Drasna */
  if(S.draw&&/^Your opponent reveals their hand, and you draw a card for each Pokémon you find there/i.test(t)) S.draw.emma=1; /* seria 86: Emma */
  if((m=t.match(/^Heal (\d+) damage from your Active \{([A-Z])\} Pokémon\.?$/i))) S.heal={n:+m[1],minE:0,ty:SYMT[m[2]]}; /* seria 84: Dragon Elixir */
  if((m=t.match(/^Heal (\d+) damage and remove a Special Condition from your Active Pokémon/i))) S.heal={n:+m[1],minE:0,cure1:1}; /* seria 115: Lumiose Galette */
  if(/If you go first, you may use this card during your first turn/i.test(t)) S.firstOK=true; // Carmine, Team Rocket's Proton
  if(S.draw){
    if(/Knocked Out during your opponent's last turn|flip a coin|if you have exactly|discard your hand|if you have [^.]*? in play|if this Pokémon is in the Active Spot|during your first turn/i.test(t)&&c.c==="P") S.draw.cond=true;
    if(/in order to use this (?:Ability|card)|discard [^.]*? from your hand/i.test(t)) S.draw.cost=1;
    if(/shuffle this Pokémon and all attached cards into your deck/i.test(t)) S.draw.self=true;
    if(/discard (?:a|1|2) (?:other )?cards? from your hand/i.test(t)) S.draw.cost=1;
    if(/^You must discard 2 cards from your hand in order to use this Ability/i.test(t)) S.draw.cost=2; /* seria 78: Reconstitute */
    if(/^You must put a card from your hand on the bottom of your deck in order to use this Ability/i.test(t)){ S.draw.cost=1; S.draw.bot=1; } /* seria 124: Up-Tempo */
    { const mE=t.match(/You must discard a Basic \{([GRWLPFDMN])\} Energy from this Pokémon in order to use this Ability/i); if(mE){ S.draw.cost=0; S.draw.costE=SYMT[mE[1]]; } } /* zgł. 140227: Flashing Draw */
    if(/Draw a card for each of your opponent's Benched Pokémon/i.test(t)&&c.c==="T"){ S.draw={mode:"oppB",n:0}; S.morty=1; } // seria 26: Morty's Conviction
  }
  if(S.draw&&c.c==="P"&&/^Once during your turn, if any of your Pokémon were Knocked Out during your opponent's last turn, you may draw \d+ cards/i.test(t)){ S.draw.cond=false; S.draw.kod=true; } // Flip the Script
  if(S.draw&&c.c==="P"&&/^Once during your turn, if this Pokémon is in the Active Spot, you may use this Ability\. Draw \d+ cards/i.test(t)){ S.draw.cond=false; S.draw.actOnly=true; } // Run Errand
  if(c.c==="P"&&/^Your Basic Pokémon in play have no Retreat Cost/i.test(t)) S.skyline=1; // Skyliner, Cottony Carrier
  if(c.c==="P"&&(m=t.match(/^Once during your turn, you may put (\d+) damage counters on 1 of your opponent's Pokémon\. If you use this Ability, this Pokémon is Knocked Out/i))) S.curse=10*m[1]; // Cursed Blast
  if(c.c==="P"&&(m=t.match(/^Once during your turn, if this Pokémon is in the Active Spot, you may discard a Basic \{([GRWLPFDMN])\} Energy card from your hand in order to use this Ability\. Place (\d+) damage counters on 1 of your opponent's Pokémon/i))) S.shuri={type:SYMT[m[1]],n:10*m[2]}; // seria 34: Mortal Shuriken
  if(c.c==="P"&&/^Once during your turn, if this Pokémon is on your Bench, you may switch it with your Active Pokémon\.?$/i.test(t)) S.showT=1; /* seria 72: Showtime */
  if(c.c==="P"&&/^Once during your turn, you may use this Ability\. Switch your Active Pokémon with 1 of your Benched Pokémon\.?$/i.test(t)) S.skyT=1; /* seria 66: Sky Transport */
  if(c.c==="P"&&/^Once during your turn, if this Pokémon is in the Active Spot, you may make your opponent's Active Pokémon Burned\.?$/i.test(t)) S.scald=1; /* seria 65: Scalding Steam */
  if(c.c==="P"&&/^Once during your turn, you may use this Ability\. Flip a coin\. If heads, discard a random card from your opponent's hand\.?$/i.test(t)){ S.skyH=1; delete S.draw; } /* seria 125: Sky Hunt */
  if(c.c==="P"&&(m=t.match(/^Once during your turn, if this Pokémon is in the Active Spot, you may have your opponent shuffle their hand into their deck and draw (\d+) cards/i))){ S.distF=+m[1]; delete S.draw; } /* seria 123: Distorted Future */
  if(c.c==="P"&&/^Once during your turn, if this Pokémon is in the Active Spot, you may make your opponent's Active Pokémon Asleep\.?$/i.test(t)) S.calm=1; /* seria 120: Calming Light */
  if(c.c==="P"&&(m=t.match(/^Once during your turn, you may heal (\d+) damage from your Active Pokémon\.?$/i))) S.healA={n:+m[1]}; /* seria 120: Healing Leaves */
  if(c.c==="P"&&(m=t.match(/^Once during your turn, if this Pokémon is in the Active Spot, you may use this Ability\. Heal (\d+) damage from this Pokémon\.?$/i))) S.healA={n:+m[1],self:1}; /* seria 120: Oceanic Gain */
  if(c.c==="P"&&(m=t.match(/^As often as you like during your turn, you may use this Ability\. Move an? (Basic )?(?:\{([GRWLPFDMN])\} )?Energy from 1 of your (other |Benched )?Pokémon to (another of your Pokémon|this Pokémon|your Active Pokémon)\.?$/i))) S.emove={basic:!!m[1],type:m[2]?SYMT[m[2]]:"",from:(m[3]||"any").trim(),to:/another/i.test(m[4])?"any":/this/i.test(m[4])?"self":"act"}; // seria 36: Mega Venusaur ex, Azumarill ex, Dewgong
  if(c.c==="P"&&(m=t.match(/^(.+?) used by this Pokémon costs \{C\} less for each Prize card your opponent has taken/i))) S.season=m[1]; // Seasoned Skill
  if(c.c==="P"&&(m=t.match(/^Attacks used by your Future Pokémon, except any Iron Crown ex, do (\d+) more damage/i))) S.cobalt=+m[1]; // Cobalt Command
  if(S.search&&/for up to \d+ Pokémon ex\b/i.test(t)) S.search.exOnly=true; // Cyrano
  if((m=t.match(/Each player shuffles their hand into their deck\. Then, you draw (\d+) cards, and your opponent draws (\d+) cards/i))){ S.ustamp={me:+m[1],op:+m[2]}; if(/Team Rocket's Pokémon were Knocked Out/i.test(t)) S.ustamp.tr=1; delete S.draw; delete S.reshuf; } // Unfair Stamp
  if(ROLE.accel.re.test(t)){
    const k=(t.match(/(?:attach|search your deck for) up to (\d+)[^.]*?Energy/i)||[])[1];
    S.accel={n:k?Math.min(5,+k):/or 1 of each/i.test(t)?2:1,each:/or 1 of each/i.test(t),from:/from your deck|Attach the other to|search your deck for [^.]*?Energy[^.]*?and attach/i.test(t)?"deck":/from your discard pile/i.test(t)?"discard":"hand",
      types:[...t.matchAll(/\{([GRWLPFDMN])\} Energy/g)].map(x=>SYMT[x[1]]),
      only:[...t.matchAll(/(?:to (?:1 of )?your|of your|and) (?:Benched )?\{([GRWLPFDMNC])\} Pokémon/g)].map(x=>SYMT[x[1]]), tera:/only if you have (?:any )?Tera Pokémon in play/i.test(t), owner:((t.match(/to (?:1 of )?your (?:Benched )?([A-Z][\w-]*'s) Pokémon/)||[])[1]||""),
      cond:c.c==="P"&&/flip a coin|Knocked Out|if you have [^.]*? in play/i.test(t),
      coin:c.c!=="P"?(/both of them are heads/i.test(t)?.25:/flip a coin/i.test(t)?.5:0):0, ends:/Your turn ends/i.test(t), often:/As often as you like/i.test(t), onEvo:/When you play this Pokémon from your hand to evolve/i.test(t),
      self:/to this Pokémon/i.test(t)&&!/to (?:1 of )?your (?:Benched )?(?:\{[A-Z]\} )?Pokémon|to your (?:Benched )?Pokémon/i.test(t)};
  }
  if(S.accel&&(m=t.match(/if you have any \{([A-Z])\} Mega Evolution Pokémon ex in play/i))){ S.accel.needMega=SYMT[m[1]]; S.accel.cond=false; } /* seria 61: Excited Turbo */
  if(S.accel&&!S.accel.types.length&&(m=t.match(/Attach (?:a|an|up to \d+) Basic (Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal) Energy cards? from your (?:discard pile|deck|hand)/i))) S.accel.types=[m[1]]; // seria 22: Generator's Touch
  if(c.c==="T"&&(m=t.match(/You can use this card only if your opponent has (\d+) or fewer Prize cards remaining\.\s*Your opponent shuffles their hand and puts it on the bottom of their deck\. If they put any cards on the bottom of their deck in this way, they draw (\d+) cards/i))) return {redCard:{prizes:+m[1],draw:+m[2]}}; // Special Red Card: tylko w prawdziwej grze (Gym), w symulacji solo nie działa
  if((m=t.match(/Attach up to (\d+) Basic Energy cards? from your discard pile to 1 of your (Stage 2|Stage 1|Basic) Pokémon/i))) S.accel={n:+m[1],from:"discard",types:[],only:[],stage:m[2],tera:false,owner:"",cond:false,coin:0,ends:false,often:false,onEvo:false,self:false}; // seria 10: Rosa's Encouragement
  if(S.accel&&S.accel.from==="discard"&&c.c==="T"&&/from your discard pile to 1 of your Benched/i.test(t)) S.accel.bench=1; // Wondrous Patch
  if(S.accel&&c.c==="T"&&(m=t.match(/Choose up to (\d+) of your Benched (?:\{[A-Z]\} )?Pokémon and attach a Basic Energy card from your discard pile to each of them/i))){ S.accel.bench=1; S.accel.multi=+m[1]; } /* bugi-b1: Glass Trumpet */
  if(S.accel&&c.c==="P"&&S.accel.from==="hand"&&/from your hand to 1 of your Benched/i.test(t)) S.accel.bench=1; // seria 18: Ethan's Ho-Oh ex
  if(S.accel&&S.accel.from==="top"&&/put them on the bottom of your deck/i.test(t)) S.accel.bottom=1; // seria 18: Metang, Mega Rayquaza ex
  if(/You can use this card only if you have more Prize cards remaining than your opponent/i.test(t)) S.behind=1;
  if(c.c==="T"&&(m=t.match(/^(Flip a coin\. If heads, )?discard an Energy from 1 of your opponent's Pokémon\.?$/i))) S.hammer={coin:!!m[1]};
  if(c.c==="T"&&/^You can use this card only if any of your Pokémon were Knocked Out during your opponent's last turn\.\s*Discard an Energy from 1 of your opponent's Pokémon\.?$/i.test(t)) S.hammer={coin:false,ko:1}; // seria 44: Rust Syndicate Grunt // Crushing Hammer
  if(c.c==="T"&&/^You can use this card only if you discard a Basic \{R\} Energy card from your hand/i.test(t)&&/Discard a Pokémon Tool or Special Energy card from 1 of your opponent's Pokémon, or discard a Stadium in play/i.test(t)) S.torch=1; // seria 30: Blowtorch
  if(c.c==="T"&&(m=t.match(/^Choose up to (\d+) Pokémon Tools attached to Pokémon \(yours or your opponent's\) and discard them/i))) S.scrap=+m[1]; // seria 12: Tool Scrapper
  if(c.c==="T"&&(m=t.match(/^Your opponent reveals their hand, and you discard up to (\d+) Item cards you find there/i))) S.eri=+m[1]; // seria 12: Eri
  if(c.c==="P"){
    if(S.accel&&S.draw&&S.accel.self&&S.accel.from==="hand"&&/If you attached Energy to a Pokémon in this way, draw a card/i.test(t)) S.accelDraw=1; /* bugi-b1: Teal Dance */
    if(S.accel&&(/attach it to 1 of your Benched/i.test(t)||S.accel.from==="discard"&&/from your discard pile to 1 of your Benched/i.test(t))){ S.accel.benchOnly=true; const cm=t.match(/place (\d+) damage counters on that Pokémon/i); if(cm) S.accel.counters=+cm[1]; } // Toxtricity
    if(S.draw&&(m=t.match(/if you have (\S+) in play, you may discard a Basic \{([GRWLPFDMN])\} Energy card from your hand in order to use this Ability/i))) S.lunar={mon:m[1],type:SYMT[m[2]]}; // Lunatone
    if(S.draw&&(m=t.match(/^Once during your turn, you may discard a Basic (?:\{([GRWLPFDMN])\}|(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal)) Energy card from your hand in order to use this Ability/i))){ S.lunar={mon:null,type:m[1]?SYMT[m[1]]:m[2]}; S.draw.cost=0; S.draw.cond=true; } /* seria 100: Flaring Magic */
    if(/^Once during your turn, you may move a Basic Energy from 1 of your Pokémon to another of your Pokémon/i.test(t)) S.hswitch=1; /* seria 101: Happy Switch */
    if(/^Once during your turn, you may use this Ability\. Flip a coin\. If heads, switch in 1 of your opponent's Benched Pokémon to the Active Spot\.?$/i.test(t)){ S.cinv=1; S.cinvNC=1; } /* seria 112: Maternal Call */
    if(/^Once during your turn, you may look at the top card of your deck\. You may discard that card\.?$/i.test(t)) S.sseek=1; /* seria 112: Snack Seek */
    if(/^Once during your turn, if this Pokémon is on your Bench, you may use this Ability\. Attach an Energy card from your hand to your Active Larry's Pokémon/i.test(t)) S.lcharge=1; /* seria 111: Lethargic Charge */
    if(/^Once during your turn, if this Pokémon is on your Bench, and if you have any Mega Evolution Pokémon ex in play, you may use this Ability\. Switch this Pokémon with your Active Pokémon/i.test(t)){ S.showT=1; S.needMega=1; } /* seria 111: Excited Dash */
    if(/^Once during your turn, you may use this Ability\.\s*Draw a card\. If you do, you may put a card from your hand on the bottom of your deck/i.test(t)) S.dsd=1; /* seria 111: Deep Sea Draw */
    if(/^When you play this Pokémon from your hand onto your Bench during your turn, you may heal 30 damage from your Active Pokémon and have it recover from a Special Condition/i.test(t)) S.oheal=30; /* seria 110: Obliging Heal */
    if((m=t.match(/^Once during your turn, if you have any \{G\} Mega Evolution Pokémon ex in play, you may use this Ability\. Heal (\d+) damage from 1 of your Pokémon/i))) S.xheal=+m[1]; /* seria 110: Excited Heal */
    if(/^Once during your turn, if this Pokémon is in the Active Spot, you may use this Ability\. Each player draws a card/i.test(t)) S.awings=1; /* seria 108: Alluring Wings */
    if(/^Once during your turn, you may flip a coin\. If heads, switch in 1 of your opponent's Benched Pokémon to the Active Spot, and the new Active Pokémon is now Confused/i.test(t)) S.cinv=1; /* seria 108: Captivating Invitation */
    if(/^Once during your turn, if this Pokémon is in the Active Spot, you may devolve 1 of your opponent's evolved Pokémon by putting the highest Stage Evolution card on it into your opponent's hand/i.test(t)) S.awing=1; /* seria 108: Ancient Wing */
    if(/^When you play this Pokémon from your hand onto your Bench during your turn, you may discard the top card of your opponent's deck/i.test(t)) S.sshear=1; /* seria 108: Sudden Shearing */
    if(/^Once during your turn, you may flip a coin\. If heads, choose Burned, Confused, or Poisoned\. Your opponent's Active Pokémon is now affected by that Special Condition/i.test(t)) S.sslime=1; /* seria 106: Selective Slime */
    if((m=t.match(/^Once during your turn, you may put (\d+) damage counters on this Pokémon\. If you do, during this turn, attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon/i))) S.theart={n:10*m[1],b:+m[2]}; /* seria 106: Torrential Heart */
    if(/^Once during your turn, you may use this Ability\. Flip a coin\. If heads, put an Energy attached to your opponent's Active Pokémon into their hand/i.test(t)) S.bwind=1; /* seria 105: Boisterous Wind */
    if((m=t.match(/^Once during your turn, if this Pokémon is in the Active Spot, you may put a Basic Pokémon with (\d+) HP or less from your discard pile onto your Bench/i))) S.gfin=+m[1]; /* seria 102: Gentle Fin */
    if(/Once during your turn, you may use this Ability\. Switch out your opponent's Active Pokémon to the Bench\./i.test(t)) S.swopp=true; // Arboliva
    const on=t.match(/You can't use more than 1 (.+?) Ability (?:during your turn|each turn)/i); if(on) S.once=on[1];
  }
  if(c.c==="P"){ // seria 17
    if((m=t.match(/switch 1 of your Benched \{([A-Z])\} Pokémon, except any (.+?), with your Active Pokémon\. If you do, the new Active Pokémon is now Poisoned/i))) S.chains={type:SYMT[m[1]],not:m[2]}; // Pecharunt ex
    if(/if this Pokémon is in the Active Spot, you may shuffle it and all attached cards into your deck/i.test(t)) S.tele=1; // Abra
    if((m=t.match(/this Pokémon can use the (.+?) attack for \{C\}/i))&&/"Colress"/.test(t)) S.plasma={atk:m[1]}; // Kyurem
    if(/When you play this Pokémon from your hand onto your Bench during your turn, you may switch it with your Active Pokémon\. If you do, you may move any amount of Energy from your other Pokémon to this Pokémon/i.test(t)) S.vernier=1; // Iron Leaves ex
    if(/if this Pokémon is in your hand, and if you have any Colorless Mega Evolution Pokémon ex in play, you may use this Ability\. Put this Pokémon onto your Bench/i.test(t)) S.dive=1; // Talonflame ex
    if(/Each Basic \{G\} Energy attached to all of your Pokémon provides \{G\}\{G\} Energy/i.test(t)) S.wild=1; // Meganium
  }
  if(c.c==="T"&&/is damaged by an attack from your opponent's Pokémon/i.test(t)) return {}; // seria 17: Lucky Helmet – działa tylko w turze rywala
  if(c.n==="Mystery Garden") return {}; // seria 39: obsługa w silniku (mgOk)
  if(c.n==="Grand Tree") return {}; // seria 38: obsługa w silniku (gtOk)
  if(c.n==="Team Rocket's Factory") return {}; // seria 17: obsługa w silniku (factOk)
  if(c.c==="P"){ // seria 18
    if(/Damage counters on each Pokémon[^.]*can't be moved to other Pokémon/i.test(t)) S.watch=1; // Patrat Watchful Eye
    if(/if your Active Pokémon has the Festival Lead Ability, you may search your deck for a card and put it into your hand/i.test(t)) S.groove=1; // Thwackey
  }
  if(c.c==="T"){ // seria 20
    if(S.draw&&(m=t.match(/If all of your Pokémon in play are Team Rocket's Pokémon, draw cards until you have (\d+) cards/i))) S.draw.tr8=+m[1]; // Ariana
    if(S.draw&&/^Switch your Active Pokémon with 1 of your Benched Pokémon\. If you do, draw cards until/i.test(t)) S.draw.surf=1; // Surfer
    if(/^Switch your Active Team Rocket's Pokémon with 1 of your Benched Team Rocket's Pokémon\. If you do, switch in 1 of your opponent's Benched Pokémon/i.test(t)) S.giov=1; // Giovanni
    if((m=t.match(/^Heal all damage from 1 of your Pokémon that has (\d+) HP or less remaining/i))) S.bianca=+m[1]; // Bianca's Devotion
    if((m=t.match(/^Put up to (\d+) Supporter cards from your discard pile into your hand/i))) S.recover={n:+m[1],s:1}; // Miracle Headset
  }
  if(c.c==="T"){ // seria 19
    if((m=t.match(/Look at the top (\d+) cards of your deck and put up to (\d+) of them into your hand/i))&&/Knocked Out during your opponent's last turn/i.test(t)) return {hassel:{look:+m[1],k:+m[2]}}; // Hassel
    if((m=t.match(/^Heal (\d+) damage from 1 of your Pokémon, and it recovers from all Special Conditions/i))) S.lady=+m[1]; // Pokémon Center Lady
    if((m=t.match(/^Heal (\d+) damage from 1 of your \{([A-Z])\} Pokémon\.$/i))){ S.lady=+m[1]; S.ladyT=SYMT[m[2]]; S.ladyNC=1; } // seria 41: Jacinthe
    if((m=t.match(/^During your opponent's next turn, all of your \{([A-Z])\} Pokémon take (\d+) less damage from attacks from your opponent's Pokémon/i))) S.ironD={ty:SYMT[m[1]],n:+m[2]}; // seria 41: Iron Defender
    if((m=t.match(/^During your opponent's next turn, all of your Pokémon take (\d+) less damage from attacks from your opponent's Pokémon/i))) S.ironD={ty:null,n:+m[1]}; /* seria 98: Jasmine's Gaze */
    if((m=t.match(/^Choose a Pokémon ex in your discard pile that has "(.+?)" in its name, and switch it with 1 of your Pokémon ex in play that has "\1" in its name/i))) S.mask=m[1]; /* seria 59: Ogre's Mask */
    if((m=t.match(/^Devolve 1 of your evolved \{([A-Z])\} Pokémon by putting any number of Evolution cards on it into your hand/i))) S.devolve=SYMT[m[1]]; /* seria 60: Strange Timepiece */
    if((m=t.match(/^Choose 1 or both:\s*•\s*Shuffle up to (\d+) \{([A-Z])\} Pokémon from your discard pile into your deck\.\s*•\s*Shuffle up to \d+ Basic \{[A-Z]\} Energy cards from your discard pile into your deck/i))) S.haul={n:+m[1],ty:SYMT[m[2]]}; /* seria 64: Great Haul Net */
    if((m=t.match(/^Reveal the top (\d+) cards of your opponent's deck\. You may choose any number of Basic Pokémon you find there and put those Pokémon onto their Bench/i))) S.flute=+m[1]; /* seria 61: Accompanying Flute */
    if(/^You must play 2 Transformation Tome cards at once/i.test(t)) S.tome=1; /* seria 61 */
    if(/^Discard a Special Energy from 1 of your opponent's Pokémon\.?$/i.test(t)) S.hammer={coin:false,spec:true}; // Enhanced Hammer
    if((m=t.match(/^Choose up to (\d+) of your \{D\} Pokémon\. For each of those Pokémon, search your deck for a Basic \{D\} Energy card and attach it/i))){ delete S.accel; S.janine=+m[1]; } // Janine's Secret Art
  }
  if(c.c==="T"&&/you can use this card only if (?:[^.]*Knocked Out|your opponent has|you have more Prize cards)/i.test(t)) return S.ustamp?{ustamp:S.ustamp}:S.behind&&S.accel?{accel:S.accel,behind:1}:S.hammer&&S.hammer.ko?{hammer:S.hammer}:{}; /* seria 44: + Rust Syndicate Grunt */ // seria 10b: Rosa // comeback cards never trigger in a solo game
  if(c.c==="P"&&/is damaged by an attack|is Knocked Out by damage|when this Pokémon moves from|whenever you attach/i.test(t)) return {}; // efekty pasywne, nie do zagrania w swojej turze
  if(c.c==="P"&&/When you play this Pokémon from your hand to evolve/i.test(t)) for(const k of ["draw","search","dig","tutor"]) if(S[k]) S[k].onEvo=true; if(S.tutor&&S.tutor.onEvo&&/if you have any Tera Pokémon in play/i.test(t)) S.tutor.tera=1; // seria 16: Jewel Seeker
  if(c.c==="P"&&/When you play this Pokémon from your hand onto your Bench/i.test(t)){ for(const k of ["search","draw","accel","dig","tutor"]) if(S[k]) S[k].onPlay=true; }
  return S;
}
function prepBrain(){
  const evBy={}; for(const c of CARDS) if(c.ev) evBy[c.n]=c.ev;
  for(const c of CARDS) if(c.c==="P"&&c.stage!=="Basic"&&!c.ev) c.ev=evBy[c.n]||EV_FIX[c.n]||undefined;
  for(const c of CARDS) if(c.c==="T"&&!c.e){ const sib=CARDS.find(x=>x.n===c.n&&x.e); if(sib) c.e=sib.e; } // np. Ultra Ball z dodatku 30th ma w danych pusty tekst
  for(const c of CARDS){
    (NAME2C[c.n]=NAME2C[c.n]||[]).push(c);
    if(c.ev) (EVO_TO[c.ev]=EVO_TO[c.ev]||[]).push(c);
    const ab=(c.ab||[]).map(a=>a.e||"").join(" "), at=(c.at||[]).map(a=>a.e||"").join(" ");
    c._tx=[c.e||"",ab,at].join(" ");
    c._sup=c.c==="P"?ab:(c.e||"");
    c._S=parseSim(c); xSim(c); { const z=c.c==="P"&&(c._sup||"").match(/^Once during your turn, if you played (.+?) from your hand this turn, you may/i); if(z&&c._S) c._S.needPl=z[1]; } /* seria 121 */
    c._roles=ROLES.filter(r=>r.re.test(c._sup)).map(r=>r.id);
    if(c._S.dig&&c._S.dig.poke&&!c._roles.includes("searchP")) c._roles.push("searchP"); // Bug Catching Set, Dusk Ball…
    if(c._S.accel&&c._S.accel.from==="top"&&!c._S.accel.self&&!c._roles.includes("accel")) c._roles.push("accel"); // Waitress, Metang…
    if(c._S.accel&&c._S.accel.self) c._roles=c._roles.filter(r=>r!=="accel"); // only powers up itself
    c._atks=(c.at||[]).map(parseAtk);
    { const TMA={"Core Memory":[{n:"Geobuster",cost:["Fighting","Fighting","Fighting","Fighting"],d:"350",e:"Discard all Energy from this Pokémon."}],"Technical Machine: Fluorite":[{n:"Fluorite",cost:["Grass","Water","Psychic"],d:"",e:"Discard all Energy from this Pokémon, and heal all damage from each of your Tera Pokémon."}]}; if(c.sub==="Tool"&&TMA[c.n]) c._tmAt=TMA[c.n].map(parseAtk); } /* boty 07: TM */
    { const dt=(c.ab||[]).map(z=>z.e||"").join(" ").match(/As long as this Pokémon is in play, it is \{([A-Z])\} and \{([A-Z])\} type/i); if(dt&&SYMT[dt[1]]&&SYMT[dt[2]]) c.t=[SYMT[dt[1]],SYMT[dt[2]]]; } /* seria 95: Double Type */
    c._dmg=Math.max(0,...c._atks.map(a=>a.eff));
    const best=c._atks.slice().sort((a,b)=>(b.eff-15*b.cost)-(a.eff-15*a.cost)||b.eff-a.eff)[0];
    c._best=best||null; c._need=best?best.need:{}; c._cost=best?best.cost:0; c._atk=best?best.n:"";
    c._acond=best?best.cond:""; c._abase=best?best.base:0;
    const o=c.n.match(/^(.+?'s) /); c._owner=o?o[1]:"";
    if(c.basicE){ const m=c.n.match(/^Basic (\w+) Energy$/); c._etype=m?m[1]:(c.t||[])[0]; }
    if(c.c==="E") eProv(c);
    c._prizes=c.mega?3:(c.ex?2:1);
    if(c.c==="P"&&(c.ex||c.mega)&&c.hp) FMT_EX_HP.push(c.hp);
  }
  FMT_EX_HP.sort((a,b)=>a-b);
}
const isPromo=k=>/Promo/i.test((SETS[k]||{}).n||"");
const bestPrint=c=>pickPrint(c.p); // regular expansion print first, then promo, full arts last
const hasReal=c=>c.p.some(id=>!isPromo(PRINTS[id].s))?1:0; // promo-only versions go last
/* evolution partners: prefer the version printed in the same set as the card it evolves into / from */
const setsOf=(...cs)=>new Set(cs.flatMap(c=>c?c.p.map(id=>PRINTS[id].s):[]));
const inSets=(c,S)=>c.p.reduce((m,id)=>S.has(PRINTS[id].s)?Math.max(m,isPromo(PRINTS[id].s)?1:2):m,0); // a shared real set beats a shared promo set
function lineRefSets(D,i){ const L=D.line; const refs=[D.star]; for(const n of L.slice(i+1)) for(const it of D.items) if(it.c.n===n) refs.push(it.c); return setsOf(...refs); }
/* attack: base damage + bonus; bonus counts only when the condition is one the simulator can play out */
const COND_PL={emptyHand:"gdy nie masz kart na ręce"};
/* what an Energy card provides: list of units, each a type, "Any", or "Psychic|Darkness" (either); some Special Energy give more on Basic / Evolution / Stage 2 Pokémon */
const SYM2T=Object.fromEntries(Object.entries({G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",N:"Dragon",C:"Colorless"}));
const symUnits=str=>[...str.matchAll(/\{([A-Z])\}/g)].map(m=>SYM2T[m[1]]||"Colorless");
function eProv(c){
  if(c.basicE){ c._prov=[c._etype]; c._provIf=[]; return; }
  const tx=(c.e||"").replace(/\s+/g," "); let base=["Colorless"]; const ifs=[];
  let m=tx.match(/it provides ((?:\{[A-Z]\})+) Energy/); if(m) base=symUnits(m[1]);
  m=tx.match(/it provides every type of Energy but provides only (\d+) Energy at a time/); if(m&&!/^[^.]*If this card is attached/.test(tx.slice(0,tx.indexOf(m[0])).split(". ").pop())) base=Array(+m[1]).fill("Any");
  m=tx.match(/provides (\d+) in any combination of ((?:\{[A-Z]\}(?: Energy)?(?:,? (?:and |or )?)?)+)/); if(m) base=Array(+m[1]).fill(symUnits(m[2]).join("|"));
  for(const mm of tx.matchAll(/If this card is attached to an? (Basic|Evolution|Stage 2) Pokémon, (?:this card|it) provides (every type of Energy but provides only (\d+) Energy at a time|((?:\{[A-Z]\})+) Energy)/g))
    ifs.push({on:mm[1],units:mm[3]?Array(+mm[3]).fill("Any"):symUnits(mm[4])});
  c._prov=base; c._provIf=ifs;
}
/* @if cf11 */
const provOn=(c,p)=>(!c.basicE&&typeof CF11P35==="function")?CF11P35(c,p,provOn0):provOn0(c,p); /* 35c */
const provOn0=(c,p)=>{ if(!c._prov) eProv(c); for(const x of c._provIf) if(x.on==="Basic"?p.stage==="Basic":x.on==="Stage 2"?p.stage==="Stage 2":p.stage&&p.stage!=="Basic") return x.units; return c._prov; };
/* @else */
const provOn=(c,p)=>{ if(!c._prov) eProv(c); for(const x of c._provIf) if(x.on==="Basic"?p.stage==="Basic":x.on==="Stage 2"?p.stage==="Stage 2":p.stage&&p.stage!=="Basic") return x.units; return c._prov; };
/* @endif */
const bAmt=(fx,d,b)=>{ const v=b!=null?b:fx.bench; return fx.benchPerD?v*Math.floor(d.dmg/10):v; }; // seria 34: Strike the Sleeper
const unitFits=(u,t)=>u===t||u==="Any"||(u.includes("|")&&u.split("|").includes(t));
function parseAtk(a){
  const base=parseInt(a.d,10)||0, cost=(a.cost||[]).length, need={};
  for(const t of a.cost||[]) if(t!=="Colorless") need[t]=(need[t]||0)+1;
  let bonus=0, cond="", ctext="";
  const sent=(a.e||"").split(/(?<=\.)\s+/).find(x=>/does \d+ more damage/i.test(x));
  if(sent&&/\+$/.test(a.d||"")){ bonus=+sent.match(/does (\d+) more damage/i)[1]; ctext=sent;
    cond=/for each/i.test(sent)?"each":/^If you have no cards in your hand/i.test(sent)?"emptyHand":"other"; }
  const times=/×$/.test(a.d||""); // "60×": damage times something – count it as about 2×
  const eff=times?base*2:base+(COND_PL[cond]?bonus:0);
  return {n:a.n,base,bonus,cond,ctext,cost,need,eff,times,e:a.e||""};
}
const SVIEW=new Map();
function starView(star,name){ // the star card, seen through the attack the player picked
  if(!star||!name||!star._atks) return star; const a=star._atks.find(x=>x.n===name); if(!a||a===star._best) return star;
  const key=star.k+"|"+name; let v=SVIEW.get(key);
  if(!v){ v=Object.create(star); Object.assign(v,{_best:a,_atk:a.n,_cost:a.cost,_need:a.need,_dmg:a.eff,_acond:a.cond,_abase:a.base}); SVIEW.set(key,v); }
  return v; }
const dmgTxt=st=>{ const b=st._best; if(!b) return `za ${st._dmg}`; if(b.times) return `za ${b.base}× (ok. ${b.eff})`; if(!b.eff) return "(obrażenia zależą od opisu ataku)"; return `za ${b.eff}`; };
const starDmg=st=>st&&st._best?st._best.eff:(st?st._dmg:0);
const atkCondNote=st=>st&&COND_PL[st._acond]?` ${COND_PL[st._acond]} (inaczej ${st._abase})`:"";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function pAtLeast1(N,K,n){ if(K<=0||N<=0) return 0; n=Math.min(n,N); let p=1; for(let i=0;i<n;i++){ p*=(N-K-i)/(N-i); if(p<=0) return 1; } return 1-p; }
const pct=x=>Math.round(x*100)+"%";
const lineOf=star=>{ const chain=[star.n]; let cur=star, guard=0;
  while(cur&&cur.ev&&guard++<4){ chain.unshift(cur.ev); const prev=NAME2C[cur.ev]; cur=prev&&prev[0]; if(!prev) break; }
  return chain; };
const deckSig=()=>DECK?DECK.id+"|"+(DECK.star||"")+"|"+(DECK.atk||"")+"|"+Object.entries(DECK.cards).sort().map(x=>x.join(":")).join(","):"";
let _DI={sig:null,D:null};
function deckInfo(){
  const sig=deckSig(); if(_DI.sig===sig&&_DI.D) return _DI.D;
  const D={sig,items:[],names:new Set(),qn:{},needs:{},owners:new Set(),roles:{},n:0,P:0,T:0,E:0,basics:0,sup:0,items_:0,tools:0,stad:0,ace:0,eType:{},specE:0,hp:0,hpN:0,ex:0,mega:0,rc:0,rcN:0,hasStage2:false,hasEvo:false,hasTera:false,tx:"",star:null,line:[],ptypes:[],needTypes:[],eTarget:10};
  ROLES.forEach(r=>D.roles[r.id]=0);
  if(!DECK){ _DI={sig,D}; return D; }
  const byKey={};
  for(const [pid,q] of Object.entries(DECK.cards)){ const p=PRINTS[pid]; if(!p) continue; byKey[p.k]=(byKey[p.k]||0)+q; }
  for(const [k,q] of Object.entries(byKey)){ const c=BYKEY[k]; if(!c) continue; D.items.push({c,q}); D.n+=q; D[c.c]+=q;
    D.qn[c.n]=(D.qn[c.n]||0)+q; D.names.add(c.n); D.tx+=" "+c._tx;
    c._roles.forEach(r=>D.roles[r]+=q);
    if(c.ace) D.ace+=q;
    if(c.c==="P"){ if(c.stage==="Basic") D.basics+=q; if(c.stage==="Stage 2") D.hasStage2=true; if(c.ev) D.hasEvo=true; if(c.tera) D.hasTera=true;
      if(c.hp){D.hp+=c.hp*q;D.hpN+=q;} if(c.mega) D.mega+=q; else if(c.ex) D.ex+=q; if(c.rc!=null){D.rc+=c.rc*q;D.rcN+=q;}
      for(const [t,v] of Object.entries(c._need)) D.needs[t]=(D.needs[t]||0)+v*q; if(c._owner) D.owners.add(c._owner); }
    if(c.c==="T"){ if(c.sub==="Supporter") D.sup+=q; else if(c.sub==="Item") D.items_+=q; else if(c.sub==="Tool") D.tools+=q; else if(c.sub==="Stadium") D.stad+=q; }
    if(c.c==="E"){ if(c.basicE) D.eType[c._etype]=(D.eType[c._etype]||0)+q; else D.specE+=q; }
  }
  let star=(DECK.star&&BYKEY[DECK.star])||null; if(star&&DECK.atk) star=starView(star,DECK.atk);
  if(!star){ let best=-1; for(const {c,q} of D.items) if(c.c==="P"){ const v=c._dmg+(c.mega?80:c.ex?50:0)+(c.stage==="Stage 2"?20:c.stage==="Stage 1"?10:0)+q*5; if(v>best){best=v;star=c;} } }
  D.star=star||null; D.line=star?lineOf(star):[];
  const sc=star?star._cost:0;
  D.eTarget=star?clamp(Math.round(3*sc+2)-(D.roles.accel>=3?1:0),6,14):10;
  // energy types the deck needs: the star's attack counts double
  const needs={...D.needs}; if(star) for(const [t,v] of Object.entries(star._need)) needs[t]=(needs[t]||0)+v*3;
  D.needTypes=Object.entries(needs).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  D.ptypes=[...new Set([...(D.star?D.star.t||[]:[]),...D.items.filter(i=>i.c.c==="P").flatMap(i=>i.c.t||[])])].filter(t=>t!=="Colorless");
  _DI={sig,D}; return D;
}
function score(c,D){
  if(!c.basicE&&(D.qn[c.n]||0)>=4) return null;
  if(c.ace&&D.ace>=1) return null;
  let s=0; const why=[];
  const add=(v,w)=>{s+=v;if(w&&!why.includes(w))why.push(w)};
  if(c.c==="P"){
    if(c.ev&&D.names.has(c.ev)) add(60,`ewoluuje z ${c.ev}`);
    const kids=EVO_TO[c.n]||[]; const k2=kids.find(x=>D.names.has(x.n)); if(k2&&!D.names.has(c.n)) add(70,`z niego ewoluuje ${k2.n}`);
    if(D.line.includes(c.n)&&!(c.ev&&D.names.has(c.ev))&&!(k2&&!D.names.has(c.n))) add(40,"część linii Twojej gwiazdy");
  }
  for(const it of D.items){ const nm=it.c.n; if(it.c.c==="E"||nm.length<4||nm===c.n||(it.c.c==="T"&&c.c==="T")) continue; if(c._tx.includes(nm)){ add(45,`pomaga karcie ${nm}`); break; } }
  if(!D.names.has(c.n)&&c.n.length>3){
    if(c.c==="P"?D.tx.includes(c.n):(D.tx.includes(c.n+" card")||D.tx.includes("“"+c.n)||D.tx.includes('"'+c.n))) add(45,`Twoja talia wspomina ${c.n}`);
  }
  if(c._owner&&D.owners.has(c._owner)) add(30,`z tej samej drużyny (${c._owner.replace(/'s$/,"")})`);
  for(const o of D.owners) if(c._tx.includes(o+" Pokémon")) { add(35,`wspiera Pokémony ${o.replace(/'s$/,"")}`); break; }
  const top=D.needTypes.slice(0,2);
  if(/only if you have (?:any )?Tera Pokémon in play/i.test(c._tx)&&!D.hasTera) return null;
  const ptypes=D.ptypes, core=[...new Set([...(D.star?D.star.t||[]:[]),...D.needTypes])], onlyFor=[...c._tx.replace(/as if it were an? [^.]*?Pokémon/g,"").matchAll(/(?<!non-)\{([GRWLPFDMNC])\} Pokémon/g)].map(m=>m[1]), fits=!onlyFor.length||onlyFor.some(sym=>ptypes.some(t=>TSYM[t]===sym)), fitsCore=!onlyFor.length||onlyFor.some(sym=>core.some(t=>TSYM[t]===sym));
  const aOwn=c._S&&c._S.accel&&c._S.accel.owner, roleOk=fitsCore&&!(aOwn&&!D.owners.has(aOwn));
  if(/only if your opponent has exactly/i.test(c._tx)) s-=15;
  if(/Basic Energy cards of different types/i.test(c._tx)&&D.needTypes.length<2) s-=40; // e.g. Crispin is weak with one Energy type
  if(c._roles.includes("accel")&&fits&&roleOk){ const hit=top.find(t=>c._tx.includes("{"+TSYM[t]+"}")); if(hit) add(35,`przyczepia Energię {${TSYM[hit]}}`); else if(/Basic Energy/i.test(c._tx)&&!/\{[GRWLPFDMN]\}/.test(c._tx)) add(20,"przyczepia Energię"); }
  if(onlyFor.length&&fitsCore){ const t=core.find(t=>onlyFor.includes(TSYM[t])); if(t) add(20,`wspiera Pokémony {${TSYM[t]}}`); }
  if(onlyFor.length&&!fits&&c._roles.length) s-=30;
  if(D.hasTera&&/\bTera\b/.test(c._tx)) add(15,"pasuje do Pokémonów Tera");
  if(c.n==="Rare Candy"){ if(D.hasStage2||(D.star&&D.star.stage==="Stage 2")) add(60,"pozwala przeskoczyć etap ewolucji"); else return null; }
  if(roleOk) for(const r of c._roles){ const R=ROLE[r]; const def=Math.max(0,R.min-D.roles[r]); if(def>0) add(Math.min(35,10+def*4),R.why); }
  if(STAPLE[c.n]) add(STAPLE[c.n],"często grana karta");
  if(c.c==="P"&&c.stage==="Basic"&&D.n&&D.basics<10&&!c.mega) add(25,"więcej Pokémonów Basic = rzadziej mulligan");
  if(c.c==="P"&&!D.line.includes(c.n)&&D.needTypes.length){
    const off=Object.keys(c._need).filter(t=>!D.needTypes.includes(t));
    if(off.length&&!c._roles.length) s-=60;
    else if(!off.length&&c._dmg>=100&&!c.ev) add(8,"pasuje do Twojej Energii");
  }
  if(c.c==="E"){
    if(c.basicE){ const t=c._etype; if(top.includes(t)) add(25,`potrzebujesz Energii {${TSYM[t]}}`); else s-=100; }
    else { const hit=top.find(t=>c._tx.includes("{"+TSYM[t]+"}")); if(hit) add(15,`działa z Energią {${TSYM[hit]}}`); }
  }
  return {c,s,why};
}
let _SC={sig:null,all:null};
function scoreAll(D){ if(_SC.sig===D.sig&&_SC.all) return _SC.all; const all=[]; for(const c of CARDS){ const r=score(c,D); if(r) all.push(r); } all.sort((a,b)=>b.s-a.s||a.c.n.localeCompare(b.c.n)); _SC={sig:D.sig,all}; return all; }
function recQty(c,D){
  const have=D.qn[c.n]||0, room=c.basicE?99:4-have;
  let q=2;
  if(c.ace) q=1;
  else if(STAPLE_Q[c.n]&&!D.line.includes(c.n)) q=STAPLE_Q[c.n];
  else if(c.c==="T"){ if(c._roles.includes("searchP")&&c.sub==="Item") q=4; else if(c._roles.includes("draw")&&c.sub==="Supporter") q=Math.max(2,Math.min(4,ROLE.draw.min-D.roles.draw)); else if(c.n==="Rare Candy") q=4; else if(c._roles.includes("gust")) q=c.sub==="Supporter"?2:1; else if(c.sub==="Stadium"||c.sub==="Tool") q=2; }
  else if(c.c==="P") q=D.line.includes(c.n)?(c.stage==="Basic"?4:3):(c._roles.length?2:1);
  const left=Math.max(1,60-D.n);
  return clamp(c.basicE?Math.min(q,left):Math.max(1,q-have),1,Math.min(Math.max(1,room),left));
}
function ranked(D,filter,limit){
  const res=[], seen=new Set();
  for(const r of scoreAll(D)){ if(r.s<=0) break; if(filter&&!filter(r.c)) continue; if(seen.has(r.c.n)) continue; seen.add(r.c.n); res.push(r); if(res.length>=limit) break; }
  return res;
}
function addQty(c,q,quiet){
  if(!quiet) snap(`dodanie ${q}× ${c.n}`);
  if(!DECK){ newDeck(DECK_NAME_FOR(c)); }
  const pid=bestPrint(c); let added=0;
  for(let i=0;i<q;i++){ if(!c.basicE&&nameQty(c.n)>=4) break; DECK.cards[pid]=(DECK.cards[pid]||0)+1; added++; }
  if(added) logD(DECK,null,c.n,added);
  if(quiet) return added;
  if(!added){ toast(`Masz już 4 karty ${c.n} – więcej nie wolno.`); return 0; }
  persist(DECK); afterDeckChange([c.k]);
  toast(`Dodano ${added}× ${c.n} · w talii ${deckInfo().n}/60`);
  return added;
}
const DECK_NAME_FOR=c=>c?("Talia: "+c.n):"Nowa talia";

