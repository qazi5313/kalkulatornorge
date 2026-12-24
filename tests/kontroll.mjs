// Kontrolltest: alt rundt tallene, på alle tre språk.
//  1. Kanttilfeller: hver kalkulator kjøres med mange inndata (null skatt, grenser, 6G, store tall,
//     alle valg). Tallene som vises må henge sammen (delene summerer til totalen), fargelinjen må
//     summere til 100 %, og teksten må passe til tallene (f.eks. «opp til 6G» over 6G).
//  2. Knappene: PDF lastes ned, e-postteksten lages, «Kopier lenke» kopierer sidens egen adresse.
//  3. Utseende: ingen tekst renner ut av knapper eller kort, og siden kan ikke rulles sidelengs,
//     verken på mobil (360 px) eller PC (1280 px).
//  4. Pause: hvis regnekjernen ikke stemmer med fasiten, skal siden vise pausemelding og ingen tall.
// Kjør: node tests/kontroll.mjs (inngår i npm test)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT)) throw new Error('outside root');
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}/`;
const { PAGE_SLUGS, LANGS } = await import('../tools/i18n/pages.mjs');
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const context = await browser.newContext({ acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });

let failed = 0, passed = 0;
function report(name, problems) {
  if (problems.length) { failed++; console.log(`✗ ${name}\n    ${problems.slice(0, 8).join('\n    ')}${problems.length > 8 ? `\n    … og ${problems.length - 8} til` : ''}`); }
  else { passed++; console.log(`✓ ${name}`); }
}

async function open(path, { width = 1280, init } = {}) {
  const page = await context.newPage();
  await page.setViewportSize({ width, height: 900 });
  const errors = [], dialogs = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (process.env.LOCAL_LIBS && /chart\.umd/.test(u)) return route.fulfill({ path: join(process.env.LOCAL_LIBS, 'chart.js/dist/chart.umd.js'), contentType: 'text/javascript' });
    if (process.env.LOCAL_LIBS && /jspdf/.test(u)) return route.fulfill({ path: join(process.env.LOCAL_LIBS, 'jspdf/dist/jspdf.umd.min.js'), contentType: 'text/javascript' });
    return u.startsWith(base) || /jsdelivr|cdnjs/.test(u) ? route.continue() : route.abort();
  });
  if (init) await page.addInitScript(init);
  await page.goto(base + path, { waitUntil: 'load' });
  await page.evaluate(() => document.querySelectorAll('[class*=cookie],[id*=cookie]').forEach((e) => e.remove()));
  return { page, errors, dialogs };
}

async function fill(page, set) {
  for (const [id, v] of Object.entries(set)) {
    if (id === 'mode') { await page.locator(v === 'nettoToBrutto' ? '#btnNettoToBrutto' : '#btnBruttoToNetto').click(); continue; }
    const el = page.locator('#' + id);
    const kind = await el.evaluate((n) => n.tagName + ':' + (n.type || ''));
    if (kind.startsWith('SELECT')) await el.selectOption(String(v));
    else if (kind.endsWith(':checkbox')) await el.setChecked(Boolean(v));
    else await el.fill(String(v));
  }
  await page.locator('button.calc-btn').first().click();
  await page.waitForTimeout(60);
}

// Leser alle tall som vises, som { id: tall }, pluss fargelinjene og kontrollteksten
const READ = () => {
  const num = (t) => { const m = (t || '').replace(/[−–]/g, '-').replace(/[\s\u00a0\u202f]/g, '').match(/-?\d+(?:[.,]\d+)?/); return m ? Number(m[0].replace(',', '.')) : NaN; };
  const vis = (el) => el && el.offsetParent !== null && !el.closest('[hidden]');
  const v = {};
  document.querySelectorAll('.kr [id], .results-section [id]').forEach((el) => { if (vis(el) && /^(result|k|employer)/.test(el.id)) v[el.id] = num(el.textContent); });
  const bars = [...document.querySelectorAll('.kr-svar .kr-bar')].filter(vis).map((b) =>
    [...b.children].filter((i) => !i.hidden && getComputedStyle(i).display !== 'none').reduce((s, i) => s + parseFloat(i.style.width || '0'), 0));
  const text = [...document.querySelectorAll('.kr')].filter(vis).map((e) => e.innerText).join('\n');
  const sub = document.getElementById('subArbeidsgiver');
  return { v, bars, text, subAG: vis(sub) ? sub.textContent : null, paused: !!document.getElementById('kalk-pause') };
};

const near = (a, b, tol = 2) => Math.abs(a - b) <= tol;
const CHECKS = {
  'skatt.html': (r, p) => {
    const v = r.v; const e = [];
    if (!near(v.resultBrutto - v.resultTotalSkatt, v.resultNettoAar)) e.push(`brutto ${v.resultBrutto} − skatt ${v.resultTotalSkatt} ≠ netto ${v.resultNettoAar}`);
    if (!near(v.resultKommuneskatt + v.resultTrinnskatt + v.resultTrygdeavgift, v.resultTotalSkatt, 3)) e.push('skattedelene summerer ikke til skatt i alt');
    if (!near(v.kNetto, v.resultNettoAar, 1)) e.push('«Du beholder» ≠ netto');
    if (!near(v.resultNettoMaaned * 12, v.resultNettoAar, 12)) e.push('netto per måned × 12 ≠ netto i året');
    // Alminnelig inntekt kan ikke bli lavere enn 0 i kalkulatoren (skatten blir da 0)
    if (!near(Math.max(0, v.kBrutto - Math.abs(v.resultMinstefradrag) - Math.abs(v.resultEgneFradrag || 0)), v.resultAlminnelig, 3)) e.push('alminnelig inntekt ≠ brutto minus fradrag');
    return e;
  },
  'brutto-netto.html': (r, p) => {
    const v = r.v; const e = [];
    if (!near(v.resultBrutto - v.resultTotalSkatt, v.resultNettoAar)) e.push(`brutto ${v.resultBrutto} − skatt ${v.resultTotalSkatt} ≠ netto ${v.resultNettoAar}`);
    if (!near(v.resultSkattAlm + v.resultTrinnskatt + v.resultTrygdeavgift, v.resultTotalSkatt, 3)) e.push('skattedelene summerer ikke til skatt i alt');
    if (p.mode === 'nettoToBrutto' && !near(v.resultNettoAar, p.salary, 2)) e.push(`ønsket netto ${p.salary}, viste ${v.resultNettoAar}`);
    return e;
  },
  'feriepenger.html': (r, p) => {
    const v = r.v; const e = [];
    if (!near((v.kBase || 0) + (p.over60 ? v.resultBonus : 0), v.resultTotal, 1)) e.push('vanlige feriepenger + tillegg ≠ totalen');
    if (!near(v.resultTotal, p.salary * Number(p.rate) + (p.over60 ? Math.min(p.salary, 819294) * 0.023 : 0), 1)) e.push('totalen stemmer ikke med sats × grunnlag');
    return e;
  },
  'sykepenger.html': (r, p) => {
    const v = r.v; const e = [];
    if (!near((v.resultArbeidsgiver || 0) + (v.resultNAV || 0), v.resultTotal, 1)) e.push('arbeidsgiver + NAV ≠ totalen');
    if (p.employmentType === 'employee' && p.salary * 12 > 819294 && !/6G/.test(r.subAG || '')) e.push('over 6G, men arbeidsgiverraden sier ikke «6G»');
    if (p.employmentType === 'employee' && p.salary * 12 <= 819294 && /6G/.test(r.subAG || '')) e.push('under 6G, men arbeidsgiverraden sier «6G»');
    return e;
  },
  'overtid.html': (r) => {
    const v = r.v; const e = [];
    if (!near(v.kOtBase + v.kOtTillegg, v.resultTotal, 1)) e.push('vanlig lønn + tillegg ≠ totalen');
    if (!near(v.resultTimelonn + v.resultTillegg, v.resultTimeMedTillegg, 1)) e.push('timelønn + tillegg ≠ timelønn med tillegg');
    return e;
  }
};

Object.assign(CHECKS, {
  'arbeidsgiveravgift.html': (r, p) => {
    const v = r.v; const e = [];
    if (!near(v.kAgaGrunnlag + v.resultTotalAGA, v.resultTotal, 2)) e.push('lønn + avgift ≠ total lønnskostnad');
    if (!near(v.kAgaGrunnlag, p.salary * p.employees, 1)) e.push('lønn ≠ lønn × ansatte');
    if (v.resultTotalAGA > p.salary * p.employees * 0.141 + 1) e.push('avgiften er over 14,1 %');
    if (p.employees > 1 && !near(v.resultAGA * p.employees, v.resultTotalAGA, p.employees)) e.push('per ansatt × ansatte ≠ total avgift');
    return e;
  },
  'pendlerfradrag.html': (r, p) => {
    const v = r.v; const e = [];
    const bf = p.extraCosts > 3300 ? p.extraCosts : 0;
    const want = Math.max(0, Math.min(p.distance * 2 * p.workdays * 1.9 + bf, 120000) - 12000);
    if (!near(v.resultDeduction, want, 1)) e.push(`fradrag ${v.resultDeduction}, ventet ${Math.round(want)}`);
    if (!near(v.resultSavings, v.resultDeduction * 0.22, 1)) e.push('skattesparing ≠ 22 % av fradraget');
    return e;
  },
  'mva.html': (r, p) => {
    const v = r.v; const e = [];
    if (!near(v.resultTotal, p.amount * (1 + Number(p.rate) / 100), 0.01)) e.push(`pris med mva ${v.resultTotal}, ventet ${p.amount * (1 + Number(p.rate) / 100)}`);
    return e;
  },
  'stromkostnad.html': (r, p) => {
    const v = r.v; const e = [];
    const sats = { 2026: 7.13, 2027: 7.32 }[p.year];
    const parts = v.resultPower + v.resultGridVar + v.resultGridFixed + v.resultTax + v.resultEnova + v.resultMva + (v.resultSupport || 0);
    if (!near(parts, v.resultTotal, 4)) e.push(`delene ${parts} ≠ å betale ${v.resultTotal}`);
    if (!near(v.resultTax, p.region === 'innsats' ? 0 : p.consumption * sats / 100, 1)) e.push(`elavgift ${v.resultTax}, ventet ${p.region === 'innsats' ? 0 : p.consumption * sats / 100}`);
    if (p.region !== 'south' && v.resultMva !== 0) e.push('mva i Nord-Norge');
    if (p.useNorgespris && v.resultSupport) e.push('strømstønad sammen med Norgespris');
    if (!near(v.resultEnova, p.consumption / 100, 1)) e.push('Enova-påslaget er ikke 1 øre per kWh');
    return e;
  },
  'bilkostnad.html': (r, p) => {
    const v = r.v; const e = [];
    const dogn = { '2026': { elbil: 9.16, personbil: 6.52, dieselUtenFilter: 8.10 }, '2027': { elbil: 9.41, personbil: 6.70, dieselUtenFilter: 8.32 } }[p.periode];
    const k = p.biltype === 'elbil' ? 'elbil' : p.biltype === 'diesel-uten-filter' ? 'dieselUtenFilter' : 'personbil';
    if (!near(v.resultAvgift, dogn[k] * 365, 1)) e.push(`avgift ${v.resultAvgift}, ventet ${dogn[k] * 365}`);
    const parts = v.resultVerditap + v.resultDrivstoff + v.resultForsikring + v.resultAvgift + v.resultService + v.resultAndre;
    if (!near(parts, v.resultTotal, 4)) e.push(`delene ${parts} ≠ total ${v.resultTotal}`);
    if (!near(v.resultMaaned * 12, v.resultTotal, 7)) e.push('per måned × 12 ≠ per år');
    return e;
  },
  'barnebidrag.html': (r, p) => {
    const v = r.v; const e = [];
    const limit = v.resultLimited !== undefined ? v.resultLimited : v.resultShare;
    if (!near(v.resultMonthly, Math.max(0, limit + v.resultCustody), 6) || v.resultMonthly % 10 !== 0) e.push('bidrag ≠ (andel eller grense) − samværsfradrag, rundet til 10 kr');
    if (limit > p.payerIncome * 0.25 / 12 + 1) e.push('bidraget er over 25 % av inntekten');
    if (limit > v.resultNetCost * 5 / 6 + 1) e.push('bidraget er over 5/6 av underholdskostnaden');
    if (!near(v.resultYearly, v.resultMonthly * 12, 12)) e.push('per år ≠ per måned × 12');
    return e;
  },
  'timelonn-frilanser.html': (r, p) => {
    const v = r.v; const e = [];
    if (!near(v.resultNet + v.resultTax + v.resultPension + v.resultExpenses + v.resultBuffer, v.resultTotal, 3)) e.push('delene summerer ikke til omsetningen');
    if (!near(v.resultHourlyExMva * v.resultHours, v.resultTotal, v.resultHours)) e.push('timepris × timer ≠ omsetning');
    return e;
  }
});

const grid = (o) => Object.entries(o).reduce((acc, [k, vals]) => acc.flatMap((a) => vals.map((x) => ({ ...a, [k]: x }))), [{}]);
const GRIDS = {
  'skatt.html': grid({ taxYear: ['2026', '2027'], income: [1, 56000, 99650, 99651, 150000, 300000, 600000, 1100000, 3000000], deductions: [0, 40000] }),
  'brutto-netto.html': [...grid({ mode: ['bruttoToNetto'], taxYear: ['2026', '2027'], salary: [1, 99651, 450000, 2000000] }),
                        ...grid({ mode: ['nettoToBrutto'], taxYear: ['2027'], salary: [80000, 350000, 1200000] })],
  'feriepenger.html': grid({ salary: [1, 300000, 819294, 2000000], rate: ['0.102', '0.12'], over60: [false, true] }),
  'sykepenger.html': grid({ salary: [1000, 50000, 68275, 68276, 150000], sickDays: [1, 16, 17, 260], employmentType: ['employee', 'selfEmployed'] }),
  'overtid.html': grid({ salary: [20000, 55000], hoursPerWeek: [37.5, 20], overtimeHours: [0.5, 1, 37.5], overtimeType: ['40', '100'] }),
  'arbeidsgiveravgift.html': grid({ salary: [1, 600000, 24285714, 30000000], zone: ['1', '1a', '2', '3', '4', '4a', '5'], employees: [1, 3] }),
  'pendlerfradrag.html': grid({ distance: [1, 10, 27.5, 35, 300], workdays: [230, 100], extraCosts: [0, 3300, 3301] }),
  'mva.html': grid({ amount: [0.01, 100, 999999], rate: ['25', '15', '12'] }),
  'stromkostnad.html': grid({ year: ['2026', '2027'], consumption: [1, 5000, 6000], spotPrice: [0, 150], gridVariable: [30], gridFixed: [300], region: ['south', 'north', 'innsats'], useNorgespris: [false, true] }),
  'bilkostnad.html': grid({ biltype: ['elbil', 'bensin', 'diesel', 'diesel-uten-filter', 'hybrid'], periode: ['2026', '2027'], kjopspris: [1, 450000], verditap: [0, 15], kmAar: [0, 15000], forsikring: [0, 12000] }),
  'barnebidrag.html': grid({ childAge: ['0-5', '15-18'], payerIncome: [1, 300000, 550000, 2000000], payerHousehold: ['enslig', 'samboer'], payerKids: [0, 3], receiverIncome: [0, 400000], extendedBenefit: [false, true], custody: ['0', '4'] }),
  'timelonn-frilanser.html': grid({ targetSalary: [100000, 600000, 2000000], taxRate: ['', 35], expenses: [0, 100000], pensionRate: [7], buffer: [10], weeksPerYear: [46], hoursPerWeek: [30] })
};

const pagesFor = (nb) => [nb, ...(PAGE_SLUGS[nb] ? LANGS.map((l) => `${l}/${PAGE_SLUGS[nb]}`) : [])];

// 1. Kanttilfeller
for (const nb of Object.keys(GRIDS)) {
  for (const path of pagesFor(nb)) {
    const { page, errors, dialogs } = await open(path);
    const problems = [];
    for (const p of GRIDS[nb]) {
      await fill(page, p);
      const r = await page.evaluate(READ);
      const label = JSON.stringify(p);
      if (r.paused) { problems.push(`${label}: kalkulatoren gikk på pause (${await page.evaluate(() => KalkCore.kontroll.reason)})`); break; }
      const bad = r.text.match(/.{0,30}\b(NaN|Infinity|undefined|null)\b.{0,15}/);
      if (bad) problems.push(`${label}: viser «${bad[0].trim()}»`);
      r.bars.forEach((sum) => { if (Math.abs(sum - 100) > 0.5) problems.push(`${label}: fargelinjen summerer til ${sum.toFixed(1)} %`); });
      CHECKS[nb](r, p).forEach((m) => problems.push(`${label}: ${m}`));
    }
    errors.forEach((m) => problems.push('skriptfeil: ' + m));
    dialogs.forEach((m) => problems.push('uventet melding: ' + m));
    report(`${path} – ${GRIDS[nb].length} kanttilfeller`, problems);
    await page.close();
  }
}

// 2. Knappene og 3. utseende
const ONE = { 'skatt.html': { income: 600000 }, 'brutto-netto.html': { salary: 600000 }, 'feriepenger.html': { salary: 900000, over60: true },
  'sykepenger.html': { salary: 80000, sickDays: 20 }, 'overtid.html': { salary: 50000, overtimeHours: 10 },
  'arbeidsgiveravgift.html': { salary: 600000, zone: '1a', employees: 3 }, 'pendlerfradrag.html': { distance: 35, workdays: 230, extraCosts: 4000 },
  'mva.html': { amount: 1000, rate: '25' }, 'stromkostnad.html': { consumption: 1000, spotPrice: 150, gridVariable: 30, gridFixed: 300 }, 'bilkostnad.html': { kjopspris: 400000 }, 'barnebidrag.html': { payerIncome: 600000 }, 'timelonn-frilanser.html': { targetSalary: 600000 } };
for (const nb of Object.keys(ONE)) {
  for (const path of pagesFor(nb)) {
    const { page, errors } = await open(path);
    const problems = [];
    await fill(page, ONE[nb]);
    const bar = page.locator('.kr-delbar');
    const dl = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
    await bar.locator('.grp:not(.soc) .kr-btn').nth(0).click();
    const file = await dl;
    if (!file || !/\.pdf$/.test(file.suggestedFilename()) || file.suggestedFilename().length < 8) problems.push('PDF ble ikke lastet ned med et ordentlig filnavn');
    const usesMailto = await page.evaluate(() => !!window.KalkShare && /KalkShare\.email/.test(document.querySelector('.kr-delbar').innerHTML));
    let mail;
    if (usesMailto) mail = await page.evaluate(() => KalkShare.text());
    else {
      await bar.locator('.grp:not(.soc) .kr-btn').nth(1).click();
      await page.waitForTimeout(150);
      mail = await page.evaluate(() => { const ta = [...document.querySelectorAll('textarea')].find((t) => t.offsetParent !== null && t.value); return ta ? ta.value : ''; });
    }
    const answer = await page.evaluate(() => document.querySelector('.kr-big').textContent.replace(/\D/g, ''));
    await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => getComputedStyle(e).position === 'fixed' && e.offsetWidth > 300).forEach((m) => { m.style.display = 'none'; }));
    await bar.locator('[data-del="copy"]').click();
    await page.waitForTimeout(150);
    const status = (await bar.locator('.kr-status').textContent()).trim();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    const canon = await page.evaluate(() => document.querySelector('link[rel=canonical]').href);
    if (!status || clip !== canon) problems.push(`Kopier lenke: kopierte «${clip}», ventet «${canon}»`);
    const hrefs = await bar.locator('a[data-del]').evaluateAll((as) => as.map((a) => a.href));
    if (hrefs.length !== 3 || hrefs.some((h) => !h.includes(encodeURIComponent(canon)))) problems.push('delelenkene til X, Facebook og LinkedIn peker ikke til sidens egen adresse');
    if (!mail) problems.push('«Send på e-post» laget ingen tekst');
    else if (!mail.replace(/\D/g, '').includes(answer)) problems.push(`e-postteksten har ikke med svaret (${answer})`);
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(80);
      const over = await page.evaluate(() => {
        const out = [];
        if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`siden er ${document.documentElement.scrollWidth - innerWidth} px for bred`);
        document.querySelectorAll('.kr-card, .kr-card *, .calc-box').forEach((el) => {
          if (el.offsetParent === null) return;
          if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === 'visible' && el.clientWidth > 0) {
            out.push(`«${(el.innerText || el.className).trim().slice(0, 40)}» renner ut (${el.scrollWidth} > ${el.clientWidth} px)`);
          }
        });
        return [...new Set(out)];
      });
      over.forEach((m) => problems.push(`${width} px: ${m}`));
    }
    errors.forEach((m) => problems.push('skriptfeil: ' + m));
    report(`${path} – knapper og utseende`, problems);
    await page.close();
  }
}

// 4. Pause når regnekjernen ikke stemmer med fasiten
for (const path of pagesFor('brutto-netto.html')) {
  const { page } = await open(path);
  await page.evaluate(() => { KalkCore.TAX_RATES_BY_YEAR[2027].personfradrag += 1000; });
  await page.locator('#salary').fill('600000');
  await page.locator('button.calc-btn').first().click();
  await page.waitForTimeout(100);
  const r = await page.evaluate(() => ({
    pause: !!document.getElementById('kalk-pause') && document.getElementById('kalk-pause').offsetParent !== null,
    results: document.getElementById('results').offsetParent !== null,
    ok: KalkCore.kontroll.ok,
    link: (document.querySelector('#kalk-pause a') || {}).href || ''
  }));
  const problems = [];
  if (!r.pause) problems.push('pausemeldingen vises ikke');
  if (r.results) problems.push('tallene vises selv om regnekjernen ikke stemmer');
  if (r.ok) problems.push('kontrollen oppdaget ikke den feilaktige satsen');
  if (!r.link.startsWith('https://www.skatteetaten.no/')) problems.push('pausemeldingen mangler lenke til Skatteetaten');
  report(`${path} – pause ved feil i regnekjernen`, problems);
  await page.close();
}

await browser.close();
server.close();
console.log(`\nKontrolltest: ${passed} av ${passed + failed} OK`);
if (failed) { console.log('IKKE PUBLISER: kontrolltesten fant feil.'); process.exit(1); }
