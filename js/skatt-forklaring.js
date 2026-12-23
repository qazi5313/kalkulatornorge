/* ============================================
   KALKULATORNORGE.NO - "HVA BETYR SKATTEN FOR DEG?"
   Regner med js/kalk-core.js (samme kode og fasit som kalkulatoren).
   All tekst står i data-attributter på <section class="skf">, så samme fil virker på alle språk.
   Maler: {lonn} årslønn, {mnd} per måned, {aar} per år, {kr} kroner av hver hundrelapp.
   ============================================ */
(function () {
    'use strict';
    var root = document.querySelector('.skf');
    var C = window.KalkCore;
    if (!root || !C) return;

    var NEW = C.DEFAULT_TAX_YEAR, OLD = NEW - 1;
    var d = root.dataset;
    function kr(n) { return Math.round(n).toLocaleString('nb-NO') + '\u00a0kr'; }
    function fill(t, v) { return String(t || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] !== undefined ? v[k] : m; }); }
    function $(sel) { return root.querySelector(sel); }

    var PARTS = [
        ['keep', d.lKeep, function (s) { return s.netto; }],
        ['t22', d.lT22, function (s) { return s.skattAlminnelig; }],
        ['tryg', d.lTryg, function (s) { return s.trygdeavgift; }],
        ['trinn', d.lTrinn, function (s) { return s.trinnskatt; }]
    ];

    function show(lonn) {
        var n = C.skatt(lonn, 0, NEW), o = C.skatt(lonn, 0, OLD);
        // Samme avrunding som kalkulatoren viser: forskjellen mellom de avrundede årsbeløpene
        var diff = Math.round(o.total) - Math.round(n.total);
        var v = { lonn: kr(lonn), mnd: kr(Math.abs(diff) / 12), aar: kr(Math.abs(diff)) };
        $('[data-skf="answer"]').innerHTML = fill(diff >= 0 ? d.tMore : d.tLess, v);
        $('[data-skf="sub"]').textContent = fill(diff >= 0 ? d.tSubLess : d.tSubMore, v);

        var bar = $('[data-skf="bar"]');
        PARTS.forEach(function (p) { bar.querySelector('.' + p[0]).style.width = (p[2](n) / lonn * 100) + '%'; });
        bar.setAttribute('aria-label', fill(d.tBar, { lonn: kr(lonn), behold: kr(n.netto), skatt: kr(n.total) }));
        $('[data-skf="legend"]').innerHTML = PARTS.map(function (p) {
            return '<li><span class="dot" style="background:var(--skf-' + p[0] + ')"></span>' + p[1] + '<b>' + kr(p[2](n)) + '</b></li>';
        }).join('');
        $('[data-skf="hundred"]').innerHTML = fill(d.tHundred, { kr: Math.round(n.netto / lonn * 100) });
    }

    root.querySelectorAll('input[name="skf-lonn"]').forEach(function (i) {
        i.addEventListener('change', function () { show(Number(i.value)); });
    });
    var start = root.querySelector('input[name="skf-lonn"]:checked');
    show(Number(start ? start.value : 500000));

    // "Regn ut med din egen lønn": gå til skjemaet og sett markøren i lønnsfeltet
    var link = root.querySelector('[data-skf="calc"]');
    if (link) link.addEventListener('click', function (e) {
        var input = document.getElementById(link.getAttribute('href').slice(1));
        if (!input) return;
        e.preventDefault();
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(function () { input.focus({ preventScroll: true }); }, 400);
    });
})();
