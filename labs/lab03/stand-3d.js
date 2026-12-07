import {defaults,center,geometry,meter,pointD} from './stand/model.js';
import {setupLimits,checkGeometry} from './stand/limits.js';
import {makeSpline} from './stand/interpolation.js';
import {equipment,meshes} from './stand/equipment.js';
import {Renderer} from './stand/renderer.js';
import {world,clamp} from '../../common/js/geometry-3d.js';
import {drawGuides} from './stand/guides.js';
import {makeBoard,traceData} from './stand/board.js';
const finite=Number.isFinite,copy=structuredClone,initialCamera=()=>({mode:'overview',yaw:.34,elevation:.24,zoom:1,panX:0,panY:0});
const initial={g:defaults,power:false,motion:'free',fixedY:null,showSearchLine:true,showGlow:true,x:.5,y:.5,level:0,points:[[],[]],curves:null,D:null,showMap:false,mapLocked:false,showGuides:true,showTape:false,showBand:false};
function patchState(old,patch){
 const error=m=>{throw new RangeError(m)};
 if(!patch||Object.keys(patch).some(k=>!(k in initial)))error('Невідомий параметр стенда.');
 const s={...old,...copy(patch),g:{...old.g,...patch.g}};
 for(const [k,[lo,hi]] of Object.entries(setupLimits))if(!finite(s.g[k])||s.g[k]<lo||s.g[k]>hi)error('Параметр '+k+' поза допустимими межами.');
 if(s.g.E1===s.g.E2)error('Задайте два різні рівні освітленості.');
 const changed=Object.keys(defaults).some(k=>old.g[k]!==s.g[k]);
 if(changed){const valid=checkGeometry(s.g);if(!valid.ok)error(valid.message);for(const k of ['points','curves','D'])if(!(k in patch))s[k]=copy(initial[k]);if(!('x'in patch))s.x=clamp(s.x,0,s.g.X);if(!('y'in patch))s.y=clamp(s.y,0,s.g.Y)}
 if('points'in patch&&!('curves'in patch))s.curves=null;
 const inside=p=>p&&finite(p.x)&&finite(p.y)&&p.x>=0&&p.x<=s.g.X&&p.y>=0&&p.y<=s.g.Y;
 if(!['free','fixedY'].includes(s.motion))error('Невідомий режим переміщення.');
 if(s.motion==='fixedY'&&s.fixedY===null)s.fixedY=s.y;
 if(changed&&!('fixedY' in patch)&&s.fixedY!==null)s.fixedY=clamp(s.fixedY,0,s.g.Y);
 if(s.fixedY!==null&&(!finite(s.fixedY)||s.fixedY<0||s.fixedY>s.g.Y))error('Лінія пошуку поза планшетом.');
 if(s.motion==='fixedY')s.y=s.fixedY;
 if(!inside(s))error('Фотоелемент має бути в межах планшета.');
 if(s.motion==='fixedY')s.x=clamp(Math.round(s.x*1000)/1000,0,s.g.X);
 if(![0,1].includes(s.level))error('Оберіть перший або другий рівень.');
 for(const k of ['power','mapLocked','showMap','showGuides','showTape','showBand','showGlow','showSearchLine'])if(typeof s[k]!=='boolean')error('Некоректний стан перемикача.');
 if(s.mapLocked)s.showMap=false;
 if(!Array.isArray(s.points)||s.points.length!==2)error('Потрібні дві серії точок.');
 if(changed||'points'in patch)for(const [l,row]of s.points.entries()){
  if(!Array.isArray(row)||row.some(p=>!inside(p)||Math.abs(meter(s.g,p.x,p.y)-s.g[l?'E2':'E1'])>2))error('Позначка поза планшетом або допуском ±2 лк.');
  if(row.length>=2&&!makeSpline(row))error('У серії потрібні різні координати y.');
 }
 if(s.curves!==null&&(changed||'points'in patch||'curves'in patch)){
  if(!Array.isArray(s.curves)||s.curves.length!==2)error('Передайте дві криві.');
  for(let l=0;l<2;l++){
   const row=s.curves[l],knots=s.points[l],sp=makeSpline(knots);
   if(!Array.isArray(row))error('Неправильний формат ізолюкси.');
   if(!sp){if(row.length!==knots.length||row.some(([x,y],i)=>x!==knots[i].x||y!==knots[i].y))error('Крива потребує власних позначок.');continue}
   if(!row.length||row.some((p,i)=>!Array.isArray(p)||!inside({x:p[0],y:p[1]})||p[1]<sp.p[0].y-1e-9||p[1]>sp.p.at(-1).y+1e-9||Math.abs(sp.at(p[1])-p[0])>1e-6||(i&&p[1]<=row[i-1][1]))||knots.some(k=>!row.some(([x,y])=>Math.hypot(k.x-x,k.y-y)<1e-6)))error('Ізолюкса має проходити через передані позначки без продовження за їх межі.');
  }
 }
 if(s.D&&!inside(s.D))error('Точка Д має бути в межах планшета.');
 s.center=center(s.g);s.board={xMin:0,yMin:0,xMax:s.g.X,yMax:s.g.Y};
 s.dGeom=s.D?geometry(s.g,s.D.x,s.D.y):null;return s;
}
/**
 * setParameters({motion:'fixedY', fixedY:rowY, x, showSearchLine:true})
 * обмежує рух фотоелемента вздовж x. fixedY задає координату y у метрах.
 * motion:'free' дозволяє рух за x та y. showGlow керує світінням лампи й планшета.
 * showMap і mapLocked керують картою освітленості незалежно від світіння.
 * onChange і lr3change передають координати та показ люксметра.
 */
export function createLR3Stand(host,options={}){
 const {onChange=()=>{},onError=()=>{},...params}=options;
 let state=patchState(initial,params),camera=initialCamera(),renderer,scene,board,raf=0,destroyed=false,lost=false;
 const viewport=document.createElement('div');viewport.className='lr3-viewport';const canvas=document.createElement('canvas');canvas.tabIndex=0;canvas.setAttribute('aria-label','Стенд ЛР3. Ліва кнопка миші обертає, права або Shift і ліва зміщує ракурс. Перетягніть фотоелемент для вимірювання.');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('lr3-overlay');svg.setAttribute('aria-hidden','true');const fail=document.createElement('p');fail.className='lr3-unavailable';fail.hidden=true;const mode=document.createElement('span');mode.className='lr3-camera-caption';mode.textContent='Загальний вигляд';
 const key=document.createElement('span');key.className='lr3-field-key';key.hidden=true;viewport.append(canvas,svg,mode,key,fail);host.append(viewport);const owns=!host.classList.contains('lr3-stand');host.classList.add('lr3-stand');
 const controller=new AbortController(),listen=(el,t,fn,o={})=>el.addEventListener(t,fn,{...o,signal:controller.signal});
 const reading=()=>state.power?meter(state.g,state.x,state.y):null;
 const snapshot=()=>({...copy(state),reading:reading(),range:board?.range?.slice()??null,complete:board?.complete??false,tape:state.D&&state.showTape?Math.round(state.dGeom.R*100)/100:null,available:!!renderer&&!lost});
 const emit=()=>{const detail=snapshot();onChange(detail);host.dispatchEvent(new CustomEvent('lr3change',{detail}))};
 function frame(){raf=0;if(!renderer||lost||destroyed)return;renderer.draw(scene,state,camera);drawGuides(svg,renderer,state,camera)}
 function schedule(){if(!raf&&!lost&&renderer&&!destroyed)raf=requestAnimationFrame(frame)}
 function build(surface){scene=equipment(state);if(surface||!board){board=makeBoard(state);board.complete=traceData(state).complete;renderer?.setField(board);key.hidden=!board.range;if(board.range)key.textContent=board.range[0]+' … '+board.range[1]+' лк'}renderer?.setInstrument(scene.meter,reading(),400,state.power);schedule()}
 function init(){try{renderer=new Renderer(canvas,meshes());lost=false;fail.hidden=true;build(true)}catch(err){renderer=null;fail.hidden=false;fail.textContent='Для відображення стенда потрібна підтримка WebGL.';onError(err)}}
 function setParameters(p){if(destroyed)throw Error('Стенд від’єднано.');const n=patchState(state,p),repaint=['points','curves','g'].some(k=>k in p)||['showMap','mapLocked','showBand','power','showGlow','motion','fixedY','showSearchLine'].some(k=>n[k]!==state[k]);state=n;build(repaint);emit();return snapshot()}
 function markPoint(){const E=reading(),l=state.level;if(E===null)throw Error('Спочатку увімкніть світильник.');if(Math.abs(E-state.g[l?'E2':'E1'])>2)throw Error('Показ поза допуском ±2 лк. Продовжте пошук.');
 const points=copy(state.points);points[l]=points[l].filter(p=>Math.abs(p.y-state.y)>=1e-8);points[l].push({x:state.x,y:state.y,E});return setParameters({points,D:state.D?.level===l?null:state.D})}
 function selectD(level,y){if(![0,1].includes(level)||!finite(y))throw Error('Некоректна точка Д.');const p=pointD(state.points,{level,y});if(!p)throw Error('Оберіть точку на виміряній частині ізолюкси.');return setParameters({D:{x:p.x,y:p.y,level}})}
 const emitCamera=()=>host.dispatchEvent(new CustomEvent('lr3camerachange',{detail:{...camera}}));
 const titles={overview:'Загальний вигляд',side:'Бічна проєкція',top:'Планшет · вигляд згори',lamp:'Світильник РКУ 01×250'};
 function setView(view){if(!(view in titles))throw Error('Невідомий ракурс.');camera={...initialCamera(),mode:view};if(view==='lamp')Object.assign(camera,{yaw:.40,elevation:-.89});mode.textContent=titles[view];emitCamera();schedule()}
 const resetCamera=()=>setView('overview');
 function zoomBy(factor){if(finite(factor)&&factor>0){camera.zoom=clamp(camera.zoom*factor,.4,2.2);emitCamera();schedule()}}
 function panBy(dx,dy){const h=canvas.clientHeight;if(!h)return;camera.panX=clamp(camera.panX+dx/h,-2,2);camera.panY=clamp(camera.panY+dy/h,-2,2);emitCamera();schedule()}
 const pointers=new Map();let drag=null,pinch=null;
 const local=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
 const distance=(a,b)=>a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):Infinity;
 const inside=p=>p&&p.x>=state.board.xMin&&p.x<=state.board.xMax&&p.y>=state.board.yMin&&p.y<=state.board.yMax;
 function moveSensor(p){if(!p)return;const b=state.board;setParameters({x:clamp(p.x,b.xMin,b.xMax),y:clamp(p.y,b.yMin,b.yMax)})}
 listen(canvas,'pointerdown',e=>{
  if(![0,1,2].includes(e.button)||!renderer||lost)return;if(pointers.size&&e.pointerType==='mouse')return;const pan=e.button!==0||e.shiftKey;if(pan)e.preventDefault();canvas.focus({preventScroll:true});const point=local(e);pointers.set(e.pointerId,point);canvas.setPointerCapture(e.pointerId);
  if(pointers.size===2){const [a,b]=[...pointers.values()];pinch={distance:distance(a,b),zoom:camera.zoom};drag=null;return}
  const sensor=renderer.project(world(state.x,state.y));drag={id:e.pointerId,start:point,last:point,moved:false,pan,sensor:!pan&&!['side','lamp'].includes(camera.mode)&&distance(point,sensor)<19};
 });
 listen(canvas,'pointermove',e=>{
  const p=local(e);if(pointers.has(e.pointerId))pointers.set(e.pointerId,p);
  if(pointers.size===2&&pinch){const[a,b]=[...pointers.values()];camera.zoom=clamp(pinch.zoom*pinch.distance/Math.max(1,distance(a,b)),.45,2);emitCamera();schedule();return}
  if(!drag){if(renderer)canvas.style.cursor=distance(p,renderer.project(world(state.x,state.y)))<19?'move':'grab';return}
  if(drag.id!==e.pointerId)return;drag.moved||=distance(p,drag.start)>4;
  if(drag.pan&&drag.moved)panBy(p[0]-drag.last[0],p[1]-drag.last[1]);
  else if(drag.sensor&&drag.moved)moveSensor(renderer.onPlane(...p));
  else if(drag.moved&&!['top','side'].includes(camera.mode)){camera.yaw-=(p[0]-drag.last[0])*.007;camera.elevation=clamp(camera.elevation+(p[1]-drag.last[1])*.006,camera.mode==='lamp'?-1.44:-.24,1.53);emitCamera();schedule()}
  drag.last=p;
 });
 listen(canvas,'pointerup',e=>{
  const p=local(e);if(drag?.id===e.pointerId&&!drag.pan&&!drag.moved&&!['side','lamp'].includes(camera.mode)){
   const q=renderer.onPlane(...p);if(inside(q))moveSensor(q);
   else if(q){const edge={x:clamp(q.x,0,state.g.X),y:clamp(q.y,0,state.g.Y)};if(distance(renderer.project(world(edge.x,edge.y)),p)<=2)moveSensor(edge)}
  }pointers.delete(e.pointerId);drag=null;if(pointers.size<2)pinch=null;
 });
 for(const type of ['pointercancel','lostpointercapture'])listen(canvas,type,e=>{pointers.delete(e.pointerId);drag=null;pinch=null});
 listen(canvas,'contextmenu',e=>e.preventDefault());
 listen(canvas,'wheel',e=>{if(document.activeElement!==canvas)return;e.preventDefault();zoomBy(Math.exp(e.deltaY*.001))},{passive:false});
 listen(canvas,'keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key))return;e.preventDefault();if(e.key==='Home')return resetCamera();if(['+','=','-'].includes(e.key))return zoomBy(e.key==='-'?1.1:1/1.1);if(e.shiftKey){panBy(e.key==='ArrowLeft'?-24:e.key==='ArrowRight'?24:0,e.key==='ArrowUp'?-24:e.key==='ArrowDown'?24:0);return}if(['side','top'].includes(camera.mode))return;camera.yaw+=(e.key==='ArrowLeft'?.12:e.key==='ArrowRight'?-.12:0);camera.elevation=clamp(camera.elevation+(e.key==='ArrowUp'?.09:e.key==='ArrowDown'?-.09:0),camera.mode==='lamp'?-1.44:-.24,1.53);emitCamera();schedule()});
 listen(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;if(raf)cancelAnimationFrame(raf);raf=0;fail.hidden=false;fail.textContent='3D-відображення призупинено. Очікуємо відновлення графічного контексту.';svg.replaceChildren()});
 listen(canvas,'webglcontextrestored',()=>{renderer?.dispose();init();emit()});
 const observer=new ResizeObserver(schedule);observer.observe(viewport);init();
 return {setParameters,getState:snapshot,markPoint,selectD,setView,resetCamera,zoomBy,getCamera:()=>({...camera}),projectPoint:(x,y,z=0)=>renderer?.project(world(x,y,z)),renderNow(){if(raf)cancelAnimationFrame(raf);frame()},
 destroy(){destroyed=true;controller.abort();observer.disconnect();if(raf)cancelAnimationFrame(raf);renderer?.dispose();viewport.remove();if(owns)host.classList.remove('lr3-stand')}};
}
