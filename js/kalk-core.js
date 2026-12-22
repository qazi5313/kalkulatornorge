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
        var low = netto, high = netto * 2;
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

    global.KalkCore = {
        TAX_RATES_BY_YEAR: TAX_RATES_BY_YEAR,
        DEFAULT_TAX_YEAR: DEFAULT_TAX_YEAR,
        G: G,
        MAX_6G: MAX_6G,
        rates: rates,
        trinnskatt: trinnskatt,
        trygdeavgift: trygdeavgift,
        skatt: skatt,
        bruttoFraNetto: bruttoFraNetto,
        feriepenger: feriepenger,
        sykepenger: sykepenger,
        overtid: overtid
    };
})(typeof window !== 'undefined' ? window : globalThis);
