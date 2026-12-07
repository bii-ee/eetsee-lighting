import { createScene } from './scene3d.js';
import { drawStand } from './diagrams.js';
import { fieldColors, fieldScale } from './light-field.js';
export function initializeStand(root, initialSetup) {
  const get = id => root.querySelector('#' + id);
  let setup = initialSetup, angle = 0, powered = false, view = 'axon', scene = null, legendSetup = null;
  const format = new Intl.NumberFormat('uk-UA', {maximumFractionDigits:2});
  const buttons = [...root.querySelectorAll('[data-view]')];
  get('field-legend').style.setProperty('--field-stops',fieldColors.join(', '));
  try { scene = createScene(get('scene3d'),get('sensor-pin'),get('scene-geometry-overlay'),()=>{scene=null; render(false);},setup); }
  catch (error) { console.warn('WebGL недоступний; використовується об’ємна схема.',error); }
  function render(animate=true) {
    const use3d = view==='axon' && Boolean(scene), field = get('field-visible').checked && view!=='side', dimensions = get('dimensions').checked;
    get('scene-container').hidden=!use3d;
    get('stand').hidden=use3d;
    get('camera-tools').hidden=!use3d;
    get('field-toggle').hidden=view==='side';
    get('field-legend').hidden=!(field&&powered);
    buttons[0].textContent=scene?'3D-стенд':'Об’ємна схема';
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
    get('lamp-state').textContent=powered?'Увімкнено':'Вимкнено';
    get('lamp-state').classList.toggle('on',powered);
    if (field&&powered&&legendSetup!==setup) {
      const max=fieldScale(setup);
      get('field-ticks').replaceChildren(...Array.from({length:5},(_,i)=>{const s=document.createElement('span');s.textContent=format.format(max*i/4);return s;}));
      legendSetup=setup;
    }
    if(use3d) scene.update(angle,powered,field,dimensions,animate);
    else drawStand(get('stand'),angle,powered,view,dimensions,field,setup);
  }
  buttons.forEach(b=>b.addEventListener('click',()=>{view=b.dataset.view;render(false);}));
  get('dimensions').addEventListener('change',()=>render(false));
  get('field-visible').addEventListener('change',()=>render(false));
  get('reset-camera').addEventListener('click',()=>scene?.reset());
  let lastWidth=0;
  new ResizeObserver(entries=>{const width=entries[0].contentRect.width;if(width>0&&width!==lastWidth){lastWidth=width;if(view!=='axon'||!scene)render(false);}}).observe(get('stand'));
  render(false);
  return { setSetup(next){setup=next;scene?.setSetup(next);render(false);}, update(a,on,animate=true){angle=a;powered=on;render(animate);}, finish(){scene?.finish();} };
}
