// Aven Theme CMS Hydrator & Dynamic Detail Renderer
import { escapeHtml, safeImageUrl, siteUrl } from './site-data-default.js';

const ARROW_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>`;
const PLUS_ICON = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path class="plus-vertical" d="M12 5v14"/></svg>`;

const STATIC_SERVICE_SLUGS = new Set([
  'ai-automation',
  'web-app-engineering',
  'mobile-app-development',
  'cloud-devops',
  'data-analytics-bi',
  'ui-ux-product-design',
  'digital-marketing-seo-geo',
  'cybersecurity-compliance'
]);

const STATIC_EXPLORE_SLUGS = new Set([
  'aven-ai-platform-2026',
  'zero-cls-mobile-first-standard',
  'aeo-geo-llmo-playbook',
  'choosing-digital-architecture-by-sector',
  'enterprise-agent-reliability-2026',
  'llms-txt-citation-lift-study',
  'fintech-rag-automation',
  'healthcare-patient-triage-platform',
  'nemotron-process-mapper',
  'zero-build-cms-schema-lab'
]);

const STATIC_LOCATION_SLUGS = new Set([
  'kathmandu-valley',
  'pokhara-gandaki',
  'biratnagar-eastern-nepal',
  'chitwan-butwal-lumbini',
  'nepal-nationwide',
  'global-remote'
]);

export function renderSimpleMarkdown(mdText = '') {
  const lines = String(mdText || '').split(/\r?\n/);
  const html = [];
  let listType = null;

  const formatInline = (text) =>
    escapeHtml(text)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g, (_, label, url) => `<a href="${escapeHtml(siteUrl(url))}">${label}</a>`);

  const closeList = () => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) { closeList(); continue; }
    if (line.startsWith('### ')) {
      closeList();
      html.push(`<h3>${formatInline(line.slice(4))}</h3>`);
    } else if (line.startsWith('## ')) {
      closeList();
      html.push(`<h2>${formatInline(line.slice(3))}</h2>`);
    } else if (line.startsWith('> ')) {
      closeList();
      html.push(`<blockquote><p>${formatInline(line.slice(2))}</p></blockquote>`);
    } else if (/^[-*]\s+/.test(line)) {
      if (listType !== 'ul') { closeList(); html.push('<ul>'); listType = 'ul'; }
      html.push(`<li>${formatInline(line.replace(/^[-*]\s+/, ''))}</li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (listType !== 'ol') { closeList(); html.push('<ol>'); listType = 'ol'; }
      html.push(`<li>${formatInline(line.replace(/^\d+\.\s+/, ''))}</li>`);
    } else {
      closeList();
      html.push(`<p>${formatInline(line)}</p>`);
    }
  }
  closeList();
  return html.join('\n');
}

export function setDynamicSeoMeta({ title, description, canonicalPath, imageUrl, jsonLd }) {
  if (title) document.title = title;
  const setMeta = (selector, attr, val) => {
    if (!val) return;
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      const [key, name] = selector.includes('property=') ? ['property', selector.match(/property="([^"]+)"/)?.[1]] : ['name', selector.match(/name="([^"]+)"/)?.[1]];
      if (name) el.setAttribute(key, name);
      document.head.appendChild(el);
    }
    el.setAttribute(attr, val);
  };
  setMeta('meta[name="description"]', 'content', description);
  setMeta('meta[property="og:title"]', 'content', title);
  setMeta('meta[property="og:description"]', 'content', description);
  if (imageUrl) setMeta('meta[property="og:image"]', 'content', safeImageUrl(imageUrl));

  if (canonicalPath) {
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    link.href = `${window.location.origin}${siteUrl(canonicalPath)}`;
  }
  if (jsonLd) {
    let ld = document.getElementById('dynamic-jsonld');
    if (!ld) {
      ld = document.createElement('script');
      ld.id = 'dynamic-jsonld';
      ld.type = 'application/ld+json';
      document.head.appendChild(ld);
    }
    ld.textContent = JSON.stringify(jsonLd);
  }
}

export function renderServiceCard(svc) {
  const targetUrl = siteUrl(
    STATIC_SERVICE_SLUGS.has(svc.slug)
      ? `/services/${encodeURIComponent(svc.slug)}/`
      : `/services/detail.html?slug=${encodeURIComponent(svc.slug)}`
  );
  const fallbackImg = escapeHtml(siteUrl('/assets/img/fallback-card.svg'));
  return `
    <article class="card card--media" data-spotlight>
      <a class="card__media" href="${targetUrl}" aria-label="${escapeHtml(svc.title)}">
        <img src="${escapeHtml(safeImageUrl(svc.imageUrl))}" alt="${escapeHtml(svc.imageAlt || svc.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${fallbackImg}';">
      </a>
      <div class="card__body">
        <div class="cluster" style="--cluster:8px;">
          <span class="badge badge--accent badge--upper">${escapeHtml(svc.category)}</span>
          ${svc.timeline ? `<span class="badge">${escapeHtml(svc.timeline)}</span>` : ''}
        </div>
        <h3><a href="${targetUrl}">${escapeHtml(svc.title)}</a></h3>
        <p>${escapeHtml(svc.tagline)}</p>
        <div class="card-footer-row">
          <span>From <strong>${escapeHtml(svc.startingPrice || 'Custom')}</strong></span>
          <a class="text-link" href="${targetUrl}">Details ${ARROW_ICON}</a>
        </div>
      </div>
    </article>
  `;
}

export function renderExploreCard(item) {
  const targetUrl = siteUrl(
    STATIC_EXPLORE_SLUGS.has(item.slug)
      ? `/explore/${encodeURIComponent(item.type)}/${encodeURIComponent(item.slug)}/`
      : `/explore/detail.html?type=${encodeURIComponent(item.type)}&slug=${encodeURIComponent(item.slug)}`
  );
  const fallbackImg = escapeHtml(siteUrl('/assets/img/fallback-card.svg'));
  return `
    <article class="card card--media" data-spotlight>
      <a class="card__media" href="${targetUrl}" aria-label="${escapeHtml(item.title)}">
        <img src="${escapeHtml(safeImageUrl(item.imageUrl))}" alt="${escapeHtml(item.imageAlt || item.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${fallbackImg}';">
      </a>
      <div class="card__body">
        <div class="cluster" style="--cluster:8px;">
          <span class="badge badge--accent badge--upper">${escapeHtml(String(item.type || 'article'))}</span>
          ${item.metrics ? `<span class="badge">${escapeHtml(item.metrics)}</span>` : ''}
        </div>
        <h3><a href="${targetUrl}">${escapeHtml(item.title)}</a></h3>
        <p>${escapeHtml(item.excerpt)}</p>
        <div class="card-footer-row">
          <span class="muted">${escapeHtml(item.publishedAt || '')}</span>
          <a class="text-link" href="${targetUrl}">Read ${ARROW_ICON}</a>
        </div>
      </div>
    </article>
  `;
}

export function renderLocationCard(loc) {
  const targetUrl = siteUrl(
    STATIC_LOCATION_SLUGS.has(loc.slug)
      ? `/locations/${encodeURIComponent(loc.slug)}/`
      : `/locations/detail.html?slug=${encodeURIComponent(loc.slug)}`
  );
  const fallbackImg = escapeHtml(siteUrl('/assets/img/fallback-card.svg'));
  return `
    <article class="card card--media" data-spotlight>
      <a class="card__media" href="${targetUrl}" aria-label="${escapeHtml(loc.name)}">
        <img src="${escapeHtml(safeImageUrl(loc.imageUrl))}" alt="${escapeHtml(loc.imageAlt || loc.name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${fallbackImg}';">
      </a>
      <div class="card__body">
        <div class="cluster" style="--cluster:8px;">
          <span class="badge badge--accent badge--upper">${escapeHtml(loc.region)}</span>
          <span class="badge">${escapeHtml(loc.timezone)}</span>
        </div>
        <h3><a href="${targetUrl}">${escapeHtml(loc.name)}</a></h3>
        <p>${escapeHtml(loc.summary)}</p>
        <div class="card-footer-row">
          <span class="muted">${escapeHtml((loc.topSectors || [])[0] || 'All Sectors')}</span>
          <a class="text-link" href="${targetUrl}">View area ${ARROW_ICON}</a>
        </div>
      </div>
    </article>
  `;
}

export function renderReviewCard(rev) {
  return `
    <article class="card" data-spotlight>
      <div class="cluster" style="justify-content:space-between;">
        <span class="badge badge--accent">${'★'.repeat(Math.min(5, Math.max(1, Number(rev.rating) || 5)))}</span>
        ${rev.outcome ? `<span class="badge">${escapeHtml(rev.outcome)}</span>` : ''}
      </div>
      <blockquote style="font-size:21px;line-height:1.35;border:0;padding:0;max-width:none;">“${escapeHtml(rev.quote)}”</blockquote>
      <div class="card-footer-row">
        <div>
          <strong>${escapeHtml(rev.name)}</strong>
          <div class="small muted">${escapeHtml(rev.role)}${rev.company ? `, ${escapeHtml(rev.company)}` : ''}</div>
        </div>
        ${rev.sector ? `<span class="badge">${escapeHtml(rev.sector)}</span>` : ''}
      </div>
    </article>
  `;
}

function renderFaqDetails(f) {
  return `<details><summary>${escapeHtml(f.question)} ${PLUS_ICON}</summary><p>${escapeHtml(f.answer)}</p></details>`;
}

export function hydratePage(catalog) {
  // Home service rows (.service-list)
  const homeRowsEl = document.querySelector('[data-hydrate="home-services-rows"]');
  if (homeRowsEl) {
    homeRowsEl.innerHTML = (catalog.services || [])
      .slice(0, 6)
      .map(
        (s, i) => `
        <a class="service-row" href="${siteUrl(STATIC_SERVICE_SLUGS.has(s.slug) ? `/services/${encodeURIComponent(s.slug)}/` : `/services/detail.html?slug=${encodeURIComponent(s.slug)}`)}">
          <span class="index">${String(i + 1).padStart(2, '0')}</span>
          <h3>${escapeHtml(s.title)}</h3>
          <p>${escapeHtml(s.tagline)}</p>
          ${ARROW_SVG_LG()}
        </a>`
      )
      .join('');
  }

  // Home featured services cards if used
  const homeServicesEl = document.querySelector('[data-hydrate="home-services"]');
  if (homeServicesEl) {
    const featured = (catalog.services || []).filter((s) => s.featured).slice(0, 3);
    homeServicesEl.innerHTML = (featured.length ? featured : (catalog.services || []).slice(0, 3)).map(renderServiceCard).join('');
  }

  // Home Process Timeline (ol.timeline)
  const homeProcessEl = document.querySelector('[data-hydrate="home-process"]');
  if (homeProcessEl && catalog.site_config?.deliveryProcess?.length) {
    homeProcessEl.innerHTML = catalog.site_config.deliveryProcess
      .map(
        (step, idx) => `
        <li data-reveal="${idx % 2 === 0 ? 'left' : 'right'}">
          <span class="timeline-dot">${escapeHtml(step.step)}</span>
          <h3>${escapeHtml(step.title)}</h3>
          <p class="lead">${escapeHtml(step.summary)}</p>
          <dl class="timeline-detail"><div><dt>Timing</dt><dd>${escapeHtml(step.duration)}</dd></div></dl>
        </li>`
      )
      .join('');
  }

  // Home Explore cards
  const homeExploreEl = document.querySelector('[data-hydrate="home-explore"]');
  if (homeExploreEl) {
    const featured = (catalog.explore_items || []).filter((e) => e.featured).slice(0, 3);
    homeExploreEl.innerHTML = (featured.length ? featured : (catalog.explore_items || []).slice(0, 3)).map(renderExploreCard).join('');
  }

  // Home Reviews
  const homeReviewsEl = document.querySelector('[data-hydrate="home-reviews"]');
  if (homeReviewsEl) {
    homeReviewsEl.innerHTML = (catalog.reviews || []).slice(0, 3).map(renderReviewCard).join('');
  }

  // Home Quick FAQs
  const homeFaqsEl = document.querySelector('[data-hydrate="home-faqs"]');
  if (homeFaqsEl) {
    homeFaqsEl.innerHTML = (catalog.faqs || []).slice(0, 5).map(renderFaqDetails).join('');
  }

  const svcGridEl = document.querySelector('[data-hydrate="services-catalog"]');
  if (svcGridEl) initServicesDirectory(svcGridEl, catalog);

  const expGridEl = document.querySelector('[data-hydrate="explore-catalog"]');
  if (expGridEl) initExploreDirectory(expGridEl, catalog);

  const locGridEl = document.querySelector('[data-hydrate="locations-catalog"]');
  if (locGridEl) initLocationsDirectory(locGridEl, catalog);

  const faqGridEl = document.querySelector('[data-hydrate="faq-catalog"]');
  if (faqGridEl) initFaqDirectory(faqGridEl, catalog);

  const pricingEl = document.querySelector('[data-hydrate="pricing-tiers"]');
  if (pricingEl) {
    pricingEl.innerHTML = (catalog.pricing_tiers || [])
      .map(
        (tier) => `
        <div class="price-card ${tier.highlighted ? 'price-card--featured' : ''}" data-reveal>
          ${tier.badge ? `<span class="badge badge--accent badge--upper">${escapeHtml(tier.badge)}</span>` : ''}
          <h3>${escapeHtml(tier.name)}</h3>
          <div class="price-card__price">${escapeHtml(tier.price)} <small>/ ${escapeHtml(tier.cadence)}</small></div>
          <p class="small muted">${escapeHtml(tier.description)}</p>
          <ul>${(tier.features || []).map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>
          <a class="button ${tier.highlighted ? 'button--primary' : 'button--secondary'}" href="${siteUrl(`/contact/?budget=${encodeURIComponent(tier.name)}`)}">${escapeHtml(tier.ctaLabel || 'Choose Plan')}</a>
        </div>`
      )
      .join('');
  }

  const reviewsEl = document.querySelector('[data-hydrate="testimonials-catalog"]');
  if (reviewsEl) initTestimonialsDirectory(reviewsEl, catalog);

  const svcSlugEl = document.querySelector('[data-service-slug]');
  if (svcSlugEl) {
    const slug = svcSlugEl.getAttribute('data-service-slug');
    const svc = (catalog.services || []).find((s) => s.slug === slug);
    if (svc && svc._source === 'firestore') renderServiceDetailInto(svcSlugEl, svc, catalog);
  }

  const expSlugEl = document.querySelector('[data-explore-slug]');
  if (expSlugEl) {
    const slug = expSlugEl.getAttribute('data-explore-slug');
    const type = expSlugEl.getAttribute('data-explore-type');
    const item = (catalog.explore_items || []).find((i) => i.slug === slug && (!type || i.type === type));
    if (item && item._source === 'firestore') renderExploreDetailInto(expSlugEl, item);
  }

  const locSlugEl = document.querySelector('[data-location-slug]');
  if (locSlugEl) {
    const slug = locSlugEl.getAttribute('data-location-slug');
    const loc = (catalog.locations || []).find((l) => l.slug === slug);
    if (loc && loc._source === 'firestore') renderLocationDetailInto(locSlugEl, loc, catalog);
  }

  const dynServiceEl = document.querySelector('[data-dynamic="service-detail"]');
  if (dynServiceEl) {
    const slug = new URLSearchParams(window.location.search).get('slug');
    const svc = (catalog.services || []).find((s) => s.slug === slug) || (catalog.services || [])[0];
    if (svc) {
      renderServiceDetailInto(dynServiceEl, svc, catalog);
      setDynamicSeoMeta({
        title: `${svc.title} — Aven AI`,
        description: svc.quickAnswer || svc.tagline,
        canonicalPath: `/services/detail.html?slug=${encodeURIComponent(svc.slug)}`,
        imageUrl: svc.imageUrl
      });
    }
  }

  const dynExploreEl = document.querySelector('[data-dynamic="explore-detail"]');
  if (dynExploreEl) {
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('slug');
    const type = params.get('type');
    const item = (catalog.explore_items || []).find((i) => i.slug === slug && (!type || i.type === type)) || (catalog.explore_items || [])[0];
    if (item) {
      renderExploreDetailInto(dynExploreEl, item);
      setDynamicSeoMeta({
        title: `${item.title} — Aven AI`,
        description: item.quickAnswer || item.excerpt,
        canonicalPath: `/explore/detail.html?type=${encodeURIComponent(item.type)}&slug=${encodeURIComponent(item.slug)}`,
        imageUrl: item.imageUrl
      });
    }
  }

  const dynLocationEl = document.querySelector('[data-dynamic="location-detail"]');
  if (dynLocationEl) {
    const slug = new URLSearchParams(window.location.search).get('slug');
    const loc = (catalog.locations || []).find((l) => l.slug === slug) || (catalog.locations || [])[0];
    if (loc) {
      renderLocationDetailInto(dynLocationEl, loc, catalog);
      setDynamicSeoMeta({
        title: `${loc.name} — Aven AI`,
        description: loc.summary,
        canonicalPath: `/locations/detail.html?slug=${encodeURIComponent(loc.slug)}`,
        imageUrl: loc.imageUrl
      });
    }
  }

  window.Aven?.refresh();
}

function ARROW_SVG_LG() {
  return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>`;
}

function initServicesDirectory(container, catalog) {
  container._avenState = container._avenState || { activeCategory: 'All', activeSector: 'All', searchTerm: '' };
  container._avenItems = catalog.services || [];
  const catFilter = document.getElementById('service-category-pills');
  const secFilter = document.getElementById('service-sector-select');
  const searchInput = document.getElementById('service-search-input');

  const draw = () => {
    const st = container._avenState;
    const filtered = (container._avenItems || []).filter((s) => {
      if (st.activeCategory !== 'All' && s.category !== st.activeCategory) return false;
      if (st.activeSector !== 'All' && !(s.sectors || []).includes(st.activeSector)) return false;
      if (st.searchTerm) {
        const hay = `${s.title} ${s.tagline} ${s.category} ${(s.sectors || []).join(' ')} ${(s.techStack || []).join(' ')}`.toLowerCase();
        if (!hay.includes(st.searchTerm)) return false;
      }
      return true;
    });
    container.innerHTML = filtered.length
      ? filtered.map(renderServiceCard).join('')
      : '<div class="alert alert--info"><p>No matching services found. Try clearing filters or ask Aven AI in the corner.</p></div>';
    window.Aven?.refresh();
  };
  container._avenDraw = draw;

  if (catFilter) {
    const categories = ['All', ...new Set(container._avenItems.map((s) => s.category).filter(Boolean))];
    catFilter.innerHTML = categories
      .map((cat) => `<button type="button" class="chip ${cat === container._avenState.activeCategory ? 'is-active' : ''}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`)
      .join('');
    if (!catFilter.dataset.dirBound) {
      catFilter.dataset.dirBound = '1';
      catFilter.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cat]');
        if (!btn) return;
        container._avenState.activeCategory = btn.getAttribute('data-cat');
        catFilter.querySelectorAll('.chip').forEach((p) => p.classList.toggle('is-active', p === btn));
        container._avenDraw();
      });
    }
  }

  if (secFilter) {
    const sectors = ['All', ...new Set(container._avenItems.flatMap((s) => s.sectors || []).filter(Boolean))];
    const prevSec = container._avenState.activeSector;
    secFilter.innerHTML = sectors.map((s) => `<option value="${escapeHtml(s)}" ${s === prevSec ? 'selected' : ''}>${s === 'All' ? 'All Industries' : escapeHtml(s)}</option>`).join('');
    if (!secFilter.dataset.dirBound) {
      secFilter.dataset.dirBound = '1';
      secFilter.addEventListener('change', () => {
        container._avenState.activeSector = secFilter.value;
        container._avenDraw();
      });
    }
  }

  if (searchInput && !searchInput.dataset.dirBound) {
    searchInput.dataset.dirBound = '1';
    searchInput.addEventListener('input', () => {
      container._avenState.searchTerm = searchInput.value.trim().toLowerCase();
      container._avenDraw();
    });
  }

  draw();
}

function initExploreDirectory(container, catalog) {
  const fixedType = container.getAttribute('data-explore-filter') || 'all';
  container._avenState = container._avenState || { activeType: fixedType, searchTerm: '' };
  container._avenItems = catalog.explore_items || [];
  const pills = document.getElementById('explore-type-pills');
  const searchInput = document.getElementById('explore-search-input');

  const draw = () => {
    const st = container._avenState;
    const items = (container._avenItems || []).filter((item) => {
      if (st.activeType !== 'all' && item.type !== st.activeType) return false;
      if (st.searchTerm) {
        const hay = `${item.title} ${item.excerpt} ${(item.tags || []).join(' ')} ${item.type}`.toLowerCase();
        if (!hay.includes(st.searchTerm)) return false;
      }
      return true;
    });
    container.innerHTML = items.length ? items.map(renderExploreCard).join('') : '<div class="alert alert--info"><p>No entries match your search yet.</p></div>';
    window.Aven?.refresh();
  };
  container._avenDraw = draw;

  if (pills && fixedType === 'all' && !pills.dataset.dirBound) {
    pills.dataset.dirBound = '1';
    pills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-type]');
      if (!btn) return;
      container._avenState.activeType = btn.getAttribute('data-type');
      pills.querySelectorAll('.chip').forEach((p) => p.classList.toggle('is-active', p === btn));
      container._avenDraw();
    });
  }
  if (searchInput && !searchInput.dataset.dirBound) {
    searchInput.dataset.dirBound = '1';
    searchInput.addEventListener('input', () => {
      container._avenState.searchTerm = searchInput.value.trim().toLowerCase();
      container._avenDraw();
    });
  }

  draw();
}

function initLocationsDirectory(container, catalog) {
  container._avenItems = catalog.locations || [];
  const searchInput = document.getElementById('location-search-input');
  const draw = () => {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const list = (container._avenItems || []).filter((l) => !q || `${l.name} ${l.region} ${l.summary} ${(l.compliance || []).join(' ')}`.toLowerCase().includes(q));
    container.innerHTML = list.length ? list.map(renderLocationCard).join('') : '<div class="alert alert--info"><p>No matching cities—choose All Over Nepal for nationwide service.</p></div>';
    window.Aven?.refresh();
  };
  container._avenDraw = draw;
  if (searchInput && !searchInput.dataset.dirBound) {
    searchInput.dataset.dirBound = '1';
    searchInput.addEventListener('input', () => container._avenDraw());
  }
  draw();
}

function initFaqDirectory(container, catalog) {
  container._avenState = container._avenState || { activeCat: 'All', q: '' };
  container._avenItems = catalog.faqs || [];
  const pills = document.getElementById('faq-category-pills');
  const searchInput = document.getElementById('faq-search-input');

  const draw = () => {
    const st = container._avenState;
    const list = (container._avenItems || []).filter((f) => (st.activeCat === 'All' || f.category === st.activeCat) && (!st.q || `${f.question} ${f.answer}`.toLowerCase().includes(st.q)));
    container.innerHTML = list.length ? list.map(renderFaqDetails).join('') : '<div class="alert alert--info"><p>No FAQ matched—ask Ask Aven AI in the bottom right.</p></div>';
  };
  container._avenDraw = draw;

  if (pills) {
    const cats = ['All', ...new Set(container._avenItems.map((f) => f.category).filter(Boolean))];
    pills.innerHTML = cats.map((c) => `<button type="button" class="chip ${c === container._avenState.activeCat ? 'is-active' : ''}" data-faq-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('');
    if (!pills.dataset.dirBound) {
      pills.dataset.dirBound = '1';
      pills.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-faq-cat]');
        if (!btn) return;
        container._avenState.activeCat = btn.getAttribute('data-faq-cat');
        pills.querySelectorAll('.chip').forEach((p) => p.classList.toggle('is-active', p === btn));
        container._avenDraw();
      });
    }
  }
  if (searchInput && !searchInput.dataset.dirBound) {
    searchInput.dataset.dirBound = '1';
    searchInput.addEventListener('input', () => {
      container._avenState.q = searchInput.value.trim().toLowerCase();
      container._avenDraw();
    });
  }
  draw();
}

function initTestimonialsDirectory(container, catalog) {
  container._avenItems = catalog.reviews || [];
  const select = document.getElementById('review-sector-filter');
  const draw = () => {
    const sec = select?.value || 'All';
    const list = (container._avenItems || []).filter((r) => sec === 'All' || r.sector === sec);
    container.innerHTML = list.length ? list.map(renderReviewCard).join('') : '<div class="alert alert--info"><p>No reviews in this sector yet.</p></div>';
    window.Aven?.refresh();
  };
  container._avenDraw = draw;
  if (select) {
    const prev = select.value || 'All';
    const sectors = ['All', ...new Set(container._avenItems.map((r) => r.sector).filter(Boolean))];
    select.innerHTML = sectors.map((s) => `<option value="${escapeHtml(s)}" ${s === prev ? 'selected' : ''}>${s === 'All' ? 'All Sectors' : escapeHtml(s)}</option>`).join('');
    if (!select.dataset.dirBound) {
      select.dataset.dirBound = '1';
      select.addEventListener('change', () => container._avenDraw());
    }
  }
  draw();
}

function renderServiceDetailInto(root, svc, catalog) {
  const processSteps = catalog.site_config?.deliveryProcess || [];
  const fallbackImg = escapeHtml(siteUrl('/assets/img/fallback-card.svg'));
  root.innerHTML = `
    <div class="container">
      <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="${siteUrl('/')}">Home</a> / <a href="${siteUrl('/services/')}">Services</a> / <span>${escapeHtml(svc.title)}</span></nav>
      <p class="eyebrow eyebrow--rule">${escapeHtml(svc.category)}</p>
      <h1>${escapeHtml(svc.title)}</h1>
      <p class="lead mt-3">${escapeHtml(svc.tagline)}</p>
      <div class="aeo-box"><span class="aeo-box-label">At a glance</span><p>${escapeHtml(svc.quickAnswer || svc.tagline)}</p></div>
      <div class="figure-zoom mt-4"><img class="aspect-16-9 cover" src="${escapeHtml(safeImageUrl(svc.imageUrl))}" alt="${escapeHtml(svc.imageAlt || svc.title)}" loading="eager" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${fallbackImg}';"></div>
      <div class="detail-columns">
        <div>
          <h2>What is included</h2>
          <ul>${(svc.deliverables || []).map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>
        </div>
        <div>
          <h2>Scope, timing &amp; fit</h2>
          <p class="small"><strong>Starting from:</strong> ${escapeHtml(svc.startingPrice || 'Custom')}</p>
          <p class="small mt-1"><strong>Typical timeline:</strong> ${escapeHtml(svc.timeline || '2–6 weeks')}</p>
          <h3 class="mt-4">Industries served</h3>
          <div class="cluster mt-2" style="--cluster:8px;">${(svc.sectors || []).map((s) => `<span class="badge">${escapeHtml(s)}</span>`).join('')}</div>
          <h3 class="mt-4">Tools &amp; stack</h3>
          <div class="cluster mt-2" style="--cluster:8px;">${(svc.techStack || []).map((t) => `<span class="badge badge--accent">${escapeHtml(t)}</span>`).join('')}</div>
          <div class="cluster mt-4">
            <a class="button button--primary" href="${siteUrl(`/contact/?service=${encodeURIComponent(svc.title)}`)}">Start this project ${ARROW_ICON}</a>
            <a class="button button--secondary" href="${siteUrl('/pricing/')}">Estimate cost</a>
          </div>
        </div>
      </div>
      ${processSteps.length ? `<div class="mt-6"><h2>How we deliver</h2><ol class="steps-grid mt-3">${processSteps.slice(0, 4).map((st) => `<li><span class="index">${escapeHtml(st.step)}</span><h3>${escapeHtml(st.title)}</h3><p>${escapeHtml(st.summary)}</p></li>`).join('')}</ol></div>` : ''}
      ${(svc.faqs || []).length ? `<div class="mt-6"><h2>Service FAQs</h2><div class="faq-items mt-3">${svc.faqs.map((f) => `<details><summary>${escapeHtml(f.q)} ${PLUS_ICON}</summary><p>${escapeHtml(f.a)}</p></details>`).join('')}</div></div>` : ''}
    </div>
  `;
}

function renderExploreDetailInto(root, item) {
  const fallbackImg = escapeHtml(siteUrl('/assets/img/fallback-card.svg'));
  root.innerHTML = `
    <div class="container container--narrow">
      <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="${siteUrl('/')}">Home</a> / <a href="${siteUrl('/explore/')}">Explore</a> / <a href="${siteUrl(`/explore/${escapeHtml(item.type)}/`)}">${escapeHtml(item.type)}</a> / <span>${escapeHtml(item.title)}</span></nav>
      <p class="eyebrow eyebrow--rule">${escapeHtml(String(item.type).toUpperCase())} · ${escapeHtml(item.readTime || 'Insight')}</p>
      <h1>${escapeHtml(item.title)}</h1>
      <p class="lead mt-3">${escapeHtml(item.excerpt)}</p>
      <div class="cluster mt-3" style="--cluster:8px;">
        <span class="badge">${escapeHtml(item.author || 'Aven AI')}</span>
        <span class="badge">${escapeHtml(item.publishedAt || '')}</span>
        ${item.metrics ? `<span class="badge badge--accent">${escapeHtml(item.metrics)}</span>` : ''}
      </div>
      <div class="aeo-box"><span class="aeo-box-label">Key summary</span><p>${escapeHtml(item.quickAnswer || item.excerpt)}</p></div>
      <div class="figure-zoom mt-4"><img class="aspect-16-9 cover" src="${escapeHtml(safeImageUrl(item.imageUrl))}" alt="${escapeHtml(item.imageAlt || item.title)}" loading="eager" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${fallbackImg}';"></div>
      <div class="prose mt-5">${renderSimpleMarkdown(item.body || item.excerpt)}</div>
      <div class="cluster mt-5">
        <a class="button button--primary" href="${siteUrl(`/contact/?topic=${encodeURIComponent(item.title)}`)}">Build something similar ${ARROW_ICON}</a>
        <a class="button button--secondary" href="${siteUrl(`/explore/${escapeHtml(item.type)}/`)}">All ${escapeHtml(item.type)}</a>
      </div>
    </div>
  `;
}

function renderLocationDetailInto(root, loc, catalog) {
  const fallbackImg = escapeHtml(siteUrl('/assets/img/fallback-card.svg'));
  root.innerHTML = `
    <div class="container">
      <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="${siteUrl('/')}">Home</a> / <a href="${siteUrl('/locations/')}">Locations</a> / <span>${escapeHtml(loc.name)}</span></nav>
      <p class="eyebrow eyebrow--rule">${escapeHtml(loc.region)} · ${escapeHtml(loc.timezone)}</p>
      <h1>${escapeHtml(loc.headline || loc.name)}</h1>
      <p class="lead mt-3">${escapeHtml(loc.summary)}</p>
      <div class="kathmandu-photo mt-4"><img src="${escapeHtml(safeImageUrl(loc.imageUrl))}" alt="${escapeHtml(loc.imageAlt || loc.name)}" loading="eager" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${fallbackImg}';"></div>
      <div class="detail-columns">
        <div>
          <h2>Local capabilities</h2>
          <div class="cluster mt-2" style="--cluster:8px;">${(loc.compliance || []).map((c) => `<span class="badge badge--accent">${escapeHtml(c)}</span>`).join('')}</div>
        </div>
        <div>
          <h2>Industries we serve here</h2>
          <div class="cluster mt-2" style="--cluster:8px;">${(loc.topSectors || []).map((s) => `<span class="badge">${escapeHtml(s)}</span>`).join('')}</div>
          <div class="mt-4"><a class="button button--primary" href="${siteUrl(`/contact/?location=${encodeURIComponent(loc.name)}`)}">Start a project in ${escapeHtml(loc.name.split('(')[0].trim())} ${ARROW_ICON}</a></div>
        </div>
      </div>
      <div class="mt-6"><h2>Available services</h2><div class="grid grid--3 mt-3">${(catalog.services || []).slice(0, 3).map(renderServiceCard).join('')}</div></div>
    </div>
  `;
}
