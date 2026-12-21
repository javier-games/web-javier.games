// The page's frame: the 1952 x 992 canvas scaled to fit the window, and
// the date and time on the aside's top edge.
(function () {
    var canvas = document.getElementById('canvas');
    function fit() {
        var s = Math.min(innerWidth / 1952, innerHeight / 992);
        canvas.style.transform = 'translate(' + (innerWidth - 1952 * s) / 2 + 'px,' + (innerHeight - 992 * s) / 2 + 'px) scale(' + s + ')';
    }
    addEventListener('resize', fit); fit();

    // "26.12.04:13:18": YY.MM.DD:HH:MM
    var stamp = document.getElementById('stamp'), pad = function (n) { return String(n).padStart(2, '0'); };
    (function tick() {
        var n = new Date();
        stamp.textContent = pad(n.getFullYear() % 100) + '.' + pad(n.getMonth() + 1) + '.' + pad(n.getDate()) + ':' + pad(n.getHours()) + ':' + pad(n.getMinutes());
        setTimeout(tick, 60000 - n.getSeconds() * 1000 - n.getMilliseconds());
    })();
})();
