// ?log (the room adds it to this page's address when it has ?log itself: apps/room/src/Application/Utils/Log.ts): this
// page's lines go to the room, which shows them, keeps them and sends them to the local server. Without it slog()
// does nothing. Logged here: the page's life (load, hide, unload: a second load in the room's log = this page
// reloaded), errors, every tap (where it landed) and, from the other scripts, the views opening and the players.
(function () {
    var on = /[?&]log\b/.test(location.search) && window.parent !== window;
    var T0 = performance.now();
    window.slog = function () {
        if (!on) return;
        var text = [].map.call(arguments, function (a) { return typeof a === 'string' ? a : JSON.stringify(a); }).join(' ');
        text = '+' + ((performance.now() - T0) / 1000).toFixed(2) + 's ' + text;
        try { window.parent.postMessage({ type: 'log', text: text }, '*'); } catch (e) {}
    };
    if (!on) return;
    var name = function (el) {   // a short name for what a tap landed on
        if (!el || !el.tagName) return String(el);
        var s = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '');
        var t = el.closest && el.closest('.kf-f, button, a, li');
        return t && t !== el ? s + ' in ' + name(t) : s;
    };
    slog('page', 'load start', { w: innerWidth, h: innerHeight });
    addEventListener('load', function () { slog('page', 'loaded'); });
    addEventListener('error', function (e) { slog('ERROR', e.message, (e.filename || '') + ':' + e.lineno); });
    addEventListener('unhandledrejection', function (e) { slog('ERROR', 'promise', String(e.reason)); });
    addEventListener('pagehide', function (e) { slog('page', 'pagehide', { persisted: e.persisted }); });
    addEventListener('beforeunload', function () { slog('page', 'BEFOREUNLOAD (this page is going away)'); });
    addEventListener('resize', function () { slog('page', 'resize', innerWidth, innerHeight); });
    ['pointerdown', 'pointerup', 'click'].forEach(function (t) {
        document.addEventListener(t, function (e) { slog('tap', t, e.pointerType || '', Math.round(e.clientX) + ',' + Math.round(e.clientY), name(e.target), e.defaultPrevented ? '(prevented)' : ''); }, true);
    });
    // a link followed anyway (the page would navigate away)
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href]');
        setTimeout(function () { if (a && !e.defaultPrevented) slog('tap', 'LINK FOLLOWED', a.href, a.target || '(same frame)'); }, 0);
    });
})();
