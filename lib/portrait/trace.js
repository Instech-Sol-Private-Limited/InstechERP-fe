// Turns what was found in a photo into a small drawing plan: numbers only, no picture.
const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const SETS={oval:OVAL,
 eyeL:[33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7],eyeR:[362,398,384,385,386,387,388,466,263,249,390,373,374,380,381,382],
 iris:[468,473],browL:[70,63,105,66,107,55,65,52,53,46],browR:[300,293,334,296,336,285,295,282,283,276],
 nose:[168,6,197,195,5,4,1,2,98,327,64,294,129,358,48,278],
 lipOut:[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146],lipIn:[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95]};
// outline of a mask, by walking along the edges between filled and empty cells
function outlines(on,N){const at=(x,y)=>x>=0&&y>=0&&x<N&&y<N&&on[y*N+x];const next=new Map();const add=(a,b)=>{const k=a[0]*1000+a[1];(next.get(k)||next.set(k,[]).get(k)).push(b)};
 for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(at(x,y)){if(!at(x,y-1))add([x,y],[x+1,y]);if(!at(x+1,y))add([x+1,y],[x+1,y+1]);if(!at(x,y+1))add([x+1,y+1],[x,y+1]);if(!at(x-1,y))add([x,y+1],[x,y])}
 const out=[];for(const k of [...next.keys()])while(next.get(k)?.length){const o=[];let p=[Math.floor(k/1000),k%1000];for(;;){const l=next.get(p[0]*1000+p[1]);if(!l?.length)break;o.push(p);p=l.pop()}if(o.length>12)out.push(o)}return out}
const area=a=>{let s=0;a.forEach((p,i)=>{const q=a[(i+1)%a.length];s+=p[0]*q[1]-q[0]*p[1]});return s/2};
const smooth=(a,r,n=1)=>{for(let t=0;t<n;t++)a=a.map((_,i)=>{let x=0,y=0,c=0;for(let j=-r;j<=r;j++){const q=a[(i+j+a.length*9)%a.length];x+=q[0];y+=q[1];c++}return[x/c,y/c]});return a};
const thin=(a,step)=>{const o=[a[0]];let d=0;for(let i=1;i<a.length;i++){d+=Math.hypot(a[i][0]-a[i-1][0],a[i][1]-a[i-1][1]);if(d>=step){o.push(a[i]);d=0}}return o};
const mid=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]||0};
export function trace(f,mask,MW,px,N){ // f: points in the square picture of N, mask: hair 0..1 of MW, px: its pixels
 const H=Math.hypot(f[152][0]-f[10][0],f[152][1]-f[10][1]),O=f[168],u=p=>[(p[0]-O[0])/H,(p[1]-O[1])/H],r=p=>u(p).map(v=>Math.round(v*1000));
 const G=160,on=new Uint8Array(G*G);const q=MW/G;
 for(let y=0;y<G;y++)for(let x=0;x<G;x++){let s=0,c=0;for(let j=0;j<q;j+=2)for(let i=0;i<q;i+=2){s+=mask[((y*q+j)|0)*MW+((x*q+i)|0)];c++}on[y*G+x]=s/c>.5?1:0}
 // no hair inside the lower face: a mask or a beard is a choice, not hair
 const lo=[234,93,132,58,172,136,150,149,176,148,152,377,400,378,379,365,397,288,361,323,454].map(i=>f[i].map(v=>v*G/N));
 const inside=(x,y)=>{let c=false;for(let i=0,j=lo.length-1;i<lo.length;j=i++){const a=lo[i],b=lo[j];if((a[1]>y)!=(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
 for(let y=0;y<G;y++)for(let x=0;x<G;x++)if(on[y*G+x]&&inside(x+.5,y+.5))on[y*G+x]=0;
 // close the slits between hair and face, and round off hair that the edge of the photo cut
 const g=i=>f[i].map(v=>v*G/N),UH=H*G/N,mx=(g(234)[0]+g(454)[0])/2,my=g(168)[1];
 for(let y=0;y<G;y++){
  for(let x=0;x<G;x++){const dy=(y-my)/(UH*(y<my?.8:1.3)),dx=(x-mx)/(UH*.86);if(y<my?dx*dx+dy*dy>1:Math.abs(dx)>1)on[y*G+x]=0}}
 {const id=new Int32Array(G*G),n=[0];for(let i=0;i<G*G;i++)if(on[i]&&!id[i]){const k=n.length;let c=0;const q=[i];id[i]=k;while(q.length){const j=q.pop(),x=j%G;c++;for(const t of[x&&j-1,x<G-1&&j+1,j-G,j+G])if(t>=0&&t<G*G&&on[t]&&!id[t]){id[t]=k;q.push(t)}}n.push(c)}const m=Math.max(...n);for(let i=0;i<G*G;i++)if(on[i]&&n[id[i]]<m*.07)on[i]=0}
 const all=outlines(on,G),big=Math.max(0,...all.map(a=>Math.abs(area(a))));
 const hair=all.filter(a=>Math.abs(area(a))>Math.max(60,big*.06)).map(a=>thin(smooth(a,2,2),2.8).map(p=>r(p.map(v=>v*N/G))));
 const at=(p,R=5)=>{const l=[[],[],[]];for(let y=-R;y<=R;y+=2)for(let x=-R;x<=R;x+=2){const i=((Math.round(p[1]+y)*N)+Math.round(p[0]+x))*4;for(let k=0;k<3;k++)l[k].push(px[i+k]||0)}return l.map(mid)};
 const skinAt=[50,280,117,346,151,9].map(i=>at(f[i]));const skin=[0,1,2].map(k=>mid(skinAt.map(c=>c[k])));
 const hl=[[],[],[]];for(let y=0;y<MW;y+=6)for(let x=0;x<MW;x+=6)if(mask[y*MW+x]>.9){const i=((y*N/MW|0)*N+(x*N/MW|0))*4;for(let k=0;k<3;k++)hl[k].push(px[i+k])}
 const L=c=>.3*c[0]+.59*c[1]+.11*c[2];const chin=mid([199,175,208,428,170,395,211,431].map(i=>L(at(f[i],4)))),lip=mid([164,167,393].map(i=>L(at(f[i],3))));
 // long hair also shows behind the neck
 const bk=new Uint8Array(G*G),y0=my|0,ym=g(61)[1],mc=Math.round(g(152)[0]);for(const k of[-1,1]){const e=[];for(let y=y0;y<G;y++){let far=-1;for(let x=mc;x>=0&&x<G;x+=k)if(on[y*G+x]&&Math.abs(x-mc)>UH*.2)far=x;e[y]=far}
  if(e.filter((v,y)=>v>=0&&y>ym).length<UH*.12)continue;for(let y=y0;y<G;y++)if(e[y]>=0)for(let x=mc;x!=e[y];x+=k)bk[y*G+x]=1}
 const back=outlines(bk,G).filter(a=>Math.abs(area(a))>60).map(a=>thin(smooth(a,2,2),4.5).map(p=>r(p.map(v=>v*N/G))));
 const o={v:2,skin,back,hairCol:hl[0].length>30?hl.map(mid):null,hair,beard:chin/L(skin),lip:lip/L(skin)};
 for(const k in SETS)o[k]=SETS[k].map(i=>r(f[i]));return o}
