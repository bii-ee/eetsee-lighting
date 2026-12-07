import { coefficient } from './coefficients.js';
import { initialLogRange, levels, logLimits, traceIsoline } from './isolines.js';

const modes = {
  parallel: {
    caption: 'Рисунок 1.5. Ізолінії коефіцієнта освітленості для паралельних площин.',
    axes: 'p₁ = a/h′, p₂ = w/h′. Ширина w відповідає вибраній частині.',
  },
  perpendicular: {
    caption: 'Рисунок 1.6. Ізолінії коефіцієнта освітленості для перпендикулярних площин.',
    axes: 'p₁ = w/h′, p₂ = a/h′. Сторона w перпендикулярна до допоміжної приймальної площини.',
  },
};
const decimal = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 10, useGrouping: false });
const fmt = (value, min=4) => {
  if (value === 0) return '0';
  const digits = Math.max(min, Math.min(10, 3-Math.floor(Math.log10(Math.abs(value)))));
  return new Intl.NumberFormat('uk-UA', {maximumFractionDigits:digits,useGrouping:false}).format(value);
};
const majorLevels = new Set([.05,.25,1,4,8,12.5,20,24]);
const cache = new Map();
const [logMin, logMax] = logLimits;
const base = () => ({ x: [...initialLogRange], y: [...initialLogRange] });
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const within = (n, [lo, hi]) => n >= lo - 1e-10 && n <= hi + 1e-10;
const logPoint = ({ p1, p2 }) => [Math.log10(p1), Math.log10(p2)];
const validPlotPoint = xy => xy.every(n => within(n, logLimits));
const isVisible = ([x,y], view) => within(x, view.x) && within(y, view.y);
const identical = (a, b) => a.p1 === b.p1 && a.p2 === b.p2;

function constrain(start, span) {
  const lo = clamp(start, logMin, logMax - span);
  return [lo, lo + span];
}
function zoom(range, factor, fraction) {
  const length = range[1] - range[0];
  const span = clamp(factor * length, .32, logMax - logMin);
  return constrain(range[0] + fraction * (length - span), span);
}
function shift(range, fraction) {
  const span = range[1] - range[0];
  return constrain(range[0] + span * fraction, span);
}
function includePoints(view, points) {
  const positions = points.map(logPoint).filter(validPlotPoint);
  const include = ([lo,hi], axis) => {
    for (const xy of positions) {
      if (xy[axis] <= lo + .08) lo = xy[axis] - .18;
      if (xy[axis] >= hi - .08) hi = xy[axis] + .18;
    }
    return [Math.max(lo, logMin), Math.min(hi, logMax)];
  };
  return { x: include(view.x,0), y: include(view.y,1) };
}
function ticks(range, pixels, gap) {
  const span = range[1] - range[0];
  const mantissas = span <= .75 ? [1,2,3,4,5,6,7,8,9] : [1,2,5];
  const candidates = [];
  for (let decade = Math.floor(range[0]); decade <= Math.floor(range[1]); decade += 1) {
    for (const m of mantissas) {
      const log = decade + Math.log10(m);
      if (within(log, range)) candidates.push({ log, value: m * 10 ** decade, priority: m === 1 ? 0 : m === 2 || m === 5 ? 1 : 2 });
    }
  }
  const labeled = [];
  for (const tick of candidates.sort((a,b) => a.priority - b.priority)) {
    const pos = (tick.log - range[0]) / span * pixels;
    if (labeled.every(other => Math.abs(pos - other) >= gap)) {
      labeled.push(pos);
      tick.label = decimal.format(tick.value);
    }
  }
  return candidates;
}
function curveData(mode) {
  if (!cache.has(mode)) {
    cache.set(mode, levels.flatMap(level => {
      const points = traceIsoline(mode,level);
      if (points.length < 2) return [];
      const path = points.map(([x,y],i) => `${i ? 'L' : 'M'}${x.toFixed(9)},${y.toFixed(9)}`).join('');
      return [{ level, points, path, major: majorLevels.has(level) }];
    }));
  }
  return cache.get(mode);
}
function curveLabels(curves, plot, mapX, mapY) {
  const bounds = [
    plot.left + 18, plot.left + plot.width - 18, plot.top + 12, plot.top + plot.height - 12,
  ];
  const used = [];
  const markup = [];
  const rank = curves.map((c,i) => ({ ...c, index: i })).sort((a,b) => Number(b.major) - Number(a.major));
  for (const {points,level,index} of rank) {
    const label = decimal.format(level);
    const halfWidth = label.length * 3.65 + 3;
    const visible = [];
    for (const [x,y] of points) {
      const px = mapX(x), py = mapY(y);
      if (px >= bounds[0] + halfWidth - 14 && px <= bounds[1] - halfWidth + 14 &&
          py >= bounds[2] && py <= bounds[3]) visible.push([px,py]);
    }
    if (!visible.length) continue;
    const preferences = [.22,.44,.63,.80,.09,.94];
    const choices = preferences.map((_,i) => preferences[(index + i) % preferences.length]);
    for (const percent of choices) {
      const [x,y] = visible[Math.round((visible.length - 1) * percent)];
      if (used.some(p => Math.abs(x - p.x) < halfWidth + p.halfWidth + 4 && Math.abs(y - p.y) < 16)) continue;
      used.push({ x,y,halfWidth });
      markup.push(`<text class="iso-label" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${label}</text>`);
      break;
    }
  }
  return markup.join('');
}

export function createCoefficientPlots(root, choosePart, showTheory, onReadPoint = () => {}) {
  const get = id => root.querySelector(`#${id}`);
  const svg = get('iso-plot');
  const tabs = [...root.querySelectorAll('[data-iso-mode]')];
  const parts = [...root.querySelectorAll('[data-iso-part]')];
  const form = get('iso-point-form');
  const inputs = [form.elements.namedItem('p1'),form.elements.namedItem('p2')];
  const message = get('iso-point-message');
  const readButton = get('iso-confirm-point'), boundaryButton = get('iso-boundary-point');
  let pending = null;
  const labNote = get('iso-lab-note');
  const pinLocation = get('iso-pin-location'), findPin = get('iso-find-pin'), pinNote = get('iso-pin-location-note');
  const readout = get('iso-readout-values'), readLabel = get('iso-readout-label'), glance = get('iso-glance');
  const readFields = [get('iso-read-p1'),get('iso-read-p2'),get('iso-read-q')];
  const states = Object.fromEntries(Object.keys(modes).map(key => [key,{ view:base(), follow:true, pin:null }]));
  let mode = 'parallel', lab = null, selected = 0;
  let collected = {parallel:[null,null],perpendicular:[null,null]};
  let width = 0, plot = null, viewportKey = '', curvesMode = '';
  let frame = 0, hover = null, drag = null;
  const state = () => states[mode];

  svg.innerHTML = `
    <defs><clipPath id="iso-clip"><rect/></clipPath></defs>
    <g aria-hidden="true">
      <g data-iso-layer="grid"></g>
      <g clip-path="url(#iso-clip)">
        <g data-iso-layer="curves"></g>
        <g data-iso-layer="labels"></g>
        <g data-iso-layer="markers"></g>
        <g data-iso-layer="cursor" class="iso-cursor"></g>
      </g>
      <g data-iso-layer="axes"></g>
    </g>`;
  const clip = svg.querySelector('#iso-clip rect');
  const layers = Object.fromEntries([...svg.querySelectorAll('[data-iso-layer]')].map(g => [g.dataset.isoLayer,g]));
  const mapX = x => plot.left + (x - state().view.x[0]) * plot.sx;
  const mapY = y => plot.top + plot.height - (y - state().view.y[0]) * plot.sy;
  const pointsAt = key => lab?.[key] ?? [];

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function setMode(next) {
    if (!modes[next]) return;
    clearPreview();
    mode = next;
    hover = null;
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.isoMode === mode));
    get('iso-caption').textContent = modes[mode].caption;
    get('iso-axes-note').textContent = modes[mode].axes;
    showTheory(mode);
    clearPreview();
    updateLabLabels();
    updateReadout();
    updatePinLocation();
    schedule();
  }
  function setLab(names, result, index, angle) {
    const { p1, largeP2, smallP2, largeQ, smallQ, largeQPerp, smallQPerp } = result;
    const changed = !lab || lab.angle !== angle || lab.parallel[0].p1 !== p1 || lab.parallel[0].p2 !== largeP2;
    if (changed) { resetReading(); }
    lab = {
      angle, operation:result.operation, zero:result.shift===0, widths:[result.largeWidth,result.smallWidth],
      parallel: [
        { name:names[0], p1, p2:largeP2, q:largeQ },
        { name:names[1], p1, p2:smallP2, q:smallQ },
      ],
      perpendicular: [
        { name:names[0], p1:largeP2, p2:p1, q:largeQPerp },
        { name:names[1], p1:smallP2, p2:p1, q:smallQPerp },
      ],
    };
    selected = index;
    for (const [key,st] of Object.entries(states)) {
      if (st.follow) st.view = includePoints(base(), pointsAt(key));
    }
    updateLabLabels();
    schedule();
  }
  function updateLabLabels() {
    if (!lab) return;
    get('iso-angle').textContent = `α = ${lab.angle}`;
    const correction = mode==='perpendicular';
    pointsAt(mode).forEach(({ name,p1,p2,q },index) => {
      const button = parts[index];
      button.setAttribute('aria-pressed',String(index === selected));
      button.querySelector('strong').textContent = name;
      const width = `w = ${decimal.format(Number(lab.widths[index].toFixed(3)))} м`;
      const role = index===0
        ? lab.operation==='subtract'?'Світна поверхня разом із продовженням':''
        : lab.operation==='edge'?'Нульовий внесок'
        : correction ? lab.zero?'Поправка при 0° дорівнює нулю':'Віднімаємо коефіцієнт у поправці ΔE'
        : lab.operation==='subtract'?'Внесок віднімаємо':'Внесок додаємо';
      button.querySelector('.iso-part-role').textContent = role?`${width} · ${role}`:width;
      button.querySelector('small').textContent = `p₁ = ${fmt(p1)} · p₂ = ${fmt(p2)}`;
      const value = collected[mode][index];
      const status = button.querySelector('.iso-part-value');
      status.textContent = Number.isFinite(value) ? `q = ${fmt(value,3)} % · Зчитано` : index===selected ? 'Натисніть на точку на номограмі' : 'Не зчитано';
      status.classList.toggle('is-collected',Number.isFinite(value));
    });
    updateBoundary();
  }
  function updateLabNote() {
    const pts = pointsAt(mode);
    if (!pts.length) return;
    const zero = pts.findIndex(p => p.p1 === 0 || p.p2 === 0);
    const below = pts.findIndex(p => p.p1 > 0 && p.p2 > 0 && !validPlotPoint(logPoint(p)));
    const outside = pts.map(logPoint).flatMap((xy,i) => validPlotPoint(xy) && !isVisible(xy,state().view) ? [i + 1] : []);
    const notes = [];
    if (identical(...pts)) notes.push('Точки 1 і 2 збігаються.');
    if (zero >= 0) notes.push(`Точка ${zero + 1} має нульову координату і не відображається на логарифмічній шкалі. Оберіть її та скористайтеся кнопкою граничної точки.`);
    if (below >= 0) notes.push(`Точка ${below + 1} поза діапазоном осей. Для неї передбачено окрему кнопку фіксації.`);
    if (outside.length) notes.push(`Поза видимою областю: ${outside.join(', ')}. Скористайтеся кнопкою «Показати точки».`);
    labNote.hidden = !notes.length;
    labNote.textContent = notes.join(' ');
  }
  function draw() {
    frame = 0;
    if (!width || !svg.clientWidth || !lab) return;
    const { view } = state();
    const key = [mode,width,...view.x,...view.y].join('|');
    if (key !== viewportKey) {
      viewportKey = key;
      drawViewport(view);
    }
    updateLabNote();
    updatePinLocation();
    drawMarkers();
    drawCursor();
  }
  function drawViewport(view) {
    const W = width, H = clamp(Math.round(W * .58),320,420);
    const left = W < 420 ? 62 : 68, top = 27;
    const pw = W - left - 20, ph = H - top - 44;
    plot = { left,top,width:pw,height:ph,sx:pw/(view.x[1]-view.x[0]),sy:ph/(view.y[1]-view.y[0]) };
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    for (const [k,v] of Object.entries({ x:left,y:top,width:pw,height:ph })) clip.setAttribute(k,v);
    const xTicks = ticks(view.x,pw,W < 420 ? 48 : 56), yTicks = ticks(view.y,ph,26);
    const bottom = top + ph, right = left + pw;
    const grid = (k,d) => `<path class="iso-grid ${k === 0 ? 'iso-grid-major' : ''}" d="${d}"/>`;
    layers.grid.innerHTML = [
      `<rect x="${left}" y="${top}" width="${pw}" height="${ph}" fill="#fff"/>`,
      ...xTicks.map(({log,priority}) => grid(priority,`M${mapX(log)} ${top}V${bottom}`)),
      ...yTicks.map(({log,priority}) => grid(priority,`M${left} ${mapY(log)}H${right}`)),
    ].join('');
    const tick = (x,y,value,anchor='middle') => `<text class="iso-tick" text-anchor="${anchor}" x="${x}" y="${y}">${value}</text>`;
    layers.axes.innerHTML = [
      `<rect class="iso-frame" x="${left}" y="${top}" width="${pw}" height="${ph}"/>`,
      ...xTicks.filter(t => t.label).map(({log,label}) => tick(clamp(mapX(log),left,W - 24),bottom + 17,label)),
      ...yTicks.filter(t => t.label).map(({log,label}) => tick(left - 7,mapY(log) + 4,label,'end')),
      `<text class="iso-axis" x="${left - 3}" y="17">p₂</text>`,
      `<text class="iso-axis" x="${right}" y="${H-8}" text-anchor="end">p₁</text>`,
      `<text class="iso-axis" x="${right}" y="17" text-anchor="end">q, %</text>`,
    ].join('');
    const curves = curveData(mode);
    if (curvesMode !== mode) {
      curvesMode = mode;
      layers.curves.innerHTML = curves.map(({path,major}) =>
        `<path class="iso-line${major ? ' major' : ''}" d="${path}"/>`).join('');
    }
    layers.curves.setAttribute('transform', `translate(${mapX(0)},${mapY(0)}) scale(${plot.sx},${-plot.sy})`);
    layers.labels.innerHTML = curveLabels(curves,plot,mapX,mapY);
  }
  function drawMarkers() {
    let pts = pointsAt(mode);
    const coincident = pts.length === 2 && identical(...pts);
    if (coincident) pts = pts.slice(0,1);
    layers.markers.innerHTML = pts.map((point,index) => {
      const xy = logPoint(point);
      if (!isVisible(xy,state().view)) return '';
      const x = mapX(xy[0]), y = mapY(xy[1]), active = coincident || index === selected;
      const nearRight = x > plot.left + plot.width - 30;
      const anchor = nearRight ? 'end' : 'start';
      const label = coincident ? '1/2' : index + 1;
      const labelY = y <= plot.top + 16 ? y + 19 : y - 8;
      return `<circle class="iso-lab-mark ${active ? '' : 'secondary'}" cx="${x}" cy="${y}" r="5.4"/>` +
        (active ? `<circle class="iso-lab-mark active-ring" cx="${x}" cy="${y}" r="8.5"/>` : '') +
        `<text class="iso-mark-letter" text-anchor="${anchor}" x="${x + (nearRight ? -10 : 10)}" y="${labelY}">${label}</text>`;
    }).join('');
  }
  function drawCursor() {
    if (!plot) return;
    const pin = state().pin, shown = hover && isVisible(logPoint(hover),state().view);
    let markup = '';
    if (pin && isVisible(logPoint(pin),state().view)) {
      const [x,y] = logPoint(pin);
      const px = mapX(x), py = mapY(y);
      markup += `<rect class="iso-pin-plot" x="${px-4.5}" y="${py-4.5}" width="9" height="9" transform="rotate(45 ${px} ${py})"/>`;
    }
    if (shown) {
      const [x,y] = logPoint(hover);
      const px = mapX(x), py = mapY(y);
      markup += `<path d="M${plot.left} ${py}H${px}V${plot.top + plot.height}"/><circle cx="${px}" cy="${py}" r="4.5"/>`;
    }
    layers.cursor.innerHTML = markup;
  }
  function updateReadout() {
    const point = state().pin ?? hover;
    readout.hidden = !point;
    readLabel.textContent = pending ? 'Зафіксована розрахункова точка' : state().pin ? 'Зафіксована точка' : hover ? 'Під курсором' : 'Натисніть на активну розрахункову точку.';
    if (!point) {
      glance.textContent = 'Натисніть на активну точку, потім «Зчитати».';
      return;
    }
    const values = [fmt(point.p1),fmt(point.p2),fmt(coefficient[mode](point.p1,point.p2),3)];
    values.forEach((value,i) => { readFields[i].textContent = value; });
    glance.textContent = `p₁ = ${values[0]} · p₂ = ${values[1]} · q = ${values[2]} %`;
  }
  function syncInputs(point) {
    for (const [i,value] of [point.p1,point.p2].entries()) inputs[i].value = fmt(value);
  }
  // Вибір, фіксація та підтвердження є окремими діями.
  function clearPreview() {
    pending = null;
    state().pin = null;
    hover = null;
    inputs.forEach(input=>{input.value='';input.removeAttribute('aria-invalid');});
    readButton.disabled = true;
    message.textContent = '';
    updateReadout();
    updatePinLocation();
    schedule();
  }
  function updateBoundary() {
    const point = pointsAt(mode)[selected];
    boundaryButton.hidden = !point || validPlotPoint(logPoint(point));
  }
  function pinAt(point, indices = []) {
    state().pin = point;
    syncInputs(point);
    hover = null;
    pending = indices.length ? { mode, selected, point, indices } : null;
    readButton.disabled = !pending;
    message.textContent = pending
      ? 'Точку зафіксовано. Натисніть «Зчитати», щоб перенести q.'
      : 'Це довільна точка графіка. Натисніть на активну синю розрахункову точку.';
    updateReadout();
    updatePinLocation();
    schedule();
  }
  function resetReading() {
    for (const st of Object.values(states)) { st.pin = null; st.follow = true; }
    clearPreview();
  }
  function setCollected(values) {
    collected = values;
    updateLabLabels();
  }
  function selectPart(index) {
    const point = pointsAt(mode)[index];
    if (!point) return;
    clearPreview();
    choosePart(index);
    const xy = logPoint(point);
    if (validPlotPoint(xy) && !isVisible(xy,state().view)) setView(includePoints(base(),pointsAt(mode)),true);
    message.textContent = validPlotPoint(xy)
      ? `Оберіть точку ${index+1} на номограмі.`
      : 'Точка поза логарифмічною шкалою. Зафіксуйте її окремою кнопкою.';
    updateBoundary();
  }
  function fixSelectedPoint() {
    const pts = pointsAt(mode), point = pts[selected];
    if (!point) return;
    const indices = pts.length===2 && identical(...pts) ? [0,1] : [selected];
    pinAt(point, indices);
  }
  function updatePinLocation() {
    const {pin,view} = state();
    if (!pin) { pinLocation.hidden = true; return; }
    const xy = logPoint(pin);
    const valid = validPlotPoint(xy);
    pinLocation.hidden = valid && isVisible(xy,view);
    findPin.hidden = !valid;
    if (!pinLocation.hidden) {
      pinNote.textContent = valid
        ? 'Зафіксована точка поза графіком у поточному масштабі.'
        : 'Ці координати поза діапазоном логарифмічних осей. Значення q подано числом.';
    }
  }
  function setView(view, follow = false) {
    state().view = view;
    state().follow = follow;
    hover = null;
    updateReadout();
    updatePinLocation();
    schedule();
  }
  function scale(factor,fx = .5,fy = .5) {
    const { x,y } = state().view;
    setView({ x:zoom(x,factor,fx), y:zoom(y,factor,fy) });
  }
  function fraction(event) {
    const matrix = svg.getScreenCTM();
    if (!matrix || !plot) return null;
    const { x,y } = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    return [(x - plot.left) / plot.width,1 - (y - plot.top) / plot.height];
  }
  const inPlot = coords => coords?.every(v => v >= 0 && v <= 1);
  function at([fx,fy]) {
    const { x,y } = state().view;
    const interpolate = ([lo,hi],t) => 10 ** (lo + (hi - lo) * t);
    return { p1:interpolate(x,fx), p2:interpolate(y,fy) };
  }
  function onMove(event) {
    const where = fraction(event);
    if (drag && event.pointerId === drag.id && where) {
      const [dx,dy] = where.map((n,i)=>n-drag.start[i]);
      if (!drag.moved && Math.hypot(dx*plot.width,dy*plot.height) < 4) return;
      drag.moved = true;
      svg.dataset.dragging = '';
      setView({ x:shift(drag.view.x,-dx), y:shift(drag.view.y,-dy) });
      return;
    }
    hover = inPlot(where) ? at(where) : null;
    updateReadout();
    drawCursor();
  }
  svg.addEventListener('pointerdown',event => {
    const where = fraction(event);
    if (event.button !== 0 || drag || !inPlot(where)) return;
    svg.focus({ preventScroll:true });
    svg.setPointerCapture(event.pointerId);
    drag = { id:event.pointerId, start:where, view:state().view, moved:false };
  });
  svg.addEventListener('pointermove',onMove);
  svg.addEventListener('pointerleave',() => { hover = null; updateReadout(); drawCursor(); });
  function stopPointer(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (event.type === 'pointerup' && !drag.moved) {
      const where = fraction(event);
      if (inPlot(where)) {
        const target = at(where), xy = logPoint(target);
        const hits = pointsAt(mode).map((point,index)=>{
          const mark=logPoint(point);
          return {index,distance:isVisible(mark,state().view)?Math.hypot((mark[0]-xy[0])*plot.sx,(mark[1]-xy[1])*plot.sy):Infinity};
        }).filter(hit=>hit.distance<=12).sort((a,b)=>a.distance-b.distance);
        if (hits.some(hit=>hit.index===selected)) fixSelectedPoint();
        else if (hits.length) {
          clearPreview();
          message.textContent = `Спочатку оберіть потрібний прямокутник праворуч. Активна точка ${selected+1}.`;
        } else pinAt(target);
      }
    }
    delete svg.dataset.dragging;
    drag = null;
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) svg.addEventListener(type,stopPointer);
  svg.addEventListener('wheel',event => {
    const where = fraction(event);
    if (event.ctrlKey || document.activeElement !== svg || !event.deltaY || !inPlot(where)) return;
    event.preventDefault();
    scale(event.deltaY > 0 ? 1.25 : .8,...where);
  },{ passive:false });
  svg.addEventListener('keydown',event => {
    const key = event.key;
    if (key === '+' || key === '=') scale(.8);
    else if (key === '-' || key === '−') scale(1.25);
    else if (key === '0') setView(base());
    else if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key)) {
      const {x,y} = state().view, step = .12;
      setView({ x:shift(x,key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0),
        y:shift(y,key === 'ArrowDown' ? -step : key === 'ArrowUp' ? step : 0) });
    } else return;
    event.preventDefault();
  });

  get('iso-zoom-in').addEventListener('click',() => scale(.8));
  get('iso-zoom-out').addEventListener('click',() => scale(1.25));
  get('iso-reset').addEventListener('click',() => setView(base()));
  get('iso-fit').addEventListener('click',() => setView(includePoints(base(),pointsAt(mode)),true));
  findPin.addEventListener('click',() => {
    if (state().pin && validPlotPoint(logPoint(state().pin))) setView(includePoints(state().view,[state().pin]));
    svg.focus({preventScroll:true});
  });
  for (const tab of tabs) tab.addEventListener('click',() => setMode(tab.dataset.isoMode));
  for (const [index,button] of parts.entries()) button.addEventListener('click',() => selectPart(index));
  boundaryButton.addEventListener('click',() => {
    const point = pointsAt(mode)[selected];
    if (point && !validPlotPoint(logPoint(point))) fixSelectedPoint();
  });
  form.addEventListener('submit',event => {
    event.preventDefault();
    if (!pending || pending.mode!==mode || pending.selected!==selected) return;
    const { point, indices } = pending;
    const q = coefficient[mode](point.p1,point.p2);
    if (!Number.isFinite(q)) return;
    onReadPoint(mode,indices,q);
    pending = null;
    readButton.disabled = true;
    message.textContent = indices.length===2
      ? `q = ${fmt(q,3)} % перенесено для обох прямокутників.`
      : `q = ${fmt(q,3)} % перенесено до розрахунку (точка ${indices[0]+1}).`;
    updateReadout();
    schedule();
  });
  new ResizeObserver(([entry]) => {
    const next = Math.round(entry.contentRect.width);
    if (next && next !== width) {
      width = next;
      schedule();
    }
  }).observe(svg);
  setMode(mode);
  return { setMode, setLab, setCollected, resetReading };
}
