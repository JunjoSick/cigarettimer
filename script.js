// --- DOM Elements ---
const timerDisplay = document.getElementById('timer-display');
const startPauseBtn = document.getElementById('start-pause');
const resetBtn = document.getElementById('reset');
const skipBtn = document.getElementById('skip');
const buttAreas = document.querySelectorAll('.butt-area');
const balconyTray = document.getElementById('balcony-tray');
const sessionCountEl = document.getElementById('session-count');
const sessionIndicator = document.getElementById('session-indicator');
const notificationSound = document.getElementById('notification-sound');
const pauseSound = document.getElementById('pause-sound');
const smokeContainer = document.getElementById('smoke-container');
const srAnnouncer = document.getElementById('sr-announcer');

// Settings elements
const sceneBtn = document.getElementById('scene-btn');
const sunsetPicture = document.querySelector('.rooftop picture');
let dayPicture;
const settingsBtn = document.getElementById('settings-btn');
const settingsPanel = document.getElementById('settings-panel');
const settingsOverlay = document.getElementById('settings-overlay');
const settingsClose = document.getElementById('settings-close');
const focusDurationInput = document.getElementById('focus-duration');
const shortBreakDurationInput = document.getElementById('short-break-duration');
const longBreakDurationInput = document.getElementById('long-break-duration');
const longBreakIntervalInput = document.getElementById('long-break-interval');
const soundEnabledInput = document.getElementById('sound-enabled');
const autoStartInput = document.getElementById('auto-start');
const notificationsEnabledInput = document.getElementById('notifications-enabled');
const smokeEnabledInput = document.getElementById('smoke-enabled');

// Stats elements
const statsBtn = document.getElementById('stats-btn');
const statsPanel = document.getElementById('stats-panel');
const statsOverlay = document.getElementById('stats-overlay');
const statsClose = document.getElementById('stats-close');
const exportStatsBtn = document.getElementById('export-stats');
const clearStatsBtn = document.getElementById('clear-stats');

// --- Default Settings ---
const defaultSettings = {
    scene: 'sunset',
    focusDuration: 25,
    shortBreakDuration: 5,
    longBreakDuration: 15,
    longBreakInterval: 4,
    soundEnabled: true,
    autoStart: false,
    notificationsEnabled: false,
    smokeEnabled: true,
};

// --- App State ---
let settings = { ...defaultSettings };
let timer;
let isRunning = false;
let mode = 'focus';
let duration;
let remaining;
let deadline;
let sessionsUntilLongBreak = 0;
let smokeInterval = null;

// --- Statistics State ---
let stats = {
    sessions: [], // Array of { date: 'YYYY-MM-DD', focusMinutes: number }
    lastActiveDate: null,
    currentStreak: 0,
};

// --- Screen Reader Announcements ---
let announcementTimeout;
function announce(message) {
    clearTimeout(announcementTimeout);
    srAnnouncer.textContent = message;
    // Clear after announcement to allow repeat announcements
    announcementTimeout = setTimeout(() => {
        srAnnouncer.textContent = '';
    }, 1000);
}

// --- Date Utilities ---
function localDate(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')].join('-');
}

function getToday() {
    return localDate(new Date());
}

function getStartOfWeek() {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    return localDate(new Date(now.setDate(diff)));
}

function getDayName(dateStr) {
    const date = new Date(dateStr + 'T12:00:00');
    return date.toLocaleDateString('en-US', { weekday: 'short' });
}

function isYesterday(dateStr) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return dateStr === localDate(yesterday);
}

// Private browsing or a damaged entry should not prevent the clock from rendering.
function readSaved(key) {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch {
        return null;
    }
}

function saveLocal(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        announce('Storage unavailable. Changes will last until you close this page.');
    }
}

// --- Statistics Functions ---
function loadStats() {
    const saved = readSaved('pomodoroStats');
    if (Array.isArray(saved?.sessions)) {
        stats = { ...stats, ...saved };
    }
    updateStreak();
}

function saveStats() {
    saveLocal('pomodoroStats', stats);
}

function recordSession(focusMinutes) {
    const today = getToday();

    // Find or create today's entry
    let todayEntry = stats.sessions.find((s) => s.date === today);
    if (!todayEntry) {
        todayEntry = { date: today, focusMinutes: 0, count: 0 };
        stats.sessions.push(todayEntry);
    }

    todayEntry.focusMinutes += focusMinutes;
    todayEntry.count = (todayEntry.count || 0) + 1;

    // Update streak
    updateStreak();
    saveStats();
    updateStatsDisplay();
}

function updateStreak() {
    const today = getToday();
    const todayEntry = stats.sessions.find((s) => s.date === today);

    if (todayEntry && todayEntry.count > 0) {
        // Has session today
        if (stats.lastActiveDate === today) {
            // Already counted today
            return;
        } else if (
            stats.lastActiveDate === null ||
            isYesterday(stats.lastActiveDate)
        ) {
            // Continue or start streak
            stats.currentStreak++;
        } else if (stats.lastActiveDate !== today) {
            // Streak broken, start new
            stats.currentStreak = 1;
        }
        stats.lastActiveDate = today;
    } else if (stats.lastActiveDate && !isYesterday(stats.lastActiveDate) && stats.lastActiveDate !== today) {
        // No session today and last active wasn't yesterday
        stats.currentStreak = 0;
    }
}

function getTodayStats() {
    const today = getToday();
    const entry = stats.sessions.find((s) => s.date === today);
    return entry || { count: 0, focusMinutes: 0 };
}

function getWeekStats() {
    const weekStart = getStartOfWeek();
    const weekSessions = stats.sessions.filter((s) => s.date >= weekStart);

    return {
        count: weekSessions.reduce((sum, s) => sum + (s.count || 0), 0),
        focusMinutes: weekSessions.reduce((sum, s) => sum + s.focusMinutes, 0),
    };
}

function getTotalStats() {
    return {
        count: stats.sessions.reduce((sum, s) => sum + (s.count || 0), 0),
        focusMinutes: stats.sessions.reduce((sum, s) => sum + s.focusMinutes, 0),
    };
}

function getWeekChartData() {
    const data = [];
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dateStr = localDate(date);
        const entry = stats.sessions.find((s) => s.date === dateStr);

        data.push({
            date: dateStr,
            day: getDayName(dateStr),
            count: entry ? entry.count || 0 : 0,
        });
    }

    return data;
}

function formatTime(minutes) {
    if (minutes < 60) {
        return `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

function updateStatsDisplay() {
    const today = getTodayStats();
    const week = getWeekStats();
    const total = getTotalStats();

    document.getElementById('day-unit').textContent = stats.currentStreak === 1 ? 'day' : 'days';
    document.getElementById('current-streak').textContent = stats.currentStreak;
    document.getElementById('today-sessions').textContent = today.count;
    document.getElementById('today-focus-time').textContent = formatTime(
        today.focusMinutes
    );
    document.getElementById('week-sessions').textContent = week.count;
    document.getElementById('week-focus-time').textContent = formatTime(
        week.focusMinutes
    );
    document.getElementById('total-sessions').textContent = total.count;
    document.getElementById('total-focus-time').textContent = formatTime(
        total.focusMinutes
    );

    sessionCountEl.textContent = today.count + (today.count === 1 ? ' session today' : ' sessions today');
    balconyTray.title = sessionCountEl.textContent + ' · View statistics';
    for (const area of buttAreas) area.replaceChildren();
    // Keep the latest sixteen visible so a new butt always gets its own landing.
    for (let i = Math.max(0, today.count - 16); i < today.count; i++) renderButt(i);

    // Update week chart
    renderWeekChart();
}

function renderWeekChart() {
    const chart = document.getElementById('week-chart');
    const data = getWeekChartData();
    const maxCount = Math.max(...data.map((d) => d.count), 1);

    chart.setAttribute('aria-label', data.map(d => d.day + ': ' + d.count).join(', '));
    chart.innerHTML = data
        .map((d) => {
            const height = (d.count / maxCount) * 100;
            const isToday = d.date === getToday();
            return `
            <div class="chart-bar-container">
                <div class="chart-bar ${isToday ? 'today' : ''}" style="height: ${height}%" title="${d.count} sessions">
                    <span class="chart-bar-value">${d.count}</span>
                </div>
                <span class="chart-bar-label">${d.day}</span>
            </div>
        `;
        })
        .join('');
}

function exportStats() {
    const data = {
        exportDate: new Date().toISOString(),
        settings: settings,
        statistics: stats,
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `focus-timer-data-${getToday()}.json`;
    a.click();
    URL.revokeObjectURL(url);

    announce('Data exported successfully');
}

function clearStats() {
    if (
        confirm(
            'Are you sure you want to clear all statistics? This cannot be undone.'
        )
    ) {
        stats = {
            sessions: [],
            lastActiveDate: null,
            currentStreak: 0,
        };
        sessionsUntilLongBreak = 0;
        saveStats();
        updateStatsDisplay();
        renderSessionIndicator();
        announce('All statistics cleared');
    }
}

// --- Settings Functions ---
async function applyScene(allowFallback = true) {
    const scene = settings.scene;
    const day = scene === 'day';
    sceneBtn.title = day ? 'Switch to sunset' : 'Switch to day';
    sceneBtn.setAttribute('aria-label', sceneBtn.title);

    // Create daylight on demand. Both pictures follow rotation even while hidden.
    if (day && !dayPicture) {
        dayPicture = sunsetPicture.cloneNode(true);
        dayPicture.hidden = true;
        for (const source of dayPicture.querySelectorAll('source')) {
            source.srcset = source.dataset.day;
        }
        const image = dayPicture.querySelector('img');
        image.src = image.dataset.day;
        sunsetPicture.after(dayPicture);
    }

    // Decode the selected crop before changing the picture, clock and tail together.
    const picture = day ? dayPicture : sunsetPicture;
    const image = picture.querySelector('img');
    // A previous failure sticks to the image until the browser reselects its source.
    if (image.complete && !image.naturalWidth) image.src = image.src;
    try {
        await image.decode();
    } catch {
        // Rotation can cancel a decode. Only fall back once for an actual failure.
        if (!allowFallback || !image.complete || image.naturalWidth || settings.scene !== scene) return;
        settings.scene = day ? 'sunset' : 'day';
        announce(day ? 'Day scene unavailable. Showing sunset.' : 'Sunset unavailable. Showing day.');
        saveSettings();
        applyScene(false);
        return;
    }

    if (!picture.hidden || settings.scene !== scene) return;
    sunsetPicture.hidden = day;
    if (dayPicture) dayPicture.hidden = !day;
    document.body.classList.toggle('day', day);
    document.querySelector('meta[name="theme-color"]').content = day ? '#137dea' : '#13114b';
    document.dispatchEvent(new Event('scenechange'));
}

function loadSettings() {
    settings = { ...defaultSettings, ...readSaved('pomodoroSettings') };
    applyScene();
    applySettingsToUI();
}

function saveSettings() {
    saveLocal('pomodoroSettings', settings);
}

function applySettingsToUI() {
    focusDurationInput.value = settings.focusDuration;
    shortBreakDurationInput.value = settings.shortBreakDuration;
    longBreakDurationInput.value = settings.longBreakDuration;
    longBreakIntervalInput.value = settings.longBreakInterval;
    soundEnabledInput.checked = settings.soundEnabled;
    autoStartInput.checked = settings.autoStart;
    notificationsEnabledInput.checked = settings.notificationsEnabled;
    smokeEnabledInput.checked = settings.smokeEnabled;

    updateSettingDisplayValues();
}

function updateSettingDisplayValues() {
    for (const slider of settingsPanel.querySelectorAll('input[type=range]')) {
        const ratio = (slider.value - slider.min) / (slider.max - slider.min);
        slider.style.setProperty('--fill', ratio * 100 + '%');
    }
    document.getElementById('focus-duration-value').textContent =
        `${focusDurationInput.value} min`;
    document.getElementById('short-break-duration-value').textContent =
        `${shortBreakDurationInput.value} min`;
    document.getElementById('long-break-duration-value').textContent =
        `${longBreakDurationInput.value} min`;
    document.getElementById('long-break-interval-value').textContent =
        `${longBreakIntervalInput.value} sessions`;
}

function openPanel(panel, overlay, btn) {
    finishFlight();
    panel.classList.add('open');
    panel.setAttribute('aria-hidden', 'false');
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    btn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';

    panel.scrollTop = 0;
    panel.querySelector('button').focus({ preventScroll: true });
}

function closePanel(panel, overlay, btn) {
    panel.classList.remove('open');
    btn.focus({ preventScroll: true });
    panel.setAttribute('aria-hidden', 'true');
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    btn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
}

function openSettings() {
    openPanel(settingsPanel, settingsOverlay, settingsBtn);
}

function closeSettings() {
    closePanel(settingsPanel, settingsOverlay, settingsBtn);
}

let statsOpener;
function openStats(event) {
    statsOpener = event.currentTarget;
    updateStreak();
    updateStatsDisplay();
    openPanel(statsPanel, statsOverlay, statsOpener);
}

function closeStats() {
    closePanel(statsPanel, statsOverlay, statsOpener);
}

function handleSettingChange() {
    settings.focusDuration = parseInt(focusDurationInput.value, 10);
    settings.shortBreakDuration = parseInt(shortBreakDurationInput.value, 10);
    settings.longBreakDuration = parseInt(longBreakDurationInput.value, 10);
    settings.longBreakInterval = parseInt(longBreakIntervalInput.value, 10);
    settings.soundEnabled = soundEnabledInput.checked;
    settings.autoStart = autoStartInput.checked;
    settings.notificationsEnabled = notificationsEnabledInput.checked;
    settings.smokeEnabled = smokeEnabledInput.checked;

    updateSettingDisplayValues();
    saveSettings();

    updateSoundButton();
    syncSmoke();
    if (!isRunning && remaining === duration) {
        remaining = duration = modeDuration();
        updateDisplay();
    }
    renderSessionIndicator();
}

// --- Notification Functions ---
async function sendNotification(title, body) {
    if (
        !settings.notificationsEnabled ||
        !('Notification' in window) ||
        Notification.permission !== 'granted'
    ) {
        return;
    }

    if (!document.hidden) return;
    const options = { body, icon: './icon-192.png', tag: 'pomodoro-timer' };
    try {
        const registration = await navigator.serviceWorker?.getRegistration();
        if (registration?.active) await registration.showNotification(title, options);
        else new Notification(title, options);
    } catch (error) {
        console.warn('Notification unavailable', error);
    }
}

async function enableNotifications() {
    if (!notificationsEnabledInput.checked) return handleSettingChange();
    if (!('Notification' in window)) {
        alert('Your browser does not support notifications.');
        notificationsEnabledInput.checked = false;
        return;
    }

    if (Notification.permission === 'denied') {
        alert(
            'Notifications are blocked. Please enable them in your browser settings.'
        );
        notificationsEnabledInput.checked = false;
        return;
    }

    if (Notification.permission === 'default') {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
            notificationsEnabledInput.checked = false;
        }
    }

    handleSettingChange();
}

// --- Smoke Effects ---
function createSmokeParticle() {
    const particle = document.createElement('div');
    particle.className = 'smoke-particle';
    particle.style.setProperty('--drift', (Math.random() * 18 - 14) + 'px');
    smokeContainer.appendChild(particle);
    setTimeout(() => particle.remove(), 2500);
}

function syncSmoke() {
    if (!settings.smokeEnabled || !isRunning || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        stopSmoke();
    } else if (!smokeInterval) {
        createSmokeParticle();
        smokeInterval = setInterval(createSmokeParticle, 320);
    }
}

function stopSmoke() {
    if (smokeInterval) {
        clearInterval(smokeInterval);
        smokeInterval = null;
    }
    // Clear existing particles
    smokeContainer.innerHTML = '';
}

// --- Visual Functions ---
function renderButt(index) {
    // Keep each session in the same position each time the drawer opens.
    const butt = document.createElement('span');
    butt.className = 'cigarette-butt';
    butt.style.left = 18 + (index * 37) % 70 + '%';
    butt.style.top = 18 + (index * 29) % 65 + '%';
    butt.style.rotate = 150 + (index * 41 + 52) % 65 + 'deg';
    for (const area of buttAreas) area.appendChild(butt.cloneNode());
}

// Throw a visual copy. The session is already saved and the next phase can
// start immediately, even when the browser suspends the animation.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let flight;

function finishFlight() {
    balconyTray.querySelector('.tray-smoke')?.remove();
    if (!flight) return;
    for (const animation of flight.animations) animation.cancel();
    flight.butt.remove();
    flight = null;
}

// Start the wisps on the same timeline as impact. They sit outside the
// clipped bowl, directly above the charred end of the newest filter.
function smokeAfterLanding(landed, angle, delay) {
    if (!settings.smokeEnabled) return;
    const tray = balconyTray.querySelector('.tray');
    const plume = document.createElement('span');
    plume.className = 'tray-smoke';
    const tip = angle * Math.PI / 180;
    const area = landed.parentElement;
    const x = area.offsetLeft + landed.offsetLeft + Math.cos(tip) * landed.offsetWidth * .4;
    const y = area.offsetTop + landed.offsetTop + Math.sin(tip) * landed.offsetWidth * .4;
    plume.style.left = x + 'px';
    plume.style.top = Math.min(y, tray.offsetHeight * .28) + 'px';
    tray.appendChild(plume);

    const glow = document.createElement('span');
    plume.appendChild(glow);
    glow.animate([{ opacity: .95 }, { opacity: .48 }, { opacity: 0 }],
        { delay, duration: 2100 });

    // Successive pixels follow a gently shifting column, widening as it cools.
    const rise = Math.min(78, Math.max(46, tray.offsetWidth));
    for (let i = 0; i < 17; i++) {
        const pixel = document.createElement('i');
        plume.appendChild(pixel);
        const drift = Math.sin(i * .48);
        const frames = Array.from({ length: 19 }, (_, j) => {
            const t = j / 18;
            const dx = Math.round(t * (3 + 4 * drift) + Math.sin(t * 9 + i * .15) * t * 4);
            const dy = Math.round(-rise * t / 2);
            return {
                transform: `translate(${dx * 2}px, ${dy * 2}px) scale(${1 + Math.floor(t * 3) * .5})`,
                opacity: .8 * (1 - t) * (1 - i / 23),
            };
        });
        const wisp = pixel.animate(frames, {
            delay: delay + 70 + i * 125, duration: 1900, easing: 'steps(18, end)',
        });
        if (i === 16) wisp.onfinish = () => plume.remove();
    }
}

function tossButt() {
    finishFlight();
    if (document.hidden || reduceMotion.matches || !paper.animate ||
        document.querySelector('.side-panel.open')) return;

    const cigarette = paper.parentElement;
    const landed = balconyTray.querySelector('.cigarette-butt:last-child');
    const source = cigarette.getBoundingClientRect();
    const target = landed.getBoundingClientRect();
    const width = paper.querySelector('.ember').getBoundingClientRect().right - source.left;
    const x = source.left + width / 2;
    const y = source.top + source.height / 2;
    const dx = target.left + target.width / 2 - x;
    const dy = target.top + target.height / 2 - y;
    const angle = parseFloat(landed.style.rotate);

    const butt = document.createElement('span');
    butt.className = 'flying-butt';
    butt.setAttribute('aria-hidden', 'true');
    Object.assign(butt.style, {
        left: x + 'px', top: y + 'px',
        width: width + 'px', height: source.height + 'px',
    });
    document.body.appendChild(butt);

    // A small outward flick, then gravity. Project the horizontal travel
    // and apparent size with the same depth so the butt never doubles back.
    const depth = Math.sqrt(width / landed.offsetWidth);
    const duration = Math.max(480, Math.min(760, 40 * Math.sqrt(Math.abs(dy))));
    const tilt = 14;
    const frames = Array.from({ length: 41 }, (_, i) => {
        const t = i / 40;
        const travel = depth * t / (1 + (depth - 1) * t);
        // Air resistance takes the sideways speed out of the flick.
        const left = dx * (1 - (1 - travel) ** 2.4);
        const down = dy * travel * (1.22 * t - .22);
        const turn = (angle - tilt) * t;
        const w = 1 + (landed.offsetWidth / width - 1) * travel;
        const h = 1 + (landed.offsetHeight / source.height - 1) * travel;
        return {
            opacity: 1,
            transform: `translate(${left}px, ${down}px) rotate(${turn}deg) scale(${w}, ${h})`,
        };
    });
    const arc = butt.animate(frames, duration);
    const bounce = landed.animate([
        { translate: '-50% -50%', transform: `rotate(-${tilt}deg)`, easing: 'ease-out' },
        { translate: '-50% -135%', transform: 'rotate(5deg)', offset: .32, easing: 'ease-in' },
        { translate: '-50% -50%', transform: 'rotate(7deg)', offset: .65, easing: 'ease-out' },
        { translate: '-50% -68%', transform: 'rotate(2deg)', offset: .81, easing: 'ease-in' },
        { translate: '-50% -50%', transform: 'none' },
    ], { delay: duration, duration: 185 });
    smokeAfterLanding(landed, angle, duration);
    flight = { butt, animations: [
        arc, bounce,
        landed.animate([{ opacity: 0 }, { opacity: 0 }], duration),
        cigarette.animate([{ opacity: 0 }, { opacity: 1 }],
            { delay: duration - 200, duration: 280, fill: 'backwards' }),
    ] };
    bounce.onfinish = () => {
        if (flight?.butt !== butt) return;
        butt.remove();
        flight = null;
    };
}

window.addEventListener('resize', finishFlight);
document.addEventListener('visibilitychange', finishFlight);
reduceMotion.addEventListener('change', finishFlight);

function renderSessionIndicator() {
    const total = settings.longBreakInterval;
    const complete = Math.min(sessionsUntilLongBreak, total);
    const current = Math.min(complete + (mode === 'focus' ? 1 : 0), total);
    document.getElementById('session-label').textContent = mode === 'focus'
        ? 'Session ' + current + ' of ' + total
        : complete + ' of ' + total + ' completed';
    sessionIndicator.replaceChildren();
    sessionIndicator.setAttribute('aria-valuenow', complete);
    sessionIndicator.setAttribute('aria-valuemax', total);
    for (let i = 0; i < total; i++) {
        const dot = document.createElement('span');
        dot.className = 'session-dot';
        if (i < complete) dot.classList.add('completed');
        else if (i < current) dot.classList.add('current');
        sessionIndicator.appendChild(dot);
    }
}

// Seven by eleven pixel numerals. Opposite winding cuts out the counters.
const numbers = [
    'M1 0h5v1h1v9H6v1H1v-1H0V1h1z M2 2v7h3V2z',
    'M3 0h2v9h2v2H0V9h3V3H1V2h1V1h1z',
    'M1 0h5v1h1v5H6v1H2v2h5v2H0V6h1V5h4V2H0V1h1z',
    'M0 0h6v1h1v4H6v1h1v4H6v1H0V9h5V7H2V5h3V2H0z',
    'M0 0h2v5h3V0h2v11H5V7H0z',
    'M0 0h7v2H2v2h4v1h1v5H6v1H0V9h5V6H0z',
    'M1 0h5v2H2v2h4v1h1v5H6v1H1v-1H0V1h1z M2 6v3h3V6z',
    'M0 0h7v5H6v2H5v4H3V7h1V5h1V2H0z',
    'M1 0h5v1h1v4H6v1h1v4H6v1H1v-1H0V6h1V5H0V1h1z M2 2v3h3V2z M2 7v2h3V7z',
    'M1 0h5v1h1v9H6v1H1V9h4V7H1V6H0V1h1z M2 2v3h3V2z',
];
const digits = timerDisplay.querySelectorAll('path');
const modes = {focus: 'Focus', short: 'Short break', long: 'Long break'};
const soundButton = document.getElementById('sound-btn');
const paper = document.querySelector('.paper');

function updateSoundButton() {
    soundButton.setAttribute('aria-pressed', settings.soundEnabled);
    soundButton.title = settings.soundEnabled ? 'Mute sound' : 'Enable sound';
}

function updateDisplay() {
    const seconds = Math.ceil(remaining / 1000);
    const time = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' +
        String(seconds % 60).padStart(2, '0');
    document.getElementById('time-text').textContent = time;
    document.title = time + ' · ' + modes[mode] + ' · Cigarettimer';
    for (const i of [0, 1, 3, 4]) digits[i].setAttribute('d', numbers[time[i]]);
    paper.style.right = (1 - remaining / duration) * 76 + '%';
}

function modeDuration() {
    return settings[mode === 'focus' ? 'focusDuration' : mode + 'BreakDuration'] * 60000;
}

function setRunning(running, label) {
    isRunning = running;
    clearTimeout(timer);
    startPauseBtn.querySelector('span').textContent = label;
    startPauseBtn.setAttribute('aria-label', label + ' timer');
    document.body.classList.toggle('running', running);
    syncSmoke();
}

function selectMode(next) {
    setRunning(false, 'Start');
    if (mode === 'long' && next !== 'long') sessionsUntilLongBreak = 0;
    mode = next;
    remaining = duration = modeDuration();
    document.body.classList.toggle('break-mode', mode !== 'focus');
    document.querySelectorAll('[data-mode]').forEach(button => {
        button.setAttribute('aria-pressed', button.dataset.mode === mode);
    });
    renderSessionIndicator();
    updateDisplay();
    announce(modes[mode] + ', ' + duration / 60000 + ' minutes.');
}

function advance(completed) {
    if (completed && mode === 'focus') {
        sessionsUntilLongBreak++;
        recordSession(duration / 60000);
        updateDisplay();
        tossButt();
    }
    const nextBreak = sessionsUntilLongBreak >= settings.longBreakInterval ? 'long' : 'short';
    selectMode(mode === 'focus' ? nextBreak : 'focus');
    if (settings.autoStart) startTimer();
    if (!completed) return;
    if (settings.soundEnabled) {
        const sound = mode === 'focus' ? notificationSound : pauseSound;
        sound.currentTime = 0;
        sound.play().catch(() => {});
    }
    sendNotification(modes[mode], duration / 60000 + ' minutes');
}

// Derive time from a deadline so throttled background tabs catch up in one tick.
function tick() {
    remaining = Math.max(0, deadline - Date.now());
    if (!remaining) return advance(true);
    updateDisplay();
    timer = setTimeout(tick, remaining % 1000 || 1000);
}

function startTimer() {
    if (isRunning) return;
    setRunning(true, 'Pause');
    deadline = Date.now() + remaining;
    tick();
    announce(modes[mode] + ' started.');
}

function pauseTimer() {
    remaining = Math.max(0, deadline - Date.now());
    if (!remaining) return advance(true);
    setRunning(false, 'Resume');
    updateDisplay();
    announce('Timer paused.');
}

function resetTimer() {
    selectMode(mode);
    announce('Timer reset.');
}

function skipToNext() {
    advance(false);
}

// --- Keyboard Shortcuts ---
function handleKeydown(e) {
    if (e.repeat || e.defaultPrevented) return;
    // Close panels with Escape
    if (e.key === 'Escape') {
        if (settingsPanel.classList.contains('open')) {
            closeSettings();
            return;
        }
        if (statsPanel.classList.contains('open')) {
            closeStats();
            return;
        }
    }

    // Don't trigger other shortcuts when panels are open
    if (
        settingsPanel.classList.contains('open') ||
        statsPanel.classList.contains('open')
    ) {
        return;
    }

    // Don't trigger if modifier keys are pressed
    if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
    }

    switch (e.key.toLowerCase()) {
        case ' ':
            if (e.target.closest('button:focus-visible')) return;
            e.preventDefault();
            if (isRunning) {
                pauseTimer();
            } else {
                startTimer();
            }
            break;
        case 'r':
            e.preventDefault();
            resetTimer();
            break;
        case 's':
            e.preventDefault();
            skipToNext();
            break;
    }
}

// --- Trap Focus in Panels ---
function trapFocus(panel) {
    const focusableElements = panel.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    panel.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab') return;

        if (e.shiftKey) {
            if (document.activeElement === firstElement) {
                e.preventDefault();
                lastElement.focus();
            }
        } else {
            if (document.activeElement === lastElement) {
                e.preventDefault();
                firstElement.focus();
            }
        }
    });
}

// --- Event Listeners ---
startPauseBtn.addEventListener('click', () => {
    if (isRunning) {
        pauseTimer();
    } else {
        startTimer();
    }
});

resetBtn.addEventListener('click', resetTimer);
skipBtn.addEventListener('click', skipToNext);

document.querySelectorAll('[data-mode]').forEach(button => {
    button.addEventListener('click', () => {
        if (button.dataset.mode !== mode) selectMode(button.dataset.mode);
    });
});
soundButton.addEventListener('click', () => {
    soundEnabledInput.checked = !soundEnabledInput.checked;
    handleSettingChange();
});
document.getElementById('daily').addEventListener('click', openStats);
balconyTray.addEventListener('click', openStats);
const expand = document.getElementById('expand');
expand.hidden = !document.fullscreenEnabled;
expand.addEventListener('click', async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
});
document.addEventListener('fullscreenchange', () => {
    expand.title = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
    expand.setAttribute('aria-label', expand.title);
    expand.querySelector('path').setAttribute('d', document.fullscreenElement
        ? 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5'
        : 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5');
});

// Settings listeners
for (const source of sunsetPicture.querySelectorAll('source')) {
    matchMedia(source.media).addEventListener('change', () => applyScene());
}
sceneBtn.addEventListener('click', () => {
    settings.scene = settings.scene === 'day' ? 'sunset' : 'day';
    applyScene();
    saveSettings();
});
settingsBtn.addEventListener('click', openSettings);
settingsClose.addEventListener('click', closeSettings);
settingsOverlay.addEventListener('click', closeSettings);

focusDurationInput.addEventListener('input', handleSettingChange);
shortBreakDurationInput.addEventListener('input', handleSettingChange);
longBreakDurationInput.addEventListener('input', handleSettingChange);
longBreakIntervalInput.addEventListener('input', handleSettingChange);
soundEnabledInput.addEventListener('change', handleSettingChange);
autoStartInput.addEventListener('change', handleSettingChange);
notificationsEnabledInput.addEventListener('change', enableNotifications);
smokeEnabledInput.addEventListener('change', handleSettingChange);

// Stats listeners
statsBtn.addEventListener('click', openStats);
statsClose.addEventListener('click', closeStats);
statsOverlay.addEventListener('click', closeStats);
exportStatsBtn.addEventListener('click', exportStats);
clearStatsBtn.addEventListener('click', clearStats);

// Keyboard shortcuts
document.addEventListener('keydown', handleKeydown);

// Trap focus in panels
trapFocus(settingsPanel);
trapFocus(statsPanel);

// --- Service Worker Registration ---
function registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
        navigator.serviceWorker
            .register('./sw.js')
            .then((registration) => {
                console.log('SW registered:', registration.scope);
            })
            .catch((error) => {
                console.log('SW registration failed:', error);
            });
    }
}

// --- Initialize App ---
function initializeApp() {
    loadSettings();
    loadStats();
    updateSoundButton();
    updateStatsDisplay();
    selectMode('focus');

    registerServiceWorker();

    // Refresh the daily total even when the timer is idle at midnight.
    function scheduleDayChange() {
        const midnight = new Date();
        midnight.setHours(24, 0, 0, 0);
        setTimeout(() => {
            updateStreak();
            updateStatsDisplay();
            scheduleDayChange();
        }, midnight.getTime() - Date.now() + 100);
    }
    scheduleDayChange();
}

initializeApp();
