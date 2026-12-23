// Lager de engelske og ukrainske sidene (/en/ og /uk/) av de norske sidene.
// Siden er nøyaktig den samme HTML-en og koden; bare tekstene byttes ut med oversettelsene i
// tools/i18n/en.json og tools/i18n/uk.json (norsk tekst -> oversettelse).
//
//   node tools/i18n/build.mjs            bygg alle sider (stopper hvis en tekst mangler oversettelse)
//   node tools/i18n/build.mjs --missing  skriv manglende tekster til tools/i18n/missing-<språk>.json
//   node tools/i18n/build.mjs --prune    bygg og fjern oversettelser av tekster som ikke finnes lenger
//   node tools/i18n/build.mjs --check    sjekk at /en/ og /uk/ er bygget fra de norske sidene slik de er nå (brukes av npm test)
//
// Endre aldri filene i /en/ og /uk/ for hånd. Endre den norske siden eller oversettelsesfila, og bygg på nytt.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { transform } from './core.mjs';
import { PAGE_SLUGS, LANGS } from './pages.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SITE = 'https://kalkulatornorge.no';
const LANG_META = {
  en: { html: 'en', og: 'en_GB' },
  uk: { html: 'uk', og: 'uk_UA' },
};
// Norsk side -> fil i /en/ og /uk/. Forsiden blir oversiktssiden /en/ og /uk/.
const BUILD = { 'index.html': 'index.html', ...PAGE_SLUGS };
const missingMode = process.argv.includes('--missing');
const checkMode = process.argv.includes('--check');
const pruneMode = process.argv.includes('--prune');
const stale = [];

function urlFor(lang, noFile) {
  return `${SITE}/${lang}/${BUILD[noFile] === 'index.html' ? '' : BUILD[noFile]}`;
}
function noUrl(noFile) {
  return noFile === 'index.html' ? `${SITE}/` : `${SITE}/${noFile}`;
}

// Lenker: oversatte sider -> samme språk, alt annet -> den norske siden (absolutt sti)
function mapHref(lang, href) {
  if (!href || /^(https?:|mailto:|tel:|#|javascript:|\/\/)/.test(href)) {
    const m = href && href.match(/^https:\/\/kalkulatornorge\.no\/([\w-]+\.html)?(#.*)?$/);
    if (m) { const f = m[1] || 'index.html'; if (BUILD[f]) return urlFor(lang, f) + (m[2] || ''); }
    return href;
  }
  const m = href.match(/^\/?([\w-]+\.html)?(#.*)?$/);
  if (m) {
    const f = m[1] || 'index.html', hash = m[2] || '';
    if (BUILD[f]) return `/${lang}/${BUILD[f] === 'index.html' ? '' : BUILD[f]}${hash}`;
    return `/${f}${hash}`;
  }
  return href.startsWith('/') ? href : '/' + href;
}

let failed = false;
for (const lang of LANGS) {
  const dictPath = join(ROOT, 'tools', 'i18n', `${lang}.json`);
  const dict = existsSync(dictPath) ? JSON.parse(readFileSync(dictPath, 'utf8')) : {};
  const missing = new Map();
  const used = new Set();
  mkdirSync(join(ROOT, lang), { recursive: true });

  for (const [noFile, out] of Object.entries(BUILD)) {
    const html = readFileSync(join(ROOT, noFile), 'utf8');
    const tr = (t) => {
      if (Object.prototype.hasOwnProperty.call(dict, t) && dict[t] !== '') { used.add(t); return dict[t]; }
      if (!missing.has(t)) missing.set(t, noFile);
      return t;
    };
    const $ = transform(html, tr, { known: new Set(Object.keys(dict)) });

    // Engelsk bruker desimalpunktum: tall som står alene i teksten (7,5 % -> 7.5 %)
    if (lang === 'en') {
      const fix = (node) => {
        for (const ch of node.children || []) {
          if (ch.type === 'text' && !/\p{L}/u.test(ch.data) && /\d,\d/.test(ch.data)) ch.data = ch.data.replace(/(\d),(\d)/g, '$1.$2');
          else if (ch.type === 'tag' && !['script', 'style'].includes(ch.name)) fix(ch);
        }
      };
      fix($('body')[0]);
    }

    // Språk, adresse og lenker
    $('html').attr('lang', LANG_META[lang].html);
    const own = urlFor(lang, noFile);
    $('link[rel="canonical"]').attr('href', own);
    $('meta[property="og:url"]').attr('content', own);
    $('meta[property="og:locale"]').remove();
    $('meta[property="og:url"]').after(`\n    <meta property="og:locale" content="${LANG_META[lang].og}">`);
    $('a[href]').each((_, el) => { el.attribs.href = mapHref(lang, el.attribs.href); });
    $('link[href], script[src], img[src]').each((_, el) => {
      for (const a of ['href', 'src']) {
        const v = el.attribs[a];
        if (v && !/^(https?:|\/|data:|#)/.test(v)) el.attribs[a] = '/' + v;
      }
    });
    // JSON-LD: sidens egen adresse og språk
    $('script[type="application/ld+json"]').each((_, el) => {
      let code = $(el).html();
      code = code.split(`"${noUrl(noFile)}"`).join(`"${own}"`);
      code = code.replace(/"inLanguage":\s*"[^"]*"/g, `"inLanguage": "${LANG_META[lang].html}"`);
      $(el).html(code);
    });

    let result = $.html();
    if (!/^<!DOCTYPE/i.test(result)) result = '<!DOCTYPE html>\n' + result;
    const target = join(ROOT, lang, out);
    if (checkMode) { if (!existsSync(target) || readFileSync(target, 'utf8') !== result) stale.push(`${lang}/${out}`); }
    else writeFileSync(target, result);
  }

  if (missing.size) {
    failed = true;
    if (missingMode) {
      const obj = Object.fromEntries([...missing].map(([k, f]) => [k, '']));
      writeFileSync(join(ROOT, 'tools', 'i18n', `missing-${lang}.json`), JSON.stringify(obj, null, 2) + '\n');
    }
    console.log(`✗ ${lang}: ${missing.size} tekster mangler oversettelse` + (missingMode ? ` (se tools/i18n/missing-${lang}.json)` : ''));
    if (!missingMode) [...missing].slice(0, 15).forEach(([t, f]) => console.log(`    ${f}: ${JSON.stringify(t).slice(0, 110)}`));
  } else {
    if (!checkMode) console.log(`✓ ${lang}: ${Object.keys(BUILD).length} sider bygget`);
  }
  const unused = Object.keys(dict).filter((k) => !used.has(k));
  if (unused.length && pruneMode && !missing.size) {
    for (const k of unused) delete dict[k];
    writeFileSync(dictPath, JSON.stringify(dict, null, 1) + '\n');
    console.log(`  fjernet ${unused.length} oversettelser som ikke brukes lenger`);
  } else if (unused.length && !missingMode) console.log(`  (${unused.length} oversettelser brukes ikke lenger; kjør med --prune for å fjerne dem)`);
}
if (checkMode) {
  if (stale.length) { console.log(`✗ Disse sidene er ikke bygget på nytt etter endringer i de norske sidene eller oversettelsene: ${stale.join(', ')}\n  Kjør: node tools/i18n/build.mjs`); process.exit(1); }
  if (!failed) console.log('✓ Engelske og ukrainske sider er oppdatert og fullt oversatt');
}
process.exit(failed && !missingMode ? 1 : 0);
