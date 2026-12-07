import {downloadCsv} from '../../common/js/report-export.js';
import { variants } from './data.js';
import { illuminanceAt } from './model.js';
import { angles, positions } from './calculation.js';
import { initializeStand } from './stand.js';
import { readSaved, writeSaved } from '../../common/js/storage.js';

export function initializeExperiment(root) {
  const get=id=>root.querySelector('#'+id);
  const prefix='lighting:rebuild:lab01:';
  const validId=n=>variants.some(v=>v.id===n);
  const urlId=Number(new URLSearchParams(location.search).get('variant'));
  const savedId=Number(readSaved(prefix+'variant',1));
  let variant=validId(urlId)?urlId:validId(savedId)?savedId:1;
  let setup=variants.find(v=>v.id===variant).params;
  let angle=0, pending=null, readings=new Map(), cache=new Map();
  const number=new Intl.NumberFormat('uk-UA',{maximumFractionDigits:3});
  const lux=new Intl.NumberFormat('uk-UA',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false});
  const signed=a=>`${a<0?'−':a>0?'+':''}${Math.abs(a)}°`;
  const select=get('variant-number');
  variants.forEach(v=>{const option=document.createElement('option');option.value=v.id;option.textContent=v.id;select.append(option);});
  const stand=initializeStand(root,setup);
  function save(){return writeSaved(prefix+'readings:'+variant,[...readings]);}
  function load(){
    const saved=readSaved(prefix+'readings:'+variant,[]);
    readings=new Map(Array.isArray(saved)?saved.filter(e=>Array.isArray(e)&&positions.includes(e[0])&&Number.isFinite(e[1])&&e[1]>=0):[]);
    cache=new Map();
  }
  function showParams(){
    get('parameters').replaceChildren(...[
      ['Розміри світної поверхні a × b',`${number.format(setup.a)} × ${number.format(setup.b)} м`],
      ['Висота h',`${number.format(setup.h)} м`],
      ['Кількість ламп n',`${setup.lampCount} шт.`],
      ['Світловий потік лампи Φ₁',`${number.format(setup.fluxPerLamp)} лм`]
    ].map(([label,value])=>{const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;div.append(dt,dd);return div;}));
  }
  function updateControls(){
    get('measure').disabled=!get('power').checked;
    get('record').disabled=!pending;
    get('next-position').disabled=readings.size===positions.length;
    get('export-csv').disabled=readings.size===0;
    get('clear').disabled=readings.size===0;
  }
  function resetMeter(){
    pending=null;get('reading').textContent='–';
    get('status').textContent=get('power').checked?'Зніміть показ для вибраного кута.':'Увімкніть світильник для початку досліду.';
    updateControls();
  }
  function selectAngle(a){
    angle=a;get('angle').value=String(a);get('angle-label').textContent=signed(a);
    resetMeter();stand.update(angle,get('power').checked);
    root.querySelectorAll('[data-angle]').forEach(b=>{const active=Number(b.dataset.angle)===angle;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));});
  }
  function cell(row,a,span=1){
    const td=row.insertCell();td.colSpan=span;
    const btn=document.createElement('button');btn.type='button';btn.dataset.angle=a;
    const value=readings.get(a);btn.textContent=value===undefined?'–':lux.format(value);
    btn.classList.toggle('filled',value!==undefined);btn.classList.toggle('selected',a===angle);
    btn.setAttribute('aria-pressed',String(a===angle));btn.setAttribute('aria-label',signed(a)+': '+(value===undefined?'показ не записано':lux.format(value)+' лк'));
    btn.onclick=()=>{selectAngle(a);get('angle').focus({preventScroll:true});};td.append(btn);
  }
  function renderJournal(){
    const body=get('journal');body.replaceChildren();
    for(const a of angles){const row=body.insertRow();const th=document.createElement('th');th.scope='row';th.textContent=a;row.append(th);if(a===0)cell(row,0,2);else{cell(row,a);cell(row,-a);}}
    get('journal-count').textContent=`${readings.size} із 17`;
    updateControls();
  }
  function applyVariant(n){
    if(!validId(n))return;
    variant=n;setup=variants.find(v=>v.id===variant).params;select.value=String(n);load();
    const ok=writeSaved(prefix+'variant',variant);const url=new URL(location.href);if(url.searchParams.has('variant')){url.searchParams.set('variant',variant);history.replaceState(history.state,'',url);}
    get('variant-status').textContent=ok?`Варіант №${variant}`:`Варіант №${variant}. Збереження у браузері недоступне.`;
    get('power').checked=false;stand.setSetup(setup);showParams();selectAngle(0);renderJournal();
  }
  get('variant-form').addEventListener('submit',e=>{e.preventDefault();applyVariant(Number(select.value));});
  get('power').addEventListener('change',()=>{resetMeter();stand.update(angle,get('power').checked);});
  get('angle').addEventListener('input',e=>selectAngle(Number(e.target.value)));
  get('measure').addEventListener('click',()=>{
    if(!get('power').checked)return;stand.finish();
    if(!cache.has(angle))cache.set(angle,Math.round(illuminanceAt(angle,setup)*100)/100);
    pending={angle,value:cache.get(angle)};get('reading').textContent=lux.format(pending.value);
    get('status').textContent='Показ знято. Запишіть його до таблиці.';updateControls();
  });
  get('record').addEventListener('click',()=>{
    if(!pending||pending.angle!==angle||!get('power').checked)return;
    readings.set(angle,pending.value);pending=null;const ok=save();renderJournal();
    get('status').textContent=(readings.size===17?'Таблицю заповнено.':'Показ записано до таблиці.')+(ok?'':' Збереження у браузері недоступне.');
  });
  get('next-position').addEventListener('click',()=>{const i=positions.indexOf(angle),next=[...positions.slice(i+1),...positions.slice(0,i+1)].find(a=>!readings.has(a));if(next!==undefined)selectAngle(next);});
  get('clear').addEventListener('click',()=>{if(!confirm('Очистити результати вимірювань для цього варіанта?'))return;readings.clear();const ok=save();selectAngle(0);renderJournal();if(!ok)get('status').textContent='Не вдалося зберегти очищення у браузері.';});
  get('export-csv').addEventListener('click',()=>{
    const v=a=>readings.has(a)?lux.format(readings.get(a)):'';
    const rows=[['Лабораторна робота №1'],['Номер варіанта',variant],['Таблиця 1.2. Результати вимірювань'],['Кут, °','Освітленість +α, лк','Освітленість −α, лк'],...angles.map(a=>[a,v(a),v(-a)])];
    downloadCsv(rows, `LR1_variant${variant}_measurements.csv`);
  });
  applyVariant(variant);
  return { snapshot:()=>({variant,setup,readings:new Map(readings)}), refresh:()=>stand.update(angle,get('power').checked,false) };
}
