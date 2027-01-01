# Tech Rescue – Desktop Teaching Dashboard (v2.0)

Complete, GitHub Pages-ready static web application integrating all 9 expanded Settings modules while preserving all **18 original educational HTML smartboard files** verbatim.

## Project Structure

- `index.html` – Main dashboard shell, iframe viewer, Note Pad, and unified 9-tab Settings interface
- `assets/css/styles.css` – Five global color themes (`midnight`, `slate`, `light`, `warm`, `contrast`), layout, and Settings UI styles
- `assets/js/db.js` – IndexedDB persistence layer (`TechRescueDB`) for uploaded files, notes, and binary branding/profile assets
- `assets/js/app.js` – Complete dashboard logic and all 9 Settings modules
- `data/manifest.json` – Auto-generated manifest of all 7 categories and 18 original HTML lessons
- `Tech Rescue/` – All 18 original educational HTML smartboard files (untouched)
- `TESTING_REPORT.md` – Verification checklist and notes

## Local Installation & Usage

1. Extract the ZIP archive.
2. Serve the folder over HTTP (required for `fetch('data/manifest.json')` and clean iframe loading):
   - Python: `python3 -m http.server 8080` then open `http://localhost:8080`
   - Or VS Code **Live Server** extension on `index.html`

## GitHub Pages Deployment

1. Create or open your GitHub repository.
2. Upload all contents of this folder to the repository root (`index.html`, `assets/`, `data/`, `Tech Rescue/`).
3. Go to **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**, branch `main`, folder `/ (root)`, and click **Save**.
5. Access your dashboard at `https://<username>.github.io/<repo-name>/`.

## Nine Expanded Settings Modules

1. **Personal Profile** – Profile picture upload/preview/remove, display name, full name, phone, email, designation, description, additional info.
2. **Keyboard Shortcuts** – Add/edit/delete custom shortcuts, conflict detection, restore defaults.
3. **Dashboard Editor** – Edit welcome heading, description, main text, and section visibility.
4. **Web App Branding** – Separate from personal profile: logo upload, favicon upload, logo size, app name, subtitle.
5. **File Manager** – Drag-and-drop & picker upload into IndexedDB, category/folder assignment, duplicate prevention, preview/download/delete, clear distinction between GitHub Repo vs Local files.
6. **Folder Management** – Create, rename, delete (moves contents safely), custom icon, description, and persistent accent colors across all 5 themes.
7. **Save & Backup** – LocalStorage + IndexedDB storage stats, manual save, Export/Import JSON backup, Reset to Default.
8. **Delete Management** – Confirmation modal before deletion, clear repository-vs-local distinction.
9. **Note Pad** – Accessible from both sidebar and Settings; rich formatting toolbar, category/folder/lesson links, TXT export, IndexedDB persistence.

## Storage Notice

GitHub Pages is static hosting and cannot write uploaded files directly to your GitHub repository. All uploaded files, notes, profile data, and branding assets are stored locally in your browser (`localStorage` and `IndexedDB`) and do not automatically sync across different computers or browsers. Use **Settings → 7. Save & Backup** to export and restore backups.
