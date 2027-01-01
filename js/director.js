// The "cinematographer": turns a scroll position into a camera move, door swings, lighting and prop activity.
import * as THREE from 'three';
import { STEP, H, DW, chamberZ, doorZ, sideOf } from './layout.js';
import { clamp, lerp, smoothstep, smootherstep, damp } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Director {
  constructor({ camera, world, stops, audio }) {
    this.camera = camera; this.world = world; this.stops = stops; this.audio = audio;
    this.n = stops.length;
    this.u = 0;            // scroll target (0 … n-1)
    this.us = 0;           // smoothed
    this.pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    this.intro = 0;        // 0 → 1 opening dolly
    this.active = 0;
    this.vis = new Array(this.n).fill(0);
    this.aspect = 1.6;
    this.look = V(0, 1.8, -10);
    this.viewShift = { x: 0, y: 0 };
    this.poses = stops.map((s, i) => this.pose(i));
    this.doorState = world.doors.map((d) => ({ d, was: 0 }));
    this.onActive = null;
  }

  pose(i) {
    const s = sideOf(i), zc = chamberZ(i), last = i === this.n - 1, tall = this.aspect < 1;
    if (last) return { pos: V(-s * 0.2 + 0.4, 1.78, zc - 5.2), look: V(s * (tall ? 3.0 : 1.0), 3.1, zc - 17) };
    return { pos: V(-s * 1.2, 1.72, zc), look: V(s * (tall ? 2.3 : 0.6), 1.95, zc - 10) };
  }

  /** where along segment [i, i+1] (0..1) the camera crosses door i+1 */
  crossing(seg) {
    const a = this.poses[seg].pos.z, b = this.poses[seg + 1].pos.z;
    return clamp((a - doorZ(seg + 1)) / (a - b), 0.3, 0.7);
  }

  setAspect(a) {
    const was = this.aspect < 1;
    this.aspect = a;
    if (was !== a < 1) this.poses = this.stops.map((s, i) => this.pose(i));
  }

  update(dt, t, introOn = true) {
    const { camera, world } = this;
    if (introOn && this.intro < 1) this.intro = Math.min(1, this.intro + dt / 3.6);
    this.us = damp(this.us, this.u, 5.5, dt);
    if (Math.abs(this.us - this.u) < 1e-4) this.us = this.u;
    const us = this.us;

    // pointer smoothing for parallax
    const p = this.pointer;
    p.sx = damp(p.sx, p.x, 3, dt); p.sy = damp(p.sy, p.y, 3, dt);

    // segment + dwell remap
    const seg = clamp(Math.floor(us), 0, this.n - 2);
    const f = this.n > 1 ? clamp(us - seg, 0, 1) : 0;
    const g = smootherstep(0.16, 0.84, f);
    const A = this.poses[seg], B = this.poses[Math.min(seg + 1, this.n - 1)];
    const gx = this.crossing(Math.min(seg, this.n - 2));

    const pos = A.pos.clone().lerp(B.pos, g);
    const look = A.look.clone().lerp(B.look, g);
    const bump = Math.exp(-Math.pow((g - gx) / 0.17, 2));
    pos.x *= 1 - bump * 0.92;
    const travel = Math.sin(Math.PI * g);
    // look down the hall while crossing a door
    const fwd = V(pos.x * 0.3, 1.95, pos.z - 12);
    look.lerp(fwd, Math.pow(travel, 1.6) * 0.8);

    // opening dolly (intro): start further back & higher, settle in
    const ie = 1 - Math.pow(1 - this.intro, 3);
    pos.z += (1 - ie) * 15; pos.y += (1 - ie) * 0.9;

    // handheld breathing
    pos.x += Math.sin(t * 0.7) * 0.035; pos.y += Math.sin(t * 0.93) * 0.022 + Math.sin(t * 5.4) * 0.016 * travel;
    // pointer parallax
    pos.x += p.sx * 0.35; pos.y += p.sy * 0.12;
    look.x += p.sx * 1.4; look.y -= p.sy * 0.7;

    camera.position.copy(pos);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.5) * 0.004 + (seg % 2 ? -1 : 1) * travel * 0.012 - p.sx * 0.01);

    // lens: wider on narrow screens, pushes out while passing doors
    const a = this.aspect;
    const base = a >= 1.5 ? 50 : lerp(76, 50, clamp((a - 0.5) / 1.0));
    camera.fov = base + bump * 7 + (1 - ie) * 6;
    camera.updateProjectionMatrix();

    // visibility per stop
    let best = 0, bv = -1;
    for (let i = 0; i < this.n; i++) {
      const d = Math.abs(us - i);
      const v = 1 - smoothstep(0.1, 0.32, d);
      this.vis[i] = v;
      if (v > bv) { bv = v; best = i; }
    }
    if (best !== this.active && bv > 0.5) { this.active = best; this.onActive && this.onActive(best); }

    // doors: target by crossing fraction of their own segment, with a springy swing
    this.doorState.forEach((s) => {
      const d = s.d, sg = d.j - 1;
      const gj = us <= sg ? 0 : us >= sg + 1 ? 1 : smootherstep(0.16, 0.84, us - sg);
      const cx = this.crossing(sg);
      d.target = smoothstep(cx - 0.5, cx - 0.22, gj);   // early enough for the rover
      d.vel += (d.target - d.open) * 62 * dt;
      d.vel *= Math.exp(-8.5 * dt);
      d.open = clamp(d.open + d.vel * dt, 0, 1.04);
      d.set(d.open, smoothstep(2.5, 11, Math.abs(camera.position.z - doorZ(d.j))));
      if (s.was < 0.12 && d.open >= 0.12 && d.vel > 0) this.audio && this.audio.doorOpen();
      if (s.was > 0.06 && d.open <= 0.06 && d.vel < 0) this.audio && this.audio.doorClose();
      s.was = d.open;
    });

    // lights: camera torch + two pooled accent lights on the nearest chambers
    world.camLight.position.set(camera.position.x + 0.4, camera.position.y + 1.4, camera.position.z + 1.0);
    const order = this.stops.map((s, i) => [Math.abs(us - i), i]).sort((a, b) => a[0] - b[0]);
    world.pool.forEach((L, k) => {
      const [d, i] = order[k] || [9, 0];
      const c = world.chambers[i];
      L.color.set(c.stop.accent);
      L.position.set(c.side * 2.0, H - 1.6, c.zc - 4);
      L.intensity = lerp(L.intensity, 85 * (1 - smoothstep(0.6, 1.5, d)) * (k ? 0.6 : 1), 0.12);
    });

    // props: only simulate chambers near the camera
    const env = { pointer: { x: p.sx, y: p.sy } };
    world.chambers.forEach((c, i) => {
      const d = Math.abs(us - i), near = d < 1.25;
      c.anchor.visible = near;
      if (near && c.prop) {
        c.prop.update(t, dt, this.vis[i], env);
        if (c.prop.screens && d < 0.7) c.prop.screens.forEach((s) => s.update(t));
      }
    });
    world.update(t, dt, camera.position);
    camera.updateMatrixWorld();
    world.rover.update(dt, t, camera, us);
  }
}
