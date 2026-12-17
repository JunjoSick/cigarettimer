// Run with node --test. Record the canvas pixels without a browser dependency.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const source = readFileSync(require.resolve('../tail.js'), 'utf8');
const width = 56, height = 44;

function scene(random = .999999) {
    const pixels = new Uint8Array(width * height);
    const ctx = {
        clearRect() { pixels.fill(0); },
        fillRect(x, y, w, h) {
            assert.equal(h, 1);
            assert(x >= 0 && x + w <= width && y >= 0 && y < height);
            pixels.fill(1, y * width + x, y * width + x + w);
        },
    };
    const canvas = { width, height, getContext: () => ctx };
    const cat = new EventTarget();
    const hearts = new Set();
    cat.append = sprite => hearts.add(sprite);
    Object.defineProperty(cat, 'childElementCount', { get: () => hearts.size });
    const heart = {
        cloneNode: () => ({
            style: { setProperty(key, value) { this[key] = value; } },
            remove() { hearts.delete(this); },
        }),
    };
    const document = new EventTarget();
    document.getElementById = id => ({
        cat, tail: canvas, 'pet-heart': { content: { firstElementChild: heart } },
    })[id];
    document.body = { classList: { contains: () => false } };
    const motion = new EventTarget();
    const jobs = new Set();
    const frames = new Set();
    const announcements = [];
    let now = 0;
    runInNewContext(source, {
        document, matchMedia: () => motion, performance: { now: () => now },
        Math: Object.assign(Object.create(Math), { random: () => random }),
        announce: text => announcements.push(text),
        requestAnimationFrame(fn) { frames.add(fn); return fn; },
        cancelAnimationFrame: fn => frames.delete(fn),
        setTimeout(fn, delay) {
            const job = { fn, at: now + delay };
            jobs.add(job);
            return job;
        },
        clearTimeout: job => jobs.delete(job),
    });
    return {
        ctx, pixels, motion, document, jobs, frames, hearts, announcements,
        pet: () => cat.dispatchEvent(new Event('click')),
        advance(ms) {
            now += ms;
            for (const job of jobs) {
                if (job.at > now) continue;
                jobs.delete(job);
                job.fn();
            }
            for (const step of [...frames]) {
                frames.delete(step);
                step(now);
            }
        },
    };
}

test('the curl swings sideways, clears the ledge and viewport, and returns to rest', () => {
    const { pixels, pet, advance } = scene();
    const rest = pixels.slice();
    const anchor = 6 * width;
    assert.equal(rest[anchor + 42], 1);
    pet();
    let deepest = 0, leftmost = width, rightmost = 0;
    for (let t = 20; t <= 1400; t += 20) {
        advance(20);
        assert.deepEqual(pixels.slice(0, anchor + width), rest.slice(0, anchor + width));
        // Only the root belongs near the ledge, even on the return swing.
        assert(!pixels.slice(anchor + width, anchor + width + 33).includes(1), `tip at ${t} ms`);
        deepest = Math.max(deepest, pixels.lastIndexOf(1));
        const x = pixels.reduce((min, v, i) => v ? Math.min(min, i % width) : min, width);
        assert(x < 33, `missing curl at ${t} ms`);
        leftmost = Math.min(leftmost, x);
        rightmost = Math.max(rightmost, x);
    }
    assert(rightmost - leftmost >= 6);
    assert(deepest > rest.lastIndexOf(1) + 3 * width);
    assert(deepest < 33 * width); // Last visible row on the wide rooftop is 32.
    assert.deepEqual(pixels, rest);
});

test('each tap adds an independent heart without restarting the current swish', () => {
    const burst = scene();
    const single = scene();
    burst.pet();
    single.pet();
    const first = [...burst.hearts][0];
    for (let i = 1; i <= 16; i++) {
        burst.advance(100);
        single.advance(100);
        burst.pet();
        assert.deepEqual(burst.pixels, single.pixels);
        assert.equal(burst.hearts.size, Math.min(i + 1, 14));
        assert.equal(burst.hearts.has(first), i < 14);
        if (i === 4) assert.equal(new Set([...burst.hearts].map(h => h.style['--lane'])).size, 5);
    }
    assert.equal(burst.frames.size, 0);
    assert.deepEqual(burst.announcements, ['Purr.']);
    burst.advance(1400);
    assert.equal(burst.hearts.size, 0);
    burst.pet();
    assert.equal(burst.frames.size, 1);
    assert.equal(burst.announcements.length, 2);
});

test('a pet during an idle swish preserves the pose and its animation frame', () => {
    const { pixels, pet, advance, hearts, frames } = scene();
    const rest = pixels.slice();
    advance(21500);
    advance(620);
    const pose = pixels.slice();
    const [frame] = frames;
    assert.notDeepEqual(pose, rest);
    pet();
    assert.deepEqual(pixels, pose);
    assert(frames.has(frame));
    assert.equal(hearts.size, 1);
    advance(1500);
    assert.deepEqual(pixels, rest);
});

test('switching scenes recolors the idle curl and preserves an active swish', () => {
    const { ctx, pixels, document, pet, advance, frames } = scene();
    const night = ctx.fillStyle;
    const rest = pixels.slice();
    document.body.classList.contains = name => name === 'day';
    document.dispatchEvent(new Event('scenechange'));
    assert.notEqual(ctx.fillStyle, night);
    assert.deepEqual(pixels, rest);

    pet();
    advance(400);
    const pose = pixels.slice();
    const [frame] = frames;
    assert.notDeepEqual(pose, rest);
    document.body.classList.contains = () => false;
    document.dispatchEvent(new Event('scenechange'));
    assert.deepEqual(pixels, pose);
    assert(frames.has(frame));
    advance(20);
    assert.equal(ctx.fillStyle, night);
});

test('hidden tabs and reduced motion stop the tail and allow hearts to expire', () => {
    const { pixels, pet, advance, motion, document, jobs, frames, hearts } = scene();
    const rest = pixels.slice();
    for (const [target, key, event] of [
        [document, 'hidden', 'visibilitychange'], [motion, 'matches', 'change'],
    ]) {
        pet();
        advance(450);
        assert.notDeepEqual(pixels, rest);
        target[key] = true;
        target.dispatchEvent(new Event(event));
        pet();
        assert.equal(hearts.size, 2);
        assert.equal(frames.size, 0);
        assert.deepEqual(pixels, rest);
        advance(22000);
        assert.equal(hearts.size, 0);
        assert.equal(jobs.size, 0);
        target[key] = false;
        target.dispatchEvent(new Event(event));
        assert.equal(jobs.size, 1);
    }
});
