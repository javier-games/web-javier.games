// The page in English, Japanese or Spanish, the same choice as the room's and the phone site's: the last one made
// (a cookie on the parent domain, localStorage as fallback), else the first of the device's languages there is, else
// English. Loaded in the head, before anything paints. I18N.apply() fills every [data-i18n] element (its text),
// [data-i18n-title] and [data-i18n-aria]; the parts drawn by script (profile.js, reel.js) ask I18N.t and redraw on
// 'langchange'. A choice made here (the language row above the status, profile.js) reaches the room around the page
// through a BroadcastChannel, and one made in the room reaches here the same way.
(function () {
    // the words: this page's labels (content/ui.json) and the résumé (content/resume.json, from exp-resume), set by
    // text.js, which content/text.js writes from them
    var TEXT = window.TEXT, T = TEXT.ui, R = TEXT.resume;
    var LANGS = R.langs, root = document.documentElement;
    var DOMAIN = /(^|\.)javier\.games$/.test(location.hostname) ? '; domain=javier.games' : '';
    function readChoice() {
        var m = document.cookie.match(/(?:^|; )lang=(en|ja|es)/);
        if (m) return m[1];
        try { var v = localStorage.getItem('lang'); return LANGS.indexOf(v) >= 0 ? v : null; } catch (e) { return null; }
    }
    function saveChoice(v) {
        document.cookie = 'lang=' + v + DOMAIN + '; path=/; max-age=31536000; samesite=lax' + (location.protocol === 'https:' ? '; secure' : '');
        try { localStorage.setItem('lang', v); } catch (e) {}
    }
    function fromDevice() {
        var l = (navigator.languages || [navigator.language || 'en']).map(function (x) { return String(x).slice(0, 2).toLowerCase(); });
        for (var i = 0; i < l.length; i++) if (LANGS.indexOf(l[i]) >= 0) return l[i];
        return 'en';
    }
    var lang = readChoice() || fromDevice(), bc = null;
    try { bc = new BroadcastChannel('jg-lang'); } catch (e) {}
    root.lang = lang;
    function t(k) { return (T[lang] && T[lang][k]) != null ? T[lang][k] : T.en[k] != null ? T.en[k] : k; }
    // a résumé value in the language ({en, ja, es}, or one for all), with {{exp-years}} filled: the full years since
    // the career start, as the résumé documents count them (the number grows on the start month's anniversary)
    function years() { var s = R.careerStart.split('-'), n = new Date(); return n.getFullYear() - +s[0] - (n.getMonth() + 1 < +s[1] ? 1 : 0); }
    function r(v) { v = v && typeof v === 'object' ? (v[lang] != null ? v[lang] : v.en) : v; return String(v == null ? '' : v).replace(/\{\{\s*exp-years\s*\}\}/g, years()); }
    /** "OPEN VIMEO" / "VIMEOで開く" / "ABRIR EN VIMEO" */
    function openIn(site) { return lang === 'ja' ? site + t('v.open') : t('v.open') + ' ' + site; }
    function apply() {
        root.lang = lang;
        document.querySelectorAll('[data-i18n]').forEach(function (e) { e.textContent = t(e.dataset.i18n); });
        document.querySelectorAll('[data-i18n-title]').forEach(function (e) { e.title = t(e.dataset.i18nTitle); });
        document.querySelectorAll('[data-i18n-aria]').forEach(function (e) { e.setAttribute('aria-label', t(e.dataset.i18nAria)); });
        // résumé fields by name (data-resume="headline"), capitals where the page sets them (data-upper)
        document.querySelectorAll('[data-resume]').forEach(function (e) { var v = r(R[e.dataset.resume]); e.textContent = e.hasAttribute('data-upper') ? v.toUpperCase() : v; });
        dispatchEvent(new Event('langchange'));
    }
    function show(v) { lang = v; apply(); }
    function set(v) { if (LANGS.indexOf(v) < 0 || v === lang) return; saveChoice(v); show(v); if (bc) bc.postMessage(v); window.stats('lang/' + v, null, true); }
    if (bc) bc.onmessage = function (e) { if (LANGS.indexOf(e.data) >= 0 && e.data !== lang) show(e.data); };   // set in the room
    addEventListener('pageshow', function () { var c = readChoice(); if (c && c !== lang) show(c); });
    window.I18N = { t: t, r: r, resume: R, openIn: openIn, apply: apply, set: set, LANGS: LANGS, get lang() { return lang; } };
})();
