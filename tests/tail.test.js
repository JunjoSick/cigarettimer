// Run with node --test. Record the canvas pixels without a browser dependency.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const source = readFileSync(require.resolve('../tail.js'), 'utf8');
const width = 56, height = 44;

function scene() {
    const pixels = new Uint8Array(width * height);
    const ctx = {
        clearRect() { pixels.fill(0); },
        fillRect(x, y, w, h) {
            assert.equal(h, 1);
            pixels.fill(1, y * width + x, y * width + x + w);
        },
    };
    const canvas = { width, height, getContext: () => ctx };
    const cat = new EventTarget();
    const document = new EventTarget();
    document.getElementById = id => ({ cat, tail: canvas })[id];
    const motion = new EventTarget();
    let now = 0;
    const jobs = new Set();
    runInNewContext(source, {
        document, matchMedia: () => motion, performance: { now: () => now },
        Math: Object.assign(Object.create(Math), { random: () => .999999 }),
        setTimeout(fn, delay) {
            const job = { fn, at: now + delay };
            jobs.add(job);
            return job;
        },
        clearTimeout: job => jobs.delete(job),
    });
    return {
        pixels, motion, document, jobs,
        pet: () => cat.dispatchEvent(new Event('click')),
        advance(ms) {
            now += ms;
            for (const job of jobs) {
                if (job.at > now) continue;
                jobs.delete(job);
                job.fn();
            }
        },
    };
}

test('a strong flick clears the ledge and viewport and comes back to rest', () => {
    const { pixels, pet, advance } = scene();
    const rest = pixels.slice();
    const anchor = 6 * width;
    assert.equal(rest[anchor + 42], 1);
    pet();
    let deepest = 0;
    for (let t = 50; t <= 1100; t += 50) {
        advance(50);
        assert.deepEqual(pixels.slice(0, anchor + width), rest.slice(0, anchor + width));
        // Only the fixed root belongs near the ledge, even on the return swing.
        assert(!pixels.slice(anchor + width, anchor + width + 33).includes(1), `tip at ${t} ms`);
        deepest = Math.max(deepest, pixels.lastIndexOf(1));
    }
    assert(deepest > rest.lastIndexOf(1) + 3 * width);
    assert(deepest < 33 * width); // Last visible row on the wide rooftop is 32.
    assert.deepEqual(pixels, rest);
});

test('repeat taps preserve the pose and motion pauses while hidden or reduced', () => {
    const { pixels, pet, advance, motion, document, jobs } = scene();
    const rest = pixels.slice();
    advance(21500); // An automatic flick starts by the end of the longest pause.
    advance(350);
    const pose = pixels.slice();
    assert.notDeepEqual(pose, rest);
    pet();
    assert.deepEqual(pixels, pose);
    for (const [target, key, event] of [
        [document, 'hidden', 'visibilitychange'], [motion, 'matches', 'change'],
    ]) {
        target[key] = true;
        target.dispatchEvent(new Event(event));
        pet();
        assert.equal(jobs.size, 0);
        assert.deepEqual(pixels, rest);
        target[key] = false;
        target.dispatchEvent(new Event(event));
        assert.equal(jobs.size, 1);
        pet();
        advance(350);
        assert.deepEqual(pixels, pose);
    }
});
