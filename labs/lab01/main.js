import { createStageNavigation } from '../../common/js/stage-navigation.js';
import { initializeExperiment } from './experiment.js';
const root=document.getElementById('experiment'), calc=document.getElementById('calculations'), analysisRoot=document.getElementById('analysis');
async function load(root,path){const response=await fetch(path);if(!response.ok)throw new Error(path);root.innerHTML=await response.text();}
try {
  await load(root,'./sections/01-experiment.html');
  const experiment=initializeExperiment(root);
  let calculation, analysis;
  const tabs=[...document.querySelectorAll('[data-stage]')];
  async function show(stage){
    if(stage!=='experiment'&&!calculation){
      try {await load(calc,'./sections/02-calculations.html');calculation=(await import('./calculations.js')).initializeCalculations(calc,experiment.snapshot);}
      catch(error){console.error(error);throw error;}
    }
    if(stage==='analysis'&&!analysis){
      try {await load(analysisRoot,'./sections/03-analysis.html');analysis=(await import('./analysis.js')).initializeAnalysis(analysisRoot,experiment.snapshot,id=>calculation?.snapshot(id));}
      catch(error){console.error(error);throw error;}
    }
    if(stage==='analysis')calculation.refresh();
    if(stage==='analysis')analysis.refresh();
    root.hidden=stage!=='experiment';calc.hidden=stage!=='calculations';analysisRoot.hidden=stage!=='analysis';
    tabs.forEach(tab=>{const active=tab.dataset.stage===stage;tab.classList.toggle('active',active);if(active)tab.setAttribute('aria-current','step');else tab.removeAttribute('aria-current');});
    if(stage==='calculations')calculation.refresh();else if(stage==='experiment')requestAnimationFrame(experiment.refresh);
    
  }
  await createStageNavigation(tabs,show).start();
}catch(error){root.textContent='Не вдалося відкрити дослід. Оновіть сторінку та спробуйте ще раз.';console.error(error);}
