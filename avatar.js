'use strict';
/* ============================================================
   인물 그림과 배경 그림 만들기 (모두 SVG로 그린다)
   - 표정 8가지, 얼굴 각도(좌우·위아래·기울기), 나이대·성별·옷
   - 상황별 배경 15가지
   ============================================================ */

/* 표정: 눈썹 안쪽(bi)·바깥쪽(bo) 높이, 눈썹 굽이(bc), 눈 모양, 입 모양 */
const EXPRS={
  neutral:  {n:'무표정',    e:'😐', bi:0,   bo:0,  bc:-2, eye:'open',   m:'flat'},
  smile:    {n:'웃음',      e:'🙂', bi:-2,  bo:0,  bc:-5, eye:'open',   m:'smile', blush:1},
  grin:     {n:'활짝 웃음', e:'😄', bi:-4,  bo:-2, bc:-6, eye:'happy',  m:'grin',  blush:1},
  angry:    {n:'화남',      e:'😠', bi:10,  bo:-5, bc:1,  eye:'narrow', m:'frown'},
  annoyed:  {n:'짜증',      e:'😒', bi:5,   bo:0,  bc:0,  eye:'narrow', m:'skew'},
  sad:      {n:'슬픔',      e:'😢', bi:-8,  bo:5,  bc:-1, eye:'low',    m:'frown'},
  worried:  {n:'걱정',      e:'😟', bi:-6,  bo:3,  bc:-3, eye:'open',   m:'wavy'},
  surprised:{n:'놀람',      e:'😮', bi:-10, bo:-9, bc:-7, eye:'wide',   m:'o'}
};
const AGE_K={student:'학생', adult:'어른', senior:'어르신'};
const OUTFITS={uniform:'교복', casual:'편한 옷', apron:'가게 앞치마', suit:'정장', coat:'의사 가운', work:'작업 조끼'};

function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const pickOf=(v,arr)=>arr[Math.floor(v*arr.length)%arr.length];
const clampN=(v,a,b)=>Math.max(a,Math.min(b,isFinite(v)?v:0));

/* 씨앗 번호(seed)로 피부·머리 모양·옷 색을 정한다. 「다른 모습」을 누르면 씨앗이 바뀐다. */
function lookOf(w){
  const r=rng(w.seed||1), v=[r(),r(),r(),r(),r(),r()], male=w.gender==='m', old=w.age==='senior', kid=w.age==='student';
  return {male, old, kid,
    skin: pickOf(v[0],[['#f6d2b4','#e3b594'],['#f0c6a2','#d9a781'],['#e8b88f','#cf9a70'],['#fadcc4','#e9bfa2']]),
    hairC: old ? pickOf(v[1],['#a9abb0','#8d8f96','#c4c5c9']) : pickOf(v[1],['#1f1a17','#2b211c','#3a2a20','#15171c']),
    hair: male ? (old ? pickOf(v[2],['bald','short','part']) : pickOf(v[2],['short','part','curly','short']))
               : (old ? pickOf(v[2],['bob','bun','curly']) : pickOf(v[2],['bob','long','bun','pony','long'])),
    glasses: w.glasses===true||w.glasses===false ? w.glasses : v[3]<(old?.5:.2),
    c1: pickOf(v[4],['#3f7cac','#5a9367','#c8553d','#7d5ba6','#d9903d','#2f8f9d']),
    c2: pickOf(v[5],['#7a1f2b','#1f3a5f','#8a6d1f','#2e7d5b'])};
}

/* 인물 그림. w: 인물 설정, o.expr: 표정 덮어쓰기, o.attrs: 다른 SVG 안에 넣을 때 위치·크기 */
function avatarSVG(w,o={}){
  const L=lookOf(w), X=EXPRS[o.expr||w.expr]||EXPRS.neutral, [sk,sd]=L.skin, hc=L.hairC, ink='#2a2422', lip='#9a4038';
  const yaw=clampN(+w.yaw,-35,35), pit=clampN(+w.pitch,-20,20), tilt=clampN(+w.tilt,-15,15);
  const rad=d=>d*Math.PI/180, th=rad(yaw), s=Math.sin(th), cx=200, cy=185, R=70, py=Math.sin(rad(pit))*42;
  /* 얼굴을 둥근 기둥으로 보고, 가운데에서 phi도 떨어진 곳의 가로 위치와 가로 줄어듦을 구한다 */
  const fx=phi=>cx+R*Math.sin(th+rad(phi)), fk=phi=>Math.max(.25,Math.cos(th+rad(phi))/Math.cos(rad(phi)));
  const f=n=>(+n).toFixed(1), hs=s*16, hy=py*.45;

  /* 머리카락 */
  let back='', front='';
  const cap=`<path d="M114 192C104 92 160 74 200 74C240 74 296 92 286 192C283 152 ${f(262+hs)} ${f(126+hy)} ${f(200+hs)} ${f(126+hy)}C${f(138+hs)} ${f(126+hy)} 117 152 114 192Z" fill="${hc}"/>`;
  const part=`<path d="M114 192C104 92 160 74 200 74C240 74 296 92 286 192C283 158 ${f(270+hs)} ${f(134+hy)} ${f(240+hs)} ${f(116+hy)}C${f(206+hs)} ${f(152+hy)} ${f(146+hs)} ${f(150+hy)} 119 ${f(152+hy)}C116 166 114 180 114 192Z" fill="${hc}"/>`;
  if(L.hair==='short') front=cap;
  if(L.hair==='part') front=part;
  if(L.hair==='curly'){
    let c=''; for(let k=0;k<=8;k++){const a=Math.PI+k*Math.PI/8;c+=`<circle cx="${f(200+84*Math.cos(a))}" cy="${f(160+76*Math.sin(a))}" r="25" fill="${hc}"/>`;}
    front=cap+c; if(!L.male) back=`<ellipse cx="200" cy="196" rx="108" ry="104" fill="${hc}"/>`;
  }
  if(L.hair==='bob'){ back=`<path d="M98 180C92 62 308 62 302 180L306 262C306 286 264 288 262 262L262 170L138 170L138 262C136 288 94 286 94 262Z" fill="${hc}"/>`; front=part; }
  if(L.hair==='long'){ back=`<path d="M98 180C92 60 308 60 302 180L316 410L250 410L250 190L150 190L150 410L84 410Z" fill="${hc}"/>`; front=part; }
  if(L.hair==='bun'){ back=`<circle cx="200" cy="64" r="30" fill="${hc}"/>`; front=cap; }
  if(L.hair==='pony'){ back=`<path d="M276 120C340 130 348 250 312 300C306 252 300 214 272 186Z" fill="${hc}"/>`; front=cap; }
  if(L.hair==='bald'){ front=`<ellipse cx="120" cy="188" rx="13" ry="30" fill="${hc}"/><ellipse cx="280" cy="188" rx="13" ry="30" fill="${hc}"/>`; }

  /* 옷 */
  const bodyC={uniform:'#27365a',casual:L.c1,apron:'#f1ede4',suit:L.old?'#3a3f4a':'#232a3b',coat:'#f7f9fb',work:'#6d7783'}[w.outfit]||L.c1;
  const body=`<path d="M36 480C36 384 108 338 200 338s164 46 164 142Z" fill="${bodyC}"/>`;
  const neck=`<path d="M172 256h56v64a28 28 0 0 1-56 0Z" fill="${sd}"/>`;
  const lapel=`<path d="M160 340l40 62-22 22-36-72Z" fill="#00000030"/><path d="M240 340l-40 62 22 22 36-72Z" fill="#00000030"/>`;
  const vshirt=c=>`<path d="M158 338l42 66 42-66Z" fill="${c}"/><path d="M178 338q22 30 44 0Z" fill="${sk}"/>`;
  const tie=`<path d="M191 362h18l6 62-15 16-15-16Z" fill="${L.c2}"/>`;
  const ribbon=`<path d="M200 372l-28-13v28Zm0 0l28-13v28Z" fill="${L.c2}"/><circle cx="200" cy="373" r="7" fill="${L.c2}"/>`;
  let cloth='';
  if(w.outfit==='uniform') cloth=vshirt('#fff')+(L.male?tie:ribbon)+lapel+`<circle cx="270" cy="424" r="9" fill="#d9b24a"/>`;
  else if(w.outfit==='suit') cloth=vshirt(L.male?'#fff':'#fdf3e7')+(L.male?tie:'')+lapel;
  else if(w.outfit==='apron') cloth=`<path d="M166 338q34 40 68 0Z" fill="${sk}"/><path d="M148 396L172 342M252 396L228 342" stroke="${L.c1}" stroke-width="11" stroke-linecap="round"/><path d="M138 394h124v86H138Z" fill="${L.c1}"/><rect x="214" y="410" width="36" height="15" rx="3" fill="#fff"/>`;
  else if(w.outfit==='coat') cloth=`<path d="M158 338l42 74 42-74Z" fill="#8fb8d8"/><path d="M178 338q22 30 44 0Z" fill="${sk}"/><path d="M158 338l42 74 42-74M200 412v68" fill="none" stroke="#c5ced8" stroke-width="4"/><path d="M168 344c-12 52 8 84 32 84s40-32 30-84" fill="none" stroke="#39424e" stroke-width="5"/><circle cx="200" cy="430" r="10" fill="#39424e"/><circle cx="200" cy="430" r="5" fill="#aab4bf"/>`;
  else if(w.outfit==='work') cloth=`<path d="M166 338q34 40 68 0Z" fill="${sk}"/><path d="M104 356L168 340 200 404 232 340 296 356 306 480H94Z" fill="#f2a71b"/><path d="M98 446h204" stroke="#eef2f5" stroke-width="13"/><path d="M200 404v76" stroke="#c98510" stroke-width="3"/>`;
  else cloth=`<path d="M164 338q36 42 72 0Z" fill="${sk}"/><path d="M162 338q38 46 76 0" fill="none" stroke="#ffffff70" stroke-width="7"/>`;

  /* 귀: 고개를 돌리면 가까운 쪽 귀가 얼굴 안쪽으로 들어오고, 먼 쪽 귀는 가려진다 */
  const earY=cy+8-py*.5, ear=(x,fr)=>`<ellipse cx="${f(x)}" cy="${f(earY)}" rx="11" ry="17" fill="${sk}"${fr?` stroke="${sd}" stroke-width="2.5"`:''}/>`;
  let earB='', earF='';
  if(s>.14) earF=ear(cx-80+s*30,1); else if(s<-.14) earF=ear(cx+80+s*30,1); else earB=ear(cx-80+s*20)+ear(cx+80+s*20);

  const ch=s*20, chy=py*.4;
  const head=`<path d="M120 180C120 80 280 80 280 180C280 247 ${f(242+ch)} ${f(281+chy)} ${f(200+ch)} ${f(281+chy)}C${f(158+ch)} ${f(281+chy)} 120 247 120 180Z" fill="${sk}"/>`;

  let marks='';
  if(L.old){ const a=cx+R*s*.7; marks+=`<path d="M${f(a-20)} ${f(140+py)}q20-5 40 0M${f(a-14)} ${f(131+py)}q14-3 28 0" fill="none" stroke="${sd}" stroke-width="2.2" stroke-linecap="round"/>`;
    [-1,1].forEach(d=>{ marks+=`<path d="M${f(fx(d*19))} ${f(216+py)}q${f(-d*5)} 10 ${f(-d*1)} 20" fill="none" stroke="${sd}" stroke-width="2.2" stroke-linecap="round"/>`; }); }
  if(X.blush||L.kid) [-1,1].forEach(d=>{ marks+=`<ellipse cx="${f(fx(d*40))}" cy="${f(214+py)}" rx="${f(12*fk(d*40))}" ry="8" fill="#f08a7a" opacity="${X.blush?.4:.22}"/>`; });

  /* 눈썹·눈·안경 */
  let brows='', eyes='', glasses='';
  const eyeY=182+py, E=[-1,1].map(d=>({d, x:fx(d*27), k:fk(d*27)}));
  [-1,1].forEach(d=>{
    const xi=fx(d*11), xo=fx(d*43), yi=157+py+X.bi, yo=159+py+X.bo;
    brows+=`<path d="M${f(xi)} ${f(yi)}Q${f((xi+xo)/2)} ${f((yi+yo)/2+X.bc)} ${f(xo)} ${f(yo)}" fill="none" stroke="${L.old?hc:ink}" stroke-width="${L.male?6:4.6}" stroke-linecap="round"/>`;
  });
  E.forEach(e=>{
    const rx=(L.kid?13.5:12.5)*e.k, g=-s*3.5*e.k, x=e.x;
    if(X.eye==='happy'){ eyes+=`<g class="eye"><path d="M${f(x-rx)} ${f(eyeY+3)}Q${f(x)} ${f(eyeY-11)} ${f(x+rx)} ${f(eyeY+3)}" fill="none" stroke="${ink}" stroke-width="4.2" stroke-linecap="round"/></g>`; return; }
    const ry={open:L.kid?10.5:9.5, wide:12.5, narrow:6, low:8}[X.eye];
    eyes+=`<g class="eye"><ellipse cx="${f(x)}" cy="${f(eyeY)}" rx="${f(rx)}" ry="${ry}" fill="#fff"/>`
      +`<ellipse cx="${f(x+g)}" cy="${f(eyeY+(X.eye==='low'?1.5:0))}" rx="${f((X.eye==='wide'?5.4:6.2)*e.k)}" ry="${Math.min(X.eye==='wide'?5.4:6.2,ry)}" fill="${ink}"/>`
      +`<circle cx="${f(x+g+2*e.k)}" cy="${f(eyeY-2)}" r="1.8" fill="#fff"/>`
      +(X.eye==='narrow' ? `<path d="M${f(x-rx-1)} ${f(eyeY-ry+1.5)}L${f(x+rx+1)} ${f(eyeY-ry+1.5)}" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`
                         : `<path d="M${f(x-rx)} ${f(eyeY)}Q${f(x)} ${f(eyeY-ry*2)} ${f(x+rx)} ${f(eyeY)}" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`)
      +`</g>`;
  });
  if(L.glasses){
    E.forEach(e=>{ glasses+=`<rect x="${f(e.x-18*e.k)}" y="${f(eyeY-15)}" width="${f(36*e.k)}" height="29" rx="9" fill="#ffffff35" stroke="${ink}" stroke-width="2.8"/>`; });
    glasses+=`<path d="M${f(E[0].x+18*E[0].k)} ${f(eyeY-3)}L${f(E[1].x-18*E[1].k)} ${f(eyeY-3)}" stroke="${ink}" stroke-width="2.8"/>`;
    if(s<=.14) glasses+=`<path d="M${f(E[0].x-18*E[0].k)} ${f(eyeY-4)}L${f(cx-78+s*20)} ${f(eyeY-7)}" stroke="${ink}" stroke-width="2.8"/>`;
    if(s>=-.14) glasses+=`<path d="M${f(E[1].x+18*E[1].k)} ${f(eyeY-4)}L${f(cx+78+s*20)} ${f(eyeY-7)}" stroke="${ink}" stroke-width="2.8"/>`;
  }

  /* 코·입 */
  const m0=cx+R*s, d=16*s, ny=207+py;
  const nose=`<path d="M${f(m0-3)} ${f(ny-14)}Q${f(m0-7+d*1.7)} ${f(ny+4)} ${f(m0+2+d*.6)} ${f(ny+6)}" fill="none" stroke="${sd}" stroke-width="3.4" stroke-linecap="round"/>`;
  const mx=cx+R*s*.96, my=239+py*.9, km=Math.cos(th), mw=(L.male?20:18)*km, st=`fill="none" stroke="${lip}" stroke-width="4" stroke-linecap="round"`;
  const mouth={
    flat:`<path d="M${f(mx-mw)} ${f(my)}L${f(mx+mw)} ${f(my)}" ${st}/>`,
    smile:`<path d="M${f(mx-mw)} ${f(my-3)}Q${f(mx)} ${f(my+11)} ${f(mx+mw)} ${f(my-3)}" ${st}/>`,
    grin:`<path d="M${f(mx-mw-2)} ${f(my-6)}Q${f(mx)} ${f(my+24)} ${f(mx+mw+2)} ${f(my-6)}Z" fill="#fff" stroke="${lip}" stroke-width="3.4" stroke-linejoin="round"/>`,
    frown:`<path d="M${f(mx-mw)} ${f(my+5)}Q${f(mx)} ${f(my-8)} ${f(mx+mw)} ${f(my+5)}" ${st}/>`,
    skew:`<path d="M${f(mx-mw)} ${f(my+3)}Q${f(mx-mw*.2)} ${f(my-2)} ${f(mx+mw)} ${f(my-5)}" ${st}/>`,
    wavy:`<path d="M${f(mx-mw)} ${f(my+2)}q${f(mw/2)} -7 ${f(mw)} 0t${f(mw)} 0" ${st}/>`,
    o:`<ellipse cx="${f(mx)}" cy="${f(my+2)}" rx="${f(8.5*km)}" ry="10.5" fill="#6b2420"/>`
  }[X.m];
  const open=o.still?'':`<ellipse class="m-open" cx="${f(mx)}" cy="${f(my+1)}" rx="${f(11*km)}" ry="8.5" fill="#6b2420"/>`;

  const rot=tilt?` transform="rotate(${tilt} 200 300)"`:'';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 480" class="av" ${o.attrs||''} role="img" aria-label="${o.label||'인물'}">`
    +`<g${rot}>${back}</g>${body}${neck}${cloth}`
    +`<g class="head"${rot}>${earB}${head}${earF}${marks}${front}${brows}${eyes}${glasses}${nose}${o.open?`<ellipse cx="${f(mx)}" cy="${f(my+1)}" rx="${f(11*km)}" ry="8.5" fill="#6b2420"/>`:`<g class="m-closed">${mouth}</g>${open}`}</g></svg>`;
}

/* ---------- 배경 ---------- */
const BGS={
  classroom:{n:'교실',e:'🏫'}, hallway:{n:'복도',e:'🚪'}, cafeteria:{n:'급식실',e:'🍚'},
  store:{n:'편의점·가게',e:'🏪'}, cafe:{n:'식당·카페',e:'🍜'}, busstop:{n:'버스 정류장',e:'🚏'},
  bus:{n:'버스 안',e:'🚌'}, hospital:{n:'병원',e:'🏥'}, office:{n:'사무실',e:'🏢'},
  workshop:{n:'작업장·실습실',e:'📦'}, street:{n:'길거리',e:'🚦'}, park:{n:'공원',e:'🌳'},
  home:{n:'집',e:'🏠'}, counter:{n:'주민센터·은행',e:'🏛️'}, phone:{n:'온라인 대화',e:'📱'}
};
const _R=(x,y,w,h,fl,e='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fl}" ${e}/>`;
const _C=(x,y,r,fl,e='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fl}" ${e}/>`;
const _T=(x,y,sz,fl,t)=>`<text x="${x}" y="${y}" font-size="${sz}" fill="${fl}" text-anchor="middle" font-weight="800" font-family="Pretendard,'Malgun Gothic','Apple SD Gothic Neo',sans-serif">${t}</text>`;
const _room=(wall,floor,fy=640)=>_R(0,0,1600,fy,wall)+_R(0,fy,1600,900-fy,floor)+_R(0,fy-12,1600,12,'#00000018');
const _win=(x,y,w,h)=>_R(x-10,y-10,w+20,h+20,'#fff','rx="6"')+_R(x,y,w,h,'#bfe3f7')+`<path d="M${x+w/2} ${y}v${h}M${x} ${y+h/2}h${w}" stroke="#fff" stroke-width="10"/>`;
const _sky=(h=640)=>_R(0,0,1600,h,'#bfe3f7')+`<ellipse cx="260" cy="120" rx="120" ry="34" fill="#fff" opacity=".85"/><ellipse cx="340" cy="100" rx="80" ry="30" fill="#fff" opacity=".85"/><ellipse cx="1240" cy="150" rx="140" ry="36" fill="#fff" opacity=".8"/>`;
const _bld=(x,w,h,c,base=640)=>{ let t=_R(x,base-h,w,h,c); for(let yy=base-h+30;yy<base-80;yy+=72) for(let xx=x+24;xx<x+w-50;xx+=70) t+=_R(xx,yy,38,42,'#ffffffa0'); return t; };
const _tree=(x,y,r=70)=>_R(x-11,y,22,r*1.5,'#8a6a45')+_C(x,y-r*.3,r,'#5aa469')+_C(x-r*.6,y+r*.1,r*.7,'#6bb57a')+_C(x+r*.6,y+r*.1,r*.7,'#4f9960');
const _COL=['#e4572e','#f2a71b','#3f7cac','#5a9367','#7d5ba6','#d96c8a','#2f8f9d'];
const _shelf=(x,y,w,h,rows,seed)=>{ let t=_R(x,y,w,h,'#fbfbf8','stroke="#c9ced6" stroke-width="6"'), rh=h/rows, r=rng(seed);
  for(let i=0;i<rows;i++){ t+=_R(x,y+(i+1)*rh-10,w,10,'#c9ced6'); for(let xx=x+14;xx<x+w-40;){ const ww=26+Math.floor(r()*26), hh=rh*.42+r()*rh*.3; t+=_R(xx,y+(i+1)*rh-10-hh,ww,hh,pickOf(r(),_COL),'rx="4"'); xx+=ww+8; } } return t; };

const BG_DRAW={
  classroom:()=>_room('#eef1e6','#d9b98c')+_win(60,120,240,330)
    +_R(360,90,880,372,'#8a6a45','rx="8"')+_R(378,108,844,330,'#2f6b53')+_T(560,180,46,'#ffffffd0','오늘의 배움')+`<path d="M420 230h380M420 280h300M420 330h340" stroke="#ffffff70" stroke-width="8" stroke-linecap="round"/>`+_R(360,456,880,16,'#6e5335')
    +_C(1420,170,62,'#fff','stroke="#39424e" stroke-width="8"')+`<path d="M1420 170v-36M1420 170l26 14" stroke="#39424e" stroke-width="7" stroke-linecap="round"/>`
    +_R(1300,290,250,210,'#c9a36a','rx="6"')+_R(1320,310,90,70,'#fff7c2')+_R(1430,310,100,80,'#cfe6f2')+_R(1320,400,110,80,'#f8d0d8')+_R(1450,410,80,70,'#d7efc8')
    +_R(30,700,400,30,'#b98a56','rx="6"')+_R(60,730,18,170,'#8a6a45')+_R(380,730,18,170,'#8a6a45')+_R(1170,700,400,30,'#b98a56','rx="6"')+_R(1200,730,18,170,'#8a6a45')+_R(1520,730,18,170,'#8a6a45'),
  hallway:()=>{ let t=_room('#f3ead7','#cfc8ba')+`<path d="M0 900L560 640M1600 900L1040 640" stroke="#00000012" stroke-width="8"/>`;
    for(let i=0;i<5;i++){ const x=16+i*94; t+=_R(x,200,86,440,i%2?'#7fa3bf':'#6f93b0','rx="4"')+`<path d="M${x+20} 240h46M${x+20} 256h46M${x+20} 272h46" stroke="#ffffff70" stroke-width="5"/>`+_R(x+62,400,10,34,'#e9eef2','rx="3"'); }
    return t+_win(1140,140,200,300)+_win(1372,140,200,300)+_R(690,60,220,76,'#2f6b53','rx="10"')+_T(800,114,46,'#fff','2학년 3반'); },
  cafeteria:()=>_room('#fff3df','#e3d5bd')+_R(0,470,500,170,'#c7ccd3')+_R(0,456,500,18,'#9aa3ab')+_R(20,330,460,126,'#cfe6f290','stroke="#9aa3ab" stroke-width="6"')
    +_R(40,420,130,30,'#e58b3a','rx="6"')+_R(190,420,130,30,'#6bb57a','rx="6"')+_R(340,420,130,30,'#f2c21b','rx="6"')
    +_R(1170,100,380,250,'#3b3f45','rx="10"')+_T(1360,170,48,'#ffd98a','오늘의 급식')+`<path d="M1220 215h280M1220 258h220M1220 301h250" stroke="#ffffff90" stroke-width="8" stroke-linecap="round"/>`
    +_R(1130,720,440,28,'#b98a56','rx="8"')+_R(1180,748,16,152,'#8a6a45')+_R(1500,748,16,152,'#8a6a45')+_C(1230,690,40,'#f6f6f2')+_C(1340,690,26,'#f6f6f2')+_R(1420,676,90,40,'#c7ccd3','rx="6"'),
  store:()=>_room('#f6f7f2','#dfe3e6')+_shelf(30,160,440,480,4,7)+_shelf(1130,160,440,480,4,21)
    +_R(520,36,560,96,'#2e9e6b','rx="14"')+_T(800,104,58,'#fff','편 의 점')
    +_R(0,730,470,170,'#8a6a45')+_R(0,716,470,18,'#6e5335')+_R(60,610,170,110,'#39424e','rx="8"')+_R(76,626,138,60,'#bfe3f7'),
  cafe:()=>{ let t=_room('#f2e1c9','#b98f66')+_R(70,110,400,280,'#2d2f33','rx="10"')+_T(270,180,50,'#ffd98a','차 림 표')+`<path d="M120 230h300M120 276h240M120 322h280" stroke="#ffffff90" stroke-width="8" stroke-linecap="round"/>`;
    [300,1300].forEach(x=>{ t+=`<path d="M${x} 0v70" stroke="#39424e" stroke-width="5"/><path d="M${x-50} 110q50-80 100 0Z" fill="#e58b3a"/>`+_C(x,112,14,'#fff3c4'); });
    t+=_R(1140,250,410,16,'#8a6a45')+_R(1140,420,410,16,'#8a6a45');
    for(let i=0;i<5;i++) t+=_R(1160+i*78,196,46,54,_COL[i],'rx="6"')+_R(1166+i*78,372,40,48,'#fff','rx="6" stroke="#c9ced6" stroke-width="4"');
    return t+`<ellipse cx="220" cy="770" rx="230" ry="46" fill="#9b6a3f"/>`+_R(206,770,28,130,'#7a5230')+`<ellipse cx="1400" cy="770" rx="230" ry="46" fill="#9b6a3f"/>`+_R(1386,770,28,130,'#7a5230'); },
  busstop:()=>_sky()+_bld(520,260,300,'#c9ced6')+_bld(800,240,380,'#b9c4cc')+_bld(1060,300,260,'#d5d0c5')+_R(0,620,1600,90,'#d5d0c5')+_R(0,700,1600,200,'#6b7078')+`<path d="M0 800h1600" stroke="#fff" stroke-width="10" stroke-dasharray="90 60"/>`
    +_R(40,240,440,26,'#39607f','rx="6"')+_R(60,266,14,380,'#39607f')+_R(446,266,14,380,'#39607f')+_R(74,290,372,300,'#cfe6f280')+_R(110,560,300,20,'#8a6a45','rx="4"')+_R(130,580,14,60,'#6e5335')+_R(376,580,14,60,'#6e5335')
    +_R(1300,250,14,390,'#555')+_C(1307,220,60,'#2f73c9')+_T(1307,238,46,'#fff','버스')
    +_R(1180,470,460,230,'#3fa66b','rx="26"')+_R(1210,500,120,90,'#cfe6f2','rx="8"')+_R(1350,500,120,90,'#cfe6f2','rx="8"')+_R(1490,500,110,90,'#cfe6f2','rx="8"')+_C(1280,704,40,'#2a2d33')+_C(1520,704,40,'#2a2d33'),
  bus:()=>{ let t=_R(0,0,1600,900,'#dfe6ea')+_R(0,800,1600,100,'#8d949b')+_R(0,70,1600,14,'#9aa3ab');
    [40,570,1100].forEach((x,i)=>{ t+=_R(x,150,460,300,'#bfe3f7','rx="26"')+_R(x+40+i*30,300,90,150,'#c9ced6')+_R(x+170,250,110,200,'#b9c4cc')+_R(x+320-i*20,320,100,130,'#d5d0c5')+`<rect x="${x}" y="150" width="460" height="300" rx="26" fill="none" stroke="#9aa3ab" stroke-width="12"/>`; });
    [180,460,1140,1420].forEach(x=>{ t+=`<path d="M${x} 84v70" stroke="#6b7078" stroke-width="7"/><circle cx="${x}" cy="186" r="30" fill="none" stroke="#f2a71b" stroke-width="12"/>`; });
    return t+_R(30,560,320,340,'#3f7cac','rx="34"')+_R(50,520,280,90,'#4b8cc0','rx="30"')+_R(1250,560,320,340,'#3f7cac','rx="34"')+_R(1270,520,280,90,'#4b8cc0','rx="30"'); },
  hospital:()=>_room('#e6f3f1','#cfdad8')+_R(100,100,170,170,'#fff','rx="24"')+_R(165,125,40,120,'#2e9e6b','rx="6"')+_R(125,165,120,40,'#2e9e6b','rx="6"')
    +_R(30,590,440,44,'#fff','rx="10" stroke="#b9c4cc" stroke-width="6"')+_R(40,540,130,54,'#dbeaf5','rx="20"')+_R(50,634,16,120,'#9aa3ab')+_R(434,634,16,120,'#9aa3ab')+_R(180,596,290,36,'#bfe0d6','rx="8"')
    +_R(1230,110,240,270,'#fff','rx="8" stroke="#b9c4cc" stroke-width="6"')+_T(1350,170,38,'#2e9e6b','건강 수칙')+`<path d="M1265 215h170M1265 255h140M1265 295h160M1265 335h120" stroke="#b9c4cc" stroke-width="8" stroke-linecap="round"/>`
    +_R(1120,570,450,30,'#b9c4cc','rx="6"')+_R(1150,600,18,300,'#9aa3ab')+_R(1520,600,18,300,'#9aa3ab')+_R(1250,430,210,130,'#39424e','rx="10"')+_R(1264,444,182,102,'#bfe3f7')+_R(1340,560,30,14,'#39424e'),
  office:()=>{ let t=_room('#e8ecf1','#c9ced6')+_R(50,100,420,380,'#fff','rx="6"')+_R(60,110,400,360,'#bfe3f7')+_R(90,300,80,170,'#9fb2c4')+_R(190,220,100,250,'#8aa0b5')+_R(310,330,110,140,'#b9c4cc')+`<path d="M260 110v360M60 290h400" stroke="#fff" stroke-width="10"/>`;
    t+=_R(1150,130,400,420,'#fff','stroke="#c9ced6" stroke-width="6"');
    for(let r=0;r<3;r++){ t+=_R(1150,130+(r+1)*140-10,400,10,'#c9ced6'); for(let i=0;i<8;i++) t+=_R(1170+i*46,130+r*140+26,34,104,_COL[(i+r*3)%7],'rx="3"'); }
    return t+_R(0,690,460,210,'#9fb2c4')+_R(0,676,460,18,'#7d8fa5')+_R(120,540,200,130,'#39424e','rx="10"')+_R(134,554,172,102,'#dfe9f5')
      +_R(1440,720,90,110,'#c8553d','rx="8"')+`<ellipse cx="1485" cy="640" rx="60" ry="90" fill="#5aa469"/><ellipse cx="1440" cy="670" rx="40" ry="70" fill="#6bb57a"/><ellipse cx="1530" cy="670" rx="40" ry="70" fill="#4f9960"/>`; },
  workshop:()=>{ let t=_room('#e9e6df','#b9b3a7')+`<path d="M0 770H1600" stroke="#f2c21b" stroke-width="14" stroke-dasharray="70 34"/>`;
    t+=_R(30,150,14,490,'#6b7078')+_R(456,150,14,490,'#6b7078');
    for(let r=0;r<3;r++){ t+=_R(30,290+r*160,440,14,'#6b7078'); for(let i=0;i<3;i++) t+=_R(56+i*136,190+r*160+(i%2)*14,116,100-(i%2)*14,'#c9a36a','rx="4"')+_R(56+i*136+50,190+r*160+(i%2)*14,16,100-(i%2)*14,'#e9d3a6'); }
    return t+_R(1210,100,320,116,'#f2c21b','rx="10" stroke="#39424e" stroke-width="8"')+_T(1370,178,56,'#39424e','안전 제일')
      +_R(1100,600,480,30,'#8a6a45','rx="6"')+_R(1130,630,20,270,'#6e5335')+_R(1530,630,20,270,'#6e5335')+_R(1150,480,150,120,'#c9a36a','rx="4"')+_R(1216,480,18,120,'#e9d3a6')+_R(1330,520,130,80,'#c9a36a','rx="4"')+_R(1386,520,18,80,'#e9d3a6'); },
  street:()=>{ let t=_sky()+_bld(0,330,420,'#d9b9a0')+_bld(330,220,300,'#c9ced6')+_bld(1050,250,340,'#b9c4cc')+_bld(1290,310,440,'#e3cfa6')+_R(0,620,1600,90,'#d5d0c5')+_R(0,700,1600,200,'#6b7078');
    for(let i=0;i<6;i++) t+=_R(40+i*56,560,56,60,i%2?'#fff':'#e4572e');
    for(let i=0;i<6;i++) t+=_R(1300+i*52,560,52,60,i%2?'#fff':'#3f7cac');
    for(let i=0;i<8;i++) t+=_R(520+i*74,730,44,170,'#f4f4f0');
    return t+_tree(470,470,64)+_R(1110,220,16,420,'#555')+_R(1080,200,76,200,'#2a2d33','rx="14"')+_C(1118,240,24,'#e4572e')+_C(1118,300,24,'#f2c21b')+_C(1118,360,24,'#3fa66b'); },
  park:()=>_sky(900)+_C(1380,150,70,'#ffd98a')+`<ellipse cx="400" cy="700" rx="700" ry="200" fill="#9bd08a"/><ellipse cx="1300" cy="720" rx="700" ry="210" fill="#86c477"/>`+_R(0,700,1600,200,'#7dbb6e')
    +`<path d="M600 900Q800 600 1000 900Z" fill="#e6d3a8"/>`+_tree(160,440,90)+_tree(1460,470,80)+_tree(1180,500,56)
    +_R(90,640,380,20,'#8a6a45','rx="5"')+_R(90,580,380,18,'#8a6a45','rx="5"')+_R(110,580,16,150,'#6e5335')+_R(434,580,16,150,'#6e5335')
    +`<path d="M1230 520L1270 760M1390 520L1350 760M1230 520h160" stroke="#6b7078" stroke-width="12" stroke-linecap="round"/><path d="M1280 524v150M1340 524v150" stroke="#39424e" stroke-width="5"/>`+_R(1268,674,84,16,'#e4572e','rx="5"'),
  home:()=>_room('#f7ecdc','#c9a77a')+_win(110,130,320,300)+_R(80,110,70,350,'#e58b6a','rx="10"')+_R(390,110,70,350,'#e58b6a','rx="10"')+_R(70,96,400,18,'#8a6a45','rx="6"')
    +_R(1240,150,200,150,'#fff','stroke="#8a6a45" stroke-width="12"')+`<path d="M1260 280l60-70 40 40 30-30 40 60Z" fill="#86c477"/>`+_C(1400,190,16,'#ffd98a')
    +_R(1100,450,470,150,'#6f8fb3','rx="34"')+_R(1080,540,510,150,'#7fa3bf','rx="34"')+_R(1140,500,120,90,'#f2c21b','rx="20"')+_R(1410,500,120,90,'#e58b6a','rx="20"')
    +_R(1000,330,10,310,'#6e5335')+`<path d="M950 330q55-90 110 0Z" fill="#fff3c4"/>`+`<ellipse cx="800" cy="820" rx="560" ry="60" fill="#d9b9a0" opacity=".7"/>`,
  counter:()=>_room('#eef0f4','#d3d6dc')+_R(600,50,400,110,'#20242b','rx="12"')+_T(800,124,54,'#ffb347','대기 번호 27')
    +_R(90,270,380,280,'#cfe6f270','stroke="#9aa3ab" stroke-width="8"')+_R(1130,270,380,280,'#cfe6f270','stroke="#9aa3ab" stroke-width="8"')
    +_R(180,180,200,70,'#1f5f8b','rx="10"')+_T(280,230,42,'#fff','민원 1')+_R(1220,180,200,70,'#1f5f8b','rx="10"')+_T(1320,230,42,'#fff','민원 2')
    +_R(0,546,1600,22,'#5b6b80')+_R(0,566,1600,90,'#7d8fa5')+_R(150,470,130,80,'#fff','rx="6" stroke="#c9ced6" stroke-width="5"')+_R(1300,470,150,80,'#39424e','rx="8"'),
  phone:()=>`<defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b3a67"/><stop offset="1" stop-color="#16213e"/></linearGradient></defs>`+_R(0,0,1600,900,'url(#pg)')
    +_R(430,20,740,900,'#0f1626','rx="64"')+_R(458,90,684,810,'#dfe9f5','rx="22"')+_R(720,44,160,22,'#2a3350','rx="11"')
    +_R(60,160,310,100,'#fff','rx="30"')+`<path d="M100 196h230M100 226h160" stroke="#c9ced6" stroke-width="12" stroke-linecap="round"/>`
    +_R(110,330,260,80,'#fee500','rx="30"')+`<path d="M150 370h180" stroke="#b8a400" stroke-width="12" stroke-linecap="round"/>`
    +_R(1230,220,310,100,'#fff','rx="30"')+`<path d="M1270 256h230M1270 286h140" stroke="#c9ced6" stroke-width="12" stroke-linecap="round"/>`
    +_R(1230,400,220,80,'#fee500','rx="30"')+`<path d="M1270 440h140" stroke="#b8a400" stroke-width="12" stroke-linecap="round"/>`
    +_C(215,620,70,'#ffffff18')+_T(215,646,80,'#fff','💬')+_C(1385,640,70,'#ffffff18')+_T(1385,666,80,'#fff','📷')
};
/* 실사 배경 사진이 있는 장소 (없으면 그림 배경을 쓴다) */
const BG_REAL={classroom:1,hallway:1,cafeteria:1,store:1,cafe:1,busstop:1,bus:1,hospital:1,office:1};
const BG_USER={};   /* 내가 넣은 배경 사진: 이름 → 그림 */
const bgHTML=(key,small)=>BG_USER[key]?`<img class="bg" src="${BG_USER[key]}" alt="" draggable="false">`:BG_REAL[key]?`<img class="bg" src="bg/${small?'t/':''}${key}.jpg" alt="" draggable="false">`:bgSVG(key);
const bgSVG=(key,attrs)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" class="bg" ${attrs||''} aria-hidden="true">${(BG_DRAW[key]||BG_DRAW.classroom)()}</svg>`;

/* 배경과 인물을 한 장의 그림으로 (목록·학습지용). photo: {src} 를 주면 사진 인물 */
function pictureSVG(sc,o={}){
  const person = o.photo
    ? `<rect x="556" y="196" width="488" height="644" rx="22" fill="#fff"/><svg x="568" y="208" width="464" height="620" viewBox="0 0 3 4" preserveAspectRatio="xMidYMid slice"><image href="${o.photo}" width="3" height="4" preserveAspectRatio="xMidYMin slice"/></svg>`
    : avatarSVG(sc.who,{expr:o.expr,still:true,attrs:'x="490" y="156" width="620" height="744"'});
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" class="pic" role="img" aria-label="${o.label||'상황 그림'}">${(BG_DRAW[sc.bg]||BG_DRAW.classroom)()}${person}</svg>`;
}
