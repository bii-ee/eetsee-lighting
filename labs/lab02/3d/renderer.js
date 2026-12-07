// Матриці перетворення та камера WebGL.
import {multiply,perspective,look,unit,sub,cross,add,scale,clamp} from '../../../common/js/geometry-3d.js';
export class Renderer{
 constructor(canvas,meshData){
  this.canvas=canvas;const gl=this.gl=canvas.getContext('webgl',{antialias:true,alpha:false});
  if(!gl)throw Error('WebGL недоступний');
  this.buffers=[];this.programs=[];this.textures=[];this.meshes={};
  this.object=this.program(`attribute vec3 p,n;uniform mat4 model,vp;varying vec3 N,P;void main(){vec4 w=model*vec4(p,1.);P=w.xyz;N=normalize(mat3(model)*n);gl_Position=vp*w;}`,`precision mediump float;uniform vec3 color,eye;uniform float emission,spec,opacity;varying vec3 N,P;void main(){vec3 n=normalize(N),l=normalize(vec3(.4,1.,.7));float d=.64*max(dot(n,l),0.)+.36*max(dot(n,normalize(eye-P)),0.);float highlight=pow(max(dot(n,normalize(l+normalize(eye-P))),0.),30.)*spec;vec3 c=color*(.57+.43*d)+vec3(highlight*.36);gl_FragColor=vec4(mix(c,color,emission),opacity);}`,['p','n'],['model','vp','color','eye','emission','spec','opacity']);
  this.textureProgram=this.program(`attribute vec3 p;attribute vec2 uv;uniform mat4 vp;varying vec2 t;void main(){t=uv;gl_Position=vp*vec4(p,1.);}`,`precision mediump float;varying vec2 t;uniform sampler2D image;uniform float opacity,missing;uniform vec2 size;void main(){vec4 c=texture2D(image,t);if(missing>.5&&c.a<.5){float h=step(.5,fract((t.x*size.x+t.y*size.y)*32.));c=vec4(mix(vec3(.58,.62,.66),vec3(.73,.76,.78),h),.75);}gl_FragColor=vec4(c.rgb,c.a*opacity);}`,['p','uv'],['vp','image','opacity','missing','size']);
  for(const [key,data]of Object.entries(meshData))this.meshes[key]={buffer:this.buffer(data),count:data.length/6};
  this.plane=this.buffer([]);this.face=this.buffer([]);this.fieldTexture=this.texture(false);this.meterTexture=this.texture(true);
  this.meterCanvas=document.createElement('canvas');this.meterCanvas.width=384;this.meterCanvas.height=384;
 }
 program(v,f,attributes,uniforms){const g=this.gl,p=g.createProgram();for(const [type,src]of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));g.attachShader(p,s);g.deleteShader(s)}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));this.programs.push(p);return {program:p,attrs:attributes.map(n=>g.getAttribLocation(p,n)),u:Object.fromEntries(uniforms.map(n=>[n,g.getUniformLocation(p,n)]))}}
 buffer(data){const g=this.gl,b=g.createBuffer();this.buffers.push(b);g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,new Float32Array(data),g.STATIC_DRAW);return b}
 texture(smooth){const g=this.gl,t=g.createTexture();this.textures.push(t);g.bindTexture(g.TEXTURE_2D,t);for(const key of[g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,key,g.CLAMP_TO_EDGE);for(const key of[g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,key,smooth?g.LINEAR:g.NEAREST);return t}
 bind(p,b,stride,sizes){const g=this.gl;g.useProgram(p.program);g.bindBuffer(g.ARRAY_BUFFER,b);for(let i=0;i<sizes.length;i++){g.enableVertexAttribArray(p.attrs[i]);g.vertexAttribPointer(p.attrs[i],sizes[i][0],g.FLOAT,false,stride,sizes[i][1])}}
 surface(buffer,b,h){const g=this.gl,v=[[b.xMin,h,-b.yMin,0,0],[b.xMax,h,-b.yMin,1,0],[b.xMax,h,-b.yMax,1,1],[b.xMin,h,-b.yMax,0,1]];g.bindBuffer(g.ARRAY_BUFFER,buffer);g.bufferData(g.ARRAY_BUFFER,new Float32Array([0,1,2,0,2,3].flatMap(i=>v[i])),g.STATIC_DRAW)}
 setField(field){const g=this.gl;this.field=field;g.bindTexture(g.TEXTURE_2D,this.fieldTexture);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,field.width,field.height,0,g.RGBA,g.UNSIGNED_BYTE,field.pixels);this.surface(this.plane,field.board,-.024)}
 setInstrument(meter,E,max,on){
  this.surface(this.face,{xMin:meter.x-.065,xMax:meter.x+.065,yMin:meter.y-.033,yMax:meter.y+.091},.025);
  const c=this.meterCanvas,ctx=c.getContext('2d');ctx.fillStyle='#eef0df';ctx.fillRect(0,0,384,384);ctx.strokeStyle='#26373d';ctx.lineWidth=3;
  const cx=192,cy=299,r=210;ctx.beginPath();ctx.arc(cx,cy,r,Math.PI*1.15,Math.PI*1.85);ctx.stroke();
  for(let i=0;i<=20;i++){const t=Math.PI*(1.15+.70*i/20),inner=r-(i%5?12:23);ctx.beginPath();ctx.moveTo(cx+Math.cos(t)*inner,cy+Math.sin(t)*inner);ctx.lineTo(cx+Math.cos(t)*(r+3),cy+Math.sin(t)*(r+3));ctx.stroke()}
  if(!on||Number.isFinite(E)){const t=Math.PI*(1.15+.70*(on?clamp(E/max,0,1):0));ctx.strokeStyle='#a5542b';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(t)*(r-7),cy+Math.sin(t)*(r-7));ctx.stroke();}else{ctx.fillStyle='#a5542b';ctx.textAlign='center';ctx.font='bold 35px Arial';ctx.fillText('Н/Д',192,165);}
  ctx.fillStyle='#26373d';ctx.beginPath();ctx.arc(cx,cy,9,0,Math.PI*2);ctx.fill();ctx.textAlign='center';ctx.font='bold 36px Arial';ctx.fillText('лк',192,216);ctx.font='22px Arial';ctx.fillText('ЛЮКСМЕТР',192,356);
  const g=this.gl;g.bindTexture(g.TEXTURE_2D,this.meterTexture);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,c);
 }
 camera(state,c){
  const w=this.canvas.clientWidth,h=this.canvas.clientHeight,aspect=w/h,fov=.72,b=state.board;
  let target,distance,elevation=c.elevation;
  if(c.mode==='fixture'){target=[0,state.H+.032,0];distance=.47*c.zoom}
  else if(c.mode==='board'){target=[(b.xMin+b.xMax)/2,0,-(b.yMin+b.yMax)/2];distance=Math.max((b.xMax-b.xMin)*.75/(aspect*Math.tan(fov/2)),(b.yMax-b.yMin)*.72/Math.tan(fov/2),1)*c.zoom}
  else{target=[b.xMax*.25,state.H*.43,-b.yMax*.35];distance=Math.max((state.H+.52)/(2*Math.tan(fov/2)),(b.xMax-b.xMin+.60)/(2*Math.tan(fov/2)*aspect))*1.23*c.zoom}
  const eye=[target[0]+distance*Math.cos(elevation)*Math.sin(c.yaw),target[1]+distance*Math.sin(elevation),target[2]+distance*Math.cos(elevation)*Math.cos(c.yaw)];
  const vp=multiply(perspective(fov,aspect),look(eye,target));return {eye,target,vp,fov,width:w,height:h};
 }
 draw(scene,state,camera){
  const g=this.gl,c=this.canvas,ratio=Math.min(devicePixelRatio||1,2);if(!c.clientWidth||!c.clientHeight)return null;
  const w=Math.round(c.clientWidth*ratio),h=Math.round(c.clientHeight*ratio);if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;
  g.viewport(0,0,w,h);g.enable(g.DEPTH_TEST);g.clearColor(.951,.963,.977,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  const view=this.camera(state,camera),p=this.object;this.bind(p,this.meshes.cube.buffer,24,[[3,0],[3,12]]);g.uniformMatrix4fv(p.u.vp,false,view.vp);g.uniform3fv(p.u.eye,view.eye);
  const drawObject=(o,alpha=1)=>{const mesh=this.meshes[o.mesh];this.bind(p,mesh.buffer,24,[[3,0],[3,12]]);g.uniformMatrix4fv(p.u.model,false,o.matrix);g.uniform3fv(p.u.color,o.color);g.uniform1f(p.u.emission,o.emission||0);g.uniform1f(p.u.spec,o.spec||.12);g.uniform1f(p.u.opacity,alpha);g.drawArrays(g.TRIANGLES,0,mesh.count)};
  for(const o of scene.parts)if(!o.wall)drawObject(o);
  const textured=(buffer,texture,opacity,missing)=>{const q=this.textureProgram;this.bind(q,buffer,20,[[3,0],[2,12]]);g.uniformMatrix4fv(q.u.vp,false,view.vp);g.uniform1f(q.u.opacity,opacity);g.uniform1f(q.u.missing,missing);g.uniform2f(q.u.size,state.board.xMax-state.board.xMin,state.board.yMax-state.board.yMin);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,texture);g.uniform1i(q.u.image,0);g.drawArrays(g.TRIANGLES,0,6)};
  g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);if(state.showField&&state.power)textured(this.plane,this.fieldTexture,.88,1);textured(this.face,this.meterTexture,1,0);g.disable(g.BLEND);
  this.bind(p,this.meshes.cube.buffer,24,[[3,0],[3,12]]);g.uniformMatrix4fv(p.u.vp,false,view.vp);g.uniform3fv(p.u.eye,view.eye);
  g.enable(g.BLEND);g.depthMask(false);for(const o of scene.parts)if(o.wall)drawObject(o,view.eye[0]<-.20?.08:.30);g.depthMask(true);g.disable(g.BLEND);
  this.view=view;return view;
 }
 project(point){const v=this.view;if(!v)return null;const m=v.vp,[x,y,z]=point,w=m[3]*x+m[7]*y+m[11]*z+m[15],depth=(m[2]*x+m[6]*y+m[10]*z+m[14])/w;if(w<=0||depth< -1||depth>1)return null;return [(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/w)*v.width/2,(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*v.height/2]}
 onPlane(px,py){const v=this.view;if(!v)return null;const f=unit(sub(v.target,v.eye)),right=unit(cross(f,[0,1,0])),up=cross(right,f),tan=Math.tan(v.fov/2),ray=unit(add(f,add(scale(right,(2*px/v.width-1)*tan*v.width/v.height),scale(up,(1-2*py/v.height)*tan))));if(Math.abs(ray[1])<1e-8)return null;const t=-v.eye[1]/ray[1];if(t<=0)return null;return {x:v.eye[0]+t*ray[0],y:-(v.eye[2]+t*ray[2])}}
 dispose(){const g=this.gl;for(const b of this.buffers)g.deleteBuffer(b);for(const t of this.textures)g.deleteTexture(t);for(const p of this.programs)g.deleteProgram(p)}
}
