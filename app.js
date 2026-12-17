'use strict';
/* ============================================================
   자기옹호 연습 — 동작
   저장소 · 설정 · 읽기(음성) · 연습 · 카메라/마이크/녹화 · 기록 · 학습지
   ============================================================ */
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const uid=p=>p+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);
const newSeed=()=>1+Math.floor(Math.random()*1e9);
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const str=(v,n)=>String(v==null?'':v).slice(0,n);
const num=(v,a,b)=>cl(Math.round(+v)||0,a,b);
/* 받침이 있으면 a, 없으면 b 를 붙인다: 친구가 / 선생님이 */
function josa(w,a,b){ const c=w.charCodeAt(w.length-1); return w+((c>=0xAC00&&c<=0xD7A3&&(c-0xAC00)%28)?a:b); }
function toast(msg){ document.querySelectorAll('.toast').forEach(t=>t.remove()); const t=document.createElement('div'); t.className='toast'; t.setAttribute('role','status'); t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),2600); }
function download(name,blob){ const a=document.createElement('a'), u=URL.createObjectURL(blob); a.href=u; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),4000); }
const today=()=>{ const d=new Date(), p=n=>String(n).padStart(2,'0'); return {date:`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`, time:`${p(d.getHours())}:${p(d.getMinutes())}`, stamp:`${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`}; };
const safeName=s=>String(s).replace(/[\\/:*?"<>|\s]+/g,'_').slice(0,40)||'이름없음';

const MODES={choose:'알맞은 말 고르기',follow:'듣고 따라 말하기',free:'스스로 말하기'};

/* ---------- 상황 모양 맞추기 (저장소·가져오기·링크에서 온 자료를 안전하게) ---------- */
function normFx(f){ const o={}; if(f&&typeof f==='object') FX.forEach(([k,,,,min])=>{ const v=num(f[k],min,100); if(v) o[k]=v; }); return o; }
function normWho(w){ w=w||{}; return {
  role:str(w.role,20)||'상대', age:AGE_K[w.age]?w.age:'adult', gender:w.gender==='m'?'m':'f', outfit:OUTFITS[w.outfit]?w.outfit:'casual',
  seed:(w.seed>>>0)||1, glasses:w.glasses===true||w.glasses===false?w.glasses:null, expr:EXPRS[w.expr]?w.expr:'neutral',
  yaw:num(w.yaw,-35,35), pitch:num(w.pitch,-20,20), tilt:num(w.tilt,-15,15),
  vg:w.vg==='m'||w.vg==='f'?w.vg:'', voice:num(w.voice,0,5), tone:TONES[w.tone]?w.tone:'kind',
  mode:w.mode==='draw'?'draw':'real', person:PEOPLE[w.person]?w.person:'', photo:/^p[a-z0-9]{1,30}$/.test(w.photo||'')?w.photo:'', cut:w.cut!==false, fx:normFx(w.fx) }; }
function norm(sc){ sc=sc||{}; return {
  id:/^[\w-]{1,40}$/.test(sc.id||'')?sc.id:uid('m'), title:str(sc.title,60)||'새 상황', cat:CATS[sc.cat]?sc.cat:'school', skill:SKILLS[sc.skill]?sc.skill:'refuse',
  bg:BGS[sc.bg]||/^b[a-z0-9]{1,30}$/.test(sc.bg||'')?sc.bg:'classroom', desc:str(sc.desc,400), after:str(sc.after,300), who:normWho(sc.who),
  turns:(Array.isArray(sc.turns)?sc.turns:[]).slice(0,12).map(t=>({them:str(t&&t.them,200), expr:t&&EXPRS[t.expr]?t.expr:'', good:str(t&&t.good,200), passive:str(t&&t.passive,200), aggressive:str(t&&t.aggressive,200), tip:str(t&&t.tip,200), vid:t&&/^v[a-z0-9]{1,30}$/.test(t.vid||'')?t.vid:''})),
  end:str(sc.end,200), endExpr:EXPRS[sc.endExpr]?sc.endExpr:'', endVid:/^v[a-z0-9]{1,30}$/.test(sc.endVid||'')?sc.endVid:'' }; }

/* ---------- 저장 ---------- */
const SKEY='sa-practice-state-v1', MKEY='sa-practice-store-v1', PKEY='sa-practice-photos-v1', RKEY='sa-practice-records-v1', BKEY='sa-practice-bgs-v1';
const BUILTIN=SCENARIOS.map(norm);
const ls=(k,d)=>{ try{ const v=JSON.parse(localStorage.getItem(k)); return v==null?d:v; }catch(e){ return d; } };
const lsSet=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); return true; }catch(e){ return false; } };
let mine=ls(MKEY,[]); mine=Array.isArray(mine)?mine.map(norm):[];
let customs=ls(PKEY,[]); if(!Array.isArray(customs)) customs=[];
let ubgs=ls(BKEY,[]); if(!Array.isArray(ubgs)) ubgs=[]; ubgs.forEach(b=>{ if(b&&b.id&&b.data) BG_USER[b.id]=b.data; });
let recs=ls(RKEY,[]); if(!Array.isArray(recs)) recs=[];
let state=Object.assign({cur:null,mode:'choose',speed:'0.9',text:'show',auto:'on',cam:'off',wait:'15',name:'',cat:'all',pip:null},ls(SKEY,{}));
let cur=norm(state.cur||BUILTIN[0]);
const save=()=>{ state.cur=cur; lsSet(SKEY,state); };
const saveMine=()=>lsSet(MKEY,mine);
const findSc=id=>mine.find(s=>s.id===id)||BUILTIN.find(s=>s.id===id);
function load(sc){ cur=clone(sc); S=null; save(); }

/* ---------- 인물 ---------- */
/* 실사 인물: 고른 사람이 없으면 나이·성별·옷에 맞는 사람을 쓴다 */
function autoPerson(w){
  const m=w.gender==='m', has=k=>PEOPLE[k]?k:'';
  if(w.age==='student') return w.outfit==='uniform'?(m?'stu_m':'stu_f'):(m?'fri_m':'fri_f');
  if(w.age==='senior') return m?'eld_m':'eld_f';
  return m ? ({apron:'clerk_m',coat:'doc_m',work:'work_m',casual:has('man_m')||'clerk_m'}[w.outfit]||'teach_m')
           : ({apron:'staff_f',work:'staff_f',casual:'mom_f',coat:has('doc_f')||'teach_f'}[w.outfit]||'teach_f');
}
function personOf(w){
  if(w.mode!=='real') return null;
  const c=w.photo&&customs.find(x=>x.id===w.photo);
  if(c){ const cut=w.cut&&!!c.mask; return {key:c.id+(cut?':cut':''), data:c.data, mask:c.mask, rig:c.rig, cut, framed:!cut, custom:c}; }
  const k=w.person||autoPerson(w); return {key:k, src:`people/${k}.webp`, rig:PEOPLE[k].rig, cut:true};
}
/* 멈춘 그림 한 장 (목록·학습지·돌아보기): 배경 + 인물 */
let snapNo=0; const snapJobs=new Map();
function thumb(sc,expr){
  const w=sc.who, P=personOf(w); let inner;
  if(P){ const id='s'+(++snapNo); snapJobs.set(id,{P,pars:facePars(w,expr)}); inner=`<img class="pp${P.framed?' framed':''}" alt="" data-snap="${id}">`; setTimeout(fillSnaps,0); }
  else inner=`<div class="pa">${avatarSVG(w,{expr:expr||w.expr,still:true})}</div>`;
  return `<div class="pic" role="img" aria-label="${esc(sc.title)}">${bgHTML(sc.bg,true)}${inner}</div>`;
}
let snapBusy=false;
async function fillSnaps(){
  if(snapBusy) return; snapBusy=true;
  try{ while(snapJobs.size){ const [id,job]=snapJobs.entries().next().value; snapJobs.delete(id);
    const im=document.querySelector(`img[data-snap="${id}"]`); if(!im) continue;
    try{ im.src=faceSnapshot(await faceAsset(job.P),job.pars); }catch(e){} } } finally { snapBusy=false; }
}
let lives=[], liveRaf=0;
function runLives(){
  if(liveRaf) return;
  const loop=now=>{ lives=lives.filter(x=>x.el.isConnected&&x.f.cv.isConnected); if(!lives.length){ liveRaf=0; return; }
    for(const x of lives) if(x.el.offsetParent!==null) x.f.tick(now,x.el.classList.contains('talking'));
    liveRaf=requestAnimationFrame(loop); };
  liveRaf=requestAnimationFrame(loop);
}
/* 배경 위에 인물을 올린다. 그림 인물은 SVG, 실사 인물은 캔버스(눈·눈동자·입·근육이 움직임).
   같은 인물이면 새로 만들지 않고 표정만 부드럽게 바꾼다. */
function mountScene(el,sc,expr){
  const w=sc.who, P=personOf(w), old=el._rf;
  if(!P){ if(old&&old.f) old.f.dispose(); el._rf=null; lives=lives.filter(x=>x.el!==el);
    el.innerHTML=bgHTML(sc.bg)+`<div class="actor">${avatarSVG(w,{expr,label:esc(w.role)})}</div>`; return; }
  const pars=facePars(w,expr), key=P.key+'|'+sc.bg;
  if(old&&old.key===key&&old.cv.isConnected){ old.pars=pars; if(old.f) old.f.setPose(pars); old.cv.setAttribute('aria-label',w.role); return; }
  if(old&&old.f) old.f.dispose(); lives=lives.filter(x=>x.el!==el);
  el.innerHTML=bgHTML(sc.bg)+`<div class="actor real${P.framed?' framed':''}"><canvas role="img" aria-label="${esc(w.role)}"></canvas></div>`;
  const slot=el._rf={key,cv:el.querySelector('canvas'),pars,f:null};
  (async()=>{
    if(P.custom&&!P.custom.rig&&await upgradeCustom(P.custom)){ lsSet(PKEY,customs); P.rig=P.custom.rig; }
    const asset=await faceAsset(P); if(el._rf!==slot||!slot.cv.isConnected) return;
    slot.f=new RealFace(slot.cv,asset,slot.pars); slot.f.still(); lives.push({el,f:slot.f}); runLives();
  })().catch(()=>{});
}

/* ============================================================
   읽기 (음성)
   ============================================================ */
const synth=window.speechSynthesis||null;
let voices=[], utters=[], speakToken=0, speakGuard=0;
const MALE=/InJoon|Hyunsu|BongJin|GookMin|남성|\bmale/i, FEMALE=/SunHi|Heami|JiMin|SeoHyeon|SoonBok|YuJin|Yuna|여성|female/i;
function loadVoices(){
  if(!synth) return; const all=synth.getVoices(); if(!all.length) return;
  voices=all.filter(v=>/^ko/i.test(v.lang));
  const m=voices.filter(v=>MALE.test(v.name)).length, f=voices.filter(v=>FEMALE.test(v.name)).length;
  $('voiceinfo').textContent=voices.length ? `🔊 이 기기의 한국어 음성 ${voices.length}개 (남 ${m} · 여 ${f})${voices.length<3?' — 엣지(Edge) 브라우저로 열면 남·여 음성이 더 많아 목소리가 더 다양하게 들립니다.':''}`
    : '⚠️ 이 기기에서 한국어 음성을 찾지 못했습니다. 크롬이나 엣지 브라우저로 열면 한국어 목소리가 나옵니다.';
}
if(synth){ loadVoices(); synth.addEventListener&&synth.addEventListener('voiceschanged',loadVoices); }
else $('voiceinfo').textContent='⚠️ 이 브라우저는 음성 읽기를 지원하지 않습니다. 크롬이나 엣지 브라우저로 열어 주세요.';

/* 목소리: 성별(인물과 같게 또는 따로)과 나이 5종 */
const vGender=w=>w.vg==='m'||w.vg==='f'?w.vg:w.gender;
const voiceNo=w=>w.voice>=1&&w.voice<=5?w.voice-1:({student:0,adult:2,senior:4}[w.age]);
const voiceOf=w=>VOICES[vGender(w)][voiceNo(w)];
/* 기기에 그 성별 음성이 없으면 높낮이로 구분한다 */
function voiceFor(g,pick){
  const male=g==='m', same=voices.filter(v=>(male?MALE:FEMALE).test(v.name)), other=voices.filter(v=>(male?FEMALE:MALE).test(v.name));
  if(same.length) return {voice:same[pick%same.length], shift:1};
  const pool=voices.filter(v=>!other.includes(v));
  if(pool.length) return {voice:pool[pick%pool.length], shift:male?.72:1.08};
  return {voice:voices[0]||null, shift:male?.62:1.12};
}
/* 읽을 글: 그림 문자와 (괄호 속 행동 설명)은 빼고 읽는다. 괄호뿐이면 괄호 안을 읽는다. */
function speechText(t){
  t=String(t).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu,' ');
  const s=t.replace(/\([^)]*\)/g,' ').replace(/\s+/g,' ').trim();
  return s||t.replace(/[()]/g,' ').replace(/\s+/g,' ').trim();
}
/* 한 문장을 [앞부분…, 끝부분]으로 나눠 조각마다 높이·빠르기를 달리해 억양을 만든다 */
function toneChunks(text,tone){
  const out=[];
  (text.match(/[^.!?]+[.!?]*/g)||[text]).forEach(sn=>{
    sn=sn.trim(); if(!sn) return; const w=sn.split(/\s+/);
    if(tone.mono||w.length<3){ out.push({t:sn,p:1,r:1}); return; }
    const n=w.length>=5?2:1, body=w.slice(0,-n), wave=tone.wave||0;
    if(tone.phrase&&body.length>=4){ const h=Math.ceil(body.length/2); out.push({t:body.slice(0,h).join(' '),p:1+wave,r:1},{t:body.slice(h).join(' '),p:1-wave,r:1}); }
    else out.push({t:body.join(' '),p:1+wave/2,r:1});
    out.push({t:w.slice(-n).join(' '),p:tone.end,r:tone.endRate});
  });
  return out;
}
/* parts:[{t,pitch,rate,voice,on}] 를 차례로 읽는다 */
function speakParts(parts,onstart,onend){
  const my=++speakToken; clearTimeout(speakGuard);
  const done=()=>{ if(my===speakToken){ speakToken++; clearTimeout(speakGuard); onend&&onend(); } };
  parts=parts.filter(p=>p.t&&p.t.trim());
  if(!parts.length){ setTimeout(done,0); return; }
  const chars=parts.reduce((a,p)=>a+p.t.length,0);
  if(!synth){ onstart&&onstart(); parts.forEach(p=>p.on&&p.on()); speakGuard=setTimeout(done,900+chars*90); return; }
  const busy=synth.speaking||synth.pending; synth.cancel();
  let started=false, tries=0, watch=0;
  const make=()=>parts.map((c,i)=>{          /* 참조를 잡아 두지 않으면 크롬에서 onend가 빠질 수 있다 */
    const u=new SpeechSynthesisUtterance(c.t); u.lang='ko-KR'; if(c.voice) u.voice=c.voice; u.volume=1;
    u.pitch=cl(c.pitch||1,.3,2); u.rate=cl(c.rate||1,.5,2);
    u.onstart=()=>{ if(my!==speakToken) return; clearTimeout(watch); if(i===0&&!started) onstart&&onstart(); started=true; c.on&&c.on(); };
    if(i===parts.length-1) u.onend=()=>{ clearTimeout(watch); done(); };
    /* 앞 소리를 끊은 직후에는 새 말이 소리 없이 취소되는 일이 있다 → 한 번 더 말한다 */
    u.onerror=()=>{ if(my!==speakToken) return; if(!started&&tries<2) again(); else { clearTimeout(watch); done(); } };
    return u;
  });
  const say=()=>{ if(my!==speakToken||started||tries>=2) return; tries++; utters=make(); try{ synth.resume(); }catch(e){} utters.forEach(u=>synth.speak(u));
    clearTimeout(watch); watch=setTimeout(()=>{ if(my===speakToken&&!started&&tries<2) again(); },2500); };   /* 2.5초 안에 소리가 안 나면 다시 */
  let wait=0; const again=()=>{ clearTimeout(wait); clearTimeout(watch); wait=setTimeout(()=>{ if(my!==speakToken||started) return; synth.cancel(); setTimeout(say,300); },0); };
  setTimeout(say,busy?280:80);
  speakGuard=setTimeout(done,6000+chars*650);   /* 음성이 없는 기기에서도 멈추지 않게 */
}
/* ---------- 직접 녹음한 대사: 상황을 실감 나게 연출할 때 음성 읽기 대신 튼다 (이 기기에만 저장) ---------- */
let lineAudio=null, lineRec=null; const voCache={};
async function voURL(vid){
  if(!vid) return null; if(voCache[vid]) return voCache[vid];
  try{ const b=await idbDo('readonly',st=>st.get('voice:'+vid)); if(b) return voCache[vid]=URL.createObjectURL(b); }catch(e){}
  return null;
}
async function sayLine(text,w,vid,onstart,onend){
  const t0=speakToken, url=await voURL(vid); if(t0!==speakToken) return;
  if(!url) return speakAs(text,w,onstart,onend);
  hush(); const my=++speakToken, a=lineAudio=new Audio(url); let failed=false;
  const fall=()=>{ if(failed||my!==speakToken) return; failed=true; lineAudio=null; speakAs(text,w,onstart,onend); };
  a.onplaying=()=>{ if(my===speakToken) onstart&&onstart(); };
  a.onended=()=>{ if(my===speakToken){ speakToken++; lineAudio=null; onend&&onend(); } };
  a.onerror=fall; a.play().catch(fall);
}
/* 녹음 시작/끝. done(vid)로 새 녹음의 번호를 돌려준다 */
async function lineRecToggle(btn,done){
  if(lineRec){ lineRec.stop(); return; }
  if(!window.MediaRecorder||!navigator.mediaDevices){ alert('이 브라우저에서는 녹음을 쓸 수 없습니다. 크롬이나 엣지에서 열어 주세요.'); return; }
  let stream; try{ stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}); }
  catch(e){ alert('마이크를 쓸 수 없어요. 주소창 왼쪽의 자물쇠를 눌러 마이크를 「허용」으로 바꿔 주세요.'); return; }
  hush(); const chunks=[], r=new MediaRecorder(stream), t0=Date.now(); lineRec=r;
  r.ondataavailable=e=>e.data.size&&chunks.push(e.data);
  r.onstop=async()=>{ clearTimeout(lim); stream.getTracks().forEach(t=>t.stop()); lineRec=null;
    const blob=new Blob(chunks,{type:r.mimeType||'audio/webm'});
    if(Date.now()-t0<400||!blob.size){ toast('녹음이 너무 짧습니다. 다시 해 주세요.'); done(''); return; }
    const vid=uid('v'); try{ await idbDo('readwrite',st=>st.put(blob,'voice:'+vid)); voCache[vid]=URL.createObjectURL(blob); toast('🎙 녹음을 넣었습니다. 연습할 때 이 목소리가 나옵니다.'); done(vid); }
    catch(e){ alert('녹음을 저장하지 못했습니다. 기기의 저장 공간을 확인해 주세요.'); done(''); } };
  const lim=setTimeout(()=>{ if(lineRec===r) r.stop(); },60000);          /* 한 대사는 1분까지 */
  r.start(); btn.textContent='⏹ 녹음 끝내기'; btn.classList.add('recing');
}
function voDrop(vid){ if(!vid) return; if(voCache[vid]){ URL.revokeObjectURL(voCache[vid]); delete voCache[vid]; } idbDo('readwrite',st=>st.delete('voice:'+vid)).catch(()=>{}); }
const speedNow=()=>parseFloat(state.speed)||1;
/* 인물의 목소리로 말하기 */
function speakAs(text,w,onstart,onend){
  const tone=TONES[w.tone], vo=voiceOf(w), V=voiceFor(vGender(w),voiceNo(w));
  /* 문장을 조각내지 않고 통째로 말해야 끊김 없이 자연스럽고, 조각이 빠져 안 들리는 일도 없다 */
  speakParts(sentences(speechText(text)).map(t=>({t, voice:V.voice, pitch:tone.pitch*vo[2]*V.shift, rate:tone.rate*vo[3]*speedNow()})),onstart,onend);
}
/* 읽어 주는 목소리(설명·보기·모범 대사): 읽는 곳을 노랗게 표시한다 */
function readList(items,onend){
  const V=voiceFor('f',2), clear=()=>document.querySelectorAll('.reading').forEach(e=>e.classList.remove('reading'));
  speakParts(items.map(it=>({t:speechText(it.text), voice:V.voice, pitch:V.shift, rate:speedNow(), on:()=>{ clear(); it.el&&it.el.classList.add('reading'); }})),null,()=>{ clear(); onend&&onend(); });
}
const narrate=(text,el,onend)=>readList([{text,el}],onend);
function hush(){ if(lineAudio){ try{ lineAudio.pause(); }catch(e){} lineAudio=null; } speakToken++; clearTimeout(speakGuard); synth&&synth.cancel(); document.querySelectorAll('.reading,.talking,.speaking').forEach(e=>e.classList.remove('reading','talking','speaking')); }
/* 글을 문장별로 나눠 감싼다 (문장마다 표시하며 읽기) */
const sentences=t=>(String(t).match(/[^.!?]+[.!?]*\s*/g)||[String(t)]).map(s=>s.trim()).filter(Boolean);
const sentHTML=t=>sentences(t).map(s=>`<span class="sn">${esc(s)}</span>`).join(' ');
const readSents=(el,onend)=>readList([...el.querySelectorAll('.sn')].map(s=>({text:s.textContent,el:s})),onend);

/* ============================================================
   1단계: 상황 고르기 (저장소)
   ============================================================ */
function renderLib(){
  const cats=[['all','전체','📚'],['mine','내 저장소','⭐']].concat(Object.keys(CATS).map(k=>[k,CATS[k].n,CATS[k].e]));
  $('cats').innerHTML=cats.map(([k,n,e])=>`<button data-k="${k}" aria-pressed="${state.cat===k}">${e} ${n}${k==='mine'?` ${mine.length}`:''}</button>`).join('');
  const all=mine.concat(BUILTIN), list=state.cat==='mine'?mine:state.cat==='all'?all:all.filter(s=>s.cat===state.cat);
  $('lib').innerHTML=list.length ? list.map(sc=>{ const my=mine.includes(sc); return `<article class="sc" data-id="${sc.id}">
      <div class="thumb">${thumb(sc)}</div>
      <div class="sc-b"><h3>${esc(sc.title)}</h3>
        <p class="tags">${my?'<span class="my">⭐ 내 저장소</span>':''}<span>${CATS[sc.cat].e} ${CATS[sc.cat].n}</span><span>${SKILLS[sc.skill].e} ${SKILLS[sc.skill].n}</span><span>대화 ${sc.turns.length}개</span></p>
        <p class="d">${esc(sc.desc)}</p>
        <div class="row"><button class="btn small" data-a="play">▶ 연습하기</button><button class="btn accent small" data-a="real" title="카메라와 마이크를 켜고 장면에 참여해 연습합니다">🎥 실전</button><button class="btn ghost small" data-a="edit">✏️ 설정</button><button class="btn ghost small" data-a="sheet">📄 학습지</button>${my?'<button class="btn ghost small" data-a="del" aria-label="저장소에서 지우기">🗑</button>':''}</div>
      </div></article>`; }).join('')
    : `<p class="hint">${state.cat==='mine'?'아직 내 저장소에 담은 상황이 없습니다. 「＋ 새 상황 만들기」나 상황의 「설정」에서 만들어 저장해 보세요.':'이 분류에는 상황이 없습니다.'}</p>`;
}
function initLib(){
  $('cats').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; state.cat=b.dataset.k; save(); renderLib(); });
  $('lib').addEventListener('click',e=>{
    const b=e.target.closest('[data-a]'); if(!b) return; const sc=findSc(b.closest('.sc').dataset.id); if(!sc) return;
    if(b.dataset.a==='del'){ if(confirm(`「${sc.title}」을(를) 내 저장소에서 지울까요?`)){ mine=mine.filter(s=>s!==sc); saveMine(); renderLib(); syncDir(false); } return; }
    load(sc);
    if(b.dataset.a==='play') startPractice(); else if(b.dataset.a==='real') startPractice(true); else show(b.dataset.a==='edit'?2:5);
  });
  [['o-mode','mode'],['o-speed','speed'],['o-text','text'],['o-auto','auto'],['o-wait','wait']].forEach(([id,k])=>{ $(id).value=state[k]; $(id).onchange=()=>{ state[k]=$(id).value; save(); }; });
  $('b-new').onclick=()=>{ load(norm({title:'새 상황',desc:'',who:{role:'상대',seed:newSeed(),expr:'neutral'},turns:[{them:'',good:''}]})); show(2); $('e-title').focus(); $('e-title').select(); };
  $('b-export').onclick=()=>{ if(!mine.length){ alert('내 저장소에 담은 상황이 없습니다.'); return; } download(`자기옹호_상황저장소_${today().date}.json`,new Blob([storeJSON()],{type:'application/json'})); };
  $('b-import').onclick=()=>{ $('impfile').value=''; $('impfile').click(); };
  $('impfile').addEventListener('change',async e=>{
    const f=e.target.files[0]; if(!f) return;
    try{ const j=JSON.parse(await f.text()), arr=Array.isArray(j)?j:j&&Array.isArray(j.scenarios)?j.scenarios:null; if(!arr) throw 0;
      let n=0; arr.slice(0,200).forEach(x=>{ const sc=norm(x); if(findSc(sc.id)) sc.id=uid('m'); mine.unshift(sc); n++; });
      saveMine(); state.cat='mine'; save(); renderLib(); toast(`상황 ${n}개를 내 저장소에 가져왔습니다.`);
    }catch(err){ alert('이 파일은 상황 저장소 파일이 아닙니다. 「내 저장소 내보내기」로 만든 .json 파일을 골라 주세요.'); }
  });
}
const storeJSON=()=>JSON.stringify({app:'self-advocacy-practice',version:1,saved:new Date().toISOString(),scenarios:mine},null,1);

/* ============================================================
   2단계: 상황·인물·대사 설정
   ============================================================ */
const opt=(v,t,sel)=>`<option value="${v}"${sel?' selected':''}>${t}</option>`;
const exprOpts=(v,first)=>opt('',first,!v)+Object.keys(EXPRS).map(k=>opt(k,`${EXPRS[k].e} ${EXPRS[k].n}`,v===k)).join('');
function refreshPV(){ mountScene($('pv'),cur,cur.who.expr); }
const isCustom=w=>!!(w.photo&&customs.some(c=>c.id===w.photo));
function renderPeople(){
  $('w-people').innerHTML=customs.map(c=>`<button data-photo="${c.id}" title="찍거나 넣은 사진"><img src="${c.data}" alt="내 사진"><span>내 사진</span></button>`).join('')
    +Object.keys(PEOPLE).map(k=>`<button data-v="${k}" title="${PEOPLE[k].n}"><img src="people/t/${k}.webp" alt="${PEOPLE[k].n}" loading="lazy"><span>${PEOPLE[k].n}</span></button>`).join('');
}
function renderBgs(){
  $('e-bgs').innerHTML=ubgs.map(b=>`<button data-v="${b.id}" title="내가 넣은 배경">${bgHTML(b.id)}내 배경</button>`).join('')
    +Object.keys(BGS).map(k=>`<button data-v="${k}" title="${BGS[k].n}">${bgHTML(k,true)}${BGS[k].n}</button>`).join('');
}
/* 내 사진을 배경으로 넣는다: 16:9로 잘라 이 기기에만 저장 */
async function addBg(file){
  const msg=$('bgmsg');
  try{ const url=URL.createObjectURL(file); let im; try{ im=await loadImg(url); } finally { URL.revokeObjectURL(url); }
    const W=1280, H=720, cv=document.createElement('canvas'); cv.width=W; cv.height=H;
    const k=Math.max(W/im.naturalWidth,H/im.naturalHeight), sw=W/k, sh=H/k, c=cv.getContext('2d'); c.imageSmoothingQuality='high';
    c.drawImage(im,(im.naturalWidth-sw)/2,(im.naturalHeight-sh)/2,sw,sh,0,0,W,H);
    const b={id:'b'+Date.now().toString(36)+Math.floor(Math.random()*1e4), data:cv.toDataURL('image/jpeg',.8)};
    ubgs.unshift(b); while(ubgs.length>6){ delete BG_USER[ubgs.pop().id]; }
    let kept=lsSet(BKEY,ubgs); while(!kept&&ubgs.length>1){ delete BG_USER[ubgs.pop().id]; kept=lsSet(BKEY,ubgs); }
    BG_USER[b.id]=b.data; cur.bg=b.id; imgCache={};
    msg.textContent=kept?'✔ 배경 사진을 넣었습니다. (이 기기에만 저장됩니다)':'⚠️ 저장 공간이 부족해 창을 닫으면 배경이 사라집니다.';
    save(); renderBgs(); syncEditor(); refreshPV();
  }catch(e){ msg.textContent='⚠️ 이 사진은 열 수 없습니다. JPG나 PNG 사진을 골라 주세요.'; }
}
function syncEditor(){
  const w=cur.who, real=w.mode==='real', custom=real&&isCustom(w), sel=custom?w.photo:(w.person||autoPerson(w));
  $('w-mode').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===w.mode));
  $('w-real').hidden=!real; $('w-draw').hidden=real; $('w-fxbox').hidden=!real;
  $('w-people').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.photo||b.dataset.v)===sel));
  $('w-exprs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===w.expr));
  $('e-bgs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===cur.bg));
  $('e-bgdel').hidden=!BG_USER[cur.bg];
  $('w-del').hidden=!custom; $('w-cut').checked=w.cut; $('w-cutrow').hidden=!customs.length;
  ['yaw','pitch','tilt'].forEach(k=>{ $('w-'+k).value=w[k]; $('w-'+k+'-o').textContent=(w[k]>0?'+':'')+w[k]+'°'; });
  $('w-fx').querySelectorAll('input').forEach(i=>{ const v=w.fx[i.dataset.k]||0; i.value=v; i.nextElementSibling.textContent=(v>0?'+':'')+v; });
  const g=vGender(w); $('w-voice').innerHTML=opt(0,`자동 (${VOICES[g][voiceNo(Object.assign({},w,{voice:0}))][0]})`,!w.voice)+VOICES[g].map((v,i)=>opt(i+1,`${v[0]} · ${v[1]}`,w.voice===i+1)).join('');
}
function fillEditor(){
  const w=cur.who;
  $('e-title').value=cur.title; $('e-desc').value=cur.desc; $('e-after').value=cur.after; $('e-end').value=cur.end; window.endVoSync&&endVoSync();
  $('e-cat').value=cur.cat; $('e-skill').value=cur.skill; $('e-endexpr').innerHTML=exprOpts(cur.endExpr,'표정: 기본');
  $('w-role').value=w.role; $('w-age').value=w.age; $('w-gender').value=w.gender; $('w-outfit').value=w.outfit;
  $('w-glasses').value=w.glasses===true?'1':w.glasses===false?'0':''; $('w-vg').value=w.vg; $('w-tone').value=w.tone;
  $('sharebox').hidden=true; $('upmsg').textContent='';
  renderPeople(); syncEditor(); renderTurns(); refreshPV();
}
/* 찍거나 고른 사진을 인물로 넣는다: 얼굴 찾기 + 배경 지우기 (모두 이 기기 안에서) */
async function addPhoto(blob){
  const msg=$('upmsg'); msg.textContent='⏳ 사진에서 얼굴을 찾고 배경을 지우는 중… (처음에는 조금 걸려요)';
  try{ const {c,modelFailed}=await makeCustom(blob);
    customs.push(c); while(customs.length>6) customs.shift();
    let kept=lsSet(PKEY,customs); while(!kept&&customs.length>1){ customs.shift(); kept=lsSet(PKEY,customs); }
    cur.who.mode='real'; cur.who.photo=c.id;
    msg.textContent = modelFailed ? '⚠️ 얼굴 인식 도구를 불러오지 못해 움직임 없이 사진만 넣었습니다. 인터넷 연결을 확인해 주세요.'
      : !c.rig ? '⚠️ 얼굴을 찾지 못해 움직임 없이 사진만 넣었습니다. 얼굴이 정면으로 크게 나온 사진을 써 보세요.'
      : !kept ? '⚠️ 저장 공간이 부족해 창을 닫으면 사진이 사라집니다.'
      : c.mask ? '✔ 사진을 넣고 배경을 지웠습니다. 눈·눈동자·입·표정이 움직입니다.' : '✔ 사진을 넣었습니다. (배경은 지우지 못했습니다.) 눈·입·표정이 움직입니다.';
    save(); renderPeople(); syncEditor(); refreshPV();
  }catch(err){ msg.textContent='⚠️ 이 사진은 열 수 없습니다. JPG나 PNG 사진을 골라 주세요.'; }
}
/* 사진 찍기 */
let shootStream=null, shootTimer=0;
async function shootOpen(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ alert('이 브라우저에서는 카메라를 쓸 수 없습니다. 크롬이나 엣지에서 https 주소로 열어 주세요.'); return; }
  try{ shootStream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:960},facingMode:'user'}}); }
  catch(e){ alert('카메라를 쓸 수 없어요. 주소창 왼쪽의 자물쇠를 눌러 카메라를 「허용」으로 바꿔 주세요.'); return; }
  const v=$('sh-v'), d=$('shoot'); v.srcObject=shootStream; v.play().catch(()=>{}); $('sh-count').textContent='';
  if(d.showModal) d.showModal(); else d.setAttribute('open','');
}
function shootClose(){
  clearInterval(shootTimer); shootTimer=0;
  if(shootStream){ shootStream.getTracks().forEach(t=>t.stop()); shootStream=null; }
  $('sh-v').srcObject=null; const d=$('shoot'); if(d.open){ if(d.close) d.close(); else d.removeAttribute('open'); }
}
function shootSnap(){
  const v=$('sh-v'); if(!v.videoWidth) return;
  const c=document.createElement('canvas'); c.width=v.videoWidth; c.height=v.videoHeight; c.getContext('2d').drawImage(v,0,0);
  c.toBlob(b=>{ shootClose(); if(b) addPhoto(b); },'image/jpeg',.92);
}
function renderTurns(){
  $('turns').innerHTML=cur.turns.map((t,i)=>`<div class="turn" data-i="${i}">
    <div class="turn-h"><b>대화 ${i+1}</b><span class="row"><button class="btn say" data-a="up" ${i?'':'disabled'} aria-label="위로">↑</button><button class="btn say" data-a="down" ${i<cur.turns.length-1?'':'disabled'} aria-label="아래로">↓</button><button class="btn say" data-a="del" aria-label="이 대화 지우기">🗑</button></span></div>
    <div class="lab"><span>🗨️ 상대가 하는 말</span><span class="row"><select data-f="expr" aria-label="이 말을 할 때 표정">${exprOpts(t.expr,'표정: 기본')}</select><button class="btn say" data-a="hear">🔊 듣기</button><button class="btn say" data-a="vrec" title="이 대사를 내 목소리로 녹음해 넣습니다">🎙 ${t.vid?'다시 녹음':'녹음'}</button>${t.vid?'<button class="btn say" data-a="vdel" title="녹음을 지우고 음성 읽기로 되돌립니다">✕ 녹음 지우기</button>':''}</span></div>
    ${t.vid?'<p class="hint vo">🎙 녹음한 목소리가 나옵니다.</p>':''}
    <textarea data-f="them" rows="2" maxlength="200" placeholder="상대의 말 (비워 두면 내가 먼저 말합니다)">${esc(t.them)}</textarea>
    <div class="lab"><span>🙋 내가 할 말 (자기옹호)</span><button class="btn say" data-a="read">🔊 읽기</button></div>
    <textarea data-f="good" class="good" rows="2" maxlength="200" placeholder="내 생각과 마음을 또렷하게 전하는 말">${esc(t.good)}</textarea>
    <div class="g2">
      <div><div class="lab"><span>😶 소극적인 말</span></div><textarea data-f="passive" rows="2" maxlength="200" placeholder="참거나 말하지 못하는 모습">${esc(t.passive)}</textarea></div>
      <div><div class="lab"><span>😠 공격적인 말</span></div><textarea data-f="aggressive" rows="2" maxlength="200" placeholder="화내거나 거칠게 말하는 모습">${esc(t.aggressive)}</textarea></div>
    </div>
    <div class="lab"><span>💡 도움말</span></div><input type="text" data-f="tip" maxlength="200" value="${esc(t.tip)}" placeholder="예) 상대의 눈을 보고 말해요.">
  </div>`).join('')||'<p class="hint">대화가 없습니다. 「＋ 대화 추가」를 눌러 주세요.</p>';
}
function generate(){
  const G=GEN[cur.skill], p=+$('g-polite').value, them=$('g-them').value.trim(), reason=$('g-reason').value.trim(), want=$('g-want').value.trim(), helper=$('g-helper').value.trim()||'선생님';
  if(!them||!reason){ alert('「상대가 하는 말」과 「내 마음·이유」를 써 주세요.'); return; }
  if(cur.turns.some(t=>t.good.trim())&&!confirm('지금 있는 대사를 지우고 새로 만들까요?')) return;
  const st=SKILLS[cur.skill].steps, j=(...a)=>a.filter(Boolean).join(' ');
  cur.turns=(G.fam==='stand' ? [
    {them, good:j(G.open[p],reason), passive:G.pas[p], aggressive:G.agg[p], tip:st[0]},
    {them:G.press[p], expr:'annoyed', good:j(p?'다시 말할게.':'다시 말씀드릴게요.',reason,want), passive:p?'…알았어. 그럼 이번만이야.':'…네, 그럼 이번만요.', aggressive:p?'몇 번을 말해! 귀가 없어?':'몇 번을 말해요! 못 들었어요?', tip:st[2]},
    {them:G.press2[p], expr:'angry', good:p?`계속 그러면 ${helper}께 말할 거야.`:`계속 그러시면 ${helper}께 말씀드릴 거예요.`, passive:p?'…미안해. 내가 잘못했어.':'…죄송해요. 제가 잘못했어요.', aggressive:p?'너 진짜 가만 안 둬!':'정말 가만 안 있을 거예요!', tip:st[3]}
  ] : [
    {them, good:j(G.open[p],reason,want), passive:G.pas[p], aggressive:G.agg[p], tip:st[0]},
    {them:p?'나 지금 좀 바쁜데.':'지금 좀 바쁜데요.', expr:'annoyed', good:j(p?'바쁜데 미안해.':'바쁘신데 죄송해요.',want||reason), passive:p?'…알았어. 미안해.':'…네, 죄송합니다.', aggressive:G.agg[p], tip:st[2]},
    {them:p?'나도 잘 모르겠어.':'저도 잘 모르겠네요.', expr:'worried', good:p?`알았어. 그러면 ${helper}께 여쭤볼게. 고마워.`:`알겠어요. 그러면 ${helper}께 여쭤볼게요. 감사합니다.`, passive:p?'…그럼 됐어.':'…그럼 됐어요.', aggressive:p?'모르면 어떡해! 도움이 안 되네!':'모르면 어떡해요! 도움이 안 되네요!', tip:st[3]}
  ]).map(t=>norm({turns:[t]}).turns[0]);
  save(); renderTurns(); toast('대사 3개를 만들었습니다. 아래에서 고쳐 보세요.');
}
function saveToStore(){
  if(BUILTIN.some(s=>s.id===cur.id)) cur.id=uid('m');
  const i=mine.findIndex(s=>s.id===cur.id);
  if(i<0) mine.unshift(clone(cur)); else mine[i]=clone(cur);
  save(); toast(saveMine()?'⭐ 내 저장소에 저장했습니다.':'저장 공간이 부족합니다. 넣은 사진이나 오래된 상황을 지워 주세요.'); syncDir(false);
}
/* 링크로 나누기: 상황을 눌러 담아 주소에 넣는다 (서버에 저장하지 않는다) */
const b64u=bytes=>{ let s=''; bytes.forEach(b=>s+=String.fromCharCode(b)); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); };
const unb64u=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const pipe=async(bytes,T)=>new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new T('deflate-raw'))).arrayBuffer());
async function pack(sc){
  const o=clone(sc); delete o.id; o.who.photo=''; o.turns.forEach(t=>t.vid=''); o.endVid=''; if(!BGS[o.bg]) o.bg='classroom';
  const bytes=new TextEncoder().encode(JSON.stringify(o));
  try{ if(window.CompressionStream) return 'z'+b64u(await pipe(bytes,CompressionStream)); }catch(e){}
  return 'j'+b64u(bytes);
}
async function unpack(t){ let bytes=unb64u(t.slice(1)); if(t[0]==='z') bytes=await pipe(bytes,DecompressionStream); return norm(JSON.parse(new TextDecoder().decode(bytes))); }
async function shareURL(sc){
  const base=location.href.split('#')[0], b=BUILTIN.find(s=>s.id===sc.id);
  return base+(b&&JSON.stringify(b)===JSON.stringify(sc) ? '#id='+sc.id : '#s='+await pack(sc));
}
function qrSVG(url){ try{ if(url.length>1500) return ''; const q=qrcode(0,'L'); q.addData(url); q.make(); return q.createSvgTag({cellSize:4,margin:8,scalable:true}); }catch(e){ return ''; } }

function initEditor(){
  $('e-cat').innerHTML=Object.keys(CATS).map(k=>opt(k,`${CATS[k].e} ${CATS[k].n}`)).join('');
  $('e-skill').innerHTML=Object.keys(SKILLS).map(k=>opt(k,`${SKILLS[k].e} ${SKILLS[k].n}`)).join('');
  $('w-age').innerHTML=Object.keys(AGE_K).map(k=>opt(k,AGE_K[k])).join('');
  $('w-outfit').innerHTML=Object.keys(OUTFITS).map(k=>opt(k,OUTFITS[k])).join('');
  $('w-tone').innerHTML=Object.keys(TONES).map(k=>opt(k,TONES[k].n)).join('');
  $('w-exprs').innerHTML=Object.keys(EXPRS).map(k=>`<button data-v="${k}">${EXPRS[k].e} ${EXPRS[k].n}</button>`).join('');
  $('w-fx').innerHTML=FX.map(([k,n,lo,hi,min])=>`<div class="slider fx"><span>${n}<small>${lo?lo+' ↔ '+hi:hi}</small></span><input type="range" data-k="${k}" min="${min}" max="100" step="5" aria-label="${n}"><output></output></div>`).join('');
  renderBgs();
  const w=()=>cur.who, upd=()=>{ save(); syncEditor(); refreshPV(); }, on=(id,ev,fn)=>$(id).addEventListener(ev,fn);
  [['e-title','title'],['e-desc','desc'],['e-after','after'],['e-end','end']].forEach(([id,k])=>on(id,'input',()=>{ cur[k]=$(id).value; save(); }));
  [['e-cat','cat'],['e-skill','skill'],['e-endexpr','endExpr']].forEach(([id,k])=>on(id,'change',()=>{ cur[k]=$(id).value; save(); }));
  on('w-role','input',()=>{ w().role=$('w-role').value.trim()||'상대'; save(); });
  [['w-age','age'],['w-outfit','outfit'],['w-vg','vg'],['w-tone','tone']].forEach(([id,k])=>on(id,'change',()=>{ w()[k]=$(id).value; if(k==='age'||k==='outfit') w().person=''; upd(); }));
  on('w-gender','change',()=>{ w().gender=$('w-gender').value; w().person=''; upd(); });
  on('w-voice','change',()=>{ w().voice=+$('w-voice').value; upd(); });
  on('w-glasses','change',()=>{ const v=$('w-glasses').value; w().glasses=v===''?null:v==='1'; upd(); });
  on('w-roll','click',()=>{ w().seed=newSeed(); upd(); });
  on('w-front','click',()=>{ w().yaw=w().pitch=w().tilt=0; upd(); });
  ['yaw','pitch','tilt'].forEach(k=>on('w-'+k,'input',()=>{ w()[k]=+$('w-'+k).value; upd(); }));
  const chip=(id,fn)=>on(id,'click',e=>{ const b=e.target.closest('button'); if(b){ fn(b.dataset.v); upd(); } });
  chip('w-mode',v=>w().mode=v); chip('w-exprs',v=>w().expr=v); chip('e-bgs',v=>cur.bg=v);
  on('w-people','click',e=>{ const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.photo) w().photo=b.dataset.photo;
    else { const k=b.dataset.v; w().person=k; w().photo=''; w().gender=PEOPLE[k].g; w().age=PEOPLE[k].age; $('w-gender').value=w().gender; $('w-age').value=w().age; }
    upd(); });
  on('w-fx','input',e=>{ const k=e.target.dataset.k; if(!k) return; const v=+e.target.value; if(v) w().fx[k]=v; else delete w().fx[k]; upd(); });
  on('w-fx0','click',()=>{ w().fx={}; upd(); });
  on('w-cut','change',()=>{ w().cut=$('w-cut').checked; upd(); });
  on('w-del','click',()=>{ if(!isCustom(w())||!confirm('이 사진을 지울까요?')) return; customs=customs.filter(c=>c.id!==w().photo); lsSet(PKEY,customs); w().photo=''; renderPeople(); upd(); });
  on('e-bgadd','click',()=>{ $('bgfile').value=''; $('bgfile').click(); });
  on('bgfile','change',e=>{ const f=e.target.files[0]; if(f) addBg(f); });
  on('e-bgdel','click',()=>{ if(!BG_USER[cur.bg]||!confirm('이 배경 사진을 지울까요?')) return; ubgs=ubgs.filter(b=>b.id!==cur.bg); delete BG_USER[cur.bg]; lsSet(BKEY,ubgs); cur.bg='classroom'; $('bgmsg').textContent=''; renderBgs(); upd(); });
  on('w-up','click',()=>{ $('upfile').value=''; $('upfile').click(); });
  on('upfile','change',e=>{ const file=e.target.files[0]; if(file) addPhoto(file); });
  on('w-shoot','click',shootOpen); on('sh-cancel','click',shootClose); on('sh-now','click',shootSnap);
  on('sh-go','click',()=>{ if(shootTimer) return; let n=3; $('sh-count').textContent=n;
    shootTimer=setInterval(()=>{ n--; if(n>0) $('sh-count').textContent=n; else { clearInterval(shootTimer); shootTimer=0; $('sh-count').textContent='📸'; shootSnap(); } },1000); });
  on('shoot','close',shootClose);
  const pvTalk=(text,vid)=>{ hush(); const pv=$('pv'); sayLine(text,w(),vid,()=>pv.classList.add('talking'),()=>pv.classList.remove('talking')); };
  on('w-hear','click',()=>{ const t=cur.turns.find(t=>t.them.trim()); pvTalk(t?t.them:`안녕하세요. 저는 ${w().role}입니다.`); });
  on('e-endhear','click',()=>{ if(cur.end.trim()){ mountScene($('pv'),cur,cur.endExpr||w().expr); pvTalk(cur.end,cur.endVid); } });
  const endVo=()=>{ $('e-endrec').textContent=cur.endVid?'🎙 다시 녹음':'🎙 녹음'; $('e-endrec').classList.remove('recing'); $('e-enddel').hidden=!cur.endVid; };
  on('e-endrec','click',()=>{ if(!lineRec&&!cur.end.trim()){ alert('먼저 마지막 말을 글로 써 주세요.'); return; } lineRecToggle($('e-endrec'),vid=>{ if(vid){ voDrop(cur.endVid); cur.endVid=vid; save(); } endVo(); }); });
  on('e-enddel','click',()=>{ voDrop(cur.endVid); cur.endVid=''; save(); endVo(); });
  window.endVoSync=endVo;
  on('turns','input',e=>{ const f=e.target.dataset.f, box=e.target.closest('.turn'); if(!f||!box) return; cur.turns[+box.dataset.i][f]=e.target.value; save(); });
  on('turns','click',e=>{
    const b=e.target.closest('[data-a]'); if(!b) return; const i=+b.closest('.turn').dataset.i, t=cur.turns[i], a=b.dataset.a;
    if(a==='hear'){ if(t.them.trim()){ mountScene($('pv'),cur,t.expr||w().expr); pvTalk(t.them,t.vid); } return; }
    if(a==='vrec'){ if(!lineRec&&!t.them.trim()){ alert('먼저 「상대가 하는 말」을 글로 써 주세요. (화면과 자막에 나옵니다)'); return; } lineRecToggle(b,vid=>{ if(vid){ voDrop(t.vid); t.vid=vid; save(); } renderTurns(); }); return; }
    if(a==='vdel'){ voDrop(t.vid); t.vid=''; save(); renderTurns(); return; }
    if(a==='read'){ hush(); narrate(t.good,b.closest('.turn').querySelector('.good')); return; }
    if(a==='del'){ if(t.good.trim()&&!confirm(`대화 ${i+1}을(를) 지울까요?`)) return; cur.turns.splice(i,1); }
    if(a==='up') cur.turns.splice(i-1,0,cur.turns.splice(i,1)[0]);
    if(a==='down') cur.turns.splice(i+1,0,cur.turns.splice(i,1)[0]);
    save(); renderTurns();
  });
  on('t-add','click',()=>{ if(cur.turns.length>=12){ alert('대화는 12개까지 넣을 수 있습니다.'); return; } cur.turns.push(norm({turns:[{}]}).turns[0]); save(); renderTurns(); const ta=$('turns').querySelectorAll('textarea[data-f="them"]'); ta[ta.length-1].focus(); });
  on('e-real','click',()=>startPractice(true));
  on('g-make','click',generate);
  on('e-save','click',saveToStore);
  on('e-share','click',async()=>{
    const url=await shareURL(cur), qr=qrSVG(url);
    $('sharebox').hidden=false; $('sharelink').value=url; $('shareqr').innerHTML=qr;
    $('sharenote').textContent=(qr?'':'내용이 길어 QR은 만들 수 없습니다. 링크를 보내 주세요. ')+(cur.who.mode==='real'&&isCustom(cur.who)?'찍거나 넣은 사진은 링크에 담기지 않아, 받는 사람에게는 기본 인물이 보입니다. ':'')+(BG_USER[cur.bg]?'내가 넣은 배경 사진도 링크에 담기지 않습니다.':'');
  });
  on('sharecopy','click',async()=>{ try{ await navigator.clipboard.writeText($('sharelink').value); toast('링크를 복사했습니다.'); }catch(e){ $('sharelink').select(); document.execCommand('copy'); toast('링크를 복사했습니다.'); } });
  document.addEventListener('click',e=>{ const b=e.target.closest('[data-read]'); if(!b) return; const el=$(b.dataset.read); hush(); if(el.value.trim()) narrate(el.value,el); });
}

/* ============================================================
   3단계: 연습
   ============================================================ */
let S=null;
const FB={passive:'😶 이렇게 하면 상대가 내 마음을 알 수 없어요. 다시 골라 볼까요?', aggressive:'😠 이렇게 말하면 상대도 화가 나고 싸움이 될 수 있어요. 다시 골라 볼까요?', good:'👍 좋아요! 내 마음을 또렷하게 말했어요.'};
const RATE={good:'😀 잘했어요',soso:'🙂 보통이에요',again:'💪 다시 연습할래요'};
/* real=true: 실전 모의 상황 — 카메라·마이크를 켜고 참여한다 */
async function startPractice(real){
  real=real===true; const camMode=real?'rec':'off'; if(!real&&cam) camOff();   /* 실전 연습은 카메라·마이크를 켜고 영상으로 남긴다 */
  const turns=cur.turns.filter(t=>t.good.trim());
  if(!turns.length){ alert('「내가 할 말」을 한 개 이상 넣어 주세요.'); show(2); return; }
  ansStop(); hush(); stopVoiceRec(); imgCache={};
  if(vURL&&!vrec){ URL.revokeObjectURL(vURL); vURL=''; vBlob=null; vName=''; vSaved=''; }   /* 앞 연습의 영상은 새 연습을 시작하면 비운다 */
  S={turns,i:-1,phase:'intro',show:state.text==='show',real,log:turns.map(()=>({tries:0,rate:''})),opts:[],wrong:[],fb:'',line:'',expr:null,rec:null};
  show(3); setScene(cur.who.expr); paintStage();
  if(camMode!=='off'&&!cam){ await camOn(); if(cam&&camMode==='rec') recStart(); paintStage(); if(cam&&real) toast('🎥 실전 연습: 카메라·마이크를 켜고 녹화합니다. 상대를 보고 소리 내어 말해 보세요.'); }
  else if(cam&&camMode==='rec'&&!vrec) recStart();
  if(S&&S.phase==='intro'&&state.auto==='on') readIntro();
}
function setScene(expr){ expr=expr||cur.who.expr; if(S.expr===expr) return; S.expr=expr; mountScene($('st-scene'),cur,expr); }
function talk(on){ $('st-scene').classList.toggle('talking',on); $('st-who').classList.toggle('speaking',on); }
function readIntro(){ const d=$('st-desc'); if(d) readSents(d); }
function themSay(text,expr,then,vid){ setScene(expr); S.line=text; S.vid=vid||''; paintStage(); sayLine(text,cur.who,S.vid,()=>talk(true),()=>{ talk(false); then&&then(); }); }
function goTurn(i){
  ansStop(); stopVoiceRec(); hush(); S.i=i; S.wrong=[]; S.fb=''; const t=S.turns[i];
  const o=[['good',t.good],['passive',t.passive],['aggressive',t.aggressive]].filter(x=>x[1].trim());
  for(let k=o.length-1;k>0;k--){ const j=Math.floor(Math.random()*(k+1)); [o[k],o[j]]=[o[j],o[k]]; }
  S.opts=o;
  if(t.them.trim()){ S.phase='them'; themSay(t.them,t.expr,afterThem,t.vid); } else { S.line=''; setScene(t.expr); afterThem(); }
}
function afterThem(){
  talk(false);
  S.phase = S.real ? 'free' : state.mode==='choose'&&S.opts.length>1 ? 'choose' : state.mode==='free' ? 'free' : 'say';
  if(S.real) ansStart();
  paintStage(); autoRead();
}
/* 실전: 대답할 시간을 주고, 시간이 지나면 다음 대화로 넘어간다 (0 = 직접 넘기기) */
let ansTimer=0;
function ansStop(){ clearInterval(ansTimer); ansTimer=0; }
function ansStart(){
  ansStop(); const sec=+state.wait||0; S.left=sec; S.total=sec; S.paused=false; if(!sec) return;
  ansTimer=setInterval(()=>{
    if(!S||S.phase!=='free'||!$('s3').classList.contains('on')) return ansStop();
    if(S.paused||voiceRec) return;                 /* 멈춤 중이거나 목소리를 녹음하는 동안은 기다린다 */
    S.left-=.25; ansShow();
    if(S.left<=0){ ansStop(); nextStep(); }
  },250);
}
function ansShow(){ const el=$('st-time'); if(!el||!S.total) return;
  el.querySelector('i').style.width=cl(S.left/S.total*100,0,100)+'%'; el.querySelector('b').textContent=S.paused?'⏸ 멈춤':`⏳ 대답할 시간 ${Math.max(0,Math.ceil(S.left))}초`; }
function autoRead(){
  if(state.auto!=='on'||!S) return; const t=S.turns[S.i], q=id=>$(id);
  if(S.phase==='choose') readOpts();
  else if(S.phase==='free') narrate(S.real?'내 말로 대답해 보세요.':'내 말로 대답해 보세요. '+t.tip,q('st-free'));
  else if(S.phase==='say') readList((S.fb==='good'?[{text:'좋아요. 내 마음을 또렷하게 말했어요.',el:q('st-fb')}]:[]).concat([{text:'이렇게 말해요.',el:null},{text:t.good,el:q('st-line')}]));
  else if(S.phase==='after') readSents(q('st-after'));
}
function readOpts(){ readList([{text:'어떻게 말할까요? 알맞은 말을 골라 보세요.',el:$('st-ask')}].concat(S.opts.map((o,k)=>({text:`${k+1}번. ${o[1]}`,el:document.querySelector(`.opt[data-k="${o[0]}"]`)})).filter(x=>!S.wrong.includes(x.el&&x.el.dataset.k)))); }
function pick(k){
  hush(); S.log[S.i].tries++;
  if(k==='good'){ S.fb='good'; S.phase='say'; paintStage(); autoRead(); return; }
  if(!S.wrong.includes(k)) S.wrong.push(k); S.fb=k; paintStage();
  if(state.auto==='on') narrate(FB[k],$('st-fb'));
}
function nextStep(){ stopVoiceRec(); if(S.i<S.turns.length-1) goTurn(S.i+1); else finish(); }
function finish(){ ansStop(); hush(); if(cur.end.trim()){ S.phase='end'; themSay(cur.end,cur.endExpr,toAfter,cur.endVid); } else toAfter(); }
function toAfter(){
  talk(false); S.phase='after'; S.line='';
  if(!S.rec){ S.rec=addRecord(); syncDir(false); }
  if(vrec) setTimeout(recStop,900);     /* 마지막 장면이 조금 더 담기게 */
  paintStage(); autoRead();
}
const videoHTML=()=>vURL?`<div class="myvideo"><b>🎬 녹화한 영상</b><video controls playsinline src="${vURL}"></video><div class="row" style="margin-top:8px"><button class="btn accent" data-v="save">⬇ 영상 저장하기</button>${window.showDirectoryPicker?'<button class="btn" data-v="dir">📁 컴퓨터 폴더에 저장</button>':''}<span class="hint" style="margin:0">${vSaved==='folder'?'✔ 컴퓨터 폴더(영상)에 저장했습니다.':vSaved==='down'?'✔ 내려받기 폴더에 저장했습니다.':'저장하지 않으면 창을 닫을 때 사라집니다.'}</span></div></div>`:'';

function paintStage(){
  if(!S) return; const n=S.turns.length, t=S.turns[S.i]||{}, w=cur.who, P=S.phase, sk=SKILLS[cur.skill], last=S.i>=n-1;
  $('st-who').innerHTML=`${esc(w.role)}<span class="wave"><i></i><i></i><i></i></span>`;
  $('st-no').textContent = P==='intro'?'상황 알기':P==='end'?'마무리':P==='after'?'연습 끝':`대화 ${S.i+1} / ${n}`;
  const pill=$('st-pill'), mineTurn=P==='choose'||P==='free'||P==='say';
  pill.className='pill'+(mineTurn?' me':''); pill.hidden=P==='intro'||P==='after';
  pill.textContent = mineTurn ? '🙋 이제 내가 말할 차례예요' : `🔊 ${josa(w.role,'이','가')} 말하는 중`;
  const th=$('st-them'); th.hidden=P==='intro'||P==='after'||!S.line.trim();
  th.className='them'+(S.show?'':' hid'); th.innerHTML=`<small>${esc(w.role)}</small>`+(S.show?esc(S.line):'👂 글자 없이 잘 들어 보세요.');
  const tgl=`<button class="btn ghost" data-s="toggle">${S.show?'🙈 글자 숨기기':'👀 글자 보기'}</button>`, again=S.line.trim()?`<button class="btn ghost" data-s="again">🔊 상대 말 다시 듣기</button>`:'';
  let body='', ctrl='';
  if(P==='intro'){
    body=`<div class="card intro"><h2>${esc(cur.title)}</h2><p class="desc" id="st-desc">${sentHTML(cur.desc||'상대의 말을 잘 듣고 내 생각을 말해 보세요.')}</p>
      <div class="formula"><b>${sk.e} ${sk.n}</b> — 이렇게 말해요<ol>${sk.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol></div></div>`;
    ctrl=`<button class="btn ghost" data-s="readintro">🔊 읽어 주기</button><button class="btn accent" data-s="begin">시작하기 ▶</button>`;
  } else if(P==='them'||P==='end'){
    ctrl=again+tgl+`<button class="btn" data-s="skip">넘어가기 ▶</button>`;
  } else if(P==='choose'){
    body=`<p class="ask" id="st-ask">🙋 어떻게 말할까요? 알맞은 말을 골라 보세요.</p><div class="opts">${S.opts.map((o,k)=>{ const no=S.wrong.includes(o[0]);
      return `<div class="opt${no?' no':''}" data-k="${o[0]}"><span class="n">${no?'✕':k+1}</span><button class="pick" data-s="pick" data-k="${o[0]}"${no?' disabled':''}>${esc(o[1])}</button><button class="btn say" data-s="ropt" data-k="${o[0]}" aria-label="${k+1}번 읽어 주기">🔊</button></div>`; }).join('')}</div>
      ${S.fb&&S.fb!=='good'?`<div class="fb bad" id="st-fb">${FB[S.fb]}</div>`:''}`;
    ctrl=again+`<button class="btn ghost" data-s="ropts">🔊 보기 읽어 주기</button>`;
  } else if(P==='free'&&S.real){   /* 실전: 답변 예시를 숨기고 스스로 말한다 */
    body=`<div class="model" id="st-free"><div class="k">🙋 내 말로 대답해 보세요 · 상대를 보고 소리 내어 말해요</div>
      ${S.total?`<div class="anstime" id="st-time"><b></b><span><i></i></span><button class="btn ghost small" data-s="pause">${S.paused?'▶ 계속':'⏸ 멈춤'}</button><button class="btn ghost small" data-s="more">＋10초</button></div>`:''}
      <div class="row" style="margin-top:10px"><button class="btn ghost small" data-s="rec" id="b-rec">🎙 내 목소리 녹음</button><button class="btn ghost small" data-s="play" id="b-play" disabled>▶ 내 목소리 듣기</button><button class="btn ghost small" data-s="model">💡 예시 답 보기</button></div></div>`;
    ctrl=`<button class="btn ghost" data-s="prev"${S.i>0?'':' disabled'}>◀ 이전</button>`+again+`<button class="btn" data-s="next">${last?(cur.end.trim()?'마무리 듣기 ▶':'연습 마치기 ✔'):'다음 대화 ▶'}</button>`;
  } else if(P==='free'){
    body=`<div class="model" id="st-free"><div class="k">🙋 내 말로 대답해 보세요</div>${t.tip?`<div class="tip">💡 ${esc(t.tip)}</div>`:''}</div>`;
    ctrl=again+`<button class="btn" data-s="model">모범 대사 보기 ▶</button>`;
  } else if(P==='say'){
    body=`${S.fb==='good'?`<div class="fb good" id="st-fb" style="margin:0 0 8px">${FB.good}</div>`:''}
      <div class="model"><div class="k">🙋 이렇게 말해요 · 소리 내어 따라 말해 보세요</div><div class="line" id="st-line">${esc(t.good)}</div>${t.tip?`<div class="tip">💡 ${esc(t.tip)}</div>`:''}
      <div class="row" style="margin-top:10px"><button class="btn small" data-s="rmodel">🔊 들어 보기</button>${S.real?'<button class="btn ghost small" data-s="rec" id="b-rec">🎙 내 목소리 녹음</button><button class="btn ghost small" data-s="play" id="b-play" disabled>▶ 내 목소리 듣기</button>':''}</div>
      ${S.real?'':`<div class="rate" id="st-rate">스스로 점검 ${Object.keys(RATE).map(k=>`<button data-s="rate" data-v="${k}" aria-pressed="${S.log[S.i].rate===k}">${RATE[k]}</button>`).join('')}</div>`}</div>`;
    ctrl=`<button class="btn ghost" data-s="prev"${S.i>0?'':' disabled'}>◀ 이전</button>`+again+`<button class="btn" data-s="next">${last?(cur.end.trim()?'마무리 듣기 ▶':'연습 마치기 ✔'):'다음 대화 ▶'}</button>`;
  } else if(P==='after'){
    body=`<div class="card intro"><h2>🎉 참 잘했어요!</h2><p class="desc" id="st-after">${sentHTML(cur.after||'내 생각과 마음을 또렷하게 말하는 연습을 했어요.')}</p>${videoHTML()}</div>`;
    ctrl=`<button class="btn ghost" data-s="readafter">🔊 읽어 주기</button><button class="btn ghost" data-s="restart">🔁 다시 연습</button><button class="btn accent" data-s="review">돌아보기 ▶</button>`;
  }
  $('st-body').innerHTML=body; $('st-ctrl').innerHTML=ctrl; ansShow();
  $('b-cam').hidden=$('b-vrec').hidden=!S.real; $('s3').classList.toggle('realmode',!!S.real);
  $('b-cam').classList.toggle('on',!!cam); $('b-cam').textContent=cam?'📷 카메라·마이크 끄기':'📷 카메라·마이크';
  $('b-vrec').classList.toggle('recing',!!vrec); $('b-vrec').textContent=vrec?'⏹ 녹화 끝내기':'⏺ 녹화';
  $('campip').hidden=!cam; if(cam) pipApply();
}
/* 카메라 창: 끌어서 옮기기 · 크기 바꾸기 · 고정 */
const PIP0={v:2,x:.58,y:.17,w:.34,lock:false,cut:false};   /* 실전: 나는 오른쪽, 상대는 왼쪽 */
function pipFix(){   /* 카메라 창은 오른쪽에 크게 고정한다 (옮기기·크기 조절 없음) */
  const p=state.pip=Object.assign({},PIP0,state.pip||{}), box=$('campip').parentElement, bw=box.clientWidth||1280, bh=box.clientHeight||720;
  p.v=3; p.lock=true; p.w=.46; let hf=p.w*bw*.75/bh; if(hf>.82){ p.w=.82*bh/(bw*.75); hf=.82; }
  p.x=1-p.w-.025; p.y=Math.max(.15,(1-hf)/2+.03); if(p.y+hf>.99) p.y=.99-hf; return {p,hf};
}
function pipApply(){
  const {p}=pipFix(), el=$('campip'), b=$('pip-lock');
  el.style.left=(p.x*100)+'%'; el.style.top=(p.y*100)+'%'; el.style.width=(p.w*100)+'%';
  el.classList.toggle('cut',!!(p.cut&&cam&&cam.cutReady)); $('pip-cut').setAttribute('aria-pressed',!!p.cut); $('pip-cut').textContent=p.cut?'✂️ 장면 속 (끄기)':'✂️ 장면 속으로';
  el.classList.add('locked'); b.setAttribute('aria-pressed',!!p.lock); b.textContent=p.lock?'📌 고정됨':'📌 고정';
}
function initPip(){
  const el=$('campip'), box=el.parentElement; let drag=null;
  el.addEventListener('pointerdown',e=>{ if(state.pip.lock||e.target.closest('button')) return; const r=box.getBoundingClientRect(), p=state.pip;
    drag={grip:!!e.target.closest('.grip'),sx:e.clientX,sy:e.clientY,x:p.x,y:p.y,w:p.w,bw:r.width||1,bh:r.height||1}; try{ el.setPointerCapture(e.pointerId); }catch(x){} e.preventDefault(); });
  el.addEventListener('pointermove',e=>{ if(!drag) return; const p=state.pip, dx=(e.clientX-drag.sx)/drag.bw, dy=(e.clientY-drag.sy)/drag.bh;
    if(drag.grip){ const right=drag.x+drag.w; p.w=cl(drag.w-dx,.12,Math.min(.7,right)); p.x=right-p.w; p.y=drag.y; }   /* 왼쪽 아래 손잡이: 오른쪽 위를 붙잡고 크기를 바꾼다 */
    else { p.x=drag.x+dx; p.y=drag.y+dy; }
    pipApply(); });
  const end=()=>{ if(drag){ drag=null; save(); } }; el.addEventListener('pointerup',end); el.addEventListener('pointercancel',end);
  $('pip-lock').onclick=()=>{ state.pip.lock=!state.pip.lock; save(); pipApply(); toast(state.pip.lock?'📌 카메라 창을 고정했습니다.':'카메라 창을 다시 옮기거나 크기를 바꿀 수 있습니다.'); };
  const size=d=>{ const p=state.pip, c=p.x+p.w/2; p.w=cl(p.w+d,.12,.7); p.x=c-p.w/2; save(); pipApply(); };
  $('pip-cut').onclick=()=>{ const p=state.pip; p.cut=!p.cut; save(); pipApply(); if(p.cut) toast('✂️ 내 배경을 지우고 장면 속으로 들어갑니다. (처음에는 조금 걸려요)'); };
  $('pip-big').onclick=()=>size(.05); $('pip-small').onclick=()=>size(-.05);
  window.addEventListener('resize',()=>{ if(cam) pipApply(); }); pipFix();
}
function initStage(){
  initPip();
  $('s3').addEventListener('click',e=>{
    const v=e.target.closest('[data-v="save"],[data-v="dir"]'); if(v){ v.dataset.v==='dir'?saveVideoDir():saveVideo(); return; }
    const b=e.target.closest('[data-s]'); if(!b||!S) return; const a=b.dataset.s, t=S.turns[S.i];
    if(a==='readintro'){ hush(); readIntro(); }
    else if(a==='begin') goTurn(0);
    else if(a==='toggle'){ S.show=!S.show; paintStage(); }
    else if(a==='again'){ hush(); sayLine(S.line,cur.who,S.vid,()=>talk(true),()=>talk(false)); }
    else if(a==='skip'){ hush(); S.phase==='end'?toAfter():afterThem(); }
    else if(a==='pick') pick(b.dataset.k);
    else if(a==='ropt'){ hush(); const o=S.opts.find(o=>o[0]===b.dataset.k); narrate(o[1],b.closest('.opt')); }
    else if(a==='ropts'){ hush(); readOpts(); }
    else if(a==='pause'){ S.paused=!S.paused; paintStage(); }
    else if(a==='more'){ S.left+=10; S.total=Math.max(S.total,S.left); ansShow(); }
    else if(a==='model'){ ansStop(); hush(); S.phase='say'; paintStage(); autoRead(); }
    else if(a==='rmodel'){ hush(); narrate(t.good,$('st-line')); }
    else if(a==='rec') toggleVoiceRec();
    else if(a==='play'){ hush(); if(voiceURL) new Audio(voiceURL).play(); }
    else if(a==='rate'){ const L=S.log[S.i]; L.rate=L.rate===b.dataset.v?'':b.dataset.v; $('st-rate').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===L.rate)); if(S.rec) updateRecord(); }
    else if(a==='prev'){ if(S.i>0) goTurn(S.i-1); }
    else if(a==='next') nextStep();
    else if(a==='readafter'){ hush(); readSents($('st-after')); }
    else if(a==='restart') startPractice(!!(S&&S.real));
    else if(a==='review') review();
  });
  $('b-full').onclick=()=>{ const d=document; if(d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen&&d.documentElement.requestFullscreen().catch(()=>{}); };
  $('b-quit').onclick=()=>{ if(S.phase==='after'||confirm('연습을 그만하고 돌아보기로 갈까요?')) review(); };
  $('b-cam').onclick=async()=>{ if(cam) camOff(); else await camOn(); paintStage(); };
  $('b-vrec').onclick=async()=>{ if(vrec) recStop(); else { if(!cam) await camOn(); if(cam) recStart(); } paintStage(); };
}

/* ---------- 내 목소리만 녹음해서 다시 듣기 ---------- */
let voiceRec=null, voiceURL='';
async function toggleVoiceRec(){
  if(voiceRec){ voiceRec.stop(); return; }
  try{
    const own=!cam, stream=own?await navigator.mediaDevices.getUserMedia({audio:true}):new MediaStream(cam.stream.getAudioTracks());
    hush(); const chunks=[], r=new MediaRecorder(stream); voiceRec=r;
    r.ondataavailable=e=>e.data.size&&chunks.push(e.data);
    r.onstop=()=>{ if(own) stream.getTracks().forEach(t=>t.stop()); if(voiceURL) URL.revokeObjectURL(voiceURL);
      voiceURL=URL.createObjectURL(new Blob(chunks,{type:r.mimeType})); voiceRec=null;
      const b=$('b-rec'), p=$('b-play'); if(b) b.textContent='🎙 다시 녹음'; if(p) p.disabled=false; };
    r.start(); $('b-rec').textContent='⏹ 녹음 끝내기';
  }catch(e){ alert('마이크를 쓸 수 없어요. 주소창 왼쪽의 자물쇠를 눌러 마이크를 「허용」으로 바꿔 주세요.'); }
}
function stopVoiceRec(){ if(voiceRec){ try{ voiceRec.stop(); }catch(e){} } }

/* ============================================================
   실전 모드: 카메라·마이크로 참여하고 영상으로 녹화하기
   ============================================================ */
let vSaved='';
let cam=null, vrec=null, vURL='', vBlob=null, vName='', vcv=null, camRaf=0, imgCache={};
async function camOn(){
  if(cam) return true;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ alert('이 브라우저에서는 카메라와 마이크를 쓸 수 없습니다. 크롬이나 엣지에서 https 주소로 열어 주세요.'); return false; }
  const audio={echoCancellation:false,noiseSuppression:true};   /* 스피커로 나오는 상대의 목소리도 함께 녹음되도록 */
  let stream=null, hasVideo=true;
  try{ stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio}); }
  catch(e){ try{ stream=await navigator.mediaDevices.getUserMedia({audio}); hasVideo=false; }catch(e2){} }
  if(!stream){ alert('카메라와 마이크를 쓸 수 없어요. 주소창 왼쪽의 자물쇠를 눌러 카메라와 마이크를 「허용」으로 바꿔 주세요.'); return false; }
  cam={stream,hasVideo,level:0};
  const v=$('st-cam'); v.srcObject=stream; v.play().catch(()=>{});
  try{ const AC=window.AudioContext||window.webkitAudioContext; cam.ac=new AC(); cam.an=cam.ac.createAnalyser(); cam.an.fftSize=512; cam.buf=new Uint8Array(cam.an.fftSize); cam.ac.createMediaStreamSource(stream).connect(cam.an); }catch(e){}
  if(!hasVideo) toast('카메라를 찾지 못해 마이크만 켰습니다.');
  camLoop(); return true;
}
function camOff(){
  if(vrec) recStop();
  if(!cam) return;
  const c=cam; cam=null; cancelAnimationFrame(camRaf); camRaf=0;
  setTimeout(()=>{ c.stream.getTracks().forEach(t=>t.stop()); c.ac&&c.ac.close().catch(()=>{}); },vrec?600:0);
  $('st-cam').srcObject=null; $('campip').hidden=true;
}
/* 목소리 크기 막대 + 녹화 화면 그리기 */
function camLoop(){
  cancelAnimationFrame(camRaf);
  const step=now=>{
    if(!cam) return;
    if(cam.an){ cam.an.getByteTimeDomainData(cam.buf); let s=0; for(const b of cam.buf){ const d=(b-128)/128; s+=d*d; } const rms=Math.sqrt(s/cam.buf.length);
      cam.level+=(rms-cam.level)*(rms>cam.level?.5:.08);
      $('st-meter').style.width=cl(cam.level*420,0,100)+'%'; $('st-meter').style.background=cam.level<.03?'#f2c21b':'#58c79a';
      const mine=S&&(S.phase==='choose'||S.phase==='free'||S.phase==='say');
      $('st-vol').textContent = !mine||cam.level<.012 ? '' : cam.level<.03 ? '🔈 조금 더 크게' : '👍 잘 들려요'; }
    if(cam.hasVideo&&state.pip&&state.pip.cut) cutStep(now);
    if(vrec&&vrec!=='wait'&&vcv) drawRec(now);
    camRaf=requestAnimationFrame(step);
  };
  camRaf=requestAnimationFrame(step);
}
/* 장면 속으로: 카메라 영상에서 사람만 남기고 배경을 지운다 (기기 안에서 처리) */
function cutStep(now){
  if(!cam.seg){ if(!cam.segLoad){ cam.segLoad=true; const c0=cam;
      videoSegmenter().then(s=>{ c0.seg=s; }).catch(()=>{ state.pip.cut=false; save(); pipApply(); toast('배경 지우기 도구를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'); }); } return; }
  if(now-(cam.cutAt||0)<66) return; cam.cutAt=now;
  const v=$('st-cam'); if(!v.videoWidth) return;
  try{
    const W=320, H=240; if(!cam.wc){ cam.wc=document.createElement('canvas'); cam.wc.width=W; cam.wc.height=H; cam.wx=cam.wc.getContext('2d',{willReadFrequently:true}); }
    const c=cam.wx; c.setTransform(-1,0,0,1,W,0); coverDrawC(c,v,v.videoWidth,v.videoHeight,0,0,W,H); c.setTransform(1,0,0,1,0,0);
    const r=cam.seg.segmentForVideo(cam.wc,performance.now()), m=r.confidenceMasks&&r.confidenceMasks[0]; if(!m){ r.close&&r.close(); return; }
    const f=m.getAsFloat32Array(), mw=m.width, mh=m.height, id=c.getImageData(0,0,W,H), d=id.data, same=mw===W&&mh===H;
    for(let y=0,i=0;y<H;y++) for(let x=0;x<W;x++,i++){ let a=(1-f[same?i:Math.floor(y*mh/H)*mw+Math.floor(x*mw/W)]-.35)/.4; a=a<0?0:a>1?1:a; d[i*4+3]=Math.round(a*a*(3-2*a)*255); }
    r.close&&r.close(); $('st-camcut').getContext('2d').putImageData(id,0,0);
    if(!cam.cutReady){ cam.cutReady=true; pipApply(); }
  }catch(e){}
}
const srcImg=(key,src)=>{ if(!imgCache[key]){ const im=new Image(); im.src=src; imgCache[key]=im; } return imgCache[key]; };
const svgImg=(key,make)=>{ if(!imgCache[key]){ const im=new Image(); im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(make()); imgCache[key]=im; } return imgCache[key]; };
const ready=im=>im&&im.complete&&im.naturalWidth>0;
function coverDraw(c,src,sw,sh,x,y,w,h){ const k=Math.max(w/sw,h/sh), cw=w/k, ch=h/k; c.drawImage(src,(sw-cw)/2,(sh-ch)*.2,cw,ch,x,y,w,h); }
function rr(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
/* 녹화 화면 한 장: 배경 + 상대 인물 + 내 모습 + 자막 */
function drawRec(now){
  const c=vcv.getContext('2d'), W=1280, H=720, w=cur.who, FONT='"Pretendard","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
  const bg=BG_USER[cur.bg]?srcImg('bg:'+cur.bg,BG_USER[cur.bg]):BG_REAL[cur.bg]?srcImg('bg:'+cur.bg,`bg/${cur.bg}.jpg`):svgImg('bg:'+cur.bg,()=>bgSVG(cur.bg,'width="1600" height="900"'));
  const pip=cam&&cam.hasVideo?pipFix().p:null;
  c.fillStyle='#cfd8e2'; c.fillRect(0,0,W,H); if(ready(bg)) c.drawImage(bg,0,0,W,H);
  const talking=$('st-scene').classList.contains('talking'), live=$('st-scene').querySelector('.actor.real canvas'), framed=live&&live.parentElement.classList.contains('framed'), ax=S&&S.real?(pip&&pip.x+pip.w/2<=.5?930:350):!pip?640:pip.x+pip.w/2>.5?500:780;
  if(live&&live.width>1&&!framed){ const ah=690, aw=ah*.75; c.drawImage(live,ax-aw/2,H-ah,aw,ah); }
  else if(live&&live.width>1){ const ph=600, pw=450, x=ax-pw/2, y=H-ph-40; c.save(); rr(c,x-8,y-8,pw+16,ph+16,20); c.fillStyle='#fff'; c.fill(); rr(c,x,y,pw,ph,14); c.clip(); coverDraw(c,live,live.width,live.height,x,y,pw,ph); c.restore(); }
  else { const open=talking&&Math.floor(now/130)%2===0, ex=S&&S.expr||w.expr;
    const im=svgImg(`av:${ex}:${open?1:0}`,()=>avatarSVG(w,{expr:ex,still:true,open,attrs:'width="800" height="960"'}));
    const fb=svgImg(`av:${ex}:0`,()=>avatarSVG(w,{expr:ex,still:true,attrs:'width="800" height="960"'})), use=ready(im)?im:fb;
    if(ready(use)){ const ah=630, aw=ah*400/480; c.drawImage(use,ax-aw/2,H-ah,aw,ah); } }
  if(pip){ const v=$('st-cam'), pw=Math.round(pip.w*W), ph=Math.round(pw*.75), x=Math.round(pip.x*W), y=Math.max(6,Math.min(H-ph-6,Math.round(pip.y*H)));
    if(pip.cut&&cam.cutReady){ c.drawImage($('st-camcut'),x,y,pw,ph); } else {
    c.save(); rr(c,x-6,y-6,pw+12,ph+12,20); c.fillStyle='#fff'; c.fill(); rr(c,x,y,pw,ph,14); c.clip();
    if(v.videoWidth){ c.translate(x+pw,y); c.scale(-1,1); coverDrawC(c,v,v.videoWidth,v.videoHeight,0,0,pw,ph); } else { c.fillStyle='#111'; c.fillRect(x,y,pw,ph); }
    c.restore(); }
    c.fillStyle='#23785a'; rr(c,x+10,y+10,54,30,15); c.fill(); c.fillStyle='#fff'; c.font=`800 20px ${FONT}`; c.textAlign='center'; c.fillText('나',x+37,y+32); }
  c.textAlign='left'; c.font=`800 22px ${FONT}`; const head=`${cur.title} · ${w.role}`, hw=c.measureText(head).width;
  c.fillStyle='rgba(0,0,0,.6)'; rr(c,20,18,hw+64,42,21); c.fill(); c.fillStyle='#e5484d'; c.beginPath(); c.arc(42,39,8,0,7); c.fill(); c.fillStyle='#fff'; c.fillText(head,60,47);
  const line=S&&S.line&&(S.phase==='them'||S.phase==='end'||talking)?S.line:'';
  if(line){ c.font=`800 30px ${FONT}`; const words=`${w.role}: ${line}`.split(' '), rows=['']; words.forEach(x=>{ const t=rows[rows.length-1]+(rows[rows.length-1]?' ':'')+x; if(c.measureText(t).width>W-120&&rows[rows.length-1]) rows.push(x); else rows[rows.length-1]=t; });
    const use=rows.slice(0,2), bh=use.length*42+26; c.fillStyle='rgba(8,12,18,.78)'; c.fillRect(0,H-bh,W,bh); c.fillStyle='#fff'; c.textAlign='center'; use.forEach((r,i)=>c.fillText(r,W/2,H-bh+46+i*42)); }
}
function coverDrawC(c,src,sw,sh,x,y,w,h){ const k=Math.max(w/sw,h/sh), cw=w/k, ch=h/k; c.drawImage(src,(sw-cw)/2,(sh-ch)/2,cw,ch,x,y,w,h); }
async function recStart(){
  if(!cam||vrec||!window.MediaRecorder) return;
  vcv=document.createElement('canvas'); vcv.width=1280; vcv.height=720; vrec='wait';
  drawRec(performance.now());                                   /* 그림을 불러 두고 */
  await Promise.all(Object.values(imgCache).map(im=>im.decode().catch(()=>{})));
  if(!cam||vrec!=='wait'){ if(vrec==='wait') vrec=null; return; }
  drawRec(performance.now());                                   /* 첫 장면부터 그림이 나오게 한다 */
  const cs=vcv.captureStream(24); cam.stream.getAudioTracks().forEach(t=>cs.addTrack(t));
  const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(m=>MediaRecorder.isTypeSupported(m));
  const chunks=[], r=new MediaRecorder(cs,mime?{mimeType:mime,videoBitsPerSecond:2500000}:{});
  r.ondataavailable=e=>e.data.size&&chunks.push(e.data);
  r.onstop=async()=>{
    const type=(r.mimeType||'video/webm').split(';')[0]; if(vURL) URL.revokeObjectURL(vURL);
    vBlob=new Blob(chunks,{type}); vURL=URL.createObjectURL(vBlob); vSaved='';
    vName=`자기옹호_${safeName(state.name||'학생')}_${safeName(cur.title)}_${today().stamp}.${type.includes('mp4')?'mp4':'webm'}`;
    if(S&&$('s3').classList.contains('on')) paintStage(); else if($('s4').classList.contains('on')) $('r-video').innerHTML=videoHTML();
    if(await dirReady(false)){ try{ await writeFile(vName,vBlob,'영상'); if(S&&S.rec){ S.rec.video=vName; updateRecord(); } vSaved='folder'; videoShow(); toast('🎬 영상을 컴퓨터 폴더에 저장했습니다.'); }catch(e){} }
    else toast('🎬 녹화를 마쳤습니다. 「영상 저장하기」를 눌러 저장하세요.');
  };
  r.start(1000); vrec=r; toast('⏺ 녹화를 시작했습니다.'); if(S&&$('s3').classList.contains('on')) paintStage();
}
function recStop(){ if(vrec){ const r=vrec; vrec=null; if(r!=='wait') try{ r.stop(); }catch(e){} } }
function videoShow(){ if(S&&$('s3').classList.contains('on')) paintStage(); else if($('s4').classList.contains('on')){ $('r-video').innerHTML=videoHTML(); renderRecs(); } }
function saveVideo(){ if(!vBlob) return; download(vName,vBlob); if(vSaved!=='folder') vSaved='down'; if(S&&S.rec){ S.rec.video=vName; updateRecord(); } videoShow(); }
/* 영상을 컴퓨터 폴더에 저장 (폴더를 아직 안 정했으면 먼저 고른다) */
async function saveVideoDir(){
  if(!vBlob) return;
  if(!dir){ $('d-pick').click(); return toast('먼저 저장할 폴더를 골라 주세요. 고른 뒤 다시 「컴퓨터 폴더에 저장」을 누르세요.'); }
  if(!await dirReady(true)) return toast('폴더 사용을 허용해 주세요.');
  try{ await writeFile(vName,vBlob,'영상'); vSaved='folder'; if(S&&S.rec){ S.rec.video=vName; updateRecord(); } await syncDir(false); videoShow(); toast('🎬 영상과 기록을 컴퓨터 폴더에 저장했습니다.'); }
  catch(e){ toast('저장하지 못했습니다. 폴더를 다시 골라 주세요.'); }
}

/* ============================================================
   기록 저장소: 연습 기록을 이 기기와 컴퓨터 폴더에 남긴다
   ============================================================ */
function addRecord(){
  const d=today(), r={id:uid('r'), date:d.date, time:d.time, name:state.name||'', title:cur.title, cat:CATS[cur.cat].n, skill:SKILLS[cur.skill].n, mode:MODES[state.mode], good:'', fix:'', video:''};
  recs.unshift(r); if(recs.length>300) recs.length=300; fillRecord(r); lsSet(RKEY,recs); return r;
}
function fillRecord(r){
  const L=S.log, c=k=>L.filter(x=>x.rate===k).length;
  r.n=L.length; r.first=state.mode==='choose'?L.filter(x=>x.tries===1).length:''; r.tries=state.mode==='choose'?L.reduce((a,x)=>a+x.tries,0):'';
  r.rGood=c('good'); r.rSoso=c('soso'); r.rAgain=c('again'); r.name=state.name||'';
}
let recTimer=0;
function updateRecord(){ if(!S||!S.rec) return; fillRecord(S.rec); S.rec.good=$('r-good').value; S.rec.fix=$('r-fix').value; lsSet(RKEY,recs); clearTimeout(recTimer); recTimer=setTimeout(()=>syncDir(false),1500); }
const REC_COLS=[['date','날짜'],['time','시간'],['name','이름'],['title','상황'],['cat','분류'],['skill','자기옹호 기술'],['mode','연습 방법'],['n','대화 수'],['first','한 번에 고른 수'],['tries','고른 횟수'],['rGood','잘했어요'],['rSoso','보통이에요'],['rAgain','다시 연습'],['good','잘한 점'],['fix','더 잘하고 싶은 점'],['video','영상 파일']];
const recCSV=()=>'\ufeff'+[REC_COLS.map(c=>c[1])].concat(recs.map(r=>REC_COLS.map(c=>r[c[0]]==null?'':r[c[0]]))).map(row=>row.map(v=>{ v=String(v); if(/^[=+\-@]/.test(v)) v="'"+v; return `"${v.replace(/"/g,'""')}"`; }).join(',')).join('\r\n');
function renderRecs(){
  $('recs').innerHTML=recs.length ? `<table><thead><tr><th>날짜</th><th>이름</th><th>상황</th><th>연습 방법</th><th>한 번에 고름</th><th>스스로 점검</th><th>영상</th></tr></thead><tbody>${recs.slice(0,30).map(r=>`<tr><td>${esc(r.date)} ${esc(r.time)}</td><td>${esc(r.name)}</td><td>${esc(r.title)}<br><small>${esc(r.skill)}</small></td><td>${esc(r.mode)}</td><td>${r.first===''?'—':`${r.first} / ${r.n}`}</td><td>😀 ${r.rGood} · 🙂 ${r.rSoso} · 💪 ${r.rAgain}</td><td>${r.video?'🎬':''}</td></tr>`).join('')}</tbody></table>${recs.length>30?`<p class="hint" style="margin:8px 0 0">최근 30개만 보입니다. 전체 ${recs.length}개는 기록 파일에 담깁니다.</p>`:''}`
    : '<p class="hint" style="margin:0">아직 연습 기록이 없습니다. 연습을 끝까지 마치면 기록이 남습니다.</p>';
}
/* 컴퓨터 폴더 (크롬·엣지의 파일 시스템 접근 기능). 고른 폴더는 다음에 다시 쓸 수 있게 기억해 둔다. */
let dir=null;
const idb=()=>new Promise((res,rej)=>{ const q=indexedDB.open('sa-practice',1); q.onupgradeneeded=()=>q.result.createObjectStore('kv'); q.onsuccess=()=>res(q.result); q.onerror=()=>rej(q.error); });
const idbDo=async(mode,fn)=>{ const db=await idb(); return new Promise((res,rej)=>{ const tx=db.transaction('kv',mode), q=fn(tx.objectStore('kv')); tx.oncomplete=()=>res(q.result); tx.onerror=()=>rej(tx.error); }); };
async function dirReady(ask){
  if(!dir) return false; const o={mode:'readwrite'};
  try{ if(await dir.queryPermission(o)==='granted') return true; if(ask&&await dir.requestPermission(o)==='granted') return true; }catch(e){}
  return false;
}
async function writeFile(name,data,sub){ const d=sub?await dir.getDirectoryHandle(sub,{create:true}):dir, fh=await d.getFileHandle(name,{create:true}), w=await fh.createWritable(); await w.write(data); await w.close(); }
async function syncDir(ask){
  if(!await dirReady(ask)){ dirStatus(); return false; }
  try{ await writeFile('연습기록.csv',recCSV()); await writeFile('상황저장소.json',storeJSON()); dirStatus('마지막 저장 '+today().time); return true; }
  catch(e){ dirStatus('저장하지 못했습니다. 「연습기록.csv」 파일이 엑셀에서 열려 있으면 닫아 주세요.'); return false; }
}
async function dirStatus(note){
  const el=$('d-status'); if(!el) return;
  if(!window.showDirectoryPicker){ el.textContent='이 브라우저는 폴더에 바로 저장하는 기능이 없습니다. 「기록 파일(CSV) 받기」로 내려받아 주세요. (컴퓨터의 크롬·엣지에서는 폴더 저장을 쓸 수 있습니다.)'; return; }
  if(!dir){ el.textContent='📁 저장 폴더를 정하면 그 안에 「자기옹호 연습 기록」 폴더를 만들고, 연습을 마칠 때마다 기록(연습기록.csv)·내 상황 저장소(상황저장소.json)·녹화 영상(영상 폴더)을 저장합니다.'; return; }
  const ok=await dirReady(false);
  el.textContent=`📁 저장 폴더: ${dir.name} — ${ok?'연결됨. 연습을 마치면 자동으로 저장합니다.':'다시 연결이 필요합니다. 「지금 폴더에 저장」을 눌러 허용해 주세요.'}${note?' · '+note:''}`;
}
function initRecords(){
  $('d-pick').onclick=async()=>{
    if(!window.showDirectoryPicker){ alert('이 브라우저는 폴더에 바로 저장하는 기능이 없습니다.\n컴퓨터의 크롬이나 엣지에서 열거나, 「기록 파일(CSV) 받기」를 이용해 주세요.'); return; }
    try{ const h=await window.showDirectoryPicker({mode:'readwrite',id:'sa-practice'}); dir=await h.getDirectoryHandle('자기옹호 연습 기록',{create:true});
      try{ await idbDo('readwrite',s=>s.put(dir,'dir')); }catch(e){}
      if(await syncDir(true)) toast('📁 폴더를 만들고 기록을 저장했습니다.');
    }catch(e){ if(e&&e.name!=='AbortError') alert('폴더를 열지 못했습니다. 다른 폴더(예: 문서, 바탕 화면)를 골라 주세요.'); }
  };
  $('d-sync').onclick=async()=>{ if(!dir){ $('d-pick').click(); return; } if(await syncDir(true)){ if(vBlob&&vName){ try{ await writeFile(vName,vBlob,'영상'); if(S&&S.rec){ S.rec.video=vName; updateRecord(); renderRecs(); } }catch(e){} } toast('💾 컴퓨터 폴더에 저장했습니다.'); } };
  $('d-csv').onclick=()=>{ if(!recs.length){ alert('아직 연습 기록이 없습니다.'); return; } download(`자기옹호_연습기록_${today().date}.csv`,new Blob([recCSV()],{type:'text/csv'})); };
  $('d-clear').onclick=()=>{ if(recs.length&&confirm('이 기기에 남은 연습 기록을 모두 지울까요?\n(컴퓨터 폴더에 이미 저장한 파일은 지워지지 않습니다.)')){ recs=[]; lsSet(RKEY,recs); if(S) S.rec=null; renderRecs(); } };
  idbDo('readonly',s=>s.get('dir')).then(h=>{ if(h){ dir=h; dirStatus(); } }).catch(()=>{});
}

/* ============================================================
   4단계: 돌아보기
   ============================================================ */
function review(){
  hush(); show(4); $('r-name').value=state.name||'';
  if(!$('r-date').value) $('r-date').value=today().date.replace(/-/g,'. ')+'.';
  $('r-video').innerHTML=videoHTML(); renderRecs(); dirStatus();
  if(!S){ $('r-body').innerHTML='<p class="hint">아직 연습하지 않았어요. ① 상황 고르기에서 「연습하기」를 눌러 주세요.</p>'; return; }
  const choose=state.mode==='choose';
  $('r-body').innerHTML=`<div class="row" style="margin-bottom:12px;align-items:flex-start"><div class="scene" style="width:240px;flex:none">${thumb(cur)}</div>
    <div><b style="font-size:1.1rem">${esc(cur.title)}</b><br>${CATS[cur.cat].e} ${CATS[cur.cat].n} · ${SKILLS[cur.skill].e} ${SKILLS[cur.skill].n}<br>상대: ${esc(cur.who.role)} · 연습 방법: ${MODES[state.mode]}</div></div>
    <table><thead><tr><th>번호</th><th>상대가 한 말</th><th>내가 한 말 (자기옹호)</th>${choose?'<th>고르기</th>':''}<th>스스로 점검</th></tr></thead><tbody>${
    S.turns.map((t,i)=>{ const L=S.log[i]; return `<tr><td class="n">${i+1}</td><td>${esc(t.them)||'<span class="hint">(내가 먼저 말함)</span>'}</td><td><b>${esc(t.good)}</b></td>${choose?`<td>${L.tries===1?'✔ 한 번에':L.tries>1?`${L.tries}번 만에`:'—'}</td>`:''}<td>${RATE[L.rate]||''}</td></tr>`; }).join('')}</tbody></table>`;
}

/* ============================================================
   5단계: 학습지
   ============================================================ */
const WS_CHECK=['상대를 바라보며 말했나요?','알맞은 크기의 목소리로 또렷하게 말했나요?','내 마음과 생각을 말했나요?','화내거나 참지 않고 차분하게 말했나요?','어려울 때 도움을 청할 사람을 알고 있나요?'];
/* 빈칸으로 만들 낱말: 문장에서 가장 긴 낱말 */
function keyword(line){
  const words=line.replace(/\([^)]*\)/g,' ').split(/\s+/).map(x=>x.replace(/[.,!?"'…·]/g,'')).filter(x=>x.length>=2);
  return words.sort((a,b)=>b.length-a.length)[0]||'';
}
async function renderSheet(){
  const o={}; $('wsopt').querySelectorAll('input[data-k]').forEach(c=>o[c.dataset.k]=c.checked);
  const sc=cur, w=sc.who, turns=sc.turns.filter(t=>t.good.trim()), sk=SKILLS[sc.skill];
  const them=t=>t.them.trim()?`<div class="ws-them"><b>${esc(w.role)}</b>${esc(t.them)}</div>`:`<div class="ws-them"><b>나</b>(내가 먼저 말해요)</div>`;
  const options=(t,i)=>{ const a=[['good',t.good],['passive',t.passive],['aggressive',t.aggressive]].filter(x=>x[1].trim()); const k=(i+1)%a.length; return a.slice(k).concat(a.slice(0,k)); };
  let no=0; const sec=(title,body)=>`<div class="ws-sec"><h3>${++no}. ${title}</h3>${body}</div>`;
  let h=`<div class="ws-head"><div><div class="ws-k">자기옹호 연습 학습지 · ${CATS[sc.cat].n} · ${sk.n}</div><h2>${esc(sc.title)}</h2></div>
    <div class="row" style="flex-wrap:nowrap;align-items:flex-start"><div class="ws-nm">이름<i></i><br>날짜<i></i></div><div class="ws-qr" id="ws-qr"></div></div></div>`;
  if(!turns.length) h+='<p>아직 대사가 없습니다. ② 상황·인물·대사에서 「내가 할 말」을 넣어 주세요.</p>';
  if(o.sit) h+=sec('상황 알기',`<div class="ws-sit"><div class="scene">${thumb(sc)}</div><p>${esc(sc.desc)}</p></div>
    <p style="margin-top:6px">① 어디에서 일어난 일인가요?</p><div class="ws-line"></div><p>② 누구와 이야기하나요?</p><div class="ws-line"></div><p>③ 무슨 일이 생겼나요?</p><div class="ws-line"></div>`);
  if(o.steps) h+=sec(`「${sk.n}」 말하기 순서`,`<ol class="ws-steps">${sk.steps.map((s,i)=>`<li><b>${i+1}</b>${esc(s)}</li>`).join('')}</ol>`);
  if(o.choose&&turns.length) h+=sec('알맞은 말 고르기',`<p>상대의 말을 읽고, 내 마음을 알맞게 전하는 말에 ●표 하세요.</p>`+turns.map((t,i)=>`<div class="ws-turn">${them(t)}<ul class="ws-opts">${options(t,i).map(x=>`<li>${esc(x[1])}</li>`).join('')}</ul></div>`).join(''));
  if(o.trace&&turns.length) h+=sec('따라 쓰기',`<p>흐린 글씨를 따라 쓰고, 아래 줄에 한 번 더 써 보세요.</p>`+turns.map(t=>`<div class="ws-turn">${them(t)}<div class="ws-trace">${esc(t.good)}</div><div class="ws-line"></div></div>`).join(''));
  if(o.blank&&turns.length){ const ks=turns.map(t=>keyword(t.good));
    h+=sec('빈칸 채우기',`<div class="ws-bank">보기 ｜ ${ks.filter(Boolean).slice().sort().map(k=>`<span>${esc(k)}</span>`).join('')}</div>`+turns.map((t,i)=>`<div class="ws-turn">${them(t)}<p>${ks[i]?esc(t.good).replace(esc(ks[i]),'<span class="ws-blank">&nbsp;</span>'):esc(t.good)}</p></div>`).join('')); }
  if(o.write&&turns.length) h+=sec('내 말로 쓰기',`<p>나라면 어떻게 말할까요? 내 말로 써 보세요.</p>`+turns.map(t=>`<div class="ws-turn">${them(t)}<div class="ws-bubble">내가 할 말</div></div>`).join(''));
  if(o.check) h+=sec('스스로 점검',`<table class="ws-check"><thead><tr><th>연습한 뒤에 표시해요</th><th>😀 잘했어요</th><th>🙂 보통이에요</th><th>💪 더 연습할래요</th></tr></thead><tbody>${WS_CHECK.map(c=>`<tr><td>${c}</td><td class="c">○</td><td class="c">○</td><td class="c">○</td></tr>`).join('')}</tbody></table>${sc.after?`<p style="margin-top:8px"><b>기억해요</b> ${esc(sc.after)}</p>`:''}`);
  if(o.key&&turns.length) h+=`<div class="ws-key"><h3>정답 (교사용) — ${esc(sc.title)}</h3>${turns.map((t,i)=>`<div class="ws-turn"><b>대화 ${i+1}</b> ${them(t)}<ul class="ws-opts">${options(t,i).map(x=>`<li class="${x[0]==='good'?'ans':''}">${esc(x[1])} <small>(${x[0]==='good'?'자기옹호':x[0]==='passive'?'소극적':'공격적'})</small></li>`).join('')}</ul>${o.blank&&keyword(t.good)?`<p>빈칸: <b>${esc(keyword(t.good))}</b></p>`:''}${t.tip?`<p>도움말: ${esc(t.tip)}</p>`:''}</div>`).join('')}</div>`;
  $('ws').className='paper '+$('ws-size').value; $('ws').innerHTML=h;
  if(o.qr){ const qr=qrSVG(await shareURL(sc)); const box=$('ws-qr'); if(box&&qr) box.innerHTML=qr+'QR로 연습하기'; }
}

/* ============================================================
   공통
   ============================================================ */
function show(n){
  if(n!==3){ hush(); stopVoiceRec(); camOff(); if(document.fullscreenElement) document.exitFullscreen().catch(()=>{}); }
  document.body.classList.toggle('instage',n===3);
  document.querySelectorAll('section.step').forEach(s=>s.classList.toggle('on',s.id==='s'+n));
  document.querySelectorAll('.steps button').forEach(b=>b.dataset.go==n?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
  window.scrollTo({top:0});
  if(n===1) renderLib(); else if(n===2) fillEditor(); else if(n===5) renderSheet();
}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-print]')){ window.print(); return; }
  const b=e.target.closest('[data-go]'); if(!b) return; const n=+b.dataset.go;
  if(n===3) startPractice(); else if(n===4) review(); else show(n);
});
$('s4').addEventListener('click',e=>{ const v=e.target.closest('[data-v="save"],[data-v="dir"]'); if(v) v.dataset.v==='dir'?saveVideoDir():saveVideo(); });
$('r-name').value=state.name||''; $('r-name').oninput=()=>{ state.name=$('r-name').value; save(); updateRecord(); renderRecs(); };
['r-good','r-fix'].forEach(id=>$(id).addEventListener('input',updateRecord));
$('wsopt').addEventListener('change',renderSheet);
window.addEventListener('pagehide',hush);

/* 링크로 받은 상황 열기: #id=기본 상황 이름  또는  #s=눌러 담은 상황 */
async function fromHash(){
  const h=new URLSearchParams(location.hash.slice(1)); let sc=null, packed=false;
  if(h.get('id')) sc=findSc(h.get('id'));
  else if(h.get('s')){ try{ sc=await unpack(h.get('s')); packed=true; }catch(e){ toast('링크를 읽지 못했습니다. 링크가 잘렸는지 확인해 주세요.'); } }
  if(sc){
    load(sc); const box=$('inbox'); box.hidden=false;
    box.innerHTML=`<span>📩 받은 상황: ${esc(sc.title)}</span><span class="row"><button class="btn accent" data-go="3">▶ 연습하기</button>${packed?'<button class="btn ghost small" id="inbox-save">⭐ 내 저장소에 담기</button>':''}</span>`;
    const sv=$('inbox-save'); if(sv) sv.onclick=()=>{ saveToStore(); renderLib(); sv.disabled=true; };
  }
  const go=+h.get('go'); if(go===3) startPractice(); else if(go===4) review(); else if(go===2||go===5) show(go);
}
/* 화면 안내 (driver.js): 지금 보고 있는 단계의 단추를 하나씩 짚어 준다 */
const TOURS={
  1:[['.optbar','연습 방법 정하기','학생에게 맞는 연습 방법, 말 빠르기, 읽어 주기를 고릅니다. 카메라·마이크·녹화는 상황 카드의 「🎥 실전」에서 씁니다.'],
     ['#cats','분류 고르기','학교·가게·직장처럼 장소별로 상황을 볼 수 있습니다. 「내 저장소」에는 내가 만든 상황이 모입니다.'],
     ['.sc [data-a="real"]','실전 연습','카메라와 마이크를 켜고 모의 상황에 직접 참여하며, 영상으로 녹화해 끝나면 저장할 수 있습니다. 카메라 창의 「장면 속으로」를 누르면 내 배경이 지워져 상대와 같은 장소에 있는 것처럼 보입니다.'],
     ['.sc [data-a="play"]','연습하기','누르면 바로 연습이 시작됩니다. 상대의 말을 듣고, 알맞은 말을 고르고, 소리 내어 따라 말합니다.'],
     ['.sc [data-a="edit"]','설정','인물의 표정·얼굴 각도·목소리, 배경, 대사를 고칩니다.'],
     ['.sc [data-a="sheet"]','학습지','이 상황으로 학습지를 만들어 인쇄합니다.'],
     ['#b-new','새 상황 만들기','우리 반 학생에게 꼭 필요한 상황을 직접 만들 수 있습니다.'],
     ['#b-tour','화면 안내','어느 화면에서든 이 단추를 누르면 그 화면의 사용법을 알려 줍니다.']],
  2:[['#pv','미리 보기','고친 내용이 바로 이 그림에 나타납니다.'],
     ['#w-people','인물 고르기','실사 인물을 고르거나, 「사진 찍기」·「사진 넣기」로 직접 인물을 만듭니다. 배경은 자동으로 지워집니다.'],
     ['#w-exprs','표정','인물의 기본 표정을 고릅니다. 대사마다 표정을 따로 정할 수도 있습니다.'],
     ['#w-fx','얼굴 움직임','눈 뜨기, 눈동자, 눈썹, 미간·볼 근육, 입꼬리, 입술 모양을 막대로 하나씩 움직입니다.'],
     ['#w-yaw','얼굴 각도','막대를 움직여 얼굴을 좌우·위아래로 돌리거나 갸웃하게 기울입니다.'],
     ['#w-vg','목소리','남·여 목소리, 나이(어린이~노년), 말투를 정하고 「들어 보기」로 확인합니다.'],
     ['#e-bgs','배경','상황에 맞는 장소 사진을 고릅니다.'],
     ['#genbox','대사 자동 만들기','세 가지만 쓰면 자기옹호 기술의 순서에 맞는 대화 3개를 만들어 줍니다.'],
     ['#turns','대사 입력','상대의 말과 내가 할 말을 씁니다. 🔊 단추로 바로 들어 볼 수 있습니다.'],
     ['#e-save','저장과 나누기','내 저장소에 저장하고, 링크나 QR로 학생에게 보낼 수 있습니다.']],
  4:[['#r-body','연습 결과','상황마다 내가 한 말과 스스로 점검한 내용을 봅니다.'],
     ['#recbox','연습 기록 저장소','컴퓨터 폴더를 정해 두면 연습을 마칠 때마다 기록·상황·녹화 영상이 자동으로 저장됩니다.']],
  5:[['#wsopt','활동 고르기','넣고 싶은 활동에 표시하면 학습지가 바로 바뀝니다.'],
     ['#ws','학습지','종이에 인쇄될 모습입니다.'],
     ['#s5 [data-print]','인쇄하기','인쇄하거나 PDF로 저장합니다.']]
};
function tour(){
  const on=document.querySelector('section.step.on'), n=on?+on.id.slice(1):1, D=window.driver&&window.driver.js&&window.driver.js.driver;
  if(!D||!TOURS[n]) return;
  const steps=TOURS[n].map(([q,title,description])=>({element:document.querySelector(q),popover:{title,description}})).filter(s=>s.element&&s.element.offsetParent!==null);
  if(steps.length) D({showProgress:true,nextBtnText:'다음 ▶',prevBtnText:'◀ 이전',doneBtnText:'알겠어요',progressText:'{{current}} / {{total}}',steps}).drive();
}
$('b-tour').onclick=tour;

initLib(); initEditor(); initStage(); initRecords(); show(1); fromHash();
if(!location.hash&&!ls('sa-practice-tour',0)){ lsSet('sa-practice-tour',1); setTimeout(tour,700); }
