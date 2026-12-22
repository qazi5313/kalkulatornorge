/* ============================================
   KALKULATORNORGE.NO - SPRÅKVALG (Norsk / English / Українська)
   Legger en språkknapp ved siden av knappen for mørk modus.
   Hver kalkulator som finnes på flere språk står i PAGES.
   Nye oversatte sider: legg dem til her, i sitemap.xml og med hreflang i <head>.
   ============================================ */
(function () {
    'use strict';

    // norsk fil -> engelsk/ukrainsk filnavn (samme navn i /en/ og /uk/)
    var PAGES = {
        'skatt.html': 'tax-calculator.html',
        'brutto-netto.html': 'gross-to-net-salary.html',
        'feriepenger.html': 'holiday-pay.html',
        'sykepenger.html': 'sick-pay.html',
        'overtid.html': 'overtime-pay.html'
    };

    var LANGS = [
        { code: 'no', short: 'NO', name: 'Norsk', base: '/' },
        { code: 'en', short: 'EN', name: 'English', base: '/en/' },
        { code: 'uk', short: 'УКР', name: 'Українська', base: '/uk/' }
    ];

    var TEXT = {
        no: { button: 'Velg språk', partial: 'English og українська finnes for skatt, brutto/netto, feriepenger, sykepenger og overtid. Resten av sidene er på norsk.', missing: 'Denne siden finnes bare på norsk. Språkvalget tar deg til oversikten over oversatte kalkulatorer.' },
        en: { button: 'Choose language', partial: 'Five calculators are available in English. The rest of the site is in Norwegian.', missing: '' },
        uk: { button: 'Обрати мову', partial: 'Українською доступні п’ять калькуляторів. Решта сайту норвезькою.', missing: '' }
    };

    var root = document.documentElement;
    var htmlLang = (root.getAttribute('lang') || 'no').toLowerCase();
    var current = htmlLang.indexOf('en') === 0 ? 'en' : (htmlLang.indexOf('uk') === 0 ? 'uk' : 'no');

    // Finn hvilken side vi står på, uavhengig av språk
    var path = window.location.pathname.replace(/\/index\.html$/, '/');
    var file = path.split('/').pop() || '';
    var noFile = null;
    if (current === 'no') {
        if (PAGES[file]) noFile = file;
    } else {
        Object.keys(PAGES).forEach(function (k) { if (PAGES[k] === file) noFile = k; });
    }
    var isHome = file === '' || file === 'index.html';

    function urlFor(lang) {
        if (lang.code === 'no') return noFile ? '/' + noFile : '/';
        if (noFile) return lang.base + PAGES[noFile];
        return lang.base;
    }

    var GLOBE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20a15 15 0 0 1 0-20z"/></svg>';
    var CHEVRON = '<svg class="lang-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
    var TICK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

    function build() {
        var header = document.querySelector('.header-content');
        if (!header || header.querySelector('.lang-switch')) return;
        var t = TEXT[current];
        var cur = LANGS.filter(function (l) { return l.code === current; })[0];

        var wrap = document.createElement('div');
        wrap.className = 'lang-switch';

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lang-btn';
        btn.setAttribute('aria-haspopup', 'true');
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-label', t.button + ': ' + cur.name);
        btn.innerHTML = GLOBE + '<span class="lang-name">' + cur.name + '</span><span class="lang-short">' + cur.short + '</span>' + CHEVRON;

        var menu = document.createElement('div');
        menu.className = 'lang-menu';
        menu.hidden = true;
        var html = '<ul>';
        LANGS.forEach(function (l) {
            var on = l.code === current;
            html += '<li><a href="' + urlFor(l) + '" hreflang="' + (l.code === 'no' ? 'nb' : l.code) + '" lang="' + (l.code === 'no' ? 'nb' : l.code) + '" data-lang="' + l.code + '"' +
                (on ? ' aria-current="true" class="on"' : '') + '><span>' + l.name + '</span>' + (on ? TICK : '') + '</a></li>';
        });
        html += '</ul>';
        var note = current === 'no' && !noFile && !isHome ? t.missing : t.partial;
        if (note) html += '<p class="lang-note">' + note + '</p>';
        menu.innerHTML = html;

        wrap.appendChild(btn);
        wrap.appendChild(menu);

        var toggle = header.querySelector('.theme-toggle');
        if (toggle) header.insertBefore(wrap, toggle); else header.appendChild(wrap);

        function setOpen(open) {
            menu.hidden = !open;
            btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            wrap.classList.toggle('open', open);
        }
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            setOpen(menu.hidden);
            if (!menu.hidden) {
                var first = menu.querySelector('a');
                if (first && e.detail === 0) first.focus(); // tastatur: flytt fokus inn i menyen
            }
        });
        document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) setOpen(false); });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus(); }
        });
        menu.addEventListener('click', function (e) {
            var a = e.target.closest('a[data-lang]');
            if (a) { try { localStorage.setItem('kalk-lang', a.getAttribute('data-lang')); } catch (err) { /* privat modus */ } }
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
    else build();
})();
