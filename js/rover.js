// The actor: the inspection rover from the live portfolio. It rides a rail line down the corridor,
// a little ahead of the camera, spins its sensor, and pulls up beside each project.
import * as THREE from 'three';
import { STEP, HALF, chamberZ, sideOf } from './layout.js';
import { clamp, lerp, damp, smootherstep } from './util.js';

const SCALE = 0.46;

export function buildRover(scene, count) {
  let amp = 0.3;          // how far the track swings towards the side that has no text panel
  let ahead = 6.8;        // distance in front of the camera

  /** x of the rail line at depth z */
  const trackX = (z) => {
    const u = clamp((-z - ahead) / STEP, 0, count - 1);
    const i = Math.min(Math.floor(u), count - 2);
    return amp * lerp(sideOf(i), sideOf(i + 1), smootherstep(0.12, 0.88, u - i));
  };

  // ── rail line ───────────────────────────────────────────────────────────
  const zStart = HALF - 1, zEnd = chamberZ(count - 1) - 13.5;
  const PIECE = 0.5, nRail = Math.ceil((zStart - zEnd) / PIECE);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, PIECE * 1.04),
    new THREE.MeshStandardMaterial({ color: 0xb9bcc2, metalness: 0.9, roughness: 0.3, emissive: new THREE.Color('#1c1a16') }), nRail * 2);
  const nTie = Math.ceil((zStart - zEnd) / 0.62);
  const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(1.36, 0.045, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x4a2f22, roughness: 0.85 }), nTie);
  rails.frustumCulled = ties.frustumCulled = false;
  const buffer = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.42, 0.25), new THREE.MeshStandardMaterial({ color: 0xc23b2a, roughness: 0.6 }));
  scene.add(rails, ties, buffer);

  const d = new THREE.Object3D();
  const place = (mesh, i, x, y, z, yaw) => { d.position.set(x, y, z); d.rotation.set(0, yaw, 0); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); };
  const yawAt = (z) => Math.atan2(trackX(z + 0.3) - trackX(z - 0.3), 0.6);
  function layTrack() {
    for (let i = 0; i < nRail; i++) {
      const z = zStart - (i + 0.5) * PIECE, x = trackX(z), yaw = yawAt(z);
      [-0.48, 0.48].forEach((o, k) => place(rails, i * 2 + k, x + o * Math.cos(yaw), 0.085, z - o * Math.sin(yaw), yaw));
    }
    for (let i = 0; i < nTie; i++) { const z = zStart - i * 0.62; place(ties, i, trackX(z), 0.035, z, yawAt(z)); }
    rails.instanceMatrix.needsUpdate = ties.instanceMatrix.needsUpdate = true;
    buffer.position.set(trackX(zEnd), 0.26, zEnd);
  }

  // ── the rover itself (same build as the live site) ──────────────────────
  const rv = new THREE.Group(); rv.scale.setScalar(SCALE); scene.add(rv);
  const paint = (color, metalness = 0.3, roughness = 0.45, glow = 0.22) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness, emissive: new THREE.Color(color).multiplyScalar(glow) });
  const lit = (color, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  add(rv, new THREE.BoxGeometry(2.4, 0.7, 3.2), paint(0x1f8f86, 0.35, 0.45, 0.16), 0, 1, 0);
  add(rv, new THREE.BoxGeometry(1.6, 0.6, 1.6), paint(0xd8cdb8, 0.1, 0.6, 0.04), 0, 1.65, 0.3);
  const lid = add(rv, new THREE.CylinderGeometry(0.4, 0.4, 0.35, 20), paint(0x222222, 0.6, 0.35), 0, 2.15, 0.3);
  add(lid, new THREE.BoxGeometry(0.5, 0.12, 0.1), lit(0x4ef0d8, 1.3), 0, 0, 0.4);
  const tyre = paint(0x2a2630, 0.4, 0.5);
  const wheels = [];
  for (const x of [-1.15, 1.15]) for (const z of [-1, 1]) {
    const axle = new THREE.Group(); axle.position.set(x, 0.68, z); rv.add(axle);
    add(axle, new THREE.CylinderGeometry(0.5, 0.5, 0.3, 24), tyre, 0, 0, 0).rotation.z = Math.PI / 2;
    add(axle, new THREE.BoxGeometry(0.34, 0.12, 0.66), paint(0xd9a441, 0.7, 0.35), 0, 0, 0);   // spoke, so the spin reads
    wheels.push(axle);
  }
  for (const x of [-0.7, 0.7]) add(rv, new THREE.SphereGeometry(0.18, 14, 12), lit(0xffd58a, 1.15), x, 1.1, -1.65);
  for (const x of [-0.7, 0.7]) add(rv, new THREE.SphereGeometry(0.11, 10, 8), lit(0xff4433, 1.1), x, 1.1, 1.63);   // tail lamps
  add(rv, new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), paint(0xcccccc, 0.8, 0.3), 0.8, 2.3, 1.2);
  const tip = add(rv, new THREE.SphereGeometry(0.1, 10, 8), lit(0xff4433, 1.6), 0.8, 3.15, 1.2);
  const beam = new THREE.PointLight(0xffd58a, 2.2, 7, 1.4); beam.position.set(0, 2.2, -4); rv.add(beam);

  const ray = new THREE.Vector3();
  let portrait = false, floorAt = 0.43, z = null, travelled = 0;
  layTrack();

  return {
    group: rv,
    /** pick the track shape for this screen: phones upright, phones sideways, or laptop */
    layout(w, h) {
      const a = w / h;
      const sideways = a > 1 && h <= 520;          // same cut-offs as the CSS
      portrait = !sideways && (a <= 1 || w <= 820);
      amp = portrait ? 0 : sideways ? 1.7 : a < 1.5 ? 0.8 : 0.3;
      ahead = sideways ? 5 : 6.8;        // closer on a short screen, clear of the station platforms
      layTrack();
    },
    update(dt, t, camera, us) {
      let want = ahead;
      if (portrait) {
        // park on the floor just above the bottom sheet, wherever its top edge is
        const sheet = document.getElementById(`ch-${Math.round(us)}`);
        if (sheet && sheet.offsetHeight) floorAt = clamp(1 - (sheet.offsetHeight + 56) / innerHeight, 0.355, 0.56);
        ray.set(0, 1 - 2 * floorAt, 0.5).unproject(camera).sub(camera.position);
        want = ray.y < -0.01 ? clamp((ray.z / ray.y) * -camera.position.y, 5.5, 13) : 13;
      }
      const goal = camera.position.z - want;
      const next = z === null || Math.abs(goal - z) > 30 ? goal : damp(z, goal, 7, dt);
      const moved = z === null ? 0 : z - next;
      z = next; travelled += moved;
      rv.position.set(trackX(z), Math.abs(Math.sin(travelled * 5)) * 0.012, z);
      rv.rotation.y = yawAt(z);
      wheels.forEach((w) => { w.rotation.x = -travelled / (0.5 * SCALE); });
      lid.rotation.y = t * 2;
      tip.visible = (t * 1.4) % 1 < 0.7;
    },
  };
}
