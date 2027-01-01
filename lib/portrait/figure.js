// The person on a card. Each of the seven stages adds to what they wear: colour, a sash, a cloak, a collar, a laurel, wings.
import { GOLD, GOLDD, GOLDL, INK, PAPER, brush, clip, contour, f, hatch, id, sample, shape } from './ink';
import { crownOf, drawFace, hex, mix, skinOf, hairOf } from './face';
import { motif } from './crafts';
import HEADS from './heads.json';

const K = 0.172; // units of a ready head -> units of the body
const SCALE = 0.088;

// Returns the head in units of the body: what lies under the scarf or laurel, and what goes on top.
function head(p, st) {
  const own = p.face;
  const backing = p.scarf ? `<g transform="scale(${K}) translate(-470 -850)"><path d="M548 130C420 110 270 170 226 330C200 480 220 640 210 800C400 860 640 860 768 800L768 330C740 200 660 140 548 130Z" fill="${p.c.deep}"/></g>` : '';
  const veil = p.scarf ? `<g transform="scale(${K}) translate(-470 -850)">${scarf(p, st)}${st >= 6 ? laurel(p, st) : ''}</g>` : '';
  if (own) {
    const d = drawFace(own, p), high = own.oval[18][1] - Math.min(...own.hair.flat().map((q) => q[1]), -400);
    const s = p.scarf ? 0.1 : Math.min(SCALE, 118 / high); // tall hair still fits on the card
    const chin = own.oval[18], mid = (own.oval[9][0] + own.oval[27][0]) / 2;
    const at = p.scarf ? [14 - mid * s, -14 - chin[1] * s] : [2 - (chin[0] * 0.5 + mid * 0.5) * s, -21 - chin[1] * s];
    const g = (x) => `<g transform="translate(${f(at[0])} ${f(at[1])}) scale(${s})">${x}</g>`;
    if (p.scarf) return backing + clip('M102 -108L102 -18L40 -12L-30 -18L-30 -108Z', g(d.under)) + veil;
    return g(d.under + d.hair + (st >= 6 ? wreath(crownOf(own), st) : ''));
  }
  const ready = HEADS[p.look] || HEADS.none, u = id();
  const skin = p.look ? hex(skinOf(p.skin || ready.skin)) : p.c.shadow, hc = p.look ? hairOf(p.hairCol || ready.hairCol) : null;
  const t = ready.svg.replaceAll('#aa0001', skin).replaceAll('#aa0002', hc ? hex(hc) : p.c.shadow).replaceAll('#aa0003', p.look ? hex(mix(skinOf(p.skin || ready.skin), [96, 40, 24], 0.3)) : p.c.shadow).replaceAll('#000000', INK)
    .replace(/id="([^"]*)"/g, `id="$1-${u}"`).replace(/href="#([^"]*)"/g, `href="#$1-${u}"`).replace(/url\(#([^)]*)\)/g, `url(#$1-${u})`);
  return `${backing}<g transform="scale(${K}) translate(-470 -850)">${t}${st >= 6 && !p.scarf ? laurel(p, st) : ''}</g>${veil}`;
}
const wreath = (arc, st) => leaves(arc, st === 7 ? 150 : 132, 32);

const scarfOf=(p,st)=>{const rgb=(h)=>[1,3,5].map((i)=>parseInt(h.slice(i,i+2),16)),a=rgb(p.c.main),b=rgb(p.c.light);return st<3?[p.c.light,hex(mix(b,a,.45))]:[hex(mix(a,b,st<5?.32:.45)),hex(mix(a,b,.06))]};
function scarf(p,st){const[col,dk]=scarfOf(p,st);
  const outer='M548 118C420 96 262 160 214 320C176 446 206 560 196 660C188 742 160 800 130 860C260 940 620 950 780 850C770 800 772 760 776 700C790 600 800 440 776 330C750 190 660 128 548 118Z';
  const open='M592 232C470 226 372 300 352 430C336 540 366 640 452 712C520 768 640 790 706 742C748 700 752 560 748 450C746 330 700 240 592 232Z';
  const d=outer+open;let s=`<path d="${d}" fill="${col}" fill-rule="evenodd"/>`;const i=id();
  s+=`<clipPath id="${i}"><path d="${d}" clip-rule="evenodd"/></clipPath><g clip-path="url(#${i})">
   <path d="M352 430C336 540 366 640 452 712C520 768 640 790 706 742L790 700L800 960L100 960L190 640C250 660 300 520 300 420C310 330 380 250 480 215L592 232C470 226 372 300 352 430Z" fill="${dk}" opacity=".55"/></g>`;
  s+=contour(outer,17)+contour(open,15);
  s+=brush('M560 150C420 150 300 230 282 380C268 500 300 610 250 760',13)+brush('M500 190C400 210 330 290 322 400',10)+brush('M236 470C250 580 236 680 190 790',10)+brush('M330 600C370 720 500 810 640 822',13)+brush('M300 700C370 800 480 860 600 868',11)+brush('M770 480C780 580 768 660 744 730',10)+brush('M640 160C700 190 740 240 754 320',10);
  return s}

// A laurel that follows the crown of the head.
function laurel(p, st) { return leaves(sample(p.scarf ? 'M236 470C262 330 400 236 560 226C650 222 730 250 776 330' : 'M236 420C262 300 380 236 520 232C630 230 700 250 752 310', 2)[0], st === 7 ? 122 : 106, 26); }
function leaves(arc, L, w) {
  const leaf=(x,y,r,l,w,c)=>`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(r)})"><path d="M0 0C${f(l*.25)} ${-w} ${f(l*.75)} ${f(-w*.9)} ${f(l)} 0C${f(l*.7)} ${f(w*.8)} ${f(l*.25)} ${f(w*.8)} 0 0Z" fill="${c}" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/><path d="M${f(l*.12)} 0L${f(l*.78)} 0" stroke="${INK}" stroke-width="5"/></g>`;
  let o='';const n=9,e=Math.max(1,Math.round(arc.length/22));
  for(let i=0;i<n;i++){const k=Math.round(i/(n-1)*(arc.length-1-e)),a=arc[k],b=arc[k+e],r=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;o+=leaf(a[0],a[1],r-38,L,w,GOLD)+leaf(a[0],a[1],r+24,L*.82,w*.85,GOLDL)}
  return o;
}

// ---------- body ----------
const X=(d,m)=>{let i=0;return d.replace(/-?\d*\.?\d+/g,n=>(i++%2?n:f(n*m)))}; // widen/narrow
const mir=d=>{let i=0;return d.replace(/-?\d*\.?\d+/g,n=>(i++%2?n:f(-n)))};

const CUT=[0,190,190,250,318,365,378,380];

export function figure(p,st,{cutLine=true}={}){
  const c=p.c,m=p.build||1,ak=st>=4;let back='',b='',front='';
  // colour arrives with the stages
  const coat=st===1?'#FBF8F2':st===2?c.pale:st===3?c.light:st===7?'#F7F3EA':st===6?c.deep:c.main;const coatD=st===1?c.pale:st===7?'#D6CCB6':st===6?c.dark:st===2?c.light:st===3?c.main:c.deep;
  const under=st===1?c.pale:st===7?c.main:c.second;
  const TORSO='M20 -10C50 0 78 12 92 26L86 98C80 130 66 160 64 190C64 214 78 232 86 262L102 385L0 385L0 24C14 24 24 10 20 -10Z';
  const ARM=ak?'M82 18C98 24 122 46 138 84C152 112 160 130 168 148C174 164 168 178 154 186L92 228L76 208L122 162C106 142 92 122 84 94Z':'M82 18C104 26 124 50 130 90C134 130 138 190 142 262L104 262C102 200 98 140 86 92Z';
  const hem=385;
  if(st>=7)back+=wings(p);
  if(st>=5){const w=st===5?176:st===6?214:206,l=st===5?20:36;const cape=`M-24 -14C-80 4 -118 24 -132 70C-150 170 ${-w+20} 270 ${-w} ${hem}C${-w*.5} ${hem+8} ${w*.5} ${hem+8} ${w} ${hem}C${w-20} 270 150 170 132 70C118 24 80 4 24 -14Z`;
    back+=shape(cape,st>=6?c.main:c.deep,3);let folds='';for(const s of[-1,1])for(let i=0;i<7;i++){const x=w-14-i*13;folds+=brush(`M${s*(124-i*3)} ${90+i*12}C${s*(150-i*2)} 190 ${s*(x-16)} 290 ${s*x} ${hem}`,i%2?2:3.4,i%2?(st>=6?c.deep:c.main):INK,.8)}
    if(st>=6)for(const s of[-1,1])folds+=brush(`M${s*132} 80C${s*152} 176 ${s*(w-30)} 276 ${s*(w-9)} ${hem}`,7,GOLD,.9,.5);
    back+=clip(cape,folds)}
  const T=(d,k)=>k>0?X(d,m):X(mir(d),m);
  const arm=k=>{const d=T(ARM,k);const sd=k<0?'M82 10C98 24 122 46 138 84C152 112 160 130 168 148C174 164 168 178 154 186L92 228L86 220L136 178C142 160 120 120 104 84C98 62 92 44 80 34Z':'M92 70C98 120 110 144 124 160L76 206L92 230L136 200L112 206L140 168C126 146 112 120 92 70Z';
    const sdn=k<0?'M82 10C104 26 124 50 130 90C134 130 138 190 142 262L124 262C122 190 118 110 90 40Z':'M90 60L100 262L114 262C112 200 106 130 90 60Z';
    const q=T(ak?sd:sdn,k);let o='';
    if(ak){ // cuff and wrist disappearing into the coat pocket
      o+=shape(T('M92 194L76 206L58 222L68 240L94 228Z',k),p.look||p.face?hex(skinOf(p.skin||p.face?.skin||HEADS[p.look].skin)):c.deep,2.4)}
    o+=`<path d="${d}" fill="${coat}"/>`+clip(d,`<path d="${q}" fill="${coatD}"/>`+(st>=1?clip(q,hatch(-190,0,190,270,4.4,1.3,INK,k<0?-28:-28)):''));
    o+=contour(d,3)+(ak?brush(T('M136 176C124 174 114 168 108 160',k),2.4,INK,.3)+brush(T('M158 132C146 142 134 146 122 144',k),2.2,INK,.2)+brush(T('M150 118C142 126 136 128 128 128',k),1.8,INK,.2)
      +shape(T('M94 226L76 206L83 200L102 220Z',k),st>=4?GOLD:under,2.2)
      :brush(T('M126 150C118 158 112 160 104 158',k),2.2,INK,.2)+brush(T('M128 168C120 174 114 176 108 175',k),1.8,INK,.2));
    return o};
  const tor=T(TORSO,-1)+T(TORSO,1);
  if(st<=2)b+=clip(X('M-120 60L120 60L140 262L-140 262Z',m),`<path d="${tor}" fill="none" stroke="${coatD}" stroke-width="44"/>`);
  if(ak)for(const k of(st===4?[1]:[-1,1]))b+=arm(k);
  b+=`<path d="${tor}" fill="${coat}"/>`;
  const shT=X('M-90 22L-86 98C-80 130 -66 160 -64 190C-64 214 -78 232 -86 262L-102 385L-62 385C-52 300 -34 230 -44 180C-52 140 -66 80 -90 22Z',m);
  b+=clip(tor,`<path d="${shT}" fill="${coatD}"/>`+(st>=1?clip(shT,hatch(-130,0,0,390,4.4,1.3,INK,-28)):''));
  const oc=TORSO.slice(0,TORSO.indexOf('L0 385'));
  b+=contour(T(oc,1),3)+contour(T(oc,-1),3);
  b+=outfit(p,st,{coat,coatD,under,m});
  if(!ak)for(const k of[-1,1])b+=arm(k);
  if(st===3)b+=sash(p,m);
  if(st===4)front+=mantle(p,m);
  if(st>=5)front+=capelet(p,st,m);
  const H=head(p,st);
  const y=CUT[st];
  const cut=st<=3&&cutLine?`M-190 -190L190 -190L190 ${y-64}C150 ${y-20} 80 ${y} 0 ${y}C-80 ${y} -150 ${y-20} -190 ${y-64}Z`:`M-400 -300L400 -300L400 ${y}L-400 ${y}Z`;
  let neck='';if(p.scarf)neck=drape(p,st);
  const jaw=p.scarf?'M-150 -260L150 -260L150 8L-150 8Z':p.face?'M-150 -260L150 -260L150 -36L46 -20C24 -8 -20 -8 -44 -20L-150 -36Z':HEADS[p.look]?.beard?'M-150 -260L150 -260L150 -10L-150 -10Z':'M-150 -260L150 -260L150 -34L34 -22C20 -10 0 -13 -14 -17C-30 -22 -36 -34 -40 -52L-150 -40Z';
  const inner=st>=4?back+H+b+front:H+b;let g=clip(cut,inner);
  // bust cut gets its own ink edge, like a medal portrait
  if(st<=3&&cutLine){const e=clip(st<=2?X('M-137 0L137 0L142 262L-142 262Z',m):tor+T(ARM,1)+T(ARM,-1),brush(`M190 ${y-64}C150 ${y-20} 80 ${y} 0 ${y}C-80 ${y} -150 ${y-20} -190 ${y-64}`,9,INK,.5,.5));g+=e}
  return g+clip(jaw,H)+neck}

function outfit(p,st,{coat,coatD,under,m}){const c=p.c;let o='';
  const lap=(d,fill)=>shape(X(d,m),fill,2.6)+shape(X(mir(d),m),st===1?fill:fill,2.6);
  const gold=st>=4?GOLD:st===1?PAPER:c.second;
  const btn=(x,y,r=4.2)=>`<circle cx="${f(x*m)}" cy="${y}" r="${r}" fill="${gold}" stroke="${INK}" stroke-width="1.7"/>`;
  if(p.outfit==='hoodie'){
    const d=st===1?PAPER:st>=4?c.deep:coatD;
    o+=shape(X('M-30 -8C-26 14 26 14 30 -8L34 22C20 40 -20 40 -34 22Z',m),under)
      +lap('M30 -16C54 -6 70 10 76 30C60 62 34 74 0 78C8 60 30 40 30 -16Z',d)+brush(X('M0 78C2 180 2 300 0 388',m),2.6)
      +[-1,1].map(k=>brush(X(`M${k*20} 64C${k*24} 92 ${k*20} 112 ${k*22} 136`,m),4.2,st>=4?GOLD:INK,.6,.5)).join('')
      +shape(X('M-58 262L-34 214L34 214L58 262L58 330L-58 330Z',m),d)+brush(X('M-52 260L-32 220',m),2)+brush(X('M52 260L32 220',m),2);
  }else if(p.outfit==='blazer'){
    o+=shape(X('M-30 -8C-26 22 26 22 30 -8L46 20L0 182L-46 20Z',m),under);
    if(st>=2)o+=contour(X('M-30 2C-20 40 20 40 30 2',m),st>=4?3.4:2,st>=4?GOLDD:INK)+(st>=3?`<circle cy="${38}" r="6.5" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>`:'');
    o+=lap('M30 -12C44 4 56 24 62 46L48 54L64 66C54 110 30 150 0 184C8 120 26 60 30 -12Z',st===1?PAPER:coat);
    o+=brush(X('M0 182C0 240 10 320 24 388',m),3)+btn(0,196)+(st>=4?btn(3,222):'');
  }else if(p.outfit==='band'){
    o+=shape(X('M-34 -10C-34 6 -22 18 0 22C22 18 34 6 34 -10L40 6C34 26 18 36 0 40C-18 36 -34 26 -40 6Z',m),st===1?c.pale:st>=4?c.deep:coatD);
    o+=shape(X('M0 38C22 36 34 28 40 10C50 40 56 90 54 150C52 230 56 320 60 388L4 388L-46 200C-52 140 -48 70 -40 10C-30 30 -14 38 0 38Z',m),coat)+brush(X('M40 12C52 60 56 120 52 200',m),3.4);
    if(st>=4)o+=contour(X('M40 14C50 44 56 92 54 150C52 230 56 320 60 388',m),3.2,GOLDD);
    for(const y of[72,110,148,186])o+=btn(36,y,5)+btn(-30,y,5);
  }else if(p.outfit==='suit'){
    o+=shape(X('M-32 -10L0 24L32 -10L44 20L0 194L-44 20Z',m),st===1?'#FBF9F4':under);
    o+=shape(X('M-7 22L7 22L9 34L16 130L0 152L-16 130L-9 34Z',m),st===1?c.main:c.deep)+brush(X('M-9 35L9 35',m),2.4)+shape(X('M-32 -12C-30 4 -14 20 0 24L-22 46L-42 12Z',m),'#FBF9F4')+shape(X('M32 -12C30 4 14 20 0 24L22 46L42 12Z',m),'#FBF9F4');
    if(st>=3)o+=shape(X('M-40 58L0 116L40 58L0 194Z',m),c.second)+btn(0,140,3)+btn(0,158,3);
    o+=lap('M36 -10C48 6 58 22 66 40L50 50L68 60C58 112 34 156 0 196C10 130 34 70 36 -10Z',st===1?PAPER:coat);
    o+=brush(X('M0 194C0 240 10 320 24 388',m),3)+btn(0,206);
  }else{
    o+=shape(X('M-30 -8L30 -8C44 60 36 200 40 388L-40 388C-36 200 -44 60 -30 -8Z',m),under);
    if(st>=3)for(const x of[-18,0,18])o+=brush(X(`M${x} 90C${x*1.1} 190 ${x*1.2} 290 ${x*1.3} 388`,m),2);
    o+=lap('M34 -8C52 30 50 90 40 160C32 240 40 320 46 388L30 388C22 300 22 200 26 140C32 80 34 40 34 -8Z',st===1?PAPER:st>=4?c.deep:coatD);
    if(st>=4)for(const s of[-1,1])for(let y=70;y<380;y+=22)o+=`<path d="M${f(s*(y<170?41-(y-70)*.09:y<250?29.5:29.5+(y-250)*.05)*m)} ${y}l5 7l-5 7l-5 -7z" fill="${GOLD}"/>`;
    if(st>=4)o+=shape(X('M-38 196L38 196L38 214L-38 214Z',m),GOLD);
  }return o}

function sash(p,m){const d=X('M-104 24L-70 8C-20 70 60 160 122 214L118 256C40 190 -50 100 -104 24Z',m);return shape(d,p.c.deep)+brush(X('M-94 24C-40 100 46 184 118 244',m),2.4,GOLD,.5,.6)+brush(X('M-78 14C-26 78 52 162 120 224',m),2.4,GOLD,.5,.6)}

function clasp(p,x,y,r){return`<g transform="translate(${x} ${y})"><circle r="${r}" fill="${GOLD}" stroke="${INK}" stroke-width="2.6"/><circle r="${r*.62}" fill="${p.c.main}" stroke="${INK}" stroke-width="1.8"/>${motif(p.motif,r*.42,GOLDL)}</g>`}

function mantle(p,m){const c=p.c;const d=X('M38 2C10 26 -18 14 -30 -14C-70 -4 -116 14 -134 60C-160 150 -178 230 -190 330C-140 350 -100 330 -66 322C-56 230 -30 130 48 42C56 28 48 10 38 2Z',m);
  let o=shape(d,c.deep,3.2),k='';for(let i=0;i<8;i++){const t=i/7;k+=brush(X(`M${36-t*30} ${22-t*26}C${-20-t*50} ${70-t*40} ${-70-t*50} ${170-t*40} ${-84-t*92} ${334}`,m),i%2?2.2:4,i%2?c.main:INK,.45)}
  o+=clip(d,k)+contour(X('M44 44C-34 130 -60 230 -74 322',m),4.6,GOLD);return o+clasp(p,f(40*m),18,13)}

function capelet(p,st,m){const c=p.c;let o='';const rows=st===5?1:st===6?2:3;
  for(const s of[-1,1]){const T=d=>s>0?X(d,m):X(mir(d),m);
    // layered petals round the shoulders
    for(let r=rows-1;r>=0;r--){const n=6;for(let i=0;i<n;i++){const t=i/(n-1);const a=T(petal(t,r,rows));o+=shape(a,r===0?c.main:r===1?c.light:GOLD,2.4)}}
    const base=T(`M22 -20C44 -12 84 2 112 24C122 34 126 44 126 54C104 40 72 38 48 48C40 30 28 10 22 -20Z`);
    o+=shape(base,st===5?c.deep:st===6?c.main:c.deep,3)+contour(T('M22 -20C28 10 40 30 48 48'),4,GOLD)+contour(T('M48 48C72 38 104 40 126 54'),4,GOLD);
    o+=clip(base,hatch(-130*(s<0?1:0),-20,130*(s>0?1:0),60,5,s<0?1.8:0,INK,-20))}
  if(p.scarf)return o; // her brooch sits on the scarf instead
  o+=brush(X('M-50 46C-26 68 26 68 50 46',m),4.6,INK,.5,.7)+brush(X('M-50 46C-26 68 26 68 50 46',m),2.4,GOLD,.5,.7)+clasp(p,f(-50*m),44,9.5)+clasp(p,f(50*m),44,9.5);
  if(st>=6)o+=clasp(p,0,64,st===7?17:13);
  return o}
function petal(t,r,rows){const x=54+t*66,y=44-Math.sin(t*2.4)*10+t*14;const a=(1.45-t*1.05),L=26+r*19,w=9;const dx=Math.cos(a),dy=Math.sin(a),px=-dy,py=dx;const P=(l,q)=>f(x+dx*l+px*q)+' '+f(y+dy*l+py*q);
  return`M${P(-6,-w)}C${P(L*.6,-w*1.3)} ${P(L*.9,-w*.6)} ${P(L,0)}C${P(L*.9,w*.6)} ${P(L*.6,w*1.3)} ${P(-6,w)}Z`}

function drape(p,st){const[col,dk]=scarfOf(p,st);
  const d='M-52 -20C-66 0 -78 30 -66 56C-38 82 20 74 46 44C60 28 62 4 53 -16C30 4 -22 4 -52 -20Z';
  return shape(d,col,3)+clip(d,`<path d="M-80 6C-62 46 -20 54 64 20L60 90L-90 90Z" fill="${dk}" opacity=".6"/>`+brush('M-60 -6C-34 20 20 22 57 -2',3.2,INK,.4)+brush('M-68 16C-36 42 16 38 56 10',3.2,INK,.4)+brush('M-70 38C-38 62 14 54 50 24',2.8,INK,.4)+brush('M-40 2C-14 14 10 14 30 6',1.8)+(st>=5?contour(d,7,GOLD):''))+(st>=5?contour(d,3)+clasp(p,38,42,st===5?10:st===6?13:16):'')}

function wings(p){const c=p.c;let o='';
  // feathers fan out to one clean ellipse, like a heraldic wing
  const RX=222,RY=162,CY=6;
  const reach=(x,y,a)=>{const dx=Math.cos(a)/RX,dy=Math.sin(a)/RY,ex=x/RX,ey=(y-CY)/RY;const A=dx*dx+dy*dy,B=ex*dx+ey*dy,C=ex*ex+ey*ey-1;return(-B+Math.sqrt(Math.max(0,B*B-A*C)))/A};
  for(const s of[-1,1]){let w='';const F=(x,y,a,L,W,fill,vein=1)=>{const dx=Math.cos(a),dy=Math.sin(a),px=-dy,py=dx;const P=(l,q)=>f(s*(x+dx*l+px*q))+' '+f(y+dy*l+py*q);
      const d=`M${P(0,-W*.4)}C${P(L*.4,-W*.95)} ${P(L*.88,-W*1.1)} ${P(L,0)}C${P(L*.96,W*.7)} ${P(L*.5,W*.9)} ${P(0,W*.4)}Z`;
      return shape(d,fill,2.4)+brush(`M${P(L*.1,0)}L${P(L*.93,0)}`,1.7,INK)+(vein?[.62,.7,.78,.86].map(t=>brush(`M${P(L*(t-.05),0)}L${P(L*t,W*.66)}`,1.1,INK)).join(''):'')};
    const arm=sample('M44 74C58 20 80 -26 116 -56',1)[0];const at=t=>arm[Math.round(t*(arm.length-1))];
    const N=12,ang=t=>1.5-t*2.4;
    for(let i=0;i<N;i++){const t=i/(N-1),q=at(t),a=ang(t);w+=F(q[0],q[1],a,reach(q[0],q[1],a),21,i%2?c.second:PAPER)}
    for(let i=0;i<10;i++){const t=(i+.5)/10,q=at(t),a=ang(t);w+=F(q[0],q[1],a,reach(q[0],q[1],a)*.66,18,i%2?c.light:c.pale)}
    for(let i=0;i<10;i++){const t=(i+.2)/10,q=at(t),a=ang(t);w+=F(q[0],q[1],a,reach(q[0],q[1],a)*.38,15,c.main,0)}
    for(let i=11;i>=0;i--){const t=i/11,q=at(t),a=ang(t);w+=F(q[0]-5*Math.cos(a),q[1]-5*Math.sin(a),a,30-t*6,11,i%2?GOLD:GOLDL,0)}
    o+=w}return o}

