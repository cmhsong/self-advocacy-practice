'use strict';
/* 사진 인물: 얼굴 인식(MediaPipe Face Landmarker, Apache-2.0)으로 눈·입 좌표를 뽑고 캔버스에서 눈 깜빡임·눈동자·입을 움직인다 */
const MP='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MP_MODEL='https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
let upTarget=null, lmPromise=null;
/* 얼굴 인식 모델은 처음 사진을 올릴 때만 내려받는다. 사진 자체는 어디로도 보내지 않는다. */
function landmarker(){
  return lmPromise||(lmPromise=(async()=>{
    const V=await import(MP+'/vision_bundle.mjs'), files=await V.FilesetResolver.forVisionTasks(MP+'/wasm');
    return V.FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:MP_MODEL,delegate:'CPU'},runningMode:'IMAGE',numFaces:1});
  })().catch(e=>{ lmPromise=null; throw e; }));
}
const EYE_IDX=[{u:[33,246,161,160,159,158,157,173,133],l:[33,7,163,144,145,153,154,155,133],iris:[468,469,471]},{u:[362,398,384,385,386,387,388,466,263],l:[362,382,381,380,374,373,390,249,263],iris:[473,474,476]}];
const MU_IDX=[78,191,80,81,82,13,312,311,310,415,308], ML_IDX=[78,95,88,178,87,14,317,402,318,324,308];
async function makeCustom(blob){
  const url=URL.createObjectURL(blob), im=new Image(); im.src=url;
  try{ await im.decode(); } finally { URL.revokeObjectURL(url); }
  const sc=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)), W=Math.round(im.naturalWidth*sc), H=Math.round(im.naturalHeight*sc);
  const work=document.createElement('canvas'); work.width=W; work.height=H; work.getContext('2d').drawImage(im,0,0,W,H);
  let p=null, modelFailed=false;
  try{ const r=(await landmarker()).detect(work); p=(r.faceLandmarks&&r.faceLandmarks[0])||null; }catch(e){ modelFailed=true; }
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  let cw, ch, cx, cy;
  if(p){   /* 얼굴이 화면의 30% 높이, 눈이 위에서 1/3 지점에 오도록 3:4로 자른다 */
    const faceH=(p[152].y-p[10].y)*H, eyeY=(p[468].y+p[473].y)/2*H, faceX=(p[234].x+p[454].x)/2*W;
    ch=faceH/0.30; cw=ch*0.75; if(cw>W){ cw=W; ch=cw/0.75; } if(ch>H){ ch=H; cw=ch*0.75; }
    cx=clamp(faceX-cw/2,0,W-cw); cy=clamp(eyeY-ch*0.33,0,H-ch);
  } else { cw=Math.min(W,H*0.75); ch=cw/0.75; cx=(W-cw)/2; cy=(H-ch)*0.2; }
  const OW=810, OH=1080, out=document.createElement('canvas'); out.width=OW; out.height=OH;
  out.getContext('2d').drawImage(work,cx,cy,cw,ch,0,0,OW,OH);
  let meta=null;
  if(p){ const k=OW/cw, P=i=>[Math.round((p[i].x*W-cx)*k*10)/10, Math.round((p[i].y*H-cy)*k*10)/10];
    meta={e:EYE_IDX.map(E=>({u:E.u.map(P),l:E.l.map(P),c:P(E.iris[0]),r:Math.round(Math.abs(p[E.iris[1]].x-p[E.iris[2]].x)*W*k*5)/10})),mu:MU_IDX.map(P),ml:ML_IDX.map(P),lip:P(17),chin:P(152)}; }
  return {c:{id:'p'+Date.now().toString(36)+Math.floor(Math.random()*1e4), data:out.toDataURL('image/jpeg',0.85), meta}, modelFailed};
}
const byX=pts=>pts.slice().sort((a,b)=>a[0]-b[0]);
function lineY(pts,x){
  const n=pts.length; if(x<=pts[0][0]) return pts[0][1]; if(x>=pts[n-1][0]) return pts[n-1][1];
  for(let i=1;i<n;i++) if(x<=pts[i][0]){ const a=pts[i-1], b=pts[i]; return a[1]+(b[1]-a[1])*(x-a[0])/((b[0]-a[0])||1); }
}
class LiveFace{
  constructor(canvas,src,meta){
    this.cv=canvas; this.ctx=canvas.getContext('2d',{willReadFrequently:true}); this.meta=meta; this.ok=false;
    this.b=0; this.g=0; this.o=0; this.gT=0; this.oT=0; this.drawn={b:0,g:0,o:0};
    this.nextBlink=performance.now()+800+Math.random()*2500; this.blinkAt=0; this.nextGaze=0; this.nextSyl=0;
    const im=new Image();
    im.onload=()=>{ canvas.width=im.naturalWidth; canvas.height=im.naturalHeight; this.ctx.drawImage(im,0,0);
      if(meta){ try{ this.prep(); this.ok=true; }catch(e){ /* file:// 등에서 픽셀을 못 읽으면 정지 사진으로 둔다 */ } } };
    im.src=src;
  }
  grab(x,y,w,h){ x=Math.max(0,Math.floor(x)); y=Math.max(0,Math.floor(y)); w=Math.min(this.cv.width-x,Math.ceil(w)); h=Math.min(this.cv.height-y,Math.ceil(h));
    return {x,y,w,h,src:this.ctx.getImageData(x,y,w,h),dst:this.ctx.createImageData(w,h)}; }
  prep(){
    const m=this.meta;
    this.eyes=m.e.map(e=>{
      const u=byX(e.u), l=byX(e.l), x0=u[0][0], x1=u[u.length-1][0];
      let hi=0, top=1e9, bot=0; for(let x=x0;x<=x1;x++){ const a=lineY(u,x), b=lineY(l,x); hi=Math.max(hi,b-a); top=Math.min(top,a); bot=Math.max(bot,b); }
      const k=Math.max(6,hi*1.1), R=this.grab(x0-3,top-k-2,x1-x0+6,bot-top+k+6);
      R.U=new Float32Array(R.w); R.L=new Float32Array(R.w);
      for(let i=0;i<R.w;i++){ const x=R.x+i; R.U[i]=lineY(u,x)-R.y; R.L[i]=Math.max(lineY(l,x),lineY(u,x))-R.y+1.5; }
      R.k=k; R.x0=x0-R.x; R.x1=x1-R.x; R.G=e.r*0.5; return R;
    });
    /* 입·턱·볼: 입 너비보다 넓게, 코 밑에서 턱 아래(목)까지를 한 덩어리로 움직인다 */
    const mu=byX(m.mu), ml=byX(m.ml), x0=mu[0][0], x1=mu[mu.length-1][0], hw=(x1-x0)/2, cx=(x0+x1)/2;
    const ex=[]; m.e.forEach(e=>e.u.forEach(p=>ex.push(p[0])));
    const eyeW=Math.max(...ex)-Math.min(...ex), W2=Math.max(hw*1.5,eyeW*0.6);      /* 볼까지의 반너비 */
    let top=1e9; for(const p of mu) top=Math.min(top,p[1]);
    const lipB=m.lip[1], chin=m.chin[1], neck=Math.max(8,(chin-lipB)*0.6), up=hw*0.9;
    const M=this.grab(cx-W2,top-up-2,W2*2,chin+neck-(top-up)+4);
    M.LL=new Float32Array(M.w); M.P=new Float32Array(M.w); M.WX=new Float32Array(M.w);
    for(let i=0;i<M.w;i++){ const x=M.x+i, d=Math.min(1,Math.abs(x-cx)/(hw*1.05)), dw=Math.min(1,Math.abs(x-cx)/W2);
      M.LL[i]=Math.max(lineY(ml,x),lineY(mu,x))-M.y;            /* 입술이 갈라지는 선 (입 밖에서는 입꼬리 높이) */
      M.P[i]=d<1?Math.pow(Math.cos(d*Math.PI/2),1.6):0;        /* 입이 벌어지는 정도: 가운데 1, 입꼬리 0 */
      M.WX[i]=Math.pow(Math.cos(dw*Math.PI/2),2); }            /* 턱·볼이 내려가는 정도: 가운데 1, 얼굴 가장자리 0 */
    M.lipT=Math.max(4,lipB-lineY(ml,cx)); M.chin=chin-M.y; M.neck=neck; M.up=up; M.hw=hw; M.cx=cx-M.x;
    M.D=Math.min(hw*0.5,(M.chin-(M.LL[Math.round(M.cx)]+M.lipT))*0.75); M.Dj=M.D*0.55; M.C=hw*0.09;
    this.mouth=M;
  }
  /* 가로·세로 보간 표본 */
  static s2(S,w,h,x,y,o,D){ if(x<0)x=0; if(x>w-1.001)x=w-1.001; if(y<0)y=0; if(y>h-1.001)y=h-1.001;
    const x0=x|0, y0=y|0, tx=x-x0, ty=y-y0, a=(y0*w+x0)*4, b=a+4, c=a+w*4, d=c+4;
    for(let k=0;k<3;k++){ const t0=S[a+k]+(S[b+k]-S[a+k])*tx, t1=S[c+k]+(S[d+k]-S[c+k])*tx; D[o+k]=t0+(t1-t0)*ty; } D[o+3]=255; }
  /* 세로 방향 보간 표본 */
  static sv(S,w,h,x,y,o,D){ if(y<0)y=0; if(y>h-1.001)y=h-1.001; const y0=y|0, t=y-y0, a=(y0*w+x)*4, b=a+w*4;
    D[o]=S[a]+(S[b]-S[a])*t; D[o+1]=S[a+1]+(S[b+1]-S[a+1])*t; D[o+2]=S[a+2]+(S[b+2]-S[a+2])*t; D[o+3]=255; }
  static sh(S,w,x,y,o,D){ if(x<0)x=0; if(x>w-1.001)x=w-1.001; const x0=x|0, t=x-x0, a=(y*w+x0)*4, b=a+4;
    D[o]=S[a]+(S[b]-S[a])*t; D[o+1]=S[a+1]+(S[b+1]-S[a+1])*t; D[o+2]=S[a+2]+(S[b+2]-S[a+2])*t; D[o+3]=255; }
  drawEyes(b,g){
    for(const R of this.eyes){
      const S=R.src.data, D=R.dst.data, w=R.w, h=R.h; D.set(S);
      for(let i=0;i<w;i++){
        const u=R.U[i], l=R.L[i]; if(l-u<1.5||i<R.x0||i>R.x1) continue;
        const t=u-R.k, Lp=u+b*(l-u), mx=Math.sin(Math.PI*(i-R.x0)/(R.x1-R.x0));
        for(let y=Math.max(0,Math.floor(t)); y<Math.min(h,Math.ceil(l)); y++){
          const o=(y*w+i)*4;
          if(y<Lp){ if(b>0.01) LiveFace.sv(S,w,h,i,t+(y-t)*(u-t)/Math.max(1,Lp-t),o,D); }      /* 눈꺼풀이 내려온다 */
          else if(g){ const my=Math.sin(Math.PI*Math.min(1,Math.max(0,(y-u)/(l-u)))); LiveFace.sh(S,w,i-g*R.G*mx*Math.sqrt(my),y,o,D); }  /* 눈동자가 옆으로 */
        }
      }
      this.ctx.putImageData(R.dst,R.x,R.y);
    }
  }
  drawMouth(open){
    const M=this.mouth, S=M.src.data, D=M.dst.data, w=M.w, h=M.h, s2=LiveFace.s2; D.set(S);
    if(open>0.005) for(let i=0;i<w;i++){
      const P=M.P[i], LL=M.LL[i], jaw=open*M.Dj*M.WX[i], ext=open*(M.D-M.Dj)*P, s=P*jaw+ext;   /* jaw: 턱·볼 전체, ext: 아랫입술이 더 내려가는 몫 */
      if(jaw<0.12&&ext<0.12) continue;
      const A=LL+M.lipT, H2=Math.max(1,M.chin-A), dc=i-M.cx, ad=Math.abs(dc)/(2.2*M.hw), side=1-Math.min(1,Math.abs(dc)/M.hw);
      const bx=ad<1?Math.pow(Math.sin(Math.PI*ad),2):0, pull=(dc<0?-1:1)*open*M.C*bx, upK=jaw*(1-P);
      for(let y=0;y<h;y++){
        const o=(y*w+i)*4; let sy;
        if(y<LL){                                    /* 입 위·볼: 입 높이에 가까울수록 아래로 당겨진다 */
          if(upK<0.1&&Math.abs(pull)<0.1) continue;
          if(LL-y>M.up+upK) continue;
          sy=y; for(let k=0;k<2;k++){ const r=Math.max(0,1-(LL-sy)/M.up); sy=y-upK*r*r*(3-2*r); }
        }
        else if(y<LL+s){                             /* 벌어진 입 안 */
          const dTop=y-LL, dBot=LL+s-y; let r=52-22*side, gg=16-6*side, bb=18-6*side;
          if(dTop<s*0.3&&dTop<5&&side>0.38&&s>4){ const tt=0.75*Math.min(1,(side-0.38)*6); r+=(226-r)*tt; gg+=(218-gg)*tt; bb+=(208-bb)*tt; }   /* 윗니 */
          if(dBot<1.2){ s2(S,w,h,i,y-s,o,D); const q=1-dBot/1.2; D[o]=r+(D[o]-r)*q; D[o+1]=gg+(D[o+1]-gg)*q; D[o+2]=bb+(D[o+2]-bb)*q; }
          else { const a=Math.min(1,(dTop+1)/1.6); D[o]=S[o]+(r-S[o])*a; D[o+1]=S[o+1]+(gg-S[o+1])*a; D[o+2]=S[o+2]+(bb-S[o+2])*a; }
          continue;
        }
        else {                                       /* 아랫입술·턱·목: 턱은 통째로 내려가고 목에서 풀린다 */
          sy=y-s;
          for(let k=0;k<3;k++){ const a=sy-LL, lf=a<M.lipT?1:Math.max(0,1-(a-M.lipT)/H2), jf=sy<M.chin?1:Math.max(0,1-(sy-M.chin)/M.neck); sy=y-(jaw*jf+ext*lf); }
          if(sy<LL) sy=LL;
        }
        const vy=(y-LL)/(1.3*M.hw), by=vy>-1&&vy<1?Math.pow(Math.cos(vy*Math.PI/2),2):0;   /* 볼이 입 쪽으로 살짝 모인다 */
        s2(S,w,h,i+pull*by,sy,o,D);
      }
    }
    this.ctx.putImageData(M.dst,M.x,M.y);
  }
  tick(now,talking){
    if(!this.ok) return;
    if(!this.blinkAt&&now>this.nextBlink) this.blinkAt=now;
    if(this.blinkAt){ const p=(now-this.blinkAt)/190; if(p>=1){ this.blinkAt=0; this.b=0; this.nextBlink=now+(Math.random()<0.15?350:2200+Math.random()*3800); } else this.b = p<0.4 ? p/0.4 : 1-(p-0.4)/0.6; }
    if(now>this.nextGaze){ this.gT = Math.random()<0.6 ? 0 : (Math.random()<0.5?-1:1)*(0.45+Math.random()*0.55); this.nextGaze=now+900+Math.random()*2600; }
    this.g+=(this.gT-this.g)*0.3; if(Math.abs(this.g-this.gT)<0.02) this.g=this.gT;
    if(talking){ if(now>this.nextSyl){ this.oT = Math.random()<0.22 ? 0.06 : 0.3+Math.random()*0.7; this.nextSyl=now+75+Math.random()*90; } }
    else this.oT=0;
    this.o+=(this.oT-this.o)*0.42; if(this.o<0.02&&!this.oT) this.o=0;
    const d=this.drawn;
    if(Math.abs(d.b-this.b)>0.01||Math.abs(d.g-this.g)>0.01){ this.drawEyes(this.b,this.g); d.b=this.b; d.g=this.g; }
    if(Math.abs(d.o-this.o)>0.01){ this.drawMouth(this.o); d.o=this.o; }
  }
}
