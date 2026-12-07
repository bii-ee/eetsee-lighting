import {meter,room,fixturePos,outside} from './model.js';
// Первинні покази трьох режимів у спільній точці (x, y).
// Спільна верхня межа шкали освітленості для всіх режимів.
export function field(g){
 const m=room(g),day=outside(g,0)*.8*m.rho*.30*({clean:1,fair:.83,dirty:.65}[g.glass]);
 const z=m.hp,dust={clean:1,fair:.85,dirty:.67}[g.dust];
 const xs=fixturePos(g),w=65,h=65,raw=new Float32Array(w*h*3);let upper=0;
 // Верхня оцінка природної та штучної складових у кожній комірці, включно з максимумами між вузлами сітки.
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=g.l*i/(w-1),y=g.b*j/(h-1),p={x,y};
  for(let k=0;k<3;k++)raw[3*(i+j*w)+k]=meter(g,p,k);
  if(i===w-1||j===h-1)continue;
  let art=0;for(let k=0;k<xs.length;k++){const [a,b]=xs[k],dx=Math.max(0,x-a,a-x-g.l/(w-1)),dy=Math.max(0,y-b,b-y-g.b/(h-1)),n=k*g.lamps;
   const failed=Math.max(0,Math.min(g.lamps,g.failed-n)),weak=Math.max(0,Math.min(n+g.lamps,g.failed+g.weak)-Math.max(n,g.failed));
   art+=g.watts*16*(g.lamps-failed-.45*weak)*z*z/(z*z+dx*dx+dy*dy)**2}
  art*=m.Ku*dust;const d=day*Math.exp(-1.85*x/g.l);upper=Math.max(upper,d/.8,art/m.la,(d+art)/.915);
 }
 const step=10**Math.floor(Math.log10(Math.max(1,upper)))/2,max=Math.ceil((upper+.05)/step)*step;
 const pixels=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++){for(let k=0;k<3;k++)pixels[4*i+k]=Math.round(255*raw[i*3+k]/max);pixels[i*4+3]=255}
 return {w,h,max,pixels};
}
