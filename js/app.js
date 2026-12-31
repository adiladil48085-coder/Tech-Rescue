/**
 * Desktop Teaching Dashboard — Main Application Controller
 */
(() => {
  const ICONS = {
    "battery-charging": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 7h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-2"/><path d="M6 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h1"/><path d="m11 7-3 5h4l-3 5"/><line x1="22" x2="22" y1="11" y2="13"/></svg>`,
    "cpu": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>`,
    "sun": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
    "monitor": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>`,
    "radio": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/></svg>`,
    "power": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/></svg>`,
    "zap": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
    "folder": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/></svg>`
  };

  let manifest = { categories: [] };
  let flatFiles = [];
  let activeFileId = null;

  const el = (id) => document.getElementById(id);

  async function boot() {
    applyTheme(StorageManager.get("theme"));
    applySidebarState(StorageManager.get("sidebarCollapsed"));
    bindStaticControls();

    try {
      const res = await fetch("materials.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      manifest = await res.json();
    } catch (err) {
      showErrorState("Configuration Error", `Could not load materials.json (${err.message}). If opening locally via file://, run a local server or deploy to GitHub Pages.`);
      return;
    }

    flatFiles = [];
    for (const cat of manifest.categories || []) {
      for (const file of cat.files || []) {
        flatFiles.push({
          ...file,
          categoryId: cat.id,
          categoryTitle: cat.title
        });
      }
    }

    NavigationManager.init(flatFiles, onNavigationChange);
    SearchManager.init(flatFiles, (fileId) => openLesson(fileId));

    renderSidebarCategories();

    // Restore last opened lesson or go Home
    const shouldRestore = StorageManager.get("restoreOnLoad") !== false;
    const lastId = StorageManager.get("lastFileId");
    if (shouldRestore && lastId && NavigationManager.getFile(lastId)) {
      openLesson(lastId);
    } else {
      openHome();
    }
  }

  function bindStaticControls() {
    el("btn-sidebar-toggle").addEventListener("click", toggleSidebar);
    el("btn-home-sidebar").addEventListener("click", openHome);
    el("brand-home").addEventListener("click", openHome);
    el("btn-search-sidebar").addEventListener("click", () => SearchManager.open());

    el("btn-back").addEventListener("click", () => NavigationManager.goBack());
    el("btn-forward").addEventListener("click", () => NavigationManager.goForward());
    el("btn-home").addEventListener("click", openHome);
    el("btn-reload").addEventListener("click", reloadCurrentLesson);
    el("btn-favorite").addEventListener("click", toggleCurrentFavorite);
    el("btn-tv-mode").addEventListener("click", () => setTvMode(true));
    el("btn-fullscreen").addEventListener("click", toggleFullscreen);

    el("btn-tv-exit").addEventListener("click", () => setTvMode(false));
    el("btn-tv-fullscreen").addEventListener("click", toggleFullscreen);

    el("btn-shortcuts").addEventListener("click", () => el("shortcuts-modal").classList.remove("hidden"));
    el("btn-close-shortcuts").addEventListener("click", () => el("shortcuts-modal").classList.add("hidden"));
    el("shortcuts-modal").addEventListener("click", (e) => {
      if (e.target === el("shortcuts-modal")) el("shortcuts-modal").classList.add("hidden");
    });

    el("btn-settings").addEventListener("click", openSettingsModal);
    el("btn-close-settings").addEventListener("click", () => el("settings-modal").classList.add("hidden"));
    el("settings-modal").addEventListener("click", (e) => {
      if (e.target === el("settings-modal")) el("settings-modal").classList.add("hidden");
    });

    el("select-theme").addEventListener("change", (e) => {
      StorageManager.set("theme", e.target.value);
      applyTheme(e.target.value);
    });

    el("toggle-restore").addEventListener("change", (e) => {
      StorageManager.set("restoreOnLoad", e.target.checked);
    });

    el("btn-clear-history").addEventListener("click", () => {
      StorageManager.clearHistory();
      if (!activeFileId) renderHomeView();
    });

    el("btn-error-home").addEventListener("click", openHome);

    // Iframe load events
    const frame = el("lesson-frame");
    frame.addEventListener("load", () => {
      el("loading-overlay").classList.add("hidden");
    });

    // Global keyboard shortcuts (parent window only)
    document.addEventListener("keydown", handleGlobalKeydown);
  }

  function handleGlobalKeydown(e) {
    // Allow Escape to close modals or exit TV Presentation Mode
    if (e.key === "Escape") {
      if (SearchManager.isOpen()) {
        SearchManager.close();
        return;
      }
      if (!el("shortcuts-modal").classList.contains("hidden")) {
        el("shortcuts-modal").classList.add("hidden");
        return;
      }
      if (!el("settings-modal").classList.contains("hidden")) {
        el("settings-modal").classList.add("hidden");
        return;
      }
      if (document.body.classList.contains("tv-mode")) {
        setTvMode(false);
        return;
      }
    }

    const ctrl = e.ctrlKey || e.metaKey;

    if (ctrl && e.key.toLowerCase() === "k") {
      e.preventDefault();
      SearchManager.open();
    } else if (ctrl && e.key.toLowerCase() === "h") {
      e.preventDefault();
      openHome();
    } else if (ctrl && e.key.toLowerCase() === "b") {
      e.preventDefault();
      toggleSidebar();
    } else if (ctrl && e.key.toLowerCase() === "r" && activeFileId) {
      e.preventDefault();
      reloadCurrentLesson();
    } else if (e.altKey && e.key === "ArrowLeft") {
      e.preventDefault();
      NavigationManager.goBack();
    } else if (e.altKey && e.key === "ArrowRight") {
      e.preventDefault();
      NavigationManager.goForward();
    }
  }

  function renderSidebarCategories() {
    const container = el("sidebar-categories");
    const lastCatId = StorageManager.get("lastCategoryId");

    container.innerHTML = manifest.categories
      .map((cat) => {
        const iconSvg = ICONS[cat.icon] || ICONS.folder;
        const isOpen = lastCatId ? cat.id === lastCatId : false;
        const filesHtml = cat.files
          .map(
            (file) => `
          <button type="button" class="file-item" data-file-id="${escapeAttr(file.id)}" title="${escapeAttr(file.title)}">
            <span class="file-item-dot"></span>
            <span class="file-item-title">${escapeHtml(file.title)}</span>
          </button>`
          )
          .join("");

        return `
        <div class="cat-group ${isOpen ? "open" : ""}" data-cat-id="${escapeAttr(cat.id)}">
          <button type="button" class="nav-item cat-toggle" title="${escapeAttr(cat.title)}">
            ${iconSvg}
            <span class="nav-label">${escapeHtml(cat.title)}</span>
            <span class="nav-count">${cat.files.length}</span>
            <svg class="cat-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
          </button>
          <div class="cat-files">${filesHtml}</div>
        </div>`;
      })
      .join("");

    container.querySelectorAll(".cat-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const group = btn.closest(".cat-group");
        if (el("sidebar").classList.contains("collapsed")) {
          setSidebarCollapsed(false);
          group.classList.add("open");
        } else {
          group.classList.toggle("open");
        }
        if (group.classList.contains("open")) {
          StorageManager.set("lastCategoryId", group.dataset.catId);
        }
      });
    });

    container.querySelectorAll(".file-item").forEach((btn) => {
      btn.addEventListener("click", () => openLesson(btn.dataset.fileId));
    });
  }

  function openHome() {
    NavigationManager.push({ type: "home", fileId: null });
  }

  function openLesson(fileId) {
    const file = NavigationManager.getFile(fileId);
    if (!file) {
      showErrorState("Lesson Not Found", `The requested lesson ("${fileId}") could not be found in materials.json.`);
      return;
    }
    NavigationManager.push({ type: "lesson", fileId });
  }

  function onNavigationChange(view, flags) {
    el("btn-back").disabled = !flags.canBack;
    el("btn-forward").disabled = !flags.canForward;

    if (!view || view.type === "home") {
      activeFileId = null;
      StorageManager.set("lastFileId", null);
      el("lesson-frame").classList.add("hidden");
      el("lesson-frame").src = "about:blank";
      el("loading-overlay").classList.add("hidden");
      el("error-state").classList.add("hidden");
      el("home-view").classList.remove("hidden");
      el("btn-reload").disabled = true;
      el("btn-favorite").disabled = true;
      el("btn-favorite").classList.remove("active");
      el("btn-tv-mode").disabled = true;

      el("breadcrumb").innerHTML = `<span>Dashboard</span>`;
      el("page-title").textContent = "Home Overview";
      highlightSidebar(null);
      renderHomeView();
      return;
    }

    const file = NavigationManager.getFile(view.fileId);
    if (!file) {
      showErrorState("404 — File Not Found", "This lesson entry does not exist.");
      return;
    }

    activeFileId = file.id;
    StorageManager.set("lastFileId", file.id);
    StorageManager.set("lastCategoryId", file.categoryId);
    StorageManager.pushRecent(file.id);

    el("home-view").classList.add("hidden");
    el("error-state").classList.add("hidden");
    el("loading-overlay").classList.remove("hidden");
    el("btn-reload").disabled = false;
    el("btn-favorite").disabled = false;
    el("btn-tv-mode").disabled = false;
    updateFavoriteButton();

    el("breadcrumb").innerHTML = `
      <button type="button" class="breadcrumb-link" id="bc-home">Home</button>
      <span class="breadcrumb-sep">/</span>
      <span>${escapeHtml(file.categoryTitle)}</span>`;
    el("bc-home").addEventListener("click", openHome);
    el("page-title").textContent = file.title;

    const frame = el("lesson-frame");
    frame.classList.remove("hidden");
    frame.src = NavigationManager.encodePath(file.path);

    highlightSidebar(file);
  }

  function highlightSidebar(file) {
    el("btn-home-sidebar").classList.toggle("active", !file);
    document.querySelectorAll(".file-item").forEach((btn) => {
      btn.classList.toggle("active", !!file && btn.dataset.fileId === file.id);
    });
    if (file) {
      const catGroup = document.querySelector(`.cat-group[data-cat-id="${file.categoryId}"]`);
      if (catGroup) catGroup.classList.add("open");
    }
  }

  function renderHomeView() {
    const favorites = (StorageManager.get("favorites") || [])
      .map((id) => NavigationManager.getFile(id))
      .filter(Boolean);
    const recent = (StorageManager.get("recent") || [])
      .map((id) => NavigationManager.getFile(id))
      .filter(Boolean);

    const cardHtml = (file) => `
      <button type="button" class="lesson-card" data-open-id="${escapeAttr(file.id)}">
        <div class="lesson-card-top">
          <span class="lesson-badge">${escapeHtml(file.categoryTitle)}</span>
        </div>
        <div class="lesson-card-title">${escapeHtml(file.title)}</div>
        <div class="lesson-card-desc">${escapeHtml(file.description || "")}</div>
      </button>`;

    const home = el("home-view");
    home.innerHTML = `
      <div class="home-hero">
        <div>
          <h1>Desktop Teaching Dashboard</h1>
          <p>Offline-ready interactive smartboards preserved cleanly for classroom teaching, laptops, monitors, and TVs.</p>
        </div>
        <div class="stats-row">
          <div class="stat-card">
            <div class="stat-value">${manifest.categories.length}</div>
            <div class="stat-label">Categories</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${flatFiles.length}</div>
            <div class="stat-label">Smartboards</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${favorites.length}</div>
            <div class="stat-label">Favorites</div>
          </div>
        </div>
      </div>

      ${favorites.length ? `
        <div class="section-block">
          <div class="section-heading"><h2>Favorites</h2></div>
          <div class="card-grid">${favorites.map(cardHtml).join("")}</div>
        </div>` : ""}

      ${recent.length ? `
        <div class="section-block">
          <div class="section-heading"><h2>Recently Opened</h2></div>
          <div class="card-grid">${recent.slice(0, 4).map(cardHtml).join("")}</div>
        </div>` : ""}

      ${manifest.categories.map((cat) => `
        <div class="section-block">
          <div class="section-heading">
            <h2>${escapeHtml(cat.title)}</h2>
            <span class="nav-count">${cat.files.length}</span>
          </div>
          <div class="card-grid">
            ${cat.files.map((f) => cardHtml({ ...f, categoryTitle: cat.title })).join("")}
          </div>
        </div>`).join("")}
    `;

    home.querySelectorAll("[data-open-id]").forEach((btn) => {
      btn.addEventListener("click", () => openLesson(btn.dataset.openId));
    });
  }

  function reloadCurrentLesson() {
    if (!activeFileId) return;
    const file = NavigationManager.getFile(activeFileId);
    if (!file) return;
    el("loading-overlay").classList.remove("hidden");
    el("lesson-frame").src = NavigationManager.encodePath(file.path);
  }

  function toggleCurrentFavorite() {
    if (!activeFileId) return;
    StorageManager.toggleFavorite(activeFileId);
    updateFavoriteButton();
  }

  function updateFavoriteButton() {
    const btn = el("btn-favorite");
    const fav = activeFileId ? StorageManager.isFavorite(activeFileId) : false;
    btn.classList.toggle("active", fav);
    btn.title = fav ? "Remove from Favorites" : "Add to Favorites";
  }

  function toggleSidebar() {
    const collapsed = !el("sidebar").classList.contains("collapsed");
    setSidebarCollapsed(collapsed);
  }

  function setSidebarCollapsed(collapsed) {
    applySidebarState(collapsed);
    StorageManager.set("sidebarCollapsed", collapsed);
  }

  function applySidebarState(collapsed) {
    el("sidebar").classList.toggle("collapsed", !!collapsed);
  }

  function setTvMode(enabled) {
    document.body.classList.toggle("tv-mode", !!enabled);
    if (enabled && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (!enabled && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }

  function openSettingsModal() {
    el("select-theme").value = StorageManager.get("theme") || "charcoal";
    el("toggle-restore").checked = StorageManager.get("restoreOnLoad") !== false;
    el("settings-modal").classList.remove("hidden");
  }

  function applyTheme(theme) {
    if (theme === "matte-black" || theme === "deep-navy") {
      document.documentElement.setAttribute("data-theme", theme);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }

  function showErrorState(title, message) {
    el("home-view").classList.add("hidden");
    el("lesson-frame").classList.add("hidden");
    el("loading-overlay").classList.add("hidden");
    el("error-title").textContent = title;
    el("error-message").textContent = message;
    el("error-state").classList.remove("hidden");
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, "&#39;");
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
