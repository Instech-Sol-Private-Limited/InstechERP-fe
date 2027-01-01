// The brush and ink the cards are drawn with: paths become strokes that swell and taper, like an engraving.
export const INK = '#15171B', PAPER = '#F2EFE9', GOLD = '#CFA044', GOLDL = '#E8CB85', GOLDD = '#8E6720';
const num=/-?\d*\.?\d+/g;
export function sample(d,step=4){ // absolute M L C Q Z only -> list of polylines
  const subs=[];let cur=null,p=[0,0],st=[0,0];
  for(const m of d.matchAll(/([MLCQZ])([^MLCQZ]*)/g)){
    const n=(m[2].match(num)||[]).map(Number);
    if(m[1]=='M'){cur=[];subs.push(cur);p=[n[0],n[1]];st=p;cur.push(p);n.splice(0,2);for(let i=0;i<n.length;i+=2){line(p,[n[i],n[i+1]])}}
    else if(m[1]=='L')for(let i=0;i<n.length;i+=2)line(p,[n[i],n[i+1]]);
    else if(m[1]=='Z'){line(p,st);cur.closed=true}
    else if(m[1]=='C')for(let i=0;i<n.length;i+=6)curve(p,[n[i],n[i+1]],[n[i+2],n[i+3]],[n[i+4],n[i+5]]);
    else for(let i=0;i<n.length;i+=4){const q=[n[i],n[i+1]],e=[n[i+2],n[i+3]];curve(p,[p[0]+(q[0]-p[0])*2/3,p[1]+(q[1]-p[1])*2/3],[e[0]+(q[0]-e[0])*2/3,e[1]+(q[1]-e[1])*2/3],e)}
  }
  function line(a,b){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),k=Math.max(1,Math.ceil(L/step));for(let i=1;i<=k;i++)cur.push([a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k]);p=b}
  function curve(a,b,c,e){const L=Math.hypot(b[0]-a[0],b[1]-a[1])+Math.hypot(c[0]-b[0],c[1]-b[1])+Math.hypot(e[0]-c[0],e[1]-c[1]),k=Math.max(4,Math.ceil(L/step));
    for(let i=1;i<=k;i++){const t=i/k,u=1-t;cur.push([0,1].map(j=>u*u*u*a[j]+3*u*u*t*b[j]+3*u*t*t*c[j]+t*t*t*e[j]))}p=e}
  return subs}
export const f=n=>+n.toFixed(1);
const poly=a=>'M'+a.map(q=>f(q[0])+' '+f(q[1])).join('L')+'Z';
function norms(a){return a.map((_,i)=>{const u=a[Math.max(0,i-1)],v=a[Math.min(a.length-1,i+1)];const x=v[0]-u[0],y=v[1]-u[1],l=Math.hypot(x,y)||1;return[-y/l,x/l]})}
// tapered brush mark: w = max width, bias = where the belly sits (0..1)
export function brush(d,w=3,col=INK,bias=.45,min=.12){let o='';for(const a of sample(d)){const N=norms(a),n=a.length-1||1;const L=[],R=[];
  a.forEach((p,i)=>{let t=i/n;t=t<bias?t/bias:(1-t)/(1-bias);const h=w/2*(min+(1-min)*Math.sin(t*Math.PI/2)**.8);L.push([p[0]+N[i][0]*h,p[1]+N[i][1]*h]);R.push([p[0]-N[i][0]*h,p[1]-N[i][1]*h])});o+=poly(L.concat(R.reverse()))}
  return `<path d="${o}" fill="${col}"/>`}
// contour drawn with a broad nib held at an angle: thick and thin like the portraits
export function contour(d,w=2.6,col=INK,ang=2.3,k=.55){let o='';for(const a of sample(d)){for(let i=0;i<a.length-1;i++){}
  const N=norms(a);const L=[],R=[];a.forEach((p,i)=>{const h=w/2*(1-k+k*Math.abs(Math.cos(Math.atan2(N[i][1],N[i][0])-ang)));L.push([p[0]+N[i][0]*h,p[1]+N[i][1]*h]);R.push([p[0]-N[i][0]*h,p[1]-N[i][1]*h])});
  o+=poly(L)+poly(R)}
  // even-odd between both offsets, plus a hairline to seal corners
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f(w*(1-k*.8))}" stroke-linejoin="round" stroke-linecap="round"/>`+sample(d).map(a=>{const N=norms(a);const L=[],R=[];a.forEach((p,i)=>{const h=w/2*(1-k+k*Math.abs(Math.cos(Math.atan2(N[i][1],N[i][0])-ang)));L.push([p[0]+N[i][0]*h,p[1]+N[i][1]*h]);R.push([p[0]-N[i][0]*h,p[1]-N[i][1]*h])});return`<path d="${poly(L.concat(R.reverse()))}" fill="${col}"/>`}).join('')}
let uid=0;export const id=()=>'u'+(++uid);export const resetIds=()=>{uid=0};
export const shape=(d,fill,w=2.6)=>`<path d="${d}" fill="${fill}"/>`+(w?contour(d,w):'');
export const clip=(d,inner)=>{const i=id();return`<clipPath id="${i}"><path d="${d}"/></clipPath><g clip-path="url(#${i})">${inner}</g>`};
// engraver's shading: parallel lines that swell and fade
export function hatch(x0,y0,x1,y1,gap,w,col,ang=0,curve=0){let o='';const cx=(x0+x1)/2,cy=(y0+y1)/2,W=(x1-x0)/2,H=(y1-y0)/2;
  for(let y=-H;y<=H;y+=gap){o+=brush(`M${-W} ${y}Q0 ${y+curve} ${W} ${y}`,w,col,.5,0)}
  return`<g transform="translate(${f(cx)} ${f(cy)}) rotate(${ang})">${o}</g>`}
