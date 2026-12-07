import {curves} from './curves.js';
export const deg=t=>180*t/Math.PI;
export function interp(pts,x){if(!Number.isFinite(x)||!pts.length||x<pts[0][0]-1e-9||x>pts.at(-1)[0]+1e-9)return null;for(let i=1;i<pts.length;i++){const [u,a]=pts[i-1],[v,b]=pts[i];if(x<=v+1e-9)return a+(x-u)*(b-a)/(v-u)}return pts.at(-1)[1]}
export function betaFromChart(rx,ry){const a=Math.abs(rx),b=Math.abs(ry);
 for(const curve of curves.beta)if(Math.abs(b-curve.level)<1e-9)return interp(curve.points,a);
 for(let i=1;i<curves.beta.length;i++){const lo=curves.beta[i-1],hi=curves.beta[i];if(b>lo.level&&b<hi.level){const l=interp(lo.points,a),h=interp(hi.points,a);return l===null||h===null?null:l+(b-lo.level)/(hi.level-lo.level)*(h-l)}}
 return null}
export const intensity=b=>interp(curves.I,Math.abs(b));
export function calc(x,y,H,reading=null){if(!(H>0)||![x,y,H].every(Number.isFinite))throw Error('Некоректні координати або висота');
 const OA=Math.hypot(x,y),L=Math.hypot(H,OA),alpha=deg(Math.atan2(OA,H)),rx=Math.abs(x/H),ry=Math.abs(y/H);
 const axis=OA<1e-12,automatic=axis?0:betaFromChart(rx,ry);
 const supported=automatic!==null;
 if(reading&&(!Number.isFinite(reading.beta)||!Number.isFinite(reading.I)||reading.beta<0||reading.beta>5||reading.I<0||reading.I>1550))throw Error('Недопустимий графічний відлік');
 const beta=supported?(reading?.beta??automatic):null,I=beta===null?null:(reading?.I??intensity(beta));
 const E=I===null?null:I*(H/L)**3/(1.5*H**2);
 return {x,y,H,rx,ry,OA,L,alpha,beta,I,E,automatic,origin:!supported?'Немає підтвердженого відліку рис. 2.4; E не визначено':reading?'Зчитано користувачем':axis?'Оптична вісь β = 0; рис. 2.5':'Оцифровані рис. 2.4, 2.5'};}
// Спільна фотометрична модель: номограма β та КСС.
// Показ люксметра відповідає початковій освітленості (k = 1), розрахунок враховує k = 1,5.
// Екстраполяція за межами оцифрованої номограми не застосовується.
export function readMeter(x,y,H){
 const g=calc(x,y,H),unrounded=g.I===null?null:g.I*(H/g.L)**3/H**2;
 return {E:unrounded===null?null:Math.round(unrounded*10)/10,unrounded,beta:g.beta,source:unrounded===null?'Точка поза оцифрованою областю номограми; показ не визначено':'Номограма рис. 2.4 та КСС рис. 2.5; початкова освітленість, k = 1'};
}
export function meter(x,y,H){return readMeter(x,y,H).E}
export const figures=curves;
