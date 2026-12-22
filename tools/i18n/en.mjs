// English text for /en/. Numbers in the text must match tests/cases.json.
// Norwegian words that people see on their papers (skattekort, trinnskatt ...) are kept and explained.
const SKATT_NO = 'https://www.stortinget.no/no/Saker-og-publikasjoner/Vedtak/Vedtak/Sak/?p=200450';
const REGJ_2027 = 'https://www.regjeringen.no/no/tema/okonomi-og-budsjett/skatter-og-avgifter/skatte-og-avgiftssatser/skattesatser-2027/id3173438/';

export default {
  code: 'en',
  htmlLang: 'en',
  locale: 'en-GB',
  pctSpace: false,
  ogLocale: 'en_GB',

  common: {
    navLabel: 'Main menu',
    allCalcs: 'All calculators',
    norwegianSite: 'Norsk',
    back: 'Back to all calculators',
    item: 'Item',
    amount: 'Amount',
    glossaryTitle: 'Norwegian words you will meet',
    faqTitle: 'Questions and answers',
    sourcesTitle: 'Sources',
    inNorwegian: 'in Norwegian',
    relatedTitle: 'Other calculators in English',
    readInNorwegian: 'Les denne siden på norsk',
    about: 'About us (Norwegian)',
    contact: 'Contact',
    privacy: 'Privacy (Norwegian)',
    copyright: '© 2026 Kalkulatornorge.no – free calculators for work and life in Norway',
    disclaimer: 'The calculators give an estimate. They are not personal tax, legal or financial advice. For your own tax, check your tax card (skattekort) and tax return (skattemelding) at skatteetaten.no.',
    ui: {
      invalidIncome: 'Please enter a valid annual income.',
      invalidAmount: 'Please enter a valid amount.',
      invalidBasis: 'Please enter a valid holiday pay basis.',
      invalidSalary: 'Please enter a valid monthly salary.',
      invalidDays: 'Please enter between 1 and 260 sick days.',
      invalidHours: 'Please enter the number of overtime hours.',
    },
  },

  index: {
    title: 'Norwegian Calculators in English – Tax, Salary, Holiday Pay and Sick Pay',
    description: 'Free calculators in English for working in Norway: income tax 2027, salary after tax, holiday pay (feriepenger), sick pay (sykepenger) and overtime. Same numbers as the Norwegian site.',
    h1: 'Norwegian calculators in English',
    sub: 'Tax, salary, holiday pay, sick pay and overtime in Norway, with the official rates',
    sections: [
      {
        h2: 'Same calculators, same numbers',
        html: `<p>These are the same calculators as on our Norwegian site. They use the same rates and the same code, and every result is tested against an answer key worked out by hand from official sources: the Storting's tax decision, the Norwegian Tax Administration (Skatteetaten) and NAV.</p>
                <p>The rest of the site is in Norwegian. You can switch language at any time with the globe button at the top of the page.</p>`,
      },
    ],
  },

  pages: {
    skatt: {
      title: 'Norway Tax Calculator 2027 and 2026 – Income Tax and Net Salary',
      description: 'Calculate Norwegian income tax for 2027 and 2026 with the rates adopted by the Storting. A salary of 600 000 kr gives 140 833 kr in tax in 2027 and 38 264 kr net per month.',
      h1: 'Norway tax calculator 2027 and 2026',
      sub: 'Income tax and net salary with the rates the Storting adopted · Updated <time datetime="2026-12-22">22 December 2026</time>',
      button: 'Calculate tax',
      card: { title: 'Tax calculator', text: 'Income tax and net salary for 2027 and 2026.' },
      fields: {
        taxYear: { label: 'Income year', hint: 'The 2027 rates apply from 1 January 2027. Choose 2026 for this year’s income and the tax return next spring.', options: { 2027: '2027', 2026: '2026' } },
        income: { label: 'Gross annual income (kr)', placeholder: 'e.g. 550000' },
        deductions: { label: 'Your own deductions on top of the standard deduction (kr)', placeholder: 'Optional', hint: 'For example interest on loans, trade union fees or the commuter deduction.' },
      },
      rows: {
        resultBrutto: 'Gross income',
        resultMinstefradrag: 'Standard deduction (minstefradrag)',
        resultPersonfradrag: 'Personal allowance (personfradrag)',
        resultEgneFradrag: 'Your own deductions',
        resultAlminnelig: 'Ordinary income (alminnelig inntekt)',
        resultTrinnskatt: 'Bracket tax (trinnskatt)',
        resultKommuneskatt: 'Tax on ordinary income (22%)',
        resultTrygdeavgift: 'National insurance contribution (trygdeavgift)',
        resultTotalSkatt: 'Total tax',
        resultProsent: 'Tax as a share of gross income',
      },
      totals: { resultNettoAar: 'Net income per year', resultNettoMaaned: 'Per month' },
      ui: {
        minstefradragLabel: 'Standard deduction (minstefradrag, {rate}, max {max})',
        trygdeavgiftLabel: 'National insurance contribution (trygdeavgift, {rate})',
        compareLess: 'That is {amount} less tax than with the {year} rates for the same income.',
        compareMore: 'That is {amount} more tax than with the {year} rates for the same income.',
      },
      sections: [
        {
          h2: 'How income tax works in Norway',
          html: `<p>If you live and work in Norway, your tax on salary is made up of three parts:</p>
                <ul>
                    <li><strong>22% tax on ordinary income.</strong> Ordinary income (<span lang="nb">alminnelig inntekt</span>) is your gross income minus deductions. Everyone gets a standard deduction (<span lang="nb">minstefradrag</span>) of 46% of salary, up to a maximum, and a personal allowance (<span lang="nb">personfradrag</span>) that is tax free.</li>
                    <li><strong>Bracket tax (<span lang="nb">trinnskatt</span>).</strong> A progressive tax on your gross income, with five steps. You only pay the higher rate on the part of your income that is above each threshold.</li>
                    <li><strong>National insurance contribution (<span lang="nb">trygdeavgift</span>).</strong> 7.5% of gross salary in 2027 (7.6% in 2026). You pay nothing if your income is 99 650 kr or less, and the contribution is never more than 25% of the income above that limit.</li>
                </ul>
                <p>The calculator applies to salary for people who are tax resident in Norway (tax class 1). It does not include the Finnmark deduction, the deduction for young workers, wealth tax, or tax on pensions and self-employed income.</p>`,
        },
        {
          h2: 'Tax rates for 2027 and 2026',
          html: `<table class="rate-table">
                    <thead><tr><th scope="col">Rate or limit</th><th scope="col">2026</th><th scope="col">2027</th></tr></thead>
                    <tbody>
                        <tr><th scope="row">Tax on ordinary income</th><td>22%</td><td>22%</td></tr>
                        <tr><th scope="row">Personal allowance</th><td>114 540 kr</td><td>121 155 kr</td></tr>
                        <tr><th scope="row">Standard deduction, max</th><td>95 700 kr</td><td>99 550 kr</td></tr>
                        <tr><th scope="row">National insurance, salary</th><td>7.6%</td><td>7.5%</td></tr>
                        <tr><th scope="row">Bracket tax step 1 (1.7%)</th><td>over 226 100 kr</td><td>over 235 150 kr</td></tr>
                        <tr><th scope="row">Step 2 (4.0%)</th><td>over 318 300 kr</td><td>over 331 050 kr</td></tr>
                        <tr><th scope="row">Step 3 (13.7%)</th><td>over 725 050 kr</td><td>over 754 050 kr</td></tr>
                        <tr><th scope="row">Step 4</th><td>16.8% over 980 100 kr</td><td>16.9% over 1 019 300 kr</td></tr>
                        <tr><th scope="row">Step 5</th><td>17.8% over 1 467 200 kr</td><td>17.9% over 1 525 900 kr</td></tr>
                    </tbody>
                </table>
                <p>Example: with a salary of 600 000 kr you pay <span class="num">140 833 kr</span> in tax in 2027, which leaves <span class="num">38 264 kr</span> per month. With the 2026 rates the same salary gives <span class="num">144 183 kr</span> in tax.</p>`,
        },
      ],
      glossary: [
        ['skattekort', 'Tax card. Your employer uses it to deduct tax from your salary. You find it at skatteetaten.no.'],
        ['skattemelding', 'Tax return. You check it and correct it in spring, for the year before.'],
        ['trinnskatt', 'Bracket tax: a progressive tax on gross income.'],
        ['trygdeavgift', 'National insurance contribution, which pays for the national insurance scheme (folketrygden).'],
        ['minstefradrag', 'Standard deduction, given automatically.'],
        ['personfradrag', 'Personal allowance: an amount everyone can earn tax free.'],
      ],
      faq: [
        { q: 'How much tax do I pay on 600 000 kr in Norway?', a: 'In 2027 you pay 140 833 kr in total, about 23.5% of your salary. That leaves 38 264 kr per month. In 2026 the same salary gives 144 183 kr in tax.' },
        { q: 'When do the 2027 rates start?', a: 'On 1 January 2027. Your employer uses your 2027 tax card from your first salary in January. The tax card has been available at skatteetaten.no since 15 December 2026.' },
        { q: 'Is the tax different for foreigners working in Norway?', a: 'Your tax depends on your tax card, not your citizenship. If you have an ordinary tax card, this calculator shows your tax. If you work in Norway for a short time, you may be taxed under the PAYE scheme (kildeskatt) instead, which uses a flat rate. Skatteetaten tells you which applies to you.' },
        { q: 'Why does my payslip show a different amount each month?', a: 'The calculator shows net income per year divided by 12. On real payslips, tax is usually spread over 10.5 months: no tax deduction in June, when holiday pay is paid, and half tax in December.' },
      ],
      sources: [
        { href: SKATT_NO, label: 'Stortinget: decision on taxes and duties for 2027', nb: true, note: 'the adopted rates' },
        { href: REGJ_2027, label: 'Regjeringen: tax rates 2027', nb: true },
        { href: 'https://www.skatteetaten.no/satser/trinnskatt/', label: 'Skatteetaten: bracket tax rates', nb: true },
        { href: 'https://www.skatteetaten.no/en/person/taxes/tax-calculator/', label: 'Skatteetaten: tax calculator in English' },
      ],
    },

    bruttoNetto: {
      title: 'Gross to Net Salary Calculator Norway 2027 – Salary After Tax',
      description: 'See your salary after tax in Norway per month, or the gross salary you need for a net amount. 2027 and 2026 rates: 500 000 kr gives 32 722 kr net per month in 2027.',
      h1: 'Salary after tax: gross to net',
      sub: 'Your net salary per month, or the gross salary you need for a net amount · 2027 and 2026 rates',
      button: 'Calculate',
      toggleLabel: 'What do you want to calculate?',
      modes: { bruttoToNetto: 'Gross → net', nettoToBrutto: 'Net → gross' },
      card: { title: 'Gross to net salary', text: 'What you get paid each month after tax.' },
      fields: {
        taxYear: { label: 'Income year', hint: 'The 2027 rates apply from 1 January 2027.', options: { 2027: '2027', 2026: '2026' } },
        salary: { label: 'Gross annual salary (kr)', placeholder: 'e.g. 500000', hint: 'Your salary per year before tax' },
      },
      rows: {
        resultBrutto: 'Gross salary',
        resultTrinnskatt: 'Bracket tax (trinnskatt)',
        resultSkattAlm: 'Tax on ordinary income (22%)',
        resultTrygdeavgift: 'National insurance contribution (trygdeavgift)',
        resultTotalSkatt: 'Total tax',
        resultSkatteprosent: 'Tax as a share of gross salary',
      },
      totals: { resultNettoAar: 'Net salary per year', resultNettoMaaned: 'Per month' },
      ui: {
        trygdeavgiftLabel: 'National insurance contribution (trygdeavgift, {rate})',
        grossLabel: 'Gross annual salary (kr)',
        grossHint: 'Your salary per year before tax',
        netLabel: 'Net annual salary you want (kr)',
        netHint: 'What you want paid out per year after tax',
      },
      sections: [
        {
          h2: 'From gross to net salary in Norway',
          html: `<p>Gross salary (<span lang="nb">bruttolønn</span>) is your salary before tax. Net salary (<span lang="nb">nettolønn</span>) is what you get paid. The calculator uses the standard deduction and personal allowance that everyone gets, and the tax rates for 2027 or 2026. It does not include your own deductions, such as interest on loans. Use the <a href="/en/tax-calculator.html">tax calculator</a> for that.</p>
                <p>Examples for 2027: a gross salary of 500 000 kr gives <span class="num">107 333 kr</span> in tax and <span class="num">32 722 kr</span> net per month. A salary of 750 000 kr gives <span class="num">191 083 kr</span> in tax and <span class="num">46 576 kr</span> per month.</p>`,
        },
        {
          h2: 'Net to gross: what salary should you ask for?',
          html: `<p>Choose <strong>Net → gross</strong> and enter the amount you want paid out per year. The calculator finds the gross salary that gives exactly that net amount with the chosen year’s rates. This is useful when you compare job offers or negotiate salary.</p>`,
        },
      ],
      glossary: [
        ['bruttolønn', 'Gross salary, before tax.'],
        ['nettolønn', 'Net salary, what you get paid.'],
        ['tabelltrekk', 'Tax deduction from a table on your tax card. Most employees have this.'],
        ['skattekort', 'Tax card. Your employer uses it to deduct tax from your salary.'],
      ],
      faq: [
        { q: 'What is 500 000 kr after tax in Norway?', a: 'In 2027, 500 000 kr gives 107 333 kr in tax, so you keep 392 667 kr a year, or 32 722 kr per month. With the 2026 rates the tax is 110 583 kr.' },
        { q: 'Why is my payslip in June and December different?', a: 'With the normal tax table, tax is spread over 10.5 months. In June there is usually no tax deduction, and in December you pay half tax. The ordinary months are therefore a little lower than the average this calculator shows.' },
        { q: 'Does the calculator include holiday pay?', a: 'No. Enter your salary including holiday pay if you want the whole year. Holiday pay is taxable income in the same way as salary.' },
      ],
      sources: [
        { href: SKATT_NO, label: 'Stortinget: decision on taxes and duties for 2027', nb: true },
        { href: REGJ_2027, label: 'Regjeringen: tax rates 2027', nb: true },
        { href: 'https://www.skatteetaten.no/satser/trygdeavgift/', label: 'Skatteetaten: national insurance contribution', nb: true },
      ],
    },

    feriepenger: {
      title: 'Holiday Pay Calculator Norway (feriepenger) – 10.2% and 12%',
      description: 'Calculate holiday pay (feriepenger) in Norway: 10.2% by law or 12% with five weeks’ holiday, and the extra 2.3% for workers over 60. 500 000 kr gives 51 000 kr at 10.2%.',
      h1: 'Holiday pay calculator (feriepenger)',
      sub: 'Holiday pay under the Norwegian Holiday Act, with the extra 2.3% for workers over 60',
      button: 'Calculate holiday pay',
      card: { title: 'Holiday pay (feriepenger)', text: '10.2% or 12%, and the extra for over 60.' },
      fields: {
        salary: { label: 'Holiday pay basis (kr)', placeholder: 'e.g. 500000', hint: 'Usually your salary last year, the year you earned the holiday pay.' },
        rate: { label: 'Holiday pay rate', options: { '0.102': '10.2% – 4 weeks and 1 day (the law)', '0.12': '12% – 5 weeks (collective agreement)' } },
        over60: { label: 'I am over 60 (extra 2.3%)', hint: 'Workers who turn 60 during the holiday year get an extra week of holiday.' },
      },
      rows: {
        resultGrunnlag: 'Holiday pay basis',
        resultSats: 'Rate',
        resultBonus: 'Extra for over 60 (2.3%, up to 6G)',
        resultDager: 'Holiday',
      },
      totals: { resultTotal: 'Holiday pay' },
      ui: { weeks4: '4 weeks and 1 day', weeks5: '5 weeks' },
      sections: [
        {
          h2: 'How holiday pay works in Norway',
          html: `<p>In Norway you earn holiday pay (<span lang="nb">feriepenger</span>) in one year and get it paid the next, usually in June. It replaces your salary while you are on holiday.</p>
                <ul>
                    <li><strong>10.2%</strong> of the basis is the minimum in the Holiday Act (<span lang="nb">ferieloven</span> § 10). It goes with 4 weeks and 1 day of holiday.</li>
                    <li><strong>12%</strong> is common when a collective agreement gives five weeks’ holiday.</li>
                    <li><strong>Over 60:</strong> an extra 2.3% for the extra holiday week. The employer can calculate this extra on a basis of up to 6G, which is 819 294 kr from 1 May 2026, unless an agreement gives more.</li>
                </ul>
                <p>Examples: a basis of 500 000 kr gives <span class="num">51 000 kr</span> at 10.2% and <span class="num">60 000 kr</span> at 12%. A worker over 60 with a basis of 900 000 kr at 10.2% gets <span class="num">91 800 kr</span> plus <span class="num">18 844 kr</span> extra, in total <span class="num">110 644 kr</span>.</p>`,
        },
      ],
      glossary: [
        ['feriepenger', 'Holiday pay.'],
        ['feriepengegrunnlag', 'The basis for holiday pay: mostly salary earned in the previous year.'],
        ['opptjeningsår', 'The year you earn the holiday pay. It is paid the year after.'],
        ['ferieloven', 'The Holiday Act.'],
        ['G (grunnbeløpet)', 'The basic amount in the national insurance scheme: 136 549 kr from 1 May 2026.'],
      ],
      faq: [
        { q: 'When is holiday pay paid?', a: 'Holiday pay is paid the year after you earned it. Most employers pay it in June, before the summer holiday.' },
        { q: 'Do I get holiday pay in my first year in Norway?', a: 'In your first year of work you have not yet earned holiday pay, so holiday weeks may be unpaid. The holiday pay you earn this year is paid next year.' },
        { q: 'Is holiday pay taxed?', a: 'Yes, holiday pay is taxable income. But with the normal tax table there is usually no tax deduction in June, the month holiday pay is paid.' },
      ],
      sources: [
        { href: 'https://lovdata.no/dokument/NL/lov/1988-04-29-21', label: 'Lovdata: the Holiday Act (ferieloven)', nb: true, note: '§ 5 and § 10' },
        { href: 'https://www.arbeidstilsynet.no/en/working-conditions/holiday/', label: 'Arbeidstilsynet: holiday' },
        { href: 'https://www.skatteetaten.no/bedrift-og-organisasjon/arbeidsgiver/a-meldingen/siste-fra-a-ordningen/oppdatert-grunnbelop-i-folketrygden-fra-1.-mai-2026/', label: 'Skatteetaten: new basic amount from 1 May 2026', nb: true, note: '6G = 819 294 kr' },
        { href: 'https://www.nav.no/grunnbelopet', label: 'NAV: the basic amount (G)', nb: true },
      ],
    },

    sykepenger: {
      title: 'Sick Pay Calculator Norway (sykepenger) – Employer and NAV',
      description: 'Calculate sick pay (sykepenger) in Norway: 100% of salary up to 6G for employees, paid by the employer for 16 days and then by NAV. Self-employed get 80% from day 17.',
      h1: 'Sick pay calculator (sykepenger)',
      sub: 'How much you get when you are on sick leave, and who pays: your employer or NAV',
      button: 'Calculate sick pay',
      card: { title: 'Sick pay (sykepenger)', text: 'What you get, and what the employer and NAV pay.' },
      fields: {
        salary: { label: 'Monthly salary before tax (kr)', placeholder: 'e.g. 50000' },
        sickDays: { label: 'Number of sick days', placeholder: 'e.g. 10', hint: 'Working days you are off sick (1–260).' },
        employmentType: { label: 'Employment', options: { employee: 'Employee', selfEmployed: 'Self-employed (no extra insurance)' } },
      },
      rows: {
        resultAarslonn: 'Basis (annual salary, max 6G)',
        resultDagssats: 'Daily rate',
        resultArbeidsgiver: 'Paid by employer',
        resultNAV: 'Paid by NAV',
        resultDager: 'Paid days',
        resultProsent: 'Share of salary covered',
      },
      totals: { resultTotal: 'Total sick pay' },
      ui: {
        days: '{n} days',
        max6G: '(max 6G)',
        employeeInfo: 'Your employer pays the first 16 days. NAV pays from day 17.',
        selfInfo: 'Self-employed get no sick pay for the first 16 days, and 80% from day 17.',
        selfFirst16: 'Self-employed get no sick pay for the first 16 days.',
      },
      sections: [
        {
          h2: 'How sick pay works in Norway',
          html: `<p>Sick pay (<span lang="nb">sykepenger</span>) replaces your salary when you cannot work because you are ill.</p>
                <ul>
                    <li><strong>Employees</strong> get 100% of their salary up to 6G, which is 819 294 kr a year from 1 May 2026. Your employer pays the first 16 days (the employer period, <span lang="nb">arbeidsgiverperioden</span>). After that, NAV pays.</li>
                    <li><strong>Above 6G</strong> NAV pays no more. Some employers pay full salary anyway; check your contract or collective agreement.</li>
                    <li><strong>Self-employed</strong> get no sick pay for the first 16 days, and 80% after that, unless they have bought extra insurance from NAV.</li>
                </ul>
                <p>The calculator uses a daily rate of the basis divided by 260. Example: an employee with 50 000 kr a month who is off sick for 20 days gets <span class="num">36 923 kr</span> from the employer and <span class="num">9 231 kr</span> from NAV, in total <span class="num">46 154 kr</span>.</p>`,
        },
      ],
      glossary: [
        ['sykepenger', 'Sick pay.'],
        ['sykemelding', 'Sick note from a doctor.'],
        ['egenmelding', 'Self-certified sick leave for short periods, without a doctor.'],
        ['arbeidsgiverperioden', 'The first 16 days, when your employer pays.'],
        ['NAV', 'The Norwegian Labour and Welfare Administration, which pays sick pay from day 17.'],
      ],
      faq: [
        { q: 'Who can get sick pay in Norway?', a: 'You must have worked for at least four weeks just before you got ill, and your income must be at least half of G per year, which is 68 275 kr from 1 May 2026.' },
        { q: 'What is the most NAV pays?', a: 'NAV pays sick pay on a basis of up to 6G, which is 819 294 kr a year from 1 May 2026. If you earn more, you get no more from NAV.' },
        { q: 'Do self-employed people get sick pay?', a: 'Yes, but they get no sick pay for the first 16 days, and 80% of the basis after that. They can buy extra insurance from NAV to get more.' },
      ],
      sources: [
        { href: 'https://www.nav.no/sykepenger/en', label: 'NAV: sickness benefit (sykepenger)' },
        { href: 'https://www.regjeringen.no/en/topics/pensions-and-welfare/innsikt/the-social-security-system/sjukepengar/id2947039', label: 'Regjeringen: sickness benefits' },
        { href: 'https://www.nav.no/grunnbelopet', label: 'NAV: the basic amount (G)', nb: true, note: '136 549 kr from 1 May 2026' },
      ],
    },

    overtid: {
      title: 'Overtime Pay Calculator Norway – 40% and 100% Overtime',
      description: 'Calculate overtime pay in Norway with the legal minimum of 40% or a higher supplement. 50 000 kr a month and 10 overtime hours at 40% gives 4 308 kr before tax.',
      h1: 'Overtime pay calculator',
      sub: 'What your overtime hours are worth with the legal 40% supplement or more',
      button: 'Calculate overtime pay',
      card: { title: 'Overtime pay', text: 'Your hourly wage with 40%, 50% or 100% extra.' },
      fields: {
        salary: { label: 'Monthly salary before tax (kr)', placeholder: 'e.g. 50000' },
        hoursPerWeek: { label: 'Normal hours per week', hint: 'Many full-time jobs in Norway have 37.5 hours a week.' },
        overtimeHours: { label: 'Overtime hours', placeholder: 'e.g. 10' },
        overtimeType: { label: 'Overtime supplement', options: { 40: '40% – the legal minimum', 50: '50% – common in collective agreements', 100: '100% – evenings, nights or weekends in many agreements' } },
      },
      rows: {
        resultTimelonn: 'Hourly wage',
        resultTillegg: 'Overtime supplement',
        resultTimeMedTillegg: 'Hourly wage with supplement',
        resultTimer: 'Overtime hours',
        resultProsent: 'Supplement',
      },
      totals: { resultTotal: 'Overtime pay before tax' },
      ui: { perHour: '/h', hours: '{n} hours' },
      sections: [
        {
          h2: 'Overtime pay in Norway',
          html: `<p>The Working Environment Act (<span lang="nb">arbeidsmiljøloven</span> § 10-6) says overtime must be paid with a supplement of at least 40% on top of your normal hourly wage. Many collective agreements give more, for example 50% or 100% for evenings, nights and weekends.</p>
                <p>The calculator finds your hourly wage like this: monthly salary × 12 ÷ 52 weeks ÷ hours per week. Example: 50 000 kr a month and 37.5 hours a week gives an hourly wage of <span class="num">308 kr</span>. With 40% extra, each overtime hour is worth <span class="num">431 kr</span>, and 10 hours give <span class="num">4 308 kr</span> before tax.</p>
                <p>In the law, overtime means work beyond the limits for normal working hours, usually 9 hours a day or 40 hours a week. If you work more than your agreed hours but within those limits (for example between 37.5 and 40 hours a week), it is called additional work (<span lang="nb">merarbeid</span>). The law gives no supplement for that, but many collective agreements pay it as overtime.</p>
                <p>The law also limits overtime: as a rule no more than 10 hours in 7 days, 25 hours in 4 weeks and 200 hours in 52 weeks.</p>`,
        },
      ],
      glossary: [
        ['overtid', 'Overtime.'],
        ['overtidstillegg', 'Overtime supplement, at least 40%.'],
        ['arbeidsmiljøloven', 'The Working Environment Act.'],
        ['merarbeid', 'Additional hours beyond your agreed hours but within 9 hours a day and 40 a week. No legal supplement.'],
        ['tariffavtale', 'Collective agreement between unions and employers.'],
      ],
      faq: [
        { q: 'How much extra do I get for overtime in Norway?', a: 'At least 40% on top of your normal hourly wage, by law. Your collective agreement or contract may give more. You must always get the supplement paid, even if you take the hours back as time off.' },
        { q: 'How many overtime hours are allowed?', a: 'As a rule no more than 10 hours in 7 days, 25 hours in 4 weeks and 200 hours in 52 weeks. Some agreements allow more.' },
        { q: 'Is overtime pay taxed?', a: 'Yes, overtime pay is taxed like ordinary salary. Use the tax calculator to see the tax on your total income.' },
      ],
      sources: [
        { href: 'https://arbeidstilsynet.no/en/laws-and-regulations/laws/the-working-environment-act/11/section10-6', label: 'Arbeidstilsynet: Working Environment Act, section 10-6 (overtime)' },
        { href: 'https://www.arbeidstilsynet.no/en/working-conditions/working-hours/overtime/', label: 'Arbeidstilsynet: overtime' },
      ],
    },
  },
};
