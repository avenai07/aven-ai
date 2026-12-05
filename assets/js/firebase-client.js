// Firebase Cloud Firestore, Auth & Analytics Client for Aven AI (Project: project-0ai)
// Hardcoded real Firebase Web Config from firebase/config.js with Web SDK 13.4.0 + direct Firestore REST fallback.
import { loadDefaultCatalog } from './site-data-default.js';

export const HARDCODED_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDj2_cKC9Y7Eo1VoEeq2hIzZ02Qo1BKKf8',
  authDomain: 'project-0ai.firebaseapp.com',
  projectId: 'project-0ai',
  storageBucket: 'project-0ai.firebasestorage.app',
  messagingSenderId: '534094258230',
  appId: '1:534094258230:web:f1fecd331c87d360047897',
  measurementId: 'G-R5E21KJZ91'
};

export const FIREBASE_SDK_VERSION = '13.4.0';

if (typeof window !== 'undefined') {
  window.CCAI_CONFIG = {
    ...(window.CCAI_CONFIG || {}),
    firebase: { ...HARDCODED_FIREBASE_CONFIG },
    sdkVersion: FIREBASE_SDK_VERSION
  };
}

const CACHE_KEY = 'aven_catalog_cache_v1';
const CACHE_TTL_MS = 1000 * 12;
const SDK_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${HARDCODED_FIREBASE_CONFIG.projectId}/databases/(default)/documents`;

export const CMS_COLLECTIONS = [
  'services',
  'explore_items',
  'faqs',
  'locations',
  'pricing_tiers',
  'reviews'
];

let appPromise = null;
let firestorePromise = null;
let authPromise = null;
let currentAuthUser = null;

function withTimeout(promise, ms = 12000, label = 'Firebase operation') {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    })
  ]).finally(() => clearTimeout(timer));
}

async function ensureApp() {
  if (appPromise) return appPromise;
  appPromise = (async () => {
    const appMod = await withTimeout(import(`${SDK_BASE}/firebase-app.js`), 12000, 'Firebase App SDK load');
    const cfg = window.CCAI_CONFIG?.firebase || HARDCODED_FIREBASE_CONFIG;
    const app = appMod.getApps().length ? appMod.getApps()[0] : appMod.initializeApp(cfg);
    return { app, appMod };
  })().catch((err) => {
    appPromise = null;
    throw err;
  });
  return appPromise;
}

async function ensureFirestore() {
  if (firestorePromise) return firestorePromise;
  firestorePromise = (async () => {
    const [{ app }, fs] = await withTimeout(
      Promise.all([ensureApp(), import(`${SDK_BASE}/firebase-firestore.js`)]),
      12000,
      'Firebase Firestore SDK load'
    );
    return { db: fs.getFirestore(app), fs };
  })().catch((err) => {
    firestorePromise = null;
    throw err;
  });
  return firestorePromise;
}

async function ensureAuth() {
  if (authPromise) return authPromise;
  authPromise = (async () => {
    const [{ app }, authMod] = await withTimeout(
      Promise.all([ensureApp(), import(`${SDK_BASE}/firebase-auth.js`)]),
      12000,
      'Firebase Auth SDK load'
    );
    const auth = authMod.getAuth(app);
    return { auth, authMod };
  })().catch((err) => {
    authPromise = null;
    throw err;
  });
  return authPromise;
}

// ── Firestore REST v1 Helpers (Works even if gstatic CDN ESM is blocked or slow) ──
function encodeFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => encodeFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v === undefined || typeof v === 'function' || k === '_source') continue;
      fields[k] = encodeFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue?.values || []).map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const out = {};
    for (const [k, v] of Object.entries(val.mapValue?.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function decodeFirestoreDoc(doc) {
  const id = String(doc.name || '').split('/').pop() || '';
  const data = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    data[k] = decodeFirestoreValue(v);
  }
  return { id, ...data };
}

async function getOptionalAuthHeader() {
  try {
    if (!currentAuthUser && authPromise) {
      const { auth } = await authPromise.catch(() => ({}));
      if (auth?.currentUser) currentAuthUser = auth.currentUser;
    }
    if (currentAuthUser && typeof currentAuthUser.getIdToken === 'function') {
      const token = await currentAuthUser.getIdToken();
      if (token) return { Authorization: `Bearer ${token}` };
    }
  } catch {
    // proceed with public API key under open testing rules
  }
  return {};
}

async function restQueryPublishedReviews() {
  const headers = {
    'Content-Type': 'application/json',
    ...(await getOptionalAuthHeader())
  };
  const url = `${FIRESTORE_REST_BASE}:runQuery?key=${encodeURIComponent(HARDCODED_FIREBASE_CONFIG.apiKey)}`;
  const body = {
    structuredQuery: {
      from: [{ collectionId: 'reviews' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'status' },
          op: 'EQUAL',
          value: { stringValue: 'published' }
        }
      },
      limit: 200
    }
  };
  const res = await withTimeout(
    fetch(url, { method: 'POST', headers, body: JSON.stringify(body) }),
    7000,
    'Firestore REST query (published reviews)'
  );
  const json = await res.json();
  if (!res.ok) throw new Error(json.error?.message || `Firestore REST query ${res.status}`);
  if (!Array.isArray(json)) return [];
  return json.filter((row) => row && row.document).map((row) => decodeFirestoreDoc(row.document));
}

async function restListCollection(colName) {
  const headers = await getOptionalAuthHeader();
  const docs = [];
  let pageToken = '';
  do {
    const url = `${FIRESTORE_REST_BASE}/${encodeURIComponent(colName)}?pageSize=200&key=${encodeURIComponent(HARDCODED_FIREBASE_CONFIG.apiKey)}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await withTimeout(fetch(url, { headers }), 7000, `Firestore REST read (${colName})`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error?.message || `Firestore REST ${res.status}`);
    for (const d of json.documents || []) {
      docs.push(decodeFirestoreDoc(d));
    }
    pageToken = json.nextPageToken || '';
  } while (pageToken);
  return docs;
}

async function restSetDoc(colName, docId, data) {
  const headers = {
    'Content-Type': 'application/json',
    ...(await getOptionalAuthHeader())
  };
  const fields = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined || typeof v === 'function' || k === '_source') continue;
    fields[k] = encodeFirestoreValue(v);
  }
  const url = `${FIRESTORE_REST_BASE}/${encodeURIComponent(colName)}/${encodeURIComponent(docId)}?key=${encodeURIComponent(HARDCODED_FIREBASE_CONFIG.apiKey)}`;
  const res = await withTimeout(
    fetch(url, { method: 'PATCH', headers, body: JSON.stringify({ fields }) }),
    8000,
    `Firestore REST write (${colName}/${docId})`
  );
  const json = await res.json();
  if (!res.ok) throw new Error(json.error?.message || `Firestore write HTTP ${res.status}`);
  return decodeFirestoreDoc(json);
}

async function restCreateDoc(colName, data) {
  const headers = {
    'Content-Type': 'application/json',
    ...(await getOptionalAuthHeader())
  };
  const fields = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined || typeof v === 'function' || k === '_source') continue;
    fields[k] = encodeFirestoreValue(v);
  }
  const url = `${FIRESTORE_REST_BASE}/${encodeURIComponent(colName)}?key=${encodeURIComponent(HARDCODED_FIREBASE_CONFIG.apiKey)}`;
  const res = await withTimeout(
    fetch(url, { method: 'POST', headers, body: JSON.stringify({ fields }) }),
    8000,
    `Firestore REST create (${colName})`
  );
  const json = await res.json();
  if (!res.ok) throw new Error(json.error?.message || `Firestore create HTTP ${res.status}`);
  return decodeFirestoreDoc(json);
}

async function restDeleteDoc(colName, docId) {
  const headers = await getOptionalAuthHeader();
  const url = `${FIRESTORE_REST_BASE}/${encodeURIComponent(colName)}/${encodeURIComponent(docId)}?key=${encodeURIComponent(HARDCODED_FIREBASE_CONFIG.apiKey)}`;
  const res = await withTimeout(fetch(url, { method: 'DELETE', headers }), 8000, `Firestore REST delete (${colName}/${docId})`);
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json.error?.message || `Firestore delete HTTP ${res.status}`);
  }
}

function sanitizeForWrite(obj) {
  const clean = {};
  for (const [k, v] of Object.entries(obj || {})) {
    if (v === undefined || typeof v === 'function' || k === '_source') continue;
    clean[k] = v;
  }
  return clean;
}

function mergeById(defaults = [], remoteDocs = [], options = {}) {
  const { includeDrafts = false, includePendingReviews = false } = options;
  const map = new Map();
  for (const item of defaults) {
    if (item && item.id) map.set(item.id, { ...item, _source: 'catalog' });
  }
  for (const remote of remoteDocs) {
    if (!remote || !remote.id) continue;
    if (remote.status === 'deleted') {
      map.delete(remote.id);
      continue;
    }
    map.set(remote.id, { ...remote, _source: 'firestore' });
  }
  let merged = Array.from(map.values());
  if (!includeDrafts) {
    merged = merged.filter((item) => !item.status || item.status === 'published');
  }
  if (!includePendingReviews && options.collectionName === 'reviews') {
    merged = merged.filter((item) => item.status === 'published');
  }
  merged.sort((a, b) => {
    const orderA = typeof a.order === 'number' ? a.order : 999;
    const orderB = typeof b.order === 'number' ? b.order : 999;
    if (orderA !== orderB) return orderA - orderB;
    return String(b.publishedAt || b.createdAt || '').localeCompare(String(a.publishedAt || a.createdAt || ''));
  });
  return merged;
}

export async function loadMergedCatalog(options = {}) {
  const { forceRefresh = false, includeDrafts = false, includePendingReviews = false } = options;

  if (!forceRefresh && !includeDrafts && !includePendingReviews) {
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Date.now() - parsed.ts < CACHE_TTL_MS && parsed.data) {
          return parsed.data;
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  const base = await loadDefaultCatalog(forceRefresh);
  const result = structuredClone(base);

  try {
    let cfgDocs = [];
    let colDocsList = [];
    const canReadAllReviews = Boolean(includePendingReviews && currentAuthUser);

    const fetchRestColumn = async (colName) => {
      if (colName === 'reviews' && !canReadAllReviews) {
        return restQueryPublishedReviews();
      }
      try {
        return await restListCollection(colName);
      } catch (err) {
        if (colName === 'reviews') return restQueryPublishedReviews();
        throw err;
      }
    };

    try {
      const { db, fs } = await ensureFirestore();
      const readColSdk = (colName) => {
        if (colName === 'reviews' && !canReadAllReviews) {
          return fs.getDocs(fs.query(fs.collection(db, 'reviews'), fs.where('status', '==', 'published')));
        }
        return fs.getDocs(fs.collection(db, colName));
      };
      const [cfgSnap, ...colSnaps] = await withTimeout(
        Promise.all([
          fs.getDocs(fs.collection(db, 'site_config')),
          ...CMS_COLLECTIONS.map((colName) => readColSdk(colName))
        ]),
        7000,
        'Firestore SDK catalog fetch'
      );
      cfgSnap.forEach((d) => cfgDocs.push({ id: d.id, ...d.data() }));
      colDocsList = colSnaps.map((snap) => {
        const rows = [];
        snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));
        return rows;
      });
    } catch {
      // Direct Firestore REST fallback so slow/blocked CDN never disconnects live CMS data
      const [cfgRes, ...colResList] = await Promise.allSettled([
        restListCollection('site_config'),
        ...CMS_COLLECTIONS.map((colName) => fetchRestColumn(colName))
      ]);
      cfgDocs = cfgRes.status === 'fulfilled' ? cfgRes.value : [];
      colDocsList = colResList.map((entry, idx) =>
        entry.status === 'fulfilled' ? entry.value : (base[CMS_COLLECTIONS[idx]] || [])
      );
    }

    const mainCfg = cfgDocs.find((d) => d.id === 'main');
    if (mainCfg) {
      result.site_config = { ...result.site_config, ...mainCfg };
    }

    CMS_COLLECTIONS.forEach((colName, idx) => {
      result[colName] = mergeById(base[colName] || [], colDocsList[idx] || [], {
        includeDrafts,
        includePendingReviews,
        collectionName: colName
      });
    });

    if (!includeDrafts && !includePendingReviews) {
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: result }));
      } catch {
        // ignore storage quota errors
      }
    }
  } catch (err) {
    console.warn('Using fast static catalog fallback:', err?.message || err);
  }

  return result;
}

export function clearCatalogCache() {
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
}

async function addAutoCollectionDoc(colName, payload) {
  const clean = {
    ...sanitizeForWrite(payload),
    createdAtIso: payload.createdAtIso || new Date().toISOString()
  };
  try {
    const { db, fs } = await ensureFirestore();
    const ref = await withTimeout(
      fs.addDoc(fs.collection(db, colName), { ...clean, createdAt: fs.serverTimestamp() }),
      8000,
      `Firestore add (${colName})`
    );
    return ref.id;
  } catch {
    const created = await restCreateDoc(colName, clean);
    return created.id;
  }
}

async function listCollectionSorted(colName) {
  let rows = [];
  try {
    const { db, fs } = await ensureFirestore();
    const snap = await withTimeout(fs.getDocs(fs.collection(db, colName)), 7000, `SDK list (${colName})`);
    snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));
  } catch {
    rows = await restListCollection(colName);
  }
  return rows.sort((a, b) => String(b.createdAtIso || b.createdAt || '').localeCompare(String(a.createdAtIso || a.createdAt || '')));
}

export async function logUserActivity(entry = {}) {
  try {
    const page = String(entry.page || (typeof window !== 'undefined' ? window.location.pathname : '/'));
    await addAutoCollectionDoc('activity_logs', {
      category: String(entry.category || 'site').slice(0, 40),
      action: String(entry.action || 'event').slice(0, 60),
      summary: String(entry.summary || '').slice(0, 320),
      page: page.slice(0, 180),
      actor: String(entry.actor || 'visitor').slice(0, 80),
      details: String(entry.details || '').slice(0, 500),
      createdAtIso: new Date().toISOString()
    });
  } catch {
    // non-blocking telemetry
  }
}

export async function logChatInteraction(entry = {}) {
  const userMessage = String(entry.userMessage || '').trim();
  const assistantReply = String(entry.assistantReply || '').trim();
  if (!userMessage) return;
  try {
    await addAutoCollectionDoc('chat_logs', {
      userMessage: userMessage.slice(0, 1200),
      assistantReply: assistantReply.slice(0, 2000),
      pagePath: String(entry.pagePath || '/').slice(0, 180),
      deepThinking: Boolean(entry.deepThinking),
      latencyMs: Number(entry.latencyMs) || 0,
      status: String(entry.status || 'ok').slice(0, 80),
      createdAtIso: new Date().toISOString()
    });
    await logUserActivity({
      category: 'chat',
      action: 'ai_chat_query',
      summary: `AI chat question: "${userMessage.slice(0, 120)}"`,
      page: entry.pagePath || '/',
      actor: 'visitor',
      details: `Latency ${Number(entry.latencyMs) || 0}ms • Deep=${Boolean(entry.deepThinking)}`
    });
  } catch {
    // non-blocking telemetry
  }
}

export async function submitLead(payload) {
  const clean = {
    name: String(payload.name || '').trim(),
    email: String(payload.email || '').trim(),
    company: String(payload.company || '').trim(),
    sector: String(payload.sector || '').trim(),
    service: String(payload.service || '').trim(),
    budget: String(payload.budget || '').trim(),
    timeline: String(payload.timeline || '').trim(),
    message: String(payload.message || '').trim(),
    sourcePage: String(payload.sourcePage || window.location.pathname),
    status: 'new',
    createdAtIso: new Date().toISOString()
  };
  const id = await addAutoCollectionDoc('leads', clean);
  logUserActivity({
    category: 'request',
    action: 'contact_lead',
    summary: `Quote request from ${clean.name} (${clean.email}) — ${clean.service || 'General'}`,
    page: clean.sourcePage,
    actor: clean.email,
    details: `${clean.budget || 'Unset budget'} • ${clean.message.slice(0, 140)}`
  });
  return id;
}

export async function submitReview(payload) {
  const clean = {
    name: String(payload.name || '').trim(),
    role: String(payload.role || '').trim(),
    company: String(payload.company || '').trim(),
    sector: String(payload.sector || '').trim(),
    service: String(payload.service || '').trim(),
    rating: Math.min(5, Math.max(1, Number(payload.rating) || 5)),
    quote: String(payload.quote || '').trim(),
    outcome: String(payload.outcome || '').trim(),
    avatarUrl: String(payload.avatarUrl || '/assets/img/favicon.svg').trim(),
    status: 'pending',
    createdAt: new Date().toISOString().slice(0, 10),
    createdAtIso: new Date().toISOString()
  };
  const id = await addAutoCollectionDoc('reviews', clean);
  logUserActivity({
    category: 'request',
    action: 'review_submit',
    summary: `New ${clean.rating}★ review submitted by ${clean.name} (pending moderation)`,
    page: '/testimonials/',
    actor: clean.name,
    details: clean.quote.slice(0, 140)
  });
  return id;
}

export async function subscribeNewsletter(email) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) throw new Error('Email is required');
  const id = await addAutoCollectionDoc('subscribers', {
    email: cleanEmail,
    sourcePage: window.location.pathname,
    createdAtIso: new Date().toISOString()
  });
  logUserActivity({
    category: 'subscriber',
    action: 'newsletter_join',
    summary: `Newsletter subscriber joined: ${cleanEmail}`,
    page: window.location.pathname,
    actor: cleanEmail
  });
  return id;
}

export async function upsertCmsDoc(colName, id, data) {
  const docId = String(id || '').trim();
  if (!docId) throw new Error('Document ID is required');
  const payload = { ...sanitizeForWrite(data), updatedAt: new Date().toISOString() };
  try {
    const { db, fs } = await ensureFirestore();
    await withTimeout(fs.setDoc(fs.doc(db, colName, docId), payload, { merge: true }), 8000, 'Firestore upsert');
  } catch {
    await restSetDoc(colName, docId, payload);
  }
  clearCatalogCache();
  if (!['activity_logs', 'chat_logs', 'subscribers'].includes(colName)) {
    logUserActivity({
      category: 'admin',
      action: 'cms_upsert',
      summary: `Saved ${colName}/${docId}`,
      page: '/admin/',
      actor: currentAuthUser?.email || 'admin-studio',
      details: String(payload.title || payload.name || payload.question || '')
    });
  }
}

export async function removeCmsDoc(colName, id, isCatalogDefault = false) {
  try {
    const { db, fs } = await ensureFirestore();
    if (isCatalogDefault) {
      await withTimeout(
        fs.setDoc(fs.doc(db, colName, id), { id, status: 'deleted', updatedAt: new Date().toISOString() }),
        8000,
        'Firestore soft-delete'
      );
    } else {
      await withTimeout(fs.deleteDoc(fs.doc(db, colName, id)), 8000, 'Firestore delete');
    }
  } catch {
    if (isCatalogDefault) {
      await restSetDoc(colName, id, { id, status: 'deleted', updatedAt: new Date().toISOString() });
    } else {
      await restDeleteDoc(colName, id);
    }
  }
  clearCatalogCache();
  if (!['activity_logs', 'chat_logs'].includes(colName)) {
    logUserActivity({
      category: 'admin',
      action: 'cms_delete',
      summary: `Deleted ${colName}/${id}`,
      page: '/admin/',
      actor: currentAuthUser?.email || 'admin-studio'
    });
  }
}

export async function seedFirestoreFromDefaults() {
  const base = await loadDefaultCatalog(true);
  let useSdk = true;
  let sdkRef = null;
  try {
    sdkRef = await ensureFirestore();
  } catch {
    useSdk = false;
  }

  const writeOne = async (col, id, payload) => {
    const clean = sanitizeForWrite(payload);
    if (useSdk && sdkRef) {
      try {
        await withTimeout(
          sdkRef.fs.setDoc(sdkRef.fs.doc(sdkRef.db, col, id), clean, { merge: true }),
          7000,
          'SDK seed'
        );
        return;
      } catch {
        useSdk = false;
      }
    }
    await restSetDoc(col, id, clean);
  };

  await writeOne('site_config', 'main', base.site_config);
  let count = 1;
  for (const colName of CMS_COLLECTIONS) {
    const items = base[colName] || [];
    for (const item of items) {
      await writeOne(colName, item.id, item);
      count += 1;
    }
  }
  clearCatalogCache();
  return count;
}

export async function loadLeads() {
  return listCollectionSorted('leads');
}

export async function loadChatLogs() {
  return listCollectionSorted('chat_logs');
}

export async function loadSubscribers() {
  return listCollectionSorted('subscribers');
}

export async function loadActivityLogs() {
  return listCollectionSorted('activity_logs');
}

export async function syncCatalogToFirestore(catalog, options = {}) {
  const { purgeMissing = true } = options;
  let useSdk = true;
  let sdkRef = null;
  try {
    sdkRef = await ensureFirestore();
  } catch {
    useSdk = false;
  }

  const writeOne = async (col, id, payload) => {
    const clean = sanitizeForWrite(payload);
    if (useSdk && sdkRef) {
      try {
        await withTimeout(
          sdkRef.fs.setDoc(sdkRef.fs.doc(sdkRef.db, col, id), clean, { merge: false }),
          7000,
          'SDK catalog sync'
        );
        return;
      } catch {
        useSdk = false;
      }
    }
    await restSetDoc(col, id, clean);
  };

  let count = 0;
  if (catalog?.site_config) {
    await writeOne('site_config', 'main', catalog.site_config);
    count += 1;
  }

  for (const colName of CMS_COLLECTIONS) {
    const incoming = Array.isArray(catalog?.[colName]) ? catalog[colName] : [];
    const keepIds = new Set();
    for (const item of incoming) {
      if (!item || !item.id) continue;
      keepIds.add(item.id);
      await writeOne(colName, item.id, item);
      count += 1;
    }
    if (purgeMissing) {
      try {
        const existing = await listCollectionSorted(colName);
        for (const docItem of existing) {
          if (docItem?.id && !keepIds.has(docItem.id)) {
            await removeCmsDoc(colName, docItem.id, false);
          }
        }
      } catch {
        // ignore purge lookup error
      }
    }
  }
  clearCatalogCache();
  logUserActivity({
    category: 'admin',
    action: 'firestore_sync',
    summary: `Synced ${count} documents from JSON catalog into Firestore`,
    page: '/admin/'
  });
  return count;
}

export async function loadAdminGithubConfig() {
  try {
    try {
      const { db, fs } = await ensureFirestore();
      const snap = await withTimeout(fs.getDoc(fs.doc(db, 'admin_secrets', 'github')), 6000, 'SDK read admin_secrets');
      if (snap.exists()) return snap.data();
    } catch {
      const docs = await restListCollection('admin_secrets');
      const found = docs.find((d) => d.id === 'github');
      if (found) return found;
    }
  } catch {
    // ignore if unset or unauthorized
  }
  return null;
}

export async function saveAdminGithubConfig(cfg) {
  const payload = {
    id: 'github',
    owner: String(cfg?.owner || '').trim(),
    repo: String(cfg?.repo || '').trim(),
    branch: String(cfg?.branch || 'main').trim() || 'main',
    token: String(cfg?.token || '').trim(),
    updatedAt: new Date().toISOString()
  };
  try {
    const { db, fs } = await ensureFirestore();
    await withTimeout(fs.setDoc(fs.doc(db, 'admin_secrets', 'github'), payload, { merge: true }), 8000, 'Save GitHub config to Firestore');
  } catch {
    await restSetDoc('admin_secrets', 'github', payload);
  }
  logUserActivity({
    category: 'admin',
    action: 'github_key_saved',
    summary: `Saved GitHub settings (${payload.owner}/${payload.repo}@${payload.branch}) to Firebase`,
    page: '/admin/'
  });
  return payload;
}

export async function clearAdminGithubConfig() {
  try {
    const { db, fs } = await ensureFirestore();
    await withTimeout(fs.deleteDoc(fs.doc(db, 'admin_secrets', 'github')), 8000, 'Clear GitHub config in Firestore');
  } catch {
    await restDeleteDoc('admin_secrets', 'github').catch(() => {});
  }
  logUserActivity({
    category: 'admin',
    action: 'github_key_cleared',
    summary: 'Cleared saved GitHub credentials from Firebase admin_secrets/github',
    page: '/admin/'
  });
}

export async function checkFirebaseConnection() {
  const result = {
    projectId: HARDCODED_FIREBASE_CONFIG.projectId,
    authDomain: HARDCODED_FIREBASE_CONFIG.authDomain,
    sdkVersion: FIREBASE_SDK_VERSION,
    restOk: false,
    sdkOk: false,
    serviceDocCount: 0,
    error: ''
  };
  try {
    const docs = await restListCollection('services');
    result.restOk = true;
    result.serviceDocCount = docs.length;
  } catch (err) {
    result.error = err?.message || String(err);
  }
  try {
    await ensureFirestore();
    result.sdkOk = true;
  } catch {
    result.sdkOk = false;
  }
  return result;
}

const REST_AUTH_STORAGE_KEY = 'aven_firebase_rest_auth_v1';

function formatAuthError(err) {
  const raw = String(err?.code || err?.message || err || '');
  if (/invalid-credential|invalid_login_credentials|wrong-password|user-not-found|invalid_password|email_not_found/i.test(raw)) {
    return 'Invalid email or password. Verify or create this user in Firebase Console -> Authentication -> Users (project-0ai).';
  }
  if (/operation-not-allowed|operation_not_allowed/i.test(raw)) {
    return 'Email/Password sign-in provider is disabled in Firebase Console -> Authentication -> Sign-in method.';
  }
  if (/invalid-email|invalid_email/i.test(raw)) {
    return 'Please enter a valid email address.';
  }
  if (/too-many-requests|too_many_attempts_try_later/i.test(raw)) {
    return 'Too many failed login attempts. Wait a moment or reset the password in Firebase Console.';
  }
  if (/user-disabled/i.test(raw)) {
    return 'This Firebase Auth user account has been disabled.';
  }
  return raw || 'Authentication failed';
}

function buildRestUser(session) {
  if (!session?.idToken || !session?.email) return null;
  return {
    email: session.email,
    uid: session.uid || '',
    _isRestAuth: true,
    async getIdToken() {
      if (Date.now() < (session.expiresAt || 0) - 60000) {
        return session.idToken;
      }
      if (!session.refreshToken) return session.idToken;
      try {
        const res = await withTimeout(
          fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(HARDCODED_FIREBASE_CONFIG.apiKey)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(session.refreshToken)}`
          }),
          8000,
          'Firebase REST token refresh'
        );
        const json = await res.json();
        if (res.ok && json.id_token) {
          session.idToken = json.id_token;
          session.refreshToken = json.refresh_token || session.refreshToken;
          session.expiresAt = Date.now() + (Number(json.expires_in) || 3600) * 1000;
          try {
            sessionStorage.setItem(REST_AUTH_STORAGE_KEY, JSON.stringify(session));
          } catch {
            // ignore storage errors
          }
        }
      } catch {
        // return latest token on transient refresh error
      }
      return session.idToken;
    }
  };
}

function loadRestSessionUser() {
  try {
    const raw = sessionStorage.getItem(REST_AUTH_STORAGE_KEY);
    if (!raw) return null;
    return buildRestUser(JSON.parse(raw));
  } catch {
    return null;
  }
}

function clearRestSession() {
  try {
    sessionStorage.removeItem(REST_AUTH_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

async function signInViaRest(email, password) {
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(HARDCODED_FIREBASE_CONFIG.apiKey)}`;
  const res = await withTimeout(
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true })
    }),
    10000,
    'Firebase REST sign-in'
  );
  const json = await res.json();
  if (!res.ok) {
    throw new Error(formatAuthError(json.error?.message || `HTTP ${res.status}`));
  }
  const session = {
    email: json.email || email,
    uid: json.localId || '',
    idToken: json.idToken,
    refreshToken: json.refreshToken || '',
    expiresAt: Date.now() + (Number(json.expiresIn) || 3600) * 1000
  };
  try {
    sessionStorage.setItem(REST_AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
  const user = buildRestUser(session);
  currentAuthUser = user;
  return { user };
}

export async function signInAdmin(email, password) {
  const cleanEmail = String(email || '').trim();
  const cleanPass = String(password || '');
  let authCtx;
  try {
    authCtx = await ensureAuth();
  } catch {
    return signInViaRest(cleanEmail, cleanPass);
  }
  try {
    const { auth, authMod } = authCtx;
    const cred = await withTimeout(
      authMod.signInWithEmailAndPassword(auth, cleanEmail, cleanPass),
      12000,
      'Firebase Auth sign-in'
    );
    clearRestSession();
    currentAuthUser = cred.user;
    return cred;
  } catch (err) {
    const msg = String(err?.code || err?.message || err || '');
    if (/timed out|network-request-failed|failed to fetch/i.test(msg)) {
      return signInViaRest(cleanEmail, cleanPass);
    }
    throw new Error(formatAuthError(err));
  }
}

export async function signOutAdmin() {
  clearRestSession();
  currentAuthUser = null;
  try {
    const { auth, authMod } = await ensureAuth();
    return await authMod.signOut(auth);
  } catch {
    return null;
  }
}

export function watchAdminAuth(cb) {
  let unsubscribe = () => {};
  const restUser = loadRestSessionUser();
  ensureAuth()
    .then(({ auth, authMod }) => {
      unsubscribe = authMod.onAuthStateChanged(auth, (u) => {
        if (u) {
          clearRestSession();
          currentAuthUser = u;
          cb(u);
        } else if (restUser) {
          currentAuthUser = restUser;
          cb(restUser);
        } else {
          currentAuthUser = null;
          cb(null);
        }
      });
    })
    .catch(() => {
      currentAuthUser = restUser;
      cb(restUser);
    });
  return () => unsubscribe();
}

export function initFirebaseAnalytics() {
  ensureApp()
    .then(async ({ app }) => {
      const mod = await import(`${SDK_BASE}/firebase-analytics.js`);
      if (await mod.isSupported()) mod.getAnalytics(app);
    })
    .catch(() => {
      // ignore if analytics is blocked by browser privacy extension
    });
}
