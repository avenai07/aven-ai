# Aven AI — Complete Website, Admin Management & 3-Way Sync Guide

This guide explains:
1. **How normal clients (visitors) use the website**
2. **How admins sign in, configure GitHub keys in Firebase, manage content, and monitor requests/activities**
3. **How the 3-way sync engine (Local Disk ↔ Cloud Firestore ↔ GitHub) works**

---

## Architecture Overview

| Layer | Role | Location |
| :--- | :--- | :--- |
| **Static Site & Public Theme** | Fast, mobile-first 45-page HTML website (Aven Theme) | `index.html`, `services/`, `explore/`, `locations/`, `pricing/`, `faq/`, `testimonials/`, `about/`, `contact/` |
| **Local Development Server & Safe Proxies** | Serves files (`0.0.0.0:3000`), proxies NVIDIA Nemotron 550B chat (`/api/chat`), optional local GitHub proxy (`/api/github/*`), and allowlisted local file sync (`/api/local/sync`) | `dev-server.mjs` |
| **Hardcoded Cloud Firebase (`project-0ai`)** | Live database (Cloud Firestore) + Admin Authentication + Analytics (`SDK 13.4.0` + direct Firestore REST fallback) | `assets/js/firebase-client.js`, `.firebaserc`, `firebase/config.js` |
| **Admin Studio UI (`/admin/`)** | No-code content editor, AI drafting, image URL preview, Firebase-stored GitHub key settings, live monitoring hub, and GitHub file editor | `admin/index.html`, `assets/js/admin.js` |
| **GitHub Repo Publisher & Sync** | Reads/writes/deletes repo files and syncs `data/site-catalog.json` + SEO + static HTML pages directly to GitHub | `assets/js/github-publisher.js`, `assets/js/seo-generator.js` |

---

## Part 1: Normal Client / Visitor Guide

### 1. Navigation & Global Search (Desktop & Mobile)
- **Desktop / Laptop Top Bar:**
  - The floating header automatically adjusts between light (`glass--light`) and dark (`glass--dark`) styles depending on the page section behind it.
  - Clicking **Services** or **Explore** opens `/services/` or `/explore/`. Hovering or clicking the dropdown arrow (`▾`) opens direct quick links inside a solid high-contrast dropdown panel.
  - Other top links include **Pricing** (`/pricing/`), **Locations** (`/locations/`), **Reviews** (`/testimonials/`), **About** (`/about/`), and **Start a project** (`/contact/`).
- **Mobile Navigation (`≤ 860px`):**
  - Tap the round menu button at the top right to open the full-screen drawer (`#mobile-menu`).
  - Tap `✕`, any link, or press `Escape` to close it. While open, the corner AI chat launcher automatically hides so nothing overlaps the menu.
- **Instant Site Search:**
  - Click the magnifying glass button in the top bar (or press `Ctrl+K` / `Cmd+K`) to search all Services, Explore articles, Nepal Locations, and FAQs live.

### 2. Exploring Services, Portfolio & Nepal Service Areas
- **Home (`/`):** Presents Aven AI's Kathmandu Valley hub (delivering across all 7 provinces of Nepal and remote worldwide), core commitments, featured service rows, project case studies, studio stats, client highlight, 4-step workflow timeline, FAQs, and proposal CTAs.
- **Services Directory (`/services/` & `/services/<slug>/`):**
  - Filter services using **Category** pills, **Industry** dropdown, or keyword search, and review the timeline/starting-price comparison table.
  - Each dedicated service page shows a quick summary, cover visual, included deliverables, starting price, timeline, industries served, tools/stack (supporting `eSewa`, `Khalti`, `ConnectIPS`, `Stripe`), FAQs, and a **Start this project** button that pre-fills `/contact/`.
- **Explore Hub (`/explore/` + 5 Streams):**
  - Browse `/explore/news/`, `/explore/content/`, `/explore/research/`, `/explore/projects/`, and `/explore/experiments/` with stream filters and keyword search.
- **Locations (`/locations/` & `/locations/<slug>/`):**
  - Search coverage by city/region (`Kathmandu Valley`, `Pokhara & Gandaki`, `Biratnagar & Eastern Nepal`, `Chitwan & Butwal`, `All Over Nepal`, `Global Remote`). Clicking **Start a project here** passes the location into `/contact/`.

### 3. Pricing & Project Scope Estimator (`/pricing/`)
- View the 4 plan tiers and feature comparison table.
- Use the **Estimate your project range** calculator:
  1. Choose **Primary Service** (`$1,800`–`$5,500` base).
  2. Choose **Project Scope** (MVP, Custom Workflows & `eSewa`/`Khalti`/`Stripe` Gateways, or Multi-System Enterprise).
  3. Choose **Timeline** (Standard Sprint vs. Priority Fast Track).
  4. Optionally toggle **Nemotron 550B AI Chatbot + Admin Studio (`+$1,400`)**.
- Click **Lock this estimate & talk to us** to jump to `/contact/` with the estimated range pre-selected.

### 4. Inquiries, Reviews & Newsletter
- **Contact Form (`/contact/`):** Saves client inquiries straight to Firestore (`leads` + `activity_logs`) with a confirmation reference ID.
- **Client Reviews (`/testimonials/`):** Filter approved reviews by industry or submit a new review (`1–5` stars + quote). Visitor reviews save with `status: "pending"` and stay hidden from public pages until approved by an admin.
- **FAQs (`/faq/`):** Filter by topic pill or search text and expand smooth accordions.
- **Newsletter (Footer on All Pages):** Submits email addresses to Firestore (`subscribers`).

### 5. "Ask Aven AI" Corner Chatbot
- Available on every public page in the bottom-right corner (`nvidia/nemotron-3-ultra-550b-a55b` via `/api/chat`).
- Provides crisp, structured answers (`~45–95` words), contextual follow-up chips, automatic clickable route buttons (`Browse Services →`, `See Pricing & Estimator →`), a **Deep** reasoning toggle (`Thought process`), **Copy answer**, and **Reset**.
- Questions, replies, page URLs, and latency are logged to Firestore (`chat_logs` + `activity_logs`) for admin review.

---

## Part 2: Admin Studio Complete Guide (`/admin/`)

### 1. Local Startup & Authentication
- Start the local server with `node dev-server.mjs` (desktop `http://localhost:3000/admin/`, mobile LAN `http://192.168.1.82:3000/admin/`).
- **Production Firebase Login (Recommended):**
  1. In Firebase Console for `project-0ai`, enable **Authentication → Email/Password** and add your admin user (disable public sign-up in Authentication Settings).
  2. Publish `firebase/firestore.production.rules` inside Firebase Console → **Firestore Database → Rules** (or via `firebase deploy --only firestore:rules`).
  3. On `/admin/`, enter your admin **Email** and **Password** and click **Sign in (Firebase Auth)**.
- **Open-Rules Test Mode (Dev Only):**
  - If `firebase/firestore.rules` is temporarily open (`allow read, write: if true;`), clicking **Enter Open-Rules Test Mode** unlocks the workspace immediately for local testing.

### 2. Saving & Changing Your GitHub Key in Firebase (`admin_secrets/github`)
- Firebase Web configuration is already hardcoded in `assets/js/firebase-client.js`, while GitHub credentials are editable inside `/admin/`.
- Scroll to **GitHub Credentials (Saved in Firebase) & 3-Way Sync** at the bottom of `/admin/`:
  1. Enter **GitHub Username / Org** (e.g., `avenai07`), **Repository Name** (e.g., `aven-ai`), and **Target Branch** (default `main`).
  2. Paste your Fine-Grained **GitHub Personal Access Token** (`Contents: Read & Write`). Use **Show / Hide** if you want to verify it.
  3. Click **Save GitHub Key to Firebase**.
     - Your config is stored under `admin_secrets/github` in Cloud Firestore (`project-0ai`), which is locked strictly to authenticated admins in `firebase/firestore.production.rules`.
     - Whenever you log in from any laptop or phone, `/admin/` loads these credentials automatically.
  4. Click **Clear Key in Firebase** anytime to remove or rotate the stored key.
  5. *(Optional Local Convenience)* If you leave the token box blank while running `node dev-server.mjs`, local server proxy `/api/github/*` automatically reads `github_tokens.txt` server-side without putting any key in the browser.

### 3. Top Control Bar & KPI Strip
- **Summary KPI Strip:** Shows live counts for **Contact Leads (+ new)**, **AI Chat Queries**, **Pending Reviews**, **Subscribers**, **Tracked Activities**, and **GitHub status**.
- **1-Click Seed Firestore:** Pushes starter items from `data/site-catalog.json` into Firestore (`site_config/main` + 6 collections).
- **Sync Online → Local Disk:** Writes live Firestore catalog, `sitemap.xml`, `llms.txt`, `llms-full.txt`, `site-index.json`, and all static HTML detail pages (`services/*/index.html`, `locations/*/index.html`, `explore/*/*/index.html`) straight to disk.
- **Push Online → GitHub:** Commits updated `data/site-catalog.json` to GitHub and mirrors locally.
- **Pull GitHub → Online + Local:** Fetches the latest `data/site-catalog.json` from GitHub, mirrors it 1:1 into Cloud Firestore, and updates local disk files.
- **Refresh data:** Reloads catalog + all monitoring collections (`leads`, `chat_logs`, `subscribers`, `activity_logs`).
- **Test Firebase:** Verifies live `project-0ai` Firestore connection, doc count, and SDK/REST readiness.
- **Download SEO Pack:** Downloads `site-catalog.json`, `sitemap.xml`, and `llms.txt` locally.
- **Auto-Sync Checkboxes:**
  - `Auto-sync local disk files after every CMS edit`
  - `Auto-commit data/site-catalog.json to GitHub after every CMS edit`

### 4. Content Management Tabs (Visual CRUD + AI + Images)
- **Services:** Add, edit, or delete digital services; use **Draft with Nemotron 550B AI** to generate clean copy; paste any **Online Image URL** with live preview + pixel dimensions; set sectors, starting price, timeline, deliverables, stack, featured toggle, and status (`published` / `draft`).
- **Explore:** Manage `news`, `content`, `research`, `projects`, and `experiments` with Markdown body editing, AI drafting, cover image preview, metric badges, and tags.
- **Locations (Nepal):** Manage city/province hubs, compliance/payment tags, industries served, SEO headlines, and cover banners.
- **FAQs:** Add, edit, or remove Q&A entries grouped by category, with AI drafting.
- **Testimonials:** Approve `pending` visitor reviews (publishes live immediately), or add/edit/remove testimonials.
- **Pricing:** Create, update, highlight, or delete pricing plans and feature bullets.
- **Site Settings:** Update brand name, canonical URL, contact email, phone, hero headline/subtitle, and sector list, plus inspect live JSON summary.

### 5. Monitoring User Requests & Activity (`Leads Inbox` & `Monitor & Activity`)
- **Leads Inbox Tab:** Review all `/contact/` form inquiries with sender details, budget, service, source page, and timestamp; click **Mark Contacted** or **Delete**.
- **Monitor & Activity Tab:** Unified timeline covering every user request and event across the site:
  - **Filter Pills:** `All Feed`, `Contact Requests`, `AI Chat Queries`, `Reviews`, `Subscribers`, `Searches & Estimator`, `Page Views`, and `Admin & GitHub`.
  - **Live Controls:** Keyword search, **Auto-refresh every 15s** toggle, **Refresh Logs Now**, inline **Mark Contacted / Approve Review / Delete**, **Export Logs (JSON)**, and **Export Feed (CSV)**.

### 6. Editing Any File Directly in GitHub (`GitHub Repo & Files` Tab)
- Browse repository files in the right-hand tree (`Refresh Repo Tree` + path filter).
- Click **Open / Edit** on any file, **Open `data/site-catalog.json`** (automatically loads the live catalog if your repo is empty), or **+ New Blank File** (`json`, `html`, `css`, `js`, `md`, `xml`, `txt`).
- Edit code in the monospace editor, click **Validate / Format JSON** to verify and format JSON, enter a commit message, and click **Commit / Save File to GitHub** (or **Delete File from GitHub** to remove files).
- **Special Automatic Catalog Behavior:** Whenever you commit `data/site-catalog.json` inside this tab, `/admin/` also mirrors those changes into Cloud Firestore and local disk automatically.

---

## Part 3: How the 3-Way Sync System Works

Your site stays synchronized across **three places**:
1. **Local Workspace Files** (`data/site-catalog.json`, `sitemap.xml`, `llms.txt`, `llms-full.txt`, `site-index.json`, generated static pages)
2. **Cloud Firestore (`project-0ai`)** (live online database)
3. **GitHub Repository (`avenai07/aven-ai`)** (versioned source of truth)

### Flow 1: Visitor Opens Any Page (Instant + Always Fresh)
1. Browser loads static HTML + `data/site-catalog.json` (`cache: 'no-store'`) for near-instant rendering on mobile and laptop.
2. In parallel, `assets/js/app.js` loads merged data from Cloud Firestore (`12` second short cache TTL) and checks `catalogSignature()`.
3. If anything changed in Firestore (including `site_config` edits, new items, updated items, or deleted defaults), the page immediately re-renders using the newest data and `cms-hydrator.js` keeps filters/search synchronized.

### Flow 2: Admin Edits in Visual Tabs (Firestore → Local + GitHub)
1. Saving in any tab updates **Cloud Firestore** immediately so online visitors see changes within seconds.
2. If **Auto-sync local disk** is enabled (or you click **Sync Online → Local Disk**), `dev-server.mjs` receives allowlisted generated files on `POST /api/local/sync` and updates local `data/site-catalog.json`, `sitemap.xml`, `llms.txt`, `llms-full.txt`, `site-index.json`, and all static HTML pages on disk.
3. Click **Push Online → GitHub** (or **Commit full live site & SEO pack** at the bottom) to commit all updated files directly to GitHub.

### Flow 3: Updating Directly in GitHub (GitHub → Firestore + Local)
1. Edit or commit `data/site-catalog.json` on GitHub (via `github.com`, Git CLI, another computer, or `/admin/` → **GitHub Repo & Files**).
2. Click **Pull GitHub → Online + Local** in `/admin/`.
3. `/admin/` fetches the latest `data/site-catalog.json` from GitHub, executes a 1:1 mirror into **Cloud Firestore** (`syncCatalogToFirestore`, updating entries and removing deleted items), and regenerates local files on disk cleanly via `POST /api/local/sync`.

---

## Production Security Checklist
1. Deploy [firebase/firestore.production.rules](firebase/firestore.production.rules) to Firebase Console (`project-0ai`) → **Firestore Database → Rules → Publish**.
2. Keep **Enable create (sign-up)** turned OFF in Firebase Console → **Authentication → Settings → User actions** so only admin accounts you add can sign in.
3. Deploy `workers/chat-proxy.js` to Cloudflare Workers with `NVIDIA_API_KEY` set as a Worker secret and update `CHAT_API_URL` in `assets/js/chat-config.js` before publishing on Firebase Hosting (`firebase deploy`).
4. Never commit `nvidia_api_keys_and details.txt` or `github_tokens.txt` (protected by `.gitignore` and ignored by `firebase.json`).
