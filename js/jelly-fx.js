/* 쌍둥이의 하루 영단어 — G-12 젤리 단어팡 연출 (고도화 1단계, 2026-11-29)
   스테이지 배경(여러 겹 천천히 움직임) · 파티클(방울·별빛·고리·점수 글자·먼지) · 연쇄 컷인.
   모두 2D 캔버스, 자작. jelly.js 가 window.TWJellyFx 로 쓴다. 조절값은 jelly.js 의 TUNE 에서 받는다. */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const AR = () => window.TWJellyArt;
  const DPR = () => Math.min(2, window.devicePixelRatio || 1);
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const mk = (w, h) => { const d = DPR(); const cv = document.createElement('canvas'); cv.width = Math.ceil(w * d); cv.height = Math.ceil(h * d); const c = cv.getContext('2d'); c.scale(d, d); return { cv, c, w, h }; };

  // =========================================================
  // 배경: 스테이지(상대)마다 다른 세계. 하늘(고정) + 먼 겹 + 가까운 겹(가로로 천천히 흐름) + 떠다니는 것
  // =========================================================
  const THEMES = {
    candy: { sky: ['#ffb0dc', '#c07aff', '#5a2aa8'], far: '#e890d8', near: '#b060d0', float: 'sparkle', hill: 'candy' },
    mush: { sky: ['#bff0ff', '#9ae0b0', '#3a8a5a'], far: '#7ac88a', near: '#4aa05a', float: 'spore', hill: 'mush' },
    cloud: { sky: ['#8ad0ff', '#c8e8ff', '#fff0f8'], far: '#ffffff', near: '#f0f4ff', float: 'feather', hill: 'cloud' },
    frog: { sky: ['#7ae0d0', '#4ab0b8', '#1a5a7a'], far: '#3a9a8a', near: '#2a7a6a', float: 'bubble', hill: 'pond' },
    witch: { sky: ['#1a1050', '#3a2a8a', '#7a4ab8'], far: '#2a1a6a', near: '#1a1048', float: 'star', hill: 'night' },
    robot: { sky: ['#2a3a5a', '#3a5a7a', '#5a7a9a'], far: '#2a3448', near: '#1a2234', float: 'spark', hill: 'factory' },
    king: { sky: ['#3a0a5a', '#8a2aa8', '#ff6ab0'], far: '#5a1a7a', near: '#3a0a50', float: 'sparkle', hill: 'castle' },
  };
  function drawLayer(c, w, h, kind, col, near, R) {
    c.fillStyle = col;
    const base = near ? h * 0.94 : h * 0.8;
    if (kind === 'cloud') {   // 구름 바다
      for (let i = 0; i < 14; i++) { const x = R() * w; const y = base + (R() - 0.3) * h * 0.1; const r = (near ? 0.09 : 0.06) * h * (0.7 + R() * 0.6); c.globalAlpha = near ? 0.95 : 0.7; c.beginPath(); c.arc(x, y, r, 0, TAU); c.arc(x + r * 0.9, y + r * 0.2, r * 0.8, 0, TAU); c.arc(x - r * 0.9, y + r * 0.25, r * 0.7, 0, TAU); c.fill(); }
      c.globalAlpha = 1; c.fillRect(0, base + h * 0.06, w, h); return;
    }
    // 언덕 줄기
    c.beginPath(); c.moveTo(0, h); let x = 0; c.lineTo(0, base);
    const amp = h * (near ? 0.05 : 0.08); const freq = near ? 5 : 3;
    for (x = 0; x <= w; x += w / 60) c.lineTo(x, base - Math.sin(x / w * TAU * freq) * amp - Math.sin(x / w * TAU * (freq * 2 + 1)) * amp * 0.3);
    c.lineTo(w, h); c.closePath(); c.fill();
    // 언덕 위 꾸밈
    const n = near ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const px = (i + 0.3 + R() * 0.4) / n * w; const py = base - Math.sin(px / w * TAU * freq) * amp - Math.sin(px / w * TAU * (freq * 2 + 1)) * amp * 0.3; const sz = h * (near ? 0.045 : 0.04) * (0.7 + R() * 0.6);
      c.save(); c.translate(px, py);
      if (kind === 'mush') { c.fillStyle = near ? '#fff3e0' : '#d8e8d0'; c.fillRect(-sz * 0.18, -sz, sz * 0.36, sz); c.fillStyle = near ? '#e8323c' : '#c87a8a'; c.beginPath(); c.ellipse(0, -sz, sz * 0.7, sz * 0.45, 0, Math.PI, 0); c.fill(); c.fillStyle = 'rgba(255,255,255,.85)'; [[-0.3, -1.2], [0.2, -1.3]].forEach(([a, b]) => { c.beginPath(); c.arc(a * sz, b * sz, sz * 0.1, 0, TAU); c.fill(); }); }
      else if (kind === 'pond') { c.fillStyle = near ? '#5ac87a' : '#4aa87a'; c.beginPath(); c.ellipse(0, -sz * 0.1, sz * 0.8, sz * 0.25, 0, 0.3, TAU - 0.3); c.lineTo(0, -sz * 0.1); c.fill(); if (i % 3 === 0) { c.fillStyle = '#ff9ad0'; c.beginPath(); c.arc(sz * 0.2, -sz * 0.3, sz * 0.15, 0, TAU); c.fill(); } }
      else if (kind === 'night') { c.fillStyle = near ? '#0e0830' : '#1a1050'; c.beginPath(); c.moveTo(-sz * 0.3, 0); c.lineTo(0, -sz * 1.6); c.lineTo(sz * 0.3, 0); c.fill(); }
      else if (kind === 'factory') { c.fillStyle = near ? '#121a28' : '#22304a'; c.fillRect(-sz * 0.4, -sz * 1.4, sz * 0.8, sz * 1.4); c.fillRect(-sz * 0.15, -sz * 2, sz * 0.3, sz * 0.7); c.fillStyle = near ? 'rgba(88,216,255,.6)' : 'rgba(88,216,255,.3)'; c.fillRect(-sz * 0.25, -sz, sz * 0.15, sz * 0.15); c.fillRect(sz * 0.05, -sz, sz * 0.15, sz * 0.15); }
      else if (kind === 'castle') { c.fillStyle = near ? '#2a0640' : '#4a1268'; c.fillRect(-sz * 0.35, -sz * 1.5, sz * 0.7, sz * 1.5); c.beginPath(); c.moveTo(-sz * 0.45, -sz * 1.5); c.lineTo(0, -sz * 2.2); c.lineTo(sz * 0.45, -sz * 1.5); c.fill(); c.fillStyle = 'rgba(255,210,90,.7)'; c.fillRect(-sz * 0.1, -sz * 1.1, sz * 0.2, sz * 0.25); }
      else { c.fillStyle = near ? '#ff8ad0' : '#f0a8e0'; c.beginPath(); c.arc(0, -sz * 0.5, sz * 0.5, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = sz * 0.12; c.beginPath(); c.arc(0, -sz * 0.5, sz * 0.28, 0, Math.PI * 1.4); c.stroke(); c.fillStyle = '#fff3e0'; c.fillRect(-sz * 0.05, 0 - sz * 0.05, sz * 0.1, sz * 0.4); }
      c.restore();
    }
  }
  // 요구사항 19.8 D4: 바깥 배경을 PXS 배 낮은 해상도로 그려 크게 붙임 → 도트 느낌. 하늘은 색 띠로 끊어 칠함
  const PXS = 4;
  const lo = (w, h) => { const cv = document.createElement('canvas'); cv.width = Math.ceil(w / PXS); cv.height = Math.ceil(h / PXS); const c = cv.getContext('2d'); c.scale(1 / PXS, 1 / PXS); return { cv, c, w, h }; };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mixC = (a, b, f) => { const A = hex(a); const B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * f)).join(',')})`; };
  const snap = (v) => Math.round(v / PXS) * PXS;
  function makeBg(themeKey, W, H, seed) {
    const T = THEMES[themeKey] || THEMES.candy; const R = rng(seed || 3);
    const sky = lo(W, H); const BANDS = 14;
    for (let i = 0; i < BANDS; i++) { const f = i / (BANDS - 1); sky.c.fillStyle = f < 0.55 ? mixC(T.sky[0], T.sky[1], f / 0.55) : mixC(T.sky[1], T.sky[2], (f - 0.55) / 0.45); sky.c.fillRect(0, Math.floor(H * i / BANDS), W, Math.ceil(H / BANDS) + PXS); }
    // 하늘의 큰 빛(해·달)
    const sx = W * 0.82; const sy = H * 0.16; const sun = sky.c.createRadialGradient(sx, sy, 0, sx, sy, H * 0.22); sun.addColorStop(0, themeKey === 'witch' || themeKey === 'king' ? 'rgba(255,240,200,.85)' : 'rgba(255,255,255,.75)'); sun.addColorStop(1, 'rgba(255,255,255,0)'); sky.c.fillStyle = sun; sky.c.fillRect(0, 0, W, H);
    if (themeKey === 'witch' || themeKey === 'king' || themeKey === 'robot') for (let i = 0; i < 70; i++) { sky.c.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.6})`; sky.c.fillRect(R() * W, R() * H * 0.6, 1.5, 1.5); }
    const LW = Math.ceil(W * 1.2);
    const far = lo(LW, H); drawLayer(far.c, LW, H, T.hill, T.far, false, R);
    const near = lo(LW, H); drawLayer(near.c, LW, H, T.hill, T.near, true, R);
    const floats = []; for (let i = 0; i < 26; i++) floats.push({ x: R() * W, y: R() * H, z: 0.4 + R() * 0.8, ph: R() * TAU });
    function tile(c, L, off) { const o = snap(((off % L.w) + L.w) % L.w); c.drawImage(L.cv, -o, 0, L.w, L.h); c.drawImage(L.cv, L.w - o, 0, L.w, L.h); }
    return {
      draw(c, t, lite) {
        const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false;
        c.drawImage(sky.cv, 0, 0, W, H);
        tile(c, far, t * 6); tile(c, near, t * 14);
        c.imageSmoothingEnabled = sm;
        if (lite) return;
        floats.forEach((f) => {
          let x; let y; const k = T.float;
          if (k === 'bubble' || k === 'spore' || k === 'spark') { y = ((f.y - t * 14 * f.z) % H + H) % H; x = f.x + Math.sin(t * 0.8 + f.ph) * 10; }
          else if (k === 'feather') { y = ((f.y + t * 10 * f.z) % H + H) % H; x = ((f.x + t * 12 * f.z) % W + W) % W; }
          else { x = f.x; y = f.y; }
          const r = 2 + f.z * 3; x = snap(x); y = snap(y); const q = PXS;
          c.globalAlpha = k === 'star' || k === 'sparkle' ? 0.35 + 0.65 * Math.abs(Math.sin(t * 1.5 + f.ph)) : 0.55;
          if (k === 'bubble') { c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(x - q, y - 2 * q, 2 * q, q); c.fillRect(x - q, y + q, 2 * q, q); c.fillRect(x - 2 * q, y - q, q, 2 * q); c.fillRect(x + q, y - q, q, 2 * q); c.fillRect(x - q, y - q, q, q); }
          else if (k === 'spore') { c.fillStyle = '#fff8c0'; c.fillRect(x, y, q, q); }
          else if (k === 'feather') { c.fillStyle = '#ffffff'; c.fillRect(x - q, y, 3 * q, q); }
          else if (k === 'spark') { c.fillStyle = '#7af0ff'; c.fillRect(x, y, q, q); }
          else pxStar(c, x, y, q, f.z > 0.8 ? 2 : 1, k === 'star' ? '#fff8c0' : '#ffffff');
        });
        c.globalAlpha = 1;
      },
    };
  }
  // 도트 반짝이: 가운데 + 네 팔(arm 칸)
  function pxStar(c, x, y, q, arm, col) { c.fillStyle = col; c.fillRect(x, y, q, q); for (let i = 1; i <= arm; i++) { c.fillRect(x - i * q, y, q, q); c.fillRect(x + i * q, y, q, q); c.fillRect(x, y - i * q, q, q); c.fillRect(x, y + i * q, q, q); } }
  function star4(c, x, y, r, col, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.fillStyle = col; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const rr = i % 2 ? r * 0.3 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    c.closePath(); c.fill(); c.restore();
  }

  // =========================================================
  // 파티클 (판마다 하나, 판 기준 좌표). 최대 개수를 넘으면 오래된 것부터 지움
  // =========================================================
  function makeParts(max) {
    const P = []; const cap = max || 120;
    const add = (p) => { if (P.length >= cap) P.shift(); P.push(p); };
    return {
      list: P,
      drop(x, y, s, ci) { const a = Math.random() * TAU; const v = s * (2 + Math.random() * 3); add({ k: 'drop', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - s * 2.2, life: 0.55 + Math.random() * 0.25, max: 0.8, r: s * (0.08 + Math.random() * 0.08), ci }); },
      star(x, y, s) { const a = Math.random() * TAU; add({ k: 'star', x, y, vx: Math.cos(a) * s * 1.5, vy: Math.sin(a) * s * 1.5 - s, life: 0.6, max: 0.6, r: s * 0.18, rot: Math.random() * 3 }); },
      ring(x, y, s, ci) { add({ k: 'ring', x, y, life: 0.45, max: 0.45, r: s * 0.5, grow: s * 1.1, ci }); },
      text(x, y, s, str, col) { add({ k: 'text', x, y, vy: -s * 1.1, life: 1.2, max: 1.2, size: s * 0.62, str, col: col || '#fff4b0', hold: true }); },
      // 요구사항 19.8 D6: 화려한 터짐 — 빛줄기(ray) · 색종이(conf) · 번쩍 원(bloom)
      ray(x, y, s, ci, ang) { add({ k: 'ray', x, y, ang, life: 0.5, max: 0.5, len: s * (1.6 + Math.random() * 1.2), ci }); },
      conf(x, y, s) { const a = Math.random() * TAU; const v = s * (2.5 + Math.random() * 3.5); add({ k: 'conf', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - s * 3, life: 0.9 + Math.random() * 0.4, max: 1.3, ci: Math.floor(Math.random() * 5), r: s * 0.09 }); },
      bloom(x, y, s, ci, big) { add({ k: 'bloom', x, y, life: 0.28, max: 0.28, r: s * (big ? 1.6 : 0.9), ci }); },
      dust(x, y, s) { const a = Math.random() * Math.PI; add({ k: 'dust', x, y, vx: Math.cos(a) * s * 1.2, vy: -Math.sin(a) * s * 0.4, life: 0.5, max: 0.5, r: s * 0.16 }); },
      zz(x, y, s) { add({ k: 'text', x, y, vy: -s * 0.5, vx: s * 0.2, life: 1.4, max: 1.4, size: s * 0.32, str: 'z', col: '#d8dcf0' }); },
      update(dt, s) {
        for (let i = P.length - 1; i >= 0; i--) {
          const p = P[i]; p.life -= dt; if (p.life <= 0) { P.splice(i, 1); continue; }
          if (p.vx) p.x += p.vx * dt; if (p.vy) p.y += p.vy * dt;
          if (p.k === 'drop' || p.k === 'conf') { p.vy += s * 9 * dt; if (p.k === 'conf') p.vx *= 0.97; } else if (p.k === 'star') { p.vy += s * 3 * dt; p.rot += dt * 6; } else if (p.k === 'text') p.vy *= 0.94;
        }
      },
      draw(c, s0) {
        s0 = s0 || 32; const A = AR(); for (let i = 0; i < P.length; i++) {
          const p = P[i]; const f = p.life / p.max; c.globalAlpha = p.hold ? Math.min(1, f * 3) : Math.min(1, f * 2);
          const q = Math.max(1, Math.round(s0 / 16) * 1); const sn = (v) => Math.round(v / q) * q;   // 젤리 그림 한 칸 = 칸 크기/16
          if (p.k === 'drop') { const C = A.COLORS[p.ci] || A.COLORS[0]; const n = Math.max(2, Math.round(p.r * 2 / q)) * q; const x0 = sn(p.x - n / 2); const y0 = sn(p.y - n / 2); c.fillStyle = '#140c1c'; c.fillRect(x0 - q, y0 - q, n + 2 * q, n + 2 * q); c.fillStyle = C.main; c.fillRect(x0, y0, n, n); c.fillStyle = C.rim; c.fillRect(x0, y0, q, q); c.fillStyle = C.dark; c.fillRect(x0 + n - q, y0 + n - q, q, q); }
          else if (p.k === 'star') pxStar(c, sn(p.x), sn(p.y), q, f > 0.5 ? 2 : 1, '#ffffff');
          else if (p.k === 'ring') { const C = A.COLORS[p.ci] || A.COLORS[0]; const rr = p.r + p.grow * (1 - f); const w = f > 0.5 ? 2 : 1; const n = Math.max(10, Math.round(TAU * rr / (q * 1.6))); for (let k = 0; k < n; k++) { const an = k / n * TAU; const x = sn(p.x + Math.cos(an) * rr); const y = sn(p.y + Math.sin(an) * rr); c.fillStyle = k % 3 ? C.main : '#ffffff'; c.fillRect(x, y, q * w, q * w); } }
          else if (p.k === 'ray') { const C = A.COLORS[p.ci] || A.COLORS[0]; const r0 = p.len * (1 - f) * 0.5; const r1 = r0 + p.len * (0.35 + 0.65 * (1 - f)); for (let d = r0; d < r1; d += q) { const x = sn(p.x + Math.cos(p.ang) * d); const y = sn(p.y + Math.sin(p.ang) * d); c.fillStyle = (d - r0) < (r1 - r0) * 0.4 ? '#ffffff' : C.light; c.fillRect(x, y, q * (f > 0.4 ? 2 : 1), q * (f > 0.4 ? 2 : 1)); } }
          else if (p.k === 'conf') { const C = A.COLORS[p.ci] || A.COLORS[0]; const n = Math.max(1, Math.round(p.r * 2 / q)) * q; c.fillStyle = Math.floor((p.life * 12) % 2) ? C.main : C.light; c.fillRect(sn(p.x), sn(p.y), n, Math.floor((p.life * 10) % 2) ? n : q); }
          else if (p.k === 'bloom') { const C = A.COLORS[p.ci] || A.COLORS[0]; const rr = p.r * (1.2 - f * 0.5); c.globalAlpha = f * 0.75; for (let yy = -rr; yy <= rr; yy += q) { const hw = Math.sqrt(Math.max(0, rr * rr - yy * yy)); c.fillStyle = Math.abs(yy) < rr * 0.5 ? '#ffffff' : C.light; c.fillRect(sn(p.x - hw), sn(p.y + yy), sn(hw * 2), q); } }
          else if (p.k === 'dust') { const n = Math.max(1, Math.round(p.r * (1.4 - f * 0.4) * 2 / q)) * q; c.fillStyle = 'rgba(220,224,240,.75)'; c.fillRect(sn(p.x - n / 2), sn(p.y - n / 2), n, n); }
          else if (p.k === 'text') { c.font = `900 ${p.size}px "Fredoka", "Jua", sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = p.size * 0.26; c.strokeStyle = 'rgba(30,10,60,.95)'; c.strokeText(p.str, p.x, p.y); c.fillStyle = p.col; c.fillText(p.str, p.x, p.y); }
        }
        c.globalAlpha = 1;
      },
    };
  }

  // =========================================================
  // 연쇄 컷인: 판 위를 가로지르는 띠 + 캐릭터 얼굴 + 「N연쇄!」 (2 / 3 / 4 / 5 이상 단계)
  // =========================================================
  const TIER = [
    null, null,
    { band: ['#ffe35a', '#ffb03a'], text: '#ffffff', edge: '#a85a0a', rays: 8 },
    { band: ['#ffb03a', '#ff6a3a'], text: '#fff4b0', edge: '#8a2a0a', rays: 10 },
    { band: ['#ff6ab0', '#c03aff'], text: '#ffffff', edge: '#5a0a6a', rays: 12 },
    { band: ['#7a3aff', '#2a1a8a'], text: 'rainbow', edge: '#14082a', rays: 16 },
  ];
  // cut = { n, t, dur, key, side }, w·s: 판 너비·칸 크기. 판 기준 좌표로 그림
  function drawCut(c, cut, w, s, t) {
    const tier = TIER[Math.min(5, cut.n)]; if (!tier) return;
    const p = cut.t / cut.dur; const inT = 0.14; const outT = 0.16;
    const slide = p < inT ? 1 - p / inT : p > 1 - outT ? -(p - (1 - outT)) / outT : 0;
    const dir = cut.side ? 1 : -1; const ox = slide * w * 1.1 * dir;
    const h = s * 1.75; const y = cut.low ? s * 8.3 : s * 3.4;   // 판 높이 12칸 중 약 15%. 단어 문제 카드가 떠 있으면 아래쪽으로
    c.save(); c.beginPath(); c.rect(0, -s, w, s * 14); c.clip();   // 판 너비 밖으로 넘치지 않게
    c.translate(ox, 0);
    // 빛줄기
    if (cut.n >= 3) {
      c.save(); c.translate(s * 1.1, y + h / 2); c.rotate(t * 1.5); c.globalAlpha = 0.35;
      for (let i = 0; i < tier.rays; i++) { c.rotate(TAU / tier.rays); c.fillStyle = i % 2 ? '#ffffff' : tier.band[0]; c.beginPath(); c.moveTo(0, 0); c.lineTo(w * 0.9, -s * 0.25); c.lineTo(w * 0.9, s * 0.25); c.closePath(); c.fill(); }
      c.restore();
    }
    // 띠
    c.save(); c.beginPath(); c.moveTo(-s * 0.4, y + s * 0.15); c.lineTo(w + s * 0.4, y); c.lineTo(w + s * 0.4, y + h - s * 0.15); c.lineTo(-s * 0.4, y + h); c.closePath();
    const bg = c.createLinearGradient(0, y, 0, y + h); bg.addColorStop(0, tier.band[0]); bg.addColorStop(1, tier.band[1]); c.fillStyle = bg; c.fill();
    c.lineWidth = Math.max(2, s * 0.08); c.strokeStyle = '#ffffff'; c.stroke(); c.restore();
    // 얼굴
    AR().drawFace(c, s * 1.25, y + h / 2, h * 0.46, cut.key, 1, t);
    // 글자
    const scale = 1 + (p < inT ? 0 : Math.max(0, 0.25 - (p - inT) * 1.5)) + Math.min(0.3, (cut.n - 2) * 0.08);
    c.save(); c.translate(s * 2.25 + (w - s * 2.4) / 2, y + h * 0.62); c.scale(scale, scale);
    const str = cut.text || `${cut.n}연쇄!`; const fs = Math.min(s * 1.0, (w - s * 2.4) / Math.max(3.2, str.length * 0.95) / Math.max(1, scale)); c.font = `900 ${fs}px "Jua", "Fredoka", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = fs * 0.24; c.strokeStyle = tier.edge; c.strokeText(str, 0, 0);
    if (tier.text === 'rainbow') { const rg = c.createLinearGradient(-fs * 1.6, 0, fs * 1.6, 0); ['#ff5a6a', '#ffcf3a', '#5ae07a', '#5ab0ff', '#c07aff'].forEach((col, i) => rg.addColorStop(((i / 4) + t * 0.6) % 1, col)); c.fillStyle = rg; } else c.fillStyle = tier.text;
    c.fillText(str, 0, 0); c.restore();
    c.restore();
    // 5연쇄 이상: 판 전체가 번쩍
    if (cut.n >= 5 && cut.t < 0.15) { c.globalAlpha = (0.15 - cut.t) / 0.15 * 0.55; c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, s * 12); c.globalAlpha = 1; }
  }

  window.TWJellyFx = { THEMES, makeBg, makeParts, drawCut, star4 };
})();
