/**
 * Motion and guidance layer used by index.html.
 *  - Guide: a small cursor-following face with quick tips (per element, and one line per section).
 *  - Page motion: scroll progress, staggered reveals, count-up numbers, game-icon marquee, drifting shapes, card tilt.
 * Tip texts come from window.SITE_DATA (tips.sections, stats[].tip, caseStudies[].tip). Everything is skipped for reduced motion,
 * and the tips never run on touch screens (no cursor there; the hero guide covers taps).
 */
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const data = () => (window.Site && window.Site.data) || window.SITE_DATA || {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- guide on/off (shared with the hero guide) ---------- */
  const KEY = "portfolio-guide-hidden";
  const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } };
  const Guide = {
    hidden: read(),
    set(v) {
      this.hidden = !!v;
      try { localStorage.setItem(KEY, this.hidden ? "1" : "0"); } catch (e) { /* private mode */ }
      document.body.classList.toggle("guide-off", this.hidden);
      window.dispatchEvent(new CustomEvent("guidechange", { detail: this.hidden }));
    }
  };
  document.body.classList.toggle("guide-off", Guide.hidden);
  window.Guide = Guide;

  /* ---------- scroll progress ---------- */
  const bar = document.createElement("div"); bar.className = "progress"; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);

  /* ---------- floating guide switch ---------- */
  const fab = document.createElement("button");
  fab.type = "button"; fab.className = "guide-fab";
  const fabLabel = () => { fab.textContent = Guide.hidden ? "Show tips" : "Hide tips"; fab.setAttribute("aria-pressed", String(Guide.hidden)); };
  fab.addEventListener("click", () => Guide.set(!Guide.hidden));
  addEventListener("guidechange", fabLabel); fabLabel();
  if (fine) document.body.appendChild(fab);

  /* ---------- cursor guide ---------- */
  const platformName = (p) => {
    const u = (p && p.url) || "";
    if (p && p.platform && p.platform !== "auto") return { ios: "App Store", android: "Google Play", steam: "Steam" }[p.platform] || "store";
    return /apple\.com/.test(u) ? "App Store" : /google\.com/.test(u) ? "Google Play" : /steampowered/.test(u) ? "Steam" : "store";
  };
  const idx = (el) => [...el.parentNode.children].indexOf(el);
  const RESOLVERS = [
    [".sitem", (el) => (data().stats || [])[idx(el)]?.tip],
    [".feature-card, .project-card", (el) => {
      const title = $("h3", el)?.textContent.trim();
      const p = (data().projects || []).find((x) => x.title === title);
      if (!p) return null;
      return `${p.title}${p.studio ? " · " + p.studio : ""}${p.tag ? " (" + p.tag.toLowerCase() + ")" : ""}. Opens its ${platformName(p)} page.`;
    }],
    [".case", (el) => { const c = (data().caseStudies || [])[$$(".case").indexOf(el)]; return (c && c.tip) || "Use the buttons to see it live."; }],
    [".range-card", (el) => (data().range && data().range.items || [])[idx(el)]?.tip],
    [".job", () => "The full details are in my CV."],
    [".video-card", () => "Click to play it right here."],
    [".demo", () => "Tap the phone to play the ad."],
    [".contact-item", (el) => { const h = el.getAttribute("href") || ""; return /^mailto/.test(h) ? "Click to write me an email." : /linkedin/.test(h) ? "Opens my LinkedIn." : null; }],
    [".btn, .hbtn", (el) => { const t = el.textContent; return /CV/i.test(t) ? "Opens my CV as a PDF." : /more experience/i.test(t) ? "Opens my full CV." : /Creatives/i.test(t) ? "Jumps to my creatives." : /See my work/i.test(t) ? "Jumps to my highlights." : null; }]
  ];
  const tipFor = (target) => {
    for (const [sel, fn] of RESOLVERS) { const el = target.closest(sel); if (el) { const t = fn(el); if (t) return t; } }
    return null;
  };
  const sectionTip = (id) => ((data().tips || {}).sections || {})[id] || null;

  if (fine) {
    const cg = document.createElement("div");
    cg.className = "cg"; cg.setAttribute("aria-hidden", "true");
    cg.innerHTML = '<span class="cg-face"><i></i><i></i></span><span class="cg-text"></span>';
    document.body.appendChild(cg);
    const textEl = $(".cg-text", cg), eyes = $$(".cg-face i", cg);
    let tx = -200, ty = -200, x = -200, y = -200, lastX = 0, lastY = 0, kind = "", lastSec = null, hideT = 0;

    const show = (text, k) => {
      if (textEl.textContent !== text) { textEl.textContent = text; cg.classList.remove("pop"); void cg.offsetWidth; cg.classList.add("pop"); }
      kind = k; cg.classList.add("talk");
    };
    const hideText = () => { kind = ""; cg.classList.remove("talk"); };

    addEventListener("pointermove", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      tx = e.clientX + 16; ty = e.clientY + 16;
      const t = e.target;
      if (!(t instanceof Element)) return;
      const off = Guide.hidden || t.closest("#hero, .dv-panel, .topnav, .topbar, .modal, .guide-fab, input, textarea, select");
      cg.classList.toggle("on", !off);
      if (off) { hideText(); lastSec = null; return; }
      cg.classList.toggle("flip", e.clientX > innerWidth - 330);
      const tip = tipFor(t);
      const sec = (t.closest("section[id]") || {}).id || null;
      if (tip) { clearTimeout(hideT); show(tip, "el"); lastSec = sec; return; }
      if (sec !== lastSec) {
        lastSec = sec;
        const st = sectionTip(sec);
        clearTimeout(hideT);
        if (st) { show(st, "sec"); hideT = setTimeout(hideText, 3400); } else hideText();
      } else if (kind === "el") hideText();
    }, { passive: true });
    document.documentElement.addEventListener("mouseleave", () => { cg.classList.remove("on"); hideText(); });
    addEventListener("guidechange", (e) => { if (e.detail) { cg.classList.remove("on"); hideText(); } });

    const tick = () => {
      const k = reduce ? 1 : 0.2;
      x += (tx - x) * k; y += (ty - y) * k;
      const vx = clamp((tx - x) * 0.12, -2.2, 2.2), vy = clamp((ty - y) * 0.12, -2.2, 2.2);
      cg.style.transform = `translate(${x}px, ${y}px)`;
      eyes.forEach((el) => { el.style.transform = `translate(${vx}px, ${vy}px)`; });
      requestAnimationFrame(tick);
    };
    tick();
  }

  /* ---------- card tilt (follows the pointer over a card) ---------- */
  if (fine && !reduce) {
    const TILT = ".feature-card, .project-card, .case, .mk-card, .range-card, .sitem, .skill-group, .contact-item, .video-card, .demo, .block";
    let active = null;
    const reset = (el) => { if (el) { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); el.classList.remove("tilting"); } };
    addEventListener("pointermove", (e) => {
      const el = e.target instanceof Element ? e.target.closest(TILT) : null;
      if (el !== active) { reset(active); active = el; }
      if (!el) return;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      const max = r.width > 520 ? 1.6 : 5;
      el.classList.add("tilting");
      el.style.setProperty("--ry", (px * max).toFixed(2) + "deg");
      el.style.setProperty("--rx", (-py * max).toFixed(2) + "deg");
    }, { passive: true });
    document.documentElement.addEventListener("mouseleave", () => { reset(active); active = null; });
  }

  /* ---------- hooks that run after every render of the page ---------- */
  const countUp = (el) => {
    const m = /^(\d+(?:\.\d+)?)(.*)$/.exec(el.dataset.final || "");
    if (!m) return;
    const target = parseFloat(m[1]), dec = (m[1].split(".")[1] || "").length, suffix = m[2], start = performance.now(), dur = 1100;
    const step = (now) => {
      const p = clamp((now - start) / dur, 0, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * e).toFixed(dec) + suffix;
      if (p < 1) requestAnimationFrame(step); else el.textContent = el.dataset.final;
    };
    requestAnimationFrame(step);
  };
  const counted = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { counted.unobserve(e.target); countUp(e.target); } }), { threshold: 0.6 });

  function afterRender() {
    // headings and cards ease in, one after another inside a grid
    $$(".section-head, .about-grid > *, .feature-card, .project-card, .contact-item, .mk-card, .case, .range-card").forEach((el) => el.classList.add("reveal"));
    $$(".grid, .games, .project-grid, .featured, .range, .skill-groups, .mk-grid, .video-grid, .contact-grid, .cases, .blocks, .phone-grid").forEach((g) => {
      [...g.children].forEach((c, i) => { c.style.transitionDelay = Math.min(i, 9) * 55 + "ms"; });
    });

    // numbers count up when they come into view
    if (!reduce) $$(".sitem b").forEach((b) => { if (!b.dataset.final) { b.dataset.final = b.textContent; counted.observe(b); } });

    // a marquee of the game icons
    const stats = $("#stats");
    const projects = (data().projects || []).filter((p) => p.image);
    if (stats && projects.length > 5 && !$(".marquee", stats)) {
      const icons = projects.map((p) => `<img src="${p.image}" alt="" loading="lazy" width="56" height="56">`).join("");
      const m = document.createElement("div");
      m.className = "marquee"; m.setAttribute("aria-hidden", "true");
      m.innerHTML = `<div class="marquee-track">${icons}${icons}</div>`;
      stats.appendChild(m);
    }

    // soft shapes drifting behind each section (parallax on scroll)
    $$("main .section, .subpage .section").forEach((sec, i) => {
      if ($(".deco", sec)) return;
      [["ring", 6 + (i % 3) * 3, 14, 0.06], ["blob", 70 + (i % 2) * 14, 58, -0.04], ["dot", 22 + (i % 4) * 20, 82, 0.08]].forEach(([cls, left, top, speed]) => {
        const d = document.createElement("span");
        d.className = "deco " + cls; d.dataset.speed = speed; d.setAttribute("aria-hidden", "true");
        d.style.left = left + "%"; d.style.top = top + "%";
        sec.prepend(d);
      });
    });
    if (!window.Site) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
      $$(".reveal:not(.in)").forEach((el) => (reduce ? el.classList.add("in") : io.observe(el)));
    }
    onScroll();
    setTimeout(onScroll, 1200);
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const h = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${h > 0 ? clamp(scrollY / h, 0, 1) : 0})`;
      const hero = $("#hero");
      fab.classList.toggle("show", scrollY > (hero ? hero.offsetHeight * 0.7 : 200));
      // safety net: anything already on screen is revealed even if the IntersectionObserver never reports it
      $$(".reveal:not(.in)").forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < innerHeight * 0.95 && r.bottom > 0) el.classList.add("in"); });
      if (reduce) return;
      $$(".deco").forEach((d) => {
        const sec = d.parentElement.getBoundingClientRect();
        d.style.translate = `0 ${((sec.top + sec.height / 2 - innerHeight / 2) * parseFloat(d.dataset.speed)).toFixed(1)}px`;
      });
    });
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);

  window.Motion = { afterRender };
  onScroll();
})();
