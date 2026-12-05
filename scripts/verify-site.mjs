import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walkHtmlFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'firebase', 'workers', 'scripts'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtmlFiles(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const htmlFiles = walkHtmlFiles(ROOT_DIR);
const failures = [];
let checkedLinks = 0;

for (const file of htmlFiles) {
  const rel = path.relative(ROOT_DIR, file).replace(/\\/g, '/');
  const html = fs.readFileSync(file, 'utf8');

  if (html.includes('nvapi-') || html.includes('github_pat_')) {
    failures.push(`${rel}: contains leaked key pattern!`);
  }
  const h1Matches = html.match(/<h1[\s>]/gi) || [];
  if (h1Matches.length !== 1) {
    failures.push(`${rel}: expected 1 <h1>, found ${h1Matches.length}`);
  }
  if (!/<title>[^<]+<\/title>/i.test(html)) {
    failures.push(`${rel}: missing non-empty <title>`);
  }
  if (!rel.startsWith('admin/') && rel !== '404.html' && !rel.endsWith('detail.html')) {
    if (!/<meta\s+name="description"\s+content="[^"]+"/i.test(html)) {
      failures.push(`${rel}: missing <meta name="description">`);
    }
  }

  // Validate JSON-LD scripts parse cleanly
  const ldMatches = html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi);
  for (const m of ldMatches) {
    try {
      JSON.parse(m[1]);
    } catch (err) {
      failures.push(`${rel}: invalid JSON-LD (${err.message})`);
    }
  }

  // Check local href / src targets exist (supports both root / and depth-relative paths)
  const attrMatches = html.matchAll(/(?:href|src)="([^"#]+)"/gi);
  for (const m of attrMatches) {
    const rawUrl = m[1].trim();
    if (!rawUrl || /^(?:https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(rawUrl)) continue;
    const cleanUrl = rawUrl.split('?')[0].split('#')[0];
    if (!cleanUrl || cleanUrl.startsWith('/api/')) continue;
    checkedLinks += 1;
    let direct;
    if (cleanUrl.startsWith('/')) {
      direct = path.join(ROOT_DIR, cleanUrl.replace(/^\/+/, ''));
    } else {
      direct = path.resolve(path.dirname(file), cleanUrl);
    }
    const dirIndex = path.join(direct, 'index.html');
    if (!fs.existsSync(direct) && !fs.existsSync(dirIndex)) {
      failures.push(`${rel}: broken internal path ${rawUrl}`);
    }
  }
}

for (const reqFile of ['robots.txt', 'sitemap.xml', 'llms.txt', 'llms-full.txt', 'site-index.json', 'data/site-catalog.json']) {
  if (!fs.existsSync(path.join(ROOT_DIR, reqFile))) {
    failures.push(`Missing required manifest: ${reqFile}`);
  }
}

console.log(`Checked ${htmlFiles.length} HTML files and ${checkedLinks} internal links.`);
if (failures.length) {
  console.error('VERIFICATION FAILURES:');
  failures.forEach((f) => console.error(' -', f));
  process.exit(1);
}
console.log('ALL STATIC HTML, SEO, JSON-LD, LINK, AND SECRET CHECKS PASSED.');
