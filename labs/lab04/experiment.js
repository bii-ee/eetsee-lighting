import {external,meter,outside} from './room/model.js';
export const MODES=['natural','artificial','mixed'];
export const storageKey=id=>`lighting:lab04:experiment:v1:variant:${id}`;
// Умовна денна серія: один відлік кожні дві хвилини.
export const measurementTime=i=>`11:${String(i*2).padStart(2,'0')}`;
export const ACTIVE_KEY='lighting:lab04:experiment:v1:active';
export const fresh=v=>({id:v.id,ext:Array(7).fill(null),rows:v.points.map(()=>[null,null,null]),place:'outside',point:0,mode:'natural',outsideIndex:0});
export function extStats(data){return external(data.ext.filter(Boolean))}
export const complete=data=>extStats(data).ok&&data.rows.every(r=>r.every(Number.isFinite));
export function restore(v,storage){const d=fresh(v);try{const x=JSON.parse(storage.getItem(storageKey(v.id)));if(x?.id!==v.id)return d;
 if(Array.isArray(x.ext)&&x.ext.length===7)d.ext=x.ext.map((r,i)=>r&&r.raw===outside(v.g,i)&&/^\d{2}:\d{2}$/.test(r.time)?{raw:r.raw,time:measurementTime(i)}:null);
 if(Array.isArray(x.rows)&&x.rows.length===v.points.length){
  d.rows=x.rows.map((r,i)=>[0,1,2].map(m=>r?.[m]===meter(v.g,v.points[i],m)?r[m]:null));
  if(x.rows.some((r,i)=>Number.isFinite(r?.[2])&&d.rows[i][2]===null)){
   d.mixedNeedsRepeat=true;
   try{const backup=storageKey(v.id)+':before-mixed-update';if(!storage.getItem(backup))storage.setItem(backup,JSON.stringify(x))}catch{}
  }else d.mixedNeedsRepeat=Boolean(x.mixedNeedsRepeat)&&!d.rows.every(r=>Number.isFinite(r[2]));
 }
 if(['outside','inside'].includes(x.place))d.place=x.place;if([...MODES,'off'].includes(x.mode))d.mode=x.mode;if(Number.isInteger(x.point)&&x.point>=0&&x.point<v.points.length)d.point=x.point;if(Number.isInteger(x.outsideIndex)&&x.outsideIndex>=0&&x.outsideIndex<7)d.outsideIndex=x.outsideIndex;
 }catch{}return d}
export function nextMissing(d,mode,start=0){const n=d.rows.length;for(let i=0;i<n;i++){let p=(start+i)%n;if(d.rows[p][mode]===null)return p}return -1}
