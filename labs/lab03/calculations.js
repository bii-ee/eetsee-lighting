import {downloadCsv} from '../../common/js/report-export.js';
import {formulas,substitutions,areaFormula,geometryFormulas,notation} from './math-format.js?v=lr3-nav2';
import {center,geometry,MODEL_ID} from './stand/model.js';
import {curvePoints,smoothBand} from './stand/interpolation.js';
import {readSaved,writeSaved} from '../../common/js/storage.js';
const prefix='lighting:rebuild:lab03:'+MODEL_ID+':calculations:';
const fmt=(n,d=4,min=0)=>Number.isFinite(n)?n.toLocaleString('uk-UA',{maximumFractionDigits:d,minimumFractionDigits:min,useGrouping:false}):'–';
const fields=[['r','Відстань до точки Д','R','м',4,.0001],['i','Сила світла','Iβ','кд',2,.01],['l','Яскравість лампи','Lβ','кд/м²',2,.01],['f','Світловий потік на ділянку','Φ','лм',2,.01],['o','Тілесний кут','ω','ср',4,.0001]];
const svg=(body,label,viewBox="0 0 680 420")=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="${label}">${body}</svg>`;
const line=(x1,y1,x2,y2,stroke='#94a3b8',extra='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" ${extra}/>`;
const txt=(x,y,s,extra='')=>`<text x="${x}" y="${y}" ${extra.includes('font-size=')?'':'font-size="16"'} fill="#334155" ${extra}>${s}</text>`;
const dot=(x,y,c,r=4.5)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="white" stroke-width="1.5"/>`;
const inks=['#b66d10','#087f87'];
export function derive(s){
 const {g,D,tape}=s,cs=s.cs.map(c=>[...c].sort((a,b)=>a.y-b.y));
 const S=smoothBand(...cs,g.Y),v=D?geometry(g,D.x,D.y):null,E=D?g[D.level?'E2':'E1']:null;
 const recorded=D&&[0,1].includes(D.level)&&cs[D.level].some(p=>Math.abs(p.x-D.x)<1e-8&&Math.abs(p.y-D.y)<1e-8);
 const tapeOK=v&&Number.isFinite(tape)&&Math.abs(tape-Math.round(v.R*100)/100)<1e-8;
 const ready=S>0&&recorded&&tapeOK&&v.ca>0&&v.cb>0;
 const I=ready?E*v.R**2/v.ca:null,L=ready?I/(g.bulb*v.cb):null,flux=S>0?(g.E1+g.E2)*S/2:null;
 const signature=JSON.stringify([MODEL_ID,s.variant,g,cs,D,tape]);
 return {s,cs,S,v,E,ready,recorded,tapeOK,signature,expected:{r:v?.R??null,i:I,l:L,f:flux,o:ready?flux/I:null}};
}
export function board(a){
 const {g,D}=a.s,scale=Math.min(540/g.X,385/g.Y),w=g.X*scale,h=g.Y*scale,left=64,top=30;
 const X=x=>left+x*scale,Y=y=>top+h-y*scale,px=p=>`${X(p[0]).toFixed(2)},${Y(p[1]).toFixed(2)}`;
 let b=`<rect x="${left}" y="${top}" width="${w}" height="${h}" fill="white" stroke="#aab7c6"/>`;
 for(let i=0;i<=5;i++){let x=g.X*i/5,y=g.Y*i/5;b+=line(X(x),top,X(x),top+h,'#dce4ec')+line(left,Y(y),left+w,Y(y),'#dce4ec');b+=txt(X(x),top+h+25,fmt(x,3),'text-anchor="middle" font-size="14"')+txt(left-10,Y(y)+5,fmt(y,3),'text-anchor="end" font-size="14"');}
 b+=txt(left,top-12,'y, м','font-weight="bold"')+txt(left+w,top+h+48,'x, м','text-anchor="end" font-weight="bold"');
 const curves=a.cs.map(curvePoints);
 if(a.S>0)b+=`<polygon points="${[...curves[0],...curves[1].slice().reverse()].map(px).join(' ')}" fill="#b8d4bd" fill-opacity=".65"/>`;
 for(let l=0;l<2;l++){if(curves[l].length>1)b+=`<polyline points="${curves[l].map(px).join(' ')}" fill="none" stroke="${inks[l]}" stroke-width="2.7" stroke-linejoin="round"/>`;for(const p of a.cs[l])b+=dot(X(p.x),Y(p.y),inks[l]);}
 if(D)b+=dot(X(D.x),Y(D.y),'#1d4ed8',7)+txt(X(D.x)+12,Math.max(top+16,Y(D.y)-10),'Д','font-weight="bold" paint-order="stroke" stroke="white" stroke-width="4"');
 if(a.S>0){const y=g.Y/2;const at=c=>c.reduce((best,p)=>Math.abs(p[1]-y)<Math.abs(best[1]-y)?p:best,c[0]);const x=(at(curves[0])[0]+at(curves[1])[0])/2;b+=txt(X(x),Y(y)+5,'S','text-anchor="middle" font-style="italic" font-weight="bold"');}
 if(!a.cs.some(c=>c.length))b+=txt(left+w/2,top+h/2,'Запишіть точки ізолюкс у розділі 1.','text-anchor="middle"');
 return svg(b,'Координатний планшет з виміряними точками та ізолюксами',`0 0 ${left+w+32} ${top+h+62}`);
}
export function section(a){
 if(!a.v)return '';
 const v=a.v,scale=Math.min(155/Math.max(v.horiz,.01),190/v.Z),w=v.horiz*scale,h=v.Z*scale,x0=92,y0=268,x1=x0+w,y1=y0-h;
 let b=txt(162,25,'Вертикальний переріз','text-anchor="middle" font-weight="bold"')+txt(505,25,'Промінь і нормаль лампи','text-anchor="middle" font-weight="bold"');
 b+=line(339,40,339,290,'#dce4ec')+line(36,y0,306,y0,'#78909c','stroke-width="1.5"')+line(x0,y1,x0,y0,'#64748b','stroke-dasharray="6 5" stroke-width="1.5"')+line(x0,y1,x1,y0,'#b66d10','stroke-width="3"')+line(x0,y0,x1,y0,'#087f87','stroke-width="3"');
 const angle=Math.atan2(w,h),r=49;b+=`<path d="M${x0} ${y1+r} A${r} ${r} 0 0 0 ${x0+r*Math.sin(angle)} ${y1+r*Math.cos(angle)}" fill="none" stroke="#b66d10" stroke-width="2"/>`;
 b+=line(x0-35,y1,x0-35,y0)+line(x0-41,y1,x0-29,y1)+line(x0-41,y0,x0-29,y0);
 b+=txt(x0-43,(y0+y1)/2,'Z','text-anchor="end" font-style="italic"')+txt(x0-9,y1-10,'С','font-weight="bold"')+txt(x0,y0+22,'О','text-anchor="middle"')+txt(x1,y0+22,'Д','text-anchor="middle" font-weight="bold"')+txt((x0+x1)/2+12,(y0+y1)/2-4,'R','font-style="italic"')+txt(x0+13,y1+r+20,'α','font-style="italic"')+txt((x0+x1)/2,y0-9,'ОД','text-anchor="middle"')+dot(x0,y1,'#087f87',5)+dot(x0,y0,'#087f87',5)+dot(x1,y0,'#1d4ed8',5);
 // Друга схема побудована в площині променя та нормалі до осі лампи.
 const cx=445,cy=70,len=185,beta=v.beta*Math.PI/180,ex=cx+len*Math.sin(beta),ey=cy+len*Math.cos(beta),rr=72;
 b+=line(cx,cy,cx,cy+len,'#64748b','stroke-width="2" stroke-dasharray="6 4"')+line(cx,cy,ex,ey,'#b66d10','stroke-width="3"');
 b+=`<path d="M${cx} ${cy+rr} A${rr} ${rr} 0 0 0 ${cx+rr*Math.sin(beta)} ${cy+rr*Math.cos(beta)}" fill="none" stroke="#087f87" stroke-width="2"/>`;
 b+=txt(cx-12,cy-10,'С','font-weight="bold"')+txt(cx-10,cy+len+14,'n','text-anchor="end" font-style="italic"')+txt(ex+10,ey+5,'Д','font-weight="bold"')+txt(cx+(rr+24)*Math.sin(beta)+12,cy+(rr+24)*Math.cos(beta),'β','font-style="italic"')+dot(cx,cy,'#087f87',5)+dot(ex,ey,'#1d4ed8',5);
 b+=txt(162,320,`α = ${fmt(v.alpha,2,2)}°`,'text-anchor="middle" font-weight="bold"')+txt(505,320,`β = ${fmt(v.beta,2,2)}°`,'text-anchor="middle" font-weight="bold"');
 return svg(b,'Кут падіння α у вертикальному перерізі та кут β між нормаллю лампи і променем СД','0 0 680 340');
}
const csPoint=a=>a.s.D?a.cs[a.s.D.level]?.find(p=>Math.abs(p.x-a.s.D.x)<1e-8&&Math.abs(p.y-a.s.D.y)<1e-8):null;
export function initializeCalculations(root,getExperiment){
 const $=id=>root.querySelector('#c3-'+id);let a,saved;
 function facts(el,rows){el.replaceChildren(...rows.map(([name,val])=>{const d=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');notation(dt,name);dd.textContent=val;d.append(dt,dd);return d;}));}
 function table(el,rows){el.replaceChildren();for(const row of rows){const tr=el.insertRow();for(const cell of row)notation(tr.insertCell(),cell);}}
 for(const [k] of fields)$(k+'-eq').innerHTML=formulas[k];$('area-formula').innerHTML=areaFormula;
 const key=()=>prefix+a.s.variant;
 const load=()=>{const r=readSaved(key(),null);return a.ready&&r?.signature===a.signature&&fields.every(([k])=>Number.isFinite(r?.values?.[k])&&r.values[k]>0)?r:null;};
 function results(){const {S,E,v,s}=a;const rows=[['Площа ділянки між ізолюксами','S','м²',fmt(S,4,4)],['Заданий рівень освітленості в точці Д','E','лк',fmt(E,1)],['Показ люксметра в точці Д','E′','лк',fmt(csPoint(a)?.E,1,1)],['Відлік рулетки','Rрул','м',fmt(s.tape,2,2)],['Кут падіння','α','°',fmt(v?.alpha,2,2)],['Кут між променем і нормаллю до осі лампи','β','°',fmt(v?.beta,2,2)],...fields.map(([k,n,sym,u,d])=>[n,sym,u,fmt(saved?.values[k],d,d)])];table($('results'),rows);$('clear').disabled=!saved;$('csv').disabled=!saved;$('to-analysis').hidden=!saved;return rows;}
 function substitution(){const values=Object.fromEntries(fields.map(([k])=>[k,parse($(k).value)]));const subs=substitutions(a,values);for(const [k] of fields)$(k+'-sub').innerHTML=subs[k]||'';}
 function message(t,good=false){$('feedback').textContent=t;$('feedback').classList.toggle('good',good);}
 function refresh(){a=derive(getExperiment());saved=load();const {s,cs,S,v,E}=a,g=s.g,C=center(g);
 $('variant').textContent='Варіант №'+s.variant;facts($('params'),[['Розміри планшета',`${fmt(g.X)} × ${fmt(g.Y)} м`],['Висота кріплення h',fmt(g.h)+' м'],['Відстань d',fmt(g.d)+' м'],['Довжина консолі ℓ',fmt(g.arm)+' м'],['Нахил консолі φ',fmt(g.phi)+'°'],['Площа проєкції колби Sₗ',fmt(g.bulb,6)+' м²'],['Рівні E₁ та E₂',`${fmt(g.E1)}; ${fmt(g.E2)} лк`],['Точка Д',s.D?`(${fmt(s.D.x,3,3)}; ${fmt(s.D.y,4)}) м`:'Не вибрано']]);
 $('level1').textContent=`E₁ = ${g.E1} лк`;$('level2').textContent=`E₂ = ${g.E2} лк`;
 $('missing').hidden=a.ready;$('missing-text').textContent=!(S>0)?'Завершіть побудову обох ізолюкс до меж планшета.':!a.recorded?'Оберіть точку Д у розділі 1.':!a.tapeOK?'Запишіть відлік рулетки для вибраної точки Д.':'Перевірте геометрію точки Д.';
 $('board').innerHTML=board(a);$('geometry').innerHTML=section(a);$('area-legend').hidden=!(S>0);$('geometry-panel').hidden=!a.recorded;$('form-panel').hidden=!a.ready;$('results-panel').hidden=!a.ready;
 facts($('area'),[['Площа планшета',fmt(g.X*g.Y,6)+' м²'],['Площа ділянки S',fmt(S,4,4)+' м²'],['Середня освітленість ділянки (наближено)',fmt((g.E1+g.E2)/2,2)+' лк']]);
 table($('geometry-table'),[['Координата xC, м','ℓ cos φ − d',fmt(C[0],4,4)],['Координата yC, м','Y / 2',fmt(C[1],4,4)],['Висота світлового центра Z, м','h + ℓ sin φ',fmt(C[2],4,4)],['Зміщення Δx, м','xД − xC',fmt(v?.dx,4,4)],['Зміщення Δy, м','yД − yC',fmt(v?.dy,4,4)],['Відстань ОД, м','√(Δx² + Δy²)',fmt(v?.horiz,4,4)],['Кут α, °','arctg(ОД / Z)',fmt(v?.alpha,2,2)],['cos α','Z / R',fmt(v?.ca,6)],['Кут β, °','arccos(cos β)',fmt(v?.beta,2,2)],['cos β','(Δx sin φ + Z cos φ) / R',fmt(v?.cb,6)]]);
 [...$('geometry-table').rows].forEach((tr,i)=>tr.cells[1].innerHTML=geometryFormulas[i]);
 $('tape').textContent='Відлік рулетки: '+fmt(s.tape,2,2)+' м';
 for(const [k,,,,d] of fields){const el=$(k);el.value=saved?fmt(saved.values[k],d,d):'';el.disabled=!a.ready;el.removeAttribute('aria-invalid');}
 $('save').disabled=!a.ready;message('');substitution();results();
 }
 function parse(raw){const v=raw.trim().replace(/[\s\u00a0\u202f]/g,'').replace(',','.');return v!==''&&/^\+?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)?Number(v):NaN;}
 for(const [k]of fields)$(k).addEventListener('input',()=>{$(k).removeAttribute('aria-invalid');message('');substitution();});
 $('form').onsubmit=e=>{e.preventDefault();const now=derive(getExperiment());if(!now.ready||now.signature!==a.signature){refresh();return;}const values={},errors=[];
 for(const [k,label,,,,abs] of fields){const n=parse($(k).value),expected=a.expected[k];const ok=Number.isFinite(n)&&n>0&&Math.abs(n-expected)<=Math.max(abs,Math.abs(expected)*.005);$(k).setAttribute('aria-invalid',String(!ok));if(!ok)errors.push(label.toLowerCase());else values[k]=n;}
 if(errors.length){message('Перевірте: '+errors.join('; ')+'.');root.querySelector('[aria-invalid="true"]')?.focus();return;}
 const record={signature:a.signature,values};if(!writeSaved(key(),record)){message('Не вдалося зберегти розрахунки.');return;}saved=record;results();message('Розрахунки записано.',true);
 };
 $('clear').onclick=()=>{if(saved&&confirm('Очистити розрахунки для цього варіанта?')){if(writeSaved(key(),null))refresh();else message('Не вдалося очистити розрахунки.');}};
 $('to-experiment').onclick=()=>document.querySelector('[data-stage="experiment"]').click();
 $('to-analysis').onclick=()=>document.querySelector('[data-stage="analysis"]').click();
 $('csv').onclick=()=>{if(!saved)return;const rows=[['Лабораторна робота №3'],['Варіант',a.s.variant],['Модель освітленості','Навчальна косинусна модель'],['Рівень ізолюкси, лк','x, м','y, м','E′, лк'],...a.cs.flatMap((c,i)=>c.map(p=>[a.s.g[i?'E2':'E1'],fmt(p.x,3,3),fmt(p.y,4),fmt(p.E,1,1)])),['Точка Д','x, м','y, м'],['Д',fmt(a.s.D.x,3,3),fmt(a.s.D.y,4)],['Величина','Позначення','Одиниця','Значення'],...results()];downloadCsv(rows, `LR3_variant${a.s.variant}_calculations_cosine3.csv`);};
 return {refresh,snapshot:()=>{const current=derive(getExperiment());const record=readSaved(prefix+current.s.variant,null);return {variant:current.s.variant,complete:!!(current.ready&&record?.signature===current.signature&&fields.every(([k])=>Number.isFinite(record?.values?.[k])&&record.values[k]>0)),values:current.ready&&record?.signature===current.signature&&fields.every(([k])=>Number.isFinite(record?.values?.[k])&&record.values[k]>0)?record.values:null,S:current.S,geometry:current.v,E:current.E};}};
}
