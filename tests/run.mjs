// Kalkulatortest: åpner hver kalkulator i en ekte nettleser, fyller inn tall,
// trykker på beregn-knappen og sammenligner resultatet med fasiten i cases.json.
// Kjør: npm test   (første gang: npm install && npx playwright install chromium)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOLERANCE = 1; // kr, for avrunding
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT)) throw new Error('outside root');
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404); res.end();
  }
});
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}/`;

// "144 183 kr" -> 144183, "−2 012 kr" -> -2012, "10,2 %" -> 10.2
function parseNumber(text) {
  const t = text.replace(/[−–]/g, '-').replace(/[\s  ]/g, '');
  const m = t.match(/-?\d+(?:[.,]\d+)?/);
  return m ? Number(m[0].replace(',', '.')) : NaN;
}

const { cases: baseCases } = JSON.parse(await readFile(join(ROOT, 'tests', 'cases.json'), 'utf8'));
// Hver fasit kjøres også på den engelske og ukrainske versjonen av siden (samme regnekjerne, samme svar)
const { PAGE_SLUGS, LANGS } = await import('../tools/i18n/pages.mjs');
const cases = baseCases.flatMap((c) => [c, ...(PAGE_SLUGS[c.page]
  ? LANGS.map((l) => ({ ...c, page: `${l}/${PAGE_SLUGS[c.page]}`, name: `${l.toUpperCase()}: ${c.name}` }))
  : [])]);
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
let failed = 0;
let checked = 0;

for (const c of cases) {
  const page = await browser.newPage();
  page.on('dialog', (d) => d.dismiss());
  // Annonser og analyse er ikke nødvendig for testen
  await page.route('**/*', (route) => {
    const u = route.request().url();
    // Uten nett (f.eks. i en sandkasse): LOCAL_LIBS=<mappe med node_modules> gir Chart.js og jsPDF lokalt
    if (process.env.LOCAL_LIBS && /chart\.umd/.test(u)) return route.fulfill({ path: join(process.env.LOCAL_LIBS, 'chart.js/dist/chart.umd.js'), contentType: 'text/javascript' });
    if (process.env.LOCAL_LIBS && /jspdf/.test(u)) return route.fulfill({ path: join(process.env.LOCAL_LIBS, 'jspdf/dist/jspdf.umd.min.js'), contentType: 'text/javascript' });
    return /googlesyndication|googletagmanager|google-analytics|doubleclick/.test(u) ? route.abort() : route.continue();
  });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  const problems = [];
  try {
    await page.goto(base + c.page, { waitUntil: 'domcontentloaded' });
    for (const [id, value] of Object.entries(c.set)) {
      const el = page.locator('#' + id);
      const tag = await el.evaluate((n) => n.tagName + ':' + (n.type || ''));
      if (tag.startsWith('SELECT')) await el.selectOption(String(value));
      else if (tag.endsWith(':checkbox')) await el.setChecked(Boolean(value));
      else await el.fill(String(value));
    }
    await page.locator('button.calc-btn').first().click();
    await page.waitForTimeout(150);
    for (const [id, want] of Object.entries(c.expect)) {
      const text = (await page.locator('#' + id).textContent()) ?? '';
      if (typeof want === 'object' && want.contains) {
        if (!text.includes(want.contains)) problems.push(`${id}: viste "${text.trim()}", ventet tekst med "${want.contains}"`);
      } else {
        const got = parseNumber(text);
        if (!(Math.abs(got - want) <= TOLERANCE)) problems.push(`${id}: viste ${text.trim() || '(tomt)'}, fasit ${want}`);
      }
    }
    // Ingen side skal noen gang vise NaN, Infinity eller undefined etter en beregning (f.eks. deling på null)
    await page.waitForTimeout(400);
    const shown = await page.evaluate(() => document.body.innerText);
    const bad = shown.match(/.{0,40}\b(NaN|Infinity|undefined)\b.{0,20}/);
    if (bad) problems.push(`siden viser «${bad[0].trim()}»`);
  } catch (e) {
    problems.push('Feil under testen: ' + e.message.split('\n')[0]);
  }
  await page.close();
  if (problems.length) {
    failed++;
    console.log(`✗ ${c.page} – ${c.name}\n    ${problems.join('\n    ')}\n    Kilde: ${c.kilde}`);
  } else {
    console.log(`✓ ${c.page} – ${c.name}`);
  }
}

// Seksjonen "Hva betyr skatten for deg?" (lønnsknappene): hver knapp må vise forskjellen
// mellom fasiten for 2026 og 2027 i cases.json, på alle språk der seksjonen finnes.
const skfPages = ['skatt.html', ...LANGS.map((l) => `${l}/${PAGE_SLUGS['skatt.html']}`)];
const fasitTotal = (inc, year) => baseCases.find((c) => c.page === 'skatt.html' && Number(c.set.income) === inc
  && String(c.set.taxYear) === String(year) && !Number(c.set.deductions || 0))?.expect.resultTotalSkatt;
const digits = (t) => Number(String(t).replace(/[^\d]/g, ''));
for (const p of skfPages) {
  const page = await browser.newPage();
  await page.route('**/*', (route) => (/googlesyndication|googletagmanager|google-analytics|doubleclick/.test(route.request().url()) ? route.abort() : route.continue()));
  await page.goto(base + p, { waitUntil: 'domcontentloaded' });
  if (await page.locator('.skf').count() === 0) { await page.close(); continue; }
  const values = await page.locator('input[name="skf-lonn"]').evaluateAll((els) => els.map((e) => Number(e.value)));
  for (const v of values) {
    const problems = [];
    const a = fasitTotal(v, 2026), b = fasitTotal(v, 2027);
    if (a === undefined || b === undefined) problems.push(`mangler fasit for ${v} kr (2026 og 2027) i cases.json`);
    else {
      await page.locator(`input[name="skf-lonn"][value="${v}"] + span`).click();
      const month = digits(await page.locator('[data-skf="answer"] strong').textContent());
      const legend = (await page.locator('[data-skf="legend"] b').allTextContents()).map(digits);
      if (month !== Math.round(Math.abs(a - b) / 12)) problems.push(`per måned viste ${month}, fasit ${Math.round(Math.abs(a - b) / 12)}`);
      if (Math.abs(legend[0] - (v - b)) > TOLERANCE) problems.push(`"du beholder" viste ${legend[0]}, fasit ${v - b}`);
      if (Math.abs(legend.reduce((x, y) => x + y, 0) - v) > 2) problems.push('delene summerer ikke til lønna');
    }
    if (problems.length) { failed++; console.log(`✗ ${p} – lønnsknapp ${v} kr\n    ${problems.join('\n    ')}`); }
    else console.log(`✓ ${p} – lønnsknapp ${v} kr`);
    checked++;
  }
  await page.close();
}

await browser.close();
server.close();
console.log(`\n${cases.length + checked - failed} av ${cases.length + checked} tester OK`);
if (failed) {
  console.log('IKKE PUBLISER: minst én kalkulator viser feil tall.');
  process.exit(1);
}
