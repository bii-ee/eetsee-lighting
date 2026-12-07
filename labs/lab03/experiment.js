import {downloadCsv} from '../../common/js/report-export.js';
import {variants} from './data.js';
import {createLR3Stand} from './stand-3d.js';
import {meter,geometry,MODEL_ID} from './stand/model.js';
import {smoothBand} from './stand/interpolation.js';
import {readSaved,writeSaved} from '../../common/js/storage.js';

export function initializeExperiment(root){
 const $=id=>root.querySelector('#'+id),prefix='lighting:rebuild:lab03:';
 const valid=id=>variants.some(v=>v.id===id),urlId=Number(new URLSearchParams(location.search).get('variant')),savedId=Number(readSaved(prefix+'variant',1));
 let variant=valid(urlId)?urlId:valid(savedId)?savedId:1,g=variants.find(v=>v.id===variant).params,tape=null,stand,last=null;
 const fmt=(v,d=4,min=0)=>Number.isFinite(v)?v.toLocaleString('uk-UA',{maximumFractionDigits:d,minimumFractionDigits:min,useGrouping:false}):'–';
 const levelName=l=>l?'E₂':'E₁',target=l=>g[l?'E2':'E1'];
 const key=()=>prefix+MODEL_ID+':experiment:'+variant;
 const same=(a,b)=>!a&&!b||!!a&&!!b&&a.level===b.level&&Math.abs(a.x-b.x)<1e-8&&Math.abs(a.y-b.y)<1e-8;
 const hasY=(list,y)=>list.some(p=>Math.abs(p.y-y)<=1e-8);
 const recommended=()=>[0,g.Y/4,g.Y/2,3*g.Y/4,g.Y];
 const missing=list=>recommended().filter(y=>!hasY(list,y));
 const complete=points=>smoothBand(...points,g.Y)!==null&&points.every(list=>!missing(list).length);
 function nextTask(s){
  for(const l of [s.level,1-s.level]){const y=missing(s.points[l])[0];if(y!==undefined)return {level:l,y};}
  return null;
 }
 const searchPatch=task=>({level:task.level,motion:'fixedY',fixedY:task.y,y:task.y,showSearchLine:true});
 function updateProgress(s){
  const ready=complete(s.points),task=nextTask(s);
  const b=$('next-required');b.disabled=!ready&&!task;
  b.textContent=ready?'До вибору точки Д':task?'Наступна незаповнена точка':'Перевірте перетин ізолюкс';
  $('search-step').textContent=ready?'Обидві ізолюкси побудовано.':`${levelName(s.level)}: точка ${recommended().findIndex(y=>Math.abs(y-s.y)<1e-8)+1} із 5`;
  $('completion-help').textContent=ready?(s.D&&!Number.isFinite(tape)?'Увімкніть рулетку та запишіть відстань.':''):task?'Завершіть п’ять вимірювань для кожної ізолюкси.':'Ізолюкси перетинаються. Видаліть некоректну точку та повторіть вимірювання.';
  $('completion-help').hidden=!$('completion-help').textContent;
 }
 function restore(){
  const raw=readSaved(key(),{}),points=[[],[]];
  for(let l=0;l<2;l++)for(const p of Array.isArray(raw?.points?.[l])?raw.points[l]:[]){
   if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>g.X||p.y<0||p.y>g.Y||!recommended().some(y=>Math.abs(y-p.y)<=1e-8))continue;
   const E=meter(g,p.x,p.y);if(Math.abs(E-target(l))>2||p.E!==E||points[l].some(q=>Math.abs(q.y-p.y)<1e-8))continue;
   points[l].push({x:p.x,y:p.y,E});
  }
  let D=null;
  if(complete(points)&&[0,1].includes(raw?.D?.level)&&points[raw.D.level].some(p=>same({...p,level:raw.D.level},raw.D)))D={x:raw.D.x,y:raw.D.y,level:raw.D.level};
  const R=D?Math.round(geometry(g,D.x,D.y).R*100)/100:null;
  tape=D&&raw.tape===R?R:null;
  const level=raw?.level===1?1:0,ready=complete(points),task=ready?null:nextTask({level,points});
  const fixedY=task?.y??recommended().find(y=>Math.abs(y-raw?.y)<1e-8)??0;
  return {g,x:Math.min(g.X,Math.max(0,Number.isFinite(raw?.x)?raw.x:g.X/2)),y:fixedY,fixedY,motion:'fixedY',showSearchLine:!ready,showGlow:true,power:false,level:task?.level??level,points,D,showMap:false,mapLocked:!Number.isFinite(tape),showBand:ready,showTape:false,showGuides:true};
 }
 function persist(s){const ok=writeSaved(key(),{x:s.x,y:s.y,level:s.level,points:s.points,D:s.D,tape});if(!ok)$('status').textContent='Не вдалося зберегти результати у браузері. Завантажте CSV.';return ok;}
 function showParams(){
  $('parameters').replaceChildren(...[['Планшет X × Y',`${fmt(g.X)} × ${fmt(g.Y)} м`],['Висота кріплення h',fmt(g.h)+' м'],['Відстань d',fmt(g.d)+' м'],['Довжина консолі ℓ',fmt(g.arm)+' м'],['Кут нахилу консолі φ',fmt(g.phi)+'°'],['Площа проєкції колби Sₗ',fmt(g.bulb,6)+' м²'],['Рівень E₁',fmt(g.E1)+' лк'],['Рівень E₂',fmt(g.E2)+' лк']].map(([name,value])=>{const d=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;d.append(dt,dd);return d;}));
  $('level').replaceChildren(...[0,1].map(l=>new Option(`${levelName(l)} = ${fmt(target(l))} лк`,l)));
  $('legend-one').textContent=`E₁ = ${fmt(g.E1)} лк`;$('legend-two').textContent=`E₂ = ${fmt(g.E2)} лк`;
  $('series-one-title').textContent=`Ізолюкса E₁ = ${fmt(g.E1)} лк`;$('series-two-title').textContent=`Ізолюкса E₂ = ${fmt(g.E2)} лк`;
  $('y-options').replaceChildren(...recommended().map(y=>{const b=document.createElement('button');b.className='control';b.type='button';b.textContent=fmt(y,4);b.dataset.y=y;b.onclick=()=>{const s=stand.getState();apply({...searchPatch({level:s.level,y}),showSearchLine:!complete(s.points)});};return b;}));
 }
 function journal(s){
  for(let l=0;l<2;l++){
   const suffix=l?'two':'one',body=$('journal-'+suffix),rows=[...s.points[l]].sort((a,b)=>a.y-b.y);body.replaceChildren();$('count-'+suffix).textContent=rows.length+' '+(rows.length===1?'точка':rows.length>=2&&rows.length<=4?'точки':'точок');
   if(!rows.length){const cell=body.insertRow().insertCell();cell.colSpan=5;cell.className='empty';cell.textContent='Точки ще не записано.';}
   rows.forEach((p,i)=>{const row=body.insertRow();for(const value of [i+1,fmt(p.x,3,3),fmt(p.y,4),fmt(p.E,1,1)])row.insertCell().textContent=value;const b=document.createElement('button');b.type='button';b.textContent='Видалити';b.setAttribute('aria-label',`Видалити точку ${i+1} ізолюкси ${levelName(l)}`);b.onclick=()=>{const current=stand.getState(),points=structuredClone(current.points);points[l]=points[l].filter(q=>Math.abs(q.y-p.y)>=1e-8);const ready=complete(points),task=nextTask({points,level:l});apply({points,D:null,showTape:false,showBand:ready,mapLocked:true,showMap:false,...(!ready&&task?searchPatch(task):{showSearchLine:!ready})});};row.insertCell().append(b);});
  }
  const ready=complete(s.points),d=$('point-d');d.replaceChildren(new Option('Оберіть точку',''));s.points.forEach((list,l)=>[...list].sort((a,b)=>a.y-b.y).forEach(p=>{const option=new Option(`${levelName(l)} · (${fmt(p.x,3,3)}; ${fmt(p.y,4)}) м`,`${l}:${p.y}`);d.add(option);if(same({...p,level:l},s.D))d.value=option.value;}));
  d.disabled=!ready;$('clear').disabled=!s.points.some(a=>a.length);$('export-csv').disabled=$('clear').disabled;
 }
 function sync(s){
  const prev=last;last=s;if(!s.D||prev&&!same(prev.D,s.D))tape=null;
  $('power').checked=s.power;$('lamp-state').textContent=s.power?'Увімкнено':'Вимкнено';$('lamp-state').classList.toggle('on',s.power);
  $('level').value=s.level;$('x').value=s.x.toFixed(3);$('y').value=Number(s.y.toFixed(4));$('x').max=g.X;$('y').max=g.Y;$('x-slider').max=g.X;$('x-slider').value=s.x;$('show-map').checked=s.showMap;$('show-map').disabled=s.mapLocked||!s.power;
  for(const b of $('y-options').children){const y=+b.dataset.y,done=hasY(s.points[s.level],y);b.setAttribute('aria-pressed',String(Math.abs(y-s.y)<1e-8));b.classList.toggle('recorded',done);b.title=(y===0||y===g.Y?'Обов’язкова крайня координата. ':'Рекомендована координата. ')+(done?'Точку записано.':'Точку не записано.');}
  $('show-guides').checked=s.showGuides;$('show-band').checked=s.showBand;$('show-band').disabled=!complete(s.points);$('show-tape').checked=s.showTape;$('show-tape').disabled=!s.D;
  const E=s.reading,ok=Number.isFinite(E)&&Math.abs(E-target(s.level))<=2;
  $('reading').textContent=fmt(E,1,1);$('target-info').textContent=`Заданий рівень: ${fmt(target(s.level))} лк · допуск ±2 лк`+(ok?' · У межах допуску':'');$('target-info').classList.toggle('good',ok);$('mark').disabled=!ok||complete(s.points)||hasY(s.points[s.level],s.y);
  $('distance').textContent=fmt(s.tape,2,2)+' м';$('saved-distance').textContent=fmt(tape,2,2)+' м';$('read-tape').disabled=!s.D;$('read-tape').textContent=s.showTape?'Вимкнути рулетку':'Увімкнути рулетку';$('record-tape').disabled=!Number.isFinite(s.tape);$('go-calc').hidden=!(complete(s.points)&&Number.isFinite(tape));
  if(!prev||JSON.stringify(prev.points)!==JSON.stringify(s.points)||!same(prev.D,s.D))journal(s);
  if(!prev||prev.power!==s.power||prev.x!==s.x||prev.y!==s.y||prev.level!==s.level)$('status').textContent=!s.power?'Увімкніть світильник для початку досліду.':complete(s.points)?'':hasY(s.points[s.level],s.y)?'Цю точку вже записано. Оберіть наступну.':ok?'Запишіть знайдену точку.':'Змінюйте x до заданого рівня.';
  if(!s.D)$('tape-status').textContent='';updateProgress(s);
 }
 function apply(p,{save=true}={}){try{const s=stand.setParameters(p);if(save)persist(s);return s;}catch(e){$('status').textContent=e.message;return null;}}
 function setVariant(id){if(!valid(id))return;variant=id;g=variants.find(v=>v.id===id).params;last=null;showParams();const config=restore();$('variant-number').value=id;$('variant-status').textContent='Варіант №'+id;const s=apply(config);if(s){writeSaved(prefix+'variant',variant);const url=new URL(location.href);if(url.searchParams.has('variant')){url.searchParams.set('variant',id);history.replaceState(history.state,'',url);}stand.resetCamera();}}
 for(const v of variants)$('variant-number').add(new Option(v.id,v.id));$('variant-number').value=variant;$('variant-status').textContent='Варіант №'+variant;showParams();
 const config=restore();stand=createLR3Stand($('stand'),{...config,onChange:s=>{sync(s);},onError:()=>{$('status').textContent='3D-відображення недоступне. Перевірте підтримку WebGL.';}});sync(stand.getState());
 $('variant-form').onsubmit=e=>{e.preventDefault();setVariant(Number($('variant-number').value));};
 $('power').onchange=e=>apply({power:e.target.checked,...(!e.target.checked?{showMap:false}:{})});$('level').onchange=e=>{const level=Number(e.target.value),s=stand.getState();apply({...searchPatch({level,y:missing(s.points[level])[0]??recommended()[0]}),showSearchLine:!complete(s.points)});};
 $('position-form').onsubmit=e=>{e.preventDefault();apply({x:$('x').valueAsNumber});};
 $('x-slider').oninput=e=>apply({x:Number(e.target.value)},{save:false});$('x-slider').onchange=()=>persist(stand.getState());
 for(const [id,k]of [['show-map','showMap'],['show-guides','showGuides'],['show-band','showBand'],['show-tape','showTape']])$(id).onchange=e=>apply({[k]:e.target.checked});
 for(const b of root.querySelectorAll('[data-view]'))b.onclick=()=>stand.setView(b.dataset.view);
 $('stand').addEventListener('lr3camerachange',e=>{for(const b of root.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===e.detail.mode));});
 $('zoom-in').onclick=()=>stand.zoomBy(1/1.16);$('zoom-out').onclick=()=>stand.zoomBy(1.16);$('reset-camera').onclick=()=>stand.resetCamera();
 $('mark').onclick=()=>{try{
  const s=stand.getState();if(complete(s.points)||hasY(s.points[s.level],s.y)||!Number.isFinite(s.reading)||Math.abs(s.reading-target(s.level))>2)return;
  let n=stand.markPoint();const ready=complete(n.points),task=nextTask(n);
  n=stand.setParameters({D:null,showTape:false,showBand:ready,mapLocked:true,showMap:false,...(!ready&&task?searchPatch(task):{showSearchLine:!ready})});
  if(persist(n))$('status').textContent=ready||task?'':'Перевірте записані точки.';
 }catch(e){$('status').textContent=e.message;}};
 $('next-required').onclick=()=>{
  const s=stand.getState();
  if(complete(s.points)){$('point-d').scrollIntoView({block:'center',behavior:'smooth'});$('point-d').focus({preventScroll:true});return;}
  const task=nextTask(s);if(!task)return;apply(searchPatch(task));stand.setView('top');
 };
 $('point-d').onchange=e=>{if(!e.target.value)return apply({D:null,showTape:false,mapLocked:true,showMap:false});const [l,y]=e.target.value.split(':').map(Number),s=stand.getState();if(!complete(s.points))return;try{stand.selectD(l,y);apply({showTape:false,showSearchLine:false,mapLocked:!Number.isFinite(tape),showMap:false});$('tape-status').textContent='';}catch(err){$('tape-status').textContent=err.message;}};
 $('read-tape').onclick=()=>{const s=stand.getState();if(s.D){apply({showTape:!s.showTape});if(!s.showTape)stand.setView('side');}};
 $('record-tape').onclick=()=>{const s=stand.getState();if(!s.D||!Number.isFinite(s.tape))return;tape=s.tape;const n=apply({mapLocked:false},{save:false});$('tape-status').textContent=n&&persist(n)?'':'Не вдалося зберегти відстань.';};
 $('go-calc').onclick=()=>document.querySelector('[data-stage="calculations"]').click();
 $('go-stand').onclick=()=>$('stand').scrollIntoView({block:'center',behavior:'smooth'});
 $('clear').onclick=()=>{if(confirm('Очистити результати вимірювань для цього варіанта?')){const s=apply({points:[[],[]],D:null,showTape:false,showBand:false,mapLocked:true,showMap:false,...searchPatch({level:0,y:0})},{save:false});if(s&&persist(s))$('status').textContent='Таблиці очищено.';}};
 $('export-csv').onclick=()=>{const s=stand.getState(),rows=[['Лабораторна робота №3'],['Варіант',variant],['Модель освітленості','Навчальна косинусна модель'],['X, м','Y, м','h, м','d, м','ℓ, м','φ, °','Sл, м²','E1, лк','E2, лк'],[g.X,g.Y,g.h,g.d,g.arm,g.phi,g.bulb,g.E1,g.E2].map(v=>fmt(v,6)),['Рівень, лк','№','x, м','y, м','E′, лк'],...s.points.flatMap((list,l)=>[...list].sort((a,b)=>a.y-b.y).map((p,i)=>[target(l),i+1,fmt(p.x,3,3),fmt(p.y,4),fmt(p.E,1,1)])),['Точка Д: рівень, лк','x, м','y, м','R, м'],s.D?[target(s.D.level),fmt(s.D.x,3,3),fmt(s.D.y,4),Number.isFinite(tape)?fmt(tape,2,2):'']:[]];downloadCsv(rows, `LR3_variant${variant}_measurements_cosine3.csv`);};
 writeSaved(prefix+'variant',variant);
 return {snapshot:()=>({variant,g:structuredClone(g),cs:stand.getState().points,D:stand.getState().D,tape}),refresh:()=>stand.renderNow()};
}
