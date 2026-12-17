'use strict';
/* ============================================================
   실사 인물 엔진
   - 얼굴 인식(MediaPipe Face Landmarker, Apache-2.0)으로 눈·눈썹·입·턱의 자리를 찾고
   - 사진 배경 지우기(MediaPipe Image Segmenter, Apache-2.0)로 사람만 오려 내고
   - WebGL로 사진을 직접 움직인다: 눈꺼풀·눈동자·눈썹·볼·입꼬리·입 벌리기·고개 돌리기
   사진은 어디로도 보내지 않고 이 기기 안에서만 처리한다.
   ============================================================ */
const MP='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MP_MODEL='https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const SEG_MODEL='https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite';
let visionP=null, lmPromise=null, segPromise=null;
const vision=()=>visionP||(visionP=(async()=>{ const V=await import(MP+'/vision_bundle.mjs'); return {V,files:await V.FilesetResolver.forVisionTasks(MP+'/wasm')}; })().catch(e=>{ visionP=null; throw e; }));
function landmarker(){
  return lmPromise||(lmPromise=vision().then(({V,files})=>V.FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:MP_MODEL,delegate:'CPU'},runningMode:'IMAGE',numFaces:1})).catch(e=>{ lmPromise=null; throw e; }));
}
function segmenter(){
  return segPromise||(segPromise=vision().then(({V,files})=>V.ImageSegmenter.createFromOptions(files,{baseOptions:{modelAssetPath:SEG_MODEL,delegate:'CPU'},runningMode:'IMAGE',outputCategoryMask:false,outputConfidenceMasks:true})).catch(e=>{ segPromise=null; throw e; }));
}
/* 카메라 영상에서 사람만 오려 내기(실전 연습에서 장면 속으로 들어가기) */
let vsegPromise=null;
function videoSegmenter(){
  return vsegPromise||(vsegPromise=vision().then(({V,files})=>V.ImageSegmenter.createFromOptions(files,{baseOptions:{modelAssetPath:SEG_MODEL,delegate:'CPU'},runningMode:'VIDEO',outputCategoryMask:false,outputConfidenceMasks:true})).catch(e=>{ vsegPromise=null; throw e; }));
}

/* ---------- 얼굴 뼈대(rig): 움직임에 쓰는 점만 추린다 ---------- */
const RIG_PTS={b0o:70,b0m:105,b0i:107,b1i:336,b1m:334,b1o:300,ml:61,mr:291,il:78,ir:308,mt:0,mb:17,chin:152,nose:1,top:10,fl:234,fr:454,ckl:50,ckr:280,nwl:129,nwr:358,mid:168};
const r1=v=>Math.round(v*10)/10;
function rigOf(P,W,H){
  const r={W,H}; for(const k in RIG_PTS) r[k]=P(RIG_PTS[k]).map(r1);
  const eye=(a,b,ups,los,c,ring)=>{
    const A=P(a), B=P(b), o=[(A[0]+B[0])/2,(A[1]+B[1])/2], hw=Math.hypot(B[0]-A[0],B[1]-A[1])/2||1, ex=[(B[0]-A[0])/(2*hw),(B[1]-A[1])/(2*hw)], ey=[-ex[1],ex[0]];
    const v=i=>{ const q=P(i); return (q[0]-o[0])*ey[0]+(q[1]-o[1])*ey[1]; }, C=P(c);
    return {o:o.map(r1), ex:ex.map(x=>Math.round(x*1e4)/1e4), hw:r1(hw), up:r1(Math.max(1,-Math.min(...ups.map(v)))), lo:r1(Math.max(1,Math.max(...los.map(v)))), c:C.map(r1), r:r1(ring.map(P).reduce((s,q)=>s+Math.hypot(q[0]-C[0],q[1]-C[1]),0)/ring.length)};
  };
  r.e=[eye(33,133,[160,159,158],[144,145,153],468,[469,470,471,472]), eye(362,263,[385,386,387],[380,374,373],473,[474,475,476,477])];
  const a=P(13), b=P(14); r.mi=[r1((a[0]+b[0])/2),r1((a[1]+b[1])/2)];
  return r;
}

/* ---------- 표정: 눈·눈동자·눈썹·입·볼을 얼마나 움직일지 ---------- */
/* eye 눈 뜨기(-1 감음~+1 크게) · gx,gy 눈동자 · brow 눈썹(+올림) · frown 미간(+찌푸림, -걱정) · lip 입꼬리(+올림) · wide 입술(+옆으로, -오므림) · open 입 벌리기 · cheek 볼·눈웃음 */
const FX=[['eye','눈 뜨기','감기','크게',-100],['gx','눈동자 좌우','왼쪽','오른쪽',-100],['gy','눈동자 위아래','위','아래',-100],['brow','눈썹','내리기','올리기',-100],['frown','미간 근육','걱정','찌푸림',-100],
  ['cheek','볼·눈웃음 근육','','올리기',0],['lip','입꼬리','내리기','올리기',-100],['wide','입술 모양','오므리기','옆으로',-100],['open','입 벌리기','','크게',0]];
const EXPR_R={
  neutral:{},
  smile:{lip:.6,cheek:.5,brow:.1},
  grin:{lip:.9,cheek:.85,open:.2,wide:.35,brow:.15},
  angry:{frown:.95,brow:-.5,lip:-.4,cheek:.25,wide:-.1},
  annoyed:{frown:.55,brow:-.3,lip:-.3,cheek:.3,eye:-.15,gx:.45},
  sad:{frown:-.85,lip:-.65,eye:-.2,gy:.3},
  worried:{frown:-.65,brow:.25,lip:-.3,wide:-.1},
  surprised:{brow:.95,eye:.9,open:.45,wide:-.2}
};
function facePars(w,expr){
  const E=EXPR_R[expr||w.expr]||{}, f=w.fx||{}, o={};
  FX.forEach(([k,,,,min])=>{ o[k]=Math.max(min<0?-1:0,Math.min(1,(E[k]||0)+(f[k]||0)/100)); });
  o.yaw=(w.yaw||0)/35; o.pitch=(w.pitch||0)/20; o.tilt=(w.tilt||0)*Math.PI/180;
  return o;
}
const PAR_KEYS=['eye','gx','gy','brow','frown','cheek','lip','wide','open','yaw','pitch','tilt'];

/* ---------- WebGL 그리기 ---------- */
const RF_VS='attribute vec2 a;varying vec2 vUv;void main(){vUv=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
const RF_FS=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uRes;
uniform vec4 uEyeA[2]; uniform vec4 uEyeB[2]; uniform vec4 uEyeC[2]; uniform vec2 uGaze[2];
uniform vec4 uMouthA; uniform vec4 uMouthB; uniform vec4 uJaw;
uniform vec4 uPull[16]; uniform vec2 uPullD[16];
uniform vec4 uHead; uniform vec2 uHeadY; uniform vec4 uFace; uniform vec2 uTurn;
void main(){
  vec2 p=vUv*uRes;
  /* 고개 기울기: 머리만 돌리고 어깨는 둔다 */
  float wh=1.0-smoothstep(uHeadY.x,uHeadY.y,p.y), an=-uHead.z*wh; vec2 d=p-uHead.xy;
  p=uHead.xy+vec2(d.x*cos(an)-d.y*sin(an),d.x*sin(an)+d.y*cos(an));
  /* 고개 돌리기: 얼굴 가운데일수록 많이 밀어 입체처럼 보이게 */
  vec2 q=(p-uFace.xy)/uFace.zw; float dome=max(0.0,1.0-dot(q,q)); p-=uTurn*dome*dome;
  /* 얼굴 근육: 눈썹·볼·입꼬리 당기기 */
  vec2 s=p;
  for(int i=0;i<16;i++){ vec2 e=p-uPull[i].xy; float r=uPull[i].z; if(e.y>0.0) e.y/=uPull[i].w; s-=uPullD[i]*exp(-dot(e,e)/(r*r)); }
  p=s;
  /* 입 벌리기 */
  float inside=0.0; vec3 inner=vec3(0.0);
  if(uMouthB.z>0.05){
    vec2 ex=uMouthA.zw, ey=vec2(-ex.y,ex.x), e=p-uMouthA.xy; float hw=uMouthB.x, sx=dot(e,ex)/hw, v=dot(e,ey);
    float f=max(0.0,1.0-sx*sx), v0=uMouthB.y*f, G=uMouthB.z*pow(f,0.7), Gu=0.16*G, t=v-v0;
    if(t>-Gu&&t<G){
      inside=smoothstep(-Gu,-Gu+1.6,t)*smoothstep(G,G-1.6,t);
      float tn=(t+Gu)/max(G+Gu,0.001), th=min((G+Gu)*0.5,uMouthB.w*0.62);
      inner=mix(vec3(0.15,0.05,0.06),vec3(0.46,0.19,0.20),smoothstep(0.5,1.0,tn)*smoothstep(1.0,0.5,abs(sx)));
      float tm=(1.0-smoothstep(th-1.5,th+1.0,t+Gu))*uJaw.w*smoothstep(0.92,0.55,abs(sx));
      inner=mix(inner,vec3(0.86,0.83,0.79)*(0.62+0.38*f)*(0.70+0.30*smoothstep(0.0,th,t+Gu))*(0.93+0.07*cos(sx*hw*0.55)),tm);
      inner*=0.55+0.45*smoothstep(-1.0,5.0,t+Gu);
    }
    if(t>=G){ float jw=1.0-smoothstep(0.6,uJaw.y/hw,abs(sx));
      float D=mix(G,uMouthB.z*jw,smoothstep(0.0,uJaw.x*0.6,t-G))*(1.0-smoothstep(uJaw.x,uJaw.x*1.9,t)); v-=D; }
    else if(t<=-Gu){ v+=Gu*smoothstep(-uJaw.z,0.0,t+Gu); }
    p=uMouthA.xy+ex*(sx*hw)+ey*v;
  }
  /* 눈꺼풀과 눈동자 */
  for(int i=0;i<2;i++){
    vec2 ex=uEyeA[i].zw, ey=vec2(-ex.y,ex.x), e=p-uEyeA[i].xy; float hw=uEyeB[i].x, sx=dot(e,ex)/hw;
    if(abs(sx)<1.0){
      float v=dot(e,ey), f=pow(1.0-sx*sx,0.8), U=-uEyeB[i].y*f, L=uEyeB[i].z*f, M=mix(L,U,0.2);
      float Ue=U+0.10*(L-U)+0.6*f, Au=Ue-(1.7*uEyeB[i].y+2.0)*f, Al=L+(0.9*(uEyeB[i].y+uEyeB[i].z)+2.0)*f;
      float U2=M+(Ue-M)*uEyeC[i].z, L2=M+(L-M)*(1.0-uEyeC[i].w); U2=min(U2,L2); U2=max(U2,Au+0.35*(Ue-Au));
      float vs=v; bool eyeIn=false;
      if(v>Au&&v<U2) vs=Au+(v-Au)*(Ue-Au)/max(U2-Au,0.001);
      else if(v>=U2&&v<=L2){ eyeIn=true; if(U2<Ue){ float c=mix(Ue,L,0.5); if(v<c) vs=c+(v-c)*(Ue-c)/min(U2-c,-0.001); } }
      else if(v>L2&&v<Al) vs=Al+(v-Al)*(L-Al)/min(L2-Al,-0.001);
      p=uEyeA[i].xy+ex*(sx*hw)+ey*vs;
      if(eyeIn){ float dI=distance(p,uEyeC[i].xy)/(2.5*uEyeB[i].w), w=max(0.0,1.0-dI*dI); p-=uGaze[i]*w*w; }
    }
  }
  vec2 uv=p/uRes; vec4 c=texture2D(uTex,uv);
  if(uv.x<0.0||uv.x>1.0||uv.y<0.0) c=vec4(0.0);
  c.rgb=mix(c.rgb,inner*c.a,inside);
  gl_FragColor=c;
}`;
class FaceGL{
  constructor(cv){
    this.cv=cv; this.tex=new Map(); this.ok=false;
    const gl=this.gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false})||cv.getContext('experimental-webgl',{preserveDrawingBuffer:true});
    if(!gl) return;
    const sh=(t,src)=>{ const s=gl.createShader(t); gl.shaderSource(s,src); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    try{ const pr=this.pr=gl.createProgram(); gl.attachShader(pr,sh(gl.VERTEX_SHADER,RF_VS)); gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,RF_FS)); gl.linkProgram(pr);
      if(!gl.getProgramParameter(pr,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); }catch(e){ this.err=String(e); return; }
    gl.useProgram(this.pr); const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(this.pr,'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    this.u={}; ['uTex','uRes','uEyeA','uEyeB','uEyeC','uGaze','uMouthA','uMouthB','uJaw','uPull','uPullD','uHead','uHeadY','uFace','uTurn'].forEach(n=>this.u[n]=gl.getUniformLocation(this.pr,n));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true); this.ok=true;
  }
  texture(asset){
    const gl=this.gl; let t=this.tex.get(asset.key); if(t) return t;
    if(this.tex.size>5){ const k=this.tex.keys().next().value; gl.deleteTexture(this.tex.get(k)); this.tex.delete(k); }
    t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,asset.img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    this.tex.set(asset.key,t); return t;
  }
  /* 한 장 그리기. P: 표정 값, blink: 깜빡임(0~1) */
  draw(asset,P,blink){
    const gl=this.gl, u=this.u, R=asset.rig, cv=this.cv; if(!this.ok||!R) return false;
    gl.viewport(0,0,cv.width,cv.height); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.texture(asset)); gl.uniform1i(u.uTex,0); gl.uniform2f(u.uRes,R.W,R.H);
    const U=Math.hypot(R.e[1].c[0]-R.e[0].c[0],R.e[1].c[1]-R.e[0].c[1])||100;       /* 두 눈 사이 거리 = 크기 단위 */
    const cheek=Math.max(0,P.cheek), lipUp=Math.max(0,P.lip), ev=P.eye, bl=blink||0;
    const openU=(ev>=0?1+.38*ev:1+ev)*(1-bl), raiseL0=Math.min(.75,cheek*.42+lipUp*.12+(ev<0?-ev*.5:0)), raiseL=raiseL0+(1-raiseL0)*bl;
    const A=[],B=[],C=[],G=[];
    R.e.forEach(e=>{ A.push(e.o[0],e.o[1],e.ex[0],e.ex[1]); B.push(e.hw,e.up,e.lo,e.r); C.push(e.c[0],e.c[1],openU,raiseL); G.push(P.gx*e.r*.62,P.gy*e.r*.36); });
    gl.uniform4fv(u.uEyeA,A); gl.uniform4fv(u.uEyeB,B); gl.uniform4fv(u.uEyeC,C); gl.uniform2fv(u.uGaze,G);
    /* 입 */
    const mo=[(R.il[0]+R.ir[0])/2,(R.il[1]+R.ir[1])/2], mhw=Math.hypot(R.ir[0]-R.il[0],R.ir[1]-R.il[1])/2||1, mex=[(R.ir[0]-R.il[0])/(2*mhw),(R.ir[1]-R.il[1])/(2*mhw)], mey=[-mex[1],mex[0]];
    const mv=q=>(q[0]-mo[0])*mey[0]+(q[1]-mo[1])*mey[1], c0=mv(R.mi), lipH=Math.max(4,mv(R.mb)-c0), chinV=Math.max(lipH*2,mv(R.chin)-c0), noseV=Math.max(6,c0-mv(R.nose))*.8;
    const fw=Math.hypot(R.fr[0]-R.fl[0],R.fr[1]-R.fl[1])/2||U, open=Math.max(0,P.open)*U*.30;
    gl.uniform4f(u.uMouthA,mo[0],mo[1],mex[0],mex[1]); gl.uniform4f(u.uMouthB,mhw,c0,open,lipH); gl.uniform4f(u.uJaw,chinV,fw,noseV,Math.min(1,.35+lipUp*.9+Math.max(0,P.wide)*.4));
    /* 근육 당기기 16곳 */
    const b=P.brow, fr=P.frown, l=P.lip, wd=P.wide, pu=[], pd=[];
    const cx=(R.b0i[0]+R.b1i[0])/2, pull=(pt,r,asym,dx,dy)=>{ pu.push(pt[0],pt[1],r*U,asym); pd.push(dx*U,dy*U); };
    const browY=b>=0?-.10*b:.07*-b, ang=Math.max(0,fr), sadv=Math.max(0,-fr);
    const brow=(pt,k,inner,side)=>{ const tow=pt[0]<cx?1:-1;                          /* 안쪽 = 얼굴 가운데 쪽 */
      pull(pt,.30,.5, inner*tow*(.06*ang+.02*sadv), browY*k + (inner?(.10*ang-.14*sadv):side?(-.03*ang+.05*sadv):(.04*ang-.04*sadv))); };
    brow(R.b0o,.7,0,1); brow(R.b0m,.75,0,0); brow(R.b0i,.7,1,0); brow(R.b1i,.7,1,0); brow(R.b1m,.75,0,0); brow(R.b1o,.7,0,1);
    const up=Math.max(0,l), dn=Math.max(0,-l);
    pull(R.ml,.32,1, -(.085*up+.08*wd)+.015*dn, -.15*up+.12*dn); pull(R.mr,.32,1, (.085*up+.08*wd)-.015*dn, -.15*up+.12*dn);
    pull(R.ckl,.48,1, -.015*cheek, -.085*cheek-.03*up); pull(R.ckr,.48,1, .015*cheek, -.085*cheek-.03*up);
    pull(R.mt,.20,1, 0, .015*dn+.02*up+(wd<0?.012*wd:0)); pull(R.mb,.22,1, 0, -.04*dn+.025*up+(wd<0?-.012*wd:0));
    pull(R.nwl,.20,1, -.01*ang, -.02*cheek-.03*ang); pull(R.nwr,.20,1, .01*ang, -.02*cheek-.03*ang);
    pull(R.mid,.24,1, 0, .03*ang-.02*sadv); pull(R.chin,.38,1, 0, -.02*dn);
    gl.uniform4fv(u.uPull,pu); gl.uniform2fv(u.uPullD,pd);
    /* 고개 */
    const fc=[(R.fl[0]+R.fr[0])/2,(R.top[1]+R.chin[1])/2+ (R.nose[1]-(R.top[1]+R.chin[1])/2)*.5], fh=R.chin[1]-R.top[1];
    gl.uniform4f(u.uHead,R.chin[0],R.chin[1]+fh*.18,P.tilt,0); gl.uniform2f(u.uHeadY,R.chin[1]+fh*.02,R.chin[1]+fh*.55);
    gl.uniform4f(u.uFace,fc[0],fc[1],fw*1.12,fh*.78); gl.uniform2f(u.uTurn,P.yaw*fw*.30,P.pitch*fh*.10);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4); return true;
  }
}

/* ---------- 살아 있는 얼굴: 깜빡임·눈길·말하기·표정 바뀜을 이어서 그린다 ---------- */
const RF_CALM=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
class RealFace{
  constructor(cv,asset,pars){
    this.cv=cv; this.asset=asset; this.goal=Object.assign({},pars); this.now=Object.assign({},pars); this.talk=0; this.blinkAt=1500+Math.random()*2500; this.blink=0; this.last=0; this.seed=Math.random()*100;
    const k=Math.min(1,900/asset.rig.H*Math.min(2,window.devicePixelRatio||1)); cv.width=Math.round(asset.rig.W*k); cv.height=Math.round(asset.rig.H*k);
    this.g=asset.rig.e?new FaceGL(cv):null; this.ok=!!(this.g&&this.g.ok);
    if(!this.ok){ const c=cv.getContext('2d'); if(c) c.drawImage(asset.img,0,0,cv.width,cv.height); }      /* WebGL이 없거나 얼굴을 못 찾았으면 사진만 보여 준다 */
  }
  setPose(pars){ this.goal=Object.assign({},pars); }
  tick(t,talking){
    if(!this.ok) return; const dt=Math.min(100,t-(this.last||t)); this.last=t;
    const k=1-Math.exp(-dt/110); PAR_KEYS.forEach(x=>{ this.now[x]+=(this.goal[x]-this.now[x])*k; });
    this.talk+=((talking?1:0)-this.talk)*(1-Math.exp(-dt/90));
    this.blinkAt-=dt; if(this.blinkAt<0){ this.blink=1; this.blinkAt=2400+Math.random()*3800; }
    let bl=0; if(this.blink>0){ this.blink-=dt/170; bl=Math.sin(Math.max(0,this.blink)*Math.PI); }
    const s=t/1000+this.seed, P=Object.assign({},this.now), m=RF_CALM?0:1;
    P.gx+=m*(.07*Math.sin(s*.9)+.05*Math.sin(s*2.3)); P.gy+=m*.05*Math.sin(s*1.3);
    P.tilt+=m*(.006*Math.sin(s*.7)+this.talk*.012*Math.sin(s*2.9)); P.yaw+=m*(.03*Math.sin(s*.53)+this.talk*.04*Math.sin(s*1.9)); P.pitch+=m*this.talk*.10*Math.sin(s*3.7);
    if(this.talk>.01){ const o=Math.max(0,.30+.26*Math.sin(s*16.5)+.20*Math.sin(s*10.3+1.3)+.10*Math.sin(s*27.1))*this.talk;
      P.open=Math.min(1,P.open*(1-.4*this.talk)+o); P.wide+=this.talk*.18*Math.sin(s*6.1); P.brow+=this.talk*.10*Math.max(0,Math.sin(s*2.1)); }
    this.g.draw(this.asset,P,bl);
  }
  still(){ if(this.ok) this.g.draw(this.asset,this.now,0); }
  dispose(){ try{ const x=this.g&&this.g.gl&&this.g.gl.getExtension('WEBGL_lose_context'); x&&x.loseContext(); }catch(e){} this.ok=false; }
}
/* 멈춘 한 장(학습지·목록 그림용) */
let snapGL=null; const snapCache=new Map();
function faceSnapshot(asset,pars){
  const key=asset.key+'|'+PAR_KEYS.map(k=>Math.round((pars[k]||0)*100)).join(',');
  if(snapCache.has(key)) return snapCache.get(key);
  if(!snapGL){ const cv=document.createElement('canvas'); snapGL={cv,g:new FaceGL(cv)}; }
  const cv=snapGL.cv, k=600/asset.rig.H; cv.width=Math.round(asset.rig.W*k); cv.height=600; let url='';
  if(snapGL.g.ok&&asset.rig.e&&snapGL.g.draw(asset,pars,0)) url=cv.toDataURL('image/webp',.86);
  if(!url||url.length<200){ const c2=document.createElement('canvas'); c2.width=cv.width; c2.height=cv.height; c2.getContext('2d').drawImage(asset.img,0,0,c2.width,c2.height); url=c2.toDataURL('image/webp',.86); }
  if(snapCache.size>80) snapCache.delete(snapCache.keys().next().value);
  snapCache.set(key,url); return url;
}

/* ---------- 사진 준비: 얼굴 찾기 → 3:4로 자르기 → 배경 지우기 ---------- */
const loadImg=src=>new Promise((res,rej)=>{ const im=new Image(); im.onload=()=>res(im); im.onerror=rej; im.src=src; });
/* 사람 마스크(흰색=사람)를 작은 회색 그림으로 만든다 */
async function personMask(cv){
  const seg=await segmenter(), r=seg.segment(cv), m=r.confidenceMasks&&r.confidenceMasks[0]; if(!m) return '';
  const w=m.width, h=m.height, f=m.getAsFloat32Array(), tmp=document.createElement('canvas'); tmp.width=w; tmp.height=h;
  const c=tmp.getContext('2d'), id=c.createImageData(w,h);
  for(let i=0;i<f.length;i++){ let a=(1-f[i]-.35)/.4; a=a<0?0:a>1?1:a; a=a*a*(3-2*a); const v=Math.round(a*255); id.data[i*4]=id.data[i*4+1]=id.data[i*4+2]=v; id.data[i*4+3]=255; }
  c.putImageData(id,0,0); r.close&&r.close();
  const out=document.createElement('canvas'); out.width=405; out.height=540; const oc=out.getContext('2d'); oc.imageSmoothingQuality='high'; oc.filter='blur(1.2px)'; oc.drawImage(tmp,0,0,405,540);
  return out.toDataURL('image/jpeg',.82);
}
async function makeCustom(blob){
  const url=URL.createObjectURL(blob); let im; try{ im=await loadImg(url); } finally { URL.revokeObjectURL(url); }
  const sc=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)), W=Math.round(im.naturalWidth*sc), H=Math.round(im.naturalHeight*sc);
  const work=document.createElement('canvas'); work.width=W; work.height=H; work.getContext('2d').drawImage(im,0,0,W,H);
  let p=null, modelFailed=false;
  try{ const r=(await landmarker()).detect(work); p=(r.faceLandmarks&&r.faceLandmarks[0])||null; }catch(e){ modelFailed=true; }
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)); let cw,ch,cx,cy;
  if(p){   /* 얼굴이 화면 높이의 30%, 눈이 위에서 1/3 지점에 오도록 3:4로 자른다 */
    const faceH=(p[152].y-p[10].y)*H, eyeY=(p[468].y+p[473].y)/2*H, faceX=(p[234].x+p[454].x)/2*W;
    ch=faceH/0.30; cw=ch*0.75; if(cw>W){ cw=W; ch=cw/0.75; } if(ch>H){ ch=H; cw=ch*0.75; }
    cx=clamp(faceX-cw/2,0,W-cw); cy=clamp(eyeY-ch*0.33,0,H-ch);
  } else { cw=Math.min(W,H*0.75); ch=cw/0.75; cx=(W-cw)/2; cy=(H-ch)*0.2; }
  const OW=810, OH=1080, out=document.createElement('canvas'); out.width=OW; out.height=OH; out.getContext('2d').drawImage(work,cx,cy,cw,ch,0,0,OW,OH);
  const k=OW/cw, rig=p?rigOf(i=>[(p[i].x*W-cx)*k,(p[i].y*H-cy)*k],OW,OH):null;
  let mask=''; if(!modelFailed){ try{ mask=await personMask(out); }catch(e){} }
  return {c:{id:'p'+Date.now().toString(36)+Math.floor(Math.random()*1e4), data:out.toDataURL('image/jpeg',0.85), mask, rig}, modelFailed};
}
/* 예전에 넣은 사진(뼈대가 없는 것)은 쓸 때 한 번 다시 읽는다 */
async function upgradeCustom(c){
  if(c.rig||c.tried) return false; c.tried=true;
  try{ const im=await loadImg(c.data), cv=document.createElement('canvas'); cv.width=im.naturalWidth; cv.height=im.naturalHeight; cv.getContext('2d').drawImage(im,0,0);
    const r=(await landmarker()).detect(cv), p=r.faceLandmarks&&r.faceLandmarks[0];
    if(p) c.rig=rigOf(i=>[p[i].x*cv.width,p[i].y*cv.height],cv.width,cv.height);
    if(!c.mask){ try{ c.mask=await personMask(cv); }catch(e){} }
    return !!p;
  }catch(e){ return false; }
}
/* 그릴 재료(그림 + 뼈대)를 만든다. person: {key, src | data+mask, rig, cut} */
const assetCache=new Map();
function faceAsset(person){
  const key=person.key; if(assetCache.has(key)) return assetCache.get(key);
  const pr=(async()=>{
    const im=await loadImg(person.src||person.data), W=im.naturalWidth, H=im.naturalHeight;
    let img=im;
    if(person.data&&person.cut&&person.mask){
      const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const c=cv.getContext('2d'); c.drawImage(im,0,0);
      const mk=await loadImg(person.mask), mc=document.createElement('canvas'); mc.width=W; mc.height=H; const m=mc.getContext('2d'); m.imageSmoothingQuality='high'; m.drawImage(mk,0,0,W,H);
      const a=m.getImageData(0,0,W,H), d=c.getImageData(0,0,W,H); for(let i=0;i<a.data.length;i+=4) d.data[i+3]=a.data[i];
      c.putImageData(d,0,0); img=cv;
    }
    const rig=person.rig?Object.assign({},person.rig,{W:person.rig.W||W,H:person.rig.H||H}):{W,H};
    return {key,img,rig};
  })();
  pr.catch(()=>assetCache.delete(key));
  if(assetCache.size>24) assetCache.delete(assetCache.keys().next().value);
  assetCache.set(key,pr); return pr;
}
