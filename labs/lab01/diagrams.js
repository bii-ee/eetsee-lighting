import { appendixAt } from './calculation.js';
import { geometry, surfacePoint, workPlane, workPlaneFor } from './model.js';
import { fieldImage } from './light-field.js';
import { makeSceneGuides } from './scene-guides.js';

const ns = 'http://www.w3.org/2000/svg';
const lux = new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const decimalFormats = Array.from({ length: 5 }, (_, digits) => new Intl.NumberFormat('uk-UA', { maximumFractionDigits: digits }));
const decimal = digits => decimalFormats[digits];
const lengthFormat = new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
const chartScaleFormat = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 6 });
const signedAngle = angle => `${angle < 0 ? '−' : angle > 0 ? '+' : ''}${decimal(4).format(Math.abs(angle))}°`;
const viewWidth = (root, fallback) => Math.max(236, Math.round(root.clientWidth || fallback));
const shifted = ([x, y], dx, dy) => [x + dx, y + dy];
const mid = ([x1, y1], [x2, y2]) => [(x1 + x2) / 2, (y1 + y2) / 2];

function el(tag, attrs = {}, label) {
  const element = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
  if (label !== undefined) element.textContent = label;
  return element;
}

function line(a, b, css) {
  return el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: css });
}

function polygon(points, css) {
  return el('polygon', { points: points.map((p) => p.join(',')).join(' '), class: css });
}

function dot([x, y], radius, css) {
  return el('circle', { cx: x, cy: y, r: radius, class: css });
}

function label([x, y], value, css = 'svg-label', anchor = 'start') {
  return el('text', { x, y, class: css, 'text-anchor': anchor }, value);
}

export function drawStand(root, degrees, powered, view = 'axon', dimensions = false, showField = false, setup = geometry) {
  root.dataset.projection = view;
  if (view === 'side' || view === 'top') return drawTechnical(root, degrees, powered, view, dimensions, showField, setup);
  root.classList.remove('has-field');
  const width = viewWidth(root,620);
  const height = Math.min(435, Math.max(248, Math.round(width*.64)));
  root.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const { a, b, h, lampCount } = setup;
  const { xMin, xMax, yMin, yMax } = workPlaneFor(setup);
  const extent = Math.max(1, xMax/workPlane.xMax, (yMax-yMin)/(workPlane.yMax-workPlane.yMin), (h+.175)/(geometry.h+.175));
  const lateral = Math.min((width-20)/550,height/390), vertical = (height-5)/415;
  const map = (x, y, z) => [width/2 + lateral * (214*x/extent + 121*(y/extent-.23)), vertical * (336 + (37*x - 70*y - 138*z)/extent)];
  const face = (u, v, n = 0) => map(...surfacePoint(u, v, degrees, n,setup));
  const corners = (n) => [face(-b / 2, 0, n), face(b / 2, 0, n), face(b / 2, a, n), face(-b / 2, a, n)];
  const [f0, f1, f2, f3] = corners(0);
  const [t0, t1, t2, t3] = corners(0.06);
  const detector = map(0, 0, 0);
  const table = [map(xMin, yMin, 0), map(xMax, yMin, 0), map(xMax, yMax, 0), map(xMin, yMax, 0)];
  const mountTop = map(0, yMax-.015, h);
  const plate = [[-.24,0],[.24,0],[.24,-Math.min(.67,h+.14)],[-.24,-Math.min(.67,h+.14)]].map(([x,z])=>map(x,yMax-.02,h+.175+z));

  root.replaceChildren(
    el('title', {}, 'Проєкція стенда: ' + ({axon:'аксонометрія',side:'збоку',top:'згори'}[view])),
    polygon([table[0], table[1], map(xMax, yMin, -0.07), map(xMin, yMin, -0.07)], 'table-front'),
    polygon([table[1], table[2], map(xMax, yMax, -0.07), map(xMax, yMin, -0.07)], 'table-front'),
    polygon(table, 'work-plane'),
  );

  if (powered && showField) {
    const [[x0, y0], [x1, y1], , [x3, y3]] = table;
    root.append(el('image', { href: fieldImage(degrees,setup), width: 1, height: 1,
      preserveAspectRatio: 'none', transform: `matrix(${x1 - x0} ${y1 - y0} ${x3 - x0} ${y3 - y0} ${x0} ${y0})` }));
  }

  root.append(
    line(map(0,yMax+.021,-.04), map(0,yMax+.021,h+.175), 'mount'),
    polygon(plate,'mount-plate'),
    line(mountTop, face(0, a), 'mount'),
    polygon([t0, t1, t2, t3], 'lamp-back'),
    polygon([t0, t1, f1, f0], 'lamp-rim'),
    polygon([t1, t2, f2, f1], 'lamp-rim'),
    polygon([t3, t0, f0, f3], 'lamp-rim'),
    polygon([f0, f1, f2, f3], 'lamp-face'),
  );

  for (let i = 0; i < lampCount; i += 1) {
    const u = b * ((i + 0.5) / lampCount - 0.5);
    root.append(line(face(u, a * .035 / .6), face(u, a * (1 - .035 / .6)), powered ? 'tube lit' : 'tube'));
  }
  for (let i = 1; i < lampCount; i += 1) {
    const u = b * (i / lampCount - 0.5);
    root.append(line(face(u, 0), face(u, a), 'raster-rule'));
  }
  for (let i = 1; i < 8; i += 1) {
    const v = a * i / 8;
    root.append(line(face(-b / 2, v), face(b / 2, v), 'raster-rule'));
  }

  const [dx, dy] = detector, [mx,my] = map(.46,-.16,.028);
  root.append(
    line([dx + 4, dy + 1], [mx - 8, my + 2], 'meter-cable'),
    el('rect', { x: mx - 14, y: my - 9, width: 28, height: 20, rx: 3, class: 'meter-shape' }),
    el('rect', { x: mx - 9, y: my - 5, width: 18, height: 6, rx: 1.5, class: 'meter-screen' }),
    el('ellipse', { cx: dx, cy: dy, rx: 7, ry: 4.8, class: 'sensor' }),
    label([dx-10,dy-9],'А','svg-math diagram-label','end'),
  );
  if (dimensions) root.append(makeSceneGuides(point=>map(...point),degrees,width,height,true,setup));
}

function dimension(root, start, end, caption, position, anchor = 'middle', css = 'dimension-line') {
  const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
  if (length < .1) return;
  const dx = -(end[1] - start[1]) * 4 / length, dy = (end[0] - start[0]) * 4 / length;
  root.append(line(start, end, css),
    line(shifted(start, -dx, -dy), shifted(start, dx, dy), css),
    line(shifted(end, -dx, -dy), shifted(end, dx, dy), css));
  if (caption) root.append(label(position, caption, 'svg-note diagram-label', anchor));
}

export function drawPreparation(plan, side, setup = geometry) {
  const { a, b, h } = setup;
  const center = 126, scale = Math.min(102/a,144/b);
  const x0 = center - b * scale / 2, x1 = center + b * scale / 2;
  const y0 = 42, y1 = y0 + a * scale;
  const C = [center, (y0 + y1) / 2], A = [center, y1];
  plan.replaceChildren(
    el('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, class: 'work-plane' }),
    line([center,y0-5], [center,y1+7], 'rotation-axis'),
    dot(C, 4.1, 'center-projection'), dot(A, 5, 'sensor'),
    label(shifted(C, 9, -6), 'C', 'svg-math diagram-label'),
    label(shifted(A, 9, 15), 'А', 'svg-math diagram-label'),
  );
  dimension(plan, [x0, 24], [x1,24], `b = ${lengthFormat.format(b)} м`, [center, 16]);
  dimension(plan, [x1 + 20, y0], [x1 + 20, y1], `a = ${lengthFormat.format(a)} м`, [x1 + 29,C[1]+5], 'start');
  const px = 189, ground = 149, sideScale = Math.min(110/h,174/b), top = ground - h * sideScale;
  const N = [px, top], S = [px, ground];
  side.replaceChildren(
    line([40,ground], [289,ground], 'horizontal-axis'),
    line(N,S,'vertical-guide'),
    line([px-b*sideScale/2,top], [px+b*sideScale/2,top], 'construction-base'),
    line([px-b*sideScale/2,top], [px+b*sideScale/2,top], 'large-part'),
    dot(N, 4.4, 'pivot-point'), label(shifted(N, 0,-11), 'N', 'svg-math', 'middle'),
    el('rect', { x:px-10, y:ground-4, width:20,height:5,rx:2,class:'sensor' }),
    label(shifted(S, 13, 19), 'А', 'svg-math'),
    label([41,174], 'Робоча площина', 'svg-note'),
  );
  dimension(side, [87,top], [87,ground], `h = ${lengthFormat.format(h)} м`, [77,(top+ground)/2+5], 'end');
}

export function drawConstruction(root, degrees, result, setup = geometry) {
  const { b, h } = setup;
  const alpha = degrees * Math.PI / 180;
  const sin = Math.sin(alpha), cos = Math.cos(alpha);
  const magnitude = Math.abs(degrees);
  const width = viewWidth(root, 690);
  const height = width < 470 ? 300 : width < 620 ? 325 : 365;
  const scale = Math.min((height-132)/h,(height-97)/(h+b/2*Math.abs(sin)),(width/2-37)/Math.max(.95*h/geometry.h,b/2));
  const a = [width / 2, height - 46];
  const map = (x, z) => [a[0] + scale * x, a[1] - scale * z];
  const face = (u, offset = 0) => {
    const [x,,z] = surfacePoint(u, 0, degrees, offset,setup);
    return map(x,z);
  };
  const aux = (u) => map(u * cos, -u * sin);
  const n = face(0), side = degrees < 0 ? -1 : 1;
  const m = face(side * result.shift);
  const near = face(side * b / 2), far = face(-side * b / 2);
  const [nx, ny] = n, [mx, my] = m;
  const subtract = result.operation === 'subtract';
  const edge = result.operation === 'edge';

  root.setAttribute('viewBox', `0 0 ${width} ${height}`);
  root.replaceChildren(
    el('title', {}, `Побудова для α = ${signedAngle(degrees)}`),
    line([16,a[1]], [width-16,a[1]], 'horizontal-axis'),
    line(n,a,'vertical-guide'),
    label([a[0]-side*17, (a[1]+ny)/2+4], degrees === 0 ? 'h = h′' : 'h', 'svg-math diagram-label', side > 0 ? 'end' : 'start'),
    line(far,near,'construction-base'),
  );

  if (degrees !== 0) {
    const leg = 8, radius = width < 390 ? 29 : 36;
    const auxSpan = Math.min(.28*h/geometry.h, 24 / (scale * Math.abs(sin)));
    const arcEnd = [nx + radius * cos, ny + radius * sin];
    const along = [-side * cos * leg, -side * sin * leg];
    const normal = [-sin * leg, cos * leg];
    const rightAngle = [
      shifted(m,...along), shifted(m,along[0]+normal[0],along[1]+normal[1]), shifted(m,...normal)
    ];
    const length = Math.hypot(mx-a[0],my-a[1]);
    const offset = magnitude > 62 ? -24 : 16;
    const hPoint = shifted(mid(a,m), offset * (a[1]-my)/length*side, offset * (mx-a[0])/length*side);
    root.append(
      line(aux(-auxSpan),aux(auxSpan),'auxiliary'),
      line(a,m,'perpendicular'),
      el('polyline',{points:rightAngle.map(p=>p.join(',')).join(' '),class:'angle-arc'}),
      label(shifted(hPoint,0,4),'h′','svg-math diagram-label',magnitude > 62 ? 'middle' : side>0 ? 'start' : 'end'),
      line(n,[nx+radius+17,ny],'angle-guide'),
      el('path',{d:`M${nx+radius},${ny} A${radius},${radius} 0 0 ${degrees>0?1:0} ${arcEnd.join(',')}`,class:'angle-arc'}),
    );
    if (magnitude > 62) root.append(line(shifted(hPoint,side*3,6),shifted(mid(a,m),0,-3),'diagram-leader'));
    const arcLabelSide = Math.abs(degrees) < 22 ? -Math.sign(degrees) : Math.sign(degrees);
    root.append(label([nx+radius+24,ny+arcLabelSide*(magnitude<22?9:18)+5],'α','svg-math diagram-label'));
  }

  if (subtract) {
    root.append(line(far,near,'large-part'), line(near,m,'virtual-part'));
    const offset = Math.min(h/geometry.h,b/geometry.b);
    const start = face(-side*b/2,.12*offset), end = face(side*result.shift,.12*offset);
    const titleAt = face(side*(result.shift-b/2)/2,.225*offset);
    dimension(root,start,end,'',titleAt,'middle','extended-dimension');
    const name = label([titleAt[0]+side*3,Math.max(19,titleAt[1]-(magnitude>65?14:0))],'b','svg-math diagram-label','middle');
    name.append(el('tspan', { 'baseline-shift': 'sub', 'font-size': '11px', 'font-style': 'normal' }, 'вел'));
    root.append(name);
  } else {
    root.append(line(far,m,'large-part'));
    if (!edge) root.append(line(m,near,'small-part'));
  }
  if (degrees === 0) {
    const y = ny-19;
    dimension(root,[far[0],y],[nx,y],'b/2',[(far[0]+nx)/2,y-6]);
    dimension(root,[nx,y],[near[0],y],'b/2',[(near[0]+nx)/2,y-6]);
  }

  root.append(
    dot(a,5.5,'sensor'),
    label(shifted(a,-side*13,23),'А','svg-math diagram-label',side>0?'end':'start'),
    label([width/2,height-8],'Горизонтальна робоча площина','svg-note','middle'),
  );
  if (degrees === 0) {
    root.append(dot(n,4.4,'pivot-point'), label(shifted(n,0,26),'N = M','svg-math diagram-label','middle'));
  } else {
    const N = shifted(n,-side*(width<420?31:42),side > 0 ? -22 : 29);
    const M = shifted(m,side*12,magnitude<22?19:-8);
    root.append(
      line(shifted(N,side*2,1),n,'diagram-leader'), dot(n,4.2,'pivot-point'),
      label(N,'N','svg-math diagram-label',side>0?'end':'start'),
      line(shifted(M,-side*3,-2),m,'diagram-leader'), dot(m,3.7,'projection-point'),
      label(M,'M','svg-math diagram-label',side>0?'start':'end'),
    );
  }
}

export function drawEdge(root, result, degrees) {
  const edge = result.operation === 'edge';
  const subtract = result.operation === 'subtract';
  const [left, end, m] = (edge ? [24,160,160] : subtract ? [24,105,234] : [24,239,109])
    .map(x=>degrees<0?320-x:x);
  const p = x => [x,27];
  root.replaceChildren(el('title', {}, 'Збільшений фрагмент біля кромки'),
    line(p(left),p(end),'construction-base'),
    line(p(left),p(subtract||edge?end:m),'large-part'),
  );
  if (!edge) {
    root.append(line(p(m),p(end),subtract?'virtual-part':'small-part'));
    const distance = result.smallWidth < .1 ? `${decimal(2).format(result.smallWidth*1000)} мм` : `${decimal(4).format(result.smallWidth)} м`;
    dimension(root,[m,49],[end,49],distance,[(m+end)/2,71]);
  }
  root.append(dot(p(m),4,'projection-point'));
  if (edge) root.append(label([end,17],'M на кромці','svg-note','middle'),label([end,56],'0 мм','svg-note','middle'));
  else root.append(label([m,17],'M','svg-math','middle'),label([end,17],'Кромка','svg-note','middle'));
}

const chartAngles = Array.from({ length: 17 }, (_, i) => -80 + i * 10);
export function drawChart(root, { entryAt, active = 0, interactive = true, setup = geometry }) {
  const curve = Array.from({ length: 161 }, (_, i) => {
    const angle = i - 80;
    return { angle, appendix: appendixAt(angle,setup).parallel };
  });
  const peak = Math.max(...curve.map(point=>point.appendix), ...chartAngles.map(angle=>entryAt(angle)?.value ?? 0));
  const power = 10 ** Math.floor(Math.log10(peak/5));
  const step = power * ([1,2,2.5,5,10].find(multiple=>multiple*power >= peak/5) ?? 20);
  const yMax = step * 5;
  const width = interactive ? viewWidth(root, 760) : 716;
  const compact = width < 520;
  const height = interactive ? (compact ? 258 : width < 780 ? 305 : 340) : 265;
  const x0 = Math.max(compact?41:52, 15 + chartScaleFormat.format(yMax).length * 8), x1 = width - 23, y0 = height - 44, y1 = 28;
  const x = angle => x0 + (x1-x0) * (angle+80)/160;
  const y = value => y0 - (y0-y1) * value/yMax;
  root.setAttribute('viewBox', `0 0 ${width} ${height}`);
  root.replaceChildren(el('title', {}, 'Освітленість у точці А залежно від кута повороту'));
  const yTicks = Array.from({length:6},(_,i)=>yMax*i/5);
  const xTicks = compact ? [-80,-40,0,40,80] : [-80,-60,-40,-20,0,20,40,60,80];
  for (const tick of yTicks) root.append(line([x0,y(tick)],[x1,y(tick)],'chart-grid'),
    label([x0-7,y(tick)+5],chartScaleFormat.format(tick),'chart-text','end'));
  for (const value of xTicks) root.append(line([x(value),y1],[x(value),y0],'chart-grid'),
    label([x(value),y0+20],signedAngle(value).slice(0,-1),'chart-text','middle'));
  root.append(line([x0,y1],[x0,y0],'chart-axis'), line([x0,y0],[x1,y0],'chart-axis'),
    label([x0,17],'E, лк','chart-text'), label([x1,y0+38],'α, °','chart-text','end'));
  if (interactive) root.append(line([x(active),y1],[x(active),y0],'chart-selected'));
  const trace = curve.map(({angle,appendix},i) => `${i?'L':'M'}${x(angle).toFixed(2)} ${y(appendix).toFixed(2)}`).join(' ');
  root.append(el('path',{d:trace,class:'chart-appendix-line'}));
  for (const angle of chartAngles) {
    const entry = entryAt(angle);
    if (!entry) continue;
    const [cx,cy] = [x(angle),y(entry.value)];
    const r = compact?3.6:4.25;
    const mark = entry.origin === 'demo'
      ? el('rect',{x:cx-r,y:cy-r,width:2*r,height:2*r,class:'chart-demo-point'})
      : dot([cx,cy],r+.45,'chart-journal-point');
    mark.append(el('title',{},`${signedAngle(angle)}: ${lux.format(entry.value)} лк · ${entry.origin==='demo'?'авто':'зі стенда'}`));
    root.append(mark);
  }
  if (interactive) {
    const entry = entryAt(active);
    const computed = curve[active+80].appendix;
    root.append(dot([x(active),y(entry?.value ?? computed)],entry?7:4.3,entry?'chart-active-point':'chart-expected-point'));
    const zone = (x1-x0)/16;
    for (const angle of chartAngles) {
      const area = el('rect',{x:x(angle)-zone/2,y:y1,width:zone,height:y0-y1,class:'chart-hit'});
      const sample = entryAt(angle);
      const value = curve[angle+80];
      area.append(el('title',{},`${signedAngle(angle)} · Розрахунок за додатком Б: ${lux.format(value.appendix)} лк${sample?` · Показ: ${lux.format(sample.value)} лк`:' · Показ не записано'}`));
      area.addEventListener('click',()=>root.dispatchEvent(new CustomEvent('select-angle',{detail:angle})));
      root.append(area);
    }
  }
}

function drawTechnical(root, degrees, powered, view, dimensions, showField, setup) {
  const { a,b,h } = setup, t = degrees * Math.PI / 180;
  const width = viewWidth(root, 650);
  const compact = width < 510;
  root.classList.toggle('has-field',view==='top'&&powered&&showField);
  if (view === 'top') {
    const {xMin,xMax,yMin,yMax} = workPlaneFor(setup);
    const scale = Math.min((width-38)/(xMax-xMin),(compact?322:420)/(yMax-yMin),width*.83/(xMax-xMin));
    const top = compact?36:39, height = top+scale*(yMax-yMin)+19;
    const X = x=>width/2+scale*x;
    const Y = y=>top+scale*(yMax-y);
    const table = {x:X(xMin),y:Y(yMax),width:scale*(xMax-xMin),height:scale*(yMax-yMin)};
    const lightWidth = b*scale*Math.cos(t), lightHeight = a*scale;
    const x = X(0)-lightWidth/2, y=Y(a);
    root.setAttribute('viewBox',`0 0 ${width} ${height}`);
    root.replaceChildren(el('title',{},'План робочої поверхні та проєкція світильника'),
      label([16,24],'Вигляд згори','svg-label'), label([width-16,24],`α = ${signedAngle(degrees)}`,'svg-math','end'),
      el('rect',{...table,rx:4,class:'work-plane'}));
    if (powered&&showField) root.append(el('image',{...table,href:fieldImage(degrees,setup),preserveAspectRatio:'none',transform:`translate(0 ${2*table.y+table.height}) scale(1 -1)`}));
    root.append(
      el('rect',{x,y,width:lightWidth,height:lightHeight,class:'plan-projection'}),
      line([X(0),y-9],[X(0),Y(0)+11],'rotation-axis'),
      dot([X(0),Y(0)],5.5,'sensor'),
      label([X(0)+12,Y(0)+18],'А','svg-math diagram-label'),
    );
    if (dimensions) {
      const widthText = degrees===0?`b = ${lengthFormat.format(b)} м`:`b cos α = ${decimal(3).format(b*Math.cos(t))} м`;
      dimension(root,[x,y-16],[x+lightWidth,y-16],widthText,[X(0),y-22]);
      dimension(root,[x-14,y],[x-14,y+lightHeight],'',[0,0]);
      const aLabel = label([x-22,y+lightHeight/2],`a = ${lengthFormat.format(a)} м`,'svg-note diagram-label','middle');
      aLabel.setAttribute('transform',`rotate(-90 ${x-22} ${y+lightHeight/2})`);
      root.append(aLabel);
    }
    const [cx, cy] = surfacePoint(0, a / 2, degrees,0,setup);
    const center = [X(cx), Y(cy)];
    root.append(dot(center,4.1,'center-projection'),
      label(shifted(center,9,-7),'C','svg-math diagram-label'));
    return;
  }
  const height = compact?325:385, ground=height-43;
  const scale = Math.min((ground-77)/h,(ground-58)/(h+b/2*Math.abs(Math.sin(t))),(width-54)/b);
  const map = (x,z)=>[width/2+scale*x,ground-scale*z];
  const point = u=>{const [x,,z]=surfacePoint(u,0,degrees,0,setup);return map(x,z);};
  const n = point(0), A = map(0,0), l = point(-b/2), r = point(b/2);
  root.setAttribute('viewBox',`0 0 ${width} ${height}`);
  root.replaceChildren(el('title',{},'Бічний переріз стенда'),
    label([16,24],'Бічний переріз','svg-label'),
    label([width-16,24],`α = ${signedAngle(degrees)}`,'svg-math','end'),
    line([20,ground],[width-20,ground],'horizontal-axis'),
    label([width/2,height-10],'Горизонтальна робоча площина','svg-note','middle'),
    line(n,A,'vertical-guide'),line(shifted(n,-65,0),shifted(n,68,0),'angle-guide'),
    line(l,r,'construction-base'),line(l,r,powered?'large-part':'horizontal-axis'),
    dot(n,4.8,'pivot-point'),
    label(shifted(n,-31,-22),'N','svg-math diagram-label','end'),
    line(shifted(n,-30,-20),n,'diagram-leader'),
    el('rect',{x:A[0]-11,y:ground-5,width:22,height:5,rx:2,class:'sensor'}),
    label(shifted(A,16,19),'А','svg-math'),
  );
  if(degrees!==0) {
    const rr=40, end=shifted(n,rr*Math.cos(t),rr*Math.sin(t));
    root.append(el('path',{d:`M ${n[0]+rr} ${n[1]} A ${rr} ${rr} 0 0 ${degrees>0?1:0} ${end[0]} ${end[1]}`,class:'angle-arc'}));
  }
  if(dimensions) {
    const dimX = compact?26:width*.16;
    dimension(root,[dimX,n[1]],[dimX,ground],`h = ${lengthFormat.format(h)} м`,[dimX+7,(ground+n[1])/2],'start');
    root.append(label([width-15,(ground+n[1])/2],`b = ${lengthFormat.format(b)} м`,'svg-note','end'));
    root.append(label([width-15,(ground+n[1])/2+20],`a = ${lengthFormat.format(a)} м (углиб)`,'svg-note','end'));
  }
}
