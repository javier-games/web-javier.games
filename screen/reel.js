// The video view: a window over the profile, opened from the reel's thumbnail in the aside or from a project's frame beside
// the globe (openVideo, used by profile.js), closed by its button or Esc. It plays the reel (Vimeo) or a project's video
// (YouTube), both driven through their players' APIs by the controls in the aside (timecode, transport, display, audio).
// A fullscreen inside the page with its own bar, and fake level meters. Its sound follows the room's (MonitorScreen.ts).
// A player is made when the view opens with its video and removed when the view has closed: none is loaded or playing
// while the view is shut (on a phone, a player kept loaded under the room made the browser reload the page).
(function () {
    var view = document.getElementById('video'), vbox = document.getElementById('vbox'), player = null;
    var REEL = { kind: 'vimeo', title: 'Demo reel', url: 'https://vimeo.com/798235214' }, src = null;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var hms = function (t) { t = Math.floor(t || 0); return Math.floor(t / 3600) + ':' + [Math.floor(t / 60) % 60, t % 60].map(pad).join(':'); };
    // the timecode's digits and colons as separate glyphs (styled apart: .tc i, .tc b); the total as plain text
    var boxes = function (el, str) { if (el.id === 'dur') { el.textContent = str; return; } el.innerHTML = str.split('').map(function (c) { return c === ':' ? '<b>:</b>' : '<i>' + c + '</i>'; }).join(''); };
    var tc = document.getElementById('tc'), dur = document.getElementById('dur'), state = document.getElementById('osd-state');
    boxes(tc, '0:00:00'); boxes(dur, '0:00:00');
    var scrub = document.getElementById('scrub'), N = 64, duration = 0, now = 0, playing = true;
    for (var k = 0; k < N; k++) scrub.appendChild(document.createElement('i'));
    function draw() {
        var at = duration ? Math.floor(now / duration * N) : -1;
        [].forEach.call(scrub.children, function (s, i) { s.className = i < at ? 'on' : i === at ? 'at' : ''; });
        boxes(tc, hms(now)); fbSync();
    }
    // ask the player for its time a few times a second (only while the view is open)
    setInterval(function () {
        if (view.hidden || !player) return;
        player.getCurrentTime().then(function (t) { now = t; draw(); }).catch(function () {});
        if (!duration) player.getDuration().then(function (d) { duration = d; boxes(dur, hms(d)); }).catch(function () {});
    }, 250);
    scrub.addEventListener('click', function (e) { var r = scrub.getBoundingClientRect(); unEnd(); if (duration) player.setCurrentTime(duration * (e.clientX - r.left) / r.width); });
    var play = document.getElementById('k-play');
    // the room's own sound fades out while a video plays here, and back on pause, stop, its end or the view closing
    // (Soundtrack.ts, through MonitorScreen.ts)
    var told = false;
    function tellRoom(on) { if (on === told || parent === window) return; told = on; parent.postMessage({ type: 'site-video', playing: on }, location.origin); }
    function setPlaying(on) { playing = on; tellRoom(on && !!player); play.textContent = on ? '❚❚' : '▶'; play.classList.toggle('is-on', on); stateIs(on ? 's.play' : 's.pause'); if (on) unEnd(); fbSync(); }
    play.onclick = function () { if (vbox.classList.contains('ended')) { replay(); return; } (playing ? player.pause() : player.play()).catch(function () {}); setPlaying(!playing); };
    // at its end a video stops (no loop) and a REPLAY button shows over it; it, or play, starts it again from its start
    // the state on the screen (PLAY, PAUSE, END, STOP), in the page's language, again when it changes (i18n.js)
    var stateKey = 's.play';
    function stateIs(k) { stateKey = k; state.textContent = I18N.t(k); }
    function ended() { setPlaying(false); stateIs('s.end'); vbox.classList.add('ended'); }
    function unEnd() { vbox.classList.remove('ended'); }
    function replay() { unEnd(); player.setCurrentTime(src.start || 0).then(function () { return player.play(); }).catch(function () {}); setPlaying(true); }
    document.getElementById('replay').onclick = replay;
    document.getElementById('k-stop').onclick = function () { player.pause(); player.setCurrentTime(0); setPlaying(false); stateIs('s.stop'); };
    document.getElementById('k-back').onclick = function () { unEnd(); player.setCurrentTime(Math.max(0, now - 10)); };
    document.getElementById('k-fwd').onclick = function () { player.setCurrentTime(Math.min(duration - 0.5, now + 10)); };
    var touched = false;      // once the visitor picks a display or audio here, the room's sound stops setting them
    function setMode(m) {
        [].forEach.call(document.querySelectorAll('#mode [data-m]'), function (x) { x.classList.toggle('is-on', x.dataset.m === m); });
        vbox.classList.toggle('mono', m === 'mono'); vbox.classList.toggle('color', m === 'color');
    }
    document.getElementById('mode').onclick = function (e) {
        var b = e.target.closest('[data-m]'); if (!b) return;
        touched = true; setMode(b.dataset.m);
    };
    // fullscreen inside the screen, not the browser's: the video box (with its tint, colour or mono) grows over the
    // whole page, which in the room is the monitor. Its place is measured in page units (offsets ignore the page's
    // scale), so it lands on the page's corners. The icon at its top right, Esc, or closing the view brings it back.
    var full = false;
    function setFull(on) {
        full = on; document.getElementById('canvas').classList.toggle('full-on', on); vbox.classList.toggle('full', on); if (!on) vbox.classList.remove('ctl-on');
        if (!on) { vbox.style.left = vbox.style.top = vbox.style.width = vbox.style.height = ''; return; }
        var x = 0, y = 0;
        for (var el = vbox.offsetParent; el && el.id !== 'canvas'; el = el.offsetParent) { x += el.offsetLeft + el.clientLeft; y += el.offsetTop + el.clientTop; }
        vbox.style.left = -x + 'px'; vbox.style.top = -y + 'px'; vbox.style.width = '1952px'; vbox.style.height = '992px'; wake();
    }
    [].forEach.call(document.querySelectorAll('.fs'), function (b) { b.onclick = function () { setFull(!full); }; });
    // Esc leaves fullscreen first (and isn't passed to the room, where it would step the camera back)
    window.addEventListener('keydown', function (e) { if (full && e.key === 'Escape') { e.stopImmediatePropagation(); setFull(false); } }, true);
    // sound: the reel starts muted (the only way it may start on its own); SOUND ON unmutes it in place. Browsers allow
    // that once the visitor has clicked on the page, and pressing the button is that click.
    var sndOn = false;
    function markSnd() { [].forEach.call(document.querySelectorAll('#snd [data-s]'), function (x) { x.classList.toggle('is-on', (x.dataset.s === '1') === sndOn); }); fbSync(); }
    function setSound(on) {
        return (on ? player.setMuted(false).then(function () { return player.setVolume(1); }) : player.setMuted(true)).then(function () {
            sndOn = on; markSnd();
            if (on && !playing) { player.play(); setPlaying(true); }
        });
    }
    document.getElementById('snd').onclick = function (e) {
        var b = e.target.closest('[data-s]'); if (!b || b.classList.contains('is-on')) return;
        touched = true;
        setSound(b.dataset.s === '1').catch(function () { window.open('https://vimeo.com/798235214', '_blank'); });   // refused: play it on Vimeo instead
    };
    // the room's sound switch sets the defaults: sound on there = colour with sound, off = mono and muted. The room
    // posts it on load and on every change; on its own (no room) the page starts mono and muted. If the browser won't
    // let the reel unmute by itself, it stays muted and mono.
    var roomOn = null;   // the room's sound, as last posted (null: not in the room)
    function follow(on) {
        if (touched || !player) return;
        if (!on) { setMode('mono'); setSound(false).catch(function () {}); return; }
        setSound(true).then(function () { setMode('color'); }, function () { setMode('mono'); sndOn = false; markSnd(); });
    }
    // what following the room will give, shown at once (before the player is ready to take it)
    function expect() { if (touched || roomOn === null) return; setMode(roomOn ? 'color' : 'mono'); sndOn = roomOn; markSnd(); }
    setMode('mono');
    window.addEventListener('message', function (e) {
        if (e.source !== parent || !e.data || e.data.type !== 'site-sound') return;
        roomOn = !!e.data.on; expect(); var p = player; if (p) p.ready().then(function () { if (p === player) follow(roomOn); });
    });
    if (parent !== window) parent.postMessage({ type: 'site-sound?' }, location.origin);
    // once the view has closed (the window's last step: 'videoclosed') its player is removed, which stops it
    addEventListener('videoclosed', function () { if (view.hidden) release(); });
    function release() {
        if (!player) return;
        slog('video', 'player released', src && src.kind);
        setFull(false); tellRoom(false); player.destroy(); player = null; src = null; now = 0; duration = 0; unEnd();
    }
    // the sources, each made when it opens: the reel's Vimeo player, a YouTube player for a project video (its API
    // loaded the first time); the YouTube one shaped like Vimeo's (promises) so the controls above don't tell them apart
    var ytApi = null, vyt = document.getElementById('vyt');
    function vimeoPlayer(id) {   // the reel, or a project's video on Vimeo
        var f = document.createElement('iframe');
        f.src = 'https://player.vimeo.com/video/' + (id || '798235214') + '?autoplay=1&muted=1&loop=0&controls=0&title=0&byline=0&portrait=0&dnt=1';
        f.allow = 'autoplay; fullscreen'; f.title = 'Demo reel';
        vyt.innerHTML = ''; vyt.appendChild(f);
        slog('vimeo', 'make player');
        var v = new Vimeo.Player(f), me = v;
        v.on('ended', function () { if (player === me) ended(); });
        ['play', 'pause', 'bufferstart', 'error'].forEach(function (t) { v.on(t, function (e) { slog('vimeo', t, e && e.message || ''); }); });
        v.ready().then(function () { return v.disableTextTrack(); }).catch(function () {});   // no subtitles on the reel
        var destroy = v.destroy.bind(v);
        v.destroy = function () { destroy().catch(function () {}); vyt.innerHTML = ''; };
        return v;
    }
    function loadYT() {
        return ytApi || (ytApi = new Promise(function (res) {
            window.onYouTubeIframeAPIReady = res;
            var sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(sc);
        }));
    }
    function youtube(id, start) {   // start: where it begins, in seconds
        var yp, holder = document.createElement('div'); vyt.innerHTML = ''; vyt.appendChild(holder);
        slog('youtube', 'make player', id, 'start', start || 0);
        var rd = loadYT().then(function () {
            slog('youtube', 'api loaded');
            return new Promise(function (res) {
                yp = new YT.Player(holder, { videoId: id, width: '100%', height: '100%', events: { onReady: function (e) { slog('youtube', 'ready'); res(e); }, onApiChange: noCaptions, onError: function (e) { slog('youtube', 'ERROR', e.data); }, onStateChange: function (e) { slog('youtube', 'state', e.data); if (e.data === 0 && player === me) ended(); } },
                    playerVars: { start: start || 0, cc_load_policy: 0, autoplay: 1, mute: 1, controls: 0, disablekb: 1, rel: 0, playsinline: 1, iv_load_policy: 3 } });
            });
        }, function (e) { slog('youtube', 'API FAILED', String(e)); throw e; });
        // no subtitles: YouTube may turn them on by itself (viewer's language, the video's default); this unloads them
        // once its captions module is up. (Subtitles burned into a video's picture can't be removed.)
        function noCaptions() { try { yp.unloadModule('captions'); yp.unloadModule('cc'); } catch (e) {} }
        rd.then(noCaptions);
        var w = function (f) { return function (a) { return rd.then(function () { return f(a); }); }; };
        var me = { ready: function () { return rd; }, getDuration: w(function () { return yp.getDuration(); }), getCurrentTime: w(function () { return yp.getCurrentTime(); }),
            setCurrentTime: w(function (t) { yp.seekTo(t, true); }), play: w(function () { yp.playVideo(); }), pause: w(function () { yp.pauseVideo(); }),
            setMuted: w(function (m) { if (m) yp.mute(); else yp.unMute(); }), setVolume: w(function (v) { yp.setVolume(Math.round(v * 100)); }),
            destroy: function () { rd.then(function () { yp.destroy(); }); vyt.innerHTML = ''; } };
        return me;
    }
    var title = document.getElementById('v-title'), openA = document.getElementById('v-open'), openT = document.getElementById('v-open-t');
    function words() {   // the title (the reel's in the page's language, a project's as it is), the open-in link and the state
        if (!src) return;
        title.textContent = src === REEL ? I18N.t('v.reel') : src.title.toUpperCase();
        openT.textContent = I18N.openIn(src.kind === 'vimeo' ? 'VIMEO' : 'YOUTUBE');
        state.textContent = I18N.t(stateKey);
    }
    addEventListener('langchange', words);
    function setSource(s) {
        if (src && (s === src || (s.kind === src.kind && s.id === src.id))) return;
        if (player) player.destroy();
        src = s; now = 0; duration = 0;
        player = s.kind === 'vimeo' ? vimeoPlayer(s.id) : youtube(s.id, s.start);
        words();
        openA.href = s.start ? s.url + (s.url.indexOf('?') < 0 ? '?' : '&') + 't=' + s.start + 's' : s.url;   // on YouTube, at the same moment
        boxes(dur, '0:00:00'); draw();
        setPlaying(true); expect();
        player.ready().then(function () {
            if (src !== s) return;
            player.getDuration().then(function (d) { duration = d; boxes(dur, hms(d)); });
            player.play().catch(function () {});
            if (!touched && roomOn !== null) follow(roomOn); else if (sndOn) setSound(true).catch(function () {});
        });
    }

    // the window, in three steps: a blank screen fades in over what was clicked (the thumbnail, a frame), grows with its
    // outline to the whole page, then fades out to show the view. Closing runs the same steps backwards.
    var win = document.getElementById('win'), canvas = document.getElementById('canvas');
    var from = null, fromR = null, step = 0, busy = false, FADE = 180, GROW = 380, CLEAR = 260, EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)';
    var FULL = { x: 0, y: 0, w: 1952, h: 992 };
    function rectOf(el) {   // the element's box in page units (the page is scaled)
        var c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect(), k = 1952 / c.width;
        return { x: (r.left - c.left) * k, y: (r.top - c.top) * k, w: r.width * k, h: r.height * k };
    }
    function put(r, ms) {   // the window's box, moved there over ms (0: at once)
        win.style.transition = ms ? ['left', 'top', 'width', 'height'].map(function (p) { return p + ' ' + ms + 'ms ' + EASE; }).join(',') : 'none';
        win.style.left = r.x + 'px'; win.style.top = r.y + 'px'; win.style.width = r.w + 'px'; win.style.height = r.h + 'px';
    }
    function blank(on, ms) { win.style.setProperty('--fade', ms + 'ms'); win.classList.toggle('lit', on); }
    function run(steps) {   // [[ms, fn], ...]: each fn, then wait its ms; a newer run stops this one
        var id = ++step; busy = true;
        (function next(i) {
            if (id !== step) return;
            if (i === steps.length) { busy = false; return; }
            steps[i][1](); setTimeout(function () { next(i + 1); }, steps[i][0]);
        })(0);
    }
    function backTo() {   // where closing returns: where it was opened, if that's still on show, else a point in the middle of where it was
        if (from && from.isConnected && from.getClientRects().length && +getComputedStyle(from).opacity > 0.1) return rectOf(from);
        return { x: fromR.x + fromR.w / 2, y: fromR.y + fromR.h / 2, w: 0, h: 0 };
    }
    // any view (the video, a post) opens and closes through these, its window growing to the rect given (the whole page
    // if none); one is open at a time
    var shown = null, shownR = FULL;
    window.openWindow = function (v, el, reveal, rect) {
        slog('window', 'open', v.id, { busy: busy, from: el && (el.className || el.id) });
        if (shown === v && !v.hidden && !busy) return;
        if (window.PHONE) {   // on a phone no growing box (resizing a page-sized box each frame is too heavy there): a fade
            shown = v; v.hidden = false; v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); if (reveal) reveal(); return;
        }
        shown = v; shownR = rect || FULL; from = el || document.getElementById('reel-thumb'); fromR = rectOf(from);
        run([
            [FADE, function () { v.hidden = true; win.hidden = false; put(rectOf(from), 0); blank(false, 0); void win.offsetWidth; blank(true, FADE); }],
            [GROW, function () { put(shownR, GROW); }],
            [CLEAR, function () { v.hidden = false; slog('window', 'shown', v.id); if (reveal) reveal(); blank(false, CLEAR); }],
            [0, function () { win.hidden = true; }]
        ]);
    };
    window.closeWindow = function () {
        var v = shown; slog('window', 'close', v && v.id, { hidden: v && v.hidden, busy: busy }); if (!v || v.hidden || busy) return;
        if (window.PHONE) {
            v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).onfinish = function () { v.hidden = true; shown = null; window.dispatchEvent(new Event('videoclosed')); };
            return;
        }
        run([
            [FADE, function () { win.hidden = false; put(shownR, 0); blank(false, 0); void win.offsetWidth; blank(true, FADE); }],
            [GROW, function () { v.hidden = true; put(backTo(), GROW); }],
            [CLEAR, function () { blank(false, CLEAR); }],
            [0, function () { win.hidden = true; shown = null; window.dispatchEvent(new Event('videoclosed')); }]
        ]);
    };
    // on a phone in the room the video doesn't play here: a video inside the tilted page made the iPhone's browser
    // reload the whole site. The room plays it flat over everything instead (room World/PhoneVideo.ts), as a close-up:
    // here the window lights up over what was tapped and grows to a blank screen over the whole page while the room's
    // camera pushes in until the page fills the phone; then the room shows the player over that blank screen. Closing:
    // the room takes the player away and posts 'phone-video-closing', and the window shrinks back as the camera pulls out.
    var flat = window.PHONE && parent !== window, FLAT_GROW = 650;
    // here the window grows by a transform, not by resizing it (a page-sized box laid out again every frame is too
    // heavy for a phone): it stays the page's size and is scaled down onto the box given (its outline thins with it)
    function putT(r, ms) {
        win.style.transition = ms ? 'transform ' + ms + 'ms ' + EASE : 'none';
        win.style.left = win.style.top = '0px'; win.style.width = FULL.w + 'px'; win.style.height = FULL.h + 'px'; win.style.transformOrigin = '0 0';
        win.style.transform = 'translate(' + r.x + 'px, ' + r.y + 'px) scale(' + Math.max(r.w / FULL.w, 0.001) + ', ' + Math.max(r.h / FULL.h, 0.001) + ')';
    }
    function flatOpen(s, el) {
        from = el || document.getElementById('reel-thumb'); fromR = rectOf(from); shown = null;
        run([
            [FADE, function () { win.hidden = false; putT(rectOf(from), 0); blank(false, 0); void win.offsetWidth; blank(true, FADE); }],
            [FLAT_GROW, function () { putT(FULL, FLAT_GROW); }]
        ]);
        parent.postMessage({ type: 'phone-video', src: { kind: s.kind, id: s.id, start: s.start, title: s.title, url: s.url }, fade: FADE, grow: FLAT_GROW }, location.origin);
    }
    addEventListener('message', function (e) {
        if (!flat || e.source !== parent || !e.data || e.data.type !== 'phone-video-closing') return;
        run([
            [FLAT_GROW, function () { putT(backTo(), FLAT_GROW); }],
            [FADE, function () { blank(false, FADE); }],
            [0, function () { win.hidden = true; win.style.transform = win.style.transformOrigin = ''; window.dispatchEvent(new Event('videoclosed')); }]
        ]);
    });
    window.openVideo = function (s, el) {
        slog('video', 'open', s ? s.kind + ' ' + (s.id || '') + ' ' + (s.title || '') : 'the reel', flat ? '(flat, in the room)' : '');
        var v = s || REEL;
        window.stats('video/' + (v === REEL ? 'reel' : v.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')), v.title, true);
        if (flat) { flatOpen(s || REEL, el); return; }
        setSource(s || REEL);
        if (!view.hidden && !busy) return;   // already open: just the new video
        window.openWindow(view, el, function () { if (!playing) { player.play().catch(function () {}); setPlaying(true); } });
    };
    function close() { setFull(false); tellRoom(false); if (player) player.pause().catch(function () {}); window.closeWindow(); }   // (its player is released once the view has closed)
    document.getElementById('v-close').onclick = close;
    // on a phone a tap on anything in the view that isn't itself clickable (the background, labels, the title) closes it
    // too: taps land a little off there, and the close square is small on the phone's screen
    view.addEventListener('click', function (e) {
        if (!window.PHONE) return;
        for (var t = e.target; t && t !== view; t = t.parentElement) if (getComputedStyle(t).cursor === 'pointer' || t.matches('a, button, input, iframe, .vbox')) return;   // (a tap on the video plays or pauses it)
        slog('video', 'tap outside the controls: close'); close();
    });
    document.getElementById('reel-thumb').onclick = function () { window.openVideo(REEL, this); };
    // Esc closes the open view (the video after leaving fullscreen), and isn't passed to the room, where it would step the camera back
    window.addEventListener('keydown', function (e) { if (!full && e.key === 'Escape' && shown && !shown.hidden) { e.stopImmediatePropagation(); if (shown === view) close(); else window.closeWindow(); } }, true);
    if (/[?&](video=reel|slide=2)/.test(location.search)) { setSource(REEL); view.hidden = false; shown = view; }

    // level meter: a lively fake while playing (the cross-origin player gives no audio data)
    var chs = document.querySelectorAll('#vu .ch'), L = 36;
    chs.forEach(function (c) { for (var i = 0; i < L; i++) { var x = document.createElement('i'); if (i >= L - 3) x.dataset.z = 'clip'; else if (i >= L - 8) x.dataset.z = 'hot'; c.appendChild(x); } });
    var lv = [0, 0];
    setInterval(function () {
        chs.forEach(function (c, j) {
            var target = playing ? 10 + Math.random() * 16 : 0; lv[j] += (target - lv[j]) * 0.5;
            [].forEach.call(c.children, function (x, i) { x.className = i < lv[j] ? 'on' + (x.dataset.z ? ' ' + x.dataset.z : '') : ''; });
        });
    }, 90);
    // fullscreen bar: its buttons press the ones in the column, so both stay in step
    var fbar = document.getElementById('fbar'), fbScrub = document.getElementById('fb-scrub'), fbTc = document.getElementById('fb-tc');
    for (var q = 0; q < N; q++) fbScrub.appendChild(document.createElement('i'));
    function fbSync() {
        if (!fbar) return;
        var at = duration ? Math.floor(now / duration * N) : -1;
        [].forEach.call(fbScrub.children, function (s, i) { s.className = i < at ? 'on' : i === at ? 'at' : ''; });
        fbTc.textContent = hms(now) + ' / ' + hms(duration);
        document.getElementById('fb-play').textContent = playing ? '❚❚' : '▶';
        var snd = document.getElementById('fb-snd'); snd.title = snd.ariaLabel = sndOn ? 'Mute' : 'Sound on'; snd.classList.toggle('is-on', sndOn);   // its icon: a speaker, crossed out or with waves
    }
    fbar.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.k) document.getElementById(b.dataset.k).click();
        else if (b.id === 'fb-snd') document.querySelector('#snd [data-s="' + (sndOn ? 0 : 1) + '"]').click();
        wake();
    });
    fbScrub.addEventListener('click', function (e) { var r = fbScrub.getBoundingClientRect(); unEnd(); if (duration) player.setCurrentTime(duration * (e.clientX - r.left) / r.width); });
    var sleepT = 0;
    function wake() {
        if (!vbox.classList.contains('full')) return;
        vbox.classList.add('ctl-on'); clearTimeout(sleepT);
        sleepT = setTimeout(function () { if (!fbar.matches(':hover')) vbox.classList.remove('ctl-on'); else wake(); }, 2500);
    }
    vbox.addEventListener('pointermove', wake); vbox.addEventListener('pointerdown', wake);
    // a click on the picture itself (not on a control) plays or pauses
    vbox.addEventListener('click', function (e) { if (!e.target.closest('button, .fb-scrub, .fbar')) document.getElementById('k-play').click(); });
    fbSync();
})();
