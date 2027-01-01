/* =========================================================
   TECH RESCUE – DESKTOP TEACHING DASHBOARD (v2.0)
   Core Dashboard + 9 Expanded Settings Modules
   ========================================================= */

const STORAGE_KEY = 'tech_rescue_state_v2';

const DEFAULT_SHORTCUTS = [
  { id: 'sc_home', action: 'home', label: 'Dashboard Home', keys: 'Ctrl+H' },
  { id: 'sc_search', action: 'search', label: 'Global Search', keys: 'Ctrl+K' },
  { id: 'sc_sidebar', action: 'sidebar', label: 'Collapse Sidebar', keys: 'Ctrl+B' },
  { id: 'sc_reload', action: 'reload', label: 'Reload Content', keys: 'Ctrl+R' },
  { id: 'sc_prev', action: 'prev', label: 'Previous Page', keys: 'Alt+ArrowLeft' },
  { id: 'sc_next', action: 'next', label: 'Next Page', keys: 'Alt+ArrowRight' },
  { id: 'sc_exit_tv', action: 'exit_tv', label: 'Exit Presentation', keys: 'Escape' }
];

const DEFAULT_STATE = {
  theme: 'midnight',
  sidebarCollapsed: false,
  lastLessonId: null,
  favorites: [],
  recent: [],
  expandedCategories: {},
  profile: {
    displayName: 'Instructor',
    fullName: '',
    phone: '',
    email: '',
    designation: 'Hardware Diagnostics Trainer',
    description: '',
    additionalInfo: ''
  },
  branding: {
    appName: 'TECH RESCUE',
    appSubtitle: 'Desktop Teaching Dashboard',
    brandingText: 'Hardware Repair & Smartboard Lessons',
    logoSize: 38
  },
  dashboardHome: {
    title: 'TECH RESCUE',
    welcomeHeading: 'Welcome to Tech Rescue Dashboard',
    welcomeDescription: 'Select any interactive smartboard lesson from the sidebar or browse your hardware repair categories below.',
    mainText: 'All 18 original smartboard HTML lessons are preserved verbatim alongside your local files, custom folders, and personal teaching notes.',
    sectionTitles: {
      stats: 'Quick Overview',
      favorites: 'Favorite Lessons',
      recent: 'Recently Opened',
      categories: 'Lesson Categories'
    },
    visibility: {
      stats: true,
      favorites: true,
      recent: true,
      categories: true
    },
    categoryDisplayNames: {}
  },
  shortcuts: JSON.parse(JSON.stringify(DEFAULT_SHORTCUTS)),
  folders: [],
  customCategories: []
};

let manifest = { categories: [], lessons: [] };
let state = loadState();
let localFiles = [];
let notes = [];
let currentLesson = null;
let currentBlobUrl = null;
let activeNoteId = null;
let profilePicData = null;
let appLogoData = null;
let appFaviconData = null;
let pendingDeleteCallback = null;

function deepMerge(target, source) {
  const out = Object.assign({}, target);
  if (!source || typeof source !== 'object') return out;
  for (const key of Object.keys(source)) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      out[key] = deepMerge(target[key] || {}, source[key]);
    } else {
      out[key] = source[key];
    }
  }
  return out;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
    return deepMerge(DEFAULT_STATE, JSON.parse(raw));
  } catch (e) {
    return JSON.parse(JSON.stringify(DEFAULT_STATE));
  }
}

function saveState(silent = false) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (!silent) toast('Settings saved locally in browser storage.', 'success');
    return true;
  } catch (e) {
    toast('Failed to save settings: ' + e.message, 'error');
    return false;
  }
}

function toast(message, type = 'info') {
  const wrap = document.getElementById('toastContainer');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = message;
  wrap.appendChild(el);
  setTimeout(() => { el.remove(); }, 3400);
}

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024, sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function allCategories() {
  return [...manifest.categories, ...(state.customCategories || [])];
}

function getCategoryDisplayName(cat) {
  return (state.dashboardHome.categoryDisplayNames && state.dashboardHome.categoryDisplayNames[cat.id]) || cat.displayName || cat.name;
}

function allLessonsList() {
  const cats = allCategories();
  const localAsLessons = localFiles.map(f => ({
    id: f.id,
    title: f.name.replace(/\.[^.]+$/, ''),
    filename: f.name,
    categoryId: f.categoryId || (cats[0] && cats[0].id) || 'cat_1',
    folderId: f.folderId || '',
    categoryName: (cats.find(c => c.id === f.categoryId) || {}).name || 'Uncategorized',
    size: f.size,
    type: f.type,
    uploadedAt: f.uploadedAt,
    source: 'local'
  }));
  return [...manifest.lessons, ...localAsLessons];
}

/* ---------- Initialization ---------- */
async function init() {
  applyTheme(state.theme, true);
  if (state.sidebarCollapsed) {
    document.getElementById('sidebar').classList.add('collapsed');
  }
  try {
    const res = await fetch('data/manifest.json');
    manifest = await res.json();
  } catch (e) {
    console.warn('Manifest fetch failed:', e);
  }

  try {
    localFiles = await TRDB.getAllFiles();
    notes = await TRDB.getAllNotes();
    profilePicData = await TRDB.getAsset('profilePic');
    appLogoData = await TRDB.getAsset('appLogo');
    appFaviconData = await TRDB.getAsset('appFavicon');
  } catch (e) {
    console.warn('IndexedDB unavailable:', e);
  }

  applyBranding();
  applyProfileUI();
  renderSidebar();
  renderHome();
  bindEvents();
  populateAllSettingsForms();

  if (state.lastLessonId) {
    const found = allLessonsList().find(l => l.id === state.lastLessonId);
    if (found) openLesson(found.id, false);
  }
}

function applyTheme(theme, silent = false) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  const sel = document.getElementById('themeSelect');
  if (sel) sel.value = theme;
  if (!silent) saveState(true);
}

function applyBranding() {
  const b = state.branding;
  document.getElementById('sidebarAppName').textContent = b.appName || 'TECH RESCUE';
  document.getElementById('sidebarAppSub').textContent = b.appSubtitle || 'Desktop Teaching Dashboard';
  document.title = `${b.appName || 'TECH RESCUE'} – ${b.appSubtitle || 'Desktop Teaching Dashboard'}`;

  const logoWrap = document.getElementById('sidebarLogoWrap');
  const size = Number(b.logoSize) || 38;
  logoWrap.style.width = size + 'px';
  logoWrap.style.height = size + 'px';
  if (appLogoData) {
    logoWrap.innerHTML = `<img src="${appLogoData}" alt="Logo" />`;
  } else {
    logoWrap.textContent = 'TR';
  }

  let link = document.querySelector("link[rel~='icon']");
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  if (appFaviconData) link.href = appFaviconData;
}

function applyProfileUI() {
  const p = state.profile;
  const name = p.displayName || p.fullName || 'Instructor';
  document.getElementById('sidebarProfileName').textContent = name;
  document.getElementById('sidebarProfileRole').textContent = p.designation || 'Private Profile';
  const av = document.getElementById('sidebarAvatar');
  if (profilePicData) {
    av.innerHTML = `<img src="${profilePicData}" alt="Profile" />`;
  } else {
    av.textContent = name.charAt(0).toUpperCase();
  }
}

/* ---------- Navigation & Views ---------- */
function switchView(viewName) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const target = document.getElementById('view-' + viewName);
  if (target) target.classList.add('active');
  const nav = document.querySelector(`.nav-item[data-view="${viewName}"]`);
  if (nav) nav.classList.add('active');

  if (viewName === 'home') renderHome();
  if (viewName === 'notes') renderNotesView('standalone');
  if (viewName === 'settings') populateAllSettingsForms();
}

function switchSettingsTab(tabName) {
  document.querySelectorAll('.settings-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.settings-panel').forEach(p => p.classList.remove('active'));
  const btn = document.querySelector(`.settings-tab[data-tab="${tabName}"]`);
  const panel = document.getElementById('panel-' + tabName);
  if (btn) btn.classList.add('active');
  if (panel) panel.classList.add('active');
  if (tabName === 'files') renderFilesTable();
  if (tabName === 'folders') {
    renderFoldersTable();
    if (typeof rfcCCMt9jxJsDqTBXGeaCrr616tdvW3emh === 'function') rfcCCMt9jxJsDqTBXGeaCrr616tdvW3emh();
  }
  if (tabName === 'delete') renderDeleteCenter();
  if (tabName === 'notes') renderNotesView('settings');
  if (tabName === 'shortcuts') renderShortcutsTable();
  if (tabName === 'editor') renderDashboardEditor();
  if (tabName === 'backup') renderStorageStats();
}

/* ---------- Sidebar Rendering ---------- */
function renderSidebar() {
  const container = document.getElementById('sidebarCategories');
  const cats = allCategories();
  const lessons = allLessonsList();
  container.innerHTML = '';

  cats.forEach(cat => {
    const catLessons = lessons.filter(l => l.categoryId === cat.id);
    const catFolders = state.folders.filter(f => f.categoryId === cat.id);
    const isExpanded = !!state.expandedCategories[cat.id];

    const grp = document.createElement('div');
    grp.className = 'cat-group';

    const row = document.createElement('button');
    row.className = 'cat-row';
    row.innerHTML = `
      <span class="cat-dot" style="background:${esc(cat.color || '#6366f1')}"></span>
      <span class="hide-collapsed" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(getCategoryDisplayName(cat))}</span>
      <span class="cat-count hide-collapsed">${catLessons.length}</span>
    `;
    row.onclick = () => {
      state.expandedCategories[cat.id] = !state.expandedCategories[cat.id];
      saveState(true);
      renderSidebar();
    };
    grp.appendChild(row);

    if (isExpanded) {
      const childWrap = document.createElement('div');
      childWrap.className = 'cat-children hide-collapsed';
      catFolders.forEach(folder => {
        const fLabel = document.createElement('div');
        fLabel.style.cssText = 'font-size:11.5px;font-weight:700;padding:5px 6px;display:flex;align-items:center;gap:6px;color:' + (folder.color || 'var(--accent)');
        fLabel.innerHTML = `<span>${esc(folder.icon || '📁')}</span><span>${esc(folder.name)}</span>`;
        childWrap.appendChild(fLabel);
        catLessons.filter(l => l.folderId === folder.id).forEach(l => {
          childWrap.appendChild(makeLessonLink(l));
        });
      });
      catLessons.filter(l => !l.folderId).forEach(l => {
        childWrap.appendChild(makeLessonLink(l));
      });
      grp.appendChild(childWrap);
    }
    container.appendChild(grp);
  });
}

function makeLessonLink(l) {
  const btn = document.createElement('button');
  btn.className = 'lesson-link' + (currentLesson && currentLesson.id === l.id ? ' active' : '');
  btn.title = l.title + (l.source === 'local' ? ' (Local Upload)' : ' (Repository)');
  btn.textContent = (l.source === 'local' ? '📎 ' : '📄 ') + l.title;
  btn.onclick = () => openLesson(l.id);
  return btn;
}

/* ---------- Home Dashboard Rendering ---------- */
function renderHome(previewOverride = null) {
  const dh = previewOverride || state.dashboardHome;
  const lessons = allLessonsList();
  const cats = allCategories();
  const favLessons = lessons.filter(l => state.favorites.includes(l.id));
  const recentLessons = state.recent.map(id => lessons.find(l => l.id === id)).filter(Boolean);

  document.getElementById('homeWelcomeHeading').textContent = dh.welcomeHeading || 'Welcome to Tech Rescue Dashboard';
  document.getElementById('homeWelcomeDesc').textContent = dh.welcomeDescription || '';
  document.getElementById('homeMainText').textContent = dh.mainText || '';

  const statsEl = document.getElementById('homeStatsSection');
  statsEl.style.display = dh.visibility.stats ? '' : 'none';
  document.getElementById('statRepoCount').textContent = manifest.lessons.length;
  document.getElementById('statLocalCount').textContent = localFiles.length;
  document.getElementById('statCatCount').textContent = cats.length;
  document.getElementById('statFolderCount').textContent = state.folders.length;
  document.getElementById('statNoteCount').textContent = notes.length;

  const favSec = document.getElementById('homeFavSection');
  favSec.style.display = (dh.visibility.favorites && favLessons.length > 0) ? '' : 'none';
  document.getElementById('homeFavTitle').textContent = dh.sectionTitles.favorites || 'Favorite Lessons';
  document.getElementById('homeFavGrid').innerHTML = favLessons.map(l => lessonCardHtml(l)).join('');

  const recSec = document.getElementById('homeRecentSection');
  recSec.style.display = (dh.visibility.recent && recentLessons.length > 0) ? '' : 'none';
  document.getElementById('homeRecentTitle').textContent = dh.sectionTitles.recent || 'Recently Opened';
  document.getElementById('homeRecentGrid').innerHTML = recentLessons.slice(0, 6).map(l => lessonCardHtml(l)).join('');

  const catSec = document.getElementById('homeCatSection');
  catSec.style.display = dh.visibility.categories ? '' : 'none';
  document.getElementById('homeCatTitle').textContent = dh.sectionTitles.categories || 'Lesson Categories';
  document.getElementById('homeCatGrid').innerHTML = cats.map(c => {
    const count = lessons.filter(l => l.categoryId === c.id).length;
    return `<div class="card" style="border-top:3px solid ${esc(c.color || '#6366f1')}" onclick="expandAndShowCat('${esc(c.id)}')">
      <div class="card-title">${esc(c.icon || '📁')} ${esc(getCategoryDisplayName(c))}</div>
      <div class="card-desc">${count} lesson(s)</div>
      <span class="badge ${c.source === 'repo' ? 'badge-repo' : 'badge-local'}">${c.source === 'repo' ? 'GitHub Repo' : 'Custom Category'}</span>
    </div>`;
  }).join('');
}

function lessonCardHtml(l) {
  return `<div class="card" onclick="openLesson('${esc(l.id)}')">
    <div class="card-title">${esc(l.title)}</div>
    <div class="card-desc">${esc(l.categoryName)} • ${formatBytes(l.size)}</div>
    <span class="badge ${l.source === 'repo' ? 'badge-repo' : 'badge-local'}">${l.source === 'repo' ? 'GitHub Repo' : 'Local Storage'}</span>
  </div>`;
}

window.expandAndShowCat = (catId) => {
  state.expandedCategories[catId] = true;
  saveState(true);
  renderSidebar();
  const l = allLessonsList().find(x => x.categoryId === catId);
  if (l) openLesson(l.id);
};

/* ---------- Viewer ---------- */
async function openLesson(id, saveHistory = true) {
  const lessons = allLessonsList();
  const lesson = lessons.find(l => l.id === id);
  if (!lesson) return;
  currentLesson = lesson;
  state.lastLessonId = lesson.id;
  if (saveHistory) {
    state.recent = [lesson.id, ...state.recent.filter(x => x !== lesson.id)].slice(0, 12);
    saveState(true);
  }

  document.getElementById('viewerTitle').textContent = lesson.title;
  document.getElementById('viewerSourceBadge').textContent = lesson.source === 'repo' ? 'GitHub Repo' : 'Local Upload';
  document.getElementById('viewerSourceBadge').className = 'badge ' + (lesson.source === 'repo' ? 'badge-repo' : 'badge-local');
  const favBtn = document.getElementById('btnToggleFav');
  favBtn.textContent = state.favorites.includes(lesson.id) ? '★ Favorited' : '☆ Favorite';

  const frame = document.getElementById('viewerFrame');
  if (currentBlobUrl) { URL.revokeObjectURL(currentBlobUrl); currentBlobUrl = null; }

  if (lesson.source === 'repo') {
    frame.src = lesson.path;
  } else {
    const rec = await TRDB.getFile(lesson.id);
    if (!rec) { toast('Local file not found in IndexedDB.', 'error'); return; }
    const blob = new Blob([rec.data], { type: rec.type || 'application/octet-stream' });
    currentBlobUrl = URL.createObjectURL(blob);
    if ((rec.type || '').includes('html') || (rec.type || '').includes('pdf') || (rec.type || '').startsWith('image/') || (rec.type || '').startsWith('text/')) {
      frame.src = currentBlobUrl;
    } else {
      frame.srcdoc = `<div style="font-family:sans-serif;padding:48px;text-align:center;">
        <h2>${esc(rec.name)}</h2>
        <p style="color:#666;margin:12px 0;">Preview is not supported in browser for this format (${esc(rec.type || 'binary')}).</p>
        <a href="${currentBlobUrl}" download="${esc(rec.name)}" style="display:inline-block;padding:10px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">Download File</a>
      </div>`;
    }
  }
  switchView('viewer');
  renderSidebar();
}

function stepLesson(dir) {
  const lessons = allLessonsList();
  if (!lessons.length) return;
  const idx = currentLesson ? lessons.findIndex(l => l.id === currentLesson.id) : -1;
  const next = (idx + dir + lessons.length) % lessons.length;
  openLesson(lessons[next].id);
}

/* ---------- Events & Keyboard Shortcuts ---------- */
function bindEvents() {
  document.getElementById('btnToggleSidebar').onclick = () => {
    state.sidebarCollapsed = !state.sidebarCollapsed;
    document.getElementById('sidebar').classList.toggle('collapsed', state.sidebarCollapsed);
    saveState(true);
  };
  document.getElementById('themeSelect').onchange = (e) => applyTheme(e.target.value);
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.onclick = () => switchView(btn.dataset.view);
  });
  document.querySelectorAll('.settings-tab').forEach(btn => {
    btn.onclick = () => switchSettingsTab(btn.dataset.tab);
  });
  document.getElementById('sidebarProfile').onclick = () => { switchView('settings'); switchSettingsTab('profile'); };
  document.getElementById('btnOpenSearch').onclick = openSearchModal;
  document.getElementById('searchInput').oninput = (e) => renderSearchResults(e.target.value);

  document.getElementById('btnPrevLesson').onclick = () => stepLesson(-1);
  document.getElementById('btnNextLesson').onclick = () => stepLesson(1);
  document.getElementById('btnReloadLesson').onclick = () => {
    const f = document.getElementById('viewerFrame');
    if (f.src) f.src = f.src;
  };
  document.getElementById('btnToggleFav').onclick = () => {
    if (!currentLesson) return;
    if (state.favorites.includes(currentLesson.id)) {
      state.favorites = state.favorites.filter(x => x !== currentLesson.id);
    } else {
      state.favorites.push(currentLesson.id);
    }
    saveState(true);
    document.getElementById('btnToggleFav').textContent = state.favorites.includes(currentLesson.id) ? '★ Favorited' : '☆ Favorite';
  };
  document.getElementById('btnFullscreen').onclick = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
  };
  document.getElementById('btnTVMode').onclick = () => {
    document.body.classList.toggle('presentation-mode');
  };

  const dz = document.getElementById('fileDropzone');
  const fi = document.getElementById('fileInputPicker');
  dz.onclick = () => fi.click();
  dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('dragover'); };
  dz.ondragleave = () => dz.classList.remove('dragover');
  dz.ondrop = (e) => {
    e.preventDefault();
    dz.classList.remove('dragover');
    handleFileUpload(e.dataTransfer.files);
  };
  fi.onchange = (e) => { handleFileUpload(e.target.files); fi.value = ''; };

  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const inInput = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    const combo = eventToCombo(e);
    if (combo === 'Escape') {
      document.body.classList.remove('presentation-mode');
      closeAllModals();
      return;
    }
    if (inInput) return;
    const match = (state.shortcuts || []).find(s => normalizeCombo(s.keys) === normalizeCombo(combo));
    if (!match) return;
    e.preventDefault();
    executeShortcut(match.action);
  });
}

function eventToCombo(e) {
  const parts = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (!['Control', 'Alt', 'Shift', 'Meta'].includes(k)) parts.push(k);
  return parts.join('+');
}
function normalizeCombo(c) { return (c || '').toLowerCase().replace(/\s+/g, ''); }

function executeShortcut(action) {
  if (action === 'home') switchView('home');
  else if (action === 'search') openSearchModal();
  else if (action === 'sidebar') document.getElementById('btnToggleSidebar').click();
  else if (action === 'reload') document.getElementById('btnReloadLesson').click();
  else if (action === 'prev') stepLesson(-1);
  else if (action === 'next') stepLesson(1);
  else if (action === 'exit_tv') document.body.classList.remove('presentation-mode');
  else if (action === 'notes') switchView('notes');
  else if (action === 'settings') switchView('settings');
}

/* ---------- Search Modal ---------- */
function openSearchModal() {
  document.getElementById('searchModal').classList.add('open');
  const inp = document.getElementById('searchInput');
  inp.value = '';
  renderSearchResults('');
  setTimeout(() => inp.focus(), 50);
}
function renderSearchResults(q) {
  const term = q.trim().toLowerCase();
  const list = allLessonsList().filter(l => !term || l.title.toLowerCase().includes(term) || l.categoryName.toLowerCase().includes(term));
  const noteHits = notes.filter(n => term && ((n.title || '').toLowerCase().includes(term) || (n.content || '').toLowerCase().includes(term)));
  const el = document.getElementById('searchResults');
  let html = list.slice(0, 20).map(l => `
    <div class="card" style="padding:10px 12px;margin-bottom:6px;" onclick="closeAllModals();openLesson('${esc(l.id)}')">
      <div class="card-title" style="font-size:13px;">${l.source === 'repo' ? '📄' : '📎'} ${esc(l.title)}</div>
      <div class="card-desc">${esc(l.categoryName)} • ${l.source === 'repo' ? 'GitHub Repo' : 'Local Upload'}</div>
    </div>`).join('');
  if (noteHits.length) {
    html += `<div class="sidebar-section-label">Matching Notes</div>` + noteHits.map(n => `
      <div class="card" style="padding:10px 12px;margin-bottom:6px;" onclick="closeAllModals();activeNoteId='${esc(n.id)}';switchView('notes')">
        <div class="card-title" style="font-size:13px;">📝 ${esc(n.title || 'Untitled Note')}</div>
      </div>`).join('');
  }
  el.innerHTML = html || '<p style="color:var(--text-muted);padding:12px;">No matching items found.</p>';
}

function closeAllModals() {
  document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('open'));
}
function confirmDelete(title, message, onConfirm) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  pendingDeleteCallback = onConfirm;
  document.getElementById('confirmModal').classList.add('open');
}
window.execConfirmedDelete = async () => {
  closeAllModals();
  if (typeof pendingDeleteCallback === 'function') await pendingDeleteCallback();
  pendingDeleteCallback = null;
};

/* ---------- Populate Settings Forms ---------- */
function populateAllSettingsForms() {
  const p = state.profile;
  document.getElementById('profDisplayName').value = p.displayName || '';
  document.getElementById('profFullName').value = p.fullName || '';
  document.getElementById('profPhone').value = p.phone || '';
  document.getElementById('profEmail').value = p.email || '';
  document.getElementById('profDesignation').value = p.designation || '';
  document.getElementById('profDescription').value = p.description || '';
  document.getElementById('profAdditional').value = p.additionalInfo || '';
  renderProfilePreview();

  const b = state.branding;
  document.getElementById('brandAppName').value = b.appName || 'TECH RESCUE';
  document.getElementById('brandAppSubtitle').value = b.appSubtitle || 'Desktop Teaching Dashboard';
  document.getElementById('brandText').value = b.brandingText || '';
  document.getElementById('brandLogoSize').value = b.logoSize || 38;
  renderLogoPreview();

  fillCategoryAndFolderSelects();
  renderShortcutsTable();
  renderDashboardEditor();
  renderFilesTable();
  renderFoldersTable();
  if (typeof rfcCCMt9jxJsDqTBXGeaCrr616tdvW3emh === 'function') rfcCCMt9jxJsDqTBXGeaCrr616tdvW3emh();
  renderStorageStats();
  renderDeleteCenter();
  renderNotesView('settings');
}

function fillCategoryAndFolderSelects() {
  const cats = allCategories();
  const catOpts = cats.map(c => `<option value="${esc(c.id)}">${esc(getCategoryDisplayName(c))}</option>`).join('');
  ['uploadCategorySelect', 'folderCategorySelect', 'noteCategorySelect', 'stNoteCategorySelect'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = catOpts;
  });
  const folderOpts = `<option value="">(Root / No Folder)</option>` + state.folders.map(f => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('');
  ['uploadFolderSelect', 'noteFolderSelect', 'stNoteFolderSelect'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = folderOpts;
  });
  const lessonOpts = `<option value="">(None)</option>` + manifest.lessons.map(l => `<option value="${esc(l.id)}">${esc(l.title)}</option>`).join('');
  ['noteLessonSelect', 'stNoteLessonSelect'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = lessonOpts;
  });
}

/* ---------- 1. PROFILE MANAGEMENT ---------- */
function renderProfilePreview() {
  const box = document.getElementById('profilePicPreview');
  if (profilePicData) box.innerHTML = `<img src="${profilePicData}" alt="Preview" />`;
  else box.textContent = (state.profile.displayName || 'I').charAt(0).toUpperCase();
}
window.handleProfilePicUpload = (input) => {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (e) => {
    profilePicData = e.target.result;
    await TRDB.setAsset('profilePic', profilePicData);
    renderProfilePreview();
    applyProfileUI();
    toast('Profile picture updated.', 'success');
  };
  reader.readAsDataURL(file);
};
window.removeProfilePic = async () => {
  profilePicData = null;
  await TRDB.deleteAsset('profilePic');
  renderProfilePreview();
  applyProfileUI();
  toast('Profile picture removed.', 'info');
};
window.saveProfileForm = () => {
  state.profile = {
    displayName: document.getElementById('profDisplayName').value.trim(),
    fullName: document.getElementById('profFullName').value.trim(),
    phone: document.getElementById('profPhone').value.trim(),
    email: document.getElementById('profEmail').value.trim(),
    designation: document.getElementById('profDesignation').value.trim(),
    description: document.getElementById('profDescription').value.trim(),
    additionalInfo: document.getElementById('profAdditional').value.trim()
  };
  saveState();
  applyProfileUI();
};

/* ---------- 2. KEYBOARD SHORTCUTS ---------- */
function renderShortcutsTable() {
  const tbody = document.getElementById('shortcutsTableBody');
  if (!tbody) return;
  tbody.innerHTML = (state.shortcuts || []).map((s) => `
    <tr>
      <td>${esc(s.label)}</td>
      <td><span class="kbd" style="margin:0">${esc(s.keys)}</span></td>
      <td><code>${esc(s.action)}</code></td>
      <td>
        <button class="btn btn-sm" onclick="editShortcut('${esc(s.id)}')">Edit</button>
        <button class="btn btn-sm btn-danger-outline" onclick="deleteShortcut('${esc(s.id)}')">Delete</button>
      </td>
    </tr>`).join('');
}
window.saveShortcutForm = () => {
  const label = document.getElementById('scLabel').value.trim();
  const keys = document.getElementById('scKeys').value.trim();
  const action = document.getElementById('scAction').value;
  const editId = document.getElementById('scEditId').value;
  if (!label || !keys) { toast('Please provide both label and key combination.', 'error'); return; }
  const conflict = state.shortcuts.find(s => normalizeCombo(s.keys) === normalizeCombo(keys) && s.id !== editId);
  if (conflict) { toast(`Conflict detected! "${keys}" is already assigned to "${conflict.label}".`, 'error'); return; }
  if (editId) {
    const idx = state.shortcuts.findIndex(s => s.id === editId);
    if (idx >= 0) state.shortcuts[idx] = { id: editId, label, keys, action };
  } else {
    state.shortcuts.push({ id: 'sc_' + Date.now(), label, keys, action });
  }
  document.getElementById('scEditId').value = '';
  document.getElementById('scLabel').value = '';
  document.getElementById('scKeys').value = '';
  saveState();
  renderShortcutsTable();
};
window.editShortcut = (id) => {
  const s = state.shortcuts.find(x => x.id === id);
  if (!s) return;
  document.getElementById('scEditId').value = s.id;
  document.getElementById('scLabel').value = s.label;
  document.getElementById('scKeys').value = s.keys;
  document.getElementById('scAction').value = s.action;
};
window.deleteShortcut = (id) => {
  const s = state.shortcuts.find(x => x.id === id);
  if (!s) return;
  confirmDelete('Delete Shortcut', `Delete shortcut "${s.label}" (${s.keys})?`, () => {
    state.shortcuts = state.shortcuts.filter(x => x.id !== id);
    saveState();
    renderShortcutsTable();
  });
};
window.resetDefaultShortcuts = () => {
  state.shortcuts = JSON.parse(JSON.stringify(DEFAULT_SHORTCUTS));
  saveState();
  renderShortcutsTable();
};

/* ---------- 3. DASHBOARD HOME EDITOR ---------- */
function renderDashboardEditor() {
  const dh = state.dashboardHome;
  document.getElementById('dhTitle').value = dh.title || '';
  document.getElementById('dhWelcomeHeading').value = dh.welcomeHeading || '';
  document.getElementById('dhWelcomeDesc').value = dh.welcomeDescription || '';
  document.getElementById('dhMainText').value = dh.mainText || '';
  document.getElementById('dhVisStats').checked = !!dh.visibility.stats;
  document.getElementById('dhVisFav').checked = !!dh.visibility.favorites;
  document.getElementById('dhVisRecent').checked = !!dh.visibility.recent;
  document.getElementById('dhVisCat').checked = !!dh.visibility.categories;
}
window.saveDashboardEditor = () => {
  state.dashboardHome.title = document.getElementById('dhTitle').value.trim();
  state.dashboardHome.welcomeHeading = document.getElementById('dhWelcomeHeading').value.trim();
  state.dashboardHome.welcomeDescription = document.getElementById('dhWelcomeDesc').value.trim();
  state.dashboardHome.mainText = document.getElementById('dhMainText').value.trim();
  state.dashboardHome.visibility = {
    stats: document.getElementById('dhVisStats').checked,
    favorites: document.getElementById('dhVisFav').checked,
    recent: document.getElementById('dhVisRecent').checked,
    categories: document.getElementById('dhVisCat').checked
  };
  saveState();
  renderHome();
};
window.resetDashboardEditor = () => {
  state.dashboardHome = JSON.parse(JSON.stringify(DEFAULT_STATE.dashboardHome));
  saveState();
  renderDashboardEditor();
  renderHome();
};

/* ---------- 4. WEB APP BRANDING ---------- */
function renderLogoPreview() {
  const box = document.getElementById('brandLogoPreview');
  if (appLogoData) box.innerHTML = `<img src="${appLogoData}" alt="App Logo" />`;
  else box.textContent = 'TR';
}
window.handleLogoUpload = (input) => {
  const f = input.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = async (e) => {
    appLogoData = e.target.result;
    await TRDB.setAsset('appLogo', appLogoData);
    renderLogoPreview();
    applyBranding();
    toast('Application logo updated.', 'success');
