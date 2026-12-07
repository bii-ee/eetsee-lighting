import {downloadCsv, printProtocol} from '../../common/js/report-export.js';
import {formulas,substitutions,notation} from './math-format.js?v=lr3-nav2';
import {derive,board,section} from './calculations.js?v=lr3-nav2';
import {MODEL_ID} from './stand/model.js';
import {readSaved,writeSaved} from '../../common/js/storage.js';
const fmt=(v,d=2,min=d)=>Number.isFinite(v)?v.toLocaleString('uk-UA',{maximumFractionDigits:d,minimumFractionDigits:min,useGrouping:false}):'–';
const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n;};
function table(headers,rows){const t=el('table',undefined,'a3-table'),h=t.createTHead().insertRow();for(const name of headers){const c=el('th',name);c.scope='col';h.append(c);}const b=t.createTBody();for(const row of rows){const tr=b.insertRow();for(const v of row)notation(tr.insertCell(),v);}return t;}
function facts(target,rows){target.replaceChildren(...rows.map(([n,v])=>{const d=el('div');d.append(el('dt',n),el('dd',v));return d;}));}
const label=l=>l?'E₂':'E₁';
const measurementRows=(a,l)=>a.cs[l].map((p,i)=>[i+1,fmt(p.x,3),fmt(p.y,4,0),fmt(p.E,1)]);
const measureHead=['№','x, м','y, м','E′, лк'];
const resultHead=['Величина','Позначення','Одиниця','Значення'];
export function analysisData(a,values){
 const {s,S,v,E}=a,g=s.g,p=a.cs[s.D.level].find(p=>Math.abs(p.x-s.D.x)<1e-8&&Math.abs(p.y-s.D.y)<1e-8);
 const delta=Math.abs(values.r-s.tape),rel=100*delta/s.tape;
 return {p,delta,rel,area:[['Площа планшета',fmt(g.X*g.Y,4,0)+' м²'],['Площа між ізолюксами S',fmt(S,4)+' м²'],['Частка площі планшета',fmt(S/(g.X*g.Y)*100,2)+' %'],['Середня освітленість ділянки (наближено)',fmt((g.E1+g.E2)/2,1)+' лк'],['Точка Д',`(${fmt(s.D.x,3)}; ${fmt(s.D.y,4,0)}) м`],['Заданий рівень E',fmt(E,1,0)+' лк'],['Показ люксметра E′',fmt(p.E,1)+' лк']],distance:[['Відлік рулетки',fmt(s.tape,2)+' м'],['Розрахована відстань',fmt(values.r,4)+' м'],['Абсолютна розбіжність',fmt(delta,4)+' м'],['Відносна розбіжність',fmt(rel,3)+' %']],results:[['Площа між ізолюксами','S','м²',fmt(S,4)],['Заданий рівень освітленості в точці Д','E','лк',fmt(E,1,0)],['Показ люксметра в точці Д','E′','лк',fmt(p.E,1)],['Відлік рулетки','Rрул','м',fmt(s.tape,2)],['Кут падіння','α','°',fmt(v.alpha,2)],['Кут між променем і нормаллю до осі лампи','β','°',fmt(v.beta,2)],['Відстань СД','R','м',fmt(values.r,4)],['Сила світла','Iβ','кд',fmt(values.i,2)],['Яскравість лампи','Lβ','кд/м²',fmt(values.l,2)],['Світловий потік на ділянку','Φ','лм',fmt(values.f,2)],['Тілесний кут','ω','ср',fmt(values.o,4)]]};
}
// Формули розрахункового розділу для збережених результатів.
function printCalculations(a,values,data){
 const t=el('table',undefined,'a3-table a3-print-calc'),head=t.createTHead().insertRow();
 for(const name of ['Величина','Формула та підстановка','Результат']){const th=el('th',name);th.scope='col';head.append(th);}
 const subs=substitutions(a,values),body=t.createTBody();
 for(const [k,label,unit] of [['r','Відстань СД','м'],['i','Сила світла Iβ','кд'],['l','Яскравість Lβ','кд/м²'],['f','Світловий потік Φ','лм'],['o','Тілесний кут ω','ср']]){
  const tr=body.insertRow();notation(tr.insertCell(),label+', '+unit);const cell=tr.insertCell();const f=el('div',undefined,'a3-print-eq'),n=el('div',undefined,'a3-print-sub');f.innerHTML=formulas[k];n.innerHTML=subs[k];cell.append(f,n);tr.insertCell().textContent=fmt(values[k],k==='r'||k==='o'?4:2);
 }return t;
}
export function initializeAnalysis(root,getExperiment,getCalculations){
 const $=id=>root.querySelector('#a3-'+id);let a,values,data,profileKey,conclusionSignature;
 const inputs=['name','group','conclusion'];
 const go=stage=>document.querySelector(`[data-stage="${stage}"]`).click();
 const signature=()=>JSON.stringify([a.signature,values]);
 const key=()=>`lighting:rebuild:lab03:${MODEL_ID}:analysis:${a.s.variant}`;
 function missing(){return inputs.filter(k=>!$(k).value.trim()).map(k=>({name:'ПІБ',group:'група',conclusion:'висновок'})[k]);}
 function save(){if(!data)return;const r={name:$('name').value,group:$('group').value,conclusion:$('conclusion').value,signature:signature()};const ok=writeSaved(key(),r);$('save').hidden=ok;$('save').textContent=ok?'':'Не вдалося зберегти текст у браузері.';}
 function legend(target){target.replaceChildren();for(const [cls,text] of [['ink-one',`E₁ = ${a.s.g.E1} лк`],['ink-two',`E₂ = ${a.s.g.E2} лк`],['a3-area-ink','Ділянка S']]){const s=el('span'),i=el('i',undefined,cls);s.append(i,el('span',text));target.append(s);}}
 function measurementBlocks(target){target.replaceChildren();for(let l=0;l<2;l++){const d=el('div');d.append(el('h3',`Ізолюкса ${label(l)} = ${a.s.g[l?'E2':'E1']} лк`),table(measureHead,measurementRows(a,l)));target.append(d);}}
 function refresh(){a=derive(getExperiment());const calc=getCalculations();values=calc.variant===a.s.variant&&calc.complete?calc.values:null;data=a.ready&&values?analysisData(a,values):null;
  $('variant').textContent=`Варіант №${a.s.variant}`;$('content').hidden=!data;$('missing').hidden=!!data;
  if(!data){$('missing-text').textContent=!a.ready?'Завершіть вимірювання та запишіть відстань до точки Д у розділі 1.':'Виконайте і запишіть розрахунки у розділі 2.';$('return').textContent=a.ready?'До розрахунку':'До досліду';$('return').onclick=()=>go(a.ready?'calculations':'experiment');return;}
  if(profileKey!==key()||conclusionSignature!==signature()){const saved=readSaved(key(),{});for(const k of inputs)$(k).value=typeof saved[k]==='string'&&(k!=='conclusion'||saved.signature===signature())?saved[k]:'';profileKey=key();conclusionSignature=signature();$('save').hidden=true;}
  $('board').innerHTML=board(a);legend($('legend'));facts($('area'),data.area);facts($('distance'),data.distance);measurementBlocks($('measurements'));$('results').replaceChildren(table(resultHead,data.results));
 }
 function setupRows(){const g=a.s.g;return [['Розміри планшета X × Y',`${fmt(g.X,4,0)} × ${fmt(g.Y,4,0)} м`],['Висота кріплення h',fmt(g.h,4,0)+' м'],['Відстань d',fmt(g.d,4,0)+' м'],['Довжина консолі ℓ',fmt(g.arm,4,0)+' м'],['Кут нахилу φ',fmt(g.phi,2,0)+'°'],['Площа проєкції колби Sл',fmt(g.bulb,4,0)+' м²'],['Задані рівні E₁; E₂',`${g.E1}; ${g.E2} лк`]];}
 function csv(){if(!data)return;const g=a.s.g,rows=[['Лабораторна робота №3'],['Варіант',a.s.variant],['ПІБ',$('name').value],['Група',$('group').value],['Стан',missing().length?'Не завершено':'Завершено'],['Модель','Навчальна косинусна модель світильника'],...setupRows(),['Ізолюкса, лк',...measureHead],...a.cs.flatMap((c,l)=>measurementRows(a,l).map(r=>[g[l?'E2':'E1'],...r])),['Характеристики ділянки'],...data.area,['Порівняння відстаней'],...data.distance,resultHead,...data.results,['Висновок',$('conclusion').value]];
  downloadCsv(rows, `LR3_variant${a.s.variant}_protocol.csv`);}
 function print(){if(!data)return;const report=document.getElementById('lr3-print-report');const page1=el('section',undefined,'a3-print-page'),page2=el('section',undefined,'a3-print-page a3-print-next');
  page1.append(el('h1','Протокол лабораторної роботи №3'),el('p','Дослідження світлотехнічних характеристик світильника зовнішнього освітлення'),el('p',`Варіант №${a.s.variant} · ПІБ: ${$('name').value.trim()||'________________'} · Група: ${$('group').value.trim()||'________'}`));if(missing().length)page1.append(el('p',`Протокол не завершено. Потребують заповнення: ${missing().join(', ')}.`,'a3-print-warning'));
  page1.append(el('h2','Вихідні дані'),(()=>{const p=el('p');notation(p,setupRows().map(([n,v])=>`${n}: ${v}`).join('; ')+'.');return p;})(),el('p','Дослідження проведено з використанням спрощеної навчальної моделі світильника зовнішнього освітлення.'),el('h2','Результати вимірювань'));
  const measurements=el('div',undefined,'a3-print-measurements');measurementBlocks(measurements);page1.append(measurements,el('h2','Ізолюкси на координатному планшеті'));
  const graphic=el('div',undefined,'a3-print-graph');graphic.innerHTML=board(a);const lg=el('div',undefined,'curve-legend');legend(lg);graphic.append(lg);page1.append(graphic,el('p',`Площа планшета: ${fmt(a.s.g.X*a.s.g.Y,4,0)} м²; площа між ізолюксами: ${fmt(a.S,4)} м²; середня освітленість ділянки (наближено): ${fmt((a.s.g.E1+a.s.g.E2)/2,1)} лк.`),el('p',`Точка Д: (${fmt(a.s.D.x,3)}; ${fmt(a.s.D.y,4,0)}) м; ізолюкса ${label(a.s.D.level)}; відлік рулетки ${fmt(a.s.tape,2)} м.`));
  const v=a.v;page2.append(el('h2','Геометрія світлового променя СД'));const geom=el('div',undefined,'a3-print-geometry');geom.innerHTML=section(a);
  page2.append(geom,el('p','С – світловий центр лампи; Д – вибрана точка; О – вертикальна проєкція С; R = СД – відстань до точки Д; ОД – горизонтальна відстань; Z – висота світлового центра; n – нормаль до осі лампи. α – кут до нормалі планшета; β – кут до нормалі лампи.','a3-print-key'),el('p',`Δx = ${fmt(v.dx,4)} м; Δy = ${fmt(v.dy,4)} м; Z = ${fmt(v.Z,4)} м; cos α = ${fmt(v.ca,6)}; cos β = ${fmt(v.cb,6)}.`),el('h2','Результати розрахунків'));
  const aux=el('p',undefined,'a3-print-key');notation(aux,`S = ${fmt(a.S,4)} м²; E = ${fmt(a.E,1,0)} лк (заданий рівень); E′ = ${fmt(data.p.E,1)} лк (показ люксметра); Rрул = ${fmt(a.s.tape,2)} м; α = ${fmt(v.alpha,2)}°; β = ${fmt(v.beta,2)}°. Sл – площа проєкції колби лампи.`);page2.append(aux,printCalculations(a,values,data),el('p',`Абсолютна розбіжність відстаней: ${fmt(data.delta,4)} м; відносна: ${fmt(data.rel,3)} %. Порівняння характеризує узгодженість результатів за спільною геометрією установки.`),(()=>{const block=el('div',undefined,'a3-print-conclusion-block');block.append(el('h2','Висновок'),el('p',$('conclusion').value.trim()||'Висновок не внесено.','a3-printed-conclusion'));return block;})());
  report.replaceChildren(page1,page2);printProtocol(3, a.s.variant);}
 for(const k of inputs)$(k).addEventListener('input',save);$('back').onclick=()=>go('calculations');$('csv').onclick=csv;$('print').onclick=print;return {refresh};
}
