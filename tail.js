// The stationary part of the tail rests on the ledge. Only the hanging
// curl moves, with the bend travelling from the base toward the tip.
(() => {
    const canvas = document.getElementById('tail');
    const ctx = canvas.getContext('2d');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let timer;

    function draw(time, strength) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        let x = 42, y = 6;
        const curve = [];
        for (let i = 0; i <= 33; i++) {
            const s = i / 33;
            // Each link follows the previous one a few milliseconds later.
            const phase = Math.max(0, Math.min(1, (time - 165 * s) / 860));
            const wave = Math.sin(2 * Math.PI * phase) * Math.sin(Math.PI * phase) * (1 - phase);
            const angle = 1.7 + 2.6 * s - strength * wave * (.65 + s);
            curve.push([Math.round(x), Math.round(y), s]);
            x += Math.cos(angle);
            y += Math.sin(angle);
        }

        // Draw the violet edge and the silhouette on a low-resolution grid.
        for (const edge of [true, false]) {
            for (const [cx, cy, s] of curve) {
                ctx.fillStyle = edge && s > 0 ? (s > .87 ? '#512062' : '#25154b') : '#090a1f';
                const r = 5.1 - s * .9 - (edge ? 0 : .92);
                for (let row = Math.max(-Math.floor(r), 6 - cy); row <= r; row++) {
                    const half = Math.floor(Math.sqrt(r * r - row * row));
                    ctx.fillRect(cx - half, cy + row, 2 * half + 1, 1);
                }
            }
        }
    }

    function idle() {
        clearTimeout(timer);
        draw(0, 0);
        if (!reduced.matches && !document.hidden) {
            timer = setTimeout(flick, 8500 + Math.random() * 13000);
        }
    }

    function flick() {
        if (reduced.matches || document.hidden) return;
        clearTimeout(timer);
        const start = performance.now();
        const strength = .82 + Math.random() * .38;
        function frame() {
            const elapsed = performance.now() - start;
            if (elapsed >= 1025) return idle();
            draw(elapsed, strength);
            timer = setTimeout(frame, 55);
        }
        frame();
    }

    document.getElementById('cat').addEventListener('click', flick);
    document.addEventListener('visibilitychange', idle);
    reduced.addEventListener('change', idle);
    idle();
})();
