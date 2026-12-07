import {world,transform,beam,lathe,disc,cube,add,sub,cross,unit,scale,multiply} from '../../../common/js/geometry-3d.js';
// Кільця формують край ребристого корпусу та оптичного відсіку.
// Розміри корпусу наближені; світловий центр задано моделлю.
function oval(profile, facets=false){
 const out=[],n=64;
 const section=([a,b,h,k=0],t)=>{const c=Math.cos(t),s=Math.sin(t);return [k+a*Math.sign(c)*Math.abs(c)**.81,h,b*(1+.10*c)*Math.sign(s)*Math.abs(s)**.86]};
 for(let j=1;j<profile.length;j++)for(let i=0;i<n;i++){
  const lo=profile[j-1],hi=profile[j],t=i*2*Math.PI/n,u=(i+1)*2*Math.PI/n,p=section(lo,t),q=section(hi,t),r=section(hi,u),v=section(lo,u);
  const normal=(a)=>unit(cross(sub(section(hi,a),section(lo,a)),sub(section(lo,a+.007),section(lo,a-.007))));
  for(const [pos,k] of [[p,t],[q,t],[r,u],[p,t],[r,u],[v,u]])out.push(...pos,...scale(normal(facets?(t+u)/2:k),facets?-1:1));
 }return out
}
export function meshes(){return {
 cube:cube(),rod:lathe([[0,-.5],[.5,-.5],[.5,.5],[0,.5]],24),disc:disc(1),
 shell:oval([[.222,.117,-.031],[.235,.127,-.020],[.231,.124,.005],[.215,.114,.043],[.177,.090,.076],[.11,.052,.092],[.0001,.0001,.10]]),
 rim:oval([[.235,.127,-.021],[.236,.128,-.03],[.231,.126,-.044],[.212,.111,-.044],[.21,.109,-.034]]),
 bowl:oval([[.210,.109,-.035],[.191,.099,-.015],[.162,.078,.009],[.128,.057,.027],[.089,.035,.042],[.0001,.0001,.050]],true),
 tail:oval([[.131,.071,-.027],[.148,.081,-.019],[.15,.082,.013],[.13,.069,.043],[.0001,.0001,.059]]),
 bulb:lathe([[.003,-.081],[.012,-.073],[.024,-.054],[.032,-.024],[.033,.011],[.027,.041],[.017,.064],[.013,.078]],48),
 sensor:lathe([[.032,-.015],[.038,-.01],[.039,-.002],[.035,.003],[.027,.003]],48),
 dome:lathe([[.027,.002],[.025,.007],[.019,.012],[.008,.015],[0,.016]],48)
}}
const gray=[.57,.60,.61],silver=[.83,.86,.87],steel=[.19,.22,.24],black=[.115,.135,.14],chrome=[.91,.93,.92];
export function equipment(s){
 const g=s.g,C=s.center,P=[-g.d,g.Y/2,g.h],parts=[];
 const place=(mesh,matrix,color,extra={})=>parts.push({mesh,matrix,color,...extra});
 const obj=(mesh,p,size,col,extra)=>place(mesh,transform(p,size),col,extra);
 const beam3=(a,b,d,col,shape='rod',extra)=>place(shape,beam(a,b,d),col,extra);
 const cubeAt=(x,y,z,a,b,h,color,extra)=>obj('cube',world(x,y,z),[a,h,b],color,extra);
 const a=g.phi*Math.PI/180,c=Math.cos(a),sn=Math.sin(a);
 const frame=[c,sn,0,0,-sn,c,0,0,0,0,1,0,...world(...C),1];
 // Поздовжня вісь уздовж похилої консолі; патрон і колба співвісні.
 const local=(mesh,pos,size,color,extra={})=>place(mesh,multiply(frame,transform(pos,size)),color,{overhead:true,...extra});
 const axial=(x1,x2,y,z,r,col,mesh='rod')=>place(mesh,multiply(frame,beam([x1,y,z],[x2,y,z],r)),col,{overhead:true,spec:.54});
 local('tail',[-.241,.026,0],[1,1,1],gray);
 local('shell',[.015,.022,0],[1,1,1],gray,{spec:.58});local('rim',[.015,.022,0],[1,1,1],[.69,.71,.71],{spec:.55});local('bowl',[.015,.022,0],[1,1,1],s.power&&s.showGlow?[1,.962,.87]:chrome,{spec:1.3,emission:s.power&&s.showGlow?.30:0});
 for(let i=-3;i<=3;i++)local('cube',[-.244,.001,i*.014],[.135,.014,.0045],[.45,.48,.48]);
 for(const z of [-.122,.122])for(const x of [-.10,.115])local('cube',[x,.001,z*.91],[.028,.035,.012],steel);
 axial(-.159,-.088,-.003,0,.045,[.86,.83,.74]);for(let i=0;i<5;i++)axial(-.100+i*.005,-.098+i*.005,-.003,0,.031,steel);
 // Центр світної колби в точці С, цоколь спрямовано до патрона.
 const lamp=[0,1,0,0,-1,0,0,0,0,0,1,0,0,0,0,1];
 place('bulb',multiply(frame,lamp),s.power&&s.showGlow?[1,.961,.82]:[.78,.79,.76],{spec:.66,emission:s.power&&s.showGlow?.96:.08,overhead:true});
 const end=world(...C),start=world(...P),axis=[c,sn,0],socket=add(end,scale(axis,-Math.min(.34,g.arm*.65)));
 beam3(start,socket,.043,steel,'rod',{overhead:true});beam3(socket,add(socket,scale(axis,.084)),.066,gray,'rod',{overhead:true});
 // Вертикальна труба з двома настінними кріпленнями (рис. 3.4).
 const bottom=world(-g.d+.025,g.Y/2,g.h-.43);
 beam3(bottom,start,.046,steel,'rod',{overhead:true});
 for(const z of [g.h-.39,g.h-.13]){
  cubeAt(-g.d-.012,g.Y/2,z,.026,.24,.035,gray,{overhead:true});cubeAt(-g.d+.025,g.Y/2,z,.057,.073,.044,black,{overhead:true});
  for(const y of [-.096,.096])beam3(world(-g.d+.003,g.Y/2+y,z),world(-g.d+.011,g.Y/2+y,z),.015,silver);
 }
 const W=g.X+g.d+.55,B=g.Y+.63;
 cubeAt((g.X-g.d)/2,g.Y/2,-.065,W,B,.073,[.85,.83,.78]);
 for(let i=0;i<Math.floor(B/.12);i++)cubeAt((g.X-g.d)/2,g.Y/2-B/2+i*.12,-.0281,W,.001,.001,[.75,.72,.67]);
 const deckTop=-.065+.073/2,wallTop=g.h+.46;
 cubeAt(-g.d-.0335,g.Y/2,(wallTop+deckTop)/2,.067,g.Y+.56,wallTop-deckTop,[.79,.85,.89],{wall:true});
 cubeAt(-g.d+.0105,g.Y/2,deckTop+.055,.021,g.Y+.53,.11,[.65,.69,.70]);
 cubeAt(g.X/2,g.Y/2,-.016,g.X+.023,g.Y+.023,.028,[.18,.2,.20]);
 obj('sensor',world(s.x,s.y,.002),[1,1,1],black);obj('dome',world(s.x,s.y,.002),[1,1,1],[.96,.945,.84]);
 const mx=g.X*.74,my=-.164;cubeAt(mx,my,-.001,.164,.235,.044,[.16,.18,.18]);cubeAt(mx,my,.022,.148,.218,.005,[.65,.67,.63]);
 cubeAt(mx-.142,my,-.009,.11,.224,.028,[.22,.24,.23]);cubeAt(mx-.142,my,.007,.09,.20,.005,[.39,.41,.40]);
 for(const dx of [-.046,.046])obj('rod',world(mx+dx,my-.076,.030),[.018,.012,.018],black);
 const knots=[[s.x+.036,s.y,.002],[s.x+.069,s.y-.018,.003],[s.x+.077,s.y*.45-.026,.002],[.58*s.x+.42*mx,-.043,-.003],[mx+.105,-.06,-.011],[mx+.12,-.14,-.011],[mx+.08,my-.035,-.006]];
 for(let i=1;i<knots.length;i++)beam3(world(...knots[i-1]),world(...knots[i]),.0055,[.76,.77,.70]);
 if(s.D&&s.showTape){
  const t=world(s.D.x,s.D.y,0),delta=sub(t,end),len=Math.hypot(...delta),along=unit(delta),lat=unit(cross(along,[0,0,1]));
  place('cube',beam(end,t,.016,.004),[1,.72,.17],{emission:.4});
  for(let i=1;i<len*10;i++){const p=add(end,scale(along,i/10));beam3(add(p,scale(lat,-.009)),add(p,scale(lat,.009)),.004,steel)}
 }
 return {parts,meter:{x:mx,y:my}};
}
