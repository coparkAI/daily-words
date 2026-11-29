/* 쌍둥이의 하루 영단어 — G-12 젤리 단어팡 그림 자료 (요구사항 19장 · 고도화 1단계 2026-11-29)
   말랑 젤리 5색·방해 젤리·캐릭터 8명(형·동생 + 컴퓨터 상대 6명) 표정을 모두 코드로 그린다(자작).
   젤리 몸통은 크기·색별로 한 번만 그려 두고(스프라이트) 매 프레임에는 옮겨 붙이기만 한다 → 옛 아이패드에서도 가볍게.
   jelly.js(엔진)가 window.TWJellyArt 로 쓴다. */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const COLORS = [
    { main: '#ff4a5a', light: '#ffb0b8', dark: '#c01a34', deep: '#7a0a20', rim: '#ffd0d6' },
    { main: '#3a8aff', light: '#a8d0ff', dark: '#1a4ac0', deep: '#0a2a7a', rim: '#c8e4ff' },
    { main: '#3ad06a', light: '#b0f4c0', dark: '#1a8a3a', deep: '#0a5020', rim: '#d0ffd8' },
    { main: '#ffcf3a', light: '#fff0a8', dark: '#c8901a', deep: '#7a5008', rim: '#fff8d0' },
    { main: '#b05aff', light: '#e0b8ff', dark: '#6a2ac0', deep: '#3a0a7a', rim: '#f0d8ff' },
  ];
  const circle = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  function glow(c, x, y, r, col, a) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore(); }
  const DPR = () => Math.min(2, window.devicePixelRatio || 1);

  // ---------- 몸통 스프라이트 (색 · 크기 · 번쩍) ----------
  const cache = {};
  function bodySprite(ci, s, flash) {
    const S = Math.max(8, Math.round(s)); const k = `${ci}|${S}|${flash ? 1 : 0}`; if (cache[k]) return cache[k];
    const d = DPR(); const W = Math.ceil(S * 1.4); const cv = document.createElement('canvas'); cv.width = Math.ceil(W * d); cv.height = Math.ceil(W * d);
    const c = cv.getContext('2d'); c.scale(d, d); c.translate(W / 2, W / 2);
    const C = flash ? { main: '#ffffff', light: '#ffffff', dark: '#f0f0ff', deep: '#c8c8e8', rim: '#ffffff' } : COLORS[ci]; const r = S * 0.46;
    // 바닥 그림자(닿는 곳 어둡게)
    const sh = c.createRadialGradient(0, r * 0.92, r * 0.1, 0, r * 0.92, r * 0.95); sh.addColorStop(0, 'rgba(10,4,30,.38)'); sh.addColorStop(1, 'rgba(10,4,30,0)');
    c.fillStyle = sh; c.beginPath(); c.ellipse(0, r * 0.92, r * 0.95, r * 0.28, 0, 0, TAU); c.fill();
    // 몸통: 위가 밝고 아래가 짙은 젤리
    const g = c.createRadialGradient(-r * 0.32, -r * 0.42, r * 0.08, 0, r * 0.1, r * 1.12);
    g.addColorStop(0, C.light); g.addColorStop(0.5, C.main); g.addColorStop(0.88, C.dark); g.addColorStop(1, C.deep);
    c.fillStyle = g; c.beginPath(); c.ellipse(0, r * 0.04, r, r * 0.96, 0, 0, TAU); c.fill();
    // 테두리(색 구분을 또렷하게)
    c.lineWidth = Math.max(1, S * 0.045); c.strokeStyle = flash ? 'rgba(200,200,240,.8)' : C.deep; c.globalAlpha = 0.55; c.stroke(); c.globalAlpha = 1;
    // 아래 테두리 빛(림라이트): 젤리 속으로 빛이 비치는 느낌
    c.save(); c.beginPath(); c.ellipse(0, r * 0.04, r, r * 0.96, 0, 0, TAU); c.clip();
    c.strokeStyle = C.rim; c.globalAlpha = 0.8; c.lineWidth = r * 0.2; c.beginPath(); c.ellipse(0, r * 0.1, r * 0.9, r * 0.86, 0, Math.PI * 0.18, Math.PI * 0.82); c.stroke();
    // 속이 비치는 밝은 띠
    const ig = c.createLinearGradient(0, -r, 0, r); ig.addColorStop(0, 'rgba(255,255,255,0)'); ig.addColorStop(0.62, 'rgba(255,255,255,0)'); ig.addColorStop(0.8, 'rgba(255,255,255,.18)'); ig.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalAlpha = 1; c.fillStyle = ig; c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();
    // 윗면 반짝임(큰 광택 + 작은 별빛)
    const hg = c.createLinearGradient(0, -r * 0.8, 0, -r * 0.2); hg.addColorStop(0, 'rgba(255,255,255,1)'); hg.addColorStop(1, 'rgba(255,255,255,.15)');
    c.fillStyle = hg; c.beginPath(); c.ellipse(-r * 0.2, -r * 0.48, r * 0.6, r * 0.3, -0.28, 0, TAU); c.fill();
    circle(c, r * 0.48, -r * 0.42, r * 0.09, 'rgba(255,255,255,.9)');
    circle(c, r * 0.36, -r * 0.6, r * 0.05, 'rgba(255,255,255,.75)');
    const out = { cv, W }; cache[k] = out; return out;
  }
  // 무지개 젤리: 여러 색이 비스듬히 흐르는 몸통
  function rainbowSprite(s) {
    const S = Math.max(8, Math.round(s)); const k = `r|${S}`; if (cache[k]) return cache[k];
    const d = DPR(); const W = Math.ceil(S * 1.4); const cv = document.createElement('canvas'); cv.width = Math.ceil(W * d); cv.height = Math.ceil(W * d);
    const c = cv.getContext('2d'); c.scale(d, d); c.translate(W / 2, W / 2); const r = S * 0.46;
    const sh = c.createRadialGradient(0, r * 0.92, r * 0.1, 0, r * 0.92, r * 0.95); sh.addColorStop(0, 'rgba(10,4,30,.38)'); sh.addColorStop(1, 'rgba(10,4,30,0)'); c.fillStyle = sh; c.beginPath(); c.ellipse(0, r * 0.92, r * 0.95, r * 0.28, 0, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.ellipse(0, r * 0.04, r, r * 0.96, 0, 0, TAU); c.clip();
    ['#ff4a5a', '#ff9a2a', '#ffe03a', '#3ad06a', '#3a8aff', '#b05aff'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * 1.2, -Math.PI / 2 + i * TAU / 6, -Math.PI / 2 + (i + 1) * TAU / 6); c.closePath(); c.fill(); });
    const sd = c.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, r * 0.1, r * 1.1); sd.addColorStop(0, 'rgba(255,255,255,.3)'); sd.addColorStop(0.6, 'rgba(255,255,255,0)'); sd.addColorStop(1, 'rgba(40,10,80,.3)'); c.fillStyle = sd; c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();
    c.lineWidth = Math.max(3, S * 0.11); c.strokeStyle = '#2a1050'; c.beginPath(); c.ellipse(0, r * 0.04, r, r * 0.96, 0, 0, TAU); c.stroke();
    c.lineWidth = Math.max(2, S * 0.06); c.strokeStyle = '#ffffff'; c.stroke();
    const hg = c.createLinearGradient(0, -r * 0.8, 0, -r * 0.2); hg.addColorStop(0, 'rgba(255,255,255,1)'); hg.addColorStop(1, 'rgba(255,255,255,.15)'); c.fillStyle = hg; c.beginPath(); c.ellipse(-r * 0.2, -r * 0.48, r * 0.6, r * 0.3, -0.28, 0, TAU); c.fill();
    const out = { cv, W }; cache[k] = out; return out;
  }
  function garbageSprite(s) {
    const S = Math.max(8, Math.round(s)); const k = `g|${S}`; if (cache[k]) return cache[k];
    const d = DPR(); const W = Math.ceil(S * 1.4); const cv = document.createElement('canvas'); cv.width = Math.ceil(W * d); cv.height = Math.ceil(W * d);
    const c = cv.getContext('2d'); c.scale(d, d); c.translate(W / 2, W / 2); const r = S * 0.45;
    const sh = c.createRadialGradient(0, r * 0.9, r * 0.1, 0, r * 0.9, r * 0.9); sh.addColorStop(0, 'rgba(10,4,30,.3)'); sh.addColorStop(1, 'rgba(10,4,30,0)'); c.fillStyle = sh; c.beginPath(); c.ellipse(0, r * 0.9, r * 0.9, r * 0.25, 0, 0, TAU); c.fill();
    const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, r * 0.1, r * 1.05); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#d4d8e6'); g.addColorStop(1, '#8a90a8');
    c.fillStyle = g; c.globalAlpha = 0.94; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(80,86,112,.65)'; c.lineWidth = Math.max(1, S * 0.045); c.stroke();
    // 졸린 눈(감은 반달) + 작은 입
    c.strokeStyle = '#5a6078'; c.lineWidth = Math.max(1, S * 0.055); c.lineCap = 'round';
    [-1, 1].forEach((dd) => { c.beginPath(); c.arc(dd * r * 0.32, -r * 0.08, r * 0.15, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); });
    circle(c, 0, r * 0.32, r * 0.07, '#6a7090');
    c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.ellipse(-r * 0.3, -r * 0.52, r * 0.3, r * 0.13, -0.3, 0, TAU); c.fill();
    const out = { cv, W }; cache[k] = out; return out;
  }

  // 젤리 하나 (x, y = 칸 가운데, s = 칸 크기)
  // opt: squash(+ 납작 / − 길쭉), tilt(라디안), pop(0~1 부풀며 사라짐), flash, mood('normal'|'pop'|'scared'|'sleep'), look(-1~1), blink(true), wob(0~1 숨쉬기)
  const AR_glow = (...a) => glow(...a);
  function starAt(c, x, y, r, col, rot) { c.save(); c.translate(x, y); c.rotate(rot || 0); c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const rr = i % 2 ? r * 0.35 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.restore(); }
  function drawJelly(c, x, y, s, ci, opt) {
    const o = opt || {}; const sq = o.squash || 0; const r = s * 0.46;
    c.save(); c.translate(x, y + Math.max(0, sq) * r * 0.35);
    if (o.tilt) c.rotate(o.tilt);
    const wob = o.wob ? Math.sin(o.wob) * 0.025 : 0;
    let sx = 1 + sq * 0.22 + wob; let sy = 1 - sq * 0.24 - wob;
    if (o.pop) { const k = o.pop; sx *= 1 + k * 0.4; sy *= 1 + k * 0.4; c.globalAlpha *= 1 - k * 0.85; }
    c.scale(sx, sy);
    if (o.sp === 'bomb') {   // 검은 폭탄 껍질 + 색 테두리 (안의 젤리 색으로 짝 맞춤)
      const bg = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05); bg.addColorStop(0, '#6a6080'); bg.addColorStop(0.5, '#2a2238'); bg.addColorStop(1, '#0e0a16');
      c.fillStyle = bg; c.beginPath(); c.arc(0, 0, r * 1.02, 0, TAU); c.fill(); c.lineWidth = Math.max(2.5, s * 0.1); c.strokeStyle = COLORS[ci].main; c.stroke();
      c.save(); c.scale(0.74, 0.74);
    }
    const sp = o.sp === 'rainbow' ? rainbowSprite(s) : bodySprite(ci, s, o.flash); c.drawImage(sp.cv, -sp.W / 2, -sp.W / 2, sp.W, sp.W);
    if (o.sp === 'bomb') c.restore();
    if (o.sp === 'rainbow') { const tt = o.t || 0; for (let i = 0; i < 3; i++) { const a = tt * 2 + i * 2.1; starAt(c, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.75, r * 0.16, '#ffffff', tt * 3 + i); } }
    if (o.sp === 'bomb') {   // 폭탄 젤리: 위에 심지 + 반짝이는 불꽃 + 노란 띠
      const tt = o.t || 0; c.lineCap = 'round';
      c.fillStyle = '#1a1424'; c.beginPath(); c.ellipse(0, -r * 0.82, r * 0.42, r * 0.24, 0, 0, TAU); c.fill(); c.fillRect(-r * 0.2, -r * 1.05, r * 0.4, r * 0.25);
      c.strokeStyle = '#6a4a2a'; c.lineWidth = Math.max(2, s * 0.08); c.beginPath(); c.moveTo(0, -r * 1.02); c.quadraticCurveTo(r * 0.35, -r * 1.4, r * 0.55, -r * 1.25); c.stroke();
      const sp = r * (0.36 + Math.abs(Math.sin(tt * 14)) * 0.16); AR_glow(c, r * 0.58, -r * 1.27, sp * 2, 'rgba(255,170,40,.95)', 0.9); starAt(c, r * 0.58, -r * 1.27, sp, '#ffb030', tt * 6); starAt(c, r * 0.58, -r * 1.27, sp * 0.5, '#fff8c0', -tt * 4);
    }
    // 얼굴
    if (o.sp === 'bomb') { c.save(); c.scale(0.74, 0.74); }
    const ey = -r * 0.04; const ex = r * 0.3; const er = r * 0.2; const lk = (o.look || 0) * er * 0.35;
    c.lineCap = 'round';
    if (o.mood === 'pop') {   // 신난 눈 ^^ + 벌린 입
      c.strokeStyle = '#1a1028'; c.lineWidth = Math.max(1, s * 0.06);
      [-1, 1].forEach((d) => { c.beginPath(); c.moveTo(d * ex - er * 0.7, ey + er * 0.2); c.lineTo(d * ex, ey - er * 0.6); c.lineTo(d * ex + er * 0.7, ey + er * 0.2); c.stroke(); });
      c.fillStyle = '#7a1030'; c.beginPath(); c.arc(0, r * 0.3, r * 0.17, 0, Math.PI); c.fill();
    } else if (o.blink) {
      c.strokeStyle = '#1a1028'; c.lineWidth = Math.max(1, s * 0.055); [-1, 1].forEach((d) => { c.beginPath(); c.moveTo(d * ex - er * 0.75, ey + er * 0.1); c.lineTo(d * ex + er * 0.75, ey + er * 0.1); c.stroke(); });
    } else {
      [-1, 1].forEach((d) => { circle(c, d * ex, ey, er, '#ffffff'); circle(c, d * ex + lk, ey + er * 0.15, er * 0.58, '#1a1028'); circle(c, d * ex + lk - er * 0.22, ey - er * 0.12, er * 0.2, '#ffffff'); });
    }
    if (o.mood === 'scared') { c.fillStyle = '#1a1028'; c.beginPath(); c.ellipse(0, r * 0.4, r * 0.11, r * 0.14, 0, 0, TAU); c.fill(); circle(c, r * 0.62, -r * 0.3, r * 0.1, 'rgba(140,210,255,.9)'); }
    else if (o.mood !== 'pop' && s >= 18) { c.strokeStyle = 'rgba(26,16,40,.75)'; c.lineWidth = Math.max(1, s * 0.04); c.beginPath(); c.arc(0, r * 0.22, r * 0.12, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
    if (s >= 18 && o.mood !== 'scared') { circle(c, -r * 0.55, r * 0.2, r * 0.1, 'rgba(255,120,150,.35)'); circle(c, r * 0.55, r * 0.2, r * 0.1, 'rgba(255,120,150,.35)'); }
    if (o.sp === 'bomb') c.restore();
    c.restore();
  }
  // 같은 색 이웃 젤리를 잇는 말랑한 다리 (가운데가 잘록, wob 로 살짝 출렁)
  function drawBridge(c, x1, y1, x2, y2, s, ci, wob, wd) {
    const C = COLORS[ci]; const dx = x2 - x1; const dy = y2 - y1; const L = Math.sqrt(dx * dx + dy * dy); if (!L) return;
    const w = wd || s * 0.82; const waist = w * 0.78 + (wob ? Math.sin(wob) * s * 0.04 : 0);
    c.save(); c.translate(x1, y1); c.rotate(Math.atan2(dy, dx));
    const bgr = c.createLinearGradient(0, -w / 2, 0, w / 2); bgr.addColorStop(0, C.light); bgr.addColorStop(0.45, C.main); bgr.addColorStop(1, C.dark); c.fillStyle = bgr; c.beginPath(); c.moveTo(0, -w / 2); c.quadraticCurveTo(L / 2, -waist / 2, L, -w / 2); c.lineTo(L, w / 2); c.quadraticCurveTo(L / 2, waist / 2, 0, w / 2); c.closePath(); c.fill();
    c.strokeStyle = C.light; c.globalAlpha = 0.55; c.lineWidth = Math.max(1, s * 0.07); c.beginPath(); c.moveTo(L * 0.2, -waist / 2 * 0.45); c.quadraticCurveTo(L / 2, -waist / 2 * 0.25, L * 0.8, -waist / 2 * 0.45); c.stroke();
    c.restore();
  }
  // 방해 젤리 (투명한 회색, 졸린 얼굴)
  function drawGarbage(c, x, y, s, opt) {
    const o = opt || {}; const sq = o.squash || 0;
    c.save(); c.translate(x, y + Math.max(0, sq) * s * 0.15);
    let k = 1; if (o.pop) { k = 1 + o.pop * 0.3; c.globalAlpha *= 1 - o.pop * 0.85; }
    c.scale(k * (1 + sq * 0.2), k * (1 - sq * 0.22));
    const sp = garbageSprite(s); c.drawImage(sp.cv, -sp.W / 2, -sp.W / 2, sp.W, sp.W);
    c.restore();
  }
  // 방해 젤리 예고 아이콘: 작은(1) · 큰(6) · 바위(30) · 별(180)
  function drawWarn(c, x, y, s, kind) {
    if (kind === 0) drawGarbage(c, x, y, s * 0.55);
    else if (kind === 1) drawGarbage(c, x, y, s * 0.85);
    else if (kind === 2) { const g = c.createRadialGradient(x - s * 0.12, y - s * 0.12, s * 0.05, x, y, s * 0.42); g.addColorStop(0, '#c8a888'); g.addColorStop(1, '#6a4a2a'); c.fillStyle = g; c.beginPath(); c.arc(x, y, s * 0.4, 0, TAU); c.fill(); c.strokeStyle = 'rgba(40,20,10,.6)'; c.lineWidth = 1.5; c.stroke(); }
    else { c.fillStyle = '#ffcf3a'; c.strokeStyle = '#a8700a'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? s * 0.18 : s * 0.42; i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke(); }
  }

  // ---------- 캐릭터 8명 ----------
  // face: 0 보통 · 1 기쁨(연쇄) · 2 걱정(위기) · 3 짐 · 4 이김. t 로 깜빡임·숨쉬기
  const CHARS = [
    { key: 'hyung', name: '형', skin: '#f3c39b', hair: '#3b2416', acc: '#e53b44' },
    { key: 'dong', name: '동생', skin: '#f3c39b', hair: '#3b2416', acc: '#2e86de' },
    { key: 'mush', name: '꼬마 버섯 몽이', speech: '나랑 놀자~', skin: '#fff3e0', hair: '#e8323c', acc: '#ffffff' },
    { key: 'cloud', name: '구름 요정 포포', speech: '둥실둥실 이겨 볼까?', skin: '#ffffff', hair: '#bfe4ff', acc: '#ffb0d0' },
    { key: 'frog', name: '개구리 기사 개굴', speech: '정정당당하게 겨루자!', skin: '#7bd34a', hair: '#b8c0d4', acc: '#e8323c' },
    { key: 'witch', name: '별빛 마법사 루나', speech: '내 연쇄 마법을 받아라!', skin: '#f3c39b', hair: '#5a3ac8', acc: '#ffd23a' },
    { key: 'robot', name: '로봇 삐빅', speech: '계산 완료. 연쇄 준비.', skin: '#c8d0e0', hair: '#5a6278', acc: '#58d8ff' },
    { key: 'king', name: '젤리 대마왕', speech: '젤리 왕국은 내 것이다!', skin: '#b05aff', hair: '#ffd23a', acc: '#ff3a5a' },
  ];
  function drawFace(c, x, y, R, key, face, t, opt) {
    const ch = CHARS.find((q) => q.key === key) || CHARS[0]; const o = opt || {};
    const tt = t || 0; const blink = (face === 0 || face === 2) && ((tt + (key.length * 0.7)) % 3.4) < 0.13;
    c.save(); c.translate(x, y);
    // 배경 원 + 표정 색 테두리
    const ring = face === 2 ? '#ff6a7a' : face === 1 || face === 4 ? '#ffd23a' : face === 3 ? '#8a90a8' : 'rgba(255,255,255,.85)';
    const bg = c.createRadialGradient(0, -R * 0.3, R * 0.2, 0, 0, R); bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, face === 2 ? '#ffd0d0' : face === 1 || face === 4 ? '#fff2b0' : face === 3 ? '#d8dce8' : '#dfe8ff');
    c.fillStyle = bg; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.strokeStyle = ring; c.lineWidth = Math.max(2, R * 0.07); c.stroke();
    c.beginPath(); c.arc(0, 0, R - 1, 0, TAU); c.clip();
    const breath = 1 + Math.sin(tt * (face === 1 ? 9 : 2.2)) * (face === 1 ? 0.04 : 0.018);
    const bob = face === 1 ? Math.abs(Math.sin(tt * 9)) * -R * 0.06 : 0; const shiver = face === 2 ? Math.sin(tt * 40) * R * 0.012 : 0;
    c.translate(shiver, bob + R * 0.04); c.scale(breath, 2 - breath); c.translate(0, -R * 0.04);
    const s = R / 40;
    const eyes = (ex, ey, er) => {
      if (face === 3) { c.strokeStyle = '#1a1028'; c.lineWidth = 2.2 * s; [-1, 1].forEach((d) => { c.beginPath(); c.moveTo(d * ex - er, ey - er); c.lineTo(d * ex + er, ey + er); c.moveTo(d * ex + er, ey - er); c.lineTo(d * ex - er, ey + er); c.stroke(); }); }
      else if (face === 1 || face === 4) { c.strokeStyle = '#1a1028'; c.lineWidth = 2.4 * s; c.lineCap = 'round'; [-1, 1].forEach((d) => { c.beginPath(); c.arc(d * ex, ey + er * 0.3, er, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }); }
      else if (blink) { c.strokeStyle = '#1a1028'; c.lineWidth = 2.2 * s; c.lineCap = 'round'; [-1, 1].forEach((d) => { c.beginPath(); c.moveTo(d * ex - er, ey + er * 0.2); c.lineTo(d * ex + er, ey + er * 0.2); c.stroke(); }); }
      else { const lk = Math.sin(tt * 0.6) * er * 0.25; [-1, 1].forEach((d) => { circle(c, d * ex, ey, er, '#ffffff'); circle(c, d * ex + lk, ey + er * 0.15, er * 0.6, '#1a1028'); circle(c, d * ex + lk - er * 0.2, ey - er * 0.15, er * 0.22, '#ffffff'); }); if (face === 2) { c.strokeStyle = '#1a1028'; c.lineWidth = 1.6 * s; [-1, 1].forEach((d) => { c.beginPath(); c.moveTo(d * ex + d * er, ey - er * 1.35); c.lineTo(d * ex - d * er * 0.6, ey - er * 1.85); c.stroke(); }); } }
    };
    const mouth = (my, w) => {
      c.fillStyle = '#7a2030'; c.strokeStyle = '#1a1028'; c.lineWidth = 2 * s; c.lineCap = 'round';
      if (face === 1 || face === 4) { c.beginPath(); c.arc(0, my - w * 0.2, w, 0.1, Math.PI - 0.1); c.closePath(); c.fill(); c.fillStyle = '#ff7a8a'; c.beginPath(); c.arc(0, my + w * 0.45, w * 0.4, Math.PI * 1.1, Math.PI * 1.9); c.fill(); }
      else if (face === 2) { c.beginPath(); c.ellipse(0, my, w * 0.45, w * 0.35, 0, 0, TAU); c.fill(); }
      else if (face === 3) { c.beginPath(); c.arc(0, my + w * 0.5, w * 0.7, Math.PI + 0.3, -0.3); c.stroke(); }
      else { c.beginPath(); c.arc(0, my - w * 0.4, w * 0.6, 0.3, Math.PI - 0.3); c.stroke(); }
    };
    const sweat = () => { if (face === 2) { c.fillStyle = '#8ad8ff'; c.beginPath(); c.ellipse(R * 0.55, -R * 0.15 + (tt * 20 % 8) * s, 4 * s, 6 * s, 0, 0, TAU); c.fill(); } if (face === 3) { c.fillStyle = '#8ad8ff'; c.beginPath(); c.ellipse(-R * 0.3, R * 0.1 + (tt * 25 % 14) * s, 2.5 * s, 4 * s, 0, 0, TAU); c.fill(); } };
    const blush = (bx, by, br) => { circle(c, -bx, by, br, 'rgba(255,130,140,.45)'); circle(c, bx, by, br, 'rgba(255,130,140,.45)'); };
    switch (key) {
      case 'hyung': case 'dong': {
        circle(c, 0, 8 * s, 26 * s, ch.skin);
        c.fillStyle = ch.hair; c.beginPath(); c.arc(0, 2 * s, 27 * s, Math.PI, 0); c.fill();
        c.fillStyle = ch.acc; c.beginPath(); c.arc(0, -4 * s, 25 * s, Math.PI, 0); c.fill(); c.fillRect(key === 'dong' ? -30 * s : 0, -6 * s, 30 * s, 6 * s);
        c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-8 * s, -18 * s, 9 * s, 4 * s, -0.3, 0, TAU); c.fill();
        blush(14 * s, 18 * s, 4 * s); eyes(10 * s, 8 * s, 4.5 * s); mouth(24 * s, 7 * s); sweat(); break;
      }
      case 'mush': {
        c.fillStyle = ch.hair; c.beginPath(); c.ellipse(0, -8 * s, 34 * s, 22 * s, 0, Math.PI, 0); c.fill(); c.fillRect(-34 * s, -9 * s, 68 * s, 6 * s);
        [[-18, -18], [4, -24], [20, -12]].forEach(([dx, dy]) => circle(c, dx * s, dy * s, 5 * s, '#ffffff'));
        c.fillStyle = ch.skin; c.beginPath(); c.ellipse(0, 18 * s, 20 * s, 22 * s, 0, 0, TAU); c.fill();
        blush(13 * s, 24 * s, 3.5 * s); eyes(8 * s, 14 * s, 4 * s); mouth(28 * s, 6 * s); sweat(); break;
      }
      case 'cloud': {
        [[-18, 4, 16], [18, 4, 16], [0, -6, 20], [-8, 16, 16], [10, 16, 16]].forEach(([dx, dy, r]) => circle(c, dx * s, dy * s, r * s, '#ffffff'));
        circle(c, -28 * s, -18 * s, 6 * s, ch.acc); circle(c, 28 * s, -18 * s, 6 * s, ch.acc);
        eyes(9 * s, 4 * s, 4.2 * s); mouth(16 * s, 6 * s); blush(16 * s, 12 * s, 4 * s); sweat(); break;
      }
      case 'frog': {
        circle(c, 0, 12 * s, 26 * s, ch.skin); circle(c, -14 * s, -10 * s, 10 * s, ch.skin); circle(c, 14 * s, -10 * s, 10 * s, ch.skin);
        c.fillStyle = ch.hair; c.beginPath(); c.arc(0, 0, 28 * s, Math.PI * 1.05, Math.PI * 1.95); c.fill(); c.fillStyle = ch.acc; c.fillRect(-3 * s, -36 * s, 6 * s, 10 * s);
        blush(17 * s, 16 * s, 4 * s); eyes(14 * s, -10 * s, 5 * s); mouth(22 * s, 9 * s); sweat(); break;
      }
      case 'witch': {
        circle(c, 0, 12 * s, 24 * s, ch.skin);
        c.fillStyle = '#3a2a7a'; c.beginPath(); c.moveTo(-34 * s, -4 * s); c.lineTo(8 * s, -44 * s); c.lineTo(30 * s, -4 * s); c.closePath(); c.fill(); c.fillRect(-36 * s, -6 * s, 72 * s, 6 * s);
        c.fillStyle = ch.acc; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5 + tt * 0.8; const rr = i % 2 ? 2.5 * s : 6 * s; const px = 6 * s + Math.cos(a) * rr; const py = -24 * s + Math.sin(a) * rr; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.fill();
        c.fillStyle = ch.hair; c.fillRect(-26 * s, 0, 8 * s, 26 * s); c.fillRect(18 * s, 0, 8 * s, 26 * s);
        blush(13 * s, 18 * s, 3.5 * s); eyes(9 * s, 10 * s, 4.5 * s); mouth(24 * s, 6 * s); sweat(); break;
      }
      case 'robot': {
        c.fillStyle = ch.skin; c.fillRect(-26 * s, -18 * s, 52 * s, 46 * s); c.fillStyle = ch.hair; c.fillRect(-26 * s, -18 * s, 52 * s, 6 * s);
        c.fillStyle = '#5a6278'; c.fillRect(-2 * s, -32 * s, 4 * s, 14 * s); circle(c, 0, -34 * s, 4 * s, Math.floor(tt * 4) % 2 ? ch.acc : '#ff5ad8');
        c.fillStyle = '#1a2030'; c.fillRect(-20 * s, -6 * s, 40 * s, 16 * s);
        if (face === 3) { c.fillStyle = '#ff3a3a'; c.fillRect(-14 * s, 0, 8 * s, 3 * s); c.fillRect(6 * s, 0, 8 * s, 3 * s); }
        else if (blink) { c.fillStyle = ch.acc; c.fillRect(-13 * s, 1 * s, 8 * s, 2 * s); c.fillRect(5 * s, 1 * s, 8 * s, 2 * s); }
        else { c.fillStyle = face === 2 ? '#ffcf3a' : ch.acc; circle(c, -9 * s, 2 * s, face === 1 || face === 4 ? 3 * s : 4.5 * s, c.fillStyle); circle(c, 9 * s, 2 * s, face === 1 || face === 4 ? 3 * s : 4.5 * s, c.fillStyle); }
        c.fillStyle = '#5a6278'; for (let i = -2; i <= 2; i++) c.fillRect(i * 6 * s - 2 * s, 18 * s, 4 * s, face === 1 || face === 4 ? 6 * s : 3 * s); break;
      }
      case 'king': {
        const g = c.createRadialGradient(-8 * s, 0, 4 * s, 0, 12 * s, 32 * s); g.addColorStop(0, '#e0b8ff'); g.addColorStop(1, ch.skin);
        c.fillStyle = g; c.beginPath(); c.ellipse(0, 14 * s, 30 * s, 26 * s, 0, 0, TAU); c.fill();
        c.fillStyle = ch.hair; c.beginPath(); c.moveTo(-18 * s, -8 * s); c.lineTo(-18 * s, -24 * s); c.lineTo(-9 * s, -14 * s); c.lineTo(0, -28 * s); c.lineTo(9 * s, -14 * s); c.lineTo(18 * s, -24 * s); c.lineTo(18 * s, -8 * s); c.closePath(); c.fill(); circle(c, 0, -16 * s, 3 * s, ch.acc);
        c.strokeStyle = '#1a1028'; c.lineWidth = 2.5 * s; c.beginPath(); c.moveTo(-18 * s, 0); c.lineTo(-6 * s, 4 * s); c.moveTo(18 * s, 0); c.lineTo(6 * s, 4 * s); c.stroke();
        eyes(11 * s, 10 * s, 4.5 * s); mouth(26 * s, 9 * s); sweat(); break;
      }
      default: circle(c, 0, 0, 20 * s, '#ccc');
    }
    c.restore();
    if (o.glow) glow(c, x, y, R * 1.25, face === 2 ? 'rgba(255,80,100,.9)' : 'rgba(255,220,90,.9)', o.glow);
  }
  function faceIcon(key, face) { const cv = document.createElement('canvas'); cv.width = 96; cv.height = 96; drawFace(cv.getContext('2d'), 48, 48, 46, key, face || 0, 0.5); return cv.toDataURL(); }
  function clearCache() { Object.keys(cache).forEach((k) => { delete cache[k]; }); }

  window.TWJellyArt = { COLORS, CHARS, drawJelly, drawBridge, drawGarbage, drawWarn, drawFace, faceIcon, glow, circle, clearCache };
})();
