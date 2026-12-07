import {world,clamp} from '../../../common/js/geometry-3d.js';
const ns='http://www.w3.org/2000/svg',fmt=v=>v.toLocaleString('uk-UA',{maximumFractionDigits:3}),subscripts=['₁','₂','₃','₄','₅'];
export function geometry(H,x,y){const OA=Math.hypot(x,y);return {H,x,y,OA,CA:Math.hypot(H,OA),alpha:Math.atan2(OA,H)*180/Math.PI}}
export function drawGuides(svg,renderer,state,camera){
 const view=renderer.view;if(!view)return;const {width:w,height:h}=view,groups=[],boxes=[];svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.replaceChildren();
 const make=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e};
 const layer=make('g',{'class':'lr2-guides'});svg.append(layer);const project=p=>renderer.project(p),inView=p=>p&&p[0]>3&&p[0]<w-3&&p[1]>3&&p[1]<h-3;
 const line=(a,b,kind='dimension')=>{if(a&&b)layer.append(make('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],'class':kind}))};
 const collide=(a,b)=>a.x<b.x+b.w+3&&a.x+a.w+3>b.x&&a.y<b.y+b.h+3&&a.y+a.h+3>b.y;
 const label=(p,text,dx=10,dy=-15,kind='')=>{if(!inView(p))return;const width=Math.min(w-16,text.length*7.0+14),height=22;
  const candidates=[[dx,dy],...[24,42,64,86,112].flatMap(r=>Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6)*r-width/2,Math.sin(i*Math.PI/6)*r-height/2]))];
  let best=null,score=Infinity;for(const[x,y]of candidates){const b={x:clamp(p[0]+x,6,w-width-6),y:clamp(p[1]+y,5,h-height-5),w:width,h:height};const penalty=boxes.filter(v=>collide(v,b)).length*10000+Math.hypot(b.x-p[0]-dx,b.y-p[1]-dy);if(penalty<score){score=penalty;best=b}}
  boxes.push(best);line(p,[clamp(p[0],best.x,best.x+best.w),clamp(p[1],best.y,best.y+best.h)],'leader');const g=make('g',{'class':'annotation '+kind});g.append(make('text',{x:best.x+7,y:best.y+15},text));layer.append(g);
 };
 const dot=(p,color)=>{if(inView(p))layer.append(make('circle',{cx:p[0],cy:p[1],r:3.4,'class':color}))};
 const C=project(world(0,0,state.H)),O=project(world(0,0)),A=project(world(state.x,state.y));
 // Розміщення підписів поза контурами приладів.
 for(const p of [C,A])if(p)boxes.push({x:p[0]-15,y:p[1]-10,w:30,h:20});
 if(state.showGuides){
  if(camera.mode!=='fixture'){
   const g=geometry(state.H,state.x,state.y),X=project(world(state.x,0));
   line(C,O,'optical');line(C,A,'ray');line(O,A,'distance');line(O,X,'coordinate');line(X,A,'coordinate');
   dot(C,'source-dot');dot(O,'origin-dot');label(C,'C',-24,-32);label(O,'O',-26,10);
   const middle=(a,b)=>a&&b?[(a[0]+b[0])/2,(a[1]+b[1])/2]:null;
   label(middle(C,O),'H = '+fmt(state.H)+' м',-118,-10);
   label(middle(C,A),'CA = '+fmt(g.CA)+' м',14,-10);
   if(g.OA>.012)label(middle(O,A),'OA',8,15);
   if(state.x>.012)label(middle(O,X),'x',10,25);
   if(state.y>.012)label(middle(X,A),'y',14,2);
   if(g.OA>1e-6){const r=Math.min(.50,state.H*.25),t=g.alpha*Math.PI/180,arc=Array.from({length:20},(_,i)=>{const a=t*i/19;return project(world(r*Math.sin(a)*state.x/g.OA,r*Math.sin(a)*state.y/g.OA,state.H-r*Math.cos(a)))});if(arc.every(Boolean))layer.append(make('polyline',{points:arc.map(p=>p.join(',')).join(' '),'class':'angle'}));label(arc.at(-1),'α = '+fmt(g.alpha)+'°',22,2,'angle-label')}
  }else{dot(C,'source-dot');label(C,'C',20,-30)}
 }
 if(camera.mode!=='fixture'){dot(A,'active-dot');label(A,state.activePoint?'A = A'+subscripts[state.points.findIndex(p=>p.id===state.activePoint)]:'A',12,-28,'active-label')}
 if(state.showPoints&&camera.mode!=='fixture')for(let i=0;i<state.points.length;i++){
  const p=state.points[i],q=project(world(p.x,p.y));dot(q,p.id===state.activePoint?'active-dot':'sample-dot');
  if(p.id!==state.activePoint)label(q,'A'+subscripts[i],10,-24,'sample-label');
 }
}
