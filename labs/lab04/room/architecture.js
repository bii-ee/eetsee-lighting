import {fixturePos} from './model.js';
import {world,beam,transform,cube,lathe,unit} from '../../../common/js/geometry-3d.js';
import {sensorAt,exterior} from './state.js';
const meshes={box:cube(),tube:lathe([[0,-.5],[.5,-.5],[.5,.5],[0,.5]],16),bulb:lathe([[.06,-.5],[.29,-.40],[.47,-.19],[.5,0],[.42,.16],[.21,.36],[.18,.5]],24),head:lathe([[.5,-.5],[.50,-.28],[.46,.03],[.32,.35],[.18,.5],[0,.5]],24)};
const cols=new Map();function rgb(c){if(!cols.has(c))cols.set(c,[1,3,5].map(k=>parseInt(c.slice(k,k+2),16)/255));return cols.get(c)}
export function architecture(s){
 const g=s.g,{b,l,H,h}=g,groups={}, fixtures=fixturePos(g),stats={windows:0,fixtures:0,good:0,weak:0,failed:0,desks:0,chairs:0};
 let group='room';
 // Буфер вершин: координати XYZ (Y вгору), нормаль, колір, світіння. Групи визначають видимість у розрізі.
 function add(mesh,m,c,em=0){
 const v=meshes[mesh],out=groups[group]??=[],color=rgb(c);
 const inv=[0,4,8].map(k=>1/(m[k]**2+m[k+1]**2+m[k+2]**2||1));
 for(let i=0;i<v.length;i+=6){const [x,y,z,nx,ny,nz]=v.slice(i,i+6),normal=unit([0,1,2].map(k=>m[k]*nx*inv[0]+m[4+k]*ny*inv[1]+m[8+k]*nz*inv[2]));
 out.push(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14],...normal,...color,em)}
 }
 function box(x,y,z,dx,dy,dz,c,em=0){if(dx>0&&dy>0&&dz>0)add('box',transform(world(x,y,z),[dx,dz,dy]),c,em)}
 function rod(a,b,d,c,em=0){add('tube',beam(world(...a),world(...b),d),c,em)}
 function form(key,x,y,z,w,d,height,c,em=0){add(key,transform(world(x,y,z),[w,height,d]),c,em)}
 const rail='#53616a',oak='#d2ad83',edge='#b99570',ivory='#e8e5dc',frame='#eef1eb',charcoal='#344653';
 group='base';box(l/2,b/2,-.125,l+.28,b+.28,.24,'#bab7ad');box(l/2,b/2,-.011,l,b,.022,'#d8cbba');
 for(let i=1;i<l/.32;i++)box(i*.32,b/2,.0007,.006,b,.001,'#c5b8a6');
 for(let i=0;i<l/.32;i++)for(let j=((i%3)+1)*.52;j<b;j+=1.55)box(Math.min(l-.15,i*.32+.16),j,.001,.31,.005,.001,'#bcaf9b');
 // Віконні прорізи без непрозорої стіни за рамою.
 group='windowWall';box(-.07,b/2,g.sill/2,.14,b,g.sill,ivory);const top=g.sill+g.wh;box(-.07,b/2,(top+H)/2,.14,b,H-top,ivory);
 let prev=0;for(let i=0;i<g.nw;i++){
 const y=(i+.5)*b/g.nw,lo=y-g.ww/2,hi=y+g.ww/2;
 group='windowWall';box(-.07,(lo+prev)/2,g.sill+g.wh/2,.14,lo-prev,g.wh,ivory);prev=hi;
 group='windows';stats.windows++;const z=g.sill+g.wh/2,f=Math.min(.045,g.ww*.10,g.wh*.1);
 const pane=({cloud:'#bad6de',clear:'#a8d7ed',dark:'#95aab5'})[g.sky];
 box(-.064,y,z,.012,g.ww-f,g.wh-f,pane,.5);
 const mullions=g.frame==='single'?0:g.frame==='triple'?2:1;
 for(let j=0;j<=mullions+2;j++){if(j===mullions+1)continue;const yy=j===mullions+2?hi-f/2:j===0?lo+f/2:lo+g.ww*j/(mullions+1);box(.004,yy,z,.09,f,g.wh,frame)}
 for(const zz of [g.sill+f/2,top-f/2,top-g.wh*.25])box(.003,y,zz,.09,g.ww,f,frame);
 box(.056,y+.13*g.ww,z,.027,.016,.095,rail);box(.045,y,g.sill-.023,.30,g.ww+.12,.046,'#d5cdc0');
 rod([.13,lo-.05,top+.025],[.13,hi+.05,top+.025],.022,rail);
 for(const side of [0,1]){const fabric=g.ww*(s.open?.095:.502),segments=s.open?4:9;for(let k=0;k<segments;k++){
  const yy=side?hi-fabric*(k+.5)/segments:lo+fabric*(k+.5)/segments;
  box(.11+.012*(k%2),yy,z+.012,.028,fabric/segments+.002,g.wh+.03,k%2?'#758e9e':'#8ea5b0')
 }}
 }
 group='windowWall';box(-.07,(b+prev)/2,g.sill+g.wh/2,.14,b-prev,g.wh,ivory);box(.025,b/2,.065,.045,b,.13,'#879491');
 group='front';box(l/2,-.07,H/2,l,.14,H,'#dee2de');box(l/2,.015,.07,l,.04,.14,rail);
 group='back';box(l/2,b+.07,H/2,l,.14,H,ivory);box(l/2,b-.02,.065,l,.044,.13,'#899490');
 // Розміщення дошки на задній стіні.
 const by=b-.035,bw=l*.51,bh=Math.min(.98,H*.33),bz=H*.54;
 box(l*.49,by,bz,bw+.10,.07,bh+.10,'#a89f8d');box(l*.49,by-.045,bz,bw,.033,bh,'#526e69');
 box(l*.49,by-.085,bz-bh/2-.035,bw+.10,.12,.04,'#b9b2a1');box(l*.40,by-.09,bz-bh/2+.002,.14,.018,.016,'#e0ddcb');
 group='doorWall';const dw=Math.min(.94,b*.27),dh=Math.min(2.06,H*.84),dy=b*.46;
 box(l+.068,(dy-dw/2)/2,H/2,.14,dy-dw/2,H,'#e5e3d9');box(l+.068,(dy+dw/2+b)/2,H/2,.14,b-dy-dw/2,H,'#e5e3d9');box(l+.068,dy,(dh+H)/2,.14,dw,H-dh,'#e5e3d9');
 group='door';box(l+.035,dy,dh/2,.055,dw-.05,dh,'#b29478');for(const y of [dy-dw/2,dy+dw/2])box(l,y,dh/2,.12,.055,dh,rail);box(l,dy,dh,.12,dw+.065,.06,rail);box(l-.012,dy,dh*.71,.02,dw*.46,dh*.24,'#91acb2');box(l-.052,dy+.31*dw,dh*.5,.071,.13,.024,rail);
 box(l-.018,dy-dw*.68,dh*.52,.054,.115,.135,'#d7dbd8');box(l-.052,dy-dw*.68,dh*.52,.02,.061,.085,s.lit?'#f9e8ad':'#78837e');
 group='roof';box(l/2,b/2,H+.045,l+.16,b+.16,.09,'#edece5');
 group='room';
 // Вільний прохід уздовж контрольної лінії.
 const benchX=l-1;
 function desk(x,y,w,d,part=true){stats.desks++;const legH=Math.max(.03,h-.052);
 box(x,y,h-.038,w,d,.045,edge);box(x,y,h-.014,w,d,.026,oak);
 for(const u of [-.38,.38])for(const v of [-.38,.38])box(x+u*w,y+v*d,legH/2,.038,.038,legH,rail);
 box(x,y+.36*d,h-.104,.79*w,.025,.11,'#b19b7f');
 }
 function chair(x,y,w){stats.chairs++;const z=Math.max(.1,h*.54),a=Math.min(.39,w),d=.39;
 box(x,y,z,a,d,.043,'#9caeab');box(x,y-d*.43,z+.19,a,.034,.16,'#97aaa7');
 for(const u of [-.39,.39])for(const v of [-.38,.38])box(x+u*a,y+v*d,z/2,.023,.022,z,rail);
 for(const u of [-.37,.37])box(x+u*a,y-d*.44,z+.095,.022,.026,.23,rail)
 }
 const colsN=Math.max(0,Math.min(3,Math.floor((benchX-.35)/1.4))),rowsN=Math.max(1,Math.min(8,Math.floor((b-.9)/1.5)));
 for(let i=0;i<colsN;i++)for(let j=0;j<rowsN;j++){
  const x=(i+.56)*(benchX-.53)/colsN,y=.35+(j+.55)*(b-.9)/rowsN,w=Math.min(1.19,(benchX-.53)/colsN*.77),d=Math.min(.61,(b-.9)/rowsN*.45);
  desk(x,y,w,d);chair(x,y-d*.85-.08,w*.66)
 }
 group='lamps';
 for(let i=0;i<fixtures.length;i++){const [x,y,z]=fixtures[i],long=Math.min(1.18,(b/Math.ceil(g.nfix/Math.ceil(Math.sqrt(g.nfix*l/b))))*.78),wide=Math.min(.14+g.lamps*.062,.64,l/Math.ceil(Math.sqrt(g.nfix*l/b))*.78),A=g.type==='inc'||g.type==='drl';
 stats.fixtures++;
 box(x,y,z+.025,wide,long,.052,g.dust==='clean'?'#ced3d3':'#aeb4ae');
 for(const sign of [-1,1]){rod([x,y+long*.32*sign,z+.05],[x,y+long*.32*sign,H],.013,'#6b777d');box(x+sign*wide*.49,y,z-.004,.013,long,.044,'#b8c0c3')}
 for(let j=0;j<g.lamps;j++){
 const index=i*g.lamps+j,status=index<g.failed?'failed':index<g.failed+g.weak?'weak':'good';stats[status]++;
 const on=s.lit&&status!=='failed',ec=on?(status==='weak'?'#bda578':g.type==='inc'?'#ffe3a0':'#fff4d3'):status==='failed'?'#555b60':'#c7cbcc',em=on?(status==='weak'?.35:1):.02,rx=x+wide*((j+.5)/g.lamps-.5)*.90;
 if(A){const sz=Math.min(.14,wide/g.lamps*.79);form('bulb',rx,y,z-.06,sz,sz,.14,ec,em);form('tube',rx,y,z+.001,sz*.4,sz*.4,.042,rail)}
 else if(g.type==='led'){box(rx,y,z-.014,wide/g.lamps*.72,long*.88,.026,ec,em)}
 else{const len=long*.88;rod([rx,y-len/2,z],[rx,y+len/2,z],.031,ec,em);for(const sign of [-1,1])box(rx,y+sign*len/2,z+.004,.048,.031,.045,'#9aa1a0')}
 // Верхні прорізи для відображення стану ламп на плані.
 box(rx,y,z+.053,Math.min(.021,wide/g.lamps*.35),A?.08:long*.78,.006,ec,em)
 }}
 group='outside';const e=exterior(g);box(e.x,e.y,-.045,1.05,1.05,.09,'#bbbfb9');box(e.x,e.y,h-.041,.70,.49,.064,'#adbdbd');box(e.x,e.y,h/2,.062,.062,h,'#7e8b8c');
 group='instrument';const a=sensorAt(s),mx=a.x+(s.place==='outside'?.19:.18),my=Math.max(.13,Math.min(b-.16,a.y+.105));
 // Переносний штатив у вибраній точці. Поверхня фотоелемента лежить у робочій площині.
 if(s.place==='inside'){
  const z=a.z,plateTop=z-.018,plateBottom=plateTop-.023;
  const cx=a.x+.08,cy=(a.y+my)/2,hub=Math.min(.32,Math.max(.06,plateBottom*.42));
  if(plateBottom>.06){
   const metal='#687781',joint='#394952',radius=.19;
   for(let k=0;k<3;k++){
    const t=Math.PI/2+k*2*Math.PI/3,fx=a.x+radius*Math.cos(t),fy=a.y+radius*Math.sin(t);
    rod([a.x,a.y,hub],[fx,fy,.027],.025,metal);
    form('tube',fx,fy,.012,.048,.048,.024,joint);
   }
   rod([a.x,a.y,.055],[a.x,a.y,plateBottom],.032,metal);
   form('tube',a.x,a.y,hub,.067,.067,.060,joint);
   form('tube',a.x,a.y,Math.min(plateBottom-.025,hub+.095),.047,.047,.042,joint);
   box(cx,cy,(plateTop+plateBottom)/2,.36,.33,.023,'#aebabc');
  }
 }
 form('tube',a.x,a.y,a.z-.009,.104,.104,.018,'#293d49');form('tube',a.x,a.y,a.z,.086,.086,.0008,'#f1f2df',.17);
 const mz=a.z-(s.place==='inside'&&a.z>.101?.017:0);
 box(mx,my,mz+.022,.135,.206,.046,charcoal);box(mx,my+.022,mz+.048,.106,.126,.007,'#d1dfcb');box(mx,my+.021,mz+.053,.005,.073,.003,'#5c695d');form('tube',mx,my-.058,mz+.05,.032,.032,.011,rail);
 rod([a.x+.045,a.y,a.z],[a.x+.102,a.y-.045,a.z+.005],.007,charcoal);rod([a.x+.102,a.y-.045,a.z+.005],[mx+.03,my-.088,mz+.007],.007,charcoal);
 return {groups,stats,fixtures};
}
