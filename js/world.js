// Builds the corridor: shell, carved walls, reflective floor, doors, dust, light shafts, and every chamber's hero prop.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STEP, W, H, DW, DH, HALF, chamberZ, doorZ, sideOf } from './layout.js';
import { rng, clamp, lerp, smoothstep } from './util.js';
import { U } from './shared.js';
import * as Art from './art.js';
import { FACTORIES, pointsMat } from './props.js';
import { buildRover } from './rover.js';
import { PROFILE, CREDENTIALS } from './content.js';

const ADD = THREE.AdditiveBlending;
const LEN_Z0 = HALF;

export function buildWorld(renderer, stops, { reflector = true } = {}) {
  const LENGTH = STEP * stops.length;       // one chamber per stop
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070402);
  scene.fog = new THREE.FogExp2(0x0a0503, 0.019);

  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;

  // lights ---------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xffd7a0, 0x1c0e05, 0.55); scene.add(hemi);
  const camLight = new THREE.PointLight(0xffc88a, 26, 30, 1.4); scene.add(camLight);
  const pool = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 40, 1.4); scene.add(l); return l; });

  const mid = LEN_Z0 - LENGTH / 2;          // z centre of corridor
  const frontZ = LEN_Z0, backZ = LEN_Z0 - LENGTH;

  // floor ---------------------------------------------------------------
  const floorBase = new THREE.Mesh(new THREE.PlaneGeometry(W, LENGTH), new THREE.MeshStandardMaterial({ color: 0x0c0705, roughness: 0.4, metalness: 0.4 }));
  floorBase.rotation.x = -Math.PI / 2; floorBase.position.set(0, -0.004, mid); scene.add(floorBase);

  const dpr = Math.min(renderer.getPixelRatio(), 1.5);
  const rW = Math.min(1024, Math.round(innerWidth * dpr * 0.5)), rH = Math.min(1024, Math.round(innerHeight * dpr * 0.5));
  const mirror = new Reflector(new THREE.PlaneGeometry(W, LENGTH), { textureWidth: rW, textureHeight: rH, color: 0x8a8a8a, clipBias: 0.003 });
  mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, 0, mid); mirror.visible = reflector; scene.add(mirror);

  const floorTex = Art.makeFloor(); floorTex.repeat.set(W / 3.5, LENGTH / 3.5);
  const tint = new THREE.Mesh(new THREE.PlaneGeometry(W, LENGTH), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
  tint.rotation.x = -Math.PI / 2; tint.position.set(0, 0.006, mid); scene.add(tint);

  const runTex = Art.makeRunner(); runTex.repeat.set(1, LENGTH / 6);
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(2.6, LENGTH), new THREE.MeshBasicMaterial({ map: runTex, transparent: true, depthWrite: false }));
  runner.rotation.x = -Math.PI / 2; runner.position.set(0, 0.01, mid); scene.add(runner);

  // walls ---------------------------------------------------------------
  const bay = Art.makeWallBay();
  bay.map.repeat.set(LENGTH / 9, 1); bay.emissiveMap.repeat.set(LENGTH / 9, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: bay.map, emissiveMap: bay.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.15, roughness: 0.75, metalness: 0.1, side: THREE.FrontSide });
  [-1, 1].forEach((s) => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(LENGTH, H), wallMat);
    w.rotation.y = -s * Math.PI / 2; w.position.set(s * (W / 2), H / 2, mid); scene.add(w);
  });

  // ceiling, beams, light strips ----------------------------------------
  const ct = Art.makeCeiling(); ct.repeat.set(W / 3, LENGTH / 3);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, LENGTH), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.8, metalness: 0.1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, mid); scene.add(ceil);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x2b1609, roughness: 0.65, metalness: 0.15 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc8993f, roughness: 0.28, metalness: 1, emissive: new THREE.Color('#3a2406'), emissiveIntensity: 0.8 });
  const beamCount = Math.round(LENGTH / 4.5);
  const beams = new THREE.InstancedMesh(new THREE.BoxGeometry(W, 0.32, 0.36), woodMat, beamCount);
  const pil = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, H, 0.62), woodMat, 2 * (LENGTH / 9 + 1));
  const cap = new THREE.InstancedMesh(new THREE.BoxGeometry(0.86, 0.22, 0.86), goldMat, 4 * (LENGTH / 9 + 1));
  const m4 = new THREE.Matrix4(); let pi = 0, ci = 0;
  for (let i = 0; i < beamCount; i++) { m4.makeTranslation(0, H - 0.16, frontZ - 2.25 - i * 4.5); beams.setMatrixAt(i, m4); }
  for (let k = 0; k <= LENGTH / 9; k++) {
    const z = frontZ - k * 9;
    [-1, 1].forEach((s) => {
      m4.makeTranslation(s * (W / 2 - 0.3), H / 2, z); pil.setMatrixAt(pi++, m4);
      m4.makeTranslation(s * (W / 2 - 0.3), 0.11, z); cap.setMatrixAt(ci++, m4);
      m4.makeTranslation(s * (W / 2 - 0.3), H - 0.11, z); cap.setMatrixAt(ci++, m4);
    });
  }
  pil.count = pi; cap.count = ci;
  scene.add(beams, pil, cap);

  // doors ---------------------------------------------------------------
  const bulk = Art.makeBulkhead();
  const bulkMat = (w, h) => {
    const mp = bulk.map.clone(), em = bulk.emissiveMap.clone();
    [mp, em].forEach((t) => { t.repeat.set(w / 3.2, h / 3.2); t.needsUpdate = true; });
    return new THREE.MeshStandardMaterial({ map: mp, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.7, metalness: 0.1 });
  };
  const glowTex = Art.makeGlow();
  const doors = [];

  function makeDoor(j, stop) {
    const accent = stop.accent;
    const g = new THREE.Group(); g.position.z = doorZ(j);
    const bw = (W - DW) / 2, D = 0.9;
    const L = new THREE.Mesh(new THREE.BoxGeometry(bw, H, D), bulkMat(bw, H)); L.position.set(-(DW / 2 + bw / 2), H / 2, 0);
    const R = L.clone(); R.position.x *= -1;
    const T = new THREE.Mesh(new THREE.BoxGeometry(DW, H - DH, D), bulkMat(DW, H - DH)); T.position.set(0, DH + (H - DH) / 2, 0);
    g.add(L, R, T);

    const trimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(1.7) });
    const tb = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), trimMat); m.position.set(x, y, D / 2 + 0.02); g.add(m); };
    tb(0.12, DH, -DW / 2 - 0.06, DH / 2); tb(0.12, DH, DW / 2 + 0.06, DH / 2); tb(DW + 0.24, 0.12, 0, DH + 0.06);
    const jamb = new THREE.MeshStandardMaterial({ color: 0x120a05, roughness: 0.8 });
    [[-DW / 2, 0], [DW / 2, 0]].forEach(([x]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, DH, D), jamb); m.position.set(x, DH / 2, 0); g.add(m); });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(DW, 0.1, D), jamb); lintel.position.set(0, DH - 0.05, 0); g.add(lintel);

    const leafTex = Art.makeDoorLeaf(accent);
    const faceMat = new THREE.MeshStandardMaterial({ map: leafTex.map, emissiveMap: leafTex.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.5, roughness: 0.55, metalness: 0.25 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x1a0d06, roughness: 0.8 });
    const lw = DW / 2 - 0.02, lh = DH - 0.05;
    const mkLeaf = (s) => {
      const pivot = new THREE.Group(); pivot.position.set(s * (DW / 2 - 0.01), lh / 2 + 0.01, -0.05);
      const m = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, 0.16), [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, faceMat]);
      m.position.x = -s * lw / 2; pivot.add(m);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 10), goldMat); handle.position.set(-s * (lw - 0.25), -0.2, 0.14); pivot.add(handle);
      g.add(pivot); return pivot;
    };
    const leafL = mkLeaf(-1), leafR = mkLeaf(1);

    const seam = new THREE.Mesh(new THREE.PlaneGeometry(0.07, DH - 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(2.5), transparent: true }));
    seam.position.set(0, DH / 2, 0.06); g.add(seam);

    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: accent, transparent: true, opacity: 0, blending: ADD, depthWrite: false, fog: false }));
    flare.position.set(0, DH * 0.5, -1.2); flare.scale.set(1, 1, 1); g.add(flare);
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(DW * 1.2, 7), new THREE.MeshBasicMaterial({ map: glowTex, color: accent, transparent: true, opacity: 0, blending: ADD, depthWrite: false }));
    spill.rotation.x = -Math.PI / 2; spill.position.set(0, 0.03, -3.4); g.add(spill);

    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.99), new THREE.MeshBasicMaterial({ map: Art.makeSign(`DOOR 0${j}`, stop.door || '', accent), transparent: true }));
    sign.position.set(0, DH + (H - DH) / 2 - 0.05, D / 2 + 0.03); g.add(sign);

    scene.add(g);
    const door = {
      j, group: g, open: 0, target: 0, vel: 0, accent,
      set(o, fade = 1) {
        const a = o * 1.85;
        leafL.rotation.y = a; leafR.rotation.y = -a;
        flare.material.opacity = Math.pow(o, 1.2) * 0.85 * fade;
        const s = 5 + o * 11; flare.scale.set(s, s * 1.1, 1);
        spill.material.opacity = o * 0.5 * fade;
        seam.material.opacity = 1 - clamp(o * 3);
      },
    };
    door.set(0);
    doors.push(door);
    return door;
  }

  // solid end walls (entrance + final wall)
  const solid = (z, flip) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), bulkMat(W, H));
    m.position.set(0, H / 2, z); if (flip) m.rotation.y = Math.PI; scene.add(m);
  };
  solid(frontZ + 0.05, true); solid(backZ - 0.05, false);

  // chambers --------------------------------------------------------------
  const chambers = [];
  const strips = [];
  const beamTex = Art.makeBeam();
  const rr = rng(99);
  const photoTex = new THREE.TextureLoader().load(PROFILE.photo, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Art.ART.aniso; });
  photoTex.colorSpace = THREE.SRGBColorSpace;

  stops.forEach((stop, i) => {
    const zc = chamberZ(i), side = sideOf(i), accent = stop.accent;
    if (i > 0) makeDoor(i, stop);

    // ceiling strips + guide lines tinted by the chamber's accent
    const warm = Art.mix('#ffb86a', accent, 0.4);
    [-2.7, 2.7].forEach((x) => {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.28, STEP - 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(warm).multiplyScalar(2.1) }));
      s.rotation.x = Math.PI / 2; s.position.set(x, H - 0.02, zc); scene.add(s); strips.push(s);
    });
    [-1.4, 1.4].forEach((x) => {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.05, STEP - 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(1.6), transparent: true, opacity: 0.85 }));
      s.rotation.x = -Math.PI / 2; s.position.set(x, 0.014, zc); scene.add(s);
    });

    // light shafts through the jali windows
    for (let k = 0; k < 4; k++) {
      const s = k % 2 ? 1 : -1;
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 8.2), new THREE.MeshBasicMaterial({ map: beamTex, color: Art.mix('#ffb86a', accent, 0.3), transparent: true, opacity: 0.11, blending: ADD, depthWrite: false, side: THREE.DoubleSide }));
      b.position.set(s * (W / 2 - 1.6), H / 2 - 0.4, zc - 12 + k * 7.5 + rr() * 2);
      b.rotation.z = -s * 0.5; b.userData.ph = rr() * 6; scene.add(b); strips.push(b);
    }

    // hero prop
    const anchor = new THREE.Group(); anchor.position.set(side * 3.6, 0, zc - 8); scene.add(anchor);
    let prop = null;
    const make = FACTORIES[stop.scene];
    if (make) {
      prop = make({ side, accent, stop, creds: CREDENTIALS.certs, photo: photoTex });
      anchor.add(prop.group);
    }
    chambers.push({ index: i, stop, zc, side, anchor, prop });
  });

  // floating dust ------------------------------------------------------
  const DN = 160 * stops.length, dpos = new Float32Array(DN * 3), dcol = new Float32Array(DN * 3), dsz = new Float32Array(DN), dvel = new Float32Array(DN);
  for (let i = 0; i < DN; i++) {
    dpos.set([(rr() - 0.5) * (W - 1), rr() * H, frontZ - rr() * LENGTH], i * 3);
    const c = new THREE.Color('#ffc27a').multiplyScalar(0.6 + rr() * 0.8);
    dcol.set([c.r, c.g, c.b], i * 3); dsz[i] = 0.018 + rr() * 0.035; dvel[i] = 0.02 + rr() * 0.06;
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  dg.setAttribute('aColor', new THREE.BufferAttribute(dcol, 3));
  dg.setAttribute('aSize', new THREE.BufferAttribute(dsz, 1));
  const dust = new THREE.Points(dg, pointsMat()); dust.frustumCulled = false; scene.add(dust);

  const rover = buildRover(scene, stops.length);

  return {
    rover,
    scene, chambers, doors, pool, camLight, hemi, mirror, floorBase,
    setReflector(on) { mirror.visible = on; },
    resizeMirror(w, h) { mirror.getRenderTarget().setSize(Math.min(1024, w), Math.min(1024, h)); },
    update(t, dt, camPos) {
      const a = dg.attributes.position.array;
      for (let i = 0; i < DN; i++) {
        a[i * 3 + 1] += dvel[i] * dt; a[i * 3] += Math.sin(t * 0.3 + i) * 0.002;
        if (a[i * 3 + 1] > H) a[i * 3 + 1] = 0;
      }
      dg.attributes.position.needsUpdate = true;
      strips.forEach((s) => { if (s.userData.ph !== undefined) s.material.opacity = 0.09 + 0.04 * Math.sin(t * 0.6 + s.userData.ph); });
    },
  };
}
