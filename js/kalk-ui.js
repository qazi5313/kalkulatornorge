/* ============================================
   KALKULATORNORGE.NO - SKJEMA FOR ENGELSK OG UKRAINSK
   Regner med js/kalk-core.js (samme tall som de norske sidene).
   Alle ord kommer fra window.KALK_T, som skrives inn av tools/i18n/build.mjs.
   ============================================ */
(function () {
    'use strict';

    var T = window.KALK_T || {};
    var C = window.KalkCore;
    var calc = document.body.getAttribute('data-calc');

    function $(id) { return document.getElementById(id); }
    function num(id) { var el = $(id); return el ? parseFloat(el.value) || 0 : 0; }
    function set(id, text) { var el = $(id); if (el) el.textContent = text; }
    function show(id, on) { var el = $(id); if (el) el.style.display = on ? '' : 'none'; }

    // 144183.4 -> "144 183 kr" (mellomrom som tusenskille på alle språk, slik som på lønnsslippen)
    function kr(n) { return Math.round(n).toLocaleString('nb-NO') + '\u00a0kr'; }
    function pct(value, decimals) {
        return value.toLocaleString(T.locale || 'en-GB', { minimumFractionDigits: decimals || 0, maximumFractionDigits: decimals === undefined ? 1 : decimals }) + (T.pctSpace ? '\u00a0%' : '%');
    }
    function fill(template, values) {
        return String(template).replace(/\{(\w+)\}/g, function (m, k) { return values[k] !== undefined ? values[k] : m; });
    }
    function done() {
        var r = $('results');
        r.style.display = 'block';
        if (r.scrollIntoView) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function invalid(msg) { window.alert(msg); }

    var calculators = {
        skatt: function () {
            var year = Number($('taxYear').value) || C.DEFAULT_TAX_YEAR;
            var income = num('income'), extra = num('deductions');
            if (income <= 0) return invalid(T.invalidIncome);
            var s = C.skatt(income, extra, year);
            set('labelMinstefradrag', fill(T.minstefradragLabel, { rate: pct(46), max: kr(s.rates.minstefradragMax) }));
            set('labelTrygdeavgift', fill(T.trygdeavgiftLabel, { rate: pct(s.rates.trygdeavgift * 100) }));
            set('resultBrutto', kr(income));
            set('resultMinstefradrag', '−' + kr(s.minstefradrag));
            set('resultPersonfradrag', '−' + kr(s.personfradrag));
            set('resultEgneFradrag', extra > 0 ? '−' + kr(extra) : kr(0));
            set('resultAlminnelig', kr(s.alminnelig));
            set('resultTrinnskatt', kr(s.trinnskatt));
            set('resultKommuneskatt', kr(s.skattAlminnelig));
            set('resultTrygdeavgift', kr(s.trygdeavgift));
            set('resultTotalSkatt', kr(s.total));
            set('resultProsent', pct(s.prosent, 1));
            set('resultNettoAar', kr(s.netto));
            set('resultNettoMaaned', kr(s.nettoMaaned));
            var prev = C.TAX_RATES_BY_YEAR[year - 1] ? C.skatt(income, extra, year - 1) : null;
            if (prev) {
                var diff = s.total - prev.total;
                set('resultCompare', fill(diff <= 0 ? T.compareLess : T.compareMore, { amount: kr(Math.abs(diff)), year: year - 1 }));
            }
            done();
        },

        bruttoNetto: function () {
            var year = Number($('taxYear').value) || C.DEFAULT_TAX_YEAR;
            var input = num('salary');
            if (input <= 0) return invalid(T.invalidAmount);
            var brutto = mode === 'nettoToBrutto' ? C.bruttoFraNetto(input, year) : input;
            var s = C.skatt(brutto, 0, year);
            set('labelTrygdeavgift', fill(T.trygdeavgiftLabel, { rate: pct(s.rates.trygdeavgift * 100) }));
            set('resultBrutto', kr(brutto));
            set('resultTrinnskatt', kr(s.trinnskatt));
            set('resultSkattAlm', kr(s.skattAlminnelig));
            set('resultTrygdeavgift', kr(s.trygdeavgift));
            set('resultTotalSkatt', kr(s.total));
            set('resultSkatteprosent', pct(s.prosent, 1));
            set('resultNettoAar', kr(s.netto));
            set('resultNettoMaaned', kr(s.nettoMaaned));
            done();
        },

        feriepenger: function () {
            var grunnlag = num('salary');
            if (grunnlag <= 0) return invalid(T.invalidBasis);
            var rate = parseFloat($('rate').value);
            var f = C.feriepenger(grunnlag, rate, $('over60').checked);
            set('resultGrunnlag', kr(grunnlag));
            set('resultSats', pct(f.totalRate * 100, 1));
            show('rowBonus', f.bonus > 0);
            set('resultBonus', '+' + kr(f.bonus));
            set('resultDager', rate === 0.102 ? T.weeks4 : T.weeks5);
            set('resultTotal', kr(f.total));
            done();
        },

        sykepenger: function () {
            var maaned = num('salary'), dager = Math.round(num('sickDays'));
            var type = $('employmentType').value;
            if (maaned <= 0) return invalid(T.invalidSalary);
            if (dager <= 0 || dager > 260) return invalid(T.invalidDays);
            var s = C.sykepenger(maaned, dager, type);
            set('resultAarslonn', kr(s.grunnlag) + (s.over6G ? ' ' + T.max6G : ''));
            set('resultDagssats', kr(s.dagsats));
            show('rowArbeidsgiver', type !== 'selfEmployed');
            show('rowNAV', type === 'selfEmployed' || s.navDager > 0);
            set('resultArbeidsgiver', kr(s.arbeidsgiver) + ' (' + fill(T.days, { n: s.arbeidsgiverDager }) + ')');
            set('resultNAV', kr(s.nav) + ' (' + fill(T.days, { n: s.navDager }) + ')');
            set('resultDager', fill(T.days, { n: s.betalteDager }));
            set('resultProsent', pct(s.dekning));
            set('resultTotal', kr(s.total));
            set('resultInfo', type === 'selfEmployed' && dager <= 16 ? T.selfFirst16 : (type === 'selfEmployed' ? T.selfInfo : T.employeeInfo));
            done();
        },

        overtid: function () {
            var maaned = num('salary'), perUke = num('hoursPerWeek') || 37.5, timer = num('overtimeHours');
            var prosent = parseInt($('overtimeType').value, 10) || 40;
            if (maaned <= 0) return invalid(T.invalidSalary);
            if (timer <= 0) return invalid(T.invalidHours);
            var o = C.overtid(maaned, perUke, timer, prosent);
            set('resultTimelonn', kr(o.timelonn) + T.perHour);
            set('resultTillegg', '+' + kr(o.tillegg) + T.perHour);
            set('resultTimeMedTillegg', kr(o.medTillegg) + T.perHour);
            set('resultTimer', fill(T.hours, { n: timer.toLocaleString(T.locale || 'en-GB') }));
            set('resultProsent', pct(prosent));
            set('resultTotal', kr(o.total));
            done();
        }
    };

    // Brutto/netto: velg retning
    var mode = 'bruttoToNetto';
    function setMode(m) {
        mode = m;
        ['bruttoToNetto', 'nettoToBrutto'].forEach(function (k) {
            var b = $('btn-' + k);
            if (!b) return;
            b.classList.toggle('active', k === m);
            b.setAttribute('aria-pressed', k === m ? 'true' : 'false');
        });
        set('salaryLabel', m === 'bruttoToNetto' ? T.grossLabel : T.netLabel);
        set('salaryHint', m === 'bruttoToNetto' ? T.grossHint : T.netHint);
        $('results').style.display = 'none';
    }
    document.querySelectorAll('[data-mode]').forEach(function (b) {
        b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
    });

    var run = calculators[calc];
    if (!run) return;
    document.querySelectorAll('.calc-btn').forEach(function (b) { b.addEventListener('click', run); });
    document.querySelectorAll('.calc-box input').forEach(function (el) {
        el.addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
    });
    var year = $('taxYear');
    if (year) year.addEventListener('change', function () { if ($('results').style.display === 'block') run(); });
})();
