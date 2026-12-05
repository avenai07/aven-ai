// Aven AI No-Code Admin Studio: Firestore CRUD + Nemotron 550B AI Generator + Online Image Preview + GitHub API Direct Publisher
import { escapeHtml, safeImageUrl, slugify, siteUrl } from './site-data-default.js';
import {
  loadMergedCatalog,
  upsertCmsDoc,
  removeCmsDoc,
  seedFirestoreFromDefaults,
  syncCatalogToFirestore,
  loadAdminGithubConfig,
  saveAdminGithubConfig,
  clearAdminGithubConfig,
  loadLeads,
  loadChatLogs,
  loadSubscribers,
  loadActivityLogs,
  logUserActivity,
  signInAdmin,
  signOutAdmin,
  watchAdminAuth,
  clearCatalogCache,
  checkFirebaseConnection
} from './firebase-client.js';
import {
  buildSitemapXml,
  buildLlmsTxt,
  buildLlmsFullTxt,
  buildSiteIndexJson,
  buildServiceStaticHtml,
  buildExploreStaticHtml,
  buildLocationStaticHtml
} from './seo-generator.js';
import {
  loadGithubConfig,
  saveGithubConfig,
  getGithubProxyStatus,
  testGithubConnection,
  listGithubFiles,
  readGithubFile,
  commitFileToGithub,
  deleteGithubFile,
  syncFilesToLocalDisk
} from './github-publisher.js';

const state = {
  tab: 'services',
  catalog: null,
  leads: [],
  chatLogs: [],
  subscribers: [],
  activities: [],
  monitorFilter: 'all',
  monitorSearch: '',
  monitorAutoRefresh: false,
  monitorTimer: null,
  autoSyncLocal: localStorage.getItem('aven_auto_sync_local') !== 'false',
  autoSyncGh: localStorage.getItem('aven_auto_sync_gh') === 'true',
  ghFirebaseLoaded: false,
  ghFirebaseHasToken: false,
  ghProxyStatus: null,
  ghTree: [],
  ghTreeFilter: '',
  ghEditor: {
    path: 'data/site-catalog.json',
    sha: '',
    content: '',
    message: 'chore(admin): update data/site-catalog.json',
    loaded: false,
    busy: false
  },
  editingId: null,
  editingSource: null,
  user: null,
  localTestBypass: localStorage.getItem('aven_admin_test_mode') === 'true'
};

const els = {
  authBanner: document.getElementById('admin-auth-banner'),
  authForm: document.getElementById('admin-login-form'),
  bypassBtn: document.getElementById('admin-test-bypass-btn'),
  signOutBtn: document.getElementById('admin-signout-btn'),
  workspace: document.getElementById('admin-workspace'),
  kpiStrip: document.getElementById('admin-kpi-strip'),
  tabs: document.getElementById('admin-tabs'),
  editorContainer: document.getElementById('admin-editor-container'),
  listContainer: document.getElementById('admin-list-container'),
  toast: document.getElementById('admin-toast'),
  seedBtn: document.getElementById('admin-seed-btn'),
  syncLocalBtn: document.getElementById('admin-sync-local-btn'),
  syncGhBtn: document.getElementById('admin-sync-gh-btn'),
  pullGhBtn: document.getElementById('admin-pull-gh-btn'),
  autoLocalChk: document.getElementById('admin-auto-local'),
  autoGhChk: document.getElementById('admin-auto-gh'),
  refreshBtn: document.getElementById('admin-refresh-btn'),
  testFbBtn: document.getElementById('admin-test-fb-btn'),
  fbStatus: document.getElementById('admin-fb-status'),
  downloadPackBtn: document.getElementById('admin-download-seo-btn'),
  ghOwner: document.getElementById('gh-owner'),
  ghRepo: document.getElementById('gh-repo'),
  ghBranch: document.getElementById('gh-branch'),
  ghToken: document.getElementById('gh-token'),
  ghToggleTokenBtn: document.getElementById('gh-toggle-token-btn'),
  ghSaveFbBtn: document.getElementById('gh-save-fb-btn'),
  ghClearFbBtn: document.getElementById('gh-clear-fb-btn'),
  ghTestBtn: document.getElementById('gh-test-btn'),
  ghSyncJsonBtn: document.getElementById('gh-sync-json-btn'),
  ghPublishBtn: document.getElementById('gh-publish-btn'),
  ghPullBtn: document.getElementById('gh-pull-btn'),
  ghStatus: document.getElementById('gh-status'),
  ghProxyNote: document.getElementById('gh-proxy-note')
};

function notify(msg, type = 'success') {
  if (!els.toast) return;
  els.toast.innerHTML = `<div class="alert alert-${type}">${escapeHtml(msg)}</div>`;
  setTimeout(() => {
    if (els.toast.textContent === msg) els.toast.innerHTML = '';
  }, 6000);
}

function getTabLabel(tab) {
  return {
    services: 'Services',
    explore: 'Explore (News / Content / Research / Projects / Experiments)',
    locations: 'Locations / Service Areas',
    faqs: 'FAQs',
    reviews: 'Testimonials & Moderation',
    pricing: 'Pricing Tiers',
    leads: 'Contact & Quote Leads',
    monitor: 'Monitor User Requests & All Activity',
    github: 'GitHub Repo Browser & Direct File Editor',
    settings: 'Site Settings & Delivery Process'
  }[tab] || tab;
}

function stripCatalogMeta(cat) {
  const clean = structuredClone(cat || {});
  clean.updatedAt = new Date().toISOString();
  for (const col of ['services', 'explore_items', 'faqs', 'locations', 'pricing_tiers', 'reviews']) {
    if (Array.isArray(clean[col])) {
      clean[col] = clean[col].map((item) => {
        const copy = { ...item };
        delete copy._source;
        return copy;
      });
    }
  }
  return clean;
}

function fmtWhen(iso) {
  if (!iso) return 'Just now';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return String(iso);
  }
}

function splitLines(val) {
  return String(val || '')
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
}

function splitComma(val) {
  return String(val || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
}

async function callNemotronJson(promptText, schemaHint) {
  const cfg = window.AVEN_CHAT_CONFIG || { CHAT_API_URL: 'https://purple-mud-5d5b.prashantexperimentiqw.workers.dev', MODEL: 'nvidia/nemotron-3-ultra-550b-a55b' };
  const res = await fetch(cfg.CHAT_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: cfg.MODEL,
      stream: false,
      deepThinking: false,
      temperature: 0.45,
      messages: [
        {
          role: 'system',
          content: `You are an expert enterprise digital architect and SEO/AEO/GEO/LLMO copywriter for Aven AI. Return ONLY valid raw JSON matching this exact schema (no markdown code fences, no commentary):\n${schemaHint}`
        },
        { role: 'user', content: promptText }
      ]
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  const raw = String(data.content || '').trim();
  const cleaned = raw.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
}

function wireImagePreview(urlInputId, previewImgId, statusElId) {
  const input = document.getElementById(urlInputId);
  const img = document.getElementById(previewImgId);
  const statusEl = document.getElementById(statusElId);
  if (!input || !img || !statusEl) return;

  const update = () => {
    const url = input.value.trim();
    if (!url) {
      img.src = siteUrl('/assets/img/fallback-card.svg');
      statusEl.textContent = 'Using default fallback SVG until an online image URL is entered.';
      return;
    }
    statusEl.textContent = 'Loading image preview...';
    img.onload = () => {
      statusEl.innerHTML = `<span class="badge badge-success">Loaded (${img.naturalWidth} × ${img.naturalHeight}px)</span>`;
    };
    img.onerror = () => {
      statusEl.innerHTML = `<span class="badge" style="color:var(--danger);">Failed to load remote image URL (check HTTPS / CORS / URL)</span>`;
      img.src = siteUrl('/assets/img/fallback-card.svg');
    };
    img.src = safeImageUrl(url);
  };

  input.addEventListener('input', update);
  update();
}

function renderAiAssistPanel(schemaHint, onApply) {
  return `
    <div class="ai-assist-box">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.5rem;">
        <strong>Draft with Nemotron 550B AI</strong>
        <span class="badge badge-primary">nvidia/nemotron-3-ultra-550b-a55b</span>
      </div>
      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
        <input id="ai-prompt-input" class="input" type="text" style="flex:1;min-width:12rem;" placeholder="Describe what to add (e.g. 'Cloud backup service' or 'Fintech case study')...">
        <button type="button" id="ai-generate-btn" class="btn btn-primary btn-sm">Generate Draft</button>
      </div>
      <p id="ai-assist-status" style="font-size:0.82rem;margin:0.45rem 0 0;color:var(--ink-muted);">AI fills out titles, plain-English summaries, deliverables, and alt text. Review and paste any online image URL before saving.</p>
    </div>
  `;
}

function bindAiAssist(schemaHint, applyDraftFn) {
  const btn = document.getElementById('ai-generate-btn');
  const input = document.getElementById('ai-prompt-input');
  const status = document.getElementById('ai-assist-status');
  if (!btn || !input) return;

  btn.addEventListener('click', async () => {
    const prompt = input.value.trim();
    if (!prompt) {
      status.textContent = 'Enter a short topic or prompt first.';
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Generating...';
    status.textContent = 'Calling Nemotron 3 Ultra 550B...';
    try {
      const json = await callNemotronJson(prompt, schemaHint);
      applyDraftFn(json);
      logUserActivity({
        category: 'admin',
        action: 'ai_draft',
        summary: `Generated Nemotron 550B draft (${state.tab})`,
        page: '/admin/',
        details: prompt.slice(0, 120)
      });
      status.innerHTML = '<span class="badge badge-success">Draft generated! Review fields, paste your online Image URL, and click Save to Publish.</span>';
    } catch (err) {
      status.innerHTML = `<span class="badge" style="color:var(--danger);">AI error: ${escapeHtml(err.message)}. Check AI proxy (${escapeHtml(window.AVEN_CHAT_CONFIG?.CHAT_API_URL || 'Cloudflare Worker')}) or network connection.</span>`;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Generate Draft';
    }
  });
}

function renderEditor() {
  const tab = state.tab;
  const cat = state.catalog;
  if (!cat) return;

  if (tab === 'services') {
    const item = (cat.services || []).find((s) => s.id === state.editingId) || {};
    const schemaHint = `{
  "title": "Service Title",
  "slug": "kebab-case-slug",
  "category": "AI & Automation | Software & Web Engineering | Cloud & DevOps | Growth & Search Optimization | Data & Analytics | Design & Creative | Security & Compliance | Mobile Engineering",
  "sectors": ["Healthcare & Life Sciences", "FinTech & Banking"],
  "tagline": "One-sentence outcome summary",
  "quickAnswer": "45-word AEO featured snippet definition",
  "imageAlt": "Descriptive alt text for cover image",
  "startingPrice": "$3,000",
  "timeline": "2–5 weeks",
  "deliverables": ["Deliverable 1", "Deliverable 2", "Deliverable 3"],
  "techStack": ["Tech 1", "Tech 2"]
}`;
    els.editorContainer.innerHTML = `
      <h2>${state.editingId ? 'Edit Service' : 'Add New Service'}</h2>
      ${renderAiAssistPanel(schemaHint)}
      <form id="admin-entity-form" class="form-grid">
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-title">Service Title *</label><input id="f-title" class="input" required value="${escapeHtml(item.title || '')}"></div>
          <div class="field"><label for="f-slug">URL Slug *</label><input id="f-slug" class="input mono" required value="${escapeHtml(item.slug || '')}"></div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-category">Category *</label><input id="f-category" class="input" required value="${escapeHtml(item.category || 'AI & Automation')}"></div>
          <div class="field"><label for="f-sectors">Sectors (comma-separated)</label><input id="f-sectors" class="input" value="${escapeHtml((item.sectors || []).join(', '))}"></div>
        </div>
        <div class="field"><label for="f-tagline">Tagline *</label><input id="f-tagline" class="input" required value="${escapeHtml(item.tagline || '')}"></div>
        <div class="field"><label for="f-quick">AEO Quick Answer (40–60 words)</label><textarea id="f-quick" class="textarea" style="min-height:4.5rem;">${escapeHtml(item.quickAnswer || '')}</textarea></div>
        <div class="image-preview-box">
          <div class="form-grid form-grid-2">
            <div class="field"><label for="f-img">Online Image URL (https://...)</label><input id="f-img" class="input" type="url" placeholder="https://example.com/service-cover.jpg" value="${escapeHtml(item.imageUrl || '')}"></div>
            <div class="field"><label for="f-imgalt">SEO Image Alt Text</label><input id="f-imgalt" class="input" value="${escapeHtml(item.imageAlt || '')}"></div>
          </div>
          <div class="image-preview-frame"><img id="f-img-preview" alt="Service preview" src="${escapeHtml(siteUrl('/assets/img/fallback-card.svg'))}"></div>
          <div id="f-img-status" style="font-size:0.8rem;"></div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-price">Starting Price</label><input id="f-price" class="input" value="${escapeHtml(item.startingPrice || '$2,500')}"></div>
          <div class="field"><label for="f-timeline">Timeline</label><input id="f-timeline" class="input" value="${escapeHtml(item.timeline || '2–6 weeks')}"></div>
        </div>
        <div class="field"><label for="f-deliverables">Deliverables (one per line)</label><textarea id="f-deliverables" class="textarea">${escapeHtml((item.deliverables || []).join('\n'))}</textarea></div>
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-stack">Tech Stack (comma-separated)</label><input id="f-stack" class="input" value="${escapeHtml((item.techStack || []).join(', '))}"></div>
          <div class="field"><label for="f-status">Status</label><select id="f-status" class="select"><option value="published" ${item.status !== 'draft' ? 'selected' : ''}>Published</option><option value="draft" ${item.status === 'draft' ? 'selected' : ''}>Draft</option></select></div>
        </div>
        <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;"><input type="checkbox" id="f-featured" ${item.featured ? 'checked' : ''}> Featured on Homepage</label>
        <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
          <button type="submit" class="btn btn-primary">${state.editingId ? 'Update Service in Firestore' : 'Publish Service to Firestore'}</button>
          ${state.editingId ? '<button type="button" id="f-cancel-edit" class="btn btn-secondary">New Blank Form</button>' : ''}
        </div>
      </form>
    `;

    wireImagePreview('f-img', 'f-img-preview', 'f-img-status');
    bindAiAssist(schemaHint, (d) => {
      document.getElementById('f-title').value = d.title || '';
      document.getElementById('f-slug').value = d.slug || slugify(d.title);
      document.getElementById('f-category').value = d.category || 'AI & Automation';
      document.getElementById('f-sectors').value = (d.sectors || []).join(', ');
      document.getElementById('f-tagline').value = d.tagline || '';
      document.getElementById('f-quick').value = d.quickAnswer || '';
      document.getElementById('f-imgalt').value = d.imageAlt || d.title || '';
      document.getElementById('f-price').value = d.startingPrice || '$3,000';
      document.getElementById('f-timeline').value = d.timeline || '2–6 weeks';
      document.getElementById('f-deliverables').value = (d.deliverables || []).join('\n');
      document.getElementById('f-stack').value = (d.techStack || []).join(', ');
    });

    const titleEl = document.getElementById('f-title');
    const slugEl = document.getElementById('f-slug');
    titleEl.addEventListener('blur', () => {
      if (!slugEl.value.trim()) slugEl.value = slugify(titleEl.value);
    });

    document.getElementById('admin-entity-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const slug = slugify(slugEl.value || titleEl.value);
      const id = state.editingId || `svc-${slug}`;
      const docData = {
        id,
        slug,
        title: titleEl.value.trim(),
        category: document.getElementById('f-category').value.trim(),
        sectors: splitComma(document.getElementById('f-sectors').value),
        tagline: document.getElementById('f-tagline').value.trim(),
        quickAnswer: document.getElementById('f-quick').value.trim(),
        imageUrl: document.getElementById('f-img').value.trim() || '/assets/img/fallback-card.svg',
        imageAlt: document.getElementById('f-imgalt').value.trim() || titleEl.value.trim(),
        startingPrice: document.getElementById('f-price').value.trim(),
        timeline: document.getElementById('f-timeline').value.trim(),
        deliverables: splitLines(document.getElementById('f-deliverables').value),
        techStack: splitComma(document.getElementById('f-stack').value),
        featured: document.getElementById('f-featured').checked,
        status: document.getElementById('f-status').value,
        hasStaticPage: item.hasStaticPage ?? Boolean(state.editingId && item._source === 'catalog')
      };
      try {
        await upsertCmsDoc('services', id, docData);
        notify(`Saved "${docData.title}" live to Firestore!`);
        state.editingId = null;
        await reloadData(true);
      } catch (err) {
        notify(`Save failed: ${err.message}`, 'danger');
      }
    });
  } else if (tab === 'explore') {
    const item = (cat.explore_items || []).find((x) => x.id === state.editingId) || {};
    const schemaHint = `{
  "type": "news | content | research | projects | experiments",
  "title": "Headline",
  "slug": "kebab-case-slug",
  "excerpt": "Concise 1-2 sentence summary",
  "quickAnswer": "45-word direct summary",
  "body": "## Section Heading\\n\\nDetailed markdown article...",
  "author": "Aven AI Research",
  "readTime": "5 min read",
  "tags": ["Tag1", "Tag2"],
  "metrics": "Key metric e.g. +140% Speed",
  "imageAlt": "Descriptive cover image alt text"
}`;
    els.editorContainer.innerHTML = `
      <h2>${state.editingId ? 'Edit Explore Item' : 'Add Explore Item (News / Content / Research / Project / Experiment)'}</h2>
      ${renderAiAssistPanel(schemaHint)}
      <form id="admin-entity-form" class="form-grid">
        <div class="form-grid form-grid-2">
          <div class="field">
            <label for="f-type">Explore Stream *</label>
            <select id="f-type" class="select">
              ${['news', 'content', 'research', 'projects', 'experiments']
                .map((t) => `<option value="${t}" ${item.type === t ? 'selected' : ''}>${t.toUpperCase()}</option>`)
                .join('')}
            </select>
          </div>
          <div class="field"><label for="f-slug">URL Slug *</label><input id="f-slug" class="input mono" required value="${escapeHtml(item.slug || '')}"></div>
        </div>
        <div class="field"><label for="f-title">Headline / Title *</label><input id="f-title" class="input" required value="${escapeHtml(item.title || '')}"></div>
        <div class="field"><label for="f-excerpt">Excerpt *</label><input id="f-excerpt" class="input" required value="${escapeHtml(item.excerpt || '')}"></div>
        <div class="field"><label for="f-quick">AEO Key Summary</label><textarea id="f-quick" class="textarea" style="min-height:4rem;">${escapeHtml(item.quickAnswer || '')}</textarea></div>
        <div class="field"><label for="f-body">Full Article / Case Study Body (Markdown supported)</label><textarea id="f-body" class="textarea" style="min-height:9rem;">${escapeHtml(item.body || '')}</textarea></div>
        <div class="image-preview-box">
          <div class="form-grid form-grid-2">
            <div class="field"><label for="f-img">Online Cover Image URL</label><input id="f-img" class="input" type="url" placeholder="https://example.com/cover.jpg" value="${escapeHtml(item.imageUrl || '')}"></div>
            <div class="field"><label for="f-imgalt">SEO Image Alt Text</label><input id="f-imgalt" class="input" value="${escapeHtml(item.imageAlt || '')}"></div>
          </div>
          <div class="image-preview-frame"><img id="f-img-preview" alt="Explore preview" src="${escapeHtml(siteUrl('/assets/img/fallback-card.svg'))}"></div>
          <div id="f-img-status" style="font-size:0.8rem;"></div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-author">Author</label><input id="f-author" class="input" value="${escapeHtml(item.author || 'Aven AI Team')}"></div>
          <div class="field"><label for="f-date">Publish Date</label><input id="f-date" class="input" type="date" value="${escapeHtml(item.publishedAt || new Date().toISOString().slice(0, 10))}"></div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-metrics">Highlight Metric Badge</label><input id="f-metrics" class="input" placeholder="e.g. 98.8% Accuracy" value="${escapeHtml(item.metrics || '')}"></div>
          <div class="field"><label for="f-tags">Tags (comma-separated)</label><input id="f-tags" class="input" value="${escapeHtml((item.tags || []).join(', '))}"></div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-ext">Optional External / Prototype URL</label><input id="f-ext" class="input" value="${escapeHtml(item.externalUrl || '')}"></div>
          <div class="field"><label for="f-status">Status</label><select id="f-status" class="select"><option value="published" ${item.status !== 'draft' ? 'selected' : ''}>Published</option><option value="draft" ${item.status === 'draft' ? 'selected' : ''}>Draft</option></select></div>
        </div>
        <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;"><input type="checkbox" id="f-featured" ${item.featured ? 'checked' : ''}> Feature on Home &amp; Hub</label>
        <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
          <button type="submit" class="btn btn-primary">${state.editingId ? 'Update Explore Item' : 'Publish Explore Item'}</button>
          ${state.editingId ? '<button type="button" id="f-cancel-edit" class="btn btn-secondary">New Blank Form</button>' : ''}
        </div>
      </form>
    `;

    wireImagePreview('f-img', 'f-img-preview', 'f-img-status');
    bindAiAssist(schemaHint, (d) => {
      if (['news', 'content', 'research', 'projects', 'experiments'].includes(d.type)) {
        document.getElementById('f-type').value = d.type;
      }
      document.getElementById('f-title').value = d.title || '';
      document.getElementById('f-slug').value = d.slug || slugify(d.title);
      document.getElementById('f-excerpt').value = d.excerpt || '';
      document.getElementById('f-quick').value = d.quickAnswer || '';
      document.getElementById('f-body').value = d.body || '';
      document.getElementById('f-author').value = d.author || 'Aven AI Team';
      document.getElementById('f-metrics').value = d.metrics || '';
      document.getElementById('f-tags').value = (d.tags || []).join(', ');
      document.getElementById('f-imgalt').value = d.imageAlt || d.title || '';
    });

    const titleEl = document.getElementById('f-title');
    const slugEl = document.getElementById('f-slug');
    titleEl.addEventListener('blur', () => {
      if (!slugEl.value.trim()) slugEl.value = slugify(titleEl.value);
    });

    document.getElementById('admin-entity-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const type = document.getElementById('f-type').value;
      const slug = slugify(slugEl.value || titleEl.value);
      const id = state.editingId || `exp-${type}-${slug}`;
      const docData = {
        id,
        type,
        slug,
        title: titleEl.value.trim(),
        excerpt: document.getElementById('f-excerpt').value.trim(),
        quickAnswer: document.getElementById('f-quick').value.trim(),
        body: document.getElementById('f-body').value,
        author: document.getElementById('f-author').value.trim(),
        publishedAt: document.getElementById('f-date').value,
        readTime: item.readTime || '4 min read',
        metrics: document.getElementById('f-metrics').value.trim(),
        tags: splitComma(document.getElementById('f-tags').value),
        imageUrl: document.getElementById('f-img').value.trim() || '/assets/img/fallback-card.svg',
        imageAlt: document.getElementById('f-imgalt').value.trim() || titleEl.value.trim(),
        externalUrl: document.getElementById('f-ext').value.trim(),
        featured: document.getElementById('f-featured').checked,
        status: document.getElementById('f-status').value
      };
      try {
        await upsertCmsDoc('explore_items', id, docData);
        notify(`Published "${docData.title}" under Explore → ${type}!`);
        state.editingId = null;
        await reloadData(true);
      } catch (err) {
        notify(`Save failed: ${err.message}`, 'danger');
      }
    });
  } else if (tab === 'locations') {
    const item = (cat.locations || []).find((x) => x.id === state.editingId) || {};
    const schemaHint = `{"name":"City / Country Hub","slug":"city-slug","region":"Region","timezone":"TZ","headline":"SEO H1 Headline","summary":"2-sentence overview","compliance":["GDPR"],"topSectors":["FinTech & Banking"],"imageAlt":"Alt text"}`;
    els.editorContainer.innerHTML = `
      <h2>${state.editingId ? 'Edit Location' : 'Add Service Area / Location'}</h2>
      ${renderAiAssistPanel(schemaHint)}
      <form id="admin-entity-form" class="form-grid">
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-name">Location Name *</label><input id="f-name" class="input" required value="${escapeHtml(item.name || '')}"></div>
          <div class="field"><label for="f-slug">URL Slug *</label><input id="f-slug" class="input mono" required value="${escapeHtml(item.slug || '')}"></div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-region">Region</label><input id="f-region" class="input" value="${escapeHtml(item.region || '')}"></div>
          <div class="field"><label for="f-tz">Timezone</label><input id="f-tz" class="input" value="${escapeHtml(item.timezone || '')}"></div>
        </div>
        <div class="field"><label for="f-headline">Local SEO Headline</label><input id="f-headline" class="input" value="${escapeHtml(item.headline || '')}"></div>
        <div class="field"><label for="f-summary">Summary</label><textarea id="f-summary" class="textarea">${escapeHtml(item.summary || '')}</textarea></div>
        <div class="image-preview-box">
          <div class="form-grid form-grid-2">
            <div class="field"><label for="f-img">Online Banner Image URL</label><input id="f-img" class="input" type="url" value="${escapeHtml(item.imageUrl || '')}"></div>
            <div class="field"><label for="f-imgalt">Image Alt Text</label><input id="f-imgalt" class="input" value="${escapeHtml(item.imageAlt || '')}"></div>
          </div>
          <div class="image-preview-frame"><img id="f-img-preview" alt="Location preview" src="${escapeHtml(siteUrl('/assets/img/fallback-card.svg'))}"></div>
          <div id="f-img-status" style="font-size:0.8rem;"></div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-comp">Compliance Tags (comma-separated)</label><input id="f-comp" class="input" value="${escapeHtml((item.compliance || []).join(', '))}"></div>
          <div class="field"><label for="f-sectors">Top Sectors (comma-separated)</label><input id="f-sectors" class="input" value="${escapeHtml((item.topSectors || []).join(', '))}"></div>
        </div>
        <button type="submit" class="btn btn-primary">Save Location</button>
      </form>
    `;
    wireImagePreview('f-img', 'f-img-preview', 'f-img-status');
    bindAiAssist(schemaHint, (d) => {
      document.getElementById('f-name').value = d.name || '';
      document.getElementById('f-slug').value = d.slug || slugify(d.name);
      document.getElementById('f-region').value = d.region || '';
      document.getElementById('f-tz').value = d.timezone || '';
      document.getElementById('f-headline').value = d.headline || '';
      document.getElementById('f-summary').value = d.summary || '';
      document.getElementById('f-comp').value = (d.compliance || []).join(', ');
      document.getElementById('f-sectors').value = (d.topSectors || []).join(', ');
      document.getElementById('f-imgalt').value = d.imageAlt || '';
    });
    document.getElementById('admin-entity-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('f-name').value.trim();
      const slug = slugify(document.getElementById('f-slug').value || name);
      const id = state.editingId || `loc-${slug}`;
      try {
        await upsertCmsDoc('locations', id, {
          id,
          slug,
          name,
          region: document.getElementById('f-region').value.trim(),
          timezone: document.getElementById('f-tz').value.trim(),
          headline: document.getElementById('f-headline').value.trim(),
          summary: document.getElementById('f-summary').value.trim(),
          compliance: splitComma(document.getElementById('f-comp').value),
          topSectors: splitComma(document.getElementById('f-sectors').value),
          imageUrl: document.getElementById('f-img').value.trim() || '/assets/img/fallback-card.svg',
          imageAlt: document.getElementById('f-imgalt').value.trim() || name,
          status: 'published'
        });
        notify(`Saved location "${name}"!`);
        state.editingId = null;
        await reloadData(true);
      } catch (err) {
        notify(`Save failed: ${err.message}`, 'danger');
      }
    });
  } else if (tab === 'faqs') {
    const item = (cat.faqs || []).find((x) => x.id === state.editingId) || {};
    const schemaHint = `{"category":"Services & Sectors | Process & Timelines | Pricing & Contracts | Security & Hosting","question":"Clear user question?","answer":"Direct 40-60 word answer."}`;
    els.editorContainer.innerHTML = `
      <h2>${state.editingId ? 'Edit FAQ' : 'Add FAQ'}</h2>
      ${renderAiAssistPanel(schemaHint)}
      <form id="admin-entity-form" class="form-grid">
        <div class="field"><label for="f-cat">Category</label><input id="f-cat" class="input" value="${escapeHtml(item.category || 'Services & Sectors')}"></div>
        <div class="field"><label for="f-q">Question *</label><input id="f-q" class="input" required value="${escapeHtml(item.question || '')}"></div>
        <div class="field"><label for="f-a">Answer *</label><textarea id="f-a" class="textarea" required>${escapeHtml(item.answer || '')}</textarea></div>
        <button type="submit" class="btn btn-primary">Save FAQ</button>
      </form>
    `;
    bindAiAssist(schemaHint, (d) => {
      document.getElementById('f-cat').value = d.category || 'Services & Sectors';
      document.getElementById('f-q').value = d.question || '';
      document.getElementById('f-a').value = d.answer || '';
    });
    document.getElementById('admin-entity-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = state.editingId || `faq-${Date.now()}`;
      try {
        await upsertCmsDoc('faqs', id, {
          id,
          category: document.getElementById('f-cat').value.trim(),
          question: document.getElementById('f-q').value.trim(),
          answer: document.getElementById('f-a').value.trim(),
          order: item.order || 99
        });
        notify('Saved FAQ!');
        state.editingId = null;
        await reloadData(true);
      } catch (err) {
        notify(`Save failed: ${err.message}`, 'danger');
      }
    });
  } else if (tab === 'reviews') {
    const item = (cat.reviews || []).find((x) => x.id === state.editingId) || {};
    els.editorContainer.innerHTML = `
      <h2>${state.editingId ? 'Edit Testimonial' : 'Add Client Review'}</h2>
      <form id="admin-entity-form" class="form-grid">
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-name">Client Name *</label><input id="f-name" class="input" required value="${escapeHtml(item.name || '')}"></div>
          <div class="field"><label for="f-role">Role &amp; Company</label><input id="f-role" class="input" value="${escapeHtml(item.role || '')}"></div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-company">Company</label><input id="f-company" class="input" value="${escapeHtml(item.company || '')}"></div>
          <div class="field"><label for="f-sector">Sector</label><input id="f-sector" class="input" value="${escapeHtml(item.sector || '')}"></div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-outcome">Outcome Badge</label><input id="f-outcome" class="input" placeholder="e.g. +140% Conversions" value="${escapeHtml(item.outcome || '')}"></div>
          <div class="field"><label for="f-rating">Rating (1–5)</label><input id="f-rating" class="input" type="number" min="1" max="5" value="${escapeHtml(item.rating || 5)}"></div>
        </div>
        <div class="field"><label for="f-img">Avatar / Company Logo Online URL</label><input id="f-img" class="input" type="url" value="${escapeHtml(item.avatarUrl || '')}"></div>
        <div class="field"><label for="f-quote">Testimonial Quote *</label><textarea id="f-quote" class="textarea" required>${escapeHtml(item.quote || '')}</textarea></div>
        <div class="field"><label for="f-status">Status</label><select id="f-status" class="select"><option value="published" ${item.status === 'published' ? 'selected' : ''}>Published</option><option value="pending" ${item.status === 'pending' ? 'selected' : ''}>Pending</option></select></div>
        <button type="submit" class="btn btn-primary">Save Testimonial</button>
      </form>
    `;
    document.getElementById('admin-entity-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = state.editingId || `rev-${Date.now()}`;
      try {
        await upsertCmsDoc('reviews', id, {
          id,
          name: document.getElementById('f-name').value.trim(),
          role: document.getElementById('f-role').value.trim(),
          company: document.getElementById('f-company').value.trim(),
          sector: document.getElementById('f-sector').value.trim(),
          outcome: document.getElementById('f-outcome').value.trim(),
          rating: Number(document.getElementById('f-rating').value) || 5,
          avatarUrl: document.getElementById('f-img').value.trim() || '/assets/img/favicon.svg',
          quote: document.getElementById('f-quote').value.trim(),
          status: document.getElementById('f-status').value,
          createdAt: item.createdAt || new Date().toISOString().slice(0, 10)
        });
        notify('Saved testimonial!');
        state.editingId = null;
        await reloadData(true);
      } catch (err) {
        notify(`Save failed: ${err.message}`, 'danger');
      }
    });
  } else if (tab === 'pricing') {
    const item = (cat.pricing_tiers || []).find((x) => x.id === state.editingId) || {};
    els.editorContainer.innerHTML = `
      <h2>${state.editingId ? 'Edit Pricing Tier' : 'Add Pricing Tier'}</h2>
      <form id="admin-entity-form" class="form-grid">
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-name">Plan Name *</label><input id="f-name" class="input" required value="${escapeHtml(item.name || '')}"></div>
          <div class="field"><label for="f-badge">Badge</label><input id="f-badge" class="input" value="${escapeHtml(item.badge || '')}"></div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-price">Price Display *</label><input id="f-price" class="input" required value="${escapeHtml(item.price || '')}"></div>
          <div class="field"><label for="f-cadence">Cadence</label><input id="f-cadence" class="input" value="${escapeHtml(item.cadence || '')}"></div>
        </div>
        <div class="field"><label for="f-desc">Description</label><textarea id="f-desc" class="textarea">${escapeHtml(item.description || '')}</textarea></div>
        <div class="field"><label for="f-features">Included Features (one per line)</label><textarea id="f-features" class="textarea">${escapeHtml((item.features || []).join('\n'))}</textarea></div>
        <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;"><input type="checkbox" id="f-hl" ${item.highlighted ? 'checked' : ''}> Highlight Plan</label>
        <button type="submit" class="btn btn-primary">Save Pricing Tier</button>
      </form>
    `;
    document.getElementById('admin-entity-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = state.editingId || `price-${slugify(document.getElementById('f-name').value)}`;
      try {
        await upsertCmsDoc('pricing_tiers', id, {
          id,
          name: document.getElementById('f-name').value.trim(),
          badge: document.getElementById('f-badge').value.trim(),
          price: document.getElementById('f-price').value.trim(),
          cadence: document.getElementById('f-cadence').value.trim(),
          description: document.getElementById('f-desc').value.trim(),
          features: splitLines(document.getElementById('f-features').value),
          ctaLabel: item.ctaLabel || 'Get Started',
          highlighted: document.getElementById('f-hl').checked
        });
        notify('Saved pricing tier!');
        state.editingId = null;
        await reloadData(true);
      } catch (err) {
        notify(`Save failed: ${err.message}`, 'danger');
      }
    });
  } else if (tab === 'settings') {
    const cfg = cat.site_config || {};
    els.editorContainer.innerHTML = `
      <h2>Site Settings &amp; Brand Config</h2>
      <form id="admin-entity-form" class="form-grid">
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-brand">Brand Name</label><input id="f-brand" class="input" value="${escapeHtml(cfg.brandName || 'Aven AI')}"></div>
          <div class="field"><label for="f-domain">Production Canonical Domain</label><input id="f-domain" class="input" value="${escapeHtml(cfg.domain || 'https://project-0ai.web.app')}"></div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field"><label for="f-email">Contact Email</label><input id="f-email" class="input" value="${escapeHtml(cfg.email || '')}"></div>
          <div class="field"><label for="f-phone">Contact Phone</label><input id="f-phone" class="input" value="${escapeHtml(cfg.phone || '')}"></div>
        </div>
        <div class="field"><label for="f-hero-title">Home Hero Headline</label><input id="f-hero-title" class="input" value="${escapeHtml(cfg.heroTitle || '')}"></div>
        <div class="field"><label for="f-hero-sub">Home Hero Subtitle</label><textarea id="f-hero-sub" class="textarea">${escapeHtml(cfg.heroSubtitle || '')}</textarea></div>
        <div class="field"><label for="f-sectors">Supported Industry Sectors (comma-separated)</label><textarea id="f-sectors" class="textarea">${escapeHtml((cfg.sectors || []).join(', '))}</textarea></div>
        <button type="submit" class="btn btn-primary">Save Site Config to Firestore</button>
      </form>
    `;
    document.getElementById('admin-entity-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await upsertCmsDoc('site_config', 'main', {
          ...cfg,
          brandName: document.getElementById('f-brand').value.trim(),
          domain: document.getElementById('f-domain').value.trim(),
          email: document.getElementById('f-email').value.trim(),
          phone: document.getElementById('f-phone').value.trim(),
          heroTitle: document.getElementById('f-hero-title').value.trim(),
          heroSubtitle: document.getElementById('f-hero-sub').value.trim(),
          sectors: splitComma(document.getElementById('f-sectors').value)
        });
        notify('Updated site config!');
        await reloadData(true);
      } catch (err) {
        notify(`Save failed: ${err.message}`, 'danger');
      }
    });
  } else if (tab === 'leads') {
    els.editorContainer.innerHTML = `
      <h2>Contact &amp; Project Proposal Inbox</h2>
      <p>Every contact &amp; proposal inquiry sent via <code>/contact/</code> is captured live in Cloud Firestore (<code>leads</code> collection).</p>
      <div class="alert mt-3">Tip: Open the <strong>Monitor &amp; Activity</strong> tab to watch all contact leads, visitor AI chat questions, reviews, newsletter signups, search queries, and estimator runs in one feed.</div>
    `;
  } else if (tab === 'monitor') {
    const counts = {
      all: buildUnifiedMonitorFeed().length,
      lead: state.leads.length,
      chat: state.chatLogs.length,
      review: (cat.reviews || []).length,
      subscriber: state.subscribers.length,
      engagement: state.activities.filter((a) => a.category === 'engagement').length,
      visit: state.activities.filter((a) => a.category === 'visit').length,
      admin: state.activities.filter((a) => a.category === 'admin').length
    };
    const pills = [
      ['all', `All Feed (${counts.all})`],
      ['lead', `Contact Requests (${counts.lead})`],
      ['chat', `AI Chat Queries (${counts.chat})`],
      ['review', `Reviews (${counts.review})`],
      ['subscriber', `Subscribers (${counts.subscriber})`],
      ['engagement', `Searches & Estimator (${counts.engagement})`],
      ['visit', `Page Views (${counts.visit})`],
      ['admin', `Admin & GitHub (${counts.admin})`]
    ];
    els.editorContainer.innerHTML = `
      <h2>User Requests &amp; Activity Monitor</h2>
      <p class="small muted">Monitor every incoming inquiry, AI assistant question, review, subscriber signup, search, estimator run, page visit, and GitHub commit.</p>
      <div class="pill-group mt-3" id="monitor-filter-pills">
        ${pills.map(([k, label]) => `<button type="button" class="filter-pill ${state.monitorFilter === k ? 'active' : ''}" data-mfilter="${k}">${escapeHtml(label)}</button>`).join('')}
      </div>
      <div class="field mt-4">
        <label for="monitor-search-input">Search Requests, Emails, Chat Questions or Pages</label>
        <input id="monitor-search-input" class="input" type="search" placeholder="Filter by email, service, URL, keyword..." value="${escapeHtml(state.monitorSearch)}">
      </div>
      <div class="cluster mt-4">
        <label style="display:inline-flex;align-items:center;gap:8px;font-size:14px;font-weight:600;cursor:pointer;">
          <input type="checkbox" id="monitor-auto-refresh" ${state.monitorAutoRefresh ? 'checked' : ''}> Auto-refresh every 15s
        </label>
        <button type="button" id="monitor-refresh-now" class="btn btn-secondary btn-sm">Refresh Logs Now</button>
      </div>
      <div class="cluster mt-4">
        <button type="button" id="monitor-export-json" class="btn btn-ghost btn-sm">Export Logs (JSON)</button>
        <button type="button" id="monitor-export-csv" class="btn btn-ghost btn-sm">Export Feed (CSV)</button>
      </div>
    `;

    document.getElementById('monitor-filter-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mfilter]');
      if (!btn) return;
      state.monitorFilter = btn.getAttribute('data-mfilter');
      renderEditor();
      renderList();
    });
    document.getElementById('monitor-search-input')?.addEventListener('input', (e) => {
      state.monitorSearch = e.target.value;
      renderList();
    });
    document.getElementById('monitor-refresh-now')?.addEventListener('click', reloadData);
    document.getElementById('monitor-auto-refresh')?.addEventListener('change', (e) => {
      state.monitorAutoRefresh = Boolean(e.target.checked);
      if (state.monitorTimer) {
        clearInterval(state.monitorTimer);
        state.monitorTimer = null;
      }
      if (state.monitorAutoRefresh) {
        state.monitorTimer = setInterval(() => {
          if (state.tab === 'monitor') reloadData();
        }, 15000);
      }
    });
    document.getElementById('monitor-export-json')?.addEventListener('click', () => {
      triggerDownload(
        `aven-ai-monitor-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify({ leads: state.leads, chatLogs: state.chatLogs, subscribers: state.subscribers, activities: state.activities }, null, 2),
        'application/json'
      );
      notify('Downloaded full JSON monitoring bundle!');
    });
    document.getElementById('monitor-export-csv')?.addEventListener('click', () => {
      const rows = buildUnifiedMonitorFeed();
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = ['When,Type,Actor,Page,Title,Details', ...rows.map((r) => [esc(r.when), esc(r.kind), esc(r.actor), esc(r.page), esc(r.title), esc(r.detail)].join(','))].join('\n');
      triggerDownload(`aven-ai-activity-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
      notify('Downloaded CSV activity report!');
    });
  } else if (tab === 'github') {
    const gh = loadGithubConfig();
    const viaProxy = Boolean(state.ghProxyStatus?.hasServerToken && !gh.token);
    const repoLabel = `${gh.owner}/${gh.repo}@${gh.branch}`;
    els.editorContainer.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <h2 style="margin:0;">Direct GitHub File Editor</h2>
        <span class="badge ${viaProxy || gh.token ? 'badge-success' : ''}">${viaProxy ? `Auto-Connected (${escapeHtml(repoLabel)})` : gh.token ? `Browser Token (${escapeHtml(repoLabel)})` : 'Token Needed'}</span>
      </div>
      <p class="small muted">Add, edit, or delete <strong>any</strong> JSON, HTML, CSS, JS, Markdown, or XML file directly inside <code>${escapeHtml(repoLabel)}</code>. ${state.ghFirebaseHasToken ? 'Using GitHub PAT saved in Firebase.' : viaProxy ? 'Using local server token.' : 'Save your PAT in the GitHub Settings card below.'}</p>
      <div class="cluster mt-3" style="margin-bottom:16px;">
        <button type="button" id="gh-load-catalog-btn" class="btn btn-secondary btn-sm">Open data/site-catalog.json</button>
        <button type="button" id="gh-new-file-btn" class="btn btn-ghost btn-sm">+ New Blank File</button>
        <button type="button" id="gh-reload-tree-btn" class="btn btn-ghost btn-sm">Refresh Repo Tree</button>
        <button type="button" id="gh-pull-apply-btn" class="btn btn-secondary btn-sm">Pull GitHub → Sync Firestore &amp; Local</button>
      </div>
      <form id="gh-file-form" class="form-grid">
        <div class="field">
          <label for="gh-file-path">GitHub File Path *</label>
          <input id="gh-file-path" class="input mono" required placeholder="e.g. data/site-catalog.json or custom/notes.json" value="${escapeHtml(state.ghEditor.path)}">
        </div>
        <div class="field">
          <label for="gh-file-msg">Commit Message</label>
          <input id="gh-file-msg" class="input" value="${escapeHtml(state.ghEditor.message)}">
        </div>
        <div class="field">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <label for="gh-file-content" style="margin:0;">File Content ${state.ghEditor.sha ? `<small class="mono muted">(sha: ${escapeHtml(state.ghEditor.sha.slice(0, 7))})</small>` : '<small class="muted">(New file or load existing from right)</small>'}</label>
            <button type="button" id="gh-format-json-btn" class="btn btn-ghost btn-sm">Validate / Format JSON</button>
          </div>
          <textarea id="gh-file-content" class="textarea admin-code-area" spellcheck="false" placeholder="Select a file from the GitHub tree on the right, click Open data/site-catalog.json, or write new file contents here...">${escapeHtml(state.ghEditor.content)}</textarea>
        </div>
        <div class="cluster">
          <button type="submit" id="gh-save-file-btn" class="btn btn-primary">Commit / Save File to GitHub</button>
          ${state.ghEditor.sha ? '<button type="button" id="gh-delete-file-btn" class="btn btn-danger">Delete File from GitHub</button>' : ''}
        </div>
        <div id="gh-file-status" class="small"></div>
      </form>
    `;

    const statusOut = document.getElementById('gh-file-status');
    const pathInput = document.getElementById('gh-file-path');
    const msgInput = document.getElementById('gh-file-msg');
    const contentInput = document.getElementById('gh-file-content');

    pathInput?.addEventListener('input', () => {
      state.ghEditor.path = pathInput.value;
    });
    msgInput?.addEventListener('input', () => {
      state.ghEditor.message = msgInput.value;
    });
    contentInput?.addEventListener('input', () => {
      state.ghEditor.content = contentInput.value;
    });

    document.getElementById('gh-load-catalog-btn')?.addEventListener('click', () => openGithubFileInEditor('data/site-catalog.json'));
    document.getElementById('gh-new-file-btn')?.addEventListener('click', () => {
      state.ghEditor = {
        path: 'data/custom-entry.json',
        sha: '',
        content: '{\n  "title": "New entry",\n  "updatedAt": "' + new Date().toISOString() + '"\n}\n',
        message: 'feat(admin): add new file in GitHub',
        loaded: true,
        busy: false
      };
      renderEditor();
    });
    document.getElementById('gh-reload-tree-btn')?.addEventListener('click', loadGithubTreeData);
    document.getElementById('gh-pull-apply-btn')?.addEventListener('click', async () => {
      await pullLatestFromGithubToOnlineAndLocal(statusOut);
    });

    document.getElementById('gh-format-json-btn')?.addEventListener('click', () => {
      try {
        const parsed = JSON.parse(contentInput.value);
        contentInput.value = JSON.stringify(parsed, null, 2) + '\n';
        state.ghEditor.content = contentInput.value;
        statusOut.innerHTML = '<span class="badge badge-success">Valid JSON formatted!</span>';
      } catch (err) {
        statusOut.innerHTML = `<span class="badge" style="color:var(--danger);">Invalid JSON: ${escapeHtml(err.message)}</span>`;
      }
    });

    document.getElementById('gh-file-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const targetPath = pathInput.value.trim();
      const commitMsg = msgInput.value.trim() || `chore(admin): update ${targetPath}`;
      if (!targetPath) return;
      statusOut.textContent = `Committing ${targetPath} to GitHub...`;
      try {
        const currentCfg = loadGithubConfig();
        const res = await commitFileToGithub(currentCfg, targetPath, contentInput.value, commitMsg, state.ghEditor.sha);
        state.ghEditor.sha = res.sha || res.content?.sha || '';
        state.ghEditor.path = targetPath;
        if (targetPath === 'data/site-catalog.json') {
          try {
            const parsedCat = JSON.parse(contentInput.value);
            await syncCatalogToFirestore(parsedCat, { purgeMissing: true });
            await syncFilesToLocalDisk(buildFullSiteFilesBundle(parsedCat)).catch(() => {});
            await reloadData(false);
          } catch {
            // keep GitHub commit even if custom JSON format differs
          }
        }
        statusOut.innerHTML = `<span class="badge badge-success">Committed ${escapeHtml(targetPath)} cleanly to ${escapeHtml(currentCfg.owner)}/${escapeHtml(currentCfg.repo)}${targetPath === 'data/site-catalog.json' ? ' &amp; synced Firestore + Local disk' : ''}!</span>`;
        logUserActivity({
          category: 'admin',
          action: 'github_file_commit',
          summary: `Committed ${targetPath} directly to GitHub`,
          page: '/admin/',
          details: commitMsg
        });
        notify(`Saved ${targetPath} to GitHub!`);
        await loadGithubTreeData();
      } catch (err) {
        statusOut.innerHTML = `<span class="badge" style="color:var(--danger);">Commit error: ${escapeHtml(err.message)}</span>`;
        notify(err.message, 'danger');
      }
    });

    document.getElementById('gh-delete-file-btn')?.addEventListener('click', async () => {
      const targetPath = pathInput.value.trim();
      if (!targetPath || !confirm(`Permanently remove "${targetPath}" from GitHub (${repoLabel})?`)) return;
      statusOut.textContent = `Deleting ${targetPath} from GitHub...`;
      try {
        const currentCfg = loadGithubConfig();
        await deleteGithubFile(currentCfg, targetPath, `chore(admin): remove ${targetPath}`, state.ghEditor.sha);
        logUserActivity({
          category: 'admin',
          action: 'github_file_delete',
          summary: `Deleted ${targetPath} from GitHub`,
          page: '/admin/'
        });
        notify(`Deleted ${targetPath} from GitHub.`);
        state.ghEditor = { path: '', sha: '', content: '', message: 'chore(admin): update file', loaded: false, busy: false };
        await loadGithubTreeData();
        renderEditor();
      } catch (err) {
        statusOut.innerHTML = `<span class="badge" style="color:var(--danger);">Delete error: ${escapeHtml(err.message)}</span>`;
        notify(err.message, 'danger');
      }
    });
  }

  const cancelBtn = document.getElementById('f-cancel-edit');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', () => {
      state.editingId = null;
      renderEditor();
    });
  }
}

function renderList() {
  const tab = state.tab;
  const cat = state.catalog;
  if (!cat) return;

  const collectionMap = {
    services: ['services', cat.services || [], (x) => x.title, (x) => `${x.category} • ${x.startingPrice}`, (x) => x.imageUrl],
    explore: ['explore_items', cat.explore_items || [], (x) => x.title, (x) => `${String(x.type).toUpperCase()} • ${x.publishedAt || ''}`, (x) => x.imageUrl],
    locations: ['locations', cat.locations || [], (x) => x.name, (x) => `${x.region} • ${x.timezone}`, (x) => x.imageUrl],
    faqs: ['faqs', cat.faqs || [], (x) => x.question, (x) => x.category, null],
    reviews: ['reviews', cat.reviews || [], (x) => `${x.name} (${x.rating}★)`, (x) => `${x.status?.toUpperCase()} • ${x.company || x.sector}`, (x) => x.avatarUrl],
    pricing: ['pricing_tiers', cat.pricing_tiers || [], (x) => x.name, (x) => x.price, null]
  };

  if (tab === 'leads') {
    els.listContainer.innerHTML = `
      <h3>Recent Leads (${state.leads.length})</h3>
      <div class="admin-list">
        ${state.leads.length
          ? state.leads
              .map(
                (l) => `
              <div class="admin-row">
                <div style="flex:1;min-width:0;">
                  <strong>${escapeHtml(l.name)} (${escapeHtml(l.email)})</strong>
                  <div style="font-size:0.84rem;color:var(--ink-muted);">${escapeHtml(l.service || 'General')} • ${escapeHtml(l.budget || 'Unset')} • <span class="badge">${escapeHtml(l.status || 'new')}</span></div>
                  <div style="font-size:0.78rem;color:var(--ink-muted);margin-top:2px;">${escapeHtml(fmtWhen(l.createdAtIso))} • From: ${escapeHtml(l.sourcePage || '/contact/')}</div>
                  <p style="margin:0.35rem 0 0;font-size:0.86rem;">${escapeHtml(l.message || '')}</p>
                </div>
                <div class="admin-row-actions">
                  <button type="button" class="btn btn-sm btn-secondary" data-lead-status="contacted" data-id="${escapeHtml(l.id)}">Mark Contacted</button>
                  <button type="button" class="btn btn-sm btn-danger" data-del-col="leads" data-id="${escapeHtml(l.id)}">Delete</button>
                </div>
              </div>`
              )
              .join('')
          : '<p>No leads submitted yet.</p>'}
      </div>
    `;
    return;
  }

  if (tab === 'monitor') {
    const q = state.monitorSearch.trim().toLowerCase();
    const feed = buildUnifiedMonitorFeed().filter((row) => {
      if (state.monitorFilter !== 'all' && row.kind !== state.monitorFilter) return false;
      if (q) {
        const hay = `${row.kindLabel} ${row.actor} ${row.page} ${row.title} ${row.detail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    els.listContainer.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;flex-wrap:wrap;gap:8px;">
        <h3 style="margin:0;">Live Feed (${feed.length})</h3>
        <span class="small muted">Showing newest requests &amp; activities first</span>
      </div>
      <div class="admin-tree-scroll">
        ${feed.length
          ? feed
              .slice(0, 120)
              .map(
                (row) => `
              <div class="admin-log-item">
                <div class="admin-log-meta">
                  <div class="cluster" style="--cluster:6px;">
                    <span class="badge ${row.badgeClass}">${escapeHtml(row.kindLabel)}</span>
                    ${row.actor ? `<strong>${escapeHtml(row.actor)}</strong>` : ''}
                    ${row.page ? `<span class="mono">${escapeHtml(row.page)}</span>` : ''}
                  </div>
                  <span>${escapeHtml(fmtWhen(row.when))}</span>
                </div>
                <strong style="font-size:0.94rem;">${escapeHtml(row.title)}</strong>
                ${row.detail ? `<p style="margin:0;font-size:0.84rem;color:var(--ink-muted);white-space:pre-line;">${escapeHtml(row.detail)}</p>` : ''}
                ${row.delCol && row.delId
                  ? `<div class="admin-row-actions" style="margin-top:4px;">
                      ${row.kind === 'lead' ? `<button type="button" class="btn btn-sm btn-secondary" data-lead-status="contacted" data-id="${escapeHtml(row.delId)}">Mark Contacted</button>` : ''}
                      ${row.kind === 'review' && row.status === 'pending' ? `<button type="button" class="btn btn-sm btn-primary" data-approve-review="${escapeHtml(row.delId)}">Approve Review</button>` : ''}
                      <button type="button" class="btn btn-sm btn-ghost" data-del-col="${escapeHtml(row.delCol)}" data-id="${escapeHtml(row.delId)}">Delete</button>
                    </div>`
                  : ''}
              </div>`
              )
              .join('')
          : '<p class="muted">No requests or tracked events match this filter yet.</p>'}
      </div>
    `;
    return;
  }

  if (tab === 'github') {
    const q = state.ghTreeFilter.trim().toLowerCase();
    const files = (state.ghTree || []).filter((f) => f.type === 'file' && (!q || f.path.toLowerCase().includes(q)));
    els.listContainer.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;flex-wrap:wrap;gap:8px;">
        <h3 style="margin:0;">GitHub Files (${files.length})</h3>
        <input id="gh-tree-search" class="input" type="search" style="max-width:240px;" placeholder="Filter files (e.g. data/, .json)..." value="${escapeHtml(state.ghTreeFilter)}">
      </div>
      <div class="admin-tree-scroll">
        ${files.length
          ? files
              .slice(0, 200)
              .map(
                (f) => `
              <div class="admin-row">
                <div style="min-width:0;flex:1;">
                  <strong class="mono" style="display:block;font-size:0.85rem;">${escapeHtml(f.path)}</strong>
                  <small style="color:var(--ink-muted);">${f.size} bytes</small>
                </div>
                <button type="button" class="btn btn-sm btn-secondary" data-gh-open="${escapeHtml(f.path)}">Open / Edit</button>
              </div>`
              )
              .join('')
          : `<div class="alert">${state.ghProxyStatus?.connected ? 'Repository is connected cleanly and ready for its first file! Click <strong>Open data/site-catalog.json</strong> or <strong>+ New Blank File</strong> on the left to create &amp; commit directly to GitHub.' : 'Click "Refresh Repo Tree" on the left to list repository files.'}</div>`}
      </div>
    `;
    document.getElementById('gh-tree-search')?.addEventListener('input', (e) => {
      state.ghTreeFilter = e.target.value;
      renderList();
    });
    return;
  }

  if (tab === 'settings') {
    els.listContainer.innerHTML = `<h3>Active Configuration Summary</h3><pre class="mono" style="overflow:auto;max-height:24rem;padding:1rem;background:var(--t-bg);border:1px solid var(--t-line);border-radius:var(--av-radius-sm);">${escapeHtml(JSON.stringify(cat.site_config, null, 2))}</pre>`;
    return;
  }

  const [colName, items, titleFn, subFn, imgFn] = collectionMap[tab];
  els.listContainer.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">
      <h3 style="margin:0;">${getTabLabel(tab)} (${items.length})</h3>
      <button type="button" id="admin-new-item-btn" class="btn btn-sm btn-ghost">+ New Item</button>
    </div>
    <div class="admin-list">
      ${items
        .map(
          (item) => `
        <div class="admin-row">
          <div class="admin-row-info">
            ${imgFn ? `<img class="admin-row-thumb" src="${escapeHtml(safeImageUrl(imgFn(item)))}" alt="" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${escapeHtml(siteUrl('/assets/img/fallback-card.svg'))}';">` : ''}
            <div>
              <strong style="display:block;">${escapeHtml(titleFn(item))}</strong>
              <small style="color:var(--ink-muted);">${escapeHtml(subFn(item) || '')} ${item._source ? `• ${item._source}` : ''}</small>
            </div>
          </div>
          <div class="admin-row-actions">
            ${tab === 'reviews' && item.status === 'pending' ? `<button type="button" class="btn btn-sm btn-primary" data-approve-review="${escapeHtml(item.id)}">Approve</button>` : ''}
            <button type="button" class="btn btn-sm btn-secondary" data-edit-id="${escapeHtml(item.id)}">Edit</button>
            <button type="button" class="btn btn-sm btn-danger" data-del-col="${colName}" data-id="${escapeHtml(item.id)}" data-source="${escapeHtml(item._source || '')}">Remove</button>
          </div>
        </div>`
        )
        .join('')}
    </div>
  `;

  document.getElementById('admin-new-item-btn')?.addEventListener('click', () => {
    state.editingId = null;
    renderEditor();
  });
}

function buildUnifiedMonitorFeed() {
  const rows = [];
  for (const l of state.leads || []) {
    rows.push({
      when: l.createdAtIso || '',
      kind: 'lead',
      kindLabel: `LEAD (${l.status || 'new'})`,
      badgeClass: 'badge-primary',
      actor: `${l.name || 'Visitor'} (${l.email || ''})`,
      page: l.sourcePage || '/contact/',
      title: `${l.service || 'General Inquiry'} • ${l.budget || 'Custom budget'}`,
      detail: `${l.company ? `Company: ${l.company} • ` : ''}${l.sector ? `Sector: ${l.sector} • ` : ''}${l.message || ''}`,
      delCol: 'leads',
      delId: l.id
    });
  }
  for (const c of state.chatLogs || []) {
    rows.push({
      when: c.createdAtIso || '',
      kind: 'chat',
      kindLabel: 'AI CHAT',
      badgeClass: 'badge-success',
      actor: 'Visitor',
      page: c.pagePath || '/',
      title: c.userMessage || '',
      detail: `Nemotron reply (${c.latencyMs || 0}ms): ${String(c.assistantReply || '').slice(0, 260)}`,
      delCol: 'chat_logs',
      delId: c.id
    });
  }
  for (const r of state.catalog?.reviews || []) {
    if (r._source !== 'firestore' && r.status !== 'pending') continue;
    rows.push({
      when: r.createdAtIso || r.createdAt || '',
      kind: 'review',
      kindLabel: `REVIEW (${r.status || 'pending'})`,
      badgeClass: r.status === 'pending' ? 'badge-primary' : 'badge-success',
      actor: `${r.name || ''} (${r.rating || 5}★)`,
      page: '/testimonials/',
      title: r.outcome || r.service || 'Client Review',
      detail: r.quote || '',
      status: r.status,
      delCol: 'reviews',
      delId: r.id
    });
  }
  for (const s of state.subscribers || []) {
    rows.push({
      when: s.createdAtIso || '',
      kind: 'subscriber',
      kindLabel: 'SUBSCRIBER',
      badgeClass: '',
      actor: s.email || '',
      page: s.sourcePage || '/',
      title: `Subscribed to newsletter updates`,
      detail: '',
      delCol: 'subscribers',
      delId: s.id
    });
  }
  for (const a of state.activities || []) {
    if (['contact_lead', 'ai_chat_query', 'review_submit', 'newsletter_join'].includes(a.action)) continue;
    const cat = a.category || 'engagement';
    rows.push({
      when: a.createdAtIso || '',
      kind: cat === 'admin' ? 'admin' : cat === 'visit' ? 'visit' : 'engagement',
      kindLabel: String(a.action || cat).toUpperCase(),
      badgeClass: cat === 'admin' ? 'badge-primary' : '',
      actor: a.actor || 'visitor',
      page: a.page || '/',
      title: a.summary || a.action || 'Event',
      detail: a.details || '',
      delCol: 'activity_logs',
      delId: a.id
    });
  }
  return rows.sort((a, b) => String(b.when || '').localeCompare(String(a.when || '')));
}

function renderKpiStrip() {
  if (!els.kpiStrip) return;
  const pendingReviews = (state.catalog?.reviews || []).filter((r) => r.status === 'pending').length;
  const newLeads = (state.leads || []).filter((l) => !l.status || l.status === 'new').length;
  const ghReady = Boolean(state.ghProxyStatus?.connected || loadGithubConfig().token);
  els.kpiStrip.innerHTML = `
    <div class="admin-kpi-card"><strong>${state.leads.length}</strong><span>Contact Leads (${newLeads} new)</span></div>
    <div class="admin-kpi-card"><strong>${state.chatLogs.length}</strong><span>AI Chat Queries</span></div>
    <div class="admin-kpi-card"><strong>${pendingReviews}</strong><span>Pending Reviews</span></div>
    <div class="admin-kpi-card"><strong>${state.subscribers.length}</strong><span>Subscribers</span></div>
    <div class="admin-kpi-card"><strong>${state.activities.length}</strong><span>Tracked Activities</span></div>
    <div class="admin-kpi-card"><strong>${ghReady ? 'Ready' : 'Check'}</strong><span>GitHub (${escapeHtml(loadGithubConfig().repo)})</span></div>
  `;
}

async function loadGithubTreeData() {
  try {
    const cfg = loadGithubConfig();
    state.ghTree = await listGithubFiles(cfg, cfg.branch);
    if (state.tab === 'github') renderList();
  } catch (err) {
    notify(`Could not load GitHub repo tree: ${err.message}`, 'danger');
  }
}

async function openGithubFileInEditor(filePath) {
  try {
    const cfg = loadGithubConfig();
    const res = await readGithubFile(cfg, filePath, cfg.branch);
    state.ghEditor = {
      path: res.path,
      sha: res.sha || '',
      content: res.content || '',
      message: `chore(admin): update ${res.path}`,
      loaded: true,
      busy: false
    };
    if (state.tab === 'github') renderEditor();
    notify(`Loaded ${res.path} from GitHub!`);
  } catch (err) {
    const isNotFound = /not found|empty|404/i.test(String(err.message || ''));
    if (isNotFound && filePath === 'data/site-catalog.json') {
      const cat = stripCatalogMeta(state.catalog || await loadMergedCatalog({ forceRefresh: true }));
      state.ghEditor = {
        path: 'data/site-catalog.json',
        sha: '',
        content: JSON.stringify(cat, null, 2) + '\n',
        message: 'feat(admin): add live data/site-catalog.json',
        loaded: true,
        busy: false
      };
      if (state.tab === 'github') renderEditor();
      notify('Repo is empty — loaded current live site-catalog.json into editor ready to commit!', 'warning');
      return;
    }
    notify(`Could not read "${filePath}": ${err.message}`, 'danger');
  }
}

function buildFullSiteFilesBundle(rawCatalog) {
  const cleanCatalog = stripCatalogMeta(rawCatalog);
  const files = [
    { path: 'data/site-catalog.json', content: JSON.stringify(cleanCatalog, null, 2) + '\n' },
    { path: 'sitemap.xml', content: buildSitemapXml(cleanCatalog) },
    { path: 'llms.txt', content: buildLlmsTxt(cleanCatalog) },
    { path: 'llms-full.txt', content: buildLlmsFullTxt(cleanCatalog) },
    { path: 'site-index.json', content: buildSiteIndexJson(cleanCatalog) }
  ];
  for (const svc of cleanCatalog.services || []) {
    files.push({ path: `services/${svc.slug}/index.html`, content: buildServiceStaticHtml(svc, cleanCatalog) });
  }
  for (const item of cleanCatalog.explore_items || []) {
    files.push({ path: `explore/${item.type}/${item.slug}/index.html`, content: buildExploreStaticHtml(item, cleanCatalog) });
  }
  for (const loc of cleanCatalog.locations || []) {
    files.push({ path: `locations/${loc.slug}/index.html`, content: buildLocationStaticHtml(loc, cleanCatalog) });
  }
  return files;
}

async function syncOnlineToLocalDisk(silent = false) {
  try {
    const cleanCatalog = stripCatalogMeta(await loadMergedCatalog({ forceRefresh: true }));
    const files = buildFullSiteFilesBundle(cleanCatalog);
    const res = await syncFilesToLocalDisk(files);
    if (!silent) {
      notify(`Synced ${res.writtenCount} local files (data/site-catalog.json + SEO + static pages) on disk!`);
    }
    logUserActivity({
      category: 'admin',
      action: 'local_disk_sync',
      summary: `Synced ${res.writtenCount} files from Online Firestore to local disk`,
      page: '/admin/'
    });
    return res;
  } catch (err) {
    if (!silent) notify(`Local sync error: ${err.message}`, 'danger');
    return null;
  }
}

async function loadFirebaseGithubCredentials() {
  if (!(state.user || state.localTestBypass)) return null;
  try {
    const saved = await loadAdminGithubConfig();
    state.ghFirebaseLoaded = true;
    if (saved && (saved.owner || saved.repo || saved.token)) {
      state.ghFirebaseHasToken = Boolean(saved.token);
      const merged = saveGithubConfig(
        {
          owner: saved.owner || els.ghOwner?.value || 'avenai07',
          repo: saved.repo || els.ghRepo?.value || 'aven-ai',
          branch: saved.branch || els.ghBranch?.value || 'main',
          token: saved.token || ''
        },
        true
      );
      if (els.ghOwner) els.ghOwner.value = merged.owner;
      if (els.ghRepo) els.ghRepo.value = merged.repo;
      if (els.ghBranch) els.ghBranch.value = merged.branch;
      if (els.ghToken && merged.token) els.ghToken.value = merged.token;
      return merged;
    }
  } catch {
    // ignore permission error when signed out
  }
  return null;
}

async function reloadData(triggerAutoSync = false) {
  clearCatalogCache();
  await loadFirebaseGithubCredentials();
  state.catalog = await loadMergedCatalog({ forceRefresh: true, includeDrafts: true, includePendingReviews: true });
  const [leadsRes, chatRes, subRes, actRes] = await Promise.allSettled([
    loadLeads(),
    loadChatLogs(),
    loadSubscribers(),
    loadActivityLogs()
  ]);
  state.leads = leadsRes.status === 'fulfilled' ? leadsRes.value : [];
  state.chatLogs = chatRes.status === 'fulfilled' ? chatRes.value : [];
  state.subscribers = subRes.status === 'fulfilled' ? subRes.value : [];
  state.activities = actRes.status === 'fulfilled' ? actRes.value : [];

  if (triggerAutoSync === true) {
    if (state.autoSyncLocal) {
      await syncOnlineToLocalDisk(true);
    }
    if (state.autoSyncGh) {
      await syncCatalogJsonToGithub(els.ghStatus, true).catch(() => {});
    }
  }

  renderKpiStrip();
  renderEditor();
  renderList();
}

function updateAuthUi() {
  const unlocked = Boolean(state.user) || state.localTestBypass;
  els.workspace.style.display = unlocked ? 'block' : 'none';
  if (state.user) {
    els.authBanner.innerHTML = `<div class="alert alert-success">Signed in as <strong>${escapeHtml(state.user.email)}</strong></div>`;
    els.authForm.style.display = 'none';
    els.bypassBtn.style.display = 'none';
    els.signOutBtn.style.display = 'inline-flex';
  } else if (state.localTestBypass) {
    els.authBanner.innerHTML = `<div class="alert alert-warning"><strong>Open-Rules Testing Mode Active</strong> — Using temporary Firestore testing rules. Sign in via Firebase Auth and deploy <code>firestore.production.rules</code> before public launch.</div>`;
    els.authForm.style.display = 'none';
    els.bypassBtn.style.display = 'none';
    els.signOutBtn.style.display = 'inline-flex';
  } else {
    els.authBanner.innerHTML = `<div class="alert">Sign in with Firebase Admin credentials, or enter Open-Rules Testing Mode while configuring locally.</div>`;
    els.authForm.style.display = 'flex';
    els.bypassBtn.style.display = 'inline-flex';
    els.signOutBtn.style.display = 'none';
  }
}

async function syncCatalogJsonToGithub(statusTargetEl = els.ghStatus, silent = false) {
  const c = loadGithubConfig();
  if (!c.owner || !c.repo) throw new Error('GitHub Owner and Repository required.');
  if (statusTargetEl) statusTargetEl.textContent = 'Syncing live Firestore catalog to data/site-catalog.json on GitHub...';
  const cleanCatalog = stripCatalogMeta(await loadMergedCatalog({ forceRefresh: true }));
  await commitFileToGithub(
    c,
    'data/site-catalog.json',
    JSON.stringify(cleanCatalog, null, 2) + '\n',
    'chore(admin-cms): sync live data/site-catalog.json'
  );
  await syncFilesToLocalDisk(buildFullSiteFilesBundle(cleanCatalog)).catch(() => {});
  logUserActivity({
    category: 'admin',
    action: 'github_catalog_sync',
    summary: `Synced data/site-catalog.json to ${c.owner}/${c.repo} & local disk`,
    page: '/admin/'
  });
  if (statusTargetEl) {
    statusTargetEl.innerHTML = `<span class="badge badge-success">Committed data/site-catalog.json to ${escapeHtml(c.owner)}/${escapeHtml(c.repo)}@${escapeHtml(c.branch)}!</span>`;
  }
  if (!silent) notify(`Synced data/site-catalog.json to GitHub (${c.owner}/${c.repo}) & local disk!`);
}

async function pullLatestFromGithubToOnlineAndLocal(statusTargetEl = els.ghStatus) {
  const c = loadGithubConfig();
  if (!c.owner || !c.repo) throw new Error('GitHub Owner and Repository required.');
  if (statusTargetEl) statusTargetEl.textContent = `Fetching data/site-catalog.json from ${c.owner}/${c.repo}@${c.branch}...`;
  try {
    const fileRes = await readGithubFile(c, 'data/site-catalog.json', c.branch);
    const pulledCatalog = JSON.parse(fileRes.content || '{}');
    if (!pulledCatalog || !Array.isArray(pulledCatalog.services)) {
      throw new Error('GitHub data/site-catalog.json does not contain a valid services array.');
    }
    if (statusTargetEl) statusTargetEl.textContent = 'Mirroring GitHub catalog into Cloud Firestore & writing local files...';
    const docCount = await syncCatalogToFirestore(pulledCatalog, { purgeMissing: true });
    let localMsg = '';
    try {
      const localRes = await syncFilesToLocalDisk(buildFullSiteFilesBundle(pulledCatalog));
      localMsg = ` + ${localRes.writtenCount} local files`;
    } catch {
      localMsg = ' (remote browser only — no local disk proxy)';
    }
    logUserActivity({
      category: 'admin',
      action: 'github_pull_sync',
      summary: `Pulled latest data/site-catalog.json from ${c.owner}/${c.repo} -> Firestore (${docCount} docs)${localMsg}`,
      page: '/admin/'
    });
    if (statusTargetEl) {
      statusTargetEl.innerHTML = `<span class="badge badge-success">Pulled from GitHub → Synced ${docCount} Firestore docs${escapeHtml(localMsg)}!</span>`;
    }
    notify(`Pulled latest catalog from GitHub → ${docCount} Firestore docs${localMsg}!`);
    await reloadData(false);
  } catch (err) {
    if (statusTargetEl) {
      statusTargetEl.innerHTML = `<span class="badge" style="color:var(--danger);">GitHub pull failed: ${escapeHtml(err.message)}</span>`;
    }
    notify(`GitHub pull failed: ${err.message}`, 'danger');
  }
}

function initGithubUi() {
  const cfg = loadGithubConfig();
  if (els.ghOwner) els.ghOwner.value = cfg.owner || 'avenai07';
  if (els.ghRepo) els.ghRepo.value = cfg.repo || 'aven-ai';
  if (els.ghBranch) els.ghBranch.value = cfg.branch || 'main';
  if (els.ghToken) els.ghToken.value = cfg.token || '';
  if (els.autoLocalChk) els.autoLocalChk.checked = state.autoSyncLocal;
  if (els.autoGhChk) els.autoGhChk.checked = state.autoSyncGh;

  const readFormCfg = () =>
    saveGithubConfig(
      {
        owner: els.ghOwner.value,
        repo: els.ghRepo.value,
        branch: els.ghBranch.value,
        token: els.ghToken.value
      },
      true
    );

  const refreshConnectionBadge = async (force = true) => {
    const activeCfg = loadGithubConfig();
    const st = await getGithubProxyStatus(activeCfg, force);
    state.ghProxyStatus = st;
    if (!els.ghStatus) return;
    if (state.ghFirebaseHasToken) {
      els.ghStatus.innerHTML = `<span class="badge badge-success">GitHub Key Loaded from Firebase (admin_secrets/github) → ${escapeHtml(activeCfg.owner)}/${escapeHtml(activeCfg.repo)}@${escapeHtml(activeCfg.branch)}</span>`;
    } else if (st.connected && st.hasServerToken && !activeCfg.token) {
      els.ghStatus.innerHTML = `<span class="badge badge-success">Auto-connected via local server (github_tokens.txt) → ${escapeHtml(st.fullName || `${activeCfg.owner}/${activeCfg.repo}`)} (${escapeHtml(st.defaultBranch || activeCfg.branch)})</span>`;
    } else if (activeCfg.token) {
      els.ghStatus.innerHTML = `<span class="badge badge-primary">Browser PAT set (${escapeHtml(activeCfg.owner)}/${escapeHtml(activeCfg.repo)}) — click Save GitHub Key to Firebase to persist across devices</span>`;
    } else if (st.hasServerToken && st.error) {
      els.ghStatus.innerHTML = `<span class="badge" style="color:var(--danger);">GitHub proxy check: ${escapeHtml(st.error)}</span>`;
    }
    renderKpiStrip();
  };
  refreshConnectionBadge(true);

  els.autoLocalChk?.addEventListener('change', () => {
    state.autoSyncLocal = Boolean(els.autoLocalChk.checked);
    localStorage.setItem('aven_auto_sync_local', String(state.autoSyncLocal));
  });
  els.autoGhChk?.addEventListener('change', () => {
    state.autoSyncGh = Boolean(els.autoGhChk.checked);
    localStorage.setItem('aven_auto_sync_gh', String(state.autoSyncGh));
  });

  els.ghToggleTokenBtn?.addEventListener('click', () => {
    if (!els.ghToken) return;
    const isPwd = els.ghToken.type === 'password';
    els.ghToken.type = isPwd ? 'text' : 'password';
    els.ghToggleTokenBtn.textContent = isPwd ? 'Hide' : 'Show';
  });

  els.ghSaveFbBtn?.addEventListener('click', async () => {
    const c = readFormCfg();
    if (!c.owner || !c.repo || !c.token) {
      notify('Enter GitHub Owner, Repo, and Personal Access Token first to save into Firebase.', 'warning');
      return;
    }
    try {
      els.ghSaveFbBtn.disabled = true;
      await saveAdminGithubConfig(c);
      state.ghFirebaseHasToken = true;
    } catch (fbErr) {
      state.ghFirebaseHasToken = false;
      const msg = String(fbErr?.message || fbErr || '');
      const permHint = /permission|insufficient|403/i.test(msg)
        ? 'Sign in via Firebase Auth and publish the updated firebase/firestore.production.rules (which adds admin_secrets/github) in Firebase Console → Firestore → Rules. Saved locally in this browser meanwhile.'
        : msg;
      if (els.ghStatus) {
        els.ghStatus.innerHTML = `<span class="badge" style="color:var(--danger);">Firebase save blocked: ${escapeHtml(permHint)}</span>`;
      }
      notify(`Could not save key to Firebase: ${permHint}`, 'warning');
      els.ghSaveFbBtn.disabled = false;
      return;
    }
    try {
      const info = await testGithubConnection(c);
      if (els.ghStatus) {
        els.ghStatus.innerHTML = `<span class="badge badge-success">Saved to Firebase (admin_secrets/github) &amp; verified: ${escapeHtml(info.fullName)}!</span>`;
      }
      notify(`Saved GitHub config & PAT to Firebase (${info.fullName})!`);
      renderKpiStrip();
      if (state.tab === 'github') renderEditor();
    } catch (err) {
      if (els.ghStatus) {
        els.ghStatus.innerHTML = `<span class="badge badge-primary">Saved to Firebase, GitHub connection check failed: ${escapeHtml(err.message)}</span>`;
      }
      notify(`Saved to Firebase, GitHub test failed: ${err.message}`, 'warning');
    } finally {
      els.ghSaveFbBtn.disabled = false;
    }
  });

  els.ghClearFbBtn?.addEventListener('click', async () => {
    if (!confirm('Clear the saved GitHub PAT from Firebase (admin_secrets/github) and browser storage?')) return;
    await clearAdminGithubConfig();
    state.ghFirebaseHasToken = false;
    if (els.ghToken) els.ghToken.value = '';
    saveGithubConfig({ owner: els.ghOwner?.value || 'avenai07', repo: els.ghRepo?.value || 'aven-ai', branch: els.ghBranch?.value || 'main', token: '' }, true);
    await refreshConnectionBadge(true);
    notify('Cleared saved GitHub key from Firebase.');
    if (state.tab === 'github') renderEditor();
  });

  els.ghTestBtn?.addEventListener('click', async () => {
    try {
      const c = readFormCfg();
      els.ghStatus.textContent = 'Testing GitHub API connection...';
      const info = await testGithubConnection(c);
      els.ghStatus.innerHTML = `<span class="badge badge-success">Connected to ${escapeHtml(info.fullName)} (${escapeHtml(info.defaultBranch)}) ${info.viaServerToken ? '• via github_tokens.txt' : state.ghFirebaseHasToken ? '• via Firebase key' : ''}</span>`;
    } catch (err) {
      els.ghStatus.innerHTML = `<span class="badge" style="color:var(--danger);">${escapeHtml(err.message)}</span>`;
    }
  });

  const handleSyncJson = async () => {
    readFormCfg();
    try {
      await syncCatalogJsonToGithub(els.ghStatus);
    } catch (err) {
      if (els.ghStatus) els.ghStatus.innerHTML = `<span class="badge" style="color:var(--danger);">GitHub JSON sync failed: ${escapeHtml(err.message)}</span>`;
      notify(err.message, 'danger');
    }
  };
  els.ghSyncJsonBtn?.addEventListener('click', handleSyncJson);
  els.syncGhBtn?.addEventListener('click', handleSyncJson);
  els.syncLocalBtn?.addEventListener('click', () => syncOnlineToLocalDisk(false));
  els.pullGhBtn?.addEventListener('click', () => {
    readFormCfg();
    pullLatestFromGithubToOnlineAndLocal(els.ghStatus);
  });
  els.ghPullBtn?.addEventListener('click', () => {
    readFormCfg();
    pullLatestFromGithubToOnlineAndLocal(els.ghStatus);
  });

  els.ghPublishBtn?.addEventListener('click', async () => {
    try {
      const c = readFormCfg();
      if (!c.owner || !c.repo) throw new Error('Fill GitHub Owner and Repo first.');
      els.ghPublishBtn.disabled = true;
      els.ghStatus.textContent = 'Building live catalog + SEO/LLMO files & pushing to GitHub + Local disk...';

      const cleanCatalog = stripCatalogMeta(await loadMergedCatalog({ forceRefresh: true }));
      const files = buildFullSiteFilesBundle(cleanCatalog);
      await syncFilesToLocalDisk(files).catch(() => {});

      let pushed = 0;
      for (const file of files) {
        els.ghStatus.textContent = `Committing (${pushed + 1}/${files.length}): ${file.path}...`;
        await commitFileToGithub(c, file.path, file.content, `chore(admin-cms): sync ${file.path}`);
        pushed += 1;
      }
      logUserActivity({
        category: 'admin',
        action: 'github_full_publish',
        summary: `Published ${pushed} live catalog, SEO & static HTML files to GitHub + local disk`,
        page: '/admin/'
      });
      els.ghStatus.innerHTML = `<span class="badge badge-success">Successfully committed ${pushed} files to ${escapeHtml(c.owner)}/${escapeHtml(c.repo)}@${escapeHtml(c.branch)} &amp; synced local disk!</span>`;
      notify(`Committed ${pushed} updated files directly to GitHub & local disk!`);
    } catch (err) {
      els.ghStatus.innerHTML = `<span class="badge" style="color:var(--danger);">GitHub publish failed: ${escapeHtml(err.message)}</span>`;
      notify(err.message, 'danger');
    } finally {
      els.ghPublishBtn.disabled = false;
    }
  });
}

function triggerDownload(filename, content, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function initEvents() {
  els.tabs?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    state.tab = btn.getAttribute('data-tab');
    state.editingId = null;
    els.tabs.querySelectorAll('.filter-pill').forEach((p) => {
      p.classList.toggle('active', p === btn);
      p.classList.toggle('is-active', p === btn);
    });
    renderEditor();
    renderList();
    if (state.tab === 'github' && !state.ghTree.length) {
      loadGithubTreeData();
    }
  });

  els.listContainer?.addEventListener('click', async (e) => {
    const ghOpenBtn = e.target.closest('[data-gh-open]');
    if (ghOpenBtn) {
      openGithubFileInEditor(ghOpenBtn.getAttribute('data-gh-open'));
      return;
    }
    const editBtn = e.target.closest('[data-edit-id]');
    if (editBtn) {
      state.editingId = editBtn.getAttribute('data-edit-id');
      renderEditor();
      els.editorContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const approveBtn = e.target.closest('[data-approve-review]');
    if (approveBtn) {
      const id = approveBtn.getAttribute('data-approve-review');
      await upsertCmsDoc('reviews', id, { status: 'published' });
      notify('Review approved and published!');
      await reloadData(true);
      return;
    }

    const leadBtn = e.target.closest('[data-lead-status]');
    if (leadBtn) {
      const id = leadBtn.getAttribute('data-id');
      await upsertCmsDoc('leads', id, { status: leadBtn.getAttribute('data-lead-status') });
      notify('Lead status updated.');
      await reloadData(false);
      return;
    }

    const delBtn = e.target.closest('[data-del-col]');
    if (delBtn) {
      const col = delBtn.getAttribute('data-del-col');
      const id = delBtn.getAttribute('data-id');
      const isCatalog = delBtn.getAttribute('data-source') === 'catalog';
      if (!confirm(`Remove "${id}" from ${col}?`)) return;
      await removeCmsDoc(col, id, isCatalog);
      notify(`Removed ${id}.`);
      const isPublicContent = ['services', 'explore_items', 'locations', 'faqs', 'reviews', 'pricing_tiers'].includes(col);
      await reloadData(isPublicContent);
    }
  });

  els.seedBtn?.addEventListener('click', async () => {
    els.seedBtn.disabled = true;
    try {
      const count = await seedFirestoreFromDefaults();
      notify(`Seeded ${count} starter documents into Firestore!`);
      await reloadData(true);
    } catch (err) {
      notify(`Seed failed: ${err.message}`, 'danger');
    } finally {
      els.seedBtn.disabled = false;
    }
  });

  els.refreshBtn?.addEventListener('click', () => reloadData(false));

  async function runFirebaseCheck() {
    if (els.fbStatus) els.fbStatus.innerHTML = 'Checking live Firestore connection...';
    const res = await checkFirebaseConnection();
    if (!els.fbStatus) return;
    if (res.restOk) {
      els.fbStatus.innerHTML = `<span class="badge badge-success">Connected: ${escapeHtml(res.projectId)} (${res.serviceDocCount} services in Firestore • ${res.sdkOk ? 'SDK + REST ready' : 'REST API ready'})</span>`;
    } else {
      els.fbStatus.innerHTML = `<span class="badge" style="color:var(--danger);">Firestore check failed: ${escapeHtml(res.error || 'offline')}</span>`;
    }
  }
  els.testFbBtn?.addEventListener('click', runFirebaseCheck);

  els.downloadPackBtn?.addEventListener('click', async () => {
    const cat = stripCatalogMeta(await loadMergedCatalog({ forceRefresh: true }));
    triggerDownload('site-catalog.json', JSON.stringify(cat, null, 2), 'application/json');
    triggerDownload('sitemap.xml', buildSitemapXml(cat), 'application/xml');
    triggerDownload('llms.txt', buildLlmsTxt(cat), 'text/markdown');
    notify('Downloaded updated site-catalog.json, sitemap.xml, and llms.txt!');
  });

  els.authForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailEl = document.getElementById('admin-email');
    const passEl = document.getElementById('admin-password');
    const submitBtn = els.authForm.querySelector('button[type="submit"]');
    const email = (emailEl?.value || '').trim();
    const password = passEl?.value || '';
    if (!email || !password) {
      notify('Enter both admin email and password.', 'warning');
      return;
    }
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';
    }
    try {
      const cred = await signInAdmin(email, password);
      state.localTestBypass = false;
      localStorage.removeItem('aven_admin_test_mode');
      state.user = cred?.user || { email };
      clearCatalogCache();
      updateAuthUi();
      notify(`Signed in as ${state.user.email || email}!`);
      if (!state.reloadBusy) {
        state.reloadBusy = true;
        try {
          await reloadData(false);
        } finally {
          state.reloadBusy = false;
        }
      }
    } catch (err) {
      notify(`Sign-in failed: ${err.message}`, 'danger');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign in (Firebase Auth)';
      }
    }
  });

  els.bypassBtn?.addEventListener('click', async () => {
    state.localTestBypass = true;
    localStorage.setItem('aven_admin_test_mode', 'true');
    updateAuthUi();
    await reloadData(false);
  });

  els.signOutBtn?.addEventListener('click', async () => {
    state.localTestBypass = false;
    localStorage.removeItem('aven_admin_test_mode');
    state.user = null;
    await signOutAdmin().catch(() => {});
    clearCatalogCache();
    updateAuthUi();
    notify('Signed out of Admin Studio.');
  });
}

updateAuthUi();
if (state.localTestBypass) {
  reloadData(false);
}

watchAdminAuth(async (user) => {
  state.user = user;
  updateAuthUi();
  if (user && !state.reloadBusy) {
    state.reloadBusy = true;
    try {
      await reloadData(false);
    } finally {
      state.reloadBusy = false;
    }
  }
});

checkFirebaseConnection().then((res) => {
  if (!els.fbStatus) return;
  if (res.restOk) {
    els.fbStatus.innerHTML = `<span class="badge badge-success">Connected: ${escapeHtml(res.projectId)} (${res.serviceDocCount} services in Firestore • ${res.sdkOk ? 'SDK + REST ready' : 'REST API ready'})</span>`;
  }
});

initGithubUi();
initEvents();
