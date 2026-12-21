// The screen turning on. In the room the page is loaded with ?power=off: only its globe shows, small in the middle,
// inside the room's standby screen (the class is set by the line in index.html's head, before anything shows; style.css
// html.off; the room's CrtEffect.ts) until the room sends { type: 'power-on' } (the first time the camera reaches the
// screen view, where it can be clicked: Interaction.ts, MonitorScreen.ts). Then the room's last radar ring crosses the screen, the globe
// grows out with it and settles into its place, and the profile builds itself around it: see radar().
// Opened on its own, the page is simply on.
(function () {
    var root = document.documentElement;
    if (!root.classList.contains('off')) return;
    var canvas = document.getElementById('canvas'), done = false;
    var PIECES = '.photo, .corner, .f-name, .f-role, .f-status, .stamp, .map, .exp .lab, .exp-bar, .exp-info, .f-lang, .thumb, .aside-body .lab, .link';
    var GL = '#%&@$<>/\\=+*0123456789ABCDEFXZ';   // (no block characters: they flashed as solid squares)

    var orig = new Map();   // every text's own value, taken before any decoding (pieces nest: a role's date is in its entry)
    function decode(el, ms) {   // the element's text out of noise, left to right
        var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [], n;
        while ((n = w.nextNode())) if (orig.has(n)) nodes.push([n, orig.get(n)]);
        if (!nodes.length) return;
        var t0 = performance.now();
        (function step() {
            var t = (performance.now() - t0) / ms, end = t >= 1;
            nodes.forEach(function (p) {
                var s = p[1], k = Math.floor(t * s.length * 1.2);
                p[0].nodeValue = end ? s : s.split('').map(function (c, j) { return c === ' ' || j < k ? c : GL[(Math.random() * GL.length) | 0]; }).join('');
            });
            if (!end) requestAnimationFrame(step);
        })();
    }

    function on() {
        if (done) return; done = true;
        slog('power', 'on');
        var pieces = [].slice.call(document.querySelectorAll(PIECES));
        pieces.forEach(function (e) { e.style.visibility = 'hidden'; });
        var tw = document.createTreeWalker(document.querySelector('.profile'), NodeFilter.SHOW_TEXT), t;
        while ((t = tw.nextNode())) if (t.nodeValue.trim()) orig.set(t, t.nodeValue);
        root.classList.remove('off');
        radar(pieces);
    }
    // The room's standby screen is a radar around the globe, which this page shows alone in the middle while off
    // (style.css html.off). Turning on, the room's last ring crosses the screen as its standby screen fades off the
    // empty page (CrtEffect.ts WAVE) and the globe grows out with it, then settles into its place (globe.js globeIntro,
    // GLIDE ms in all). Until it is there the page stays bare (html.building: no rules); then the rest builds, AROUND ms
    // from the globe's nearest pieces to its farthest, each fading in, its text decoded (on a phone only the name's
    // lines, and no brightness: filters on this page there made the browser reload); then the globe's names, the latest
    // company's frames, and the reel last
    var GLIDE = 1700, AROUND = 700, DECODE = 520, FRAMES = 2600;
    function radar(pieces) {
        var map = document.querySelector('.map'), box = canvas.getBoundingClientRect(), H = box.height;
        root.classList.add('building');
        // where it ends up (measured before its animation moves it), for the rest to build from
        var m = map.getBoundingClientRect(), s = box.width / 1952, h = window.globeHome, gx = m.left + h.cx * s, gy = m.top + h.cy * s;
        map.style.visibility = '';
        if (window.globeIntro) window.globeIntro(GLIDE);
        setTimeout(function () { root.classList.remove('building'); }, GLIDE);
        var lastF = 0, reel = document.querySelector('.thumb');
        function appear(e) {
            e.style.visibility = '';
            // a fade (only opacity on a phone: filters on this page there made the browser reload)
            e.animate(window.PHONE ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, filter: 'brightness(1.8)' }, { opacity: 1, filter: 'brightness(1)' }],
                { duration: 380, easing: 'ease-out' });
        }
        pieces.forEach(function (e) {
            if (e === map || e === reel) return;
            var r = e.getBoundingClientRect();
            var ex = Math.max(r.left - gx, 0, gx - r.right), ey = Math.max(r.top - gy, 0, gy - r.bottom);
            var f = Math.min(1, Math.sqrt(ex * ex + ey * ey) / H / 1.2);
            lastF = Math.max(lastF, f);
            setTimeout(function () {
                appear(e);
                if (!window.PHONE || e.matches('.f-name, .f-role, .f-status')) decode(e, DECODE);
            }, GLIDE + 40 + AROUND * f);
        });
        // then the globe's names, once every piece has finished coming in (its fade, 380 ms, and its decoding, 520); then
        // the latest company's project frames open beside it, as if it had been clicked (profile.js expSelect: the globe
        // turns to it and they draw themselves in, FRAMES ms); the reel comes last
        var names = GLIDE + 40 + AROUND * lastF + DECODE;
        setTimeout(function () { if (window.globeLabels) window.globeLabels(DECODE); }, names);
        setTimeout(function () { if (window.expSelect && window.EXP && EXP.length) window.expSelect(EXP[0]); }, names + DECODE);
        setTimeout(function () { if (reel) appear(reel); }, names + DECODE + FRAMES);
    }
    addEventListener('message', function (e) { if (e.source === window.parent && e.data && e.data.type === 'power-on') on(); });
    // loaded after the room already turned it on (a slow connection): ask
    if (window.parent !== window) window.parent.postMessage({ type: 'power?' }, '*');
    window.powerOn = on;   // for checking it by hand
})();
