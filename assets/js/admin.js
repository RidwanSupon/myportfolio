/**
 * admin.js — powers /admin/index.html.
 * Loads data/content.json from GitHub, renders editable forms for every
 * section, and commits changes straight back to the repo via GitHubCMS.
 */
(function () {
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const CONTENT_PATH = "data/content.json";
  const STORAGE_KEY = "portfolio_cms_config";

  const state = { cms: null, data: null, sha: null };

  // ---------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------
  document.addEventListener("DOMContentLoaded", () => {
    $("#login-form").addEventListener("submit", onLoginSubmit);
    $("#logout-btn").addEventListener("click", logout);
    $("#save-btn").addEventListener("click", saveAll);
    $$(".tab-btn").forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));

    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) {
      const cfg = JSON.parse(saved);
      $("#f-owner").value = cfg.owner;
      $("#f-repo").value = cfg.repo;
      $("#f-branch").value = cfg.branch;
      $("#f-token").value = cfg.token;
      connect(cfg);
    }
  });

  async function onLoginSubmit(e) {
    e.preventDefault();
    const cfg = {
      owner: $("#f-owner").value.trim(),
      repo: $("#f-repo").value.trim(),
      branch: $("#f-branch").value.trim() || "main",
      token: $("#f-token").value.trim(),
    };
    await connect(cfg);
  }

  async function connect(cfg) {
    const btn = $("#connect-btn");
    setLoading(btn, true, "Connecting…");
    try {
      const cms = new GitHubCMS(cfg);
      await cms.verify();
      const { data, sha } = await cms.getJSON(CONTENT_PATH);
      state.cms = cms;
      state.data = data || {};
      state.sha = sha;
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      $("#login-screen").style.display = "none";
      $("#admin-shell").style.display = "flex";
      renderAllPanels();
      toast(`Connected to ${cfg.owner}/${cfg.repo}`);
    } catch (err) {
      toast(err.message, true);
    } finally {
      setLoading(btn, false, "Connect");
    }
  }

  function logout() {
    sessionStorage.removeItem(STORAGE_KEY);
    location.reload();
  }

  function switchTab(tab) {
    $$(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    $$(".panel").forEach((p) => p.classList.toggle("active", p.dataset.panel === tab));
    $("#panel-title").textContent = $(`.tab-btn[data-tab="${tab}"]`).textContent;
  }

  async function saveAll() {
    const btn = $("#save-btn");
    setLoading(btn, true, "Saving…");
    try {
      const res = await state.cms.putJSON(
        CONTENT_PATH,
        state.data,
        state.sha,
        `Update portfolio content — ${new Date().toISOString()}`
      );
      state.sha = res.content.sha;
      toast("Published! Changes are live in a few seconds.");
    } catch (err) {
      toast(err.message, true);
    } finally {
      setLoading(btn, false, "Save & publish");
    }
  }

  // ---------------------------------------------------------------------
  // Nested data helpers
  // ---------------------------------------------------------------------
  function getNested(path) {
    return path.split(".").reduce((o, k) => (o == null ? o : o[k]), state.data);
  }
  function setNested(path, value) {
    const keys = path.split(".");
    let obj = state.data;
    for (let i = 0; i < keys.length - 1; i++) {
      const k = keys[i];
      if (obj[k] == null) obj[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
      obj = obj[k];
    }
    obj[keys[keys.length - 1]] = value;
  }

  function bindInput(el) {
    el.addEventListener("input", () => setNested(el.dataset.path, el.value));
  }

  function field(label, path, value, type = "text") {
    const isArea = type === "textarea";
    return `
      <div class="field">
        <label>${label}</label>
        ${
          isArea
            ? `<textarea data-path="${path}">${escapeHTML(value || "")}</textarea>`
            : `<input type="${type}" data-path="${path}" value="${escapeAttr(value || "")}">`
        }
      </div>`;
  }

  function tagEditor(containerSel, path, list) {
    const el = $(containerSel);
    el.innerHTML = `
      <div class="tag-editor" data-list="${path}">
        ${(list || [])
          .map(
            (t, i) => `<span class="tag">${escapeHTML(t)} <button type="button" data-remove="${i}">×</button></span>`
          )
          .join("")}
      </div>
      <div class="field" style="margin-top:8px">
        <input type="text" placeholder="Type a skill and press Enter" data-add-tag>
      </div>`;
    el.querySelectorAll("[data-remove]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const arr = getNested(path) || [];
        arr.splice(Number(btn.dataset.remove), 1);
        setNested(path, arr);
        tagEditor(containerSel, path, arr);
      })
    );
    const input = el.querySelector("[data-add-tag]");
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && input.value.trim()) {
        e.preventDefault();
        const arr = getNested(path) || [];
        arr.push(input.value.trim());
        setNested(path, arr);
        tagEditor(containerSel, path, arr);
      }
    });
  }

  // ---------------------------------------------------------------------
  // Image upload
  // ---------------------------------------------------------------------
  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function uploadImage(file, slugHint = "image") {
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const safeSlug = slugHint.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const path = `assets/images/${safeSlug}-${Date.now()}.${ext}`;
    const base64 = await fileToBase64(file);
    await state.cms.putBase64(path, base64, null, `Add image: ${path}`);
    return path;
  }

  function dropzone(containerSel, { currentPath, slugHint, onUploaded, multiple = false }) {
    const el = $(containerSel);
    el.innerHTML = `
      <div class="dropzone" data-role="zone">
        ${multiple ? "Click to add screenshot(s)" : "Click to upload image"}
        <input type="file" accept="image/*" ${multiple ? "multiple" : ""} style="display:none">
      </div>
      ${currentPath && !multiple ? `<img class="img-preview" src="../${escapeAttr(currentPath)}" onerror="this.style.display='none'">` : ""}
    `;
    const zone = el.querySelector('[data-role="zone"]');
    const input = el.querySelector("input");
    zone.addEventListener("click", () => input.click());
    input.addEventListener("change", async () => {
      if (!input.files.length) return;
      zone.textContent = "Uploading…";
      try {
        const files = Array.from(input.files);
        for (const file of files) {
          const path = await uploadImage(file, slugHint);
          onUploaded(path);
        }
        toast("Image uploaded — remember to Save & publish.");
      } catch (err) {
        toast(err.message, true);
      } finally {
        zone.textContent = multiple ? "Click to add screenshot(s)" : "Click to upload image";
      }
    });
  }

  // ---------------------------------------------------------------------
  // Panel renderers
  // ---------------------------------------------------------------------
  function renderAllPanels() {
    renderHeroPanel();
    renderAboutPanel();
    renderSkillsPanel();
    renderExperiencePanel();
    renderProjectsPanel();
    renderBAPanel();
    renderEducationPanel();
    renderAchievementsPanel();
    renderContactPanel();
  }

  function renderHeroPanel() {
    const d = state.data.hero || (state.data.hero = {});
    const p = $("#panel-hero");
    p.innerHTML = `
      ${field("Full name", "hero.name", d.name)}
      ${field("Tagline", "hero.tagline", d.tagline, "textarea")}
      <div class="field">
        <label>Rotating roles (one per line)</label>
        <textarea id="hero-roles">${escapeHTML((d.roles || []).join("\n"))}</textarea>
      </div>
      <div class="field">
        <label>Profile photo</label>
        <div id="hero-photo-drop"></div>
      </div>
      <h3 style="font-family:var(--font-display);font-size:1rem;margin:24px 0 10px">Social links</h3>
      <div class="two-col">
        ${field("GitHub URL", "hero.socials.github", d.socials?.github)}
        ${field("LinkedIn URL", "hero.socials.linkedin", d.socials?.linkedin)}
        ${field("Email", "hero.socials.email", d.socials?.email)}
        ${field("Phone", "hero.socials.phone", d.socials?.phone)}
      </div>
    `;
    p.querySelectorAll("input, textarea").forEach(bindInput);
    $("#hero-roles").addEventListener("input", (e) =>
      setNested("hero.roles", e.target.value.split("\n").map((s) => s.trim()).filter(Boolean))
    );
    dropzone("#hero-photo-drop", {
      currentPath: d.photo,
      slugHint: "profile",
      onUploaded: (path) => {
        setNested("hero.photo", path);
        renderHeroPanel();
      },
    });
  }

  function renderAboutPanel() {
    const d = state.data.about || (state.data.about = {});
    const p = $("#panel-about");
    p.innerHTML = `
      ${field("About paragraph", "about.text", d.text, "textarea")}
      <div class="field">
        <label>Highlights (one per line)</label>
        <textarea id="about-highlights">${escapeHTML((d.highlights || []).join("\n"))}</textarea>
      </div>
    `;
    p.querySelectorAll("input, textarea").forEach(bindInput);
    $("#about-highlights").addEventListener("input", (e) =>
      setNested("about.highlights", e.target.value.split("\n").map((s) => s.trim()).filter(Boolean))
    );
  }

  function renderSkillsPanel() {
    const d = state.data.skills || (state.data.skills = {});
    const groups = [
      ["Frontend", "frontend"],
      ["Backend", "backend"],
      ["Languages", "languages"],
      ["AI & Data", "aiData"],
      ["Tools", "tools"],
    ];
    const p = $("#panel-skills");
    p.innerHTML = groups
      .map(([label, key]) => `<div class="repeatable-card"><label class="mono" style="color:var(--slate);font-size:0.78rem">${label}</label><div id="skills-${key}"></div></div>`)
      .join("");
    groups.forEach(([, key]) => tagEditor(`#skills-${key}`, `skills.${key}`, d[key] || []));
  }

  function renderExperiencePanel() {
    const list = state.data.experience || (state.data.experience = []);
    const p = $("#panel-experience");
    p.innerHTML =
      list
        .map(
          (item, i) => `
      <div class="repeatable-card">
        <button type="button" class="card-remove" data-remove-exp="${i}">Remove</button>
        <div class="two-col">
          ${field("Role", `experience.${i}.role`, item.role)}
          ${field("Company", `experience.${i}.company`, item.company)}
          ${field("Location", `experience.${i}.location`, item.location)}
          ${field("Period", `experience.${i}.period`, item.period)}
        </div>
        <div class="field">
          <label>Responsibilities (one per line)</label>
          <textarea data-points="${i}">${escapeHTML((item.points || []).join("\n"))}</textarea>
        </div>
      </div>`
        )
        .join("") + `<button type="button" class="add-btn" id="add-exp">+ Add experience</button>`;
    p.querySelectorAll("input, textarea:not([data-points])").forEach(bindInput);
    p.querySelectorAll("[data-points]").forEach((ta) =>
      ta.addEventListener("input", () =>
        setNested(`experience.${ta.dataset.points}.points`, ta.value.split("\n").map((s) => s.trim()).filter(Boolean))
      )
    );
    p.querySelectorAll("[data-remove-exp]").forEach((btn) =>
      btn.addEventListener("click", () => {
        list.splice(Number(btn.dataset.removeExp), 1);
        renderExperiencePanel();
      })
    );
    $("#add-exp").addEventListener("click", () => {
      list.push({ role: "", company: "", location: "", period: "", points: [] });
      renderExperiencePanel();
    });
  }

  function renderProjectsPanel() {
    const list = state.data.projects || (state.data.projects = []);
    const p = $("#panel-projects");
    p.innerHTML =
      list
        .map(
          (item, i) => `
      <div class="repeatable-card">
        <button type="button" class="card-remove" data-remove-proj="${i}">Remove</button>
        ${field("Title", `projects.${i}.title`, item.title)}
        ${field("Description", `projects.${i}.description`, item.description, "textarea")}
        ${field("Repository link", `projects.${i}.repoLink`, item.repoLink)}
        <div class="field">
          <label>Tech tags</label>
          <div id="proj-tags-${i}"></div>
        </div>
        <div class="field">
          <label>Preview image</label>
          <div id="proj-img-${i}"></div>
        </div>
      </div>`
        )
        .join("") + `<button type="button" class="add-btn" id="add-proj">+ Add project</button>`;
    p.querySelectorAll("input, textarea").forEach(bindInput);
    list.forEach((item, i) => {
      tagEditor(`#proj-tags-${i}`, `projects.${i}.tech`, item.tech || []);
      dropzone(`#proj-img-${i}`, {
        currentPath: item.image,
        slugHint: item.title || "project",
        onUploaded: (path) => {
          setNested(`projects.${i}.image`, path);
          renderProjectsPanel();
        },
      });
    });
    p.querySelectorAll("[data-remove-proj]").forEach((btn) =>
      btn.addEventListener("click", () => {
        list.splice(Number(btn.dataset.removeProj), 1);
        renderProjectsPanel();
      })
    );
    $("#add-proj").addEventListener("click", () => {
      list.push({ title: "", description: "", tech: [], repoLink: "#", image: "" });
      renderProjectsPanel();
    });
  }

  function renderBAPanel() {
    const list = state.data.baProjects || (state.data.baProjects = []);
    const p = $("#panel-ba");
    p.innerHTML =
      list
        .map(
          (item, i) => `
      <div class="repeatable-card">
        <button type="button" class="card-remove" data-remove-ba="${i}">Remove</button>
        <div class="two-col">
          ${field("Project title", `baProjects.${i}.title`, item.title)}
          ${field("Domain (e.g. Banking, NGO)", `baProjects.${i}.domain`, item.domain)}
        </div>
        ${field("Period", `baProjects.${i}.period`, item.period)}
        ${field("Overview (keep client-confidential details out)", `baProjects.${i}.overview`, item.overview, "textarea")}
        <div class="field">
          <label>Screenshots</label>
          <div id="ba-shots-${i}"></div>
          <div class="shot-thumb-row" id="ba-thumbs-${i}"></div>
        </div>
      </div>`
        )
        .join("") + `<button type="button" class="add-btn" id="add-ba">+ Add BA project</button>`;
    p.querySelectorAll("input, textarea").forEach(bindInput);
    list.forEach((item, i) => {
      renderShotThumbs(i);
      dropzone(`#ba-shots-${i}`, {
        multiple: true,
        slugHint: item.title || "ba-project",
        onUploaded: (path) => {
          const arr = getNested(`baProjects.${i}.screenshots`) || [];
          arr.push(path);
          setNested(`baProjects.${i}.screenshots`, arr);
          renderShotThumbs(i);
        },
      });
    });
    function renderShotThumbs(i) {
      const shots = getNested(`baProjects.${i}.screenshots`) || [];
      $(`#ba-thumbs-${i}`).innerHTML = shots
        .map((s, j) => `<img src="../${escapeAttr(s)}" title="Click Save to publish" data-shot-idx="${i}:${j}">`)
        .join("");
    }
    p.querySelectorAll("[data-remove-ba]").forEach((btn) =>
      btn.addEventListener("click", () => {
        list.splice(Number(btn.dataset.removeBa), 1);
        renderBAPanel();
      })
    );
    $("#add-ba").addEventListener("click", () => {
      list.push({ title: "", domain: "", period: "", overview: "", screenshots: [] });
      renderBAPanel();
    });
  }

  function renderEducationPanel() {
    const list = state.data.education || (state.data.education = []);
    const p = $("#panel-education");
    p.innerHTML =
      list
        .map(
          (item, i) => `
      <div class="repeatable-card">
        <button type="button" class="card-remove" data-remove-edu="${i}">Remove</button>
        ${field("Degree", `education.${i}.degree`, item.degree)}
        <div class="two-col">
          ${field("Institute", `education.${i}.institute`, item.institute)}
          ${field("Location", `education.${i}.location`, item.location)}
        </div>
        <div class="two-col">
          ${field("Period", `education.${i}.period`, item.period)}
          ${field("Detail (GPA, coursework)", `education.${i}.detail`, item.detail)}
        </div>
      </div>`
        )
        .join("") + `<button type="button" class="add-btn" id="add-edu">+ Add education</button>`;
    p.querySelectorAll("input, textarea").forEach(bindInput);
    p.querySelectorAll("[data-remove-edu]").forEach((btn) =>
      btn.addEventListener("click", () => {
        list.splice(Number(btn.dataset.removeEdu), 1);
        renderEducationPanel();
      })
    );
    $("#add-edu").addEventListener("click", () => {
      list.push({ degree: "", institute: "", location: "", period: "", detail: "" });
      renderEducationPanel();
    });
  }

  function renderAchievementsPanel() {
    const d = state.data.achievements || (state.data.achievements = []);
    const p = $("#panel-achievements");
    p.innerHTML = `
      <div class="field">
        <label>Achievements & extracurriculars (one per line)</label>
        <textarea id="achv-list" style="min-height:160px">${escapeHTML(d.join("\n"))}</textarea>
      </div>`;
    $("#achv-list").addEventListener("input", (e) =>
      setNested("achievements", e.target.value.split("\n").map((s) => s.trim()).filter(Boolean))
    );
  }

  function renderContactPanel() {
    const d = state.data.contact || (state.data.contact = {});
    const p = $("#panel-contact");
    p.innerHTML = `
      <div class="two-col">
        ${field("Email", "contact.email", d.email)}
        ${field("Phone", "contact.phone", d.phone)}
      </div>
      <div class="two-col">
        ${field("LinkedIn URL", "contact.linkedin", d.linkedin)}
        ${field("GitHub URL", "contact.github", d.github)}
      </div>
      ${field("Location", "contact.location", d.location)}
    `;
    p.querySelectorAll("input, textarea").forEach(bindInput);
  }

  // ---------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------
  function setLoading(btn, isLoading, label) {
    btn.disabled = isLoading;
    btn.innerHTML = isLoading ? `<span class="spinner"></span>${label}` : label;
  }

  let toastTimer;
  function toast(msg, isError = false) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.toggle("error", isError);
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 4500);
  }

  function escapeHTML(str = "") {
    return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function escapeAttr(str = "") {
    return String(str).replace(/"/g, "&quot;");
  }
})();
