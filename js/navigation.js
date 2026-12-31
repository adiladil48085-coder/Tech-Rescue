/**
 * Navigation history, iframe loader, and breadcrumb controller.
 */
const NavigationManager = (() => {
  let historyStack = [];
  let historyIndex = -1;
  let filesById = new Map();
  let onStateChange = null;

  function init(flatFiles, stateChangeCallback) {
    filesById = new Map(flatFiles.map((f) => [f.id, f]));
    onStateChange = stateChangeCallback;
  }

  function current() {
    if (historyIndex < 0 || historyIndex >= historyStack.length) return null;
    return historyStack[historyIndex];
  }

  function push(view) {
    // Avoid duplicating the exact same consecutive state
    const cur = current();
    if (cur && cur.type === view.type && cur.fileId === view.fileId) {
      return;
    }
    if (historyIndex < historyStack.length - 1) {
      historyStack = historyStack.slice(0, historyIndex + 1);
    }
    historyStack.push(view);
    historyIndex = historyStack.length - 1;
    notify();
  }

  function canGoBack() {
    return historyIndex > 0;
  }

  function canGoForward() {
    return historyIndex < historyStack.length - 1;
  }

  function goBack() {
    if (!canGoBack()) return;
    historyIndex -= 1;
    notify();
  }

  function goForward() {
    if (!canGoForward()) return;
    historyIndex += 1;
    notify();
  }

  function getFile(fileId) {
    return filesById.get(fileId) || null;
  }

  function encodePath(relPath) {
    return relPath
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
  }

  function notify() {
    if (typeof onStateChange === "function") {
      onStateChange(current(), {
        canBack: canGoBack(),
        canForward: canGoForward()
      });
    }
  }

  return {
    init,
    push,
    current,
    canGoBack,
    canGoForward,
    goBack,
    goForward,
    getFile,
    encodePath
  };
})();
