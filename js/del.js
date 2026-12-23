/* «Lagre eller del»: Del-knappen (telefonens egen delemeny), X, Facebook, LinkedIn og Kopier lenke.
   Lenken er sidens kanoniske adresse, så hver språkversjon deler seg selv. Tekstene står i
   data-t-*-attributtene på kortet, slik at de oversettes sammen med resten av siden. */
(function () {
    function init() {
        document.querySelectorAll('.kr-delbar').forEach(function (bar) {
            var canon = document.querySelector('link[rel="canonical"]');
            var url = canon ? canon.href : location.href.split('#')[0];
            var title = document.title;
            var status = bar.querySelector('.kr-status');
            var timer;
            function say(text) {
                if (!status) return;
                status.textContent = text;
                clearTimeout(timer);
                timer = setTimeout(function () { status.textContent = ''; }, 3000);
            }
            var links = {
                x: 'https://twitter.com/intent/tweet?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(title),
                fb: 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url),
                li: 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url)
            };
            bar.querySelectorAll('a[data-del]').forEach(function (a) {
                a.href = links[a.getAttribute('data-del')];
                a.target = '_blank';
                a.rel = 'noopener';
            });
            var native = bar.querySelector('[data-del="native"]');
            if (native) {
                if (navigator.share) {
                    native.hidden = false;
                    native.addEventListener('click', function () {
                        navigator.share({ title: title, url: url }).catch(function () {});
                    });
                } else {
                    native.hidden = true;
                }
            }
            var copy = bar.querySelector('[data-del="copy"]');
            if (copy) copy.addEventListener('click', function () {
                var ok = bar.getAttribute('data-t-kopiert') || 'Lenken er kopiert';
                var fail = bar.getAttribute('data-t-ikke-kopiert') || 'Kunne ikke kopiere lenken';
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(url).then(function () { say(ok); }, function () { say(fail + ': ' + url); });
                } else {
                    say(fail + ': ' + url);
                }
            });
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
