const ns='http://www.w3.org/2000/svg';
const f=n=>n.toLocaleString('uk-UA',{maximumFractionDigits:3}),sub=n=>String(n).replace(/\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[d]);
export function overlay(svg,r,s,c){
 const v=r.view;if(!v)return;const {g}=s,{w,h}=v,top=c.view==='plan',sec=c.view==='section';svg.replaceChildren();svg.setAttribute('viewBox',`0 0 ${w} ${h}`);const boxes=[];const pr=p=>r.project(...p),el=(t,a,text)=>{const e=document.createElementNS(ns,t);for(const [k,val]of Object.entries(a))e.setAttribute(k,val);if(text)e.textContent=text;svg.append(e);return e};
 const ln=(a,b,cl='dim')=>{if(a&&b)el('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:cl})};
 const text=(p,t,dx=0,dy=0,cl='note',id)=>{if(!p||p[0]<-10||p[1]<-10||p[0]>w+10||p[1]>h+10)return;
 const ww=t.length*7.0+8,hh=17;let best,score=Infinity;
 for(const [sx,sy]of [[0,0],[8,13],[-9,-14],[0,20],[0,-25],[20,0],[-30,5],[10,32],[-18,-35]]){const x=Math.max(ww/2+2,Math.min(w-ww/2-2,p[0]+dx+sx)),y=Math.max(13,Math.min(h-5,p[1]+dy+sy)),B=[x-ww/2,y-13,x+ww/2,y+4],over=boxes.filter(b=>B[0]<b[2]&&B[2]>b[0]&&B[1]<b[3]&&B[3]>b[1]).length,k=over*200+Math.abs(sx)+Math.abs(sy);if(k<score){score=k;best={x,y,B}}}
 if(score>=200&&id!==undefined&&id!==s.point)return;boxes.push(best.B);
 const e=el('text',{x:best.x,y:best.y,class:cl,'text-anchor':'middle'},t);if(id!==undefined)e.dataset.point=id;
 };
 const dim=(a,b,t,dx=0,dy=-5)=>{const A=pr(a),B=pr(b);if(!A||!B)return;ln(A,B);const L=Math.hypot(B[0]-A[0],B[1]-A[1])||1,nx=-(B[1]-A[1])/L*3,ny=(B[0]-A[0])/L*3;
 for(const p of [A,B])ln([p[0]-nx,p[1]-ny],[p[0]+nx,p[1]+ny]);text([(A[0]+B[0])/2,(A[1]+B[1])/2],t,dx,dy)};
 const X=g.l-1;
 if(!sec){ln(pr([X,0,g.h]),pr([X,g.b,g.h]),'controlLine')}
 const order=[s.point,...s.points.map((_,i)=>i).filter(i=>i!==s.point)];
 for(const i of order){if(sec&&i!==s.point)continue;const p=s.points[i],q=pr([p.x,p.y,g.h]);if(!q)continue;const active=i===s.point&&s.place==='inside';const circle=el('circle',{cx:q[0],cy:q[1],r:active?6:3.9,class:active?'activePoint':'otherPoint'});circle.dataset.point=i;
 text(q,'A'+sub(i+1),s.points.length>8&&i%2?-17:17,i===s.point?-8:4,active?'sel':'pointText',i)}
 if(s.place==='outside'){const q=pr([-.75,g.b*.45,g.h]);text(q,'Зовнішній відлік',0,-11,'sel')}
 if(s.showDimensions){if(!sec){
  dim([0,-.36,0],[g.l,-.36,0],'l = '+f(g.l)+' м');
  dim([g.l+.34,0,0],[g.l+.34,g.b,0],'b = '+f(g.b)+' м',25,0);
  dim([X,g.b+.23,g.h],[g.l,g.b+.23,g.h],'1 м');
  if(top){const y=g.b*.5/g.nw;dim([-.25,y-g.ww/2,g.H],[-.25,y+g.ww/2,g.H],'b₀ = '+f(g.ww)+' м',-36)}
 }else{
  const y=g.b/2;
  // Розріз і опорні лінії задано в координатах приміщення.
  ln(pr([0,y,g.H]),pr([g.l,y,g.H]),'outline');ln(pr([0,y,g.h]),pr([g.l,y,g.h]),'controlLine');
  dim([-.93,y,0],[-.93,y,g.H],'H = '+f(g.H)+' м',-28);
  dim([-.24,y,0],[-.24,y,g.sill],'h₀ = '+f(g.sill)+' м',-29);
  dim([-.24,y,g.sill],[-.24,y,g.sill+g.wh],'H₀ = '+f(g.wh)+' м',-28);
  dim([g.l+.40,y,0],[g.l+.40,y,g.h],'h = '+f(g.h)+' м',27);
  dim([g.l+.40,y,g.h],[g.l+.40,y,g.H-g.drop],'hр = '+f(g.H-g.drop-g.h)+' м',32);
  dim([g.l+.40,y,g.H-g.drop],[g.l+.40,y,g.H],'hс = '+f(g.drop)+' м',29,-7);
  dim([0,y,-.26],[g.l,y,-.26],'l = '+f(g.l)+' м',0,16)
 }}
}
