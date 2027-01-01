import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildStops } from './content.js';
import { buildWorld } from './world.js';
import { Director } from './director.js';
import { UI } from './ui.js';
import { Sound } from './audio.js';
import { U } from './shared.js';
import { ART } from './art.js';
import { $, clamp, isMobile } from './util.js';

const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = isMobile();
const stops = buildStops();
const N = stops.length;
const slug = (s) => (s.type === 'prologue' ? 'start' : s.id || s.type);
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

// Android Chrome grows/shrinks innerHeight whenever the URL bar hides or shows while scrolling. If the camera mapping
// and render-target size followed that, the scene would jump and re-allocate on every swipe. On touch devices we keep
// the *largest* height seen for the current width (reset on rotation) so everything stays stable.
let baseW = 0, baseH = 0;
function viewH() {
  if (!mobile) return innerHeight;
  if (innerWidth !== baseW) { baseW = innerWidth; baseH = innerHeight; }
  else if (innerHeight > baseH) baseH = innerHeight;
  return baseH;
}
const seg = () => Math.max(viewH() * 1.4, 720);

const state = { classic: false, entered: false, level: 0, adaptive: params.get('q') !== 'high', ctxLost: false };
let renderer, composer, bloom, camera, world, director, ctxTimer, lastW = 0, lastH = 0;

const sound = new Sound();
const ui = new UI({ stops, onJump: jumpTo, onSound: toggleSound, onClassic: toggleClassic });

// film grain texture (generated, no asset)
(() => {
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const x = c.getContext('2d'), d = x.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0);
  document.documentElement.style.setProperty('--noise', `url(${c.toDataURL()})`);
})();

// ── navigation ───────────────────────────────────────────────────────────────
function jumpTo(i) {
  i = clamp(i, 0, N - 1);
  if (state.classic) { document.getElementById(`ch-${i}`)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); return; }
  scrollTo({ top: i * seg(), behavior: reduced ? 'auto' : 'smooth' });
}
function sizeScroll() { $('#scroll-space').style.height = viewH() + (N - 1) * seg() + 'px'; }
function onScroll() { if (director && !state.classic) director.u = clamp(scrollY / seg(), 0, N - 1); }

function toggleSound() {
  if (!sound.ctx) { sound.start(); ui.setSound(true); return; }
  sound.setEnabled(!sound.enabled); ui.setSound(sound.enabled);
}

function toggleClassic() {
  state.classic = !state.classic;
  document.body.classList.toggle('classic', state.classic);
  $('#btn-classic').textContent = state.classic ? 'Cinematic view' : 'Classic view';
  stopTour();
  if (state.classic) { document.body.classList.remove('locked'); scrollTo(0, 0); }
  else { sizeScroll(); scrollTo(0, 0); if (director) { director.u = director.us = 0; } }
}

// ── project tour: the rover moves to the next stop every few seconds ─────────
let tourTimer = 0;
function stopTour() {
  clearInterval(tourTimer); tourTimer = 0;
  const b = $('#btn-tour'); b.textContent = 'Start tour'; b.setAttribute('aria-pressed', 'false');
}
function toggleTour() {
  if (tourTimer) return stopTour();
  const step = () => {
    const at = Math.round(scrollY / seg());
    const next = at >= N - 1 ? 0 : at + 1;
    jumpTo(next);
    if (next === N - 1) stopTour();
  };
  tourTimer = setInterval(step, 6000);
  const b = $('#btn-tour'); b.textContent = 'Stop tour'; b.setAttribute('aria-pressed', 'true');
  step();
}
$('#btn-tour').addEventListener('click', toggleTour);
['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((type) => addEventListener(type, (e) => {
  if (tourTimer && !e.target.closest?.('#btn-tour')) stopTour();
}, { passive: true }));

// ── renderer + post ──────────────────────────────────────────────────────────
function makeRenderer() {
  try {
    const r = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: false, powerPreference: 'high-performance', alpha: false });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.08;
    r.outputColorSpace = THREE.SRGBColorSpace;
    // Phones drop the GL context when the tab is backgrounded or memory is tight. three.js rebuilds its GPU resources
    // on restore, so we just pause and resume — and only fall back to the classic page if it never comes back.
    r.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); state.ctxLost = true;
      clearTimeout(ctxTimer);
      ctxTimer = setTimeout(() => { if (state.ctxLost && !state.classic) toggleClassic(); }, 6000);
    });
    r.domElement.addEventListener('webglcontextrestored', () => { state.ctxLost = false; clearTimeout(ctxTimer); });
    return r;
  } catch (e) { console.warn('WebGL unavailable', e); return null; }
}

function resize(force = false) {
  const w = innerWidth, h = viewH(), a = w / h;
  if (force !== true && w === lastW && h === lastH) return;   // URL-bar wiggles on Android: nothing to do
  const reScroll = director && state.entered && !state.classic && lastH && h !== lastH;
  const keepU = reScroll ? director.u : 0;
  lastW = w; lastH = h;
  const pr = Math.min(devicePixelRatio || 1, state.level >= 2 ? 1 : mobile ? 1.5 : 2);
  renderer.setPixelRatio(pr); renderer.setSize(w, h, true);
  composer.setPixelRatio(pr); composer.setSize(w, h);
  bloom.resolution.set(w / 2, h / 2);
  camera.aspect = a;
  // portrait: lift the picture so the rover stays visible above the bottom sheet
  if (a < 1) camera.setViewOffset(w, h, 0, h * 0.23, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  director?.setAspect(a);
  world?.rover.layout(w, h);
  U.scale.value = (h * pr) / 2;
  world?.resizeMirror(Math.round(w * pr * 0.5), Math.round(h * pr * 0.5));
  sizeScroll();
  if (reScroll) scrollTo(0, keepU * seg());                    // the scroll distance per door changed: stay on the same frame
}

function applyQuality() {
  if (state.level >= 1) world.setReflector(false);
  if (state.level >= 2) resize(true);
  if (state.level >= 3) bloom.enabled = false;
}

// ── boot ─────────────────────────────────────────────────────────────────────
async function boot() {
  ui.setLoad(0.08, 'Authenticating…');
  await nextFrame();

  const fonts = Promise.all([
    '400 24px "Instrument Serif"', 'italic 400 24px "Instrument Serif"', '400 16px "Space Grotesk"',
    '500 16px "Space Grotesk"', '700 16px "Space Grotesk"', '400 14px "JetBrains Mono"', '500 14px "JetBrains Mono"',
  ].map((f) => document.fonts.load(f))).catch(() => {});
  await Promise.race([fonts, new Promise((r) => setTimeout(r, 3500))]);
  ui.setLoad(0.25, 'Loading typefaces…');

  renderer = (reduced || params.has('classic')) ? null : makeRenderer();
  if (!renderer) return startClassic();

  ART.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (mobile || params.get('q') === 'low') state.level = mobile ? 1 : 2;
  ui.setLoad(0.4, 'Lighting the lamps…');
  await nextFrame();

  try {
    camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 400);
    world = buildWorld(renderer, stops, { reflector: state.level < 1 });
    ui.setLoad(0.65, 'Carving the doors…');
    await nextFrame();

    // Some Android GPUs can't render to float textures — fall back to 8-bit rather than risk a black screen.
    const hdr = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: mobile || state.level >= 2 ? 0 : 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(world.scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.62, 0.7, 0.82);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    director = new Director({ camera, world, stops, audio: sound });
    director.onActive = (i) => { sound.chime(i); if (state.entered) history.replaceState(null, '', '#' + slug(stops[i])); };
    resize(true);
    if (state.level >= 1) applyQuality();

    // pre-compile every shader so doors/props never hitch on first sight
    ui.setLoad(0.85, 'Warming up shaders…');
    await nextFrame();
    world.chambers.forEach((c) => (c.anchor.visible = true));
    renderer.compile(world.scene, camera);
    director.update(0.016, 0, false);
    composer.render(0.016);
  } catch (err) {
    console.error(err);
    renderer?.dispose();
    return startClassic();
  }

  addEventListener('resize', resize, { passive: true });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('pointermove', (e) => { director.pointer.x = (e.clientX / innerWidth) * 2 - 1; director.pointer.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  addEventListener('keydown', onKey);
  $('.brand').addEventListener('click', (e) => { e.preventDefault(); jumpTo(0); });

  ui.setLoad(1, 'Ready');
  ui.loaderReady({ webgl: true });
  $('#enter').addEventListener('click', () => enter(true), { once: true });
  $('#enter-quiet').addEventListener('click', () => enter(false), { once: true });
  if (params.has('debug')) exposeDebug();
  requestAnimationFrame(loop);
}

function startClassic() {
  state.classic = true;
  document.body.classList.add('classic');
  $('#btn-classic').style.display = 'none';
  $('#btn-tour').style.display = 'none';
  ui.setLoad(1, 'Ready');
  ui.loaderReady({ webgl: false });
  const go = () => { ui.hideLoader(); document.body.classList.remove('locked'); };
  $('#enter').addEventListener('click', go, { once: true });
  $('#enter-quiet').addEventListener('click', go, { once: true });
  addEventListener('keydown', (e) => { if (e.key === 'Enter' && !$('#loader').hidden) go(); });
}

function enter(withSound) {
  if (state.entered) return;
  state.entered = true;
  if (withSound) { sound.start(); ui.setSound(true); } else ui.setSound(false);
  ui.hideLoader();
  document.body.classList.remove('locked');
  const idx = stops.findIndex((s) => slug(s) === location.hash.slice(1));
  if (idx > 0) { scrollTo(0, idx * seg()); director.u = director.us = idx; director.intro = 1; }
}

function onKey(e) {
  if (!state.entered || state.classic || e.metaKey || e.ctrlKey || e.altKey) return;
  const cur = Math.round(director.u);
  const k = e.key;
  if (['ArrowDown', 'PageDown', 'ArrowRight'].includes(k) || (k === ' ' && !e.shiftKey)) { e.preventDefault(); jumpTo(cur + 1); }
  else if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(k) || (k === ' ' && e.shiftKey)) { e.preventDefault(); jumpTo(cur - 1); }
  else if (k === 'Home') { e.preventDefault(); jumpTo(0); }
  else if (k === 'End') { e.preventDefault(); jumpTo(N - 1); }
}

// ── main loop ────────────────────────────────────────────────────────────────
let last = performance.now(), t = 0, acc = 0, frames = 0, cool = 2.5;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state.classic || document.hidden || state.ctxLost) return;
  t += dt; U.time.value = t;
  director.update(dt, t, state.entered);
  const gate = state.entered ? Math.min(1, Math.max(0, (director.intro - 0.35) / 0.4)) : 0;
  ui.setProgress(director.us, director.vis.map((v) => v * gate), director.active);
  composer.render(dt);

  if (state.entered && state.adaptive) {                      // self-tuning quality for weaker GPUs
    acc += dt; frames++; cool -= dt;
    if (frames >= 50) {
      if (cool <= 0 && acc / frames > 0.036 && state.level < 3) { state.level++; applyQuality(); cool = 3; }
      acc = 0; frames = 0;
    }
  }
}

function exposeDebug() {
  window.__p = {
    director, world, renderer, state, stops,
    enter: () => enter(false),
    at(u) { director.u = director.us = u; director.intro = 1; state.entered = true; document.body.classList.add('entered'); $('#loader').hidden = true; document.body.classList.remove('locked'); },
    frame(n = 3) { for (let i = 0; i < n; i++) { t += 0.05; U.time.value = t; director.update(0.05, t, true); ui.setProgress(director.us, director.vis, director.active); } composer.render(0.05); },
  };
}

boot();
