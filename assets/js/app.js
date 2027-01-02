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
  const overrides = state.fileMoves || {};
  const repoWithMoves = manifest.lessons.map(l => {
    const ov = overrides[l.id];
    if (!ov) return l;
    const targetCat = cats.find(c => c.id === ov.categoryId);
    return Object.assign({}, l, {
      categoryId: ov.categoryId || l.categoryId,
      folderId: ov.folderId !== undefined ? ov.folderId : (l.folderId || ''),
      categoryName: (targetCat && (targetCat.displayName || targetCat.name)) || l.categoryName
    });
  });
  return [...repoWithMoves, ...localAsLessons];
}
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
    const finalLogo = appLogoData || 'assets/app-logo.png';
  logoWrap.innerHTML = `<img src="${finalLogo}" alt="Logo" onerror="this.parentElement.textContent='TR';" />`;

  let link = document.querySelector("link[rel~='icon']");
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = appFaviconData || 'assets/favicon.ico';
}

function applyProfileUI() {
  const p = state.profile;
  const name = p.displayName || p.fullName || 'Instructor';
  document.getElementById('sidebarProfileName').textContent = name;
  document.getElementById('sidebarProfileRole').textContent = p.designation || 'Private Profile';
  const av = document.getElementById('sidebarAvatar');
  const finalAvatar = profilePicData || 'assets/profile-pic.png';
  av.innerHTML = `<img src="${finalAvatar}" alt="Profile" onerror="this.parentElement.textContent='${esc(name.charAt(0).toUpperCase())}';" />`;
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
    rfcCCMt9jxJsDqTBXGeaCrr616tdvW3emh();
    renderMoveFileControls();
    renderFoldersTable();
  }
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

  const bannerImg = document.querySelector('#homeTopBanner img');
  if (bannerImg && !bannerImg.getAttribute('src')) {
    bannerImg.src = 'assets/dashboard-banner.jpg';
  }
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
  const lower = (lesson.filename || lesson.path || '').toLowerCase();
  const isDirectPreview = lower.endsWith('.html') || lower.endsWith('.htm') || lower.endsWith('.pdf') || lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp') || lower.endsWith('.svg') || lower.endsWith('.txt');
  if (isDirectPreview) {
    frame.src = lesson.path;
  } else {
    frame.srcdoc = `<div style="font-family:sans-serif;padding:48px;text-align:center;">
      <h2>${esc(lesson.filename || lesson.title)}</h2>
      <p style="color:#666;margin:12px 0;">Word / Excel / PPT ഫയലുകൾ ബ്രൗസറിൽ നേരിട്ട് കാണാൻ കഴിയില്ല. താഴെ ക്ലിക്ക് ചെയ്ത് ഡൗൺലോഡ് ചെയ്യുക.</p>
      <a href="${esc(lesson.path)}" download style="display:inline-block;padding:10px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">Download File</a>
    </div>`;
  }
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
  if (typeof renderMoveFileControls === 'function') renderMoveFileControls();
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
  };
  r.readAsDataURL(f);
};
window.handleFaviconUpload = (input) => {
  const f = input.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = async (e) => {
    appFaviconData = e.target.result;
    await TRDB.setAsset('appFavicon', appFaviconData);
    applyBranding();
    toast('Favicon updated.', 'success');
  };
  r.readAsDataURL(f);
};
window.saveBrandingForm = () => {
  state.branding = {
    appName: document.getElementById('brandAppName').value.trim() || 'TECH RESCUE',
    appSubtitle: document.getElementById('brandAppSubtitle').value.trim() || 'Desktop Teaching Dashboard',
    brandingText: document.getElementById('brandText').value.trim(),
    logoSize: Number(document.getElementById('brandLogoSize').value) || 38
  };
  saveState();
  applyBranding();
};
window.resetBranding = async () => {
  state.branding = JSON.parse(JSON.stringify(DEFAULT_STATE.branding));
  appLogoData = null;
  appFaviconData = null;
  await TRDB.deleteAsset('appLogo');
  await TRDB.deleteAsset('appFavicon');
  renderLogoPreview();
  populateAllSettingsForms();
  applyBranding();
  saveState();
};

/* ---------- 5. FILE UPLOAD & DOWNLOAD MANAGER ---------- */
async function handleFileUpload(fileList) {
  if (!fileList || !fileList.length) return;
  const catId = document.getElementById('uploadCategorySelect').value;
  const folderId = document.getElementById('uploadFolderSelect').value;
  const bar = document.getElementById('uploadProgressFill');
  let added = 0;

  for (let i = 0; i < fileList.length; i++) {
    const file = fileList[i];
    const dup = localFiles.find(f => f.name === file.name && f.size === file.size && f.categoryId === catId && f.folderId === folderId);
    if (dup) {
      toast(`Skipped duplicate: ${file.name}`, 'info');
      continue;
    }
    const buf = await file.arrayBuffer();
    const record = {
      id: 'local_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      name: file.name,
      type: file.type || 'application/octet-stream',
      size: file.size,
      categoryId: catId,
      folderId: folderId,
      uploadedAt: new Date().toISOString(),
      data: buf
    };
    await TRDB.putFile(record);
    localFiles.push(record);
    added++;
    bar.style.width = Math.round(((i + 1) / fileList.length) * 100) + '%';
  }
  setTimeout(() => { bar.style.width = '0%'; }, 900);
  renderFilesTable();
  renderSidebar();
  renderHome();
  toast(`Uploaded ${added} file(s) to local IndexedDB storage.`, 'success');
}

function renderFilesTable() {
  const tbody = document.getElementById('filesTableBody');
  if (!tbody) return;
  const rows = [];
  localFiles.forEach(f => {
    const cat = allCategories().find(c => c.id === f.categoryId);
    rows.push(`<tr>
      <td>${esc(f.name)} <span class="badge badge-local">Local</span></td>
      <td>${esc(cat ? getCategoryDisplayName(cat) : '—')}</td>
      <td>${formatBytes(f.size)}</td>
      <td>${new Date(f.uploadedAt).toLocaleDateString()}</td>
      <td>
        <button class="btn btn-sm" onclick="openLesson('${esc(f.id)}')">Open</button>
        <button class="btn btn-sm" onclick="downloadLocalFile('${esc(f.id)}')">Download</button>
        <button class="btn btn-sm btn-danger-outline" onclick="promptDeleteLocalFile('${esc(f.id)}')">Delete</button>
      </td>
    </tr>`);
  });
  manifest.lessons.forEach(l => {
    rows.push(`<tr>
      <td>${esc(l.filename)} <span class="badge badge-repo">GitHub Repo</span></td>
      <td>${esc(l.categoryName)}</td>
      <td>${formatBytes(l.size)}</td>
      <td>Repository</td>
      <td>
        <button class="btn btn-sm" onclick="openLesson('${esc(l.id)}')">Open</button>
        <a class="btn btn-sm" href="${esc(l.path)}" download>Download</a>
      </td>
    </tr>`);
  });
  tbody.innerHTML = rows.join('');
}

window.downloadLocalFile = async (id) => {
  const rec = await TRDB.getFile(id);
  if (!rec) return;
  const url = URL.createObjectURL(new Blob([rec.data], { type: rec.type }));
  const a = document.createElement('a');
  a.href = url; a.download = rec.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
window.promptDeleteLocalFile = (id) => {
  const rec = localFiles.find(f => f.id === id);
  if (!rec) return;
  confirmDelete('Delete Local File', `Delete "${rec.name}" from browser-local IndexedDB storage?`, async () => {
    await TRDB.deleteFile(id);
    localFiles = localFiles.filter(f => f.id !== id);
    renderFilesTable();
    renderSidebar();
    renderHome();
    toast('Local file deleted.', 'success');
  });
};

/* ---------- 6. FOLDER MANAGEMENT ---------- */
window.createFolder = () => {
  const name = document.getElementById('folderNameInput').value.trim();
  const catId = document.getElementById('folderCategorySelect').value;
  const color = document.getElementById('folderColorInput').value;
  const icon = document.getElementById('folderIconInput').value.trim() || '📁';
  const desc = document.getElementById('folderDescInput').value.trim();
  if (!name) { toast('Folder name is required.', 'error'); return; }
  state.folders.push({ id: 'fld_' + Date.now(), name, categoryId: catId, color, icon, description: desc });
  document.getElementById('folderNameInput').value = '';
  document.getElementById('folderDescInput').value = '';
  saveState();
  fillCategoryAndFolderSelects();
  renderFoldersTable();
  renderSidebar();
};
function renderFoldersTable() {
  const tbody = document.getElementById('foldersTableBody');
  if (!tbody) return;
  const lessons = allLessonsList();
  tbody.innerHTML = state.folders.map(f => {
    const cat = allCategories().find(c => c.id === f.categoryId);
    const count = lessons.filter(x => x.folderId === f.id).length;
    return `<tr>
      <td><span style="color:${esc(f.color)}">${esc(f.icon || '📁')}</span> <strong>${esc(f.name)}</strong></td>
      <td>${esc(cat ? getCategoryDisplayName(cat) : '—')}</td>
      <td style="color:var(--text-secondary);font-size:12px;">${esc(f.description || '—')}</td>
      <td><input type="color" value="${esc(f.color || '#38bdf8')}" onchange="updateFolderColor('${esc(f.id)}', this.value)" /></td>
      <td>${count} file(s)</td>
      <td>
        <button class="btn btn-sm" onclick="editFolderDetails('${esc(f.id)}')">Edit</button>
        <button class="btn btn-sm" onclick="renameFolder('${esc(f.id)}')">Rename</button>
        <button class="btn btn-sm btn-danger-outline" onclick="deleteFolder('${esc(f.id)}')">Delete</button>
      </td>
    </tr>`;
  }).join('') || '<tr><td colspan="6" style="color:var(--text-muted)">No custom folders created yet.</td></tr>';
}

window.updateFolderColor = (id, color) => {
  const f = state.folders.find(x => x.id === id);
  if (f) { f.color = color; saveState(true); renderSidebar(); }
};
window.renameFolder = (id) => {
  const f = state.folders.find(x => x.id === id);
  if (!f) return;
  const n = prompt('Rename folder:', f.name);
  if (n && n.trim()) { f.name = n.trim(); saveState(); fillCategoryAndFolderSelects(); renderFoldersTable(); renderSidebar(); }
};
window.deleteFolder = (id) => {
  const f = state.folders.find(x => x.id === id);
  if (!f) return;
  const count = localFiles.filter(x => x.folderId === id).length;
  confirmDelete('Delete Folder', `Delete folder "${f.name}"? ${count ? count + ' file(s) inside will be moved to category root.' : ''}`, async () => {
    for (const file of localFiles) {
      if (file.folderId === id) { file.folderId = ''; await TRDB.putFile(file); }
    }
    state.folders = state.folders.filter(x => x.id !== id);
    saveState();
    fillCategoryAndFolderSelects();
    renderFoldersTable();
    renderSidebar();
  });
};

window.editFolderDetails = (id) => {
  const f = state.folders.find(x => x.id === id);
  if (!f) return;
  const nextIcon = prompt('Icon / Emoji:', f.icon || '📁');
  if (nextIcon !== null && nextIcon.trim()) f.icon = nextIcon.trim();
  const nextDesc = prompt('Description:', f.description || '');
  if (nextDesc !== null) f.description = nextDesc.trim();
  const cats = allCategories();
  const catHint = cats.map((c, i) => `${i + 1}: ${getCategoryDisplayName(c)}`).join('\n');
  const pick = prompt(`Move folder to category number (leave blank to keep):\n${catHint}`);
  if (pick && pick.trim()) {
    const idx = Number(pick.trim()) - 1;
    if (cats[idx]) f.categoryId = cats[idx].id;
  }
  saveState();
  fillCategoryAndFolderSelects();
  renderFoldersTable();
  renderSidebar();
};

window.addSidebarCategory = () => {
  const name = (document.getElementById('newCatNameInput')?.value || '').trim();
  const icon = (document.getElementById('newCatIconInput')?.value || '📁').trim() || '📁';
  const color = document.getElementById('newCatColorInput')?.value || '#ec4899';
  if (!name) { toast('Category name is required.', 'error'); return; }
  state.customCategories = state.customCategories || [];
  const newCat = { id: 'custom_cat_' + Date.now(), name, displayName: name, color, icon, source: 'local' };
  state.customCategories.push(newCat);
  state.expandedCategories[newCat.id] = true;
  document.getElementById('newCatNameInput').value = '';
  saveState();
  fillCategoryAndFolderSelects();
  rfcCCMt9jxJsDqTBXGeaCrr616tdvW3emh();
  renderSidebar();
  renderHome();
  toast('New category added to sidebar.', 'success');
};

window.renameAnyCategory = (catId) => {
  const cat = allCategories().find(c => c.id === catId);
  if (!cat) return;
  const current = getCategoryDisplayName(cat);
  const nextName = prompt('Edit category display name:', current);
  if (!nextName || !nextName.trim()) return;
  state.dashboardHome.categoryDisplayNames = state.dashboardHome.categoryDisplayNames || {};
  state.dashboardHome.categoryDisplayNames[catId] = nextName.trim();
  const custom = (state.customCategories || []).find(c => c.id === catId);
  if (custom) { custom.name = nextName.trim(); custom.displayName = nextName.trim(); }
  saveState();
  fillCategoryAndFolderSelects();
  rfcCCMt9jxJsDqTBXGeaCrr616tdvW3emh();
  renderFoldersTable();
  renderFilesTable();
  renderSidebar();
  renderHome();
  toast('Category name updated.', 'success');
};

function rfcCCMt9jxJsDqTBXGeaCrr616tdvW3emh() {
  const tbody = document.getElementById('categoryManageBody');
  if (!tbody) return;
  const cats = allCategories();
  tbody.innerHTML = cats.map(c => `
    <tr>
      <td><span class="cat-dot" style="display:inline-block;margin-right:6px;background:${esc(c.color || '#6366f1')}"></span>${esc(c.icon || '📁')}</td>
      <td><span class="badge ${c.source === 'repo' ? 'badge-repo' : 'badge-local'}">${c.source === 'repo' ? 'Repo' : 'Custom'}</span></td>
      <td><strong>${esc(getCategoryDisplayName(c))}</strong></td>
      <td><button class="btn btn-sm" onclick="renameAnyCategory('${esc(c.id)}')">Edit Name</button></td>
    </tr>
  `).join('');
}

function renderMoveFileControls() {
  const fileSel = document.getElementById('moveFileSelect');
  const catSel = document.getElementById('moveTargetCategorySelect');
  if (!fileSel || !catSel) return;
  const files = allLessonsList();
  const cats = allCategories();
  fileSel.innerHTML = files.map(f => `<option value="${esc(f.id)}">[${f.source === 'repo' ? 'Repo' : 'Local'}] ${esc(f.filename || f.title)}</option>`).join('');
  catSel.innerHTML = cats.map(c => `<option value="${esc(c.id)}">${esc(getCategoryDisplayName(c))}</option>`).join('');
  syncMoveFolderOptions();
}

window.syncMoveFolderOptions = () => {
  const catId = document.getElementById('moveTargetCategorySelect')?.value;
  const folderSel = document.getElementById('moveTargetFolderSelect');
  if (!folderSel) return;
  const matching = state.folders.filter(f => !catId || f.categoryId === catId);
  folderSel.innerHTML = `<option value="">(Root / No Folder)</option>` + matching.map(f => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('');
};

window.moveSelectedFile = async () => {
  const fileId = document.getElementById('moveFileSelect')?.value;
  const catId = document.getElementById('moveTargetCategorySelect')?.value;
  const folderId = document.getElementById('moveTargetFolderSelect')?.value || '';
  if (!fileId || !catId) return;

  const localRec = localFiles.find(f => f.id === fileId);
  if (localRec) {
    localRec.categoryId = catId;
    localRec.folderId = folderId;
    await TRDB.putFile(localRec);
  } else {
    state.fileMoves = state.fileMoves || {};
    state.fileMoves[fileId] = { categoryId: catId, folderId };
    saveState(true);
  }
  saveState();
  renderFilesTable();
  renderFoldersTable();
  renderSidebar();
  renderHome();
  toast('File moved successfully.', 'success');
};

/* ---------- 7. SAVE & BACKUP ---------- */
function renderStorageStats() {
  const el = document.getElementById('storageStatsBox');
  if (!el) return;
  const totalBytes = localFiles.reduce((a, b) => a + (b.size || 0), 0);
  el.innerHTML = `
    <p><strong>LocalStorage Preferences:</strong> ~${formatBytes((localStorage.getItem(STORAGE_KEY) || '').length)}</p>
    <p><strong>IndexedDB Uploaded Files:</strong> ${localFiles.length} file(s) (${formatBytes(totalBytes)})</p>
    <p><strong>Personal Notes:</strong> ${notes.length} note(s)</p>
  `;
}
window.exportSettingsJSON = () => {
  const payload = { exportedAt: new Date().toISOString(), app: 'TECH RESCUE', state, notes };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `tech-rescue-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  toast('Settings & notes backup exported.', 'success');
};
window.importSettingsJSON = (input) => {
  const f = input.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = async (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (data.state) state = deepMerge(DEFAULT_STATE, data.state);
      if (Array.isArray(data.notes)) {
        for (const n of data.notes) await TRDB.putNote(n);
        notes = await TRDB.getAllNotes();
      }
      saveState();
      applyTheme(state.theme, true);
      applyBranding();
      applyProfileUI();
      populateAllSettingsForms();
      renderSidebar();
      renderHome();
      toast('Backup imported successfully!', 'success');
    } catch (err) {
      toast('Invalid backup JSON: ' + err.message, 'error');
    }
  };
  r.readAsText(f);
};
window.resetAllToDefaults = () => {
  confirmDelete('Reset All Settings', 'Reset profile, branding, shortcuts, and dashboard editor to defaults? Local uploaded files remain untouched unless deleted in Delete Management.', () => {
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    saveState();
    location.reload();
  });
};

/* ---------- 8. DELETE MANAGEMENT ---------- */
function renderDeleteCenter() {
  const el = document.getElementById('deleteCenterList');
  if (!el) return;
  let html = '';
  html += `<div class="surface-card"><strong>Local Uploaded Files (${localFiles.length})</strong><div style="margin-top:8px;" class="flex-row">` +
    (localFiles.map(f => `<button class="btn btn-sm btn-danger-outline" onclick="promptDeleteLocalFile('${esc(f.id)}')">Delete ${esc(f.name)}</button>`).join('') || '<span style="color:var(--text-muted)">None</span>') +
    `</div></div>`;
  html += `<div class="surface-card"><strong>Favorites (${state.favorites.length})</strong>
    <div style="margin-top:8px;"><button class="btn btn-sm btn-danger-outline" onclick="confirmDelete('Clear Favorites','Remove all saved favorites?',()=>{state.favorites=[];saveState();renderDeleteCenter();renderHome();})">Clear All Favorites</button></div></div>`;
  html += `<div class="surface-card"><strong>Repository Files (${manifest.lessons.length})</strong>
    <p style="font-size:12.5px;color:var(--text-secondary);margin-top:6px;">Files committed to the GitHub repository cannot be deleted from browser storage. To remove them permanently, delete them in your GitHub repository and redeploy GitHub Pages.</p></div>`;
  el.innerHTML = html;
}

/* ---------- 9. NOTE PAD ---------- */
function renderNotesView(mode) {
  const prefix = mode === 'settings' ? 'stNote' : 'note';
  const listEl = document.getElementById(prefix + 'List');
  if (!listEl) return;
  const searchVal = (document.getElementById(prefix + 'Search')?.value || '').toLowerCase();
  const filtered = notes.filter(n => !searchVal || (n.title || '').toLowerCase().includes(searchVal) || (n.content || '').toLowerCase().includes(searchVal));
  listEl.innerHTML = filtered.map(n => `
    <div class="note-item ${n.id === activeNoteId ? 'active' : ''}" onclick="selectNote('${esc(n.id)}','${mode}')">
      <div style="font-weight:700;font-size:13px;">${esc(n.title || 'Untitled Note')}</div>
      <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${new Date(n.updatedAt).toLocaleString()}</div>
    </div>`).join('') || '<div style="padding:14px;color:var(--text-muted);font-size:12.5px;">No notes yet. Click "+ New Note".</div>';
}
window.selectNote = (id, mode) => {
  activeNoteId = id;
  const n = notes.find(x => x.id === id);
  if (!n) return;
  const p = mode === 'settings' ? 'stNote' : 'note';
  document.getElementById(p + 'Title').value = n.title || '';
  document.getElementById(p + 'Editor').innerHTML = n.content || '';
  if (document.getElementById(p + 'CategorySelect')) document.getElementById(p + 'CategorySelect').value = n.categoryId || '';
  if (document.getElementById(p + 'FolderSelect')) document.getElementById(p + 'FolderSelect').value = n.folderId || '';
  if (document.getElementById(p + 'LessonSelect')) document.getElementById(p + 'LessonSelect').value = n.lessonId || '';
  renderNotesView(mode);
};
window.createNewNote = async (mode) => {
  const n = { id: 'note_' + Date.now(), title: 'New Note', content: '', categoryId: '', folderId: '', lessonId: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  notes.unshift(n);
  await TRDB.putNote(n);
  selectNote(n.id, mode);
  renderHome();
};
window.saveCurrentNote = async (mode) => {
  if (!activeNoteId) await createNewNote(mode);
  const p = mode === 'settings' ? 'stNote' : 'note';
  const n = notes.find(x => x.id === activeNoteId);
  if (!n) return;
  n.title = document.getElementById(p + 'Title').value.trim() || 'Untitled Note';
  n.content = document.getElementById(p + 'Editor').innerHTML;
  n.categoryId = document.getElementById(p + 'CategorySelect')?.value || '';
  n.folderId = document.getElementById(p + 'FolderSelect')?.value || '';
  n.lessonId = document.getElementById(p + 'LessonSelect')?.value || '';
  n.updatedAt = new Date().toISOString();
  await TRDB.putNote(n);
  renderNotesView(mode);
  toast('Note saved to IndexedDB.', 'success');
};
window.deleteCurrentNote = (mode) => {
  if (!activeNoteId) return;
  const n = notes.find(x => x.id === activeNoteId);
  confirmDelete('Delete Note', `Delete note "${n ? n.title : ''}"?`, async () => {
    await TRDB.deleteNote(activeNoteId);
    notes = notes.filter(x => x.id !== activeNoteId);
    activeNoteId = null;
    renderNotesView(mode);
    renderHome();
    toast('Note deleted.', 'success');
  });
};
window.exportNoteTxt = (mode) => {
  const n = notes.find(x => x.id === activeNoteId);
  if (!n) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = n.content;
  const text = `${n.title}\n\n${tmp.textContent || tmp.innerText || ''}`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  a.download = `${(n.title || 'note').replace(/[^a-z0-9_-]/gi, '_')}.txt`;
  a.click();
};
window.formatNote = (cmd, val = null) => { document.execCommand(cmd, false, val); };

document.addEventListener('DOMContentLoaded', init);
