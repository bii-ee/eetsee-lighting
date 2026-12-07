import {defaults,valid,lampTypes,room,meter,outside,initialPoints} from './model.js';
export const modes=['natural','artificial','mixed','off'];
export const names=['Природне','Штучне','Суміщене','Вимкнено'];
export const skyNames={cloud:'Суцільна хмарність',clear:'Ясно, розсіяна тінь',dark:'Похмуро'};
export const initial={g:defaults,points:initialPoints(defaults).map(({x,y})=>({x,y})),point:0,open:true,lit:false,place:'inside',outsideIndex:0,showMap:false,mapLocked:false,showDimensions:false,cutaway:true,showCeiling:false};
const has=(o,k)=>Object.hasOwn(o,k),err=s=>{throw new RangeError(s)};
const bounds={b:[2,30],l:[2,20],H:[2,10],h:[0,3],drop:[0,3],nw:[1,12],ww:[.1,6],wh:[.1,5],sill:[0,3],nfix:[1,40],lamps:[1,8],watts:[1,1000],un:[100,300],u:[100,300],weakPower:[0,1],luxOutside:[50,150000],failed:[0,320],weak:[0,320]};
export const getMode=s=>s.open?(s.lit?2:0):(s.lit?1:3);
export function updateState(old,patch={}){
 const s={...old,...structuredClone(patch),g:{...old.g,...patch.g}};
 if(!Object.keys(patch).every(k=>has(initial,k)||['count','mode'].includes(k)))err('Невідомий параметр стенда.');
 const g=s.g;if(patch.g){
 for(const [k,[a,b]] of Object.entries(bounds))if(!Number.isFinite(g[k])||g[k]<a||g[k]>b)err('Перевірте значення '+k+'.');
 if(!['nw','nfix','lamps','failed','weak'].every(k=>Number.isInteger(g[k]))||!has(skyNames,g.sky)||!has(lampTypes,g.type)||!['clean','fair','dirty'].includes(g.glass)||!['clean','fair','dirty'].includes(g.dust)||!['single','double','split','triple'].includes(g.frame)||!Number.isFinite(g.ledLambda)||g.ledLambda<=0||!valid(g))err('Перевірте вікна, світильники, стан ламп і напругу.');
 }
 if(has(patch,'mode')){const i=modes.indexOf(patch.mode);if(i<0)err('Невідомий режим.');const open=[0,2].includes(i),lit=[1,2].includes(i);if((has(patch,'lit')&&s.lit!==lit)||(has(patch,'open')&&s.open!==open))err('Неузгоджені режим, штори та світильники.');s.open=open;s.lit=lit}
 delete s.mode;delete s.count;
 if(has(patch,'count')&&(!Number.isInteger(patch.count)||patch.count<2||patch.count>24||(patch.points&&patch.points.length!==patch.count)))err('Кількість точок: від 2 до 24.');
 if(!patch.points&&(has(patch,'count')||g.b!==old.g.b||g.l!==old.g.l)){
  const n=patch.count??old.points.length;s.points=Array.from({length:n},(_,i)=>({x:g.l-1,y:g.b*(i+1)/(n+1)}))
 }
 if(!Array.isArray(s.points)||s.points.length<2||s.points.length>24||s.points.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x-(g.l-1))>1e-7||p.y<0||p.y>g.b||(has(p,'z')&&(!Number.isFinite(p.z)||Math.abs(p.z-g.h)>1e-7)))||new Set(s.points.map(p=>p.y)).size!==s.points.length)err('Точки мають бути різними і лежати на контрольній лінії.');
 s.points=s.points.map(p=>({x:g.l-1,y:p.y}));if(!has(patch,'point'))s.point=Math.min(s.point,s.points.length-1);
 if(!Number.isInteger(s.point)||s.point<0||s.point>=s.points.length||!['inside','outside'].includes(s.place)||!Number.isInteger(s.outsideIndex)||s.outsideIndex<0||s.outsideIndex>6)err('Перевірте точку, положення приладу та номер відліку.');
 for(const k of ['open','lit','showMap','mapLocked','showDimensions','cutaway','showCeiling'])if(typeof s[k]!=='boolean')err('Некоректний стан перемикача.');
 if(s.mapLocked)s.showMap=false;return s;
}
export const exterior=g=>({x:-.75,y:g.b*.45,z:g.h});
export function reading(s){return s.place==='outside'?outside(s.g,s.outsideIndex):getMode(s)===3?null:meter(s.g,s.points[s.point],getMode(s))}
export const sensorAt=s=>s.place==='outside'?exterior(s.g):{...s.points[s.point],z:s.g.h};
