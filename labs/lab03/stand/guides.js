import {world,clamp,scale,add,sub,unit,dot as dot3} from '../../../common/js/geometry-3d.js';
const ns='http://www.w3.org/2000/svg';
export function drawGuides(svg,renderer,state,camera){
 const view=renderer.view;if(!view)return;const {width:w,height:h}=view,boxes=[{x:8,y:6,w:camera.mode==='lamp'?170:128,h:24}];svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.replaceChildren();
 const make=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e};
 const layer=make('g',{'class':'lr3-guides'});svg.append(layer);const project=p=>renderer.project(p),inView=p=>p&&p[0]>3&&p[0]<w-3&&p[1]>3&&p[1]<h-3;
 const line=(a,b,kind='dimension')=>{if(a&&b)layer.append(make('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],'class':kind}))};
 const collide=(a,b)=>a.x<b.x+b.w+3&&a.x+a.w+3>b.x&&a.y<b.y+b.h+3&&a.y+a.h+3>b.y;
 const label=(p,text,dx=10,dy=-15,kind='')=>{if(!inView(p))return;const width=Math.min(w-16,text.length*8+14),height=22;
  const candidates=[[dx,dy],...[24,42,64,86,112].flatMap(r=>Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6)*r-width/2,Math.sin(i*Math.PI/6)*r-height/2]))];
  let best=null,score=Infinity;for(const[x,y]of candidates){const b={x:clamp(p[0]+x,6,w-width-6),y:clamp(p[1]+y,5,h-height-5),w:width,h:height};const penalty=boxes.filter(v=>collide(v,b)).length*10000+Math.hypot(b.x-p[0]-dx,b.y-p[1]-dy);if(penalty<score){score=penalty;best=b}}
  boxes.push(best);line(p,[clamp(p[0],best.x,best.x+best.w),clamp(p[1],best.y,best.y+best.h)],'leader');const g=make('g',{'class':'annotation '+kind});g.append(make('text',{x:best.x+7,y:best.y+15},text));layer.append(g);
 };
 const dot=(p,color)=>{if(inView(p))layer.append(make('circle',{cx:p[0],cy:p[1],r:3.4,'class':color}))};
 const {g,D,showGuides}=state,C=world(...state.center),P=world(-g.d,g.Y/2,g.h),A=world(state.x,state.y),T=D&&world(D.x,D.y),O=world(0,0),phi=g.phi*Math.PI/180;
 const segment=(a,b,k)=>line(project(a),project(b),k),lab=(p,t,dx,dy,k)=>label(project(p),t,dx,dy,k);
 const midpoint=(a,b)=>scale(add(a,b),.5);
 const arc=(origin,a,b,r,name,dx,dy)=>{
  const u=unit(a),v=unit(b),ang=Math.acos(clamp(dot3(u,v),-1,1));if(ang<.001)return;
  const perp=unit(sub(v,scale(u,dot3(u,v))));
  const pts=Array.from({length:25},(_,i)=>add(origin,scale(add(scale(u,Math.cos(ang*i/24)),scale(perp,Math.sin(ang*i/24))),r)));
  for(let i=1;i<pts.length;i++)segment(pts[i-1],pts[i],'angle');lab(pts[12],name,dx,dy,'angle-label')
 };
 if(showGuides&&camera.mode!=='top'){
  lab(C,'C',12,-30);lab(P,'P',-28,-20);dot(project(C),'source-dot');
  if(camera.mode!=='lamp'){
   const foot=world(-g.d,g.Y/2);segment(P,foot,'coordinate');lab(midpoint(P,foot),'h',-28,-8);
   const edge=world(0,g.Y/2);segment(edge,foot,'distance');lab(midpoint(edge,foot),'d',-10,9);
   lab(midpoint(P,C),'ℓ',-6,-29);const horizontal=add(P,[Math.min(.48,g.arm),0,0]);segment(P,horizontal,'coordinate');arc(P,[1,0,0],sub(C,P),Math.min(.32,g.arm*.7),'φ',0,9);
  }
 }
 if(camera.mode!=='lamp'){
 if(showGuides){
  const ex=world(g.X,0),ey=world(0,g.Y);
  segment(O,ex,'distance');segment(O,ey,'distance');lab(ex,camera.mode==='top'?'X · '+String(g.X).replace('.',',')+' м':'X',8,5);lab(ey,camera.mode==='top'?'Y · '+String(g.Y).replace('.',',')+' м':'Y',-35,-23);lab(O,'0',-21,6);
  if(camera.mode==='top'){
   for(let x=.5;x<g.X-.12;x+=.5)lab(world(x,0),String(x).replace('.',','),-12,3);
   for(let y=.5;y<g.Y-.12;y+=.5)lab(world(0,y),String(y).replace('.',','),-37,-11);
   segment(A,world(state.x,0),'coordinate');if(state.motion!=='fixedY')segment(A,world(0,state.y),'coordinate')}
 }
 dot(project(A),'active-dot');if(showGuides)lab(A,'Фотоелемент',10,-28,'active-label');
 if(T){dot(project(T),'source-dot');lab(T,'Д',10,8);
  if(showGuides&&camera.mode!=='top'){
   const r=Math.min(.43,state.center[2]*.17),up=[0,1,0],normal=[Math.sin(phi),-Math.cos(phi),0];
   segment(C,T,'ray');segment(T,add(T,scale(up,r*1.8)),'coordinate');segment(C,add(C,scale(normal,r*1.8)),'optical');
   arc(T,up,sub(C,T),r,'α',12,-8);arc(C,normal,sub(T,C),r,'β',12,6);
  }
  if(state.showTape&&camera.mode!=='top')lab(midpoint(C,T),'R '+state.dGeom.R.toFixed(2).replace('.',',')+' м',8,1);
 }
 }
}
