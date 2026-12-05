// Generates sitemap.xml, llms.txt, llms-full.txt, site-index.json, and Aven Theme static HTML pages.
import { escapeHtml, safeImageUrl } from './site-data-default.js';

const ARROW_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>`;
const PLUS_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path class="plus-vertical" d="M12 5v14"/></svg>`;

const CORE_ROUTES = [
  { path: '/', priority: '1.0', changefreq: 'weekly', title: 'Aven AI — Websites, Software & AI Services in Kathmandu & Across Nepal', desc: 'Based in Kathmandu, delivering websites, custom software, cloud hosting, SEO/AEO/GEO visibility, and practical AI tools all over Nepal.' },
  { path: '/services/', priority: '0.9', changefreq: 'weekly', title: 'Services — Aven AI', desc: 'Explore all digital capabilities across AI, websites, software, mobile apps, cloud, design, search, and security.' },
  { path: '/explore/', priority: '0.9', changefreq: 'weekly', title: 'Explore — Aven AI', desc: 'Hub for news, guides, research benchmarks, client projects, and R&D experiments.' },
  { path: '/explore/news/', priority: '0.8', changefreq: 'weekly', title: 'News — Aven AI', desc: 'Updates, launches, and announcements from Aven AI.' },
  { path: '/explore/content/', priority: '0.8', changefreq: 'weekly', title: 'Content & Guides — Aven AI', desc: 'Plain-English digital engineering and search playbooks.' },
  { path: '/explore/research/', priority: '0.8', changefreq: 'weekly', title: 'Research — Aven AI', desc: 'Measured AI and search benchmarks from Aven AI.' },
  { path: '/explore/projects/', priority: '0.8', changefreq: 'weekly', title: 'Projects & Case Studies — Aven AI', desc: 'Client case studies and measurable outcomes.' },
  { path: '/explore/experiments/', priority: '0.8', changefreq: 'weekly', title: 'Experiments & Labs — Aven AI', desc: 'Working prototypes and AI tools.' },
  { path: '/pricing/', priority: '0.9', changefreq: 'monthly', title: 'Pricing — Aven AI', desc: 'Clear sprint, build, and team pricing plus interactive scope estimator.' },
  { path: '/locations/', priority: '0.8', changefreq: 'monthly', title: 'Locations in Nepal & Remote — Aven AI', desc: 'Kathmandu Valley leading hub delivering across Pokhara, Biratnagar, Chitwan, Butwal, all 7 provinces, and remote.' },
  { path: '/faq/', priority: '0.8', changefreq: 'monthly', title: 'FAQ — Aven AI', desc: 'Answers about services, Nepal delivery, pricing, Admin CMS, and security.' },
  { path: '/testimonials/', priority: '0.8', changefreq: 'weekly', title: 'Reviews & Testimonials — Aven AI', desc: 'Client reviews and outcomes across sectors.' },
  { path: '/about/', priority: '0.7', changefreq: 'monthly', title: 'About — Aven AI', desc: 'Our Kathmandu-based digital engineering team and principles.' },
  { path: '/contact/', priority: '0.9', changefreq: 'monthly', title: 'Contact — Aven AI', desc: 'Tell us about your project and get a clear response within 4 business hours.' },
  { path: '/privacy-policy/', priority: '0.4', changefreq: 'yearly', title: 'Privacy Policy — Aven AI', desc: 'Privacy and data handling policy for Aven AI.' },
  { path: '/terms/', priority: '0.4', changefreq: 'yearly', title: 'Terms of Service — Aven AI', desc: 'Terms of service and client code ownership.' }
];

function baseDomain(catalog) {
  return String(catalog?.site_config?.domain || 'https://project-0ai.web.app').replace(/\/+$/, '');
}

export function buildSitemapXml(catalog) {
  const origin = baseDomain(catalog);
  const today = new Date().toISOString().slice(0, 10);
  const urls = CORE_ROUTES.map((r) => ({ loc: `${origin}${r.path}`, priority: r.priority, changefreq: r.changefreq, lastmod: today }));

  for (const svc of catalog.services || []) {
    if (svc.status && svc.status !== 'published') continue;
    urls.push({ loc: `${origin}/services/${svc.slug}/`, priority: '0.85', changefreq: 'monthly', lastmod: today });
  }
  for (const item of catalog.explore_items || []) {
    if (item.status && item.status !== 'published') continue;
    urls.push({ loc: `${origin}/explore/${item.type}/${item.slug}/`, priority: '0.75', changefreq: 'monthly', lastmod: item.publishedAt || today });
  }
  for (const loc of catalog.locations || []) {
    if (loc.status && loc.status !== 'published') continue;
    urls.push({ loc: `${origin}/locations/${loc.slug}/`, priority: '0.75', changefreq: 'monthly', lastmod: today });
  }

  const body = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>\n    <lastmod>${escapeHtml(u.lastmod)}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function buildSiteIndexJson(catalog) {
  const entries = CORE_ROUTES.map((r) => ({
    title: r.title,
    url: r.path,
    type: 'page',
    summary: r.desc,
    keywords: []
  }));

  for (const svc of catalog.services || []) {
    if (svc.status && svc.status !== 'published') continue;
    entries.push({
      title: svc.title,
      url: `/services/${svc.slug}/`,
      fallbackUrl: `/services/detail.html?slug=${encodeURIComponent(svc.slug)}`,
      type: 'service',
      category: svc.category,
      summary: svc.quickAnswer || svc.tagline,
      startingPrice: svc.startingPrice,
      timeline: svc.timeline,
      sectors: svc.sectors || [],
      keywords: [svc.category, ...(svc.sectors || []), ...(svc.techStack || [])]
    });
  }
  for (const item of catalog.explore_items || []) {
    if (item.status && item.status !== 'published') continue;
    entries.push({
      title: item.title,
      url: `/explore/${item.type}/${item.slug}/`,
      fallbackUrl: `/explore/detail.html?type=${encodeURIComponent(item.type)}&slug=${encodeURIComponent(item.slug)}`,
      type: item.type,
      summary: item.quickAnswer || item.excerpt,
      metrics: item.metrics || '',
      keywords: item.tags || []
    });
  }
  for (const loc of catalog.locations || []) {
    if (loc.status && loc.status !== 'published') continue;
    entries.push({
      title: `${loc.name} — Service Area`,
      url: `/locations/${loc.slug}/`,
      fallbackUrl: `/locations/detail.html?slug=${encodeURIComponent(loc.slug)}`,
      type: 'location',
      summary: loc.summary,
      keywords: [loc.region, ...(loc.compliance || [])]
    });
  }
  for (const faq of catalog.faqs || []) {
    entries.push({
      title: faq.question,
      url: '/faq/',
      type: 'faq',
      summary: faq.answer,
      keywords: [faq.category]
    });
  }

  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      brand: catalog.site_config?.brandName || 'Aven AI',
      entries
    },
    null,
    2
  );
}

export function buildLlmsTxt(catalog) {
  const cfg = catalog.site_config || {};
  const origin = baseDomain(catalog);
  const lines = [
    `# ${cfg.brandName || 'Aven AI'}`,
    '',
    `> ${cfg.tagline || ''}. ${cfg.heroSubtitle || ''}`,
    '',
    `- Headquarters: ${cfg.headquarters || 'Kathmandu Valley, Nepal'}`,
    `- Website: ${origin}/`,
    `- Contact: ${cfg.email || 'hello@avenai.digital'} | ${origin}/contact/`,
    `- Full Context: ${origin}/llms-full.txt`,
    '',
    '## Core Pages',
    `- [Services Overview](${origin}/services/): Complete digital services across industries`,
    `- [Pricing & Estimator](${origin}/pricing/): Clear sprint, build, and monthly options`,
    `- [Explore Hub](${origin}/explore/): News, Content, Research, Projects & Experiments`,
    `- [Locations in Nepal & Remote](${origin}/locations/): Kathmandu leading hub & all 7 provinces`,
    `- [FAQs](${origin}/faq/): Common questions answered plainly`,
    `- [Testimonials](${origin}/testimonials/): Client reviews and outcomes`,
    `- [About Aven AI](${origin}/about/): Our team and approach`,
    '',
    '## Services'
  ];

  for (const svc of catalog.services || []) {
    if (svc.status && svc.status !== 'published') continue;
    lines.push(`- [${svc.title}](${origin}/services/${svc.slug}/): ${svc.quickAnswer || svc.tagline} (From ${svc.startingPrice || 'Custom'}, ${svc.timeline || 'Flexible'})`);
  }

  lines.push('', '## Explore (News, Content, Research, Projects, Experiments)');
  for (const item of catalog.explore_items || []) {
    if (item.status && item.status !== 'published') continue;
    lines.push(`- [${item.type.toUpperCase()}: ${item.title}](${origin}/explore/${item.type}/${item.slug}/): ${item.quickAnswer || item.excerpt}`);
  }

  lines.push('', '## Locations');
  for (const loc of catalog.locations || []) {
    if (loc.status && loc.status !== 'published') continue;
    lines.push(`- [${loc.name}](${origin}/locations/${loc.slug}/): ${loc.summary}`);
  }

  return lines.join('\n') + '\n';
}

export function buildLlmsFullTxt(catalog) {
  const cfg = catalog.site_config || {};
  const sections = [buildLlmsTxt(catalog), '', '---', '', '## Delivery Process'];
  for (const step of cfg.deliveryProcess || []) {
    sections.push(`### ${step.step}. ${step.title} (${step.duration})\n${step.summary}`);
  }
  sections.push('', '## Pricing Tiers');
  for (const p of catalog.pricing_tiers || []) {
    sections.push(`### ${p.name} — ${p.price} (${p.cadence})\n${p.description}\n- ${(p.features || []).join('\n- ')}`);
  }
  sections.push('', '## Frequently Asked Questions');
  for (const f of catalog.faqs || []) {
    sections.push(`### ${f.question}\n${f.answer}`);
  }
  return sections.join('\n\n') + '\n';
}

function relHref(rootPath, relPrefix) {
  const clean = String(rootPath || '/');
  if (/^https?:\/\//i.test(clean)) return clean;
  if (clean === '/') return relPrefix || './';
  return `${relPrefix}${clean.replace(/^\/+/, '')}`;
}

function pageShellHtml({ title, description, canonicalUrl, imageUrl, breadcrumbJson, entityJson, extraJson, mainHtml, relPrefix = '../../' }) {
  const metaImg = /^https?:\/\//i.test(String(imageUrl || ''))
    ? imageUrl
    : `https://project-0ai.web.app${String(imageUrl || '/assets/img/fallback-card.svg').startsWith('/') ? imageUrl || '/assets/img/fallback-card.svg' : `/${imageUrl}`}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(metaImg)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="${relPrefix}assets/img/theme/favicon.png" type="image/png">
  <link rel="manifest" href="${relPrefix}manifest.webmanifest">
  <script>document.documentElement.classList.add('aven-js');</script>
  <link rel="stylesheet" href="${relPrefix}assets/theme/aven.min.css">
  <link rel="stylesheet" href="${relPrefix}assets/css/aven-addons.css">
  <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [breadcrumbJson, entityJson, extraJson].filter(Boolean) })}</script>
</head>
<body class="aven">
  <div class="scroll-progress" aria-hidden="true"></div>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <header class="site-header" data-autohide data-shared-header></header>
  <main id="main-content">
    ${mainHtml}
    <section class="closing dark">
      <img src="${relPrefix}assets/img/theme/twilight.webp" alt="" loading="lazy">
      <div class="container closing-inner">
        <h2 data-reveal>Tell us about your project.</h2>
        <p data-reveal style="--delay:100ms">Based in Kathmandu, delivering across all of Nepal and remote worldwide.</p>
        <a class="button button--primary" href="${relPrefix}contact/" data-reveal style="--delay:200ms">Start a project ${ARROW_SVG}</a>
      </div>
    </section>
  </main>
  <footer class="site-footer dark" data-shared-footer></footer>
  <script src="${relPrefix}assets/theme/aven.js" defer></script>
  <script src="${relPrefix}assets/js/chat-config.js"></script>
  <script type="module" src="${relPrefix}assets/js/app.js"></script>
</body>
</html>
`;
}

function staticMarkdown(mdText = '') {
  const lines = String(mdText || '').split(/\r?\n/);
  const out = [];
  let inList = false;
  const fmt = (t) =>
    escapeHtml(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { if (inList) { out.push('</ul>'); inList = false; } continue; }
    if (line.startsWith('### ')) { if (inList) { out.push('</ul>'); inList = false; } out.push(`<h3>${fmt(line.slice(4))}</h3>`); }
    else if (line.startsWith('## ')) { if (inList) { out.push('</ul>'); inList = false; } out.push(`<h2>${fmt(line.slice(3))}</h2>`); }
    else if (line.startsWith('> ')) { if (inList) { out.push('</ul>'); inList = false; } out.push(`<blockquote><p>${fmt(line.slice(2))}</p></blockquote>`); }
    else if (line.startsWith('- ') || line.startsWith('* ') || /^\d+\.\s/.test(line)) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${fmt(line.replace(/^(-|\*|\d+\.)\s+/, ''))}</li>`);
    } else {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<p>${fmt(line)}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  return out.join('\n');
}

export function buildServiceStaticHtml(svc, catalog) {
  const origin = baseDomain(catalog);
  const canonicalUrl = `${origin}/services/${svc.slug}/`;
  const relPrefix = '../../';
  const imgSrc = relHref(svc.imageUrl || '/assets/img/fallback-card.svg', relPrefix);
  const steps = catalog.site_config?.deliveryProcess || [];
  const mainHtml = `
    <section class="page-intro dark">
      <div class="container">
        <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="${relPrefix}">Home</a> / <a href="${relPrefix}services/">Services</a> / <span>${escapeHtml(svc.title)}</span></nav>
        <p class="eyebrow eyebrow--rule">${escapeHtml(svc.category)}</p>
        <h1>${escapeHtml(svc.title)}</h1>
        <p class="lead page-description">${escapeHtml(svc.tagline)}</p>
      </div>
    </section>
    <section class="paper section-pad" data-service-slug="${escapeHtml(svc.slug)}">
      <div class="container">
        <div class="aeo-box"><span class="aeo-box-label">At a glance</span><p>${escapeHtml(svc.quickAnswer || svc.tagline)}</p></div>
        <div class="figure-zoom mt-4"><img class="aspect-16-9 cover" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(svc.imageAlt || svc.title)}" loading="eager" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${relPrefix}assets/img/fallback-card.svg';"></div>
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
              <a class="button button--primary" href="${relPrefix}contact/?service=${encodeURIComponent(svc.title)}">Start this project ${ARROW_SVG}</a>
              <a class="button button--secondary" href="${relPrefix}pricing/">Estimate pricing</a>
            </div>
          </div>
        </div>
      </div>
    </section>
    ${steps.length ? `<section class="sand section-pad"><div class="container"><h2>How we deliver</h2><ol class="steps-grid mt-4">${steps.slice(0, 4).map((st) => `<li><span class="index">${escapeHtml(st.step)}</span><h3>${escapeHtml(st.title)}</h3><p>${escapeHtml(st.summary)}</p></li>`).join('')}</ol></div></section>` : ''}
    ${(svc.faqs || []).length ? `<section class="paper section-pad"><div class="container grid-12"><div class="col-left"><p class="eyebrow">FAQ</p><h2>Common questions.</h2></div><div class="col-right faq-items">${svc.faqs.map((f) => `<details><summary>${escapeHtml(f.q)} ${PLUS_SVG}</summary><p>${escapeHtml(f.a)}</p></details>`).join('')}</div></div></section>` : ''}
  `;

  const faqEntity = (svc.faqs || []).length
    ? {
        '@type': 'FAQPage',
        mainEntity: svc.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
      }
    : null;

  return pageShellHtml({
    title: `${svc.title} — Aven AI`,
    description: svc.quickAnswer || svc.tagline,
    canonicalUrl,
    imageUrl: svc.imageUrl,
    relPrefix,
    breadcrumbJson: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: 'Services', item: `${origin}/services/` },
        { '@type': 'ListItem', position: 3, name: svc.title, item: canonicalUrl }
      ]
    },
    entityJson: {
      '@type': 'Service',
      name: svc.title,
      serviceType: svc.category,
      description: svc.quickAnswer || svc.tagline,
      provider: { '@type': 'Organization', name: 'Aven AI', url: origin },
      url: canonicalUrl
    },
    extraJson: faqEntity,
    mainHtml
  });
}

export function buildExploreStaticHtml(item, catalog) {
  const origin = baseDomain(catalog);
  const canonicalUrl = `${origin}/explore/${item.type}/${item.slug}/`;
  const relPrefix = '../../../';
  const imgSrc = relHref(item.imageUrl || '/assets/img/fallback-card.svg', relPrefix);
  const schemaType = item.type === 'news' ? 'NewsArticle' : item.type === 'research' ? 'ScholarlyArticle' : 'Article';
  const mainHtml = `
    <section class="page-intro dark">
      <div class="container">
        <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="${relPrefix}">Home</a> / <a href="${relPrefix}explore/">Explore</a> / <a href="${relPrefix}explore/${escapeHtml(item.type)}/">${escapeHtml(item.type)}</a> / <span>${escapeHtml(item.title)}</span></nav>
        <p class="eyebrow eyebrow--rule">${escapeHtml(item.type.toUpperCase())} · ${escapeHtml(item.readTime || 'Insight')}</p>
        <h1>${escapeHtml(item.title)}</h1>
        <p class="lead page-description">${escapeHtml(item.excerpt)}</p>
      </div>
    </section>
    <article class="paper section-pad" data-explore-type="${escapeHtml(item.type)}" data-explore-slug="${escapeHtml(item.slug)}">
      <div class="container container--narrow">
        <div class="cluster" style="--cluster:8px;">
          <span class="badge">${escapeHtml(item.author || 'Aven AI')}</span>
          <span class="badge">${escapeHtml(item.publishedAt || '')}</span>
          ${item.metrics ? `<span class="badge badge--accent">${escapeHtml(item.metrics)}</span>` : ''}
        </div>
        <div class="aeo-box"><span class="aeo-box-label">Key summary</span><p>${escapeHtml(item.quickAnswer || item.excerpt)}</p></div>
        <div class="figure-zoom mt-4"><img class="aspect-16-9 cover" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.imageAlt || item.title)}" loading="eager" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${relPrefix}assets/img/fallback-card.svg';"></div>
        <div class="prose mt-5">${staticMarkdown(item.body || item.excerpt)}</div>
        <div class="cluster mt-5">
          <a class="button button--primary" href="${relPrefix}contact/?topic=${encodeURIComponent(item.title)}">Discuss this project ${ARROW_SVG}</a>
          <a class="button button--secondary" href="${relPrefix}explore/${escapeHtml(item.type)}/">More ${escapeHtml(item.type)}</a>
        </div>
      </div>
    </article>
  `;

  return pageShellHtml({
    title: `${item.title} — Aven AI`,
    description: item.quickAnswer || item.excerpt,
    canonicalUrl,
    imageUrl: item.imageUrl,
    relPrefix,
    breadcrumbJson: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: 'Explore', item: `${origin}/explore/` },
        { '@type': 'ListItem', position: 3, name: item.title, item: canonicalUrl }
      ]
    },
    entityJson: {
      '@type': schemaType,
      headline: item.title,
      description: item.quickAnswer || item.excerpt,
      datePublished: item.publishedAt,
      author: { '@type': 'Organization', name: item.author || 'Aven AI' },
      url: canonicalUrl
    },
    mainHtml
  });
}

export function buildLocationStaticHtml(loc, catalog) {
  const origin = baseDomain(catalog);
  const canonicalUrl = `${origin}/locations/${loc.slug}/`;
  const relPrefix = '../../';
  const imgSrc = relHref(loc.imageUrl || '/assets/img/fallback-card.svg', relPrefix);
  const mainHtml = `
    <section class="page-intro dark">
      <div class="container">
        <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="${relPrefix}">Home</a> / <a href="${relPrefix}locations/">Locations</a> / <span>${escapeHtml(loc.name)}</span></nav>
        <p class="eyebrow eyebrow--rule">${escapeHtml(loc.region)} · ${escapeHtml(loc.timezone)}</p>
        <h1>${escapeHtml(loc.headline || loc.name)}</h1>
        <p class="lead page-description">${escapeHtml(loc.summary)}</p>
      </div>
    </section>
    <section class="paper section-pad" data-location-slug="${escapeHtml(loc.slug)}">
      <div class="container">
        <div class="kathmandu-photo"><img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(loc.imageAlt || loc.name)}" loading="eager" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${relPrefix}assets/img/fallback-card.svg';"></div>
        <div class="detail-columns">
          <div>
            <h2>Local readiness &amp; support</h2>
            <div class="cluster mt-2" style="--cluster:8px;">${(loc.compliance || []).map((c) => `<span class="badge badge--accent">${escapeHtml(c)}</span>`).join('')}</div>
          </div>
          <div>
            <h2>Industries we work with here</h2>
            <div class="cluster mt-2" style="--cluster:8px;">${(loc.topSectors || []).map((s) => `<span class="badge">${escapeHtml(s)}</span>`).join('')}</div>
            <div class="mt-4"><a class="button button--primary" href="${relPrefix}contact/?location=${encodeURIComponent(loc.name)}">Start a project here ${ARROW_SVG}</a></div>
          </div>
        </div>
      </div>
    </section>
  `;

  return pageShellHtml({
    title: `${loc.name} Digital Services — Aven AI`,
    description: loc.summary,
    canonicalUrl,
    imageUrl: loc.imageUrl,
    relPrefix,
    breadcrumbJson: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: 'Locations', item: `${origin}/locations/` },
        { '@type': 'ListItem', position: 3, name: loc.name, item: canonicalUrl }
      ]
    },
    entityJson: {
      '@type': 'ProfessionalService',
      name: `Aven AI — ${loc.name}`,
      areaServed: loc.name,
      description: loc.summary,
      url: canonicalUrl
    },
    mainHtml
  });
}
