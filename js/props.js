// Hero objects — one per chamber. Each factory returns { group, update(t, dt, vis, env) }.
// Local origin = the floor under the chamber's anchor point. `side` mirrors layout (+1 right / -1 left).
import * as THREE from 'three';
import { U } from './shared.js';
import { rng, clamp, lerp, smoothstep } from './util.js';
import { makeScreen, makeLabel, makeGlow, makePlaque, makeRangoli, tex, canvas, txt, rr, FONT, mix, phishState, certState } from './art.js';

const ADD = THREE.AdditiveBlending;
let _glow;
const glowTex = () => (_glow ||= makeGlow());

// ── shared shader materials ──────────────────────────────────────────────────
export function pointsMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.time, uScale: U.scale },
    transparent: true, depthWrite: false, blending: ADD,
    vertexShader: `
      attribute float aSize; attribute vec3 aColor; uniform float uTime; uniform float uScale; varying vec3 vC;
      void main(){ vC=aColor; vec4 mv=modelViewMatrix*vec4(position,1.);
        float tw=.72+.28*sin(uTime*2.+position.x*3.+position.y*5.+position.z*2.);
        gl_PointSize=aSize*tw*uScale/-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `
      varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.04,d); gl_FragColor=vec4(vC*1.6,a); }`,
  });
}

export function holoMat(color, opacity = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: U.time, uOpacity: { value: opacity } },
    transparent: true, depthWrite: false, blending: ADD, side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vP=-mv.xyz;
        vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uTime; uniform float uOpacity; varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){
        float f=pow(1.-abs(dot(normalize(vN),normalize(vP))),2.4);
        float scan=.5+.5*sin(vW.y*46.-uTime*3.);
        float ph=fract(vW.y*.33-uTime*.14);
        float band=smoothstep(.0,.08,ph)*(1.-smoothstep(.08,.2,ph));
        float a=(.10+f*.85+band*.55)*(.72+.28*scan);
        gl_FragColor=vec4(uColor*(.55+f*1.7+band*1.2),a*uOpacity); }`,
  });
}

function screenMat(map, accent) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uTime: U.time, uAccent: { value: new THREE.Color(accent) }, uGlow: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime; uniform vec3 uAccent; uniform float uGlow; varying vec2 vUv;
      void main(){
        vec3 c=texture2D(uMap,vUv).rgb;
        float sl=.93+.07*sin(vUv.y*900.);
        float sweep=exp(-pow((vUv.y-fract(uTime*.16))*12.,2.));
        float vig=1.-.34*pow(length(vUv-.5)*1.35,2.);
        c=c*sl*vig+uAccent*sweep*.10;
        gl_FragColor=vec4(c*uGlow*1.12,1.); }`,
  });
}

// ── building blocks ──────────────────────────────────────────────────────────
function screenMesh(screen, width, accent, glow = 1) {
  const g = new THREE.Group();
  const mat = screenMat(screen.texture, accent); mat.uniforms.uGlow.value = glow;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x07050a }));
  back.position.z = -0.03;
  const rect = new THREE.BufferGeometry().setFromPoints([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const outline = new THREE.LineLoop(rect, new THREE.LineBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(1.5) }));
  outline.position.z = 0.01;
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex(), color: accent, transparent: true, opacity: 0.3, blending: ADD, depthWrite: false }));
  halo.position.z = -0.1;
  g.add(halo, back, plane, outline);
  const setAspect = (a) => {
    const h = width / a;
    plane.scale.set(width, h, 1); back.scale.set(width + 0.2, h + 0.2, 1);
    outline.scale.set(width + 0.12, h + 0.12, 1); halo.scale.set(width * 1.7, h * 2.2, 1);
    g.userData.height = h;
  };
  setAspect(screen.aspect);
  screen.onSwap = (t, a) => { mat.uniforms.uMap.value = t; setAspect(a); };
  g.userData.screen = screen;
  return g;
}

function floorRing(accent, r = 1.4, w = 0.06) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r, r + w, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(1.6), transparent: true, opacity: 0.9, blending: ADD, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03;
  return m;
}

function pulseRing(accent, r = 1) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.04, 96), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0, blending: ADD, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.035;
  return m;
}

function sprite(map, w, h, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity }));
  s.scale.set(w, h, 1);
  return s;
}

function lineMat(color, opacity = 0.5) {
  return new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: ADD, depthWrite: false });
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ── 0 · Prologue: neural constellation ───────────────────────────────────────
function neural() {
  const g = new THREE.Group(); g.position.y = 2.6;
  const r = rng(7), N = 130, P = [];
  for (let i = 0; i < N; i++) {
    const u = r() * 2 - 1, th = r() * Math.PI * 2, rad = 0.9 + Math.pow(r(), 0.7) * 2.3, s = Math.sqrt(1 - u * u);
    P.push(V(s * Math.cos(th) * rad, u * rad * 0.85, s * Math.sin(th) * rad));
  }
  const E = [];
  for (let i = 0; i < N; i++) {
    const near = P.map((p, j) => [p.distanceTo(P[i]), j]).filter(([, j]) => j !== i).sort((a, b) => a[0] - b[0]).slice(0, 3);
    for (const [d, j] of near) if (d < 1.55 && !E.some((e) => e[0] === j && e[1] === i)) E.push([i, j]);
  }
  const amber = new THREE.Color('#ffb454'), cyan = new THREE.Color('#52e5ff');
  const colAt = (p) => amber.clone().lerp(cyan, clamp((p.y + 2.2) / 4.4));
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
  P.forEach((p, i) => { pos.set([p.x, p.y, p.z], i * 3); const c = colAt(p); col.set([c.r, c.g, c.b], i * 3); size[i] = 0.07 + r() * 0.1; });
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  pg.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const nodes = new THREE.Points(pg, pointsMat());

  const lp = new Float32Array(E.length * 6), lc = new Float32Array(E.length * 6);
  E.forEach(([a, b], i) => {
    lp.set([P[a].x, P[a].y, P[a].z, P[b].x, P[b].y, P[b].z], i * 6);
    const ca = colAt(P[a]), cb = colAt(P[b]);
    lc.set([ca.r, ca.g, ca.b, cb.r, cb.g, cb.b], i * 6);
  });
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  lg.setAttribute('color', new THREE.BufferAttribute(lc, 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, blending: ADD, depthWrite: false }));

  // pulses travelling along edges
  const K = 30, pp = new Float32Array(K * 3), pc = new Float32Array(K * 3), ps = new Float32Array(K).fill(0.2);
  for (let i = 0; i < K; i++) pc.set([1.8, 1.5, 1.0], i * 3);
  const pulseG = new THREE.BufferGeometry();
  pulseG.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  pulseG.setAttribute('aColor', new THREE.BufferAttribute(pc, 3));
  pulseG.setAttribute('aSize', new THREE.BufferAttribute(ps, 1));
  const pulses = new THREE.Points(pulseG, pointsMat());
  const state = Array.from({ length: K }, () => ({ e: Math.floor(r() * E.length), t: r(), v: 0.25 + r() * 0.5 }));

  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: glowTex(), color: '#ff9a3c', transparent: true, opacity: 0.16, blending: ADD, depthWrite: false }));
  halo.position.z = -1.5;
  g.add(halo, lines, nodes, pulses);
  const wrap = new THREE.Group(); wrap.add(g);
  wrap.add(floorRing('#f4b860', 1.6));

  return {
    group: wrap,
    update(t, dt) {
      g.rotation.y += dt * 0.12; g.rotation.x = Math.sin(t * 0.2) * 0.08;
      g.position.y = 2.6 + Math.sin(t * 0.6) * 0.08;
      state.forEach((s, i) => {
        s.t += dt * s.v;
        if (s.t >= 1) { s.t = 0; s.e = Math.floor(Math.random() * E.length); }
        const [a, b] = E[s.e];
        pp.set([lerp(P[a].x, P[b].x, s.t), lerp(P[a].y, P[b].y, s.t), lerp(P[a].z, P[b].z, s.t)], i * 3);
      });
      pulseG.attributes.position.needsUpdate = true;
    },
  };
}

// ── 1 · TRITON IDSS: valve hologram + live dashboard ─────────────────────────
function triton({ side, accent }) {
  const g = new THREE.Group();
  const screen = makeScreen('triton');
  const S = screenMesh(screen, 6.6, accent);
  S.position.set(side * 1.7, 3.2, -3.4); S.rotation.y = -side * 0.34; g.add(S);

  const valve = new THREE.Group(); valve.position.set(-side * 1.3, 0.2, 1.0);
  const prof = [[0, 0], [0.98, 0], [0.98, 0.26], [0.84, 0.34], [0.64, 0.52], [0.5, 0.95], [0.36, 1.05], [0.36, 1.3], [0.3, 1.36], [0.3, 1.9], [0.4, 1.96], [0.4, 2.14], [0.27, 2.2], [0.27, 2.55], [0.12, 2.62], [0, 2.62]].map(([x, y]) => new THREE.Vector2(x, y));
  const lathe = new THREE.LatheGeometry(prof, 56);
  const body = new THREE.Mesh(lathe, new THREE.MeshStandardMaterial({ color: 0x3a322c, metalness: 0.95, roughness: 0.3 }));
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.26, 6), new THREE.MeshStandardMaterial({ color: 0x4b413a, metalness: 1, roughness: 0.25 }));
  nut.position.y = 0.68;
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(lathe), lineMat(accent, 0.22));
  const holo = new THREE.Mesh(lathe, holoMat(accent, 0.9)); holo.scale.setScalar(1.045);
  valve.add(body, nut, wire, holo);
  valve.scale.setScalar(1.05);
  g.add(valve);

  // orbiting sensor rings with floating labels
  const labels = ['VIBRATION', 'TEMPERATURE', 'PRESSURE', 'RUN-HOURS'];
  const rings = labels.map((name, i) => {
    const grp = new THREE.Group(); grp.position.copy(valve.position); grp.position.y += 1.7;
    grp.rotation.set(0.5 + i * 0.35, i * 0.8, i * 0.4);
    const R = 1.5 + i * 0.26;
    grp.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.008, 6, 160), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.55, blending: ADD, depthWrite: false })));
    const node = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(2) }));
    const lab = sprite(makeLabel(name, '#ffd9c8', 30, 420, 76, 'rgba(20,8,4,.78)'), 0.95, 0.17);
    lab.position.set(0.1, 0.17, 0);
    node.add(lab); grp.add(node);
    g.add(grp);
    return { grp, node, R, sp: 0.35 + i * 0.12, a0: i * 1.7 };
  });

  const f = floorRing(accent, 1.6); f.position.copy(valve.position); f.position.y = 0.03; g.add(f);
  const pr = pulseRing(accent); pr.position.x = valve.position.x; pr.position.z = valve.position.z; g.add(pr);

  return {
    group: g, screens: [screen],
    update(t, dt) {
      valve.rotation.y += dt * 0.35;
      valve.position.y = 0.2 + Math.sin(t * 0.8) * 0.05;
      rings.forEach(({ grp, node, R, sp, a0 }, i) => {
        const a = a0 + t * sp; node.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
        grp.rotation.y += dt * 0.05 * (i % 2 ? -1 : 1);
      });
      const k = (t * 0.45) % 1; pr.scale.setScalar(1 + k * 2.4); pr.material.opacity = (1 - k) * 0.7;
    },
  };
}

// ── 2 · Adventure Works: data globe + command-center screen ──────────────────
const ll = (lat, lon, R) => {
  const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
  return V(R * Math.cos(la) * Math.sin(lo), R * Math.sin(la), R * Math.cos(la) * Math.cos(lo));
};

function adventureworks({ side, accent, stop }) {
  const g = new THREE.Group();
  const screen = makeScreen('aw', { image: stop.image });
  const S = screenMesh(screen, 7.2, accent);
  S.position.set(side * 2.4, 3.6, -4.2); S.rotation.y = -side * 0.34; g.add(S);

  const R = 1.0;
  const globe = new THREE.Group(); globe.position.set(-side * 0.3, 1.55, 1.8); g.add(globe);
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 48, 32), new THREE.MeshBasicMaterial({ color: 0x0b0905 })));
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 48, 32), holoMat(accent, 0.16)); globe.add(atmo);

  const N = 3600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N);
  const c1 = new THREE.Color(accent), c0 = new THREE.Color('#6a4a14');
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = i * 2.399963;
    const x = Math.cos(th) * rad, z = Math.sin(th) * rad;
    const n = Math.sin(x * 2.3 + 1) * Math.sin(y * 2.1 + 2) + Math.sin(z * 2.7 + 0.5) * Math.cos(x * 1.4) + 0.35 * Math.sin(y * 6 + x * 4);
    const land = n > 0.35;
    const c = land ? c1 : c0;
    pos.set([x * R, y * R, z * R], i * 3);
    col.set(land ? [c.r, c.g, c.b] : [c.r * 0.5, c.g * 0.5, c.b * 0.5], i * 3);
    sz[i] = land ? 0.038 : 0.022;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  pg.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  globe.add(new THREE.Points(pg, pointsMat()));

  // sales territories (hubs) and arcs from HQ
  const hubs = [[47.8, -122.2], [42, -73], [41, -90], [34, -118], [33, -84], [56, -106], [47, 2], [51, 10], [-25, 134], [54, -2]];
  const hq = ll(hubs[0][0], hubs[0][1], R);
  const comets = [];
  hubs.forEach(([la, lo], i) => {
    const p = ll(la, lo, R * 1.005);
    const m = hq.clone().add(p).multiplyScalar(0.5);
    const lift = 1 + hq.distanceTo(p) * 0.22;
    m.normalize().multiplyScalar(R * lift);
    const curve = new THREE.QuadraticBezierCurve3(hq.clone(), m, p.clone());
    if (i > 0) {
      globe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)), lineMat(accent, 0.4)));
      comets.push({ curve, t: Math.random(), v: 0.18 + Math.random() * 0.2 });
    }
    const dot = new THREE.Mesh(new THREE.SphereGeometry(i === 0 ? 0.05 : 0.032, 10, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(i === 0 ? '#ffffff' : accent).multiplyScalar(2.2) }));
    dot.position.copy(p); globe.add(dot);
  });
  const cpos = new Float32Array(comets.length * 3), ccol = new Float32Array(comets.length * 3).fill(1.6), csz = new Float32Array(comets.length).fill(0.12);
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(cpos, 3));
  cg.setAttribute('aColor', new THREE.BufferAttribute(ccol, 3));
  cg.setAttribute('aSize', new THREE.BufferAttribute(csz, 1));
  globe.add(new THREE.Points(cg, pointsMat()));

  const orbit = new THREE.Mesh(new THREE.TorusGeometry(R * 1.45, 0.006, 6, 200), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.5, blending: ADD, depthWrite: false }));
  orbit.rotation.x = Math.PI / 2.3; globe.add(orbit);
  globe.rotation.z = 0.35;
  const f = floorRing(accent, 1.7); f.position.set(globe.position.x, 0.03, globe.position.z); g.add(f);
  const tag = sprite(makeLabel('GLOBAL SALES · LIVE', '#ffe9a0', 28, 420, 70, 'rgba(24,18,2,.8)'), 1.6, 0.27);
  tag.position.set(globe.position.x, 0.5, globe.position.z + 0.2); g.add(tag);

  return {
    group: g, screens: [screen],
    update(t, dt) {
      globe.rotation.y += dt * 0.16;
      globe.position.y = 1.55 + Math.sin(t * 0.7) * 0.05;
      comets.forEach((c, i) => { c.t = (c.t + dt * c.v) % 1; cpos.set(c.curve.getPoint(c.t).toArray(), i * 3); });
      cg.attributes.position.needsUpdate = true;
    },
  };
}

// ── 3 · RailSentinel: track, rover, scan cone, crack alert ───────────────────
function rail({ side, accent }) {
  const g = new THREE.Group();
  g.rotation.y = side * 0.18; g.position.x = side * 1.0;
  const L = 10, z0 = 3;
  const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 1, roughness: 0.32 });
  [-0.55, 0.55].forEach((x) => { const r = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, L), railMat); r.position.set(x, 0.12, z0 - L / 2); g.add(r); });
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 0.09, 0.2), new THREE.MeshStandardMaterial({ color: 0x2d1d12, roughness: 0.9 }), 48);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 48; i++) { m.makeTranslation(0, 0.045, z0 - i * 0.3); sleepers.setMatrixAt(i, m); }
  g.add(sleepers);
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(3.0, L), new THREE.MeshBasicMaterial({ color: 0x120d09 }));
  bed.rotation.x = -Math.PI / 2; bed.position.set(0, 0.01, z0 - L / 2); g.add(bed);
  // glowing edge guides
  [-1.5, 1.5].forEach((x) => { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.03, L), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(1.4) })); e.rotation.x = -Math.PI / 2; e.position.set(x, 0.015, z0 - L / 2); g.add(e); });

  // crack on the left rail
  const crackZ = -3.4;
  const zz = []; for (let i = 0; i < 9; i++) zz.push(V(-0.55 + (Math.random() - 0.5) * 0.06, 0.2 + (i % 2) * 0.01, crackZ + (i - 4) * 0.045));
  const crack = new THREE.Line(new THREE.BufferGeometry().setFromPoints(zz), new THREE.LineBasicMaterial({ color: new THREE.Color('#ff4030').multiplyScalar(3) }));
  g.add(crack);
  const crackGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#ff3a2a', transparent: true, opacity: 0.7, blending: ADD, depthWrite: false }));
  crackGlow.scale.set(1.3, 1.3, 1); crackGlow.position.set(-0.55, 0.2, crackZ); g.add(crackGlow);

  // rover
  const rover = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x15222a, metalness: 0.7, roughness: 0.35 });
  rover.add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.26, 1.4), bodyMat));
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.97, 0.03, 1.42), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(2) }));
  trim.position.y = 0.1; rover.add(trim);
  const wMat = new THREE.MeshStandardMaterial({ color: 0x222, metalness: 0.5, roughness: 0.5 });
  [[-.55, -.5], [.55, -.5], [-.55, .5], [.55, .5]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.14, 20), wMat); w.rotation.z = Math.PI / 2; w.position.set(x, -0.1, z); rover.add(w); });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0c1115, metalness: 0.9, roughness: 0.2 }));
  dome.position.set(0, 0.13, -0.15); rover.add(dome);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(3) }));
  lens.position.set(0, 0.2, -0.28); rover.add(lens);
  [-0.22, 0.22].forEach((x) => { const u = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(1.8) })); u.rotation.x = Math.PI / 2; u.position.set(x, 0.02, -0.74); rover.add(u); });
  const ir = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3a2a').multiplyScalar(3) }));
  ir.position.set(-0.55, -0.12, -0.72); rover.add(ir);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.46, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: 0.35, blending: ADD, depthWrite: false, side: THREE.DoubleSide }));
  cone.position.set(-0.55, -0.0, -0.72); cone.rotation.x = Math.PI; cone.scale.set(1, 1, 1); rover.add(cone);
  rover.scale.setScalar(2.0); rover.position.y = 0.62; g.add(rover);

  // ultrasonic pings
  const pings = [0, 1, 2].map((i) => {
    const p = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.225, 48), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0, blending: ADD, depthWrite: false, side: THREE.DoubleSide }));
    g.add(p); return { p, o: i / 3 };
  });

  // Telegram alert card
  const chat = makeScreen('chat');
  const card = new THREE.Group();
  const cm = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.95), new THREE.MeshBasicMaterial({ map: chat.texture, transparent: true, opacity: 1 }));
  const cb = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([V(-1.35, -1.475, 0), V(1.35, -1.475, 0), V(1.35, 1.475, 0), V(-1.35, 1.475, 0)]), new THREE.LineBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(1.6) }));
  card.add(cm, cb); card.position.set(-side * 1.9, 3.1, -2.4); card.rotation.y = side * 0.2; g.add(card);

  return {
    group: g,
    update(t, dt) {
      const p = (t % 16) / 16;
      const ease = p < 0.5 ? p * 1.2 : 0.6 + (p - 0.5) * 0.8;      // slow a bit near the crack
      const z = lerp(z0 - 0.6, z0 - L + 1.2, clamp(ease));
      rover.position.z = z;
      const nearCrack = clamp(1 - Math.abs(z - (crackZ + 0.7)) / 1.6);
      cone.material.opacity = 0.25 + 0.25 * Math.sin(t * 8) ** 2;
      crackGlow.material.opacity = 0.35 + nearCrack * 0.6 + Math.sin(t * 6) * 0.1;
      const show = smoothstep(0.1, 0.55, nearCrack);
      cm.material.opacity = 0.15 + show * 0.85; card.scale.setScalar(0.92 + show * 0.1);
      card.position.y = 3.1 + Math.sin(t * 1.1) * 0.06;
      pings.forEach((q) => { const k = (t * 0.7 + q.o) % 1; q.p.position.set(0, 0.66, z - 1.6 - k * 3.2); q.p.scale.setScalar(1 + k * 4); q.p.material.opacity = (1 - k) * 0.55; });
    },
  };
}

// ── 4 · Smart waste: miniature Mysore with live bins ─────────────────────────
function waste({ side, accent }) {
  const g = new THREE.Group();
  const tilt = new THREE.Group(); tilt.position.set(-side * 1.6, 2.6, 0.6); tilt.rotation.x = 0.4; tilt.scale.setScalar(0.88); g.add(tilt);
  const city = new THREE.Group(); tilt.add(city);
  const S = 6.4;
  const base = new THREE.Mesh(new THREE.BoxGeometry(S, 0.24, S), new THREE.MeshStandardMaterial({ color: 0x0f0d0a, metalness: 0.8, roughness: 0.4 }));
  city.add(base);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(S, 0.24, S)), new THREE.LineBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(1.6) }));
  city.add(edge);
  // streets
  const pts = []; const cell = 0.64, n = 10;
  for (let i = 0; i <= n; i++) { const a = -S / 2 + 0.2 + i * ((S - 0.4) / n); pts.push(V(a, 0.13, -S / 2 + 0.2), V(a, 0.13, S / 2 - 0.2), V(-S / 2 + 0.2, 0.13, a), V(S / 2 - 0.2, 0.13, a)); }
  city.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lineMat(accent, 0.28)));

  const r = rng(31);
  const bGeo = new THREE.BoxGeometry(1, 1, 1);
  const bMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.2, emissive: new THREE.Color('#0e0902'), emissiveIntensity: 1 });
  const bl = []; const step = (S - 0.4) / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i >= 3 && i <= 6 && j >= 3 && j <= 6) continue;
    if (r() < 0.12) continue;
    bl.push([-S / 2 + 0.2 + step * (i + 0.5), -S / 2 + 0.2 + step * (j + 0.5), 0.15 + r() * r() * 0.95]);
  }
  const buildings = new THREE.InstancedMesh(bGeo, bMat, bl.length);
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  bl.forEach(([x, z, h], i) => {
    mm.compose(V(x, 0.12 + h / 2, z), q, sc.set(step * 0.62, h, step * 0.62)); buildings.setMatrixAt(i, mm);
    buildings.setColorAt(i, new THREE.Color().setHSL(0.08 + r() * 0.05, 0.35, 0.05 + r() * 0.07));
  });
  city.add(buildings);

  // palace (centrepiece)
  const gold = new THREE.MeshStandardMaterial({ color: 0xc99a40, metalness: 0.7, roughness: 0.4, emissive: new THREE.Color('#2a1a04'), emissiveIntensity: 0.4 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xb59c70, roughness: 0.6, emissive: new THREE.Color('#1a1005'), emissiveIntensity: 0.35 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); city.add(m); return m; };
  add(new THREE.BoxGeometry(2.2, 0.5, 1.7), cream, 0, 0.37, 0);
  add(new THREE.BoxGeometry(1.7, 0.42, 1.25), cream, 0, 0.83, 0);
  add(new THREE.CylinderGeometry(0.42, 0.46, 0.3, 24), cream, 0, 1.19, 0);
  add(new THREE.SphereGeometry(0.46, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), gold, 0, 1.34, 0);
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), gold, 0, 1.92, 0);
  [[-1.0, -0.72], [1.0, -0.72], [-1.0, 0.72], [1.0, 0.72]].forEach(([x, z]) => { add(new THREE.CylinderGeometry(0.17, 0.19, 0.9, 16), cream, x, 0.57, z); add(new THREE.SphereGeometry(0.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold, x, 1.02, z); });
  for (let k = -2; k <= 2; k++) add(new THREE.BoxGeometry(0.2, 0.32, 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf7a').multiplyScalar(1.4) }), k * 0.38, 0.4, 0.86);

  // bins
  const binPos = []; const rr2 = rng(5);
  while (binPos.length < 46) {
    const i = Math.floor(rr2() * (n + 1)), onX = rr2() > 0.5, a = -S / 2 + 0.2 + i * step, b = -S / 2 + 0.3 + rr2() * (S - 0.6);
    const x = onX ? b : a, z = onX ? a : b;
    if (Math.abs(x) < 1.35 && Math.abs(z) < 1.2) continue;
    binPos.push([x, z, rr2()]);
  }
  const bins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }), binPos.length);
  const green = new THREE.Color('#5be584').multiplyScalar(1.2), amber = new THREE.Color('#ffb347').multiplyScalar(1.3), red = new THREE.Color('#ff4a3a').multiplyScalar(1.7);
  const hot = [];
  binPos.forEach(([x, z, f], i) => {
    mm.compose(V(x, 0.2, z), q, sc.set(1, 1, 1)); bins.setMatrixAt(i, mm);
    bins.setColorAt(i, f > 0.8 ? red : f > 0.5 ? amber : green);
    if (f > 0.8) hot.push(i);
  });
  city.add(bins);
  // collection route through hot bins
  const route = new THREE.CatmullRomCurve3(hot.map((i) => V(binPos[i][0], 0.24, binPos[i][1])).sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x)), true, 'catmullrom', 0.3);
  city.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(route.getPoints(160)), lineMat('#ffe9a0', 0.8)));
  const truck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.34), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(2.2) }));
  city.add(truck);

  const f = floorRing(accent, 3.9, 0.05); f.position.set(tilt.position.x, 0.03, tilt.position.z); g.add(f);
  const t1 = sprite(makeLabel('HIGH FILL → PRIORITY ROUTE', '#ffb3aa', 24, 480, 66, 'rgba(30,6,4,.82)'), 2.1, 0.29);
  t1.position.set(tilt.position.x + side * 1.2, 4.7, tilt.position.z); g.add(t1);
  const t2 = sprite(makeLabel('MYSORE · LIVE BINS', '#bff5cf', 24, 420, 66, 'rgba(4,24,12,.82)'), 1.8, 0.28);
  t2.position.set(tilt.position.x - side * 1.4, 0.6, tilt.position.z + 3.2); g.add(t2);

  return {
    group: g,
    update(t, dt) {
      city.rotation.y += dt * 0.12;
      tilt.position.y = 2.6 + Math.sin(t * 0.7) * 0.05;
      truck.position.copy(route.getPointAt((t * 0.06) % 1));
      const s = 1 + 0.35 * Math.abs(Math.sin(t * 3));
      hot.forEach((i) => { mm.compose(V(binPos[i][0], 0.2 + (s - 1) * 0.05, binPos[i][1]), q, sc.set(s, s, s)); bins.setMatrixAt(i, mm); });
      bins.instanceMatrix.needsUpdate = true;
    },
  };
}

// ── 5 · Drowsiness detection: live EAR monitor ───────────────────────────────
function drowsy({ side, accent }) {
  const g = new THREE.Group();
  const screen = makeScreen('drowsy');
  const S = screenMesh(screen, 5.8, accent, 0.72);
  S.position.set(side * 0.4, 2.9, -2.6); S.rotation.y = -side * 0.3; g.add(S);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3050') }));
  beacon.position.set(side * 0.4, 5.3, -2.6); g.add(beacon);
  const bglow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#ff3050', transparent: true, opacity: 0, blending: ADD, depthWrite: false }));
  bglow.scale.set(2.2, 2.2, 1); bglow.position.copy(beacon.position); g.add(bglow);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 10), new THREE.MeshStandardMaterial({ color: 0x2a2024, metalness: 0.9, roughness: 0.3 }));
  stand.position.set(side * 1.0, 0.65 + 0.0, -2.7); stand.visible = false;
  const f = floorRing(accent, 2.2); f.position.set(side * 0.4, 0.03, -0.4); g.add(f);
  const t1 = sprite(makeLabel('EAR < THRESHOLD → ALERT', '#ffc2d3', 24, 460, 66, 'rgba(30,6,14,.82)'), 2.0, 0.29);
  t1.position.set(side * 0.4, 0.55, 1.4); g.add(t1);

  return {
    group: g, screens: [screen],
    update(t) {
      const T = t % 11, alarm = T > 7.4 && T < 8.9;
      const k = alarm ? 0.6 + 0.4 * Math.sin(t * 14) : 0.06;
      beacon.scale.setScalar(alarm ? 1.3 : 1); bglow.material.opacity = alarm ? 0.9 * (0.5 + 0.5 * Math.sin(t * 14)) : 0.08;
      beacon.material.color.setRGB(1 * (1 + k * 2), 0.16 * (1 + k), 0.3 * (1 + k));
    },
  };
}

// ── 6 · Fake website detection: holographic shield + live two-stage detector ─
function fakesite({ side, accent }) {
  const g = new THREE.Group();
  const screen = makeScreen('phish');
  const S = screenMesh(screen, 5.4, accent, 0.82);
  S.position.set(-side * 0.8, 3.0, -2.8); S.rotation.y = -side * 0.26; g.add(S);

  const sh = new THREE.Shape();
  sh.moveTo(0, 1.3); sh.bezierCurveTo(0.5, 1.15, 0.9, 1.05, 1.05, 1.0); sh.lineTo(1.05, 0.15);
  sh.bezierCurveTo(1.05, -0.55, 0.5, -1.0, 0, -1.35); sh.bezierCurveTo(-0.5, -1.0, -1.05, -0.55, -1.05, 0.15);
  sh.lineTo(-1.05, 1.0); sh.bezierCurveTo(-0.9, 1.05, -0.5, 1.15, 0, 1.3);
  const sgeo = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
  sgeo.translate(0, 0, -0.07);
  const shMat = holoMat(accent, 0.95);
  const shGroup = new THREE.Group(); shGroup.position.set(side * 2.2, 2.75, -1.0); shGroup.scale.setScalar(1.2); g.add(shGroup);
  shGroup.add(new THREE.Mesh(sgeo, shMat));
  const glyphMat = (col) => new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.2), transparent: true, opacity: 0, blending: ADD, depthWrite: false });
  const tube = (pts, rad = 0.075) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0.18)), false, 'catmullrom', 0.05), 24, rad, 8);
  const okMesh = new THREE.Mesh(tube([[-0.42, 0.0], [-0.1, -0.34], [0.46, 0.4]]), glyphMat('#52ffb8'));
  const noMesh = new THREE.Group();
  const noMat = glyphMat('#ff5a6e');
  noMesh.add(new THREE.Mesh(tube([[-0.38, -0.38], [0.38, 0.38]]), noMat), new THREE.Mesh(tube([[0.38, -0.38], [-0.38, 0.38]]), noMat));
  const glyph = new THREE.Group(); glyph.add(okMesh, noMesh); shGroup.add(glyph);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: accent, transparent: true, opacity: 0.4, blending: ADD, depthWrite: false }));
  halo.scale.set(6, 6, 1); halo.position.z = -0.5; shGroup.add(halo);

  // character n-grams orbiting the shield
  const grams = ['sec', 'ecu', 'cur', 'ure', 're-', 'e-a', '-ac'].map((s, i) => {
    const sp = sprite(makeLabel(s, '#d9ccff', 26, 120, 52, 'rgba(24,14,48,.8)'), 0.62, 0.27);
    sp.userData.a = (i / 7) * Math.PI * 2; shGroup.add(sp); return sp;
  });
  const fr = floorRing(accent, 1.7); fr.position.set(shGroup.position.x, 0.03, shGroup.position.z); g.add(fr);
  const lab = sprite(makeLabel('SVM → GRADIENT BOOSTING', '#d9ccff', 22, 440, 62, 'rgba(24,14,48,.82)'), 2.1, 0.3);
  lab.position.set(-side * 0.4, 0.55, 1.2); g.add(lab);
  const tgt = new THREE.Color(), violet = new THREE.Color(accent), red = new THREE.Color('#ff4d63'), green = new THREE.Color('#35e0a0');

  return {
    group: g, screens: [screen],
    update(t) {
      const st = phishState(t);
      tgt.copy(violet);
      if (st.verdict) tgt.copy(st.bad ? red : green);
      shMat.uniforms.uColor.value.lerp(tgt, 0.12); halo.material.color.lerp(tgt, 0.12);
      okMesh.material.opacity = st.verdict && !st.bad ? 0.95 : 0; noMesh.children.forEach((m) => { m.material.opacity = st.verdict && st.bad ? 0.95 : 0; });
      shGroup.rotation.y = -side * 0.65 + Math.sin(t * 0.5) * 0.3; shGroup.position.y = 2.75 + Math.sin(t * 0.9) * 0.07;
      const shake = st.verdict && st.bad ? Math.sin(t * 40) * 0.03 : 0; shGroup.position.x = side * 2.2 + shake;
      grams.forEach((s, i) => { const a = s.userData.a + t * 0.45; s.position.set(Math.cos(a) * 1.55, Math.sin(a * 1.3) * 0.7 + 0.1, Math.sin(a) * 1.55); s.material.opacity = 0.55 + 0.45 * Math.sin(a * 2); });
    },
  };
}

// ── 7 · CertiChain: certificate sealed by a ring of hash blocks ──────────────
function certichain({ side, accent }) {
  const g = new THREE.Group();
  const screen = makeScreen('cert');
  const cg = new THREE.Group(); cg.position.set(-side * 0.2, 3.15, -3.6); cg.rotation.y = -side * 0.24; g.add(cg);
  cg.add(screenMesh(screen, 4.3, accent, 0.95));

  // ring of linked blocks around the certificate (a tiny chain)
  const ring = new THREE.Group(); cg.add(ring);
  const NB = 10, RX = 3.25, RZ = 2.35, blocks = [], pts = [];
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.52, 0.52, 0.52));
  for (let k = 0; k < NB; k++) {
    const a = (k / NB) * Math.PI * 2, p = V(Math.cos(a) * RX, Math.sin(a) * RZ, Math.sin(a * 3) * 0.45); pts.push(p);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(0.7), transparent: true, opacity: 0.9 }));
    m.position.copy(p); m.rotation.set(0.4, 0.5, 0);
    m.add(new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(2.2) })));
    ring.add(m); blocks.push(m);
  }
  ring.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lineMat(accent, 0.55)));

  // padlock hologram
  const lock = new THREE.Group(); lock.position.set(side * 0.6, 1.2, 0.3); lock.scale.setScalar(0.85); g.add(lock);
  const lMat = holoMat(accent, 0.95);
  lock.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.88, 0.42), lMat));
  const sh = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.075, 10, 32, Math.PI), lMat); sh.position.y = 0.44; lock.add(sh);
  const lh = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: accent, transparent: true, opacity: 0.35, blending: ADD, depthWrite: false })); lh.scale.set(4.4, 4.4, 1); lh.position.z = -0.4; lock.add(lh);
  const fr = floorRing(accent, 1.3); fr.position.set(lock.position.x, 0.03, lock.position.z); g.add(fr);
  const lab = sprite(makeLabel('SHA-256 · RSA-PSS', '#bffcec', 24, 420, 64, 'rgba(4,28,22,.84)'), 1.9, 0.29);
  lab.position.set(lock.position.x, 0.45, lock.position.z + 0.9); g.add(lab);
  const tgt = new THREE.Color(), teal = new THREE.Color(accent), red = new THREE.Color('#ff4d63');

  return {
    group: g, screens: [screen],
    update(t, dt) {
      const st = certState(t);
      ring.rotation.z += dt * 0.22;
      blocks.forEach((b, k) => {
        const wave = Math.max(0, Math.sin(t * 2.2 - k * 0.7)), bad = st.tamper && st.verdict && k === 4;
        const c = bad ? red : teal; b.material.color.copy(c).multiplyScalar(0.45 + wave * 1.1);
        b.rotation.x += dt * 0.5 * (bad ? 3 : 0);
      });
      tgt.copy(st.tamper && st.verdict ? red : teal); lMat.uniforms.uColor.value.lerp(tgt, 0.12); lh.material.color.lerp(tgt, 0.12);
      lock.rotation.y = Math.sin(t * 0.6) * 0.5; lock.position.y = 1.2 + Math.sin(t * 0.9) * 0.06;
      sh.position.y = 0.44 + (st.tamper && st.verdict ? 0.2 : 0); sh.rotation.z = st.tamper && st.verdict ? 0.5 : 0;
    },
  };
}

// ── 8 · Academic knowledge platform (RAG): documents → vector space → cited answer ─
function rag({ side, accent }) {
  const g = new THREE.Group();
  const r = rng(77);
  // vector store: clustered embeddings
  const cloud = new THREE.Group(); cloud.position.set(side * 1.7, 4.4, -2.8); cloud.scale.setScalar(1.35); g.add(cloud);
  const NC = 6, NP = 640, centers = [], pos = new Float32Array(NP * 3), col = new Float32Array(NP * 3), size = new Float32Array(NP), P = [];
  for (let k = 0; k < NC; k++) { const u = r() * 2 - 1, th = r() * 6.283, s = Math.sqrt(1 - u * u); centers.push(V(s * Math.cos(th), u * 0.8, s * Math.sin(th)).multiplyScalar(1.5 + r() * 0.5)); }
  const palette = ['#6c8cff', '#9a7bff', '#4fd2ff', '#8fb2ff', '#c4a9ff', '#59e0d0'].map((c) => new THREE.Color(c));
  for (let i = 0; i < NP; i++) {
    const k = i % NC, c = centers[k];
    const p = V(c.x + (r() + r() + r() - 1.5) * 0.7, c.y + (r() + r() + r() - 1.5) * 0.7, c.z + (r() + r() + r() - 1.5) * 0.7);
    P.push(p); pos.set([p.x, p.y, p.z], i * 3);
    const cc = palette[k]; col.set([cc.r * 1.9, cc.g * 1.9, cc.b * 1.9], i * 3); size[i] = 0.12 + r() * 0.1;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); pg.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  cloud.add(new THREE.Points(pg, pointsMat()));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: glowTex(), color: accent, transparent: true, opacity: 0.14, blending: ADD, depthWrite: false })); halo.position.z = -1.5; cloud.add(halo);

  // query + top-K hits
  const K = 7;
  const qG = new THREE.BufferGeometry(); qG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); qG.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array([2.2, 2.2, 2.4]), 3)); qG.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array([0.5]), 1));
  const qPts = new THREE.Points(qG, pointsMat()); cloud.add(qPts);
  const hG = new THREE.BufferGeometry(); hG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(K * 3), 3));
  hG.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(K * 3).fill(0).map((_, i) => [2.4, 1.9, 0.9][i % 3]), 3)); hG.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(K).fill(0.34), 1));
  cloud.add(new THREE.Points(hG, pointsMat()));
  const lG = new THREE.BufferGeometry(); lG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(K * 6), 3));
  const lines = new THREE.LineSegments(lG, lineMat('#ffe2a0', 0.8)); cloud.add(lines);
  const qPos = V(0, 0, 0), qTo = V(0, 0, 0); let lastCycle = -1;
  const retarget = (cyc) => {
    const c = centers[(cyc * 5 + 2) % NC]; qTo.set(c.x + 0.2, c.y + 0.1, c.z + 0.2);
    const idx = P.map((p, i) => [p.distanceToSquared(qTo), i]).sort((a, b) => a[0] - b[0]).slice(0, K);
    idx.forEach(([, i], j) => hG.attributes.position.setXYZ(j, P[i].x, P[i].y, P[i].z));
    hG.attributes.position.needsUpdate = true;
  };

  // document stack (ingestion)
  const kinds = [['PDF', '#ff8a7a'], ['DOCX', '#7ab0ff'], ['TXT', '#cfd8ff'], ['PDF', '#ff8a7a']];
  const docs = kinds.map(([k, colr], i) => {
    const [C, c] = canvas(256, 340);
    rr(c, 4, 4, 248, 332, 14); c.fillStyle = '#10163a'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(140,165,255,.7)'; c.stroke();
    c.fillStyle = colr; rr(c, 20, 20, 74, 32, 8); c.fill(); txt(c, k, 57, 37, { size: 17, weight: 700, font: FONT.mono, color: '#0a1030', align: 'center', base: 'middle' });
    const rd = rng(20 + i); for (let L = 0; L < 11; L++) { c.fillStyle = 'rgba(190,205,255,.5)'; c.fillRect(24, 82 + L * 22, 150 + rd() * 80, 6); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.4), new THREE.MeshBasicMaterial({ map: tex(C), transparent: true, opacity: 0.96, side: THREE.DoubleSide }));
    m.position.set(-side * 2.1 + i * side * 0.22, 1.5 + i * 0.5, -1.0 - i * 0.28); m.rotation.y = side * 0.45; m.userData.b = m.position.y; g.add(m); return m;
  });
  // embeddings flowing from the documents into the cloud
  const NF = 36, fpos = new Float32Array(NF * 3), fcol = new Float32Array(NF * 3), fsz = new Float32Array(NF).fill(0.1);
  for (let i = 0; i < NF; i++) fcol.set([0.9, 1.1, 2.2], i * 3);
  const fG = new THREE.BufferGeometry(); fG.setAttribute('position', new THREE.BufferAttribute(fpos, 3)); fG.setAttribute('aColor', new THREE.BufferAttribute(fcol, 3)); fG.setAttribute('aSize', new THREE.BufferAttribute(fsz, 1));
  const flow = new THREE.Points(fG, pointsMat()); flow.frustumCulled = false; g.add(flow);
  const from = V(-side * 1.7, 2.6, -1.6), to = cloud.position.clone();
  const curve = new THREE.QuadraticBezierCurve3(from, V((from.x + to.x) / 2, 5.2, -2.8), to);

  // answer card
  const screen = makeScreen('rag');
  const S = screenMesh(screen, 2.7, accent, 0.9); S.position.set(side * 0.55, 1.75, -1.2); S.rotation.y = -side * 0.3; g.add(S);
  const fr = floorRing(accent, 2.1); fr.position.set(side * 0.7, 0.03, -2.4); g.add(fr);
  const lab = sprite(makeLabel('TOP-K → RERANK → CITED ANSWER', '#cfd9ff', 22, 520, 62, 'rgba(8,12,40,.84)'), 2.4, 0.29); lab.position.set(side * 0.45, 0.5, 0.5); g.add(lab);

  return {
    group: g, screens: [screen],
    update(t, dt) {
      cloud.rotation.y += dt * 0.1;
      const cyc = Math.floor(t / 5.5), ph = (t % 5.5) / 5.5;
      if (cyc !== lastCycle) { lastCycle = cyc; retarget(cyc); }
      qPos.lerp(qTo, 0.08);
      qG.attributes.position.setXYZ(0, qPos.x, qPos.y, qPos.z); qG.attributes.position.needsUpdate = true;
      const hp = hG.attributes.position;
      for (let j = 0; j < K; j++) lG.attributes.position.setXYZ(j * 2, qPos.x, qPos.y, qPos.z), lG.attributes.position.setXYZ(j * 2 + 1, hp.getX(j), hp.getY(j), hp.getZ(j));
      lG.attributes.position.needsUpdate = true; lines.material.opacity = 0.25 + 0.6 * Math.sin(ph * Math.PI);
      docs.forEach((d, i) => { d.position.y = d.userData.b + Math.sin(t * 0.8 + i * 1.2) * 0.07; });
      for (let i = 0; i < NF; i++) { const u = (t * 0.22 + i / NF) % 1, p = curve.getPoint(u); fpos.set([p.x, p.y + Math.sin(i * 3 + t * 2) * 0.05, p.z], i * 3); }
      fG.attributes.position.needsUpdate = true;
    },
  };
}

// ── 9 · AgriMart: market stall + live storefront ─────────────────────────────
function agrimart({ side, accent }) {
  const g = new THREE.Group();
  const screen = makeScreen('mart');
  const S = screenMesh(screen, 3.9, accent, 0.85);
  S.position.set(-side * 2.1, 2.9, -2.6); S.rotation.y = -side * 0.3; g.add(S);

  const st = new THREE.Group(); st.position.set(side * 1.2, 0, -3.9); g.add(st);
  const wood = new THREE.MeshStandardMaterial({ color: 0x3b2410, roughness: 0.75, metalness: 0.1, emissive: new THREE.Color('#150a03'), emissiveIntensity: 1 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 1.3), wood); counter.position.y = 0.475; st.add(counter);
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.08, 1.4), new THREE.MeshStandardMaterial({ color: 0xc8993f, metalness: 0.9, roughness: 0.35, emissive: new THREE.Color('#3a2406'), emissiveIntensity: 0.6 })); top.position.y = 0.97; st.add(top);
  [[-1.55, -0.6], [1.55, -0.6], [-1.55, 0.6], [1.55, 0.6]].forEach(([x, z]) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.5, 10), wood); p.position.set(x, 1.75, z); st.add(p); });
  // striped awning
  const [AC, ac] = canvas(512, 128);
  for (let k = 0; k < 10; k++) { ac.fillStyle = k % 2 ? '#a9bb7a' : '#4f7a0e'; ac.fillRect(k * 51.2, 0, 52, 128); }
  const aw = new THREE.PlaneGeometry(3.7, 1.7, 24, 1);
  const ap = aw.attributes.position; for (let i = 0; i < ap.count; i++) ap.setZ(i, -Math.pow(ap.getX(i) / 1.85, 2) * 0.12 + ap.getY(i) * 0.0);
  const awnTex = tex(AC);
  const awning = new THREE.Mesh(aw, new THREE.MeshStandardMaterial({ map: awnTex, side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveMap: awnTex, emissiveIntensity: 0.05 }));
  awning.position.set(0, 3.55, 0); awning.rotation.x = -0.42; st.add(awning);
  const sign = sprite(makeLabel('AGRIMART', '#e8ffb0', 34, 380, 80, 'rgba(18,28,6,.9)'), 1.9, 0.4); sign.position.set(0, 2.85, 0.95); st.add(sign);
  // produce in crates
  const crateGeo = new THREE.BoxGeometry(0.95, 0.3, 0.8);
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.8 });
  const fruit = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 12, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, emissive: new THREE.Color('#150a02'), emissiveIntensity: 1 }), 66);
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), rf = rng(13);
  const cols = ['#e5483a', '#ff9a2e', '#7ed957'].map((c) => new THREE.Color(c));
  let n = 0;
  [-1.0, 0, 1.0].forEach((x, ci) => {
    const crate = new THREE.Mesh(crateGeo, crateMat); crate.position.set(x, 1.16, 0); st.add(crate);
    for (let i = 0; i < 22; i++) {
      mm.compose(V(x + (rf() - 0.5) * 0.78, 1.38 + rf() * 0.1, (rf() - 0.5) * 0.62), q, sc); fruit.setMatrixAt(n, mm);
      fruit.setColorAt(n, cols[ci].clone().multiplyScalar(0.8 + rf() * 0.5)); n++;
    }
  });
  st.add(fruit);
  const lamps = [-1.4, 1.4].map((x) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#ffd27a', transparent: true, opacity: 0.7, blending: ADD, depthWrite: false })); s.scale.set(1.7, 1.7, 1); s.position.set(x, 2.6, 0.7); st.add(s); return s; });

  // floating cart hologram (wireframe) above the stall
  const cart = new THREE.Group(); cart.position.set(side * 1.2, 5.0, -3.9); g.add(cart);
  const cm = lineMat(accent, 0.95);
  const seg = (pts) => cart.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(([x, y, z = 0]) => V(x, y, z))), cm));
  seg([[-0.9, 0.5], [0.9, 0.5], [0.7, -0.3], [-0.7, -0.3], [-0.9, 0.5]]);
  [-0.45, -0.15, 0.15, 0.45].forEach((x) => seg([[x, 0.5], [x * 0.8, -0.3]])); seg([[-0.85, 0.1], [0.85, 0.1]]);
  seg([[-0.9, 0.5], [-1.15, 0.95], [-1.5, 0.95]]);
  [-0.45, 0.45].forEach((x) => { const pts = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * 6.283; pts.push([x + Math.cos(a) * 0.13, -0.55 + Math.sin(a) * 0.13]); } seg(pts); });
  const chalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: accent, transparent: true, opacity: 0.3, blending: ADD, depthWrite: false })); chalo.scale.set(4.6, 4.6, 1); cart.add(chalo);
  // produce tumbling into the cart
  const drop = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 5);
  cols.concat(cols).slice(0, 5).forEach((c, i) => drop.setColorAt(i, c.clone().multiplyScalar(1.6)));
  g.add(drop);
  const fr = floorRing(accent, 2.6); fr.position.set(side * 1.2, 0.03, -3.9); g.add(fr);

  return {
    group: g, screens: [screen],
    update(t) {
      cart.rotation.y = Math.sin(t * 0.5) * 0.7; cart.position.y = 5.0 + Math.sin(t * 0.9) * 0.1;
      lamps.forEach((s, i) => { s.material.opacity = 0.55 + 0.2 * Math.sin(t * 3 + i * 2); });
      for (let i = 0; i < 5; i++) {
        const u = ((t * 0.28 + i / 5) % 1), x0 = (i - 2) * 0.5 + side * 1.2, y = lerp(1.6, 5.0, u) + Math.sin(u * Math.PI) * 0.7;
        mm.compose(V(lerp(x0, side * 1.2, u * u), y, -3.9), q, sc.set(1 - u * 0.5, 1 - u * 0.5, 1 - u * 0.5)); drop.setMatrixAt(i, mm);
      }
      drop.instanceMatrix.needsUpdate = true;
    },
  };
}

// ── 6 · Credentials: vault wheel + floating certificate plaques ──────────────
function plaques({ side, accent, creds }) {
  const g = new THREE.Group();
  const gold = new THREE.Color('#e9bd6b');
  const wheel = new THREE.Group(); wheel.position.set(side * 0.6, 3.1, -4.2); g.add(wheel);
  const gm = (o = 1) => new THREE.MeshBasicMaterial({ color: gold.clone().multiplyScalar(1.4), transparent: true, opacity: o, blending: ADD, depthWrite: false });
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.05, 8, 200), gm(0.9)));
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.02, 8, 200), gm(0.5)));
  const inner = new THREE.Group(); wheel.add(inner);
  inner.add(new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.06, 8, 120), gm(0.9)));
  for (let k = 0; k < 8; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.02), gm(0.6)); sp.rotation.z = (k * Math.PI) / 8; inner.add(sp); }
  const ticks = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([...Array(72)].flatMap((_, i) => { const a = (i / 72) * Math.PI * 2, r0 = 3.05, r1 = i % 6 ? 3.18 : 3.3; return [V(Math.cos(a) * r0, Math.sin(a) * r0, 0), V(Math.cos(a) * r1, Math.sin(a) * r1, 0)]; })),
    lineMat('#e9bd6b', 0.7));
  wheel.add(ticks);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.MeshBasicMaterial({ map: glowTex(), color: '#c8903a', transparent: true, opacity: 0.18, blending: ADD, depthWrite: false }));
  halo.position.z = -0.4; wheel.add(halo);

  // seven plaques in three loose tiers (reading order = certificate order); extra certificates reuse the last slot offset
  const slots = [[-2.3, 3.35, -1.0], [-0.2, 3.45, -1.4], [1.8, 3.3, -1.0], [-1.7, 4.8, -1.9], [0.95, 4.85, -2.3], [-1.1, 1.95, 0.2], [1.0, 2.05, 0.0]];
  const items = creds.map((c, i) => {
    const grp = new THREE.Group();
    const [x, y, z] = slots[i] || [((i % 4) - 1.5) * 2.2, 2.0 + (i % 3) * 1.4, -1.0];
    grp.position.set(x * side, y, z); grp.userData.base = y; grp.scale.setScalar(0.82);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.36, 1.66, 0.07), new THREE.MeshStandardMaterial({ color: 0xc8993f, metalness: 1, roughness: 0.28, emissive: new THREE.Color('#4a3008'), emissiveIntensity: 0.25 }));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 1.54), new THREE.MeshBasicMaterial({ map: makePlaque(c.title, c.issuer, '#e9bd6b', i + 1) }));
    plate.position.z = 0.04;
    grp.add(frame, plate);
    grp.rotation.y = -side * 0.28; g.add(grp);
    return { grp, i };
  });
  const f = floorRing('#e9bd6b', 2.0); f.position.set(0, 0.03, -0.4); g.add(f);

  return {
    group: g,
    update(t, dt) {
      wheel.rotation.z -= dt * 0.04; inner.rotation.z += dt * 0.12;
      items.forEach(({ grp, i }) => { grp.position.y = grp.userData.base + Math.sin(t * 0.8 + i * 1.3) * 0.08; grp.rotation.y = -side * 0.28 + Math.sin(t * 0.5 + i) * 0.05; });
    },
  };
}

// ── 7 · Finale: portrait shrine ──────────────────────────────────────────────
function portrait({ side, accent, photo }) {
  const g = new THREE.Group();
  const z = -9.2;
  // carved arch behind the frame
  const [AC, a] = canvas(512, 640);
  a.fillStyle = '#000'; a.fillRect(0, 0, 512, 640);
  const grad = a.createRadialGradient(256, 330, 40, 256, 330, 330);
  grad.addColorStop(0, 'rgba(255,200,110,.95)'); grad.addColorStop(1, 'rgba(255,140,40,.35)');
  const arch = new Path2D(); arch.moveTo(40, 640); arch.lineTo(40, 250); arch.bezierCurveTo(40, 120, 230, 90, 256, 12); arch.bezierCurveTo(282, 90, 472, 120, 472, 250); arch.lineTo(472, 640); arch.closePath();
  a.fillStyle = grad; a.fill(arch);
  a.save(); a.clip(arch); a.strokeStyle = 'rgba(0,0,0,.9)'; a.lineWidth = 9;
  for (let i = -14; i < 22; i++) { a.beginPath(); a.moveTo(i * 36, 0); a.lineTo(i * 36 + 640, 640); a.stroke(); a.beginPath(); a.moveTo(i * 36 + 640, 0); a.lineTo(i * 36, 640); a.stroke(); }
  a.restore(); a.lineWidth = 10; a.strokeStyle = '#e9bd6b'; a.stroke(arch);
  const archMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 10.5), new THREE.MeshBasicMaterial({ map: tex(AC), transparent: true, blending: ADD, depthWrite: false }));
  archMesh.position.set(0, 4.5, z - 0.3); g.add(archMesh);

  // framed photograph
  const frameG = new THREE.Group(); frameG.position.set(0, 3.7, z + 0.4); g.add(frameG);
  const pw = 3.5, ph = 4.667;
  frameG.add(new THREE.Mesh(new THREE.BoxGeometry(pw + 0.5, ph + 0.5, 0.16), new THREE.MeshStandardMaterial({ color: 0xc8993f, metalness: 1, roughness: 0.25, emissive: new THREE.Color('#4a3008'), emissiveIntensity: 1 })));
  frameG.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(pw + 0.16, ph + 0.16, 0.18), new THREE.MeshBasicMaterial({ color: 0x0a0604 }))));
  const pm = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: photo }, uTime: U.time, uReveal: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D uMap; uniform float uTime; uniform float uReveal; varying vec2 vUv;
      void main(){
        float edge=uReveal*1.15-(1.-vUv.y)*1.0;
        float shift=(1.-smoothstep(0.,.2,edge))*.02;
        vec3 c=vec3(texture2D(uMap,vUv+vec2(shift,0.)).r,texture2D(uMap,vUv).g,texture2D(uMap,vUv-vec2(shift,0.)).b);
        float scan=.97+.03*sin(vUv.y*620.+uTime*2.);
        float vig=1.-.4*pow(length(vUv-.5)*1.25,2.5);
        float beam=exp(-pow((vUv.y-fract(uTime*.1))*30.,2.))*.12;
        c=c*scan*vig*1.05+vec3(1.,.75,.4)*beam;
        float vis=smoothstep(0.,.04,edge);
        gl_FragColor=vec4(c*vis+vec3(1.,.7,.3)*exp(-pow(edge*30.,2.))*.8*step(0.001,uReveal)*(1.-step(1.2,uReveal)),1.); }`,
  });
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), pm); pic.position.z = 0.1; frameG.add(pic);
  const cap = sprite(makeLabel('DILEEP K N  ·  AI & ML ENGINEER', '#ffe3b0', 26, 620, 70, 'rgba(26,14,4,.85)'), 3.4, 0.38);
  cap.position.set(0, -ph / 2 - 0.62, 0.15); frameG.add(cap);

  // rangoli medallion on the floor + side beams
  const rg = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.MeshBasicMaterial({ map: makeRangoli('#ffb454'), transparent: true, blending: ADD, depthWrite: false, opacity: 0.9 }));
  rg.rotation.x = -Math.PI / 2; rg.position.set(0, 0.035, -4.6); g.add(rg);
  const lamps = [-3.2, 3.2].map((x) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb454').multiplyScalar(3) }));
    l.position.set(x, 0.9, z + 1.6); g.add(l);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#ff9a3c', transparent: true, opacity: 0.6, blending: ADD, depthWrite: false })); s.scale.set(2.2, 2.2, 1); s.position.copy(l.position); g.add(s);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.8, 10), new THREE.MeshStandardMaterial({ color: 0xc8993f, metalness: 1, roughness: 0.3 })); pole.position.set(x, 0.4, z + 1.6); g.add(pole);
    return s;
  });

  return {
    group: g,
    update(t, dt, vis, env) {
      pm.uniforms.uReveal.value = clamp((vis - 0.15) / 0.8) * 1.3;
      const px = env?.pointer?.x || 0, py = env?.pointer?.y || 0;
      frameG.rotation.y = lerp(frameG.rotation.y, px * 0.07, 0.06);
      frameG.rotation.x = lerp(frameG.rotation.x, -py * 0.04, 0.06);
      frameG.position.y = 3.7 + Math.sin(t * 0.7) * 0.04;
      rg.rotation.z += dt * 0.03;
      lamps.forEach((s, i) => { s.material.opacity = 0.5 + 0.15 * Math.sin(t * 3 + i * 2); });
    },
  };
}

export const FACTORIES = { neural, triton, adventureworks, rail, waste, drowsy, fakesite, certichain, rag, agrimart, plaques, portrait };
