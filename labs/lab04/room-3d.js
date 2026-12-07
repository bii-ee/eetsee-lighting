import {initial,updateState,getMode,modes,sensorAt,reading} from './room/state.js';
import {fixturePos,meter} from './room/model.js';
import {Renderer,defaultCamera} from './room/render.js';
import {architecture} from './room/architecture.js';
import {field} from './room/field.js';
import {overlay} from './room/overlay.js';
import {clamp} from '../../common/js/geometry-3d.js';
export function createLR4Stand(host,options={}){
 const {onChange=()=>{},onError=()=>{},...params}=options;let s=updateState(initial,params),cam={...defaultCamera(),...(s.place==='outside'?{yaw:-.88}:{})},rend,scene,light,raf=0,lost=false,dead=false;
 const ctrl=new AbortController(),listen=(e,t,fn,opts={})=>e.addEventListener(t,fn,{...opts,signal:ctrl.signal});
 const view=document.createElement('div');view.className='room4scene';
 const canvas=document.createElement('canvas');canvas.tabIndex=0;canvas.setAttribute('aria-label','Аудиторія. Перетягніть для обертання. Стрілки змінюють ракурс, плюс і мінус змінюють масштаб.');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('room4guides');svg.setAttribute('aria-hidden','true');
 const failure=document.createElement('p');failure.className='room4error';failure.hidden=true;view.append(canvas,svg,failure);host.append(view);
 const snapshot=()=>({...structuredClone(s),mode:modes[getMode(s)],activePoint:{...s.points[s.point],z:s.g.h},sensor:sensorAt(s),raw:reading(s),fieldMax:light?.max??null,mapVisible:s.showMap&&!s.mapLocked&&getMode(s)!==3,available:!!rend&&!lost,stats:{...scene?.stats}});
 const emit=()=>{const detail=snapshot();host.dispatchEvent(new CustomEvent('lr4change',{detail}));onChange(detail)};
 function frame(){raf=0;if(rend&&!lost&&!dead){rend.draw(s,cam);overlay(svg,rend,s,cam)}}
 function schedule(){if(!raf&&!dead&&!lost)raf=requestAnimationFrame(frame)}
 function rebuild(t,f){if(f){light=field(s.g);rend?.setField(light)}if(t){scene=architecture(s);rend?.upload(scene.groups,s.g)}schedule()}
 function init(){try{rend=new Renderer(canvas);lost=false;failure.hidden=true;rebuild(true,true)}catch(e){rend=null;failure.textContent='Сцену не вдалося відкрити. Перевірте підтримку WebGL у браузері.';failure.hidden=false;onError(e)}}
 function setParameters(p){if(dead)throw Error('Стенд від’єднано.');const n=updateState(s,p),f=JSON.stringify(s.g)!==JSON.stringify(n.g),t=f||['points','point','count','place','mode','open','lit'].some(k=>k in p);const moved=s.place!==n.place;s=n;if(moved&&cam.view==='orbit'){cam={...defaultCamera(),yaw:n.place==='outside'?-.88:defaultCamera().yaw};cameraEvent()}rebuild(t,f);emit();return snapshot()}
 const cameraEvent=()=>{host.dispatchEvent(new CustomEvent('lr4camera',{detail:{...cam}}));schedule()};
 function setView(v){if(!['orbit','plan','section'].includes(v))throw Error('Невідомий ракурс.');cam={...defaultCamera(),view:v,...(s.place==='outside'&&v==='orbit'?{yaw:-.88}:{})};cameraEvent()}
 function zoomBy(k){if(Number.isFinite(k)&&k>0){cam.zoom=clamp(cam.zoom*k,.40,2);cameraEvent()}}
 const ptrs=new Map();let drag=null,pinch=null;
 const local=e=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
 function pick(id,p){
 if(!rend?.view||lost)return;
 if(id===undefined){const hits=s.points.map((pt,i)=>{const q=rend.project(pt.x,pt.y,s.g.h);return {i,d:q?Math.hypot(q[0]-p[0],q[1]-p[1]):Infinity}}).sort((a,b)=>a.d-b.d);if(hits[0].d>11||cam.view==='section')return;id=hits[0].i}
 setParameters({point:Number(id),place:'inside'})
 }
 listen(svg,'click',e=>{if(e.target.dataset.point!==undefined)pick(e.target.dataset.point)});
 listen(canvas,'contextmenu',e=>e.preventDefault());
 listen(canvas,'pointerdown',e=>{if(![0,1,2].includes(e.button))return;canvas.focus({preventScroll:true});const p=local(e);canvas.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,p);
 if(ptrs.size===2){const [a,b]=ptrs.values();pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),z:cam.zoom};drag=null}else if(ptrs.size===1){drag={id:e.pointerId,p,start:p,moved:false,pan:e.shiftKey||e.button===1||e.button===2}}});
 listen(canvas,'pointermove',e=>{if(!ptrs.has(e.pointerId))return;const p=local(e);ptrs.set(e.pointerId,p);
 if(ptrs.size===2&&pinch){const [a,b]=ptrs.values();cam.zoom=clamp(pinch.z*pinch.d/Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1])),.4,2);cameraEvent();return}
 if(!drag||drag.id!==e.pointerId)return;const dx=p[0]-drag.p[0],dy=p[1]-drag.p[1];drag.moved||=Math.hypot(p[0]-drag.start[0],p[1]-drag.start[1])>4;
 if(drag.moved){if(drag.pan||cam.view!=='orbit'){const k=(rend?.view?.half??4)*2/canvas.clientHeight;cam.panX-=dx*k;cam.panY+=dy*k}else{cam.yaw-=dx*.008;cam.elevation=clamp(cam.elevation+dy*.008,.08,1.48)}cameraEvent()}drag.p=p});
 listen(canvas,'pointerup',e=>{if(drag&&!drag.moved&&!drag.pan&&e.button===0)pick(undefined,local(e));ptrs.delete(e.pointerId);drag=null;pinch=null});
 for(const t of ['lostpointercapture','pointercancel'])listen(canvas,t,e=>{ptrs.delete(e.pointerId);drag=null;pinch=null});
 listen(canvas,'wheel',e=>{if(document.activeElement!==canvas)return;e.preventDefault();zoomBy(Math.exp(e.deltaY*.001))},{passive:false});
 listen(canvas,'keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key))return;e.preventDefault();if(e.key==='Home')return setView('orbit');if('+-='.includes(e.key))return zoomBy(e.key==='-'?1.13:1/1.13);if(cam.view==='orbit'){cam.yaw+=e.key==='ArrowRight'?.14:e.key==='ArrowLeft'?-.14:0;cam.elevation=clamp(cam.elevation+(e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0),.08,1.48);cameraEvent()}});
 listen(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;failure.hidden=false;failure.textContent='Графічний контекст втрачено. Очікуємо відновлення.';svg.replaceChildren()});listen(canvas,'webglcontextrestored',()=>{init();emit()});
 const observer=new ResizeObserver(schedule);observer.observe(view);init();return {getState:snapshot,setParameters,setView,resetCamera:()=>setView('orbit'),getCamera:()=>({...cam}),zoomBy,projectPoint:(x,y,z)=>rend?.project(x,y,z),getFixtures:()=>fixturePos(s.g),sampleField(x,y){return getMode(s)!==3&&x>=0&&x<=s.g.l&&y>=0&&y<=s.g.b?meter(s.g,{x,y},getMode(s)):null},renderNow(){if(raf)cancelAnimationFrame(raf);frame()},destroy(){dead=true;ctrl.abort();observer.disconnect();if(raf)cancelAnimationFrame(raf);rend?.dispose();view.remove()}};
}
