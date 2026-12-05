import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildSitemapXml,
  buildLlmsTxt,
  buildLlmsFullTxt,
  buildSiteIndexJson,
  buildServiceStaticHtml,
  buildExploreStaticHtml,
  buildLocationStaticHtml
} from '../assets/js/seo-generator.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'data/site-catalog.json'), 'utf8'));

function writeRel(relPath, content) {
  const full = path.join(ROOT_DIR, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

let count = 0;
for (const svc of catalog.services || []) {
  writeRel(`services/${svc.slug}/index.html`, buildServiceStaticHtml(svc, catalog));
  count += 1;
}
for (const item of catalog.explore_items || []) {
  writeRel(`explore/${item.type}/${item.slug}/index.html`, buildExploreStaticHtml(item, catalog));
  count += 1;
}
for (const loc of catalog.locations || []) {
  writeRel(`locations/${loc.slug}/index.html`, buildLocationStaticHtml(loc, catalog));
  count += 1;
}

writeRel('sitemap.xml', buildSitemapXml(catalog));
writeRel('llms.txt', buildLlmsTxt(catalog));
writeRel('llms-full.txt', buildLlmsFullTxt(catalog));
writeRel('site-index.json', buildSiteIndexJson(catalog));

console.log(`Generated ${count} static detail pages plus sitemap.xml, llms.txt, llms-full.txt, and site-index.json.`);
