import {downloadCsv} from '../../common/js/report-export.js';
import {variants} from './data.js';
import {createLR2Stand} from './stand-3d.js';
import {readSaved,writeSaved} from '../../common/js/storage.js';

export function initializeExperiment(root){
 const get=id=>root.querySelector('#'+id),prefix='lighting:rebuild:lab02:';
 const valid=id=>variants.some(v=>v.id===id),urlId=Number(new URLSearchParams(location.search).get('variant')),savedId=Number(readSaved(prefix+'variant',1));
 let variant=valid(urlId)?urlId:valid(savedId)?savedId:1,setup=variants.find(v=>v.id===variant).params;
 let readings=new Map(),pending=null,lastKey='',lastState=null;
 const fmt=(v,d=4)=>Number.isFinite(v)?v.toLocaleString('uk-UA',{maximumFractionDigits:d,useGrouping:false}):'–';
 const lux=v=>Number.isFinite(v)?v.toLocaleString('uk-UA',{minimumFractionDigits:1,maximumFractionDigits:1,useGrouping:false}):'–';
 const pointName=id=>id?'A'+['₁','₂','₃','₄','₅'][Number(id.slice(1))-1]:'A';
 const points=()=>setup.points.map((p,i)=>({...p,id:'A'+(i+1)}));
 // Допустимі межі координат фотоелемента.
 const board=()=>({xMin:0,xMax:setup.H*.75,yMin:0,yMax:setup.H*.12});
 const configuration=()=>({H:setup.H,points:points(),board:board(),activePoint:'A1',power:false});
 const status=text=>get('status').textContent=text;
 const readingKey=()=>prefix+'readings:nomogram-v2:'+variant;
 const save=()=>writeSaved(readingKey(),[...readings]);
 function load(){const r=readSaved(readingKey(),[]);readings=new Map(Array.isArray(r)?r.filter(e=>Array.isArray(e)&&/^A[1-5]$/.test(e[0])&&Number.isFinite(e[1])&&e[1]>=0):[]);}
 function showParams(){get('parameters').replaceChildren(...[
  ['Висота H',fmt(setup.H)+' м'],['Джерело світла','AR-111'],['Номінальна потужність лампи','50 Вт'],['Номінальна напруга лампи','12 В']
 ].map(([k,v])=>{const el=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;el.append(dt,dd);return el;}));}
 function actualPoint(s){return s.points.find(p=>Math.abs(p.x-s.x)<1e-8&&Math.abs(p.y-s.y)<1e-8)?.id??null;}
 function updateControls(s){const id=actualPoint(s);get('measure').disabled=!s.power||!id||!Number.isFinite(s.reading?.E);get('record').disabled=!pending||pending.variant!==variant||pending.id!==id||!s.power;get('next-position').disabled=readings.size===5;get('clear').disabled=!readings.size;get('export-csv').disabled=!readings.size;}
 function renderJournal(s){const selected=actualPoint(s),body=get('journal');body.replaceChildren();for(const p of points()){const row=body.insertRow(),th=document.createElement('th'),b=document.createElement('button');th.scope='row';b.type='button';b.textContent=pointName(p.id);b.setAttribute('aria-pressed',String(selected===p.id));b.onclick=()=>selectPoint(p.id);th.append(b);row.append(th);row.classList.toggle('selected',selected===p.id);for(const v of [p.x,p.y,setup.H])row.insertCell().textContent=fmt(v);const cell=row.insertCell();cell.textContent=lux(readings.get(p.id));cell.classList.toggle('filled',readings.has(p.id));}get('journal-count').textContent=readings.size+' із 5';const legacy=readSaved(prefix+'readings:'+variant,[]);get('measurement-update').hidden=!(Array.isArray(legacy)&&legacy.length>0&&readings.size<5);updateControls(s);}
 function resetMessage(s){status(!s.power?'Увімкніть прожектор для початку досліду.':!Number.isFinite(s.reading?.E)?'Точка поза областю номограми. Показ люксметра не визначено.':!actualPoint(s)?'Виберіть одну з п’яти дослідних точок для запису.':'Зніміть показ для вибраної точки.');}
 function sync(s){lastState=s;const id=actualPoint(s),key=[variant,s.H,s.x,s.y,s.power].join(':');if(key!==lastKey){lastKey=key;pending=null;get('reading').textContent='–';resetMessage(s);}
  get('power').checked=s.power;get('lamp-state').textContent=s.power?'Увімкнено':'Вимкнено';get('lamp-state').classList.toggle('on',s.power);
  get('x').value=s.x;get('y').value=s.y;get('x').max=s.board.xMax;get('y').max=s.board.yMax;get('point').value=id??'';get('meter-title').textContent='Люксметр · '+(id?'точка '+pointName(id):'вільне положення');
  for(const [el,k] of [['show-field','showField'],['show-guides','showGuides'],['show-points','showPoints']])get(el).checked=s[k];
  get('field-legend').hidden=!s.field.visible||s.field.max===null;get('legend-mid').textContent=fmt(s.field.max/2,1);get('legend-max').textContent=fmt(s.field.max,1);get('missing-key').hidden=!s.field.missing;
  get('geometry-readout').hidden=!s.showGuides;get('geometry-readout').replaceChildren(...[['H',s.H,'м'],['OA',s.geometry.OA,'м'],['CA',s.geometry.CA,'м'],['α',s.geometry.alpha,'°']].map(([k,v,u])=>{const e=document.createElement('span');e.textContent=k+' = '+fmt(v,3)+' '+u;return e;}));
  renderJournal(s);
 }
 function pointOptions(){const free=new Option('Вільне положення','');free.disabled=true;get('point').replaceChildren(free,...points().map(p=>new Option(pointName(p.id)+' · ('+fmt(p.x)+'; '+fmt(p.y)+') м',p.id)));}
 function apply(p){try{return stand.setParameters(p);}catch(e){status(e.message);return null;}}
 function selectPoint(id){if(id)apply({activePoint:id});else apply({activePoint:null});}
 function applyVariant(id){if(!valid(id))return;variant=id;setup=variants.find(v=>v.id===id).params;pending=null;lastKey='';get('reading').textContent='–';get('variant-number').value=String(id);load();pointOptions();showParams();const ok=writeSaved(prefix+'variant',id);const url=new URL(location.href);if(url.searchParams.has('variant')){url.searchParams.set('variant',id);history.replaceState(history.state,'',url);}get('variant-status').textContent='Варіант №'+id+(ok?'':'. Збереження у браузері недоступне.');const s=apply(configuration());if(s){sync(s);resetMessage(s);}}
 for(const v of variants)get('variant-number').add(new Option(String(v.id),String(v.id)));
 pointOptions();load();showParams();
 const stand=createLR2Stand(get('stand'),{...configuration(),onChange:sync,onError:()=>status('3D-відображення недоступне. Перевірте підтримку WebGL. Координати можна вибрати у списку.')});
 get('variant-form').onsubmit=e=>{e.preventDefault();applyVariant(Number(get('variant-number').value));};
 get('point').onchange=e=>selectPoint(e.target.value);
 get('position-form').onsubmit=e=>{e.preventDefault();const x=Number(get('x').value),y=Number(get('y').value),match=points().find(p=>Math.abs(p.x-x)<1e-8&&Math.abs(p.y-y)<1e-8);apply(match?{activePoint:match.id}:{x,y});};
 get('power').onchange=e=>apply({power:e.target.checked});
 for(const [el,k]of [['show-field','showField'],['show-guides','showGuides'],['show-points','showPoints']])get(el).onchange=e=>apply({[k]:e.target.checked});
 for(const b of root.querySelectorAll('[data-view]'))b.onclick=()=>stand.setView(b.dataset.view);
 get('stand').addEventListener('lr2camerachange',e=>{for(const b of root.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===e.detail.mode));});
 get('reset-camera').onclick=()=>stand.resetCamera();get('zoom-in').onclick=()=>stand.zoomBy(1/1.15);get('zoom-out').onclick=()=>stand.zoomBy(1.15);
 get('measure').onclick=()=>{const s=stand.getState(),id=actualPoint(s),value=s.reading?.E;if(!s.power||!id||!Number.isFinite(value))return;pending={variant,id,value};get('reading').textContent=lux(value);status('Показ знято. Запишіть його до таблиці.');updateControls(s);};
 get('record').onclick=()=>{const s=stand.getState(),id=actualPoint(s);if(!pending||pending.variant!==variant||pending.id!==id||!s.power)return;readings.set(id,pending.value);pending=null;const ok=save();renderJournal(s);status((readings.size===5?'Таблицю заповнено.':'Показ записано до таблиці.')+(ok?'':' Збереження у браузері недоступне.'));};
 get('next-position').onclick=()=>{const s=stand.getState(),ps=points(),i=ps.findIndex(p=>p.id===actualPoint(s)),next=[...ps.slice(i+1),...ps.slice(0,i+1)].find(p=>!readings.has(p.id));if(next)selectPoint(next.id);};
 get('clear').onclick=()=>{if(!confirm('Очистити результати вимірювань для цього варіанта?'))return;readings.clear();pending=null;get('reading').textContent='–';const ok=save();selectPoint('A1');renderJournal(stand.getState());status(ok?'Таблицю очищено.':'Таблицю очищено, але збереження у браузері недоступне.');};
 get('export-csv').onclick=()=>{const rows=[['Лабораторна робота №2'],['Номер варіанта',variant],['Таблиця 2.2. Результати вимірювань'],['Точка','x, м','y, м','H, м','E′, лк'],...points().map(p=>[p.id,fmt(p.x),fmt(p.y),fmt(setup.H),readings.has(p.id)?lux(readings.get(p.id)):''])];downloadCsv(rows, `LR2_variant${variant}_measurements.csv`);};
 applyVariant(variant);
 return {snapshot:()=>({variant,setup,readings:new Map(readings)}),refresh:()=>stand.renderNow()};
}
