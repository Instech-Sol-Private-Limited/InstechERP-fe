// Draws a person's face in the same pen as the rest of the card, from the numbers read out of their photo.
import { INK, brush, clip, contour, f } from './ink';
export const hex=c=>'#'+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
export const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),L=c=>.3*c[0]+.59*c[1]+.11*c[2];
// real skin tones, light to dark: the photo picks the place on this scale, so bad light can't turn anyone green
const SKIN=[[246,214,190],[239,195,160],[226,172,130],[208,148,105],[178,118,80],[140,86,58],[104,62,43]];
export function skinOf(c){const l=L(c)*.94,s=SKIN.map(L);if(l>=s[0])return SKIN[0];for(let i=1;i<7;i++)if(l>=s[i])return mix(SKIN[i],SKIN[i-1],(l-s[i])/(s[i-1]-s[i]));return SKIN[6]}
export function hairOf(c){if(!c)return[30,24,21];const l=L(c),warm=c[0]-c[2];if(l<78)return[30,25,23];if(warm<22)return l<110?[62,60,60]:[168,166,161];return mix([74,48,32],[206,160,92],Math.min(1,Math.max(0,(l-78)/90)))}
// smooth closed or open line through points
export function spline(a,closed=true,k=.5){const n=a.length,g=i=>closed?a[(i+n)%n]:a[Math.max(0,Math.min(n-1,i))];let d=`M${f(a[0][0])} ${f(a[0][1])}`;for(let i=0;i<(closed?n:n-1);i++){const p=g(i-1),q=g(i),r=g(i+1),s=g(i+2);d+=`C${f(q[0]+(r[0]-p[0])*k/3)} ${f(q[1]+(r[1]-p[1])*k/3)} ${f(r[0]-(s[0]-q[0])*k/3)} ${f(r[1]-(s[1]-q[1])*k/3)} ${f(r[0])} ${f(r[1])}`}return d+(closed?'Z':'')}
const avg=a=>a.reduce((s,p)=>[s[0]+p[0]/a.length,s[1]+p[1]/a.length],[0,0]);
const grow=(a,x,y=x,c=avg(a))=>a.map(p=>[c[0]+(p[0]-c[0])*x,c[1]+(p[1]-c[1])*y]);
// The line a laurel follows: just inside the top of the hair, or of the head.
export function crownOf(F){const C=[0,-60],pts=[...F.hair.flat(),...F.oval],o=[];for(let a=-2.75;a<-.38;a+=.05){let hi=0;for(const p of pts){let d=Math.abs(Math.atan2(p[1]-C[1],p[0]-C[0])-a);d=Math.min(d,2*Math.PI-d);if(d<.1)hi=Math.max(hi,Math.hypot(p[0]-C[0],p[1]-C[1]))}if(hi)o.push([C[0]+Math.cos(a)*hi*.84,C[1]+Math.sin(a)*hi*.84])}return o.map((_,i)=>avg(o.slice(Math.max(0,i-3),i+4)))}
export function drawFace(F,o={}){
  const skinC=skinOf(o.skin||F.skin),skin=hex(skinC),shade=hex(mix(skinC,[96,40,24],.3)),hc=hairOf(o.hairCol||F.hairCol),hair=hex(hc),dark=L(hc)<50,strand=dark?hex(mix(hc,[150,140,135],.42)):hex(mix(hc,[20,10,8],.55));
  const lipC=hex(mix(skinC,[158,52,48],.42));const W=9;let s='';
  const ov=F.oval.map(p=>[...p]);
  // where the hair begins, seen from between the eyes
  const C=[0,-60],hp=F.hair.flat();const ray=(t)=>{let lo=1e9,hi=0;for(const p of hp){const a=Math.atan2(p[1]-C[1],p[0]-C[0]);let d=Math.abs(a-t);d=Math.min(d,2*Math.PI-d);if(d<.1){const r=Math.hypot(p[0]-C[0],p[1]-C[1]);lo=Math.min(lo,r);hi=Math.max(hi,r)}}return[lo,hi]};
  const top=ov.map((p,i)=>{if(p[1]>-120)return p;const t=Math.atan2(p[1]-C[1],p[0]-C[0]),r=Math.hypot(p[0]-C[0],p[1]-C[1]),[lo,hi]=ray(t);const up=Math.min(1,(-120-p[1])/150);const to=hi&&!o.scarf?Math.max(r,(lo+hi)/2):r*(1+.3*up);return[C[0]+Math.cos(t)*to,C[1]+Math.sin(t)*to]});
  const face=spline(smoothTop(top));
  const l=ov[27],r=ov[9],yaw=(Math.abs(r[0])-Math.abs(l[0]))/(r[0]-l[0]); // + looks to the left of the picture
  const hairAt=(x,y)=>F.hair.some(a=>{let c=false;for(let i=0,j=a.length-1;i<a.length;j=i++){const p=a[i],q=a[j];if((p[1]>y)!=(q[1]>y)&&x<(q[0]-p[0])*(y-p[1])/(q[1]-p[1])+p[0])c=!c}return c});
  if(!o.scarf&&o.hair!==false&&F.back?.length){const d=F.back.map(a=>spline(a)).join('');s+=`<path d="${d}" fill="${hex(mix(hc,[8,6,6],.3))}"/>`+contour(d,15)}
  // neck
  const jl=ov[23],jr=ov[13],nx=(jl[0]+jr[0])/2,nw=(jr[0]-jl[0])*.42;
  s+=`<path d="M${nx-nw} 380L${nx-nw} 860C${nx-nw-30} 980 ${nx-nw-130} 1020 ${nx-nw-190} 1080L${nx+nw+190} 1080C${nx+nw+130} 1020 ${nx+nw+30} 980 ${nx+nw} 860L${nx+nw} 380Z" fill="${skin}"/>`
   +clip(`M${nx-nw} 380L${nx-nw} 1080L${nx+nw} 1080L${nx+nw} 380Z`,`<path d="${spline(ov.map(p=>[p[0]+40,p[1]+130]))}" fill="${shade}"/>`)
   +brush(`M${nx-nw} 480L${nx-nw} 860C${nx-nw-30} 980 ${nx-nw-130} 1020 ${nx-nw-190} 1080`,15,INK,.5,.6)+brush(`M${nx+nw} 480L${nx+nw} 860C${nx+nw+30} 980 ${nx+nw+130} 1020 ${nx+nw+190} 1080`,15,INK,.5,.6);
  // ears
  if(!o.scarf)for(const k of[-1,1]){const e=k<0?l:r;if(k*yaw>.16)continue;if(hairAt(e[0]+k*45,90)||hairAt(e[0]+k*45,180))continue;const x=e[0]-k*12,d=`M${x} 0C${x+k*50} -70 ${x+k*110} -40 ${x+k*96} 60C${x+k*88} 140 ${x+k*60} 250 ${x} 230Z`;
    s+=`<path d="${d}" fill="${skin}"/>`+contour(d,15)+brush(`M${x+k*22} 20C${x+k*70} 0 ${x+k*74} 70 ${x+k*34} 130`,11)}
  s+=`<path d="${face}" fill="${skin}"/>`;
  // one soft shadow down the side away from the light
  const sh=smoothTop(top).map(p=>[p[0]-95,p[1]-26]);
  s+=clip(face,`<path d="${face}${spline(sh)}" fill="${shade}" fill-rule="evenodd" opacity=".62"/>`);
  if(o.beard){const b=o.beard,low=[9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27].map(i=>ov[i]);const lo=F.lipOut,ml=lo[0],mr=lo[10],by=F.nose[6][1]+38,m=avg(lo);
    const inn=[[l[0]*.93,30],[l[0]*.8,250],[ml[0]-70,by+70],[ml[0]-20,by+12],[m[0]-40,by-6],[m[0]+40,by-6],[mr[0]+20,by+12],[mr[0]+70,by+70],[r[0]*.8,250],[r[0]*.93,30]];
    const out=b==='full'?low.map(p=>[p[0]*1.03,p[1]+(p[1]>450?46:0)]):low;const d=spline([...out,...inn]);const lips=spline(grow(lo,1.06,1.3));
    if(b==='stubble')s+=clip(face,`<path d="${d}" fill="${hair}" opacity=".26"/>`);
    else if(b==='moustache'){const mo=spline([[ml[0]-26,ml[1]-4],[m[0]-70,by+8],[m[0],by+20],[m[0]+70,by+8],[mr[0]+26,mr[1]-4],[m[0]+50,lo[5][1]-4],[m[0],lo[5][1]-2],[m[0]-50,lo[5][1]-4]]);s+=`<path d="${mo}" fill="${hair}"/>`}
    else s+=`<path d="${d}${lips}" fill="${hair}" fill-rule="evenodd"/>`}
  if(o.beard!=='full')s+=contour(face,16,INK,2.3,.5);
  // brows
  for(const k of['browL','browR']){const b=F[k],up=b.slice(0,5),dn=b.slice(5);s+=`<path d="${spline(grow([...up,...dn],1.04,1.12),true,.55)}" fill="${hex(mix(hc,[20,14,12],.45))}"/>`}
  // eyes, a little larger than life so they still read on a small card
  [['eyeL',0],['eyeR',1]].forEach(([k,i])=>{const e=F[k],c=avg(e),g=grow(e,1.2,1.34,c),d=spline(g,true,.6),ir=[c[0]+(F.iris[i][0]-c[0])*1.1,c[1]+(F.iris[i][1]-c[1])],w=g[8][0]-g[0][0],h=Math.max(...g.map(p=>p[1]))-Math.min(...g.map(p=>p[1]));const R=Math.max(w*.235,h*.46);
    s+=`<path d="${d}" fill="#FBF7F0"/>`+clip(d,`<circle cx="${f(ir[0])}" cy="${f(ir[1])}" r="${f(R)}" fill="${INK}"/><circle cx="${f(ir[0]+R*.34)}" cy="${f(ir[1]-R*.36)}" r="${f(R*.26)}" fill="#fff"/>`);
    const out=i?1:-1,a=g.slice(0,9);if(!i)a[0]=[a[0][0]-14,a[0][1]-2];else a[8]=[a[8][0]+14,a[8][1]-2];
    s+=brush(spline(a,false),o.lashes?30:22,INK,i?.62:.38,.35)+brush(spline([g[i?12:10],g[13-(i?0:0)],g[i?10:14]].sort((p,q)=>p[0]-q[0]),false),8,INK,.5,.1)
      +brush(spline(a.slice(1,8).map(p=>[p[0],p[1]-26]),false),7,INK,.5,.1);
    if(o.lashes){const q=i?a[8]:a[0];s+=brush(`M${q[0]-out*26} ${q[1]-8}Q${q[0]+out*10} ${q[1]-12} ${q[0]+out*26} ${q[1]-34}`,15,INK,.3,.1)}});
  // nose: one side, the tip and the wings
  const n=F.nose,side=yaw>0?-1:1,wl=n[12],wr=n[13],tip=n[7];
  {const q=side<0?wl:wr,z=side<0?wr:wl,c=[(wl[0]+wr[0])/2,(wl[1]+wr[1])/2],sm=p=>[c[0]+(p[0]-c[0])*.86,c[1]+(p[1]-c[1])*.86],wing=sm(q),oth=sm(z),y0=n[2][1],len=wing[1]-y0;
    s+=brush(`M${f(n[1][0]+side*40)} ${f(y0-len*.1)}C${f(n[1][0]+side*30)} ${f(y0+len*.3)} ${f(n[3][0]+side*38)} ${f(y0+len*.5)} ${f(wing[0]-side*8)} ${f(wing[1]-34)}`,8,INK,.8,.05)
    +brush(`M${f(wing[0]-side*2)} ${f(wing[1]-36)}C${f(wing[0]+side*16)} ${f(wing[1]-8)} ${f(wing[0]+side*8)} ${f(wing[1]+20)} ${f(wing[0]-side*14)} ${f(wing[1]+14)}C${f(wing[0]-side*26)} ${f(wing[1]+10)} ${f(tip[0]+side*18)} ${f(tip[1]+16)} ${f(tip[0]-side*12)} ${f(tip[1]+10)}`,12,INK,.35,.12)
    +brush(`M${f(oth[0]+side*2)} ${f(oth[1]-16)}C${f(oth[0]-side*8)} ${f(oth[1]+4)} ${f(oth[0]+side*2)} ${f(oth[1]+14)} ${f(oth[0]+side*14)} ${f(oth[1]+10)}`,8,INK,.4,.1)}
  // mouth
  const lo=F.lipOut,li=F.lipIn,open=li[15][1]-li[5][1];
  s+=`<path d="${spline(lo,true,.5)}" fill="${lipC}"/>`;
  if(open>28){const d=spline(li,true,.5);s+=`<path d="${d}" fill="#FFFDF8"/>`+contour(d,9)}
  else s+=brush(spline([lo[0],...li.slice(1,10).map((p,i)=>[p[0],(p[1]+li[20-1-i][1])/2]),lo[10]],false),16,INK,.5,.35);
  s+=brush(`M${f(lo[16][0]+10)} ${f(lo[15][1]+20)}Q${f(lo[15][0])} ${f(lo[15][1]+34)} ${f(lo[14][0]-10)} ${f(lo[15][1]+20)}`,8,INK,.5,.1);
  for(const[k,c]of[[-1,lo[0]],[1,lo[10]]])s+=brush(`M${f(c[0]+k*4)} ${f(c[1]-14)}Q${f(c[0]+k*20)} ${f(c[1])} ${f(c[0]+k*8)} ${f(c[1]+14)}`,9,INK,.5,.1);
  if(o.glasses)s+=glasses(F,l,r,o.glasses);
  // hair goes on last, so it falls over the forehead as in the photo
  let H='';if(!o.scarf&&o.hair!==false&&F.hair.length){const d=F.hair.map(a=>spline(a)).join('');
    H=`<path d="${d}" fill="${hair}" fill-rule="evenodd"/>`;let st='';
    for(const t0 of[.3,.52,.74]){const seg=[];for(let a=-Math.PI*1.32;a<Math.PI*.32;a+=.09){const[lo,hi]=ray(a);const ok=hi-lo>90&&lo<1e8;if(ok)seg.push([C[0]+Math.cos(a)*(lo+(hi-lo)*t0),C[1]+Math.sin(a)*(lo+(hi-lo)*t0)]);if((!ok||a+.09>=Math.PI*.32)&&seg.length>3){const q=seg.splice(0);const sm=q.map((p,i)=>avg(q.slice(Math.max(0,i-2),i+3)));st+=brush(spline(sm,false),11,strand,.5,.1)}else if(!ok)seg.length=0}}
    H+=clip(d,st)+F.hair.map(a=>contour(spline(a),15,INK)).join('')}
  return{under:s,hair:H}}
function smoothTop(a){return a.map((p,i)=>{if(p[1]>-120)return p;const n=a.length,q=[a[(i+n-1)%n],p,a[(i+1)%n]];return avg(q)})}
function glasses(F,l,r,kind){let s='';const cs=[F.eyeL,F.eyeR].map(e=>{const c=avg(e);const w=Math.abs(e[8][0]-e[0][0]);return[c[0],c[1]+12,w]});
  for(const[x,y,w]of cs){const a=w*.86,b=kind==='round'?w*.8:w*.62,k=kind==='round'?.5523:.8;const d=`M${x-a} ${y}C${x-a} ${y-b*k} ${x-a*k} ${y-b} ${x} ${y-b}C${x+a*k} ${y-b} ${x+a} ${y-b*k} ${x+a} ${y}C${x+a} ${y+b*k} ${x+a*k} ${y+b} ${x} ${y+b}C${x-a*k} ${y+b} ${x-a} ${y+b*k} ${x-a} ${y}Z`;
    s+=`<path d="${d}" fill="#fff" fill-opacity=".16" stroke="${INK}" stroke-width="17"/>`}
  const[a,b]=cs;return s+`<path d="M${a[0]+a[2]*.86} ${a[1]-14}Q${(a[0]+b[0])/2} ${a[1]-44} ${b[0]-b[2]*.86} ${b[1]-14}M${a[0]-a[2]*.86} ${a[1]-14}L${l[0]} ${-6}M${b[0]+b[2]*.86} ${b[1]-14}L${r[0]} ${-6}" fill="none" stroke="${INK}" stroke-width="16"/>`}
