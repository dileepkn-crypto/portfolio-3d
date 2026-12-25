# Dileep K N — 3D Cinematic Portfolio

A scroll-driven walk through a carved-teak corridor. Every project sits behind its own door; the doors swing open as you approach and the camera glides through. Built with **Three.js** — no build step, no framework, no external services.

```
Entrance → 01 TRITON IDSS → 02 Global Sales Command Center (Power BI) → 03 RailSentinel
         → 04 Mysore Smart Waste → 05 Drowsiness Detection → 06 Fake Website Detection
         → 07 CertiChain → 08 Academic Knowledge Intelligence (RAG) → 09 AgriMart
         → 10 The Vault → 11 Contact
```

Theme: Mysore heritage (carved jali windows, teak, gold, rangoli) meets live-data holograms. Each room has its own accent colour — Power BI yellow for the Adventure Works command center.

## Run it locally

Browsers block ES modules from `file://`, so serve the folder:

```bash
cd portfolio-3d
python3 -m http.server 8080      # or:  npx serve .
# open http://localhost:8080
```

## Edit your content

Everything lives in **`js/content.js`** — name, links, projects, bullets, certificates, order of doors. The 3D world rebuilds from it.

| I want to… | Do this |
|---|---|
| Change the prologue overview / chips | `lead`, `about` and `strengths` in `PROFILE` (`js/content.js`). `about` is hidden on small portrait phones so the sheet stays compact |
| Show my real Power BI screenshot | Save it as `assets/projects/adventureworks.jpg`, then set `image: 'assets/projects/adventureworks.jpg'` on that project in `content.js` |
| Add GitHub / live-demo buttons | Fill the `links: [{ label: 'GitHub', href: '…' }]` array on a project |
| Re-order doors | Re-order the `PROJECTS` array |
| Add another project | Add an object to `PROJECTS` and set `scene` to one of the existing 3D scenes (`triton`, `adventureworks`, `rail`, `waste`, `drowsy`, `fakesite`, `certichain`, `rag`, `agrimart`). Doors, corridor length and nav grow automatically |
| Change my photo | Replace `assets/portrait.jpg` (3:4, ~900×1200) and `assets/avatar.jpg` (square, ~480px) |
| Update résumé | Replace `assets/Dileep_KN_Resume.pdf` |
| Remove phone number | Delete the phone `<li>` in `fillContact()` in `js/ui.js` |

> The project wording comes from your existing portfolio. The screens inside the 3D rooms (Adventure Works dashboard, fake-website checker, CertiChain certificate, RAG answer, AgriMart storefront) are illustrative mock-ups, marked "ILLUSTRATIVE PREVIEW" — add real screenshots with the `image` field if you have them.

## Deploy (pick one — it is a plain static site)

**GitHub Pages** (your existing `dileepkn-crypto.github.io/Portfolio`)
1. Copy these files into the root of your `Portfolio` repo and push to `main`.
2. Repo → *Settings → Pages → Source: GitHub Actions* (the workflow in `.github/workflows/pages.yml` does the rest), or choose *Deploy from a branch → main / root*.
3. If your URL differs, update the two `og:` URLs in `index.html` so link previews show the image.

**Netlify** — drag the folder onto <https://app.netlify.com/drop>. Done.

**Vercel** — `npx vercel --prod` inside the folder (framework: *Other*, no build command).

## Controls

Scroll / swipe · `↓ ↑` `Space` `PgDn/PgUp` next/previous door · `Home` `End` · side dots jump to a chapter · 🔊 toggles the synthesised ambience · *Classic view* gives a plain scrolling page.

URL helpers: `?classic` (no 3D), `?q=low` (lighter rendering), `#contact` (deep-link to a chapter).

## Performance & accessibility

- Self-tuning: if the frame rate drops it turns off the floor reflection, lowers resolution, then bloom.
- Phones start on the lighter setting automatically.
- **Android**: the scene height is locked while the Chrome URL bar slides in/out (no jumping or re-allocation while swiping), pull-to-refresh is disabled on the page, live backdrop blur and animated grain are replaced with solid glass on touch GPUs, 8-bit rendering is used if the GPU can't render to float textures, and a dropped GPU context (tab backgrounded) is restored instead of switching to the classic page. Portrait and landscape phones each get their own panel layout.
- No WebGL, a lost GPU context, or `prefers-reduced-motion` ⇒ the classic page is shown instead.
- All text is real HTML (searchable, selectable, screen-reader friendly); sound is opt-in.

## Structure

```
index.html            page shell, meta/SEO, import map
css/style.css         theme, panels, loader, responsive + classic mode
js/content.js         ← all your content
js/main.js            renderer, post-processing, scroll, loop, adaptive quality
js/world.js           corridor, jali walls, reflective floor, doors, dust, light shafts
js/props.js           the hero object in each room
js/art.js             every texture, drawn procedurally on canvas
js/director.js        scroll → camera path, springy door swings, lighting
js/ui.js, audio.js    HTML panels/HUD, WebAudio sound design
vendor/three/         Three.js r188 (MIT), minified + the few add-ons used
assets/               your photo, résumé, fonts, favicon, social image
```

## Credits

Three.js (MIT) · Instrument Serif, Space Grotesk, JetBrains Mono (SIL OFL 1.1, self-hosted) · everything else generated in code.
"# portfolio-3d" 
