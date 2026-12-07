import { initializeExperiment } from './experiment.js';
import { createStageNavigation } from '../../common/js/stage-navigation.js';
const roots=Object.fromEntries(['experiment','calculations','analysis'].map(s=>[s,document.getElementById(s)]));
async function load(root,path){const response=await fetch(path);if(!response.ok)throw Error(path);root.innerHTML=await response.text();}
try{
 await load(roots.experiment,'./sections/01-experiment.html');
 const experiment=initializeExperiment(roots.experiment);
 let calculation,analysis;
 const tabs=[...document.querySelectorAll('[data-stage]')];
 async function show(stage){
  try {
   if(stage!=='experiment'&&!calculation){await load(roots.calculations,'./sections/02-calculations.html');calculation=(await import('./calculations.js')).initializeCalculations(roots.calculations,experiment.snapshot);}
   if(stage==='analysis'&&!analysis){await load(roots.analysis,'./sections/03-analysis.html');analysis=(await import('./analysis.js')).initializeAnalysis(roots.analysis,experiment.snapshot,()=>calculation.snapshot());}
   if(stage==='analysis')calculation.refresh();
   if(stage==='analysis')analysis.refresh();
   for(const [id,root] of Object.entries(roots))root.hidden=id!==stage;
   for(const t of tabs){const active=t.dataset.stage===stage;t.classList.toggle('active',active);if(active)t.setAttribute('aria-current','step');else t.removeAttribute('aria-current');}
   if(stage==='experiment')requestAnimationFrame(experiment.refresh);
   else if(stage==='calculations')calculation.refresh();
  } catch(error){console.error(error);throw error;}
 }
 await createStageNavigation(tabs,show).start();
}catch(error){console.error(error);if(!roots.experiment.children.length)roots.experiment.textContent='Не вдалося відкрити дослід. Оновіть сторінку та спробуйте ще раз.';}
