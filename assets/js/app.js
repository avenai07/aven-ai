// Shared Aven Theme Shell, Search Modal, Forms & Estimator for Aven AI
import { escapeHtml, loadDefaultCatalog, siteUrl, siteRoutePath } from './site-data-default.js';
import {
  loadMergedCatalog,
  submitLead,
  submitReview,
  subscribeNewsletter,
  initFirebaseAnalytics,
  logUserActivity
} from './firebase-client.js';
import { hydratePage } from './cms-hydrator.js';
import { initChatbotWidget } from './chatbot.js';

const ARROW_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>`;
const SEARCH_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`;
const CHEVRON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;

const HEADER_MARKUP = `
  <div class="container">
    <div class="header-bar glass glass--dark">
      <a class="wordmark" href="/" aria-label="Aven AI Home">Aven AI</a>
      <nav class="primary-nav" aria-label="Main">
        <div class="aven-nav-item">
          <a href="/services/">Services</a>
          <button type="button" class="aven-caret-btn" aria-label="Show Services menu" aria-expanded="false">${CHEVRON_SVG}</button>
          <div class="aven-nav-drop">
            <a href="/services/">All Digital Services <small>Filter by service or industry</small></a>
            <a href="/services/ai-automation/">AI Assistants &amp; Automation <small>Nemotron 550B, RAG &amp; workflows</small></a>
            <a href="/services/web-app-engineering/">Websites &amp; Software <small>Custom web portals &amp; eSewa/Stripe</small></a>
            <a href="/services/cloud-devops/">Cloud &amp; DevOps <small>Hosting, CI/CD &amp; cost optimization</small></a>
            <a href="/services/digital-marketing-seo-geo/">SEO, AEO, GEO &amp; LLMO <small>Google, local &amp; AI search growth</small></a>
            <a href="/services/cybersecurity-compliance/">Security &amp; Compliance <small>App reviews &amp; data safety</small></a>
          </div>
        </div>
        <div class="aven-nav-item">
          <a href="/explore/">Explore</a>
          <button type="button" class="aven-caret-btn" aria-label="Show Explore menu" aria-expanded="false">${CHEVRON_SVG}</button>
          <div class="aven-nav-drop">
            <a href="/explore/">Explore Hub <small>All stories, guides &amp; case studies</small></a>
            <a href="/explore/news/">News <small>Company updates &amp; launches</small></a>
            <a href="/explore/content/">Content &amp; Guides <small>Plain-English playbooks</small></a>
            <a href="/explore/research/">Research <small>Benchmarks &amp; studies</small></a>
            <a href="/explore/projects/">Projects <small>Client case studies &amp; impact</small></a>
            <a href="/explore/experiments/">Experiments <small>Live prototypes &amp; labs</small></a>
          </div>
        </div>
        <a href="/pricing/">Pricing</a>
        <a href="/locations/">Locations</a>
        <a href="/testimonials/">Reviews</a>
        <a href="/about/">About</a>
      </nav>
      <div class="aven-header-right">
        <button type="button" class="aven-icon-btn" id="open-search-btn" aria-label="Search site (Ctrl+K)" title="Search (Ctrl+K)">${SEARCH_SVG}</button>
        <a class="button button--primary header-cta" href="/contact/">Start a project ${ARROW_SVG}</a>
        <button class="menu-toggle" type="button" aria-label="Menu" aria-expanded="false" aria-controls="mobile-menu" data-menu-toggle>
          <span class="menu-toggle__lines"><i></i><i></i></span>
        </button>
      </div>
    </div>
  </div>
`;

const MOBILE_MENU_MARKUP = `
  <div class="mobile-menu-top">
    <a class="wordmark" href="/">Aven AI</a>
    <button class="menu-toggle" type="button" aria-label="Close menu" data-menu-close style="display:grid">
      <span class="menu-toggle__lines"><i style="top:4.25px;transform:rotate(45deg)"></i><i style="top:4.25px;transform:rotate(-45deg)"></i></span>
    </button>
  </div>
  <nav aria-label="Mobile">
    <a href="/services/">Services</a>
    <a href="/explore/">Explore</a>
    <a href="/pricing/">Pricing</a>
    <a href="/locations/">Locations (Nepal)</a>
    <a href="/testimonials/">Reviews</a>
    <a href="/faq/">FAQ</a>
    <a href="/about/">About</a>
    <a href="/admin/">Admin Studio</a>
  </nav>
  <a class="button button--primary" href="/contact/">Start a project ${ARROW_SVG}</a>
`;

const FOOTER_MARKUP = `
  <div class="container">
    <div class="footer-main">
      <div class="footer-brand">
        <a class="wordmark" href="/">Aven AI</a>
        <p>Websites, custom apps, cloud setup, search visibility, and practical AI systems—based in Kathmandu, delivering all over Nepal and remote worldwide.</p>
        <form id="footer-newsletter-form" class="input-group mt-4" style="max-width:380px;">
          <label for="newsletter-email" class="sr-only">Email for updates</label>
          <input id="newsletter-email" type="email" placeholder="Work email for updates" required>
          <button class="button button--accent" type="submit">Join</button>
        </form>
        <p id="newsletter-status" class="small mt-1"></p>
      </div>
      <nav class="footer-links" aria-label="Services">
        <p class="eyebrow">Services</p>
        <a href="/services/">All Services</a>
        <a href="/services/ai-automation/">AI Assistants</a>
        <a href="/services/web-app-engineering/">Web &amp; Software</a>
        <a href="/services/mobile-app-development/">Mobile Apps</a>
        <a href="/services/cloud-devops/">Cloud &amp; DevOps</a>
        <a href="/services/digital-marketing-seo-geo/">SEO, AEO &amp; GEO</a>
      </nav>
      <nav class="footer-links" aria-label="Explore">
        <p class="eyebrow">Explore</p>
        <a href="/explore/">Explore Hub</a>
        <a href="/explore/news/">News</a>
        <a href="/explore/content/">Content &amp; Guides</a>
        <a href="/explore/research/">Research</a>
        <a href="/explore/projects/">Projects</a>
        <a href="/explore/experiments/">Experiments</a>
      </nav>
      <nav class="footer-links" aria-label="Company and Nepal">
        <p class="eyebrow">Nepal &amp; Info</p>
        <a href="/locations/kathmandu-valley/">Kathmandu Hub</a>
        <a href="/locations/">All Nepal Areas</a>
        <a href="/pricing/">Pricing</a>
        <a href="/testimonials/">Reviews</a>
        <a href="/faq/">FAQ</a>
        <a href="/about/">About</a>
        <a href="/contact/">Contact</a>
        <a href="/admin/">Admin Studio</a>
      </nav>
    </div>
    <div class="footer-bottom">
      <p>© 2026 Aven AI. Kathmandu, Nepal — Delivering Nationwide &amp; Remote.</p>
      <p class="footer-legal">
        <a href="/privacy-policy/">Privacy Policy</a>
        <a href="/terms/">Terms</a>
        <a href="/llms.txt">llms.txt</a>
        <a href="/sitemap.xml">Sitemap</a>
      </p>
    </div>
  </div>
`;

function injectSharedChrome() {
  const headerEl = document.querySelector('[data-shared-header]');
  if (headerEl) headerEl.innerHTML = HEADER_MARKUP;

  // Mount mobile menu directly on <body> so site-header z-index/autohide transforms never clip fixed overlay
  document.getElementById('mobile-menu')?.remove();
  const mobileDrawer = document.createElement('div');
  mobileDrawer.className = 'mobile-menu';
  mobileDrawer.id = 'mobile-menu';
  mobileDrawer.setAttribute('role', 'dialog');
  mobileDrawer.setAttribute('aria-modal', 'true');
  mobileDrawer.setAttribute('aria-label', 'Menu');
  mobileDrawer.innerHTML = MOBILE_MENU_MARKUP;
  document.body.appendChild(mobileDrawer);

  const footerEl = document.querySelector('[data-shared-footer]');
  if (footerEl) footerEl.innerHTML = FOOTER_MARKUP;

  const rewriteLinks = (root) => {
    root?.querySelectorAll('a[href^="/"]').forEach((a) => {
      a.setAttribute('href', siteUrl(a.getAttribute('href')));
    });
  };
  rewriteLinks(headerEl);
  rewriteLinks(mobileDrawer);
  rewriteLinks(footerEl);

  const current = siteRoutePath(window.location.pathname);
  document.querySelectorAll('.primary-nav > a, .primary-nav .aven-nav-item > a, .mobile-menu nav a').forEach((a) => {
    const route = siteRoutePath(a.getAttribute('href'));
    if (route === '/' ? current === '/' : current.startsWith(route)) {
      a.setAttribute('aria-current', 'page');
    }
  });

  // Laptop click/keyboard toggle for Services & Explore dropdowns alongside hover
  const navItems = Array.from(document.querySelectorAll('.aven-nav-item'));
  const closeAllDrops = (except = null) => {
    navItems.forEach((item) => {
      if (item === except) return;
      item.classList.remove('is-open');
      item.querySelector('.aven-caret-btn')?.setAttribute('aria-expanded', 'false');
    });
  };
  navItems.forEach((item) => {
    const btn = item.querySelector('.aven-caret-btn');
    if (!btn) return;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const willOpen = !item.classList.contains('is-open');
      closeAllDrops(item);
      item.classList.toggle('is-open', willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
    });
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.aven-nav-item')) closeAllDrops();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllDrops();
  });

  // Ensure Aven menu(), header(), reveal() bind immediately to injected chrome
  window.Aven?.refresh?.();

  // Direct mobile-menu fallback if aven.js executes later or missed binding
  const menuBtn = document.querySelector('[data-menu-toggle]');
  const mobilePanel = document.getElementById('mobile-menu');
  if (menuBtn && mobilePanel && !menuBtn.dataset.avenMenuBound) {
    menuBtn.dataset.avenMenuBound = '1';
    const setOpen = (open) => {
      if (open) headerEl?.classList.remove('is-hidden');
      menuBtn.setAttribute('aria-expanded', String(open));
      mobilePanel.classList.toggle('is-open', open);
      mobilePanel.inert = !open;
      document.body.classList.toggle('menu-open', open);
      document.body.style.overflow = open ? 'hidden' : '';
    };
    mobilePanel.inert = true;
    menuBtn.addEventListener('click', () => setOpen(menuBtn.getAttribute('aria-expanded') !== 'true'));
    mobilePanel.querySelectorAll('[data-menu-close], a[href]').forEach((el) => el.addEventListener('click', () => setOpen(false)));
  }
}

function initGlobalSearch(initialCatalog = {}) {
  const openBtn = document.getElementById('open-search-btn');
  const modal = document.createElement('div');
  modal.className = 'aven-modal-backdrop';
  modal.innerHTML = `
    <div class="aven-modal-panel" role="dialog" aria-label="Search Aven AI">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <input id="global-search-input" class="input" type="search" placeholder="Search services, Kathmandu, pricing, research..." autocomplete="off" style="flex:1;min-width:0;">
        <button type="button" class="button button--secondary button--sm" id="close-search-btn" aria-label="Close search">Close</button>
      </div>
      <div class="aven-search-results" id="global-search-results"></div>
    </div>
  `;
  document.body.appendChild(modal);

  const input = modal.querySelector('#global-search-input');
  const results = modal.querySelector('#global-search-results');

  let searchable = [];
  const setCatalog = (catalog = {}) => {
    searchable = [
      ...(catalog.services || []).map((s) => ({ title: s.title, url: siteUrl(`/services/${s.slug}/`), type: 'Service', desc: s.tagline })),
      ...(catalog.explore_items || []).map((e) => ({ title: e.title, url: siteUrl(`/explore/detail.html?type=${encodeURIComponent(e.type)}&slug=${encodeURIComponent(e.slug)}`), type: e.type.toUpperCase(), desc: e.excerpt })),
      ...(catalog.locations || []).map((l) => ({ title: l.name, url: siteUrl(`/locations/${l.slug}/`), type: 'Location', desc: l.summary })),
      ...(catalog.faqs || []).map((f) => ({ title: f.question, url: siteUrl('/faq/'), type: 'FAQ', desc: f.answer }))
    ];
    if (modal.classList.contains('open')) renderResults(input.value);
  };
  setCatalog(initialCatalog);

  function renderResults(q) {
    const term = q.trim().toLowerCase();
    const hits = (term ? searchable.filter((x) => `${x.title} ${x.desc} ${x.type}`.toLowerCase().includes(term)) : searchable).slice(0, 8);
    results.innerHTML = hits.length
      ? hits.map((h) => `<a class="aven-search-hit" href="${escapeHtml(h.url)}"><small>${escapeHtml(h.type)}</small><strong>${escapeHtml(h.title)}</strong><span>${escapeHtml(h.desc || '').slice(0, 110)}</span></a>`).join('')
      : '<p class="muted">No matches found. Try asking our Ask Aven AI assistant.</p>';
  }

  function openModal() {
    modal.classList.add('open');
    renderResults(input.value);
    input.focus();
  }

  if (openBtn) openBtn.addEventListener('click', openModal);
  modal.querySelector('#close-search-btn').addEventListener('click', () => modal.classList.remove('open'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });
  let searchTimer = null;
  input.addEventListener('input', () => {
    renderResults(input.value);
    clearTimeout(searchTimer);
    const term = input.value.trim();
    if (term.length >= 2) {
      searchTimer = setTimeout(() => {
        logUserActivity({
          category: 'engagement',
          action: 'site_search',
          summary: `Visitor searched: "${term}"`,
          page: siteRoutePath()
        });
      }, 900);
    }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openModal();
    } else if (e.key === 'Escape') {
      modal.classList.remove('open');
    }
  });
  return setCatalog;
}

function initFormsAndEstimator(catalog) {
  const nlForm = document.getElementById('footer-newsletter-form');
  if (nlForm) {
    nlForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('newsletter-email').value;
      const status = document.getElementById('newsletter-status');
      try {
        await subscribeNewsletter(email);
        status.textContent = 'Subscribed! Thank you.';
        nlForm.reset();
        window.Aven?.toast('Subscribed to Aven AI updates!', 'success');
      } catch (err) {
        status.textContent = `Could not subscribe: ${err.message}`;
      }
    });
  }

  const contactForm = document.getElementById('contact-inquiry-form');
  if (contactForm) {
    const params = new URLSearchParams(window.location.search);
    if (params.get('budget') && document.getElementById('lead-budget')) {
      document.getElementById('lead-budget').value = params.get('budget');
    }
    if (params.get('location') && document.getElementById('lead-message')) {
      document.getElementById('lead-message').value = `Area / City: ${params.get('location')}\n`;
    }
    if (params.get('topic') && document.getElementById('lead-message')) {
      document.getElementById('lead-message').value = `Interested in: ${params.get('topic')}\n`;
    }

    const svcSelect = document.getElementById('lead-service');
    if (svcSelect && svcSelect.options.length <= 2) {
      for (const s of catalog.services || []) {
        const opt = document.createElement('option');
        opt.value = s.title;
        opt.textContent = s.title;
        svcSelect.appendChild(opt);
      }
      if (params.get('service')) svcSelect.value = params.get('service');
    }

    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const statusBox = document.getElementById('contact-form-status');
      const btn = contactForm.querySelector('button[type="submit"]');
      btn.classList.add('is-loading');
      try {
        const id = await submitLead({
          name: document.getElementById('lead-name').value,
          email: document.getElementById('lead-email').value,
          company: document.getElementById('lead-company')?.value || '',
          sector: document.getElementById('lead-sector')?.value || '',
          service: document.getElementById('lead-service')?.value || '',
          budget: document.getElementById('lead-budget')?.value || '',
          timeline: document.getElementById('lead-timeline')?.value || '',
          message: document.getElementById('lead-message').value
        });
        statusBox.innerHTML = `<div class="alert alert--success" role="status"><p><strong>Proposal request sent.</strong> Reference: <code>${escapeHtml(id)}</code>. We reply within 4 business hours.</p></div>`;
        contactForm.reset();
        window.Aven?.toast('Inquiry submitted!', 'success');
      } catch (err) {
        statusBox.innerHTML = `<div class="alert alert--error" role="alert"><p>Submission error: ${escapeHtml(err.message)}</p></div>`;
      } finally {
        btn.classList.remove('is-loading');
      }
    });
  }

  const reviewForm = document.getElementById('submit-review-form');
  if (reviewForm) {
    reviewForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = document.getElementById('review-form-status');
      try {
        await submitReview({
          name: document.getElementById('rev-name').value,
          role: document.getElementById('rev-role').value,
          company: document.getElementById('rev-company').value,
          sector: document.getElementById('rev-sector').value,
          service: document.getElementById('rev-service').value,
          rating: document.getElementById('rev-rating').value,
          outcome: document.getElementById('rev-outcome').value,
          quote: document.getElementById('rev-quote').value
        });
        status.innerHTML = `<div class="alert alert--success" role="status"><p>Thank you! Your review has been saved and queued for approval in Admin Studio.</p></div>`;
        reviewForm.reset();
        window.Aven?.toast('Review submitted!', 'success');
      } catch (err) {
        status.innerHTML = `<div class="alert alert--error" role="alert"><p>Could not submit review: ${escapeHtml(err.message)}</p></div>`;
      }
    });
  }

  const estForm = document.getElementById('pricing-estimator-form');
  if (estForm) {
    const outEl = document.getElementById('estimator-output');
    const ctaEl = document.getElementById('estimator-cta');
    const calc = () => {
      const base = Number(document.getElementById('est-service').value || 2500);
      const mult = Number(document.getElementById('est-complexity').value || 1);
      const speed = Number(document.getElementById('est-speed').value || 1);
      const aiAddon = document.getElementById('est-ai-addon').checked ? 1400 : 0;
      const low = Math.round((base * mult * speed + aiAddon) / 100) * 100;
      const high = Math.round((low * 1.35) / 100) * 100;
      const serviceLabel = document.getElementById('est-service').selectedOptions[0]?.textContent || 'Digital Project';
      outEl.innerHTML = `$${low.toLocaleString()} – $${high.toLocaleString()} <small>/ estimated</small>`;
      if (ctaEl) {
        ctaEl.href = siteUrl(`/contact/?service=${encodeURIComponent(serviceLabel)}&budget=${encodeURIComponent(`$${low.toLocaleString()} - $${high.toLocaleString()}`)}`);
      }
    };
    let estTimer = null;
    const onUserCalc = () => {
      calc();
      clearTimeout(estTimer);
      estTimer = setTimeout(() => {
        const svcName = document.getElementById('est-service').selectedOptions[0]?.textContent || '';
        const estText = outEl.textContent.replace(/\s+/g, ' ').trim();
        logUserActivity({
          category: 'engagement',
          action: 'pricing_estimator',
          summary: `Estimated cost for ${svcName}: ${estText}`,
          page: '/pricing/'
        });
      }, 1000);
    };
    estForm.addEventListener('change', onUserCalc);
    estForm.addEventListener('input', onUserCalc);
    calc();
  }
}

function catalogSignature(cat = {}) {
  const strip = (arr = []) =>
    arr.map((item) => {
      const copy = { ...item };
      delete copy._source;
      return copy;
    });
  return JSON.stringify({
    site_config: cat.site_config || {},
    services: strip(cat.services),
    explore_items: strip(cat.explore_items),
    locations: strip(cat.locations),
    faqs: strip(cat.faqs),
    reviews: strip(cat.reviews),
    pricing_tiers: strip(cat.pricing_tiers)
  });
}

function boot() {
  injectSharedChrome();
  initFirebaseAnalytics();
  const updateSearchCatalog = initGlobalSearch({});

  const routePath = siteRoutePath();
  if (!routePath.startsWith('/admin')) {
    const devClass = window.innerWidth <= 860 ? 'mobile' : 'laptop/desktop';
    logUserActivity({
      category: 'visit',
      action: 'page_view',
      summary: `Viewed ${routePath} (${devClass})`,
      page: routePath,
      details: document.referrer ? `From ${document.referrer}` : 'Direct visit'
    });
  }

  loadDefaultCatalog().then((baseCatalog) => {
    const baseSig = catalogSignature(baseCatalog);
    hydratePage(baseCatalog);
    updateSearchCatalog?.(baseCatalog);
    initFormsAndEstimator(baseCatalog);
    initChatbotWidget(baseCatalog);
    window.Aven?.refresh?.();

    loadMergedCatalog().then((liveCatalog) => {
      if (catalogSignature(liveCatalog) !== baseSig) {
        hydratePage(liveCatalog);
        updateSearchCatalog?.(liveCatalog);
        window.Aven?.refresh?.();
      }
    });
  });
}

boot();
