// Координати сцени в метрах: [x, висота, −y].
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const add=(a,b)=>a.map((v,i)=>v+b[i]);
export const sub=(a,b)=>a.map((v,i)=>v-b[i]);
export const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const unit=v=>{const d=Math.hypot(...v);return d?v.map(x=>x/d):[0,1,0]};
export const scale=(v,k)=>v.map(x=>x*k);
export function multiply(a,b){const m=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)m[c*4+r]+=a[k*4+r]*b[c*4+k];return m}
export const transform=(p=[0,0,0],s=[1,1,1])=>[s[0],0,0,0,0,s[1],0,0,0,0,s[2],0,...p,1];
export function look(eye,target,up=[0,1,0]){const z=unit(sub(eye,target)),x=unit(cross(up,z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]}
export function perspective(fov,aspect,near=.015,far=60){const f=1/Math.tan(fov/2);return [f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]}
export const world=(x,y,h=0)=>[x,h,-y];
export function beam(a,b,width,depth=width){const y=sub(b,a),length=Math.hypot(...y),n=unit(y),x=unit(cross(Math.abs(n[2])<.8?[0,0,1]:[1,0,0],n)),z=cross(x,n);return [...scale(x,width),0,...scale(n,length),0,...scale(z,depth),0,...scale(add(a,b),.5),1]}
function triangle(list,a,b,c,n){list.push(...a,...n,...b,...n,...c,...n)}
const faces=[[[1,0,0],[[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[.5,-.5,.5]]],[[-1,0,0],[[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-.5,-.5,-.5]]],[[0,1,0],[[-.5,.5,-.5],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5]]],[[0,-1,0],[[-.5,-.5,.5],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5]]],[[0,0,1],[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]]],[[0,0,-1],[[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]]]];
export function cube(){const a=[];for(const[n,v]of faces){triangle(a,v[0],v[1],v[2],n);triangle(a,v[0],v[2],v[3],n)}return a}
export function lathe(profile,segments=64,inside=false,faceted=false){const out=[];for(let j=1;j<profile.length;j++)for(let i=0;i<segments;i++){
 const [r0,y0]=profile[j-1],[r1,y1]=profile[j],a=i*2*Math.PI/segments,b=(i+1)*2*Math.PI/segments;
 const p=(r,y,t)=>[r*Math.cos(t),y,r*Math.sin(t)],n=t=>scale(unit([(y1-y0)*Math.cos(t),r0-r1,(y1-y0)*Math.sin(t)]),inside?-1:1);
 const aa=p(r0,y0,a),bb=p(r0,y0,b),cc=p(r1,y1,b),dd=p(r1,y1,a),mid=(a+b)/2;
 if(faceted){triangle(out,aa,bb,cc,n(mid));triangle(out,aa,cc,dd,n(mid))}
 else for(const [point,t] of [[aa,a],[bb,b],[cc,b],[aa,a],[cc,b],[dd,a]])out.push(...point,...n(t));
 }return out}
export function disc(radius,up=true,segments=64){const out=[],n=[0,up?1:-1,0];for(let i=0;i<segments;i++){const a=i*2*Math.PI/segments,b=(i+1)*2*Math.PI/segments;triangle(out,[0,0,0],[radius*Math.cos(a),0,radius*Math.sin(a)],[radius*Math.cos(b),0,radius*Math.sin(b)],n)}return out}
