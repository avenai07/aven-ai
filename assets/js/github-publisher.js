// GitHub Contents & Repository Explorer Client for /admin/
// Prefers the local/worker server proxy (/api/github/* using github_tokens.txt on the server),
// and falls back to direct GitHub REST API v3 if an optional browser token is provided.
const GH_STORAGE_KEY = 'aven_gh_publisher_cfg_v2';

export const DEFAULT_GITHUB_CONFIG = {
  owner: 'avenai07',
  repo: 'aven-ai',
  branch: 'main',
  token: ''
};

let cachedProxyStatus = null;

export function loadGithubConfig() {
  try {
    const raw = localStorage.getItem(GH_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GITHUB_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      owner: String(parsed.owner || DEFAULT_GITHUB_CONFIG.owner).trim() || DEFAULT_GITHUB_CONFIG.owner,
      repo: String(parsed.repo || DEFAULT_GITHUB_CONFIG.repo).trim() || DEFAULT_GITHUB_CONFIG.repo,
      branch: String(parsed.branch || DEFAULT_GITHUB_CONFIG.branch).trim() || DEFAULT_GITHUB_CONFIG.branch,
      token: String(parsed.token || '').trim()
    };
  } catch {
    return { ...DEFAULT_GITHUB_CONFIG };
  }
}

export function saveGithubConfig(cfg, rememberToken = true) {
  const toStore = {
    owner: String(cfg.owner || DEFAULT_GITHUB_CONFIG.owner).trim() || DEFAULT_GITHUB_CONFIG.owner,
    repo: String(cfg.repo || DEFAULT_GITHUB_CONFIG.repo).trim() || DEFAULT_GITHUB_CONFIG.repo,
    branch: String(cfg.branch || DEFAULT_GITHUB_CONFIG.branch).trim() || DEFAULT_GITHUB_CONFIG.branch,
    token: rememberToken ? String(cfg.token || '').trim() : ''
  };
  localStorage.setItem(GH_STORAGE_KEY, JSON.stringify(toStore));
  cachedProxyStatus = null;
  return toStore;
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64Utf8(b64) {
  const binary = atob(String(b64 || '').replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function ghRequest(url, token, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {})
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `GitHub API error (${res.status})`);
  }
  return data;
}

function hasLocalDevProxy() {
  return (
    typeof window !== 'undefined' &&
    /^(?:localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(window.location.hostname)
  );
}

export async function getGithubProxyStatus(cfg = loadGithubConfig(), force = false) {
  if (!force && cachedProxyStatus) return cachedProxyStatus;
  if (!hasLocalDevProxy()) {
    return { connected: false, hasServerToken: false, owner: cfg.owner, repo: cfg.repo, branch: cfg.branch };
  }
  try {
    const q = new URLSearchParams({
      owner: cfg.owner || DEFAULT_GITHUB_CONFIG.owner,
      repo: cfg.repo || DEFAULT_GITHUB_CONFIG.repo,
      branch: cfg.branch || DEFAULT_GITHUB_CONFIG.branch
    });
    const res = await fetch(`/api/github/status?${q.toString()}`, {
      headers: cfg.token ? { 'x-github-token': cfg.token } : {}
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    cachedProxyStatus = data;
    return data;
  } catch {
    return { connected: false, hasServerToken: false, owner: cfg.owner, repo: cfg.repo, branch: cfg.branch };
  }
}

async function useServerProxy(cfg) {
  if (cfg.token) return false;
  const st = await getGithubProxyStatus(cfg);
  return Boolean(st?.hasServerToken);
}

export async function testGithubConnection(cfg = loadGithubConfig()) {
  const owner = (cfg.owner || DEFAULT_GITHUB_CONFIG.owner).trim();
  const repo = (cfg.repo || DEFAULT_GITHUB_CONFIG.repo).trim();
  const branch = (cfg.branch || DEFAULT_GITHUB_CONFIG.branch).trim() || 'main';
  if (!cfg.token) {
    const st = await getGithubProxyStatus({ owner, repo, branch }, true);
    if (st.connected) {
      return {
        fullName: st.fullName || `${owner}/${repo}`,
        defaultBranch: st.defaultBranch || branch,
        private: Boolean(st.private),
        viaServerToken: Boolean(st.hasServerToken)
      };
    }
    if (st.hasServerToken && st.error) throw new Error(st.error);
  }
  if (!owner || !repo || !cfg.token) {
    throw new Error('Server proxy token unavailable—enter a GitHub PAT or run node dev-server.mjs.');
  }
  const info = await ghRequest(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, cfg.token);
  return {
    fullName: info.full_name,
    defaultBranch: info.default_branch,
    private: info.private,
    viaServerToken: false
  };
}

export async function listGithubFiles(cfg = loadGithubConfig(), branchOverride = '') {
  const owner = (cfg.owner || DEFAULT_GITHUB_CONFIG.owner).trim();
  const repo = (cfg.repo || DEFAULT_GITHUB_CONFIG.repo).trim();
  const branch = (branchOverride || cfg.branch || DEFAULT_GITHUB_CONFIG.branch).trim() || 'main';

  if (await useServerProxy({ owner, repo, branch, token: cfg.token })) {
    const q = new URLSearchParams({ owner, repo, branch });
    const res = await fetch(`/api/github/tree?${q.toString()}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data.entries || [];
  }

  if (!cfg.token) throw new Error('GitHub token required to browse repo files.');
  const data = await ghRequest(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    cfg.token
  );
  return (data.tree || [])
    .filter((item) => item.path && !item.path.startsWith('.git/'))
    .map((item) => ({ path: item.path, type: item.type === 'tree' ? 'dir' : 'file', size: item.size || 0, sha: item.sha }));
}

export async function readGithubFile(cfg = loadGithubConfig(), filePath, branchOverride = '') {
  const owner = (cfg.owner || DEFAULT_GITHUB_CONFIG.owner).trim();
  const repo = (cfg.repo || DEFAULT_GITHUB_CONFIG.repo).trim();
  const branch = (branchOverride || cfg.branch || DEFAULT_GITHUB_CONFIG.branch).trim() || 'main';
  const cleanPath = String(filePath || '').replace(/^\/+/, '');
  if (!cleanPath) throw new Error('File path is required.');

  if (await useServerProxy({ owner, repo, branch, token: cfg.token })) {
    const q = new URLSearchParams({ owner, repo, branch, path: cleanPath });
    const res = await fetch(`/api/github/file?${q.toString()}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  if (!cfg.token) throw new Error('GitHub token required to read files.');
  const encodedPath = cleanPath.split('/').map(encodeURIComponent).join('/');
  const data = await ghRequest(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
    cfg.token
  );
  return {
    path: data.path,
    sha: data.sha,
    size: data.size,
    htmlUrl: data.html_url,
    content: data.encoding === 'base64' ? fromBase64Utf8(data.content) : String(data.content || '')
  };
}

export async function commitFileToGithub(cfg = loadGithubConfig(), filePath, contentString, commitMessage, shaOverride = '') {
  const owner = (cfg.owner || DEFAULT_GITHUB_CONFIG.owner).trim();
  const repo = (cfg.repo || DEFAULT_GITHUB_CONFIG.repo).trim();
  const branch = (cfg.branch || DEFAULT_GITHUB_CONFIG.branch).trim() || 'main';
  const cleanPath = String(filePath || '').replace(/^\/+/, '');
  if (!cleanPath) throw new Error('File path is required.');

  if (await useServerProxy({ owner, repo, branch, token: cfg.token })) {
    const res = await fetch('/api/github/file', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        owner,
        repo,
        branch,
        path: cleanPath,
        content: contentString,
        message: commitMessage || `chore(cms): update ${cleanPath} via Aven AI Admin`,
        ...(shaOverride ? { sha: shaOverride } : {})
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `GitHub commit failed (${res.status})`);
    return data;
  }

  if (!cfg.token) throw new Error('GitHub token required to commit changes.');
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${cleanPath
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;

  let existingSha = shaOverride || undefined;
  if (!existingSha) {
    try {
      const existing = await ghRequest(`${apiUrl}?ref=${encodeURIComponent(branch)}`, cfg.token);
      existingSha = existing.sha;
    } catch (err) {
      if (!String(err.message).toLowerCase().includes('not found')) throw err;
    }
  }

  return ghRequest(apiUrl, cfg.token, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: commitMessage || `chore(cms): update ${cleanPath} via Aven AI Admin`,
      content: toBase64Utf8(contentString),
      branch,
      ...(existingSha ? { sha: existingSha } : {})
    })
  });
}

export async function deleteGithubFile(cfg = loadGithubConfig(), filePath, commitMessage = '', shaOverride = '') {
  const owner = (cfg.owner || DEFAULT_GITHUB_CONFIG.owner).trim();
  const repo = (cfg.repo || DEFAULT_GITHUB_CONFIG.repo).trim();
  const branch = (cfg.branch || DEFAULT_GITHUB_CONFIG.branch).trim() || 'main';
  const cleanPath = String(filePath || '').replace(/^\/+/, '');
  if (!cleanPath) throw new Error('File path is required.');

  if (await useServerProxy({ owner, repo, branch, token: cfg.token })) {
    const res = await fetch('/api/github/file', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        owner,
        repo,
        branch,
        path: cleanPath,
        message: commitMessage || `chore(cms): delete ${cleanPath} via Aven AI Admin`,
        ...(shaOverride ? { sha: shaOverride } : {})
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `GitHub delete failed (${res.status})`);
    return data;
  }

  if (!cfg.token) throw new Error('GitHub token required to delete files.');
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${cleanPath
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;
  let sha = shaOverride;
  if (!sha) {
    const existing = await ghRequest(`${apiUrl}?ref=${encodeURIComponent(branch)}`, cfg.token);
    sha = existing.sha;
  }
  return ghRequest(apiUrl, cfg.token, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: commitMessage || `chore(cms): delete ${cleanPath} via Aven AI Admin`,
      sha,
      branch
    })
  });
}

export async function syncFilesToLocalDisk(files = []) {
  if (!hasLocalDevProxy()) {
    throw new Error('Local disk sync only runs when connected to the local preview server.');
  }
  const res = await fetch('/api/local/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Local sync unavailable (HTTP ${res.status})`);
  }
  return data;
}
