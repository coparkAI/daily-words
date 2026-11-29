/* 쌍둥이의 하루 영단어 — G-11 단어 스타파이터 그림 자료 (요구사항 18장, 2026-11-29)
   세로 탄막 슈팅의 전투기 4종·적·보스 6종·우주 배경 6구역·빛나는 총알을 모두 코드로 그린다(자작 그림).
   좌표는 360×600 전장. sky.js(엔진)가 window.TWSkyArt 로 쓴다. */
(() => {
  'use strict';
  const SW = 360; const SH = 600; const TAU = Math.PI * 2;
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const circle = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  function glow(c, x, y, r, col, a) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore(); }
  function poly(c, pts, col) { c.fillStyle = col; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); }
  function lin(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }

  // ---------- 구역 6개 ----------
  const ZONES = [
    { name: '별빛 성운', en: 'NEBULA', song: 'sk1', sky: ['#0a0820', '#1a1040'], neb: ['#6a3ad8', '#1aa8b8', '#d84ab0'], planet: { k: 'ring', col: ['#c89a6a', '#7a5a3a'], x: 270, y: 150, r: 46 }, boss: { name: '성운 수호선', hull: '#7a6ad8', acc: '#5ad8ff' } },
    { name: '소행성 띠', en: 'ASTEROID BELT', song: 'sk2', sky: ['#0c0a14', '#2a1e1a'], neb: ['#8a5a3a', '#3a5a8a', '#6a4a2a'], planet: { k: 'sun', col: ['#ffe8a0', '#ff9a3c'], x: 70, y: 110, r: 26 }, boss: { name: '거대 채굴선', hull: '#b0884a', acc: '#ffd23a' } },
    { name: '얼음 행성', en: 'ICE WORLD', song: 'sk3', sky: ['#06102a', '#0e2a5a'], neb: ['#2a8ad8', '#8ae0ff', '#4a6ad8'], planet: { k: 'ice', col: ['#cfefff', '#6aa8e0'], x: 290, y: 190, r: 64 }, boss: { name: '얼음 요새', hull: '#8ac8f0', acc: '#e0fbff' } },
    { name: '용암 행성', en: 'LAVA WORLD', song: 'sk4', sky: ['#14040a', '#3a0a10'], neb: ['#d83a1a', '#ff8a2a', '#8a1a3a'], planet: { k: 'lava', col: ['#ff7a2a', '#5a1010'], x: 80, y: 170, r: 58 }, boss: { name: '용암 전함', hull: '#c0402a', acc: '#ffb03a' } },
    { name: '블랙홀', en: 'BLACK HOLE', song: 'sk5', sky: ['#020208', '#0a0418'], neb: ['#5a2a9a', '#2a1a5a', '#9a3ab0'], planet: { k: 'hole', col: ['#ffb05a', '#b04aff'], x: 200, y: 200, r: 40 }, boss: { name: '블랙홀 감시자', hull: '#4a2a7a', acc: '#d06aff' } },
    { name: '은하 중심', en: 'GALACTIC CORE', song: 'sk6', sky: ['#1a0a20', '#3a1a2a'], neb: ['#ffb05a', '#ff6aa8', '#ffe08a'], planet: { k: 'core', col: ['#fff6d0', '#ff9a6a'], x: 180, y: 120, r: 50 }, boss: { name: '은하 핵 제왕', hull: '#d8a84a', acc: '#ff5ad8' } },
  ];

  // ---------- 전투기 4종 (자작) ----------
  const PLANES = {
    meteor: { name: '유성', desc: '속도·튼튼함·공격이 고른 기본 기체', speed: 200, hit: 3, dmg: 1, lives: 3, body: ['#f2f5fb', '#8a96b0'], wing: '#c8d0e0', acc: '#3ad8c0', nose: '#ff5a5a' },
    thunder: { name: '번개', desc: '가장 빨라요. 대신 판정이 조금 커요', speed: 260, hit: 3.6, dmg: 0.9, lives: 3, body: ['#fff2b0', '#e0a030'], wing: '#ffd25a', acc: '#ffffff', nose: '#3a3a5a' },
    bulwark: { name: '방패', desc: '튼튼해요: 생명 +1, 방패를 들고 출발. 조금 느려요', speed: 170, hit: 3.4, dmg: 1, lives: 4, shield: true, body: ['#d8e0c8', '#6a7a5a'], wing: '#9aa888', acc: '#ffcf4a', nose: '#5a6a4a' },
    blaze: { name: '불꽃', desc: '공격이 가장 세요. 대신 생명이 하나 적어요', speed: 200, hit: 3, dmg: 1.45, lives: 2, body: ['#ffd0d8', '#c02a5a'], wing: '#e05a8a', acc: '#ffb03a', nose: '#ffe35a' },
  };
  // 위를 보고 있는 전투기 (x, y = 가운데). bank: 좌우 기울기(-1~1)
  function drawPlane(c, type, x, y, t, bank, scale) {
    const P = PLANES[type]; const s = scale || 1; const b = bank || 0;
    c.save(); c.translate(x, y); c.scale(s * (1 - Math.abs(b) * 0.15), s);
    // 엔진 불꽃
    const fl = 8 + Math.sin(t * 40) * 2.5;
    const flame = (fx) => { const g = c.createLinearGradient(0, 12, 0, 12 + fl + 6); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.3, 'rgba(120,200,255,.9)'); g.addColorStop(1, 'rgba(60,90,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(fx - 3, 12); c.lineTo(fx, 12 + fl + 6); c.lineTo(fx + 3, 12); c.fill(); };
    if (type === 'bulwark') { flame(-5); flame(5); } else flame(0);
    // 날개
    const ws = type === 'thunder' ? 1.1 : type === 'bulwark' ? 1.25 : type === 'blaze' ? 1.05 : 1;
    const wingL = type === 'blaze' ? [[-3, -4], [-17 * ws, 8], [-15 * ws, 11], [-3, 7]] : type === 'thunder' ? [[-3, -2], [-18 * ws, 9], [-16 * ws, 12], [-3, 6]] : [[-3, -1], [-16 * ws, 6], [-16 * ws, 10], [-3, 7]];
    const wingR = wingL.map(([px, py]) => [-px, py]);
    poly(c, wingL, lin(c, -16, 0, 0, 0, [[0, P.wing], [1, '#ffffff']])); poly(c, wingR, lin(c, 16, 0, 0, 0, [[0, P.wing], [1, '#ffffff']]));
    // 날개 끝 색 띠
    c.fillStyle = P.acc; c.fillRect(-16 * ws, 6, 3, 4); c.fillRect(16 * ws - 3, 6, 3, 4);
    // 꼬리 날개
    poly(c, [[-3, 8], [-8, 15], [-3, 13]], P.wing); poly(c, [[3, 8], [8, 15], [3, 13]], P.wing);
    // 몸통
    c.fillStyle = lin(c, -5, 0, 5, 0, [[0, P.body[1]], [0.45, P.body[0]], [1, P.body[1]]]);
    c.beginPath(); c.moveTo(0, -19); c.quadraticCurveTo(5, -9, 4.5, 4); c.lineTo(4, 13); c.lineTo(-4, 13); c.lineTo(-4.5, 4); c.quadraticCurveTo(-5, -9, 0, -19); c.fill();
    if (type === 'bulwark') { c.fillStyle = P.body[1]; c.fillRect(-8, 2, 4, 11); c.fillRect(4, 2, 4, 11); }
    if (type === 'thunder') { poly(c, [[1, -8], [-2, -1], [1, -1], [-1, 6], [3, -3], [0, -3]], '#ff8a1a'); }
    // 코
    c.fillStyle = P.nose; c.beginPath(); c.moveTo(0, -19); c.quadraticCurveTo(2.6, -15, 2.4, -13); c.lineTo(-2.4, -13); c.quadraticCurveTo(-2.6, -15, 0, -19); c.fill();
    // 조종석
    const cg = c.createLinearGradient(0, -11, 0, -3); cg.addColorStop(0, '#bff4ff'); cg.addColorStop(1, '#2a5a9a');
    c.fillStyle = cg; c.beginPath(); c.ellipse(0, -7, 2.4, 4.6, 0, 0, TAU); c.fill(); circle(c, -0.8, -8.5, 0.9, 'rgba(255,255,255,.9)');
    c.restore();
  }
  function planeIcon(type) { const cv = document.createElement('canvas'); cv.width = 96; cv.height = 96; const c = cv.getContext('2d'); drawPlane(c, type, 48, 50, 0.3, 0, 2.2); return cv.toDataURL(); }

  // ---------- 총알 스프라이트 (미리 그려 두고 빠르게 찍기) ----------
  const BUL = {};
  function bulletSprite(col, r) {
    const k = `${col}|${r}`; if (BUL[k]) return BUL[k];
    const size = Math.ceil(r * 4); const cv = document.createElement('canvas'); cv.width = size * 2; cv.height = size * 2; const c = cv.getContext('2d');
    const g = c.createRadialGradient(size, size, 0, size, size, size); g.addColorStop(0, col); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = 0.55; c.fillStyle = g; c.beginPath(); c.arc(size, size, size, 0, TAU); c.fill(); c.globalAlpha = 1;
    circle(c, size, size, r, col); circle(c, size, size, r * 0.6, '#ffffff');
    BUL[k] = { cv, size }; return BUL[k];
  }
  function drawBullet(c, b) { const sp = bulletSprite(b.col, b.r); c.drawImage(sp.cv, b.x - sp.size, b.y - sp.size); }
  function drawShot(c, s) {   // 내 총알
    c.fillStyle = s.col || '#9af0ff'; c.globalAlpha = 0.9; c.fillRect(s.x - 1.5, s.y - 7, 3, 12); c.globalAlpha = 1;
    c.fillStyle = '#ffffff'; c.fillRect(s.x - 0.7, s.y - 6, 1.4, 9);
  }

  // ---------- 적 ----------
  const FOES = {
    drone: { r: 11, hp: 3, score: 100 }, gunship: { r: 18, hp: 16, score: 400 }, rock: { r: 14, hp: 7, score: 150 }, pebble: { r: 8, hp: 2, score: 60 },
    mine: { r: 12, hp: 9, score: 250 }, dart: { r: 9, hp: 2, score: 120 },
  };
  function drawFoe(c, f, t, z) {
    const x = f.x; const y = f.y; const hit = f.flash > 0;
    c.save(); c.translate(x, y);
    const H = (col) => (hit ? '#ffffff' : col);
    switch (f.k) {
      case 'drone': {
        poly(c, [[0, 12], [-12, -4], [-6, -8], [6, -8], [12, -4]], H('#c0304a')); poly(c, [[0, 8], [-6, -4], [6, -4]], H('#ff6a7a'));
        circle(c, 0, -1, 3, '#ffe35a'); glow(c, 0, -1, 7, '#ff5a3a', 0.5); break;
      }
      case 'gunship': {
        c.fillStyle = H('#5a3aa8'); c.beginPath(); c.ellipse(0, 0, 18, 12, 0, 0, TAU); c.fill();
        c.fillStyle = H('#8a6ad8'); c.beginPath(); c.ellipse(0, -3, 12, 6, 0, 0, TAU); c.fill();
        poly(c, [[-18, 2], [-26, 10], [-14, 8]], H('#3a2a7a')); poly(c, [[18, 2], [26, 10], [14, 8]], H('#3a2a7a'));
        circle(c, 0, 4, 4, '#ff5ad8'); glow(c, 0, 4, 10, '#ff5ad8', 0.5); break;
      }
      case 'rock': case 'pebble': {
        c.rotate(f.rot || 0); const r = FOES[f.k].r; c.fillStyle = H('#6a5a4e'); c.beginPath();
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const rr = r * (0.8 + ((i * 37) % 5) * 0.06); i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill();
        circle(c, -r * 0.3, -r * 0.2, r * 0.25, H('#4a3e34')); circle(c, r * 0.35, r * 0.3, r * 0.18, H('#4a3e34')); circle(c, -r * 0.2, -r * 0.45, r * 0.15, H('#8a7a6a')); break;
      }
      case 'mine': {
        c.rotate(t * 2); for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); poly(c, [[-2, -10], [0, -15], [2, -10]], H('#8a8aa0')); }
        circle(c, 0, 0, 10, H('#3a3a4e')); circle(c, 0, 0, 5, z === 2 ? '#8af0ff' : '#ff3a5a'); glow(c, 0, 0, 12, z === 2 ? '#8af0ff' : '#ff3a5a', 0.5); break;
      }
      case 'dart': { c.rotate(f.ang || 0); poly(c, [[12, 0], [-8, -7], [-4, 0], [-8, 7]], H('#ffb03a')); glow(c, -6, 0, 8, '#ff8a2a', 0.6); break; }
      default: circle(c, 0, 0, 8, '#f0f');
    }
    c.restore();
  }

  // ---------- 보스 6종 (아래를 봄) ----------
  function drawBoss(c, b, t, zi) {
    const Z = ZONES[zi].boss; const ph = b.ph; const hit = b.flash > 0; const H = (col) => (hit ? '#ffffff' : col);
    const hull = H(ph ? '#c03a4a' : Z.hull); const acc = ph ? '#ff6a6a' : Z.acc; const x = b.x; const y = b.y;
    c.save(); c.translate(x, y);
    glow(c, 0, 0, 90, acc, 0.12 + Math.sin(t * 3) * 0.04);
    // 날개
    const span = [70, 78, 74, 82, 70, 88][zi];
    poly(c, [[-14, -16], [-span, -4], [-span + 8, 14], [-18, 10]], H(shade(Z.hull, -30))); poly(c, [[14, -16], [span, -4], [span - 8, 14], [18, 10]], H(shade(Z.hull, -30)));
    poly(c, [[-span, -4], [-span - 6, 4], [-span + 8, 14]], acc); poly(c, [[span, -4], [span + 6, 4], [span - 8, 14]], acc);
    // 몸체
    c.fillStyle = lin(c, -28, 0, 28, 0, [[0, shade(Z.hull, -40)], [0.5, hull], [1, shade(Z.hull, -40)]]);
    c.beginPath(); c.moveTo(0, 46); c.quadraticCurveTo(30, 20, 28, -20); c.quadraticCurveTo(20, -38, 0, -40); c.quadraticCurveTo(-20, -38, -28, -20); c.quadraticCurveTo(-30, 20, 0, 46); c.fill();
    // 구역별 장식
    if (zi === 0) { c.strokeStyle = acc; c.lineWidth = 2; c.beginPath(); c.ellipse(0, -6, 34, 10, 0, 0, TAU); c.stroke(); }
    if (zi === 1) { for (let i = -1; i <= 1; i++) { c.fillStyle = '#5a4a3a'; c.fillRect(i * 16 - 4, 26, 8, 14); circle(c, i * 16, 40, 5, '#8a7a6a'); } }
    if (zi === 2) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 0.5; poly(c, [[Math.cos(a) * 30, Math.sin(a) * 18 - 4], [Math.cos(a) * 44, Math.sin(a) * 26 - 4], [Math.cos(a + 0.15) * 30, Math.sin(a + 0.15) * 18 - 4]], '#e0fbff'); } }
    if (zi === 3) { for (let i = -2; i <= 2; i++) poly(c, [[i * 12 - 4, -34], [i * 12, -52 - Math.abs(i) * -4], [i * 12 + 4, -34]], H('#5a1a10')); }
    if (zi === 4) { c.save(); c.rotate(t * 1.5); c.strokeStyle = acc; c.lineWidth = 3; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, 26 + i * 8, i, i + 2.2); c.stroke(); } c.restore(); }
    if (zi === 5) { poly(c, [[-20, -38], [-14, -56], [-6, -42], [0, -60], [6, -42], [14, -56], [20, -38]], '#ffd23a'); circle(c, 0, -46, 4, '#ff5ad8'); }
    // 포신
    const guns = [3, 3, 4, 5, 3, 5][zi];
    for (let i = 0; i < guns; i++) { const gx = (i - (guns - 1) / 2) * 13; c.fillStyle = '#2a2a3a'; c.fillRect(gx - 3, 28, 6, 12 + (b.act > 0 ? 3 : 0)); circle(c, gx, 41, 3, acc); }
    // 눈(코어)
    const pulse = 9 + Math.sin(t * 6) * 1.5;
    circle(c, 0, 4, pulse + 4, '#1a1428'); circle(c, 0, 4, pulse, acc); circle(c, 0, 4, pulse * 0.45, '#ffffff'); glow(c, 0, 4, 30, acc, 0.6);
    c.restore();
  }
  function shade(hex, amt) { const n = parseInt(hex.slice(1), 16); const r = Math.max(0, Math.min(255, (n >> 16) + amt)); const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt)); const bl = Math.max(0, Math.min(255, (n & 255) + amt)); return `rgb(${r},${g},${bl})`; }

  // ---------- 단어 별·아이템 ----------
  function drawWordStar(c, s, t) {
    const x = s.x; const y = s.y; const r = 13 + Math.sin(t * 5 + s.seed) * 1.2;
    glow(c, x, y, 26, '#ffe35a', 0.45);
    c.save(); c.translate(x, y); c.rotate(Math.sin(t * 2 + s.seed) * 0.2);
    c.fillStyle = lin(c, 0, -r, 0, r, [[0, '#fff6b0'], [1, '#ffb52a']]); c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? r * 0.45 : r; i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    c.closePath(); c.fill(); c.strokeStyle = '#8a5a00'; c.lineWidth = 1.2; c.stroke(); c.restore();
    c.font = '800 13px "Poppins", "Noto Sans KR", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = c.measureText(s.word).width + 12; const ly = y + 22;
    c.fillStyle = 'rgba(20,12,40,.85)'; c.beginPath(); const rx = x - w / 2; c.moveTo(rx + 8, ly - 9); c.arcTo(rx + w, ly - 9, rx + w, ly + 9, 8); c.arcTo(rx + w, ly + 9, rx, ly + 9, 8); c.arcTo(rx, ly + 9, rx, ly - 9, 8); c.arcTo(rx, ly - 9, rx + w, ly - 9, 8); c.fill();
    c.strokeStyle = '#ffe35a'; c.lineWidth = 1.2; c.stroke(); c.fillStyle = '#ffffff'; c.fillText(s.word, x, ly + 0.5);
  }
  const ITEM = { shield: '#6ff7ff', magnet: '#ff6a7a', double: '#ffe35a', life: '#ff7ac0' };
  function drawItem(c, it, t) {
    const x = it.x; const y = it.y; const col = ITEM[it.k];
    glow(c, x, y, 18, col, 0.5 + Math.sin(t * 6) * 0.15); circle(c, x, y, 10, 'rgba(20,12,40,.85)'); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 10, 0, TAU); c.stroke();
    c.fillStyle = col; c.strokeStyle = col;
    if (it.k === 'shield') { c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 5, y - 4); c.lineTo(x + 4, y + 2); c.lineTo(x, y + 6); c.lineTo(x - 4, y + 2); c.lineTo(x - 5, y - 4); c.closePath(); c.fill(); }
    else if (it.k === 'magnet') { c.lineWidth = 3; c.beginPath(); c.arc(x, y - 1, 4, Math.PI, 0, true); c.stroke(); c.fillStyle = '#ffffff'; c.fillRect(x - 5.5, y + 2, 3, 3); c.fillRect(x + 2.5, y + 2, 3, 3); }
    else if (it.k === 'double') { c.font = '900 10px "Fredoka", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('x2', x, y + 0.5); }
    else { c.beginPath(); c.moveTo(x, y + 5); c.bezierCurveTo(x - 8, y - 1, x - 4, y - 8, x, y - 3); c.bezierCurveTo(x + 4, y - 8, x + 8, y - 1, x, y + 5); c.fill(); }
  }

  // ---------- 배경 ----------
  function makeBg(zi) {
    const Z = ZONES[zi]; const r = rng(101 + zi * 31);
    const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH * 2; const c = cv.getContext('2d');
    c.fillStyle = lin(c, 0, 0, 0, SH * 2, [[0, Z.sky[0]], [0.5, Z.sky[1]], [1, Z.sky[0]]]); c.fillRect(0, 0, SW, SH * 2);
    // 성운 (위아래가 이어지게 두 번)
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) { const x = r() * SW; const y = r() * SH; const rr = 60 + r() * 120; const col = Z.neb[i % 3]; [0, SH].forEach((oy) => { const g = c.createRadialGradient(x, y + oy, 0, x, y + oy, rr); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.16; c.fillStyle = g; c.beginPath(); c.arc(x, y + oy, rr, 0, TAU); c.fill(); }); }
    c.globalAlpha = 1;
    for (let i = 0; i < 160; i++) { const x = r() * SW; const y = r() * SH; const s = r(); [0, SH].forEach((oy) => { c.fillStyle = s > 0.9 ? '#ffe9c0' : '#ffffff'; c.globalAlpha = 0.3 + s * 0.6; c.fillRect(x, y + oy, s > 0.85 ? 2 : 1, s > 0.85 ? 2 : 1); }); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    return cv;
  }
  function drawPlanet(c, zi, t, scroll) {
    const p = ZONES[zi].planet; const x = p.x; const y = p.y + (scroll * 0.05) % 40; const R = p.r;
    c.save();
    if (p.k === 'hole') {
      c.translate(x, y); c.rotate(t * 0.4);
      for (let i = 0; i < 4; i++) { c.strokeStyle = i % 2 ? p.col[1] : p.col[0]; c.globalAlpha = 0.5 - i * 0.08; c.lineWidth = 8 - i; c.beginPath(); c.ellipse(0, 0, R * (1.6 + i * 0.35), R * (0.45 + i * 0.1), 0.3, 0, TAU); c.stroke(); }
      c.globalAlpha = 1; circle(c, 0, 0, R * 0.75, '#000000'); c.strokeStyle = '#ffd9a0'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R * 0.78, 0, TAU); c.stroke(); c.restore(); return;
    }
    if (p.k === 'core') { for (let i = 4; i > 0; i--) glow(c, x, y, R * i * 0.9, i % 2 ? p.col[0] : p.col[1], 0.25); circle(c, x, y, R * 0.45, '#fffbe8'); c.restore(); return; }
    if (p.k === 'sun') { glow(c, x, y, R * 3, p.col[1], 0.4); circle(c, x, y, R, p.col[0]); c.restore(); return; }
    const g = c.createRadialGradient(x - R * 0.35, y - R * 0.35, R * 0.1, x, y, R); g.addColorStop(0, p.col[0]); g.addColorStop(1, p.col[1]);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.arc(x, y, R, 0, TAU); c.clip();
    if (p.k === 'ring') { c.globalAlpha = 0.35; for (let i = -3; i <= 3; i++) { c.fillStyle = i % 2 ? '#e8c8a0' : '#6a4a2a'; c.fillRect(x - R, y + i * 9 - 3, R * 2, 4); } }
    if (p.k === 'ice') { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(x - R + i * 20, y - R); c.lineTo(x - R + i * 24 + 10, y + R); c.stroke(); } }
    if (p.k === 'lava') { c.strokeStyle = '#ffd23a'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { c.globalAlpha = 0.5 + Math.sin(t * 2 + i) * 0.3; c.beginPath(); c.moveTo(x - R, y - 20 + i * 12); c.quadraticCurveTo(x, y - 30 + i * 14, x + R, y - 10 + i * 10); c.stroke(); } }
    c.restore();
    const sh = c.createRadialGradient(x + R * 0.5, y + R * 0.5, R * 0.2, x, y, R * 1.05); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); c.fillStyle = sh; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
    if (p.k === 'ring') { c.strokeStyle = 'rgba(230,200,160,.75)'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, R * 1.7, R * 0.35, -0.25, 0, TAU); c.stroke(); }
    c.restore();
  }

  window.TWSkyArt = { SW, SH, ZONES, PLANES, FOES, drawPlane, planeIcon, drawBullet, drawShot, drawFoe, drawBoss, drawWordStar, drawItem, makeBg, drawPlanet, glow, circle };
})();
