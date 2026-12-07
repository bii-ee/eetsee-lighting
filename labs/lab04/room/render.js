import {world,look,perspective,multiply,unit,cross,add,sub,scale,dot,clamp} from '../../../common/js/geometry-3d.js';
import {getMode} from './state.js';
export const defaultCamera=()=>({view:'orbit',yaw:.92,elevation:.50,zoom:1,panX:0,panY:0});
const vert='attribute vec3 pos,n,col;attribute float em;uniform mat4 vp;varying vec3 P,N,C;varying float E;void main(){P=pos;N=n;C=col;E=em;gl_Position=vp*vec4(pos,1.);}';
const frag=`precision highp float;
varying vec3 P,N,C;varying float E;uniform sampler2D tex;uniform vec2 size;uniform float mode,layer,sky,section,fieldMax;uniform vec2 grid;
vec3 ramp(float t){vec3 a=vec3(.14,.24,.44),b=vec3(.10,.49,.59),c=vec3(.52,.75,.64),d=vec3(1.,.84,.43);return t<.333?mix(a,b,t*3.):t<.667?mix(b,c,(t-.333)*3.):mix(c,d,clamp((t-.667)*3.,0.,1.));}
void main(){if(section>=0.&&-P.z<section-.002)discard;vec3 val=texture2D(tex,(clamp(vec2(P.x,-P.z)/size,0.,1.)*(grid-1.)+.5)/grid).rgb;
float f=mode<.5?val.r:mode<1.5?val.g:mode<2.5?val.b:0.;
if(layer>1.5){gl_FragColor=vec4(ramp(f),1.);return;}
float n=dot(normalize(N),normalize(vec3(.34,.88,.37)));float lux=f*fieldMax;
float gain=.61+.47*(1.-exp(-lux/170.));vec3 tint=mode<.5?vec3(.97,1.,1.025):mode<1.5?vec3(1.05,1.,.91):mode<2.5?vec3(1.02,1.,.97):vec3(.89,.94,1.);
if(layer>.5){gain=.83+.17*sky;tint=vec3(.99,1.,1.01);}
vec3 shaded=C*(.77+.23*n)*gain*tint;gl_FragColor=vec4(mix(shaded,C,E),1.);}`;
export class Renderer{
 constructor(canvas){this.canvas=canvas;const gl=this.gl=canvas.getContext('webgl',{alpha:false,antialias:true});if(!gl)throw Error('WebGL недоступний.');this.gpu={};this.prog=gl.createProgram();for(const [type,src]of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(this.prog,s);gl.deleteShader(s)}gl.linkProgram(this.prog);if(!gl.getProgramParameter(this.prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(this.prog));gl.useProgram(this.prog);this.at=['pos','n','col','em'].map(k=>gl.getAttribLocation(this.prog,k));this.u=Object.fromEntries(['vp','tex','size','mode','layer','sky','section','fieldMax','grid'].map(k=>[k,gl.getUniformLocation(this.prog,k)]));
 this.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.texture);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
 }
 upload(groups,g){const gl=this.gl;for(const o of Object.values(this.gpu))gl.deleteBuffer(o.b);this.gpu={};
 const data=Object.entries(groups);const coords=[[0,0],[g.l,0],[g.l,g.b],[0,g.b]],v=[];for(const i of [0,1,2,0,2,3])v.push(...world(...coords[i],g.h+.001),0,1,0,1,1,1,0);
 data.push(['map',v]);for(const [k,a]of data){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);this.gpu[k]={b,n:a.length/10}}}
 setField(f){const gl=this.gl;this.max=f.max;gl.uniform2f(this.u.grid,f.w,f.h);gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,f.w,f.h,0,gl.RGBA,gl.UNSIGNED_BYTE,f.pixels)}
 camera(s,c){
 const {g}=s,w=this.canvas.clientWidth,h=this.canvas.clientHeight,aspect=w/h,top=c.view==='plan',section=c.view==='section',ortho=top||section;
 const D=top?[0,1,0]:section?[0,0,1]:[Math.cos(c.elevation)*Math.sin(c.yaw),Math.sin(c.elevation),Math.cos(c.elevation)*Math.cos(c.yaw)],up0=top?[0,0,-1]:[0,1,0],right=unit(cross(up0,D)),up=cross(D,right);
 const xmin=-1.35,xmax=g.l+.18,lo=[xmin,-.16,-g.b-.15],hi=[xmax,g.H+.2,.16];
 const pts=[lo[0],hi[0]].flatMap(x=>[lo[1],hi[1]].flatMap(y=>[lo[2],hi[2]].map(z=>[x,y,z])));
 let target=[(xmax+xmin)/2,(g.H+.05)/2,-g.b/2];const rel=pts.map(p=>sub(p,target)),fov=.65,t=Math.tan(fov/2);
 const margin=ortho?(s.showDimensions?1.38:1.14):1.075;
 let half=Math.max(...rel.map(p=>Math.max(Math.abs(dot(p,right))/aspect,Math.abs(dot(p,up)))))*margin*c.zoom;
 let dist=ortho?Math.hypot(g.b,g.H,g.l)*2:Math.max(...rel.map(p=>dot(p,D)+Math.max(Math.abs(dot(p,right))/(aspect*t),Math.abs(dot(p,up))/t)*margin))*c.zoom;
 // Масштабування за межами приміщення та зовнішньої вимірювальної станції.
 if(!ortho){
  const p=[];const corner=(x,y,z)=>p.push(sub(world(x,y,z),target));
  for(const x of [-.15,g.l+.15])for(const y of [-.15,g.b+.15]){
   corner(x,y,-.25);
   const farX=x<0?D[0]>0:D[0]<0,farY=y<0?D[2]<0:D[2]>0;
   if(!s.cutaway||s.showCeiling||farX||farY)corner(x,y,g.H+.09);
  }
  for(const x of [-1.30,-.20])for(const y of [g.b*.45-.53,g.b*.45+.53])for(const z of [-.10,g.h+.12])corner(x,y,z);
  const fit=(axis,q)=>{const l=Math.max(...p.map(v=>dot(v,D)+dot(v,axis)/q)),r=Math.max(...p.map(v=>dot(v,D)-dot(v,axis)/q));return [(l+r)/2,(l-r)*q/2]};
  const hor=fit(right,aspect*t/margin),ver=fit(up,t/margin);
  dist=Math.max(hor[0],ver[0])*c.zoom;target=add(target,add(scale(right,hor[1]),scale(up,ver[1])));
 }
 target=add(target,add(scale(right,c.panX),scale(up,c.panY)));const eye=add(target,scale(D,dist)),zfar=300;
 const proj=ortho?[1/(half*aspect),0,0,0,0,1/half,0,0,0,0,-2/zfar,0,0,0,-1,1]:perspective(fov,aspect,.05,zfar);
 return {vp:multiply(proj,look(eye,target,up0)),eye,D,w,h,aspect,half,target,right,up};
 }
 draw(s,c){const gl=this.gl,can=this.canvas;if(!can.clientWidth||!can.clientHeight)return;
 const dpr=Math.min(2,devicePixelRatio||1),w=Math.round(can.clientWidth*dpr),h=Math.round(can.clientHeight*dpr);if(can.width!==w||can.height!==h){can.width=w;can.height=h}
 const v=this.view=this.camera(s,c),{g}=s,{u}=this,m=getMode(s),top=c.view==='plan',sec=c.view==='section',cut=s.cutaway,cy=g.b*(Math.floor((g.nw-1)/2)+.5)/g.nw;
 gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(.945,.958,.968,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.prog);gl.uniformMatrix4fv(u.vp,false,v.vp);gl.uniform2f(u.size,g.l,g.b);gl.uniform1f(u.mode,m);gl.uniform1f(u.fieldMax,this.max);gl.uniform1f(u.sky,{cloud:.73,dark:.40,clear:1}[g.sky]);gl.uniform1i(u.tex,0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
 for(const [k,obj]of Object.entries(this.gpu)){
 if(k==='roof'&&(top||sec||!s.showCeiling)||k==='map'&&(!s.showMap||s.mapLocked||m===3)||sec&&(['back','front','door'].includes(k)||k==='outside'&&s.place!=='outside'))continue;
 if(cut&&c.view==='orbit'&&(k==='windowWall'&&v.eye[0]<0||k==='doorWall'&&v.eye[0]>g.l||k==='back'&&-v.eye[2]>g.b||k==='front'&&v.eye[2]>0))continue;
 if(k==='door'&&cut&&c.view==='orbit'&&v.eye[0]>g.l)continue;
 gl.uniform1f(u.section,sec&&k!=='instrument'&&k!=='outside'?cy:-1);gl.uniform1f(u.layer,k==='map'?2:k==='outside'||(k==='instrument'&&s.place==='outside')?1:0);
 gl.bindBuffer(gl.ARRAY_BUFFER,obj.b);for(let i=0;i<4;i++){gl.enableVertexAttribArray(this.at[i]);gl.vertexAttribPointer(this.at[i],i===3?1:3,gl.FLOAT,false,40,12*i)}
 if(k==='map'){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}
 gl.drawArrays(gl.TRIANGLES,0,obj.n);if(k==='map'){gl.depthMask(true);gl.disable(gl.BLEND)}
 }}
 project(x,y,z){if(!this.view)return null;const {vp:m,w,h}=this.view,[a,b,c]=world(x,y,z),W=m[3]*a+m[7]*b+m[11]*c+m[15];if(W<=0)return null;return [(1+(m[0]*a+m[4]*b+m[8]*c+m[12])/W)*w/2,(1-(m[1]*a+m[5]*b+m[9]*c+m[13])/W)*h/2]}
 dispose(){const gl=this.gl;Object.values(this.gpu).forEach(o=>gl.deleteBuffer(o.b));gl.deleteTexture(this.texture);gl.deleteProgram(this.prog)}
}
