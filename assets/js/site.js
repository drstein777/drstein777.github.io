/**
 * Renders the portfolio from window.SITE_DATA (data/site-data.js).
 * Dev mode (?dev) lazy-loads assets/js/dev.js, which edits the data live and saves it back.
 */
(function () {
  "use strict";

  const DEV_FLAG = "portfolio-dev";
  const DRAFT_KEY = "portfolio-draft";
  
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => (/^(#[\w-]+$|https?:|mailto:|tel:|assets\/|showcase\/|[\w-]+\.html|\.?\/?[\w-]+\/)/i.test(u || "") ? u : "#");
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* private mode */ } }
  };

  /* ---------- dev flag ---------- */
  const qs = new URLSearchParams(location.search);
  if (qs.has("dev")) {
    if (qs.get("dev") === "0") store.del(DEV_FLAG); else store.set(DEV_FLAG, "1");
  }
  const devOn = () => store.get(DEV_FLAG) === "1";

  /* ---------- data ---------- */
  const loadData = () => {
    let data = window.SITE_DATA || {};
    if (devOn()) {
      try {
        const draft = JSON.parse(store.get(DRAFT_KEY) || "null");
        if (draft) data = draft;
      } catch (e) { /* ignore broken draft */ }
    }
    return data;
  };

  const detectPlatform = (p) => {
    if (p.platform && p.platform !== "auto") return p.platform;
    const u = p.url || "";
    if (/apps\.apple\.com/.test(u)) return "ios";
    if (/play\.google\.com/.test(u)) return "android";
    if (/steampowered\.com/.test(u)) return "steam";
    return "web";
  };
  const PLATFORMS = {
    ios: { label: "iOS", icon: "bxl-apple" },
    android: { label: "Android", icon: "bxl-play-store" },
    steam: { label: "Steam", icon: "bxl-steam" },
    web: { label: "Web", icon: "bx-link" }
  };

  /* ---------- section renderers ---------- */
  const sectionHead = (title, sub) =>
    `<div class="section-head"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ""}</div>`;

  const mark = (t) => esc(t).replace(/\*([^*]+)\*/g, "<span>$1</span>");

  const creativeVideos = (d) => (d.showcase || []).filter((i) => i.type === "video");

  const renderHero = (d) => {
    const h = d.hero || {};
    const p = d.profile || {};
    $("#hero-copy").innerHTML = `
      <span class="hchip">${esc(h.chip || p.title)}</span>
      ${h.now ? `<span class="hnow"><i class="bx bx-lock-alt"></i>${esc(h.now)}</span>` : ""}
      <h1>${mark(h.title || p.name || "")}</h1>
      ${h.lead ? `<p class="hlead">${esc(h.lead)}</p>` : ""}
      <div class="hcta">
        <a class="hbtn primary" href="#work">See my work</a>
        ${creativeVideos(d).length ? `<a class="hbtn" href="#creatives">Creatives</a>` : ""}
        ${p.cv ? `<a class="hbtn" href="${esc(p.cv)}" download>Download CV</a>` : ""}
      </div>`;
    $("#brand").textContent = p.name || "Portfolio";
    const who = $("#bubble .who"); if (who && p.name) who.textContent = p.name.split(" ")[0];
  };

  const renderStats = (d) => {
    const stats = d.stats || [];
    const pub = d.publishers || {};
    const el = $("#stats");
    el.hidden = !stats.length;
    el.innerHTML = `<div class="grid">${stats.map((s) => `<div class="sitem reveal"><b class="${/^\d/.test(s.value) ? "" : "txt"}">${esc(s.value)}</b><span>${esc(s.label)}</span></div>`).join("")}</div>
      ${(pub.items || []).length ? `<div class="publine">${esc(pub.label)}: ${pub.items.map((i) => `<span class="chip">${esc(i)}</span>`).join("")}</div>` : ""}`;
  };

  const renderAbout = (d) => {
    const a = d.about || {};
    $("#about").innerHTML = `<div class="section-inner">
      ${sectionHead(a.heading || "About me")}
      <div class="about-text solo">${(a.paragraphs || []).map((t) => `<p>${esc(t)}</p>`).join("")}</div></div>`;
  };

  const renderEducation = (d) => {
    const edu = d.education || [];
    const langs = d.languages || [];
    $("#education").innerHTML = `<div class="section-inner">
      ${sectionHead("Education & languages")}
      <div class="edu-grid">
        ${edu.length ? `<div class="about-aside reveal"><h3>Education</h3><ul>${edu.map((e) => `<li><b>${esc(e.title)}</b><small>${esc([e.org, e.detail, e.year].filter(Boolean).join(" · "))}</small></li>`).join("")}</ul></div>` : ""}
        ${langs.length ? `<div class="about-aside reveal"><h3>Languages</h3><ul>${langs.map((l) => `<li><b>${esc(l.name)}</b><small>${esc(l.level)}</small></li>`).join("")}</ul></div>` : ""}
      </div></div>`;
  };

  const renderExperience = (d) => {
    const all = d.experience || [];
    const shownCount = Math.max(1, parseInt(d.experienceShown, 10) || 1);
    const jobs = all.slice(0, shownCount);
    const cv = (d.profile || {}).cv;
    $("#experience").innerHTML = `<div class="section-inner">
      ${sectionHead("Experience", all.length > jobs.length ? "What I'm doing now. Everything before it is in my CV." : "Where I've worked and what I shipped there.")}
      <div class="timeline">${jobs.map((j) => {
        const hl = j.highlights || [];
        return `<article class="job reveal ${hl.length ? "" : "compact"}">
          <div class="job-head">
            <div><h3>${esc(j.role)}${j.kind && j.kind !== "Full-time" ? `<span class="tag">${esc(j.kind)}</span>` : ""}</h3>
              <div class="job-company"><b>${esc(j.company)}</b>${j.place ? ` · ${esc(j.place)}` : ""}</div></div>
            <div class="job-period">${esc(j.period)}</div>
          </div>
          ${j.spotlight ? `<p class="spot"><i class="bx bx-lock-alt"></i><span>${esc(j.spotlight)}</span></p>` : ""}
          ${j.summary ? `<p class="job-summary">${esc(j.summary)}</p>` : ""}
          ${hl.length ? `<ul>${hl.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
        </article>`;
      }).join("")}</div>
      ${cv && all.length > jobs.length ? `<p class="exp-cv"><a class="btn btn-solid" href="${esc(cv)}" target="_blank" rel="noopener"><i class="bi bi-file-earmark-text"></i> See more experience</a></p>` : ""}</div>`;
  };

  const renderWork = (d) => {
    const cases = d.caseStudies || [];
    const r = d.range || {};
    $("#work").innerHTML = `<div class="section-inner">
      ${sectionHead("Highlights", "Recent work I'm proudest of.")}
      <div class="cases">${cases.map((c, i) => `<article class="case reveal">
        <div class="case-art ${c.tone === "dark" ? "dark" : c.tone === "blue" ? "alt" : c.tone === "coral" ? "" : i % 2 ? "alt" : ""}">${c.loop ? `<video data-loop src="${esc(safeUrl(c.loop))}" poster="${esc(c.loopPoster || "")}" muted loop playsinline preload="none" aria-label="${esc(c.title)} gameplay"></video><img class="case-badge" src="${esc(c.icon)}" alt="" width="64" height="64">` : c.image ? `<img src="${esc(c.image)}" alt="${esc(c.title)}" loading="lazy">` : c.icon ? `<img class="case-icon" src="${esc(c.icon)}" alt="${esc(c.title)} icon" loading="lazy" width="132" height="132">` : `<i class="bx ${esc(c.glyph || (i % 2 ? "bx-bullseye" : "bx-bus"))}"></i>`}
          ${c.tag ? `<span class="case-tag">${esc(c.tag)}</span>` : ""}</div>
        <div class="case-body">
          <div class="case-org">${esc(c.org)}</div>
          <h3>${esc(c.title)}</h3>
          <div class="case-role">${esc(c.role)}</div>
          <p>${esc(c.summary)}</p>
          <ul>${(c.points || []).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
          ${(c.links || []).length ? `<div class="case-links">${c.links.map((l) => { const [label, url] = l.split("|").map((x) => x.trim()); return url ? `<a class="btn btn-outline" href="${esc(safeUrl(url))}" ${/^https?:/i.test(url) ? 'target="_blank" rel="noopener"' : ""}>${esc(label)} <i class="bi ${/^https?:/i.test(url) ? "bi-box-arrow-up-right" : "bi-arrow-right"}"></i></a>` : ""; }).join("")}</div>` : ""}
          ${(c.chips || []).length ? `<div class="case-chips"><small>${esc(c.chipsLabel)}</small><div class="chips">${c.chips.map((x) => `<span class="chip">${esc(x)}</span>`).join("")}</div></div>` : ""}
        </div></article>`).join("")}</div>
      ${(r.items || []).length ? `<div class="range-head"><h3>${esc(r.heading)}</h3>${r.sub ? `<p>${esc(r.sub)}</p>` : ""}</div>
      <div class="range">${r.items.map((x) => `<div class="range-card reveal"><i class="bx ${esc(x.icon)}"></i><h4>${esc(x.title)}</h4><p>${esc(x.text)}</p>
        <div class="chips">${(x.tags || []).map((t) => `<span class="chip">${esc(t)}</span>`).join("")}</div></div>`).join("")}</div>` : ""}
    </div>`;
  };

  const ytId = (v) => { const m = String(v || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})|^([\w-]{11})$/); return m ? m[1] || m[2] : null; };
  const posterOf = (it) => (it && (it.poster || (ytId(it.src) ? `https://img.youtube.com/vi/${ytId(it.src)}/hqdefault.jpg` : ""))) || "";

  /* Creative videos (data.showcase, type "video"): local .mp4 files or YouTube links, played in place. */
  const renderCreatives = (d) => {
    const vids = creativeVideos(d);
    const c = d.creatives || {};
    const ratio = (r) => (/^\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?$/.test(r || "") ? ` style="aspect-ratio:${r}"` : "");
    $("#creatives").innerHTML = `<div class="section-inner">
      ${sectionHead(c.heading || "Creatives", c.sub)}
      <div class="video-grid ${vids.every((v) => v.orientation === "portrait") ? "portrait-grid" : ""}">${vids.map((v, i) => `<figure class="video-card reveal ${v.orientation === "portrait" ? "is-portrait" : ""}">
        <div class="video-frame" data-i="${i}"${ratio(v.ratio)}><button type="button" aria-label="Play ${esc(v.title)}">${posterOf(v) ? `<img src="${esc(posterOf(v))}" alt="" loading="lazy">` : ""}<span class="play"><i class="bx bx-play"></i></span></button></div>
        <figcaption><h3>${esc(v.title)}</h3>${v.desc ? `<p>${esc(v.desc)}</p>` : ""}</figcaption></figure>`).join("")}</div></div>`;
  };

  const renderSkills = (d) => {
    $("#skills").innerHTML = `<div class="section-inner">
      ${sectionHead("Skills & tools", "What I use day to day.")}
      <div class="skill-groups">${(d.skills || []).map((g) => `<div class="skill-group reveal">
        <h3>${esc(g.group)}</h3><div class="chips">${(g.items || []).map((i) => `<span class="chip">${esc(i)}</span>`).join("")}</div></div>`).join("")}</div></div>`;
  };

  const state = { filter: "all", showFilter: "all", expanded: false, typed: null, rendered: false };

  // Games already told as a highlight are not repeated; the section returns by itself when other games are added to the data.
  const extraProjects = (d) => {
    const told = new Set((d.caseStudies || []).map((c) => c.title));
    return (d.projects || []).filter((p) => p.status !== "archived" && !told.has(p.title));
  };

  const renderProjects = (d) => {
    // Games whose store page is gone are marked "archived" in the data and left out here.
    const live = extraProjects(d).map((p) => ({ ...p, _platform: detectPlatform(p) }));
    const intro = d.projectsIntro || {};
    const featured = live.filter((p) => p.featured);
    const rest = live.filter((p) => !p.featured);
    const badge = (p) => { const pl = PLATFORMS[p._platform] || PLATFORMS.web; return `<span class="badge ${esc(p._platform)}"><i class="bx ${pl.icon}"></i>${pl.label}</span>${p.tag ? `<span class="badge tag">${esc(p.tag)}</span>` : ""}`; };
    const img = (p) => `<img src="${esc(p.image)}" alt="${esc(p.title)} icon" loading="lazy" width="84" height="84">`;

    $("#projects").innerHTML = `<div class="section-inner">
      ${sectionHead(intro.heading || "Some of my newest selected projects", intro.sub || "")}
      ${featured.length ? `<div class="featured">${featured.map((p) => `<a class="feature-card" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener">
        ${img(p).replace('width="84" height="84"', 'width="96" height="96"')}
        <div><div class="feature-label">Featured</div><h3>${esc(p.title)}</h3>
        ${p.blurb ? `<p>${esc(p.blurb)}</p>` : ""}${badge(p)}</div></a>`).join("")}</div>` : ""}
      <div class="project-grid">${rest.map((p) => `<a class="project-card" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener">
        ${img(p)}<h3>${esc(p.title)}</h3>${p.studio ? `<small>${esc(p.studio)}</small>` : ""}${badge(p)}</a>`).join("")}</div>
    </div>`;
  };

  const renderVideos = (d) => {
    const vids = d.videos || [];
    $("#videos").innerHTML = `<div class="section-inner">
      ${sectionHead("Gameplay videos", "Trailers and gameplay of games I developed.")}
      <div class="video-grid">${vids.map((v) => `<div class="video-card reveal">
        <div class="video-frame"><button type="button" data-video="${esc(v.youtubeId)}" aria-label="Play ${esc(v.title)}">
          <img src="https://img.youtube.com/vi/${esc(v.youtubeId)}/hqdefault.jpg" alt="" loading="lazy"><span class="play"><i class="bx bx-play"></i></span></button></div>
        <h3>${esc(v.title)}</h3></div>`).join("")}</div></div>`;
  };

  // Delegated once (the section element survives re-renders), so restored buttons keep working.
  const setupVideoPlayback = () => {
    $("#videos").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-video]");
      if (!btn) return;
      // Only one video plays at a time: restore every other card first.
      $$("#videos .video-frame iframe").forEach((f) => { f.parentElement.innerHTML = f.parentElement.dataset.html; });
      const frame = btn.parentElement;
      frame.dataset.html = frame.innerHTML;
      frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${esc(btn.dataset.video)}?autoplay=1" title="${esc(btn.getAttribute("aria-label"))}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    });
    $("#creatives").addEventListener("click", (e) => {
      const btn = e.target.closest(".video-frame button");
      if (!btn) return;
      // One video at a time.
      $$("#creatives .video-frame video, #creatives .video-frame iframe").forEach((m) => { const fr = m.parentElement; fr.innerHTML = fr.dataset.html; });
      const frame = btn.parentElement;
      const v = creativeVideos(window.Site.data || {})[+frame.dataset.i];
      if (!v) return;
      frame.dataset.html = frame.innerHTML;
      const id = ytId(v.src);
      frame.innerHTML = id
        ? `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`
        : `<video src="${esc(safeUrl(v.src))}" controls autoplay playsinline></video>`;
    });
  };

  const readable = (u) => { let s = String(u || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""); try { s = decodeURIComponent(s); } catch (e) { /* keep as is */ } return s; };

  const renderContact = (d) => {
    const p = d.profile || {};
    const item = (icon, label, value, href) => {
      const inner = `<i class="bi ${icon}"></i><div><small>${label}</small><b>${esc(value)}</b></div>`;
      return href ? `<a class="contact-item" href="${esc(href)}">${inner}</a>` : `<div class="contact-item">${inner}</div>`;
    };
    $("#contact").innerHTML = `<div class="section-inner">
      ${sectionHead((d.contact || {}).heading || "Let's work together", (d.contact || {}).sub)}
      <div class="contact-grid">
        ${p.email ? item("bi-envelope", "Email", p.email, `mailto:${p.email}`) : ""}
        ${(p.social || []).filter((s) => /linkedin/i.test(s.label)).map((s) => item("bi-linkedin", "LinkedIn", readable(s.url), s.url)).join("")}
        ${p.location ? item("bi-geo-alt", "Location", p.location) : ""}
        ${p.showPhone && p.phone ? item("bi-phone", "Phone", p.phone, `tel:${p.phone.replace(/\s/g, "")}`) : ""}
      </div>
      <div class="contact-cta">
        ${p.cv ? `<a class="btn btn-solid" href="${esc(p.cv)}" download><i class="bi bi-download"></i> Download CV</a>
        <a class="btn btn-outline" href="${esc(p.cv)}" target="_blank" rel="noopener"><i class="bi bi-eye"></i> Preview CV</a>` : ""}
        <div class="contact-social">${(p.social || []).map((s) => `<a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener" aria-label="${esc(s.label)}"><i class="bx ${esc(s.icon)}"></i></a>`).join("")}</div>
      </div></div>`;
    $("#footer").textContent = `© ${new Date().getFullYear()} ${p.name || ""}`;
  };

  /* ---------- page wiring ---------- */
  const setMeta = (d) => {
    const p = d.profile || {};
    document.title = `${p.name || "Portfolio"} | ${p.title || ""}`.replace(/ \| $/, "");
    const m = $('meta[name="description"]');
    if (m && p.seo) m.setAttribute("content", p.seo);
  };

  const hideEmptySections = (d) => {
    const has = { work: (d.caseStudies || []).length, creatives: creativeVideos(d).length, education: (d.education || []).length + (d.languages || []).length, experience: (d.experience || []).length, skills: (d.skills || []).length, projects: extraProjects(d).length, videos: d.showVideos === false ? 0 : (d.videos || []).length };
    Object.entries(has).forEach(([id, n]) => {
      $("#" + id).hidden = !n;
      const link = $(`[data-nav="${id}"]`);
      if (link) link.hidden = !n;
    });
    // keep the two section backgrounds alternating whatever is hidden
    $$("#main > .section").filter((s) => !s.hidden).forEach((s, i) => s.classList.toggle("alt", i % 2 === 1));
  };

  // Gameplay loops in the highlight cards play only while they are on screen.
  const setupLoops = () => {
    const vids = $$("video[data-loop]");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { const p = e.target.play(); if (p) p.catch(() => {}); } else e.target.pause(); }), { threshold: 0.35 });
    vids.forEach((v) => { v.muted = true; io.observe(v); });
  };

  const observeReveals = () => {
    const els = $$(".reveal:not(.in)");
    if (state.rendered || !("IntersectionObserver" in window)) { els.forEach((el) => el.classList.add("in")); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    els.forEach((el) => io.observe(el));
  };

  const render = (data) => {
    window.Site.data = data;
    setMeta(data);
    renderHero(data);
    renderStats(data);
    renderAbout(data);
    renderWork(data);
    renderCreatives(data);
    renderExperience(data);
    renderSkills(data);
    renderProjects(data);
    renderEducation(data);
    renderVideos(data);
    renderContact(data);
    hideEmptySections(data);
    if (window.Motion) window.Motion.afterRender();
    observeReveals();
    setupLoops();
    state.rendered = true;
  };

  const setupChrome = () => {
    const nav = $("#topnav"), btn = $("#menuBtn");
    const setMenu = (open) => {
      document.body.classList.toggle("menu-open", open);
      btn.setAttribute("aria-expanded", open);
      btn.firstElementChild.className = open ? "bi bi-x" : "bi bi-list";
    };
    btn.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-open")));
    $("#navbar").addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("click", (e) => {
      if (document.body.classList.contains("menu-open") && !e.target.closest("#topnav")) setMenu(false);
    });

    // Scroll spy
    const links = $$("#navbar a[data-nav]");
    const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((l) => l.classList.toggle("active", l.dataset.nav === e.target.id));
    }), { rootMargin: "-40% 0px -55% 0px" });
    $$("#hero, main > section").forEach((sec) => spy.observe(sec));

    const top = $(".back-to-top");
    const onScroll = () => {
      nav.classList.toggle("scrolled", window.scrollY > 40);
      top.classList.toggle("active", window.scrollY > 400);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  };

  /* The island needs WebGL. Skip it for reduced motion, data saver or very low memory; the hero copy works without it. */
  const webglOK = () => {
    try { const c = document.createElement("canvas"); return !!(c.getContext("webgl") || c.getContext("experimental-webgl")); } catch (e) { return false; }
  };
  const initHero3D = () => {
    const conn = navigator.connection || {};
    const weak = (navigator.deviceMemory && navigator.deviceMemory <= 2) || conn.saveData;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || weak || !webglOK()) { document.body.classList.add("no3d"); return; }
    const fail = () => document.body.classList.add("no3d");
    const load = () => {
      const three = document.createElement("script");
      three.src = "assets/vendor/three/three.min.js";
      three.onerror = fail;
      three.onload = () => {
        const hero = document.createElement("script");
        hero.src = "assets/js/hero3d.js"; hero.onerror = fail;
        document.body.appendChild(hero);
      };
      document.body.appendChild(three);
    };
    (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(load);
  };

  window.Site = { data: null, render, draftKey: DRAFT_KEY, devFlag: DEV_FLAG, store };

  render(loadData());
  setupChrome();
  setupVideoPlayback();
  initHero3D();

  /* ---------- dev mode ---------- */
  const loadDev = () => {
    if (window.SiteDev) return;
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = "assets/css/dev.css";
    document.head.appendChild(css);
    const js = document.createElement("script");
    js.src = "assets/js/dev.js";
    document.body.appendChild(js);
  };
  if (devOn()) loadDev();
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "e") {
      e.preventDefault();
      if (devOn()) { store.del(DEV_FLAG); location.reload(); } else { store.set(DEV_FLAG, "1"); location.reload(); }
    }
  });
})();
