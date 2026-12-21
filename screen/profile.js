// The profile: the experience timeline, the links, and the project frames that open beside the globe.

// experience, from the résumé (content/resume.json, made by exp-resume), newest first: a row per role,
// [from [y, m], to ([y, m], null = now), its title {en, ja, es}, company, country, the company's summary {en, ja, es}]
var EXP = [];
I18N.resume.experience.forEach(function (c) {
    var ym = function (s) { return s ? s.split('-').map(Number) : null; };
    c.roles.forEach(function (r) { EXP.push([ym(r.from), ym(r.to), r.title, c.company, c.country, c.summary]); });
});
// a video's project, from its title (the same grouping as the phone site's, apps/mobile/src/index.html)
var PROJECT = [[/^Puzzle Panic/, 'Puzzle Panic'], [/AR glasses|^Cellid/, 'Cellid Glass SDK'], [/Scanner/, 'Rapid AR Scanner'],
    [/^Meta Assist/, 'Meta Assist'], [/^Pretia AR/, 'Pretia AR Engine'], [/^LISTA/, 'LISTA'], [/^Vikidz/, 'Vikidz'],
    [/^LUDI 2/, 'LUDI 2'], [/^LUDI/, 'LUDI']];
function projectOf(t) { for (var i = 0; i < PROJECT.length; i++) if (PROJECT[i][0].test(t)) return PROJECT[i][1]; return t; }

// the experience: a ruler, oldest on the left: the years, and a bar for each role as long as it lasted. The whole band
// (bars and years) is the selector: wherever the pointer is along it picks the company of that time (the nearest one
// in the gaps), so it needn't land on the thin bar (a phone, where the screen is small); a needle marks it. Hovering
// turns the globe there and shows the company under the ruler: its name, its roles with their dates, what the work was.
// A click or tap selects it (amber, the latest at first) and opens its frames beside the globe (expHover / expSelect,
// below); a second one closes them. Dragging along it scrubs, and selects where it's let go. The bars are buttons too,
// for the keyboard
(function () {
    var ym = function (d) { return d ? d[0] + '.' + String(d[1]).padStart(2, '0') : I18N.t('now'); };
    // the companies, newest first: consecutive roles at the same company together
    var CO = [];
    EXP.forEach(function (e) { var c = CO[CO.length - 1]; if (c && c.co === e[3]) c.roles.push(e); else CO.push({ co: e[3], roles: [e] }); });
    var bar = document.getElementById('exp-bar'), info = document.getElementById('exp-info');
    // time: months, from the first role's start to its last end (or now). A role runs from the start of its first month
    // to the end of its last (so one ending in November and the next starting in December meet); where the next one
    // starts in the month this one ends, it ends where that one starts
    var now = new Date(), mo = function (d) { return d ? d[0] * 12 + d[1] - 1 : now.getFullYear() * 12 + now.getMonth(); };
    var start = function (e) { return mo(e[0]); };
    var end = function (e) { var k = EXP.indexOf(e), m = mo(e[1]) + 1; return k > 0 ? Math.max(start(e) + 1, Math.min(m, start(EXP[k - 1]))) : m; };
    var T0 = start(EXP[EXP.length - 1]), TN = Math.max.apply(null, EXP.map(end)), span = TN - T0;
    var frac = function (m) { return (m - T0) / span; }, pct = function (m) { return (frac(m) * 100).toFixed(3) + '%'; };
    CO.forEach(function (c) { c.e = c.roles[0]; c.a = frac(start(c.roles[c.roles.length - 1])); c.b = frac(end(c.roles[0])); });
    var s = '';
    for (var y = Math.floor(T0 / 12) + 1; y <= Math.floor(TN / 12); y++) {
        s += '<i class="tk" style="left:' + pct(y * 12) + '"></i><span class="yl" style="left:' + pct(y * 12) + '">' + y + '</span>';
    }
    CO.forEach(function (c, i) {
        c.roles.forEach(function (e) {
            s += '<button class="rb" data-i="' + i + '" data-r="' + c.roles.indexOf(e) + '" ' +
                'style="left:' + pct(start(e)) + ';width:calc(' + pct(end(e) - start(e) + T0) + ' - 3px)"></button>';
        });
    });
    bar.innerHTML = s + '<i class="needle hov-n"></i><i class="needle sel-n"></i><div class="exp-hit" aria-hidden="true"></div>';
    var bars = [].slice.call(bar.querySelectorAll('.rb')), hit = bar.querySelector('.exp-hit');
    var nSel = bar.querySelector('.sel-n'), nHov = bar.querySelector('.hov-n');
    var sel = 0, hov = -1;
    function show(i) {   // the company's name, its roles (the latest first) and their dates, what the work was
        var c = CO[i];
        info.classList.toggle('sel', i === sel);
        info.innerHTML = '<div class="xi-co">' + c.co.toUpperCase() + '</div>' + c.roles.map(function (e) {
            return '<div class="xi-role"><span>' + I18N.r(e[2]).toUpperCase() + '</span><span class="lab">' + ym(e[0]) + ' — ' + ym(e[1]) + '</span></div>';
        }).join('') + '<p class="xi-text">' + I18N.r(c.e[5]) + '</p>';
    }
    var mid = function (i) { return ((CO[i].a + CO[i].b) / 2 * 100).toFixed(3) + '%'; };
    function mark() {
        bars.forEach(function (b) { b.classList.toggle('sel', +b.dataset.i === sel); b.classList.toggle('hov', +b.dataset.i === hov && hov !== sel); });
        nSel.style.left = mid(sel);
        nHov.style.left = hov < 0 ? mid(sel) : mid(hov); nHov.classList.toggle('on', hov >= 0 && hov !== sel);
    }
    function hover(i) {
        if (i === hov) return;
        hov = i; mark(); show(i < 0 ? sel : i); window.expHover(i < 0 ? null : CO[i].e);
    }
    function pick(i) { sel = i; mark(); show(i); window.expSelect(CO[i].e); window.stats('company/' + CO[i].co.toLowerCase(), CO[i].co); }
    // the company at a point along the band: the one whose time it's in, else the nearest
    function at(x) {
        var r = hit.getBoundingClientRect(), f = (x - r.left) / r.width, best = 0, d = 9;
        CO.forEach(function (c, i) { var di = f < c.a ? c.a - f : f > c.b ? f - c.b : 0; if (di < d) { d = di; best = i; } });
        return best;
    }
    var down = null;
    hit.addEventListener('pointerdown', function (e) { down = { id: e.pointerId }; hit.setPointerCapture(e.pointerId); hover(at(e.clientX)); e.preventDefault(); });
    hit.addEventListener('pointermove', function (e) { hover(at(e.clientX)); });
    hit.addEventListener('pointerup', function (e) { if (!down) return; down = null; var i = at(e.clientX); hov = -1; pick(i); });
    hit.addEventListener('pointercancel', function () { down = null; hover(-1); });
    hit.addEventListener('pointerleave', function () { if (!down) hover(-1); });
    bars.forEach(function (b) {   // the keyboard
        var i = +b.dataset.i;
        b.addEventListener('focus', function () { hover(i); });
        b.addEventListener('blur', function () { hover(-1); });
        b.addEventListener('click', function () { hov = -1; pick(i); });
    });
    // the companies' names on the globe work like the bars: pointed at, the globe turns there and the note shows it;
    // clicked or tapped, it is selected (globe.js globeLabelAt; the globe lets the pointer through, so it is asked here)
    var byName = function (n) { for (var i = 0; i < CO.length; i++) if (CO[i].co.toUpperCase() === n) return i; return -1; };
    var onName = false, profile = document.querySelector('.profile');
    document.addEventListener('pointermove', function (e) {
        if (down || e.pointerType !== 'mouse' || !window.globeLabelAt) return;
        var i = byName(window.globeLabelAt(e.clientX, e.clientY) || '');
        if (i >= 0 && e.target.closest('.kf-f, .exp, .aside-body, .file, .view')) i = -1;   // not through what's over it
        if (i >= 0) { onName = true; hover(i); } else if (onName) { onName = false; hover(-1); }
        profile.classList.toggle('on-name', i >= 0);
    });
    document.addEventListener('click', function (e) {
        if (!window.globeLabelAt || (window.globeDragged && window.globeDragged()) || e.target.closest('.kf-f, .exp, .aside-body, .file, .view, a, button')) return;
        var i = byName(window.globeLabelAt(e.clientX, e.clientY) || '');
        if (i >= 0) { onName = false; profile.classList.remove('on-name'); hov = -1; pick(i); }
    });
    function labels() {   // the bars' names for screen readers: company, role, from, to
        bars.forEach(function (b) { var c = CO[+b.dataset.i], e = c.roles[+b.dataset.r]; b.setAttribute('aria-label', c.co + ', ' + I18N.r(e[2]) + ', ' + ym(e[0]) + ' ' + I18N.t('to') + ' ' + ym(e[1])); });
    }
    addEventListener('langchange', function () { labels(); show(hov < 0 ? sel : hov); });
    labels(); mark(); show(0);
})();

// the language, above the status: the same choice as the room's (whose own menu hides while the screen has the view)
// and the phone site's (i18n.js)
(function () {
    var seg = document.getElementById('lang-seg'), bs = [].slice.call(seg.querySelectorAll('button'));
    function mark() { bs.forEach(function (b) { var on = b.dataset.lang === I18N.lang; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on)); }); }
    bs.forEach(function (b) { b.addEventListener('click', function () { I18N.set(b.dataset.lang); }); });
    addEventListener('langchange', mark);
    I18N.apply(); mark();
})();

// the links: the reel has its own section, Behance its own pages in the room's logbook
var MAIL = 'M2 3.5h12v9H2zM2 3.5l6 5 6-5', OUTA = 'M9.5 2.5h4v4M13.5 2.5 7.5 8.5M11.5 9.5v4h-9v-9h4';   // the icons: a letter, the open-out arrow
function links() {
    document.getElementById('links').innerHTML = [
    [I18N.t('email'), 'contact@javier.games', 'mailto:contact@javier.games', MAIL],
    ['LINKEDIN', 'linkedin.com/in/javier-games'],
    ['GITHUB', 'github.com/javier-games'],
    ['ITCH.IO', 'javier-games.itch.io'],
].map(function (l) {
    var out = !l[2];
    return '<a class="link" href="' + (l[2] || 'https://' + l[1]) + '"' + (out ? ' target="_blank" rel="noopener"' : '') + ' title="' + l[1] + '"><span><b>' + l[0] + '</b><small>' + l[1] + '</small></span><svg class="ext" viewBox="0 0 16 16" aria-hidden="true"><path d="' + (l[3] || OUTA) + '"/></svg></a>';
}).join('');
}
links(); addEventListener('langchange', links);

// project frames: clicking a role turns the globe to its country; once there a line runs from the company's square to a
// spot beside the globe, draws the frame's outline, and the frame fades in. All the company's frames (data/projects.json),
// in a column left of the globe, clear of the globe's names.
// A second click on the role closes them. Hovering another role meanwhile turns the globe to it and dims them.
(function () {
    var area = document.getElementById('kf'), svg = document.getElementById('kf-link');
    var AREA = { x: 556, y: 440 }, FW = 208, FH = 117;   // page px: the frames' box (.kf), a frame's size
    // a post on X: it opens in the post view (post.js); its frame shows the play square and X's mark
    var EYE = '<i class="pbtn eye" title="View the post"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></i>';   // a post: viewed, not played
    var pools = fetch('data/projects.json').then(function (r) { return r.json(); }).then(function (d) {
        var out = {};
        Object.keys(d).forEach(function (co) {
            if (co[0] === '_') return;
            out[co] = [];
            d[co].forEach(function (p) {
                var yt = /(?:v=|youtu\.be\/)([\w-]{11})/.exec(p.url), vm = /vimeo\.com\/(\d+)/.exec(p.url);
                var fs = p.frames || (yt ? ['hq1', 'hq2', 'hq3', 'maxresdefault'].map(function (k) { return 'https://i.ytimg.com/vi/' + yt[1] + '/' + k + '.jpg'; }) : []);   // its own stills, else YouTube's
                fs.forEach(function (src) { out[co].push({ src: src, url: p.url, title: p.title, project: projectOf(p.title), yt: yt && yt[1], vm: vm && vm[1], start: p.start, post: p.post }); });
            });
        });
        return out;
    });
    var cur = null, hov = null, shown = [], t0 = 0, closing = 0, NS = 'http://www.w3.org/2000/svg';
    // a company's frames in a column left of the globe, between it and the photo (the globe's names are drawn right of
    // their squares, so they stay clear), spread round the globe's middle; the line runs from the square to each
    // spread round the globe's middle, kept under the company's note and above the page's foot (y 924). Each frame has
    // its project's name over it, once for a run of frames of the same project
    // page px: between frames, a title's height, the lowest a frame may reach, the globe (globe.js HOME: its centre and
    // radius), the furthest left a frame may go (clear of the photo's column)
    var GAP = 24, TH = 38, FOOT = 924, GX = 976.5, GY = 726.5, GR = 190, LEFT = 512;
    // with three or more, the later half go right of the globe, below its names (above if there is no room below), so
    // neither side holds more than two and they keep their full size
    var RIGHT = 1414;   // page px: the furthest right a frame may go (40 clear of the links' column)
    function place(fs, country) {
        var n = fs.length, split = n >= 3 ? Math.ceil(n / 2) : n, r = [];
        var info = document.getElementById('exp-info').getBoundingClientRect(), page = svg.getBoundingClientRect();
        var top = (info.bottom - page.top) * 1952 / page.width + 32;
        // a column of frames from y 0, each titled where its project starts; returns its height
        function stack(list, side) {
            var y = 0, out = [];
            list.forEach(function (f, k) {
                var titled = !k || list[k - 1].project !== f.project;
                if (titled) y += TH;
                out.push({ y: y, w: FW, h: FH, titled: titled, side: side, f: f }); y += FH + GAP;
            });
            return { items: out, H: y - GAP };
        }
        // across: round the globe's edge, a gap from it; level with its middle they stand furthest out, above and below
        // they come in as the globe narrows; every other one steps further out, so they don't stand in a line; a title
        // is kept clear too
        var reach = function (top, h) {   // how far from the globe's centre, across, a box at this height must keep
            var dy = Math.max(0, Math.abs(top + h / 2 - GY) - h / 2), d = GR + 42;
            return dy < d ? Math.sqrt(d * d - dy * dy) : 0;
        };
        var L = stack(fs.slice(0, split), 'left'), y0 = Math.round(Math.max(top, Math.min(FOOT - L.H, GY - L.H / 2)));
        L.items.forEach(function (b, k) {
            b.y += y0;
            var x = Math.min(GX - reach(b.y, b.h) - b.w, LEFT + 150) - (k % 2) * 44;
            if (b.titled) x = Math.min(x, GX - reach(b.y - TH, TH) - (b.f.project.length * 13.3 + 6));
            b.x = Math.round(Math.max(LEFT, x)); r.push(b);
        });
        if (split < n) {
            var R2 = stack(fs.slice(split), 'right'), sy = GY + (window.globeSiteDrop ? window.globeSiteDrop(country) : 0) * GR, NAMES = 56;
            var y1 = sy + NAMES + 6 + R2.H <= FOOT ? sy + NAMES + 6 : Math.max(top, sy - NAMES - R2.H);
            R2.items.forEach(function (b, k) {
                b.y += Math.round(y1);
                var x = Math.max(GX + reach(b.y, b.h), RIGHT - 150 - b.w) + (k % 2) * 44;
                b.x = Math.round(Math.min(RIGHT - b.w, x)); r.push(b);
            });
        }
        return r;
    }
    function clear() { shown.forEach(function (f) { f.el.remove(); f.line.remove(); f.box.remove(); if (f.t) f.t.remove(); }); shown = []; }
    function open(e) {
        clear(); cur = e; t0 = 0; closing = 0;
        window.globeFocus && window.globeFocus(e[4], e[3]);
        pools.then(function (P) {
            if (cur !== e) return;
            var pool = (P[e[3]] || []).slice(0, 4), at = place(pool, e[4]);   // its frames (four at most), in order
            for (var k = 0; k < at.length; k++) {
                var b = at[k], f = b.f, t = null;
                if (b.titled) {   // the project's name over its first frame
                    t = document.createElement('div'); t.className = 'kf-t'; t.textContent = f.project;
                    t.style.cssText = 'left:' + (b.x - AREA.x) + 'px;top:' + (b.y - TH - AREA.y) + 'px;opacity:0';
                    area.appendChild(t);
                }
                var el = document.createElement('a'); el.className = 'kf-f'; el.href = f.url; el.target = '_blank'; el.rel = 'noopener'; el.title = f.title;
                el.style.cssText = 'left:' + (b.x - AREA.x) + 'px;top:' + (b.y - AREA.y) + 'px;width:' + b.w + 'px;height:' + b.h + 'px';
                el.innerHTML = '<img src="' + f.src + '" alt="">' + (f.yt || f.vm ? '<i class="pbtn"></i>' : EYE);
                // a YouTube video plays in the video view, opened from this frame (reel.js), the link kept for a new tab; a
                // post on X can't play here, so its frame says so and its link opens it on X
                el.addEventListener('click', (function (f, el) { return function (ev) {   // in the video view or the post view (a modified click opens the link)
                    if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button) return; ev.preventDefault();
                    if (f.yt) window.openVideo({ kind: 'youtube', id: f.yt, start: f.start, title: f.title, url: f.url }, el);
                    else if (f.vm) window.openVideo({ kind: 'vimeo', id: f.vm, title: f.title, url: f.url }, el);
                    else window.openPost(f, el);
                }; })(f, el));
                area.appendChild(el);
                var line = document.createElementNS(NS, 'path'), box = document.createElementNS(NS, 'rect');
                box.setAttribute('x', b.x); box.setAttribute('y', b.y); box.setAttribute('width', b.w); box.setAttribute('height', b.h);
                box.style.opacity = 0;
                svg.appendChild(line); svg.appendChild(box);
                shown.push({ el: el, t: t, line: line, box: box, b: b, delay: k * 220 });
            }
        });
    }
    function startClose() { closing = performance.now(); }
    // the frames stay open while the globe spins on (globe.js), their lines following the company's square round
    // (fading while it is behind); they close only when the company is clicked again or another is chosen
    var rest = function () { var held = cur && !closing; window.globeFocus && window.globeFocus(held ? cur[4] : null, held ? cur[3] : null); };
    window.expHover = function (e) { hov = e; if (e) window.globeFocus && window.globeFocus(e[4], e[3]); else rest(); };
    window.expSelect = function (e) {
        window.globeSelect && window.globeSelect(e[3]);
        if (cur === e && !closing) { startClose(); return; }
        open(e);
    };
    var ease = function (x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); };
    function tick(now) {
        requestAnimationFrame(tick);
        if (closing) {
            var q = 1 - ease((now - closing) / 300);
            shown.forEach(function (f) { f.el.style.opacity = q; f.line.style.opacity = q; f.box.style.opacity = q; if (f.t) f.t.style.opacity = q; });
            if (q <= 0) { clear(); cur = null; closing = 0; if (!hov) rest(); }
            return;
        }
        if (!cur || !shown.length) return;
        if (!t0) { if (!window.globeSettled || !window.globeSettled()) return; t0 = now; }
        // another role hovered: the globe has turned to it, so the lines go and the frames dim until it turns back
        var away = hov && hov[4] !== cur[4];
        shown.forEach(function (f) { f.line.style.opacity = away ? 0 : 1; f.box.style.opacity = away ? 0.3 : f.box.style.opacity; });
        if (away) { shown.forEach(function (f) { f.el.style.opacity = Math.min(+f.el.style.opacity || 0, 0.35); if (f.t) f.t.style.opacity = Math.min(+f.t.style.opacity || 0, 0.35); }); return; }
        var p = window.globeProject(cur[4]), r = svg.getBoundingClientRect(), k = 1952 / r.width;
        var mx = (p.x - r.left) * k, my = (p.y - r.top) * k, vis = Math.max(0, Math.min(1, p.z * 6));   // (vis: the square round the back, the lines fade)
        shown.forEach(function (f) {
            var t = now - t0 - f.delay, b = f.b;
            // line: the square on the globe → a knee 24 px out from the frame → the frame's edge facing the globe, middle
            var ax = b.side === 'right' ? b.x : b.x + b.w, ay = b.y + b.h / 2, kx = b.side === 'right' ? ax - 24 : ax + 24;
            var pts = [[mx, my], [kx, ay], [ax, ay]], len = Math.hypot(kx - mx, ay - my) + 24;
            f.line.setAttribute('d', 'M' + pts.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L'));
            f.line.style.strokeDasharray = len; f.line.style.strokeDashoffset = len * (1 - ease(t / 380));
            // outline: drawn round from the point the line arrives at
            var per = 2 * (b.w + b.h); f.box.style.strokeDasharray = per; f.box.style.strokeDashoffset = per * (1 - ease((t - 380) / 420));
            f.box.style.opacity = t > 380 ? 1 : 0;
            f.el.style.opacity = ease((t - 800) / 300); if (f.t) f.t.style.opacity = ease((t - 500) / 300);
            f.el.style.pointerEvents = t > 900 ? 'auto' : 'none';
            f.line.style.opacity = vis;
        });
    }
    requestAnimationFrame(tick);
})();
