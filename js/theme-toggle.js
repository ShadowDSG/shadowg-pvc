/* =========================================================
   🌗 ShadowG 日夜切換開關（全站共用）
   點陣太陽 ⇄ 月亮粒子變形 + 邊框光繞圈
   需要：assets/css/theme-toggle.css、頁面上的 .tt-wrap 標記，
   以及 <head> 裡先套用 theme-light 的那一小段 script
   使用者選擇存在 localStorage 'shadowG_theme'（'light' / 'dark'）
   ========================================================= */
(() => {
    const root = document.documentElement;
    const sw = document.getElementById('ttSwitch'), knob = document.getElementById('ttKnob');
    const gs = document.getElementById('ttGlowSoft'), gh = document.getElementById('ttGlowHard');
    const cv = document.getElementById('ttCanvas');
    if (!sw || !cv) return;
    const ctx = cv.getContext('2d');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const DUR = reduce ? 1 : 900;

    /* 17x17 點陣圖案 */
    const N = 17, C = 8;
    function sunCells() {
        const out = [];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
            if (Math.hypot(x - C, y - C) <= 2.9) out.push({ x, y, a: 1 });
        for (let k = 0; k < 8; k++) {
            const ang = k * Math.PI / 4, ds = k % 2 ? [5.0, 6.4] : [5.2, 6.2, 7.2];
            for (const d of ds) {
                const x = Math.round(C + Math.cos(ang) * d), y = Math.round(C + Math.sin(ang) * d);
                if (!out.some(c => c.x === x && c.y === y)) out.push({ x, y, a: 1 });
            }
        }
        return out;
    }
    function moonCells() {
        const out = [];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const inBig = Math.hypot(x - 7, y - 9) <= 5.6, inCut = Math.hypot(x - 10.2, y - 6.4) <= 4.7;
            if (inBig && !inCut) out.push({ x, y, a: 1 });
            else if (inBig && inCut && (x + y) % 2 === 0) out.push({ x, y, a: .28 });
        }
        [[13,1],[12,2],[13,2],[14,2],[13,3],[15,5]].forEach(([x, y], i) => out.push({ x, y, a: i === 5 ? .7 : .9 }));
        return out;
    }
    const SUN = sunCells(), MOON = moonCells();
    const parts = Array.from({ length: Math.max(SUN.length, MOON.length) }, () => ({}));
    const rnd = (a, b) => a + Math.random() * (b - a);
    const mix = (a, b, t) => a + (b - a) * t;
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    function assign(from, to) {
        const tgt = to.slice().sort(() => Math.random() - .5);
        parts.forEach((p, i) => {
            const s = from[i], t = tgt[i];
            p.sx = s ? s.x : rnd(2, 14); p.sy = s ? s.y : rnd(2, 14); p.sa = s ? s.a : 0;
            p.tx = t ? t.x : rnd(0, 16); p.ty = t ? t.y : rnd(0, 16); p.ta = t ? t.a : 0;
            const ang = rnd(0, Math.PI * 2), r = rnd(3, 8);
            p.cx = C + Math.cos(ang) * r; p.cy = C + Math.sin(ang) * r;
            p.delay = rnd(0, .22);
        });
    }
    function snap(set) {
        parts.forEach((p, i) => {
            const c = set[i];
            p.sx = p.tx = p.cx = c ? c.x : C; p.sy = p.ty = p.cy = c ? c.y : C;
            p.sa = p.ta = c ? c.a : 0; p.delay = 0;
        });
    }

    const CSS = 52, dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = cv.height = Math.round(CSS * dpr);
    ctx.scale(dpr, dpr);
    const cell = CSS / N, dot = cell * .78;

    let dark = !root.classList.contains('theme-light');
    let anim = null;

    function draw(now) {
        const prog = anim ? Math.min(1, (now - anim.start) / DUR) : 1;
        const colT = anim ? ease(prog) : 1;
        const toDark = anim ? anim.toDark : dark;
        const c0 = toDark ? [42,42,44] : [245,245,255], c1 = toDark ? [245,245,255] : [42,42,44];
        const col = c0.map((v, i) => Math.round(mix(v, c1[i], colT)));

        ctx.clearRect(0, 0, CSS, CSS);
        const glowOn = toDark ? colT : 1 - colT;
        ctx.shadowColor = `rgba(200,205,255,${.8 * glowOn})`;
        ctx.shadowBlur = 4 * glowOn;

        for (const p of parts) {
            let t = anim ? Math.min(1, Math.max(0, (prog - p.delay) / .78)) : 1;
            t = ease(t);
            const u = 1 - t;
            const x = u * u * p.sx + 2 * u * t * p.cx + t * t * p.tx;
            const y = u * u * p.sy + 2 * u * t * p.cy + t * t * p.ty;
            let a = mix(p.sa, p.ta, t);
            if (anim && t > 0 && t < 1) a = Math.max(a * .9, (p.sa || p.ta) ? .35 : 0) * (1 - .25 * Math.sin(Math.PI * t));
            if (a <= .01) continue;
            ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${a})`;
            const s = dot * (anim ? 1 - .25 * Math.sin(Math.PI * t) : 1);
            ctx.fillRect(x * cell + (cell - s) / 2, y * cell + (cell - s) / 2, s, s);
        }

        /* 邊框光條：淺色停在右側、深色停在底部，切換時繞一圈 */
        const LIGHT_OFF = 22, DARK_OFF = 150;
        const from = anim ? (anim.toDark ? LIGHT_OFF : DARK_OFF) : (dark ? DARK_OFF : LIGHT_OFF);
        const to = anim ? (anim.toDark ? DARK_OFF : LIGHT_OFF) : from;
        const off = mix(from, to, anim ? ease(prog) : 1);
        const seg = 30 + (anim ? 18 * Math.sin(Math.PI * prog) : 0);
        for (const el of [gs, gh]) {
            el.setAttribute('stroke-dasharray', `${seg} ${100 - seg}`);
            el.setAttribute('stroke-dashoffset', (-off).toFixed(2));
        }
        const amber = [255,178,46], violet = [150,158,255];
        const ga = toDark ? amber : violet, gb = toDark ? violet : amber;
        const gc = ga.map((v, i) => Math.round(mix(v, gb[i], colT)));
        gh.setAttribute('stroke', `rgb(${gc})`);
        gs.setAttribute('stroke', `rgba(${gc},.85)`);

        if (anim && prog >= 1) anim = null;
        if (anim) requestAnimationFrame(draw);
    }

    function syncAria() {
        sw.setAttribute('aria-checked', String(!dark));
        sw.setAttribute('aria-label', dark ? '切換到日間模式' : '切換到夜間模式');
    }

    function toggle() {
        const toDark = !dark;
        assign(toDark ? SUN : MOON, toDark ? MOON : SUN);
        dark = toDark;

        root.classList.add('theme-anim');
        root.classList.toggle('theme-light', !dark);
        clearTimeout(toggle._t);
        toggle._t = setTimeout(() => root.classList.remove('theme-anim'), 700);
        try { localStorage.setItem('shadowG_theme', dark ? 'dark' : 'light'); } catch (e) {}
        syncAria();

        /* 旋鈕滑動 + 壓扁回彈 */
        knob.getAnimations().forEach(a => a.cancel());
        const x0 = dark ? 92 : 0, x1 = dark ? 0 : 92;
        knob.animate([
            { transform: `translateX(${x0}px) scale(1,1)` },
            { transform: `translateX(${mix(x0, x1, .55)}px) scale(1.12,.92)`, offset: .45 },
            { transform: `translateX(${x1 + (dark ? -4 : 4)}px) scale(.96,1.04)`, offset: .78 },
            { transform: `translateX(${x1}px) scale(1,1)` }
        ], { duration: DUR * .85, easing: 'cubic-bezier(.6,0,.3,1)' });

        anim = { start: performance.now(), toDark };
        requestAnimationFrame(draw);
    }

    sw.addEventListener('click', toggle);

    /* 窄螢幕：把開關搬到 body 變成右下角浮動
       （導覽列有 backdrop-filter，裡面的 position:fixed 會失效）
       斷點可用 data-float-below="768" 自訂，預設 640 */
    const wrap = sw.closest('.tt-wrap'), navSlot = wrap.parentElement, navNext = wrap.nextElementSibling;
    const bp = parseInt(wrap.dataset.floatBelow || '640', 10);
    const mq = matchMedia(`(max-width: ${bp - 1}px)`);
    function place() {
        if (mq.matches) {
            if (wrap.parentElement !== document.body) document.body.appendChild(wrap);
            wrap.classList.add('tt-floating');
        } else {
            wrap.classList.remove('tt-floating');
            if (wrap.parentElement !== navSlot) navSlot.insertBefore(wrap, navNext);
        }
    }
    place();
    mq.addEventListener ? mq.addEventListener('change', place) : mq.addListener(place);

    snap(dark ? MOON : SUN);
    syncAria();
    draw(performance.now());
})();
