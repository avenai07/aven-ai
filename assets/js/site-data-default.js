// Loads the canonical starter catalog from data/site-catalog.json using dynamic site base resolution.
export const SITE_BASE_PATH = (() => {
  try {
    const pathname = new URL('../../', import.meta.url).pathname;
    return pathname.endsWith('/') ? pathname : `${pathname}/`;
  } catch {
    return '/';
  }
})();

export function siteUrl(path = '/') {
  const raw = String(path ?? '');
  if (!raw || /^(?:https?:|mailto:|tel:|data:|blob:|#)/i.test(raw)) return raw;
  if (raw === '/') return SITE_BASE_PATH;
  if (!raw.startsWith('/')) {
    return `${SITE_BASE_PATH}${raw.replace(/^\.\//, '')}`;
  }
  if (SITE_BASE_PATH !== '/' && (raw === SITE_BASE_PATH.slice(0, -1) || raw.startsWith(SITE_BASE_PATH))) {
    return raw;
  }
  return `${SITE_BASE_PATH}${raw.replace(/^\/+/, '')}`;
}

export function siteRoutePath(pathname = typeof window !== 'undefined' ? window.location.pathname : '/') {
  const clean = String(pathname || '/');
  if (SITE_BASE_PATH !== '/' && clean.startsWith(SITE_BASE_PATH)) {
    return `/${clean.slice(SITE_BASE_PATH.length)}`;
  }
  if (SITE_BASE_PATH !== '/' && clean === SITE_BASE_PATH.slice(0, -1)) {
    return '/';
  }
  return clean.startsWith('/') ? clean : `/${clean}`;
}

let cachedCatalogPromise = null;

const EMERGENCY_FALLBACK = {
  site_config: {
    brandName: 'Aven AI',
    legalName: 'Aven AI Digital Systems Inc.',
    tagline: 'Full-Spectrum Digital Services & AI Engineering Across Every Sector',
    domain: 'https://project-0ai.web.app',
    email: 'hello@avenai.digital',
    phone: '+1 (415) 890-4420',
    sectors: [
      'Healthcare & Life Sciences',
      'FinTech & Banking',
      'E-Commerce & Retail',
      'B2B SaaS & Enterprise'
    ],
    deliveryProcess: []
  },
  services: [],
  explore_items: [],
  pricing_tiers: [],
  locations: [],
  faqs: [],
  reviews: []
};

export async function loadDefaultCatalog(forceFresh = false) {
  if (cachedCatalogPromise && !forceFresh) return cachedCatalogPromise;
  const loader = (async () => {
    try {
      const res = await fetch(siteUrl('/data/site-catalog.json'), { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      return structuredClone(EMERGENCY_FALLBACK);
    }
  })();
  cachedCatalogPromise = loader;
  return cachedCatalogPromise;
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeImageUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return siteUrl('/assets/img/fallback-card.svg');
  if (raw.startsWith('/')) return siteUrl(raw);
  if (raw.startsWith('https://') || raw.startsWith('http://')) {
    return raw;
  }
  return siteUrl('/assets/img/fallback-card.svg');
}
