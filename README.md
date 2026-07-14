# Portfolio — Ridwanur Rahman Mazumder

A plain HTML/CSS/JS portfolio with a live, in-browser admin panel. No build
step, no backend, no database — the whole site reads from one file,
`data/content.json`, and the admin panel edits that file directly on GitHub
using your own GitHub account.

## How it's built

```
portfolio/
├── index.html              ← the public site (all sections render from content.json)
├── admin/
│   └── index.html          ← the admin panel (password/token-protected by your own PAT)
├── assets/
│   ├── css/
│   │   ├── style.css        ← main site design system
│   │   └── admin.css        ← admin panel layout
│   ├── js/
│   │   ├── main.js           ← renders index.html from content.json
│   │   ├── admin.js          ← powers the admin panel
│   │   └── github-api.js     ← generic GitHub Contents API wrapper (reusable in ANY project)
│   └── images/                ← uploaded photos/screenshots land here
├── data/
│   └── content.json         ← every word and link on the site lives here
└── .nojekyll
```

`github-api.js` has zero knowledge of "portfolio" — it just knows how to
read/write files in a GitHub repo. You can copy that one file into any other
static site to get the same admin-panel pattern.

---

## Part 1 — Get it on GitHub

1. Create a **new GitHub repository** (public, so GitHub Pages is free), e.g. `portfolio`.
2. Upload every file in this folder to that repo, keeping the same structure.
   Easiest way, from a terminal on your machine:
   ```bash
   cd portfolio
   git init
   git add .
   git commit -m "Initial portfolio"
   git branch -M main
   git remote add origin https://github.com/<your-username>/portfolio.git
   git push -u origin main
   ```
   (No `git`/terminal experience needed either — GitHub's web UI lets you
   drag-and-drop the whole folder under **Add file → Upload files**.)

## Part 2 — Turn on GitHub Pages

1. In your repo, go to **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Branch: `main`, folder: `/ (root)`. Save.
4. Wait ~1 minute. Your site will be live at:
   `https://<your-username>.github.io/portfolio/`

Every time `data/content.json` (or any file) changes on `main`, GitHub Pages
re-publishes automatically within a minute or two.

## Part 3 — Add your real profile photo & content

Right now `data/content.json` has placeholder-safe content pulled from your
CV. Two ways to fill in the rest:

- **Easiest:** open `/admin` (see Part 4) and edit everything visually.
- **Manual:** edit `data/content.json` directly on GitHub and commit.

---

## Part 4 — Using the Admin Panel

Visit `https://<your-username>.github.io/portfolio/admin/`

### One-time: create a GitHub Personal Access Token (PAT)

1. Go to **github.com/settings/personal-access-tokens/new** (Fine-grained tokens).
2. **Repository access:** select "Only select repositories" → choose your `portfolio` repo.
3. **Permissions → Repository permissions → Contents:** set to **Read and write**.
4. Generate the token and copy it (you won't see it again).

### Connecting

In the admin login screen, enter:
- **GitHub username** — your username
- **Repository name** — `portfolio` (or whatever you named it)
- **Branch** — `main`
- **Personal Access Token** — the token you just created

Click **Connect**. The token is stored only in this browser tab's session
storage — it's never written to the repo and disappears when you close the
tab (or click **Disconnect**).

### Editing

Each sidebar tab (Hero, About, Skills, Experience, Projects, BA Work,
Education, Achievements, Contact) edits one part of `content.json`. Use:
- **Repeatable cards** (Experience/Projects/BA Work/Education) → **+ Add**
  to create a new entry, the **Remove** button on a card to delete it.
- **Tag editors** (Skills, Project tech) → type and press **Enter** to add,
  click **×** to remove.
- **Image upload** → click the dashed box, pick a file. It uploads straight
  to `assets/images/` in your repo.

Nothing is saved to GitHub until you click **Save & publish** in the top
right — that makes one commit with everything you've changed.

### The "BA Work" tab

This is for projects you supported as a **Business Analyst** at Appifly (or
elsewhere) — separate from the hands-on dev projects in "Projects". Keep the
overview text high-level: the business problem, what you delivered (BRD,
specs, UAT support), and the outcome. Avoid naming confidential client data
unless you have explicit permission to publish it, and add screenshots only
of screens you're cleared to share publicly.

---

## Local preview (optional)

Because `main.js` uses `fetch()`, opening `index.html` directly via
`file://` won't load the content. Run a tiny local server instead:

```bash
cd portfolio
python3 -m http.server 8080
```
Then open `http://localhost:8080` in your browser.

---

## Design notes

- Color system: deep navy base (`#12172B`) with a cyan blueprint accent
  (`#3EC6E0`) and a sparing amber highlight (`#F2A93B`) — a "spec sheet /
  blueprint" identity that mirrors the Business Analyst + Engineer duality.
- Type: Space Grotesk (display), Inter (body), JetBrains Mono (labels/tags).
- Motion: hero role rotator (typing effect), scroll-reveal on sections,
  annotated leader-line diagram around the profile photo. All motion
  respects `prefers-reduced-motion`.
- Fully responsive: single-column stacking under 880px/720px breakpoints,
  hamburger nav on mobile.
