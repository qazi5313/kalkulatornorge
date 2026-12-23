// Kopierer fasiten for de fem kalkulatorene fra tests/cases.json inn i js/kalk-core.js
// (mellom FASIT-START og FASIT-SLUTT). Regnekjernen sjekker seg selv mot denne fasiten i
// nettleseren, og viser ingen tall hvis ett eneste svar avviker med mer enn 1 kr.
//   node tools/fasit.mjs           oppdater js/kalk-core.js
//   node tools/fasit.mjs --check   feil hvis js/kalk-core.js ikke har samme fasit som cases.json
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CORE = join(ROOT, 'js', 'kalk-core.js');
const { cases } = JSON.parse(readFileSync(join(ROOT, 'tests', 'cases.json'), 'utf8'));
const DEFAULT_YEAR = 2027;

// Netto for fast ansatt hentes fra fasiten for skattesiden (2027), ikke fra koden
const nettoFraFasit = (lonn) => {
  const c = cases.find((x) => x.page === 'skatt.html' && Number(x.set.income) === lonn && String(x.set.taxYear) === '2027' && !Number(x.set.deductions || 0));
  if (!c) throw new Error(`timelonn-frilanser: mangler skatte-fasit for ${lonn} kr i 2027`);
  return lonn - c.expect.resultTotalSkatt;
};

// Felt-id på siden -> felt i svaret fra KalkCore (abs: siden viser beløpet med minus)
const MAP = {
  'skatt.html': { f: 'skatt', args: (s) => [Number(s.income), Number(s.deductions || 0), Number(s.taxYear || DEFAULT_YEAR)],
    fields: { resultTotalSkatt: 'total', resultTrygdeavgift: 'trygdeavgift', resultNettoMaaned: 'nettoMaaned', resultPersonfradrag: 'personfradrag', resultTrinnskatt: 'trinnskatt', resultKommuneskatt: 'skattAlminnelig', resultMinstefradrag: 'minstefradrag' } },
  'brutto-netto.html': { f: 'skatt', args: (s) => [Number(s.salary), 0, Number(s.taxYear || DEFAULT_YEAR)],
    fields: { resultTotalSkatt: 'total', resultTrygdeavgift: 'trygdeavgift', resultNettoMaaned: 'nettoMaaned' } },
  'feriepenger.html': { f: 'feriepenger', args: (s) => [Number(s.salary), Number(s.rate || 0.12), Boolean(s.over60)],
    fields: { resultTotal: 'total', resultBonus: 'bonus' } },
  'sykepenger.html': { f: 'sykepenger', args: (s) => [Number(s.salary), Number(s.sickDays), s.employmentType || 'employee'],
    fields: { resultTotal: 'total', resultArbeidsgiver: 'arbeidsgiver', resultNAV: 'nav' } },
  'arbeidsgiveravgift.html': { f: 'arbeidsgiveravgift', args: (s) => [Number(s.salary), String(s.zone), Number(s.employees || 1)],
    fields: { resultTotalAGA: 'aga', resultAGA: 'agaPerAnsatt', resultTotal: 'total' } },
  'pendlerfradrag.html': { f: 'reisefradrag', args: (s) => [Number(s.distance), Number(s.workdays || 230), Number(s.extraCosts || 0)],
    fields: { resultDeduction: 'fradrag', resultSavings: 'skattesparing' } },
  'mva.html': { f: 'mva', args: (s) => [Number(s.amount), Number(s.rate) / 100, false],
    fields: { resultTotal: 'inkl' } },
  'timelonn-frilanser.html': { f: 'frilanser', args: (s) => [{ netto: nettoFraFasit(Number(s.targetSalary)), skattProsent: s.taxRate === '' ? 0 : Number(s.taxRate),
      pensjonProsent: Number(s.pensionRate), kostnader: Number(s.expenses), bufferProsent: Number(s.buffer), uker: Number(s.weeksPerYear), timerPerUke: Number(s.hoursPerWeek), year: 2027 }],
    fields: { resultNet: 'netto', resultTax: 'skatt', resultTotal: 'omsetning', resultHourlyExMva: 'timeprisEks' } },
  'stromkostnad.html': { f: 'strom', args: (s) => [{ kwh: Number(s.consumption), spot: Number(s.spotPrice), nettVar: Number(s.gridVariable), nettFast: Number(s.gridFixed),
      mva: s.region !== 'north' && s.region !== 'innsats', elavgiftFritak: s.region === 'innsats', norgespris: Boolean(s.useNorgespris), year: Number(s.year || 2027) }],
    fields: { resultTax: 'elavgift', resultMva: 'mva', resultSupport: 'stotte', resultTotal: 'total' } },
  'bilkostnad.html': { f: 'bilkostnad', args: (s) => [{ biltype: s.biltype, periode: String(s.periode), kjopspris: Number(s.kjopspris), verditapProsent: Number(s.verditap),
      km: Number(s.kmAar), forbruk: Number(s.forbruk), pris: Number(s.pris), forsikring: Number(s.forsikring), service: Number(s.service), andre: Number(s.andreKost) }],
    fields: { resultVerditap: 'verditap', resultDrivstoff: 'energi', resultAvgift: 'avgift', resultTotal: 'total' } },
  'barnebidrag.html': { f: 'barnebidrag', args: (s) => [{ alder: s.childAge, bpInntekt: Number(s.payerIncome), bmInntekt: Number(s.receiverIncome), samvaer: Number(s.custody),
      bpSamboer: s.payerHousehold === 'samboer', egneBarn: Number(s.payerKids || 0), utvidet: Boolean(s.extendedBenefit) }],
    fields: { resultNetCost: 'u', resultShare: 'andelsbelop', resultLimited: 'foerSamvaer', resultCustody: 'samvaer', resultMonthly: 'bidrag' } },
  'overtid.html': { f: 'overtid', args: (s) => [Number(s.salary), Number(s.hoursPerWeek || 37.5), Number(s.overtimeHours), Number(s.overtimeType || 40)],
    fields: { resultTotal: 'total' } }
};

const list = [];
for (const c of cases) {
  const m = MAP[c.page];
  if (!m) continue;
  if (m.f === 'skatt' && c.set.mode && c.set.mode !== 'bruttoToNetto') continue;
  const e = {};
  for (const [id, want] of Object.entries(c.expect)) {
    if (!(id in m.fields)) throw new Error(`${c.page}: feltet ${id} i cases.json mangler i tools/fasit.mjs (legg det til i MAP)`);
    e[m.fields[id]] = Math.abs(Number(want));
  }
  list.push({ f: m.f, a: m.args(c.set), e });
}

const block = '    // FASIT-START (laget av tools/fasit.mjs fra tests/cases.json – ikke rediger her)\n'
  + '    var FASIT = [\n' + list.map((x) => '        ' + JSON.stringify(x)).join(',\n') + '\n    ];\n'
  + '    // FASIT-SLUTT';
const src = readFileSync(CORE, 'utf8');
const re = /    \/\/ FASIT-START[\s\S]*?\/\/ FASIT-SLUTT/;
if (!re.test(src)) throw new Error('Fant ikke FASIT-START/FASIT-SLUTT i js/kalk-core.js');
const next = src.replace(re, block);
if (process.argv.includes('--check')) {
  if (next !== src) { console.log('✗ js/kalk-core.js har ikke samme fasit som tests/cases.json. Kjør: node tools/fasit.mjs'); process.exit(1); }
  console.log(`✓ Fasiten i js/kalk-core.js stemmer med cases.json (${list.length} svar)`);
} else {
  writeFileSync(CORE, next);
  console.log(`✓ ${list.length} fasitsvar skrevet til js/kalk-core.js`);
}
