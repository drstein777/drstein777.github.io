/**
 * Hero island: a floating clay island with a small cartoon version of Oğuz as the guide. Hovering (or tapping) things on it makes the guide say a line,
 * and the floating icons open store pages or anything else set in the data.
 * Lines, links and icons come from window.Site.data.hero3d (edit them in dev mode). Loaded by site.js only when WebGL is available
 * and the visitor has not asked for reduced motion; without it the hero copy stands on its own.
 */
(function () {
  "use strict";

  const THREE = window.THREE, Site = window.Site;
  const $ = (s) => document.querySelector(s);
  const hero = $("#hero"), canvas = $("#gl"), bubble = $("#bubble"), lineEl = $("#line"), hint = $("#hint"), toggle = $("#guideToggle"), srGuide = $("#srGuide");
  if (!THREE || !canvas || !hero) return;
  const canHover = matchMedia("(hover: hover)").matches;
  const G = window.Guide || { hidden: false, set() {} };

  const DEFAULT = {
    intro: "Hi! Welcome to my island. Hover the things around me.",
    hintHover: "Hover the things on the island", hintTap: "Tap the things on the island",
    idle: "Go on, try the desk, the phone or the floating icons.",
    lines: {
      desk: "This is where I build mechanics and systems.",
      phone: "Mobile is where my games live.",
      cubes: "Puzzle mechanics and level editors.",
      tree: "Yes, I do go outside sometimes.", me: "That's me, or at least the cartoon version.", flag: "Game Developer & Designer."
    },
    icons: []
  };
  const cfg = () => Object.assign({}, DEFAULT, (Site.data || {}).hero3d || {});
  const lines = () => Object.assign({}, DEFAULT.lines, cfg().lines || {});

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (e) { document.body.classList.add("no3d"); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  hint.textContent = canHover ? cfg().hintHover : cfg().hintTap;

  /* ---------- guide speech ---------- */
  const guide = { pose: "idle", talking: false, hidden: G.hidden };
  let typeTimer = 0, interacted = false, hop = 1;
  function say(text, pose) {
    if (guide.hidden || !text) return;
    if (!canHover) text = text.replace(/\bhover\b/gi, (m) => (m[0] === "H" ? "Tap" : "tap"));
    clearInterval(typeTimer);
    bubble.classList.remove("off"); guide.pose = pose || "idle"; hop = 0;
    let i = 0; guide.talking = true; lineEl.textContent = "";
    typeTimer = setInterval(() => { i += 2; lineEl.textContent = text.slice(0, i); if (i >= text.length) { clearInterval(typeTimer); guide.talking = false; } }, 26);
  }
  function applyHidden() {
    toggle.setAttribute("aria-pressed", String(guide.hidden)); toggle.textContent = guide.hidden ? "Show guide" : "Hide guide";
    bubble.classList.toggle("off", guide.hidden); me.visible = !guide.hidden;
  }
  toggle.addEventListener("click", () => G.set(!G.hidden));
  addEventListener("guidechange", (e) => {
    guide.hidden = e.detail; applyHidden();
    if (!guide.hidden) say("I'm back. Hover the things on the island.", "wave");
  });

  /* ---------- scene ---------- */
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const CAM_Y = 3.4;
  cam.position.set(0, CAM_Y, 12); cam.lookAt(0, 0.7, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9cc8ff, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 0.62); sun.position.set(-4, 9, 7); scene.add(sun);
  const warm = new THREE.DirectionalLight(0xffd9b0, 0.32); warm.position.set(6, 2, -4); scene.add(warm);
  const rimL = new THREE.DirectionalLight(0xffb8d0, 0.35); rimL.position.set(-6, 3, -6); scene.add(rimL);
  const clay = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const glow = (c, i = 0.7) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.4 });
  const island = new THREE.Group(); scene.add(island);
  const props = [];

  const tex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
  // a box with softly rounded edges (clay look)
  const rbox = (w, h, d, r = 0.05) => {
    const b = Math.min(r, d * 0.35, w * 0.35, h * 0.35), sw = w - 2 * b, sh = h - 2 * b, x = -sw / 2, y = -sh / 2, q = Math.min(r * 0.6, sw * 0.45, sh * 0.45);
    const s = new THREE.Shape();
    s.moveTo(x + q, y); s.lineTo(x + sw - q, y); s.quadraticCurveTo(x + sw, y, x + sw, y + q); s.lineTo(x + sw, y + sh - q); s.quadraticCurveTo(x + sw, y + sh, x + sw - q, y + sh);
    s.lineTo(x + q, y + sh); s.quadraticCurveTo(x, y + sh, x, y + sh - q); s.lineTo(x, y + q); s.quadraticCurveTo(x, y, x + q, y);
    const depth = Math.max(0.001, d - 2 * b);
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 5 });
    geo.translate(0, 0, -depth / 2); return geo;
  };

  /* ----- ground ----- */
  const grassTex = tex(512, 512, (g, w, h) => {
    const gr = g.createRadialGradient(256, 256, 20, 256, 256, 256); gr.addColorStop(0, "#86e460"); gr.addColorStop(1, "#58bd3c"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 280; i++) { const x = Math.random() * w, y = Math.random() * h, r = 6 + Math.random() * 24; g.fillStyle = (Math.random() < 0.5 ? "rgba(255,255,255," : "rgba(20,110,40,") + (0.04 + Math.random() * 0.07) + ")"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.12, 0.5, 64), [clay(0x4fb83a), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9 }), clay(0x8b5a3a)]);
  top.position.y = -0.25; island.add(top);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.24, 0.09, 12, 72), clay(0xb9f58c)); rim.rotation.x = Math.PI / 2; rim.position.y = -0.01; island.add(rim);
  const earth = new THREE.Mesh(new THREE.ConeGeometry(3.1, 2.9, 48), clay(0xc99366, 0.95)); earth.rotation.x = Math.PI; earth.position.y = -1.95; island.add(earth);
  [[-1.05, 2.45, 0xa5714b], [-1.85, 1.85, 0xb27d54]].forEach(([y, r, c]) => { const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 8, 56), clay(c, 0.95)); band.rotation.x = Math.PI / 2; band.position.y = y; island.add(band); });
  [[-1.6, -2.4, 0.9, 0.22], [1.3, -2.9, -0.6, 0.18], [0.2, -3.5, 0.2, 0.24], [-2.0, -1.5, -0.6, 0.2], [1.9, -1.6, 0.6, 0.17]].forEach(([x, y, z, s]) => { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), clay(0xb9835a)); p.position.set(x, y, z); island.add(p); });
  // glowing crystals hanging below
  [[0.15, -3.55, 0.1, 0.22, 0.2], [-0.35, -3.4, -0.2, 0.17, -0.3], [0.55, -3.3, 0.3, 0.15, 0.4]].forEach(([x, y, z, r, rz]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, r * 4, 6), glow(0x5de2d0, 0.55)); c.position.set(x, y - r * 1.5, z); c.rotation.set(Math.PI, 0, rz); island.add(c); });

  const shadowTex = tex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, "rgba(20,70,40,.4)"); gr.addColorStop(1, "rgba(20,70,40,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const blob = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.015, z); island.add(m); };

  // stone path
  [[-0.05, 0.72], [-0.38, 0.38], [-0.78, 0.2], [0.62, 0.78], [1.0, 0.48], [1.32, 0.2]].forEach(([x, z], i) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.17 + (i % 2) * 0.02, 0.19, 0.05, 10), clay(0xe9dfc9, 0.9)); s.position.set(x, 0.02, z); s.rotation.y = i; island.add(s); });
  // pond with a lily
  const pond = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 36), new THREE.MeshStandardMaterial({ color: 0x69c9ff, roughness: 0.15, metalness: 0.1 })); pond.position.set(-1.2, 0.01, 1.75); island.add(pond);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const st = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1 + (i % 3) * 0.02, 0), clay(0xcfc7b8)); st.position.set(-1.2 + Math.cos(a) * 0.66, 0.05, 1.75 + Math.sin(a) * 0.66); island.add(st); }
  const lily = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 14), clay(0x3fbf5a)); lily.position.set(-1.05, 0.05, 1.7); island.add(lily);
  const lilyF = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), clay(0xff9fb2, 0.6)); lilyF.position.set(-1.05, 0.09, 1.7); island.add(lilyF);
  // bushes + flowers
  [[1.75, 2.1, 1], [-2.9, 0.15, 0.8], [0.3, 2.55, 0.7]].forEach(([x, z, s]) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); [[0, 0.22, 0, 0.3], [0.26, 0.17, 0.05, 0.22], [-0.24, 0.17, 0.02, 0.2]].forEach(([a, b, c, r]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), clay(0x3fa84a)); m.position.set(a, b, c); g.add(m); }); island.add(g); blob(x, z, 0.9 * s, 0.7 * s); });
  const FL = [0xffffff, 0xff9fb2, 0xffe27a];
  [[-2.8, -0.9], [2.9, -0.9], [-0.9, 2.3], [2.2, 2.0], [-2.2, 2.3], [2.7, 0.3], [-1.2, -2.0], [1.5, -2.2], [0.9, 1.9], [-2.5, -1.4]].forEach(([x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), clay(0x3fa84a)); stem.position.y = 0.11; g.add(stem);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), clay(FL[i % 3], 0.6)); head.position.y = 0.26; g.add(head);
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), clay(0xffc23d)); c.position.set(0, 0.27, 0.07); g.add(c);
    island.add(g);
  });

  /* ----- desk, chair, lamp, plant ----- */
  const monitorTex = tex(256, 160, (g, w, h) => { g.fillStyle = "#15234a"; g.fillRect(0, 0, w, h); const cols = ["#4ecdc4", "#ff8a8a", "#ffd479", "#9fb4ff"]; let y = 16; for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 4]; g.fillRect(16 + (i % 3) * 22, y, 40 + ((i * 37) % 110), 9); y += 17; } });
  const desk = new THREE.Group(); desk.position.set(-1.55, 0, -0.5); desk.userData = { key: "desk", pose: "point" };
  const dtop = new THREE.Mesh(rbox(1.95, 0.13, 1.05, 0.05), clay(0xf2c58a)); dtop.position.y = 0.74; desk.add(dtop);
  [[-0.8, -0.38], [0.8, -0.38], [-0.8, 0.38], [0.8, 0.38]].forEach(([x, z]) => { const l = new THREE.Mesh(rbox(0.1, 0.72, 0.1, 0.03), clay(0xd9a463)); l.position.set(x, 0.36, z); desk.add(l); });
  const mon = new THREE.Mesh(rbox(1.05, 0.68, 0.08, 0.06), clay(0x2b3550, 0.5)); mon.position.set(0, 1.3, -0.22); desk.add(mon);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.93, 0.56), new THREE.MeshBasicMaterial({ map: monitorTex })); scr.position.set(0, 1.3, -0.175); desk.add(scr);
  const stand = new THREE.Mesh(rbox(0.14, 0.3, 0.1, 0.04), clay(0x2b3550)); stand.position.set(0, 0.94, -0.22); desk.add(stand);
  const kb = new THREE.Mesh(rbox(0.72, 0.05, 0.25, 0.03), clay(0xffffff)); kb.position.set(0, 0.84, 0.15); desk.add(kb);
  const mouse3 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), clay(0xffffff)); mouse3.scale.set(0.8, 0.5, 1.2); mouse3.position.set(0.5, 0.83, 0.18); desk.add(mouse3);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.16, 16), clay(0xff6b6b)); mug.position.set(0.78, 0.89, 0.15); desk.add(mug);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.04, 14), clay(0x2b3550)); lampBase.position.set(0.8, 0.82, -0.25); desk.add(lampBase);
  const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), clay(0x2b3550)); lampArm.position.set(0.8, 1.07, -0.25); lampArm.rotation.z = 0.25; desk.add(lampArm);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.17, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xffc23d, emissive: 0xffa31a, emissiveIntensity: 0.5, side: THREE.DoubleSide })); lampShade.position.set(0.7, 1.33, -0.22); lampShade.rotation.z = 0.25; desk.add(lampShade);
  const potD = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.13, 12), clay(0xff9f6b)); potD.position.set(-0.8, 0.86, -0.3); desk.add(potD);
  [[0, 0.17, 0], [0.07, 0.12, 0.03], [-0.07, 0.13, -0.02]].forEach(([x, y, z]) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), clay(0x4fcf7b)); l.position.set(-0.8 + x, 0.92 + y, -0.3 + z); l.scale.y = 1.3; desk.add(l); });
  // chair
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 20), clay(0xff6b6b)); seat.position.set(0.05, 0.5, 0.92); desk.add(seat);
  const chairBack = new THREE.Mesh(rbox(0.52, 0.46, 0.07, 0.04), clay(0xff6b6b)); chairBack.position.set(0.05, 0.82, 1.17); chairBack.rotation.x = -0.12; desk.add(chairBack);
  const chairLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.46, 8), clay(0x2b3550)); chairLeg.position.set(0.05, 0.25, 0.92); desk.add(chairLeg);
  const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 5), clay(0x2b3550)); chairBase.position.set(0.05, 0.03, 0.92); desk.add(chairBase);
  island.add(desk); props.push(desk); blob(-1.55, -0.5, 2.7, 1.8); blob(-1.5, 0.42, 0.9, 0.9);
  const deskLight = new THREE.PointLight(0xffd8a0, 0.5, 4); deskLight.position.set(-0.9, 1.5, -0.5); island.add(deskLight);

  /* ----- phone with a mobile game ----- */
  const phoneTex = tex(128, 240, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#5b6ee1"); gr.addColorStop(1, "#a06cff"); g.fillStyle = gr; g.fillRect(0, 0, w, h); const cs = ["#ff6b6b", "#4ecdc4", "#ffd479"]; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { g.fillStyle = cs[(r + c) % 3]; g.beginPath(); g.arc(28 + c * 36, 52 + r * 34, 12, 0, 7); g.fill(); } g.fillStyle = "#fff"; rr(g, 24, 196, 80, 28, 14); g.fill(); g.fillStyle = "#4a3a8f"; g.font = "700 15px sans-serif"; g.textAlign = "center"; g.fillText("PLAY", 64, 215); });
  const phone = new THREE.Group(); phone.position.set(1.65, 0, -0.35); phone.rotation.y = -0.35; phone.userData = { key: "phone", pose: "point" };
  const pbody = new THREE.Mesh(rbox(0.82, 1.47, 0.12, 0.1), clay(0x1c2238, 0.4)); pbody.position.y = 1.0; phone.add(pbody);
  const pscr = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.32), new THREE.MeshBasicMaterial({ map: phoneTex })); pscr.position.set(0, 1.0, 0.065); phone.add(pscr);
  const pbase = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.14, 24), clay(0xe3ecff)); pbase.position.y = 0.07; phone.add(pbase);
  const pstem = new THREE.Mesh(rbox(0.12, 0.3, 0.1, 0.04), clay(0xe3ecff)); pstem.position.y = 0.28; phone.add(pstem);
  const playTri = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 3), clay(0xff6b6b, 0.5)); playTri.rotation.set(Math.PI / 2, 0, -Math.PI / 2); playTri.position.set(0, 2.05, 0); phone.add(playTri);
  island.add(phone); props.push(phone); blob(1.65, -0.35, 1.3, 1.1);

  /* ----- stacked cubes: tools ----- */
  const cubes = new THREE.Group(); cubes.position.set(0.2, 0, -1.75); cubes.userData = { key: "cubes", pose: "point" };
  [[0xff6b6b, 0, 0.36, 0, 0.72, 0.1], [0x4ecdc4, 0.05, 1.05, 0, 0.6, -0.2], [0xffc23d, -0.04, 1.62, 0, 0.5, 0.25]].forEach(([c, x, y, z, s, r]) => { const m = new THREE.Mesh(rbox(s, s, s, 0.09), clay(c, 0.7)); m.position.set(x, y, z); m.rotation.y = r; cubes.add(m); });
  island.add(cubes); props.push(cubes); blob(0.2, -1.75, 1.3, 1.3);

  /* ----- flag ----- */
  const flag = new THREE.Group(); flag.position.set(2.2, 0, -1.4); flag.userData = { key: "flag", pose: "point" };
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 8), clay(0xffffff, 0.5)); pole.position.y = 0.95; flag.add(pole);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glow(0xffc23d, 0.4)); knob.position.y = 1.93; flag.add(knob);
  const cloth = new THREE.Mesh(rbox(0.8, 0.46, 0.05, 0.04), clay(0xff6b6b, 0.6)); cloth.position.set(0.42, 1.62, 0); flag.add(cloth);
  island.add(flag); props.push(flag); blob(2.2, -1.4, 0.5, 0.5);

  /* ----- trees ----- */
  const tree = (x, z, s) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.7, 12), clay(0xb67a4b)); t.position.y = 0.35; g.add(t); [[0, 1.0, 0, 0.58, 0x4fcf7b], [0.18, 1.5, 0.02, 0.42, 0x6ee08f], [-0.22, 1.3, 0.1, 0.32, 0x45bd6e]].forEach(([a, b, c, r, col]) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), clay(col)); m.position.set(a, b, c); g.add(m); }); island.add(g); g.userData = { key: "tree", pose: "idle" }; props.push(g); blob(x, z, 1.1 * s, 1.1 * s); };
  tree(2.5, 1.0, 1.0); tree(-2.6, 1.3, 0.8);

  /* ----- the guide ----- */
  const ME_Y = 1.06;
  const me = new THREE.Group(); me.position.set(0.15, ME_Y, 1.15); me.scale.setScalar(0.62); me.userData = { key: "me", pose: "wave" };
  const SKIN = 0xeab48c, HAIR = 0x2b1d18, KNIT = 0x1b1d24;
  const add = (parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m; };
  const ball = (r, w = 22, h = 16) => new THREE.SphereGeometry(r, w, h);
  // legs and shoes
  [-1, 1].forEach((sx) => {
    add(me, new THREE.CylinderGeometry(0.2, 0.17, 0.5, 18), clay(0x34507a), sx * 0.24, -1.2, 0.02);
    add(me, ball(0.22), clay(0xf4f4f1, 0.7), sx * 0.25, -1.5, 0.1, 1, 0.55, 1.4);
  });
  // black crew-neck sweater
  const torso = add(me, ball(0.62, 32, 24), clay(KNIT, 0.95), 0, -0.68, 0, 1.05, 0.92, 0.8);
  const hem = add(me, new THREE.TorusGeometry(0.47, 0.085, 12, 36), clay(0x262932, 0.95), 0, -1.02, 0, 1, 0.8, 1); hem.rotation.x = Math.PI / 2;
  add(me, new THREE.CylinderGeometry(0.25, 0.3, 0.3, 20), clay(SKIN), 0, -0.26, 0);
  const collar = add(me, new THREE.TorusGeometry(0.31, 0.075, 12, 32), clay(0x2b2e38, 0.95), 0, -0.24, 0.02); collar.rotation.x = Math.PI / 2 - 0.12;
  // head: everything on it moves together
  const head = new THREE.Group(); head.position.set(0, 0.46, 0); me.add(head);
  const skull = add(head, ball(0.82, 40, 30), clay(SKIN), 0, 0, 0, 0.96, 1.02, 0.93);
  // short beard shadow along the jaw, up to the ears and over the lip
  const shadeTex = tex(16, 128, (g) => { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, "rgba(84,54,42,0)"); gr.addColorStop(0.42, "rgba(84,54,42,.5)"); gr.addColorStop(1, "rgba(84,54,42,.4)"); g.fillStyle = gr; g.fillRect(0, 0, 16, 128); });
  const shade = new THREE.MeshStandardMaterial({ map: shadeTex, roughness: 1, transparent: true, depthWrite: false });
  add(head, new THREE.SphereGeometry(0.832, 40, 24, 0, Math.PI, Math.PI * 0.5, Math.PI * 0.44), shade, 0, 0, 0, 0.96, 1.02, 0.93);
  add(head, ball(0.2), new THREE.MeshStandardMaterial({ color: 0x54362a, roughness: 1, transparent: true, opacity: 0.34, depthWrite: false }), 0, -0.19, 0.655, 1.05, 0.2, 0.45);
  // ears, with a small gold hoop in the left one
  [-1, 1].forEach((sx) => { add(head, ball(0.16), clay(SKIN), sx * 0.79, -0.04, -0.02, 0.5, 1, 0.8); add(head, ball(0.08), clay(0xd4966f), sx * 0.85, -0.04, 0.02, 0.4, 1, 0.8); });
  const hoop = add(head, new THREE.TorusGeometry(0.065, 0.02, 10, 22), new THREE.MeshStandardMaterial({ color: 0xffc94d, emissive: 0xb87a10, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.5 }), 0.85, -0.23, 0.03); hoop.rotation.y = Math.PI / 2 - 0.5;
  // short dark hair: tight sides and back, textured top pushed a little forward
  const hairM = clay(HAIR, 0.9);
  const cap = add(head, new THREE.SphereGeometry(0.87, 36, 22, 0, Math.PI * 2, 0, Math.PI * 0.45), hairM, 0, 0.04, -0.05, 0.97, 1, 0.95); cap.rotation.x = -0.36;
  const nape = add(head, new THREE.SphereGeometry(0.85, 30, 20, Math.PI, Math.PI, Math.PI * 0.3, Math.PI * 0.36), hairM, 0, 0.02, -0.02, 0.97, 1, 0.95);
  // locks: [x, y, z, lean]; long flat tufts combed forward, slightly uneven at the hairline
  [[-0.5, 0.6, 0.38, 0.5], [-0.33, 0.67, 0.47, 0.28], [-0.14, 0.71, 0.52, 0.1], [0.06, 0.72, 0.53, -0.1], [0.26, 0.69, 0.49, -0.26], [0.45, 0.62, 0.4, -0.46],
   [-0.42, 0.76, 0.14, 0.42], [-0.21, 0.84, 0.2, 0.2], [0.02, 0.87, 0.22, -0.04], [0.24, 0.84, 0.19, -0.22], [0.43, 0.76, 0.13, -0.42], [-0.2, 0.88, -0.12, 0.2], [0.06, 0.9, -0.12, 0], [0.28, 0.86, -0.14, -0.26]]
    .forEach(([x, y, z, lean], i) => { const h = add(head, ball(0.2, 14, 10), hairM, x, y - 0.03, z, 0.62, 0.42, 1.35); h.rotation.set(0.62 - (z < 0.3 ? 0.35 : 0) + (i % 3) * 0.06, -lean * 0.35, lean); });
  [-1, 1].forEach((sx) => add(head, ball(0.12, 14, 10), hairM, sx * 0.74, 0.16, 0.16, 0.4, 1.5, 0.75)); // sideburns
  const face = new THREE.Group(); head.add(face);
  const eyes = [-1, 1].map((sx) => {
    const g = new THREE.Group(); g.position.set(sx * 0.29, 0.07, 0.66);
    const w = add(g, ball(0.155), clay(0xffffff, 0.4), 0, 0, 0, 1, 1.15, 0.6), p = add(g, ball(0.09), clay(0x3b2216, 0.3), 0, 0, 0.075);
    const sp = add(g, ball(0.024, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.032, 0.04, 0.155);
    face.add(g); return { g, w, p, sp };
  });
  const BROW_Y = 0.31;
  const brows = [-1, 1].map((sx) => { const b = add(face, rbox(0.29, 0.088, 0.06, 0.03), clay(HAIR), sx * 0.29, BROW_Y, 0.74); b.rotation.set(-0.25, sx * 0.3, sx * 0.02); return b; });
  add(face, ball(0.1), clay(0xe0a27a), 0, -0.06, 0.8, 0.85, 1.05, 0.9); // nose
  const smile = add(face, new THREE.TorusGeometry(0.14, 0.024, 8, 18, Math.PI), clay(0x7a3a33, 0.6), 0, -0.24, 0.735); smile.rotation.set(0.25, 0, Math.PI);
  const mouth = add(face, ball(0.1, 16, 12), clay(0x5b2420, 0.6), 0, -0.31, 0.72, 1.3, 0.45, 0.5); mouth.visible = false;
  const mkArm = (sx) => {
    const pv = new THREE.Group(); pv.position.set(sx * 0.56, -0.44, 0.06);
    add(pv, ball(0.18, 18, 14), clay(KNIT, 0.95), 0, -0.3, 0, 1, 1.95, 1);
    add(pv, new THREE.CylinderGeometry(0.15, 0.15, 0.09, 16), clay(0x262932, 0.95), 0, -0.58, 0);
    add(pv, ball(0.155, 16, 12), clay(SKIN), 0, -0.7, 0); me.add(pv); return pv;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  const headAnchor = new THREE.Object3D(); headAnchor.position.set(0, 1.5, 0); me.add(headAnchor);
  island.add(me); props.push(me); blob(0.15, 1.15, 1.5, 1.2);

  /* ----- floating icons (games) ----- */
  const icons = [];
  const ICON_POS = [[-3.7, 2.6, 0.5], [-2.1, 4.0, -0.9], [0.1, 4.5, -1.3], [2.3, 4.2, -0.6], [3.8, 2.9, 0.2], [4.1, 0.9, 0.7], [-4.0, 0.7, 0.8]];
  const glowTex = tex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,.85)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const buildIcons = () => {
    (cfg().icons || []).slice(0, ICON_POS.length).forEach((it, i) => {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, color: 0xffffff });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), mat); const [x, y, z] = ICON_POS[i];
      m.position.set(x, y, z); m.userData = { icon: i, pose: "point", base: [x, y, z], ph: Math.random() * 6 };
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0.7 })); halo.position.z = -0.05; m.add(halo);
      const tileLabel = (g) => { if (it.label) { g.fillStyle = "rgba(16,34,61,.78)"; g.fillRect(16, 176, 224, 64); g.fillStyle = "#fff"; g.font = "800 30px sans-serif"; g.textAlign = "center"; g.fillText(it.label, 128, 218); } };
      if (!it.image) {
        // a tile without a picture: the "secret game" teaser
        mat.map = tex(256, 256, (g) => {
          g.fillStyle = "#fff"; rr(g, 6, 6, 244, 244, 54); g.fill();
          const gr = g.createLinearGradient(16, 16, 240, 240); gr.addColorStop(0, "#1c2b4a"); gr.addColorStop(1, "#5a43a8"); g.fillStyle = gr; rr(g, 16, 16, 224, 224, 44); g.fill();
          g.fillStyle = "#ffc23d"; g.font = "800 128px sans-serif"; g.textAlign = "center"; g.fillText("?", 128, 150);
          g.save(); rr(g, 16, 16, 224, 224, 44); g.clip(); tileLabel(g); g.restore();
        });
        mat.needsUpdate = true; island.add(m); icons.push(m); props.push(m); return;
      }
      const img = new Image();
      img.onload = () => {
        mat.map = tex(256, 256, (g) => {
          g.fillStyle = "#fff"; rr(g, 6, 6, 244, 244, 54); g.fill();
          g.save(); rr(g, 16, 16, 224, 224, 44); g.clip(); g.drawImage(img, 16, 16, 224, 224);
          tileLabel(g);
          g.restore();
        });
        mat.needsUpdate = true;
      };
      img.src = it.image; island.add(m); icons.push(m); props.push(m);
    });
  };
  buildIcons();

  // sparkles + clouds
  const sparks = [];
  for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.035 + Math.random() * 0.04, 8, 6), new THREE.MeshBasicMaterial({ color: i % 3 ? 0xffffff : 0xfff0a8, transparent: true })); m.position.set((Math.random() - 0.5) * 8, -1 + Math.random() * 5, (Math.random() - 0.5) * 4); m.userData = { sp: 0.15 + Math.random() * 0.25, ph: Math.random() * 6 }; scene.add(m); sparks.push(m); }
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xdff2ff, emissiveIntensity: 0.4 });
  for (let i = 0; i < 7; i++) { const g = new THREE.Group(); [[0, 0, 0.6], [0.65, -0.1, 0.46], [-0.65, -0.12, 0.42], [0.25, 0.32, 0.42], [-0.25, 0.25, 0.36]].forEach(([x, y, r]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), cloudMat); s.position.set(x, y, 0); s.scale.y = 0.8; g.add(s); }); g.position.set(-9 + i * 3.3, 1.2 + (i % 3) * 1.6, -5 - (i % 2) * 2); g.scale.setScalar(0.9 + (i % 3) * 0.2); g.userData.speed = 0.12 + (i % 3) * 0.05; scene.add(g); clouds.push(g); }

  /* ---------- sizing ---------- */
  let W = 1, H = 1, baseY = 0, spread = 1;
  function fit() {
    W = hero.clientWidth; H = hero.clientHeight;
    renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    const vh = 2 * Math.tan(cam.fov * Math.PI / 360) * 12, vw = vh * cam.aspect, k = vh / H;
    let s;
    if (W > 860) {
      spread = 1;
      s = Math.min(1.08, (vw * 0.54) / 9.4, (vh * 0.92) / 9.0); island.position.x = vw * 0.23; baseY = 0.2;
    } else {
      // phones and small tablets: the copy sits on top, the island gets its own free area below it (the hero grows to make room)
      spread = 0.86;
      const copy = hero.querySelector(".copy"), areaTop = copy.offsetTop + copy.offsetHeight + 8, areaH = Math.max(260, H - areaTop - 84);
      s = Math.min(1, (vw * 0.98) / 8.4, (areaH * k) / 9.6);
      island.position.x = 0;
      baseY = (H / 2 - (areaTop + areaH / 2 + 14)) * k + 0.7 - 0.5 * s;
    }
    island.scale.setScalar(s);
  }
  new ResizeObserver(fit).observe(hero); fit();

  /* ---------- hotspots, links, input ---------- */
  const LABEL = { desk: "Desk: mechanics and systems", phone: "Phone: mobile games", cubes: "Level editor tools", flag: "Flag", tree: "Tree", me: ((((Site.data || {}).profile || {}).name || "Me").split(" ")[0]) };
  const iconCfg = (o) => (cfg().icons || [])[o.userData.icon] || {};
  const linkOf = (o) => (o.userData.icon !== undefined ? iconCfg(o).link : null);
  const sayOf = (o) => {
    if (o.userData.icon !== undefined) { const c = iconCfg(o); return c.say ? c.say + (c.link ? (canHover ? " Click to open." : " Tap again to open.") : "") : ""; }
    return lines()[o.userData.key];
  };
  const openLink = (url) => { if (!url) return; if (/^https?:/i.test(url)) window.open(url, "_blank", "noopener"); else location.href = url; };

  props.forEach((o) => {
    const b = document.createElement("button"); b.type = "button";
    b.textContent = o.userData.icon !== undefined ? (iconCfg(o).label || "Game " + (o.userData.icon + 1)) : LABEL[o.userData.key] || "Island item";
    b.addEventListener("focus", () => choose(o)); b.addEventListener("blur", () => { hovered = null; });
    b.addEventListener("click", () => { const l = linkOf(o); if (l) openLink(l); else { hovered = null; choose(o); } });
    srGuide.appendChild(b);
  });

  const mouse = { x: 0, y: 0, px: 0, py: 0, inside: false, seen: false };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hovered = null, tapped = null, tapTimer = 0;
  function pickAt(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height * 2 - 1)); ray.setFromCamera(ndc, cam);
    const hits = ray.intersectObjects(props, true);
    for (const h of hits) { let o = h.object; while (o && !(o.userData && (o.userData.key || o.userData.icon !== undefined))) o = o.parent; if (o) return o; }
    return null;
  }
  function choose(o) {
    if (o === hovered) return;
    hovered = o; interacted = true; canvas.style.cursor = o ? "pointer" : "default";
    if (o) { o.userData.pulse = 0.14; say(sayOf(o), o.userData.pose); }
  }
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect(); mouse.px = e.clientX; mouse.py = e.clientY; mouse.inside = true;
    mouse.x = (e.clientX - r.left) / r.width * 2 - 1; mouse.y = -((e.clientY - r.top) / r.height * 2 - 1);
    if (e.pointerType === "mouse") choose(pickAt(e.clientX, e.clientY));
  });
  addEventListener("pointermove", (e) => { mouse.px = e.clientX; mouse.py = e.clientY; mouse.seen = true; }, { passive: true });
  document.documentElement.addEventListener("mouseleave", () => { mouse.seen = false; });
  canvas.addEventListener("pointerleave", () => { mouse.inside = false; hovered = null; canvas.style.cursor = "default"; });
  canvas.addEventListener("click", (e) => {
    const o = pickAt(e.clientX, e.clientY);
    if (!o) return;
    const link = linkOf(o);
    if (canHover) { if (link) openLink(link); else { hovered = null; choose(o); } return; }
    // touch: the first tap shows the line, a second tap on the same icon opens it
    if (link && tapped === o) { tapped = null; openLink(link); return; }
    tapped = o; clearTimeout(tapTimer); tapTimer = setTimeout(() => { tapped = null; }, 4500);
    hovered = null; choose(o);
  });

  /* ---------- loop ---------- */
  const lerp = (a, b, k) => a + (b - a) * Math.min(1, k);
  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  const ARM = { idle: [-0.28, 0.28], wave: [-0.3, 2.4], pointL: [-2.0, 0.28], pointR: [-0.28, 2.0] };
  const g = { x: 0, y: 0 }, arm = { l: -0.28, r: 0.28 };
  let t = 0, last = performance.now(), blinkAt = 2, raf = 0, tiltX = 0, tiltY = 0, first = true;

  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; t += dt;
    const rect = hero.getBoundingClientRect(), sp = Math.max(0, Math.min(1, -rect.top / rect.height));
    // the island turns AWAY from the pointer: pointer right -> island turns left (measured from the island's own screen position)
    island.updateWorldMatrix(true, false); v.setFromMatrixPosition(island.matrixWorld).project(cam);
    const ix = (v.x * 0.5 + 0.5) * W, iy = (-v.y * 0.5 + 0.5) * H;
    let dx = 0, dy = 0;
    if (mouse.seen) { dx = ((mouse.px - rect.left) - ix) / (W * 0.5); dy = ((mouse.py - rect.top) - iy) / (H * 0.5); }
    dx = Math.max(-1, Math.min(1, dx)); dy = Math.max(-1, Math.min(1, dy));
    tiltY = lerp(tiltY, -dx * 0.6, dt * 3.5); tiltX = lerp(tiltX, -dy * 0.2, dt * 3.5);
    island.rotation.set(tiltX + sp * 0.12, tiltY, 0);
    island.position.y = baseY + Math.sin(t * 0.9) * 0.12 + sp * 0.9;
    cam.position.set(0, CAM_Y, 12); cam.lookAt(0, 0.7, 0);

    props.forEach((p) => {
      if (p === me) return;
      p.userData.pulse = Math.max(0, (p.userData.pulse || 0) - dt * 0.5);
      p.scale.setScalar(lerp(p.scale.x, (p === hovered ? 1.1 : 1) + p.userData.pulse, dt * 10));
    });
    icons.forEach((m) => { const b = m.userData.base, ph = m.userData.ph; m.quaternion.copy(cam.quaternion); m.position.set(b[0] * spread + Math.sin(t * 0.45 + ph) * 0.18, b[1] + Math.sin(t * 1.3 + ph) * 0.14, b[2] + Math.cos(t * 0.45 + ph) * 0.12); });
    clouds.forEach((c) => { c.position.x += c.userData.speed * dt; if (c.position.x > 11) c.position.x = -11; });
    sparks.forEach((m) => { const u = m.userData; m.position.y += u.sp * dt; if (m.position.y > 4.8) m.position.y = -1.2; m.material.opacity = 0.35 + 0.5 * Math.abs(Math.sin(t * 1.4 + u.ph)); });
    cloth.rotation.y = Math.sin(t * 3) * 0.22; cloth.position.z = Math.sin(t * 3 + 1) * 0.04;
    playTri.position.y = 2.05 + Math.sin(t * 2) * 0.08; playTri.rotation.x = Math.PI / 2 + Math.sin(t * 1.5) * 0.15;
    pscr.material.color.setScalar(0.93 + 0.07 * Math.sin(t * 2.4));

    // the guide: gaze, blink, talk, pose, hop
    me.updateWorldMatrix(true, false); v.setFromMatrixPosition(me.matrixWorld).project(cam);
    const csx = (v.x * 0.5 + 0.5) * W, csy = (-v.y * 0.5 + 0.5) * H;
    let gx = 0, gy = 0;
    if (hovered && hovered !== me) { v2.setFromMatrixPosition(hovered.matrixWorld).project(cam); gx = ((v2.x * 0.5 + 0.5) * W - csx) / 380; gy = ((-v2.y * 0.5 + 0.5) * H - csy) / 380; }
    else if (mouse.seen) { const r = canvas.getBoundingClientRect(); gx = ((mouse.px - r.left) - csx) / 420; gy = ((mouse.py - r.top) - csy) / 420; }
    gx = Math.max(-1, Math.min(1, gx)); gy = Math.max(-1, Math.min(1, gy));
    g.x = lerp(g.x, gx, dt * 7); g.y = lerp(g.y, gy, dt * 7);
    hop = Math.min(1, hop + dt * 2.6);
    me.position.y = ME_Y + Math.sin(t * 1.7) * 0.03 + Math.sin(hop * Math.PI) * 0.18; me.rotation.y = g.x * 0.5; me.rotation.x = g.y * 0.2;
    torso.scale.y = 0.92 + Math.sin(t * 1.7) * 0.014; head.position.y = 0.46 + Math.sin(t * 1.7) * 0.008; head.rotation.set(g.y * 0.12, g.x * 0.25, 0);
    eyes.forEach((e) => { e.p.position.x = g.x * 0.05; e.p.position.y = -g.y * 0.05; e.sp.position.x = 0.032 + g.x * 0.05; e.sp.position.y = 0.04 - g.y * 0.05; });
    if (t > blinkAt) { eyes.forEach((e) => e.g.scale.setY(0.12)); if (t > blinkAt + 0.12) { eyes.forEach((e) => e.g.scale.setY(1)); blinkAt = t + 2.2 + Math.random() * 3; } }
    smile.visible = !guide.talking; mouth.visible = guide.talking;
    mouth.scale.y = lerp(mouth.scale.y, 0.4 + Math.abs(Math.sin(t * 17)) * 0.5, dt * 20);
    brows.forEach((b) => { b.position.y = lerp(b.position.y, BROW_Y + (guide.talking ? 0.05 + Math.sin(t * 9) * 0.015 : 0), dt * 10); });
    let pose = guide.pose;
    if (pose === "point") { let left = false; if (hovered) { v2.setFromMatrixPosition(hovered.matrixWorld).project(cam); left = (v2.x * 0.5 + 0.5) * W < csx; } pose = left ? "pointL" : "pointR"; }
    const P = ARM[pose] || ARM.idle;
    arm.l = lerp(arm.l, P[0] + (pose === "pointL" ? Math.sin(t * 3) * 0.08 : 0), dt * 8);
    arm.r = lerp(arm.r, P[1] + (pose === "wave" ? Math.sin(t * 9) * 0.35 : pose === "pointR" ? Math.sin(t * 3) * 0.08 : Math.sin(t * 1.7) * 0.04), dt * 8);
    armL.rotation.z = arm.l; armR.rotation.z = arm.r;

    // bubble follows the head
    headAnchor.updateWorldMatrix(true, false); v.setFromMatrixPosition(headAnchor.matrixWorld).project(cam);
    const hx = (v.x * 0.5 + 0.5) * W, hy = (-v.y * 0.5 + 0.5) * H, bw = bubble.offsetWidth, bh = bubble.offsetHeight;
    const left = Math.max(10, Math.min(W - bw - 10, hx - bw / 2));
    bubble.style.transform = "translate(" + left + "px," + Math.max(78, hy - bh - 16) + "px)";
    bubble.style.setProperty("--tail", Math.max(18, Math.min(bw - 18, hx - left)) + "px");

    renderer.render(scene, cam);
    if (first) { first = false; hero.classList.add("ready"); }
    raf = requestAnimationFrame(frame);
  }
  const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };
  new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? run() : halt())), { threshold: 0.02 }).observe(hero);
  document.addEventListener("visibilitychange", () => (document.hidden ? halt() : run()));

  applyHidden();
  setTimeout(() => say(cfg().intro, "wave"), 900);
  setTimeout(() => { if (!interacted) say(cfg().idle, "idle"); }, 9500);
  run();
})();
