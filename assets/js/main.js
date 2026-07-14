/**
 * main.js — renders the entire portfolio from /data/content.json.
 * No section is hardcoded in HTML; edit content.json (or use /admin) and
 * every part of the page below updates automatically.
 */
(async function () {
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  let data;
  try {
    const res = await fetch("data/content.json", { cache: "no-store" });
    data = await res.json();
  } catch (err) {
    console.error("Could not load content.json", err);
    document.body.innerHTML = `<p style="padding:80px;text-align:center;color:#8891A8;font-family:sans-serif">
      Could not load site content. If you're running this locally, serve it
      with a local server (fetch() needs http:// not file://).</p>`;
    return;
  }

  document.title = data.site?.title || document.title;

  renderNav();
  renderHero(data.hero);
  renderAbout(data.about);
  renderSkills(data.skills);
  renderExperience(data.experience);
  renderProjects(data.projects);
  renderBAProjects(data.baProjects);
  renderEducation(data.education);
  renderAchievements(data.achievements);
  renderContact(data.contact);
  renderFooter(data.hero);

  initNavToggle();
  initRoleRotator(data.hero?.roles || []);
  initScrollReveal();
  initHeroDiagramReveal();

  // ---- render functions -------------------------------------------------

  function renderNav() {
    $("#nav-name").textContent = (data.hero?.name || "").split(" ")[0] || "Portfolio";
  }

  function renderHero(hero) {
    if (!hero) return;
    $("#hero-name").textContent = hero.name;
    $("#hero-tagline").textContent = hero.tagline;
    const frame = $("#hero-photo-frame");
    if (hero.photo) {
      const img = new Image();
      img.src = hero.photo;
      img.alt = hero.name;
      img.onerror = () => {
        frame.innerHTML = `<span class="placeholder-initials">${initials(hero.name)}</span>`;
      };
      img.onload = () => frame.replaceChildren(img);
    } else {
      frame.innerHTML = `<span class="placeholder-initials">${initials(hero.name)}</span>`;
    }
    const s = hero.socials || {};
    $("#hero-github").href = s.github || "#";
    $("#hero-linkedin").href = s.linkedin || "#";
    $("#hero-email").href = s.email ? `mailto:${s.email}` : "#";
  }

  function renderAbout(about) {
    if (!about) return;
    $("#about-text").textContent = about.text;
    $("#about-highlights").innerHTML = (about.highlights || [])
      .map((h) => `<li class="highlight-item">${escapeHTML(h)}</li>`)
      .join("");
  }

  function renderSkills(skills) {
    if (!skills) return;
    const groups = [
      ["Frontend", skills.frontend],
      ["Backend", skills.backend],
      ["Languages", skills.languages],
      ["AI & Data", skills.aiData],
      ["Tools", skills.tools],
    ].filter(([, list]) => list && list.length);

    $("#skills-grid").innerHTML = groups
      .map(
        ([label, list]) => `
        <div class="skill-card reveal">
          <h3>${escapeHTML(label)}</h3>
          <div class="tag-row">
            ${list.map((t) => `<span class="tag">${escapeHTML(t)}</span>`).join("")}
          </div>
        </div>`
      )
      .join("");
  }

  function renderExperience(list) {
    if (!list) return;
    $("#timeline").innerHTML = list
      .map(
        (e) => `
        <div class="timeline-item reveal">
          <div class="timeline-head">
            <div>
              <div class="timeline-role">${escapeHTML(e.role)}</div>
              <div class="timeline-company">${escapeHTML(e.company)} · ${escapeHTML(e.location || "")}</div>
            </div>
            <div class="timeline-period mono">${escapeHTML(e.period)}</div>
          </div>
          <ul class="timeline-points">
            ${(e.points || []).map((p) => `<li>${escapeHTML(p)}</li>`).join("")}
          </ul>
        </div>`
      )
      .join("");
  }

  function renderProjects(list) {
    if (!list) return;
    $("#projects-grid").innerHTML = list
      .map(
        (p) => `
        <div class="card reveal">
          <div class="card-media">
            ${p.image ? `<img src="${attr(p.image)}" alt="${attr(p.title)}" loading="lazy" onerror="this.parentElement.innerHTML='<span class=&quot;no-img&quot;>NO PREVIEW</span>'">` : `<span class="no-img mono">NO PREVIEW</span>`}
          </div>
          <div class="card-body">
            <h3>${escapeHTML(p.title)}</h3>
            <p>${escapeHTML(p.description)}</p>
            <div class="tag-row">${(p.tech || []).map((t) => `<span class="tag">${escapeHTML(t)}</span>`).join("")}</div>
            <div class="card-foot">
              <a class="card-link mono" href="${attr(p.repoLink || "#")}" target="_blank" rel="noopener">→ view repo</a>
            </div>
          </div>
        </div>`
      )
      .join("");
  }

  function renderBAProjects(list) {
    const section = $("#ba-projects-section");
    if (!list || !list.length) {
      section.style.display = "none";
      return;
    }
    $("#ba-projects-grid").innerHTML = list
      .map(
        (p) => `
        <div class="card reveal">
          <div class="card-body">
            <div class="card-foot" style="margin-top:0">
              <h3>${escapeHTML(p.title)}</h3>
              <span class="ba-tag mono">${escapeHTML(p.domain || "BA")}</span>
            </div>
            <p class="mono" style="color:var(--slate-dim);font-size:0.78rem">${escapeHTML(p.period || "")}</p>
            <p>${escapeHTML(p.overview)}</p>
            ${
              (p.screenshots || []).length
                ? `<div class="shot-row">${p.screenshots.map((s) => `<img src="${attr(s)}" alt="${attr(p.title)} screenshot" loading="lazy">`).join("")}</div>`
                : ""
            }
          </div>
        </div>`
      )
      .join("");
  }

  function renderEducation(list) {
    if (!list) return;
    $("#edu-grid").innerHTML = list
      .map(
        (e) => `
        <div class="edu-card reveal">
          <div class="period mono">${escapeHTML(e.period)}</div>
          <h3>${escapeHTML(e.degree)}</h3>
          <div class="inst">${escapeHTML(e.institute)} · ${escapeHTML(e.location || "")}</div>
          ${e.detail ? `<div class="detail">${escapeHTML(e.detail)}</div>` : ""}
        </div>`
      )
      .join("");
  }

  function renderAchievements(list) {
    if (!list) return;
    $("#achv-list").innerHTML = list.map((a) => `<li>${escapeHTML(a)}</li>`).join("");
  }

  function renderContact(contact) {
    if (!contact) return;
    $("#contact-links").innerHTML = `
      ${contact.email ? `<a class="btn btn-ghost" href="mailto:${attr(contact.email)}">Email</a>` : ""}
      ${contact.phone ? `<a class="btn btn-ghost" href="tel:${attr(contact.phone)}">Call</a>` : ""}
      ${contact.linkedin ? `<a class="btn btn-ghost" href="${attr(contact.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>` : ""}
      ${contact.github ? `<a class="btn btn-primary" href="${attr(contact.github)}" target="_blank" rel="noopener">GitHub</a>` : ""}
    `;
    $("#contact-location").textContent = contact.location || "";
  }

  function renderFooter(hero) {
    $("#footer-name").textContent = hero?.name || "";
    $("#footer-year").textContent = new Date().getFullYear();
  }

  // ---- interactions -------------------------------------------------

  function initNavToggle() {
    const toggle = $("#nav-toggle");
    const links = $("#nav-links");
    toggle?.addEventListener("click", () => {
      links.classList.toggle("open");
      toggle.setAttribute("aria-expanded", links.classList.contains("open"));
    });
    $$("#nav-links a").forEach((a) => a.addEventListener("click", () => links.classList.remove("open")));
  }

  function initRoleRotator(roles) {
    const el = $("#hero-role-text");
    if (!el || !roles.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = roles[0];
      return;
    }
    let roleIdx = 0, charIdx = 0, deleting = false;
    const tick = () => {
      const current = roles[roleIdx];
      charIdx += deleting ? -1 : 1;
      el.textContent = current.slice(0, charIdx);
      let delay = deleting ? 35 : 55;
      if (!deleting && charIdx === current.length) { delay = 1400; deleting = true; }
      else if (deleting && charIdx === 0) { deleting = false; roleIdx = (roleIdx + 1) % roles.length; delay = 300; }
      setTimeout(tick, delay);
    };
    tick();
  }

  function initScrollReveal() {
    const items = $$(".reveal");
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    items.forEach((el) => io.observe(el));
  }

  function initHeroDiagramReveal() {
    const diagram = $("#hero-diagram");
    if (!diagram) return;
    setTimeout(() => diagram.classList.add("is-visible"), 400);
  }

  // ---- helpers -------------------------------------------------

  function initials(name = "") {
    return name.split(" ").filter(Boolean).slice(0, 2).map((n) => n[0]).join("").toUpperCase();
  }
  function escapeHTML(str = "") {
    return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function attr(str = "") {
    return String(str).replace(/"/g, "&quot;");
  }
})();
