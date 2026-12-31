/**
 * LocalStorage persistence manager for Desktop Teaching Dashboard.
 */
const StorageManager = (() => {
  const KEY = "dtd_preferences_v1";

  const defaults = {
    lastFileId: null,
    lastCategoryId: null,
    sidebarCollapsed: false,
    theme: "charcoal",
    favorites: [],
    recent: [], // array of file IDs, newest first
    restoreOnLoad: true
  };

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return { ...defaults };
      const parsed = JSON.parse(raw);
      return { ...defaults, ...parsed };
    } catch {
      return { ...defaults };
    }
  }

  function write(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      // Ignore quota / private browsing errors
    }
  }

  function get(prop) {
    return read()[prop];
  }

  function set(prop, value) {
    const data = read();
    data[prop] = value;
    write(data);
  }

  function toggleFavorite(fileId) {
    const data = read();
    const idx = data.favorites.indexOf(fileId);
    if (idx >= 0) {
      data.favorites.splice(idx, 1);
    } else {
      data.favorites.unshift(fileId);
    }
    write(data);
    return idx < 0;
  }

  function isFavorite(fileId) {
    return read().favorites.includes(fileId);
  }

  function pushRecent(fileId, limit = 8) {
    const data = read();
    data.recent = [fileId, ...data.recent.filter((id) => id !== fileId)].slice(0, limit);
    write(data);
  }

  function clearHistory() {
    const data = read();
    data.recent = [];
    data.lastFileId = null;
    write(data);
  }

  return {
    read,
    get,
    set,
    toggleFavorite,
    isFavorite,
    pushRecent,
    clearHistory
  };
})();
