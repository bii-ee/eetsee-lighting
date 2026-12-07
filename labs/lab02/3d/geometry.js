import {world,transform,beam,cube,lathe,disc} from '../../../common/js/geometry-3d.js';

export function sceneObjects(s){
 const {H,board:b}=s,parts=[],put=(mesh,p,size,color,extra={})=>parts.push({mesh,matrix:transform(p,size),color,...extra}),bar=(a,c,width,color,depth=width)=>parts.push({mesh:'cube',matrix:beam(a,c,width,depth),color});
 const steel=[.31,.39,.45],dark=[.10,.14,.18],light=[.84,.87,.88],silver=[.69,.74,.76];
 // Підлога, настінна напрямна та затискач (рис. 2.6–2.9).
 const floorY=-.065,floorThickness=.035,floorTop=floorY+floorThickness/2;
 const floorZ=-(b.yMin+b.yMax)/2,wallWidth=b.yMax-b.yMin+.65,wallTop=H+.39,trimTop=.085;
 put('cube',[(b.xMin+b.xMax)/2,floorY,floorZ],[b.xMax-b.xMin+.60,floorThickness,b.yMax-b.yMin+.66],[.89,.90,.89]);
 put('cube',[-.235,(wallTop+floorTop)/2,floorZ],[.036,wallTop-floorTop,wallWidth],[.94,.95,.96],{wall:true,emission:.55});
 put('cube',[-.208,(trimTop+floorTop)/2,floorZ],[.035,trimTop-floorTop,wallWidth],[.78,.81,.84]);
 const railBottom=Math.max(.22,H-.62),railTop=H+.32;
 put('cube',[-.19,(railTop+railBottom)/2,0],[.038,railTop-railBottom,.032],silver,{spec:.5});
 put('cube',[-.165,(railTop+railBottom)/2,.027],[.008,railTop-railBottom,.031],[.97,.97,.94]);
 for(let y=Math.ceil(railBottom*100)/100;y<railTop;y+=.01){const major=Math.abs(y*10-Math.round(y*10))<.01;put('cube',[-.159,y,.025],[.003,.0015,major?.026:.012],dark)}
 for(const y of [railBottom+.035,railTop-.035]){put('cube',[-.211,y,0],[.05,.045,.09],steel);put('bolt',[-.18,y,.048],[.012,.006,.012],silver)}
 put('cube',[-.168,H+.008,0],[.056,.12,.078],[.16,.20,.24]);
 bar([-.15,H-.012,0],[-.078,H-.012,0],.025,steel,.040);
 put('cube',[-.080,H-.017,0],[.029,.037,.043],dark);
 // МЛ-15: звужений корпус, фіксувальні кільця та відкритий відбивач AR-111.
 const mouth=H-.026;
 put('hood',[0,mouth,0],[1,1,1],[.91,.93,.92],{spec:.45});
 put('back',[0,mouth,0],[1,1,1],dark);
 put('rim',[0,mouth,0],[1,1,1],[.075,.09,.11],{spec:.5});
 put('reflector',[0,mouth,0],[1,1,1],[.70,.75,.78],{spec:.9});
 put('innerRing',[0,mouth,0],[1,1,1],[.83,.85,.86],{spec:.8});
 put('bulb',[0,H-.010,0],[1,1,1],s.power?[1,.94,.75]:[.71,.72,.70],{emission:s.power?.72:0,spec:.6});
 for(const z of [-.067,.067]){put('bolt',[0,mouth-.003,z],[.009,.005,.009],silver);bar([-.003,mouth-.006,z],[.003,mouth-.006,z],.003,dark)}
 bar([-.045,H+.095,-.014],[-.158,H+.125,-.014],.004,dark);
 // Відлік координат від світлочутливої площини Y = 0.
 put('cube',[(b.xMin+b.xMax)/2,-.036,-(b.yMin+b.yMax)/2],[b.xMax-b.xMin+.075,.022,b.yMax-b.yMin+.075],[.12,.16,.20]);
 const edge=[.27,.32,.36];for(const x of [b.xMin-.034,b.xMax+.034])put('cube',[x,-.020,-(b.yMin+b.yMax)/2],[.011,.008,b.yMax-b.yMin+.08],edge);
 for(const y of [b.yMin-.034,b.yMax+.034])put('cube',[(b.xMin+b.xMax)/2,-.020,-y],[b.xMax-b.xMin+.08,.008,.011],edge);
 const step=s.gridStep;
 for(let x=Math.ceil(b.xMin/step)*step;x<=b.xMax+1e-7;x+=step)bar(world(x,b.yMin,-.023),world(x,b.yMax,-.023),.0013,[.56,.64,.70]);
 for(let y=Math.ceil(b.yMin/step)*step;y<=b.yMax+1e-7;y+=step)bar(world(b.xMin,y,-.023),world(b.xMax,y,-.023),.0013,[.56,.64,.70]);
 if(s.showPoints)for(const p of s.points)put('mark',world(p.x,p.y,-.021),[1,1,1],p.id===s.activePoint?[.98,.69,.22]:[.43,.70,.95],{emission:.22});
 put('sensorBody',world(s.x,s.y,-.018),[1,1,1],[.055,.09,.12]);
 put('sensorRim',world(s.x,s.y,-.003),[1,1,1],[.17,.23,.27],{spec:.4});
 put('sensorFace',world(s.x,s.y,0),[1,1,1],[.93,.98,.96],{emission:.15});
 const mx=b.xMin+(b.xMax-b.xMin)*.76,my=b.yMin-.20;
 put('cube',world(mx,my,-.006),[.18,.052,.24],dark);
 put('cube',world(mx,my-.001,.022),[.15,.004,.205],[.79,.82,.80]);
 for(const x of [-.056,.056])put('bolt',world(mx+x,my-.086,.028),[.007,.005,.007],silver);
 for(const x of [-.048,.048])put('bolt',world(mx+x,my-.073,.036),[.022,.016,.022],[.23,.31,.34]);
 const path=[world(s.x+.033,s.y,-.011),world(s.x+.080,s.y-.025,-.014),world(s.x+.085,b.yMin-.075,-.014),world(mx-.13,b.yMin-.12,-.015),world(mx-.10,my+.060,-.014),world(mx-.073,my+.075,-.004)];
 for(let i=1;i<path.length;i++)bar(path[i-1],path[i],.0048,[.10,.13,.15]);
 // Шкала та стрілка вимірювального приладу.
 return {parts,meter:{x:mx,y:my},source:world(0,0,H),sensor:world(s.x,s.y),board:b};
}
export function meshes(){return {cube:cube(),hood:lathe([[.085,0],[.083,.014],[.073,.039],[.058,.075],[.038,.112],[.020,.135],[.009,.143]],80),back:lathe([[.009,.143],[.009,.149],[0,.149]],48),rim:lathe([[.085,-.012],[.087,-.008],[.087,.004],[.082,.010],[.078,.007],[.078,-.011],[.085,-.012]],80),reflector:lathe([[.0555,-.003],[.052,.003],[.041,.014],[.027,.025],[.015,.032],[.007,.034]],36,true,true),innerRing:lathe([[.0565,-.005],[.0565,-.002],[.0545,-.002],[.0545,-.005],[.0565,-.005]],64),bulb:lathe([[.008,0],[.010,.005],[.008,.014],[.004,.019],[0,.020]],32),bolt:lathe([[.5,-.5],[.5,.5],[0,.5]],16),mark:lathe([[.012,0],[.012,.001],[0,.001]],32),sensorBody:lathe([[.033,0],[.037,.003],[.037,.012],[.033,.017],[.022,.017]],48),sensorRim:lathe([[.028,-.001],[.028,.002],[.024,.003],[.022,.001]],64),sensorFace:disc(.022,true)}}
