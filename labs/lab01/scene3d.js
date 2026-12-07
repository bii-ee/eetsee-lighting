import { geometry, workPlane, workPlaneFor } from './model.js';
import { fieldWidth, fieldHeight, fieldPixels } from './light-field.js';
import { makeSceneGuides } from './scene-guides.js';

function multiply(a, b) {
  const m = new Float32Array(16);
  for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) {
    for (let k = 0; k < 4; k++) m[col * 4 + row] += a[k * 4 + row] * b[col * 4 + k];
  }
  return m;
}
function transform([x, y, z], [sx, sy, sz]) {
  return [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, x, y, z, 1];
}
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const normalize = v => { const n = Math.hypot(...v); return v.map(x => x / n); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const overview = Object.freeze({ yaw: -.65, elevation: .02, zoom: 1 });
function look(eye, target) {
  const z = normalize(eye.map((v, i) => v - target[i]));
  const x = normalize(cross([0, 1, 0], z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}
const cubeFaces = [
  [[1,0,0],[[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[.5,-.5,.5]]],
  [[-1,0,0],[[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-.5,-.5,-.5]]],
  [[0,1,0],[[-.5,.5,-.5],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5]]],
  [[0,-1,0],[[-.5,-.5,.5],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5]]],
  [[0,0,1],[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]]],
  [[0,0,-1],[[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]]],
];

export function createScene(canvas, pin, overlay, onLost, initialSetup = geometry) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
  if (!gl) return null;

  function shader(type, code) {
    const result = gl.createShader(type);
    gl.shaderSource(result, code);
    gl.compileShader(result);
    if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(result));
    return result;
  }
  function program(vertex, fragment, attributes, uniforms) {
    const result = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const compiled = shader(type, code);
      gl.attachShader(result, compiled);
      gl.deleteShader(compiled);
    }
    gl.linkProgram(result);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(result));
    return {
      result,
      attributes: attributes.map(name => gl.getAttribLocation(result, name)),
      uniforms: Object.fromEntries(uniforms.map(name => [name, gl.getUniformLocation(result, name)])),
    };
  }
  const objects = program(`
    attribute vec3 p; attribute vec3 n;
    uniform mat4 model; uniform mat4 vp;
    varying vec3 normal;
    void main() { normal = normalize(mat3(model) * n); gl_Position = vp * model * vec4(p, 1.); }
  `, `
    precision mediump float;
    uniform vec3 color; uniform float glow;
    varying vec3 normal;
    void main() {
      float shade = .56 + .44 * max(dot(normalize(normal), normalize(vec3(-.5, 1., .8))), 0.);
      gl_FragColor = vec4(color * mix(shade, 1., glow), 1.);
    }
  `, ['p', 'n'], ['model', 'vp', 'color', 'glow']);
  const field = program(`
    attribute vec3 p; attribute vec2 uv;
    uniform mat4 vp; varying vec2 sampleUV;
    void main() { sampleUV = uv; gl_Position = vp * vec4(p, 1.); }
  `, `
    precision mediump float;
    uniform sampler2D field; uniform float opacity;
    varying vec2 sampleUV;
    void main() { gl_FragColor = vec4(texture2D(field, sampleUV).rgb, opacity); }
  `, ['p', 'uv'], ['vp', 'field', 'opacity']);

  function buffer(vertices) {
    const result = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, result);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    return result;
  }
  const tubeVertices=[];
  for(let i=0;i<20;i++){const a=i*Math.PI/10,b=(i+1)*Math.PI/10,point=(t,z)=>[.5*Math.cos(t),.5*Math.sin(t),z,Math.cos(t),Math.sin(t),0];tubeVertices.push(...[point(a,-.5),point(b,-.5),point(b,.5),point(a,-.5),point(b,.5),point(a,.5)].flat());}
  const tubeMesh=buffer(tubeVertices);
  const cube = buffer(cubeFaces.flatMap(([n, v]) => [0, 1, 2, 0, 2, 3].flatMap(i => [...v[i], ...n])));
  const plane = gl.createBuffer();
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const pname of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, pname, gl.CLAMP_TO_EDGE);
  for (const pname of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, pname, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fieldWidth, fieldHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

  const instruments = [];
  const add = (list, center, size, color, lamp = false) => list.push({ matrix: transform(center, size), color, lamp });
  const metal = [.29, .39, .45], white = [.84, .89, .91];
  add(instruments, [0, .013, 0], [.09, .026, .09], [.04, .37, .42]);
  add(instruments, [0, .028, 0], [.065, .005, .065], [.90, .96, .95]);
  add(instruments, [.46, .035, .16], [.18, .07, .24], [.12, .23, .28]);
  add(instruments, [.46, .073, .12], [.129, .007, .09], [.61, .84, .79]);
  for (const x of [.425,.495]) add(instruments,[x,.073,.207],[.026,.009,.025],[.67,.74,.75]);
  const cable = [[.042, .024], [.159, .043], [.254, .114], [.375, .135]];
  for (let i = 1; i < cable.length; i++) {
    const [[x0, z0], [x1, z1]] = [cable[i - 1], cable[i]];
    const dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz), width = .010;
    instruments.push({ matrix: [dx, 0, dz, 0, 0, .008, 0, 0, -width * dz / length, 0, width * dx / length, 0,
      (x0 + x1) / 2, .008, (z0 + z1) / 2, 1], color: [.19, .27, .30], lamp: false });
  }

  let { yaw, elevation, zoom } = overview;
  let drag = null;
  let angle = 0, light = 0, targetAngle = 0, targetLight = 0, showField = true, showGuides = false;
  let animation = null, frame = 0, lastTextureAngle = NaN, lost = false;
  let setup, fixed, rotating, extent, back;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function setSetup(next) {
    if (next === setup || lost) return;
    setup = next;
    const { a,b,h,lampCount } = setup;
    const { xMin, xMax, yMin, yMax } = workPlaneFor(setup);
    back = yMax;
    extent = Math.max(1, xMax/workPlane.xMax, (yMax-yMin)/(workPlane.yMax-workPlane.yMin), (h+.22)/(geometry.h+.22));
    const planeCorners = [[xMin,.001,-yMin,0,0], [xMax,.001,-yMin,1,0], [xMax,.001,-yMax,1,1], [xMin,.001,-yMax,0,1]];
    gl.bindBuffer(gl.ARRAY_BUFFER,plane);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,1,2,0,2,3].flatMap(i=>planeCorners[i])),gl.STATIC_DRAW);
    lastTextureAngle = NaN;

    fixed = [];
    add(fixed,[0,-.03,-(yMin+yMax)/2],[xMax-xMin,.06,yMax-yMin],[.76,.83,.85]);
    add(fixed,[0,(h+.10)/2,-(yMax+.021)],[.083,h+.22,.088],[.49,.54,.54]);
    add(fixed,[0,Math.max(h-.16,h*.7),-(yMax-.035)],[.48,Math.min(.67,h+.08),.045],[.66,.61,.54]);
    add(fixed,[0,h,-(a+yMax)/2],[.065,.070,yMax-a-.060],metal);
    add(fixed,[0,h,-(a+.05)],[.115,.115,.068],[.40,.49,.52]);
    for(const x of [-.065,.065])add(fixed,[x,h,-(a+.05)],[.017,.15,.12],[.30,.45,.51]);
    for(let i=0;i<12;i++){const t=i*Math.PI/6;add(fixed,[.09*Math.cos(t),h+.09*Math.sin(t),-(a+.117)],[.009,.009,.004],[.12,.37,.43]);}
    fixed.push(...instruments);

    rotating = [];
    const thickness = Math.min(1,a/geometry.a,b/geometry.b);
    const scale = ([x,y,z]) => [x*b/geometry.b,y*thickness,z*a/geometry.a];
    const part = (pos,size,color,lamp) => add(rotating,scale(pos),scale(size),color,lamp);
    part([0,.035,-.30],[.64,.05,.64],white);
    for (const x of [-.31,.31]) part([x,-.01,-.30],[.025,.07,.64],metal);
    for (const z of [.01,-.61]) part([0,-.01,z],[.64,.07,.025],metal);
    const spacing = .60/lampCount;
    for (let i=0;i<lampCount;i++) part([-.30+(i+.5)*spacing,-.012,-.30],[Math.min(.026,spacing*.45),.025,.55],[.73,.78,.80],true);
    for (let i=1;i<7;i++) part([0,-.038,-i*.09],[.60,.024,.009],[.57,.65,.69]);
    for (let i=1;i<lampCount;i++) part([-.30+i*spacing,-.038,-.30],[Math.min(.009,spacing*.2),.024,.60],[.57,.65,.69]);
    schedule();
  }

  function bind(program, vertexBuffer, stride, layouts) {
    gl.useProgram(program.result);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    for (const [i, [size, offset]] of layouts.entries()) {
      const loc = program.attributes[i];
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
    }
  }
  function render() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height || lost) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(.945, .963, .970, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const aspect = width / height;
    const distance = zoom * (3.03 + Math.max(0, 1.27 - aspect) * .95) * extent;
    const target = [.025,Math.max(.12,.755+(setup.h-geometry.h)*.5),-.175-(back-workPlane.yMax)*.42];
    const eye = [target[0] + distance * Math.cos(elevation) * Math.sin(yaw),
      target[1] + distance * Math.sin(elevation), target[2] + distance * Math.cos(elevation) * Math.cos(yaw)];
    const f = 1 / Math.tan(.84 / 2), near = .05, far = 30 * extent;
    const projection = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
    const vp = multiply(projection, look(eye, target));
    bind(objects, cube, 24, [[3, 0], [3, 12]]);
    gl.uniformMatrix4fv(objects.uniforms.vp, false, vp);
    const t = -angle * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
    const rotation = [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, setup.h, 0, 1];
    function draw({ matrix, color, lamp }, parent) {
      bind(objects,lamp?tubeMesh:cube,24,[[3,0],[3,12]]);
      gl.uniformMatrix4fv(objects.uniforms.model, false, parent ? multiply(parent, matrix) : matrix);
      gl.uniform3fv(objects.uniforms.color, lamp ? color.map((v, i) => v + light * ([1, .97, .74][i] - v)) : color);
      gl.uniform1f(objects.uniforms.glow, lamp ? light : 0);
      gl.drawArrays(gl.TRIANGLES, 0, lamp?tubeVertices.length/6:36);
    }
    fixed.forEach(object => draw(object));
    rotating.forEach(object => draw(object, rotation));

    if (showField && light > 0) {
      bind(field, plane, 20, [[3, 0], [2, 12]]);
      gl.uniformMatrix4fv(field.uniforms.vp, false, vp);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (angle !== lastTextureAngle) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, fieldWidth, fieldHeight, gl.RGBA, gl.UNSIGNED_BYTE, fieldPixels(angle,setup));
        lastTextureAngle = angle;
      }
      gl.uniform1i(field.uniforms.field, 0);
      gl.uniform1f(field.uniforms.opacity, light);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.disable(gl.BLEND);
    }
    const project = ([x,along,y]) => {
      const w = vp[3]*x + vp[7]*y - vp[11]*along + vp[15];
      if (w <= near) return null;
      const px = (vp[0]*x + vp[4]*y - vp[8]*along + vp[12]) / w;
      const py = (vp[1]*x + vp[5]*y - vp[9]*along + vp[13]) / w;
      return [(1 + px) * width / 2, (1 - py) * height / 2];
    };
    overlay.toggleAttribute('hidden',!showGuides);
    if (showGuides) {
      overlay.setAttribute('viewBox',`0 0 ${width} ${height}`);
      overlay.replaceChildren(makeSceneGuides(project,angle,width,height,showGuides,setup));
    }
    // Кінець виноски відповідає центру поверхні нерухомого фотоелемента.
    const sensor = project([0,0,.0305]);
    const [sx, sy] = sensor ?? [0,0];
    pin.hidden = !sensor || sx < 4 || sx > width - 4 || sy < 4 || sy > height - 4;
    if (!pin.hidden) {
      pin.style.left = `${sx}px`;
      pin.style.top = `${sy}px`;
      pin.classList.toggle('leader-right', sx < 46);
      pin.classList.toggle('leader-down', sy < 38);
    }
  }
  function tick(now) {
    frame = 0;
    if (animation) {
      const t = clamp((now - animation.start) / 280, 0, 1);
      const blend = t * t * (3 - 2 * t);
      angle = t === 1 ? targetAngle : animation.angle + blend * (targetAngle - animation.angle);
      light = t === 1 ? targetLight : animation.light + blend * (targetLight - animation.light);
      if (t === 1) animation = null;
    }
    render();
    if (animation && canvas.clientWidth) frame = requestAnimationFrame(tick);
  }
  function schedule() { if (!frame && !lost) frame = requestAnimationFrame(tick); }
  function finish() {
    angle = targetAngle;
    light = targetLight;
    animation = null;
    schedule();
  }
  function reset() { ({ yaw, elevation, zoom } = overview); schedule(); }

  canvas.addEventListener('pointerdown', event => {
    drag = [event.clientX, event.clientY];
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag) return;
    yaw = clamp(yaw - (event.clientX - drag[0]) * .008, -1.25, 1.25);
    elevation = clamp(elevation + (event.clientY - drag[1]) * .006, -.17, .78);
    drag = [event.clientX, event.clientY];
    schedule();
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, () => { drag = null; });
  canvas.addEventListener('wheel', event => {
    if (document.activeElement !== canvas) return;
    event.preventDefault();
    zoom = clamp(zoom + event.deltaY * .0009, .69, 1.42);
    schedule();
  }, { passive: false });
  canvas.addEventListener('keydown', event => {
    const { key } = event;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', '+', '-', '='].includes(key)) return;
    event.preventDefault();
    if (key === 'Home') { reset(); return; }
    yaw = clamp(yaw + (key === 'ArrowLeft' ? .10 : key === 'ArrowRight' ? -.10 : 0), -1.25, 1.25);
    elevation = clamp(elevation + (key === 'ArrowUp' ? .08 : key === 'ArrowDown' ? -.08 : 0), -.17, .78);
    zoom = clamp(zoom + (key === '-' ? .08 : ['+', '='].includes(key) ? -.08 : 0), .69, 1.42);
    schedule();
  });
  const observer = new ResizeObserver(schedule);
  observer.observe(canvas);
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    observer.disconnect();
    if (frame) cancelAnimationFrame(frame);
    onLost();
  }, { once: true });
  setSetup(initialSetup);
  return {
    update(degrees, on, displayField, displayGuides, animate = true) {
      const newLight = Number(on);
      const changed = degrees !== targetAngle || newLight !== targetLight;
      showField = displayField;
      showGuides = displayGuides;
      targetAngle = degrees;
      targetLight = newLight;
      if (!animate || reducedMotion.matches) finish();
      else if (changed) animation = { angle, light, start: performance.now() };
      schedule();
    },
    finish,
    reset,
    setSetup,
  };
}
