# Raport R3 — Adapter `src/js/cf11/adapter.js`

- Łączna liczba efektów z opisem klockowym `v2` w `data/card-flows.json`: **899**
- Konwersja `FG.fromV2` ze statusem `ok`: **899/899 (100%)**
- Zgodność sekwencji operacji (`cat:op`): **182/899 (20.2%)**
- Identyczne `nodes` 1:1: **181/899**

Różnice w `nodes` wynikają głównie z post-processingu reguł pasywnych (`f33`/`f35c`/`f45`) oraz fuzji `f39`/`f35b`, które w silniku uruchamiają się po adapterze.

## Przykładowe różnice (maks. 20)

- `0` **Donphan** (attack:Smashing Headbutt): saved=[trigger:onAttack,effect:damage,effect:discard] vs adapter=[trigger:onAttack,effect:discard]
- `1` **Team Rocket's Golbat** (attack:Confuse Ray): saved=[trigger:onAttack,effect:damage,effect:status] vs adapter=[trigger:onAttack,effect:status]
- `3` **Wo-Chien** (attack:Entangling Whip): saved=[trigger:onAttack,effect:damage,effect:discard] vs adapter=[trigger:onAttack,effect:discard]
- `4` **Marnie's Purrloin** (attack:Pointy Nails): saved=[trigger:onAttack,effect:damage,if:gate,effect:damage_plus] vs adapter=[trigger:onAttack,if:gate,effect:damage_plus]
- `5` **Erika's Oddish** (attack:Reckless Charge): saved=[trigger:onAttack,effect:damage,effect:self_damage] vs adapter=[trigger:onAttack,effect:self_damage]
- `7` **Mismagius ex** (attack:Hexa-Magic): saved=[trigger:onAttack,effect:damage,if:may,effect:draw_until] vs adapter=[trigger:onAttack,if:may,effect:draw_until]
- `10` **Pikachu** (attack:Fighting Lightning): saved=[trigger:onAttack,effect:damage,if:gate,effect:damage_plus] vs adapter=[trigger:onAttack,if:gate,effect:damage_plus]
- `12` **Mega Golurk ex** (attack:Goliath's Punch): saved=[trigger:onAttack,effect:damage,effect:self_damage] vs adapter=[trigger:onAttack,effect:self_damage]
- `13` **Pawmot** (attack:Voltaic Fist): saved=[trigger:onAttack,effect:damage,if:may,effect:self_damage,if:did,effect:status] vs adapter=[trigger:onAttack,if:may,effect:self_damage,if:did,effect:status]
- `14` **Gengar** (attack:Mind Jack): saved=[trigger:onAttack,effect:damage,effect:damage_plus_v11] vs adapter=[trigger:onAttack,effect:damage_plus_v11]
- `15` **Braviary** (attack:Aerial Ace): saved=[trigger:onAttack,effect:flip,effect:damage,if:gate,effect:damage_plus] vs adapter=[trigger:onAttack,effect:flip,if:gate,effect:damage_plus]
- `16` **Iron Crown** (attack:Deleting Slash): saved=[trigger:onAttack,effect:damage,if:gate,effect:damage_plus] vs adapter=[trigger:onAttack,if:gate,effect:damage_plus]
- `17` **Lilligant** (attack:Bemusing Aroma): saved=[trigger:onAttack,effect:flip,effect:damage,if:gate,effect:status,if:gate,effect:status,if:gate,effect:status] vs adapter=[trigger:onAttack,effect:flip,if:gate,effect:status,if:gate,effect:status,if:gate,effect:status]
- `20` **Sandygast** (attack:Sand Attack): saved=[trigger:onAttack,effect:damage,effect:lasting,effect:flip,if:gate,effect:attack_fails] vs adapter=[trigger:onAttack,effect:lasting,effect:flip,if:gate,effect:attack_fails]
- `21` **Yamper** (attack:Whimsy Tackle): saved=[trigger:onAttack,effect:flip,if:gate,effect:attack_fails,effect:damage] vs adapter=[trigger:onAttack,effect:flip,if:gate,effect:attack_fails]
- `22` **Amoonguss ex** (attack:Champignon's Swing): saved=[trigger:onAttack,effect:flip,effect:damage,if:gate,effect:damage_plus] vs adapter=[trigger:onAttack,effect:flip,if:gate,effect:damage_plus]
- `22` **Amoonguss ex** (attack:Spore Ball): saved=[trigger:onAttack,effect:damage,effect:status] vs adapter=[trigger:onAttack,effect:status]
- `23` **Tapu Lele** (attack:Perplex): saved=[trigger:onAttack,effect:damage,effect:status] vs adapter=[trigger:onAttack,effect:status]
- `25` **Poltchageist** (attack:Surprise Attack): saved=[trigger:onAttack,effect:flip,if:gate,effect:attack_fails,effect:damage] vs adapter=[trigger:onAttack,effect:flip,if:gate,effect:attack_fails]
- `26` **Fuecoco** (attack:Heat Burn): saved=[trigger:onAttack,effect:damage,effect:status] vs adapter=[trigger:onAttack,effect:status]
