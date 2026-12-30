/* ---------- pojedynek botów: pełna partia dwiema taliami (uproszczone zasady) ---------- */
function tdDeck(i){ const d=TDECKS[i]; if(!d) return null; const cards={};
  for(const [q,name,code,num] of d.list){ const pid=findPid(name,code,num); if(pid) cards[pid]=(cards[pid]||0)+q; }
  const st=d._star||(d._star=tdStar(d)||{}); return {id:"td"+i,name:d.name,cards,star:st.c?st.c.k:undefined,meta:d.id}; }
function duelSide(d){ return withDeck(d,()=>{ const D=deckInfo(); const list=[]; for(const {c,q} of D.items){ if(lgHalfCard(c)){ for(const [pid,n] of Object.entries(DECK.cards)){ if(!PRINTS[pid]||PRINTS[pid].k!==c.k) continue; const h=Math.max(0,c.p.indexOf(pid))%2; for(let i=0;i<n;i++) list.push(Object.assign({},c,{_h:h})); } } else for(let i=0;i<q;i++) list.push(c); }
  return {name:d.name,list,star:D.star,X:D.star?simCtx(D.star):{line:[],lineIdx:{},L:0,need:[],cost:0},n:D.n}; }); }
const ATK_FX=new Map();
/* Fala D (#92): klasyfikacja Ancient/Future dostępna przed bonParse i w silniku Gym */
var LAB_ANC=/^(Great Tusk|Scream Tail|Brute Bonnet|Flutter Mane|Slither Wing|Sandy Shocks|Roaring Moon|Walking Wake|Gouging Fire|Raging Bolt|Koraidon)\b/, LAB_FUT=/^(Iron |Miraidon\b)/;
const ANC_SUP=/^(Professor Sada's Vitality|Explorer's Guidance)\b/i, FUT_SUP=/^(Professor Turo's Scenario|Ciphermaniac's Codebreaking)\b/i;
const ANC_TR=/^(Earthen Vessel|Ancient Booster Energy Capsule|Awakening Drum)\b/i, FUT_TR=/^(Future Booster Energy Capsule|Techno Radar|Reboot Pod|Heavy Baton)\b/i;
const isAncC=c=>!!c&&(c.c==="P"?LAB_ANC.test(c.n):(ANC_SUP.test(c.n)||ANC_TR.test(c.n)));
const isFutC=c=>!!c&&(c.c==="P"?LAB_FUT.test(c.n):(FUT_SUP.test(c.n)||FUT_TR.test(c.n)));
/* seria gym-karty 2026-11-23 nr 2: dodatkowe efekty ataków */
function bonParse(s){ s=s||""; let m; const R=re=>(m=s.match(re)), TY=x=>SYM2T[x]||x, ST=x=>({poisoned:"poison",burned:"burn"})[x.toLowerCase()]||x.toLowerCase();
  if(/^If this Pokémon was healed during this turn/i.test(s)) return {k:"healed"}; // seria 37: Lively Cutter
  if(/^If heads\b/i.test(s)) return {k:"coin",n:1};
  if(/^If both of them are heads/i.test(s)) return {k:"coin",n:2};
  if(/^If your opponent's Active Pokémon already has any damage counters/i.test(s)) return {k:"oppHurt"};
  if(R(/^If any of your (?:(\S+?'s) )?Pokémon were Knocked Out by damage from an attack during your opponent's last turn/i)) return {k:"koLast",nm:m[1]||""};
  if(/^If a Stadium is in play/i.test(s)) return {k:"stad"};
  if(/^If this Pokémon moved from your Bench to the Active Spot this turn/i.test(s)) return {k:"fromBench"}; // seria 15
  if(/^If you have a Stadium in play/i.test(s)) return {k:"stadMine"};
  if(R(/^If a Stadium that has "(.+?)" in its name is in play/i)) return {k:"stadName",nm:m[1]};
  if(R(/^If you have at least (\d+) \{(\w)\} Energy in play/i)) return {k:"eIn",n:+m[1],t:TY(m[2])};
  if(R(/^If you have (\d+) or more Energy in play/i)) return {k:"eIn",n:+m[1]};
  if(R(/^If your opponent has (\d+) or fewer Prize cards? remaining/i)) return {k:"oppPz",n:+m[1]};
  if(R(/^If your opponent has exactly (\d+) Prize cards? remaining/i)) return {k:"oppPz",n:+m[1],eq:1};
  if(R(/^If you have exactly (\d+) Prize cards? remaining/i)) return {k:"myPz",n:+m[1]};
  if(/^If you have more Prize cards remaining than your opponent/i.test(s)) return {k:"behind"};
  if(/^If this Pokémon has a Pokémon Tool attached/i.test(s)) return {k:"selfTool"};
  if(/^If your opponent's Active Pokémon has a Pokémon Tool attached/i.test(s)) return {k:"oppTool"};
  if(/^If your opponent's Active Pokémon is a Pokémon ex or Pokémon V/i.test(s)) return {k:"oppEx"};
  if(R(/^If your opponent's Active Pokémon is (Poisoned|Burned|Confused|Asleep|Paralyzed)\b/i)) return {k:"oppSt",st:[ST(m[1])]};
  if(/^If your opponent's Active Pokémon is affected by a Special Condition/i.test(s)) return {k:"oppSt"};
  if(R(/^If this Pokémon is (Poisoned|Burned)(?: or (Poisoned|Burned))?\b/i)) return {k:"selfSt",st:[m[1],m[2]].filter(Boolean).map(ST)};
  if(R(/^If your opponent's Active Pokémon is a \{(\w)\} Pokémon/i)) return {k:"oppType",t:TY(m[1])};
  if(/^If your opponent's Active Pokémon is a Tera Pokémon/i.test(s)) return {k:"oppTera"};
  if(R(/^If your opponent's Active Pokémon is a Stage (\d) Pokémon/i)) return {k:"oppStage",n:m[1]};
  if(/^If this Pokémon has no damage counters/i.test(s)) return {k:"selfClean"};
  if(/^If this Pokémon has any damage counters/i.test(s)) return {k:"selfDmg",n:1};
  if(R(/^If this Pokémon has (\d+) or more damage counters/i)) return {k:"selfDmg",n:+m[1]};
  if(R(/^If this Pokémon's remaining HP is (\d+) or less/i)) return {k:"selfHp",n:+m[1]};
  if(R(/^If you have any \{(\w)\} Pokémon on your Bench/i)) return {k:"benchT",t:TY(m[1])};
  if(R(/^If you have any Stage (\d) \{(\w)\} Pokémon on your Bench/i)) return {k:"benchT",t:TY(m[2]),st:m[1]};
  if(/^If you have any Tera Pokémon on your Bench/i.test(s)) return {k:"benchTera"};
  if(/^If this Pokémon has any Special Energy attached/i.test(s)) return {k:"selfSpec"};
  if(R(/^If this Pokémon has any (.+? Energy) attached/i)) return {k:"selfNE",nm:m[1]};
  if(R(/^If this Pokémon has (\d+) or more \{(\w)\} Energy attached/i)) return {k:"selfEN",n:+m[1],t:TY(m[2])};
  if(/^If this Pokémon and your opponent's Active Pokémon have the same amount of Energy/i.test(s)) return {k:"sameE"};
  if(/^If this Pokémon has more Energy attached than your opponent's Active/i.test(s)) return {k:"moreE"};
  if(R(/^If your opponent has (\d+) or fewer cards in their hand/i)) return {k:"oppHand",n:+m[1]};
  if(/^If you have the same number of cards in your hand as your opponent/i.test(s)) return {k:"sameHand"};
  if(R(/^If your opponent's Active Pokémon has \{(\w)\} Resistance/i)) return {k:"oppRes",t:TY(m[1])};
  if(/^If your opponent's Active Pokémon has no Retreat Cost/i.test(s)) return {k:"oppRc",n:0,eq:1};
  if(R(/^If the Retreat Cost of your opponent's Active Pokémon is ((?:\{\w\})+) or more/i)) return {k:"oppRc",n:m[1].split("{").length-1};
  if(R(/^If you have (\d+) or more Basic \{(\w)\} Energy cards in your discard pile/i)) return {k:"discE",n:+m[1],t:TY(m[2])};
  if(R(/^If all of your Benched Pokémon have at least (\d+) damage counters? on them/i)) return {k:"allBench",n:+m[1]};
  if(R(/^If any of your Benched (\w[\w' .-]*?) have any damage counters/i)) return {k:"benchHurtN",nm:m[1]};
  if(R(/^If a Pokémon that has "(.+?)" in its name is on your Bench/i)) return {k:"onBench",nm:m[1],part:1};
  if(R(/^If (\w[\w' .-]*?) is on your Bench/i)) return {k:"onBench",nm:m[1]};
  if(R(/^If your opponent has any \{(\w)\} Pokémon in play/i)) return {k:"oppHasT",t:TY(m[1])};
  if(/^If any of your Pokémon in play are the same type as any of your opponent's/i.test(s)) return {k:"sameType"};
  if(R(/^If this Pokémon evolved from (.+?) during this turn/i)) return {k:"evoFrom",nm:m[1]};
  if(R(/^If you played an? (Future|Ancient) Supporter card from your hand during this turn/i)) return {k:"playedLab",re:m[1]==="Future"?FUT_SUP:ANC_SUP}; /* seria 117 */
  if(R(/^If you played a Supporter card that has "(.+?)" in its name from your hand during this turn/i)) return {k:"played",nm:m[1],part:1};
  if(R(/^If you played ([A-Z][\w' .-]*?) from your hand during this turn/)&&!/^a /i.test(m[1])) return {k:"played",nm:m[1]};
  if(R(/^If your opponent has (\d+) or more Benched Pokémon/i)) return {k:"oppBench",n:+m[1]};
  if(R(/^If there are (\d+) or fewer cards in your deck/i)) return {k:"deckLow",n:+m[1]};
  if(R(/^If (.+?) is in your discard pile/i)) return {k:"inDisc",nm:m[1]};
  return null; }
function xAtkFx(a,t,fx){ let m;
  if(/^During your next turn, if the Defending Pokémon is Knocked Out, take 2 more Prize cards/i.test(t)) fx.pollen=1; /* seria 130: Plentiful Pollen */
  if(/^Discard this Pokémon and all attached cards\.?$/i.test(t)) fx.shatter=1; /* seria 130: Shattering Speed */
  if((m=t.match(/^You may discard a Stadium in play\. If you do, this attack does (\d+) more damage/i))){ fx.crushSt=+m[1]; fx.stadDisc=1; } /* seria 129: Crushing Press */
  if((m=t.match(/^During your next turn, this Pokémon's (.+?) attack's base damage is (\d+)/i))) fx.focE={n:m[1],d:+m[2]}; /* seria 127: Focus Energy */
  if(/(?:^|\. )(?:Your opponent can't play any Supporter cards from their hand during their next turn|During your opponent's next turn, they can't play any Supporter cards from their hand)/i.test(t)) fx.noSup=1; /* seria 127: Scream */
  if(/^During your opponent's next turn, Pokémon that have 2 or less Energy attached can't attack/i.test(t)) fx.frig=1; /* seria 125: Frigid Fangs */
  if(/At the end of your opponent's next turn, the Defending Pokémon will be Knocked Out/i.test(t)){ fx.slowKo=1; if(/^Discard all Energy from this Pokémon/i.test(t)) fx.slowKoE=1; } /* seria 123: Slow Crunch */
  if(!fx.selfSw&&(m=t.match(/^Switch this Pokémon with 1 of your Benched \{([A-Z])\} Pokémon/i))&&SYMT[m[1]]) fx.selfSw={may:false,ty:SYMT[m[1]]}; /* seria 122: Volt Switch */
  if((m=t.match(/^(?:The Defending Pokémon's Weakness is now \{([A-Z])\} until the end of your next turn|Until the end of your next turn, the Defending Pokémon's Weakness is now \{([A-Z])\})/i))&&SYMT[m[1]||m[2]]) fx.wkSet=SYMT[m[1]||m[2]]; /* seria 122 */
  if(/During your opponent's next turn, Energy (?:cards )?can't be attached from your opponent's hand to (?:the Defending Pokémon|that Pokémon)/i.test(t)) fx.noAttD=1; /* seria 122: Cursed Roots, Corrosive Shards */
  if(/^Look at 1 of your opponent's face-down Prize cards/i.test(t)) fx.peekPz=1; /* seria 122: Searching Eyes */
  if((m=t.match(/^Discard (\d+) Basic \{([A-Z])\} Energy cards from your hand, and Knock Out your opponent's Active Pokémon\. If you can't discard \d+ cards in this way, this attack does nothing/i))&&SYMT[m[2]]) fx.hydra={n:+m[1],t:SYMT[m[2]]}; /* seria 119: Hydra Breath */
  if((m=t.match(/^Reveal the top (\d+) cards of your deck\. This attack does \d+ damage for each Future card you find there\. Then, discard those Future cards and shuffle the other cards back into your deck/i))) fx.dpress=+m[1]; /* seria 119: Destructo-Press */
  if(!fx.salvo&&(m=t.match(/^This attack does (\d+) damage to 1 of your opponent's Pokémon that has any Special Energy attached/i))) fx.salvo={n:1,d:+m[1],uniq:true,wr:1,spE:1}; /* seria 118: Bone Sniper */
  if(fx.bench&&(m=t.match(/^If a Stadium that has "([^"]+)" in its name is in play, this attack also does/i))) fx.benchStN=m[1]; /* seria 118: Brutal Whirlpool */
  if((m=t.match(/^At the end of your opponent's next turn, put (\d+) damage counters on the Defending Pokémon/i))) fx.chill=+m[1]*10; /* seria 118: Permeating Chill */
  if(/^Switch out your opponent's Active Pokémon to the Bench/i.test(t)&&(m=t.match(/If you do, this attack does (\d+) damage to the new Active Pokémon/i))) fx.goad=+m[1]; /* seria 118: Goad 'n' Grab */
  if(/^Discard the top card of your opponent's deck\. If you played an Ancient Supporter card from your hand during this turn, discard 3 more cards/i.test(t)) fx.millA=1; /* seria 117: Land Collapse */
  if((m=t.match(/^If you played ([A-Z][\w' .-]*?) from your hand during this turn, discard the top (\d+) cards of your opponent's deck/))) fx.millP={nm:m[1],n:+m[2]}; /* seria 117: Twister Spewing */
  if((m=t.match(/Put (\d+) damage counters instead of 3 on that Pokémon for this Special Condition/i))) fx.cnfX=+m[1]*10; /* seria 115: Disorienting Flash */
  if(fx.bench&&/^This attack also does \d+ damage to each of your opponent's Benched Pokémon for each Prize card your opponent has taken/i.test(t)){ fx.benchPz=fx.bench; delete fx.perPz; } /* seria 115: Blizzard Burst */
  if((m=t.match(/^During your opponent's next turn, this Pokémon takes (\d+) more damage from attacks/i))) fx.selfScr=+m[1]; /* seria 115: Plunging Headbutt */
  if((m=t.match(/^Reveal the bottom (\d+) cards of your deck, and this attack does \d+ damage for each Pokémon you find there[^.]*\. Then, shuffle any revealed Pokémon back into your deck\. Discard the other cards/i))) fx.bugOut=+m[1]; /* seria 114: Bug Out */
  if((m=t.match(/^You may discard up to (\d+) (?:Basic )?Energy from your Benched Pokémon\. This attack does \d+ more damage for each card you discarded/i))) fx.erase=+m[1]; // seria 34: Erasure Ball
  if(fx.bench&&/for each damage counter on that Pokémon/i.test(t)){ fx.benchPerD=1; fx.benchHurt=true; } // seria 34: Strike the Sleeper
  if((m=t.match(/^Place (\d+) damage counters on 1 of your opponent's Pokémon\./i))) fx.ctrAny=+m[1]; // seria 32: Chaotic Pain
  if((m=t.match(/You may discard all Energy from this Pokémon and have this attack do (\d+) more damage/i))) { delete fx.disc; delete fx.discT; fx.optDE={n:99,ty:null,b:+m[1]}; } /* bugi-b3: Riotous Blasting – opcjonalne */ // seria 32: Riotous Blasting
  if((m=t.match(/^You may shuffle all Energy attached to this Pokémon into your deck and have this attack do (\d+) more damage/i))){ fx.riot=+m[1]; fx.chrono=1; } /* seria 64: Chrono Burst */
  if((m=t.match(/^Shuffle up to (\d+) in any combination of Pokémon and Basic Energy cards from your discard pile into your deck/i))) fx.revClk=+m[1]; /* seria 64: Reversed Clock */
  if(/^Move an Energy from 1 of your opponent's Pokémon to another of their Pokémon\.?$/i.test(t)) fx.oShift=1; // seria 31: Slight Shift
  if((m=t.match(/^You may put an? \{([GRWLPFDMN])\} Energy attached to this Pokémon into your hand and have this attack do (\d+) more damage/i))) fx.spinE={type:SYMT[m[1]],n:+m[2]}; // seria 30: Ninja Spinner
  if((m=t.match(/^Search your deck for up to (\d+) Basic \{([GRWLPFDMN])\} Energy cards and attach them to 1 of your Benched Pokémon/i))) fx.kissE={n:+m[1],type:SYMT[m[2]]}; // seria 28: Delightful Kiss
  if((m=t.match(/^During your opponent's next turn, if this Pokémon is damaged by an attack \(even if this Pokémon is Knocked Out\), put (\d+) damage counters on the Attacking Pokémon/i))) fx.ram=+m[1]; // seria 25: Ready to Ram
  if((m=t.match(/^During your opponent's next turn, if this Pokémon is damaged by an attack(?: \(even if this Pokémon is Knocked Out\))?, place (\d+) damage counters on the Attacking Pokémon/i))) fx.ram=+m[1]; /* seria 72: Shellnado Spin */
  if(/^During your opponent's next turn, the Defending Pokémon can't (?:use attacks|attack)\.?$/i.test(t)) fx.freeze=1; /* seria 73: Freezing Chill */
  if(/^Heal from this Pokémon the same amount of damage you did to your opponent's Active Pokémon/i.test(t)) fx.suck=1; /* seria 73: Suction */
  if(/^Discard an Energy from your opponent's Active Pokémon ex\.?$/i.test(t)) fx.singe=1; /* seria 73: Fully Singe */
  if(/^Attach a Basic Energy card from your hand to this Pokémon\.?$/i.test(t)) fx.handAtt=1; /* seria 73: Wrapped in Wind */
  if(/^Move a Basic Energy from this Pokémon to 1 of your Benched Pokémon\.?$/i.test(t)) fx.hurr=1; /* seria 73: Hurricane */
  if(!fx.deckAtt&&(m=t.match(/^Search your deck for an? (?:Basic )?(?:\{([A-Z])\} )?Energy card and attach it to 1 of your Pokémon/i))) fx.deckAtt={L:[{n:1,ty:m[1]?SYMT[m[1]]:""}],bench:false,self:false}; /* seria 73: Rock Kagura */
  if(/^If you use this attack when you have exactly 1 Prize card remaining, you win this game/i.test(t)) fx.vict=1; /* seria 72: Victory Symbol */
  if((m=t.match(/^Search your deck for up to (\d+) Basic (?:\{([A-Z])\} )?Energy cards, reveal them, and put them into your hand/i))){ fx.tutorN=+m[1]; fx.tutorE=1; if(m[2]) fx.tutorT=SYMT[m[2]]; } /* seria 44: + typ */ // seria 24: Gather Strength
  if(/^Put a Trainer card from your discard pile into your hand\.?$/i.test(t)) fx.recT=1; // seria 24: Electromagnetic Sonar
  if((m=t.match(/^This attack does \d+ damage for each of your (.+?) and (.+?) in play/i))) fx.perNm=[m[1],m[2]]; // seria 24: Rumbling Bees
  if((m=t.match(/^If you have (\d+) or fewer Benched Pokémon, this attack does nothing/i))) fx.benchLE=+m[1]; // seria 24: V-Force
/* @if fix_karty2 */
  if(/During your opponent's next turn, that Pokémon can't retreat/i.test(t)||/\. During your opponent's next turn, the Defending Pokémon can't retreat/i.test(t)) fx.bind=1; /* fix_karty2: Whirlipede (stan + „the Defending Pokémon”) */ // seria 21: Poison Ring
/* @else */
  if(/During your opponent's next turn, that Pokémon can't retreat/i.test(t)) fx.bind=1; // seria 21: Poison Ring
/* @endif */
  if(!fx.shield&&(m=t.match(/^(Flip a coin\. If heads, )?during your opponent's next turn, prevent all damage done to this Pokémon by attacks\.?$/i))) fx.shield={coin:!!m[1],tailsNo:false,kind:"all"}; // seria 21: Cotton Wings
  if(/^This attack does \d+ damage for each Basic Energy card in your opponent's discard pile/i.test(t)) fx.perOBE=1; // seria 21: Back Draft
  if(/^This attack does \d+ damage for each damage counter on all of your Benched Cynthia's Pokémon/i.test(t)) fx.perCynB=1; // seria 21: Raging Curse
/* @if fix_karty2 */
  if(a.bonus&&a.cond==="other"&&!(fx.cb||fx.cbEx!=null||fx.extraE||fx.discAb||fx.pair||fx.mash||fx.leaf||/^Flip a coin\. If heads, this attack does \d+ more damage, and heal \d+ damage from this Pokémon/i.test(t))){ const b=bonParse(a.ctext); if(b) fx.bon=b; } // seria 9: warunkowy bonus /* fix_karty2: Magical Leaf – jeden rzut (leaf), bez drugiego z bon */
/* @else */
  if(a.bonus&&a.cond==="other"&&!(fx.cb||fx.cbEx!=null||fx.extraE||fx.discAb||fx.pair||fx.mash||fx.leaf)){ const b=bonParse(a.ctext); if(b) fx.bon=b; } // seria 9: warunkowy bonus
/* @endif */
  if(/^Flip a coin until you get tails\. This attack does \d+ more damage for each heads/i.test(t)) fx.untilT=1; // Damage Rush
  if((m=t.match(/^Flip (\d+) coins\. This attack does \d+ more damage for each heads\./i))) fx.nFlip=+m[1]; // seria 35: Acrobatics, Swing Around, Scissor Swing
  if((m=t.match(/This attack also does (\d+) damage to 1 of your Benched Pokémon/i))) fx.selfB=+m[1]; // seria 37: Dual Headbutt, Flash Impact, Overhead Throw
  if((m=t.match(/This attack also does (\d+) damage to each of your Benched Pokémon/i))) fx.selfBA=+m[1]; /* seria 47: Billowing Heat Wave */
  if((m=t.match(/^This attack also does (\d+) damage to each Benched Pokémon \(both yours and your opponent's\)/i))){ fx.bench=+m[1]; fx.benchN=99; fx.selfBA=+m[1]; } /* seria 74: Sky Wave */
  if((m=t.match(/^If your opponent's Active Pokémon already has any damage counters on it, this attack's base damage is (\d+)/i))) fx.hugeB=+m[1]; /* seria 47: Huge Bite */
  if((m=t.match(/^Put (\d+) damage counters on each Pokémon that has an Ability \(both yours and your opponent's\)/i))) fx.lawU=+m[1]; /* seria 47: Law of the Underworld */
  if((m=t.match(/^Discard any amount of \{([A-Z])\} Energy from among your Pokémon, and this attack does \d+ damage for each card you discarded/i))) fx.discX={ty:SYMT[m[1]],max:99}; /* seria 48: Inferno X */
  if((m=t.match(/^Discard up to (\d+) Energy cards? from this Pokémon, and this attack does \d+ damage for each card you discarded/i))) fx.discX={self:1,max:+m[1]}; /* seria 48: Garland Ray */
  if((m=t.match(/^Move (\d+) Energy from this Pokémon to 1 of your Benched Pokémon/i))) fx.eMove=+m[1]; /* seria 48: Jet Cyclone */
  if((m=t.match(/^Discard up to (\d+) Pokémon Tools from your opponent's Pokémon/i))) fx.toolDisc=+m[1]; /* seria 48: Cleaning Up */
  if((m=t.match(/^Search your deck for up to (\d+) Basic Energy cards of different types, reveal them, and put them into your hand/i))){ fx.tutorN=+m[1]; fx.tutorE=1; fx.tutorDiff=1; } /* seria 49: Colorful Catch */
  if(/^Look at the top card of your deck\. You may discard that card/i.test(t)) fx.peekD=1; /* seria 49: Brighten and Burn */
  if((m=t.match(/^Heal (\d+) damage from 1 of your Benched Pokémon\.$/i))){ fx.heal1=+m[1]; fx.heal1B=1; } /* seria 48: Comforting Aroma */
  if((m=t.match(/^Heal (\d+) damage from each Pokémon \(both yours and your opponent's\)/i))) fx.healBoth=+m[1]; /* seria 47: Gentle Light */
  if((m=t.match(/^Move all damage counters from 1 of your Benched (Team Rocket's )?Pokémon to (1 of your opponent's Pokémon|your opponent's Active Pokémon)/i))) fx.mvC={tr:!!m[1],any:/^1 of/i.test(m[2])}; /* seria 47: Extended Damagriiigus, Rocket Mirror */
  if(/^If you have 13 or more Pokémon that have the Hide 'n' Sneak Ability in your discard pile, choose 2 of your opponent's Pokémon and quadruple/i.test(t)) fx.hns=1; // seria 38: Spiritual End
  if(/^Choose Basic \{L\} Energy cards from your discard pile up to the amount of Energy attached to all of your opponent's Pokémon and attach them to your \{L\} Pokémon/i.test(t)) fx.tailGen=1; // seria 39: Tail Generator
  if((m=t.match(/damage for each Basic \{([A-Z])\} Energy card in your discard pile\. Then, shuffle those cards into your deck/i))) fx.ripT=SYMT[m[1]]; // seria 40: Riptide, Rewarm
  if(/(?:^|\. )You may move an Energy from your opponent's Active Pokémon to 1 of their Benched Pokémon/i.test(t)) fx.trickS=1; // seria 41: Tricky Steps
  if((m=t.match(/^Discard the top (\d+) cards of your deck, and this attack does (\d+) damage for each Basic \{([A-Z])\} Energy card that you discarded in this way/i))) fx.hamL={n:+m[1],per:+m[2],ty:SYMT[m[3]]}; /* seria 66: Hammer-lanche */
  if(/^Discard the top card of each player's deck\. This attack does \d+ more damage for each Energy card discarded in this way/i.test(t)) fx.mill2=1; // seria 35: Ground Burn
  if((m=t.match(/^You may discard up to (\d+) Energy cards from your hand, and this attack does \d+ more damage for each card you discarded/i))) fx.moons=+m[1]; // seria 35: Shooting Moons
  if((m=t.match(/^If your opponent's Active Pokémon is a Pokémon ex, this attack does (\d+) more damage/i))) fx.cbEx=+m[1]; // Gold Breaker
  if((m=t.match(/^If (.+?) and (.+?) are on your Bench, this attack does (\d+) more damage/i))) fx.pair={L:[m[1],m[2]],b:+m[3]}; // Conjoined Beams
  if(/^Flip a coin\. If tails, this attack does nothing\.?$/i.test(t)) fx.coinNo=1; // Surprise Attack
  if((m=t.match(/^During your next turn, this Pokémon's .+? attack does (\d+) more damage/i))) fx.mash=+m[1]; // Meteor Mash
  if(/^Before doing damage, discard all Pokémon Tools from your opponent's Active Pokémon/i.test(t)) fx.gnaw=1; // Gnaw Through
  if(/^Before doing damage, discard all Pokémon Tools and Special Energy from your opponent's Active Pokémon/i.test(t)){ fx.gnaw=1; fx.reap=1; } /* seria 68: Reaping Dash */
  if(/If you discarded a Pokémon Tool in this way/i.test(t)) fx.gnawCond=1; // seria 13: Zapping Short
  if(/^Switch out your opponent's Active Pokémon to the Bench\. \(Your opponent chooses the new Active Pokémon/i.test(t)) fx.pushD=1; // Push Down
  if((m=t.match(/^Switch in 1 of your opponent's Benched Pokémon to the Active Spot\. This attack does (\d+) damage to the new Active Pokémon/i))) fx.drag=+m[1]; // Drag Off
  if((m=t.match(/^(?:You may s|S)earch your deck for (?:up to (\d+) cards|a card) and put (?:them|it) into your hand/i))) fx.tutorN=+(m[1]||1); // Talon Hunt, Puppet Pull; seria 59: Quick Gift
  if(/^Search your deck for a Pokémon, reveal it, and put it into your hand/i.test(t)) fx.findP=1; // Find a Friend
  if(/^Search your deck for an Energy card and attach it to 1 of your Benched \{G\} Pokémon/i.test(t)) fx.sendF=1; // Send Flowers
/* @if fix_trzy */
  if(/^Search your deck for an Energy card and attach it to 1 of your Benched Pokémon\./i.test(t)) fx.deckAtt={L:[{n:1,ty:""}],bench:true,self:false,any:1}; // Bouncy-Bounce Charge
/* @endif */
  if((m=t.match(/^Put up to (\d+) (.+?) from your discard pile onto your Bench/i))) fx.comeGet={n:+m[1],name:m[2]}; // Come and Get You
  if((m=t.match(/^This attack does (\d+) damage to (\d+) of your opponent's Pokémon\. This attack's damage isn't affected by Weakness or Resistance/i))) fx.salvo={n:+m[2],d:+m[1],uniq:true}; // Twin Shotels
  if((m=t.match(/does (\d+) more damage for each \{G\} Energy attached to all of your Pokémon/i))) fx.perGAll=+m[1]; // Syrup Storm
  if((m=t.match(/^You may discard any amount of Basic Energy from your Pokémon\. This attack does (\d+) damage for each card you discarded/i))) fx.bolt=+m[1]; // Bellowing Thunder
  if((m=t.match(/^Discard any amount of Basic Energy from this Pokémon, and this attack does (\d+) damage for each card you discarded in this way/i))){ fx.bolt=+m[1]; fx.boltSelf=1; } /* seria 109: Voltaic Hammer */
  if((m=t.match(/^Search your deck for up to (\d+) Pokémon with \{([A-Z])\} Resistance, reveal them, and put them into your hand/i))&&SYMT[m[2]]){ fx.colConf=+m[1]; fx.chirpT=SYMT[m[2]]; } /* seria 109: Chirp */
  if((m=t.match(/^Discard up to (\d+) \{(\w)\} Energy(?: cards?)? from (this Pokémon|your Pokémon)\. This attack does (\d+) damage for each card you discarded/i))){ fx.bolt=+m[4]; fx.boltMax=+m[1]; fx.boltT=SYMT[m[2]]; fx.boltSelf=/this/i.test(m[3]); } // seria 13: Spill the Tea, Scizor ex, Ethan's Magcargo
  if((m=t.match(/^Put (\d+) damage counters on your opponent's Pokémon in any way you like\.?$/i))) fx.salvo={n:+m[1],d:10,cnt:1}; // seria 13: Cursed Drop (znaczniki – bez ochrony Ławki i W/R)
  if(/This attack's damage isn't affected by Weakness\./i.test(t)) fx.noW=1; // seria 13: Whirling Envy, Sandy Shocks
  if((m=t.match(/^Discard your hand and draw (\d+) cards/i))) fx.burst=+m[1]; // Burst Roar
/* @if fix_karty2 */
  if((m=t.match(/^Place (\d+) damage counters? on your opponent's Active Pokémon\.?$/i))){ fx.noWR=1; a.base=Math.max(a.base,10*m[1]); fx.salvo={n:1,d:10*m[1],uniq:true,cnt:1,act:1}; } /* fix_karty2: znaczniki, nie obrażenia z ataku (Haunter, Poltchageist) */ // Furtive Drop
/* @else */
  if((m=t.match(/^Place (\d+) damage counters? on your opponent's Active Pokémon\.?$/i))){ fx.noWR=1; a.base=Math.max(a.base,10*m[1]); } // Furtive Drop
/* @endif */
  if(/^Put a Basic \{G\} Energy card from your discard pile into your hand/i.test(t)) fx.teaE=1; // Tea Server
  if((m=t.match(/^Search your deck for up to (\d+) in any combination of \{G\} Pokémon and Stadium cards/i))) fx.trav=+m[1]; // Traverse Time
  if(/^Choose a random card from your opponent's hand\. Your opponent reveals that card and shuffles it into their deck/i.test(t)) fx.aston=1; // Astonish
  if((m=t.match(/^Your opponent chooses (\d+) cards from their hand and shuffles those cards into their deck/i))) fx.cwords=+m[1]; // Cursed Words
  if((m=t.match(/^(?:Discard (?:all|\d+) Energy from this Pokémon\. )?This attack does (\d+) damage to (\d+) of your opponent's Pokémon\. \(Don't apply Weakness/i))) fx.salvo={n:+m[2],d:+m[1],uniq:true,wr:1}; // seria 11: + Spit Shot, Trifrost; W/R dla Aktywnego
  if((m=t.match(/^This attack does (\d+) damage to 1 of your opponent's Pokémon for each damage counter on that Pokémon/i))) fx.salvo={n:1,d:+m[1],uniq:true,perC:1,wr:1}; // seria 11: Stealthy Slash
  if(!fx.salvo&&(m=t.match(/^This attack does (\d+) damage to 1 of your opponent's Pokémon\. If you don't have (\d+) or more Basic \{([A-Z])\} Energy cards in your discard pile, this attack does nothing/i))&&SYMT[m[3]]){ fx.salvo={n:1,d:+m[1],uniq:true,wr:1}; fx.need="discE:"+SYMT[m[3]]+":"+m[2]; } /* seria 103: Tar Cannon */
  if(!fx.salvo&&(m=t.match(/^(?:Discard (?:all|an?|\d+) (?:\{[A-Z]\} )?Energy from this Pokémon(?:\.|,)? (?:and )?)?this attack does (\d+) damage to (\d+) of your opponent's (Benched )?Pokémon( for each Energy attached to this Pokémon)?\. \(Don't apply Weakness/i))) fx.salvo={n:+m[2],d:+m[1],uniq:true,wr:m[3]?0:1,bench:!!m[3],perE:!!m[4]}; // seria 42: Explosion Y, Drop Shot, Crimson Blaster, Power Whip
/* @if fix_karty2 */
  if(!fx.salvo&&(m=t.match(/^This attack does (\d+) damage to 1 of your opponent's Pokémon for each \{([A-Z])\} Energy attached to this Pokémon\. \(Don't apply Weakness and Resistance for Benched Pokémon\.\)/i))&&SYMT[m[2]]) fx.salvo={n:1,d:+m[1],uniq:true,wr:1,perE:true,eTy:SYMT[m[2]]}; /* fix_karty2: Genesect, Bug's Cannon (Energie danego typu, cel wybrany) */
/* @endif */
  if(!fx.salvo&&(m=t.match(/^Discard all Energy from this Pokémon and place (\d+) damage counters on (\d+) of your opponent's Pokémon\.?$/i))) fx.salvo={n:+m[2],d:10*m[1],uniq:true,cnt:1}; // seria 42: Phantasmal Barrage
  if((m=t.match(/This attack does (\d+) damage for each card in your opponent's hand/i))) fx.perOH=+m[1]; // seria 11: Mind Ruler, Resentful Refrain
  if(/^If your opponent has a Stadium in play, discard it\. If you do, your opponent can't play any Stadium cards from their hand during their next turn/i.test(t)){ fx.stadDisc=1; fx.oppStad=1; } // seria 18: Scorching Earth
  if(/Then, discard that Stadium/i.test(t)) fx.stadDisc=1; // seria 11: Ground Melter, Wreck, Somersault Dive
  if(/(?:^|\. )Discard a Stadium in play\./i.test(t)) fx.stadDisc=1; // seria 58: Shatter, Gaia Crush, Big Storm…
  // Linear Attack, Garnet Volley
  if(/(?:^|\. )During your opponent's next turn, they can't play any Item cards from their hand/i.test(t)) fx.noItem=1; /* seria 43: + Fulgurite */
  if(/^During your opponent's next turn, this Pokémon has no Weakness/i.test(t)) fx.noWkN=1; /* seria 45: Metal Defender */
  if((m=t.match(/^Search your deck for up to (\d+) Basic (?:\{([A-Z])\} )?Energy cards?(?: and up to (\d+) Basic \{([A-Z])\} Energy cards?)? and attach them to (?:your (Benched )?Pokémon in any way you like|(this Pokémon))/i))){ fx.deckAtt={L:[{n:+m[1],ty:m[2]?SYMT[m[2]]:""}],bench:!!m[5],self:!!m[6]}; /* seria 46: + this Pokémon */ if(m[3]) fx.deckAtt.L.push({n:+m[3],ty:SYMT[m[4]]}); } /* seria 45: Turbo Flare, Jolting Charge */ // Itchy Pollen
  if(!fx.deckAtt&&(m=t.match(/^Search your deck for an? (?:Basic )?(?:\{([A-Z])\} )?Energy card and attach it to this Pokémon/i))) fx.deckAtt={L:[{n:1,ty:m[1]?SYMT[m[1]]:""}],bench:false,self:true}; /* seria 59: Steel Armament, Charge, Thunder-Clad */
  if(!fx.deckAtt&&(m=t.match(/^For each of your Benched Pokémon, search your deck for a Basic \{([A-Z])\} Energy card and attach it to that Pokémon/i))) fx.deckAtt={L:[{n:0,ty:SYMT[m[1]]}],bench:true,each:1}; /* seria 61: Overflowing Wishes */
  if(/^During your opponent's next turn, whenever they try to use a Trainer card from their hand, they flip a coin/i.test(t)) fx.quake=1; /* seria 63: Quaking Fist */
  if((m=t.match(/^Reveal the top (\d+) cards of your opponent's deck\. You may choose any number of Basic Pokémon you find there and put those Pokémon onto their Bench/i))) fx.flute=+m[1]; /* seria 61: Sableye */
  if(/^During your opponent's next turn, the Defending Pokémon can't retreat\.?$/i.test(t)) fx.bind=1; // Big Bite, Bind Down
  if((m=t.match(/^During your opponent's next turn, attacks used by the Defending Pokémon do (\d+) less damage/i))) fx.growl=+m[1]; // Growl, Charm
/* @if fix_karty2 */
  if((m=t.match(/(?:^|\. )During your opponent's next turn, this Pokémon takes (\d+) less damage from attacks/i))) fx.guard=+m[1]; /* fix_karty2: także po zdaniu o odrzuceniu Energii (Donphan, Guarded Rolling) */ // Guard Claw
/* @else */
  if((m=t.match(/^During your opponent's next turn, this Pokémon takes (\d+) less damage from attacks/i))) fx.guard=+m[1]; // Guard Claw
/* @endif */
  if((m=t.match(/^For each of your opponent's Pokémon, flip a coin\. If heads, this attack does (\d+) damage to that Pokémon/i))) fx.nullZ=+m[1]; /* seria 67: Nullifying Zero */
  if(/If you attached Energy to a Pokémon in this way, this Pokémon is now Poisoned/i.test(t)) fx.okiP=1; /* seria 67: Poisonous Musculature */
  if(/^You may move any number of damage counters from your opponent's Benched Pokémon to their Active Pokémon/i.test(t)) fx.dColl=1; /* seria 67: Damage Collection */
  if(/^This attack does \d+ damage for each of your opponent's Pokémon ex in play/i.test(t)) fx.perOppEx=1; // Tenacious Tail
  if((m=t.match(/^Put (\d+) damage counters on each of your opponent's Pokémon that has any damage counters on it/i))) fx.corrode=10*m[1]; // Corrosive Winds
  if(/^Put an Energy attached to this Pokémon into your hand/i.test(t)) fx.eLoop=1; // Icicle Loop
  if(/^Move an Energy from this Pokémon to 1 of your Benched Pokémon/i.test(t)) fx.eMove=1; // Volt Cyclone
  if((m=t.match(/^Switch in 1 of your opponent's Benched Pokémon to the Active Spot\. If you do, this attack does (\d+) damage to the new Active Pokémon\. If you didn't play Xerosic's Machinations/i))){ fx.collude=+m[1]; fx.need="xer"; } // Colluding Tentacles
  if((m=t.match(/^Flip a coin\. If heads, this attack does (\d+) more damage, and heal (\d+) damage from this Pokémon/i))) fx.leaf=+m[2]; // Magical Leaf
/* @if fix_trzy */
  if((m=t.match(/^This attack does (\d+) damage to each of (\d+) of your opponent's Pokémon/i))) fx.salvo={n:+m[2],d:+m[1],uniq:true,wr:1}; /* fix-trzy-karty */ // Split Bomb
/* @else */
  if((m=t.match(/^This attack does (\d+) damage to each of (\d+) of your opponent's Pokémon/i))) fx.salvo={n:+m[2],d:+m[1],uniq:true}; // Split Bomb
/* @endif */
  if(/^If the Defending Pokémon is a Basic Pokémon, it can't attack during your opponent's next turn/i.test(t)) fx.stomp=1; // Blocking Stomp
  if((m=t.match(/^You may put (\d+) Energy attached to your opponent's Active Stage 2 Pokémon into their hand/i))) fx.horns=+m[1]; // Upthrusting Horns
  if((m=t.match(/During your opponent's next turn, the Defending Pokémon can't retreat\. During your next turn, the Defending Pokémon takes (\d+) more damage/i))) fx.trap=+m[1]; // Pouncing Trap
  if(/^Look at the top card of your opponent's deck\. You may have your opponent shuffle their deck/i.test(t)) fx.peek=1; // Mischievous Tentacles
  if(/^You may attach any number of Basic Energy cards from your hand to your Pokémon in any way you like/i.test(t)) fx.zip=1; // Zip-Zap Frenzy
  if((m=t.match(/Search your deck for (up to (\d+)|any number of|a) Basic Pokémon and put (?:them|it) onto your Bench/i))) fx.bs={n:m[2]?+m[2]:/any/i.test(m[1])?5:1,kiss:/move an Energy from this Pokémon to the new Benched/i.test(t)}; // Call for Family, Pika-Pika Parade, Inviting Kiss
  if((m=t.match(/(?:^|\. )(You may )?switch this Pokémon with 1 of your Benched Pokémon/i))) fx.selfSw={may:!!m[1]}; // Zepto Turn, Teleportation Burst
  if((m=t.match(/^Discard the top (?:(\d+) cards|card) of your opponent's deck/i))) fx.mill=m[1]?+m[1]:1; // Burrow, Undermine
  if((m=t.match(/^Draw (a card|(\d+) cards)\.$/i))) fx.drawN=m[2]?+m[2]:1; // Collect
  if((m=t.match(/^Each player draws (\d+) cards\.?$/i))){ fx.drawN=+m[1]; fx.drawBoth=1; } /* seria 46: Flower Shower */
  if(/^Discard a random card from your opponent's hand/i.test(t)) fx.knock=1; // Knock Off
  if((m=t.match(/^Heal (\d+) damage from this Pokémon\.$/i))) fx.healSelf=+m[1]; // Mega Drain
  if((m=t.match(/^Heal (\d+) damage from 1 of your Pokémon\.$/i))) fx.heal1=+m[1]; // Nutrients
  if(/^Search your deck for an Item card, reveal it, and put it into your hand/i.test(t)) fx.itemS=1; // Procurement
  if((m=t.match(/If you have (\d+) or more Pokémon that have the (.+?) Ability in your discard pile, place (\d+) damage counters on each of your opponent's Pokémon/i))) fx.matcha={n:+m[1],ab:m[2],c:+m[3]}; // seria 15
  if(/^Search your deck for a Supporter card, reveal it, and put it into your hand/i.test(t)) fx.itemS="Supporter"; // seria 14: Ferry Across i in.
  if((m=t.match(/Heal (\d+) damage from each of your Pokémon\./i))) fx.healAll=+m[1]; // seria 14: Healing Pirouette i in.
  if(/heal all damage from each of your Tera Pokémon/i.test(t)) fx.healTera=1; // boty 07: Fluorite
  if(/(?:^|\. )This Pokémon is now Confused\./i.test(t)) fx.selfConf=1; // seria 14: Tantrum
  if((m=t.match(/Place (\d+) damage counters on 1 of your opponent's Benched Pokémon\./i))) fx.ghostB=+m[1]; // seria 14: Ghostly Blow
  if((m=t.match(/You may put (\d+) Energy attached to your opponent's Active Pokémon into their hand\./i))) fx.eHand=+m[1]; // seria 14: Wash the Slate Clean
  if(/^Search your deck for a card that evolves from this Pokémon and put it onto this Pokémon to evolve it/i.test(t)) fx.ascend=1; // seria 14: Ascension
  if((m=t.match(/^Put (?:a|up to (\d+)) Pokémon from your discard pile into your hand/i))) fx.dangle=m[1]?+m[1]:1; // Dangle Tail
  if(/^You may discard any number of cards from your hand/i.test(t)) fx.yeet=1; // All-You-Can-Yeet
  if((m=t.match(/^(Flip a coin\. (If tails, this attack does nothing\. )?If heads, )?during your opponent's next turn, prevent all damage from (?:and effects of )?attacks done to this Pokémon/i))) fx.shield={coin:!!m[1],tailsNo:!!m[2],kind:"all"}; // Well-Hidden, Fly, Chaos Crawler
  else if(/prevent all damage done to this Pokémon by attacks from Basic non-\{C\} Pokémon/i.test(t)) fx.shield={kind:"basicNonC"}; // Crown Opal
  else if(/prevent all damage done to this Pokémon by attacks from Basic Pokémon/i.test(t)) fx.shield={kind:"basic"}; // Coated Attack
  else if(/prevent all damage done to this Pokémon by attacks from Evolution Pokémon/i.test(t)) fx.shield={kind:"evo"}; // seria 34: Flashing Barrier
  else if(/prevent all damage done to this Pokémon by attacks from Burned Pokémon/i.test(t)) fx.shield={kind:"burned"}; /* seria 48: Lava Wall */
  else if(/prevent all damage done to this Pokémon by attacks from Pokémon that have an Ability/i.test(t)) fx.shield={kind:"abil"}; /* seria 48: Psy Protection */
/* @if fix_karty2 */
  if(fx.shield&&/prevent all damage from and effects of attacks done to this Pokémon/i.test(t)) fx.shield.fxo=1; /* fix_karty2: Fly, Dive – także efekty ataków */
/* @endif */
  if(/If you don't have Lunatone on your Bench, this attack does nothing/i.test(t)) fx.need="lunatone"; // Cosmic Beam
  else if(/If there is no Stadium in play, this attack does nothing/i.test(t)) fx.need="stadium"; // Assault Landing
  else if(/If your opponent's Active Pokémon isn't Confused, this attack does nothing/i.test(t)) fx.need="oppConf"; // Brain Crush
  if(/this attack's damage isn't affected by Weakness or Resistance/i.test(t)) fx.noWR=1;
  if((m=t.match(/If you have no cards in your hand, this attack does (\d+) more damage/i))) fx.cb={t:"noHand",n:+m[1]}; // All Out
  if((m=t.match(/If this Pokémon has any \{([A-Z])\} Energy attached, this attack does (\d+) more damage/i))) fx.cb={t:"selfE:"+SYMT[m[1]],n:+m[2]}; // Muddy Bolt
  if((m=t.match(/does (\d+) more damage for each Energy attached to your opponent's Active Pokémon/i))) fx.perEOpp=+m[1]; // Psychic (Jynx)
  if((m=t.match(/does (\d+) damage for each of your (.+?)'s Pokémon in play/i))) fx.perOwner=m[2]+"'s"; // Flower Garden Rondo
  if(/You may discard 2 \{L\} Energy from this Pokémon and make your opponent's Active Pokémon Paralyzed/i.test(t)){ delete fx.disc; fx.dshock=2; } // Disaster Shock
}
const needOk=(k,p,o)=>/^discE:/.test(k)?p.discard.filter(x=>x&&x.basicE&&x._etype===k.split(":")[1]).length>=+k.split(":")[2]:k==="xer"?!!(p.sr&&p.xer===p.sr.T):k==="lunatone"?p.bench.some(g=>g.c.n==="Lunatone"):k==="stadium"?!!(p.sr&&p.sr.c):k==="oppConf"?!!(o.act&&o.act.st&&o.act.st.sp==="confused"):true;
function atkFx(a){ if(ATK_FX.has(a)) return ATK_FX.get(a); const t=(a.e||"").replace(/^If you go first, you can use this attack during your first turn\. /i,""), fx={}; let m, m2; /* seria 59 */
  if((m=t.match(/put (\d+) damage counters on your opponent's Benched Pokémon in any way you like/i))) fx.spread=+m[1]*10;
  if((m=t.match(/does (\d+) damage to (1|each|2) of your opponent's Benched Pokémon( that has any damage counters on it)?/i))){ fx.bench=+m[1]; fx.benchN=m[2]==="each"?99:+m[2]; fx.benchHurt=!!m[3]; }
/* @if fix_karty2 */
  if(fx.bench&&(m=t.match(/^You may shuffle (\d+) Energy attached to this Pokémon into your deck\. If you do, this attack also does/i))) fx.benchSh=+m[1]; /* fix_karty2: Torrential Pump */
/* @endif */
  if(fx.bench&&(m=t.match(/^If this Pokémon has at least (\d+) extra Energy attached \(in addition to this attack's cost\), this attack also does/i))) fx.benchXE=+m[1]; /* seria 43: Psyspear */
  if(fx.bench&&/^If a Stadium is in play, this attack also does .+, and discard that Stadium/i.test(t)){ fx.benchSt=1; fx.stadDisc=1; } /* seria 43: Ground Crasher */
  if(fx.bench&&(m=t.match(/^If there are (\d+) or fewer cards in your deck, this attack also does/i))) fx.benchDk=+m[1]; /* seria 128: Hazardous Greed */
/* @if fix_karty2 */
  if((m=t.match(/This Pokémon (?:also )?does (\d+) damage to itself/i))) fx.self=+m[1]; /* fix_karty2: druk bez „also” (Miraidon, Thunder) */
/* @else */
  if((m=t.match(/This Pokémon also does (\d+) damage to itself/i))) fx.self=+m[1];
/* @endif */
  if((m=t.match(/Discard (all|an?|\d+) (?:\{([A-Z])\} )?Energy from this Pokémon/i))){ fx.disc=m[1]==="all"?99:/^an?$/.test(m[1])?1:+m[1]; if(m[2]) fx.discT=SYMT[m[2]]; } /* seria 42: typ */ if((m=t.match(/^You may discard (\d+) \{([A-Z])\} Energy from this Pokémon and have this attack do (\d+) more damage/i))){ delete fx.disc; delete fx.discT; fx.optDE={n:+m[1],ty:SYMT[m[2]],b:+m[3]}; } /* zgł. 115657: Metallic Hammer */
  if(/(?:This Pokémon|it) can't (?:use attacks|attack) during your next turn|^During your next turn, this Pokémon can't (?:use attacks|attack)\b/i.test(t)) fx.rest="all"; /* seria 58: g15 */ if(/^Flip a coin\. If tails, during your next turn, this Pokémon can't (?:use attacks|attack)/i.test(t)){ fx.restCoin=1; fx.rest="all"; } /* seria 69: Power Rush */ else if((m=t.match(/this Pokémon can't use (?!attacks\b)([^.]+?)(?:\.| during)/i))) fx.rest=m[1]; /* bugi-b1: Rampaging Thunder */
  if((m=t.match(/Place (\d+) damage counters on your opponent's Active Pokémon for each card in your hand/i))) fx.perHand=+m[1]*10;
  if((m=t.match(/does (\d+) damage for each ((?:\{[A-Z]\} Energy(?: and each )?)+) attached to all of your Pokémon/i))) { fx.perEAll=+m[1]; fx.eTypes=[...m[2].matchAll(/\{([A-Z])\}/g)].map(x=>SYMT[x[1]]); }
  if((m=t.match(/does (\d+) more damage for each Energy attached to both Active Pokémon/i))) fx.perEBoth=+m[1];
  if((m=t.match(/If this Pokémon has at least (\d+) extra Energy attached[^.]*?, this attack does (\d+) more damage/i))) fx.extraE=[+m[1],+m[2]];
  if(/^Discard the top card of your deck, and if that card is a Pokémon that doesn't have a Rule Box, choose 1 of its attacks and use it as this attack/i.test(t)) fx.seek=1; // seria 17: Slowking
  if(/^Choose 1 of your opponent's Active Tera Pokémon's attacks and use it as this attack/i.test(t)) fx.copy="@tera"; /* seria 60: Gemstone Mimicry */
  if(/Choose 1 of your Benched ([\w'’-]+ )?Pokémon's attacks and use it as this attack/i.test(t)) fx.copy=(t.match(/Benched ([\w'’-]+) Pokémon's/)||[])[1]||"*";
  if((m=t.match(/If you have (\d+) or more Pokémon that have the (.+?) Ability in your discard pile, this attack does (\d+) more damage/i))) fx.discAb=[+m[1],m[2],+m[3]];
  if((m=t.match(/Attach (up to \d+|an?|\d+) Basic (?:\{([A-Z])\} )?Energy cards? from your (discard pile|deck) to (?:1 of )?your (Benched )?Pokémon/i))) fx.acc={n:/an?$/.test(m[1])?1:+((m[1].match(/\d+/)||[1])[0]),type:m[2]?SYMT[m[2]]:"",from:m[3]==="deck"?"deck":"discard",bench:!!m[4]};
/* @if fix_karty2 */
  if(/for each (?:\{[A-Z]\} )?Energy attached to this Pokémon/i.test(t)&&!/^Flip a coin for each (?:\{[A-Z]\} )?Energy attached to this Pokémon\. This attack does \d+ damage for each heads/i.test(t)) fx.perE=true; /* fix_karty2: „Flip a coin for each Energy” – liczbę rzutów liczy gałąź coinX, nie perE (podwójne mnożenie: Volcanion, Brambleghast, Heliolisk, Larry's Dudunsparce ex) */
/* @else */
  if(/for each (?:\{[A-Z]\} )?Energy attached to this Pokémon/i.test(t)) fx.perE=true;
/* @endif */
  else if(/for each of your Benched Pokémon(?! that)/i.test(t)) fx.perB=true; /* seria 43: „that has …” liczy eachCnt */
  else if(/for each damage counter on this Pokémon/i.test(t)) fx.perD=true;
  if(/^Discard all Energy from this Pokémon, and take a Prize card/i.test(t)) fx.onyx=1; /* seria 43: Onyx */
  if((m=t.match(/This attack does (\d+) less damage for each damage counter on this Pokémon/i))){ fx.lessD=+m[1]; fx.perD=false; } /* seria 43 */
  else if(/for each Prize card your opponent has taken/i.test(t)) fx.perPz=true;
  if(/heads/i.test(t)&&/flip/i.test(t)&&a.times) fx.coinX=true;
  if((m=t.match(/Your opponent's Active Pokémon is now ((?:Asleep|Burned|Confused|Paralyzed|Poisoned)(?:(?:,| and|, and) (?:Asleep|Burned|Confused|Paralyzed|Poisoned))*)/i))){ fx.cond=[...m[1].matchAll(/Asleep|Burned|Confused|Paralyzed|Poisoned/gi)].map(x=>({asleep:"asleep",burned:"burn",confused:"confused",paralyzed:"paralyzed",poisoned:"poison"})[x[0].toLowerCase()]); fx.condCoin=/Flip a coin\. If heads, your opponent's Active Pokémon is now/i.test(t); }
  if((m=t.match(/Choose 1 of your opponent's Pokémon (\d+) times\./i))&&(m2=t.match(/do (\d+) damage to it/i))) fx.salvo={n:+m[1],d:+m2[1]}; // Oil Salvo: 6 razy po 20 na dowolne Pokémony rywala, bez Weakness/Resistance
  if((m=t.match(/Choose 1 of your opponent's Pokémon and flip a coin for each of your Pokémon in play that has ["“]([^"”]+)["”] in its name\. This attack does (\d+) damage to the chosen Pokémon for each heads/i))) fx.tt={name:m[1],d:+m[2]}; // Target Together
  if((m=t.match(/does (\d+) damage for each of your Pokémon that has ["“]([^"”]+)["”] in its name( that has any damage counters on it)?/i))) fx.perNamed={name:m[2],hurt:!!m[3]}; // Raging Charge
  if(/If your opponent's Active Pokémon is affected by a Special Condition, it is Knocked Out/i.test(t)) fx.koCond=true; // Abyss Eye
  if(/Flip a coin\. If heads, discard an Energy from your opponent's Active Pokémon/i.test(t)) fx.coinDisc=true; // Destructive Horn
  if(/This attack's damage isn't affected by (?:Weakness or Resistance, or by )?any effects on your opponent's Active Pokémon/i.test(t)) fx.pierce=1; // Superb Scissors i in.
  if(/This attack's damage isn't affected by Resistance/i.test(t)) fx.noR=1;
  if(/(?:^|\. )Discard an Energy from your opponent's Active Pokémon\./i.test(t)&&!/Flip a coin/i.test(t)) fx.eDisc=1; // Crushing Arrow, Hyper Beam
  if((m=t.match(/You may draw cards until you have (\d+) cards in your hand/i))) fx.refill=+m[1]; // Return, Psyspeed
  if(/This Pokémon recovers from all Special Conditions/i.test(t)) fx.recover=true; // Aroma Shot
  if(/Put this Pokémon and all attached cards into your hand/i.test(t)) fx.tuck=true; // Meowth ex Tuck Tail
  if(/^You may put this Pokémon into your hand\./i.test(t)) fx.tuck="may"; /* seria 65: Assassin's Return */
  if((m=t.match(/does (\d+) more damage for each of your opponent's Benched Pokémon/i))) fx.moreOB=+m[1]; // seria 16: Mind Jack, Ogre Comeback, Combat Thunder
  if(/of your opponent's Benched Pokémon ex\b/i.test(t)) fx.benchEx=1; // seria 16: Thunder Raid
  if(/^Your opponent reveals their hand\.?$/i.test(t)) fx.reveal=1; // seria 16: Eerie Gaze, See Through, Silent Wing, Scout, Peer At, Curiosity
  if(/^If this Pokémon was damaged by an attack during your opponent's last turn, this attack does that much more damage/i.test(t)) fx.counterB=1; /* seria 70: Counter */
  if((m=t.match(/^Attach a Basic \{([A-Z])\} Energy card from your discard pile to this Pokémon\.?$/i))) fx.harv=SYMT[m[1]]; /* seria 70: Abundant Harvest */
  if(/^If your opponent's Pokémon is Knocked Out by damage from this attack, during your opponent's next turn, prevent all damage from and effects of attacks done to this Pokémon/i.test(t)) fx.critS=1; /* seria 74: Critical Slash */
  if((m=t.match(/^Knock Out 1 of your opponent's Pokémon that has exactly (\d+) damage counters on it/i))) fx.eucl=10*m[1]; /* seria 75: Euclase */
  if(/^Devolve each of your opponent's evolved Pokémon by shuffling the highest Stage Evolution card on it into your opponent's deck/i.test(t)) fx.amaz=1; /* seria 75: Amazez */
  if((m=t.match(/^Flip a coin\. If heads, choose 1 of your opponent's (Benched )?Pokémon\. Shuffle that Pokémon and all attached cards into their deck/i))) fx.shufO={n:1,coin:1,bench:!!m[1]}; /* seria 76: Reversing Gust, Mystical Return */
  if((m=t.match(/^Choose (\d+) of your opponent's Benched Pokémon\. Shuffle those Pokémon and all attached cards into your opponent's deck/i))) fx.shufO={n:+m[1],coin:0,bench:true}; /* seria 76: Angelite */
  if((m=t.match(/^Choose (\d+) of your opponent's Benched Pokémon\. If you do, shuffle all of your opponent's Benched Pokémon that you didn't choose/i))) fx.shufO={keep:+m[1],bench:true}; /* seria 76: Expelling Tornado */
  if(/^Your opponent reveals their hand\. Discard all Item cards and Pokémon Tool cards you find there/i.test(t)) fx.crush=1; /* seria 76: Crushing Pulse */
  if((m=t.match(/^Put (\d+) damage counters on 1 of your opponent's Pokémon for each Basic \{([A-Z])\} Energy card in your discard pile\. Then, shuffle those Energy cards into your deck/i))) fx.rebrew={n:10*m[1],ty:SYMT[m[2]]}; /* seria 76: Re-Brew */
  if((m=t.match(/^You may search your deck for any number of Pokémon that have .(\w+). in their name and put them onto your Bench/i))) fx.rotoC=m[1]; /* seria 76: Roto Call */
  if(/^For each of your Benched Pokémon, search your deck for a card that evolves from that Pokémon and put it onto that Pokémon to evolve it/i.test(t)) fx.evoP=1; /* seria 78: Evo-Powder */
  if((m=t.match(/^If 1 of your other Ancient Pokémon used an attack during your last turn, this attack does (\d+) more damage/i))) fx.unrel=+m[1]; /* seria 79: Unrelenting Onslaught */
  if(/^Choose a random card from your opponent's hand, and your opponent reveals that card and shuffles it into their deck/i.test(t)) fx.astonish=1; /* seria 81: Astonish */
  if((m=t.match(/^Search your deck for up to (\d+) Pokémon that are the same type as any Basic Energy attached to this Pokémon/i))) fx.colConf=+m[1]; /* seria 81: Colorful Confection */
  if((m=t.match(/^If you don't have exactly (\d+) cards in your hand, this attack does nothing/i))) fx.exactH=+m[1]; /* seria 81: Trio-Cheehoo */
  if(/^Flip a coin\. If heads, Knock Out your opponent's Active Basic Pokémon\. If tails, Knock Out 1 of your opponent's Benched Basic Pokémon/i.test(t)) fx.sphene=1; /* seria 81: Swinging Sphene */
  if((m=t.match(/^Discard (\d+) Energy from this Pokémon, and this attack does (\d+) damage to each of (\d+) of your opponent's Pokémon\. \(Don't apply Weakness/i))) fx.salvo={n:+m[3],d:+m[2],uniq:true,wr:1}; /* seria 82: Dual Tail */
  if((m=t.match(/Poisoned\. During Pokémon Checkup, (?:place|put) (\d+) damage counters on that Pokémon instead of 1/i))) fx.tormP=10*(+m[1]-1); /* seria 82: Tormenting Poison */
  if(/^Put a Supporter card from your discard pile into your hand\.?$/i.test(t)) fx.recSup=1; /* seria 82: Beckon */
  if(/^If your opponent's Active Pokémon has no damage counters on it before this attack does damage, this attack does nothing/i.test(t)) fx.bared=1; /* seria 82: Bared Fangs */
  if((m=t.match(/^Your opponent reveals their hand, and this attack does (\d+) damage for each Energy card you find there/i))) fx.straw=+m[1]; /* seria 82: Energy Straw */
  if((m=t.match(/^If your opponent's Active Pokémon is a \{([A-Z])\} Pokémon, it is now Paralyzed/i))) fx.parT=SYMT[m[1]]; /* seria 82: Ice Age */
  if((m=t.match(/^(?:Place|Put) (\d+) damage counters? on 1 of your opponent's Pokémon\.?$/i))) fx.place1=10*m[1]; /* seria 83: Sneaky Placement */
  if(/^If your opponent's Active Pokémon isn't Burned, this attack does nothing/i.test(t)) fx.needBurn=1; /* seria 83: Roasting Burn */
  if((m=t.match(/^Flip (\d+) coins\. For each heads, discard an Energy from your opponent's Active Pokémon/i))) fx.coinDiscN=+m[1]; /* seria 83: Coiling Crush */
  if((m=t.match(/^Discard (\d+) Basic \{([A-Z])\} Energy cards from your hand\. If you can't discard \d+ cards in this way, this attack does nothing/i))) fx.handE={n:+m[1],ty:SYMT[m[2]]}; /* seria 83: Infernal Slash */
  if(/^Discard all Special Energy from all of your opponent's Pokémon/i.test(t)) fx.cursedE=1; /* seria 83: Cursed Edge */
  if((m=t.match(/^You may discard a Stadium in play\. If you do, this attack does (\d+) more damage/i))) fx.pressSt=+m[1]; /* seria 83: Crushing Press */
  if(/^Attach a Basic Energy card from your hand to 1 of your Pokémon\.?$/i.test(t)) fx.luckyA=1; /* seria 83: Lucky Attachment */
  if(/^Shuffle 1 of your Benched Pokémon and all attached cards into your deck/i.test(t)) fx.homeC=1; /* seria 83: Homeward Chime */
  if(/^Discard a random card from your opponent's hand\. Discard the top card of your opponent's deck\.?$/i.test(t)) fx.olaw=1; /* seria 112: Outlaw Leg */
  if((m=t.match(/^If your opponent's Active Pokémon is affected by a Special Condition, place (\d+) damage counters on 1 of your opponent's Benched Pokémon/i))) fx.ghostCond=1; /* seria 112: Assassin's Magic (ghostB tylko przy stanie specjalnym) */
  if(/^Flip a coin\. If heads, your opponent's Active Pokémon is now Paralyzed and Poisoned\. If tails, your opponent's Active Pokémon is now Confused/i.test(t)){ fx.bemuse=1; delete fx.cond; delete fx.condCoin; } /* seria 110: Bemusing Aroma */
  if(/^If your opponent's Active Pokémon is an evolved Pokémon, devolve it by putting the highest Stage Evolution card on it into your opponent's hand/i.test(t)) fx.devoR=1; /* seria 83: Devolution Ray */
  if(/^Move all Energy from this Pokémon to 1 of your Benched Pokémon/i.test(t)) fx.sunnyA=1; /* seria 83: Sunny Assist */
  if(/^Flip 2 coins\. If both of them are heads, search your deck for a Pokémon and put it onto your Bench/i.test(t)) fx.chDeliv=1; /* seria 83: Challenging Delivery */
  if((m=t.match(/^You may do (\d+) more damage\. If you do, during your next turn, this Pokémon can't attack/i))) fx.lariat=+m[1]; /* seria 84: Nasal Lariat */
  if((m=t.match(/^You may do (\d+) more damage\. If you do, this Pokémon also does \d+ damage to itself/i))) fx.mayMore=+m[1]; /* seria 84: Dynamic Dive */
  if((m=t.match(/^Flip (\d+) coins\. For each heads, discard the top card of your opponent's deck/i))) fx.millC=+m[1]; /* seria 84: Snip Snip */
  if((m=t.match(/^You may draw (\d+) cards\.?$/i))) fx.mayDraw=+m[1]; /* seria 84: Zircon Road */
  if((m=t.match(/^Discard a Basic \{([A-Z])\} Energy card from your hand\. If you can't, this attack does nothing/i))) fx.handE={n:1,ty:SYMT[m[1]]}; /* seria 84: Power Shot */
  if((m=t.match(/^During your next turn, attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon/i))) fx.nextB=+m[1]; /* seria 84: No Reprieve */
  if((m=t.match(/^Reveal any number of ([^.]+?) from your hand, and this attack does (\d+) damage for each card you revealed/i))) fx.revH={L:m[1].split(/, (?:and )?| and /),n:+m[2]}; /* seria 84: Weaponized Swords */
  if((m=t.match(/^You may turn 1 of your face-down Prize cards face up\. If you do, this attack does (\d+) more damage/i))) fx.mayMore=+m[1]; /* seria 84: Crescent Purge (odkrycie nagrody nie jest modelowane) */
  if(/If at least 2 of them are heads, your opponent's Active Pokémon is now/i.test(t)) fx.cond2=1; /* seria 85: Scale Hurricane */
  if(/^You may discard a Stadium in play\.?$/i.test(t)) fx.knockSt=1; /* seria 86: Knock Over */
  if((m=t.match(/^Discard an? \{([A-Z])\} Energy from your opponent's Active Pokémon\.?$/i))) fx.fireF=SYMT[m[1]]; /* seria 86: Firefighting */
  if(/^Discard the top card of your deck\.?$/i.test(t)) fx.millSelf=1; /* seria 86: Dragon Pulse */
  if(/^Flip a coin\. If heads, switch 1 of your opponent's Benched Pokémon with their Active Pokémon\.?$/i.test(t)) fx.pullC=1; /* seria 86: Pull */
  if((m=t.match(/^Attach a Basic \{([A-Z])\} Energy card from your discard pile to 1 of your \{([A-Z])\} Pokémon\.?$/i))) fx.furyA={e:SYMT[m[1]],t:SYMT[m[2]]}; /* seria 86: Dragon's Fury */
  if(/^Devolve 1 of your opponent's evolved Pokémon by putting the highest Stage Evolution card on it into your opponent's hand/i.test(t)) fx.devo1=1; /* seria 86: Mystical Eyes */
  if(/^Devolve each of your opponent's evolved Pokémon by putting the highest Stage Evolution card on it into your opponent's hand/i.test(t)) fx.devoAll=1; /* seria 86: Miraculous Shine */
  if(/^Search your deck for up to 2 Basic Energy cards and attach them to 1 of your Pokémon\. Then, shuffle your deck/i.test(t)) fx.deckAtt={L:[{n:2,ty:""}],bench:false,self:false}; /* seria 86: Burning Charge */
  if((m=t.match(/^Discard random cards from your opponent's hand until they have (\d+) cards in their hand/i))) fx.trim=+m[1]; /* seria 87: Hand Trim */
  if(/^Flip a coin\. If heads, search your deck for a card and put it into your hand/i.test(t)) fx.stroll=1; /* seria 87: Strolls So Much */
  if((m=t.match(/^This attack does (\d+) more damage for each of your Benched Pokémon that has any damage counters on it/i))) fx.rondo=+m[1]; /* seria 87: Horrifying Rondo */
  if(/^If your opponent's Active Pokémon is a Basic Pokémon, it is Knocked Out/i.test(t)) fx.axe="B"; /* seria 87: Axe Blast */
  if(/^If your opponent's Active Pokémon has any Special Energy attached, it is Knocked Out/i.test(t)) fx.axe="S"; /* seria 87: Bring Down the Axe */
  if((m=t.match(/^Flip (\d+) coins\. For each tails, discard an Energy from this Pokémon/i))) fx.lickF=+m[1]; /* seria 87: Licking Flames */
  if((m=t.match(/^Search your deck for up to (\d+) Energy cards, reveal them, and put them into your hand/i))) fx.eSrch=+m[1]; /* seria 87: Parabolic Charge */
  if(/^Search your deck for a Stadium card, reveal it, and put it into your hand/i.test(t)) fx.stSrch=1; /* seria 87: Turf Maker */
  if((m=t.match(/^Search your deck for up to (\d+) in any combination of \{([A-Z])\} Pokémon and Basic \{[A-Z]\} Energy cards, reveal them, and put them into your hand/i))) fx.lcatch={n:+m[1],ty:SYMT[m[2]]}; /* seria 87: Licking Catch */
  if((m=t.match(/^(?:Place|Put) damage counters on your opponent's Active Pokémon until its remaining HP is (\d+)/i))) fx.untilHp=+m[1]; /* seria 87: Swirling Resentment */
  if(/^This Pokémon does \d+ damage to itself\. Flip a coin\. If heads, your opponent's Active Pokémon is Knocked Out/i.test(t)) { fx.coinKO=1; if(!fx.self) fx.self=+t.match(/does (\d+) damage to itself/)[1]; } /* seria 87: Thump-Thump Boom */
  if(/^Choose a Pokémon in play \(yours or your opponent's\) that has the least HP remaining, except for this Pokémon, and it is Knocked Out/i.test(t)) fx.bringD=1; /* seria 87: Bring Down */
  if((m=t.match(/^This attack also does (\d+) damage to each Benched Pokémon that has any damage counters on it \(both yours and your opponent's\)/i))) fx.sstorm=+m[1]; /* seria 87: Super Sandstorm */
  if(/^Discard all Energy from this Pokémon\. Heal all damage from 1 of your Benched Pokémon/i.test(t)) fx.healB1=1; /* seria 87: Sacred Breath */
  if((m=t.match(/^Move an? \{([A-Z])\} Energy from this Pokémon to 1 of your Benched Pokémon\.?$/i))) fx.mvE1=SYMT[m[1]]; /* seria 87: Cold Cyclone */
  if(/^Flip a coin until you get tails\. For each heads, choose a random card from your opponent's hand\. Your opponent reveals those cards and shuffles them into their deck/i.test(t)) fx.hbite=1; /* seria 87: Horrifying Bite */
  if(/^If you don't have the same number of cards in your hand as your opponent, this attack does nothing/i.test(t)) fx.sameH=1; /* seria 88: Adjusted Horn */
  if((m=t.match(/^During your opponent's next turn, if this Pokémon is damaged by an attack \(even if it is Knocked Out\), put (\d+) damage counters on the Attacking Pokémon/i))) fx.ram=+m[1]; /* seria 88: Repulsor Axe */
  if(/If you do, switch out your opponent's Active Pokémon to the Bench\. \(Your opponent chooses|^You may switch out your opponent's Active Pokémon to the Bench\. \(Your opponent chooses/i.test(t)) fx.pushD=1; /* seria 88: Interjet, Winding Waves */
  if((m=t.match(/^This attack does (\d+) less damage for each \{C\} in your opponent's Active Pokémon's Retreat Cost/i))) fx.lessRc=+m[1]; /* seria 88: Gusting Collision */
  if(/^Move all Energy from this Pokémon to your Benched Pokémon in any way you like/i.test(t)) fx.sunnyA=1; /* seria 88: Storm Bolt */
  if((m=t.match(/If you do, attach up to (\d+) Basic \{([A-Z])\} Energy cards from your hand to this Pokémon/i))) fx.retCh={n:+m[1],ty:SYMT[m[2]]}; /* seria 88: Return Charge */
  if((m=t.match(/^Discard a card from your hand\. If you do, draw (\d+) cards/i))) fx.stickD=+m[1]; /* seria 88: Stick 'n' Draw */
  if((m=t.match(/^Your opponent discards (\d+|a) cards? from their hand\.?(?:$| If this Pokémon evolved from ([\w' ]+?) during this turn, your opponent discards (\d+) more cards)/i))) { fx.oppDisc=m[1]==='a'?1:+m[1]; if(m[2]) fx.oppDiscEv={nm:m[2],n:+m[3]}; } /* seria 88: Tighten Up */
  if((m=t.match(/^This Pokémon is now Asleep\. Draw (\d+) cards/i))) fx.dozeD=+m[1]; /* seria 88: Dozing Draw */
  if((m=t.match(/^Heal (\d+) damage from each of your Basic Pokémon\.?$/i))) fx.healBas=+m[1]; /* seria 88: Healing Wrapping */
  if((m=t.match(/^Attach a Basic \{([A-Z])\} Energy card from your hand to 1 of your Benched Pokémon\. If you do, heal all damage from that Pokémon/i))) fx.leafB=SYMT[m[1]]; /* seria 88: Leaflet Blessings */
  if((m=t.match(/^Discard an? \{([A-Z])\} Energy, an? \{([A-Z])\} Energy, and an? \{([A-Z])\} Energy from this Pokémon/i))) fx.discTy=[m[1],m[2],m[3]].map(x=>SYMT[x]); /* seria 88: Elemental Blast */
  if(/^Flip a coin until you get tails\. For each heads, discard an Energy from your opponent's Active Pokémon/i.test(t)) fx.hyperW=1; /* seria 88: Hyper Whirlpool */
  if((m=t.match(/^Flip a coin for each ([\w' -]+?) you have in play\. For each heads, discard the top (\d+) cards of your opponent's deck/i))) fx.gnawT={nm:m[1],n:+m[2]}; /* seria 88: Gnaw Together */
  if((m=t.match(/^Discard up to (\d+) (?:Basic \{([A-Z])\} )?Energy cards from your hand, and this attack does (\d+) damage for each card you discarded/i))) fx.dEater={n:+m[1],d:+m[3],ty:m[2]?SYMT[m[2]]:''}; /* seria 88: Double Eater */
  if((m=t.match(/^Both Active Pokémon are now Asleep\. During your next turn, attacks used by this Pokémon do (\d+) more damage/i))){ fx.bothSl=1; fx.nextB=+m[1]; } /* seria 88: Slumbering Smack */
  if((m=t.match(/^Look at the top (\d+) cards of your deck(?:, and you may|\. You may) put any number of Pokémon you find there onto your Bench/i))) fx.trickP=+m[1]; if((m=t.match(/^Look at the top (\d+) cards of your deck, and you may reveal any number of Pokémon you find there and put them into your hand/i))) fx.fruityA=+m[1]; /* seria 89: Trick Portal */
  if(/^Discard all Pokémon Tools and Special Energy from all of your opponent's Pokémon/i.test(t)) fx.corrL=1; /* seria 89: Corrosive Liquid */
  if(/^Before doing damage, discard all Pokémon Tools from this Pokémon\. If you can't discard any, this attack does nothing/i.test(t)) fx.refAxe=1; /* seria 89: Reforged Axe */
  if((m=t.match(/^Heal (\d+) damage from 1 of your Benched (?:\{([A-Z])\}|(Ancient)) Pokémon\.?$/i))) fx.soothM={n:+m[1],ty:m[2]?SYMT[m[2]]:'',anc:!!m[3]}; /* seria 89: Soothing Melody */
  if(/^Search your deck for a Pokémon Tool card, reveal it, and put it into your hand/i.test(t)) fx.srch={k:"tool",n:1}; /* seria 89: Knickknack Carrying */
  if((m=t.match(/^Search your deck for up to (\d+) Misty's Pokémon, reveal them, and put them into your hand/i))) fx.srch={k:"misty",n:+m[1]}; /* seria 89: Swim Together */
  if((m=t.match(/^You may search your deck for any number of ([\w' ]+?) cards, reveal them, and put them into your hand/i))) fx.srch={k:"name",nm:m[1],n:60}; /* seria 89: Dream Calling */
  if((m=t.match(/^Attach up to (\d+) Basic \{([A-Z])\} Energy cards from your hand to your Pokémon in any way you like/i))) fx.fullH={n:+m[1],ty:SYMT[m[2]]}; /* seria 89: Full Heart */
  if((m=t.match(/^If you don't have ([\w' ]+?) and ([\w' ]+?) on your Bench, this attack does nothing/i))) fx.guardB=[m[1],m[2]]; /* seria 89: Guardian Burst */
  if((m=t.match(/^This attack does (\d+) damage to each of your opponent's Pokémon ex(?: and Pokémon V)?\./i))) fx.exAll=+m[1]; /* seria 89: Photon Bullets */
  if(/^Flip 2 coins\. If both of them are heads, heal all damage from 1 of your Pokémon/i.test(t)) fx.milkB=1; /* seria 89: Bellyful of Milk */
  if((m=t.match(/^Choose (\d+) of your opponent's Pokémon and put (\d+) damage counters on each of them/i))) fx.mischH={k:+m[1],n:10*m[2]}; /* seria 89: Mischievous Hands */
  if((m=t.match(/^Search your deck for up to (\d+) Basic Energy cards and attach them to your (Future|Ancient) Pokémon in any way you like/i))) fx.peakA={n:+m[1],re:m[2]==="Future"?LAB_FUT:LAB_ANC}; /* seria 89: Peak Acceleration */
  if((m=t.match(/^Discard the top (\d+) cards of your deck, and this attack does (\d+) damage for each ([\w']+) Pokémon that you discarded/i))) fx.splashP={n:+m[1],d:+m[2],pre:m[3]+" "}; /* seria 89: Splashing Panic */
  if((m=t.match(/^Discard the top (\d+) cards of your deck and put 1 of them into your hand/i))) fx.selSn=+m[1]; /* seria 89: Select a Snack */
  if(/^Shuffle your hand into your deck\. Then, draw a card for each card in your opponent's hand/i.test(t)) fx.mimic=1; /* seria 89: Mimic */
  if((m=t.match(/^Attach a Basic \{([A-Z])\} Energy card from your discard pile to each of your Benched Pokémon/i))) fx.mudS=SYMT[m[1]]; /* seria 89: Mud Stock */
  if((m=t.match(/^This Pokémon is now Asleep\. Heal (\d+) damage from it\.?$/i))) fx.restH=+m[1]; /* seria 89: Rest */
  if(/^Flip a coin\. If heads, during your opponent's next turn, the Defending Pokémon can't retreat/i.test(t)) fx.bindC=1; /* seria 89: Clumsily Clutch */
  if(/^Flip a coin\. If heads, during your opponent's next turn, the Defending Pokémon can't attack/i.test(t)) fx.noAtkC=1; /* seria 89: Aromatic Stomps */
  if(/^Double the number of damage counters on each of your opponent's Pokémon/i.test(t)) fx.snowC=1; /* seria 89: Snow Coating */
  if(/^You may put an Energy attached to your opponent's Active Pokémon into their hand/i.test(t)) fx.aquaW=1; /* seria 89: Aqua Wash */
  if((m=t.match(/^Flip (\d+) coins\. Attach (?:a number|an amount) of Basic (?:\{([A-Z])\} )?Energy(?: cards)? up to the number of heads from your discard pile to your Benched Pokémon/i))) fx.crackC={n:+m[1],ty:m[2]?SYMT[m[2]]:'*'}; /* seria 89: Crackling Charge */
  if((m=t.match(/^This Pokémon also does (\d+) damage to itself for each damage counter on it/i))) fx.selfPer=+m[1]; /* seria 89: Vanguard Punch */
  if((m=t.match(/^Put damage counters on each of your opponent's Benched Pokémon until its remaining HP is (\d+)/i))) fx.bariteJ=+m[1]; /* seria 89: Barite Jail */
  if(/^Search your deck for an Energy card, reveal it, and put it into your hand/i.test(t)) fx.srch={k:"energy",n:1}; /* seria 90: Energized Tail */
  if((m=t.match(/^Search your deck for up to (\d+) \{([A-Z])\} Pokémon, reveal them, and put them into your hand/i))) fx.srch={k:"ty",ty:SYMT[m[2]],n:+m[1]}; /* seria 90: Invite Evil */
  if(/^Search your deck for a number of cards up to the number of your Benched Pokémon and put them into your hand/i.test(t)) fx.srch={k:"any",n:-1}; /* seria 90: Nab 'n' Dash */
  if((m=t.match(/^This Pokémon is now Asleep\. Draw cards until you have (\d+) cards in your hand/i))) fx.tropV=+m[1]; /* seria 90: Tropical Vibes */
  if((m=t.match(/^Flip a coin until you get tails\. Search your deck for an amount of Basic (?:\{([A-Z])\} )?Energy up to the number of heads and attach it to this Pokémon/i))) fx.chDash=m[1]?SYMT[m[1]]:'*'; /* seria 90: Charge-Up Dash */
  if((m=t.match(/^Search your deck for an? ([\w' ]+?) and put it onto your Bench\. Then, shuffle your deck\.?$/i))) fx.benchNm=m[1]; /* seria 90: Pika-Portrait */
  if((m=t.match(/^Discard the top (\d+) cards of your deck, and this attack does (\d+) damage for each (?:Basic \{([A-Z])\} )?Energy card you discarded/i))) fx.drench={n:+m[1],d:+m[2],ty:m[3]?SYMT[m[3]]:''}; /* seria 90: Drenched Headbutt */
  if((m=t.match(/^Draw (\d+) cards from the bottom of your deck/i))) fx.botDraw=+m[1]; /* seria 90: Upside-Down Draw */
  if((m=t.match(/^This attack does (\d+) damage to each Pokémon that has any damage counters on it \(both yours and your opponent's\), except for this Pokémon/i))) fx.collB=+m[1]; /* seria 90: Collateral Bolts */
  if(/^If your opponent's Active Pokémon isn't a Pokémon ex, this attack does nothing/i.test(t)) fx.needEx=1; /* seria 90: Rising Chop */
  if((m=t.match(/^Your opponent shuffles their hand into their deck and draws (\d+) cards/i))) fx.nitp=+m[1]; /* seria 90: Nitpick */
  if((m=t.match(/^Flip (\d+) coins\. For each heads, discard a random card from your opponent's hand/i))) fx.chewO=+m[1]; /* seria 90: Chew Off */
  if((m=t.match(/^Heal (\d+) damage from this Pokémon\. During your next turn, this Pokémon can't retreat/i))) fx.roost=+m[1]; /* seria 90: Roost */
  if((m=t.match(/^If your opponent has any (Future|Ancient) Pokémon in play, this attack does (\d+) more damage/i))) fx.vsLab={re:m[1]==="Future"?LAB_FUT:LAB_ANC,n:+m[2]}; /* seria 90: Iron Smasher */
  if(/If both of them are tails,\s+your opponent's Active Pokémon is now/i.test(t)) fx.condKh=0; /* seria 91: Slurp Slurp */
  if(/If either of them is heads, your opponent's Active Pokémon is now/i.test(t)) fx.condKh=1; /* seria 91: Double Freeze */
  if((m=t.match(/^If you have exactly (\d+) Prize cards? remaining, your opponent's Active Pokémon is now/i))) fx.condPz=+m[1]; /* seria 91: Electrifying Chance */
  if((m=t.match(/^Flip 2 coins\. If both of them are tails, this Pokémon also does (\d+) damage to itself/i))) fx.selfTT=+m[1]; /* seria 91: Reckless Abandon */
  if(/^This Pokémon is now Asleep\.?$/i.test(t)) fx.selfSl=1; /* seria 91: Collapse */
  if((m=t.match(/^Attach an Energy card from your hand to this Pokémon\. If you do, heal (\d+) damage from this Pokémon/i))) fx.food=+m[1]; /* seria 91: But First, Food */
  if((m=t.match(/^Flip (\d+) coins\. Put a number of cards up to the number of heads from your discard pile into your hand/i))) fx.odorS=+m[1]; /* seria 91: Odor Sleuth */
  if((m=t.match(/^Search your deck for up to (\d+) (?!Basic|Energy|Pokémon|in any)([A-Z][\w' ]+?) cards, reveal them, and put them into your hand/))) fx.srch={k:"name",nm:m[2],n:+m[1]}; /* seria 91: Trials and Trip-ulations */
  if(/^Put 1 of your Benched Pokémon and all attached cards into your hand/i.test(t)) fx.happyR=1; /* seria 91: Happy Return */
  if(/^Flip a coin until you get tails\. For each heads, discard the top card of your opponent's deck/i.test(t)) fx.relB=1; /* seria 91: Relentless Burrowing */
  if(/^Flip 3 coins\. If all of them are heads, Knock Out 1 of your opponent's Pokémon/i.test(t)) fx.triK=1; /* seria 91: Tri Kinesis */
  if((m=t.match(/^This attack does (\d+) less damage for each Energy attached to your opponent's Active Pokémon/i))) fx.lessE=+m[1]; /* seria 91: Windup Swing */
  if((m=t.match(/^Put (\d+) damage counters on each of your opponent's Pokémon\.?$/i))) fx.cntAll=10*m[1]; /* seria 91: Painful Memories */
  if((m=t.match(/^Put (\d+) \{([A-Z])\} Energy attached to this Pokémon into your hand/i))) fx.backF={n:+m[1],ty:SYMT[m[2]]}; /* seria 91: Backfire */
  if((m=t.match(/^Put up to (\d+) damage counters on this Pokémon\. This attack does (\d+) damage for each damage counter you placed/i))) fx.undS={n:+m[1],d:+m[2]}; /* seria 91: Undulating Slice */
  if(/^Heal all damage from 1 of your Benched Pokémon\.?$/i.test(t)) fx.healB1=1; /* seria 91: Healing Fluff */
  if((m=t.match(/^Your opponent reveals their hand\. This attack does (\d+) damage for each Trainer card you find there/i))) fx.wCotton=+m[1]; /* seria 91: Wondrous Cotton */
  if((m=t.match(/^Shuffle up to (\d+) Basic \{([A-Z])\} Energy cards from your discard pile into your deck/i))) fx.scoopW={n:+m[1],ty:SYMT[m[2]]}; /* seria 91: Scoop Water */
  if(/^Knock Out each of your opponent's Pokémon that has (\d+) HP or less remaining/i.test(t)) fx.soulD=+t.match(/has (\d+) HP or less/)[1]; /* seria 92: Soul Destroyer */
  if((m=t.match(/^Flip 3 coins\. If 1 of them is heads, this attack does (\d+) more damage\. If 2 of them are heads, this attack does (\d+) more damage\. If all of them are heads, this attack does (\d+) more damage/i))){ fx.fury=[0,+m[1],+m[2],+m[3]]; delete fx.nFlip; delete fx.coinX; delete fx.bon; } /* seria 92: Fury Cutter */
  if((m=t.match(/^You may put all Energy attached to this Pokémon into your hand to have this attack do (\d+) more damage/i))) fx.jWhip=+m[1]; /* seria 92: Jungle Whip */
  if((m=t.match(/^This attack does (\d+) damage for each of your opponent's Pokémon ex and Pokémon V in play/i))){ fx.exCnt=+m[1]; delete fx.perNm; } /* seria 92: Illusory Hijacking */
  if((m=t.match(/^This attack does (\d+) damage to each of your opponent's Pokémon\. \(Don't apply Weakness and Resistance for Benched Pokémon\.\)/i))) fx.hail=+m[1]; /* seria 92: Hail, Chilling Wings */
  if(/^(You may s|S)huffle this Pokémon and all attached cards into your deck/i.test(t)) fx.shufS=/^You may/i.test(t)?"may":1; /* seria 92: Jumping Shot, Float Up */
  if((m=t.match(/^Your opponent reveals their hand\. Put up to (\d+) Basic Pokémon you find there onto your opponent's Bench/i))) fx.tongue=+m[1]; /* seria 92: Tongue Pull */
  if((m=t.match(/^You may search your deck for any number of Basic ([\w']+) Pokémon and put them onto your Bench/i))) fx.invF=m[1]+" "; /* seria 92: Inviting Flowers */
  if(/^Discard a Stadium in play\. If you can't, this attack does nothing/i.test(t)) fx.worldE=1; /* seria 93: World Ender */
  if((m=t.match(/This attack also does (\d+) damage to each of your ([\w' ]+?) and ([\w' ]+?)\. \(Don't apply/i))) fx.explN={n:+m[1],nm:[m[2],m[3]]}; /* seria 93: Everyone Explode Now */
  if((m=t.match(/^Search your deck for up to (\d+) Basic (?:\{([A-Z])\}|([\w']+)) Pokémon and put them onto your Bench/i))) fx.invG={n:+m[1],ty:m[2]?SYMT[m[2]]:'',pre:m[3]?m[3]+" ":""}; /* seria 93: Summoning Sign, Geo Gate */
  if(/^Flip a coin until you get tails\. Search your deck for a number of cards up to the number of heads and put them into your hand/i.test(t)) fx.grabT=1; /* seria 93: All-You-Can-Grab */
  if((m=t.match(/^If this Pokémon used ([\w' .-]+?) during your last turn, this attack does (\d+) more damage/i))) fx.lastU={nm:m[1],n:+m[2]}; /* seria 94: Spiky Rolling, Crazy Blast, All-Out Attack */
  if((m=t.match(/^You can use this attack only if this Pokémon used ([\w' .-]+?) during your last turn/i))) fx.lastU={nm:m[1],n:0,need:1}; /* seria 94: Moomoo Rolling */
  if((m=t.match(/^If this Pokémon has no ([\w' ]+?) \{([A-Z])\} Energy attached, this attack does nothing/i))) fx.needEn=m[1]+" "+SYMT[m[2]]+" Energy"; /* seria 94: Giga Railgun */
  if((m=t.match(/^If your Benched Pokémon have any ([\w' ]+?) \{([A-Z])\} Energy attached, this attack does (\d+) more damage/i))) fx.benchEn={nm:m[1]+" "+SYMT[m[2]]+" Energy",n:+m[3]}; /* seria 94: Shadowy Whip */
  if((m=t.match(/^You may discard your hand\. If you discarded any cards in this way, this attack does (\d+) more damage/i))) fx.purge=+m[1]; /* seria 94: Purging Strike */
  if(/During your opponent's next turn, if the Defending Pokémon tries to use an attack, your opponent flips a coin\. If tails, that attack doesn't happen/i.test(t)) fx.sand=1; /* seria 95: Sand Attack */
  if(/During your opponent's next turn, if the Defending Pokémon tries to use an attack, your opponent flips 2 coins\. If either of them is tails, that attack doesn't happen/i.test(t)) fx.sand=2; /* seria 131: Jet of Ink */
  if((m=t.match(/During your opponent's next turn, prevent all damage done to this Pokémon by attacks if that damage is (\d+) or less/i))) fx.shield={kind:"le",n:+m[1]}; /* seria 95: Harden */
  if((m=t.match(/^During your next turn, the Defending Pokémon takes (\d+) more damage from attacks/i))) fx.scr=+m[1]; /* seria 95: Screech */
  if(/^During your next turn, your Pokémon can't attack/i.test(t)) fx.restP=1; /* seria 97: Unleash Lightning */
  if(/^During your opponent's next turn, prevent all damage done to this Pokémon by attacks from Ancient Pokémon/i.test(t)) fx.shield={kind:"ancient"}; /* seria 98: Anachronism Repulsor */
  if(/^Attach an Energy card from your discard pile to this Pokémon\.?$/i.test(t)) fx.harv="any"; /* seria 71: Fist of Focus */
  if((m=t.match(/^Attach up to (\d+) Basic \{([A-Z])\} Energy cards from your discard pile to this Pokémon\.?$/i))){ fx.harv=SYMT[m[2]]; fx.harvN=+m[1]; } /* seria 74: Regi Charge */
  if((m=t.match(/^This attack does (\d+) damage for each of your Ancient Pokémon in play\.?$/i))) fx.ancN=+m[1]; /* seria 71: Primordial Beatdown */
  if((m=t.match(/^Heal (\d+) damage from each of your Benched Pokémon\.?$/i))) fx.healB=+m[1]; /* seria 71: Moss Agate */
  if((m=t.match(/^Put up to (\d+) Basic Energy cards from your discard pile into your hand\.?$/i))) fx.recE=+m[1]; // seria 16: Store Up
  if((m=t.match(/^Flip (\d+) coins\. For each heads, search your deck for up to (\d+) Basic Energy cards and attach them to your Pokémon in any way you like/i))) fx.kwaltz={c:+m[1],n:+m[2]}; // seria 16: Kaleidowaltz
  if((m=t.match(/does (\d+) more damage for each Benched Pokémon \(both yours and your opponent's\)/i))) fx.moreB=+m[1]; // Feather Rondo
  if((m=t.match(/does (\d+) more damage for each damage counter on this Pokémon/i))) fx.moreD=+m[1]; // Raging Horns
  if((m=t.match(/does (\d+) more damage for each damage counter on your opponent's Active Pokémon/i))) fx.moreOD=+m[1]; // seria 21: Mad Bite
  if((m=t.match(/If your Benched Pokémon have any damage counters on them, this attack does (\d+) more damage/i))) fx.cb={t:"benchHurt",n:+m[1]}; // Dusk Raid
  else if((m=t.match(/If your opponent's Active Pokémon is an Evolution Pokémon, this attack does (\d+) more damage/i))) fx.cb={t:"oppEvo",n:+m[1]};
  else if((m=t.match(/If your opponent's Active Pokémon is a Stage 1 Pokémon, this attack does (\d+) more damage/i))) fx.cb={t:"oppS1",n:+m[1]};
  if(/If 1 of your Pokémon used [^.]+? during your last turn, this attack can't be used/i.test(t)) fx.noRep=1; // Chaos Crawler
  if((m=t.match(/^Search your deck for up to (\d+) Pokémon, reveal them, and put them into your hand/i))){ fx.findP=1; fx.tutorN=+m[1]; } // seria 19: Summoning Jutsu
  if((m=t.match(/^Search your deck for up to (\d+) (.+?) and put them onto your Bench/i))&&!/Basic Pokémon/i.test(m[2])) fx.bs={n:+m[1],name:m[2]}; // seria 19: Parallel Placement
  if(/damage for each of your Basic Pokémon in play/i.test(t)) fx.perBasic=1; // seria 19: Coordinated Throwing
  if(/^Both Active Pokémon are Knocked Out/i.test(t)) fx.destiny=1; // seria 19: Destined Fight
  if(/^Move all damage counters from 1 of your Benched Ancient Pokémon to your opponent's Active Pokémon/i.test(t)) fx.perplex=1; // seria 19: Perplexing Transfer
  if((m=t.match(/^Shuffle all Energy attached to this Pokémon into your deck, and this attack does (\d+) damage to 1 of your opponent's Pokémon/i))){ fx.salvo={n:1,d:+m[1],uniq:true,wr:1}; fx.eShuf=1; } // seria 19: Sonic Ripper
  if(/^This attack does \d+ damage for each Supporter card that has "Team Rocket" in its name in your discard pile/i.test(t)) fx.perTRS=1; // seria 20: R Command
  if(/^You may discard any number of Supporter cards that have "Team Rocket" in their name from your hand, and this attack does \d+ damage for each/i.test(t)) fx.feath=1; // seria 20: Rocket Feathers
  if(/^Discard a card from your hand\. If you do, your opponent discards a card from their hand/i.test(t)) fx.hack=1; // seria 20: Hacking
  if((m=t.match(/^If your opponent's Active Pokémon has exactly (\d+) damage counters on it, that Pokémon is Knocked Out/i))) fx.koSix=10*m[1]; // seria 20: Terminal Period
  if(/^Your opponent reveals their hand, and you discard a card you find there/i.test(t)) fx.clawD=1; // seria 20: Claw of Darkness
  if(/^Your opponent reveals their hand\. Discard a card you find there/i.test(t)) fx.clawD=1; /* seria 68: Piercing Gaze */
  if(/^Your opponent reveals their hand, and you put an Item card you find there on the bottom of your opponent's deck/i.test(t)) fx.hideI=1; /* seria 50: Fetch and Hide */
  if(/During your opponent's next turn, attacks used by the Defending Pokémon cost \{C\} more, and its Retreat Cost is \{C\} more/i.test(t)) fx.drum=1; /* seria 51: Drum Beating */
  if(/^Your opponent reveals their hand, and you choose a card you find there and put it on the bottom of their deck/i.test(t)) fx.swipeB=1; // seria 22: Thieving Swipe
  if(/^This attack does \d+ damage for each Pokémon Tool attached to all Pokémon/i.test(t)) fx.perToolAll=1; // seria 23: Tool Drop
  if(/^During your opponent's next turn, they can't play any Pokémon from their hand to evolve their Pokémon/i.test(t)) fx.evoJam=1; // seria 23: Evolution Jammer
  if(/^If your opponent doesn't have exactly 3 or 4 Prize cards remaining, this attack does nothing/i.test(t)) fx.fickle=1; // seria 23: Fickle Spitting
  if(/^Discard a Special Energy from your opponent's Active Pokémon/i.test(t)) fx.eDiscS=1; // seria 23: Righteous Edge
  if((m=t.match(/^Shuffle your hand into your deck\. Then, draw (\d+) cards/i))) fx.spinD=+m[1]; // seria 23: Spin and Draw
  if((m=t.match(/^Draw cards until you have (\d+) cards in your hand/i))) fx.drawTo=+m[1]; // seria 23: Stock Up on Feathers
  if((m=t.match(/^You may have this Pokémon also do (\d+) damage to itself and make your opponent's Active Pokémon Paralyzed/i))) fx.volt=+m[1]; // seria 22: Voltaic Fist
  if(/^Choose 1 of your opponent's Active Pokémon's attacks\. During your opponent's next turn, that Pokémon can't use that attack/i.test(t)) fx.memLock=1; // seria 20: Memory Lock / Torment
  xAtkFx(a,t,fx); ATK_FX.set(a,fx); return fx; }
const TOOLFX0=c=>toolFx(c);
const FAN_PAS={n:0}; /* ile własnych kart ma zdolność ciągłą z klocków; 0 = silnik nic nie sprawdza */
const PZ_TOOL=/^If your opponent's Pokémon is Knocked Out by damage from an attack used by the Pokémon this card is attached to, take 1 more Prize card/i,  /* ACE SPEC z kreatora kart: Narzędzie, Item, Stadion */
  PZ_STAD=/^When a player's Active Pokémon is Knocked Out by damage from an attack from their opponent's Pokémon, that opponent takes 1 more Prize card/i;
const ft1=a=>/If you go first, you can use this attack during your first turn/i.test(a&&(a.e||a.t)||""); /* seria 59: g291 */ const debut=f=>!!f&&/^If you go first, this Pokémon can use attacks during your first turn/i.test(f.c._sup||""); /* seria 123: Debut Performance */
const haulOk=(x,H)=>!!(x&&(x.c==="P"||x.basicE)&&(x.c==="P"?(x.t||[]).includes(H.ty):x._etype===H.ty)); /* seria 64: Great Haul Net */
const tomeOk=c=>!!(c&&c.c==="P"&&c.stage==="Basic"); /* seria 61: Transformation Tome */
const maskOk=(c,n)=>!!(c&&c.c==="P"&&c.ex&&c.n.includes(n)); /* seria 59: Ogre's Mask */
function toolFx(c){ if(c._tfx) return c._tfx; const t=c.e||"", fx={}; let m;
  if((m=t.match(/^If the Pokémon this card is attached to is damaged by an attack from your opponent's \{([A-Z])\} Pokémon, it takes (\d+) less damage/i))) fx.berry=SYMT[m[1]]; /* seria 59: Jagody */
  if((m=t.match(/^Attacks used by the Hop's Pokémon this card is attached to cost \{C\} less and do (\d+) more damage to your opponent's Active Pokémon/i))) fx.hopB=+m[1]; if((m=t.match(/^Attacks used by the Pikachu ex this card is attached to do (\d+) more damage to your opponent's Active Pokémon ex/i))) fx.pika=+m[1]; /* seria 61: Light Ball */ if(/^If you have more Prize cards remaining than your opponent, attacks used by the Pokémon this card is attached to cost \{C\} less/i.test(t)) fx.cgain=1; /* seria 67: Counter Gain */ // seria 29: Hop's Choice Band
  if(/^When the Tera Pokémon this card is attached to uses an attack, that attack costs 1 Energy less/i.test(t)) fx.crys=1; // seria 33: Sparkling Crystal
  if((m=t.match(/^Attacks used by the Poisoned Pokémon this card is attached to do (\d+) more damage/i))) fx.mochi=+m[1]; // Binding Mochi
  if((m=t.match(/^Attacks used by the Pokémon this card is attached to do (\d+) more damage to your opponent's Active Pokémon \(before/i))) fx.dmgT=+m[1]; /* Narzędzie z kreatora kart */
  if((m=t.match(/gets \+(\d+) HP/i))&&!/Cynthia's|Tera/i.test(t.split("gets")[0])) fx.hp=+m[1];
  if((m=t.match(/^The (Cynthia's) Pokémon this card is attached to gets \+(\d+) HP/i))) fx.hpN={name:m[1],n:+m[2]}; // seria 20
  if((m=t.match(/do (\d+) more damage to your opponent's Active Pokémon ex/i))&&!/doesn't have a Rule Box|Pikachu ex|Hop's|Poisoned/i.test(t)) fx.vsEx=+m[1];
  if((m=t.match(/Retreat Cost of the Pokémon this card is attached to is ((?:\{C\})+) less/i))) fx.rc=m[1].length/3;
  if(/ignore all results of those coin flips and begin flipping those coins again/i.test(t)) fx.reflip=true; // Backtrack Badge
  if((m=t.match(/doesn't have a Rule Box, the attacks it uses do (\d+) more damage to your opponent's Active Pokémon ex/i))) fx.bangle=+m[1]; // Brave Bangle
  if(/At the end of your turn \(after your attack\), if the Pokémon this card is attached to is in the Active Spot, you may attach a Basic Energy card from your discard pile to it/i.test(t)) fx.pglass=true; // Powerglass
  if((m=t.match(/is Knocked Out by damage from an attack from your opponent's Pokémon, search your deck for up to (\d+) cards and put them into your hand/i))) fx.amulet=+m[1]; // Amulet of Hope
  return c._tfx=fx; }
/* ruch rywala opisany w 3. osobie (silnik pisze logi gracza-człowieka w 2. osobie) */
const GB_TY3={odrzucasz:"odrzuca",Odrzucasz:"Odrzuca",dobierasz:"dobiera",kładziesz:"kładzie",Kładziesz:"Kładzie",bierzesz:"bierze",przyłączasz:"przyłącza",rzucasz:"rzuca",zagrywasz:"zagrywa",wycofujesz:"wycofuje",Bierzesz:"Bierze",Wyciągasz:"Wyciąga",Dobierasz:"Dobiera",masz:"ma"};
function gbTy3(s){ return String(s).replace(/^Ty: /,"Rywal: ").replace(/na Twojej Ławce/g,"na Ławce rywala").replace(/(^|[^\p{L}])(\p{L}+)(?![\p{L}])/gu,(m,a,w)=>a+(GB_TY3[w]||w)); }
/* wagi bota: domyślne = zachowanie sprzed 2026-11-25; nocny trening (Deck Lab) zapisuje lepsze w data/bot-wagi.json */
const PLANY={"alakazam":{"at":{"Alakazam":1,"Kadabra":0.6,"Dudunsparce":0.3},"b":["Dunsparce","Alakazam","Dudunsparce","Hilda","Dawn"],"tg":["Shuppet","Dreepy"]},"crustle":{"at":{"Crustle":1,"Mega Kangaskhan ex":0.6,"Dwebble":0.4},"b":["Dwebble","Mega Kangaskhan ex","Pokégear 3.0"],"tg":[]},"dhelmise":{"at":{"Dhelmise":1,"Banette":0.4,"Sinistcha":0.3,"Spiritomb":0.3},"b":["Shuppet","Poltchageist","Gwynn","Lillie's Determination","Ultra Ball","Poké Pad"],"tg":[]},"dipplin":{"at":{"Dipplin":1,"Thwackey":0.3,"Seaking":0.3,"Rabsca":0.3},"b":["Applin","Shaymin","Thwackey","Festival Grounds","Rabsca"],"tg":[]},"dragapult":{"at":{"Dragapult ex":1,"Drakloak":0.6,"Budew":0.4,"Munkidori":0.3},"b":["Munkidori","Drakloak","Meowth ex","Fezandipiti ex","Lillie's Determination","Poké Pad"],"tg":[]},"excadrill-mega":{"at":{"Mega Excadrill ex":1,"Metagross":0.4,"Mega Skarmory ex":0.3},"b":["Drilbur","Genesect ex","Metang","Team Rocket's Petrel"],"tg":[]},"greninja":{"at":{"Greninja ex":1,"Mega Froslass ex":0.6,"Mega Starmie ex":0.3,"Dusknoir":0.3,"Meowth ex":0.3},"b":["Froakie","Duskull","Snorunt","Meowth ex","Fezandipiti ex","Budew","Latias ex","Lillie's Determination"],"tg":[]},"honchkrow":{"at":{"Team Rocket's Honchkrow":1,"Team Rocket's Murkrow":0.4,"Team Rocket's Porygon2":0.3,"Team Rocket's Porygon":0.3,"Team Rocket's Articuno":0.3},"b":["Team Rocket's Porygon","Team Rocket's Articuno","Team Rocket's Murkrow","Team Rocket's Petrel","Roto-Stick"],"tg":[]},"lopunny-mega":{"at":{"Mega Lopunny ex":1,"Dudunsparce ex":0.3,"Cacturne":0.3},"b":["Dunsparce","Buneary","Dudunsparce","Fan Rotom","Lillie's Determination"],"tg":[]},"lucario-mega":{"at":{"Mega Lucario ex":1,"Hariyama":0.6,"Solrock":0.4,"Lunatone":0.3},"b":["Riolu","Solrock","Lunatone","Makuhita","Dunsparce","Dudunsparce","Lillie's Determination","Fighting Gong","Poké Pad"],"tg":["Fezandipiti ex","Meowth ex"]},"ogerpon":{"at":{"Mega Kangaskhan ex":1,"Latias ex":1,"Teal Mask Ogerpon ex":0.6,"Lillie's Clefairy ex":0.3,"Raging Bolt ex":0.3,"Iron Leaves ex":0.3,"Chien-Pao":0.3},"b":["Mega Kangaskhan ex","Meowth ex","Fezandipiti ex","Latias ex"],"tg":["Dragapult ex"]},"rayquaza-mega":{"at":{"Mega Rayquaza ex":1,"Mega Kangaskhan ex":0.4,"Latias ex":0.6,"Ethan's Ho-Oh ex":0.3},"b":["Mega Kangaskhan ex","Ethan's Ho-Oh ex","Latias ex","Talonflame ex","Meowth ex","Cyrano","Crispin"],"tg":[]},"sharpedo-mega":{"at":{"Mega Sharpedo ex":1,"Pecharunt ex":0.3,"Fezandipiti ex":0.3,"Yveltal":0.6},"b":["Carvanha","Toxel","Munkidori","Pecharunt ex","Tatsugiri","Toxtricity","Fezandipiti ex"],"tg":[]},"slowking":{"at":{"Slowking":1,"Kyurem":1,"Metagross":0.3,"Mega Kangaskhan ex":0.3,"Annihilape":0.3},"b":["Mega Kangaskhan ex","Kyurem","Academy at Night","Ciphermaniac's Codebreaking","Lillie's Determination","Ultra Ball","Poké Pad","Telepathic Psychic Energy"],"tg":["Drakloak","Dreepy","Dragapult ex"]},"zoroark":{"at":{"N's Zoroark ex":1,"N's Zekrom":1,"N's Reshiram":0.6,"Pecharunt ex":0.3,"Munkidori":0.3,"N's Purrloin":0.4},"b":["N's Zekrom","N's Reshiram","N's Zoroark ex","N's PP Up","Cyrano","Lillie's Determination"],"tg":["Dragapult ex"]}}; /* P9 poradniki */
/* R2 (6.12): karty jako cechy efektów – liczone na żywo z parsera silnika (atkFx, _S, _roles, koszty, tekst). Nowa karta po rotacji ma cechy od razu. */
const CK_NM=["hp","stage","ex","mega","nagrody","wycof","tera","maxDmg","kosztMax","minKoszt","dmgNaE","nAtk","spread","skal","copySeek","atkDobierz","atkAkcel","atkPrzeszk","atkWada","atkOchr","pierce","abDobierz","abSzukaj","abAkcel","ochrEx","ochrInna","blokada","abObraz","abSwitchGust","abLecz","maAb","abInne",
 /* 32+: Trenerzy, Energie specjalne, zdolność z przodu */
 "trTyp","trDraw","trTasuje","trSzukajP","trSzukajE","trPodglad","trTutor","trAkcel","trEnPrzen","trSwitch","trGust","trLecz","trOdzysk","trZaklocReka","trHammer","trBuff","trOchrona","trEwo","trKoszt","abTylkoAktywny"];
const CK_N0=32;
const ckHas=(f,ks)=>ks.some(k=>f[k]!=null&&f[k]!==false);
const ckPot=(a,f)=>Math.max(a.eff||0, f.perHand?f.perHand*6:0, f.perOH?f.perOH*5:0, f.perEAll?f.perEAll*4:0, f.perEOpp?f.perEOpp*3:0, f.perEBoth?f.perEBoth*4:0, f.copy?150:0, f.seek?150:0, f.salvo?f.salvo.n*f.salvo.d:0, f.koCond?150:0, f.koSix?100:0, f.bolt?(f.bolt*(f.boltMax||3)):0, f.extraE?(a.eff+f.extraE[1]):0, f.cb?(a.eff+(f.cb.n||0)):0, f.cbEx?(a.eff+f.cbEx):0, f.volt?(a.eff+f.volt):0, f.ghostB?(a.eff+f.ghostB*10):0, f.optDE?(a.eff+f.optDE.b):0, f.mash||0, f.perPz?(a.eff+60):0, f.perOppEx?(a.eff*2):0);
function cechyKarty(c){ if(c._ck) return c._ck; const v=ckVec(c); c._ck=v; return v; }
function cechyObj(c){ const v=cechyKarty(c), o={}; for(let i=0;i<v.length;i++) if(v[i]) o[CK_NM[i]]=v[i]; return o; }
function ckAtkF(a){ let f={}; try{ f=atkFx(a)||{}; }catch(e){ f={}; } return f; }
function ckVec(c){ const A=c._atks||[]; let mx=0,cm=0,mn=9,dpe=0,spr=0,skal=0,cs=0,ad=0,ac=0,pr=0,wa=0,oc=0,pi=0;
  const ST={"Basic":0,"Stage 1":1,"Stage 2":2};
  for(const a of A){ const f=ckAtkF(a); const p=ckPot(a,f), k=a.cost||0; if(p>mx){mx=p;cm=k;} if(p>0){ mn=Math.min(mn,k); dpe=Math.max(dpe,p/Math.max(1,k)); }
   spr=Math.max(spr,(f.spread||0)+(f.bench?f.bench*(f.benchN||1):0)+(f.salvo&&f.salvo.n>1?f.salvo.n*f.salvo.d:0)+(f.burst||0)*10+(f.ctrAny||0)*10+(f.ram||0)*10+(f.drench?f.drench.n*10:0)+(f.dEater?f.dEater.n*f.dEater.d:0)+(f.hail||0)+(f.cwords?30:0));
   if(ckHas(f,["bon","cb","cbEx","bolt","extraE","moreB","moreD","moreOD","moreOB","volt","ghostB","optDE","mash"])||Object.keys(f).some(x=>/^per/.test(x))) skal=1;
   if(ckHas(f,["copy","seek","memLock","mimic","discAb","hack","tt"])) cs=1;
   if(ckHas(f,["drawN","tutorN","srch","findP","itemS","refill","bs","comeGet","drawTo","mayDraw","evoP"])) ad=1;
   if(ckHas(f,["acc","deckAtt","harv","harvN","handE","eHand","teaE","tutorE","lcatch"])) ac=1;
   if(ckHas(f,["mill","pushD","oppDisc","knock","noItem","bind","freeze","cond","sand","cwords","shufO"])) pr=1;
   if(ckHas(f,["rest","self","selfConf","coinNo","noR","selfSl","eDiscS","discT","disc"])) wa=1;
   if(ckHas(f,["shield","guard","growl","lessD"])) oc=1; if(f.pierce) pi=1; }
  if(mn===9) mn=0;
  const S=c._S||{}, abt=(c.ab||[]).map(a=>a.e||"").join(" "), R=c._roles||[], P=c.c==="P", tx=c.e||"";
  const abD=S.draw?(S.draw.n||1):0, abS=(S.search||S.tutor||S.dig||S.esearch||S.digE)?1:0, abA=S.accel?(S.accel.n||1):(S.adrena||S.lunar||S.chains||S.juice)?1:0;
  const ochEx=/Prevent all damage done to this Pokémon by attacks from your opponent's Pokémon ex/i.test(abt)?1:0;
  const ochIn=(!ochEx&&/Prevent all (damage|effects)|takes \d+ less damage|would be Knocked Out.*not Knocked Out|can't be affected|isn't affected/i.test(abt))?1:0;
  const blk=/can't play any Item|can't use Abilities|Abilities.*(have no effect|are blocked)|can't play.*Supporter|can't attach/i.test(abt)?1:0;
  const abO=(/damage counter/i.test(abt)||S.curse||S.cobalt||S.gfin)?1:0;
  const sw=(R.includes("switch")||R.includes("gust")||S.hswitch||S.skyline||S.dive||S.whirl)?1:0, he=(R.includes("heal")||S.healA||S.xheal||S.oheal)?1:0;
  const maAb=(c.ab||[]).length?1:0, inne=maAb&&!(abD||abS||abA||ochEx||ochIn||blk||abO||sw||he)?1:0;
  const v=[c.hp||0, ST[c.stage]||0, c.ex?1:0, /^Mega /.test(c.n)?1:0, c._prizes||1, c.rc||0, c.tera?1:0, mx, cm, mn, Math.round(dpe), A.length, spr, skal, cs, ad, ac, pr, wa, oc, pi, abD, abS, abA, ochEx, ochIn, blk, abO, sw, he, maAb, inne];
  /* Trenerzy / Energie specjalne (cechy 32+; dla Pokémonów 0, poza abTylkoAktywny) */
  const T=!P?1:0, sub=c.sub||"", d=S.draw||null;
  v.push(!T?0:sub==="Item"?1:sub==="Supporter"?2:sub==="Stadium"?3:sub==="Tool"?4:c.c==="E"?5:0); // trTyp
  v.push(T?(d?(d.n||1):S.ustamp?S.ustamp.me:0):0); // trDraw
  v.push(T&&d&&(d.mode==="shuffle"||d.mode==="discard")?1:0); // trTasuje (ręka do talii/odrzuć)
  v.push(T&&S.search?(S.search.n||1):0); // trSzukajP
  v.push(T&&(S.esearch||S.esT||S.stadE)?1:0); // trSzukajE (Energia/Stadion)
  v.push(T&&S.dig?(S.dig.look||1):0); // trPodglad
  v.push(T&&S.tutor?(S.tutor.n||1):0); // trTutor
  v.push(T&&(R.includes("accel")||S.accel||S.janine||S.crispin)?1:0); // trAkcel
  v.push(T&&(S.eswitch||S.nplan)?1:0); // trEnPrzen
  v.push(T&&R.includes("switch")?1:0); // trSwitch
  v.push(T&&R.includes("gust")?1:0); // trGust
  v.push(T&&(R.includes("heal")||S.heal||S.lady||S.bianca||S.wally||S.healTy||S.healBoth)?1:0); // trLecz
  v.push(T&&(R.includes("recover")||S.recover||S.salv||S.haul||S.reshuf)?1:0); // trOdzysk
  v.push(T&&(S.xer||S.ustamp&&S.ustamp.op||(d&&d.both)||/Your opponent (shuffles|discards|reveals)[^.]*hand|opponent's hand[^.]*(shuffle|discard)/i.test(tx))?1:0); // trZaklocReka
  v.push(T&&(S.hammer||/Discard (an? )?(Special )?Energy[^.]*from 1 of your opponent's/i.test(tx))?1:0); // trHammer
  v.push(T&&(S.buff||(sub==="Tool"&&/do \d+ more damage/i.test(tx)))?1:0); // trBuff
  v.push(T&&(S.ironD||(sub==="Tool"&&/less damage|\+\d+ HP|Prevent/i.test(tx)))?1:0); // trOchrona
  v.push(T&&(S.candy||S.devolve||/evolve/i.test(tx))?1:0); // trEwo
  v.push(T?((S.search&&S.search.cost)||((tx.match(/discard (\d+) other cards? from your hand/i)||[])[1]|0)):0); // trKoszt
  v.push(P&&/in the Active Spot/i.test(abt)?1:0); // abTylkoAktywny
  return v; }
/* Rola karty w talii. lista = tablica kart (z powtórzeniami, np. duelSide(..).list). Zwraca {energia_talii,karty:[{n,x,typ,role:[…],glowna,pow}]}; role: napastnik | silnik | paliwo | pivot | wsparcie | linia. */
function roleTalii(lista){ const seen=new Map(); for(const c of lista){ if(!c||typeof c!=="object") continue; const k=c.k||c.n; if(!seen.has(k)) seen.set(k,{c,x:0}); seen.get(k).x++; }
  const ET=new Set(); for(const {c} of seen.values()) if(c.c==="E") for(const u of (c._prov||[]).concat(...(c._provIf||[]).map(z=>z.units||[]))) for(const t of String(u).split("|")){ if(t==="Any") ET.add("*"); else if(t!=="Colorless") ET.add(t); }
  const pay=a=>ET.has("*")||(a.cost||[]).every(t=>t==="Colorless"||ET.has(t));
  const deckCopy=[...seen.values()].some(({c})=>c.c==="P"&&cechyKarty(c)[14]); const evOf=new Set([...seen.values()].map(({c})=>c.c==="P"&&c.ev).filter(Boolean));
  const out=[];
  for(const {c,x} of seen.values()){ const v=cechyKarty(c), role=[], pow=[]; let bp=0; const I=n=>v[CK_NM.indexOf(n)];
    if(c.c==="P"){ const At=(c.at||[]), pa=At.filter(pay);
      for(const a of pa){ const A=(c._atks||[]).find(z=>z.n===a.n)||a; bp=Math.max(bp,ckPot(A,ckAtkF(A))); }
      if(pa.length&&bp>=60){ role.push("napastnik"); pow.push("płatny atak "+bp); }
      else if(At.length&&!pa.length&&(deckCopy||c._S&&c._S.plasma)){ role.push("paliwo"); pow.push("atak niepłatny Energią talii"+(deckCopy?", talia ma kopiowanie/Seek":"")); }
      if(I("abDobierz")||I("abSzukaj")||I("abAkcel")){ role.push("silnik"); pow.push("zdolność: dobieranie/szukanie/akceleracja"+(I("abTylkoAktywny")?" (z przodu)":"")); }
      if(I("abSwitchGust")||(I("wycof")===0&&c.stage==="Basic"&&!role.includes("napastnik"))){ role.push("pivot"); pow.push(I("abSwitchGust")?"zdolność switch/wycofanie":"wycofanie 0"); }
      if(!role.length&&evOf.has(c.n)){ role.push("linia"); pow.push("ewoluuje dalej"); }
      if(!role.length){ role.push("wsparcie"); pow.push(I("ochrEx")||I("ochrInna")?"ochrona":I("blokada")?"blokada":I("abLecz")?"leczenie":I("abObraz")?"obrażenia/zdolność":"inne"); }
    } else { const T=I("trTyp");
      if(I("trDraw")||I("trSzukajP")||I("trPodglad")||I("trTutor")||I("trAkcel")||I("trSzukajE")||I("trOdzysk")){ role.push("silnik"); pow.push("Trener: dobieranie/szukanie/akceleracja/odzysk"); }
      if(I("trSwitch")||I("trGust")){ role.push("pivot"); pow.push("Trener: switch/gust"); }
      if(!role.length){ role.push("wsparcie"); pow.push(T===4?"Tool":T===3?"Stadion":T===5?"Energia specjalna":"inne"); } }
    const pr=["napastnik","paliwo","silnik","pivot","linia","wsparcie"]; let gl=pr.find(r=>role.includes(r));
    if(c.c==="P"){ const abSw=I("abSwitchGust"), abAkt=I("abDobierz")&&I("abTylkoAktywny"); /* zdolność z przodu / switch wygrywa z atakiem, chyba że atak jest silny i zdolność nie z przodu */
      if(role.includes("paliwo")) gl="paliwo"; else if(role.includes("napastnik")&&bp>=120&&!abSw&&!abAkt) gl="napastnik"; else if(abSw&&role.includes("pivot")) gl="pivot"; else if(role.includes("silnik")) gl="silnik"; else if(role.includes("napastnik")) gl="napastnik"; }
    out.push({n:c.n,x,typ:c.c+(c.sub?"/"+c.sub:"")+(c.stage?"/"+c.stage:""),role,glowna:gl,pow:pow.join("; ")}); }
  return {energia_talii:[...ET].join(","),karty:out}; }
/* R2: wektor karty dla modeli v3 = cechy (52) + rola w talii strony (7 onehot: napastnik,silnik,paliwo,pivot,linia,wsparcie,brak; potem 6 flag ról) – identycznie jak rot2.py/rol(). side.S.list = lista kart talii. */
const CK_RN=["napastnik","silnik","paliwo","pivot","linia","wsparcie"];
function roleMapOf(side){ const L=side&&side.S&&side.S.list; if(!L) return {}; if(L._rm) return L._rm; const m={}; try{ for(const k of roleTalii(L).karty) m[k.n]={g:k.glowna,r:k.role}; }catch(e){} Object.defineProperty(L,"_rm",{value:m,enumerable:false}); return m; }
function rVec(c,side){ const z=new Array(CK_NM.length).fill(0), v=c?cechyKarty(c):z, r=c?roleMapOf(side)[c.n]:null, o=new Array(CK_RN.length+1).fill(0); if(r) o[CK_RN.indexOf(r.g)]=1; else o[CK_RN.length]=1; return v.concat(o,r?CK_RN.map(x=>r.r.includes(x)?1:0):new Array(CK_RN.length).fill(0)); }
