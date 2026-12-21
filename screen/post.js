// The post view: a post on X opened from its frame beside the globe (openPost, used by profile.js), in a portrait
// window over the dimmed profile (openWindow / closeWindow, reel.js). Nothing is loaded from X: the post's author,
// date and text are baked in projects.json ("post") and its frame stands for its picture, with its picture and the
// footer's button opening the post on X (where its video plays). The card is tinted like the rest, or in colour with
// the room's sound on (Display).
(function () {
    var view = document.getElementById('post'), card = document.getElementById('p-card'), pbox = document.getElementById('pbox');
    var POST = { x: 656, y: 36, w: 640, h: 920 };   // the window's box in page px (.pwin)
    var EXT = '<svg class="ext" viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2.5h4v4M13.5 2.5 7.5 8.5M11.5 9.5v4h-9v-9h4"/></svg>';
    var MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    var open = document.getElementById('p-open');
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function card_(f) {
        var p = f.post || {}, d = p.date ? p.date.split('-') : null, a = ' href="' + esc(f.url) + '" target="_blank" rel="noopener"';
        var text = esc(p.text || f.title).replace(/(^|\s)([@#]\w+)/g, '$1<b>$2</b>').replace(/\n/g, '<br>');   // mentions and tags in amber
        return '<div class="xc">'
            + (p.name ? '<div class="xh"><span class="xav">' + esc(p.name[0]) + '</span><div><div class="xn">' + esc(p.name) + '</div><div class="xu">@' + esc(p.handle) + '</div></div></div>' : '')
            + '<p class="xt">' + text + '</p>'
            + '<a class="xm"' + a + '><img src="' + esc(f.src) + '" alt="">' + (p.video ? '<span class="xp"><i></i>WATCH ON X ' + EXT + '</span>' : '') + '</a>'
            + (d ? '<div class="xd">' + MONTHS[+d[1] - 1] + ' ' + (+d[2]) + ', ' + d[0] + '</div>' : '') + '</div>';
    }
    window.openPost = function (f, el) {
        slog('post', 'open', f.url);
        window.stats('post/' + f.url.replace(/^https?:\/\/(www\.)?/, ''), f.url, true);
        open.href = f.url;
        card.innerHTML = card_(f); card.scrollTop = 0;
        window.openWindow(view, el, null, POST);
    };
    document.getElementById('p-close').onclick = function () { window.closeWindow(); };
    view.addEventListener('click', function (e) { if (e.target === view) window.closeWindow(); });   // a click outside the window
    // display: mono (tinted like the rest) or colour
    function setMode(m) {
        [].forEach.call(document.querySelectorAll('#p-mode [data-m]'), function (x) { x.classList.toggle('is-on', x.dataset.m === m); });
        pbox.classList.toggle('mono', m === 'mono'); pbox.classList.toggle('color', m === 'color');
    }
    var touched = false;   // once the visitor picks a display here, the room's sound stops setting it
    document.getElementById('p-mode').onclick = function (e) {
        var b = e.target.closest('[data-m]'); if (!b) return;
        touched = true; setMode(b.dataset.m);
    };
    // like the video view (reel.js): the room's sound switch sets the default, colour with the sound on, mono with it
    // off; on its own (no room) the page stays mono. The room posts it on load (asked for by reel.js) and on each change
    window.addEventListener('message', function (e) {
        if (e.source !== parent || !e.data || e.data.type !== 'site-sound') return;
        if (!touched) setMode(e.data.on ? 'color' : 'mono');
    });
})();
