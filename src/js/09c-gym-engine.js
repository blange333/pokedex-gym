const BOTW_DEF={hmS:2,rtE:1,skA:0,skD:0,gcV:1,imV:0,tpV:1,mcN:0,mcD:0,mlV:0,laMl:1000,mcK:0,emV:1,emThr:0.01,bmV:1,bmThr:0.02,plAt:0,plB:0,plTg:0,sGust:12,sSalv:9,sSearch:6,sDraw:1,sAccel:4,sESearch:5,sSwitch:6,sMin:0.5,swRatio:1.3,retMax:9,atLine:60,atStep:30,atAct:25,atMiss:10,iDrawHand:8,bOther:8,atKO:0,atDoom:0,retDoom:0,bExLate:0,mSup:0,mGust:0,mRet:0,mItem:0,mAtk:0,mE:0,laPz:300,laHp:60,laE:12,laEvo:15,laNoAct:200,laHand:3,laTh:150,laThP:60,laTho:0.5,tgV:1,tgEvo:60,tgEng:40,tgE:15,mSpread:0,pmV:1,laMap:100,bsV:1,bsMin:150,ngV:1,ngMin:140,bSpr:0,bSprOther:2,bSprHp:70,skV:1,sSeek:10,hkV:1,dcV:1,zkV:1,sk2V:1,sqV:0,sqK:4,sqN:120,sqTop:8,sqL:6,sqM:0.01,sqZ:1.5,sqD:3,sqB:4,sqC:9,sqK2:3,sqE:4,sqR:3,sqKb:3,sqNb:330,sqW:0.5,sqZb:0.9,sqTR:5,sqLam:0.5,sqLA:0,sqFix:0,sqStrat:0,sqReplan:0,sqAtk:0,evV:1,vnV:0,bwV:1,polV:3,vfV:1,hdV:1}; /* la*: ocena pozycji w myśleniu do przodu (look 3) */
/* Paczka 3C: Policy Net (zgodny 1:1 z train_pol.py forward_q) */
const POL_BK={ab:0,sup:1,evo:2,item:3,en:4,ret:5,atk:6,oth:7}, POL_ZERO_NUM=new Float64Array(7);
function polEmbVec(ck){ const M=typeof POL_NET!=="undefined"?POL_NET:null; if(!M||!ck||ck.length!==M.n_ck) return null;
  const E=M.E, nC=M.n_ck, Wc=M.Wc, sWc=M.sWc, bc=M.bc, mu=M.mu_c, sd=M.sd_c, out=new Float64Array(E);
  for(let j=0;j<E;j++){ let acc=0, off=j*nC; for(let i=0;i<nC;i++) acc+=Wc[off+i]*(((+ck[i]||0)-mu[i])/sd[i]); const v=acc*sWc+bc[j]; out[j]=v>0?v:0; }
  return out; }
function polStatePrep(s){ const M=POL_NET, HS=M.HS, H2=M.H2, nS=Math.min(M.n_s,86), Ws=M.Ws, sWs=M.sWs, bs=M.bs, mu=M.mu_s, sd=M.sd_s, hs=new Float64Array(HS);
  for(let j=0;j<HS;j++){ let acc=0, off=j*nS; for(let i=0;i<nS;i++) acc+=Ws[off+i]*((s[i]-mu[i])/sd[i]); const v=acc*sWs+bs[j]; hs[j]=v>0?v:0; }
  const W2=M.W2, sW2=M.sW2, b2=M.b2, row=HS*3, p2s=new Float64Array(H2), W2eff=new Float64Array(H2*HS);
  for(let j=0;j<H2;j++){ const off=j*row; let acc=0; for(let k=0;k<HS;k++){ const hk=hs[k]; acc+=W2[off+k]*hk; W2eff[j*HS+k]=sW2*(W2[off+HS+k]+W2[off+2*HS+k]*hk); } p2s[j]=b2[j]+sW2*acc; }
  return {hs,p2s,W2eff}; }
function polLogit(st,bk,num,e1,e2,e3){ const M=POL_NET, E=M.E, nNum=M.n_num, HA=M.HA, H2=M.H2, o1=9+nNum, o2=o1+E, o3=o2+E, nA=o3+E, Wa=M.Wa, sWa=M.sWa, ba=M.ba, a=new Float64Array(nA);
  if(bk>=0&&bk<9) a[bk]=1;
  for(let i=0;i<nNum;i++) a[9+i]=num[i];
  if(e1) for(let i=0;i<E;i++) a[o1+i]=e1[i];
  if(e2) for(let i=0;i<E;i++) a[o2+i]=e2[i];
  if(e3) for(let i=0;i<E;i++) a[o3+i]=e3[i];
  const ha=new Float64Array(HA);
  for(let j=0;j<HA;j++){ let acc=0, off=j*nA; for(let i=0;i<nA;i++) acc+=Wa[off+i]*a[i]; const v=acc*sWa+ba[j]; ha[j]=v>0?v:0; }
  const p2s=st.p2s, W2eff=st.W2eff, w3=M.w3; let z=0;
  for(let j=0;j<H2;j++){ let acc=p2s[j], off=j*HA; for(let k=0;k<HA;k++) acc+=W2eff[off+k]*ha[k]; if(acc>0) z+=acc*w3[j]; }
  return z*M.sw3; }
function polScore(s,bk,num,ck1,ck2,ck3){ if(typeof POL_NET==="undefined"||!POL_NET) return 0; return polLogit(polStatePrep(s),bk,num,polEmbVec(ck1),polEmbVec(ck2),polEmbVec(ck3)); }
let BOTW={...BOTW_DEF}, BOTW_INFO=null;
let EVF=null; const evF=()=>EVF||(typeof CARDS!=="undefined"&&CARDS.length?(EVF=new Set(CARDS.filter(c=>c&&c.ev).map(c=>c.ev))):new Set()); /* boty E1: nazwy, z których coś ewoluuje */
/* poziomy trudności: Lider Sali (normalny) = bot pierwotny, Mistrz (trudny) = wagi z nocnego treningu, niższe = pomyłki (siła s skalibrowana nocą) */
const BOT_LVL=[{id:"latwy",n:"🟢 Nowicjusz",d:"Często się myli – dobry na początek.",cel:.2},{id:"sredni",n:"🟡 Trener",d:"Czasem się pomyli.",cel:.35},{id:"normalny",n:"🟠 Lider Sali",d:"Gra uważnie i nie myli się celowo."},{id:"trudny",n:"🔴 Mistrz",d:"Najsilniejszy – myśli ruch do przodu i co noc uczy się na rozegranych partiach."}];
const BOT_M={mSk2:.5,mCopy:.5,mDisc:.5,mHand:.5,mSeek:.5,mBench:.6,mSpread:.6,mSup:.5,mGust:.8,mRet:.8,mItem:.5,mAtk:.25,mE:.6};
const botLvlS=id=>{ const P=BOTW_INFO&&BOTW_INFO.poziomy; return P&&P[id]&&P[id].s!=null?P[id].s:({latwy:1,sredni:.45})[id]||0; };
function botLvlMis(s){ const W={}; for(const k in BOT_M) W[k]=Math.min(1,+(BOT_M[k]*s).toFixed(3)); return W; }
const MC_CFG={mcK:16,mcD:4,mcN:80}; /* A2: Mistrz MC */
function botLvlW(id){ id=lvlNorm(id,"botLvlW"); if(id==="trudny") return Object.assign({},BOTW_DEF,BOTW,botLvlMis(0),MC_CFG,{sqV:2},{sqFix:1,sqStrat:1,evV:2,vnV:1}); /* R3c 2026-12-07 */ /* A2-prod 2026-12-10 */ return Object.assign({},BOTW_DEF,botLvlMis(botLvlS(id))); }
/* gym-poziomy: id wewnętrzne = BOT_LVL[].id; nazwy wyświetlane = BOT_LVL[].n; aliasy = słownik testów botów (boty.sh/p7) i starych danych kampanii */
const LVL_ALIAS={nowicjusz:"latwy",trener:"sredni",lider:"normalny",mistrz:"trudny"}, LVL_DEF="normalny", LVL_WARN={};
function lvlNorm(x,gdzie){ if(BOT_LVL.some(l=>l.id===x)) return x; const a=typeof x==="string"?LVL_ALIAS[x.trim().toLowerCase()]:null, k=String(x)+"|"+(gdzie||"");
  if(!LVL_WARN[k]){ LVL_WARN[k]=1; try{ console.warn("[poziomy] "+(a?"alias „"+x+"” → "+a:"nieznany poziom bota „"+x+"” → "+LVL_DEF+" (domyślny)")+(gdzie?" ["+gdzie+"]":"")); }catch(e){} }
  return a||LVL_DEF; }
const botLvlName=id=>(BOT_LVL.find(l=>l.id===lvlNorm(id,"nazwa"))||BOT_LVL[2]).n;
function botLvlStats(){ try{ return JSON.parse(lsGet("gp-poziomy")||"{}"); }catch(e){ return {}; } }
function botLvlScore(G){ if(GP.who!=="bot"||!G||!G.over) return; const S=botLvlStats(), x=S[GP.lvl]||(S[GP.lvl]={w:0,l:0,seria:0}); if(G.over.w===0){ x.w++; x.seria=Math.max(0,x.seria)+1; } else if(G.over.w===1){ x.l++; x.seria=Math.min(0,x.seria)-1; } lsSet("gp-poziomy",JSON.stringify(S)); }
function botLvlHtml(){ const S=botLvlStats(), cur=GP.lvl, x=S[cur], i=BOT_LVL.findIndex(l=>l.id===cur);
  const tip=x&&x.seria>=3&&i<BOT_LVL.length-1?`<p class="hint">🏆 Wygrywasz ${x.seria} razy z rzędu – spróbuj poziomu ${BOT_LVL[i+1].n}!</p>`:x&&x.seria<=-3&&i>0?`<p class="hint">Trudno? Spróbuj poziomu ${BOT_LVL[i-1].n}.</p>`:"";
  return `<div class="seg gpwho" role="group" aria-label="Poziom bota">${BOT_LVL.map(l=>`<button type="button" data-gplvl="${l.id}" aria-pressed="${cur===l.id}">${l.n}</button>`).join("")}</div>
   <p class="hint gplvld">${esc((BOT_LVL[i]||{}).d||"")}</p>
   <p class="hint">${x?`Twoje partie na tym poziomie: <b>${x.w}</b> wygranych, <b>${x.l}</b> przegranych.`:"Na tym poziomie jeszcze nie grałeś."}${cur==="trudny"&&!(BOTW_INFO&&BOTW_INFO.wersja)?" Bot jeszcze nie trenował, więc Mistrz gra jak Lider Sali.":""}</p>${tip}`; }
/* flow-4c-core-start */
/* CardFlow 4C – rdzeń (poza silnikiem): rejestr flow, kompilator IR -> drzewo, walidator bloków. Interpreter execFlow jest w silniku (flow-4c-engine.js). */
const FLOW_DONE={flowDone:1};
const FLOWX=window.FLOWX={ver:"4C+",saved:new Map(),drafts:new Map(),test:new Set(["002b458aa7", "003b87b6c0", "0076083dc0", "00797c1d57", "008eeb8dc0", "00dde582f5", "00ee97387d", "011864ea18", "01633d7f33", "0170b93da8", "019d0d3243", "01e1622639", "01f862bdb5", "028c2e35c8", "02d4cca9bc", "02fe708373", "030867b1ec", "030c8724ba", "0349ea08d5", "0356af77f4", "0368362be1", "0377b9655a", "038a28e577", "0407b85d34", "0446899541", "045b5b5dc6", "050294c796", "051f0deb3a", "05409c2884", "0576552175", "057ec4befb", "05834d8a13", "05a354943e", "05d3273ea9", "05d5ffb4e5", "05d71978ea", "05da642112", "05e97dba34", "05f95e731a", "0616b97461", "0626420f14", "062a5a09d7", "0636a64405", "064f0c61ce", "0650b9b16a", "068d662798", "06a9e546b6", "07048719c0", "0715ec5759", "076920f9bb", "07746e5276", "07ffb87383", "084cbd8816", "08a5cb9095", "08bd12e891", "08c2b80a03", "08c673ea55", "08cb8786c7", "08fb257382", "08fc6df3a9", "0915e6209a", "0940c9354e", "0946b9b930", "0996252e96", "09d6ef8573", "0a03b0b74e", "0a4dcc2f8e", "0a60efc280", "0a78dc1da0", "0a9ecc3201", "0aa2268cbd", "0aab2db3dc", "0aac2f5d51", "0b44b8a5a6", "0b45513753", "0c34432851", "0c4a7730ca", "0c9d4a17eb", "0ca700050e", "0ccc01701b", "0cd3cb94c9", "0ce96040f6", "0cff4c11c2", "0d0b484c55", "0d12f1d41a", "0d76d53d4a", "0d8e1ddc58", "0deea1a71a", "0df2ac98f4", "0dfd9574b0", "0e0e02f56f", "0e11714a59", "0e82768800", "0eca9ab4e9", "0f2acd21ff", "0f73b96855", "0fac34d13a", "0fb2cde2fa", "0fcd012161", "1062455eaf", "107f9b8a3a", "108a0a648f", "10925163c3", "10aa6d9c0f", "10d565c6e6", "11061a0e9c", "11423482f2", "11521b1a45", "115236b082", "119f32be82", "11bd7d31bf", "11ca7f0f73", "11d839ed65", "11d88fd787", "12216f0724", "124e9addba", "1295636b19", "12a965926c", "12cb7a4439", "12e14aab00", "12e16645cb", "137261293e", "13c673aa88", "13cbb5c55f", "140e4cdc3b", "1436a4b2fd", "14570d3682", "148a755be6", "14d5fe1356", "1531bfecde", "155ea4f506", "1586cc46db", "159101fbb5", "159a35777a", "15a01a621c", "15c8ec3e4a", "15eb94ff45", "162073ee0f", "1653382f61", "165e7465fa", "165e7c4fd3", "16d915a51a", "16f68b5bfb", "1732b4e136", "17442a72c5", "175dfb72c7", "17c049c349", "17e3037765", "182f48acd0", "188bf2e116", "18a02378b3", "18a65ae4cf", "192190664f", "196a660aec", "198a887196", "19bd8240f0", "19fe96547f", "1a240cc340", "1a3aadd21c", "1af9efdfa0", "1b1d35fce6", "1b4238d50c", "1b466d5779", "1baf1efde4", "1bba2fc254", "1bed528c47", "1bf2b14f2f", "1c1fe09f43", "1c252c6e0b", "1c59051eb6", "1c827b1a67", "1c917e5596", "1c957e5c6e", "1cbc7e22f9", "1cc2cfdbb4", "1d0f839e1f", "1d78267a67", "1d7ddb0709", "1db6465c03", "1e16ccd80f", "1e4e8b89e5", "1e51c8b5dd", "1e55f2ee34", "1f0fa31df1", "1f56ced1de", "1f8091248e", "1fb1b5db2f", "1ffb4fd000", "20128ad77e", "20b037e9b5", "20f44e4253", "20f9466784", "20fed3b211", "210b2171e2", "210f461309", "2127ea54fe", "213360f8d6", "21385ac551", "213fd9deb7", "22019e3d49", "2212d9b614", "2234ceb418", "2240938d52", "2286065e86", "22b40b09ee", "22b4985847", "22ce0c0461", "2313c43a37", "23248ddc00", "2353135e5a", "235b15bef6", "239c9a28c6", "23d407192b", "23d96a25ee", "23df79d316", "23fbaa5bbf", "23fd401a9e", "2447aa448e", "245a3045c0", "245f7ae7ba", "2463cb8474", "24acd629c8", "24d3a58320", "24f0d779b8", "253c61b007", "255a5c8afd", "25625464ac", "25799eea44", "2591899466", "25b1a791ba", "270de11d7f", "272f7a62d6", "2773bcb704", "279b91bfdf", "27ccb6263b", "27d08b7ff0", "27d9a85d90", "27f143d5d4", "27fbdb93ab", "283310cba3", "2852710f12", "286a1c411e", "287c322ca1", "289f10c0ef", "28a44779c1", "28ff5e01fc", "292690749b", "29686a604c", "2a20f2adf8", "2a5f48fddc", "2ac143ca83", "2aeb791054", "2b1ce99a33", "2b29c15f39", "2b2ab15bac", "2b4308efb4", "2b81cc9cb2", "2b86098d30", "2be6dc8952", "2c04b09e1c", "2c2326e555", "2c3781fe72", "2c38d86d40", "2c7c9de104", "2cf5b24a62", "2d2acd037a", "2d37e8512d", "2d9d11fe62", "2db6649d94", "2e3e161020", "2e927e0d67", "2e95421c96", "2edbc4b10a", "2ee5276c9c", "2efb7e39da", "2f10ffa4b7", "2f6f8b8c55", "2f77a8c4b2", "2fdbda7797", "302f4957d8", "3030d24e21", "30b5acbad6", "30ff09215a", "31007acacc", "312a46c07e", "3138a35651", "3168b38dc3", "3171a35407", "3206788e18", "320b7a682b", "3221a0503e", "322494b37f", "322d55a086", "323630f22b", "32b3373d7d", "32b94e85b8", "330e33e0ad", "335008b614", "337477fc88", "337e84db93", "3389136a66", "338ab56261", "3392b33c12", "33b9989a4a", "33c5821a38", "33e97fb0a3", "33ed623f18", "33f203d29c", "33f8896d30", "341dd94599", "34db32d55c", "350ed5d78c", "352e6b4688", "35776a7bda", "358be2c507", "35a3076e9c", "35e9a3577c", "35ffd9c6ca", "361c1e2d8e", "364479e232", "365c2e307b", "367a228a7f", "36e8aebb64", "3711012d73", "371496c2fd", "3727093612", "37397ba984", "373c53afe7", "3765832812", "3792e495ba", "37bd2f3e43", "37cc6f94f9", "382ccdf09c", "3852fd0f9e", "388d2dd793", "389569cea6", "38f37ba6b5", "3933f84185", "396d7b468c", "39f50380c9", "3a3a4b159d", "3a3c0613d1", "3a3eadfdc0", "3a58ace211", "3a71bccb14", "3a7da0e9c1", "3ae4d6c0e4", "3aeee46479", "3b6ed02970", "3b75513bd1", "3bed03509b", "3c0d7926a0", "3c81fa64f8", "3d02a8c633", "3d94ae67db", "3db84e9070", "3decbec979", "3df2358941", "3e2cd207ea", "3e3972da6b", "3e66c939a5", "3e72c5fb79", "3e943877a1", "3e956eb72a", "3eb7ae6505", "3ecd194666", "3ef70c8f42", "3f18c7e362", "3f2f5391da", "3f8cf9e195", "3fcdb54077", "4052679018", "40541fd893", "409ae76650", "40a4ad4bb7", "40b54b17bb", "40e371bb42", "40faf661fa", "4111533687", "4114e73f0b", "41202ac352", "41213e0fcf", "41608a5b36", "4174310f06", "418f86ec40", "41e21f1974", "41e2cf1956", "421e5b45c4", "42389d862f", "42867cbdb7", "4312152d04", "4363cd6668", "437aa71067", "438bbe8725", "43c00689a4", "445e25381c", "445e7a267f", "446b311cca", "446ee9ce07", "453d6f83c6", "45623de707", "45aaa42efb", "45c846ccb6", "45c8b81c31", "45d9158860", "45de1b3b6f", "45e03022db", "45f9792b68", "4600a5246e", "461e2946ae", "462ec5d03d", "46716f7514", "4687b98b4c", "46b17ae844", "46b61c8593", "46bbc951ae", "46c17aea8f", "4735991159", "4776d25b8f", "479577953a", "479bbce47c", "47ad429a15", "47d687673c", "47e26a3d2a", "480c9c551a", "482b52d680", "482df57f8b", "483c5e16a7", "4858b9a553", "48658a1a0a", "48a210b1ae", "48dbc2b7d7", "48eae0f48f", "49155efcca", "495f811331", "4971ecdcbf", "49ab701ee0", "49f778adec", "4a03da839a", "4a08a734b6", "4a112f5baa", "4a115f5fde", "4aab6352ca", "4abc3de909", "4ae1c98a09", "4af087b8fc", "4b0c725a27", "4b18a1ce54", "4b1c4385e9", "4b5d4b60f4", "4b5dc62914", "4ba2c15cf0", "4bb95deddc", "4bc7a887f7", "4c4f49db7f", "4cae7b0ade", "4cc53c2ce7", "4cd0a65e0a", "4cfbd0f6d4", "4d136c0c91", "4dcf08e457", "4e0a7884e3", "4e412170d3", "4e65a43959", "4e93064672", "4ed20062cf", "4ee926b239", "4f6fd03f49", "4f9ba527d1", "4fa01be20b", "4fbb7ff99d", "4fd28f0307", "4fd4edb429", "4fe0ffb4cc", "50161c9ab0", "5044519422", "5076bb3e29", "50887d57df", "5097c76c4f", "50b1640865", "510a09b906", "51302c6947", "5175db75ce", "51a5063faf", "51cbf1acb6", "51d8bc08fe", "51e388ff61", "520f1a779a", "521a2f070a", "525895adb0", "529ebdc4c8", "52dcbb7169", "532750ff4d", "532aa78b44", "534a5a086f", "534f544d2b", "536d56ff9e", "536d818145", "53799a657c", "53dc2ac510", "53e86c3c94", "541b4a97f7", "543bbf19a1", "5471d9168e", "5493317ed7", "54c465ca5a", "54d0f5bc59", "54e48d95b8", "555828d95b", "556023ae91", "562bb6b484", "56f1fe687d", "56ff260e79", "5717347960", "57b37f7d9d", "582266e3f3", "584b6a8ae7", "585487cd2d", "58632478a7", "58a694639e", "58a6f3f4e2", "58d41864a8", "58f2d5360c", "5940e4244c", "59455142bd", "59a24982d2", "59f6d732b0", "5a181b5484", "5a4006b432", "5a83d6af0f", "5a96d0109a", "5a98c201ed", "5aa3ae91e7", "5ad9fee0b7", "5af7e5326c", "5b091256ed", "5b1b0740c5", "5b3e6e3ca4", "5b475c591f", "5b8b56d8fa", "5b8fe289d5", "5bbf4faf5b", "5bf4696777", "5c0afa3218", "5c3e9078c0", "5c6f789feb", "5c7182bc58", "5cb70d1abe", "5cc515d02f", "5d6517752a", "5dc4381900", "5dc5267e3f", "5ddc9718d5", "5de67360d4", "5deeecfd1d", "5df2c3e09f", "5e0261796e", "5e0b6dd032", "5e112b0f95", "5e1e8b34c9", "5f294ff646", "6019bd6805", "601be7c105", "6035861cd8", "603f372796", "607c225c14", "607d3ef8ce", "60b0130b4b", "613608760a", "6142d7f447", "61ad4d1835", "61bcca6777", "620e3a39cb", "623151a569", "624327caea", "6244b36c7c", "626c4e4352", "6281eec2ae", "628a9f0275", "62b8e8b4a7", "62c5031c16", "62c8bdd9df", "62d677e94f", "62f961b46b", "63261ced45", "6360ca026e", "63833c2cb1", "6398a36860", "641e731b04", "6422ae5f66", "6425ca8dd1", "6433e9718f", "64a65d6d81", "650dd2f62b", "653ba5b273", "65b184cdbd", "65be581a99", "65bfb3457f", "65d6838320", "660bf85ba3", "6632ec285c", "666e05527a", "66878ab0e4", "66d37c49ba", "66df99fea0", "670837a661", "670e9bd234", "6745c2d75f", "67493fb3ad", "6787e0964c", "681b771f7e", "682ff42cf0", "687473b877", "6891002057", "6897064c25", "68ab909385", "68c63a2ee2", "68c91a4da1", "691ae1b0e5", "6963191c54", "6978df84e1", "69800ce20d", "69b939cd68", "69ebea053d", "6a4c362317", "6a4f19edb5", "6ab9bb6c69", "6b678d1b43", "6b6b337d5e", "6ba4ec36b9", "6ba749b1ed", "6be3346787", "6c0a1f499a", "6c1f13c5d7", "6c2bc456a1", "6c488b22f3", "6c9a7a952d", "6cb7b54346", "6d2c3a1baf", "6d3242dc28", "6d352731a9", "6d3910e61d", "6d3a931966", "6d3b8c2d86", "6d7e97fa63", "6da33e330f", "6de0dd2af7", "6dfee0d1fd", "6e0945ccbb", "6e932ab6d7", "6e94d8bb80", "6e9e57afe7", "6ea3504bfc", "6ef79b5bf6", "6f1f46d3e5", "6f8b6e5f48", "6fbe3a0ea8", "6fc6cbf975", "701c484672", "7045b89424", "7068c5eea7", "709b24db69", "70ac0350ba", "70b7b72101", "70fcc98f18", "711675b59a", "713fa823c4", "719bb9c9f6", "71aecf527d", "71ca9c1f00", "71dbb7dd73", "71f81973c2", "72347f9bb2", "723f4b111a", "72546a0906", "72a350476a", "72d70bffc1", "731a91bd8b", "7377cea79b", "73cd5513dd", "7426fde9d6", "743671dd77", "745d796a22", "74c938b58d", "74dc7449dc", "75368298e9", "7538f9ec7e", "7546711615", "7550ef2380", "755bb3b3c2", "7569da4716", "75eb81aacd", "7605ecba8a", "762a3a49fd", "7702f68afa", "771f5c5b74", "776d4205eb", "77b85cfd74", "77e26ddbb9", "77ea6a469a", "7806c75199", "78401e677a", "78c68dec5d", "78e44a4d1d", "791d9e3cd5", "79396cc425", "79418157c0", "7973d78d93", "797a058a1b", "79da1d5cca", "79e33a6bf3", "7a1a4dcf0f", "7a25738c70", "7a2d9a1c0d", "7a68e30461", "7a978339e4", "7aa9531f7e", "7ab4feefbe", "7ae17bc34a", "7aea0fa5fa", "7b07240b82", "7b1103d8f0", "7b17cd941b", "7b18dd7ca1", "7b66821c9d", "7b6a17750a", "7b7b274b74", "7b82a92fc0", "7b94bd9966", "7bb7b7e7eb", "7bede87f78", "7c3d83faa2", "7c4c3c7e47", "7c82214e3d", "7c964d1bde", "7cad69fbc5", "7cb4beb3b0", "7cd4a13aa1", "7ceb6eb136", "7d23014029", "7d2a89610d", "7d40f740c9", "7d434b0a28", "7d5a97d378", "7d6ce5e17d", "7d6e9a32d5", "7d76765e59", "7de29efc4d", "7e2632093c", "7e587a17a9", "7e65dc5090", "7e7cee4711", "7f2634781d", "7f32630927", "7f41bf3001", "7f7f058341", "806c4a3fc2", "80762b97b6", "809e06a398", "80adaf3999", "80d047e9a5", "811215a1a8", "8122c95261", "813af77003", "818de9287f", "8210fa2a2f", "823d2b1443", "8243fea96c", "826a557fba", "828f39b477", "82c1d1efc8", "82d3704e6e", "82dce27bb6", "82f0fba5dd", "8300f9133e", "830ab5978a", "83328687c9", "83d9f8fd59", "841f9c9838", "84431649f7", "84792d6230", "849d19f699", "85000bf89c", "856ed5d07e", "85ad404c63", "85dfa9a3d8", "8611125eaf", "861d2acdb6", "86d18aae93", "86e059f6ff", "86e1d6f33f", "86e8abd57e", "86eb090243", "86fc35fcb1", "872f0c6642", "87ba16a76a", "87d2a4b3f2", "87da6ec2e6", "88f3e78e01", "896fc775df", "89d6708b8e", "89e0c770d0", "89ee5d7dcd", "89faac75ec", "8a20ff95b4", "8ad270ad80", "8ad6c12c98", "8b57769fe5", "8b584d844d", "8b97611340", "8b9b0dc0df", "8b9dc9e83a", "8bba2759f1", "8bf7bf809a", "8bfd341e91", "8c019d8ada", "8c745b2787", "8cc8d26985", "8cd1d9230e", "8d00873ec2", "8d100fb7b4", "8d28ba7396", "8d91577643", "8d91f89125", "8d9d83c9a8", "8db78d2335", "8dd81be137", "8e1c07b309", "8e1e8d511e", "8e6d7dc9d5", "8eb0c5b3a7", "8eb9e1e697", "8ebde57548", "8edf513fa1", "8f02fdba92", "8f05a36d3b", "8f25c9ada3", "8f3b524c3a", "8f41334a18", "8fc1288a3c", "8fc6e26ac2", "8ff8523e8e", "900c354c53", "90200e8eeb", "906c60541d", "90987884bf", "90b7a96700", "90e24920b9", "91242e8a74", "9149550bed", "9150a3af9f", "91bfc35fac", "91c28e910f", "91d5cad38e", "9218afb12e", "9225e496d3", "9227014378", "928e010373", "92bd626e8c", "92c23927c7", "92d7a92a12", "930aa16e1c", "93392165f6", "933e9a0102", "9421ecd3ec", "9443a4484d", "944a877cba", "944ad0987b", "945463679c", "94e5605ffc", "94f8979955", "9502edf016", "9505568aeb", "9526c78952", "9557cafb09", "9584f0a944", "95890ec18f", "95a2d4d649", "95a541c7c5", "95bfe3a3bf", "95d1660403", "95f248f733", "960d9b1438", "9619b72c5e", "96615a7bf0", "96a45779fe", "9710418ec5", "97583c464c", "9793008bef", "9815288df4", "981ee04d58", "982d2d5a0b", "983ab34c10", "9861deed74", "98647b292e", "9864e55fae", "9877f5f28d", "989019e082", "98a8e8e271", "98d862590c", "9919d8ee0b", "9956861666", "999f876cfb", "99db8ec695", "9a01fe156b", "9a528e35c2", "9a8a57186c", "9a9013f6e4", "9abf3567b8", "9ae144a90c", "9b190fbc05", "9b1a8e131a", "9b2eee2001", "9b47fb6f44", "9b4c260a9a", "9b78a4bbe9", "9b7de6f5c5", "9b95600b5b", "9bdb94b134", "9be48e40fd", "9c0414ce4f", "9c70a74ae7", "9cbba721b4", "9d0a4390f0", "9d1d932717", "9d39b5c186", "9db808683a", "9dc7503061", "9de5fc28af", "9e531cbdd3", "9e6357de36", "9e7348f273", "9e7ea526a0", "9eb1af1c50", "9ebc70d6e9", "9ece6c6db4", "9ef31230ee", "9f21d12274", "9f3d171a53", "9f54e346f7", "9f67f0c0f0", "9f6f70a061", "9f7079f05e", "9f8ac82eaa", "9f90df5cee", "9fb9d5fe60", "9ff44b6fce", "a0b0eea4c5", "a100a35b90", "a108198a5a", "a11c570591", "a138bceb8d", "a1a87bdc0c", "a1b217277e", "a1b3f7d178", "a1bb3e635f", "a1e00486c3", "a2093182a8", "a220d0b9fe", "a24810fb6e", "a28094bd15", "a299f377ee", "a2b94a90f6", "a2d3146925", "a338221f87", "a376cbd911", "a3ef1daef7", "a43b3bc658", "a4429e3f18", "a49bbd0c7c", "a4a6ff070e", "a4a76f376c", "a4cd65fc53", "a4d2d11c4c", "a4f9010942", "a567748f30", "a591b14534", "a5c5716161", "a5ce2a3bb3", "a6376bf2b1", "a677399f6c", "a6875b5ab0", "a68ef7e61a", "a69cf04586", "a6be40e509", "a747a248d9", "a75543ee25", "a77d51b03c", "a787972c16", "a78d2b2924", "a7a3ba6c6d", "a84d863eec", "a86f02b66f", "a8731ba30d", "a8b1ca2253", "a90688fdf8", "a90a807fad", "a90e75e0df", "a91815f0e0", "a9483dffb7", "a9708cccd5", "a9d5723729", "a9da380d00", "a9dcfef6c0", "a9f1a4f0b6", "aa0d8c161c", "aa5e88e348", "aa6243e429", "aa949e14ca", "aabdd43820", "aadd7c4aa1", "aaf49c1c9d", "ab153b648f", "ab1a24f64d", "ab39584cc4", "ab61410fc4", "ab832785c2", "ac01ce4ecb", "ac340e9cbf", "ac6aadd162", "ac959edee9", "acc9a9b9b2", "acdba1f551", "ad07191407", "adbbe390cd", "adfe720076", "ae319596ee", "ae821b25b5", "aeaf5a929c", "aecabf9f12", "aee90d7451", "af61cd73fe", "afb664d088", "afc879870c", "b007944e1d", "b0432987f4", "b0695ea615", "b0898f1477", "b09e1f5d0d", "b0a11e5a68", "b0d811b376", "b14af9bd1e", "b15f6c5ec0", "b164cd0ac6", "b171075e49", "b1cc8cf888", "b1deaff9ab", "b202729609", "b26b5e28bb", "b270fbf708", "b29f249948", "b31cb8ccbb", "b322266cb0", "b32a9ac2ac", "b34bd02639", "b3cef37e8e", "b3d8d8df97", "b42a618288", "b44ce1b370", "b4d1ccf22a", "b4f8c96904", "b507363d96", "b54292308f", "b58baa6c09", "b5f90601ee", "b6419039c2", "b68053efb6", "b6c740f76c", "b6de39d848", "b70992a017", "b72d89a0e4", "b73d2a4d5c", "b7473f1102", "b74a60be5d", "b75c88133f", "b79465040d", "b79cbc62dd", "b7b0e6b4ba", "b825ec4149", "b884cb1e10", "b91b71f2d2", "b92f2f2ee4", "b9473b7a74", "b95aff42cd", "b96a596281", "b9e578f3bb", "b9f97ba4c0", "b9f99da716", "ba1e1e7c3f", "ba43d4bf97", "ba52e14f96", "ba64b794cf", "bafb951712", "bb2d45e321", "bb6458f86f", "bb9d05506a", "bbbd9fb9d7", "bc417865e7", "bc6cca74e9", "bc7ca3f8d6", "bca682fd9b", "bccd318f03", "bce3a3d33f", "bd20705d3a", "bdd7907fec", "bde1e48999", "be18dc81ea", "be4c3ea0c5", "be88c91dca", "beb9a6a129", "bee130a2d0", "bee3c5e295", "bf03e57501", "bf8509a986", "bfa98b73ff", "bfabc6e321", "bfdd63103c", "c011bf1f75", "c02d8400d3", "c06b8ead84", "c08ee090da", "c0d6f24b1c", "c0e5502ef0", "c0f9a66b8c", "c0f9b00a8c", "c137140843", "c1ac605233", "c1b43a6388", "c1caf36a0d", "c1da9504f7", "c213da4006", "c21a2193e7", "c25788352b", "c2962bc764", "c30e484d63", "c3129d0256", "c391c28b38", "c43176bea8", "c4545e144e", "c460efdf71", "c46ef86b2a", "c47c3f6a36", "c486377182", "c4a80798a1", "c4cd829444", "c5060f82e8", "c513c7712f", "c52aa07b30", "c537562a19", "c551f94251", "c58fe3d7ee", "c5afc983a4", "c5b82460b3", "c5e3842466", "c5fe2985a6", "c64e7ba7c0", "c64ecce34d", "c6945a73de", "c69dda532a", "c6b3127480", "c6c5c02c96", "c6dcffb311", "c7115dafd3", "c767a6abd0", "c7909eabe1", "c81c11d41e", "c886fabfd8", "c8f27e2bf1", "c8f8498326", "c9043e9da4", "c9354f7407", "c95bcce677", "c99b3baffd", "c9dabdb537", "c9f7bf4f38", "ca2a3eb15d", "ca4bc71479", "ca6b375160", "cafc0954ba", "cb067b47b4", "cb23089455", "cb390c28c8", "cb4b61d008", "cb72795bde", "cb93776647", "cbe4fb2986", "cc033de7ba", "cc172887f9", "cc4871e60f", "cc53d7532d", "cc84b0bea7", "cc8e71833b", "ccc74c64af", "cd1afdbfa6", "cd1c54de2d", "cd4bb1ee1e", "ce32327684", "ce33bff2c8", "ce4e10935a", "ce7a30ae38", "ce7f4fa593", "cec363e504", "cf078f5daa", "cf6bbc9d1f", "cfa728bdcc", "cfae8110a8", "cfec6fe7bf", "d02978e64c", "d03ac41e8b", "d055bac0fd", "d06d71e429", "d0caa3fd2c", "d0e72c6df4", "d17e8306c8", "d1899e7605", "d1ed71bd77", "d1f34ed49f", "d20a3fb0a2", "d243c28d65", "d253577a98", "d262ee3e30", "d26917f657", "d269819f65", "d29859fb9f", "d2b57463cb", "d328b5aedc", "d339fe12e9", "d3772cc57c", "d40ab86c33", "d448128dfa", "d48f46effd", "d49d7baba6", "d5691479d7", "d56ade3f27", "d571a3f0ca", "d57f9002c2", "d59f4f7945", "d5aec4ea78", "d67f4096f4", "d6b74f4b9d", "d7bf84e144", "d7dd3efc8f", "d836e80a43", "d838eb13ac", "d8462fb006", "d854422141", "d85538ece0", "d8944bdfa8", "d8b21e71a2", "d8bb3d0f2d", "d8c4f30c37", "d8c607dc9a", "d91d36d3ac", "d928c9b1c6", "d932416dd1", "d935c84275", "d94ccbdfec", "d9917dcd80", "d9bc078a62", "d9de4cd58f", "d9e690fcc9", "da132b0a2e", "da2b73aa6e", "da4426151f", "da5607323b", "da6fb25675", "dae030f15b", "db06d9e1e0", "db25e8d9ae", "db27438fb1", "db3e7e103a", "db8f50fa49", "db9ec1d248", "dbb0d3ebb3", "dbc9ee3c77", "dbd19da8f0", "dc04de3cc8", "dc13767335", "dc1a1d4102", "dc5196c0f1", "dc6010b69e", "dcdfe98005", "dcf0660114", "dd4006eb6c", "dd45114ad6", "dd787feb85", "dd86bb871a", "dd9ddd1357", "dda858dced", "de0fe59a0e", "de55c8c6ad", "de57534fe2", "de9208c436", "dec9e52b43", "ded4afbfac", "df3e216054", "df57c804c7", "df76444d27", "df7bb08946", "dfa138de1e", "dfef6d3ab5", "dff31d8c34", "e0197026b8", "e024844a14", "e03cef6b87", "e04f82c4f9", "e05698ec44", "e0789cb899", "e0ad8ae36f", "e0d3b2063b", "e0e9930a28", "e0f5ed4e65", "e1121b7792", "e199cdcd5a", "e19cb43b81", "e1fc13cf8f", "e24efe1f55", "e25b975b63", "e28d5fb282", "e2902cfb2d", "e2d5827613", "e3128b22e2", "e319ed0d3f", "e32308bd53", "e331b48c75", "e3a453129c", "e3f888480c", "e40346e9b6", "e41d0fb357", "e4ab102cf0", "e4b7e22c36", "e4f3412e90", "e5451ce24d", "e5a67d948a", "e5ba358658", "e5bee93ca5", "e5cf235ea1", "e5ed738f0d", "e635d007ab", "e63815208c", "e6eecc8c39", "e6facd5311", "e7718a7f78", "e788789fc8", "e79639643e", "e7c2038232", "e88039a585", "e8ca2012ec", "e981b848c3", "e9d61a3403", "e9e248ba55", "e9f85e9737", "ea531712b9", "eab6c2be4b", "eae2f13b12", "eae9b79746", "eb002d5fd6", "eb3b927e6b", "eb7711eed9", "eb8eff6cbe", "ebc902b8a5", "ebf8f726f9", "ec9bd7330e", "ecb1bb892d", "ecd31e4a91", "ece597f5fb", "ed3b946efb", "ed80f7bf99", "ed84d87a9a", "edeb3ab357", "ee284ef2b1", "ee2d595f66", "ee4d9032bc", "ee5841c9cb", "ee599e798b", "ee8d397c65", "ee99754b02", "ee9bdcadde", "eeb7a016ef", "eedee1d2a1", "eef1d02c2d", "efc852a6c7", "f02a23079d", "f02ecc67c4", "f04cb00fde", "f04d5ef42b", "f0819dd100", "f08de34eab", "f09de5cdc7", "f0bd84e121", "f0c718b3f3", "f0efa873ca", "f10dfee82b", "f13232171d", "f17c89e951", "f1da08be16", "f20ead6bb8", "f212d52a82", "f23caeb07e", "f28bfdd31d", "f2cabb1adc", "f2e8318a8d", "f3469958ab", "f35aafe8c7", "f385b1682f", "f38e8375fa", "f3946d7d8e", "f3acb124c0", "f4458b116e", "f47bf41100", "f486ab87c7", "f4d05672f5", "f4e0b85d00", "f4e9c5d8ef", "f4fb223797", "f518ffbec2", "f527e46618", "f535831450", "f5484cca8c", "f54fb6f114", "f58ec27f76", "f5e8770a8e", "f62e1997df", "f6480d007f", "f64d1dbbd7", "f665fbb88d", "f677f61a04", "f6cca4d237", "f6ef535978", "f7382d117c", "f73ea1b238", "f782d5202f", "f7ada9201c", "f7bff15a11", "f7f1bb94f2", "f81a88dc51", "f852a9cc67", "f8542f4dbf", "f8b3e9842d", "f8cffb2775", "f9031cf906", "f94511d0be", "f9792bdc1d", "f99407f7fb", "f9d522d52e", "f9d84b2d2a", "f9e755c518", "fa2e4c8286", "fa9bbe0683", "fa9e513bf6", "fb591e1cdf", "fb9ab56e71", "fbe5c5a3b0", "fbe6574ff3", "fbf604edb2", "fc12168260", "fc2510d0fb", "fc2e24423d", "fc6d159f2b", "fc714fb11f", "fc820fb421", "fd6d2c26ef", "fd850b1ef4", "fd8aed148e", "fdf39a719d", "fe3f801ee2", "fe4af862bc", "fe5f6ee241", "fe8bddfd43", "fe90889b78", "fec04e7ce6", "ff017e890e", "ff62dc14ae", "ff9e912c5d", "ffcca460da", "ffd6afb066", "ffeb2f0c8a"]),flag:false,warns:{},cmp:new WeakMap(),srv:{loaded:false,n:0},
  /* flaga testowa: ?flowOn=1 w adresie, albo W.flowOn=1 (boty-node), albo localStorage flowOn=1 */
  init(){ try{ this.flag=/[?&]flowOn=1\b/.test(location.search)||localStorage.getItem("flowOn")==="1"; }catch(e){} },
  warn(c,eff,why){ const k=(c&&c.k)+"|"+(eff&&eff.name); if(this.warns[k]) return; this.warns[k]=why; try{ console.warn("CardFlow 4C: "+(c&&c.n)+" / "+(eff&&eff.name)+" – flow nieaktywny (fallback do parsera): "+why); }catch(e){} },
  /* wczytanie zapisanych flow z serwera (4B); nieblokujące, błędy ignorowane */
/* @if pages */
/* @if cf11 */
  async load(){ try{ const r=await fetch("data/card-flows.json",{cache:"no-cache"}); if(!r.ok) return; const L=await r.json(); const arr=Array.isArray(L)?L:(L&&(L.flows||L.items))||[]; /* strona publiczna: zatwierdzone karty z pliku (tools/karty_cardflow.py) */
/* @else */
  async load(){ if(PAGES) return; try{ const r=await fetch("api/card-flows",{cache:"no-store"}); if(!r.ok) return; const L=await r.json(); const arr=Array.isArray(L)?L:(L&&(L.flows||L.items))||[];
/* @endif */
/* @endif */
/* @if !cf11 */
      for(const it of arr){ const k=it.cardKey||it.k; if(!k) continue; if(it.approved===false){ this.drafts.set(k,it); continue; } try{ const rr=await fetch("api/card-flows/"+encodeURIComponent(k),{cache:"no-store"}); if(rr.ok){ const d=await rr.json(); if(d&&/^cardflow\/v1(\.1)?$/.test(d.schema)){ try{ window.FG.migrate(d); }catch(e){} if(d.approved===true) this.saved.set(k,d); else this.drafts.set(k,d); } } }catch(e){} }
      this.srv.loaded=true; this.srv.n=this.saved.size; }catch(e){} },
/* @endif */
/* @if !pages */
  async load(){ try{ const r=await fetch("api/card-flows?pelne=1",{cache:"no-store"}); if(!r.ok) return; const L=await r.json(); const arr=Array.isArray(L)?L:(L&&(L.flows||L.items))||[];
/* @endif */
/* @if cf11 */
      const got=new Map(), kol=[]; let nr=0; for(const it of arr){ const k=it.cardKey||it.k; if(!k||it.approved===false) continue; if(Array.isArray(it.effects)) got.set(k,it); else kol.push(it); } /* serwer oddaje komplet kart w liście (?pelne=1); starszy serwer = same nagłówki, wtedy pobieranie po 8 naraz */
      await Promise.all(Array.from({length:8},async()=>{ while(nr<kol.length){ const k=kol[nr++], id=k.cardKey||k.k; try{ const rr=await fetch("api/card-flows/"+encodeURIComponent(id),{cache:"no-store"}); if(rr.ok) got.set(id,await rr.json()); }catch(e){} } }));
      for(const it of arr){ const k=it.cardKey||it.k; if(!k) continue; if(it.approved===false){ this.drafts.set(k,it); continue; } const d=got.get(k); if(d&&/^cardflow\/v1(\.1)?$/.test(d.schema)){ try{ window.FG.migrate(d); if(window.CF11UI&&window.CF11UI.regFlow) window.CF11UI.regFlow(d); /* cf11 P6c load */ }catch(e){} if(d.approved===true) this.saved.set(k,d); else this.drafts.set(k,d); } }
      this.srv.loaded=true; this.srv.n=this.saved.size; try{ if(typeof window.cfDfRefresh==="function") window.cfDfRefresh(); }catch(e){} }catch(e){} },
/* @endif */
  /* kompilacja efektu IR -> {ok,why,tree}; tree = [{n,then,else}] */
/* @if cf11 */
  hold:new Set([]), /* cf11-hold */ /* Ultra Ball, Mew ex, Boss's Orders: decyzje bota inne niż w starym torze */
  compile(c,eff,src){ if(c&&this.hold.has(c.k)) return {ok:false,why:"wstrzymane: bot wybiera inaczej niż dotąd",tree:[]}; let hit=this.cmp.get(eff); if(hit) return hit; const res=fxCompile(c,fxPre(eff),src); this.cmp.set(eff,res); return res; } };
/* @else */
  compile(c,eff,src){ let hit=this.cmp.get(eff); if(hit) return hit; const res=fxCompile(c,fxPre(eff),src); this.cmp.set(eff,res); return res; } };
/* @endif */
FLOWX.init();
/* Dozwolone bloki 4C: op -> funkcja walidująca parametry (true = obsługiwany) */
const FX_COND_OK=new Set(["coin_heads","coin_tails","opp_active_ex","opp_has_damage","self_has_damage","hand_empty","hand_size","prizes_more","prizes_less","bench_ge","opp_bench_ge","stadium_in_play","no_stadium","self_in_active"]);
const FX_FILT=/^(any|basicP|pokemon|basicE|energy|supporter|item|tool|stadium|trainer|evo|stage 1|stage 2|pokemonEx|specialE|tera|basicE:[A-Z]|pokemon:[A-Z]|basicP:[A-Z])$/;
const FX_OPS={
  onAttack:(n,k)=>k==="attack", onPlay:(n,k)=>k==="trainer",
  once_per_turn:n=>!(n.params&&n.params.each), first_turn_ok:()=>true,
  flip:n=>{ const p=n.params||{}; return !p.each&&(p.until==="tails"||(typeof p.n==="number"&&p.n>=1&&p.n<=10)); },
  damage:(n,k)=>k==="attack"&&n.params&&!n.params.text&&typeof n.params.n==="number"&&["","+","×","x"].includes(n.params.mod||""),
  damage_plus:(n,k)=>k==="attack"&&typeof n.params.n==="number",
  damage_per:(n,k)=>{ const p=n.params; return k==="attack"&&typeof p.n==="number"&&!p.less&&(p.each==="heads"||(typeof p.each==="string"&&p.each.length>3)); },
  self_damage:(n,k)=>k==="attack"&&typeof n.params.n==="number",
  damage_to:(n,k)=>k==="attack"&&typeof n.params.n==="number"&&["opp_bench:all","my_bench:all"].includes(n.params.target),
  heal:(n,k)=>k==="attack"&&(n.params.target==="self"||n.params.target==="attacker")&&(n.params.n===99||typeof n.params.n==="number"),
  status:n=>{ const p=n.params; return (p.who==="opp"||p.who==="self")&&Array.isArray(p.s)&&p.s.length&&p.s.every(x=>["asleep","burned","confused","paralyzed","poisoned"].includes(x)); },
  discard_energy:(n,k)=>{ const p=n.params; return k==="attack"&&p.from==="self"&&(p.n===99||typeof p.n==="number")&&(!p.type||p.type==="any"||/^\{[A-Z]\}$/.test(p.type)); },
  mill:n=>typeof n.params.n==="number",
  draw:n=>typeof n.params.n==="number"&&!n.params.opp, draw_until:n=>typeof n.params.n==="number",
  shuffle_deck:n=>!n.params||!n.params.who||n.params.who==="opp"||n.params.who==="me",
  discard_hand:n=>typeof n.params.n==="number",
  choose_cards:n=>{ const p=n.params; return p.zone==="deck"&&p.who==="me"&&FX_FILT.test(String(p.filter))&&typeof p.max==="number"&&p.max>=1&&(p.min||0)===0; },
  move_card:n=>{ const p=n.params; return p.ref==="$sel"&&["hand","bench","deck_top","discard"].includes(p.to); },
  lock:(n,k)=>k==="attack"&&n.params.what==="attack"&&n.params.who==="self"&&n.params.turn==="my_next",
/* @if cf11 */
  switch_self:(n,k)=>(k==="trainer"||k==="attack")&&n.params.with==="my_bench:1", /* cf11 fala2 */
/* @else */
  switch_self:(n,k)=>k==="trainer"&&n.params.with==="my_bench:1",
/* @endif */
  switch_gust:(n,k)=>k==="trainer"&&n.params.target==="opp_bench:1"
};
function flat0(L){ const o=[]; (function w(a){ for(const it of a||[]){ o.push(it.n); w(it.then); w(it.else); } })(L); return o; }
function fxCompile0(c,eff,src){
  const bad=why=>({ok:false,why,tree:null,src});
  if(!eff||!Array.isArray(eff.nodes)||!Array.isArray(eff.edges)) return bad("brak węzłów");
/* @if cf11 */
  const kind=eff.kind==="attack"?"attack":(eff.kind==="trainer"||eff.kind==="ability")?"trainer":null; if(!kind) return bad("rodzaj "+(eff&&eff.kind)+" poza 4C"); /* cf11 3.4: ability = bloki jak Trener (CF11T34.compile przepuszcza tylko onActivate) */
/* @else */
  const kind=eff.kind==="attack"?"attack":eff.kind==="trainer"?"trainer":null; if(!kind) return bad("rodzaj "+(eff&&eff.kind)+" poza 4C");
/* @endif */
  const by={}, out={}; for(const n of eff.nodes) by[n.id]=n;
  for(const e of eff.edges){ if(!by[e.from]||!by[e.to]) return bad("krawędź do nieistniejącego węzła"); (out[e.from+"|"+e.out]=out[e.from+"|"+e.out]||[]).push(e.to); }
  const tr=eff.nodes.find(n=>n.cat==="trigger"); if(!tr) return bad("brak wyzwalacza");
  const seen=new Set(); let why=null;
  const chain=(from,o)=>{ const L=[]; let cur=(out[from+"|"+o]||[])[0];
    while(cur){ if(seen.has(cur)){ why="cykl w grafie"; return L; } seen.add(cur); const n=by[cur]; const it={n,then:null,else:null};
      if(n.cat==="if"){ it.then=chain(n.id,"then"); it.else=chain(n.id,"else"); } L.push(it); cur=(out[n.id+"|flow"]||[])[0]; }
    return L; };
  const tree=chain(tr.id,"flow"); if(why) return bad(why);
  if(seen.size!==eff.nodes.length-1) return bad("węzły poza łańcuchem ("+(eff.nodes.length-1-seen.size)+")");
  if(!FX_OPS[tr.op]||!FX_OPS[tr.op](tr,kind)||(tr.params&&tr.params.cond)) return bad("wyzwalacz "+tr.op);
  /* walidacja bloków */
  let nDmg=0, nPer=0, nCh=0;
  const walk=(L,depthIf)=>{ for(const it of L){ const n=it.n; if(why) return;
      if(n.cat==="raw_unparsed"||n.st==="raw"||n.st==="eng"||n.op==="engine"){ why="blok nierozpoznany/silnikowy: "+n.op; return; }
/* @if !cf11 */
      if(n.cat==="if"){ if(!FX_COND_OK.has(n.op)){ why="warunek "+n.op; return; } if(n.op==="hand_size"&&!(typeof n.params.n==="number")){ why="hand_size"; return; } walk(it.then||[],depthIf+1); walk(it.else||[],depthIf+1); continue; }
      const f=FX_OPS[n.op]; if(!f){ why="blok "+n.op+" niezaimplementowany"; return; }
/* @else */
      if(n.cat==="if"){ if(!FX_COND_OK.has(n.op)){ why="warunek "+n.op; return; } if(n.op==="gate"){ const w0=window.CF11?window.CF11.checkGateNode(n,eff.kind==="ability"?"ability":kind):"CF11 niezaładowane"; if(w0){ why="bramka: "+w0; return; } } if(n.op==="did"||n.op==="may"){ const w2=window.CF11E?window.CF11E.checkDidMayNode(n):"CF11E niezaładowane"; if(w2){ why=w2; return; } } /* cf11 P2 */ if(n.op==="hand_size"&&!(typeof n.params.n==="number")){ why="hand_size"; return; } walk(it.then||[],depthIf+1); walk(it.else||[],depthIf+1); continue; }
      const f=FX_OPS[n.op]; if(!f||(V2_ONLY_OPS.has(n.op)&&!Number.isInteger((n.params||{}).i))){ why="blok "+n.op+" niezaimplementowany"; return; } /* cf11 P2: prize_mod/shuffle_into_deck tylko z i (v2) – stare flow bez zmian */
/* @endif */
      if(!f(n,kind)){ why="parametry bloku "+n.op+" poza zakresem 4C"; return; }
/* @if cf11 */
      if(n.op==="damage"&&!(n.params&&n.params.b49)) nDmg++; if(n.op==="damage_per") nPer++; /* 49: baza z karty (b49) + nadpisanie w bramce */ if(n.op==="choose_cards") nCh++; } };
/* @else */
      if(n.op==="damage") nDmg++; if(n.op==="damage_per") nPer++; if(n.op==="choose_cards") nCh++; } };
/* @endif */
  walk(tree,0); if(why) return bad(why);
  if(nDmg>1||nPer>1) return bad("wiele bloków obrażeń"); if(nCh>1) return bad("wiele wyszukiwań");
  /* kolejność faz ataku: bloki „obrażeniowe” (D) przed efektami (E); if mieszany niedozwolony */
/* @if !cf11 */
  const FXDS=new Set(["damage","damage_plus","damage_per","flip","once_per_turn","first_turn_ok"]);
/* @else */
/* @if cf11 */
  const FXDS=new Set(["damage","damage_plus","damage_per","flip","once_per_turn","first_turn_ok","ignore_effects","attack_fails","x51d"]); /* cf11 ignore-fx */
/* @else */
  const FXDS=new Set(["damage","damage_plus","damage_per","flip","once_per_turn","first_turn_ok","ignore_effects","attack_fails"]); /* cf11 ignore-fx */
/* @endif */
/* @endif */
  const isD=it=>it.n.cat==="if"?[...(it.then||[]),...(it.else||[])].every(isD):FXDS.has(it.n.op);
  const hasDmg=it=>it.n.cat==="if"?[...(it.then||[]),...(it.else||[])].some(hasDmg):["damage","damage_plus","damage_per"].includes(it.n.op);
  if(kind==="attack"){ let seenE=false; for(const it of tree){ if(isD(it)){ if(seenE&&(it.n.cat!=="if"||hasDmg(it))&&it.n.op!=="once_per_turn"&&it.n.op!=="first_turn_ok") return bad("blok obrażeń po efektach"); } else { if(hasDmg(it)) return bad("mieszany warunek obrażenia+efekt"); seenE=true; } } }
  /* „Then, shuffle your deck” po warunku z wyszukiwaniem: dekompilator wynosi tasowanie poza gałąź – nie wykonujemy takiej karty */
  { const hasCh=it=>it.n.op==="choose_cards"||[...(it.then||[]),...(it.else||[])].some(hasCh); const chk=L=>{ for(let i=0;i<L.length;i++){ if(L[i].n.op==="shuffle_deck"&&i>0&&L[i-1].n.cat==="if"&&hasCh(L[i-1])) return true; if(L[i].then&&chk(L[i].then)) return true; if(L[i].else&&chk(L[i].else)) return true; } return false; }; if(chk(tree)) return bad("tasowanie poza gałęzią wyszukiwania (dekompilator)"); }
/* @if cf11 */
  { const w1=flat0(tree).some(n=>n.cat==="if"&&(n.op==="gate"||n.op==="did"||n.op==="may"))?(window.CF11?window.CF11.checkTree(tree):"CF11 niezaładowane"):""; if(w1) return bad(w1.indexOf("bramka")===0?w1:"bramka: "+w1); }   /* cf11 P1.1 */
/* @endif */
  /* coin_heads/tails tylko po rzucie jedną monetą */
  { const ord=[]; (function w(L){ for(const it of L){ ord.push(it.n); if(it.then) w(it.then); if(it.else) w(it.else); } })(tree); let lastFlip=null; for(const n of ord){ if(n.op==="flip") lastFlip=n; if(n.op==="coin_heads"||n.op==="coin_tails"){ if(!lastFlip||lastFlip.params.until||lastFlip.params.n!==1) return bad("warunek monety bez rzutu 1 monetą"); } if(n.op==="damage_per"&&n.params.each==="heads"&&!lastFlip) return bad("liczba orłów bez rzutu"); } }
  { const dn=flat0(tree).find(n=>n.op==="damage"); if(dn&&(dn.params.mod==="+"||dn.params.mod==="×"||dn.params.mod==="x")&&!flat0(tree).some(n=>n.op==="damage_plus"||n.op==="damage_per")) return bad("obrażenia z modyfikatorem bez bloku bonusu"); }
  /* choose_cards musi mieć move_card (i odwrotnie) */
  const flat=[]; (function w(L){ for(const it of L){ flat.push(it.n); if(it.then) w(it.then); if(it.else) w(it.else); } })(tree);
  if(flat.filter(n=>n.op==="choose_cards").length!==flat.filter(n=>n.op==="move_card").length) return bad("choose_cards bez move_card");
  if(kind==="trainer"&&flat.some(n=>["damage","damage_plus","damage_per","self_damage","damage_to","heal","discard_energy","lock"].includes(n.op))) return bad("blok ataku w Trenerze");
  if(kind==="trainer"&&c&&!(c.c==="T"&&(c.sub==="Item"||c.sub==="Supporter"))) return bad("Trener typu "+(c&&c.sub));
  return {ok:true,why:"",tree,src,ops:[...new Set(flat.map(n=>n.op))]};
}

/* flow-4c-core-end */
/* flow-4cplus-core-start */
/* CardFlow 4C+ – rdzeń: efekty trwające (lasting + listener), tarcze i blokady z rodziny „During your opponent's next turn…”, zatwierdzone vs szkice. */
FLOWX.plus="4C+";
for(const k of ["002b458aa7", "003b87b6c0", "0076083dc0", "00797c1d57", "008eeb8dc0", "00dde582f5", "00ee97387d", "00f1036e16", "011864ea18", "01633d7f33", "0170b93da8", "019d0d3243", "01e1622639", "01f862bdb5", "028c2e35c8", "02d4cca9bc", "02fe708373", "030867b1ec", "030c8724ba", "0349ea08d5", "0356af77f4", "0368362be1", "0377b9655a", "038a28e577", "0407b85d34", "042c1351e9", "0446899541", "045b5b5dc6", "050294c796", "051f0deb3a", "05409c2884", "0576552175", "057ec4befb", "05834d8a13", "05a354943e", "05d3273ea9", "05d5ffb4e5", "05d71978ea", "05da642112", "05e97dba34", "05f95e731a", "0616b97461", "0626420f14", "062a5a09d7", "0636a64405", "064f0c61ce", "0650b9b16a", "068d662798", "06a9e546b6", "07048719c0", "0715ec5759", "076920f9bb", "07746e5276", "07ffb87383", "084cbd8816", "08a5cb9095", "08bd12e891", "08c2b80a03", "08c673ea55", "08cb8786c7", "08fb257382", "08fc6df3a9", "0915e6209a", "0940c9354e", "0946b9b930", "0996252e96", "09d6ef8573", "0a03b0b74e", "0a4dcc2f8e", "0a60efc280", "0a78dc1da0", "0a9ecc3201", "0aa2268cbd", "0aab2db3dc", "0aac2f5d51", "0b44b8a5a6", "0b45513753", "0c34432851", "0c4a7730ca", "0c7f2c1db9", "0c9d4a17eb", "0ca700050e", "0ccc01701b", "0cd3cb94c9", "0ce96040f6", "0cff4c11c2", "0d0b484c55", "0d12f1d41a", "0d76d53d4a", "0d8e1ddc58", "0da38aace8", "0de889ca7e", "0deea1a71a", "0df2ac98f4", "0dfd9574b0", "0e0e02f56f", "0e11714a59", "0e5c0100c2", "0e82768800", "0eca9ab4e9", "0f2acd21ff", "0f73b96855", "0fac34d13a", "0fb2cde2fa", "0fcd012161", "1062455eaf", "107f9b8a3a", "108a0a648f", "10925163c3", "10a51bcd98", "10aa6d9c0f", "10d565c6e6", "11061a0e9c", "11423482f2", "11521b1a45", "115236b082", "119f32be82", "11bd7d31bf", "11ca7f0f73", "11d839ed65", "11d88fd787", "12216f0724", "124e9addba", "1295636b19", "12a965926c", "12cb7a4439", "12e14aab00", "12e16645cb", "131a56291a", "137261293e", "13c673aa88", "13cbb5c55f", "140e4cdc3b", "1436a4b2fd", "14570d3682", "148a755be6", "14d5fe1356", "1531bfecde", "155ea4f506", "1586cc46db", "159101fbb5", "159358a7e4", "159a35777a", "15a01a621c", "15c0485f2e", "15c8ec3e4a", "15eb94ff45", "162073ee0f", "1653382f61", "165e7465fa", "165e7c4fd3", "16d915a51a", "16f68b5bfb", "1732b4e136", "17442a72c5", "175dfb72c7", "17c049c349", "17e3037765", "18045466d7", "182f48acd0", "188bf2e116", "18a02378b3", "18a65ae4cf", "192190664f", "196a660aec", "198a887196", "19bd8240f0", "19fe96547f", "1a240cc340", "1a3aadd21c", "1af9efdfa0", "1b1d35fce6", "1b4238d50c", "1b42c5996c", "1b466d5779", "1b9e17a407", "1baf1efde4", "1bba2fc254", "1bed528c47", "1bf2b14f2f", "1c1fe09f43", "1c252c6e0b", "1c59051eb6", "1c827b1a67", "1c917e5596", "1c957e5c6e", "1cbc7e22f9", "1cc2cfdbb4", "1d0f839e1f", "1d76022881", "1d78267a67", "1d7ddb0709", "1db6465c03", "1e16ccd80f", "1e4e8b89e5", "1e51c8b5dd", "1e55f2ee34", "1f0fa31df1", "1f56ced1de", "1f8091248e", "1fb1b5db2f", "1ffb4fd000", "20128ad77e", "20b037e9b5", "20f44e4253", "20f9466784", "20fed3b211", "210b2171e2", "210f461309", "2127ea54fe", "213360f8d6", "21385ac551", "213fd9deb7", "22019e3d49", "2212d9b614", "2234ceb418", "2240938d52", "2286065e86", "22b40b09ee", "22b4985847", "22ce0c0461", "2313c43a37", "23248ddc00", "2353135e5a", "235b15bef6", "239c9a28c6", "23d407192b", "23d96a25ee", "23df79d316", "23fbaa5bbf", "23fd401a9e", "2447aa448e", "245a3045c0", "245f7ae7ba", "2463cb8474", "24acd629c8", "24d3a58320", "24f0d779b8", "251bf0603b", "253c61b007", "255a5c8afd", "25625464ac", "25737912ed", "25799eea44", "2591899466", "25b1a791ba", "25f32dd7ea", "270de11d7f", "272f7a62d6", "2773bcb704", "279b91bfdf", "27b882a640", "27ccb6263b", "27d08b7ff0", "27d9a85d90", "27f143d5d4", "27fbdb93ab", "283310cba3", "2852710f12", "286a1c411e", "287c322ca1", "289f10c0ef", "28a44779c1", "28ff5e01fc", "292690749b", "29441c31c1", "29686a604c", "2a20f2adf8", "2a5f48fddc", "2a7240b22c", "2ac143ca83", "2aeb791054", "2b1ce99a33", "2b29c15f39", "2b2ab15bac", "2b4308efb4", "2b81cc9cb2", "2b842559a2", "2b86098d30", "2be6dc8952", "2c04b09e1c", "2c2326e555", "2c3781fe72", "2c38d86d40", "2c7c9de104", "2cf5b24a62", "2d2acd037a", "2d37e8512d", "2d9d11fe62", "2db6649d94", "2e3e161020", "2e927e0d67", "2e95421c96", "2edbc4b10a", "2ee5276c9c", "2efb7e39da", "2f10ffa4b7", "2f6f8b8c55", "2f77a8c4b2", "2fdbda7797", "302f4957d8", "3030d24e21", "30b5acbad6", "30ff09215a", "31007acacc", "312a46c07e", "3138a35651", "3168b38dc3", "3171a35407", "3206788e18", "320b7a682b", "3221a0503e", "322494b37f", "322d55a086", "323630f22b", "32b3373d7d", "32b94e85b8", "330e33e0ad", "335008b614", "337384d20c", "337477fc88", "337e84db93", "3389136a66", "338ab56261", "3392b33c12", "33b9989a4a", "33c5821a38", "33e97fb0a3", "33ed623f18", "33f203d29c", "33f8896d30", "341dd94599", "3454f677f0", "34db32d55c", "350ed5d78c", "352e6b4688", "35776a7bda", "358be2c507", "35a3076e9c", "35e9a3577c", "35ffd9c6ca", "361c1e2d8e", "364479e232", "365c2e307b", "367a228a7f", "36e8aebb64", "36fe88442c", "3711012d73", "371496c2fd", "3727093612", "37397ba984", "373c53afe7", "3765832812", "3792e495ba", "37bd2f3e43", "37cb61bc0a", "37cc6f94f9", "382ccdf09c", "3852fd0f9e", "388d2dd793", "389569cea6", "38f37ba6b5", "3933f84185", "396d7b468c", "39f50380c9", "3a3a4b159d", "3a3c0613d1", "3a3eadfdc0", "3a58ace211", "3a71bccb14", "3a7da0e9c1", "3adcf62323", "3ae4d6c0e4", "3aeee46479", "3b6ed02970", "3b75513bd1", "3bed03509b", "3c0d7926a0", "3c81fa64f8", "3cfe0891dd", "3d02a8c633", "3d94ae67db", "3db84e9070", "3decbec979", "3df2358941", "3e2cd207ea", "3e3972da6b", "3e66c939a5", "3e72c5fb79", "3e943877a1", "3e956eb72a", "3eb7ae6505", "3ecd194666", "3ef70c8f42", "3f18c7e362", "3f2f5391da", "3f8cf9e195", "3fcdb54077", "4052679018", "40541fd893", "409ae76650", "40a4ad4bb7", "40b54b17bb", "40e371bb42", "40faf661fa", "4111533687", "4114e73f0b", "41202ac352", "41213e0fcf", "41608a5b36", "4174310f06", "418f86ec40", "41e21f1974", "41e2cf1956", "421e5b45c4", "42389d862f", "42867cbdb7", "4312152d04", "4363cd6668", "437aa71067", "438bbe8725", "43c00689a4", "445e25381c", "445e7a267f", "445e87e499", "446b311cca", "446ee9ce07", "44919a1a2a", "453d6f83c6", "45623de707", "45aaa42efb", "45c2ffacb5", "45c846ccb6", "45c8b81c31", "45d9158860", "45de1b3b6f", "45e03022db", "45f9792b68", "4600a5246e", "461e2946ae", "462ec5d03d", "46716f7514", "4687b98b4c", "46b17ae844", "46b61c8593", "46bbc951ae", "46c17aea8f", "4735991159", "4776d25b8f", "479577953a", "479bbce47c", "47ad429a15", "47d687673c", "47df5f9c25", "47e26a3d2a", "480c9c551a", "482b52d680", "482df57f8b", "483c5e16a7", "4858b9a553", "48658a1a0a", "48a210b1ae", "48dbc2b7d7", "48eae0f48f", "49155efcca", "495f811331", "4971ecdcbf", "49ab701ee0", "49f778adec", "4a03da839a", "4a08a734b6", "4a112f5baa", "4a115f5fde", "4aab6352ca", "4abc3de909", "4ae1c98a09", "4af087b8fc", "4b0c725a27", "4b18a1ce54", "4b1c4385e9", "4b5d4b60f4", "4b5dc62914", "4ba2c15cf0", "4bb95deddc", "4bc7a887f7", "4c4f49db7f", "4cae7b0ade", "4cc53c2ce7", "4cd0a65e0a", "4cfbd0f6d4", "4d136c0c91", "4d211dc304", "4dcf08e457", "4e0a7884e3", "4e412170d3", "4e65a43959", "4e93064672", "4ed20062cf", "4ee926b239", "4f6fd03f49", "4f9ba527d1", "4fa01be20b", "4fbb7ff99d", "4fcdcd9b37", "4fd28f0307", "4fd4edb429", "4fe0ffb4cc", "50161c9ab0", "5044519422", "5076bb3e29", "50887d57df", "5097c76c4f", "50b1640865", "510a09b906", "51302c6947", "5175db75ce", "51a5063faf", "51cbf1acb6", "51d8bc08fe", "51e388ff61", "520f1a779a", "521a2f070a", "525895adb0", "529ebdc4c8", "52dcbb7169", "53142df615", "532750ff4d", "532aa78b44", "534a5a086f", "534f544d2b", "536d56ff9e", "536d818145", "53799a657c", "53dc2ac510", "53e86c3c94", "541b4a97f7", "543bbf19a1", "5471d9168e", "5493317ed7", "54c465ca5a", "54d0f5bc59", "54e48d95b8", "555828d95b", "556023ae91", "562bb6b484", "56f1fe687d", "56ff260e79", "5717347960", "57b37f7d9d", "582266e3f3", "584b6a8ae7", "585487cd2d", "58632478a7", "58a694639e", "58a6f3f4e2", "58d41864a8", "58f2d5360c", "5940e4244c", "59455142bd", "59a24982d2", "59f337579b", "59f6d732b0", "5a181b5484", "5a4006b432", "5a83d6af0f", "5a96d0109a", "5a98c201ed", "5aa3ae91e7", "5ad9fee0b7", "5af7e5326c", "5b091256ed", "5b1b0740c5", "5b24e53b64", "5b3e6e3ca4", "5b475c591f", "5b8b56d8fa", "5b8fe289d5", "5bbf4faf5b", "5bf4696777", "5c0afa3218", "5c3e9078c0", "5c6f789feb", "5c7182bc58", "5cb70d1abe", "5cc515d02f", "5d6517752a", "5d8fcdc1ca", "5dc4381900", "5dc5267e3f", "5dd993cc01", "5ddc9718d5", "5de67360d4", "5deeecfd1d", "5df2c3e09f", "5e0261796e", "5e0b6dd032", "5e112b0f95", "5e1e8b34c9", "5f294ff646", "6019bd6805", "601be7c105", "60340bb9c8", "6035861cd8", "603f372796", "6057a4ef36", "605ee767e6", "607c225c14", "607d3ef8ce", "60b0130b4b", "613608760a", "6142d7f447", "61ad4d1835", "61bcca6777", "620e3a39cb", "623151a569", "624327caea", "6244b36c7c", "626c4e4352", "6281eec2ae", "628a9f0275", "62b8e8b4a7", "62c5031c16", "62c8bdd9df", "62d677e94f", "62f961b46b", "63261ced45", "6360ca026e", "63833c2cb1", "6398a36860", "641e731b04", "6422ae5f66", "6425ca8dd1", "6433e9718f", "64a65d6d81", "650dd2f62b", "653ba5b273", "65b184cdbd", "65be581a99", "65bfb3457f", "65d6838320", "660bf85ba3", "6632ec285c", "666e05527a", "66878ab0e4", "66d37c49ba", "66dce2cc32", "66df99fea0", "670837a661", "670e9bd234", "6745c2d75f", "67493fb3ad", "6787e0964c", "681b771f7e", "682ff42cf0", "687473b877", "6891002057", "6897064c25", "68ab909385", "68c63a2ee2", "68c91a4da1", "691ae1b0e5", "6963191c54", "6978df84e1", "69800ce20d", "69b939cd68", "69ebea053d", "6a4c362317", "6a4f19edb5", "6ab9bb6c69", "6b678d1b43", "6b6b337d5e", "6ba4ec36b9", "6ba749b1ed", "6be3346787", "6c0a1f499a", "6c1f13c5d7", "6c2bc456a1", "6c488b22f3", "6c9a7a952d", "6cb7b54346", "6d2c3a1baf", "6d3242dc28", "6d352731a9", "6d3910e61d", "6d3a931966", "6d3b8c2d86", "6d7e97fa63", "6da33e330f", "6de0dd2af7", "6dfee0d1fd", "6e0945ccbb", "6e932ab6d7", "6e94d8bb80", "6e9e57afe7", "6ea3504bfc", "6eb1645876", "6ef79b5bf6", "6f1f46d3e5", "6f8b6e5f48", "6fbe3a0ea8", "6fc6cbf975", "701c484672", "7045b89424", "7068c5eea7", "709b24db69", "70ac0350ba", "70b7b72101", "70b9c1d74a", "70fcc98f18", "711675b59a", "713fa823c4", "719bb9c9f6", "71aecf527d", "71ca9c1f00", "71dbb7dd73", "71f81973c2", "72347f9bb2", "723f4b111a", "72546a0906", "72a350476a", "72b950e612", "72d70bffc1", "731a91bd8b", "7377cea79b", "73cd5513dd", "73fdca2505", "7426fde9d6", "743671dd77", "745d796a22", "74c938b58d", "74dc7449dc", "75368298e9", "7538f9ec7e", "7546711615", "7550ef2380", "755bb3b3c2", "7569da4716", "75eb81aacd", "7605ecba8a", "762a3a49fd", "7702f68afa", "771f5c5b74", "773074bc70", "776d4205eb", "778182a7d1", "77b85cfd74", "77e26ddbb9", "77ea6a469a", "7806c75199", "78401e677a", "78c68dec5d", "78e44a4d1d", "791d9e3cd5", "79396cc425", "79418157c0", "7973d78d93", "797a058a1b", "79da1d5cca", "79e33a6bf3", "7a1a4dcf0f", "7a25738c70", "7a2d9a1c0d", "7a68e30461", "7a978339e4", "7aa9531f7e", "7ab4feefbe", "7ae17bc34a", "7aea0fa5fa", "7b07240b82", "7b1103d8f0", "7b17cd941b", "7b18dd7ca1", "7b66821c9d", "7b6a17750a", "7b7b274b74", "7b82a92fc0", "7b94bd9966", "7bb7b7e7eb", "7bede87f78", "7c3d83faa2", "7c4c3c7e47", "7c7c8f6ad5", "7c82214e3d", "7c964d1bde", "7cad69fbc5", "7cb4beb3b0", "7cd4a13aa1", "7ceb6eb136", "7d23014029", "7d2a89610d", "7d40f740c9", "7d434b0a28", "7d5a97d378", "7d6ce5e17d", "7d6e9a32d5", "7d76765e59", "7d9e089448", "7de29efc4d", "7e2632093c", "7e587a17a9", "7e65dc5090", "7e7cee4711", "7f2634781d", "7f32630927", "7f41bf3001", "7f7f058341", "806c4a3fc2", "80762b97b6", "809e06a398", "80adaf3999", "80b2a8ebc0", "80d047e9a5", "811215a1a8", "8122c95261", "81232a0340", "813af77003", "818de9287f", "81b567c14a", "8210fa2a2f", "823d2b1443", "8243fea96c", "826a557fba", "828f39b477", "82c1d1efc8", "82d3704e6e", "82dce27bb6", "82f0fba5dd", "8300f9133e", "830ab5978a", "83328687c9", "83d9f8fd59", "841f9c9838", "84431649f7", "84792d6230", "849d19f699", "84f0f278e4", "85000bf89c", "856ed5d07e", "85ad404c63", "85dfa9a3d8", "8611125eaf", "861d2acdb6", "86d18aae93", "86e059f6ff", "86e1d6f33f", "86e8abd57e", "86eb090243", "86fc35fcb1", "872f0c6642", "87ba16a76a", "87d2a4b3f2", "87da6ec2e6", "88f3e78e01", "896fc775df", "89d6708b8e", "89e0c770d0", "89ee5d7dcd", "89faac75ec", "8a20ff95b4", "8ad270ad80", "8ad6c12c98", "8b57769fe5", "8b584d844d", "8b8f112935", "8b97611340", "8b9b0dc0df", "8b9dc9e83a", "8bba2759f1", "8bf7bf809a", "8bfd341e91", "8c019d8ada", "8c745b2787", "8ca20acb82", "8cc8d26985", "8cd1d9230e", "8d00873ec2", "8d100fb7b4", "8d28ba7396", "8d91577643", "8d91f89125", "8d9d83c9a8", "8db78d2335", "8dd81be137", "8e1c07b309", "8e1e8d511e", "8e6d7dc9d5", "8eb0c5b3a7", "8eb9e1e697", "8ebde57548", "8edf513fa1", "8f02fdba92", "8f05a36d3b", "8f25c9ada3", "8f3b524c3a", "8f41334a18", "8fc1288a3c", "8fc6e26ac2", "8ff8523e8e", "900c354c53", "90200e8eeb", "905131e27b", "9057c208c7", "906c60541d", "90987884bf", "90b7a96700", "90e24920b9", "91242e8a74", "9149550bed", "9150a3af9f", "9184a1806c", "91bfc35fac", "91c28e910f", "91d5cad38e", "9218afb12e", "9225e496d3", "9227014378", "927a18d5de", "928e010373", "92bd626e8c", "92c23927c7", "92d7a92a12", "92fce8ae3f", "930aa16e1c", "93392165f6", "933e9a0102", "9421ecd3ec", "9443a4484d", "944a877cba", "944ad0987b", "945463679c", "948bffbf65", "94e5605ffc", "94f8979955", "9502edf016", "9505568aeb", "9526c78952", "9557cafb09", "9584f0a944", "95890ec18f", "95a2d4d649", "95a541c7c5", "95bfe3a3bf", "95d1660403", "95f248f733", "960d9b1438", "9619b72c5e", "96615a7bf0", "96a45779fe", "9710418ec5", "97583c464c", "9793008bef", "9815288df4", "981ee04d58", "982d2d5a0b", "983ab34c10", "9861deed74", "98647b292e", "9864e55fae", "9877f5f28d", "989019e082", "98a8e8e271", "98d862590c", "9919d8ee0b", "9956861666", "999f876cfb", "99db8ec695", "99ebb3980d", "9a01fe156b", "9a528e35c2", "9a8a57186c", "9a9013f6e4", "9abf3567b8", "9ac191ce0c", "9ae144a90c", "9b190fbc05", "9b1a8e131a", "9b2eee2001", "9b47fb6f44", "9b4c260a9a", "9b78a4bbe9", "9b7de6f5c5", "9b95600b5b", "9bdb94b134", "9be48e40fd", "9c0414ce4f", "9c70a74ae7", "9cbba721b4", "9d0a4390f0", "9d1d932717", "9d39b5c186", "9db808683a", "9dc7503061", "9de5fc28af", "9e531cbdd3", "9e6357de36", "9e7348f273", "9e7ea526a0", "9eb1af1c50", "9ebc70d6e9", "9ece6c6db4", "9ef31230ee", "9f21d12274", "9f3d171a53", "9f54e346f7", "9f67f0c0f0", "9f6f70a061", "9f7079f05e", "9f8ac82eaa", "9f90df5cee", "9fb9d5fe60", "9ff44b6fce", "a06a328e23", "a0b0eea4c5", "a100a35b90", "a108198a5a", "a11314f944", "a11c570591", "a138bceb8d", "a1a87bdc0c", "a1b217277e", "a1b3f7d178", "a1bb3e635f", "a1e00486c3", "a2093182a8", "a220d0b9fe", "a24810fb6e", "a28094bd15", "a299f377ee", "a2b94a90f6", "a2d3146925", "a338221f87", "a376cbd911", "a3ef1daef7", "a43b3bc658", "a4429e3f18", "a49bbd0c7c", "a4a6ff070e", "a4a76f376c", "a4cd65fc53", "a4d2d11c4c", "a4f9010942", "a51553abec", "a567748f30", "a591b14534", "a5c5716161", "a5ce2a3bb3", "a6376bf2b1", "a677399f6c", "a6875b5ab0", "a68ef7e61a", "a69cf04586", "a6be40e509", "a747a248d9", "a75543ee25", "a77d51b03c", "a787972c16", "a78d2b2924", "a7a3ba6c6d", "a84d863eec", "a86f02b66f", "a8731ba30d", "a8b1ca2253", "a90688fdf8", "a90a807fad", "a90e75e0df", "a91815f0e0", "a9483dffb7", "a9708cccd5", "a9d5723729", "a9da380d00", "a9dcfef6c0", "a9f1a4f0b6", "aa0d8c161c", "aa5704563a", "aa5e88e348", "aa6243e429", "aa949e14ca", "aabdd43820", "aadd7c4aa1", "aaf49c1c9d", "ab153b648f", "ab1a24f64d", "ab39584cc4", "ab61410fc4", "ab832785c2", "ac01ce4ecb", "ac340e9cbf", "ac6aadd162", "ac959edee9", "acc9a9b9b2", "acdba1f551", "ad07191407", "adbbe390cd", "adfe720076", "ae319596ee", "ae821b25b5", "aeaf5a929c", "aecabf9f12", "aee90d7451", "af61cd73fe", "afb664d088", "afc879870c", "b007944e1d", "b0432987f4", "b0695ea615", "b0898f1477", "b09e1f5d0d", "b0a11e5a68", "b0d811b376", "b14af9bd1e", "b159cf3f85", "b15f6c5ec0", "b164cd0ac6", "b171075e49", "b19dd0b6a0", "b1cc8cf888", "b1deaff9ab", "b202729609", "b26b5e28bb", "b270fbf708", "b29f249948", "b31cb8ccbb", "b322266cb0", "b32a9ac2ac", "b34bd02639", "b3cef37e8e", "b3d8d8df97", "b42a618288", "b44ce1b370", "b450012e66", "b4d1ccf22a", "b4f8c96904", "b507363d96", "b54292308f", "b58baa6c09", "b5f90601ee", "b6419039c2", "b68053efb6", "b6c740f76c", "b6de39d848", "b70992a017", "b72d89a0e4", "b73d2a4d5c", "b7473f1102", "b74a60be5d", "b75c88133f", "b79465040d", "b79cbc62dd", "b7b0e6b4ba", "b825ec4149", "b85ed9cc3a", "b884cb1e10", "b91b71f2d2", "b92f2f2ee4", "b9473b7a74", "b95aff42cd", "b96a596281", "b9969be0a2", "b9a114e36c", "b9e578f3bb", "b9f97ba4c0", "b9f99da716", "ba1e1e7c3f", "ba43d4bf97", "ba52e14f96", "ba64b794cf", "bafb951712", "bb251f0bc5", "bb2d45e321", "bb6458f86f", "bb9d05506a", "bbbd9fb9d7", "bc417865e7", "bc6cca74e9", "bc7ca3f8d6", "bca682fd9b", "bccd318f03", "bce3a3d33f", "bd20705d3a", "bdd7907fec", "bde1e48999", "bde4ad1e13", "be18dc81ea", "be4bb6ced7", "be4c3ea0c5", "be88c91dca", "beb9a6a129", "bee130a2d0", "bee3c5e295", "bf03e57501", "bf8509a986", "bfa98b73ff", "bfabc6e321", "bfdd63103c", "c011bf1f75", "c02d8400d3", "c06b8ead84", "c08ee090da", "c0d6f24b1c", "c0e5502ef0", "c0f9a66b8c", "c0f9b00a8c", "c137140843", "c1ac605233", "c1b43a6388", "c1caf36a0d", "c1da9504f7", "c213da4006", "c21a2193e7", "c25788352b", "c2962bc764", "c30e484d63", "c3129d0256", "c391c28b38", "c43176bea8", "c4545e144e", "c460efdf71", "c46ef86b2a", "c47c3f6a36", "c486377182", "c4a80798a1", "c4cd829444", "c5060f82e8", "c513c7712f", "c52aa07b30", "c537562a19", "c551f94251", "c58fe3d7ee", "c5afc983a4", "c5b82460b3", "c5e3842466", "c5fe2985a6", "c64e7ba7c0", "c64ecce34d", "c6945a73de", "c69dda532a", "c6b3127480", "c6c5c02c96", "c6dcffb311", "c7115dafd3", "c767a6abd0", "c7909eabe1", "c81c11d41e", "c886fabfd8", "c8f27e2bf1", "c8f8498326", "c9043e9da4", "c9354f7407", "c95bcce677", "c99b3baffd", "c9dabdb537", "c9f7bf4f38", "ca2a3eb15d", "ca4bc71479", "ca6b375160", "cafc0954ba", "cb067b47b4", "cb23089455", "cb390c28c8", "cb4b61d008", "cb72795bde", "cb93776647", "cbe4fb2986", "cc033de7ba", "cc172887f9", "cc4871e60f", "cc53d7532d", "cc84b0bea7", "cc8e71833b", "ccc74c64af", "cd1afdbfa6", "cd1c54de2d", "cd4bb1ee1e", "ce32327684", "ce33bff2c8", "ce4e10935a", "ce7a30ae38", "ce7f4fa593", "cec363e504", "ced9888825", "cf078f5daa", "cf6bbc9d1f", "cfa728bdcc", "cfae8110a8", "cfec6fe7bf", "d02978e64c", "d03ac41e8b", "d055bac0fd", "d06d71e429", "d0caa3fd2c", "d0e72c6df4", "d17e8306c8", "d1899e7605", "d1ed71bd77", "d1f34ed49f", "d20a3fb0a2", "d243c28d65", "d253577a98", "d262ee3e30", "d26917f657", "d269819f65", "d29859fb9f", "d2b57463cb", "d328b5aedc", "d339fe12e9", "d3772cc57c", "d40ab86c33", "d448128dfa", "d48f46effd", "d49d7baba6", "d5691479d7", "d56ade3f27", "d571a3f0ca", "d57f9002c2", "d59f4f7945", "d5aec4ea78", "d67f4096f4", "d6b74f4b9d", "d7bf84e144", "d7dd3efc8f", "d836e80a43", "d838eb13ac", "d8462fb006", "d854422141", "d85538ece0", "d8944bdfa8", "d8b21e71a2", "d8bb3d0f2d", "d8c4f30c37", "d8c607dc9a", "d91d36d3ac", "d928c9b1c6", "d932416dd1", "d935c84275", "d94ccbdfec", "d9917dcd80", "d9bc078a62", "d9de4cd58f", "d9e56faa1d", "d9e690fcc9", "da132b0a2e", "da2b73aa6e", "da4426151f", "da5607323b", "da6fb25675", "dae030f15b", "db06d9e1e0", "db25e8d9ae", "db27438fb1", "db3e7e103a", "db8f50fa49", "db9ec1d248", "dbb0d3ebb3", "dbc9ee3c77", "dbd19da8f0", "dc04de3cc8", "dc13767335", "dc1a1d4102", "dc413cd37b", "dc5196c0f1", "dc5daf7840", "dc6010b69e", "dcdfe98005", "dcf0660114", "dd32388372", "dd4006eb6c", "dd45114ad6", "dd787feb85", "dd86bb871a", "dd9ddd1357", "dda858dced", "de0fe59a0e", "de4fc84521", "de55c8c6ad", "de57534fe2", "de9208c436", "dea3edc1ec", "dec9e52b43", "ded4afbfac", "df3e216054", "df57c804c7", "df76444d27", "df7bb08946", "dfa138de1e", "dfef6d3ab5", "dff31d8c34", "e0197026b8", "e024844a14", "e03cef6b87", "e04f82c4f9", "e05698ec44", "e0789cb899", "e0ad8ae36f", "e0d3b2063b", "e0e9930a28", "e0f5ed4e65", "e1121b7792", "e199cdcd5a", "e19cb43b81", "e1fc13cf8f", "e2420103f8", "e24efe1f55", "e25b975b63", "e28d5fb282", "e2902cfb2d", "e2d5827613", "e2e0d64c17", "e3128b22e2", "e319ed0d3f", "e32308bd53", "e331b48c75", "e35d038ccb", "e3a453129c", "e3f888480c", "e40346e9b6", "e41d0fb357", "e4ab102cf0", "e4b7e22c36", "e4f3412e90", "e5451ce24d", "e5a67d948a", "e5ba358658", "e5bee93ca5", "e5cf235ea1", "e5ed738f0d", "e635d007ab", "e63815208c", "e641902ac7", "e6eecc8c39", "e6facd5311", "e7718a7f78", "e788789fc8", "e79639643e", "e7c2038232", "e7deb60af4", "e88039a585", "e8ca2012ec", "e981b848c3", "e9d61a3403", "e9e248ba55", "e9f85e9737", "ea531712b9", "eab6c2be4b", "eae2f13b12", "eae9b79746", "eb002d5fd6", "eb01ab165f", "eb3b927e6b", "eb71375c5e", "eb7711eed9", "eb8eff6cbe", "ebc902b8a5", "ebf8f726f9", "ec23fe5e09", "ec9bd7330e", "ecb1bb892d", "ecd31e4a91", "ece597f5fb", "ed3b946efb", "ed80f7bf99", "ed84d87a9a", "ed9b79565c", "edeb3ab357", "ee284ef2b1", "ee2d595f66", "ee4d9032bc", "ee5841c9cb", "ee599e798b", "ee8d397c65", "ee99754b02", "ee9bdcadde", "eeb7a016ef", "eedee1d2a1", "eef1d02c2d", "ef7a9c0b74", "efc852a6c7", "f02a23079d", "f02ecc67c4", "f04cb00fde", "f04d5ef42b", "f0819dd100", "f08de34eab", "f09de5cdc7", "f0bd84e121", "f0c718b3f3", "f0efa873ca", "f10dfee82b", "f115dfcb00", "f13232171d", "f17c89e951", "f1da08be16", "f20ead6bb8", "f212d52a82", "f23caeb07e", "f28bfdd31d", "f2cabb1adc", "f2e8318a8d", "f3469958ab", "f35aafe8c7", "f385b1682f", "f38e8375fa", "f3946d7d8e", "f3acb124c0", "f4458b116e", "f47bf41100", "f486ab87c7", "f497de31f3", "f4d05672f5", "f4d486bc27", "f4e0b85d00", "f4e9c5d8ef", "f4fb223797", "f518ffbec2", "f527e46618", "f535831450", "f5484cca8c", "f54fb6f114", "f58ec27f76", "f5e8770a8e", "f62e1997df", "f6480d007f", "f64d1dbbd7", "f665fbb88d", "f677f61a04", "f6cca4d237", "f6ef535978", "f7382d117c", "f73ea1b238", "f782d5202f", "f7ada9201c", "f7bff15a11", "f7c8259543", "f7f1bb94f2", "f81a88dc51", "f852a9cc67", "f8542f4dbf", "f8b3e9842d", "f8cffb2775", "f9031cf906", "f94511d0be", "f9792bdc1d", "f99407f7fb", "f9d522d52e", "f9d84b2d2a", "f9e755c518", "fa2e4c8286", "fa9bbe0683", "fa9e513bf6", "faa7de4df0", "fb591e1cdf", "fb9ab56e71", "fbe5c5a3b0", "fbe6574ff3", "fbedae1ce7", "fbf604edb2", "fc12168260", "fc2510d0fb", "fc2e24423d", "fc6d159f2b", "fc714fb11f", "fc820fb421", "fd6d2c26ef", "fd850b1ef4", "fd8aed148e", "fdf39a719d", "fe3f801ee2", "fe4af862bc", "fe5f6ee241", "fe8bddfd43", "fe90889b78", "fec04e7ce6", "ff017e890e", "ff62dc14ae", "ff9e912c5d", "ffcca460da", "ffd6afb066", "ffeb2f0c8a"]) FLOWX.test.add(k);   /* lista testowa 4C+ (?flowOn=1) – karty z nowymi blokami */
/* Scalenie wzorca IR  lasting → if damaged_by_attack{listener} → counters{attacker,n}  w jeden blok listen_damaged{n} (kopia efektu, oryginał nietknięty) */
function fxPre(eff){ if(!eff||!Array.isArray(eff.nodes)||!eff.nodes.some(n=>n.op==="lasting")) return eff;
  let nodes=eff.nodes.slice(), edges=(eff.edges||[]).slice(); const by=id=>nodes.find(x=>x.id===id);
  for(const l of eff.nodes.filter(n=>n.op==="lasting")){
    const pr=l.params||{}; if(pr.until!=="opp_turn_end"||pr.bind!=="this_instance") continue;
    const eF=edges.filter(e=>e.from===l.id); if(eF.length!==1||eF[0].out!=="flow") continue; const w=by(eF[0].to);
    if(!w||w.op!=="damaged_by_attack"||!(w.params&&w.params.listener)) continue;
    const th=edges.filter(e=>e.from===w.id); if(th.length!==1||th[0].out!=="then") continue; const cn=by(th[0].to);
    if(!cn||cn.op!=="counters"||!cn.params||cn.params.target!=="attacker"||typeof cn.params.n!=="number") continue;
    if(edges.some(e=>e.from===cn.id)||edges.filter(e=>e.to===w.id).length!==1||edges.filter(e=>e.to===cn.id).length!==1) continue;
    const fused={id:l.id,cat:"effect",op:"listen_damaged",params:{n:cn.params.n,ko:true},st:"ok",x:l.x,y:l.y};
    nodes=nodes.filter(x=>x!==w&&x!==cn).map(x=>x===l?fused:x); edges=edges.filter(e=>e.from!==l.id&&e.to!==w.id&&e.from!==w.id&&e.to!==cn.id); }
  return Object.assign({},eff,{nodes,edges}); }
Object.assign(FX_OPS,{
  listen_damaged:(n,k)=>k==="attack"&&typeof n.params.n==="number"&&n.params.n>=1&&n.params.n<=30,
  shield:(n,k)=>{ const p=n.params||{}; return k==="attack"&&p.who==="self"&&p.turn==="opp_next"&&!p.from&&(p.all===true||(typeof p.less==="number"&&p.less>0&&p.less<=300)); },
  debuff:(n,k)=>{ const p=n.params||{}; return k==="attack"&&p.turn==="opp_next"&&typeof p.lessDamage==="number"&&p.lessDamage>0; },
  lock:(n,k)=>{ const p=n.params||{}; if(k!=="attack") return false;
    if(p.what==="attack"&&p.who==="self"&&p.turn==="my_next") return true;                       /* 4C: ta blokada własnego ataku */
/* @if cf11 */
    if(Number.isInteger(p.i)&&p.who==="defending"&&p.turn==="opp_next"&&(p.what==="status"||p.what==="move_counters"||p.what==="tool_effects")) return true; /* cf11 top8d */
/* @endif */
    return p.who==="defending"&&p.turn==="opp_next"&&(p.what==="retreat"||p.what==="attack"); }  /* 4C+: Obrońca nie może się wycofać / atakować */
});
/* 4C nie wywoływało load() – zapisane flow z serwera nigdy nie trafiały do FLOWX.saved. 4C+: wczytanie przy starcie (nieblokujące; tylko approved:true trafia do gry). */
/* partia (także powtórka, Multiplayer i bot w tle) czeka na komplet kart: inaczej reguły zmieniałyby się w trakcie gry */
FLOWX.rdone=false; FLOWX.ready=(async()=>{ try{ await FLOWX.load(); }catch(e){} FLOWX.rdone=true; })();
let FLOW_CZEKA=0;
function flowGotowe(dalej){ if(FLOWX.rdone) return true; if(FLOW_CZEKA) return false; FLOW_CZEKA=1; try{ toast("Wczytuję karty…"); }catch(e){}
  Promise.race([FLOWX.ready,new Promise(r=>setTimeout(r,8000))]).then(()=>{ FLOW_CZEKA=0; FLOWX.rdone=true; dalej(); }); return false; }

/* flow-4cplus-core-end */
/* flow-4f-core-start */
/* CardFlow 4F – rdzeń (poza silnikiem): kompilacja pasywnych bloków `rule` (Stadion / Narzędzie / zdolność ciągła) + lista testowa kart reguł (?flowOn=1). Wykonanie: flow-4f-engine.js. */
FLOWX.rver="4F";
FLOWX.rtest=new Set(["07011d9283", "0de889ca7e", "111c0c1516", "12e16645cb", "14ac111d32", "1d77384611", "1e4e8b89e5", "225c4401eb", "283310cba3", "2fdbda7797", "30bc48037f", "3525f646d3", "3ae4d6c0e4", "4ae1c98a09", "4d370ec32a", "4fd4edb429", "555828d95b", "593bb26ff9", "59f337579b", "613608760a", "6ba8c995c3", "7b6a17750a", "7d76765e59", "879f9be46c", "9a528e35c2", "9ac191ce0c", "9f9a152d8a", "a537595981", "a84d863eec", "b09e1f5d0d", "cec363e504", "cf29d3b94b", "d571a3f0ca", "d7dd3efc8f", "d9917dcd80", "db1acd2fa3", "db3e7e103a", "dcffb27492", "df7bb08946", "e0197026b8", "e5081f8022", "e79639643e", "e981b848c3", "eae129ff75", "f7382d117c", "f7bff15a11", "ff9e912c5d"]);   /* karty reguł, które przeszły testy równoważności/scenariuszy (aktywne przy W.flowOn / ?flowOn=1) */
FLOWX.rcmp=new WeakMap();
const FXR_WH=new Set(["damage","damage+effects","effects","damage_counters"]);
const FXR_FILT=/^(norb|specialE|tool|hasAbility|v|exv|mega|tera|basic|stage1|stage2|evo|ex|energy:(?:[A-Z]|any)|energy_le:\d+|type:[A-Z](?:\|[A-Z])?|name:[A-Z][\w'’ -]*'s)$/;
/* waliduje jeden blok reguły; zwraca "" gdy silnik 4F go wykonuje, inaczej powód */
/* @if cf11 */
function fxrCheck(n){ const R=n.params||{}; if(R.s35) return window.CF11T35C&&window.CF11T35C.check?window.CF11T35C.check(R):"s35"; /* 35c */ if(!R.target||!R.source) return "brak slotów"; if(R.pre) return "przed Słabością – stary tor";
/* @else */
function fxrCheck(n){ const R=n.params||{}; if(!R.target||!R.source) return "brak slotów"; if(R.pre) return "przed Słabością – stary tor";
/* @endif */
  for(const f of (R.target.filt||[]).concat(R.source.filt||[])) if(!FXR_FILT.test(f)) return "filtr "+f;
  if(R.cond&&!["self_tool","opp_has_ex"].includes(R.cond.k)) return "warunek "+R.cond.k;
  if(R.op==="prevent") return FXR_WH.has(R.what)?"":"prevent "+R.what;
  if(R.op==="reduce") return (R.what==="damage"&&typeof R.n==="number")||(R.what==="retreat_cost"&&typeof R.n==="number")?"":"reduce "+R.what;
/* @if !cf11 */
  if(R.op==="cant"){ if(R.what==="play_card") return R.kinds&&R.kinds.length?"":"play_card bez rodzaju"; if(R.what==="status") return R.sts&&R.sts.length?"":"status bez listy"; return ["retreat","evolve","attack","energy_attach"].includes(R.what)?"":"cant "+R.what; }
/* @else */
  if(R.op==="cant"){ if(R.what==="play_card") return R.kinds&&R.kinds.length?"":"play_card bez rodzaju"; if(R.what==="status") return !R.sts||(Array.isArray(R.sts)&&R.sts.length)?"":"status bez listy"; return ["retreat","evolve","attack","energy_attach","move_counters","tool_effects"].includes(R.what)?"":"cant "+R.what; } /* cf11 top8d */
/* @endif */
  return "op "+R.op+" poza silnikiem 4F"; }
/* karta → {ok,why,rules:[{R,kind,trig,name}],names:Set(nazwy zdolności ciągłych)} albo null (brak efektów pasywnych) */
FLOWX.ruleOf=function(c,flow){ if(!c) return null; const F=flow||this.saved.get(c.k)||(typeof window.cardToFlow==="function"?window.cardToFlow(c):null); if(!F||!F.effects) return null;
  let hit=this.rcmp.get(F); if(hit!==undefined) return hit;
  const rules=[], names=new Set(); let any=false, why="";
/* @if cf11 */
  for(const e of F.effects){ if(!["stadium","tool","ability","energy"].includes(e.kind)) continue; const nodes=e.nodes||[], tr=nodes.find(n=>n.cat==="trigger"); if(!tr||tr.op!=="passive") continue;
/* @else */
  for(const e of F.effects){ if(!["stadium","tool","ability"].includes(e.kind)) continue; const nodes=e.nodes||[], tr=nodes.find(n=>n.cat==="trigger"); if(!tr||tr.op!=="passive") continue;
/* @endif */
    any=true; const cnd=(tr.params||{}).cond; if(cnd&&cnd!=="self_in_active"&&cnd!=="self_on_bench"){ why="wyzwalacz "+cnd; break; }
    const rest=nodes.filter(n=>n!==tr); if(!rest.length){ why="pusty efekt"; break; }
    for(const n of rest){ if(n.cat!=="rule"||n.st!=="ok"||n.loose||n.op!=="rule"){ why="blok "+n.op+(n.loose?" (luźny)":""); break; } const w=fxrCheck(n); if(w){ why=w; break; } rules.push({R:n.params,kind:e.kind,trig:cnd||"",name:e.name}); }
    if(why) break; if(e.kind==="ability") names.add(e.name); }
  hit=!any?null:why?{ok:false,why,rules:[],names}:{ok:true,why:"",rules,names}; this.rcmp.set(F,hit); return hit; };
/* wszystkie karty z zaliczonym pasywnym flow reguł (do listy testowej) */
FLOWX.ruleCards=function(){ const out=[]; for(const c of (typeof CARDS!=="undefined"?CARDS:[])){ const r=this.ruleOf(c); if(r&&r.ok) out.push(c.k); } return out; };
Object.assign(FX_OPS,{
  counters:(n,k)=>k==="attack"&&typeof n.params.n==="number"&&n.params.n>=1&&n.params.n<=30&&["opp_active","opp_bench:all","my_bench:all","self"].includes(n.params.target)
});

/* flow-4f-core-end */
/* flow-4g2-core-start */
/* 4G-2: kompilacja efektu z blokiem choice (jeden choice na najwyższym poziomie, opcje płaskie). Walidacja: każda opcja jako zwykły liniowy efekt przez kompilator 4C. */
function fxCompile(c,eff,src){
  if(!eff||!Array.isArray(eff.nodes)||!eff.nodes.some(n=>n.cat==="choice")) return fxCompile0(c,eff,src);
  const bad=why=>({ok:false,why,tree:null,src});
  if(eff.kind!=="trainer") return bad("choice tylko w Trenerach");
  const by={}, out={}; for(const n of eff.nodes) by[n.id]=n;
  for(const e of eff.edges){ if(!by[e.from]||!by[e.to]) return bad("krawędź do nieistniejącego węzła"); (out[e.from+"|"+e.out]=out[e.from+"|"+e.out]||[]).push(e.to); }
  const tr=eff.nodes.find(n=>n.cat==="trigger"); if(!tr) return bad("brak wyzwalacza");
  const seen=new Set(); let why=null;
  const chain=(from,o)=>{ const L=[]; let cur=(out[from+"|"+o]||[])[0];
    while(cur){ if(seen.has(cur)){ why="cykl w grafie"; return L; } seen.add(cur); const n=by[cur]; const it={n,then:null,else:null};
      if(n.cat==="if"){ it.then=chain(n.id,"then"); it.else=chain(n.id,"else"); }
      if(n.cat==="choice"){ it.opts=[]; for(let i=0;out[n.id+"|opt"+i];i++) it.opts.push(chain(n.id,"opt"+i)); }
      L.push(it); cur=(out[n.id+"|flow"]||[])[0]; }
    return L; };
  const tree=chain(tr.id,"flow"); if(why) return bad(why);
  if(seen.size!==eff.nodes.length-1) return bad("węzły poza łańcuchem");
  const cis=tree.map((it,i)=>it.n.cat==="choice"?i:-1).filter(i=>i>=0); if(cis.length!==1) return bad("dokładnie jeden choice na najwyższym poziomie");
  const ci=cis[0], ch=tree[ci]; if(ch.n.params&&ch.n.params.mode&&ch.n.params.mode!=="one") return bad("choice: tryb "+ch.n.params.mode);
  if(!ch.opts.length||ch.opts.some(L=>!L.length||L.some(it=>it.n.cat==="if"||it.n.cat==="choice"))) return bad("opcje choice muszą być płaskie");
  for(const L of ch.opts){ const seq=[tr,...tree.slice(0,ci).map(i=>i.n),...L.map(i=>i.n),...tree.slice(ci+1).map(i=>i.n)]; const edges=[]; for(let i=1;i<seq.length;i++) edges.push({from:seq[i-1].id,out:"flow",to:seq[i].id,in:"flow"});
    const r=fxCompile0(c,{kind:eff.kind,nodes:seq,edges},src); if(!r.ok) return bad("opcja: "+r.why); }
  const ops=new Set(["choice"]); (function w(L){ for(const it of L){ ops.add(it.n.op); if(it.then) w(it.then); if(it.else) w(it.else); if(it.opts) it.opts.forEach(w); } })(tree);
  return {ok:true,why:"",tree,src,ops:[...ops],choice:true}; }
for(const k of ["2f630f4668"]) FLOWX.test.add(k);
/* flow-4g2-core-end */
/* @if cf11 */
/* @include js/cf11/core.js */
/* @include js/cf11/res.js */
/* @include js/cf11/scale.js */
/* @include js/cf11/req.js */
/* @include js/cf11/mv.js */
/* @include js/cf11/ls.js */
/* @include js/cf11/f30.js */
/* @include js/cf11/f31.js */
/* @include js/cf11/f32.js */
/* @include js/cf11/f32b.js */
/* @include js/cf11/f33.js */
/* @include js/cf11/f35c.js */
/* @include js/cf11/f45.js */
/* @include js/cf11/f34.js */
/* @include js/cf11/f35b.js */
/* @include js/cf11/f35.js */
/* @include js/cf11/f36atk.js */
/* @include js/cf11/f37.js */
/* @include js/cf11/f38a.js */
/* @include js/cf11/f40.js */
/* @include js/cf11/f49.js */
/* @include js/cf11/f44.js */
/* @include js/cf11/f44b.js */
/* @include js/cf11/f48.js */
/* @include js/cf11/f53.js */
/* @include js/cf11/f43.js */
/* @include js/cf11/f43b.js */
/* @include js/cf11/f51.js */
/* @include js/cf11/f42.js */
/* @include js/cf11/f50.js */
/* @include js/cf11/f41.js */
/* @include js/cf11/f39.js */
/* @include js/cf11/f52.js */
/* @include js/cf11/evolve.js */
/* @endif */

/* fix-lasting-ends */
/* @if !cf11 */
function lsEnd(f){ if(!f) return; for(const k of ["ram","guard","weak","scr","sand","sandN","trap","ls"]) if(f[k]!=null) delete f[k]; if(f.shield&&f.shield.a1) delete f.shield; if(f.att) f.e=f.att.flatMap(x=>provOn(x,f.c)); /* inna karta na wierzchu (ewolucja, cofnięcie): Energia specjalna może dawać co innego, np. Ignition {C}{C}{C} na ewolucji */ }
/* @else */
/* cf11 P5 – kontrakt: lsEnd kasuje też f.ls (wpisy ogólne przypięte do instancji); NIE kasuje rest/restA (U1: osobny ticket) */
function lsEnd(f){ if(!f) return; for(const k of ["ram","guard","weak","scr","sand","sandN","trap","ls","cfLk"]) if(f[k]!=null) delete f[k]; if(f.shield&&f.shield.a1) delete f.shield; if(f.att) f.e=f.att.flatMap(x=>provOn(x,f.c)); /* inna karta na wierzchu (ewolucja, cofnięcie): Energia specjalna może dawać co innego, np. Ignition {C}{C}{C} na ewolucji */ if(f.rest!=null&&f.rest!==-1) f.rest=-1; if(f.restA!=null) delete f.restA; /* cf11 fala2 U1 */ }
/* @endif */
function makeGame(A,B,seed,log,opt){
/* @if !cf11 */
  opt=opt||{}; let r0=rng32(seed); let rN=0, ACTR=null, LA_IN=0, LA_REC=null; /* look: r0 odtwarzalne z rN */ const tyR=s=>(ACTR==null||ACTR===(opt.human||0)||typeof s!=="string")?s:gbTy3(s), r=()=>(rN++,r0()), oops=(p,k)=>p.W[k]>0&&r()<p.W[k], lg=log?(s=>{ if(!LA_IN) log.push(tyR(s)); }):null, nm=c=>c?esc(c.n):"puste"; let STAD=null; const toolFx=c=>(STAD&&STAD.c.n==="Jamming Tower")?{}:TOOLFX0(c);
/* @else */
  opt=opt||{}; let r0=rng32(seed); let rN=0, ACTR=null, LA_IN=0, LA_REC=null; /* look: r0 odtwarzalne z rN */ const tyR=s=>(ACTR==null||ACTR===(opt.human||0)||typeof s!=="string")?s:gbTy3(s), r=()=>(rN++,r0()), oops=(p,k)=>p.W[k]>0&&r()<p.W[k], lg=log?(s=>{ if(!LA_IN) log.push(tyR(s)); }):null, nm=c=>c?esc(c.n):"puste"; let STAD=null; const toolOff=c=>(STAD&&STAD.c.n==="Jamming Tower")||(RUL.armed()&&RUL.cantAny("tool_effects"))||(c&&P.some(q=>q&&all(q).some(g=>g.tool===c&&g.cfLk&&g.cfLk.tool_effects>=T))); const M35=new Set(); const toolFx=c=>toolOff(c)||M35.has(c)?{}:TOOLFX0(c); /* 35c */ /* cf11 top8d */
/* @endif */
  const mk=(S,i)=>({i,S,X:S.X,deck:(opt.noShuffle?S.list.map(c=>c&&typeof c==="object"?Object.assign({},c):c).reverse():shuffleArr(S.list.map(c=>c&&typeof c==="object"?Object.assign({},c):c),r)), /* p5-battle-academy */hand:[],discard:[],prizes:[],act:null,bench:[],sup:-1,att:-1,ret:-1,stad:-1,taken:0,mull:0,name:S.name,W:Object.assign({},BOTW,S.W||{})});
/* @if fix_fossil */
/* @if fix_fossil2 */
  const P=[mk(A,0),mk(B,1)]; /* issue-6, #16: skamieliny wg tekstu karty */ let FOSP=null; const FOSTY={C:"Colorless",G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal"}, isFos=c=>!!c&&c._fos===1, fosX=c=>isFos(c)?c._fosX:null, fosIn=c=>c===FOSP||P.some(q=>q.act&&q.act.c===c||q.bench.some(g=>g.c===c)); for(const q of P) for(const c of q.deck){ const m=c&&c.c==="T"&&c.sub==="Item"&&(c.e||"").match(/^Play this card as if it were an? (\d+)-HP Basic \{([CGRWLPFDM])\} Pokémon/i); if(!m) continue; const tx=c.e||""; Object.defineProperty(c,"_fosX",{value:{t:FOSTY[m[2].toUpperCase()],ret:/\bcan\'t retreat\b/i.test(tx),sc:/can\'t be affected by any Special Conditions/i.test(tx),di:/you may discard this card from play/i.test(tx)}}); Object.defineProperty(c,"_fos",{value:1}); for(const [k,on,off] of [["c","P","T"],["sub","Basic","Item"],["stage","Basic",undefined],["hp",+m[1],undefined],["t",[c._fosX.t],undefined],["rc",0,undefined],["_S",{},c._S||{}],["_sup","",c._sup||""]]) Object.defineProperty(c,k,{enumerable:true,configurable:true,get:()=>fosIn(c)?on:off}); }
/* @else */
  const P=[mk(A,0),mk(B,1)]; /* issue-6: skamieliny */ let FOSP=null; const isFos=c=>!!c&&c._fos===1, fosIn=c=>c===FOSP||P.some(q=>q.act&&q.act.c===c||q.bench.some(g=>g.c===c)); for(const q of P) for(const c of q.deck){ const m=c&&c.c==="T"&&c.sub==="Item"&&(c.e||"").match(/^Play this card as if it were a (\d+)-HP Basic \{C\} Pokémon/i); if(!m) continue; Object.defineProperty(c,"_fos",{value:1}); for(const [k,on,off] of [["c","P","T"],["sub","Basic","Item"],["stage","Basic",undefined],["hp",+m[1],undefined],["t",["Colorless"],undefined],["rc",0,undefined],["_S",{},c._S||{}],["_sup","",c._sup||""]]) Object.defineProperty(c,k,{enumerable:true,configurable:true,get:()=>fosIn(c)?on:off}); }
/* @endif */
/* @else */
  const P=[mk(A,0),mk(B,1)];
/* @endif */
  for(const q of P){ let a0=null; Object.defineProperty(q,"act",{enumerable:true,configurable:true,get(){ return a0; },set(v){ if(a0&&a0!==v&&a0.st) a0.st=null; a0=v; }}); } // zejście z miejsca Aktywnego zdejmuje stany specjalne
  { const SR={get c(){return STAD},get T(){return T}}; for(const q of P) Object.defineProperty(q,"sr",{value:SR,enumerable:false}); }
  const all=p=>p.act?[p.act,...p.bench]:p.bench.slice();
  const li=(p,c)=>c&&p.X.lineIdx[c.n]!=null?p.X.lineIdx[c.n]:-1;
  const isBasic=c=>c&&c.c==="P"&&c.stage==="Basic";
const cindExp=c=>!!(c&&c.c==="P"&&(c.ab||[]).some(a=>/^If this Pokémon is in your hand when you are setting up to play, you may put it face down in the Active Spot/i.test(a.e||""))), isSetA=c=>isBasic(c)||cindExp(c); /* seria 63: Explosiveness */
  const adrena=f=>(f.e||[]).includes("Darkness")&&/If this Pokémon has any (?:\{D\}|Darkness) Energy attached, it gets \+100 HP/i.test(f.c._sup||"")&&!wtOff(f)?100:0; // seria 23: Okidogi
  const gutsy=f=>{ const z=(f.c._sup||"").match(/^If this Pokémon has any Special Energy attached, it gets \+(\d+) HP/i); return z&&!wtOff(f)&&f.att.some(x=>x&&x.c==="E"&&!x.basicE)?+z[1]:0; }; /* seria 120: Tyrannically Gutsy */
/* @if cf11 */
  const hpOf0=f=>(f.c.hp||0)+(FAN_PAS.n?fanSuma(ownP(f),"hp",f):0)+gutsy(f)+(f.c.stage==="Basic"&&STAD&&STAD.c.n==="Lively Stadium"?30:0)+adrena(f)-(f.c.stage==="Stage 2"&&STAD&&STAD.c.n==="Gravity Mountain"?30:0)+(f.tool?(toolFx(f.tool).hp||0)+(toolFx(f.tool).hpN&&f.c.n.startsWith(toolFx(f.tool).hpN.name+" ")?toolFx(f.tool).hpN.n:0):0)+f.att.reduce((n,x)=>n+eHp(x,f.c),0)+((f.c.ab||[]).some(z=>/^If this Pokémon has 6 or more Grass Energy attached, it gets \+250 HP/i.test(z.e||""))&&(f.e||[]).filter(x=>x==="Grass").length>=6&&!wtOff(f)?250:0)+hpAb(f)+vibr(f); /* seria 81: Scale Up; seria 85: hpAb; seria 110: Vibrant Dance */
/* @else */
  const hpOf=f=>(f.c.hp||0)+(FAN_PAS.n?fanSuma(ownP(f),"hp",f):0)+gutsy(f)+(f.c.stage==="Basic"&&STAD&&STAD.c.n==="Lively Stadium"?30:0)+adrena(f)-(f.c.stage==="Stage 2"&&STAD&&STAD.c.n==="Gravity Mountain"?30:0)+(f.tool?(toolFx(f.tool).hp||0)+(toolFx(f.tool).hpN&&f.c.n.startsWith(toolFx(f.tool).hpN.name+" ")?toolFx(f.tool).hpN.n:0):0)+f.att.reduce((n,x)=>n+eHp(x,f.c),0)+((f.c.ab||[]).some(z=>/^If this Pokémon has 6 or more Grass Energy attached, it gets \+250 HP/i.test(z.e||""))&&(f.e||[]).filter(x=>x==="Grass").length>=6&&!wtOff(f)?250:0)+hpAb(f)+vibr(f); /* seria 81: Scale Up; seria 85: hpAb; seria 110: Vibrant Dance */
/* @endif */
  const sfpRc=f=>{ const q=P.find(q=>q.act===f); if(!q) return 0; let n=0; for(const g of q.bench){ if(wtOff(g)) continue; const m=(g.c.ab||[]).map(z=>z.e||"").join(" ").match(/As long as this Pokémon is on your Bench, your Active Pokémon's Retreat Cost is ((?:\{[A-Z]\})+) less/i); if(m) n+=m[1].length/3; } return n; }; /* seria 96: Secret Forest Path */
  const rcOf0=f=>{ const n=rcOfBez(f), sb=stadB(); if(!sb||!sb.wycofanie) return n; const ma=(f.c.t||[]).includes(sb.t); return sb.wycofanie<0?(ma?Math.max(0,n+sb.wycofanie):n):(ma?n:n+sb.wycofanie); };
  const rcOfBez=f=>noRc(f)||FAN_PAS.n&&fanPas(ownP(f),"wycof",f).length?0:!f.att.some(x=>x&&x.c==="E")&&!wtOff(f)&&(f.c.ab||[]).some(x=>/^If this Pokémon has no Energy attached, it has no Retreat Cost/i.test(x.e||""))?0:STAD&&STAD.c.n==="N's Castle"&&/^N's /.test(f.c.n)?0:f.tool&&/If that Pokémon's remaining HP is (?:30|\d+) or less, it has no Retreat Cost/i.test(f.tool.e||"")&&hpOf(f)-f.dmg<=+((f.tool.e||"").match(/remaining HP is (\d+) or less/i)||[0,0])[1]?0:f.e.includes("Metal")&&P.some(q=>{ const L=all(q); return L.includes(f)&&L.some(g=>!wtOff(g)&&(g.c.ab||[]).some(x=>/^All of your Pokémon that have \{M\} Energy attached have no Retreat Cost/i.test(x.e||""))); })?0:f.c.stage==="Basic"&&P.some(q=>{ const L=all(q); return L.includes(f)&&L.some(g=>g.c._S&&g.c._S.skyline&&!wtOff(g)); })?0:Math.max(0,(f.c.rc||0)-(f.tool?toolFx(f.tool).rc||0:0)-sfpRc(f))+gemRc(f)+bindRc(f)+(f.drum===T?1:0); /* seria 46, 51 */
  const gemRc=f=>P.some(q=>q.act===f)&&P.some(q=>q.act&&q.act.tool&&/the Retreat Cost of both Active Pokémon is \{C\} more/i.test(q.act.tool.e||""))?1:0; // seria 28: Gravity Gemstone
  const digPT=d=>{ const u={}; return x=>{ if(!d.pt||!x) return true; const k=x.c; return !u[k]&&(u[k]=1); }; }; /* seria 44: Drayton */
const digOk=(d,x)=>!!x&&(d.any||(d.poke&&x.c==="P"&&(!d.poke.type||(x.t||[]).includes(d.poke.type))&&(!d.poke.basic||x.stage==="Basic"))||(d.energy&&x.c==="E"&&(!d.energy.basic||x.basicE)&&(!d.energy.type||(x.t||[]).includes(d.energy.type)))||(d.sup&&x.sub==="Supporter")||(d.trainer&&x.c==="T"));
  const draw=(p,n)=>{ for(let k=0;k<n&&p.deck.length;k++) p.hand.push(p.deck.pop()); };
/* @if fix_fossil */
  const put=(p,c)=>{ FOSP=isFos(c)?c:null; try{ return riskyR({c,att:[],e:[],dmg:0,in:T,ev:-1,tool:null,rest:-1,owner:p,st:{sp:null,poison:false,burn:false,parT:-1}}); } finally{ FOSP=null; } };
/* @else */
  const put=(p,c)=>riskyR({c,att:[],e:[],dmg:0,in:T,ev:-1,tool:null,rest:-1,owner:p,st:{sp:null,poison:false,burn:false,parT:-1}});
/* @endif */
  function riskyR(f){ if(T>0&&STAD&&/Whenever any player puts a Basic non-\{D\} Pokémon onto their Bench during their turn, place (\d+) damage counters/i.test(STAD.c._sup||STAD.c._tx||"")&&f.c.stage==="Basic"&&!(f.c.t||[]).includes("Darkness")){ const n=+RegExp.$1; f.dmg+=n*10; lg&&lg(`… ${nm(STAD.c)}: ${nm(f.c)} dostaje ${n} liczniki obrażeń.`); } return f; }
  const COINW=h=>h?"orzeł":"reszka";
  function flip(why){ const h=r()<.5; lg&&lg(`Rzut monetą${why?` (${why})`:""}: ${COINW(h)}.`); return h; } // każdy rzut monetą trafia do logu
  // --- przygotowanie ---
  let T=0, OVER=null, cur=0, first=0, PEND=null;
  for(const p of P){ for(let g=0;;g++){ if(!opt.noShuffle||g>0) shuffleArr(p.deck,r); p.hand=p.deck.splice(p.deck.length-7,7); if(p.hand.some(isBasic)) break; p.deck.push(...p.hand); p.hand=[]; p.mull++; if(g>15){ OVER={w:1-p.i,why:"nopoke",T:0,prizes:[0,0],first:0}; break; } } }
  function setupSide(p,pickC,benchC){ const bs=p.hand.filter(isBasic).sort((a,b)=>(li(p,a)>=0&&a.n!==p.X.line[0]?1:0)-(li(p,b)>=0&&b.n!==p.X.line[0]?1:0)||(b.hp||0)-(a.hp||0));
    // na Aktywnego najlepiej Pokémon, który nie jest gwiazdą (gwiazda bezpieczniej na Ławce), ale z dużą liczbą PŻ
    let pick=pickC||p.hand.find(cindExp);
    if(!pick&&p.W.sqAtk&&bs.length>1){ const scS=c=>{ const pz=c._prizes||1, rc=c.rc||0, abA=(c.ab||[]).some(a=>/in the Active Spot/i.test(a.e||""))?25:0, u0=(c._atks||[]).some(a=>sqAtkUseful(null,a))?18:0, star=li(p,c)>=0&&c.n===p.X.line[0]?-12:0; return -pz*35-rc*18+abA+u0+star+Math.min(180,c.hp||0)/15; }; pick=bs.slice().sort((a,b)=>scS(b)-scS(a))[0]; }
    if(!pick) pick=bs.find(c=>li(p,c)<0&&(c._dmg>0||(c.hp||0)>=90))||bs.find(c=>li(p,c)<0)||bs[0]; p.hand.splice(p.hand.indexOf(pick),1); p.act=put(p,pick);
    for(const c of benchC||p.hand.filter(isBasic)){ if(p.bench.length>=5) break; if(!isBasic(c)) continue; p.hand.splice(p.hand.indexOf(c),1); p.bench.push(put(p,c)); }
    p.prizes=p.deck.splice(p.deck.length-6,6); }
  function finishSetup(){ let wt=null; for(const p of P){ const o=P[1-p.i]; if(!o.mull) continue; if(H!=null&&p.i===H){ wt={p,k:o.mull}; continue; } draw(p,o.mull); } /* bugi-b2: mulligan – dobranie opcjonalne */
    if(wt){ const base=wt.p.hand.find(Boolean)||wt.p.deck[wt.p.deck.length-1]; const fin2=()=>{ cur=(opt.first!=null?opt.first:(r()<.5?0:1)); first=cur; lg&&lg(`<b>${esc(P[cur].name)}</b> zaczyna grę.`); };
      if(base&&!(typeof GP!=="undefined"&&GP&&GP.pvp)){ const ops=[]; for(let n=wt.k;n>=0;n--) ops.push({c:Object.assign({},base,{n:n?`Dobierz ${n} ${n===1?"kartę":n<5?"karty":"kart"}`:"Nie dobieraj",k:"mull#"+n}),y:n,tx:1}); /* tx: sam napis jest wyborem, więc okno pokazuje przyciski, a nie karty */
        pick(`Rywal miał mulligan ×${wt.k}: możesz dobrać ${wt.k===1?"1 dodatkową kartę":"do "+wt.k+" dodatkowych kart"}.`,ops,1,1,sel=>{ const n=sel[0].y; if(n) draw(wt.p,n); lg&&lg(n?`Mulligan rywala: dobierasz ${n} ${n===1?"dodatkową kartę":"dodatkowe karty"}.`:"Mulligan rywala: nie dobierasz dodatkowych kart."); fin2(); }); return; }
      draw(wt.p,wt.k); fin2(); return; } // zasady: za każdy mulligan rywala 1 karta (opcjonalnie – bot i gracz zawsze biorą)
    cur=(opt.first!=null?opt.first:(r()<.5?0:1)); first=cur; lg&&lg(`<b>${esc(P[cur].name)}</b> zaczyna grę.`); }
  const result=(w,why)=>(OVER={w,why,T,prizes:[P[0].taken,P[1].taken],first});
  // --- energia i ataki ---
  function payable(f,a){ a=cAdj(f,a); const E=effE(f), pool=E.slice(); for(const [t,k] of Object.entries(a.need)) for(let i=0;i<k;i++){ let j=pool.indexOf(t); if(j<0) j=pool.findIndex(u=>u!==t&&unitFits(u,t)); if(j<0) return false; pool.splice(j,1); } const sq=f.c._S&&f.c._S.season===a.n?P.find(q=>q!==f.owner&&q.i!==f.owner):null; return E.length>=a.cost-(sq?Math.min(sq.taken||0,a.cost):0); }
  function missing(f,a){ a=cAdj(f,a); const E=effE(f), pool=E.slice(), miss=[]; for(const [t,k] of Object.entries(a.need)) for(let i=0;i<k;i++){ let j=pool.indexOf(t); if(j<0) j=pool.findIndex(u=>u!==t&&unitFits(u,t)); if(j>=0) pool.splice(j,1); else miss.push(t); } return {miss,tot:Math.max(0,a.cost-E.length)}; }
  const cbOk=(t,p,d)=>t==="benchHurt"?p.bench.some(g=>g.dmg>0):t==="oppEvo"?!!d&&d.c.stage!=="Basic":t==="oppS1"?!!d&&d.c.stage==="Stage 1":t==="noHand"?p.hand.length===0:String(t).startsWith("selfE:")?!!p.act&&p.act.e.includes(t.slice(6)):false;
  function eachCnt(t,p,o,f){ let m; if(!p) return null;
    if((m=t.match(/does \d+ (?:more )?damage for each \{([A-Z])\} Pokémon you have in play/i))&&SYMT[m[1]]) return all(p).filter(g=>(g.c.t||[]).includes(SYMT[m[1]])).length; /* seria 130: Ruffians Attack */
    if(/does \d+ (?:more )?damage for each Energy attached to all of your opponent's Pokémon/i.test(t)) return o?all(o).reduce((n,g)=>n+g.att.filter(x=>x&&x.c==="E").length,0):0; /* seria 129: Energy Crush */
    if(/^This attack does \d+ (?:more )?damage for each Ancient card in your discard pile/i.test(t)) return p.discard.filter(isAncC).length; /* seria 125: Vengeance Fletching */
    if(/^Reveal any number of Pokémon from your hand, and this attack does \d+ (?:more )?damage for each different type of Pokémon/i.test(t)) return new Set(p.hand.filter(c=>c&&c.c==="P").flatMap(c=>c.t||[])).size; /* seria 119: Colorful Whip */
    if((m=t.match(/^Reveal the top (\d+) cards of your deck\. This attack does \d+ (?:more )?damage for each Future card you find there/i))) return p.deck.slice(-+m[1]).filter(isFutC).length; /* seria 119: Destructo-Press */
    if((m=t.match(/^Reveal the bottom (\d+) cards of your deck, and this attack does \d+ damage for each Pokémon you find there that has the ([^.]+?) attack/i))) return p.deck.slice(0,+m[1]).filter(c=>c&&c.c==="P"&&(c._atks||[]).some(z=>z.n===m[2])).length; /* seria 114: Bug Out */
    if((m=t.match(/more damage for each of your Benched Pokémon that has "(.+?)" in its name/i))) return p.bench.filter(g=>g.c.n.includes(m[1])).length; /* seria 43 */
    if((m=t.match(/more damage for each of your Benched Pokémon that has any \{([A-Z])\} Energy attached/i))) return p.bench.filter(g=>g.e.some(u=>unitFits(u,SYMT[m[1]]))).length;
    { const ty=x=>SYMT[x], eOf=g=>effE(g).length, spE=g=>g.att.filter(c=>c&&c.c==="E"&&!c.basicE).length; /* seria 40: liczniki ataków „×” */
    if(/more damage for each of your Pokémon that has any damage counters on it/i.test(t)) return all(p).filter(g=>g.dmg>0).length;
    if(/more damage for each of your Pokémon in play\./i.test(t)) return all(p).length;
    if(/more damage for each Special Energy card attached to this Pokémon/i.test(t)) return f?spE(f):0;
    if(/more damage for each Basic Energy attached to this Pokémon/i.test(t)) return f?f.att.filter(c=>c&&c.c==="E"&&c.basicE).length:0;
    if(/more damage for each Special Condition affecting your opponent's Active Pokémon/i.test(t)){ if(!o||!o.act) return 0; const z=stOf(o.act); return (z.poison?1:0)+(z.burn?1:0)+(z.sp?1:0); }
    if((m=t.match(/more damage for each (?:Pokémon|card) in your discard pile that has the (.+?) attack/i))) return p.discard.filter(c=>c&&c.c==="P"&&(c._atks||[]).some(x=>x.n===m[1])).length;
    if((m=t.match(/more damage for each of your Pokémon in play that has the (.+?) attack/i))) return all(p).filter(g=>(g.c._atks||[]).some(x=>x.n===m[1])).length;
    if((m=t.match(/more damage for each (?:\{([A-Z])\} )?Energy attached to all of your opponent's Pokémon/i))) return o?all(o).reduce((k,g)=>k+(m[1]?effE(g).filter(u=>unitFits(u,ty(m[1]))).length:eOf(g)),0):0;
    if(/more damage for each Special Energy attached to all of your opponent's Pokémon/i.test(t)) return o?all(o).reduce((k,g)=>k+spE(g),0):0;
    if(/more damage for each Energy attached to all Pokémon/i.test(t)) return [...all(p),...(o?all(o):[])].reduce((k,g)=>k+eOf(g),0);
    if(/more damage for each Energy attached to your opponent's Active Pokémon/i.test(t)) return o&&o.act?eOf(o.act):0;
    if(/more damage for each of your Stage 1 Pokémon in play/i.test(t)) return all(p).filter(g=>g.c.stage==="Stage 1").length;
    if(/more damage for each of your Basic Pokémon in play/i.test(t)) return all(p).filter(g=>g.c.stage==="Basic").length;
    if((m=t.match(/more damage for each of your \{([A-Z])\} Pokémon in play/i))) return all(p).filter(g=>(g.c.t||[]).includes(ty(m[1]))).length;
    if(/more damage for each damage counter on your opponent's Active Pokémon/i.test(t)) return o&&o.act?Math.floor(o.act.dmg/10):0;
    if(/more damage for each Prize card you have taken/i.test(t)) return p.taken||0;
    if(/more damage for each card in your hand/i.test(t)) return p.hand.filter(Boolean).length;
    if((m=t.match(/more damage for each damage counter on all of your Benched (?:\{([A-Z])\} Pokémon|([^.]+?))\./i))&&!/Cynthia's/.test(t)) return p.bench.filter(g=>m[1]?(g.c.t||[]).includes(ty(m[1])):g.c.n===m[2]).reduce((k,g)=>k+Math.floor(g.dmg/10),0);
    if(/more damage for each Pokémon Tool attached to all of your Pokémon/i.test(t)) return all(p).filter(g=>g.tool).length;
    if((m=t.match(/more damage for each Basic \{([A-Z])\} Energy card in your discard pile/i))) return p.discard.filter(c=>c&&c.c==="E"&&c.basicE&&c._etype===ty(m[1])).length;
    if(/more damage for each Basic Energy card in your opponent's discard pile/i.test(t)) return o?o.discard.filter(c=>c&&c.basicE).length:0;
    if(/more damage for each Item card in your opponent's discard pile/i.test(t)) return o?o.discard.filter(c=>c&&c.sub==="Item").length:0;
    if(/more damage for each type of Basic Energy attached to all of your Pokémon/i.test(t)) return new Set(all(p).flatMap(g=>g.att.filter(c=>c&&c.c==="E"&&c.basicE).map(c=>c._etype))).size;
    if((m=t.match(/more damage for each Pokémon in play that has "(.+?)" or "(.+?)" in its name/i))) return [...all(p),...(o?all(o):[])].filter(g=>g.c.n.includes(m[1])||g.c.n.includes(m[2])).length; }
    if(/more damage for each Prize card your opponent has taken/i.test(t)) return o?o.taken||0:0; // seria 35: Vengeful Crush, Blazing Burst, Voltage Burst
    if(/more damage for each \{C\} in your opponent's Active Pokémon's Retreat Cost/i.test(t)) return o&&o.act?rcOf(o.act):0; // seria 35: String Bind, Phantom Maze
    if(/more damage for each damage counter on all of your opponent's Pokémon/i.test(t)) return o?all(o).reduce((k,g)=>k+Math.floor(g.dmg/10),0):0; // seria 35: Neurokinesis, Overwhelming Pain
/* @if cf11 */
    if(/more damage for each of your opponent's Pokémon in play that has an Ability/i.test(t)) return o?all(o).filter(g=>!!(g.c._sup||g.c.__sup0)).length:0; // seria 35: Punishing Needles /* 36pas */
/* @else */
    if(/more damage for each of your opponent's Pokémon in play that has an Ability/i.test(t)) return o?all(o).filter(g=>!!g.c._sup).length:0; // seria 35: Punishing Needles
/* @endif */
    if((m=t.match(/more damage for each \{([A-Z])\} Energy attached to all of your (Iono's )?Pokémon/i))) return all(p).filter(g=>!m[2]||g.c.n.startsWith("Iono's ")).reduce((k,g)=>k+effE(g).filter(u=>unitFits(u,SYMT[m[1]])).length,0); // seria 35: Voltaic Chain
    if(/more damage for each Stage 2 Pokémon on your Bench/i.test(t)) return p.bench.filter(g=>g.c.stage==="Stage 2").length; // seria 35: Rumbling March
    if(/more damage for each of your Evolution Pokémon in play/i.test(t)) return all(p).filter(g=>g.c.stage&&g.c.stage!=="Basic").length; // seria 35: Evo-Lariat
    if((m=t.match(/more damage for each of your Benched ([^.]+?)\./i))&&!/Pokémon/.test(m[1])) return p.bench.filter(g=>g.c.n===m[1]).length; // seria 35: Circuit Cannon
    if((m=t.match(/^You may discard up to (\d+) Energy cards from your hand, and this attack does \d+ more damage for each card you discarded/i))) return Math.min(+m[1],p.hand.filter(c=>c&&c.c==="E").length); // seria 35: Shooting Moons (szacunek) // seria 25: Buddy Blast, Do the Wave, Abyssal Flames
    if((m=t.match(/more damage for each (?:\{([GRWLPFDMN])\} )?Energy attached to this Pokémon/i))) return !f?0:m[1]?effE(f).filter(u=>unitFits(u,SYMT[m[1]])).length:f.att.filter(c=>c&&c.c==="E").length; // seria 34: Energized Balloon i in.
    if(/more damage for each card you discarded in this way/i.test(t)&&f&&(f.c.at||[]).some(a=>/^You may discard up to \d+ (?:Basic )?Energy from your Benched Pokémon/i.test(a.e||""))) return Math.min(2,p.bench.reduce((k,g)=>k+g.att.filter(c=>c&&c.c==="E").length,0)); // seria 34: Erasure Ball
    if(/more damage for each of your Benched Pokémon/i.test(t)) return p.bench.length;
    if(/more damage for each Prize card your opponent took during their last turn/i.test(t)) return o&&o.tkT===T-1?o.tkN:0; // seria 28: Settle the Score
    if(/more damage for each of your opponent's Benched Pokémon/i.test(t)) return o?o.bench.length:0;
    if(/more damage for each Basic Energy card in your discard pile/i.test(t)) return p.discard.filter(c=>c&&c.basicE).length;
    if(/more damage for each Energy card in your discard pile/i.test(t)) return p.discard.filter(c=>c&&c.c==="E").length;
    if((m=t.match(/more damage for each (.+?) card in your discard pile/i))&&!/Pokémon|Energy|Trainer|Item|Supporter|Tool|Stadium/.test(m[1])) return p.discard.filter(c=>c&&c.n===m[1]).length;
    return null; }
  function bonOk(b,f,d,p,o){ const D=d||(o&&o.act), ty=g=>g.c.t||[], stH=(g,L)=>{ const s=stOf(g); return L.some(k=>k==="poison"?s.poison:k==="burn"?s.burn:s.sp===k); }, rcN=g=>Array.isArray(g.c.rc)?g.c.rc.length:+(g.c.rc||0);
    switch(b.k){
      case "healed": return !!f&&f.d0T===T&&f.dmg<f.d0; // seria 37
      case "oppHurt": return !!D&&D.dmg>0;
      case "koLast": return p.koNT===T-1&&(p.koN||[]).some(n=>!b.nm||n.startsWith(b.nm));
      case "stad": return !!STAD;
      case "fromBench": return p.act===f&&p.actAtStart!==f;
      case "stadMine": return !!STAD&&STAD.p===p;
      case "stadName": return !!STAD&&STAD.c.n.includes(b.nm);
      case "eIn": return all(p).reduce((n,g)=>n+(b.t?g.e.filter(u=>u===b.t).length:g.e.length),0)>=b.n;
      case "oppPz": return b.eq?o.prizes.length===b.n:o.prizes.length<=b.n;
      case "myPz": return p.prizes.length===b.n;
      case "behind": return p.prizes.length>o.prizes.length;
      case "selfTool": return !!f.tool;
      case "oppTool": return !!D&&!!D.tool;
      case "oppEx": return !!D&&!!(D.c.ex||D.c.mega||/ V(?:STAR|MAX)?$/.test(D.c.n));
      case "oppSt": { if(!D) return false; const s=stOf(D); return b.st?stH(D,b.st):!!(s.sp||s.poison||s.burn); }
      case "selfSt": return stH(f,b.st);
      case "oppType": return !!D&&ty(D).includes(b.t);
      case "oppTera": return !!D&&!!D.c.tera;
      case "oppStage": return !!D&&String(D.c.stage||"").includes(b.n);
      case "selfClean": return f.dmg===0;
      case "selfDmg": return f.dmg>=b.n*10;
      case "selfHp": return hpOf(f)-f.dmg<=b.n;
      case "benchT": return p.bench.some(g=>ty(g).includes(b.t)&&(!b.st||String(g.c.stage||"").includes(b.st)));
      case "benchTera": return p.bench.some(g=>g.c.tera);
      case "selfSpec": return eCards(f).some(e=>!e.basicE);
      case "selfNE": return eCards(f).some(e=>e.n===b.nm);
      case "selfEN": return f.e.filter(u=>u===b.t).length>=b.n;
      case "sameE": return !!D&&f.e.length===D.e.length;
      case "moreE": return !!D&&f.e.length>D.e.length;
      case "oppHand": return o.hand.length<=b.n;
      case "sameHand": return p.hand.length===o.hand.length;
      case "oppRes": return !!D&&(D.c.r||[]).some(x=>x.type===b.t);
      case "oppRc": return !!D&&(b.eq?rcN(D)===b.n:rcN(D)>=b.n);
      case "discE": return p.discard.filter(c=>c&&c.basicE&&c.n.includes(b.t)).length>=b.n;
      case "allBench": return p.bench.length>0&&p.bench.every(g=>g.dmg>=b.n*10);
      case "benchHurtN": return p.bench.some(g=>g.c.n.includes(b.nm)&&g.dmg>0);
      case "onBench": return p.bench.some(g=>b.part?g.c.n.includes(b.nm):(g.c.n===b.nm||g.c.n.startsWith(b.nm+" ")));
      case "oppHasT": return all(o).some(g=>ty(g).includes(b.t));
      case "sameType": return all(p).some(g=>ty(g).some(t=>t!=="Colorless"&&all(o).some(h=>ty(h).includes(t))));
      case "evoFrom": return f.ev===T&&f.evF===b.nm;
      case "played": return p.sup===T&&!!p.supN&&(b.part?p.supN.includes(b.nm):p.supN===b.nm);
      case "playedLab": return p.sup===T&&!!p.supN&&b.re.test(p.supN); /* seria 117 */
      case "oppBench": return o.bench.length>=b.n;
      case "deckLow": return (p.deck||[]).length<=b.n;
      case "inDisc": return p.discard.some(c=>c&&c.n===b.nm);
    } return false; }
  function cRange(f,a,p,o){ const b=atkFx(a).bon; if(!b||b.k!=="coin"||!o.act) return ""; const x0=dmgOf(f,Object.assign({},a,{_h:0}),o.act,p,o), x1=dmgOf(f,Object.assign({},a,{_h:9}),o.act,p,o); return x0===x1?"":`${x0}–${x1}`; }
  function berryOff(o,d,f,b){ const B=d&&d.tool; if(!B||!toolFx(B).berry||!(f.c.t||[]).includes(toolFx(B).berry)||!(b.x>0||b.a.base>0)) return; d.tool=null; o.discard.push(B); lg&&lg(`… ${nm(B)} zmniejsza obrażenia i trafia na kupkę odrzuconych.`); } /* seria 59 */
  function optDEk(f,X){ return f.att.filter(c=>c&&c.c==="E"&&(!X.ty||provOn(c,f.c).some(u=>unitFits(u,X.ty)))).length; } /* bugi-b3: ty=null → wszystkie Energie */
/* @if !cf11 */
  function dmgOf0(f,a,d,p,o){ let fx=atkFx(a); if(!fx.pierce&&f&&!wtOff(f)&&(f.c.ab||[]).some(z=>/^Damage from attacks used by this Pokémon isn't affected by any effects on your opponent's Active Pokémon/i.test(z.e||""))) fx=Object.assign({},fx,{pierce:1}); /* seria 77: Azure Seas */ let x=a.base, mm0; if(fx.need&&!needOk(fx.need,p,o)) return 0; if(fx.collude) x=o&&o.bench&&o.bench.length?fx.collude:0; if(fx.drag) x=fx.drag;
/* @else */
  function dmgOf0(f,a,d,p,o){ let fx=atkFx(a); if(a._cfPierce&&!fx.pierce) fx=Object.assign({},fx,{pierce:1}); /* cf11 ignore-fx */ if(!fx.pierce&&f&&!wtOff(f)&&(f.c.ab||[]).some(z=>/^Damage from attacks used by this Pokémon isn't affected by any effects on your opponent's Active Pokémon/i.test(z.e||""))) fx=Object.assign({},fx,{pierce:1}); /* seria 77: Azure Seas */ let x=a.base, mm0; if(fx.need&&!needOk(fx.need,p,o)) return 0; if(fx.collude) x=o&&o.bench&&o.bench.length?fx.collude:0; if(fx.drag) x=fx.drag;
/* @endif */
    if(fx.destiny){ const dd=d||o.act; if(!dd||(o.prizes&&o.prizes.length<=(f.c._prizes||1))) return 0; return Math.max(0,hpOf(dd)-dd.dmg); } // seria 19: Destined Fight
    if(fx.perplex){ const g=ancBest(p); return g?g.dmg:0; } // seria 19: Perplexing Transfer
    if(fx.koSix){ const dd=d||o.act; return dd&&dd.dmg===fx.koSix?Math.max(0,hpOf(dd)-dd.dmg):0; } // seria 20: Terminal Period
    if(fx.hydra){ const dd=d||o.act; return dd&&p&&p.hand.filter(c=>c&&c.basicE&&c._etype===fx.hydra.t).length>=fx.hydra.n?Math.max(0,hpOf(dd)-dd.dmg)+30:0; } /* seria 119: Hydra Breath */
    if(fx.koCond){ const dd=d||o.act; if(!dd) return 0; const s=stOf(dd); return (s.sp||s.poison||s.burn)?Math.max(0,hpOf(dd)-dd.dmg):0; } // Abyss Eye: pokonuje Pokémona ze stanem specjalnym
/* @if fix_karty2 */
    if(fx.salvo) return fx.salvo.perC?fx.salvo.d*Math.max(0,...(o?[o.act,...o.bench].filter(Boolean):[]).map(g=>g.dmg/10)):fx.salvo.n*fx.salvo.d*(fx.salvo.perE&&f?(fx.salvo.eTy?effE(f).filter(t=>t===fx.salvo.eTy).length:effE(f).length):1); /* seria 43 */
/* @else */
    if(fx.salvo) return fx.salvo.perC?fx.salvo.d*Math.max(0,...(o?[o.act,...o.bench].filter(Boolean):[]).map(g=>g.dmg/10)):fx.salvo.n*fx.salvo.d*(fx.salvo.perE&&f?effE(f).length:1); /* seria 43 */
/* @endif */
    if(fx.tt) return all(p).filter(g=>g.c.n.includes(fx.tt.name)).length*fx.tt.d/2; // wartość oczekiwana (połowa orłów)
    if(fx.discX){ const k=discXk(f,fx.discX,d||(o&&o.act),p,a.base); f._dxk=k; x=a.base*k; } else /* seria 48 */
    if(fx.perOH) x=fx.perOH*(o&&o.hand?o.hand.length:0); else if(fx.perHand) x=fx.perHand*(p.hand.length-(fx.handAdj||0));
    else if(fx.perEAll) x=fx.perEAll*all(p).reduce((n,g)=>n+g.e.filter(u=>fx.eTypes.includes(u)).length,0);
    else if(fx.seek){ x=30; if(p&&p.W&&p.W.skV&&o){ const tv=seekTopV(p,o); if(tv>=0) x=tv>=1000?tv%1000+0:tv; else if(p.W.skD&&p.acad!==T&&(STAD&&STAD.c.n==="Academy at Night"||p.hand.some(c=>c&&c.n==="Academy at Night"))&&f){ let bv=0; for(const c of p.hand){ if(!c||c.c!=="P") continue; const v=seekV(p,o,f,c); if(v>bv) bv=v; } if(bv>0) x=bv>=1000?bv%1000:bv; } } } /* E8 skD: Academy at Night w tej turze */
    else if(fx.copy==="@tera"){ x=0; if(o&&o.act&&o.act.c.tera) for(const b of atks(o.act)) if(!atkFx(b).copy) x=Math.max(x,b.times?b.base*2:b.base+(b.cond==="each"?b.bonus:0)); } /* seria 60 */
    else if(fx.copy){ x=0; for(const g of p.bench) if(fx.copy==="*"||g.c.n.startsWith(fx.copy+" ")) for(const b of atks(g)) x=Math.max(x,b.times?b.base*2:b.base+(b.cond==="each"?b.bonus:0)); }
    else if(a.times&&!fx.bolt){ x=fx.perNm?a.base*all(p).filter(g=>fx.perNm.includes(g.c.n)).length:fx.perToolAll?a.base*[...all(p),...(o?all(o):[])].filter(g=>g.tool).length:fx.perOBE?a.base*(o?o.discard.filter(c=>c&&c.basicE).length:0):fx.perCynB?a.base*p.bench.filter(g=>g.c.n.startsWith("Cynthia's ")).reduce((k,g)=>k+Math.floor(g.dmg/10),0):fx.perTRS?a.base*p.discard.filter(c=>c&&c.sub==="Supporter"&&/Team Rocket/.test(c.n)).length:fx.feath?a.base*p.hand.filter(c=>c&&c.sub==="Supporter"&&/Team Rocket/.test(c.n)).length:fx.perBasic?a.base*all(p).filter(g=>g.c.stage==="Basic").length:fx.perNamed?a.base*all(p).filter(g=>g.c.n.includes(fx.perNamed.name)&&(!fx.perNamed.hurt||g.dmg>0)).length:fx.perE?a.base*(fx.perETy?effE(f).filter(u=>unitFits(u,fx.perETy)).length:effE(f).length):fx.perB?a.base*p.bench.length:fx.perD?a.base*Math.floor(f.dmg/10):fx.perPz?a.base*o.taken:fx.perOppEx?a.base*all(o).filter(g=>g.c.ex||g.c.mega).length:fx.coinX?a.base:(k=>k!=null?a.base*k:a.base*2)(eachCnt(String(a.e||"").replace(/does (\d+) damage for each/i,"does $1 more damage for each"),p,o,f)) /* seria 40 */; }
    else if(fx.hugeB&&d&&d.dmg>0) x=fx.hugeB; /* seria 47 */
    if(f&&f.focE&&f.focE.T===T&&a.n===f.focE.n) x=f.focE.d; /* seria 127: Focus Energy */
    else if(fx.lessD) x=Math.max(0,a.base-fx.lessD*Math.floor(f.dmg/10)); /* seria 43 */
    else if(fx.moreOB!=null) x=a.base+fx.moreOB*o.bench.length;
    else if(fx.moreB!=null) x=a.base+fx.moreB*(p.bench.length+o.bench.length);
    else if(fx.moreOD!=null) x=a.base+fx.moreOD*Math.floor((((d||o&&o.act)||{}).dmg||0)/10);
    else if(fx.moreD!=null) x=a.base+fx.moreD*Math.floor(f.dmg/10);
    else if(fx.cb) x=a.base+(cbOk(fx.cb.t,p,d||o.act)?fx.cb.n:0);
    else if(fx.perEBoth) x=a.base+fx.perEBoth*(effE(f).length+(o.act?effE(o.act).length:0)) /* Wild Growth liczy się podwójnie (TPCi 10.2025) */;
    else if(fx.extraE) x=a.base+(effE(f).length>=a.cost+fx.extraE[0]?fx.extraE[1]:0);
    else if(fx.discAb) x=a.base+(p.discard.filter(c=>c&&c.c==="P"&&(c.ab||[]).some(b=>b.n===fx.discAb[1])).length>=fx.discAb[0]?fx.discAb[2]:0);
    else if(fx.perGAll) x=a.base+fx.perGAll*all(p).reduce((n,g)=>n+effE(g).filter(u=>u==="Grass").length,0);
    else if(fx.bolt) x=fx.bolt*(a._k!=null?a._k:fx.boltMax?Math.min(fx.boltMax,(fx.boltSelf?[f]:all(p)).reduce((n,g)=>n+eCards(g).filter(e=>provOn(e,g.c).includes(fx.boltT)).length,0)):(fx.boltSelf?[f]:all(p)).reduce((n,g)=>n+eCards(g).filter(e=>e.basicE).length,0));
    else if(fx.cbEx!=null){ const D0=d||(o&&o.act); x=a.base+(D0&&(D0.c.ex||D0.c.mega)?fx.cbEx:0); }
    else if(fx.pair) x=a.base+(fx.pair.L.every(n=>p.bench.some(g=>g.c.n===n))?fx.pair.b:0);
    else if(fx.bon) x=a.base+(fx.bon.k==="coin"?(a._h!=null?(a._h>=fx.bon.n?a.bonus:0):Math.round(a.bonus/Math.pow(2,fx.bon.n)/10)*10):(bonOk(fx.bon,f,d,p,o)?a.bonus:0));
    else if(a.bonus&&a.cond==="each"&&eachCnt(a.ctext||"",p,o,f)!=null) x=a.base+a.bonus*eachCnt(a.ctext||"",p,o,f); // seria 25
    else if(a.bonus&&a.cond==="each") x=a.base+a.bonus; // seria 9: nierozpoznany warunek = bez bonusu (wcześniej losowe 50%)
    if(fx.perEOpp) x=a.base+fx.perEOpp*((d||o.act)?(d||o.act).e.length:0);
    if(fx.perOwner) x=a.base*all(p).filter(g=>g.c.n.startsWith(fx.perOwner)).length;
    if(fx.fickle&&o&&![3,4].includes(o.prizes.length)) return 0; if(fx.benchLE!=null&&p&&p.bench.length<=fx.benchLE) return 0; // seria 24: V-Force
    // seria 23: Fickle Spitting
    if(fx.exCnt&&o) x=fx.exCnt*all(o).filter(g=>g.c.ex||g.c.mega).length; if(fx.hail&&o&&d===o.act) x=fx.hail; /* seria 92 */
    if(fx.worldE&&!STAD) return 0; /* seria 93 */
    if(fx.lastU&&p&&f){ const L=p.lastAtk&&p.lastAtk.T===T?p.prevAtk:p.lastAtk, ok=L&&L.T===T-2&&L.f===f&&L.n===fx.lastU.nm; if(fx.lastU.need&&!ok) return 0; if(ok) x+=fx.lastU.n; } if(fx.needEn&&f&&!f.att.some(e=>e&&e.n===fx.needEn)) return 0; if(fx.benchEn&&p&&p.bench.some(g=>g.att.some(e=>e&&e.n===fx.benchEn.nm))) x+=fx.benchEn.n; /* seria 94 */
    if(!d||x<=0) return x;
    if(f.weak&&p&&p.sr&&f.weak.T===p.sr.T) x=Math.max(0,x-f.weak.n); // Growl
    if(f.thB&&f.thB.T===T&&o&&d===o.act) x+=f.thB.b; /* seria 106: Torrential Heart */
    if(o&&o.act&&p&&f===p.act&&!wtOff(o.act)){ const lz=(o.act.c.ab||[]).map(z=>z.e||"").join(" ").match(/As long as this Pokémon is in the Active Spot, attacks used by your opponent's Active Pokémon do (\d+) less damage/i); if(lz) x=Math.max(0,x-+lz[1]); } /* seria 96: Lonely Gaze */
    if(o&&o.act&&p&&f===p.act&&f.tool&&all(o).some(g=>!wtOff(g)&&(g.c.ab||[]).some(z=>/^Attacks used by your opponent's Active Pokémon that has a Pokémon Tool attached do (\d+) less damage/i.test(z.e||"")))) x=Math.max(0,x-20); /* seria 97: Gloomy Garbage */
    if(o&&p&&d===o.act&&(f.c.t||[]).includes("Fighting")) for(const g of all(p)) if(!wtOff(g)&&(g.c.ab||[]).some(z=>/^Attacks used by your \{F\} Pokémon do 30 more damage to your opponent's Active Pokémon/i.test(z.e||""))) x+=30; /* seria 97: Powerful a-Salt */
    if(o&&p&&d===o.act&&(f.c.t||[]).some(y=>y==="Grass"||y==="Fire")) for(const g of all(p)) if(!wtOff(g)&&(g.c.ab||[]).some(z=>/^Attacks used by your \{G\} Pokémon and \{R\} Pokémon do (\d+) more damage to your opponent's Active/i.test(z.e||""))) x+=20; /* seria 117: Sunny Day */
    if(FAN_PAS.n&&o&&p&&d===o.act) x+=fanSuma(p,"dmg",f); /* kreator kart */
    if(o&&p&&d===o.act) for(const g of all(p)){ const z=!wtOff(g)&&(g.c._sup||"").match(/^Attacks used by your Pokémon do (\d+) more damage to your opponent's Active/i); if(z) x+=+z[1]; } /* seria 120: Regal Cheer */
    if(f.mash&&p&&p.sr&&f.mash.T===p.sr.T&&f.mash.a===a.n) x+=f.mash.n; // Meteor Mash
    if(fx.riot&&o&&d===o.act) x+=fx.riot; // seria 32: Riotous Blasting (zawsze odrzuca)
    if(fx.optDE&&f&&o&&d===o.act&&!(a._ask&&!a._optY)) x+=fx.optDE.b; /* bugi-b2 */ /* zgł. 115657: ruling JP Q&A – premia także bez Energii {T} (odrzucasz, ile możesz) */
    if(fx.spinE&&f.att.some(e=>e&&e.c==="E"&&(e.t||[]).includes(fx.spinE.type))) x+=fx.spinE.n; // seria 30: Ninja Spinner
    if(f.tool&&toolFx(f.tool).mochi&&stOf(f).poison&&o&&d===o.act) x+=toolFx(f.tool).mochi; // Binding Mochi
    if(f.tool&&toolFx(f.tool).dmgT&&o&&d===o.act) x+=toolFx(f.tool).dmgT; /* kreator kart */
    if(o&&d===o.act&&/^Iron |Miraidon/.test(f.c.n)&&f.c.n!=="Iron Crown ex") for(const g of all(p)) if(g.c._S&&g.c._S.cobalt) x+=g.c._S.cobalt; // Cobalt Command
    if(!fx.pierce&&d.shield&&p.sr&&d.shield.T===p.sr.T&&(d.shield.kind==="all"||(d.shield.kind==="basic"&&f.c.stage==="Basic")||(d.shield.kind==="ex"&&(f.c.ex||f.c.mega))||(d.shield.kind==="evo"&&!!f.c.stage&&f.c.stage!=="Basic")||(d.shield.kind==="burned"&&stOf(f).burn)||(d.shield.kind==="ancient"&&LAB_ANC.test(f.c.n))||(d.shield.kind==="abil"&&!!f.c._sup)||(d.shield.kind==="basicNonC"&&f.c.stage==="Basic"&&!(f.c.t||[]).includes("Colorless")))) return 0;
    if(f.tool&&(d.c.ex||d.c.mega)) x+=toolFx(f.tool).vsEx||0;
    if(f.tool&&o&&d===o.act&&/^Hop's /.test(f.c.n)) x+=toolFx(f.tool).hopB||0; // seria 29
    if(f.tool&&o&&d===o.act&&(d.c.ex||d.c.mega)&&f.c.n==="Pikachu ex") x+=toolFx(f.tool).pika||0; /* seria 61: Light Ball */
    if(f.tool&&(d.c.ex||d.c.mega)&&!(f.c.ex||f.c.mega)) x+=toolFx(f.tool).bangle||0;
    if(p&&p.buff&&p.buff.T===T) for(const B of p.buff.L) if((!B.type||(f.c.t||[]).includes(B.type))&&!(B.noRB&&(f.c.ex||f.c.mega))&&(!B.ex||d.c.ex||d.c.mega)) x+=B.n;
/* @if cf11 */
    x+=f.att.reduce((n,e)=>n+eAtk(e,f.c),0); x+=RUL35.dmg(f,a,d,p,o); /* 35c */
/* @else */
    x+=f.att.reduce((n,e)=>n+eAtk(e,f.c),0);
/* @endif */
    if(o&&d===o.act&&f.dmg>=20&&!wtOff(f)&&(mm0=(f.c._sup||"").match(/If this Pokémon has 2 or more damage counters on it, attacks used by this Pokémon do (\d+) more damage to your opponent's Active/i))) x+=+mm0[1]; // seria 19: Lose Cool
    if(o&&d===o.act&&f.c.n.startsWith("Cynthia's ")) for(const g of all(p)) if(!wtOff(g)&&(mm0=(g.c._sup||"").match(/Attacks used by your Cynthia's Pokémon do (\d+) more damage to your opponent's Active/i))) x+=+mm0[1]; // seria 22: Cheer On to Glory
    if(o&&d===o.act&&f.c.n.startsWith("Hop's ")){ if(all(p).some(g=>!wtOff(g)&&/^Attacks used by your Hop's Pokémon do 30 more damage/i.test(g.c._sup||""))) x+=30; if(stadIs("Postwick")) x+=30; } { const sb=stadB(); if(sb&&sb.wiecej&&o&&d===o.act&&(f.c.t||[]).includes(sb.t)) x+=sb.wiecej; } // seria 23: Extra Helpings, Postwick
    if(o&&d===o.act&&adrena(f)) x+=100; // seria 23: Adrena-Power
    if(o&&d===o.act&&f.c.stage&&f.c.stage!=="Basic") for(const g of all(p)) if(!wtOff(g)&&(mm0=(g.c._sup||"").match(/Attacks used by your Evolution \{([GRWLPFDMN])\} Pokémon do (\d+) more damage to your opponent's Active/i))&&(f.c.t||[]).includes(SYMT[mm0[1]])) x+=+mm0[2]; // seria 24: Victory Cheer
    if(o&&d===o.act&&d.c._sup&&!wtOff(f)&&(mm0=(f.c._sup||"").match(/Attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon that has an Ability/i))) x+=+mm0[1]; /* seria 45: Compound Eyes */
    if(o&&d===o.act&&!wtOff(f)&&(mm0=(f.c._sup||"").match(/Attacks used by this Pokémon do (\d+) more damage to your opponent's Active Pokémon for each Prize card your opponent has taken/i))) x+=+mm0[1]*(o.taken||0); /* seria 68: Supreme Overlord */
    if(fx.exactH&&p&&p.hand.filter(Boolean).length!==fx.exactH) return 0; /* seria 81 */
    if(fx.lariat) x+=fx.lariat; if(fx.mayMore) x+=fx.mayMore; if(f&&o&&d===o.act&&f.nextB&&f.nextB.T===T-2) x+=f.nextB.n; if(fx.revH&&p) x=fx.revH.n*p.hand.filter(c=>c&&fx.revH.L.includes(c.n)).length; /* seria 84 */
    if(p&&o&&d===o.act&&d.c.stage!=="Basic") x+=30*all(p).filter(g=>!wtOff(g)&&(g.c.ab||[]).some(z=>/^Attacks used by your Pokémon do 30 more damage to your opponent's Active Evolution Pokémon/i.test(z.e||""))).length; /* seria 85: Primal Knowledge */
    if(fx.rondo&&p&&o&&d===o.act) x+=fx.rondo*p.bench.filter(g=>g.dmg>0).length; if(fx.lickF) fx.disc=0; /* seria 87 */
    if(fx.sameH&&p&&o&&p.hand.filter(Boolean).length!==o.hand.filter(Boolean).length) return 0; if(fx.lessRc&&o&&d===o.act) x=Math.max(0,x-fx.lessRc*(+d.c.rc||0)); if(fx.dEater&&p) x=fx.dEater.d*Math.min(fx.dEater.n,p.hand.filter(c=>c&&c.c==="E"&&(!fx.dEater.ty||c.basicE&&c._etype===fx.dEater.ty)).length); /* seria 88 */
    if(fx.refAxe&&f&&!f.tool) return 0; if(fx.guardB&&p&&!fx.guardB.every(n=>p.bench.some(g=>g.c.n===n))) return 0; if(fx.splashP&&p) x=fx.splashP.d*p.deck.slice(-fx.splashP.n).filter(c=>c&&c.c==="P"&&c.n.startsWith(fx.splashP.pre)).length; if(fx.selfPer) fx.self=0; /* seria 89 */
    if(fx.needEx&&o&&d===o.act&&!(d.c.ex||d.c.mega)) return 0; if(fx.vsLab&&o&&all(o).some(g=>fx.vsLab.re.test(g.c.n))) x+=fx.vsLab.n; if(fx.drench&&p) x=fx.drench.d*p.deck.slice(-fx.drench.n).filter(c=>c&&c.c==="E"&&(!fx.drench.ty||c.basicE&&c._etype===fx.drench.ty)).length; /* seria 90 */
    if(fx.selfTT) fx.self=0; if(fx.lessE&&o&&d===o.act) x=Math.max(0,x-fx.lessE*d.att.filter(e=>e&&e.c==="E").length); if(fx.wCotton&&o) x=fx.wCotton*o.hand.filter(c=>c&&c.c==="T").length; if(fx.undS&&f){ f._undK=undK(f,fx.undS.n,o&&o.act); x=fx.undS.d*f._undK; } /* seria 91 */
    if(fx.needBurn&&o&&d===o.act&&!(d.st&&d.st.burn)) return 0; if(fx.handE&&p&&p.hand.filter(c=>c&&c.basicE&&c._etype===fx.handE.ty).length<fx.handE.n) return 0; if(fx.pressSt&&STAD) x+=fx.pressSt; /* seria 83 */
    if(fx.bared&&d&&!d.dmg) return 0; if(fx.straw&&o) x=fx.straw*o.hand.filter(c=>c&&c.c==="E").length; /* seria 82 */
    if(f&&p&&o&&d===o.act&&!wtOff(f)&&(f.c.ab||[]).some(z=>/^If you have the same number of cards in your hand as your opponent, attacks used by this Pokémon do (\d+) more damage/i.test(z.e||""))&&p.hand.filter(Boolean).length===o.hand.filter(Boolean).length) x+=80; /* seria 81: Synchro Pulse */
    if(fx.unrel&&p&&o&&d===o.act){ const L=p.lastAtk&&p.lastAtk.T===T?p.prevAtk:p.lastAtk; if(L&&L.T===T-2&&L.anc&&L.f!==f) x+=fx.unrel; } /* seria 79 */
    if(o&&d===o.act&&!wtOff(f)&&(mm0=(f.c._sup||"").match(/^If you have any \{([A-Z])\} Mega Evolution Pokémon ex in play, attacks used by this Pokémon do (\d+) more damage to your opponent's Active/i))&&all(p).some(g=>(g.c.mega||/^Mega /.test(g.c.n))&&(g.c.t||[]).includes(SYMT[mm0[1]]))) x+=+mm0[2]; /* seria 69: Excited Power */
    if(fx.counterB&&o&&d===o.act&&f.hitT===T-1) x+=f.hitN||0; /* seria 70: Counter */
/* @if !cf11 */
    if(!fx.noWR&&!fx.noW&&wkOf(d,p).some(w=>(f.c.t||[]).includes(w))) x*=(P.some(q=>q.act===d)&&P.some(q=>all(q).some(g=>g.c.n==="Volbeat")&&all(q).some(g=>!wtOff(g)&&(g.c.ab||[]).some(z=>/apply Weakness for both Active Pokémon as ×3/i.test(z.e||"")))))?3:2; /* seria 99: Supereffective Pheromones */
/* @else */
    if(!fx.noWR&&!fx.noW&&!a._cfNoW&&wkOf(d,p).some(w=>(f.c.t||[]).includes(w))) x*=(P.some(q=>q.act===d)&&P.some(q=>all(q).some(g=>g.c.n==="Volbeat")&&all(q).some(g=>!wtOff(g)&&(g.c.ab||[]).some(z=>/apply Weakness for both Active Pokémon as ×3/i.test(z.e||"")))))?3:2; /* seria 99: Supereffective Pheromones */
/* @endif */
    if(d.trap&&p&&p.sr&&d.trap.T===p.sr.T) x+=d.trap.n; // Pouncing Trap
/* @if !cf11 */
    if(!fx.noWR&&!fx.noR&&(d.c.r||[]).some(w=>(f.c.t||[]).includes(w.type))) x=Math.max(0,x-30);
/* @else */
    if(!fx.noWR&&!fx.noR&&!a._cfNoR&&(d.c.r||[]).some(w=>(f.c.t||[]).includes(w.type))) x=Math.max(0,x-30);
/* @endif */
    if(d.scr&&p&&p.sr&&d.scr.T===p.sr.T) x+=d.scr.n; /* seria 95: Screech */
    if(!fx.pierce&&d.shield&&d.shield.kind==="le"&&p&&p.sr&&d.shield.T===p.sr.T&&x<=d.shield.n) return 0; /* seria 95: Harden */
    const dab=fx.pierce?"":d.c._sup||"";
    if(dab&&(f.c.ex||f.c.mega)&&/Prevent all damage done to this Pokémon by attacks from your opponent's Pokémon ex/i.test(dab)) return 0;
    if(o&&d!==o.act&&(d.c.t||[]).includes("Darkness")&&(d.att||[]).some(c=>c&&c.c==="E"&&/^As long as this card is attached to a Pokémon, it provides \{D\} Energy\.\s*As long as the \{D\} Pokémon this card is attached to is on your Bench, prevent all damage/i.test(c.e||""))) return 0; /* seria 69: Shadowy Darkness Energy */
    if(dab&&f.c.tera&&!wtOff(d)&&/Prevent all damage from and effects of attacks from your opponent's Tera Pokémon done to this Pokémon/i.test(dab)) return 0; /* seria 72: Sparkling Scales */
    if(dab&&f.c.ex&&f.c.stage==="Basic"&&!wtOff(d)&&/Prevent all damage done to this Pokémon by attacks from your opponent's Basic Pokémon ex/i.test(dab)) return 0; /* seria 67: Armor Tail */
    if(!fx.pierce&&f.att.filter(x=>x&&x.c==="E").length<=2&&P.some(q=>q.bench&&all(q).includes(d)&&q.bench.some(g=>!wtOff(g)&&(g.c.ab||[]).some(x=>/^As long as this Pokémon is on your Bench, prevent all damage done to each of your Pokémon by attacks from your opponent's Pokémon that have 2 or less Energy attached/i.test(x.e||""))))) return 0; /* seria 66: Ancient Bulwark */
    if(dab&&(f.c.ab||[]).length&&!wtOff(f)&&!wtOff(d)&&/Prevent all damage from attacks done to this Pokémon by your opponent's Pokémon that have an Ability/i.test(dab)) return 0; // seria 19: Cornerstone Stance
    if(FAN_PAS.n&&!fx.pierce&&o) x=Math.max(0,x-fanSuma(o,"tarcza",d)); /* kreator kart */
    let mm; if(dab&&(mm=dab.match(/^(?:[^.]*?)This Pokémon takes (\d+) less damage from attacks(?! from your opponent's \{)/i))) x=Math.max(0,x-+mm[1]);
    if(!fx.pierce&&o&&(d.e||[]).includes("Water")&&all(o).includes(d)&&all(o).some(g=>!wtOff(g)&&(g.c.ab||[]).some(z=>/^All of your Pokémon that have any \{W\} Energy attached take 50 less damage/i.test(z.e||"")))) x=Math.max(0,x-50); /* seria 96: Tundra Wall */
    if(!fx.pierce&&o&&(d.e||[]).includes("Metal")&&all(o).includes(d)) for(const g of all(o)) if(!wtOff(g)&&(g.c.ab||[]).some(z=>/^All of your Pokémon that have any \{M\} Energy attached take 20 less damage/i.test(z.e||""))) x=Math.max(0,x-20); /* seria 98: Gear Coating */
    if(!fx.pierce&&dab&&!wtOff(d)&&(mm=dab.match(/If this Pokémon has any Energy attached, it takes (\d+) less damage from attacks/i))&&d.att.some(e=>e&&e.c==="E")) x=Math.max(0,x-+mm[1]); /* seria 120: Rock Armor */
    if(!fx.pierce&&dab&&!wtOff(d)&&(mm=dab.match(/If this Pokémon has full HP, it takes (\d+) less damage from attacks/i))&&d.dmg===0) x=Math.max(0,x-+mm[1]); /* seria 120: High Density Armor */
    if(dab&&!wtOff(d)&&(mm=dab.match(/Prevent all damage done to this Pokémon by attacks from your opponent's Pokémon if that damage is (\d+) or more/i))&&x>=+mm[1]) return 0; /* seria 97: Impervious Shell */
    if(dab&&!wtOff(d)&&/Prevent all damage from and effects of attacks done to this Pokémon by your opponent's Pokémon that have any Special Energy attached/i.test(dab)&&eCards(f).some(e=>!e.basicE)) return 0; /* seria 96: Mighty Shell */
    if(dab&&!wtOff(d)&&(mm=dab.match(/This Pokémon takes (\d+) less damage from attacks from your opponent's \{([A-Z])\}(?: or \{([A-Z])\})? Pokémon/i))&&(f.c.t||[]).some(y=>y===SYMT[mm[2]]||mm[3]&&y===SYMT[mm[3]])) x=Math.max(0,x-+mm[1]); /* seria 70: Thick Fat */
    if(!fx.pierce&&STAD&&STAD.c.n==="Granite Cave"&&/^Steven's /.test(d.c.n)&&o&&all(o).includes(d)) x=Math.max(0,x-30); /* seria 75: Granite Cave */
    if(STAD&&STAD.c.n==="Neutralization Zone"&&(f.c.ex||f.c.mega||/ V(?:STAR|MAX)?$/.test(f.c.n))&&!(d.c.ex||d.c.mega||/ V(?:STAR|MAX)?$/.test(d.c.n)||/^Radiant /.test(d.c.n))) return 0; /* seria 78: Neutralization Zone */
    if(!fx.pierce&&/^Steven's /.test(d.c.n)&&o&&all(o).includes(d)&&o.bench.some(g=>!wtOff(g)&&(g.c.ab||[]).some(x=>/^As long as this Pokémon is on your Bench, all of your Steven's Pokémon take (\d+) less damage from attacks/i.test(x.e||"")))) x=Math.max(0,x-30); /* seria 76: Stone Palace */
    if(!fx.pierce&&d.guard&&p&&p.sr&&d.guard.T===p.sr.T) x=Math.max(0,x-d.guard.n); // Guard Claw
    if(o&&all(o).includes(d)) for(const g of all(o)) if(!wtOff(g)&&(mm=(g.c._sup||"").match(/All of your Pokémon take (\d+) less damage from attacks from your opponent's Pokémon/i))) x=Math.max(0,x-+mm[1]); // seria 22: Protective Bell
    if(stadIs("Full Metal Lab")&&(d.c.t||[]).includes("Metal")) x=Math.max(0,x-30); { const sb=stadB(); if(sb&&sb.mniej&&(d.c.t||[]).includes(sb.t)) x=Math.max(0,x-sb.mniej); } // seria 24: Full Metal Lab
    if(o&&o.ironD&&o.ironD.T===T&&all(o).includes(d)&&(!o.ironD.ty||(d.c.t||[]).includes(o.ironD.ty))) x=Math.max(0,x-o.ironD.n); /* seria 41: Iron Defender */
    if(d.tool&&(f.c.ab||[]).length&&!wtOff(f)&&(mm=(d.tool.e||"").match(/^The Pokémon this card is attached to takes (\d+) less damage from attacks from your opponent's Pokémon that have an Ability/i))) x=Math.max(0,x-+mm[1]); /* seria 68: Sacred Charm */
    if(d.tool&&(f.c.mega||/^Mega /.test(f.c.n))&&!(d.c.mega||/^Mega /.test(d.c.n))&&(mm=(d.tool.e||"").match(/^If the Pokémon this card is attached to isn't a Mega Evolution Pokémon ex, it takes (\d+) less damage from attacks from your opponent's Mega Evolution Pokémon ex/i))) x=Math.max(0,x-+mm[1]); /* seria 41: Custom Vest */
    if(d.tool&&(mm=(d.tool.e||"").match(/^If the Pokémon this card is attached to is damaged by an attack from your opponent's \{([A-Z])\} Pokémon, it takes (\d+) less damage \(after applying Weakness and Resistance\), and discard this card/i))&&(f.c.t||[]).includes(SYMT[mm[1]])) x=Math.max(0,x-+mm[2]); /* seria 59: Jagody */
    if(o&&all(o).includes(d)&&d.c.stage==="Basic"){ const cw=all(o).map(g=>!wtOff(g)&&(g.c._sup||"").match(/As long as you have at least (\d+) other (.+?) in play, all of your Basic \{([GRWLPFDMNC])\} Pokémon take (\d+) less damage/i)&&{g,m:(g.c._sup||"").match(/As long as you have at least (\d+) other (.+?) in play, all of your Basic \{([GRWLPFDMNC])\} Pokémon take (\d+) less damage/i)}).find(z=>z&&all(o).filter(h=>h!==z.g&&h.c.n===z.m[2]).length>=+z.m[1]&&(d.c.t||[]).includes(z.m[3]==="C"?"Colorless":SYMT[z.m[3]])); if(cw) x=Math.max(0,x-+cw.m[4]); } // seria 25: Curly Wall
    return x; }
/* @if !cf11 */
  const atkL0=f=>{ if(pwrSave(f)||handLk(f)||slack(f)||frig(f)||RUL.cantAtk(f)) return []; let b=(f.c._atks||[]).filter(a=>T===2||!/only if you go second, and only during your first turn/i.test(a.e||a.t||"")); /* seria 127 */ if(f.tool&&f.tool._tmAt&&!(STAD&&STAD.c.n==="Jamming Tower")&&(f.tool.n!=="Core Memory"||f.c.n==="Mega Zygarde ex")) b=b.concat(f.tool._tmAt.map(a=>Object.assign({},a,{_from:f.tool.n}))); /* boty 07 */ if((f.under||[]).length){ const q0=P.find(x=>x.act===f||x.bench.includes(f)); if(q0&&all(q0).some(g=>!wtOff(g)&&(g.c.ab||[]).some(x=>/^Each of your evolved Pokémon can use any attack from its previous Evolutions/i.test(x.e||"")))) b=b.concat(f.under.filter(c=>c&&c.c==="P").flatMap(c=>(c._atks||[]).map(a=>Object.assign({},a,{_from:c.n})))); } /* seria 62: Memory Dive */ if(!(f.c.ab||[]).some(a=>/can use the attacks of any of your Benched Pokémon/i.test(a.e||""))) return b; const q=P.find(x=>x.act===f); if(!q) return b; // seria 10: Mew ex
/* @else */
  const atkL0=f=>{ if(pwrSave(f)||handLk(f)||slack(f)||frig(f)||RUL.cantAtk(f)) return []; let b=(f.c._atks||[]).filter(a=>T===2||!/only if you go second, and only during your first turn/i.test(a.e||a.t||"")); /* seria 127 */ if(f.tool&&f.tool._tmAt&&!toolOff(f.tool)&&(f.tool.n!=="Core Memory"||f.c.n==="Mega Zygarde ex")) b=b.concat(f.tool._tmAt.map(a=>Object.assign({},a,{_from:f.tool.n}))); /* boty 07 */ if((f.under||[]).length){ const q0=P.find(x=>x.act===f||x.bench.includes(f)); if(q0&&all(q0).some(g=>!wtOff(g)&&(g.c.ab||[]).some(x=>/^Each of your evolved Pokémon can use any attack from its previous Evolutions/i.test(x.e||"")))) b=b.concat(f.under.filter(c=>c&&c.c==="P").flatMap(c=>(c._atks||[]).map(a=>Object.assign({},a,{_from:c.n})))); } /* seria 62: Memory Dive */ if(!(f.c.ab||[]).some(a=>/can use the attacks of any of your Benched Pokémon/i.test(a.e||""))) return b; const q=P.find(x=>x.act===f); if(!q) return b; // seria 10: Mew ex
/* @endif */
    return b.concat(q.bench.flatMap(g=>(g.c._atks||[]).map(a=>Object.assign({},a,{_from:g.c.n})))); };
  /* taki sam cudzy atak (np. kilka Slowbro na Ławce) pokazujemy raz; różne ataki o tej samej nazwie zostają */
  const atkSig=a=>[a.n,a.base,a.bonus,a.times?1:0,a.cost,JSON.stringify(a.need||{}),a.e].join("|"), uniqA=L=>{ if(!L.some(a=>a._from)) return L; const S=new Set(L.filter(a=>!a._from).map(atkSig)); return L.filter(a=>{ if(!a._from) return true; const k=atkSig(a); if(S.has(k)) return false; S.add(k); return true; }); };
  const atkL=f=>uniqA(atkL0(f));
/* @if cf11 */
  const atks=f=>atkL(f).filter(a=>{ const fx=atkFx(a); return a.base>0||a.bonus>0||fx.corrode||fx.drag||fx.perHand||fx.perOH||fx.perEAll||fx.copy||fx.seek||fx.salvo||fx.tt||fx.koCond||fx.koSix||fx.hack||fx.memLock||fx.hydra||(CF41.matcha()&&fx.matcha); }); /* 41: S120 Matcha Spin */
/* @else */
  const atks=f=>atkL(f).filter(a=>{ const fx=atkFx(a); return a.base>0||a.bonus>0||fx.corrode||fx.drag||fx.perHand||fx.perOH||fx.perEAll||fx.copy||fx.seek||fx.salvo||fx.tt||fx.koCond||fx.koSix||fx.hack||fx.memLock||fx.hydra; });
/* @endif */
  function discXL(p,f,X){ if(X.self) return eCards(f).map(c=>({g:f,c})); return all(p).sort((x,y)=>(x===f)-(y===f)||potential(x)-potential(y)).flatMap(g=>eCards(g).filter(c=>provOn(c,g.c).some(u=>unitFits(u,X.ty))).map(c=>({g,c}))); } /* seria 48: Inferno X, Garland Ray */
  function discXk(f,X,dd,p,per){ const n=Math.min(discXL(p,f,X).length,X.max); if(!dd||!per) return n; return Math.min(n,Math.max(1,Math.ceil((hpOf(dd)-dd.dmg)/per))); }
  function healTyL(p,H){ return (H.act?[p.act]:all(p)).filter(g=>g&&g.dmg>0&&(!H.ty||(g.c.t||[]).includes(H.ty))); } /* seria 70 */
/* @if !cf11 */
function healTyDo(p,H){ let k=0; for(const g of healTyL(p,H)){ const x=Math.min(g.dmg,hx(H.n)); g.dmg-=x; k+=x; } lg&&lg(`… leczy łącznie ${k} obrażeń.`); }
function healBoth(p,n){ for(const q of [p,P[1-p.i]]) for(const g of all(q)) if(g.dmg>0&&!hLock(q,g)){ const h=Math.min(hx(n),g.dmg); g.dmg-=h; lg&&lg(`… ${nm(g.c)} leczy ${h}.`); } } /* seria 47: Grisham, Gentle Light */
/* @else */
function healTyDo(p,H){ let k=0; for(const g of healTyL(p,H)){ const x=Math.min(g.dmg,hx(H.n)); g.dmg-=x; if(x>0) g.healT=T; k+=x; } lg&&lg(`… leczy łącznie ${k} obrażeń.`); }
function healBoth(p,n){ for(const q of [p,P[1-p.i]]) for(const g of all(q)) if(g.dmg>0&&!hLock(q,g)){ const h=Math.min(hx(n),g.dmg); g.dmg-=h; if(h>0) g.healT=T; lg&&lg(`… ${nm(g.c)} leczy ${h}.`); } } /* seria 47: Grisham, Gentle Light */
/* @endif */
  function noRc(f){ if(f.att.some(x=>x&&x.n==="Magnetic Metal Energy")&&(f.c.t||[]).includes("Metal")) return true; if(wtOff(f)||!/If your opponent has any Pokémon ex in play, this Pokémon has no Retreat Cost/i.test(f.c._sup||"")) return false; const q=P.find(x=>x&&all(x).includes(f)); return !!q&&all(P[1-q.i]).some(g=>g.c.ex); } /* seria 47: Magnetic Metal Energy, Punk Out */
  function bindRc(f){ const q=P.find(x=>x&&x.act===f); if(!q) return 0; const o=P[1-q.i]; let n=0, m; for(const g of all(o)) if(!wtOff(g)&&(m=(g.c._sup||"").match(/Your opponent's Active (Evolution )?Pokémon's Retreat Cost is ((?:\{[A-Z]\})+) more/i))&&!(m[1]&&f.c.stage==="Basic")) n+=m[2].length/3; /* seria 85: Big Net */ return n; } /* seria 46: Binding Flame */
  function handLk(f){ let m; if(!f||wtOff(f)||!(m=(f.c._sup||"").match(/This Pokémon can't use attacks unless you have (\d+) or more cards in your hand/i))) return false; const q=P.find(x=>x&&all(x).includes(f)); return !!q&&q.hand.filter(Boolean).length<+m[1]; } /* seria 46: Restricted Activation */
  function slack(f){ if(!f||wtOff(f)||!/^If your opponent has no Pokémon ex or Pokémon V in play, this Pokémon can't attack/i.test(f.c._sup||"")) return false; const o=P.find(x=>!all(x).includes(f)); return !!o&&!all(o).some(g=>g.c.ex||g.c.mega||/ V(MAX|STAR)?$/.test(g.c.n)); } /* seria 121: Born to Slack */
  function frig(f){ const q=P.find(x=>all(x).includes(f)); return !!q&&q.frigT===T&&f.att.filter(x=>x&&x.c==="E").length<=2; } /* seria 125: Frigid Fangs */
  function pwrSave(f){ let m; if(!f||!(m=(f.c._sup||"").match(/This Pokémon can't attack unless you have (\d+) or more (.+?)'s Pokémon in play/i))||wtOff(f)) return false; const q=P.find(x=>all(x).includes(f)); return !q||all(q).filter(g=>g.c.n.startsWith(m[2]+"'s ")).length<+m[1]; } // seria 27: Power Saver
/* @if !cf11 */
  function bestAtk(f,p,o,d){ let b=null,bv=-1; if(!f) return null; for(const a of atks(f)){ if(!payable(f,a)) continue; if(T===1&&!ft1(a)&&!debut(f)) continue; if((f.rest===T-2&&(f.restA==="all"||f.restA===a.n)||p.restP===T-2)) continue; if(atkFx(a).noRep&&p.lastA&&p.lastA.T===T-2&&p.lastA.n===a.n) continue; const x=dmgOf(f,a,d||o.act,p,o), ko=(d||o.act)&&x>=hpOf(d||o.act)-(d||o.act).dmg; const v=x+(ko?1000+((d||o.act).c._prizes||1)*100:0)+(atkFx(a).spread||0)/2; if(v>bv){bv=v;b={a,x,ko};} } return b; }
/* @else */
/* @if cf11 */
  function bestAtk(f,p,o,d){ let b=null,bv=-1; if(!f) return null; for(const a of atks(f)){ if(!payable(f,a)) continue; if(T===1&&!ft1(a)&&!fxFirstOk(p,f.c,"attack",a.n)&&!debut(f)) continue; if(!fxReq(p,f.c,"attack",a.n,f)) continue; if((f.rest===T-2&&(f.restA==="all"||f.restA===a.n)||p.restP===T-2)) continue; if(atkFx(a).noRep&&p.lastA&&p.lastA.T===T-2&&p.lastA.n===a.n) continue; const x=dmgOf(f,a,d||o.act,p,o), ko=(d||o.act)&&x>=hpOf(d||o.act)-(d||o.act).dmg; let v=x+(ko?1000+((d||o.act).c._prizes||1)*100:0)+(atkFx(a).spread||0)/2; if(CF41.matcha()&&atkFx(a).matcha){ const M=atkFx(a).matcha; if(p.discard.filter(c=>c&&c.c==="P"&&(c.ab||[]).some(y=>y.n===M.ab)).length<M.n) continue; v+=M.c*10*(o?all(o).length:0)/2; } /* 41: S120 – próg z tekstu karty, wartość jak rozrzut */ if(v>bv){bv=v;b={a,x,ko};} } return b; }
/* @else */
  function bestAtk(f,p,o,d){ let b=null,bv=-1; if(!f) return null; for(const a of atks(f)){ if(!payable(f,a)) continue; if(T===1&&!ft1(a)&&!fxFirstOk(p,f.c,"attack",a.n)&&!debut(f)) continue; if(!fxReq(p,f.c,"attack",a.n,f)) continue; if((f.rest===T-2&&(f.restA==="all"||f.restA===a.n)||p.restP===T-2)) continue; if(atkFx(a).noRep&&p.lastA&&p.lastA.T===T-2&&p.lastA.n===a.n) continue; const x=dmgOf(f,a,d||o.act,p,o), ko=(d||o.act)&&x>=hpOf(d||o.act)-(d||o.act).dmg; const v=x+(ko?1000+((d||o.act).c._prizes||1)*100:0)+(atkFx(a).spread||0)/2; if(v>bv){bv=v;b={a,x,ko};} } return b; }
/* @endif */
/* @endif */
  const potential=f=>Math.max(0,...atks(f).map(a=>{ const fx=atkFx(a); return fx.perHand?fx.perHand*6:fx.perOH?fx.perOH*5:fx.perEAll?fx.perEAll*4:fx.copy?150:fx.salvo?fx.salvo.n*fx.salvo.d:fx.tt?50:fx.koCond?150:fx.koSix?100:fx.hack?15:fx.memLock?20:a.eff; }));
  function eNeed(f,a){ const m=missing(f,a); return Math.max(m.miss.length,m.tot); } /* boty 08 */
  function threat(q,f){ const g=q&&q.act; if(!g||!f) return 0; const qq=P[1-q.i]; let x=0; for(const a of atks(g)){ if(eNeed(g,a)>1) continue; x=Math.max(x,dmgOf(g,a,f,q,qq)||0); } return x; } /* boty 08: ile Aktywny rywala zada f w swojej turze (z 1 dołożoną Energią) */
  function doomed(p,f){ return !!f&&threat(P[1-p.i],f)>=hpOf(f)-f.dmg; } /* boty 08 */
  function botX(p,f,a){ const W=p.W; if(!W.atKO&&!W.atDoom) return 0; const o=P[1-p.i]; let v=0;
    if(W.atKO&&o.act&&eNeed(f,a)<=1&&(dmgOf(f,a,o.act,p,o)||0)>=hpOf(o.act)-o.act.dmg) v+=W.atKO; /* Energia tam, gdzie da KO w tej/następnej turze */
    if(W.atDoom&&f===p.act&&p.bench.length&&doomed(p,f)) v-=W.atDoom; /* nie karm Aktywnego, który i tak padnie */
    return v; } /* boty 08 */
  function skE(p){ return [p.deck,p.hand,p.discard,p.prizes,...all(p).map(f=>f.att)].flat().filter(x=>x&&x.c==="E"); } /* boty E5k: czy talia w ogóle opłaci atak */
  function skPay(p,f,a){ const K=f.c.k+"|"+a.n; p._pay=p._pay||{}; if(p._pay[K]!=null) return p._pay[K]; const E=skE(p), need=cAdj(f,a).need||{}; let ok=true;
    for(const t of Object.keys(need)){ if(t==="Colorless") continue; if(!E.some(x=>provOn(x,f.c).some(u=>u===t||unitFits(u,t)))){ ok=false; break; } } return p._pay[K]=ok; }
  function deadAtk(p,f){ const L=atks(f); return L.length>0&&L.every(a=>!skPay(p,f,a)); }
  function seekDeck(p){ if(p._skd==null) p._skd=[p.deck,p.hand,p.discard,p.prizes].flat().concat(all(p).map(f=>f.c)).some(c=>c&&c.c==="P"&&(c._atks||[]).some(a=>atkFx(a).seek)); return p._skd; }
  function sk2On(p){ return p.W.sk2V&&!(p.oo&&p.oo.sk2); }
  function imZero(p,f,a){ const o=P[1-p.i]; if(!o||!o.act||!(a.base>0)) return false; let x=1; try{ x=dmgOf(f,a,o.act,p,o); if(x>0&&o.act.c.ab&&!wtOff(o.act)&&(f.c.ex||f.c.mega)&&o.act.c.ab.some(z=>/^Prevent all damage done to this Pokémon by attacks from your opponent\x27s Pokémon ex/i.test(z.e||""))) x=0; }catch(e){} return x<=0; } /* E6: imV */
  /* ===== hdV: trudne archetypy – pełne wykorzystanie tury (tylko struktura karty i stanu, zero nazw kart) ===== */
  const hdOn=p=>!!(p&&p.W&&p.W.hdV);
  const hdOwnOk=(c,f)=>!(typeof c._owner==="string"&&c._owner&&!f.c.n.startsWith(c._owner+" "));
  function hdTry(f,add,rem,fn){ const a0=f.att,e0=f.e; f.att=a0.filter(x=>x!==rem).concat(add?[add]:[]); f.e=f.att.flatMap(x=>provOn(x,f.c)); try{ return fn(); } finally{ f.att=a0; f.e=e0; } } /* stan po dołożeniu/zdjęciu karty Energii, bez śladu */
  function hdGain(p,f,c){ /* ile daje karta Energii c na f: 0 = nie przybliża żadnego opłacalnego ataku */
    if(!f||!c||c.c!=="E"||!hdOwnOk(c,f)) return 0; const o=P[1-p.i]; let best=0;
    for(const a of atks(f)){ const n0=eNeed(f,a); if(n0<=0||!skPay(p,f,a)) continue; const n1=hdTry(f,c,null,()=>eNeed(f,a)); if(n1>=n0) continue;
      let x=0; try{ x=o&&o.act?dmgOf(f,a,o.act,p,o)||0:0; }catch(e){} best=Math.max(best,100+Math.min(300,Math.max(x,aPot(a,p)||0))*0.5+(n1===0?120:0)-n1*30+(f===p.act?40:0)+(li(p,f.c)>=0?20:0)); }
    return best; }
  function hdAttach(p){ /* cel wybrany przez bota nie może przyjąć żadnej Energii z ręki – nie marnuj przyłączenia */
    const E=[...new Set(p.hand.filter(c=>c&&c.c==="E"))]; if(!E.length) return null; const ok=f=>f&&f.noAtt!==T&&!RUL.cant("energy_attach",{tp:p,tf:f}); let b=null,bv=0;
    for(const f of all(p)) if(ok(f)) for(const c of E){ const v=hdGain(p,f,c); if(v>bv){ bv=v; b={f,c}; } }
    if(!b&&ok(p.act)&&p.bench.length&&p.ret!==T){ const o=P[1-p.i], n=bestAtk(p.act,p,o); if(!(n&&n.x>0)&&rcOf(p.act)>p.act.e.length&&p.bench.some(g=>(bestAtk(g,p,o)||{x:0}).x>0)){ const c=E.find(x=>hdOwnOk(x,p.act)); if(c) b={f:p.act,c}; } } /* odblokuj wycofanie */
    if(!b){ const c=E.find(x=>x.basicE); if(c&&all(p).some(g=>atkL(g).some(a=>{ const fx=atkFx(a); return fx.bolt&&!fx.boltSelf&&!fx.boltMax; }))){ const f=p.bench.filter(ok).sort((x,y)=>potential(y)-potential(x))[0]||(ok(p.act)?p.act:null); if(f) b={f,c}; } } /* paliwo ataku liczącego Energie w grze */
    if(!b) return null; p.hand.splice(p.hand.indexOf(b.c),1); b.f.att.push(b.c); b.f.e=b.f.att.flatMap(x=>provOn(x,b.f.c)); return b.f; }
  const hdLoses=c=>/shuffles? (?:your|their) hand|discards? (?:your|their) hand|your hand (?:into|on the bottom)/i.test(c&&c.e||""); /* Supporter, po którym ręka przepada */
  function hdPrep(p,o){ for(const st of [()=>evolveAll(p,p.turns===1),()=>attachEnergy(p),()=>playTools(p),()=>playStadium(p,o)]){ if(OVER||!p.act||!o.act) break; st(); } }
  function hdAgain(p,o){ for(const st of [()=>useAbilities(p),()=>playItems(p,o),()=>benchUp(p),()=>evolveAll(p,p.turns===1),()=>attachEnergy(p),()=>useAbilities(p),()=>playTools(p),()=>retreat(p,o)]){ if(OVER||!p.act||!o.act) break; st(); } } /* drugi przebieg: nowy Aktywny i dobrane karty mogą jeszcze coś dać */
  function attacker(p){ // na kogo dokładać Energię: najsilniejszy Pokémon z linii gwiazdy, potem Aktywny
    let best=null,bv=-1; for(const f of all(p)){ const a=topAtk(f,p); if(!a) continue; if(sk2On(p)&&deadAtk(p,f)) continue; const m=missing(f,a); if(!m.miss.length&&m.tot<=0) continue; const v=(p.W.skA&&atkFx(a).seek?p.W.skA:potential(f))+(li(p,f.c)>=0?p.W.atLine+li(p,f.c)*p.W.atStep:0)+(f===p.act?p.W.atAct:0)-m.tot*p.W.atMiss+botX(p,f,a)+(p.W.plAt&&p.S&&p.S.PLAN&&p.S.PLAN.at[f.c.n]?p.W.plAt*p.S.PLAN.at[f.c.n]:0)-(p.W.imV&&imZero(p,f,a)?p.W.imV:0); if(v>bv){bv=v;best=f;} } return best; }
  const aPot=(a,p)=>{ const fx=atkFx(a); return fx.seek&&p&&p.W.skA?p.W.skA:fx.perHand?fx.perHand*6:fx.perOH?fx.perOH*5:fx.perEAll?fx.perEAll*4:fx.copy?150:fx.salvo?fx.salvo.n*fx.salvo.d:fx.tt?50:fx.koCond?150:fx.koSix?100:fx.hack?15:fx.memLock?20:a.eff; };
  const topAtk=(f,p)=>atks(f).slice().sort((x,y)=>aPot(y,p)-aPot(x,p))[0]||null;
  function attachAny(p,src,f,types){ const i=src.findIndex(c=>c&&c.c==="E"&&c.basicE&&(!types||!types.length||types.includes(c._etype))); if(i<0) return false; const c=src.splice(i,1)[0]; f.att.push(c); f.e.push(...provOn(c,f.c)); return true; }
  function accTg(p,A){ return (A.bench?p.bench:all(p)).filter(f=>(!A.only||!A.only.length||(f.c.t||[]).some(t=>A.only.includes(t)))&&(!A.stage||f.c.stage===A.stage)&&(!A.owner||f.c.n.startsWith(A.owner+" "))); } /* seria 74: owner */
  function eHas(p,A){ return A.from!=="discard"||p.discard.some(x=>x&&x.c==="E"&&x.basicE&&(!A.types||!A.types.length||A.types.includes(x._etype))); }
  function gongOf(c){ const m=(c.e||"").match(/^Search your deck for a Basic \{([A-Z])\} Energy card or a Basic \{([A-Z])\} Pokémon/i); return m?{e:SYMT[m[1]],p:SYMT[m[2]]}:null; } /* bugi-b1 bot: Fighting Gong */
  function gongPlan(p,c){ const g=gongOf(c); if(!g) return null; const w=wanted(p), dE=p.deck.filter(x=>x&&x.basicE&&x._etype===g.e), dP=p.deck.filter(x=>x&&x.c==="P"&&x.stage==="Basic"&&(x.t||[]).includes(g.p)).sort((x,y)=>(w.includes(y.n)-w.includes(x.n))||cVal(p,y)-cVal(p,x)||(y.hp||0)-(x.hp||0)), room=benchMax(p)-p.bench.length>0, noBasic=!p.hand.some(x=>x&&x.c==="P"&&x.stage==="Basic");
    if(dP[0]&&room&&(noBasic||w.includes(dP[0].n))) return {c:dP[0]}; if(dE.length) return {c:dE[0]}; if(dP[0]&&room) return {c:dP[0]}; return null; }
  function gongDo(p,pl){ p.deck.splice(p.deck.indexOf(pl.c),1); p.hand.push(pl.c); shuffleArr(p.deck,r); lg&&lg(`… bierze ${nm(pl.c)}.`); }
  function trumpetTg(p,A){ if(A.tera&&!all(p).some(g=>g.c.tera)) return []; const ne=p.discard.filter(x=>x&&x.basicE).length; if(!ne) return []; return accTg(p,A).slice().sort((x,y)=>potential(y)-potential(x)).slice(0,Math.min(A.multi,ne)); } /* bugi-b1 bot: Glass Trumpet */
  function trumpetDo(p,A,tg){ let k=0; for(const f of tg) k+=accel(p,A,f,true); lg&&lg(`… przyłącza ${k} Energii z kupki odrzuconych (${tg.map(f=>nm(f.c)).join(", ")}).`); }
  function accPick(p,A){ const L=accTg(p,A), a=attacker(p); return L.includes(a)?a:L.sort((x,y)=>potential(y)-potential(x))[0]; }
  function salvTg(p){ const tg=[]; for(const f of all(p)){ if(f.ev===T) continue; const sn=new Set(); for(const x of p.deck) if(x&&x.ev===f.c.n&&!x._sup&&!sn.has(x.n)){ sn.add(x.n); tg.push({f,c:x}); } } return tg; } // seria 21: Salvatore
  /* Grimsley's Move: dowolny Pokémon {D} (także Stage 1 i 2) z wierzchu talii prosto na Ławkę; reszta obejrzanych potasowana na spód */
  function digBench(p,D,c,seen){ const rest=seen.filter(x=>x!==c); for(const x of seen) p.deck.splice(p.deck.lastIndexOf(x),1); shuffleArr(rest,r); p.deck.unshift(...rest); if(c) p.bench.push(put(p,c)); }
/* @if !cf11 */
  function trOk(p,c){ const S=c._S||{}, A=S.accel; // seria 20
/* @else */
  function trOk(p,c){ if(!fxReq(p,c,"trainer")) return false; /* cf11 P4: requires/restrictions */ const S=c._S||{}, A=S.accel; // seria 20
/* @endif */
    if(S.dig&&S.dig.bench&&(p.bench.length>=benchMax(p)||S.dig.notFirst&&p.turns<2||!p.deck.length)) return false;
/* @if fix_trzy */
    if(A&&A.tera&&!all(p).some(g=>g.c.tera)) return false; /* Glass Trumpet */
/* @endif */
    if(S.last&&p.hand.some(x=>x&&x!==c)) return false; /* seria 113: Cassiopeia */
    if(S.mask&&!(p.discard.some(x=>maskOk(x,S.mask))&&all(p).some(g=>maskOk(g.c,S.mask)))) return false; /* seria 59 */
    if(S.devolve&&!all(p).some(g=>(g.under||[]).length&&(g.c.t||[]).includes(S.devolve))) return false; /* seria 60 */
    if(S.flute&&!P[1-p.i].deck.length) return false; /* seria 61 */
    if(S.haul&&!p.discard.some(x=>haulOk(x,S.haul))) return false; /* seria 64 */
    if(S.tome&&!(p.hand.filter(x=>x&&x.n===c.n).length>=2&&p.discard.some(tomeOk)&&all(p).some(g=>tomeOk(g.c)))) return false; /* seria 61 */
    if(!p.bench.length&&/^Switch your Active (?:Team Rocket's )?Pokémon with 1 of your Benched/i.test(c.e||"")) return false; // P53
    if(S.eswitch&&(all(p).length<2||!all(p).some(g=>eCards(g).some(x=>x&&x.basicE)))) return false;
    if(S.acer){ const o=P.find(x=>x!==p); if(!o||o.prizes.length>S.acer) return false; }
    if(S.torch){ const o=P.find(x=>x!==p); if(!p.hand.some(x=>x&&x!==c&&x.basicE&&(x.t||[]).includes("Fire"))||!(STAD||o&&all(o).some(d=>d.tool||d.att.some(e=>e&&e.c==="E"&&!e.basicE)))) return false; }
    if(S.lisia){ const o=P.find(x=>x!==p); if(!o||!o.bench.some(g=>g.c.stage==="Basic")) return false; }
    if(S.morty&&p.hand.filter(x=>x&&x!==c).length<1) return false; // seria 26
    if(S.salv&&!salvTg(p).length) return false; if(S.ustamp&&!ustOk(p,S.ustamp)) return false;
    if(S.giov&&!(isTR(p.act)&&p.bench.some(isTR)&&P[1-p.i].bench.length)) return false;
    if(S.draw&&S.draw.surf&&!p.bench.length) return false;
    if(S.bianca&&!biaTg(p,S.bianca).length) return false; if(A&&c.c==="T"&&!A.cond&&!A.self&&(!accTg(p,A).length||!eHas(p,A))) return false; if(S.behind&&!(p.prizes.length>P[1-p.i].prizes.length)) return false;
    if(c.c==="T"&&!S.draw){ const D=p.discard.filter(Boolean), R=S.recover; // seria 12: bez pasujących kart na kupce nie da się zagrać
      if(S.reshuf&&!D.some(x=>S.reshuf.e?x.basicE:x.c==="P")) return false;
      if(R&&!D.some(x=>(R.s&&x.c==="T"&&x.sub==="Supporter")||(R.e&&x.basicE&&(!R.type||x._etype===R.type))||(R.p&&x.c==="P"&&(!R.type||(x.t||[]).includes(R.type))))) return false; }
    if(S.scrap&&![...all(p),...all(P[1-p.i])].some(d=>d.tool)) return false; if(S.ruff&&!all(P[1-p.i]).some(ruffV)) return false;
    if(S.hammer&&S.hammer.spec&&!all(P[1-p.i]).some(d=>hamE(d,S.hammer))) return false;
    if(S.hammer&&S.hammer.ko&&p.koNT!==T-1) return false; /* seria 44: Rust Syndicate Grunt */
    if(S.scoop&&all(p).length<2) return false; /* seria 45 */ // seria 19
    if(S.hassel&&p.koNT!==T-1) return false;
    if(S.janine&&!(janTg(p).length&&p.deck.some(x=>x&&x.basicE&&x._etype==="Darkness"))) return false;
    return true; }
  function telepOk(c,f){ const m=(c.e||"").match(/attach this card from your hand to an? \{([A-Z])\} Pokémon/i); return !m||(f.c.t||[]).includes(SYMT[m[1]]); }
  function telep(p,c,f,hum){ if(!telepOk(c,f)) return; const s=c._S.search, room=benchMax(p)-p.bench.length, L=p.deck.filter(x=>x&&x.c==="P"&&x.stage==="Basic"&&(!s.type||(x.t||[]).includes(s.type)));
    const fin=sel=>{ for(const x of sel){ p.deck.splice(p.deck.indexOf(x),1); p.bench.push(put(p,x)); } shuffleArr(p.deck,r); lg&&lg(sel.length?`… ${nm(c)}: na Ławkę ${sel.map(nm).join(", ")}.`:`… ${nm(c)}: nic nie trafia na Ławkę.`); };
    if(!L.length||room<=0){ shuffleArr(p.deck,r); lg&&lg(`… ${nm(c)}: ${room<=0?"Ławka pełna":"brak pasujących Pokémonów w talii"}.`); return; }
    const n=Math.min(s.n,room,L.length); if(hum) pick(`${c.n}: wybierz do ${n} Pokémonów Basic na Ławkę`,L.map(x=>({c:x})),0,n,sel=>fin(sel.map(o=>o.c))); else fin(L.sort((a,b)=>cVal(p,b)-cVal(p,a)).slice(0,n)); }
  function attachFrom(p,src,f,types){ const okC=c=>!(c&&c.c==="E"&&typeof c._owner==="string"&&c._owner&&!f.c.n.startsWith(c._owner+" ")); // seria 19
    if(src.every(okC)) return attachFrom0(p,src,f,types);
    const idxs=[]; for(let k=0;k<src.length;k++) if(okC(src[k])) idxs.push(k);
    const tmp=idxs.map(k=>src[k]), n0=tmp.length, ok=attachFrom0(p,tmp,f,types);
    if(ok&&tmp.length===n0-1){ const att=f.att[f.att.length-1], j=idxs.find(k=>src[k]===att); if(j!=null) src.splice(j,1); }
    return ok; }
  function attachFrom0(p,src,f,types){ const a=topAtk(f); if(!a) return false; const m=missing(f,a);
    let i=-1; for(const t of m.miss){ i=src.findIndex(c=>c&&c.c==="E"&&c._etype===t&&(!types||!types.length||types.includes(t))); if(i<0&&(!types||!types.length)) i=src.findIndex(c=>c&&c.c==="E"&&!c.basicE&&provOn(c,f.c).some(u=>unitFits(u,t))); if(i>=0) break; }
    if(i<0&&m.tot>m.miss.length) i=src.findIndex(c=>c&&c.c==="E"&&(!types||!types.length||types.includes(c._etype)));
    if(i<0) return false; const c=src.splice(i,1)[0]; f.att.push(c); f.e.push(...provOn(c,f.c)); return true; }
  // --- czego szukać ---
  function wanted(p){ const w=[], L=p.X.line, inPlay=all(p); let top=-1; for(const f of inPlay) top=Math.max(top,li(p,f.c));
    const inH=n=>p.hand.some(c=>c&&c.n===n);
    if(L.length){ if(top<0&&!inH(L[0])) w.push(L[0]); for(let i=Math.max(top,0)+1;i<L.length;i++){ if(inH(L[i])) continue; if(L.length===3&&i===1&&p.hand.some(c=>c&&c._S.candy)) continue; w.push(L[i]); }
      const nb=inPlay.filter(f=>li(p,f.c)>=0).length+p.hand.filter(c=>c&&c.n===L[0]).length; if(nb<2&&!w.includes(L[0])) w.push(L[0]); }
    // ewolucje Pokémonów, które już leżą (np. Pidgey → Pidgeot ex)
    for(const f of inPlay){ const nx=p.deck.find(c=>c&&c.ev===f.c.n&&!w.includes(c.n)); if(nx&&w.length<4) w.push(nx.n); }
    if(inPlay.length+p.hand.filter(isBasic).length<3){ const b=p.deck.find(c=>isBasic(c)&&!w.includes(c.n)); if(b) w.push(b.n); }
    { const t=cpTgt(p); if(t&&!w.includes(t)&&!p.hand.some(c=>c&&c.n===t)&&all(p).some(f=>li(p,f.c)>=0)) w.splice(1,0,t); } /* boty E5: Zoroark */
    return w; }
  const needE=p=>{ const f=attacker(p); return !!f&&!p.hand.some(c=>c&&c.c==="E"); };
  function candyBase(p,st){ const L=(p.S&&p.S.list)||[]; const s1=L.find(c=>c&&c.n===st.ev); return s1&&s1.ev||null; } /* E6 */
  function candyAny(p){ const L=(p.S&&p.S.list)||[]; return all(p).some(f=>f.c.stage==="Basic"&&L.some(c=>c&&c.stage==="Stage 2"&&candyBase(p,c)===f.c.n&&(p.hand.includes(c)||p.deck.includes(c)))); } /* E6 */
  function cVal(p,c){ if(!c) return 0; const S=c._S||{}, w=wanted(p);
    if(c.c==="P") return w.includes(c.n)?10:0; if(c.c==="E") return needE(p)&&c.basicE?8:0; let v=0;
    if(S.search&&w.length) v=7; if(S.candy&&p.X.L===3&&!p.hand.some(x=>x&&x._S.candy)) v=Math.max(v,7); if(p.W.gcV&&S.candy&&!p.hand.some(x=>x&&x._S&&x._S.candy)&&candyAny(p)) v=Math.max(v,7); /* E6 */ if(S.esearch&&needE(p)) v=Math.max(v,6);
    if(c._roles&&c._roles.includes("gust")&&!p.hand.some(x=>x&&x._roles&&x._roles.includes("gust"))) v=Math.max(v,5);
    if(c.sub==="Supporter"&&S.draw&&!p.hand.some(x=>x&&x.sub==="Supporter")) v=Math.max(v,2+S.draw.n/2); return v; }
  function fetchP(p,S){ if(S.dawn){ const got=[]; for(const st of ["Basic","Stage 1","Stage 2"]){ const L=p.deck.filter(c=>c&&c.c==="P"&&c.stage===st); const w=wanted(p); const c=L.find(x=>w.includes(x.n))||L[0]; if(c){ p.deck.splice(p.deck.indexOf(c),1); got.push(c); } } p.hand.push(...got); shuffleArr(p.deck,r); return got; }
    const w=wanted(p), got=[]; const ok=c=>c&&c.c==="P"&&(!S.basic||c.stage==="Basic")&&(!S.evo||c.stage!=="Basic")&&(!S.st||c.stage===S.st)&&(!S.hp||(c.hp||999)<=S.hp)&&(!S.owner||c.n.startsWith(S.owner+" "))&&(!S.type||(c.t||[]).includes(S.type))&&!(S.noRB&&(c.ex||c.mega))&&(!S.tera||c.tera)&&(!S.mega||c.mega)&&(!S.exOnly||c.ex);
    for(const n of w){ if(got.length>=S.n) break; const i=p.deck.findIndex(c=>c&&c.n===n&&ok(c)); if(i>=0) got.push(p.deck.splice(i,1)[0]); }
    if(!got.length){ const i=p.deck.findIndex(ok); if(i>=0&&all(p).length<4) got.push(p.deck.splice(i,1)[0]); }
    if(S.combE) while(got.length<S.n){ const i=p.deck.findIndex(c=>c&&c.basicE&&c._etype===S.combE); if(i<0) break; got.push(p.deck.splice(i,1)[0]); } // seria 16
    p.hand.push(...got); shuffleArr(p.deck,r); return got; }
  function eFetch(p,k,ty){ if(ty){ const got=[]; for(const t of ty){ const j=p.deck.findIndex(x=>x&&x.basicE&&x._etype===t); if(j>=0) got.push(p.deck.splice(j,1)[0]); } p.hand.push(...got); shuffleArr(p.deck,r); return got; } const f=attacker(p), want=f?missing(f,topAtk(f)).miss:[]; const got=[]; for(let i=0;i<Math.min(k,3);i++){ let j=p.deck.findIndex(x=>x&&x.basicE&&want.includes(x._etype)); if(j<0) j=p.deck.findIndex(x=>x&&x.basicE); if(j<0) break; got.push(p.deck.splice(j,1)[0]); } p.hand.push(...got); shuffleArr(p.deck,r); return got; }
  function drawEff(p,D){ if(D.recon){ const k=Math.min(D.recon,p.deck.length); if(!k) return 0; const top=p.deck.splice(p.deck.length-k,k).reverse(); /* seria 116: Recon Directive */
      const take=c=>{ top.splice(top.indexOf(c),1); p.hand.push(c); p.deck.unshift(...top); lg&&lg(p.i===H&&(ACTR==null||ACTR===(opt.human||0))?`… bierzesz ${nm(c)} na rękę${top.length?`, ${top.map(nm).join(", ")} pod talię`:""}.`:`… bierze 1 kartę na rękę, ${top.length} pod talię.`); };
      if(p.i===H&&top.length>1){ pick(`Wierzch talii: którą kartę wziąć na rękę? (druga idzie pod talię)`,top.map(c=>({c})),1,1,sel=>take(sel[0].c)); return 1; }
      take(top[0]); return 1; }
if(D.emma){ const L=P[1-p.i].hand.filter(c=>c&&c.c==="P"); lg&&lg(`… w ręce rywala Pokémonów: ${L.length}.`); D=Object.assign({},D,{emma:0,n:L.length}); } /* seria 86 */ if(D.coin){ const h=flip("Moneta"); D=Object.assign({},D,{coin:0,n:h?D.coin[0]:D.coin[1]}); } /* seria 84 */ if(D.perAnc) D=Object.assign({},D,{perAnc:0,n:all(p).filter(g=>LAB_ANC.test(g.c.n)).length}); if(D.perOMega){ const oo=P.find(x=>x!==p); D=Object.assign({},D,{perOMega:0,n:oo?all(oo).filter(g=>g.c.mega).length:0}); } if(D.oppAlt){ const oo=P.find(x=>x!==p); if(oo&&oo.prizes.length<=D.oppAlt.k) D=Object.assign({},D,{n:D.oppAlt.n}); D=Object.assign({},D,{oppAlt:0}); } /* seria 99 */ if(D.more){ const k=drawEff(p,Object.assign({},D,{more:0})); if(p.hand.filter(Boolean).length>=D.more.at){ draw(p,D.more.n); lg&&lg(`… ${D.more.at}+ kart w ręce – dobiera jeszcze ${D.more.n}.`); return k+D.more.n; } return k; } /* seria 82 */ if(D.harl){ const h=flip("Harlequin"); D=Object.assign({},D,{n:h?D.harl[0]:D.harl[2],bothN:h?D.harl[1]:D.harl[3]}); } /* seria 78 */ if(D.oppLow){ const oo=P.find(x=>x!==p); if(oo&&oo.prizes.length<=D.oppLow.k) D=Object.assign({},D,{n:D.n+D.oppLow.n}); } /* seria 75 */ if(D.mode==="lucian"){ const L=[p,P.find(x=>x!==p)].filter(Boolean), any=L.some(q=>q.hand.some(Boolean)); /* seria 39: Lucian */
    for(const q of L){ const h=q.hand.splice(0).filter(Boolean); shuffleArr(h,r); q.deck.unshift(...h); } if(!any) return 0;
    for(const q of L){ const n=flip(`Lucian – ${q.name}`)?6:3; draw(q,n); if(q!==p) lg&&lg(`… ${esc(q.name)} kładzie rękę pod talię i dobiera ${q.hand.length}.`); } return p.hand.length; } if(D.both){ const q=P.find(x=>x!==p); if(q){ q.deck.push(...q.hand.splice(0)); shuffleArr(q.deck,r); draw(q,D.bothN||D.n); lg&&lg(`… ${esc(q.name)} też tasuje rękę do talii i dobiera ${q.hand.length}.`); } } if(D.each){ const q=P.find(x=>x!==p); if(q){ draw(q,D.n); lg&&lg(`… ${esc(q.name)} też dobiera ${D.n}.`); } } /* seria 52 */ const h0=p.hand.length; if(D.mode==="oppB"){ const q=P.find(x=>x!==p); draw(p,q?q.bench.length:0); return p.hand.length-h0; } if(D.mode==="add") draw(p,D.n); else if(D.mode==="refill") draw(p,Math.max(0,(D.tr8&&all(p).every(isTR)?D.tr8:D.n)-p.hand.length)); else if(D.mode==="discard"){ p.discard.push(...p.hand.splice(0)); draw(p,D.n); } else { p.deck.push(...p.hand.splice(0)); shuffleArr(p.deck,r); draw(p,D.n5&&p.prizes.length!==6?D.n5:D.n); } return p.hand.length-(D.mode==="add"||D.mode==="refill"?h0:0); }
  function emoveSrc(p,f,S){ const R=[]; for(const g of all(p)){ if(S.from==="other"&&g===f||S.from==="Benched"&&g===p.act) continue; for(const e of g.att) if(e&&e.c==="E"&&(!S.basic||e.basicE)&&(!S.type||provOn(e,g.c).includes(S.type))) R.push({f:g,c:e}); } return R; } // seria 36
  function emoveTo(p,f,S,src){ return (S.to==="self"?[f]:S.to==="act"?[p.act]:all(p)).filter(g=>g&&g!==src); }
  function emoveMv(src,e,dst){ src.att.splice(src.att.indexOf(e),1); src.e=src.att.flatMap(x=>provOn(x,src.c)); dst.att.push(e); dst.e=dst.att.flatMap(x=>provOn(x,dst.c)); }
  function emoveDo(p,src,e,dst,who){ emoveMv(src,e,dst); lg&&lg(`${who}: ${nm(e)} z ${nm(src.c)} do ${nm(dst.c)}.`); }
  function emoveBot(p,f,S){ const tg=S.to==="self"?f:S.to==="act"?p.act:(attacker(p)||p.act); if(!tg) return; const a=topAtk(tg); if(!a) return;
    for(let n=0;n<8;n++){ const m0=missing(tg,a).tot; if(m0<=0) break; let ok=false;
      for(const s1 of emoveSrc(p,f,S).filter(x=>x.f!==tg).sort((x,y)=>potential(x.f)-potential(y.f))){ emoveMv(s1.f,s1.c,tg); if(missing(tg,a).tot<m0){ emoveMv(tg,s1.c,s1.f); emoveDo(p,s1.f,s1.c,tg,esc(p.name)); ok=true; break; } emoveMv(tg,s1.c,s1.f); }
      if(!ok) break; } }
  function accel(p,S,f0,any){ const f=f0||attacker(p); if(!f) return 0; if(S.bench&&f===p.act) return 0; if(S.stage&&f.c.stage!==S.stage) return 0; if(S.only&&S.only.length&&!(f.c.t||[]).some(t=>S.only.includes(t))) return 0; if(S.owner&&!f.c.n.startsWith(S.owner+" ")) return 0; if(S.coin){ const nc=S.coin<.5?2:1; let okc=true; for(let i=0;i<nc;i++) if(!flip()) okc=false; if(!okc) return 0; }
    let src=S.from==="deck"?p.deck:S.from==="discard"?p.discard:p.hand, top=null; if(S.from==="top"){ top=p.deck.splice(Math.max(0,p.deck.length-S.look)); src=top; }
    let k=0, ty=S.types; for(let i=0;i<S.n;i++) if(attachFrom(p,src,f,ty)||any&&attachAny(p,src,f,ty)){ k++; if(S.each&&ty.length){ const z=f.att[f.att.length-1]; ty=ty.filter(u=>!((z&&z.t)||[]).includes(u)); if(!ty.length) break; } } /* seria 36: or 1 of each */ if(top){ if(S.bottom){ shuffleArr(top,r); p.deck.unshift(...top); top=null; } else p.deck.push(...top); } if(S.from==="deck"||top) shuffleArr(p.deck,r); return k; }
  function discardHandCost(p,k,skip){ const others=p.hand.filter(c=>c!==skip); if(others.length<k) return false; for(let j=0;j<k;j++){ let bi=-1,bv=99; p.hand.forEach((c,i)=>{ if(c===skip) return; const v=cVal(p,c)+(c&&c.c==="E"?1:0)-(dcNeed(p)&&dcFit(dcQ(p),c)?20:0); if(v<bv){bv=v;bi=i;} }); p.discard.push(p.hand.splice(bi,1)[0]); } return true; }
  // --- akcje ---
  function seekF(p){ const f=p.act; return f&&atkL(f).some(a=>atkFx(a).seek)?f:null; } /* boty E5: Slowking – Seek Inspiration */
  function seekV(p,o,f,c){ if(!c||c.c!=="P"||c.ex||c.mega||!o.act) return 0; let v=0; for(const a of c._atks||[]){ const fx=atkFx(a); if(fx.copy||fx.seek) continue; let x=0; try{ x=dmgOf(f,Object.assign({},a,{_cp:1,_from:c}),o.act,p,o)||0; }catch(e){} if(x>=hpOf(o.act)-o.act.dmg) x+=1000*(o.act.c._prizes||1); v=Math.max(v,x); } return v; }
  function seekOn(p){ return p.W.skV&&!(p.oo&&p.oo.seek)&&seekF(p); }
  function seekTopV(p,o){ const t=p.deck[p.deck.length-1]; return p.seekTop&&t===p.seekTop?seekV(p,o,p.act,t):-1; }
  function seekPrep(p,o){ if(!seekOn(p)||!STAD||STAD.c.n!=="Academy at Night"||p.acad===T) return; let b=null,bv=0; for(const c of p.hand) { const v=seekV(p,o,p.act,c); if(v>bv){bv=v;b=c;} } if(!b||bv<=seekTopV(p,o)) return; /* Academy at Night: najlepszy cel na wierzch */
    p.hand.splice(p.hand.indexOf(b),1); p.deck.push(b); p.seekTop=b; p.acad=T; lg&&lg(`${esc(p.name)}: Academy at Night – kładzie kartę z ręki na wierzch talii.`); }
  function hk(p){ return !!p.W.hkV&&!(p.oo&&p.oo.hand)&&all(p).some(f=>(f.c._atks||[]).some(a=>atkFx(a).perHand)); } /* boty E5: Alakazam – ręka = obrażenia */
  function cpPre(p){ if(p._cpp!==undefined) return p._cpp; let q=null; for(const c of [...all(p).map(f=>f.c),...p.hand,...p.deck,...p.prizes,...p.discard]) if(c&&c.c==="P") for(const a of c._atks||[]){ const x=atkFx(a).copy; if(x&&x!=="*"&&x!=="@tera") q=x; } return p._cpp=q; } /* boty E5: Zoroark */
  function cpTgt(p){ if(!p.W.zkV||p.oo&&p.oo.copy) return null; const x=cpPre(p); if(!x) return null; const ok=c=>c&&c.c==="P"&&c.n.startsWith(x+" ")&&!(c._atks||[]).some(a=>atkFx(a).copy)&&(c._dmg||0)>0;
    const best=Math.max(0,...[...p.deck,...p.discard,...p.hand].filter(ok).map(c=>c._dmg)); if(!best||p.bench.some(f=>ok(f.c)&&f.c._dmg>=best)) return null;
    const c=[...p.hand,...p.deck,...p.discard].filter(ok).sort((a,b)=>b._dmg-a._dmg)[0]; return c?c.n:null; }
  function dcQ(p){ if(p._dcq!==undefined) return p._dcq; let q=null; for(const c of [...all(p).map(f=>f.c),...p.hand,...p.deck,...p.prizes,...p.discard]) if(c&&c.c==="P") for(const a of c._atks||[]){ const fx=atkFx(a), d=fx.discAb?{n:fx.discAb[0],ab:fx.discAb[1]}:fx.matcha?{n:fx.matcha.n,ab:fx.matcha.ab}:null; if(d&&(!q||d.n>q.n&&d.n<=8)) q=d; } return p._dcq=q; } /* boty E5: Dhelmise */
  const dcFit=(q,c)=>c&&c.c==="P"&&(c.ab||[]).some(x=>x.n===q.ab);
  function dcNeed(p){ if(!p.W.dcV||p.oo&&p.oo.disc) return 0; const q=dcQ(p); if(!q) return 0; return Math.max(0,q.n-p.discard.filter(c=>dcFit(q,c)).length); }
  function dcDump(p,k,skip){ const q=dcNeed(p)&&dcQ(p); return !!q&&p.hand.filter(c=>c!==skip&&dcFit(q,c)).length>=Math.min(k,dcNeed(p)); }
  function sprThreat(o){ if(o._spr!=null) return o._spr; const cs=[...o.deck,...o.hand,...o.prizes,...o.discard,...all(o).map(f=>f.c)]; /* boty E3: czy rywal ma spread / atak na Ławkę */
    return o._spr=cs.some(c=>c&&c.c==="P"&&(c._atks||[]).some(a=>{ const fx=atkFx(a); return fx.spread||fx.bench&&fx.benchN>=2; })); }
  function benchUp(p){ const spr=p.W.bSpr&&sprThreat(P[1-p.i])&&!oops(p,"mBench"); for(const c of p.hand.filter(c=>c&&c._S&&c._S.dive)) if(diveOk(p,c)){ p.hand.splice(p.hand.indexOf(c),1); p.bench.push(put(p,c)); lg&&lg(`${esc(p.name)}: ${nm(c)} – ${esc(c.ab[0].n)}: na Ławkę.`); gstat("ab:"+c.ab[0].n); } const ct=cpTgt(p), plR=c=>{ const L=p.W.plB&&p.S&&p.S.PLAN&&p.S.PLAN.b; const i=L?L.indexOf(c.n):-1; return i<0?99:i; }, bs=p.hand.filter(isBasic).sort((a,b)=>(b.n===ct)-(a.n===ct)||plR(a)-plR(b)||(li(p,b)>=0?1:0)-(li(p,a)>=0?1:0)); for(const c of bs){ if(p.bench.length>=benchMax(p)) break; if(li(p,c)<0&&!(p.W.plB>=2&&plR(c)<99)&&p.bench.filter(g=>li(p,g.c)<0).length>=p.W.bOther) continue; if(dcNeed(p)&&dcFit(dcQ(p),c)&&(p.bench.length>=2||p.bench.length&&p.hand.some(x=>x!==c&&x._S&&x._S.search&&x._S.search.cost))) continue; if(li(p,c)<0&&hk(p)&&p.bench.filter(g=>li(p,g.c)<0).length>=1) continue; if(sk2On(p)&&p.bench.length&&!c.ex&&!c.mega&&!(c.ab||[]).some(a=>a.ty==="Ability"&&!/can use the .* attack/i.test(a.e||""))&&seekDeck(p)&&deadAtk(p,{c,att:[],e:[]})) continue; /* boty E5k: amunicja Seek zostaje w ręce */ if(spr&&li(p,c)<0&&(p.bench.filter(g=>li(p,g.c)<0).length>=p.W.bSprOther||(c.hp||0)<=p.W.bSprHp&&!(c.ab||[]).length&&!evF().has(c.n))) continue; /* boty E3 */ if(p.W.bExLate&&(c.ex||c.mega)&&li(p,c)<0&&P[1-p.i].prizes.length<=p.W.bExLate) continue; /* boty 08: nie dawaj rywalowi łatwych nagród na końcu */ p.hand.splice(p.hand.indexOf(c),1); const f=put(p,c); p.bench.push(f); lg&&lg(`${esc(p.name)}: ${nm(c)} na Ławkę.`);
/* @if cf11 */
      const S=fxEvGo(p,f,"put_on_bench",c)?{}:c._S; if(S.snowSink||S.vernier||S.digE||S.search&&S.search.onPlay||S.draw&&S.draw.onPlay||S.accel&&S.accel.onPlay||S.tutor&&S.tutor.onPlay) gstat("ab:"+(((c.ab||[]).find(a=>a.ty==="Ability")||{}).n||c.n)); /* boty 06 */ if(S.sshear) shearDo(p); if(S.oheal) ohealDo(p); if(S.snowSink&&STAD&&STAD.p!==p){ stadOut(STAD); lg&&lg(`… ${nm(c)}: Stadion ${nm(STAD.c)} odrzucony.`); STAD=null; } if(S.digE) digDo(p,S.digE,false); if(S.vernier) vernierB(p,f); if(S.search&&S.search.onPlay) fetchP(p,S.search); else if(S.draw&&S.draw.onPlay) drawEff(p,S.draw); else if(S.accel&&S.accel.onPlay&&!S.accel.cond) accel(p,S.accel,S.accel.self?f:null); else if(S.tutor&&S.tutor.onPlay){ const b=bestFromDeck(p,S.tutor); if(b) p.hand.push(b); } } }
/* @else */
      const S=c._S; if(S.snowSink||S.vernier||S.digE||S.search&&S.search.onPlay||S.draw&&S.draw.onPlay||S.accel&&S.accel.onPlay||S.tutor&&S.tutor.onPlay) gstat("ab:"+(((c.ab||[]).find(a=>a.ty==="Ability")||{}).n||c.n)); /* boty 06 */ if(S.sshear) shearDo(p); if(S.oheal) ohealDo(p); if(S.snowSink&&STAD&&STAD.p!==p){ stadOut(STAD); lg&&lg(`… ${nm(c)}: Stadion ${nm(STAD.c)} odrzucony.`); STAD=null; } if(S.digE) digDo(p,S.digE,false); if(S.vernier) vernierB(p,f); if(S.search&&S.search.onPlay) fetchP(p,S.search); else if(S.draw&&S.draw.onPlay) drawEff(p,S.draw); else if(S.accel&&S.accel.onPlay&&!S.accel.cond) accel(p,S.accel,S.accel.self?f:null); else if(S.tutor&&S.tutor.onPlay){ const b=bestFromDeck(p,S.tutor); if(b) p.hand.push(b); } } }
/* @endif */
  function supTutL(p,Tu){ const nt=x=>p.W.tpV?!(x._S&&x._S.tutor&&x.sub==="Supporter"&&!(Tu.kinds||[]).includes("Supporter")):!x._sup; /* E6: !x._sup odrzucał wszystkich Trenerów (to tekst karty) */ const L=p.deck.filter(x=>x&&tutOk(Tu,x)&&nt(x)).sort((x,y)=>cVal(p,y)-cVal(p,x)).filter(x=>cVal(p,x)>0).slice(0,Tu.n); if(L.length||!p.W.tpV) return L; /* E6 tpV: zapasowy cel tutora */
    const o=P[1-p.i], gv=x=>{ const S=x._S||{}; if(x.c!=="T") return 0; let v=0; if(S.candy&&candyAny(p)) v=6; if(x._roles&&x._roles.includes("gust")&&o&&o.bench.length) v=Math.max(v,4); if(S.search) v=Math.max(v,3); if(S.draw) v=Math.max(v,2+(S.draw.n||0)/3); if(S.tutor&&x.sub==="Item") v=Math.max(v,1); if(x.sub==="Supporter"&&(Tu.kinds||[]).includes("Supporter")&&p.sup!==T) v=Math.max(v,S.tutor?2.5:S.search?3:S.draw?2:0.5); /* Transceiver → Petrel */ if(x.sub==="Tool"&&all(p).some(g=>!g.tool)) v=Math.max(v,1.5); if(x.sub==="Stadium"&&(!STAD||STAD.p!==p)&&STAD?.c?.n!==x.n) v=Math.max(v,1.5); if(switchCard(x)&&wantSwitch(p,o)) v=Math.max(v,3); if(x.sub==="Supporter"&&gustCard(x)&&o&&o.bench.length) v=Math.max(v,2); if(S.heal&&all(p).some(g=>g.dmg>=60)) v=Math.max(v,1.5); if(needE(p)&&(S.esearch||(S.recover&&S.recover.e)||(S.accel&&!S.accel.self))) v=Math.max(v,3.5); if(p.act&&wantSwitch(p,o)&&x.sub==="Tool"&&/Retreat Cost/i.test(x.e||"")&&!p.act.tool) v=Math.max(v,3); return v; }; /* uwaga użytkownika: Energia (Energy Search, Wondrous Patch, Energy Retrieval), wycofanie (Air Balloon, Switch) */ /* uwaga użytkownika: Item/Stadion/Tool na tę turę albo Supporter na następną */
    return p.deck.filter(x=>x&&tutOk(Tu,x)&&nt(x)).sort((x,y)=>gv(y)-gv(x)).filter(x=>gv(x)>0).slice(0,Tu.n); } /* boty 03 */
/* @if cf11 */
  function supRecL(p,R){ const w=wanted(p), ne=needE(p); return p.discard.filter(x=>x&&((R.p&&x.c==="P"&&!(R.noRB&&(x.ex||x.mega||x._prizes>1))&&w.includes(x.n)&&(!R.t41||!R.type||(x.t||[]).includes(R.type)))||(R.e&&x.basicE&&ne&&(!R.t41||!R.type||x._etype===R.type))||(R.s&&x.sub==="Supporter"))).slice(0,R.n); } /* 41: R.t41 = filtr typu z tekstu (Tarragon) */ /* boty 03 */
/* @else */
  function supRecL(p,R){ const w=wanted(p), ne=needE(p); return p.discard.filter(x=>x&&((R.p&&x.c==="P"&&!(R.noRB&&(x.ex||x.mega||x._prizes>1))&&w.includes(x.n))||(R.e&&x.basicE&&ne)||(R.s&&x.sub==="Supporter"))).slice(0,R.n); } /* boty 03 */
/* @endif */
  function bestFromDeck(p,Tu){ let b=null,bv=0; for(const c of p.deck){ if(!c) continue; const ok=tutOk(Tu,c); if(!ok) continue; const v=cVal(p,c); if(v>bv){bv=v;b=c;} } if(b){ p.deck.splice(p.deck.indexOf(b),1); shuffleArr(p.deck,r); } return b; }
  function evolveAll(p,firstTurn){ if(firstTurn||p.noEvo===T) return;
/* @if !cf11 */
    if(p.X.L===3){ const ci=p.hand.findIndex(c=>c&&c._S.candy), si=p.hand.findIndex(c=>c&&c.n===p.X.line[2]); if(ci>=0&&si>=0){ const f=all(p).find(f=>f.c.n===p.X.line[0]&&(f.in<T&&f.ev!==T||fov(p.hand[si],f))); if(f){ const st=p.hand[si], cd=p.hand[ci]; p.hand.splice(Math.max(ci,si),1); p.hand.splice(Math.min(ci,si),1); p.discard.push(cd); lg&&lg(`${esc(p.name)}: Rare Candy – ${nm(f.c)} → ${nm(st)}.`); f.evF=f.c.n; (f.under||(f.under=[])).push(f.c); f.c=st; f.ev=T; lsEnd(f); evoFx(p,f); } } }
    if(p.W.gcV) for(const st of p.hand.filter(c=>c&&c.c==="P"&&c.stage==="Stage 2")){ const ci=p.hand.findIndex(c=>c&&c._S&&c._S.candy); if(ci<0) break; const b=candyBase(p,st); if(!b) continue; const f=all(p).find(g=>g.c.n===b&&g.in<T&&g.ev!==T); if(!f) continue; const cd=p.hand[ci]; p.hand.splice(ci,1); p.hand.splice(p.hand.indexOf(st),1); p.discard.push(cd); lg&&lg(`${esc(p.name)}: Rare Candy – ${nm(f.c)} → ${nm(st)}.`); f.evF=f.c.n; (f.under||(f.under=[])).push(f.c); f.c=st; f.ev=T; lsEnd(f); evoFx(p,f); } /* E6: gcV */
/* @else */
    if(p.X.L===3){ const ci=p.hand.findIndex(c=>c&&c._S.candy), si=p.hand.findIndex(c=>c&&c.n===p.X.line[2]); if(ci>=0&&si>=0&&fxReq(p,p.hand[ci],"trainer")){ const f=all(p).find(f=>f.c.n===p.X.line[0]&&(f.in<T&&f.ev!==T||fov(p.hand[si],f))); if(f){ const st=p.hand[si], cd=p.hand[ci]; fxReqMark(p,cd); /* cf11 P3b */ p.hand.splice(Math.max(ci,si),1); p.hand.splice(Math.min(ci,si),1); p.discard.push(cd); lg&&lg(`${esc(p.name)}: Rare Candy – ${nm(f.c)} → ${nm(st)}.`); f.evF=f.c.n; (f.under||(f.under=[])).push(f.c); f.c=st; f.ev=T; lsEnd(f); evoFx(p,f); } } }
    if(p.W.gcV) for(const st of p.hand.filter(c=>c&&c.c==="P"&&c.stage==="Stage 2")){ const ci=p.hand.findIndex(c=>c&&c._S&&c._S.candy); if(ci<0) break; if(!fxReq(p,p.hand[ci],"trainer")) break; /* cf11 P3b */ const b=candyBase(p,st); if(!b) continue; const f=all(p).find(g=>g.c.n===b&&g.in<T&&g.ev!==T); if(!f) continue; const cd=p.hand[ci]; fxReqMark(p,cd); /* cf11 P3b */ p.hand.splice(ci,1); p.hand.splice(p.hand.indexOf(st),1); p.discard.push(cd); lg&&lg(`${esc(p.name)}: Rare Candy – ${nm(f.c)} → ${nm(st)}.`); f.evF=f.c.n; (f.under||(f.under=[])).push(f.c); f.c=st; f.ev=T; lsEnd(f); evoFx(p,f); } /* E6: gcV */
/* @endif */
    for(let pass=0;pass<2;pass++) for(const f of all(p)){ const i=p.hand.findIndex(c=>c&&c.c==="P"&&(c.ev===f.c.n||rDNA(f,c))&&(f.in<T&&f.ev!==T||fov(c,f)&&p.turns>1||boostEv(p,f))); /* seria 64 */ if(i>=0){ const nc=p.hand.splice(i,1)[0]; lg&&lg(`${esc(p.name)}: ${nm(f.c)} ewoluuje w ${nm(nc)}.`); f.evF=f.c.n; (f.under||(f.under=[])).push(f.c); f.c=nc; f.ev=T; lsEnd(f); evoClr(f); evoFx(p,f); } } }
  function jewel(p,f,S){ const Tu=S.tutor; if(!Tu||!Tu.onEvo||wtOff(f)||Tu.tera&&!all(p).some(g=>g.c.tera)) return; const an=((f.c.ab||[])[0]||{}).n||"";
    if(p.i===H){ const opts=p.deck.filter(x=>tutOk(Tu,x)).map(x=>({c:x})); if(!opts.length){ lg&&lg(`… ${nm(f.c)} – ${esc(an)}: w talii nie ma pasujących kart.`); return; }
      return pick(`${nm(f.c)} – ${an}: weź do ${Tu.n} kart z talii`,opts,0,Math.min(Tu.n,opts.length),sel=>{ for(const s of sel){ p.deck.splice(p.deck.indexOf(s.c),1); p.hand.push(s.c); } shuffleArr(p.deck,r); lg&&lg(sel.length?`… ${an}: bierzesz ${sel.map(s=>nm(s.c)).join(", ")}.`:`… ${an}: nic nie bierzesz.`); }); }
    const g=[]; for(let i=0;i<Tu.n;i++){ const b=bestFromDeck(p,Tu)||(()=>{ const j=p.deck.findIndex(x=>tutOk(Tu,x)); return j<0?null:p.deck.splice(j,1)[0]; })(); if(b){ p.hand.push(b); g.push(b); } } shuffleArr(p.deck,r); if(g.length) lg&&lg(`… ${nm(f.c)} – ${an}: bierze ${g.map(nm).join(", ")}.`); }
  function shufOut(o,d,hum){ if(d===o.act) o.act=null; else o.bench.splice(o.bench.indexOf(d),1); o.deck.push(...(d.under||[]),d.c,...d.att.filter(Boolean)); if(d.tool) o.deck.push(d.tool); shuffleArr(o.deck,r); lg&&lg(`… ${nm(d.c)} z dołączonymi kartami wtasowany ${hum?"do talii rywala":"do Twojej talii"}.`); } /* seria 76 */
  function biteInf(f){ if(wtOff(f)) return null; for(const a of f.c.ab||[]){ const t=a.e||""; let m=t.match(/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may choose (\d+) of your opponent's Pokémon and put (\d+) damage counters on each of them/i); if(m) return {k:+m[1],n:10*m[2],ab:a.n};
      m=t.match(/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may put (\d+) damage counters on 1 of your opponent's Pokémon/i); if(m) return {k:1,n:10*m[1],ab:a.n}; } return null; } /* seria 65: Sneaky Bite, Biting Spree */
  function biteDo(p,o,I,L,who){ for(const d of L){ d.dmg+=I.n; lg&&lg(`${who}: ${esc(I.ab)} – ${I.n/10} znaczników obrażeń na ${nm(d.c)}.`); } for(const d of L) if(all(o).includes(d)&&d.dmg>=hpOf(d)) ko(p,o,d); checkWin(); if(!OVER&&!o.act&&o.i!==H) promote(o,p); }
  function biteEvo(p,f){ const I=biteInf(f), o=P[1-p.i]; if(!I||!o||!all(o).length) return; const A=all(o);
    if(p.i===H) return pick(`${I.ab}: na których Pokémonów rywala położyć po ${I.n/10} znaczniki? (do ${I.k})`,A.map(g=>({f:g,c:g.c})),0,Math.min(I.k,A.length),sel=>{ if(sel.length) biteDo(p,o,I,sel.map(x=>x.f),"Ty"); });
    const L=A.slice().sort((x,y)=>((y.dmg+I.n>=hpOf(y))-(x.dmg+I.n>=hpOf(x)))||(y.c._prizes||1)-(x.c._prizes||1)||(hpOf(x)-x.dmg)-(hpOf(y)-y.dmg)).slice(0,I.k); biteDo(p,o,I,L,esc(p.name)); }
/* @if cf11 */
  function evoFx(p,f,src){ if(fxEvGo(p,f,"evolved",f.c,src)) return; /* cf11 3.5b */ const S=f.c._S||{}, c=f.c; if(S.draw&&S.draw.onEvo||S.search&&S.search.onEvo||S.accel&&S.accel.onEvo||S.tutor&&S.tutor.onEvo||/when you play this Pokémon from your hand to evolve/i.test(c._sup||"")) gstat("ab:"+(((c.ab||[]).find(a=>a.ty==="Ability")||{}).n||c.n)); /* boty 06 */ winkFx(p,f); jewel(p,f,S); heaveHo(p,f); evo107(p,f); biteEvo(p,f); if(S.draw&&S.draw.onEvo&&!S.draw.cond) drawEff(p,S.draw); else if(S.search&&S.search.onEvo) fetchP(p,S.search); if(S.accel&&S.accel.onEvo&&!S.accel.cond){ if(S.accel.owner&&S.accel.n>1) punkUp(p,f,S.accel); else accel(p,S.accel,S.accel.self?f:null); } }
/* @else */
  function evoFx(p,f){ const S=f.c._S||{}, c=f.c; if(S.draw&&S.draw.onEvo||S.search&&S.search.onEvo||S.accel&&S.accel.onEvo||S.tutor&&S.tutor.onEvo||/when you play this Pokémon from your hand to evolve/i.test(c._sup||"")) gstat("ab:"+(((c.ab||[]).find(a=>a.ty==="Ability")||{}).n||c.n)); /* boty 06 */ winkFx(p,f); jewel(p,f,S); heaveHo(p,f); evo107(p,f); biteEvo(p,f); if(S.draw&&S.draw.onEvo&&!S.draw.cond) drawEff(p,S.draw); else if(S.search&&S.search.onEvo) fetchP(p,S.search); if(S.accel&&S.accel.onEvo&&!S.accel.cond){ if(S.accel.owner&&S.accel.n>1) punkUp(p,f,S.accel); else accel(p,S.accel,S.accel.self?f:null); } }
/* @endif */
  function punkUp(p,f,A){ const tg=()=>all(p).filter(g=>g.c.n.startsWith(A.owner+" ")), src=()=>p.deck.filter(x=>x&&x.c==="E"&&x.basicE&&(!A.types.length||A.types.includes(x._etype))); // seria 21: Punk Up
    const one=g=>{ const x=src()[0]; if(!x) return false; p.deck.splice(p.deck.indexOf(x),1); g.att.push(x); g.e=g.att.flatMap(y=>provOn(y,g.c)); return x; }, an=((f.c.ab||[])[0]||{}).n||nm(f.c);
    if(!src().length||!tg().length||wtOff(f)){ shuffleArr(p.deck,r); return; }
    if(p.i===H){ let k=0; const step=()=>{ if(k>=A.n||!src().length){ shuffleArr(p.deck,r); if(k) lg&&lg(`Ty: ${esc(an)} – przyłączasz ${k} ${k===1?"Energię":"Energie"} z talii.`); return; } pick(`${an}: do którego Pokémona przyłączyć Energię? (${k+1} z ${A.n}, możesz skończyć)`,tg().map(g=>({f:g,c:g.c})),0,1,sel=>{ if(!sel.length){ k=A.n+1; shuffleArr(p.deck,r); if(k) lg&&lg(`Ty: ${esc(an)} – koniec przyłączania.`); return; } const x=one(sel[0].f); if(x){ k++; lg&&lg(`… ${nm(x)} do ${nm(sel[0].f.c)}.`); } step(); }); }; step(); return; }
    const L=[]; for(let i=0;i<A.n;i++){ const g=tg().map(g=>{ const a=topAtk(g), m=a?missing(g,a):{tot:0}; return {g,v:m.tot*10+(g===f?5:0)+(g===p.act?3:0)}; }).sort((x,y)=>y.v-x.v)[0]; if(!g) break; const x=one(g.g); if(!x) break; L.push(nm(g.g.c)); } shuffleArr(p.deck,r); if(L.length) lg&&lg(`${esc(p.name)}: ${an} – ${L.length} Energii z talii do: ${L.join(", ")}.`); }
  function evo107(p,f){ if(wtOff(f)) return; let m; const o=P[1-p.i], t=f.c._sup||"", an=((f.c.ab||[]).find(a=>a.ty==="Ability")||{}).n||"Zdolność"; /* seria 107 */
    if((m=t.match(/when you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may switch in 1 of your opponent's Benched Pokémon that has (\d+) HP or less remaining to the Active Spot/i))&&o&&o.act){ const L=o.bench.filter(g=>hpOf(g)-g.dmg<=+m[1]); if(L.length){ if(p.i===H) pick(`${an}: którego Pokémona rywala wyciągnąć? (nic = nie)`,L.map(g=>({f:g,c:g.c})),0,1,sel=>{ if(sel.length) gustIn(p,o,sel[0].f); }); else gustIn(p,o,L.sort((x,y)=>(hpOf(x)-x.dmg)-(hpOf(y)-y.dmg))[0]); } } /* seria 110: Glittering Star Pattern */
    if(/when you play this Pokémon from your hand to evolve 1 of your Pokémon, you may use this Ability\. Make your opponent's Active Pokémon Confused/i.test(t)&&o&&o.act){ applyCond(o.act,["confused"]); lg&&lg(`${esc(an)}: ${nm(o.act.c)} – Dezorientacja (Confused).`); }
    if(/when you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may flip 2 coins\. For each heads, choose a random card from your opponent's hand\. Your opponent reveals those cards and shuffles them into their deck/i.test(t)&&o){ let k=0; for(let i=0;i<2;i++) if(flip(an)) k++; const out=[]; for(let i=0;i<k;i++){ const L=o.hand.filter(Boolean); if(!L.length) break; const c=L[Math.floor(r()*L.length)]; o.hand.splice(o.hand.indexOf(c),1); o.deck.push(c); out.push(nm(c)); } if(out.length){ shuffleArr(o.deck,r); lg&&lg(`… z ręki rywala wtasowane do talii: ${out.join(", ")}.`); } }
/* @if !cf11 */
    if(/when you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may heal all damage from each of your Evolution Pokémon\. If you healed any damage in this way, discard all Energy from those Pokémon/i.test(t)){ const L=[p.act,...p.bench].filter(g=>g&&g.dmg>0&&!isBasic(g.c)); const go=sel=>{ for(const g of sel){ const h=g.dmg; g.dmg=0; const E=g.att.filter(x=>x&&x.c==="E"); g.att=g.att.filter(x=>!(x&&x.c==="E")); p.discard.push(...E); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`${an}: ${nm(g.c)} leczy ${h} i odrzuca ${E.length} Energii.`); } };
/* @else */
    if(/when you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may heal all damage from each of your Evolution Pokémon\. If you healed any damage in this way, discard all Energy from those Pokémon/i.test(t)){ const L=[p.act,...p.bench].filter(g=>g&&g.dmg>0&&!isBasic(g.c)); const go=sel=>{ for(const g of sel){ const h=g.dmg; g.dmg=0; if(h>0) g.healT=T; const E=g.att.filter(x=>x&&x.c==="E"); g.att=g.att.filter(x=>!(x&&x.c==="E")); p.discard.push(...E); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`${an}: ${nm(g.c)} leczy ${h} i odrzuca ${E.length} Energii.`); } };
/* @endif */
      if(L.length){ if(p.i===H) ynPick(`${an}: wyleczyć wszystkie ewoluowane Pokémony (i odrzucić z nich Energię)?`,f.c,y=>{ if(y) go(L); }); /* bugi-b3 */ else if(L.reduce((a,g)=>a+g.dmg,0)>=120&&!L.includes(attacker(p)||p.act)) go(L); } } /* seria 108: Time to Chow Down */
    if(/when you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may put up to 2 Arven's Sandwich cards from your discard pile into your hand/i.test(t)){ const L=p.discard.filter(x=>x&&x.n==="Arven's Sandwich").slice(0,2); for(const c of L){ p.discard.splice(p.discard.indexOf(c),1); p.hand.push(c); } if(L.length) lg&&lg(`${an}: ${L.length}× Arven's Sandwich z kupki odrzuconych na rękę.`); }
  }
  function heaveHo(p,f){ if(!/when you play this Pokémon from your hand to evolve 1 of your Pokémon(?:, you may use this Ability\.| during your turn, you may) switch in 1 of your opponent's Benched Pokémon to the Active Spot/i.test(f.c._sup||"")||wtOff(f)) return; const o=P[1-p.i]; if(!o||!o.act||!o.bench.length) return; // seria 20
    if(p.i===H) return pick(`${((f.c.ab||[])[0]||{}).n||"Zdolność"}: którego Pokémona rywala wyciągnąć? (nic = nie)`,o.bench.map(g=>({f:g,c:g.c})),0,1,sel=>{ if(sel.length) gustIn(p,o,sel[0].f); }); const d=gustPlan(p,o); if(d) gustIn(p,o,d); }
  function gstat(k){ if(LA_IN) return; const G=window.GSTAT||(window.GSTAT={}); G[k]=(G[k]||0)+1; } /* boty 05: licznik do pomiarów */
  function useAbilities(p){ const U=all(p).map(f=>[f,f.used]); useAbilities0(p); for(const [f,u] of U) if(f.used!==u&&f.used!=null) gstat("ab:"+(((f.c.ab||[]).find(a=>a.ty==="Ability")||{}).n||f.c.n)); }
/* @if cf11 */
  function useAbilities0(p){ for(const f of all(p)){ const S=f.c._S; { const pl=f.c.abfx&&fanAbPlan(p,f); if(pl){ if(fanAbWants(p,f)){ lg&&lg(`${esc(p.name)}: zdolność ${nm(f.c)}.`); fanAbGo(p,f,pl); } continue; } } if(!S||f.used===T||!onceOk(p,S)||wtOff(f)||!needInOk(p,S)) continue; if(fxAbBot(p,f,S)) continue; /* cf11 3.4 */
/* @else */
  function useAbilities0(p){ for(const f of all(p)){ const S=f.c._S; if(!S||f.used===T||!onceOk(p,S)||wtOff(f)||!needInOk(p,S)) continue;
/* @endif */
      if(S.groove){ if(grooveOk(p)&&p.hand.length<9){ const b=p.deck.filter(Boolean).sort((x,y)=>cVal(p,y)-cVal(p,x))[0]; if(b&&cVal(p,b)>0){ f.used=T; markOnce(p,S); grooveDo(p,b,esc(p.name)); } } }
      else if(S.chains){ const oo=P[1-p.i], sc=g=>{ const b=bestAtk(g,p,oo); return b?b.x+(b.ko?500:0):0; }, g=chainsTg(p,f).filter(g=>sc(g)>0).sort((x,y)=>sc(y)-sc(x))[0];
        if(g&&p.act&&(p.act===f||sc(g)>sc(p.act)+20)){ f.used=T; markOnce(p,S); chainsDo(p,g,esc(p.name)); } }
      else if(S.tele){ const oo=P[1-p.i]; if(f===p.act&&(()=>{ const me=(bestAtk(f,p,oo)||{}).x||0, bb=Math.max(0,...p.bench.map(g=>(bestAtk(g,p,oo)||{}).x||0)); return !me&&bb>0||!f.att.length&&bb>=30&&bb>=2*me; })()){ /* boty 06: Teleporter */ f.used=T; teleDo(p,oo,f,esc(p.name)); } }
      else if(S.emove){ emoveBot(p,f,S.emove); } // seria 36
      else if(S.showT){ const oo=P[1-p.i], v=a=>a?a.x+(a.ko?500:0):-1; if(p.bench.includes(f)&&needInOk(p,S)&&v(bestAtk(f,p,oo))>(p.act?v(bestAtk(p.act,p,oo)):-1)+20){ f.used=T; swapAct(p,f); } } /* seria 72 */
      else if(S.skyT){ const oo=P[1-p.i], v=a=>a?a.x+(a.ko?500:0):-1, cu=p.act?v(bestAtk(p.act,p,oo)):-1, b=p.bench.map(g=>({g,x:v(bestAtk(g,p,oo))})).sort((x,y)=>y.x-x.x)[0]; if(b&&b.x>cu+20){ f.used=T; swapAct(p,b.g); } } /* seria 66 */
      else if(S.scald){ const oo=P[1-p.i]; if(f===p.act&&oo.act&&!stOf(oo.act).burn){ f.used=T; laserDo(p,oo,["burn"]); } } /* seria 65 */
      else if(S.skyH){ const oo=P[1-p.i]; if(oo.hand.some(Boolean)){ f.used=T; skyHunt(oo); } } /* seria 125 */
      else if(S.distF){ const oo=P[1-p.i]; if(f===p.act&&oo.hand.filter(Boolean).length>S.distF+1){ f.used=T; distF(oo,S.distF); } } /* seria 123 */
      else if(S.calm){ const oo=P[1-p.i]; if(f===p.act&&oo.act&&stOf(oo.act).sp!=="asleep"){ f.used=T; laserDo(p,oo,["asleep"]); } } /* seria 120 */
      else if(S.healA){ const g=S.healA.self?(f===p.act?f:null):p.act; if(g&&g.dmg>0){ f.used=T; healAb(g,S.healA.n); } } /* seria 120 */
      else if(S.shuri){ if(f===p.act&&shuriE(p,S.shuri)){ const oo=P[1-p.i], d=shuriPick(p,oo,S.shuri); if(d){ f.used=T; shuriDo(p,oo,f,d,S.shuri,esc(p.name)); } } } // seria 34
      else if(S.curse){ if(f!==p.act&&!damp()){ const d=cursePick(p,P[1-p.i],f,S.curse); if(d){ f.used=T; curseDo(p,P[1-p.i],f,d,S.curse,esc(p.name)); } } }
      else if(S.whirl){ const o=P[1-p.i], A=p.act, sc=g=>{ const b=g&&canAct(g)?bestAtk(g,p,o):null; return b?b.x+(b.ko?500:0):-1; }; const b=p.bench.slice().sort((x,y)=>sc(y)-sc(x))[0]; if(b&&o.act&&sc(b)>sc(A)+30){ f.used=T; whirlDo(p,o,b,esc(p.name)); } } /* seria 79 */
      else if(S.gwing){ const o=P[1-p.i]; if(o.hand.filter(Boolean).length>=6){ f.used=T; gwingDo(p,o,f,S.gwing,esc(p.name)); } } /* seria 77 */
      else if(S.juice){ const g=all(p).filter(x=>x.dmg>0).sort((x,y)=>y.dmg-x.dmg)[0]; if(g&&(!S.juice.ty||f.e.includes(S.juice.ty))){ f.used=T; juiceDo(p,f,g,S.juice,esc(p.name)); } } /* seria 67 */
      else if(S.lovely){ if(all(p).reduce((n,g)=>n+Math.min(g.dmg,S.lovely),0)>=S.lovely){ f.used=T; lovelyDo(p,S.lovely); } }
      else if(S.swopp){ const o=P[1-p.i], b=o.act&&p.act?bestAtk(o.act,o,p):null, me=p.act&&o.act?bestAtk(p.act,p,o):null; /* boty 02: Arboliva */
        if(o.act&&o.bench.length&&b&&(b.ko||b.x>=100)&&!(me&&me.ko)){ f.used=T; markOnce(p,S); lg&&lg(`${esc(p.name)}: ${nm(f.c)} – ${nm(o.act.c)} wraca na Ławkę rywala.`); const old=o.act; clearSt(old); lsEnd(old); o.act=null; promote(o,p); o.bench.push(old); } }
      else if(S.swapTop){ const h=p.hand.filter(Boolean).sort((x,y)=>cVal(p,x)-cVal(p,y))[0]; /* boty 02: Gumshoos */
        if(h&&p.deck.length&&cVal(p,h)<=0){ f.used=T; markOnce(p,S); const top=p.deck.pop(); p.hand.splice(p.hand.indexOf(h),1); p.deck.push(h); if(top) p.hand.push(top); lg&&lg(`${esc(p.name)}: ${nm(f.c)} – karta z ręki na wierzch talii.`); } }
      else if(S.adrena){ const pl=!watchOn()&&adrenaPlan(p,P[1-p.i],f,S.adrena); if(pl){ f.used=T; adrenaDo(p,P[1-p.i],pl,esc(p.name)); } }
      else if(S.lcharge){ const L=lchL(p,f); if(L.length){ f.used=T; lchDo(p,L.find(c=>c.basicE&&(p.act.c.t||[]).includes(c._etype))||L[0],esc(p.name)); } }
      else if(S.dsd){ if(p.deck.length>5){ f.used=T; lg&&lg(`${esc(p.name)}: zdolność ${esc(f.c.ab[0].n)}.`); dsdDraw(p,esc(p.name)); } } /* seria 111 */
      else if(S.xheal){ const L=all(p).filter(g=>g.dmg>0).sort((x,y)=>y.dmg-x.dmg); if(megaG(p)&&L.length&&L[0].dmg>=30){ f.used=T; lg&&lg(`${esc(p.name)}: zdolność ${esc(f.c.ab[0].n)}.`); xhealDo(L[0],S.xheal); } } /* seria 110 */
      else if(S.awings){ if(f===p.act&&p.hand.length<8){ f.used=T; draw(p,1); draw(P[1-p.i],1); lg&&lg(`${esc(p.name)}: zdolność ${esc(f.c.ab[0].n)} – każdy gracz dobiera kartę.`); } }
      else if(S.cinv){ const o=P[1-p.i], d=gustPlan(p,o); if(d){ f.used=T; lg&&lg(`${esc(p.name)}: zdolność ${esc(f.c.ab[0].n)}.`); if(flip(f.c.ab[0].n)){ gustIn(p,o,d); if(o.act&&!S.cinvNC) applyCond(o.act,["confused"]); } } }
      else if(S.awing){ const o=P[1-p.i], L=awingL(o).sort((x,y)=>y.under.length-x.under.length||(x===o.act?-1:1)); if(f===p.act&&L.length){ f.used=T; lg&&lg(`${esc(p.name)}: zdolność ${esc(f.c.ab[0].n)}.`); awingDo(o,L[0]); } } /* seria 108 */
      else if(S.sslime){ const d=P[1-p.i].act; if(d){ f.used=T; lg&&lg(`${esc(p.name)}: zdolność ${esc(f.c.ab[0].n)}.`); if(flip(f.c.ab[0].n)){ const s0=stOf(d); sslDo(d,!s0.poison?"poison":!s0.burn?"burn":"confused"); } } }
      else if(S.theart){ const a=f===p.act&&topAtk(f); if(a&&payable(f,a)&&hpOf(f)-f.dmg>S.theart.n+60){ f.used=T; thDo(f,S,esc(p.name)); } } /* seria 106 */
      else if(S.bwind){ const o=P[1-p.i], L=bwindL(o); if(L.length){ f.used=T; lg&&lg(`${esc(p.name)}: zdolność ${f.c.ab[0].n}.`); if(flip(f.c.ab[0].n)) bwindDo(o,L.find(x=>!x.basicE)||L[0]); } } /* seria 105 */
      else if(S.gfin){ const L=gfinL(p,f,S).sort((x,y)=>(y.hp||0)-(x.hp||0)); if(L.length&&p.bench.length<4){ f.used=T; lg&&lg(`${esc(p.name)}: zdolność ${f.c.ab[0].n}.`); gfinDo(p,L[0],esc(p.name)); } } /* seria 102 */
      else if(S.hswitch){ const A=attacker(p)||p.act, a=A&&topAtk(A), m=a&&missing(A,a); if(m&&(m.miss.length||m.tot)) for(const g of all(p)){ if(g===A) continue; const a2=g===p.act?null:topAtk(g); const e=eCards(g).find(x=>x.basicE&&(m.miss.includes(x._etype)||m.tot>m.miss.length)); if(e&&(!a2||!payable(g,a2))){ f.used=T; lg&&lg(`${esc(p.name)}: zdolność ${f.c.ab[0].n}.`); moveE(g,A,e); break; } } } /* seria 101 */
      else if(S.lunar){ if(lunarOk(p,S)&&(p.att===T||lunarCards(p,S).length>=2)&&(S.draw.mode==="refill"?p.hand.length<=S.draw.n-3:p.hand.length<8)){ f.used=T; lunarUse(p,S,esc(p.name)); } }
      else if(S.accelDraw){ if(p.hand.some(x=>x&&x.basicE&&S.accel.types.includes(x._etype))&&p.hand.length<7){ f.used=T; lg&&lg(`${esc(p.name)}: zdolność ${f.c.ab[0].n}.`); if(accel(p,S.accel,f)) drawEff(p,S.draw); } } /* bugi-b1: Teal Dance */
      else if(S.draw&&!S.draw.cond&&!S.draw.onPlay&&!S.draw.onEvo&&drawOk(p,f,S.draw)&&!(S.draw.cost&&p.hand.length<2)&&!(S.draw.cost>=2)&&!(S.draw.costE&&(eCostI(f,S.draw.costE)<0||S.draw.mode==="refill"&&p.hand.length>=S.draw.n-1))&&!(S.draw.self&&f===p.act&&!p.bench.length)&&p.hand.length<7){ f.used=T; if(S.draw.cost){ discardHandCost(p,1,null); if(S.draw.bot&&p.discard.length) p.deck.unshift(p.discard.pop()); } /* seria 124: Up-Tempo */ if(S.draw.costE) discE(p,f,f.att[eCostI(f,S.draw.costE)]); drawEff(p,S.draw); if(S.draw.self){ if(f===p.act) p.act=null; else p.bench.splice(p.bench.indexOf(f),1); p.deck.push(f.c,...(f.under||[]),...f.att,...(f.tool?[f.tool]:[])); shuffleArr(p.deck,r); lg&&lg(`… ${nm(f.c)} wraca do talii.`); if(!p.act) promote(p,P.find(x=>x!==p)); } } /* zgł. 140227, 160209 */
      else if(S.search&&!S.search.coin&&!S.search.onPlay&&!S.search.onEvo&&(!S.search.first||p.turns===1)&&wanted(p).length&&(!S.search.need||f.e.length)){ f.used=T; fetchP(p,S.search); }
      else if(S.esearch&&!S.search&&needE(p)){ f.used=T; eFetch(p,S.esearch); }
      else if(S.accel&&S.accel.benchOnly){ const A=S.accel, g=benchTg(p,A).filter(g=>hpOf(g)-g.dmg>(A.counters||0)*10+10).sort((x,y)=>(potential(y)+(topAtk(y)&&missing(y,topAtk(y)).tot>0?50:0))-(potential(x)+(topAtk(x)&&missing(x,topAtk(x)).tot>0?50:0)))[0];
        if(g&&deckHasE(p,A)){ f.used=T; benchAccel(p,A,f,g,esc(p.name)); } }
      else if(S.accel&&!S.accel.cond&&(!S.accel.needMega||all(p).some(g=>g.c.mega&&(g.c.t||[]).includes(S.accel.needMega)))&&!S.accel.onPlay&&!S.accel.onEvo){ for(let rep=0;rep<(S.accel.often?8:1);rep++){ const g=S.accel.self?f:S.accel.bench?accPick(p,S.accel):attacker(p); if(!g||!(!S.accel.self||li(p,f.c)>=0||potential(f)>0)) break; const k=accel(p,S.accel,g); if(!k) break; if(!S.accel.often) f.used=T; } } if(f.used===T) markOnce(p,S); } }
  const gustCard=c=>c&&c._roles&&c._roles.includes("gust");
  const switchCard=c=>c&&c._roles&&c._roles.includes("switch")&&!gustCard(c);
  function ocean0(p){ if(fanZakaz(p,"play_item_tool")) return true; const o=P.find(x=>x!==p); return !!(o&&o.act&&/your opponent can't play any Item cards or Pokémon Tool cards from their hand/i.test(o.act.c._sup||"")&&!wtOff(o.act)); } // seria 29: Oceanic Curse
  function gaze0(p){ if(fanZakaz(p,"play_item")) return true; const o=P.find(x=>x!==p); return !!(o&&o.act&&/^As long as this Pokémon is in the Active Spot, your opponent can't play any Item cards from their hand/i.test(o.act.c._sup||"")&&!wtOff(o.act)); } /* seria 121: Daunting Gaze */
  function playItems(p,o){ if(p.noItem===T||ocean(p)||gaze(p)||p.oo&&p.oo.items) return; for(let guard=0;guard<15;guard++){ let used=false;
/* @if !cf11 */
      const hkI=hk(p); for(const c of p.hand.slice()){ if(c&&c.trfx&&c.sub==="Item"){ if(!p.czF&&!(c.ace&&aceLock(p))&&fanTrBot(p,c)){ used=true; break; } continue; } if(c&&c.cz&&!p.czF&&c.sub==="Item"){ if(czBot(p,o,c,()=>playItems(p,o))){ used=true; break; } continue; } if(!c||p.czF&&c!==p.czF||c.c!=="T"||c.sub!=="Item") continue; if(isFos(c)){ if(p.bench.length<benchMax(p)&&(!p.bench.length||p.S.list.some(x=>x&&x.ev===c.n)&&all(p).filter(g=>g.c.n===c.n).length<2)){ p.hand.splice(p.hand.indexOf(c),1); p.bench.push(put(p,c)); used=true; lg&&lg(`${esc(p.name)}: ${nm(c)} na Ławkę.`); break; } continue; } try{ const S=c._S; if(hkI&&!(S.draw||S.search||S.tutor||S.recover||S.dig||S.candy||S.esearch)) continue; /* boty E5 */
/* @endif */
/* @if cf11 */
/* @if fix_fossil */
      const hkI=hk(p); for(const c of p.hand.slice()){ if(c&&c.trfx&&c.sub==="Item"){ if(!p.czF&&!(c.ace&&aceLock(p))&&fanTrBot(p,c)){ used=true; break; } continue; } if(c&&c.cz&&!p.czF&&c.sub==="Item"){ if(czBot(p,o,c,()=>playItems(p,o))){ used=true; break; } continue; } if(!c||p.czF&&c!==p.czF||c.c!=="T"||c.sub!=="Item"||!fxReq(p,c,"trainer")) continue; if(isFos(c)){ if(p.bench.length<benchMax(p)&&(!p.bench.length||p.S.list.some(x=>x&&x.ev===c.n)&&all(p).filter(g=>g.c.n===c.n).length<2)){ p.hand.splice(p.hand.indexOf(c),1); p.bench.push(put(p,c)); used=true; lg&&lg(`${esc(p.name)}: ${nm(c)} na Ławkę.`); break; } continue; } try{ const S=c._S; if(hkI&&!(S.draw||S.search||S.tutor||S.recover||S.dig||S.candy||S.esearch)) continue; /* boty E5 */
/* @endif */
/* @endif */
/* @if !fix_fossil */
      const hkI=hk(p); for(const c of p.hand.slice()){ if(c&&c.trfx&&c.sub==="Item"){ if(!p.czF&&!(c.ace&&aceLock(p))&&fanTrBot(p,c)){ used=true; break; } continue; } if(c&&c.cz&&!p.czF&&c.sub==="Item"){ if(czBot(p,o,c,()=>playItems(p,o))){ used=true; break; } continue; } if(!c||p.czF&&c!==p.czF||c.c!=="T"||c.sub!=="Item"||!fxReq(p,c,"trainer")) continue; try{ const S=c._S; if(hkI&&!(S.draw||S.search||S.tutor||S.recover||S.dig||S.candy||S.esearch)) continue; /* boty E5 */
/* @endif */
/* @if cf11 */
        const go=()=>{ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); used=true; lg&&lg(`${esc(p.name)}: zagrywa ${nm(c)}.`); if(fxTrainerPlan(p,c)){ fxTrainer(p,o,c,(S.search&&S.search.cost&&!S.search.coin)||(S.tutor&&S.tutor.cost)?1:0); throw FLOW_DONE; } /* 4C */ if(CF41.id(c)){ cf41Run({p,o,c,hum:false,costSkip:!!((S.search&&S.search.cost&&!S.search.coin)||(S.tutor&&S.tutor.cost)),kind:"trainer",name:nm(c)},{k:CF41.id(c),i:0},()=>{}); throw FLOW_DONE; } /* 41 */ };
/* @else */
        const go=()=>{ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); used=true; lg&&lg(`${esc(p.name)}: zagrywa ${nm(c)}.`); if(fxTrainerPlan(p,c)){ fxTrainer(p,o,c,(S.search&&S.search.cost&&!S.search.coin)||(S.tutor&&S.tutor.cost)?1:0); throw FLOW_DONE; } /* 4C */ };
/* @endif */
        if(S.eswitch||S.heal||S.reshuf||S.swat||S.dbell||S.ustamp||S.ticket||S.trim||S.spot||S.ironD||S.scoop||S.laser||S.mask||S.flute||S.tome||S.devolve||S.haul||S.vbomb||S.bbot||S.mblow||S.memo){ const pl=xItemPlan(p,o,c); if(pl){ go(); if(!quakeX(p,c)) pl(); break; } continue; }
        if(S.torch){ const fe=p.hand.find(x=>x&&x!==c&&x.basicE&&(x.t||[]).includes("Fire")); if(!fe) continue; /* boty 02: Blowtorch */
          const L=[]; for(const d of all(o)){ for(const e of d.att) if(e&&e.c==="E"&&!e.basicE) L.push({d,e,v:(d===o.act?30:10)+(d.c.ex||d.c.mega?10:0)}); if(d.tool) L.push({d,t:1,v:(d===o.act?25:8)}); } if(STAD&&STAD.p!==p) L.push({s:1,v:15});
          const x=L.sort((u,w)=>w.v-u.v)[0]; if(!x) continue; go(); p.hand.splice(p.hand.indexOf(fe),1); p.discard.push(fe);
          if(x.s){ stadOut(STAD); lg&&lg(`… Stadion ${nm(STAD.c)} odrzucony.`); STAD=null; }
          else if(x.t){ o.discard.push(x.d.tool); lg&&lg(`… ${nm(x.d.tool)} z ${nm(x.d.c)} trafia na kupkę odrzuconych.`); x.d.tool=null; }
          else { x.d.att.splice(x.d.att.indexOf(x.e),1); x.d.e=x.d.att.flatMap(y=>provOn(y,x.d.c)); o.discard.push(x.e); lg&&lg(`… ${nm(x.e)} z ${nm(x.d.c)} trafia na kupkę odrzuconych.`); } break; }
        if(S.nagT){ if(p.nagT!==T&&p.act&&o.act&&(bestAtk(p.act,p,o)||{}).ko){ go(); p.nagT=T; break; } continue; } /* kreator kart */
        if(S.buff) continue;
        if(S.hammer){ const tg=[o.act,...o.bench].filter(d=>d&&hamE(d,S.hammer)); if(tg.length){ go(); if(!S.hammer.coin||flip(c.n)){ const d=p.W.tgV?hamTg(p,o,tg):tg.includes(o.act)?o.act:tg.slice().sort((x,y)=>y.e.length-x.e.length)[0]; discE(o,d,hamE(d,S.hammer)); } break; } continue; }
        if(S.ruff){ const d=all(o).filter(ruffV).sort((x,y)=>ruffV(y)*2+(y===o.act)-ruffV(x)*2-(x===o.act))[0]; if(d){ go(); ruffDo(o,d); break; } continue; } // seria 23: Ruffian
        if(S.scrap){ const tg=all(o).filter(d=>d.tool); if(tg.length){ go(); for(const d of tg.slice().sort((x,y)=>(y===o.act)-(x===o.act)).slice(0,S.scrap)){ o.discard.push(d.tool); lg&&lg(`… ${nm(d.tool)} z ${nm(d.c)} trafia na kupkę odrzuconych.`); d.tool=null; } break; } continue; } // seria 12
        if(S.redCard){ if(o.prizes.length<=S.redCard.prizes&&o.hand.filter(Boolean).length>=5){ go(); redCardFx(p,o,S.redCard); break; } continue; }
        if(S.search&&S.search.coin&&wanted(p).length&&!(S.search.cost&&p.hand.length-1<S.search.cost)){ go(); if(!flip(c.n)) break; if(S.search.cost) discardHandCost(p,S.search.cost,c); fetchP(p,S.search); break; }
        if(S.search&&(wanted(p).length||S.search.cost&&dcDump(p,S.search.cost,c))&&!(S.search.cost&&p.hand.length-1<S.search.cost)&&!(/onto your Bench/i.test(c.e||"")&&p.bench.length>=benchMax(p))){ if(S.search.cost) discardHandCost(p,S.search.cost,c); go(); fetchP(p,/onto your Bench/i.test(c.e||"")?Object.assign({},S.search,{n:Math.min(S.search.n,benchMax(p)-p.bench.length)}):S.search); break; }
        if(S.dig&&((S.dig.poke&&wanted(p).length)||(S.dig.energy&&needE(p))||(S.dig.sup&&!p.hand.some(x=>x&&x.sub==="Supporter")))){ go(); const top=S.dig.bottom?p.deck.slice(0,S.dig.look):p.deck.slice(-S.dig.look); const got=top.filter(x=>cVal(p,x)>0).sort((a,b)=>cVal(p,b)-cVal(p,a)).filter(x=>digOk(S.dig,x)).filter(digPT(S.dig)).slice(0,S.dig.k); for(const x of got){ p.deck.splice(p.deck.indexOf(x),1); p.hand.push(x); } if(got.length) lg&&lg(`${esc(p.name)}: bierze ${got.map(x=>nm(x)).join(", ")}.`); shuffleArr(p.deck,r); break; }
        if(S.draw&&!S.draw.cost&&p.hand.length<p.W.iDrawHand){ go(); drawEff(p,S.draw); break; }
        if(gongOf(c)){ const gp=gongPlan(p,c); if(gp){ go(); gongDo(p,gp); break; } continue; } /* bugi-b1 bot: Fighting Gong */
        if(S.esearch&&needE(p)){ go(); eFetch(p,S.esearch,S.esTypes||S.esT&&Array(S.esearch).fill(S.esT)); break; }
        if(S.accel&&S.accel.multi){ const tg=trumpetTg(p,S.accel); if(tg.length&&trOk(p,c)){ go(); trumpetDo(p,S.accel,tg); break; } continue; } /* bugi-b1 bot: Glass Trumpet */
        if(S.accel&&!S.accel.cond&&!S.accel.self&&!S.accel.ends){ const f=accPick(p,S.accel); if(f&&trOk(p,c)){ go(); accel(p,S.accel,f,S.accel.from==="discard"); break; } }
/* @if cf11 */
        if(CF41.is(c,"box")){ if(!cf41CantPay(p,c)&&cf41BoxHas(p)){ discardHandCost(p,3,c); go(); break; } continue; } /* 41: Secret Box – decyzja z supTutL po rodzajach z tekstu */ if(S.tutor&&!S.tutor.active&&!S.tutor.ends&&(!S.tutor.sec1||(p.i!==first&&p.turns===1))&&!(S.tutor.cost&&p.hand.length-1<S.tutor.cost)){ const b=p.W.tpV?(()=>{ const x=supTutL(p,S.tutor)[0]; if(x){ p.deck.splice(p.deck.indexOf(x),1); shuffleArr(p.deck,r); } return x||null; })():bestFromDeck(p,S.tutor); /* E6 tpV: Itemy-tutory (Transceiver → Petrel) */ if(b){ if(S.tutor.cost) discardHandCost(p,S.tutor.cost,c); go(); p.hand.push(b); break; } }
/* @else */
        if(S.tutor&&!S.tutor.active&&!S.tutor.ends&&(!S.tutor.sec1||(p.i!==first&&p.turns===1))&&!(S.tutor.cost&&p.hand.length-1<S.tutor.cost)){ const b=p.W.tpV?(()=>{ const x=supTutL(p,S.tutor)[0]; if(x){ p.deck.splice(p.deck.indexOf(x),1); shuffleArr(p.deck,r); } return x||null; })():bestFromDeck(p,S.tutor); /* E6 tpV: Itemy-tutory (Transceiver → Petrel) */ if(b){ if(S.tutor.cost) discardHandCost(p,S.tutor.cost,c); go(); p.hand.push(b); break; } }
/* @endif */
        if(S.recover&&S.recover.s){ const L=p.discard.filter(y=>y&&y.c==="T"&&y.sub==="Supporter").sort((x,y)=>cVal(p,y)-cVal(p,x)).slice(0,S.recover.n); if(L.length&&!p.hand.some(y=>y&&y.sub==="Supporter")){ go(); for(const x of L){ p.discard.splice(p.discard.indexOf(x),1); p.hand.push(x); } lg&&lg(`… bierze z kupki: ${L.map(nm).join(", ")}.`); break; } continue; } // seria 20
        if(S.recover){ const x=p.discard.find(y=>y&&((S.recover.p&&y.c==="P"&&wanted(p).includes(y.n))||(S.recover.e&&y.basicE&&needE(p)))); if(x){ go(); p.discard.splice(p.discard.indexOf(x),1); p.hand.push(x); break; } }
        if(c.c==="T"&&c.sub==="Item"&&switchCard(c)&&wantSwitch(p,o)){ go(); doSwitch(p,o); break; }
      }catch(e4c){ if(e4c!==FLOW_DONE) throw e4c; break; } /* 4C */
      }
      if(!used) break; benchUp(p); } }
  function toolAnyTg(p,c){ /* boty 01: cel dla Toola spoza białej listy; null = nie zakładaj */
    const t=String(c._tx||"").trim(), o=P[1-p.i]; if(!t||/can use the attack on this card/i.test(t)) return null;
    let L=all(p).filter(g=>!g.tool); let m;
    if((m=t.match(/^(?:The|If the) (Cynthia's|Lillie's|Team Rocket's|Ethan's|Hop's|N's|Marnie's|Iono's|Arven's|Steven's|Misty's|Larry's) Pokémon/))) L=L.filter(g=>g.c.n.startsWith(m[1]+" "));
    if((m=t.match(/^(?:The|If the) \{([A-Z])\} Pokémon/))) L=L.filter(g=>(g.c.t||[]).includes(SYMT[m[1]]));
    if(/isn't a Mega Evolution Pokémon ex/i.test(t)){ if(!all(o).some(g=>g.c.mega)) return null; L=L.filter(g=>!g.c.mega); }
    if(/from attacks from your opponent's Pokémon that have an Ability/i.test(t)&&!all(o).some(g=>(g.c.ab||[]).some(a=>a.ty==="Ability"))) return null;
    if(/Retreat Cost of exactly (\d)/i.test(t)){ const k=+t.match(/Retreat Cost of exactly (\d)/i)[1]; L=L.filter(g=>(g.c.rc||0)===k); }
    if(/has full HP/i.test(t)) L=L.filter(g=>!g.dmg);
    if(/the Poisoned Pokémon this card is attached to/i.test(t)) L=L.filter(g=>g===p.act&&stOf(g).poison);
    if(/more Prize cards remaining than your opponent/i.test(t)&&!(p.prizes.length>o.prizes.length)) return null;
    if(/Retreat Cost of both Active Pokémon/i.test(t)) L=L.filter(g=>g===p.act&&o.act&&o.bench.length&&(o.act.c.rc||0)>=1);
    if(/is in the Active Spot|Active Pokémon/i.test(t)) L=L.filter(g=>g===p.act);
    return L.sort((a,b)=>(b===p.act)-(a===p.act)||potential(b)-potential(a))[0]||null; }
  function playTools(p){ const H0=p.hand.filter(c=>c&&c.sub==="Tool"); playTools0(p); for(const c of H0) if(!p.hand.includes(c)) gstat("tool:"+c.n); } /* boty 05 */
  function playTools0(p){ if(ocean(p)||hk(p)) return; for(const c of p.hand.slice()){ if(!c||c.sub!=="Tool") continue; const fx=toolFx(c); if(!fx.hp&&!fx.vsEx&&!fx.rc&&!fx.reflip&&!fx.bangle&&!fx.pglass&&!fx.amulet&&!fx.hopB&&!fx.crys&&!fx.berry&&!fx.pika){ const g=toolAnyTg(p,c); if(g){ p.hand.splice(p.hand.indexOf(c),1); g.tool=c; lg&&lg(`${esc(p.name)}: ${nm(c)} do ${nm(g.c)}.`); } continue; } if(fx.berry&&!all(P[1-p.i]).some(g=>(g.c.t||[]).includes(fx.berry))) continue; const f=fx.pika?all(p).filter(g=>!g.tool&&g.c.n==="Pikachu ex").sort((a,b)=>potential(b)-potential(a))[0]:fx.crys?all(p).filter(g=>!g.tool&&g.c.tera).sort((a,b)=>potential(b)-potential(a))[0]:fx.hopB?all(p).filter(g=>!g.tool&&/^Hop's /.test(g.c.n)).sort((a,b)=>potential(b)-potential(a))[0]:fx.bangle?all(p).filter(g=>!g.tool&&!(g.c.ex||g.c.mega)).sort((a,b)=>potential(b)-potential(a))[0]:fx.pglass?(p.act&&!p.act.tool?p.act:null):fx.amulet?all(p).filter(g=>!g.tool).sort((a,b)=>(b===p.act)-(a===p.act)||(b.c._prizes||1)-(a.c._prizes||1))[0]:fx.reflip?all(p).filter(g=>!g.tool&&(g.c.t||[]).includes("Colorless")&&(g.c._atks||[]).some(a=>{ const q=atkFx(a); return q.tt||q.coinDisc||(q.cond&&q.condCoin); })).sort((a,b)=>potential(b)-potential(a))[0]:fx.vsEx?all(p).filter(f=>!f.tool).sort((a,b)=>potential(b)-potential(a))[0]:fx.hp?all(p).filter(f=>!f.tool).sort((a,b)=>(li(p,b.c)-li(p,a.c))||(b.c.hp-a.c.hp))[0]:(p.act&&!p.act.tool?p.act:null); if(f){ p.hand.splice(p.hand.indexOf(c),1); f.tool=c; } } }
  function wantSwitch(p,o){ if(!p.act||!p.bench.length) return false; const now=bestAtk(p.act,p,o); const alt=p.bench.map(f=>bestAtk(f,p,o)).filter(Boolean).sort((a,b)=>b.x-a.x)[0]; return !!alt&&(!now||alt.x>now.x*p.W.swRatio||(alt.ko&&!now.ko)||(p.W.retDoom>0&&!now.ko&&alt.x>0&&(p.act.c._prizes||1)>=2&&doomed(p,p.act))); } /* boty 08: ratuj ex przed KO */
  function doSwitch(p,o,c){ const old=p.act; let b=null,bv=-1; for(const f of p.bench){ const a=bestAtk(f,p,o); const v=a?a.x+(a.ko?500:0):-1; if(v>bv){bv=v;b=f;} } if(!b) return; p.bench.splice(p.bench.indexOf(b),1); clearSt(p.act); lsEnd(p.act); (lsEnd(p.act),p.bench.push(p.act)); p.act=b; lg&&lg(`${esc(p.name)}: zamiana – Aktywny teraz ${nm(b.c)}.`); azFx(p,old,c); proseFx(p,b); }
  function tgVal(p,o,d){ const W=p.W; let v=100*(d.c._prizes||1); /* boty E1: wartość celu = nagrody + rola */
    if((d.c.stage==="Basic"||d.c.stage==="Stage 1")&&evF().has(d.c.n)) v+=W.tgEvo||0;
    if((d.c.ab||[]).length&&!((d.c._prizes||1)>1)) v+=W.tgEng||0; if(W.plTg&&p.S&&p.S.PLAN&&p.S.PLAN.tg.includes(d.c.n)) v+=W.plTg; return v+(W.tgE||0)*(d.e||[]).length; }
  function spreadV(p,o,N){ const B=o.bench, n=B.length, nd=B.map(d=>Math.max(0,hpOf(d)-d.dmg)), vv=B.map(d=>tgVal(p,o,d)); let bm=0,bv=-1,bu=0; /* boty E1 */
    for(let m=0;m<(1<<n);m++){ let u=0,v=0; for(let i=0;i<n;i++) if(m>>i&1){ u+=nd[i]; v+=vv[i]; } if(u>N) continue; if(v>bv||v===bv&&u<bu){bv=v;bm=m;bu=u;} }
    let left=N; for(let i=0;i<n;i++) if(bm>>i&1){ B[i].dmg+=nd[i]; left-=nd[i]; }
    if(left>0&&n){ let j=-1,jv=-1; for(let i=0;i<n;i++) if(!(bm>>i&1)&&vv[i]>jv){jv=vv[i];j=i;} if(j<0) j=n-1; B[j].dmg+=left; } }
  function hamTg(p,o,tg){ let best=tg[0],bv=-1; for(const d of tg){ const a=topAtk(d); const v=(d===o.act?30:0)+(a&&missing(d,a).tot===0?60:0)+(p.W.tgE||0)*d.e.length+tgVal(p,o,d)/10; if(v>bv){bv=v;best=d;} } return best; } /* boty E1 */
  function gustPlan(p,o){ if(p.LA&&p.LA.gust!=null&&p===P[cur]) return p.LA.gust<0?null:(o.bench[p.LA.gust]||null); return gustPlan0(p,o); } /* look 2 */
  function gustPlan0(p,o){ // czy wyciągnięcie Pokémona z Ławki rywala da lepszy cios
    if(!o.bench.length||!p.act) return null; const now=bestAtk(p.act,p,o); let best=null,bv=now?(now.ko?(p.W.tgV?tgVal(p,o,o.act):(o.act.c._prizes||1)*100):0):0;
    for(const d of o.bench){ const a=bestAtk(p.act,p,o,d); if(!a) continue; const v=a.ko?(p.W.tgV?tgVal(p,o,d):(d.c._prizes||1)*100)+5:0; if(v>bv){bv=v;best=d;} }
/* @if !fix_boss */
    if(!best&&p.W.ngV&&!(now&&now.ko)){ let nv=p.W.ngMin||140; for(const d of o.bench){ const a=bestAtk(p.act,p,o,d); if(!a||a.ko||!(a.x>0)) continue; const hl=hpOf(d)-d.dmg; if(a.x*2<hl) continue; const v=tgVal(p,o,d); if(v>=nv){nv=v;best=d;} } } /* boty E2 */
/* @else */
    if(!best&&p.W.ngV&&!(now&&now.ko)){ let nv=p.W.ngMin||140; for(const d of o.bench){ const a=bestAtk(p.act,p,o,d); if(!a||a.ko||!(a.x>0)) continue; let rc=1; try{ rc=rcOf(d); }catch(e){} if(rc<=0) continue; const hl=hpOf(d)-d.dmg; if(a.x*2<hl) continue; const v=tgVal(p,o,d); if(v>=nv){nv=v;best=d;} } } /* boty E2; #11 */
/* @endif */
    if(!best&&p.W.bmV&&!(now&&now.ko)){ const sdF=(q,oo)=>{ let hp=0,e=0,ex=0,s2=0,dm=0; for(const f of all(q)){ hp+=Math.max(0,hpOf(f)-f.dmg); e+=f.att.length; if((f.c._prizes||1)>1) ex++; if(f.c.stage==="Stage 2") s2++; dm+=f.dmg; } const ac=q.act; let x=0; if(ac&&oo.act){ try{ for(const i of atkInfo(ac,q,oo)) if(i.ok&&i.x!=null) x=Math.max(x,+i.x||0); }catch(e){} } const hl=oo.act?hpOf(oo.act)-oo.act.dmg:0;
        return [q.prizes.length,q.deck.length,q.hand.filter(Boolean).length,q.bench.length,ac?Math.max(0,hpOf(ac)-ac.dmg):0,ac?ac.att.length:0,ac?(ac.c._prizes||1):0,hp,e,ex,s2,dm,q.discard.length,x,x>=hl&&x>0?1:0,q.taken]; };
      const me=sdF(p,o), op=sdF(o,p), am=me[13], tg=((p.S&&(p.S.PLAN||planOf(p)))||{}).tg||[], oa=o.act; let bm=p.W.bmThr;
      const pred=x=>{ let v=BOSS_GBR.init; for(const t of BOSS_GBR.T){ let n=0; while(t[2][n]!==-1) n=x[t[0][n]]<=t[1][n]?t[2][n]:t[3][n]; v+=BOSS_GBR.lr*t[4][n]; } return v; };
/* @if !fix_boss */
      for(const d of o.bench){ const hp=Math.max(0,hpOf(d)-d.dmg), st=d.c.stage==="Stage 2"?2:d.c.stage==="Stage 1"?1:0; let rc=0; try{ rc=rcOf(d); }catch(e){}
/* @else */
      for(const d of o.bench){ const hp=Math.max(0,hpOf(d)-d.dmg), st=d.c.stage==="Stage 2"?2:d.c.stage==="Stage 1"?1:0; let rc=0; try{ rc=rcOf(d); }catch(e){ rc=1; } if(rc<=0) continue; /* #11 */
/* @endif */
        const x=me.concat(op,[hp,d.c._prizes||1,rc,d.att.length,(d.c.ab||[]).length?1:0,st===0?1:0,st===1?1:0,st===2?1:0,am>=hp&&hp>0?1:0,2*am>=hp?1:0,hp-am,tg.includes(d.c.n)?1:0,oa?Math.max(0,hpOf(oa)-oa.dmg):0,oa?(oa.c._prizes||1):0,T]);
        const v=pred(x); if(v>bm){ bm=v; best=d; } } } /* A3: model Bossa */
    return best; }
  function bossSave(p,o){ if(p.prizes.length<=2) return false; if(p.hand.concat(p.deck).filter(c=>c&&c.sub==="Supporter"&&gustCard(c)).length>1) return false; /* boty E2: ostatni Boss na końcówkę */
    const d=gustPlan(p,o); return !!d&&tgVal(p,o,d)<(p.W.bsMin||150)&&!(p.prizes.length<=(d.c._prizes||1)); }
  function czVal(p,o,c,firstTurn){ const h=p.hand; let v=0; for(const s of c.cz){ p.hand=h.map(x=>x===c?s:x); p.czF=s; v+=supBest(p,o,firstTurn).bv; } p.hand=h; p.czF=null; return v; } /* kreator kart: 2 efekty */
  function supBest(p,o,firstTurn){ let best=null,bv=0;
/* @if !cf11 */
    for(const c of p.hand){ if(!c||c.sub!=="Supporter"||p.czF&&c!==p.czF) continue; if(c.trfx){ const v=!firstTurn&&fanTrPlan(p,c)&&fanAbWants(p,{c,dmg:p.act.dmg})?p.W.sMin+3:0; if(v>bv){ bv=v; best=c; } continue; } if(c.cz){ const v=czVal(p,o,c,firstTurn); if(v>bv){ bv=v; best=c; } continue; } const S=c._S; if(firstTurn&&!S.firstOK) continue; let v=0;
/* @else */
/* @if cf11 */
    for(const c of p.hand){ if(!c||c.sub!=="Supporter"||p.czF&&c!==p.czF) continue; if(c.trfx){ const v=!firstTurn&&fanTrPlan(p,c)&&fanAbWants(p,{c,dmg:p.act.dmg})?p.W.sMin+3:0; if(v>bv){ bv=v; best=c; } continue; } if(c.cz){ const v=czVal(p,o,c,firstTurn); if(v>bv){ bv=v; best=c; } continue; } const S=c._S; if(firstTurn&&!S.firstOK&&!fxFirstOk(p,c)) continue; if(!fxReq(p,c,"trainer")) continue; /* cf11 P4 */ if(cf41CantPay(p,c)) continue; /* 41: koszt obowiązkowy */ let v=0;
/* @else */
    for(const c of p.hand){ if(!c||c.sub!=="Supporter"||p.czF&&c!==p.czF) continue; if(c.trfx){ const v=!firstTurn&&fanTrPlan(p,c)&&fanAbWants(p,{c,dmg:p.act.dmg})?p.W.sMin+3:0; if(v>bv){ bv=v; best=c; } continue; } if(c.cz){ const v=czVal(p,o,c,firstTurn); if(v>bv){ bv=v; best=c; } continue; } const S=c._S; if(firstTurn&&!S.firstOK&&!fxFirstOk(p,c)) continue; if(!fxReq(p,c,"trainer")) continue; /* cf11 P4 */ let v=0;
/* @endif */
/* @endif */
      if(gustCard(c)&&!(p.oo&&p.oo.gust&&!(p.LA&&p.LA.gust!=null))&&gustPlan(p,o)&&!(p.W.bsV&&!(p.LA&&p.LA.gust>=0)&&bossSave(p,o))) v=p.LA&&p.LA.gust>=0?1e8:p.W.sGust; if(p.W.hmS&&v>0&&v<1e8&&gustCard(c)&&T>4&&p.prizes.length>=3){ const g=gustPlan(p,o); if(g&&((g.c._prizes||1)<=1||p.W.hmS>1&&bestAtk(p.act,p,o)&&bestAtk(p.act,p,o).ko)) v=0; } /* P-D: hmS */
      if(S.salv) v=Math.max(v,all(p).some(f=>{ const i=li(p,f.c); return f.ev!==T&&i>=0&&i<p.X.L-1&&p.deck.some(x=>x&&x.n===p.X.line[i+1]&&x.ev===f.c.n&&!x._sup); })?p.W.sSalv:0);
      if(S.search&&wanted(p).length) v=Math.max(v,p.W.sSearch+S.search.n);
      if(S.draw){ const D=S.draw; v=Math.max(v,p.W.sDraw*(D.mode==="add"?D.n:D.mode==="refill"?D.n-(p.hand.length-1):D.n-(p.hand.length-1)*0.7)); }
      if(S.accel&&!S.accel.self&&attacker(p)&&!S.accel.ends) v=Math.max(v,p.W.sAccel+S.accel.n);
      if(S.esearch&&needE(p)) v=Math.max(v,p.W.sESearch);
      if(S.tutor&&!S.tutor.onPlay&&!S.tutor.onEvo){ const L=supTutL(p,S.tutor); if(L.length) v=Math.max(v,S.tutor.top?2+L.length:3+L.length*1.5); if(S.tutor.top&&seekOn(p)&&p.deck.some(x=>seekV(p,o,p.act,x)>Math.max(0,seekTopV(p,o)))) v=Math.max(v,p.W.sSeek||10); } /* boty 03 */
/* @if cf11 */
      if(S.recover&&!S.draw){ const L=supRecL(p,cf41RR(c,S.recover)); if(L.length) v=Math.max(v,2+L.length*1.5); } /* boty 03 */
/* @else */
      if(S.recover&&!S.draw){ const L=supRecL(p,S.recover); if(L.length) v=Math.max(v,2+L.length*1.5); } /* boty 03 */
/* @endif */
      if(switchCard(c)&&wantSwitch(p,o)) v=Math.max(v,p.W.sSwitch);
      if(S.dig&&S.dig.bench&&p.deck.length>S.dig.look&&p.S.list.some(x=>digOk(S.dig,x))) v=Math.max(v,p.bench.length<3?5:3); if(S.dig&&S.dig.any&&p.deck.length>12) v=Math.max(v,4); if(S.nplan||S.healBoth||S.healTy||S.hammer&&S.hammer.ko||S.larry||S.wally||S.crispin||S.stadE||S.lady||S.hassel||S.janine||S.bianca) v=Math.max(v,xSupVal(p,o,c)); if(S.xer) v=Math.max(v,(o.hand.filter(Boolean).length-S.xer)*1.2+(p.act&&(p.act.c._atks||[]).some(a=>atkFx(a).collude)&&o.bench.length?8:0)); if(S.eri) v=Math.max(v,o.hand.filter(Boolean).length>=4?3:1); if(S.morty) v=o.bench.length-1; if(S.lisia) v=lisiaTg(p,o)?11:0; if(S.acer) v=p.act&&all(o).some(g=>g.c.ex||g.c.mega)&&!p.act.shield?8:0; if(S.buff||!trOk(p,c)||S.amarys&&p.hand.length>2) v=0; /* seria 113: Amarys */ if(S.briar) v=o.prizes.length===2&&p.act&&p.act.c.tera&&(bestAtk(p.act,p,o)||{}).ko?9:0;
      if(v>bv){bv=v;best=c;} } return {best,bv}; }
  function playSupporter(p,o,firstTurn){ const laS=p.LA&&p.LA.sup!=null; if(p.sup===T||p.oo&&p.oo.sup&&!laS) return; let {best,bv}=supBest(p,o,firstTurn);
/* @if !cf11 */
    if(laS){ best=p.LA.sup==="-"?null:p.hand.find(c=>c&&c.sub==="Supporter"&&c.n===p.LA.sup&&(!firstTurn||c._S.firstOK)&&trOk(p,c))||null; bv=1e9; } /* look 2 */
/* @else */
    if(laS){ best=p.LA.sup==="-"?null:p.hand.find(c=>c&&c.sub==="Supporter"&&c.n===p.LA.sup&&(!firstTurn||c._S.firstOK||fxFirstOk(p,c))&&trOk(p,c))||null; bv=1e9; } /* look 2 */
/* @endif */
    if(LA_REC&&(LA_REC.sup==null||LA_REC.sup==="-")) LA_REC.sup=best&&bv>p.W.sMin?best.n:"-";
    if(!best||bv<=p.W.sMin&&!p.czF) return; if(best.trfx){ fanTrBot(p,best); benchUp(p); return; } if(hdOn(p)&&!best.cz&&hdLoses(best)){ hdPrep(p,o); if(OVER||!p.act||!o.act||!p.hand.includes(best)) return; } if(best.cz){ czBot(p,o,best,()=>playSupporter(p,o,firstTurn)); benchUp(p); return; } const c=best, S=c._S; if(S.amarys){ p.amaT=T; p.amaN=S.amarys; } /* seria 113 */ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); p.sup=T; p.supN=c.n; if(/^Team Rocket's/.test(c.n)) p.trT=T; if(/^Xerosic/.test(c.n)) p.xer=T; lg&&lg(`${esc(p.name)}: Supporter ${nm(c)}.`); if(quakeX(p,c)) return; /* seria 63 */
/* @if cf11 */
    if(fxTrainer(p,o,c,0)){ if(!(window.FLOWX.last&&window.FLOWX.last.noBenchUp)) benchUp(p); return; } /* cf11 3.6bot: gust bez benchUp jak stary tor */ /* 4C */ if(CF41.id(c)){ cf41Run({p,o,c,hum:false,costSkip:false,kind:"trainer",name:nm(c)},{k:CF41.id(c),i:0},()=>{}); benchUp(p); return; } /* 41 */
/* @else */
    if(fxTrainer(p,o,c,0)){ benchUp(p); return; } /* 4C */
/* @endif */
    if(S.lisia){ const d=lisiaTg(p,o); if(d) lisiaDo(o,d); return; }
    if(S.acer){ if(p.act){ p.act.shield={T:T+1,kind:"ex"}; lg&&lg(`… ${nm(p.act.c)} chroniony przed atakami Pokémonów ex w następnej turze.`); } return; } // seria 31
    if(S.nagT){ p.nagT=T; lg&&lg("… jeśli Twój Pokémon znokautuje teraz atakiem Aktywnego rywala, weźmiesz 1 nagrodę więcej."); return; }
    if(S.briar){ p.briar=T; lg&&lg("… jeśli Twój Pokémon Tera pokona teraz Aktywnego rywala, weźmiesz 1 nagrodę więcej."); return; }
    if(S.giov){ const sc=g=>{ const b=bestAtk(g,p,o); return b?b.x+(b.ko?500:0):0; }; const b=p.bench.filter(isTR).sort((x,y)=>sc(y)-sc(x))[0]; if(b) swapAct(p,b); } // seria 20
    if(gustCard(c)&&o.act&&gustPlan(p,o)){ const d=gustPlan(p,o); if(!d) return; if(LA_REC) LA_REC.gust=o.bench.indexOf(d); if(/^Flip a coin\. If heads, switch in/i.test(c.e||"")&&!flip(nm(c))) return; o.bench.splice(o.bench.indexOf(d),1); (lsEnd(o.act),o.bench.push(o.act)); o.act=d; lg&&lg(`… wyciąga ${nm(d.c)} na Aktywnego rywala.`); return; }
    if(S.nplan||S.healBoth||S.healTy||S.hammer&&S.hammer.ko||S.larry||S.wally||S.crispin||S.stadE||S.lady||S.hassel||S.janine||S.bianca){ xSupDo(p,o,c); benchUp(p); return; }
    if(S.eri){ const L=o.hand.filter(x=>x&&x.c==="T"&&x.sub==="Item").slice(0,S.eri); lg&&lg(`… ${esc(p.name)} ogląda rękę rywala.`); for(const x of L){ o.hand.splice(o.hand.indexOf(x),1); o.discard.push(x); lg&&lg(`… ${nm(x)} z ręki rywala trafia na kupkę odrzuconych.`); } benchUp(p); return; } // seria 12
    if(S.xer){ xerDo(p,o,S.xer); benchUp(p); return; }
/* @if cf11 */
    if(S.salv){ for(const f of all(p)){ const i=li(p,f.c); if(i<0||i>=p.X.L-1||f.ev===T) continue; const nx=p.deck.find(x=>x&&x.n===p.X.line[i+1]&&x.ev===f.c.n&&!x._sup); if(nx){ p.deck.splice(p.deck.indexOf(nx),1); shuffleArr(p.deck,r); (f.under||(f.under=[])).push(f.c); f.c=nx; f.ev=T; lsEnd(f); evoFx(p,f,"deck"); return; } } }
/* @else */
    if(S.salv){ for(const f of all(p)){ const i=li(p,f.c); if(i<0||i>=p.X.L-1||f.ev===T) continue; const nx=p.deck.find(x=>x&&x.n===p.X.line[i+1]&&x.ev===f.c.n&&!x._sup); if(nx){ p.deck.splice(p.deck.indexOf(nx),1); shuffleArr(p.deck,r); (f.under||(f.under=[])).push(f.c); f.c=nx; f.ev=T; lsEnd(f); evoFx(p,f); return; } } }
/* @endif */
    if(S.tutor&&!S.search&&!S.draw&&!S.tutor.onPlay&&!S.tutor.onEvo){ let L=supTutL(p,S.tutor); if(S.tutor.top&&seekOn(p)){ const sk=p.deck.filter(x=>x&&seekV(p,o,p.act,x)>0).sort((x,y)=>seekV(p,o,p.act,y)-seekV(p,o,p.act,x)); if(sk.length){ const ns=[...new Set(sk.map(x=>x.n))].slice(0,S.tutor.n), pk=[]; for(const n of ns){ const x=sk.find(y=>y.n===n&&!pk.includes(y)); if(x) pk.push(x); } while(pk.length<S.tutor.n&&sk.length>pk.length) pk.push(sk.find(y=>!pk.includes(y))); L=pk; p.seekTop=L[0]; } } /* boty E5 */ for(const x of L) p.deck.splice(p.deck.indexOf(x),1); shuffleArr(p.deck,r); /* boty 03 */
      if(S.tutor.top){ p.deck.push(...L.slice().reverse()); lg&&lg(`… kładzie ${L.length} kart(y) na wierzchu talii.`); } else { p.hand.push(...L); lg&&lg(`… bierze z talii: ${L.map(nm).join(", ")||"nic"}.`); } benchUp(p); return; }
    if(S.recover&&!S.search&&!S.draw){ const L=supRecL(p,S.recover); for(const x of L){ p.discard.splice(p.discard.indexOf(x),1); p.hand.push(x); } lg&&lg(`… bierze z kupki odrzuconych: ${L.map(nm).join(", ")||"nic"}.`); benchUp(p); return; } /* boty 03 */
    if(S.search&&wanted(p).length&&(!S.draw||p.W.sSearch+S.search.n>=bv)){ fetchP(p,S.search); if(S.esearch&&needE(p)) eFetch(p,1); }
    else if(S.draw){ if(S.surge&&surgeDo(p,o)) return; /* seria 78 */ if(S.morty) discardHandCost(p,1,null); if(S.kofu){ const v=x=>x.c==="T"&&x.sub==="Supporter"?0:x.c==="T"&&x.sub==="Stadium"?1:x.c==="E"?2:x.c==="T"?3:4; for(let i=0;i<2;i++){ const x=p.hand.filter(Boolean).sort((u,w)=>v(u)-v(w))[0]; if(!x) break; p.hand.splice(p.hand.indexOf(x),1); p.deck.unshift(x); } lg&&lg("… 2 karty z ręki na spód talii."); } /* seria 77 */ if(S.draw.surf){ if(!p.bench.length) return; doSwitch(p,o); } drawEff(p,S.draw); }
    else if(S.accel){ accel(p,S.accel,accPick(p,S.accel),S.accel.from==="discard"); }
    else if(S.esearch) eFetch(p,S.esearch,S.esTypes||S.esT&&Array(S.esearch).fill(S.esT));
    else if(S.dig&&S.dig.bench){ const top=p.deck.slice(-S.dig.look), got=p.bench.length<benchMax(p)?top.filter(x=>digOk(S.dig,x)).sort((x,y)=>cVal(p,y)-cVal(p,x)||(y.hp||0)-(x.hp||0))[0]:null; digBench(p,S.dig,got||null,top); lg&&lg(got?`… ${nm(got)} z talii na Ławkę, reszta obejrzanych na spód.`:"… nie znajduje pasującego Pokémona."); }
    else if(S.dig&&S.dig.any){ const top=p.deck.slice(-S.dig.look), got=top.slice().sort((x,y)=>cVal(p,y)-cVal(p,x)).slice(0,S.dig.k); for(const x of got){ p.deck.splice(p.deck.lastIndexOf(x),1); p.hand.push(x); }
      if(S.dig.discRest) for(const x of top) if(!got.includes(x)){ p.deck.splice(p.deck.lastIndexOf(x),1); p.discard.push(x); } lg&&lg(`… bierze ${got.length} z ${top.length} kart${S.dig.discRest?", resztę odrzuca":""}.`); } // seria 16
    else if(switchCard(c)) doSwitch(p,o,c);
    benchUp(p); }
  function itemGust(p,o){ if(p.noItem===T||ocean(p)||gaze(p)||p.oo&&p.oo.gust&&!(p.LA&&p.LA.gust!=null)) return; const i=p.hand.findIndex(c=>c&&c.sub==="Item"&&gustCard(c)); if(i<0) return; const d=gustPlan(p,o); if(!d) return; if(LA_REC) LA_REC.gust=o.bench.indexOf(d); const c=p.hand.splice(i,1)[0]; p.discard.push(c); if(/^Flip a coin\. If heads, switch in/i.test(c.e||"")&&!flip(nm(c))){ lg&&lg(`${esc(p.name)}: ${nm(c)} – reszka, nic się nie dzieje.`); return; } o.bench.splice(o.bench.indexOf(d),1); (lsEnd(o.act),o.bench.push(o.act)); o.act=d; lg&&lg(`${esc(p.name)}: ${nm(c)} – wyciąga ${nm(d.c)}.`); if(/If you do, switch your Active Pokémon with 1 of your Benched/i.test(c.e||"")&&p.bench.length) doSwitch(p,o); }
  function a3F(q,oo){ let hp=0,e=0,ex=0,s2=0,dm=0; for(const f of all(q)){ hp+=Math.max(0,hpOf(f)-f.dmg); e+=f.att.length; if((f.c._prizes||1)>1) ex++; if(f.c.stage==="Stage 2") s2++; dm+=f.dmg; } const ac=q.act; let x=0; if(ac&&oo.act){ try{ for(const i of atkInfo(ac,q,oo)) if(i.ok&&i.x!=null) x=Math.max(x,+i.x||0); }catch(e){} } const hl=oo.act?hpOf(oo.act)-oo.act.dmg:0;
    return [q.prizes.length,q.deck.length,q.hand.filter(Boolean).length,q.bench.length,ac?Math.max(0,hpOf(ac)-ac.dmg):0,ac?ac.att.length:0,ac?(ac.c._prizes||1):0,hp,e,ex,s2,dm,q.discard.length,x,x>=hl&&x>0?1:0,q.taken]; } /* A3: cechy stołu */
  function gbrP(M,x){ let v=M.init; for(const t of M.T){ let n=0; while(t[2][n]!==-1) n=x[t[0][n]]<=t[1][n]?t[2][n]:t[3][n]; v+=M.lr*t[4][n]; } return v; }
  function emPick(p,d){ const o=P[1-p.i], pl=((p.S&&(p.S.PLAN||planOf(p)))||{}).at||{};
    const tc=f=>{ let mx=0, br=9; try{ for(const i of atkInfo(f,p,o)) if(i.ok&&i.x!=null) mx=Math.max(mx,+i.x||0); }catch(e){} for(const a of (f.c.at||[])) br=Math.min(br,Math.max(0,(a.cost||[]).length-f.att.length)); let rc=0; try{ rc=rcOf(f); }catch(e){} const st=f.c.stage==="Stage 2"?2:f.c.stage==="Stage 1"?1:0;
      return [Math.max(0,hpOf(f)-f.dmg),f.c._prizes||1,rc,f.att.length,(f.c.ab||[]).length?1:0,st===0?1:0,st===1?1:0,st===2?1:0,mx,br,f===p.act?1:0,pl[f.c.n]||0]; };
    const base=a3F(p,o).concat(a3F(o,p)), td=tc(d); let best=null, bv=p.W.emThr;
    for(const c of all(p)){ if(c===d||c.noAtt===T) continue; const v=gbrP(EN_GBR,base.concat(tc(c),td,[T])); if(v>bv){ bv=v; best=c; } } return best; } /* A3: model Energii */
  function attachEnergy(p){ if(p.att===T) return; { const a=attacker(p), ta=a&&topAtk(a); if(!(p.oo&&p.oo.e)&&(!ta||missing(a,ta).tot===0)) for(const g of all(p)){ const Ad=g.c._S&&g.c._S.adrena; if(!Ad||g.e.some(u=>unitFits(u,Ad.type))) continue; const x=p.hand.find(y=>y&&y.basicE&&provOn(y,g.c).some(u=>unitFits(u,Ad.type))); if(!x) continue; p.hand.splice(p.hand.indexOf(x),1); g.att.push(x); g.e=g.att.flatMap(y=>provOn(y,g.c)); p.att=T; lg&&lg(`${esc(p.name)}: ${nm(x)} do ${nm(g.c)}.`); return; } } /* boty 05: Adrena-Brain */ const L=all(p); let f=(p.LA&&p.LA.e!=null&&L[p.LA.e])||(p.oo&&p.oo.e&&L.length>1?L[Math.floor(r()*L.length)]:attacker(p)||p.act); if(p.W.emV&&f&&!(p.LA&&p.LA.e!=null)&&!(p.oo&&p.oo.e)&&p.hand.some(c=>c&&c.c==="E")){ const q=emPick(p,f); if(q) f=q; } if(p.W.rtE&&p.act&&!(p.LA&&p.LA.e!=null)&&!(p.oo&&p.oo.e)&&p.ret!==T&&p.bench.length&&p.act.noAtt!==T){ const o=P[1-p.i]; let now=null; try{ now=bestAtk(p.act,p,o); }catch(e){} if(!now||!(now.x>0)){ let rc=99; try{ rc=rcOf(p.act); }catch(e){} const ready=p.bench.some(g=>{ let a=null; try{ a=bestAtk(g,p,o); }catch(e){} return a&&a.x>0; }); if(ready&&rc-p.act.e.length===1&&!p.hand.some(c=>c&&switchCard(c))) f=p.act; } } /* E8: rtE */ if(!f||f.noAtt===T) return; if(LA_REC) LA_REC.e=L.indexOf(f); /* look */ if(attachFrom(p,p.hand,f,null)||hdOn(p)&&(f=hdAttach(p))){ p.att=T; const c=f.att[f.att.length-1]; lg&&lg(`${esc(p.name)}: ${nm(c)} do ${nm(f.c)}.`); gnawFx(p,f); if(!all(p).includes(f)) return;
      const S=c&&!c.basicE&&c._S; if(S){ if(S.search&&/onto your Bench/i.test(c.e||"")) telep(p,c,f,false); else if(S.search){ fetchP(p,S.search); benchUp(p); } else if(S.draw&&!S.draw.cond) drawEff(p,S.draw); } } }
/* @if fix_fossil */
/* @if fix_fossil2 */
  function fosOut(p,f,who){ lg&&lg(`${who}: ${nm(f.c)} odrzucony z gry.`); if(f===p.act) p.act=null; else p.bench.splice(p.bench.indexOf(f),1); p.discard.push(f.c,...(f.under||[]),...f.att); if(f.tool) p.discard.push(f.tool); } function retreat(p,o){ if(p.act&&isFos(p.act.c)&&fosX(p.act.c).ret){ if(fosX(p.act.c).di&&p.bench.some(g=>!isFos(g.c)&&(bestAtk(g,p,o)||{x:0}).x>0)){ fosOut(p,p.act,esc(p.name)); promote(p,o); } return; } if(p.ret===T||RUL.cant("retreat",{tp:p,tf:p.act})||!p.act||(p.act.trap&&p.act.trap.ret===T)||!p.bench.length||!canAct(p.act)) return; const laR=p.LA&&p.LA.ret!=null, ws=laR?!!p.LA.ret:!(p.oo&&p.oo.ret)&&wantSwitch(p,o); if(LA_REC) LA_REC.ret=ws?1:0; if(!ws) return; const cost=rcOf(p.act); if(p.act.e.length<cost||cost>p.W.retMax&&!laR) return; /* look */
/* @else */
  function fosOut(p,f,who){ lg&&lg(`${who}: ${nm(f.c)} odrzucony z gry.`); if(f===p.act) p.act=null; else p.bench.splice(p.bench.indexOf(f),1); p.discard.push(f.c,...(f.under||[]),...f.att); if(f.tool) p.discard.push(f.tool); } function retreat(p,o){ if(p.act&&isFos(p.act.c)){ if(p.bench.some(g=>!isFos(g.c)&&(bestAtk(g,p,o)||{x:0}).x>0)){ fosOut(p,p.act,esc(p.name)); promote(p,o); } return; } if(p.ret===T||RUL.cant("retreat",{tp:p,tf:p.act})||!p.act||(p.act.trap&&p.act.trap.ret===T)||!p.bench.length||!canAct(p.act)) return; const laR=p.LA&&p.LA.ret!=null, ws=laR?!!p.LA.ret:!(p.oo&&p.oo.ret)&&wantSwitch(p,o); if(LA_REC) LA_REC.ret=ws?1:0; if(!ws) return; const cost=rcOf(p.act); if(p.act.e.length<cost||cost>p.W.retMax&&!laR) return; /* look */
/* @endif */
/* @else */
  function retreat(p,o){ if(p.ret===T||RUL.cant("retreat",{tp:p,tf:p.act})||!p.act||(p.act.trap&&p.act.trap.ret===T)||!p.bench.length||!canAct(p.act)) return; const laR=p.LA&&p.LA.ret!=null, ws=laR?!!p.LA.ret:!(p.oo&&p.oo.ret)&&wantSwitch(p,o); if(LA_REC) LA_REC.ret=ws?1:0; if(!ws) return; const cost=rcOf(p.act); if(p.act.e.length<cost||cost>p.W.retMax&&!laR) return; /* look */
/* @endif */
    for(let k=0;k<cost;k++){ const c=p.act.att.pop(); if(c) p.discard.push(c); } p.act.e=p.act.att.flatMap(c=>provOn(c,p.act.c)); p.ret=T; doSwitch(p,o); }
  function ko(p,o,f){ // f należy do o, punkty bierze p
    if(f!==o.act&&!o.bench.includes(f)) return; /* już poza grą: atakujący, który zszedł na Ławkę, był nokautowany dwa razy (druga Nagroda i utrata innego Pokémona z Ławki) */
    o.koT=T; if(o.koNT!==T){ o.koN=[]; o.koNT=T; } o.koN.push(f.c.n);
    let n=(f.c._prizes||1)+(p.xPrize===T?1:0)+(p.pollen&&p.pollen.T===T&&p.pollen.f===f?2:0)+(p.greedy===T&&f.c.stage==="Basic"?1:0)+(p.briar===T&&f===o.act&&p.act&&p.act.c.tera?1:0); if(o.ahit===T&&n>0&&p.act&&(p.act.c.ex||p.act.c.mega)&&(f.c.t||[]).includes("Darkness")&&all(o).some(g=>!wtOff(g)&&(g.c.ab||[]).some(x=>/^If 1 of your \{D\} Pokémon is Knocked Out by damage from an attack from your opponent's Pokémon ex, that player takes 1 fewer Prize card/i.test(x.e||"")))){ n--; lg&&lg(`… Shadowy Concealment: ${esc(p.name)} bierze o 1 nagrodę mniej.`); } /* seria 41 */ o.discard.push(f.c,...(f.under||[]),...f.att); if(f.tool) o.discard.push(f.tool);
    if(p.wAt===T&&n>0){ const x=(p.pzT===T?1:0)+(f===o.act&&p.nagT===T?1:0)+(f===o.act&&STAD&&PZ_STAD.test(STAD.c.e||"")?1:0); if(x){ n+=x; lg&&lg(`… ACE SPEC: ${esc(p.name)} bierze ${x===1?"1 nagrodę":x+" nagrody"} więcej.`); } } /* karty z kreatora: tylko nokaut atakiem */
    if(f===o.act&&n>0&&all(p).some(g=>!wtOff(g)&&(g.c.ab||[]).some(x=>/^When your opponent's Active Pokémon is Knocked Out, flip a coin\. If heads, take 1 more Prize card/i.test(x.e||"")))&&flip("Wonder Kiss")){ n++; lg&&lg(`… Wonder Kiss: ${esc(p.name)} bierze 1 nagrodę więcej.`); } /* seria 62 */
    if(f===o.act) o.act=null; else o.bench.splice(o.bench.indexOf(f),1);
    if(!o.legacy&&n>0&&f.att.some(x=>x&&x.n==="Legacy Energy")){ n--; o.legacy=1; lg&&lg(`… Legacy Energy: ${esc(p.name)} bierze o 1 nagrodę mniej.`); }
    if(n>0&&f.tool&&/If the Lillie's Pokémon this card is attached to is Knocked Out by damage from an attack/i.test(f.tool.e||"")&&f.c.n.startsWith("Lillie's ")&&P[cur]===p){ n--; lg&&lg(`… ${nm(f.tool)}: ${esc(p.name)} bierze o 1 nagrodę mniej.`); } // seria 18
/* @if fix_fossil */
/* @if fix_fossil2 */
    if(n>0&&o.ahit===T&&STAD&&STAD.c.n==="Legendary Summit"&&(isFos(f.c)?fosX(f.c).t==="Colorless":(f.c.t||[]).includes("Colorless"))){ n--; lg&&lg(`… Legendary Summit: ${esc(p.name)} bierze o 1 nagrodę mniej.`); } /* seria 75 */
/* @else */
    if(n>0&&o.ahit===T&&STAD&&STAD.c.n==="Legendary Summit"&&(isFos(f.c)||(f.c.t||[]).includes("Colorless"))){ n--; lg&&lg(`… Legendary Summit: ${esc(p.name)} bierze o 1 nagrodę mniej.`); } /* seria 75 */
/* @endif */
/* @else */
    if(n>0&&o.ahit===T&&STAD&&STAD.c.n==="Legendary Summit"&&(f.c.t||[]).includes("Colorless")){ n--; lg&&lg(`… Legendary Summit: ${esc(p.name)} bierze o 1 nagrodę mniej.`); } /* seria 75 */
/* @endif */
    for(let k=0;k<n&&p.prizes.length;k++){ p.hand.push(p.prizes.pop()); p.taken++; if(p.tkT!==T){ p.tkT=T; p.tkN=0; } p.tkN++; } lg&&lg(`<b>${nm(f.c)} pokonany</b> – ${esc(p.name)} bierze ${n} ${n===1?"nagrodę":n===0?"nagród":"nagrody"} (${p.taken}/6).`); }
  function promote(o,p){ if(o.act||!o.bench.length) return; let b=null,bv=-1e9;
    if(o.W.sqAtk&&o.bench.length>1){ for(const f of o.bench){ const a=bestAtk(f,o,p), pz=f.c._prizes||1, rc=rcOf(f), dm=doomed(o,f);
      const util=a&&sqAtkUseful(f,a.a)?90:0, v=(a?a.x+(a.ko?1200+(p.act?(p.act.c._prizes||1)*150:0):0)+util:0)-rc*25-(!a&&dm?pz*180:0)+(pz===1?(f.c.hp||0)/15:-pz*15)+li(o,f.c)*12; if(v>bv){bv=v;b=f;} } }
    else { for(const f of o.bench){ const a=bestAtk(f,o,p); const v=(a?a.x+(a.ko?500:0):0)+li(o,f.c)*20+(f.c.hp||0)/10; if(v>bv){bv=v;b=f;} } }
    o.bench.splice(o.bench.indexOf(b),1); o.act=b; lg&&lg(`${esc(o.name)}: nowy Aktywny ${nm(b.c)}.`); }
  function attack(p,o,aSel){ const f=p.act; if(!f||!o.act) return; if(!canAct(f)) return; if(p.lastAtk&&p.lastAtk.T!==T) p.prevAtk=p.lastAtk; p.lastAtk={T,f,anc:LAB_ANC.test(f.c.n),n:aSel&&aSel.n}; /* seria 79 */
    const laA=!aSel&&p.LA&&p.LA.atk!=null?(atkInfo(f,p,o).find(z=>z.ok&&z.a.n===p.LA.atk)||{}).a:null; /* look */
    const b=aSel?{a:aSel,x:dmgOf(f,aSel,o.act,p,o)}:laA?{a:laA,x:dmgOf(f,laA,o.act,p,o)}:bestAtk(f,p,o); if(LA_REC&&!aSel) LA_REC.atk=b&&b.a&&(b.x>0||laA)?b.a.n:"-"; if(!b||(b.x<=0&&!aSel&&!laA)) return;
    if(!aSel&&stOf(f).sp==="confused"&&!flip("dezorientacja")){ const cx=stOf(f).cnfX||30; f.dmg+=cx; lg&&lg(`${nm(f.c)} jest zdezorientowany – reszka: ${cx} obrażeń dla siebie, atak przepada.`); if(f.dmg>=hpOf(f)) ko(o,p,f); return; } /* zgł. 182439 */
/* @if !cf11 */
    if(f.sand===T-1){ f.sand=0; const sN=f.sandN||1; f.sandN=0; let sOk=true; for(let i=0;i<sN;i++) if(!flip(sN>1?"Jet of Ink":"Sand Attack")) sOk=false; if(!sOk){ /* seria 131 */ lg&&lg(`${nm(f.c)}: reszka – atak nie dochodzi do skutku.`); return; } } /* seria 95: Sand Attack */
/* @else */
    if(f.sand===T-1){ f.sand=0; const sN=f.sandN||1; f.sandN=0; let sOk=true; for(let i=0;i<sN;i++) if(!flip(sN>1?"Jet of Ink":"Sand Attack")) sOk=false; if(!sOk){ /* seria 131 */ lg&&lg(`${nm(f.c)}: reszka – atak nie dochodzi do skutku.`); return; } } /* seria 95: Sand Attack */ if(window.FLOWX.lsGen&&f.ls&&f.ls.length&&lsFireDecl(f)===false) return; /* cf11 P5: attack_declared z rejestru ogólnego */
/* @endif */
    if(atkFx(b.a).copy&&!b.a._cp){ const cp=atkFx(b.a).copy, L=cp==="@tera"?(o.act&&o.act.c.tera?(o.act.c._atks||[]).filter(a=>!atkFx(a).copy).map(a=>Object.assign({},a,{_cp:1,_from:o.act.c})):[]):p.bench.filter(g=>cp==="*"||g.c.n.startsWith(cp+" ")).flatMap(g=>(g.c._atks||[]).filter(a=>!atkFx(a).copy).map(a=>Object.assign({},a,{_cp:1,_from:g.c})));  // seria 13
      if(!L.length){ lg&&lg(`${esc(p.name)}: ${nm(f.c)} – „${esc(b.a.n)}” nic nie robi (brak ataków do skopiowania).`); return; }
      const run=a=>{ lg&&lg(`${esc(p.name)}: ${nm(f.c)} używa „${esc(b.a.n)}” – kopiuje atak „${esc(a.n)}” (${nm(a._from)}).`); attack(p,o,a); };
      if(p.i===H) return pickOne(`„${b.a.n}”: który atak ${atkFx(b.a).copy==="@tera"?"rywala":"z Ławki"} użyć?`,uniqA(L).map((a,i)=>({c:Object.assign({},a._from,{n:`${a.n} – ${a._from.n}`,k:a._from.k+"#"+i}),a,tx:a._from.n})),s1=>run(s1.a));
      let best=L[0],bv=-1; for(const a of L){ const v=dmgOf(f,a,o.act,p,o); if(v>bv){bv=v;best=a;} } return run(best); }
    if(atkFx(b.a).seek&&!b.a._cp){ const c=p.deck.length?p.deck.pop():null; // seria 17: Seek Inspiration
      if(!c){ lg&&lg(`${esc(p.name)}: ${nm(f.c)} – „${esc(b.a.n)}”: talia pusta, nic się nie dzieje.`); return; }
      p.discard.push(c); lg&&lg(`${esc(p.name)}: ${nm(f.c)} używa „${esc(b.a.n)}” – odrzuca z wierzchu talii ${nm(c)}.`);
      const L=c.c==="P"&&!(c.ex||c.mega)?(c._atks||[]).filter(a=>!atkFx(a).copy&&!atkFx(a).seek).map(a=>Object.assign({},a,{_cp:1,_from:c})):[];
      if(!L.length){ lg&&lg("… to nie Pokémon bez Rule Box – atak nic więcej nie robi."); return; }
      const run=a=>{ lg&&lg(`… używa ataku „${esc(a.n)}” (${nm(a._from)}).`); attack(p,o,a); };
      if(p.i===H) return pickOne(`„${b.a.n}”: który atak ${c.n} użyć?`,L.map((a,i)=>({c:Object.assign({},c,{n:`${a.n} – ${c.n}`,k:c.k+"#s"+i}),a,tx:1})),s1=>run(s1.a));
      let best=L[0],bv=-1; for(const a of L){ const v=dmgOf(f,a,o.act,p,o); if(v>bv){bv=v;best=a;} } return run(best); }
    { const fq=atkFx(b.a); if(fq.optDE&&!b.a._ask){ const X=fq.optDE; /* bugi-b2: Metallic Hammer – „You may discard” */
      if(p.i===H&&optDEk(f,X)>0) return ynPick(`${b.a.n}: odrzucić ${X.ty?Math.min(X.n,optDEk(f,X))+" Energii "+X.ty:"wszystkie Energie ("+optDEk(f,X)+")"} z ${f.c.n} i zadać o ${X.b} więcej obrażeń?`,f.c,y=>attack(p,o,Object.assign({},b.a,{_ask:1,_optY:y?1:0})));
      if(p.i!==H){ const a0=Object.assign({},b.a,{_ask:1,_optY:0}), x0=dmgOf(f,a0,o.act,p,o); if(x0>=hpOf(o.act)-o.act.dmg){ b.a=a0; b.x=x0; } } } }
/* @if fix_karty2 */
    { const fq=atkFx(b.a); if(fq.benchSh&&!b.a._ask&&p.i===H&&f.att.length>=fq.benchSh&&o.bench.some(d=>!benchSafe(o,d))) /* Torrential Pump: „You may shuffle 3 Energy … If you do” */
        return ynPick(`${b.a.n}: potasować ${fq.benchSh} Energii z ${f.c.n} do talii i zadać ${fq.bench} obrażeń Pokémonowi z Ławki rywala?`,f.c,y=>attack(p,o,Object.assign({},b.a,{_ask:1,_optY:y?1:0}))); }
/* @endif */
/* @if !cf11 */
    let fx=atkFx(b.a); { const FXP=fxAtk(p,o,f,b); if(FXP) fx={}; } /* 4C */ p.wAt=T; p.pzT=f.tool&&!toolOff(f.tool)&&PZ_TOOL.test(f.tool.e||"")?T:0; p.greedy=!wtOff(f)&&(f.c.ab||[]).some(x=>/^If your opponent's Basic Pokémon is Knocked Out by damage from an attack used by this Pokémon, take 1 more Prize card/i.test(x.e||""))?T:0; /* seria 71 */ p.xPrize=/If your opponent's Pokémon is Knocked Out by damage from this attack, take 1 more Prize card/i.test(b.a.e||"")?T:0; /* zgł. 201221, 164653 */ if(o.act&&/At the end of your opponent's next turn, discard the Defending Pokémon and all attached cards/i.test(b.a.e||"")){ o.kiss={f:o.act,c:o.act.c,T:T+1}; lg&&lg(`${nm(o.act.c)}: jeśli zostanie Aktywny do końca następnej tury, trafi na kupkę odrzuconych.`); }
    if(fx.leaf&&o.act){ const h=flip(b.a.n); b.x=dmgOf(f,Object.assign({},b.a,h?{base:b.a.base+b.a.bonus,bonus:0}:{bonus:0}),o.act,p,o); if(h&&f.dmg>0&&!hLock(p,f)){ const hh=Math.min(hx(fx.leaf),f.dmg); f.dmg-=hh; lg&&lg(`… ${nm(f.c)} leczy ${hh}.`); } }
/* @else */
/* @if cf11 */
    let fx=atkFx(b.a); { const FXP=fxAtk(p,o,f,b); if(FXP&&FXP.ask) return FXP.ask.fn?FXP.ask.fn():ynPick(FXP.ask.prompt,f.c,y=>attack(p,o,Object.assign({},b.a,{_mayA:Object.assign({},b.a._mayA,{[FXP.ask.i]:y?1:0})}))); /* cf11 P2 */ if(FXP&&FXP.failed){ lg&&lg(`${esc(p.name)}: ${nm(f.c)} – „${esc(b.a.n)}” nic nie robi.`); return; } /* cf11 3.2: attack_fails */ if(FXP) fx={}; } /* 4C */ p.wAt=T; p.pzT=f.tool&&!toolOff(f.tool)&&PZ_TOOL.test(f.tool.e||"")?T:0; p.greedy=!wtOff(f)&&(f.c.ab||[]).some(x=>/^If your opponent's Basic Pokémon is Knocked Out by damage from an attack used by this Pokémon, take 1 more Prize card/i.test(x.e||""))?T:0; /* seria 71 */ p.xPrize=/If your opponent's Pokémon is Knocked Out by damage from this attack, take 1 more Prize card/i.test(b.a.e||"")?T:0; /* zgł. 201221, 164653 */ if(o.act&&/At the end of your opponent's next turn, discard the Defending Pokémon and all attached cards/i.test(b.a.e||"")){ o.kiss={f:o.act,c:o.act.c,T:T+1}; lg&&lg(`${nm(o.act.c)}: jeśli zostanie Aktywny do końca następnej tury, trafi na kupkę odrzuconych.`); }
/* @else */
    let fx=atkFx(b.a); { const FXP=fxAtk(p,o,f,b); if(FXP&&FXP.ask) return ynPick(FXP.ask.prompt,f.c,y=>attack(p,o,Object.assign({},b.a,{_mayA:Object.assign({},b.a._mayA,{[FXP.ask.i]:y?1:0})}))); /* cf11 P2 */ if(FXP&&FXP.failed){ lg&&lg(`${esc(p.name)}: ${nm(f.c)} – „${esc(b.a.n)}” nic nie robi.`); return; } /* cf11 3.2: attack_fails */ if(FXP) fx={}; } /* 4C */ p.wAt=T; p.pzT=f.tool&&!toolOff(f.tool)&&PZ_TOOL.test(f.tool.e||"")?T:0; p.greedy=!wtOff(f)&&(f.c.ab||[]).some(x=>/^If your opponent's Basic Pokémon is Knocked Out by damage from an attack used by this Pokémon, take 1 more Prize card/i.test(x.e||""))?T:0; /* seria 71 */ p.xPrize=/If your opponent's Pokémon is Knocked Out by damage from this attack, take 1 more Prize card/i.test(b.a.e||"")?T:0; /* zgł. 201221, 164653 */ if(o.act&&/At the end of your opponent's next turn, discard the Defending Pokémon and all attached cards/i.test(b.a.e||"")){ o.kiss={f:o.act,c:o.act.c,T:T+1}; lg&&lg(`${nm(o.act.c)}: jeśli zostanie Aktywny do końca następnej tury, trafi na kupkę odrzuconych.`); }
/* @endif */
    if(fx.leaf&&o.act){ const h=flip(b.a.n); b.x=dmgOf(f,Object.assign({},b.a,h?{base:b.a.base+b.a.bonus,bonus:0}:{bonus:0}),o.act,p,o); if(h&&f.dmg>0&&!hLock(p,f)){ const hh=Math.min(hx(fx.leaf),f.dmg); f.dmg-=hh; if(hh>0) f.healT=T; lg&&lg(`… ${nm(f.c)} leczy ${hh}.`); } }
/* @endif */
    if(fx.bon&&fx.bon.k==="coin"&&o.act){ let h=0; for(let k=0;k<fx.bon.n;k++) if(flip(b.a.n)) h++; b.x=dmgOf(f,Object.assign({},b.a,{_h:h}),o.act,p,o); }
    if(fx.reap&&o.act&&!rocky(o.act)){ const L=o.act.att.filter(x=>x&&x.c==="E"&&!x.basicE); for(const c of L) discE(o,o.act,c); if(L.length) b.x=dmgOf(f,b.a,o.act,p,o); } /* seria 68 */
    if(fx.gnaw&&o.act&&o.act.tool&&!rocky(o.act)){ o.discard.push(o.act.tool); lg&&lg(`… ${nm(o.act.tool)} z ${nm(o.act.c)} trafia na kupkę odrzuconych.`); o.act.tool=null; b.gnawed=1; b.x=dmgOf(f,b.a,o.act,p,o); }
    if(fx.nFlip&&o.act){ let k=0; for(let i=0;i<fx.nFlip;i++) if(flip(b.a.n)) k++; b.x=dmgOf(f,Object.assign({},b.a,{base:b.a.base+b.a.bonus*k,bonus:0}),o.act,p,o); lg&&lg(`… ${k} ${k===1?"orzeł":k>=2&&k<=4?"orły":"orłów"}: +${b.a.bonus*k}.`); } // seria 35
    if(fx.hamL&&o.act){ let k=0; const L=[]; for(let i=0;i<fx.hamL.n;i++){ const c=p.deck.pop(); if(!c) break; p.discard.push(c); L.push(c); if(c.basicE&&c._etype===fx.hamL.ty) k++; } lg&&lg(`… odrzucone z talii: ${L.map(c=>nm(c)).join(", ")||"nic"} (${k}× Energia).`); b.x=dmgOf(f,Object.assign({},b.a,{base:fx.hamL.per*k,bonus:0,times:0,cond:""}),o.act,p,o); } /* seria 66 */
    if(fx.ancN&&o.act){ const k=all(p).filter(g=>LAB_ANC.test(g.c.n)).length; b.x=dmgOf(f,Object.assign({},b.a,{base:fx.ancN*k,bonus:0,times:0,cond:""}),o.act,p,o); } /* seria 71 */
    if(fx.mill2&&o.act){ let k=0; for(const pl of [p,o]){ const c=pl.deck.pop(); if(!c) continue; pl.discard.push(c); if(c.c==="E") k++; lg&&lg(`… ${esc(pl.name)}: z wierzchu talii odrzucona ${nm(c)}.`); } b.x=dmgOf(f,Object.assign({},b.a,{base:b.a.base+b.a.bonus*k,bonus:0}),o.act,p,o); } // seria 35: Ground Burn
    if(fx.untilT&&o.act){ let k=0; while(k<20&&flip(b.a.n)) k++; b.x=dmgOf(f,Object.assign({},b.a,{base:b.a.base+b.a.bonus*k,bonus:0}),o.act,p,o); lg&&lg(`… ${k} ${k===1?"orzeł":k>=2&&k<=4?"orły":"orłów"}: +${b.a.bonus*k}.`); }
    if(fx.coinX&&!fx.condCoin&&o.act){ const t=String(b.a.e||""), W={a:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8}; let m, n=null, k=0; /* seria 42: monety „×” */
      if(/until you get tails/i.test(t)) n=-1;
      else if((m=t.match(/^Flip (\d+|two|three|four|five|six|seven|eight) coins\./i))) n=+m[1]||W[m[1].toLowerCase()];
      else if((m=t.match(/^Flip a coin for each (.+?)\. This attack does/i))){ const q=m[1].replace(/^(\{[A-Z]\} )?Energy attached to both Active Pokémon$/i,"$1Energy attached to all Pokémon"); n=/^Energy attached to this Pokémon$/i.test(q)?effE(f).length:(mm=>mm?effE(f).filter(u=>unitFits(u,SYMT[mm[1]])).length:eachCnt(`does 10 more damage for each ${q}.`,p,o,f))(q.match(/^\{([A-Z])\} Energy attached to this Pokémon$/i)); if(/both Active/i.test(m[1])) n=effE(f).length+(o.act?effE(o.act).length:0); }
      if(n!=null){ if(n<0){ while(k<20&&flip(b.a.n)) k++; } else for(let i=0;i<n;i++) if(flip(b.a.n)) k++;
        b.kh=k; b.x=k?dmgOf(f,Object.assign({},b.a,{base:b.a.base*k}),o.act,p,o):0; lg&&lg(`… ${n<0?"":`${n} ${n===1?"rzut":n>=2&&n<=4?"rzuty":"rzutów"}, `}${k} ${k===1?"orzeł":k>=2&&k<=4?"orły":"orłów"}: ${b.a.base}×${k}.`); } }
    if(fx.fury&&o.act){ let k=0; for(let i=0;i<3;i++) if(flip(b.a.n)) k++; b.x=dmgOf(f,Object.assign({},b.a,{base:b.a.base+fx.fury[k],bonus:0}),o.act,p,o); lg&&lg(`… orły: ${k}: +${fx.fury[k]}.`); } /* seria 92 */
    if(fx.jWhip&&o.act&&f.att.some(x=>x&&x.c==="E")){ const up=dmgOf(f,Object.assign({},b.a,{base:b.a.base+fx.jWhip,bonus:0}),o.act,p,o), rem=hpOf(o.act)-o.act.dmg; /* seria 92 */
      if(p.i===H?confirm(`${b.a.n}: wziąć całą Energię z ${f.c.n} na rękę za +${fx.jWhip} obrażeń?`):(up>=rem&&b.x<rem)){ const L=f.att.filter(x=>x&&x.c==="E"); for(const e of L){ f.att.splice(f.att.indexOf(e),1); p.hand.push(e); } f.e=f.att.flatMap(x=>provOn(x,f.c)); b.x=up; lg&&lg(`… ${L.length} Energii wraca na rękę: +${fx.jWhip}.`); } }
    if(fx.purge&&o.act&&p.hand.some(Boolean)){ const up=dmgOf(f,Object.assign({},b.a,{base:b.a.base+fx.purge,bonus:0}),o.act,p,o), rem=hpOf(o.act)-o.act.dmg; /* seria 94 */
      if(p.i===H?confirm(`${b.a.n}: odrzucić całą rękę za +${fx.purge} obrażeń?`):(up>=rem&&b.x<rem)){ const L=p.hand.filter(Boolean); p.hand.length=0; p.discard.push(...L); b.x=up; lg&&lg(`… odrzuca rękę (${L.length}): +${fx.purge}.`); } }
    const start=()=>{
    if(fx.salvo||fx.tt){ lg&&lg(`${p.i===H?"Ty":esc(p.name)}: ${nm(f.c)} atakuje „${esc(b.a.n)}”.`); if(fx.salvo){ if(fx.eShuf) eShufDo(p,f); if(fx.disc){ let k=Math.min(fx.disc,f.att.length); k=discAtt(p,f,k,fx.discT); f.e=f.att.flatMap(c=>provOn(c,f.c)); lg&&lg(`… ${nm(f.c)} odrzuca ${k} Energii.`); } salvoAtk(p,o,f,b.a,fx); } else ttAtk(p,o,f,b.a,fx); return; }
    if(fx.koCond){ lg&&lg(`${p.i===H?"Ty":esc(p.name)}: ${nm(f.c)} atakuje „${esc(b.a.n)}”.`); lg&&lg(b.x>0?`… ${nm(o.act.c)} ma stan specjalny – zostaje pokonany.`:`… ${nm(o.act.c)} nie ma stanu specjalnego – nic się nie dzieje.`); }
/* @if cf11 */
    else lg&&lg(`${p.i===H?"Ty":esc(p.name)}: ${nm(f.c)} atakuje „${esc(b.a.n)}”${b.a._fxp&&!b.x&&b.a._fxp.pl.tree.some(z=>z.n.op==="snipe")?"":` za ${b.x}`}.`); /* cf11 3.2 */
/* @else */
    else lg&&lg(`${p.i===H?"Ty":esc(p.name)}: ${nm(f.c)} atakuje „${esc(b.a.n)}” za ${b.x}.`);
/* @endif */
    if(b.x>0&&o.act&&!wtOff(o.act)&&/If any damage is done to this Pokémon by attacks, flip a coin\. If heads, prevent that damage/i.test(o.act.c._sup||"")&&flip("Smooth Coat")){ lg&&lg(`… ${nm(o.act.c)}: Smooth Coat – obrażenia zapobieżone.`); b.x=0; } /* seria 53 */
    if(b.x>0&&o.act&&!wtOff(o.act)&&o.act.e.includes("Darkness")&&/If this Pokémon has any \{D\} Energy attached and is damaged by an attack, flip a coin\. If heads, prevent that damage/i.test(o.act.c._sup||"")&&flip("Adrena-Pheromone")){ lg&&lg(`… ${nm(o.act.c)}: Adrena-Pheromone – obrażenia zapobieżone.`); b.x=0; } /* seria 70 */
    { const d0=o.act, full=d0.dmg===0; berryOff(o,d0,f,b); d0.dmg+=b.x; if(b.x>0){ d0.hitT=T; d0.hitN=b.x; } /* seria 70 */ if(b.x>0) hurtFx(p,o,d0,f);
      { const mm=d0.tool&&(d0.tool.e||"").match(/^If the Pokémon this card is attached to isn't a Mega Evolution Pokémon ex, is in the Active Spot, and takes (\d+) or more damage[^.]*?, place (\d+) damage counters on the Attacking Pokémon/i); if(mm&&b.x>=+mm[1]&&(f.c.mega||/^Mega /.test(f.c.n))&&!(d0.c.mega||/^Mega /.test(d0.c.n))){ f.dmg+=10*mm[2]; lg&&lg(`… ${nm(d0.tool)}: ${nm(f.c)} dostaje ${mm[2]} znaczników obrażeń, Bomba odrzucona.`); o.discard.push(d0.tool); d0.tool=null; } } /* seria 69: Tremendous Bomb */
      if(full&&b.x>0&&d0.dmg>=hpOf(d0)&&/If this Pokémon has full HP and would be Knocked Out by damage from an attack, it is not Knocked Out, and its remaining HP becomes 10/i.test(d0.c._sup||"")){ d0.dmg=hpOf(d0)-10; lg&&lg(`… ${nm(d0.c)}: Resolute Heart – zostaje z 10 PŻ.`); }
      else if(full&&b.x>0&&d0.dmg>=hpOf(d0)&&d0.tool&&/^If the Pokémon this card is attached to has full HP and would be Knocked Out by damage from an attack from your opponent's Pokémon, it is not Knocked Out, and its remaining HP becomes 10/i.test(d0.tool.e||"")){ d0.dmg=hpOf(d0)-10; lg&&lg(`… ${nm(d0.tool)}: ${nm(d0.c)} zostaje z 10 PŻ, karta odrzucona.`); o.discard.push(d0.tool); d0.tool=null; } /* seria 69: Survival Brace */
      else if(!fx.destiny&&!fx.perplex&&b.x>0&&d0.dmg>=hpOf(d0)&&!wtOff(d0)&&/If this Pokémon would be Knocked Out by damage from an attack, flip a coin\. If heads, this Pokémon is not Knocked Out, and its remaining HP becomes 10/i.test(d0.c._sup||"")&&flip("Durable Body")){ d0.dmg=hpOf(d0)-10; lg&&lg(`… ${nm(d0.c)}: Durable Body – zostaje z 10 PŻ.`); } }
/* @if !cf11 */
    if(fx.suck&&b.x>0&&f.dmg>0){ const k=Math.min(f.dmg,hx(b.x)); f.dmg-=k; lg&&lg(`… ${nm(f.c)} leczy ${k} obrażeń.`); } /* seria 73: Suction */
/* @else */
    if(fx.suck&&b.x>0&&f.dmg>0){ const k=Math.min(f.dmg,hx(b.x)); f.dmg-=k; if(k>0) f.healT=T; lg&&lg(`… ${nm(f.c)} leczy ${k} obrażeń.`); } /* seria 73: Suction */
/* @endif */
    b.e0=f.e.length; if(fx.disc){ let k=Math.min(fx.disc,f.att.length); k=discAtt(p,f,k,fx.discT); f.e=f.att.flatMap(c=>provOn(c,f.c)); } if(fx.optDE){ const nO=b.a._ask&&!b.a._optY; const k=!nO&&Math.min(fx.optDE.n,optDEk(f,fx.optDE))?discAtt(p,f,Math.min(fx.optDE.n,optDEk(f,fx.optDE)),fx.optDE.ty):0; f.e=f.att.flatMap(c=>provOn(c,f.c)); lg&&lg(nO?`… ${nm(f.c)} nie odrzuca Energii – atak bez premii.`:k?`… ${nm(f.c)} odrzuca ${k} Energii${fx.optDE.ty?" "+fx.optDE.ty:""} – atak zadaje ${fx.optDE.b} więcej.`:`… ${nm(f.c)} nie ma Energii${fx.optDE.ty?" "+fx.optDE.ty:""} do odrzucenia – atak i tak zadaje ${fx.optDE.b} więcej (ruling).`); } /* zgł. 115657 */
    if(fx.discX){ const L=discXL(p,f,fx.discX).slice(0,f._dxk||0); for(const {g,c} of L){ g.att.splice(g.att.indexOf(c),1); g.e=g.att.flatMap(x=>provOn(x,g.c)); p.discard.push(c); } lg&&lg(`… odrzuca ${L.length} ${fx.discX.ty?fx.discX.ty+" ":""}Energii.`); } /* seria 48 */
    if(fx.onyx&&p.prizes.length){ p.hand.push(p.prizes.pop()); p.taken++; lg&&lg(`… ${esc(p.name)} bierze kartę nagrody (Onyx).`); checkWin(); } /* seria 43 */
    b.st0=!!STAD; /* seria 43 */
    if(fx.stadDisc&&STAD&&(!fx.oppStad||STAD.p===o)){ stadOut(STAD); lg&&lg(`… Stadion ${nm(STAD.c)} odrzucony.`); STAD=null; for(const q of P) benchTrim(q); if(fx.oppStad){ o.noStad=T+1; lg&&lg(`… ${esc(o.name)} w następnej turze nie zagra Stadionu.`); } } // seria 11
    p.lastA={n:b.a.n,T}; if(fx.self) f.dmg+=fx.self; if(fx.rest&&!(fx.restCoin&&flip(b.a.n))){ if(fx.restCoin) lg&&lg(`… reszka – w następnej turze ${nm(f.c)} nie może atakować.`); f.rest=T; f.restA=fx.rest==="all"?"all":b.a.n; } /* seria 69: restCoin */
    if(fx.acc&&p.i===H&&fx.acc.bench&&fx.acc.from!=="deck"&&p.bench.length){ const src=p.discard, ty=fx.acc.type?[fx.acc.type]:null, av=src.filter(c=>c&&c.c==="E"&&c.basicE&&(!fx.acc.type||c._etype===fx.acc.type)).length, n=Math.min(fx.acc.n,av);
      if(n) pick(`„${b.a.n}”: wybierz Pokémony z Ławki – każdy dostaje 1 Energię z kupki (do ${n}; przy mniejszej liczbie resztę dostaje pierwszy)`,p.bench.map(g=>({f:g,c:g.c})),0,Math.min(n,p.bench.length),sel=>{ const tg=sel.map(x=>x.f); let k=0; for(const g of tg) if(k<n&&attachAny(p,src,g,ty)) k++; while(tg.length&&k<n&&attachAny(p,src,tg[0],ty)) k++; lg&&lg(`… dołącza ${k} Energii z kupki odrzuconych${tg.length?": "+tg.map(g=>nm(g.c)).join(", "):""}.`); }); }
    else if(fx.acc){ const src=fx.acc.from==="deck"?p.deck:p.discard; const tg=fx.acc.bench?p.bench.slice().sort((x,y)=>potential(y)-potential(x)):[f]; let k=0; for(const g of tg){ while(k<fx.acc.n&&attachFrom(p,src,g,fx.acc.type?[fx.acc.type]:null)) k++; } if(fx.acc.from==="deck") shuffleArr(p.deck,r); if(k) lg&&lg(`… dołącza ${k} Energii z ${fx.acc.from==="deck"?"talii":"kupki odrzuconych"}.`); }
/* @if fix_karty2 */
    let shOK=true; if(fx.benchSh){ /* „You may shuffle N Energy … If you do”: człowiek odpowiedział wyżej; bot płaci tylko, gdy Pokémon z Ławki rywala padnie */
      const el=o.bench.filter(d=>!benchSafe(o,d)); shOK=f.att.length>=fx.benchSh&&el.length>0&&(p.i===H?!!(b.a._ask&&b.a._optY):el.some(d=>d.dmg+bAmt(fx,d,fx.bench)>=hpOf(d)));
      if(shOK){ const L=f.att.slice().sort((x,y)=>(((x.n||"").indexOf(f.c.t&&f.c.t[0]||"~")>=0)?1:0)-(((y.n||"").indexOf(f.c.t&&f.c.t[0]||"~")>=0)?1:0)).slice(0,fx.benchSh); for(const c of L){ f.att.splice(f.att.indexOf(c),1); p.deck.push(c); } f.e=f.att.flatMap(c=>provOn(c,f.c)); shuffleArr(p.deck,r); lg&&lg(`… ${nm(f.c)} tasuje ${L.length} Energii do talii.`); }
      else lg&&lg(`… ${nm(f.c)} nie tasuje Energii – bez obrażeń na Ławkę.`); }
    const benchDmg=fx.benchSh&&!shOK?0:fx.benchPz?fx.benchPz*(o.taken||0):fx.bench; /* seria 115: Blizzard Burst (bez mutacji ATK_FX) */
/* @else */
    const benchDmg=fx.benchPz?fx.benchPz*(o.taken||0):fx.bench; /* seria 115: Blizzard Burst (bez mutacji ATK_FX) */
/* @endif */
    if(benchDmg&&fx.benchXE&&b.e0<b.a.cost+fx.benchXE) lg&&lg(`… za mało dodatkowej Energii – bez obrażeń na Ławkę.`);
    if(benchDmg&&fx.benchSt&&!b.st0) lg&&lg(`… brak Stadionu – bez obrażeń na Ławkę.`);
    if(fx.benchStN&&!(STAD&&STAD.c.n.includes(fx.benchStN))) lg&&lg(`… brak Stadionu z „${esc(fx.benchStN)}” w nazwie – bez obrażeń na Ławkę.`); /* seria 118 */
    if(benchDmg&&fx.benchDk!=null&&p.deck.length>fx.benchDk){ lg&&lg(`… w talii więcej niż ${fx.benchDk} karty – bez obrażeń na Ławkę.`); } /* seria 128 */
    if(benchDmg&&!(fx.benchDk!=null&&p.deck.length>fx.benchDk)&&!(fx.benchXE&&b.e0<b.a.cost+fx.benchXE)&&!(fx.benchSt&&!b.st0)&&!(fx.benchStN&&!(STAD&&STAD.c.n.includes(fx.benchStN)))){ // obrażenia na Ławkę: bez Słabości/Odporności; Tera ex na Ławce ich nie dostaje
      const el0=o.bench.filter(d=>(!fx.benchHurt||d.dmg>0)&&(!fx.benchEx||d.c.ex)), el1=el0.filter(d=>!benchSafe(o,d)), el=el1.length?el1:el0;
      if(fx.benchN>=99) for(const d of el){ if(!benchSafe(o,d)) d.dmg+=bAmt(fx,d,benchDmg); }
      else if(el.length){ const n=Math.min(fx.benchN||1,el.length);
        if(p.i===H&&el.length>n){ pick(`„${b.a.n}”: wybierz ${n===1?"Pokémona":"Pokémony"} z Ławki rywala (${benchDmg} obrażeń)`,el.map(d=>({f:d,c:d.c})),n,n,sel=>{ for(const s of sel){ if(!benchSafe(o,s.f)) s.f.dmg+=bAmt(fx,s.f,benchDmg); } for(const d of o.bench.slice()) if(d.dmg>=hpOf(d)) ko(p,o,d); lg&&lg(`… ${sel.map(s=>nm(s.c)).join(", ")} dostaje ${benchDmg}.`); }); }
        else { const sc=d=>(d.dmg+bAmt(fx,d,benchDmg)>=hpOf(d)?1000*(d.c._prizes||1):0)+potential(d)+d.dmg; for(const d of el.slice().sort((x,y)=>sc(y)-sc(x)).slice(0,n)){ const bA=bAmt(fx,d,benchDmg); if(!benchSafe(o,d)) d.dmg+=bA; lg&&lg(benchSafe(o,d)?`… ${nm(d.c)} na Ławce jest chroniony${d.c.tera?" (Tera)":""} – nie dostaje obrażeń.`:`… ${nm(d.c)} na Ławce dostaje ${bA}.`); } } } }
    if(fx.selfB&&p.bench.length){ const hit=d=>{ if(d.c.tera) lg&&lg(`… ${nm(d.c)} na Ławce jest chroniony (Tera) – nie dostaje obrażeń.`); else { d.dmg+=fx.selfB; lg&&lg(`… ${nm(d.c)} na Twojej Ławce dostaje ${fx.selfB}.`); } }; /* seria 37 */
      if(p.i===H&&p.bench.length>1) pick(`„${b.a.n}”: który Pokémon z Twojej Ławki dostaje ${fx.selfB} obrażeń?`,p.bench.map(d=>({f:d,c:d.c})),1,1,sel=>{ hit(sel[0].f); for(const d of p.bench.slice()) if(d.dmg>=hpOf(d)) ko(o,p,d); });
      else { const sc=d=>(d.c.tera?-1e6:0)+(d.dmg+fx.selfB>=hpOf(d)?1e5*(d.c._prizes||1):0)+potential(d); hit(p.bench.slice().sort((x,y)=>sc(x)-sc(y))[0]); } }
    if(fx.selfBA) for(const d of p.bench.slice()){ if(d.c.tera){ lg&&lg(`… ${nm(d.c)} na Ławce jest chroniony (Tera).`); continue; } d.dmg+=fx.selfBA; lg&&lg(`… ${nm(d.c)} na Twojej Ławce dostaje ${fx.selfBA}.`); } /* seria 47 */
    if(fx.lawU){ for(const q of [o,p]) for(const d of all(q)) if(d.c._sup&&!rocky(d)){ d.dmg+=10*fx.lawU; lg&&lg(`… ${nm(d.c)} dostaje ${fx.lawU} znaczników obrażeń.`); } } /* seria 47 */
    if(fx.selfBA||fx.lawU) for(const d of p.bench.slice()) if(d.dmg>=hpOf(d)) ko(o,p,d);
    if(fx.tailGen){ const TG=()=>all(p).filter(g=>(g.c.t||[]).includes("Lightning")), have=()=>p.discard.some(c=>c&&c.c==="E"&&c.basicE&&c._etype==="Lightning"); /* seria 39 */
      let n=all(o).reduce((k,g)=>k+g.e.length,0), k=0; const done=()=>lg&&lg(`… Tail Generator: ${k} ${k===1?"Energia":"Energie"} {L} z kupki odrzuconych.`);
      if(p.i===H){ const nx=()=>{ if(k>=n||!have()||!TG().length) return done(); pickOne(`Tail Generator: do którego Pokémona {L} dołączyć Energię (${k+1}/${n})?`,TG().map(g=>({f:g,c:g.c})),s1=>{ attachAny(p,p.discard,s1.f,["Lightning"]); k++; nx(); }); }; nx(); }
      else { while(k<n&&have()&&TG().length){ const A=attacker(p), L=TG(), g=L.includes(A)?A:L.sort((x,y)=>potential(y)-potential(x))[0]; attachAny(p,p.discard,g,["Lightning"]); k++; } done(); } }
    if(fx.ripT){ const L=p.discard.filter(c=>c&&c.c==="E"&&c.basicE&&c._etype===fx.ripT); for(const c of L) p.discard.splice(p.discard.indexOf(c),1); p.deck.push(...L); shuffleArr(p.deck,r); lg&&lg(`… ${L.length} ${L.length===1?"Energia wraca":"Energie wracają"} do talii.`); } /* seria 40 */
    if(fx.spread&&cage()) lg&&lg("… Battle Cage: znaczniki obrażeń nie trafiają na Ławkę.");
    else if(fx.spread&&p.i===H&&o.bench.filter(d=>d.dmg<hpOf(d)).length>1) f.spreadH=1; /* seria 116: rozkłada gracz (xPost) */
    else if(fx.spread&&p.W.tgV&&!oops(p,"mSpread")) spreadV(p,o,fx.spread); /* boty E1 */
    else if(fx.spread){ let left=fx.spread; const bs=o.bench.slice().sort((a,b)=>(hpOf(a)-a.dmg)-(hpOf(b)-b.dmg)); for(const d of bs){ const need=hpOf(d)-d.dmg; if(need<=left){ d.dmg+=need; left-=need; } } if(left>0&&bs.length) bs[bs.length-1].dmg+=left; }
    if(fx.recover) clearSt(f);
    if(fx.tuck==="may"&&p.act===f){ if(f.dmg>0&&p.bench.length){ p.act=null; f.dmg=0; p.hand.push(...(f.under||[]),f.c); p.discard.push(...f.att.filter(Boolean)); if(f.tool) p.discard.push(f.tool); f.att=[]; f.e=[]; f.tool=null; lg&&lg(`… ${nm(f.c)} wraca na rękę, dołączone karty do odrzuconych.`); } } /* seria 65 */
    else if(fx.shufS&&p.act===f&&p.bench.length&&(fx.shufS===1||(p.i===H?confirm(`Potasować ${f.c.n} z dołączonymi kartami do talii?`):f.dmg>0))){ p.act=null; f.dmg=0; p.deck.push(f.c,...(f.under||[]),...f.att.filter(Boolean)); if(f.tool) p.deck.push(f.tool); f.att=[]; f.e=[]; f.tool=null; shuffleArr(p.deck,r); lg&&lg(`… ${nm(f.c)} z dołączonymi kartami wraca do talii.`); } /* seria 92 */
    else if(fx.tuck&&p.act===f){ p.act=null; f.dmg=0; p.hand.push(f.c,...(f.under||[]),...f.att); if(f.tool) p.hand.push(f.tool); f.att=[]; f.e=[]; f.tool=null; lg&&lg(`… ${nm(f.c)} wraca na rękę razem z przyłączonymi kartami.`); }
    if(fx.eDisc&&o.act&&o.act.dmg<hpOf(o.act)&&lastE(o.act)&&!rocky(o.act)){ const dd=o.act, es=uniqE(dd);
      if(p.i===H&&es.length>1){ pick(`„${b.a.n}”: którą Energię odrzucić z ${dd.c.n}?`,es.map(x=>({c:x})),1,1,sel=>{ discE(o,dd,sel[0].c); xPost(p,o,f,b.a,fx,()=>afterHit(p,o,f)); }); return; }
      discE(o,dd,lastE(dd)); }
    if(fx.coinDisc&&o.act&&o.act.dmg<hpOf(o.act)&&lastE(o.act)&&!rocky(o.act)){ const dd=o.act;
      atkCoins(p,f,1,`„${b.a.n}”`,h=>{ if(!h){ afterHit(p,o,f); return; } const es=uniqE(dd);
        if(p.i===H&&es.length>1) pick(`„${b.a.n}”: którą Energię odrzucić z ${dd.c.n}?`,es.map(x=>({c:x})),1,1,sel=>{ discE(o,dd,sel[0].c); afterHit(p,o,f); });
        else { discE(o,dd,lastE(dd)); afterHit(p,o,f); } });
      return; }
    xPost(p,o,f,b.a,fx,()=>afterHit(p,o,f)); };
/* @if fix_karty2 */
    if(fx.shield&&fx.shield.coin){ atkCoins(p,f,1,`"${b.a.n}"`,h=>{ if(h){ f.shield={a1:1,T:T+1,kind:fx.shield.kind,n:fx.shield.n,fxo:fx.shield.fxo}; lg&&lg(`… ${nm(f.c)} jest chroniony w następnej turze rywala.`); }
/* @else */
    if(fx.shield&&fx.shield.coin){ atkCoins(p,f,1,`"${b.a.n}"`,h=>{ if(h){ f.shield={a1:1,T:T+1,kind:fx.shield.kind,n:fx.shield.n}; lg&&lg(`… ${nm(f.c)} jest chroniony w następnej turze rywala.`); }
/* @endif */
        if(!h&&fx.shield.tailsNo){ lg&&lg(`${esc(p.name)}: ${nm(f.c)} – „${esc(b.a.n)}” nic nie robi (reszka).`); return; } start(); }); return; }
/* @if fix_karty2 */
    if(fx.shield){ f.shield={a1:1,T:T+1,kind:fx.shield.kind,n:fx.shield.n,fxo:fx.shield.fxo}; lg&&lg(`… ${nm(f.c)} jest chroniony w następnej turze rywala.`); }
/* @else */
    if(fx.shield){ f.shield={a1:1,T:T+1,kind:fx.shield.kind,n:fx.shield.n}; lg&&lg(`… ${nm(f.c)} jest chroniony w następnej turze rywala.`); }
/* @endif */
    if(fx.need&&!needOk(fx.need,p,o)){ lg&&lg(`${esc(p.name)}: ${nm(f.c)} – „${esc(b.a.n)}” nic nie robi (warunek niespełniony).`); return; }
    if(fx.bolt){ const EL=(fx.boltSelf?[f]:[...p.bench,p.act]).filter(Boolean).flatMap(g=>eCards(g).filter(e=>fx.boltMax?provOn(e,g.c).includes(fx.boltT):e.basicE).map(e=>({f:g,c:e}))), MX=Math.min(EL.length,fx.boltMax||99); // seria 13
      const go=sel=>{ for(const s1 of sel){ const g=s1.f; g.att.splice(g.att.indexOf(s1.c),1); p.discard.push(s1.c); g.e=g.att.flatMap(y=>provOn(y,g.c)); }
        lg&&lg(`… odrzuca ${sel.length} ${sel.length===1?"Energię":sel.length>=2&&sel.length<=4?"Energie":"Energii"}.`); b.x=dmgOf(f,Object.assign({},b.a,{_k:sel.length}),o.act,p,o); start(); };
      if(p.i===H) return pick(`„${b.a.n}”: które Energie ${fx.boltMax?"odrzucić (do "+fx.boltMax+", ":"podstawowe odrzucić ("}${fx.bolt} za każdą)?`,EL,0,MX,go);
      const need=hpOf(o.act)-o.act.dmg; let k=0; for(let i=1;i<=MX;i++){ if(dmgOf(f,Object.assign({},b.a,{_k:i}),o.act,p,o)>=need){ k=i; break; } } if(!k) k=Math.min(MX,fx.boltMax||3);
      return go(EL.slice(0,k)); }
    if(fx.moons&&o.act){ const EL=p.hand.filter(c=>c&&c.c==="E").map(c=>({c})), MX=Math.min(EL.length,fx.moons), dm=k=>dmgOf(f,Object.assign({},b.a,{base:b.a.base+b.a.bonus*k,bonus:0}),o.act,p,o); // seria 35
      const go=sel=>{ for(const s1 of sel){ p.hand.splice(p.hand.indexOf(s1.c),1); p.discard.push(s1.c); } lg&&lg(`… odrzuca z ręki ${sel.length} ${sel.length===1?"Energię":sel.length>=2&&sel.length<=4?"Energie":"Energii"}.`); b.x=dm(sel.length); start(); };
      if(!MX){ b.x=dm(0); start(); return; }
      if(p.i===H) return pick(`„${b.a.n}”: które Energie z ręki odrzucić (do ${MX}, +${b.a.bonus} za każdą)?`,EL,0,MX,go);
      const need=hpOf(o.act)-o.act.dmg; let k=MX; for(let i=0;i<=MX;i++){ if(dm(i)>=need){ k=i; break; } }
      return go(EL.slice(0,k)); }
    if(fx.hns){ const n=p.discard.filter(c=>c&&c.c==="P"&&(c.ab||[]).some(x=>x.n==="Hide 'n' Sneak")).length, EL=all(o).filter(d=>d.dmg>0).map(d=>({f:d,c:d.c})); /* seria 38 */
      const go=sel=>{ for(const s1 of sel){ s1.f.dmg*=4; lg&&lg(`… ${nm(s1.c)}: znaczniki obrażeń ×4 (teraz ${s1.f.dmg/10}).`); } start(); };
      if(n<13||!EL.length){ lg&&lg(`… Spiritual End: ${n<13?`na kupce tylko ${n} Pokémonów z Hide 'n' Sneak`:"rywal nie ma znaczników obrażeń"} – bez efektu.`); start(); return; }
      if(p.i===H&&EL.length>2) return pick(`„${b.a.n}”: wybierz 2 Pokémony rywala (znaczniki obrażeń ×4)`,EL,2,2,go);
      const sc=x=>(x.f.dmg*4>=hpOf(x.f)?1e4*(x.c._prizes||1):0)+x.f.dmg; return go(EL.sort((x,y)=>sc(y)-sc(x)).slice(0,2)); }
    if(fx.coinNo){ atkCoins(p,f,1,`„${b.a.n}”`,h=>{ if(!h){ lg&&lg(`${esc(p.name)}: ${nm(f.c)} – „${esc(b.a.n)}” nic nie robi (reszka).`); return; } start(); }); return; }
    if(fx.collude||fx.drag&&o.bench.length){ if(!o.bench.length){ b.x=0; lg&&lg(`… rywal nie ma Pokémonów na Ławce – „${esc(b.a.n)}” nic nie robi.`); start(); return; }
      const sw=d=>{ const old=o.act; o.bench.splice(o.bench.indexOf(d),1); if(old){ clearSt(old); lsEnd(old); o.bench.push(old); } o.act=d; lg&&lg(`… ${nm(d.c)} wchodzi na pozycję Aktywnego rywala.`); b.x=dmgOf(f,b.a,o.act,p,o); start(); };
      if(p.i===H){ pickOne(`„${b.a.n}”: którego Pokémona z Ławki rywala wyciągnąć?`,o.bench.map(d=>({f:d,c:d.c})),s1=>sw(s1.f)); return; }
      const wk=d=>(d.c.w||[]).some(w=>(f.c.t||[]).includes(w.type))?2:1, sc=d=>(hpOf(d)-d.dmg<=(fx.collude||fx.drag)*wk(d)?1000*(d.c._prizes||1):0)+d.dmg+potential(d);
      sw(o.bench.slice().sort((x,y)=>sc(y)-sc(x))[0]); return; }
    if(fx.cond&&fx.condCoin) atkCoins(p,f,1,`„${b.a.n}”`,h=>{ if(h){ if(rocky(o.act)) lg&&lg(`… ${nm(o.act.c)} jest chroniony przed efektami ataku.`); else { applyCond(o.act,fx.cond); lg&&lg(fgOn(o.act)?`… Festival Grounds: ${nm(o.act.c)} ma Energię – bez stanów specjalnych.`:`${nm(o.act.c)}: ${fx.cond.map(x=>ST_PL[x]).join(", ")}.`); } } start(); });
    else { if(fx.cond&&!(fx.gnawCond&&!b.gnawed)&&!(fx.cond2&&!(b.kh>=2))&&!(fx.condKh!=null&&!(fx.condKh===0?b.kh===0:b.kh>=fx.condKh))&&!(fx.condPz&&p.prizes.length!==fx.condPz)){ /* seria 91 */ if(rocky(o.act)) lg&&lg(`… ${nm(o.act.c)} jest chroniony przed efektami ataku.`); else { applyCond(o.act,fx.cond); lg&&lg(fgOn(o.act)?`… Festival Grounds: ${nm(o.act.c)} ma Energię – bez stanów specjalnych.`:`${nm(o.act.c)}: ${fx.cond.map(x=>ST_PL[x]).join(", ")}.`); } } start(); } }
  // KO po efektach ataku (wszystkie Pokémony rywala, potem atakujący)
  // seria 2026-11-23 nr 2: efekty ataków po zadaniu obrażeń (po kolei, z wyborami gracza)
  function xPost(p,o,f,a,fx,done){ if(a&&a._fxp) return fxEff(p,o,f,a,done); /* 4C */ const hum=p.i===H, q=[];
    if(fx.mill) q.push(nx=>{ const k=Math.min(fx.mill,o.deck.length), cs=o.deck.splice(o.deck.length-k,k); o.discard.push(...cs); lg&&lg(`… z wierzchu talii rywala na kupkę: ${cs.map(nm).join(", ")||"nic"}.`); nx(); });
    if(fx.drawN) q.push(nx=>{ draw(p,fx.drawN); lg&&lg(`… ${esc(p.name)} dobiera ${fx.drawN}.`); if(fx.drawBoth){ draw(o,fx.drawN); lg&&lg(`… ${esc(o.name)} dobiera ${fx.drawN}.`); } nx(); }); /* seria 46: drawBoth */
    if(fx.knock) q.push(nx=>{ if(o.hand.length){ const c=o.hand.splice(Math.floor(r()*o.hand.length),1)[0]; o.discard.push(c); lg&&lg(`… losowa karta z ręki rywala na kupkę: ${nm(c)}.`); } nx(); });
/* @if !cf11 */
    if(fx.healSelf) q.push(nx=>{ if(all(p).includes(f)&&f.dmg>0&&!hLock(p,f)){ const h=Math.min(hx(fx.healSelf),f.dmg); f.dmg-=h; lg&&lg(`… ${nm(f.c)} leczy ${h}.`); } nx(); });
    if(fx.heal1) q.push(nx=>{ const hs=(fx.heal1B?p.bench:all(p)).filter(g=>g.dmg>0&&!hLock(p,g)); if(!hs.length) return nx(); const fin=g=>{ const h=Math.min(hx(fx.heal1),g.dmg); g.dmg-=h; lg&&lg(`… ${nm(g.c)} leczy ${h}.`); nx(); };
/* @else */
    if(fx.healSelf) q.push(nx=>{ if(all(p).includes(f)&&f.dmg>0&&!hLock(p,f)){ const h=Math.min(hx(fx.healSelf),f.dmg); f.dmg-=h; if(h>0) f.healT=T; lg&&lg(`… ${nm(f.c)} leczy ${h}.`); } nx(); });
    if(fx.heal1) q.push(nx=>{ const hs=(fx.heal1B?p.bench:all(p)).filter(g=>g.dmg>0&&!hLock(p,g)); if(!hs.length) return nx(); const fin=g=>{ const h=Math.min(hx(fx.heal1),g.dmg); g.dmg-=h; if(h>0) g.healT=T; lg&&lg(`… ${nm(g.c)} leczy ${h}.`); nx(); };
/* @endif */
      if(hum) pickOne("Którego Pokémona wyleczyć?",hs.map(g=>({f:g,c:g.c})),s1=>fin(s1.f)); else fin(hs.slice().sort((x,y)=>y.dmg-x.dmg)[0]); });
    if(fx.bs&&!fx.invG) q.push(nx=>{ const n=Math.min(fx.bs.n,benchMax(p)-p.bench.length), opts=p.deck.filter(c=>c&&c.c==="P"&&(fx.bs.name?c.n===fx.bs.name:c.stage==="Basic"));
      const fin=cs=>{ const nw=[]; for(const c of cs){ p.deck.splice(p.deck.indexOf(c),1); const g=put(p,c); p.bench.push(g); nw.push(g); } shuffleArr(p.deck,r);
        lg&&lg(cs.length?`… na Ławkę: ${cs.map(nm).join(", ")}.`:"… nic nie trafia na Ławkę.");
        if(fx.bs.kiss&&nw.length&&lastE(f)){ const e=lastE(f); f.att.splice(f.att.indexOf(e),1); f.e=f.att.flatMap(x=>provOn(x,f.c)); nw[0].att.push(e); nw[0].e=nw[0].att.flatMap(x=>provOn(x,nw[0].c)); lg&&lg(`… ${nm(e)} przechodzi na ${nm(nw[0].c)}.`); }
        nx(); };
      if(n<=0||!opts.length){ shuffleArr(p.deck,r); lg&&lg("… nie ma miejsca na Ławce albo pasujących kart."); return nx(); }
      if(hum) pick(`Wybierz Basic Pokémony z talii na Ławkę (do ${n})`,opts.map(c=>({c})),0,n,sel=>fin(sel.map(x=>x.c)));
      else fin(opts.slice().sort((x,y)=>(y.hp||0)-(x.hp||0)).slice(0,n)); });
    if(fx.perplex) q.push(nx=>{ const g=ancBest(p); if(g){ lg&&lg(`… znaczniki z ${nm(g.c)} przechodzą na rywala.`); g.dmg=0; } nx(); });
    if(fx.destiny) q.push(nx=>{ if(all(p).includes(f)&&f.dmg<hpOf(f)){ f.dmg=hpOf(f); lg&&lg(`… ${nm(f.c)} też zostaje pokonany.`); } nx(); });
    if(fx.feath) q.push(nx=>{ const L=p.hand.filter(c=>c&&c.sub==="Supporter"&&/Team Rocket/.test(c.n)); for(const c of L){ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); } if(L.length) lg&&lg(`… odrzuca z ręki ${L.length} Supporter${L.length>1?"y":"a"} Team Rocket.`); nx(); }); // seria 20
    if(fx.hack) q.push(nx=>{ const mine=p.hand.filter(Boolean); if(!mine.length) return nx();
      const opp=()=>{ const L=o.hand.filter(Boolean); if(!L.length) return nx(); const fin=c=>{ o.hand.splice(o.hand.indexOf(c),1); o.discard.push(c); lg&&lg(`… ${esc(o.name)} odrzuca ${nm(c)}.`); nx(); };
        if(o.i===H) return pickOne("Hacking: którą kartę z ręki odrzucasz?",L.map(c=>({c})),s1=>fin(s1.c)); fin(L.slice().sort((x,y)=>cVal(o,x)-cVal(o,y))[0]); };
      const own=c=>{ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); lg&&lg(`… odrzuca ${nm(c)} z ręki.`); opp(); };
      if(hum) return pickOne("Hacking: którą kartę z ręki odrzucić?",mine.map(c=>({c})),s1=>own(s1.c)); own(mine.slice().sort((x,y)=>cVal(p,x)-cVal(p,y))[0]); });
    if(fx.evoJam) q.push(nx=>{ o.noEvo=T+1; lg&&lg(`… w następnej turze ${esc(o.name)} nie może ewoluować kartami z ręki.`); nx(); }); // seria 23
    if(fx.spinD) q.push(nx=>{ p.deck.push(...p.hand.filter(Boolean)); p.hand.length=0; shuffleArr(p.deck,r); draw(p,fx.spinD); lg&&lg(`… ${esc(p.name)} tasuje rękę do talii i dobiera ${p.hand.length}.`); nx(); });
    if(fx.drawTo) q.push(nx=>{ const k=Math.max(0,fx.drawTo-p.hand.filter(Boolean).length); if(k) draw(p,k); lg&&lg(`… ${esc(p.name)} dobiera ${k}.`); nx(); });
    if(fx.eDiscS) q.push(nx=>{ const d=o.act, L=d&&d.dmg<hpOf(d)?d.att.filter(x=>x&&x.c==="E"&&!x.basicE):[]; if(!L.length) return nx(); if(hum&&L.length>1) return pickOne(`${a.n}: którą Energię specjalną odrzucić?`,L.map(c=>({c})),s1=>{ discE(o,d,s1.c); nx(); }); discE(o,d,L[0]); nx(); });
    if(fx.swipeB) q.push(nx=>{ const L=o.hand.filter(Boolean); if(!L.length) return nx(); const fin=c=>{ o.hand.splice(o.hand.indexOf(c),1); o.deck.unshift(c); lg&&lg(`… ogląda rękę rywala i kładzie ${nm(c)} na spód jego talii.`); nx(); }; // seria 22: Thieving Swipe
      if(hum) return pickOne(`${a.n}: którą kartę z ręki rywala położyć na spód jego talii?`,L.map(c=>({c})),s1=>fin(s1.c)); fin(L.slice().sort((x,y)=>cVal(o,y)-cVal(o,x))[0]); });
    if(fx.volt) q.push(nx=>{ const d=o.act; if(p.act!==f||!d||d.dmg>=hpOf(d)||f.dmg+fx.volt>=hpOf(f)) return nx(); const go=()=>{ f.dmg+=fx.volt; applyCond(d,["paralyzed"]); lg&&lg(`… ${nm(f.c)} zadaje sobie ${fx.volt} obrażeń, ${nm(d.c)}: ${ST_PL.paralyzed}.`); nx(); }; // seria 22: Voltaic Fist
      if(hum) return ynPick(`${a.n}: zadać sobie ${fx.volt} obrażeń i sparaliżować ${d.c.n}?`,f.c,y=>y?go():nx()); /* bugi-b2 */ if(stOf(d).sp!=="paralyzed") go(); else nx(); });
    if(fx.drum) q.push(nx=>{ const d=o.act; if(d&&d.dmg<hpOf(d)&&!rocky(d)){ d.drum=T+1; lg&&lg(`… w następnej turze ataki i ucieczka ${nm(d.c)} kosztują {C} więcej.`); } nx(); }); /* seria 51 */
    if(fx.hideI) q.push(nx=>{ const L=o.hand.filter(c=>c&&c.sub==="Item"); if(!L.length){ lg&&lg("… rywal nie ma Itemów na ręce."); return nx(); } /* seria 50: Fetch and Hide */
      const fin=c=>{ o.hand.splice(o.hand.indexOf(c),1); o.deck.unshift(c); lg&&lg(`… ${nm(c)} z ręki rywala idzie na spód jego talii.`); nx(); };
      if(hum) return pickOne(`„${a.n}”: który Item rywala położyć na spód talii?`,L.map(c=>({c})),s1=>fin(s1.c)); fin(L.slice().sort((x,y)=>cVal(o,y)-cVal(o,x))[0]); });
    if(fx.clawD) q.push(nx=>{ const L=o.hand.filter(Boolean); if(!L.length) return nx(); const fin=c=>{ o.hand.splice(o.hand.indexOf(c),1); o.discard.push(c); lg&&lg(`… ogląda rękę rywala i odrzuca ${nm(c)}.`); nx(); };
      if(hum) return pickOne("Claw of Darkness: którą kartę z ręki rywala odrzucić?",L.map(c=>({c})),s1=>fin(s1.c)); fin(L.slice().sort((x,y)=>cVal(o,y)-cVal(o,x))[0]); });
    if(fx.memLock) q.push(nx=>{ const d=o.act; if(!d||d.dmg>=hpOf(d)||rocky(d)||(d.rest===T-1&&d.restA==="all")) return nx(); const L=atkL(d); if(!L.length) return nx();
      const fin=a=>{ d.rest=T-1; d.restA=a.n; lg&&lg(`… ${nm(d.c)} nie użyje „${esc(a.n)}” w następnej turze.`); nx(); };
      if(hum) return pickOne("Który atak zablokować?",L.map(a=>({f:d,c:Object.assign({},d.c,{n:`${d.c.n}: ${a.n}`}),a,tx:1})),s1=>fin(s1.a)); const b=bestAtk(d,o,p); fin(b?b.a:L[L.length-1]); });
/* @if !cf11 */
    if(fx.healTera) q.push(nx=>{ for(const g of all(p)) if(g.c.tera&&g.dmg>0&&!hLock(p,g)){ lg&&lg(`… ${nm(g.c)} leczy ${g.dmg}.`); g.dmg=0; } nx(); }); /* boty 07 */
    if(fx.healAll) q.push(nx=>{ for(const g of all(p)){ if(g.dmg>0&&!hLock(p,g)){ const h=Math.min(hx(fx.healAll),g.dmg); g.dmg-=h; lg&&lg(`… ${nm(g.c)} leczy ${h}.`); } } nx(); });
/* @else */
    if(fx.healTera) q.push(nx=>{ for(const g of all(p)) if(g.c.tera&&g.dmg>0&&!hLock(p,g)){ lg&&lg(`… ${nm(g.c)} leczy ${g.dmg}.`); g.dmg=0; g.healT=T; } nx(); }); /* boty 07 */
    if(fx.healAll) q.push(nx=>{ for(const g of all(p)){ if(g.dmg>0&&!hLock(p,g)){ const h=Math.min(hx(fx.healAll),g.dmg); g.dmg-=h; if(h>0) g.healT=T; lg&&lg(`… ${nm(g.c)} leczy ${h}.`); } } nx(); });
/* @endif */
    if(fx.selfConf) q.push(nx=>{ if(all(p).includes(f)&&p.act===f){ applyCond(f,["confused"]); lg&&lg(`${nm(f.c)}: ${ST_PL.confused}.`); } nx(); });
    if(fx.matcha) q.push(nx=>{ const M=fx.matcha, k=p.discard.filter(c=>c&&c.c==="P"&&(c.ab||[]).some(x=>x.n===M.ab)).length;
      if(k<M.n){ lg&&lg(`… na kupce ${k} z ${M.n} Pokémonów z ${esc(M.ab)} – bez efektu.`); return nx(); }
      for(const d of all(o)) if(!rocky(d)) d.dmg+=M.c*10; lg&&lg(`… ${M.c} znaczniki obrażeń na każdym Pokémonie rywala.`); nx(); });
    if(fx.reveal) q.push(nx=>{ const h=o.hand.filter(Boolean); lg&&lg(`… ręka rywala (${esc(o.name)}): ${h.map(nm).join(", ")||"pusta"}.`); nx(); }); // seria 16
    if(fx.harv) q.push(nx=>{ for(let ii=0;ii<(fx.harvN||1);ii++){ const c=p.discard.find(x=>x&&(fx.harv==="any"?x.c==="E":x.basicE&&x._etype===fx.harv)); if(c&&all(p).includes(f)){ p.discard.splice(p.discard.indexOf(c),1); f.att.push(c); f.e.push(...provOn(c,f.c)); lg&&lg(`… ${nm(c)} z kupki odrzuconych do ${nm(f.c)}.`); } } nx(); }); /* seria 70 */
/* @if !cf11 */
    if(fx.healB) q.push(nx=>{ let k=0; for(const g of p.bench){ const x=Math.min(g.dmg,hx(fx.healB)); g.dmg-=x; k+=x; } lg&&lg(`… leczy ${k} obrażeń na Ławce.`); nx(); }); /* seria 71 */
/* @else */
    if(fx.healB) q.push(nx=>{ let k=0; for(const g of p.bench){ const x=Math.min(g.dmg,hx(fx.healB)); g.dmg-=x; if(x>0) g.healT=T; k+=x; } lg&&lg(`… leczy ${k} obrażeń na Ławce.`); nx(); }); /* seria 71 */
/* @endif */
    if(fx.recE) q.push(nx=>{ const L=p.discard.filter(c=>c&&c.basicE); const fin=cs=>{ for(const c of cs){ p.discard.splice(p.discard.indexOf(c),1); p.hand.push(c); } lg&&lg(cs.length?`… z kupki odrzuconych na rękę: ${cs.map(nm).join(", ")}.`:"… nic nie wraca na rękę."); nx(); };
      if(!L.length) return fin([]); if(hum) return pick(`${a.n}: weź do ${fx.recE} Energii z kupki odrzuconych`,L.map(c=>({c})),0,Math.min(fx.recE,L.length),sel=>fin(sel.map(x=>x.c))); fin(L.slice().sort((x,y)=>cVal(p,y)-cVal(p,x)).slice(0,fx.recE)); }); /* boty 04 */
    if(fx.deckAtt) q.push(nx=>{ const D=fx.deckAtt, tg=()=>(D.self?(all(p).includes(f)?[f]:[]):D.bench?p.bench:all(p)).filter(Boolean), end=()=>{ shuffleArr(p.deck,r); nx(); }; /* seria 45 */
/* @if fix_trzy */
      const ok=ty=>c=>c&&(D.any?c.c==="E":c.basicE)&&(!ty||c._etype===ty), att=(g,c)=>{ p.deck.splice(p.deck.indexOf(c),1); g.att.push(c); g.e.push(...provOn(c,g.c)); lg&&lg(`… ${nm(c)} do ${nm(g.c)}.`); };
/* @else */
      const ok=ty=>c=>c&&c.basicE&&(!ty||c._etype===ty), att=(g,c)=>{ p.deck.splice(p.deck.indexOf(c),1); g.att.push(c); g.e.push(...provOn(c,g.c)); lg&&lg(`… ${nm(c)} do ${nm(g.c)}.`); };
/* @endif */
      if(!tg().length){ lg&&lg("… brak Pokémonów, do których można dołączyć."); return end(); }
      if(D.each){ for(const g of tg()){ const c=p.deck.find(ok(D.L[0].ty)); if(!c) break; att(g,c); } return end(); } /* seria 61: Overflowing Wishes */
      if(hum){ const cs=[]; const slot=i=>{ if(i>=D.L.length) return step(0); const S1=D.L[i], L=p.deck.filter(ok(S1.ty)); if(!L.length) return slot(i+1);
          pick(`${a.n}: wybierz do ${S1.n} ${S1.ty?S1.ty+" ":""}Energii z talii`,L.map(c=>({c})),0,Math.min(S1.n,L.length),sel=>{ cs.push(...sel.map(x=>x.c)); slot(i+1); }); };
        const step=i=>{ if(i>=cs.length) return end(); const G=tg(); if(G.length===1){ att(G[0],cs[i]); return step(i+1); } pickOne(`${a.n}: do którego Pokémona ${nm(cs[i])}?`,G.map(g=>({f:g,c:g.c})),s1=>{ att(s1.f,cs[i]); step(i+1); }); };
        return slot(0); }
/* @if fix_trzy */
      for(const S1 of D.L){ const L0=p.deck.filter(ok(S1.ty)), L=(D.any?L0.sort((x,y)=>(y.basicE?1:0)-(x.basicE?1:0)):L0).slice(0,S1.n); for(const c of L){ const G=tg().sort((x,y)=>potential(y)-potential(x)); att(G.find(g=>(g.c.t||[]).includes(c._etype))||G[0],c); } }
/* @else */
      for(const S1 of D.L){ const L=p.deck.filter(ok(S1.ty)).slice(0,S1.n); for(const c of L){ const G=tg().sort((x,y)=>potential(y)-potential(x)); att(G.find(g=>(g.c.t||[]).includes(c._etype))||G[0],c); } }
/* @endif */
      end(); });
    if(fx.kwaltz) q.push(nx=>{ let h=0; for(let i=0;i<fx.kwaltz.c;i++) if(flip(a.n)) h++; const k=h*fx.kwaltz.n, L=p.deck.filter(c=>c&&c.basicE);
      const att=(g,c)=>{ p.deck.splice(p.deck.indexOf(c),1); g.att.push(c); g.e.push(...provOn(c,g.c)); lg&&lg(`… ${nm(c)} do ${nm(g.c)}.`); }, end=()=>{ shuffleArr(p.deck,r); nx(); };
      if(!k||!L.length){ lg&&lg("… nic nie dołącza."); return end(); }
      if(hum) return pick(`${a.n}: wybierz do ${k} Energii z talii`,L.map(c=>({c})),0,Math.min(k,L.length),sel=>{ const cs=sel.map(x=>x.c); const step=i=>{ if(i>=cs.length) return end(); pick(`${a.n}: do którego Pokémona ${nm(cs[i])}?`,all(p).map(g=>({f:g,c:g.c})),1,1,s2=>{ att(s2[0].f,cs[i]); step(i+1); }); }; step(0); });
      let n=0; for(const g of all(p).slice().sort((x,y)=>potential(y)-potential(x))){ while(n<k&&attachFrom(p,p.deck,g,null)){ n++; lg&&lg(`… ${nm(g.att[g.att.length-1])} do ${nm(g.c)}.`); } }
      if(n<k&&all(p).includes(f)) for(const c of p.deck.filter(c=>c&&c.basicE).slice(0,k-n)) att(f,c); end(); });
    if(fx.peekD) q.push(nx=>{ const c=p.deck[p.deck.length-1]; if(!c) return nx(); const dis=()=>{ p.deck.pop(); p.discard.push(c); lg&&lg(`… ${nm(c)} z wierzchu talii trafia na kupkę odrzuconych.`); nx(); }; /* seria 49: Brighten and Burn */
      if(hum) return pick(`„${a.n}”: wierzch talii – zaznacz kartę, by ją odrzucić`,[{c}],0,1,sel=>sel.length?dis():nx());
      if(c.c==="E"&&p.hand.some(x=>x&&x.c==="E")||c.sub==="Stadium"&&STAD&&STAD.c.n===c.n) return dis(); nx(); });
    if(fx.toolDisc) q.push(nx=>{ const L=all(o).filter(g=>g.tool&&!rocky(g)); if(!L.length){ lg&&lg("… rywal nie ma Tooli do odrzucenia."); return nx(); } /* seria 48: Cleaning Up */
      const dis=g=>{ o.discard.push(g.tool); lg&&lg(`… ${nm(g.tool)} z ${nm(g.c)} trafia na kupkę odrzuconych.`); g.tool=null; };
      if(hum) return pick(`„${a.n}”: wybierz do ${fx.toolDisc} Tooli rywala do odrzucenia`,L.map(g=>({f:g,c:g.tool})),0,Math.min(fx.toolDisc,L.length),sel=>{ sel.forEach(x=>dis(x.f)); nx(); });
      L.sort((x,y)=>(y===o.act)-(x===o.act)).slice(0,fx.toolDisc).forEach(dis); nx(); });
    if(fx.healBoth) q.push(nx=>{ healBoth(p,fx.healBoth); nx(); }); /* seria 47 */
    if(fx.mvC) q.push(nx=>{ const S1=p.bench.filter(g=>g.dmg>0&&(!fx.mvC.tr||/^Team Rocket's /.test(g.c.n))), T1=fx.mvC.any?all(o):[o.act].filter(Boolean); /* seria 47 */
      if(!S1.length||!T1.length){ lg&&lg("… nie ma czego przenieść."); return nx(); }
      const mv=(g,d)=>{ const k=g.dmg; g.dmg=0; d.dmg+=k; lg&&lg(`… ${k/10} znaczników obrażeń przechodzi z ${nm(g.c)} na ${nm(d.c)}.`); nx(); };
      if(hum) return pickOne(`„${a.n}”: z którego Pokémona z Ławki przenieść znaczniki?`,S1.map(g=>({f:g,c:g.c})),s1=>{ if(T1.length===1) return mv(s1.f,T1[0]); pickOne("Na którego Pokémona rywala?",T1.map(d=>({f:d,c:d.c})),s2=>mv(s1.f,s2.f)); });
      const g=S1.slice().sort((x,y)=>y.dmg-x.dmg)[0], d=T1.slice().sort((x,y)=>((y.dmg+g.dmg>=hpOf(y))*1e4*(y.c._prizes||1)-(x.dmg+g.dmg>=hpOf(x))*1e4*(x.c._prizes||1))||(x===o.act?-1:1))[0]; mv(g,d); });
    if(fx.ctrAny) q.push(nx=>{ const L=all(o); if(!L.length) return nx(); const k=fx.ctrAny, fin=d=>{ d.dmg+=k*10; lg&&lg(`… ${nm(d.c)} dostaje ${k} znaczników obrażeń.`); nx(); }; // seria 32: Chaotic Pain
      if(hum) return pickOne(`„${a.n}”: na którego Pokémona rywala położyć ${k} znaczników?`,L.map(d=>({f:d,c:d.c})),s1=>fin(s1.f));
      const ko=L.filter(d=>hpOf(d)-d.dmg<=k*10).sort((x,y)=>(y.c._prizes||1)-(x.c._prizes||1)||(y===o.act)-(x===o.act))[0]; fin(ko||L.slice().sort((x,y)=>(y.c._prizes||1)-(x.c._prizes||1)||(hpOf(x)-x.dmg)-(hpOf(y)-y.dmg))[0]); });
    if(fx.ghostB) q.push(nx=>{ const L=o.bench.filter(Boolean); if(!L.length) return nx(); if(fx.ghostCond){ const s0=o.act&&stOf(o.act); if(!s0||!(s0.sp||s0.poison||s0.burn)) return nx(); } /* seria 112 */ const fin=d=>{ d.dmg+=fx.ghostB*10; lg&&lg(`… ${nm(d.c)} na Ławce dostaje ${fx.ghostB} znaczniki obrażeń.`); nx(); };
      if(hum) pickOne(`„${a.n}”: na którego Pokémona z Ławki rywala położyć ${fx.ghostB} znaczniki?`,L.map(d=>({f:d,c:d.c})),s1=>fin(s1.f)); else fin(L.slice().sort((x,y)=>(hpOf(x)-x.dmg)-(hpOf(y)-y.dmg)).find(d=>hpOf(d)-d.dmg<=fx.ghostB*10)||L.slice().sort((x,y)=>(y.c.ex?1:0)-(x.c.ex?1:0))[0]); });
    if(fx.eHand) q.push(nx=>{ const d=o.act; if(!d||d.dmg>=hpOf(d)||!d.att.some(x=>x&&x.c==="E")||rocky(d)) return nx(); const L=d.att.filter(x=>x&&x.c==="E");
      const fin=cs=>{ for(const c of cs){ d.att.splice(d.att.indexOf(c),1); o.hand.push(c); } d.e=d.att.flatMap(x=>provOn(x,d.c)); lg&&lg(cs.length?`… ${cs.map(nm).join(", ")} z ${nm(d.c)} wraca na rękę rywala.`:"… Energia zostaje."); nx(); };
      if(hum) pick(`„${a.n}”: które Energie z ${d.c.n} oddać na rękę rywala (do ${fx.eHand})?`,L.map(c=>({c})),0,Math.min(fx.eHand,L.length),sel=>fin(sel.map(x=>x.c))); else fin(L.slice().sort((x,y)=>(!y.basicE)-(!x.basicE)).slice(0,fx.eHand)); }); /* boty 04 */
    if(fx.ascend) q.push(nx=>{ if(!all(p).includes(f)||f.ev===T) return nx(); const opts=p.deck.filter(c=>c&&c.c==="P"&&c.ev===f.c.n);
/* @if cf11 */
      const fin=c=>{ if(c){ p.deck.splice(p.deck.indexOf(c),1); lg&&lg(`… ${nm(f.c)} ewoluuje w ${nm(c)}.`); f.evF=f.c.n; (f.under||(f.under=[])).push(f.c); f.c=c; f.ev=T; lsEnd(f); evoClr(f); evoFx(p,f,"deck"); } else lg&&lg("… nic nie znajduje."); shuffleArr(p.deck,r); nx(); };
/* @else */
      const fin=c=>{ if(c){ p.deck.splice(p.deck.indexOf(c),1); lg&&lg(`… ${nm(f.c)} ewoluuje w ${nm(c)}.`); f.evF=f.c.n; (f.under||(f.under=[])).push(f.c); f.c=c; f.ev=T; lsEnd(f); evoClr(f); evoFx(p,f); } else lg&&lg("… nic nie znajduje."); shuffleArr(p.deck,r); nx(); };
/* @endif */
      if(!opts.length) return fin(null); if(hum) pick("Wybierz ewolucję z talii (do 1)",opts.map(c=>({c})),0,1,sel=>fin(sel[0]&&sel[0].c)); else fin(opts.slice().sort((x,y)=>(y.hp||0)-(x.hp||0))[0]); });
    if(fx.itemS) q.push(nx=>{ const IS=fx.itemS===1?"Item":fx.itemS, opts=p.deck.filter(c=>c&&c.c==="T"&&c.sub===IS); const fin=c=>{ if(c){ p.deck.splice(p.deck.indexOf(c),1); p.hand.push(c); } shuffleArr(p.deck,r); lg&&lg(c?`… bierze ${nm(c)} na rękę.`:"… nic nie bierze."); nx(); };
      if(!opts.length) return fin(null); if(hum) pick(`Wybierz ${IS==="Item"?"Item":"Supportera"} z talii (do 1)`,opts.map(c=>({c})),0,1,sel=>fin(sel[0]&&sel[0].c)); else fin(opts[0]); });
    if(fx.recT) q.push(nx=>{ const opts=p.discard.filter(c=>c&&c.c==="T"); const fin=c=>{ if(c){ p.discard.splice(p.discard.indexOf(c),1); p.hand.push(c); } lg&&lg(c?`… ${nm(c)} z kupki odrzuconych na rękę.`:"… brak Trenera na kupce odrzuconych."); nx(); }; // seria 24: Electromagnetic Sonar
      if(!opts.length) return fin(null); if(hum) pick("Którego Trenera z kupki wziąć na rękę?",opts.map(c=>({c})),1,1,sel=>fin(sel[0].c)); else fin(opts.slice().sort((x,y)=>(y.sub==="Supporter")-(x.sub==="Supporter"))[0]); });
    if(fx.dangle) q.push(nx=>{ const opts=p.discard.filter(c=>c&&c.c==="P"); const fin=cs=>{ for(const c of cs){ p.discard.splice(p.discard.indexOf(c),1); p.hand.push(c); lg&&lg(`… ${nm(c)} z kupki odrzuconych na rękę.`); } nx(); };
      if(!opts.length) return fin([]); const n=Math.min(fx.dangle,opts.length); if(hum) pick(n>1?`Których Pokémonów (do ${n}) z kupki wziąć na rękę?`:"Którego Pokémona z kupki wziąć na rękę?",opts.map(c=>({c})),fx.dangle>1?0:1,n,sel=>fin(sel.map(x=>x.c))); else fin(opts.slice().sort((x,y)=>(y.hp||0)-(x.hp||0)).slice(0,n)); });
    if(fx.yeet&&hum) q.push(nx=>{ if(!p.hand.length) return nx(); pick("Które karty z ręki odrzucić? (dowolnie wiele, można nic)",p.hand.map(c=>({c})),0,p.hand.length,sel=>{ for(const x of sel){ p.hand.splice(p.hand.indexOf(x.c),1); p.discard.push(x.c); } lg&&lg(`… odrzuca z ręki ${sel.length} ${sel.length===1?"kartę":"kart"}.`); nx(); }); });
    if(fx.dshock) q.push(nx=>{ const ls=f.att.filter(x=>x&&x.c==="E"&&provOn(x,f.c).includes("Lightning")); if(ls.length<2||!o.act) return nx();
      const go=()=>{ for(const e of ls.slice(-2)){ f.att.splice(f.att.indexOf(e),1); p.discard.push(e); } f.e=f.att.flatMap(x=>provOn(x,f.c)); applyCond(o.act,["paralyzed"]); lg&&lg(`… odrzuca 2 Energie {L}: ${nm(o.act.c)} sparaliżowany.`); nx(); };
      if(hum) pick("Odrzucić 2 Energie {L} i sparaliżować Aktywnego rywala? (wybierz Energię = tak, nic = nie)",[{c:ls[0]}],0,1,sel=>sel.length?go():nx()); else (o.act.dmg<hpOf(o.act)?go():nx()); });
    if(fx.stomp) q.push(nx=>{ const d=o.act; if(d&&d.dmg<hpOf(d)&&!rocky(d)&&d.c.stage==="Basic"){ d.rest=T-1; d.restA="all"; lg&&lg(`… ${nm(d.c)} nie może atakować w następnej turze.`); } nx(); });
    if(fx.horns) q.push(nx=>{ const d=o.act; if(d&&d.dmg<hpOf(d)&&!rocky(d)&&d.c.stage==="Stage 2"){ const es=eCards(d).slice(-fx.horns); for(const e of es){ d.att.splice(d.att.indexOf(e),1); o.hand.push(e); } d.e=d.att.flatMap(x=>provOn(x,d.c)); if(es.length) lg&&lg(`… ${es.map(nm).join(", ")} z ${nm(d.c)} wraca na rękę rywala.`); } nx(); });
    if(fx.trap) q.push(nx=>{ const d=o.act; if(d&&d.dmg<hpOf(d)&&!rocky(d)){ d.trap={ret:T+1,T:T+2,n:fx.trap}; lg&&lg(`… ${nm(d.c)} nie może się wycofać w następnej turze, a w kolejnej turze atakującego dostanie +${fx.trap} obrażeń.`); } nx(); });
    if(fx.peek) q.push(nx=>{ const c=o.deck[o.deck.length-1]; if(!c) return nx();
      if(hum) return pick(`Wierzch talii rywala: ${c.n}. Potasować jego talię? (wybierz kartę = tak, nic = nie)`,[{c}],0,1,sel=>{ if(sel.length){ shuffleArr(o.deck,r); lg&&lg("… talia rywala potasowana."); } else lg&&lg("… wierzch talii rywala zostaje."); nx(); });
      const sh=c.sub==="Supporter"||c.c==="P"&&(c.ex||c.mega||c.stage!=="Basic"); if(sh) shuffleArr(o.deck,r); lg&&lg(`… ${esc(p.name)} patrzy na wierzch Twojej talii${sh?" i każe ją potasować":""}.`); nx(); });
    if(fx.zip&&hum) q.push(nx=>{ const es=p.hand.filter(c=>c&&c.basicE); if(!es.length) return nx();
      pick("Które Energie podstawowe z ręki przyłączyć? (dowolnie wiele)",es.map(c=>({c})),0,es.length,sel=>{ const go=i=>{ if(i>=sel.length) return nx(); const e=sel[i].c;
        pickOne(`Do którego Pokémona przyłączyć ${e.n}?`,all(p).map(g=>({f:g,c:g.c})),s1=>{ const g=s1.f; p.hand.splice(p.hand.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} do ${nm(g.c)}.`); go(i+1); }); }; go(0); }); });
    if(fx.refill) q.push(nx=>{ const k=Math.max(0,fx.refill-p.hand.filter(Boolean).length); if(k&&p.deck.length>k){ draw(p,k); lg&&lg(`… ${esc(p.name)} dobiera ${k} ${k===1?"kartę":k<5?"karty":"kart"} (do ${fx.refill} na ręce).`); } nx(); });
    if(fx.burst) q.push(nx=>{ const h=p.hand.filter(Boolean); p.discard.push(...h); p.hand.length=0; draw(p,fx.burst); lg&&lg(`… ${esc(p.name)} odrzuca rękę (${h.length}) i dobiera ${fx.burst} kart.`); nx(); });
    if(fx.teaE) q.push(nx=>{ const e=p.discard.find(c=>c&&c.basicE&&/Grass/.test(c.n)); if(e){ p.discard.splice(p.discard.indexOf(e),1); p.hand.push(e); } lg&&lg(e?`… ${nm(e)} z kupki odrzuconych na rękę.`:"… brak Energii {G} na kupce odrzuconych."); nx(); });
    if(fx.aston) q.push(nx=>{ const I=o.hand.map((c,i)=>c?i:-1).filter(i=>i>=0); if(!I.length) return nx(); const c=o.hand.splice(I[Math.floor(r()*I.length)],1)[0]; o.deck.push(c); shuffleArr(o.deck,r); lg&&lg(`… losowa karta z ręki rywala: ${nm(c)} – wraca do talii.`); nx(); });
    if(fx.cwords) q.push(nx=>{ const H0=o.hand.filter(Boolean), k=Math.min(fx.cwords,H0.length); if(!k) return nx();
      const fin=sel=>{ for(const c of sel){ o.hand.splice(o.hand.indexOf(c),1); o.deck.push(c); } shuffleArr(o.deck,r); lg&&lg(`… rywal tasuje do talii ${k} ${k===1?"kartę":"karty"} z ręki.`); nx(); };
      if(o.i===H) return pick(`„${a.n}”: wybierz ${k} ${k===1?"kartę":"karty"} z ręki – wrócą do talii`,H0.map(c=>({c})),k,k,sel=>fin(sel.map(x=>x.c)));
      fin(H0.slice().sort((x,y)=>cVal(o,x)-cVal(o,y)).slice(0,k)); });
    if(fx.mash) q.push(nx=>{ f.mash={T:T+2,n:fx.mash,a:a.n}; lg&&lg(`… w następnej turze „${esc(a.n)}” zada +${fx.mash}.`); nx(); });
    let gDef0=null; if(fx.goad) q.push(nx=>{ gDef0=o.act; nx(); }); /* seria 118 */
    if(fx.pushD) q.push(nx=>{ const d=o.act; if(!d||d.dmg>=hpOf(d)||!o.bench.length) return nx(); clearSt(d); lsEnd(d);
      if(o.i===H) return pickOne("Wybierz nowego Aktywnego Pokémona",o.bench.map(g=>({f:g,c:g.c})),s1=>{ o.bench.splice(o.bench.indexOf(s1.f),1); o.bench.push(d); o.act=s1.f; lg&&lg(`… ${nm(d.c)} schodzi na Ławkę, Twój nowy Aktywny: ${nm(s1.f.c)}.`); nx(); });
      o.act=null; lg&&lg(`… ${nm(d.c)} schodzi na Ławkę.`); promote(o,p); o.bench.push(d); nx(); });
    if(fx.goad) q.push(nx=>{ const d=o.act; if(!d||d===gDef0||d.dmg>=hpOf(d)) return nx(); let x=fx.goad; if((d.c.w||[]).some(w=>(f.c.t||[]).includes(w.type))) x*=2; if((d.c.r||[]).some(w=>(f.c.t||[]).includes(w.type))) x=Math.max(0,x-30); d.dmg+=x; lg&&lg(`… nowy Aktywny ${nm(d.c)} dostaje ${x}.`); if(d.dmg>=hpOf(d)) ko(p,o,d); nx(); }); /* seria 118: Goad 'n' Grab */
    if(fx.tutorN||fx.findP||fx.trav) q.push(nx=>{ const n=fx.tutorN||fx.trav||1, L=p.deck.filter(c=>c&&(!fx.tutorE||c.basicE&&(!fx.tutorT||c._etype===fx.tutorT))&&(!fx.findP||c.c==="P")&&(!fx.trav||c.c==="P"&&(c.t||[]).includes("Grass")||c.sub==="Stadium")); const fin=sel=>{ if(fx.tutorDiff){ const u={}; sel=sel.filter(c=>!u[c._etype]&&(u[c._etype]=1)); } /* seria 49 */ for(const c of sel){ p.deck.splice(p.deck.indexOf(c),1); p.hand.push(c); } shuffleArr(p.deck,r); lg&&lg(sel.length?`… ${esc(p.name)} bierze z talii ${sel.length} ${sel.length===1?"kartę":"karty"}${fx.findP?": "+sel.map(nm).join(", "):""}.`:"… nic nie bierze z talii."); nx(); };
      if(hum&&L.length) return pick(`„${a.n}”: wybierz do ${n} ${n===1?"karty":"kart"} z talii`,L.map(c=>({c})),0,Math.min(n,L.length),sel=>fin(sel.map(x=>x.c)));
      fin(L.slice().sort((x,y)=>cVal(p,y)-cVal(p,x)).filter(fx.tutorDiff?(u=>c=>!u[c._etype]&&(u[c._etype]=1))({}):()=>1).slice(0,n)); });
    if(fx.kissE) q.push(nx=>{ const K=fx.kissE, es=()=>p.deck.filter(c=>c&&c.basicE&&(c.t||[]).includes(K.type)); if(!p.bench.length||!es().length){ shuffleArr(p.deck,r); lg&&lg("… nic nie przyłącza."); return nx(); } // seria 28: Delightful Kiss
      const go=g=>{ const L=es().slice(0,K.n); for(const e of L){ p.deck.splice(p.deck.indexOf(e),1); g.att.push(e); } g.e=g.att.flatMap(x=>provOn(x,g.c)); shuffleArr(p.deck,r); lg&&lg(`… ${L.length} ${L.length===1?"Energia":"Energie"} z talii do ${nm(g.c)}.`); nx(); };
      if(hum) return pick(`„${a.n}”: do którego Pokémona z Ławki przyłączyć Energie?`,p.bench.map(g=>({f:g,c:g.c})),1,1,sel=>go(sel[0].f));
      go(p.bench.slice().sort((x,y)=>potential(y)-potential(x))[0]); });
    if(fx.erase) q.push(nx=>{ let k=fx.erase; const L=p.bench.slice().sort((x,y)=>potential(x)-potential(y)); for(const g of L){ while(k>0){ const e=g.att.slice().reverse().find(x=>x&&x.c==="E"); if(!e) break; g.att.splice(g.att.lastIndexOf(e),1); g.e=g.att.flatMap(x=>provOn(x,g.c)); p.discard.push(e); k--; lg&&lg(`… odrzuca ${nm(e)} z ${nm(g.c)}.`); } } nx(); }); // seria 34: Erasure Ball
    if(fx.trickS) q.push(nx=>{ const A=o.act, E=A?A.att.filter(x=>x&&x.c==="E"):[]; if(!E.length||!o.bench.length) return nx(); /* seria 41: Tricky Steps */
      const mv=(e,g)=>{ A.att.splice(A.att.indexOf(e),1); g.att.push(e); A.e=A.att.flatMap(x=>provOn(x,A.c)); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} przechodzi z ${nm(A.c)} na ${nm(g.c)} (Ławka rywala).`); nx(); };
      if(p.i===H) return pick(`„${a.n}”: przenieść Energię z Aktywnego Pokémona rywala na jego Ławkę? (zaznacz albo pomiń)`,E.map(c=>({c})),0,1,sel=>{ if(!sel.length) return nx(); if(o.bench.length===1) return mv(sel[0].c,o.bench[0]); pickOne("Na którego Pokémona z Ławki rywala?",o.bench.map(g=>({f:g,c:g.c})),s1=>mv(sel[0].c,s1.f)); });
      mv(E.find(x=>!x.basicE)||E[0],o.bench.slice().sort((x,y)=>potential(x)-potential(y))[0]); });
    if(fx.bugOut) q.push(nx=>{ const B=p.deck.splice(0,Math.min(fx.bugOut,p.deck.length)), pk=B.filter(x=>x&&x.c==="P"), rest=B.filter(x=>x&&x.c!=="P"); p.deck.push(...pk); shuffleArr(p.deck,r); p.discard.push(...rest); lg&&lg(`… Spód talii: ${B.length?B.map(nm).join(", "):"brak kart"}. Pokémony wracają do talii${rest.length?`, odrzucone: ${rest.map(nm).join(", ")}`:""}.`); nx(); }); /* seria 114 */
    if(fx.cnfX) q.push(nx=>{ const d=o.act; if(d&&d.st&&d.st.sp==="confused"){ d.st.cnfX=fx.cnfX; lg&&lg(`… ${nm(d.c)}: przy reszce dezorientacji dostanie ${fx.cnfX} zamiast 30.`); } nx(); }); /* seria 115 */
    if(fx.selfScr) q.push(nx=>{ if(f===p.act&&f.dmg<hpOf(f)){ f.scr={T:T+1,n:fx.selfScr}; lg&&lg(`… w następnej turze rywala ${nm(f.c)} dostaje o ${fx.selfScr} więcej obrażeń od ataków.`); } nx(); }); /* seria 115 */
    if(f.spreadH){ delete f.spreadH; q.push(nx=>{ const N=fx.spread/10, got=new Map(); let left=N; /* seria 116 */
      const fin=()=>{ if(got.size) lg&&lg(`… znaczniki na Ławce rywala: ${[...got].map(([d,k])=>`${nm(d.c)} ${k}`).join(", ")}.`); for(const d of o.bench.slice()) if(d.dmg>=hpOf(d)) ko(p,o,d); nx(); };
      const put=(d,k)=>{ d.dmg+=10*k; got.set(d,(got.get(d)||0)+k); left-=k; };
      const step=()=>{ const L=o.bench.filter(d=>d.dmg<hpOf(d)); if(left<=0||!L.length) return fin(); if(L.length===1){ put(L[0],left); return fin(); }
        pickOne(`Rozłóż ${N} znaczników obrażeń na Ławce rywala – znacznik ${N-left+1}/${N}`,L.map(d=>({f:d,c:d.c})),s1=>{ put(s1.f,1); step(); }); };
      step(); }); }
    if(fx.millA||fx.millP) q.push(nx=>{ const n=fx.millA?(p.sup===T&&ANC_SUP.test(p.supN||"")?3:0):(p.sup===T&&p.supN===fx.millP.nm?fx.millP.n:0); /* seria 117 */
      const D=o.deck.splice(Math.max(0,o.deck.length-n),n).reverse(); o.discard.push(...D); if(D.length) lg&&lg(`… z wierzchu talii rywala odrzucone: ${D.map(nm).join(", ")}.`); nx(); });
    if(fx.chill) q.push(nx=>{ const d=o.act; if(d&&d.dmg<hpOf(d)){ o.chill={f:d,c:d.c,T:T+1,n:fx.chill}; lg&&lg(`… na koniec następnej tury rywala ${nm(d.c)} dostanie ${fx.chill/10} znaczników obrażeń, jeśli będzie Aktywny.`); } nx(); }); /* seria 118 */
    if(fx.hydra) q.push(nx=>{ const L=p.hand.filter(c=>c&&c.basicE&&c._etype===fx.hydra.t).slice(0,fx.hydra.n); if(L.length<fx.hydra.n) return nx(); for(const c of L){ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); } lg&&lg(`… odrzuca z ręki ${L.length} ${nm(L[0])}.`); nx(); }); /* seria 119 */
    if(fx.dpress) q.push(nx=>{ const top=p.deck.splice(Math.max(0,p.deck.length-fx.dpress),fx.dpress), F=top.filter(isFutC); p.discard.push(...F); p.deck.push(...top.filter(c=>!F.includes(c))); shuffleArr(p.deck,r); lg&&lg(`… odkryte: ${top.map(nm).join(", ")||"brak"}${F.length?`; odrzucone karty Future: ${F.map(nm).join(", ")}`:""}.`); nx(); }); /* seria 119 */
    if(fx.wkSet) q.push(nx=>{ const d=o.act; if(d&&d.dmg<hpOf(d)){ d.wkSet={t:fx.wkSet,T:T+2}; lg&&lg(`… Słabość ${nm(d.c)} to teraz ${fx.wkSet} (do końca następnej tury atakującego).`); } nx(); }); /* seria 122 */
    if(fx.noAttD) q.push(nx=>{ const d=o.act; if(d&&d.dmg<hpOf(d)){ d.noAtt=T+1; lg&&lg(`… w następnej turze nie można przyłączać Energii z ręki do ${nm(d.c)}.`); } nx(); }); /* seria 122 */
    if(fx.peekPz) q.push(nx=>{ const L=(o.prizes||[]).filter(Boolean); if(L.length){ const c=L[Math.floor(r()*L.length)]; if(p.i===H) lg&&lg(`… podglądasz Nagrodę rywala: ${nm(c)}.`); else lg&&lg("… rywal podgląda 1 z Twoich Nagród."); } nx(); }); /* seria 122 */
    if(fx.slowKo) q.push(nx=>{ if(fx.slowKoE){ const E=f.att.filter(x=>x&&(x.c==="E"||x.basicE)); for(const e of E){ f.att.splice(f.att.indexOf(e),1); p.discard.push(e); } if(E.length) lg&&lg(`… odrzuca całą Energię (${E.length}).`); } const d=o.act; if(d&&d.dmg<hpOf(d)){ o.chill={f:d,c:d.c,T:T+1,ko:1}; lg&&lg(`… na koniec następnej tury rywala ${nm(d.c)} zostanie znokautowany, jeśli będzie Aktywny.`); } nx(); }); /* seria 123 */
    if(fx.frig) q.push(nx=>{ o.frigT=T+1; lg&&lg("… w następnej turze rywala Pokémony z 2 lub mniej Energiami nie mogą atakować."); nx(); }); /* seria 125 */
    if(fx.focE) q.push(nx=>{ f.focE={n:fx.focE.n,d:fx.focE.d,T:T+2}; lg&&lg(`… w następnej turze ${fx.focE.n} ma bazowe obrażenia ${fx.focE.d}.`); nx(); }); /* seria 127 */
    if(fx.noSup) q.push(nx=>{ o.sup=T+1; o.supN=""; lg&&lg(`… w następnej turze ${p.i===H?"rywal nie może":"nie możesz"} zagrywać Supporterów.`); nx(); }); /* seria 127 */
    if(fx.pollen) q.push(nx=>{ if(o.act&&o.act.dmg<hpOf(o.act)){ p.pollen={f:o.act,T:T+2}; lg&&lg(`… jeśli ${nm(o.act.c)} zostanie pokonany w następnej turze, atakujący weźmie 2 nagrody więcej.`); } nx(); }); /* seria 130 */
    if(fx.shatter) q.push(nx=>{ p.shat={f,T}; nx(); }); /* seria 130 */
    if(fx.spinE) q.push(nx=>{ const e=f.att.find(x=>x&&x.c==="E"&&(x.t||[]).includes(fx.spinE.type)); if(e){ f.att.splice(f.att.indexOf(e),1); f.e=f.att.flatMap(x=>provOn(x,f.c)); p.hand.push(e); lg&&lg(`… ${nm(e)} wraca z ${nm(f.c)} na rękę.`); } nx(); }); // seria 30
    if(fx.oShift) q.push(nx=>{ const L=all(o), src=L.filter(d=>d.att.some(e=>e&&e.c==="E")); if(L.length<2||!src.length) return nx(); // seria 31: Slight Shift
      const mv=(d,e,t2)=>{ d.att.splice(d.att.indexOf(e),1); d.e=d.att.flatMap(x=>provOn(x,d.c)); t2.att.push(e); t2.e=t2.att.flatMap(x=>provOn(x,t2.c)); lg&&lg(`… ${nm(e)} przechodzi z ${nm(d.c)} na ${nm(t2.c)}.`); nx(); };
      if(hum){ const E=[]; for(const d of src) for(const e of d.att) if(e&&e.c==="E") E.push({d,e,c:e,f:d}); return pickOne(`„${a.n}”: którą Energię rywala przenieść?`,E,s1=>pickOne("Na którego Pokémona rywala?",L.filter(g=>g!==s1.d).map(g=>({f:g,c:g.c})),s2=>mv(s1.d,s1.e,s2.f))); }
      const d=o.act&&o.act.att.some(e=>e&&e.c==="E")?o.act:src[0], e=d.att.find(x=>x&&x.c==="E"), t2=L.filter(g=>g!==d).sort((x,y)=>(y.c.hp||0)-(x.c.hp||0)).pop(); mv(d,e,t2); });
    if(fx.sendF) q.push(nx=>{ const tg=p.bench.filter(g=>(g.c.t||[]).includes("Grass")), es=p.deck.filter(c=>c&&c.c==="E"); if(!tg.length||!es.length){ shuffleArr(p.deck,r); return nx(); }
      const go=(e,g)=>{ p.deck.splice(p.deck.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); shuffleArr(p.deck,r); lg&&lg(`… ${nm(e)} z talii do ${nm(g.c)}.`); nx(); };
      const un=[...new Map(es.map(c=>[c.n,c])).values()];
      if(hum) return pickOne(`„${a.n}”: którą Energię z talii przyłączyć?`,un.map(c=>({c})),s1=>pickOne("Do którego Pokémona {G} z Ławki?",tg.map(g=>({f:g,c:g.c})),s2=>go(s1.c,s2.f)));
      go(es.find(c=>c.basicE&&(c.t||[]).includes("Grass"))||es[0],tg.slice().sort((x,y)=>potential(y)-potential(x))[0]); });
    if(fx.flute) q.push(nx=>fluteDo(p,o,fx.flute,hum,nx)); /* seria 61: Sableye */
    if(fx.okiP){ const n0=f.att.length; q.push(nx=>{ if(all(p).includes(f)&&f.att.length>n0){ applyCond(f,["poison"]); lg&&lg(`… ${nm(f.c)} jest teraz Zatruty.`); } nx(); }); } /* seria 67 */
    if(fx.nullZ) q.push(nx=>{ for(const d of all(o)){ if(!flip(a.n)) continue; const x=d===o.act?dmgOf(f,Object.assign({},a,{base:fx.nullZ,bonus:0,times:0,cond:""}),d,p,o):fx.nullZ; d.dmg+=x; lg&&lg(`… orzeł: ${x} obrażeń dla ${nm(d.c)}.`); } nx(); }); /* seria 67 */
    if(fx.dColl) q.push(nx=>{ const L=o.bench.filter(d=>d.dmg>0); if(!o.act||!L.length) return nx(); /* seria 67 */
      const go=S=>{ let k=0; for(const d of S){ k+=d.dmg; d.dmg=0; } o.act.dmg+=k; lg&&lg(k?`… ${k/10} znaczników z Ławki rywala przechodzi na ${nm(o.act.c)}.`:"… nic nie przenosi."); nx(); };
      if(hum) return pick(`${a.n}: z których Pokémonów rywala przenieść wszystkie znaczniki na Aktywnego?`,L.map(d=>({f:d,c:d.c})),0,L.length,sel=>go(sel.map(x=>x.f))); go(L); });
    if(fx.chrono) q.push(nx=>{ if(all(p).includes(f)){ const E=f.att.filter(Boolean); f.att=[]; f.e=[]; p.deck.push(...E); shuffleArr(p.deck,r); lg&&lg(`… ${E.length} Energii z ${nm(f.c)} wtasowane do talii.`); } nx(); }); /* seria 64 */
    if(fx.revClk) q.push(nx=>{ const ok=x=>x&&(x.c==="P"||x.basicE), L=p.discard.filter(ok); const go=sel=>{ for(const x of sel){ p.discard.splice(p.discard.indexOf(x),1); p.deck.push(x); } shuffleArr(p.deck,r); lg&&lg(sel.length?`… wtasowane do talii: ${sel.map(x=>nm(x)).join(", ")}.`:"… nic nie wraca do talii."); nx(); }; /* seria 64 */
      if(hum&&L.length) return pick(`${a.n}: które karty wtasować do talii? (do ${fx.revClk})`,L.map(c=>({c})),0,Math.min(fx.revClk,L.length),s=>go(s.map(x=>x.c)));
      go(L.sort((x,y)=>(y.c==="P")-(x.c==="P")).slice(0,fx.revClk)); });
    if(fx.quake) q.push(nx=>{ o.quake=T+1; lg&&lg("… w następnej turze rywal rzuca monetą przy każdym Trenerze z ręki (reszka – karta przepada)."); nx(); }); /* seria 63 */
    if(fx.comeGet) q.push(nx=>{ const L=p.discard.filter(c=>c&&c.c==="P"&&c.n===fx.comeGet.name).slice(0,Math.max(0,Math.min(fx.comeGet.n,benchMax(p)-p.bench.length)));
      for(const c of L){ p.discard.splice(p.discard.indexOf(c),1); p.bench.push(put(p,c)); } lg&&lg(L.length?`… ${L.length}× ${esc(fx.comeGet.name)} z kupki odrzuconych na Ławkę.`:"… nic nie wraca na Ławkę."); nx(); });
    if(fx.noItem) q.push(nx=>{ o.noItem=T+1; lg&&lg(`… w następnej turze ${hum?"rywal nie może":"nie możesz"} zagrywać Itemów.`); nx(); });
    if(fx.noWkN) q.push(nx=>{ f.noWkT=T+1; lg&&lg(`… w następnej turze rywala ${nm(f.c)} nie ma Słabości.`); nx(); }); /* seria 45 */
/* @if fix_karty2 */
    if(fx.bind) q.push(nx=>{ const d=o.act; if(d&&d.dmg<hpOf(d)&&!rocky(d)){ d.trap={ret:T+1,T:-1,n:0}; lg&&lg(`… ${nm(d.c)} nie może się wycofać w następnej turze.`); } nx(); });
/* @else */
    if(fx.bind) q.push(nx=>{ const d=o.act; if(d&&d.dmg<hpOf(d)){ d.trap={ret:T+1,T:-1,n:0}; lg&&lg(`… ${nm(d.c)} nie może się wycofać w następnej turze.`); } nx(); });
/* @endif */
    if(fx.growl) q.push(nx=>{ const d=o.act; if(d&&d.dmg<hpOf(d)&&!rocky(d)){ d.weak={T:T+1,n:fx.growl}; lg&&lg(`… ataki ${nm(d.c)} zadadzą w następnej turze o ${fx.growl} mniej.`); } nx(); });
/* @if fix_karty2 */
    if(fx.critS) q.push(nx=>{ const d=o.act; if(d&&d.dmg>=hpOf(d)&&all(p).includes(f)){ f.shield={a1:1,T:T+1,kind:"all",fxo:1}; lg&&lg(`… ${nm(f.c)} jest chroniony w następnej turze rywala.`); } nx(); }); /* seria 74 */
/* @else */
    if(fx.critS) q.push(nx=>{ const d=o.act; if(d&&d.dmg>=hpOf(d)&&all(p).includes(f)){ f.shield={a1:1,T:T+1,kind:"all"}; lg&&lg(`… ${nm(f.c)} jest chroniony w następnej turze rywala.`); } nx(); }); /* seria 74 */
/* @endif */
    if(fx.eucl) q.push(nx=>{ const L=all(o).filter(d=>d.dmg===fx.eucl&&!rocky(d)); if(!L.length){ lg&&lg("… żaden Pokémon rywala nie ma dokładnie "+fx.eucl/10+" znaczników."); return nx(); } const go=d=>{ d.dmg=Math.max(d.dmg,hpOf(d)); lg&&lg(`… ${nm(d.c)} zostaje pokonany.`); nx(); }; /* seria 75 */
      if(hum&&L.length>1) return pickOne(`${a.n}: którego Pokémona rywala pokonać?`,L.map(d=>({f:d,c:d.c})),s1=>go(s1.f)); go(L.sort((x,y)=>(y.c._prizes||1)-(x.c._prizes||1))[0]); });
    if(fx.amaz) q.push(nx=>{ let k=0; for(const d of all(o)){ const u=d.under||[], pc=u[u.length-1]; if(d.c.stage==="Basic"||!pc||pc.c!=="P"||rocky(d)) continue; o.deck.push(d.c); d.c=u.pop(); d.ev=T; lsEnd(d); k++; lg&&lg(`… ${nm(d.c)} cofa ewolucję.`); } if(k) shuffleArr(o.deck,r); else lg&&lg("… rywal nie ma Pokémonów po ewolucji."); nx(); }); /* seria 75 */
    if(fx.shufO) q.push(nx=>{ const S=fx.shufO; if(S.coin&&!flip(a.n)){ lg&&lg("… reszka – nic się nie dzieje."); return nx(); } /* seria 76 */
      let L=(S.bench?o.bench.slice():all(o).filter(d=>d!==o.act||o.bench.length)).filter(d=>!rocky(d)); if(!hum) L=L.filter(d=>d!==o.act); if(!L.length) return nx();
      const go=X=>{ for(const d of X) shufOut(o,d,hum); promote(o,p); nx(); }, val=d=>d.att.length+(d.c.stage!=="Basic"?2:0)+(d.c.ex||d.c.mega?3:0);
      if(S.keep!=null){ if(L.length<=S.keep) return nx(); if(hum) return pick(`${a.n}: które ${S.keep} Pokémony rywala zostają na Ławce?`,L.map(d=>({f:d,c:d.c})),S.keep,S.keep,sel=>go(L.filter(d=>!sel.some(x=>x.f===d)))); const kp=L.slice().sort((x,y)=>val(x)-val(y)).slice(0,S.keep); return go(L.filter(d=>!kp.includes(d))); }
      const n=Math.min(S.n,L.length); if(hum) return pick(`${a.n}: wybierz Pokémony rywala do wtasowania (${n})`,L.map(d=>({f:d,c:d.c})),n,n,sel=>go(sel.map(x=>x.f))); go(L.sort((x,y)=>val(y)-val(x)).slice(0,n)); });
    if(fx.crush) q.push(nx=>{ const L=o.hand.filter(c=>c&&c.c==="T"&&/Item|Tool/.test(c.sub||"")); for(const c of L){ o.hand.splice(o.hand.indexOf(c),1); o.discard.push(c); } lg&&lg(`… ręka rywala: ${o.hand.length+L.length} kart; odrzucone: ${L.map(c=>nm(c)).join(", ")||"nic"}.`); nx(); }); /* seria 76 */
    if(fx.rebrew) q.push(nx=>{ const E=p.discard.filter(c=>c&&c.basicE&&c._etype===fx.rebrew.ty), k=E.length, A=all(o); if(!k||!A.length){ lg&&lg("… brak Energii na kupce odrzuconych."); return nx(); } /* seria 76 */
      const go=d=>{ d.dmg+=k*fx.rebrew.n; lg&&lg(`… ${k*fx.rebrew.n/10} znaczników na ${nm(d.c)}.`); for(const c of E){ p.discard.splice(p.discard.indexOf(c),1); p.deck.push(c); } shuffleArr(p.deck,r); lg&&lg(`… ${k} Energii wtasowane do talii.`); nx(); };
      if(hum) return pickOne(`${a.n}: na którego Pokémona rywala położyć ${k*fx.rebrew.n/10} znaczników?`,A.map(d=>({f:d,c:d.c})),s1=>go(s1.f));
      const x=k*fx.rebrew.n, kos=A.filter(d=>d.dmg+x>=hpOf(d)).sort((u,v)=>(v.c._prizes||1)-(u.c._prizes||1)); go(kos[0]||o.act||A[0]); });
    if(fx.rotoC) q.push(nx=>{ const L=p.deck.filter(c=>c&&c.c==="P"&&c.stage==="Basic"&&c.n.includes(fx.rotoC)), sp=benchMax(p)-p.bench.length; /* seria 76 */
      const go=X=>{ for(const c of X){ p.deck.splice(p.deck.indexOf(c),1); p.bench.push(put(p,c)); } shuffleArr(p.deck,r); lg&&lg(X.length?`… na Ławkę: ${X.map(c=>nm(c)).join(", ")}.`:"… nic nie trafia na Ławkę."); nx(); };
      if(!L.length||sp<=0){ shuffleArr(p.deck,r); return nx(); } if(hum) return pick(`${a.n}: które Pokémony położyć na Ławce? (do ${Math.min(sp,L.length)})`,L.map(c=>({c})),0,Math.min(sp,L.length),sel=>go(sel.map(x=>x.c))); go(L.slice().sort((x,y)=>cVal(p,y)-cVal(p,x)).slice(0,sp)); }); /* boty 04 */
    if(fx.evoP) q.push(nx=>{ let k=0; for(const b of p.bench){ const e=p.deck.find(x=>x&&x.c==="P"&&x.ev===b.c.n); if(!e) continue; p.deck.splice(p.deck.indexOf(e),1); b.evF=b.c.n; (b.under||(b.under=[])).push(b.c); b.c=e; b.ev=T; lsEnd(b); k++; lg&&lg(`… ${nm(b.c)} ewoluuje z talii.`); } shuffleArr(p.deck,r); if(!k) lg&&lg("… brak ewolucji w talii."); nx(); }); /* seria 78 */
    if(fx.astonish) q.push(nx=>{ const L=o.hand.filter(Boolean); if(!L.length) return nx(); const c=L[Math.floor(r()*L.length)]; o.hand.splice(o.hand.indexOf(c),1); o.deck.push(c); shuffleArr(o.deck,r); lg&&lg(`… losowa karta z ręki rywala: ${nm(c)} – wtasowana do talii.`); nx(); }); /* seria 81 */
    if(fx.colConf) q.push(nx=>{ const ty=new Set(f.att.filter(x=>x&&x.basicE).map(x=>x._etype)), L=p.deck.filter(c=>c&&c.c==="P"&&(fx.chirpT?(c.r||[]).some(x=>x&&x.type===fx.chirpT):(c.t||[]).some(x=>ty.has(x)))), n=Math.min(fx.colConf,L.length); /* seria 81 */
      const go=X=>{ for(const c of X){ p.deck.splice(p.deck.indexOf(c),1); p.hand.push(c); } shuffleArr(p.deck,r); lg&&lg(X.length?`… do ręki: ${X.map(c=>nm(c)).join(", ")}.`:"… nic nie znaleziono."); nx(); };
      if(!n) return go([]); if(hum) return pick(`${a.n}: które Pokémony wziąć do ręki? (do ${n})`,L.map(c=>({c})),0,n,sel=>go(sel.map(x=>x.c))); go(L.slice().sort((x,y)=>cVal(p,y)-cVal(p,x)).slice(0,n)); }); /* boty 04 */
    if(fx.sphene) q.push(nx=>{ const B=c=>c&&c.c.stage==="Basic"&&!rocky(c), ko=d=>{ d.dmg=Math.max(d.dmg,hpOf(d)); lg&&lg(`… ${nm(d.c)} zostaje pokonany.`); }; /* seria 81 */
      if(flip(a.n)){ if(B(o.act)) ko(o.act); else lg&&lg("… Aktywny rywala nie jest Basic."); return nx(); }
      const L=o.bench.filter(B); if(!L.length){ lg&&lg("… brak Basic na Ławce rywala."); return nx(); }
      if(hum) return pickOne(`${a.n}: którego Pokémona Basic z Ławki rywala pokonać?`,L.map(d=>({f:d,c:d.c})),s1=>{ ko(s1.f); nx(); }); ko(L.sort((u,v)=>(v.c._prizes||1)-(u.c._prizes||1)||v.att.length-u.att.length)[0]); nx(); });
    if(fx.tormP) q.push(nx=>{ if(o.act&&o.act.st&&o.act.st.poison) o.act.st.psn=fx.tormP; nx(); }); /* seria 82 */
    if(fx.parT) q.push(nx=>{ if(o.act&&(o.act.c.t||[]).includes(fx.parT)&&!rocky(o.act)){ applyCond(o.act,["paralyzed"]); lg&&lg(`… ${nm(o.act.c)} zostaje sparaliżowany.`); } nx(); }); /* seria 82 */
    if(fx.recSup) q.push(nx=>{ const L=p.discard.filter(c=>c&&c.c==="T"&&c.sub==="Supporter"); const fin=c=>{ if(c){ p.discard.splice(p.discard.indexOf(c),1); p.hand.push(c); } lg&&lg(c?`… ${nm(c)} z kupki odrzuconych na rękę.`:"… brak Supportera na kupce odrzuconych."); nx(); }; /* seria 82 */
      if(!L.length) return fin(null); if(hum) return pickOne(`${a.n}: którego Supportera wziąć?`,L.map(c=>({c})),s1=>fin(s1.c)); fin(L[L.length-1]); });
    if(fx.place1) q.push(nx=>{ const A=all(o).filter(d=>!rocky(d)); if(!A.length) return nx(); const go=d=>{ d.dmg+=fx.place1; lg&&lg(`… ${fx.place1/10} znacznik(i) na ${nm(d.c)}.`); nx(); }; /* seria 83 */
      if(hum) return pickOne(`${a.n}: na którego Pokémona rywala?`,A.map(d=>({f:d,c:d.c})),s1=>go(s1.f)); go(A.find(d=>d.dmg+fx.place1>=hpOf(d))||A.sort((u,v)=>(hpOf(u)-u.dmg)-(hpOf(v)-v.dmg))[0]); });
    if(fx.coinDiscN) q.push(nx=>{ let k=0; for(let i=0;i<fx.coinDiscN;i++) if(flip(a.n)) k++; const d=o.act; if(!d||rocky(d)) return nx(); for(let i=0;i<k;i++){ const e=d.att.filter(x=>x&&x.c==="E").pop(); if(!e) break; d.att.splice(d.att.indexOf(e),1); o.discard.push(e); lg&&lg(`… ${nm(e)} odrzucona z ${nm(d.c)}.`); } d.e=d.att.flatMap(x=>provOn(x,d.c)); nx(); }); /* seria 83 */
    if(fx.handE) q.push(nx=>{ const L=p.hand.filter(c=>c&&c.basicE&&c._etype===fx.handE.ty).slice(0,fx.handE.n); if(L.length<fx.handE.n) return nx(); for(const c of L){ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); } lg&&lg(`… odrzucasz ${L.length} Energii z ręki.`); nx(); }); /* seria 83 */
    if(fx.cursedE) q.push(nx=>{ let k=0; for(const d of all(o)){ const L=d.att.filter(x=>x&&x.c==="E"&&!x.basicE); for(const e of L){ d.att.splice(d.att.indexOf(e),1); o.discard.push(e); k++; } d.e=d.att.flatMap(x=>provOn(x,d.c)); } lg&&lg(`… odrzucono ${k} Energii specjalnych rywala.`); nx(); }); /* seria 83 */
    if(fx.pressSt) q.push(nx=>{ if(STAD){ lg&&lg(`… ${nm(STAD.c)} odrzucony.`); stadOut(STAD); STAD=null; } nx(); }); /* seria 83 */
    if(fx.luckyA) q.push(nx=>{ const E=p.hand.filter(c=>c&&c.basicE), A=all(p); if(!E.length) return nx(); const go=(e,g)=>{ p.hand.splice(p.hand.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} dołączona do ${nm(g.c)}.`); nx(); }; /* seria 83 */
      if(hum) return pickOne(`${a.n}: którą Energię dołączyć?`,E.map(c=>({c})),s1=>pickOne(`${a.n}: do którego Pokémona?`,A.map(g=>({f:g,c:g.c})),s2=>go(s1.c,s2.f))); go(E[0],p.act||A[0]); });
    if(fx.homeC) q.push(nx=>{ if(!p.bench.length) return nx(); if(hum) return pickOne(`${a.n}: którego Pokémona z Ławki wtasować do talii?`,p.bench.map(g=>({f:g,c:g.c})),s1=>{ shufOut(p,s1.f,false); nx(); }); /* seria 83 */
      const g=p.bench.slice().sort((u,v)=>(u.att.length-v.att.length)||((hpOf(v)-v.dmg)-(hpOf(u)-u.dmg)))[0]; if(g.dmg>0||p.bench.length>=benchMax(p)) shufOut(p,g,true); nx(); });
    if(fx.olaw) q.push(nx=>{ const L=fx.knock?[]:o.hand.filter(Boolean); if(L.length){ const c=L[Math.floor(r()*L.length)]; o.hand.splice(o.hand.indexOf(c),1); o.discard.push(c); lg&&lg(`… losowa karta z ręki rywala odrzucona: ${nm(c)}.`); } if(o.deck.length){ const c=o.deck.pop(); o.discard.push(c); lg&&lg(`… wierzchnia karta talii rywala odrzucona: ${nm(c)}.`); } nx(); });
    if(fx.bemuse) q.push(nx=>{ const d=o.act; if(d) applyCond(d,flip(a.n)?["paralyzed","poison"]:["confused"]); nx(); }); /* seria 110 */
    if(fx.devoR) q.push(nx=>{ const d=o.act; if(!d||rocky(d)||!(d.under||[]).length) return nx(); const up=d.c; d.c=d.under.pop(); d.ev=T; lsEnd(d); o.hand.push(up); lg&&lg(`… ${nm(up)} wraca na rękę rywala – teraz ${nm(d.c)}.`); nx(); }); /* seria 83 */
    if(fx.sunnyA) q.push(nx=>{ if(!p.bench.length||p.act!==f) return nx(); const go=g=>{ for(const e of f.att.filter(x=>x&&x.c==="E")) moveE(f,g,e); nx(); }; /* seria 83 */
      if(hum) return pickOne(`${a.n}: na którego Pokémona z Ławki przenieść Energię?`,p.bench.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); go(p.bench.slice().sort((u,v)=>v.att.length-u.att.length||hpOf(v)-hpOf(u))[0]); });
    if(fx.chDeliv) q.push(nx=>{ const h=flip(a.n)&flip(a.n); if(!h||p.bench.length>=benchMax(p)){ lg&&lg("… nic."); return nx(); } const L=p.deck.filter(c=>c&&c.c==="P"&&c.stage==="Basic"); const go=c=>{ if(c){ p.deck.splice(p.deck.indexOf(c),1); p.bench.push(put(p,c)); lg&&lg(`… ${nm(c)} na Ławkę.`); } shuffleArr(p.deck,r); nx(); }; /* seria 83 */
      if(!L.length) return go(null); if(hum) return pickOne(`${a.n}: którego Pokémona położyć na Ławce?`,L.map(c=>({c})),s1=>go(s1.c)); go(L.sort((u,v)=>(v.hp||0)-(u.hp||0))[0]); });
    if(fx.lariat) q.push(nx=>{ f.rest=T; f.restA="all"; nx(); }); /* seria 84 */
    if(fx.restP) q.push(nx=>{ p.restP=T; lg&&lg(`… w następnej turze twoje Pokémony nie mogą atakować.`); nx(); }); /* seria 97 */
    if(fx.nextB) q.push(nx=>{ f.nextB={T,n:fx.nextB}; nx(); }); /* seria 84 */
    if(fx.millC) q.push(nx=>{ let k=0; for(let i=0;i<fx.millC;i++) if(flip(a.n)) k++; const L=o.deck.splice(Math.max(0,o.deck.length-k)); o.discard.push(...L); lg&&lg(`… z wierzchu talii rywala odrzucone: ${L.map(c=>nm(c)).join(", ")||"nic"}.`); nx(); }); /* seria 84 */
    if(fx.mayDraw) q.push(nx=>{ const yes=hum?confirm(`${a.n}: dobrać ${fx.mayDraw} kart?`):p.deck.length>fx.mayDraw+6; if(yes){ draw(p,fx.mayDraw); lg&&lg(`… dobiera ${fx.mayDraw} kart.`); } nx(); }); /* seria 84 */
    if(fx.knockSt) q.push(nx=>{ if(STAD&&(hum?confirm(`${a.n}: odrzucić ${STAD.c.n}?`):STAD.p!==p)){ lg&&lg(`… ${nm(STAD.c)} odrzucony.`); stadOut(STAD); STAD=null; } nx(); }); /* seria 86 */
    if(fx.fireF) q.push(nx=>{ const d=o.act; if(d&&!rocky(d)){ const e=d.att.find(x=>x&&x.c==="E"&&provOn(x,d.c).includes(fx.fireF)); if(e){ d.att.splice(d.att.indexOf(e),1); o.discard.push(e); d.e=d.att.flatMap(x=>provOn(x,d.c)); lg&&lg(`… ${nm(e)} odrzucona z ${nm(d.c)}.`); } } nx(); }); /* seria 86 */
    if(fx.millSelf) q.push(nx=>{ const c=p.deck.pop(); if(c){ p.discard.push(c); lg&&lg(`… z wierzchu talii odrzucona: ${nm(c)}.`); } nx(); }); /* seria 86 */
    if(fx.pullC) q.push(nx=>{ if(!o.bench.length||!o.act||!flip(a.n)) return nx(); const go=g=>{ const old=o.act, i=o.bench.indexOf(g); o.bench[i]=old; o.act=g; clearSt(old); lsEnd(old); lg&&lg(`… ${nm(g.c)} wchodzi na Aktywne miejsce rywala.`); nx(); }; /* seria 86 */
      if(hum) return pickOne(`${a.n}: którego Pokémona rywala ściągnąć?`,o.bench.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); go(o.bench.slice().sort((u,v)=>(hpOf(u)-u.dmg)-(hpOf(v)-v.dmg))[0]); });
    if(fx.furyA) q.push(nx=>{ const e=p.discard.find(c=>c&&c.basicE&&c._etype===fx.furyA.e), A=all(p).filter(g=>(g.c.t||[]).includes(fx.furyA.t)); if(!e||!A.length) return nx(); const go=g=>{ p.discard.splice(p.discard.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} z kupki odrzuconych do ${nm(g.c)}.`); nx(); }; /* seria 86 */
      if(hum) return pickOne(`${a.n}: do którego Pokémona?`,A.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); go(A.includes(p.act)?p.act:A[0]); });
    if(fx.devo1||fx.devoAll) q.push(nx=>{ const L=all(o).filter(d=>(d.under||[]).length&&!rocky(d)); const dv=d=>{ const up=d.c; d.c=d.under.pop(); d.ev=T; lsEnd(d); o.hand.push(up); lg&&lg(`… ${nm(up)} wraca na rękę rywala – teraz ${nm(d.c)}.`); }; /* seria 86 */
      if(!L.length) return nx(); if(fx.devoAll){ L.forEach(dv); return nx(); } if(hum) return pickOne(`${a.n}: którego Pokémona rywala cofnąć?`,L.map(d=>({f:d,c:d.c})),s1=>{ dv(s1.f); nx(); }); dv(L.sort((u,v)=>(v.c._prizes||1)-(u.c._prizes||1)||v.under.length-u.under.length)[0]); nx(); });
    if(fx.trim) q.push(nx=>{ const L=[]; while(o.hand.filter(Boolean).length>fx.trim){ const H2=o.hand.filter(Boolean), c=H2[Math.floor(r()*H2.length)]; o.hand.splice(o.hand.indexOf(c),1); o.discard.push(c); L.push(c); } if(L.length) lg&&lg(`… rywal odrzuca losowo: ${L.map(c=>nm(c)).join(", ")}.`); nx(); }); /* seria 87 */
    if(fx.hbite) q.push(nx=>{ let k=0; while(k<20&&flip(a.n)) k++; const L=[]; for(let i=0;i<k;i++){ const H2=o.hand.filter(Boolean); if(!H2.length) break; const c=H2[Math.floor(r()*H2.length)]; o.hand.splice(o.hand.indexOf(c),1); o.deck.push(c); L.push(c); } if(L.length){ shuffleArr(o.deck,r); lg&&lg(`… do talii rywala wraca: ${L.map(c=>nm(c)).join(", ")}.`); } else lg&&lg("… nic."); nx(); }); /* seria 87 */
    if(fx.stroll||fx.eSrch||fx.stSrch||fx.lcatch) q.push(nx=>{ if(fx.stroll&&!flip(a.n)) return nx(); /* seria 87: szukanie do ręki */
      const ok=c=>c&&(fx.stroll?true:fx.eSrch?c.c==="E":fx.stSrch?c.sub==="Stadium":(c.c==="P"&&(c.t||[]).includes(fx.lcatch.ty))||(c.basicE&&c._etype===fx.lcatch.ty)), L=p.deck.filter(ok), n=Math.min(fx.stroll||fx.stSrch?1:(fx.eSrch||fx.lcatch.n),L.length);
      const go=X=>{ for(const c of X){ p.deck.splice(p.deck.indexOf(c),1); p.hand.push(c); } shuffleArr(p.deck,r); lg&&lg(X.length?(fx.stroll&&!hum?"… 1 karta do ręki.":`… do ręki: ${X.map(c=>nm(c)).join(", ")}.`):"… nic nie znaleziono."); nx(); };
      if(!n) return go([]); if(hum) return pick(`${a.n}: wybierz karty (do ${n})`,L.map(c=>({c})),0,n,sel=>go(sel.map(x=>x.c)));
      const v=c=>c.c==="T"&&c.sub==="Supporter"?5:c.c==="P"?(c.stage!=="Basic"?4:3):c.c==="T"?2:1; go(L.slice().sort((u,w)=>v(w)-v(u)).slice(0,n)); });
    if(fx.axe) q.push(nx=>{ const d=o.act; if(d&&!rocky(d)&&(fx.axe==="B"?d.c.stage==="Basic":d.att.some(x=>x&&x.c==="E"&&!x.basicE))){ d.dmg=Math.max(d.dmg,hpOf(d)); lg&&lg(`… ${nm(d.c)} zostaje pokonany.`); } nx(); }); /* seria 87 */
    if(fx.untilHp) q.push(nx=>{ const d=o.act; if(d&&!rocky(d)){ const k=Math.max(0,hpOf(d)-d.dmg-fx.untilHp); d.dmg+=k; lg&&lg(`… ${k/10} znaczników na ${nm(d.c)}.`); } nx(); }); /* seria 87 */
    if(fx.coinKO) q.push(nx=>{ const d=o.act; if(d&&flip(a.n)&&!rocky(d)){ d.dmg=Math.max(d.dmg,hpOf(d)); lg&&lg(`… ${nm(d.c)} zostaje pokonany.`); } nx(); }); /* seria 87 */
    if(fx.bringD) q.push(nx=>{ const A=all(p).concat(all(o)).filter(g=>g!==f&&!rocky(g)); if(!A.length) return nx(); const rm=g=>hpOf(g)-g.dmg, mn=Math.min(...A.map(rm)), L=A.filter(g=>rm(g)===mn); const go=g=>{ g.dmg=Math.max(g.dmg,hpOf(g)); lg&&lg(`… ${nm(g.c)} zostaje pokonany.`); nx(); }; /* seria 87 */
      if(L.length>1&&hum) return pickOne(`${a.n}: którego Pokémona pokonać?`,L.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); go(L.find(g=>all(o).includes(g))||L[0]); });
    if(fx.sstorm) q.push(nx=>{ for(const g of p.bench.concat(o.bench)) if(g.dmg>0&&!rocky(g)){ g.dmg+=fx.sstorm; lg&&lg(`… ${nm(g.c)}: ${fx.sstorm} obrażeń.`); } nx(); }); /* seria 87 */
    if(fx.lickF) q.push(nx=>{ let k=0; for(let i=0;i<fx.lickF;i++) if(!flip(a.n)) k++; for(let i=0;i<k;i++){ const e=f.att.filter(x=>x&&x.c==="E").pop(); if(!e) break; f.att.splice(f.att.indexOf(e),1); p.discard.push(e); } f.e=f.att.flatMap(x=>provOn(x,f.c)); lg&&lg(`… reszki: ${k} – ${nm(f.c)} odrzuca ${k} Energii.`); nx(); }); /* seria 87 */
    if(fx.healB1) q.push(nx=>{ const L=p.bench.filter(g=>g.dmg>0); if(!L.length) return nx(); const go=g=>{ lg&&lg(`… ${nm(g.c)} wyleczony z ${g.dmg} obrażeń.`); g.dmg=0; nx(); }; /* seria 87 */
      if(hum) return pickOne(`${a.n}: którego Pokémona z Ławki wyleczyć?`,L.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); go(L.sort((u,v)=>v.dmg-u.dmg)[0]); });
    if(fx.mvE1) q.push(nx=>{ const e=f.att.find(x=>x&&x.c==="E"&&provOn(x,f.c).includes(fx.mvE1)); if(!e||!p.bench.length) return nx(); const go=g=>{ moveE(f,g,e); nx(); }; /* seria 87 */
      if(hum) return pickOne(`${a.n}: na którego Pokémona z Ławki?`,p.bench.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); go(p.bench.slice().sort((u,v)=>v.att.length-u.att.length)[0]); });
    if(fx.dEater) q.push(nx=>{ const L=p.hand.filter(c=>c&&c.c==="E"&&(!fx.dEater.ty||c.basicE&&c._etype===fx.dEater.ty)).slice(0,fx.dEater.n); for(const c of L){ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); } if(L.length) lg&&lg(`… odrzuca z ręki: ${L.map(c=>nm(c)).join(", ")}.`); nx(); }); /* seria 88 */
    if(fx.retCh) q.push(nx=>{ const L=p.hand.filter(c=>c&&c.basicE&&c._etype===fx.retCh.ty).slice(0,fx.retCh.n); if(!L.length||(p.act===f&&!p.bench.length)) return nx(); for(const e of L){ p.hand.splice(p.hand.indexOf(e),1); f.att.push(e); } f.e=f.att.flatMap(x=>provOn(x,f.c)); lg&&lg(`… ${L.length} Energii z ręki do ${nm(f.c)}.`); nx(); }); /* seria 88 */
    if(fx.stickD) q.push(nx=>{ const H2=p.hand.filter(Boolean); if(!H2.length) return nx(); const go=c=>{ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); draw(p,fx.stickD); lg&&lg(`… odrzuca ${nm(c)} i dobiera ${fx.stickD} karty.`); nx(); }; /* seria 88 */
      if(hum) return pickOne(`${a.n}: którą kartę odrzucić?`,H2.map(c=>({c})),s1=>go(s1.c)); const v=c=>c.c==="E"?1:c.c==="T"&&c.sub!=="Supporter"?2:3; go(H2.slice().sort((u,w)=>v(u)-v(w))[0]); });
    if(fx.oppDisc) q.push(nx=>{ const H2=o.hand.filter(Boolean); if(!H2.length) return nx(); const n=Math.min(fx.oppDisc+(fx.oppDiscEv&&f.ev===T&&(f.under||[]).some(c=>c.n===fx.oppDiscEv.nm)?fx.oppDiscEv.n:0),H2.length); const go=X=>{ for(const c of X){ o.hand.splice(o.hand.indexOf(c),1); o.discard.push(c); } lg&&lg(`… rywal odrzuca: ${X.map(c=>nm(c)).join(", ")}.`); nx(); }; /* seria 88 */
      if(o.i===H) return pick(`${a.n}: które karty odrzucasz? (${n})`,H2.map(c=>({c})),n,n,sel=>go(sel.map(x=>x.c))); const v=c=>c.c==="E"?1:c.c==="T"&&c.sub!=="Supporter"?2:3; go(H2.slice().sort((u,w)=>v(u)-v(w)).slice(0,n)); });
    if(fx.dozeD) q.push(nx=>{ applyCond(f,["asleep"]); draw(p,fx.dozeD); lg&&lg(`… ${nm(f.c)} zasypia i dobiera ${fx.dozeD} karty.`); nx(); }); /* seria 88 */
    if(fx.bothSl) q.push(nx=>{ for(const d of [f,o.act]) if(d&&!(d===o.act&&rocky(d))) applyCond(d,["asleep"]); lg&&lg("… oba Aktywne Pokémony zasypiają."); nx(); }); /* seria 88 */
/* @if !cf11 */
    if(fx.healBas) q.push(nx=>{ let k=0; for(const g of all(p)) if(g.c.stage==="Basic"&&g.dmg>0){ g.dmg=Math.max(0,g.dmg-hx(fx.healBas)); k++; } lg&&lg(`… leczy ${k} Pokémonów Basic.`); nx(); }); /* seria 88 */
    if(fx.leafB) q.push(nx=>{ const E=p.hand.filter(c=>c&&c.basicE&&c._etype===fx.leafB); if(!E.length||!p.bench.length) return nx(); const go=g=>{ const e=E[0]; p.hand.splice(p.hand.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} do ${nm(g.c)}, leczy ${g.dmg} obrażeń.`); g.dmg=0; nx(); }; /* seria 88 */
/* @else */
    if(fx.healBas) q.push(nx=>{ let k=0; for(const g of all(p)) if(g.c.stage==="Basic"&&g.dmg>0){ const _h=Math.min(g.dmg,hx(fx.healBas)); g.dmg-=_h; if(_h>0) g.healT=T; k++; } lg&&lg(`… leczy ${k} Pokémonów Basic.`); nx(); }); /* seria 88 */
    if(fx.leafB) q.push(nx=>{ const E=p.hand.filter(c=>c&&c.basicE&&c._etype===fx.leafB); if(!E.length||!p.bench.length) return nx(); const go=g=>{ const e=E[0]; p.hand.splice(p.hand.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} do ${nm(g.c)}, leczy ${g.dmg} obrażeń.`); if(g.dmg>0) g.healT=T; g.dmg=0; nx(); }; /* seria 88 */
/* @endif */
      if(hum) return pickOne(`${a.n}: do którego Pokémona z Ławki?`,p.bench.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); go(p.bench.slice().sort((u,v)=>v.dmg-u.dmg)[0]); });
    if(fx.discTy) q.push(nx=>{ const L=[]; for(const ty of fx.discTy){ const e=f.att.find(x=>x&&x.c==="E"&&!L.includes(x)&&provOn(x,f.c).includes(ty)); if(e) L.push(e); } for(const e of L){ f.att.splice(f.att.indexOf(e),1); p.discard.push(e); } f.e=f.att.flatMap(x=>provOn(x,f.c)); lg&&lg(`… ${nm(f.c)} odrzuca ${L.length} Energii.`); nx(); }); /* seria 88 */
    if(fx.hyperW) q.push(nx=>{ let k=0; while(k<20&&flip(a.n)) k++; const d=o.act; let n=0; if(d&&!rocky(d)) for(let i=0;i<k;i++){ const e=d.att.filter(x=>x&&x.c==="E").pop(); if(!e) break; d.att.splice(d.att.indexOf(e),1); o.discard.push(e); n++; } if(d) d.e=d.att.flatMap(x=>provOn(x,d.c)); lg&&lg(`… orły: ${k}, odrzucone Energie rywala: ${n}.`); nx(); }); /* seria 88 */
    if(fx.gnawT) q.push(nx=>{ const c=all(p).filter(g=>g.c.n===fx.gnawT.nm||g.c.n.startsWith(fx.gnawT.nm+" ")).length; let k=0; for(let i=0;i<c;i++) if(flip(a.n)) k++; const L=o.deck.splice(Math.max(0,o.deck.length-k*fx.gnawT.n)); o.discard.push(...L); lg&&lg(`… orły: ${k}, z talii rywala odrzucone ${L.length} kart.`); nx(); }); /* seria 88 */
    if(fx.refAxe) q.push(nx=>{ if(f.tool){ lg&&lg(`… ${nm(f.tool)} odrzucone.`); p.discard.push(f.tool); f.tool=null; } nx(); }); /* seria 89 */
    if(fx.splashP) q.push(nx=>{ const L=p.deck.splice(Math.max(0,p.deck.length-fx.splashP.n)); p.discard.push(...L); lg&&lg(`… odrzuca z talii: ${L.map(c=>nm(c)).join(", ")||"nic"}.`); nx(); }); /* seria 89 */
    if(fx.corrL) q.push(nx=>{ let k=0; for(const d of all(o)){ if(d.tool){ o.discard.push(d.tool); d.tool=null; k++; } const L=d.att.filter(x=>x&&x.c==="E"&&!x.basicE); for(const e of L){ d.att.splice(d.att.indexOf(e),1); o.discard.push(e); k++; } d.e=d.att.flatMap(x=>provOn(x,d.c)); } lg&&lg(`… odrzucono ${k} Narzędzi i Energii specjalnych rywala.`); nx(); }); /* seria 89 */
    if(fx.soothM) q.push(nx=>{ const L=p.bench.filter(g=>g.dmg>0&&(fx.soothM.anc?LAB_ANC.test(g.c.n):(g.c.t||[]).includes(fx.soothM.ty))); if(!L.length) return nx(); const go=g=>{ const h=Math.min(g.dmg,hx(fx.soothM.n)); g.dmg-=h; lg&&lg(`… ${nm(g.c)} wyleczony z ${h}.`); nx(); }; /* seria 89 */
      if(hum) return pickOne(`${a.n}: którego Pokémona wyleczyć?`,L.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); go(L.sort((u,v)=>v.dmg-u.dmg)[0]); });
    if(fx.srch) q.push(nx=>{ const k=fx.srch.k, ok=c=>c&&(k==="energy"?c.c==="E":k==="ty"?c.c==="P"&&(c.t||[]).includes(fx.srch.ty):k==="any"?true:k==="tool"?c.sub==="Tool":k==="misty"?c.c==="P"&&/^Misty's /.test(c.n):(c.n===fx.srch.nm||c.sub===fx.srch.nm)), L=p.deck.filter(ok), n=Math.min(fx.srch.n<0?p.bench.length:fx.srch.n,L.length); /* seria 89 */
      const go=X=>{ for(const c of X){ p.deck.splice(p.deck.indexOf(c),1); p.hand.push(c); } shuffleArr(p.deck,r); lg&&lg(X.length?`… do ręki: ${X.map(c=>nm(c)).join(", ")}.`:"… nic nie znaleziono."); nx(); };
      if(!n) return go([]); if(hum) return pick(`${a.n}: wybierz karty (do ${n})`,L.map(c=>({c})),0,n,sel=>go(sel.map(x=>x.c))); const v=c=>c.c==="T"&&c.sub==="Supporter"?5:c.c==="P"?(c.stage!=="Basic"?4:3):c.c==="T"?2:1; go((k==="any"?L.slice().sort((u,w)=>v(w)-v(u)):L).slice(0,k==="name"?Math.min(n,2):n)); });
    if(fx.fullH) q.push(nx=>{ const E=p.hand.filter(c=>c&&c.basicE&&c._etype===fx.fullH.ty).slice(0,fx.fullH.n); let i=0; /* seria 89 */
      const step=()=>{ if(i>=E.length) return nx(); const e=E[i++]; const put1=g=>{ p.hand.splice(p.hand.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} do ${nm(g.c)}.`); step(); };
        if(hum) return pickOne(`${a.n}: do którego Pokémona ${nm(e)}?`,all(p).map(g=>({f:g,c:g.c})),s1=>put1(s1.f)); put1(p.act||all(p)[0]); }; step(); });
    if(fx.exAll) q.push(nx=>{ for(const d of all(o)) if((d.c.ex||d.c.mega)&&!rocky(d)){ d.dmg+=fx.exAll; lg&&lg(`… ${nm(d.c)}: ${fx.exAll} obrażeń.`); } nx(); }); /* seria 89 */
    if(fx.milkB) q.push(nx=>{ const h=flip(a.n)&flip(a.n); const L=all(p).filter(g=>g.dmg>0); if(!h||!L.length){ lg&&lg("… nic."); return nx(); } const go=g=>{ lg&&lg(`… ${nm(g.c)} wyleczony z ${g.dmg}.`); g.dmg=0; nx(); }; /* seria 89 */
      if(hum) return pickOne(`${a.n}: którego Pokémona wyleczyć?`,L.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); go(L.sort((u,v)=>v.dmg-u.dmg)[0]); });
    if(fx.mischH) q.push(nx=>{ const A=all(o).filter(d=>!rocky(d)); const n=Math.min(fx.mischH.k,A.length); if(!n) return nx(); const go=X=>{ for(const d of X){ d.dmg+=fx.mischH.n; lg&&lg(`… ${fx.mischH.n/10} znaczniki na ${nm(d.c)}.`); } nx(); }; /* seria 89 */
      if(hum) return pick(`${a.n}: wybierz ${n} Pokémony rywala`,A.map(d=>({f:d,c:d.c})),n,n,sel=>go(sel.map(x=>x.f))); const rem=d=>hpOf(d)-d.dmg; go(A.slice().sort((u,v)=>((rem(u)<=fx.mischH.n?0:1)-(rem(v)<=fx.mischH.n?0:1))||rem(u)-rem(v)).slice(0,n)); });
    if(fx.peakA) q.push(nx=>{ const T2=all(p).filter(g=>fx.peakA.re.test(g.c.n)), L=p.deck.filter(c=>c&&c.basicE).slice(0,fx.peakA.n); if(!T2.length||!L.length){ shuffleArr(p.deck,r); return nx(); } let i=0; /* seria 89 */
      const step=()=>{ if(i>=L.length){ shuffleArr(p.deck,r); return nx(); } const e=L[i++]; const put1=g=>{ p.deck.splice(p.deck.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} z talii do ${nm(g.c)}.`); step(); };
        if(hum) return pickOne(`${a.n}: do którego Pokémona ${nm(e)}?`,T2.map(g=>({f:g,c:g.c})),s1=>put1(s1.f)); put1(T2.includes(p.act)?p.act:T2[0]); }; step(); });
    if(fx.selSn) q.push(nx=>{ const L=p.deck.splice(Math.max(0,p.deck.length-fx.selSn)); if(!L.length) return nx(); const go=c=>{ for(const x of L) if(x!==c) p.discard.push(x); p.hand.push(c); lg&&lg(`… ${nm(c)} na rękę, reszta odrzucona.`); nx(); }; /* seria 89 */
      if(hum) return pickOne(`${a.n}: którą kartę wziąć na rękę?`,L.map(c=>({c})),s1=>go(s1.c)); const v=c=>c.c==="T"&&c.sub==="Supporter"?5:c.c==="P"?(c.stage!=="Basic"?4:3):c.c==="T"?2:1; go(L.slice().sort((u,w)=>v(w)-v(u))[0]); });
    if(fx.mimic) q.push(nx=>{ const H2=p.hand.filter(Boolean); for(const c of H2){ p.hand.splice(p.hand.indexOf(c),1); p.deck.push(c); } shuffleArr(p.deck,r); const n=o.hand.filter(Boolean).length; draw(p,n); lg&&lg(`… tasuje rękę do talii i dobiera ${n} kart.`); nx(); }); /* seria 89 */
    if(fx.mudS) q.push(nx=>{ let k=0; for(const g of p.bench){ const e=p.discard.find(c=>c&&c.basicE&&c._etype===fx.mudS); if(!e) break; p.discard.splice(p.discard.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); k++; } lg&&lg(`… ${k} Energii z odrzuconych na Ławkę.`); nx(); }); /* seria 89 */
/* @if !cf11 */
    if(fx.restH) q.push(nx=>{ applyCond(f,["asleep"]); const h=Math.min(f.dmg,hx(fx.restH)); f.dmg-=h; lg&&lg(`… ${nm(f.c)} zasypia i leczy ${h}.`); nx(); }); /* seria 89 */
/* @else */
    if(fx.restH) q.push(nx=>{ applyCond(f,["asleep"]); const h=Math.min(f.dmg,hx(fx.restH)); f.dmg-=h; if(h>0) f.healT=T; lg&&lg(`… ${nm(f.c)} zasypia i leczy ${h}.`); nx(); }); /* seria 89 */
/* @endif */
    if(fx.bindC||fx.noAtkC) q.push(nx=>{ const d=o.act; if(!flip(a.n)||!d||d.dmg>=hpOf(d)||rocky(d)) return nx(); if(fx.bindC){ d.trap={ret:T+1,T:-1,n:0}; lg&&lg(`… ${nm(d.c)} nie może się wycofać w następnej turze.`); } else { d.rest=T-1; d.restA="all"; lg&&lg(`… ${nm(d.c)} nie może atakować w następnej turze.`); } nx(); }); /* seria 89 */
    if(fx.snowC) q.push(nx=>{ for(const d of all(o)) if(d.dmg>0&&!rocky(d)){ d.dmg*=2; lg&&lg(`… ${nm(d.c)}: teraz ${d.dmg/10} znaczników.`); } nx(); }); /* seria 89 */
    if(fx.aquaW) q.push(nx=>{ const d=o.act; if(!d||rocky(d)) return nx(); const L=d.att.filter(x=>x&&x.c==="E"); if(!L.length) return nx(); const go=e=>{ if(e){ d.att.splice(d.att.indexOf(e),1); o.hand.push(e); d.e=d.att.flatMap(x=>provOn(x,d.c)); lg&&lg(`… ${nm(e)} wraca na rękę rywala.`); } nx(); }; /* seria 89 */
      if(hum){ if(!confirm(`${a.n}: zwrócić Energię rywala na jego rękę?`)) return nx(); return pickOne(`${a.n}: którą Energię?`,L.map(c=>({c})),s1=>go(s1.c)); } go(L.find(x=>!x.basicE)||L[0]); });
    if(fx.crackC) q.push(nx=>{ let k=0; for(let i=0;i<fx.crackC.n;i++) if(flip(a.n)) k++; const L=p.discard.filter(c=>c&&c.basicE&&(fx.crackC.ty==='*'||c._etype===fx.crackC.ty)).slice(0,k); if(!L.length||!p.bench.length){ lg&&lg(`… orły: ${k}.`); return nx(); } let i=0; /* seria 89 */
      const step=()=>{ if(i>=L.length) return nx(); const e=L[i++]; const put1=g=>{ p.discard.splice(p.discard.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} z odrzuconych do ${nm(g.c)}.`); step(); };
        if(hum) return pickOne(`${a.n}: do którego Pokémona ${nm(e)}?`,p.bench.map(g=>({f:g,c:g.c})),s1=>put1(s1.f)); put1(p.bench.slice().sort((u,v)=>v.att.length-u.att.length)[0]); }; step(); });
    if(fx.selfPer) q.push(nx=>{ const k=fx.selfPer*Math.floor(f.dmg/10); if(k){ f.dmg+=k; lg&&lg(`… ${nm(f.c)} zadaje sobie ${k} obrażeń.`); } nx(); }); /* seria 89 */
    if(fx.bariteJ) q.push(nx=>{ for(const d of o.bench) if(!rocky(d)){ const k=Math.max(0,hpOf(d)-d.dmg-fx.bariteJ); d.dmg+=k; if(k) lg&&lg(`… ${k/10} znaczników na ${nm(d.c)}.`); } nx(); }); /* seria 89 */
    if(fx.trickP) q.push(nx=>{ const top=p.deck.slice(-fx.trickP), L=top.filter(c=>c&&c.c==="P"&&c.stage==="Basic"), sp=benchMax(p)-p.bench.length; /* seria 89 */
      const go=X=>{ for(const c of X){ p.deck.splice(p.deck.indexOf(c),1); p.bench.push(put(p,c)); } shuffleArr(p.deck,r); lg&&lg(X.length?`… na Ławkę: ${X.map(c=>nm(c)).join(", ")}.`:"… nic."); nx(); };
      if(!L.length||sp<=0) return go([]); if(hum) return pick(`${a.n}: wybierz Pokémony na Ławkę (do ${Math.min(sp,L.length)})`,L.map(c=>({c})),0,Math.min(sp,L.length),sel=>go(sel.map(x=>x.c))); go(L.slice().sort((x,y)=>cVal(p,y)-cVal(p,x)).slice(0,sp)); }); /* boty 04 */
    if(fx.drench) q.push(nx=>{ const L=p.deck.splice(Math.max(0,p.deck.length-fx.drench.n)); p.discard.push(...L); lg&&lg(`… odrzuca z talii: ${L.map(c=>nm(c)).join(", ")||"nic"}.`); nx(); }); /* seria 90 */
    if(fx.tropV) q.push(nx=>{ applyCond(f,["asleep"]); const k=Math.max(0,fx.tropV-p.hand.filter(Boolean).length); draw(p,k); lg&&lg(`… ${nm(f.c)} zasypia i dobiera ${k} kart.`); nx(); }); /* seria 90 */
    if(fx.chDash) q.push(nx=>{ let k=0; while(k<20&&flip(a.n)) k++; const L=p.deck.filter(c=>c&&c.basicE&&(fx.chDash==='*'||c._etype===fx.chDash)).slice(0,k); for(const e of L){ p.deck.splice(p.deck.indexOf(e),1); f.att.push(e); } f.e=f.att.flatMap(x=>provOn(x,f.c)); shuffleArr(p.deck,r); lg&&lg(`… orły: ${k}, dołączone Energie: ${L.length}.`); nx(); }); /* seria 90 */
    if(fx.benchNm) q.push(nx=>{ const c=p.bench.length<benchMax(p)&&p.deck.find(c=>c&&c.c==="P"&&c.stage==="Basic"&&c.n===fx.benchNm); if(c){ p.deck.splice(p.deck.indexOf(c),1); p.bench.push(put(p,c)); lg&&lg(`… ${nm(c)} na Ławkę.`); } else lg&&lg("… nic."); shuffleArr(p.deck,r); nx(); }); /* seria 90 */
    if(fx.botDraw) q.push(nx=>{ const L=p.deck.splice(0,Math.min(fx.botDraw,p.deck.length)); p.hand.push(...L); lg&&lg(`… dobiera ${L.length} kart(y) ze spodu talii.`); nx(); }); /* seria 90 */
    if(fx.collB) q.push(nx=>{ for(const d of all(p).concat(all(o))) if(d!==f&&d.dmg>0&&!rocky(d)){ d.dmg+=fx.collB; lg&&lg(`… ${nm(d.c)}: ${fx.collB} obrażeń.`); } nx(); }); /* seria 90 */
    if(fx.nitp) q.push(nx=>{ const H2=o.hand.filter(Boolean); for(const c of H2){ o.hand.splice(o.hand.indexOf(c),1); o.deck.push(c); } shuffleArr(o.deck,r); draw(o,fx.nitp); lg&&lg(`… rywal tasuje rękę (${H2.length}) do talii i dobiera ${fx.nitp} karty.`); nx(); }); /* seria 90 */
    if(fx.chewO) q.push(nx=>{ let k=0; for(let i=0;i<fx.chewO;i++) if(flip(a.n)) k++; const L=[]; for(let i=0;i<k;i++){ const H2=o.hand.filter(Boolean); if(!H2.length) break; const c=H2[Math.floor(r()*H2.length)]; o.hand.splice(o.hand.indexOf(c),1); o.discard.push(c); L.push(c); } lg&&lg(`… orły: ${k}, rywal odrzuca: ${L.map(c=>nm(c)).join(", ")||"nic"}.`); nx(); }); /* seria 90 */
/* @if !cf11 */
    if(fx.roost) q.push(nx=>{ const h=Math.min(f.dmg,hx(fx.roost)); f.dmg-=h; f.trap={ret:T+2,T:-1,n:0}; lg&&lg(`… ${nm(f.c)} leczy ${h}; w następnej turze nie może się wycofać.`); nx(); }); /* seria 90 */
/* @else */
    if(fx.roost) q.push(nx=>{ const h=Math.min(f.dmg,hx(fx.roost)); f.dmg-=h; if(h>0) f.healT=T; f.trap={ret:T+2,T:-1,n:0}; lg&&lg(`… ${nm(f.c)} leczy ${h}; w następnej turze nie może się wycofać.`); nx(); }); /* seria 90 */
/* @endif */
    if(fx.selfTT) q.push(nx=>{ const h1=flip(a.n), h2=flip(a.n); if(!h1&&!h2){ f.dmg+=fx.selfTT; lg&&lg(`… ${nm(f.c)} zadaje sobie ${fx.selfTT} obrażeń.`); } nx(); }); /* seria 91 */
    if(fx.undS){ q.push(nx=>{ const k0=f._undK||0; f.dmg+=10*k0; lg&&lg(`… ${k0} znaczników na ${nm(f.c)}.`); nx(); }); } /* seria 91 */
    if(fx.selfSl) q.push(nx=>{ applyCond(f,["asleep"]); lg&&lg(`… ${nm(f.c)} zasypia.`); nx(); }); /* seria 91 */
/* @if !cf11 */
    if(fx.food) q.push(nx=>{ const E=p.hand.filter(c=>c&&c.c==="E"); if(!E.length) return nx(); const go=e=>{ p.hand.splice(p.hand.indexOf(e),1); f.att.push(e); f.e=f.att.flatMap(x=>provOn(x,f.c)); const h=Math.min(f.dmg,hx(fx.food)); f.dmg-=h; lg&&lg(`… ${nm(e)} do ${nm(f.c)}, leczy ${h}.`); nx(); }; /* seria 91 */
/* @else */
    if(fx.food) q.push(nx=>{ const E=p.hand.filter(c=>c&&c.c==="E"); if(!E.length) return nx(); const go=e=>{ p.hand.splice(p.hand.indexOf(e),1); f.att.push(e); f.e=f.att.flatMap(x=>provOn(x,f.c)); const h=Math.min(f.dmg,hx(fx.food)); f.dmg-=h; if(h>0) f.healT=T; lg&&lg(`… ${nm(e)} do ${nm(f.c)}, leczy ${h}.`); nx(); }; /* seria 91 */
/* @endif */
      if(hum&&E.length>1) return pickOne(`${a.n}: którą Energię dołączyć?`,E.map(c=>({c})),s1=>go(s1.c)); go(E.find(c=>c.basicE)||E[0]); });
    if(fx.odorS) q.push(nx=>{ let k=0; for(let i=0;i<fx.odorS;i++) if(flip(a.n)) k++; const L=p.discard.filter(Boolean), n=Math.min(k,L.length); if(!n){ lg&&lg(`… orły: ${k}.`); return nx(); } const go=X=>{ for(const c of X){ p.discard.splice(p.discard.indexOf(c),1); p.hand.push(c); } lg&&lg(`… na rękę: ${X.map(c=>nm(c)).join(", ")}.`); nx(); }; /* seria 91 */
      if(hum) return pick(`${a.n}: wybierz karty (do ${n})`,L.map(c=>({c})),0,n,sel=>go(sel.map(x=>x.c))); const v=c=>c.c==="T"&&c.sub==="Supporter"?5:c.c==="P"?(c.stage!=="Basic"?4:3):c.c==="T"?2:1; go(L.slice().sort((u,w)=>v(w)-v(u)).slice(0,n)); });
    if(fx.fruityA) q.push(nx=>{ const top=p.deck.slice(-fx.fruityA), L=top.filter(c=>c&&c.c==="P"); const go=X=>{ for(const c of X){ p.deck.splice(p.deck.indexOf(c),1); p.hand.push(c); } shuffleArr(p.deck,r); lg&&lg(X.length?`… na rękę: ${X.map(c=>nm(c)).join(", ")}.`:"… nic."); nx(); }; /* seria 91 */
      if(!L.length) return go([]); if(hum) return pick(`${a.n}: które Pokémony wziąć na rękę?`,L.map(c=>({c})),0,L.length,sel=>go(sel.map(x=>x.c))); go(L); });
    if(fx.happyR) q.push(nx=>{ if(!p.bench.length) return nx(); const go=g=>{ p.bench.splice(p.bench.indexOf(g),1); p.hand.push(...(g.under||[]),g.c,...g.att.filter(Boolean)); if(g.tool) p.hand.push(g.tool); lg&&lg(`… ${nm(g.c)} wraca na rękę.`); nx(); }; /* seria 91 */
      if(hum) return pickOne(`${a.n}: którego Pokémona z Ławki zabrać na rękę?`,p.bench.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); const g=p.bench.slice().sort((u,v)=>v.dmg-u.dmg)[0]; if(g.dmg>0) return go(g); nx(); });
    if(fx.relB) q.push(nx=>{ let k=0; while(k<20&&flip(a.n)) k++; const L=o.deck.splice(Math.max(0,o.deck.length-k)); o.discard.push(...L); lg&&lg(`… orły: ${k}, z talii rywala odrzucone ${L.length} kart.`); nx(); }); /* seria 91 */
    if(fx.triK) q.push(nx=>{ const h=flip(a.n)&flip(a.n)&flip(a.n); const A=all(o).filter(d=>!rocky(d)); if(!h||!A.length){ lg&&lg("… nic."); return nx(); } const go=d=>{ d.dmg=Math.max(d.dmg,hpOf(d)); lg&&lg(`… ${nm(d.c)} zostaje pokonany.`); nx(); }; /* seria 91 */
      if(hum) return pickOne(`${a.n}: którego Pokémona rywala pokonać?`,A.map(d=>({f:d,c:d.c})),s1=>go(s1.f)); go(A.slice().sort((u,v)=>((v.c.ex||v.c.mega)?2:1)-((u.c.ex||u.c.mega)?2:1)||hpOf(v)-hpOf(u))[0]); });
    if(fx.cntAll) q.push(nx=>{ for(const d of all(o)) if(!rocky(d)) d.dmg+=fx.cntAll; lg&&lg(`… ${fx.cntAll/10} znaczniki na każdym Pokémonie rywala.`); nx(); }); /* seria 91 */
    if(fx.backF) q.push(nx=>{ const L=f.att.filter(x=>x&&x.c==="E"&&provOn(x,f.c).includes(fx.backF.ty)).slice(0,fx.backF.n); for(const e of L){ f.att.splice(f.att.indexOf(e),1); p.hand.push(e); } f.e=f.att.flatMap(x=>provOn(x,f.c)); lg&&lg(`… ${L.length} Energii wraca na rękę.`); nx(); }); /* seria 91 */
    if(fx.scoopW) q.push(nx=>{ const L=p.discard.filter(c=>c&&c.basicE&&c._etype===fx.scoopW.ty).slice(0,fx.scoopW.n); for(const c of L){ p.discard.splice(p.discard.indexOf(c),1); p.deck.push(c); } shuffleArr(p.deck,r); lg&&lg(`… ${L.length} Energii wtasowane do talii.`); nx(); }); /* seria 91 */
    if(fx.soulD) q.push(nx=>{ for(const d of all(o)) if(!rocky(d)&&hpOf(d)-d.dmg<=fx.soulD){ d.dmg=Math.max(d.dmg,hpOf(d)); lg&&lg(`… ${nm(d.c)} zostaje pokonany.`); } nx(); }); /* seria 92 */
    if(fx.hail) q.push(nx=>{ for(const d of o.bench) if(!rocky(d)){ d.dmg+=fx.hail; lg&&lg(`… ${nm(d.c)}: ${fx.hail} obrażeń.`); } nx(); }); /* seria 92 */
    if(fx.tongue) q.push(nx=>{ const L=o.hand.filter(c=>c&&c.c==="P"&&c.stage==="Basic"), n=Math.min(fx.tongue,L.length,benchMax(o)-o.bench.length); lg&&lg(`… rywal pokazuje rękę (${o.hand.filter(Boolean).length} kart).`); /* seria 92 */
      const go=X=>{ for(const c of X){ o.hand.splice(o.hand.indexOf(c),1); o.bench.push(put(o,c)); } lg&&lg(`… na Ławkę rywala: ${X.map(c=>nm(c)).join(", ")||"nic"}.`); nx(); };
      if(n<=0) return go([]); if(hum) return pick(`${a.n}: które Basic na Ławkę rywala? (do ${n})`,L.map(c=>({c})),0,n,sel=>go(sel.map(x=>x.c))); go(L.slice().sort((u,w)=>(+u.hp||0)-(+w.hp||0)).slice(0,n)); });
    if(fx.invF) q.push(nx=>{ const L=p.deck.filter(c=>c&&c.c==="P"&&c.stage==="Basic"&&c.n.startsWith(fx.invF)), n=Math.min(L.length,benchMax(p)-p.bench.length); /* seria 92 */
      const go=X=>{ for(const c of X){ p.deck.splice(p.deck.indexOf(c),1); p.bench.push(put(p,c)); } shuffleArr(p.deck,r); lg&&lg(`… na Ławkę: ${X.map(c=>nm(c)).join(", ")||"nic"}.`); nx(); };
      if(n<=0) return go([]); if(hum) return pick(`${a.n}: które Pokémony na Ławkę? (do ${n})`,L.map(c=>({c})),0,n,sel=>go(sel.map(x=>x.c))); go(L.slice().sort((x,y)=>cVal(p,y)-cVal(p,x)).slice(0,n)); }); /* boty 04 */
    if(fx.explN) q.push(nx=>{ for(const g of all(p)) if(fx.explN.nm.includes(g.c.n)){ g.dmg+=fx.explN.n; lg&&lg(`… ${nm(g.c)}: ${fx.explN.n} obrażeń.`); } nx(); }); /* seria 93 */
    if(fx.invG) q.push(nx=>{ const L=p.deck.filter(c=>c&&c.c==="P"&&c.stage==="Basic"&&c.n.startsWith(fx.invG.pre)&&(!fx.invG.ty||(c.t||[]).includes(fx.invG.ty))), n=Math.min(fx.invG.n,L.length,benchMax(p)-p.bench.length); /* seria 93 */
      const go=X=>{ for(const c of X){ p.deck.splice(p.deck.indexOf(c),1); p.bench.push(put(p,c)); } shuffleArr(p.deck,r); lg&&lg(`… na Ławkę: ${X.map(c=>nm(c)).join(", ")||"nic"}.`); nx(); };
      if(n<=0) return go([]); if(hum) return pick(`${a.n}: które Pokémony na Ławkę? (do ${n})`,L.map(c=>({c})),0,n,sel=>go(sel.map(x=>x.c))); go(L.slice().sort((u,w)=>(+w.hp||0)-(+u.hp||0)).slice(0,n)); });
    if(fx.grabT) q.push(nx=>{ let k=0; while(k<20&&flip(a.n)) k++; const L=p.deck.filter(Boolean), n=Math.min(k,L.length); /* seria 93 */
      const go=X=>{ for(const c of X){ p.deck.splice(p.deck.indexOf(c),1); p.hand.push(c); } shuffleArr(p.deck,r); lg&&lg(`… orły: ${k}, do ręki ${X.length} kart(y).`); nx(); };
      if(n<=0) return go([]); if(hum) return pick(`${a.n}: wybierz karty (do ${n})`,L.map(c=>({c})),0,n,sel=>go(sel.map(x=>x.c)));
      const v=c=>c.c==="T"&&c.sub==="Supporter"?5:c.c==="P"?(c.stage!=="Basic"?4:3):c.c==="T"?2:1; go(L.slice().sort((u,w)=>v(w)-v(u)).slice(0,n)); });
    if(fx.scr) q.push(nx=>{ const d=o.act; if(d&&d.dmg<hpOf(d)&&!rocky(d)){ d.scr={T:T+2,n:fx.scr}; lg&&lg(`… w twojej następnej turze ${nm(d.c)} dostaje o ${fx.scr} więcej obrażeń od ataków.`); } nx(); }); /* seria 95 */
    if(fx.sand) q.push(nx=>{ const d=o.act; if(d&&d.dmg<hpOf(d)&&!rocky(d)){ d.sand=T; d.sandN=fx.sand; lg&&lg(`… w następnej turze ${nm(d.c)} rzuca ${fx.sand>1?fx.sand+" monetami":"monetą"} przed atakiem – reszka: atak przepada.`); } nx(); }); /* seria 95 */
    if(fx.freeze) q.push(nx=>{ if(o.act&&!rocky(o.act)){ o.act.rest=T-1; o.act.restA="all"; lg&&lg(`… w następnej turze ${nm(o.act.c)} nie może atakować.`); } nx(); }); /* seria 73 */
    if(fx.singe) q.push(nx=>{ const d=o.act; if(d&&d.c.ex&&!rocky(d)){ const c=d.att.filter(x=>x&&x.c==="E").pop(); if(c) discE(o,d,c); } nx(); }); /* seria 73 */
    if(fx.handAtt) q.push(nx=>{ const L=p.hand.filter(c=>c&&c.basicE); if(!L.length||!all(p).includes(f)) return nx(); const go=c=>{ p.hand.splice(p.hand.indexOf(c),1); f.att.push(c); f.e.push(...provOn(c,f.c)); lg&&lg(`… ${nm(c)} z ręki do ${nm(f.c)}.`); nx(); }; /* seria 73 */
      if(hum&&L.length>1) return pickOne(`${a.n}: którą Energię z ręki dołączyć?`,L.map(c=>({c})),s1=>go(s1.c)); go(L[0]); });
    if(fx.hurr) q.push(nx=>{ const c=f.att.find(x=>x&&x.basicE); if(!c||!p.bench.length||!all(p).includes(f)) return nx(); const go=g=>{ f.att.splice(f.att.indexOf(c),1); f.e=f.att.flatMap(x=>provOn(x,f.c)); g.att.push(c); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(c)} przechodzi z ${nm(f.c)} na ${nm(g.c)}.`); nx(); }; /* seria 73 */
      if(hum) return pickOne(`${a.n}: na którego Pokémona z Ławki przenieść Energię?`,p.bench.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); go(p.bench.slice().sort((x,y)=>y.e.length-x.e.length)[0]); });
    if(fx.vict&&p.prizes.length===1&&!OVER){ lg&&lg(`… ${nm(f.c)}: Victory Symbol – ${p.i===H?"wygrywasz":esc(p.name)+" wygrywa"} partię!`); result(p.i,"prizes"); } /* seria 72 */
    if(fx.ram) q.push(nx=>{ f.ram={T:T+1,n:fx.ram,c:f.c}; lg&&lg(`… ${nm(f.c)} odda ${fx.ram} znaczników obrażeń, jeśli oberwie w następnej turze.`); nx(); }); // seria 25: Ready to Ram
    if(fx.guard) q.push(nx=>{ f.guard={T:T+1,n:fx.guard}; lg&&lg(`… ${nm(f.c)} dostanie w następnej turze o ${fx.guard} mniej obrażeń.`); nx(); });
    if(fx.corrode) q.push(nx=>{ const L=[o.act,...o.bench].filter(d=>d&&d.dmg>0&&d.dmg<hpOf(d)); for(const d of L) d.dmg+=fx.corrode; lg&&lg(L.length?`… po ${fx.corrode/10} znaczniki na: ${L.map(d=>nm(d.c)).join(", ")}.`:"… żaden Pokémon rywala nie ma znaczników obrażeń."); nx(); });
    if(fx.eLoop) q.push(nx=>{ const es=eCards(f); if(!es.length) return nx(); const back=e=>{ f.att.splice(f.att.indexOf(e),1); f.e=f.att.flatMap(x=>provOn(x,f.c)); p.hand.push(e); lg&&lg(`… ${nm(e)} wraca na rękę.`); nx(); };
      if(hum&&uniqE(f).length>1) return pick(`„${a.n}”: którą Energię wziąć na rękę?`,uniqE(f).map(c=>({c})),1,1,sel=>back(sel[0].c)); back(es[es.length-1]); });
    if(fx.eMove>1) q.push(nx=>{ const es=eCards(f); if(!es.length||!p.bench.length) return nx(); const k=Math.min(fx.eMove,es.length); /* seria 48: Jet Cyclone */
      const go=(L,g)=>{ for(const e of L){ f.att.splice(f.att.indexOf(e),1); g.att.push(e); } f.e=f.att.flatMap(x=>provOn(x,f.c)); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${L.length} Energii przechodzi na ${nm(g.c)}.`); nx(); };
      if(hum){ const pe=L=>pickOne(`„${a.n}”: na którego Pokémona z Ławki przenieść Energię?`,p.bench.map(g=>({f:g,c:g.c})),sel=>go(L,sel.f)); return es.length>k?pick(`„${a.n}”: wybierz ${k} Energii do przeniesienia`,es.map(c=>({c})),k,k,sel=>pe(sel.map(x=>x.c))):pe(es.slice()); }
      go(es.slice(-k),p.bench.slice().sort((x,y)=>potential(y)-potential(x))[0]); });
    if(fx.eMove===1) q.push(nx=>{ const es=eCards(f); if(!es.length||!p.bench.length) return nx(); const mv=(e,g)=>{ f.att.splice(f.att.indexOf(e),1); f.e=f.att.flatMap(x=>provOn(x,f.c)); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} przechodzi na ${nm(g.c)}.`); nx(); };
      if(hum){ const pe=e=>pickOne(`„${a.n}”: na którego Pokémona z Ławki przenieść ${e.n}?`,p.bench.map(g=>({f:g,c:g.c})),sel=>mv(e,sel.f)); return uniqE(f).length>1?pick(`„${a.n}”: którą Energię przenieść?`,uniqE(f).map(c=>({c})),1,1,sel=>pe(sel[0].c)):pe(es[es.length-1]); }
      mv(es[es.length-1],p.bench.slice().sort((x,y)=>potential(y)-potential(x))[0]); });
    if(fx.selfSw) q.push(nx=>{ const BL=p.bench.filter(g=>!fx.selfSw.ty||(g.c.t||[]).includes(fx.selfSw.ty)); if(p.act!==f||!BL.length) return nx(); /* seria 122 */ const sw=g=>{ p.bench.splice(p.bench.indexOf(g),1); clearSt(f); lsEnd(f); p.bench.push(f); p.act=g; lg&&lg(`… zamiana – Aktywny teraz ${nm(g.c)}.`); nx(); };
      if(hum) pick(fx.selfSw.may?"Zamienić z Pokémonem z Ławki? (możesz nic nie wybrać)":"Z którym Pokémonem z Ławki zamienić?",BL.map(g=>({f:g,c:g.c})),fx.selfSw.may?0:1,1,sel=>sel.length?sw(sel[0].f):nx());
      else if(fx.selfSw.may) nx(); else sw(BL.slice().sort((x,y)=>(y.c.hp||0)-(x.c.hp||0))[0]); });
    const run=()=>{ const st=q.shift(); if(st) st(run); else done(); }; run(); }
/* flow-4c-eng-start */
  /* ===== CardFlow 4C: interpreter execFlow (wspólna ścieżka gracz + bot; RNG tylko r()/flip(), logi lg(), wybory pick()) ===== */
/* @if !cf11 */
  const FXD=new Set(["damage","damage_plus","damage_per","flip","once_per_turn","first_turn_ok"]);
/* @else */
/* @if cf11 */
  const FXD=new Set(["damage","damage_plus","damage_per","flip","once_per_turn","first_turn_ok","ignore_effects","attack_fails","x51d"]); /* cf11 ignore-fx */
/* @else */
  const FXD=new Set(["damage","damage_plus","damage_per","flip","once_per_turn","first_turn_ok","ignore_effects","attack_fails"]); /* cf11 ignore-fx */
/* @endif */
/* @endif */
  const fxIsD=it=>it.n.cat==="if"?[...(it.then||[]),...(it.else||[])].every(fxIsD):FXD.has(it.n.op);
  /* plan dla karty: zapisany flow z serwera (zawsze) albo automatyczny z listy testowej (W.flowOn / ?flowOn=1) */
/* @if cf11 */
/* @include js/cf11/f36bot.js */
/* @include js/cf11/f38bot.js */
function fxPlan(p,c,kind,aName){ const X=window.FLOWX; if(!X||!c) return null; const sv=X.saved.get(c.k); let flow=sv||null;
/* @else */
  function fxPlan(p,c,kind,aName){ const X=window.FLOWX; if(!X||!c) return null; const sv=X.saved.get(c.k); let flow=sv||null;
/* @endif */
    if(!flow&&(p.W.flowOn||X.flag)&&X.test.has(c.k)&&typeof window.cardToFlow==="function") flow=window.cardToFlow(c);
    if(!flow||!flow.effects) return null;
    const eff=flow.effects.find(e=>kind==="attack"?(e.kind==="attack"&&e.name===aName):e.kind==="trainer"); if(!eff) return null;
    const pl=X.compile(c,eff,sv?"zapisany":"auto"); if(!pl.ok){ X.warn(c,eff,pl.why); return null; } return pl; }
  /* wybór: człowiek przez UI (pick), bot przez botWybor – ta sama lista opcji i ten sam tytuł */
  function fxAsk(p,title,opts,min,max,then){ if(p.i===H){ pick(title,opts,min,max,then); return; }
    const h=H; H=p.i; try{ pick(title,opts,min,max,then); for(let n=0;PEND&&n<60;n++) botWybor(); } finally{ H=h; } }
  const fxLog=s=>{ lg&&lg(cur!==(opt.human||0)?gbTy3(s):s); }; /* tura rywala: 3. osoba */
  function fxCond(ctx,n){ const {p,o,f}=ctx, q=n.params||{};
    switch(n.op){
      case "coin_heads": return ctx.n===1&&ctx.h===1; case "coin_tails": return ctx.n===1&&ctx.h===0;
      case "opp_active_ex": { const D0=o.act; return !!(D0&&(D0.c.ex||D0.c.mega)); } case "opp_has_damage": return !!(o.act&&o.act.dmg>0);
      case "self_has_damage": return !!(f&&f.dmg>0); case "hand_empty": return p.hand.filter(Boolean).length===0;
      case "hand_size": { const k=p.hand.filter(Boolean).length; return q.cmp==="more"?k>=q.n:k<=q.n; }
      case "prizes_more": return p.prizes.length>o.prizes.length; case "prizes_less": return p.prizes.length<o.prizes.length;
      case "bench_ge": return p.bench.length>=q.n; case "opp_bench_ge": return o.bench.length>=q.n;
/* @if !cf11 */
      case "stadium_in_play": return !!STAD; case "no_stadium": return !STAD; case "self_in_active": return !f||p.act===f; }
/* @else */
      case "stadium_in_play": return !!STAD; case "no_stadium": return !STAD; case "self_in_active": return !f||p.act===f;
      case "gate": return fxGate(ctx,q.g,q.gid)===true; }
/* @endif */
    return false; }
/* @if !cf11 */
  function fxFlip(ctx,q,nx){ ctx.n=q.until?-1:q.n; ctx.h=0; let k=0;
/* @else */
  function fxFlip(ctx,q,nx){ if(q.nvar) q=Object.assign({},q,{n:Math.max(0,Math.min(40,CF11SC.count(ctx,q.nvar)))}); ctx.n=q.until?-1:q.n; ctx.h=0; let k=0;
/* @endif */
    if(q.until){ while(k<20&&flip(ctx.name)) k++; } else for(let i=0;i<q.n;i++) if(flip(ctx.name)) k++;
    ctx.h=k; nx(); }
/* @if cf11 */
  function cf49Dest(ctx){ let d="hand"; (function w(L){ for(const it of L||[]){ if(d!=="hand") return; const n=it.n; if(n&&n.op==="move_card"&&n.params&&n.params.to){ d=n.params.to; return; } if(it.then) w(it.then); if(it.else) w(it.else); } })(ctx.pl&&ctx.pl.tree); return d; }   /* 49: cel move_card także dla ataków/zdolności */
  function cf49Shuf(ctx,q,nx,old){ const p=ctx.p, o=ctx.o; if(q.tgt==="this"||q.what!=="hand"||q.from!==undefined||(q.tgt!=="opp_player"&&q.tgt!=="both_players")) return old();
    const one=(X,k,done)=>{ const H0=X.hand.filter(Boolean); const fin=sel=>{ for(const c of sel){ X.hand.splice(X.hand.indexOf(c),1); X.deck.push(c); } if(sel.length||k==null) shuffleArr(X.deck,r); fxLog(`… ${esc(X.name)} tasuje ${k==null?"rękę ":""}(${sel.length}) do talii.`); done(); };
      if(k==null) return fin(H0); const kk=Math.min(k,H0.length); if(!kk) return done(); if(kk>=H0.length&&X.i===H) return fin(H0);
      if(X.i===H) return pick(`${ctx.name}: wybierz ${kk} ${kk===1?"kartę":"karty"} z ręki – wrócą do talii`,H0.map(c=>({c})),kk,kk,sel=>fin(sel.map(x=>x.c)));
      return fin(H0.slice().sort((x,y)=>cVal(X,x)-cVal(X,y)).slice(0,kk)); };   /* jak stary tor (cwords): bot oddaje najsłabsze */
    const k=Number.isInteger(q.n)?q.n:null; if(q.tgt==="opp_player") return one(o,k,nx); return one(o,k,()=>one(p,k,nx)); }   /* both_players: najpierw rywal, potem atakujący (kolejność losowań jak stary tor, drawEff D.both) */
/* @endif */
/* @if !cf11 */
  function fxCount(ctx,q){ if(q.each==="heads") return ctx.h; const v=eachCnt(`This attack does ${q.n} more damage for each ${q.each}.`,ctx.p,ctx.o,ctx.f); return v; }
/* @else */
  function fxCount(ctx,q){ if(q.scale) return CF11SC.fxCount(ctx,q); if(q.each==="heads") return ctx.h; const v=eachCnt(`This attack does ${q.n} more damage for each ${q.each}.`,ctx.p,ctx.o,ctx.f); return v; }
/* @endif */
  const FX_ST={asleep:"asleep",burned:"burn",confused:"confused",paralyzed:"paralyzed",poisoned:"poison"};
/* @if cf11 */
  const fxIgn=(ctx,q)=>{ if(Array.isArray(q.ignore)){ if(q.ignore.includes("weakness")) ctx.noW=1; if(q.ignore.includes("resistance")) ctx.noR=1; } }; /* cf11 top8a */
/* @endif */
  function fxNode0(ctx,it,nx){ const {p,o,f,c,a}=ctx, n=it.n, q=n.params||{};
    if(n.cat==="if"){ const ok=fxCond(ctx,n); return fxRun(ctx,(ok?it.then:it.else)||[],nx); }
    switch(n.op){
      case "once_per_turn": case "first_turn_ok": return nx();
      case "flip": return fxFlip(ctx,q,nx);
/* @if !cf11 */
      case "damage": ctx.X=(q.mod==="×"||q.mod==="x")?0:q.n; return nx();
      case "damage_plus": ctx.X+=q.n; ctx.touched=1; return nx();
      case "damage_per": { const k=fxCount(ctx,q); ctx.X+=q.n*(k||0); ctx.touched=1; return nx(); }
/* @else */
      case "damage": ctx.X=(q.mod==="×"||q.mod==="x")?0:q.n; fxIgn(ctx,q); return nx();
/* @if cf11 */
      case "damage_plus": if(q.o50){ /* 5.0 D-faza */ { const d0=o.act;
 if(q.o50==="refAxe"){ if(!f.tool) ctx.X=0; ctx.touched=1; return nx(); }   /* kopia fx.refAxe: bez Narzędzia 0 obrażeń */
 if(q.o50==="gnawP"){ let did=false; if(d0&&d0.tool&&!rocky(d0)){ o.discard.push(d0.tool); lg&&lg(`… ${nm(d0.tool)} z ${nm(d0.c)} trafia na kupkę odrzuconych.`); d0.tool=null; did=true; } ctx.gP50=did; return nx(); }   /* wg tekstu: Aktywny rywala traci Narzędzia przed obrażeniami; wynik dla „jeśli odrzucono” */
 if(q.o50==="cond"){ let on=false; if(q.cc==="specE") on=f.att.some(x=>x&&x.c==="E"&&!x.basicE); else if(q.cc==="typeE"){ let k=0; for(const g of all(p)) for(const e of g.att) if(e&&e.c==="E"&&provOn(e,g.c).includes(q.t)) k++; on=k>=q.min; } if(on) ctx.X+=q.n; ctx.touched=1; return nx(); }
 if(q.o50==="drag"){ if(!o.bench.length) return nx(); let dd; if(ctx.hum){ const pi=ctx.a&&ctx.a._g50; dd=o.bench[pi]||o.bench[0]; } else { const wk=d1=>(d1.c.w||[]).some(w=>(f.c.t||[]).includes(w.type))?2:1, sc=d1=>(hpOf(d1)-d1.dmg<=q.n*wk(d1)?1000*(d1.c._prizes||1):0)+d1.dmg+potential(d1); dd=o.bench.slice().sort((x,y)=>sc(y)-sc(x))[0]; }
   const old=o.act; o.bench.splice(o.bench.indexOf(dd),1); if(old){ clearSt(old); lsEnd(old); o.bench.push(old); } o.act=dd; lg&&lg(`… ${nm(dd.c)} wchodzi na pozycję Aktywnego rywala.`); return nx(); }   /* kopia fx.drag (Drag Off) */
 if(q.o50==="rc"){ const d1=o.act, rc=d1?+(q.m==="-"?(d1.c.rc||0):rcOf(d1)):0; if(q.m==="x") ctx.X=q.n*rc; else if(q.m==="+") ctx.X+=q.n*rc; else ctx.X=Math.max(0,((ctx.a&&ctx.a.base)||0)-q.n*rc); ctx.touched=1; return nx(); }   /* wg tekstu / kopie fx.lessRc i „more damage for each {C}” */
 if(q.o50==="lessD"){ ctx.X=Math.max(0,((ctx.a&&ctx.a.base)||0)-q.n*Math.floor(f.dmg/10)); ctx.touched=1; return nx(); }   /* kopia fx.lessD */
 return nx(); } } if(q.o42){ /* 4.2: kopie gałęzi starego toru fx.gnaw / fx.reap (D-faza, przed obrażeniami) */ const d0=o.act; if(q.o42==="reap"&&d0&&!rocky(d0)){ const L=d0.att.filter(x=>x&&x.c==="E"&&!x.basicE); for(const c0 of L) discE(o,d0,c0); } if(d0&&d0.tool&&!rocky(d0)){ o.discard.push(d0.tool); lg&&lg(`… ${nm(d0.tool)} z ${nm(d0.c)} trafia na kupkę odrzuconych.`); d0.tool=null; } return nx(); } if(q.o40){ /* 4.0: kopie gałęzi starego toru: fromBench = bonOk fromBench, koSix = dmgOf0 fx.koSix (pozostałe PŻ, bez W/R) */ if(q.o40==="fromBench"&&!(p.act===f&&p.actAtStart!==f)) return nx(); if(q.o40==="koSix"){ const dd=o.act; ctx.X=dd&&dd.dmg===10*q.n?Math.max(0,hpOf(dd)-dd.dmg):0; ctx.noW=1; ctx.noR=1; ctx.pierce=1; ctx.touched=1; return nx(); } } if(q.o36){ /* 3.6atk: kopia gałęzi fx.optDE starego toru (przy fx={} pomijanej): odrzucenie Energii + premia (ruling: premia także bez Energii; bez premii tylko po odmowie człowieka) */ const X36={n:q.dn,ty:q.dty,b:q.n}, nO=ctx.a&&ctx.a._ask&&!ctx.a._optY; const k=!nO&&Math.min(X36.n,optDEk(f,X36))?discAtt(p,f,Math.min(X36.n,optDEk(f,X36)),X36.ty):0; f.e=f.att.flatMap(c=>provOn(c,f.c)); lg&&lg(nO?`… ${nm(f.c)} nie odrzuca Energii – atak bez premii.`:k?`… ${nm(f.c)} odrzuca ${k} Energii${X36.ty?" "+X36.ty:""} – atak zadaje ${X36.b} więcej.`:`… ${nm(f.c)} nie ma Energii${X36.ty?" "+X36.ty:""} do odrzucenia – atak i tak zadaje ${X36.b} więcej (ruling).`); if(nO) return nx(); } ctx.X+=q.n; ctx.touched=1; fxIgn(ctx,q); return nx();
/* @else */
      case "damage_plus": if(q.o40){ /* 4.0: kopie gałęzi starego toru: fromBench = bonOk fromBench, koSix = dmgOf0 fx.koSix (pozostałe PŻ, bez W/R) */ if(q.o40==="fromBench"&&!(p.act===f&&p.actAtStart!==f)) return nx(); if(q.o40==="koSix"){ const dd=o.act; ctx.X=dd&&dd.dmg===10*q.n?Math.max(0,hpOf(dd)-dd.dmg):0; ctx.noW=1; ctx.noR=1; ctx.pierce=1; ctx.touched=1; return nx(); } } if(q.o36){ /* 3.6atk: kopia gałęzi fx.optDE starego toru (przy fx={} pomijanej): odrzucenie Energii + premia (ruling: premia także bez Energii; bez premii tylko po odmowie człowieka) */ const X36={n:q.dn,ty:q.dty,b:q.n}, nO=ctx.a&&ctx.a._ask&&!ctx.a._optY; const k=!nO&&Math.min(X36.n,optDEk(f,X36))?discAtt(p,f,Math.min(X36.n,optDEk(f,X36)),X36.ty):0; f.e=f.att.flatMap(c=>provOn(c,f.c)); lg&&lg(nO?`… ${nm(f.c)} nie odrzuca Energii – atak bez premii.`:k?`… ${nm(f.c)} odrzuca ${k} Energii${X36.ty?" "+X36.ty:""} – atak zadaje ${X36.b} więcej.`:`… ${nm(f.c)} nie ma Energii${X36.ty?" "+X36.ty:""} do odrzucenia – atak i tak zadaje ${X36.b} więcej (ruling).`); if(nO) return nx(); } ctx.X+=q.n; ctx.touched=1; fxIgn(ctx,q); return nx();
/* @endif */
      case "damage_per": { const k=fxCount(ctx,q); ctx.X+=q.n*(k||0); ctx.touched=1; fxIgn(ctx,q); return nx(); }
      case "ignore_effects": { if(q.what==="weakness") ctx.noW=1; else if(q.what==="resistance") ctx.noR=1; else if(q.what==="weakness_resistance"){ ctx.noW=1; ctx.noR=1; } else ctx.pierce=1; return nx(); } /* cf11 ignore-fx */
/* @endif */
      case "self_damage": f.dmg+=q.n; return nx();
/* @if cf11 */
      case "accel_ab": { const A=Object.assign({},q.A); /* cf11 3.4: kopia gałęzi S.accel starego toru (człowiek: act(); bot: useAbilities0) */
        if(ctx.bot){ if(A.benchOnly){ if(ctx.abTg){ f.used=T; benchAccel(p,A,f,ctx.abTg,esc(p.name)); } return nx(); }
          for(let rep=0;rep<(A.often?8:1);rep++){ const g=A.self?f:A.bench?accPick(p,A):attacker(p); if(!g||!(!A.self||li(p,f.c)>=0||potential(f)>0)) break; const k=accel(p,A,g); if(!k) break; if(!A.often) f.used=T; } return nx(); }
        if(A.benchOnly){ pick(`${f.c.n}: na którego Pokémona z Ławki przyłączyć Energię?${A.counters?` (dostanie ${A.counters} znaczniki obrażeń)`:""}`,benchTg(p,A).map(g=>({f:g,c:g.c})),1,1,sel=>{ benchAccel(p,A,f,sel[0].f,"Ty"); nx(); }); return; }
        { const tg=A.self?[f]:accTg(p,A), go=g=>{ const k=accel(p,A,g,true); lg&&lg(`Przyłączono ${k} Energii.`); nx(); }; if(tg.length>1) pick(`${f.c.n}: do którego Pokémona przyłączyć Energię?`,tg.map(g=>({f:g,c:g.c})),1,1,sel=>go(sel[0].f)); else go(tg[0]||null); return; } }
      /* flow-cf11-39-case-start */
      case "x39": { /* cf11 3.9: skutki zdolności wykonuje kopia gałęzi starego toru (człowiek: act(); bot: useAbilities0) */
        const S=f?f.c._S:null;
        switch(q.k){
          case "accelDraw": {   /* S.accelDraw (Teal Dance) */
            if(ctx.bot){ lg&&lg(`${esc(p.name)}: zdolność ${f.c.ab[0].n}.`); if(accel(p,S.accel,f)) drawEff(p,S.draw); return nx(); }
            const k=accel(p,S.accel,f); if(k){ lg&&lg(`… przyłączasz Energię do ${nm(f.c)}.`); const h0=p.hand.length; drawEff(p,S.draw); const dk=p.hand.length-h0; lg&&lg(`… dobierasz ${dk} ${dk===1?"kartę":dk<5?"karty":"kart"}.`); } else lg&&lg("… nie masz na ręce pasującej podstawowej Energii – nic nie dobierasz.");
            return nx(); }
          case "lunar": lunarUse(p,S,ctx.bot?esc(p.name):"Ty"); return nx();   /* S.lunar (Lunar Cycle) */
          case "recon": {   /* S.draw z recon (Recon Directive) */
            if(ctx.bot){ drawEff(p,S.draw); return nx(); }
            const h0=p.hand.length; drawEff(p,S.draw); const dk=p.hand.length-h0; lg&&lg(dk>0?`… dobierasz ${dk} ${dk===1?"kartę":dk<5?"karty":"kart"}.`:`… masz teraz ${p.hand.length} kart na ręce.`);
            return nx(); }
          case "dig": {   /* S.dig (Attract Customers); bot nie używa */
            const top=(S.dig.bottom?p.deck.slice(0,S.dig.look):p.deck.slice(-S.dig.look)).filter(x=>digOk(S.dig,x));
            return pick(`Oglądasz ${S.dig.look} kart – weź do ${S.dig.k}`,top.map(x=>({c:x})),0,S.dig.k,sel=>{ if(S.dig.pt){ const f1=digPT(S.dig); sel=sel.filter(s=>f1(s.c)); } for(const s of sel){ p.deck.splice(p.deck.lastIndexOf(s.c),1); p.hand.push(s.c); } shuffleArr(p.deck,r); lg&&lg(sel.length?`Bierzesz: ${sel.map(s=>nm(s.c)).join(", ")}.`:"Nie bierzesz żadnej karty."); nx(); }); }
          case "vern": { if(ctx.hum){ if(p.act&&p.act!==f) vernierH(p,f); } else vernierB(p,f); return nx(); }   /* S.vernier (Rapid Vernier): zagranie z ręki na Ławkę – człowiek vernierH, bot vernierB (jak stary tor) */
          case "spk": {   /* Spikemuth Gym (S126): bot = kopia stad20, człowiek = kopia act() (p.spk=T ustawione przed wywołaniem) */
            if(ctx.bot){ const L=p.deck.filter(spkC), w=wanted(p), c1=L.find(x=>w.includes(x.n))||L[0]; p.spk=T; p.deck.splice(p.deck.indexOf(c1),1); p.hand.push(c1); shuffleArr(p.deck,r); lg&&lg(`${esc(p.name)}: Spikemuth Gym – bierze ${nm(c1)}.`); return nx(); }
            return pickOne("Spikemuth Gym: którego Pokémona Marnie's wziąć?",p.deck.filter(spkC).map(c1=>({c:c1})),s1=>{ p.deck.splice(p.deck.indexOf(s1.c),1); p.hand.push(s1.c); shuffleArr(p.deck,r); lg&&lg(`Ty: Spikemuth Gym – bierzesz ${nm(s1.c)}.`); nx(); }); }
          case "surf": {   /* Surfing Beach (S161): bot = kopia stad20 (p.surfB=T przed wywołaniem), człowiek = kopia act() */
            if(ctx.bot){ swapAct(p,ctx.abTg.tg); return nx(); }
            return pickOne("Surfing Beach: kto ma wejść na Aktywnego?",p.bench.filter(isW).map(g1=>({f:g1,c:g1.c})),s1=>{ swapAct(p,s1.f,"Ty"); nx(); }); }
          case "prism": {   /* Prism Tower (S71): człowiek, dwie akcje: prismS (2 karty z ręki) i prism (ta karta + 1 inna); bot nie używa */
            const W=ctx.abTg||{};
            if(W.m==="prismS") return pick("Prism Tower: wybierz 2 karty do odrzucenia",p.hand.filter(Boolean).map(x=>({c:x})),2,2,sel=>{ for(const s1 of sel){ p.hand.splice(p.hand.indexOf(s1.c),1); p.discard.push(s1.c); } p.prism=T; const d=p.deck.pop(); if(d) p.hand.push(d); lg&&lg(`Ty: Prism Tower – odrzucasz ${sel.map(x=>nm(x.c)).join(" i ")}, dobierasz kartę.`); nx(); });
            const c1=W.c; return pickOne("Prism Tower: którą drugą kartę odrzucić?",p.hand.filter(Boolean).map(x=>({c:x})),s1=>{ p.hand.splice(p.hand.indexOf(s1.c),1); p.discard.push(s1.c); const d=p.deck.pop(); if(d) p.hand.push(d); lg&&lg(`Ty: Prism Tower – odrzucasz ${nm(c1)} i ${nm(s1.c)}, dobierasz kartę.`); nx(); }); }
          case "chains": {   /* S.chains (Subjugating Chains) */
            if(ctx.bot){ if(ctx.abTg) chainsDo(p,ctx.abTg,esc(p.name)); return nx(); }
            return pickOne(`${f.c.ab[0].n}: którego Pokémona z Ławki zamienić z Aktywnym? (zostanie Zatruty)`,chainsTg(p,f).map(g=>({f:g,c:g.c})),s1=>{ chainsDo(p,s1.f,"Ty"); nx(); }); }
        } return nx(); }
      /* flow-cf11-39-case-end */
      /* flow-cf11-41-case-start */
      case "x41": return cf41Run(ctx,q,nx);   /* 41: wykonanie zgodne z tekstem karty (CF41.on) */
      /* flow-cf11-41-case-end */
      /* flow-cf11-50-case-start */
      case "x50": { /* cf11 5.0: skutki wykonuje kopia gałęzi starego toru albo wykonanie wg tekstu karty (ROZNICE.md) */
        switch(q.k){
          case "millSelfN": { const L=[]; for(let i=0;i<q.n;i++){ const c1=p.deck.pop(); if(!c1) break; p.discard.push(c1); L.push(c1); } lg&&lg(`… z wierzchu talii odrzucono: ${L.map(nm).join(", ")||"nic"}.`); return nx(); }   /* wg tekstu: stary tor zna tylko 1 kartę */
          case "coinMill": { let k=0; for(let i=0;i<q.n;i++) if(flip(ctx.name)) k++; const kk=Math.min(k,o.deck.length), cs=o.deck.splice(o.deck.length-kk,kk); o.discard.push(...cs); lg&&lg(`… z wierzchu talii rywala na kupkę: ${cs.map(nm).join(", ")||"nic"}.`); return nx(); }   /* wg tekstu (kopia fx.mill po rzutach) */
          case "coinTails": { let k=0; for(let i=0;i<q.n;i++) if(!flip(ctx.name)) k++; for(let i=0;i<k;i++){ const e=f.att.filter(x=>x&&x.c==="E").pop(); if(!e) break; f.att.splice(f.att.indexOf(e),1); p.discard.push(e); } f.e=f.att.flatMap(x=>provOn(x,f.c)); lg&&lg(`… reszki: ${k} – ${nm(f.c)} odrzuca ${k} Energii.`); return nx(); }   /* kopia fx.lickF */
          case "selfTypes": { const L=[]; for(const t of q.ts){ const e=f.att.find(x=>x&&x.c==="E"&&provOn(x,f.c).includes(t)); if(e){ f.att.splice(f.att.indexOf(e),1); p.discard.push(e); f.e=f.att.flatMap(x=>provOn(x,f.c)); L.push(e); } } lg&&lg(`… ${nm(f.c)} odrzuca: ${L.map(nm).join(", ")||"nic"}.`); return nx(); }   /* wg tekstu: po jednej Energii każdego typu, której Pokémon ma */
          case "coinUntilMill": { let k=0; while(k<20&&flip(ctx.name)) k++; const kk=Math.min(k,o.deck.length), cs=o.deck.splice(o.deck.length-kk,kk); o.discard.push(...cs); lg&&lg(`… orły: ${k}, z wierzchu talii rywala na kupkę: ${cs.map(nm).join(", ")||"nic"}.`); return nx(); }   /* wg tekstu (kopia fx.mill po rzutach do reszki) */
          case "coinUntilE": { let k=0; while(k<20&&flip(ctx.name)) k++; const d=o.act; let n=0; if(d&&!rocky(d)) for(let i=0;i<k;i++){ const e=d.att.filter(x=>x&&x.c==="E").pop(); if(!e) break; d.att.splice(d.att.indexOf(e),1); o.discard.push(e); n++; } if(d) d.e=d.att.flatMap(x=>provOn(x,d.c)); lg&&lg(`… orły: ${k}, odrzucone Energie rywala: ${n}.`); return nx(); }   /* kopia fx.hyperW */
          case "pullC": { if(!o.bench.length||!o.act) return nx(); const go=g=>{ const old=o.act, i=o.bench.indexOf(g); o.bench[i]=old; o.act=g; clearSt(old); lsEnd(old); lg&&lg(`… ${nm(g.c)} wchodzi na Aktywne miejsce rywala.`); nx(); };   /* kopia fx.pullC (moneta rzucona wcześniej węzłem flip) */
            if(ctx.hum) return pickOne(`${ctx.name}: którego Pokémona rywala ściągnąć?`,o.bench.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); return go(o.bench.slice().sort((u,v)=>(hpOf(u)-u.dmg)-(hpOf(v)-v.dmg))[0]); }
          case "botDraw": { const L=p.deck.splice(0,Math.min(q.n,p.deck.length)); p.hand.push(...L); lg&&lg(`… dobiera ${L.length} kart(y) ze spodu talii.`); return nx(); }   /* kopia fx.botDraw */
          case "selfBA": { for(const d of p.bench.slice()){ if(d.c.tera){ lg&&lg(`… ${nm(d.c)} na Ławce jest chroniony (Tera).`); continue; } d.dmg+=q.n; lg&&lg(`… ${nm(d.c)} na Twojej Ławce dostaje ${q.n}.`); } for(const d of p.bench.slice()) if(d.dmg>=hpOf(d)) ko(o,p,d); return nx(); }   /* kopia fx.selfBA */
          case "paraIf": { if(ctx.gP50){ const tg=o.act; if(tg){ if(rocky(tg)) fxLog(`… ${nm(tg.c)} jest chroniony przed efektami ataku.`); else { applyCond(tg,["paralyzed"]); fxLog(fgOn(tg)?`… Festival Grounds: ${nm(tg.c)} ma Energię – bez stanów specjalnych.`:`${nm(tg.c)}: ${ST_PL.paralyzed}.`); } } } return nx(); }   /* wg tekstu: tylko gdy odrzucono Narzędzie */
          case "refAxeD": { if(f.tool){ lg&&lg(`… ${nm(f.tool)} odrzucone.`); p.discard.push(f.tool); f.tool=null; } return nx(); }   /* kopia fx.refAxe (po obrażeniach) */
          case "sweep": { let kt=0, ke=0; for(const d of all(o)){ if(!q.stad&&rocky(d)) continue; /* ochrona przed skutkami ataków nie działa na Trenera (Megaton Blower, q.stad) */ if(d.tool){ o.discard.push(d.tool); lg&&lg(`… ${nm(d.tool)} z ${nm(d.c)} trafia na kupkę odrzuconych.`); d.tool=null; kt++; } const L=d.att.filter(x=>x&&x.c==="E"&&!x.basicE); for(const e of L){ d.att.splice(d.att.indexOf(e),1); o.discard.push(e); ke++; } d.e=d.att.flatMap(x=>provOn(x,d.c)); }
            lg&&lg(`… rywal traci ${kt} Narzędzi i ${ke} Energii specjalnych.`); if(q.stad&&STAD){ stadOut(STAD); lg&&lg(`… Stadion ${nm(STAD.c)} odrzucony.`); STAD=null; for(const q2 of P) benchTrim(q2); } return nx(); }   /* wg tekstu (kopia fx.cursedE + fx.toolDisc dla wszystkich) */
          case "toolDisc": { const L=all(o).filter(g=>g.tool&&!rocky(g)); if(!L.length){ lg&&lg("… rywal nie ma Tooli do odrzucenia."); return nx(); }   /* kopia fx.toolDisc */
            const dis=g=>{ o.discard.push(g.tool); lg&&lg(`… ${nm(g.tool)} z ${nm(g.c)} trafia na kupkę odrzuconych.`); g.tool=null; };
            if(ctx.hum) return pick(`„${ctx.name}”: wybierz do ${q.n} Tooli rywala do odrzucenia`,L.map(g=>({f:g,c:g.tool})),0,Math.min(q.n,L.length),sel=>{ sel.forEach(x=>dis(x.f)); nx(); });
            L.sort((x,y)=>(y===o.act)-(x===o.act)).slice(0,q.n).forEach(dis); return nx(); }
        } return nx(); }
      /* flow-cf11-50-case-end */
      /* flow-cf11-42-case-start */
      case "x42": { /* cf11 4.2: skutki wykonuje kopia gałęzi starego toru (fx.eDisc, eDiscS, fireF, gnaw, stadDisc, mill, millSelf) */
        switch(q.k){
          case "eDisc": { const dd=o.act; if(!(dd&&dd.dmg<hpOf(dd)&&lastE(dd)&&!rocky(dd))) return nx(); const es=uniqE(dd);   /* kopia fx.eDisc */
            if(p.i===H&&es.length>1) return pick(`„${ctx.name}”: którą Energię odrzucić z ${dd.c.n}?`,es.map(x=>({c:x})),1,1,sel=>{ discE(o,dd,sel[0].c); nx(); });
            discE(o,dd,lastE(dd)); return nx(); }
          case "eDiscS": { const d=o.act, L=d&&d.dmg<hpOf(d)?d.att.filter(x=>x&&x.c==="E"&&!x.basicE):[]; if(!L.length) return nx();   /* kopia fx.eDiscS */
            if(ctx.hum&&L.length>1) return pickOne(`${ctx.name}: którą Energię specjalną odrzucić?`,L.map(c=>({c})),s1=>{ discE(o,d,s1.c); nx(); });
            discE(o,d,L[0]); return nx(); }
          case "fireF": { const d=o.act; if(d&&!rocky(d)){ const e=d.att.find(x=>x&&x.c==="E"&&provOn(x,d.c).includes(q.t)); if(e){ d.att.splice(d.att.indexOf(e),1); o.discard.push(e); d.e=d.att.flatMap(x=>provOn(x,d.c)); lg&&lg(`… ${nm(e)} odrzucona z ${nm(d.c)}.`); } } return nx(); }   /* kopia fx.fireF */
          case "stadDisc": { if(STAD){ stadOut(STAD); lg&&lg(`… Stadion ${nm(STAD.c)} odrzucony.`); STAD=null; for(const q2 of P) benchTrim(q2); } return nx(); }   /* kopia fx.stadDisc (bez oppStad) */
          case "mill": { const k=Math.min(q.n,o.deck.length), cs=o.deck.splice(o.deck.length-k,k); o.discard.push(...cs); lg&&lg(`… z wierzchu talii rywala na kupkę: ${cs.map(nm).join(", ")||"nic"}.`); return nx(); }   /* kopia fx.mill */
          case "millSelf": { const c=p.deck.pop(); if(c){ p.discard.push(c); lg&&lg(`… z wierzchu talii odrzucona: ${nm(c)}.`); } return nx(); }   /* kopia fx.millSelf */
          case "cursedE": { let k=0; for(const d of all(o)){ const L=d.att.filter(x=>x&&x.c==="E"&&!x.basicE); for(const e of L){ d.att.splice(d.att.indexOf(e),1); o.discard.push(e); k++; } d.e=d.att.flatMap(x=>provOn(x,d.c)); } lg&&lg(`… odrzucono ${k} Energii specjalnych rywala.`); return nx(); }   /* kopia fx.cursedE */
          case "singe": { const d=o.act; if(d&&d.c.ex&&!rocky(d)){ const c=d.att.filter(x=>x&&x.c==="E").pop(); if(c) discE(o,d,c); } return nx(); }   /* kopia fx.singe */
          case "coinDiscN": { let k=0; for(let i=0;i<q.n;i++) if(flip(ctx.name)) k++; const d=o.act; if(!d||rocky(d)) return nx(); for(let i=0;i<k;i++){ const e=d.att.filter(x=>x&&x.c==="E").pop(); if(!e) break; d.att.splice(d.att.indexOf(e),1); o.discard.push(e); lg&&lg(`… ${nm(e)} odrzucona z ${nm(d.c)}.`); } d.e=d.att.flatMap(x=>provOn(x,d.c)); return nx(); }   /* kopia fx.coinDiscN */
          case "tuck": { if(p.act===f){ p.act=null; f.dmg=0; p.hand.push(f.c,...(f.under||[]),...f.att); if(f.tool) p.hand.push(f.tool); f.att=[]; f.e=[]; f.tool=null; lg&&lg(`… ${nm(f.c)} wraca na rękę razem z przyłączonymi kartami.`); } return nx(); }   /* kopia fx.tuck */
          case "eLoop": { const es=eCards(f); if(!es.length) return nx(); const back=e=>{ f.att.splice(f.att.indexOf(e),1); f.e=f.att.flatMap(x=>provOn(x,f.c)); p.hand.push(e); lg&&lg(`… ${nm(e)} wraca na rękę.`); nx(); };   /* kopia fx.eLoop */
            if(ctx.hum&&uniqE(f).length>1) return pick(`„${ctx.name}”: którą Energię wziąć na rękę?`,uniqE(f).map(c=>({c})),1,1,sel=>back(sel[0].c)); return back(es[es.length-1]); }
          case "oppDisc": { const H2=o.hand.filter(Boolean); if(!H2.length) return nx(); const n=Math.min(q.n,H2.length); const go=X=>{ for(const c of X){ o.hand.splice(o.hand.indexOf(c),1); o.discard.push(c); } lg&&lg(`… rywal odrzuca: ${X.map(c=>nm(c)).join(", ")}.`); nx(); };   /* kopia fx.oppDisc */
            if(o.i===H) return pick(`${ctx.name}: które karty odrzucasz? (${n})`,H2.map(c=>({c})),n,n,sel=>go(sel.map(x=>x.c))); const v=c=>c.c==="E"?1:c.c==="T"&&c.sub!=="Supporter"?2:3; return go(H2.slice().sort((u,w)=>v(u)-v(w)).slice(0,n)); }
          case "ascend": { if(!all(p).includes(f)||f.ev===T) return nx(); const opts=p.deck.filter(c=>c&&c.c==="P"&&c.ev===f.c.n);   /* kopia fx.ascend (Ascension: Eevee) */
            const fin=c=>{ if(c){ p.deck.splice(p.deck.indexOf(c),1); lg&&lg(`… ${nm(f.c)} ewoluuje w ${nm(c)}.`); f.evF=f.c.n; (f.under||(f.under=[])).push(f.c); f.c=c; f.ev=T; lsEnd(f); evoClr(f); evoFx(p,f,"de"+"ck"); } else lg&&lg("… nic nie znajduje."); shuffleArr(p.deck,r); nx(); };
            if(!opts.length) return fin(null); if(ctx.hum) return pick("Wybierz ewolucję z talii (do 1)",opts.map(c=>({c})),0,1,sel=>fin(sel[0]&&sel[0].c)); return fin(opts.slice().sort((x,y)=>(y.hp||0)-(x.hp||0))[0]); }
        } return nx(); }
      /* flow-cf11-42-case-end */
      /* flow-cf11-51-case-start */
      case "x51": { /* noc51: kopie gałęzi starego toru lub wykonanie wg tekstu karty (opp_choose_active, ...) */
        const push51=(done,goad)=>{ const d=o.act; if(!d||d.dmg>=hpOf(d)||!o.bench.length) return done(false); clearSt(d); lsEnd(d);   /* kopia fx.pushD (+ fx.goad) starego toru */
          const fin=()=>{ if(goad){ const d2=o.act; if(d2&&d2!==d&&d2.dmg<hpOf(d2)){ let x=goad; if((d2.c.w||[]).some(w=>(f.c.t||[]).includes(w.type))) x*=2; if((d2.c.r||[]).some(w=>(f.c.t||[]).includes(w.type))) x=Math.max(0,x-30); d2.dmg+=x; fxLog(`… nowy Aktywny ${nm(d2.c)} dostaje ${x}.`); if(d2.dmg>=hpOf(d2)) ko(p,o,d2); } } done(true); };
          if(o.i===H) return pickOne("Wybierz nowego Aktywnego Pokémona",o.bench.map(g=>({f:g,c:g.c})),s1=>{ o.bench.splice(o.bench.indexOf(s1.f),1); o.bench.push(d); o.act=s1.f; fxLog(`… ${nm(d.c)} schodzi na Ławkę, Twój nowy Aktywny: ${nm(s1.f.c)}.`); fin(); });
          o.act=null; fxLog(`… ${nm(d.c)} schodzi na Ławkę.`); promote(o,p); o.bench.push(d); fin(); };
        switch(q.k){
          case "push": return push51(()=>nx(),q.goad);
          case "swapPush": { const BL=p.bench.slice(); if(p.act!==f||!BL.length) return nx(); const sw=g=>{ p.bench.splice(p.bench.indexOf(g),1); clearSt(f); lsEnd(f); p.bench.push(f); p.act=g; fxLog(`… zamiana – Aktywny teraz ${nm(g.c)}.`); push51(()=>nx()); };
            if(ctx.hum) return pick("Z którym Pokémonem z Ławki zamienić?",BL.map(g=>({f:g,c:g.c})),1,1,sel=>sel.length?sw(sel[0].f):nx()); return sw(BL.slice().sort((x,y)=>(y.c.hp||0)-(x.c.hp||0))[0]); }
          case "bench": { const n=q.n, B=bAmt, bench0=(done)=>{ if(q.who==="own") return done();   /* kopia: obrażenia na Ławkę rywala (fx.bench/benchN/benchHurt) */
              const el0=o.bench.filter(d=>(!q.hurt||d.dmg>0)), el1=el0.filter(d=>!benchSafe(o,d)), el=el1.length?el1:el0;
              if(q.cnt>=99){ for(const d of el){ if(!benchSafe(o,d)) d.dmg+=B({},d,n); } return done(); }
              if(!el.length) return done(); const m=Math.min(q.cnt||1,el.length);
              if(ctx.hum&&el.length>m) return pick(`„${a.n}”: wybierz ${m===1?"Pokémona":"Pokémony"} z Ławki rywala (${n} obrażeń)`,el.map(d=>({f:d,c:d.c})),m,m,sel=>{ for(const s of sel){ if(!benchSafe(o,s.f)) s.f.dmg+=B({},s.f,n); } for(const d of o.bench.slice()) if(d.dmg>=hpOf(d)) ko(p,o,d); fxLog(`… ${sel.map(s=>nm(s.c)).join(", ")} dostaje ${n}.`); done(); });
              const sc=d=>(d.dmg+B({},d,n)>=hpOf(d)?1000*(d.c._prizes||1):0)+potential(d)+d.dmg; for(const d of el.slice().sort((x,y)=>sc(y)-sc(x)).slice(0,m)){ const bA=B({},d,n); if(!benchSafe(o,d)) d.dmg+=bA; fxLog(benchSafe(o,d)?`… ${nm(d.c)} na Ławce jest chroniony${d.c.tera?" (Tera)":""} – nie dostaje obrażeń.`:`… ${nm(d.c)} na Ławce dostaje ${bA}.`); } return done(); };
            const own0=(done)=>{ if(q.who==="opp") return done();   /* kopia: fx.selfB (1 z Ławki) i fx.selfBA (każdy z Ławki) */
              if(q.cnt>=99){ for(const d of p.bench.slice()){ if(d.c.tera){ fxLog(`… ${nm(d.c)} na Ławce jest chroniony (Tera).`); continue; } d.dmg+=n; fxLog(`… ${nm(d.c)} na Twojej Ławce dostaje ${n}.`); } for(const d of p.bench.slice()) if(d.dmg>=hpOf(d)) ko(o,p,d); return done(); }
              if(!p.bench.length) return done(); const hit=d=>{ if(d.c.tera) fxLog(`… ${nm(d.c)} na Ławce jest chroniony (Tera) – nie dostaje obrażeń.`); else { d.dmg+=n; fxLog(`… ${nm(d.c)} na Twojej Ławce dostaje ${n}.`); } };
              if(ctx.hum&&p.bench.length>1) return pick(`„${a.n}”: który Pokémon z Twojej Ławki dostaje ${n} obrażeń?`,p.bench.map(d=>({f:d,c:d.c})),1,1,sel=>{ hit(sel[0].f); for(const d of p.bench.slice()) if(d.dmg>=hpOf(d)) ko(o,p,d); done(); });
              const sc=d=>(d.c.tera?-1e6:0)+(d.dmg+n>=hpOf(d)?1e5*(d.c._prizes||1):0)+potential(d); hit(p.bench.slice().sort((x,y)=>sc(x)-sc(y))[0]); return done(); };
            return bench0(()=>own0(()=>nx())); }
          /* ---- kopie gałęzi starego toru: efekty trwające atakujących ---- */
          case "nextB": f.nextB={T,n:q.n}; return nx();   /* fx.nextB */
          case "kiss": if(o.act){ o.kiss={f:o.act,c:o.act.c,T:T+1}; fxLog(`${nm(o.act.c)}: jeśli zostanie Aktywny do końca następnej tury, trafi na kupkę odrzuconych.`); } return nx();   /* o.kiss */
          case "roost": { const h=Math.min(f.dmg,hx(q.n)); f.dmg-=h; if(h>0) f.healT=T; f.trap={ret:T+2,T:-1,n:0}; fxLog(`… ${nm(f.c)} leczy ${h}; w następnej turze nie może się wycofać.`); return nx(); }   /* fx.roost */
          case "chill": { const d=o.act; if(d&&d.dmg<hpOf(d)){ o.chill={f:d,c:d.c,T:T+1,n:q.n*10}; fxLog(`… na koniec następnej tury rywala ${nm(d.c)} dostanie ${q.n} znaczników obrażeń, jeśli będzie Aktywny.`); } return nx(); }   /* fx.chill */
          case "restP": p.restP=T; fxLog(`… w następnej turze twoje Pokémony nie mogą atakować.`); return nx();   /* fx.restP */
          case "sand": { const d=o.act; if(d&&d.dmg<hpOf(d)&&!rocky(d)){ d.sand=T; d.sandN=q.n; fxLog(`… w następnej turze ${nm(d.c)} rzuca ${q.n>1?q.n+" monetami":"monetą"} przed atakiem – reszka: atak przepada.`); } return nx(); }   /* fx.sand */
          case "shield": f.shield={a1:1,T:T+1,kind:q.kind,n:undefined}; fxLog(`… ${nm(f.c)} jest chroniony w następnej turze rywala.`); return nx();   /* fx.shield{kind} */
          case "stomp": { const d=o.act; if(d&&d.dmg<hpOf(d)&&!rocky(d)&&d.c.stage==="Basic"){ d.rest=T-1; d.restA="all"; fxLog(`… ${nm(d.c)} nie może atakować w następnej turze.`); } return nx(); }   /* fx.stomp */
          case "selfRest": f.rest=T; f.restA="all"; return nx();   /* fx.lariat (część „nie może atakować”) */
        } return nx(); }
      case "x51d": { /* noc51: faza D (przed obrażeniami) */
        switch(q.k){
          case "enMore": { const L=q.sc==="this"?[f]:all(p), TY=SYMT[q.type]; let k=0; for(const g of L) k+=(g.e||[]).filter(t=>t===TY).length; if(k>=q.min){ ctx.X+=q.n; ctx.touched=1; } return nx(); }   /* wg tekstu: „co najmniej N Energii typu X w grze / przy tym Pokémonie” */
        } return nx(); }
      /* flow-cf11-51-case-end */
      /* flow-cf11-43b-case-start */
      case "x43b": { /* noc43b: kopie gałęzi starego toru (fx.freeze, fx.noAtkC, fx.shield{coin}) */
        switch(q.k){
          case "freeze": { if(o.act&&!rocky(o.act)){ o.act.rest=T-1; o.act.restA="all"; fxLog(`… w następnej turze ${nm(o.act.c)} nie może atakować.`); } return nx(); }
          case "noAtkC": { const d=o.act; if(!flip(a.n)||!d||d.dmg>=hpOf(d)||rocky(d)) return nx(); d.rest=T-1; d.restA="all"; fxLog(`… ${nm(d.c)} nie może atakować w następnej turze.`); return nx(); }
          case "shieldC": return atkCoins(p,f,1,`"${a.n}"`,h=>{ if(h){ f.shield={a1:1,T:T+1,kind:"all",n:undefined}; fxLog(`… ${nm(f.c)} jest chroniony w następnej turze rywala.`); } nx(); });
        } return nx(); }
      /* flow-cf11-43b-case-end */
      /* flow-cf11-43-case-start */
      case "x43": { /* noc43: kopie gałęzi starego toru (fx.heal1, fx.ctrAny) */
        switch(q.k){
          case "heal1": { const hs=all(p).filter(g=>g.dmg>0&&!hLock(p,g)); if(!hs.length) return nx(); const fin=g=>{ const h=Math.min(hx(q.n),g.dmg); g.dmg-=h; if(h>0) g.healT=T; fxLog(`… ${nm(g.c)} leczy ${h}.`); nx(); };
            if(ctx.hum) return pickOne("Którego Pokémona wyleczyć?",hs.map(g=>({f:g,c:g.c})),s1=>fin(s1.f)); return fin(hs.slice().sort((x,y)=>y.dmg-x.dmg)[0]); }
          case "ctrAny": { const L=all(o); if(!L.length) return nx(); const k=q.n, fin=d=>{ d.dmg+=k*10; fxLog(`… ${nm(d.c)} dostaje ${k} znaczników obrażeń.`); nx(); };
            if(ctx.hum) return pickOne(`„${a.n}”: na którego Pokémona rywala położyć ${k} znaczników?`,L.map(d=>({f:d,c:d.c})),s1=>fin(s1.f));
            const ko=L.filter(d=>hpOf(d)-d.dmg<=k*10).sort((x,y)=>(y.c._prizes||1)-(x.c._prizes||1)||(y===o.act)-(x===o.act))[0]; return fin(ko||L.slice().sort((x,y)=>(y.c._prizes||1)-(x.c._prizes||1)||(hpOf(x)-x.dmg)-(hpOf(y)-y.dmg))[0]); }
        } return nx(); }
      /* flow-cf11-43-case-end */
      /* flow-cf11-53-case-start */
      case "x53": { /* cf11 5.3: ataki z Energią wykonywane WEDŁUG TEKSTU karty (stary tor łamie tekst); człowiek: czytelny wybór, bot: istniejące funkcje (attachFrom, accPick, missing, potential) */
        const hum=ctx.hum, a={n:ctx.name}, fx=q.fx, f=ctx.f;
        const isE=c=>c&&c.c==="E", isBE=c=>c&&c.c==="E"&&c.basicE, hmn=X=>X.i===H;
        const att=(X,g,c,src)=>{ const i=src.indexOf(c); if(i<0) return false; src.splice(i,1); g.att.push(c); g.e.push(...provOn(c,g.c)); lg&&lg(`… ${nm(c)} do ${nm(g.c)}.`); return true; };
        const tgOf=(X,bench)=>(bench?X.bench:all(X)).filter(Boolean);
        const gOpt=L=>L.map(g=>({f:g,c:g.c}));
        const cOpt=L=>L.map(c=>({c}));
        /* wybór jednej karty Energii na każdy przydział, potem Pokémona (any way you like) */
        const distribute=(X,cs,tg,src,fin)=>{ const step=i=>{ if(i>=cs.length) return fin(); if(tg.length===1){ att(X,tg[0],cs[i],src); return step(i+1); }
            pickOne(`${a.n}: do którego Pokémona ${nm(cs[i])}?`,gOpt(tg),s1=>{ att(X,s1.f,cs[i],src); step(i+1); }); }; step(0); };
        switch(q.k){
          case "accOne": case "deckOne": { /* N Energii z kupki/talii na JEDNEGO Pokémona (T0141, T0291, T0858) */
            const fromDeck=q.k==="deckOne"; const A=fromDeck?{n:fx.L[0].n,type:fx.L[0].ty,bench:false,from:"deck"}:fx;
            const src=fromDeck?p.deck:p.discard, okc=c=>isBE(c)&&(!A.type||c._etype===A.type), L=src.filter(okc), tg=tgOf(p,A.bench);
            const done=()=>{ if(fromDeck) shuffleArr(p.deck,r); nx(); };
            if(!tg.length||!L.length){ lg&&lg("… nic nie przyłącza."); return done(); }
            const m=Math.min(A.n,L.length), go=(g,cs)=>{ let k=0; for(const c of cs) if(att(p,g,c,src)) k++; lg&&lg(`… razem ${k} ${k===1?"Energia":"Energii"} do ${nm(g.c)}.`); done(); };
            if(hum) return pickOne(`${a.n}: na którego Pokémona${A.bench?" z Ławki":""} przyłączyć Energie (wszystkie na jednego)?`,gOpt(tg),s1=>{ const g=s1.f;
                if(!fromDeck&&L.length<=m) return go(g,L.slice(0,m));
                pick(`${a.n}: wybierz do ${m} Podstawowych Energii${fromDeck?" z talii":" z kupki odrzuconych"} dla ${nm(g.c)}`,cOpt(L),0,m,sel=>go(g,sel.map(x=>x.c))); });
            { const g=accPick(p,{bench:!!A.bench}); let k=0; for(let i=0;i<A.n;i++){ if(!attachFrom(p,src,g,A.type?[A.type]:null)) break; k++; lg&&lg(`… ${nm(g.att[g.att.length-1])} do ${nm(g.c)}.`); } return done(); } }
          case "accAny": { /* do N Energii z kupki na Pokémony „w dowolny sposób” (T0289, T0292) */
            const A=fx, src=p.discard, okc=c=>isBE(c)&&(!A.type||c._etype===A.type), L=src.filter(okc), tg=tgOf(p,A.bench);
            if(!tg.length||!L.length){ lg&&lg("… nic nie przyłącza."); return nx(); }
            const m=Math.min(A.n,L.length);
            if(hum){ const go=cs=>distribute(p,cs,tg,src,nx); if(L.length<=m||new Set(L.map(c=>c.k)).size<=1&&L.length>=m) return go(L.slice(0,m)); return pick(`${a.n}: wybierz do ${m} Podstawowych Energii z kupki odrzuconych`,cOpt(L),0,m,sel=>go(sel.map(x=>x.c))); }
            { let k=0; for(const g of tg.slice().sort((x,y)=>potential(y)-potential(x))){ while(k<A.n&&attachFrom(p,src,g,A.type?[A.type]:null)){ k++; lg&&lg(`… ${nm(g.att[g.att.length-1])} do ${nm(g.c)}.`); } } return nx(); } }
          case "moveAny": { /* przenieś całą Energię z tego Pokémona na Ławkę „w dowolny sposób” (T0691) */
            if(!all(p).includes(f)||!p.bench.length) return nx(); const es=f.att.filter(isE); if(!es.length) return nx();
            if(hum){ const step=i=>{ if(i>=es.length) return nx(); const e=es[i]; if(p.bench.length===1){ moveE(f,p.bench[0],e); return step(i+1); } pickOne(`${a.n}: na którego Pokémona z Ławki przenieść ${nm(e)}?`,gOpt(p.bench),s1=>{ moveE(f,s1.f,e); step(i+1); }); }; return step(0); }
            { for(const e of es){ const B=p.bench.slice().sort((x,y)=>potential(y)-potential(x)); const g=B.find(h=>{ const t=topAtk(h,p); return t&&(missing(h,t).miss.length||missing(h,t).tot>0); })||B[0]; moveE(f,g,e); } return nx(); } }
          case "oppAcc": { /* do 3 Energii z kupki RYWALA na jego Pokémony „w dowolny sposób” – wybiera atakujący (T0293) */
            const src=o.discard, L=src.filter(isE), tg=tgOf(o,false); if(!tg.length||!L.length){ lg&&lg("… nic nie przyłącza."); return nx(); }
            const m=Math.min(3,L.length);
            if(hum) return pick(`${a.n}: wybierz do ${m} Energii z kupki odrzuconych rywala`,cOpt(L),0,m,sel=>distribute(o,sel.map(x=>x.c),tg,src,nx));
            { const g=tg.slice().sort((x,y)=>potential(x)-potential(y))[0]; for(const c of L.slice(0,m)) att(o,g,c,src); return nx(); } }
          case "bothHand": { /* każdy gracz MOŻE dołączyć do 3 Podstawowych Energii z ręki „w dowolny sposób”; rywal pierwszy (T0456) */
            const side=(X,fin)=>{ const src=X.hand, L=src.filter(isBE), tg=tgOf(X,false); if(!tg.length||!L.length) return fin(); const m=Math.min(3,L.length);
              if(hmn(X)) return pick(`${a.n}: wybierz do ${m} Podstawowych Energii z ręki do dołączenia`,cOpt(L),0,m,sel=>distribute(X,sel.map(x=>x.c),tg,src,fin));
              { let k=0; for(const g of tg.slice().sort((x,y)=>potential(y)-potential(x))){ while(k<3&&attachFrom(X,src,g,null)){ k++; lg&&lg(`… ${esc(X.name)}: ${nm(g.att[g.att.length-1])} do ${nm(g.c)}.`); } } return fin(); } };
            return side(o,()=>side(p,nx)); }
          case "topAtt": { /* obejrzyj 20 kart z wierzchu talii, dołącz dowolną liczbę Energii „w dowolny sposób”, resztę potasuj (T0676) */
            const top=p.deck.slice(-20), L=top.filter(isE), tg=tgOf(p,false), end=()=>{ shuffleArr(p.deck,r); nx(); };
            lg&&lg(`… ogląda ${top.length} kart z wierzchu talii (Energii: ${L.length}).`);
            if(!tg.length||!L.length) return end();
            if(hum) return pick(`${a.n}: wybierz Energie z 20 wierzchnich kart talii do dołączenia (dowolna liczba)`,cOpt(L),0,L.length,sel=>distribute(p,sel.map(x=>x.c),tg,p.deck,end));
            { const tmp=L.slice(); for(const g of tg.slice().sort((x,y)=>potential(y)-potential(x))){ while(attachFrom(p,tmp,g,null)){ const c=g.att[g.att.length-1]; const i=p.deck.indexOf(c); if(i>=0) p.deck.splice(i,1); lg&&lg(`… ${nm(c)} do ${nm(g.c)}.`); } } return end(); } }
          case "thunder": { /* szukaj w talii karty Energii i dołącz do tego Pokémona (dowolna Energia, nie tylko podstawowa) (T0609) */
            const L=p.deck.filter(isE), end=()=>{ shuffleArr(p.deck,r); nx(); };
            if(!all(p).includes(f)||!L.length){ lg&&lg("… nic nie przyłącza."); return end(); }
            if(hum) return pickOne(`${a.n}: wybierz kartę Energii z talii`,cOpt(L),s1=>{ att(p,f,s1.c,p.deck); end(); });
            { if(!attachFrom(p,p.deck,f,null)) att(p,f,L[0],p.deck); else lg&&lg(`… ${nm(f.att[f.att.length-1])} do ${nm(f.c)}.`); return end(); } }
        } return nx(); }
      /* flow-cf11-53-case-end */
      /* flow-cf11-48-case-start */
      case "x48": { /* cf11 4.8: skutki zdolności wykonuje kopia gałęzi starego toru (człowiek: act(); bot: useAbilities0); legalność i decyzja bota = stary tor */
        const S=f?f.c._S:null, bot=!!ctx.bot;
        const hum=ctx.hum, a={n:ctx.name}, fx={[q.k]:q.fx};
        switch(q.k){
          /* --- ataki (kopie gałęzi fx.* starego toru: kolejka q.push w wykonaniu ataku) --- */
          case "crackC": { let k=0; for(let i=0;i<fx.crackC.n;i++) if(flip(a.n)) k++; const L=p.discard.filter(c=>c&&c.basicE&&(fx.crackC.ty==='*'||c._etype===fx.crackC.ty)).slice(0,k); if(!L.length||!p.bench.length){ lg&&lg(`… orły: ${k}.`); return nx(); } let i=0; /* seria 89 */
            const step=()=>{ if(i>=L.length) return nx(); const e=L[i++]; const put1=g=>{ p.discard.splice(p.discard.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} z odrzuconych do ${nm(g.c)}.`); step(); };
              if(hum) return pickOne(`${a.n}: do którego Pokémona ${nm(e)}?`,p.bench.map(g=>({f:g,c:g.c})),s1=>put1(s1.f)); put1(p.bench.slice().sort((u,v)=>v.att.length-u.att.length)[0]); }; return step(); }
          case "chDash": { let k=0; while(k<20&&flip(a.n)) k++; const L=p.deck.filter(c=>c&&c.basicE&&(fx.chDash==='*'||c._etype===fx.chDash)).slice(0,k); for(const e of L){ p.deck.splice(p.deck.indexOf(e),1); f.att.push(e); } f.e=f.att.flatMap(x=>provOn(x,f.c)); shuffleArr(p.deck,r); lg&&lg(`… orły: ${k}, dołączone Energie: ${L.length}.`); return nx(); }
          case "kwaltz": { let h=0; for(let i=0;i<fx.kwaltz.c;i++) if(flip(a.n)) h++; const k=h*fx.kwaltz.n, L=p.deck.filter(c=>c&&c.basicE);
            const att=(g,c)=>{ p.deck.splice(p.deck.indexOf(c),1); g.att.push(c); g.e.push(...provOn(c,g.c)); lg&&lg(`… ${nm(c)} do ${nm(g.c)}.`); }, end=()=>{ shuffleArr(p.deck,r); nx(); };
            if(!k||!L.length){ lg&&lg("… nic nie dołącza."); return end(); }
            if(hum) return pick(`${a.n}: wybierz do ${k} Energii z talii`,L.map(c=>({c})),0,Math.min(k,L.length),sel=>{ const cs=sel.map(x=>x.c); const step=i=>{ if(i>=cs.length) return end(); pick(`${a.n}: do którego Pokémona ${nm(cs[i])}?`,all(p).map(g=>({f:g,c:g.c})),1,1,s2=>{ att(s2[0].f,cs[i]); step(i+1); }); }; step(0); });
            { let n=0; for(const g of all(p).slice().sort((x,y)=>potential(y)-potential(x))){ while(n<k&&attachFrom(p,p.deck,g,null)){ n++; lg&&lg(`… ${nm(g.att[g.att.length-1])} do ${nm(g.c)}.`); } }
              if(n<k&&all(p).includes(f)) for(const c of p.deck.filter(c=>c&&c.basicE).slice(0,k-n)) att(f,c); return end(); } }
          case "kissE": { const K=fx.kissE, es=()=>p.deck.filter(c=>c&&c.basicE&&(c.t||[]).includes(K.type)); if(!p.bench.length||!es().length){ shuffleArr(p.deck,r); lg&&lg("… nic nie przyłącza."); return nx(); } // seria 28: Delightful Kiss
            const go=g=>{ const L=es().slice(0,K.n); for(const e of L){ p.deck.splice(p.deck.indexOf(e),1); g.att.push(e); } g.e=g.att.flatMap(x=>provOn(x,g.c)); shuffleArr(p.deck,r); lg&&lg(`… ${L.length} ${L.length===1?"Energia":"Energie"} z talii do ${nm(g.c)}.`); nx(); };
            if(hum) return pick(`„${a.n}”: do którego Pokémona z Ławki przyłączyć Energie?`,p.bench.map(g=>({f:g,c:g.c})),1,1,sel=>go(sel[0].f));
            return go(p.bench.slice().sort((x,y)=>potential(y)-potential(x))[0]); }
          case "oShift": { const L=all(o), src=L.filter(d=>d.att.some(e=>e&&e.c==="E")); if(L.length<2||!src.length) return nx(); // seria 31: Slight Shift
            const mv=(d,e,t2)=>{ d.att.splice(d.att.indexOf(e),1); d.e=d.att.flatMap(x=>provOn(x,d.c)); t2.att.push(e); t2.e=t2.att.flatMap(x=>provOn(x,t2.c)); lg&&lg(`… ${nm(e)} przechodzi z ${nm(d.c)} na ${nm(t2.c)}.`); nx(); };
            if(hum){ const E=[]; for(const d of src) for(const e of d.att) if(e&&e.c==="E") E.push({d,e,c:e,f:d}); return pickOne(`„${a.n}”: którą Energię rywala przenieść?`,E,s1=>pickOne("Na którego Pokémona rywala?",L.filter(g=>g!==s1.d).map(g=>({f:g,c:g.c})),s2=>mv(s1.d,s1.e,s2.f))); }
            { const d=o.act&&o.act.att.some(e=>e&&e.c==="E")?o.act:src[0], e=d.att.find(x=>x&&x.c==="E"), t2=L.filter(g=>g!==d).sort((x,y)=>(y.c.hp||0)-(x.c.hp||0)).pop(); return mv(d,e,t2); } }
          /* --- zdolności --- */
          case "emove": { if(bot){ emoveBot(p,f,S.emove); return nx(); }   /* seria 36: as often as you like */
            f.used=0; const ES=emoveSrc(p,f,S.emove).filter(x=>emoveTo(p,f,S.emove,x.f).length);
            return pickOne(`${f.c.ab[0].n}: którą Energię przenieść?`,ES.map((x,i)=>({src:x.f,e:x.c,c:Object.assign({},x.c,{n:`${x.c.n} – z ${x.f.c.n}`,k:x.c.k+"#em"+i})})),s1=>{ const D=emoveTo(p,f,S.emove,s1.src);
              if(D.length===1){ emoveDo(p,s1.src,s1.e,D[0],"Ty"); return nx(); } pickOne("Do którego Pokémona?",D.map(g=>({f:g,c:g.c})),s2=>{ emoveDo(p,s1.src,s1.e,s2.f,"Ty"); nx(); }); }); }
          case "accelO": { const A=Object.assign({},S.accel);   /* kopia accel_ab z „as often as you like”: człowiek f.used=-1 (jak act()), bot pętla do 8 */
            if(bot){ for(let rep=0;rep<(A.often?8:1);rep++){ const g=A.self?f:A.bench?accPick(p,A):attacker(p); if(!g||!(!A.self||li(p,f.c)>=0||potential(f)>0)) break; const k=accel(p,A,g); if(!k) break; if(!A.often) f.used=T; } return nx(); }
            if(A.often) f.used=-1; { const tg=A.self?[f]:accTg(p,A), go=g=>{ const k=accel(p,A,g,true); lg&&lg(`Przyłączono ${k} Energii.`); nx(); }; if(tg.length>1) return pick(`${f.c.n}: do którego Pokémona przyłączyć Energię?`,tg.map(g=>({f:g,c:g.c})),1,1,sel=>go(sel[0].f)); return go(tg[0]||null); } }
          case "calm": laserDo(p,o,["asleep"]); return nx();
          case "scald": laserDo(p,o,["burn"]); return nx();
          case "tele": teleDo(p,o,f,bot?esc(p.name):"Ty"); return nx();
          case "distF": distF(o,S.distF); return nx();
          case "healA": healAb(bot?ctx.abTg:(S.healA.self?f:p.act),S.healA.n); return nx();
          case "showT": if(bot) swapAct(p,f); else swapAct(p,f,"Ty"); return nx();
          case "awings": draw(p,1); draw(o,1); lg&&lg(bot?`${esc(p.name)}: zdolność ${esc(f.c.ab[0].n)} – każdy gracz dobiera kartę.`:`Ty: ${esc(f.c.ab[0].n)} – każdy gracz dobiera kartę.`); return nx();
          case "skyT": if(bot){ swapAct(p,ctx.abTg); return nx(); }
            return pickOne("Sky Transport: z którym Pokémonem z Ławki zamienić Aktywnego?",p.bench.map(g=>({f:g,c:g.c})),s1=>{ swapAct(p,s1.f,"Ty"); nx(); });
          case "gwing": gwingDo(p,o,f,S.gwing,bot?esc(p.name):"Ty"); return nx();
          case "xheal": if(bot){ lg&&lg(`${esc(p.name)}: zdolność ${esc(f.c.ab[0].n)}.`); xhealDo(ctx.abTg,S.xheal); return nx(); }
            { const L=all(p).filter(g=>g.dmg>0); if(!L.length) return nx(); return pickOne("Którego Pokémona wyleczyć?",L.map(g=>({f:g,c:g.c})),s1=>{ xhealDo(s1.f,S.xheal); nx(); }); }
          case "awing": if(bot){ lg&&lg(`${esc(p.name)}: zdolność ${esc(f.c.ab[0].n)}.`); awingDo(o,ctx.abTg); return nx(); }
            { const L=awingL(o); if(!L.length) return nx(); return pickOne("Którego Pokémona rywala cofnąć w ewolucji?",L.map(g=>({f:g,c:g.c})),s1=>{ awingDo(o,s1.f); nx(); }); }
          case "gfin": if(bot){ lg&&lg(`${esc(p.name)}: zdolność ${f.c.ab[0].n}.`); gfinDo(p,ctx.abTg,esc(p.name)); return nx(); }
            { const L=gfinL(p,f,S); if(!L.length) return nx(); return pickOne("Którego Pokémona z kupki odrzuconych położyć na Ławkę?",L.map(x=>({c:x})),s1=>{ gfinDo(p,s1.c,"Ty"); nx(); }); }
          case "juice": if(bot){ juiceDo(p,f,ctx.abTg,S.juice,esc(p.name)); return nx(); }
            return pickOne(`${f.c.ab[0].n}: którego Pokémona wyleczyć?`,all(p).filter(g=>g.dmg>0).map(g=>({f:g,c:g.c})),s1=>{ juiceDo(p,f,s1.f,S.juice,"Ty"); nx(); });
        } return nx(); }
      /* flow-cf11-48-case-end */
      /* flow-cf11-44-case-start */
      case "x44": { /* cf11 4.4: skutki wykonuje kopia gałęzi starego toru (atkFx: deckAtt, harv, acc, eMove, hurr, mvE1, sunnyA, handAtt, luckyA) */
        const hum=ctx.hum, f=ctx.f, a={n:ctx.name};
        switch(q.k){
          case "deckAtt": { const D=q.D;   /* kopia fx.deckAtt (seria 45) */
            const tg=()=>(D.self?(all(p).includes(f)?[f]:[]):D.bench?p.bench:all(p)).filter(Boolean), end=()=>{ shuffleArr(p.deck,r); nx(); };
            const ok=ty=>c=>c&&c.basicE&&(!ty||c._etype===ty), att=(g,c)=>{ p.deck.splice(p.deck.indexOf(c),1); g.att.push(c); g.e.push(...provOn(c,g.c)); lg&&lg(`… ${nm(c)} do ${nm(g.c)}.`); };
            if(!tg().length){ lg&&lg("… brak Pokémonów, do których można dołączyć."); return end(); }
            if(hum){ const cs=[]; const slot=i=>{ if(i>=D.L.length) return step(0); const S1=D.L[i], L=p.deck.filter(ok(S1.ty)); if(!L.length) return slot(i+1);
                pick(`${a.n}: wybierz do ${S1.n} ${S1.ty?S1.ty+" ":""}Energii z talii`,L.map(c=>({c})),0,Math.min(S1.n,L.length),sel=>{ cs.push(...sel.map(x=>x.c)); slot(i+1); }); };
              const step=i=>{ if(i>=cs.length) return end(); const G=tg(); if(G.length===1){ att(G[0],cs[i]); return step(i+1); } pickOne(`${a.n}: do którego Pokémona ${nm(cs[i])}?`,G.map(g=>({f:g,c:g.c})),s1=>{ att(s1.f,cs[i]); step(i+1); }); };
              return slot(0); }
            for(const S1 of D.L){ const L=p.deck.filter(ok(S1.ty)).slice(0,S1.n); for(const c of L){ const G=tg().sort((x,y)=>potential(y)-potential(x)); att(G.find(g=>(g.c.t||[]).includes(c._etype))||G[0],c); } }
            return end(); }
          case "harv": { for(let ii=0;ii<(q.harvN||1);ii++){ const c=p.discard.find(x=>x&&(q.harv==="any"?x.c==="E":x.basicE&&x._etype===q.harv)); if(c&&all(p).includes(f)){ p.discard.splice(p.discard.indexOf(c),1); f.att.push(c); f.e.push(...provOn(c,f.c)); lg&&lg(`… ${nm(c)} z kupki odrzuconych do ${nm(f.c)}.`); } } return nx(); }   /* kopia fx.harv (seria 70) */
          case "acc1": { const AC={n:1,type:"",from:"discard",bench:true};   /* kopia fx.acc (Energy Assist: 1 Energia z kupki na Ławkę) */
            if(p.i===H&&p.bench.length){ const src=p.discard, ty=null, av=src.filter(c=>c&&c.c==="E"&&c.basicE).length, n=Math.min(AC.n,av);
              if(n) return pick(`„${a.n}”: wybierz Pokémony z Ławki – każdy dostaje 1 Energię z kupki (do ${n}; przy mniejszej liczbie resztę dostaje pierwszy)`,p.bench.map(g=>({f:g,c:g.c})),0,Math.min(n,p.bench.length),sel=>{ const tg=sel.map(x=>x.f); let k=0; for(const g of tg) if(k<n&&attachAny(p,src,g,ty)) k++; while(tg.length&&k<n&&attachAny(p,src,tg[0],ty)) k++; lg&&lg(`… dołącza ${k} Energii z kupki odrzuconych${tg.length?": "+tg.map(g=>nm(g.c)).join(", "):""}.`); nx(); });
              return nx(); }
            { const src=p.discard; const tg=p.bench.slice().sort((x,y)=>potential(y)-potential(x)); let k=0; for(const g of tg){ while(k<AC.n&&attachFrom(p,src,g,null)) k++; } if(k) lg&&lg(`… dołącza ${k} Energii z kupki odrzuconych.`); return nx(); } }
          case "eMove": { const es=eCards(f); if(!es.length||!p.bench.length) return nx();   /* kopie fx.eMove (seria 48 / Volt Cyclone) */
            if(q.n>1){ const k=Math.min(q.n,es.length);
              const go=(L,g)=>{ for(const e of L){ f.att.splice(f.att.indexOf(e),1); g.att.push(e); } f.e=f.att.flatMap(x=>provOn(x,f.c)); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${L.length} Energii przechodzi na ${nm(g.c)}.`); nx(); };
              if(hum){ const pe=L=>pickOne(`„${a.n}”: na którego Pokémona z Ławki przenieść Energię?`,p.bench.map(g=>({f:g,c:g.c})),sel=>go(L,sel.f)); return es.length>k?pick(`„${a.n}”: wybierz ${k} Energii do przeniesienia`,es.map(c=>({c})),k,k,sel=>pe(sel.map(x=>x.c))):pe(es.slice()); }
              return go(es.slice(-k),p.bench.slice().sort((x,y)=>potential(y)-potential(x))[0]); }
            const mv=(e,g)=>{ f.att.splice(f.att.indexOf(e),1); f.e=f.att.flatMap(x=>provOn(x,f.c)); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} przechodzi na ${nm(g.c)}.`); nx(); };
            if(hum){ const pe=e=>pickOne(`„${a.n}”: na którego Pokémona z Ławki przenieść ${e.n}?`,p.bench.map(g=>({f:g,c:g.c})),sel=>mv(e,sel.f)); return uniqE(f).length>1?pick(`„${a.n}”: którą Energię przenieść?`,uniqE(f).map(c=>({c})),1,1,sel=>pe(sel[0].c)):pe(es[es.length-1]); }
            return mv(es[es.length-1],p.bench.slice().sort((x,y)=>potential(y)-potential(x))[0]); }
          case "hurr": { const c=f.att.find(x=>x&&x.basicE); if(!c||!p.bench.length||!all(p).includes(f)) return nx(); const go=g=>{ f.att.splice(f.att.indexOf(c),1); f.e=f.att.flatMap(x=>provOn(x,f.c)); g.att.push(c); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(c)} przechodzi z ${nm(f.c)} na ${nm(g.c)}.`); nx(); };   /* kopia fx.hurr (seria 73) */
            if(hum) return pickOne(`${a.n}: na którego Pokémona z Ławki przenieść Energię?`,p.bench.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); return go(p.bench.slice().sort((x,y)=>y.e.length-x.e.length)[0]); }
          case "mvE1": { const e=f.att.find(x=>x&&x.c==="E"&&provOn(x,f.c).includes(q.ty)); if(!e||!p.bench.length) return nx(); const go=g=>{ moveE(f,g,e); nx(); };   /* kopia fx.mvE1 (seria 87) */
            if(hum) return pickOne(`${a.n}: na którego Pokémona z Ławki?`,p.bench.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); return go(p.bench.slice().sort((u,v)=>v.att.length-u.att.length)[0]); }
          case "sunnyA": { if(!p.bench.length||p.act!==f) return nx(); const go=g=>{ for(const e of f.att.filter(x=>x&&x.c==="E")) moveE(f,g,e); nx(); };   /* kopia fx.sunnyA (seria 83) */
            if(hum) return pickOne(`${a.n}: na którego Pokémona z Ławki przenieść Energię?`,p.bench.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); return go(p.bench.slice().sort((u,v)=>v.att.length-u.att.length||hpOf(v)-hpOf(u))[0]); }
          case "handAtt": { const L=p.hand.filter(c=>c&&c.basicE); if(!L.length||!all(p).includes(f)) return nx(); const go=c=>{ p.hand.splice(p.hand.indexOf(c),1); f.att.push(c); f.e.push(...provOn(c,f.c)); lg&&lg(`… ${nm(c)} z ręki do ${nm(f.c)}.`); nx(); };   /* kopia fx.handAtt (seria 73) */
            if(hum&&L.length>1) return pickOne(`${a.n}: którą Energię z ręki dołączyć?`,L.map(c=>({c})),s1=>go(s1.c)); return go(L[0]); }
          case "luckyA": { const E=p.hand.filter(c=>c&&c.basicE), A=all(p); if(!E.length) return nx(); const go=(e,g)=>{ p.hand.splice(p.hand.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(e)} dołączona do ${nm(g.c)}.`); nx(); };   /* kopia fx.luckyA (seria 83) */
            if(hum) return pickOne(`${a.n}: którą Energię dołączyć?`,E.map(c=>({c})),s1=>pickOne(`${a.n}: do którego Pokémona?`,A.map(g=>({f:g,c:g.c})),s2=>go(s1.c,s2.f))); return go(E[0],p.act||A[0]); }
        } return nx(); }
      /* flow-cf11-44-case-end */
      /* flow-cf11-40-case-start */
      case "x40": { /* cf11 4.0: skutki wykonuje kopia gałęzi starego toru */
        switch(q.k){
          case "xPrize": { p.xPrize=T; return nx(); }   /* kopia: p.xPrize=T z tekstu ataku (atak() ustawia to przed obrażeniami; tu idempotentnie) */
          case "azSw": { const old=p.act, c0=ctx.c; if(!old||!p.bench.length) return nx();   /* kopia gałęzi starego toru: człowiek – pick „Kto ma wejść” (9834), bot – doSwitch (7845); oba kończą azFx */
            if(ctx.hum) return pick("Kto ma wejść na Aktywnego?",p.bench.map(g=>({f:g,c:g.c})),1,1,sel=>{ const b=sel[0].f; p.bench.splice(p.bench.indexOf(b),1); clearSt(p.act); lsEnd(p.act); (lsEnd(p.act),p.bench.push(p.act)); p.act=b; azFx(p,old,c0); nx(); });
            doSwitch(p,o,c0); return nx(); }
        } return nx(); }
      /* flow-cf11-40-case-end */
      /* flow-cf11-38a-case-start */
      case "x38": { /* cf11 3.8a: skutki wykonuje kopia gałęzi starego toru */
        switch(q.k){
          case "eswitch": {   /* kopia S.eswitch (Energy Switch): człowiek pick+pickOne, bot jak plan xItemPlan */
            if(ctx.hum){ const src=all(p).filter(g=>eCards(g).some(x=>x.basicE)); if(!src.length||all(p).length<2){ lg&&lg("… nie ma Energii do przeniesienia."); return nx(); }
              return pick("Którą Energię przenieść?",src.flatMap(g=>eCards(g).filter(x=>x.basicE).map(x=>({f:g,c:x}))),1,1,s1=>{ const g=s1[0].f, e=s1[0].c; pickOne(`Do którego Pokémona przenieść ${e.n}?`,all(p).filter(h=>h!==g).map(h=>({f:h,c:h.c})),s2=>{ moveE(g,s2.f,e,"Ty:"); nx(); }); }); }
            const f=attacker(p)||p.act; const a=f&&topAtk(f); if(!a) return nx(); const m=missing(f,a); if(!m.miss.length&&!m.tot) return nx();
            for(const g of all(p)){ if(g===f) continue; const a2=g===p.act?null:topAtk(g); const e=eCards(g).find(x=>x.basicE&&(m.miss.includes(x._etype)||m.tot>m.miss.length)); if(e&&(!a2||!payable(g,a2)||g!==p.act)){ moveE(g,f,e); return nx(); } } return nx(); }
          case "mvC": { const hum=ctx.hum, a={n:ctx.name}, fx={mvC:{tr:true,any:false}};   /* kopia fx.mvC (seria 47) */
            const S1=p.bench.filter(g=>g.dmg>0&&(!fx.mvC.tr||/^Team Rocket's /.test(g.c.n))), T1=fx.mvC.any?all(o):[o.act].filter(Boolean);
            if(!S1.length||!T1.length){ lg&&lg("… nie ma czego przenieść."); return nx(); }
            const mv=(g,d)=>{ const k=g.dmg; g.dmg=0; d.dmg+=k; lg&&lg(`… ${k/10} znaczników obrażeń przechodzi z ${nm(g.c)} na ${nm(d.c)}.`); nx(); };
            if(hum) return pickOne(`„${a.n}”: z którego Pokémona z Ławki przenieść znaczniki?`,S1.map(g=>({f:g,c:g.c})),s1=>{ if(T1.length===1) return mv(s1.f,T1[0]); pickOne("Na którego Pokémona rywala?",T1.map(d=>({f:d,c:d.c})),s2=>mv(s1.f,s2.f)); });
            const g=S1.slice().sort((x,y)=>y.dmg-x.dmg)[0], d=T1.slice().sort((x,y)=>((y.dmg+g.dmg>=hpOf(y))*1e4*(y.c._prizes||1)-(x.dmg+g.dmg>=hpOf(x))*1e4*(x.c._prizes||1))||(x===o.act?-1:1))[0]; mv(g,d); return; }
        } return nx(); }
      /* flow-cf11-38a-case-end */
      /* flow-cf11-37-case-start */
      case "x37": { /* cf11 3.7: skutki wykonuje kopia gałęzi starego toru */
        switch(q.k){
          case "healAct": { const A=p.act;   /* kopia S.heal (Jumbo Ice Cream) */
            if(!A||eCards(A).length<q.minE){ lg&&lg(`… Aktywny Pokémon nie ma ${q.minE} Energii – nic się nie dzieje.`); return nx(); }
            const h=hLock(p,A)?0:Math.min(A.dmg,hx(healN(p,{n:q.n,minE:q.minE},ctx.c))); A.dmg-=h; if(h>0) A.healT=T; lg&&lg(`… ${nm(A.c)} leczy ${h} obrażeń.`); return nx(); }
          case "healAll": { for(const g of all(p)){ if(g.dmg>0&&!hLock(p,g)){ const h=Math.min(hx(q.n),g.dmg); g.dmg-=h; if(h>0) g.healT=T; lg&&lg(`… ${nm(g.c)} leczy ${h}.`); } } return nx(); }   /* kopia fx.healAll */
          case "wally": { const L=all(p).filter(g=>g.c.mega&&g.c.ex&&g.dmg>0);   /* kopia S.wally: człowiek – pickOne (humanTrainer), bot – xSupDo */
            if(ctx.hum){ if(!L.length){ lg&&lg("… żaden Mega Pokémon ex nie ma obrażeń."); return nx(); } return pickOne("Którego Mega Pokémona ex wyleczyć?",L.map(g=>({f:g,c:g.c})),s1=>{ wallyFx(p,s1.f); nx(); }); }
            L.sort((a,b)=>(a===p.act)-(b===p.act)||b.dmg-a.dmg); if(L[0]) wallyFx(p,L[0]); return nx(); }
          case "deckAtt": { const D=q.D, hum=ctx.hum, f=ctx.f, a={n:ctx.name};   /* kopia fx.deckAtt (seria 45; Bouncy-Bounce Charge: dowolna Energia z talii na Ławkę) */
            const tg=()=>(D.self?(all(p).includes(f)?[f]:[]):D.bench?p.bench:all(p)).filter(Boolean), end=()=>{ shuffleArr(p.deck,r); nx(); };
            const ok=ty=>c=>c&&(D.any?c.c==="E":c.basicE)&&(!ty||c._etype===ty), att=(g,c)=>{ p.deck.splice(p.deck.indexOf(c),1); g.att.push(c); g.e.push(...provOn(c,g.c)); lg&&lg(`… ${nm(c)} do ${nm(g.c)}.`); };
            if(!tg().length){ lg&&lg("… brak Pokémonów, do których można dołączyć."); return end(); }
            if(hum){ const cs=[]; const slot=i=>{ if(i>=D.L.length) return step(0); const S1=D.L[i], L=p.deck.filter(ok(S1.ty)); if(!L.length) return slot(i+1);
                pick(`${a.n}: wybierz do ${S1.n} ${S1.ty?S1.ty+" ":""}Energii z talii`,L.map(c=>({c})),0,Math.min(S1.n,L.length),sel=>{ cs.push(...sel.map(x=>x.c)); slot(i+1); }); };
              const step=i=>{ if(i>=cs.length) return end(); const G=tg(); if(G.length===1){ att(G[0],cs[i]); return step(i+1); } pickOne(`${a.n}: do którego Pokémona ${nm(cs[i])}?`,G.map(g=>({f:g,c:g.c})),s1=>{ att(s1.f,cs[i]); step(i+1); }); };
              return slot(0); }
            for(const S1 of D.L){ const L0=p.deck.filter(ok(S1.ty)), L=(D.any?L0.sort((x,y)=>(y.basicE?1:0)-(x.basicE?1:0)):L0).slice(0,S1.n); for(const c of L){ const G=tg().sort((x,y)=>potential(y)-potential(x)); att(G.find(g=>(g.c.t||[]).includes(c._etype))||G[0],c); } }
            return end(); }
          case "mill": { const k=Math.min(q.n,o.deck.length), cs=o.deck.splice(o.deck.length-k,k); o.discard.push(...cs); lg&&lg(`… z wierzchu talii rywala na kupkę: ${cs.map(nm).join(", ")||"nic"}.`); return nx(); }   /* kopia fx.mill */
          case "pushD": { const d=o.act; if(!d||d.dmg>=hpOf(d)||!o.bench.length) return nx(); clearSt(d); lsEnd(d);   /* kopia fx.pushD (Push Down) */
            if(o.i===H) return pickOne("Wybierz nowego Aktywnego Pokémona",o.bench.map(g=>({f:g,c:g.c})),s1=>{ o.bench.splice(o.bench.indexOf(s1.f),1); o.bench.push(d); o.act=s1.f; lg&&lg(`… ${nm(d.c)} schodzi na Ławkę, Twój nowy Aktywny: ${nm(s1.f.c)}.`); nx(); });
            o.act=null; lg&&lg(`… ${nm(d.c)} schodzi na Ławkę.`); promote(o,p); o.bench.push(d); return nx(); }
          case "ruff": { if(ctx.hum){ const L=all(o).filter(ruffV); if(!L.length){ lg&&lg("… u rywala nie ma Narzędzi ani Energii specjalnych."); return nx(); } return pickOne(`${ctx.c.n}: z którego Pokémona rywala odrzucić Narzędzie i Energię specjalną?`,L.map(d=>({f:d,c:d.c})),s1=>{ ruffDo(o,s1.f); nx(); }); }   /* kopia S.ruff: człowiek pickOne, bot najlepszy cel */
            const d=all(o).filter(ruffV).sort((x,y)=>ruffV(y)*2+(y===o.act)-ruffV(x)*2-(x===o.act))[0]; if(d) ruffDo(o,d); return nx(); }
          case "scrap": { const n=q.n;   /* kopia S.scrap (Tool Scrapper) */
            if(ctx.hum){ const L=[...all(p),...all(o)].filter(d=>d.tool); if(!L.length){ lg&&lg("… nie ma Narzędzi do odrzucenia."); return nx(); }
              return pick(`${ctx.c.n}: wybierz do ${Math.min(n,L.length)} Narzędzi do odrzucenia (Twoje lub rywala)`,L.map(d=>({g:d,c:d.tool})),0,Math.min(n,L.length),sel=>{ for(const x of sel){ const d=x.g, ow=all(p).includes(d)?p:o; ow.discard.push(d.tool); lg&&lg(`… ${nm(d.tool)} z ${nm(d.c)} trafia na kupkę odrzuconych.`); d.tool=null; } nx(); }); }
            const tg=all(o).filter(d=>d.tool); for(const d of tg.slice().sort((x,y)=>(y===o.act)-(x===o.act)).slice(0,n)){ o.discard.push(d.tool); lg&&lg(`… ${nm(d.tool)} z ${nm(d.c)} trafia na kupkę odrzuconych.`); d.tool=null; } return nx(); }
          case "hammer": { const S0=ctx.c._S, c=ctx.c;   /* kopia S.hammer z rzutem (Crushing Hammer): człowiek – rzut, potem pickOne x2; bot – cel wg hamTg/Aktywny/najwięcej Energii */
            if(ctx.hum){ if(S0.hammer.coin&&!flip()){ lg&&lg("… nic się nie dzieje."); return nx(); }
              const tg=[o.act,...o.bench].filter(d=>d&&hamE(d,S0.hammer)); if(!tg.length){ lg&&lg("… rywal nie ma Energii do odrzucenia."); return nx(); }
              return pickOne("Z którego Pokémona rywala odrzucić Energię?",tg.map(d=>({f:d,c:d.c})),s1=>{ const d=s1.f, es=uniqE(d).filter(x=>!S0.hammer.spec||!x.basicE); pickOne(`Którą Energię odrzucić z ${d.c.n}?`,es.map(x=>({c:x})),s2=>{ discE(o,d,s2.c); nx(); }); }); }
            const tg=[o.act,...o.bench].filter(d=>d&&hamE(d,S0.hammer)); if(tg.length&&(!S0.hammer.coin||flip(c.n))){ const d=p.W.tgV?hamTg(p,o,tg):tg.includes(o.act)?o.act:tg.slice().sort((x,y)=>y.e.length-x.e.length)[0]; discE(o,d,hamE(d,S0.hammer)); } return nx(); }
        } return nx(); }
      /* flow-cf11-37-case-end */
      /* flow-cf11-36atk-case-start */
      case "x36": { /* cf11 3.6atk: skutki wykonuje kopia gałęzi starego toru */
        switch(q.k){
          case "matcha": { const k=p.discard.filter(x=>x&&x.c==="P"&&(x.ab||[]).some(y=>y.n===q.ab)).length;   /* kopia fx.matcha (seria 15) */
            if(k<q.n){ lg&&lg(`… na kupce ${k} z ${q.n} Pokémonów z ${esc(q.ab)} – bez efektu.`); return nx(); }
            for(const d of all(o)) if(!rocky(d)) d.dmg+=q.c*10; lg&&lg(`… ${q.c} znaczniki obrażeń na każdym Pokémonie rywala.`); return nx(); }
          case "coinDisc": { const dd=o.act; if(!(dd&&dd.dmg<hpOf(dd)&&lastE(dd)&&!rocky(dd))) return nx();   /* kopia fx.coinDisc starego toru */
            return atkCoins(p,f,1,`„${ctx.name}”`,h=>{ if(!h) return nx(); const es=uniqE(dd);
              if(p.i===H&&es.length>1) return pick(`„${ctx.name}”: którą Energię odrzucić z ${dd.c.n}?`,es.map(x=>({c:x})),1,1,sel=>{ discE(o,dd,sel[0].c); nx(); });
              discE(o,dd,lastE(dd)); nx(); }); }
        } return nx(); }
      /* flow-cf11-36atk-case-end */
      /* flow-cf11-35-case-start */
      case "x35": { /* cf11 3.5a: skutki wykonuje stary tor (xerDo/trimDo/drawEff); decyzja „czy zagrać” = stary tor */
        switch(q.k){
          case "xer": xerDo(p,o,q.n); return nx();
          case "trim": trimDo(p,o,q.n,nx); return;
          case "morty": { const D=ctx.c._S.draw; /* kopia gałęzi S.morty starego toru: człowiek pickOne + drawEff, bot discardHandCost + drawEff */
            if(p.i===H){ pickOne(`${ctx.c.n}: którą kartę z ręki odrzucić?`,p.hand.filter(Boolean).map(x=>({c:x})),s1=>{ p.hand.splice(p.hand.indexOf(s1.c),1); p.discard.push(s1.c); const k=drawEff(p,D); lg&&lg(`… odrzucasz ${nm(s1.c)} i dobierasz ${k}.`); nx(); }); return; }
            discardHandCost(p,1,null); drawEff(p,D); return nx(); }
          case "reshuf": { const R=ctx.c._S.reshuf, ok=x=>x&&(R.e?x.basicE:x.c==="P"); /* kopia gałęzi S.reshuf starego toru: człowiek (act) / bot (xItemPlan) */
            if(p.i===H){ const opts=p.discard.filter(x=>x&&x!==ctx.c&&ok(x)).map(x=>({c:x})); if(!opts.length){ lg&&lg("… na kupce odrzuconych nie ma pasujących kart."); return nx(); }
              pick(`Które karty wtasować do talii? (do ${R.n})`,opts,0,R.n,sel=>{ for(const x of sel){ p.discard.splice(p.discard.indexOf(x.c),1); p.deck.push(x.c); } shuffleArr(p.deck,r); lg&&lg(sel.length?`Wtasowujesz: ${sel.map(x=>nm(x.c)).join(", ")}.`:"Nic nie wtasowujesz."); nx(); }); return; }
            { const L=p.discard.filter(ok), w=wanted(p), pickd=L.sort((a,b)=>(w.includes(b.n)?1:0)-(w.includes(a.n)?1:0)).slice(0,R.n); for(const x of pickd){ p.discard.splice(p.discard.indexOf(x),1); p.deck.push(x); } shuffleArr(p.deck,r); lg&&lg(`… wtasowuje do talii: ${pickd.map(x=>nm(x)).join(", ")}.`); return nx(); } }
          case "recov": { const R=ctx.c._S.recover; /* kopia gałęzi S.recover starego toru: człowiek (act) / bot (pętla Itemów) */
            if(p.i===H){ const opts=p.discard.filter(x=>x&&x!==ctx.c&&((R.p&&x.c==="P")||(R.e&&x.basicE)||(R.s&&x.c==="T"&&x.sub==="Supporter"))).map(x=>({c:x})); if(!opts.length) return nx();
              pick(`Weź z kupki odrzuconych (do ${R.n})`,opts,0,R.n,sel=>{ for(const s of sel){ p.discard.splice(p.discard.indexOf(s.c),1); p.hand.push(s.c); } lg&&lg(sel.length?`Bierzesz z kupki odrzuconych: ${sel.map(s=>nm(s.c)).join(", ")}.`:"Nic nie bierzesz."); nx(); }); return; }
            { const x=p.discard.find(y=>y&&((R.p&&y.c==="P"&&wanted(p).includes(y.n))||(R.e&&y.basicE&&needE(p)))); if(x){ p.discard.splice(p.discard.indexOf(x),1); p.hand.push(x); } return nx(); } }
          case "buff": { addBuff(p,ctx.c._S.buff); return nx(); }   /* S.buff starego toru (człowiek: act(); bot ma osobną fazę) */
          case "dcost": { if(ctx.costSkip&&!ctx.costUsed&&n.cat==="cost"){ ctx.costUsed=1; return nx(); }   /* koszt „odrzuć N innych kart”: bot = discardHandCost starego toru, człowiek = jak discard_hand */
            if(p.i!==H){ discardHandCost(p,q.n,null); return nx(); }
            return fxNode0(ctx,Object.assign({},it,{n:Object.assign({},n,{op:"discard_hand",params:{n:q.n,i:q.i}})}),nx); }
        } return nx(); }
      /* flow-cf11-35-case-end */
/* flow-cf11-35b-case-start */
      case "ev_do": { /* cf11 3.5b: efekt on_event – kopie gałęzi starego toru (evoFx / zagranie na Ławkę / hurtFx), wykonywane przez flow */
        const sh=q.sh, S=(ctx.evt==="damaged"?{}:(f.c._S||{})), hum=p.i===H, ab=f.c.ab&&f.c.ab[0]?f.c.ab[0].n:"zdolność";
        if(sh==="draw") drawEff(p,S.draw);
        else if(sh==="gust") heaveHo(p,f);
        else if(sh==="punk") punkUp(p,f,S.accel);
        else if(sh==="tutor"){ if(hum){ const T2=S.tutor, opts=p.deck.filter(x=>x&&tutOk(T2,x)).map(x=>({c:x})).sort((u,w)=>u.c.n.localeCompare(w.c.n));
            if(!opts.length) lg&&lg("W talii nie ma pasujących kart.");
            else pick(`${f.c.n} – ${ab}: wybierz kartę z talii`,opts,0,Math.min(T2.n,opts.length),sel=>{ for(const s of sel){ p.deck.splice(p.deck.indexOf(s.c),1); p.hand.push(s.c); } shuffleArr(p.deck,r); lg&&lg(sel.length?`… bierzesz: ${sel.map(s=>nm(s.c)).join(", ")}.`:"… nic nie bierzesz."); }); }
          else { const b=bestFromDeck(p,S.tutor); if(b) p.hand.push(b); } }
        else if(sh==="stad"){ if(hum){ if(STAD){ const sc=STAD; ynPick(`${nm(f.c)}: odrzucić Stadion ${sc.c.n}?`,sc.c,y=>{ if(y&&STAD===sc){ stadOut(sc); STAD=null; lg&&lg(`… Stadion ${nm(sc.c)} odrzucony.`); } }); } }
          else if(STAD&&STAD.p!==p){ stadOut(STAD); lg&&lg(`… ${nm(f.c)}: Stadion ${nm(STAD.c)} odrzucony.`); STAD=null; } }
        else if(sh==="accel") accel(p,S.accel,f);
        else if(sh==="dig") digDo(p,S.digE,hum);
        else if(sh==="tdraw"){ const t=ctx.c, k=+(/draw (\d+) cards/i.exec(t.e||"")||[])[1]; lg&&lg(`… ${nm(t)}: ${esc(p.name)} dobiera ${k} karty.`); drawEff(p,{mode:"add",n:k}); }
        else if(sh==="tfan"){ const fa=ctx.atk, A=ctx.o; if(fa&&A.bench.length){ const es=eCards(fa); if(es.length){ const g=A.bench.slice().sort((x,y)=>potential(x)-potential(y))[0]; moveE(fa,g,es[es.length-1],`… ${nm(f.tool)}:`); } } }
        return nx(); }
/* flow-cf11-35b-case-end */
      /* flow-cf11-52-case-start */
      case "ev_do52": { /* cf11 5.2: zdolność po obrażeniach od ataku – kopie gałęzi hurtFx (Poison Point, Incandescent Body, Shell Spikes, Counterattack, Pummeling Payback), wykonywane przez flow */
        const sh=q.sh, at=ctx.atk, d0=f.c;
        if(sh==="pois"){ applyCond(at,["poison"]); lg&&lg(`… ${nm(d0)}: ${((d0.ab||[])[0]||{}).n||"Zdolność"} – ${nm(at.c)} jest Zatruty.`); }
        else if(sh==="burn"){ applyCond(at,["burn"]); lg&&lg(`… ${nm(d0)}: Incandescent Body – ${nm(at.c)} jest Oparzony.`); }
        else if(sh==="dsc"){ const ce=at.att.filter(x=>x&&x.c==="E").pop(); if(ce){ lg&&lg(`… ${nm(d0)}: Shell Spikes.`); discE(o,at,ce); } }
        else if(sh==="cnt"||sh==="cntN"){ const k=q.n*(q.sym?f.e.filter(x=>x===SYMT[q.sym]).length:1); if(k){ at.dmg+=10*k; lg&&lg(`… ${nm(d0)}: ${nm(at.c)} dostaje ${k} znaczników obrażeń.`); } }
        return nx(); }
      /* flow-cf11-52-case-end */
      case "accel_do": { const A=Object.assign({},q.A), nm3=ctx.name||"Trener"; /* cf11 3.2b: funkcje starego akceleratora (accTg/accel/trumpetTg/trumpetDo/accPick); dołączenie z efektu nie zużywa p.att */
        if(p.i===H){ const tg=accTg(p,A);
          if(A.multi){ if(!tg.length||!p.discard.some(x=>x&&x.basicE)){ lg&&lg("… brak celu na Ławce albo Energii w kupce odrzuconych."); return nx(); }
            pick(`${nm3}: na których Pokémonów z Ławki przyłączyć Energię? (do ${A.multi})`,tg.map(f=>({f,c:f.c})),1,Math.min(A.multi,tg.length),sel=>{ let k=0; for(const s1 of sel) k+=accel(p,A,s1.f,true); lg&&lg(`Przyłączono ${k} Energii.`); nx(); }); return; }
          if(tg.length){ pick("Do którego Pokémona przyłączyć Energię?",tg.map(f=>({f,c:f.c})),1,1,sel=>{ const k=accel(p,A,sel[0].f,true); lg&&lg(`Przyłączono ${k} Energii.`); nx(); }); return; }
          return nx(); }
        if(A.multi){ const tg=trumpetTg(p,A); if(tg.length) trumpetDo(p,A,tg); return nx(); }
        { const g=accPick(p,A); if(g) accel(p,A,g,A.from==="discard"); } return nx(); }
      case "rest_self": { f.rest=T; f.restA=(ctx.a&&ctx.a.n)||q.name; return nx(); } /* cf11 3.2b: jak fx.rest starego toru (7167) */
      case "snipe": { const a3=ctx.a||{n:ctx.name}; splitAtk(p,o,f,a3,{salvo:{n:q.n,d:q.d,uniq:true,wr:q.wr?1:0}},()=>[o.act,...o.bench].filter(Boolean),nx); return; } /* cf11 3.2 */
      case "shuffle_energy": { eShufDo(p,f); return nx(); } /* cf11 3.2 */
      case "no_item": { o.noItem=T+1; lg&&lg(`… w następnej turze ${p.i===H?"rywal nie może":"nie możesz"} zagrywać Itemów.`); return nx(); } /* cf11 3.2 */
      case "attack_fails": { if(ctx.phase==="L") return fxLsOp(ctx,n,q,nx); ctx.failed=1; return nx(); } /* cf11 3.2: D-faza; fxAtk zwraca ctx.failed, attack() kończy jak stary tor (coinNo/need) */
      case "ustamp": { ustampDo(p,o,{me:q.me,op:q.op}); return nx(); } /* cf11 3.2 */
      case "snipe_bench": { const a3=ctx.a||{n:ctx.name}, bd=q.d, fx3={benchN:1,benchPerD:q.perD?1:0,benchHurt:!!q.perD}; /* cf11 3.2: jak xPost starego toru (el0/el1/pick/ranking sc) */
        const el0=o.bench.filter(d=>!fx3.benchHurt||d.dmg>0), el1=el0.filter(d=>!benchSafe(o,d)), el=el1.length?el1:el0; if(!el.length) return nx();
        if(p.i===H&&el.length>1){ pick(`„${a3.n}”: wybierz Pokémona z Ławki rywala (${bd} obrażeń)`,el.map(d=>({f:d,c:d.c})),1,1,sel=>{ for(const s of sel){ if(!benchSafe(o,s.f)) s.f.dmg+=bAmt(fx3,s.f,bd); } for(const d of o.bench.slice()) if(d.dmg>=hpOf(d)) ko(p,o,d); lg&&lg(`… ${sel.map(s=>nm(s.c)).join(", ")} dostaje ${bd}.`); }); return nx(); }   /* jak stary tor (xPost): wybór człowieka NIE blokuje dalszego toku ataku (KO Aktywnego w afterHit przed rozstrzygnięciem wyboru) */
        { const sc=d=>(d.dmg+bAmt(fx3,d,bd)>=hpOf(d)?1000*(d.c._prizes||1):0)+potential(d)+d.dmg; for(const d of el.slice().sort((x,y)=>sc(y)-sc(x)).slice(0,1)){ const bA=bAmt(fx3,d,bd); if(!benchSafe(o,d)) d.dmg+=bA; lg&&lg(benchSafe(o,d)?`… ${nm(d.c)} na Ławce jest chroniony${d.c.tera?" (Tera)":""} – nie dostaje obrażeń.`:`… ${nm(d.c)} na Ławce dostaje ${bA}.`); } } return nx(); }
/* @endif */
      case "damage_to": { const A=atkFx(a);
        if(q.target==="my_bench:all"){ for(const d of p.bench){ if(d.c.tera) fxLog(`… ${nm(d.c)} na Ławce jest chroniony (Tera) – nie dostaje obrażeń.`); else { d.dmg+=q.n; fxLog(`… ${nm(d.c)} na Twojej Ławce dostaje ${q.n}.`); } } for(const d of p.bench.slice()) if(d.dmg>=hpOf(d)) ko(o,p,d); }
        else for(const d of o.bench){ if(!benchSafe(o,d)) d.dmg+=bAmt(A,d,q.n); }
        return nx(); }
      case "counters": return fxCounters(ctx,q,nx); /* 4F */
/* @if !cf11 */
      case "heal": { if(f&&all(p).includes(f)&&f.dmg>0&&!hLock(p,f)){ const h=Math.min(hx(q.n===99?9999:q.n),f.dmg); f.dmg-=h; fxLog(`… ${nm(f.c)} leczy ${h}.`); } return nx(); }
/* @else */
      case "heal": { if(f&&all(p).includes(f)&&f.dmg>0&&!hLock(p,f)){ const h=Math.min(hx(q.n===99?9999:q.n),f.dmg); f.dmg-=h; if(h>0) f.healT=T; fxLog(`… ${nm(f.c)} leczy ${h}.`); } return nx(); }
/* @endif */
      case "status": { const tg=q.who==="opp"?o.act:f; if(!tg) return nx(); const L=q.s.map(x=>FX_ST[x]);
        if(rocky(tg)) fxLog(`… ${nm(tg.c)} jest chroniony przed efektami ataku.`); else { applyCond(tg,L); fxLog(fgOn(tg)?`… Festival Grounds: ${nm(tg.c)} ma Energię – bez stanów specjalnych.`:`${nm(tg.c)}: ${L.map(x=>ST_PL[x]).join(", ")}.`); } return nx(); }
      case "discard_energy": { const ty=/^\{([A-Z])\}$/.test(q.type||"")?SYMT[q.type[1]]:null; let k=q.n===99?f.att.length:Math.min(q.n,f.att.length); k=discAtt(p,f,k,ty); f.e=f.att.flatMap(x=>provOn(x,f.c)); return nx(); }
/* @if cf11 */
      case "discard": { /* cf11 top8c: discard.what = all_attached | pokemon_and_attached */
        const tg=q.tgt||q.target||"this_pokemon"; let ow=p, d=f;
        if(tg==="own_active"){ ow=p; d=p.act; }
        else if(tg==="opp_active"){ ow=o; d=o.act; }
        else if(tg==="this_pokemon"||tg==="this"||tg==="self"){ ow=p; d=f; if(d&&!(p.act===d||p.bench.includes(d))&&(o.act===d||o.bench.includes(d))) ow=o; }
        if(!d||!(ow.act===d||ow.bench.includes(d))) return nx();
        if(ow===o&&rocky(d,"attack_effect")){ fxLog(`… ${nm(d.c)} jest chroniony przed efektami ataku.`); return nx(); } /* cf11 prevent-fx */
        if(q.what==="all_attached"){
          const cs=[...(d.att||[]),d.tool].filter(Boolean);
          if(cs.length) ow.discard.push(...cs);
          d.att=[]; d.e=[]; d.tool=null;
          fxLog(`… ${nm(d.c)}: odrzucono wszystkie dołączone karty (${cs.length}).`);
          return nx(); }
        if(q.what==="pokemon_and_attached"){
          const cs=[d.c,...(d.under||[]),...(d.att||[]),d.tool].filter(Boolean);
          if(ow.act===d) ow.act=null;
          else { const ix=ow.bench.indexOf(d); if(ix>=0) ow.bench.splice(ix,1); }
          ow.discard.push(...cs);
          d.dmg=0; d.att=[]; d.e=[]; d.tool=null; d.under=[]; clearSt(d); lsEnd(d);
          fxLog(`… ${nm(d.c)} wraz z dołączonymi kartami (${cs.length}) trafia na stos kart odrzuconych.`);
          return nx(); }
        return nx(); }
/* @endif */
      case "mill": { const L=q.who==="opp"?o:p, k=Math.min(q.n,L.deck.length), cs=L.deck.splice(L.deck.length-k,k); L.discard.push(...cs); fxLog(`… z wierzchu talii ${q.who==="opp"?"rywala":"swojej"} na kupkę: ${cs.map(nm).join(", ")||"nic"}.`); return nx(); }
      case "draw": draw(p,q.n); fxLog(`… ${esc(p.name)} dobiera ${q.n}.`); return nx();
      case "draw_until": draw(p,Math.max(0,q.n-p.hand.length)); fxLog(`… ${esc(p.name)} dobiera do ${q.n} kart.`); return nx();
      case "shuffle_deck": shuffleArr((q.who==="opp"?o:p).deck,r); return nx();
      case "lock": if(q.who==="defending") return fxLockDef(ctx,q,nx); f.rest=T; f.restA="all"; return nx();
      case "shield": return fxShield(ctx,q,nx);
      case "debuff": return fxDebuff(ctx,q,nx);
/* @if !cf11 */
      case "listen_damaged": return fxListen(ctx,q,nx);
/* @else */
      case "listen_damaged": return fxListen(ctx,q,nx); case "listen_attack": return fxListenAtk(ctx,q,nx); case "lasting_reg": return fxLsReg(ctx,q,nx); /* cf11 P5 */
/* @endif */
      case "discard_hand": { if(ctx.costSkip&&!ctx.costUsed&&n.cat==="cost"){ ctx.costUsed=1; return nx(); }
        if(q.n===99){ const L=p.hand.filter(Boolean); p.hand.length=0; p.discard.push(...L); fxLog(`… ${esc(p.name)} odrzuca rękę (${L.length}).`); return nx(); }
        const hand=p.hand.filter(Boolean); if(!hand.length) return nx();
        if(p.i!==H&&ctx.kind==="trainer"&&ctx.c&&ctx.c._S&&ctx.c._S.morty){ const d0=p.discard.length; discardHandCost(p,q.n); fxLog(`Odrzucasz z ręki: ${p.discard.slice(d0).map(nm).join(", ")}.`); return nx(); } /* bot płaci koszt tak samo jak w starym torze (Iris) */
        return fxAsk(p,`Odrzuć ${q.n} ${q.n===1?"kartę":"karty"} z ręki`,hand.map(x=>({c:x})),q.n,q.n,sel=>{ for(const s of sel){ p.hand.splice(p.hand.indexOf(s.c),1); p.discard.push(s.c); } fxLog(`Odrzucasz z ręki: ${sel.map(s=>nm(s.c)).join(", ")}.`); nx(); }); }
      case "choose_cards": { const flt=String(q.filter), ty=/:([A-Z])$/.test(flt)?SYMT[flt.slice(-1)]:null, k0=flt.replace(/:[A-Z]$/,"");
/* @if cf11 */
        const F31=FX_FILT.test(flt)?null:CF11F.parse(flt); /* cf11 3.1 */
        const ok0=x=>{ if(!x) return false; switch(k0){ case "any": return true; case "basicP": return x.c==="P"&&x.stage==="Basic"&&(!ty||(x.t||[]).includes(ty)); case "pokemon": return x.c==="P"&&(!ty||(x.t||[]).includes(ty));
/* @else */
        const ok=x=>{ if(!x) return false; switch(k0){ case "any": return true; case "basicP": return x.c==="P"&&x.stage==="Basic"&&(!ty||(x.t||[]).includes(ty)); case "pokemon": return x.c==="P"&&(!ty||(x.t||[]).includes(ty));
/* @endif */
          case "basicE": return !!x.basicE&&(!ty||x._etype===ty); case "energy": return x.c==="E"; case "specialE": return x.c==="E"&&!x.basicE; case "supporter": return x.sub==="Supporter"; case "item": return x.c==="T"&&x.sub==="Item"; case "tool": return x.sub==="Tool";
          case "stadium": return x.sub==="Stadium"; case "trainer": return x.c==="T"; case "evo": return x.c==="P"&&x.stage!=="Basic"; case "stage 1": return x.c==="P"&&x.stage==="Stage 1"; case "stage 2": return x.c==="P"&&x.stage==="Stage 2";
          case "pokemonEx": return x.c==="P"&&!!x.ex; case "tera": return x.c==="P"&&!!x.tera; } return false; };
/* @if cf11 */
        const ok=F31?(x=>CF11F.match(F31,x)):ok0;
/* @endif */
/* @if cf11 */
        const dest=ctx.dest||cf49Dest(ctx); let nmax=q.max; if(dest==="bench") nmax=Math.max(0,Math.min(nmax,benchMax(p)-p.bench.length));
        const opts=p.deck.filter(x=>ok(x)&&(dest!=="bench"||isBasic(x))).map(x=>({c:x})); ctx.sel=[];   /* 49: na Ławkę tylko Basic */
/* @else */
        const dest=ctx.dest||"hand"; let nmax=q.max; if(dest==="bench") nmax=Math.max(0,Math.min(nmax,benchMax(p)-p.bench.length));
        const opts=p.deck.filter(ok).map(x=>({c:x})); ctx.sel=[];
/* @endif */
        if(!opts.length){ fxLog("W talii nie ma pasujących kart."); ctx.noOpts=1; return nx(); }
/* @if cf11 */
        if(p.i!==H&&ctx.kind==="attack"&&k0==="any"&&dest==="hand"&&ctx.a&&/^You may search your deck for up to \d+ cards and put them into your hand\./.test(ctx.a.e||"")){ ctx.sel=opts.map(x=>x.c).sort((x,y)=>cVal(p,y)-cVal(p,x)).slice(0,nmax); return nx(); } /* bot: najcenniejsze karty, jak fx.tutorN starego toru */
        if(cf38Old(ctx,p,"esearch")&&dest==="hand"&&opts.every(x=>x.c.basicE)){ const S0=ctx.c._S, ty0=S0.esTypes||(S0.esT?Array(S0.esearch).fill(S0.esT):null), f0=attacker(p), want=!ty0&&f0?missing(f0,topAtk(f0)).miss:[], got=[]; for(let i=0;i<Math.min(nmax,S0.esearch,3);i++){ const L=p.deck.filter(x=>x&&x.basicE&&!got.includes(x)&&ok(x)), x=ty0?L.find(y=>y._etype===ty0[i]):L.find(y=>want.includes(y._etype))||L[0]; if(x) got.push(x); else if(!ty0) break; } ctx.sel=got; return nx(); } /* bot: Energia potrzebna do ataku, jak eFetch starego toru */
        if(k0==="basicP"&&cf38Old(ctx,p,"search")){ const L38=cf36Sel(p,ctx.c._S.search,ctx.dest==="bench"?Math.max(0,benchMax(p)-p.bench.length):99); /* ilosc jak stary tor: S.search.n, na Lawke ograniczona miejscem */ if(L38){ ctx.sel=L38; return nx(); } } /* cf11 3.8bot */ if(cf38Old(ctx,p,"tutor")&&ctx.c.sub==="Supporter"&&F31&&F31.or&&!ctx.c._S.search&&!ctx.c._S.draw&&!ctx.c._S.tutor.onPlay&&!ctx.c._S.tutor.onEvo){ ctx.sel=supTutL(p,ctx.c._S.tutor); return nx(); } /* cf11 3.8bot: Aarune – Supporter-tutor jak stary tor (supTutL) */ if(p.i!==H&&ctx.kind==="trainer"&&ctx.c&&ctx.c._S&&ctx.c._S.search&&(k0==="pokemon"||(F31&&F31.c==="P"&&!F31.or))){ const L36=cf36Sel(p,ctx.c._S.search,nmax); if(L36){ ctx.sel=L36; return nx(); } } /* cf11 3.6bot: bot = fetchP */ if(F31&&F31.c==="T"&&!F31.or&&p.i!==H&&ctx.c&&ctx.c._S&&ctx.c._S.tutor){ const Tu31=ctx.c._S.tutor; let L31; if(p.W.tpV) L31=supTutL(p,Tu31).filter(ok).slice(0,nmax); else { let b=null,bv=0; for(const d of p.deck){ if(!d||!ok(d)) continue; const v=cVal(p,d); if(v>bv){bv=v;b=d;} } L31=b?[b]:[]; } ctx.sel=L31; return nx(); } /* cf11 3.1: bot = selekcja tutora starego toru */
        if(F31&&F31.c==="P"&&!F31.or&&p.i!==H&&ctx.c&&ctx.c._S&&ctx.c._S.search){ const w31=wanted(p), got=[]; for(const nme of w31){ if(got.length>=nmax) break; const x=p.deck.find(d=>d&&d.n===nme&&ok(d)&&!got.includes(d)); if(x) got.push(x); } if(!got.length&&nmax>0&&all(p).length<4){ const x=p.deck.find(ok); if(x) got.push(x); } ctx.sel=got; return nx(); } /* cf11 3.1: bot = selekcja fetchP */
/* @endif */
        if(ctx.kind!=="attack") opts.sort((x,y)=>x.c.n.localeCompare(y.c.n));
/* @if cf11 */
        if(F31&&p.i!==H){ const w31=wanted(p); opts.sort((x,y)=>{ const a=w31.indexOf(x.c.n), b=w31.indexOf(y.c.n); return (a<0?99:a)-(b<0?99:b); }); } /* cf11 3.1: bot – remisy jak fetchP (kolejność wanted) */
        return fxAsk(p,ctx.kind==="attack"?`„${a.n}”: wybierz do ${nmax} ${nmax===1?"karty":"kart"} z talii`:`Wybierz ${k0==="pokemon"||k0==="basicP"||k0==="evo"||k0==="pokemonEx"||(F31&&F31.c==="P"&&!F31.or)?"Pokémona":"karty"} z talii (do ${nmax})`,opts,0,Math.min(nmax,opts.length),sel=>{ ctx.sel=sel.map(s=>s.c); nx(); }); }
/* @else */
        return fxAsk(p,ctx.kind==="attack"?`„${a.n}”: wybierz do ${nmax} ${nmax===1?"karty":"kart"} z talii`:`Wybierz ${k0==="pokemon"||k0==="basicP"||k0==="evo"||k0==="pokemonEx"?"Pokémona":"karty"} z talii (do ${nmax})`,opts,0,Math.min(nmax,opts.length),sel=>{ ctx.sel=sel.map(s=>s.c); nx(); }); }
/* @endif */
      case "move_card": { const sel=ctx.sel||[], top=[]; for(const x of sel){ const i=p.deck.indexOf(x); if(i>=0) p.deck.splice(i,1); else continue;
/* @if cf11 */
          if(q.to==="deck_top") top.push(x); else if(q.to==="bench"&&isBasic(x)&&p.bench.length<benchMax(p)) p.bench.push(put(p,x)); /* cf11 3.8bot */ else if(q.to==="discard") p.discard.push(x); else if(q.to==="bench") p.deck.push(x); /* 49: brak miejsca = karta zostaje w talii, nie na ręce */ else p.hand.push(x); }
/* @else */
          if(q.to==="deck_top") top.push(x); else if(q.to==="bench"&&isBasic(x)&&p.bench.length<benchMax(p)) p.bench.push(put(p,x)); else if(q.to==="discard") p.discard.push(x); else p.hand.push(x); }
/* @endif */
        if(top.length) p.deck.push(...top.reverse());
        const tx47=String((ctx.kind==="attack"?ctx.a&&ctx.a.e:ctx.kind==="ability"?ctx.f&&ctx.f.c&&(ctx.f.c.ab||[]).map(x=>x.e).join(" "):ctx.c&&ctx.c.e)||"");
        if(!ctx.noOpts&&sel.length&&p.i!==(opt.human||0)&&(q.to==="hand"||q.to==="deck_top")&&!/reveal/i.test(tx47)) lg&&lg(`… ${esc(p.name)} ${q.to==="hand"?"bierze z talii":"kładzie na wierzch talii"} ${sel.length} ${sel.length===1?"kartę":sel.length<5?"karty":"kart"}.`); /* karta nie każe pokazać: nie zdradzamy, co wziął rywal */
        else if(!ctx.noOpts) fxLog(!sel.length?"Nic nie bierzesz.":q.to==="deck_top"?`Kładziesz na wierzch talii: ${sel.map(nm).join(", ")} (pierwsza na samej górze).`:q.to==="discard"?`Odrzucasz z talii: ${sel.map(nm).join(", ")}.`:`Bierzesz: ${sel.map(nm).join(", ")}.`); ctx.sel=[]; ctx.noOpts=0; return nx(); }
/* @if !cf11 */
      case "switch_self": { if(!p.bench.length) return nx(); const old=p.act;
        return fxAsk(p,"Kto ma wejść na Aktywnego?",p.bench.map(g=>({f:g,c:g.c})),1,1,sel=>{ const b=sel[0].f; p.bench.splice(p.bench.indexOf(b),1); clearSt(p.act); lsEnd(p.act); (lsEnd(p.act),p.bench.push(p.act)); p.act=b; azFx(p,old,c); nx(); }); }
/* @else */
      case "switch_self": { const BL=q.filter&&q.filter.name_prefix?p.bench.filter(g=>g.c.n===q.filter.name_prefix||String(g.c.n||"").startsWith(q.filter.name_prefix+" ")):p.bench; if(!BL.length||!p.act) return nx(); const old=p.act; /* cf11 P2: filtr Ławki; fala2: atak bez Aktywnego/Ławki = brak zamiany */
        const BLs=(ctx.kind==="attack"&&p.i!==H)?BL.slice().sort((x,y)=>(y.c.hp||0)-(x.c.hp||0)).slice(0,1):BL; /* cf11 3.0: bot w ataku = stary tor (Ławka wg PŻ malejąco) */
        if(ctx.kind==="trainer"&&cf38Old(ctx,p)){ const b38=cf38SwPick(BL,p,o,!!(q.filter&&q.filter.name_prefix)); if(!b38&&window.CF38_OLD&&ctx.c._S.draw&&ctx.c._S.draw.surf){ draw(p,Math.max(0,5-p.hand.length)); return nx(); } /* OPCJA CF38_OLD: stary tor dobiera mimo braku zamiany (lamie „if you do”) */ if(b38){ const old38=p.act; p.bench.splice(p.bench.indexOf(b38),1); clearSt(p.act); lsEnd(p.act); (lsEnd(p.act),p.bench.push(p.act)); p.act=b38; lg&&lg(`… ${esc(p.name)}: Aktywny teraz ${nm(b38.c)}.`); azFx(p,old38,c); proseFx(p,b38); return nx(); } } /* brak atakujacego na Lawce: stary tor nie zamienia, ale dobiera (lamie „if you do”) – flow zostaje przy tekscie */ /* cf11 3.8bot: jak doSwitch/S.giov */ return fxAsk(p,"Kto ma wejść na Aktywnego?",BLs.map(g=>({f:g,c:g.c})),1,1,sel=>{ const b=sel[0].f; p.bench.splice(p.bench.indexOf(b),1); clearSt(p.act); lsEnd(p.act); (lsEnd(p.act),p.bench.push(p.act)); p.act=b; azFx(p,old,c); nx(); }); }
/* @endif */
      case "switch_gust": { if(!o.bench.length) return nx();
        const go=d=>{ o.bench.splice(o.bench.indexOf(d),1); (lsEnd(o.act),o.bench.push(o.act)); o.act=d; fxLog(`Wyciągasz ${nm(d.c)}.`); nx(); };
/* @if cf11 */
        if(p.i!==H){ const g36=cf36GustNo(ctx,p,o); if(g36===null) return nx(); /* cf11 3.6bot: bez celu gustPlan nic */ const d=g36||(o.act&&gustPlan(p,o))||o.bench[0]; return go(d); }
/* @else */
        if(p.i!==H){ const d=(o.act&&gustPlan(p,o))||o.bench[0]; return go(d); }
/* @endif */
        return pick("Którego Pokémona rywala wyciągnąć na Aktywnego?",o.bench.map(g=>({f:g,c:g.c})),1,1,sel=>go(sel[0].f)); }
    }
/* @if !cf11 */
    fxLog("… CardFlow: nieznany blok "+n.op); nx(); }
/* @else */
/* @if cf11 */
    if(CF11EVR.handles(n)) return CF11EVR.run(ctx,n,q,nx); /* cf11 P6a */ if(CF11MV.handles(n)) return CF11MV.run(ctx,n,q,nx); /* cf11 P3b */ if(n.op==="prize_mod") return CF11R.prizeMod(ctx,q,nx); if(n.op==="shuffle_into_deck") return cf49Shuf(ctx,q,nx,()=>CF11R.shuffleInto(ctx,q,nx)); /* cf11 P2 */
/* @else */
    if(CF11EVR.handles(n)) return CF11EVR.run(ctx,n,q,nx); /* cf11 P6a */ if(CF11MV.handles(n)) return CF11MV.run(ctx,n,q,nx); /* cf11 P3b */ if(n.op==="prize_mod") return CF11R.prizeMod(ctx,q,nx); if(n.op==="shuffle_into_deck") return CF11R.shuffleInto(ctx,q,nx); /* cf11 P2 */
/* @endif */
    if(ctx.phase==="L") return fxLsOp(ctx,n,q,nx); /* cf11 P5 */ fxLog("… CardFlow: nieznany blok "+n.op); nx(); }
/* @if cf11 */
  /* flow-cf11-41-eng-start */
/* flow-cf11-41-eng: wewnątrz domknięcia silnika (przed fxRun) */
/* ---- 41: wykonanie zgodne z TEKSTEM karty (człowiek: czytelne wybory, bot: funkcje starego toru ograniczone do kart dozwolonych tekstem) ---- */
function cf41NoShuf(fn){ const s0=shuffleArr; shuffleArr=function(a){ return a; }; try{ return fn(); } finally{ shuffleArr=s0; } }   /* tasowanie robi dopiero koniec efektu (jedno) */
const cf41RB=x=>!!(x&&(x.ex||x.mega||x._prizes>1));
const cf41CantPay=(p,c)=>{ const k=CF41.id(c); if(k!=="canari"&&k!=="box") return false; return p.hand.filter(Boolean).length-(p.hand.includes(c)?1:0)<(k==="box"?3:1); };   /* koszt obowiązkowy: za mało kart na ręce = nie można zagrać */
const cf41RR=(c,R)=>CF41.id(c)?Object.assign({},R,{t41:1}):R;   /* znacznik dla supRecL: filtr typu {F} z tekstu karty */
const cf41BoxL=p=>["Item","Tool","Supporter","Stadium"].map(k=>supTutL(p,{n:1,kinds:[k],name:""})[0]).filter(Boolean);
const cf41BoxHas=p=>cf41BoxL(p).length>0;
function cf41Take(p,L,from){ for(const x of L){ const i=from.indexOf(x); if(i>=0){ from.splice(i,1); p.hand.push(x); } } return L; }
function cf41Cost(ctx,p,k,nx,ok){   /* koszt „odrzuć k INNYCH kart z ręki”: obowiązkowy; costSkip = koszt już zapłacony przez stary tor (Przedmiot bota) */
  if(ctx.costSkip&&!ctx.c41paid){ ctx.c41paid=1; return ok(); }
  const hand=p.hand.filter(Boolean); if(hand.length<k){ fxLog(`… za mało kart w ręce, by zapłacić koszt (${k}) – karta nie działa.`); return nx(); }
  if(!ctx.hum){ const L0=hand.slice(); discardHandCost(p,k,null); fxLog(`… ${esc(p.name)} odrzuca z ręki ${k} ${plKart(k)} (koszt).`); return ok(); }
  return pick(`${nm(ctx.c)}: odrzuć ${k} ${k===1?"kartę":"karty"} z ręki (koszt – obowiązkowy)`,hand.map(x=>({c:x})),k,k,sel=>{ for(const s of sel){ p.hand.splice(p.hand.indexOf(s.c),1); p.discard.push(s.c); } fxLog(`Odrzucasz z ręki: ${sel.map(s=>nm(s.c)).join(", ")}.`); ok(); }); }
/* człowiek: jeden krok „weź z talii do max kart pasujących do pred” (min 0 = „nic”); then(L) po wyborze; brak pasujących = log i dalej */
function cf41Deck(ctx,p,title,pred,max,then){ const opts=p.deck.filter(x=>x&&pred(x)).sort((a,b)=>a.n.localeCompare(b.n)).map(x=>({c:x}));
  if(!opts.length){ fxLog(`W talii nie ma pasujących kart (${title.replace(/^[^:]*: /,"")}).`); return then([]); }
  return pick(title,opts,0,Math.min(max,opts.length),sel=>{ const L=sel.map(s=>s.c); cf41Take(p,L,p.deck); fxLog(L.length?`Bierzesz: ${L.map(nm).join(", ")}.`:"Nic nie bierzesz."); then(L); }); }
function cf41Steps(ctx,p,steps,nx){ const got=[]; const go=i=>{ if(i>=steps.length){ shuffleArr(p.deck,r); fxLog(`… ${esc(p.name)} tasuje talię.`); return nx(); } const s=steps[i]; if(!ctx.hum){ got.push(...s.bot()); return go(i+1); } cf41Deck(ctx,p,s.t,s.f,s.n||1,L=>{ got.push(...L); go(i+1); }); }; go(0); }
function cf41Recover(ctx,p,R,allow,title,nx){   /* Pokémony/Energie z kupki odrzuconych wg tekstu */
  if(ctx.hum){ const opts=p.discard.filter(x=>x&&allow(x)).map(x=>({c:x})); if(!opts.length){ fxLog("… na kupce odrzuconych nie ma pasujących kart – nic nie bierzesz."); return nx(); }
    return pick(title,opts,0,Math.min(R.n,opts.length),sel=>{ const L=sel.map(s=>s.c); cf41Take(p,L,p.discard); fxLog(L.length?`Bierzesz z kupki odrzuconych: ${L.map(nm).join(", ")}.`:"Nic nie bierzesz."); nx(); }); }
  const L=supRecL(p,Object.assign({},R,{t41:1})); cf41Take(p,L,p.discard); fxLog(`… bierze z kupki odrzuconych: ${L.map(nm).join(", ")||"nic"}.`); return nx(); }
function cf41Run(ctx,q,nx){ const p=ctx.p, c=ctx.c, S=c._S||{}, nme=nm(c), TY=t=>x=>x.c==="P"&&(x.t||[]).includes(t);
  switch(q.k){
    case "lana": return cf41Recover(ctx,p,{n:3,p:1,e:1,noRB:1},x=>(x.c==="P"&&!cf41RB(x))||!!x.basicE,`${nme}: wybierz do 3 kart (Pokémony bez Rule Box i/lub podstawowe Energie)`,nx);
    case "tarragon": return cf41Recover(ctx,p,{n:4,p:1,e:1,type:"Fighting"},x=>(x.c==="P"&&(x.t||[]).includes("Fighting"))||(!!x.basicE&&x._etype==="Fighting"),`${nme}: wybierz do 4 kart ({F}: Pokémony i/lub podstawowe Energie)`,nx);
    case "lantern": { const T2=["Fire","Lightning"];
      return cf41Steps(ctx,p,T2.map(t=>({t:`${nme}: wybierz podstawową Energię ${t==="Fire"?"{R} (Ogień)":"{L} (Błyskawica)"} (lub żadnej)`,f:x=>!!x.basicE&&x._etype===t,bot:()=>cf41NoShuf(()=>eFetch(p,0,[t]))})),nx); }
    case "box": return cf41Cost(ctx,p,3,nx,()=>{ const K=[["Item","Przedmiot"],["Tool","Narzędzie"],["Supporter","Supportera"],["Stadium","Stadion"]];
      cf41Steps(ctx,p,K.map(([k,pl])=>({t:`${nme}: wybierz ${pl} z talii (lub żadnego)`,f:x=>x.c==="T"&&x.sub===k,bot:()=>{ const x=supTutL(p,{n:1,kinds:[k],name:""})[0]; return x?cf41Take(p,[x],p.deck):[]; }})),nx); });
    case "canari": return cf41Cost(ctx,p,1,nx,()=>cf41Steps(ctx,p,[{t:`${nme}: wybierz do 4 Pokémonów {L} z talii`,f:TY("Lightning"),n:4,bot:()=>cf41NoShuf(()=>fetchP(p,S.search))}],nx));
    case "hilda": return cf41Steps(ctx,p,[{t:`${nme}: wybierz Pokémona Ewolucji z talii (lub żadnego)`,f:x=>x.c==="P"&&x.stage!=="Basic",bot:()=>wanted(p).length?cf41NoShuf(()=>fetchP(p,S.search)):[]},
      {t:`${nme}: wybierz Energię z talii (lub żadnej)`,f:x=>x.c==="E",bot:()=>needE(p)?cf41NoShuf(()=>eFetch(p,1)):[]}],nx);
    case "dawn": return cf41Steps(ctx,p,["Basic","Stage 1","Stage 2"].map(st=>({t:`${nme}: wybierz Pokémona ${st} z talii (lub żadnego)`,f:x=>x.c==="P"&&x.stage===st,bot:()=>{ const w=wanted(p), L=p.deck.filter(x=>x&&x.c==="P"&&x.stage===st), x=L.find(y=>w.includes(y.n))||L[0]; return x?cf41Take(p,[x],p.deck):[]; }})),nx);
    case "larry": { const h=p.hand.filter(Boolean); p.hand.length=0; p.discard.push(...h); fxLog(`… ${esc(p.name)} odrzuca rękę (${h.length} ${plKart(h.length)}).`);
      const tk=fl=>{ const L=p.deck.filter(x=>x&&fl(x)).sort((a,b)=>cVal(p,b)-cVal(p,a)); return L[0]?cf41Take(p,[L[0]],p.deck):[]; };
      return cf41Steps(ctx,p,[{t:`${nme}: wybierz Pokémona z talii (lub żadnego)`,f:x=>x.c==="P",bot:()=>tk(x=>x.c==="P")},{t:`${nme}: wybierz Supportera z talii (lub żadnego)`,f:x=>x.sub==="Supporter",bot:()=>tk(x=>x.sub==="Supporter")},
        {t:`${nme}: wybierz podstawową Energię z talii (lub żadnej)`,f:x=>!!x.basicE,bot:()=>cf41NoShuf(()=>eFetch(p,1))}],nx); }
  } return nx(); }
  /* flow-cf11-41-eng-end */
/* @endif */
/* @endif */
  function fxRun(ctx,list,done){ let i=0; const step=()=>{ if(i>=list.length) return done&&done(); const it=list[i++]; fxNode(ctx,it,step); }; step(); }
  /* ---- ATAK: faza 1 (obrażenia: rzuty, bonusy) przed zadaniem obrażeń; faza 2 (efekty) w miejscu xPost ---- */
/* @if cf11 */
  function fxAtk(p,o,f,b){ const a=b.a; if(!a||a._cp||a._fxp||!o.act) return null; const pl=fxPlan(p,f.c,"attack",a.n); if(!pl) return null; if(p.i===H&&a._g50===undefined&&o.bench.length>1&&pl.tree.some(it=>it.n.op==="damage_plus"&&(it.n.params||{}).o50==="drag")) return {ask:{fn:()=>pickOne(`„${a.n}”: którego Pokémona z Ławki rywala wyciągnąć?`,o.bench.map(d=>({f:d,c:d.c})),s1=>attack(p,o,Object.assign({},a,{_g50:o.bench.indexOf(s1.f)})))}}; /* 5.0: wybór człowieka dla fx.drag przed atakiem */
/* @else */
  function fxAtk(p,o,f,b){ const a=b.a; if(!a||a._cp||a._fxp||!o.act) return null; const pl=fxPlan(p,f.c,"attack",a.n); if(!pl) return null;
/* @endif */
/* @if !cf11 */
    const ctx={p,o,f,c:f.c,a,kind:"attack",name:a.n,X:a.base||0,h:0,n:0,touched:0,pl};
/* @else */
    const ctx={p,o,f,def:o.act,c:f.c,a,kind:"attack",name:a.n,X:a.base||0,h:0,n:0,touched:0,pl,hum:p.i===H,phase:"D"};
/* @endif */
    /* kontrola wstępna: liczniki „za każdy…” muszą być znane silnikowi, inaczej zostaje stary parser */
/* @if !cf11 */
    for(const it of pl.tree) { const bad=(function chk(L){ for(const x of L){ if(x.n.op==="damage_per"&&x.n.params.each!=="heads"&&eachCnt(`This attack does ${x.n.params.n} more damage for each ${x.n.params.each}.`,p,o,f)==null) return true; if(x.then&&chk(x.then)) return true; if(x.else&&chk(x.else)) return true; } return false; })([it]); if(bad){ window.FLOWX.warn(f.c,{name:a.n},"licznik „za każdy” nieznany silnikowi"); return null; } }
/* @else */
    for(const it of pl.tree) { const bad=(function chk(L){ for(const x of L){ if(x.n.op==="damage_per"&&x.n.params.each!=="heads"&&!x.n.params.scale&&eachCnt(`This attack does ${x.n.params.n} more damage for each ${x.n.params.each}.`,p,o,f)==null) return true; if(x.then&&chk(x.then)) return true; if(x.else&&chk(x.else)) return true; } return false; })([it]); if(bad){ window.FLOWX.warn(f.c,{name:a.n},"licznik „za każdy” nieznany silnikowi"); return null; } }
/* @endif */
    ctx.X=0; const D=pl.tree.filter(fxIsD);
/* @if cf11 */
    { const Q=CF11R.askD(ctx,D); if(Q) return {ask:Q}; } /* cf11 P2: pytanie `may` człowieka przed skutkami ubocznymi */
/* @endif */
    fxRun(ctx,D,()=>{});
/* @if !cf11 */
    b.x=dmgOf(f,Object.assign({},a,{e:"",base:ctx.X,bonus:0,times:0,cond:""}),o.act,p,o); /* e:"" – bonusy z tekstu liczy flow; dmgOf dolicza tylko Słabość/Odporność, Narzędzia, Stadiony */
/* @else */
    const _aDmg=Object.assign({},a,{e:"",base:ctx.X,bonus:0,times:0,cond:""}); if(ctx.noW) _aDmg._cfNoW=1; if(ctx.noR) _aDmg._cfNoR=1; if(ctx.pierce) _aDmg._cfPierce=1; /* cf11 top8a + ignore-fx */
    b.x=dmgOf(f,_aDmg,o.act,p,o); /* e:"" – bonusy z tekstu liczy flow; dmgOf dolicza tylko Słabość/Odporność, Narzędzia, Stadiony */
/* @endif */
    b.a=Object.assign({},a,{_fxp:ctx}); const U=window.FLOWX.used||(window.FLOWX.used={}); U[f.c.k+"|"+a.n]=(U[f.c.k+"|"+a.n]||0)+1;
/* @if !cf11 */
    return ctx; }
  function fxEff(p,o,f,a,done){ const ctx=a._fxp; fxRun(ctx,ctx.pl.tree.filter(x=>!fxIsD(x)),()=>done&&done()); }
/* @else */
    window.FLOWX.last=ctx; return ctx; }
  function fxEff(p,o,f,a,done){ const ctx=a._fxp; ctx.phase="E"; fxRun(ctx,ctx.pl.tree.filter(x=>!fxIsD(x)),()=>done&&done()); }
/* @endif */
  /* ---- TRENER (Item/Supporter): cały flow po zagraniu karty (karta już na kupce, log „zagrywasz” wypisany) ---- */
  function fxTrainerPlan(p,c){ if(!c||c.c!=="T"||!(c.sub==="Item"||c.sub==="Supporter")) return null; return fxPlan(p,c,"trainer",null); }
/* @if !cf11 */
  function fxTrainer(p,o,c,costSkip,done){ const pl=fxTrainerPlan(p,c); if(!pl) return false; const ctx={p,o,f:null,c,a:null,kind:"trainer",name:nm(c),X:0,h:0,n:0,pl,costSkip:!!costSkip,sel:[]};
/* @else */
  function fxTrainer(p,o,c,costSkip,done){ const pl=fxTrainerPlan(p,c); if(!pl) return false; fxReqMark(p,c); /* cf11 P4: once_per_turn */ const ctx={p,o,f:null,def:null,c,a:null,kind:"trainer",name:nm(c),X:0,h:0,n:0,pl,costSkip:!!costSkip,sel:[],hum:p.i===H,phase:"T"}; window.FLOWX.last=ctx;
/* @endif */
    const mv=[]; (function w(L){ for(const it of L){ mv.push(it.n); if(it.then) w(it.then); if(it.else) w(it.else); } })(pl.tree);
    const m=mv.find(x=>x.op==="move_card"); ctx.dest=m?m.params.to:"hand";
    const U=window.FLOWX.used||(window.FLOWX.used={}); U[c.k+"|"+c.n]=(U[c.k+"|"+c.n]||0)+1;
    fxRun(ctx,pl.tree,()=>done&&done()); return true; }

/* flow-4c-eng-end */
/* flow-4cplus-eng-start */
  /* ===== CardFlow 4C+: rejestr efektów trwających (przypiętych do INSTANCJI Pokémona), listenery, tarcze i blokady ===== */
  /* Wpis rejestru f.ls[]: {ev:"damaged", T:<tura rywala>, n, c:<karta w chwili zapisu>}; „do” = T (koniec najbliższej tury rywala),
     „ends_on” = lsEnd() (fix-lasting-ends: zejście na Ławkę, ewolucja/dewolucja) + c!==f.c (zmiana karty) + opuszczenie gry (instancja znika). */
/* @if !cf11 */
  function lsAdd(f,e){ f.ls=(f.ls||[]).filter(x=>x.ev!==e.ev); f.ls.push(e); }
  function lsFire(a,d){ for(const e of d.ls||[]){ if(e.ev==="damaged"&&e.T===T&&e.c===d.c){ a.dmg+=10*e.n; lg&&lg(`… ${nm(d.c)}: ${nm(a.c)} dostaje ${e.n} znaczników obrażeń.`); } } }
/* @else */
  function lsAdd(f,e){ f.ls=(f.ls||[]).filter(x=>(x.k||x.ev)!==(e.k||e.ev)&&(x.T1===undefined||x.T1>=T)); f.ls.push(e); } /* cf11 P5: klucz k, sprzątanie leniwe; stare wpisy (bez k/T1) jak dotąd */
  function lsFire(a,d){ lsFire0(a,d); lsFireGen(a,d); } /* cf11 P5 */
  function lsFire0(a,d){ for(const e of d.ls||[]){ if(e.ev==="damaged"&&e.T===T&&e.c===d.c){ a.dmg+=10*e.n; lg&&lg(`… ${nm(d.c)}: ${nm(a.c)} dostaje ${e.n} znaczników obrażeń.`); } } }
/* @endif */
  function fxListen(ctx,q,nx){ const f=ctx.f; if(f){ lsAdd(f,{ev:"damaged",T:T+1,n:q.n,c:f.c}); fxLog(`… ${nm(f.c)} odda ${q.n} znaczników obrażeń, jeśli oberwie w następnej turze.`); } return nx(); }
  function fxShield(ctx,q,nx){ const f=ctx.f; if(!f) return nx();
/* @if cf11 */
/* @if fix_karty2 */
    if(q.all||q.kind){ f.shield={a1:1,T:T+1,kind:q.kind||"all",fxo:q.all?1:0}; fxLog(`… ${nm(f.c)} jest chroniony w następnej turze rywala.`); }   /* cf11 3.5a: kind abil|evo|basic */
/* @else */
    if(q.all||q.kind){ f.shield={a1:1,T:T+1,kind:q.kind||"all"}; fxLog(`… ${nm(f.c)} jest chroniony w następnej turze rywala.`); }   /* cf11 3.5a: kind abil|evo|basic */
/* @endif */
/* @else */
    if(q.all){ f.shield={a1:1,T:T+1,kind:"all"}; fxLog(`… ${nm(f.c)} jest chroniony w następnej turze rywala.`); }
/* @endif */
    else { f.guard={T:T+1,n:q.less}; fxLog(`… ${nm(f.c)} dostanie w następnej turze o ${q.less} mniej obrażeń.`); }
    return nx(); }
  function fxDebuff(ctx,q,nx){ const d=ctx.o.act; if(d&&d.dmg<hpOf(d)&&!rocky(d)){ d.weak={T:T+1,n:q.lessDamage}; fxLog(`… ataki ${nm(d.c)} zadadzą w następnej turze o ${q.lessDamage} mniej.`); } return nx(); }
  function fxLockDef(ctx,q,nx){ const o=ctx.o, d=o.act;
/* @if fix_karty2 */
    if(q.what==="retreat"){ if(d&&d.dmg<hpOf(d)&&!rocky(d)){ d.trap={ret:T+1,T:-1,n:0}; fxLog(`… ${nm(d.c)} nie może się wycofać w następnej turze.`); } }
/* @else */
    if(q.what==="retreat"){ if(d&&d.dmg<hpOf(d)){ d.trap={ret:T+1,T:-1,n:0}; fxLog(`… ${nm(d.c)} nie może się wycofać w następnej turze.`); } }
/* @endif */
/* @if cf11 */
    else if(q.what==="status"||q.what==="move_counters"||q.what==="tool_effects"){ if(d&&d.dmg<hpOf(d)&&!rocky(d)){ d.cfLk=d.cfLk||{}; d.cfLk[q.what]=T+1; fxLog(`… ${nm(d.c)}: blokada ${q.what} w następnej turze.`); } } /* cf11 top8d */
/* @endif */
    else if(d&&!rocky(d)){ d.rest=T-1; d.restA="all"; fxLog(`… w następnej turze ${nm(d.c)} nie może atakować.`); }
    return nx(); }

/* flow-4cplus-eng-end */
/* flow-4f-eng-start */
  /* ===== CardFlow 4F: rejestr aktywnych reguł (Stadion, Narzędzie, zdolność ciągła) sprawdzany w punktach kontroli silnika =====
     Tylko karty z zatwierdzonym zapisanym flow albo z listy FLOWX.rtest przy W.flowOn / ?flowOn=1. Dla takich kart stary tor (regexy na tekście: _sup, ab[].e, tool.e, nazwa Stadionu)
     jest na czas sprawdzenia „zamaskowany” (RUL.mask), więc reguła działa raz – przez flow. Pozostałe karty: stary tor bez zmian. */
  const RUL_PB={c:{n:"?",t:[],stage:"Basic"},e:[],att:[],dmg:0,__bench:1};
  const RUL_WH={damage:["damage"],"damage+effects":["damage","effects","damage_counters","status"],effects:["effects","damage_counters","status"],damage_counters:["damage_counters"]};
/* @if cf11 */
  const RUL_FROM_MAP={attacks:["attack_effect"],abilities:["ability"],supporters:["supporter"],items:["item"],trainers:["trainer","supporter","item","tool","stadium"],all:["any"]}; /* cf11 prevent-fx */
  function rulFromKinds(from,exclDmg){ const out=new Set(); const ex=exclDmg!==false; for(const f of (Array.isArray(from)?from:[])){ if(f==="attacks"){ if(!ex) out.add("attack_damage"); out.add("attack_effect"); } else for(const k of (RUL_FROM_MAP[f]||[])) out.add(k); } return out.size?[...out]:["any"]; } /* cf11 prevent-fx */
/* @endif */
  const RUL_ST={poison:"poisoned",burn:"burned",asleep:"asleep",confused:"confused",paralyzed:"paralyzed"};
  const RUL={
/* @if cf11 */
    armed(){ const X=FLOWX; if(!X||!X.ruleOf) return false; if(X.flag){ this._hm=null; this._khp=this._kad=this._kac=true; return true; } for(let i=0;i<P.length;i++){ const q=P[i]; if(q&&q.W&&q.W.flowOn){ this._hm=null; this._khp=this._kad=this._kac=true; return true; } } const S=X.saved; if(!S.size) return false; const W=X.__w36; if(W!==undefined&&W.S===S&&this._av===W.sv&&this._az===S.size) return this._ar; return this._rb(X); },
    /* profil reguł partii: hm[op] = Set(what) po wszystkich kartach z regułą w obu taliach (nadzbiór tego, co bywa w grze); null = bez skrótu (tryb testowy) */
    hasOp(op,what){ const H=this._hm; if(H===null) return true; if(H===undefined){ if(!this.armed()) return false; return this._hm===null||this.hasOp(op,what); } const s=H[op]; return s!==undefined&&(what===undefined?s.size>0:s.has(what)); },
    _rb(X){ const S=X.saved; let on=false, hm=null; const z=RUL35._pk(); if(!this._g()||this._gf||!z||z._RK.size<6) on=true; /* mało reguł (testy, Lab): bez skrótu po taliach */ else { hm={}; for(let i=0;i<P.length&&!(hm===null);i++){ const q=P[i]; if(!q||!q.S||!q.S.list){ hm=null; on=true; break; } for(const c of q.S.list){ if(!(c&&typeof c==="object"&&S.has(c.k))) continue; const r=this.own(c,null); if(!r||!r.rules||!r.rules.length) continue; on=true; for(const x of r.rules){ const R=x.R||{}; const o=String(R.op); (hm[o]||(hm[o]=new Set())).add(String(R.what)); if(R.s35&&R.op==="add"){ const a=hm.s35add||(hm.s35add=new Set()); a.add(String(R.what)); } } } } if(!on) hm={}; }
      const W=X.__w36; this._av=W.sv; this._az=S.size; this._ar=on; this._hm=hm; const sa=hm&&hm.s35add; this._khp=!hm||(sa!==undefined&&sa.has("hp")); this._kad=!hm||(sa!==undefined&&sa.has("attack_damage")); this._kac=!hm||(sa!==undefined&&sa.has("attack_cost")); return on; },
/* @else */
    armed(){ const X=window.FLOWX; if(!X||!X.ruleOf) return false; if(X.saved.size||X.flag) return true; for(const q of P) if(q&&q.W&&q.W.flowOn) return true; return false; },
/* @endif */
/* @if cf11 */
    fromKinds(from,exclDmg){ return rulFromKinds(from,exclDmg); }, /* cf11 prevent-fx */
/* @endif */
/* @if cf11 */
    _gen:0, _gf:0,
    /* 36pas: stempel „stanu zapisanych reguł” – zmienia się przy zapisie do FLOWX.saved, zmianie rozmiaru saved/rtest, X.flag albo W.flowOn */
    _g(){ const X=FLOWX; if(!X||!X.saved) return false; const S=X.saved, W=X.__w36||(X.__w36={sv:0,gen:0}); /* stan wspólny dla wszystkich partii na stronie (RUL powstaje na nowo w każdej partii; pamięć kart __ro jest wspólna) */
      if(S.__w36!==1){ S.__w36=1; for(const m of ["set","delete","clear"]){ const o=S[m]; S[m]=function(){ W.sv++; return o.apply(this,arguments); }; } }
      let fo=X.flag?1:0; for(let i=0;i<P.length;i++){ const q=P[i]; if(q&&q.W&&q.W.flowOn) fo|=2<<i; } const rz=X.rtest?X.rtest.size:0;
      if(W.S!==S||W.v!==W.sv||W.z!==S.size||W.f!==fo||W.r!==rz){ W.S=S; W.v=W.sv; W.z=S.size; W.f=fo; W.r=rz; W.gen++; } this._gen=W.gen; this._gf=fo; return true; },
    own(c,q){ if(!c) return null; if(!this._g()||this._gf) return this.own0(c,q); const m=c.__ro; if(m!==undefined&&m.g===this._gen) return m.r; const r=this.own0(c,q); c.__ro={g:this._gen,r}; return r; },
    insts(){ if(!this._g()||this._gf) return this.insts0(); const g=this._gen, out=[], self=this, ow=c=>{ let m=c.__ro; if(m===undefined||m.g!==g) m=c.__ro={g,r:self.own0(c,null)}; return m.r; };
      if(STAD&&STAD.c){ const r=ow(STAD.c); if(r) for(const x of r.rules) if(x.kind==="stadium") out.push({R:x.R,po:STAD.p,bf:null,c:STAD.c,kind:"stadium",names:r.names}); }
      for(let i=0;i<P.length;i++){ const q=P[i]; if(!q) continue; const a=q.act, b=q.bench; let f=a, k=-1; if(!f){ k=0; f=b[0]; }
        while(f){ if(f.tool){ const r=ow(f.tool); if(r) for(const x of r.rules) if(x.kind==="tool") out.push({R:x.R,po:q,bf:f,c:f.tool,kind:"tool",names:r.names}); }
          const r=ow(f.c); if(r&&!wtOff(f)) for(const x of r.rules){ if(x.kind!=="ability") continue; if(x.trig==="self_in_active"&&q.act!==f) continue; if(x.trig==="self_on_bench"&&!b.includes(f)) continue; out.push({R:x.R,po:q,bf:f,c:f.c,kind:"ability",names:r.names}); }
          k++; f=b[k]; } }
      return out; },
    own0(c,q){ const X=FLOWX; if(!c) return null; const sv=X.saved.get(c.k); if(!sv&&!(((q&&q.W&&q.W.flowOn)||X.flag)&&X.rtest.has(c.k))) return null; const r=X.ruleOf(c,sv||null); return r&&r.ok?r:null; },
/* @else */
    own(c,q){ const X=window.FLOWX; if(!c) return null; const sv=X.saved.get(c.k); if(!sv&&!(((q&&q.W&&q.W.flowOn)||X.flag)&&X.rtest.has(c.k))) return null; const r=X.ruleOf(c,sv||null); return r&&r.ok?r:null; },
/* @endif */
    ownerOf(f){ return P.find(q=>q&&all(q).includes(f))||null; },
    /* aktywne reguły: [{R,po,bf,c,kind,names}] */
/* @if cf11 */
    insts0(){ const out=[];
/* @else */
    insts(){ const out=[];
/* @endif */
      if(STAD&&STAD.c){ const r=this.own(STAD.c,STAD.p); if(r) for(const x of r.rules) if(x.kind==="stadium") out.push({R:x.R,po:STAD.p,bf:null,c:STAD.c,kind:"stadium",names:r.names}); }
      for(const q of P){ if(!q) continue; for(const f of all(q)){
        if(f.tool){ const r=this.own(f.tool,q); if(r) for(const x of r.rules) if(x.kind==="tool") out.push({R:x.R,po:q,bf:f,c:f.tool,kind:"tool",names:r.names}); }
        if(!wtOff(f)){ const r=this.own(f.c,q); if(r) for(const x of r.rules){ if(x.kind!=="ability") continue; if(x.trig==="self_in_active"&&q.act!==f) continue; if(x.trig==="self_on_bench"&&!q.bench.includes(f)) continue; out.push({R:x.R,po:q,bf:f,c:f.c,kind:"ability",names:r.names}); } } } }
      return out; },
    /* maskowanie starego toru dla kart prowadzonych przez flow (tylko na czas fn) */
    mask(fn){ if(!this.armed()) return fn(); const L=this.insts(); if(!L.length) return fn(); const undo=[], seen=new Set();
      try{ for(const I of L){ if(seen.has(I.c)&&I.kind!=="tool") continue; seen.add(I.c);
/* @if cf11 */
          if(I.kind==="stadium"){ const sv=STAD.c; const m0=sv.__mk0; STAD.c=m0!==undefined?m0:(sv.__mk0=Object.assign({},sv,{n:"\u0001"+sv.n,e:"",_sup:"",_tx:"",__mk0:undefined})); undo.push(()=>{ STAD.c=sv; }); } /* noc45 */
/* @else */
          if(I.kind==="stadium"){ const sv=STAD.c; STAD.c=Object.assign({},sv,{n:"\u0001"+sv.n,e:"",_sup:"",_tx:""}); undo.push(()=>{ STAD.c=sv; }); }
/* @endif */
          else if(I.kind==="tool"){ const t=I.c, e0=t.e, s0=t._sup; t.e=""; t._sup=""; undo.push(()=>{ t.e=e0; t._sup=s0; }); }
/* @if cf11 */
          else { const c=I.c, ab0=c.ab, s0=c._sup; let mk=c.__mk1; if(mk===undefined||mk.a!==ab0||mk.n!==I.names) mk=c.__mk1={a:ab0,n:I.names,ab:(ab0||[]).map(a=>I.names.has(a.n)?Object.assign({},a,{e:""}):a),s:null}; if(mk.s===null) mk.s=mk.ab.map(a=>a.e||"").join(" "); c.ab=mk.ab; c._sup=mk.s; c.__sup0=s0; /* noc45 */ undo.push(()=>{ c.ab=ab0; c._sup=s0; c.__sup0=undefined; }); /* 36pas */ } }
/* @else */
          else { const c=I.c, ab0=c.ab, s0=c._sup; c.ab=(c.ab||[]).map(a=>I.names.has(a.n)?Object.assign({},a,{e:""}):a); c._sup=c.ab.map(a=>a.e||"").join(" "); undo.push(()=>{ c.ab=ab0; c._sup=s0; }); } }
/* @endif */
        return fn(); }
      finally{ for(let i=undo.length-1;i>=0;i--) undo[i](); } },
    /* predykaty filtrów */
    fOk(k,f){ const c=f.c||{}; const rb=()=>c.ex||c.mega||/ V(?:STAR|MAX)?$/.test(c.n||"")||/^Radiant /.test(c.n||"");
      switch(true){ case k==="norb": return !rb(); case k==="specialE": return eCards(f).some(e=>!e.basicE); case k==="tool": return !!f.tool; case k==="hasAbility": return (c.ab||[]).length>0&&!wtOff(f);
        case k==="v": return / V(?:STAR|MAX)?$/.test(c.n||""); case k==="exv": return !!(c.ex||c.mega)||/ V(?:STAR|MAX)?$/.test(c.n||""); case k==="mega": return !!c.mega||/^Mega /.test(c.n||""); case k==="tera": return !!c.tera;
        case k==="basic": return c.stage==="Basic"; case k==="stage1": return c.stage==="Stage 1"; case k==="stage2": return c.stage==="Stage 2"; case k==="evo": return !!c.stage&&c.stage!=="Basic"; case k==="ex": return !!(c.ex||c.mega);
        case k==="energy:any": return (f.e||[]).length>0; case /^energy:[A-Z]$/.test(k): return (f.e||[]).includes(SYMT[k[7]]); case /^energy_le:/.test(k): return (f.e||[]).length<=+k.slice(10);
        case /^type:/.test(k): return k.slice(5).split("|").some(L=>(c.t||[]).includes(SYMT[L])); case /^name:/.test(k): return (c.n||"").startsWith(k.slice(5).replace(/'s$/,"")+"'s "); }
      return false; },
    zoneOk(z,tp,tf){ if(z==="any") return true; if(z==="active") return tp.act===tf; return tf===RUL_PB||tp.bench.includes(tf); },
/* @if cf11 */
    condOk(I){ const c=I.R.cond; if(!c) return true; if(c.k==="c35") return RUL35.ok(I,c.a,{s:I.bf,so:I.po},I); /* 35c */ if(c.k==="self_tool") return !!(I.bf&&I.bf.tool); if(c.k==="opp_has_ex") return all(P[1-I.po.i]).some(g=>g.c.ex||g.c.mega); return false; },
/* @else */
    condOk(I){ const c=I.R.cond; if(!c) return true; if(c.k==="self_tool") return !!(I.bf&&I.bf.tool); if(c.k==="opp_has_ex") return all(P[1-I.po.i]).some(g=>g.c.ex||g.c.mega); return false; },
/* @endif */
    tmatch(I,tp,tf){ const T0=I.R.target; if(!T0) return false; if(T0.self) return !!I.bf&&tf===I.bf; if(!tp||!tf) return false;
      if(T0.owner==="self"&&tp!==I.po) return false; if(T0.owner==="opp"&&tp===I.po) return false; if(!this.zoneOk(T0.zone||"any",tp,tf)) return false;
      if(tf===RUL_PB) return !(T0.filt||[]).length; for(const k of T0.filt||[]) if(!this.fOk(k,tf)) return false; return true; },
    smatch(I,tp,src){ const S0=I.R.source; if(!S0) return true; const ks=S0.kinds||["any"]; if(!ks.includes("any")&&!(src&&ks.includes(src.kind))) return false;
      if(S0.owner==="opp_of_target"&&!(src&&src.pl&&tp&&src.pl!==tp)) return false; if(S0.owner==="same_as_target"&&!(src&&src.pl===tp)) return false;
      if(S0.self){ if(!(src&&src.f&&I.bf===src.f)) return false; }
      if(S0.zone==="active"&&!(src&&src.f&&src.pl&&src.pl.act===src.f)) return false;
      for(const k of S0.filt||[]){ if(!(src&&src.f&&this.fOk(k,src.f))) return false; } return true; },
    /* które reguły (prevent/reduce) dotyczą zapytania */
/* @if cf11 */
    q(what,tp,tf,src){ const out=[]; if(!this.hasOp("prevent")&&!this.hasOp("reduce")) return out; for(const I of this.insts()){ const R=I.R; if(R.op!=="prevent"&&R.op!=="reduce") continue; if(R.op==="reduce"&&(what!=="damage"||R.what!=="damage")) continue; /* 36pas */
/* @else */
    q(what,tp,tf,src){ const out=[]; for(const I of this.insts()){ const R=I.R; if(R.op!=="prevent"&&R.op!=="reduce") continue; if(R.op==="reduce"&&what!=="damage") continue;
/* @endif */
        if(R.op==="prevent"&&!(RUL_WH[R.what]||[]).includes(what)) continue; if(!this.condOk(I)||!this.tmatch(I,tp,tf)||!this.smatch(I,tp,src)) continue; out.push(I); } return out; },
    /* bramka „zapobiegaj”: zwraca instancję blokującą albo null */
    gate(what,o){ if(!this.armed()) return null; const L=this.q(what,o.tp,o.tf,o.src); for(const I of L) if(I.R.op==="prevent") return I; return null; },
    /* obrażenia z ataku: x → po regułach (prevent=0, reduce −n); wołane po starym torze (zamaskowanym) */
    dmg(x,f,a,d,p,o){ if(!(x>0)||!d) return x; const tp=this.ownerOf(d); if(!tp) return x; const L=this.q("damage",tp,d,{kind:"attack_damage",pl:p,f}); if(!L.length) return x;
      let red=0; for(const I of L){ if(I.R.op==="prevent"){ if(I.R.dmgGe!=null&&x<I.R.dmgGe) continue; return 0; } if(I.R.op==="reduce") red+=I.R.n; } return Math.max(0,x-red); },
    /* zakazy: retreat / evolve / attack / attach (cel: Pokémon) */
/* @if cf11 */
    cant(what,o){ if(!this.armed()||!this.hasOp("cant",what)) return false; for(const I of this.insts()){ const R=I.R; if(R.op!=="cant"||R.what!==what||!this.condOk(I)) continue; if(this.tmatch(I,o.tp,o.tf)) return true; } return false; },
/* @else */
    cant(what,o){ if(!this.armed()) return false; for(const I of this.insts()){ const R=I.R; if(R.op!=="cant"||R.what!==what||!this.condOk(I)) continue; if(this.tmatch(I,o.tp,o.tf)) return true; } return false; },
/* @endif */
    cantAtk(f){ if(!this.armed()) return false; const tp=this.ownerOf(f); return !!tp&&this.cant("attack",{tp,tf:f}); },
    /* zakaz zagrania karty z ręki: kind = Item|Tool|Stadium|Supporter|ACE */
/* @if cf11 */
    cantPlay(p,kind){ if(!this.armed()||!this.hasOp("cant","play_card")) return false; for(const I of this.insts()){ const R=I.R; if(R.op!=="cant"||R.what!=="play_card"||!R.kinds.includes(kind)||!this.condOk(I)) continue; const ow=R.target.owner; if(ow==="opp"&&p===I.po) continue; if(ow==="self"&&p!==I.po) continue; return true; } return false; },
/* @else */
    cantPlay(p,kind){ if(!this.armed()) return false; for(const I of this.insts()){ const R=I.R; if(R.op!=="cant"||R.what!=="play_card"||!R.kinds.includes(kind)||!this.condOk(I)) continue; const ow=R.target.owner; if(ow==="opp"&&p===I.po) continue; if(ow==="self"&&p!==I.po) continue; return true; } return false; },
/* @endif */
    /* koszt wycofania */
/* @if cf11 */
    rc(f,cost){ if(!this.armed()||!(cost>0)||!this.hasOp("reduce","retreat_cost")) return cost; const tp=this.ownerOf(f); if(!tp) return cost; for(const I of this.insts()){ const R=I.R; if(R.op!=="reduce"||R.what!=="retreat_cost"||!this.condOk(I)) continue; if(this.tmatch(I,tp,f)) cost=Math.max(0,cost-R.n); } return cost; },
/* @else */
    rc(f,cost){ if(!this.armed()||!(cost>0)) return cost; const tp=this.ownerOf(f); if(!tp) return cost; for(const I of this.insts()){ const R=I.R; if(R.op!=="reduce"||R.what!=="retreat_cost"||!this.condOk(I)) continue; if(this.tmatch(I,tp,f)) cost=Math.max(0,cost-R.n); } return cost; },
/* @endif */
/* @if cf11 */
    /* globalny zakaz regułowy bez celu jednostkowego (np. move_counters, tool_effects) */
    cantAny(what){ if(!this.armed()||!this.hasOp("cant",what)) return false; for(const I of this.insts()){ const R=I.R; if(R.op==="cant"&&R.what===what&&this.condOk(I)) return true; } return false; }, /* cf11 top8d */
/* @endif */
    /* Stany Specjalne: czy stan jest zablokowany regułą (poison/burn/asleep/confused/paralyzed) */
/* @if !cf11 */
    stBlocked(f,c){ if(!this.armed()) return false; const tp=this.ownerOf(f); if(!tp) return false; const nm2=RUL_ST[c]; for(const I of this.insts()){ const R=I.R; if(R.op!=="cant"||R.what!=="status"||!this.condOk(I)) continue; if(!(R.sts.includes("all")||R.sts.includes(nm2))) continue; if(this.tmatch(I,tp,f)) return I; } return null; }
/* @else */
/* @if cf11 */
    stBlocked(f,c){ if(!this.armed()||!this.hasOp("cant","status")) return false; const tp=this.ownerOf(f); if(!tp) return false; const nm2=RUL_ST[c]; for(const I of this.insts()){ const R=I.R; if(R.op!=="cant"||R.what!=="status"||!this.condOk(I)) continue; if(R.sts&&!(R.sts.includes("all")||R.sts.includes(nm2))) continue; if(this.tmatch(I,tp,f)) return I; } return null; } /* cf11 top8d */
/* @else */
    stBlocked(f,c){ if(!this.armed()) return false; const tp=this.ownerOf(f); if(!tp) return false; const nm2=RUL_ST[c]; for(const I of this.insts()){ const R=I.R; if(R.op!=="cant"||R.what!=="status"||!this.condOk(I)) continue; if(R.sts&&!(R.sts.includes("all")||R.sts.includes(nm2))) continue; if(this.tmatch(I,tp,f)) return I; } return null; } /* cf11 top8d */
/* @endif */
/* @endif */
  };
  /* ---- punkty kontroli: stary tor + reguły (nazwy …0 = stary kod) ---- */
  function dmgOf(f,a,d,p,o){ if(!RUL.armed()) return dmgOf0(f,a,d,p,o); const x=RUL.mask(()=>dmgOf0(f,a,d,p,o)); return RUL.dmg(x,f,a,d,p,o); }
/* @if cf11 */
  /* flow-cf11-35c-eng-start */
  /* ===== CardFlow 3.5c: silnik reguł s35 (HP, premie do obrażeń, koszt ataku). Wstawiane do domknięcia gry po `function dmgOf(`; M35 zadeklarowane przy toolFx. =====
     Stary odpowiednik jest maskowany tylko na czas wywołania (RUL.mask; Narzędzia: M35 → toolFx = {}, bo toolFx ma pamięć podręczną c._tfx; Energie: tekst i nazwa karty). */
  const RUL35={
    curL:null, _fx:null,
    /* globalna bramka: czy jakikolwiek zapisany flow ma regułę s35 (skan przy zmianie rozmiaru zbioru; reguła zwalidowana przez fxrCheck też włącza). Bez reguł s35 haki kosztują jedno porównanie. */
    on(){ const C=(RUL35._c||(RUL35._c=window.CF11T35C)); if(C&&C.seen) return true; let X=this._fx; if(!X){ X=this._fx=FLOWX; if(!X) return false; } const a=X.saved.size; if(this._ga!==a){ this._ga=a; let on=false; for(const fl of X.saved.values()){ if(!fl||!fl.effects) continue; for(const e of fl.effects){ if(e.nodes&&e.nodes.some(n=>n.cat==="rule"&&n.params&&n.params.s35)){ on=true; break; } } if(on) break; } this._go=on; } return this._go||(RUL35._c||(RUL35._c=window.CF11T35C)).seen===true; },
    own2(c,f){ const X=FLOWX; if(!c||!X||!X.saved) return null; const sv=X.saved.get(c.k); if(!sv){ const q=f&&f.owner&&typeof f.owner==="object"?f.owner:null; if(!(((q&&q.W&&q.W.flowOn)||X.flag)&&X.rtest.has(c.k))) return null; } const r=X.ruleOf(c,sv||null); return r&&r.ok?r:null; },
    /* tania odpowiedź: czy Stadion, Narzędzie albo Energia TEGO Pokémona ma regułę s35 o danym `what` (f=null: tylko Stadion) */
    pre(f,what){ if(STAD&&STAD.c){ const r=this.own2(STAD.c,null); if(r&&this.has(r,what)) return true; }
      if(!f) return false; if(f.tool){ const r=this.own2(f.tool,f); if(r&&this.has(r,what)) return true; }
      if(this.eOn()&&f.att) for(const e of f.att){ if(!e||e.c!=="E"||e.basicE) continue; const r=this.own2(e,f); if(r&&this.has(r,what)) return true; }
      return false; },
    /* PERF: zbiory ze zapisanych flow (nadzbiór: surowe węzły, bez walidacji) — `any(what)` false => żadna zapisana karta nie ma reguły s35 add o tym `what`, więc źródła/instancje można pominąć.
       Unieważnianie: zapisy do FLOWX.saved (set/delete/clear) podbijają __v35; rozmiar zbioru jak w on(); X.flag albo W.flowOn któregoś gracza (karty testowe z rtest poza saved) wyłączają skrót (zwraca „możliwe”). */
    _pk(){ const X=this._fx||(this._fx=FLOWX); if(!X) return null; const S=X.saved; if(!S||X.flag) return null; for(let i=0;i<P.length;i++){ const q=P[i]; if(q&&q.W&&q.W.flowOn) return null; }
      if(X.__s35!==S){ X.__s35=S; X.__v35=(X.__v35||0)+1; for(const m of ["set","delete","clear"]){ const o=S[m]; S[m]=function(){ X.__v35++; return o.apply(this,arguments); }; } }
      if(this._pv!==X.__v35||this._ps!==S.size){ this._pv=X.__v35; this._ps=S.size; const K=new Set(), EK=new Set(), RK=new Set(); let Sa=false;
        for(const [k,fl] of S){ if(!fl||!fl.effects) continue; try{ const r=X.ruleOf({k},fl); if(r&&r.ok&&r.rules.length) RK.add(k); }catch(e){ RK.add(k); } for(const e of fl.effects){ if(e.kind==="energy") EK.add(k); for(const n of e.nodes||[]){ const R=n&&n.params; if(n.cat==="rule"&&R&&R.s35){ Sa=true; if(R.op==="add") K.add(R.what); } } } }
        this._K=K; this._EK=EK; this._RK=RK; this._S=Sa; }
      return this; },
    any(what){ const H=RUL._hm; if(H) { const a=H.s35add; return a!==undefined&&a.has(String(what)); } const z=this._pk(); return !z||z._K.has(what); }, /* Noc45: profil partii */
    has(r,what){ for(const x of r.rules) if(x.R.s35&&x.R.op==="add"&&x.R.what===what) return true; return false; },
    /* czy jakakolwiek zapisana karta Energii ma regułę (pamięć po rozmiarze zbioru) */
    eOn(){ const X=FLOWX, a=X.saved.size, b=X.rtest.size, c=X.flag?1:0; if(this._ea!==a||this._eb!==b||this._ec!==c){ this._ea=a; this._eb=b; this._ec=c; let on=false; for(const fl of X.saved.values()){ if(fl&&fl.effects&&fl.effects.some(e=>e.kind==="energy")){ on=true; break; } } if(!on&&(X.flag||b)) on=true; this._eo=on; } return this._eo; },
    /* źródła s35 (Stadion, Narzędzie, Energie) Pokémona f z regułą o danym `what` → [instancje] albo null; tanie: bez insts() */
    srcs(f,what){ let L=null, po=null; const get=()=>po||(po=ownP(f));
      const take=(r,c,kind,bf,q)=>{ for(const x of r.rules) if(x.R.s35&&x.R.op==="add"&&x.R.what===what){ (L=L||[]).push({R:x.R,po:q,bf,c,kind,names:r.names}); } };
      if(STAD&&STAD.c){ const r=this.own2(STAD.c,null); if(r) take(r,STAD.c,"stadium",null,STAD.p); }
      if(f.tool){ const r=this.own2(f.tool,f); if(r&&!toolOff(f.tool)) take(r,f.tool,"tool",f,get()); }
      if(this.eOn()&&f.att) for(const e of f.att){ if(!e||e.c!=="E"||e.basicE) continue; const r=this.own2(e,f); if(r) take(r,e,"energy",f,get()); }
      return L; },
    /* maska tylko na źródła L (hpOf0/cAdj0 zależą wyłącznie od Stadionu/Narzędzia/Energii tego Pokémona) */
    maskSrc(L,fn){ const un=[]; try{ for(const I of L){ if(I.kind==="stadium"){ if(STAD&&STAD.c&&!STAD.c.__m35){ const sv=STAD.c; STAD.c=Object.assign({},sv,{n:"\u0001"+sv.n,e:"",_sup:"",_tx:"",__m35:1}); un.push(()=>{ STAD.c=sv; }); } }
          else if(I.kind==="tool"){ if(!M35.has(I.c)){ M35.add(I.c); un.push(()=>M35.delete(I.c)); } }
          else { const c=I.c; if(!c.__m35){ const e0=c.e, n0=c.n, s0=c._sup; c.e=""; c._sup=""; c.n="\u0001"+n0; c.__m35=1; un.push(()=>{ c.e=e0; c.n=n0; c._sup=s0; delete c.__m35; }); } } }
        return fn(); } finally{ for(let i=un.length-1;i>=0;i--) un[i](); } },
    atom(t,S,I){ const s=S.s, c=s&&s.c||{};
      switch(t.w){
        case "sh": return !!I.bf&&s===I.bf;
        case "sown": return S.so===I.po;
        case "sname": return (c.n||"").startsWith(t.v+" ");
        case "spoison": return !!stOf(s).poison;
        case "snorb": return RUL.fOk("norb",s);
        case "stype": return (c.t||[]).includes(SYMT[t.v]);
        case "sevo": return !!c.stage&&c.stage!=="Basic";
        case "sstage": return c.stage===t.v;
        case "stera": return !!c.tera;
        case "sfuture": return /^Iron |Miraidon/.test(c.n||"");
        case "snot": return c.n!==t.v;
        case "anyd": return true; /* 36pas: stary tor (eAtk) liczy premię Energii bez względu na cel (ocena Boss's Orders) */
        case "dexh": return !!(S.d&&(S.d.c.ex||S.d.c.mega)); /* 36pas: jak stary tor – Brave Bangle liczy się też dla celu hipotetycznego (Ława: ocena Boss's Orders) */
        case "dex": return !!(S.d&&S.d===S.o.act&&(S.d.c.ex||S.d.c.mega));
        case "prz": { const q=I.po, o=q&&P[1-q.i]; return !!(q&&o&&q.prizes.length>o.prizes.length); } }
      return false; },
    ok(I,a,S){ for(const t of a) if(!this.atom(t,S,I)) return false; return true; },
    /* HP: suma n reguł hp pasujących do Pokémona f */
    hpAdd(f){ if(!RUL.armed()||!RUL._khp) return 0; const L=RUL.insts(); let s=0; const so=ownP(f); for(const I of L){ const R=I.R; if(R.s35&&R.op==="add"&&R.what==="hp"&&this.ok(I,R.a,{s:f,so},I)) s+=R.n; } return s; },
    /* premie do obrażeń: wołane z dmgOf0 (przed Słabością), w masce RUL.mask */
    dmg(f,a,d,p,o){ if(!o||!RUL.armed()||!RUL._kad||!this.on()) return 0; const L=this.curL||RUL.insts(); let s=0; for(const I of L){ const R=I.R; if(!R.s35||R.op!=="add"||R.what!=="attack_damage") continue; if(d!==o.act&&!R.a.some(t=>t.w==="dexh"||t.w==="anyd")) continue; /* 36pas: poza celem Aktywnym tylko reguły dexh (jak stary tor) */ if(this.ok(I,R.a,{s:f,so:p,d,o,p},I)) s+=R.n; } return s; },
    /* koszt: sg>0 premie dodatnie (+{C}), sg<0 obniżki ({C} less; tylko, gdy koszt > suma kolorowych – jak stary tor) */
    cost(f,a,sg){ if(!RUL.armed()||!RUL._kac) return a; const L=this.cl||this.curL||RUL.insts(); let so=null; for(const I of L){ const R=I.R; if(!R.s35||R.op!=="add"||R.what!=="attack_cost"||(sg>0?!(R.n>0):!(R.n<0))) continue; if(!so) so=ownP(f); if(!this.ok(I,R.a,{s:f,so},I)) continue;
        if(sg>0) a=Object.assign({},a,{cost:(a.cost||0)+R.n}); else if((a.cost||0)>Object.values(a.need||{}).reduce((k,v)=>k+v,0)) a=Object.assign({},a,{cost:a.cost+R.n}); }
      return a; }
  };
  { const insts0=RUL.insts, mask0=RUL.mask;
    let busy=false;
    /* 36pas PERF: rdzeń (insts0 + Energie) z pamięcią po sygnaturze źródeł reguł w grze; blokada Narzędzi (toolOff) liczona każdorazowo po pamięci */
    const core=function(self,z0){ let out=insts0.call(self); { const z=z0; if(z&&!z._S&&!z._EK.size) return {out,rc:false}; /* PERF: brak reguł s35 i energii z regułami w zapisanych flow */ } if(!RUL35.on()) return {out,rc:false}; if(!RUL35.eOn()) return {out,rc:true}; const EK=RUL35._pk()?RUL35._EK:null; if(EK&&!EK.size) return {out,rc:true};
      for(const q of P){ if(!q) continue; for(const f of all(q)){ const A=f.att; if(!A||!A.length) continue; for(const e of A){ if(!e||e.c!=="E"||e.basicE||(EK&&!EK.has(e.k))) continue; const r=self.own(e,q)||RUL35.own2(e,f); if(r) for(const x of r.rules) if(x.kind==="energy") out.push({R:x.R,po:q,bf:f,c:e,kind:"energy",names:r.names}); } } }
      return {out,rc:true}; };
    let sg=null, sr=null, sc=false, K=0, OK=true, BLD=null;
    const ow=(c,g)=>{ let m=c.__ro; if(m===undefined||m.g!==g) m=c.__ro={g,r:RUL.own0(c,null)}; return m.r; };
    const pu=v=>{ if(BLD!==null) BLD.push(v); else if(OK&&sg[K]!==v) OK=false; K++; };
    /* przegląd źródeł reguł w grze (Stadion, Narzędzia, zdolności, Energie); w trybie porównania nic nie alokuje */
    const scan=(g,EK)=>{ pu(g); if(STAD&&STAD.c&&ow(STAD.c,g)){ pu(STAD.c); pu(STAD.p); }
      for(let i=0;i<P.length;i++){ const q=P[i]; if(!q) continue; const a=q.act, b=q.bench; let f=a, k=-1; if(!f){ k=0; f=b[0]; }
        while(f){ if(f.tool&&ow(f.tool,g)){ pu(f.tool); pu(f); } if(ow(f.c,g)){ pu(f.c); pu(f); pu(wtOff(f)); pu(q.act===f); pu(b.includes(f)); }
          const A=f.att; if(EK!==null&&A) for(let j=0;j<A.length;j++){ const e=A[j]; if(e&&e.c==="E"&&!e.basicE&&EK.has(e.k)&&ow(e,g)){ pu(e); pu(f); } }
          k++; f=b[k]; } } };
    RUL.insts=function(){ if(RUL35.useL){ const u=RUL35.useL; RUL35.useL=null; return u; }
      let out, rc;
      if(this._g()&&!this._gf){ if(this._pg!==this._gen){ this._pg=this._gen; const z=RUL35._pk(); this._z0=z; this._ek=z&&RUL35.eOn()?z._EK:null; } /* PERF: _pk/eOn zależą tylko od stanu zapisanych flow (stempel _gen) */
        const z0=this._z0; if(z0&&!z0._RK.size) return []; /* żadna zapisana karta nie ma poprawnej reguły pasywnej → insts0 też zwróciłoby [] */
        const g=this._gen, EK=this._ek;
        K=0; OK=sg!==null; BLD=null; scan(g,EK);
        if(K===1) return [];
        if(OK&&K===sg.length){ out=sr.slice(); rc=sc; }
        else { BLD=[]; K=0; scan(g,EK); const nsg=BLD; BLD=null; const r=core(this,z0); out=r.out; rc=r.rc; sg=nsg; sr=out.slice(); sc=rc; } }
      else { const z0=RUL35._pk(); if(z0&&!z0._RK.size) return []; const r=core(this,z0); out=r.out; rc=r.rc; }
      if(rc&&!busy&&out.some(I=>I.R.s35&&I.kind==="tool")){ busy=true; try{ out=out.filter(I=>!(I.R.s35&&I.kind==="tool"&&toolOff(I.c))); } finally{ busy=false; } } /* blokada Narzędzi gasi reguły s35 */
      return out; };
    RUL.mask=function(fn){ if(!this.armed()) return fn(); if(!RUL35.on()) return mask0.call(this,fn); const L=this.insts(); if(!L.length) return fn(); const un=[], tl=RUL35.curL;
      try{ for(const I of L){ if(!I.R.s35) continue;
          if(I.kind==="tool"){ if(!M35.has(I.c)){ M35.add(I.c); un.push(()=>M35.delete(I.c)); } }
          else if(I.kind==="ability"&&I.R.mS&&I.c._S){ const c=I.c, S0=c._S; if(!c.__m35s){ c._S=Object.assign({},S0); for(const k of I.R.mS) delete c._S[k]; c.__m35s=1; un.push(()=>{ c._S=S0; delete c.__m35s; }); } }
          else if(I.kind==="energy"){ const c=I.c; if(!c.__m35){ const e0=c.e, n0=c.n, s0=c._sup; c.e=""; c._sup=""; c.n="\u0001"+n0; c.__m35=1; un.push(()=>{ c.e=e0; c.n=n0; c._sup=s0; delete c.__m35; }); } } }
        RUL35.curL=L; RUL35.useL=L; return mask0.call(this,fn); }
      finally{ RUL35.curL=tl; RUL35.useL=null; for(let i=un.length-1;i>=0;i--) un[i](); } };
  }
  const hpOf=f=>{ if(!RUL.armed()||!RUL._khp||!RUL35.on()) return hpOf0(f); const L=RUL35.srcs(f,"hp"); if(!L) return hpOf0(f); const x=RUL35.maskSrc(L,()=>hpOf0(f)); let n=0, so=null; for(const I of L){ if(!so) so=ownP(f); if(RUL35.ok(I,I.R.a,{s:f,so},I)) n+=I.R.n; } return x+n; };
  function cAdj(f,a){ if(!RUL.armed()||!RUL._kac||!RUL35.on()) return cAdj0(f,a); const L=RUL35.srcs(f,"attack_cost"); if(!L) return cAdj0(f,a); return RUL35.maskSrc(L,()=>{ RUL35.cl=L; try{ return cAdj0(f,a); } finally{ RUL35.cl=null; } }); }
  RUL35.eAny=function(f){ if(!f||!f.att) return false; for(const e of f.att){ if(!e||e.c!=="E"||e.basicE) continue; if(this.own2(e,f)) return true; } return false; };
  RUL35.stadFlow=function(what){ if(!RUL.armed()||!STAD||!STAD.c) return false; const r=this.own2(STAD.c,null); if(!r) return false; for(const x of r.rules) if(x.R.s35&&x.R.op==="cant"&&x.R.what===what) return true; return false; };
  RUL35.stAny=function(f){ return RUL35.on()&&RUL.armed()&&["poison","burn","asleep","confused","paralyzed"].some(c=>RUL.stBlocked(f,c)); };
  const FG35=()=>stadIs("Festival Grounds")&&!(RUL35.on()&&RUL35.stadFlow("status"));
  const watchOn=()=>RUL.armed()&&RUL35.on()?RUL.mask(()=>watchOn0()):watchOn0();
  function bubbly(f){ if(!RUL35.on()||!RUL.armed()||!RUL35.eOn()||!RUL35.eAny(f)) return bubbly0(f); return RUL.mask(()=>bubbly0(f)); }
  /* flow-cf11-35c-eng-end */
/* @if cf11 */
  /* flow-cf11-45-eng-start */
  /* ===== CardFlow 3.45: atomy reguł s45 (warunki na własnego Pokémona / rękę / obrońcę). Wstawiane do domknięcia gry po flow-cf11-35c-eng-end. ===== */
  { const atom0=RUL35.atom;
    RUL35.atom=function(t,S,I){ const s=S.s;
      switch(t.w){
        case "sen": return !!s&&(s.att||[]).length>0;
        case "sno": return !!s&&(s.att||[]).length===0;
        case "sfull": return !!s&&!(s.dmg>0);
        case "sspec": return !!s&&(s.att||[]).some(e=>e&&!e.basicE);
        case "sengte": { const p=t.v.split(":"); return !!s&&(s.e||[]).filter(x=>x===SYMT[p[0]]).length>=+p[1]; }
        case "sdcge": return !!s&&s.dmg>=10*(+t.v);
        case "hand_eq": { const q=I.po, o=q&&P[1-q.i]; return !!(q&&o&&q.hand.length===o.hand.length); }
        case "stype2": { const c=s&&s.c||{}; return t.v.split("|").some(L=>(c.t||[]).includes(SYMT[L])); }
        case "dsevo": return !!(S.d&&S.d.c&&S.d.c.stage&&S.d.c.stage!=="Basic"); }
      return atom0.call(this,t,S,I); }; }
  /* flow-cf11-45-eng-end */
/* @if cf11 */
  /* flow-cf11-52-eng-start */
  /* ===== CardFlow 1.1g Fala 5.2: zdolności po obrażeniach od ataku przez flow (logika kształtów: window.CF11T52). Decyzja i skutki = kopie gałęzi hurtFx; flow jest wykonawcą (blok ev_do52). ===== */
  /* p = gracz atakujący, o = gracz z Pokémonem po obrażeniach, d = ten Pokémon, f = atakujący Pokémon (jak hurtFx(p,o,d,f)); true = efekt wykonany przez flow (gałąź starego toru pomija) */
  function fxAbHurt(p,o,d,f,sh){ const c=d&&d.c; if(!c||!f||!window.CF11T52||window.CF11T52.off) return false; const pl=fxEvPlan(c,"damaged","ability"); if(!pl||pl.evt.sh!==sh) return false;
    const ctx={p:o,o:p,f:d,atk:f,def:null,c,a:null,kind:"trainer",name:ev35Nm(c),X:0,h:0,n:0,pl,costSkip:false,sel:[],hum:o.i===H,phase:"T",evt:"damaged"}; window.FLOWX.last=ctx;
    const U=window.FLOWX.used||(window.FLOWX.used={}); U[c.k+"|"+ev35Nm(c)]=(U[c.k+"|"+ev35Nm(c)]||0)+1; fxRun(ctx,pl.tree,()=>{}); return true; }
  /* flow-cf11-52-eng-end */
/* @endif */
/* @endif */
/* @endif */
/* @if !cf11 */
  function rocky(d){ if(!RUL.armed()) return rocky0(d); if(RUL.mask(()=>rocky0(d))) return true; const q=P[cur]; return !!(q&&RUL.ownerOf(d)&&RUL.gate("effects",{tp:RUL.ownerOf(d),tf:d,src:{kind:"attack_effect",pl:q,f:q.act}})); }
/* @else */
  function rocky(d,srcKind){ if(!RUL.armed()) return rocky0(d); if(RUL.mask(()=>rocky0(d))) return true; const q=P[cur]; return !!(q&&RUL.ownerOf(d)&&RUL.gate("effects",{tp:RUL.ownerOf(d),tf:d,src:{kind:srcKind||"attack_effect",pl:q,f:q.act}})); } /* cf11 prevent-fx */
/* @endif */
  function benchSafe(o,d){ if(!RUL.armed()) return benchSafe0(o,d); if(RUL.mask(()=>benchSafe0(o,d))) return true; const q=P[1-o.i]; return !!(q&&RUL.gate("damage",{tp:o,tf:d,src:{kind:"attack_damage",pl:q,f:q.act}})); }
/* @if !cf11 */
  function applyCond(f,list){ if(!RUL.armed()) return applyCond0(f,list); const L=list.filter(c=>!RUL.stBlocked(f,c)); if(!L.length) return; return RUL.mask(()=>applyCond0(f,L)); }
/* @else */
  function applyCond(f,list){ if(f&&f.cfLk&&f.cfLk.status>=T) return; if(!RUL.armed()) return applyCond0(f,list); const L=list.filter(c=>!RUL.stBlocked(f,c)); if(!L.length) return; return RUL.mask(()=>applyCond0(f,L)); } /* cf11 top8d */
/* @endif */
  function cage(k){ if(!RUL.armed()) return stadIs("Battle Cage"); const q=P[cur], o=P[1-cur]; if(q&&o&&RUL.gate("damage_counters",{tp:o,tf:RUL_PB,src:{kind:k||"attack_effect",pl:q,f:q.act}})) return true; return RUL.mask(()=>stadIs("Battle Cage")); }
  function ocean(p){ if(!RUL.armed()) return ocean0(p); return RUL.mask(()=>ocean0(p))||RUL.cantPlay(p,"Tool"); }
  function gaze(p){ if(!RUL.armed()) return gaze0(p); return RUL.mask(()=>gaze0(p))||RUL.cantPlay(p,"Item"); }
  function mbody(p){ if(!RUL.armed()) return mbody0(p); return RUL.mask(()=>mbody0(p))||RUL.cantPlay(p,"Stadium"); }
  function aceLock(p){ if(!RUL.armed()) return aceLock0(p); return RUL.mask(()=>aceLock0(p))||RUL.cantPlay(p,"ACE"); }
  const rcOf=f=>{ if(!RUL.armed()) return rcOf0(f); return RUL.rc(f,RUL.mask(()=>rcOf0(f))); };
  const evoTargets=(p,c)=>RUL.armed()?evoTargets0(p,c).filter(f=>!RUL.cant("evolve",{tp:p,tf:f})):evoTargets0(p,c);
  /* licznik „Put N damage counters” w interpreterze (4F): bramka reguł + ochrona Ławki/efektów (rocky, benchSafe) jak w starym torze */
  function fxCounters(ctx,q,nx){ const {p,o,f}=ctx, tg=q.target; const side=(/^my_/.test(tg)||tg==="self")?p:o; let L;
    if(tg==="self") L=f&&all(p).includes(f)?[f]:[]; else if(tg==="opp_active") L=o.act?[o.act]:[]; else L=side.bench.slice();
    const place=d=>{ if(!d) return; const I=RUL.armed()?RUL.gate("damage_counters",{tp:side,tf:d,src:{kind:"attack_effect",pl:p,f}}):null;
      if(I){ fxLog(`… ${nm(I.c)}: znaczniki obrażeń nie trafiają na ${nm(d.c)}.`); return; }
      if(side===o&&(rocky(d)||(d!==o.act&&benchSafe(o,d)))){ fxLog(`… ${nm(d.c)} jest chroniony przed efektami ataku.`); return; }
      d.dmg+=10*q.n; fxLog(`… ${nm(d.c)} dostaje ${q.n} ${q.n===1?"znacznik":"znaczniki"} obrażeń.`); };
    if(/:1$/.test(tg)){ if(!L.length) return nx(); return fxAsk(p,`Na którego Pokémona położyć ${q.n} ${q.n===1?"znacznik":"znaczniki"} obrażeń?`,L.map(g=>({f:g,c:g.c})),1,1,sel=>{ place(sel[0].f); nx(); }); }
    for(const d of L) place(d); return nx(); }

/* flow-4f-eng-end */
/* flow-4g2-eng-start */
/* 4G-2: blok choice w interpreterze. Człowiek: pick() z opcjami jako „kartami” (jak ynPick); bot: ocena gałęzi (suma cVal najlepszych trafień z talii), bez losowania. */
/* @if !cf11 */
function fxNode(ctx,it,nx){ if(it.n.cat==="choice") return fxChoice(ctx,it,nx); return fxNode0(ctx,it,nx); }
/* @else */
function fxNode(ctx,it,nx){ if(it.n.cat==="choice") return fxChoice(ctx,it,nx); return CF11R.node(ctx,it,nx,fxNode0); } /* cf11 P2: ctx.res, did, may */
/* @endif */
function fxWhatOk(w,x){ if(!x) return false; if(w.kind==="pokemon"){ if(x.c!=="P") return false; if(w.stage==="Basic"&&x.stage!=="Basic") return false; if(w.stage==="Evolution"&&x.stage==="Basic") return false; if((w.stage==="Stage 1"||w.stage==="Stage 2")&&x.stage!==w.stage) return false;
    if(w.tags&&w.tags.includes("ex")&&!x.ex) return false; if(w.tags&&w.tags.includes("Tera")&&!x.tera) return false; if(w.ptype&&w.ptype.length&&!w.ptype.some(y=>(x.t||[]).includes(SYMT[y]))) return false; return true; }
  if(w.kind==="energy"){ if(x.c!=="E") return false; if(w.sub==="basic"&&!x.basicE) return false; if(w.sub==="special"&&x.basicE) return false; if(w.ptype&&w.ptype.length&&x._etype!==SYMT[w.ptype[0]]) return false; return true; }
  if(w.kind==="trainer") return x.c==="T"&&(!w.sub||x.sub===w.sub); return true; }
/* @if cf11 */
function fxBranchVal(ctx,L){ let v=0; for(const it of L){ if(it.n.op!=="choose_cards") continue; const q=it.n.params, w=window.FG.legacyFilter(q.filter), F31=w?null:CF11F.parse(String(q.filter)); if(!w&&!F31) continue; /* cf11 3.1 */
    const vs=ctx.p.deck.filter(x=>F31?CF11F.match(F31,x):fxWhatOk(w,x)).map(x=>cVal(ctx.p,x)).sort((a,b)=>b-a).slice(0,q.max); v+=vs.reduce((a,b)=>a+b,0); } return v; }
/* @else */
function fxBranchVal(ctx,L){ let v=0; for(const it of L){ if(it.n.op!=="choose_cards") continue; const q=it.n.params, w=window.FG.legacyFilter(q.filter); if(!w) continue;
    const vs=ctx.p.deck.filter(x=>fxWhatOk(w,x)).map(x=>cVal(ctx.p,x)).sort((a,b)=>b-a).slice(0,q.max); v+=vs.reduce((a,b)=>a+b,0); } return v; }
/* @endif */
function fxChoice(ctx,it,nx){ const {p,c}=ctx, q=it.n.params||{}, opts=it.opts||[]; const run=i=>fxRun(ctx,opts[i]||[],nx); const lab=i=>(q.options&&q.options[i]&&q.options[i].label)||("opcja "+(i+1));
  if(p.i!==H){ const sc=opts.map(L=>fxBranchVal(ctx,L)); let b=0; sc.forEach((v,i)=>{ if(v>sc[b]) b=i; }); fxLog(`… ${esc(p.name)} wybiera: ${lab(b)}.`); return run(b); }
  return pick(q.prompt||"Wybierz opcję",opts.map((L,i)=>({c:Object.assign({},c,{n:lab(i),k:(c.k||"")+"#opt"+i}),y:i,tx:1})),1,1,sel=>{ fxLog(`Wybierasz: ${lab(sel[0].y)}.`); run(sel[0].y); }); }
/* flow-4g2-eng-end */
/* @if cf11 */
/* flow-cf11-eng-start */
  /* ===== CardFlow 1.1g P1: bramka `if gate` w interpreterze (wewnątrz makeGame; logika w flow-cf11-core.js: window.CF11) ===== */
  const CF11G=window.CF11.makeGate({stad:()=>STAD,hp:hpOf,rc:rcOf,T:()=>T}); /* cf11 P1b */
  function fxGate(ctx,g,gid){ return CF11G.fxGate(ctx,g,gid); }
/* flow-cf11-eng-end */
/* flow-cf11p2-eng-start */

  /* ===== CardFlow 1.1g P2: wyniki efektów (ctx.res), if did / if may, botMay, prize_mod, shuffle_into_deck (logika w CF11E, flow-cf11-res.js) ===== */
  const CF11R=window.CF11E.makeRuntime({fxRun:(c,l,d)=>fxRun(c,l,d),fxLog:s=>fxLog(s),esc:s=>esc(s),nm:c=>nm(c),ynPick:(t,c,cb)=>ynPick(t,c,cb),
    dmgOf:(f,a,d,p,o)=>dmgOf(f,a,d,p,o),hpOf:f=>hpOf(f),shuffleArr:a=>shuffleArr(a,r),lsEnd:f=>lsEnd(f),checkWin:()=>checkWin(),T:()=>T});
/* flow-cf11p2-eng-end */
/* flow-cf11-scale-eng-start */
  /* ===== CardFlow 1.1g P3: scale/COUNT/fxMonOk/fxTgt (logika w flow-cf11-scale.js: window.CF11S) ===== */
  const CF11SC=window.CF11S.makeScale({stad:()=>STAD,hp:hpOf,rc:rcOf,T:()=>T,wild:f=>effE(f).length-f.e.length}); /* cf11 P1b */
  function fxMonOk(x,f){ return CF11SC.fxMonOk(x,f); }
  function fxTgt(ctx,t){ return CF11SC.fxTgt(ctx,t); }
/* flow-cf11-scale-eng-end */
/* flow-cf11-req-eng-start */
  /* ===== CardFlow 1.1g P4: requires (legalność zagrania/ataku) + restrictions (logika w flow-cf11-req.js: window.CF11Q) ===== */
  const CF11QR=window.CF11Q.makeReq({stad:()=>STAD,hp:hpOf,rc:rcOf,T:()=>T}); /* cf11 P1b */
  function fxReqPl(c,kind,aName){ const X=window.FLOWX; if(!X||!c||!c.k) return null; if(kind==="trainer"&&!(c.c==="T"&&(c.sub==="Item"||c.sub==="Supporter"))) return null;
    const sv=X.saved.get(c.k); if(!sv||!Array.isArray(sv.effects)) return null;
    const eff=sv.effects.find(e=>kind==="attack"?(e.kind==="attack"&&e.name===aName):e.kind==="trainer"); if(!eff||!window.CF11Q.hasReq(eff)) return null;
    const pl=X.compile(c,eff,"zapisany"); return pl&&pl.ok&&pl.req?pl.req:null; }
  const fxQx=(p,c,kind,f)=>({p,o:P[1-p.i],f:f||null,c,kind,T});
  function fxReq(p,c,kind,aName,f){ const q=fxReqPl(c,kind,aName); return !q||CF11QR.ok(q,fxQx(p,c,kind,f)); }
  function fxFirstOk(p,c,kind,aName){ const q=fxReqPl(c,kind||"trainer",aName); return !!q&&CF11QR.firstOk(q,fxQx(p,c,kind||"trainer",kind==="attack"?p.act:null)); }
  function fxReqMark(p,c){ const q=fxReqPl(c,"trainer"); if(q) CF11QR.mark(q,fxQx(p,c,"trainer")); }
  function fxReqWhy(c,kind,aName){ const p=P[H], q=fxReqPl(c,kind||"trainer",aName); return q?CF11QR.why(q,fxQx(p,c,kind||"trainer",kind==="attack"?p.act:null)):""; }
/* flow-cf11-req-eng-end */
/* flow-cf11-35b-eng-start */
  /* ===== CardFlow 1.1g Fala 3.5b: efekty on_event przez flow (logika kształtów: window.CF11T35B). Decyzja i skutki = funkcje starego toru; flow jest wykonawcą (blok ev_do). ===== */
  const ev35Nm=c=>{ const a=((c&&c.ab)||[]).find(x=>x&&x.ty==="Ability"); return a&&a.n||""; };
  function fxEvPlan(c,evt,kind){ const X=window.FLOWX; if(!X||!c||!c.k||!X.saved||!window.CF11T35B||window.CF11T35B.off) return null; const sv=X.saved.get(c.k); if(!sv||!Array.isArray(sv.effects)) return null;
    const an=kind==="ability"?ev35Nm(c):"", eff=sv.effects.find(e=>e&&e.kind===kind&&(kind==="tool"||e.name===an)&&e.v2&&e.v2.when&&e.v2.when.event===evt); if(!eff) return null;
    const pl=X.compile(c,eff,"zapisany"); if(!pl.ok||!pl.evt||pl.evt.event!==evt){ if(!pl.ok&&X.warn) X.warn(c,eff,pl.why); return null; } return pl; }
  /* ewolucja z ręki (evt "evolved") / zagranie z ręki na Ławkę ("put_on_bench"): true = efekt wykonany przez flow (stary tor pomija) */
  function fxEvGo(p,f,evt,c,src){ if(src&&src!=="hand") return false; if(!f||!c) return false; const an=ev35Nm(c); if(!an) return false; const pl=fxEvPlan(c,evt,"ability"); if(!pl) return false;
    if(evt==="evolved"||p.i!==H) gstat("ab:"+an); /* jak stary tor: boty 06 */
    const ctx={p,o:P[1-p.i],f,def:null,c,a:null,kind:"trainer",name:an,X:0,h:0,n:0,pl,costSkip:false,sel:[],hum:p.i===H,phase:"T",evt}; window.FLOWX.last=ctx;
    const U=window.FLOWX.used||(window.FLOWX.used={}); U[c.k+"|"+an]=(U[c.k+"|"+an]||0)+1; fxRun(ctx,pl.tree,()=>{}); return true; }
  /* Narzędzie po obrażeniach od ataku (Aktywny, także przy KO): pa = atakujący gracz, pd = gracz z Narzędziem, d = Pokémon z Narzędziem, f = atakujący Pokémon (jak hurtFx(p,o,d,f)) */
  function fxToolEv(pa,pd,d,f,sh){ const t=d&&d.tool; if(!t) return false; const pl=fxEvPlan(t,"damaged","tool"); if(!pl||pl.evt.sh!==sh) return false;
    const ctx={p:pd,o:pa,f:d,atk:f,def:null,c:t,a:null,kind:"trainer",name:nm(t),X:0,h:0,n:0,pl,costSkip:false,sel:[],hum:pd.i===H,phase:"T",evt:"damaged"}; window.FLOWX.last=ctx;
    const U=window.FLOWX.used||(window.FLOWX.used={}); U[t.k+"|tool"]=(U[t.k+"|tool"]||0)+1; fxRun(ctx,pl.tree,()=>{}); return true; }
/* flow-cf11-35b-eng-end */
/* flow-cf11-34-eng-start */
  /* ===== CardFlow 1.1g Fala 3.4: zdolności aktywowane przez flow (logika kształtów: window.CF11T34). Decyzja „czy użyć” = stary tor; flow wykonuje skutki. ===== */
  const abNm=f=>{ const a=((f&&f.c&&f.c.ab)||[]).find(x=>x&&x.ty==="Ability"); return a&&a.n||""; };
  function fxAbPlan(f){ const X=window.FLOWX; if(!X||!f||!f.c||!f.c.k||!X.saved||!window.CF11T34||window.CF11T34.off) return null; const sv=X.saved.get(f.c.k); if(!sv||!Array.isArray(sv.effects)) return null;
    const an=abNm(f); if(!an) return null; const eff=sv.effects.find(e=>e&&e.kind==="ability"&&e.name===an); if(!eff) return null;
    const pl=X.compile(f.c,eff,"zapisany"); if(!pl.ok||!pl.ab||!pl.ab.sh){ if(!pl.ok) X.warn(f.c,eff,pl.why); return null; } return pl; }
  /* decyzja bota (kopia warunków starego toru dla danego kształtu; identyczna z gałęzią useAbilities0) */
  function fxAbWants(p,f,S,sh){
    if(sh==="draw") return drawOk(p,f,S.draw)&&!(S.draw.self&&f===p.act&&!p.bench.length)&&p.hand.length<7;
    if(sh==="search") return !S.search.coin&&!S.search.onPlay&&!S.search.onEvo&&(!S.search.first||p.turns===1)&&wanted(p).length>0&&(!S.search.need||f.e.length>0);
    if(sh==="accel"){ const A=S.accel; if(A.cond||(A.needMega&&!all(p).some(g=>g.c.mega&&(g.c.t||[]).includes(A.needMega)))||A.onPlay||A.onEvo) return false;
      if(A.benchOnly){ const g=benchTg(p,A).filter(g=>hpOf(g)-g.dmg>(A.counters||0)*10+10).sort((x,y)=>(potential(y)+(topAtk(y)&&missing(y,topAtk(y)).tot>0?50:0))-(potential(x)+(topAtk(x)&&missing(x,topAtk(x)).tot>0?50:0)))[0]; return g&&deckHasE(p,A)?{tg:g}:false; }
      return true; }
    return false; }
  /* Zdolność własnej karty ułożona z klocków (kreator): raz na turę, wykonywana jak efekt ataku. c.abfx = nazwa opisu w FLOWX.saved, c.abv = kroki do oceny bota. */
  function fanAbPlan(p,f){ const c=f&&f.c; return c&&c.fan&&c.abfx&&f.used!==T&&!wtOff(f)&&P[1-p.i].act?fxPlan(p,c,"attack",c.abfx):null; }
  function fanAbGo(p,f,pl,done){ const o=P[1-p.i], a={n:f.c.abfx,e:"",base:0}, ctx={p,o,f,def:o.act,c:f.c,a,kind:"attack",name:abNm(f),X:0,h:0,n:0,touched:0,pl,hum:p.i===H,phase:"D"}; window.FLOWX.last=ctx; f.used=T;
    fxRun(ctx,pl.tree.filter(fxIsD),()=>{}); if(ctx.failed) return done&&done(); ctx.phase="E"; fxRun(ctx,pl.tree.filter(x=>!fxIsD(x)),()=>done&&done()); }
  /* Item i Supporter z klocków: cała karta to jeden opis, „ten Pokémon” = swój Aktywny */
  const fanTrPlan=(p,c)=>c&&c.fan&&c.trfx&&p.act&&P[1-p.i].act?fxPlan(p,c,"attack",c.trfx):null;
  function fanTrGo(p,c,pl){ const o=P[1-p.i], a={n:c.trfx,e:"",base:0}, ctx={p,o,f:p.act,def:o.act,c,a,kind:"attack",name:c.n,X:0,h:0,n:0,touched:0,pl,hum:p.i===H,phase:"D"}; p.discard.push(c); p.supN=c.n; if(c.sub==="Supporter") p.sup=T; window.FLOWX.last=ctx; lg&&lg(p.i===H?`Ty: zagrywasz ${nm(c)}.`:`${esc(p.name)}: zagrywa ${nm(c)}.`);
    fxRun(ctx,pl.tree.filter(fxIsD),()=>{}); if(ctx.failed) return; ctx.phase="E"; fxRun(ctx,pl.tree.filter(x=>!fxIsD(x)),()=>{}); }
  function fanTrBot(p,c){ const pl=fanTrPlan(p,c); if(!pl||!fanAbWants(p,{c,dmg:p.act.dmg})) return false; p.hand.splice(p.hand.indexOf(c),1); fanTrGo(p,c,pl); return true; }
  function fanAbWants(p,f){ const o=P[1-p.i]; let s=0; for(const x of f.c.abv||[]){ const swoj=["own_player","own_active","this_pokemon"].includes(x.target), n=+x.n||1;
      s+=x.action==="draw"?(swoj?(p.hand.length<8&&p.deck.length>n+3?2:-2):-2):x.action==="draw_until"?(p.hand.length<n&&p.deck.length>8?2:-1):x.action==="search_deck"?(p.deck.length>5?2:-1):x.action==="move_cards"?(p.discard.length?1:0):x.action==="heal"?(swoj&&(x.target==="own_active"?p.act:f).dmg>=20?2:0):x.action==="status"?(swoj?-3:stOf(o.act).sp||stOf(o.act).poison&&stOf(o.act).burn?0:2):x.action==="lock"?(swoj?-3:2):x.action==="discard"?(swoj||x.target==="own_player"?-2:o.act.att.length?2:0):x.action==="shuffle_into_deck"?(p.hand.length>3?-3:0):x.action==="switch"?(wantSwitch(p,o)?2:-3):x.action==="gust"?(gustPlan(p,o)?3:-3):0; } return s>0; }
  function fxAbGo(p,o,f,bot,done,W){ const pl=fxAbPlan(f); if(!pl) return false; const S=f.c._S||{}, an=abNm(f);
    const ctx={p,o,f,def:null,c:f.c,a:null,kind:"trainer",name:an||nm(f.c),X:0,h:0,n:0,pl,costSkip:false,sel:[],hum:p.i===H,phase:"T",bot:!!bot,abTg:W&&W.tg||null}; window.FLOWX.last=ctx;
    const U=window.FLOWX.used||(window.FLOWX.used={}); U[f.c.k+"|"+an]=(U[f.c.k+"|"+an]||0)+1;
    fxRun(ctx,pl.tree,()=>{ if(bot&&!p.act&&pl.ab.sh==="draw"&&S.draw&&S.draw.self) promote(p,o);   /* jak stary tor: bot promuje sam, człowiek dostaje wybór Aktywnego z silnika */ done&&done(); }); return true; }
  /* bot: true = zdolność obsłużona przez flow (użyta albo świadomie pominięta jak w starym torze) */
  function fxAbBot(p,f,S){ const pl=fxAbPlan(f); if(!pl) return false;
    const W=fxAbWants(p,f,S,pl.ab.sh); if(W){ if(pl.ab.sh!=="accel"){ f.used=T; markOnce(p,S); } fxAbGo(p,P[1-p.i],f,true,()=>{ if(pl.ab.sh==="accel"&&f.used===T) markOnce(p,S); },W); } return true; }   /* akcelerator: f.used ustawia dopiero skuteczne przyłączenie (jak stary tor) */
/* flow-cf11-34-eng-end */
/* flow-cf11-39-eng-start */
  /* ===== CardFlow 1.1g Fala 3.9: decyzja bota dla zdolności x39 (kopia warunków gałęzi useAbilities0 starego toru) ===== */
  function fxAb39K(pl){ const it=(pl.tree||[]).find(x=>x&&x.n&&x.n.op==="x39"); return it?it.n.params.k:null; }
  function fxAb39Wants(p,f,S,k){
    if(k==="accelDraw") return p.hand.some(x=>x&&x.basicE&&S.accel.types.includes(x._etype))&&p.hand.length<7;
    if(k==="lunar") return lunarOk(p,S)&&(p.att===T||lunarCards(p,S).length>=2)&&(S.draw.mode==="refill"?p.hand.length<=S.draw.n-3:p.hand.length<8);
    if(k==="recon") return !!(S.draw&&!S.draw.cond&&!S.draw.onPlay&&!S.draw.onEvo&&drawOk(p,f,S.draw)&&!(S.draw.cost&&p.hand.length<2)&&!(S.draw.cost>=2)&&!(S.draw.costE&&eCostI(f,S.draw.costE)<0)&&!(S.draw.self&&f===p.act&&!p.bench.length)&&p.hand.length<7);
    if(k==="chains"){ const oo=P[1-p.i], sc=g=>{ const b=bestAtk(g,p,oo); return b?b.x+(b.ko?500:0):0; }, g=chainsTg(p,f).filter(g=>sc(g)>0).sort((x,y)=>sc(y)-sc(x))[0];
      return g&&p.act&&(p.act===f||sc(g)>sc(p.act)+20)?{tg:g}:false; }
    return false;   /* dig (Attract Customers): stary tor bota nie używa tej zdolności */
  }
  { const ab34=fxAbBot; fxAbBot=function(p,f,S){ const pl=fxAbPlan(f); if(!pl||!pl.ab||pl.ab.sh!=="x39") return ab34(p,f,S);
    const W=fxAb39Wants(p,f,S,fxAb39K(pl)); if(W){ f.used=T; markOnce(p,S); fxAbGo(p,P[1-p.i],f,true,null,W===true?null:W); } return true; }; }   /* 3.9 */

  /* Stadiony „raz na turę każdego gracza” (S126 Spikemuth Gym, S161 Surfing Beach, S71 Prism Tower): skutki akcji Stadionu wykonuje flow (blok x39); legalność, limit (p.spk/p.surfB/p.prism) i decyzja bota = stary tor */
  function fxStPlan(c){ const X=window.FLOWX; if(!X||!c||!c.k||!X.saved||!window.CF11T39||window.CF11T39.off) return null; const sv=X.saved.get(c.k); if(!sv||!Array.isArray(sv.effects)) return null;
    const eff=sv.effects.find(e=>e&&e.kind==="stadium"); if(!eff) return null; const pl=X.compile(c,eff,"zapisany"); if(!pl.ok||!pl.st39){ if(!pl.ok&&X.warn) X.warn(c,eff,pl.why); return null; } return pl; }
  function fxStGo(p,o,k,bot,W){ const c=STAD&&STAD.c; const pl=c?fxStPlan(c):null; if(!pl||pl.st39!==k) return false;
    const ctx={p,o,f:null,def:null,c,a:null,kind:"trainer",name:nm(c),X:0,h:0,n:0,pl,costSkip:false,sel:[],hum:p.i===H,phase:"T",bot:!!bot,abTg:W||null}; window.FLOWX.last=ctx;
    const U=window.FLOWX.used||(window.FLOWX.used={}); U[c.k+"|stadium"]=(U[c.k+"|stadium"]||0)+1; fxRun(ctx,pl.tree,()=>{}); return true; }
/* flow-cf11-39-eng-end */
/* flow-cf11-48-eng-start */
  /* ===== CardFlow 1.1g Fala 4.8: decyzja bota dla zdolności x48 / n48 (kopie warunków gałęzi useAbilities0 starego toru) ===== */
  function fxAb48K(pl){ const it=(pl.tree||[]).find(x=>x&&x.n&&x.n.op==="x48"); return it?it.n.params.k:null; }
  function fxAb48Wants(p,f,S,sh,k){ const oo=P[1-p.i];
    if(sh==="x48"){ switch(k){
      case "calm": return f===p.act&&!!oo.act&&stOf(oo.act).sp!=="asleep";
      case "scald": return f===p.act&&!!oo.act&&!stOf(oo.act).burn;
      case "tele": return f===p.act&&(()=>{ const me=(bestAtk(f,p,oo)||{}).x||0, bb=Math.max(0,...p.bench.map(g=>(bestAtk(g,p,oo)||{}).x||0)); return !me&&bb>0||!f.att.length&&bb>=30&&bb>=2*me; })();
      case "distF": return f===p.act&&oo.hand.filter(Boolean).length>S.distF+1;
      case "healA": { const g=S.healA.self?(f===p.act?f:null):p.act; return g&&g.dmg>0?{tg:g}:false; }
      case "showT": { const v=a=>a?a.x+(a.ko?500:0):-1; return p.bench.includes(f)&&needInOk(p,S)&&v(bestAtk(f,p,oo))>(p.act?v(bestAtk(p.act,p,oo)):-1)+20; }
      case "awings": return f===p.act&&p.hand.length<8;
      case "skyT": { const v=a=>a?a.x+(a.ko?500:0):-1, cu=p.act?v(bestAtk(p.act,p,oo)):-1, b=p.bench.map(g=>({g,x:v(bestAtk(g,p,oo))})).sort((x,y)=>y.x-x.x)[0]; return b&&b.x>cu+20?{tg:b.g}:false; }
      case "gwing": return oo.hand.filter(Boolean).length>=6;
      case "xheal": { const L=all(p).filter(g=>g.dmg>0).sort((x,y)=>y.dmg-x.dmg); return megaG(p)&&L.length&&L[0].dmg>=30?{tg:L[0]}:false; }
      case "awing": { const L=awingL(oo).sort((x,y)=>y.under.length-x.under.length||(x===oo.act?-1:1)); return f===p.act&&L.length?{tg:L[0]}:false; }
      case "gfin": { const L=gfinL(p,f,S).sort((x,y)=>(y.hp||0)-(x.hp||0)); return L.length&&p.bench.length<4?{tg:L[0]}:false; }
      case "emove": return true;   /* bot: emoveBot sam decyduje (as often as you like) */
      case "accelO": return fxAbWants(p,f,S,"accel");
      case "juice": { const g=all(p).filter(x=>x.dmg>0).sort((x,y)=>y.dmg-x.dmg)[0]; return g&&(!S.juice.ty||f.e.includes(S.juice.ty))?{tg:g}:false; }
    } return false; }
    if(sh==="n48"){
      if(S.search) return !S.search.coin&&!S.search.onPlay&&!S.search.onEvo&&(!S.search.first||p.turns===1)&&wanted(p).length>0&&(!S.search.need||f.e.length>0);
      if(S.esearch) return needE(p);
      if(S.dsd) return p.deck.length>5;
      if(S.draw&&!S.draw.cond&&!S.draw.onPlay&&!S.draw.onEvo) return drawOk(p,f,S.draw)&&!(S.draw.cost&&p.hand.length<2)&&!(S.draw.cost>=2)&&!(S.draw.costE&&(eCostI(f,S.draw.costE)<0||S.draw.mode==="refill"&&p.hand.length>=S.draw.n-1))&&!(S.draw.self&&f===p.act&&!p.bench.length)&&p.hand.length<7;
      return false; }
    return false; }
  { const ab48=fxAbBot; fxAbBot=function(p,f,S){ const pl=fxAbPlan(f); if(!pl||!pl.ab||(pl.ab.sh!=="x48"&&pl.ab.sh!=="n48")) return ab48(p,f,S);
    if(pl.ab.sh==="n48"&&(S.dsd||(S.draw&&S.draw.cost))) return false;   /* dsd (Deep Sea Draw) i dobieranie z kosztem (odrzucenie z ręki): bot gra starym torem (własny wybór karty) – flow tylko dla człowieka */
    const K48=fxAb48K(pl);
    if(pl.ab.sh==="x48"&&(K48==="emove"||K48==="accelO")){ const W0=fxAb48Wants(p,f,S,"x48",K48); if(W0) fxAbGo(p,P[1-p.i],f,true,()=>{ if(f.used===T) markOnce(p,S); },W0===true?null:W0); return true; }   /* "as often as you like": f.used ustawia sama gałąź (jak stary tor) */
    const W=fxAb48Wants(p,f,S,pl.ab.sh,K48); if(W){ f.used=T; markOnce(p,S); fxAbGo(p,P[1-p.i],f,true,null,W===true?null:W); } return true; }; }   /* 4.8 */
/* flow-cf11-48-eng-end */
/* flow-cf11-53-eng-start */
  /* ===== CardFlow 1.1g Fala 5.3: decyzje bota dla zdolności x53 (puste: w tej paczce tylko ataki) ===== */
/* flow-cf11-53-eng-end */
/* flow-cf11-mv-eng-start */
  /* ===== CardFlow 1.1g P3b: move_cards / reveal / shuffle_into_deck (chosen_card) / draw_opp (logika w flow-cf11-mv.js: window.CF11M) ===== */
  const CF11MV=window.CF11M.makeRuntime({fxLog:s=>fxLog(s),esc:s=>esc(s),nm:c=>nm(c),draw:(p,n)=>draw(p,n),shuffleArr:a=>shuffleArr(a,r),cVal:(p,c)=>cVal(p,c),
    ask:(p,t,o,mn,mx,th)=>fxAsk(p,t,o,mn,mx,th),count:(ctx,sc)=>CF11SC.count(ctx,sc)});
  CF11MV.install({RES_OK:CF11R.RES_OK,DID_SRC:window.CF11E.DID_SRC}); CF11R.RES_OK.x35={pre:(c,q,n)=>q.k==="dcost"?CF11R.RES_OK.discard_hand.pre(c,q,n):null,post:(c,q,s,n)=>q.k==="dcost"?CF11R.RES_OK.discard_hand.post(c,q,s,n):{ok:true,n:null}};   /* cf11 3.5a: koszt dcost = discard_hand (did) */
/* flow-cf11-mv-eng-end */
/* @include js/cf11/ls-eng.js */
/* flow-cf11-evolve-eng-start */
  /* ===== CardFlow 1.1g P6a: Rare Candy (w046) choose/evolve + not_if_put_this_turn (flow-cf11-evolve.js: window.CF11EV) ===== */
  const CF11EVR=window.CF11EV.makeRuntime({all:p=>all(p),byKeyEv:n=>BYKEY_EV(n),fov:(s2,f)=>fov(s2,f),
    fxLog:s=>fxLog(s),esc:s=>esc(s),nm:c=>nm(c),lsEnd:f=>lsEnd(f),evoClr:f=>evoClr(f),evoFx:(p,f)=>evoFx(p,f),
    ask:(p,t,o,mn,mx,th)=>fxAsk(p,t,o,mn,mx,th),getT:()=>T});
  CF11EVR.install({RES_OK:CF11R.RES_OK});
/* flow-cf11-evolve-eng-end */
/* @endif */

  function afterHit(p,o,f){ o.ahit=T; for(const d of [o.act,...o.bench].filter(Boolean)) if(d.dmg>=hpOf(d)){ amuletFx(o,d); ko(p,o,d); if(p.taken>=6) return; } o.ahit=0;
    for(const d of p.bench.slice()) if(d.dmg>=hpOf(d)&&!OVER) ko(o,p,d); /* seria 37: własna Ławka */
    if(f.dmg>=hpOf(f)) ko(o,p,f); festLead(p,o,f); }
  function festLead(p,o,f){ if(OVER||p.taken>=6||p.act!==f||f.flT===T||!stadIs("Festival Grounds")||wtOff(f)||!(f.c.ab||[]).some(x=>/this Pokémon may use an attack it has twice/i.test(x.e||""))) return; // seria 15
    if(!o.act){ if(o.koNT!==T||!o.bench.length||o.i===H) return; promote(o,p); }
    f.flT=T; const L=atkInfo(f,p,o).filter(x=>x.ok); if(!L.length||!o.act) return;
    lg&&lg(`… ${nm(f.c)}: Festival Lead – drugi atak.`);
    if(p.i===H) return pick("Festival Lead: zaatakować drugi raz?",L.map(x=>({c:Object.assign({},f.c,{n:`${x.a.n} – ${x.xs}`,k:f.c.k+"#fl"+x.i}),a:x.a,tx:1,dm:x.xs})),0,1,sel=>{ if(sel[0]) attack(p,o,sel[0].a); });
    const b=bestAtk(f,p,o); if(b&&b.x>0) attack(p,o,b.a); }
  const uniqE=d=>[...new Map(d.att.filter(x=>x&&x.c==="E").map(x=>[x.k,x])).values()]; // różne karty Energii przyłączone do Pokémona
  const lastE=d=>{ for(let i=d.att.length-1;i>=0;i--) if(d.att[i]&&d.att[i].c==="E") return d.att[i]; return null; };
  function eCostI(f,ty){ return f.att.findIndex(x=>x&&x.basicE&&x._etype===ty); } /* zgł. 140227 */
function discE(o,d,card){ const i=card?d.att.indexOf(card):-1; if(i<0) return null; const c=d.att.splice(i,1)[0]; o.discard.push(c); d.e=d.att.flatMap(x=>provOn(x,d.c)); lg&&lg(`… ${nm(c)} z ${nm(d.c)} trafia na kupkę odrzuconych.`); return c; }
  const pickOne=(title,opts,then)=>{ if(opts.length===1) then(opts[0]); else pick(title,opts,1,1,sel=>then(sel[0])); };
  const ynPick=(title,c,then)=>pick(title,[{c:Object.assign({},c,{n:"✓ Tak",k:(c.k||"")+"#yes"}),y:1},{c:Object.assign({},c,{n:"✗ Nie",k:(c.k||"")+"#no"}),y:0}],1,1,sel=>then(!!sel[0].y)); /* bugi-b2 */
  // rzuty monetą w ataku; Backtrack Badge: raz na turę można zignorować wyniki i rzucić jeszcze raz
  function atkCoins(p,f,n,why,then){
    const roll=()=>{ const a=[]; for(let i=0;i<n;i++) a.push(r()<.5); return a; };
    let res=roll(); const k=()=>res.filter(Boolean).length;
    const say=(pre)=>{ lg&&lg(`${pre}${why?` (${why})`:""}: ${res.map(COINW).join(", ")}${n>1?` – orłów: ${k()} z ${n}`:""}.`); };
    say("Rzut monetą");
    if(!(f.tool&&toolFx(f.tool).reflip&&(f.c.t||[]).includes("Colorless")&&f.badgeT!==T)){ then(k()); return; }
    const redo=()=>{ f.badgeT=T; lg&&lg(`${nm(f.tool)}: wyniki rzutów są ignorowane, rzucasz jeszcze raz.`); res=roll(); say("Nowy rzut monetą"); then(k()); };
    if(p.i===H) ynPick(`${f.tool.n}: wypadło ${k()} z ${n} orłów. Rzucić jeszcze raz (raz na turę)? Nie = zostajesz przy wyniku.`,f.tool,y=>{ if(y) redo(); else then(k()); }); /* bugi-b3 */
    else if(k()*2<n) redo(); else then(k()); }
  // Oil Salvo: n razy wybierz Pokémona rywala i zadaj mu d obrażeń (bez Weakness/Resistance)
/* @if cf11 */
/* @if fix_karty2 */
  function splitAtk(p,o,f,a,fx,tg,cont){ /* cf11 3.2: cont = kontynuacja flow */ const N=fx.salvo.n, D=fx.salvo.d*(fx.salvo.perE?(fx.salvo.eTy?effE(f).filter(t=>t===fx.salvo.eTy).length:effE(f).length):1); /* seria 42: perE */
/* @else */
  function splitAtk(p,o,f,a,fx,tg,cont){ /* cf11 3.2: cont = kontynuacja flow */ const N=fx.salvo.n, D=fx.salvo.d*(fx.salvo.perE?effE(f).length:1); /* seria 42: perE */
/* @endif */
/* @else */
/* @if fix_karty2 */
  function splitAtk(p,o,f,a,fx,tg){ const N=fx.salvo.n, D=fx.salvo.d*(fx.salvo.perE?(fx.salvo.eTy?effE(f).filter(t=>t===fx.salvo.eTy).length:effE(f).length):1); /* seria 42: perE */
/* @else */
  function splitAtk(p,o,f,a,fx,tg){ const N=fx.salvo.n, D=fx.salvo.d*(fx.salvo.perE?effE(f).length:1); /* seria 42: perE */
/* @endif */
/* @endif */
    const dOf=d=>{ let x=fx.salvo.perC?D*d.dmg/10:D; if(fx.salvo.wr&&d===o.act&&x>0){ const ft=f.c.t||[]; if((d.c.w||[]).some(w=>ft.includes(w.type))) x*=2; if((d.c.r||[]).some(r=>ft.includes(r.type))) x=Math.max(0,x-30); } return x; }; // seria 11
    const hit=d=>{ if(!fx.salvo.cnt&&d!==o.act&&benchSafe(o,d)){ lg&&lg(`… ${nm(d.c)} na Ławce jest chroniony${d.c.tera?" (Tera)":""} – nie dostaje obrażeń.`); return; } let x=dOf(d); d.dmg+=x; lg&&lg(`… ${nm(d.c)} dostaje ${fx.salvo.cnt?x/10+" znaczników obrażeń":x}.`); };
    let L=tg(); if(p.i===H&&!fx.salvo.cnt){ const ok=L.filter(d=>d===o.act||!benchSafe(o,d)); if(ok.length) L=ok; } /* zgł. 140507 */ const n=Math.min(N,L.length);
/* @if cf11 */
    if(p.i===H&&L.length>n){ pick(`„${a.n}”: wybierz ${n===1?"1 Pokémona":n+" Pokémony"} rywala (${fx.salvo.perC?D+" za każdy znacznik obrażeń":"po "+D+" obrażeń"})`,L.map(d=>({f:d,c:d.c})),n,n,sel=>{ for(const x of sel) hit(x.f); if(cont) cont(); else afterHit(p,o,f); }); return; }
/* @else */
    if(p.i===H&&L.length>n){ pick(`„${a.n}”: wybierz ${n===1?"1 Pokémona":n+" Pokémony"} rywala (${fx.salvo.perC?D+" za każdy znacznik obrażeń":"po "+D+" obrażeń"})`,L.map(d=>({f:d,c:d.c})),n,n,sel=>{ for(const x of sel) hit(x.f); afterHit(p,o,f); }); return; }
/* @endif */
    const sc=d=>(dOf(d)>0&&hpOf(d)-d.dmg<=dOf(d)?1000*(d.c._prizes||1):0)+(d===o.act?50:0)+dOf(d)+d.dmg-(d!==o.act&&benchSafe(o,d)?5000:0);
/* @if cf11 */
    for(const d of L.slice().sort((x,y)=>sc(y)-sc(x)).slice(0,n)) hit(d); if(cont) cont(); else afterHit(p,o,f); }
/* @else */
    for(const d of L.slice().sort((x,y)=>sc(y)-sc(x)).slice(0,n)) hit(d); afterHit(p,o,f); }
/* @endif */
/* @if fix_karty2 */
  function salvoAtk(p,o,f,a,fx){ const N=fx.salvo.n, D=fx.salvo.d, tg=()=>(fx.salvo.act?[o.act]:fx.salvo.bench?o.bench:[o.act,...o.bench]).filter(Boolean).filter(d=>!fx.salvo.spE||d.att.some(x=>x&&x.c==="E"&&!x.basicE)); /* seria 42: bench; 118: spE */
/* @else */
  function salvoAtk(p,o,f,a,fx){ const N=fx.salvo.n, D=fx.salvo.d, tg=()=>(fx.salvo.bench?o.bench:[o.act,...o.bench]).filter(Boolean).filter(d=>!fx.salvo.spE||d.att.some(x=>x&&x.c==="E"&&!x.basicE)); /* seria 42: bench; 118: spE */
/* @endif */
    if(fx.salvo.uniq) return splitAtk(p,o,f,a,fx,tg);
    const hit=d=>{ if(!fx.salvo.cnt&&d!==o.act&&benchSafe(o,d)){ lg&&lg(`… ${nm(d.c)} na Ławce jest chroniony${d.c.tera?" (Tera)":""} – nie dostaje obrażeń.`); return; } d.dmg+=D; lg&&lg(fx.salvo.cnt?`… ${nm(d.c)} dostaje znacznik obrażeń.`:`… ${nm(d.c)} dostaje ${D}.`); };
    if(p.i===H){ const go=k=>{ let lv=tg().filter(d=>d.dmg<hpOf(d)); { const ok=lv.filter(d=>fx.salvo.cnt||d===o.act||!benchSafe(o,d)); if(ok.length) lv=ok; } /* zgł. 140507 */ if(k>N||!lv.length){ afterHit(p,o,f); return; } pick(`„${a.n}”: wybierz Pokémona rywala (${k}/${N}, ${fx.salvo.cnt?"1 znacznik obrażeń":"po "+D+" obrażeń"})`,lv.map(d=>({f:d,c:d.c})),1,1,sel=>{ hit(sel[0].f); go(k+1); }); }; go(1); return; }
    const live=tg().filter(d=>fx.salvo.cnt||d===o.act||!benchSafe(o,d)), add=new Map(); let left=N; const rem=d=>hpOf(d)-d.dmg-(add.get(d)||0)*D;
    while(left>0&&live.length){ let best=null,bv=-1; for(const d of live){ const need=Math.ceil(rem(d)/D); if(need<=0||need>left) continue; const v=(d.c._prizes||1)*100/need+(d===o.act?1:0); if(v>bv){bv=v;best=d;} }
      if(!best){ best=live.includes(o.act)?o.act:live[0]; add.set(best,(add.get(best)||0)+left); left=0; break; }
      const need=Math.ceil(rem(best)/D); add.set(best,(add.get(best)||0)+need); left-=need; }
    for(const [d,k] of add){ d.dmg+=k*D; lg&&lg(`… ${nm(d.c)} dostaje ${k*D}${k>1?` (${k}×${D})`:""}.`); }
    afterHit(p,o,f); }
  // Target Together: wybierz Pokémona rywala, rzuć monetą za każdego własnego Pokémona z nazwą z tekstu, X obrażeń za orła
  function ttAtk(p,o,f,a,fx){ const n=all(p).filter(g=>g.c.n.includes(fx.tt.name)).length, X=fx.tt.d, tg=[o.act,...o.bench].filter(Boolean);
    const wr=(d,x)=>{ if(x<=0||d!==o.act) return x; if(wkOf(d,p).some(w=>(f.c.t||[]).includes(w))) x*=2; if((d.c.r||[]).some(w=>(f.c.t||[]).includes(w.type))) x=Math.max(0,x-30); return x; };
    const go=d=>atkCoins(p,f,n,`„${a.n}”`,h=>{ let x=wr(d,h*X), why=""; if(d!==o.act&&benchSafe(o,d)&&x>0){ x=0; why=" (ten Pokémon na Ławce nie dostaje obrażeń od ataków)"; } d.dmg+=x; lg&&lg(`… ${nm(d.c)}${d===o.act?"":" (Ławka)"} dostaje ${x}${why}.`); afterHit(p,o,f); });
    if(p.i===H){ pick(`„${a.n}”: wybierz Pokémona rywala (rzutów: ${n}, po ${X} obrażeń za orła)`,tg.map(d=>({f:d,c:d.c})),1,1,sel=>go(sel[0].f)); return; }
    const pk=need=>{ let s=0; for(let k=need;k<=n;k++){ let c=1; for(let j=0;j<k;j++) c=c*(n-j)/(j+1); s+=c/Math.pow(2,n); } return s; };
    let best=o.act, bv=-1; for(const d of tg){ const per=wr(d,X); if(d!==o.act&&benchSafe(o,d)||per<=0) continue; const need=Math.max(1,Math.ceil((hpOf(d)-d.dmg)/per)); const v=(need<=n?pk(need)*(d.c._prizes||1)*100:0)+(d===o.act?n*per/20:0); if(v>bv){bv=v;best=d;} }
    go(best); }
  // --- stany specjalne (Special Conditions) i przegląd między turami (Pokémon Checkup) ---
/* @if cf11 */
  const stOf=f=>{ if(f.st&&(f.st.sp||f.st.poison||f.st.burn)&&(f.e&&f.e.length&&FG35()||bubbly(f)||RUL35.stAny(f))) f.st=null; return f.st||(f.st={sp:null,poison:false,burn:false,parT:-1}); };
/* @else */
  const stOf=f=>{ if(f.st&&(f.st.sp||f.st.poison||f.st.burn)&&(f.e&&f.e.length&&stadIs("Festival Grounds")||bubbly(f))) f.st=null; return f.st||(f.st={sp:null,poison:false,burn:false,parT:-1}); };
/* @endif */
  const clearSt=f=>{ f.st={sp:null,poison:false,burn:false,parT:-1}; };
  const canAct=f=>{ const s=stOf(f); return s.sp!=="asleep"&&s.sp!=="paralyzed"; };
/* @if cf11 */
  function applyCond0(f,list){ if(f.e&&f.e.length&&FG35()||bubbly(f)) return; const s=stOf(f); for(const c of list){ if(c==="poison") s.poison=true; else if(c==="burn") s.burn=true; else { if(c==="confused"&&/This Pokémon can't be Confused/i.test(f.c._sup||"")) continue; if(c==="asleep"&&/This Pokémon can't be Asleep/i.test(f.c._sup||"")&&!wtOff(f)) continue; s.sp=c; if(c==="confused") s.cnfX=0; if(c==="paralyzed") s.parT=T; } } }
/* @else */
  function applyCond0(f,list){ if(f.e&&f.e.length&&stadIs("Festival Grounds")||bubbly(f)) return; const s=stOf(f); for(const c of list){ if(c==="poison") s.poison=true; else if(c==="burn") s.burn=true; else { if(c==="confused"&&/This Pokémon can't be Confused/i.test(f.c._sup||"")) continue; if(c==="asleep"&&/This Pokémon can't be Asleep/i.test(f.c._sup||"")&&!wtOff(f)) continue; s.sp=c; if(c==="confused") s.cnfX=0; if(c==="paralyzed") s.parT=T; } } }
/* @endif */
  const ST_PL={asleep:"śpi",paralyzed:"sparaliżowany",confused:"zdezorientowany",poison:"zatruty",burn:"poparzony"};
  function sandSt(){ for(const q of P){ const f=q.act, o=P[1-q.i]; let m; if(!f||wtOff(f)||!(m=(f.c._sup||"").match(/^During Pokémon Checkup, if this Pokémon is in the Active Spot, put (\d+) damage counters? on each of your opponent's Basic Pokémon/i))) continue; const L=all(o).filter(g=>g.c.sub==="Basic"&&g.dmg<hpOf(g)); if(!L.length) continue; for(const g of L) g.dmg+=10*m[1]; lg&&lg(`${nm(f.c)}: Sand Stream – ${m[1]} znaczniki obrażeń na każdym Podstawowym Pokémonie rywala.`); for(const g of L) if(g.dmg>=hpOf(g)&&all(o).includes(g)) ko(q,o,g); } } /* seria 126: Sand Stream */
  function checkup(){ for(const q of P) q.wAt=0; fanMiedzy(); frosFx(); sandSt(); for(const q of P){ const f=q.act; if(!f) continue; const s=stOf(f), o=P[1-q.i];
      if(s.poison){ const pz=10+(f.st&&f.st.psn||0); f.dmg+=pz; lg&&lg(`${nm(f.c)} – trucizna: ${pz} obrażeń.`); /* seria 82: psn */ const tx=o.act&&!wtOff(o.act)&&(o.act.c._sup||"").match(/put (\d+) more damage counters on your opponent's Poisoned Pokémon during Pokémon Checkup/i); if(tx){ f.dmg+=+tx[1]*10; lg&&lg(`… ${nm(o.act.c)}: +${+tx[1]*10} obrażeń od trucizny.`); } } // seria 22: Toxic Subjugation
      if(s.burn){ f.dmg+=20; lg&&lg(`${nm(f.c)} – oparzenie: 20 obrażeń.`); for(const mg of all(o)){ const mm=!wtOff(mg)&&(mg.c._sup||"").match(/During Pokémon Checkup, put (\d+) more damage counters on your opponent's Burned Pokémon/i); if(mm){ f.dmg+=+mm[1]*10; lg&&lg(`… ${nm(mg.c)}: Magma Surge – +${+mm[1]*10} obrażeń od oparzenia.`); } } /* seria 115 */ if(flip("oparzenie")){ s.burn=false; lg&&lg(`${nm(f.c)}: oparzenie mija.`); } }
/* @if !cf11 */
      if(s.sp==="asleep"){ if(flip("sen")){ s.sp=null; lg&&lg(`${nm(f.c)} budzi się.`); } else if(f.dmg>0&&!wtOff(f)&&/^If this Pokémon remains Asleep during Pokémon Checkup, heal all damage from this Pokémon/i.test(f.c._sup||"")){ f.dmg=0; lg&&lg(`${nm(f.c)}: Good Sleep – leczy wszystkie obrażenia.`); } } /* seria 126 */
/* @else */
      if(s.sp==="asleep"){ if(flip("sen")){ s.sp=null; lg&&lg(`${nm(f.c)} budzi się.`); } else if(f.dmg>0&&!wtOff(f)&&/^If this Pokémon remains Asleep during Pokémon Checkup, heal all damage from this Pokémon/i.test(f.c._sup||"")){ f.dmg=0; f.healT=T; lg&&lg(`${nm(f.c)}: Good Sleep – leczy wszystkie obrażenia.`); } } /* seria 126 */
/* @endif */
      if(s.sp==="paralyzed"&&q.i===cur&&s.parT<T){ s.sp=null; lg&&lg(`${nm(f.c)} nie jest już sparaliżowany.`); }
      if(f.dmg>=hpOf(f)) ko(o,q,f); } }
  function checkWin(){ const W=[0,0], why=["",""]; for(const q of P){ if(q.taken>=6){ W[q.i]++; why[q.i]=why[q.i]||"prizes"; } if(!q.act&&!q.bench.length){ W[1-q.i]++; why[1-q.i]=why[1-q.i]||"nopoke"; } }
    if(!W[0]&&!W[1]) return null; if(W[0]===W[1]){ lg&&lg("<b>Obaj gracze wygrywają w tej samej chwili – remis.</b>"); return result(-1,"tie"); } const w=W[0]>W[1]?0:1; return result(w,why[w]); }
  // --- przebieg tury ---
  const MAXT=opt.maxT||60;
  function startTurn(){ if(OVER) return; T++; const p=P[cur], o=P[1-cur]; p.turns=(p.turns||0)+1; p.drew=null; p.actAtStart=p.act; for(const g of all(p)){ g.d0=g.dmg; g.d0T=T; } /* seria 37: leczenie w tej turze */
    lg&&lg(`<b class="tn">Tura ${T} – ${esc(p.name)} (nagrody ${P[H]&&P[1-H]?`Ty ${P[H].taken}:${P[1-H].taken} rywal`:`${P[0].taken}:${P[1].taken}`})</b>`);
    if(!p.deck.length){ lg&&lg(`${esc(p.name)} nie może dobrać karty – przegrywa.`); result(o.i,"deck"); return; }
    draw(p,1); p.drew=p.hand[p.hand.length-1]; }
  // Special Red Card: rywal tasuje rękę, wkłada ją na spód talii i (jeśli coś włożył) dobiera N kart
  function redCardFx(p,o,R){ const h=o.hand.filter(Boolean); if(!h.length){ lg&&lg(`… ${esc(o.name)} nie ma kart na ręce – nic się nie dzieje.`); return; }
    o.hand=[]; shuffleArr(h,r); o.deck.unshift(...h); lg&&lg(`… ${esc(o.name)} wkłada ${h.length} kart z ręki na spód talii.`); draw(o,R.draw); lg&&lg(`… ${esc(o.name)} dobiera ${R.draw} karty.`); }
  // „You can't use more than 1 X Ability during your turn”
  const drawOk=(p,f,D)=>(!D.kod||p.koT===T-1)&&(!D.actOnly||p.act===f);
  const onceOk=(p,S)=>!S.once||!(p.abT&&p.abT[S.once]===T);
  const markOnce=(p,S)=>{ if(S.once) (p.abT=p.abT||{})[S.once]=T; };
  // Lunatone – Lunar Cycle: z Solrockiem w grze odrzuć Basic {F} Energy z ręki, dobierz 3 karty
  const gfinL=(p,f,S)=>f===p.act&&p.bench.length<benchMax(p)?p.discard.filter(x=>x&&x.c==="P"&&isBasic(x)&&(x.hp||0)<=S.gfin):[]; /* seria 102 */
  const gfinDo=(p,c,who)=>{ p.discard.splice(p.discard.indexOf(c),1); p.bench.push(put(p,c)); lg&&lg(`${who}: ${nm(c)} z kupki odrzuconych na Ławkę.`); };
  function mbody0(p){ if(fanZakaz(p,"play_stadium")) return true; const o=P.find(x=>x!==p); return !!(o&&o.act&&!wtOff(o.act)&&(o.act.c.ab||[]).some(z=>/^As long as this Pokémon is in the Active Spot, your opponent can't play any Stadium cards from their hand/i.test(z.e||""))); } /* seria 104: Massive Body */
  const bwindL=o=>o&&o.act&&!rocky(o.act)?o.act.att.filter(x=>x&&x.c==="E"):[];
  const bwindDo=(o,e)=>{ const d=o.act; d.att.splice(d.att.indexOf(e),1); o.hand.push(e); d.e=d.att.flatMap(x=>provOn(x,d.c)); lg&&lg(`… ${nm(e)} wraca na rękę rywala.`); }; /* seria 105 */
  const SSL=[["poison","Zatrucie (Poisoned)"],["burn","Oparzenie (Burned)"],["confused","Dezorientacja (Confused)"]];
  const sslDo=(d,k)=>{ applyCond(d,[k]); lg&&lg(`… ${nm(d.c)}: ${SSL.find(x=>x[0]===k)[1]}.`); };
  const thOk=(f,S)=>hpOf(f)-f.dmg>S.theart.n;
  const thDo=(f,S,who)=>{ f.dmg+=S.theart.n; f.thB={T,b:S.theart.b}; lg&&lg(`${who}: ${nm(f.c)} kładzie na sobie ${S.theart.n/10} znaczników – w tej turze ataki zadają ${S.theart.b} więcej Aktywnemu rywala.`); }; /* seria 106 */
  const awingL=o=>o?[o.act,...o.bench].filter(g=>g&&(g.under||[]).length&&!rocky(g)):[];
  const awingDo=(o,d)=>{ const up=d.c; d.c=d.under.pop(); d.ev=T; lsEnd(d); o.hand.push(up); lg&&lg(`… ${nm(up)} wraca na rękę rywala – teraz ${nm(d.c)}.`); };
  const shearDo=p=>{ const o=P[1-p.i]; if(o&&o.deck.length){ const c=o.deck.pop(); o.discard.push(c); lg&&lg(`… wierzchnia karta talii rywala odrzucona: ${nm(c)}.`); } }; /* seria 108 */
/* @if !cf11 */
  const ohealDo=p=>{ const a=p.act; if(!a) return; const h=Math.min(hx(30),a.dmg); a.dmg-=h; const s0=stOf(a); let w=""; if(s0.sp){ w=s0.sp; s0.sp=null; s0.parT=-1; } else if(s0.poison){ w="poison"; s0.poison=false; } else if(s0.burn){ w="burn"; s0.burn=false; } lg&&lg(`… ${nm(a.c)} leczy ${h}${w?" i pozbywa się stanu specjalnego":""}.`); };
/* @else */
  const ohealDo=p=>{ const a=p.act; if(!a) return; const h=Math.min(hx(30),a.dmg); a.dmg-=h; if(h>0) a.healT=T; const s0=stOf(a); let w=""; if(s0.sp){ w=s0.sp; s0.sp=null; s0.parT=-1; } else if(s0.poison){ w="poison"; s0.poison=false; } else if(s0.burn){ w="burn"; s0.burn=false; } lg&&lg(`… ${nm(a.c)} leczy ${h}${w?" i pozbywa się stanu specjalnego":""}.`); };
/* @endif */
  const megaG=p=>all(p).some(g=>/^Mega .* ex$/.test(g.c.n)&&(g.c.t||[]).includes("Grass"));
/* @if !cf11 */
  const xhealDo=(g,n)=>{ const h=Math.min(hx(n),g.dmg); g.dmg-=h; lg&&lg(`… ${nm(g.c)} leczy ${h}.`); }; /* seria 110 */
/* @else */
  const xhealDo=(g,n)=>{ const h=Math.min(hx(n),g.dmg); g.dmg-=h; if(h>0) g.healT=T; lg&&lg(`… ${nm(g.c)} leczy ${h}.`); }; /* seria 110 */
/* @endif */
  const lchL=(p,f)=>p.bench.includes(f)&&p.act&&/^Larry's /.test(p.act.c.n)?p.hand.filter(c=>c&&c.c==="E"):[];
  const lchDo=(p,c,who)=>{ const a=p.act; p.hand.splice(p.hand.indexOf(c),1); a.att.push(c); a.e.push(...provOn(c,a.c)); lg&&lg(`${who}: ${nm(c)} do ${nm(a.c)}.`); };
  const dsdDraw=(p,who)=>{ draw(p,1); lg&&lg(`${who}: dobiera kartę.`); }; /* seria 111 */
  const lunarCards=(p,S)=>p.hand.filter(x=>x&&x.basicE&&x._etype===S.lunar.type);
  const lunarOk=(p,S)=>(!S.lunar.mon||all(p).some(g=>g.c.n===S.lunar.mon))&&lunarCards(p,S).length>0&&onceOk(p,S);
  function lunarUse(p,S,who){ const c=lunarCards(p,S)[0]; p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); lg&&lg(`${who}: odrzuca ${nm(c)} z ręki i dobiera ${S.draw.mode==="refill"?"do "+S.draw.n+" kart na ręce":S.draw.n+" karty"}.`); drawEff(p,S.draw); }
  // Toxtricity – Sinister Surge: Energia z talii na Pokémona z Ławki + znaczniki obrażeń na nim
  const benchTg=(p,A)=>p.bench.filter(g=>!A.only||!A.only.length||(g.c.t||[]).some(t=>A.only.includes(t)));
  const eSrc=(p,A)=>A.from==="discard"?p.discard:p.deck;
  const deckHasE=(p,A)=>eSrc(p,A).some(c=>c&&c.basicE&&(!A.types||!A.types.length||A.types.includes(c._etype)));
  function benchAccel(p,A,f,g,who){ const src=eSrc(p,A), i=src.findIndex(c=>c&&c.basicE&&(!A.types||!A.types.length||A.types.includes(c._etype))); if(i<0){ lg&&lg(`${who}: ${src===p.deck?"w talii":"na kupce odrzuconych"} nie ma pasującej Energii.`); if(src===p.deck) shuffleArr(p.deck,r); return; }
    const c=src.splice(i,1)[0]; g.att.push(c); g.e.push(...provOn(c,g.c)); if(src===p.deck) shuffleArr(p.deck,r); lg&&lg(`${who}: zdolność ${nm(f.c)} – ${nm(c)} do ${nm(g.c)}.`);
    if(A.counters){ g.dmg+=A.counters*10; lg&&lg(`… ${nm(g.c)} dostaje ${A.counters} znaczniki obrażeń (${A.counters*10}).`); if(g.dmg>=hpOf(g)) ko(P[1-p.i],p,g); } }
/* @if bot_worker */
  function botTurn(){ try{ botTurn1(); } finally{ if(!LA_IN) PLin=null; } }
  function botTurn1(){ if(OVER) return; const p=P[cur]; if(p.S&&p.S.look&&!LA_IN&&!PEND){ if(p.W.sqV===1&&!AUDM) sqTurn(p); if(p.W.sqV===2&&!AUDM) sqBeam(p); if(OVER||p._sqEnd===T) return; if(p.W.sqV===2&&!AUDM&&!p.W.sqLA){ try{ botTurn0(); } finally{ p.LA=null; } return; } const v=laChoose(p); p.LA=p.S.look===2?null:v; } try{ botTurn0(); } finally{ p.LA=null; } }
/* @else */
  function botTurn(){ if(OVER) return; const p=P[cur]; if(p.S&&p.S.look&&!LA_IN&&!PEND){ if(p.W.sqV===1&&!AUDM) sqTurn(p); if(p.W.sqV===2&&!AUDM) sqBeam(p); if(OVER||p._sqEnd===T) return; if(p.W.sqV===2&&!AUDM&&!p.W.sqLA){ try{ botTurn0(); } finally{ p.LA=null; } return; } const v=laChoose(p); p.LA=p.S.look===2?null:v; } try{ botTurn0(); } finally{ p.LA=null; } }
/* @endif */
  /* ---- look (2026-11-27): migawka stanu, kopie partii, ocena ---- */
  const LA_KEEP=new Set(["S","X","W"]);
  function laCl(v,M){ if(v===null||typeof v!=="object") return v; let c=M.get(v); if(c) return c;
    if(Array.isArray(v)){ c=new Array(v.length); M.set(v,c); for(let i=0;i<v.length;i++) c[i]=laCl(v[i],M); return c; }
    if(typeof v.c==="string"&&typeof v.n==="string") return v; /* karta – niezmienna, wspólna */
    if(v instanceof Set){ c=new Set(); M.set(v,c); for(const x of v) c.add(laCl(x,M)); return c; }
    if(v instanceof Map){ c=new Map(); M.set(v,c); for(const [k,x] of v) c.set(k,laCl(x,M)); return c; }
    c={}; M.set(v,c); for(const k of Object.keys(v)) c[k]=laCl(v[k],M); return c; }
  function laSnap(){ const M=new Map(P.map(q=>[q,q])); const F=P.map(q=>{ const o={}; for(const k of Object.keys(q)) o[k]=LA_KEEP.has(k)?q[k]:laCl(q[k],M); return o; });
    return {F,T,OVER:laCl(OVER,M),cur,first,PEND,H,rN,ACTR,STAD:laCl(STAD,M)}; }
  function laLoad(s){ const M=new Map(P.map(q=>[q,q]));
    P.forEach((q,i)=>{ const F=s.F[i]; for(const k of Object.keys(q)) if(k!=="act"&&!(k in F)) delete q[k]; for(const k of Object.keys(F)) if(k!=="act") q[k]=LA_KEEP.has(k)?F[k]:laCl(F[k],M); q.act=laCl(F.act,M); });
    T=s.T; OVER=laCl(s.OVER,M); cur=s.cur; first=s.first; PEND=s.PEND; H=s.H; ACTR=s.ACTR; STAD=laCl(s.STAD,M); rN=s.rN; r0=rng32(((seed|0)+Math.imul(rN,0x6D2B79F5))|0); }
  function laHide(pi){ const me=P[pi], op=P[1-pi];
    { const pool=[...me.deck,...me.prizes], k=me.prizes.length; shuffleArr(pool,r); me.prizes=pool.slice(0,k); me.deck=pool.slice(k); }
    { const hand=op.hand.filter(Boolean), nh=hand.length, real=[...hand,...op.deck.filter(Boolean),...op.prizes.filter(Boolean)], nul=[...op.deck,...op.prizes].filter(x=>!x);
      shuffleArr(real,r); const h=real.splice(0,nh), rest=[...real,...nul]; shuffleArr(rest,r); const k=op.prizes.length; op.hand=h; op.prizes=rest.slice(0,k); op.deck=rest.slice(k); } }
  let MLF=0; function mlProb(pi){ MLF=1; try{ return 0.5+laEval(pi)/1000; } finally{ MLF=0; } }
  function sqAtkUseful(f,a){ if(!a) return false; let fx={}; try{ fx=atkFx(a)||{}; }catch(e){}
    return !!(fx.noItem||fx.drawN||fx.refill||fx.drawTo||fx.mayDraw||fx.srch||fx.findP||fx.itemS||fx.tutorN||fx.evoP||fx.acc||fx.deckAtt||fx.harv||fx.harvN||fx.handE||fx.eHand||fx.teaE||fx.tutorE||fx.lcatch||fx.mill||fx.pushD||fx.oppDisc||fx.bind||fx.freeze||fx.cond||fx.shufO||fx.shield||fx.guard||fx.seek||fx.copy); }
  function laKoN(q,left){ const z=all(q).map(f=>f.c._prizes||1).sort((a,b)=>b-a); let n=0,t=0; for(const x of z){ if(t>=left) break; t+=x; n++; } return n+Math.max(0,left-t); }
  function laDeckDiscE(q){ if(q._dde!=null) return q._dde; const L=(q.S&&q.S.list)||[]; return q._dde=L.some(c=>c&&c._S&&c._S.accel&&c._S.accel.from==="discard"); }
  function laEval2(pi){ if(OVER) return OVER.w===pi?1e6:OVER.w<0?0:-1e6;
    const me=P[pi], op=P[1-pi], W=me.W, g=k=>W[k]!=null?W[k]:BOTW_DEF[k];
    const thr=(a,d,A,D)=>{ if(!a||!d) return 0; try{ const x=bestAtk(a,A,D), hl=hpOf(d)-d.dmg, pz=d.c._prizes||1; if(x&&x.x>=hl&&x.x>0) return g("laTh")*pz; if(x&&x.x>0) return g("laThP")*pz*Math.min(1,x.x/Math.max(1,hl)); if(x&&sqAtkUseful(a,x.a)&&T<=4) return 35; }catch(e){} return 0; };
    const side2=(q,o)=>{ let v=q.act?0:-g("laNoAct"); const eng=new Set(), bSc=[], dq=dcQ(q);
      for(const f of all(q)){ const h=Math.max(1,hpOf(f)), hf=Math.max(0,h-f.dmg)/h, pz=f.c._prizes||1, S=f.c._S||{};
        const ba=bestAtk(f,q,o), ta=topAtk(f,q), em=ta?eNeed(f,ta):9;
        const rdy=!!(ba&&(ba.x>0||sqAtkUseful(f,ba.a)));
        const isEng=!!(S.draw||S.search||S.tutor||S.dig||S.accel||S.adrena||S.lunar||S.chains||S.hswitch||S.skyline||S.healA||S.curse||S.emove);
        const isFuel=!!(dq&&dcFit(dq,f.c)&&f!==q.act&&f.att.length===0);
        const hpScale=f===q.act?35:(rdy?32:em===1?22:isEng?18:isFuel?0:8);
        let cs=hf*hpScale+(f.c.stage==="Stage 2"?28:f.c.stage==="Stage 1"?14:0);
        if(rdy) cs+=55+Math.min(60,(ba.x||0)/4);
        else if(em===1) cs+=28+Math.min(35,potential(f)/6);
        else cs+=Math.min(25,f.att.length*10);
        if(isEng&&!wtOff(f)) eng.add(f.c.n);
        if(f===q.act) v+=cs+10;
        else { bSc.push(cs); if(pz>1&&f.att.length===0&&o.prizes.length<=4&&!isEng) v-=25*(pz-1); } }
      bSc.sort((a,b)=>b-a);
      for(let i=0;i<bSc.length;i++) v+=i<2?bSc[i]:Math.min(10,bSc[i]*0.15);
      v+=eng.size*25;
      const hLen=q.hand.filter(Boolean).length;
      v+=hk(q)?8*hLen:g("laHand")*Math.min(8,hLen);
      if(dq) v+=24*Math.min(dq.n+2,q.discard.filter(c=>dcFit(dq,c)).length);
      if(laDeckDiscE(q)) v+=4*Math.min(4,q.discard.filter(c=>c&&c.basicE).length);
      if(q.deck.length<=4) v-=80*(5-q.deck.length);
      return v; };
    const mapW=Math.max(130,g("laMap")), pm=mapW*(laKoN(me,op.prizes.length)-laKoN(op,me.prizes.length));
    const th=thr(me.act,op.act,me,op), tho=thr(op.act,me.act,op,me);
    return pm+g("laPz")*(me.taken-op.taken)+side2(me,op)-side2(op,me)+th-g("laTho")*tho; }
  /* vfV=2 (Filar 2 Krok 2A): 86 cech bazowych [0..85] bez zmian + 11 cech strukturalnych per strona (me: [86..96], op: [97..107]) = 108; zero nazw kart */
  function valFeat(pi,ver){ const me=P[pi], op=P[1-pi], v2=(ver!=null?ver:((me.W&&me.W.vfV===2)||(op.W&&op.W.vfV===2)?2:1))===2;
    const extra=[];
    const sideF=(q,o)=>{ const M=all(q), rm=roleMapOf(q), ac=q.act, hand=q.hand.filter(Boolean);
      let aHp=0,aHf=0,aPz=0,aRc=0,aAtt=0,aSt=0,aDmg=0,aKO=0,aU0=0;
      if(ac){ const mh=Math.max(1,hpOf(ac)); aHp=Math.max(0,mh-ac.dmg)/350; aHf=Math.max(0,mh-ac.dmg)/mh; aPz=(ac.c._prizes||1)/3; aRc=rcOf(ac)/4; aAtt=ac.att.length/5; aSt=(ac.c.stage==="Stage 2"?2:ac.c.stage==="Stage 1"?1:0)/2;
        const ba=bestAtk(ac,q,o); if(ba){ aDmg=Math.min(1.5,(ba.x||0)/300); aKO=ba.ko?1:0; aU0=sqAtkUseful(ac,ba.a)?1:0; } }
      let totHp=0,totE=0,rdy=0,nr1=0,maxBP=0,mp=0,emp=0,s1=0,s2=0,piv=0,och=0; const eng=new Set();
      let bEnCnt=0,bEnSum=0,bDmgCnt=0,bMaxAtk=0;
      for(const f of M){ const mh=Math.max(1,hpOf(f)), hl=Math.max(0,mh-f.dmg), pz=f.c._prizes||1, ck=cechyKarty(f.c);
        totHp+=hl; totE+=f.att.length; if(pz>1) mp++; if(f.c.stage==="Stage 1") s1++; if(f.c.stage==="Stage 2") s2++;
        const ba=bestAtk(f,q,o), ta=topAtk(f,q), em=ta?eNeed(f,ta):9;
        if(ba&&(ba.x>0||sqAtkUseful(f,ba.a))) rdy++; else if(em===1) nr1++;
        if(f!==ac){ maxBP=Math.max(maxBP,potential(f)); if(pz>1&&f.att.length===0&&!(ck[21]||ck[22]||ck[23]||ck[28])) emp++;
          if(v2){ if(f.att.length>0) bEnCnt++; bEnSum+=f.att.length; if(f.dmg>0) bDmgCnt++; if(ba&&ba.x>bMaxAtk) bMaxAtk=ba.x; } }
        if(ck[21]||ck[22]||ck[23]||ck[28]||ck[29]) eng.add(f.c.n);
        if(ck[28]||(f.c.stage==="Basic"&&rcOf(f)===0)) piv=1;
        if(ck[24]||ck[25]||ck[26]) och=1; }
      let hNap=0,hSil=0,hEn=0,hSup=0,hGust=0,hSearch=0,hRecSw=0;
      for(const c of hand){ if(c.c==="E") hEn++; if(c.sub==="Supporter") hSup++; const rr=rm[c.n]; if(rr){ if(rr.r.includes("napastnik")) hNap++; if(rr.r.includes("silnik")) hSil++; }
        if(v2){ const ck=cechyKarty(c); if(ck[42]) hGust++; if(ck[35]||ck[36]||ck[38]) hSearch++; if(ck[41]||ck[44]||(c._S&&c._S.candy)) hRecSw++; } }
      if(v2){
        /* 11 cech v2 per strona (me: 86..96, op: 97..107):
           0 aSp     - dowolny stan specjalny na aktywnym (silnik trzyma w ac.st.{sp,poison,burn})
           1 aLock   - trap / rest (noAtk) / noItem (lub ocean/gaze), zsumowane /2 do [0,1]
           2 aShield - aktywna ochrona/redukcja obrażeń na następną turę (ac.shield / ac.guard), [0,1]
           3 bEnCnt  - Pokémony na ławce z >=1 Energią (/5, clamp 1.5)
           4 bEnSum  - suma Energii na ławce (/8, clamp 1.5)
           5 bDmgCnt - zranione Pokémony na ławce (/5, clamp 1.5)
           6 b2Dmg   - max obrażenia najlepszego ataku z ławki (/300, clamp 1.5)
           7 hGust   - karty gust w ręce (cecha trGust, /2, clamp 1)
           8 hSearch - karty search/ball/energy-search/tutor w ręce (trSzukajP/trSzukajE/trTutor, /3, clamp 1)
           9 hRecSw  - karty switch/recovery/candy w ręce (trSwitch/trOdzysk/_S.candy, /3, clamp 1)
          10 pzRisk  - końcówka nagród: +0.5 jeśli q<=2 nagrody, +0.5 jeśli rywal<=2 nagrody i q ma multi-prizer na stole */
        const st=ac&&ac.st, aSp=st&&(st.sp||st.poison||st.burn)?1:0;
        const trp=ac&&ac.trap&&(ac.trap.ret===T||ac.trap.ret===T+1)?1:0;
        const nAk=(ac&&ac.rest>=0&&(ac.rest===T||ac.rest===T-1||ac.rest===T-2))||(q.restP>=0&&(q.restP===T||q.restP===T-2))?1:0;
        const nIt=(q.noItem===T||q.noItem===T+1||ocean(q)||gaze(q))?1:0;
        const aLock=Math.min(1,(trp+nAk+nIt)/2);
        const aSh=ac&&ac.shield&&ac.shield.T>=T?(ac.shield.kind==="all"?1:0.7):0;
        const aGd=ac&&ac.guard&&ac.guard.T>=T&&ac.guard.n>0?Math.min(1,ac.guard.n/100):0;
        const aShield=Math.min(1,Math.max(aSh,aGd));
        const pzRisk=(q.prizes.length<=2?0.5:0)+(o.prizes.length<=2&&mp>0?0.5:0);
        extra.push(aSp,aLock,aShield,Math.min(1.5,bEnCnt/5),Math.min(1.5,bEnSum/8),Math.min(1.5,bDmgCnt/5),Math.min(1.5,bMaxAtk/300),Math.min(1,hGust/2),Math.min(1,hSearch/3),Math.min(1,hRecSw/3),pzRisk); }
      const dq=dcQ(q), dFuel=dq?q.discard.filter(c=>dcFit(dq,c)).length:0, dBasE=q.discard.filter(c=>c&&c.basicE).length;
      const thKO=ac&&o.act&&threat(o,ac)>=hpOf(ac)-ac.dmg?1:0;
      return [q.prizes.length/6,q.taken/6,laKoN(q,o.prizes.length)/6,q.deck.length/60,q.deck.length<=4?1:0,Math.min(1.5,hand.length/10),q.bench.length/5,Math.min(1.5,q.discard.length/30),
        ac?1:0,aHp,aHf,aPz,aRc,aAtt,aSt,aDmg,aKO,aU0,
        Math.min(1.5,totHp/1000),Math.min(1.5,totE/10),Math.min(1.5,rdy/3),Math.min(1.5,nr1/3),Math.min(1.5,maxBP/300),Math.min(1.5,mp/4),Math.min(1.5,emp/3),Math.min(1.5,s1/3),Math.min(1.5,s2/3),Math.min(1.5,eng.size/4),piv,och,
        Math.min(1.5,hNap/3),Math.min(1.5,hSil/4),Math.min(1.5,hEn/4),Math.min(1.5,hSup/3),Math.min(1.5,dFuel/6),Math.min(1.5,dBasE/6),
        q.sup===T?1:0,q.att===T?1:0,q.ret===T?1:0,thKO]; };
    const base=[Math.min(1.5,T/20),T===1?1:0,T<=3?1:0,STAD?1:0,STAD&&STAD.p===me?1:0,(me.taken-op.taken)/6].concat(sideF(me,op),sideF(op,me));
    return v2?base.concat(extra):base; }
  function valNetEval(pi){ const M=VAL_NET; if(!M) return 0.5;
    const n1=M.b1.length, n2=M.b2.length, n0=M.n_in||Math.floor(M.W1.length/n1), x=valFeat(pi,n0===108?2:1);
    const h1=new Float64Array(n1);
    for(let j=0;j<n1;j++){ let acc=M.b1[j], off=j*n0; for(let i=0;i<n0;i++) acc+=x[i]*M.W1[off+i]; h1[j]=acc>0?acc*M.s1:0; }
    let z=M.b3;
    for(let k=0;k<n2;k++){ let acc=M.b2[k], off=k*n1; for(let j=0;j<n1;j++) acc+=h1[j]*M.W2[off+j]; const a=acc>0?acc*M.s2:0; z+=a*M.W3[k]*M.s3; }
    return 1/(1+Math.exp(-Math.max(-20,Math.min(20,z)))); }
  function laEval(pi){ if(OVER) return OVER.w===pi?1e6:OVER.w<0?0:-1e6; const me=P[pi], op=P[1-pi], W=me.W, g=k=>W[k]!=null?W[k]:BOTW_DEF[k]; /* look 3: wagi la* */
    if(W.evV===2) return laEval2(pi);
    let mlv=0; if(W.mlV||MLF){ const thr=(f,p,o)=>{ if(!f||!o.act) return [0,0]; let x=0; try{ for(const i of atkInfo(f,p,o)) if(i.ok&&i.x!=null) x=Math.max(x,+i.x||0); }catch(e){} const hl=hpOf(o.act)-o.act.dmg; return [x,x>=hl&&x>0?1:0]; };
      const sd=(q,o)=>{ let hp=0,e=0,ex=0,s2=0,dm=0; for(const f of all(q)){ hp+=Math.max(0,hpOf(f)-f.dmg); e+=f.att.length; if((f.c._prizes||1)>1) ex++; if(f.c.stage==="Stage 2") s2++; dm+=f.dmg; } const ac=q.act, th=thr(ac,q,o);
        return [q.prizes.length,q.deck.length,q.hand.filter(Boolean).length,q.bench.length,ac?Math.max(0,hpOf(ac)-ac.dmg):0,ac?ac.att.length:0,ac?(ac.c._prizes||1):0,hp,e,ex,s2,dm,q.discard.length,th[0],th[1],q.taken]; };
      const a=sd(me,op), b=sd(op,me), x=a.concat(b,a.map((v,i)=>v-b[i]),[T,T%2===1?1:0]), M=ML_OCENA; let z=M.b2;
      for(let j=0;j<M.b1.length;j++){ let h=M.b1[j]; for(let i=0;i<x.length;i++) h+=(x[i]-M.mu[i])/(M.sd[i]||1)*M.W1[i][j]; if(h>0) z+=h*M.W2[j]; }
      if(MLF) return 1000*(1/(1+Math.exp(-z))-0.5); mlv=g("laMl")*(1/(1+Math.exp(-z))-0.5); if(W.mlV===1) return mlv; }
    const hpW=g("laHp"), eW=g("laE"), evW=g("laEvo"), hd=g("laHand");
    const side=q=>{ let v=q.act?0:-g("laNoAct"); for(const f of all(q)){ const h=Math.max(1,hpOf(f)), pz=f.c._prizes||1; v+=pz*hpW*Math.max(0,h-f.dmg)/h+eW*f.att.length+(f.c.stage!=="Basic"?evW:0); } return v; };
    const thr=(a,d,A,D)=>{ if(!a||!d) return 0; try{ const x=bestAtk(a,A,D), hl=hpOf(d)-d.dmg, pz=d.c._prizes||1; if(x&&x.x>=hl) return g("laTh")*pz; if(x&&x.x>0) return g("laThP")*pz*Math.min(1,x.x/Math.max(1,hl)); }catch(e){} return 0; };
    const th=thr(me.act,op.act,me,op), tho=me.S.lookOld?0:thr(op.act,me.act,op,me);
    const koN=(q,left)=>{ const z=all(q).map(f=>f.c._prizes||1).sort((a,b)=>b-a); let n=0,t=0; for(const x of z){ if(t>=left) break; t+=x; n++; } return n+Math.max(0,left-t); }; /* boty E2: mapa nagród */
    const pm=W.pmV?g("laMap")*(koN(me,op.prizes.length)-koN(op,me.prizes.length)):0;
    return mlv+pm+g("laPz")*(me.taken-op.taken)+side(me)-side(op)+th-g("laTho")*tho+hd*Math.min(8,me.hand.filter(Boolean).length)-hd*Math.min(8,op.hand.filter(Boolean).length); }
  let AUDM=0, AUDR=null, AUDOFF=0;
  function laChoose(p){ const pi=p.i, S0=laSnap(), ds=((seed|0)^Math.imul(T+1,0x9E3779B1)^Math.imul(rN+7,0x85EBCA6B))|0^AUDOFF;
    const L=all(p), V=[], o=P[1-pi], nw=!p.S.lookOld;
    if(nw&&o.bench.length&&p.hand.some(c=>c&&gustCard(c)&&(c.sub==="Item"?p.noItem!==T&&!ocean(p)&&!gaze(p):c.sub==="Supporter"&&p.sup!==T&&T>1))){ V.push({gust:-1}); o.bench.forEach((f,i)=>V.push({gust:i})); } /* look 2 */
    if(nw&&p.sup!==T){ const sn=[...new Set(p.hand.filter(c=>c&&c.sub==="Supporter").map(c=>c.n))]; if(sn.length){ V.push({sup:"-"}); for(const n of sn) V.push({sup:n}); } }
    if(p.att!==T&&p.hand.some(c=>c&&c.c==="E")) L.forEach((f,i)=>V.push({e:i}));
    if(p.act) for(const n of new Set(atks(p.act).map(a=>a.n))) V.push({atk:n}); V.push({ret:1},{ret:0});
    const K=Math.max(1,(!AUDM&&p.W.mcK>0)?(p.W.mcN>0?Math.max(2,Math.min(p.W.mcK,Math.floor(p.W.mcN/(Math.min(V.length,12)+1)))):p.W.mcK):(p.S.lookK||1)), run=Vr=>{ let sv=0, rec0; for(let k=0;k<K;k++){ const x=run1(Vr,k); sv+=x.v; if(!k) rec0=x.rec; } return {v:sv/K,rec:rec0}; };
    const run1=(Vr,k)=>{ laLoad(S0); r0=rng32((ds+Math.imul(k,0x27D4EB2F))|0); laHide(pi); H=null; LA_IN=1; const me=P[pi], rec={}; me.LA=Vr; LA_REC=rec; let v;
      try{ botTurn0(); me.LA=null; LA_REC=null; endTurn(); if(AUDM||me.W.mcK>0){ let nn=0; const lim=(!AUDM&&me.W.mcD>0)?me.W.mcD*2:80; while(!OVER&&nn++<lim){ startTurn(); if(OVER) break; botTurn0(); endTurn(); } v=OVER?(OVER.w===pi?1:OVER.w<0?.5:0):(nn>lim?mlProb(pi):.5); } else { if(!OVER){ startTurn(); if(!OVER){ botTurn0(); endTurn(); } } v=laEval(pi); } }
      catch(e){ v=-1e9; } finally{ LA_IN=0; LA_REC=null; } return {v,rec}; };
    const base=run({}), R0=base.rec; let best={}, bv=base.v, n=0; if(AUDM) AUDR.push({Vr:{},v:base.v,rec:R0});
    const R0g=R0.gust==null?-1:R0.gust, R0s=R0.sup==null?"-":R0.sup, cap=AUDM?40:p.S.lookOld?8:12;
    for(const Vr of V){ if(n>=cap) break;
      if(Vr.gust!=null&&Vr.gust===R0g) continue; if(Vr.sup!=null&&Vr.sup===R0s) continue;
      if(Vr.e!=null&&(R0.e==null||Vr.e===R0.e)) continue; if(Vr.atk!=null&&(Vr.atk===R0.atk||R0.atk==null)) continue; if(Vr.ret!=null&&(R0.ret==null||Vr.ret===R0.ret)) continue;
      n++; const x=run(Vr); if(AUDM) AUDR.push({Vr,v:x.v}); if(x.v>bv){ bv=x.v; best=Vr; } }
    laLoad(S0); LA_ST.n++; LA_ST.v+=n; if(Object.keys(best).length) LA_ST.x++; return best; }
  const LA_ST={n:0,v:0,x:0};
  /* R3b: poprawa polityki rozgrywką (sekwencje tury) */
  const SQ_ST={t:0,r:0,a:0,err:0}, SQ_K=new Set(["ability","trainer","stadium","evolve","candy","tool","bench","dive","prism","prismS","academy","academyS","factory","grandTree","levincia","commC","buzz","mysteryG","spikemuth"]);
  function sqPr(a,p){ const k=a.k; if(k==="ability"||k==="academy") return 5; if(k==="trainer"){ const c=p.hand[a.hi]; return c&&c.sub==="Supporter"?3:4; } if(k==="evolve"||k==="candy"||k==="dive") return 3; if(k==="tool") return 2; if(k==="bench") return 1; return 4; }
  function sqRoll(S,pi,a,dsv,k){ laLoad(S); r0=rng32((dsv+Math.imul(k,0x27D4EB2F))|0); laHide(pi); H=null; LA_IN=1; const me=P[pi]; let v; me.LA=null; LA_REC=null;
    try{ if(a){ if(wykonaj(a)===false||PEND) throw 0; } botTurn0(); endTurn();
      if(me.W.mcK>0){ let nn=0; const lim=me.W.mcD>0?me.W.mcD*2:80; while(!OVER&&nn++<lim){ startTurn(); if(OVER) break; botTurn0(); endTurn(); } v=OVER?(OVER.w===pi?1:OVER.w<0?.5:0):(nn>lim?mlProb(pi):.5); }
      else { if(!OVER){ startTurn(); if(!OVER){ botTurn0(); endTurn(); } } v=laEval(pi); } }
    catch(e){ v=-1e9; } finally{ LA_IN=0; LA_REC=null; } return v; }
/* @if bot_worker */
  let PLin=null, PLrec=null, PLn=0, PLb=0; const PLtake=ds=>{ if(!PLin||PLin.bad) return null; const e=PLin.l[PLin.i]; if(!e||e.ds!==ds){ PLin.bad=true; PLb++; return null; } PLin.i++; PLn++; return e; }; /* plan sqBeam z Workera: ds = suma kontrolna rundy */
/* @endif */
  function sqTurn(p){ const W=p.W, pi=p.i, K=Math.max(1,W.sqK|0), top=Math.max(1,W.sqTop|0), maxA=(W.sqL|0)||6; let bud=W.sqN|0; SQ_ST.t++;
    for(let st=0;st<maxA;st++){ if(OVER||PEND||!p.act||cur!==pi) break;
      const L=akcjeLegalne(pi), seen=new Set(), C=[]; for(const a of L){ if(!SQ_K.has(a.k)||seen.has(a.label)) continue; seen.add(a.label); C.push({a:{id:a.id,k:a.k,label:a.label},pr:sqPr(a,p),i:C.length}); }
      if(!C.length) break; C.sort((x,y)=>y.pr-x.pr||x.i-y.i); const cs=C.slice(0,top), need=(cs.length+1)*K; if(bud<need) break; bud-=need;
      const S=laSnap(), ds=((seed|0)^Math.imul(T+1,0x9E3779B1)^Math.imul(rN+13,0x85EBCA6B)^Math.imul(st+1,0x2C1B3C6D)^AUDOFF)|0;
      const ev=a=>{ const v=[]; for(let k=0;k<K;k++) v.push(sqRoll(S,pi,a,ds,k)); return v; }; /* wspólne ziarna k dla wszystkich kandydatów (próby sparowane) */
      const bv=ev(null), bm=bv.reduce((x,y)=>x+y,0)/K; let best=null, bestM=-1e9, bestT=0, bestV=bm; SQ_ST.r+=(cs.length+1)*K; const dbg=W.sqDbg?[]:null;
      for(const c of cs){ const v=ev(c.a); let sd=0,m=0; for(let k=0;k<K;k++){ const d=v[k]-bv[k]; m+=d; sd+=d*d; } m/=K; sd=K>1?Math.sqrt(Math.max(0,sd-K*m*m)/(K-1)):0; const t=K>1?(sd>1e-9?m/(sd/Math.sqrt(K)):(m>0?1e9:0)):(m>0?1e9:0); /* t sparowane */
        if(dbg) dbg.push({l:c.a.label,m:+m.toFixed(3),t:+t.toFixed(2)}); if(m>(+W.sqM||0)&&t>(W.sqZ==null?1.5:+W.sqZ)&&m>bestM){ bestM=m; bestT=t; best=c.a; bestV=bm+m; } }
      if(dbg){ SQ_ST.dbg=SQ_ST.dbg||[]; SQ_ST.dbg.push({T,st,bv:+bm.toFixed(3),c:dbg,ch:best&&best.label}); }
      laLoad(S); if(!best) break;
      const a0=ACTR; let res; ACTR=pi; try{ res=wykonaj(best); } catch(e){ SQ_ST.err++; res=false; } finally{ ACTR=a0; }
      if(res===false) break; SQ_ST.a++; window.BOT_LOG&&lg&&lg(`… R3b: ${esc(best.label)} (ocena ${bm.toFixed(3)} → ${bestV.toFixed(3)}, t=${bestT.toFixed(1)}).`); } }
  /* R3b v2 (r3c): beam po sekwencjach akcji, ocena liścia ciągła (laEval po dokończeniu tury i turze rywala) */
  const SQ_K2=new Set([...SQ_K,"energy","retreat"]);
  const sqKey=a=>a.k+"|"+a.label+"|"+(a.karta||"")+"|"+(a.cel||"")+"|"+(a.karta2||"");
  function sqPr2(a,p){ const k=a.k; if(k==="ability") return 5; if(k==="academy"||k==="academyS"){ const c=a.hi!=null?p.hand[a.hi]:null; return c&&c.c==="P"&&!c.ex?4:1; }
    if(k==="trainer"){ const c=p.hand[a.hi]; return c&&c.sub==="Supporter"?3:4; } if(k==="energy") return 4; if(k==="retreat"||k==="evolve"||k==="candy"||k==="dive"||k==="stadium") return 3; if(k==="tool") return 2; if(k==="bench") return 1; return 2; }
  function sqHide(pi){ const me=P[pi], t=me.deck[me.deck.length-1], keep=t&&me.seekTop===t?t:null; if(keep) me.deck.pop(); laHide(pi); if(keep) me.deck.push(keep); } /* jak laHide, ale wierzch położony celowo (seekTop) jest znany botowi */
  function sqAct(a,pk){ const i=cur,h=H; H=i; try{ const b=legal().find(x=>x.id===a.id&&x.k===a.k&&x.label===a.label); if(!b) return false; const res=act(b.id); let f1=1; for(let n=0;PEND&&n<60;n++){ if(f1&&pk!=null&&PEND.options[pk]){ f1=0; choose([pk]); } else { f1=0; botWybor(); } } return res; } finally{ H=h; } } /* jak wykonaj, ale 1. wybór (cel np. Wondrous Patch) może być narzucony */
  function sqFind(pi,key){ const m=/^(.*)#(\d+)$/.exec(key), base=m?m[1]:key; const a=akcjeLegalne(pi).find(x=>sqKey(x)===base); return a?{a,pk:m?+m[2]:null}:null; }
  function sqExec(pi,a,pk){ const p=P[pi], c0=a.hi!=null?p.hand[a.hi]:null, tp=a.k==="academy"||a.k==="academyS"||!!(c0&&c0._S&&c0._S.tutor&&c0._S.tutor.top); const a0=ACTR; let res; ACTR=pi; try{ res=sqAct(a,pk); } finally{ ACTR=a0; }
    if(tp&&res!==false&&!PEND&&!OVER){ const t=p.deck[p.deck.length-1]; if(t&&seekV(p,P[1-pi],p.act,t)>0) p.seekTop=t; } /* jak seekPrep/Cipher bota: wierzch położony celowo (seekTopV) */ return res; }
  function sqHash(pi){ const p=P[pi], o=P[1-pi];
    const fm=f=>f?(f.c.n+":"+f.dmg+":"+f.e.length+(f.tool?":"+f.tool.n:"")+(f.used===T?"u":"")):"-";
    return fm(p.act)+"|"+p.bench.map(fm).sort().join(",")+"|"+p.hand.filter(Boolean).map(c=>c.n).sort().join(",")+"|"+p.discard.length+":"+p.deck.length+":"+(p.sup===T?1:0)+(p.att===T?1:0)+(p.ret===T?1:0)+(p.stad===T?1:0)+(p.acad===T?1:0)+"|"+fm(o.act)+":"+o.bench.length+":"+(STAD?STAD.c.n:""); }
  const bwIsFromDiscard=ti=>/kupki odrzuconych|ze stosu odrzuconych|z odrzuconych|from.*discard/i.test(ti);
  const bwIsEnemyTitle=ti=>/rywala|przeciwnika|opponent/i.test(ti);
  const bwIsOd=ti=>!bwIsFromDiscard(ti)&&!bwIsEnemyTitle(ti)&&/odrzuc|odrzuć|spód|wtasow|discard|bottom|shuffle.*into/i.test(ti);
  function sqTutFallback(p,c){ if(!c) return 0; const v0=cVal(p,c); if(v0>0) return v0;
    const S=c._S||{}, o=P[1-p.i];
    if(c.c==="T"){ let v=0.8; if(S.candy&&candyAny(p)) v=Math.max(v,6); if(c._roles&&c._roles.includes("gust")&&o&&o.bench.length) v=Math.max(v,4);
      if(needE(p)&&(S.esearch||(S.recover&&S.recover.e)||(S.accel&&!S.accel.self))) v=Math.max(v,3.5);
      if(switchCard(c)&&wantSwitch(p,o)) v=Math.max(v,3); if(S.search) v=Math.max(v,3); if(S.draw) v=Math.max(v,2+(S.draw.n||0)/3);
      if(c.sub==="Tool"&&all(p).some(g=>!g.tool)) v=Math.max(v,1.5); if(c.sub==="Stadium"&&(!STAD||STAD.p!==p)&&(!STAD||STAD.c.n!==c.n)) v=Math.max(v,1.5);
      if(S.heal&&all(p).some(g=>g.dmg>=60)) v=Math.max(v,1.5); return v; }
    return c.c==="E"?0.4:c.c==="P"?0.2:0.1; }
  function sqBucket(a,p){ const k=a.k;
    if(k==="ability"||k==="academy"||k==="academyS"||k==="factory"||k==="grandTree"||k==="levincia"||k==="commC"||k==="buzz"||k==="mysteryG"||k==="spikemuth"||k==="prism"||k==="prismS") return "ab";
    if(k==="trainer"){ const c=a.hi!=null?p.hand[a.hi]:null; return c&&c.sub==="Supporter"?"sup":"item"; }
    if(k==="evolve"||k==="candy"||k==="dive") return "evo";
    if(k==="energy") return "en"; if(k==="retreat") return "ret"; if(k==="attack") return "atk"; return "oth"; }
  function sqStratPick(raw,p,cap,polSort){ const B={ab:[],sup:[],evo:[],item:[],en:[],ret:[],atk:[],oth:[]};
    const attF=attacker(p);
    for(const it of raw) B[it.bk||"oth"].push(it);
    if(polSort){
      for(const k of ["ab","sup","evo","item","en","ret","atk","oth"]) B[k].sort((a,b)=>b.pr-a.pr||a.i-b.i);
      if(B.en.length>3) B.en=B.en.slice(0,3);
      if(B.ret.length>2) B.ret=B.ret.slice(0,2);
    } else {
      /* Energia: max 3 cele (attacker, Aktywny, najlepszy potrzebujący z ławki) – nigdy 10 akcji wypychających Supportery! */
      if(B.en.length>3){ const eSc=it=>{ const f=it._f; if(!f) return 0; let s=0; if(f===attF) s+=200; if(f===p.act) s+=100; const ta=topAtk(f,p); if(ta&&eNeed(f,ta)>0) s+=50+potential(f)/5-eNeed(f,ta)*10; return s; };
        B.en.sort((a,b)=>eSc(b)-eSc(a)||a.i-b.i); B.en=B.en.slice(0,3); }
      if(B.ret.length>2){ const rSc=it=>{ const f=it._f; if(!f) return 0; const ba=bestAtk(f,p,P[1-p.i]); return (f===attF?120:0)+(ba?ba.x+(ba.ko?500:0):0)-rcOf(f)*15; };
        B.ret.sort((a,b)=>rSc(b)-rSc(a)||a.i-b.i); B.ret=B.ret.slice(0,2); }
      for(const k of ["ab","sup","evo","item","atk","oth"]) B[k].sort((a,b)=>b.pr-a.pr||a.i-b.i);
    }
    const order=["ab","sup","evo","item","en","ret","atk","oth"], out=[], idx={ab:0,sup:0,evo:0,item:0,en:0,ret:0,atk:0,oth:0};
    let prog=1; while(out.length<cap&&prog){ prog=0; for(const k of order){ if(out.length>=cap) break; if(idx[k]<B[k].length){ out.push(B[k][idx[k]++]); prog=1; } } }
    return out; }
  function sqApply(pi,seq,meta){ let n=0, ended=0, rand=0;
    for(const key of seq){ const fa=sqFind(pi,key); if(!fa) break;
      const rn0=rN, dk0=P[pi].deck.length, res=sqExec(pi,fa.a,fa.pk);
      if(res===false||PEND) throw 0;
      n++; if(rN!==rn0||P[pi].deck.length!==dk0) rand=1;
      if(res==="end"){ ended=1; break; } if(OVER) break; }
    if(meta){ meta.n=n; meta.ended=ended; meta.rand=rand; } return n; }
  function sqEvalVal(pi){ const me=P[pi]; if(me.W.vnV&&VAL_NET&&!OVER) return 0.7*(valNetEval(pi)-0.5)*2000+0.3*laEval2(pi); return laEval(pi); }
  function sqLeaf(S,pi,seq,ds,k,outM){ laLoad(S); r0=rng32((ds+Math.imul(k,0x27D4EB2F))|0); sqHide(pi); H=null; LA_IN=1; const me=P[pi]; me.LA=null; LA_REC=null; let v; const w=me.W.sqW==null?.5:+me.W.sqW;
    try{ const m={n:0,ended:0,rand:0}; sqApply(pi,seq,m);
      if(outM){ outM.h=sqHash(pi); outM.stop=m.ended||(me.W.sqReplan&&m.rand)?1:0; outM.ended=m.ended; }
      if(!OVER){ if(!m.ended) botTurn0(); if(!OVER) endTurn(); }
      const v1=sqEvalVal(pi); let v2=v1;
      if(!OVER&&w>0){ r0=rng32((ds+Math.imul(k,0x27D4EB2F)^0x5bd1e995)|0); startTurn(); if(!OVER){ botTurn0(); endTurn(); } v2=sqEvalVal(pi); } /* tura rywala na wspólnym ziarnie (mniej szumu) */
      const c=me.W.evV===2?(x=>Math.abs(x)>=5e5?(x>0?5000:-5000):Math.max(-1500,Math.min(1500,x))):(x=>Math.max(-1500,Math.min(1500,x)));
      v=(1-w)*c(v1)+w*c(v2); }
    catch(e){ v=null; } finally{ LA_IN=0; LA_REC=null; } return v==null||v!==v?null:v; }
  const polEmbCache=new Map();
  function polCardEmb(c){ if(!c) return null; const key=c.k||c.n; if(key&&polEmbCache.has(key)) return polEmbCache.get(key);
    let ck; try{ ck=cechyKarty(c); }catch(e){ return null; } const e=polEmbVec(ck); if(key&&e) polEmbCache.set(key,e); return e; }
  function sqCands(S,pi,seq,ds,p,cap,d){ laLoad(S); r0=rng32(ds|0); sqHide(pi); H=null; LA_IN=1; let out=[]; try{ const m={n:0,ended:0,rand:0}; sqApply(pi,seq,m);
      if(!OVER&&!PEND&&!m.ended&&cur===pi&&P[pi].act){ const curP=P[pi], W=curP.W, usePol=W.polV>0&&typeof POL_NET!=="undefined"&&POL_NET, d0=d==null?seq.length+1:d, seen=new Set(seq.map(x=>x.replace(/#\d+$/,""))); const L=akcjeLegalne(pi);
      const act0=usePol?curP.act:null, attF0=usePol?attacker(curP):null;
      let atkCnt=0, hasU0=false; if(W.sqAtk){ for(const a of L) if(a.k==="attack"){ atkCnt++; const fa=atkL(curP.act)[a.ai]; if(sqAtkUseful(curP.act,fa)) hasU0=true; } }
      for(const a of L){ const isAtk=W.sqAtk&&a.k==="attack"&&(atkCnt>=2||hasU0);
        if(!SQ_K2.has(a.k)&&!isAtk) continue;
        const key=sqKey(a); if(seen.has(key)) continue; seen.add(key); const pr=isAtk?3:sqPr2(a,curP), bk=sqBucket(a,curP); let vars=null;
        let pMeta=null; if(usePol){ const hc=a.hi!=null?curP.hand[a.hi]:null, f=a.f||(bk==="atk"?act0:null); let hpF=0,nE=0,need=0; if(f){ const mh=Math.max(1,hpOf(f)); hpF=Math.max(0,mh-f.dmg)/mh; nE=f.att.length; const ta=topAtk(f,curP); need=ta?eNeed(f,ta):0; } pMeta=[POL_BK[bk]==null?7:POL_BK[bk],f&&f===act0?1:0,f&&f===attF0?1:0,hpF,nE/5,need/4,pr/5,hc,f?f.c:null]; }
        if(a.k==="trainer"||a.k==="ability"||a.k==="stadium"||a.k==="tool"){ const S1=laSnap(), rn=rN; try{ const a0=ACTR; ACTR=pi; H=pi; try{ const b=legal().find(x=>x.id===a.id&&x.k===a.k&&x.label===a.label); if(b){ act(b.id); const q=PEND;
              if(q&&q.min===1&&q.max===1&&q.options.length>=2&&q.options.length<=5&&q.options.every(o=>o.f)){
                vars=q.options.map((o,j)=>usePol?{j,n:o.f.c.n,vc:o.f.c,sc:(o.f===attacker(curP)?100:0)+potential(o.f)}:{j,n:o.f.c.n,sc:(o.f===attacker(curP)?100:0)+potential(o.f)});
                if(W.sqStrat&&vars.length>3){ vars.sort((x,y)=>y.sc-x.sc); vars=vars.slice(0,3); }
              } else if(W.sqStrat&&q&&(q.min===1||W.bwV>=1&&q.min===0&&bwIsFromDiscard(q.title||""))&&q.max===1&&q.options.length>=2&&q.options.every(o=>o.c&&!o.f)&&(W.bwV>=1?!bwIsOd(q.title||""):!/odrzuc|Odrzuć|spód|wtasow/i.test(q.title||""))){
                const scO=q.options.map((o,j)=>({j,n:o.c.n,c:o.c,v:sqTutFallback(curP,o.c)})).sort((x,y)=>y.v-x.v);
                const topP=scO.find(x=>x.c.c==="P"), topO=scO.find(x=>x.c.c!=="P"), pick=[];
                if(topP) pick.push(topP); if(topO&&(!topP||topO.j!==topP.j)) pick.push(topO);
                for(const x of scO){ if(pick.length>=2) break; if(!pick.some(y=>y.j===x.j)) pick.push(x); }
                if(pick.length>1) vars=pick;
              } } } finally{ ACTR=a0; H=null; } } catch(e){} laLoad(S1); H=null; LA_IN=1; }
        if(vars&&vars.length>1) for(const v of vars) out.push(usePol?{key:key+"#"+v.j,pr,bk,i:out.length,nm:v.n,_f:a.f||null,_pol:[pMeta[0],[pMeta[1],pMeta[2],pMeta[3],pMeta[4],pMeta[5],pMeta[6],1],pMeta[7],pMeta[8],v.vc||v.c||null]}:{key:key+"#"+v.j,pr,bk,i:out.length,nm:v.n,_f:a.f||null});
        else out.push(usePol?{key,pr,bk,i:out.length,_f:a.f||null,_pol:[pMeta[0],[pMeta[1],pMeta[2],pMeta[3],pMeta[4],pMeta[5],pMeta[6],0],pMeta[7],pMeta[8],null]}:{key,pr,bk,i:out.length,_f:a.f||null}); }
      if(usePol&&out.length){ const st=polStatePrep(valFeat(pi,1)), lPass=W.polV===2&&d0===1?polLogit(st,8,POL_ZERO_NUM,null,null,null):0; let mx=lPass;
        for(const it of out){ const q=it._pol; it._pl=polLogit(st,q[0],q[1],polCardEmb(q[2]),polCardEmb(q[3]),polCardEmb(q[4])); if(it._pl>mx) mx=it._pl; }
        if(W.polV===3){ for(const it of out) it.pr=it._pl; out=sqStratPick(out,curP,cap,1); }
        else { out.sort((x,y)=>y._pl-x._pl||x.i-y.i);
          if(W.polV===2&&d0===1){ let es=Math.exp(lPass-mx); for(const it of out) es+=Math.exp(it._pl-mx); const pPass=Math.exp(lPass-mx)/es;
            if(pPass>0.85) cap=Math.min(cap,4); else if(pPass<0.45) cap=cap+3; }
          out=out.slice(0,cap); } }
      else if(W.sqStrat) out=sqStratPick(out,curP,cap); else { out.sort((x,y)=>y.pr-x.pr||x.i-y.i); out=out.slice(0,cap); } } }
    catch(e){ out=[]; } finally{ LA_IN=0; } return out; }
  function sqStat(vs,vb){ const n=vs.length; let m=0,q=0; for(let k=0;k<n;k++){ const d=vs[k]-vb[k]; m+=d; q+=d*d; } m/=n; const sd=n>1?Math.sqrt(Math.max(0,q-n*m*m)/(n-1)):0; return {m,t:n>1?(sd>1e-9?m/(sd/Math.sqrt(n)):(m>0?1e9:0)):(m>0?1e9:0)}; }
/* @if bot_worker */
  function sqBeam(p){ const W=p.W, pi=p.i, K=Math.max(1,W.sqKb|0), K2=Math.max(0,W.sqK2|0), D=Math.max(1,W.sqD|0), B=Math.max(1,W.sqB|0), cap=Math.max(2,W.sqC|0), R=Math.max(1,W.sqReplan?Math.max(W.sqR|0,5):(W.sqR|0)), E=+W.sqE||0, Z=W.sqZb==null?1:+W.sqZb, TR=Math.max(1,W.sqTR|0), lam=W.sqLam==null?.5:+W.sqLam; let bud=W.sqNb|0; SQ_ST.t++;
    for(let rd=0;rd<R;rd++){ if(OVER||PEND||!p.act||cur!==pi||p._sqEnd===T) break; if(bud<K*3+(K2?K2*4:0)) break;
      const S=laSnap(), ds=((seed|0)^Math.imul(T+1,0x9E3779B1)^Math.imul(rN+29,0x85EBCA6B)^Math.imul(rd+1,0x2C1B3C6D)^AUDOFF)|0, KT=K+K2;
      const pe=PLtake(ds); let best=null, bestM=-1e9, bestT=0;
      if(pe){ bud=pe.bud; bestM=pe.bestM; bestT=pe.bestT; best=pe.seq?{seq:pe.seq}:null; SQ_ST.r+=pe.dr|0; } else { const r00=SQ_ST.r;
      const seenSt=W.sqStrat?new Set():null, m0={};
      const vb=[]; for(let k=0;k<K;k++){ const v=sqLeaf(S,pi,[],ds,k,k===0?m0:null); vb.push(v==null?0:v); } bud-=K; SQ_ST.r+=K;
      if(seenSt&&m0.h) seenSt.add(m0.h);
      let front=[{seq:[],vals:vb,stop:0}], all=[]; const dbg=W.sqDbg?{T,rd,vb:+(vb.reduce((x,y)=>x+y,0)/K).toFixed(1),n:[]}:null;
      for(let d=1;d<=D&&front.length;d++){ const ch=[];
        for(const nd of front){ if(nd.stop) continue; const cs=sqCands(S,pi,nd.seq,ds,p,cap,d);
          for(const c of cs){ if(bud<K) break; const seq=nd.seq.concat([c.key]), vals=[], mk={}; let bad=0, dup=0;
            for(let k=0;k<K;k++){ const v=sqLeaf(S,pi,seq,ds,k,k===0?mk:null); bud--; SQ_ST.r++;
              if(v==null){ bad=1; break; }
              if(k===0&&seenSt&&mk.h){ if(seenSt.has(mk.h)){ dup=1; break; } seenSt.add(mk.h); }
              vals.push(v); }
            if(bad||dup) continue;
            const mu=vals.reduce((x,y)=>x+y,0)/K, sd=K>1?Math.sqrt(vals.reduce((x,y)=>x+(y-mu)*(y-mu),0)/(K-1)):0;
            ch.push({seq,vals,m:mu,sc:mu-lam*sd,stop:mk.stop?1:0}); } }
        ch.sort((x,y)=>y.sc-x.sc); all.push(...ch); front=ch.slice(0,B); }
      all.sort((x,y)=>y.sc-x.sc); const top=all.slice(0,TR);
      for(const c of top){ let vs=c.vals; if(K2&&bud>=K2){ vs=vs.slice(); for(let k=K;k<KT;k++){ const v=sqLeaf(S,pi,c.seq,ds,k); vs.push(v==null?c.m:v); } bud-=K2; SQ_ST.r+=K2; }
        c.vs=vs; }
      let vbx=vb; if(K2&&top.length&&bud>=K2){ vbx=vb.slice(); for(let k=K;k<KT;k++){ const v=sqLeaf(S,pi,[],ds,k); vbx.push(v==null?0:v); } bud-=K2; SQ_ST.r+=K2; }
      for(const c of top){ const vs=c.vs; if(!vs||vs.length!==vbx.length) continue; const st=sqStat(vs,vbx); if(dbg) dbg.n.push({s:c.seq.map(x=>x.split("|")[1]+(x.split("|")[2]!=="null"?":"+x.split("|")[2]:"")+(x.split("|")[3]!=="null"?">"+x.split("|")[3]:"")),m:+st.m.toFixed(1),t:+Math.min(99,st.t).toFixed(1)});
        if(st.m>E&&st.t>Z&&st.m>bestM){ bestM=st.m; bestT=st.t; best=c; } }
      if(dbg){ SQ_ST.dbg=SQ_ST.dbg||[]; SQ_ST.dbg.push(dbg); }
      if(PLrec) PLrec.push({ds,seq:best?best.seq:null,bestM,bestT,bud,dr:SQ_ST.r-r00}); }
      laLoad(S); if(!best) break;
      let done=0, ended=0;
      for(const key of best.seq){ const fa=sqFind(pi,key); if(!fa) break; const a=fa.a, rn0=rN, dk0=p.deck.length; let res;
        try{ res=sqExec(pi,a,fa.pk); } catch(e){ SQ_ST.err++; res=false; }
        if(res===false) break; done++; SQ_ST.a++;
        window.BOT_LOG&&lg&&lg(`… R3c: ${esc(a.label)} (+${bestM.toFixed(1)}, t=${Math.min(99,bestT).toFixed(1)}).`);
        if(res==="end"){ p._sqEnd=T; ended=1; break; }
        if(OVER||PEND) break;
        if(W.sqReplan&&(rN!==rn0||p.deck.length!==dk0)) break; }
      if(!done||ended) break; } }
/* @else */
  function sqBeam(p){ const W=p.W, pi=p.i, K=Math.max(1,W.sqKb|0), K2=Math.max(0,W.sqK2|0), D=Math.max(1,W.sqD|0), B=Math.max(1,W.sqB|0), cap=Math.max(2,W.sqC|0), R=Math.max(1,W.sqReplan?Math.max(W.sqR|0,5):(W.sqR|0)), E=+W.sqE||0, Z=W.sqZb==null?1:+W.sqZb, TR=Math.max(1,W.sqTR|0), lam=W.sqLam==null?.5:+W.sqLam; let bud=W.sqNb|0; SQ_ST.t++;
    for(let rd=0;rd<R;rd++){ if(OVER||PEND||!p.act||cur!==pi||p._sqEnd===T) break; if(bud<K*3+(K2?K2*4:0)) break;
      const S=laSnap(), ds=((seed|0)^Math.imul(T+1,0x9E3779B1)^Math.imul(rN+29,0x85EBCA6B)^Math.imul(rd+1,0x2C1B3C6D)^AUDOFF)|0, KT=K+K2;
      const seenSt=W.sqStrat?new Set():null, m0={};
      const vb=[]; for(let k=0;k<K;k++){ const v=sqLeaf(S,pi,[],ds,k,k===0?m0:null); vb.push(v==null?0:v); } bud-=K; SQ_ST.r+=K;
      if(seenSt&&m0.h) seenSt.add(m0.h);
      let front=[{seq:[],vals:vb,stop:0}], all=[]; const dbg=W.sqDbg?{T,rd,vb:+(vb.reduce((x,y)=>x+y,0)/K).toFixed(1),n:[]}:null;
      for(let d=1;d<=D&&front.length;d++){ const ch=[];
        for(const nd of front){ if(nd.stop) continue; const cs=sqCands(S,pi,nd.seq,ds,p,cap,d);
          for(const c of cs){ if(bud<K) break; const seq=nd.seq.concat([c.key]), vals=[], mk={}; let bad=0, dup=0;
            for(let k=0;k<K;k++){ const v=sqLeaf(S,pi,seq,ds,k,k===0?mk:null); bud--; SQ_ST.r++;
              if(v==null){ bad=1; break; }
              if(k===0&&seenSt&&mk.h){ if(seenSt.has(mk.h)){ dup=1; break; } seenSt.add(mk.h); }
              vals.push(v); }
            if(bad||dup) continue;
            const mu=vals.reduce((x,y)=>x+y,0)/K, sd=K>1?Math.sqrt(vals.reduce((x,y)=>x+(y-mu)*(y-mu),0)/(K-1)):0;
            ch.push({seq,vals,m:mu,sc:mu-lam*sd,stop:mk.stop?1:0}); } }
        ch.sort((x,y)=>y.sc-x.sc); all.push(...ch); front=ch.slice(0,B); }
      all.sort((x,y)=>y.sc-x.sc); let best=null, bestM=-1e9, bestT=0; const top=all.slice(0,TR);
      for(const c of top){ let vs=c.vals; if(K2&&bud>=K2){ vs=vs.slice(); for(let k=K;k<KT;k++){ const v=sqLeaf(S,pi,c.seq,ds,k); vs.push(v==null?c.m:v); } bud-=K2; SQ_ST.r+=K2; }
        c.vs=vs; }
      let vbx=vb; if(K2&&top.length&&bud>=K2){ vbx=vb.slice(); for(let k=K;k<KT;k++){ const v=sqLeaf(S,pi,[],ds,k); vbx.push(v==null?0:v); } bud-=K2; SQ_ST.r+=K2; }
      for(const c of top){ const vs=c.vs; if(!vs||vs.length!==vbx.length) continue; const st=sqStat(vs,vbx); if(dbg) dbg.n.push({s:c.seq.map(x=>x.split("|")[1]+(x.split("|")[2]!=="null"?":"+x.split("|")[2]:"")+(x.split("|")[3]!=="null"?">"+x.split("|")[3]:"")),m:+st.m.toFixed(1),t:+Math.min(99,st.t).toFixed(1)});
        if(st.m>E&&st.t>Z&&st.m>bestM){ bestM=st.m; bestT=st.t; best=c; } }
      if(dbg){ SQ_ST.dbg=SQ_ST.dbg||[]; SQ_ST.dbg.push(dbg); }
      laLoad(S); if(!best) break;
      let done=0, ended=0;
      for(const key of best.seq){ const fa=sqFind(pi,key); if(!fa) break; const a=fa.a, rn0=rN, dk0=p.deck.length; let res;
        try{ res=sqExec(pi,a,fa.pk); } catch(e){ SQ_ST.err++; res=false; }
        if(res===false) break; done++; SQ_ST.a++;
        window.BOT_LOG&&lg&&lg(`… R3c: ${esc(a.label)} (+${bestM.toFixed(1)}, t=${Math.min(99,bestT).toFixed(1)}).`);
        if(res==="end"){ p._sqEnd=T; ended=1; break; }
        if(OVER||PEND) break;
        if(W.sqReplan&&(rN!==rn0||p.deck.length!==dk0)) break; }
      if(!done||ended) break; } }
/* @endif */
  function botTurn0(){ if(OVER) return; const p=P[cur], o=P[1-cur], firstTurn=T===1; p.oo={sup:oops(p,"mSup"),gust:oops(p,"mGust"),ret:oops(p,"mRet"),items:oops(p,"mItem"),atk:oops(p,"mAtk"),e:oops(p,"mE"),seek:p.W.skV&&oops(p,"mSeek"),hand:p.W.hkV&&oops(p,"mHand"),disc:p.W.dcV&&oops(p,"mDisc"),copy:p.W.zkV&&oops(p,"mCopy"),sk2:p.W.sk2V&&oops(p,"mSk2")}; const aceH=aceLock(p)?p.hand.filter(c=>c&&c.ace):[]; for(const c of aceH) p.hand.splice(p.hand.indexOf(c),1);
/* @if fix_fossil */
    for(const st of [()=>stadBoss(p,o),()=>benchUp(p),()=>useAbilities(p),()=>playItems(p,o),()=>playSupporter(p,o,firstTurn),()=>playStadium(p,o),()=>factUse(p),()=>fqUse(p),()=>gtUse(p),()=>mgUse(p),()=>levUse(p),()=>ccUse(p),()=>bbUse(p),()=>stad20(p),()=>benchUp(p),()=>playItems(p,o),()=>useAbilities(p),
/* @else */
    for(const st of [()=>stadBoss(p,o),()=>benchUp(p),()=>useAbilities(p),()=>playItems(p,o),()=>playSupporter(p,o,firstTurn),()=>playStadium(p,o),()=>factUse(p),()=>gtUse(p),()=>mgUse(p),()=>levUse(p),()=>ccUse(p),()=>bbUse(p),()=>stad20(p),()=>benchUp(p),()=>playItems(p,o),()=>useAbilities(p),
/* @endif */
      ()=>evolveAll(p,p.turns===1),()=>useAbilities(p),()=>attachEnergy(p),()=>playTools(p),()=>evolveAll(p,p.turns===1)]){ if(OVER||!p.act||!o.act) break; st(); }
/* @if !cf11 */
    if(!firstTurn&&!OVER&&p.act&&o.act){ retreat(p,o); if(hdOn(p)&&!OVER&&p.act&&o.act) hdAgain(p,o); if(!hdOn(p)||!OVER&&p.act&&o.act) itemGust(p,o); if(!p.oo.atk) dumpHand(p,o); buffUp(p,o); seekPrep(p,o); if(!p.oo.atk&&!yeetPlay(p,o)) attack(p,o); } else if(firstTurn&&!OVER&&p.act&&o.act&&(atkL(p.act).some(ft1)||debut(p.act))) attack(p,o); /* seria 57; 59: ft1 */ p.oo=null; p.hand.push(...aceH); }
/* @else */
    if(!firstTurn&&!OVER&&p.act&&o.act){ retreat(p,o); if(hdOn(p)&&!OVER&&p.act&&o.act) hdAgain(p,o); if(!hdOn(p)||!OVER&&p.act&&o.act) itemGust(p,o); if(!p.oo.atk) dumpHand(p,o); buffUp(p,o); seekPrep(p,o); if(!p.oo.atk&&!yeetPlay(p,o)) attack(p,o); } else if(firstTurn&&!OVER&&p.act&&o.act&&(atkL(p.act).some(a=>ft1(a)||fxFirstOk(p,p.act.c,"attack",a.n))||debut(p.act))) attack(p,o); /* seria 57; 59: ft1 */ p.oo=null; p.hand.push(...aceH); }
/* @endif */
  function endTurn(){ if(OVER) return; if(checkWin()) return; { const q=P[cur], h=q.hand.filter(Boolean); if(q.amaT===T&&h.length>=(q.amaN||5)){ q.discard.push(...h); q.hand.length=0; lg&&lg(`${esc(q.name)}: Amarys – ${h.length} kart w ręce na koniec tury, cała ręka na kupkę odrzuconych.`); } } /* seria 113 */ for(const q of P) benchTrim(q); for(const g of all(P[cur])) if(g.tool&&g.tool.n==="Technical Machine: Fluorite"){ P[cur].discard.push(g.tool); lg&&lg(`… ${nm(g.tool)} z ${nm(g.c)} odrzucony na koniec tury.`); g.tool=null; } /* boty 07 */
    { const q=P[cur]; const A=q.act; if(A&&A.tool&&toolFx(A.tool).pglass){ const m=topAtk(A)?missing(A,topAtk(A)).miss:[]; let i=q.discard.findIndex(x=>x&&x.basicE&&m.includes(x._etype)); if(i<0) i=q.discard.findIndex(x=>x&&x.basicE); if(i>=0){ const c=q.discard.splice(i,1)[0]; A.att.push(c); A.e=A.att.flatMap(x=>provOn(x,A.c)); lg&&lg(`${nm(A.tool)}: ${nm(c)} z kupki odrzuconych do ${nm(A.c)}.`); } }
      for(const f of all(q)){ const ig=f.att.filter(x=>x&&!x.basicE&&/discard it at the end of your turn/i.test(x.e||"")); if(!ig.length) continue; for(const c of ig){ f.att.splice(f.att.indexOf(c),1); q.discard.push(c); } f.e=f.att.flatMap(x=>provOn(x,f.c)); lg&&lg(`${nm(ig[0])} z ${nm(f.c)} trafia na kupkę odrzuconych (koniec tury).`); } }
    for(const q of P){ const K=q.chill; if(!K||K.T>T) continue; q.chill=null; const f=K.f; if(q.act===f&&f.c===K.c&&f.dmg<hpOf(f)){ if(K.ko){ f.dmg=hpOf(f); lg&&lg(`${nm(f.c)}: Slow Crunch – Nokaut.`); } else { f.dmg+=K.n; lg&&lg(`${nm(f.c)}: Permeating Chill – ${K.n/10} znaczników obrażeń.`); } } } /* seria 118; 123: Slow Crunch */
    for(const q of P){ const K=q.kiss; if(!K||K.T>T) continue; q.kiss=null; const f=K.f; if(q.act===f&&f.c===K.c){ q.discard.push(f.c,...(f.under||[]),...f.att); if(f.tool) q.discard.push(f.tool); q.act=null; lg&&lg(`<b>${nm(f.c)} odrzucony</b> (Intense Kiss) – bez nagrody.`); } }
    { const q=P[cur], o=P[1-cur], A0=q.actAtStart; if(A0&&q.bench.includes(A0)){ const hasAb=re=>all(o).some(g=>!wtOff(g)&&(g.c.ab||[]).some(x=>re.test(x.e||""))); /* seria 128: Holes, Lava Zone */
      for(const g of all(o)){ let m; if(wtOff(g)) continue; for(const x of g.c.ab||[]) if((m=(x.e||"").match(/^Whenever your opponent's Active Pokémon moves to the Bench during their turn, place (\d+) damage counters on that Pokémon/i))&&q.bench.includes(A0)){ A0.dmg+=10*m[1]; lg&&lg(`${nm(g.c)}: ${esc(x.n)} – ${m[1]} znaczniki obrażeń na ${nm(A0.c)}.`); if(A0.dmg>=hpOf(A0)) ko(o,q,A0); } }
      if(q.act&&!stOf(q.act).burn&&hasAb(/^Whenever your opponent's Active Pokémon moves to the Bench during their turn, their new Active Pokémon is now Burned/i)){ applyCond(q.act,["burn"]); lg&&lg(`Lava Zone: ${nm(q.act.c)} zostaje Poparzony.`); } } }
    for(const q of P){ const K=q.shat; if(!K||K.T!==T) continue; q.shat=null; const f=K.f; if(!all(q).includes(f)) continue; if(q.act===f) q.act=null; else q.bench.splice(q.bench.indexOf(f),1); q.discard.push(f.c,...(f.under||[]),...f.att); if(f.tool) q.discard.push(f.tool); lg&&lg(`<b>${nm(f.c)} odrzucony</b> (Shattering Speed) – bez nagrody.`); } /* seria 130 */
    if(checkWin()) return; checkup(); if(checkWin()) return;
    for(const q of P) if(!q.act&&q.bench.length&&(q.i!==opt.human&&!opt.pvp||LA_IN)) promote(q,P[1-q.i]); /* look 3: w kopii człowiek wystawia jak bot */
    cur=1-cur; if(T>=MAXT) result(P[0].taken>P[1].taken?0:P[1].taken>P[0].taken?1:-1,"time"); }
  // --- gracz-człowiek: legalne ruchy i wybory ---
  let H=opt.human;
  const evoTargets0=(p,c)=>all(p).filter(f=>(f.c.n===c.ev||rDNA(f,c))&&((f.in<T&&f.ev!==T||fov(c,f))&&p.turns>1||boostEv(p,f))); /* seria 64 */
  const candyTargets=(p,c)=>{ const mid=EVO_TO[c.ev]?null:null; return all(p).filter(f=>f.c.stage==="Basic"&&(f.in<T&&f.ev!==T||fov(c,f))&&p.turns>1&&c.stage==="Stage 2"&&(BYKEY_EV(c.ev)===f.c.n)); };
  function BYKEY_EV(n){ const s1=CARDS.find(x=>x.n===n&&x.ev); return s1?s1.ev:null; }
  const energyOk=(f,c)=>true;
/* @if !cf11 */
  function atkInfo(f,p,o){ return atkL(f).map((a,i)=>{ const ok=payable(f,a)&&!(T===1&&!ft1(a)&&!debut(f))&&!((f.rest===T-2&&(f.restA==="all"||f.restA===a.n)||p.restP===T-2))&&!(atkFx(a).noRep&&p.lastA&&p.lastA.T===T-2&&p.lastA.n===a.n); const x=o.act?dmgOf(f,a,o.act,p,o):0, tt=atkFx(a).tt, xs=atkFx(a).seek?"?":tt?`0–${all(p).filter(g=>g.c.n.includes(tt.name)).length*tt.d}`:cRange(f,a,p,o)||String(x); /* zgł. 2026-11-28: Seek – obrażenia nieznane */ return {i,a,ok,x,xs,ko:!tt&&o.act&&x>=hpOf(o.act)-o.act.dmg}; }); }
/* @else */
  function atkInfo(f,p,o){ return atkL(f).map((a,i)=>{ const ok=payable(f,a)&&!(T===1&&!ft1(a)&&!fxFirstOk(p,f.c,"attack",a.n)&&!debut(f))&&fxReq(p,f.c,"attack",a.n,f)&&!((f.rest===T-2&&(f.restA==="all"||f.restA===a.n)||p.restP===T-2))&&!(atkFx(a).noRep&&p.lastA&&p.lastA.T===T-2&&p.lastA.n===a.n); const x=o.act?dmgOf(f,a,o.act,p,o):0, tt=atkFx(a).tt, xs=atkFx(a).seek?"?":tt?`0–${all(p).filter(g=>g.c.n.includes(tt.name)).length*tt.d}`:cRange(f,a,p,o)||String(x); /* zgł. 2026-11-28: Seek – obrażenia nieznane */ return {i,a,ok,x,xs,ko:!tt&&o.act&&x>=hpOf(o.act)-o.act.dmg}; }); }
/* @endif */
  function legal(){ if(OVER||PEND||cur!==H) return []; const p=P[H], o=P[1-H], firstTurn=T===1, L=[]; if(p.lumEnd===T){ L.push({k:"end",label:"Zakończ turę"}); L.forEach((x,i)=>x.id="a"+i); return L; } // seria 18: Lumiose City
    const W=f=>f===p.act?`${f.c.n} (Aktywny)`:`${f.c.n} (Ławka ${p.bench.indexOf(f)+1})`, Wo=f=>f===o.act?`${f.c.n} (Aktywny)`:`${f.c.n} (Ławka ${o.bench.indexOf(f)+1})`;
    p.hand.forEach((c,hi)=>{ if(!c||(c.ace&&aceLock(p))) return;
      if(c.trfx){ if((c.sub==="Item"?p.noItem!==T&&!ocean(p)&&!gaze(p):p.sup!==T&&!firstTurn)&&fanTrPlan(p,c)) L.push({k:"trainer",hi,label:`Zagraj ${c.n}`}); return; }
      if(c.cz){ if((c.sub==="Item"?p.noItem!==T&&!ocean(p)&&!gaze(p):p.sup!==T&&!firstTurn)&&c.cz.some(s=>trOk(p,s))) L.push({k:"trainer",hi,label:`Zagraj ${c.n}`}); return; }
      if(isBasic(c)&&p.bench.length<benchMax(p)) L.push({k:"bench",hi,label:`${c.n} na Ławkę`});
      if(c.c==="P"&&c.ev&&p.noEvo!==T) for(const f of evoTargets(p,c)) L.push({k:"evolve",hi,f,label:`Ewoluuj ${W(f)} w ${c.n}`});
      if(c.c==="E"&&p.att!==T) for(const f of all(p).filter(f=>f.noAtt!==T&&!RUL.cant("energy_attach",{tp:p,tf:f})&&(typeof c._owner!=="string"||!c._owner||f.c.n.startsWith(c._owner+" ")))) L.push({k:"energy",hi,f,label:`Przyłącz do ${W(f)}`});
      if(c.sub==="Tool"&&!ocean(p)) for(const f of all(p).filter(f=>!f.tool)) L.push({k:"tool",hi,f,label:`Podepnij do ${W(f)}`});
/* @if !cf11 */
      if(isFos(c)){ if(p.noItem!==T&&!ocean(p)&&!gaze(p)&&p.bench.length<benchMax(p)) L.push({k:"bench",hi,label:`${c.n} na Ławkę`}); } else if(c.sub==="Item"&&p.noItem!==T&&!ocean(p)&&!gaze(p)){ if(c._S.candy){ for(const s2 of p.hand.filter(x=>x&&x.stage==="Stage 2")) for(const f of all(p).filter(f=>f.c.stage==="Basic"&&(f.in<T&&f.ev!==T||fov(s2,f))&&p.turns>1&&BYKEY_EV(s2.ev)===f.c.n)) L.push({k:"candy",hi,f,s2:p.hand.indexOf(s2),label:`Rare Candy: ${W(f)} → ${s2.n}`}); }
/* @endif */
/* @if cf11 */
/* @if fix_fossil */
      if(isFos(c)){ if(p.noItem!==T&&!ocean(p)&&!gaze(p)&&p.bench.length<benchMax(p)) L.push({k:"bench",hi,label:`${c.n} na Ławkę`}); } else if(c.sub==="Item"&&p.noItem!==T&&!ocean(p)&&!gaze(p)){ if(c._S.candy&&fxReq(p,c,"trainer")){ for(const s2 of p.hand.filter(x=>x&&x.stage==="Stage 2")) for(const f of all(p).filter(f=>f.c.stage==="Basic"&&(f.in<T&&f.ev!==T||fov(s2,f))&&p.turns>1&&BYKEY_EV(s2.ev)===f.c.n)) L.push({k:"candy",hi,f,s2:p.hand.indexOf(s2),label:`Rare Candy: ${W(f)} → ${s2.n}`}); }
/* @endif */
/* @endif */
/* @if !fix_fossil */
      if(c.sub==="Item"&&p.noItem!==T&&!ocean(p)&&!gaze(p)){ if(c._S.candy&&fxReq(p,c,"trainer")){ for(const s2 of p.hand.filter(x=>x&&x.stage==="Stage 2")) for(const f of all(p).filter(f=>f.c.stage==="Basic"&&(f.in<T&&f.ev!==T||fov(s2,f))&&p.turns>1&&BYKEY_EV(s2.ev)===f.c.n)) L.push({k:"candy",hi,f,s2:p.hand.indexOf(s2),label:`Rare Candy: ${W(f)} → ${s2.n}`}); }
/* @endif */
        else { const cost=(c._S.search&&c._S.search.cost)||(c._S.tutor&&c._S.tutor.cost)||0; if(p.hand.length-1>=cost&&!(c._S.search&&/onto your Bench/i.test(c.e||"")&&p.bench.length>=benchMax(p))&&(!c._S.redCard||o.prizes.length<=c._S.redCard.prizes)&&(!c._S.ustamp||ustOk(p,c._S.ustamp))&&trOk(p,c)) L.push({k:"trainer",hi,label:`Zagraj ${c.n}`}); } }
/* @if !cf11 */
      if(c.sub==="Supporter"&&p.sup!==T&&(!firstTurn||c._S.firstOK)&&!(c._S.briar&&P[1-p.i].prizes.length!==2)&&!(c._S.buff&&c._S.buff.last&&p.hand.filter(Boolean).length>1)&&trOk(p,c)) L.push({k:"trainer",hi,label:`Zagraj ${c.n}`});
/* @else */
/* @if cf11 */
      if(c.sub==="Supporter"&&p.sup!==T&&(!firstTurn||c._S.firstOK||fxFirstOk(p,c))&&!(c._S.briar&&P[1-p.i].prizes.length!==2)&&!(c._S.buff&&c._S.buff.last&&p.hand.filter(Boolean).length>1)&&trOk(p,c)&&!cf41CantPay(p,c)) L.push({k:"trainer",hi,label:`Zagraj ${c.n}`});
/* @else */
      if(c.sub==="Supporter"&&p.sup!==T&&(!firstTurn||c._S.firstOK||fxFirstOk(p,c))&&!(c._S.briar&&P[1-p.i].prizes.length!==2)&&!(c._S.buff&&c._S.buff.last&&p.hand.filter(Boolean).length>1)&&trOk(p,c)) L.push({k:"trainer",hi,label:`Zagraj ${c.n}`});
/* @endif */
/* @endif */
      if(c.sub==="Stadium"&&p.stad!==T&&p.noStad!==T&&!mbody(p)&&!(STAD&&STAD.c.n===c.n)&&lgOk(p,c)) L.push({k:"stadium",hi,label:`Zagraj Stadion ${c.n}${lgIs(c)?" (2 połówki)":""}`});
      if(c.c==="P"&&c._S&&c._S.dive&&diveOk(p,c)) L.push({k:"dive",hi,label:`${c.ab[0].n}: ${c.n} na Ławkę`}); // seria 17
      if(stadIs("Prism Tower")&&p.prism!==T&&p.hand.filter(Boolean).length>=2) L.push({k:"prism",hi,label:"Prism Tower: odrzuć tę kartę i 1 inną, dobierz 1"});
      if(stadIs("Academy at Night")&&p.acad!==T) L.push({k:"academy",hi,label:"Academy at Night: połóż tę kartę na wierzch talii"}); });
    if(stadIs("Prism Tower")&&p.prism!==T&&p.hand.filter(Boolean).length>=2) L.push({k:"prismS",stad:1,label:"Prism Tower: odrzuć 2 karty z ręki, dobierz 1"});
    if(stadIs("Lumiose City")&&p.lum!==T&&p.bench.length<benchMax(p)&&p.deck.some(c=>c&&isBasic(c))) L.push({k:"lumiose",stad:1,label:"Lumiose City: Podstawowy Pokémon z talii na Ławkę (kończy turę)"});
    if(spkOk(p)) L.push({k:"spikemuth",stad:1,label:"Spikemuth Gym: Pokémon Marnie's z talii na rękę"}); // seria 20
    if(surfOk(p)) L.push({k:"surfbeach",stad:1,label:"Surfing Beach: zamień Aktywnego {W} z Pokémonem {W} z Ławki"});
    if(factOk(p)) L.push({k:"factory",stad:1,label:"Team Rocket's Factory: dobierz 2 karty"});
    if(gtOk(p)) L.push({k:"grandTree",stad:1,label:"Grand Tree: ewoluuj Pokémona Podstawowego z talii"}); /* seria 38 */
    if(levOk(p)) L.push({k:"levincia",stad:1,label:"Levincia: do 2 Energii {L} z kupki odrzuconych na rękę"}); /* seria 63 */
    if(ccOk(p)) L.push({k:"commC",stad:1,label:"Community Center: wylecz 10 obrażeń każdemu swojemu Pokémonowi"}); /* seria 63 */
    if(bbOk(p)) L.push({k:"buzz",label:`Buzzing Boost (${p.act.c.n}): Energia z talii`}); /* seria 63 */
    if(mgOk(p)) L.push({k:"mysteryG",stad:1,label:`Mystery Garden: odrzuć Energię i dobierz do ${mgN(p)} kart`}); /* seria 39 */
/* @if fix_fossil */
    if(fqOk(p)) L.push({k:"fossilQ",stad:1,label:"Fossil Quarry: do 2 skamielin (Antique) z talii na Ławkę"}); if(stadIs("Academy at Night")&&p.acad!==T&&p.hand.some(Boolean)) L.push({k:"academyS",stad:1,label:"Academy at Night: połóż kartę z ręki na wierzch talii"});
/* @else */
    if(stadIs("Academy at Night")&&p.acad!==T&&p.hand.some(Boolean)) L.push({k:"academyS",stad:1,label:"Academy at Night: połóż kartę z ręki na wierzch talii"});
/* @endif */
    for(const f of all(p)) if(f.c.abfx&&fanAbPlan(p,f)) L.push({k:"ability",f,fan:1,label:`Zdolność ${f.c.ab[0].n} – ${W(f)}`}); /* kreator kart */
    for(const f of all(p)){ const S=f.c._S||{}; if(f.used===T||!f.c.ab||!f.c.ab.length||!onceOk(p,S)||wtOff(f)||!needInOk(p,S)) continue; if(S.draw&&!S.draw.cond&&!S.draw.onPlay&&!S.draw.onEvo&&drawOk(p,f,S.draw)&&!(S.draw.cost&&!p.hand.some(Boolean))&&!(S.draw.costE&&eCostI(f,S.draw.costE)<0)&&!(S.draw.self&&f===p.act&&!p.bench.length)||S.search&&!S.search.onPlay&&!S.search.onEvo&&!S.search.coin&&(!S.search.first||p.turns===1)||S.esearch&&!S.search||S.accel&&!S.accel.cond&&(!S.accel.needMega||all(p).some(g=>g.c.mega&&(g.c.t||[]).includes(S.accel.needMega)))&&!S.accel.onPlay&&!S.accel.onEvo&&(!S.accel.benchOnly||benchTg(p,S.accel).length&&deckHasE(p,S.accel))||S.lunar&&lunarOk(p,S)||S.gfin&&gfinL(p,f,S).length||S.bwind&&bwindL(P[1-p.i]).length||S.sslime&&P[1-p.i].act||S.theart&&thOk(f,S)||S.sseek&&p.deck.length||S.lcharge&&lchL(p,f).length||S.dsd&&p.deck.length||S.xheal&&megaG(p)&&all(p).some(g=>g.dmg>0)||S.awings&&f===p.act||S.cinv&&P[1-p.i].bench.length||S.awing&&f===p.act&&awingL(P[1-p.i]).length||S.hswitch&&all(p).length>1&&all(p).some(g=>eCards(g).some(x=>x.basicE))||S.adrena&&!watchOn()&&f.e.some(u=>unitFits(u,S.adrena.type))&&all(p).some(g=>g.dmg>0)||S.lovely&&all(p).some(g=>g.dmg>0)||S.juice&&(!S.juice.ty||f.e.includes(S.juice.ty))&&all(p).some(g=>g.dmg>0)||S.showT&&p.bench.includes(f)||S.skyT&&p.bench.length>0||S.gwing&&o.hand.some(Boolean)||S.whirl&&p.bench.length>0||S.scald&&f===p.act&&!!o.act&&!stOf(o.act).burn||S.skyH&&o.hand.some(Boolean)||S.distF&&f===p.act||S.calm&&f===p.act&&!!o.act&&stOf(o.act).sp!=="asleep"||S.healA&&(S.healA.self?f===p.act&&f.dmg>0:!!p.act&&p.act.dmg>0)||S.curse&&f!==p.act&&!damp()||S.emove&&emoveSrc(p,f,S.emove).some(x=>emoveTo(p,f,S.emove,x.f).length>0)||S.shuri&&f===p.act&&!!shuriE(p,S.shuri)&&all(o).length>0||S.swopp&&o.bench.length&&(opt.pvp||o.i!==opt.human)||S.swapTop&&p.hand.length&&p.deck.length||S.tutor&&!S.tutor.onPlay&&!S.tutor.onEvo&&(!S.tutor.top||p.deck.length>0)&&f.c.ab.some(a=>/search your deck/i.test(a.e||""))&&(!S.tutor.active||f===p.act)&&(!S.tutor.empty||!p.hand.length) /* fix-crobat-nm */||S.dig&&!S.dig.onPlay&&!S.dig.onEvo&&(!S.dig.active||f===p.act)||S.chains&&chainsTg(p,f).length||S.groove&&grooveOk(p)||S.tele&&f===p.act&&p.bench.length) L.push({k:"ability",f,label:`Zdolność ${f.c.ab[0].n} – ${W(f)}`}); }
/* @if fix_fossil */
/* @if fix_fossil2 */
    if(all(p).length>1) for(const f of all(p)) if(isFos(f.c)&&fosX(f.c).di) L.push({k:"fossil",f,label:`Odrzuć z gry ${W(f)}`}); if(p.act&&!(isFos(p.act.c)&&fosX(p.act.c).ret)&&p.bench.length&&p.ret!==T&&canAct(p.act)&&!RUL.cant("retreat",{tp:p,tf:p.act})&&!(p.act.trap&&p.act.trap.ret===T)&&p.act.e.length>=rcOf(p.act)) for(const f of p.bench) L.push({k:"retreat",f,label:`Wycofaj ${p.act.c.n} (koszt ${rcOf(p.act)}), wejdzie ${W(f)}`});
/* @else */
    if(all(p).length>1) for(const f of all(p)) if(isFos(f.c)) L.push({k:"fossil",f,label:`Odrzuć z gry ${W(f)}`}); if(p.act&&!isFos(p.act.c)&&p.bench.length&&p.ret!==T&&canAct(p.act)&&!RUL.cant("retreat",{tp:p,tf:p.act})&&!(p.act.trap&&p.act.trap.ret===T)&&p.act.e.length>=rcOf(p.act)) for(const f of p.bench) L.push({k:"retreat",f,label:`Wycofaj ${p.act.c.n} (koszt ${rcOf(p.act)}), wejdzie ${W(f)}`});
/* @endif */
/* @endif */
/* @if !cf11 */
    if(p.act&&(!firstTurn||(atkL(p.act).some(ft1)||debut(p.act)))&&canAct(p.act)) for(const x of atkInfo(p.act,p,o)) if(x.ok) L.push({k:"attack",ai:x.i,label:`Atak ${x.a.n}${x.a._from?` (z ${x.a._from})`:""} – ${x.xs} obrażeń${x.ko?" (pokona!)":""}`});
/* @endif */
/* @if !fix_fossil */
    if(p.act&&p.bench.length&&p.ret!==T&&canAct(p.act)&&!RUL.cant("retreat",{tp:p,tf:p.act})&&!(p.act.trap&&p.act.trap.ret===T)&&p.act.e.length>=rcOf(p.act)) for(const f of p.bench) L.push({k:"retreat",f,label:`Wycofaj ${p.act.c.n} (koszt ${rcOf(p.act)}), wejdzie ${W(f)}`});
/* @endif */
/* @if cf11 */
    if(p.act&&(!firstTurn||(atkL(p.act).some(a=>ft1(a)||fxFirstOk(p,p.act.c,"attack",a.n))||debut(p.act)))&&canAct(p.act)) for(const x of atkInfo(p.act,p,o)) if(x.ok) L.push({k:"attack",ai:x.i,label:`Atak ${x.a.n}${x.a._from?` (z ${x.a._from})`:""} – ${x.xs} obrażeń${x.ko?" (pokona!)":""}`});
/* @endif */
    L.push({k:"end",label:"Zakończ turę"}); L.forEach((x,i)=>x.id="a"+i); return L; }
  function pick(title,options,min,max,then){ if(max<=1&&options.every(o=>!o.f)){ const seen=new Set(); options=options.filter(o=>{ const k=o.c&&o.c.k; if(seen.has(k)) return false; seen.add(k); return true; }); } // przy wyborze 1 karty kopie tej samej karty pokazuj raz
    max=Math.min(max,options.length); min=Math.min(min,max); if(!options.length) title+=" – nie ma pasujących kart"; PEND={title,options,min,max,then,p:H}; } /* p = kto wybiera (Multiplayer) */
  function choose(idx){ const P0=PEND; if(!P0) return; PEND=null; P0.then(idx.filter(i=>P0.options[i]).map(i=>P0.options[i])); afterHuman(); }
  function afterHuman(){ const p=P[H]; if(!PEND&&!OVER&&p.czQ&&p.czQ.length){ const s=p.czQ[0]; p.czQ=p.czQ.slice(1); humanTrainer(p,P[1-H],s); return afterHuman(); } if(!PEND){ benchChecks(); } }
  /* zaległy wybór z Amulet of Hope / Final Chain; true = pokazano pytanie */
  function amuletPick(p){ if(OVER||PEND||!p.amuQ||!p.amuQ.length) return false; const Q=p.amuQ.shift(), D=p.deck.filter(Boolean); if(!D.length) return amuletPick(p); const h0=H, ty={P:0,T:1,E:2}; H=p.i;
    pick(`${Q.nz}: weź z talii ${Q.n===1?"kartę":"do "+Q.n+" kart"} na rękę`,D.sort((a,b)=>ty[a.c]-ty[b.c]||a.n.localeCompare(b.n)).map(c=>({c})),0,Q.n,sel=>{ const got=sel.map(s=>s.c); for(const c of got) p.deck.splice(p.deck.indexOf(c),1); p.hand.push(...got); shuffleArr(p.deck,r); lg&&lg(`${esc(Q.nz)}: ${esc(p.name)} bierze z talii ${got.length} ${got.length===1?"kartę":got.length?"karty":"kart"}${!opt.pvp&&got.length?` (${got.map(x=>nm(x)).join(", ")})`:""}.`); }); H=h0; return true; }
  function benchChecks(){ checkWin();
    for(const p of opt.pvp?[P[cur],P[1-cur]]:H!=null?[P[H]]:[]) if(p&&amuletPick(p)) return;
    if(opt.pvp){ /* Multiplayer: nowego Aktywnego wystawia właściciel, na obu urządzeniach tak samo (najpierw gracz, którego będzie tura) */
      for(const p of [P[cur],P[1-cur]]) if(!OVER&&!p.act&&p.bench.length&&!PEND){ const h0=H; H=p.i; pick("Wybierz nowego Aktywnego Pokémona",p.bench.map(f=>({f,c:f.c})),1,1,sel=>{ const f=sel[0].f; p.bench.splice(p.bench.indexOf(f),1); p.act=f; lg&&lg(`${esc(p.name)}: nowy Aktywny ${nm(f.c)}.`); }); H=h0; }
      return; }
    const p=P[H]; if(!OVER&&!p.act&&p.bench.length&&!PEND) pick("Wybierz nowego Aktywnego Pokémona",p.bench.map(f=>({f,c:f.c})),1,1,sel=>{ const f=sel[0].f; p.bench.splice(p.bench.indexOf(f),1); p.act=f; lg&&lg(`Ty: nowy Aktywny ${nm(f.c)}.`); }); }
  const fromHand=(p,hi)=>p.hand.splice(hi,1)[0];
  // --- seria gym-karty 2026-11-23 ---
  const eCards=g=>g.att.filter(x=>x&&x.c==="E");
  function moveE(g,f,e,who){ g.att.splice(g.att.indexOf(e),1); g.e=g.att.flatMap(x=>provOn(x,g.c)); f.att.push(e); f.e=f.att.flatMap(x=>provOn(x,f.c)); lg&&lg(`${who||"…"} ${nm(e)}: ${nm(g.c)} → ${nm(f.c)}.`); }
  function addBuff(p,B){ if(!p.buff||p.buff.T!==T) p.buff={T,L:[]}; p.buff.L.push(B); lg&&lg(`… w tej turze ataki ${B.type?`Pokémonów {${B.type}} `:B.noRB?"Pokémonów bez Rule Box ":""}zadają +${B.n} obrażeń ${B.ex?"Aktywnemu Pokémonowi ex":"Aktywnemu Pokémonowi"} rywala.`); }
  function dumpHand(p,o){ /* bot: All Out – opróżnij rękę, gdy to się opłaca i da się to zrobić do zera */
    const A=p.act; if(!A||!canAct(A)||!p.hand.some(Boolean)) return;
    if(!atkL(A).some(a=>{ const q=atkFx(a); return q.cb&&q.cb.t==="noHand"; })) return;
    const h0=p.hand, b0=bestAtk(A,p,o); p.hand=[]; const b1=bestAtk(A,p,o); p.hand=h0;
    if(!b1||b1.x<=(b0?b0.x:0)||b0&&b0.ko) return;
    const bOk=B=>(!B.type||(A.c.t||[]).includes(B.type))&&!(B.noRB&&(A.c.ex||A.c.mega));
    const srch=c=>/search your deck|look at the top/i.test(c.e||""), itOk=p.noItem!==T&&!ocean(p)&&!gaze(p);
    const mk=sc=>{ let slots=benchMax(p)-p.bench.length, eOk=p.att!==T, stOk=p.stad!==T&&p.noStad!==T&&!mbody(p), tl=ocean(p)?0:all(p).filter(f=>!f.tool).length; const evT=new Set(), plan=[], junk=[], balls=[], outs=[];
      for(const c of p.hand.filter(Boolean)){ if(c===sc) continue;
        if(dcNeed(p)&&p.bench.length&&dcFit(dcQ(p),c)){ junk.push(c); continue; } /* boty E5 */
        if(isBasic(c)&&slots>0){ slots--; plan.push(c); continue; }
        if(c.c==="P"&&c.ev&&p.noEvo!==T&&p.turns>1){ const f=all(p).find(f=>!evT.has(f)&&f.c.n===c.ev&&f.in<T&&f.ev!==T); if(f){ evT.add(f); plan.push(c); continue; } }
        if(c.c==="E"&&eOk){ eOk=false; plan.push(c); continue; }
        if(c.sub==="Tool"&&tl>0){ tl--; plan.push(c); continue; }
        if(c.sub==="Stadium"&&stOk&&!(STAD&&STAD.c.n===c.n)){ stOk=false; plan.push(c); continue; }
        if(c.sub==="Item"&&itOk&&c._S&&c._S.search&&c._S.search.cost&&!c._S.search.coin&&!(balls.length&&balls[0]._S.search.cost!==c._S.search.cost)){ balls.push(c); continue; }
        if(c.sub==="Item"&&itOk&&(srch(c)||c._S&&c._S.accel&&!c._S.accel.cond&&c._S.accel.from==="discard"&&accPick(p,c._S.accel))){ outs.push(c); continue; }
        junk.push(c); }
      const U=balls.length, k=U?balls[0]._S.search.cost:0, need=junk.length+U; let n=-1;
      for(let i=0;i<=U;i++) if(i*(k+1)>=need&&i*(k+1)<=need+plan.length+outs.length){ n=i; break; }
      return n<0?null:{sc,slots,plan,junk,balls,outs,n,k}; };
    const sups=p.sup===T?[]:p.hand.filter(c=>c&&c.sub==="Supporter"&&trOk(p,c)), gl=sups.filter(c=>c._S&&c._S.buff&&c._S.buff.last&&bOk(c._S.buff)), sr=sups.filter(c=>!(c._S&&c._S.buff)&&srch(c)), bo=sups.filter(c=>gustCard(c)&&o.bench.length);
    let R=null; for(const sc of [gl[0],sr[0],bo[0],null]){ if(sc===undefined) continue; R=mk(sc); if(R) break; }
    if(!R) return; /* nie da się zejść do zera – nie marnuj kart */
    let {sc,slots,plan,junk,balls,outs,n,k}=R;
    lg&&lg(`${esc(p.name)}: opróżnia rękę pod ${esc(b1.a.n)}.`);
    const pool=[...junk,...balls.slice(n),...outs];
    for(const c of balls.slice(0,n)){ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c);
      const ds=[]; while(ds.length<k){ const x=pool.length?pool.shift():plan.sort((a,b)=>cVal(p,a)-cVal(p,b)).shift(); if(!x) break; p.hand.splice(p.hand.indexOf(x),1); p.discard.push(x); ds.push(x); }
      lg&&lg(`${esc(p.name)}: zagrywa ${nm(c)} (odrzuca: ${ds.map(nm).join(", ")}).`);
      if(slots>0){ const bs=p.deck.filter(x=>x&&isBasic(x)).sort((a,b)=>(li(p,b)>=0)-(li(p,a)>=0))[0]; if(bs){ slots--; p.deck.splice(p.deck.indexOf(bs),1); p.bench.push(put(p,bs)); lg&&lg(`… ${nm(bs)} z talii na Ławkę.`); } } shuffleArr(p.deck,r); }
    for(const c of plan){ if(!p.hand.includes(c)) continue;
      if(isBasic(c)&&p.bench.length<benchMax(p)){ p.hand.splice(p.hand.indexOf(c),1); p.bench.push(put(p,c)); lg&&lg(`${esc(p.name)}: ${nm(c)} na Ławkę.`); }
      else if(c.c==="P"&&c.ev){ const f=all(p).find(f=>f.c.n===c.ev&&f.in<T&&f.ev!==T); if(f){ p.hand.splice(p.hand.indexOf(c),1); lg&&lg(`${esc(p.name)}: ${nm(f.c)} ewoluuje w ${nm(c)}.`); f.evF=f.c.n; (f.under||(f.under=[])).push(f.c); f.c=c; f.ev=T; lsEnd(f); evoClr(f); evoFx(p,f); } }
      else if(c.c==="E"&&p.att!==T){ const f=all(p).find(g=>g.noAtt!==T&&!RUL.cant("energy_attach",{tp:p,tf:g})&&(typeof c._owner!=="string"||!c._owner||g.c.n.startsWith(c._owner+" "))); if(f){ p.hand.splice(p.hand.indexOf(c),1); f.att.push(c); f.e=f.att.flatMap(x=>provOn(x,f.c)); p.att=T; lg&&lg(`${esc(p.name)}: ${nm(c)} do ${nm(f.c)}.`); } }
      else if(c.sub==="Tool"){ const f=all(p).find(f=>!f.tool); if(f){ p.hand.splice(p.hand.indexOf(c),1); f.tool=c; lg&&lg(`${esc(p.name)}: ${nm(c)} do ${nm(f.c)}.`); } }
      else if(c.sub==="Stadium"&&p.stad!==T&&lgOk(p,c)){ p.hand.splice(p.hand.indexOf(c),1); p.stad=T; if(STAD) stadOut(STAD); stadSet(p,c); lg&&lg(`${esc(p.name)}: Stadion ${nm(c)}.`); for(const q of P) benchTrim(q); } }
    for(const c of outs){ if(!p.hand.includes(c)) continue; p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); const S=c._S||{};
      if(S.accel&&!srch(c)){ const f=accPick(p,S.accel); lg&&lg(`${esc(p.name)}: zagrywa ${nm(c)}.`); if(f) accel(p,S.accel,f,true); }
      else { lg&&lg(`${esc(p.name)}: zagrywa ${nm(c)} – nic nie bierze z talii.`); shuffleArr(p.deck,r); } }
    if(sc&&!(sc._S&&sc._S.buff)&&p.hand.includes(sc)){ p.hand.splice(p.hand.indexOf(sc),1); p.discard.push(sc); p.sup=T; p.supN=sc.n;
      if(gustCard(sc)&&o.bench.length){ const h=p.hand; p.hand=[]; let d=null,dv=-1; for(const x of o.bench){ const a=bestAtk(A,p,o,x); const v=a?(a.ko?(x.c._prizes||1)*1000:0)+a.x:0; if(v>dv){dv=v;d=x;} } p.hand=h; o.bench.splice(o.bench.indexOf(d),1); (lsEnd(o.act),o.bench.push(o.act)); o.act=d; lg&&lg(`${esc(p.name)}: Supporter ${nm(sc)} – wyciąga ${nm(d.c)}.`); }
      else { lg&&lg(`${esc(p.name)}: Supporter ${nm(sc)} – nic nie bierze z talii.`); shuffleArr(p.deck,r); } } 
    if(!p.hand.some(Boolean)&&p.sup!==T){ const f=all(p).find(g=>!g.used&&(g.c.ab||[]).some(x=>/if you have no cards in your hand, you may use this Ability\. Search your deck for a Supporter/i.test(x.e||""))); const gd=f&&p.deck.find(c=>c&&c.sub==="Supporter"&&c._S&&c._S.buff&&c._S.buff.last&&bOk(c._S.buff));
      if(gd){ f.used=T; p.deck.splice(p.deck.indexOf(gd),1); p.hand.push(gd); shuffleArr(p.deck,r); lg&&lg(`${esc(p.name)}: ${nm(f.c)} – Call a Buddy: bierze ${nm(gd)}.`); } } }
  function yeetPlay(p,o){ /* bot: All-You-Can-Yeet – spal rękę turę przed ewolucją w atakującego „bez kart w ręce” */
    const A=p.act; if(!A||!canAct(A)||!p.hand.some(Boolean)) return false; const a=atkL(A).find(x=>atkFx(x).yeet&&payable(A,x)); if(!a) return false;
    const b=bestAtk(A,p,o); if(b&&(b.ko||b.x>30)) return false;
    const nh=c=>c&&c.c==="P"&&(c._atks||[]).some(x=>{ const q=atkFx(x); return q.cb&&q.cb.t==="noHand"; });
    if(!p.hand.concat(p.deck).some(c=>nh(c)&&all(p).some(f=>f.c.n===c.ev))) return false;
    const keep=new Set(); for(const f of all(p)){ const c=p.hand.find(c=>c&&!keep.has(c)&&c.c==="P"&&c.ev===f.c.n); if(c) keep.add(c); }
    { const g=p.hand.find(c=>c&&c.sub==="Supporter"&&c._S&&c._S.buff&&c._S.buff.last); if(g) keep.add(g); }
    const ds=p.hand.filter(c=>c&&!keep.has(c)); if(!ds.length) return false;
    for(const c of ds){ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); }
    lg&&lg(`${p.i===H?"Ty":esc(p.name)}: ${nm(A.c)} atakuje „${esc(a.n)}” – odrzuca z ręki ${ds.length} ${ds.length===1?"kartę":"karty"}.`); p.lastA={T,n:a.n}; return true; }
  function buffUp(p,o){ const A=p.act; if(!A||!canAct(A)) return; const ok=B=>(!B.type||(A.c.t||[]).includes(B.type))&&!(B.noRB&&(A.c.ex||A.c.mega));
    const b=bestAtk(A,p,o); if(!b||b.x<=0) return;
    for(const c of p.hand.slice()){ if(!c||!c._S||!c._S.buff||!ok(c._S.buff)) continue; const B=c._S.buff;
      if(c.sub==="Item"){ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); lg&&lg(`${esc(p.name)}: zagrywa ${nm(c)}.`); addBuff(p,B); }
      else if(c.sub==="Supporter"&&p.sup!==T&&(!B.last||p.hand.filter(Boolean).length===1)){ p.hand.splice(p.hand.indexOf(c),1); p.discard.push(c); p.sup=T; p.supN=c.n; lg&&lg(`${esc(p.name)}: Supporter ${nm(c)}.`); addBuff(p,B); } } }
  function amuletFx(o,d){ const fc=!wtOff(d)&&/If this Pokémon is Knocked Out by damage from an attack from your opponent's Pokémon, search your deck for a card and put it into your hand/i.test(d.c._sup||""); const n=d.tool&&toolFx(d.tool).amulet||(fc?1:0); if(!n) return; const got=[]; // seria 22: Final Chain
    /* człowiek wybiera karty sam (amuletPick w benchChecks: po ataku, przed wystawieniem nowego Aktywnego); w kopii do planowania (LA_IN) i w partiach botów automat */
    if(!LA_IN&&(opt.pvp||opt.human!=null&&o.i===opt.human)){ (o.amuQ||(o.amuQ=[])).push({n,nz:d.tool&&toolFx(d.tool).amulet?d.tool.n:d.c.n}); return; }
    for(let i=0;i<n;i++){ let b=null,bv=-1; for(const c of o.deck){ if(!c) continue; const v=cVal(o,c)+(c.c==="P"?1:0); if(v>bv){bv=v;b=c;} } if(!b) break; o.deck.splice(o.deck.indexOf(b),1); got.push(b); }
    o.hand.push(...got); shuffleArr(o.deck,r); lg&&lg(`${d.tool&&toolFx(d.tool).amulet?nm(d.tool):nm(d.c)}: ${esc(o.name)} bierze z talii ${got.length} ${got.length===1?"kartę":"karty"}${o.i===H?` (${got.map(x=>nm(x)).join(", ")})`:""}.`); }
  function adrenaPlan(p,o,f,A){ if(!f.e.some(u=>unitFits(u,A.type))) return null; const src=all(p).filter(g=>g.dmg>0).sort((a,b)=>b.dmg-a.dmg)[0]; if(!src) return null;
    const k=Math.min(A.n*10,src.dmg); const tg=(cage("ability")?[o.act]:[o.act,...o.bench]).filter(Boolean); let best=o.act,bv=-1;
    for(const d of tg){ const v=(d.dmg+k>=hpOf(d)?(p.W.tgV?tgVal(p,o,d):100*(d.c._prizes||1)):0)+(d===o.act?5:0); if(v>bv){bv=v;best=d;} } return best?{src,tgt:best,k}:null; }
  // --- seria 17 ---
  const ownP=f=>f.owner&&typeof f.owner==="object"?f.owner:typeof f.owner==="number"?P[f.owner]:P.find(q=>all(q).includes(f));
  function wildOn(p){ return !!p&&all(p).some(g=>(g.c._S||{}).wild&&!wtOff(g)); }
  function effE(f){ if(!f.att||!wildOn(ownP(f))) return f.e; const x=f.att.filter(c=>c&&c.basicE&&c._etype==="Grass").length; return x?f.e.concat(Array(x).fill("Grass")):f.e; }
/* @if cf11 */
  function cAdj0(f,a){ if(!wtOff(f)&&(f.c.ab||[]).some(x=>/^If you have Tornadus, Thundurus, Landorus, and Enamorus in play, ignore all Colorless Energy in the costs of attacks/i.test(x.e||""))&&ownP(f)&&["Tornadus","Thundurus","Landorus","Enamorus"].every(nn=>all(ownP(f)).some(g=>g.c.n===nn))) a=Object.assign({},a,{cost:Object.values(a.need||{}).reduce((k,v)=>k+v,0)}); /* seria 75: Incarnate Solidarity */
/* @else */
  function cAdj(f,a){ if(!wtOff(f)&&(f.c.ab||[]).some(x=>/^If you have Tornadus, Thundurus, Landorus, and Enamorus in play, ignore all Colorless Energy in the costs of attacks/i.test(x.e||""))&&ownP(f)&&["Tornadus","Thundurus","Landorus","Enamorus"].every(nn=>all(ownP(f)).some(g=>g.c.n===nn))) a=Object.assign({},a,{cost:Object.values(a.need||{}).reduce((k,v)=>k+v,0)}); /* seria 75: Incarnate Solidarity */
/* @endif */
    { const cr=(a.e||"").match(/If this Pokémon has any damage counters on it, this attack can be used for \{([A-Z])\}/i); if(cr&&f.dmg>0&&SYMT[cr[1]]) a=Object.assign({},a,{need:{[SYMT[cr[1]]]:1},cost:1}); } /* seria 96: Cutting Riposte */
    if(/If this Pokémon is affected by a Special Condition, ignore all Energy in this attack's cost/i.test(a.e||"")){ const s0=stOf(f); if(s0.sp||s0.poison||s0.burn) a=Object.assign({},a,{need:{},cost:0}); } /* seria 96: Gutsy Swing */
    if(!wtOff(f)&&ownP(f)){ const ab=(f.c.ab||[]).map(z=>z.e||"").join(" "), q=ownP(f), o2=P[1-q.i]; let n=0, mm;
      if(/^Attacks used by this Pokémon cost \{C\} less for each of your opponent's Benched Pokémon/i.test(ab)) n=o2.bench.length; /* seria 98: Hustle Play */
      else if((mm=ab.match(/^If your opponent has exactly (\d+) cards in their hand, ignore all \{C\} Energy in the costs of attacks used by this Pokémon/i))) n=o2.hand.filter(Boolean).length===+mm[1]?99:0; /* seria 103: Sniper's Eye */
      else if((mm=ab.match(/^Attacks used by this Pokémon cost \{C\} less for each (.+?) card in your discard pile/i))) n=q.discard.filter(c=>c&&c.n===mm[1]).length; /* seria 98: Food Prep */
      if(n>0){ const nd=Object.assign({},a.need); if(nd.Colorless){ const k=Math.min(n,nd.Colorless); nd.Colorless-=k; if(!nd.Colorless) delete nd.Colorless; } a=Object.assign({},a,{need:nd,cost:Math.max(Object.values(nd).reduce((s2,v)=>s2+v,0),a.cost-n)}); } }
    if(/^Double-Edge$/.test(a.n)&&!wtOff(f)&&(f.c.ab||[]).some(x=>/^If you have any Tera Pokémon in play, this Pokémon can use the Double-Edge attack for \{P\}/i.test(x.e||""))&&ownP(f)&&all(ownP(f)).some(g=>g.c.tera)) a=Object.assign({},a,{need:{Psychic:1},cost:1}); /* seria 69: Glistening Bubbles */
/* @if cf11 */
    a=RUL35.cost(f,a,1); /* 35c */ if(f.c.tera&&stadIs("Nighttime Mine")) a=Object.assign({},a,{cost:(a.cost||0)+1}); // seria 20
/* @else */
    if(f.c.tera&&stadIs("Nighttime Mine")) a=Object.assign({},a,{cost:(a.cost||0)+1}); // seria 20
/* @endif */
    if(f.drum===T) a=Object.assign({},a,{cost:(a.cost||0)+1}); /* seria 51: Drum Beating */
    if(f.tool&&f.c.tera&&toolFx(f.tool).crys&&(a.cost||0)>0){ const nd=Object.assign({},a.need||{}), tot=Object.values(nd).reduce((k,v)=>k+v,0); if(a.cost<=tot){ const k=Object.keys(nd).sort((x,y)=>nd[y]-nd[x])[0]; if(k){ nd[k]--; if(!nd[k]) delete nd[k]; } } a=Object.assign({},a,{cost:a.cost-1,need:nd}); } // seria 33: Sparkling Crystal
    if(f.tool&&toolFx(f.tool).hopB&&/^Hop's /.test(f.c.n)&&(a.cost||0)>Object.values(a.need||{}).reduce((k,v)=>k+v,0)) a=Object.assign({},a,{cost:a.cost-1});
    if(f.tool&&toolFx(f.tool).cgain&&(a.cost||0)>Object.values(a.need||{}).reduce((k,v)=>k+v,0)){ const me=ownP(f), oo=me&&P.find(q=>q!==me); if(oo&&me.prizes.length>oo.prizes.length) a=Object.assign({},a,{cost:a.cost-1}); } /* seria 67: Counter Gain */ // seria 29: Hop's Choice Band
/* @if cf11 */
    a=RUL35.cost(f,a,-1); /* 35c */
/* @endif */
    if(/ignore all Colorless Energy in the costs of attacks used by this Pokémon/i.test(f.c._sup||"")&&!wtOff(f)){ const me=ownP(f); if(me&&["Tornadus","Thundurus","Landorus","Enamorus"].every(n=>all(me).some(g=>g.c.n===n||g.c.n.startsWith(n+" ")))) a=Object.assign({},a,{cost:Object.values(a.need||{}).reduce((k,v)=>k+v,0)}); } // seria 19: Incarnate Solidarity
    const S=f.c._S||{}; if(!S.plasma||S.plasma.atk!==a.n||wtOff(f)) return a; const me=ownP(f), o=P.find(q=>q!==me); return o&&o.discard.some(c=>c&&/Colress/.test(c.n))?Object.assign({},a,{cost:1,need:{}}):a; }
  function hurtFx(p,o,d,f){ if(d!==o.act) return; let m; fanFx(p,o,d,f); fanOdwet(p,o,d,f);
/* @if cf11 */
    if(f&&!wtOff(d)&&/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon(?: \(even if this Pokémon is Knocked Out\))?, discard an Energy from the Attacking Pokémon/i.test(d.c._sup||"")&&!fxAbHurt(p,o,d,f,"dsc")){ const c=f.att.filter(x=>x&&x.c==="E").pop(); if(c){ lg&&lg(`… ${nm(d.c)}: Shell Spikes.`); discE(p,f,c); } } /* seria 73: Shell Spikes */
    if(f&&!wtOff(d)&&/If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon[^.]{0,50}, the Attacking Pokémon is now Burned/i.test(d.c._sup||"")&&!rocky(f)&&!fxAbHurt(p,o,d,f,"burn")){ applyCond(f,["burn"]); lg&&lg(`… ${nm(d.c)}: Incandescent Body – ${nm(f.c)} jest Oparzony.`); } /* seria 53 */
    if(f&&!wtOff(d)&&/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon[^.]{0,50}, the Attacking Pokémon is now Poisoned/i.test(d.c._sup||"")&&!rocky(f)&&!fxAbHurt(p,o,d,f,"pois")){ applyCond(f,["poison"]); lg&&lg(`… ${nm(d.c)}: ${((d.c.ab||[])[0]||{}).n||"Zdolność"} – ${nm(f.c)} jest Zatruty.`); } /* seria 74: Poison Point */
/* @else */
    if(f&&!wtOff(d)&&/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon(?: \(even if this Pokémon is Knocked Out\))?, discard an Energy from the Attacking Pokémon/i.test(d.c._sup||"")){ const c=f.att.filter(x=>x&&x.c==="E").pop(); if(c){ lg&&lg(`… ${nm(d.c)}: Shell Spikes.`); discE(p,f,c); } } /* seria 73: Shell Spikes */
    if(f&&!wtOff(d)&&/If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon[^.]{0,50}, the Attacking Pokémon is now Burned/i.test(d.c._sup||"")&&!rocky(f)){ applyCond(f,["burn"]); lg&&lg(`… ${nm(d.c)}: Incandescent Body – ${nm(f.c)} jest Oparzony.`); } /* seria 53 */
    if(f&&!wtOff(d)&&/^If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon[^.]{0,50}, the Attacking Pokémon is now Poisoned/i.test(d.c._sup||"")&&!rocky(f)){ applyCond(f,["poison"]); lg&&lg(`… ${nm(d.c)}: ${((d.c.ab||[])[0]||{}).n||"Zdolność"} – ${nm(f.c)} jest Zatruty.`); } /* seria 74: Poison Point */
/* @endif */
    if(f&&d.tool&&/^Team Rocket's /.test(d.c.n)&&/^If the Team Rocket's Pokémon this card is attached to is in the Active Spot and is damaged by an attack[^.]*?, the Attacking Pokémon is now Asleep/i.test(d.tool.e||"")&&!rocky(f)){ applyCond(f,["asleep"]); lg&&lg(`… ${nm(d.tool)}: ${nm(f.c)} zasypia.`); } /* seria 77: Hypnotizer */
/* @if cf11 */
    if(f&&d===o.act&&!wtOff(d)&&(m=(d.c.ab||[]).map(z=>z.e||"").join(" ").match(/If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), (?:put|place) (\d+) damage counters on the Attacking Pokémon(?: for each \{([A-Z])\} Energy attached to this Pokémon)?/i))&&!fxAbHurt(p,o,d,f,"cnt")){ const k=m[1]*(m[2]?d.e.filter(x=>x===SYMT[m[2]]).length:1); if(k){ f.dmg+=10*k; lg&&lg(`… ${nm(d.c)}: ${nm(f.c)} dostaje ${k} znaczników obrażeń.`); } } /* seria 85: Counterattack, Needly Armor */
/* @else */
    if(f&&d===o.act&&!wtOff(d)&&(m=(d.c.ab||[]).map(z=>z.e||"").join(" ").match(/If this Pokémon is in the Active Spot and is damaged by an attack from your opponent's Pokémon \(even if this Pokémon is Knocked Out\), (?:put|place) (\d+) damage counters on the Attacking Pokémon(?: for each \{([A-Z])\} Energy attached to this Pokémon)?/i))){ const k=m[1]*(m[2]?d.e.filter(x=>x===SYMT[m[2]]).length:1); if(k){ f.dmg+=10*k; lg&&lg(`… ${nm(d.c)}: ${nm(f.c)} dostaje ${k} znaczników obrażeń.`); } } /* seria 85: Counterattack, Needly Armor */
/* @endif */
    if(f&&d.ram&&d.ram.T===T&&(!d.ram.c||d.ram.c===d.c)){ f.dmg+=10*d.ram.n; lg&&lg(`… ${nm(d.c)}: ${nm(f.c)} dostaje ${d.ram.n} znaczników obrażeń.`); } // seria 25: Ready to Ram
    if(f&&d.ls&&d.ls.length) lsFire(f,d); /* 4C+ listener */
/* @if cf11 */
    if(f&&!wtOff(d)&&(m=(d.c._sup||"").match(/^If this Pokémon is damaged by an attack from your opponent's Pokémon(?: \(even if this Pokémon is Knocked Out\))?, put (\d+) damage counters on the Attacking Pokémon for each \{([A-Z])\} Energy attached to this Pokémon/i))&&!fxAbHurt(p,o,d,f,"cntN")){ const k=d.e.filter(x=>x===SYMT[m[2]]).length; if(k){ f.dmg+=10*m[1]*k; lg&&lg(`… ${nm(d.c)}: ${nm(f.c)} dostaje ${m[1]*k} znaczników obrażeń.`); } } /* seria 72: Pummeling Payback */
/* @else */
    if(f&&!wtOff(d)&&(m=(d.c._sup||"").match(/^If this Pokémon is damaged by an attack from your opponent's Pokémon(?: \(even if this Pokémon is Knocked Out\))?, put (\d+) damage counters on the Attacking Pokémon for each \{([A-Z])\} Energy attached to this Pokémon/i))){ const k=d.e.filter(x=>x===SYMT[m[2]]).length; if(k){ f.dmg+=10*m[1]*k; lg&&lg(`… ${nm(d.c)}: ${nm(f.c)} dostaje ${m[1]*k} znaczników obrażeń.`); } } /* seria 72: Pummeling Payback */
/* @endif */
    if(f&&(d.c.t||[]).includes("Darkness")){ const k=all(o).filter(g=>/If your Active [^,]* is damaged by an attack from your opponent's Pokémon[^.]*?, place 1 damage counter on the Attacking Pokémon/i.test(g.c._sup||"")&&!wtOff(g)).length; if(k){ f.dmg+=10*k; lg&&lg(`… Spiteful Swirl: ${10*k} obrażeń dla ${nm(f.c)}.`); } } // seria 19
    if(f&&d.tool&&(d.c.t||[]).includes("Darkness")&&(m=(d.tool.e||"").match(/^If the \{D\} Pokémon this card is attached to is in the Active Spot and is damaged by an attack from your opponent's Pokémon[^.]*?, place (\d+) damage counters on the Attacking Pokémon/i))){ f.dmg+=10*m[1]; lg&&lg(`… ${nm(d.tool)}: ${nm(f.c)} dostaje ${m[1]} znaczniki obrażeń.`); } // seria 20
    if(f&&d.tool&&d===o.act&&(m=(d.tool.e||"").match(/^If the Pokémon this card is attached to is in the Active Spot and is damaged by an attack from your opponent's Pokémon[^.]*?, put (\d+) damage counters on the Attacking Pokémon\. If you placed any damage counters in this way, discard this card/i))){ f.dmg+=10*m[1]; lg&&lg(`… ${nm(d.tool)}: ${nm(f.c)} dostaje ${m[1]} znaczników obrażeń, Bomba odrzucona.`); o.discard.push(d.tool); d.tool=null; } /* seria 66: Deluxe Bomb */
/* @if cf11 */
    if(d.tool&&!fxToolEv(p,o,d,f,"tdraw")&&(m=(d.tool.e||"").match(/is damaged by an attack from your opponent's Pokémon[^.]*, draw (\d+) cards/i))&&(!/has Weakness to your opponent's Active Pokémon's type/i.test(d.tool.e)||f&&(d.c.w||[]).some(w=>(f.c.t||[]).includes(w.type)))){ /* seria 114: Adversity Policy */ lg&&lg(`… ${nm(d.tool)}: ${esc(o.name)} dobiera ${m[1]} karty.`); drawEff(o,{mode:"add",n:+m[1]}); }
/* @else */
    if(d.tool&&(m=(d.tool.e||"").match(/is damaged by an attack from your opponent's Pokémon[^.]*, draw (\d+) cards/i))&&(!/has Weakness to your opponent's Active Pokémon's type/i.test(d.tool.e)||f&&(d.c.w||[]).some(w=>(f.c.t||[]).includes(w.type)))){ /* seria 114: Adversity Policy */ lg&&lg(`… ${nm(d.tool)}: ${esc(o.name)} dobiera ${m[1]} karty.`); drawEff(o,{mode:"add",n:+m[1]}); }
/* @endif */
    let k=0; for(const x of d.att) if(x&&(m=(x.e||"").match(/is damaged by an attack from your opponent's Pokémon[^.]*, put (\d+) damage counters on the Attacking Pokémon/i))) k+=+m[1];
    if(k&&f){ f.dmg+=10*k; lg&&lg(`… Spiky Energy: ${nm(f.c)} dostaje ${k} znaczniki obrażeń.`); }
    if(f&&d.dmg>=hpOf(d)&&!wtOff(d)&&(m=(d.c._sup||"").match(/^If this Pokémon is in the Active Spot and is Knocked Out by damage from an attack from your opponent's Pokémon, put (\d+) damage counters on the Attacking Pokémon/i))){ f.dmg+=10*m[1]; lg&&lg(`… ${nm(d.c)}: ${nm(f.c)} dostaje ${m[1]} znaczników obrażeń.`); } /* seria 37: Exploding Needles */
    if(f&&d.dmg>=hpOf(d)&&!wtOff(d)&&o.bench.length){ const pc=(d.c.ab||[]).map(x=>(x.e||"").match(/^If this Pokémon is in the Active Spot and is Knocked Out by damage from an attack from your opponent's Pokémon, move up to (\d+) Basic \{([A-Z])\} Energy cards? from this Pokémon to 1 of your Benched Pokémon/i)).find(Boolean);
      if(pc){ const ty=SYMT[pc[2]], E=d.att.filter(x=>x&&x.basicE&&x._etype===ty).slice(0,+pc[1]); if(E.length){ const g=o.bench.filter(b=>(b.c.t||[]).includes(ty)).sort((u,w)=>(w.c.stage!=="Basic")-(u.c.stage!=="Basic"))[0]||o.bench[0]; for(const x of E){ d.att.splice(d.att.indexOf(x),1); g.att.push(x); } d.e=d.att.flatMap(x=>provOn(x,d.c)); g.e=g.att.flatMap(x=>provOn(x,g.c)); lg&&lg(`… ${nm(d.c)}: ${E.map(nm).join(", ")} przechodzi na ${nm(g.c)}.`); } } } /* seria 114: Photon Cord */
    if(f&&d.dmg>=hpOf(d)&&!wtOff(d)&&(d.c.ab||[]).some(x=>/^If this Pokémon is Knocked Out by damage from an attack from your opponent's Pokémon, flip a coin\. If heads, the Attacking Pokémon is Knocked Out/i.test(x.e||""))&&flip(`${d.c.n}: Fainting Spell`)){ f.dmg=Math.max(f.dmg,hpOf(f)); lg&&lg(`… Fainting Spell: orzeł – ${nm(f.c)} też zostaje znokautowany.`); } } /* seria 41 */
  const chainsTg=(p,f)=>{ const C=f.c._S.chains; return p.bench.filter(g=>(g.c.t||[]).includes(C.type)&&g.c.n!==C.not); };
  function chainsDo(p,g,who){ const old=p.act; p.bench.splice(p.bench.indexOf(g),1); clearSt(old); lsEnd(old); p.bench.push(old); p.act=g; lg&&lg(`${who}: ${nm(g.c)} zamienia się z ${nm(old.c)} i zostaje Zatruty.`); applyCond(g,["poison"]); }
  function teleDo(p,o,f,who){ p.act=null; clearSt(f); p.deck.push(f.c,...(f.under||[]),...f.att); if(f.tool) p.deck.push(f.tool); shuffleArr(p.deck,r); lg&&lg(`${who}: ${nm(f.c)} z dołączonymi kartami wraca do talii.`); if(p.i!==H) promote(p,o); }
  function vSwap(p,f){ const old=p.act; p.bench.splice(p.bench.indexOf(f),1); clearSt(old); lsEnd(old); p.bench.push(old); p.act=f; lg&&lg(`… ${nm(f.c)} zamienia się z ${nm(old.c)}.`); }
  function vernierH(p,f){ const ab=f.c.ab[0].n; ynPick(`${ab}: zamienić ${f.c.n} z Aktywnym?`,f.c,y=>{ if(!y) return; vSwap(p,f); /* bugi-b3 */
      const L=all(p).filter(g=>g!==f).flatMap(g=>eCards(g).map((e,i)=>({c:Object.assign({},e,{n:`${e.n} (${g.c.n})`,k:e.k+"#"+g.c.k+i}),e,g}))); if(!L.length) return;
      pick(`${ab}: które Energie przenieść na ${f.c.n}?`,L,0,L.length,s2=>{ for(const x of s2) moveE(x.g,f,x.e,"…"); }); }); }
  function vernierB(p,f){ const o=P[1-p.i], a=topAtk(f); if(!a||!p.act||p.act===f||!o.act) return; const cur=bestAtk(p.act,p,o); if(cur&&cur.ko) return; if(dmgOf(f,a,o.act,p,o)<=(cur?cur.x:0)) return;
    const tmp=all(p).filter(g=>g!==f).flatMap(g=>eCards(g).map(e=>({e,g}))), want=[], need=missing(f,a);
    for(const t of need.miss){ const i=tmp.findIndex(x=>provOn(x.e,f.c).some(u=>unitFits(u,t))); if(i<0) return; want.push(tmp.splice(i,1)[0]); }
    let rest=need.tot-want.length; while(rest-->0&&tmp.length) want.push(tmp.shift()); if(effE(f).length+want.length<a.cost) return;
    vSwap(p,f); for(const x of want) moveE(x.g,f,x.e,`${esc(p.name)}: ${esc(f.c.ab[0].n)} –`); }
  const diveOk=(p,c)=>p.bench.length<benchMax(p)&&all(p).some(g=>g.c.mega&&g.c.ex&&(g.c.t||[]).includes("Colorless"));
  const factOk=p=>stadIs("Team Rocket's Factory")&&p.fact!==T&&p.trT===T;
  function spkC(c){ return !!c&&c.c==="P"&&/^Marnie's /.test(c.n); } // seria 20
  function isW(g){ return !!g&&(g.c.t||[]).includes("Water"); }
  function spkOk(p){ return stadIs("Spikemuth Gym")&&p.spk!==T&&p.deck.some(spkC); }
  function surfOk(p){ return stadIs("Surfing Beach")&&p.surfB!==T&&isW(p.act)&&p.bench.some(isW); }
/* @if cf11 */
  function stad20(p){ const o=P[1-p.i]; if(spkOk(p)&&!fxStGo(p,o,"spk",true)){ const L=p.deck.filter(spkC), w=wanted(p), c=L.find(x=>w.includes(x.n))||L[0]; p.spk=T; p.deck.splice(p.deck.indexOf(c),1); p.hand.push(c); shuffleArr(p.deck,r); lg&&lg(`${esc(p.name)}: Spikemuth Gym – bierze ${nm(c)}.`); }
    if(surfOk(p)&&o){ const sc=g=>{ const b=bestAtk(g,p,o); return b?b.x+(b.ko?500:0):-1; }; const b=p.bench.filter(isW).sort((x,y)=>sc(y)-sc(x))[0]; if(b&&sc(b)>sc(p.act)){ p.surfB=T; if(fxStGo(p,o,"surf",true,{tg:b})){} else swapAct(p,b); } } }
/* @else */
  function stad20(p){ const o=P[1-p.i]; if(spkOk(p)){ const L=p.deck.filter(spkC), w=wanted(p), c=L.find(x=>w.includes(x.n))||L[0]; p.spk=T; p.deck.splice(p.deck.indexOf(c),1); p.hand.push(c); shuffleArr(p.deck,r); lg&&lg(`${esc(p.name)}: Spikemuth Gym – bierze ${nm(c)}.`); }
    if(surfOk(p)&&o){ const sc=g=>{ const b=bestAtk(g,p,o); return b?b.x+(b.ko?500:0):-1; }; const b=p.bench.filter(isW).sort((x,y)=>sc(y)-sc(x))[0]; if(b&&sc(b)>sc(p.act)){ p.surfB=T; swapAct(p,b); } } }
/* @endif */
  const gtU=L=>L.filter((c,i)=>L.findIndex(x=>x.k===c.k)===i); /* seria 38: Grand Tree */
  const gtS1=(p,f)=>gtU(p.deck.filter(c=>c&&c.c==="P"&&c.ev===f.c.n&&c.stage==="Stage 1")), gtS2=(p,c)=>gtU(p.deck.filter(x=>x&&x.c==="P"&&x.ev===c.n&&x.stage==="Stage 2"));
  const gtB=p=>p.turns>1&&p.noEvo!==T?all(p).filter(f=>f.c.stage==="Basic"&&f.in<T&&f.ev!==T&&gtS1(p,f).length):[];
  const gtOk=p=>stadIs("Grand Tree")&&p.gtT!==T&&gtB(p).length>0;
/* @if cf11 */
  function gtEvo(p,f,c,who){ p.deck.splice(p.deck.indexOf(c),1); lg&&lg(`${who}: Grand Tree – ${nm(f.c)} ewoluuje w ${nm(c)}.`); (f.under||(f.under=[])).push(f.c); f.c=c; f.ev=T; lsEnd(f); evoClr(f); evoFx(p,f,"deck"); }
/* @else */
  function gtEvo(p,f,c,who){ p.deck.splice(p.deck.indexOf(c),1); lg&&lg(`${who}: Grand Tree – ${nm(f.c)} ewoluuje w ${nm(c)}.`); (f.under||(f.under=[])).push(f.c); f.c=c; f.ev=T; lsEnd(f); evoClr(f); evoFx(p,f); }
/* @endif */
  function gtUse(p){ if(!gtOk(p)) return; p.gtT=T; let best=null;
    for(const f of gtB(p)) for(const c of gtS1(p,f)){ const v=(gtS2(p,c).length?10:0)+(f===p.act?1:0); if(!best||v>best.v) best={f,c,v}; }
    gtEvo(p,best.f,best.c,esc(p.name)); const z=gtS2(p,best.c)[0]; if(z) gtEvo(p,best.f,z,esc(p.name)); shuffleArr(p.deck,r); }
  const mgN=p=>all(p).filter(g=>(g.c.t||[]).includes("Psychic")).length; /* seria 39: Mystery Garden */
  const mgOk=p=>stadIs("Mystery Garden")&&p.mgT!==T&&p.hand.some(c=>c&&c.c==="E")&&mgN(p)>p.hand.filter(Boolean).length-1;
  function mgDo(p,e,who){ p.mgT=T; p.hand.splice(p.hand.indexOf(e),1); p.discard.push(e); const k=Math.max(0,mgN(p)-p.hand.filter(Boolean).length); draw(p,k); lg&&lg(`${who}: Mystery Garden – odrzuca ${nm(e)} i dobiera ${k} ${plKart(k)}.`); }
  function quakeX(p,c){ if(p.quake!==T||!c||c.c!=="T"||flip("Quaking Fist")) return false; if(c.sub==="Supporter") p.sup=T; lg&&lg(`… Quaking Fist: reszka – ${nm(c)} odrzucony bez efektu.`); return true; } /* seria 63 */
  const levOk=p=>stadIs("Levincia")&&p.levT!==T&&p.discard.some(c=>c&&c.basicE&&c._etype==="Lightning"); /* seria 63: Levincia */
  function levDo(p,L,who){ p.levT=T; for(const c of L){ p.discard.splice(p.discard.indexOf(c),1); p.hand.push(c); } lg&&lg(`${who}: Levincia – ${L.length} Energii {L} z kupki odrzuconych na rękę.`); }
  function levUse(p){ if(levOk(p)) levDo(p,p.discard.filter(c=>c&&c.basicE&&c._etype==="Lightning").slice(0,2),esc(p.name)); }
  const ccOk=p=>stadIs("Community Center")&&p.ccT!==T&&p.sup===T&&all(p).some(g=>g.dmg>0); /* seria 63: Community Center */
/* @if !cf11 */
  function ccDo(p,who){ p.ccT=T; for(const g of all(p)) g.dmg=Math.max(0,g.dmg-hx(10)); lg&&lg(`${who}: Community Center – leczy 10 obrażeń każdemu swojemu Pokémonowi.`); }
/* @else */
  function ccDo(p,who){ p.ccT=T; for(const g of all(p)){ const _h=Math.min(g.dmg,hx(10)); g.dmg-=_h; if(_h>0) g.healT=T; } lg&&lg(`${who}: Community Center – leczy 10 obrażeń każdemu swojemu Pokémonowi.`); }
/* @endif */
  function ccUse(p){ if(ccOk(p)) ccDo(p,esc(p.name)); }
  function bbInf(f){ if(!f||wtOff(f)) return null; for(const a of f.c.ab||[]){ const m=(a.e||"").match(/^Once during your turn, when this Pokémon moves from your Bench to the Active Spot, you may search your deck for up to (\d+) Basic \{([A-Z])\} Energy cards and attach them to this Pokémon/i); if(m) return {n:+m[1],ty:SYMT[m[2]]}; } return null; } /* seria 63: Buzzing Boost */
  const bbOk=p=>P[cur]===p&&p.act&&p.act!==p.actAtStart&&p.act.bbT!==T&&!!bbInf(p.act);
  function bbDo(p,hum){ const f=p.act, I=bbInf(f); if(!I) return; f.bbT=T; const E=p.deck.filter(c=>c&&c.basicE&&c._etype===I.ty);
    const go=L=>{ for(const c of L){ p.deck.splice(p.deck.indexOf(c),1); f.att.push(c); f.e.push(...provOn(c,f.c)); } shuffleArr(p.deck,r); lg&&lg(`${hum?"Ty":esc(p.name)}: Buzzing Boost – ${L.length} Energii z talii do ${nm(f.c)}.`); };
    if(hum&&E.length) return pick(`Buzzing Boost: wybierz do ${I.n} Energii`,E.map(c=>({c})),0,Math.min(I.n,E.length),s=>go(s.map(x=>x.c)));
    go(E.slice(0,I.n)); }
  function bbUse(p){ if(bbOk(p)) bbDo(p,false); }
  function mgUse(p){ if(!mgOk(p)) return; const E=p.hand.filter(c=>c&&c.c==="E"); if(mgN(p)-(p.hand.filter(Boolean).length-1)<2) return; mgDo(p,E[E.length-1],esc(p.name)); }
/* @if fix_fossil */
  /* issue-5: Fossil Quarry */ function fqOk(p){ return stadIs("Fossil Quarry")&&p.fosQ!==T&&p.bench.length<benchMax(p)&&p.deck.some(isFos); } function fqDo(p,cs,who){ p.fosQ=T; const put1=[]; for(const c of cs.slice(0,2)){ const i=p.deck.indexOf(c); if(i<0||p.bench.length>=benchMax(p)) continue; p.deck.splice(i,1); p.bench.push(put(p,c)); put1.push(c); } shuffleArr(p.deck,r); lg&&lg(`${who}: Fossil Quarry – ${put1.length?`na Ławkę: ${put1.map(nm).join(", ")}`:"nic nie bierze z talii"}.`); } function fqUse(p){ if(!fqOk(p)) return; const cs=[]; for(const c of p.deck) if(isFos(c)&&cs.length<2&&(!p.bench.length&&!cs.length||p.S.list.some(x=>x&&x.ev===c.n)&&all(p).filter(g=>g.c.n===c.n).length+cs.filter(x=>x.n===c.n).length<2)) cs.push(c); if(cs.length) fqDo(p,cs,esc(p.name)); } function factUse(p){ if(!factOk(p)||p.hand.length>=8) return; p.fact=T; lg&&lg(`${esc(p.name)}: Team Rocket's Factory – dobiera 2 karty.`); drawEff(p,{mode:"add",n:2}); }
/* @else */
  function factUse(p){ if(!factOk(p)||p.hand.length>=8) return; p.fact=T; lg&&lg(`${esc(p.name)}: Team Rocket's Factory – dobiera 2 karty.`); drawEff(p,{mode:"add",n:2}); }
/* @endif */
  // --- seria 18 ---
  function discAtt(p,f,k,ty){ const keep=[]; let n=0; for(let i=0;i<k&&f.att.length;i++){ const x=ty?(L=>{ const c=L.find(c=>c.basicE)||L[0]; if(c) f.att.splice(f.att.indexOf(c),1); return c; })(f.att.filter(c=>c&&c.c==="E"&&provOn(c,f.c).some(u=>unitFits(u,ty)))):f.att.pop(); if(!x) break; n++; if(x&&/attach this card from your discard pile to that Pokémon after attacking/i.test(x.e||"")) keep.push(x); else if(x&&/If this card is discarded by an effect of an attack used by the \{R\} Pokémon this card is attached to, put this card into your hand/i.test(x.e||"")&&(f.c.t||[]).includes("Fire")){ p.hand.push(x); lg&&lg(`… ${nm(x)} wraca na rękę.`); } /* seria 60: Nitro Fire */ else p.discard.push(x); }
    if(keep.length){ f.att.push(...keep); lg&&lg(`… ${keep.map(nm).join(", ")} wraca do ${nm(f.c)}.`); } return n; }
/* @if !cf11 */
  const watchOn=()=>P.some(q=>all(q).some(g=>(g.c._S||{}).watch&&!wtOff(g)));
/* @else */
  const watchOn0=()=>P.some(q=>all(q).some(g=>((g.c._S||{}).watch&&!wtOff(g))||(g.cfLk&&g.cfLk.move_counters>=T)))||(RUL.armed()&&RUL.cantAny("move_counters")); /* cf11 top8d */
/* @endif */
  const grooveOk=p=>!!p.act&&(p.act.c.ab||[]).some(a=>a.n==="Festival Lead")&&!wtOff(p.act)&&p.deck.some(Boolean);
  function grooveDo(p,c,who){ p.deck.splice(p.deck.indexOf(c),1); p.hand.push(c); shuffleArr(p.deck,r); lg&&lg(`${who}: Boom Boom Groove – bierze kartę z talii na rękę${p.i===H?` (${nm(c)})`:""}.`); }
/* @if cf11 */
  function fanFx(p,o,d,f){ if(fxToolEv(p,o,d,f,"tfan")) return; /* cf11 3.5b */ if(!d.tool||!/move an Energy from the Attacking Pokémon to 1 of your opponent's Benched Pokémon/i.test(d.tool.e||"")||!f||!p.bench.length) return; const es=eCards(f); if(!es.length) return;
/* @else */
  function fanFx(p,o,d,f){ if(!d.tool||!/move an Energy from the Attacking Pokémon to 1 of your opponent's Benched Pokémon/i.test(d.tool.e||"")||!f||!p.bench.length) return; const es=eCards(f); if(!es.length) return;
/* @endif */
    const g=p.bench.slice().sort((x,y)=>potential(x)-potential(y))[0]; moveE(f,g,es[es.length-1],`… ${nm(d.tool)}:`); }
  function lumDo(p,c,who){ p.lum=T; p.deck.splice(p.deck.indexOf(c),1); p.bench.push(put(p,c)); shuffleArr(p.deck,r); p.lumEnd=T; lg&&lg(`${who}: Lumiose City – ${nm(c)} z talii na Ławkę. Tura się kończy.`); }
  // --- seria 19 ---
  const ANC=/^(Flutter Mane|Great Tusk|Scream Tail|Brute Bonnet|Slither Wing|Sandy Shocks|Roaring Moon|Koraidon|Walking Wake|Gouging Fire|Raging Bolt)\b/;
  function ancBest(p){ return p&&p.bench.filter(g=>ANC.test(g.c.n)&&g.dmg>0).sort((x,y)=>y.dmg-x.dmg)[0]||null; }
  function hamE(d,H){ return H&&H.spec?d.att.filter(x=>x&&x.c==="E"&&!x.basicE).pop():lastE(d); }
  /* ===== zdolności ciągłe własnych kart (kreator, klocki): c.pas = [{op,n,kogo,co,stan,war:[warunki]}] ===== */
  function fanWar(g,q,w){ const o=P[1-q.i], M={this_pokemon:g,opp_active:o.act,own_active:q.act}, m=M[w.subject], G0=["own_player","own_hand"].includes(w.subject)?q:o;
    if(w.predicate==="is_active") return q.act===g; if(w.predicate==="on_bench") return q.bench.includes(g); if(w.predicate==="in_play") return !!STAD;
    if(w.predicate==="cmp"){ const L=(s,v)=>{ const x=M[s], y=["own_player","own_hand"].includes(s)?q:o; return v==="damage_counters"?(x?Math.floor(x.dmg/10):null):v==="energy_count"?(x?effE(x).length:null):v==="prize_count"?y.prizes.length:v==="hand_size"?y.hand.filter(Boolean).length:v==="bench_count"?y.bench.length:null; }, a=L(w.subject,w.var), b=w.value&&typeof w.value==="object"?L(w.value.subject,w.value.var):w.value;
      return a!=null&&b!=null&&({"<=":a<=b,">=":a>=b,"<":a<b,">":a>b,"==":a===b}[w.op]||false); }
    if(!m) return false; if(w.predicate==="has_tag") return !!(m.c.ex||m.c.mega); if(w.predicate==="is_evolution") return !!m.c.stage&&m.c.stage!=="Basic"; if(w.predicate==="tool_attached") return !!m.tool; if(w.predicate==="has_special_condition"){ const s=m.st; return !!(s&&(s.sp||s.poison||s.burn)); } return false; }
  function fanPas(q,op,cel){ const R=[]; if(!q) return R; for(const g of all(q)) if(g.c.pas&&!wtOff(g)) for(const x of g.c.pas) if(x.op===op&&(!cel||x.kogo==="team"||g===cel)&&(x.war||[]).every(w=>fanWar(g,q,w))) R.push(x); return R; }
  const fanSuma=(q,op,cel)=>fanPas(q,op,cel).reduce((s,x)=>s+x.n,0), fanZakaz=(p,co)=>FAN_PAS.n>0&&fanPas(P[1-p.i],"zakaz").some(x=>x.co===co||x.co==="play_item_tool"&&co==="play_item");
  function fanOdwet(p,o,d,f){ if(!FAN_PAS.n||!f||!d.c.pas||wtOff(d)) return; for(const x of d.c.pas){ if(x.op!=="kolce"&&x.op!=="stan"||!(x.war||[]).every(w=>fanWar(d,o,w))) continue; if(x.op==="kolce"){ f.dmg+=10*x.n; lg&&lg(`… ${nm(d.c)}: ${x.n} znaczniki obrażeń na ${nm(f.c)}.`); } else if(!rocky(f)){ applyCond(f,[x.stan]); lg&&lg(`… ${nm(d.c)}: ${nm(f.c)} dostaje stan specjalny.`); } } }
  function fanMiedzy(){ if(!FAN_PAS.n) return; for(const q of P) for(const g of all(q)){ const n=g.dmg>0?fanSuma(q,"leczy",g):0; if(n){ const h=Math.min(n,g.dmg); g.dmg-=h; lg&&lg(`… ${nm(g.c)} leczy ${h} obrażeń między turami.`); } } }
  function rabOn(q){ return !!q&&all(q).some(g=>/Prevent all damage from and effects of attacks from your opponent's Pokémon done to your Benched Pokémon/i.test(g.c._sup||"")&&!wtOff(g)); }
/* @if fix_fossil */
/* @if fix_fossil2 */
/* @if cf11 */
  function bubbly0(f){ return !!f&&isFos(f.c)&&fosX(f.c).sc||!!f&&!!f.att&&(f.c.t||[]).includes("Water")&&f.att.some(x=>x&&/this card is attached to recovers from all Special Conditions and can't be affected by any Special Conditions/i.test(x.e||"")); }
/* @else */
  function bubbly(f){ return !!f&&isFos(f.c)&&fosX(f.c).sc||!!f&&!!f.att&&(f.c.t||[]).includes("Water")&&f.att.some(x=>x&&/this card is attached to recovers from all Special Conditions and can't be affected by any Special Conditions/i.test(x.e||"")); }
/* @endif */
/* @else */
  function bubbly(f){ return !!f&&isFos(f.c)||!!f&&!!f.att&&(f.c.t||[]).includes("Water")&&f.att.some(x=>x&&/this card is attached to recovers from all Special Conditions and can't be affected by any Special Conditions/i.test(x.e||"")); }
/* @endif */
/* @else */
/* @if cf11 */
  function bubbly0(f){ return !!f&&!!f.att&&(f.c.t||[]).includes("Water")&&f.att.some(x=>x&&/this card is attached to recovers from all Special Conditions and can't be affected by any Special Conditions/i.test(x.e||"")); }
/* @else */
  function bubbly(f){ return !!f&&!!f.att&&(f.c.t||[]).includes("Water")&&f.att.some(x=>x&&/this card is attached to recovers from all Special Conditions and can't be affected by any Special Conditions/i.test(x.e||"")); }
/* @endif */
/* @endif */
  function ruleBox(c){ return !!(c.ex||c.mega||c.tera||/ (V|VMAX|VSTAR|GX|EX)$|^Radiant /.test(c.n)); }
  function abLock(f){ if(!f||!P||!P.length||!P.some(q=>q&&q.act&&/^(Flutter Mane|Iron Thorns ex)$/.test(q.act.c.n))) return false; const me=P.find(q=>q.act===f||q.bench.includes(f)); if(!me) return false; const op=P[1-me.i], A=op&&op.act;
    if(A&&f===me.act&&A.c.n==="Flutter Mane"&&/your opponent's Active Pokémon has no Abilities, except for Midnight Fluttering/i.test(A.c._sup||"")) return true;
    if(ruleBox(f.c)&&!/^Iron |Miraidon/.test(f.c.n)&&P.some(q=>q.act&&/Pokémon with a Rule Box in play[^.]*? have no Abilities, except for Future Pokémon/i.test(q.act.c._sup||""))) return true;
    return false; }
  function frosFx(){ const n=P.reduce((k,q)=>k+all(q).filter(g=>/During Pokémon Checkup, put 1 damage counter on each Pokémon that has an Ability[^.]*?, except any Froslass/i.test(g.c._sup||"")&&!wtOff(g)).length,0); if(!n) return;
    const hit=[]; for(const q of P) for(const g of all(q)) if(!/^Froslass/.test(g.c.n)&&(g.c.ab||[]).length){ g.dmg+=10*n; hit.push(nm(g.c)); }
    if(hit.length) lg&&lg(`Freezing Shroud: ${n*10} obrażeń dla ${hit.join(", ")}.`);
    for(const q of P) for(const g of q.bench.slice()) if(g.dmg>=hpOf(g)&&!OVER) ko(P[1-q.i],q,g); }
  function eShufDo(p,f){ const es=eCards(f); if(!es.length) return; for(const e of es){ f.att.splice(f.att.indexOf(e),1); p.deck.push(e); } f.e=f.att.flatMap(x=>provOn(x,f.c)); shuffleArr(p.deck,r); lg&&lg(`… ${nm(f.c)} tasuje ${es.length} Energii do talii.`); }
  const ladyL=(p,S)=>all(p).filter(g=>!S.ladyT||(g.c.t||[]).includes(S.ladyT)); /* seria 41 */
/* @if !cf11 */
  function ladyDo(p,g,n,nc){ const h=hLock(p,g)?0:Math.min(hx(n),g.dmg); g.dmg-=h; if(!nc) clearSt(g); lg&&lg(`… ${nm(g.c)} leczy ${h} obrażeń${nc?"":" i traci stany specjalne"}.`); }
/* @else */
  function ladyDo(p,g,n,nc){ const h=hLock(p,g)?0:Math.min(hx(n),g.dmg); g.dmg-=h; if(h>0) g.healT=T; if(!nc) clearSt(g); lg&&lg(`… ${nm(g.c)} leczy ${h} obrażeń${nc?"":" i traci stany specjalne"}.`); }
/* @endif */
  function hasselDo(p,sel){ for(const c of sel){ p.deck.splice(p.deck.lastIndexOf(c),1); p.hand.push(c); } shuffleArr(p.deck,r); lg&&lg(`… bierze na rękę ${sel.length} ${sel.length===1?"kartę":"karty"}${p.i===H&&sel.length?": "+sel.map(nm).join(", "):""}.`); }
  function janTg(p){ return all(p).filter(g=>(g.c.t||[]).includes("Darkness")); }
  function janineDo(p,L){ let act=false; for(const g of L){ const e=p.deck.find(x=>x&&x.basicE&&x._etype==="Darkness"); if(!e) break; p.deck.splice(p.deck.indexOf(e),1); g.att.push(e); g.e=g.att.flatMap(x=>provOn(x,g.c)); if(g===p.act) act=true; lg&&lg(`… ${nm(e)} do ${nm(g.c)}.`); }
    shuffleArr(p.deck,r); if(act&&p.act){ applyCond(p.act,["poison"]); lg&&lg(`… ${nm(p.act.c)} jest zatruty.`); } }
  function stadIs(n){ return !!(STAD&&STAD.c.n===n); }
  /* Stadiony bossów (data/boss-cards.json): bs={t:typ, wiecej|mniej|wycofanie:n}. Działają na obu graczy */
  function stadB(){ return STAD&&STAD.c.bs||null; }
  /* Legendary Stadiums: dwie RÓŻNE połówki (lewa+prawa) z ręki naraz = 1 Stadion; _h = 0/1 (który druk), brak _h = nieznana (pasuje do każdej) */
  function lgIs(c){ return lgHalfCard(c); }
  function lgPair(x,c){ return !!x&&x!==c&&x.n===c.n&&(x._h==null||c._h==null||x._h!==c._h); }
  function lgOk(p,c){ return !lgIs(c)||p.hand.some(x=>lgPair(x,c)); }
  function stadOut(s){ s.p.discard.push(s.c); if(s.c2) s.p.discard.push(s.c2); }
  function stadSet(p,c){ let c2=null; if(lgIs(c)){ const j=p.hand.findIndex(x=>lgPair(x,c)); if(j>=0) c2=p.hand.splice(j,1)[0]; } STAD={c,p,c2}; if(c2&&lg) lg(`… obie połówki ${nm(c)} (lewa i prawa) zagrane jako jeden Stadion.`); }
  function hx(n){ return STAD&&STAD.c.n==="Legendary Trench"?n*2:n; } /* Legendary Trench: leczenie ×2 */
/* @if fix_fossil */
  function stadImpl(n){ return /^(Lively Stadium|Battle Cage|Area Zero Underdepths|Forest of Vitality|Prism Tower|Dizzying Valley|Team Rocket's Watchtower|Gravity Mountain|Jamming Tower|Academy at Night|N's Castle|Festival Grounds|Legendary Pyroduct|Legendary Summit|Legendary Trench|Team Rocket's Factory|Grand Tree|Mystery Garden|Lumiose City|Postwick|Full Metal Lab|Fossil Quarry)$/.test(n); }
/* @else */
  function stadImpl(n){ return /^(Lively Stadium|Battle Cage|Area Zero Underdepths|Forest of Vitality|Prism Tower|Dizzying Valley|Team Rocket's Watchtower|Gravity Mountain|Jamming Tower|Academy at Night|N's Castle|Festival Grounds|Legendary Pyroduct|Legendary Summit|Legendary Trench|Team Rocket's Factory|Grand Tree|Mystery Garden|Lumiose City|Postwick|Full Metal Lab)$/.test(n); }
/* @endif */
  function stickyB(f){ if(!f||!f.c||f.c.stage!=="Stage 2"||!P||!P.length||!P.some(q=>q&&q.bench.includes(f))) return false; return P.some(q=>q&&q.bench.some(g=>g&&g!==f&&(g.c.ab||[]).some(z=>/^As long as this Pokémon is on your Bench, Benched Stage 2 Pokémon \(both yours and your opponent's\) have no Abilities/i.test(z.e||"")))); } /* seria 109: Sticky Bind */
  function wtOff(f){ return abLock(f)||stickyB(f)||stadIs("Team Rocket's Watchtower")&&(f.c.t||[]).includes("Colorless")||stadIs("Legendary Pyroduct")&&!!f.c.stage&&f.c.stage!=="Basic"; }
  function fgOn(f){ return !!(f&&f.e&&f.e.length&&stadIs("Festival Grounds")); }
  function damp(){ return P.some(q=>all(q).some(g=>!wtOff(g)&&(g.c.ab||[]).some(x=>/lose any Ability that requires the Pokémon using it to Knock Out itself/i.test(x.e||"")))); }
  function cage0(){ return stadIs("Battle Cage"); }
/* @if fix_karty2 */
  function rocky0(d){ return !!d&&((d.shield&&d.shield.fxo&&d.shield.T===T)||(d.owner&&d.owner.act!==d&&rabOn(d.owner))||(d.owner&&d.owner.act!==d&&/As long as this Pokémon is on your Bench, prevent all damage from and effects of attacks/i.test(d.c._sup||""))||((d.c.t||[]).includes("Fighting")&&d.att.some(x=>x&&x.n==="Rocky Fighting Energy"))||d.att.some(x=>x&&x.n==="Mist Energy")||/Prevent all effects of your opponent's Pokémon's attacks and Abilities done to this Pokémon/i.test(d.c._sup||"")||(/Prevent all effects of attacks used by your opponent's Pokémon done to this Pokémon/i.test(d.c._sup||"")&&!wtOff(d))||trVeil(d)); }
/* @else */
  function rocky0(d){ return !!d&&((d.owner&&d.owner.act!==d&&rabOn(d.owner))||(d.owner&&d.owner.act!==d&&/As long as this Pokémon is on your Bench, prevent all damage from and effects of attacks/i.test(d.c._sup||""))||((d.c.t||[]).includes("Fighting")&&d.att.some(x=>x&&x.n==="Rocky Fighting Energy"))||d.att.some(x=>x&&x.n==="Mist Energy")||/Prevent all effects of your opponent's Pokémon's attacks and Abilities done to this Pokémon/i.test(d.c._sup||"")||(/Prevent all effects of attacks used by your opponent's Pokémon done to this Pokémon/i.test(d.c._sup||"")&&!wtOff(d))||trVeil(d)); }
/* @endif */
  function trVeil(d){ const q=d.owner||P.find(x=>all(x).includes(d)); return !!q&&d.c.stage==="Basic"&&/^Team Rocket's /.test(d.c.n)&&all(q).some(g=>/Prevent all effects of attacks used by your opponent's Pokémon done to your Basic Team Rocket's Pokémon/i.test(g.c._sup||"")&&!wtOff(g)); } // seria 20: Repelling Veil
  function isTR(g){ return !!g&&/^Team Rocket's /.test(g.c.n); }
/* @if !cf11 */
  function juiceDo(p,f,g,J,who){ const k=Math.min(g.dmg,hx(J.n)); g.dmg-=k; lg&&lg(`${who}: ${((f.c.ab||[])[0]||{}).n||"Zdolność"} – leczy ${k} obrażeń ${nm(g.c)}.`); } /* seria 67 */
/* @else */
  function juiceDo(p,f,g,J,who){ const k=Math.min(g.dmg,hx(J.n)); g.dmg-=k; if(k>0) g.healT=T; lg&&lg(`${who}: ${((f.c.ab||[])[0]||{}).n||"Zdolność"} – leczy ${k} obrażeń ${nm(g.c)}.`); } /* seria 67 */
/* @endif */
function lustFx(p,b){ if(!b||cur!==p.i||b.c.n!=="Mega Latias ex"||p.lustT===T) return; const L=p.bench.concat([p.act]).find(g=>g&&g.c.n==="Latios"&&!wtOff(g)&&(g.c.ab||[]).some(z=>/^Once during your turn, when your Mega Latias ex moves from your Bench to the Active Spot/i.test(z.e||""))); if(!L) return; /* seria 80 */
  const E=[]; for(const g of p.bench) for(const e of g.att) if(e&&e.c==="E") E.push({g,c:e}); if(!E.length) return; p.lustT=T; lg&&lg(`… ${nm(L.c)}: Lustrous Assist.`);
  const go=X=>{ for(const x of X) moveE(x.g,b,x.c); }; if(p.i===H) return pick(`Lustrous Assist: które Energie z Ławki przenieść na ${nm(b.c)}?`,E,0,E.length,go); go(E); }
function vibr(f){ if(!P||!P.length) return 0; const me=P.find(q=>q&&(q.act===f||q.bench.includes(f))); if(!me) return 0; return [me.act,...me.bench].some(g=>g&&(g.c._vd??=(g.c.ab||[]).some(z=>/^All of your Pokémon in play get \+40 HP\. The effect of Vibrant Dance doesn't stack/i.test(z.e||"")))&&!wtOff(g))?40:0; } /* seria 110 */
function hpAb(f){ const A=(f.c.ab||[]).map(z=>z.e||"").join(" "); if(!/This Pokémon gets \+\d+ HP for each/.test(A)||wtOff(f)) return 0; let x=0, m; /* seria 85 */
  if((m=A.match(/This Pokémon gets \+(\d+) HP for each \{([A-Z])\} Energy attached to it/i))) x+=m[1]*(f.e||[]).filter(e=>e===SYMT[m[2]]).length;
  if((m=A.match(/This Pokémon gets \+(\d+) HP for each Prize card your opponent has taken/i))){ const q=P.find(p=>p&&(p.act===f||p.bench.includes(f))); if(q) x+=m[1]*Math.max(0,6-P[1-q.i].prizes.length); }
  return x; }
function proseFx(p,b){ lustFx(p,b); const o=P[1-p.i]; if(!b||cur!==p.i||!o||!o.act||wtOff(o.act)||!(o.act.c.ab||[]).some(z=>/^As long as this Pokémon is in the Active Spot, whenever your opponent's Active Pokémon moves to the Bench during their turn, their new Active Pokémon is now Confused/i.test(z.e||""))) return; applyCond(b,["confused"]); lg&&lg(`… ${nm(o.act.c)}: Swirling Prose – ${nm(b.c)} jest Zdezorientowany.`); } /* seria 79 */
function swapAct(p,b,who){ p.bench.splice(p.bench.indexOf(b),1); clearSt(p.act); lsEnd(p.act); (lsEnd(p.act),p.bench.push(p.act)); p.act=b; lg&&lg(`… ${who||esc(p.name)}: Aktywny teraz ${nm(b.c)}.`); proseFx(p,b); }
  function gustIn(p,o,d){ o.bench.splice(o.bench.indexOf(d),1); (lsEnd(o.act),o.bench.push(o.act)); o.act=d; lg&&lg(`… wyciąga ${nm(d.c)} na Aktywnego rywala.`); }
  function biaTg(p,n){ return all(p).filter(g=>g.dmg>0&&hpOf(g)-g.dmg<=n&&!hLock(p,g)); }
/* @if !cf11 */
  function biaDo(g){ lg&&lg(`… ${nm(g.c)} leczy wszystkie obrażenia (${g.dmg}).`); g.dmg=0; }
/* @else */
  function biaDo(g){ lg&&lg(`… ${nm(g.c)} leczy wszystkie obrażenia (${g.dmg}).`); if(g.dmg>0) g.healT=T; g.dmg=0; }
/* @endif */
  function boostEv(p,f){ const oA=P[1-p.i]&&P[1-p.i].act; if(f.ev!==T&&!wtOff(f)&&oA&&oA.c.ex&&(f.c.ab||[]).some(a=>/^If your opponent's Active Pokémon is a Pokémon ex, this Pokémon can evolve during your first turn or the turn you play it/i.test(a.e||""))) return true; /* seria 68: Fighting Roar */ return f===p.act&&f.ev!==T&&!wtOff(f)&&(f.c.ab||[]).some(a=>/^As long as this Pokémon is in the Active Spot, it can evolve during your first turn or the turn you play it/i.test(a.e||"")); } /* seria 64 */
function rDNA(f,c){ return !!(c&&c.ex&&c.ev==="Eevee"&&!wtOff(f)&&(f.c.ab||[]).some(a=>/^This Pokémon can evolve into any Pokémon ex that evolves from Eevee/i.test(a.e||""))); } /* seria 64 */
function fov(c,f){ return stadIs("Forest of Vitality")&&(c.t||[]).includes("Grass")&&(f.c.t||[]).includes("Grass"); }
  function evoClr(f){ const k=stadIs("Dizzying Valley")&&stOf(f).sp==="confused"; clearSt(f); if(k) f.st.sp="confused"; }
  // Fairy Zone (Lillie's Clefairy ex): Słabość Pokémonów {N} rywala to {P}
  function wkOf(d,p){ if(d.noWkT===T) return []; if(d.wkSet&&T<=d.wkSet.T) return [d.wkSet.t]; /* seria 122 */ /* seria 45 */ const W=(d.c.w||[]).map(w=>w.type); return p&&(d.c.t||[]).includes("Dragon")&&all(p).some(g=>/The Weakness of each of your opponent's \{N\} Pokémon in play is now \{P\}/i.test(g.c._sup||""))?["Psychic"]:W; }
  // Ławka chroniona przed obrażeniami z ataków: Tera, Flower Curtain (Shaymin) dla Pokémonów bez Rule Box
  function aceLock0(p){ return all(P[1-p.i]).some(g=>g.tool&&/your opponent can't play any ACE SPEC cards from their hand/i.test(g.c._sup||"")); }
  function needInOk(p,S){ if(S&&S.needPl&&!(p.sup===T&&p.supN===S.needPl)) return false; /* seria 121 */ if(S&&S.needMega&&!all(p).some(g=>/^Mega .* ex$/.test(g.c.n))) return false; /* seria 111 */ return !S||!S.needIn||S.needIn.every(n=>all(p).some(g=>g.c.n===n||g.c.n.startsWith(n+" "))); }
  function hLock(q,g){ return !!g&&g===q.act&&all(P[1-q.i]).some(x=>/Your opponent's Active Pokémon can't be healed/i.test(x.c._sup||"")); }
  function benchSafe0(o,d){ if(FAN_PAS.n&&d!==o.act&&fanPas(o,"lawka").length) return true; return !!d.c.tera||(d!==o.act&&rabOn(o))||(d!==o.act&&/As long as this Pokémon is on your Bench, prevent all damage from and effects of attacks/i.test(d.c._sup||""))||(!(d.c.ex||d.c.mega)&&all(o).some(g=>/Prevent all damage done to your Benched Pokémon that don't have a Rule Box by attacks/i.test(g.c._sup||""))); }
  function benchMax(p){ return stadIs("Area Zero Underdepths")&&all(p).some(g=>g.c.tera)?8:5; }
  function benchDrop(p,g){ p.bench.splice(p.bench.indexOf(g),1); p.discard.push(g.c,...(g.under||[]),...g.att); if(g.tool) p.discard.push(g.tool); lg&&lg(`${esc(p.name)}: ${nm(g.c)} z Ławki na kupkę odrzuconych (limit Ławki: ${benchMax(p)}).`); }
  function benchTrim(p){ /* zgł. Area Zero: człowiek wybiera sam (okno wyboru, dokładnie tyle kart, ile ponad limit); bot i inne przypadki – automat */
    if(H!=null&&p.i===H&&p.bench.length>benchMax(p)){ if(PEND&&PEND.trim) return; if(!PEND){ const n=p.bench.length-benchMax(p);
      pick(`Ławka ponad limit (${benchMax(p)}) – odrzuć ${n} ${n===1?"Pokémona":"Pokémony"}`,p.bench.map(f=>({f,c:f.c})),n,n,sel=>{ for(const o of sel){ if(p.bench.includes(o.f)) benchDrop(p,o.f); } benchTrim(p); }); PEND.trim=true; return; } }
    while(p.bench.length>benchMax(p)){ benchDrop(p,p.bench.slice().sort((a,b)=>potential(a)-potential(b))[0]); } }
  function digDo(p,D,hum){ const es=p.deck.filter(x=>x&&x.basicE&&x._etype===D.type); if(!es.length) return;
    const fin=sel=>{ for(const e of sel){ p.deck.splice(p.deck.indexOf(e),1); p.discard.push(e); } shuffleArr(p.deck,r); lg&&lg(`… Dig Dig Dig: Energie z talii na kupkę odrzuconych: ${sel.length}.`); };
    if(hum) return pick(`Dig Dig Dig: które Energie odrzucić z talii? (do ${D.n})`,es.map(c=>({c})),0,Math.min(D.n,es.length),sel=>fin(sel.map(x=>x.c)));
    fin(es.slice(0,D.n)); }
  function stadBoss(p,o){ if(p.hand.some(c=>c&&c.bs)) playStadium(p,o); } /* boss kładzie swój Stadion, zanim Trenerzy potasują mu rękę */
  function playStadium(p,o){ if(hk(p)||p.noStad===T||mbody(p)||p.stad===T||STAD&&STAD.p===p) return; const ok=c=>c.n==="Area Zero Underdepths"?all(p).some(g=>g.c.tera):c.n==="Forest of Vitality"?all(p).some(g=>(g.c.t||[]).includes("Grass")):c.n==="Team Rocket's Watchtower"?(()=>{ const cw=q=>all(q).filter(g=>(g.c.t||[]).includes("Colorless")&&g.c.ab&&g.c.ab.length).length; return cw(o)>0&&cw(p)===0; })():c.n==="Jamming Tower"?all(o).filter(g=>g.tool).length>all(p).filter(g=>g.tool).length:c.n==="Gravity Mountain"?(()=>{ const s2=q=>all(q).filter(g=>g.c.stage==="Stage 2").length; return s2(o)>s2(p); })():c.n==="Legendary Pyroduct"?(()=>{ const ea=q=>all(q).filter(g=>g.c.stage&&g.c.stage!=="Basic"&&g.c.ab&&g.c.ab.length).length; return ea(o)>ea(p); })():true;
    const mz=c=>c&&c.sub==="Stadium"&&!(STAD&&STAD.c.n===c.n)&&lgOk(p,c)&&ok(c), c=p.hand.find(c=>mz(c)&&c.bs)||p.hand.find(mz); if(!c) return;
    p.hand.splice(p.hand.indexOf(c),1); p.stad=T; if(STAD) stadOut(STAD); stadSet(p,c); lg&&lg(`${esc(p.name)}: Stadion ${nm(c)}.`); for(const q of P) benchTrim(q); }
  function xerDo(p,o,n){ const h=o.hand.filter(Boolean); if(h.length<=n){ lg&&lg(`… rywal ma ${h.length} kart w ręce – nic nie odrzuca.`); return; }
    const sc=c=>c.c==="P"?3:c.sub==="Supporter"?2:c.c==="E"?0:1, ks=new Set(h.map((c,i)=>i).sort((a,b)=>sc(h[b])-sc(h[a])).slice(0,n)), keep=h.filter((c,i)=>ks.has(i)), ds=h.filter((c,i)=>!ks.has(i));
    o.hand.length=0; o.hand.push(...keep); o.discard.push(...ds); lg&&lg(`… ${o.i===H?"Odrzucasz":esc(o.name)+" odrzuca"} z ręki: ${ds.map(nm).join(", ")}.`); }
  function ustOk(p,U){ return p.koT===T-1&&(!U.tr||p.koNT===T-1&&(p.koN||[]).some(n=>/^Team Rocket's /.test(n))); } // seria 21: Archer
  function ustampDo(p,o,U){ for(const q of [p,o]){ q.deck.push(...q.hand.filter(Boolean)); q.hand.splice(0); shuffleArr(q.deck,r); }
    for(const [q,n] of [[p,U.me],[o,U.op]]) for(let i=0;i<n&&q.deck.length;i++) q.hand.push(q.deck.pop());
    lg&&lg(`… obaj gracze tasują rękę do talii; ${esc(p.name)} dobiera ${U.me}, rywal ${U.op}.`); }
  function gnawFx(p,g){ const o=P[1-p.i]; if(!o||!g) return; const k=all(o).filter(x=>!wtOff(x)&&(x.c.ab||[]).some(y=>/^Whenever your opponent attaches an Energy card from their hand to 1 of their Pokémon, put (\d+) damage counters on that Pokémon/i.test(y.e||""))).length; if(!k) return; /* seria 41: Gnawing Curse */
    const n=2*k; g.dmg+=10*n; lg&&lg(`… Gnawing Curse: ${nm(g.c)} dostaje ${n} znaczniki obrażeń.`); if(g.dmg>=hpOf(g)){ ko(o,p,g); checkWin(); if(!OVER&&!p.act&&p.i!==H) promote(p,o); } }
  function gwingDo(p,o,f,n,who){ const H=o.hand.filter(Boolean); o.hand.splice(0); shuffleArr(H,r); o.deck.unshift(...H); lg&&lg(`${who}: ${((f.c.ab||[])[0]||{}).n||"Zdolność"} – rywal kładzie ${H.length} kart z ręki na spód talii.`); if(H.length) drawEff(o,{mode:"add",n}); } /* seria 77 */
  function vbombDo(p,o,c,d){ if(flip(nm(c))){ if(d){ d.dmg+=20; lg&&lg(`… 2 znaczniki obrażeń na ${nm(d.c)}.`); } } else if(p.act){ p.act.dmg+=20; lg&&lg(`… 2 znaczniki obrażeń na Twoim ${nm(p.act.c)}.`); } } /* seria 77 */
  function surgeDo(p,o){ const yes=o.i===H?confirm(`${p.name} gra Lt. Surge's Bargain: czy każdy gracz bierze 1 nagrodę? (Anuluj = rywal dobiera 4 karty)`):o.prizes.length<=p.prizes.length; /* seria 78 */
    lg&&lg(`… ${esc(o.name)} ${yes?"zgadza się – każdy gracz bierze 1 nagrodę.":"odmawia."}`); if(!yes) return false; for(const q of [p,o]) if(q.prizes.length){ q.hand.push(q.prizes.pop()); q.taken++; } return true; }
  function winkFx(p,f){ if(wtOff(f)||!(f.c.ab||[]).some(z=>/^When you play this Pokémon from your hand to evolve 1 of your Pokémon during your turn, you may have your opponent reveal their hand and you put any number of Basic Pokémon/i.test(z.e||""))) return; /* seria 79 */
    const o=P[1-p.i], L=o.hand.filter(c=>c&&c.c==="P"&&c.stage==="Basic"), sp=benchMax(o)-o.bench.length; lg&&lg(`… Inviting Wink: ręka rywala – ${o.hand.filter(Boolean).map(c=>nm(c)).join(", ")||"pusta"}.`); if(!L.length||sp<=0) return;
    const go=X=>{ for(const c of X){ o.hand.splice(o.hand.indexOf(c),1); o.bench.push(put(o,c)); } if(X.length) lg&&lg(`… na Ławkę rywala: ${X.map(c=>nm(c)).join(", ")}.`); };
    if(p.i===H) return pick(`Inviting Wink: które Pokémony Basic rywala położyć na jego Ławce?`,L.map(c=>({c})),0,Math.min(sp,L.length),sel=>go(sel.map(x=>x.c))); go(L.slice(0,sp)); }
  function whirlDo(p,o,b,who){ swapAct(p,b,who); if(!o.act||!o.bench.length) return; const old=o.act; clearSt(old); lsEnd(old); o.act=null; promote(o,p); o.bench.push(old); } /* seria 79 */
  function mblowDo(p,o){ let k=0; for(const d of all(o)){ if(d.tool){ o.discard.push(d.tool); d.tool=null; k++; } const L=d.att.filter(x=>x&&x.c==="E"&&!x.basicE); for(const e of L){ d.att.splice(d.att.indexOf(e),1); o.discard.push(e); k++; } d.e=d.att.flatMap(x=>provOn(x,d.c)); } /* seria 117: Megaton Blower */
    lg&&lg(`… odrzucono ${k} Narzędzi i Energii specjalnych rywala.`);
    if(STAD){ stadOut(STAD); lg&&lg(`… Stadion ${nm(STAD.c)} odrzucony.`); STAD=null; for(const q of P) benchTrim(q); } }
  function memoDo(p,o){ const Hd=o.hand.filter(Boolean), n=Hd.length; if(!n){ lg&&lg("… rywal nie ma kart w ręce."); return; } o.hand.length=0; shuffleArr(Hd,r); o.deck.unshift(...Hd); draw(o,n); lg&&lg(`… ${esc(o.name)}: ${n} kart z ręki pod talię, dobiera ${o.hand.length}.`); } /* seria 117: Meddling Memo */
/* @if !cf11 */
  function healAb(g,n){ if(!g) return; const k=Math.min(hx(n),g.dmg); g.dmg-=k; lg&&lg(`… ${nm(g.c)}: leczenie ${k}.`); } /* seria 120 */
/* @else */
  function healAb(g,n){ if(!g) return; const k=Math.min(hx(n),g.dmg); g.dmg-=k; if(k>0) g.healT=T; lg&&lg(`… ${nm(g.c)}: leczenie ${k}.`); } /* seria 120 */
/* @endif */
  function distF(o,n){ const H2=o.hand.filter(Boolean); for(const c of H2){ o.hand.splice(o.hand.indexOf(c),1); o.deck.push(c); } shuffleArr(o.deck,r); draw(o,n); lg&&lg(`… rywal tasuje rękę (${H2.length}) do talii i dobiera ${n} karty.`); } /* seria 123: Distorted Future */
  function skyHunt(o){ if(!flip("Sky Hunt")) return; const H2=o.hand.filter(Boolean); if(!H2.length) return; const c=H2[Math.floor(r()*H2.length)]; o.hand.splice(o.hand.indexOf(c),1); o.discard.push(c); lg&&lg(`… losowo odrzucona karta z ręki rywala: ${nm(c)}.`); } /* seria 125: Sky Hunt */
  function bbotDo(p,o){ const Hd=o.hand.filter(Boolean); if(!o.prizes.length||!Hd.length){ lg&&lg("… brak nagród lub kart w ręce rywala."); return; } /* seria 80 */
    const k=Math.floor(r()*o.prizes.length), pr=o.prizes[k], h=Hd[Math.floor(r()*Hd.length)], v=x=>x.c==="P"?(x.ex||x.mega?4:x.stage!=="Basic"?3:2):x.c==="T"&&x.sub==="Supporter"?3:x.c==="E"?1:2;
    lg&&lg(`… odkryta nagroda: ${nm(pr)}; losowa karta z ręki: ${nm(h)}.`);
    const yes=p.i===H?confirm(`Bother-Bot: zamienić ${h.n} (ręka rywala) z ${pr.n} (nagroda)?`):v(h)>v(pr); if(!yes) return;
    o.prizes[k]=h; o.hand[o.hand.indexOf(h)]=pr; lg&&lg("… karty zamienione."); }
  function curseDo(p,o,f,d,n,who){ d.dmg+=n; lg&&lg(`${who}: Cursed Blast (${nm(f.c)}) – ${n/10} znaczników obrażeń na ${nm(d.c)}.`);
    ko(o,p,f); if(d.dmg>=hpOf(d)) ko(p,o,d); checkWin(); if(!OVER&&!o.act&&o.i!==H) promote(o,p); }
  const shuriE=(p,S)=>p.hand.find(c=>c&&c.basicE&&c._etype===S.type); // seria 34: Mortal Shuriken
  function shuriDo(p,o,f,d,S,who){ const e=shuriE(p,S); if(!e) return; p.hand.splice(p.hand.indexOf(e),1); p.discard.push(e); d.dmg+=S.n; lg&&lg(`${who}: ${((f.c.ab||[])[0]||{}).n||"Zdolność"} (${nm(f.c)}) – odrzuca ${nm(e)}, ${S.n/10} znaczników obrażeń na ${nm(d.c)}.`);
    if(d.dmg>=hpOf(d)) ko(p,o,d); checkWin(); if(!OVER&&!o.act&&o.i!==H) promote(o,p); }
  function shuriPick(p,o,S){ const L=all(o); if(!L.length) return null; const k=L.filter(d=>d.dmg+S.n>=hpOf(d)).sort((x,y)=>(y.c._prizes||1)-(x.c._prizes||1)||(y===o.act)-(x===o.act))[0]; if(k) return k;
    if(p.hand.filter(c=>c&&c.basicE&&c._etype===S.type).length<2) return null; return o.act||null; }
  function cursePick(p,o,f,n){ if(o.prizes.length<=(f.c._prizes||1)) return null; let b=null,bv=0;
    for(const d of all(o)){ if(d.dmg+n<hpOf(d)) continue; const v=(d.c._prizes||1)*100+potential(d)/10+(d===o.act?5:0); if(v>bv){bv=v;b=d;} } return b; }
/* @if !cf11 */
  function lovelyDo(p,n){ let k=0; for(const g of all(p)) if(g.dmg>0&&!hLock(p,g)){ g.dmg-=Math.min(hx(n),g.dmg); k++; } lg&&lg(`… Lovely Fragrance: ${esc(p.name)} leczy po ${n} obrażeń ${k} ${k===1?"Pokémonowi":"Pokémonom"}.`); }
/* @else */
  function lovelyDo(p,n){ let k=0; for(const g of all(p)) if(g.dmg>0&&!hLock(p,g)){ g.dmg-=Math.min(hx(n),g.dmg); g.healT=T; k++; } lg&&lg(`… Lovely Fragrance: ${esc(p.name)} leczy po ${n} obrażeń ${k} ${k===1?"Pokémonowi":"Pokémonom"}.`); }
/* @endif */
  function dbellDo(p,o){ const L=[p.act,o.act].filter(g=>g&&!(g.c.t||[]).includes("Darkness")); for(const g of L) applyCond(g,["confused"]); lg&&lg(L.length?`… zdezorientowane: ${L.map(g=>nm(g.c)).join(", ")}.`:"… żaden Aktywny Pokémon nie zostaje zdezorientowany."); }
  function adrenaDo(p,o,pl,who){ const {src,tgt,k}=pl; src.dmg-=k; tgt.dmg+=k; lg&&lg(`${who}: przenosi ${k/10} ${k===10?"znacznik":"znaczniki"} obrażeń z ${nm(src.c)} na ${nm(tgt.c)}.`);
    if(tgt.dmg>=hpOf(tgt)){ ko(p,o,tgt); checkWin(); if(!OVER&&!o.act&&o.i!==H) promote(o,p); } }
  function undK(f,n,d){ let k=Math.max(0,Math.min(n,Math.floor((hpOf(f)-f.dmg-10)/10))); if(d){ const need=Math.ceil((hpOf(d)-d.dmg)/20); if(need>0&&need<k) k=need; } return k; } /* seria 91: Undulating Slice */
function healN(p,H0,c){ if(H0.ty&&!(p.act&&(p.act.c.t||[]).includes(H0.ty))) return 0; /* seria 84 */ if(H0.arv&&p.act&&/^Arven's /.test(p.act.c.n)) return H0.arv; /* seria 82 */ return H0.n+(H0.per?H0.per.n*p.discard.filter(x=>x&&x!==c&&x.n===H0.per.nm).length:0); } // seria 22: Tasty Rice Ball
  function lisiaTg(p,o){ const L=o.bench.filter(g=>g.c.stage==="Basic"); if(!L.length||!p.act) return null; const sc=d=>{ const b=bestAtk(p.act,p,o,d); return b?(b.ko?1000+(d.c._prizes||1)*100:0)+b.x:0; }; const d=L.sort((x,y)=>sc(y)-sc(x))[0]; return sc(d)>=1000?d:null; } // seria 27: Lisia's Appeal
  function lisiaDo(o,d){ o.bench.splice(o.bench.indexOf(d),1); (lsEnd(o.act),o.bench.push(o.act)); o.act=d; applyCond(d,["confused"]); lg&&lg(`… ${nm(d.c)} wyciągnięty na Aktywnego i zdezorientowany.`); }
  function ticketDo(p,who){ const k=p.prizes.length; if(!k) return; const L=p.prizes.splice(0,k); shuffleArr(L,r); p.deck.unshift(...L); const N=p.deck.splice(Math.max(0,p.deck.length-k),k); p.prizes.push(...N); lg&&lg(`${who}: ${k} ${k===1?"nagroda idzie":"nagród idzie"} na spód talii, z wierzchu bierze ${N.length} nowych nagród.`); } // seria 22: Redeemable Ticket
  function zinFx(p,g,c){ if(!g||!p.act||g===p.act||!/move an Energy from the Pokémon you moved to your Bench to the new Active Pokémon/i.test((c&&c.e)||"")) return; const L=g.att.filter(x=>x&&x.c==="E"); if(!L.length) return; // seria 26: Zinnia's Trust
    const mv=x=>{ g.att.splice(g.att.indexOf(x),1); p.act.att.push(x); g.e=g.att.flatMap(y=>provOn(y,g.c)); p.act.e=p.act.att.flatMap(y=>provOn(y,p.act.c)); lg&&lg(`… ${nm(x)} przechodzi z ${nm(g.c)} na ${nm(p.act.c)}.`); };
    if(p.i===H&&L.length>1) pickOne("Którą Energię przenieść na nowego Aktywnego?",L.map(x=>({c:x})),s1=>mv(s1.c)); else mv(L[0]); }
  function scrFx(p,g,c){ if(!g||!p.act||g===p.act||!/you may move any amount of Energy from the Pokémon you moved to your Bench to the new Active Pokémon/i.test((c&&(c.e||c._sup))||"")) return; const L=eCards(g); if(!L.length) return; /* seria 49: Scramble Switch */
    const mv=S1=>{ for(const x of S1){ g.att.splice(g.att.indexOf(x),1); p.act.att.push(x); } g.e=g.att.flatMap(y=>provOn(y,g.c)); p.act.e=p.act.att.flatMap(y=>provOn(y,p.act.c)); if(S1.length) lg&&lg(`… ${S1.length} Energii przechodzi z ${nm(g.c)} na ${nm(p.act.c)}.`); };
    if(p.i===H) pick("Scramble Switch: którą Energię przenieść na nowego Aktywnego? (możesz żadnej)",L.map(x=>({c:x})),0,L.length,sel=>mv(sel.map(x=>x.c))); else mv(L); }
/* @if !cf11 */
  function azFx(p,g,c){ zinFx(p,g,c); scrFx(p,g,c); const m=((c&&c._sup)||"").match(/If you moved a Pokémon ex to your Bench in this way, heal (\d+) damage from that Pokémon/i); if(!m||!g||!(g.c.ex||g.c.mega)||!g.dmg||hLock(p,g)) return; const h=Math.min(g.dmg,hx(+m[1])); g.dmg-=h; lg&&lg(`… ${nm(g.c)} leczy ${h} obrażeń.`); } // seria 22: AZ's Tranquility
/* @else */
  function azFx(p,g,c){ zinFx(p,g,c); scrFx(p,g,c); const m=((c&&c._sup)||"").match(/If you moved a Pokémon ex to your Bench in this way, heal (\d+) damage from that Pokémon/i); if(!m||!g||!(g.c.ex||g.c.mega)||!g.dmg||hLock(p,g)) return; const h=Math.min(g.dmg,hx(+m[1])); g.dmg-=h; if(h>0) g.healT=T; lg&&lg(`… ${nm(g.c)} leczy ${h} obrażeń.`); } // seria 22: AZ's Tranquility
/* @endif */
  function ruffV(d){ return (d.tool?1:0)+(d.att.some(x=>x&&x.c==="E"&&!x.basicE)?1:0); }
  function ruffDo(o,d){ if(d.tool){ o.discard.push(d.tool); lg&&lg(`… ${nm(d.tool)} z ${nm(d.c)} trafia na kupkę odrzuconych.`); d.tool=null; } const se=d.att.find(x=>x&&x.c==="E"&&!x.basicE); if(se) discE(o,d,se); } // seria 23: Ruffian
  function trimDo(p,o,n,then){ const one=(q,nx)=>{ const k=q.hand.filter(Boolean).length-n; if(k<=0) return nx(); // seria 27: Hand Trimmer
      if(q.i===H) pick(`Hand Trimmer: odrzuć ${k} ${k===1?"kartę":"karty"} z ręki`,q.hand.filter(Boolean).map(x=>({c:x})),k,k,sel=>{ const od=[], ile=Math.max(0,q.hand.filter(Boolean).length-n); /* limit liczony teraz: bot mógł już zmienić rękę */ for(const s1 of sel){ if(od.length>=ile) break; const j=q.hand.indexOf(s1.c); if(j<0) continue; /* bot zdążył wtasować rękę (np. Judge): tej karty już tu nie ma */ q.hand.splice(j,1); q.discard.push(s1.c); od.push(s1.c); } lg&&od.length&&lg(`… odrzucasz ${od.length}: ${od.map(nm).join(", ")}.`); nx(); });
      else { q.hand=q.hand.filter(Boolean); discardHandCost(q,k,null); lg&&lg(`… ${esc(q.name)} odrzuca ${k} ${k===1?"kartę":"karty"} z ręki.`); nx(); } };
    one(o,()=>one(p,()=>{ then&&then(); })); }
/* @if !cf11 */
  function spotDo(p,g,S,pickE){ const h=hLock(p,g)?0:Math.min(g.dmg,hx(S.n)); g.dmg-=h; lg&&lg(`… ${nm(g.c)} leczy ${h} obrażeń.`); if(!h||!S.discE) return; const E=g.att.filter(x=>x&&x.c==="E"); if(!E.length) return; // seria 33: Super Potion
/* @else */
  function spotDo(p,g,S,pickE){ const h=hLock(p,g)?0:Math.min(g.dmg,hx(S.n)); g.dmg-=h; if(h>0) g.healT=T; lg&&lg(`… ${nm(g.c)} leczy ${h} obrażeń.`); if(!h||!S.discE) return; const E=g.att.filter(x=>x&&x.c==="E"); if(!E.length) return; // seria 33: Super Potion
/* @endif */
    const dz=e=>{ g.att.splice(g.att.indexOf(e),1); g.e=g.att.flatMap(x=>provOn(x,g.c)); p.discard.push(e); lg&&lg(`… odrzucona ${nm(e)} z ${nm(g.c)}.`); };
    if(pickE&&E.length>1) pickOne("Którą Energię odrzucić?",E.map(x=>({c:x})),s1=>dz(s1.c)); else dz(E[0]); }
  function maskDo(p,nk,hum,pre){ const D=p.discard.filter(x=>maskOk(x,nk)), F=all(p).filter(g=>maskOk(g.c,nk)); if(!D.length||!F.length) return;
  const go=(c,f)=>{ const i=p.discard.indexOf(c); if(i<0||!f) return; p.discard.splice(i,1); p.discard.push(f.c); lg&&lg(`… ${nm(f.c)} zamienia się z ${nm(c)} z kupki odrzuconych (Energia, obrażenia i stany zostają).`); f.c=c; };
  if(pre) return go(pre.c,pre.f);
  if(hum) return pick("Ogre's Mask: którego Pokémona z kupki odrzuconych wprowadzić do gry?",D.map(c=>({c})),1,1,s=>{ const c=s[0].c; if(F.length===1) return go(c,F[0]); pick(`Z którym Pokémonem w grze zamienić ${nm(c)}?`,F.map(f=>({f,c:f.c})),1,1,t=>go(c,t[0].f)); });
  go(D[0],F[0]); } /* seria 59: Ogre's Mask */
function devolveDo(p,ty){ const F=all(p).filter(g=>(g.under||[]).length&&(g.c.t||[]).includes(ty)); if(!F.length) return; /* seria 60: Strange Timepiece */
  const go=(f,i)=>{ const st=[...f.under,f.c], up=st.slice(i).reverse(); f.c=st[i-1]; f.under=st.slice(0,i-1); f.ev=T; lsEnd(f); p.hand.push(...up);
    lg&&lg(`… ${up.map(c=>nm(c)).join(", ")} na rękę – teraz ${nm(f.c)}.`); if(f.dmg>=hpOf(f)) ko(P[1-p.i],p,f); };
  pick("Strange Timepiece: którego Pokémona cofnąć?",F.map(f=>({f,c:f.c})),1,1,s=>{ const f=s[0].f, st=[...f.under,f.c]; if(st.length<3) return go(f,st.length-1);
    pick(`Do którego etapu cofnąć ${nm(f.c)}?`,st.slice(0,-1).map((c,i)=>({c,i})),1,1,t=>go(f,t[0].i+1)); }); }
function fluteDo(p,o,n,hum,done){ const top=o.deck.slice(0,n), B=top.filter(c=>c&&c.c==="P"&&c.stage==="Basic"), sp=Math.max(0,benchMax(o)-o.bench.length); /* seria 61: Accompanying Flute, Sableye */
  lg&&lg(`… odkryte z talii rywala: ${top.map(c=>nm(c)).join(", ")||"nic"}.`);
  const go=sel=>{ for(const c of sel.slice(0,sp)){ o.deck.splice(o.deck.indexOf(c),1); o.bench.push(put(o,c)); } shuffleArr(o.deck,r); lg&&lg(sel.length&&sp?`… na Ławkę rywala: ${sel.slice(0,sp).map(c=>nm(c)).join(", ")}.`:"… nikt nie trafia na Ławkę rywala."); done&&done(); };
  if(hum&&B.length&&sp) return pick("Które Podstawowe Pokémony położyć na Ławce rywala?",B.map(c=>({c})),0,Math.min(sp,B.length),s=>go(s.map(x=>x.c)));
  go(hum?[]:B); }
function tomeDo(p){ const D=p.discard.filter(tomeOk), F=all(p).filter(g=>tomeOk(g.c)); if(!D.length||!F.length) return; /* seria 61: Transformation Tome */
  const go=(c,f)=>{ const i=p.discard.indexOf(c); if(i<0||!f) return; p.discard.splice(i,1); p.discard.push(f.c); lg&&lg(`… ${nm(f.c)} zamienia się z ${nm(c)} z kupki odrzuconych (Energia, obrażenia i stany zostają).`); f.c=c; };
  pick("Transformation Tome: którego Podstawowego Pokémona z kupki odrzuconych wprowadzić?",D.map(c=>({c})),1,1,s=>{ const c=s[0].c; if(F.length===1) return go(c,F[0]); pick(`Z którym Pokémonem w grze zamienić ${nm(c)}?`,F.map(f=>({f,c:f.c})),1,1,t=>go(c,t[0].f)); }); }
function haulDo(p,H,hum){ const A=p.discard.filter(x=>haulOk(x,H)&&x.c==="P"), B=p.discard.filter(x=>haulOk(x,H)&&x.c!=="P"); /* seria 64: Great Haul Net */
  const go=sel=>{ for(const x of sel){ p.discard.splice(p.discard.indexOf(x),1); p.deck.push(x); } shuffleArr(p.deck,r); lg&&lg(sel.length?`… wtasowane do talii: ${sel.map(x=>nm(x)).join(", ")}.`:"… nic nie wraca do talii."); };
  if(!hum) return go([...A.slice(0,H.n),...B.slice(0,H.n)]);
  const two=a=>{ if(!B.length) return go(a); pick(`Great Haul Net: które Energie wtasować? (do ${H.n})`,B.map(c=>({c})),0,Math.min(H.n,B.length),s=>go(a.concat(s.map(x=>x.c)))); };
  if(!A.length) return two([]); pick(`Great Haul Net: które Pokémony wtasować? (do ${H.n})`,A.map(c=>({c})),0,Math.min(H.n,A.length),s=>two(s.map(x=>x.c))); }
function ironDo(p,I){ p.ironD={T:T+1,n:I.n,ty:I.ty}; lg&&lg(`… W następnej turze rywala ${I.ty?"Pokémony "+I.ty:"wszystkie twoje Pokémony"} dostają o ${I.n} mniej obrażeń.`); } /* seria 41: Iron Defender */
  function scoopDo(p,g){ const L=[g.c,...(g.under||[]),...g.att.filter(Boolean)]; if(g.tool) L.push(g.tool); p.hand.push(...L); if(g===p.act) p.act=null; else p.bench.splice(p.bench.indexOf(g),1); lg&&lg(`… ${nm(g.c)} wraca na rękę razem z dołączonymi kartami (${L.length} ${plKart(L.length)}).`); } /* seria 45: Scoop Up Cyclone */
  function laserDo(p,o,L){ const d=o.act; if(!d) return; if(rocky(d)){ lg&&lg(`… ${nm(d.c)} jest chroniony przed efektami.`); return; } applyCond(d,L); lg&&lg(`… ${nm(d.c)}: ${L.map(x=>ST_PL[x]).join(", ")}.`); } /* seria 46: Dangerous Laser */
  function xItemPlan(p,o,c){ const S=c._S;
  if(S&&S.haul){ const k=p.discard.filter(x=>haulOk(x,S.haul)).length; return k>=3||k&&p.deck.length<12?()=>haulDo(p,S.haul,false):null; } /* seria 64 */
  if(S&&S.mask){ const A=p.act; if(!A||!o.act||!maskOk(A.c,S.mask)) return null; const v=g=>{ const b=bestAtk(g,p,o); return b?b.x:0; }, v0=v(A); let best=null, bv=v0;
    for(const c of p.discard.filter(x=>maskOk(x,S.mask))){ if(c.n===A.c.n) continue; const x=v(Object.assign({},A,{c})); if(x>bv){ bv=x; best=c; } }
    return best?()=>maskDo(p,S.mask,false,{c:best,f:A}):null; } /* seria 59: bot – lepszy atak Aktywnego */
    if(S.mblow){ let v=0; for(const d of all(o)) v+=(d.tool?1:0)+d.att.filter(x=>x&&x.c==="E"&&!x.basicE).length; if(STAD) v+=STAD.p===o?1:-1; return v>=1?()=>mblowDo(p,o):null; } /* seria 117 */
    if(S.memo){ const n=o.hand.filter(Boolean).length; return n>=6?()=>memoDo(p,o):null; } /* seria 117 */
    if(S.bbot) return o.prizes.length&&o.hand.some(Boolean)?()=>bbotDo(p,o):null; /* seria 80 */
    if(S.vbomb){ const A=all(o).filter(d=>!rocky(d)); if(!A.length||p.act&&p.act.dmg+20>=hpOf(p.act)) return null; const d=A.find(d=>d.dmg+20>=hpOf(d))||A.find(d=>d.dmg+20>=hpOf(d)-60)||o.act||A[0]; return ()=>vbombDo(p,o,c,d); } /* seria 77 */
    if(S.laser){ const d=o.act; if(!d||rocky(d)) return null; const s=stOf(d); if(s.burn&&(s.sp==="confused"||!S.laser.includes("confused"))) return null; return ()=>laserDo(p,o,S.laser); } /* seria 46 */
    if(S.scoop){ const A=p.act; if(!A||!p.bench.length||A.dmg<Math.max(60,hpOf(A)*0.6)||A.dmg>=hpOf(A)) return null; return ()=>{ scoopDo(p,A); promote(p,o); }; } /* seria 45 */
    if(S.ironD){ if(p.ironD&&p.ironD.T===T+1||S.ironD.ty&&!all(p).some(g=>(g.c.t||[]).includes(S.ironD.ty))) return null; return ()=>ironDo(p,S.ironD); }
    if(S.spot){ const g=all(p).filter(g=>g.dmg>=Math.min(S.spot.n,50)&&!hLock(p,g)&&(!S.spot.discE||g.att.filter(x=>x&&x.c==="E").length!==1||g!==p.act)).sort((x,y)=>(y===p.act)-(x===p.act)||y.dmg-x.dmg)[0]; if(!g) return null; return ()=>spotDo(p,g,S.spot,false); }
    if(S.trim){ if(o.hand.filter(Boolean).length-S.trim<2||p.hand.filter(x=>x&&x!==c).length>S.trim) return null; return ()=>trimDo(p,o,S.trim); }
    if(S.ticket){ const w=wanted(p); if(p.deck.length<15||!p.prizes.some(x=>x&&w.includes(x.n))||p.deck.some(x=>x&&w.includes(x.n))) return null; return ()=>ticketDo(p,esc(p.name)); }
    if(S.eswitch){ const f=attacker(p)||p.act; const a=f&&topAtk(f); if(!a) return null; const m=missing(f,a); if(!m.miss.length&&!m.tot) return null;
      for(const g of all(p)){ if(g===f) continue; const a2=g===p.act?null:topAtk(g); const e=eCards(g).find(x=>x.basicE&&(m.miss.includes(x._etype)||m.tot>m.miss.length)); if(e&&(!a2||!payable(g,a2)||g!==p.act)) return ()=>moveE(g,f,e); } return null; }
    if(S.ustamp){ if(!ustOk(p,S.ustamp)||p.hand.filter(Boolean).length>3&&o.hand.filter(Boolean).length<4) return null; return ()=>ustampDo(p,o,S.ustamp); }
    if(S.dbell){ const nd=g=>g&&!(g.c.t||[]).includes("Darkness"); if(!o.act||!nd(o.act)||stOf(o.act).sp==="confused"||nd(p.act)) return null; return ()=>dbellDo(p,o); }
/* @if !cf11 */
    if(S.heal){ const A=p.act; if(!A||eCards(A).length<S.heal.minE||A.dmg<Math.min(S.heal.n,50)&&!(S.heal.cure1&&(stOf(A).sp||stOf(A).poison||stOf(A).burn))||hLock(p,A)) return null; return ()=>{ const h=hLock(p,A)?0:Math.min(A.dmg,hx(healN(p,S.heal,c))); A.dmg-=h; lg&&lg(`… ${nm(A.c)} leczy ${h} obrażeń.`); if(S.heal.cure1){ const s0=stOf(A); if(s0.sp){ s0.sp=null; s0.parT=-1; lg&&lg(`… ${nm(A.c)} pozbywa się stanu specjalnego.`); } else if(s0.poison){ s0.poison=false; lg&&lg(`… ${nm(A.c)} nie jest już zatruty.`); } else if(s0.burn){ s0.burn=false; lg&&lg(`… ${nm(A.c)} nie jest już oparzony.`); } } /* seria 115 */ }; }
/* @else */
    if(S.heal){ const A=p.act; if(!A||eCards(A).length<S.heal.minE||A.dmg<Math.min(S.heal.n,50)&&!(S.heal.cure1&&(stOf(A).sp||stOf(A).poison||stOf(A).burn))||hLock(p,A)) return null; return ()=>{ const h=hLock(p,A)?0:Math.min(A.dmg,hx(healN(p,S.heal,c))); A.dmg-=h; if(h>0) A.healT=T; lg&&lg(`… ${nm(A.c)} leczy ${h} obrażeń.`); if(S.heal.cure1){ const s0=stOf(A); if(s0.sp){ s0.sp=null; s0.parT=-1; lg&&lg(`… ${nm(A.c)} pozbywa się stanu specjalnego.`); } else if(s0.poison){ s0.poison=false; lg&&lg(`… ${nm(A.c)} nie jest już zatruty.`); } else if(s0.burn){ s0.burn=false; lg&&lg(`… ${nm(A.c)} nie jest już oparzony.`); } } /* seria 115 */ }; }
/* @endif */
    if(S.reshuf){ const ok=x=>x&&(S.reshuf.e?x.basicE:x.c==="P"); const L=p.discard.filter(ok); if(L.length<3&&!(p.deck.length<10&&L.length)) return null;
      return ()=>{ const w=wanted(p); const pickd=L.sort((a,b)=>(w.includes(b.n)?1:0)-(w.includes(a.n)?1:0)).slice(0,S.reshuf.n); for(const x of pickd){ p.discard.splice(p.discard.indexOf(x),1); p.deck.push(x); } shuffleArr(p.deck,r); lg&&lg(`… wtasowuje do talii: ${pickd.map(x=>nm(x)).join(", ")}.`); }; }
    if(S.swat){ const es=o.hand.filter(x=>x&&x.c==="E"); if(!es.length) return null; return ()=>{ const e=es.find(x=>!x.basicE)||es[0]; o.hand.splice(o.hand.indexOf(e),1); o.deck.unshift(e); lg&&lg(`… ${nm(e)} z ręki rywala idzie na spód jego talii.`); }; }
    return null; }
  function larryDis(p){ const h=p.hand.splice(0).filter(Boolean); p.discard.push(...h); lg&&lg(`… odrzuca rękę (${h.length} ${plKart(h.length)}).`); } /* seria 44: Larry's Skill */
  function xSupVal(p,o,c){ const S=c._S;
    if(S.healTy){ const k=healTyL(p,S.healTy).reduce((n,g)=>n+Math.min(g.dmg,S.healTy.n),0); return k>=60?3:k>=40?1.5:0; } /* seria 70 */
    if(S.healBoth){ const hs=q=>all(q).reduce((n,g)=>n+Math.min(S.healBoth,g.dmg),0), a=hs(p), b=hs(o); return a>=60&&a>=b+40?3:0; } /* seria 47 */
    if(S.hammer&&S.hammer.ko) return p.koNT===T-1&&[o.act,...o.bench].some(d=>d&&hamE(d,S.hammer))?5:0; /* seria 44 */
    if(S.larry){ const n=p.hand.filter(Boolean).length; return p.deck.length<4?0:n<=2?6.5:n<=4?3.5:0; }
    if(S.bianca){ const g=biaTg(p,S.bianca).sort((x,y)=>y.dmg-x.dmg)[0]; return g?(g===p.act?7:4)+g.dmg/100:0; } // seria 20
    if(S.lady){ const g=ladyL(p,S).filter(g=>!hLock(p,g)).sort((x,y)=>Math.min(y.dmg,S.lady)-Math.min(x.dmg,S.lady))[0]; const h=g?Math.min(g.dmg,S.lady):0, st=p.act&&p.act.st&&(p.act.st.sp||p.act.st.poison||p.act.st.burn); return h>=50?5:h>=30||st?3:0; }
    if(S.hassel) return p.koNT===T-1?6.5:0;
    if(S.janine) return janTg(p).length&&p.deck.some(x=>x&&x.basicE&&x._etype==="Darkness")?4+Math.min(2,janTg(p).length):0;
    if(S.nplan){ const A=p.act, a=A&&topAtk(A); if(!a) return 0; const m=missing(A,a); const n=p.bench.reduce((k,g)=>k+eCards(g).length,0); return m.tot>0&&n?4+Math.min(S.nplan,m.tot)*1.5:0; }
    if(S.wally){ const L=all(p).filter(g=>g.c.mega&&g.c.ex&&g.dmg>0); return L.some(g=>g!==p.act&&g.dmg>=50)?7:L.some(g=>g===p.act&&hpOf(g)-g.dmg<=hpOf(g)*0.35)?5:0; }
    if(S.crispin) return needE(p)&&p.deck.some(x=>x&&x.basicE)?7:0;
    if(S.stadE) return needE(p)?5:0; return 0; }
  function xSupDo(p,o,c){ const S=c._S;
    if(S.healTy){ healTyDo(p,S.healTy); return; } /* seria 70 */
    if(S.healBoth){ healBoth(p,S.healBoth); return; } /* seria 47 */
    if(S.hammer&&S.hammer.ko){ const tg=[o.act,...o.bench].filter(d=>d&&hamE(d,S.hammer)); if(tg.length){ const d=p.W.tgV?hamTg(p,o,tg):tg.includes(o.act)?o.act:tg.slice().sort((x,y)=>y.e.length-x.e.length)[0]; discE(o,d,hamE(d,S.hammer)); } return; } /* seria 44 */
    if(S.larry){ larryDis(p); const tk=fl=>{ const L=p.deck.filter(x=>x&&fl(x)).sort((a,b)=>cVal(p,b)-cVal(p,a)); if(L[0]){ p.deck.splice(p.deck.indexOf(L[0]),1); p.hand.push(L[0]); return L[0]; } };
      const g=[tk(x=>x.c==="P"),tk(x=>x.sub==="Supporter")].filter(Boolean); g.push(...eFetch(p,1)); shuffleArr(p.deck,r); lg&&lg(`… ${esc(p.name)} bierze z talii: ${g.map(nm).join(", ")||"nic"}.`); return; }
    if(S.bianca){ const g=biaTg(p,S.bianca).sort((x,y)=>(y===p.act)-(x===p.act)||y.dmg-x.dmg)[0]; if(g) biaDo(g); return; } // seria 20
    if(S.lady){ const L=ladyL(p,S).filter(g=>!hLock(p,g)); const g=L.sort((x,y)=>(Math.min(y.dmg,S.lady)+(y===p.act&&y.st&&(y.st.sp||y.st.poison)?25:0))-(Math.min(x.dmg,S.lady)+(x===p.act&&x.st&&(x.st.sp||x.st.poison)?25:0)))[0]; if(g) ladyDo(p,g,S.lady,S.ladyNC); return; }
    if(S.hassel){ const top=p.deck.filter(Boolean).slice(-S.hassel.look); hasselDo(p,top.sort((x,y)=>cVal(p,y)-cVal(p,x)).slice(0,S.hassel.k)); return; }
    if(S.janine){ const L=janTg(p).sort((x,y)=>(y===p.act?-1:0)-(x===p.act?-1:0)||potential(y)-potential(x)).slice(0,S.janine); janineDo(p,L); return; }
    if(S.nplan){ const A=p.act; for(let i=0;i<S.nplan;i++){ const a=topAtk(A); const m=a?missing(A,a):{miss:[],tot:0}; if(!m.tot) break; let g=null,e=null; for(const h of p.bench){ e=eCards(h).find(x=>m.miss.includes(x._etype)||(!x.basicE&&provOn(x,A.c).some(u=>m.miss.some(t=>unitFits(u,t))))); if(e){ g=h; break; } } if(!e&&m.tot>m.miss.length) for(const h of p.bench){ e=eCards(h)[0]; if(e){ g=h; break; } } if(!e) break; moveE(g,A,e); } return; }
    if(S.wally){ const L=all(p).filter(g=>g.c.mega&&g.c.ex&&g.dmg>0).sort((a,b)=>(a===p.act)-(b===p.act)||b.dmg-a.dmg); const f=L[0]; if(!f) return; wallyFx(p,f); return; }
    if(S.crispin){ const f=attacker(p)||p.act; const m=f&&topAtk(f)?missing(f,topAtk(f)).miss:[]; let i=p.deck.findIndex(x=>x&&x.basicE&&m.includes(x._etype)); if(i<0) i=p.deck.findIndex(x=>x&&x.basicE); if(i<0) return; const e1=p.deck.splice(i,1)[0];
      const j=p.deck.findIndex(x=>x&&x.basicE&&x._etype!==e1._etype); const e2=j>=0?p.deck.splice(j,1)[0]:null; shuffleArr(p.deck,r);
      if(e2&&f){ f.att.push(e1); f.e=f.att.flatMap(x=>provOn(x,f.c)); p.hand.push(e2); lg&&lg(`… ${nm(e1)} do ${nm(f.c)}, ${nm(e2)} na rękę.`); } else { p.hand.push(e1); lg&&lg(`… ${nm(e1)} na rękę.`); } return; }
    if(S.stadE){ const i=p.deck.findIndex(x=>x&&x.sub==="Stadium"); if(i>=0) p.hand.push(p.deck.splice(i,1)[0]); eFetch(p,1); return; } }
/* @if !cf11 */
  function wallyFx(p,f){ const h=f.dmg; f.dmg=0; const es=eCards(f); f.att=f.att.filter(x=>!(x&&x.c==="E")); f.e=f.att.flatMap(x=>provOn(x,f.c)); p.hand.push(...es); lg&&lg(`… ${nm(f.c)} leczy ${h} obrażeń, ${es.length} Energii wraca na rękę.`); }
/* @else */
  function wallyFx(p,f){ const h=f.dmg; f.dmg=0; if(h>0) f.healT=T; const es=eCards(f); f.att=f.att.filter(x=>!(x&&x.c==="E")); f.e=f.att.flatMap(x=>provOn(x,f.c)); p.hand.push(...es); lg&&lg(`… ${nm(f.c)} leczy ${h} obrażeń, ${es.length} Energii wraca na rękę.`); }
/* @endif */
  /* Trener z kreatora z 2 efektami. Człowiek: części jedna po drugiej, druga czeka na wybory pierwszej (afterHuman). Bot: każdą część zagrywa swoją zwykłą drogą. */
  function czGraj(p,o,c){ p.discard.push(c); if(c.sub==="Supporter") p.sup=T; p.supN=c.n; lg&&lg(`Ty: zagrywasz ${nm(c)}.`); p.czQ=c.cz.slice(); }
  function czBot(p,o,c,graj){ const i=p.hand.indexOf(c), la=p.LA, s0=p.sup; let n=0; if(i<0) return false; p.hand.splice(i,1); p.discard.push(c); p.LA=null;
    for(const s of c.cz){ p.hand.push(s); p.czF=s; p.sup=0; try{ graj(); } finally { p.czF=null; } const h=p.hand.indexOf(s); if(h>=0) p.hand.splice(h,1); else n++; const d=p.discard.indexOf(s); if(d>=0) p.discard.splice(d,1); }
    p.LA=la; if(n){ for(const s of c.cz) if(s._S&&s._S.buff) addBuff(p,s._S.buff); p.sup=c.sub==="Supporter"?T:s0; p.supN=c.n; } else { p.sup=s0; const d=p.discard.indexOf(c); if(d>=0) p.discard.splice(d,1); p.hand.push(c); } return n>0; }
  function humanTrainer(p,o,c){ const S=c._S||{}; if(!c.czI){ p.discard.push(c); if(S.amarys){ p.amaT=T; p.amaN=S.amarys; } /* seria 113 */ if(c.sub==="Supporter"){ p.sup=T; if(/^Team Rocket's/.test(c.n)) p.trT=T; } p.supN=c.n; if(/^Xerosic/.test(c.n)) p.xer=T; lg&&lg(`Ty: zagrywasz ${nm(c)}.`); }
/* @if cf11 */
    if(fxTrainer(p,o,c,0)) return; /* 4C */ if(CF41.id(c)){ cf41Run({p,o,c,hum:true,costSkip:false,kind:"trainer",name:nm(c)},{k:CF41.id(c),i:0},()=>{}); return; } /* 41 */
/* @else */
    if(fxTrainer(p,o,c,0)) return; /* 4C */
/* @endif */
    if(S.giov){ pickOne("Giovanni: którego Pokémona Team Rocket's wstawić na Aktywnego?",p.bench.filter(isTR).map(f=>({f,c:f.c})),s1=>{ swapAct(p,s1.f,"Ty"); if(o.bench.length) pickOne("Którego Pokémona rywala wyciągnąć na Aktywnego?",o.bench.map(f=>({f,c:f.c})),s2=>gustIn(p,o,s2.f)); }); return; } // seria 20
    if(S.draw&&S.draw.surf){ pickOne("Surfer: kto ma wejść na Aktywnego?",p.bench.map(f=>({f,c:f.c})),s1=>{ swapAct(p,s1.f,"Ty"); const k=drawEff(p,S.draw); lg&&lg(`… dobierasz ${k} ${plKart(k)}.`); }); return; }
    if(S.bianca){ pickOne("Bianca's Devotion: którego Pokémona wyleczyć?",biaTg(p,S.bianca).map(f=>({f,c:f.c})),s1=>biaDo(s1.f)); return; }
    const deckPick=(flt,n,title,dest,then)=>{ if(dest==="bench") n=Math.max(0,Math.min(n,benchMax(p)-p.bench.length)); const opts=p.deck.filter(x=>x&&flt(x)).map(x=>({c:x})); /* zgł. 161412 */ if(!opts.length){ lg&&lg("W talii nie ma pasujących kart."); shuffleArr(p.deck,r); if(then) then(); return; }
      opts.sort((a,b)=>a.c.n.localeCompare(b.c.n)); pick(title,opts,0,Math.min(n,opts.length),sel=>{ const top=[]; for(const s of sel){ p.deck.splice(p.deck.indexOf(s.c),1); if(dest==="top") top.push(s.c); else if(dest==="bench"&&isBasic(s.c)&&p.bench.length<benchMax(p)) p.bench.push(put(p,s.c)); else p.hand.push(s.c); } shuffleArr(p.deck,r); if(top.length) p.deck.push(...top.reverse()); lg&&lg(!sel.length?"Nic nie bierzesz.":dest==="top"?`Kładziesz na wierzch talii: ${sel.map(s=>nm(s.c)).join(", ")} (pierwsza na samej górze).`:`Bierzesz: ${sel.map(s=>nm(s.c)).join(", ")}.`); if(then) then(); }); };
    const pOk=s=>x=>x.c==="P"&&(!s.basic||x.stage==="Basic")&&(!s.evo||x.stage!=="Basic")&&(!s.st||x.stage===s.st)&&(!s.hp||(x.hp||999)<=s.hp)&&(!s.owner||x.n.startsWith(s.owner+" "))&&(!s.type||(x.t||[]).includes(s.type))&&!(s.noRB&&(x.ex||x.mega))&&(!s.tera||x.tera)&&(!s.mega||x.mega)&&(!s.exOnly||x.ex);
    if(c._roles&&c._roles.includes("gust")&&o.bench.length&&/^Flip a coin\. If heads, switch in/i.test(c.e||"")&&!flip(nm(c))){ lg&&lg("… reszka – nic się nie dzieje."); return; } // seria 21: Pokémon Catcher
    if(c._roles&&c._roles.includes("gust")&&o.bench.length){ pick("Którego Pokémona rywala wyciągnąć na Aktywnego?",o.bench.map(f=>({f,c:f.c})),1,1,sel=>{ const d=sel[0].f; o.bench.splice(o.bench.indexOf(d),1); (lsEnd(o.act),o.bench.push(o.act)); o.act=d; lg&&lg(`Wyciągasz ${nm(d.c)}.`); if(/If you do, switch your Active Pokémon with 1 of your Benched/i.test(c.e||"")&&p.bench.length) pick("Kto ma wejść na Twojego Aktywnego?",p.bench.map(f=>({f,c:f.c})),1,1,s2=>{ const b=s2[0].f; p.bench.splice(p.bench.indexOf(b),1); clearSt(p.act); lsEnd(p.act); (lsEnd(p.act),p.bench.push(p.act)); p.act=b; lg&&lg(`Twój Aktywny teraz ${nm(b.c)}.`); }); }); return; }
    if(c._roles&&c._roles.includes("switch")&&p.bench.length){ pick("Kto ma wejść na Aktywnego?",p.bench.map(f=>({f,c:f.c})),1,1,sel=>{ const b=sel[0].f, old=p.act; p.bench.splice(p.bench.indexOf(b),1); clearSt(p.act); lsEnd(p.act); (lsEnd(p.act),p.bench.push(p.act)); p.act=b; azFx(p,old,c); }); return; }
    if(S.dbell){ dbellDo(p,o); return; }
    if(S.ticket){ ticketDo(p,"Ty"); return; }
    if(S.trim){ trimDo(p,o,S.trim); return; } // seria 27
    if(S.scoop){ pickOne(`${c.n}: którego Pokémona wziąć na rękę?`,all(p).map(f=>({f,c:f.c})),s1=>{ scoopDo(p,s1.f); benchChecks(); }); return; } /* seria 45 */
    if(S.vbomb){ const o=P[1-p.i]; if(flip(nm(c))){ const A=all(o).filter(d=>!rocky(d)); if(A.length) pickOne(`${c.n}: na którego Pokémona rywala 2 znaczniki?`,A.map(d=>({f:d,c:d.c})),s1=>{ s1.f.dmg+=20; lg&&lg(`… 2 znaczniki obrażeń na ${nm(s1.f.c)}.`); }); } else if(p.act){ p.act.dmg+=20; lg&&lg(`… reszka – 2 znaczniki na Twoim ${nm(p.act.c)}.`); } return; } /* seria 77 */
    if(S.mblow){ mblowDo(p,P[1-p.i]); return; } /* seria 117 */
    if(S.memo){ memoDo(p,P[1-p.i]); return; } /* seria 117 */
    if(S.bbot){ bbotDo(p,P[1-p.i]); return; } /* seria 80 */
    if(S.laser){ laserDo(p,P[1-p.i],S.laser); return; } /* seria 46 */
    if(S.healTy){ healTyDo(p,S.healTy); return; } /* seria 70 */
    if(S.healBoth){ healBoth(p,S.healBoth); return; } /* seria 47 */
    if(S.ironD){ ironDo(p,S.ironD); return; } /* seria 41 */
    if(S.mask){ maskDo(p,S.mask,true); return; } /* seria 59 */
    if(S.devolve){ devolveDo(p,S.devolve); return; } /* seria 60 */
    if(S.flute){ fluteDo(p,o,S.flute,true); return; } /* seria 61 */
    if(S.haul){ haulDo(p,S.haul,true); return; } /* seria 64 */
    if(S.tome){ const j=p.hand.findIndex(x=>x&&x!==c&&x.n===c.n); if(j>=0){ const t2=p.hand.splice(j,1)[0]; p.discard.push(t2); lg&&lg(`… razem z drugim ${nm(t2)}.`); } tomeDo(p); return; } /* seria 61 */
    if(S.spot){ const L=all(p).filter(g=>g.dmg>0); if(!L.length){ lg&&lg("… nikt nie ma obrażeń."); return; } pickOne(`${c.n}: którego Pokémona uleczyć?`,L.map(f=>({f,c:f.c})),s1=>spotDo(p,s1.f,S.spot,true)); return; } // seria 33
    if(S.acer){ pickOne(`${c.n}: którego Pokémona chronić przed atakami Pokémonów ex?`,all(p).map(f=>({f,c:f.c})),s1=>{ s1.f.shield={T:T+1,kind:"ex"}; lg&&lg(`… ${nm(s1.f.c)} chroniony przed atakami Pokémonów ex w następnej turze.`); }); return; } // seria 31
    if(S.lisia){ const L=o.bench.filter(g=>g.c.stage==="Basic"); if(L.length) pick("Którego Podstawowego Pokémona rywala wyciągnąć?",L.map(f=>({f,c:f.c})),1,1,sel=>lisiaDo(o,sel[0].f)); return; }
    if(S.ustamp){ ustampDo(p,o,S.ustamp); return; }
    if(S.nagT){ p.nagT=T; lg&&lg("… jeśli Twój Pokémon znokautuje teraz atakiem Aktywnego rywala, weźmiesz 1 nagrodę więcej."); return; }
    if(S.briar){ p.briar=T; lg&&lg("… jeśli Twój Pokémon Tera pokona teraz Aktywnego rywala, weźmiesz 1 nagrodę więcej."); return; }
    if(S.buff){ addBuff(p,S.buff); return; }
    if(S.eswitch){ const src=all(p).filter(g=>eCards(g).some(x=>x.basicE)); if(!src.length||all(p).length<2){ lg&&lg("… nie ma Energii do przeniesienia."); return; }
      pick("Którą Energię przenieść?",src.flatMap(g=>eCards(g).filter(x=>x.basicE).map(x=>({f:g,c:x}))),1,1,s1=>{ const g=s1[0].f, e=s1[0].c; pickOne(`Do którego Pokémona przenieść ${e.n}?`,all(p).filter(h=>h!==g).map(h=>({f:h,c:h.c})),s2=>moveE(g,s2.f,e,"Ty:")); }); return; }
    if(S.nplan){ const A=p.act, opts=p.bench.flatMap(g=>eCards(g).map(x=>({f:g,c:x}))); if(!A||!opts.length){ lg&&lg("… na Ławce nie ma Energii."); return; }
      pick(`Które Energie z Ławki przenieść do ${A.c.n}? (do ${S.nplan})`,opts,0,S.nplan,sel=>{ for(const x of sel) moveE(x.f,A,x.c,"Ty:"); }); return; }
/* @if !cf11 */
    if(S.heal){ const A=p.act; if(!A||eCards(A).length<S.heal.minE){ lg&&lg(`… Aktywny Pokémon nie ma ${S.heal.minE} Energii – nic się nie dzieje.`); return; } const h=hLock(p,A)?0:Math.min(A.dmg,hx(healN(p,S.heal,c))); A.dmg-=h; lg&&lg(`… ${nm(A.c)} leczy ${h} obrażeń.`); if(S.heal.cure1){ const s0=stOf(A); if(s0.sp){ s0.sp=null; s0.parT=-1; lg&&lg(`… ${nm(A.c)} pozbywa się stanu specjalnego.`); } else if(s0.poison){ s0.poison=false; lg&&lg(`… ${nm(A.c)} nie jest już zatruty.`); } else if(s0.burn){ s0.burn=false; lg&&lg(`… ${nm(A.c)} nie jest już oparzony.`); } } /* seria 115 */ return; }
/* @else */
    if(S.heal){ const A=p.act; if(!A||eCards(A).length<S.heal.minE){ lg&&lg(`… Aktywny Pokémon nie ma ${S.heal.minE} Energii – nic się nie dzieje.`); return; } const h=hLock(p,A)?0:Math.min(A.dmg,hx(healN(p,S.heal,c))); A.dmg-=h; if(h>0) A.healT=T; lg&&lg(`… ${nm(A.c)} leczy ${h} obrażeń.`); if(S.heal.cure1){ const s0=stOf(A); if(s0.sp){ s0.sp=null; s0.parT=-1; lg&&lg(`… ${nm(A.c)} pozbywa się stanu specjalnego.`); } else if(s0.poison){ s0.poison=false; lg&&lg(`… ${nm(A.c)} nie jest już zatruty.`); } else if(s0.burn){ s0.burn=false; lg&&lg(`… ${nm(A.c)} nie jest już oparzony.`); } } /* seria 115 */ return; }
/* @endif */
    if(S.wally){ const L=all(p).filter(g=>g.c.mega&&g.c.ex&&g.dmg>0); if(!L.length){ lg&&lg("… żaden Mega Pokémon ex nie ma obrażeń."); return; } pickOne("Którego Mega Pokémona ex wyleczyć?",L.map(g=>({f:g,c:g.c})),s1=>wallyFx(p,s1.f)); return; }
    if(S.reshuf){ const opts=p.discard.filter(x=>x&&x!==c&&(S.reshuf.e?x.basicE:x.c==="P")).map(x=>({c:x})); if(!opts.length){ lg&&lg("… na kupce odrzuconych nie ma pasujących kart."); return; }
      pick(`Które karty wtasować do talii? (do ${S.reshuf.n})`,opts,0,S.reshuf.n,sel=>{ for(const x of sel){ p.discard.splice(p.discard.indexOf(x.c),1); p.deck.push(x.c); } shuffleArr(p.deck,r); lg&&lg(sel.length?`Wtasowujesz: ${sel.map(x=>nm(x.c)).join(", ")}.`:"Nic nie wtasowujesz."); }); return; }
    if(S.swat){ const es=o.hand.filter(x=>x&&x.c==="E"); lg&&lg(`Ręka rywala: ${o.hand.filter(Boolean).map(x=>nm(x)).join(", ")||"pusta"}.`); if(!es.length){ lg&&lg("… rywal nie ma Energii na ręce."); return; }
      pickOne("Którą Energię rywala położyć na spód jego talii?",es.map(x=>({c:x})),s1=>{ o.hand.splice(o.hand.indexOf(s1.c),1); o.deck.unshift(s1.c); lg&&lg(`… ${nm(s1.c)} idzie na spód talii rywala.`); }); return; }
    if(S.crispin){ const seen=new Set(), opts=p.deck.filter(x=>x&&x.basicE&&!seen.has(x._etype)&&seen.add(x._etype)).map(x=>({c:x}));
      if(!opts.length){ lg&&lg("W talii nie ma Energii podstawowych."); shuffleArr(p.deck,r); return; }
      pick("Wybierz do 2 Energii podstawowych różnych typów",opts,0,2,sel=>{ for(const x of sel) p.deck.splice(p.deck.indexOf(x.c),1); shuffleArr(p.deck,r); if(!sel.length){ lg&&lg("Nic nie bierzesz."); return; }
        if(sel.length===1){ p.hand.push(sel[0].c); lg&&lg(`Bierzesz ${nm(sel[0].c)} na rękę.`); return; }
        pickOne("Którą z nich przyłączyć? (druga idzie na rękę)",sel.map(x=>({c:x.c})),s1=>{ const e=s1.c, h=sel.map(x=>x.c).find(x=>x!==e); p.hand.push(h); pickOne(`Do którego Pokémona przyłączyć ${e.n}?`,all(p).map(f=>({f,c:f.c})),s2=>{ s2.f.att.push(e); s2.f.e=s2.f.att.flatMap(x=>provOn(x,s2.f.c)); lg&&lg(`${nm(e)} do ${nm(s2.f.c)}, ${nm(h)} na rękę.`); }); }); }); return; }
    if(S.stadE){ deckPick(x=>x.sub==="Stadium",1,"Wybierz Stadion z talii","hand",()=>deckPick(x=>x.c==="E",1,"Wybierz Energię z talii","hand")); return; }
    if(S.hammer){ if(S.hammer.coin&&!flip()){ lg&&lg("… nic się nie dzieje."); return; }
      const tg=[o.act,...o.bench].filter(d=>d&&hamE(d,S.hammer)); if(!tg.length){ lg&&lg("… rywal nie ma Energii do odrzucenia."); return; }
      pickOne("Z którego Pokémona rywala odrzucić Energię?",tg.map(d=>({f:d,c:d.c})),s1=>{ const d=s1.f, es=uniqE(d).filter(x=>!S.hammer.spec||!x.basicE); pickOne(`Którą Energię odrzucić z ${d.c.n}?`,es.map(x=>({c:x})),s2=>discE(o,d,s2.c)); }); return; }
    if(S.redCard){ redCardFx(p,o,S.redCard); return; }
    if(S.search&&S.search.dawn){ const ST=["Basic","Stage 1","Stage 2"]; const step=i=>{ if(i<3) deckPick(x=>x.c==="P"&&x.stage===ST[i],1,`${c.n}: wybierz Pokémona ${ST[i]} (lub żadnego)`,"hand",()=>step(i+1)); }; step(0); return; }
    { const mB=(c.e||"").match(/up to (\d+) Basic Pokémon or 1 Evolution Pokémon/i); if(mB&&c.c==="T"){ const nB=+mB[1], opts=p.deck.filter(x=>x&&x.c==="P").map(x=>({c:x})).sort((a,b)=>a.c.n.localeCompare(b.c.n)); if(!opts.length){ lg&&lg("W talii nie ma Pokémonów."); shuffleArr(p.deck,r); return; } /* zgł. 180639 */
  pick(`${c.n}: wybierz do ${nB} Pokémonów Basic albo 1 Pokémona Evolution`,opts,0,nB,sel=>{ const ev=sel.find(s=>s.c.stage!=="Basic"); if(ev) sel=[ev]; for(const s of sel){ p.deck.splice(p.deck.indexOf(s.c),1); p.hand.push(s.c); } shuffleArr(p.deck,r); lg&&lg(sel.length?`Bierzesz: ${sel.map(s=>nm(s.c)).join(", ")}.`:"Nic nie bierzesz."); }); return; } }
if(S.search){ const go=()=>deckPick(S.search.combE?x=>pOk(S.search)(x)||x.basicE&&x._etype===S.search.combE:pOk(S.search),S.search.n,`Wybierz ${S.search.combE?"karty":"Pokémona"} z talii (do ${/onto your Bench/i.test(c.e||"")?Math.min(S.search.n,benchMax(p)-p.bench.length):S.search.n})`,/onto your Bench/i.test(c.e||"")?"bench":"hand",S.esearch?()=>deckPick(/Basic (?:\{[A-Z]\} )?Energy/i.test(c.e||"")?x=>x.basicE:x=>x.c==="E",S.esearch,`Wybierz Energię z talii (do ${S.esearch})`,"hand"):null);
      if(S.search.coin&&!flip()){ lg&&lg("… nic się nie dzieje."); return; }
      if(S.search.cost){ pick(`Odrzuć ${S.search.cost} ${S.search.cost===1?"kartę":"karty"} z ręki`,p.hand.map(x=>({c:x})),S.search.cost,S.search.cost,sel=>{ for(const s of sel){ p.hand.splice(p.hand.indexOf(s.c),1); p.discard.push(s.c); } lg&&lg(`Odrzucasz z ręki: ${sel.map(s=>nm(s.c)).join(", ")}.`); go(); }); return; }
      go(); return; }
    if(c.c==="T"){ const mG=(c.e||"").match(/^Search your deck for a Basic \{([A-Z])\} Energy card or a Basic \{([A-Z])\} Pokémon/i); if(mG){ const tE=SYMT[mG[1]], tP=SYMT[mG[2]]; deckPick(x=>(x.basicE&&x._etype===tE)||(x.c==="P"&&x.stage==="Basic"&&(x.t||[]).includes(tP)),1,`Wybierz Energię ${tE} albo Pokémona Basic ${tP} z talii`,"hand"); return; } } /* bugi-b1: Fighting Gong */
    if(S.esTypes){ const st=i=>{ if(i<S.esTypes.length) deckPick(x=>x.basicE&&x._etype===S.esTypes[i],1,`Wybierz Basic ${S.esTypes[i]} Energy z talii`,"hand",()=>st(i+1)); }; st(0); return; } // seria 16
    if(S.esearch){ deckPick(x=>x.basicE&&(!S.esT||x._etype===S.esT),S.esearch,`Wybierz Energię z talii (do ${S.esearch})`,"hand"); return; }
    if(S.dig&&S.dig.bench){ const seen=p.deck.slice(-S.dig.look), L=seen.filter(x=>digOk(S.dig,x)); if(!L.length){ digBench(p,S.dig,null,seen); lg&&lg("Wśród obejrzanych kart nie ma pasującego Pokémona."); return; }
      pick(`Oglądasz ${seen.length} kart – wybierz Pokémona na Ławkę`,L.map(x=>({c:x})),0,1,sel=>{ const c=sel.length?sel[0].c:null; digBench(p,S.dig,c,seen); lg&&lg(c?`Na Ławkę z talii: ${nm(c)}. Reszta obejrzanych na spód talii.`:"Nikogo nie kładziesz na Ławkę."); }); return; }
    if(S.dig){ const top=S.dig.bottom?p.deck.slice(0,S.dig.look):p.deck.slice(-S.dig.look); const ok=x=>digOk(S.dig,x);
      const kk=Math.min(S.dig.k,top.filter(ok).length);
      pick(`Oglądasz ${S.dig.look} kart – weź ${S.dig.exact?"":"do "}${S.dig.k}`,top.filter(ok).map(x=>({c:x})),S.dig.exact?kk:0,S.dig.k,sel=>{ if(S.dig.pt){ const f1=digPT(S.dig); sel=sel.filter(s=>f1(s.c)); } for(const s of sel){ p.deck.splice(p.deck.lastIndexOf(s.c),1); p.hand.push(s.c); }
        if(S.dig.discRest){ const rest=top.filter(x=>!sel.some(s=>s.c===x)); for(const x of rest){ p.deck.splice(p.deck.lastIndexOf(x),1); p.discard.push(x); } if(rest.length) lg&&lg(`… na kupkę odrzuconych: ${rest.map(nm).join(", ")}.`); } shuffleArr(p.deck,r); lg&&lg(sel.length?`Bierzesz: ${sel.map(s=>nm(s.c)).join(", ")}.`:"Nie bierzesz żadnej karty."); }); return; }
    if(S.tutor){ if(S.tutor.ends){ p.lumEnd=T; lg&&lg("Ta karta kończy turę."); } /* seria 113: Boxed Order */ const ok=x=>tutOk(S.tutor,x); if(S.tutor.top) deckPick(ok,S.tutor.n,`Wybierz karty, które położysz na wierzch talii (do ${S.tutor.n})`,"top"); else deckPick(ok,S.tutor.n,`Wybierz kartę z talii (do ${S.tutor.n})`,"hand"); return; }
    if(S.recover){ const opts=p.discard.filter(x=>x&&x!==c&&((S.recover.p&&x.c==="P")||(S.recover.e&&x.basicE)||(S.recover.s&&x.c==="T"&&x.sub==="Supporter"))).map(x=>({c:x})); if(opts.length) pick(`Weź z kupki odrzuconych (do ${S.recover.n})`,opts,0,S.recover.n,sel=>{ for(const s of sel){ p.discard.splice(p.discard.indexOf(s.c),1); p.hand.push(s.c); } lg&&lg(sel.length?`Bierzesz z kupki odrzuconych: ${sel.map(s=>nm(s.c)).join(", ")}.`:"Nic nie bierzesz."); }); return; }
/* @if cf11 */
    if(S.salv){ const tg=salvTg(p); if(tg.length) pick("Salvatore: którą ewolucję wziąć z talii?",tg,1,1,sel=>{ const {f,c:x}=sel[0]; const o0=f.c; p.deck.splice(p.deck.indexOf(x),1); shuffleArr(p.deck,r); f.evF=f.c.n; (f.under||(f.under=[])).push(f.c); f.c=x; f.ev=T; lsEnd(f); evoClr(f); lg&&lg(`… ${nm(o0)} ewoluuje w ${nm(x)} prosto z talii.`); evoFx(p,f,"deck"); }); else { shuffleArr(p.deck,r); lg&&lg("… w talii nie ma pasującej ewolucji."); } return; }
/* @else */
    if(S.salv){ const tg=salvTg(p); if(tg.length) pick("Salvatore: którą ewolucję wziąć z talii?",tg,1,1,sel=>{ const {f,c:x}=sel[0]; const o0=f.c; p.deck.splice(p.deck.indexOf(x),1); shuffleArr(p.deck,r); f.evF=f.c.n; (f.under||(f.under=[])).push(f.c); f.c=x; f.ev=T; lsEnd(f); evoClr(f); lg&&lg(`… ${nm(o0)} ewoluuje w ${nm(x)} prosto z talii.`); evoFx(p,f); }); else { shuffleArr(p.deck,r); lg&&lg("… w talii nie ma pasującej ewolucji."); } return; }
/* @endif */
    if(S.blend){ const L=p.deck.filter(Boolean); pick(`${c.n}: które karty z talii odrzucić? (do ${S.blend})`,L.map(x=>({c:x})),0,Math.min(S.blend,L.length),sel=>{ for(const o1 of sel){ p.deck.splice(p.deck.indexOf(o1.c),1); p.discard.push(o1.c); } shuffleArr(p.deck,r); lg&&lg(sel.length?`… z talii na kupkę odrzuconych: ${sel.map(o1=>nm(o1.c)).join(", ")}.`:"… nic nie odrzucasz."); }); return; } // seria 26
    if(S.draw&&S.draw.preDisc&&p.hand.some(Boolean)){ pick(`${c.n}: które karty odrzucić przed dobieraniem? (możesz żadnej)`,p.hand.filter(Boolean).map(x=>({c:x})),0,p.hand.length,sel=>{ for(const o1 of sel){ const j=p.hand.indexOf(o1.c); if(j>=0) p.discard.push(p.hand.splice(j,1)[0]); } if(sel.length) lg&&lg(`… odrzucasz: ${sel.map(o1=>nm(o1.c)).join(", ")}.`); const k=drawEff(p,S.draw); lg&&lg(`… dobierasz ${k}.`); }); return; } // seria 21: Naveen
    if(S.kofu){ const L=p.hand.filter(Boolean); if(L.length<2){ lg&&lg("… za mało kart w ręce."); return; } pick(`${c.n}: które 2 karty położyć na spód talii?`,L.map(x=>({c:x})),2,2,sel=>{ for(const o1 of sel){ p.hand.splice(p.hand.indexOf(o1.c),1); p.deck.unshift(o1.c); } const k=drawEff(p,S.draw); lg&&lg(`… 2 karty na spód talii, dobierasz ${k}.`); }); return; } /* seria 77 */
    if(S.morty){ pickOne(`${c.n}: którą kartę z ręki odrzucić?`,p.hand.filter(Boolean).map(x=>({c:x})),s1=>{ p.hand.splice(p.hand.indexOf(s1.c),1); p.discard.push(s1.c); const k=drawEff(p,S.draw); lg&&lg(`… odrzucasz ${nm(s1.c)} i dobierasz ${k}.`); }); return; } // seria 26: Morty's Conviction
    if(S.draw){ if(S.surge&&surgeDo(p,P[1-p.i])) return; /* seria 78 */ drawEff(p,S.draw); return; }
    if(S.accel&&S.accel.multi){ const tg=accTg(p,S.accel); if(!tg.length||!p.discard.some(x=>x&&x.basicE)){ lg&&lg("… brak celu na Ławce albo Energii w kupce odrzuconych."); return; } pick(`${c.n}: na których Pokémonów z Ławki przyłączyć Energię? (do ${S.accel.multi})`,tg.map(f=>({f,c:f.c})),1,Math.min(S.accel.multi,tg.length),sel=>{ let k=0; for(const s1 of sel) k+=accel(p,S.accel,s1.f,true); lg&&lg(`Przyłączono ${k} Energii.`); }); return; } /* bugi-b1: Glass Trumpet */
    if(S.accel){ const tg=accTg(p,S.accel); if(tg.length) pick("Do którego Pokémona przyłączyć Energię?",tg.map(f=>({f,c:f.c})),1,1,sel=>{ const k=accel(p,S.accel,sel[0].f,true); /* seria 74 */ lg&&lg(`Przyłączono ${k} Energii.`); if(S.accel.ends){ p.lumEnd=T; lg&&lg("Ta karta kończy turę."); } }); return; } /* seria 74: ends */
    if(/Both Active non-\{D\} Pokémon are now Confused/i.test(c.e||"")){ for(const q of [p,o]) if(q.act&&!(q.act.c.t||[]).includes("Darkness")){ applyCond(q.act,["confused"]); lg&&lg(`${nm(q.act.c)}: ${ST_PL.confused}.`); } return; }
    if(S.ruff){ const L=all(o).filter(ruffV); if(!L.length){ lg&&lg("… u rywala nie ma Narzędzi ani Energii specjalnych."); return; } pickOne(`${c.n}: z którego Pokémona rywala odrzucić Narzędzie i Energię specjalną?`,L.map(d=>({f:d,c:d.c})),s1=>ruffDo(o,s1.f)); return; } // seria 23
    if(S.torch){ const fe=p.hand.find(x=>x&&x.basicE&&(x.t||[]).includes("Fire")); if(!fe) return; p.hand.splice(p.hand.indexOf(fe),1); p.discard.push(fe); lg&&lg(`… odrzucasz ${nm(fe)}.`); // seria 30: Blowtorch
      const L=[]; for(const d of all(o)){ if(d.tool) L.push({k:"t",d,c:d.tool}); for(const e of d.att) if(e&&e.c==="E"&&!e.basicE) L.push({k:"e",d,c:e}); } if(STAD) L.push({k:"s",c:STAD.c});
      if(!L.length) return; pickOne(`${c.n}: co odrzucić?`,L,x=>{ if(x.k==="s"){ if(STAD){ stadOut(STAD); lg&&lg(`… Stadion ${nm(STAD.c)} odrzucony.`); STAD=null; } return; }
        const d=x.d; if(x.k==="t"){ o.discard.push(d.tool); d.tool=null; } else { d.att.splice(d.att.indexOf(x.c),1); d.e=d.att.flatMap(y=>provOn(y,d.c)); o.discard.push(x.c); } lg&&lg(`… ${nm(x.c)} z ${nm(d.c)} trafia na kupkę odrzuconych.`); }); return; }
    if(S.scrap){ const L=[...all(p),...all(o)].filter(d=>d.tool); if(!L.length){ lg&&lg("… nie ma Narzędzi do odrzucenia."); return; } // seria 12: Tool Scrapper
      pick(`${c.n}: wybierz do ${Math.min(S.scrap,L.length)} Narzędzi do odrzucenia (Twoje lub rywala)`,L.map(d=>({g:d,c:d.tool})),0,Math.min(S.scrap,L.length),sel=>{ for(const x of sel){ const d=x.g, ow=all(p).includes(d)?p:o; ow.discard.push(d.tool); lg&&lg(`… ${nm(d.tool)} z ${nm(d.c)} trafia na kupkę odrzuconych.`); d.tool=null; } }); return; }
    if(S.eri){ const H0=o.hand.filter(Boolean), L=H0.filter(x=>x.c==="T"&&x.sub==="Item"); lg&&lg(`… ręka rywala: ${H0.map(x=>nm(x)).join(", ")||"pusta"}.`); if(!L.length) return; // seria 12: Eri
      pick(`${c.n}: wybierz do ${Math.min(S.eri,L.length)} Przedmiotów z ręki rywala do odrzucenia`,L.map(x=>({c:x})),0,Math.min(S.eri,L.length),sel=>{ for(const x of sel){ o.hand.splice(o.hand.indexOf(x.c),1); o.discard.push(x.c); lg&&lg(`… ${nm(x.c)} z ręki rywala trafia na kupkę odrzuconych.`); } }); return; }
    if(S.larry){ larryDis(p); deckPick(x=>x.c==="P",1,"Larry's Skill: wybierz Pokémona (lub żadnego)","hand",()=>deckPick(x=>x.sub==="Supporter",1,"Larry's Skill: wybierz Supportera (lub żadnego)","hand",()=>deckPick(x=>x.basicE,1,"Larry's Skill: wybierz Basic Energy (lub żadnej)","hand",()=>shuffleArr(p.deck,r)))); return; } /* seria 44 */
    if(S.lady){ const L=ladyL(p,S); if(!L.length){ lg&&lg("… nie ma kogo wyleczyć."); return; } pickOne(`${c.n}: którego Pokémona wyleczyć?`,L.map(g=>({f:g,c:g.c})),s1=>ladyDo(p,s1.f,S.lady,S.ladyNC)); return; } // seria 19
    if(S.hassel){ const top=p.deck.filter(Boolean).slice(-S.hassel.look).reverse(); if(!top.length) return; pick(`Hassel: weź do ${S.hassel.k} z ${top.length} wierzchnich kart`,top.map(x=>({c:x})),0,S.hassel.k,sel=>hasselDo(p,sel.map(x=>x.c))); return; }
    if(S.janine){ const L=janTg(p); pick(`${c.n}: wybierz do ${S.janine} Pokémonów {D}`,L.map(g=>({f:g,c:g.c})),0,S.janine,sel=>janineDo(p,sel.map(x=>x.f))); return; }
    if(S.xer){ xerDo(p,o,S.xer); return; }
    lg&&lg(`<i>Efekt tej karty nie jest jeszcze obsługiwany w Gym – karta trafia na kupkę odrzuconych.</i>`); }
  function act(id){ const L=legal(), a=L.find(x=>x.id===id); if(!a) return false; const p=P[H], o=P[1-H];
    if(a.k==="end"){ return "end"; }
/* @if cf11 */
    if(a.k==="bench"){ const c=fromHand(p,a.hi); const f=put(p,c); p.bench.push(f); lg&&lg(`Ty: ${nm(c)} na Ławkę.`); const S=fxEvGo(p,f,"put_on_bench",c)?{}:(c._S||{}), ab=c.ab&&c.ab[0]?c.ab[0].n:"zdolność";
/* @else */
    if(a.k==="bench"){ const c=fromHand(p,a.hi); const f=put(p,c); p.bench.push(f); lg&&lg(`Ty: ${nm(c)} na Ławkę.`); const S=c._S||{}, ab=c.ab&&c.ab[0]?c.ab[0].n:"zdolność";
/* @endif */
      if(S.sshear) shearDo(p); if(S.oheal) ohealDo(p); /* seria 108 */
      if(S.snowSink&&STAD){ const sc=STAD; ynPick(`${nm(c)}: odrzucić Stadion ${sc.c.n}?`,sc.c,y=>{ /* bugi-b3 */ if(y&&STAD===sc){ stadOut(sc); STAD=null; lg&&lg(`… Stadion ${nm(sc.c)} odrzucony.`); } }); } if(S.digE) digDo(p,S.digE,true); if(S.vernier&&p.act&&p.act!==f) vernierH(p,f);
      const fromDeck=(flt,n,title)=>{ const opts=p.deck.filter(x=>x&&flt(x)).map(x=>({c:x})).sort((a,b)=>a.c.n.localeCompare(b.c.n)); if(!opts.length){ lg&&lg("W talii nie ma pasujących kart."); return; }
        pick(title,opts,0,Math.min(n,opts.length),sel=>{ for(const s of sel){ p.deck.splice(p.deck.indexOf(s.c),1); p.hand.push(s.c); } shuffleArr(p.deck,r); lg&&lg(sel.length?`… bierzesz: ${sel.map(s=>nm(s.c)).join(", ")}.`:"… nic nie bierzesz."); }); };
      if(S.search&&S.search.onPlay){ const s2=S.search; fromDeck(x=>x.c==="P"&&(!s2.basic||x.stage==="Basic")&&(!s2.evo||x.stage!=="Basic")&&(!s2.st||x.stage===s2.st)&&(!s2.type||(x.t||[]).includes(s2.type))&&(!s2.hp||(x.hp||999)<=s2.hp)&&!(s2.noRB&&(x.ex||x.mega)),s2.n,`${c.n} – ${ab}: wybierz Pokémona (do ${s2.n})`); }
      else if(S.draw&&S.draw.onPlay) drawEff(p,S.draw);
      else if(S.tutor&&S.tutor.onPlay){ const T2=S.tutor; fromDeck(x=>tutOk(T2,x),T2.n,`${c.n} – ${ab}: wybierz kartę z talii`); }
      else if(S.accel&&S.accel.onPlay&&!S.accel.cond) accel(p,S.accel,S.accel.self?f:null); }
    else if(a.k==="evolve"){ const c=fromHand(p,a.hi); lg&&lg(`Ty: ${nm(a.f.c)} ewoluuje w ${nm(c)}.`); (a.f.under||(a.f.under=[])).push(a.f.c); a.f.c=c; a.f.ev=T; lsEnd(a.f); evoClr(a.f); evoFx(p,a.f); }
/* @if !cf11 */
    else if(a.k==="candy"){ const cd=p.hand[a.hi], s2=p.hand[a.s2]; p.hand.splice(Math.max(a.hi,a.s2),1); p.hand.splice(Math.min(a.hi,a.s2),1); p.discard.push(cd); lg&&lg(`Ty: Rare Candy – ${nm(a.f.c)} → ${nm(s2)}.`); (a.f.under||(a.f.under=[])).push(a.f.c); a.f.c=s2; a.f.ev=T; lsEnd(a.f); evoClr(a.f); evoFx(p,a.f); }
/* @else */
    else if(a.k==="candy"){ const cd=p.hand[a.hi], s2=p.hand[a.s2]; if(!fxReq(p,cd,"trainer")) return; /* cf11 P6a */ fxReqMark(p,cd); /* cf11 P3b */ p.hand.splice(Math.max(a.hi,a.s2),1); p.hand.splice(Math.min(a.hi,a.s2),1); p.discard.push(cd); lg&&lg(`Ty: Rare Candy – ${nm(a.f.c)} → ${nm(s2)}.`); (a.f.under||(a.f.under=[])).push(a.f.c); a.f.c=s2; a.f.ev=T; lsEnd(a.f); evoClr(a.f); evoFx(p,a.f); }
/* @endif */
    else if(a.k==="energy"){ const c=fromHand(p,a.hi); a.f.att.push(c); a.f.e.push(...provOn(c,a.f.c)); p.att=T; lg&&lg(`Ty: ${nm(c)} do ${nm(a.f.c)}.`); gnawFx(p,a.f); const S=!c.basicE&&c._S; if(S&&S.search&&/onto your Bench/i.test(c.e||"")) telep(p,c,a.f,true); else if(S&&S.search){ fetchP(p,S.search); } else if(S&&S.draw&&!S.draw.cond) drawEff(p,S.draw); }
    else if(a.k==="tool"){ const c=fromHand(p,a.hi); a.f.tool=c; lg&&lg(`Ty: ${nm(c)} do ${nm(a.f.c)}.`); }
    else if(a.k==="academy"){ const c=fromHand(p,a.hi); p.deck.push(c); p.acad=T; lg&&lg(`Ty: Academy at Night – kładziesz kartę z ręki na wierzch talii.`); }
    else if(a.k==="academyS"){ pickOne("Academy at Night: którą kartę położyć na wierzch talii?",p.hand.filter(Boolean).map(x=>({c:x})),s1=>{ p.hand.splice(p.hand.indexOf(s1.c),1); p.deck.push(s1.c); p.acad=T; lg&&lg(`Ty: Academy at Night – kładziesz kartę z ręki na wierzch talii.`); }); }
/* @if cf11 */
    else if(a.k==="prismS"){ if(fxStGo(p,P[1-p.i],"prism",false,{m:"prismS"})){} else pick("Prism Tower: wybierz 2 karty do odrzucenia",p.hand.filter(Boolean).map(x=>({c:x})),2,2,sel=>{ for(const s1 of sel){ p.hand.splice(p.hand.indexOf(s1.c),1); p.discard.push(s1.c); } p.prism=T; const d=p.deck.pop(); if(d) p.hand.push(d); lg&&lg(`Ty: Prism Tower – odrzucasz ${sel.map(x=>nm(x.c)).join(" i ")}, dobierasz kartę.`); }); }
/* @else */
    else if(a.k==="prismS"){ pick("Prism Tower: wybierz 2 karty do odrzucenia",p.hand.filter(Boolean).map(x=>({c:x})),2,2,sel=>{ for(const s1 of sel){ p.hand.splice(p.hand.indexOf(s1.c),1); p.discard.push(s1.c); } p.prism=T; const d=p.deck.pop(); if(d) p.hand.push(d); lg&&lg(`Ty: Prism Tower – odrzucasz ${sel.map(x=>nm(x.c)).join(" i ")}, dobierasz kartę.`); }); }
/* @endif */
    else if(a.k==="prism"){ const c=fromHand(p,a.hi); p.discard.push(c); p.prism=T;
/* @if cf11 */
      if(fxStGo(p,P[1-p.i],"prism",false,{m:"prism",c})){} else pickOne("Prism Tower: którą drugą kartę odrzucić?",p.hand.filter(Boolean).map(x=>({c:x})),s1=>{ p.hand.splice(p.hand.indexOf(s1.c),1); p.discard.push(s1.c); const d=p.deck.pop(); if(d) p.hand.push(d); lg&&lg(`Ty: Prism Tower – odrzucasz ${nm(c)} i ${nm(s1.c)}, dobierasz kartę.`); }); }
/* @else */
      pickOne("Prism Tower: którą drugą kartę odrzucić?",p.hand.filter(Boolean).map(x=>({c:x})),s1=>{ p.hand.splice(p.hand.indexOf(s1.c),1); p.discard.push(s1.c); const d=p.deck.pop(); if(d) p.hand.push(d); lg&&lg(`Ty: Prism Tower – odrzucasz ${nm(c)} i ${nm(s1.c)}, dobierasz kartę.`); }); }
/* @endif */
    else if(a.k==="stadium"){ const c=fromHand(p,a.hi); p.stad=T; if(STAD) stadOut(STAD); stadSet(p,c); lg&&lg(`Ty: Stadion ${nm(c)}${stadImpl(c.n)?"":" <i>(efekt tego Stadionu nie jest jeszcze obsługiwany)</i>"}.`); for(const q of P) benchTrim(q); }
    else if(a.k==="dive"){ const c=fromHand(p,a.hi); p.bench.push(put(p,c)); lg&&lg(`Ty: ${nm(c)} – ${esc(c.ab[0].n)}: na Ławkę.`); }
    else if(a.k==="lumiose"){ pickOne("Lumiose City: którego Podstawowego Pokémona położyć na Ławce? (tura się skończy)",p.deck.filter(c=>c&&isBasic(c)).map(c=>({c})),s1=>lumDo(p,s1.c,"Ty")); }
/* @if cf11 */
    else if(a.k==="spikemuth"){ p.spk=T; if(fxStGo(p,P[1-p.i],"spk",false)){} else pickOne("Spikemuth Gym: którego Pokémona Marnie's wziąć?",p.deck.filter(spkC).map(c=>({c})),s1=>{ p.deck.splice(p.deck.indexOf(s1.c),1); p.hand.push(s1.c); shuffleArr(p.deck,r); lg&&lg(`Ty: Spikemuth Gym – bierzesz ${nm(s1.c)}.`); }); }
    else if(a.k==="surfbeach"){ p.surfB=T; if(fxStGo(p,P[1-p.i],"surf",false)){} else pickOne("Surfing Beach: kto ma wejść na Aktywnego?",p.bench.filter(isW).map(f=>({f,c:f.c})),s1=>swapAct(p,s1.f,"Ty")); }
/* @else */
    else if(a.k==="spikemuth"){ p.spk=T; pickOne("Spikemuth Gym: którego Pokémona Marnie's wziąć?",p.deck.filter(spkC).map(c=>({c})),s1=>{ p.deck.splice(p.deck.indexOf(s1.c),1); p.hand.push(s1.c); shuffleArr(p.deck,r); lg&&lg(`Ty: Spikemuth Gym – bierzesz ${nm(s1.c)}.`); }); }
    else if(a.k==="surfbeach"){ p.surfB=T; pickOne("Surfing Beach: kto ma wejść na Aktywnego?",p.bench.filter(isW).map(f=>({f,c:f.c})),s1=>swapAct(p,s1.f,"Ty")); }
/* @endif */
    else if(a.k==="levincia"){ const E=p.discard.filter(c=>c&&c.basicE&&c._etype==="Lightning"); pick("Levincia: które Energie wziąć na rękę?",E.map(c=>({c})),0,Math.min(2,E.length),s=>levDo(p,s.map(x=>x.c),"Ty")); } /* seria 63 */
    else if(a.k==="commC") ccDo(p,"Ty");
    else if(a.k==="buzz") bbDo(p,true);
    else if(a.k==="mysteryG") pickOne("Mystery Garden: którą Energię z ręki odrzucić?",p.hand.filter(c=>c&&c.c==="E").map(c=>({c})),s1=>mgDo(p,s1.c,"Ty")); /* seria 39 */
    else if(a.k==="grandTree"){ p.gtT=T; /* seria 38 */
      pickOne("Grand Tree: którego Pokémona Podstawowego ewoluować?",gtB(p).map(f=>({f,c:f.c})),t1=>pickOne("Grand Tree: w którego Pokémona Stage 1?",gtS1(p,t1.f).map(c=>({c})),t2=>{ gtEvo(p,t1.f,t2.c,"Ty"); const S2=gtS2(p,t2.c);
        if(!S2.length){ shuffleArr(p.deck,r); return; } pick("Grand Tree: ewoluować dalej w Stage 2? (zaznacz albo pomiń)",S2.map(c=>({c})),0,1,sel=>{ if(sel.length) gtEvo(p,t1.f,sel[0].c,"Ty"); shuffleArr(p.deck,r); }); })); }
/* @if fix_fossil */
    else if(a.k==="fossilQ"){ const n=Math.min(2,benchMax(p)-p.bench.length); pick(`Fossil Quarry: wybierz do ${n} skamielin na Ławkę`,p.deck.filter(isFos).map(c=>({c})),0,n,sel=>fqDo(p,sel.map(x=>x.c),"Ty")); } else if(a.k==="factory"){ p.fact=T; lg&&lg("Ty: Team Rocket's Factory – dobierasz 2 karty."); drawEff(p,{mode:"add",n:2}); }
/* @else */
    else if(a.k==="factory"){ p.fact=T; lg&&lg("Ty: Team Rocket's Factory – dobierasz 2 karty."); drawEff(p,{mode:"add",n:2}); }
/* @endif */
    else if(a.k==="trainer"){ const c=fromHand(p,a.hi); if(quakeX(p,c)) p.discard.push(c); else if(c.trfx){ const pl=fanTrPlan(p,c); if(pl) fanTrGo(p,c,pl); } else if(c.cz) czGraj(p,o,c); else humanTrainer(p,o,c); } /* seria 63: quakeX */
    else if(a.k==="ability"&&a.fan){ const f=a.f, pl=fanAbPlan(p,f); lg&&lg(`Ty: zdolność ${nm(f.c)}.`); if(pl) fanAbGo(p,f,pl); }
    else if(a.k==="ability"){ const f=a.f, S=f.c._S; f.used=T; markOnce(p,S); lg&&lg(`Ty: zdolność ${nm(f.c)}.`);
/* @if cf11 */
      if(fxAbGo(p,o,f)){ /* cf11 3.4: zdolność wykonana przez flow (decyzja = legal() starego toru) */ }
      else if(S.groove) pickOne("Boom Boom Groove: którą kartę z talii wziąć na rękę?",p.deck.filter(Boolean).map(c=>({c})),s1=>grooveDo(p,s1.c,"Ty"));
/* @else */
      if(S.groove) pickOne("Boom Boom Groove: którą kartę z talii wziąć na rękę?",p.deck.filter(Boolean).map(c=>({c})),s1=>grooveDo(p,s1.c,"Ty"));
/* @endif */
      else if(S.chains) pickOne(`${f.c.ab[0].n}: którego Pokémona z Ławki zamienić z Aktywnym? (zostanie Zatruty)`,chainsTg(p,f).map(g=>({f:g,c:g.c})),s1=>chainsDo(p,s1.f,"Ty"));
      else if(S.tele) teleDo(p,o,f,"Ty");
      else if(S.emove){ f.used=0; const ES=emoveSrc(p,f,S.emove).filter(x=>emoveTo(p,f,S.emove,x.f).length); // seria 36: as often as you like
        pickOne(`${f.c.ab[0].n}: którą Energię przenieść?`,ES.map((x,i)=>({src:x.f,e:x.c,c:Object.assign({},x.c,{n:`${x.c.n} – z ${x.f.c.n}`,k:x.c.k+"#em"+i})})),s1=>{ const D=emoveTo(p,f,S.emove,s1.src);
          if(D.length===1) return emoveDo(p,s1.src,s1.e,D[0],"Ty"); pickOne("Do którego Pokémona?",D.map(g=>({f:g,c:g.c})),s2=>emoveDo(p,s1.src,s1.e,s2.f,"Ty")); }); }
      else if(S.shuri) pickOne(`${f.c.ab[0].n}: na którego Pokémona rywala położyć ${S.shuri.n/10} znaczników? (odrzucasz Energię z ręki)`,all(o).map(d=>({f:d,c:d.c})),s1=>shuriDo(p,o,f,s1.f,S.shuri,"Ty")); // seria 34
      else if(S.showT) swapAct(p,f,"Ty"); /* seria 72 */
      else if(S.skyT) pickOne("Sky Transport: z którym Pokémonem z Ławki zamienić Aktywnego?",p.bench.map(g=>({f:g,c:g.c})),s1=>swapAct(p,s1.f,"Ty")); /* seria 66 */
      else if(S.scald) laserDo(p,o,["burn"]); /* seria 65 */
      else if(S.skyH) skyHunt(o); /* seria 125 */
      else if(S.distF) distF(o,S.distF); /* seria 123 */
      else if(S.calm) laserDo(p,o,["asleep"]); /* seria 120 */
      else if(S.healA) healAb(S.healA.self?f:p.act,S.healA.n); /* seria 120 */
      else if(S.curse) pickOne(`Cursed Blast: na którego Pokémona rywala położyć ${S.curse/10} znaczników? (${f.c.n} zostanie pokonany)`,all(o).map(d=>({f:d,c:d.c})),s1=>curseDo(p,o,f,s1.f,S.curse,"Ty"));
      else if(S.juice) pickOne(`${f.c.ab[0].n}: którego Pokémona wyleczyć?`,all(p).filter(g=>g.dmg>0).map(g=>({f:g,c:g.c})),s1=>juiceDo(p,f,s1.f,S.juice,"Ty")); /* seria 67 */
      else if(S.whirl) pickOne(`${f.c.ab[0].n}: który Pokémon z Ławki ma wejść na Aktywnego?`,p.bench.map(g=>({f:g,c:g.c})),s1=>whirlDo(p,P[1-p.i],s1.f,"Ty")); /* seria 79 */
      else if(S.gwing) gwingDo(p,P[1-p.i],f,S.gwing,"Ty"); /* seria 77 */
      else if(S.lovely) lovelyDo(p,S.lovely);
      else if(S.adrena){ const A=S.adrena; pickOne("Z którego Twojego Pokémona zabrać znaczniki obrażeń?",all(p).filter(g=>g.dmg>0).map(g=>({f:g,c:g.c})),s1=>{ const src=s1.f, kM=Math.min(A.n*10,src.dmg); /* zgł. 182146: wybór liczby znaczników */
        const go=k=>pickOne(`Na którego Pokémona rywala przenieść ${k/10} ${k===10?"znacznik":"znaczniki"}?`,(cage("ability")?[o.act]:[o.act,...o.bench]).filter(Boolean).map(g=>({f:g,c:g.c})),s2=>adrenaDo(p,o,{src,tgt:s2.f,k},"Ty"));
        if(kM<=10) return go(kM);
        pickOne("Ile znaczników obrażeń przenieść?",Array.from({length:kM/10},(_,i)=>i+1).reverse().map(i=>({c:Object.assign({},src.c,{n:`${i} ${i===1?"znacznik":"znaczniki"} (${i*10})`,k:src.c.k+"#adr"+i}),i,tx:1})),s3=>go(s3.i*10)); }); }
      else if(S.swopp){ if(o.act&&o.bench.length){ lg&&lg(`… ${nm(o.act.c)} wraca na Ławkę rywala.`); const old=o.act; clearSt(old); lsEnd(old); o.act=null; promote(o,p); o.bench.push(old); } }
      else if(S.sseek){ const c=p.deck[p.deck.length-1]; if(c) ynPick(`${f.c.ab[0].n}: wierzchnia karta talii – ${nm(c)}. Odrzucić ją?`,c,y=>{ /* bugi-b3 */ if(y&&p.deck[p.deck.length-1]===c){ p.discard.push(p.deck.pop()); lg&&lg(`… ${nm(c)} odrzucona.`); } }); } /* seria 112 */
      else if(S.lcharge){ const L=lchL(p,f); if(L.length) pickOne("Którą Energię przyłączyć do Aktywnego?",L.map(c=>({c})),s1=>lchDo(p,s1.c,"Ty")); }
      else if(S.dsd){ dsdDraw(p,"Ty"); if(p.hand.some(Boolean)) pick(`${f.c.ab[0].n}: odłożyć kartę z ręki na spód talii? (nic = nie)`,p.hand.filter(Boolean).map(c=>({c})),0,1,sel=>{ if(sel.length){ p.hand.splice(p.hand.indexOf(sel[0].c),1); p.deck.unshift(sel[0].c); lg&&lg(`… karta na spód talii.`); } }); } /* seria 111 */
      else if(S.xheal){ const L=all(p).filter(g=>g.dmg>0); if(L.length) pickOne("Którego Pokémona wyleczyć?",L.map(g=>({f:g,c:g.c})),s1=>xhealDo(s1.f,S.xheal)); } /* seria 110 */
      else if(S.awings){ draw(p,1); draw(o,1); lg&&lg(`Ty: ${esc(f.c.ab[0].n)} – każdy gracz dobiera kartę.`); }
      else if(S.cinv){ if(o.bench.length&&flip(f.c.ab[0].n)) pickOne("Którego Pokémona rywala wyciągnąć na Aktywnego?",o.bench.map(g=>({f:g,c:g.c})),s1=>{ gustIn(p,o,s1.f); if(o.act&&!S.cinvNC) applyCond(o.act,["confused"]); }); }
      else if(S.awing){ const L=awingL(o); if(L.length) pickOne("Którego Pokémona rywala cofnąć w ewolucji?",L.map(g=>({f:g,c:g.c})),s1=>awingDo(o,s1.f)); } /* seria 108 */
      else if(S.sslime){ const d=o.act; if(d&&flip(f.c.ab[0].n)) pickOne("Jaki stan specjalny nałożyć?",SSL.map(x=>({c:Object.assign({},d.c,{n:x[1],id:"ssl-"+x[0],k:"ssl-"+x[0]}),k:x[0],tx:1})),s1=>sslDo(d,s1.k)); }
      else if(S.theart){ if(thOk(f,S)) thDo(f,S,"Ty"); } /* seria 106 */
      else if(S.bwind){ const L=bwindL(o); if(L.length&&flip(f.c.ab[0].n)) pickOne("Którą Energię rywala odesłać na rękę?",L.map(x=>({c:x})),s1=>bwindDo(o,s1.c)); } /* seria 105 */
      else if(S.gfin){ const L=gfinL(p,f,S); if(L.length) pickOne("Którego Pokémona z kupki odrzuconych położyć na Ławkę?",L.map(x=>({c:x})),s1=>gfinDo(p,s1.c,"Ty")); } /* seria 102 */
      else if(S.hswitch){ const src=all(p).filter(g=>eCards(g).some(x=>x.basicE)); if(src.length&&all(p).length>1) pick("Którą Energię przenieść?",src.flatMap(g=>eCards(g).filter(x=>x.basicE).map(x=>({f:g,c:x}))),1,1,s1=>{ const g=s1[0].f, e=s1[0].c; pickOne(`Do którego Pokémona przenieść ${e.n}?`,all(p).filter(h=>h!==g).map(h=>({f:h,c:h.c})),s2=>moveE(g,s2.f,e,"Ty:")); }); } /* seria 101 */
      else if(S.lunar) lunarUse(p,S,"Ty");
      else if(S.accelDraw){ const k=accel(p,S.accel,f); if(k){ lg&&lg(`… przyłączasz Energię do ${nm(f.c)}.`); const h0=p.hand.length; drawEff(p,S.draw); const dk=p.hand.length-h0; lg&&lg(`… dobierasz ${dk} ${dk===1?"kartę":dk<5?"karty":"kart"}.`); } else lg&&lg("… nie masz na ręce pasującej podstawowej Energii – nic nie dobierasz."); } /* bugi-b1: Teal Dance */
      else if(S.accel&&S.accel.benchOnly){ const A=S.accel; pickOne(`${f.c.n}: na którego Pokémona z Ławki przyłączyć Energię?${A.counters?` (dostanie ${A.counters} znaczniki obrażeń)`:""}`,benchTg(p,A).map(g=>({f:g,c:g.c})),s1=>benchAccel(p,A,f,s1.f,"Ty")); }
/* @if fix_karty2 */
      else if(S.draw&&!S.draw.cond){ if(S.draw.costE){ const i=eCostI(f,S.draw.costE); if(i<0){ lg&&lg("… brak wymaganej Energii na tym Pokémonie."); return; } discE(p,f,f.att[i]); drawEff(p,S.draw); } else if(S.draw.cost){ const L=p.hand.filter(Boolean), kc=S.draw.cost; if(L.length<kc){ lg&&lg("… za mało kart w ręce."); return; } pick(`${f.c.n}: ${S.draw.bot?"którą kartę z ręki położyć pod spód talii?":"które karty z ręki odrzucić?"} (${kc})`,L.map(x=>({c:x})),kc,kc,sel=>{ for(const s1 of sel){ p.hand.splice(p.hand.indexOf(s1.c),1); if(S.draw.bot){ p.deck.unshift(s1.c); lg&&lg(`… kładziesz ${nm(s1.c)} pod spód talii.`); } else { p.discard.push(s1.c); lg&&lg(`… odrzucasz ${nm(s1.c)} z ręki.`); } } drawEff(p,S.draw); /* seria 124 */ }); } /* seria 78: koszt N */ else { const h0=p.hand.length; drawEff(p,S.draw); const dk=p.hand.length-h0; lg&&lg(dk>0?`… dobierasz ${dk} ${dk===1?"kartę":dk<5?"karty":"kart"}.`:`… masz teraz ${p.hand.length} kart na ręce.`); if(S.draw.self){ if(f===p.act) p.act=null; else p.bench.splice(p.bench.indexOf(f),1); p.deck.push(f.c,...(f.under||[]),...f.att,...(f.tool?[f.tool]:[])); shuffleArr(p.deck,r); lg&&lg(`… ${nm(f.c)} wraca do talii.`); } } } else if(S.search){ /* zgł. 160209 */ const ok=x=>x.c==="P"&&(!S.search.hp||(x.hp||999)<=S.search.hp)&&(!S.search.basic||x.stage==="Basic")&&(!S.search.evo||x.stage!=="Basic")&&(!S.search.owner||x.n.startsWith(S.search.owner+" "))&&(!S.search.type||(x.t||[]).includes(S.search.type))&&!(S.search.noRB&&(x.ex||x.mega))&&(!S.search.exOnly||x.ex); const opts=p.deck.filter(x=>x&&ok(x)).map(x=>({c:x})); if(opts.length) pick(`Wybierz Pokémona (do ${S.search.n})`,opts,0,S.search.n,sel=>{ for(const s of sel){ p.deck.splice(p.deck.indexOf(s.c),1); p.hand.push(s.c); } shuffleArr(p.deck,r); }); else shuffleArr(p.deck,r); /* fix_karty2: pusty wynik też tasuje talię (Erika's Tangela) */ }
/* @else */
      else if(S.draw&&!S.draw.cond){ if(S.draw.costE){ const i=eCostI(f,S.draw.costE); if(i<0){ lg&&lg("… brak wymaganej Energii na tym Pokémonie."); return; } discE(p,f,f.att[i]); drawEff(p,S.draw); } else if(S.draw.cost){ const L=p.hand.filter(Boolean), kc=S.draw.cost; if(L.length<kc){ lg&&lg("… za mało kart w ręce."); return; } pick(`${f.c.n}: ${S.draw.bot?"którą kartę z ręki położyć pod spód talii?":"które karty z ręki odrzucić?"} (${kc})`,L.map(x=>({c:x})),kc,kc,sel=>{ for(const s1 of sel){ p.hand.splice(p.hand.indexOf(s1.c),1); if(S.draw.bot){ p.deck.unshift(s1.c); lg&&lg(`… kładziesz ${nm(s1.c)} pod spód talii.`); } else { p.discard.push(s1.c); lg&&lg(`… odrzucasz ${nm(s1.c)} z ręki.`); } } drawEff(p,S.draw); /* seria 124 */ }); } /* seria 78: koszt N */ else { const h0=p.hand.length; drawEff(p,S.draw); const dk=p.hand.length-h0; lg&&lg(dk>0?`… dobierasz ${dk} ${dk===1?"kartę":dk<5?"karty":"kart"}.`:`… masz teraz ${p.hand.length} kart na ręce.`); if(S.draw.self){ if(f===p.act) p.act=null; else p.bench.splice(p.bench.indexOf(f),1); p.deck.push(f.c,...(f.under||[]),...f.att,...(f.tool?[f.tool]:[])); shuffleArr(p.deck,r); lg&&lg(`… ${nm(f.c)} wraca do talii.`); } } } else if(S.search){ /* zgł. 160209 */ const ok=x=>x.c==="P"&&(!S.search.hp||(x.hp||999)<=S.search.hp)&&(!S.search.basic||x.stage==="Basic")&&(!S.search.evo||x.stage!=="Basic")&&(!S.search.owner||x.n.startsWith(S.search.owner+" "))&&(!S.search.type||(x.t||[]).includes(S.search.type))&&!(S.search.noRB&&(x.ex||x.mega))&&(!S.search.exOnly||x.ex); const opts=p.deck.filter(x=>x&&ok(x)).map(x=>({c:x})); if(opts.length) pick(`Wybierz Pokémona (do ${S.search.n})`,opts,0,S.search.n,sel=>{ for(const s of sel){ p.deck.splice(p.deck.indexOf(s.c),1); p.hand.push(s.c); } shuffleArr(p.deck,r); }); }
/* @endif */
      else if(S.swapTop) pickOne(`${f.c.n}: którą kartę z ręki położyć na wierzch talii?`,p.hand.map(x=>({c:x})),s1=>{ const top=p.deck.pop(); p.hand.splice(p.hand.indexOf(s1.c),1); p.deck.push(s1.c); if(top) p.hand.push(top); lg&&lg(`Kładziesz ${nm(s1.c)} na wierzch talii i bierzesz ${top?nm(top):"nic"}.`); });
      else if(S.tutor&&S.tutor.top){ const T2=S.tutor, ok=x=>tutOk(T2,x); const opts=p.deck.filter(x=>x&&ok(x)).map(x=>({c:x})).sort((a,b)=>a.c.n.localeCompare(b.c.n));
        if(!opts.length){ lg&&lg("W talii nie ma pasujących kart."); shuffleArr(p.deck,r); } else pick(`${f.c.n}: wybierz kartę na wierzch talii (do ${T2.n})`,opts,0,T2.n,sel=>{ const picked=[]; for(const s of sel){ const k=p.deck.indexOf(s.c); if(k>=0){ p.deck.splice(k,1); picked.push(s.c); } } shuffleArr(p.deck,r); for(const x of picked) p.deck.push(x); lg&&lg(picked.length?`Kładziesz na wierzch talii: ${picked.map(nm).join(", ")}.`:"Nie wybierasz karty."); }); }
      else if(S.tutor&&!S.tutor.top){ const T2=S.tutor, ok=x=>tutOk(T2,x); const opts=p.deck.filter(x=>x&&ok(x)).map(x=>({c:x})).sort((a,b)=>a.c.n.localeCompare(b.c.n));
        if(!opts.length){ lg&&lg("W talii nie ma pasujących kart."); shuffleArr(p.deck,r); } else pick(`${f.c.n}: wybierz kartę z talii (do ${T2.n})`,opts,0,T2.n,sel=>{ for(const s of sel){ p.deck.splice(p.deck.indexOf(s.c),1); p.hand.push(s.c); } shuffleArr(p.deck,r); lg&&lg(sel.length?`Bierzesz: ${sel.map(s=>nm(s.c)).join(", ")}.`:"Nic nie bierzesz."); }); }
      else if(S.esearch) eFetch(p,S.esearch); else if(S.dig){ const top=(S.dig.bottom?p.deck.slice(0,S.dig.look):p.deck.slice(-S.dig.look)).filter(x=>digOk(S.dig,x)); pick(`Oglądasz ${S.dig.look} kart – weź do ${S.dig.k}`,top.map(x=>({c:x})),0,S.dig.k,sel=>{ if(S.dig.pt){ const f1=digPT(S.dig); sel=sel.filter(s=>f1(s.c)); } for(const s of sel){ p.deck.splice(p.deck.lastIndexOf(s.c),1); p.hand.push(s.c); } shuffleArr(p.deck,r); lg&&lg(sel.length?`Bierzesz: ${sel.map(s=>nm(s.c)).join(", ")}.`:"Nie bierzesz żadnej karty."); }); }
      else if(S.accel) { if(S.accel.often) f.used=-1; const A=S.accel, tg=A.self?[f]:accTg(p,A), go=g=>{ const k=accel(p,A,g,true); lg&&lg(`Przyłączono ${k} Energii.`); }; if(tg.length>1) pickOne(`${f.c.n}: do którego Pokémona przyłączyć Energię?`,tg.map(g=>({f:g,c:g.c})),s1=>go(s1.f)); else go(tg[0]||null); } }
/* @if fix_fossil */
    else if(a.k==="fossil") fosOut(p,a.f,"Ty"); else if(a.k==="retreat"){ const cost=rcOf(p.act); for(let k=0;k<cost;k++){ const c=p.act.att.pop(); if(c) p.discard.push(c); } p.act.e=p.act.att.flatMap(c=>provOn(c,p.act.c)); p.ret=T; clearSt(p.act); lsEnd(p.act); p.bench.splice(p.bench.indexOf(a.f),1); (lsEnd(p.act),p.bench.push(p.act)); p.act=a.f; lg&&lg(`Ty: wycofujesz się, Aktywny teraz ${nm(a.f.c)}.`); proseFx(p,a.f); }
/* @else */
    else if(a.k==="retreat"){ const cost=rcOf(p.act); for(let k=0;k<cost;k++){ const c=p.act.att.pop(); if(c) p.discard.push(c); } p.act.e=p.act.att.flatMap(c=>provOn(c,p.act.c)); p.ret=T; clearSt(p.act); lsEnd(p.act); p.bench.splice(p.bench.indexOf(a.f),1); (lsEnd(p.act),p.bench.push(p.act)); p.act=a.f; lg&&lg(`Ty: wycofujesz się, Aktywny teraz ${nm(a.f.c)}.`); proseFx(p,a.f); }
/* @endif */
    else if(a.k==="attack"){ doAttack(p,o,atkL(p.act)[a.ai]); return "end"; }
    afterHuman(); return true; }
  function doAttack(p,o,aSel){ const f=p.act; if(!f||!o.act) return; const s=stOf(f); if(p.lastAtk&&p.lastAtk.T!==T) p.prevAtk=p.lastAtk; p.lastAtk={T,f,anc:LAB_ANC.test(f.c.n),n:aSel&&aSel.n}; /* seria 79 */
    if(s.sp==="confused"&&!flip("dezorientacja")){ const cx=stOf(f).cnfX||30; f.dmg+=cx; lg&&lg(`${nm(f.c)} jest zdezorientowany – reszka, ${cx} obrażeń dla siebie, atak przepada.`); if(f.dmg>=hpOf(f)) ko(o,p,f); return; }
    attack(p,o,aSel); }
  return {rul:RUL,P,get T(){return T},get STAD(){return STAD},get cur(){return cur},get first(){return first},get over(){return OVER},get pend(){return PEND},
    botAdvice:i=>{ const p=P[i], o=P[1-i], fT=T===1, at=attacker(p), sb=p.sup===T?null:supBest(p,o,fT), g=gustPlan(p,o), b=p.act&&o.act?bestAtk(p.act,p,o):null;
      return {e:at?at.c.n:null,eAct:!!at&&at===p.act,sup:sb&&sb.best&&sb.bv>p.W.sMin?sb.best.n:null,gust:g?g.c.n:null,sw:wantSwitch(p,o),atk:b&&b.a?b.a.n:null,ko:!!(b&&b.ko),bench:p.bench.length,pz:p.prizes.length,opz:o.prizes.length,T}; },
    audit:K=>{ const p=P[cur], k0=p.S.lookK, out={}; try{ p.S.lookK=K; AUDM=1; for(const [nm,off] of [["A",0],["B",0x5bd1e995]]){ AUDR=[]; AUDOFF=off; laChoose(p); out[nm]=AUDR; } } finally{ AUDM=0; AUDR=null; AUDOFF=0; p.S.lookK=k0; } return out; },
/* @if !cf11 */
    setupSide,finishSetup,startTurn,botTurn,endTurn,legal,act,choose,checkWin,benchChecks,isBasic,isSetA,hpOf,rcOf,stOf,atkInfo,eachCnt,dmgOf,all,ST_PL,
/* @else */
    setupSide,finishSetup,startTurn,botTurn,endTurn,legal,reqWhy:fxReqWhy,fxTrainer,act,choose,checkWin,benchChecks,isBasic,isSetA,hpOf,rcOf,stOf,atkInfo,eachCnt,dmgOf,all,ST_PL,
/* @endif */
    setActor:i=>{H=i; ACTR=i;}, rngN:()=>rN, laSt:()=>LA_ST, rngTo:n=>{ while(rN<n) r(); }, autoChoose:()=>{ const P0=PEND; if(!P0) return; const p=P[H]; const sc=P0.options.map((o,i)=>({i,v:o.f?(o.f===p.act?0:(bestAtk(o.f,p,P[1-H])||{x:0}).x+(o.f.c.hp||0)/10):cVal(p,o.c)})).sort((a,b)=>b.v-a.v);
      const n=Math.max(P0.min,Math.min(P0.max,sc.filter(x=>x.v>0).length||P0.min)); choose(sc.slice(0,n).map(x=>x.i)); },
/* @if bot_worker */
    planRec:on=>{ PLrec=on?[]:null; }, planGet:()=>PLrec, planSet:l=>{ PLin=l&&l.length?{l,i:0,bad:false}:null; }, planSt:()=>({n:PLn,b:PLb}),
/* @endif */
    sqSt:()=>SQ_ST, sqCands:(pi,cap,d)=>{ const S0=laSnap(); try{ return sqCands(S0,pi,[],((seed|0)^Math.imul(T+1,0x9E3779B1))|0,P[pi],cap,d); } finally{ laLoad(S0); } }, valFeat:(i,v)=>valFeat(i,v), laEval:i=>laEval(i), akcjeLegalne:i=>akcjeLegalne(i), wykonaj:a=>wykonaj(a), stanGry:w=>stanGry(w), claudeView:(i)=>claudeView(i), stadium:()=>STAD?{c:STAD.c,c2:STAD.c2,o:P.indexOf(STAD.p)}:null, setStad:(c,i)=>{ STAD=c?{c,p:P[i||0]}:null; }, /* seria 76: testy */ benchMax:i=>benchMax(P[i])};
  /* R1 stan gry jako dane (v:1). widok = 0/1 (ukrywa rękę rywala tego gracza) albo null (pełny). Czyste: bez r(), lg() i zmian stanu. */
  function stanGry(widok){
    const kar=c=>c?{n:c.n,k:c.k,c:c.c,r:(c.c==="P"?c.stage:c.sub)||null}:null;
/* @if cf11 */
    const stR=f=>{ const q=f.st; if(!q||!(q.sp||q.poison||q.burn)) return []; if(f.e&&f.e.length&&FG35()||bubbly(f)||RUL35.stAny(f)) return []; return [q.sp,q.poison&&"poison",q.burn&&"burn"].filter(Boolean); }; // jak stOf, ale bez zapisu
/* @else */
    const stR=f=>{ const q=f.st; if(!q||!(q.sp||q.poison||q.burn)) return []; if(f.e&&f.e.length&&stadIs("Festival Grounds")||bubbly(f)) return []; return [q.sp,q.poison&&"poison",q.burn&&"burn"].filter(Boolean); }; // jak stOf, ale bez zapisu
/* @endif */
    const koszt=(f,a)=>{ const z=(f.c.at||[]).find(x=>x&&x.n===a.n); if(z&&Array.isArray(z.cost)) return z.cost.slice(); const k=[]; for(const [t,n] of Object.entries(a.need||{})) for(let i=0;i<n;i++) k.push(t); while(k.length<(+a.cost||0)) k.push("Colorless"); return k; };
    const mon=(f,p,o)=>{ if(!f) return null; const hp=hpOf(f), inf=atkInfo(f,p,o), A=f===p.act;
      return {poz:A?"A":"L"+(p.bench.indexOf(f)+1),n:f.c.n,k:f.c.k,etap:f.c.stage||null,typ:(f.c.t||[]).slice(),pz:Math.max(0,hp-f.dmg),pz_max:hp,obrazenia:f.dmg,energie:(f.e||[]).slice(),energia_karty:(f.att||[]).filter(Boolean).map(c=>c.n),tool:f.tool?f.tool.n:null,stany:stR(f),
        w_grze_od_tury:f.in,ewolucja_w_turze:f.ev,ex:!!f.c.ex,mega:!!f.c.mega,nagrody_za_ko:f.c._prizes||1,wycofanie_koszt:rcOf(f),slabosc:(f.c.w||[]).map(w=>w.type),odpornosc:(f.c.r||[]).map(w=>w.type),
        zdolnosci:(f.c.ab||[]).filter(a=>a&&a.n).map(a=>({n:a.n,typ:a.ty||null,uzyta:f.used===T})),
        ataki:inf.map(i=>({n:i.a.n,koszt:koszt(f,i.a),brakuje:eNeed(f,i.a),moze_teraz:!!i.ok,obrazenia_szac:i.x==null?0:+i.x||0,ko:!!i.ko}))}; };
    const flagi=p=>{ const F={supporter:p.sup===T,energia:p.att===T,wycofanie:p.ret===T,stadion:p.stad===T,academy:p.acad===T,bez_itemow:p.noItem===T,bez_ewolucji:p.noEvo===T,bez_stadionu:p.noStad===T}, inne=[];
      for(const k of ["koNT","restP","ahit","koT","tkT","frigT","xer","spk","surfB","gtT","fact","prism","mgT","levT","ccT","lustT","briar","quake","lum","trT","amaT","lumEnd"]) if(p[k]===T) inne.push(k); F.inne=inne; return F; };
    const gracz=(p,o)=>{ const A=mon(p.act,p,o), B=p.bench.map(f=>mon(f,p,o)), M=[A].concat(B).filter(Boolean); const priv=widok==null||widok===p.i;
      const best=m=>m.ataki.filter(a=>a.moze_teraz).sort((x,y)=>y.obrazenia_szac-x.obrazenia_szac)[0];
      const teraz=M.filter(m=>m.ataki.some(a=>a.moze_teraz)).map(m=>{ const a=best(m); return {poz:m.poz,n:m.n,atak:a.n,obr:a.obrazenia_szac}; });
      const nast=M.filter(m=>m.ataki.some(a=>a.brakuje===1)).map(m=>{ const a=m.ataki.filter(a=>a.brakuje===1).sort((x,y)=>y.obrazenia_szac-x.obrazenia_szac)[0]; return {poz:m.poz,n:m.n,atak:a.n,obr:a.obrazenia_szac}; });
      let ko=null; if(p.act&&o.act){ const R=atkInfo(o.act,o,p), hl=hpOf(p.act)-p.act.dmg, okR=R.filter(i=>i.ok); ko={rywal_bije_ko_teraz:okR.some(i=>i.x>=hl&&i.x>0),rywal_obr_max:okR.reduce((m,i)=>Math.max(m,+i.x||0),0),rywal_bije_ko_z_1_energia:threat(o,p.act)>=hl&&hl>0,pz_aktywnego:hl}; }
      return {i:p.i,nazwa_talii:p.name,nagrody_zostalo:p.prizes.length,nagrody_wziete:p.taken,talia_n:p.deck.length,reka_n:p.hand.filter(Boolean).length,reka:priv?p.hand.filter(Boolean).map(kar):null,odrzucone:p.discard.filter(Boolean).map(kar),zagubione:[],
        flagi:flagi(p),aktywny:A,lawka:B,gotowi_napastnicy:{teraz,nast_tura:nast},ko_zagrozenie:ko}; };
    const g0=gracz(P[0],P[1]), g1=gracz(P[1],P[0]);
    return {v:1,widok:widok==null?null:widok,tura:T,kolej:cur,zaczynal:first,koniec:OVER?{w:OVER.w,why:OVER.why||null}:null,flagi_kolej:(cur===0?g0:g1).flagi,
      stadion:STAD?{n:STAD.c.n,k:STAD.c.k,wlasciciel:P.indexOf(STAD.p)}:null,gracze:[g0,g1],nagrody_roznica:P[0].taken-P[1].taken,oczekuje:PEND?{tytul:PEND.title||null,min:PEND.min,max:PEND.max}:null}; }
  /* R3a: legalne akcje także dla bota (ta sama ścieżka co człowiek: legal()/act()). Pola dodatkowe: karta (nazwa karty z ręki), cel (nazwa Pokémona), karta2 (Rare Candy: Stage 2). */
  function akcjeLegalne(i){ if(i==null) i=cur; if(OVER||PEND||i!==cur) return []; const h=H; H=i; let L; try{ L=legal(); } finally{ H=h; }
    const p=P[i]; for(const a of L){ const c=a.hi!=null?p.hand[a.hi]:null; a.karta=c?c.n:null; a.cel=a.f?a.f.c.n:null; if(a.s2!=null&&p.hand[a.s2]) a.karta2=p.hand[a.s2].n; } return L; }
  function bwCardPot(c){ if(!c||c.c!=="P") return 0; let m=0; for(const a of c._atks||[]){ const fx=atkFx(a), x=fx.perHand?fx.perHand*6:fx.perOH?fx.perOH*5:fx.perEAll?fx.perEAll*4:fx.copy?150:fx.salvo?fx.salvo.n*fx.salvo.d:fx.tt?50:fx.koCond?150:fx.koSix?100:fx.hack?15:fx.memLock?20:(a.eff||0); if(x>m) m=x; } return m; }
  function bwScoreF(p,oppP,f,ti){
    const isEnemy=!!(f&&(f===oppP.act||oppP.bench.includes(f)));
    const rem=Math.max(0,hpOf(f)-f.dmg), pz=f.c._prizes||1, hasAb=(f.c.ab||[]).some(a=>a&&a.ty==="Ability");
    if(isEnemy){
      if(/wyciągn|zamień|aktywn|switch|gust|active/i.test(ti)){
        const ba=p.act?bestAtk(p.act,p,oppP,f):null, ko=!!(ba&&ba.x>=rem&&rem>0);
        return (ko?pz*400+200:Math.min(ba?ba.x:0,rem)*0.5)+Math.max(0,300-rem)*0.3+rcOf(f)*25+(hasAb?60:0)+f.e.length*40+pz*30;
      }
      const oppBa=bestAtk(f,oppP,p), isDiscE=/energi/i.test(ti)&&/odrzuc|odrzuć|discard|usuń|remove/i.test(ti);
      if(isDiscE) return f.e.length*120+(oppBa?oppBa.x+(oppBa.ko?300:0):0)+potential(f)*0.6+pz*40+(f===oppP.act?30:0);
      let koEst=rem>0&&rem<=30, m;
      if(/pokonaj|knock out/i.test(ti)) koEst=true;
      else if((m=ti.match(/(\d+)\s*obraż/i))) koEst=rem>0&&+m[1]>=rem;
      else if((m=ti.match(/(\d+)\s*znacznik/i))) koEst=rem>0&&(+m[1]*10)>=rem;
      return (koEst?pz*500:0)+f.e.length*80+(oppBa?oppBa.x+(oppBa.ko?200:0):0)+potential(f)*0.4+pz*60+Math.max(0,250-rem)*0.3+(hasAb?40:0);
    }
    if(/ulecz|lecz|heal|usuń.*obraż/i.test(ti)) return f.dmg>0?f.dmg*(1+f.dmg/Math.max(1,hpOf(f)))+(f===p.act?120:0)+pz*40:0;
    if(/przyłącz|dołącz|przenieś.*energ|komu.*energ|attach|energy/i.test(ti)&&!/z którego|from which/i.test(ti)){
      const ta=topAtk(f,p), need=ta?eNeed(f,ta):99, maxNeed=atks(f).reduce((m,a)=>Math.max(m,eNeed(f,a)),0);
      const pot=potential(f), isAtt=f===attacker(p), isAct=f===p.act, inL=li(p,f.c)>=0;
      const scalesE=atks(f).some(a=>{ const fx=atkFx(a); return fx.perE||fx.perEAll||fx.perEBoth; });
      if(need===1) return 400+pot*0.6+(isAtt?180:0)+(isAct?100:0)+(inL?40:0);
      if(need>0&&need<99) return Math.max(10,220-need*35+pot*0.5+(isAtt?150:0)+(isAct?80:0)+(inL?40:0));
      if(maxNeed>0||scalesE) return 30+pot*0.2+(isAtt?40:0)+(isAct?20:0)+(scalesE?25:0);
      return 0;
    }
    const isSwapAct=/zamień|zamienić|na aktywnego|na twojego aktywnego|switch|active|ławk/i.test(ti)&&!/dostaje.*obraż|obrażeń/i.test(ti);
    if(isSwapAct&&f===p.act) return 0;
    const ba=bestAtk(f,p,oppP);
    return (ba?ba.x+(ba.ko?500:0):0)+rem/10+potential(f)*0.2;
  }
  function bwCardVal(p,oppP,c,od,tpk,dqq,inPlayN){
    if(!c) return 0;
    if(!od&&tpk&&seekV(p,oppP,p.act,c)>0) return 1e5+seekV(p,oppP,p.act,c);
    const R=c._roles||[], S=c._S||{}, isEvoMatch=c.c==="P"&&((c.ev&&inPlayN.has(c.ev))||(c.stage==="Stage 2"&&p.hand.some(x=>x&&x._S&&x._S.candy)&&all(p).some(g=>g.c.stage==="Basic"&&candyBase(p,c)===g.c.n)));
    if(od){
      let v=sqTutFallback(p,c);
      if(c.ace) v+=8;
      if(R.includes("gust")) v+=5;
      if(R.includes("recover")||S.recover||S.reshuf) v+=4;
      if(isEvoMatch) v+=5;
      if(dqq&&dcFit(dqq,c)) v-=25;
      if(c.c==="E"){
        const fAtt=attacker(p), wantE=!!fAtt&&eNeed(fAtt,topAtk(fAtt,p))>0, eCnt=p.hand.filter(x=>x&&x.c==="E").length;
        if(wantE&&eCnt===1) v+=1.5;
        else if(!wantE) v-=1.2+(eCnt>1?(eCnt-1)*0.8:0);
        else v-=(eCnt-1)*1.5;
      } else {
        const dup=p.hand.filter(x=>x&&x.n===c.n).length;
        if(dup>=2) v-=(dup-1)*2.5;
        if(c.c==="P"&&c.stage==="Basic"&&!isEvoMatch&&li(p,c)<0&&!wanted(p).includes(c.n)&&!(c.ab||[]).some(a=>a&&a.ty==="Ability")&&!R.length) v-=1;
      }
      return v;
    }
    const v0=cVal(p,c);
    let v=sqTutFallback(p,c);
    if(c.c==="P"){
      if(v0===0&&isEvoMatch) v+=4;
      else if(v0===0&&li(p,c)>=0) v+=1.5;
      const abTxt=(c.ab||[]).map(a=>a&&a.e||"").join(" ");
      if(R.includes("draw")||S.draw||/draw \d+|draw cards/i.test(abTxt)) v+=0.6;
      if(R.includes("searchP")||S.search||S.tutor||/search your deck/i.test(abTxt)) v+=0.5;
      if(R.includes("accel")||(S.accel&&!S.accel.self)||/attach .*Energy.*from your/i.test(abTxt)) v+=0.5;
      else if((c.ab||[]).some(a=>a&&a.ty==="Ability")) v+=0.2;
      v+=Math.min(bwCardPot(c),300)/1000+(c.hp||0)/10000;
    } else if(c.c==="T"){
      if(c.ace) v+=1.2;
      if(R.includes("gust")) v+=0.4;
      if(R.includes("recover")||S.recover||S.reshuf) v+=0.3;
    }
    return v;
  }
  function botWybor(){ const P0=PEND; if(!P0) return; const p=P[H], ti=P0.title||"";
    if(p.W&&p.W.bwV>=1){
      const oppP=P[1-H], fromDisc=bwIsFromDiscard(ti), od=bwIsOd(ti);
      const tpk=p.W.sqV===2&&/wierzch/i.test(ti)&&all(p).some(f=>atkL(f).some(a=>atkFx(a).seek)), dcn=p.W.sqFix&&od?dcNeed(p):0, dqq=dcn?dcQ(p):null;
      const inPlayN=new Set(all(p).map(g=>g.c.n));
      const sc=P0.options.map((o,i)=>({i,v:o.f?bwScoreF(p,oppP,o.f,ti):bwCardVal(p,oppP,o.c,od,tpk,dqq,inPlayN)})).sort((a,b)=>od?a.v-b.v:b.v-a.v);
      const n=od?P0.min:fromDisc?Math.max(P0.min,Math.min(P0.max,P0.options.length)):Math.max(P0.min,Math.min(P0.max,sc.filter(x=>x.v>0).length||P0.min));
      choose(sc.slice(0,n).map(x=>x.i)); return;
    }
    const od=/odrzuc|Odrzuć|spód|wtasow/i.test(ti);
    const tpk=p.W.sqV===2&&/wierzch/i.test(ti)&&all(p).some(f=>atkL(f).some(a=>atkFx(a).seek)), dcn=p.W.sqFix&&od?dcNeed(p):0, dqq=dcn?dcQ(p):null;
    const cv=c=>od?(cVal(p,c)+(p.W.sqFix&&c&&c.c==="E"?1:0)-(dqq&&dcFit(dqq,c)?25:0)):(tpk&&seekV(p,P[1-H],p.act,c)>0?1e5+seekV(p,P[1-H],p.act,c):(p.W.sqFix?sqTutFallback(p,c):cVal(p,c)));
    const sc=P0.options.map((o,i)=>({i,v:o.f?(o.f===p.act?0:(bestAtk(o.f,p,P[1-H])||{x:0}).x+(o.f.c.hp||0)/10):cv(o.c)})).sort((a,b)=>od?a.v-b.v:b.v-a.v);
    const n=od?P0.min:Math.max(P0.min,Math.min(P0.max,sc.filter(x=>x.v>0).length||P0.min)); choose(sc.slice(0,n).map(x=>x.i)); }
  function wykonaj(a){ const i=cur, h=H; H=i; try{ const b=legal().find(x=>x.id===a.id&&x.k===a.k&&x.label===a.label); if(!b) return false; const res=act(b.id); for(let n=0;PEND&&n<60;n++) botWybor(); return res; } finally{ H=h; } }
  function claudeView(i){ const p=P[i], o=P[1-i], fx=f=>f?{n:f.c.n,hp:hpOf(f)-f.dmg,maxhp:hpOf(f),energia:f.e,narzedzie:f.tool?f.tool.n:null,stan:Object.entries(stOf(f)).filter(([k,v])=>v&&k!=="parT").map(([k,v])=>k==="sp"?v:k),ataki:(f.c._atks||[]).map(a=>({nazwa:a.n,koszt:a.cost,obrazenia:a.base})),
      slabosc:(f.c.w||[]).map(w=>w.type),odpornosc:(f.c.r||[]).map(w=>w.type),ucieczka:rcOf(f),nagrody_za_pokonanie:f.c._prizes||1,zdolnosc:f.c.ab&&f.c.ab[0]?f.c.ab[0].n+": "+(f.c.ab[0].e||""):null}:null;
    return {tura:T,ty:{talia:p.name,aktywny:fx(p.act),lawka:p.bench.map(fx),reka:p.hand.filter(Boolean).map(c=>c.n+(c.c==="T"?` [${c.sub}]`:c.c==="E"?" [Energia]":` [${c.stage}]`)),kart_w_talii:p.deck.length,nagrody_pozostale:6-p.taken,odrzucone:p.discard.length,przylaczyles_energie:p.att===T,zagrales_supportera:p.sup===T},
      rywal:{talia:o.name,aktywny:fx(o.act),lawka:o.bench.map(fx),reka:o.hand.length,kart_w_talii:o.deck.length,nagrody_pozostale:6-o.taken}}; }
}
/* R1: stan gry jako dane – globalne pomocniki (UI zgłoszenia, boty-node, gym-stan.html, Claude) */
function stanGry(g,widok){ return g.stanGry(widok); }
function stanOdtworz(rep,o){ o=o||{}; const R=rep&&rep.rec; if(!R||!R.decks||!R.decks[0]||!R.decks[1]) return {blad:"brak rec"};
  const A=duelSide(R.decks[0]), B=duelSide(R.decks[1]); A.W=B.W=Object.assign({},BOTW_DEF,R.bw||{}); if(R.bwB) B.W=Object.assign({},BOTW_DEF,R.bwB); B.look=R.lookB!=null?R.lookB:(R.lvl==="trudny"?1:0);
  const L=[], G=makeGame(A,B,R.seed,L,R.opt||{human:0}), tury=[], w=o.widok==null?null:o.widok, n=o.do!=null?Math.min(o.do,R.calls.length):R.calls.length; let err=null, i=0;
  try{ for(;i<n;i++){ const c=R.calls[i]; if(o.tury&&c[0]==="endTurn") tury.push({i,kiedy:"koniec",ln:L.length,stan:G.stanGry(w)}); gpRecRun(G,c); if(o.tury&&c[0]==="startTurn") tury.push({i:i+1,kiedy:"poczatek",ln:L.length,stan:G.stanGry(w)}); } }catch(e){ err=e; }
  return {G,log:L,stan:G.stanGry(w),tury,blad:err?String(err&&err.message||err):null,krokow:i,razem:R.calls.length}; }
const STAN_SYM={Psychic:"P",Water:"W",Fire:"R",Grass:"G",Lightning:"L",Fighting:"F",Darkness:"D",Metal:"M",Dragon:"N",Fairy:"Y",Colorless:"C"};
function stanTekst(s,ja){ ja=ja==null?(s.widok==null?0:s.widok):ja; const me=s.gracze[ja], op=s.gracze[1-ja], sy=a=>(a||[]).map(t=>STAN_SYM[t]||t[0]).join(","), L=[];
  const mon=m=>{ if(!m) return "—"; const gt=m.ataki.filter(a=>a.moze_teraz).sort((x,y)=>y.obrazenia_szac-x.obrazenia_szac)[0];
    return `${m.n} ${m.pz}/${m.pz_max}${m.energie.length?` [${sy(m.energie)}]`:""}${m.tool?` +${m.tool}`:""}${m.stany.length?` (${m.stany.join(",")})`:""}${gt?` – ${gt.n} gotowy (${gt.obrazenia_szac})`:m.ataki.some(a=>a.brakuje===1)?" – brakuje 1 En.":""}`; };
  const kto=i=>i===ja?"Ty":"Rywal", fl=s.gracze[s.kolej].flagi;
  L.push(`Tura ${s.tura} – kolej: ${kto(s.kolej)}${s.koniec?" (KONIEC, wygrywa "+kto(s.koniec.w)+")":""}. Nagrody do wzięcia: Ty ${me.nagrody_zostalo}, Rywal ${op.nagrody_zostalo}.`+(s.stadion?` Stadion: ${s.stadion.n} (${kto(s.stadion.wlasciciel)}).`:""));
  L.push(`Flagi tury (${kto(s.kolej)}): Supporter ${fl.supporter?"tak":"nie"}, Energia ${fl.energia?"tak":"nie"}, Wycofanie ${fl.wycofanie?"tak":"nie"}, Stadion ${fl.stadion?"tak":"nie"}.`+(s.oczekuje?` Czeka wybór: ${s.oczekuje.tytul||"?"}.`:""));
  for(const [pl,nm] of [[me,"Ty"],[op,"Rywal"]]){ L.push(`${nm} (${pl.nazwa_talii}): Aktywny ${mon(pl.aktywny)}`); pl.lawka.forEach((m,i)=>L.push(`  Ławka ${i+1}: ${mon(m)}`));
    L.push(`  Ręka ${pl.reka_n}${pl.reka?": "+pl.reka.map(c=>c.n).join(", "):""}; talia ${pl.talia_n}, odrzucone ${pl.odrzucone.length}.`); }
  if(me.ko_zagrozenie&&me.ko_zagrozenie.rywal_bije_ko_teraz) L.push("Zagrożenie: Aktywny rywala bije KO Twojego Aktywnego."); else if(me.ko_zagrozenie&&me.ko_zagrozenie.rywal_bije_ko_z_1_energia) L.push("Zagrożenie: z 1 Energią rywal bije KO Twojego Aktywnego.");
  if(op.ko_zagrozenie&&op.ko_zagrozenie.rywal_bije_ko_teraz) L.push("Szansa: Twój Aktywny bije KO Aktywnego rywala.");
  return L.slice(0,25).join("\n"); }
function duelGame(A,B,seed,log){ const G=makeGame(A,B,seed,log); if(G.over) return G.over; for(const p of G.P) G.setupSide(p); G.finishSetup();
  while(!G.over){ G.startTurn(); if(G.over) break; G.botTurn(); G.endTurn(); } return G.over; }
function duelMany(A,B,n,seed){ const res={n,w:[0,0],d:0,why:{prizes:0,nopoke:0,deck:0,time:0},T:0,firstW:0,firstN:0};
  for(let i=0;i<n;i++){ const g=duelGame(A,B,(seed||1)+i*7919); if(g.w<0) res.d++; else res.w[g.w]++; res.why[g.why]=(res.why[g.why]||0)+1; res.T+=g.T; if(g.w===g.first) res.firstW++; }
  res.T/=n; return res; }
