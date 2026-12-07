import {Renderer} from './3d/renderer.js';
import {meshes,sceneObjects} from './3d/geometry.js';
import {clamp,world} from '../../common/js/geometry-3d.js';
import {buildField} from './3d/field.js';
import {drawGuides,geometry} from './3d/guides.js';
import {readMeter} from './photometry/model.js';

export const DEMO_POINTS=Object.freeze([{id:'A1',x:.18,y:.06},{id:'A2',x:.32,y:.08},{id:'A3',x:.53,y:.13},{id:'A4',x:.76,y:.17},{id:'A5',x:1,y:.22}].map(Object.freeze));
const defaults={H:2.7,x:.32,y:.08,power:true,activePoint:'A2',points:DEMO_POINTS,showField:true,showGuides:true,showPoints:true,gridStep:.1,board:{xMin:0,xMax:1.2,yMin:0,yMax:.7}};
const initialCamera=()=>({mode:'overview',yaw:1.04,elevation:.14,zoom:1});
const keys=Object.keys(defaults),isNumber=v=>typeof v==='number'&&Number.isFinite(v);
function parameters(old,patch){
 for(const key of Object.keys(patch))if(!keys.includes(key))throw Error('Невідомий параметр: '+key);
 if('points'in patch&&!Array.isArray(patch.points))throw Error('Перелік точок має бути масивом.');
 const p={...old,...patch,board:{...old.board,...patch.board},points:(patch.points??old.points).map(v=>({...v}))};
 if(!isNumber(p.H)||p.H<1||p.H>4)throw Error('Висота H має бути від 1 до 4 м.');
 const b=p.board;if(!['xMin','xMax','yMin','yMax'].every(k=>isNumber(b[k]))||b.xMin!==0||b.yMin!==0||b.xMax<=0||b.yMax<=0||b.xMax>6||b.yMax>6)throw Error('Некоректні межі планшета; початок O = (0; 0), додатні осі x та y.');
 const inside=v=>isNumber(v.x)&&isNumber(v.y)&&v.x>=b.xMin&&v.x<=b.xMax&&v.y>=b.yMin&&v.y<=b.yMax;
 if(p.points.length>5||p.points.some(v=>typeof v.id!=='string'||!v.id.trim()||v.id.length>30||!inside(v))||new Set(p.points.map(v=>v.id)).size!==p.points.length||new Set(p.points.map(v=>v.x+':'+v.y)).size!==p.points.length)throw Error('Задайте до п’яти різних точок у межах планшета з унікальними назвами.');
 if(('x'in patch||'y'in patch)&&!('activePoint'in patch))p.activePoint=null;
 if('points'in patch&&!('activePoint'in patch)&&!p.points.some(v=>v.id===p.activePoint))p.activePoint=null;
 if(p.activePoint!==null){const point=p.points.find(v=>v.id===p.activePoint);if(!point)throw Error('Активної точки немає у переданому переліку.');if('activePoint'in patch||'points'in patch){if(('x'in patch&&Math.abs(p.x-point.x)>1e-9)||('y'in patch&&Math.abs(p.y-point.y)>1e-9))throw Error('Координати не відповідають вибраній точці.');p.x=point.x;p.y=point.y}}
 if(!inside(p))throw Error('Фотоелемент має залишатися у межах планшета.');
 for(const k of ['power','showField','showGuides','showPoints'])if(typeof p[k]!=='boolean')throw Error('Параметр '+k+' має бути логічним.');
 if(!isNumber(p.gridStep)||p.gridStep<.025||p.gridStep>.5)throw Error('Крок сітки має бути від 0,025 до 0,5 м.');
 return p;
}

/** Створення автономної сцени без доступу до журналу вимірювань і варіантів. */
export function createLR2Stand(host,options={}){
 if(!(host instanceof HTMLElement))throw TypeError('Потрібен контейнер HTML.');
 const {onChange=()=>{},onError=()=>{},...input}=options;
 let state=parameters(defaults,input),camera=initialCamera(),renderer=null,scene,field,raf=0,destroyed=false,lost=false;
 const original=host.classList.contains('lr2-stand');host.classList.add('lr2-stand');
 const viewport=document.createElement('div');viewport.className='lr2-viewport';
 const canvas=document.createElement('canvas');canvas.tabIndex=0;canvas.setAttribute('aria-label','Тривимірна установка ЛР2. Перетягуйте фон для огляду, фотоелемент для переміщення. Стрілки, плюс, мінус і Home керують камерою.');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('lr2-overlay');svg.setAttribute('aria-hidden','true');
 const failure=document.createElement('p');failure.className='lr2-unavailable';failure.hidden=true;failure.setAttribute('role','status');
 const mode=document.createElement('span');mode.className='lr2-camera-caption';mode.textContent='Установка';
 viewport.append(canvas,svg,failure,mode);host.replaceChildren(viewport);
 const controller=new AbortController(),listen=(el,type,fn,options={})=>el.addEventListener(type,fn,{...options,signal:controller.signal});
 const emitCamera=()=>host.dispatchEvent(new CustomEvent('lr2camerachange',{detail:{...camera}}));
 function unavailable(error){failure.textContent='3D-відображення WebGL недоступне. Перевірте підтримку апаратного прискорення у браузері.';failure.hidden=false;svg.replaceChildren();onError(error)}
 function frame(){raf=0;if(destroyed||lost||!renderer)return;renderer.draw(scene,state,camera);drawGuides(svg,renderer,state,camera)}
 function schedule(){if(!raf&&!destroyed&&!lost&&renderer)raf=requestAnimationFrame(frame)}
 function reading(){return state.power?readMeter(state.x,state.y,state.H):null}
 function snapshot(){return {...structuredClone(state),geometry:geometry(state.H,state.x,state.y),positions:{C:{x:0,y:0,z:state.H},O:{x:0,y:0,z:0},A:{x:state.x,y:state.y,z:0}},reading:reading(),field:{max:field?.max??null,missing:field?.missing??null,visible:state.power&&state.showField},available:!!renderer&&!lost}}
 function notify(){const detail=snapshot();host.dispatchEvent(new CustomEvent('lr2change',{detail}));onChange(detail)}
 function build(recomputeField=true){
  scene=sceneObjects(state);if(recomputeField||!field)field=buildField(state.H,state.board);
  if(renderer){if(recomputeField)renderer.setField(field);renderer.setInstrument(scene.meter,reading()?.E??null,field.max,state.power)}schedule();
 }
 function init(){try{renderer=new Renderer(canvas,meshes());lost=false;failure.hidden=true;build(true)}catch(error){renderer=null;unavailable(error)}}
 function setParameters(patch){if(destroyed)throw Error('Компонент від’єднано.');const next=parameters(state,patch),changed=JSON.stringify(next)!==JSON.stringify(state);if(!changed)return snapshot();const changedField=next.H!==state.H||JSON.stringify(next.board)!==JSON.stringify(state.board);state=next;build(changedField);notify();return snapshot()}
 function resetCamera(){camera=initialCamera();mode.textContent='Установка';emitCamera();schedule()}
 function setView(view){if(!['overview','board','fixture'].includes(view))throw Error('Невідомий ракурс.');camera=view==='overview'?initialCamera():{mode:view,yaw:view==='board'?.12:1.10,elevation:view==='board'?1.46:-.75,zoom:1};mode.textContent=({overview:'Установка',board:'Координатний планшет',fixture:'Прожектор ML-15-10W · AR-111'})[view];emitCamera();schedule()}
 function zoomBy(factor){if(!isNumber(factor)||factor<=0)return;camera.zoom=clamp(camera.zoom*factor,.45,2.0);emitCamera();schedule()}
 const pointers=new Map();let drag=null,pinch=null;
 const local=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
 const distance=(a,b)=>a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):Infinity;
 const inside=p=>p&&p.x>=state.board.xMin&&p.x<=state.board.xMax&&p.y>=state.board.yMin&&p.y<=state.board.yMax;
 function moveSensor(p){if(!p)return;const b=state.board;setParameters({x:clamp(Math.round(p.x*1e4)/1e4,b.xMin,b.xMax),y:clamp(Math.round(p.y*1e4)/1e4,b.yMin,b.yMax),activePoint:null})}
 listen(canvas,'pointerdown',e=>{
  if(e.button!==0||!renderer||lost)return;canvas.focus({preventScroll:true});const point=local(e);pointers.set(e.pointerId,point);canvas.setPointerCapture(e.pointerId);
  if(pointers.size===2){const [a,b]=[...pointers.values()];pinch={distance:distance(a,b),zoom:camera.zoom};drag=null;return}
  const sensor=renderer.project(world(state.x,state.y));drag={id:e.pointerId,start:point,last:point,moved:false,sensor:camera.mode!=='fixture'&&distance(point,sensor)<19};
 });
 listen(canvas,'pointermove',e=>{
  const p=local(e);if(pointers.has(e.pointerId))pointers.set(e.pointerId,p);
  if(pointers.size===2&&pinch){const[a,b]=[...pointers.values()];camera.zoom=clamp(pinch.zoom*pinch.distance/Math.max(1,distance(a,b)),.45,2);emitCamera();schedule();return}
  if(!drag){if(renderer)canvas.style.cursor=distance(p,renderer.project(world(state.x,state.y)))<19?'move':'grab';return}
  if(drag.id!==e.pointerId)return;drag.moved||=distance(p,drag.start)>4;
  if(drag.sensor&&drag.moved)moveSensor(renderer.onPlane(...p));
  else if(drag.moved){camera.yaw-=(p[0]-drag.last[0])*.007;camera.elevation=clamp(camera.elevation+(p[1]-drag.last[1])*.006,camera.mode==='fixture'?-.85:.04,1.53);emitCamera();schedule()}
  drag.last=p;
 });
 listen(canvas,'pointerup',e=>{
  const p=local(e);if(drag?.id===e.pointerId&&!drag.moved&&camera.mode!=='fixture'){
   const hit=state.showPoints?state.points.map(v=>({v,d:distance(renderer.project(world(v.x,v.y)),p)})).sort((a,b)=>a.d-b.d).find(v=>v.d<12)?.v:null;
   if(hit)setParameters({activePoint:hit.id});else{const q=renderer.onPlane(...p);if(inside(q))moveSensor(q)}
  }pointers.delete(e.pointerId);drag=null;if(pointers.size<2)pinch=null;
 });
 for(const type of ['pointercancel','lostpointercapture'])listen(canvas,type,e=>{pointers.delete(e.pointerId);drag=null;pinch=null});
 listen(canvas,'wheel',e=>{if(document.activeElement!==canvas)return;e.preventDefault();zoomBy(Math.exp(e.deltaY*.001))},{passive:false});
 listen(canvas,'keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key))return;e.preventDefault();if(e.key==='Home')return resetCamera();if(['+','=','-'].includes(e.key))return zoomBy(e.key==='-'?1.1:1/1.1);camera.yaw+=(e.key==='ArrowLeft'?.12:e.key==='ArrowRight'?-.12:0);camera.elevation=clamp(camera.elevation+(e.key==='ArrowUp'?.09:e.key==='ArrowDown'?-.09:0),camera.mode==='fixture'?-.85:.04,1.53);emitCamera();schedule()});
 listen(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;if(raf)cancelAnimationFrame(raf);raf=0;failure.hidden=false;failure.textContent='3D-відображення призупинено. Очікуємо відновлення графічного контексту.';svg.replaceChildren()});
 listen(canvas,'webglcontextrestored',()=>{renderer?.dispose();init();notify()});
 const observer=new ResizeObserver(schedule);observer.observe(viewport);init();
 return {
  setParameters,getState:snapshot,resetCamera,setView,zoomBy,getCamera:()=>({...camera}),
  sampleField(x,y){if(!state.power||!isNumber(x)||!isNumber(y)||!inside({x,y}))return null;return readMeter(x,y,state.H).unrounded},
  projectPoint(x,y,z=0){return renderer?.project(world(x,y,z))??null},
  renderNow(){if(raf)cancelAnimationFrame(raf);raf=0;frame()},
  destroy(){if(destroyed)return;destroyed=true;controller.abort();observer.disconnect();if(raf)cancelAnimationFrame(raf);renderer?.dispose();renderer=null;host.replaceChildren();if(!original)host.classList.remove('lr2-stand')}
 };
}
