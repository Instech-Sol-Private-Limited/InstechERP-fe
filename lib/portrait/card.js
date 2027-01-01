// The printed card around the person: paper, window, landscape, frame, arms. Every stage is richer than the one before.
import { GOLD, GOLDD, GOLDL, INK, PAPER, brush, clip, contour, f, hatch, resetIds, sample, shape } from './ink';
import { figure } from './figure';
import { craftOf, motif } from './crafts';
import HEADS from './heads.json';
const W=720,H=1008;const X0=38,Y0=62,X1=682,Y1=984,CX=360;
const rnd=s=>{let a=s;return()=>{a=(a*16807)%2147483647;return a/2147483647}};
const mirrorX=g=>g+`<g transform="translate(720 0) scale(-1 1)">${g}</g>`;

// true guilloche: phase-shifted harmonics, as on banknotes
function rosette(cx,cy,R,n,k,amp,col,w=.8,op=1){let d='';for(let j=0;j<k;j++){const ph=j/k*2*Math.PI;for(let i=0;i<=360;i++){const t=i*Math.PI/180;const r=R*(1+amp*Math.cos(n*t+ph)+amp*.35*Math.cos(2*n*t-ph));d+=(i?'L':'M')+f(cx+r*Math.cos(t))+' '+f(cy+r*Math.sin(t))}d+='Z'}return`<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" opacity="${op}"/>`}
function braid(x0,y0,x1,y1,amp,waves,k,col,w=.8){const L=Math.hypot(x1-x0,y1-y0),ux=(x1-x0)/L,uy=(y1-y0)/L;let d='';for(let j=0;j<k;j++){const ph=j/k*2*Math.PI;for(let i=0;i<=L;i+=2){const t=i/L*waves*2*Math.PI,o=amp*Math.sin(t+ph)*(.62+.38*Math.cos(t/2));d+=(i?'L':'M')+f(x0+ux*i-uy*o)+' '+f(y0+uy*i+ux*o)}}return`<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}"/>`}
const rays=(cx,cy,n,r0,r1,col,off=0,duty=.5)=>{let d='';for(let i=0;i<n;i++){const a=(i+off)*2*Math.PI/n,b=Math.PI/n*duty;const P=(q,r)=>f(cx+Math.cos(q)*r)+' '+f(cy+Math.sin(q)*r);d+=`M${P(a-b,r0)}L${P(a-b,r1)}L${P(a+b,r1)}L${P(a+b,r0)}Z`}return`<path d="${d}" fill="${col}"/>`};
const skyLines=(x0,y0,x1,y1,col,g0,g1,w0,w1)=>{let o='',y=y1;while(y>y0){const t=(y1-y)/(y1-y0);o+=`<path d="M${x0} ${f(y)}H${x1}" stroke="${col}" stroke-width="${f(w0+(w1-w0)*t)}"/>`;y-=g0+(g1-g0)*t}return o};

// window outlines per stage: medallion -> arch -> temple arch
const arch=(l,r,t,b,k=1)=>{const w=(r-l)/2;return`M${l} ${b}L${l} ${t+w*k}C${l} ${t+w*k*.45} ${l+w*.45} ${t} ${(l+r)/2} ${t}C${r-w*.45} ${t} ${r} ${t+w*k*.45} ${r} ${t+w*k}L${r} ${b}Z`};
const BASE=838; // floor of the picture window
const WIN={1:arch(166,554,252,BASE),2:arch(156,564,236,BASE),3:arch(116,604,178,BASE),4:arch(84,636,146,BASE,.92),5:arch(132,588,150,BASE),6:arch(132,588,140,BASE),7:`M56 80L664 80L664 ${BASE}L56 ${BASE}Z`};

function palette(p,st){const c=p.c;return[0,
  {ground:PAPER,ink:INK,sky:'#FBF8F2',far:PAPER,near:c.pale,line:c.light,plate:PAPER,text:INK,sun:c.pale,frame:c.main},
  {ground:c.wash,ink:INK,sky:c.pale,far:c.light,near:c.main,line:c.light,plate:c.wash,text:INK,sun:PAPER,frame:c.main},
  {ground:c.pale,ink:INK,sky:PAPER,far:c.light,near:c.main,line:c.light,plate:c.pale,text:INK,sun:c.main,frame:c.main},
  {ground:c.main,ink:INK,sky:c.pale,far:c.light,near:c.deep,line:c.light,plate:c.main,text:PAPER,sun:PAPER,frame:PAPER},
  {ground:c.deep,ink:INK,sky:c.light,far:c.main,near:c.deep,line:c.pale,plate:c.deep,text:PAPER,sun:c.pale,frame:GOLD},
  {ground:'#E4CA8C',ink:INK,sky:PAPER,far:c.light,near:c.deep,line:c.light,plate:c.main,text:PAPER,sun:GOLD,frame:c.main},
  {ground:INK,ink:INK,sky:INK,far:c.deep,near:'#22252B',line:c.main,plate:INK,text:PAPER,sun:GOLD,frame:GOLD}][st]}

function scenery(p,st,q,part){const c=p.c;let o='';const sx=[0,CX+92,CX+96,CX+128,CX+150,CX,CX,CX][st];const horizon=[0,660,650,640,630,620,620,690][st];
  const sunY=[0,372,350,330,300,430,430,370][st],sunR=[0,54,64,84,92,150,190,280][st];
  o+=`<path d="M0 0H720V1008H0Z" fill="${q.sky}"/>`;
  if(st<=4)o+=skyLines(0,120,720,horizon,q.line,5.5,17,st===1?1.5:2,.4);
  const turns=(g)=>part==='sky'?'':g; // on a live card the page draws these rays, so that they can turn
  if(st===3)o+=turns(rays(sx,sunY,40,sunR+14,900,q.line,0,.18));
  if(st===5)o+=turns(rays(CX,sunY,36,sunR,900,c.pale,0,.5));
  if(st===6)o+=rays(CX,sunY,32,sunR,900,c.pale,0,1)+turns(rays(CX,sunY,32,sunR+40,900,c.light,.5,.3));
  if(st===7)o+=rays(CX,sunY,48,sunR,1000,c.deep,0,1)+turns(rays(CX,sunY,48,sunR+40,1000,c.main,.5,.14))+rays(CX,sunY,48,sunR+10,sunR+60,GOLD,.5,.2);
  o+=`<circle cx="${sx}" cy="${sunY}" r="${sunR}" fill="${q.sun}"${st>=5?` stroke="${INK}" stroke-width="3"`:st===1?` stroke="${c.main}" stroke-width="2"`:''}/>`;
  if(st>=5)o+=rosette(CX,sunY,sunR*.88,st===7?30:16,st===7?12:8,.085,st===5?c.main:st===7?INK:GOLDD,1)+(st>=6?rosette(CX,sunY,sunR*.62,st===7?18:12,8,.12,st===7?INK:GOLDD,.9):'');
  const sky=o;o='';
  // land
  const R=rnd(p.craft.length*977+p.craft.charCodeAt(0)*31);const G=st===7?'#0F1115':q.near;
  const ridge=(base,amp,n,sharp)=>{let d=`M0 1008L0 ${base}`;let x=0;const st0=720/n;for(let i=0;i<n;i++){const h=amp*(.55+.45*R())*(sharp?1:.6);if(sharp)d+=`L${f(x+st0*.5)} ${f(base-h)}L${f(x+st0)} ${f(base-h*.12)}`;else d+=`C${f(x+st0*.3)} ${f(base-h)} ${f(x+st0*.6)} ${f(base-h)} ${f(x+st0)} ${f(base)}`;x+=st0}return d+'L720 1008Z'};
  const shadeR=(d,col,ang)=>clip(d,hatch(0,horizon-200,720,900,6,2,col,ang));
  const ink=st===1?1.8:2.4;
  if(p.scene==='peaks'){const a=ridge(horizon+20,[0,40,90,150,190,200,210,190][st],3,1),b=ridge(horizon+60,[0,20,50,70,90,90,90,80][st],5,1);
    o+=shape(a,q.far,ink)+shadeR(a,q.near,58)+shape(b,G,ink)}
  else if(p.scene==='dunes'){const a=ridge(horizon+10,[0,40,70,110,130,140,150,130][st],2),b=ridge(horizon+70,[0,30,60,80,90,90,90,80][st],3);
    o+=shape(a,q.far,ink)+shadeR(a,q.near,-16)+shape(b,G,ink)}
  else if(p.scene==='city'){const a=ridge(horizon+14,[0,30,50,80,90,90,90,80][st],3);o+=shape(a,q.far,ink);let t='',x=18;while(x<700){const w=38+R()*40,h=(54+R()*110)*(st>=4?1.3:1),y=horizon+84,d=`M${f(x)} ${y}L${f(x)} ${f(y-h)}L${f(x+w)} ${f(y-h)}L${f(x+w)} ${y}Z`;t+=shape(d,G,2.2);for(let yy=y-h+12;yy<y-10;yy+=15)for(let xx=x+8;xx<x+w-9;xx+=13)if(R()>.3)t+=`<path d="M${f(xx)} ${f(yy)}h5v7h-5z" fill="${st===7?GOLD:q.far}"/>`;x+=w+R()*16-4}o+=t+shape(ridge(horizon+90,30,3),G,ink)}
  else if(p.scene==='sea'){o+=`<path d="M0 ${horizon}H720V1008H0Z" fill="${q.far}"/>`;let w='';for(let r=0;r<9;r++){const y=horizon+8+r*r*2.6+r*7,wl=26+r*9,a=2+r*1.5;let d=`M${-wl*(r%2)} ${y}`;for(let x=-wl*(r%2);x<740;x+=wl*2)d+=`Q${f(x+wl*.5)} ${f(y-a*2)} ${f(x+wl)} ${f(y)}Q${f(x+wl*1.5)} ${f(y+a*2)} ${f(x+wl*2)} ${f(y)}`;w+=`<path d="${d}" fill="none" stroke="${q.near}" stroke-width="${1.6+r*.5}"/>`}o+=w+(st>1?`<path d="M0 ${horizon}H720" stroke="${INK}" stroke-width="2.4"/>`:'')
     +shape(`M0 1008L0 ${horizon+110}C120 ${horizon+60} 200 ${horizon+150} 340 ${horizon+140}C480 ${horizon+130} 560 ${horizon+70} 720 ${horizon+120}L720 1008Z`,G,ink)}
  else{const a=ridge(horizon+20,[0,30,60,90,110,120,120,110][st],3);o+=shape(a,q.far,ink)+shadeR(a,q.near,24);let t='';const n=[0,0,5,9,12,14,16,16][st];for(let i=0;i<n;i++){const x=30+i*660/(n-1)+R()*18,h=(60+R()*70)*(st>=4?1.35:1),y=horizon+70+R()*20;t+=shape(`M${f(x)} ${f(y-h)}L${f(x+h*.2)} ${f(y)}L${f(x-h*.2)} ${f(y)}Z`,G,2)+brush(`M${f(x)} ${f(y-h*.8)}L${f(x)} ${f(y)}`,1.4,st===7?c.main:q.far)}o+=t+shape(ridge(horizon+80,40,3),G,ink)}
  return part==='sky'?sky:part==='land'?o:sky+o}

// ---- ornament ----
const leafAt=(x,y,r,l,w,c1,sw=1.8)=>`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(r)})"><path d="M0 0C${f(l*.25)} ${f(-w)} ${f(l*.75)} ${f(-w)} ${l} 0C${f(l*.75)} ${f(w)} ${f(l*.25)} ${f(w)} 0 0Z" fill="${c1}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/><path d="M${l*.1} 0L${l*.75} 0" stroke="${INK}" stroke-width="1"/></g>`;
function branch(d,n,l,w,c1,c2,stem=INK){const a=sample(d,2)[0];let o=brush(d,4,stem,.1,.4);for(let i=0;i<n;i++){const k=Math.round((i+.4)/n*(a.length-6));const r=Math.atan2(a[k+4][1]-a[k][1],a[k+4][0]-a[k][0])*180/Math.PI,s=1-i/n*.35;o+=leafAt(a[k][0],a[k][1],r-42,l*s,w*s,c1)+leafAt(a[k][0],a[k][1],r+42,l*s,w*s,c2)}const e=a[a.length-1],b=a[a.length-6];o+=leafAt(e[0],e[1],Math.atan2(e[1]-b[1],e[0]-b[0])*180/Math.PI,l*.7,w*.7,c1);return o}
const corner=(x,y,sx,sy,col,st)=>`<g transform="translate(${x} ${y}) scale(${sx} ${sy})" fill="none" stroke="${col}">`+(st===3?`<path d="M0 46C0 20 20 0 46 0M0 30C8 30 30 8 30 0" stroke-width="2.6"/><circle cx="9" cy="9" r="4" fill="${col}" stroke="none"/>`:`<path d="M0 78C2 40 40 2 78 0M0 56C18 56 56 18 56 0M14 14C34 14 44 30 36 40C30 46 20 40 26 32M14 14C14 34 30 44 40 36" stroke-width="2.8"/><circle cx="10" cy="10" r="4.5" fill="${col}" stroke="none"/><circle cx="66" cy="12" r="2.6" fill="${col}" stroke="none"/><circle cx="12" cy="66" r="2.6" fill="${col}" stroke="none"/>`)+'</g>';

function crest(p,st,x,y){const c=p.c;let o='';const g=st>=5?GOLD:st===4?PAPER:c.main;
  const r=[0,21,22,23,28,34,40,46][st];
  if(st>=6)o+=clip('M-200 -200L200 -200L200 6L-200 6Z',rays(0,0,st===7?28:24,r,r*(st===7?1.72:1.6),GOLD,.5,.42));
  if(st>=5)o+=`<g>${mirrorAt(branch(`M-4 ${r*1.25}C${-r*1.25} ${r*1.2} ${-r*1.9} ${r*.2} ${-r*1.5} ${-r*.9}`,st+1,r*.62,r*.2,GOLD,GOLDL))}</g>`;
  if(st===4)o+=`<circle r="${r+5}" fill="${c.deep}" stroke="${INK}" stroke-width="2.4"/>`;
  if(st>=5){o+=`<circle r="${r+5}" fill="${GOLD}" stroke="${INK}" stroke-width="2.8"/>`}
  o+=`<circle r="${r}" fill="${st>=5?c.main:st===4?c.main:PAPER}" stroke="${st<=3?c.main:INK}" stroke-width="2.6"/>`;
  if(st>=5)o+=rosette(0,0,r*.8,12,6,.1,c.light,.8);
  o+=motif(p.motif,r*.58,st<=3?c.main:st===4?PAPER:GOLDL,st>=5?1.6:0);
  return`<g transform="translate(${x} ${y})">${o}</g>`}
const mirrorAt=g=>g+`<g transform="scale(-1 1)">${g}</g>`;

function cardShape(st){const l=X0,r=X1,t=Y0,b=Y1;
  if(st<=2)return`M${l+26} ${t}L${r-26} ${t}C${r-10} ${t} ${r} ${t+10} ${r} ${t+26}L${r} ${b-26}C${r} ${b-10} ${r-10} ${b} ${r-26} ${b}L${l+26} ${b}C${l+10} ${b} ${l} ${b-10} ${l} ${b-26}L${l} ${t+26}C${l} ${t+10} ${l+10} ${t} ${l+26} ${t}Z`;
  const k=st<=4?26:34; // notched, ticket-cut corners
  return`M${l+k} ${t}L${r-k} ${t}C${r-k} ${t+k*.55} ${r-k*.55} ${t+k} ${r} ${t+k}L${r} ${b-k}C${r-k*.55} ${b-k} ${r-k} ${b-k*.55} ${r-k} ${b}L${l+k} ${b}C${l+k} ${b-k*.55} ${l+k*.55} ${b-k} ${l} ${b-k}L${l} ${t+k}C${l+k*.55} ${t+k} ${l+k} ${t+k*.55} ${l+k} ${t}Z`}
const inset=(st,i)=>{const s=(X1-X0-2*i)/(X1-X0),t=(Y1-Y0-2*i)/(Y1-Y0);return`translate(${f(CX-CX*s)} ${f((Y0+Y1)/2*(1-t))}) scale(${s.toFixed(4)} ${t.toFixed(4)})`};

function column(p,st,q){ // left pillar, mirrored later
  const c=p.c,x=62,w=58,top=st===6?250:270;let o='';
  o+=shape(`M${x} ${top}L${x+w} ${top}L${x+w} ${BASE}L${x} ${BASE}Z`,c.main,2.8);
  for(let i=0;i<5;i++)o+=`<path d="M${x+8+i*10.5} ${top+4}V${BASE-22}" stroke="${i<2?c.light:INK}" stroke-width="${i<2?2:1.4+i*.7}"/>`;
  o+=shape(`M${x-6} ${top-8}L${x+w+6} ${top-8}L${x+w} ${top+16}L${x} ${top+16}Z`,GOLD,2.6)+shape(`M${x-10} ${top-22}L${x+w+10} ${top-22}L${x+w+10} ${top-8}L${x-10} ${top-8}Z`,GOLDL,2.6)
    +shape(`M${x-6} ${BASE-26}L${x+w+6} ${BASE-26}L${x+w+6} ${BASE}L${x-6} ${BASE}Z`,GOLD,2.6);
  o+=`<g transform="translate(${x+w/2} ${top-46})"><circle r="19" fill="${c.deep}" stroke="${INK}" stroke-width="2.6"/><circle r="9" fill="${GOLDL}"/></g>`;
  if(st===6)o+=branch(`M${x+w/2} ${BASE-40}C${x-6} ${BASE-180} ${x+w+10} ${BASE-330} ${x+w/2} ${top+44}`,11,34,9,GOLD,GOLDL);
  return o}

function plate(p,st,q){const c=p.c;let o='';const y=BASE;
  if(st>=5){ // carved name plate
    const d=st===7?`M20 ${y+2}L110 ${y-12}L610 ${y-12}L700 ${y+2}L684 ${y+60}L700 ${y+118}L20 ${y+118}L36 ${y+60}Z`:`M58 ${y}L662 ${y}L662 ${y+112}L58 ${y+112}Z`;
    o+=shape(d,q.plate,3)+`<path d="${d}" fill="none" stroke="${GOLD}" stroke-width="2.4" transform="translate(360 ${y+56}) scale(.97 .88) translate(-360 ${-y-56})"/>`;
    if(st>=6)o+=mirrorX(`<g opacity=".95">${rosette(112,y+56,28,9,6,.16,st===7?GOLD:c.light,.9)}</g>`)}
  return o}

// What somebody works with, carried behind the shoulder: the emblem of the craft on a staff. It is richer at every stage.
function staff(p,st){const c=p.c;const[x,y,r,lean]=[0,[214,372,34,26],[210,352,38,26],[186,322,42,30],[168,300,42,26],[196,262,40,20],[196,232,40,20],[150,214,40,20]][st];
  const metal=st>=5?GOLD:st===4?GOLDL:st===3?c.deep:st===2?c.main:PAPER,rod=st>=5?GOLDD:st>=3?c.deep:st===2?c.main:PAPER;let o='';
  const w=st>=4?7:5.5,bx=x+lean;
  o+=shape(`M${x-w} ${y+r}L${x+w} ${y+r}L${bx+w} 1000L${bx-w} 1000Z`,rod,2.4)+brush(`M${x-w*.3} ${y+r+6}L${bx-w*.3} 990`,2,st>=3?GOLDL:c.light,.5,.6);
  if(st>=3){ // two ribbons tied under the ring
    const k=[0,0,0,1,1.15,1.25,1.35,1.4][st];for(const s of[-1,1])o+=shape(`M${x} ${y+r+12}C${x+s*26*k} ${y+r+22} ${x+s*16*k} ${y+r+62*k} ${x+s*38*k} ${y+r+92*k}L${f(x+s*24*k)} ${f(y+r+90*k)}L${f(x+s*18*k)} ${f(y+r+106*k)}C${x+s*2} ${y+r+70*k} ${x+s*12} ${y+r+36} ${x} ${y+r+12}Z`,s>0?c.main:st>=6?GOLD:c.light,2.2)}
  if(st>=5)o+=rays(x,y,16,r+6,r+(st===7?24:16),GOLD,.5,.34);
  if(st>=4)o+=mirrorAbout(x,branch(`M${x-4} ${y+r+12}C${x-r*1.1} ${y+r*1.1} ${x-r*1.5} ${y+r*.3} ${x-r*1.3} ${y-r*.5}`,4,r*.5,r*.17,metal,GOLDL));
  o+=`<circle cx="${x}" cy="${y}" r="${r+6}" fill="${metal}" stroke="${INK}" stroke-width="2.8"/><circle cx="${x}" cy="${y}" r="${r-3}" fill="${st===1?'#FBF8F2':st===2?PAPER:st>=5?c.deep:st===4?c.main:PAPER}" stroke="${INK}" stroke-width="2"/>`;
  o+=shape(`M${x-13} ${y+r+2}L${x+13} ${y+r+2}L${x+10} ${y+r+15}L${x-10} ${y+r+15}Z`,metal,2.2);
  return o+`<g transform="translate(${x} ${y})">${motif(p.motif,r*.6,st>=5?GOLDL:st===4?PAPER:st===1?INK:c.main)}</g>`}
const mirrorAbout=(x,g)=>g+`<g transform="translate(${2*x} 0) scale(-1 1)">${g}</g>`;
// The seal the level is written in.
const seal=(p,st)=>st>=5?`<g transform="translate(100 118)"><circle r="31" fill="${GOLD}" stroke="${INK}" stroke-width="2.6"/><circle r="25" fill="${GOLDL}" stroke="${GOLDD}" stroke-width="1.4"/></g>`
  :`<g transform="translate(100 118)"><circle r="29" fill="${st===4?p.c.deep:PAPER}" stroke="${st===4?PAPER:p.c.main}" stroke-width="2.6"/><circle r="24" fill="none" stroke="${st===4?p.c.light:p.c.light}" stroke-width="1.2"/></g>`;

// One mark for every step of the position, from trainee to leadership.
const pips=(p,st)=>{const n=(p.rank??1)+1,[a,b]=st>=5?[GOLD,INK]:st===4?[PAPER,p.c.deep]:[p.c.main,PAPER];let o='';for(let i=0;i<n;i++)o+=`<path d="M0 -8L7 0L0 8L-7 0Z" transform="translate(${638-i*17} 104)" fill="${a}" stroke="${st>=5?INK:b}" stroke-width="1.6"/>`;return o};

// part: nothing for the whole card, or one layer of a live card: sky, land, frame, person or top.
function card(p,st,part){resetIds();p.c.shadow=st===1?p.c.light:p.c.deep;const c=p.c,q=palette(p,st);let o='';const cs=cardShape(st);
  const out=(x)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${x}</svg>`;
  if(part==='back'){ // what is printed behind everybody of the same craft
    const g=st>=5?GOLD:c.light;
    return out(shape(cs,c.deep,0)+clip(cs,[150,200,250,300,350,400,450,500].map(r=>rosette(CX,410,r,36,8,.035,c.main,1,.42)).join(''))+`<path d="${cs}" fill="none" stroke="${g}" stroke-width="5" transform="${inset(st,11)}"/><path d="${cs}" fill="none" stroke="${g}" stroke-width="1.5" transform="${inset(st,20)}"/>`
      +`<circle cx="${CX}" cy="270" r="96" fill="${c.main}" stroke="${g}" stroke-width="6"/><circle cx="${CX}" cy="270" r="82" fill="none" stroke="${g}" stroke-width="1.6"/><g transform="translate(${CX} 270)">${motif(p.motif,52,st>=5?GOLDL:PAPER)}</g>`+mirrorX(branch(`M${CX-8} 392C${CX-90} 388 ${CX-140} 330 ${CX-134} 236`,6,32,9,g,st>=5?GOLDL:c.pale))+contour(cs,3,INK))}
  if(part==='sky'||part==='land')return out(scenery(p,st,q,part));
  o+=shape(cs,q.ground,0);
  // printed ground: security-paper pattern gets denser with rank
  let g='';if(st===1)g+=rosette(CX,470,300,24,4,.03,c.pale,1.2);if(st===2)g+=[250,300,350,400].map(r=>rosette(CX,470,r,30,5,.035,c.pale,1.3)).join('');
  if(st===3)g+=[250,300,350,400,450].map(r=>rosette(CX,480,r,36,6,.03,c.light,.9,.75)).join('');
  if(st===4)g+=[260,310,360,410,460,510].map(r=>rosette(CX,480,r,36,8,.035,c.light,.9,.55)).join('');
  if(st===5||st===6)g+=[300,350,400,450,500,550].map(r=>rosette(CX,460,r,40,9,.036,st===5?c.main:GOLDD,1,st===5?.8:.55)).join('');
  o+=clip(cs,g);
  // window
  const win=WIN[st];
  if(part==='frame')o=`<clipPath id="hole"><path clip-rule="evenodd" d="${cs}${win}"/></clipPath><g clip-path="url(#hole)">${o}</g>`;
  if(part==='person'||part==='top')o='';else{
  if(st===4)o+=`<path d="${win}" fill="none" stroke="${INK}" stroke-width="22"/><path d="${win}" fill="none" stroke="${PAPER}" stroke-width="16"/>`;
  if(st===5||st===6)o+=`<path d="${win}" fill="none" stroke="${INK}" stroke-width="26"/><path d="${win}" fill="none" stroke="${GOLD}" stroke-width="20"/><path d="${win}" fill="none" stroke="${INK}" stroke-width="7"/><path d="${win}" fill="none" stroke="${GOLDL}" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/>`;
  if(!part)o+=clip(win,scenery(p,st,q));
  if(st<7)o+=contour(win,st===1?3:3.6,INK);
  if(st===2)o+=`<path d="${arch(144,576,222,BASE)}" fill="none" stroke="${c.main}" stroke-width="2.4"/>`;
  if(st===3)o+=`<path d="${arch(102,618,162,BASE)}" fill="none" stroke="${c.main}" stroke-width="6"/>`;
  if(st===1)o+=`<path d="${arch(154,566,238,BASE)}" fill="none" stroke="${c.main}" stroke-width="1.4"/>`;
  if(st===5||st===6)o+=mirrorX(column(p,st,q));
  // frame lines
  const fr=(i,w,col)=>`<path d="${cs}" fill="none" stroke="${col}" stroke-width="${w}" transform="${inset(st,i)}"/>`;
  const fl=st===1?fr(13,1.8,c.main):st===2?fr(13,3,c.main):st===3?fr(12,4.5,c.main)+fr(20,1.4,c.main):st===4?fr(11,5,PAPER)+fr(20,1.5,PAPER):st===7?fr(9,7,GOLD)+fr(17,1.6,GOLD):fr(9,6,q.frame)+fr(17,1.6,q.frame);
  o+=fl;
  o+=contour(cs,3,INK)}
  if(part==='frame')return out(o);
  // the figure
  const S=[0,1.5,1.58,1.68,1.56,1.55,1.6,1.6][st],foot=[0,BASE+14,BASE+16,BASE+30,BASE+30,BASE+20,BASE+16,BASE+10][st];const cut=[0,190,190,250,318,365,378,380][st];
  const fig=`<g transform="translate(${CX} ${f(foot-cut*S)}) scale(${S})">${figure(p,st,{cutLine:false})}</g>`;
  if(part!=='top')o+=clip(`M-40 -40L760 -40L760 ${BASE}L-40 ${BASE}Z`,(st<7?staff(p,st):'')+fig);
  if(part==='person')return out(o);
  if(st<5)o+=`<path d="M${[0,130,112,98,60][st]} ${BASE}H${[0,590,608,622,660][st]}" stroke="${INK}" stroke-width="5"/>`;
  o+=plate(p,st,q);
  // crest climbs from a plain mark to a full achievement of arms
  o+=seal(p,st)+(st<7?pips(p,st):'')+(st<=3?'':st===4?crest(p,4,CX,BASE-6):st===7?crest(p,7,CX,BASE-60):crest(p,st,CX,BASE-(st===6?50:38)));
  return out(o)}

// Everything that decides how a card looks, without the words on it.
// art: what the person chose for themselves: a ready `look`, or the `face` read from their photo, with beard, glasses and so on.
export function cardSvg({ craft, rank, stage, art, part }) {
  const a = art || {}, face = a.face && a.bald ? { ...a.face, hair: [], back: [] } : a.face || null, ready = face ? null : HEADS[a.look];
  return card({
    ...craftOf(craft, rank), rank, face, look: ready ? a.look : null, scarf: face ? !!a.scarf : !!ready?.scarf,
    skin: a.skin, hairCol: a.hairCol, beard: a.beard, glasses: a.glasses, lashes: a.lashes, build: BUILD[a.build] || 1,
  }, stage, part);
}
const BUILD = { slim: 0.93, broad: 1.07 };
