import {smoothBand,makeSpline} from './interpolation.js';
export const rad=x=>x*Math.PI/180;
export const defaults={X:1,Y:1,h:2.4,d:1.3,arm:.8,phi:18,bulb:.0285,E1:135,E2:180};
export function center(g){return [g.arm*Math.cos(rad(g.phi))-g.d,g.Y/2,g.h+g.arm*Math.sin(rad(g.phi))]}
export function geometry(g,x,y){const [cx,cy,Z]=center(g),dx=x-cx,dy=y-cy,R=Math.hypot(dx,dy,Z),ca=Z/R,cb=(dx*Math.sin(rad(g.phi))+Z*Math.cos(rad(g.phi)))/R;
 return {cx,cy,Z,dx,dy,horiz:Math.hypot(dx,dy),R,ca,cb,alpha:Math.acos(Math.min(1,ca))*180/Math.PI,beta:Math.acos(Math.min(1,cb))*180/Math.PI}}
// Ідеалізований осесиметричний світлорозподіл униз, без паспортної фотометрії РКУ.
// Світлорозподіл задано відносно вертикалі; кут β до нормалі лампи використовують для розрахунку яскравості.
export const MODEL_ID='cosine3-v1';
export const I0=1950, exponent=3;
export function illuminance(g,x,y){const v=geometry(g,x,y),ca=Math.max(0,v.ca);
 return I0*ca**(exponent+1)/v.R**2;}
export function meter(g,x,y){return Math.round(illuminance(g,x,y)*10)/10;}
export function atD(g,p,E){if(!p)return null;const a=geometry(g,p.x,p.y),I=E*a.R*a.R/a.ca;return {...a,I,L:a.cb>0?I/(g.bulb*a.cb):null}}
export function band(c1,c2,length){const sort=c=>[...c].sort((a,b)=>a.y-b.y);
 const a=sort(c1),b=sort(c2);if([a,b].some(c=>c.length<3||c[0].y>1e-6||length-c.at(-1).y>1e-6||c.some((p,i)=>i&&Math.abs(p.y-c[i-1].y)<1e-8)))return null;
 const us=[...new Set([...a,...b].map(p=>p.y))].sort((x,y)=>x-y);
 function at(c,u){for(let i=1;i<c.length;i++){let l=c[i-1],h=c[i];if(u<=h.y+1e-10)return l.x+(h.x-l.x)*(u-l.y)/(h.y-l.y)}}
 const ds=us.map(u=>at(a,u)-at(b,u));if(Math.min(...ds)*Math.max(...ds)<0||ds.some(v=>Math.abs(v)<1e-8))return null;
 return us.slice(1).reduce((t,u,i)=>t+(u-us[i])*(Math.abs(ds[i])+Math.abs(ds[i+1]))/2,0)}
export function pointD(cs,D){if(!D)return null;const set=cs[D.level]||[],hit=set.find(p=>Math.abs(p.y-D.y)<1e-8);if(hit)return hit;const sp=makeSpline(set);return sp&&D.y>=sp.p[0].y&&D.y<=sp.p.at(-1).y?{x:sp.at(D.y),y:D.y,interpolated:true}:null}
export function result(st){const {g,cs,D}=st,p=pointD(cs,D),v=p?atD(g,p,g[D.level?'E2':'E1']):null,S=smoothBand(...cs,g.Y),flux=S===null?null:(g.E1+g.E2)*S/2;return {p,v,S,flux,omega:flux!==null&&v?flux/v.I:null}}
