// Кубічна інтерполяція Ерміта зі збереженням форми за y. Вузли відповідають записаним точкам.
export function makeSpline(raw) {
 const p=[...raw].sort((a,b)=>a.y-b.y),n=p.length;
 if(n<2||p.some((q,i)=>i&&q.y-p[i-1].y<1e-8))return null;
 const h=p.slice(1).map((q,i)=>q.y-p[i].y),d=h.map((u,i)=>(p[i+1].x-p[i].x)/u);
 const slopes=p.map((_,i)=>{if(i===0)return d[0];if(i===n-1)return d[n-2];
  if(d[i-1]*d[i]<=0)return 0;
  const a=2*h[i]+h[i-1],b=h[i]+2*h[i-1];return (a+b)/(a/d[i-1]+b/d[i])});
 function at(y,der=false){let i=p.findIndex((q,j)=>j>0&&q.y>=y-1e-12)-1;if(i<0)i=n-2;
  const t=(y-p[i].y)/h[i],a=slopes[i]*h[i],b=slopes[i+1]*h[i],u=p[i].x,v=p[i+1].x;
  const B=3*(v-u)-2*a-b,A=2*(u-v)+a+b;
  return der?(3*A*t*t+2*B*t+a)/h[i]:((A*t+B)*t+a)*t+u}
 return {p,at};
}
export function curvePoints(raw){const sp=makeSpline(raw);if(!sp)return raw.map(q=>[q.x,q.y]);
 let v=[[sp.p[0].x,sp.p[0].y]];for(let i=1;i<sp.p.length;i++)for(let k=1;k<=16;k++){let y=sp.p[i-1].y+(sp.p[i].y-sp.p[i-1].y)*k/16;v.push([sp.at(y),y])}return v}
export function smoothBand(c1,c2,length){
 const seq=[makeSpline(c1),makeSpline(c2)];if(seq.some(s=>!s||s.p.length<3||Math.abs(s.p[0].y)>1e-7||Math.abs(s.p.at(-1).y-length)>1e-7))return null;
 const ys=[...new Set(seq.flatMap(s=>s.p.map(p=>p.y)))].sort((a,b)=>a-b),f=(u,der=false)=>seq[0].at(u,der)-seq[1].at(u,der);
 const direction=Math.sign(f(0));if(!direction)return null;let S=0;
 for(let i=1;i<ys.length;i++){const l=ys[i-1],r=ys[i],mid=(l+r)/2,D=r-l;
  const p=f(l,true),q=f(mid,true),z=f(r,true),A=2*(z+p-2*q),B=z-p-A;
  const checks=[l,r],roots=[];if(Math.abs(A)<1e-12){if(Math.abs(B)>1e-12)roots.push(-p/B)}else if(B*B-4*A*p>=0){let d=Math.sqrt(B*B-4*A*p);roots.push((-B-d)/(2*A),(-B+d)/(2*A))}
  for(const t of roots)if(t>0&&t<1)checks.push(l+D*t);
  if(checks.some(t=>f(t)*direction<=1e-8))return null;
  S+=D*(f(l)+4*f(mid)+f(r))/6;
 }return Math.abs(S)
}
