/* ============================================
   KALKULATORNORGE.NO - FELLES REGNEKJERNE
   Alle språkversjoner (norsk, engelsk, ukrainsk) regner med
   disse funksjonene og satsene. Endres en sats, endres den her,
   og kalkulatortesten (tests/cases.json) sjekker alle språk.

   Rekkefølge ved nye satser (se CALCULATION-ACCURACY-RULES):
   satsark (tax-rates-config.js) -> fasit (tests/cases.json) -> denne fila -> npm test.
   ============================================ */
(function (global) {
    'use strict';

    // Skattesatser per inntektsår. Kilder: Stortingets skattevedtak
    // (2027: FOR-2026-12-14-2922, §§ 3-1, 6-1, 6-3; vedtak om avgifter til folketrygden § 7),
    // folketrygdloven § 23-3 (nedre grense og opptrapping), Regjeringen: Skattesatser 2025/2026/2027.
    var TAX_RATES_BY_YEAR = {
        2025: {
            trinnskatt: [
                { threshold: 217400, rate: 0 },
                { threshold: 306050, rate: 0.017 },
                { threshold: 697150, rate: 0.040 },
                { threshold: 942400, rate: 0.137 },
                { threshold: 1410750, rate: 0.167 },
                { threshold: Infinity, rate: 0.177 }
            ],
            trygdeavgift: 0.077, trygdeavgiftNedreGrense: 99650, trygdeavgiftOpptrapping: 0.25,
            skattAlminneligInntekt: 0.22, minstefradragRate: 0.46, minstefradragMax: 92000, personfradrag: 108550
        },
        2026: {
            trinnskatt: [
                { threshold: 226100, rate: 0 },
                { threshold: 318300, rate: 0.017 },
                { threshold: 725050, rate: 0.040 },
                { threshold: 980100, rate: 0.137 },
                { threshold: 1467200, rate: 0.168 },
                { threshold: Infinity, rate: 0.178 }
            ],
            trygdeavgift: 0.076, trygdeavgiftNedreGrense: 99650, trygdeavgiftOpptrapping: 0.25,
            skattAlminneligInntekt: 0.22, minstefradragRate: 0.46, minstefradragMax: 95700, personfradrag: 114540
        },
        2027: {
            trinnskatt: [
                { threshold: 235150, rate: 0 },
                { threshold: 331050, rate: 0.017 },
                { threshold: 754050, rate: 0.040 },
                { threshold: 1019300, rate: 0.137 },
                { threshold: 1525900, rate: 0.169 },
                { threshold: Infinity, rate: 0.179 }
            ],
            trygdeavgift: 0.075, trygdeavgiftNedreGrense: 99650, trygdeavgiftOpptrapping: 0.25,
            skattAlminneligInntekt: 0.22, minstefradragRate: 0.46, minstefradragMax: 99550, personfradrag: 121155
        }
    };
    var DEFAULT_TAX_YEAR = 2027;

    // Grunnbeløpet (G) fra 1. mai 2026 (NAV). Brukes av sykepenger og feriepenger over 60.
    var G = 136549;
    var MAX_6G = 6 * G; // 819 294

    function rates(year) {
        return TAX_RATES_BY_YEAR[year] || TAX_RATES_BY_YEAR[DEFAULT_TAX_YEAR];
    }

    // Trinnskatt: høyere sats kun på den delen av bruttoinntekten som ligger over hver grense
    function trinnskatt(income, year) {
        var brackets = rates(year).trinnskatt, sum = 0;
        for (var i = 1; i < brackets.length; i++) {
            var lower = brackets[i - 1].threshold, upper = brackets[i].threshold;
            if (income > lower) sum += (Math.min(income, upper) - lower) * brackets[i].rate;
        }
        return sum;
    }

    // Trygdeavgift på lønn: ingen avgift under nedre grense, og maks 25 % av inntekten over grensen
    function trygdeavgift(income, year) {
        var r = rates(year);
        if (income <= r.trygdeavgiftNedreGrense) return 0;
        return Math.min(income * r.trygdeavgift, (income - r.trygdeavgiftNedreGrense) * r.trygdeavgiftOpptrapping);
    }

    // Skatt på lønnsinntekt, skatteklasse 1, uten Finnmarksfradrag og arbeidsfradrag for unge
    function skatt(income, extraDeductions, year) {
        var r = rates(year);
        var extra = extraDeductions || 0;
        var minstefradrag = Math.min(income * r.minstefradragRate, r.minstefradragMax);
        var alminnelig = Math.max(0, income - minstefradrag - extra);
        var skattAlminnelig = Math.max(0, alminnelig - r.personfradrag) * r.skattAlminneligInntekt;
        var trinn = trinnskatt(income, year);
        var trygd = trygdeavgift(income, year);
        var total = skattAlminnelig + trinn + trygd;
        return {
            year: Number(year) || DEFAULT_TAX_YEAR,
            rates: r,
            brutto: income,
            minstefradrag: minstefradrag,
            personfradrag: r.personfradrag,
            egneFradrag: extra,
            alminnelig: alminnelig,
            skattAlminnelig: skattAlminnelig,
            trinnskatt: trinn,
            trygdeavgift: trygd,
            total: total,
            netto: income - total,
            nettoMaaned: (income - total) / 12,
            prosent: income > 0 ? total / income * 100 : 0
        };
    }

    // Bruttolønn som gir ønsket nettolønn (uten egne fradrag), nøyaktig til nærmeste krone
    function bruttoFraNetto(netto, year) {
        // Minste bruttolønn med netto ≥ ønsket netto. Netto er aldri større enn brutto, så netto − 1 er alltid for lite.
        var low = netto - 1, high = netto * 2;
        while (high - low > 1) {
            var mid = Math.floor((low + high) / 2);
            if (skatt(mid, 0, year).netto < netto) low = mid; else high = mid;
        }
        return high;
    }

    // Feriepenger etter ferieloven: 10,2 % (4 uker + 1 dag) eller 12 % (5 uker, tariff),
    // pluss 2,3 % ekstra for arbeidstakere over 60, beregnet av grunnlag opp til 6G
    function feriepenger(grunnlag, rate, over60) {
        var base = grunnlag * rate;
        var bonus = over60 ? Math.min(grunnlag, MAX_6G) * 0.023 : 0;
        var total = base + bonus;
        return {
            grunnlag: grunnlag,
            rate: rate,
            base: base,
            bonus: bonus,
            total: total,
            totalRate: grunnlag > 0 ? total / grunnlag : rate,
            ferieDager: rate === 0.102 ? 25 : 30
        };
    }

    // Sykepenger: arbeidsgiver betaler de første 16 dagene, deretter NAV.
    // Grunnlaget er årslønn opp til 6G, dagsats = grunnlag / 260.
    // Selvstendig næringsdrivende: ingen utbetaling de første 16 dagene, deretter 80 %.
    function sykepenger(maanedslonn, dager, type) {
        var aarslonn = maanedslonn * 12;
        var grunnlag = Math.min(aarslonn, MAX_6G);
        var dagsats = grunnlag / 260;
        var arbeidsgiverDager = 0, navDager, arbeidsgiver = 0, nav, dekning;
        if (type === 'selfEmployed') {
            navDager = Math.max(0, dager - 16);
            nav = navDager * dagsats * 0.8;
            dekning = 80;
        } else {
            arbeidsgiverDager = Math.min(dager, 16);
            navDager = Math.max(0, dager - 16);
            arbeidsgiver = arbeidsgiverDager * dagsats;
            nav = navDager * dagsats;
            dekning = 100;
        }
        var total = arbeidsgiver + nav;
        return {
            aarslonn: aarslonn,
            grunnlag: grunnlag,
            over6G: aarslonn > MAX_6G,
            dagsats: dagsats,
            arbeidsgiverDager: arbeidsgiverDager,
            navDager: navDager,
            arbeidsgiver: arbeidsgiver,
            nav: nav,
            total: total,
            betalteDager: arbeidsgiverDager + navDager,
            dekning: dekning,
            perMaaned: dager > 0 ? total / (dager / 21.67) : 0
        };
    }

    // Overtid: timelønn = månedslønn x 12 / 52 / timer per uke, pluss tillegg (minst 40 %, AML § 10-6)
    function overtid(maanedslonn, timerPerUke, timer, prosent) {
        var timelonn = (maanedslonn * 12) / 52 / (timerPerUke || 37.5);
        var tillegg = timelonn * (prosent / 100);
        var medTillegg = timelonn + tillegg;
        return {
            timelonn: timelonn,
            tillegg: tillegg,
            medTillegg: medTillegg,
            timer: timer,
            prosent: prosent,
            total: medTillegg * timer
        };
    }

    // ---------------------------------------------------------------------------------------
    // KONTROLL: ingen tall vises hvis regnestykket ikke stemmer.
    // 1) Før første beregning regnes hele fasiten (tests/cases.json) på nytt her i nettleseren.
    //    Ett avvik på mer enn 1 kr, og kalkulatoren settes på pause.
    // 2) Hvert eneste svar sjekkes før det returneres: bare ekte tall, ingen negative beløp,
    //    og delene må summere til totalen. Ellers pause.
    // Pause betyr: siden viser en melding i stedet for tall. Feil tall vises aldri.
    // ---------------------------------------------------------------------------------------
    // FASIT-START (laget av tools/fasit.mjs fra tests/cases.json – ikke rediger her)
    var FASIT = [
        {"f":"skatt","a":[600000,0,2026],"e":{"total":144183,"trygdeavgift":45600,"nettoMaaned":37985,"personfradrag":114540}},
        {"f":"skatt","a":[450000,0,2026],"e":{"total":93783}},
        {"f":"skatt","a":[1000000,0,2026],"e":{"total":305870}},
        {"f":"skatt","a":[120000,0,2026],"e":{"total":5088,"trygdeavgift":5088}},
        {"f":"skatt","a":[80000,0,2026],"e":{"total":0,"trygdeavgift":0}},
        {"f":"skatt","a":[600000,0,2026],"e":{"total":144183,"nettoMaaned":37985}},
        {"f":"skatt","a":[500000,0,2026],"e":{"total":110583,"trygdeavgift":38000,"nettoMaaned":32451}},
        {"f":"skatt","a":[600000,0,2027],"e":{"total":140833,"trygdeavgift":45000,"trinnskatt":12388,"skattAlminnelig":83445,"minstefradrag":99550,"personfradrag":121155,"nettoMaaned":38264}},
        {"f":"skatt","a":[450000,0,2027],"e":{"total":90583}},
        {"f":"skatt","a":[1000000,0,2027],"e":{"total":298690,"trinnskatt":52245}},
        {"f":"skatt","a":[1600000,0,2027],"e":{"total":577214,"trinnskatt":153769,"trygdeavgift":120000}},
        {"f":"skatt","a":[600000,20000,2027],"e":{"total":136433}},
        {"f":"skatt","a":[120000,0,2027],"e":{"total":5088,"trygdeavgift":5088}},
        {"f":"skatt","a":[80000,0,2027],"e":{"total":0,"trygdeavgift":0}},
        {"f":"skatt","a":[400000,0,2027],"e":{"total":73833}},
        {"f":"skatt","a":[800000,0,2027],"e":{"total":212290}},
        {"f":"skatt","a":[400000,0,2026],"e":{"total":76983}},
        {"f":"skatt","a":[800000,0,2026],"e":{"total":218653}},
        {"f":"skatt","a":[300000,0,2027],"e":{"total":41047}},
        {"f":"skatt","a":[300000,0,2026],"e":{"total":43804}},
        {"f":"skatt","a":[500000,0,2027],"e":{"total":107333}},
        {"f":"skatt","a":[500000,0,2026],"e":{"total":110583}},
        {"f":"skatt","a":[500000,0,2027],"e":{"total":107333,"trygdeavgift":37500,"nettoMaaned":32722}},
        {"f":"skatt","a":[750000,0,2027],"e":{"total":191083,"nettoMaaned":46576}},
        {"f":"feriepenger","a":[500000,0.102,false],"e":{"total":51000}},
        {"f":"feriepenger","a":[500000,0.12,false],"e":{"total":60000}},
        {"f":"feriepenger","a":[900000,0.102,true],"e":{"total":110644,"bonus":18844}},
        {"f":"sykepenger","a":[50000,20,"employee"],"e":{"total":46154,"arbeidsgiver":36923,"nav":9231}},
        {"f":"sykepenger","a":[80000,20,"employee"],"e":{"total":63023}},
        {"f":"sykepenger","a":[50000,20,"selfEmployed"],"e":{"total":7385}},
        {"f":"overtid","a":[50000,37.5,10,40],"e":{"total":4308}}
    ];
    // FASIT-SLUTT

    var raw = { skatt: skatt, bruttoFraNetto: bruttoFraNetto, feriepenger: feriepenger, sykepenger: sykepenger, overtid: overtid };
    var state = { checked: false, ok: true, reason: '' };

    var PAUSE_TEXT = {
        nb: ['Kalkulatoren er satt på pause', 'En automatisk kontroll fant at regnestykket ikke stemmer. Derfor viser vi ingen tall, i stedet for å risikere å vise feil tall. Prøv igjen senere.', 'I mellomtiden finner du offisiell informasjon hos {lenke}.'],
        en: ['The calculator is paused', 'An automatic check found that the calculation does not add up. So we show no figures rather than risk showing wrong ones. Please try again later.', 'Meanwhile, you can find official information at {lenke}.'],
        uk: ['Калькулятор тимчасово зупинено', 'Автоматична перевірка виявила, що розрахунок не сходиться. Тому ми не показуємо цифр, щоб не показати неправильні. Спробуйте пізніше.', 'Тим часом офіційну інформацію можна знайти тут: {lenke}.']
    };
    var SKATTEETATEN = ['https://www.skatteetaten.no/nn/skjema/berekn-skatten-din/', { nb: 'Skatteetatens skattekalkulator', en: 'the Norwegian Tax Administration (Skatteetaten)', uk: 'Податкова служба Норвегії (Skatteetaten)' }];
    var NAV_SYKEPENGER = ['https://www.nav.no/sykepenger', { nb: 'NAV', en: 'NAV', uk: 'NAV' }];
    var ARBEIDSTILSYNET = ['https://www.arbeidstilsynet.no/', { nb: 'Arbeidstilsynet', en: 'the Labour Inspection Authority (Arbeidstilsynet)', uk: 'Інспекція праці Норвегії (Arbeidstilsynet)' }];
    var OFFICIAL = {
        'skatt': SKATTEETATEN, 'tax-calculator': SKATTEETATEN, 'brutto-netto': SKATTEETATEN, 'gross-to-net-salary': SKATTEETATEN,
        'sykepenger': NAV_SYKEPENGER, 'sick-pay': NAV_SYKEPENGER,
        'feriepenger': ARBEIDSTILSYNET, 'holiday-pay': ARBEIDSTILSYNET, 'overtid': ARBEIDSTILSYNET, 'overtime-pay': ARBEIDSTILSYNET
    };

    function showPause() {
        if (typeof document === 'undefined' || !document.body) return;
        var results = document.getElementById('results');
        if (results) results.style.display = 'none';
        document.querySelectorAll('.kr, .skf, .kr-delbar').forEach(function (el) { el.style.display = 'none'; });
        if (document.getElementById('kalk-pause')) return;
        var lang = (document.documentElement.lang || 'nb').slice(0, 2);
        var t = PAUSE_TEXT[lang] || PAUSE_TEXT.nb;
        var box = document.createElement('div');
        box.id = 'kalk-pause';
        box.setAttribute('role', 'alert');
        box.style.cssText = 'margin:24px 0 0;padding:18px 20px;border:1px solid var(--color-border);border-left:4px solid var(--color-primary);border-radius:12px;background:var(--color-surface);color:var(--color-text);line-height:1.5';
        var h = document.createElement('strong'); h.textContent = t[0];
        var p = document.createElement('p'); p.style.margin = '6px 0 0'; p.style.color = 'var(--color-text-secondary)'; p.textContent = t[1];
        box.appendChild(h); box.appendChild(p);
        // Offisiell kilde for samme beregning, så besøkeren ikke står uten svar
        var page = (location.pathname.split('/').pop() || '').replace('.html', '');
        var src = OFFICIAL[page];
        if (src) {
            var q = document.createElement('p'); q.style.margin = '8px 0 0';
            var parts = t[2].split('{lenke}');
            var a = document.createElement('a'); a.href = src[0]; a.rel = 'noopener'; a.textContent = src[1][lang] || src[1].nb;
            q.appendChild(document.createTextNode(parts[0])); q.appendChild(a); q.appendChild(document.createTextNode(parts[1] || ''));
            box.appendChild(q);
        }
        var anchor = document.querySelector('.calc-box .calc-btn') || results;
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling);
    }

    function stop(reason) {
        state.ok = false;
        state.reason = reason;
        if (typeof console !== 'undefined') console.error('KalkKontroll: ' + reason);
        showPause();
        throw new Error('KalkKontroll: ' + reason);
    }

    function isNum(v) { return typeof v === 'number' && isFinite(v); }
    function near(a, b, tol) { return Math.abs(a - b) <= (tol === undefined ? 0.01 : tol); }
    function allNums(r, keys) {
        for (var i = 0; i < keys.length; i++) if (!isNum(r[keys[i]]) || r[keys[i]] < -0.005) return keys[i];
        return null;
    }

    // Regler som alltid skal holde for hvert svar
    var RULES = {
        skatt: function (r) {
            var bad = allNums(r, ['brutto', 'minstefradrag', 'personfradrag', 'alminnelig', 'skattAlminnelig', 'trinnskatt', 'trygdeavgift', 'total', 'nettoMaaned']);
            if (bad) return 'skatt: ' + bad + ' er ikke et gyldig beløp';
            if (!near(r.total, r.skattAlminnelig + r.trinnskatt + r.trygdeavgift)) return 'skatt: delene summerer ikke til total skatt';
            if (!near(r.netto, r.brutto - r.total)) return 'skatt: netto er ikke brutto minus skatt';
            if (r.total > r.brutto + 0.01) return 'skatt: skatten er større enn inntekten';
            if (r.alminnelig > r.brutto + 0.01) return 'skatt: alminnelig inntekt er større enn bruttoinntekten';
            return null;
        },
        feriepenger: function (r) {
            var bad = allNums(r, ['grunnlag', 'base', 'bonus', 'total']);
            if (bad) return 'feriepenger: ' + bad + ' er ikke et gyldig beløp';
            if (!near(r.total, r.base + r.bonus)) return 'feriepenger: delene summerer ikke til totalen';
            if (r.bonus > MAX_6G * 0.023 + 0.01) return 'feriepenger: tillegget over 60 er større enn 2,3 % av 6G';
            return null;
        },
        sykepenger: function (r, a) {
            var bad = allNums(r, ['aarslonn', 'grunnlag', 'dagsats', 'arbeidsgiver', 'nav', 'total']);
            if (bad) return 'sykepenger: ' + bad + ' er ikke et gyldig beløp';
            if (!near(r.total, r.arbeidsgiver + r.nav)) return 'sykepenger: arbeidsgiver og NAV summerer ikke til totalen';
            if (r.grunnlag > MAX_6G + 0.01) return 'sykepenger: grunnlaget er over 6G';
            if (r.arbeidsgiverDager + r.navDager > a[1]) return 'sykepenger: flere betalte dager enn sykedager';
            return null;
        },
        overtid: function (r) {
            var bad = allNums(r, ['timelonn', 'tillegg', 'medTillegg', 'total']);
            if (bad) return 'overtid: ' + bad + ' er ikke et gyldig beløp';
            if (!near(r.medTillegg, r.timelonn + r.tillegg)) return 'overtid: timelønn med tillegg stemmer ikke';
            if (!near(r.total, r.medTillegg * r.timer)) return 'overtid: totalen er ikke timelønn med tillegg ganger timer';
            return null;
        },
        bruttoFraNetto: function (b, a) {
            if (!isNum(b)) return 'brutto fra netto: ikke et gyldig beløp';
            if (raw.skatt(b, 0, a[1]).netto < a[0] - 1 || raw.skatt(b - 1, 0, a[1]).netto >= a[0]) return 'brutto fra netto: bruttolønna gir ikke ønsket nettolønn';
            return null;
        }
    };

    function selfTest() {
        if (state.checked) return;
        state.checked = true;
        if (!FASIT || !FASIT.length) stop('fasiten mangler');
        for (var i = 0; i < FASIT.length; i++) {
            var c = FASIT[i], r = raw[c.f].apply(null, c.a);
            for (var k in c.e) {
                if (!isNum(r[k]) || Math.abs(Math.round(r[k]) - c.e[k]) > 1) {
                    stop('fasit: ' + c.f + '(' + c.a.join(', ') + ').' + k + ' ga ' + Math.round(r[k]) + ', fasit ' + c.e[k]);
                }
            }
        }
    }

    function guarded(name) {
        return function () {
            if (!state.ok) stop(state.reason);
            selfTest();
            var a = Array.prototype.slice.call(arguments);
            var r = raw[name].apply(null, a);
            var problem = RULES[name](r, a);
            if (problem) stop(problem);
            return r;
        };
    }

    global.KalkCore = {
        TAX_RATES_BY_YEAR: TAX_RATES_BY_YEAR,
        DEFAULT_TAX_YEAR: DEFAULT_TAX_YEAR,
        G: G,
        MAX_6G: MAX_6G,
        rates: rates,
        trinnskatt: trinnskatt,
        trygdeavgift: trygdeavgift,
        skatt: guarded('skatt'),
        bruttoFraNetto: guarded('bruttoFraNetto'),
        feriepenger: guarded('feriepenger'),
        sykepenger: guarded('sykepenger'),
        overtid: guarded('overtid'),
        kontroll: state
    };
})(typeof window !== 'undefined' ? window : globalThis);
