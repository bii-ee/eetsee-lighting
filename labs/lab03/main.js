// Навігація незалежна від відкладеного завантаження розрахункового модуля та протоколу.
const stages=['experiment','calculations','analysis'];
const roots=Object.fromEntries(stages.map(id=>[id,document.getElementById(id)]));
const tabs=[...document.querySelectorAll('[data-stage]')];
const revision='lr3-nav2';
const urlFor=path=>`${path}?v=${revision}`;
const key=s=>`lighting:stage-scroll:${location.pathname}:${s}`;
const reload=performance.getEntriesByType('navigation')[0]?.type==='reload';
const hashStage=()=>stages.includes(location.hash.slice(1))?location.hash.slice(1):'experiment';
const initial=hashStage();
const readY=s=>{try{return Math.max(0,Number(sessionStorage.getItem(key(s)))||0);}catch{return 0;}};
const initialY=reload?readY(initial):0;
let experiment,calculation,analysis,active=null,pending=null,running=false;
const notice=document.createElement('p');notice.className='panel';notice.hidden=true;notice.setAttribute('role','alert');
document.querySelector('.stage-nav').after(notice);
if('scrollRestoration' in history)history.scrollRestoration='manual';
function save(){if(active&&!running)try{sessionStorage.setItem(key(active),String(window.scrollY));}catch{}}
async function load(root,path){const r=await fetch(urlFor(path),{cache:'no-cache'});if(!r.ok)throw Error(`${path}: HTTP ${r.status}`);root.innerHTML=await r.text();}
async function ensureExperiment(){if(experiment)return;const mod=await import('./experiment.js');await load(roots.experiment,'./sections/01-experiment.html');experiment=mod.initializeExperiment(roots.experiment);}
async function ensureCalculation(){if(calculation)return;const mod=await import('./calculations.js?v=lr3-nav2');await load(roots.calculations,'./sections/02-calculations.html');calculation=mod.initializeCalculations(roots.calculations,experiment.snapshot);}
async function ensureAnalysis(){if(analysis)return;const mod=await import('./analysis.js?v=lr3-nav2');await load(roots.analysis,'./sections/03-analysis.html');analysis=mod.initializeAnalysis(roots.analysis,experiment.snapshot,calculation.snapshot);}
function activate(stage){for(const [id,root] of Object.entries(roots))root.hidden=id!==stage;for(const tab of tabs){const selected=tab.dataset.stage===stage;tab.classList.toggle('active',selected);if(selected)tab.setAttribute('aria-current','step');else tab.removeAttribute('aria-current');}active=stage;}
async function show(stage,y){
 await ensureExperiment();
 if(!active)activate('experiment');
 if(stage!=='experiment'){await ensureCalculation();calculation.refresh();}
 if(stage==='analysis'){await ensureAnalysis();analysis.refresh();}
 activate(stage);
 const url=new URL(location.href);url.hash=stage;history.replaceState(history.state,'',url);
 window.scrollTo({top:y,behavior:'instant'});
 // Навігація не залежить від відображення стенда.
 if(stage==='experiment')requestAnimationFrame(()=>{if(active==='experiment')try{experiment.refresh();}catch(e){console.error(e);}});
}
async function open(stage,y=0){
 if(!stages.includes(stage))return;
 pending={stage,y};if(running)return;
 save();running=true;
 try{while(pending){const next=pending;pending=null;notice.hidden=true;try{await show(next.stage,next.y);}catch(e){console.error('Розділ ЛР3:',next.stage,e);notice.textContent='Не вдалося відкрити обраний розділ. Оновіть сторінку (Ctrl + F5) та перевірте, чи всі файли оновлення розпаковано. Спробуйте інший розділ.';notice.hidden=false;}}}
 finally{running=false;save();}
}
for(const tab of tabs)tab.addEventListener('click',()=>open(tab.dataset.stage));
window.addEventListener('hashchange',()=>open(hashStage()));
window.addEventListener('scroll',save,{passive:true});window.addEventListener('pagehide',save);
await open(initial,initialY);
