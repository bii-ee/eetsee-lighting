import {readMeter,intensity} from '../photometry/model.js';
const colors=[[.08,.17,.32],[.13,.35,.55],[.12,.57,.66],[.48,.74,.68],[.91,.85,.48],[.99,.69,.27]];
export function fieldColor(value,max){const t=Math.min(1,Math.max(0,value/max))*(colors.length-1),i=Math.min(colors.length-2,Math.floor(t)),f=t-i;return colors[i].map((v,k)=>Math.round(255*(v+(colors[i+1][k]-v)*f)))}
export function buildField(H,board,width=192,height=128){
 const peak=intensity(0)/(H*H),power=10**Math.floor(Math.log10(peak)),max=Math.ceil(peak/power)*power;
 const data=new Float64Array(width*height),pixels=new Uint8Array(width*height*4);let missing=0;
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=board.xMin+(i+.5)/width*(board.xMax-board.xMin),y=board.yMin+(j+.5)/height*(board.yMax-board.yMin),k=j*width+i;
  const value=readMeter(x,y,H).unrounded;data[k]=value===null?NaN:value;
  if(value===null){missing++;continue}pixels.set([...fieldColor(value,max),255],k*4);
 }
 return {H,board:{...board},width,height,max,data,pixels,missing};
}
