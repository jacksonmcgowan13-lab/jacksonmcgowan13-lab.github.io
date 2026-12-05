/* Live mesh gradient + grain shader. Palette morphs between brand worlds. */
(function () {
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const P = (base, a, b, c, d, amt, grain) => ({ base: hex(base), c: [hex(a), hex(b), hex(c), hex(d)], amt, grain });
  // Sources: gumloop.com/brand/colors, brand.dropbox.com/color, brand.linkedin.com palette
  const PALETTES = {
    hero:     P('#0E0D12', '#FB3C98', '#03A2FE', '#F15822', '#FE9A00', 0.95, 0.07),
    gumloop:  P('#F6F4EF', '#FFB3D6', '#9ED8FF', '#FFD9A6', '#F6F4EF', 0.75, 0.03),
    dropbox:  P('#0061FE', '#14C8EB', '#283750', '#0050D8', '#3D8BFF', 0.5, 0.05),
    linkedin: P('#FDFAF5', '#FADFD8', '#FCE2BA', '#DCE6F1', '#F5987E', 0.8, 0.03),
    path:     P('#0E0D12', '#0A66C2', '#FB3C98', '#16142A', '#0061FE', 0.55, 0.06),
    contact:  P('#0E0D12', '#FB3C98', '#F15822', '#16142A', '#03A2FE', 0.5, 0.06),
  };

  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uMouseAmt;
uniform vec3 uBase; uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
uniform float uAmt; uniform float uGrain;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x), mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x), u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
float blob(vec2 p, vec2 c, float r){ vec2 d=p-c; return exp(-dot(d,d)/(r*r)); }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = uv; p.x *= asp;
  vec2 m = uMouse; m.x *= asp;
  float t = uTime * 0.07;
  vec2 q = vec2(fbm(p*1.3 + t), fbm(p*1.3 - t + 4.1));
  vec2 r = vec2(fbm(p*1.6 + q*1.8 + vec2(1.7,9.2) + t*1.3), fbm(p*1.6 + q*1.8 + vec2(8.3,2.8) - t));
  vec2 w = p + (r - .5) * .65;
  vec2 dm = w - m; float md = exp(-dot(dm,dm) * 5.5) * uMouseAmt;
  w -= dm * md * .35;
  float sc = max(asp, 1.0);
  vec3 col = uBase;
  float b0 = blob(w, vec2(asp*(.22+.12*sin(t*2.1)), .78+.10*cos(t*1.7)), .42*sc);
  float b1 = blob(w, vec2(asp*(.80+.10*cos(t*1.9)), .70+.14*sin(t*2.6)), .38*sc);
  float b2 = blob(w, vec2(asp*(.62+.16*sin(t*1.3)), .18+.10*cos(t*2.2)), .45*sc);
  float b3 = blob(w, vec2(asp*(.18+.10*cos(t*2.8)), .22+.12*sin(t*1.5)), .30*sc);
  col = mix(col, uC0, clamp(b0*uAmt*1.1, 0., 1.));
  col = mix(col, uC1, clamp(b1*uAmt*1.1, 0., 1.));
  col = mix(col, uC2, clamp(b2*uAmt, 0., 1.));
  col = mix(col, uC3, clamp(b3*uAmt, 0., 1.));
  col = mix(col, uC0*1.05, clamp(md * uAmt * .7, 0., 1.));
  float lum = dot(uBase, vec3(.299,.587,.114));
  float vig = smoothstep(1.25, .25, length(uv - .5) * 1.4);
  col *= mix(.78, 1., vig * (1. - lum) + lum);
  float g = hash(gl_FragCoord.xy + fract(uTime*7.)*113.) - .5;
  col += g * uGrain;
  gl_FragColor = vec4(col, 1.);
}`;

  const canvas = document.getElementById('bg');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let gl = null;
  try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); } catch (e) {}
  const state = {
    cur: JSON.parse(JSON.stringify(PALETTES.hero)), target: PALETTES.hero,
    mouse: [0.7, 0.6], mouseT: [0.7, 0.6], mouseAmt: 0, mouseAmtT: 0, ok: false,
  };
  window.BG = {
    setPalette(name) { if (PALETTES[name]) state.target = PALETTES[name]; },
    palettes: PALETTES, state,
  };
  if (!gl) { canvas.classList.add('fallback'); return; }

  function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; }
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) { canvas.classList.add('fallback'); return; }
  const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ['uRes', 'uTime', 'uMouse', 'uMouseAmt', 'uBase', 'uC0', 'uC1', 'uC2', 'uC3', 'uAmt', 'uGrain'].forEach((n) => U[n] = gl.getUniformLocation(prog, n));
  state.ok = true;

  const SCALE = 0.6; // gradients are soft, so render below native and let CSS scale
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.max(2, Math.round(w * SCALE)); canvas.height = Math.max(2, Math.round(h * SCALE));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  resize(); window.addEventListener('resize', resize);

  function onMove(x, y) { state.mouseT = [x / window.innerWidth, 1 - y / window.innerHeight]; state.mouseAmtT = 1; }
  window.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY), { passive: true });
  window.addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t) onMove(t.clientX, t.clientY); }, { passive: true });
  document.addEventListener('pointerleave', () => { state.mouseAmtT = 0; });

  const lerp = (a, b, k) => a + (b - a) * k;
  const lerp3 = (a, b, k) => { a[0] = lerp(a[0], b[0], k); a[1] = lerp(a[1], b[1], k); a[2] = lerp(a[2], b[2], k); };
  let t0 = performance.now(), visible = true, last = 0;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) requestAnimationFrame(frame); });
  function frame(now) {
    const dt = Math.min(250, now - last || 16); last = now;
    const k = 1 - Math.pow(1 - 0.085, dt / 16.7);
    const c = state.cur, tg = state.target;
    lerp3(c.base, tg.base, k); for (let i = 0; i < 4; i++) lerp3(c.c[i], tg.c[i], k);
    c.amt = lerp(c.amt, tg.amt, k); c.grain = lerp(c.grain, tg.grain, k);
    state.mouse[0] = lerp(state.mouse[0], state.mouseT[0], 0.06); state.mouse[1] = lerp(state.mouse[1], state.mouseT[1], 0.06);
    state.mouseAmt = lerp(state.mouseAmt, state.mouseAmtT, 0.04);
    const time = reduce ? 12 : (now - t0) / 1000;
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, time);
    gl.uniform2f(U.uMouse, state.mouse[0], state.mouse[1]);
    gl.uniform1f(U.uMouseAmt, reduce ? 0 : state.mouseAmt);
    gl.uniform3fv(U.uBase, c.base); gl.uniform3fv(U.uC0, c.c[0]); gl.uniform3fv(U.uC1, c.c[1]); gl.uniform3fv(U.uC2, c.c[2]); gl.uniform3fv(U.uC3, c.c[3]);
    gl.uniform1f(U.uAmt, c.amt); gl.uniform1f(U.uGrain, c.grain);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (visible) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
