/* ===== Kampania: mapa pikselowa w stylu GBA (własna grafika rysowana kodem, bez zasobów zewnętrznych) =====
   Siatka kafelków 16x16, płótno 192x288 px "sztuki" (12x18 kafelków), skalowane CAŁKOWITĄ wielokrotnością (CSS round(down)),
   paleta 32 kolorów (dzień / noc), własna czcionka bitmapowa 5x7, panel Odznak w stylu menu GBA.
   Animacja 2 klatek = dwa obrazy przełączane CSS steps(1) (wyłączane przy prefers-reduced-motion), zero pętli JS. */
const CPX_DAY = {g1:"#74c25a",g2:"#68b650",t1:"#245c36",t2:"#3a8a48",t3:"#62b85c",w1:"#3a78cc",w2:"#68a6ee",wd:"#26589e",wf:"#bce0ff",s1:"#dcbc7c",s2:"#bc9a5c",se:"#8c6c3c",p1:"#f6ecbc",
  wl:"#f6f2e4",ws:"#cdc5b0",ol:"#262838",dr:"#6b4430",wn:"#7ab8e8",fa:"#e0482c",fb:"#a83020",lv:"#ff8c2c",ea:"#f2c42c",eb:"#b88c14",da:"#8058c8",db:"#553a92",
  ra:"#34a874",rb:"#1f7552",gd:"#f6d24a",gb:"#a87a00",lk:"#7c8290",sk:"#f6c8a0",fl:"#e8607a",sh:"#4a8a3c",ty:"#f8e890",wh:"#ffffff",
  va:"#52484c",vb:"#3f363a",vs:"#2e272b",ua:"#8f98a6",ub:"#788290",us:"#586270",ma:"#3f4a5c",mb:"#333c4e",ms:"#252c3c",
  ha:"#7f9278",hb:"#6a7c64",hs:"#4a5846",pa:"#9e8cc4",pb:"#8672b0",ps:"#614e8a",ca:"#c48c5e",cb:"#ad764b",cs:"#7d5130",la:"#dfd8c8",lb:"#c8bfa8",ls:"#8f8672"};
const CPX_NIGHT = (()=>{ const o = {}; for(const k in CPX_DAY){ const n = parseInt(CPX_DAY[k].slice(1),16); const f = (v,m,a)=>Math.max(0,Math.min(255,Math.round(v*m+a)));
  const r = f(n>>16,.42,12), g = f((n>>8)&255,.5,20), b = f(n&255,.78,50); o[k] = "#"+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1); }
  o.wn = "#ffe27a"; o.gd = "#f6d24a"; o.ty = "#f8e890"; o.wh = "#ffffff"; o.wl = "#d9dcec"; o.lv = "#ff9c38"; return o; })();
const CPX_FONT = (()=>{ const s = {A:"0e,11,11,1f,11,11,11",B:"1e,11,11,1e,11,11,1e",C:"0e,11,10,10,10,11,0e",D:"1e,11,11,11,11,11,1e",E:"1f,10,10,1e,10,10,1f",F:"1f,10,10,1e,10,10,10",
  G:"0e,11,10,17,11,11,0f",H:"11,11,11,1f,11,11,11",I:"0e,04,04,04,04,04,0e",J:"07,02,02,02,02,12,0c",K:"11,12,14,18,14,12,11",L:"10,10,10,10,10,10,1f",M:"11,1b,15,15,11,11,11",
  N:"11,11,19,15,13,11,11",O:"0e,11,11,11,11,11,0e",P:"1e,11,11,1e,10,10,10",Q:"0e,11,11,11,15,12,0d",R:"1e,11,11,1e,14,12,11",S:"0f,10,10,0e,01,01,1e",T:"1f,04,04,04,04,04,04",
  U:"11,11,11,11,11,11,0e",V:"11,11,11,11,11,0a,04",W:"11,11,11,15,15,15,0a",X:"11,11,0a,04,0a,11,11",Y:"11,11,0a,04,04,04,04",Z:"1f,01,02,04,08,10,1f",
  0:"0e,11,13,15,19,11,0e",1:"04,0c,04,04,04,04,0e",2:"0e,11,01,02,04,08,1f",3:"1f,02,04,02,01,11,0e",4:"02,06,0a,12,1f,02,02",5:"1f,10,1e,01,01,11,0e",6:"06,08,10,1e,11,11,0e",
  7:"1f,01,02,04,08,08,08",8:"0e,11,11,0e,11,11,0e",9:"0e,11,11,0f,01,02,0c"," ":"00,00,00,00,00,00,00","/":"01,01,02,04,08,10,10","-":"00,00,00,1f,00,00,00",".":"00,00,00,00,00,00,04",
  ":":"00,04,00,00,00,04,00","!":"04,04,04,04,04,00,04","?":"0e,11,01,02,04,00,04","+":"00,04,04,1f,04,04,00","✓":"00,01,02,14,08,00,00",">":"08,04,02,01,02,04,08","Ł":"10,10,14,18,10,10,1f",
  "·":"00,00,04,0e,04,00,00","(":"02,04,08,08,08,04,02",")":"08,04,02,02,02,04,08","'":"04,04,08,00,00,00,00"};
  const f = {}; for(const k in s) f[k] = s[k].split(",").map(h=>parseInt(h,16)); return f; })();
const CPX_ACC = {"Ż":["Z","dot"],"Ź":["Z","ac"],"Ó":["O","ac"],"Ś":["S","ac"],"Ć":["C","ac"],"Ń":["N","ac"],"Ę":["E","og"],"Ą":["A","og"]};
const CPX_GL = {
  flame:["...#...","..##...",".####.#",".######","#######","#######",".#####."],
  bolt:["....##.","...##..","..##...",".#####.","...##..","..##...","..#...."],
  moon:["..###..",".##....","##.....","##.....","##.....",".##..#.","..###.."],
  fang:["#.....#","##...##","#######",".#####.",".#.#.#.","..###..","...#..."],
  drop:["...#...","..###..",".#####.","#######","#######",".#####.","..###.."],
  leaf:["..#####",".######","###.###","##.##..",".###...",".#.....","#......"],
  star:["...#...","...#...",".#####.","..###..",".##.##.",".#...#.","#.....#"],
  fist:["..####.",".######","#######","#######",".#####.",".#####.","..###.."],
  cup:["#######","#.###.#","#.###.#",".#####.","..###..","...#...","..###.."]};
const CPX_GY = {fire:{a:"fa",b:"fb",g:"flame"},elec:{a:"ea",b:"eb",g:"bolt"},dark:{a:"da",b:"db",g:"moon"},dragon:{a:"ra",b:"rb",g:"fang"},water:{a:"w1",b:"w2",g:"drop"},grass:{a:"t2",b:"t1",g:"leaf"},psychic:{a:"fl",b:"da",g:"star"},fighting:{a:"se",b:"dr",g:"fist"},league:{a:"gd",b:"gb",g:"cup"}};
const CPX_ME = {
  top:["....kkkk....","...krrrrk...","..krrrrrrk..","..kkkkkkkk..","..kssssssk..","..kskssksk..","..kssssssk..","...kssssk...","..kbbbbbbk..",".kkbbwwbbkk.",".ksbbwwbbsk.","..kbbbbbbk..","..kggggggk.."],
  legA:["..kgg..ggk..","..kww..wwk..","...kk..kk..."],
  legB:["..kggg.ggk..","..kwww.wwk..","...kkk.kk..."]};
const CPX_CACHE = {};

function cpxRng(seed){ let s = seed>>>0; return ()=>((s = (s*1664525+1013904223)>>>0)/4294967296); }
function cpxNew(W,H,th){
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  const pal = th==="n" ? CPX_NIGHT : CPX_DAY;
  const R = (a,b,w,h,k)=>{ if(w<=0||h<=0) return; x.fillStyle = pal[k]; x.fillRect(Math.round(a),Math.round(b),Math.round(w),Math.round(h)); };
  return {c, R};
}
function cpxSpr(R,rows,x,y,cm){ rows.forEach((row,j)=>{ for(let i=0;i<row.length;i++){ const ch = row[i]; if(ch!=="."&&ch!==" "){ const k = typeof cm==="string" ? cm : cm[ch]; if(k) R(x+i,y+j,1,1,k); } } }); }
function cpxSprOl(R,rows,x,y,cm,ol){ [[-1,0],[1,0],[0,-1],[0,1]].forEach(d=>cpxSpr(R,rows,x+d[0],y+d[1],ol)); cpxSpr(R,rows,x,y,cm); }
function cpxGlyph(R,ch,x,y,k){
  const a = CPX_ACC[ch]; const base = a ? a[0] : ch; const rows = CPX_FONT[base] || CPX_FONT["?"];
  for(let r=0;r<7;r++){ const v = rows[r]; for(let c=0;c<5;c++) if(v&(16>>c)) R(x+c,y+r,1,1,k); }
  if(a){ if(a[1]==="ac"){ R(x+3,y-2,1,1,k); R(x+2,y-1,1,1,k); } else if(a[1]==="dot") R(x+2,y-2,1,1,k); else R(x+4,y+7,1,1,k); }
}
function cpxText(R,s,x,y,k,o,al){
  s = String(s).toUpperCase(); const w = s.length*6-1; if(al==="r") x -= w; else if(al==="c") x -= Math.floor(w/2);
  if(o) for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++) if(dx||dy) for(let i=0;i<s.length;i++) cpxGlyph(R,s[i],x+i*6+dx,y+dy,o);
  for(let i=0;i<s.length;i++) cpxGlyph(R,s[i],x+i*6,y,k);
}
function cpxLeg(R,p,q,t,k){ const h = t/2; R(Math.min(p[0],q[0])-h,Math.min(p[1],q[1])-h,Math.abs(p[0]-q[0])+t,Math.abs(p[1]-q[1])+t,k); }
function cpxTree(R,x,y){
  const rows = [[5,6],[3,10],[2,12],[1,14],[1,14],[0,16],[0,16],[0,16],[1,14],[2,12],[3,10]];
  rows.forEach((r,i)=>R(x+r[0],y+i,r[1],1,"ol"));
  rows.forEach((r,i)=>{ if(i>0&&i<rows.length-1) R(x+r[0]+1,y+i,r[1]-2,1,i>7?"t1":"t2"); });
  R(x+4,y+3,3,1,"t3"); R(x+3,y+4,2,1,"t3"); R(x+9,y+5,3,1,"t3"); R(x+5,y+2,2,1,"t3");
  R(x+5,y+11,1,4,"ol"); R(x+10,y+11,1,4,"ol"); R(x+6,y+11,4,4,"se"); R(x+4,y+15,8,1,"sh");
}
function cpxRock(R,x,y,w,h){
  const cx = Math.round(x+w/2);
  for(let r=0;r<h;r++){ const half = (r+1)*w/(2*h); const L = Math.round(cx-half), Rr = Math.round(cx+half); R(L,y+r,Rr-L,1,"ol"); R(L+1,y+r,Math.max(0,cx-L-1),1,"ws"); R(cx,y+r,Math.max(0,Rr-cx-1),1,"lk"); }
  R(cx-1,y+1,2,1,"wh"); R(cx-2,y+3,2,1,"wl");
}
function cpxWin(R,x,y,w,h){
  R(x+1,y,w-2,h,"ol"); R(x,y+1,w,h-2,"ol"); R(x+1,y+1,w-2,h-2,"wl");
  R(x+2,y+2,w-4,1,"w1"); R(x+2,y+h-3,w-4,1,"w1"); R(x+2,y+2,1,h-4,"w1"); R(x+w-3,y+2,1,h-4,"w1"); R(x+3,y+3,w-6,h-6,"wl");
}
function cpxBadge(R,x,y,id,won,star){
  const g = CPX_GY[id] || CPX_GY.league, w = [4,8,10,12,12,12,12,12,12,10,8,4];
  w.forEach((ww,i)=>R(x+(12-ww)/2,y+i,ww,1,"ol"));
  w.forEach((ww,i)=>{ if(i>0&&i<11) R(x+(12-ww)/2+1,y+i,ww-2,1,won?g.a:"ws"); });
  if(won){ R(x+2,y+3,1,2,"wh"); R(x+4,y+9,5,1,g.b); }
  cpxSpr(R,CPX_GL[g.g],x+2,y+2,won?"wh":"lk");
  if(star) cpxSprOl(R,["..#..","#####",".###.","#...#"],x+9,y-1,{"#":"gd"},"ol");
}
function cpxLock(R,x,y){ R(x+2,y,5,1,"ol"); R(x+1,y+1,1,4,"ol"); R(x+7,y+1,1,4,"ol"); R(x,y+4,9,7,"ol"); R(x+1,y+5,7,5,"gd"); R(x+4,y+6,1,3,"ol"); }
function cpxCheck(R,x,y){ const w = [4,8,10,10,10,10,10,10,8,4]; w.forEach((ww,i)=>R(x+(10-ww)/2,y+i,ww,1,"ol")); w.forEach((ww,i)=>{ if(i>0&&i<9) R(x+(10-ww)/2+1,y+i,ww-2,1,"t2"); });
  [[2,5],[3,6],[4,5],[5,4],[6,3],[7,2]].forEach(p=>R(x+p[0],y+p[1]-1,1,1,"wh")); }
/* budynek Sali 40x36 (lewy górny róg x,y); center = Centrum Pokémon (róż, piłka) */
function cpxGym(R,x,y,id,won,center){
  const g = center ? {a:"fl",b:"fa",g:null} : (CPX_GY[id] || CPX_GY.league);
  for(let r=0;r<14;r++){ const ins = 7 - Math.floor(r*7/13); R(x+ins,y+r,40-2*ins,1,(r%3===2||r===13)?g.b:g.a); R(x+ins,y+r,1,1,"ol"); R(x+39-ins,y+r,1,1,"ol"); }
  R(x+7,y,26,1,"ol"); R(x,y+13,40,1,"ol");
  R(x+3,y+14,34,17,"ol"); R(x+4,y+14,32,16,"wl"); R(x+32,y+14,4,16,"ws"); R(x+4,y+28,32,2,"ws");
  R(x+7,y+18,6,6,"ol"); R(x+8,y+19,4,4,"wn"); R(x+27,y+18,6,6,"ol"); R(x+28,y+19,4,4,"wn");
  R(x+16,y+19,8,12,"ol"); R(x+17,y+20,6,11,"dr"); R(x+22,y+25,1,1,"gd");
  R(x+2,y+31,36,2,"sh"); R(x+15,y+31,10,5,"se"); R(x+16,y+31,8,5,"s1");
  if(center){ [[2,3],[1,5],[0,7],[0,7],[0,7],[1,5],[2,3]].forEach((q,i)=>R(x+16+q[0],y+3+i,q[1],1,"ol")); R(x+18,y+4,3,1,"fa"); R(x+17,y+5,5,1,"fa"); R(x+17,y+7,5,1,"wh"); R(x+18,y+8,3,1,"wh"); R(x+19,y+6,1,1,"wh"); }
  else { R(x+30,y-7,1,9,"ol"); R(x+31,y-7,6,4,"ol"); R(x+31,y-6,5,2,won?"gd":"lk"); cpxSpr(R,CPX_GL[g.g],x+16,y+4,"wh"); }
}
function cpxLeague(R,x,y,won,open){
  const a = open ? "gd" : "lk", b = open ? "gb" : "ol";
  for(let r=0;r<16;r++){ const ins = 14 - Math.floor(r*14/15); R(x+ins,y+r,56-2*ins,1,(r%4===3)?b:a); R(x+ins,y+r,1,1,"ol"); R(x+55-ins,y+r,1,1,"ol"); }
  R(x+14,y,28,1,"ol"); R(x,y+15,56,1,"ol");
  R(x+4,y+16,48,22,"ol"); R(x+5,y+16,46,21,"wl"); R(x+5,y+32,46,5,"ws");
  [7,41].forEach(px=>{ R(px,y+16,8,22,"ol"); R(px+1,y+16,6,22,"wl"); R(px+5,y+16,2,22,"ws"); });
  R(x+20,y+20,16,18,"ol"); R(x+21,y+21,14,17,"dr"); R(x+27,y+21,2,17,"ol");
  R(x+8,y+38,40,2,"ws"); R(x+6,y+40,44,2,"s2"); R(x+4,y+42,48,2,"se");
  R(x+27,y-8,1,9,"ol"); R(x+28,y-8,7,4,"ol"); R(x+28,y-7,6,2,won?"gd":"lk");
  if(open) cpxSpr(R,CPX_GL.cup,x+25,y+5,"wh"); else cpxLock(R,x+24,y+22);
}
function cpxBrackets(R,x,y,w,h,f,hot){ const k = hot ? (f?"wh":"gd") : (f?"gd":"wh"), o = f?1:0; x -= o; y -= o; w += 2*o; h += 2*o;
  const arms = [[x,y,6,2],[x,y,2,6],[x+w-6,y,6,2],[x+w-2,y,2,6],[x,y+h-2,6,2],[x,y+h-6,2,6],[x+w-6,y+h-2,6,2],[x+w-2,y+h-6,2,6]];
  arms.forEach(q=>R(q[0]-1,q[1]-1,q[2]+2,q[3]+2,"ol")); arms.forEach(q=>R(q[0],q[1],q[2],q[3],k)); }
function cpxDim(R,x,y,w,h){ for(let j=0;j<h;j++) for(let i=(j&1);i<w;i+=2) if(((i>>1)+(j>>1))%2===0) R(x+i,y+j,1,1,"ol"); }
function cpxTrainer(R,x,y,f){
  const cm = {k:"ol",r:"fa",s:"sk",b:"w1",w:"wl",g:"lk"}; const yy = y - (f?1:0);
  R(x+1,y+15,10,2,"sh");
  cpxSpr(R,CPX_ME.top,x,yy,cm); cpxSpr(R,f?CPX_ME.legB:CPX_ME.legA,x,yy+13,cm);
}
function cpxTerrain(R,W,H,seed){
  const rnd = cpxRng(seed);
  R(0,0,W,H,"g1");
  for(let i=0;i<W*H/70;i++){ const x = Math.floor(rnd()*(W-4)), y = Math.floor(rnd()*(H-3)); R(x,y,3,1,"g2"); R(x+1,y+1,1,1,"g2"); }
  for(let i=0;i<W*H/260;i++){ const x = Math.floor(rnd()*(W-4)), y = Math.floor(rnd()*(H-3)); R(x,y+1,1,1,"sh"); R(x+1,y,1,2,"sh"); R(x+2,y+1,1,1,"sh"); }
  const fl = []; for(let i=0;i<W*H/900;i++) fl.push([Math.floor(rnd()*(W-6))+2, Math.floor(rnd()*(H-6))+2, rnd()<.5]);
  return fl;
}
function cpxFlowers(R,fl){ fl.forEach(f=>{ const k = f[2]?"fl":"wh"; R(f[0],f[1]+1,1,1,k); R(f[0]+2,f[1]+1,1,1,k); R(f[0]+1,f[1],1,1,k); R(f[0]+1,f[1]+2,1,1,k); R(f[0]+1,f[1]+1,1,1,"ea"); }); }
function cpxWater(R,rows,f,off){
  rows.forEach(r=>{ R(r[0]-2,r[1],r[2]+4,r[3],"sh"); R(r[0]-1,r[1]-1,r[2]+2,r[3]+2,"sh"); });
  rows.forEach(r=>R(r[0],r[1],r[2],r[3],"w1"));
  rows.forEach((r,i)=>{ const wx = r[0]+3+((i*7+off)%Math.max(4,r[2]-12))+(f?2:0); R(wx,r[1]+1,5,1,"w2"); R(wx+7,r[1]+r[3]-2,3,1,"wn"); });
}
function cpxStateKey(S){ return S.gyms.map(g=>(g.won?"W":"-")+g.done).join("")+(S.lg.won?"L":S.lg.open?"o":"x")+S.lg.done+S.nB; }

/* Mistrz (lider) Sali na mapie: mała postać (9x12) stoi przed stadionem; kolory wg Sali. Stan: zdobyta = szary + gwiazdka, w trakcie = „!”, Liga zablokowana = sylwetka. */
const CPX_LD = {fire:{T:"ws",C:"fa",D:"fb"},elec:{T:"ea",C:"sh",D:"t1"},dark:{T:"ol",C:"da",D:"db"},dragon:{T:"fa",C:"wl",D:"fb"},water:{T:"w2",C:"w1",D:"ol"},grass:{T:"t3",C:"t2",D:"t1"},psychic:{T:"fl",C:"da",D:"db"},fighting:{T:"s2",C:"se",D:"dr"},league:{T:"fa",C:"w1",D:"ws",H:"ol"}};
const CPX_LDR = ["..ooooo..",".oTTTTTo.",".oTTTTTo.",".oSSSSSo.",".oSoSoSo.","..oSSSo..",".ooCCCoo.","oCCGGGCCo","oSCCCCCSo",".oDDDDDo.",".oDDoDDo.",".ooo.ooo."];
function cpxLeader(R,x,y,id,st,f){
  const p = CPX_LD[id] || CPX_LD.league, yy = y - (f&&st!=="won"?1:0), g = st==="won", lk = st==="locked";
  R(x,y+12,9,1,"sh");
  const cm = {o:"ol",S:lk?"lk":"sk",G:lk?"lk":"gd",T:lk?"lk":(g?"ws":p.T),C:lk?"lk":(g?"ws":p.C),D:lk?"lk":(g?"lk":p.D)};
  cpxSpr(R,CPX_LDR,x,yy,cm);
  if(p.H && !lk && !g) { R(x+2,yy+2,5,1,p.H); }
  if(g) cpxSprOl(R,[".#.","###",".#."],x+3,yy-5,{"#":"gd"},"ol");
  else if(st==="live") cpxSprOl(R,["#","#","#",".","#"],x+4,yy-7,{"#":"gd"},"ol");
}
function cpxDarkTree(R,x,y){
  const rows = [[5,6],[3,10],[2,12],[1,14],[1,14],[0,16],[0,16],[0,16],[1,14],[2,12],[3,10]];
  rows.forEach((r,i)=>R(x+r[0],y+i,r[1],1,"ol"));
  rows.forEach((r,i)=>{ if(i>0&&i<rows.length-1) R(x+r[0]+1,y+i,r[1]-2,1,i>7?"ms":"mb"); });
  R(x+4,y+3,3,1,"db"); R(x+3,y+4,2,1,"db"); R(x+9,y+5,3,1,"da"); R(x+5,y+2,2,1,"da");
  R(x+5,y+11,1,4,"ol"); R(x+10,y+11,1,4,"ol"); R(x+6,y+11,4,4,"vs"); R(x+4,y+15,8,1,"ms");
}
function cpxCrystal(R,x,y,c1,c2,c3,f,bob){
  const yy = y - (bob&&f?1:0);
  R(x+2,yy,2,1,"ol"); R(x+1,yy+1,4,2,"ol"); R(x,yy+3,6,5,"ol"); R(x+1,yy+8,4,2,"ol"); R(x+2,yy+10,2,1,"ol");
  R(x+2,yy+1,2,2,c2); R(x+1,yy+3,4,5,c1); R(x+2,yy+8,2,2,c1);
  R(x+2,yy+2,2,3,c2); R(x+3,yy+3,1,4,c3);
  if(f){ R(x+1,yy+1,1,1,"wh"); R(x+4,yy+4,1,1,"wh"); } else { R(x+2,yy+2,1,1,"wh"); }
}
function cpxTorch(R,x,y,f){
  R(x+1,y+5,3,7,"ol"); R(x+2,y+6,1,5,"dr"); R(x,y+4,5,2,"ol"); R(x+1,y+4,3,1,"lk");
  R(x,y+1+(f?0:1),5,3,"fa"); R(x+1,y+(f?0:1),3,3,"lv"); R(x+2,y+1,1,2,f?"wh":"ty");
  if(f) R(x+3,y-1,1,1,"gd"); else R(x+1,y-1,1,1,"lv");
}
function cpxPylon(R,x,y,f){
  R(x+3,y+2,3,14,"ol"); R(x+4,y+3,1,12,"lk");
  R(x+1,y+12,7,3,"ol"); R(x+2,y+13,5,1,"us"); R(x+3,y+12,3,1,"wl");
  R(x,y+5,9,2,"ol"); R(x+1,y+5,7,1,"lk"); R(x+1,y+8,7,2,"ol"); R(x+2,y+8,5,1,"wl");
  R(x+2,y-2,5,5,"ol"); R(x+3,y-1,3,3,f?"wh":"ea"); R(x+4,y,1,1,f?"ea":"ty");
  if(f){ R(x-2,y-1,2,1,"ea"); R(x,y-2,1,1,"wh"); R(x+7,y,2,1,"ea"); R(x+8,y+1,1,1,"wh"); }
  else { R(x-1,y+1,2,1,"wh"); R(x+7,y-2,2,1,"ea"); }
}
function cpxPillar(R,x,y,h,accent){
  R(x,y,8,3,"ol"); R(x+1,y+1,6,1,"wl");
  R(x+1,y+3,6,h,"ol"); R(x+2,y+3,4,h,"wl"); R(x+5,y+3,1,h,"ws");
  R(x,y+3+h,8,3,"ol"); R(x+1,y+4+h,6,1,"ws");
  if(accent){ R(x+3,y+5,2,Math.max(2,h-4),accent); R(x+3,y+1,2,1,"gd"); }
}
function cpxBanner(R,x,y,c1,c2,f){
  R(x+2,y,2,16,"ol"); R(x+3,y+1,1,14,"dr"); R(x+1,y,4,2,"gd");
  const sw = f?1:0;
  R(x,y+2,7+sw,9,"ol"); R(x+1,y+3,5+sw,7,c1); R(x+2,y+4,3+sw,2,c2); R(x+2+sw,y+7,2,2,c2);
  R(x+1,y+10,2,2,"ol"); R(x+4+sw,y+10,2,2,"ol"); R(x+2,y+10,1,1,c1); R(x+5+sw,y+10,1,1,c1);
}
function cpxLantern(R,x,y,cGlow,f){
  R(x,y,6,2,"ol"); R(x+1,y+1,4,1,"lk");
  R(x+1,y+2,4,4,"ol"); R(x+2,y+3,2,2,f?"wh":cGlow);
  R(x,y+6,6,2,"ol"); R(x+1,y+6,4,1,"ws"); R(x+2,y+8,2,4,"ol"); R(x+2,y+8,1,3,"lk");
}
function cpxSpark(R,x,y,k){ R(x+1,y,1,3,k); R(x,y+1,3,1,k); }
function cpxGround(R,W,H,seed,base,alt,tuft){
  const rnd = cpxRng(seed);
  R(0,0,W,H,base);
  for(let i=0;i<W*H/70;i++){ const x = Math.floor(rnd()*(W-4)), y = Math.floor(rnd()*(H-3)); R(x,y,3,1,alt); R(x+1,y+1,1,1,alt); }
  for(let i=0;i<W*H/260;i++){ const x = Math.floor(rnd()*(W-4)), y = Math.floor(rnd()*(H-3)); R(x,y+1,1,1,tuft); R(x+1,y,1,2,tuft); R(x+2,y+1,1,1,tuft); }
  const fl = []; for(let i=0;i<W*H/900;i++) fl.push([Math.floor(rnd()*(W-6))+2, Math.floor(rnd()*(H-6))+2, rnd()<.5]);
  return fl;
}
function cpxLavaPool(R,x,y,w,h,f){
  R(x-1,y,w+2,h,"vs"); R(x,y-1,w,h+2,"vs");
  R(x,y,w,h,"fb"); R(x+1,y+1,w-2,h-2,"fa");
  const ox = f?2:0;
  for(let i=0;i<Math.max(1,Math.floor(w/8));i++){
    const lx = x+2+((i*9+ox)%Math.max(2,w-6)), ly = y+2+((i*5)%Math.max(2,h-4));
    R(lx,ly,Math.min(5,w-4),2,"lv"); R(lx+1,ly,2,1,f?"wh":"gd");
  }
}
function cpxTileGrid(R,x,y,w,h,sz,cLine,cAlt){
  for(let yy=y;yy<y+h;yy+=sz) for(let xx=x;xx<x+w;xx+=sz){
    if(((Math.floor((xx-x)/sz)+Math.floor((yy-y)/sz))&1)===0) R(xx,yy,Math.min(sz,x+w-xx),Math.min(sz,y+h-yy),cAlt);
  }
  for(let yy=y;yy<=y+h;yy+=sz) R(x,yy,w,1,cLine);
  for(let xx=x;xx<=x+w;xx+=sz) R(xx,y,1,h,cLine);
}
function cpxDrawMap(th,f,S){
  const W = 192, H = 288, {c,R} = cpxNew(W,H,th);
  const fl = cpxTerrain(R,W,H,11);
  /* Południowe morze z głębszą falą i wysepką koło Pallet Town */
  const sea = []; [146,142,138,132,126,122,120,118,118,116,116].forEach((xl,i)=>sea.push([xl,244+i*4,W-xl,4]));
  sea.forEach(r=>R(r[0]-4,r[1],4,4,"s1"));
  cpxWater(R,sea,f,3);
  sea.forEach((r,i)=>{ if(i>1) R(r[0]+Math.min(20,W-r[0]),r[1],W-r[0]-Math.min(20,W-r[0]),4,"wd"); if((i+f)%2===0) R(r[0]+1,r[1]+1,2,2,"wf"); R(r[0]+10+((i*5+(f?2:0))%24),r[1]+2,4,1,"w2"); });
  R(156,268,26,16,"s1"); R(158,266,22,2,"wf"); R(159,270,20,11,"g1"); R(160,271,6,2,"g2"); R(176,278,3,2,"s2"); R(162,280,2,2,"fl");
  /* Jezioro smoków + wodospad (okolice N[4] / Vermilion) */
  R(0,52,46,66,"ha"); for(let i=0;i<18;i++) R(2+(i*7)%38,56+(i*11)%52,3,2,"hb");
  R(12,108,34,34,"hs");
  cpxWater(R,[[20,108,18,5],[16,113,26,5],[14,118,30,6],[14,124,30,6],[16,130,26,5],[20,135,18,5]],f,1);
  /* Strefa Mroku (okolice N[3] / Cerulean) */
  R(156,92,36,56,"ma"); for(let i=0;i<14;i++) R(158+(i*9)%30,96+(i*7)%48,3,2,"mb");
  cpxWater(R,[[164,104,20,5],[162,109,24,6],[166,115,16,4]],f,2);
  R(166,108,6,1,"da"); R(175,112,5,1,f?"fl":"da");
  cpxCrystal(R,178,124,"db","da","fl",f,false); cpxCrystal(R,160,141,"db","da","wl",f,false);
  /* Strefa Elektryczna (okolice N[2] / Pewter) */
  R(0,140,34,58,"ua"); cpxTileGrid(R,0,140,32,56,8,"us","ub");
  R(14,164,22,2,"us"); R(14+(f?6:1),164,4,2,"ea"); R(26,154,2,12,"us"); R(26,154+(f?2:7),2,3,"ty");
  cpxPylon(R,4,148,f); cpxPylon(R,6,180,f);
  /* Strefa Ognia / wulkan (okolice N[1] / Viridian) */
  R(156,174,36,58,"va"); for(let i=0;i<16;i++) R(158+(i*5)%30,178+(i*9)%50,4,2,"vb");
  cpxRock(R,162,174,30,22); cpxLavaPool(R,166,192,20,10,f);
  R(175,212,15,6,"vs"); R(176,213,13,4,"fb"); R(178,214,9,2,f?"lv":"fa");
  if(f){ R(172,186,1,1,"gd"); R(184,183,1,1,"lv"); } else { R(176,184,1,1,"lv"); R(180,188,1,1,"gd"); }
  /* Płaskowyż Indigo / góry + taras ceremonialny (okolice N[5]) */
  R(62,0,90,62,"la"); cpxTileGrid(R,64,2,86,58,8,"ls","lb");
  cpxRock(R,0,32,32,26); cpxRock(R,142,30,50,38); cpxRock(R,170,50,22,22);
  cpxRock(R,148,0,28,28); cpxRock(R,168,14,24,24);
  /* Wodospad ze szczytów Smoków do jeziora (obok lidera Vermilion) */
  R(8,56,10,54,"ol"); R(9,56,8,54,"w1"); R(10,56+(f?2:0),2,52,"w2"); R(14,58+(f?0:3),2,48,"wf");
  R(9,106,8,3,f?"wh":"wf"); R(12,108,12,2,"w2");
  cpxPillar(R,0,66,12,"ra"); cpxPillar(R,34,94,10,"gd");
  /* Drzewa (ciemne w strefie Mroku, zielone na reszcie regionu) */
  const T = [[-6,0],[-6,14],[-6,28],[-6,150],[-6,166],[-6,182],[-6,198],[-6,214],[-6,230],[-6,246],[-6,262],[-6,274],[8,196],[10,226],[12,272],[28,270],
    [182,80],[182,148],[180,164],[170,262],[182,0],[166,0],[8,2],[22,4]];
  T.slice().sort((a,b)=>a[1]-b[1]).forEach(t=>cpxTree(R,t[0],t[1]));
  cpxDarkTree(R,178,94); cpxDarkTree(R,180,114); cpxDarkTree(R,176,136);
  cpxFlowers(R,fl.filter(p=>!(p[0]>152&&p[1]>170&&p[1]<236)&&!(p[0]<36&&p[1]>136&&p[1]<200)&&!(p[0]>152&&p[1]>88&&p[1]<150)&&!(p[0]>60&&p[1]<64)&&!(p[0]<46&&p[1]>50&&p[1]<118)));
  /* Chorągwie Ligi Indigo (symetrycznie nad dachem stadionu) */
  cpxBanner(R,79,8,"w1","gd",f); cpxBanner(R,122,8,"fa","gd",f);
  if(f){ cpxSpark(R,144,10,"gd"); cpxSpark(R,86,3,"wh"); } else { cpxSpark(R,142,24,"wh"); cpxSpark(R,132,3,"gd"); }
  const N = [{x:46,y:256},{x:140,y:212},{x:52,y:168},{x:140,y:124},{x:52,y:80},{x:104,y:40}];
  const legs = []; for(let i=0;i<5;i++){ const a = N[i], b = N[i+1], m = Math.round((a.y+b.y)/2); legs.push([[a.x,a.y],[a.x,m],[b.x,m],[b.x,b.y]]); }
  legs.forEach(p=>{ for(let j=0;j<3;j++) cpxLeg(R,p[j],p[j+1],12,"se"); });
  legs.forEach((p,i)=>{ const done = i < S.walked; for(let j=0;j<3;j++) cpxLeg(R,p[j],p[j+1],10,done?"p1":"s1");
    const rr = cpxRng(40+i);
    for(let j=0;j<3;j++){ const a = p[j], b = p[j+1], len = Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
      for(let t=3;t<len;t+=(done?8:6)){ const px = a[0]+(b[0]-a[0])*t/len, py = a[1]+(b[1]-a[1])*t/len;
        if(done) R(px-1,py-1,2,2,"gd"); else R(px+Math.round(rr()*4-2)*(a[0]===b[0]?1:0),py+Math.round(rr()*4-2)*(a[1]===b[1]?1:0),2,1,"s2"); } } });
  const side = [1,-1,1,-1,1,-1];
  const lab = (n,l1,l2,c2)=>{ const lx = side[n]>0 ? N[n].x+26 : N[n].x-26, al = side[n]>0 ? "l" : "r"; const ty = N[n].y-9;
    cpxText(R,l1,lx,ty,"wh","ol",al); cpxText(R,l2,lx,ty+11,c2||"ty","ol",al); };
  cpxGym(R,N[0].x-20,N[0].y-22,null,false,true); lab(0,"PALLET","START");
  S.gyms.forEach((g,i)=>{ const n = N[i+1]; cpxGym(R,n.x-20,n.y-22,g.id,g.won,false);
    lab(i+1,g.city,g.short+" "+g.done+"/"+g.tot+(g.won?" ✓":""),g.won?"gd":"ty"); });
  S.gyms.forEach((g,i)=>{ const n = N[i+1], lx = side[i+1]>0 ? n.x-31 : n.x+22; cpxLeader(R,lx,n.y+2,g.id,g.won?"won":(g.done>0?"live":"idle"),f); });
  cpxLeague(R,N[5].x-28,N[5].y-22,S.lg.won,S.lg.open); cpxLeader(R,N[5].x+30,N[5].y+4,"league",S.lg.won?"won":(!S.lg.open?"locked":(S.lg.done>0?"live":"idle")),f); lab(5,"INDIGO",S.lg.won?"MISTRZ ✓":"LIGA "+S.nB+"/4",S.lg.won?"gd":(S.lg.open?"ty":"wl"));
  S.gyms.forEach((g,i)=>cpxBrackets(R,N[i+1].x-23,N[i+1].y-25,46,44,f,!g.won&&(i+1===(S.nB>=4?-1:S.nB+1))));
  if(S.lg.open) cpxBrackets(R,N[5].x-31,N[5].y-26,62,50,f,!S.lg.won); else cpxDim(R,N[5].x-28,N[5].y-22,56,44);
  const nx = S.lg.won ? -1 : (S.nB>=4 ? 5 : S.nB+1);
  if(nx>=1 && (nx<5 || S.lg.open)){ const nn = N[nx], dy = f?-2:0;
    if(nx<5) cpxSprOl(R,["#######",".#####.","..###..","...#..."],nn.x-3,nn.y-29+dy,{"#":"gd"},"ol");
    else cpxSprOl(R,["...#","..##",".###","####",".###","..##","...#"],nn.x+32+(f?2:0),nn.y-4,{"#":"gd"},"ol"); }
  const pos = S.lg.won ? 5 : Math.min(S.nB,4), pn = N[pos];
  cpxTrainer(R,side[pos]>0 ? pn.x-38 : pn.x+26, pn.y-2, f);
  cpxWin(R,2,2,74,22); S.gyms.forEach((g,i)=>cpxBadge(R,7+i*13,7,g.id,g.won)); cpxBadge(R,7+4*13,7,"league",S.lg.won);
  cpxWin(R,166,2,24,28); cpxText(R,"N",172,6,"ol",null,"l");
  for(let i=0;i<7;i++){ const w = i<4?i*2+1:(6-i)*2+1; R(178-(w-1)/2,15+i,w,1,i<4?"fa":"lk"); }
  return c;
}

/* ---------- widżet: 2 motywy x 2 klatki jako PNG (cache), całkowite skalowanie przez CSS round() ---------- */
function cpxHtml(o){
  let imgs = "";
  if(Object.keys(CPX_CACHE).length>160) for(const k in CPX_CACHE) delete CPX_CACHE[k];
  for(const th of ["d","n"]) for(let f=0;f<(o.frames||1);f++){
    const ck = o.key+th+f; if(!CPX_CACHE[ck]) CPX_CACHE[ck] = o.draw(th,f).toDataURL("image/png");
    imgs += `<img class="cm-px cm-${th} cm-f${f}" src="${CPX_CACHE[ck]}" alt="" aria-hidden="true" draggable="false">`;
  }
  return `<div class="cmap cmpx" role="group" aria-label="${esc(o.label)}" style="aspect-ratio:${o.W}/${o.H};width:${o.W*2}px;width:max(${o.W}px,min(round(down,100%,${o.W}px),${o.W*3}px))">${imgs}${o.over||""}</div>`;
}
function cpxPos(x,y,w,h,W,H){ return `left:${(x/W*100).toFixed(3)}%;top:${(y/H*100).toFixed(3)}%;width:${(w/W*100).toFixed(3)}%;height:${(h/H*100).toFixed(3)}%`; }
function cpxSprUrl(name,w,h,fn){ const k = "spr"+name; if(!CPX_CACHE[k]){ const q = cpxNew(w,h,"d"); fn(q.R); CPX_CACHE[k] = q.c.toDataURL("image/png"); } return CPX_CACHE[k]; }

function campMapCss(){
  if(document.getElementById("campMapCss")) return;
  const st = document.createElement("style"); st.id = "campMapCss";
  st.textContent = `
.camp .btn{min-height:44px;justify-content:center}
.cmpx{position:relative;margin:6px auto;container-type:inline-size;overflow:hidden;background:#74c25a;box-shadow:0 0 0 2px #262838,0 0 0 4px #f6f2e4,0 0 0 6px #262838;max-width:calc(100% - 12px)}
.cmpx img.cm-px{position:absolute;left:0;top:0;width:100%;height:100%;image-rendering:pixelated;user-select:none;-webkit-user-drag:none;pointer-events:none}
.cmpx .cm-n{display:none}
:root[data-theme="dark"] .cmpx .cm-d{display:none}:root[data-theme="dark"] .cmpx .cm-n{display:block}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .cmpx .cm-d{display:none}:root:not([data-theme="light"]) .cmpx .cm-n{display:block}}
.cmpx .cm-f1{opacity:0}
@media (prefers-reduced-motion:no-preference){.cmpx .cm-f1{animation:cmflip 1s steps(1,end) infinite}@keyframes cmflip{0%{opacity:0}50%{opacity:1}}}
.cmpx .cm-hit{position:absolute;cursor:pointer;outline:none;-webkit-tap-highlight-color:transparent;min-width:44px;min-height:44px}
.cmpx .cm-hit:hover{box-shadow:inset 0 0 0 2px rgba(255,255,255,.75)}
.cmpx .cm-hit:focus-visible{box-shadow:inset 0 0 0 3px #fff,0 0 0 3px #1a73e8}
.cmpx .cm-hit[aria-disabled="true"]{cursor:not-allowed}
.cmleg{display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:center;margin:6px auto 0;font:700 11px/1.3 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.04em;color:#262838}
:root[data-theme="dark"] .cmleg{color:#f6f2e4}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .cmleg{color:#f6f2e4}}
.cmleg i{display:inline-block;width:10px;height:10px;margin-right:5px;vertical-align:-1px;box-shadow:0 0 0 2px #262838}
.cmleg .cl-on{background:#f6d24a}.cmleg .cl-off{background:#7c8290}
.cmpx .cm-por{position:absolute;object-fit:cover;pointer-events:none}
.cmpx .cm-ov{position:absolute;image-rendering:pixelated;pointer-events:none}`;
  document.head.appendChild(st);
}
function campOpenGroup(id){ CAMP.view = id; renderGym(); }
function campLeagueTap(open){ if(open) campOpenGroup("indigo"); else toast("Liga Indigo odblokuje się po zdobyciu 4 odznak Sal."); }

const CPX_CITY = {fire:"VIRIDIAN",elec:"PEWTER",dark:"CERULEAN",dragon:"VERMILION",water:"PACIFIDLOG",grass:"CELADON",psychic:"MOSSDEEP",fighting:"OREBURGH"};
function campRegionMapHtml(){
  const D = CAMP.data, gyms = D.gyms.filter(g=>!g.requiresLeague), lg = D.league;
  const nB = campCoreBadgesCount(), leagueWon = campBadgeWon(lg), lgOpen = nB >= lg.requiredBadges;
  const S = {nB, walked: leagueWon ? 5 : nB, lg:{won:leagueWon, open:lgOpen, done:lg.steps.filter(st=>campDone(st.id)).length},
    gyms: gyms.map(g=>({id:g.id, won:campBadgeWon(g), done:g.steps.filter(st=>campDone(st.id)).length, tot:g.steps.length, city:CPX_CITY[g.id]||g.name, short:String(g.name).replace(/^Sala /i,"")}))};
  const W = 192, H = 288, nodes = [{x:46,y:256},{x:140,y:212},{x:52,y:168},{x:140,y:124},{x:52,y:80},{x:104,y:40}];
  const names = ["Viridian City","Pewter City","Cerulean City","Vermilion City"];
  let over = "";
  gyms.forEach((g,i)=>{ const n = nodes[i+1], s = S.gyms[i];
    const lab = `${g.name}, ${names[i]||""}: ${s.done} z ${s.tot} walk${s.won?", odznaka zdobyta":""}. Wybierz drogę`;
    const act = `campOpenGroup('${esc(g.id)}')`;
    over += `<div class="cm-hit" tabindex="0" role="button" aria-label="${esc(lab)}" title="${esc(lab)}" style="${cpxPos(n.x-24,n.y-30,48,60,W,H)}" onclick="${act}" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();${act}}"></div>`; });
  { const n = nodes[5], lab = lgOpen ? `Liga Indigo, ${leagueWon?"zdobyta":"otwarta"} - wejdź` : "Liga Indigo zablokowana: zdobądź 4 odznaki";
    over += `<div class="cm-hit" tabindex="0" role="button" aria-label="${esc(lab)}" title="${esc(lab)}" style="${cpxPos(n.x-30,n.y-30,60,56,W,H)}" onclick="campLeagueTap(${lgOpen})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();campLeagueTap(${lgOpen})}"></div>`; }
  const legend = `<div class="cmleg" aria-hidden="true"><span><i class="cl-on"></i>ZŁOTA RAMKA = KLIKNIJ</span><span><i class="cl-off"></i>KŁÓDKA = ZAMKNIĘTE</span></div>`;
  return legend + cpxHtml({key:"map"+cpxStateKey(S), W, H, frames:2, over,
    label:`Mapa Przygody: Pallet Town, Viridian, Pewter, Cerulean, Vermilion, Indigo Plateau. Odznaki: ${nB} z 4${leagueWon?", mistrz Ligi":""}`,
    draw:(th,f)=>cpxDrawMap(th,f,S)});
}
function campMapHtml(){ campMapCss(); return campRegionMapHtml(); }

/* ---------- panel Odznak w stylu menu GBA (zastępuje gablotkę) ---------- */
function cpxDrawPanel(th,f,P){
  const W = 192, H = 26+P.rows.length*17, {c,R} = cpxNew(W,H,th);
  cpxWin(R,0,0,W,H);
  cpxText(R,"ODZNAKI",12,9,"ol"); cpxText(R,P.n+"/"+P.tot,W-12,9,"fb",null,"r"); R(8,19,W-16,1,"w1"); R(8,20,W-16,1,"ws");
  P.rows.forEach((r,i)=>{ const y = 25+i*17;
    if(r.next) cpxSprOl(R,["#..","##.","###","##.","#.."],10+(f?1:0),y+3,{"#":"fa"},"ol");
    cpxBadge(R,24,y,r.id,r.won,r.star); cpxText(R,r.won?r.name:"???",42,y+3,r.won?"ol":"lk");
    if(r.won) cpxText(R,"✓",W-12,y+3,"t2","wh","r"); });
  return c;
}
function campBadgePanelHtml(){
  campMapCss();
  const D = CAMP.data, lg = D.league, nB = campBadgesCount(), lw = campBadgeWon(lg);
  const rows = D.gyms.map(g=>({id:g.id, won:campBadgeWon(g), star:campStar(g), name:g.badge})).concat(campLigi().map(l=>({id:l===lg?"league":l.id, won:campBadgeWon(l), star:campStar(l), name:l.badge})));
  const nx = rows.findIndex(r=>!r.won); if(nx>=0) rows[nx].next = true;
  const P = {n:nB, tot:D.gyms.length, rows};
  const lab = "Odznaki: " + rows.map(r=>r.won?r.name:"jeszcze nie").join(", ") + ". Razem " + nB + " z " + D.gyms.length + " odznak Sal" + (lw?", Liga zdobyta":"");
  return cpxHtml({key:"pan"+rows.map(r=>(r.won?1:0)+(r.star?"s":"")+(r.next?"n":"")).join(""), W:192, H:26+rows.length*17, frames:2, label:lab, draw:(th,f)=>cpxDrawPanel(th,f,P)});
}

/* ---------- mapa trasy Sali: 3 walki jako pikselowa droga z portretami, lider W ŚRODKU budynku Sali ---------- */
const CPX_TP = [[28,34],[28,84],[144,68]], CPX_TD = [144,88], CPX_TW = 192, CPX_TH = 112;
const CPX_GSX = 104, CPX_GSY = 18;
function cpxTrailBiome(R,W,H,T,f){
  const id = T.id, rnd = cpxRng(T.seed+17);
  if(id==="fire"){
    cpxGround(R,W,H,T.seed,"va","vb","vs");
    cpxRock(R,0,-4,28,22); cpxRock(R,46,-4,24,18); cpxRock(R,78,-4,24,20); cpxRock(R,170,-2,24,22); cpxRock(R,172,92,24,24);
    cpxLavaPool(R,52,48,40,22,f); cpxLavaPool(R,2,54,14,16,f); cpxLavaPool(R,58,98,28,12,f);
    cpxTorch(R,94,64,f); cpxTorch(R,184,72,f); cpxTorch(R,44,12,f);
    for(let i=0;i<5;i++){ const ex = 56+i*9+(f?1:0), ey = 46-((i*5+(f?4:0))%10); R(ex,ey,1,1,i&1?"gd":"lv"); }
  } else if(id==="elec"){
    cpxGround(R,W,H,T.seed,"ua","ub","us");
    cpxTileGrid(R,0,0,W,H,16,"us","ub");
    /* Przewody energetyczne z impulsem 2-klatkowym */
    R(0,14,104,3,"ol"); R(0,15,104,1,"us"); for(let x=6;x<100;x+=16) R(x+(f?6:0),15,4,1,"ea");
    R(46,56,58,3,"ol"); R(46,57,58,1,"us"); for(let x=50;x<102;x+=14) R(x+(f?0:5),57,4,1,f?"wh":"ea");
    R(68,14,3,44,"ol"); R(69,14,1,44,"us"); R(69,24+(f?14:2),1,5,"ty");
    /* Pasy ostrzegawcze przed Salą */
    R(106,90,76,4,"ol"); for(let x=108;x<180;x+=8){ R(x,91,4,2,"ea"); R(x+4,91,4,2,"ol"); }
    cpxPylon(R,52,44,f); cpxPylon(R,84,44,f); cpxPylon(R,4,52,f); cpxPylon(R,86,2,f);
  } else if(id==="dark"){
    cpxGround(R,W,H,T.seed,"ma","mb","ms");
    [[-4,-6],[44,-8],[78,-8],[176,-6],[-6,96],[176,94]].forEach(t=>cpxDarkTree(R,t[0],t[1]));
    cpxWater(R,[[52,48,32,6],[48,54,40,8],[52,62,32,6]],f,2);
    R(56,54,8,1,"da"); R(72,58,6,1,f?"fl":"da");
    cpxCrystal(R,48,40,"db","da","fl",f,false); cpxCrystal(R,86,52,"db","da","wl",f,false);
    cpxCrystal(R,6,54,"db","da","fl",f,false); cpxCrystal(R,62,98,"db","da","wl",f,false);
    cpxLantern(R,94,64,"fl",f); cpxLantern(R,44,68,"ty",f);
  } else if(id==="dragon"){
    cpxGround(R,W,H,T.seed,"ha","hb","hs");
    cpxRock(R,0,-4,24,20); cpxRock(R,44,-4,22,18); cpxRock(R,86,-4,22,18); cpxRock(R,174,90,22,26);
    /* Górska rzeka i wodospad */
    R(64,0,22,74,"hs");
    cpxWater(R,[[66,0,18,16],[66,16,18,18],[64,34,22,20],[64,54,22,20]],f,1);
    R(68,6+(f?3:0),2,12,"wf"); R(78,12+(f?0:4),2,14,"wf"); R(66,18,18,2,f?"wh":"wf");
    R(66,68,18,2,f?"wh":"w2");
    cpxPillar(R,52,48,16,"ra"); cpxPillar(R,90,48,16,"gd"); cpxPillar(R,8,52,14,"ra");
    cpxBanner(R,182,68,"ra","gd",f);
  } else if(id==="water"){
    R(0,0,W,H,"wd");
    for(let y=2;y<H;y+=10) for(let x=(y%20===2?4:10);x<W-8;x+=20){ const wx = x+(f?3:0); R(wx,y,8,2,"w1"); R(wx+2,y,4,1,((x+y)%40<20)?"wf":"w2"); }
    /* Wyspa z piaszczystym brzegiem i pianą fal */
    R(10,12,176,92,"wf"); R(12,14,172,88,"s1"); R(15,17,166,82,"s2"); R(17,19,162,78,"s1");
    R(10,14+(f?1:0),2,10,"wh"); R(184,26+(f?0:2),2,12,"wh"); R(10,82+(f?2:0),2,10,"wh");
    /* Kładka / pomost nad zatoczką */
    cpxWater(R,[[50,44,44,28]],f,3);
    R(52,52,40,12,"ol"); R(53,53,38,10,"se");
    for(let x=54;x<90;x+=5){ R(x,53,4,10,((x-54)%10===0)?"s2":"s1"); R(x+4,53,1,10,"ol"); }
    /* Muszelki i koral */
    [[18,92,"fl"],[46,98,"wh"],[96,98,"fa"],[176,96,"fl"],[4,44,"wh"],[186,52,"fa"]].forEach(q=>{ R(q[0],q[1],3,2,q[2]); R(q[0]+1,q[1]-1,1,1,"wh"); });
  } else if(id==="grass"){
    const fl = cpxTerrain(R,W,H,T.seed);
    /* Przycięte żywopłoty i bujny ogród */
    R(46,0,56,14,"ol"); R(47,1,54,12,"t1"); R(47,1,54,8,"t2"); for(let x=50;x<98;x+=8) R(x,2,4,2,"t3");
    [[-4,-6],[176,-6],[-6,96],[176,96],[64,96]].forEach(t=>cpxTree(R,t[0],t[1]));
    /* Rabata kwiatowa i oczko wodne z liliami */
    R(48,44,46,28,"se"); R(50,46,42,24,"g2");
    cpxWater(R,[[54,49,34,18]],f,1);
    [[59,54],[72,58],[80,52]].forEach((lp,i)=>{ R(lp[0],lp[1],5,4,"t1"); R(lp[0]+1,lp[1]+1,3,2,"t3"); if(i!==1) R(lp[0]+2,lp[1]+(f?0:1),2,2,"fl"); });
    cpxFlowers(R,fl.filter(p=>!(p[0]>46&&p[0]<96&&p[1]>42&&p[1]<74)));
    for(let i=0;i<6;i++){ const fx = 50+i*7, fy = 74; R(fx,fy,3,2,i&1?"fl":"ea"); R(fx+1,fy-1,1,1,"wh"); }
  } else if(id==="psychic"){
    cpxGround(R,W,H,T.seed,"pa","pb","ps");
    cpxTileGrid(R,0,0,W,H,16,"ps","pb");
    /* Mistyczny krąg runiczny z gwiazdą */
    const cx = 72, cy = 58;
    for(let a=0;a<24;a++){ const ang = a*Math.PI/12; R(cx+Math.round(Math.cos(ang)*16),cy+Math.round(Math.sin(ang)*11),1,1,(a&1)?"da":"wl"); }
    for(let a=0;a<12;a++){ const ang = a*Math.PI/6; R(cx+Math.round(Math.cos(ang)*9),cy+Math.round(Math.sin(ang)*6),1,1,f?"wh":"fl"); }
    cpxSpark(R,cx-1,cy-1,f?"wh":"gd");
    R(cx-16,cy,5,1,"wl"); R(cx+12,cy,5,1,"wl"); R(cx,cy-11,1,3,"wl"); R(cx,cy+9,1,3,"wl");
    /* Lewitujące kryształy */
    R(50,61,6,2,"ps"); cpxCrystal(R,50,48,"db","da","fl",f,true);
    R(88,61,6,2,"ps"); cpxCrystal(R,88,48,"db","da","wl",!f,true);
    R(8,66,6,2,"ps"); cpxCrystal(R,8,52,"da","fl","wh",f,true);
    if(f){ cpxSpark(R,62,42,"wh"); cpxSpark(R,82,70,"ty"); } else { cpxSpark(R,78,44,"ty"); cpxSpark(R,58,68,"wh"); }
  } else if(id==="fighting"){
    cpxGround(R,W,H,T.seed,"ca","cb","cs");
    cpxRock(R,0,-4,26,22); cpxRock(R,48,-4,24,20); cpxRock(R,80,-4,22,18); cpxRock(R,172,-2,24,22); cpxRock(R,172,92,24,24);
    /* Piaszczysty krąg treningowy dojo */
    R(50,42,44,30,"cs"); R(52,44,40,26,"se"); R(54,46,36,22,"s1");
    R(54,56,36,2,"fa"); R(71,46,2,22,"fa"); R(68,53,8,8,"ol"); R(69,54,6,6,"wl"); R(70,55,4,4,"fa");
    /* Chorągwie i kamienne latarnie */
    cpxBanner(R,94,54,"fa","gd",f); cpxBanner(R,182,66,"fa","gd",f);
    cpxLantern(R,44,64,"wn",f); cpxLantern(R,4,52,"gd",f);
    for(let i=0;i<5;i++){ const rx = 10+Math.floor(rnd()*80); R(rx,98+Math.floor(rnd()*8),2,1,"cs"); }
  } else {
    /* Liga (Indigo / Johto): uroczysty plac marmurowy */
    cpxGround(R,W,H,T.seed,"la","lb","ls");
    cpxTileGrid(R,0,0,W,H,16,"ls","lb");
    /* Dywan ceremonialny */
    R(52,44,40,28,"ls"); R(54,46,36,24,"wl"); R(58,48,28,20,"fb"); R(60,50,24,16,"fa"); R(62,52,20,12,"gd"); R(64,54,16,8,"fa");
    /* Kolumny i chorągwie mistrzowskie */
    cpxPillar(R,48,44,18,"gd"); cpxPillar(R,88,44,18,"gd"); cpxPillar(R,95,24,18,"gd");
    cpxBanner(R,58,6,"fa","gd",f); cpxBanner(R,78,6,"w1","gd",f); cpxBanner(R,182,58,"fa","gd",f);
    if(f){ cpxSpark(R,46,38,"gd"); cpxSpark(R,96,12,"wh"); cpxSpark(R,64,98,"gd"); }
    else { cpxSpark(R,72,38,"wh"); cpxSpark(R,186,44,"gd"); cpxSpark(R,56,96,"wh"); }
  }
}
function cpxDrawTrail(th,f,T){
  const W = CPX_TW, H = CPX_TH, {c,R} = cpxNew(W,H,th), P = CPX_TP, D = CPX_TD;
  const sx = CPX_GSX, sy = CPX_GSY, R2 = (a,b,w,h,k)=>R(sx+a*2,sy+b*2,w*2,h*2,k);
  cpxTrailBiome(R,W,H,T,f);
  /* Droga: P[0] -> P[1] -> wejście do Sali (oś x/y dla czystych pikseli) */
  const L = [[P[0],P[1]],[P[1],[96,84],[96,88],D],[D,[144,82]]];
  L.forEach(p=>{ for(let j=0;j<p.length-1;j++) cpxLeg(R,p[j],p[j+1],12,"se"); });
  L.forEach((p,i)=>{ const done = T.done[i]; for(let j=0;j<p.length-1;j++){ cpxLeg(R,p[j],p[j+1],10,done?"p1":"s1");
    const a = p[j], b = p[j+1], len = Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
    for(let t=3;t<len;t+=8) R(a[0]+(b[0]-a[0])*t/len-1,a[1]+(b[1]-a[1])*t/len-1,2,done?2:1,done?"gd":"s2"); } });
  /* STADION Sali (krok 3 = walka o odznakę): lider stoi W ŚRODKU fasady między oknami */
  cpxGym(R2,0,0,T.id,T.done[2],false);
  /* Uroczysty chodnik do wejścia Sali (szczególnie Liga i gotowa trasa) */
  if(T.id==="league"){ R(136,80,16,12,"fb"); R(138,80,12,12,"fa"); R(137,80,1,12,"gd"); R(150,80,1,12,"gd"); }
  if(!T.steps[2].unl) cpxDim(R,sx,sy+14,80,58); else if(!T.done[2]) cpxBrackets(R,sx-3,sy-3,86,78,f,true);
  P.forEach((p,i)=>{ const st = T.steps[i]; const ring = st.done ? "t2" : (st.unl ? CPX_GY[T.id].a : "lk");
    R(p[0]-13,p[1]-13,26,26,"ol"); R(p[0]-12,p[1]-12,24,24,ring); R(p[0]-10,p[1]-10,20,20,"ol");
    if(st.unl) cpxBrackets(R,p[0]-15,p[1]-15,30,30,f,!st.done); else cpxDim(R,p[0]-12,p[1]-12,24,24);
    const hw = Math.ceil(String(st.name).length*3)+2;
    if(i===0) cpxText(R,st.name,p[0]+17,p[1]-3,"wh","ol","l");
    else if(i===1) cpxText(R,st.name,Math.max(hw,Math.min(W-hw,p[0])),p[1]+18,"wh","ol","c");
    else cpxText(R,st.name,144,98,st.done?"gd":"wh","ol","c"); });
  return c;
}
function campTrailMapHtml(grp){
  campMapCss();
  const steps = grp.steps, W = CPX_TW, H = CPX_TH, P = CPX_TP, sx = CPX_GSX, sy = CPX_GSY;
  const T = {id:CPX_GY[grp.id]?grp.id:"league", seed:grp.id.length*7+grp.id.charCodeAt(0), done:steps.map(st=>campDone(st.id)),
    steps:steps.map((st,i)=>({name:String(st.title).replace(/^👑\s*/,"").split("·").pop().trim().slice(0,12), done:campDone(st.id), unl:i===0||campDone(steps[i-1].id)}))};
  let over = "";
  steps.forEach((st,i)=>{
    const p = P[i], s = T.steps[i], act = `campStartStep('${esc(grp.id)}',${i})`;
    const lab = `${String(st.title).replace(/^👑\s*/,"")}: ${s.done?"pokonany":(s.unl?"walcz":"zablokowany")}`;
    const hit = (x,y,w,h,l)=>`<div class="cm-hit" ${s.unl?`tabindex="0" role="button" onclick="${act}" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();${act}}"`:'aria-disabled="true"'} aria-label="${esc(l)}" title="${esc(l)}" style="${cpxPos(x,y,w,h,W,H)}"></div>`;
    if(i===2) over += hit(sx,sy,80,76,"Stadion: "+lab);
    else over += hit(p[0]-14,p[1]-14,28,28,lab);
    over += `<img class="cm-por" alt="" src="img/trainers/${esc(st.id)}.webp" style="${cpxPos(p[0]-10,p[1]-10,20,20,W,H)};opacity:${s.unl?1:.4}" onerror="this.style.display='none'">`;
    if(s.done) over += `<img class="cm-ov" alt="" src="${cpxSprUrl("chk",10,10,R=>cpxCheck(R,0,0))}" style="${cpxPos(p[0]+3,p[1]-14,10,10,W,H)}">`;
    else if(!s.unl) over += `<img class="cm-ov" alt="" src="${cpxSprUrl("lock",9,11,R=>cpxLock(R,0,0))}" style="${cpxPos(p[0]-4,p[1]-5,9,11,W,H)}">`;
  });
  return cpxHtml({key:"trail"+grp.id+T.done.map(d=>d?1:0).join(""), W, H, frames:2, over, label:"Trasa: "+grp.name, draw:(th,f)=>cpxDrawTrail(th,f,T)});
}

function campPickLine(arr, seed){ return Array.isArray(arr)&&arr.length ? arr[seed % arr.length] : (arr||""); }
function campBackToMap(){ CAMP.view = null; GP.camp = null; GP.G = null; GYM.tab = "camp"; renderGym(); }

/* ===== Rozbudowa contentu Przygody: rangi Trenera, CAMP_LORE (1:1 z campaign.json / campaign-talie.json) i Gablota Odznak SVG ===== */
const CAMP_RANKS = [
  {minSteps:0, minBadges:0, title:"Nowicjusz", desc:"Początek wielkiej podróży po regionie."},
  {minSteps:2, minBadges:0, title:"Odkrywca", desc:"Pierwsze zwycięstwa dodają Ci pewności!"},
  {minSteps:4, minBadges:1, title:"Pretendent", desc:"Masz pierwszą odznakę — bramy Sal stoją otworem."},
  {minSteps:8, minBadges:2, title:"Łowca Odznak", desc:"Dwie lub więcej odznak w gablocie. Idziesz jak burza!"},
  {minSteps:12, minBadges:4, title:"Elitarny Trener", desc:"Wszystkie 4 odznaki Sal! Czas na Ligę Indigo."},
  {minSteps:15, minBadges:4, leagueWon:true, title:"Mistrz Ligi Indigo", desc:"Legenda regionu! Pokonałeś nawet Drużynę Asha."},
  {minSteps:18, minBadges:4, leagueWon:true, title:"Mistrz Ligi Johto", desc:"Srebrna Konferencja zdobyta! Pokonujesz talie z prawdziwych turniejów."}
];

const CAMP_LORE = {
  gyms: {
    fire: {
      city: "Viridian City",
      type: "fire",
      typeLabel: "Ogień",
      story: "Gorąca arena wykuta w wulkanicznej skale. Tu wygrywają trenerzy, którzy potrafią utrzymać tempo ataku i nie boją się wysokich obrażeń.",
      badgeDesc: "Odznaka Wulkanu — symbol odwagi i ognistej determinacji. Przyznawana po pokonaniu Kiawe, Flannery i Blaine’a."
    },
    elec: {
      city: "Pewter City",
      type: "lightning",
      typeLabel: "Elektryczna",
      story: "Hala pełna cewek Tesli i ekranów pomiarowych. Elektryczne talie szybko dobierają karty i potrafią zaskoczyć atakiem na Ławkę.",
      badgeDesc: "Odznaka Pioruna — znak błyskawicznego refleksu. Zdobywana po wygranej z Clemontem, Volknerem i Lt. Surge’em."
    },
    dark: {
      city: "Cerulean City",
      type: "darkness",
      typeLabel: "Mrok",
      story: "Tajemnicza sala zasnuta fioletową mgłą. Zespół R i Sabrina uwielbiają stany specjalne, kontrolę stołu i nieoczekiwane sztuczki.",
      badgeDesc: "Odznaka Bagna — dowód sprytu i zimnej krwi. Zdobywana po zwycięstwie nad Jessie, Jamesem i Sabriną."
    },
    dragon: {
      city: "Vermilion City",
      type: "dragon",
      typeLabel: "Smok",
      story: "Starożytna twierdza Mistrzów Smoków. Każda walka wymaga cierpliwości, ochrony Ławki i mądrego zarządzania dwoma typami Energii.",
      badgeDesc: "Odznaka Smoka — przepustka na Płaskowyż Indigo. Przyznawana po pokonaniu Iris, Clair i Lance’a."
    },
    water: {
      city: "Pacifidlog Town",
      type: "water",
      typeLabel: "Woda",
      story: "Pływająca arena pośród głębokich fal i kryształów lodu. Po zdobyciu Ligi Indigo czeka tu mroźna i elegancka seria pojedynków.",
      badgeDesc: "Odznaka Kaskady — symbol płynnej strategii i opanowania. Przyznawana po pokonaniu Nessy, Wallace’a i Lorelei."
    },
    grass: {
      city: "Celadon City",
      type: "grass",
      typeLabel: "Trawa",
      story: "Zielona szklarnia pełna rzadkich roślin i potężnych ewolucji. Tu wygrywają trenerzy, którzy szybko budują swoją Ławkę.",
      badgeDesc: "Odznaka Tęczy — znak harmonii z naturą. Zdobywana po wygranej z Gardenią, Mallow i Eriką."
    },
    psychic: {
      city: "Mossdeep City",
      type: "psychic",
      typeLabel: "Psychika",
      story: "Kosmiczne obserwatorium, gdzie liczy się spokój umysłu i przewidywanie każdego ruchu przeciwnika.",
      badgeDesc: "Odznaka Duszy — dowód intuicji i opanowania. Przyznawana po pokonaniu Olympii, Willa i Caitlin."
    },
    fighting: {
      city: "Oreburgh City",
      type: "fighting",
      typeLabel: "Walka",
      story: "Skalny kanion i arena ciężkiego treningu. Potężne ciosy i twarda obrona sprawdzają każdą talię po Lidze Indigo.",
      badgeDesc: "Odznaka Głazu — symbol niezłomnej siły. Zdobywana po pokonaniu Roarka, Korriny i Brocka."
    },
    indigo: {
      city: "Indigo Plateau",
      type: "league",
      typeLabel: "Liga Indigo",
      story: "Wielki stadion finałowy pod nocnym niebem. Trybuny wiwatują — przed Tobą trzy najcięższe pojedynki całej Przygody!",
      badgeDesc: "Puchar Mistrza Ligi — najwyższe trofeum regionu. Zdobywane po pokonaniu Bruno, Cynthii i Mistrza Świata Asha."
    },
    johto: {
      city: "Mt. Silver",
      type: "league",
      typeLabel: "Liga Johto",
      story: "Srebrna Konferencja u stóp Mt. Silver. Trzej rywale grają taliami z prawdziwych turniejów. To najtrudniejsza część Przygody!",
      badgeDesc: "Puchar Srebrnej Konferencji — zdobywany po pokonaniu Misty, Gary’ego i Harrisona."
    }
  },
  steps: {
    "fire-1": {
      pre: "Alola! Tańczę z ogniem od dziecka, a moje Pokémony razem ze mną. Dołączysz do tańca?",
      post: "Masz ogień w sercu, od razu to widać. Flannery na pewno też to zauważy.",
      tip: "Kiawe gra samymi Pokémonami Basic (Oricorio ex, Entei, Turtonator, Heat Rotom ex). Buduj spokojnie swoją Ławkę i zbijaj jego Magmara, żeby nie dokładał sobie Energii."
    },
    "fire-2": {
      pre: "Dobra, jestem Liderką, mam być poważna i groźna… Ech, nie umiem. Po prostu zagrajmy z całych sił!",
      post: "Uff, ale mnie to rozgrzało! Leć do Blaine'a. Tylko uważaj, on lubi zadawać pytania.",
      tip: "Uwaga na Podpalenie! Torkoal i Litten przygotowują bonus +160 dla Mega Camerupt ex. Trzymaj w pogotowiu Switch albo wycofaj Podpalonego Pokémona przed jego atakiem."
    },
    "fire-3": {
      pre: "Najpierw zagadka! Im więcej je, tym jest większy, a gdy się napije, znika. Co to takiego? Odpowiedź czeka na stole.",
      post: "To był ogień, oczywiście. Odgadnięte i wygrane! Odznaka Wulkanu jest twoja.",
      tip: "Gouging Fire ex (260 HP), Ethan's Ho-Oh ex i Reshiram ex są groźne, ale dają po 2 Nagrody za nokaut. Najpierw zatrzymaj Magmara i Ho-Oh, żeby spowolnić jego Energię."
    },
    "elec-1": {
      pre: "Dzień dobry! To mój Automatyczny Przewidywacz Ruchów. Proszę się nie bać, dymi tylko czasami.",
      post: "Przewidywacz wybuchł, ale notatki ocalały. Dziękuję, sporo się dziś dowiedziałem!",
      tip: "Heliolisk potrafi wywołać Konfuzję, a Pikachu ex i Zeraora szybko wchodzą do akcji. Nie stawiaj jednego Pokémona bez odwrotu — miej gotową podmianę na Ławce."
    },
    "elec-2": {
      pre: "Ostatnio każdy przeciwnik mnie nudził. Raz wyłączyłem z tej nudy pół miasta. Zaskocz mnie.",
      post: "Dawno nie miałem takiej iskry. Dzięki. Surge jest za tamtymi drzwiami.",
      tip: "Electivire ex potrafi ranić Ławkę (Dual Bolt), a Luxray ex kończy atakiem za 250! Nie trzymaj na Ławce słabych, nieewoluowanych Pokémonów bez potrzeby."
    },
    "elec-3": {
      pre: "Baczność! Porucznik Surge, a to mój hangar. Tu się nie gada, tu się ładuje akumulatory. Gotowość?",
      post: "Dobra robota, rekrucie! Odznaka Pioruna przypięta. Spocznij.",
      tip: "Pawmot przyspiesza Energię z ręki, więc Lt. Surge potrafi zaskoczyć gotowym Raichu lub Zapdosem w jednej turze. Celuj Boss's Orders w linię Pawmi/Pawmo, zanim się rozkręci."
    },
    "dark-1": {
      pre: "Oto nadchodzą kłopoty! I to ja, Jessie, najpiękniejsza z nich. Oddaj Nagrody po dobroci!",
      post: "Zespół R znowu błysnął na niebie! To wszystko wina Jamesa. Idź do niego, niech się tłumaczy!",
      tip: "Arbok potrafi nałożyć Zatrucie, Konfuzję i Podpalenie jednocześnie, a Murkrow szuka Supporterów. Używaj Switch lub ewolucji, żeby zmywać stany specjalne z Aktywnego Pokémona."
    },
    "dark-2": {
      pre: "I to podwójne kłopoty! Przepraszam, zwykle mówimy to razem. Róża dla ciebie i zaczynamy.",
      post: "Znowu lecimy… Przynajmniej widoki będą ładne. Sabrina jest w głębi. Trochę się jej boję.",
      tip: "Muk bije o 100 więcej za każdy stan specjalny, a Nidoking ex uderza za 240! Trzymaj Aktywnego Pokémona czystego od statusów i nie pozwól Nidoranowi spokojnie wyewoluować."
    },
    "dark-3": {
      pre: "Wiedziałam, że przyjdziesz. Wiem też, którą kartę teraz trzymasz. Usiądź.",
      post: "Tej przyszłości nie widziałam. To… miłe uczucie. Weź Odznakę Bagna.",
      tip: "Talia Sabriny łączy Mega Gengar ex (przenoszenie Energii) z Alakazamem (szybkie dociąganie kart). Oszczędzaj mocne ataki na Gengara i pilnuj liczby kart w jej ręce."
    },
    "dragon-1": {
      pre: "Hej, hej! Dorastałam w wiosce smoków, więc nie licz na taryfę ulgową. Fajnie, że jesteś, gramy!",
      post: "Ale było super! Clair jest dużo poważniejsza ode mnie, więc się wyprostuj.",
      tip: "Iris potrzebuje dwóch typów Energii (Fighting i Metal) dla Haxorusa, a Dudunsparce rozpędza jej talię. Poluj na Dunsparce/Dudunsparce lub na Axew zanim dobierze idealną rękę."
    },
    "dragon-2": {
      pre: "Jestem Clair, najlepsza na świecie w walce ze smokami. No, prawie. O kuzynie nie rozmawiamy.",
      post: "Nie przyznaję, że to była przegrana. Powiedzmy… że możesz iść dalej. Lance czeka.",
      tip: "Altaria znosi koszt wycofania, więc Clair łatwo rotuje rannymi Pokémonami. Staraj się kończyć Pokémony jednym mocnym ciosem (1HKO), żeby nie uciekały na Ławkę."
    },
    "dragon-3": {
      pre: "Witaj. Nazywam się Lance. Smoki walczą tylko u boku tych, którzy szanują przeciwnika. Ja szanuję ciebie.",
      post: "Smoki pochyliły głowy, a one się nie mylą. Weź Odznakę Smoka i idź po Ligę.",
      tip: "Phantom Dive Dragapulta ex zadaje 200 obrażeń i rozkłada 6 liczników na Ławkę. Ewoluuj słabsze Pokémony jak najszybciej, by nie oddać dwóch Nagród naraz w jednej turze."
    },
    "water-1": {
      pre: "Cześć! Rano sesja zdjęciowa, po południu walka. Mówiąc szczerze, wolę to drugie.",
      post: "No i mnie zmyło. Wallace będzie zachwycony, on kocha dramatyczne wejścia.",
      tip: "Nessa łączy 260 HP Dondozo ex z 300 HP Cetitan ex. Planuj nokauty w 2 mocnych ciosach i używaj Boss's Orders, żeby nie oddawać darmowych tur."
    },
    "water-2": {
      pre: "Ach, publiczność! Widzę jedną osobę, ale jaką! Kurtyna w górę, zaczynamy przedstawienie.",
      post: "Brawa, brawa! Kłaniam się. W garderobie obok czeka Lorelei, ona nie lubi spóźnień.",
      tip: "Milotic ex chroni się przed Pokémonami Tera, a Finizen → Palafin mocno dobija osłabionych rywali. Zatrzymaj Feebasa wcześnie, zanim wyewoluuje."
    },
    "water-3": {
      pre: "Proszę wejść i zamknąć drzwi, bo ucieka zimno. Policzyłam już twoje szanse. Są niewielkie.",
      post: "Pomyliłam się o jedną kartę. To mi się nie zdarza. Odznaka Kaskady, proszę.",
      tip: "Uważaj na Rare Candy przyspieszające Greninję ex. Pilnuj linii Froakie i Snorunt, by Lorelei nie mogła wybrać najlepszego atakującego."
    },
    "grass-1": {
      pre: "Bu! I co, strach? Dobrze, bo zwykle to ja boję się duchów. Chodź, zagramy wśród liści!",
      post: "Super gra! Idź ścieżką w lewo. Mallow coś gotuje, już pachnie.",
      tip: "Bug Catching Set daje Gardenii szybkie wyszukiwanie Pokémonów i Energii. Zbijaj Yanmę i Poltchageista, zanim rozwiną Stage 1."
    },
    "grass-2": {
      pre: "Dzień dobry! Dziś w menu: pojedynek na ostro. Alergie jakieś? Nie? To podaję.",
      post: "Talerz wylizany do czysta! Weź coś na drogę, Erika jest za szklanymi drzwiami.",
      tip: "Teal Mask Ogerpon ex dokłada Energię Grass i dobiera karty, wzmacniając atak Hydrapple ex. Usuń Stadion Forest of Vitality lub poluj na Applin/Dipplin."
    },
    "grass-3": {
      pre: "Och, przepraszam, chyba przysnęłam wśród kwiatów. Napijesz się herbaty przed walką?",
      post: "Jak pięknie to zakwitło. Odznaka Tęczy będzie ci do twarzy.",
      tip: "Mega Venusaur ex jest wart aż 3 Nagrody, więc nie rozkładaj obrażeń bez planu. Szykuj silne wykończenie albo celuj w Meowscaradę ex i Ogerpona."
    },
    "psychic-1": {
      pre: "W nocy spadła gwiazda i wskazała te drzwi. Chwilę później stoisz w nich ty.",
      post: "Gwiazdy mówiły o kimś małym z wielką odwagą. Teraz rozumiem. Will czeka dalej.",
      tip: "Alcremie ex potrafi leczyć po 30 obrażeń co turę. Kończ jej Pokémony jednym mocnym atakiem zamiast zostawiać je z resztką HP."
    },
    "psychic-2": {
      pre: "Panie i panowie, oto wielki Will! Proszę wybrać kartę. Dowolną. Nie, nie tę.",
      post: "I tak oto zniknęło moje zwycięstwo. Najlepsza sztuczka wieczoru! Caitlin jest na górze.",
      tip: "Mystery Garden daje Willowi stały dociąg kart, a Mimikyu ex blokuje ataki Pokémonów ex i V. Miej w talii zwykłego atakującego!"
    },
    "psychic-3": {
      pre: "Ktoś mnie obudził… jeszcze nawet nie otworzyłam oczu. Skoro już wstałam, zagrajmy elegancko.",
      post: "Warto było wstać. Odznaka Duszy jest twoja, a ja wracam do snu.",
      tip: "Mega Gardevoir ex ma 360 HP i oddaje 3 Nagrody. Celuj wcześnie w Ralts i Kirlia, żeby opóźnić jej wyjście przez Rare Candy."
    },
    "fighting-1": {
      pre: "Siema! Wybacz kurz, prosto z kopalni. Znalazłem dziś super skamielinę, ale najpierw walka!",
      post: "Rozkopane do zera! Korrina jest piętro wyżej. Uwaga, jeździ na rolkach.",
      tip: "Fighting Gong szybko szuka podstawowych Pokémonów Fighting i Energii. Zatrzymaj Drilbura zanim zamieni się w 270 HP Excadrilla ex."
    },
    "fighting-2": {
      pre: "Hop! O mało cię nie przejechałam. Rolki zapięte, Lucario rozgrzany. Trzy, dwa, jeden!",
      post: "Co za jazda! Zwolnij trochę przed Brockiem, on jest jak ściana.",
      tip: "Black Belt's Training wzmacnia obrażenia przeciw Pokémonom ex. Uważaj na nagłe kontry od Koraidona ex i Medichama ex."
    },
    "fighting-3": {
      pre: "Witaj. Mam dziesięcioro rodzeństwa i gar gulaszu na ogniu, więc cierpliwości mi nie brakuje. A tobie?",
      post: "Dobrze zagrane. Odznaka Głazu dla ciebie i miska gulaszu. Bez dyskusji.",
      tip: "Mamoswine ex (340 HP) i Mega Zygarde ex (310 HP) są niezwykle wytrzymałe. Pilnuj Gravity Mountain i nokautuj Swinuba zanim wyewoluuje."
    },
    "league-1": {
      pre: "Hu! Ha! Trenuję w górach od świtu. Bez wind, bez wymówek. Pokaż, jak walczysz.",
      post: "Twój duch jest twardszy niż moja klatka piersiowa. Idź. Cynthia czeka.",
      tip: "Bruno gra czystym Fighting (Hariyama 210 HP, Annihilape, Mega Hawlucha ex wzmacniana Stadionem). Podmień Stadion, jeśli Ci przeszkadza, i unikaj wystawiania wrażliwych Pokémonów."
    },
    "league-2": {
      pre: "Cześć, jestem Cynthia. Zbieram stare legendy i nowe wspomnienia z walk. Stwórzmy dziś jedno.",
      post: "Tę partię zapamiętam. Za drzwiami jest Ash. Pozdrów ode mnie Pikachu!",
      tip: "Cynthia przyspiesza Garchompa ex przez Rare Candy i dopakowuje go Power Weight, a Milotic chroni Ławkę. Zatrzymaj Gible/Gabite wcześnie i pilnuj kolejności Nagród."
    },
    "league-3": {
      pre: "Hej, jestem Ash, a to Pikachu! Nie zjadłem śniadania, żeby zdążyć na tę walkę. Pikachu, wybieram ciebie!",
      post: "Aaa, ale to było super! Masz Puchar Ligi Indigo! Pikachu, bijemy brawo! A potem coś zjemy?",
      tip: "Mega Lucario ex bije za 270, Pikachu ex przyspiesza Energię z ręki, a Lunatone + Solrock i Dudunsparce dają tempo. Planuj wygrane na 3 nokauty po 2 Nagrody i zostaw kluczowy ruch na finał!"
    },
    "johto-1": {
      pre: "O, to ty jesteś od Asha? On do dziś nie oddał mi roweru. No dobrze, rozegrajmy to jak należy!",
      post: "Ej, z tobą gra się lepiej niż z Ashem! Tylko mu nie mów. Gary jest następny.",
      tip: "Misty gra Mega Starmie ex. Za jego pokonanie bierzesz aż 3 Nagrody, więc szykuj na niego jeden mocny atak zamiast wielu małych."
    },
    "johto-2": {
      pre: "No proszę, kto doszedł aż tutaj. Mój fanklub ma dziś wolne, więc będziesz mieć mniej hałasu. Zaczynajmy.",
      post: "Hm. Kiedyś bym się obraził. Dziś mówię: dobra walka. Harrison jest następny i nie żartuje.",
      tip: "Gary ma prawie same duże Pokémony ex. Każdy nokaut to 2 albo 3 Nagrody, więc zwykle wystarczą 2–3 nokauty. Celuj w te, które mają już Energię."
    },
    "johto-3": {
      pre: "Cześć, Harrison z Hoenn. Płynąłem tu trzy dni, żeby zagrać z najlepszymi. Miło cię poznać!",
      post: "Trzy dni rejsu i było warto! Puchar Srebrnej Konferencji jest twój. Odwiedź mnie w Hoenn!",
      tip: "Alakazam Harrisona bije tym mocniej, im więcej kart ma Harrison na ręce. Nokautuj Abrę i Kadabrę, zanim ewoluują, i pilnuj Dudunsparce, który dobiera karty."
    }
  }
};

let CAMP_BADGE_SEL = "fire";
function campGroupLore(id){ return CAMP_LORE.gyms[id] || CAMP_LORE.gyms.indigo || null; }
function campStepLore(id){ return CAMP_LORE.steps[id] || null; }

function campProgressStats(){
  const D = CAMP.data;
  if(!D) return {done:0, total:15, badges:0, totalBadges:4, leagueWon:false, pct:0, rank:CAMP_RANKS[0], next:CAMP_RANKS[1]};
  const gyms = D.gyms || [], lg = D.league;
  const allSteps = gyms.concat(campLigi()).flatMap(g=>g.steps);
  const done = allSteps.filter(st=>campDone(st.id)).length;
  const total = allSteps.length || 15;
  const badges = campBadgesCount();
  const totalBadges = gyms.length || 4;
  const leagueWon = lg ? campBadgeWon(lg) : false;
  let rIdx = 0;
  CAMP_RANKS.forEach((rk, i)=>{
    const okSteps = done >= rk.minSteps;
    const okBadges = badges >= rk.minBadges;
    const okLg = !rk.leagueWon || leagueWon;
    if(okSteps && okBadges && okLg) rIdx = i;
  });
  const pct = total ? Math.round((done / total) * 100) : 0;
  return {done, total, badges, totalBadges, leagueWon, pct, rank:CAMP_RANKS[rIdx], next:CAMP_RANKS[rIdx+1]||null};
}

function campRankBarHtml(st){
  const nextTxt = st.next
    ? `Następna ranga: <b>${esc(st.next.title)}</b> (${st.next.leagueWon ? (st.leagueWon ? "zdobądź Puchar Srebrnej Konferencji" : "zdobądź Puchar Ligi") : `${st.next.minSteps} walk, ${st.next.minBadges}/${st.totalBadges} odznak`})`
    : `Osiągnięto najwyższą rangę regionu!`;
  const ico = typeof uiIcon==="function" ? uiIcon(st.leagueWon ? "trophy" : "spark") : "★";
  return `<div class="camp-rank" role="region" aria-label="Postęp kampanii i ranga trenera">
    <div class="camp-rank-top">
      <div class="camp-rank-name"><span class="camp-rank-ico" aria-hidden="true">${ico}</span><div><small>Ranga Trenera</small><strong>${esc(st.rank.title)}</strong></div></div>
      <div class="camp-rank-pills">
        <span class="camp-pill">Walki: <b>${st.done} / ${st.total}</b></span>
        <span class="camp-pill camp-pill-gold">Odznaki: <b>${st.badges}/${st.totalBadges}</b></span>
      </div>
    </div>
    <div class="camp-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${st.total}" aria-valuenow="${st.done}" aria-label="Postęp walk: ${st.done} z ${st.total}">
      <i style="width:${st.pct}%"></i>
    </div>
    <div class="camp-rank-sub"><span>${esc(st.rank.desc)}</span><span>${nextTxt}</span></div>
  </div>`;
}

function campBadgeSvg(id, won, star){
  const st = won ? "earned" : "locked";
  const shapes = {
    fire: {
      c1:"#ff6b35", c2:"#b82918", c3:"#ffd166",
      inner:'<path d="M24 11c2.5 5 8.5 8.4 8.5 16.2a8.5 8.5 0 0 1-17 0c0-3.7 1.9-6.6 4.1-9.1.4 2.4 1.6 3.9 2.7 4.4-.1-4.2.5-8.1 1.7-11.5z" fill="currentColor"/><path d="M24 23.5c1.5 2.4 3.4 3.7 3.4 6.1a3.4 3.4 0 0 1-6.8 0c0-1.9 1.6-3.7 3.4-6.1z" fill="var(--b-core)"/>'
    },
    elec: {
      c1:"#facc15", c2:"#a16207", c3:"#fef9c3",
      inner:'<path d="M27.5 10L15 26.5h8.2L20.5 38 33 21.5h-8.2z" fill="currentColor" stroke="var(--b-core)" stroke-width="1.2" stroke-linejoin="round"/>'
    },
    dark: {
      c1:"#8b5cf6", c2:"#4c1d95", c3:"#e9d5ff",
      inner:'<path d="M27.8 12.2a12 12 0 1 0 7.6 18.9 9.6 9.6 0 1 1-7.6-18.9z" fill="currentColor"/><path d="M31.5 16.5l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="var(--b-core)"/>'
    },
    dragon: {
      c1:"#10b981", c2:"#065f46", c3:"#d1fae5",
      inner:'<path d="M15 15l5.5 6L24 12l3.5 9L33 15l-2.5 16.5L24 36.5l-6.5-5z" fill="currentColor" stroke="var(--b-core)" stroke-width="1.2" stroke-linejoin="round"/><path d="M21 25.5L24 21l3 4.5-3 5z" fill="var(--b-core)"/>'
    },
    water: {
      c1:"#2563eb", c2:"#1e3a8a", c3:"#dbeafe",
      inner:'<path d="M24 10.5c5.8 7.6 10.5 13 10.5 18.8a10.5 10.5 0 0 1-21 0c0-5.8 4.7-11.2 10.5-18.8z" fill="currentColor"/><path d="M19.5 28.5a5 5 0 0 0 4.5 5.2" fill="none" stroke="var(--b-core)" stroke-width="2.2" stroke-linecap="round"/>'
    },
    grass: {
      c1:"#16a34a", c2:"#14532d", c3:"#dcfce7",
      inner:'<path d="M35 12c-12 0-21 6.5-21 18.5 0 1.4.2 2.8.6 4l4-4c5-5 10.2-8.5 16.4-10.5-4.4 3.5-8.4 7.7-11.5 12.7 1.4.4 2.8.6 4.2.6 11.4 0 18-8.7 18-21.3z" fill="currentColor"/>'
    },
    psychic: {
      c1:"#a855f7", c2:"#581c87", c3:"#f3e8ff",
      inner:'<circle cx="24" cy="24" r="9" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M24 11l2.4 7.2 7.6.2-6 4.6 2.2 7.4L24 26l-6.2 4.4 2.2-7.4-6-4.6 7.6-.2z" fill="currentColor"/>'
    },
    fighting: {
      c1:"#c2410c", c2:"#7c2d12", c3:"#ffedd5",
      inner:'<polygon points="15,19 24,11.5 33,19 31,33.5 17,33.5" fill="currentColor"/><path d="M18 22h12M20 27.5h8" stroke="var(--b-core)" stroke-width="2.2" stroke-linecap="round"/>'
    },
    league: {
      c1:"#f59e0b", c2:"#92400e", c3:"#fef3c7",
      inner:'<path d="M16 12h16v9.2a8 8 0 0 1-16 0z" fill="currentColor"/><path d="M16 15h-4.2a3.2 3.2 0 0 0 3.7 5.2M32 15h4.2a3.2 3.2 0 0 1-3.7 5.2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M24 29v5.5M18 36.5h12" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M24 16l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z" fill="var(--b-core)"/>'
    }
  };
  shapes.johto = Object.assign({}, shapes.league, {c1:"#9fb1c9", c2:"#4a5b76", c3:"#f4f8ff"});
  const s = shapes[id] || shapes.league;
  const fill = won ? s.c1 : "#8b92a1";
  const rim = won ? s.c2 : "#555c6b";
  const hi = won ? s.c3 : "#b6bcc8";
  const core = won ? "#ffffff" : "#d0d5df";
  const isCup = id === "league" || id === "johto";
  const shield = isCup
    ? `<rect x="4" y="4" width="40" height="40" rx="10" fill="${rim}"/><rect x="6.5" y="6.5" width="35" height="35" rx="8" fill="${fill}" stroke="${hi}" stroke-width="1.5"/>`
    : `<polygon points="24,2.5 42.5,13 42.5,35 24,45.5 5.5,35 5.5,13" fill="${rim}"/><polygon points="24,5.5 39.5,14.5 39.5,33.5 24,42.5 8.5,33.5 8.5,14.5" fill="${fill}" stroke="${hi}" stroke-width="1.4"/>`;
  return `<svg class="camp-bsvg camp-bsvg-${st}" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" style="--b-core:${core};color:${core}">
    ${shield}
    ${s.inner}
    ${won ? `<path class="camp-bsvg-glint" d="M12 10l9 0-6 26-5 0z" fill="#fff" opacity="0.24"/>` : ""}
    ${won&&star ? `<path class="camp-bsvg-star" d="M37 1.5l3 6.2 6.8.9-5 4.7 1.3 6.7-6.1-3.3-6 3.3 1.2-6.7-5-4.7 6.8-.9z" fill="#ffd52e" stroke="#5c3b00" stroke-width="1.8" stroke-linejoin="round"/>` : ""}
  </svg>`;
}

function campBadgeItems(){
  const D = CAMP.data; if(!D) return [];
  const items = D.gyms.map(g=>{
    const l = campGroupLore(g.id);
    const doneN = g.steps.filter(st=>campDone(st.id)).length;
    return {
      id: g.id,
      svgId: g.id,
      name: g.badge,
      short: String(g.badge).replace(/^Odznaka /i,""),
      gym: g.name,
      city: l ? l.city : "",
      type: l ? l.type : "fire",
      typeLabel: l ? l.typeLabel : "",
      won: campBadgeWon(g),
      star: campStar(g),
      progress: `${doneN}/${g.steps.length}`,
      desc: l ? l.badgeDesc : g.desc
    };
  });
  campLigi().forEach((lg,i)=>{
    const l = campGroupLore(lg.id), doneN = lg.steps.filter(st=>campDone(st.id)).length;
    items.push({
      id: lg.id,
      svgId: i ? lg.id : "league",
      liga: true,
      name: lg.badge || "Puchar Mistrza Ligi",
      short: lg.name,
      gym: lg.name,
      city: l ? l.city : "Indigo Plateau",
      type: "league",
      typeLabel: "Finał Ligi",
      won: campBadgeWon(lg),
      star: campStar(lg),
      progress: `${doneN}/${lg.steps.length}`,
      desc: l ? l.badgeDesc : lg.desc
    });
  });
  return items;
}

function campBadgeCaseHtml(){
  const items = campBadgeItems();
  if(!items.length) return "";
  if(!items.some(x=>x.id===CAMP_BADGE_SEL)) CAMP_BADGE_SEL = items[0].id;
  const sel = items.find(x=>x.id===CAMP_BADGE_SEL) || items[0];
  const earnedN = items.filter(x=>!x.liga && x.won).length;
  const totalGymsN = items.filter(x=>!x.liga).length || 4;
  const btns = items.map(it=>{
    const isSel = it.id === sel.id;
    const tip = `${it.name} (${it.won ? "Zdobyta" : "Niezdobyta · " + it.progress}) — ${it.desc}`;
    return `<button type="button" class="camp-slot${it.won?" is-won":" is-locked"}${isSel?" is-sel":""}" data-type="${esc(it.type)}" data-badge-id="${esc(it.id)}" aria-pressed="${isSel}" title="${esc(tip)}" onclick="campSelectBadge('${esc(it.id)}')">
      <span class="camp-slot-ico">${campBadgeSvg(it.svgId, it.won, it.star)}</span>
      <span class="camp-slot-lbl">${esc(it.won ? it.short : (it.liga ? it.short.replace(/^Liga /,"") : "???"))}</span>
      <span class="camp-slot-st">${it.won ? (it.star ? "⭐" : "✓") : esc(it.progress)}</span>
    </button>`;
  }).join("");
  return `<div class="camp-case" role="region" aria-label="Gablota Odznak">
    <div class="camp-case-head">
      <strong>${typeof uiIcon==="function"?uiIcon("shield"):""} Gablota Odznak</strong>
      <small>${earnedN}/${totalGymsN} odznak Sal${items.some(x=>x.liga&&x.won)?" · Puchar zdobyty!":""}</small>
    </div>
    <div class="camp-slots">${btns}</div>
    <div class="camp-badge-info" id="campBadgeInfo" data-type="${esc(sel.type)}" aria-live="polite">
      <div class="camp-badge-info-row">
        <strong>${esc(sel.name)}</strong>
        <span class="camp-status ${sel.won?"st-won":"st-open"}">${sel.won?(sel.star?"Zdobyta z gwiazdką ⭐":"Zdobyta"):`Postęp ${esc(sel.progress)}`}</span>
      </div>
      <p>${esc(sel.desc)}</p>
      ${sel.won&&!sel.star?`<p class="camp-star-hint">Wygraj to samo na poziomie ⚔️ Wyzwanie, a odznaka dostanie gwiazdkę.</p>`:""}
      <small>${esc(sel.gym)}${sel.city?" · "+esc(sel.city):""}${sel.typeLabel?" · "+esc(sel.typeLabel):""}</small>
    </div>
  </div>`;
}

function campSelectBadge(id){
  CAMP_BADGE_SEL = id;
  const items = campBadgeItems();
  const sel = items.find(x=>x.id===id);
  if(!sel) return;
  document.querySelectorAll(".camp-slot[data-badge-id]").forEach(el=>{
    const active = el.getAttribute("data-badge-id") === id;
    el.classList.toggle("is-sel", active);
    el.setAttribute("aria-pressed", active ? "true" : "false");
  });
  const box = document.getElementById("campBadgeInfo");
  if(box){
    box.setAttribute("data-type", sel.type);
    box.innerHTML = `<div class="camp-badge-info-row">
      <strong>${esc(sel.name)}</strong>
      <span class="camp-status ${sel.won?"st-won":"st-open"}">${sel.won?(sel.star?"Zdobyta z gwiazdką ⭐":"Zdobyta"):`Postęp ${esc(sel.progress)}`}</span>
    </div>
    <p>${esc(sel.desc)}</p>
    <small>${esc(sel.gym)}${sel.city?" · "+esc(sel.city):""}${sel.typeLabel?" · "+esc(sel.typeLabel):""}</small>`;
  }
}
/* ===== Kampania „Przygoda”: tła walk (pixel art 160x112, rysowane kodem, własne; bez zasobów Nintendo/Game Freak) =====
   Sale: fire (lawa, wulkan, paleniska), elec (kable, błyski, cewki), dark (księżyc, mgła, kryształy), dragon (kolumny, skały, smok); league (hala, trybuny, reflektory).
   3 warianty na Salę (v0/v1/v2 = kolejny trener, v2 = Mistrz Sali) – inny akcent i inne dekoracje. 2 klatki (CSS steps, wyłączone przy reduced-motion), zero pętli JS.
   Tło leży pod planszą (z-index:-1) i jest przykryte welonem koloru strony (kontrast tekstu); karty/pola mają własne nieprzezroczyste tła. */
const TLA_W = 160, TLA_H = 112, TLA_CACHE = {}; let TLA_BOT = "#000";
const TLA_MAP = {"fire-1":["fire",0],"fire-2":["fire",1],"fire-3":["fire",2],"elec-1":["elec",0],"elec-2":["elec",1],"elec-3":["elec",2],
  "dark-1":["dark",0],"dark-2":["dark",1],"dark-3":["dark",2],"dragon-1":["dragon",0],"dragon-2":["dragon",1],"dragon-3":["dragon",2],
  "water-1":["water",0],"water-2":["water",1],"water-3":["water",2],"grass-1":["grass",0],"grass-2":["grass",1],"grass-3":["grass",2],
  "psychic-1":["psychic",0],"psychic-2":["psychic",1],"psychic-3":["psychic",2],"fighting-1":["fighting",0],"fighting-2":["fighting",1],"fighting-3":["fighting",2],
  "league-1":["league",0],"league-2":["league",1],"league-3":["league",2],"johto-1":["league",3],"johto-2":["league",4],"johto-3":["league",5]};
function tlaRng(seed){ let s = seed>>>0; return ()=>((s = (s*1664525+1013904223)>>>0)/4294967296); }
function tlaBands(R,y0,y1,cols){
  const h = (y1-y0)/cols.length;
  cols.forEach((c,i)=>{
    const top = Math.round(y0+i*h), bot = Math.round(y0+(i+1)*h);
    R(0,top,TLA_W,Math.max(1,bot-top)+1,c);
    if(i>0){
      for(let x=0;x<TLA_W;x+=2) R(x,top-1,1,1,c);
      for(let x=1;x<TLA_W;x+=2) R(x,top,1,1,cols[i-1]);
      if(h>=8) for(let x=0;x<TLA_W;x+=4) R(x,top-2,1,1,c);
    }
  });
}
function tlaDisc(R,cx,cy,r,c){ for(let y=-r;y<=r;y++){ const w = Math.floor(Math.sqrt(r*r-y*y)); R(cx-w,cy+y,2*w+1,1,c); } }
function tlaTri(R,cx,top,hw,h,c){ for(let i=0;i<h;i++){ const w = Math.round(hw*(i+1)/h); R(cx-w,top+i,2*w+1,1,c); } }
function tlaGlyph(R,rows,x,y,s,c){ rows.forEach((row,j)=>{ for(let i=0;i<row.length;i++) if(row[i]==="#") R(x+i*s,y+j*s,s,s,c); }); }
function tlaChecker(R,y0,sz,c1,c2){
  for(let y=y0,r=0;y<TLA_H;y+=sz,r++) for(let x=0,i=0;x<TLA_W;x+=sz,i++){
    R(x,y,sz,sz,(i+r)%2?c1:c2);
    if((i+r)%2){ R(x,y,sz,1,"rgba(255,255,255,.06)"); R(x,y+sz-1,sz,1,"rgba(0,0,0,.09)"); }
  }
  R(0,y0,TLA_W,1,"rgba(255,255,255,.10)"); R(0,y0+1,TLA_W,1,"rgba(0,0,0,.24)"); R(0,y0+2,TLA_W,1,"rgba(0,0,0,.10)");
}
function tlaArenaLines(R,y0,col){
  const cy = Math.round((y0+TLA_H)/2)+2;
  R(6,y0+4,TLA_W-12,1,col); R(6,TLA_H-5,TLA_W-12,1,col); R(6,y0+4,1,TLA_H-y0-8,col); R(TLA_W-7,y0+4,1,TLA_H-y0-8,col);
  R(80,y0+4,1,TLA_H-y0-8,col);
  for(let a=-10;a<=10;a++){ const w = Math.round(Math.sqrt(100-a*a)*1.4); R(80-w,cy+a,1,1,col); R(80+w,cy+a,1,1,col); }
}
const TLA_GL = {flame:["...#...","..##...",".####.#",".######","#######","#######",".#####."],bolt:["....##.","...##..","..##...",".#####.","...##..","..##...","..#...."],
  cup:["#######","#.###.#","#.###.#",".#####.","..###..","...#...","..###.."],fang:["#.....#","##...##","#######",".#####.",".#.#.#.","..###..","...#..."],
  eye:["..###..",".#...#.","#..#..#",".#...#.","..###.."]};
function tlaFire(R,v,f,rg){
  const P = [["#2a0d12","#4a1214","#7a1d14","#b2381a","#e0701e"],["#3a0f18","#5e1816","#8f2a16","#c94a1c","#f08a28"],["#12060a","#2c0c10","#5a1512","#8e2214","#c4401a"]][v];
  tlaBands(R,0,60,P);
  if(v===0){ tlaDisc(R,112,38,13,"#f8c860"); tlaDisc(R,112,38,9,"#fff0a0");
    [[14,22],[146,26]].forEach(([x,h])=>{ for(let i=0;i<46;i++) R(x+Math.round(Math.sin(i/14)*3),60-i,3,1,"#1a1010"); [[-8,-3],[-6,2],[-9,3],[-4,-6],[2,-6],[5,-2],[7,3]].forEach(([dx,dy])=>R(x+dx+1,14+dy+(f?1:0),7,2,"#1f3a22")); }); }
  tlaTri(R,80,24,62,36,"#190a0e"); tlaTri(R,80,26,52,34,"#240e12");
  R(60,24,40,3,"#ff6a1e"); R(64,23,32,1,f?"#ffd24a":"#ffa83a");
  [[70,4],[84,6],[92,3],[76,2]].forEach(([x,l],i)=>{ for(let y=0;y<l*5;y++) R(x+Math.round(Math.sin(y/4+i)*1.5),27+y,2,1,((y+f*2)%5<2)?"#ffd24a":"#f0601c"); });
  if(v===2){ tlaGlyph(R,TLA_GL.flame,64,2,4,"#ffb43a"); for(let i=0;i<14;i++) R(Math.round(rg()*150)+4,Math.round(rg()*40)+(f?2:0),1,1,"#ffe27a"); }
  const lava = ["#9a2410","#e8481a","#f07a22"]; R(0,60,TLA_W,10,lava[0]);
  for(let i=0;i<46;i++){ const x = Math.round(rg()*156), y = 61+Math.round(rg()*8); R(x,y+(f&&i%2?1:0),5,1,i%3?lava[1]:"#ffc24a"); }
  tlaChecker(R,70,10,"#2a2024","#231a1e");
  tlaArenaLines(R,70,"rgba(255,150,70,.16)");
  R(0,59,TLA_W,1,"#4a2018"); R(0,69,TLA_W,1,"#5a281c");
  for(let i=0;i<22;i++){ const x = Math.round(rg()*150), y = 72+Math.round(rg()*38); R(x,y,6,1,"#c8481a"); R(x+5,y+1,1,2,"#c8481a"); }
  if(v>=1) [10,150].forEach(x=>{ R(x-4,44,8,34,"#3a2a2e"); R(x-4,44,2,34,"#5a4448"); R(x+3,44,1,34,"#1c1216"); R(x-6,42,12,4,"#241a1e"); R(x-6,42,12,1,"#5a4448"); const h = f?13:10;
    tlaTri(R,x,40-h,5,h,"#ff7a1e"); tlaTri(R,x,40-h+4,3,h-4,"#ffd24a"); R(x,38-h,1,1,"#fff4a0"); });
}
function tlaElec(R,v,f,rg){
  const wall = ["#1c2230","#171c2e","#1f2a26"][v]; R(0,0,TLA_W,62,wall);
  if(v===1){ tlaBands(R,0,40,["#0c1030","#141a44","#1c2458","#2a3270"]);
      for(let i=0;i<18;i++) R(Math.round(rg()*158),Math.round(rg()*18),1,1,(i+f)%3?"#d8e2ff":"#6a78b0");
      for(let x=0;x<TLA_W;){ const w = 8+Math.round(rg()*10), h = 14+Math.round(rg()*26); R(x,62-h,w,h,"#0a0e22"); R(x,62-h,w,1,"#2a3558"); R(x,62-h,1,h,"#1a2240");
      if(h>28){ R(x+Math.floor(w/2),58-h,1,4,"#4a5882"); R(x+Math.floor(w/2),57-h,1,1,f?"#ff5a5a":"#8a2020"); }
      for(let j=0;j<h-3;j+=4) for(let i=1;i<w-2;i+=3) if(rg()>.55) R(x+i,62-h+j+2,1,2,rg()>.5?"#f2d45c":"#6ad0ff"); x += w+1; } }
  else { for(let x=0;x<TLA_W;x+=20) R(x,0,1,62,v?"#2a3a32":"#2a3347"); for(let y=10;y<62;y+=18) R(0,y,TLA_W,1,v?"#2a3a32":"#2a3347");
    if(v===0) [[18,10],[62,8],[106,12]].forEach(([x,y],i)=>{ R(x,y,34,22,"#0e121c"); R(x+2,y+2,30,18,(i+f)%2?"#1f8a82":"#2ab0a0"); for(let j=0;j<5;j++) R(x+4,y+4+j*3,8+Math.round(rg()*16),1,"#c8fff0"); }); }
  [14,22].forEach((y,i)=>{ for(let x=0;x<TLA_W;x++) R(x,y+Math.round(Math.sin(x/12+i*2)*2),1,2,"#080a12"); });
  [30,96,138].forEach(x=>{ R(x,10,8,7,"#3a4258"); R(x+1,11,6,5,"#5a6482"); R(x+3,12,2,2,f?"#ffe14a":"#6a4a10"); });
  for(let x=-8;x<TLA_W;x+=12){ R(x,52,6,6,"#f2c42c"); R(x+6,52,6,6,"#14161e"); }
  for(let k=0;k<3;k++){ let x = 34+k*46+(f?9:0), y = 0; for(let s=0;s<9&&y<50;s++){ const nx = x+Math.round((rg()-.5)*14), ny = y+6; for(let t=0;t<=6;t++) R(x+Math.round((nx-x)*t/6),y+t,1,1,"#fff4a0"); R(x+1,y,1,6,"rgba(255,225,74,.55)"); x = nx; y = ny; } }
  if(v===2) tlaGlyph(R,TLA_GL.bolt,64,12,4,"rgba(242,196,44,.95)");
  [12,148].forEach(x=>{ R(x-2,26,4,34,"#4a5470"); R(x-5,56,10,4,"#2a3042"); for(let i=0;i<3;i++) R(x-4+i,30+i*6,8-2*i,2,"#8a94b4"); tlaDisc(R,x,22,5,"#aab4d8"); tlaDisc(R,x,22,(f?7:6),"rgba(255,244,160,.45)"); tlaDisc(R,x,22,3,"#fff6c0"); });
  tlaChecker(R,62,10,"#2b3345","#252c3c");
  tlaArenaLines(R,62,"rgba(242,196,44,.22)");
  for(let x=0;x<TLA_W;x+=40) R(x,62,1,50,"#f2c42c"); for(let y=72;y<TLA_H;y+=20) R(0,y,TLA_W,1,"rgba(242,196,44,.55)");
}
function tlaDark(R,v,f,rg){
  const P = [["#240a2c","#3a1038","#58184a","#7a2458"],["#0c1030","#161a4a","#242a6a","#343c8a"],["#120a2c","#1e0e48","#2e1670","#44208c"]][v];
  tlaBands(R,0,62,P);
  for(let i=0;i<46;i++){ const x = Math.round(rg()*158), y = Math.round(rg()*40); if((i+f)%3) R(x,y,1,1,i%5?"#e8e0ff":"#ffd0f0"); }
  if(v===2){ for(let r=26;r>=8;r-=6) tlaDisc(R,80,28,r,r%12?"#2e1670":"#6a48c8"); tlaDisc(R,80,28,6,"#e8d8ff"); tlaGlyph(R,TLA_GL.eye,70,25,2,"#2a1060"); }
  else { tlaDisc(R,80,26,17,"#f2ecff"); tlaDisc(R,88,22,15,P[1]); tlaDisc(R,80,26,17,"rgba(180,150,255,.0)"); R(72,30,3,2,"#cfc4ee"); }
  if(v===0) for(let i=0;i<12;i++) R(Math.round(rg()*150)+4,60-Math.round(rg()*20)+(f?1:0),2,2,"#e04a8a");
  if(v===1){ R(120,14,3,10,"#e8e8ff"); tlaTri(R,121,8,2,6,"#e8e8ff"); R(118,22,2,4,"#c43a3a"); R(124,22,2,4,"#c43a3a"); }
  [[10,28],[28,18],[132,22],[148,30]].forEach(([x,h],i)=>{ tlaTri(R,x,56-h,5,h,i%2?"#4a2a8a":"#5a38a8"); R(x-1,56-h+3,1,h-6,"rgba(255,255,255,.35)"); });
  tlaChecker(R,62,10,"#1d1636","#241a42");
  for(let i=0;i<8;i++){ R(Math.round(rg()*140),68+i*5,16+Math.round(rg()*14),1,v===0?"#c0408a":"#6a4ac8"); }
  for(let k=0;k<4;k++){ const y = 50+k*5+(f?1:0); for(let x=(k%2)*4;x<TLA_W;x+=8) R(x,y,5,1,"rgba(210,190,255,.28)"); }
}
function tlaDragon(R,v,f,rg){
  const P = [["#1c4a3a","#2a6a4a","#3a8a5a","#6ab070"],["#123a5a","#1c5a7a","#2a7a94","#58a8b4"],["#10162e","#1a2a52","#26407a","#3a5a98"]][v];
  tlaBands(R,0,62,P);
  [[0,30,38],[20,44,22],[134,28,40],[150,40,26]].forEach(([x,y,w])=>{ tlaTri(R,x+w/2,y,w/2,62-y,"#0e1a1c"); tlaTri(R,x+w/2+2,y+4,w/2-3,58-y,"#16282a"); });
  const dc = v===2?"#c0322c":"#101c24", dx = 80, dy = 24, up = f?-6:3;
  for(let i=0;i<22;i++){ R(dx-4-i,dy+Math.round(i*up/22),1,Math.max(2,10-i/2),dc); R(dx+4+i,dy+Math.round(i*up/22),1,Math.max(2,10-i/2),dc); }
  tlaDisc(R,dx,dy+6,5,dc); R(dx-2,dy-2,5,4,dc); R(dx+1,dy-1,3,1,"#ffd24a"); for(let i=0;i<14;i++) R(dx+i%5-3,dy+10+i,2,1,dc);
  if(v===0){ for(let i=0;i<16;i++) R(Math.round(rg()*150)+4,Math.round(40+rg()*20)+(f?1:0),2,2,i%3?"#f08ab0":"#ffe27a"); }
  if(v===2){ [26,134].forEach(x=>{ R(x-8,0,16,34,"#9a1e22"); R(x-8,34,5,5,"#9a1e22"); R(x+3,34,5,5,"#9a1e22"); tlaGlyph(R,TLA_GL.fang,x-7,8,2,"#ffd24a"); }); }
  [[14,"#3a4a48"],[36,"#34423f"],[124,"#34423f"],[146,"#3a4a48"]].forEach(([x,c])=>{ R(x-5,22,12,4,c); R(x-4,26,10,34,c); R(x-4,26,3,34,"rgba(255,255,255,.14)"); R(x-6,58,14,4,"#242e2c"); });
  tlaChecker(R,62,12,"#2f4a48","#294240");
  for(let i=0;i<10;i++){ const x = Math.round(rg()*140)+6, y = 68+Math.round(rg()*38); R(x,y,1,4,"#7ad0b0"); R(x+1,y,3,1,"#7ad0b0"); R(x+1,y+3,3,1,"#7ad0b0"); }
  if(v===1) for(let y=96;y<TLA_H;y+=4) for(let x=(y>>2)%2*4;x<TLA_W;x+=8) R(x,y,4,1,"rgba(150,230,255,.3)");
}
function tlaLeague(R,v,f,rg){
  const A = [["#7a3a14","#ff9a3a"],["#4a4a8a","#c8c8f0"],["#a02030","#ffffff"]][v];
  R(0,0,TLA_W,60,"#14122a"); for(let i=0;i<5;i++){ const x = 16+i*32; for(let a=0;a<16;a++){ const w = Math.round(Math.sqrt(256-a*a)); R(x-w,4+16-a,1,1,"#2a2650"); R(x+w,4+16-a,1,1,"#2a2650"); } }
  for(let t=0;t<4;t++){ R(0,22+t*8,TLA_W,8,t%2?"#2a2748":"#232040"); R(0,22+t*8,TLA_W,1,"#4a4678");
    for(let x=1;x<TLA_W-1;x+=3){ if(rg()>.18) R(x,23+t*8+Math.round(rg()*3),2,3,["#e04a4a","#f2c42c","#4a90e0","#5ad06a","#f0f0f0","#e04a8a"][Math.floor(rg()*6)]); } }
  [24,80,136].forEach((x,i)=>{ for(let y=0;y<54;y++){ const w = 3+Math.round(y/4); R(x-w,y,2*w,1,"rgba(255,244,200,"+((i+f)%2?.10:.05)+")"); } });
  [8,58,102,150].forEach((x)=>{ R(x-5,0,10,26,A[0]); R(x-5,26,5,4,A[0]); R(x,26,5,4,A[0]); R(x-1,6,2,10,A[1]); R(x-3,10,6,2,A[1]); });
  R(0,56,TLA_W,6,"#0e0c1e");
  const fa = [["#6a3a1c","#8a5226"],["#3a3a5c","#4a4a72"],["#7a1c28","#8a2a34"]][v]; tlaChecker(R,62,10,fa[0],fa[1]);
  R(0,62,TLA_W,2,A[1]); tlaDisc(R,80,92,18,"rgba(255,255,255,.12)"); tlaDisc(R,80,92,15,fa[0]);
  if(v===0){ [[0,76],[0,84],[0,92]].forEach(([x,y],i)=>R(x,y+i*8-8,TLA_W,2,i%2?"#f0f0f0":"#c82333")); [4,152].forEach(x=>R(x,70,4,40,"#2a2a34")); }
  if(v===1) for(let i=0;i<24;i++) R(Math.round(rg()*156),Math.round(rg()*100)+(f?1:0),1,1,"#f0f4ff");
  if(v===2){ tlaGlyph(R,TLA_GL.cup,68,80,3,"#ffd24a"); for(let i=0;i<22;i++) R(Math.round(rg()*156),Math.round(rg()*100)+(f?3:0),2,2,["#e04a4a","#f2c42c","#4a90e0","#5ad06a"][i%4]); }
}

/* ---- sceny miejsc z anime/gier (nadpisują wariant Sali, gdy jest wpis w TLA_SC) ---- */
function tlaFloorStripes(R,y0,c1,c2){
  for(let y=y0,i=0;y<TLA_H;y+=8,i++) R(0,y,TLA_W,8,i%2?c1:c2);
  R(0,y0,TLA_W,1,"rgba(0,0,0,.20)"); R(0,y0+1,TLA_W,1,"rgba(0,0,0,.08)");
}
function tlaKiawe(R,f,rg){ /* Alola: plaża u stóp wulkanu Wela, ognisko-arena */
  tlaBands(R,0,44,["#2a1a5a","#5a2a6a","#b0405a","#f0783a","#f8b050"]); tlaDisc(R,40,40,10,"#ffe08a"); tlaDisc(R,40,40,6,"#fff6c8");
  [[12,16,22],[68,12,26],[134,8,18]].forEach(([x,y,w])=>{ R(x,y,w,3,"rgba(255,215,165,.32)"); R(x+3,y-2,w-6,2,"rgba(255,235,200,.38)"); });
  tlaTri(R,118,14,48,32,"#2a1418"); tlaTri(R,116,16,34,28,"#3a1c20"); R(104,14,28,2,"#ff6a1e"); [[110,5],[120,7],[126,4]].forEach(([x,l],i)=>{ for(let y=0;y<l*4;y++) R(x,16+y,2,1,((y+f*2)%5<2)?"#ffd24a":"#f0601c"); });
  R(0,44,TLA_W,14,"#2a78b8"); R(0,44,TLA_W,1,"#5aa8dc"); for(let y=0;y<12;y+=2) R(32+y/2,45+y,16-y,1,"rgba(255,230,150,.55)"); for(let i=0;i<30;i++) R(Math.round(rg()*150),46+Math.round(rg()*10)+(f&&i%2?1:0),6,1,"#8ad0f0");
  R(0,56,TLA_W,2,"#f6f0d0"); tlaFloorStripes(R,58,"#e8c680","#dcb870"); tlaArenaLines(R,58,"rgba(150,95,35,.22)");
  [[10,"#1a1010"],[148,"#1a1010"]].forEach(([x,c])=>{ for(let i=0;i<48;i++) R(x+Math.round(Math.sin(i/15)*3),58-i,3,1,c); [[-9,-4],[-6,1],[-10,3],[-4,-7],[3,-7],[6,-2],[8,3]].forEach(([dx,dy])=>R(x+dx+1,8+dy+(f?1:0),8,2,"#1f4a2a")); });
  [30,130].forEach(x=>{ R(x,70,3,24,"#7a4a22"); tlaTri(R,x+1,56-(f?2:0),5,14,"#ff7a1e"); tlaTri(R,x+1,62,3,8,"#ffd24a"); });
  for(let i=0;i<10;i++) R(Math.round(rg()*150)+4,72+Math.round(rg()*36),3,1,"#c8a458");
}
function tlaFlannery(R,f,rg){ /* Lavaridge: gorące źródła, para, krater */
  tlaBands(R,0,50,["#7a5a4a","#a07a5a","#c8987a","#e0b898"]);
  tlaTri(R,40,6,50,44,"#4a3430"); tlaTri(R,128,14,60,36,"#5a403a"); R(30,6,20,2,"#c8482a"); R(118,14,22,2,"#c8482a");
  R(0,50,TLA_W,12,"#6a4a3c"); R(0,62,TLA_W,50,"#8a6a52"); for(let y=62;y<TLA_H;y+=8) for(let x=((y>>3)%2)*10;x<TLA_W;x+=20) R(x,y,19,7,"#94735a");
  [[40,84,34,16],[118,92,30,14],[78,66,24,9]].forEach(([cx,cy,w,h])=>{ for(let y=-h;y<=h;y++){ const ww = Math.round(w*Math.sqrt(1-y*y/(h*h))); R(cx-ww-2,cy+y,2*ww+4,1,"#e8dcc8"); R(cx-ww,cy+y,2*ww,1,y<0?"#4ac0c8":"#2a98b0"); } for(let i=0;i<8;i++) R(cx-w+Math.round(rg()*2*w),cy-h+Math.round(rg()*2*h),3,1,"#bff4f4"); });
  [[40,76],[118,84],[78,60]].forEach(([x,y])=>{ for(let k=0;k<3;k++) for(let j=0;j<6;j++) R(x-8+k*8+Math.round(Math.sin((j+f*3+k)/1.5)*3),y-j*5-k*3,5,3,"rgba(255,255,255,"+(.55-j*.07)+")"); });
}
function tlaSurge(R,f,rg){ /* hangar: blacha falista, wrota, skrzynie */
  R(0,0,TLA_W,66,"#3a4238"); for(let x=0;x<TLA_W;x+=4){ R(x,0,2,66,"#444d42"); } R(0,0,TLA_W,6,"#222820"); for(let x=0;x<TLA_W;x+=16) R(x,0,2,6,"#3a4238");
  R(48,14,64,52,"#262c24"); R(50,16,60,50,"#1a1f18"); R(79,16,2,50,"#303a2e"); for(let y=22;y<66;y+=10) R(50,y,60,1,"#2e362c");
  tlaGlyph(R,TLA_GL.bolt,66,26,4,f?"#ffe14a":"#c8a420"); [48,108].forEach(x=>{ R(x-2,14,4,52,"#f2c42c"); for(let y=14;y<66;y+=8) R(x-2,y,4,4,"#14161e"); });
  [[6,46,18],[26,52,12],[128,48,16],[146,54,12]].forEach(([x,y,w])=>{ R(x,y,w,66-y,"#6a5a3a"); R(x,y,w,2,"#8a7a52"); R(x+Math.round(w/2),y,1,66-y,"#52442c"); });
  for(let x=0;x<TLA_W;x+=24) R(x+(f?2:0),2,10,2,"#ffe14a");
  R(0,66,TLA_W,46,"#2c3028"); for(let y=66;y<TLA_H;y+=10) R(0,y,TLA_W,1,"#3a4036"); for(let x=0;x<TLA_W;x+=8) for(let y=66;y<TLA_H;y+=10) R(x+((y/10)&1)*4,y+4,1,1,"#4a5246");
  for(let x=-8;x<TLA_W;x+=16) { R(x,70,8,3,"#f2c42c"); } for(let k=0;k<2;k++){ let x = 20+k*96+(f?6:0), y = 70; for(let t=0;t<6;t++){ const nx = x+Math.round((rg()-.5)*10); R(Math.min(x,nx),y,Math.abs(nx-x)+1,1,"#fff4a0"); R(nx,y,1,5,"#fff4a0"); x = nx; y += 5; } }
}
function tlaJessie(R,f,rg){ /* scena Team Rocket: kurtyny i reflektory */
  R(0,0,TLA_W,64,"#2a0a1e"); for(let x=0;x<TLA_W;x+=6) R(x,0,3,64,x%12?"#6a1038":"#561030");
  [[0,34],[126,34]].forEach(([x,w])=>{ for(let i=0;i<w;i++){ R(x+i,0,1,26+Math.round(Math.sin(i/3)*3)+i*0.8,i%4<2?"#a01c58":"#8a1648"); } });
  R(0,0,TLA_W,8,"#3a0a22"); for(let x=2;x<TLA_W;x+=10) R(x,8,2,4+(x%3),"#f2c42c");
  [30,80,130].forEach((x,i)=>{ for(let y=10;y<64;y++){ const w = 2+Math.round((y-10)/5); R(x-w,y,2*w,1,"rgba(255,230,200,"+((i+f)%2?.14:.08)+")"); } tlaDisc(R,x,9,3,"#fff0c0"); });
  R(0,64,TLA_W,48,"#3a1a1e"); tlaFloorStripes(R,64,"#4a2226","#3e1c20"); R(0,64,TLA_W,3,"#f2c42c"); for(let x=2;x<TLA_W;x+=8) R(x,65,2,1,"#fff0c0");
  for(let i=0;i<14;i++) R(Math.round(rg()*150)+4,70+Math.round(rg()*36)+(f?1:0),2,2,i%2?"#f08ab0":"#e04a8a");
}
function tlaJames(R,f,rg){ /* balon Team Rocket nad chmurami + hangar bazy */
  tlaBands(R,0,62,["#0c1030","#141a44","#242a6a","#4a5a98","#7a8ac0"]);
  for(let i=0;i<30;i++) R(Math.round(rg()*158),Math.round(rg()*28),1,1,(i+f)%3?"#e8e8ff":"#8a8ac0");
  const bx = 100, by = 12+(f?1:0); tlaDisc(R,bx,by+14,14,"#c8bfa8"); tlaDisc(R,bx,by+14,13,"#f0e8d0"); tlaDisc(R,bx-3,by+10,4,"#fffaf0"); R(bx-13,by+14,27,2,"#c82333"); for(let i=0;i<8;i++) R(bx-8+i*2,by+27+i/2,1,6,"#2a2a3a"); R(bx-8,by+33,17,8,"#7a5a3a"); R(bx-8,by+33,17,2,"#a07a4a"); R(bx-5,by+36,3,3,"#ffd24a"); R(bx+3,by+36,3,3,"#ffd24a"); tlaDisc(R,bx,by+10,5,"#f2c42c");
  [[0,50,50],[40,54,46],[96,50,54],[130,56,40]].forEach(([x,y,w])=>{ for(let i=0;i<w;i+=2){ const h = Math.round(Math.sin(i/w*3.14)*8)+3; R(x+i,y-h,3,h+8,"rgba(236,240,255,.9)"); R(x+i,y-h,3,1,"rgba(255,255,255,.95)"); } });
  R(0,64,TLA_W,48,"#222a3a"); R(0,64,TLA_W,1,"#4a5870"); for(let y=64;y<TLA_H;y+=8) R(0,y,TLA_W,1,"#2e384a"); for(let x=0;x<TLA_W;x+=20){ R(x,64,1,48,"#2e384a"); R(x+2,66,1,1,"#5a6882"); } tlaArenaLines(R,64,"rgba(200,35,51,.22)"); for(let x=-8;x<TLA_W;x+=16) R(x,66,8,3,"#c82333");
  [[8,40],[140,46]].forEach(([x,y])=>{ R(x,y,12,24,"#4a5268"); R(x,y,12,2,"#6a7288"); R(x+2,y+6,8,3,f?"#6ad0ff":"#2a6a8a"); });
}
function tlaSabrina(R,f,rg){ /* Saffron: psychiczna sala, szachownica i teleportery */
  R(0,0,TLA_W,56,"#2a1a5a"); tlaBands(R,0,56,["#241450","#2e1a68","#3a2282","#4a2c9a"]);
  for(let i=0;i<4;i++){ const x = 18+i*40; tlaDisc(R,x,22,9,i%2?"#e0d0ff":"#b8a0f0"); tlaDisc(R,x,22,(f?6:5),"#6a48c8"); R(x-1,22,3,1,"#fff"); }
  [0,1].forEach(i=>{ const x = i?144:6; R(x,0,10,56,"#3a2a7a"); R(x+1,0,3,56,"#5a44a8"); });
  tlaChecker(R,56,14,"#f0e8ff","#7a5ac8"); for(let y=56;y<TLA_H;y+=14) R(0,y,TLA_W,1,"#3a2278");
  [[34,80],[126,96],[80,72]].forEach(([x,y],i)=>{ tlaDisc(R,x,y,10,"#2a1a5a"); tlaDisc(R,x,y,8,(i+f)%2?"#c8a8ff":"#a888f0"); tlaDisc(R,x,y,4,"#fff"); for(let k=0;k<6;k++) R(x-9+k*3,y-13-((k+f)%2)*2,1,2,"#e8d8ff"); });
}
function tlaIris(R,f,rg){ /* Opelucid: skalne okno wioski smoków, smok za oknem */
  R(0,0,TLA_W,112,"#5a4a3a"); for(let y=0;y<62;y+=8) for(let x=((y>>3)%2)*10;x<TLA_W;x+=20) R(x,y,19,7,"#6a5846");
  R(34,6,92,60,"#3a2e24"); tlaBands(R,10,62,["#58b0d8","#78c8e8","#a8dcf0","#d8f0e8"]);
  R(34,6,92,4,"#3a2e24"); for(let i=0;i<5;i++) R(40+i*18+(f?3:0),20+i*5,14,3,"rgba(255,255,255,.8)");
  tlaTri(R,56,30,22,36,"#3a6a4a"); tlaTri(R,112,36,24,30,"#2e5a3e"); const dc = "#2a6a6a", dx = 84, dy = 24, up = f?-5:3; for(let i=0;i<20;i++){ R(dx-3-i,dy+Math.round(i*up/20),1,Math.max(2,8-i/3),dc); R(dx+3+i,dy+Math.round(i*up/20),1,Math.max(2,8-i/3),dc); } tlaDisc(R,dx,dy+5,4,dc); R(dx-1,dy-1,4,3,dc);
  R(0,66,TLA_W,46,"#8a7a5a"); for(let y=66;y<TLA_H;y+=10) for(let x=((y/10)&1)*8;x<TLA_W;x+=16) R(x,y,15,9,"#96866a"); for(let i=0;i<14;i++) R(Math.round(rg()*150)+4,68+Math.round(rg()*40),2,2,i%2?"#4ac07a":"#f08ab0");
  [[6,"#c8482a"],[146,"#c8482a"]].forEach(([x,c])=>{ R(x,0,10,40,c); R(x,40,4,4,c); R(x+6,40,4,4,c); R(x+4,8,2,6,"#ffd24a"); });
}
function tlaClair(R,f,rg){ /* Blackthorn: arena z basenem i skałami, posąg smoka */
  tlaBands(R,0,50,["#122c4a","#1a4468","#265e86","#4488a8"]);
  [[0,26,50],[100,20,60]].forEach(([x,y,w])=>{ tlaTri(R,x+w/2,y,w/2,50-y,"#10202c"); tlaTri(R,x+w/2+4,y+6,w/2-6,44-y,"#1a2e3c"); });
  R(70,18,20,34,"#3a4a58"); tlaDisc(R,80,18,9,"#4a5a68"); R(84,14,6,3,"#4a5a68"); R(75,15,1,2,"#ffd24a"); R(0,50,TLA_W,12,"#223240");
  R(0,62,TLA_W,50,"#3a5a6a"); tlaChecker(R,62,12,"#3a5a6a","#34525f");
  for(let y=-18;y<=18;y++){ const w = Math.round(52*Math.sqrt(1-y*y/324)); R(80-w-2,88+y,2*w+4,1,"#9ab8c4"); R(80-w,88+y,2*w,1,"#1f7aa8"); }
  for(let i=0;i<22;i++) R(40+Math.round(rg()*80),72+Math.round(rg()*32)+(f&&i%2?1:0),7,1,"#7ad0f0"); [[48,96],[110,80]].forEach(([x,y])=>{ tlaDisc(R,x,y,5,"#56707c"); R(x-3,y-4,4,2,"#7a96a2"); });
}
function tlaLance(R,f,rg){ /* Dragon's Den: jaskinia, stalaktyty, woda, czerwone sztandary */
  R(0,0,TLA_W,112,"#1a1420"); tlaBands(R,0,58,["#0a0810","#140e1c","#201828","#30223a"]);
  for(let i=0;i<14;i++){ const x = Math.round(i*12+rg()*6), h = 10+Math.round(rg()*22), hw = 4+Math.round(rg()*3); tlaTri(R,x,0,hw,h,"#2a2030"); tlaTri(R,x-1,0,Math.max(1,hw-2),Math.max(4,h-4),"#3a2c44"); }
  tlaDisc(R,80,50,30,"#0a1a38"); tlaDisc(R,80,56,26,"#0e2a50"); R(0,58,TLA_W,54,"#2a2028"); R(0,58,TLA_W,1,"#4e3e52"); R(0,59,TLA_W,1,"#18121a");
  for(let y=60;y<TLA_H;y+=12) R(0,y,TLA_W,1,"rgba(255,255,255,.04)");
  [26,134].forEach(x=>{ R(x-9,0,18,36,"#6a1216"); R(x-8,0,16,36,"#9a1e22"); R(x-8,0,1,36,"#d4a02a"); R(x+7,0,1,36,"#d4a02a"); R(x-8,36,5,5,"#9a1e22"); R(x+3,36,5,5,"#9a1e22"); tlaGlyph(R,TLA_GL.fang,x-7,10,2,"#ffd24a"); });
  for(let y=-14;y<=14;y++){ const w = Math.round(56*Math.sqrt(1-y*y/196)); R(80-w-3,90+y,2*w+6,1,"#3a4660"); R(80-w-2,90+y,2*w+4,1,"#6c7ea2"); R(80-w,90+y,2*w,1,"#17386a"); }
  for(let i=0;i<24;i++) R(30+Math.round(rg()*100),78+Math.round(rg()*24)+(f&&i%2?1:0),6,1,"#5a90d0"); tlaGlyph(R,TLA_GL.fang,73,40,2,"rgba(200,60,50,.6)");
  for(let i=0;i<10;i++) R(Math.round(rg()*150)+4,60+Math.round(rg()*14),2,2,"#e8483a");
}
function tlaBruno(R,f,rg){ /* Indigo Plateau: kamienne dojo */
  R(0,0,TLA_W,64,"#3a3430"); for(let y=0;y<64;y+=8) for(let x=((y>>3)%2)*8;x<TLA_W;x+=16) R(x,y,15,7,"#463e38");
  [16,64,96,144].forEach(x=>{ R(x-6,0,12,64,"#2a2420"); R(x-6,0,3,64,"#5a4e44"); R(x-8,0,16,4,"#2a2420"); R(x-8,60,16,4,"#2a2420"); });
  [40,120].forEach(x=>{ R(x-1,22,2,24,"#6a4a2a"); tlaTri(R,x,14-(f?2:0),5,10,"#ff8a2a"); tlaTri(R,x,18,3,6,"#ffd24a"); }); R(76,8,8,3,"#c82333"); R(72,14,16,20,"#c82333"); R(72,14,16,2,"#ffd24a");
  R(0,64,TLA_W,48,"#8a6a3a"); for(let y=64;y<TLA_H;y+=12) R(0,y,TLA_W,1,"#6a4a22"); for(let x=0;x<TLA_W;x+=20) R(x,64,1,48,"#6a4a22"); R(30,72,100,34,"#c8a870"); R(30,72,100,2,"#a88850"); R(30,104,100,2,"#a88850"); R(30,72,2,34,"#a88850"); R(128,72,2,34,"#a88850");
  [[10,84],[146,92]].forEach(([x,y])=>{ R(x,y-14,3,14,"#4a3a2a"); tlaDisc(R,x+1,y+4,6,"#8a3a2a"); });
}
function tlaCynthia(R,f,rg){ /* Sinnoh: wysokogórskie ruiny, Mt. Coronet */
  tlaBands(R,0,58,["#2a3458","#44558a","#7a8cb8","#b0bcd8","#d8def0"]); for(let i=0;i<30;i++) R(Math.round(rg()*158),Math.round(rg()*44)+(f?1:0)*((i%3)?0:1),1,1,"#fff");
  tlaTri(R,40,8,52,50,"#566488"); tlaTri(R,40,8,14,12,"#f0f4ff"); tlaTri(R,124,22,60,36,"#4a5878"); tlaTri(R,124,22,16,10,"#f0f4ff");
  [[14,30],[48,22],[112,28],[146,34]].forEach(([x,h],i)=>{ R(x-4,58-h,9,h,"#b8bcd0"); R(x-4,58-h,2,h,"#e0e4f0"); R(x-6,58-h-2,13,3,"#c8ccdc"); if(i%2) R(x-4,58-h-6,9,4,"#c8ccdc"); });
  R(0,58,TLA_W,54,"#8890a8"); tlaChecker(R,58,14,"#9aa2ba","#8890a8"); for(let i=0;i<20;i++) R(Math.round(rg()*150),62+Math.round(rg()*46),Math.round(2+rg()*4),1,"#f4f6ff");
  tlaDisc(R,80,84,16,"#6a6e90"); tlaDisc(R,80,84,13,"#aab0cc"); tlaGlyph(R,["..#..",".###.","#####",".###.","..#.."],74,79,2,"#6a6e90");
}
function tlaStadium(R,v,f,rg){ /* wielki stadion Ligi: nocne niebo, trybuny, reflektory, murawa */
  const SK = [["#3a1a3a","#7a2a3a","#c4503a","#f09a4a"],["#2a2a5a","#4a3a82","#8a62a8","#c8a0c8"],["#0a0c24","#141a44","#202a62","#344082"]][v], FL = [["#e8892a","#f2c42c"],["#c8c8f0","#ffffff"],["#d6453a","#4a90e0"]][v], GR = [["#3a7a32","#33702c"],["#2a6a62","#245c54"],["#2f7a3a","#2a6e34"]][v];
  tlaBands(R,0,36,SK); if(v===0) tlaDisc(R,120,26,9,"#ffd890"); if(v===1){ tlaDisc(R,40,14,7,"#f4f0ff"); tlaDisc(R,43,12,6,SK[1]); } for(let i=0;i<(v===0?8:30);i++) R(Math.round(rg()*158),Math.round(rg()*18),1,1,(i+f)%4?"#e8e8ff":"#8a8ac0");
  for(let t=0;t<5;t++){ const y = 24+t*7; R(0,y,TLA_W,7,t%2?"#2a2748":"#232040"); R(0,y,TLA_W,1,"#5a5690"); for(let x=1;x<TLA_W-1;x+=3){ if(rg()>.14) R(x,y+1+Math.round(rg()*3),2,3,["#e04a4a","#f2c42c","#4a90e0","#5ad06a","#f0f0f0","#e04a8a"][Math.floor(rg()*6)]); } }
  [10,150].forEach((x,i)=>{ R(x-2,0,4,60,"#3a3e56"); R(x-9,0,18,10,"#262a40"); for(let a=0;a<3;a++) for(let b=0;b<2;b++) R(x-8+a*6,1+b*4,4,3,(f+a+b)%3?"#fff6c0":"#e0d890"); for(let y=10;y<64;y++){ const w = 2+Math.round((y-10)*(i?-1:1)*0.0); R(x+(i?-1:1)*Math.round((y-10)*.5),y,5,1,"rgba(255,246,200,.07)"); } });
  [30,60,100,130].forEach((x,i)=>{ R(x,10,1,16,"#5a5a70"); const w = f?9:7; R(x+1,10,w,3,FL[i%2]); R(x+1,13,w-2,3,FL[i%2]); });
  R(0,59,TLA_W,6,"#14122a"); R(0,59,TLA_W,1,"#f0f0f0"); R(0,60,TLA_W,1,"#4a4678");
  for(let y=65,i=0;y<TLA_H;y+=9,i++) R(0,y,TLA_W,9,i%2?GR[0]:GR[1]); if(v===1) for(let x=-40;x<TLA_W;x+=16) for(let y=65;y<TLA_H;y+=2) R(x+(y-65)/1.5,y,8,1,GR[0]);
  R(0,65,TLA_W,1,"rgba(0,0,0,.22)");
  R(4,70,152,1,"#f0f0f0"); R(4,108,152,1,"rgba(240,240,240,.65)"); R(4,70,1,39,"rgba(240,240,240,.65)"); R(155,70,1,39,"rgba(240,240,240,.65)");
  R(4,80,14,1,"rgba(240,240,240,.6)"); R(4,100,14,1,"rgba(240,240,240,.6)"); R(18,80,1,21,"rgba(240,240,240,.6)");
  R(142,80,14,1,"rgba(240,240,240,.6)"); R(142,100,14,1,"rgba(240,240,240,.6)"); R(142,80,1,21,"rgba(240,240,240,.6)");
  R(80,70,1,39,"#f0f0f0"); for(let a=-14;a<=14;a++){ const w = Math.round(Math.sqrt(196-a*a)); R(80-w,90+a,1,1,"#f0f0f0"); R(80+w,90+a,1,1,"#f0f0f0"); } tlaDisc(R,80,90,2,"#f0f0f0");
  if(v===2){ tlaGlyph(R,TLA_GL.cup,70,50,3,"#ffd24a"); for(let i=0;i<24;i++) R(Math.round(rg()*156),Math.round(rg()*100)+(f?3:0),2,2,["#e04a4a","#f2c42c","#4a90e0","#5ad06a"][i%4]); }
}
/* ===== Liga Johto: trzy nowe areny ===== */
function tlaMisty(R,f,rg){ /* Olivine: arena na wodzie, latarnia i molo */
  tlaBands(R,0,44,["#5ab4ea","#84cdf2","#b4e4f8","#dff5fc"]); [[24,9],[92,6],[134,14]].forEach(([x,y],i)=>{ const o = f&&i%2?1:0; R(x+o,y,18,4,"#fff"); R(x+4+o,y-3,9,3,"#fff"); R(x+2+o,y+4,14,1,"#cfeaf6"); });
  tlaTri(R,20,30,46,16,"#5f9a78"); tlaTri(R,46,34,40,12,"#74ad86");
  R(119,14,14,34,"#f6f4ec"); [20,30,40].forEach(y=>R(119,y,14,4,"#d6453a")); R(116,12,20,3,"#4a5468"); R(120,4,12,8,f?"#fff3a0":"#ffd84a"); R(118,2,16,2,"#4a5468"); tlaTri(R,126,-3,12,5,"#d6453a"); if(f){ R(104,6,14,3,"rgba(255,243,160,.55)"); R(134,6,18,3,"rgba(255,243,160,.55)"); } R(108,46,40,5,"#8a7a62");
  R(0,46,TLA_W,66,"#2f86c8"); R(0,46,TLA_W,2,"#8fd4f4"); for(let i=0;i<46;i++) R(Math.round(rg()*150)+(f?2:0),50+Math.round(rg()*58),4+Math.round(rg()*9),1,i%3?"#5fb4e4":"#a8e0f8");
  [[80,84,44,15],[24,74,17,6],[138,76,16,6],[22,100,15,6],[140,102,15,6]].forEach(([x,y,w,h],i)=>{ const d = f&&i?1:0; for(let q=-h;q<=h;q++){ const k = Math.round(w*Math.sqrt(1-(q*q)/(h*h+1))); R(x-k,y+q+3+d,2*k,1,"#1c5f96"); } for(let q=-h;q<=h;q++){ const k = Math.round(w*Math.sqrt(1-(q*q)/(h*h+1))); R(x-k,y+q+d,2*k,1,q<-h+2?"#fff":"#dfe9f0"); } });
  R(38,84,84,1,"#4a90c8"); tlaDisc(R,80,84,7,"#4a90c8"); tlaDisc(R,80,84,5,"#dfe9f0"); tlaDisc(R,80,84,2,"#e0506a");
}
function tlaGary(R,f,rg){ /* Ecruteak: Dzwonna Wieża i klony o zachodzie */
  tlaBands(R,0,54,["#7a4a8a","#c0647c","#ee9466","#ffcf8a"]); tlaDisc(R,34,30,10,"#fff0bc"); tlaTri(R,130,28,80,28,"#8a5a80"); tlaTri(R,24,34,64,22,"#a06a84");
  for(let i=0;i<5;i++){ const y = 48-i*9, w = 30-i*4; R(80-w/2+3,y-3,w-6,9,"#d8a86a"); R(80-w/2+3,y-3,2,9,"#a87a44"); R(80,y-1,3,5,f?"#ffe89a":"#ffd060"); R(80-w/2-3,y-5,w+6,3,"#8a2f3a"); R(80-w/2-5,y-3,3,1,"#8a2f3a"); R(80+w/2+2,y-3,3,1,"#8a2f3a"); } R(79,0,2,8,"#f2c42c"); R(77,3,6,1,"#f2c42c");
  R(0,54,TLA_W,58,"#b8713a"); R(0,54,TLA_W,2,"#d89a52");
  [[10,60,13],[34,58,9],[126,58,9],[150,60,13]].forEach(([x,y,q],i)=>{ R(x-1,y-6,4,12,"#5a3524"); tlaDisc(R,x,y-13,q,"#b8351f"); tlaDisc(R,x-3,y-16,q-4,"#e4582a"); tlaDisc(R,x+3,y-18,q-7,"#ffa03a"); });
  R(26,66,108,42,"#dcb478"); R(26,66,108,2,"#8a5a34"); R(26,106,108,2,"#8a5a34"); R(26,66,2,42,"#8a5a34"); R(132,66,2,42,"#8a5a34"); for(let y=74;y<106;y+=8) R(28,y,104,1,"#c89c5e"); R(79,68,2,38,"#f8ecd0"); tlaDisc(R,80,87,9,"#f8ecd0"); tlaDisc(R,80,87,7,"#c23b2c"); R(73,86,14,2,"#f8ecd0");
  for(let i=0;i<34;i++) R(Math.round(rg()*156)+(f?1:0),58+Math.round(rg()*52)+(f?1:0),2,2,["#e4582a","#ffa03a","#c23b2c","#ffd060"][i%4]);
}
function tlaHarrison(R,f,rg){ /* Srebrna Konferencja: stadion pod Mt. Silver, znicz Ho-Oh */
  tlaBands(R,0,40,["#101a3c","#1e3066","#3a5596","#7292c8"]); for(let i=0;i<26;i++) R(Math.round(rg()*158),Math.round(rg()*20),1,1,(i+f)%4?"#fff":"#9ab0e0");
  tlaTri(R,80,2,130,36,"#8fa3c4"); tlaTri(R,80,2,44,13,"#fff"); tlaTri(R,28,16,70,22,"#6c81a8"); tlaTri(R,28,16,20,7,"#eef4ff"); tlaTri(R,136,14,76,24,"#6c81a8"); tlaTri(R,136,14,22,8,"#eef4ff");
  for(let t=0;t<4;t++){ const y = 36+t*7; R(0,y,TLA_W,7,t%2?"#4a566e":"#414c63"); R(0,y,TLA_W,1,"#aebcd4"); for(let x=1;x<TLA_W-1;x+=3) if(rg()>.12) R(x,y+1+Math.round(rg()*3),2,3,["#e04a4a","#f2c42c","#4a90e0","#5ad06a","#fff","#c0c8d8"][Math.floor(rg()*6)]); }
  R(68,30,24,34,"#c4cfe0"); R(68,30,3,34,"#f2f6fc"); R(64,28,32,4,"#e4ebf5"); tlaTri(R,80,8-(f?2:0),18,20,"#ff7a2a"); tlaTri(R,80,14,10,14,"#ffd24a"); [[62,16],[98,16]].forEach(([x,y],i)=>{ for(let k=0;k<4;k++) R(i?x-k*2-2:x+k*2,y+k*2-(f?1:0),8,2,["#e4402a","#ff8a2a","#ffd24a","#5ad06a"][k]); });
  [12,148].forEach((x,i)=>{ R(x-1,4,3,60,"#59657e"); R(x-9,2,20,9,"#2c3548"); for(let a=0;a<3;a++) R(x-7+a*6,4,4,5,(f+a)%3?"#fffbe0":"#d8d4a0"); }); [[36,"#c0c8d8"],[124,"#c0c8d8"]].forEach(([x,k])=>{ R(x,18,1,18,"#59657e"); R(x+1,18,f?10:8,8,k); R(x+1,21,f?10:8,2,"#e4402a"); });
  R(0,64,TLA_W,48,"#9aa9c0"); R(0,64,TLA_W,2,"#f2f6fc"); for(let y=70;y<TLA_H;y+=7) R(0,y,TLA_W,3,"#8fa0b9"); R(20,68,120,42,"#2e7a56"); for(let y=68;y<110;y+=8) R(20,y,120,4,"#35875f"); R(20,68,120,1,"#fff"); R(20,109,120,1,"#fff"); R(20,68,1,42,"#fff"); R(139,68,1,42,"#fff"); R(80,68,1,42,"#fff"); tlaDisc(R,80,88,11,"#fff"); tlaDisc(R,80,88,10,"#35875f"); tlaTri(R,80,81,10,11,"#e4ebf5"); R(77,92,7,2,"#e4ebf5");
}
const TLA_SC = {"fire-0":tlaKiawe,"fire-1":tlaFlannery,"elec-2":tlaSurge,"dark-0":tlaJessie,"dark-1":tlaJames,"dark-2":tlaSabrina,"dragon-0":tlaIris,"dragon-1":tlaClair,"dragon-2":tlaLance,
  "league-0":(R,f,rg)=>tlaStadium(R,0,f,rg),"league-1":(R,f,rg)=>tlaStadium(R,1,f,rg),"league-2":(R,f,rg)=>tlaStadium(R,2,f,rg),"league-3":tlaMisty,"league-4":tlaGary,"league-5":tlaHarrison,"league-6":tlaBruno};
/* tlaBruno (dojo) i tlaCynthia (ruiny) zachowane w kodzie, nieużywane (wpisy usunięte z TLA_SC na prośbę: cała Liga na stadionie) */
function tlaWater(R,v,f,rg){ /* Sala Fali: błękitna zatoka, kryształy lodu i pomost */
  const P = [["#123c6c","#1c5a98","#2c82c8","#5cb4e8"],["#0e3058","#1a4e84","#2c7ab8","#68c0f0"],["#0a1a38","#143060","#245290","#4884c8"]][v];
  tlaBands(R,0,56,P);
  for(let i=0;i<22;i++){ const x = Math.round(rg()*156), y = 4+Math.round(rg()*28)+(f&&i%2?1:0); R(x,y,1+i%2,1,v===2?"#d8f4ff":"#fff4c0"); }
  [[14,24,18],[46,34,14],[118,28,16],[144,20,20]].forEach(([x,y,w])=>{ tlaTri(R,x,y,w/2,56-y,v===2?"#4a82b4":"#1a4264"); tlaTri(R,x-2,y+4,Math.max(2,w/2-4),52-y,v===2?"#92d4f8":"#3274a4"); });
  R(0,56,TLA_W,56,"#125294"); R(0,56,TLA_W,2,"#8cd8f8");
  for(let i=0;i<44;i++) R(Math.round(rg()*152)+(f?2:0),58+Math.round(rg()*50),4+Math.round(rg()*8),1,i%3?"#3c98dc":"#a8e4ff");
  tlaChecker(R,68,12,"#2a5e8c","#234e78"); tlaArenaLines(R,68,"rgba(180,235,255,.22)");
  if(v===2){ tlaGlyph(R,["...#...","..###..",".#####.","#######","#######",".#####.","..###.."],66,8,4,"rgba(210,245,255,.8)"); }
}
function tlaGrass(R,v,f,rg){ /* Sala Liścia: szklarnia, korony drzew i słoneczna polana */
  const P = [["#1c4e32","#2c7442","#4ea458","#8ad072"],["#143e2a","#24643c","#449450","#7ec868"],["#102e24","#1c5034","#307846","#5cb05c"]][v];
  tlaBands(R,0,58,P);
  for(let x=0;x<TLA_W;x+=24){ R(x,0,2,58,"rgba(255,255,255,.12)"); }
  [[10,16,22],[40,22,18],[120,18,22],[148,14,20]].forEach(([x,y,r])=>{ tlaDisc(R,x,y,r,"#144224"); tlaDisc(R,x-2,y-2,Math.max(4,r-5),"#2a7838"); tlaDisc(R,x+3,y-4,Math.max(3,r-9),"#5eb84c"); });
  if(v===2){ tlaDisc(R,80,20,14,"rgba(255,246,180,.28)"); tlaGlyph(R,["..#####",".######","###.###","##.##..",".###...",".#.....","#......"],68,12,3,"#d8ff9a"); }
  tlaChecker(R,58,12,"#2e6e36","#265c2c"); tlaArenaLines(R,58,"rgba(220,255,180,.20)");
  for(let i=0;i<24;i++){ const x = Math.round(rg()*152)+2, y = 62+Math.round(rg()*46)+(f&&i%3===0?1:0); R(x,y,2,2,i%3?"#f48fb1":"#ffe066"); }
}
function tlaPsychic(R,v,f,rg){ /* Sala Umysłu: obserwatorium, planety i fioletowa posadzka */
  const P = [["#1c0c3c","#301460","#4e2288","#7840b8"],["#140a34","#241254","#3e1e7a","#6834a8"],["#0c0824","#180e44","#2e1c6c","#523298"]][v];
  tlaBands(R,0,58,P);
  for(let i=0;i<44;i++) R(Math.round(rg()*158),Math.round(rg()*52),1,1,(i+f)%3?"#f0e8ff":"#d8a0ff");
  tlaDisc(R,80,24,14,"#c094ff"); tlaDisc(R,80,24,10,v===2?"#fff0ff":"#8a58e0");
  for(let x=56;x<105;x++) R(x,24+Math.round(Math.sin((x-80)/12)*4),2,1,"rgba(255,240,255,.75)");
  if(v===2) tlaGlyph(R,TLA_GL.eye,70,21,2,"#3a146c");
  tlaChecker(R,58,12,"#321c5a","#281648"); tlaArenaLines(R,58,"rgba(235,190,255,.22)");
  [[24,80],[136,80],[80,96]].forEach(([x,y],i)=>{ tlaDisc(R,x,y,7,(i+f)%2?"#c084fc":"#a855f7"); tlaDisc(R,x,y,3,"#fdf4ff"); });
}
function tlaFighting(R,v,f,rg){ /* Sala Skały: kanion, filary i kamienna arena */
  const P = [["#3a1e10","#5e3018","#8a4a24","#c4763a"],["#2e160c","#4e2614","#7a3c1c","#b0642c"],["#1e100c","#3a1c12","#622e18","#924a24"]][v];
  tlaBands(R,0,58,P);
  [[0,20,44],[26,32,28],[118,24,42],[142,36,24]].forEach(([x,y,w])=>{ tlaTri(R,x+w/2,y,w/2,58-y,"#2a1810"); tlaTri(R,x+w/2+2,y+6,Math.max(2,w/2-6),52-y,"#442618"); });
  [18,142].forEach(x=>{ R(x-6,22,12,38,"#5c4636"); R(x-6,22,3,38,"#846850"); R(x-8,20,16,4,"#3c2c22"); });
  if(v===2) for(let i=0;i<14;i++) R(Math.round(rg()*152)+4,6+Math.round(rg()*40)+(f?1:0),2,2,"#ffd2a0");
  tlaChecker(R,58,12,"#6c4e38","#5c422e"); tlaArenaLines(R,58,"rgba(255,210,160,.20)");
  R(28,74,104,26,"rgba(0,0,0,.12)");
}
function tlaDraw(k,v,f){
  const c = document.createElement("canvas"); c.width = TLA_W; c.height = TLA_H; const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  const R = (a,b,w,h,col)=>{ if(w<=0||h<=0) return; x.fillStyle = col; x.fillRect(Math.round(a),Math.round(b),Math.round(w),Math.round(h)); };
  const rg = tlaRng(97+v*13+k.length*7);
  const sc = TLA_SC[k+"-"+v]; if(sc) sc(R,f,rg); else ({fire:tlaFire,elec:tlaElec,dark:tlaDark,dragon:tlaDragon,water:tlaWater,grass:tlaGrass,psychic:tlaPsychic,fighting:tlaFighting,league:tlaLeague})[k](R,v,f,rg);
  { const d = x.getImageData(0,TLA_H-6,TLA_W,6).data, s = [0,0,0]; for(let i=0;i<d.length;i+=4) for(let j=0;j<3;j++) s[j]+=d[i+j]; TLA_BOT = "#"+s.map(v=>Math.round(v*4/d.length).toString(16).padStart(2,"0")).join(""); } /* średni kolor podłogi: przedłużenie sceny na pionowym ekranie */
  return c.toDataURL("image/png");
}
/* Szeroki ekran: jedna scena pośrodku (bez drugiego słońca i wulkanu). Boki = krótkie lustrzane odbicie od krawędzi aż do najspokojniejszego
   pasa krajobrazu (niebo, woda, trybuny, ziemia), a dalej ten pas tam i z powrotem. Sąsiednie kolumny zawsze pochodzą ze sceny, więc nie ma szwów. */
const TLA_MQ = "@media (orientation:landscape),(min-width:700px)", TLA_PANO = 1120;
const TLA_KOL = {};
function tlaKolumny(id, px){ /* kolejność kolumn sceny dla całej panoramy */
  if(TLA_KOL[id]) return TLA_KOL[id];
  const W = TLA_W, H = TLA_H, rozn = (a,b)=>{ let q = 0; for(let y=0;y<H;y+=2){ const i = (y*W+a)*4, k = (y*W+b)*4; q += Math.abs(px[i]-px[k])+Math.abs(px[i+1]-px[k+1])+Math.abs(px[i+2]-px[k+2]); } return q/(H/2); };
  /* spokojny pas w skrajnych 40 kolumnach: im równiejszy i szerszy, tym lepiej; główne motywy (słońce, wulkan, puchar) leżą bliżej środka */
  const ocena = (a,n)=>{ let q = 0, m = 0; for(let x=a;x<a+n;x++){ const r = rozn(x,a+(n>>1)); q += r; m = Math.max(m,r); } return q/n+m*.5-n*.9; };
  let L = [0,8], P = [W-8,8], bl = 1e9, bp = 1e9; for(const n of [8,12,16,20,24]) for(let c=0;c+n<=40;c++){ const l = ocena(c,n)+c*.6, r = ocena(W-c-n,n)+c*.6; if(l<bl){ bl = l; L = [c,n]; } if(r<bp){ bp = r; P = [W-c-n,n]; } }
  const bok = (TLA_PANO-W)/2, rg = tlaRng(id.length*31+id.charCodeAt(id.length-1)); /* w pasie zawracamy w losowych miejscach, żeby nie było widać powtórek */
  const idz = (start,krok,a,b)=>{ const o = []; let x = start, d = krok, cel = d>0 ? b : a; while(o.length<bok){ o.push(x); if((d>0&&x>=cel)||(d<0&&x<=cel)){ d = -d; const pol = (a+b)>>1; cel = d>0 ? pol+Math.floor(rg()*(b-pol+1)) : a+Math.floor(rg()*(pol-a+1)); if((d>0&&cel<=x)||(d<0&&cel>=x)) cel = d>0 ? b : a; if(x===cel) d = 0; if(!d) d = x>=b ? -1 : 1; } x = Math.max(Math.min(a,start),Math.min(Math.max(b,start),x+d)); } return o; };
  const lewo = idz(0,1,L[0],L[0]+L[1]-1).reverse(), prawo = idz(W-1,-1,P[0],P[0]+P[1]-1);
  return TLA_KOL[id] = lewo.concat(Array.from({length:W},(_,x)=>x), prawo); }
function tlaWide(k,v,f){ return new Promise(ok=>{ const im = new Image(), done = u=>ok(u); im.onerror = ()=>done(im.src); im.onload = ()=>{ try{
  const s = document.createElement("canvas"); s.width = TLA_W; s.height = TLA_H; const sx = s.getContext("2d",{willReadFrequently:true}); sx.drawImage(im,0,0);
  const kol = tlaKolumny(k+"-"+v, sx.getImageData(0,0,TLA_W,TLA_H).data), c = document.createElement("canvas"); c.width = TLA_PANO; c.height = TLA_H; const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  kol.forEach((q,i)=>x.drawImage(s,q,0,1,TLA_H,i,0,1,TLA_H)); done(c.toDataURL("image/png")); }catch(e){ done(im.src); } }; im.src = tlaDraw(k,v,f); }); }
function campTlaId(stepId){ const m = TLA_MAP[stepId]; return m ? m[0]+"-"+m[1] : ""; }
function campTlaCss(){
  let st = document.getElementById("campTlaCss");
  if(!st){ st = document.createElement("style"); st.id = "campTlaCss"; document.head.appendChild(st);
    st.textContent = `.gb-board.has-tla{isolation:isolate}
.camp-tla{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden;border-radius:14px;background:var(--bg)}
.camp-tla i{position:absolute;inset:0;background-size:100% auto;background-position:center bottom;background-repeat:no-repeat;image-rendering:pixelated}
.camp-tla i.t1{opacity:0}
:root[data-theme="dark"] .camp-tla{filter:brightness(.8)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .camp-tla{filter:brightness(.8)}}
.camp-tla::after{content:"";position:absolute;inset:0;background:linear-gradient(color-mix(in srgb,var(--bg) 10%,transparent),color-mix(in srgb,var(--bg) 18%,transparent) 55%,color-mix(in srgb,var(--bg) 26%,transparent))}
.has-tla .gb-side{background:none!important;border-color:color-mix(in srgb,var(--tint) 60%,transparent)}
.has-tla .gb-side>:first-child,.has-tla .gb-side>:last-child,.has-tla .gb-stadz .gb-stad0{background:color-mix(in srgb,var(--surface) 82%,transparent)!important;border-radius:10px!important;padding:4px 6px!important}
:root[data-theme="dark"] .camp-tla::after{background:color-mix(in srgb,var(--bg) 62%,transparent)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .camp-tla::after{background:color-mix(in srgb,var(--bg) 62%,transparent)}}
.has-tla>.gb-ohand,.has-tla>.gpreport .lnk,.has-tla>.gb-last{background:color-mix(in srgb,var(--surface) 90%,transparent);border-radius:10px;padding-left:8px;padding-right:8px}
@media (prefers-reduced-motion:no-preference){.camp-tla i.t1{animation:tlaflip 1.2s steps(1,end) infinite}@keyframes tlaflip{0%{opacity:0}50%{opacity:1}}}`; }
  return st;
}
function campTlaEnsure(id){
  const st = campTlaCss(); if(TLA_CACHE[id]) return;
  const [k,v] = id.split("-"); TLA_CACHE[id] = 1;
  const u0 = tlaDraw(k,+v,0), bot = TLA_BOT, u1 = tlaDraw(k,+v,1);
  tlaWide(k,+v,0).then(w0=>tlaWide(k,+v,1).then(w1=>{ st.textContent += `\n${TLA_MQ}{.gb-board.has-tla .camp-tla[data-tla="${id}"] .t0{background-image:url(${w0})}.gb-board.has-tla .camp-tla[data-tla="${id}"] .t1{background-image:url(${w1})}}`; }));
  st.textContent += `\n.camp-tla[data-tla="${id}"]{background:repeating-linear-gradient(transparent 0 26px,rgba(0,0,0,.09) 26px 52px),${bot}}.camp-tla[data-tla="${id}"] .t0{background-image:url(${u0})}.camp-tla[data-tla="${id}"] .t1{background-image:url(${u1})}`;
}
/* rewersy kart rywala w Przygodzie: kolor trenera i znak jego Sali albo Ligi (tylko widok; Twoje karty bez zmian) */
const TLA_RW = {fire:'<path d="M32 26c4 9 12 13 12 23a12 12 0 0 1-24 0c0-6 4-9 6-14 2 3 3 5 3 7 3-4 4-9 3-16z"/>',elec:'<path d="M36 24 20 48h11l-4 18 17-25H33z"/>',dark:'<path d="M38 26a20 20 0 1 0 8 27 15 15 0 0 1-8-27z"/>',dragon:'<path d="M16 28l9 9 7-13 7 13 9-9-4 26-12 9-12-9z"/>',water:'<path d="M32 24c8 12 14 18 14 27a14 14 0 0 1-28 0c0-9 6-15 14-27z"/>',grass:'<path d="M46 25c-16 0-28 9-28 24 0 2 0 4 1 6l6-6c6-6 13-11 21-14-6 5-11 10-15 17 2 1 4 1 6 1 15 0 24-12 24-28z"/>',psychic:'<path d="M32 24l4 10 11 1-8 7 3 11-10-6-10 6 3-11-8-7 11-1z"/>',fighting:'<polygon points="18,36 32,24 46,36 43,56 21,56"/>',league:'<path d="M20 28h24v10a12 12 0 0 1-24 0zM30 50h4v8h7v5H23v-5h7z"/><path d="M20 31h-6c0 8 3 11 8 12M44 31h6c0 8-3 11-8 12" fill="none" stroke="#fff" stroke-width="3"/>',woda:'<path d="M32 24c8 12 14 18 14 27a14 14 0 0 1-28 0c0-9 6-15 14-27z"/>',lisc:'<path d="M32 22c4 8 12 6 14 8-2 6-2 10 2 13-6 1-10 4-12 9l-2-1v13h-4V51l-2 1c-2-5-6-8-12-9 4-3 4-7 2-13 2-2 10 0 14-8z"/>',znicz:'<path d="M32 22c2 9 12 12 12 22a12 12 0 0 1-24 0c0-10 10-13 12-22zM24 58h16v4H24z"/>'}, TLA_RWC = {};
function campRewers(){ const c = typeof GP!=="undefined" && !GP.pvp && GP.camp, st = c && c.step; if(!st) return "";
  if(TLA_RWC[st.id]) return TLA_RWC[st.id]; const z = {"johto-1":"woda","johto-2":"lisc","johto-3":"znicz"}[st.id] || String(st.id).split("-")[0], k = /^#[0-9a-f]{6}$/i.test(st.bg||"") ? st.bg : "#39424f", n = +String(st.id).split("-")[1]||1;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 89.400" preserveAspectRatio="none"><rect width="64" height="89.400" fill="#f4f1e6"/><rect x="3" y="3" width="58" height="83.400" rx="4" fill="${k}"/><path d="M3 45 61 12v66L3 ${86}z" fill="#000" fill-opacity=".16"/>${n===3?'<rect x="6" y="6" width="52" height="77.400" rx="3" fill="none" stroke="#ffd24a" stroke-width="2"/>':""}<circle cx="32" cy="44.700" r="23" fill="#000" fill-opacity=".22"/><circle cx="32" cy="44.700" r="23" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2"/><g fill="#fff">${TLA_RW[z]||TLA_RW.league}</g></svg>`;
  return TLA_RWC[st.id] = `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g,"%27").replace(/\(/g,"%28").replace(/\)/g,"%29")}") center/100% 100% no-repeat`; }
const campRewersAttr = ()=>{ const r = campRewers(); return r ? ` data-rewers style="--backop:${esc(r)}"` : ""; };
/* kontrakt: zwraca {cls, layer} dla planszy walki kampanii; poza kampanią puste */
function campTlaBoard(){
  const pv = (typeof GP!=="undefined") && GP.pvp, c = !pv && (typeof GP!=="undefined") && GP.camp; if(!pv && (!c || !c.step)) return {cls:"", layer:""};
  const id = pv ? ({"1":"league-6","2":"league-3","3":"elec-2","4":"league-2"})[String(pv.rid)] : campTlaId(c.step.id); /* Multiplayer: Pewter, Cerulean, Vermilion, Indigo */ if(!id) return {cls:"", layer:""};
  const [k, v] = id.split("-");
  const isBoss = +v%3 === 2;
  campTlaEnsure(id);
  return {
    cls:` has-tla camp-arena-${k} camp-stage-${v%3}${isBoss?" is-boss":""}`,
    layer:`<div class="camp-tla" id="campTla" data-tla="${id}" data-arena="${k}" data-stage="${v%3}" aria-hidden="true"><i class="t0"></i><i class="t1"></i><span class="camp-tla-fx"></span></div>`
  };
}

let _campPopTmr = 0;
function campReactHide(){
  if(_campPopTmr){ clearTimeout(_campPopTmr); _campPopTmr = 0; }
  if(typeof document === "undefined") return;
  const el = document.getElementById("campReactPop");
  if(el) el.remove();
}
function campReactShow(step, cleanTitle, arenaKey, isBoss, key, text){
  if(typeof document === "undefined" || !text) return;
  const cur = document.getElementById("campReactPop");
  if(cur && cur.dataset.key === key) return;
  campReactHide();
  const el = document.createElement("div");
  el.id = "campReactPop";
  el.className = "camp-react-pop" + (isBoss ? " is-boss" : "");
  el.dataset.key = key;
  if(arenaKey) el.dataset.arena = arenaKey;
  el.setAttribute("role", "status");
  el.setAttribute("aria-live", "polite");
  el.innerHTML = `<img class="camp-react-av" src="img/trainers/${esc(step.id)}.webp" alt="" onerror="this.style.display='none'">` +
    `<div class="camp-react-body"><strong class="camp-react-who">${esc(cleanTitle)}</strong><div class="camp-react-txt">„${esc(text)}”</div></div>`;
  document.body.appendChild(el);
  _campPopTmr = setTimeout(()=>{
    el.classList.add("is-out");
    _campPopTmr = setTimeout(()=>{ if(el.parentNode) el.remove(); _campPopTmr = 0; }, 260);
  }, 2800);
}

/* @if !przygoda2 */
function campBannerHtml(G){
  if(!GP.camp || !G){ campReactHide(); return ""; }
  const c = GP.camp, {grp, step, stepIdx} = c, r = step.react || {};
  const gLore = campGroupLore(grp.id);
  const sLore = campStepLore(step.id);
  const typeAttr = gLore ? ` data-type="${esc(gLore.type)}"` : "";
  const totalSteps = Array.isArray(grp.steps) && grp.steps.length ? grp.steps.length : 3;
  const isBoss = stepIdx === totalSteps - 1;
  const isLeague = grp.id === "indigo" || grp.id === "league" || grp.id === "johto";
  const arenaKey = TLA_MAP[step.id] ? TLA_MAP[step.id][0] : (isLeague ? "league" : grp.id);
  const arenaAttr = arenaKey ? ` data-arena="${esc(arenaKey)}"` : "";
  const bossCls = isBoss ? " is-boss" : "";
  const cleanTitle = String(step.title || "").replace(/^👑\s*/, "");
  const avHtml = `<img class="camp-bar-av" src="img/trainers/${esc(step.id)}.webp" alt="" loading="lazy" onerror="this.style.display='none'">`;
  const bossIco = typeof uiIcon === "function" ? uiIcon(isLeague ? "trophy" : "star", 12) : "";
  const stageBadge = isBoss
    ? `<span class="camp-stage-badge is-boss">${bossIco}<span>${isLeague ? "MISTRZ LIGI" : "LIDER SALI"}</span></span>`
    : `<span class="camp-stage-badge">Walka ${stepIdx + 1}/${totalSteps}</span>`;
  if(G.over && !c.recorded){
    c.recorded = true;
    if(G.over.w === 0){
      campWin(c);
    }
  }
  if(G.over){
    campReactHide();
    if(!gbEndReady(G)) return "";
    if(c.nowaOdznaka){ c.nowaOdznaka = false; setTimeout(()=>campBadgeFx(c.grp, c.diff==="pro"),350); }
    const win = G.over.w === 0;
    const msg = win
      ? (isBoss ? `Zwycięstwo! Zdobywasz: ${grp.icon} ${esc(grp.badge)}!` : `Wygrana z ${esc(cleanTitle)}! Kolejna walka odblokowana!`)
      : `Porażka z ${esc(cleanTitle)} — nic nie tracisz, spróbuj ponownie!`;
    const quote = win ? ((sLore && sLore.post) || r.win || "Świetna walka!") : (r.lose || "Spróbuj jeszcze raz!");
    const rankLine = win ? ` · Ranga: ${esc(campProgressStats().rank.title)}` : "";
    return `<div id="campBar" class="camp-bar ${win?"is-win":"is-lose"}${bossCls}"${typeAttr}${arenaAttr}>
      <div class="camp-bar-who">${avHtml}<div class="camp-bar-copy"><div class="camp-bar-head"><strong>${msg}</strong>${stageBadge}</div><small class="camp-bar-meta">${esc(grp.name)}${rankLine}</small><div class="camp-dlg ${win?"is-win":"is-lose"}">„${esc(quote)}”</div></div></div>
      <div class="camp-bar-act">
        ${win?"":`<button type="button" class="btn" onclick="campStartStep('${esc(grp.id)}',${stepIdx})">↻ Powtórz walkę</button>`}
        <button type="button" class="btn camp-win-btn" id="campBack" onclick="campBackToMap()">🗺️ Powrót do mapy</button>
      </div>
    </div>`;
  }
  const mePz = G.P[0].taken||0, opPz = G.P[1].taken||0, T = G.T||0;
  const baseLine = (sLore && sLore.pre) || step.quote;
  if(mePz > c.lastMePz){
    c.line = campPickLine(r.ko, mePz + T) || baseLine;
    c.lastMePz = mePz; c.lastT = T; c.popPending = true;
  } else if(opPz > c.lastOpPz){
    c.line = campPickLine(r.behind, opPz + T) || baseLine;
    c.lastOpPz = opPz; c.lastT = T; c.popPending = true;
  } else if(T > c.lastT && T >= 3){
    const prevLine = c.line;
    if(opPz > mePz) c.line = campPickLine(r.behind, T) || baseLine;
    else if(G.P[1].act && G.P[1].act.dmg > 0) c.line = campPickLine(r.hit, T) || baseLine;
    c.lastT = T;
    if(c.line && c.line !== prevLine) c.popPending = true;
  } else if(c.popShownT == null){
    c.popPending = true;
  }
  const popTxt = c.line || baseLine;
  if(G.cur === 1){
    if(c.popPending && c.popShownT !== T && popTxt){
      c.popPending = false;
      c.popShownT = T;
      campReactShow(step, cleanTitle, arenaKey, isBoss, `${step.id}:${T}:${popTxt}`, popTxt);
    }
  } else {
    campReactHide();
  }
  return `<div id="campBar" class="camp-bar is-compact${bossCls}"${typeAttr}${arenaAttr}>
    <div class="camp-bar-who">${avHtml}<div class="camp-bar-head"><strong>${grp.icon} ${esc(cleanTitle)}</strong>${stageBadge}<small class="camp-bar-meta">${esc(grp.name)}</small></div></div>
    <div class="camp-bar-act"><button type="button" class="btn" onclick="campReactHide();GP.camp=null;GP.G=null;GYM.tab='camp';renderGym()">← Mapa</button></div>
  </div>`;
}
/* @endif */
/* zdobycie odznaki albo pucharu: scena na cały ekran (raz, przy pierwszym zdobyciu na danym poziomie); dotknięcie zamyka */
function campBadgeFx(grp, star){ try{
  document.querySelectorAll(".camp-bfx").forEach(e=>e.remove()); const red = matchMedia("(prefers-reduced-motion:reduce)").matches, C = ["#ffd52e","#2f7de1","#e4402a","#2f9e5b","#fff","#a855f7"], liga = !!campLigi().find(l=>l.id===grp.id), id = grp===CAMP.data.league ? "league" : grp.id;
  const e = document.createElement("div"); e.className = "camp-bfx"+(red?" red":"")+(star?" ma-gw":""); e.setAttribute("role","status");
  e.innerHTML = `<i class="pr" aria-hidden="true"></i>${red?"":`<span class="kf" aria-hidden="true">${Array.from({length:36},(_,i)=>`<i style="--x:${(i*47)%100}vw;--c:${C[i%6]};--d:${(i*83)%900}ms;--t:${1700+(i*131)%1100}ms;--r:${(i*97)%720-360}deg"></i>`).join("")}</span>`}
    <div class="od"><i class="bl" aria-hidden="true"></i>${campBadgeSvg(id,true,false)}${star?`<svg class="gw" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.500l3.300 6.700 7.400 1.100-5.400 5.200 1.300 7.400-6.600-3.500-6.600 3.500 1.300-7.400L1.300 9.300l7.400-1.100z" fill="#ffd52e" stroke="#5c3b00" stroke-width="1.600" stroke-linejoin="round"/></svg>`:""}</div>
    <strong>${liga?"Zdobywasz puchar!":"Zdobywasz odznakę!"}</strong><b>${esc(grp.badge)}</b>${star?`<em>Z gwiazdką za Wyzwanie</em>`:""}<small>Dotknij, aby zamknąć</small>`;
  const off = ()=>{ if(!e.isConnected||e.classList.contains("out")) return; e.classList.add("out"); setTimeout(()=>e.remove(),260); };
  e.addEventListener("click",off); document.body.append(e); setTimeout(off, red?3200:5200); }catch(x){} }
/* wyzerowanie postępu: tylko wybrany poziom (Junior albo Wyzwanie), wybrana Liga albo cała Przygoda */
function campResetDlg(){ const old = document.getElementById("campResetDlg"); if(old) old.remove(); if(!CAMP.data) return;
  const n = g=>g.steps.filter(st=>campDone(st.id)).length, all = CAMP.data.gyms.concat(campLigi()), ile = all.reduce((a,g)=>a+n(g),0), ligi = campLigi().filter(l=>n(l)>0);
  const dl = document.createElement("dialog"); dl.id = "campResetDlg"; dl.className = "gprepdlg"; dl.setAttribute("aria-labelledby","campResetT");
  dl.innerHTML = `<form class="gprepf" method="dialog"><b id="campResetT">Wyzerować postęp?</b><p class="hint">Poziom: <b>${CAMP_TRYB[CAMP.diff==="pro"?"pro":"junior"]}</b>. Drugi poziom zostaje bez zmian.</p>
    <div class="camp-rst">${ligi.map(l=>`<button type="button" class="btn" data-camprst="${esc(l.id)}">${l.icon} ${esc(l.name)} (${n(l)}/${l.steps.length})</button>`).join("")}<button type="button" class="btn danger" data-camprst="*">Cała Przygoda (${ile}/${all.reduce((a,g)=>a+g.steps.length,0)})</button></div>
    <div class="gprepb"><button class="btn" value="x">Anuluj</button></div></form>`;
  document.body.append(dl); dl.addEventListener("close",()=>dl.remove());
  dl.addEventListener("click",e=>{ if(e.target===dl){ dl.close(); return; } const b = e.target.closest && e.target.closest("[data-camprst]"); if(!b) return; const w = b.dataset.camprst;
    if(!b.classList.contains("pewny")){ dl.querySelectorAll(".pewny").forEach(x=>{ x.classList.remove("pewny"); x.textContent = x.dataset.txt; }); b.dataset.txt = b.textContent; b.classList.add("pewny"); b.textContent = "Na pewno? Dotknij jeszcze raz"; return; }
    all.filter(g=>w==="*"||g.id===w).forEach(g=>g.steps.forEach(st=>{ delete CAMP.save.done[campKey(st.id)]; })); campPersist(true); dl.close(); CAMP.view = null; renderGym(); toast(w==="*" ? "Przygoda zaczyna się od nowa." : "Postęp Ligi wyzerowany."); });
  try{ dl.showModal(); }catch(e){ dl.setAttribute("open",""); } }
/* „Ma kartę bossa”: miniatura i nazwa pod rywalem; dotknięcie pokazuje kartę */
function campBossChip(st, unlocked){
  if(!BOSSK.dane){ if(!BOSSK.czeka){ BOSSK.czeka = campBossDane().then(d=>{ if(d && GYM.tab==="camp" && !GP.G) renderGym(); }); } return ""; }
  const w = campBossWpis(st.id); if(!w || !unlocked) return ""; const z = (BOSSK.dane.stadiums||[]).find(x=>x.step===st.id), as = CAMP.diff==="pro" && (BOSSK.dane.aces||[]).find(x=>x.step===st.id);
  const b = (art,k,co,n)=>`<button type="button" class="camp-bossb" onclick="campBossPokaz('${esc(st.id)}',${k})"><i style="background-image:url(${esc(art)})" aria-hidden="true"></i><span><small>${co}</small><b>${esc(n)}</b></span></button>`;
  return `<div class="camp-bossr">${b(CAMP.diff==="pro" ? w.artPro : w.art,0,"Karta bossa",w.n)}${z?b(CAMP.diff==="pro" && z.artPro ? z.artPro : z.art,1,"Stadion bossa",z.card.n):""}${as?b(as.art,2,"ACE SPEC bossa",as.n):""}</div>`;
}
/* talia startowa od 4. Sali wygrywa rzadko (pomiar), więc podpowiadamy zmianę; niczego nie blokujemy */
function campTaliaRada(){
  if(!/^ba24-/.test(CAMP.deck||"")) return ""; const wygrane = CAMP.data.gyms.filter(g=>campBadgeWon(g)).length, i = CAMP.view ? CAMP.data.gyms.findIndex(g=>g.id===CAMP.view) : -1;
  if(!(wygrane>=3 || i>=3 || (CAMP.view && i<0))) return "";
  return `<p class="camp-rada" role="note">Ta talia jest na początek podróży. Wypróbuj gotową talię z listy albo zbuduj własną.</p>`;
}
function gymCampHtml(){
  if(!CAMP.data && !CAMP.err){ campEnsure(); return `<section class="dksec camp"><p class="loading">Wczytuję Kampanię…</p></section>`; }
  if(CAMP.err) return `<section class="dksec camp"><p>${esc(CAMP.err)}</p><button class="btn" onclick="CAMP.err='';campEnsure()">Spróbuj ponownie</button></section>`;
  const my = Object.values(DECKS).sort((a,b)=>(b.updated||0)-(a.updated||0));
  if(!CAMP.deck) CAMP.deck = my.length ? "my:"+my[0].id : "ba24-armarouge";
  const dOpts = [
    ...my.map(d=>`<option value="my:${esc(d.id)}"${CAMP.deck==="my:"+d.id?" selected":""}>Moja: ${esc(d.name)}</option>`),
    `<option value="ba24-armarouge"${CAMP.deck==="ba24-armarouge"?" selected":""}>Startowa: Armarouge ex (BA)</option>`,
    `<option value="ba24-pikachu"${CAMP.deck==="ba24-pikachu"?" selected":""}>Startowa: Pikachu ex (BA)</option>`,
    ...TDECKS.map((d,i)=>`<option value="td${i}"${CAMP.deck==="td"+i?" selected":""}>Meta: ${esc(d.name)}</option>`)
  ].join("");
  const stats = campProgressStats();
  const nBadges = stats.badges;
  const icoLock = typeof uiIcon==="function" ? uiIcon("lock") : "🔒";
  const icoCheck = typeof uiIcon==="function" ? uiIcon("check") : "✓";
  const icoHint = typeof uiIcon==="function" ? uiIcon("hint") : "💡";

  // Widok konkretnej Sali lub Ligi
  if(CAMP.view){
    const grp = campGrp(CAMP.view);
    if(grp){
      const gLore = campGroupLore(grp.id);
      const gType = gLore ? gLore.type : "league";
      const rows = grp.steps.map((st, idx)=>{
        const done = campDone(st.id);
        const unlocked = idx===0 || campDone(grp.steps[idx-1].id);
        const lvl = lvlNorm(CAMP.diff==="pro" ? st.lvlPro : st.lvlJunior, "kampania "+st.id);
        const sLore = campStepLore(st.id);
        const quote = done ? ((sLore && sLore.post) || (st.react && st.react.win) || st.quote) : ((sLore && sLore.pre) || st.quote);
        const statusCls = done ? "st-won" : (unlocked ? "st-open" : "st-lock");
        const statusTxt = done ? `${icoCheck} Pokonany` : (unlocked ? "Odblokowana" : `${icoLock} Zablokowana`);
        const tipHtml = sLore && sLore.tip ? `<details class="camp-tip"><summary><span class="camp-tip-lbl">${icoHint} Podpowiedź trenera</span></summary><div class="camp-tip-body">${esc(sLore.tip)}</div></details>` : "";
        return `<article class="camp-step${done?" is-won":""}${!unlocked?" is-locked":""}" data-type="${esc(gType)}" data-step="${esc(st.id)}">
          <div class="camp-step-top">
            <div class="camp-step-who">
              ${campAvatarHtml(st,44)}
              <div class="camp-step-info">
                <div class="camp-step-name">
                  <strong>${idx+1}. ${esc(st.title)}</strong>
                  <span class="camp-step-lvl" title="Poziom rywala (bot)">(${botLvlName(lvl)})</span>
                  <span class="camp-status ${statusCls}">${statusTxt}</span>
                </div>
                <div class="camp-dlg${done?" is-win":""}">„${esc(quote)}”</div>
                ${st.arch?`<div class="camp-step-arch">🎴 ${esc(st.arch)}</div>`:""}
                ${campBossChip(st, unlocked)}
/* @if przygoda2 */
                ${unlocked&&pg2Stat(st.id).t?`<small class="pg2-st">${esc(pg2Fmt(pg2Stat(st.id)))}</small>`:""}
/* @endif */
              </div>
            </div>
            <button type="button" class="btn pg2-btn${unlocked&&!done?" camp-fight":""}" ${unlocked?"":"disabled"} onclick="campStartStep('${esc(grp.id)}',${idx})">${!unlocked?`${icoLock} Zablokowana`:done?'↻ Rewanż':'⚔ Walcz!'}</button>
          </div>
          ${tipHtml}
        </article>`;
      }).join("");
      return `<section class="dksec camp">
        <div class="camp-sala-head" data-type="${esc(gType)}">
          <h3><span>${grp.icon} ${esc(grp.name)} — ${esc(grp.badge)}</span>${gLore?`<span class="camp-type-tag">${esc(gLore.typeLabel)}</span>`:""}</h3>
          <button type="button" class="btn" id="campBackSala" onclick="CAMP.view=null;renderGym()">← Powrót do mapy</button>
        </div>
        <div class="camp-story" data-type="${esc(gType)}">
          <small>${gLore?`${esc(gLore.city)} · `:""}${esc(grp.badge)}</small>
          <span>${esc(gLore ? gLore.story : grp.desc)}</span>
        </div>
/* @if przygoda2 */
        ${pg2StatsHtml(grp)}
/* @endif */
        ${campTaliaRada()}
        ${campTrailMapHtml(grp)}
        ${rows}
      </section>`;
    }
  }

  // Mapa główna 4 Sal podstawowych + Liga Indigo + 4 dodatkowe Sale + Liga Johto
  const renderGymCard = g=>{
    const open = campGrpOpen(g);
    const doneN = g.steps.filter(st=>campDone(st.id)).length;
    const won = doneN === g.steps.length;
    const gLore = campGroupLore(g.id);
    const gType = gLore ? gLore.type : "fire";
    const statusCls = won ? "st-won" : (open ? "st-open" : "st-lock");
    const statusTxt = won ? `${icoCheck} Zdobyta` : (open ? (doneN>0 ? "W trakcie" : "Odblokowana") : `${icoLock} Zablokowana`);
    return `<article class="camp-card${won?" is-won":""}${open?"":" is-locked"}" data-type="${esc(gType)}" data-gym="${esc(g.id)}">
      <div>
        <div class="camp-card-head">
          <div class="camp-card-title">
            <strong>${g.icon} ${esc(g.name)}</strong>
            <div class="camp-card-meta">
              ${gLore?`<span>${esc(gLore.city)}</span><span class="camp-type-tag">${esc(gLore.typeLabel)}</span>`:""}
            </div>
          </div>
          <span class="camp-status ${statusCls}">${statusTxt}</span>
        </div>
        <p class="camp-card-desc">${open ? esc(g.desc) : "Zdobądź Puchar Ligi Indigo, aby odblokować tę Salę!"}</p>
      </div>
      <div class="camp-card-foot">
        <span class="camp-card-prog">Walki: ${doneN}/${g.steps.length}</span>
        <button type="button" class="btn${open&&!won?" camp-cta":""}" ${open?"":"disabled"} onclick="CAMP.view='${esc(g.id)}';renderGym()">${!open?`${icoLock} Zablokowana`:(won?'↻ Powtórz Salę':'▶ Wybierz drogę')}</button>
      </div>
    </article>`;
  };
  const coreGymCards = CAMP.data.gyms.filter(g=>!g.requiresLeague).map(renderGymCard).join("");
  const bonusGyms = CAMP.data.gyms.filter(g=>!!g.requiresLeague);
  const bonusGymCards = bonusGyms.length
    ? `<div class="camp-bonus-head"><h3>Dodatkowe Sale po Lidze Indigo</h3><small>Odblokowane razem z Ligą Johto po zdobyciu Pucharu Ligi Indigo.</small></div><div class="camp-grid">${bonusGyms.map(renderGymCard).join("")}</div>`
    : "";

  const leagueCards = campLigi().map(lg=>{
    const open = campLigaOpen(lg), won = campBadgeWon(lg), done = lg.steps.filter(st=>campDone(st.id)).length, lore = campGroupLore(lg.id);
    const cls = won ? "st-won" : (open ? "st-open" : "st-lock"), txt = won ? `${icoCheck} Zdobyta` : (open ? "Odblokowana" : `${icoLock} Zablokowana`);
    const need = lg.requiresLeague ? "Zdobądź Puchar Ligi Indigo, aby odblokować Srebrną Konferencję!" : "Zdobądź wszystkie 4 odznaki Sal, aby odblokować finał Ligi Indigo!";
    return `<article class="camp-league-card ${open?"is-open":"is-locked"}" data-type="league" data-liga="${esc(lg.id)}">
      <div class="camp-league-body">
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px">
          <strong>${lg.icon} ${esc(lg.name)} (${done}/${lg.steps.length})</strong>
          <span class="camp-status ${cls}">${txt}</span>
        </div>
        <p>${open ? esc(lore ? lore.story : lg.desc) : need}</p>
      </div>
      <button type="button" class="btn${open?" camp-cta-lg":""}" ${open?'':'disabled'} onclick="CAMP.view='${esc(lg.id)}';renderGym()">${open?`${lg.icon} Wejdź do Ligi`:`${icoLock} Zablokowana`}</button>
    </article>`;
  });

  return `<section class="dksec camp">
    <div class="camp-hero">
      <div class="camp-hero-row">
        <h2 class="camp-title">${typeof uiIcon==="function"?uiIcon("trophy"):""} Przygoda</h2>
        <div class="camp-diff" role="group" aria-label="Poziom trudności Przygody">
          <button type="button" class="btn${CAMP.diff==='junior'?' is-junior':''}" aria-pressed="${CAMP.diff==='junior'}" onclick="CAMP.diff='junior';campPersist();renderGym()">${CAMP_TRYB.junior}</button>
          <button type="button" class="btn${CAMP.diff==='pro'?' is-pro':''}" aria-pressed="${CAMP.diff==='pro'}" onclick="CAMP.diff='pro';campPersist();renderGym()">${CAMP_TRYB.pro}</button>
        </div>
/* @if kreator */
        <div class="camp-fan-row" role="group" aria-label="Karty custom w Przygodzie">
          <button type="button" class="camp-fan-tog" aria-pressed="${localStorage.getItem('ptcg-camp-fan-me')!=='0'}" onclick="localStorage.setItem('ptcg-camp-fan-me',localStorage.getItem('ptcg-camp-fan-me')==='0'?'1':'0');renderGym()">${typeof uiIcon==="function"?uiIcon("spark"):""} Własne karty gracza: ${localStorage.getItem('ptcg-camp-fan-me')!=='0'?'WŁ':'WYŁ'}</button>
          <button type="button" class="camp-fan-tog" aria-pressed="${localStorage.getItem('ptcg-camp-fan-bot')!=='0'}" onclick="localStorage.setItem('ptcg-camp-fan-bot',localStorage.getItem('ptcg-camp-fan-bot')==='0'?'1':'0');renderGym()">${typeof uiIcon==="function"?uiIcon("bot"):""} Custom karty botów: ${localStorage.getItem('ptcg-camp-fan-bot')!=='0'?'WŁ':'WYŁ'}</button>
        </div>
/* @endif */
      </div>
      <p class="camp-mode-info" id="campModeInfo">${campModeInfo()}</p>
      <div class="camp-deck-row">
        <label for="campDeckSel">${typeof uiIcon==="function"?uiIcon("hand"):""}<span>Twoja talia</span></label>
        <select id="campDeckSel" onchange="CAMP.deck=this.value;renderGym()">${dOpts}</select>
      </div>
      ${campTaliaRada()}
      ${campRankBarHtml(stats)}
      ${stats.done ? `<button type="button" class="lnk camp-rstb" onclick="campResetDlg()">↺ Wyzeruj postęp</button>` : ""}
      ${campBadgeCaseHtml()}
    </div>
    ${campMapHtml()}
    <div class="camp-grid">${coreGymCards}</div>
    ${leagueCards[0]||""}
    ${bonusGymCards}
    ${leagueCards.slice(1).join("")}
  </section>`;
}

function gpHtml(){ const G=GP.G; if(!G) return gpSetupHtml();
/* @if !cf11 */
  if(G.over&&!GP.saved){ GP.saved=true; try{ botLvlScore(G); }catch(e){} gymSave({typ:"czlowiek",rec:GP.rec||null,wagi_bota:BOTW_INFO?BOTW_INFO.wersja:0,poziom:GP.who==="bot"?GP.lvl:null,rywal:GP.who==="bot"?"bot":GP.claudeOk===false?"bot (Claude niedostępny)":GP.who,talia_gracza:G.P[0].name,talia_rywala:G.P[1].name,
/* @else */
  if(G.over&&!GP.saved&&!G.sandbox){ GP.saved=true; try{ botLvlScore(G); }catch(e){} gymSave({typ:"czlowiek",rec:GP.rec||null,wagi_bota:BOTW_INFO?BOTW_INFO.wersja:0,poziom:GP.who==="bot"?GP.lvl:null,rywal:GP.who==="bot"?"bot":GP.claudeOk===false?"bot (Claude niedostępny)":GP.who,talia_gracza:G.P[0].name,talia_rywala:G.P[1].name,
/* @endif */
    wynik:G.over.w===0?"wygrał gracz":G.over.w===1?"wygrał rywal":"remis",powod:G.over.why,tury:G.over.T,nagrody_wziete:G.over.prizes,zaczynal:G.first===0?"gracz":"rywal",log:GP.log.map(plain)}); }
  return gbHtml(); }
