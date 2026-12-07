import { geometry, surfacePoint } from './model.js';

const ns = 'http://www.w3.org/2000/svg';
const angleText = angle => `${angle < 0 ? '−' : angle > 0 ? '+' : ''}${Math.abs(Math.round(angle * 10) / 10).toLocaleString('uk-UA')}°`;
const add = ([x, y], dx, dy) => [x + dx, y + dy];
const midpoint = ([x, y], [a, b]) => [(x + a) / 2, (y + b) / 2];

// Проєкція координат моделі [поперек, уздовж, висота] у метрах.
export function makeSceneGuides(project, degrees, width, height, guides, setup = geometry) {
  const make = (tag, attrs, content) => {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (content !== undefined) node.textContent = content;
    return node;
  };
  const group = make('g', {class:'stand-guides'});
  const line = (a, b, css) => {
    if (a && b) group.append(make('line', {x1:a[0],y1:a[1],x2:b[0],y2:b[1],class:css}));
  };
  const label = (point, value, css = '', align) => {
    if (!point) return;
    const [x,y] = point, margin = 7, room = value.length * 7.5;
    const anchor = align ?? (x + room + margin > width && x > width / 2 ? 'end' : 'start');
    const min = anchor === 'end' ? Math.min(room + margin, width - margin) : margin;
    const max = anchor === 'end' ? width - margin : Math.max(width - room - margin, margin);
    group.append(make('text', {
      x:Math.max(min,Math.min(max,x)), y:Math.max(22,Math.min(height-9,y)),
      'text-anchor':anchor, class:`stand-guide-label ${css}`
    }, value));
  };
  const dot = ([x,y], css) => group.append(make('circle', {cx:x,cy:y,r:3.3,class:css}));
  const { a, b, h } = setup;
  const n = project([0,0,h]);
  const origin = project([0,0,0]);
  if (guides && n && origin) {
    line(project([0,-.10,h]),project([0,a+.16,h]),'rotation-axis');
    const axis = project([0,a+.14,h]);
    if (axis) {
      const side = axis[0] - n[0] > 10 ? 1 : -1;
      line(axis,add(axis,side*17,-17),'axis-leader');
      label(add(axis,side*21,-16),'Вісь повороту','axis-caption',side===1?'start':'end');
    }
    line(n,origin,'vertical-guide');
    dot(n,'pivot-point');
    label(add(n,-16,-10),'N');
    const center = midpoint(n,origin);
    label(add(center,9,0),`h = ${h.toLocaleString('uk-UA')} м`);
    const radius = Math.max(.38*h/geometry.h, b/2);
    line(n,project([radius+.08,0,h]),'angle-guide');
    if (Math.abs(degrees) > .01) {
      const points = Array.from({length:14},(_,i)=>project(surfacePoint(radius,0,degrees*i/13,0,setup)));
      if (points.every(Boolean)) group.append(make('polyline',{
        points:points.map(p=>p.join(',')).join(' '),class:'angle-arc'
      }));
    }
    const end = project(surfacePoint(radius+.06,0,degrees/2,0,setup));
    if (end) label(add(end,9,degrees < 0 ? -8 : 16),`α = ${angleText(degrees)}`);
  }
  return group;
}
