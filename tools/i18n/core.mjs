// Felles logikk for å lage engelske og ukrainske sider fra de norske.
// Siden er den samme HTML-en; bare tekstene byttes ut. Alt som er tekst for leseren må ha en
// oversettelse, ellers stopper byggingen (så en ny norsk setning aldri blir stående uoversatt).
import * as cheerio from 'cheerio';
import * as acorn from 'acorn';

// Attributter som inneholder tekst for leseren
const TEXT_ATTRS = ['title', 'alt', 'placeholder', 'aria-label'];
const META_TEXT = new Set(['description', 'og:title', 'og:description', 'twitter:title', 'twitter:description', 'apple-mobile-web-app-title']);
// Nøkler i JSON-LD som aldri er tekst for leseren
const JSONLD_SKIP = new Set(['@context', '@type', '@id', 'url', 'item', 'image', 'logo', 'sameAs', 'priceCurrency', 'price',
  'applicationCategory', 'operatingSystem', 'inLanguage', 'datePublished', 'dateModified', 'contentUrl', 'thumbnailUrl']);

const norm = (s) => s.replace(/\s+/g, ' ').trim();
// Er dette en streng i et skript som en leser kan se? (ikke id-er, CSS-velgere, adresser, datoformat osv.)
export function isReadableScriptString(s) {
  const t = s.trim();
  if (!t || !/\p{L}/u.test(t)) return false;
  if (/^(https?:|mailto:|\/|#|\.|data:)/.test(t)) return false;
  // Ord som limes på et tall i teksten (" dager", " timer") er tekst for leseren selv om de er ett ord
  if (/^\s+\p{L}[\p{L}.]*\)?\s*$|^\p{L}+\s+$/u.test(s) && !/^\s*(kr|px|em|rem|vh|vw|ms|s)\s*$/.test(s)) return true;
  if (/^[\w$.-]+$/.test(t) && !/[æøåÆØÅ]/.test(t)) return false; // ett "ord" uten mellomrom: id, nøkkel, klasse
  if (/^[\w-]+(\s+[\w-]+)*$/.test(t) && /^(bold|normal|italic|helvetica|times|courier|smooth|start|center|end|auto|none|block|flex|open|active|hidden|visible)\b/.test(t)) return false;
  if (/^[\d\s.,:%()+\-–]*$/.test(t)) return false;
  if (/^(rgba?|hsla?|var)\(/.test(t)) return false;
  if (/^[\w-]+:\s*[^;]+;?(\s*[\w-]+:\s*[^;]+;?)*$/.test(t) && !/[æøåÆØÅ]/.test(t) && !/\s\w+\s\w+\s/.test(t.replace(/:[^;]*;?/g, ''))) return false; // CSS
  return true;
}

// Finn alle strenger i et skript (vanlige strenger og tekstbitene i `maler`)
export function scriptStrings(code) {
  const out = [];
  let ast;
  try { ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', ranges: true }); } catch (e) { throw new Error('Kunne ikke lese skript: ' + e.message); }
  (function walk(n) {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'Literal' && typeof n.value === 'string') out.push({ start: n.start + 1, end: n.end - 1, raw: code.slice(n.start + 1, n.end - 1), value: n.value, quote: code[n.start] });
    else if (n.type === 'TemplateElement') out.push({ start: n.start, end: n.end, raw: code.slice(n.start, n.end), value: n.value.cooked, quote: '`' });
    for (const k of Object.keys(n)) {
      if (k === 'parent') continue;
      const v = n[k];
      if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === 'string') walk(v);
    }
  })(ast);
  return out;
}

function escapeFor(quote, s) {
  if (quote === '`') return s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
  return s.replace(/\\/g, '\\\\').replace(new RegExp(quote, 'g'), '\\' + quote).replace(/\n/g, '\\n');
}

function translateJson(v, tr, key) {
  if (typeof v === 'string') return JSONLD_SKIP.has(key) || /^https?:/.test(v) ? v : tr(v, 'json');
  if (Array.isArray(v)) return v.map((x) => translateJson(x, tr, key));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, translateJson(x, tr, k)]));
  return v;
}

/**
 * Går gjennom en norsk side og kaller tr(tekst, type) for hver tekst for leseren.
 * tr returnerer oversettelsen (eller teksten selv ved innsamling). Returnerer ny HTML.
 */
export function transform(html, tr, { onScript, known } = {}) {
  const $ = cheerio.load(html, { decodeEntities: false, xml: false });

  // Tekstnoder (ikke i script/style)
  const walk = (node) => {
    for (const ch of node.children || []) {
      if (ch.type === 'text') {
        const t = norm(ch.data);
        if (t && /\p{L}/u.test(t)) {
          const lead = ch.data.match(/^\s*/)[0], trail = ch.data.match(/\s*$/)[0];
          ch.data = lead + tr(t, 'text') + trail;
        }
      } else if (ch.type === 'tag' && !['script', 'style', 'noscript'].includes(ch.name)) walk(ch);
    }
  };
  walk($.root()[0]);

  // Attributter med tekst
  $('*').each((_, el) => {
    for (const a of Object.keys(el.attribs || {})) {
      const v = el.attribs[a];
      const isText = TEXT_ATTRS.includes(a) || (a.startsWith('data-t-') || a.startsWith('data-l-')) ||
        (el.name === 'meta' && a === 'content' && META_TEXT.has(el.attribs.name || el.attribs.property));
      if (isText && v && /\p{L}/u.test(v)) el.attribs[a] = tr(norm(v), 'attr');
    }
  });

  // Skript: JSON-LD og vanlige skript
  $('script').each((_, el) => {
    const code = $(el).html();
    if (!code || !code.trim() || el.attribs.src) return;
    if ((el.attribs.type || '') === 'application/ld+json') {
      const data = JSON.parse(code);
      const out = translateJson(data, tr);
      if (onScript) onScript(out);
      $(el).html('\n' + JSON.stringify(out, null, 2) + '\n    ');
      return;
    }
    // Også ett-ords tekster (f.eks. etiketter i grafer) når oversettelsesfila har dem.
    // Pass på: legg aldri inn et ord som også brukes som nøkkel/verdi i koden (f.eks. i en if-test).
    const strings = scriptStrings(code).filter((s) => isReadableScriptString(s.value) || (known && known.has(s.value)));
    let res = code;
    for (const s of strings.sort((a, b) => b.start - a.start)) {
      const t = tr(s.value, 'script');
      if (t !== s.value) res = res.slice(0, s.start) + escapeFor(s.quote, t) + res.slice(s.end);
    }
    $(el).html(res);
  });
  return $;
}
