// Only the curl below the ledge moves. Its links turn without stretching.
(() => {
    const cat = document.getElementById('cat');
    const heart = document.getElementById('pet-heart').content.firstElementChild;
    const canvas = document.getElementById('tail');
    const ctx = canvas.getContext('2d');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const ledge = 6;
    let timer, frame = null;

    // A bend starts and ends at rest, with no sudden change in velocity.
    function pulse(t) {
        return t > 0 && t < 1 ? Math.sin(Math.PI * t) ** 2 : 0;
    }

    function draw(progress = 0, strength = 0, flick = 0) {
        const day = document.body.classList.contains('day');
        const fur = day ? '#0c1023' : '#090a1f';
        const rim = day ? '#16244a' : '#25154b';
        const tip = day ? '#97653d' : '#512062';
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        let x = 42, y = ledge;
        const curve = [];

        // The tip trails the swing, uncurls, then tucks back in last.
        const curl = .25 * pulse((progress - .66) / .34) - flick * pulse((progress - .35) / .42);
        for (let i = 0; i <= 33; i++) {
            const s = i / 33;
            const t = progress - .3 * s;
            const swing = .24 * pulse((t - .32) / .38) - pulse(t / .52);
            const bend = (1 - s) * (.46 + .54 * Math.sin(Math.PI * s));
            const angle = 1.6 + 2.5 * s + strength * (bend * swing + s ** 3 * curl);
            curve.push([x, y, s]);
            x += Math.cos(angle);
            y += Math.sin(angle);
        }

        // Snap only the outline to the pixel grid, keeping subpixel bends.
        for (const edge of [true, false]) {
            for (const [cx, cy, s] of curve) {
                ctx.fillStyle = edge ? rim : fur;
                const r = (edge ? 5.1 : 4) - s * .9;
                for (let row = Math.max(ledge, Math.ceil(cy - r)); row <= cy + r; row++) {
                    if (edge && s > .87) ctx.fillStyle = row < cy ? tip : rim;
                    const half = Math.sqrt(r * r - (row - cy) ** 2);
                    const left = Math.ceil(cx - half);
                    ctx.fillRect(left, row, Math.floor(cx + half) - left + 1, 1);
                }
            }
        }
    }

    function idle() {
        clearTimeout(timer);
        if (frame !== null) cancelAnimationFrame(frame);
        frame = null;
        draw();
        if (!reduced.matches && !document.hidden) {
            timer = setTimeout(() => cat.childElementCount ? idle() : swish(), 8500 + Math.random() * 13000);
        }
    }

    function swish(petted = false) {
        if (frame !== null || reduced.matches || document.hidden) return;
        clearTimeout(timer);
        const start = performance.now();
        const duration = petted ? 1150 + Math.random() * 220 : 1400 + Math.random() * 650;
        const strength = petted ? .82 + Math.random() * .18 : .45 + Math.random() * .45;
        const flick = .2 + Math.random() * .45;
        function step(now) {
            const progress = (now - start) / duration;
            if (progress >= 1) return idle();
            draw(progress, strength, flick);
            frame = requestAnimationFrame(step);
        }
        frame = requestAnimationFrame(step);
    }

    // Only the first pet in a burst starts a swish. Each heart flies on
    // its own path and keeps its original lifetime as more taps arrive.
    const lanes = [0, -.5, .5, -1, 1, -.25, .75, -.75, .25];
    let next = 0;
    cat.addEventListener('click', () => {
        if (!cat.childElementCount) {
            next = 0;
            announce('Purr.');
            swish(true);
        }
        const sprite = heart.cloneNode(true);
        sprite.style.setProperty('--lane', lanes[next++ % lanes.length]);
        cat.append(sprite);
        setTimeout(() => sprite.remove(), 1400);
    });

    document.addEventListener('visibilitychange', idle);
    reduced.addEventListener('change', idle);
    document.querySelector('.rooftop img').addEventListener('load', () => {
        if (frame === null) draw();
    });
    idle();
})();
