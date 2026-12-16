// The stationary part of the tail rests on the ledge. Only the hanging
// curl moves, with the bend travelling from the base toward the tip.
(() => {
    const canvas = document.getElementById('tail');
    const ctx = canvas.getContext('2d');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const ledge = 6;
    const waveDuration = 800;
    const tipDelay = 225;
    let timer;
    let moving = false;

    function draw(time, strength) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        let x = 42, y = ledge;
        const curve = [];
        for (let i = 0; i <= 33; i++) {
            const s = i / 33;
            // Each link follows the previous one a few milliseconds later.
            const phase = Math.max(0, Math.min(1, (time - tipDelay * s) / waveDuration));
            // Let the curl hang a little lower and damp the return so the
            // round tip stays clear of the ledge even on the strongest flick.
            const wave = Math.sin(2 * Math.PI * phase) * Math.sin(Math.PI * phase) * (1 - phase) ** 2;
            const angle = 1.6 + 2.5 * s - strength * wave * (.5 + s);
            curve.push([x, y, s]);
            x += Math.cos(angle);
            y += Math.sin(angle);
        }

        // Draw the violet edge and the silhouette on a low-resolution grid.
        for (const edge of [true, false]) {
            for (const [cx, cy, s] of curve) {
                ctx.fillStyle = edge ? (s > .87 ? '#512062' : '#25154b') : '#090a1f';
                const r = (edge ? 5.1 : 4) - s * .9;
                // Snap only the outline to the pixel grid, keeping subpixel bends.
                for (let row = Math.max(ledge, Math.ceil(cy - r)); row <= cy + r; row++) {
                    const half = Math.sqrt(r * r - (row - cy) ** 2);
                    const left = Math.ceil(cx - half);
                    ctx.fillRect(left, row, Math.floor(cx + half) - left + 1, 1);
                }
            }
        }
    }

    function idle() {
        clearTimeout(timer);
        moving = false;
        draw(0, 0);
        if (!reduced.matches && !document.hidden) {
            timer = setTimeout(flick, 8500 + Math.random() * 13000);
        }
    }

    function flick() {
        if (moving || reduced.matches || document.hidden) return;
        moving = true;
        clearTimeout(timer);
        const start = performance.now();
        const strength = .82 + Math.random() * .38;
        function frame() {
            const elapsed = performance.now() - start;
            if (elapsed >= waveDuration + tipDelay) return idle();
            draw(elapsed, strength);
            timer = setTimeout(frame, 40);
        }
        frame();
    }

    document.getElementById('cat').addEventListener('click', flick);
    document.addEventListener('visibilitychange', idle);
    reduced.addEventListener('change', idle);
    idle();
})();
