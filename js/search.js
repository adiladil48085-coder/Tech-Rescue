/**
 * Global search controller across titles, categories, and descriptions.
 */
const SearchManager = (() => {
  let allEntries = [];
  let filtered = [];
  let selectedIndex = 0;
  let onSelectCallback = null;

  const modal = () => document.getElementById("search-modal");
  const input = () => document.getElementById("search-input");
  const list = () => document.getElementById("search-results");

  function init(flatFiles, onSelect) {
    allEntries = flatFiles;
    onSelectCallback = onSelect;

    const searchInput = input();
    searchInput.addEventListener("input", () => {
      selectedIndex = 0;
      renderResults(searchInput.value.trim());
    });

    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (filtered.length > 0) {
          selectedIndex = (selectedIndex + 1) % filtered.length;
          updateSelection();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (filtered.length > 0) {
          selectedIndex = (selectedIndex - 1 + filtered.length) % filtered.length;
          updateSelection();
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (filtered[selectedIndex]) {
          selectItem(filtered[selectedIndex]);
        }
      } else if (e.key === "Escape") {
        close();
      }
    });

    modal().addEventListener("click", (e) => {
      if (e.target === modal()) close();
    });
  }

  function open() {
    modal().classList.remove("hidden");
    const searchInput = input();
    searchInput.value = "";
    selectedIndex = 0;
    renderResults("");
    setTimeout(() => searchInput.focus(), 20);
  }

  function close() {
    modal().classList.add("hidden");
  }

  function isOpen() {
    return !modal().classList.contains("hidden");
  }

  function renderResults(query) {
    const q = query.toLowerCase();
    if (!q) {
      filtered = allEntries.slice(0, 18);
    } else {
      filtered = allEntries.filter((item) => {
        return (
          item.title.toLowerCase().includes(q) ||
          item.categoryTitle.toLowerCase().includes(q) ||
          (item.description && item.description.toLowerCase().includes(q)) ||
          item.path.toLowerCase().includes(q)
        );
      });
    }

    const container = list();
    if (filtered.length === 0) {
      container.innerHTML = `<div class="empty-search">No lessons found matching "<strong>${escapeHtml(query)}</strong>".</div>`;
      return;
    }

    container.innerHTML = filtered
      .map(
        (item, idx) => `
      <button type="button" class="search-result-item ${idx === selectedIndex ? "selected" : ""}" data-index="${idx}">
        <div class="search-result-top">
          <span class="search-result-title">${escapeHtml(item.title)}</span>
          <span class="search-result-cat">${escapeHtml(item.categoryTitle)}</span>
        </div>
        ${item.description ? `<div class="search-result-desc">${escapeHtml(item.description)}</div>` : ""}
      </button>`
      )
      .join("");

    container.querySelectorAll(".search-result-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.index);
        if (filtered[idx]) selectItem(filtered[idx]);
      });
    });
  }

  function updateSelection() {
    const container = list();
    const items = container.querySelectorAll(".search-result-item");
    items.forEach((el, idx) => {
      el.classList.toggle("selected", idx === selectedIndex);
      if (idx === selectedIndex) {
        el.scrollIntoView({ block: "nearest" });
      }
    });
  }

  function selectItem(item) {
    close();
    if (typeof onSelectCallback === "function") {
      onSelectCallback(item.id);
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  return { init, open, close, isOpen };
})();
