// The profile's globe: an orthographic wireframe turning slowly, the coastlines (land.js) over its grid, and a square
// where each company was. globeFocus(country, company) eases that country to the front and holds it (profile.js);
// globeSettled() says it has arrived, globeProject(country) where its square is on the page; globeSelect(company) marks the
// selected role's company amber (the current one at first).
(function () {
    var c = document.getElementById('globe'), g = c.getContext('2d'), R = 190, cx = 435, cy = 375, tilt = 0.38;
    // a polyline on the sphere: each [lon, lat] step split in short pieces so long coasts bend with the globe
    var LANDPTS = window.LAND.map(function (a) {
        var out = [];
        for (var i = 0; i < a.length - 2; i += 2) for (var k = 0; k < 4; k++) out.push([(a[i] + (a[i + 2] - a[i]) * k / 4) * Math.PI / 180, (a[i + 1] + (a[i + 3] - a[i + 1]) * k / 4) * Math.PI / 180]);
        out.push([a[a.length - 2] * Math.PI / 180, a[a.length - 1] * Math.PI / 180]);
        return out;
    });
    // where the companies were: a city per country (lat, lon), their names (the résumé's, content/resume.json) by it,
    // newest first
    var CITY = { Japan: [35.68, 139.69], Colombia: [4.71, -74.07], Mexico: [19.43, -99.13] }, SITES = [], COUNTRY = {};
    I18N.resume.experience.forEach(function (c) {
        if (!CITY[c.country]) { console.warn('globe.js: no city for ' + c.country); return; }
        if (!(c.country in COUNTRY)) { COUNTRY[c.country] = SITES.length; SITES.push([CITY[c.country][0], CITY[c.country][1], []]); }
        SITES[COUNTRY[c.country]][2].push(c.company.toUpperCase());
    });
    // the names in the label face; the hovered or selected company's a size up. Some are drawn shorter than the company's
    // name (which the rest of the page still knows them by)
    var SHORT = { 'PRETIA TECHNOLOGIES': 'PRETIA' }, shown = function (n) { return SHORT[n] || n; };
    var lab = document.querySelector('.lab'), labSize = 22, labFam = "'IBM Plex Mono', monospace", BIG = 1.12;
    var font = function (big, k) { return Math.round(labSize * (big ? BIG : 1) * (k || 1)) + 'px ' + labFam; };
    document.fonts.ready.then(function () { if (lab) { var cs = getComputedStyle(lab); labSize = parseFloat(cs.fontSize); labFam = cs.fontFamily; } });
    function proj(lon, la, rot) {
        var x = Math.cos(la) * Math.sin(lon + rot), y = Math.sin(la), z = Math.cos(la) * Math.cos(lon + rot);
        var y2 = y * Math.cos(tilt) - z * Math.sin(tilt), z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
        return [cx + x * R, cy - y2 * R, z2];
    }
    function line(pts, front) {
        g.beginPath(); var on = false;
        pts.forEach(function (p) { if ((p[2] > 0) === front) { on ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); on = true; } else on = false; });
        g.stroke();
    }
    // turning on its own; globeFocus(country, company) eases the country's site to the front (below)
    var rot = 0, last = null, target = null, focusName = null, drag = null, fling = 0, selName = I18N.resume.experience[0].company.toUpperCase();   // the latest company, selected at first
    window.globeSelect = function (company) { selName = company.toUpperCase(); };
    // it always spins; a company pointed at or chosen comes first: the globe turns there, holds it HOLD ms, then its spin
    // comes back gradually (RAMP ms), the company's square carried round with it. resumeAt: when the spin starts coming
    // back (null while it turns to a company)
    var HOLD = 2500, RAMP = 3000, resumeAt = null;
    window.globeFocus = function (country, company) {
        var st = country && SITES[COUNTRY[country]];
        target = st ? -st[1] * Math.PI / 180 : null; focusName = st ? company.toUpperCase() : null;
        resumeAt = st ? null : performance.now();
    };
    window.globeSettled = function () { return target !== null && resumeAt !== null; };   // (arrived, or let go after)
    window.globeProject = function (country) {
        var st = SITES[COUNTRY[country]]; if (!st) return null;
        var p = proj(st[1] * Math.PI / 180, st[0] * Math.PI / 180, rot), r = c.getBoundingClientRect();
        return { x: r.left + p[0] * r.width / c.width, y: r.top + p[1] * r.height / c.height, z: p[2] };
    };
    // how far below the globe's centre a country's square sits once turned to the front, in globe radii (profile.js
    // places frames clear of its names)
    window.globeSiteDrop = function (country) {
        var st = SITES[COUNTRY[country]]; if (!st) return 0;
        var lon = st[1] * Math.PI / 180;
        return (proj(lon, st[0] * Math.PI / 180, -lon)[1] - cy) / R;
    };
    var root = document.documentElement;
    var hits = [], labelA = root.classList.contains('building') || root.classList.contains('off') ? 0 : 1;
    // with the room's radar turn-on the names wait for the rest of the page to finish building, then come in like its
    // texts: fading in while decoding out of noise, left to right (power.js decode, the same glyphs)
    var labelsHeld = root.classList.contains('off'), labelDecode = null;
    var GL = '#%&@$<>/\\=+*0123456789ABCDEFXZ';
    window.globeLabels = function (ms) { labelsHeld = false; labelDecode = { t0: performance.now(), ms: ms }; };
    function noisy(name) {
        if (!labelDecode) return name;
        var t = (performance.now() - labelDecode.t0) / labelDecode.ms;
        if (t >= 1) { labelDecode = null; return name; }
        var k = Math.floor(t * name.length * 1.2);
        return name.split('').map(function (ch, j) { return ch === ' ' || j < k ? ch : GL[(Math.random() * GL.length) | 0]; }).join('');
    }
    var STANDBY_SPIN = 10, spin = root.classList.contains('off') ? STANDBY_SPIN : 1;   // (1: a turn in ~2.6 min)
    // globeIntro(ms), the turn-on with the room's radar standby (power.js): from the middle of the screen, where it waited
    // small (style.css html.off), it grows and spins faster until it covers where it will be, then shrinks into its
    // place as its spin slows: its far edge stays put while the rest closes in. Drawn into a canvas over the whole page
    // meanwhile (not scaled with CSS, which would blur its lines)
    var HOME = { cx: 435, cy: 375, R: 190 }, FROM = { x: 0, y: -229 }, STANDBY = 0.4547, GROW = 0.38, FAST = 22;
    var OX = 541.5, OY = 351.5;   // the canvas's place on the page (.map's place plus its border)
    // (FROM: from there to the middle of the screen, 976.5, 497.5, where it waits while off: style.css html.off .map)
    window.globeHome = HOME;   // for power.js, which builds the page out from it
    var intro = null;
    function wide(on) {
        c.width = on ? 1952 : 850; c.height = on ? 992 : 590;
        c.style.left = on ? -OX + 'px' : ''; c.style.top = on ? -OY + 'px' : '';
        cx = HOME.cx + (on ? OX : 0); cy = HOME.cy + (on ? OY : 0); R = HOME.R;
    }
    window.globeIntro = function (ms) { intro = { t0: null, ms: ms }; wide(true); };
    var ease = function (x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
    var lineK = 1;   // its lines a little thicker while it is big, thinner while small
    function introStep(t) {
        if (intro.t0 === null) intro.t0 = t;
        var x = Math.min(1, (t - intro.t0) / intro.ms), d = Math.hypot(FROM.x, FROM.y), big = (d + HOME.R) / HOME.R, k, u = 0;
        if (x < GROW) { var a = (1 - Math.cos(Math.PI * x / GROW)) / 2; k = STANDBY + (big - STANDBY) * a; spin = STANDBY_SPIN + (FAST - STANDBY_SPIN) * a; }
        else { u = ease((x - GROW) / (1 - GROW)); k = big + (1 - big) * u; spin = FAST + (1 - FAST) * u; }
        cx = HOME.cx + OX + FROM.x * (1 - u); cy = HOME.cy + OY + FROM.y * (1 - u); R = HOME.R * k;
        lineK = k < 1 ? k : Math.sqrt(k);
        if (x >= 1) { intro = null; spin = 1; lineK = 1; wide(false); }
    }
    function frame(t) {
        // while the screen is off (power.js: in the room, until the camera first gets there) the globe is all that shows,
        // in the middle of the room's standby screen (html.off): it turns only 15 times a second then, as the page
        // shares the phone's main thread with the room's loading screen
        if (root.classList.contains('off') && last !== null && t - last < 66) { requestAnimationFrame(frame); return; }
        var dt = last === null ? 0 : Math.min(t - last, 100); last = t;
        // faster while it is the standby screen's centre (html.off), easing back to its own pace once on
        if (intro) introStep(t);
        else spin += ((root.classList.contains('off') ? STANDBY_SPIN : 1) - spin) * Math.min(1, dt * 0.0015);
        if (drag) ;   // turned by hand (below)
        else if (fling) { rot += fling * dt; fling *= Math.pow(0.996, dt); if (Math.abs(fling) < 0.00004) fling = 0; }   // let go: it coasts to a stop
        else if (target !== null && resumeAt === null) {
            var d = target - rot; d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; rot += d * Math.min(1, dt * 0.006);
            if (Math.abs(d) < 0.02) resumeAt = t + HOLD;
        } else {
            var u2 = resumeAt === null ? 1 : Math.max(0, Math.min(1, (t - resumeAt) / RAMP));
            rot += dt * 0.00004 * spin * u2 * u2 * (3 - 2 * u2);
        }
        // the names fade in once it is on and in its place
        labelA += ((root.classList.contains('off') || root.classList.contains('building') || labelsHeld ? 0 : 1) - labelA) * Math.min(1, dt * 0.006);
        g.clearRect(0, 0, c.width, c.height);
        [false, true].forEach(function (front) {
            g.strokeStyle = front ? 'rgba(160,230,200,0.3)' : 'rgba(80,140,115,0.12)'; g.lineWidth = lineK;
            for (var la = -75; la <= 75; la += 15) { var p = []; for (var lo = 0; lo <= 360; lo += 6) p.push(proj(lo * Math.PI / 180, la * Math.PI / 180, rot)); line(p, front); }
            for (var lo2 = 0; lo2 < 360; lo2 += 20) { var q = []; for (var la2 = -90; la2 <= 90; la2 += 6) q.push(proj(lo2 * Math.PI / 180, la2 * Math.PI / 180, rot)); line(q, front); }
        });
        // the land over the grid: the far side faint, the near side bright
        [false, true].forEach(function (front) {
            g.strokeStyle = front ? 'rgba(210,241,226,0.95)' : 'rgba(80,140,115,0.25)'; g.lineWidth = (front ? 1.4 : 1) * lineK; g.lineJoin = 'round';
            LANDPTS.forEach(function (pts) { line(pts.map(function (q) { return proj(q[0], q[1], rot); }), front); });
        });
        g.strokeStyle = 'rgba(160,230,200,0.9)'; g.lineWidth = 1.5 * lineK; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
        // where the companies are: a square per city, their names beside it; the selected one amber. Where each name is
        // drawn is kept (hits) for globeLabelAt: they can be pointed at and clicked like the ruler's bars (profile.js)
        hits = [];
        SITES.forEach(function (st) {
            var p = proj(st[1] * Math.PI / 180, st[0] * Math.PI / 180, rot), x = Math.round(p[0]) + 0.5, y = Math.round(p[1]) + 0.5;
            if (p[2] <= 0) { g.strokeStyle = 'rgba(80,140,115,0.35)'; g.lineWidth = 1; g.strokeRect(x - 2.5, y - 2.5, 5, 5); return; }
            var a = Math.min(1, p[2] * 4), now = st[2].indexOf(selName) >= 0, col = now ? '242,163,58' : '210,241,226';
            g.globalAlpha = a;
            g.fillStyle = 'rgb(4,10,8)'; g.fillRect(x - 4, y - 4, 8, 8);
            g.strokeStyle = 'rgb(' + col + ')'; g.lineWidth = 1.5; g.strokeRect(x - 4, y - 4, 8, 8);
            if (now) { g.fillStyle = 'rgb(' + col + ')'; g.fillRect(x - 2, y - 2, 4, 4); }
            // the names on the side of the square where they fit inside the canvas, the right if both; none while the
            // screen is off or turning on (power.js radar(): they come with the rest once the globe is in its place)
            if (labelA < 0.01) { g.globalAlpha = 1; return; }
            g.globalAlpha *= labelA;
            g.textBaseline = 'middle';
            var big1 = focusName || selName;   // the name in amber is a size up: the hovered company's, else the selected one's
            var lw = Math.max.apply(null, st[2].map(function (n) { g.font = font(n === big1); return g.measureText(shown(n)).width; }));
            // on the globe's outer side: the right while the square is on its left half, the left once it crosses the middle
            // (a few px either way before flipping, so they don't flicker there); the other side only if they don't fit,
            // with the selected name shrunk to fit if neither does
            var rR = c.width - x - 15, rL = x - 15;
            // (not while it turns to a company someone pointed at or chose: the name would jump away from the pointer)
            var turning = target !== null && resumeAt === null && !drag;
            if (st.right === undefined) st.right = x < cx + 8;
            else if (turning) ;
            else if (st.right && x > cx + 16) st.right = false; else if (!st.right && x < cx + 8) st.right = true;
            var right = st.right;
            if (lw > (right ? rR : rL) && lw <= (right ? rL : rR)) right = !right;
            var lx = right ? x + 12 : x - 12;
            var big0 = st[2].indexOf(big1) >= 0 ? (g.font = font(true), g.measureText(shown(big1)).width) : 0;
            var fit = big0 ? Math.max(1 / BIG, Math.min(1, (right ? rR : rL) / big0)) : 1;
            g.textAlign = right ? 'left' : 'right';
            // stacked round the square, the selected one's line taller, with room between them
            var hs = st[2].map(function (n) { return n === big1 ? 32 : 27; }), tot = hs.reduce(function (a, b) { return a + b; }, 0), acc = 0;
            st[2].forEach(function (name, i) {
                var big = name === big1, ty = y - tot / 2 + acc + hs[i] / 2; acc += hs[i];
                g.font = font(big, big ? fit : 1); var w = g.measureText(shown(name)).width, hh = big ? 20 : 16;
                g.fillStyle = 'rgba(4,10,8,0.8)'; g.fillRect(right ? lx - 3 : lx - w - 3, ty - hh / 2, w + 6, hh);
                if (labelA > 0.5) hits.push({ name: name, x0: right ? lx - 6 : lx - w - 6, x1: right ? lx + w + 6 : lx + 6, y0: ty - hs[i] / 2, y1: ty + hs[i] / 2 });
                g.fillStyle = focusName ? (name === focusName ? 'rgb(242,163,58)' : 'rgb(134,187,165)') : name === selName ? 'rgb(242,163,58)' : 'rgb(210,241,226)'; g.fillText(noisy(shown(name)), lx, ty);
            });
            g.globalAlpha = 1;
        });
        requestAnimationFrame(frame);
    }
    document.fonts.ready.then(function () { requestAnimationFrame(frame); });
    // turned by hand: dragged across, it follows the pointer and coasts on when let go, then its spin comes back
    // gradually, as after turning to a company. The canvas lets the pointer through (profile.js asks it about its
    // names), so the drag is caught on the page, inside the globe's circle and not on what is over it. A drag isn't a
    // click: globeDragged() says one just ended
    var NOT = '.kf-f, .exp, .aside-body, .file, .view, a, button', dragEnd = 0;
    function onGlobe(e) {
        var r = c.getBoundingClientRect(), k = r.width / c.width;
        return Math.hypot(e.clientX - (r.left + cx * k), e.clientY - (r.top + cy * k)) <= R * k && !(e.target.closest && e.target.closest(NOT));
    }
    document.addEventListener('pointerdown', function (e) {
        if (intro || root.classList.contains('off') || e.button || !onGlobe(e)) return;
        drag = { id: e.pointerId, x: e.clientX, x0: e.clientX, t: performance.now(), v: 0, moved: false };
        fling = 0; root.classList.add('globe-drag');
    });
    document.addEventListener('pointermove', function (e) {
        root.classList.toggle('on-globe', !!drag || (!root.classList.contains('off') && onGlobe(e)));
        if (!drag || e.pointerId !== drag.id) return;
        var r = c.getBoundingClientRect(), k = c.width / r.width, dx = (e.clientX - drag.x) * k, now = performance.now();
        if (Math.abs(e.clientX - drag.x0) > 4) drag.moved = true;
        if (!drag.moved) return;
        var a = dx / R;                                  // a pointer's px across the globe's face: that much turn
        rot += a; drag.v = 0.7 * drag.v + 0.3 * a / Math.max(1, now - drag.t); drag.x = e.clientX; drag.t = now;
    });
    function letGo(e) {
        if (!drag || e.pointerId !== drag.id) return;
        if (drag.moved) { fling = performance.now() - drag.t < 80 ? Math.max(-0.006, Math.min(0.006, drag.v)) : 0; dragEnd = performance.now(); }
        drag = null; root.classList.remove('globe-drag'); resumeAt = performance.now() + 800;
    }
    document.addEventListener('pointerup', letGo); document.addEventListener('pointercancel', letGo);
    window.globeDragged = function () { return performance.now() - dragEnd < 250; };
    // the company whose name on the globe is at a point on the screen (page px of the 1952 x 992 page), if any
    window.globeLabelAt = function (clientX, clientY) {
        var r = c.getBoundingClientRect(), k = c.width / r.width, x = (clientX - r.left) * k, y = (clientY - r.top) * k;
        for (var i = 0; i < hits.length; i++) { var h = hits[i]; if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) return h.name; }
        return null;
    };
})();
