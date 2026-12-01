/* 쌍둥이의 하루 영단어 — G-11 단어 스타파이터 엔진 (요구사항 18장, 2026-11-29)
   세로 탄막 슈팅: 자동 사격 + 피하기, 탄막 속 단어 별(뜻에 맞는 영어 단어) 먹기, 구역 6개 × 보스(2단계).
   그림은 js/sky-art.js (window.TWSkyArt). games.js 가 공용 도구를 api 로 넘겨준다. */
(() => {
  'use strict';
  const ART = () => window.TWSkyArt;
  let A = null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const TAU = Math.PI * 2;

  // ---------- 효과음 ----------
  let actx = null;
  function au() { if (!actx) { const s = A.T().sfx; actx = s && s.wake ? s.wake() : null; } return actx; }
  function tone(f0, f1, dur, type, vol, delay) {
    const c = au(); if (!c) return; const t = c.currentTime + (delay || 0);
    const o = c.createOscillator(); const g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(dur, vol, freq, type) {
    const c = au(); if (!c) return;
    const b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(); const f = c.createBiquadFilter(); const g = c.createGain(); f.type = type || 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.buffer = b; s.connect(f); f.connect(g); g.connect(c.destination); s.start();
  }
  let budget = 0; const lim = (fn) => () => { if (budget > 5) return; budget++; fn(); };
  const SND = {
    pop: lim(() => { noise(0.12, 0.08, 1200); tone(400, 90, 0.12, 'square', 0.03); }),
    big: () => { noise(0.5, 0.2, 400); tone(150, 30, 0.5, 'sawtooth', 0.08); },
    graze: lim(() => tone(2400, 2000, 0.03, 'sine', 0.015)),
    hurt: () => { tone(500, 60, 0.4, 'sawtooth', 0.08); noise(0.3, 0.12, 600); },
    bomb: () => { noise(0.8, 0.25, 300); tone(80, 30, 0.8, 'sawtooth', 0.1); },
    item: () => [784, 1047, 1319].forEach((f, i) => tone(f, f, 0.08, 'square', 0.04, i * 0.05)),
    gem: lim(() => tone(1760, 2200, 0.05, 'triangle', 0.02)),
    power: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.08, 'triangle', 0.05, i * 0.04)),
    alarm: () => [0, 0.3, 0.6].forEach((d) => tone(880, 660, 0.25, 'square', 0.05, d)),
    clear: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.18, 'square', 0.05, i * 0.11)),
  };
  function addSongs(S) {
    if (S.sk1) return;
    S.sk1 = { bpm: 132, wave: 'square', mel: [69, 72, 76, 81, 79, 76, 72, 76, 67, 71, 74, 79, 77, 74, 71, 74, 65, 69, 72, 77, 76, 72, 69, 72, 64, 68, 71, 76, 74, 71, 68, 71], bass: [45, 45, 43, 43, 41, 41, 40, 40], bw: 'sawtooth', mv: 0.04, drum: true };
    S.sk2 = { bpm: 140, wave: 'square', mel: [64, 0, 67, 64, 71, 0, 69, 67, 64, 0, 67, 64, 72, 71, 69, 67, 62, 0, 65, 62, 69, 0, 67, 65, 64, 67, 71, 74, 76, 0, 0, 0], bass: [40, 40, 40, 40, 38, 38, 36, 36], bw: 'square', mv: 0.04, drum: true };
    S.sk3 = { bpm: 120, wave: 'triangle', mel: [76, 79, 83, 88, 86, 83, 79, 83, 74, 78, 81, 86, 85, 81, 78, 81, 72, 76, 79, 84, 83, 79, 76, 79, 71, 74, 78, 83, 81, 78, 74, 0], bass: [40, 40, 38, 38, 36, 36, 35, 35], bw: 'sine', mv: 0.08, pluck: true, hat: true };
    S.sk4 = { bpm: 150, wave: 'sawtooth', mel: [62, 62, 65, 62, 67, 0, 65, 62, 60, 60, 63, 60, 65, 0, 63, 60, 62, 62, 65, 62, 69, 67, 65, 64, 62, 0, 62, 0, 62, 0, 0, 0], bass: [38, 38, 36, 36, 34, 34, 33, 33], bw: 'square', mv: 0.035, drum: true };
    S.sk5 = { bpm: 110, wave: 'sine', mel: [69, 0, 0, 72, 0, 0, 71, 0, 67, 0, 0, 69, 0, 0, 0, 0, 65, 0, 0, 69, 0, 0, 68, 0, 64, 0, 0, 0, 0, 0, 0, 0], bass: [33, 33, 33, 33, 31, 31, 32, 32], bw: 'sawtooth', mv: 0.1, vib: true, drum: true };
    S.sk6 = { bpm: 146, wave: 'square', mel: [72, 76, 79, 84, 83, 79, 76, 79, 74, 77, 81, 86, 84, 81, 77, 81, 76, 79, 83, 88, 86, 83, 79, 83, 84, 0, 83, 0, 84, 0, 0, 0], bass: [48, 48, 50, 50, 52, 52, 53, 55], bw: 'sawtooth', mv: 0.04, drum: true };
    S.skboss = { bpm: 176, wave: 'square', mel: [62, 69, 62, 70, 62, 69, 62, 67, 62, 69, 62, 70, 72, 70, 69, 67, 60, 67, 60, 69, 60, 67, 60, 65, 64, 65, 67, 69, 70, 72, 74, 0], bass: [38, 38, 38, 38, 36, 36, 34, 34], bw: 'sawtooth', mv: 0.045, drum: true };
  }

  // ---------- 저장 ----------
  const KT = () => (/[?&]sktest=(\w+)/.exec(location.search) || [])[1] || null;   // 확인용: god(안 다침) · boss(보스 바로) · all(구역 모두). 기록 저장 안 함
  function prog(p) { const S = A.S; S.sky = S.sky || {}; const k = `${S.level}-p${p}`; S.sky[k] = S.sky[k] || { reach: 1, best: 0, plane: 'meteor' }; return S.sky[k]; }

  // =========================================================
  // 시작 화면
  // =========================================================
  function setup(api, player) {
    A = api; addSongs(A.BGM_SONGS); A.stop(); A.setTheme();
    const S = A.S; const esc = A.esc; const AR = ART(); const ZONES = AR.ZONES;
    let who = player != null ? player : (S.skyWho || 0);
    let plane = prog(who).plane || 'meteor'; let zone = 0;
    const draw = () => {
      const pr = prog(who); const reach = KT() ? 6 : pr.reach; zone = Math.min(zone, reach - 1);
      A.app().innerHTML = `
        ${A.topBar('🚀 단어 스타파이터')}
        <div class="sks">
          <div class="sks-hero"><img src="${AR.planeIcon(plane)}" alt=""><i class="sks-planet"></i></div>
          <p class="sks-goal">목표 · 은하 중심까지 ${ZONES.length}구역 돌파</p>
          <h2 class="sks-title">단어 스타파이터</h2>
          <p class="sks-desc">쏟아지는 총알을 피하며 날아가요. 위에 나온 <b>뜻</b>에 맞는 <b>영어 단어 별</b>을 먹으면 무기가 강해져요!</p>
          <dl class="sks-keys">
            <dt>이동</dt><dd>화면 어디든 드래그 · <kbd>←↑↓→</kbd> <kbd>WASD</kbd></dd>
            <dt>정밀 비행</dt><dd>🎯 버튼 / <kbd>Shift</kbd> 누르는 동안 천천히</dd>
            <dt>폭탄</dt><dd>💥 버튼 / <kbd>Space</kbd> — 화면의 총알을 싹!</dd>
            <dt>보너스</dt><dd>총알 스치기 콤보 · 아이템(🛡 🧲 ✖2 ❤️) · 무피해 구역 보너스</dd>
          </dl>
          <div class="sks-row"><span class="sks-lab">조종사</span>${[0, 1].map((p) => `<button class="sks-who ${p === who ? 'on' : ''}" data-p="${p}">${p ? '🔵' : '🔴'} ${esc(S.names[p])}</button>`).join('')}</div>
          <div class="sks-lab2">전투기 고르기</div>
          <div class="sks-planes">${Object.keys(AR.PLANES).map((k) => `<button class="sks-plane ${k === plane ? 'on' : ''}" data-k="${k}"><img src="${AR.planeIcon(k)}" alt=""><b>${AR.PLANES[k].name}</b></button>`).join('')}</div>
          <p class="sks-pdesc">${AR.PLANES[plane].name}: ${AR.PLANES[plane].desc}</p>
          <div class="sks-row"><span class="sks-lab">출발 구역</span>${ZONES.map((z, i) => `<button class="sks-zone ${i === zone ? 'on' : ''}" data-z="${i}" ${i >= reach ? 'disabled' : ''}>${i + 1}</button>`).join('')}<span class="sks-zname">${ZONES[zone].name}</span></div>
          <button class="sks-start" id="skStart">🚀 출격!</button>
          <p class="pool-count">${esc(A.level().name)} · ${esc(A.rangeLabel())} · ${A.DIFFS[S.diff]}${pr.best ? ` · 🏆 최고 ${pr.best.toLocaleString()}점 (구역 ${pr.reach})` : ''}</p>
        </div>`;
      A.bindQuit(false);
      const $$ = (q) => [...A.app().querySelectorAll(q)];
      $$('.sks-who').forEach((b) => (b.onclick = () => { who = +b.dataset.p; S.skyWho = who; plane = prog(who).plane || 'meteor'; A.save(); draw(); }));
      $$('.sks-plane').forEach((b) => (b.onclick = () => { plane = b.dataset.k; prog(who).plane = plane; A.save(); draw(); }));
      $$('.sks-zone').forEach((b) => (b.onclick = () => { zone = +b.dataset.z; draw(); }));
      A.app().querySelector('#skStart').onclick = () => play(who, plane, zone);
    };
    draw();
  }

  // =========================================================
  // 게임
  // =========================================================
  function play(player, planeKey, startZone) {
    A.stop(); A.setTheme();
    const AR = ART(); const S = A.S; const esc = A.esc; const SW = AR.SW; const SH = AR.SH; const PL = AR.PLANES[planeKey]; const kt = KT();
    const DF = { easy: { spd: 0.8, dens: 0.7, hp: 0.8 }, normal: { spd: 1, dens: 1, hp: 1 }, hard: { spd: 1.15, dens: 1.3, hp: 1.2 } }[S.diff];
    const P = A.pool(); let wq = A.T().shuffle(P);

    A.app().innerHTML = `
      <div class="sk-wrap" id="skWrap">
        ${A.topBar('🚀 단어 스타파이터', '<button class="btn ghost small" id="skMusic">🎵</button><button class="btn ghost small" id="skPause">⏸</button>')}
        <div class="sk-stage" id="skStage">
          <div class="sk-screen" id="skScreen">
            <canvas id="skCv"></canvas>
            <div class="sk-hud"><span id="skLives"></span><span class="sk-score" id="skScore">0</span><span id="skBombs"></span></div>
            <div class="sk-zone" id="skZone"></div>
            <div class="sk-bossbar" id="skBoss"><span id="skBossName"></span><b><i id="skBossHp"></i></b></div>
            <div class="sk-mean" id="skMean"></div>
            <div class="sk-banner" id="skBanner"></div>
            <div class="sk-flash" id="skFlash"></div>
            <div class="sk-over" id="skOver"></div>
          </div>
          <button class="sk-btn sk-focus" id="skFocus"><b>🎯</b><small>정밀</small></button>
          <button class="sk-btn sk-bomb" id="skBomb"><b>💥</b><small id="skBombN">폭탄</small></button>
        </div>
      </div>`;
    A.bindQuit(); A.fullScreen();
    const $ = (q) => A.app().querySelector(q);
    const cv = $('#skCv'); const c = cv.getContext('2d'); const stage = $('#skStage'); const screen = $('#skScreen');
    let scale = 1; let dpr = 1;
    function fit() {
      const wrap = $('#skWrap'); if (!wrap) return;
      wrap.style.height = `${Math.max(360, window.innerHeight - wrap.getBoundingClientRect().top - 4)}px`;
      const cw = stage.clientWidth; const ch = stage.clientHeight;
      let h = ch; let w = h * SW / SH; if (w > cw) { w = cw; h = w * SH / SW; }
      w = Math.floor(w); h = Math.floor(h);
      screen.style.width = `${w}px`; screen.style.height = `${h}px`; screen.style.left = `${Math.floor((cw - w) / 2)}px`; screen.style.top = `${Math.floor((ch - h) / 2)}px`;
      dpr = Math.min(2, window.devicePixelRatio || 1); scale = w / SW;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = `${w}px`; cv.style.height = `${h}px`;
      stage.classList.toggle('wide', cw - w > 170);
    }

    // ----- 상태 -----
    const p = { x: SW / 2, y: SH - 90, inv: 2, shield: !!PL.shield, power: kt === 'boss' ? 5 : 1, bank: 0, focus: false, fireT: 0 };
    let lives = PL.lives; let bombs = 2; let score = 0; let zi = startZone; let zoneT = 0; let phase = 'fly'; let waveT = 2; let starT = 2.5;
    let shots = []; let bullets = []; let foes = []; let boss = null; let stars = []; let items = []; let gems = []; let parts = []; let pops = [];
    let t = 0; let paused = false; let over = false; let shake = 0; let combo = 0; let comboT = 0; let graze = 0; let noHit = true;
    let magnetT = 0; let doubleT = 0; let wordSet = null; let streak = 0; let bg = AR.makeBg(zi); let scroll = 0; let lasers = [];
    const missed = []; let reached = zi + 1;
    const bgm = A.makeBgm(); A.onStop(() => bgm.dispose()); bgm.play(AR.ZONES[zi].song);
    const musicBtn = () => $('#skMusic').classList.toggle('off', !bgm.on);
    $('#skMusic').onclick = () => { bgm.setOn(!bgm.on); musicBtn(); }; musicBtn();
    const timers = []; const later = (fn, ms) => timers.push(setTimeout(fn, ms)); A.onStop(() => timers.forEach(clearTimeout));
    const ZC = ['#ff6ad8', '#ffb03a', '#8af0ff', '#ff5a3a', '#c06aff', '#ffe35a'];
    const ZC2 = ['#6ad8ff', '#ff6a5a', '#ffffff', '#ffd23a', '#ff6ad8', '#ff5ad8'];

    // ----- HUD -----
    let hk = '';
    function hud() {
      const k = `${lives}|${score}|${bombs}|${p.power}|${zi}|${boss ? Math.ceil(boss.hp) : ''}|${p.shield}|${magnetT > 0}|${doubleT > 0}`; if (k === hk) return; hk = k;
      $('#skLives').innerHTML = `${'❤️'.repeat(Math.max(0, lives))}${p.shield ? ' 🛡' : ''}`;
      $('#skScore').textContent = score.toLocaleString();
      $('#skBombs').innerHTML = `${'💥'.repeat(bombs)} <em>P${p.power}</em>${magnetT > 0 ? ' 🧲' : ''}${doubleT > 0 ? ' ✖2' : ''}`;
      $('#skBombN').textContent = `폭탄 ${bombs}`;
      $('#skZone').textContent = `구역 ${zi + 1}/6 · ${AR.ZONES[zi].name}`;
      if (boss) $('#skBossHp').style.width = `${clamp(boss.hp / boss.max, 0, 1) * 100}%`;
    }
    let bannerT; function banner(html, cls, ms) { const b = $('#skBanner'); b.innerHTML = html; b.className = `sk-banner show ${cls || ''}`; clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), ms || 1600); }
    A.onStop(() => clearTimeout(bannerT));
    function flash(col) { const f = $('#skFlash'); f.style.background = col; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
    function addScore(n, x, y, col) { const v = Math.round(n * (doubleT > 0 ? 2 : 1)); score += v; if (x != null) pops.push({ x, y, txt: `+${v}`, life: 0.8, col: col || '#ffe35a' }); }

    // ----- 입력 -----
    const keys = {}; let drag = null;
    const kd = (e) => {
      const k = e.key.toLowerCase(); keys[k] = true;
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) >= 0) e.preventDefault();
      if (e.repeat) return;
      if (k === ' ' || k === 'x') bomb();
      else if (k === 'p' || k === 'escape') setPause(!paused);
    };
    const ku = (e) => { keys[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    A.onStop(() => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); });
    A.T().setKey(() => {});
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest && e.target.closest('.sk-btn, .sk-over button')) return;
      e.preventDefault(); drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, px: p.x, py: p.y };
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    });
    stage.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id || paused || over) return;
      const k = (p.focus ? 0.6 : 1.25) / scale;
      const nx = clamp(drag.px + (e.clientX - drag.sx) * k, 10, SW - 10); const ny = clamp(drag.py + (e.clientY - drag.sy) * k, 30, SH - 16);
      p.bank = clamp((nx - p.x) * 0.3, -1, 1); p.x = nx; p.y = ny;
    });
    const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
    stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag);
    const fb = $('#skFocus');
    fb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); p.focus = true; fb.classList.add('on'); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => fb.addEventListener(n, () => { p.focus = false; fb.classList.remove('on'); }));
    $('#skBomb').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); bomb(); });
    function setPause(v) {
      if (over) return; paused = v; $('#skPause').textContent = v ? '▶' : '⏸'; const o = $('#skOver');
      if (v) { bgm.stop(); o.innerHTML = '<div class="sk-panel"><h3>PAUSE</h3><div class="q-row"><button class="q-pbtn" id="skResume">▶ 계속하기</button><button class="q-pbtn ghost" id="skQuit2">🚀 처음 화면</button></div></div>'; o.classList.add('show'); $('#skResume').onclick = () => setPause(false); $('#skQuit2').onclick = () => setup(A, player); }
      else { o.classList.remove('show'); bgm.resume(); last = performance.now(); }
    }
    $('#skPause').onclick = () => setPause(!paused);
    A.setHelpPause((v) => setPause(v));
    const onVis = () => { if (document.hidden && !paused) setPause(true); };
    document.addEventListener('visibilitychange', onVis); A.onStop(() => document.removeEventListener('visibilitychange', onVis));
    window.addEventListener('resize', fit); A.onStop(() => window.removeEventListener('resize', fit));

    // ----- 효과 -----
    function burst(x, y, n, cols, spd, life, sz) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU; const v = (0.3 + Math.random()) * spd; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.6), max: life, col: cols[i % cols.length], r: sz || 1.6 }); } }
    function clearBullets(score1) { const many = bullets.length > 250; bullets.forEach((b, i) => { if (many && i % 3) return; parts.push({ x: b.x, y: b.y, vx: 0, vy: -40, life: 0.4, max: 0.4, col: '#ffffff', r: 1.6 }); if (score1) { gems.push({ x: b.x, y: b.y, vy: -30, mini: true }); } }); bullets = []; lasers = []; }
    function bomb() {
      if (paused || over || bombs <= 0) return;
      bombs--; SND.bomb(); flash('rgba(255,255,255,.75)'); shake = 8; p.inv = Math.max(p.inv, 1.2);
      clearBullets(true);
      foes.forEach((f) => hitFoe(f, 20)); if (boss && boss.state === 'fight') hitBoss(15);
      parts.push({ ring: true, x: p.x, y: p.y, life: 0.6, max: 0.6, r: 0 }); hud();
    }

    // ----- 적 총알 -----
    const BS = () => DF.spd;
    function shoot(x, y, ang, spd, col, r, extra) { if (bullets.length > 650) return; const o = Object.assign({ x, y, vx: Math.cos(ang) * spd * BS(), vy: Math.sin(ang) * spd * BS(), col, r: r || 4, g: false }, extra || {}); bullets.push(o); }
    const aimAt = (x, y) => Math.atan2(p.y - y, p.x - x);
    function ring(x, y, n, spd, col, off, r, extra) { const m = Math.max(4, Math.round(n * DF.dens)); for (let i = 0; i < m; i++) shoot(x, y, (off || 0) + i / m * TAU, spd, col, r, extra); }
    function fan(x, y, n, spread, spd, col, r) { const a0 = aimAt(x, y); for (let i = 0; i < n; i++) shoot(x, y, a0 + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), spd, col, r); }

    // ----- 적 비행체 -----
    function foe(k, x, y, extra) { const F = AR.FOES[k]; const f = Object.assign({ k, x, y, hp: Math.ceil(F.hp * DF.hp * (1 + zi * 0.25)), r: F.r, t: 0, flash: 0, vx: 0, vy: 60, shotT: 1 + Math.random() }, extra || {}); foes.push(f); return f; }
    function formation() {
      const pools = [['line', 'swoop', 'gun'], ['rocks', 'rocks', 'line', 'darts'], ['mines', 'swoop', 'gun', 'line'], ['darts', 'gun', 'swoop', 'line'], ['mines', 'gun', 'swoop', 'darts'], ['line', 'swoop', 'gun', 'mines', 'darts', 'rocks']];
      const pool = pools[zi]; const kind = pool[Math.floor(Math.random() * pool.length)];
      if (kind === 'line') { const n = 4 + Math.round(zi * 0.5); for (let i = 0; i < n; i++) foe('drone', 40 + i * (280 / (n - 1)), -20 - (i % 2) * 30, { vy: 55 + zi * 5, path: 'down' }); }
      else if (kind === 'swoop') { const fromL = Math.random() < 0.5; for (let i = 0; i < 6; i++) foe('drone', fromL ? -20 : SW + 20, 60, { delay: i * 0.35, path: 'swoop', dir: fromL ? 1 : -1, vy: 0 }); }
      else if (kind === 'gun') foe('gunship', 60 + Math.random() * 240, -30, { path: 'stop', stopY: 90 + Math.random() * 60, shots: 3 + Math.floor(zi / 2) });
      else if (kind === 'rocks') for (let i = 0; i < 4; i++) foe('rock', 30 + Math.random() * 300, -30 - i * 40, { path: 'drift', vx: (Math.random() - 0.5) * 50, vy: 50 + Math.random() * 40, rot: 0, spin: (Math.random() - 0.5) * 3 });
      else if (kind === 'mines') for (let i = 0; i < 2; i++) foe('mine', 90 + i * 180, -20 - i * 40, { path: 'down', vy: 30, spiral: true });
      else if (kind === 'darts') for (let i = 0; i < 4; i++) foe('dart', 40 + Math.random() * 280, -20, { delay: i * 0.4, path: 'dive' });
    }
    function updateFoe(f, dt) {
      if (f.delay > 0) { f.delay -= dt; return; }
      f.t += dt; if (f.flash > 0) f.flash -= dt;
      switch (f.path) {
        case 'down': f.y += f.vy * dt; break;
        case 'swoop': f.x += f.dir * 110 * dt; f.y = 60 + Math.sin(f.t * 2.2) * 50 + f.t * 30; break;
        case 'stop': if (f.y < f.stopY) f.y += 70 * dt; else { f.shotT -= dt; if (f.shotT <= 0 && f.shots > 0) { f.shots--; f.shotT = 1.3; if (zi % 2) ring(f.x, f.y, 14, 95, ZC[zi], f.t, 4); else fan(f.x, f.y, 5, 0.9, 130, ZC2[zi], 4); } if (f.shots <= 0) f.y += 50 * dt; } break;
        case 'drift': f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.spin * dt; break;
        case 'dive': if (f.t < 0.6) { f.y += 80 * dt; f.ang = Math.PI / 2; } else { if (!f.locked) { f.locked = true; f.ang = aimAt(f.x, f.y); } f.x += Math.cos(f.ang) * 260 * DF.spd * dt; f.y += Math.sin(f.ang) * 260 * DF.spd * dt; } break;
        default: f.y += 60 * dt;
      }
      if (f.k === 'drone') { f.shotT -= dt; if (f.shotT <= 0 && f.y > 0 && f.y < SH * 0.65) { f.shotT = 2.2 / DF.dens; fan(f.x, f.y + 8, zi >= 3 ? 2 : 1, 0.3, 120, ZC[zi], 3.6); } }
      if (f.spiral) { f.shotT -= dt; if (f.shotT <= 0 && f.y > 0) { f.shotT = 0.16 / DF.dens; f.sa = (f.sa || 0) + 0.45; shoot(f.x, f.y, f.sa, 90, ZC2[zi], 3.4); shoot(f.x, f.y, f.sa + Math.PI, 90, ZC2[zi], 3.4); } }
      if (f.y > SH + 40 || f.x < -60 || f.x > SW + 60) f.gone = true;
    }
    function hitFoe(f, d) {
      if (f.dead || f.delay > 0) return; f.hp -= d; f.flash = 0.06;
      if (f.hp <= 0) {
        f.dead = true; const F = AR.FOES[f.k]; addScore(F.score, f.x, f.y - 10); SND.pop();
        burst(f.x, f.y, f.k === 'gunship' ? 26 : 12, ['#ffffff', '#ffd23a', ZC[zi]], f.k === 'gunship' ? 140 : 90, 0.5, 2);
        for (let i = 0; i < (f.k === 'gunship' ? 6 : 2); i++) gems.push({ x: f.x + (Math.random() - 0.5) * 16, y: f.y + (Math.random() - 0.5) * 16, vy: -40 - Math.random() * 40 });
        if (f.k === 'rock') for (let i = 0; i < 2; i++) foe('pebble', f.x, f.y, { path: 'drift', vx: (i ? 1 : -1) * 60, vy: 70, rot: 0, spin: 4 });
        if (Math.random() < 0.07 || f.k === 'gunship' && Math.random() < 0.35) { const r = Math.random(); items.push({ x: f.x, y: f.y, k: r < 0.3 ? 'shield' : r < 0.6 ? 'magnet' : r < 0.9 ? 'double' : 'life' }); }
      }
    }

    // ----- 보스 -----
    const BOSSPAT = [
      [['ring', 'fan'], ['ring2', 'spiral2', 'fan']],
      [['rain', 'fan3'], ['wall', 'rain', 'fan5']],
      [['spiral3', 'lines'], ['spiral4', 'ring2']],
      [['flower', 'fan5'], ['flower', 'sweep', 'ring']],
      [['curve', 'ring'], ['curve2', 'spiral3']],
      [['spiral3', 'ring2', 'fan5'], ['laser', 'spiral4', 'flower', 'laser']],
    ];
    function startBoss() {
      phase = 'boss'; const hp = Math.round([260, 330, 420, 510, 610, 760][zi] * DF.hp);
      boss = { x: SW / 2, y: -80, hp, max: hp, state: 'enter', t: 0, ph: 0, pat: 0, patT: 1.5, flash: 0, act: 0, emit: null };
      SND.alarm(); bgm.play('skboss'); banner(`⚠ WARNING ⚠<small>${AR.ZONES[zi].boss.name}</small>`, 'boss', 2000);
      $('#skBossName').textContent = AR.ZONES[zi].boss.name; $('#skBoss').classList.add('show');
    }
    function bossPattern(k) {
      const b = boss; const bx = b.x; const by = b.y + 30; const c1 = ZC[zi]; const c2 = ZC2[zi];
      b.act = 0.4;
      switch (k) {
        case 'ring': ring(bx, by, 18, 100, c1, b.t, 4.5); break;
        case 'ring2': ring(bx, by, 24, 95, c1, b.t, 4.5); later(() => boss && ring(boss.x, boss.y + 30, 24, 130, c2, b.t + 0.13, 3.6), 300); break;
        case 'fan': fan(bx, by, 5, 0.8, 150, c2, 4); break;
        case 'fan3': fan(bx, by, 3, 0.5, 170, c2, 4.5); break;
        case 'fan5': for (let k2 = 0; k2 < 3; k2++) later(() => boss && fan(boss.x, boss.y + 30, 5, 1, 150, c2, 4), k2 * 180); break;
        case 'rain': for (let i = 0; i < Math.round(14 * DF.dens); i++) later(() => shoot(10 + Math.random() * (SW - 20), -10, Math.PI / 2 + (Math.random() - 0.5) * 0.2, 90 + Math.random() * 60, c1, 5), i * 80); break;
        case 'wall': { const gap = 40 + Math.random() * (SW - 80); for (let x = 8; x < SW; x += 18) if (Math.abs(x - gap) > 34) shoot(x, -6, Math.PI / 2, 85, c1, 4.5); break; }
        case 'spiral2': case 'spiral3': case 'spiral4': b.emit = { k: 'spiral', arms: +k.slice(-1), dur: 2.4, rate: 0.09, a: b.t }; break;
        case 'lines': for (let i = 0; i < 3; i++) later(() => { if (!boss) return; const a = aimAt(boss.x, boss.y + 30); for (let j = 0; j < 6; j++) shoot(boss.x, boss.y + 30, a, 120 + j * 22, c2, 3.6); }, i * 300); break;
        case 'flower': for (let i = 0; i < 2; i++) later(() => boss && ring(boss.x, boss.y + 30, 16, i ? 130 : 90, i ? c2 : c1, i * 0.2, 4.5), i * 150); break;
        case 'sweep': b.emit = { k: 'sweep', dur: 1.6, rate: 0.05, a: 0.4 }; break;
        case 'curve': ring(bx, by, 16, 90, c1, b.t, 4, { turn: 0.9 }); break;
        case 'curve2': ring(bx, by, 16, 90, c1, b.t, 4, { turn: 0.9 }); later(() => boss && ring(boss.x, boss.y + 30, 16, 90, c2, b.t, 4, { turn: -0.9 }), 250); break;
        case 'laser': { const xs = [p.x, clamp(p.x + (Math.random() < 0.5 ? -90 : 90), 30, SW - 30)]; xs.forEach((x) => lasers.push({ x, t: 0, warn: 0.9, life: 1.6, w: 16 })); SND.alarm(); break; }
        default: ring(bx, by, 12, 100, c1, 0, 4);
      }
    }
    function updateBoss(dt) {
      const b = boss; b.t += dt; if (b.flash > 0) b.flash -= dt; if (b.act > 0) b.act -= dt;
      if (b.state === 'enter') { b.y += 60 * dt; if (b.y >= 90) { b.y = 90; b.state = 'fight'; } return; }
      if (b.state === 'dead') { b.dt = (b.dt || 0) + dt; if (Math.random() < dt * 20) { burst(b.x + (Math.random() - 0.5) * 120, b.y + (Math.random() - 0.5) * 60, 10, ['#ffffff', '#ffd23a', '#ff7a2a'], 120, 0.5, 2.4); SND.pop(); shake = 4; } if (b.dt > 1.8) zoneClear(); return; }
      if (b.state === 'transform') { b.tt -= dt; shake = 3; if (b.tt <= 0) b.state = 'fight'; return; }
      b.x = SW / 2 + Math.sin(b.t * 0.7) * 90;
      if (b.emit) {
        const e = b.emit; e.dur -= dt; e.acc = (e.acc || 0) - dt;
        if (e.acc <= 0) { e.acc = e.rate / DF.dens; if (e.k === 'spiral') { e.a += 0.32; for (let i = 0; i < e.arms; i++) shoot(b.x, b.y + 30, e.a + i * TAU / e.arms, 105, ZC2[zi], 3.8); } else { e.a += 0.09; const a = Math.PI / 2 + Math.sin(e.a * 3) * 1.1; shoot(b.x, b.y + 30, a, 170, ZC[zi], 4); } }
        if (e.dur <= 0) b.emit = null;
      }
      b.patT -= dt;
      if (b.patT <= 0 && !b.emit) { const list = BOSSPAT[zi][b.ph]; bossPattern(list[b.pat % list.length]); b.pat++; b.patT = (b.ph ? 1.5 : 1.9) / Math.sqrt(DF.dens); }
    }
    function hitBoss(d) {
      const b = boss; if (!b || b.state !== 'fight') return;
      b.hp -= d; b.flash = 0.05;
      if (!b.ph && b.hp <= b.max / 2) { b.ph = 1; b.state = 'transform'; b.tt = 1.2; clearBullets(true); b.emit = null; SND.big(); flash('rgba(255,80,80,.45)'); banner('⚡ 보스가 분노했어요! ⚡', 'boss', 1400); }
      if (b.hp <= 0) { b.hp = 0; b.state = 'dead'; b.emit = null; clearBullets(true); lasers = []; SND.big(); flash('rgba(255,255,255,.8)'); addScore(5000 + zi * 1000, b.x, b.y); }
    }
    function zoneClear() {
      boss = null; $('#skBoss').classList.remove('show');
      let txt = `구역 ${zi + 1} 돌파!`;
      if (noHit) { addScore(5000); txt += '<small>✨ 무피해 보너스 +5,000</small>'; }
      SND.clear(); banner(txt, 'good', 2400);
      if (zi >= 5) { later(() => finish(true), 2600); phase = 'end'; return; }
      phase = 'warp';
      later(() => { zi++; reached = Math.max(reached, zi + 1); zoneT = 0; waveT = 2.5; starT = 3; noHit = true; bg = AR.makeBg(zi); phase = 'fly'; bgm.play(AR.ZONES[zi].song); banner(`구역 ${zi + 1}<small>${AR.ZONES[zi].name} · ${AR.ZONES[zi].en}</small>`, 'stage', 2200); hud(); }, 2600);
    }

    // ----- 단어 별 -----
    function spawnWords() {
      if (!wq.length) wq = A.T().shuffle(P);
      const w = wq.shift(); const opts = A.T().shuffle([w, ...A.distractors(w, 2, P)]);
      wordSet = { w, left: opts.length };
      const xs = [70, 180, 290]; const off = (Math.random() - 0.5) * 30;
      opts.forEach((o, i) => stars.push({ x: xs[i] + off, y: -30 - i * 18, w: o, word: o.word, ok: o === w, seed: Math.random() * 6, vy: 42 }));
      $('#skMean').innerHTML = `<small>🎯 이 뜻의 단어 별을 먹어요</small>${esc(A.short(w))}`; $('#skMean').className = 'sk-mean show'; clearTimeout(wordCardT);
      // 2026-11-30 사용자: 단어가 나오면 발음을 읽어 줌 — 정답만 읽으면 답이 드러나니 세 단어를 왼쪽부터 차례로 (먹은 별은 건너뜀)
      const set = wordSet; opts.forEach((o, i) => later(() => { if (wordSet === set && stars.some((st) => st.w === o)) A.say(o); }, 300 + i * 1100));
    }
    function takeStar(s) {
      stars = stars.filter((x) => x !== s); const w = wordSet && wordSet.w;
      // 2026-11-29 사용자 요청: 먹은 단어를 읽어 주고, 위 카드에 그 단어와 뜻을 크게 보여 준다
      A.sayAfter(s.w);
      if (s.ok) {
        streak++; addScore(500 + streak * 50, s.x, s.y - 14, '#7dffb0'); SND.power();
        if (p.power < 5) p.power++;
        showWord(s.w, true, `⭐ 정답! 파워 P${p.power}`);
        if (streak % 3 === 0 && bombs < 5) { bombs++; later(() => banner('💥 폭탄 +1', 'good', 900), 900); }
        burst(s.x, s.y, 20, ['#ffe35a', '#ffffff', '#7dffb0'], 140, 0.6, 2);
      } else {
        streak = 0; p.power = Math.max(1, p.power - 1); A.sfx('bad'); if (w) missed.push(w);
        showWord(s.w, false, '✖ 다른 단어예요 · 파워 −1', w);
        burst(s.x, s.y, 12, ['#ff6a7a', '#ffffff'], 100, 0.5, 2);
      }
      endWordSet(true);
    }
    // 위 카드에 먹은 단어 + 뜻 (틀렸으면 정답도 함께)
    let wordCardT;
    function showWord(word, ok, head, answer) {
      const m = $('#skMean');
      m.innerHTML = `<small>${head}</small><span class="sk-w en">${esc(word.word)}</span> = ${esc(A.short(word))}${answer ? `<em>정답: <span class="en">${esc(answer.word)}</span> = ${esc(A.short(answer))}</em>` : ''}`;
      m.className = `sk-mean show ${ok ? 'ok' : 'bad'}`;
      clearTimeout(wordCardT); wordCardT = setTimeout(() => { if (!wordSet) m.className = 'sk-mean'; }, ok ? 2300 : 3000);
    }
    A.onStop(() => clearTimeout(wordCardT));
    function endWordSet(keepCard) { stars.forEach((s) => burst(s.x, s.y, 6, ['#ffe35a'], 40, 0.3)); stars = []; wordSet = null; if (!keepCard) $('#skMean').className = 'sk-mean'; starT = 5.5; hud(); }

    // ----- 갱신 -----
    function update(dt) {
      t += dt; scroll += dt * (phase === 'warp' ? 420 : 60); budget = Math.max(0, budget - dt * 25);
      if (shake > 0) shake = Math.max(0, shake - dt * 14); if (p.inv > 0) p.inv -= dt; if (magnetT > 0) magnetT -= dt; if (doubleT > 0) doubleT -= dt; if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }
      // 주인공 이동 (키보드)
      p.focus = p.focus || !!keys.shift; const spd = PL.speed * (p.focus ? 0.45 : 1);
      let dx = 0; let dy = 0; if (keys.arrowleft || keys.a) dx--; if (keys.arrowright || keys.d) dx++; if (keys.arrowup || keys.w) dy--; if (keys.arrowdown || keys.s) dy++;
      if (dx || dy) { const n = Math.hypot(dx, dy); p.x = clamp(p.x + dx / n * spd * dt, 10, SW - 10); p.y = clamp(p.y + dy / n * spd * dt, 30, SH - 16); p.bank = dx * 0.8; }
      p.bank *= Math.pow(0.02, dt); if (!keys.shift && !$('#skFocus').classList.contains('on')) p.focus = false;
      // 자동 사격
      p.fireT -= dt;
      if (p.fireT <= 0 && phase !== 'warp' && phase !== 'end') {
        p.fireT = 0.1; const pw = p.power; const v = 540; const col = PL.acc === '#ffffff' ? '#fff2a0' : '#9af0ff';
        const add = (ox, a) => shots.push({ x: p.x + ox, y: p.y - 14, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, col });
        if (pw === 1) add(0, 0); else if (pw === 2) { add(-5, 0); add(5, 0); } else if (pw === 3) { add(0, 0); add(-4, -0.2); add(4, 0.2); }
        else if (pw === 4) { add(-5, 0); add(5, 0); add(-8, -0.25); add(8, 0.25); } else { add(0, 0); add(-6, 0); add(6, 0); add(-9, -0.2); add(9, 0.2); add(-11, -0.38); add(11, 0.38); }
      }
      shots = shots.filter((s) => { s.x += s.vx * dt; s.y += s.vy * dt; if (s.y < -20 || s.x < -10 || s.x > SW + 10) return false;
        for (let i = 0; i < foes.length; i++) { const f = foes[i]; if (f.dead || f.delay > 0) continue; if (Math.abs(s.x - f.x) < f.r && Math.abs(s.y - f.y) < f.r) { hitFoe(f, PL.dmg); return false; } }
        if (boss && boss.state === 'fight' && Math.abs(s.x - boss.x) < 40 && s.y < boss.y + 40 && s.y > boss.y - 40) { hitBoss(PL.dmg * 0.6); if (Math.random() < 0.2) parts.push({ x: s.x, y: s.y, vx: (Math.random() - 0.5) * 60, vy: -30, life: 0.2, max: 0.2, col: '#ffffff', r: 1.2 }); return false; }
        return true; });
      // 구역 진행
      if (phase === 'fly') {
        zoneT += dt; waveT -= dt;
        if (waveT <= 0 && zoneT < 46) { formation(); waveT = (3.2 - zi * 0.15) / DF.dens; }
        if (zoneT >= 50 && foes.length === 0 && !wordSet) startBoss();
        if (kt === 'boss' && zoneT > 1 && !boss) { zoneT = 60; foes = []; }
      }
      if (phase === 'fly' || phase === 'boss') starT -= dt;   // 2026-11-29: 보스전에도 단어 별이 나오게
      if (starT <= 0 && !wordSet && (phase === 'fly' || phase === 'boss') && !(boss && boss.state !== 'fight')) spawnWords();
      foes.forEach((f) => updateFoe(f, dt)); foes = foes.filter((f) => !f.dead && !f.gone);
      if (boss) updateBoss(dt);
      // 적 총알·레이저
      const hr = PL.hit; let hit = false;
      bullets = bullets.filter((b) => {
        if (b.turn) { const a = Math.atan2(b.vy, b.vx) + b.turn * dt; const v = Math.hypot(b.vx, b.vy); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < -20 || b.x > SW + 20 || b.y < -40 || b.y > SH + 20) return false;
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < hr + b.r * 0.7) { hit = true; return false; }
        if (!b.g && d < hr + b.r + 13) { b.g = true; graze++; combo++; comboT = 1.2; addScore(10 + combo * 2); SND.graze(); parts.push({ x: (b.x + p.x) / 2, y: (b.y + p.y) / 2, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, life: 0.3, max: 0.3, col: '#ffe9a0', r: 1.4, glow: true }); }
        return true;
      });
      lasers = lasers.filter((L) => { L.t += dt; if (L.t > L.warn && L.t < L.life && Math.abs(p.x - L.x) < L.w / 2 + hr) hit = true; return L.t < L.life; });
      foes.forEach((f) => { if (!f.dead && !(f.delay > 0) && Math.hypot(f.x - p.x, f.y - p.y) < f.r * 0.8 + hr) hit = true; });
      if (hit) damage();
      // 단어 별
      stars.forEach((s) => { s.y += s.vy * dt; s.x += Math.sin(t * 1.5 + s.seed) * 14 * dt; if (Math.hypot(s.x - p.x, s.y - p.y) < 22) s.take = true; });
      const got = stars.find((s) => s.take); if (got) takeStar(got);
      if (wordSet && stars.length && stars.every((s) => s.y > SH + 30)) { if (wordSet.w) missed.push(wordSet.w); banner(`놓쳤어요<small>${esc(wordSet.w.word)} = ${esc(A.short(wordSet.w))}</small>`, 'bad', 1300); endWordSet(); }
      // 아이템·보석
      items = items.filter((it) => {
        it.y += 55 * dt; const d = Math.hypot(it.x - p.x, it.y - p.y);
        if (magnetT > 0 && d < 160) { it.x += (p.x - it.x) * dt * 4; it.y += (p.y - it.y) * dt * 4; }
        if (d < 20) { takeItem(it); return false; } return it.y < SH + 20;
      });
      gems = gems.filter((g) => {
        g.vy = Math.min(120, g.vy + 160 * dt); g.y += g.vy * dt; const d = Math.hypot(g.x - p.x, g.y - p.y);
        if (magnetT > 0 || d < 40 || g.mini) { const k = g.mini ? 6 : magnetT > 0 ? 6 : 3; g.x += (p.x - g.x) * dt * k; g.y += (p.y - g.y) * dt * k; }
        if (d < 14) { addScore(g.mini ? 5 : 50); SND.gem(); return false; } return g.y < SH + 20;
      });
      parts = parts.filter((q) => { q.life -= dt; if (!q.ring) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.97; q.vy *= 0.97; } return q.life > 0; });
      pops = pops.filter((q) => { q.life -= dt; q.y -= 24 * dt; return q.life > 0; });
    }
    function takeItem(it) {
      SND.item(); const at = (txt) => pops.push({ x: it.x, y: it.y - 12, txt, life: 1, col: '#ffffff' });
      if (it.k === 'shield') { p.shield = true; at('🛡 방패'); }
      else if (it.k === 'magnet') { magnetT = 10; at('🧲 자석'); }
      else if (it.k === 'double') { doubleT = 10; at('✖2 점수'); }
      else { lives = Math.min(PL.lives + 1, lives + 1); at('❤️ +1'); }
      hud();
    }
    function damage() {
      if (p.inv > 0 || over || kt === 'god' || kt === 'boss') return;
      noHit = false;
      if (p.shield) { p.shield = false; p.inv = 1.2; SND.item(); clearBullets(false); flash('rgba(110,247,255,.45)'); burst(p.x, p.y, 20, ['#6ff7ff', '#ffffff'], 120, 0.5, 2); hud(); return; }
      lives--; p.inv = 2.2; combo = 0; SND.hurt(); shake = 8; flash('rgba(255,40,60,.5)'); clearBullets(false);
      burst(p.x, p.y, 30, ['#ffffff', '#ff6a7a', '#ffd23a'], 160, 0.7, 2.2);
      if (lives <= 0) { gameOver(); return; }
      banner(`💔 맞았어요! 남은 ❤️ ${lives}`, 'bad', 1100); hud();
    }

    // ----- 그리기 -----
    function render() {
      c.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      const off = scroll % SH; c.drawImage(bg, 0, off - SH, SW, SH * 2);   // 배경이 아래로 흘러감(앞으로 나는 느낌)
      if (phase === 'warp') { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; for (let i = 0; i < 26; i++) { const x = (i * 37) % SW; const y = (i * 91 + scroll * 1.5) % SH; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 40); c.stroke(); } }
      AR.drawPlanet(c, zi, t, scroll);
      c.save(); if (shake > 0) c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      gems.forEach((g) => { c.fillStyle = g.mini ? '#fff2a0' : '#7dffd0'; c.save(); c.translate(g.x, g.y); c.rotate(t * 4); c.fillRect(-2.5, -2.5, 5, 5); c.restore(); });
      items.forEach((it) => AR.drawItem(c, it, t));
      foes.forEach((f) => { if (!(f.delay > 0)) AR.drawFoe(c, f, t, zi); });
      if (boss) AR.drawBoss(c, boss, t, zi);
      stars.forEach((s) => AR.drawWordStar(c, s, t));
      shots.forEach((s) => AR.drawShot(c, s));
      if (!over && !(p.inv > 0 && Math.floor(t * 18) % 2 === 0)) AR.drawPlane(c, planeKey, p.x, p.y, t, p.bank, 1);
      if (p.shield && !over) { c.strokeStyle = `rgba(110,247,255,${0.5 + Math.sin(t * 8) * 0.2})`; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, 22, 0, TAU); c.stroke(); }
      if (magnetT > 0 && !over) { c.strokeStyle = 'rgba(255,106,122,.25)'; c.setLineDash([4, 6]); c.beginPath(); c.arc(p.x, p.y, 40 + (t * 40) % 20, 0, TAU); c.stroke(); c.setLineDash([]); }
      if ((p.focus || bullets.length > 30) && !over) { AR.circle(c, p.x, p.y, PL.hit + 1.5, '#ffffff'); AR.circle(c, p.x, p.y, PL.hit, '#ff3a6a'); }
      lasers.forEach((L) => { if (L.t < L.warn) { c.fillStyle = `rgba(255,60,90,${0.25 + Math.sin(L.t * 30) * 0.15})`; c.fillRect(L.x - L.w / 2, 0, L.w, SH); c.fillStyle = 'rgba(255,60,90,.9)'; c.fillRect(L.x - 0.5, 0, 1, SH); } else { AR.glow(c, L.x, SH / 2, L.w * 2, ZC[zi], 0.5); c.fillStyle = 'rgba(255,255,255,.95)'; c.fillRect(L.x - L.w / 4, 0, L.w / 2, SH); c.fillStyle = ZC[zi]; c.globalAlpha = 0.6; c.fillRect(L.x - L.w / 2, 0, L.w, SH); c.globalAlpha = 1; } });
      bullets.forEach((b) => AR.drawBullet(c, b));
      parts.forEach((q) => { const a = clamp(q.life / q.max, 0, 1); if (q.ring) { c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 6 * a; c.beginPath(); c.arc(q.x, q.y, (1 - a) * 420, 0, TAU); c.stroke(); return; } if (q.glow) AR.glow(c, q.x, q.y, q.r * 4, q.col, a); else { c.globalAlpha = a; AR.circle(c, q.x, q.y, q.r, q.col); c.globalAlpha = 1; } });
      c.restore();
      pops.forEach((q) => { c.globalAlpha = clamp(q.life * 2, 0, 1); c.font = '900 12px "Fredoka", "Jua", sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(10,6,30,.9)'; c.strokeText(q.txt, q.x, q.y); c.fillStyle = q.col; c.fillText(q.txt, q.x, q.y); c.globalAlpha = 1; });
      if (combo >= 5) { c.font = '900 13px "Fredoka", sans-serif'; c.textAlign = 'right'; c.fillStyle = '#ffe9a0'; c.fillText(`스치기 ×${combo}`, SW - 8, SH - 10); }
    }

    // ----- 끝 -----
    function saveRec() { if (kt) return; const pr = prog(player); pr.reach = Math.max(pr.reach, reached); if (score > (pr.best || 0)) pr.best = score; const k = `${S.level}-sky-p${player}`; if (!(S.best[k] >= score)) S.best[k] = score; A.save(); }
    function gameOver() {
      over = true; bgm.stop(); SND.big(); saveRec();
      later(() => {
        const o = $('#skOver'); if (!o) return;
        o.innerHTML = `<div class="sk-panel over"><h3>GAME OVER</h3><p>구역 ${zi + 1} · ${esc(AR.ZONES[zi].name)}까지 · 점수 <b>${score.toLocaleString()}</b></p><p class="sk-tip">스치기 ${graze}번 · 놓친 단어 ${missed.length}개</p>
          <div class="q-row"><button class="q-pbtn" id="skRetry">🔁 구역 ${zi + 1}부터 다시</button><button class="q-pbtn ghost" id="skRes">결과·놓친 단어</button><button class="q-pbtn ghost" id="skHome">🚀 처음 화면</button></div></div>`;
        o.classList.add('show');
        $('#skRetry').onclick = () => play(player, planeKey, zi); $('#skRes').onclick = () => finish(false); $('#skHome').onclick = () => setup(A, player);
      }, 1000);
    }
    function finish(won) {
      over = true; saveRec();
      A.showResult('sky', { big: won ? '🌌 은하 중심 도착!' : `${score.toLocaleString()}점`, sub: `${esc(S.names[player])} · ${AR.PLANES[planeKey].name} · 구역 ${zi + 1}/6 · 스치기 ${graze}번`, score: kt ? null : score, missed, again: () => setup(A, player), againMissed: null });
    }

    // ----- 반복 -----
    let raf; let last = performance.now();
    function loop(ts) {
      raf = requestAnimationFrame(loop);
      try {
        const dt = Math.max(0, Math.min(0.05, (ts - last) / 1000)); last = ts;
        if (!paused && !over) update(dt); else if (over) { t += dt; parts = parts.filter((q) => { q.life -= dt; q.x += (q.vx || 0) * dt; q.y += (q.vy || 0) * dt; return q.life > 0; }); }
        render(); hud();
      } catch (err) { if (window.console) console.error(err); }
    }
    fit(); hud();
    raf = requestAnimationFrame(loop); A.onStop(() => cancelAnimationFrame(raf));
    banner(`구역 ${zi + 1}<small>${AR.ZONES[zi].name} · ${AR.ZONES[zi].en}</small>`, 'stage', 2200);
  }

  window.TWSky = { setup };
})();
