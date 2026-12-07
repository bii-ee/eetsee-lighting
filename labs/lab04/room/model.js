export const lampTypes={fluor:['Люмінесцентні (інші типи)',1.35,.9],lb:['Люмінесцентні ЛБ',1.35,1.1],ltb:['Люмінесцентні ЛТБ',1.35,1.15],improved:['ЛХБ / ЛЕЦ / ЛДП',1.35,.85],inc:['Розжарювання',1,1],drl:['ДРЛ',1.15,1.2],led:['LED (λ приладу вводить користувач)',1,null]};
export const defaults={b:8,l:6,H:3.4,h:.8,drop:.2,nw:3,ww:1.5,wh:1.5,sill:.8,frame:'double',glass:'clean',nfix:6,lamps:2,watts:36,type:'fluor',ledLambda:1,un:230,u:230,failed:0,weak:0,weakPower:1,dust:'clean',eNorm:1.2,Enorm:400,kDay:.35,kArt:null,kMix:null,sky:'cloud',luxOutside:12000};
export const rhoVals={single:[.100,.120,.150,.130],double:[.125,.140,.185,.220],split:[.135,.155,.210,.250],triple:[.170,.250,null,null]};
export const lightTypes=['Природне','Штучне','Суміщене'];
export function room(g){const S=g.b*g.l,Sw=g.nw*g.ww*g.wh,hp=g.H-g.h-g.drop,grp=lampTypes[g.type],Ku=1+2.7*(g.u-g.un)/g.un,la=grp[2]??g.ledLambda,K=grp[1],P=g.nfix*g.lamps*g.watts*K/1000;
 const Pactual=(g.nfix*g.lamps-g.failed-g.weak+g.weak*g.weakPower)*g.watts*K/1000;
 const idx=g.l<2.5||g.l>6?-1:g.l<=3.5?0:g.l<=4?1:g.l<=5?2:3;
 return {S,Sw,hp,index:S/(hp*(g.b+g.l)),rho:Sw/S,rhoLimit:rhoVals[g.frame][idx]??null,P,Pactual,specific:P/S,specActual:Pactual/S,la,Ku,K}}
export function valid(g){return g.H>g.drop+g.h&&g.sill+g.wh<=g.H&&g.nw*g.ww<=g.b&&g.failed+g.weak<=g.nfix*g.lamps&&room(g).Ku>0}
export function fixturePos(g){const cols=Math.ceil(Math.sqrt(g.nfix*g.l/g.b)),rows=Math.ceil(g.nfix/cols);return Array.from({length:g.nfix},(_,i)=>[(i%cols+.5)*g.l/cols,(Math.floor(i/cols)+.5)*g.b/rows,g.H-g.drop])}
export function outside(g,n){return Math.round(g.luxOutside*({cloud:1,clear:1.32,dark:.5}[g.sky]??1)*(1+[0,.023,-.018,.012,-.021,.016,-.006][n%7]))}
export function external(list){if(!list.length)return {ok:false,avg:null,raw:null,spread:null};const r=list.map(v=>v.raw),raw=r.reduce((a,b)=>a+b,0)/r.length,spread=(Math.max(...r)-Math.min(...r))/Math.min(...r);return {ok:list.length>=5&&list.length<=7&&spread<=.2+1e-10,spread,raw,avg:.8*raw}}
export function meter(g,p,mode){const m=room(g),Z=m.hp,lamps=fixturePos(g),glass={clean:1,fair:.83,dirty:.65}[g.glass],dust={clean:1,fair:.85,dirty:.67}[g.dust];
 const day=outside(g,0)*.8*m.rho*.30*glass*Math.exp(-1.85*p.x/g.l)*(.91+.09*Math.cos((p.y/g.b*g.nw-.5)*2*Math.PI));
 const art=lamps.reduce((t,[x,y],i)=>{const active=Array.from({length:g.lamps},(_,j)=>i*g.lamps+j).reduce((s,n)=>s+(n<g.failed?0:n<g.failed+g.weak?.55:1),0);return t+g.watts*16*active*Z**2/(Z**2+(p.x-x)**2+(p.y-y)**2)**2},0)*m.Ku*dust;
 const r=mode===0?day/.8:mode===1?art/m.la:day/.8+art/m.la;return Math.round(r*10)/10}
export function atPoint(g,rec,ext){const m=room(g),[d,a,c]=rec,finite=Number.isFinite,Ed=finite(d)?.8*d:null,Ea=finite(a)?m.la*a:null,e=Ed!==null&&ext.ok?100*Ed/ext.avg:null,lc=Ed!==null&&Ea!==null&&finite(c)&&c>0?(Ed+Ea)/c:null,Ec=lc!==null?lc*c:null;return {Ed,Ea,e,eps:e===null?null:e/g.eNorm,lc,Ec,EaNom:Ea===null?null:Ea/m.Ku}}
export function uniform(v){return v.length>1&&v.every(Number.isFinite)&&Math.max(...v)>0?Math.min(...v)/Math.max(...v):null}
export function initialPoints(g){return Array.from({length:5},(_,i)=>({x:g.l-1,y:(i+1)*g.b/6,r:[null,null,null]}))}

