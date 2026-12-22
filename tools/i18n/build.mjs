// Lager de engelske og ukrainske sidene (/en/ og /uk/) fra tekstfilene en.mjs og uk.mjs.
// Kjør: node tools/i18n/build.mjs
// Regnestykket ligger i js/kalk-core.js (felles med de norske sidene), skjemaet i js/kalk-ui.js.
// Endre aldri de genererte filene i /en/ og /uk/ for hånd: endre tekstfila og kjør skriptet på nytt.
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import en from './en.mjs';
import uk from './uk.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SITE = 'https://kalkulatornorge.no';
const V = '20261222';

// Filnavnene i /en/ og /uk/ kommer fra PAGES i js/lang.js
import { PAGE_SLUGS } from './pages.mjs';
const NO_FILE = { skatt: 'skatt.html', bruttoNetto: 'brutto-netto.html', feriepenger: 'feriepenger.html', sykepenger: 'sykepenger.html', overtid: 'overtid.html' };
export const PAGES = Object.fromEntries(Object.entries(NO_FILE).map(([k, no]) => {
  if (!PAGE_SLUGS[no]) throw new Error(no + ' mangler i PAGES i js/lang.js');
  return [k, { no, slug: PAGE_SLUGS[no], calc: k }];
}));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (s) => String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// Ikonene hentes fra de norske sidene, så de alltid er like
import { readFile } from 'node:fs/promises';
const ICONS = {};
for (const [k, p] of Object.entries(PAGES)) {
  const html = await readFile(join(ROOT, p.no), 'utf8');
  const m = html.match(/<div class="calc-icon">\s*(<svg[\s\S]*?<\/svg>)/);
  if (!m) throw new Error('Fant ikke ikon i ' + p.no);
  ICONS[k] = m[1].replace('<svg ', '<svg aria-hidden="true" ');
}

function field(f, T) {
  const t = T.fields[f.id];
  const hint = t.hint ? `\n                <span class="form-hint"${f.id === 'salary' && f.modeHint ? ' id="salaryHint"' : ''}>${t.hint}</span>` : '';
  const labelId = f.id === 'salary' && f.modeHint ? ' id="salaryLabel"' : '';
  if (f.type === 'select') {
    const opts = f.options.map((v) => `<option value="${v}"${v === f.selected ? ' selected' : ''}>${esc(t.options[v])}</option>`).join('\n                    ');
    return `            <div class="form-group">
                <label class="form-label" for="${f.id}"${labelId}>${t.label}</label>
                <select class="form-input" id="${f.id}">
                    ${opts}
                </select>${hint}
            </div>`;
  }
  if (f.type === 'checkbox') {
    return `            <label class="checkbox-group" for="${f.id}">
                <input type="checkbox" id="${f.id}">
                <span><strong>${t.label}</strong>${t.hint ? `<br><span class="form-hint">${t.hint}</span>` : ''}</span>
            </label>`;
  }
  const attrs = Object.entries(f.attrs || {}).map(([k, v]) => ` ${k}="${v}"`).join('');
  return `            <div class="form-group">
                <label class="form-label" for="${f.id}"${labelId}>${t.label}</label>
                <input type="number" inputmode="decimal" class="form-input" id="${f.id}"${t.placeholder ? ` placeholder="${esc(t.placeholder)}"` : ''}${attrs}>${hint}
            </div>`;
}

// Skjema og resultattabell per kalkulator. Id-ene er de samme som på de norske sidene,
// slik at kalkulatortesten kan bruke samme fasit på alle språk.
const FORMS = {
  skatt: {
    fields: [
      { id: 'taxYear', type: 'select', options: ['2027', '2026'], selected: '2027' },
      { id: 'income', attrs: { min: 0, step: 1000 } },
      { id: 'deductions', attrs: { min: 0, step: 1000, value: 0 } },
    ],
    rows: [
      ['resultBrutto'], ['resultMinstefradrag', 'labelMinstefradrag'], ['resultPersonfradrag'], ['resultEgneFradrag'],
      ['resultAlminnelig'], ['resultTrinnskatt', null, 'tax-row'], ['resultKommuneskatt', null, 'tax-row'],
      ['resultTrygdeavgift', 'labelTrygdeavgift', 'tax-row'], ['resultTotalSkatt', null, 'subtotal'], ['resultProsent'],
    ],
    totals: ['resultNettoAar', 'resultNettoMaaned'],
    after: '<p class="result-note" id="resultCompare"></p>',
  },
  bruttoNetto: {
    toggle: true,
    fields: [
      { id: 'taxYear', type: 'select', options: ['2027', '2026'], selected: '2027' },
      { id: 'salary', modeHint: true, attrs: { min: 0, step: 1000 } },
    ],
    rows: [
      ['resultBrutto'], ['resultTrinnskatt', null, 'tax-row'], ['resultSkattAlm', null, 'tax-row'],
      ['resultTrygdeavgift', 'labelTrygdeavgift', 'tax-row'], ['resultTotalSkatt', null, 'subtotal'], ['resultSkatteprosent'],
    ],
    totals: ['resultNettoAar', 'resultNettoMaaned'],
  },
  feriepenger: {
    fields: [
      { id: 'salary', attrs: { min: 0, step: 1000 } },
      { id: 'rate', type: 'select', options: ['0.102', '0.12'], selected: '0.102' },
      { id: 'over60', type: 'checkbox' },
    ],
    rows: [['resultGrunnlag'], ['resultSats'], ['resultBonus', null, '', 'rowBonus'], ['resultDager']],
    totals: ['resultTotal'],
  },
  sykepenger: {
    fields: [
      { id: 'salary', attrs: { min: 0, step: 1000 } },
      { id: 'sickDays', attrs: { min: 1, max: 260, step: 1 } },
      { id: 'employmentType', type: 'select', options: ['employee', 'selfEmployed'], selected: 'employee' },
    ],
    rows: [
      ['resultAarslonn'], ['resultDagssats'], ['resultArbeidsgiver', null, '', 'rowArbeidsgiver'],
      ['resultNAV', null, '', 'rowNAV'], ['resultDager'], ['resultProsent'],
    ],
    totals: ['resultTotal'],
    after: '<p class="result-note" id="resultInfo"></p>',
  },
  overtid: {
    fields: [
      { id: 'salary', attrs: { min: 0, step: 1000 } },
      { id: 'hoursPerWeek', attrs: { min: 1, max: 50, step: 0.5, value: 37.5 } },
      { id: 'overtimeHours', attrs: { min: 0, step: 0.5 } },
      { id: 'overtimeType', type: 'select', options: ['40', '50', '100'], selected: '40' },
    ],
    rows: [['resultTimelonn'], ['resultTillegg'], ['resultTimeMedTillegg'], ['resultTimer'], ['resultProsent']],
    totals: ['resultTotal'],
  },
};

function alternates(key) {
  const p = key ? PAGES[key] : null;
  const no = p ? `${SITE}/${p.no}` : `${SITE}/`;
  const enU = p ? `${SITE}/en/${p.slug}` : `${SITE}/en/`;
  const ukU = p ? `${SITE}/uk/${p.slug}` : `${SITE}/uk/`;
  return [
    `<link rel="alternate" hreflang="nb" href="${no}">`,
    `<link rel="alternate" hreflang="en" href="${enU}">`,
    `<link rel="alternate" hreflang="uk" href="${ukU}">`,
    `<link rel="alternate" hreflang="x-default" href="${no}">`,
  ].join('\n    ');
}

function head(L, { title, description, url, key, jsonld }) {
  return `<!DOCTYPE html>
<html lang="${L.htmlLang}">
<head>
    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4100900262694764" crossorigin="anonymous"></script>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}">
    <link rel="canonical" href="${url}">
    ${alternates(key)}

    <link rel="icon" href="/favicon.ico" sizes="48x48">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="Kalkulator">
    <meta name="apple-mobile-web-app-status-bar-style" content="default">
    <link rel="manifest" href="/site.webmanifest">

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="/css/design-system.css?v=20261117">
    <link rel="stylesheet" href="/css/components.css?v=${V}">
    <link rel="stylesheet" href="/css/calculator.css?v=20261112">
    <link rel="stylesheet" href="/css/i18n.css?v=${V}">
    <script src="/js/theme.js?v=${V}"></script>
    <script src="/js/lang.js?v=${V}" defer></script>

    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:type" content="website">
    <meta property="og:url" content="${url}">
    <meta property="og:locale" content="${L.ogLocale}">
    <meta property="og:site_name" content="Kalkulatornorge.no">
${jsonld.map((j) => `    <script type="application/ld+json">\n${JSON.stringify(j, null, 2)}\n    </script>`).join('\n')}
</head>`;
}

function header(L) {
  return `    <header class="header">
        <div class="container">
            <div class="header-content">
                <a href="/${L.code}/" class="logo">
                    <div class="logo-icon">
                        <svg width="20" height="17" viewBox="0 0 18 15" fill="none" aria-hidden="true"><path d="M7 9H11V8H18V14.5C18 14.7761 17.7761 15 17.5 15H0.5C0.223858 15 0 14.7761 0 14.5V8H7V9ZM11 2V1H7V2H11ZM17.5 2C17.7761 2 18 2.22386 18 2.5V7H0V2.5C0 2.22386 0.223858 2 0.5 2H6V0H12V2H17.5Z" fill="white"/></svg>
                    </div>
                    <span class="logo-text">Kalkulatornorge.no</span>
                </a>
                <nav class="nav-links" aria-label="${esc(L.common.navLabel)}">
                    <a href="/${L.code}/" class="nav-link">${L.common.allCalcs}</a>
                    <a href="/" class="nav-link" hreflang="nb" lang="nb">${L.common.norwegianSite}</a>
                </nav>
            </div>
        </div>
    </header>`;
}

function footer(L) {
  const c = L.common;
  return `    <footer class="footer">
        <div class="container">
            <div class="footer-links">
                <a href="/${L.code}/" class="footer-link">${c.allCalcs}</a>
                <a href="/" class="footer-link" hreflang="nb">${c.norwegianSite}</a>
                <a href="/om-oss.html" class="footer-link" hreflang="nb">${c.about}</a>
                <a href="/kontakt.html" class="footer-link" hreflang="nb">${c.contact}</a>
                <a href="/personvern.html" class="footer-link" hreflang="nb">${c.privacy}</a>
            </div>
            <p class="footer-copyright">${c.copyright}</p>
        </div>
    </footer>`;
}

function calculatorPage(L, key) {
  const P = PAGES[key];
  const T = L.pages[key];
  const F = FORMS[key];
  const url = `${SITE}/${L.code}/${P.slug}`;
  const c = L.common;

  const toggle = F.toggle
    ? `            <div class="toggle-container" role="group" aria-label="${esc(T.toggleLabel)}">
                <button type="button" class="toggle-btn active" id="btn-bruttoToNetto" data-mode="bruttoToNetto" aria-pressed="true">${T.modes.bruttoToNetto}</button>
                <button type="button" class="toggle-btn" id="btn-nettoToBrutto" data-mode="nettoToBrutto" aria-pressed="false">${T.modes.nettoToBrutto}</button>
            </div>\n`
    : '';
  const rows = F.rows.map(([id, labelId, cls, rowId]) => {
    const label = T.rows[id];
    return `                        <tr${rowId ? ` id="${rowId}"` : ''}${cls ? ` class="${cls}"` : ''}${rowId === 'rowBonus' ? ' style="display:none"' : ''}>
                            <td${labelId ? ` id="${labelId}"` : ''}>${label}</td>
                            <td id="${id}">–</td>
                        </tr>`;
  }).join('\n');
  const totals = F.totals.map((id, i) => `                    <div class="${i === 0 ? 'total-left' : 'total-right'}">
                        <div class="${i === 0 ? 'total-label' : 'monthly-label'}">${T.totals[id]}</div>
                        <div class="${i === 0 ? 'total-value' : 'monthly-value'}" id="${id}">–</div>
                    </div>`).join('\n');

  const sections = T.sections.map((s) => `            <section>
                <h2>${s.h2}</h2>
                ${s.html.trim()}
            </section>`).join('\n');
  const faq = T.faq.map((f) => `                <details class="faq-item">
                    <summary>${f.q}</summary>
                    <div class="faq-answer"><p>${f.a}</p></div>
                </details>`).join('\n');
  const glossary = T.glossary ? `            <section>
                <h2>${c.glossaryTitle}</h2>
                <dl class="glossary">
${T.glossary.map(([w, d]) => `                    <dt lang="nb">${w}</dt><dd>${d}</dd>`).join('\n')}
                </dl>
            </section>` : '';
  const sources = T.sources.map((s) => `                    <li><a href="${s.href}" target="_blank" rel="noopener"${s.nb ? ' hreflang="nb"' : ''}>${s.label}</a>${s.nb ? ` <span class="src-lang">(${c.inNorwegian})</span>` : ''}${s.note ? ` – ${s.note}` : ''}</li>`).join('\n');
  const related = Object.keys(PAGES).filter((k) => k !== key).map((k) => `                <a class="related-card" href="/${L.code}/${PAGES[k].slug}">
                    <span class="related-card-icon">${ICONS[k]}</span>
                    <span class="related-card-text"><strong>${L.pages[k].card.title}</strong><span>${L.pages[k].card.text}</span></span>
                </a>`).join('\n');

  const jsonld = [
    {
      '@context': 'https://schema.org', '@type': 'WebApplication', name: strip(T.h1), description: T.description, url,
      applicationCategory: 'FinanceApplication', operatingSystem: 'Any', inLanguage: L.htmlLang,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'NOK' },
      creator: { '@type': 'Organization', name: 'Kalkulatornorge.no', url: SITE },
    },
    {
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: T.faq.map((f) => ({ '@type': 'Question', name: strip(f.q), acceptedAnswer: { '@type': 'Answer', text: strip(f.a) } })),
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: c.allCalcs, item: `${SITE}/${L.code}/` },
        { '@type': 'ListItem', position: 2, name: strip(T.h1), item: url },
      ],
    },
  ];

  const dict = { locale: L.locale, pctSpace: L.pctSpace, ...c.ui, ...(T.ui || {}) };
  return `${head(L, { title: T.title, description: T.description, url, key, jsonld })}
<body class="calc-page" data-calc="${P.calc}">
${header(L)}

    <main class="calc-container">
        <a href="/${L.code}/" class="back-link">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            ${c.back}
        </a>

        <div class="calc-header">
            <div class="calc-icon">${ICONS[key]}</div>
            <h1>${T.h1}</h1>
            <p>${T.sub}</p>
        </div>

        <div class="calc-box">
${toggle}${F.fields.map((f) => field(f, T)).join('\n')}
            <button type="button" class="calc-btn">${T.button}</button>

            <div class="results-section" id="results" aria-live="polite">
                <table class="results-table">
                    <thead>
                        <tr><th scope="col">${c.item}</th><th scope="col">${c.amount}</th></tr>
                    </thead>
                    <tbody>
${rows}
                    </tbody>
                </table>
                <div class="results-total">
${totals}
                </div>
                ${F.after || ''}
            </div>
        </div>

        <article class="i18n-content">
${sections}
${glossary}
            <section>
                <h2>${c.faqTitle}</h2>
${faq}
            </section>
            <section class="sources">
                <h2>${c.sourcesTitle}</h2>
                <ul>
${sources}
                </ul>
                <p class="disclaimer-text">${c.disclaimer}</p>
                <p><a href="/${P.no}" hreflang="nb" lang="nb">${c.readInNorwegian}</a></p>
            </section>
        </article>

        <section class="related">
            <h2>${c.relatedTitle}</h2>
            <div class="related-grid">
${related}
            </div>
        </section>
    </main>

${footer(L)}

    <script src="/js/kalk-core.js?v=${V}"></script>
    <script>window.KALK_T = ${JSON.stringify(dict)};</script>
    <script src="/js/kalk-ui.js?v=${V}"></script>
</body>
</html>
`;
}

function indexPage(L) {
  const I = L.index;
  const url = `${SITE}/${L.code}/`;
  const cards = Object.keys(PAGES).map((k) => `                <a class="related-card" href="/${L.code}/${PAGES[k].slug}">
                    <span class="related-card-icon">${ICONS[k]}</span>
                    <span class="related-card-text"><strong>${L.pages[k].card.title}</strong><span>${L.pages[k].card.text}</span></span>
                </a>`).join('\n');
  const jsonld = [{
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: I.h1, description: I.description, url, inLanguage: L.htmlLang,
    hasPart: Object.keys(PAGES).map((k) => ({ '@type': 'WebApplication', name: strip(L.pages[k].h1), url: `${url}${PAGES[k].slug}` })),
  }];
  return `${head(L, { title: I.title, description: I.description, url, key: null, jsonld })}
<body class="calc-page">
${header(L)}

    <main class="calc-container">
        <div class="calc-header">
            <h1>${I.h1}</h1>
            <p>${I.sub}</p>
        </div>
        <div class="related-grid related-grid--index">
${cards}
        </div>
        <article class="i18n-content">
${I.sections.map((s) => `            <section>
                <h2>${s.h2}</h2>
                ${s.html.trim()}
            </section>`).join('\n')}
        </article>
    </main>

${footer(L)}
</body>
</html>
`;
}

for (const L of [en, uk]) {
  await mkdir(join(ROOT, L.code), { recursive: true });
  await writeFile(join(ROOT, L.code, 'index.html'), indexPage(L));
  for (const key of Object.keys(PAGES)) {
    await writeFile(join(ROOT, L.code, PAGES[key].slug), calculatorPage(L, key));
  }
  console.log(`${L.code}: ${Object.keys(PAGES).length + 1} sider`);
}
