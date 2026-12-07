import {downloadCsv} from '../../common/js/report-export.js';
import {calc,intensity} from './photometry/model.js';
import {readSaved,writeSaved} from '../../common/js/storage.js';
import {drawBeta,betaLegend,drawIntensity,drawGeometry} from './calculation-plots.js';
const prefix='lighting:rebuild:lab02:calculations:';
const fmt=(v,d=4)=>Number.isFinite(v)?v.toLocaleString('uk-UA',{maximumFractionDigits:d,useGrouping:false}):'–';
const fixed=(v,d)=>Number.isFinite(v)?v.toLocaleString('uk-UA',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:false}):'–';
const rnd=(v,d)=>Number(v.toFixed(d));
const pointName=i=>'A'+['₁','₂','₃','₄','₅'][i];
const parse=s=>s.trim()===''?NaN:Number(s.trim().replace(',','.'));
export function initializeCalculations(root,getExperiment){
 const get=id=>root.querySelector('#c-'+id);let exp,active=0,a,records=new Map(),variant=null,beta=null,I=null,betaPending=false,iPending=false,full=false,zoom=1;
 const save=()=>writeSaved(prefix+variant,[...records]);
 const geometry=i=>{const p=exp.setup.points[i];return calc(p.x,p.y,exp.setup.H);};
 const expected=()=>beta===null||I===null?null:calc(a.x,a.y,a.H,{beta,I}).E;
 const feedback=(msg='',kind='')=>{get('feedback').textContent=msg;get('feedback').className='c-feedback '+kind;};
 function loadRecords(){const r=readSaved(prefix+variant,[]);records=new Map(Array.isArray(r)?r.filter(e=>Array.isArray(e)&&/^A[1-5]$/.test(e[0])&&e[1]&&[e[1].beta,e[1].I,e[1].E].every(Number.isFinite)&&e[1].beta>=0&&e[1].beta<=5&&e[1].I>=0&&e[1].I<=1550&&e[1].E>=0):[]);}
 const key=i=>'A'+(i+1);
 function choose(i,scroll=false){active=i;zoom=1;a=geometry(i);const r=records.get(key(i));beta=r?.beta??null;I=r?.I??null;betaPending=false;iPending=false;get('result').value=r?fmt(r.E,2):'';feedback();render();if(scroll)get('point').scrollIntoView({behavior:'smooth',block:'center'});}
 function render(){const reading=exp.readings.get(key(active));get('variant').textContent='Варіант №'+variant;get('point').value=String(active);get('reading').textContent=Number.isFinite(reading)?'Показ люксметра E′: '+fmt(reading,1)+' лк':'Вимірювання для цієї точки ще не записано.';
 get('params').replaceChildren(...[['Висота H',fmt(a.H)+' м'],['Координата x',fmt(a.x)+' м'],['Координата y',fmt(a.y)+' м'],['Коефіцієнт запасу k','1,5']].map(([k,v])=>{const d=document.createElement('div');d.innerHTML=`<dt>${k}</dt><dd>${v}</dd>`;return d;}));
 drawGeometry(get('geometry'),a,pointName(active),exp.setup.points,active);
 for(const [i,b] of [...get('geometry-points').children].entries())b.setAttribute('aria-pressed',String(i===active));
 get('geometry-table').innerHTML=[['Відстань OA, м','√(x² + y²)',fmt(a.OA)],['Відстань CA, м','√(H² + OA²)',fmt(a.L)],['Кут α, °','arctg(OA/H)',fixed(a.alpha,2)],['cos α','H / CA',fixed(a.H/a.L,6)],['Відношення x/H','x / H',fixed(a.rx,4)],['Відношення y/H','y / H',fixed(a.ry,4)]].map(r=>'<tr>'+r.map(v=>`<td>${v}</td>`).join('')+'</tr>').join('');
 renderPlots();renderForm();renderTable();}
 function renderPlots(){const supported=a.automatic!==null;get('beta-coords').innerHTML=`<span>x/H = <strong>${fixed(a.rx,4)}</strong></span><span>y/H = <strong>${fixed(a.ry,4)}</strong></span>`;
 get('beta-status').textContent=!supported?'Точка поза областю номограми. Відлік не визначено.':beta!==null&&!betaPending?'Кут підтверджено.':betaPending?'Точку зафіксовано. Натисніть «Зчитати β».':'Натисніть на синю точку на номограмі.';
 get('beta-readout').textContent='β: '+(betaPending?fmt(rnd(a.automatic,3),3)+'°':beta!==null?fmt(beta,3)+'°':'–');get('beta-status').classList.toggle('confirmed',beta!==null&&!betaPending);get('beta-readout').classList.toggle('confirmed',beta!==null&&!betaPending);get('beta-confirm').disabled=!betaPending;get('to-kss').disabled=beta===null;
 drawBeta(get('beta-plot'),a,{confirmed:beta!==null&&!betaPending,pending:betaPending,zoom},()=>{betaPending=true;renderPlots();});betaLegend(get('beta-legend'),a.ry);get('zoom-label').textContent='Масштаб: '+fmt(zoom,2)+'×';get('zoom-in').disabled=zoom>=4;get('zoom-out').disabled=zoom<=1;get('zoom-reset').disabled=zoom===1;
 get('i-coords').textContent=beta===null?'Спочатку зчитайте кут β.':'β = '+fmt(beta,3)+'°';get('i-status').textContent=beta===null?'Крива доступна для огляду.':iPending?'Точку зафіксовано. Натисніть «Зчитати I».':I!==null?'Силу світла підтверджено.':'Натисніть на позначену точку КСС.';
 get('i-readout').textContent='I: '+(iPending?fmt(rnd(intensity(beta),2),2)+' кд':I!==null?fmt(I,2)+' кд':'–');get('i-status').classList.toggle('confirmed',I!==null&&!iPending);get('i-readout').classList.toggle('confirmed',I!==null&&!iPending);get('i-confirm').disabled=!iPending||beta===null;get('to-form').disabled=I===null;
 get('detail').setAttribute('aria-pressed',String(!full));get('full').setAttribute('aria-pressed',String(full));drawIntensity(get('i-plot'),beta,full,{confirmed:I!==null&&!iPending,pending:iPending},()=>{if(beta===null)return;iPending=true;renderPlots();});}
 function renderForm(){get('beta').value=beta===null?'':fmt(beta,3);get('intensity').value=I===null?'':fmt(I,2);get('substitution').textContent=`${I===null?'Iᵦ':fixed(I,2)} · ${fixed(a.H/a.L,6)}³`;get('denominator').textContent=`${fmt(a.H)}² · 1,5`;get('save').disabled=expected()===null;}
 function renderTable(){get('table').replaceChildren();for(let i=0;i<5;i++){const g=geometry(i),r=records.get(key(i)),tr=get('table').insertRow(),th=document.createElement('th'),b=document.createElement('button');b.type='button';b.textContent=pointName(i);b.onclick=()=>choose(i,true);b.setAttribute('aria-pressed',String(i===active));th.append(b);tr.append(th);tr.classList.toggle('selected',i===active);for(const [v,d] of [[g.OA,4],[g.L,4],[g.rx,4],[g.ry,4],[g.alpha,2],[r?.beta,3],[r?.I,2],[exp.readings.get(key(i)),1],[r?.E,2]])tr.insertCell().textContent=fixed(v,d);}
 get('count').textContent=records.size+' із 5';get('clear').disabled=!records.size;get('csv').disabled=!records.size;for(const id of ['next-top','next-bottom'])get(id).disabled=records.size===5;}
 function next(){const i=[1,2,3,4,5].map(n=>(active+n)%5).find(i=>!records.has(key(i)));if(i!==undefined)choose(i,true);}
 for(let i=0;i<5;i++){get('point').add(new Option(pointName(i),String(i)));const b=document.createElement('button');b.type='button';b.className='control';b.textContent=pointName(i);b.onclick=()=>choose(i);get('geometry-points').append(b);}get('point').onchange=e=>choose(Number(e.target.value));
 get('beta-confirm').onclick=()=>{if(!betaPending||a.automatic===null)return;const newBeta=rnd(a.automatic,3);if(beta!==newBeta){I=null;iPending=false;get('result').value='';}beta=newBeta;betaPending=false;renderPlots();renderForm();feedback();};
 get('i-confirm').onclick=()=>{if(!iPending||beta===null)return;const value=intensity(beta);if(value===null)return;const newI=rnd(value,2);if(I!==newI)get('result').value='';I=newI;iPending=false;renderPlots();renderForm();feedback();};
 get('zoom-in').onclick=()=>{zoom=Math.min(4,zoom*2);renderPlots();};get('zoom-out').onclick=()=>{zoom=Math.max(1,zoom/2);renderPlots();};get('zoom-reset').onclick=()=>{zoom=1;renderPlots();};
 get('detail').onclick=()=>{full=false;renderPlots();};get('full').onclick=()=>{full=true;renderPlots();};
 get('to-kss').onclick=()=>get('kss').scrollIntoView({behavior:'smooth'});get('to-form').onclick=()=>{get('form-panel').scrollIntoView({behavior:'smooth'});get('result').focus({preventScroll:true});};
 for(const id of ['next-top','next-bottom'])get(id).onclick=next;
 get('form').onsubmit=e=>{e.preventDefault();const value=parse(get('result').value),target=expected();if(target===null||!Number.isFinite(value)||value<0){feedback('Введіть числове значення освітленості після зчитування β та I.','error');return;}if(Math.abs(value-target)>Math.max(.05,.001*target)){feedback('Перевірте підстановку, коефіцієнт запасу та обчислення.','error');return;}records.set(key(active),{beta,I,E:rnd(value,2)});const ok=save();get('result').value=fmt(rnd(value,2),2);feedback(ok?'Розрахунок правильний. Результат записано.':'Результат записано, але збереження у браузері недоступне.',ok?'ok':'error');renderTable();};
 get('clear').onclick=()=>{if(!confirm('Очистити розрахунки для цього варіанта?'))return;records.clear();const ok=save();choose(active);if(!ok)feedback('Не вдалося зберегти очищення у браузері.','error');};
 get('csv').onclick=()=>{const rows=[['Лабораторна робота №2'],['Варіант',variant],['Точка','x, м','y, м','H, м','OA, м','CA, м','x/H','y/H','α, °','β, °','I, кд','E′, лк','E, лк'],...exp.setup.points.map((p,i)=>{const g=geometry(i),r=records.get(key(i));return [key(i),...[p.x,p.y,g.H,g.OA,g.L,g.rx,g.ry,g.alpha,r?.beta,r?.I,exp.readings.get(key(i)),r?.E].map((v,j)=>Number.isFinite(v)?v.toLocaleString('uk-UA',{maximumFractionDigits:j===10?1:j===11?2:j<7?8:6,useGrouping:false}):'')];})];downloadCsv(rows, `LR2_variant${variant}_calculations.csv`);};
 function refresh(){exp=getExperiment();if(variant!==exp.variant){variant=exp.variant;loadRecords();choose(0);}else render();}
 return {refresh,snapshot:()=>({variant,records:new Map(records)})};
}
