# Desktop Teaching Dashboard

A lightweight, offline-ready, GitHub Pages-compatible Desktop Teaching Dashboard built to organize and present all **18 Tech Rescue HTML smartboards** across **7 technical categories** without modifying any original HTML files.

## Features

- **100% Original HTML Preservation** — All 18 HTML smartboards are stored untouched under `materials/` and rendered in an isolated `<iframe>` with no restrictive sandbox rules.
- **Premium Dark Desktop UI** — Dark Charcoal theme (with optional Matte Black and Deep Navy shell themes) and subtle cyan accents.
- **Collapsible Fixed Left Sidebar** — Category navigation, lesson counts, compact icon mode with tooltips.
- **TV Presentation Mode** — Hides the sidebar and toolbar, maximizes the smartboard to the full screen, supports Browser Fullscreen API, and exits cleanly with `Esc`.
- **Global Search (`Ctrl + K`)** — Instant search across titles, categories, and descriptions.
- **Browser Refresh Restoration** — Automatically remembers and restores the last opened lesson, sidebar state, favorites, recent lessons, and theme via `localStorage`.
- **Keyboard Shortcuts** — `Ctrl+K` (Search), `Ctrl+H` (Home), `Alt+Left/Right` (Back/Forward), `Ctrl+B` (Sidebar), `Ctrl+R` (Reload Lesson), `F11` (Full Screen), `Esc` (Exit TV Mode / Close Modal).
- **GitHub Pages Ready** — Uses relative paths with URL encoding for spaces and special characters so it works on any repository subpath.

## Project Structure

```text
Desktop-Teaching-Dashboard/
├── index.html
├── materials.json
├── README.md
├── css/
│   └── dashboard.css
├── js/
│   ├── storage.js
│   ├── search.js
│   ├── navigation.js
│   └── app.js
├── assets/
│   └── icons/
│       └── logo.svg
└── materials/
    ├── CHARGING SECTION/
    ├── COMMUNICATION PROTOCOL/
    ├── LCD BACKLIGHT SECTION/
    ├── LCD GRAPHIC SECTION/
    ├── NETWORK SECTION/
    ├── ON - OFF SECTION/
    └── POWER SECTION/
```

## How to Upload & Deploy on GitHub Pages

1. Create a new repository on GitHub (for example: `tech-rescue-dashboard`).
2. Upload the **contents** of `Desktop-Teaching-Dashboard/` to the root of the repository (`index.html`, `materials.json`, `css/`, `js/`, `assets/`, `materials/`).
3. Go to **Repository Settings → Pages**.
4. Under **Build and deployment → Source**, choose **Deploy from a branch**.
5. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
6. Wait ~1–2 minutes and open your live URL:
   `https://<your-username>.github.io/<repo-name>/`

## How to Add New HTML Files or Categories

No changes to `index.html` or JavaScript are required.

1. Place your new `.html` file inside `materials/<YOUR CATEGORY>/`.
2. Open `materials.json` and add a new entry inside the matching category's `"files"` array (or add a new category object):

```json
{
  "id": "unique-lesson-id",
  "title": "Lesson Display Title",
  "path": "materials/YOUR CATEGORY/Your File.html",
  "description": "Short description shown on cards and in search."
}
```

3. Commit and push to GitHub. GitHub Pages updates automatically.

## Testing Locally

Because browsers restrict `fetch("materials.json")` over `file://`, test locally using any simple HTTP server:

```bash
cd Desktop-Teaching-Dashboard
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.
