import {center,illuminance} from './model.js';

// Допустимі межі вхідних параметрів моделі.
export const setupLimits={X:[.75,2],Y:[.5,2],h:[1,4],d:[.1,3],arm:[.15,2],phi:[0,60],bulb:[.001,.2],E1:[100,200],E2:[100,200]};
export function checkGeometry(g){
 const fail=(code,message,extra={})=>({ok:false,code,message,...extra});
 for(const [key,[lo,hi]] of Object.entries(setupLimits))if(!Number.isFinite(g?.[key])||g[key]<lo||g[key]>hi)return fail('parameters','Перевірте параметр '+key+': допустимо '+lo+'…'+hi+'.');
 if(g.E1===g.E2)return fail('levels','Задайте два різні рівні від 100 до 200 лк.');
 const [cx,cy,Z]=center(g);if(![cx,cy,Z].every(Number.isFinite)||Z<=0)return fail('geometry','Світловий центр має бути над планшетом.');
 // E = I0*Z^4/R^6. За cx<=0 освітленість спадає зі збільшенням x і |y-cy|.
 // Граничні значення забезпечують перетин обох рівнів з усіма лініями пошуку.
 if(cx>0)return fail('branch','Проєкція світлового центра має бути за початковим краєм планшета або на ньому.');
 const leftMin=Math.min(illuminance(g,0,0),illuminance(g,0,g.Y));
 const rightMax=illuminance(g,g.X,Math.min(g.Y,Math.max(0,cy)));
 if(leftMin<=Math.max(g.E1,g.E2)+.05||rightMax>=Math.min(g.E1,g.E2)-.05)return fail('edge-crossings','Обидва рівні освітленості мають бути досяжні на всіх лініях пошуку. Перевірте геометрію та рівні.',{leftMin,rightMax});
 return {ok:true};
}
