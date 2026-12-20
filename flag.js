// The cloth is a live 3D surface. Its only texture is the Zox vector wordmark.
(() => {
  const stage = document.querySelector(".flag-stage");
  const canvas = stage.querySelector("canvas");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const pause = stage.querySelector(".pause");
  const breeze = stage.querySelector(".breeze");
  let gl, ready = false, visible = true, paused = false;
  let frame, last, time = 3.1, wind = 0, impulse = 0, pointer = [.5, .5];

  const vertex = `#version 300 es
    layout(location=0) in vec2 uv;
    out vec2 st;
    out vec3 normal, position;
    uniform float t, gust;
    uniform vec2 cursor;

    // The hoist stays pinned. Travelling folds shorten the projected length
    // at the fly, where the fabric is free to move toward the camera.
    vec3 cloth(vec2 p) {
      float u = p.x, v = p.y;
      float a = 10.6*u - t + 1.55*v + .5*sin(4.*v + t*.7);
      float b = 15.8*u - t*1.38 - 3.5*v + 1.35*sin(5.*v + u*3.2);
      float c = 13.*u - 1.5*t + 16.*v + 2.9*sin(u*5. + v*5. - t*.7);
      float freeEdge = smoothstep(0., .27, u);
      float flex = freeEdge * (.60 + u*.40);
      float d = length((cursor-p)*vec2(1.,.7));
      float reach = gust * exp(-d*d*6.);
      float z = flex * (.076*sin(a) + .018*cos(b) + .007*sin(c)
                       + .017*reach*sin(21.*d - 2.8*t));
      z += .0055*sin(22.*v-9.*u+t*.7+2.*sin(u*7.-t))*sin(u*4.+v*7.)*freeEdge;
      float corner = min(v, 1.-v);
      z += .021*sin(17.*corner-8.*u + .7*sin(t))*exp(-u*4.)*sin(u*14.);
      z += .006*freeEdge*sin(35.*u-2.3*t+15.*v)*pow(abs(2.*v-1.),3.);
      float x = .098 + .120*v + (.827-.095*v)*u;
      float y = .173 + .676*v - .089*u;
      y += flex*((.022+.029*abs(2.*v-1.))*sin(a-.76) + .007*sin(b) + .004*sin(c*.74));
      y += .016*sin(3.8*u-t*.52)*u + .012*reach*flex*sin(d*10.-t);
      x += flex*(.006*cos(2.*a) + .005*sin(b) - .014*gust*u);
      return vec3(x, y/1.5, z);
    }
    void main() {
      vec3 q = cloth(uv);
      vec3 du = cloth(uv+vec2(.0004,0.))-cloth(uv-vec2(.0004,0.));
      vec3 dv = cloth(uv+vec2(0.,.0004))-cloth(uv-vec2(0.,.0004));
      normal = normalize(cross(du,dv));
      position = q;
      st = uv;
      vec2 xy = (q.xy * vec2(2.,3.)-1.)*vec2(1.,-1.);
      gl_Position = vec4(xy,-q.z,1.-q.z*.29);
    }`;

  const fragment = `#version 300 es
    precision highp float;
    in vec2 st;
    in vec3 normal, position;
    out vec4 color;
    uniform sampler2D mark;
    float light(vec3 n, vec3 dir, float power) {
      return pow(max(0.,dot(n,normalize(dir))),power);
    }
    void main() {
      vec2 edge = min(st,1.-st)*vec2(1.82,1.);
      float hem = min(edge.x,edge.y);
      float along = edge.x<edge.y ? st.y : st.x*1.82;
      vec3 n = normalize(normal);
      // Long softboxes above and behind, with a narrower light on the fly.
      vec3 v = normalize(vec3(.56-position.x,.32-position.y,2.6));
      vec3 r = reflect(-v,n);
      float broad = light(n,vec3(-.56,-.54,.74),5.);
      float key = light(r,vec3(-.81,-.62,-.05),13.);
      float side = light(r,vec3(.94,-.23,.13),11.);
      float sheen = light(r,vec3(.33,.85,.12),9.);
      float rim = pow(1.-abs(dot(n,v)),2.);
      float f = .024+.137*broad+.52*key+.31*side+.28*sheen+.27*rim;
      f += .16*light(r,vec3(-.27,-1.,.18),9.);
      f *= .93+position.z*2.1;
      float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      float weave = sin(st.x*2590.+sin(st.y*1290.))*sin(st.y*1470.);
      f *= .96 + .57*(grain-.5) + weave*.21;
      f += .27*exp(-hem*390.) + .10*exp(-abs(hem-.022)*550.);
      f += .13*step(.15,sin(along*740.))*exp(-abs(hem-.014)*510.);
      f *= .62+.38*smoothstep(0.,.055,st.x);
      vec2 logo = (st-vec2(.501,.497))/vec2(.737,.442)+.5;
      float ink = texture(mark,logo).a * step(max(abs(logo.x-.5),abs(logo.y-.5)),.5);
      float tone = .58+.29*light(n,vec3(-.18,-.25,1.),2.)+.20*key+.15*side
                  +1.46*position.z + grain*.06 + weave*.022;
      f = mix(f,tone,ink);
      // Small metal eyelets at the two fixed corners.
      vec2 eye = vec2((st.x-.029)*1.82, min(st.y,1.-st.y)-.052);
      float radius = length(eye);
      if (radius < .038) {
        float ring = 1.-smoothstep(.002,.012,abs(radius-.023));
        float metal = .10+.85*pow(abs(dot(normalize(eye),vec2(.63,-.7766))),5.);
        float band = 1.-smoothstep(.034,.038,radius);
        f = mix(f,.008 + metal*ring,band);
        if (eye.x<.004) f = mix(f,.47,1.-smoothstep(.002,.006,abs(eye.y)));
      }
      color = vec4(vec3(f),1.);
    }`;

  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  }

  function start(image) {
    gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "low-power" });
    if (!gl) return;
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const cols = 110, rows = 64;
    const points = [], faces = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        points.push(i/cols, j/rows);
        const a = i + j*(cols+1), b = a+cols+1;
        if (i < cols && j < rows) faces.push(a,b,a+1,a+1,b,b+1);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(faces),gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.enable(gl.DEPTH_TEST);
    const uTime = gl.getUniformLocation(program,"t");
    const uGust = gl.getUniformLocation(program,"gust");
    const uPos = gl.getUniformLocation(program,"cursor");

    function draw() {
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(uTime,time);
      gl.uniform1f(uGust,wind);
      gl.uniform2fv(uPos,pointer);
      gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0);
    }
    function resize() {
      const w = Math.round(Math.min(1152, stage.clientWidth*Math.max(1.35,devicePixelRatio)));
      if (!w) return;
      canvas.width = w;
      canvas.height = Math.round(w/1.5);
      gl.viewport(0,0,canvas.width,canvas.height);
      draw();
    }
    new ResizeObserver(resize).observe(stage);
    resize();
    ready = true;
    function animate(now) {
      frame = requestAnimationFrame(animate);
      const dt = (now-last)/1000;
      if (dt < 1/65) return;
      last = now;
      const step = Math.min(.075,dt);
      wind += (impulse-wind)*(1-Math.exp(-step*6));
      impulse *= Math.exp(-step*1.35);
      time += step*(1.62+wind*2.55);
      draw();
    }
    function sync() {
      cancelAnimationFrame(frame);
      const enabled = !motion.matches && ready;
      stage.classList.toggle("live", enabled);
      stage.classList.toggle("paused", paused);
      stage.querySelector(".wind-controls").hidden = !enabled;
      pause.setAttribute("aria-label", paused ? "Play flag animation" : "Pause flag animation");
      pause.title = pause.getAttribute("aria-label");
      if (!visible || !enabled || paused || document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }
    function gust() {
      paused = false;
      impulse = 2.1;
      sync();
    }
    pause.addEventListener("click", () => { paused = !paused; sync(); });
    breeze.addEventListener("click", () => { pointer = [.55,.45]; gust(); });
    canvas.addEventListener("pointerdown", event => {
      if (event.pointerType !== "touch") canvas.setPointerCapture(event.pointerId);
      gust();
    });
    canvas.addEventListener("pointermove", event => {
      const rect = canvas.getBoundingClientRect();
      pointer = [(event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height];
      if (!paused) impulse = Math.max(impulse,.85);
    });
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(stage);
    document.addEventListener("visibilitychange",sync);
    motion.addEventListener("change",sync);
    canvas.addEventListener("webglcontextlost", () => { ready = false; sync(); });
    sync();
  }

  const logo = new Image(1536,512);
  logo.onload = () => {
    try { start(logo); }
    catch (error) { console.warn("Using static flag artwork.",error); }
  };
  const svg = stage.querySelector("template").content.firstElementChild.outerHTML;
  logo.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
})();
