import {figures,betaFromChart,intensity} from './photometry/model.js';
const fmt=(v,d=3)=>Number.isFinite(v)?v.toLocaleString('uk-UA',{maximumFractionDigits:d,useGrouping:false}):'–';
const colors=['#527b87','#7f669c','#a66a30','#4870a1'];
const W=850,H=350,L=72,R=26,T=30,B=49;
const text=(x,y,s,attrs='')=>`<text x="${x}" y="${y}" ${attrs}>${s}</text>`;
const line=(x,y,x2,y2,attrs='')=>`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" ${attrs}/>`;
const path=(pts,X,Y)=>pts.map(([x,y],i)=>`${i?'L':'M'}${X(x).toFixed(3)},${Y(y).toFixed(3)}`).join(' ');
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function ticks(lo,hi,count){const raw=(hi-lo)/count,p=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].find(v=>v*p>=raw-1e-12)*p;return Array.from({length:Math.max(0,Math.floor((hi+1e-10)/step)-Math.ceil((lo-1e-10)/step)+1)},(_,i)=>Number(((Math.ceil((lo-1e-10)/step)+i)*step).toFixed(8)));}
function bounds(max,center,zoom){const span=max/zoom,lo=clamp(center-span/2,0,max-span);return [lo,lo+span];}
function draw(root,{xmax,ymax,xticks,yticks,xlabel,ylabel,series,target,confirmed,pending,onPick,label,zoom=1,displayValue}){
 const [xmin,xhi]=bounds(xmax,target?.[0]??xmax/2,zoom),[ymin,yhi]=bounds(ymax,target?.[1]??ymax/2,zoom);
 const X=x=>L+(x-xmin)/(xhi-xmin)*(W-L-R),Y=y=>H-B-(y-ymin)/(yhi-ymin)*(H-T-B);
 if(zoom!==1){xticks=ticks(xmin,xhi,7);yticks=ticks(ymin,yhi,6);}
 const clip=`${root.id}-clip`;
 let s=`<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${label}" xmlns="http://www.w3.org/2000/svg" font-family="Arial,sans-serif" font-size="14" fill="#526174"><defs><clipPath id="${clip}"><rect x="${L}" y="${T}" width="${W-L-R}" height="${H-T-B}"/></clipPath></defs><rect width="${W}" height="${H}" fill="#fff" rx="9"/>`;
 for(const x of xticks)s+=line(X(x),T,X(x),H-B,'stroke="#e6edf4"')+text(X(x),H-B+23,fmt(x,4),'text-anchor="middle"');
 for(const y of yticks)s+=line(L,Y(y),W-R,Y(y),'stroke="#dce5ef"')+text(L-10,Y(y)+5,fmt(y,4),'text-anchor="end"');
 s+=line(L,T,L,H-B,'stroke="#64748b" stroke-width="1.2"')+line(L,H-B,W-R,H-B,'stroke="#64748b" stroke-width="1.2"');
 s+=text(L,T-10,ylabel,'font-weight="700"')+text(W-R,H-8,xlabel,'font-weight="700" text-anchor="end"');
 s+=`<g clip-path="url(#${clip})">`;
 if(target){const x=X(target[0]),y=Y(target[1]);s+=line(L,y,x,y,'stroke="#94a3b8" stroke-dasharray="4 4" stroke-width="1.3"')+line(x,y,x,H-B,'stroke="#94a3b8" stroke-dasharray="4 4" stroke-width="1.3"');}
 for(const c of series)s+=`<path d="${path(c.pts,X,Y)}" fill="none" stroke="${c.color}" stroke-width="${c.width??1.8}" stroke-linejoin="round" stroke-linecap="round" ${c.dash?'stroke-dasharray="7 5"':''}/>`;
 s+='</g>';
 if(target){const x=X(target[0]),y=Y(target[1]),color=confirmed?'#17834d':pending?'#a86619':'#1d4ed8';
 s+=`<circle cx="${x}" cy="${y}" r="8" fill="white" stroke="${color}" stroke-width="2.6"/><circle cx="${x}" cy="${y}" r="4" fill="${color}"/>`;
 if((confirmed||pending)&&displayValue){const str=displayValue,tw=Math.max(86,str.length*8+20),tx=clamp(x+13,L,W-R-tw),ty=clamp(y-40,T,H-B-30);s+=`<rect x="${tx}" y="${ty}" width="${tw}" height="28" rx="6" fill="white" stroke="${color}"/>`+text(tx+tw/2,ty+19,str,`text-anchor="middle" fill="${color}" font-weight="700" pointer-events="none"`);}
 s+=`<circle class="target" cx="${x}" cy="${y}" r="17" fill="transparent" stroke="transparent" tabindex="0" role="button" aria-label="Зафіксувати розрахункову точку"/>`;}
 root.innerHTML=s+'</svg>';
 const hit=root.querySelector('.target');if(hit&&onPick){hit.addEventListener('click',onPick);hit.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onPick();}});}
}
export function drawBeta(root,a,state,onPick){
 const series=figures.beta.map((c,i)=>({pts:c.points.map(([r,b])=>[b,r]),color:colors[i]}));
 // Кусково-лінійна інтерполяція за всіма оцифрованими вузлами.
 const knots=[...new Set([...figures.beta.flatMap(c=>c.points.map(([r])=>r)),a.rx])].sort((x,y)=>x-y),pts=[];
 for(const rx of knots){const b=betaFromChart(rx,a.ry);if(b!==null)pts.push([b,rx]);}
 if(pts.length)series.push({pts,color:'#1d4ed8',width:3,dash:true});
 draw(root,{xmax:5,ymax:.8,xticks:[0,1,2,3,4,5],yticks:[0,.1,.2,.3,.4,.5,.6,.7,.8],xlabel:'β, °',ylabel:'x/H',series,target:a.automatic===null?null:[a.automatic,a.rx],...state,onPick,label:'Номограма кута β',displayValue:`β = ${fmt(a.automatic,3)}°`});
}
export function betaLegend(root,ry){root.innerHTML=figures.beta.map((c,i)=>`<span><i style="--line:${colors[i]}"></i>y/H = ${fmt(c.level,3)}</span>`).join('')+`<span class="c-active-curve"><i style="--line:#1d4ed8"></i>y/H = ${fmt(ry,4)} (вибрана точка)</span>`;}
export function drawIntensity(root,beta,full,state,onPick){
 const max=full?60:5,pts=figures.I.filter(([b])=>b>=0&&b<=max),end=intensity(max),I=beta===null?null:intensity(beta);
 if(end!==null&&pts.at(-1)?.[0]!==max)pts.push([max,end]);
 draw(root,{xmax:max,ymax:1600,xticks:full?[0,10,20,30,40,50,60]:[0,1,2,3,4,5],yticks:[0,200,400,600,800,1000,1200,1400,1600],xlabel:'β, °',ylabel:'I, кд',series:[{pts,color:'#1d4ed8',width:2.8}],target:I===null?null:[beta,I],...state,onPick,label:'Крива сили світла',displayValue:`I = ${fmt(I,2)} кд`});
}
export function drawGeometry(root,a,name,points,active){
 const sc=Math.min(220/a.H,245/Math.max(a.OA,.1)),by=286,cy=by-a.H*sc,cx=200-a.OA*sc/2,ax=cx+a.OA*sc,arc=52,theta=Math.atan2(a.OA,a.H),ex=cx+arc*Math.sin(theta),ey=cy+arc*Math.cos(theta);
 const px=460,py=222,ps=338/(a.H*.75),bw=a.H*.75*ps,bh=a.H*.12*ps,qx=px+a.x*ps,qy=py-a.y*ps;
 const label='font-weight="700" fill="#334155"';
 let s=`<svg viewBox="0 0 850 350" xmlns="http://www.w3.org/2000/svg" font-family="Arial,sans-serif" font-size="15" fill="#334155" role="img" aria-label="Геометрія вибраної точки ${name}"><rect x="1" y="1" width="848" height="348" rx="9" fill="#fff"/>${line(425,16,425,334,'stroke="#e2e8f0"')}${text(212,28,'Вертикальний переріз','text-anchor="middle" '+label)}${text(638,28,'План планшета','text-anchor="middle" '+label)}`;
 s+=line(30,by,400,by,'stroke="#94a3b8" stroke-width="1.3"')+line(cx,cy,cx,by,'stroke="#64748b" stroke-dasharray="5 4"')+line(cx,cy,ax,by,'stroke="#b16d25" stroke-width="2.5"')+line(cx,by,ax,by,'stroke="#16818a" stroke-width="3"');
 s+=`<path d="M${cx} ${cy+arc} A${arc} ${arc} 0 0 0 ${ex} ${ey}" fill="none" stroke="#b16d25" stroke-width="1.8"/>`;
 s+=line(cx-34,cy,cx-34,by,'stroke="#94a3b8"')+line(cx-40,cy,cx-28,cy,'stroke="#94a3b8"')+line(cx-40,by,cx-28,by,'stroke="#94a3b8"');
 s+=text(cx-9,cy-9,'C',label+' text-anchor="end"')+text(cx-8,by+23,'O',label+' text-anchor="end"')+text(ax+8,by+23,name,label)+text(cx-43,(cy+by)/2,'H','text-anchor="end"')+text((cx+ax)/2+18,(cy+by)/2,'CA')+text(ex+13,ey+14,'α','fill="#a66a30"')+text((cx+ax)/2,by-10,'OA','text-anchor="middle"');
 for(const [x,y] of [[cx,cy],[cx,by],[ax,by]])s+=`<circle cx="${x}" cy="${y}" r="4.5" fill="#16818a" stroke="white"/>`;
 s+=`<rect x="${px}" y="${py-bh}" width="${bw}" height="${bh}" rx="3" fill="#f0f5fa" stroke="#94a3b8"/>`;
 for(let i=1;i<15;i++)s+=line(px+bw*i/15,py-bh,px+bw*i/15,py,'stroke="#d2dce8"');
 for(let i=1;i<3;i++)s+=line(px,py-bh*i/3,px+bw,py-bh*i/3,'stroke="#d2dce8"');
 s+=line(px,py+5,px,py-bh-30,'stroke="#64748b" stroke-width="1.3"')+line(px,py,px+bw+22,py,'stroke="#64748b" stroke-width="1.3"')+text(px-8,py+21,'O','text-anchor="end"')+text(px+bw+22,py+20,'x','text-anchor="end"')+text(px-10,py-bh-32,'y');
 s+=line(px,py,qx,qy,'stroke="#b16d25" stroke-width="2.2"')+line(qx,qy,qx,py,'stroke="#64748b" stroke-dasharray="4 3"')+line(px,qy,qx,qy,'stroke="#64748b" stroke-dasharray="4 3"');
 for(const [i,p] of points.entries()){const x=px+p.x*ps,y=py-p.y*ps,ly=py-bh-20-(i%2)*22,color=i===active?'#1d4ed8':'#64748b';s+=line(x,y-5,x,ly+5,`stroke="${color}" stroke-width=".8"`)+`<circle cx="${x}" cy="${y}" r="${i===active?6:4}" fill="${color}" stroke="white" stroke-width="1.5"/>`+text(x,ly,'A'+['₁','₂','₃','₄','₅'][i],`fill="${color}" font-weight="700" text-anchor="middle"`);}
 s+=`<circle cx="${px}" cy="${py}" r="3.5" fill="#16818a"/>`+text(638,279,`x = ${fmt(a.x,4)} м   ·   y = ${fmt(a.y,4)} м`,'text-anchor="middle"')+text(638,304,`OA = ${fmt(a.OA,4)} м`,'text-anchor="middle" font-weight="700"');
 root.innerHTML=s+'</svg>';
}
