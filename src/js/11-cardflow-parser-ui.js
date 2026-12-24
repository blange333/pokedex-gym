(function(){
const NW={a:1,an:1,one:1,another:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,all:99,each:99,"any number of":99,"any amount of":99};
const num=w=>{ w=String(w==null?"":w).toLowerCase().trim(); return /^\d+$/.test(w)?+w:(NW[w]!=null?NW[w]:w); };
const S=(cat,op,p,o)=>Object.assign({cat,op,p:p||{},st:"ok"},o||{});
const LOOSE=(st)=>{ st.loose=true; return st; };
const SYM={G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",N:"Dragon",C:"Colorless"};
/* ---- cele, filtry, warunki ---- */
const TG=[[/^(?:this Pokémon|itself|it)$/i,"self"],[/^(?:your opponent's Active Pokémon|the Defending Pokémon|your opponent's Active)$/i,"opp_active"],
 [/^your opponent's Benched Pokémon in any way you like$/i,"opp_bench:spread"],[/^your Active Pokémon$/i,"my_active"],[/^the Attacking Pokémon$/i,"attacker"],[/^(?:1|one) of your Benched Pokémon$/i,"my_bench:1"],[/^your Benched Pokémon$/i,"my_bench"],[/^each of your Benched Pokémon$/i,"my_bench:all"],
 [/^(?:1|one) of your opponent's Benched Pokémon$/i,"opp_bench:1"],[/^(?:2|two) of your opponent's Benched Pokémon$/i,"opp_bench:2"],[/^each of your opponent's Benched Pokémon$/i,"opp_bench:all"],[/^your opponent's Benched Pokémon$/i,"opp_bench:all"],
 [/^(?:1|one) of your Pokémon$/i,"my_any:1"],[/^each of your Pokémon$/i,"my_all"],[/^(?:1|one) of your opponent's Pokémon$/i,"opp_any:1"],[/^(?:each of )?your opponent's Pokémon$/i,"opp_all"],
 [/^(?:1|one) of your Benched Pokémon that has any damage counters on it$/i,"my_bench:1:hurt"],[/^(?:1|one) of your Pokémon that has any damage counters on it$/i,"my_any:1:hurt"],[/^(?:1|one) of your Pokémon ex$/i,"my_any:1:ex"],
 [/^(?:2|two) of your Benched Pokémon$/i,"my_bench:2"],[/^(?:1|one) of your Evolution Pokémon$/i,"my_any:1:evo"],[/^each of your Pokémon that has any damage counters on it$/i,"my_all:hurt"]];
function tgt(x){ x=String(x).trim().replace(/[.,]$/,""); for(const [r,k] of TG) if(r.test(x)) return {t:k}; return {t:x,loose:1}; }
const FT=[[/^Basic Pokémon$/i,"basicP"],[/^Pokémon$/i,"pokemon"],[/^Basic Energy$/i,"basicE"],[/^Basic \{([A-Z])\} Energy$/i,m=>"basicE:"+m[1]],[/^Energy$/i,"energy"],[/^Supporter$/i,"supporter"],[/^Item$/i,"item"],[/^Pokémon Tool$/i,"tool"],[/^Stadium$/i,"stadium"],
 [/^Trainer$/i,"trainer"],[/^Evolution Pokémon$/i,"evo"],[/^(?:Stage 1|Stage 2) Pokémon$/i,m=>m[0].toLowerCase()],[/^Pokémon ex$/i,"pokemonEx"],[/^\{([A-Z])\} Pokémon$/i,m=>"pokemon:"+m[1]],[/^Basic \{([A-Z])\} Pokémon$/i,m=>"basicP:"+m[1]],[/^card$/i,"any"],[/^Special Energy$/i,"specialE"],[/^Item or Pokémon Tool$/i,"itemTool"],[/^Tera Pokémon$/i,"tera"],[/^Ace Spec$/i,"ace"]];
function filt(x){ x=String(x||"").replace(/\bcards?\b/gi,"").replace(/\s+/g," ").trim().replace(/^(?:up to )?(?:\d+|a|an) /i,""); if(!x) return {f:"any"}; for(const [r,k] of FT){ const m=x.match(r); if(m) return {f:typeof k==="function"?k(m):k}; } return {f:x,loose:1}; }
const ST_RE="Asleep|Burned|Confused|Paralyzed|Poisoned";
const CO=[[/^your opponent's Active Pokémon is a Pokémon ex$/i,"opp_active_ex"],[/^your opponent's Active Pokémon already has any damage counters on it$/i,"opp_has_damage"],[/^your opponent's Active Pokémon is (Asleep|Burned|Confused|Paralyzed|Poisoned)$/i,m=>["opp_status",{s:m[1]}]],
 [/^this Pokémon has any damage counters on it$/i,"self_has_damage"],[/^this Pokémon is (?:poisoned|burned|asleep|confused|paralyzed)$/i,"self_status"],[/^your opponent's Active Pokémon is a Basic Pokémon$/i,"opp_active_basic"],
 [/^you have no cards in your hand$/i,"hand_empty"],[/^you have (\d+) or (fewer|more) cards in your hand$/i,m=>["hand_size",{n:+m[1],cmp:m[2]}]],[/^you have more Prize cards remaining than your opponent$/i,"prizes_more"],[/^you have fewer Prize cards remaining than your opponent$/i,"prizes_less"],
 [/^your opponent has (\d+) or fewer Prize cards remaining$/i,m=>["opp_prizes_le",{n:+m[1]}]],[/^you have (\d+) or fewer Prize cards remaining$/i,m=>["prizes_le",{n:+m[1]}]],
 [/^this Pokémon is in the Active Spot$/i,"self_in_active"],[/^this Pokémon is on your Bench$/i,"self_on_bench"],[/^you went second$/i,"went_second"],[/^this is your first turn$/i,"first_turn"],[/^you do$/i,"did"],
 [/^a Stadium is in play$/i,"stadium_in_play"],[/^there is no Stadium in play$/i,"no_stadium"],[/^this Pokémon has (\d+) or more \{([A-Z])\} Energy attached$/i,m=>["self_energy_ge",{n:+m[1],t:m[2]}]],[/^this Pokémon has any \{([A-Z])\} Energy attached$/i,m=>["self_has_energy",{t:m[1]}]],
 [/^this Pokémon has (\d+) or more Energy attached$/i,m=>["self_energy_ge",{n:+m[1]}]],[/^you have (\d+) or more Benched Pokémon$/i,m=>["bench_ge",{n:+m[1]}]],[/^your opponent has (\d+) or more Benched Pokémon$/i,m=>["opp_bench_ge",{n:+m[1]}]]];
function cond(x){ x=String(x).trim().replace(/[.,]$/,""); for(const [r,k] of CO){ const m=x.match(r); if(m){ const o=typeof k==="function"?k(m):k; return Array.isArray(o)?S("if",o[0],o[1]):S("if",o); } } return LOOSE(S("if","cond",{text:x})); }
const TURN=(x)=>/opponent/i.test(x)?"opp_next":"my_next";
/* ---- reguły zdań (pierwsza pasująca wygrywa) ---- */
const R=[
 [/^Flip a coin\.?$/i,()=>S("expr","flip",{n:1})],
 [/^Flip (\w+) coins?\.?$/i,m=>S("expr","flip",{n:num(m[1])})],
 [/^Flip a coin until you get tails\.?$/i,()=>S("expr","flip",{until:"tails"})],
 [/^Flip (\d+|a) coins? for each (.+?)\.?$/i,m=>LOOSE(S("expr","flip",{n:num(m[1]),each:m[2]}))],
 [/^This attack does (\d+) (more )?damage for each heads\.?$/i,m=>S("effect","damage_per",{n:+m[1],more:!!m[2],each:"heads"})],
 [/^This attack does (\d+) damage times the number of heads\.?$/i,m=>S("effect","damage_per",{n:+m[1],each:"heads"})],
 [/^This attack does nothing\.?$/i,()=>S("effect","attack_fails")],
 [/^This attack does (\d+) more damage\.?$/i,m=>S("effect","damage_plus",{n:+m[1]})],
 [/^This attack does (\d+) (more |less )?damage for each (.+?)\.?$/i,m=>LOOSE(S("effect","damage_per",{n:+m[1],more:/more/i.test(m[2]||""),less:/less/i.test(m[2]||""),each:m[3]}))],
 [/^This attack does (\d+) damage to (?:each of )?(.+?)\.?$/i,m=>{ const t=tgt(m[2].replace(/^(\d+|1|2|one|two) of /,(a,b)=>b+" of ")); const o=S("effect","damage_to",{n:+m[1],target:t.t}); return t.loose?LOOSE(o):o; }],
 [/^This attack also does (\d+) damage to (.+?)\.?$/i,m=>{ const t=tgt(m[2]); const o=S("effect","damage_to",{n:+m[1],target:t.t,also:true}); return t.loose?LOOSE(o):o; }],
 [/^(?:This Pokémon|It) also does (\d+) damage to itself\.?$/i,m=>S("effect","self_damage",{n:+m[1]})],
 [/^(?:Put|Place) (\d+|a|an) damage counters? on (.+?)\.?$/i,m=>{ const t=tgt(m[2]); const o=S("effect","counters",{n:num(m[1]),target:t.t}); return t.loose?LOOSE(o):o; }],
 [/^This attack's damage isn't affected by (.+?)\.?$/i,m=>S("effect","damage_ignores",{what:m[1]})],
 [/^Heal (\d+|all) damage from (.+?)\.?$/i,m=>{ const t=tgt(m[2]); const o=S("effect","heal",{n:num(m[1]),target:t.t}); return t.loose?LOOSE(o):o; }],
 [/^Discard (all|an?|\d+|any amount of) (?:other )?((?:Basic |Special )?(?:\{[A-Z]\} )?)Energy(?: cards?)? from (.+?)\.?$/i,m=>{ const t=tgt(m[3]); const o=S("effect","discard_energy",{n:num(m[1]),type:m[2].trim()||"any",from:t.t}); return t.loose?LOOSE(o):o; }],
 [/^Discard (all|an?|\d+|any amount of) (?:other )?((?:Basic |Special )?(?:\{[A-Z]\} )?)Energy(?: cards?)?\.?$/i,m=>S("effect","discard_energy",{n:num(m[1]),type:m[2].trim()||"any",from:"self"})],
 [/^Discard the top (?:(\d+) cards?|card) of (your|your opponent's) deck\.?$/i,m=>S("effect","mill",{n:+(m[1]||1),who:/opp/i.test(m[2])?"opp":"me"})],
 [/^Discard (\d+|a|an|another|all) (?:other )?cards? from your hand\.?$/i,m=>S("effect","discard_hand",{n:num(m[1])})],
 [/^Discard your hand\.?$/i,()=>S("effect","discard_hand",{n:99})],
 [/^Discard a random card from your opponent's hand\.?$/i,()=>S("effect","discard_random",{who:"opp"})],
 [/^Discard all Pokémon Tools from (.+?)\.?$/i,m=>S("effect","discard_tools",{from:tgt(m[1]).t})],
 [/^Discard (?:a|an|1) (Stadium|Pokémon Tool)(?: card)?(?: in play| attached to .+)?\.?$/i,m=>LOOSE(S("effect","discard_card",{what:m[1]}))],
 [/^Draw (\w+) cards?\.?$/i,m=>S("effect","draw",{n:num(m[1])})],
 [/^Draw cards until you have (\d+) cards in your hand\.?$/i,m=>S("effect","draw_until",{n:+m[1]})],
 [/^Draw cards until you have (\d+) cards in your hand\.?$/i,m=>S("effect","draw_until",{n:+m[1]})],
 [/^(?:Then, )?[Ss]huffle your deck\.?$/,()=>S("effect","shuffle_deck")],
 [/^Shuffle your hand into your deck\.?$/i,()=>S("effect","hand_to_deck")],
 [/^Shuffle (?:the other cards|the rest|the other card) (?:back )?into your deck\.?$/i,()=>S("effect","shuffle_rest_to_deck")],
 [/^Shuffle (?:it|them|those cards|that card) (?:back )?into your deck\.?$/i,()=>S("effect","to_deck",{shuffle:true})],
 [/^Your opponent reveals their hand\.?$/i,()=>S("effect","reveal_hand",{who:"opp"})],
 [/^Look at the top (?:(\w+) cards?|card) of your (opponent's )?deck\.?$/i,m=>S("pick","look_top",{n:num(m[1]||1),who:m[2]?"opp":"me"})],
 [/^Look at the top (?:(\w+) cards?|card) of your (opponent's )?deck and put (?:them|it) back in any order\.?$/i,m=>[S("pick","look_top",{n:num(m[1]||1),who:m[2]?"opp":"me"}),S("effect","reorder_top",{who:m[2]?"opp":"me"})]],
 [/^Choose (\w+) random cards? from your opponent's hand\.?$/i,m=>S("pick","choose_random",{who:"opp",zone:"hand",n:num(m[1]),out:"sel"})],
 [/^Choose (?:up to )?(\w+) of your (.+?)\.?$/i,m=>LOOSE(S("pick","choose_mon",{who:"me",n:num(m[1]),what:m[2],out:"sel"}))],
 [/^Switch (this Pokémon|your Active Pokémon) with (.+?)\.?$/i,m=>{ const t=tgt(m[2]); const o=S("effect","switch_self",{with:t.t}); return t.loose?LOOSE(o):o; }],
 [/^Switch out your opponent's Active Pokémon to the Bench\.?$/i,()=>S("effect","switch_gust",{pick:"opp"})],
 [/^Switch (?:in|out) (.+?)(?: to the Active Spot| to the Bench)\.?$/i,m=>{ const t=tgt(m[1]); const o=S("effect","switch_gust",{target:t.t}); return t.loose?LOOSE(o):o; }],
 [new RegExp("^Your opponent's Active Pokémon is now ((?:"+ST_RE+")(?:(?:,| and|, and) (?:"+ST_RE+"))*)\\.?$","i"),m=>S("effect","status",{who:"opp",s:m[1].split(/,? and |, /).map(x=>x.toLowerCase())})],
 [new RegExp("^This Pokémon is now ((?:"+ST_RE+")(?:(?:,| and|, and) (?:"+ST_RE+"))*)\\.?$","i"),m=>S("effect","status",{who:"self",s:m[1].split(/,? and |, /).map(x=>x.toLowerCase())})],
 [/^(?:Your opponent|Your opponent's Active Pokémon) (?:can't|cannot) (.+?) during (?:your opponent's|their) next turn\.?$/i,m=>LOOSE(S("effect","lock",{what:m[1],turn:"opp_next"}))],
 [/^During your opponent's next turn, (?:the Defending Pokémon|that Pokémon) can't retreat\.?$/i,()=>S("effect","lock",{what:"retreat",who:"defending",turn:"opp_next"})],
 [/^During your opponent's next turn, (?:the Defending Pokémon|that Pokémon) can't attack\.?$/i,()=>S("effect","lock",{what:"attack",who:"defending",turn:"opp_next"})],
 [/^During your next turn, this Pokémon can't (?:use attacks|attack)\.?$/i,()=>S("effect","lock",{what:"attack",who:"self",turn:"my_next"})],
 [/^During your next turn, this Pokémon can't use (.+?)\.?$/i,m=>LOOSE(S("effect","lock",{what:"attack:"+m[1],who:"self",turn:"my_next"}))],
 [/^During your opponent's next turn, this Pokémon takes (\d+) less damage from attacks(?: \(after applying Weakness and Resistance\))?\.?$/i,m=>S("effect","shield",{less:+m[1],who:"self",turn:"opp_next"})],
 [/^This Pokémon takes (\d+) less damage from attacks(?: \(after applying Weakness and Resistance\))?\.?$/i,m=>S("effect","shield",{less:+m[1],who:"self",turn:"passive"})],
 [/^During your opponent's next turn, prevent all damage (?:from and effects of attacks )?done to this Pokémon(?: by attacks)?\.?$/i,()=>S("effect","shield",{all:true,who:"self",turn:"opp_next"})],
 [/^During your opponent's next turn, attacks used by the Defending Pokémon do (\d+) less damage(?: \(before applying Weakness and Resistance\))?\.?$/i,m=>S("effect","debuff",{lessDamage:+m[1],turn:"opp_next"})],
 [/^During your opponent's next turn, if this Pokémon is damaged by an attack(?: \(even if (?:this Pokémon|it) is Knocked Out\))?, (?:put|place) (?:(\d+) damage counters|damage counters) on the Attacking Pokémon(?: equal to the damage done to this Pokémon)?\.?$/i,m=>{ const L=S("effect","lasting",{from:"now",until:"opp_turn_end",bind:"this_instance",ends_on:["to_bench","evolve","leave_play"]}); const W=S("if","damaged_by_attack",{ko:true,listener:true}); W.then=[S("effect","counters",{n:m[1]?+m[1]:"damage_taken",target:"attacker"})]; return [L,W]; }],
 [/^During your opponent's next turn, (.+?)\.?$/i,m=>LOOSE(S("effect","next_turn_effect",{turn:"opp_next",text:m[1]}))],
 [/^During your next turn, (.+?)\.?$/i,m=>LOOSE(S("effect","next_turn_effect",{turn:"my_next",text:m[1]}))],
 [/^Attach ((?:up to )?.+?) to (.+?)\.?$/i,m=>{ const t=tgt(m[2]); return LOOSE(S("effect","attach",{what:m[1],to:t.t})); }],
 [/^Move (.+?) from (.+?) to (.+?)\.?$/i,m=>LOOSE(S("effect","move_card",{what:m[1],from:m[2],to:m[3]}))],
 [/^(?:Your opponent|They) (?:chooses|choose) (.+?)\.?$/i,m=>LOOSE(S("effect","opp_chooses",{text:m[1]}))],
 [/^Put (.+?) (?:into|in) your hand\.?$/i,m=>LOOSE(S("effect","move_card",{what:m[1],to:"hand"}))],
 [/^Put (?:it|them|that card|those cards) (?:into your hand|onto your Bench|on top of your deck|into your discard pile)\.?$/i,m=>S("effect","move_card",{ref:"$sel",to:/hand/.test(m[0])?"hand":/Bench/.test(m[0])?"bench":/top of/.test(m[0])?"deck_top":"discard"})],
 [/^You can use this card only if you discard (\w+) (?:other )?cards? from your hand\.?$/i,m=>S("cost","discard_hand",{n:num(m[1])})],
 [/^You may play (?:only )?(?:\d+|a|an) .+? during your turn\.?$/i,()=>S("cost","once_per_turn",{},{})],
 [/^(?:At any time during your turn, you may )?discard this card from play\.?$/i,()=>S("effect","discard_self")],
 [/^Play this card as if it were an? (\d+)-HP Basic \{?(\w+)\}? Pokémon\.?$/i,m=>S("effect","play_as_pokemon",{hp:+m[1],type:m[2]})],
 [/^This card can't be affected by any Special Conditions and can't retreat\.?$/i,()=>S("effect","immune",{what:"special_conditions+retreat"})],
 [/^As long as this card is attached to a Pokémon, it provides (.+?) Energy\.?$/i,m=>S("effect","provides_energy",{types:m[1].replace(/[{}]/g,"")})],
 [/^The Pokémon this card is attached to gets \+(\d+) HP\.?$/i,m=>S("effect","hp_bonus",{n:+m[1]})],
 [/^The (.+?) this card is attached to gets \+(\d+) HP\.?$/i,m=>LOOSE(S("effect","hp_bonus",{n:+m[2],who:m[1]}))],
 [/^You may use this Ability\.?$/i,()=>S("cost","may_use")],
 [/^Prevent all (?:damage|effects?|damage and effects|damage from and effects)(?: of| from| done)? (.+?)\.?$/i,m=>LOOSE(S("effect","prevent",{text:m[0].replace(/\.$/,"")}))],
 [/^Prevent (?:that|the) damage\.?$/i,()=>S("effect","prevent",{text:"ten obrażenia"})],
 [/^Search your deck for a card that evolves from (.+?) and put it onto (.+?) to evolve it\.?$/i,m=>[LOOSE(S("pick","choose_cards",{who:"me",zone:"deck",filter:"evolves_from:"+m[1],min:0,max:1,out:"sel"})),S("effect","evolve",{ref:"$sel",onto:tgt(m[2]).t})]],
 [/^Discard the other cards\.?$/i,()=>S("effect","discard_rest")],
 [/^(?:Then, )?[Ss]huffle (?:any revealed Pokémon|that Pokémon and all attached cards|the other cards|them|it|those cards) (?:back )?into your deck\.?$/i,()=>S("effect","to_deck",{shuffle:true})],
 [/^Shuffle (.+?) and put (?:them|it) on the bottom of your deck\.?$/i,m=>S("effect","to_deck_bottom",{what:m[1]})],
 [/^(?:Your opponent|Each player|That player) (?:reveals? .+? and )?shuffles? (?:that card|it|them|those cards|their hand) (?:back )?into their deck\.?$/i,m=>LOOSE(S("effect","to_deck",{text:m[0].replace(/\.$/,""),shuffle:true}))],
 [/^(?:Then, )?(?:that player|each player|your opponent) shuffles their deck\.?$/i,()=>S("effect","shuffle_deck",{who:"opp"})],
 [/^If you go first, you can use this attack during your first turn\.?$/i,()=>S("effect","first_turn_ok")],
 [/^You can use this (?:attack|card) only if you go second(?:, and only during your first turn)?\.?$/i,()=>S("cost","only_if",{what:"go_second_first_turn"})],
 [/^You can use this card only (?:if|when) (.+?)\.?$/i,m=>LOOSE(S("cost","only_if",{what:m[1]}))],
 [/^(?:That|The) attack doesn't happen\.?$/i,()=>S("effect","attack_fails")],
 [/^Discard that (Stadium|card|Pokémon Tool)\.?$/i,m=>S("effect","discard_card",{what:m[1]})],
 [/^Choose (\w+) of your opponent's Active Pokémon's attacks(?: and use it as this attack)?\.?$/i,m=>S("effect","copy_attack",{from:"opp_active",use:/use it/.test(m[0])})],
 [/^Do (\d+) more damage\.?$/i,m=>S("effect","damage_plus",{n:+m[1]})],
 [/^Your turn ends\.?$/i,()=>S("effect","end_turn")],
 [/^Each player shuffles their hand into their deck\.?$/i,()=>S("effect","hand_to_deck",{who:"both"})],
 [/^The Attacking Pokémon is now (.+?)\.?$/i,m=>S("effect","status",{who:"attacker",s:m[1].toLowerCase().split(/,? and |, /)})],
 [/^(?:Then, )?you draw (\w+) cards?, and your opponent draws (\w+) cards?\.?$/i,m=>S("effect","draw",{n:num(m[1]),opp:num(m[2])})],
 [/^Knock Out (.+?)\.?$/i,m=>{ const t=tgt(m[1]); return LOOSE(S("effect","knock_out",{target:t.t})); }],
 [/^Take (\w+) Prize cards?\.?$/i,m=>S("effect","take_prizes",{n:num(m[1])})],
 [/^(.+?) takes? (\d+) less damage from attacks(?: from (?:your |the )?opponent's (.+?))?\.?$/i,m=>LOOSE(S("effect","shield",{less:+m[2],who:m[1],from:m[3]||"any",turn:"passive"}))],
 [/^(.+?) gets? ([+-])(\d+) HP\.?$/i,m=>LOOSE(S("effect","hp_bonus",{n:+(m[2]+m[3]),who:m[1]}))],
 [/^(.+?) (?:has|have) no Retreat Cost\.?$/i,m=>LOOSE(S("effect","no_retreat",{who:m[1]}))],
 [/^Attacks used by (.+?) cost (?:\{[A-Z]\}|\d+ Energy) less(?: for each (.+?))?\.?$/i,m=>LOOSE(S("effect","cost_reduce",{who:m[1],each:m[2]||""}))],
 [/^Attacks used by (.+?) do (\d+) more damage to your opponent's Active Pokémon(.*?)\.?$/i,m=>LOOSE(S("effect","damage_bonus",{who:m[1],n:+m[2],extra:m[3].trim()}))],
 [/^Each (.+?) in play gets ([+-])(\d+) HP\.?$/i,m=>LOOSE(S("effect","hp_bonus",{n:+(m[2]+m[3]),who:m[1]}))],
 [/^(?:Once during each player's turn, )that player may (.+?)\.?$/i,m=>{ const r=parseS(m[1].charAt(0).toUpperCase()+m[1].slice(1),null,2); if(!r) return null; const w=S("if","may"); w.then=r; return [LOOSE(S("cost","once_per_turn",{each:"player"})),w]; }],
 [/^(?:This card|It) can only be attached to (.+?)\.?$/i,m=>LOOSE(S("cost","only_if",{what:"attach_to:"+m[1]}))],
 [/^When you attach this card from your hand to (.+?), (.+)$/i,m=>{ const r=parseS(m[2].charAt(0).toUpperCase()+m[2].slice(1),null,2); if(!r) return null; const w=S("if","on_attach",{to:m[1]}); w.then=r; return [LOOSE(w)]; }],
 [/^Switch (?:it|that Pokémon) with (?:your|this) .+$/i,m=>LOOSE(S("effect","switch_self",{with:m[0]}))],
 [/^This (?:Pokémon|card) (?:can't|cannot) (.+?)\.?$/i,m=>LOOSE(S("effect","restriction",{text:m[1]}))],
];
/* "Search your deck for …" – rozbiór na wybór + ruch */
function search0(rest){
  const mm=rest.match(/^(.*?),?\s*(?:and )?(?:reveal (?:it|them) and )?(put (?:it|them|that card|those cards) (?:into your hand|onto your Bench|on top of your deck|into your discard pile)|attach (?:it|them) to (.+)|discard (?:it|them))\.?$/i);
  if(!mm) return null;
  let head=mm[1].replace(/,?\s*(?:and )?reveal (?:it|them)\s*$/i,"").replace(/,\s*$/,"").trim();
  const q=head.match(/^(up to )?(\d+|a|an|any number of)\s+(.*)$/i); if(!q) return null;
  const n=num(q[2]), f=filt(q[3]), act=mm[2];
  const pick=S("pick","choose_cards",{who:"me",zone:"deck",filter:f.f,min:0,max:n,out:"sel"});
  if(f.loose) LOOSE(pick);
  const to=/into your hand/i.test(act)?"hand":/onto your Bench/i.test(act)?"bench":/top of your deck/i.test(act)?"deck_top":/discard pile/i.test(act)?"discard":/^discard/i.test(act)?"discard":"attach";
  const mv=to==="attach"?LOOSE(S("effect","attach",{ref:"$sel",to:tgt(mm[3]).t})):S("effect","move_card",{ref:"$sel",to,reveal:/reveal/i.test(rest)});
  return [pick,mv]; }
/* flow-4f-ir-start */
  /* ===== CardFlow 4F – gramatyka reguł (blok `rule`): fraza → sloty {op, what, target, source, scope, cond}. Wstawiane do domknięcia 4A (używa S, LOOSE, num). =====
     Zamiast regexa na kartę: zdanie pasywne (Stadion / Narzędzie / zdolność ciągła) rozbija się na szablon (op + co) i dwa sloty fraz: CEL (kogo dotyczy) i ŹRÓDŁO (skąd pochodzi efekt).
     Właściciel źródła liczony względem WŁAŚCICIELA CELU („opponent's” = rywal tego, kto jest celem). target.owner liczony względem właściciela karty-reguły. */
  const RF=window.RFLOW={kind:null,on:false,stats:{rule:0,exact:0,guess:0}};
  const RF_NUM={a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8};
  const RF_ST={asleep:"asleep",burned:"burned",confused:"confused",paralyzed:"paralyzed",poisoned:"poisoned"};
  const DO=()=>RF.kind==="stadium"?"both":"self";
  const cap=x=>x.charAt(0).toUpperCase()+x.slice(1);
  /* ---- slot filtrów (opis Pokémona): zwraca {filt:[…], zone, residue} ---- */
  function rFilt0(txt){
    let s=" "+String(txt||"").replace(/\s+/g," ").trim()+" "; const F=[]; let zone="any";
    const take=(re,fn)=>{ const m=s.match(re); if(m){ const v=fn(m); if(v) F.push(v); s=s.replace(re," "); return true; } return false; };
    take(/ that (?:don't|doesn't) have a Rule Box /i,()=>"norb");
    take(/ that (?:has|have) any \{([A-Z])\} Energy attached /i,m=>"energy:"+m[1]);
    take(/ that (?:has|have) any Special Energy attached /i,()=>"specialE");
    take(/ that (?:has|have) any Energy attached /i,()=>"energy:any");
    take(/ that (?:has|have) (\d+) or less Energy attached /i,m=>"energy_le:"+m[1]);
    take(/ that (?:has|have) an? Pokémon Tool attached /i,()=>"tool");
    take(/ that (?:has|have) an? Abilit(?:y|ies) /i,()=>"hasAbility");
    s=s.replace(/ in play /gi," ");
    if(take(/ Benched /i,()=>null)) zone="bench"; if(take(/ Active /i,()=>null)) zone="active";
    take(/ Pokémon ex and Pokémon V /i,()=>"exv");
    take(/ Pokémon V /i,()=>"v");
    take(/ Mega Evolution Pokémon ex /i,()=>"mega"); take(/ Tera /i,()=>"tera");
    take(/ Basic /i,()=>"basic"); take(/ Stage 1 /i,()=>"stage1"); take(/ Stage 2 /i,()=>"stage2"); take(/ Evolution /i,()=>"evo");
    let m; while((m=s.match(/ \{([A-Z])\} (?:or \{([A-Z])\} )?/))){ F.push("type:"+m[1]+(m[2]?"|"+m[2]:"")); s=s.replace(m[0]," "); }
    if((m=s.match(/ ((?:[A-Z][\w'’-]*)(?: [A-Z][\w'’-]*)*)'s /))&&!/^(?:Your|Opponent)$/i.test(m[1])){ F.push("name:"+m[1]+"'s"); s=s.replace(m[0]," "); }
    if(/ Pokémon ex /.test(s)){ F.push("ex"); s=s.replace(/ Pokémon ex /," "); } else if(/ ex /.test(s)&&!/ Pokémon /.test(s)){ F.push("ex"); s=s.replace(/ ex /," "); }
    s=s.replace(/ (?:Pokémon|each of|all of|each|all|the|of) /gi," ").replace(/ (?:Pokémon|each|all|the|of) /gi," ");
    return {filt:F,zone,residue:s.replace(/\s+/g," ").trim()}; }
  /* ---- slot CELU ---- */
  function rTarget(raw,defOwner){
    let s=String(raw||"").trim(); let owner=null, selfT=false;
    if(/^(?:this Pokémon|it|that Pokémon|the Pokémon this card is attached to)$/i.test(s)) return {zone:"any",owner:"self",self:true,filt:[],guess:false,desc:"ten Pokémon"};
    if(/\(both yours and your opponent's\)|\bboth\b/i.test(s)){ owner="both"; s=s.replace(/\s*\(both yours and your opponent's\)/i,""); }
    if(/^(?:all of |each of )?your opponent's /i.test(s)){ owner=owner||"opp"; s=s.replace(/^(?:all of |each of )?your opponent's /i,""); }
    else if(/^(?:all of |each of )?your /i.test(s)){ owner=owner||"self"; s=s.replace(/^(?:all of |each of )?your /i,""); }
    else if(/^(?:all of |each of )?(?:the )?opponent's /i.test(s)){ owner=owner||"opp"; s=s.replace(/^(?:all of |each of )?(?:the )?opponent's /i,""); }
    let guess=false; if(!owner){ owner=defOwner||"both"; guess=defOwner==null?false:false; }
    const f=rFilt(s); const bad=!!f.residue;
    return {zone:f.zone,owner,filt:f.filt,guess:bad,desc:String(raw).trim()}; }
  /* ---- slot ŹRÓDŁA: fraza opisująca skąd pochodzi (ataki/zdolności + kogo) ---- */
  function rSource(raw,what){
    let s=String(raw||"").trim(); const kinds=[]; let owner="any"; let filt=[]; let guess=false, zone="any";
    const atk=/\battacks?\b/i.test(s), ab=/\bAbilit/i.test(s), eff=/\beffects?\b/i.test(s);
    if(atk){ if(what==="damage") kinds.push("attack_damage"); else if(what==="damage+effects"){ kinds.push("attack_damage","attack_effect"); } else kinds.push("attack_effect"); }
    if(ab) kinds.push("ability");
    if(!kinds.length) kinds.push("any");
    let m;
    if(/\bopponent's\b/i.test(s)) owner="opp_of_target"; else if(/\byour (?!opponent)/i.test(s)) owner="same_as_target";
    /* opis Pokémona-źródła: od „opponent's ” do końca albo „’s attacks” */
    let pk=null;
    if((m=s.match(/(?:your )?opponent's (.+?)(?:'s (?:attacks?|Abilities).*)?$/i))) pk=m[1];
    if(pk){ pk=pk.replace(/\s+(?:and|or) Abilit(?:y|ies)$/i,"").replace(/ if that damage is .*/i,""); const f=rFilt(" "+pk+" "); filt=f.filt; zone=f.zone; if(f.residue&&!/^(?:attacks?|Abilit(?:y|ies)|and|or|used by)$/i.test(f.residue)&&!/attacks? (?:and )?Abilit/i.test(f.residue)) guess=true; }
    return {kinds,owner,filt,zone,guess,desc:s}; }
  /* ---- szablony zdań ---- */
  function ruleOne(s){
    let m, cond=null; s=String(s).trim().replace(/\.$/,"");
    if((m=s.match(/^If this Pokémon has an? Pokémon Tool attached, (.+)$/i))){ cond={k:"self_tool"}; s=cap(m[1]); }
    else if((m=s.match(/^If your opponent has any Pokémon ex in play, (.+)$/i))){ cond={k:"opp_has_ex"}; s=cap(m[1]); }
    let pre=false; if(/\(before applying Weakness and Resistance\)/i.test(s)){ pre=true; s=s.replace(/\s*\(before applying Weakness and Resistance\)/i,""); }
    if(/^(?:If|As long as|When|Whenever|During|Once|At)\b/i.test(s)||/\bunless\b/i.test(s)) return null;
    const mk=(op,what,target,source,extra)=>Object.assign({op,what,target,source:source||{kinds:["any"],owner:"any",filt:[],zone:"any",guess:false,desc:""},scope:"while_in_play"},cond?{cond}:{},pre?{pre:true}:{},extra||{});
    /* 1) Prevent all damage counters from being placed on <T> by [effects of] <attacks/abilities> from <opponent's …> */
    if((m=s.match(/^Prevent all damage counters from being placed on (.+?) by (.+)$/i))){
      const t=rTarget(m[1],"both"); const src=rSource(m[2],"damage_counters"); return mk("prevent","damage_counters",t,src); }
    /* 2) Prevent all <damage|effects|damage and effects> [of/from <źródło>] done to <T> [by <źródło>] */
    if((m=s.match(/^Prevent all (damage from and effects|damage and effects|damage|effects)(.*?) done to (.+)$/i))){
      const what=/and effects/i.test(m[1])?"damage+effects":/^damage/i.test(m[1])?"damage":"effects"; let tail=m[3], srcTxt=m[2].trim(); let dmgGe=null;
      const gm=tail.match(/^(.*?) if that damage is (\d+) or more$/i); if(gm){ tail=gm[1]; dmgGe=+gm[2]; }
      const bm=tail.match(/^(.+?) by (.+)$/i); let tt=tail; if(bm){ tt=bm[1]; srcTxt=(srcTxt+" "+bm[2]).trim(); }
      const t=rTarget(tt,DO()); const src=rSource(srcTxt,what); const r=mk("prevent",what,t,src); if(dmgGe!=null) r.dmgGe=dmgGe; return r; }
    /* 3) <T> take(s) N less damage from attacks [from <opponent's …>] */
    if((m=s.match(/^(.+?) takes? (\d+) less damage from attacks(?: from (.+))?$/i))){
      const t=rTarget(m[1],DO()); const src=rSource("attacks from "+(m[3]||"your opponent's Pokémon"),"damage"); return mk("reduce","damage",t,src,{n:+m[2]}); }
    /* 4) <T> has/have no Retreat Cost */
    if((m=s.match(/^(.+?) (?:has|have) no Retreat Cost$/i)) && !/^(?:it|If)\b/i.test(m[1])){
      const t=rTarget(m[1],DO()); return mk("reduce","retreat_cost",t,null,{n:99}); }
    /* 5) Your opponent can't play any <Item|Stadium|Pokémon Tool|Supporter|ACE SPEC> cards from their hand */
    if((m=s.match(/^Your opponent can't play any ((?:Item|Stadium|Supporter|Pokémon Tool|ACE SPEC)(?: cards?)?(?:(?:,| or|, or) (?:any )?(?:Item|Stadium|Supporter|Pokémon Tool|ACE SPEC)(?: cards?)?)*) from their hand$/i))){
      const ks=[]; for(const x of m[1].split(/,| or /)){ const y=x.trim().replace(/^any /i,"").replace(/ cards?$/i,""); if(/^Item$/i.test(y)) ks.push("Item"); else if(/^Stadium$/i.test(y)) ks.push("Stadium"); else if(/^Supporter$/i.test(y)) ks.push("Supporter"); else if(/^Pokémon Tool$/i.test(y)) ks.push("Tool"); else if(/^ACE SPEC$/i.test(y)) ks.push("ACE"); }
      return mk("cant","play_card",{zone:"any",owner:"opp",filt:[],guess:false,desc:"rywal (z ręki)"},null,{kinds:ks}); }
    /* 6) <T> can't be <Status> / can't be affected by any Special Conditions */
    if((m=s.match(/^(.+?) can't be (Asleep|Burned|Confused|Paralyzed|Poisoned)$/i))){ const t=rTarget(m[1],DO()); return mk("cant","status",t,null,{sts:[RF_ST[m[2].toLowerCase()]]}); }
    if((m=s.match(/^(.+?) can't be affected by any Special Conditions$/i))){ const t=rTarget(m[1],DO()); return mk("cant","status",t,null,{sts:["all"]}); }
    /* 7) <T> can't retreat / evolve / attack(use attacks) ; Your opponent can't attach Energy */
    if((m=s.match(/^(.+?) can't (retreat|evolve)$/i))&&!/^(?:This card|It)$/i.test(m[1])){ const t=rTarget(m[1],DO()); return mk("cant",m[2].toLowerCase(),t); }
    if((m=s.match(/^(.+?) can't (?:use attacks|attack)$/i))&&!/^(?:This card|It)$/i.test(m[1])){ const t=rTarget(m[1],DO()); return mk("cant","attack",t); }
    if((m=s.match(/^(?:Your opponent|Each of your opponent's Pokémon) can't attach (?:any )?Energy(?: cards?)?(?: from their hand)?(?: to (?:their|your opponent's) Pokémon)?$/i))) return mk("cant","energy_attach",{zone:"any",owner:"opp",filt:[],guess:false,desc:"rywal"});
    /* 8) Attacks used by <X> do N more/less damage to your opponent's Active Pokémon [<filtr>] ; Attacks used by your opponent's Active Pokémon do N less damage */
    if((m=s.match(/^Attacks used by your opponent's Active Pokémon do (\d+) less damage$/i))){ return mk("reduce","damage",{zone:"any",owner:"self",filt:[],guess:false,desc:"moje Pokémony"},{kinds:["attack_damage"],owner:"opp_of_target",filt:[],zone:"active",guess:false,desc:"Aktywny rywala"},{n:+m[1]}); }
    if((m=s.match(/^Attacks used by (this Pokémon|your .+?) do (\d+) more damage to your opponent's Active Pokémon(?: (ex|that has an Ability))?$/i))){
      const sel=/^this Pokémon$/i.test(m[1]); const sf=sel?{filt:[],zone:"any",residue:""}:rFilt(" "+m[1].replace(/^your /i,"")+" "); const tf=m[3]?(/^ex$/i.test(m[3])?["ex"]:["hasAbility"]):[];
      return mk("increase","damage",{zone:"active",owner:"opp",filt:tf,guess:false,desc:"Aktywny rywala"+(m[3]?" "+m[3]:"")},{kinds:["attack_damage"],owner:"opp_of_target",filt:sf.filt,self:sel,zone:"any",guess:!!sf.residue,desc:m[1]},{n:+m[2]}); }
    return null; }
  function ruleParse(s){
    if(!RF.on) return null; const r=ruleOne(s); if(!r) return null;
    const guess=!!(r.target&&r.target.guess)||!!(r.source&&r.source.guess);
    const st=S("rule","rule",r); RF.stats.rule++; if(guess){ LOOSE(st); RF.stats.guess++; } else RF.stats.exact++;
    return [st]; }
/* flow-4f-ir-end */
;/* flow-4g2-gram.js – CardFlow 4G-2: gramatyka slotów IR v1.1. Jeden moduł parsera fraz (filtr „co”, strefa/cel „skąd/dokąd”, warunek, zdanie-klauzula),
   używany przez wszystkie szablony zdań dekompilatora ORAZ przez migrację v1→v1.1. Wynik: p.slots = {verb, what{kind,sub,ptype,stage,tags,name,count,upto,…}, from{zone,owner}, to{zone,owner,how}, target, source, cond, reveal}.
   FG.up(st) – dopisuje sloty do bloku {op,p} (idempotentnie), zwraca true gdy wszystkie frazy rozpoznane (blok NIE jest luźny). Pola dawne (v1) zostają bez zmian – czyta je silnik 4C. */
(function(root){
const NW={a:1,an:1,one:1,another:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,all:99,each:99};
const nu=w=>{ w=String(w==null?"":w).toLowerCase().trim(); return /^\d+$/.test(w)?+w:(NW[w]!=null?NW[w]:w); };
const sp=s=>" "+String(s||"").replace(/\s+/g," ").trim()+" ";
const clean=s=>String(s||"").replace(/\s+/g," ").replace(/[.,]+$/,"").trim();
const TYS={Grass:"G",Fire:"R",Water:"W",Lightning:"L",Psychic:"P",Fighting:"F",Darkness:"D",Metal:"M",Dragon:"N",Colorless:"C"};
const QTY="\\d+|an?|one|two|three|four|five|six|seven|eight|another";
/* ---- ilość na początku frazy ---- */
function cnt(txt){ let s=clean(txt), m, n=1, upto=false, any=false, ex=true;
  if((m=s.match(/^up to (\d+|an?|one|two|three|four|five|six|seven|eight)\b\s*/i))){ upto=true; n=nu(m[1]); s=s.slice(m[0].length); }
  else if((m=s.match(/^(any number of|any amount of)\b\s*/i))){ upto=true; n=99; any=true; s=s.slice(m[0].length); }
  else if((m=s.match(/^(all|each)\b\s*(?:of )?/i))){ n=99; s=s.slice(m[0].length); }
  else if((m=s.match(/^the other\b\s*/i))){ n=1; s=s.slice(m[0].length); ex="other"; }
  else if((m=s.match(new RegExp("^("+QTY+")\\b\\s*(?:of )?","i")))){ n=nu(m[1]); s=s.slice(m[0].length); }
  else ex=false;
  return {n,upto,s,ex}; }
/* ---- „co”: karta / Energia / Pokémon / znacznik z filtrem ---- */
function what(txt){ const q=cnt(txt); let s=sp(q.s.replace(/\bcards?\b/gi," ").replace(/\b(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Dragon|Colorless)\b(?! Energy attached)/g,x=>"{"+TYS[x]+"}")); const w={}; if(q.ex===true) w.count=q.n; if(q.upto) w.upto=true; if(q.ex==="other") w.ref="other"; let m;
  const take=(re,fn)=>{ const mm=s.match(re); if(!mm) return false; fn(mm); s=s.replace(re," "); return true; };
  const tags=[], ptype=[];
  if(/^ (?:them|those|it|that|the other|1 of them|\d+ of them) $/i.test(s)||/^ (?:it|them|those|that) $/i.test(s)) return {w:{ref:"sel",count:q.n,upto:q.upto},res:""};
    take(/ you find there /i,()=>{ w.found=true; });
  take(/ (?:that )?(?:don't|doesn't|do not) have a Rule Box /i,()=>{ w.norb=true; });
  take(/ (?:with|that has|that have) (\d+) HP or less /i,m=>{ w.hpLe=+m[1]; });
  take(/ (?:with|that has|that have) (\d+) or more Energy attached /i,m=>{ w.energyGe=+m[1]; });
  take(/ (?:that )?(?:has|have) any damage counters on (?:it|them) /i,()=>{ w.hurt=true; });
  take(/ (?:that )?(?:has|have) any (\{[A-Z]\}|Special|Team Rocket's) Energy attached /i,m=>{ w.hasEnergy=m[1]; });
  take(/ (?:that )?(?:has|have) any Energy attached /i,()=>{ w.hasEnergy="any"; });
  take(/ (?:that )?(?:has|have) an? Pokémon Tool attached /i,()=>{ w.hasTool=true; });
  take(/ that (?:has|have) (?:the )?(.+?) Abilit(?:y|ies) /i,m=>{ w.ability=m[1]==="an"?"any":m[1]; });
  take(/ that (?:has|have) an? Abilit(?:y|ies) /i,()=>{ w.ability="any"; });
  take(/ (?:that )?evolves? from (this Pokémon|[A-Z][\w'’ -]*?) /i,m=>{ w.evolvesFrom=m[1]; });
  take(/ (?:that )?has "([^"]+)" in (?:its|their) name /i,m=>{ w.nameHas=m[1]; });
  take(/ in its name /i,()=>{});
  take(/ in play /i,()=>{ w.inPlay=true; });
  take(/ attached to (?:this Pokémon|it|that Pokémon) /i,()=>{ w.attachedTo="self"; });
  take(/ you discarded in this way /i,()=>{ w.ref="discarded"; });
  take(/ (?:your opponent|you) (?:has|have) taken /i,()=>{ w.taken=true; });
  if(take(/ Benched /i,()=>{ w.pos="bench"; })){} if(take(/ Active /i,()=>{ w.pos="active"; })){}
  take(/ Pokémon Tools? /i,()=>{ w.kind="trainer"; w.sub="Tool"; });
  take(/ Stadiums? /i,()=>{ w.kind="trainer"; w.sub="Stadium"; });
  take(/ Supporters? /i,()=>{ w.kind="trainer"; w.sub="Supporter"; });
  take(/ Items? /i,()=>{ w.kind="trainer"; w.sub="Item"; });
  take(/ ACE SPEC /i,()=>{ tags.push("ACE SPEC"); });
  take(/ Trainers? /i,()=>{ w.kind="trainer"; });
  take(/ damage counters? /i,()=>{ w.kind="counter"; });
  take(/ Special Energy /i,()=>{ w.kind="energy"; w.sub="special"; });
  take(/ Basic (?:non-)?(\{[A-Z]\}) Energy /i,m=>{ w.kind="energy"; w.sub="basic"; ptype.push(m[1].replace(/[{}]/g,"")); });
  take(/ Basic Energy /i,()=>{ w.kind="energy"; w.sub="basic"; });
  take(/ Energy /i,()=>{ w.kind="energy"; });
  take(/ Mega Evolution /i,()=>{ tags.push("Mega"); });
  take(/ Tera /i,()=>{ tags.push("Tera"); }); take(/ Ancient /i,()=>{ tags.push("Ancient"); }); take(/ Future /i,()=>{ tags.push("Future"); });
  take(/ Pokémon ex /i,()=>{ w.kind="pokemon"; tags.push("ex"); });
  take(/ Pokémon V /i,()=>{ w.kind="pokemon"; tags.push("V"); });
  take(/ Pokémon /i,()=>{ w.kind="pokemon"; });
  take(/ Stage 1 /i,()=>{ w.stage="Stage 1"; }); take(/ Stage 2 /i,()=>{ w.stage="Stage 2"; });
  take(/ Basic /i,()=>{ w.stage="Basic"; }); take(/ Evolution /i,()=>{ w.stage="Evolution"; });
  take(/ non-(\{[A-Z]\}) /i,m=>{ w.ptypeNot=m[1].replace(/[{}]/g,""); });
  while((m=s.match(/ (\{[A-Z]\})(?: or | and | )?/))){ ptype.push(m[1].replace(/[{}]/g,"")); s=s.replace(m[0]," "); }
  take(/ ((?:Team Rocket|[A-Z][\w-]*)(?: [A-Z][\w-]*)*)(?:'s|’s) /,m=>{ w.name=m[1]+"'s"; });
  take(/ ex /i,()=>{ tags.push("ex"); }); take(/ V /,()=>{ tags.push("V"); });
  take(/ of different types /i,()=>{ w.differentTypes=true; }); take(/ this /i,()=>{ w.ref="this_card"; });
  { const rr=clean(s.replace(/ (?:of|the|any|other|that|a|an|in|and|or|card|cards|Pokémon|them|it|there|those) /gi," ")); if(/^[A-Z][\w'’&.-]*(?: [A-Z&][\w'’&.-]*)*$/.test(rr)&&!w.name){ w.name=rr; s=" "; if(!w.kind) w.kind="card"; } }
  if(tags.length) w.tags=tags; if(ptype.length) w.ptype=ptype;
  if(!w.kind&&(w.stage||w.tags||w.ptype)) w.kind="pokemon";
  s=s.replace(/ (?:of|the|any|other|that|a|an|in|and|or|card|cards|Pokémon|them|it|there|those) /gi," ").replace(/ (?:of|the|any|other|that|a|an|and|or) /gi," ");
  if(!w.kind&&!clean(s)&&/^\s*$/.test(s)) w.kind=w.kind||"card";
  return {w,res:clean(s)}; }
/* lista alternatyw / wszystkich: „A or B”, „A, B, and C” */
function whatList(txt){ let s=clean(txt); const mode=/,? (?:and|or) /.test(s)||/ or /.test(s)||s.includes(", ")?(/ or /.test(s)&&!/ and /.test(s)?"or":"each"):null;
  if(!mode) return null; const parts=s.split(/\s*,\s*(?:and |or )?|\s+(?:and|or)\s+(?=(?:up to )?(?:\d+|an?|one|two|three|any|\{|Basic|Stage|Evolution|Pokémon|Energy|Item|Supporter|Stadium))/i).filter(Boolean);
  if(parts.length<2) return null; const L=[]; for(const p of parts){ const r=what(p); if(r.res) return null; L.push(r.w); } return {mode,list:L}; }
function W(txt){ let mm; if(/^this Pokémon and all attached cards$/i.test(clean(txt))) return {kind:"pokemon",ref:"this",withAttached:true};
  if((mm=clean(txt).match(/^up to (\d+) in any combination of (.+?) and (.+)$/i))){ const a=what(mm[2]), b=what(mm[3]); if(!a.res&&!b.res) return {kind:"multi",mode:"combination",count:+mm[1],upto:true,list:[a.w,b.w]}; }
  if((mm=clean(txt).match(/^in any combination of (.+?) and (.+)$/i))){ const a=what(mm[1]), b=what(mm[2]); if(!a.res&&!b.res) return {kind:"multi",mode:"combination",list:[a.w,b.w]}; }
  const r=what(txt); if(!r.res&&(r.w.kind||r.w.ref)) return r.w; const L=whatList(txt); if(L){ return {kind:"multi",mode:L.mode,list:L.list}; } return null; }
/* ---- strefy i cele ---- */
const ZN={"hand":"hand","discard pile":"discard","deck":"deck","Prize cards":"prizes","Bench":"bench","Active Spot":"active"};
function zone1(txt){ let s=clean(txt), m; const own=/\b(?:their|your opponent's)\b/i.test(s)?"opp":"self";
  if((m=s.match(/^(?:your|their|your opponent's) (hand|discard pile|deck)$/i))) return {zone:ZN[m[1].toLowerCase()],owner:own};
  if((m=s.match(/^the (top|bottom) (?:(\d+) cards? )?of (?:your|their|your opponent's) deck$/i))) return {zone:"deck_"+m[1].toLowerCase(),owner:own,n:m[2]?+m[2]:undefined};
  if((m=s.match(/^(?:your|their) Prize cards$/i))) return {zone:"prizes",owner:own};
  return null; }
function mon(txt){ let s=clean(txt), m; const T={zone:"mon",owner:"self"};
  if(/^(?:this Pokémon|it|itself|that Pokémon|this card|the Pokémon this card is attached to)$/i.test(s)) return {zone:"mon",owner:"self",ref:"this"};
  if(/^the Attacking Pokémon$/i.test(s)) return {zone:"mon",owner:"opp",ref:"attacker"};
  if(/^(?:the Defending Pokémon|the new Active Pokémon|the Pokémon that was switched in)$/i.test(s)) return {zone:"mon",owner:"opp",pos:"active",ref:/new Active/i.test(s)?"new_active":"defending"};
  if(/^(?:that Pokémon|the chosen Pokémon)$/i.test(s)) return {zone:"mon",owner:"self",ref:"chosen"};
  if(/\(both yours and your opponent's\)/i.test(s)){ T.owner="both"; s=clean(s.replace(/\(both yours and your opponent's\)/i,"")); }
  if(/ in any way you like$/i.test(s)){ T.how="spread"; s=clean(s.replace(/ in any way you like$/i,"")); }
  if(/^another\b/i.test(s)) T.other=true; const q=cnt(s); if(q.ex===true) T.n=q.n; if(q.upto) T.upto=true; s=q.s;
  if((m=s.match(/^(?:another )?of (?:your|their) (.*)$/i))){ T.owner="self"; s="your "+m[1]; }
  if(/^(?:your opponent's|their) /i.test(s)){ T.owner=T.owner==="both"?"both":"opp"; s=s.replace(/^(?:your opponent's|their) /i,""); }
  else if(/^your /i.test(s)){ s=s.replace(/^your /i,""); }
  else if(/^(?:Pokémon|Benched|Active)/i.test(s)&&T.owner==="self"&&!/^(?:Pokémon|Benched|Active)\b/.test("x")){}
  if(/^other /i.test(s)){ T.other=true; s=s.replace(/^other /i,""); }
  const alts=s.split(/ or (?=(?:Benched |Active )?Pokémon)/); const L=[]; for(const a of alts){ const r=what(a||"Pokémon"); if(r.res) return null; const f=r.w; delete f.count; delete f.upto; L.push(f); }
  const f0=L[0]; if(f0&&f0.pos){ T.pos=f0.pos; } if(L.length>1) T.alts=L.map(x=>{ const y=Object.assign({},x); return y; }); else if(f0){ const y=Object.assign({},f0); delete y.pos; if(Object.keys(y).length&&!(Object.keys(y).length===1&&y.kind==="pokemon")) T.filt=y; }
  if(L.length>1&&T.pos) {}
  if(f0&&f0.kind&&f0.kind!=="pokemon") return null;
  return T; }
const mon0=mon;
/* ---- cel z ogonem: „… for each X”, „…, and it recovers …” ---- */
function target(txt){ let s=clean(txt), m, extra={};
  if((m=s.match(/^(.*?)(?: for each (.+))$/i))){ s=m[1]; const e=each(m[2]); if(!e) return null; extra.each=e; }
  if((m=s.match(/^(.*?),? and (?:it|they) recovers? from all Special Conditions$/i))){ s=m[1]; extra.recover=true; }
  if((m=s.match(/^(.*?)(?: that (?:has|have) (\d+) HP or less remaining)$/i))){ s=m[1]; extra.hpLeRemaining=+m[2]; }
  if((m=s.match(/^(.*?) that (?:has|have) (\d+) or more Energy attached$/i))){ s=m[1]; extra.energyGe=+m[2]; }
  if((m=s.match(/^(.*?) that (?:has|have) any damage counters on (?:it|them)$/i))){ s=m[1]; extra.hurt=true; }
  if((m=s.match(/^(.*?) that (?:doesn't|don't) have a Rule Box$/i))){ s=m[1]; extra.norb=true; }
  if((m=s.match(/^(.*?) after attacking$/i))){ s=m[1]; extra.timing="after_attack"; }
  const t=mon(s); if(!t) return null; Object.assign(t,extra); return t; }
/* ---- „za każdy …” (damage_per.each i pokrewne): licznik = co + gdzie ---- */
function each(txt){ let s=clean(txt).replace(/^(?:of |another )/i,""), m;
  if(/^heads$/i.test(s)) return {what:{kind:"coin",sub:"heads"}};
  if((m=s.match(/^damage counters? on (.+)$/i))){ const t=mon(m[1]); if(t) return {what:{kind:"counter"},on:t}; }
  if((m=s.match(/^(.*?)Energy attached to (.+)$/i))){ let ws=clean(m[1])+" Energy"; const r=what(ws); const t=/^both Active Pokémon$/i.test(clean(m[2]))?{zone:"mon",owner:"both",pos:"active"}:mon(m[2]); if(t&&!r.res) return {what:r.w,on:t}; }
  if((m=s.match(/^(\{[A-Z]\}) Energy and (?:each )?(\{[A-Z]\}) Energy attached to (.+)$/i))){ const t=mon(m[3]); if(t) return {what:{kind:"energy",ptype:[m[1][1],m[2][1]]},on:t}; }
  if((m=s.match(/^(\{[A-Z]\}) in (.+?)'s Retreat Cost$/i))){ const t=mon(m[2]); if(t) return {what:{kind:"retreat_cost"},on:t}; }
  if(/^(?:Prize card|prize card) (?:your opponent|you) (?:has|have) taken$/i.test(s)) return {what:{kind:"prize"},on:{zone:"prizes",owner:/opponent/i.test(s)?"opp":"self",taken:true}};
  if(/^card you discarded in this way$/i.test(s)) return {what:{kind:"card",ref:"discarded"}};
  if(/^card in (your|your opponent's|their) hand$/i.test(s)) return {what:{kind:"card"},from:{zone:"hand",owner:/opponent|their/i.test(s)?"opp":"self"}};
  if((m=s.match(/^(.+?) (?:in|on) (your|your opponent's|their) (discard pile|hand|deck)$/i))){ const r=what(m[1]); if(!r.res) return {what:r.w,from:{zone:ZN[m[3].toLowerCase()],owner:/opponent|their/i.test(m[2])?"opp":"self"}}; }
  if((m=s.match(/^(.+?) in play(?: \(both yours and your opponent's\))?$/i))||(m=s.match(/^(.+)$/))){ const t=mon(/^Pokémon|^Benched|^Active|^your|^opp|^[A-Z{]/.test(m[1])?(/^(?:Benched|Active|Pokémon)/.test(m[1])?"your "+m[1]:m[1]):m[1]); if(t&&(!/^[a-z]/.test(m[1])||/^(?:of )/.test(txt))){ if(/\(both yours/i.test(s)) t.owner="both"; return {what:{kind:"pokemon"},on:t}; } }
  return null; }
/* ---- warunek ---- */
function cond(txt){ let s=clean(txt), m; const subj=x=>/^you$/i.test(x)?"self":/^(?:your opponent|they)$/i.test(x)?"opp":null;
  if((m=s.match(/^(?:any of )?your (.+?) (?:was|were) Knocked Out(?: by damage from an attack)?(?: during your opponent's last turn)?$/i))&&/last turn/.test(s)){ const t=m[1]==="Pokémon"?null:what(m[1]); return {k:"ko_last_turn",who:"self",by:/by damage/.test(s)?"attack_damage":"any",filt:t&&!t.res?t.w:undefined}; }
  if(/^this Pokémon would be Knocked Out by damage from an attack$/i.test(s)) return {k:"self_would_ko",by:"attack_damage"};
  if((m=s.match(/^this Pokémon (?:has|have) (at least )?(\d+) (or more )?(extra )?(\{[A-Z]\} |Team Rocket's |Special |Basic )?Energy attached$/i))) return {k:"energy_ge",on:"this",n:+m[2],extra:!!m[4],ptype:m[5]?clean(m[5]):undefined};
  if((m=s.match(/^this Pokémon has (?:any )?(\d+ or more )?damage counters on it$/i))) return {k:"damage_ge",on:"this",n:m[1]?parseInt(m[1]):1};
  if((m=s.match(/^this Pokémon has any (Team Rocket's|\{[A-Z]\}|Special) Energy attached$/i))) return {k:"has_energy",on:"this",what:{kind:"energy",ptype:[m[1]]}};
  if((m=s.match(/^(?:this Pokémon|your Active Pokémon) has the (.+?) Ability$/i))) return {k:"has_ability",on:/this/i.test(s)?"this":"active",name:m[1]};
  if(/^this Pokémon moved from your Bench to the Active Spot this turn$/i.test(s)) return {k:"moved_to_active",on:"this",turn:"this"};
  if((m=s.match(/^you (attached Energy to a Pokémon|healed any damage|discarded .+?|drew any cards|put .+?) in this way$/i))) return {k:"did_in_this_way",what:m[1]};
  if((m=s.match(/^(your opponent's|your) (Active) Pokémon is an? (.+?)(?: Pokémon)?$/i))){ const r=what(m[3]+" Pokémon"); if(!r.res) return {k:"is",on:{zone:"mon",owner:/opponent/.test(m[1])?"opp":"self",pos:"active"},filt:r.w}; }
  if((m=s.match(/^you (don't have|have) (?:any )?(.+?) (?:in|on) (your (?:discard pile|Bench|hand|deck)|play)$/i))){ const neg=/don't/.test(m[1]); let ws=m[2]; let n=1,cmp="ge"; const q=ws.match(/^(\d+) or (more|fewer) (.+)$/i); if(q){ n=+q[1]; cmp=q[2]==="more"?"ge":"le"; ws=q[3]; }
    const z=/discard/.test(m[3])?"discard":/Bench/.test(m[3])?"bench":/hand/.test(m[3])?"hand":/deck/.test(m[3])?"deck":"in_play";
    let w=null; const nm=ws.match(/^([A-Z][\w' -]*?)(?: and ([A-Z][\w' -]*))?$/); const r=what(ws.replace(/ that have the (.+?) Ability$/i,"")); const ab=ws.match(/that have the (.+?) Ability$/i);
    if(!r.res&&r.w.kind) { w=r.w; if(ab) w.ability=ab[1]; } else if(/^[A-Z][\w' -]*$/.test(ws)&&!/\bPokémon\b/.test(ws)) w={kind:"pokemon",name:ws}; else return null;
    return {k:"has",who:"self",neg,what:w,zone:z,cmp,n}; }
  if((m=s.match(/^you have (\d+|a|an|any) (.+?) (in play|on your Bench)$/i))){ const r=what(m[2]); if(!r.res) return {k:"has",who:"self",what:r.w,zone:/Bench/.test(m[3])?"bench":"in_play",cmp:"ge",n:nu(m[1])==="any"?1:nu(m[1])}; }
  if((m=s.match(/^there are (\d+) or (fewer|more) cards in your (deck|discard pile)$/i))) return {k:"cards_in",zone:ZN[m[3]],cmp:m[2]==="more"?"ge":"le",n:+m[1]};
  if((m=s.match(/^([A-Z][\w' ]+?) and ([A-Z][\w' ]+?) are on your Bench$/))) return {k:"has_all",names:[m[1],m[2]],zone:"bench"};
  if((m=s.match(/^you (?:have|control) ([A-Z][\w' -]+?) in play$/))) return {k:"has",who:"self",what:{kind:"pokemon",name:m[1]},zone:"in_play",cmp:"ge",n:1};
  if((m=s.match(/^you don't have ([A-Z][\w' -]+?) on your Bench$/))) return {k:"has",who:"self",neg:true,what:{kind:"pokemon",name:m[1]},zone:"bench",cmp:"ge",n:1};
  if((m=s.match(/^your (Active \{[A-Z]\} Pokémon) is damaged by an attack from your opponent's Pokémon$/i))) return {k:"damaged_by_attack",on:"my_active",ptype:m[1].match(/\{([A-Z])\}/)[1]};
  if(/^this Pokémon is in your hand, and if you have any (.+?) in play$/i.test(s)){ m=s.match(/any (.+?) in play$/i); const r=what(m[1]); if(!r.res) return {k:"all",list:[{k:"self_in_hand"},{k:"has",who:"self",what:r.w,zone:"in_play",cmp:"ge",n:1}]}; }
  if((m=s.match(/^your Benched Pokémon have any damage counters on them$/i))) return {k:"damage_ge",on:"my_bench",n:1};
  if((m=s.match(/^your opponent has (\d+) or fewer Prize cards remaining$/i))) return {k:"opp_prizes_le",n:+m[1]};
  if(/^you have more Prize cards remaining than your opponent$/i.test(s)) return {k:"prizes_more"};
  if((m=s.match(/^this Pokémon has no (damage counters on it|Energy attached)$/i))) return /damage/.test(m[1])?{k:"damage_ge",on:"this",n:0,cmp:"eq"}:{k:"energy_ge",on:"this",n:0,cmp:"eq"};
  if(/^this Pokémon has any Energy attached$/i.test(s)) return {k:"energy_ge",on:"this",n:1};
  if(/^this Pokémon has an? Pokémon Tool attached$/i.test(s)) return {k:"has_tool",on:"this"};
  if((m=s.match(/^your opponent's Active Pokémon (?:isn't|is not) (Asleep|Burned|Confused|Paralyzed|Poisoned)$/i))) return {k:"status",on:{zone:"mon",owner:"opp",pos:"active"},s:m[1].toLowerCase(),neg:true};
  if(/^your opponent's Active Pokémon is affected by a Special Condition$/i.test(s)) return {k:"status",on:{zone:"mon",owner:"opp",pos:"active"},s:"any"};
  if(/^your opponent's Active Pokémon has no Retreat Cost$/i.test(s)) return {k:"retreat_cost_eq",on:{zone:"mon",owner:"opp",pos:"active"},n:0};
  if((m=s.match(/^your opponent's Active Pokémon has (\{[A-Z]\}) Resistance$/i))) return {k:"resistance",on:{zone:"mon",owner:"opp",pos:"active"},ptype:m[1][1]};
  if((m=s.match(/^you (don't have|have) exactly (\d+) cards in your hand$/i))) return {k:"hand_size",cmp:"eq",n:+m[2],neg:/don't/.test(m[1])};
  if((m=s.match(/^you have at least (\d+) (\{[A-Z]\}) Energy in play$/i))) return {k:"energy_in_play_ge",n:+m[1],ptype:m[2][1]};
  if((m=s.match(/^your opponent has any (.+?) in play$/i))){ const r=what(m[1]); if(!r.res) return {k:"has",who:"opp",what:r.w,zone:"in_play",cmp:"ge",n:1}; }
  if((m=s.match(/^you played (.+?) from your hand (?:this|during this) turn$/i))) return {k:"played_this_turn",name:m[1]};
  if((m=s.match(/^this Pokémon used (.+?) during your last turn$/i))) return {k:"used_last_turn",on:"this",name:m[1]};
  if((m=s.match(/^this Pokémon evolved from (.+?) during this turn$/i))) return {k:"evolved_this_turn",on:"this",from:m[1]};
  if((m=s.match(/^(?:you have )?at least (\d+) of them are heads$/i))||(m=s.match(/^at least (\d+) of them are heads$/i))) return {k:"heads_ge",n:+m[1]};
  if((m=s.match(/^([A-Z][\w' -]+?) is on your Bench$/))) return {k:"has",who:"self",what:{kind:"pokemon",name:m[1]},zone:"bench",cmp:"ge",n:1};
  if(/^(?:you can't|you do|you can't discard \d+ cards in this way|you do, during this turn)$/i.test(s)) return {k:"did_in_this_way",what:/can't/.test(s)?"not":"yes"};
  if((m=s.match(/^your opponent has exactly (\d+) Prize cards remaining$/i))) return {k:"opp_prizes_eq",n:+m[1]};
  if(/^it is the last card in your hand$/i.test(s)) return {k:"hand_last_card"};
  if((m=s.match(/^you discard (?:a|an|\d+) (.+?) from your hand$/i))){ const r=what(m[1]); if(!r.res) return {k:"cost_discard",what:r.w,from:{zone:"hand",owner:"self"}}; }
  if(/^this card is discarded by an effect of an attack used by the Pokémon this card is attached to$/i.test(s)) return {k:"discarded_by_own_attack"};
  if((m=s.match(/^attach_to:(.+)$/))){ const t=mon(m[1].replace(/^an? /,"your ")); if(t) return {k:"attach_only_to",to:t}; }
  if((m=s.match(/^(?:any of )?your (Team Rocket's Pokémon) (?:was|were) Knocked Out during your opponent's last turn$/i))) return {k:"ko_last_turn",who:"self",by:"any",filt:{kind:"pokemon",name:"Team Rocket's"}};
  return null; }
/* ---- zdanie-klauzula (next_turn_effect, prevent, opp_chooses…) ---- */
function clause(txt){ let s=clean(txt), m;
  if((m=s.match(/^prevent all (damage|effects?)(?: of attacks)? done to (this Pokémon|[^,]+?)(?: by (?:attacks from )?(.+))?$/i))){ const t=mon(m[2]); if(!t) return null; const sr=m[3]?what(m[3]):null; if(sr&&sr.res) return null; return {verb:"prevent",what:m[1].toLowerCase(),target:t,source:{kind:"attack",filt:sr?sr.w:undefined}}; }
  if((m=s.match(/^Prevent all effects of attacks used by your opponent's Pokémon done to (.+)$/i))){ const r=what(m[1].replace(/^the /i,"").replace(/ this card is attached to$/i,"")); if(r.res) return null; return {verb:"prevent",what:"effects",target:{zone:"mon",owner:"self",ref:"this",filt:r.w.kind==="pokemon"&&Object.keys(r.w).length<=3?undefined:r.w},source:{kind:"attack",owner:"opp"}}; }
  if((m=s.match(/^(the Defending Pokémon|that Pokémon|they|your opponent) can't (play any (.+?) cards? from (?:their|your) hand|use (?:attacks|that attack)|retreat|attack)$/i))){ const who=/opponent|they/i.test(m[1])?"opp":"defending"; if(m[3]){ const r=what(m[3]); if(!r.res) return {verb:"cant",what:{act:"play",filt:r.w,from:{zone:"hand",owner:"opp"}},who}; return null; } return {verb:"cant",what:{act:/retreat/.test(m[2])?"retreat":/that attack/.test(m[2])?"use_same_attack":"attack"},who}; }
  if((m=s.match(/^this Pokémon's (.+?) attack does (\d+) more damage(?: \(before applying Weakness and Resistance\))?$/i))) return {verb:"damage_plus",n:+m[2],what:{attack:m[1]},target:{zone:"mon",owner:"self",ref:"this"}};
  if((m=s.match(/^(\d+|an?|any number of) cards? from their hand and shuffles those cards into their deck$/i))||(m=s.match(/^(\d+) cards from their hand and shuffles those cards into their deck$/i))) return {verb:"move",what:{kind:"card",count:nu(m[1])},from:{zone:"hand",owner:"opp"},to:{zone:"deck",owner:"opp",how:"shuffle"},who:"opp"};
  if((m=s.match(/^that Pokémon can't use that attack$/i))) return {verb:"cant",what:{act:"use_same_attack"},who:"defending"};
  return null; }
/* ---- czasownik wg bloku ---- */
function zoneAny(s){ s=clean(s); const z=zone1(s); if(z) return z; const m=s.match(/^(hand|deck|discard pile)$/i); if(m) return {zone:ZN[m[1].toLowerCase()],owner:"self"}; return mon(s); }
const CODE={self:{zone:"mon",owner:"self",ref:"this"},opp_active:{zone:"mon",owner:"opp",pos:"active"},my_active:{zone:"mon",owner:"self",pos:"active"},attacker:{zone:"mon",owner:"opp",ref:"attacker"},"my_bench:1":{zone:"mon",owner:"self",pos:"bench",n:1},"my_bench:all":{zone:"mon",owner:"self",pos:"bench",n:99},"opp_bench:1":{zone:"mon",owner:"opp",pos:"bench",n:1},"opp_bench:2":{zone:"mon",owner:"opp",pos:"bench",n:2},"opp_bench:all":{zone:"mon",owner:"opp",pos:"bench",n:99},"opp_bench:spread":{zone:"mon",owner:"opp",pos:"bench",how:"spread"},"my_any:1":{zone:"mon",owner:"self",n:1},my_all:{zone:"mon",owner:"self",n:99},"opp_any:1":{zone:"mon",owner:"opp",n:1},opp_all:{zone:"mon",owner:"opp",n:99},"my_any:1:hurt":{zone:"mon",owner:"self",n:1,filt:{hurt:true}},"my_bench:1:hurt":{zone:"mon",owner:"self",pos:"bench",n:1,filt:{hurt:true}},"my_any:1:evo":{zone:"mon",owner:"self",n:1,filt:{stage:"Evolution"}},"my_all:hurt":{zone:"mon",owner:"self",n:99,filt:{hurt:true}},"my_bench:2":{zone:"mon",owner:"self",pos:"bench",n:2}};
const tg=v=>{ v=String(v==null?"":v); if(CODE[v]) return Object.assign({},CODE[v]); return target(v); };
const LEG={basicP:{kind:"pokemon",stage:"Basic"},pokemon:{kind:"pokemon"},basicE:{kind:"energy",sub:"basic"},energy:{kind:"energy"},supporter:{kind:"trainer",sub:"Supporter"},item:{kind:"trainer",sub:"Item"},tool:{kind:"trainer",sub:"Tool"},stadium:{kind:"trainer",sub:"Stadium"},trainer:{kind:"trainer"},evo:{kind:"pokemon",stage:"Evolution"},"stage 1":{kind:"pokemon",stage:"Stage 1"},"stage 2":{kind:"pokemon",stage:"Stage 2"},pokemonEx:{kind:"pokemon",tags:["ex"]},specialE:{kind:"energy",sub:"special"},tera:{kind:"pokemon",tags:["Tera"]},any:{kind:"card"}};
function legacyFilter(f){ const m=String(f).match(/^(\w+(?: \d)?)(?::([A-Z]))?$/); if(m&&LEG[m[1]]){ const w=Object.assign({},LEG[m[1]]); if(m[2]) w.ptype=[m[2]]; return w; } return null; }
function evFrom(f){ const m=String(f).match(/^evolves_from:(.+)$/); return m?{kind:"pokemon",evolvesFrom:m[1]}:null; }
function up(st){ if(!st) return false; const q=st.p||st.params; if(!q) return false; if(q.slots) return true; const op=st.op; let S=null, m;
  const fin=x=>{ if(x){ q.slots=x; return true; } return false; };
  const wh=(txt)=>{ const t=clean(txt); let from=null, w; if((m=t.match(/^(.+?) (?:from|in) (your hand|your discard pile|your deck|their hand|their discard pile)$/i))){ from=zone1(m[2]); w=W(m[1]); } else if((m=t.match(/^(.+?) attached to (.+)$/i))){ w=W(m[1]); const on=mon(m[2]); if(w&&on){ w.attachedTo=on; } else w=null; } else w=W(t); return w?{w,from}:null; };
  switch(op){
  case "choose_cards": { const f=String(q.filter); let w=legacyFilter(f)||evFrom(f)||W(f.replace(/^\s*(?:up to )?(?:\d+|an?) /i,"")); if(!w) break; w=Object.assign({},w,{count:q.max,upto:(q.min||0)<q.max}); S={verb:"choose",what:w,from:{zone:q.zone||"deck",owner:q.who==="opp"?"opp":"self"}}; break; }
  case "move_card": { if(q.ref==="$sel"){ S={verb:"move",what:{ref:"sel"},to:zoneAny(q.to)||{zone:q.to,owner:"self"},reveal:!!q.reveal}; break; }
    const a=wh(q.what); if(!a) break; const from=q.from?(zoneAny(q.from)||(a.from)):a.from; if(q.from&&!from) break; let to=q.to?(zoneAny(q.to)||(/^(?:their other|another of your|1 of your Benched)/i.test(q.to)?target(q.to.replace(/^their other /i,"your opponent's other ")):null)):null; if(q.to&&!to) break;
    if(!q.to) break; let w=a.w; if(/^this Pokémon and all attached cards$/i.test(clean(q.what))) w={kind:"pokemon",ref:"this",withAttached:true};
    if(q.to&&/^(?:their other Pokémon)/i.test(q.to)) to=Object.assign({},mon("your opponent's other Pokémon in any way you like")||{},{how:"spread"});
    S={verb:"move",what:w,from:from||undefined,to}; break; }
  case "attach": { if(q.ref==="$sel"){ const t=tg(q.to); if(!t) break; S={verb:"attach",what:{ref:"sel"},to:t}; break; }
    let wt=String(q.what), toT=String(q.to);
    if(wt==="up"){ const mm=toT.match(/^(.+?) to (.+)$/i); if(!mm) break; wt="up to "+mm[1]; toT=mm[2]; }
    if(wt==="the other"){ wt="the other"; }
    const a=wh(wt); const t=tg(toT); if(!a||!t) break; S={verb:"attach",what:a.w,from:a.from||(a.w.found?{zone:"looked",owner:"self"}:undefined),to:t}; break; }
  case "discard_card": { const w=W(q.what); if(!w) break; S={verb:"discard",what:w,from:{zone:"in_play",owner:"any"}}; break; }
  case "discard_hand": S={verb:"discard",what:{kind:"card",count:q.n},from:{zone:"hand",owner:"self"}}; break;
  case "discard_energy": { let fr=String(q.from); let extra=null; if((m=fr.match(/^(this Pokémon), and this attack does (\d+) damage to (.+)$/i))){ fr=m[1]; const t=tg(m[3]); if(!t) break; extra={then:{verb:"damage",n:+m[2],target:t}}; }
      else if((m=fr.match(/^(this Pokémon) and have this attack do (\d+) more damage$/i))){ fr=m[1]; extra={then:{verb:"damage_plus",n:+m[2]}}; }
      else if((m=fr.match(/^(your hand) in order to use this Ability$/i))){ fr=m[1]; extra={cost:true}; }
      const z=zoneAny(fr); if(!z) break; const ty=String(q.type||"any"); const r=what((/Basic|Special/i.test(ty)?"":"")+ty.replace(/^any$/,"")+" Energy"); if(r.res) break; r.w.count=q.n; S=Object.assign({verb:"discard",what:r.w,from:z},extra||{}); break; }
  case "damage_per": { const e=each(String(q.each)); if(!e) break; S={verb:"damage_per",per:e}; break; }
  case "damage_to": case "heal": case "counters": { const t=target(String(q.target)); if(!t) break; S={verb:op==="damage_to"?"damage":op==="heal"?"heal":"counters",target:t}; break; }
  case "cond": { const c=cond(q.text); if(!c) break; S={verb:"cond",cond:c}; break; }
  case "only_if": { const c=cond(String(q.what)); if(!c) break; S={verb:"only_if",cond:c}; break; }
  case "choose_mon": { const wt=String(q.what); if((m=wt.match(/^(?:opponent's )?(.+?)'s attacks?(?: and use it as this attack)?$/i))||(m=wt.match(/^(opponent's Active (?:Tera )?Pokémon|opponent's Active Pokémon|Benched N's Pokémon)'s attacks(?: and use it as this attack)?$/i))){ const t=mon((/^opponent/.test(m[1])?"your ":"your ")+m[1].replace(/^opponent's/,"opponent's")); S={verb:"choose",what:{kind:"attack"},from:t||undefined,use:/use it/.test(wt)}; if(!t) S=null; break; }
      if((m=wt.match(/^(.+?) and attach a Basic Energy card from your discard pile to each of them$/i))){ const t=mon("your "+m[1]); if(t){ t.n=q.n; S={verb:"choose",what:t,then:{verb:"attach",what:{kind:"energy",sub:"basic",count:1},from:{zone:"discard",owner:"self"},to:{ref:"chosen_each"}}}; } break; }
      if((m=wt.match(/^opponent's Pokémon and quadruple the number of damage counters on each of them$/i))){ S={verb:"choose",what:{zone:"mon",owner:"opp",n:q.n},then:{verb:"counters_multiply",k:4}}; break; }
      const t=mon("your "+wt.replace(/^(?:opponent's) /i,"opponent's ")); const t2=/^opponent's/i.test(wt)?mon(wt.replace(/^opponent's/i,"your opponent's")):t; if(!t2) break; t2.n=q.n; S={verb:"choose",what:t2}; break; }
  case "lock": { const w=String(q.what); if(/^attack:/.test(w)){ S={verb:"lock",what:{attack:w.slice(7)},who:q.who}; break; } if((m=w.match(/^(?:attack|attacks|retreat|use (.+))$/i))) S={verb:"lock",what:{act:w.toLowerCase().replace(/^use .*/,"use")},who:q.who}; else if((m=w.match(/^(play any (.+?) cards? from (?:their|your) hand)$/i))){ const r=what(m[2]); if(!r.res) S={verb:"lock",what:{act:"play",filt:r.w},who:q.who}; } break; }
  case "next_turn_effect": case "prevent": case "opp_chooses": { const c=clause(q.text||""); if(c) S=c; break; }
  case "hp_bonus": case "damage_bonus": { const who=String(q.who||""); let t=null; if(!who) break; if(/^(?:the )?(?:Poisoned )?Pokémon this card is attached to$|^this Pokémon$/i.test(who)) t={zone:"mon",owner:"self",ref:"this",filt:/Poisoned/i.test(who)?{status:"poisoned"}:undefined}; else { const r=what(who.replace(/^Each /i,"").replace(/ in play(?: \(both yours and your opponent's\))?$/i,"")); if(!r.res) t={zone:"mon",owner:/both yours/.test(who)?"both":"self",filt:r.w}; }
      if(!t) break; if(op==="damage_bonus"&&q.extra&&!/^\(before applying Weakness and Resistance\)$/.test(q.extra)&&q.extra) break; S={verb:op==="hp_bonus"?"hp":"damage_plus",n:q.n,target:t,pre_wr:/before applying/.test(q.extra||"")||undefined}; break; }
  case "on_attach": { const t=mon("your "+String(q.to).replace(/^an? /,"")); if(t) S={verb:"on_attach",to:t}; break; }
  case "to_deck": { const t=String(q.text||""); if(/^Each player shuffles their hand into their deck$/i.test(t)) S={verb:"move",what:{kind:"card",count:99},from:{zone:"hand",owner:"both"},to:{zone:"deck",owner:"both",how:"shuffle"}}; break; }
  case "switch_self": { const w=String(q.with||""); if(/^Switch it with your Active Pokémon\.?$/i.test(w)) S={verb:"switch",target:{zone:"mon",ref:"this",owner:"self"},with:{zone:"mon",owner:"self",pos:"active"}}; break; }
  }
  return fin(S); }
root.FG={ver:"1.1",what:W,what1:what,zone:zoneAny,mon,target,each,cond,clause,up,cnt,tg,legacyFilter};
/* ---- migracja IR v1 → v1.1 (stare zapisane flow z serwera; approved i reszta pól zostają) ---- */
root.FG.migrate=function(F){ if(!F||typeof F!=="object") return F; if(F.schema==="cardflow/v1.1") return F; if(F.schema!=="cardflow/v1") return F;
  for(const e of F.effects||[]) for(const n of e.nodes||[]){ if(n.cat==="trigger"||n.slots) continue; const o={op:n.op,p:n.params||(n.params={})}; try{ root.FG.up(o); }catch(x){} }
  F.schema="cardflow/v1.1"; F.migrated="v1"; return F; };
})(typeof window!=="undefined"?window:globalThis);

/* flow-4g2-ir-start */
/* 4G-2: wspólny parser fraz (FG) podpięty pod dekompilator: po każdym rozpoznanym zdaniu sloty p.slots; blok jest „luźny” (~) tylko gdy fraza nie została rozpoznana.
   Blok `choice` {prompt, options:[{label,path:[id…]}]}: gałęzie wychodzą z portów opt0,opt1…, wspólny ogon z portu flow (jak „if”). */
const FG=window.FG;
function fgFix(L){ for(const x of L||[]){ if(x&&x.p&&!x.p.slots){ try{ if(FG.up(x)&&x.loose) delete x.loose; }catch(e){} } if(x){ fgFix(x.then); fgFix(x.else); (x.opts||[]).forEach(fgFix); } } }
const fgCap=t=>String(t).charAt(0).toUpperCase()+String(t).slice(1);
function fgChoice(labels,lists,mode){ const st=S("choice","choice",{prompt:mode==="both"?"Wybierz 1 opcję albo obie":"Wybierz jedną opcję",who:"self",mode:mode||"one",options:labels.map(l=>({label:l,path:[]}))}); st.opts=lists; return st; }
/* „Search … for up to 2 Basic Pokémon or 1 Evolution Pokémon”: różne ilości w alternatywach = wybór opcji (choice); jednakowe = jedna lista z sumą filtrów */
function fgSearchChoice(r){ if(!r||r.length<2||r[0].op!=="choose_cards") return null; const pk=r[0], f=String(pk.p.filter||""); const m=f.match(/^(.+?) or (\d+|an?|one|two|three) (.+)$/i); if(!m) return null;
  const n1=pk.p.max, n2=num(m[2]); if(typeof n2!=="number"||n1===n2) return null;
  const mk=(txt,n)=>{ const ft=filt(txt); const st=S("pick","choose_cards",{who:"me",zone:"deck",filter:ft.f,min:0,max:n,out:"sel"}); if(ft.loose) LOOSE(st); return st; };
  const a=mk(m[1],n1), b=mk(m[3],n2); const lab=(t,n)=>fgCap((n>1?"do "+n+" ":"1 ")+t.replace(/^(?:an?|\d+) /i,""));
  const ch=fgChoice([lab(m[1],n1),lab(m[3],n2)],[[a],[b]],"one"); return [ch,...r.slice(1)]; }
function search(rest){ const r=search0(rest); if(!r) return r; return fgSearchChoice(r)||r; }
/* „Choose 1:” / „Choose 1 or both:” + punkty „•” */
function fgBullets(sents,i){ const O=[]; let k=i+1; while(k<sents.length&&/^•/.test(sents[k])){ const b=sents[k].replace(/^•\s*/,""); const r=parseS(b,null,1); if(!r) return null; O.push({l:b.replace(/\.$/,""),r}); k++; }
  if(O.length<2) return null; const st=fgChoice(O.map(o=>fgCap(o.l)),O.map(o=>o.r),/or both/i.test(sents[i])?"both":"one"); return {st,end:k-1}; }
function sentences(t){ return sentences0(String(t||"").replace(/\s*•\s*/g,"\n• ")); }
/* dodatkowe reguły zdań (ogólne) – przed wzorcami 4A */
R.unshift(
 [/^Shuffle (.+?) from (your (?:discard pile|hand)) into your deck\.?$/i,m=>LOOSE(S("effect","move_card",{what:m[1],from:m[2],to:"deck",shuffle:true}))],
 [/^During this turn, attacks used by (your Pokémon|this Pokémon) do (\d+) more damage to your opponent's Active Pokémon (ex and Active Pokémon V|ex|V)(?: \(before applying Weakness and Resistance\))?\.?$/i,m=>{ const o=S("effect","damage_bonus",{who:m[1],n:+m[2],extra:m[3],turn:"this"}); o.p.slots={verb:"damage_plus",n:+m[2],turn:"this",pre_wr:true,source:{kind:"attack",owner:"self",ref:/this/i.test(m[1])?"this":undefined},target:{zone:"mon",owner:"opp",pos:"active",alts:[{kind:"pokemon",tags:["ex"]},{kind:"pokemon",tags:["V"]}].slice(0,/ex and/.test(m[3])?2:/ex/.test(m[3])?1:0)}}; return o; }]
);
/* flow-4g2-ir-end */
/* reguła pasywna z warunkiem na celu: „If the Pokémon this card is attached to isn't X, it takes N less damage from attacks from your opponent's X.” (Custom Vest) */
function fgRule0(s){ let m=s.match(/^If the Pokémon this card is attached to (?:isn't|is not) an? (.+?), it takes (\d+) less damage from attacks from your opponent's (.+?)\.?$/i); if(!m) return null;
  const f1=rFilt(" "+m[1]+" "), f2=rFilt(" "+m[3]+" "); if(f1.residue||f2.residue) return null;
  const r=S("rule","rule",{op:"reduce",what:"damage",n:+m[2],target:{zone:"any",owner:"self",self:true,filt:[],guess:false,desc:"ten Pokémon"},source:{kinds:["attack_damage"],owner:"opp_of_target",filt:f2.filt,zone:"any",guess:false,desc:m[3]},scope:"while_in_play",cond:{k:"target_not",filt:f1.filt}}); return [r]; }
/* flow-4g3-ir-start */
/* CardFlow 4G-3: ogólne wzorce z 50 opisów użytkownika (Crustle pominięty celowo). */
function rFilt(txt){
  let s=" "+String(txt||"").replace(/\s+/g," ").trim()+" ";
  const ex=[];
  const take=(re,fn)=>{ const m=s.match(re); if(m){ const v=fn(m); if(v) ex.push(v); s=s.replace(re," "); return true; } return false; };
  take(/ (?:that (?:has|have)|with) a Rule Box /i,()=>"rb");
  take(/ Future /i,()=>"future");
  take(/ non-\{([A-Z])\} /i,m=>"non_type:"+m[1]);
  const r=rFilt0(s);
  return {filt:[...ex,...r.filt],zone:r.zone,residue:r.residue};
}

const SS=(cat,op,p,sl)=>{ const x=S(cat,op,p); if(sl) x.p.slots=sl; return x; };
function fgRule3(s){
  let m;
  const st=String(s||"").trim().replace(/\.$/,"");
  /* Seria 2: blokady zdolności (Flutter Mane, Iron Thorns ex, Legendary Pyroduct, Team Rocket's Watchtower) */
  if((m=st.match(/^(.+?) (?:has|have) no Abilit(?:y|ies)(?:, except (?:for )?(.+))?$/i))){
    const t=rTarget(m[1],DO()); if(t.guess) return null;
    return [S("rule","rule",{op:"cant",what:"abilities",target:t,except:m[2]?m[2].trim():undefined,scope:"while_in_play"})];
  }
  /* Psyduck (obie wersje): utrata zdolności wymagających KO siebie */
  if((m=st.match(/^(.+?) lose (?:all|any) Abilit(?:y|ies) that requires? (?:those Pokémon to be Knocked Out|the Pokémon using it to Knock Out itself)$/i))){
    const t=rTarget(m[1],DO()); if(t.guess) return null;
    return [S("rule","rule",{op:"cant",what:"self_ko_abilities",target:t,scope:"while_in_play"})];
  }
  /* Jamming Tower: Pokémon Tools nie mają efektu */
  if((m=st.match(/^Pokémon Tools attached to (.+?) have no effect$/i))){
    const t=rTarget(m[1],DO()); if(t.guess) return null;
    return [S("rule","rule",{op:"cant",what:"tools",target:t,scope:"while_in_play"})];
  }
  /* Festival Grounds: usuwa stany i chroni przed nowymi (bez guess/loose) */
  if((m=st.match(/^(.+?) recovers? from all Special Conditions and can't be affected by any Special Conditions$/i))){
    const t=rTarget(m[1],DO()); if(t.guess) return null;
    return [S("rule","rule",{op:"cant",what:"status",recover:true,sts:["all"],target:t,scope:"while_in_play"})];
  }
  /* Yveltal: zakaz leczenia */
  if((m=st.match(/^(.+?) can't be healed$/i))){
    const t=rTarget(m[1],DO()); if(t.guess) return null;
    return [S("rule","rule",{op:"cant",what:"heal",target:t,scope:"while_in_play"})];
  }
  /* Lillie's Clefairy ex: zmiana Słabości */
  if((m=st.match(/^The Weakness of (.+?) is now \{([A-Z])\}$/i))){
    const t=rTarget(m[1],DO()); if(t.guess) return null;
    return [S("rule","rule",{op:"set_weakness",what:"weakness",ptype:m[2],target:t,scope:"while_in_play"})];
  }
  /* Gravity Gemstone: koszt wycofania obu Aktywnych +N gdy w Active Spot */
  if((m=st.match(/^As long as (?:this Pokémon|the Pokémon this card is attached to) is in the Active Spot, the Retreat Cost of both Active Pokémon is ((?:\{[A-Z]\})+) more$/i))){
    const n=Math.max(1,Math.floor(m[1].length/3));
    return [S("rule","rule",{op:"increase",what:"retreat_cost",n,target:{zone:"active",owner:"both",filt:[],guess:false,desc:"oba Aktywne Pokémony"},cond:{k:"self_in_active"},scope:"while_in_play"})];
  }
  /* Seria 5: Area Zero Underdepths (zdanie 1: limit Ławki 8) & Forest of Vitality (ewolucja {G} w tej samej turze) */
  if((m=st.match(/^Each player who has any (.+?) in play can have up to (\d+) Pokémon on their Bench$/i))){
    return [S("rule","rule",{op:"bench_limit",what:"bench_size",n:+m[2],cond_has:m[1].trim(),target:{zone:"bench",owner:"both",filt:[],guess:false,desc:"Ławka obu graczy"},scope:"while_in_play"})];
  }
  if((m=st.match(/^Each player's \{([A-Z])\} Pokémon can evolve into \{([A-Z])\} Pokémon during the turn they play those Pokémon, except during their first turn$/i))){
    return [S("rule","rule",{op:"allow",what:"evolve_same_turn",ptype:m[1],toType:m[2],exceptFirstTurn:true,target:{zone:"any",owner:"both",filt:["type:"+m[1]],guess:false,desc:"Pokémony {"+m[1]+"} obu graczy"},scope:"while_in_play"})];
  }
  return null;
}
function fgRule(s){ const r=fgRule3(s); if(r) return r; return fgRule0(s); }

/* Pomocnik wywoływany PRZED parseS0 (przed ogólnym „If …” i „search0”) */
function fgPre3(s,ctx,depth){
  let m; const st=String(s||"").trim();
  /* ---- Seria 3: ruchy na talii, zaglądanie na spód, wybór z podejrzanych, Crispin, Special Red Card, Giovanni, Blowtorch ---- */
  /* Academy at Night: Once during each player's turn, that player may ... (bez LOOSE!) */
  if((m=st.match(/^Once during each player's turn, that player may (.+?)\.?$/i))&&depth<4){
    const r=parseS(m[1].charAt(0).toUpperCase()+m[1].slice(1),ctx,depth+1);
    if(r&&!r.some(x=>x.cat==="raw_unparsed")){
      const c=S("cost","once_per_turn",{each:"player"});
      const w=S("if","may"); w.then=r;
      return [c,w];
    }
  }
  /* Put (a card | the other card) [from your/their hand] on [the] top/bottom of your/their deck (Academy at Night, Drakloak) */
  if((m=st.match(/^Put (a card|the other card)(?: from (your|their) hand)? on (?:the )?(top|bottom) of (your|their) deck\.?$/i))){
    const other=/other/i.test(m[1]);
    const from=m[2]?{zone:"hand",owner:"self"}:undefined;
    const toZ=m[3].toLowerCase()==="top"?"deck_top":"deck_bottom";
    const w={kind:"card",count:1}; if(other) w.ref="other";
    return [SS("effect","move_card",{what:other?"the other card":"a card",from:m[2]?m[2]+" hand":undefined,to:toZ},{verb:"move",what:w,from,to:{zone:toZ,owner:"self"}})];
  }
  /* Dudunsparce: If you drew any cards in this way, shuffle this Pokémon and all attached cards into your deck. */
  if((m=st.match(/^Shuffle this Pokémon and all attached cards into your deck\.?$/i))){
    return [SS("effect","to_deck",{what:"this_and_attached",shuffle:true},{verb:"move",what:{kind:"pokemon",ref:"this",withAttached:true},to:{zone:"deck",owner:"self",how:"shuffle"}})];
  }
  /* Dusk Ball: Look at the bottom N cards of your deck */
  if((m=st.match(/^Look at the bottom (\d+) cards? of (your|your opponent's) deck\.?$/i))){
    const who=/opponent/i.test(m[2])?"opp":"me";
    return [S("pick","look_bottom",{n:+m[1],who})];
  }
  /* Dusk Ball / Pokégear 3.0 / Roto-Stick: Reveal ... you find there and put it/them into your hand */
  if((m=st.match(/^Reveal (.+?) you find there and put (?:it|them) into your hand\.?$/i))){
    const fw=FG.what1(m[1]);
    if(!fw.res){
      const w=Object.assign({},fw.w); const max=w.count!=null?w.count:1;
      const pk=SS("pick","choose_cards",{who:"me",zone:"looked",filter:m[1],min:0,max,out:"sel"},{verb:"choose",what:w,from:{zone:"looked",owner:"self"}});
      const mv=SS("effect","move_card",{ref:"$sel",to:"hand",reveal:true},{verb:"move",what:{ref:"sel"},to:{zone:"hand",owner:"self"},reveal:true});
      return [pk,mv];
    }
  }
  /* Crispin: Search your deck for up to N Basic Energy cards of different types, reveal them, and put M of them into your hand */
  if((m=st.match(/^Search your deck for (up to )?(\d+|an?) (.+?) of different types, reveal them, and put (\d+) of them into your hand\.?$/i))){
    const fullPhrase=(m[1]||"")+m[2]+" "+m[3]+" of different types";
    const w=FG.what(fullPhrase);
    if(w){
      const pk=SS("pick","choose_cards",{who:"me",zone:"deck",filter:fullPhrase,min:0,max:w.count||+m[2],out:"sel"},{verb:"choose",what:w,from:{zone:"deck",owner:"self"}});
      const mv=SS("effect","move_card",{ref:"$sel",count:+m[4],to:"hand",reveal:true},{verb:"move",what:{ref:"sel",count:+m[4]},to:{zone:"hand",owner:"self"},reveal:true});
      return [pk,mv];
    }
  }
  /* Special Red Card: part 1 & part 2 */
  if((m=st.match(/^Your opponent shuffles their hand and puts it on the bottom of their deck\.?$/i))){
    return [SS("effect","to_deck_bottom",{who:"opp",what:"hand",shuffle:true},{verb:"move",what:{kind:"card",count:99},from:{zone:"hand",owner:"opp"},to:{zone:"deck_bottom",owner:"opp",how:"shuffle"}})];
  }
  if((m=st.match(/^If they put any cards (?:from their hand )?(?:on|onto) the bottom of their deck in this way, they draw (\d+) cards?\.?$/i))){
    const w=S("if","did_in_this_way",{what:"odłożono karty na spód talii"});
    w.p.slots={verb:"cond",cond:{k:"did_in_this_way",what:"odłożono karty na spód talii"}};
    w.then=[SS("effect","draw",{n:+m[1],who:"opp"},{verb:"draw",n:+m[1],to:{zone:"hand",owner:"opp"}})];
    return [w];
  }
  /* Team Rocket's Giovanni: Switch your Active X with 1 of your Benched Y */
  if((m=st.match(/^Switch your Active (.+?) with (.+?)\.?$/i))){
    const tgA=FG.mon("your Active "+m[1]);
    const tgB=FG.mon(m[2].replace(/^(\d+|an?|one) of your /i,"your $1 "));
    if(tgA&&tgB){
      return [SS("effect","switch_self",{with:m[2]},{verb:"switch",target:tgA,with:tgB})];
    }
  }
  /* Blowtorch: wybór 1 z 3 celów do odrzucenia */
  if(/^Discard a Pokémon Tool or Special Energy card from 1 of your opponent's Pokémon, or discard a Stadium in play\.?$/i.test(st)){
    const o1=SS("effect","discard_card",{what:"Pokémon Tool",from:"opp_any:1"},{verb:"discard",what:{kind:"trainer",sub:"Tool",count:1},from:{zone:"mon",owner:"opp",n:1}});
    const o2=SS("effect","discard_energy",{n:1,type:"Special",from:"opp_any:1"},{verb:"discard",what:{kind:"energy",sub:"special",count:1},from:{zone:"mon",owner:"opp",n:1}});
    const o3=SS("effect","discard_card",{what:"Stadium"},{verb:"discard",what:{kind:"trainer",sub:"Stadium",count:1},from:{zone:"in_play",owner:"any"}});
    return [fgChoice(["Narzędzie z Pokémona rywala","Specjalna Energia z Pokémona rywala","Stadion w grze"],[[o1],[o2],[o3]],"one")];
  }

  /* ---- Seria 4: Energie specjalne, mniej Nagród, Lillie's Determination, Ariana, Annihilape (BEZ Crustle!), Mew ex, Talonflame ex ---- */
  /* Legacy Energy & Neo Upper Energy: every type of Energy, N at a time */
  if((m=st.match(/^(?:As long as|If) this card is attached to (a Pokémon|an? (.+?)), (?:it|this card) provides every type of Energy but provides only (\d+) Energy at a time\.?$/i))){
    const n=+m[3];
    const eff=S("effect","provides_energy",{types:"dowolny typ ×"+n,anyType:true,n});
    if(m[2]){
      const w=S("if","cond_attached",{filt:m[2]});
      w.p.slots={verb:"cond",cond:{k:"attached_to",filt:m[2]}};
      w.then=[eff]; return [w];
    }
    return [eff];
  }
  /* Ignition Energy: {C}{C}{C} Energy instead (Evolution) + discard at end of turn */
  if((m=st.match(/^If this card is attached to an? (.+?), it provides ((?:\{[A-Z]\})+) Energy instead\.?$/i))){
    const n=Math.max(1,Math.floor(m[2].length/3));
    const w=S("if","cond_attached",{filt:m[1]});
    w.p.slots={verb:"cond",cond:{k:"attached_to",filt:m[1]}};
    w.then=[S("effect","provides_energy",{types:m[2].replace(/[{}]/g,""),n,instead:true})];
    return [w];
  }
  if(/^If this card is attached to 1 of your Pokémon, discard it at the end of your turn\.?$/i.test(st)){
    return [S("effect","discard_self",{timing:"turn_end",attached:"self"})];
  }
  /* Team Rocket's Energy: attached to anything other than X -> discard this card */
  if((m=st.match(/^If this card is attached to anything other than an? (.+?), discard this card\.?$/i))){
    const w=S("if","attached_not",{filt:m[1]});
    w.p.slots={verb:"cond",cond:{k:"attached_not",filt:m[1]}};
    w.then=[S("effect","discard_self",{})];
    return [w];
  }
  /* Legacy Energy & Lillie's Pearl: KO by opp attack -> fewer Prize card */
  if((m=st.match(/^If the (.+?) this card is attached to is Knocked Out by damage from an attack from your opponent's Pokémon, that player takes (\d+) fewer Prize cards?\.?$/i))){
    const flt=/^Pokémon$/i.test(m[1])?undefined:m[1];
    const w=S("if","on_ko_by_attack",{filt:flt});
    w.p.slots={verb:"cond",cond:{k:"on_ko_by_attack",filt:flt}};
    w.then=[S("effect","fewer_prizes",{n:+m[2],who:"opp"})];
    return [w];
  }
  /* Legacy Energy: can't be applied more than once per game */
  if((m=st.match(/^This effect of your (.+?) can't be applied more than once per game\.?$/i))){
    return [S("cost","once_per_game",{name:m[1]})];
  }
  /* Lillie's Determination: exactly N Prize cards remaining -> draw M instead */
  if((m=st.match(/^If you have exactly (\d+) Prize cards? remaining, draw (\d+) cards?(?: instead)?\.?$/i))){
    const w=S("if","prizes_eq",{n:+m[1]});
    w.p.slots={verb:"cond",cond:{k:"prizes_eq",n:+m[1]}};
    w.then=[S("effect","draw",{n:+m[2],instead:true})];
    return [w];
  }
  /* Team Rocket's Ariana: all your Pokémon in play are X -> draw until N instead */
  if((m=st.match(/^If all of your Pokémon in play are (.+?), draw cards until you have (\d+) cards in your hand(?: instead)?\.?$/i))){
    const w=S("if","all_mon_are",{filt:m[1]});
    w.p.slots={verb:"cond",cond:{k:"all_mon_are",filt:m[1]}};
    w.then=[S("effect","draw_until",{n:+m[2],instead:true})];
    return [w];
  }
  /* Annihilape: TYLKO wersja po rzucie monetą („If heads, ...”) — Crustle zostaje raw! */
  if((m=st.match(/^If heads, this Pokémon is not Knocked Out, and its remaining HP becomes (\d+)\.?$/i))){
    const w=S("if","coin_heads");
    w.then=[S("effect","survive_ko",{hp:+m[1]})];
    return [w];
  }
  /* Mew ex: używa ataków Pokémonów z Twojej Ławki */
  if(/^This Pokémon can use the attacks of any of your Benched Pokémon\.?$/i.test(st)){
    return [S("effect","copy_attack",{from:"my_bench",passive:true})];
  }
  /* Talonflame ex: połóż bezpośrednio na Ławkę (z pominięciem ewolucji) */
  if(/^Put this Pokémon onto your Bench\.?$/i.test(st)){
    return [SS("effect","move_card",{what:"this_pokemon",to:"bench",bypassEvo:true},{verb:"move",what:{kind:"pokemon",ref:"this"},to:{zone:"bench",owner:"self"},bypassEvo:true})];
  }

  /* ---- Seria 5: Festival Grounds ×3, Area Zero (zd. 2–3), Lumiose City, Risky Ruins, Team Rocket's Factory, Rare Candy ---- */
  /* Dipplin / Goldeen / Seaking: wspólny wzorzec Festival Grounds (2 ataki) */
  if((m=st.match(/^If (.+?) is in play, this Pokémon may use an attack it has twice\.?$/i))){
    const w=SS("if","stadium_is",{name:m[1]},{verb:"cond",cond:{k:"stadium_is",name:m[1]}});
    w.then=[S("effect","extra_attack",{n:2})];
    return [w];
  }
  if(/^If the first attack Knocks Out your opponent's Active Pokémon, you may attack again after your opponent chooses a new Active Pokémon\.?$/i.test(st)){
    const w=SS("if","first_attack_ko",{},{verb:"cond",cond:{k:"first_attack_ko"}});
    w.then=[S("effect","extra_attack",{afterNewActive:true})];
    return [w];
  }
  /* Area Zero Underdepths: zdanie 2 i 3 */
  if((m=st.match(/^If a player no longer has any (.+?) in play, that player discards Pokémon from their Bench until they have (\d+)\.?$/i))){
    const w=SS("if","lost_in_play",{what:m[1].trim()},{verb:"cond",cond:{k:"lost_in_play",what:m[1].trim()}});
    w.then=[S("effect","discard_bench_to",{n:+m[2],who:"player"})];
    return [w];
  }
  if((m=st.match(/^When this card leaves play, both players discard Pokémon from their Bench until they have (\d+)(?:, and the player who played this card discards first)?\.?$/i))){
    const w=SS("if","on_leave_play",{},{verb:"cond",cond:{k:"on_leave_play"}});
    w.then=[S("effect","discard_bench_to",{n:+m[1],who:"both",ownerFirst:true})];
    return [w];
  }
  /* Lumiose City: szukaj na Ławkę (your/their) + koniec tury */
  if((m=st.match(/^Search (?:your|their) deck for (.+?) and put (?:it|them) onto (?:your|their) Bench\.?$/i))){
    const fw=FG.what1(m[1]);
    if(!fw.res){
      const w=Object.assign({},fw.w); const max=w.count!=null?w.count:1;
      const pk=SS("pick","choose_cards",{who:"me",zone:"deck",filter:m[1],min:0,max,out:"sel"},{verb:"choose",what:w,from:{zone:"deck",owner:"self"}});
      const mv=SS("effect","move_card",{ref:"$sel",to:"bench"},{verb:"move",what:{ref:"sel"},to:{zone:"bench",owner:"self"}});
      return [pk,mv];
    }
  }
  if(/^If a player searches their deck in this way, their turn ends\.?$/i.test(st)){
    const w=SS("if","did_in_this_way",{what:"przeszukano talię"},{verb:"cond",cond:{k:"did_in_this_way",what:"przeszukano talię"}});
    w.then=[S("effect","end_turn",{})];
    return [w];
  }
  /* Risky Ruins: 2 znaczniki przy wystawieniu na Ławkę */
  if((m=st.match(/^Whenever any player puts an? (.+?) onto their Bench during their turn, place (\d+) damage counters? on that Pokémon\.?$/i))){
    const w=SS("if","on_bench_play",{filt:m[1].trim()},{verb:"cond",cond:{k:"on_bench_play",filt:m[1].trim()}});
    w.then=[SS("effect","counters",{n:+m[2],target:"played"},{verb:"counters",target:{zone:"mon",owner:"both",ref:"played"}})];
    return [w];
  }
  /* Team Rocket's Factory: raz na turę każdego gracza po Supporterze Team Rocket → dobierz N */
  if((m=st.match(/^Once during each player's turn, if they played a Supporter card that has "([^"]+)" in its name from their hand this turn, they may draw (\d+) cards?\.?$/i))){
    const c=S("cost","once_per_turn",{each:"player"});
    const w=SS("if","played_supporter_name",{nameHas:m[1]},{verb:"cond",cond:{k:"played_supporter_name",nameHas:m[1]}});
    const mm=S("if","may"); mm.then=[S("effect","draw",{n:+m[2]})];
    w.then=[mm];
    return [c,w];
  }
  /* Rare Candy: ewolucja Basic → Stage 2 z pominięciem Stage 1 + ograniczenie 1. tury/zagrania */
  if(/^If you have a Stage 2 card in your hand that evolves from that Pokémon, put that card onto the Basic Pokémon to evolve it, skipping the Stage 1\.?$/i.test(st)){
    return [S("effect","evolve_skip",{from:"Basic",to:"Stage 2"})];
  }
  if(/^You can't use this card during your first turn or on a Basic Pokémon that was put into play this turn\.?$/i.test(st)){
    return [SS("cost","only_if",{what:"not_first_and_not_played_turn"},{verb:"only_if",cond:{k:"not_first_and_not_played_turn"}})];
  }
  return null;
}

/* ---- Seria 1: limity użycia, wyzwalacz Bench, koszt z ręki, self-KO, discard opp, 1. tura, Pecharunt ex ---- */
R.unshift(
 /* Limity użyć zdolności w turze (Fan Rotom, Mega Kangaskhan ex, Pecharunt ex, Meowth ex) */
 [/^You can't use more than (\d+) Ability that has "([^"]+)" in its name (?:each|during your) turn\.?$/i,
   m=>S("cost","ability_limit",{max:+m[1],nameHas:m[2],per:"turn"})],
 [/^You can't use more than (\d+) (.+?) Ability (?:each|during your) turn\.?$/i,
   m=>S("cost","ability_limit",{max:+m[1],name:m[2],per:"turn"})],
 /* Wyzwalacz przy zagraniu z ręki na Ławkę (Meowth ex, Mega Rayquaza ex) */
 [/^When you play this Pokémon from your hand onto your Bench, you may use this Ability\.?$/i,
   ()=>S("cost","on_bench_trigger",{})],
 /* Koszt odrzucenia z ręki, żeby użyć zdolności (N's Zoroark ex) */
 [/^You must discard (a|an|\d+|one|two|three) cards? from your hand in order to use this Ability\.?$/i,
   m=>{ const n=num(m[1]); const o=S("cost","discard_hand",{n,cost:true}); o.p.slots={verb:"discard",what:{kind:"card",count:n},from:{zone:"hand",owner:"self"},cost:true}; return o; }],
 /* „Once during your [first] turn, you may ...” gdy nie zdjęte przez trig() (Fan Rotom, N's Zoroark ex) */
 [/^Once during your (first )?turn, you may (.+)$/i,
   m=>{ const r=parseS(m[2].charAt(0).toUpperCase()+m[2].slice(1),null,2); if(!r||r.some(x=>x.cat==="raw_unparsed")) return null;
        const c=S("cost","once_per_turn",m[1]?{firstTurn:true}:{}); const w=S("if","may"); w.then=r; return [c,w]; }],
 /* Self-KO po użyciu zdolności (Dusclops, Dusknoir) */
 [/^If you use this Ability, this Pokémon is Knocked Out\.?$/i,
   ()=>S("effect","knock_out",{target:"self",onUse:true})],
 /* Rywal odrzuca kartę/karty z ręki (Team Rocket's Porygon po „If you do, ...”) */
 [/^Your opponent discards (a|an|\d+|one|two|three) cards? from their hand\.?$/i,
   m=>{ const n=num(m[1]); const o=S("effect","discard_hand",{n,who:"opp"}); o.p.slots={verb:"discard",what:{kind:"card",count:n},from:{zone:"hand",owner:"opp"}}; return o; }],
 /* Zezwolenie na 1. turę także dla kart Trenera (Team Rocket's Proton) */
 [/^If you go first, you (?:can|may) use this (?:attack|card) during your first turn\.?$/i,
   ()=>S("effect","first_turn_ok",{})],
 /* Pecharunt ex: podmiana Benched {X} z wyjątkiem nazwy + stan nowego Aktywnego */
 [/^Switch (\d+|an?|one) of your Benched (.+?)(?:, except any (.+?))?,? with your Active Pokémon\.?$/i,
   m=>{ const monT=FG.mon("your Benched "+m[2]); if(!monT) return null; monT.n=num(m[1]); if(m[3]) monT.except=m[3];
        return SS("effect","switch_self",{with:m[2],except:m[3]||undefined},{verb:"switch",target:{zone:"mon",owner:"self",pos:"active"},with:monT}); }],
 [new RegExp("^The new Active Pokémon is now ((?:"+ST_RE+")(?:(?:,| and|, and) (?:"+ST_RE+"))*)\\.?$","i"),
   m=>{ const sts=m[1].split(/,? and |, /).map(x=>x.toLowerCase());
        return SS("effect","status",{who:"my_active",s:sts},{verb:"status",s:sts,target:{zone:"mon",owner:"self",pos:"active"}}); }]
);
/* flow-4g3-ir-end */

function parseS(s,ctx,depth){ s=String(s).replace(/^•\s*/,""); if(depth===0&&RFLOW.on){ const rr=fgRule(s); if(rr) return rr; } const pr=fgPre3(s,ctx,depth); if(pr){ fgFix(pr); return pr; } const r=parseS0(s,ctx,depth); if(r) fgFix(r); return r; }

/* ---- parser zdania (rekurencyjny) ---- */
function parseS0(s,ctx,depth){
  depth=depth||0; s=s.trim(); if(!s) return null; let m;
  if(depth===0){ const rr=ruleParse(s); if(rr) return rr; } /* 4F: reguła pasywna */
  if((m=s.match(/^Then, (.+)$/i))) return parseS(m[1],ctx,depth);
  if((m=s.match(/^If you do, (.+)$/i))){ const r=parseS(m[1],ctx,depth+1); if(r){ const w=S("if","did"); w.then=r; return [w]; } }
  if((m=s.match(/^You may (.+)$/i))&&depth<4){ const r=parseS(m[1].charAt(0).toUpperCase()+m[1].slice(1),ctx,depth+1); if(r){ const w=S("if","may"); w.then=r; return [w]; } }
  if((m=s.match(/^For each heads, (.+)$/i))){ const r=parseS(m[1].charAt(0).toUpperCase()+m[1].slice(1),ctx,depth+1); if(r){ const w=S("if","per_heads"); w.then=r; return [w]; } }
  if((m=s.match(/^If (?:this Pokémon|the [^,]*? this card is attached to)(?: is in the Active Spot and)? is damaged by an attack from your opponent's Pokémon, (.+)$/i))){ const r=parseS(m[1].charAt(0).toUpperCase()+m[1].slice(1),ctx,depth+1); if(r){ const w=S("if","damaged_by_attack",{active:/Active Spot/i.test(s)}); w.then=r; return [w]; } }
  if((m=s.match(/^If (heads|tails), (.+)$/i))){ const r=parseS(m[2],ctx,depth+1); if(r){ const w=S("if","coin_"+m[1].toLowerCase()); w.then=r; return [w]; } }
  if((m=s.match(/^If (both of them|all of them|both|all) (?:are|is) (heads|tails), (.+)$/i))){ const r=parseS(m[3],ctx,depth+1); if(r){ const w=S("if","coins_all_"+m[2].toLowerCase()); w.then=r; return [w]; } }
  if(/^If (?!heads|tails)/i.test(s)&&depth<4){ const cs=[...s.matchAll(/,\s/g)].map(x=>x.index); for(const i of cs){ const c=s.slice(3,i), rest=s.slice(i+2); const r=parseS(rest.charAt(0).toUpperCase()+rest.slice(1),ctx,depth+1); if(r&&!r.some(x=>x.cat==="raw_unparsed")){ const w=cond(c); w.then=r; return [w]; } } }
  if((m=s.match(/^Search your deck for (.+)$/i))){ const r=search(m[1]); if(r) return r; }
  for(const [re,fn] of R){ const mm=s.match(re); if(mm){ const r=fn(mm); if(r) return Array.isArray(r)?r:[r]; } }
  /* zdanie złożone: "A, and B" / "A and B" – obie połowy muszą być rozpoznane */
  if(depth<3){ const idx=[...s.matchAll(/,? and (?=[A-Z]|(?:draw|discard|heal|search|put|attach|switch|flip|shuffle|this|your)\b)|, then | and then /gi)].map(x=>[x.index,x[0].length]);
    for(const [i,l] of idx){ const a=s.slice(0,i).trim(), b=s.slice(i+l).trim(); if(!a||!b) continue; const ra=parseS(a.replace(/[.,]$/,"")+".",ctx,depth+3), rb=parseS(b.charAt(0).toUpperCase()+b.slice(1),ctx,depth+3); if(ra&&rb&&![...ra,...rb].some(x=>x.cat==="raw_unparsed")) return [...ra,...rb]; } }
  return null; }
/* pre-procesing zdania wejściowego: nawiasy, podział na zdania */
function sentences0(t){ t=String(t||"").replace(/\r/g,"").replace(/\s*\((?!both yours and your opponent's\)|before applying Weakness and Resistance\))[^()]*\)/g,""); const out=[]; for(const line of t.split(/\n+/)) for(const x of line.split(/(?<=[.!?])\s+(?=[A-Z{])/)){ const y=x.trim(); if(y) out.push(y); } return out; }
/* wyodrębnienie wyzwalacza z początku zdania (zdolności/Trenerzy) */
function trig(s,kind){
  let m;
  if(kind==="ability"){
    if((m=s.match(/^Once during your turn, when you play this Pokémon from your hand to evolve (?:1 of )?(?:your Pokémon|[^,]+?)(?: during your turn)?, you may (?:use this Ability\.?|(.+))$/i)) ) return {op:"onEvolve",cost:["once_per_turn"],rest:m[1]?m[1]:null,may:!!m[1]};
    if((m=s.match(/^When you play this Pokémon from your hand to evolve (?:1 of )?[^,]+?(?: during your turn)?, you may (?:use this Ability\.?|(.+))$/i))) return {op:"onEvolve",rest:m[1]||null,may:true};
    if((m=s.match(/^When you play this Pokémon from your hand onto your Bench(?: during your turn)?, you may (?:use this Ability\.?|(.+))$/i))) return {op:"onBench",rest:m[1]||null,may:true};
    if((m=s.match(/^Once during your turn, you may use this Ability\.?$/i))) return {op:"onActivate",cost:["once_per_turn"],rest:null};
    if((m=s.match(/^Once during your turn, you may (.+)$/i))) return {op:"onActivate",cost:["once_per_turn"],rest:m[1],may:true};
    if((m=s.match(/^Once during your turn, (.+)$/i))) return {op:"onActivate",cost:["once_per_turn"],rest:m[1]};
    if((m=s.match(/^As often as you like during your turn, you may (.+)$/i))) return {op:"onActivate",rest:m[1],may:true};
    if((m=s.match(/^(?:When|If) this Pokémon is Knocked Out(?: by damage from an attack)?(?: while it is in the Active Spot)?, (.+)$/i))) return {op:"onKO",rest:m[1]};
    if((m=s.match(/^As long as this Pokémon is in the Active Spot, (.+)$/i))) return {op:"passive",cond:"self_in_active",rest:m[1]};
    if((m=s.match(/^As long as this Pokémon is on your Bench, (.+)$/i))) return {op:"passive",cond:"self_on_bench",rest:m[1]};
    if((m=s.match(/^As long as this Pokémon is in play, (.+)$/i))) return {op:"passive",rest:m[1]};
  }
  return null; }
function effText(kind,t,meta){
  const sents=sentences(t); const nodes=[], rec=[]; const top=[];
  let tr={op:meta.trig||"onPlay"}; let pre=[];
  if(!sents.length) return {tr,top:[],rec:[],sents:[]};
  /* wyzwalacz z pierwszego zdania */
  let first=sents[0], k=trig(first,"ability");
  if(k){ tr={op:k.op}; if(k.cost) for(const c of k.cost) pre.push(S("cost",c)); if(k.cond){ tr.cond=k.cond; } sents[0]=k.rest?(k.rest.charAt(0).toUpperCase()+k.rest.slice(1)):""; if(k.may) sents[0]=k.rest?("You may "+k.rest):""; if(!sents[0]) sents.shift(); }
  else if(kind==="ability"&&!sents.some(x=>/^Once during your turn/i.test(x))) tr={op:"passive"};
  RFLOW.on=tr.op==="passive"&&kind!=="attack"&&kind!=="trainer"&&kind!=="energy"; /* 4F */
  /* każde zdanie: parse → bloki */
  const outS=[];
  for(let i=0;i<sents.length;i++){
    const s=sents[i]; let r=null, mo;
    if(/^Choose (?:1|one)(?: or both)?:?$/i.test(s)){ const j=fgBullets(sents,i); if(j){ j.st.s=i; for(const o of j.st.opts) flat(o).forEach(y=>y.s=i); top.push(j.st); outS.push({t:s,st:"ok",loose:false,n:1}); for(let k=i+1;k<=j.end;k++) outS.push({t:sents[k],st:"ok",loose:false,n:1}); i=j.end; continue; } }
    if((mo=s.match(/^(?:Otherwise|If not), (.+)$/i))){ const rr=parseS(mo[1].charAt(0).toUpperCase()+mo[1].slice(1),null,1); const last=[...top].reverse().find(x=>x.cat==="if"&&!x.else); if(rr&&last){ last.else=rr; outS.push({t:s,st:"ok",loose:rr.some(x=>x.loose),n:rr.length}); continue; } }
    r=parseS(s,null,0);
    if(r){ if(kind!=="attack"&&top.length===0&&r[0]&&r[0].op==="discard_hand"&&r.length>1&&false) r[0].cat="cost"; r.forEach(x=>{ x.s=i; (x.opts||[]).forEach(o=>flat(o).forEach(y=>y.s=i)); }); top.push(...r); const rawN=0; outS.push({t:s,st:"ok",loose:!!flat(r).some(x=>x.loose),n:r.length}); }
    else { const b=S("raw_unparsed","raw_unparsed",{text:s}); b.st="raw"; b.s=i; top.push(b); outS.push({t:s,st:"raw",n:0}); }
  }
  /* sklejanie par if heads / if tails w jeden blok z else */
  for(let i=top.length-2;i>=0;i--){ const a=top[i], b=top[i+1]; if(a.cat==="if"&&b.cat==="if"&&a.op==="coin_heads"&&b.op==="coin_tails"&&!a.else){ a.else=b.then; top.splice(i+1,1); } else if(a.cat==="if"&&b.cat==="if"&&a.op==="coin_tails"&&b.op==="coin_heads"&&!a.else){ a.op="coin_heads"; const t=a.then; a.then=b.then; a.else=t; top.splice(i+1,1); } }
  return {tr,top:[...pre,...top],sents:outS}; }
function flat(arr){ const o=[]; (function w(a){ for(const x of a||[]){ o.push(x); w(x.then); w(x.else); (x.opts||[]).forEach(w); } })(arr); return o; }
/* ---- budowa IR z drzewa ---- */
function build(kind,name,tree,tr,meta){
  const nodes=[], edges=[]; let id=0; const nid=()=>"n"+(++id);
  const T={id:nid(),cat:"trigger",op:tr.op,params:tr.cond?{cond:tr.cond}:{},st:"ok",x:0,y:0,d:0}; nodes.push(T);
  function layRec(list,col,row,parent,out){ let prev=null, c=col, rows=1, maxc=col;
    for(const st of list){ st.id=nid(); const n={id:st.id,cat:st.cat,op:st.op,params:st.p,st:st.st,x:c,y:row,d:st.d||0,s:st.s}; if(st.loose) n.loose=true; if(st.t) n.t=st.t; nodes.push(n);
      if(prev) edges.push({from:prev,out:"flow",to:n.id,in:"flow"}); else edges.push({from:parent,out:out,to:n.id,in:"flow"});
      let w=1,h=1;
      if(st.opts){ let br=row+1, cm=c+1; st.opts.forEach((L,oi)=>{ L.forEach(x=>x.d=(st.d||0)+1); if(L.length){ const a=layRec(L,c+1,br,n.id,"opt"+oi); br+=a.rows; cm=Math.max(cm,a.maxc+1); } else br+=1; if(n.params.options[oi]) n.params.options[oi].path=L.map(x=>x.id); }); w=cm-c; h=br-row; } else if(st.then||st.else){ let br=row+1, cm=c+1; if(st.then&&st.then.length){ st.then.forEach(x=>x.d=(st.d||0)+1); const a=layRec(st.then,c+1,br,n.id,"then"); br+=a.rows; cm=Math.max(cm,a.maxc+1); } if(st.else&&st.else.length){ st.else.forEach(x=>x.d=(st.d||0)+1); const a=layRec(st.else,c+1,br,n.id,"else"); br+=a.rows; cm=Math.max(cm,a.maxc+1); } w=cm-c; h=br-row; }
      rows=Math.max(rows,h); prev=n.id; c+=w; maxc=Math.max(maxc,c-1); }
    return {rows,maxc}; }
  tree.forEach(x=>x.d=0);
  const L=layRec(tree,1,0,T.id,"flow");
  return {nodes,edges,cols:L.maxc+1,rows:L.rows}; }
/* ---- główna funkcja ---- */
function engineKeys(c,kind,a){ let ks=[];
  try{ if(kind==="attack") ks=Object.keys(atkFx(a)||{}); else if(kind==="tool") ks=Object.keys(toolFx(c)||{}); else if(kind==="ability"||kind==="trainer"||kind==="stadium"||kind==="energy") ks=Object.keys(c._S||{}); }catch(e){}
  return ks; }
function mkEffect(c,kind,name,text,extra){
  const e={id:"e"+(++mkEffect.n),kind,name,srcText:text||""}; Object.assign(e,extra||{});
  const meta={trig:kind==="attack"?"onAttack":kind==="tool"||kind==="stadium"||kind==="energy"?"passive":"onPlay"};
  RFLOW.kind=kind; const r=effText(kind==="attack"?"attack":kind,text,meta); RFLOW.on=false;
  let tree=[]; const tr=r.tr;
  if(kind==="attack"&&extra&&extra.dmg){ const m=String(extra.dmg).match(/^(\d+)\s*([+×x\-]?)$/); tree.push(m?S("effect","damage",{n:+m[1],mod:m[2]||""},{s:-1}):LOOSE(S("effect","damage",{text:String(extra.dmg)},{s:-1}))); }
  tree.push(...r.top);
  const sents=r.sents||[]; e.sents=sents.map(x=>({t:x.t,st:x.st}));
  /* atrybucja silnika: zdania nierozpoznane, które silnik (atkFx/_S/toolFx) rozumie */
  const keys=engineKeys(c,kind==="trainer"&&c.sub==="Tool"?"tool":kind,extra&&extra.at);
  const ownN=sents.filter(x=>x.st==="ok").length; let avail=Math.max(0,keys.length-ownN), eng=0;
  const raws=flat(tree).filter(x=>x.cat==="raw_unparsed");
  for(const rb of raws){ if(avail>0){ rb.cat="effect"; rb.op="engine"; rb.p={text:rb.p.text,keys:keys.slice(0,4)}; rb.st="eng"; sents[rb.s]&&(sents[rb.s].st="eng",e.sents[rb.s].st="eng"); avail--; eng++; } }
  e.engine=keys; (function(L){ const CT={self:"this",this:"this",attacker:"attacker",opp_active:"opp_active",my_active:"my_active","opp_bench:all":"opp_bench_each","opp_bench:1":"opp_bench_any","opp_bench:2":"opp_bench_any","my_bench:all":"my_bench_each","my_bench:1":"my_bench_any",opp_all:"each_opp",my_all:"each_mine","opp_any:1":"opp_any","my_any:1":"my_any"};
    for(const x of flat(L)){ const q=x.p||{}; if(["damage","damage_plus","damage_per"].includes(x.op)){ if(!q.text){ q.tgt=q.tgt||"opp_active"; q.tgtGuess=true; } } else if(x.op==="self_damage"){ q.tgt="this"; }
      else if(["damage_to","counters","heal"].includes(x.op)){ const t=CT[q.target]; q.tgt=t||q.target; if(!t) q.tgtGuess=true; else if(x.loose) q.tgtGuess=true; if(x.op==="damage_to"&&/bench|opp_all|my_all/.test(String(q.target))) q.noWR=true; }
      else if(x.op==="status"){ q.tgt=q.who==="opp"?"opp_active":q.who==="attacker"?"attacker":"this"; } } })(tree);
  const g=build(kind,name,tree,tr,meta); e.nodes=g.nodes; e.edges=g.edges; e.cols=g.cols; e.rows=g.rows;
  const nOk=sents.filter(x=>x.st==="ok").length, nEng=sents.filter(x=>x.st==="eng").length, nRaw=sents.filter(x=>x.st==="raw").length;
  const loose=sents.some(x=>x.loose&&x.st==="ok");
  e.cov={s:sents.length,ok:nOk,eng:nEng,raw:nRaw,loose:loose};
  e.status=!sents.length?"full":nRaw===0&&nEng===0?"full":(nOk===0&&nEng===0?"raw":"partial"); if(!sents.length&&!(extra&&extra.dmg)&&kind==="attack") e.status="full";
  e.engineOnly=nRaw===0&&nEng>0&&nOk===0;
  return e; }
mkEffect.n=0;
function cardToFlow(c){
  if(!c) return null; if(c._flow) return c._flow; mkEffect.n=0;
  const F={schema:"cardflow/v1.1",cardKey:c.k||c.n,cardName:c.n,source:"auto",effects:[]};
  if(c.c==="P"){ for(const a of c.ab||[]) F.effects.push(mkEffect(c,"ability",a.n,a.e,{ab:a})); for(const a of c.at||[]) F.effects.push(mkEffect(c,"attack",a.n,a.e,{cost:a.cost||[],dmg:a.d||"",at:a})); }
  else if(c.c==="T"||c.c==="E"){ const kind=c.c==="E"?"energy":c.sub==="Tool"?"tool":c.sub==="Stadium"?"stadium":"trainer"; if(c.e) F.effects.push(mkEffect(c,kind,c.n,c.e,{sub:c.sub||"Energy"})); }
  /* klasyfikacja karty */
  const st=F.effects.map(e=>e.status); F.status=!st.length?"none":st.every(x=>x==="full")?"full":st.every(x=>x==="raw")?"raw":"partial";
  F.roles=(c._roles||[]).slice(); c._flow=F; return F; }
window.cardToFlow=cardToFlow;
/* ---- statystyka pokrycia ---- */
function flowCover(){
  const T={cards:{full:0,partial:0,raw:0,none:0,n:0},eff:{full:0,partial:0,raw:0,n:0,exact:0,engineOnly:0,textless:0},sent:{ok:0,eng:0,raw:0,loose:0,n:0},kind:{},raws:{}};
  const norm=s=>s.replace(/\d+/g,"N").replace(/\{[A-Z]\}/g,"{X}").replace(/[A-Z][\w'’-]*(?: [A-Z][\w'’-]*)*(?='s)/g,"X");
  for(const c of CARDS){ const F=cardToFlow(c); T.cards.n++; T.cards[F.status]++;
    for(const e of F.effects){ T.eff.n++; T.eff[e.status]++; const k=T.kind[e.kind]=T.kind[e.kind]||{n:0,full:0,partial:0,raw:0}; k.n++; k[e.status]++;
      if(!e.cov.s) T.eff.textless++; if(e.status==="full"&&!e.cov.loose) T.eff.exact++; if(e.engineOnly) T.eff.engineOnly++;
      for(const x of e.sents){ T.sent.n++; T.sent[x.st]++; if(x.st==="raw"){ const n=norm(x.t); T.raws[n]=(T.raws[n]||0)+1; } }
      T.sent.loose+=e.cov.loose?e.cov.ok:0; } }
  T.top=Object.entries(T.raws).sort((a,b)=>b[1]-a[1]).slice(0,40); T.nraw=Object.keys(T.raws).length; delete T.raws; return T; }
window.flowCover=flowCover;
async function flowCoverAsync(){ if(FLOW.cover||FLOW.coverRun) return; FLOW.coverRun=true; const L=CARDS; for(let i=0;i<L.length;i+=40){ for(let j=i;j<Math.min(L.length,i+40);j++) cardToFlow(L[j]); await new Promise(r=>setTimeout(r,0)); } FLOW.cover=flowCover(); FLOW.coverRun=false; flowPaintCover(); }
/* ---- UI ---- */
const OP={
/* @if cf11 */
 onAttack:["⚔️","Atak"],onPlay:["▶️","Po zagraniu"],onActivate:["👆","Zdolność (aktywna)"],onEvolve:["🧬","Po ewolucji"],onBench:["🪑","Po zagraniu z ręki na Ławkę"],onKO:["💀","Po Znokautowaniu"],passive:["♾️","Ciągły"],
/* @else */
 onAttack:["⚔️","Atak"],onPlay:["▶️","Po zagraniu"],onActivate:["👆","Zdolność (aktywna)"],onEvolve:["🧬","Po ewolucji"],onBench:["🪑","Po wejściu na Ławkę"],onKO:["💀","Po Znokautowaniu"],passive:["♾️","Ciągły"],
/* @endif */
 once_per_turn:["①","Raz na turę"],discard_hand:["🗑️",p=>`Odrzuć z ręki: ${nn(p.n)}`],
 flip:["🪙",p=>p.until?"Rzucaj monetą aż do reszki":`Rzuć monetą ×${p.n}${p.each?" za każdy: "+p.each:""}`],
 damage:["💥",p=>p.text?`Obrażenia: ${p.text}`:`Obrażenia ${p.n}${p.mod==="+"?"+":p.mod==="×"||p.mod==="x"?"×":p.mod==="-"?"−":""}`],damage_plus:["➕",p=>`+${p.n} obrażeń`],
 damage_per:["✖️",p=>`${p.less?"−":p.more?"+":""}${p.n} obrażeń za każdy: ${p.each==="heads"?"orzeł":p.each}`],damage_to:["🎯",p=>`${p.also?"Dodatkowo ":""}${p.n} obrażeń → ${tl(p.target)}`],self_damage:["🩸",p=>`${p.n} obrażeń sobie`],counters:["🔴",p=>`${p.n} znaczników obrażeń → ${tl(p.target)}`],
 damage_ignores:["🛡️",p=>`Obrażenia ignorują: ${p.what}`],attack_fails:["🚫","Atak nic nie robi"],heal:["💚",p=>`Lecz ${p.n===99?"wszystko":p.n} → ${tl(p.target)}`],
 discard_energy:["⚡",p=>`Odrzuć Energię (${p.n===99?"wszystkie":p.n}${p.type&&p.type!=="any"?", "+p.type:""}) z: ${tl(p.from)}`],mill:["📤",p=>`Odrzuć ${p.n} z wierzchu talii ${p.who==="opp"?"rywala":"swojej"}`],discard_random:["🎲","Odrzuć losową kartę z ręki rywala"],discard_tools:["🔧",p=>`Odrzuć Narzędzia z: ${tl(p.from)}`],discard_card:["🗑️",p=>`Odrzuć: ${p.what}`],discard_self:["🗑️","Odrzuć tę kartę z gry"],
 draw:["🃏",p=>`Dobierz ${p.n}`],draw_until:["🃏",p=>`Dobierz do ${p.n} kart w ręce`],shuffle_deck:["🔀","Przetasuj talię"],hand_to_deck:["↩️","Ręka → talia"],shuffle_rest_to_deck:["🔀","Reszta → talia (tasuj)"],to_deck:["↩️","→ talia"],reveal_hand:["👁️","Rywal pokazuje rękę"],
 look_top:["🔍",p=>`Zobacz górne ${p.n} kart${p.who==="opp"?" rywala":""}`],choose_cards:["🔎",p=>`Wybierz ${p.min===p.max?p.max:"do "+p.max} z talii: ${p.filter}`],move_card:["📥",p=>`Przenieś ${p.ref?"wybrane":p.what||""} → ${p.to||""}${p.reveal?" (pokaż)":""}`],attach:["🔌",p=>`Dołącz ${p.ref?"wybrane":p.what||""} → ${tl(p.to)}`],
 switch_self:["🔁",p=>`Zamień z: ${tl(p.with)}`],switch_gust:["🧲",p=>p.pick==="opp"?"Wypchnij Aktywnego rywala":`Przeciągnij: ${tl(p.target)}`],status:["☠️",p=>`Stan: ${(p.s||[]).join(" + ")} → ${p.who==="opp"?"rywal":"ten Pokémon"}`],
 lock:["⛔",p=>`Blokada: ${p.what} (${p.who||""}, ${p.turn==="opp_next"?"tura rywala":"moja następna"})`],shield:["🛡️",p=>p.all?"Zapobiegaj całym obrażeniom (tura rywala)":`−${p.less} obrażeń (${p.turn==="passive"?"stale":"tura rywala"})`],debuff:["📉",p=>`Ataki rywala −${p.lessDamage}`],next_turn_effect:["⏳",p=>`${p.turn==="opp_next"?"W turze rywala":"W mojej następnej turze"}: ${p.text}`],
 opp_chooses:["🧑",p=>`Rywal wybiera: ${p.text}`],play_as_pokemon:["🎴",p=>`Gra jako Podstawowy ${p.hp} PŻ ${p.type}`],immune:["✨",p=>`Odporny: ${p.what}`],provides_energy:["🔋",p=>`Daje Energię: ${p.types}`],hp_bonus:["❤️",p=>`+${p.n} PŻ`],restriction:["⛔",p=>`Nie może: ${p.text}`],
 may:["❓","Możesz (Tak/Nie)"],reorder_top:["↕️","Ułóż w dowolnej kolejności"],choose_random:["🎲",p=>`Losowo ${p.n} z ręki rywala`],choose_mon:["👉",p=>`Wybierz ${p.n}: ${p.what}`],per_heads:["🪙","Za każdy orzeł"],damaged_by_attack:["❔",p=>`Jeśli ten Pokémon dostanie obrażenia od ataku${p.active?" (jako Aktywny)":""}`],on_attach:["🔌",p=>`Po dołączeniu do: ${p.to}`],may_use:["❓","Możesz użyć zdolności"],only_if:["⛔",p=>`Tylko jeśli: ${p.what}`],prevent:["🛡️",p=>`Zapobiegaj: ${p.text}`],evolve:["🧬","Ewoluuj wybraną kartą"],discard_rest:["🗑️","Odrzuć resztę"],to_deck_bottom:["⤵️","Na spód talii"],first_turn_ok:["1️⃣","Można użyć w 1. turze"],copy_attack:["📋","Skopiuj atak Aktywnego rywala"],end_turn:["⏹️","Koniec tury"],knock_out:["☠️",p=>`Znokautuj: ${tl(p.target)}`],take_prizes:["🏆",p=>`Weź ${p.n} Nagród`],shield:["🛡️",p=>p.all?"Zapobiegaj całym obrażeniom (tura rywala)":`${p.who&&p.who!=="self"?p.who+": ":""}−${p.less} obrażeń (${p.turn==="passive"?"stale":"tura rywala"})`],no_retreat:["🚶",p=>`Brak kosztu wycofania: ${p.who}`],cost_reduce:["💸",p=>`Atak tańszy: ${p.who}${p.each?" za każdy "+p.each:""}`],damage_bonus:["➕",p=>`${p.who}: +${p.n} obrażeń${p.extra?" "+p.extra:""}`],did:["✔️","Jeśli to zrobisz"],coin_heads:["🪙","Orzeł"],coin_tails:["🪙","Reszka"],coins_all_heads:["🪙","Wszystkie orły"],coins_all_tails:["🪙","Wszystkie reszki"],
 cond:["❔",p=>`Jeśli: ${p.text}`],opp_active_ex:["❔","Jeśli Aktywny rywala to ex"],opp_has_damage:["❔","Jeśli Aktywny rywala ma obrażenia"],self_has_damage:["❔","Jeśli ten Pokémon ma obrażenia"],hand_empty:["❔","Jeśli ręka pusta"],
 hand_size:["❔",p=>`Jeśli ręka ${p.cmp==="more"?"≥":"≤"} ${p.n}`],prizes_more:["❔","Jeśli masz więcej Nagród"],prizes_less:["❔","Jeśli masz mniej Nagród"],self_in_active:["❔","Jeśli jest Aktywny"],self_on_bench:["❔","Jeśli na Ławce"],stadium_in_play:["❔","Jeśli Stadion w grze"],no_stadium:["❔","Jeśli brak Stadionu"],
 opp_status:["❔",p=>`Jeśli Aktywny rywala: ${p.s}`],self_energy_ge:["❔",p=>`Jeśli ≥${p.n} Energii${p.t?" "+p.t:""}`],self_has_energy:["❔",p=>`Jeśli ma Energię ${p.t}`],bench_ge:["❔",p=>`Jeśli Ławka ≥ ${p.n}`],opp_bench_ge:["❔",p=>`Jeśli Ławka rywala ≥ ${p.n}`],opp_active_basic:["❔","Jeśli Aktywny rywala jest Podstawowy"],prizes_le:["❔",p=>`Jeśli Nagród ≤ ${p.n}`],opp_prizes_le:["❔",p=>`Jeśli Nagród rywala ≤ ${p.n}`],went_second:["❔","Jeśli grasz drugi"],first_turn:["❔","Jeśli pierwsza tura"],self_status:["❔","Jeśli ma Stan"],
 lasting:["⏳",p=>`Efekt trwający do końca następnej tury rywala (ta instancja Pokémona; kończy się po zejściu na Ławkę, ewolucji lub opuszczeniu gry)`],engine:["⚙️",p=>`Silnik: ${(p.keys||[]).join(", ")}`],raw_unparsed:["❗","Nierozpoznane"]};
const nn=n=>n===99?"wszystkie":n;
const TLT={self:"ten Pokémon",opp_active:"Aktywny rywala",my_active:"mój Aktywny",attacker:"atakujący Pokémon","my_bench:1":"1 z mojej Ławki",my_bench:"moja Ławka","my_bench:all":"cała moja Ławka","opp_bench:1":"1 z Ławki rywala","opp_bench:2":"2 z Ławki rywala","opp_bench:all":"Ławka rywala","opp_bench:spread":"Ławka rywala (dowolnie)","my_any:1":"1 mój Pokémon",my_all:"wszystkie moje","opp_any:1":"1 Pokémon rywala",opp_all:"wszystkie Pokémony rywala"};
const tl=t=>TLT[t]||String(t==null?"":t);
const TGL={opp_active:"aktywny rywala",this:"ten Pokémon",my_active:"mój Aktywny",attacker:"atakujący Pokémon",opp_bench_any:"1 Pokémon z Ławki rywala",opp_bench_each:"każdy Pokémon na Ławce rywala",my_bench_each:"każdy Pokémon na mojej Ławce",my_bench_any:"1 Pokémon z mojej Ławki",each_opp:"każdy Pokémon rywala",each_mine:"każdy mój Pokémon",chosen:"wybrany Pokémon",opp_any:"1 Pokémon rywala",my_any:"1 mój Pokémon"};
const TGOPS=new Set(["damage","damage_plus","damage_per","self_damage","damage_to","counters","heal","status"]);
/* flow-4f-ui-start */
const RWH={damage:"obrażenia","damage+effects":"obrażenia i efekty",effects:"efekty",damage_counters:"znaczniki obrażeń"};
const RCANT={retreat:"wycofać się",evolve:"ewoluować",attack:"atakować",energy_attach:"dołączać Energii"};
const FLB={norb:"bez Rule Box",specialE:"Energia specjalna",tool:"z Narzędziem",hasAbility:"ze zdolnością",v:"V",exv:"ex/V",mega:"Mega",tera:"Tera",basic:"Podstawowy",stage1:"Stage 1",stage2:"Stage 2",evo:"Ewolucja",ex:"ex"};
const flb0=k=>FLB[k]||(/^energy:any$/.test(k)?"z Energią":/^energy:/.test(k)?"Energia {"+k.slice(7)+"}":/^energy_le:/.test(k)?"≤"+k.slice(10)+" Energii":/^type:/.test(k)?"typ {"+k.slice(5).replace("|","}/{")+"}":/^name:/.test(k)?k.slice(5):k);
function rTgtL(t){ if(!t) return "?"; if(t.self) return "ten Pokémon"; const ow={self:"mój",opp:"rywala",both:"obaj gracze"}[t.owner]||t.owner; const z={bench:"Ławka",active:"Aktywny",any:"Pokémony"}[t.zone]||"";
  if(t.desc&&/rywal \(z ręki\)/.test(t.desc)) return t.desc; const fl=(t.filt||[]).map(flb).join(", "); return `${z} · ${ow}${fl?" ["+fl+"]":""}`; }
function rSrcL(q){ const s=q.source; if(!s) return ""; const KL={attack_damage:"obrażenia z ataków",attack_effect:"efekty ataków",ability:"zdolności",trainer:"Trenerzy",any:"dowolne źródło"};
  const k=(s.kinds||[]).map(x=>KL[x]||x).join(" + "); const ow=s.owner==="opp_of_target"?"od rywala celu":s.owner==="same_as_target"?"od właściciela celu":""; const fl=(s.filt||[]).map(flb).join(", ");
  return `${k}${ow?" · "+ow:""}${s.self?" · ten Pokémon":""}${s.zone==="active"?" · Aktywny":""}${fl?" ["+fl+"]":""}${s.guess?" ~":""}`; }
function RLAB0(p){ switch(p.op){
  case "prevent": return `Zapobiegaj: ${RWH[p.what]||p.what}${p.dmgGe!=null?` (≥${p.dmgGe})`:""}`;
  case "reduce": return p.what==="retreat_cost"?(p.n>=99?"Koszt wycofania: 0":`Koszt wycofania −${p.n}`):`Obrażenia −${p.n}`;
  case "increase": return `Obrażenia +${p.n}`;
  case "cant": if(p.what==="play_card") return `Nie może zagrać: ${(p.kinds||[]).map(k=>({Item:"Item",Tool:"Narzędzie",Stadium:"Stadion",Supporter:"Supporter",ACE:"ACE SPEC"}[k]||k)).join(", ")}`;
    if(p.what==="status") return `Odporny na stany: ${(p.sts||[]).map(x=>x==="all"?"wszystkie":x).join(", ")}`; return `Nie może: ${RCANT[p.what]||p.what}`; }
  return p.op+" "+p.what; }
/* @if cf11 */
Object.assign(OP,{x35:["🧩",p=>"efekt 3.5a: "+p.k],accel_ab:["⚡",p=>"przyłącz Energię (zdolność)"],accel_do:["⚡",p=>`przyłącz Energię z kupki (${p.A&&p.A.n})`],snipe:["🎯",p=>`${p.d} obrażeń → ${p.n} z Pokémonów rywala`],rule:["📐",p=>RLAB(p)],damage_to:["🎯",p=>`${p.also?"Dodatkowo ":""}${p.n} obrażeń`],counters:["🔴",p=>`${p.n} znaczników obrażeń`],heal:["💚",p=>`Lecz ${p.n===99?"wszystko":p.n}`],status:["☠️",p=>`Stan: ${(p.s||[]).join(" + ")}`]});
/* @else */
Object.assign(OP,{rule:["📐",p=>RLAB(p)],damage_to:["🎯",p=>`${p.also?"Dodatkowo ":""}${p.n} obrażeń`],counters:["🔴",p=>`${p.n} znaczników obrażeń`],heal:["💚",p=>`Lecz ${p.n===99?"wszystko":p.n}`],status:["☠️",p=>`Stan: ${(p.s||[]).join(" + ")}`]});
/* @endif */
const opLabel=n=>{ const o=OP[n.op]; if(!o) return n.op+" "+JSON.stringify(n.params||{}); return typeof o[1]==="function"?o[1](n.params||{}):o[1]; };
/* drugi wiersz klocka: cel (→) i dla reguł źródło (⇠) – osobne kolory (--fl-tg, --fl-sg) */
function opRows0(n){ const q=n.params||{}; if(n.op==="rule") return {tg:rTgtL(q.target)+(q.target&&q.target.guess?" ~":""),src:rSrcL(q)};
  if(TGOPS.has(n.op)){ const t=q.tgt||(["damage_to","counters","heal"].includes(n.op)?q.target:null); if(!t) return {}; return {tg:(TGL[t]||tl(t))+(q.tgtGuess?" ~":"")+(q.noWR?" (bez Słabości/Odporności)":"")}; } return {}; }
/* flow-4f-ui-end */

const opIcon=n=>(OP[n.op]||[n.cat==="raw_unparsed"?"❗":"▫️"])[0];
const esc2=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const SYMI={Grass:"G",Fire:"R",Water:"W",Lightning:"L",Psychic:"P",Fighting:"F",Darkness:"D",Metal:"M",Dragon:"N",Colorless:"C",Fairy:"Y"};
const FL_EICON={G:'<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="#fff" d="M13.5 2.5C8 2.5 3.5 6 3 12c0 .6.4 1 1 1 6-.5 9.5-5 9.5-10.5zM5.2 10.8C6.4 8.2 8.2 6.4 10.8 5.2c-.8 2.4-2.8 4.6-5.6 5.6z"/></svg>',R:'<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="#fff" d="M8.5 1.5C7 4.2 4.5 6 4.5 9.2a3.5 3.5 0 0 0 7 0c0-1.5-.6-2.7-1.4-3.7-.1 1-.6 1.7-1.3 2 .4-1.8.2-3.9-.3-6z"/></svg>',W:'<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="#fff" d="M8 2C5.2 6.1 4 8.1 4 10a4 4 0 0 0 8 0c0-1.9-1.2-3.9-4-8z"/></svg>',L:'<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="#222" d="M9.5 1.5 4 9h4l-1.5 5.5L12 7H8l1.5-5.5z"/></svg>',P:'<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="#fff" d="M1.5 8S4.2 3.8 8 3.8 14.5 8 14.5 8 11.8 12.2 8 12.2 1.5 8 1.5 8zm6.5 2.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z"/><circle cx="8" cy="8" r="1" fill="#a24fb8"/></svg>',F:'👊',D:'🌑',M:'<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="#e2e6ea" stroke="#4f565e" stroke-width="1" d="M8 1.8 2.8 4v4.1c0 3.2 2.2 5.3 5.2 6.2 3-.9 5.2-3 5.2-6.2V4L8 1.8z"/></svg>',C:'<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="#fff" stroke="#777" stroke-width="1.2"/></svg>',N:'🐉',Y:'✨'};const costH=a=>(a||[]).map(x=>{const k=SYMI[x]||"C";return `<i class="fl-en e${k}" title="${x}" aria-label="${x}">${FL_EICON[k]||k}</i>`;}).join("");
const KIND={attack:"Atak",ability:"Zdolność",trainer:"Trener",tool:"Narzędzie",stadium:"Stadion",energy:"Energia"};
const STL={full:"pełny",partial:"częściowy",raw:"raw",none:"brak efektów"};
function srcHtml(e){ if(!e.sents.length) return `<span class="fl-muted">(bez tekstu)</span>`; return e.sents.map((x,i)=>`<span class="fl-s st-${x.st}" data-fs="${i}">${esc2(x.t)}</span>`).join(" "); }
/* flow-4g1-ui-start */
/* 4G-1: widok karty, klocki z chipami slotów (czasownik · obiekt · z/do · cel · źródło · warunek), Graf SVG z węzłami rosnącymi wg treści */
const G1Z={hand:"ręka",deck:"talia",discard:"odrzucone",bench:"Ławka",active:"Aktywny",prizes:"Nagrody",top:"wierzch talii",bottom:"spód talii",opp_hand:"ręka rywala"};
const g1z=(z,w)=>(G1Z[z]||String(z==null?"":z))+(w==="opp"?" rywala":"");
function chipsOf0(n){ const q=n.params||{}, lab=opLabel(n), N=x=>x===99?"wszystkie":x; let v=null; const ch=[]; const C=(k,t)=>{ if(t!=null&&t!=="") ch.push([k,String(t)]); };
  if(n.cat==="if"&&/^Jeśli/.test(lab)){ v="Jeśli"; C("cd",lab.replace(/^Jeśli:?\s*/,"")); return {v,ch}; }
  switch(n.op){
    case "only_if": v="Tylko jeśli"; C("cd",q.what); break;
    case "discard_hand": v="Odrzuć"; C("ob",N(q.n)); C("fr","z: ręka"); break;
    case "discard_card": v="Odrzuć"; C("ob",q.what); break;
    case "discard_energy": v="Odrzuć"; C("ob","Energia ×"+N(q.n)+(q.type&&q.type!=="any"?" "+q.type:"")); C("fr","z: "+tl(q.from)); break;
    case "discard_tools": v="Odrzuć"; C("ob","Narzędzia"); C("fr","z: "+tl(q.from)); break;
    case "mill": v="Odrzuć"; C("ob",q.n+" kart"); C("fr","z: wierzch talii"+(q.who==="opp"?" rywala":"")); break;
    case "draw": v="Dobierz"; C("ob",q.n+" kart"); C("fr","z: talia"); break;
    case "draw_until": v="Dobierz"; C("ob","do "+q.n+" kart w ręce"); C("fr","z: talia"); break;
    case "look_top": v="Zobacz"; C("ob","górne "+q.n+" kart"); C("fr","z: talia"+(q.who==="opp"?" rywala":"")); break;
    case "choose_cards": v="Wybierz"; C("ob",(q.min===q.max?q.max:"do "+q.max)+"× "+q.filter); C("fr","z: "+g1z(q.zone||"deck",q.who==="opp"?"opp":"")); break;
    case "choose_mon": v="Wybierz"; C("ob",q.n+"× "+q.what); break;
    case "move_card": v="Przenieś"; C("ob",q.ref?"wybrane":q.what); if(q.from) C("fr","z: "+g1z(q.from)); C("to","do: "+g1z(q.to)); if(q.reveal) C("ob","pokaż rywalowi"); break;
    case "attach": v="Dołącz"; C("ob",q.ref?"wybrane":q.what); C("to","do: "+tl(q.to)); break;
    case "switch_self": v="Zamień"; C("fr","z: "+tl(q.with)); break;
    case "heal": v="Lecz"; C("ob",q.n===99?"wszystko":q.n); break;
    case "counters": v="Połóż"; C("ob",q.n+" znaczników obrażeń"); break;
    case "damage_to": v="Obrażenia"; C("ob",(q.also?"dodatkowo ":"")+q.n); break;
    case "self_damage": v="Obrażenia"; C("ob",q.n); C("to","do: ten Pokémon"); break;
    case "status": v="Stan"; C("ob",(q.s||[]).join(" + ")); break;
    case "lock": v="Blokada"; C("ob",q.what); C("fr",q.who?"kto: "+({self:"ten Pokémon",opp:"rywal"}[q.who]||q.who):""); C("to",q.turn==="opp_next"?"tura rywala":"moja następna"); break;
    case "shuffle_deck": v="Przetasuj"; C("ob","talię"); break;
    default: { if(n.cat==="trigger"||n.cat==="raw_unparsed"||n.op==="engine") return null; const m=lab.match(/^([^\s:]+:?)\s*(.*)$/); if(!m) return null; v=m[1]; if(m[2]) C("rest",m[2]); } }
  return {v,ch}; }
const E_NAME={G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",N:"Dragon",C:"Colorless",Y:"Fairy"};
const g1c=(k,t)=>{ const h=esc2(t).replace(/\{([GRWLPFDMNCY])\}/g,(_,c)=>costH([E_NAME[c]])); return k==="rest"?`<span class="fl-rest">${h}</span>`:`<span class="fl-ch fl-${k}">${h}</span>`; };
function nodeHtml(n){ const lab=opLabel(n); const cls=`fl-n c-${n.cat} st-${n.st}${n.loose?" loose":""}`;
  if(n.cat==="raw_unparsed") return `<div class="${cls}" data-fs="${n.s}"><b>❗ raw_unparsed</b><span class="fl-q">„${esc2(n.params.text)}”</span></div>`;
  if(n.op==="engine") return `<div class="${cls}" data-fs="${n.s}"><b>⚙️ rozumie silnik</b><span class="fl-q">„${esc2(n.params.text)}”</span><span class="fl-k">${esc2((n.params.keys||[]).join(", "))}</span></div>`;
  const cs=chipsOf(n); const rw=opRows(n);
  const main=cs?`<b class="fl-v">${esc2(cs.v)}</b>${cs.ch.map(([k,t])=>g1c(k,t)).join("")}`:esc2(lab);
  const a=rw.tg?`<span class="fl-tg" title="cel">→ ${esc2(rw.tg)}</span>`:"", b=rw.src?`<span class="fl-sg" title="źródło">⇠ ${esc2(rw.src)}</span>`:"";
  return `<div class="${cls}" data-fs="${n.s==null?"":n.s}"><span class="fl-i">${opIcon(n)}</span><span class="fl-b"><span class="fl-t">${main}</span>${a||b?`<span class="fl-r2">${a}${b}</span>`:""}</span>${n.loose?`<em class="fl-lz" title="parametr jako luźny tekst">~</em>`:""}</div>`; }
/* Stos Klocków: kolejność węzłów + głębokość z edges (then/else) */
function stackHtml0(e){ const by=Object.fromEntries(e.nodes.map(n=>[n.id,n])); const kids={}; for(const ed of e.edges){ (kids[ed.from]=kids[ed.from]||[]).push(ed); }
  const out=[]; const walk=(id,depth,lbl)=>{ const n=by[id]; if(!n) return; out.push(`<div class="fl-row" style="--d:${depth}">${lbl?`<div class="fl-br">${lbl}</div>`:""}${nodeHtml(n)}</div>`); const ks=kids[id]||[]; const th=ks.find(k=>k.out==="then"), el=ks.find(k=>k.out==="else"), nx=ks.find(k=>k.out==="flow");
    if(th) chain(th.to,depth+1,"TAK ↓"); if(el) chain(el.to,depth+1,"NIE ↓"); if(nx) walk(nx.to,depth,""); };
  const chain=(id,depth,lbl)=>{ walk(id,depth,lbl); };
  walk(e.nodes[0].id,0,""); return `<div class="fl-stack">${out.join("")}</div>`; }
/* Graf SVG: węzły rosną wg treści (zawijanie wierszy bez ucinania), wysokość wiersza siatki = najwyższy węzeł w wierszu */
function g1wrap(toks,K){ const lines=[]; let cur=[],len=0; const push=()=>{ if(cur.length) lines.push(cur); cur=[]; len=0; };
  for(const tk of toks){ if(tk.nl) push(); for(let w of String(tk.t).split(/\s+/).filter(Boolean)){ while(w.length>K){ if(len) push(); cur.push({t:w.slice(0,K),c:tk.c}); w=w.slice(K); push(); }
      if(len&&len+1+w.length>K) push(); const sp=len?" ":""; cur.push({t:sp+w,c:tk.c}); len+=sp.length+w.length; } }
  push(); return lines; }
function graphHtml(e){ const R2=e.nodes.map(n=>opRows(n)); const hasR=R2.some(r=>r.tg||r.src); const W=hasR?212:196,GX=30,GY=14,LH=15,PAD=14; const K=Math.floor((W-26)/6.7);
  const info=e.nodes.map((n,i)=>{ const rw=R2[i]; const toks=[]; let lab;
    if(n.cat==="trigger") toks.push({t:(OP[n.op]||[,n.op])[1],c:"fl-gv"});
    else if(n.cat==="raw_unparsed") toks.push({t:n.params.text,c:""});
    else if(n.op==="engine") toks.push({t:"silnik: "+(n.params.keys||[]).join(","),c:""});
    else { const cs=chipsOf(n); if(cs){ toks.push({t:cs.v,c:"fl-gv"}); for(const [k,t] of cs.ch) toks.push({t,c:k==="cd"?"fl-gc":k==="rest"?"":"fl-go"}); } else toks.push({t:opLabel(n),c:""}); }
    if(rw.tg) toks.push({t:"→ "+rw.tg,c:"fl-gt",nl:1}); if(rw.src) toks.push({t:"⇠ "+rw.src,c:"fl-gs",nl:1});
    const lines=g1wrap(toks,K); return {lines,h:Math.max(40,lines.length*LH+PAD)}; });
  const rowH=[]; e.nodes.forEach((n,i)=>{ rowH[n.y]=Math.max(rowH[n.y]||0,info[i].h); }); const rowY=[]; let acc=6; for(let y=0;y<Math.max(1,e.rows);y++){ rowY[y]=acc; acc+=(rowH[y]||40)+GY; }
  const wd=e.cols*(W+GX)+12, ht=acc;
  const pos=Object.fromEntries(e.nodes.map((n,i)=>[n.id,{x:n.x*(W+GX)+6,y:rowY[n.y],h:info[i].h}]));
  let sv=`<svg class="fl-svg" width="${wd}" height="${ht}" viewBox="0 0 ${wd} ${ht}" role="img" aria-label="Graf działania karty">`;
  for(const ed of e.edges){ const a=pos[ed.from], b=pos[ed.to]; if(!a||!b) continue; const x1=a.x+W, y1=a.y+a.h/2, x2=b.x, y2=b.y+b.h/2; const br=ed.out==="then"||ed.out==="else"||/^opt\d+$/.test(ed.out);
    const x1b=br?a.x+W/2:x1, y1b=br?a.y+a.h:y1; const d=br?`M${x1b},${y1b} C${x1b},${y2} ${x2-30},${y2} ${x2},${y2}`:`M${x1},${y1} C${x1+22},${y1} ${x2-22},${y2} ${x2},${y2}`;
    sv+=`<path d="${d}" class="fl-e${br?" br-"+ed.out:""}"/>`; if(br) sv+=`<text x="${x2-26}" y="${y2-5}" class="fl-el">${/^opt/.test(ed.out)?String(+ed.out.slice(3)+1):ed.out==="then"?"TAK":"NIE"}</text>`; }
  for(const n of e.nodes){ if(n.cat!=="choice") continue; const tail=e.edges.find(x=>x.from===n.id&&x.out==="flow"); const tp=tail&&pos[tail.to]; if(!tp) continue; for(const o of (n.params.options||[])){ const last=o.path&&o.path[o.path.length-1]; const lp=last&&pos[last]; if(!lp) continue; const x1=lp.x+W,y1=lp.y+lp.h/2,x2=tp.x,y2=tp.y+tp.h/2; sv+=`<path d="M${x1},${y1} C${x1+22},${y1} ${x2-22},${y2} ${x2},${y2}" class="fl-e join"/>`; } }
  e.nodes.forEach((n,i)=>{ const p=pos[n.id], rw=R2[i], inf=info[i];
    const txt=inf.lines.map((ln,j)=>{ const runs=[]; for(const r of ln){ const l=runs[runs.length-1]; if(l&&l.c===r.c) l.t+=r.t; else runs.push({t:r.t,c:r.c}); }
      return runs.map((r,k)=>`<tspan${k===0?` x="14" dy="${j?LH:0}"`:""}${r.c?` class="${r.c}"`:""}>${k>0&&!/^\s/.test(r.t)?" ":""}${esc2(r.t)}</tspan>`).join(""); }).join("");
    sv+=`<g class="fl-g c-${n.cat} st-${n.st}${n.loose?" loose":""}" data-fs="${n.s==null?"":n.s}" transform="translate(${p.x},${p.y})"><rect width="${W}" height="${inf.h}" rx="9"/><rect class="bar" width="6" height="${inf.h}" rx="3"/><text x="14" y="${Math.round(PAD/2)+11}" xml:space="preserve">${txt}</text>${n.loose?`<text class="fl-gz" x="${W-8}" y="14" text-anchor="end">~</text>`:""}<title>${esc2((n.cat==="raw_unparsed"?n.params.text:opLabel(n))+(rw.tg?" → "+rw.tg:"")+(rw.src?" ⇠ "+rw.src:""))}</title></g>`; });
  return `<div class="fl-gwrap">${sv}</svg></div>`; }
/* widok karty: obraz z Pokédexu (arkusze miniatur/dużych), dotknięcie → przypięty podgląd (gbZoomShow) */
function picHtml(c,w){ let pid=null; try{ pid=bestPrint(c); }catch(x){} const p=pid&&PRINTS[pid]; if(!p||!p.im) return "";
  return `<button type="button" class="fl-pic fl-pic-${w}" data-flpic data-gbz="${esc2(pid)}" aria-label="Podgląd karty: ${esc2(c.n)}" title="Dotknij, aby powiększyć" style="${bg(p,"l")}"></button>`; }
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("[data-flpic]"); if(!b) return; e.preventDefault(); gbZoomShow(b,true); });
/* flow-4g2-ui-start */
/* 4G-2: opis slotów po polsku (chipy), blok choice (Stos: akordeon z wciętymi gałęziami; Graf: rozwidlenie i złączenie) */
const S2Z={hand:"ręka",deck:"talia",discard:"odrzucone",in_play:"w grze",prizes:"Nagrody",looked:"podejrzane karty",deck_top:"wierzch talii",deck_bottom:"spód talii",bench:"Ławka",active:"Aktywny",mon:"Pokémon"};
const S2K={pokemon:"Pokémon",energy:"Energia",card:"karta",counter:"znaczniki obrażeń",attack:"atak",prize:"Nagroda",coin:"moneta",retreat_cost:"koszt wycofania"};
const S2S={Item:"Item",Supporter:"Supporter",Tool:"Narzędzie",Stadium:"Stadion"};
const s2n=(w)=>w.count==null?"":w.count===99?(w.upto?"dowolnie ":"wszystkie "):(w.upto?"do "+w.count+"× ":w.count+"× ");
function s2what(w){ if(!w) return ""; if(w.ref==="sel") return "wybrane"; if(w.ref==="other") return "druga karta"; if(w.ref==="this_card") return "ta karta"; if(w.ref==="discarded") return "odrzucone w ten sposób"; if(w.ref==="this") return "ten Pokémon"+(w.withAttached?" i dołączone karty":"");
  if(w.kind==="multi") return (w.count!=null?s2n(w):"")+w.list.map(s2what).join(w.mode==="or"?" lub ":w.mode==="combination"?" i/lub ":", ");
  if(w.attack) return "atak "+w.attack; if(w.act) return {play:"zagrać",retreat:"wycofać się",attack:"atakować",use_same_attack:"użyć tego samego ataku",use:"użyć"}[w.act]+(w.filt?": "+s2what(w.filt):"");
  const P=[]; if(w.sub==="basic") P.push("podstawowa"); else if(w.sub==="special") P.push("specjalna"); if(w.stage) P.push({Basic:"Podstawowy","Stage 1":"Stage 1","Stage 2":"Stage 2",Evolution:"Ewolucja"}[w.stage]||w.stage);
  if(w.ptype&&w.ptype.length) P.push(w.ptype.map(x=>"{"+x+"}").join("/")); if(w.ptypeNot) P.push("nie {"+w.ptypeNot+"}"); if(w.tags) P.push(w.tags.join(" "));
  let k=w.kind==="trainer"?(S2S[w.sub]||"Trener"):(S2K[w.kind]||""); if(w.name) P.push(w.name+(/'s$/.test(w.name)?"":"")); const Q=[];
  if(w.norb) Q.push("bez Rule Box"); if(w.hpLe!=null) Q.push("≤"+w.hpLe+" PŻ"); if(w.energyGe!=null) Q.push("z ≥"+w.energyGe+" Energii"); if(w.hurt) Q.push("z obrażeniami"); if(w.hasEnergy) Q.push("z Energią "+(w.hasEnergy==="any"?"":w.hasEnergy)); if(w.hasTool) Q.push("z Narzędziem");
  if(w.ability) Q.push("ze zdolnością"+(w.ability==="any"?"":" "+w.ability)); if(w.evolvesFrom) Q.push("ewolucja z: "+w.evolvesFrom); if(w.nameHas) Q.push("„"+w.nameHas+"” w nazwie"); if(w.differentTypes) Q.push("różnych typów"); if(w.pos) Q.push(w.pos==="bench"?"na Ławce":"Aktywny"); if(w.taken) Q.push("zabrane"); if(w.attachedTo) Q.push("dołączone do: "+s2zone(w.attachedTo));
  return (s2n(w)+P.join(" ")+" "+k+(Q.length?" ("+Q.join(", ")+")":"")).replace(/\s+/g," ").trim(); }
function s2zone0(z){ if(!z) return ""; if(z.ref&&z.zone==="mon"&&!z.pos&&!z.n){ return {this:"ten Pokémon",attacker:"atakujący Pokémon",chosen:"wybrany Pokémon",defending:"Aktywny rywala",new_active:"nowy Aktywny rywala"}[z.ref]||z.ref; }
  if(z.ref==="defending"||z.ref==="new_active") return z.ref==="new_active"?"nowy Aktywny rywala":"Aktywny rywala"; if(z.ref==="chosen_each") return "każdy wybrany Pokémon";
  const ow=z.owner==="opp"?"rywala":z.owner==="both"?"obaj gracze":"mój"; if(z.zone!=="mon") return (S2Z[z.zone]||z.zone)+(z.owner==="opp"?" rywala":z.owner==="both"?" (obaj)":"");
  const pos=z.pos==="bench"?"Ławka":z.pos==="active"?"Aktywny":"Pokémon"; const f=z.alts?z.alts.map(a=>s2what(Object.assign({},a,{pos:undefined}))).join(" lub "):(z.filt?s2what(z.filt):""); const x=[];
  if(z.n!=null&&z.n!==99) x.push((z.upto?"do ":"")+z.n+"×"); else if(z.n===99) x.push("każdy"); x.push(pos+" "+ow+(z.other?" (inny)":"")); if(f) x.push("["+f.replace(/ Pokémon$/,"")+"]");
  if(z.hpLeRemaining!=null) x.push("[zostało ≤"+z.hpLeRemaining+" PŻ]"); if(z.energyGe!=null) x.push("[≥"+z.energyGe+" Energii]"); if(z.hurt) x.push("[z obrażeniami]"); if(z.norb) x.push("[bez Rule Box]"); if(z.how==="spread") x.push("(dowolnie)"); if(z.recover) x.push("+ wylecz stany"); if(z.timing) x.push("po ataku");
  if(z.each) x.push("za każdy: "+s2per(z.each)); return x.join(" "); }
function s2per(e){ if(!e) return ""; return (e.what?s2what(e.what):"")+(e.on?" na: "+s2zone(e.on):"")+(e.from?" z: "+s2zone(e.from):""); }
function s2cond0(c){ if(!c) return ""; const on={this:"ten Pokémon",active:"mój Aktywny",my_active:"mój Aktywny",my_bench:"moja Ławka"};
  switch(c.k){ case "ko_last_turn": return "mój Pokémon"+(c.filt?" ["+s2what(c.filt)+"]":"")+" został Znokautowany w ostatniej turze rywala"+(c.by==="attack_damage"?" przez atak":""); case "self_would_ko": return "ten Pokémon miałby zostać Znokautowany obrażeniami z ataku";
    case "energy_ge": return (on[c.on]||c.on)+(c.n===0?" nie ma Energii":" ma ≥"+c.n+(c.extra?" dodatkowych":"")+" Energii"+(c.ptype?" "+c.ptype:"")); case "damage_ge": return (on[c.on]||c.on)+(c.n===0?" nie ma obrażeń":" ma ≥"+c.n+" znaczników obrażeń");
    case "has_energy": return "ten Pokémon ma Energię "+s2what(c.what).replace(/^Energia ?/,""); case "has_ability": return (on[c.on]||c.on)+" ma zdolność "+c.name; case "moved_to_active": return "ten Pokémon wszedł z Ławki na Aktywne w tej turze";
    case "did_in_this_way": return c.what==="yes"?"zrobiono to":c.what==="not"?"nie da się tego zrobić":"zrobiono: "+c.what; case "is": return s2zone(c.on)+" jest: "+s2what(c.filt);
    case "has": return (c.who==="opp"?"rywal ":"")+(c.neg?"brak: ":"jest: ")+s2what(Object.assign({},c.what,{count:c.n>1?c.n:undefined}))+" ("+(S2Z[c.zone]||c.zone)+(c.cmp==="le"?", co najwyżej":c.cmp==="eq"?", dokładnie":"")+")";
    case "cards_in": return "w "+S2Z[c.zone]+" jest "+(c.cmp==="le"?"≤":"≥")+c.n+" kart"; case "has_all": return c.names.join(" i ")+" na Ławce"; case "damaged_by_attack": return "mój Aktywny {"+c.ptype+"} dostał obrażenia z ataku";
    case "opp_prizes_le": return "rywal ma ≤"+c.n+" Nagród"; case "opp_prizes_eq": return "rywal ma dokładnie "+c.n+" Nagród"; case "prizes_more": return "mam więcej Nagród niż rywal"; case "hand_last_card": return "to ostatnia karta w ręce"; case "hand_size": return (c.neg?"nie ":"")+"ręka ma dokładnie "+c.n+" kart";
    case "cost_discard": return "odrzucasz: "+s2what(c.what)+" z ręki"; case "status": return s2zone(c.on)+(c.neg?" nie ma stanu: ":" ma stan: ")+c.s; case "retreat_cost_eq": return s2zone(c.on)+" ma koszt wycofania "+c.n; case "resistance": return s2zone(c.on)+" ma Odporność {"+c.ptype+"}";
    case "energy_in_play_ge": return "≥"+c.n+" Energii {"+c.ptype+"} w grze"; case "played_this_turn": return "zagrano „"+c.name+"” w tej turze"; case "used_last_turn": return "ten Pokémon użył „"+c.name+"” w ostatniej turze"; case "evolved_this_turn": return "ten Pokémon ewoluował z "+c.from+" w tej turze";
    case "heads_ge": return "≥"+c.n+" orłów"; case "has_tool": return "ten Pokémon ma Narzędzie"; case "discarded_by_own_attack": return "karta odrzucona efektem ataku własnego Pokémona"; case "attach_only_to": return "można dołączyć tylko do: "+s2zone(c.to); case "all": return c.list.map(s2cond).join(" i ");
    case "self_in_hand": return "ten Pokémon jest w ręce"; } return c.k; }
const S2V={choose:"Wybierz",move:"Przenieś",attach:"Dołącz",discard:"Odrzuć",damage:"Obrażenia",damage_per:"Obrażenia",damage_plus:"Obrażenia +",heal:"Lecz",counters:"Połóż",prevent:"Zapobiegaj",cant:"Zakaz",lock:"Blokada",hp:"PŻ",on_attach:"Po dołączeniu do",switch:"Zamień",cond:"Jeśli",only_if:"Tylko jeśli"};
function chipsOf1(n){ const q=n.params||{}, S=q.slots; if(n.op==="rule"&&q.cond&&q.cond.k==="target_not"){ const r=chipsOf0(n)||{v:"Reguła",ch:[]}; r.ch=r.ch.concat([["cd","jeśli ten Pokémon nie jest: "+(q.cond.filt||[]).map(flb).join(", ")]]); return r; } if(n.cat==="choice"){ return {v:"Wybierz",ch:(q.options||[]).map((o,i)=>["ob",(i+1)+". "+o.label]).concat(q.mode==="both"?[["rest","(1 opcja albo obie)"]]:[])}; }
  if(!S) return chipsOf0(n); const ch=[]; const C=(k,t)=>{ if(t!=null&&t!=="") ch.push([k,String(t)]); }; const v=S2V[S.verb]; if(!v) return chipsOf0(n);
  switch(S.verb){
    case "choose": C("ob",S.what&&S.what.zone==="mon"?s2zone(S.what):s2what(S.what)); if(S.from) C("fr","z: "+s2zone(S.from)); if(S.use) C("ob","i użyj jako ataku"); if(S.then) C("rest","→ "+(S2V[S.then.verb]||S.then.verb)+(S.then.what?" "+s2what(S.then.what):"")); break;
    case "move": C("ob",s2what(S.what)); if(S.from) C("fr","z: "+s2zone(S.from)); if(S.to) C("to","do: "+s2zone(S.to)+(S.to.how==="shuffle"?" (tasuj)":"")); if(S.reveal) C("ob","pokaż rywalowi"); break;
    case "attach": C("ob",s2what(S.what)); if(S.from) C("fr","z: "+s2zone(S.from)); C("to","do: "+s2zone(S.to)); break;
    case "discard": C("ob",s2what(S.what)); if(S.from) C("fr","z: "+s2zone(S.from)); if(S.cost) C("ob","(koszt)"); if(S.then) C("rest","+ "+(S2V[S.then.verb]||S.then.verb)+(S.then.n!=null?" "+S.then.n:"")); break;
    case "damage_per": C("ob",(q.less?"−":q.more?"+":"")+q.n+" za każdy"); C("fr",s2per(S.per)); break;
    case "cond": case "only_if": return {v,ch:[["cd",s2cond(S.cond)]]};
    case "prevent": C("ob",{damage:"obrażenia",effect:"efekty",effects:"efekty"}[S.what]||S.what); if(S.source) C("fr","od: "+(S.source.owner==="opp"?"ataków rywala":"ataków")+(S.source.filt?" ["+s2what(S.source.filt)+"]":"")); break;
    case "cant": C("ob",s2what(S.what)); C("rest",{opp:"rywal",defending:"Obrońca"}[S.who]||""); break;
    case "lock": C("ob",s2what(S.what)); break;
    case "hp": C("ob",(S.n>0?"+":"")+S.n); break; case "damage_plus": C("ob","+"+S.n); if(S.turn==="this") C("rest","w tej turze"); break;
    case "on_attach": C("ob",s2zone(S.to)); break; case "switch": C("ob",s2zone(S.target)); C("fr","z: "+s2zone(S.with)); break;
    default: return chipsOf0(n); }
  return {v,ch}; }
function opRows(n){ const q=n.params||{}, S=q.slots; if(S&&S.target&&TGOPS.has(n.op)) return {tg:s2zone(S.target)+(q.noWR?" (bez Słabości/Odporności)":"")}; return opRows0(n); }
Object.assign(OP,{choice:["🔀",p=>"Wybierz: "+(p.options||[]).map(o=>o.label).join(" | ")]});
/* Stos Klocków z gałęziami (if: TAK/NIE, choice: akordeon opcji) */
function stackHtml(e){ const by=Object.fromEntries(e.nodes.map(n=>[n.id,n])); const kids={}; for(const ed of e.edges){ (kids[ed.from]=kids[ed.from]||[]).push(ed); }
  const out=[]; const walk=(id,depth,lbl)=>{ const n=by[id]; if(!n) return; out.push(`<div class="fl-row" style="--d:${depth}">${lbl?`<div class="fl-br">${lbl}</div>`:""}${nodeHtml(n)}</div>`); const ks=kids[id]||[]; const nx=ks.find(k=>k.out==="flow");
    if(n.cat==="choice"){ const os=ks.filter(k=>/^opt\d+$/.test(k.out)).sort((a,b)=>+a.out.slice(3)-+b.out.slice(3)); os.forEach((k,i)=>{ const o=(n.params.options||[])[i]||{}; out.push(`<details class="fl-opt" open><summary><b>${i+1}.</b> ${esc2(o.label||"opcja")}</summary>`); walk(k.to,depth+1,""); out.push(`</details>`); });
      if(nx) out.push(`<div class="fl-join" style="--d:${depth}">↳ dalej (wspólne dla każdej opcji)</div>`); }
    else { const th=ks.find(k=>k.out==="then"), el=ks.find(k=>k.out==="else"); if(th) walk(th.to,depth+1,"TAK ↓"); if(el) walk(el.to,depth+1,"NIE ↓"); }
    if(nx) walk(nx.to,depth,""); };
  walk(e.nodes[0].id,0,""); return `<div class="fl-stack">${out.join("")}</div>`; }
/* flow-4g3-ui-start */
/* CardFlow 4G-3: polskie etykiety UI dla nowych wzorców i reguł pasywnych. */
Object.assign(FLB,{rb:"z Rule Box",future:"Future"});
Object.assign(RCANT,{abilities:"zdolności wyłączone",self_ko_abilities:"brak zdolności z KO siebie",tools:"Narzędzia bez efektu",heal:"nie może być leczony"});
Object.assign(TLT,{played:"nowo wystawiony Pokémon"});
Object.assign(TGL,{played:"nowo wystawiony Pokémon"});
function s2zone(z){ if(z&&z.ref==="played") return "nowo wystawiony Pokémon"; return s2zone0(z); }
Object.assign(OP,{
  passive:["♾️",p=>p&&p.cond==="self_in_active"?"Ciągły (gdy Aktywny)":p&&p.cond==="self_on_bench"?"Ciągły (na Ławce)":"Ciągły"],
  once_per_turn:["①",p=>p&&p.firstTurn?"Raz w Twojej 1. turze":p&&p.each==="player"?"Raz na turę każdego gracza":"Raz na turę"],
  ability_limit:["①",p=>p&&p.nameHas?`Max ${p.max}× na turę: zdolność „${p.nameHas}”`:`Max ${p.max}× na turę: ${p.name||"zdolność"}`],
  on_bench_trigger:["🪑","Gdy wchodzi z ręki na Ławkę"],
  first_turn_ok:["1️⃣","Można zagrać nawet zaczynając w 1. turze"],
  look_bottom:["🔍",p=>`Zobacz dolne ${p.n} kart${p.who==="opp"?" rywala":""}`],
  provides_energy:["🔋",p=>`Daje Energię: ${p.types}${p.instead?" (zamiast)":""}`],
  discard_self:["🗑️",p=>p&&p.timing==="turn_end"?"Odrzuć tę kartę na koniec tury (gdy dołączona)":"Odrzuć tę kartę z gry"],
  fewer_prizes:["🏆",p=>`Rywal bierze o ${p.n} mniej kart Nagród`],
  once_per_game:["🔒",p=>`Maksymalnie raz na całą grę (${p.name||"efekt"})`],
  survive_ko:["💪",p=>`Nie zostaje Znokautowany (zostaje ${p.hp} PŻ)`],
  copy_attack:["📋",p=>p&&p.from==="my_bench"?"Może użyć ataków Pokémonów z Twojej Ławki":"Skopiuj atak Aktywnego rywala"],
  extra_attack:["⚔️",p=>p&&p.afterNewActive?"Po nowym Aktywnym rywala możesz zaatakować 2. raz":"Może użyć ataku 2× (wybór 1×/2×)"],
  discard_bench_to:["🗑️",p=>`Odrzuć Pokémony z Ławki do ${p.n}${p.who==="both"?" (obaj gracze; najpierw właściciel)":""}`],
  evolve_skip:["🧬","Ewoluuj Basic → Stage 2 z ręki (pomija Stage 1)"],
  status:["☠️",p=>`Stan: ${(p.s||[]).join(" + ")} → ${p.who==="opp"?"rywal":p.who==="my_active"?"mój nowy Aktywny":p.who==="attacker"?"atakujący":"ten Pokémon"}`],
  knock_out:["☠️",p=>p&&p.onUse?"Po użyciu zdolności: ten Pokémon jest Znokautowany":`Znokautuj: ${tl(p.target)}`]
});

const flb=k=>{
  if(k==="rb") return "z Rule Box";
  if(k==="future") return "Future";
  if(/^non_type:/.test(k)) return "nie {"+k.slice(9)+"}";
  if(/^not_name:/.test(k)) return "bez „"+k.slice(9)+"” w nazwie";
  return flb0(k);
};

function RLAB(p){
  if(!p) return "";
  switch(p.op){
    case "cant":
      if(p.what==="abilities") return "Brak: zdolności"+(p.except?" (poza: "+p.except+")":"");
      if(p.what==="self_ko_abilities") return "Brak: zdolności powodujących KO siebie";
      if(p.what==="tools") return "Brak: działania Narzędzi";
      if(p.what==="heal") return "Zakaz: leczenia";
      if(p.what==="status"&&p.recover) return "Odporny: leczy i blokuje wszystkie Stany Specjalne";
      break;
    case "set_weakness": return "Słabość: zmieniona na {"+p.ptype+"}";
    case "increase": if(p.what==="retreat_cost") return "Koszt: wycofania +"+p.n; break;
    case "bench_limit": return "Limit: Ławka do "+p.n+" Pokémonów"+(p.cond_has?" (z "+p.cond_has+")":"");
    case "allow": if(p.what==="evolve_same_turn") return "Dozwolone: ewolucja {"+p.ptype+"} → {"+p.toType+"} od razu"+(p.exceptFirstTurn?" (poza 1. turą)":""); break;
  }
  return RLAB0(p);
}

function s2cond(c){
  if(!c) return "";
  switch(c.k){
    case "self_in_active": return "ten Pokémon jest Aktywny";
    case "self_on_bench": return "ten Pokémon jest na Ławce";
    case "attached_to": return "dołączone do: "+c.filt;
    case "attached_not": return "dołączone do innego niż "+c.filt;
    case "on_ko_by_attack": return "znokautowany atakiem rywala"+(c.filt?" ("+c.filt+")":"");
    case "prizes_eq": return "pozostało dokładnie "+c.n+" Nagród";
    case "all_mon_are": return "wszystkie Pokémony w grze: "+c.filt;
    case "stadium_is": return "Stadion w grze: „"+c.name+"”";
    case "first_attack_ko": return "pierwszy atak znokautował Aktywnego rywala";
    case "lost_in_play": return "gracz nie ma już w grze: "+c.what;
    case "on_leave_play": return "gdy ta karta opuszcza grę";
    case "on_bench_play": return "gdy gracz kładzie na Ławkę: "+c.filt;
    case "played_supporter_name": return "w tej turze zagrano Supportera „"+c.nameHas+"”";
    case "not_first_and_not_played_turn": return "nie w 1. turze i nie na Pokémona zagranego w tej turze";
  }
  return s2cond0(c);
}

function chipsOf(n){
  const q=n.params||{}, S=q.slots;
  if(n.op==="rule"){
    const r=chipsOf1(n)||{v:"Reguła",ch:[]};
    if(q.cond&&q.cond.k!=="target_not"){ r.ch=r.ch.concat([["cd",s2cond(q.cond)]]); }
    return r;
  }
  if(S&&S.verb==="switch"){
    return {v:"Zamień",ch:[["ob",s2zone(S.target)],["fr","z: "+s2zone(S.with)+(S.with&&S.with.except?" (poza "+S.with.except+")":"")]]};
  }
  if(S&&S.verb==="move"&&S.bypassEvo){
    return {v:"Przenieś",ch:[["ob","ten Pokémon"],["to","do: Ławka moja"],["rest","(pomija Stage 1 i Basic)"]]};
  }
  if(S&&S.verb==="move"&&S.what&&S.what.ref==="sel"&&S.what.count){
    const ch=[["ob",S.what.count+"× wybrane"]];
    if(S.from) ch.push(["fr","z: "+s2zone(S.from)]);
    if(S.to) ch.push(["to","do: "+s2zone(S.to)+(S.to.how==="shuffle"?" (tasuj)":"")]);
    if(S.reveal) ch.push(["ob","pokaż rywalowi"]);
    return {v:"Przenieś",ch};
  }
  if(n.op==="draw"&&q.who==="opp"){
    return {v:"Dobierz",ch:[["ob",q.n+" kart"],["to","do: ręka rywala"]]};
  }
  if(n.op==="look_bottom"){
    return {v:"Zobacz",ch:[["ob","dolne "+q.n+" kart"],["fr","z: spód talii"+(q.who==="opp"?" rywala":"")]]};
  }
  if(n.op==="knock_out"&&q.onUse){
    return {v:"Znokautuj",ch:[["cd","po użyciu zdolności"],["ob","ten Pokémon"]]};
  }
  return chipsOf1(n);
}
/* flow-4g3-ui-end */

/* flow-4g2-ui-end */
/* @if !cf11 */
function effHtml(e,view){ const dm=e.dmg?`<span class="fl-dmg">${esc2(e.dmg)}</span>`:"";
/* @else */
function effHtml(e,view,c11c){ const c11v=c11c&&window.CF11UI&&window.CF11UI.render(c11c,e,FLOW.view,{costHtml:e.cost?costH(e.cost):"",srcHtml:srcHtml(e)}); if(c11v) return c11v; const dm=e.dmg?`<span class="fl-dmg">${esc2(e.dmg)}</span>`:"";
/* @endif */
  return `<article class="fl-eff st-${e.status}" data-eid="${e.id}"><header><span class="fl-kind">${KIND[e.kind]||e.kind}</span><b>${esc2(e.name)}</b>${e.cost?`<span class="fl-cost">${costH(e.cost)}</span>`:""}${dm}<span class="fl-chip st-${e.status}">${STL[e.status]}${e.cov.loose?" ~":""}</span></header>
  <p class="fl-src">${srcHtml(e)}</p>${view==="graph"?graphHtml(e):stackHtml(e)}${e.engine.length?`<details class="fl-eng"><summary>Parser silnika (${e.engine.length})</summary><code>${esc2(e.engine.join(" · "))}</code></details>`:""}</article>`; }
const isNarrow=()=>window.matchMedia&&window.matchMedia("(max-width:620px)").matches;
const curView=()=>FLOW.view==="auto"?(isNarrow()?"stack":"graph"):FLOW.view;
const CATS=[["all","Wszystkie"],["P","Pokémon"],["T","Trenerzy"],["tool","Narzędzia"],["stadium","Stadiony"],["E","Energie"]];
const catOk=c=>FLOW.cat==="all"||(FLOW.cat==="P"&&c.c==="P")||(FLOW.cat==="T"&&c.c==="T"&&(c.sub==="Item"||c.sub==="Supporter"))||(FLOW.cat==="tool"&&c.sub==="Tool")||(FLOW.cat==="stadium"&&c.sub==="Stadium")||(FLOW.cat==="E"&&c.c==="E");
const fold=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
let LIST=null;
/* @if !cf11 */
function flowList(){ const q=fold(FLOW.q.trim()); let L=CARDS.filter(c=>c.c!=="E"||c.e||true).filter(catOk); const seen=new Set(), out=[];
  for(const c of L){ if(q&&!fold(c.n).includes(q)&&!(q.length>=4&&fold(c.e||"").includes(q)&&false)) continue; const k=c.n+"|"+c.c+(c.sub||""); /* jedna pozycja na nazwę */ if(seen.has(k)) continue; seen.add(k); out.push(c); }
/* @else */
function flowList(){ const q=fold(FLOW.q.trim()); let L=CARDS.filter(c=>c.c!=="E"||c.e||true).filter(catOk);
  if(FLOW.st==="draft"||FLOW.st==="approved"){ const fx=typeof FLOWX!=="undefined"&&FLOWX; const m=FLOW.st==="draft"?(fx&&fx.drafts):(fx&&fx.saved); return L.filter(c=>(!q||fold(c.n).includes(q))&&!!(m&&typeof m.has==="function"&&m.has(c.k))); }
  const seen=new Set(), out=[];
  for(const c of L){ if(q&&!fold(c.n).includes(q)&&!(q.length>=4&&fold(c.e||"").includes(q)&&false)) continue; const k=c.n+"|"+c.c+(c.sub||"")+"|"+((c.at||[]).map(a=>a.n+":"+a.d).join(","))+"|"+((c.ab||[]).map(a=>a.n).join(",")); /* różne wersje karty */ if(seen.has(k)) continue; seen.add(k); out.push(c); }
/* @endif */
  if(FLOW.st!=="all"){ return out.filter(c=>cardToFlow(c).status===FLOW.st); }
  return out; }
function rowHtml(c){ const F=cardToFlow(c); const ty=c.c==="P"?(c.t||[])[0]||"Pokémon":c.sub||"Energia"; const setId=(c.prints&&c.prints[0]&&c.prints[0].id?String(c.prints[0].id).split("-")[0]:"");
  return `<button type="button" class="fl-li${FLOW.sel&&FLOW.sel===c.k?" on":""}" data-flc="${esc2(c.k)}"><span class="fl-dot st-${F.status}"></span><b>${esc2(c.n)}</b>${setId?`<span class="fl-set">${esc2(setId)}</span>`:""}<small>${esc2(ty)}</small></button>`; }
function flowPaintCover(){ const el=document.getElementById("flowCover"); if(!el) return; const T=FLOW.cover;
  if(!T){ el.innerHTML=`<summary><span>Pokrycie flow: liczę…</span></summary>`; return; }
  const pc=(a,b)=>b?Math.round(1000*a/b)/10+"%":"–";
  const bar=(o,n)=>`<div class="fl-bar" title="pełny ${o.full} · częściowy ${o.partial} · raw ${o.raw}"><i class="st-full" style="width:${100*o.full/n}%"></i><i class="st-partial" style="width:${100*o.partial/n}%"></i><i class="st-raw" style="width:${100*o.raw/n}%"></i></div>`;
  const kinds=Object.entries(T.kind).map(([k,o])=>`<tr><td>${KIND[k]||k}</td><td>${o.n}</td><td>${o.full}</td><td>${o.partial}</td><td>${o.raw}</td></tr>`).join("");
  el.innerHTML=`<summary><span>Pokrycie flow: <b>${pc(T.eff.full,T.eff.n)}</b> efektów pełnych · ${pc(T.cards.full,T.cards.n)} kart</span></summary>
  <div class="fl-cv"><p>Efekty (${T.eff.n}, w tym ${T.eff.textless} bez tekstu): <b>pełne ${T.eff.full}</b> (dokładne ${T.eff.exact}, reszta z luźnym parametrem ~) · <b>częściowe ${T.eff.partial}</b> · <b>raw ${T.eff.raw}</b>${bar(T.eff,T.eff.n)}</p>
  <p>Karty (${T.cards.n}): pełne ${T.cards.full} · częściowe ${T.cards.partial} · raw ${T.cards.raw} · bez efektów ${T.cards.none}${bar({full:T.cards.full,partial:T.cards.partial,raw:T.cards.raw},T.cards.n)}</p>
  <p>Zdania (${T.sent.n}): rozpoznane ${T.sent.ok} · tylko silnik ${T.sent.eng} · raw ${T.sent.raw} (${T.nraw} różnych wzorców)</p>
  <div class="fl-tw"><table><tr><th>rodzaj</th><th>n</th><th>pełne</th><th>częśc.</th><th>raw</th></tr>${kinds}</table></div>
  <details><summary>Najczęstsze nierozpoznane zdania</summary><ol class="fl-top">${T.top.slice(0,15).map(([s,n])=>`<li><b>${n}×</b> ${esc2(s)}</li>`).join("")}</ol></details></div>`; }
function flowDetail(){ const c=CARDS.find(x=>x.k===FLOW.sel); const el=document.getElementById("flowDetail"); if(!el) return; if(!c){ el.innerHTML=`<p class="fl-muted">Wybierz kartę z listy, żeby zobaczyć jej działanie rozbite na bloki. Podgląd działania; zapis JSON jest niżej.</p>`; return; }
  const F=cardToFlow(c), v=curView();
  const meta=c.c==="P"?`${c.stage||""} · ${c.hp||"?"} PŻ · ${(c.t||[]).join("/")}`:`${c.sub||"Energia"}${c.ace?" · ACE SPEC":""}`;
  el.innerHTML=`<div class="fl-card">${picHtml(c,"d")}<div class="fl-body"><div class="fl-head">${picHtml(c,"m")}<div class="fl-hi"><h2>${esc2(c.n)}</h2><div class="fl-meta">${esc2(meta)} <span class="fl-chip st-${F.status}">${STL[F.status]}</span></div>${F.roles.length?`<div class="fl-roles">${F.roles.map(r=>`<span class="fl-role">${esc2((ROLE[r]||{}).pl||r)}</span>`).join("")}</div>`:""}</div></div>
  <div class="fl-vsw" role="group" aria-label="Widok"><button type="button" data-flv="auto" aria-pressed="${FLOW.view==="auto"}">Auto</button><button type="button" data-flv="stack" aria-pressed="${FLOW.view==="stack"}">Stos</button><button type="button" data-flv="graph" aria-pressed="${FLOW.view==="graph"}">Graf</button></div>
/* @if !cf11 */
  ${F.effects.length?F.effects.map(e=>effHtml(e,v)).join(""):`<p class="fl-muted">Ta karta nie ma efektów do rozbicia.</p>`}
/* @else */
  ${F.effects.length?F.effects.map(e=>effHtml(e,v,c)).join(""):`<p class="fl-muted">Ta karta nie ma efektów do rozbicia.</p>`}
/* @endif */
  <details class="fl-ir"><summary>CardFlow IR v1 (JSON)</summary><pre>${esc2(JSON.stringify({schema:F.schema,cardKey:F.cardKey,cardName:F.cardName,source:F.source,effects:F.effects.map(e=>({id:e.id,kind:e.kind,name:e.name,srcText:e.srcText,nodes:e.nodes.map(n=>({id:n.id,cat:n.cat,op:n.op,params:n.params,x:n.x,y:n.y})),edges:e.edges}))},null,1).slice(0,6000))}</pre></details></div></div>`; }
function flowListPaint(more){ const el=document.getElementById("flowList"); if(!el) return; LIST=flowList(); const n=FLOW.shown; el.innerHTML=LIST.slice(0,n).map(rowHtml).join("")+(LIST.length>n?`<button type="button" class="fl-more" data-flmore="1">Pokaż więcej (${LIST.length-n})</button>`:"")||`<p class="fl-muted">Brak wyników.</p>`; const cnt=document.getElementById("flowCnt"); if(cnt) cnt.textContent=LIST.length+" kart"; }
function flowShell(){ const m=document.getElementById("flowMain"); if(!m||m.dataset.ready) return; m.dataset.ready="1";
/* @if pages */
  m.innerHTML=`<details class="fl-help-det"><summary>? Jak działa CardFlow</summary><p class="hint labintro">Podgląd działania kart: jak silnik Gym rozumie tekst karty (CardFlow). Czerwone bloki to zdania, których parser nie rozumie. Karta z zapisanym flow (a na stronie testowej – karta z listy testowej, po dodaniu ?flowOn=1 do adresu) jest wykonywana przez interpreter 4C; pozostałe działają starym parserem. Na GitHub Pages podgląd jest tylko do odczytu: zapis, zatwierdzanie i uwagi do kart działają tylko na serwerze domowym.</p></details>
/* @else */
  m.innerHTML=`<details class="fl-help-det"><summary>? Jak działa CardFlow</summary><p class="hint labintro">Podgląd działania kart: jak silnik Gym rozumie tekst karty (CardFlow). Czerwone bloki to zdania, których parser nie rozumie. Karta z zapisanym flow (a na stronie testowej – karta z listy testowej, po dodaniu ?flowOn=1 do adresu) jest wykonywana przez interpreter 4C; pozostałe działają starym parserem. Zapis JSON jest niżej; pełny edytor graficzny przyjdzie w kolejnej paczce.</p></details>
/* @endif */
  <details id="flowCover" class="fl-cover"><summary>Pokrycie flow: liczę…</summary></details>
/* @if !cf11 */
  <div class="fl-layout"><div class="fl-left"><input id="flowQ" type="search" placeholder="Szukaj karty…" autocomplete="off" aria-label="Szukaj karty"><div class="fl-chips" id="flowCats">${CATS.map(([k,l])=>`<button type="button" data-flcat="${k}" aria-pressed="${k===FLOW.cat}">${l}</button>`).join("")}</div>
/* @else */
  <div class="fl-layout"><div class="fl-left"><details id="flowReviewBar" class="fl-revbar" hidden></details><input id="flowQ" type="search" placeholder="Szukaj karty…" autocomplete="off" aria-label="Szukaj karty"><div class="fl-chips" id="flowCats">${CATS.map(([k,l])=>`<button type="button" data-flcat="${k}" aria-pressed="${k===FLOW.cat}">${l}</button>`).join("")}</div>
/* @endif */
  <div class="fl-chips" id="flowSts">${[["all","Każdy status"],["full","Pełny"],["partial","Częściowy"],["raw","Raw"]].map(([k,l])=>`<button type="button" data-flst="${k}" aria-pressed="${k===FLOW.st}">${l}</button>`).join("")}</div><div class="fl-cnt" id="flowCnt"></div><div id="flowList" class="fl-list"></div></div>
  <div class="fl-right" id="flowDetail"></div></div>`;
/* @if !cf11 */
  flowListPaint(); flowDetail(); flowPaintCover(); }
function flowRender(){ const tries=(flowRender.t||0); if(typeof READY==="undefined"||!READY||typeof CARDS==="undefined"||!CARDS.length){ if(tries<200){ flowRender.t=tries+1; setTimeout(flowRender,150); } return; } flowRender.t=0; flowShell();
/* @else */
  flowListPaint(); flowDetail(); flowPaintCover(); if(window.cfReviewFlags&&window.cfReviewFlags.renderBar) window.cfReviewFlags.renderBar(); }
function flowRender(){ const tries=(flowRender.t||0); if(typeof READY==="undefined"||!READY||typeof CARDS==="undefined"||!CARDS.length){ if(tries<200){ flowRender.t=tries+1; setTimeout(flowRender,150); } return; } flowRender.t=0; flowShell(); if(window.cfReviewFlags&&window.cfReviewFlags.renderBar) window.cfReviewFlags.renderBar();
/* @endif */
  const m=location.hash.match(/^#flow\/([\w-]+)/); if(m){ const c=CARDS.find(x=>x.k===m[1]); if(c&&FLOW.sel!==c.k){ FLOW.sel=c.k; flowDetail(); flowListPaint(); } }
  setTimeout(flowCoverAsync,600); }
window.flowRoute=function(){ const on=location.hash.startsWith("#flow"); document.body.classList.toggle("flow-mode",on); const s=document.getElementById("flow"); if(s) s.hidden=!on; if(on){ setTimeout(()=>{ document.title="Karty – podgląd działania (CardFlow)"; },0); closeModal&&closeModal("#decksModal"); flowRender(); window.scrollTo(0,0); } };
document.addEventListener("click",e=>{ const t=e.target.closest&&e.target.closest("[data-flc],[data-flcat],[data-flst],[data-flv],[data-flmore],#flowDetail [data-fs],#flowDetail .fl-g"); if(!t||!document.body.classList.contains("flow-mode")) return; const d=t.dataset;
  if(d.flc){ FLOW.sel=d.flc; history.replaceState(null,"","#flow/"+d.flc); flowDetail(); flowListPaint(); const r=document.getElementById("flowDetail"); if(r&&isNarrow()) r.scrollIntoView({block:"start"}); }
  else if(d.flcat){ FLOW.cat=d.flcat; FLOW.shown=30; document.querySelectorAll("#flowCats button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.flcat===FLOW.cat)); flowListPaint(); }
  else if(d.flst){ FLOW.st=d.flst; FLOW.shown=30; document.querySelectorAll("#flowSts button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.flst===FLOW.st)); flowListPaint(); }
  else if(d.flv){ FLOW.view=d.flv; flowDetail(); }
  else if(d.flmore){ FLOW.shown+=60; flowListPaint(); }
  else if(d.fs!=null&&d.fs!==""){ const art=t.closest("article"); if(!art) return; const on=art.querySelector(`.fl-s[data-fs="${d.fs}"]`); art.querySelectorAll(".fl-s.hl").forEach(x=>x.classList.remove("hl")); if(on) on.classList.add("hl"); } });
let flowT=0; document.addEventListener("input",e=>{ if(e.target.id!=="flowQ") return; clearTimeout(flowT); flowT=setTimeout(()=>{ FLOW.q=e.target.value; FLOW.shown=30; flowListPaint(); },120); });
if(window.matchMedia) try{ window.matchMedia("(max-width:620px)").addEventListener("change",()=>{ if(FLOW.view==="auto"&&document.body.classList.contains("flow-mode")) flowDetail(); }); }catch(e){}
/* flow-4b-start */
/* CardFlow 4B – zapis flow na serwerze (/api/card-flows) + minimalna edycja JSON w #flow. Silnik gry używa zapisanego flow dopiero w 4C i TYLKO gdy ma approved:true (przycisk „Zatwierdź do gry”, 4C+); szkic (bez pola) nie wpływa na grę. */
const FS={m:{}}; /* cardKey -> {rev,data,loaded,busy,draft} */
const FSURL=k=>"api/card-flows/"+encodeURIComponent(k);
function flowIrOf(c){ const F=cardToFlow(c); return {schema:F.schema,cardKey:F.cardKey,cardName:F.cardName,source:"manual",effects:F.effects.map(e=>({id:e.id,kind:e.kind,name:e.name,srcText:e.srcText,nodes:e.nodes.map(n=>({id:n.id,cat:n.cat,op:n.op,params:n.params||{},x:n.x,y:n.y})),edges:e.edges}))}; }
function fsSt(k){ return FS.m[k]||(FS.m[k]={rev:0,data:null,loaded:false,busy:false,draft:null,msg:"",err:false}); }
function fsMsg(k,t,err){ const s=fsSt(k); s.msg=t; s.err=!!err; const el=document.getElementById("flowSaveMsg"); if(el&&FLOW.sel===k){ el.textContent=t; el.className="fl-smsg"+(err?" err":""); } }
/* @if !cf11 */
async function fsLoad(k){ const s=fsSt(k); try{ const r=await fetch(FSURL(k),{cache:"no-store"}); if(r.status===404){ s.data=null; s.rev=0; } else if(r.ok){ s.data=await r.json(); try{ window.FG.migrate(s.data); }catch(e){} s.rev=+s.data.rev||0; } else throw new Error("HTTP "+r.status); s.loaded=true; s.draft=null; }
  catch(e){ s.loaded=true; s.msg="Nie udało się sprawdzić zapisu: "+e.message; s.err=true; } if(FLOW.sel===k) fsPaint(); }
/* @else */
async function fsLoad(k){ const s=fsSt(k); let _c11c=false; const _had=!!(window.CF11UI&&window.CF11UI.reg&&window.CF11UI.reg[k]); try{ const r=await fetch(FSURL(k),{cache:"no-store"}); if(r.status===404){ s.data=null; s.rev=0; if(_had){ delete window.CF11UI.reg[k]; _c11c=true; } } else if(r.ok){ s.data=await r.json(); try{ window.FG.migrate(s.data); if(window.CF11UI&&window.CF11UI.regFlow){ if(_had) delete window.CF11UI.reg[k]; _c11c=window.CF11UI.regFlow(s.data)>0||_had; /* cf11 P6c */ } }catch(e){} s.rev=+s.data.rev||0; } else throw new Error("HTTP "+r.status); s.loaded=true; s.draft=null; }
  catch(e){ s.loaded=true; s.msg="Nie udało się sprawdzić zapisu: "+e.message; s.err=true; } if(FLOW.sel===k){ if(_c11c) flowDetail(); else fsPaint(); } }
/* @endif */
function fsText(k,c){ const s=fsSt(k); if(s.draft!=null) return s.draft; const d=s.data?Object.assign({},s.data):flowIrOf(c); if(s.data){ delete d.rev; delete d.updatedAt; delete d.approved; } return JSON.stringify(d,null,1); }
function fsPaint(){ const c=CARDS.find(x=>x.k===FLOW.sel); const host=document.getElementById("flowSave"); if(!c||!host) return; const k=c.k, s=fsSt(k); const dt0=host.querySelector("details"); const wasOpen=!!(s.open||(dt0&&dt0.open));
  const ap=!!(s.data&&s.data.approved===true); const badge=!s.loaded?"sprawdzam zapis…":s.data?`${ap?"ZATWIERDZONY do gry":"SZKIC (nie wpływa na grę)"} – wersja ${s.rev}, ${esc2(String(s.data.updatedAt||"").replace("T"," ").replace("Z"," UTC"))}`:"brak zapisu – karta ma tylko flow automatyczny";
  host.innerHTML=`<h3>Zapis flow na serwerze</h3><div class="fl-warn" role="note">„Zapisz flow” zapisuje SZKIC – gra go pomija. Dopiero „Zatwierdź do gry” (approved) sprawia, że interpreter 4C wykona flow od odświeżenia strony – o ile składa się wyłącznie z obsługiwanych bloków (inaczej karta działa starym parserem, a w konsoli pojawia się ostrzeżenie).</div>
  <div class="fl-sst"><span class="fl-chip ${ap?"st-full":s.data?"st-partial":""}" id="flowSaveBadge">${badge}</span></div>
  <details${wasOpen||s.draft!=null||s.data?" open":""}><summary>Edycja JSON (CardFlow IR v1)</summary><textarea id="flowJson" spellcheck="false" aria-label="JSON flow karty" rows="12">${esc2(s.loaded?fsText(k,c):"")}</textarea>
  <div class="fl-sbtn"><button type="button" class="btn" data-fsa="save">Zapisz szkic</button><button type="button" class="btn" data-fsa="approve">Zatwierdź do gry</button><button type="button" class="btn" data-fsa="auto">Wczytaj automatyczny do edytora</button><button type="button" class="btn" data-fsa="restore"${s.data?"":" disabled"}>Przywróć automatyczny</button></div></details>
  <p id="flowSaveMsg" class="fl-smsg${s.err?" err":""}" role="status">${esc2(s.msg||"")}</p>`; }
/* @if pages */
function flowEdit(){ if(PAGES) return; const c=CARDS.find(x=>x.k===FLOW.sel); const card=document.querySelector("#flowDetail .fl-card"); if(!c||!card) return; const old=document.getElementById("flowSave"); if(old) old.remove(); const h=document.createElement("section"); h.id="flowSave"; h.className="fl-save"; (card.querySelector(".fl-body")||card).appendChild(h); const s=fsSt(c.k); fsPaint(); if(!s.loaded&&!s.busy){ s.busy=true; fsLoad(c.k).finally(()=>{ s.busy=false; }); } }
/* @else */
function flowEdit(){ const c=CARDS.find(x=>x.k===FLOW.sel); const card=document.querySelector("#flowDetail .fl-card"); if(!c||!card) return; const old=document.getElementById("flowSave"); if(old) old.remove(); const h=document.createElement("section"); h.id="flowSave"; h.className="fl-save"; (card.querySelector(".fl-body")||card).appendChild(h); const s=fsSt(c.k); fsPaint(); if(!s.loaded&&!s.busy){ s.busy=true; fsLoad(c.k).finally(()=>{ s.busy=false; }); } }
/* @endif */
{ const _fd=flowDetail; flowDetail=function(){ _fd(); try{ flowEdit(); }catch(e){ console.error(e); } }; }
async function fsAct(a){ const c=CARDS.find(x=>x.k===FLOW.sel); if(!c) return; const k=c.k, s=fsSt(k), ta=document.getElementById("flowJson");
  if(a==="auto"){ s.draft=JSON.stringify(flowIrOf(c),null,1); fsPaint(); fsMsg(k,"Wczytano automatyczny flow do edytora (jeszcze nie zapisano).",false); return; }
  if(a==="save"||a==="approve"){ let d; try{ d=JSON.parse(ta.value); }catch(e){ return fsMsg(k,"To nie jest poprawny JSON: "+e.message,true); }
    if(!d||typeof d!=="object"||!/^cardflow\/v1(\.1)?$/.test(d.schema)||d.cardKey!==k) return fsMsg(k,"Wymagane: schema = cardflow/v1 albo cardflow/v1.1 i cardKey = "+k,true); window.FG.migrate(d);
    d.source="manual"; d.rev=s.rev; if(a==="approve"){ if(!confirm("Zatwierdzić ten flow do gry? Od odświeżenia strony silnik wykona go zamiast starego parsera (bloki nieobsługiwane = stary parser).")) return; d.approved=true; } else delete d.approved; const body=JSON.stringify(d); if(body.length>65000) return fsMsg(k,"Za duże (limit 64 KB).",true);
    fsMsg(k,"Zapisuję…",false); try{ const r=await fetch(FSURL(k),{method:"PUT",headers:{"Content-Type":"application/json"},body}); const j=await r.json().catch(()=>({}));
/* @if !cf11 */
      if(r.ok){ s.rev=j.rev; s.data=Object.assign(d,{rev:j.rev,updatedAt:j.updatedAt}); s.draft=null; fsPaint(); fsMsg(k,a==="approve"?"Zatwierdzono do gry (wersja "+j.rev+"). Gra użyje go po odświeżeniu strony (bloki nieobsługiwane = stary parser).":"Zapisano SZKIC (wersja "+j.rev+") – gra go pomija, dopóki nie klikniesz „Zatwierdź do gry”.",false); if(typeof toast==="function") toast(a==="approve"?"Flow zatwierdzony do gry":"Szkic zapisany (gra go pomija)"); }
/* @else */
      if(r.ok){ s.rev=j.rev; s.data=Object.assign(d,{rev:j.rev,updatedAt:j.updatedAt}); s.draft=null; s.loaded=true; try{ if(typeof FLOWX!=="undefined"){ if(a==="approve"){ if(FLOWX.saved) FLOWX.saved.set(k,s.data); if(FLOWX.drafts) FLOWX.drafts.delete(k); } else { if(FLOWX.drafts) FLOWX.drafts.set(k,s.data); if(FLOWX.saved) FLOWX.saved.delete(k); } if(FLOWX.srv&&FLOWX.saved) FLOWX.srv.n=FLOWX.saved.size; } if(typeof window.cfDfRefresh==="function") window.cfDfRefresh(); }catch(e){} try{ if(window.CF11UI){ if(window.CF11UI.reg) delete window.CF11UI.reg[k]; if(window.CF11UI.regFlow) window.CF11UI.regFlow(s.data); /* cf11 P6c save */ } }catch(e){} if(FLOW.sel===k) flowDetail(); fsMsg(k,a==="approve"?"Zatwierdzono do gry (wersja "+j.rev+"). Gra użyje go po odświeżeniu strony (bloki nieobsługiwane = stary parser).":"Zapisano SZKIC (wersja "+j.rev+") – gra go pomija, dopóki nie klikniesz „Zatwierdź do gry”.",false); if(typeof toast==="function") toast(a==="approve"?"Flow zatwierdzony do gry":"Szkic zapisany (gra go pomija)"); }
/* @endif */
      else if(r.status===409){ s.draft=ta.value; fsMsg(k,"Ktoś zapisał to flow w międzyczasie – odśwież kartę i spróbuj ponownie.",true); s.loaded=false; }
      else fsMsg(k,"Serwer odrzucił zapis: "+(j.error||("HTTP "+r.status)),true); }catch(e){ fsMsg(k,"Brak połączenia z serwerem: "+e.message,true); } return; }
  if(a==="restore"){ if(!s.data) return; if(!confirm("Usunąć zapisane flow tej karty i wrócić do automatycznego? (serwer zachowa kopię)")) return;
/* @if !cf11 */
    try{ const r=await fetch(FSURL(k),{method:"DELETE"}); if(r.ok||r.status===404){ s.data=null; s.rev=0; s.draft=null; fsPaint(); fsMsg(k,"Przywrócono automatyczny flow (zapis usunięty z serwera).",false); } else { const j=await r.json().catch(()=>({})); fsMsg(k,"Nie udało się: "+(j.error||("HTTP "+r.status)),true); } }catch(e){ fsMsg(k,"Brak połączenia z serwerem: "+e.message,true); } } }
/* @else */
    try{ const r=await fetch(FSURL(k),{method:"DELETE"}); if(r.ok||r.status===404){ s.data=null; s.rev=0; s.draft=null; s.loaded=true; try{ if(typeof FLOWX!=="undefined"){ if(FLOWX.saved) FLOWX.saved.delete(k); if(FLOWX.drafts) FLOWX.drafts.delete(k); if(FLOWX.srv&&FLOWX.saved) FLOWX.srv.n=FLOWX.saved.size; } if(typeof window.cfDfRefresh==="function") window.cfDfRefresh(); }catch(e){} try{ if(window.CF11UI&&window.CF11UI.reg) delete window.CF11UI.reg[k]; /* cf11 P6c restore */ }catch(e){} if(FLOW.sel===k) flowDetail(); fsMsg(k,"Przywrócono automatyczny flow (zapis usunięty z serwera).",false); } else { const j=await r.json().catch(()=>({})); fsMsg(k,"Nie udało się: "+(j.error||("HTTP "+r.status)),true); } }catch(e){ fsMsg(k,"Brak połączenia z serwerem: "+e.message,true); } } }
/* @endif */
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("[data-fsa]"); if(b&&document.body.classList.contains("flow-mode")) fsAct(b.dataset.fsa); });
document.addEventListener("input",e=>{ if(e.target.id==="flowJson"&&FLOW.sel) fsSt(FLOW.sel).draft=e.target.value; });
document.addEventListener("toggle",e=>{ const d=e.target; if(d&&d.tagName==="DETAILS"&&d.closest&&d.closest("#flowSave")&&FLOW.sel) fsSt(FLOW.sel).open=d.open; },true);
/* CardFlow 4C – status wykonania karty w widoku #flow (gdy rdzeń 4C jest w stronie) */
function fcStatus(c){ if(typeof FLOWX==="undefined"||!c) return null; const F=cardToFlow(c); const kinds=F.effects.filter(e=>e.kind==="attack"||e.kind==="trainer"); if(!kinds.length){ const ro=FLOWX.ruleOf&&FLOWX.ruleOf(c); if(ro&&ro.ok) return {t:"Reguła pasywna – wykonuje ją rejestr reguł 4F (karty z listy testowej przy ?flowOn=1 albo po „Zatwierdź do gry”); inaczej działa stary parser.",c:"st-full"}; return {t:"Silnik obsługuje ataki, Trenerów (Item/Supporter) i proste reguły pasywne (4F) – ta karta działa starym parserem.",c:"st-partial"}; }
  const sv=FLOWX.saved.get(c.k), test=FLOWX.test.has(c.k), dr=FLOWX.drafts&&FLOWX.drafts.get(c.k); const src=sv||F; const bad=[]; let ok=0;
  for(const e0 of kinds){ const e=sv?(sv.effects||[]).find(x=>x.kind===e0.kind&&x.name===e0.name)||e0:e0; const pl=FLOWX.compile(c,e,sv?"zapisany":"auto"); if(pl.ok) ok++; else bad.push(e0.name+": "+pl.why); }
  const mode=sv?"zatwierdzony flow z serwera":dr?"szkic z serwera – pomijany przez grę (zatwierdź, aby go użyć)":test?"lista testowa 4C (włącz ?flowOn=1)":"automatyczny parser (bez nadpisania)";
  const act=(sv||(test&&!dr))&&ok>0; return {t:`Wykonanie w grze: ${act?"interpreter 4C":"stary parser"} – ${mode}. Obsługiwane efekty: ${ok}/${kinds.length}${bad.length?". Niewykonywalne (fallback do parsera): "+bad.slice(0,3).join("; "):""}.`,c:act?"st-full":"st-partial"}; }
function fcPaint(){ const c=CARDS.find(x=>x.k===FLOW.sel); const card=document.querySelector("#flowDetail .fl-card"); if(!c||!card) return; const old=document.getElementById("flowExec"); if(old) old.remove(); const s=fcStatus(c); if(!s) return;
  const d=document.createElement("div"); d.id="flowExec"; d.className="fl-chip "+s.c; d.style.cssText="display:block;margin:6px 0;padding:6px 10px;border-radius:10px;font-size:13px;white-space:normal"; d.textContent=s.t; const meta=card.querySelector(".fl-meta"); if(meta&&meta.nextSibling) meta.parentNode.insertBefore(d,meta.nextSibling); else (card.querySelector(".fl-hi")||card).appendChild(d); }
{ const _fd2=flowDetail; flowDetail=function(){ _fd2(); try{ fcPaint(); }catch(e){ console.error(e); } }; }

/* flow-4b-end */
/* @if cf11 */
/* @include js/cf11/sandbox.js */
/* @if edytor4e */
/* @include js/cf11/edytor4e.js */
/* @endif */
/* @endif */
/* flow-uwagi-start */
/* CardFlow – uwagi użytkownika do kart (/api/card-notes) + filtr „Do pomocy” + plakietka „ma uwagi”. Tylko UI #flow; silnik gry bez zmian. */
const NU={by:{},all:{},err:null,busy:false,blk:null,meta:null};
const NURL="api/card-notes";
const NST={blad:"błąd w opisie",uwaga:"uwaga",opis:"mój opis działania"};
const nuSt=()=>{ const a=Object.create(null); for(const k in NU.all) a[k]=NU.all[k]; return a; };
function nuMeta(){ if(NU.meta) return NU.meta; const u=(typeof META_LAST!=="undefined"&&META_LAST)||(typeof META_USE!=="undefined"?META_USE:{})||{}; return new Set(Object.keys(u)); }
fetch("data/meta.json").then(r=>r.ok?r.json():null).then(m=>{ if(!m||!m.decks) return; const s=new Set(); for(const d of m.decks) for(const x of d.list||[]) if(x&&x[1]) s.add(x[1]); if(s.size){ NU.meta=s; if(FLOW.st==="help"&&document.getElementById("flowList")) flowListPaint(); } }).catch(()=>{});
function nuHelp(c){ const F=cardToFlow(c); return F.effects.some(e=>e.status==="raw"||(e.cov&&(e.cov.raw>0||e.cov.loose>0))); }
function nuLoad(k){ return fetch(NURL+"?card="+encodeURIComponent(k),{cache:"no-store"}).then(r=>{ if(!r.ok) throw new Error("HTTP "+r.status); return r.json(); }).then(d=>{ NU.by[k]=d.notes||[]; NU.all[k]=NU.by[k].length; NU.err=null; }).catch(e=>{ NU.err="Nie udało się wczytać uwag ("+e.message+")"; NU.by[k]=NU.by[k]||[]; }); }
function nuAll(){ return fetch(NURL,{cache:"no-store"}).then(r=>r.ok?r.json():null).then(d=>{ if(!d) return; const o={}; for(const n of d.notes||[]) o[n.cardKey]=(o[n.cardKey]||0)+1; NU.all=o; if(document.getElementById("flowList")) flowListPaint(); }).catch(()=>{}); }
function nuBlocks(c){ const F=cardToFlow(c), out=[]; for(const e of F.effects) for(const n of e.nodes){ if(n.cat==="trigger") continue; let l=""; try{ l=opLabel(n); }catch(x){ l=n.op; } if(n.cat==="raw_unparsed"&&n.params) l="„"+String(n.params.text||"").slice(0,50)+"”"; out.push({id:e.id+":"+n.id,t:(e.name||e.kind)+" · "+String(l).slice(0,60)}); } return out; }
function nuFmt(t){ try{ return new Date(t).toLocaleString("pl-PL",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}); }catch(x){ return t; } }
function nuPaint(){ const c=CARDS.find(x=>x.k===FLOW.sel); const host=document.getElementById("flowNotes"); if(!c||!host) return; const k=c.k, L=NU.by[k];
  const sel=host.querySelector("#nuStatus")?host.querySelector("#nuStatus").value:"uwaga", txt=host.querySelector("#nuText")?host.querySelector("#nuText").value:"";
  const bl=nuBlocks(c); const opts=`<option value="">Cała karta</option>`+bl.map(b=>`<option value="${esc2(b.id)}"${NU.blk===b.id?" selected":""}>${esc2(b.t)}</option>`).join("");
  const list=!L?`<p class="fl-muted">Wczytuję uwagi…</p>`:L.length?L.slice().reverse().map(n=>`<div class="nu-n nu-${esc2(n.status)}"><div class="nu-h"><b>${esc2(NST[n.status]||n.status)}</b><span>${esc2(nuFmt(n.t))}</span>${n.blok?`<em>klocek ${esc2(n.blok)}</em>`:""}</div><p>${esc2(n.tekst)}</p></div>`).join(""):`<p class="fl-muted">Brak uwag do tej karty.</p>`;
  host.innerHTML=`<h3>💬 Uwagi</h3>${NU.err?`<div class="fl-smsg err">${esc2(NU.err)}</div>`:""}<div class="nu-list">${list}</div>
  <label class="nu-l" for="nuStatus">Rodzaj</label><select id="nuStatus" class="nu-f">${Object.keys(NST).map(s=>`<option value="${s}"${s===sel?" selected":""}>${NST[s]}</option>`).join("")}</select>
  <label class="nu-l" for="nuBlock">Dotyczy</label><select id="nuBlock" class="nu-f">${opts}</select>
  <label class="nu-l" for="nuText">Twoja uwaga</label><textarea id="nuText" class="nu-f" rows="4" maxlength="2000" placeholder="Co jest nie tak, albo jak ta karta działa naprawdę?">${esc2(txt)}</textarea>
  <div class="nu-bar"><span class="fl-muted" id="nuCnt">${txt.length}/2000</span><button type="button" class="btn" id="nuSend"${NU.busy?" disabled":""}>Zgłoś</button></div><div class="fl-smsg" id="nuMsg" role="status"></div>`; }
async function nuSend(){ const c=CARDS.find(x=>x.k===FLOW.sel); if(!c||NU.busy) return; const t=document.getElementById("nuText"), msg=document.getElementById("nuMsg"); const tx=(t.value||"").trim(); if(!tx){ msg.textContent="Wpisz treść uwagi."; msg.className="fl-smsg err"; return; }
  const body={cardKey:c.k,tekst:tx,status:document.getElementById("nuStatus").value}; const b=document.getElementById("nuBlock").value; if(b) body.blok=b;
  NU.busy=true; document.getElementById("nuSend").disabled=true;
  try{ const r=await fetch(NURL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}); const d=await r.json().catch(()=>({})); if(!r.ok) throw new Error(d.error||("HTTP "+r.status));
    await nuLoad(c.k); NU.busy=false; NU.blk=null; t.value=""; if(FLOW.sel===c.k){ nuPaint(); const m2=document.getElementById("nuMsg"); if(m2){ m2.textContent="Zapisano. Dziękuję!"; m2.className="fl-smsg"; } } flowListPaint(); }
  catch(e){ NU.busy=false; const m2=document.getElementById("nuMsg"); if(m2){ m2.textContent="Nie zapisano: "+e.message; m2.className="fl-smsg err"; } const sb=document.getElementById("nuSend"); if(sb) sb.disabled=false; } }
function nuOpen(blk){ NU.blk=blk||null; nuPaint(); const h=document.getElementById("flowNotes"); if(h){ h.scrollIntoView({block:"center"}); const t=document.getElementById("nuText"); if(t) t.focus({preventScroll:true}); } }
/* karta: sekcja uwag + ⚑ przy klockach */
{ const _nh=nodeHtml; nodeHtml=function(n){ let h=_nh(n); if(!n||n.cat==="trigger"||typeof h!=="string") return h; h=h.replace(/^<div /,`<div data-nid="${esc2(n.id)}" `); const i=h.lastIndexOf("</div>"); return i<0?h:h.slice(0,i)+`<button type="button" class="nu-flag" data-nuflag="${esc2(n.id)}" aria-label="Uwaga do tego klocka" title="Uwaga do tego klocka">⚑</button>`+h.slice(i); }; }
/* @if pages */
{ const _fd=flowDetail; flowDetail=function(){ _fd(); if(PAGES) return; try{ const c=CARDS.find(x=>x.k===FLOW.sel), body=document.querySelector("#flowDetail .fl-body"); if(!c||!body) return;
/* @else */
{ const _fd=flowDetail; flowDetail=function(){ _fd(); try{ const c=CARDS.find(x=>x.k===FLOW.sel), body=document.querySelector("#flowDetail .fl-body"); if(!c||!body) return;
/* @endif */
    const F=cardToFlow(c); document.querySelectorAll("#flowDetail article.fl-eff").forEach(art=>{ const e=F.effects.find(x=>x.id===art.dataset.eid); if(!e) return; art.querySelectorAll("g.fl-g").forEach((g,i)=>{ const n=e.nodes[i]; if(!n||n.cat==="trigger") return; g.dataset.nid=n.id; const r=g.querySelector("rect"); const w=+r.getAttribute("width"), h=+r.getAttribute("height"); const t=document.createElementNS("http://www.w3.org/2000/svg","text"); t.setAttribute("class","nu-gflag"); t.setAttribute("x",w-18); t.setAttribute("y",h-6); t.setAttribute("data-nuflag",n.id); t.textContent="⚑"; g.appendChild(t); }); });
    const old=document.getElementById("flowNotes"); if(old) old.remove(); const sec=document.createElement("section"); sec.id="flowNotes"; sec.className="nu-box"; const ir=body.querySelector(".fl-ir"); if(ir) body.insertBefore(sec,ir); else body.appendChild(sec); NU.blk=null; nuPaint(); if(NU.by[c.k]===undefined) nuLoad(c.k).then(()=>{ if(FLOW.sel===c.k) nuPaint(); }); else nuLoad(c.k).then(()=>{ if(FLOW.sel===c.k&&!NU.busy&&!(document.getElementById("nuText")||{}).value) nuPaint(); });
  }catch(e){ console.error(e); } }; }
document.addEventListener("click",e=>{ if(!document.body.classList.contains("flow-mode")) return; const f=e.target.closest&&e.target.closest("[data-nuflag]"); if(f){ e.preventDefault(); e.stopPropagation(); const art=f.closest("article"); nuOpen(art?art.dataset.eid+":"+f.dataset.nuflag:null); return; } if(e.target.id==="nuSend") nuSend(); },true);
document.addEventListener("input",e=>{ if(e.target.id==="nuText"){ const c=document.getElementById("nuCnt"); if(c) c.textContent=e.target.value.length+"/2000"; } });
document.addEventListener("change",e=>{ if(e.target.id==="nuBlock") NU.blk=e.target.value||null; });
/* lista: filtr „Do pomocy” + plakietka „ma uwagi” */
{ const _fl=flowList; flowList=function(){ if(FLOW.st!=="help") return _fl(); const s=FLOW.st; FLOW.st="all"; let L; try{ L=_fl(); } finally{ FLOW.st=s; } const M=nuMeta(); L=L.filter(nuHelp); const a=L.filter(c=>M.has(c.n)), b=L.filter(c=>!M.has(c.n)); L=a.concat(b); L._meta=a.length; return L; }; }
{ const _rh=rowHtml; rowHtml=function(c){ let h=_rh(c); if(NU.all[c.k]){ const i=h.lastIndexOf("</button>"); if(i>=0) h=h.slice(0,i)+`<span class="nu-has" title="Ta karta ma uwagi (${NU.all[c.k]})">💬</span>`+h.slice(i); } return h; }; }
{ const _lp=flowListPaint; flowListPaint=function(m){ _lp(m); if(FLOW.st==="help"){ const cnt=document.getElementById("flowCnt"); if(cnt&&LIST) cnt.textContent=LIST.length+" kart do pomocy, w tym "+(LIST._meta||0)+" z mety (na początku listy)"; } }; }
{ const _fs=flowShell; flowShell=function(){ _fs(); const bar=document.getElementById("flowSts"); if(bar&&!bar.querySelector('[data-flst="help"]')){ const b=document.createElement("button"); b.type="button"; b.dataset.flst="help"; b.setAttribute("aria-pressed",String(FLOW.st==="help")); b.textContent="🙋 Do pomocy"; bar.appendChild(b); } }; }
/* @if pages */
if(!PAGES) nuAll();
/* @else */
nuAll();
/* @endif */
window.FLOWNU={help:nuHelp,list:()=>LIST,nu:NU};

/* flow-uwagi-end */
/* @if cf11 */
/* flow-cf11-draft-filter-start */
/* flow-cf11-draft-filter-v1 */
function cfDfHas(m,k){ return !!(m&&typeof m.has==="function"&&m.has(k)); }
function cfDfCounts(){ const fx=typeof FLOWX!=="undefined"&&FLOWX; const list=typeof CARDS!=="undefined"&&Array.isArray(CARDS)?CARDS:[]; let draft=0, approved=0;
  for(const c of list){ if(!c) continue; if(cfDfHas(fx&&fx.drafts,c.k)) draft++; if(cfDfHas(fx&&fx.saved,c.k)) approved++; }
  return {draft,approved}; }
function cfDfSyncChips(){ const bar=document.getElementById("flowSts"); if(!bar) return; const cnt=cfDfCounts();
  const set=(st,txt)=>{ let b=bar.querySelector('[data-flst="'+st+'"]'); if(!b){ b=document.createElement("button"); b.type="button"; b.dataset.flst=st; bar.appendChild(b); } b.setAttribute("aria-pressed",String(FLOW.st===st)); b.textContent=txt; };
  set("draft","📝 Szkice ("+cnt.draft+")"); set("approved","✅ Zatwierdzone ("+cnt.approved+")"); }
window.cfDfRefresh=function(){ try{ if((FLOW.st==="draft"||FLOW.st==="approved")&&document.getElementById("flowList")) flowListPaint(); else cfDfSyncChips(); }catch(e){} };
{ const _lpDf=flowListPaint; flowListPaint=function(m){ _lpDf(m); try{ cfDfSyncChips(); }catch(e){} }; }
{ const _fsDf=flowShell; flowShell=function(){ _fsDf(); try{ cfDfSyncChips(); }catch(e){} }; }
/* flow-cf11-draft-filter-end */
/* @endif */
})();

/* flow-4a-end */
