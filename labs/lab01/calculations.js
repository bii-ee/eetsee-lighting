import {downloadCsv} from '../../common/js/report-export.js';
import { positions, sourceValues, horizontalAt } from './calculation.js';
import { drawConstruction } from './diagrams.js';
import { createCoefficientPlots } from './coefficient-plots.js';
import { readSaved, writeSaved } from '../../common/js/storage.js';

const format=(n,d=6)=>new Intl.NumberFormat('uk-UA',{maximumFractionDigits:d,useGrouping:false}).format(n);
// Округлення лише для відображення; щонайменше чотири значущі цифри для малих коефіцієнтів.
const precision=(n,min=3)=>n===0?min:Math.max(min, Math.min(10, 3-Math.floor(Math.log10(Math.abs(n)))));
const formatQ=n=>format(n,precision(n));
const signed=a=>`${a<0?'−':a>0?'+':''}${Math.abs(a)}°`;
const parse=s=>/^\d+(?:[.,]\d+)?$/.test(s.trim())?Number(s.trim().replace(',','.')):NaN;
const near=(x,y,t)=>Number.isFinite(x)&&x>=0&&Math.abs(x-y)<=t;
const qValid=(x,y)=>near(x,y,Math.max(0.000002,Math.abs(y)*0.005));
const eValid=(x,y)=>near(x,y,Math.max(0.05,Math.abs(y)*0.002));
export function initializeCalculations(root,getExperiment){
  const get=id=>root.querySelector('#'+id);
  const select=get('calc-angle'), slider=get('calc-angle-range');
  positions.forEach(a=>{const option=document.createElement('option');option.value=a;option.textContent=signed(a);select.append(option);});
  let variant,setup,readings=new Map(),records={},angle=0,result,source,part=0;
  const key=()=>`lighting:rebuild:lab01:calculations:${variant}`;
  const feedback=(id,message,ok=false)=>{const el=get(id);el.textContent=message;el.className=ok?'calc-success':'calc-error';};
  const save=()=>writeSaved(key(),records);
  let plotMode='parallel';
  const plots=createCoefficientPlots(get('coefficient-plots'),i=>{part=i;syncPlot();},mode=>{plotMode=mode;updateJump();},transferQ);
  const qIds={parallel:['q-large','q-small'],perpendicular:['qp-large','qp-small']};
  function transferQ(mode,indices,q){
    if(!result||!Number.isFinite(q))return;
    let changed=false;
    for(const i of indices){const el=get(qIds[mode][i]),v=formatQ(q);if(parse(el.value)!==parse(v)){el.value=v;changed=true;}}
    if(changed){get(mode==='parallel'?'e-parallel':'e-horizontal').value='';feedback(mode==='parallel'?'calc-feedback':'horizontal-feedback','',true);}
    if(mode==='perpendicular')get('horizontal-form').closest('details').open=true;
    updateTransfer();
  }
  function updateJump(){
    const button=get('iso-to-calculation');
    if(!result){button.disabled=true;return;}
    const expected=plotMode==='parallel'?[result.largeQ,result.smallQ]:[result.largeQPerp,result.smallQPerp];
    button.disabled=!qIds[plotMode].every((id,i)=>qValid(parse(get(id).value),expected[i]));
  }
  get('iso-to-calculation').onclick=()=>{
    const isPerp=plotMode==='perpendicular',form=get(isPerp?'horizontal-form':'calc-form');
    if(isPerp)form.closest('details').open=true;
    form.scrollIntoView({block:'center'});get(isPerp?'e-horizontal':'e-parallel').focus({preventScroll:true});
  };
  function updateTransfer(){
    if(!result||!source)return;
    const q1=parse(get('q-large').value),q2=parse(get('q-small').value),p1=parse(get('qp-large').value),p2=parse(get('qp-small').value);
    const valid=(x,y)=>qValid(x,y)?x:null;
    plots.setCollected({parallel:[valid(q1,result.largeQ),valid(q2,result.smallQ)],perpendicular:[valid(p1,result.largeQPerp),valid(p2,result.smallQPerp)]});
    const op=result.operation==='subtract'?'−':'+';
    const term=(v,label)=>Number.isFinite(v)?format(v,10):`<i>q</i><sub>${label}</sub>`;
    get('calc-substitution').innerHTML=`<i>E</i><sub>∥</sub> = ${format(source.exitance,2)} · (${term(q1,'вел')} ${op} ${term(q2,'мал')}) / 100, лк`;
    const r=records[angle],e=Number.isFinite(r?.parallel)?format(r.parallel,6):'<i>E</i><sub>∥</sub>';
    get('horizontal-substitution').innerHTML=`<i>E</i><sub>гор</sub> = ${e} · cos ${Math.abs(angle)}° + (${format(source.exitance,2)} / 100) · sin ${Math.abs(angle)}° · (${term(p1,'⊥ вел')} − ${term(p2,'⊥ мал')}), лк`;
    get('calc-q-status').textContent=`Зчитано коефіцієнтів: ${Number(qValid(q1,result.largeQ))+Number(qValid(q2,result.smallQ))} із 2`;
    updateJump();
  }
  for(const id of [...qIds.parallel,...qIds.perpendicular])get(id).addEventListener('input',updateTransfer);
  function syncPlot(){if(!result)return;plots.setLab(['Великий прямокутник',result.operation==='subtract'?'Уявне продовження':result.operation==='edge'?'Нульова частина':'Малий прямокутник'],result,part,signed(angle));}
  function setSource(){
    const cells=[['Площа S = a · b',`${format(source.area)} м²`],['Світловий потік Φ = n · Φ₁',`${format(source.flux,2)} лм`],['Світність M = Φ / S',`${format(source.exitance,2)} лм/м²`],['Висота h',`${format(setup.h)} м`]];
    get('calc-source').replaceChildren(...cells.map(([name,value])=>{const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;div.append(dt,dd);return div;}));
  }
  function showAngle(a){
    plots.resetReading();angle=a;select.value=String(a);slider.value=String(a);get('calc-angle-value').textContent=signed(a);slider.setAttribute('aria-valuetext',signed(a));part=0;result=horizontalAt(a,setup);
    const measured=readings.get(a);
    get('calc-measured').textContent=measured===undefined?'Вимірювання для цього кута ще не записано.':`Показ люксметра: ${format(measured,2)} лк`;
    const subtract=result.operation==='subtract',edge=result.operation==='edge';
    get('calc-case').textContent=subtract?'Проєкція M лежить за межами світної поверхні. Від внеску великого прямокутника віднімаємо внесок уявного продовження.':edge?'Проєкція M лежить на кромці. Внесок малого прямокутника дорівнює нулю.':a===0?'Проєкція M збігається з N. Додаємо внески двох рівних половин.':'Проєкція M лежить у межах світної поверхні. Додаємо внески двох прямокутників.';
    get('small-key-label').textContent=subtract?'Уявне продовження':'Малий прямокутник';
    get('small-key-label').parentElement.classList.toggle('virtual-key',subtract);
    const rows=[["Відстань h′, м","h · cos |α|",result.hPrime],['Зміщення d, м','h · sin |α|',result.shift],['Ширина bвел, м','b / 2 + d',result.largeWidth],['Ширина bмал, м','|b / 2 − d|',result.smallWidth],['p₁','a / h′',result.p1],['p₂ вел','bвел / h′',result.largeP2],['p₂ мал','bмал / h′',result.smallP2]];
    const body=get('calc-geometry');body.replaceChildren();rows.forEach(row=>{const tr=body.insertRow();row.forEach((v,i)=>{const td=tr.insertCell();if(i===2){const ratio=row[0].startsWith('p');td.textContent=ratio?format(v,precision(v,4)):new Intl.NumberFormat('uk-UA',{minimumFractionDigits:3,maximumFractionDigits:3,useGrouping:false}).format(v);}else{td.innerHTML=v.replace(/bвел/g,'b<sub>вел</sub>').replace(/bмал/g,'b<sub>мал</sub>').replace(/p₂ вел/g,'p₂<sub>вел</sub>').replace(/p₂ мал/g,'p₂<sub>мал</sub>');}});});
    const op=subtract?'−':'+';
    get('calc-formula').innerHTML=`<i>E</i><sub>∥</sub> = <i>M</i> · (<i>q</i><sub>вел</sub> ${op} <i>q</i><sub>мал</sub>) / 100`;
    get('calc-substitution').innerHTML=`<i>E</i><sub>∥</sub> = ${format(source.exitance,2)} · (<i>q</i><sub>вел</sub> ${op} <i>q</i><sub>мал</sub>) / 100, лк`;
    get('calc-small-input-label').innerHTML=`${subtract?'Уявне продовження':edge?'Нульова частина':'Малий прямокутник'}: <i>q</i><sub>мал</sub>, %`;
    drawConstruction(get('construction'),a,result,setup);syncPlot();plots.setMode('parallel');
    const r=records[a]||{};
    for(const [id,prop] of [['q-large','qLarge'],['q-small','qSmall'],['e-parallel','parallel'],['qp-large','qpLarge'],['qp-small','qpSmall'],['e-horizontal','horizontal']])get(id).value=Number.isFinite(r[prop])?format(r[prop],10):'';
    feedback('calc-feedback',r.parallel!==undefined?'Розрахунок записано.':'',true);feedback('horizontal-feedback',r.horizontal!==undefined?'Розрахунок записано.':'',true);
    updateTransfer();renderResults();
  }
  function renderResults(){
    const body=get('calc-results');body.replaceChildren();
    for(const a of positions){const r=records[a]||{},tr=body.insertRow(),td=tr.insertCell(),b=document.createElement('button');b.type='button';b.className='control calc-angle-cell';b.textContent=signed(a);b.setAttribute('aria-pressed',String(a===angle));b.onclick=()=>{showAngle(a);get('calc-angle').closest('section').scrollIntoView({block:'start'});};td.append(b);for(const [v,d] of [[readings.get(a),2],[r.qLarge,null],[r.qSmall,null],[r.parallel,2],[r.horizontal,2]])tr.insertCell().textContent=Number.isFinite(v)?(d===null?formatQ(v):format(v,d)):'–';}
    const n=positions.filter(a=>Number.isFinite(records[a]?.parallel)).length;get('calc-count').textContent=`${n} із 17`;get('calc-next').disabled=n===17;get('calc-next-bottom').disabled=n===17;get('calc-clear').disabled=n===0;get('calc-export').disabled=n===0;
  }
  get('calc-form').addEventListener('submit',event=>{
    event.preventDefault();const qLarge=parse(get('q-large').value),qSmall=parse(get('q-small').value),parallel=parse(get('e-parallel').value);
    if(!qValid(qLarge,result.largeQ)||!qValid(qSmall,result.smallQ)){feedback('calc-feedback','Перевірте коефіцієнти q для обох прямокутників за номограмою.');return;}
    const expected=source.exitance*(qLarge+(result.operation==='subtract'?-qSmall:qSmall))/100;
    if(!eValid(parallel,expected)){feedback('calc-feedback','Перевірте підстановку коефіцієнтів та формулу освітленості.');return;}
    // Зміна основного розрахунку робить попередній додатковий розрахунок неактуальним.
    const prev=records[angle];records[angle]={...(prev&&prev.qLarge===qLarge&&prev.qSmall===qSmall&&prev.parallel===parallel?prev:{}),qLarge,qSmall,parallel};
    if(records[angle].horizontal===undefined){get('e-horizontal').value='';feedback('horizontal-feedback','',true);}
    const ok=save();feedback('calc-feedback',ok?'Розрахунок правильний і записаний.':'Розрахунок правильний. Збереження у браузері недоступне.',true);updateTransfer();renderResults();
  });
  get('horizontal-form').addEventListener('submit',event=>{
    event.preventDefault();const r=records[angle];if(!Number.isFinite(r?.parallel)){feedback('horizontal-feedback','Спочатку запишіть розрахунок для паралельної площини.');return;}
    const qpLarge=parse(get('qp-large').value),qpSmall=parse(get('qp-small').value),horizontal=parse(get('e-horizontal').value);
    if(!qValid(qpLarge,result.largeQPerp)||!qValid(qpSmall,result.smallQPerp)){feedback('horizontal-feedback','Перевірте коефіцієнти за номограмою перпендикулярних площин.');return;}
    const t=Math.abs(angle)*Math.PI/180,expected=r.parallel*Math.cos(t)+source.exitance/100*Math.sin(t)*(qpLarge-qpSmall);
    if(!eValid(horizontal,expected)){feedback('horizontal-feedback','Перевірте проєкцію та поправку для горизонтальної площини.');return;}
    Object.assign(r,{qpLarge,qpSmall,horizontal});const ok=save();feedback('horizontal-feedback',ok?'Розрахунок правильний і записаний.':'Розрахунок правильний. Збереження у браузері недоступне.',true);renderResults();
  });
  get('show-perp').onclick=()=>{plots.setMode('perpendicular');get('coefficient-plots').scrollIntoView({block:'start'});};
  select.onchange=()=>showAngle(Number(select.value));
  slider.oninput=()=>showAngle(Number(slider.value));
  function nextAngle(){const i=positions.indexOf(angle);const next=[...positions.slice(i+1),...positions.slice(0,i+1)].find(a=>!Number.isFinite(records[a]?.parallel));if(next!==undefined){showAngle(next);return true;}return false;}
  get('calc-next').onclick=nextAngle;
  get('calc-next-bottom').onclick=()=>{if(nextAngle())get('calc-angle').closest('section').scrollIntoView({block:'start'});};
  get('calc-clear').onclick=()=>{if(confirm('Очистити розрахунки для цього варіанта?')){records={};const ok=save();showAngle(angle);if(!ok)feedback('calc-feedback','Не вдалося зберегти очищення у браузері.');}};
  get('calc-export').onclick=()=>{const cell=(n,d)=>Number.isFinite(n)?format(n,d):'';const rows=[['Лабораторна робота №1'],['Номер варіанта',variant],['α, °','Виміряно, лк','qвел, %','qмал, %','E паралельна, лк','q перп. вел, %','q перп. мал, %','E горизонтальна, лк'],...positions.map(a=>{const r=records[a]||{};return [a,cell(readings.get(a),2),cell(r.qLarge,10),cell(r.qSmall,10),cell(r.parallel,6),cell(r.qpLarge,10),cell(r.qpSmall,10),cell(r.horizontal,6)];})];downloadCsv(rows, `LR1_variant${variant}_calculations.csv`);};
  let width=0;new ResizeObserver(([entry])=>{const w=entry.contentRect.width;if(w>0&&w!==width&&result){width=w;drawConstruction(get('construction'),angle,result,setup);}}).observe(get('construction'));
  return {snapshot(id){return variant===id?structuredClone(records):undefined;},refresh(){const snapshot=getExperiment();const changed=variant!==snapshot.variant;variant=snapshot.variant;setup=snapshot.setup;readings=snapshot.readings;source=sourceValues(setup);if(changed){const stored=readSaved(key(),{});records=stored&&typeof stored==='object'&&!Array.isArray(stored)?stored:{};angle=0;}get('calc-variant').textContent=`Варіант №${variant}`;setSource();showAngle(angle);}};
}
