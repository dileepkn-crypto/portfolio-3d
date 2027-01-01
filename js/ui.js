// Everything that is HTML: loader, HUD, chapter nav, and the per-chamber text panels.
import { el, $, $$, clamp } from './util.js';
import { PROFILE, CREDENTIALS } from './content.js';
import { sideOf } from './layout.js';

const pad = (n) => String(n).padStart(2, '0');
const ext = { target: '_blank', rel: 'noopener noreferrer' };

export class UI {
  constructor({ stops, onJump, onSound, onClassic }) {
    this.stops = stops; this.onJump = onJump;
    this.panels = []; this.dots = [];
    this.build();
    $('#btn-sound').addEventListener('click', () => onSound());
    $('#btn-classic').addEventListener('click', () => onClassic());
  }

  // ── loader ────────────────────────────────────────────────────────────────
  setLoad(p, msg) {
    $('#load-bar').style.width = Math.round(p * 100) + '%';
    if (msg) $('#load-status').textContent = msg;
  }
  loaderReady({ webgl = true } = {}) {
    $('#load-status').textContent = webgl ? 'ACCESS GRANTED' : 'ACCESS GRANTED · CLASSIC MODE';
    $('#loader').classList.add('ready');
  }
  hideLoader() {
    const l = $('#loader'); l.classList.add('leaving');
    setTimeout(() => { l.hidden = true; document.body.classList.add('entered'); }, 1100);
  }

  // ── building blocks ───────────────────────────────────────────────────────
  chips(list) { return el('div', { class: 'chips' }, list.map((c) => el('span', { class: 'chip', text: c }))); }
  jump(i, label, cls = 'btn ghost') { return el('button', { class: cls, type: 'button', onclick: () => this.onJump(i) }, label); }

  panelShell(stop, i) {
    const dir = sideOf(i) === 1 ? 'left' : 'right';   // prop on the right ⇒ text on the left
    const p = el('section', {
      class: `panel ${dir} type-${stop.type}`, 'data-i': i, id: `ch-${i}`, 'aria-label': stop.nav,
      style: `--accent:${stop.accent}`,
    });
    this.panels.push(p);
    return p;
  }

  build() {
    const host = $('#panels');
    const n = this.stops.length;
    this.stops.forEach((s, i) => {
      const p = this.panelShell(s, i);
      const next = i < n - 1 ? this.jump(i + 1, `Next stop: ${this.stops[i + 1].nav}  ↓`, 'btn ghost next') : null;
      if (s.type === 'prologue') this.fillPrologue(p, s, next);
      else if (s.type === 'project') this.fillProject(p, s, i, next);
      else if (s.type === 'credentials') this.fillCreds(p, s, i, next);
      else this.fillContact(p, s, i);
      host.append(p);
    });

    const nav = $('#nav');
    this.stops.forEach((s, i) => {
      const b = el('button', { class: 'dot', type: 'button', 'aria-label': s.nav, onclick: () => this.onJump(i) },
        el('span', { class: 'lbl', text: `${pad(i)} · ${s.nav}` }), el('i'));
      b.style.setProperty('--accent', s.accent);
      nav.append(b); this.dots.push(b);
    });

    // station bar (phones), like the live portfolio's top tabs
    const bar = $('#stations');
    this.tabs = this.stops.map((s, i) => {
      const b = el('button', { class: 'stn', type: 'button', text: s.nav, onclick: () => this.onJump(i) });
      b.style.setProperty('--accent', s.accent);
      bar.append(b);
      return b;
    });
    this.shownTab = -1;
  }

  fillPrologue(p, s, next) {
    p.append(
      el('div', { class: 'kicker', text: 'Chapter 00 · Prologue' }),
      el('h1', { class: 'name', html: 'Dileep <em>K&nbsp;N</em>' }),
      el('p', { class: 'role', text: PROFILE.title }),
      el('p', { class: 'lead', text: PROFILE.lead }),
      el('p', { class: 'lead more', text: PROFILE.about }),
      el('div', { class: 'stats' }, PROFILE.stats.map((x) => el('div', { class: 'stat' }, el('b', { text: x.v }), el('span', { text: x.l })))),
      this.chips(PROFILE.strengths),
      el('div', { class: 'cta' },
        next,
        el('a', { class: 'btn ghost', href: PROFILE.resume, download: 'Dileep_KN_Resume.pdf', text: 'Résumé  ↗' })),
    );
  }

  fillProject(p, s, i, next) {
    const parts = [
      el('div', { class: 'kicker', text: `Door ${pad(i)} · ${s.kicker}` }),
      el('h2', { class: 'title', text: s.title }),
      el('p', { class: 'sub', text: s.subtitle }),
      s.role ? el('p', { class: 'meta', text: s.role }) : null,
      el('ul', { class: 'points' }, s.points.map((t) => el('li', { text: t }))),
      this.chips(s.chips),
      el('div', { class: 'cta' },
        ...(s.links || []).map((l) => el('a', { class: 'btn solid', href: l.href, ...ext, text: `${l.label}  ↗` })),
        next),
    ];
    p.append(...parts.filter(Boolean));
  }

  fillCreds(p, s, i, next) {
    const C = CREDENTIALS;
    p.append(
      el('div', { class: 'kicker', text: `Door ${pad(i)} · ${s.kicker}` }),
      el('h2', { class: 'title', text: s.title }),
      el('div', { class: 'cards' },
        el('div', { class: 'card' },
          el('small', { text: 'EXPERIENCE' }),
          el('b', { text: `${C.experience.role} · ${C.experience.org}` }),
          el('span', { text: C.experience.when })),
        el('div', { class: 'card' },
          el('small', { text: 'EDUCATION' }),
          ...C.education.map((e) => el('div', { class: 'row' }, el('b', { text: e.what }), el('span', { text: [e.where, e.when, e.score].filter(Boolean).join(' · ') }))))),
      el('small', { class: 'lbl-sm', text: 'CERTIFICATIONS' }),
      el('ul', { class: 'certs' }, C.certs.map((c) => el('li', {}, el('b', { text: c.title }), el('span', { text: c.issuer })))),
      el('div', { class: 'cta' }, el('a', { class: 'btn solid', href: PROFILE.credly, ...ext, text: 'Credly profile  ↗' }), next),
    );
  }

  fillContact(p, s, i) {
    p.append(
      el('div', { class: 'kicker', text: `Door ${pad(i)} · The final door` }),
      el('h2', { class: 'title', html: 'Let’s build<br>something <em>that decides.</em>' }),
      el('p', { class: 'lead', text: `${PROFILE.openTo}. Final-year B.E. (AI & ML), ${PROFILE.location}.` }),
      el('div', { class: 'cta wrap' },
        el('a', { class: 'btn solid', href: `mailto:${PROFILE.email}`, text: 'Email me  ✉' }),
        el('a', { class: 'btn ghost', href: PROFILE.resume, download: 'Dileep_KN_Resume.pdf', text: 'Download résumé' })),
      el('ul', { class: 'contact' },
        el('li', {}, el('small', { text: 'EMAIL' }), el('a', { href: `mailto:${PROFILE.email}`, text: PROFILE.email })),
        el('li', {}, el('small', { text: 'PHONE' }), el('a', { href: `tel:${PROFILE.phone.replace(/\s/g, '')}`, text: PROFILE.phone })),
        el('li', {}, el('small', { text: 'LINKEDIN' }), el('a', { href: PROFILE.linkedin, ...ext, text: 'dileep-kn-bb7bb1315 ↗' })),
        el('li', {}, el('small', { text: 'GITHUB' }), el('a', { href: PROFILE.github, ...ext, text: 'dileepkn-crypto ↗' }))),
      el('div', { class: 'cta' }, this.jump(0, '↑  Back to the entrance', 'btn ghost')),
    );
  }

  // ── per-frame ─────────────────────────────────────────────────────────────
  setProgress(us, vis, active) {
    const n = this.stops.length;
    document.documentElement.style.setProperty('--p', (us / (n - 1)).toFixed(4));
    this.panels.forEach((p, i) => {
      const v = vis[i];
      p.style.setProperty('--v', v.toFixed(3));
      p.classList.toggle('on', v > 0.45);
      p.classList.toggle('show', v > 0.01);
    });
    this.dots.forEach((d, i) => d.classList.toggle('cur', i === active));
    const bar = $('#stations');
    if (active !== this.shownTab && bar.clientWidth) {
      this.shownTab = active;
      this.tabs.forEach((b, i) => b.setAttribute('aria-current', i === active));
      const b = this.tabs[active];
      bar.scrollTo({ left: b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
    }
    $('#hint').classList.toggle('gone', us > 0.25);
    $('#counter').textContent = `${pad(active)} / ${pad(n - 1)}`;
  }

  setSound(on) { const b = $('#btn-sound'); b.setAttribute('aria-pressed', on); b.classList.toggle('off', !on); }
}
