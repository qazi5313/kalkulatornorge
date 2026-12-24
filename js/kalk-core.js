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
            // Næringsinntekt: 10,7 % (vedtak om avgifter til folketrygden 2027 § 8, Innst. 3 S (2026–2027))
            trygdeavgiftNaering: 0.107,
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
    // Arbeidsgiveravgift 2027. Kilde: Stortingets vedtak om avgifter til folketrygden 2027 § 3 og § 4
    // (Innst. 3 S (2026–2027), vedtatt 14.12.2026). Sone Ia: 10,6 % til forskjellen mot 14,1 %
    // når fribeløpet på 850 000 kr per foretak, deretter 14,1 %.
    var AGA_SATSER = { '1': 0.141, '1a': 0.141, '2': 0.106, '3': 0.064, '4': 0.051, '4a': 0.079, '5': 0 };
    var AGA_1A_REDUSERT = 0.106;
    var AGA_FRIBELOP = 850000;
    function arbeidsgiveravgift(lonn, sone, ansatte) {
        var n = Math.max(1, Math.floor(ansatte || 1));
        var grunnlag = lonn * n;
        var aga, fribelopBrukt = false;
        if (sone === '1a') {
            var spart = grunnlag * (AGA_SATSER['1'] - AGA_1A_REDUSERT);
            if (spart > AGA_FRIBELOP) { spart = AGA_FRIBELOP; fribelopBrukt = true; }
            aga = grunnlag * AGA_SATSER['1'] - spart;
        } else {
            aga = grunnlag * AGA_SATSER[sone];
        }
        return { lonn: lonn, sone: sone, ansatte: n, grunnlag: grunnlag, aga: aga, agaPerAnsatt: aga / n,
                 total: grunnlag + aga, sats: grunnlag > 0 ? aga / grunnlag : 0, fribelopBrukt: fribelopBrukt };
    }

    // Reisefradrag 2027 (arbeidsreiser). Kilometersats 1,90 kr og grenser 12 000 / 120 000 kr
    // (skatteloven § 6-44, ikke endret for 2027; Prop. 1 LS (2026–2027) tabell 1.5).
    // Bom og ferge: teller bare når de er over 3 300 kr i året, og da hele beløpet (FSFIN § 6-44-4).
    var REISE = { kmSats: 1.90, nedreGrense: 12000, ovreGrense: 120000, bomFergeTerskel: 3300, skattesats: 0.22 };
    function reisefradrag(kmEnVei, dager, bomFerge) {
        var kmAar = kmEnVei * 2 * dager;
        var avstand = kmAar * REISE.kmSats;
        var bf = bomFerge > REISE.bomFergeTerskel ? bomFerge : 0;
        var grunnlag = avstand + bf;
        var fradrag = Math.max(0, Math.min(grunnlag, REISE.ovreGrense) - REISE.nedreGrense);
        return { kmDag: kmEnVei * 2, kmAar: kmAar, avstand: avstand, bomFerge: bf, bomFergeIgnorert: bomFerge > 0 && bf === 0,
                 grunnlag: grunnlag, taket: grunnlag > REISE.ovreGrense, fradrag: fradrag, skattesparing: fradrag * REISE.skattesats };
    }

    // Merverdiavgift 2027: 25, 15 og 12 % (vedtak om merverdiavgift 2027 §§ 2–4, Innst. 3 S (2026–2027)).
    var MVA_SATSER = [0.25, 0.15, 0.12, 0];
    function mva(belop, sats, inkludert) {
        var eks = inkludert ? belop / (1 + sats) : belop;
        var avgift = eks * sats;
        return { eks: eks, mva: avgift, inkl: eks + avgift, sats: sats };
    }

    // Skatt på næringsinntekt i enkeltpersonforetak (ingen minstefradrag, trygdeavgift med næringssats)
    function skattNaering(inntekt, year) {
        var r = rates(year);
        var alminnelig = Math.max(0, inntekt);
        var skattAlminnelig = Math.max(0, alminnelig - r.personfradrag) * r.skattAlminneligInntekt;
        var trinn = trinnskatt(inntekt, year);
        var trygd = inntekt <= r.trygdeavgiftNedreGrense ? 0
            : Math.min(inntekt * r.trygdeavgiftNaering, (inntekt - r.trygdeavgiftNedreGrense) * r.trygdeavgiftOpptrapping);
        var total = skattAlminnelig + trinn + trygd;
        return { inntekt: inntekt, skattAlminnelig: skattAlminnelig, trinnskatt: trinn, trygdeavgift: trygd, total: total, netto: inntekt - total };
    }
    // Næringsinntekt som gir ønsket netto (minste hele krone)
    function naeringFraNetto(netto, year) {
        var low = netto - 1, high = netto * 3;
        while (high - low > 1) {
            var mid = Math.floor((low + high) / 2);
            if (skattNaering(mid, year).netto < netto) low = mid; else high = mid;
        }
        return high;
    }

    // Timepris for frilanser: ønsket netto lønn → nødvendig omsetning → timepris
    function frilanser(o) {
        var inntekt, skatt;
        if (o.skattProsent > 0) { inntekt = o.netto / (1 - o.skattProsent / 100); skatt = inntekt - o.netto; }
        else { inntekt = naeringFraNetto(o.netto, o.year); skatt = skattNaering(inntekt, o.year).total; }
        var pensjon = inntekt * (o.pensjonProsent / 100);
        var forBuffer = inntekt + pensjon + o.kostnader;
        var buffer = forBuffer * (o.bufferProsent / 100);
        var omsetning = forBuffer + buffer;
        var timer = o.uker * o.timerPerUke;
        var timeprisEks = timer > 0 ? omsetning / timer : 0;
        return { netto: o.netto, inntekt: inntekt, skatt: skatt, pensjon: pensjon, kostnader: o.kostnader, buffer: buffer,
                 omsetning: omsetning, timer: timer, timeprisEks: timeprisEks, timeprisInkl: timeprisEks * 1.25,
                 skattBeregnet: !(o.skattProsent > 0) };
    }


    // Strømregning for én måned. Elavgift: avgiftsvedtaket for elektrisk kraft § 2 (2026: 7,13 øre; 2027: 7,32 øre,
    // Innst. 3 S (2026–2027)). Strømstønad: 90 % over terskelen, for de første 5 000 kWh per måned (forskrift om strømstønad § 5;
    // 2027: FOR-2026-12-15-2909, 79 øre). Norgespris: 40 øre (2026) og 45 øre (2027) uten mva, opp til 5 000 kWh per måned.
    // Enova-påslaget er 1 øre per kWh for husholdninger.
    var STROM = {
        2026: { elavgift: 7.13, enova: 1, terskel: 77, grad: 0.9, norgespris: 40, tak: 5000 },
        2027: { elavgift: 7.32, enova: 1, terskel: 79, grad: 0.9, norgespris: 45, tak: 5000 }
    };
    function strom(o) {
        var s = STROM[o.year];
        var underTak = Math.min(o.kwh, s.tak), overTak = Math.max(0, o.kwh - s.tak);
        var kraft = o.norgespris ? (underTak * s.norgespris + overTak * o.spot) / 100 : o.kwh * o.spot / 100;
        var nettVar = o.kwh * o.nettVar / 100;
        // Husholdninger i innsatssonen (Finnmark og Nord-Troms) har fritak for elavgift (Skatteetaten: avgift på elektrisk kraft)
        var elavgift = o.elavgiftFritak ? 0 : o.kwh * s.elavgift / 100;
        var enova = o.kwh * s.enova / 100;
        var sum = kraft + nettVar + o.nettFast + elavgift + enova;
        var mvaSats = o.mva ? 0.25 : 0;
        var mva = sum * mvaSats;
        var stotte = !o.norgespris && o.spot > s.terskel ? underTak * (o.spot - s.terskel) / 100 * s.grad * (1 + mvaSats) : 0;
        var total = sum + mva - stotte;
        return { year: o.year, kwh: o.kwh, kraft: kraft, nettVar: nettVar, nettFast: o.nettFast, elavgift: elavgift, enova: enova,
                 sum: sum, mva: mva, stotte: stotte, total: total, perKwh: o.kwh > 0 ? total / o.kwh * 100 : 0, sats: s,
                 overTak: overTak };
    }


    // Bilkostnad per år. Trafikkforsikringsavgift per døgn (avgiftsvedtaket om trafikkforsikringer § 2):
    // forsikringer med hovedforfall 1.3.2026–28.2.2027: elbil 9,16, personbil 6,52, diesel uten partikkelfilter 8,10;
    // fra 1.3.2027: 9,41 / 6,70 / 8,32 (Innst. 3 S (2026–2027); Regjeringen: Avgiftssatser 2027). Regnet med 365 dager.
    // Alle andre tall (forbruk, priser, forsikring, verditap) er brukerens egne anslag.
    var TRAFIKKFORSIKRING = {
        '2026': { elbil: 9.16, personbil: 6.52, dieselUtenFilter: 8.10 },
        '2027': { elbil: 9.41, personbil: 6.70, dieselUtenFilter: 8.32 }
    };
    function bilkostnad(o) {
        var klasse = o.biltype === 'elbil' ? 'elbil' : o.biltype === 'diesel-uten-filter' ? 'dieselUtenFilter' : 'personbil';
        var perDogn = TRAFIKKFORSIKRING[o.periode] && TRAFIKKFORSIKRING[o.periode][klasse];
        var avgift = perDogn * 365;
        var energi = o.km / 10 * o.forbruk * o.pris;
        var verditap = o.kjopspris * o.verditapProsent / 100;
        var total = verditap + energi + o.forsikring + avgift + o.service + o.andre;
        return { klasse: klasse, perDogn: perDogn, avgift: avgift, energi: energi, verditap: verditap, forsikring: o.forsikring,
                 service: o.service, andre: o.andre, total: total, perMaaned: total / 12, perKm: o.km > 0 ? total / o.km : 0 };
    }


    // Barnebidrag etter forskrift om fastsetjing og endring av fostringstilskot (FOR-2003-01-15-123) §§ 2–9.
    // Sjablonger fra 1. juli 2026: Nav-rundskriv V1-55-02 (sist endret 12.06.2026), kap. 1, 3 og 4.
    // Skatt i bidragsevnen (§ 6): 22 %, trygdeavgift 7,6 %, trinnskatt 2026, minstefradrag etter satsene for pensjon,
    // personfradrag 114 540 (V1-55-02 kap. 3). Ikke med: tilsynsutgifter, barnets egen inntekt, delt bosted, barnetillegg.
    var BARNEBIDRAG = {
        gjelderFra: '1. juli 2026',
        forbruk: { '0-5': 5870, '6-10': 7523, '11-14': 8789, '15-18': 9764 },
        bo: 3811,
        barnetrygd: 2012,
        utvidetBarnetrygd: 30864,
        samvaer: {
            '0-5': [0, 386, 1277, 3249, 4078], '6-10': [0, 510, 1690, 3825, 4801],
            '11-14': [0, 627, 2078, 4366, 5481], '15-18': [0, 696, 2306, 4684, 5880]
        },
        skatt: 0.22, trygdeavgift: 0.076,
        trinn: [[226100, 0.017], [318300, 0.04], [725050, 0.137], [980100, 0.168], [1467200, 0.178]],
        minstefradragSats: 0.40, minstefradragMaks: 75400, personfradrag: 114540,
        egetUnderhold: { enslig: 12330, samboer: 10442 },
        boutgifter: { enslig: 12408, samboer: 7833 },
        egetBarn: 4652
    };
    function barnebidrag(o) {
        var B = BARNEBIDRAG;
        var foer = B.forbruk[o.alder] + B.bo;
        var u = foer - B.barnetrygd;
        var bm = o.bmInntekt + (o.utvidet ? B.utvidetBarnetrygd : 0);
        var andel = o.bpInntekt + bm > 0 ? o.bpInntekt / (o.bpInntekt + bm) : 0;
        var andelsbelop = u * andel;
        var maks56 = u * 5 / 6;
        var minst = Math.min(o.bpInntekt * B.minstefradragSats, B.minstefradragMaks);
        var skatt = Math.max(0, o.bpInntekt - minst - B.personfradrag) * B.skatt;
        var trinn = 0;
        for (var i = 0; i < B.trinn.length; i++) {
            var fra = B.trinn[i][0], til = i + 1 < B.trinn.length ? B.trinn[i + 1][0] : Infinity;
            if (o.bpInntekt > fra) trinn += (Math.min(o.bpInntekt, til) - fra) * B.trinn[i][1];
        }
        var trygd = o.bpInntekt * B.trygdeavgift;
        var hush = o.bpSamboer ? 'samboer' : 'enslig';
        var utgifter = B.egetUnderhold[hush] + B.boutgifter[hush] + (o.egneBarn || 0) * B.egetBarn;
        var evne = Math.max(0, (o.bpInntekt - skatt - trinn - trygd) / 12 - utgifter);
        var maks25 = o.bpInntekt * 0.25 / 12;
        var foerSamvaer = Math.min(andelsbelop, maks56, evne, maks25);
        var grense = foerSamvaer === andelsbelop ? 'andel' : foerSamvaer === evne ? 'evne' : foerSamvaer === maks25 ? '25' : '56';
        var samvaer = B.samvaer[o.alder][o.samvaer];
        var eksakt = Math.max(0, foerSamvaer - samvaer);
        var bidrag = Math.round(eksakt / 10) * 10; // Navs bidragskalkulator runder bidraget til nærmeste 10 kr
        return { foer: foer, barnetrygd: B.barnetrygd, u: u, andel: andel, andelsbelop: andelsbelop, maks56: maks56, maks25: maks25,
                 evne: evne, skatt: skatt + trinn + trygd, foerSamvaer: foerSamvaer, grense: grense, samvaer: samvaer, eksakt: eksakt, bidrag: bidrag, aar: bidrag * 12 };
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
        {"f":"overtid","a":[50000,37.5,10,40],"e":{"total":4308}},
        {"f":"reisefradrag","a":[35,230,0],"e":{"fradrag":18590,"skattesparing":4090}},
        {"f":"reisefradrag","a":[300,230,0],"e":{"fradrag":108000,"skattesparing":23760}},
        {"f":"reisefradrag","a":[35,230,2000],"e":{"fradrag":18590,"skattesparing":4090}},
        {"f":"reisefradrag","a":[35,230,4000],"e":{"fradrag":22590,"skattesparing":4970}},
        {"f":"reisefradrag","a":[10,230,0],"e":{"fradrag":0,"skattesparing":0}},
        {"f":"mva","a":[800,0.25,false],"e":{"inkl":1000}},
        {"f":"mva","a":[200,0.15,false],"e":{"inkl":230}},
        {"f":"mva","a":[100,0.12,false],"e":{"inkl":112}},
        {"f":"frilanser","a":[{"netto":459167,"skattProsent":0,"pensjonProsent":7,"kostnader":100000,"bufferProsent":10,"uker":46,"timerPerUke":30,"year":2027}],"e":{"netto":459167,"skatt":205764,"omsetning":892624,"timeprisEks":647}},
        {"f":"frilanser","a":[{"netto":459167,"skattProsent":35,"pensjonProsent":7,"kostnader":100000,"bufferProsent":10,"uker":46,"timerPerUke":30,"year":2027}],"e":{"omsetning":941445,"timeprisEks":682}},
        {"f":"arbeidsgiveravgift","a":[600000,"1",1],"e":{"agaPerAnsatt":84600}},
        {"f":"arbeidsgiveravgift","a":[600000,"4a",1],"e":{"agaPerAnsatt":47400}},
        {"f":"arbeidsgiveravgift","a":[500000,"1a",3],"e":{"aga":159000,"agaPerAnsatt":53000,"total":1659000}},
        {"f":"arbeidsgiveravgift","a":[30000000,"1a",1],"e":{"aga":3380000}},
        {"f":"arbeidsgiveravgift","a":[700000,"3",2],"e":{"aga":89600,"agaPerAnsatt":44800}},
        {"f":"arbeidsgiveravgift","a":[450000,"5",1],"e":{"aga":0,"total":450000}},
        {"f":"strom","a":[{"kwh":1000,"spot":150,"nettVar":30,"nettFast":300,"mva":true,"elavgiftFritak":false,"norgespris":false,"year":2026}],"e":{"elavgift":71,"mva":545,"stotte":821,"total":1905}},
        {"f":"strom","a":[{"kwh":1000,"spot":70,"nettVar":30,"nettFast":300,"mva":true,"elavgiftFritak":false,"norgespris":false,"year":2026}],"e":{"total":1727}},
        {"f":"strom","a":[{"kwh":1000,"spot":150,"nettVar":30,"nettFast":300,"mva":true,"elavgiftFritak":false,"norgespris":false,"year":2027}],"e":{"elavgift":73,"stotte":799,"total":1930}},
        {"f":"strom","a":[{"kwh":1000,"spot":70,"nettVar":30,"nettFast":300,"mva":true,"elavgiftFritak":false,"norgespris":false,"year":2027}],"e":{"total":1729}},
        {"f":"strom","a":[{"kwh":1500,"spot":150,"nettVar":30,"nettFast":300,"mva":false,"elavgiftFritak":false,"norgespris":true,"year":2027}],"e":{"total":1550,"mva":0}},
        {"f":"strom","a":[{"kwh":1000,"spot":70,"nettVar":30,"nettFast":300,"mva":false,"elavgiftFritak":true,"norgespris":false,"year":2027}],"e":{"elavgift":0,"total":1310}},
        {"f":"strom","a":[{"kwh":6000,"spot":150,"nettVar":30,"nettFast":300,"mva":true,"elavgiftFritak":false,"norgespris":false,"year":2027}],"e":{"stotte":3994,"total":10505}},
        {"f":"bilkostnad","a":[{"biltype":"elbil","periode":"2026","kjopspris":500000,"verditapProsent":12,"km":15000,"forbruk":2,"pris":2,"forsikring":10000,"service":4000,"andre":5000}],"e":{"verditap":60000,"energi":6000,"avgift":3343,"total":88343}},
        {"f":"bilkostnad","a":[{"biltype":"elbil","periode":"2027","kjopspris":500000,"verditapProsent":12,"km":15000,"forbruk":2,"pris":2,"forsikring":10000,"service":4000,"andre":5000}],"e":{"avgift":3435,"total":88435}},
        {"f":"bilkostnad","a":[{"biltype":"bensin","periode":"2026","kjopspris":400000,"verditapProsent":12,"km":15000,"forbruk":0.7,"pris":20,"forsikring":10000,"service":6000,"andre":5000}],"e":{"energi":21000,"avgift":2380,"total":92380}},
        {"f":"bilkostnad","a":[{"biltype":"diesel-uten-filter","periode":"2027","kjopspris":300000,"verditapProsent":10,"km":20000,"forbruk":0.6,"pris":21,"forsikring":9000,"service":7000,"andre":4000}],"e":{"avgift":3037,"total":78237}},
        {"f":"bilkostnad","a":[{"biltype":"hybrid","periode":"2026","kjopspris":350000,"verditapProsent":8,"km":12000,"forbruk":0.5,"pris":20,"forsikring":8000,"service":5000,"andre":3000}],"e":{"avgift":2380,"total":58380}},
        {"f":"barnebidrag","a":[{"alder":"6-10","bpInntekt":600000,"bmInntekt":400000,"samvaer":2,"bpSamboer":false,"egneBarn":0,"utvidet":false}],"e":{"u":9322,"andelsbelop":5593,"samvaer":1690,"bidrag":3900}},
        {"f":"barnebidrag","a":[{"alder":"0-5","bpInntekt":300000,"bmInntekt":0,"samvaer":0,"bpSamboer":false,"egneBarn":0,"utvidet":false}],"e":{"u":7669,"bidrag":0}},
        {"f":"barnebidrag","a":[{"alder":"11-14","bpInntekt":700000,"bmInntekt":300000,"samvaer":1,"bpSamboer":false,"egneBarn":0,"utvidet":false}],"e":{"u":10588,"bidrag":6780}},
        {"f":"barnebidrag","a":[{"alder":"15-18","bpInntekt":500000,"bmInntekt":500000,"samvaer":4,"bpSamboer":false,"egneBarn":0,"utvidet":false}],"e":{"u":11563,"bidrag":0}},
        {"f":"barnebidrag","a":[{"alder":"0-5","bpInntekt":500000,"bmInntekt":200000,"samvaer":1,"bpSamboer":true,"egneBarn":1,"utvidet":true}],"e":{"u":7669,"andelsbelop":5247,"bidrag":4860}},
        {"f":"barnebidrag","a":[{"alder":"15-18","bpInntekt":400000,"bmInntekt":100000,"samvaer":0,"bpSamboer":false,"egneBarn":0,"utvidet":false}],"e":{"u":11563,"andelsbelop":9250,"foerSamvaer":1808,"bidrag":1810}},
        {"f":"barnebidrag","a":[{"alder":"15-18","bpInntekt":420000,"bmInntekt":0,"samvaer":3,"bpSamboer":true,"egneBarn":0,"utvidet":false}],"e":{"foerSamvaer":8750,"samvaer":4684,"bidrag":4070}},
        {"f":"barnebidrag","a":[{"alder":"6-10","bpInntekt":600000,"bmInntekt":100000,"samvaer":0,"bpSamboer":false,"egneBarn":0,"utvidet":false}],"e":{"u":9322,"foerSamvaer":7768,"bidrag":7770}}
    ];
    // FASIT-SLUTT

    var raw = { skatt: skatt, bruttoFraNetto: bruttoFraNetto, feriepenger: feriepenger, sykepenger: sykepenger, overtid: overtid,
        arbeidsgiveravgift: arbeidsgiveravgift, reisefradrag: reisefradrag, mva: mva, frilanser: frilanser, strom: strom, bilkostnad: bilkostnad, barnebidrag: barnebidrag };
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
        arbeidsgiveravgift: function (r) {
            var bad = allNums(r, ['grunnlag', 'aga', 'agaPerAnsatt', 'total']);
            if (bad) return 'arbeidsgiveravgift: ' + bad + ' er ikke et gyldig beløp';
            if (!(r.sone in AGA_SATSER)) return 'arbeidsgiveravgift: ukjent sone';
            if (!near(r.total, r.grunnlag + r.aga)) return 'arbeidsgiveravgift: lønn + avgift ≠ total';
            if (r.aga > r.grunnlag * 0.141 + 0.01) return 'arbeidsgiveravgift: avgiften er høyere enn 14,1 %';
            if (r.sone === '1a' && r.aga < r.grunnlag * AGA_1A_REDUSERT - 0.01) return 'arbeidsgiveravgift: sone Ia under 10,6 %';
            return null;
        },
        reisefradrag: function (r) {
            var bad = allNums(r, ['kmAar', 'avstand', 'bomFerge', 'grunnlag', 'fradrag', 'skattesparing']);
            if (bad) return 'reisefradrag: ' + bad + ' er ikke et gyldig beløp';
            if (r.fradrag > REISE.ovreGrense - REISE.nedreGrense + 0.01) return 'reisefradrag: over øvre grense';
            if (!near(r.grunnlag, r.avstand + r.bomFerge)) return 'reisefradrag: grunnlaget stemmer ikke';
            if (!near(r.skattesparing, r.fradrag * 0.22)) return 'reisefradrag: skattesparingen stemmer ikke';
            return null;
        },
        mva: function (r) {
            var bad = allNums(r, ['eks', 'mva', 'inkl']);
            if (bad) return 'mva: ' + bad + ' er ikke et gyldig beløp';
            if (!(r.sats >= 0 && r.sats <= 1)) return 'mva: satsen må være mellom 0 og 100 %';
            if (!near(r.inkl, r.eks + r.mva, 0.001) || !near(r.mva, r.eks * r.sats, 0.001)) return 'mva: beløpene henger ikke sammen';
            return null;
        },
        frilanser: function (r) {
            var bad = allNums(r, ['netto', 'inntekt', 'skatt', 'pensjon', 'kostnader', 'buffer', 'omsetning', 'timer', 'timeprisEks']);
            if (bad) return 'frilanser: ' + bad + ' er ikke et gyldig beløp';
            if (!near(r.inntekt - r.skatt, r.netto, 1)) return 'frilanser: inntekt − skatt ≠ ønsket netto';
            if (!near(r.omsetning, r.inntekt + r.pensjon + r.kostnader + r.buffer, 0.05)) return 'frilanser: delene summerer ikke til omsetningen';
            if (r.timer > 0 && !near(r.timeprisEks * r.timer, r.omsetning, 0.05)) return 'frilanser: timepris × timer ≠ omsetning';
            return null;
        },
        strom: function (r) {
            if (!r.sats) return 'strøm: ukjent år';
            var bad = allNums(r, ['kraft', 'nettVar', 'nettFast', 'elavgift', 'enova', 'sum', 'mva', 'stotte']);
            if (bad) return 'strøm: ' + bad + ' er ikke et gyldig beløp';
            if (!near(r.sum, r.kraft + r.nettVar + r.nettFast + r.elavgift + r.enova)) return 'strøm: delene summerer ikke';
            if (!near(r.total, r.sum + r.mva - r.stotte)) return 'strøm: total ≠ sum + mva − støtte';
            if (r.stotte > r.kraft * 1.25 + 0.01) return 'strøm: støtten er større enn kraftprisen';
            return null;
        },
        barnebidrag: function (r) {
            var bad = allNums(r, ['foer', 'u', 'andelsbelop', 'maks56', 'maks25', 'evne', 'foerSamvaer', 'samvaer', 'bidrag']);
            if (bad) return 'barnebidrag: ' + bad + ' er ikke et gyldig beløp';
            if (!(r.andel >= 0 && r.andel <= 1)) return 'barnebidrag: andelen er utenfor 0–100 %';
            if (r.foerSamvaer > r.maks56 + 0.01 || r.foerSamvaer > r.maks25 + 0.01 || r.foerSamvaer > r.evne + 0.01) return 'barnebidrag: bidraget er over en av grensene';
            if (!near(r.eksakt, Math.max(0, r.foerSamvaer - r.samvaer))) return 'barnebidrag: samværsfradraget er ikke trukket riktig';
            if (Math.abs(r.bidrag - r.eksakt) > 5 || r.bidrag % 10 !== 0) return 'barnebidrag: avrundingen til nærmeste 10 kr stemmer ikke';
            return null;
        },
        bilkostnad: function (r) {
            if (!(r.perDogn > 0)) return 'bilkostnad: ukjent periode for trafikkforsikringsavgiften';
            var bad = allNums(r, ['avgift', 'energi', 'verditap', 'forsikring', 'service', 'andre', 'total']);
            if (bad) return 'bilkostnad: ' + bad + ' er ikke et gyldig beløp';
            if (!near(r.total, r.verditap + r.energi + r.forsikring + r.avgift + r.service + r.andre)) return 'bilkostnad: delene summerer ikke';
            if (!near(r.avgift, r.perDogn * 365)) return 'bilkostnad: trafikkforsikringsavgiften stemmer ikke';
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
        arbeidsgiveravgift: guarded('arbeidsgiveravgift'),
        reisefradrag: guarded('reisefradrag'),
        mva: guarded('mva'),
        frilanser: guarded('frilanser'),
        strom: guarded('strom'),
        bilkostnad: guarded('bilkostnad'),
        barnebidrag: guarded('barnebidrag'),
        BARNEBIDRAG: BARNEBIDRAG,
        TRAFIKKFORSIKRING: TRAFIKKFORSIKRING,
        STROM: STROM,
        AGA_SATSER: AGA_SATSER,
        REISE: REISE,
        kontroll: state
    };
})(typeof window !== 'undefined' ? window : globalThis);
