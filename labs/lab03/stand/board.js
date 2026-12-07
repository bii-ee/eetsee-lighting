import {illuminance} from './model.js';
import {curvePoints,smoothBand} from './interpolation.js';
export const inks=['#f7ae4a','#55d8dd'];
export function traceData(s){
 const traces=s.curves??s.points.map(curvePoints);
 return {traces,complete:smoothBand(...s.points,s.g.Y)!==null};
}
export function makeBoard(s){
 const {X,Y}=s.g,w=512,h=512;
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d');
 c.fillStyle='#353e46';c.fillRect(0,0,w,h);
 let range=null;
 const heat=s.showMap&&!s.mapLocked;
 if(s.power&&(heat||s.showGlow)){
 const nx=Math.ceil(X*120),ny=Math.ceil(Y*120),buf=new Float32Array(nx*ny);let mn=Infinity,mx=-Infinity;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const v=illuminance(s.g,X*i/(nx-1),Y*j/(ny-1));buf[j*nx+i]=v;mn=Math.min(mn,v);mx=Math.max(mx,v)}
 const limits=[Math.floor(mn/10)*10,Math.ceil(mx/10)*10];if(heat)range=limits;const tex=document.createElement('canvas');tex.width=nx;tex.height=ny;const tc=tex.getContext('2d'),im=tc.createImageData(nx,ny);
 const stops=[[37,58,102],[39,116,141],[91,173,157],[231,206,117]];
 buf.forEach((v,i)=>{const t=Math.min(2.999999,(v-limits[0])/(limits[1]-limits[0]||1)*3),k=Math.floor(t),f=t-k;for(let m=0;m<3;m++)im.data[i*4+m]=heat?Math.round((1-f)*stops[k][m]+f*stops[k+1][m]):Math.round([53,62,70][m]+[135,112,78][m]*(1-Math.exp(-v/230)));im.data[i*4+3]=255});
 tc.putImageData(im,0,0);c.drawImage(tex,0,0,w,h);
 }
 const px=x=>x/X*(w-1),py=y=>y/Y*(h-1);
 function path(pts,close=false){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(px(x),py(y)):c.moveTo(px(x),py(y)));if(close)c.closePath()}
 const {traces,complete}=traceData(s);
 if(s.showBand&&complete&&traces.every(q=>q.length>=2)){path([...traces[0],...traces[1].slice().reverse()],true);c.fillStyle='rgba(199,213,186,.38)';c.fill()}
 for(let i=0;i<=Math.floor(X*10+1e-8);i++){path([[i/10,0],[i/10,Y]]);c.strokeStyle=i%5?'#aeb9c1':'#e4e9ec';c.lineWidth=i%5?1.4:2.4;c.stroke()}
 for(let j=0;j<=Math.floor(Y*10+1e-8);j++){path([[0,j/10],[X,j/10]]);c.strokeStyle=j%5?'#aeb9c1':'#e4e9ec';c.lineWidth=j%5?1.4:2.4;c.stroke()}
 if(s.motion==='fixedY'&&s.showSearchLine){
  path([[0,s.fixedY],[X,s.fixedY]]);c.strokeStyle='#283448';c.lineWidth=5;c.stroke();
  c.setLineDash([12,7]);c.strokeStyle='#fff3c4';c.lineWidth=3.2;c.stroke();c.setLineDash([]);
 }
 for(let l=0;l<2;l++){
  path(traces[l]);c.strokeStyle=inks[l];c.lineWidth=4;c.stroke();
  for(const p of s.points[l]){c.beginPath();c.arc(px(p.x),py(p.y),5.5,0,2*Math.PI);c.fillStyle=inks[l];c.fill();c.strokeStyle='#202d3d';c.lineWidth=1.3;c.stroke()}
 }
 const board={xMin:0,yMin:0,xMax:X,yMax:Y};
 return {width:w,height:h,pixels:c.getImageData(0,0,w,h).data,board,range};
}
