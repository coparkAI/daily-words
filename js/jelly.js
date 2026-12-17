/* 쌍둥이의 하루 영단어 — G-12 젤리 단어팡 엔진 (요구사항 19장, 2026-11-29)
   두 개짜리 젤리를 돌려 쌓고, 같은 색 4개가 붙으면 터지며 연쇄로 상대에게 방해 젤리를 보내는 낙하 퍼즐(자작).
   연쇄가 끝날 때 단어 문제(3초)를 맞히면 공격 2배. 모드: 컴퓨터 대전 6스테이지 · 쌍둥이 2인 · 혼자 끝없이.
   그림은 js/jelly-art.js (window.TWJellyArt). */
(() => {
  'use strict';
  const ART = () => window.TWJellyArt;
  let A = null;
  const OLDDEV = /OS 1[0-2]_/.test(navigator.userAgent);   // 옛 아이패드: 터짐 조각을 줄임 (요구사항 19.8 D6)
  const COLS = 6; const ROWS = 13;   // 0번 줄은 보이지 않는 줄
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const DX = [0, 1, 0, -1]; const DY = [-1, 0, 1, 0];   // 돌린 상태별 둘째 젤리 위치 (위·오른쪽·아래·왼쪽)
  const CP = [0, 8, 16, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448, 480, 512];
  const GB = (n) => (n <= 4 ? 0 : n >= 11 ? 10 : n - 3);
  const CB = [0, 0, 3, 6, 12, 24];
  // ---------- 조절값 한 곳 (요구사항 19.2 · 고도화 스펙 2장). 다른 코드는 숫자를 직접 쓰지 않고 여기서 읽는다 ----------
  const TUNE = {
    fall: { vs: 0.55, solo: 0.6, cpu: [0.6, 0.54, 0.48, 0.43, 0.38, 0.33], min: 0.12, soft: 14 },
    cpu: { sk: [0.25, 0.42, 0.58, 0.72, 0.85, 0.95], delay: [0.36, 0.28, 0.21, 0.16, 0.12, 0.09], acc: [0.4, 0.5, 0.6, 0.7, 0.8, 0.9] },
    quizSec: 3,
    squash: { amp: 0.9, k: 9, w: 26, dur: 0.45 },   // 내려앉을 때 납작 → 튀어 오름 (주된 눌림은 약 0.18초)
    spring: { kick: 0.95, k: 620, damp: 15, link: 260, max: 1.1 },   // 요구사항 28 P2: 젤리 스프링(눌림 값). 내려앉으면 kick, 같은 색 이웃끼리 link 로 출렁임이 번짐
    move: { slide: 30, rot: 22, tilt: 0.22 },       // 조각이 옆으로 미끄러지고 돌아가는 빠르기, 옆으로 밀 때 기울기(라디안)
    pop: { dur: 0.42, drops: 7, stars: 1 },
    fx: { perBoard: OLDDEV ? 120 : 240 },                          // 판마다 최대 파티클 (2판이면 240)
    shake: { base: 2, per: 1.5, max: 10, dur: 0.32, garbage: 6 },   // 흔들림 px = min(base + 연쇄 × per, max)
    cut: { short: 0.6, long: 1.0 },                 // 연쇄 컷인 시간(2~3연쇄 / 4연쇄 이상)
    danger: 9,                                      // 이 줄 이상 쌓이면 위기(배경이 붉게 숨쉼)
    // --- 2단계: 게임성 ---
    special: { rainbowAt: 3, bombAt: 5 },           // 단어 연속 정답 3번 → 무지개 젤리, 5번 → 폭탄 젤리
    gauge: { perChain: 12, perOk: 16, max: 100 },   // 필살기 게이지: 연쇄 1단 +12, 단어 정답 +16 (시뮬레이션으로 판당 1~3번 맞춤)
    sp: { rain: 6, frog: 8, king: 12, fog: 3, haste: 4, hasteMul: 1.5, cloud: 3, witch: 6, cpuWait: [1, 3] },   // 필살기 세기
    orb: { dur: 0.5, hop: 0.32 },                   // 공격 빛 구슬이 날아가는 시간(상대에게 / 내 예고와 부딪칠 때)
    reversal: 6,                                    // 이만큼 이상 쌓인 예고를 상쇄하고 되받아치면 「역전!」
    // --- 3단계: 단어 학습 ---
    word: { listenSec: 4, hardFrom: 2, retryGap: [3, 5], maxAsk: 3, recent: 8, stars: [1, 3, 5] },   // 듣기 문제 4초 · 듣기/첫 글자는 스테이지 3부터 · 틀린 단어 3~5문제 뒤 다시(한 판 최대 3번) · 맞힌 횟수 1/3/5 → 별 1/2/3
    lite: false,                                    // 가벼운 모드(떠다니는 배경 꾸밈 끔)
  };
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------- 소리 ----------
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
  const SND = {
    move: () => tone(700, 700, 0.03, 'square', 0.02),
    rot: () => tone(900, 1200, 0.05, 'triangle', 0.035),
    land: () => { tone(260, 140, 0.09, 'sine', 0.07); tone(520, 300, 0.05, 'triangle', 0.025); },
    // 연쇄 단계마다 음이 한 칸씩 올라감 (도레미파솔라시도…)
    pop: (n) => { const st = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][Math.min(11, n - 1)]; const f = 523 * Math.pow(2, st / 12); tone(f, f * 1.5, 0.16, 'square', 0.045); tone(f * 1.5, f * 2, 0.12, 'triangle', 0.04, 0.05); noise(0.12, 0.05, 2500, 'highpass'); },
    cut: (n) => { noise(0.3, 0.07, 1800, 'bandpass'); const base = 392 * Math.pow(2, Math.min(5, n - 2) * 2 / 12); [0, 4, 7, 12].forEach((iv, i) => { const f = base * Math.pow(2, iv / 12); tone(f, f, 0.14, 'square', 0.035, 0.05 + i * 0.06); }); },
    garbage: () => { tone(110, 40, 0.35, 'sine', 0.12); noise(0.25, 0.09, 400); },
    bomb: () => { noise(0.5, 0.16, 600); tone(180, 40, 0.5, 'sawtooth', 0.08); },
    special: () => { noise(0.4, 0.06, 2500, 'bandpass'); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f * 1.01, 0.12, 'square', 0.04, i * 0.05)); },
    ready: () => [784, 1175].forEach((f, i) => tone(f, f, 0.12, 'triangle', 0.05, i * 0.08)),
    streak: (n) => { const f = 660 * Math.pow(1.06, Math.min(10, n)); tone(f, f * 1.5, 0.12, 'triangle', 0.05); },
    clash: () => { noise(0.18, 0.08, 1800, 'bandpass'); tone(900, 300, 0.15, 'square', 0.035); },
    hitIn: () => tone(300, 160, 0.18, 'triangle', 0.05),
    win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.18, 'square', 0.05, i * 0.11)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.98, 0.25, 'triangle', 0.06, i * 0.18)),
  };
  function addSongs(S) {
    if (S.jl1) return;
    S.jl1 = { bpm: 152, wave: 'square', mel: [72, 0, 76, 79, 0, 79, 81, 79, 77, 0, 74, 77, 0, 77, 79, 77, 76, 0, 72, 76, 79, 84, 83, 81, 79, 77, 76, 74, 72, 0, 0, 0], bass: [48, 55, 53, 55, 52, 55, 50, 55], bw: 'triangle', mv: 0.045, pluck: true, hat: true };
    S.jl2 = { bpm: 160, wave: 'square', mel: [69, 72, 76, 72, 74, 77, 81, 77, 76, 79, 83, 79, 81, 0, 79, 0, 69, 72, 76, 72, 74, 77, 81, 84, 83, 81, 79, 77, 76, 0, 0, 0], bass: [45, 45, 50, 50, 52, 52, 45, 45], bw: 'triangle', mv: 0.04, drum: true };
    S.jlboss = { bpm: 172, wave: 'sawtooth', mel: [62, 0, 65, 69, 0, 68, 69, 0, 62, 0, 65, 70, 0, 69, 67, 0, 60, 0, 64, 67, 0, 66, 67, 0, 69, 0, 72, 74, 0, 72, 70, 69], bass: [38, 38, 41, 41, 36, 36, 40, 40], bw: 'square', mv: 0.035, drum: true };
  }

  // ---------- 판 계산 (그리기와 따로, 컴퓨터 생각에도 씀) ----------
  const newGrid = () => { const g = []; for (let y = 0; y < ROWS; y++) { g.push([]); for (let x = 0; x < COLS; x++) g[y].push(null); } return g; };
  const cloneGrid = (g) => g.map((row) => row.map((c) => (c ? { c: c.c } : null)));
  function gravity(g) {   // 아래로 떨어뜨리고 움직인 칸 목록 반환
    const moves = [];
    for (let x = 0; x < COLS; x++) { let w = ROWS - 1; for (let y = ROWS - 1; y >= 0; y--) { const c = g[y][x]; if (c) { if (w !== y) { g[w][x] = c; g[y][x] = null; moves.push({ x, from: y, to: w }); } w--; } } }
    return moves;
  }
  function findGroups(g) {
    const seen = newGrid(); const groups = [];
    for (let y = 1; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const c = g[y][x]; if (!c || c.c < 0 || seen[y][x]) continue;
      const st = [[x, y]]; const cells = []; seen[y][x] = 1;
      while (st.length) { const [cx, cy] = st.pop(); cells.push([cx, cy]); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = cx + dx; const ny = cy + dy; if (nx < 0 || nx >= COLS || ny < 1 || ny >= ROWS || seen[ny][nx]) return; const n = g[ny][nx]; if (n && n.c === c.c) { seen[ny][nx] = 1; st.push([nx, ny]); } }); }
      if (cells.length >= 4) groups.push({ c: c.c, cells });
    }
    return groups;
  }
  function popInfo(g, groups) {   // 터질 칸(+옆 방해 젤리)과 점수 배율 요소
    const set = {}; let n = 0; const cols = {}; let gb = 0;
    groups.forEach((gr) => { cols[gr.c] = 1; gb += GB(gr.cells.length); gr.cells.forEach(([x, y]) => { set[`${x},${y}`] = 1; n++; }); });
    const garb = [];
    Object.keys(set).forEach((k) => { const [x, y] = k.split(',').map(Number); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx; const ny = y + dy; if (nx < 0 || nx >= COLS || ny < 1 || ny >= ROWS) return; const c = g[ny][nx]; if (c && c.c === -1 && !set[`${nx},${ny}`]) { set[`${nx},${ny}`] = 1; garb.push([nx, ny]); } }); });
    return { set, n, colors: Object.keys(cols).length, gb };
  }
  function stepScore(chain, info) { return 10 * info.n * clamp(CP[Math.min(chain - 1, CP.length - 1)] + CB[info.colors] + info.gb, 1, 999); }
  function simulate(g) {   // 연쇄를 끝까지 돌려 {chain, score}
    let chain = 0; let score = 0;
    for (;;) { const gr = findGroups(g); if (!gr.length) break; chain++; const info = popInfo(g, gr); score += stepScore(chain, info); Object.keys(info.set).forEach((k) => { const [x, y] = k.split(',').map(Number); g[y][x] = null; }); gravity(g); }
    return { chain, score };
  }
  const colHeight = (g, x) => { for (let y = 0; y < ROWS; y++) if (g[y][x]) return ROWS - y; return 0; };

  // ---------- 컴퓨터 생각 (순수 함수: node 에서도 검사) ----------
  // 놓을 자리(x, 돌림 r)를 모두 해 보고 점수가 가장 높은 곳. SK(0~1): 높을수록 큰 연쇄를 노리고 실수가 적음
  function placePair(g, x, r, a, b) {   // 맨 위에서 떨어뜨린 결과 판 (불가능하면 null)
    const cx = x + DX[r]; if (cx < 0 || cx >= COLS) return null;
    if (colHeight(g, x) >= ROWS - 1 || colHeight(g, cx) >= ROWS - (cx === x ? 2 : 1)) return null;
    const ng = cloneGrid(g);
    if (r === 0) { ng[1][x] = { c: a }; ng[0][x] = { c: b }; }
    else if (r === 2) { ng[0][x] = { c: a }; ng[1][x] = { c: b }; }
    else { if (ng[1][x] || ng[1][cx]) return null; ng[1][x] = { c: a }; ng[1][cx] = { c: b }; }
    gravity(ng); return ng;
  }
  function reachable(g, x, r) {   // 셋째 칸에서 x 까지 맨 윗줄이 비어 있어야 옮길 수 있음
    const cx = x + DX[r]; const lo = Math.min(2, x, cx); const hi = Math.max(2, x, cx);
    for (let xx = lo; xx <= hi; xx++) if (g[1][xx] || g[2][xx]) return false;
    return true;
  }
  function boardShape(g) {
    let adj = 0; let groups = 0; const seen = newGrid();
    for (let y = 1; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const cl = g[y][x]; if (!cl || cl.c < 0 || seen[y][x]) continue;
      let n = 0; const st = [[x, y]]; seen[y][x] = 1;
      while (st.length) { const [px, py] = st.pop(); n++; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = px + dx; const ny = py + dy; if (nx < 0 || nx >= COLS || ny < 1 || ny >= ROWS || seen[ny][nx]) return; const q = g[ny][nx]; if (q && q.c === cl.c) { seen[ny][nx] = 1; st.push([nx, ny]); } }); }
      adj += n * n; groups++;
    }
    return { adj, groups };
  }
  function chainPotential(g, nColors) {   // 다음에 한 색 두 개를 어디 놓으면 몇 연쇄가 나는지 (가장 큰 값)
    let best = 0;
    for (let c = 0; c < nColors; c++) for (let x = 0; x < COLS; x++) { const ng = placePair(g, x, 0, c, c); if (!ng) continue; const s = simulate(ng); if (s.chain > best) best = s.chain; }
    return best;
  }
  function planPure(g, a, b, SK, rnd, nColors) {
    let best = null; const nc = nColors || 5;
    for (let r = 0; r < 4; r++) for (let x = 0; x < COLS; x++) {
      if (!reachable(g, x, r)) continue;
      const ng = placePair(g, x, r, a, b); if (!ng) continue;
      const sim = simulate(ng);   // ng 는 연쇄 뒤 모습으로 바뀜
      const hs = [0, 1, 2, 3, 4, 5].map((xx) => colHeight(ng, xx)); const hmax = Math.max(...hs); const total = hs.reduce((p, q) => p + q, 0);
      const danger = hmax >= 9 || hs[2] >= 8;
      const shape = boardShape(ng);
      let H = shape.adj * (1 + SK * 2) - total * 1.5 - hmax * 3 - (hs[2] >= 10 ? 5000 : hs[2] >= 8 ? 300 : 0);
      if (sim.chain > 0) {
        if (danger || SK < 0.5) H += sim.score * 0.5 + 40;                 // 약한 상대·위기: 터질 수 있으면 터뜨림
        else if (sim.chain >= 2 || sim.score >= 600) H += sim.score * (0.6 + SK);   // 큰 연쇄는 좋음
        else H -= 30 * SK;                                                    // 잘하는 상대는 작은 터짐을 아껴 둠
      }
      if (SK >= 0.55 && !danger) H += chainPotential(ng, nc) * 45 * SK;   // 앞으로 큰 연쇄가 될 모양을 좋아함
      H += rnd() * 120 * (1 - SK);                                         // 약한 상대는 실수가 많음
      if (!best || H > best.H) best = { x, r, H };
    }
    return best;
  }

  // ---------- 저장 ----------
  const JT = () => (/[?&]jltest=(\w+)/.exec(location.search) || [])[1] || null;   // 확인용: fast(컴퓨터 빠르게) · all(스테이지 모두). 기록 저장 안 함
  const QP = (k) => { const m = new RegExp(`[?&]${k}=(\\w+)`).exec(location.search); return m ? m[1] : null; };   // 확인용: seed=N(같은 판 재현) · shot=1(한 장면씩 넘기기) · perf=1(프레임 시간 재기)
  function prog(p) { const S = A.S; S.jelly = S.jelly || {}; const k = `${S.level}-p${p}`; S.jelly[k] = S.jelly[k] || { stage: 0, best: 0, chain: 0 }; return S.jelly[k]; }
  const OPP = ['mush', 'cloud', 'frog', 'witch', 'robot', 'king'];
  const tmpDex = {};
  function dexOf(p) { if (JT()) { tmpDex[p] = tmpDex[p] || {}; return tmpDex[p]; } const S = A.S; S.jellyDex = S.jellyDex || {}; const k = `${S.level}-p${p}`; S.jellyDex[k] = S.jellyDex[k] || {}; return S.jellyDex[k]; }
  const starsOf = (n) => { const st = TUNE.word.stars; return n >= st[2] ? 3 : n >= st[1] ? 2 : n >= st[0] ? 1 : 0; };

  // =========================================================
  // 시작 화면
  // =========================================================
  function setup(api, player) {
    A = api; addSongs(A.BGM_SONGS); A.stop(); A.setTheme();
    const S = A.S; const esc = A.esc; const AR = ART();
    let who = player != null ? player : (S.jellyWho || 0); let mode = S.jellyMode || 'cpu';
    const draw = () => {
      const pr = prog(who); const canStage = JT() ? 5 : Math.min(5, pr.stage);
      A.app().innerHTML = `
        ${A.topBar('🍬 젤리 단어팡')}
        <div class="jls">
          <div class="jls-faces">${['mush', 'cloud', 'frog', 'witch', 'robot', 'king'].map((k, i) => `<img src="${AR.faceIcon(k, i === 5 ? 4 : 1)}" alt="" style="animation-delay:${i * 0.15}s">`).join('')}</div>
          <h2 class="jls-title">젤리 단어팡</h2>
          <p class="jls-desc">떨어지는 젤리 두 개를 돌려 쌓아요. <b>같은 색 4개</b>가 붙으면 팡! 연쇄로 상대에게 방해 젤리를 보내요. 터질 때 나오는 <b>단어 문제</b>를 맞히면 공격이 <b>2배</b>!</p>
          <div class="jls-modes">
            <button class="jls-mode ${mode === 'cpu' ? 'on' : ''}" data-m="cpu"><b>🤖 컴퓨터 대전</b><small>상대 6명을 차례로</small></button>
            <button class="jls-mode ${mode === 'vs' ? 'on' : ''}" data-m="vs"><b>👬 쌍둥이 대결</b><small>${esc(S.names[0])} vs ${esc(S.names[1])}</small></button>
            <button class="jls-mode ${mode === 'solo' ? 'on' : ''}" data-m="solo"><b>♾️ 혼자 끝없이</b><small>최고 점수 도전</small></button>
          </div>
          ${mode !== 'vs' ? `<div class="jls-row"><span>누가 할까요?</span>${[0, 1].map((p) => `<button class="jls-who ${p === who ? 'on' : ''}" data-p="${p}">${p ? '🔵' : '🔴'} ${esc(S.names[p])}</button>`).join('')}</div>` : '<p class="jls-tip">태블릿을 가로로 눕혀 왼쪽은 형, 오른쪽은 동생! 각자 자기 쪽 버튼으로 해요.</p>'}
          ${mode === 'cpu' && canStage > 0 ? `<div class="jls-row"><span>시작 스테이지</span>${OPP.map((k, i) => `<button class="jls-st" data-s="${i}" ${i > canStage ? 'disabled' : ''}>${i + 1}</button>`).join('')}</div>` : ''}
          <button class="jls-start" id="jlStart">시작!</button>
          <button class="jls-dexbtn" id="jlDexBtn">📖 단어 도감 보기</button>
          <div class="jls-dex" id="jlDexP"></div>
          <p class="pool-count">${esc(A.level().name)} · ${esc(A.rangeLabel())} · ${A.DIFFS[S.diff]} · 🏆 ${esc(S.names[who])}: 이긴 스테이지 ${pr.stage} · 최고 ${pr.best.toLocaleString()}점 · 최대 ${pr.chain}연쇄</p>
        </div>`;
      A.bindQuit(false);
      const $$ = (q) => [...A.app().querySelectorAll(q)];
      $$('.jls-mode').forEach((b) => (b.onclick = () => { mode = b.dataset.m; S.jellyMode = mode; A.save(); draw(); }));
      $$('.jls-who').forEach((b) => (b.onclick = () => { who = +b.dataset.p; S.jellyWho = who; A.save(); draw(); }));
      $$('.jls-st').forEach((b) => (b.onclick = () => play(mode, who, +b.dataset.s)));
      A.app().querySelector('#jlStart').onclick = () => play(mode, who, 0);
      A.app().querySelector('#jlDexBtn').onclick = () => showDex(mode === 'vs' ? 0 : who);
    };
    // 단어 도감: 지금 범위의 단어 중 한 번이라도 맞힌 단어를 별과 함께. 누르면 읽어 줌
    function showDex(p) {
      const box = A.app().querySelector('#jlDexP'); const dx = dexOf(p); const pool = A.pool();
      const got = pool.filter((w) => dx[w.word] > 0).map((w) => ({ w, n: dx[w.word], st: starsOf(dx[w.word]) })).sort((a, b) => b.n - a.n || a.w.word.localeCompare(b.w.word));
      const cnt = [3, 2, 1].map((k) => got.filter((g) => g.st === k).length);
      box.innerHTML = `<div class="jd-head"><b>📖 ${esc(S.names[p])}의 단어 도감</b><span>${esc(A.level().name)} · ${esc(A.rangeLabel())}</span>
          <div class="jd-who">${[0, 1].map((q) => `<button class="jd-p ${q === p ? 'on' : ''}" data-p="${q}">${q ? '🔵' : '🔴'} ${esc(S.names[q])}</button>`).join('')}<button class="jd-x" id="jdX">✕</button></div></div>
        <p class="jd-sum">🎉 단어 <b>${got.length}</b>개 모았어요!</p>
        <p class="jd-stars"><span>★★★ <b>${cnt[0]}</b>개</span><span>★★ <b>${cnt[1]}</b>개</span><span>★ <b>${cnt[2]}</b>개</span></p>
        ${(() => { const goal = [10, 20, 50, 100, 200, 400, 800, 1600].find((g) => g > got.length) || pool.length; return `<div class="jd-bar"><i style="width:${Math.max(3, Math.round(got.length / goal * 100))}%"></i><span>다음 목표 ${got.length} / ${goal}개</span></div>`; })()}
        <p class="jd-tip">한 단어를 1번 맞히면 ★, 3번 ★★, 5번 ★★★</p>
        <div class="jd-list">${got.length ? got.map((g, i) => `<button class="jd-chip s${g.st}" data-i="${i}"><span class="en">${esc(g.w.word)}</span><small>${esc(A.short(g.w))}</small><i>${'★'.repeat(g.st)}${'☆'.repeat(3 - g.st)}</i></button>`).join('') : '<p class="jd-empty">아직 맞힌 단어가 없어요. 젤리를 터뜨리고 단어 문제를 맞혀 보세요!</p>'}</div>`;
      box.classList.add('show');
      box.querySelectorAll('.jd-chip').forEach((bt) => (bt.onclick = () => A.say(got[+bt.dataset.i].w)));
      box.querySelectorAll('.jd-p').forEach((bt) => (bt.onclick = () => showDex(+bt.dataset.p)));
      box.querySelector('#jdX').onclick = () => box.classList.remove('show');
    }
    draw();
  }

  // =========================================================
  // 게임
  // =========================================================
  function play(mode, player, stage, wins) {
    A.stop(); A.setTheme();
    const AR = ART(); const S = A.S; const esc = A.esc; const jt = JT();
    const seedQ = QP('seed'); if (seedQ != null) { const oldR = Math.random; Math.random = rng(+seedQ * 7919 + 13); A.onStop(() => { Math.random = oldR; }); }
    const manual = QP('shot') === '1'; const perfOn = QP('perf') === '1';
    const P = A.pool(); let wq = A.T().shuffle(P);
    const solo = mode === 'solo'; const vs = mode === 'vs';
    const nColors = S.diff === 'easy' ? 4 : S.diff === 'hard' ? 5 : (mode === 'cpu' && stage >= 3) ? 5 : 4;
    const seed = seedQ != null ? +seedQ : Math.floor(Math.random() * 1e9); const seqR = rng(seed); const SEQ = [];
    const pairAt = (i) => { while (SEQ.length <= i) SEQ.push([Math.floor(seqR() * nColors), Math.floor(seqR() * nColors)]); return SEQ[i]; };
    const baseFall = vs ? TUNE.fall.vs : solo ? TUNE.fall.solo : TUNE.fall.cpu[stage];
    const SK = TUNE.cpu.sk[stage] || 0.5;
    const cpuDelay = jt === 'fast' ? 0.04 : TUNE.cpu.delay[stage] || 0.2;
    const cpuAcc = TUNE.cpu.acc[stage] || 0.6;
    const FX = window.TWJellyFx; const theme = mode === 'cpu' ? OPP[stage] : 'candy'; let bg = null;
    const missed = []; wins = wins || [0, 0];

    A.app().innerHTML = `
      <div class="jl-wrap" id="jlWrap">
        ${A.topBar(`🍬 젤리 단어팡 · ${solo ? '혼자 끝없이' : vs ? '쌍둥이 대결' : `STAGE ${stage + 1}`}`, '<button class="btn ghost small" id="jlMusic">🎵</button><button class="btn ghost small" id="jlPause">⏸</button>')}
        <div class="jl-stage" id="jlStage">
          <canvas id="jlCv"></canvas>
          <div class="jl-quiz" id="jlQ0"></div><div class="jl-quiz" id="jlQ1"></div>
          <div class="jl-pad" id="jlPad0"><button data-a="L">◀</button><button data-a="R">▶</button><button data-a="T">↻</button><button data-a="D">▼</button><button data-a="S" class="jl-sp">⚡</button></div>
          <div class="jl-pad" id="jlPad1"><button data-a="L">◀</button><button data-a="R">▶</button><button data-a="T">↻</button><button data-a="D">▼</button><button data-a="S" class="jl-sp">⚡</button></div>
          <div class="jl-over" id="jlOver"></div>
        </div>
      </div>`;
    A.bindQuit(); A.fullScreen();
    const $ = (q) => A.app().querySelector(q);
    const cv = $('#jlCv'); const c = cv.getContext('2d'); const stg = $('#jlStage');

    // ----- 판 -----
    function makeBoard(side, ctrl, key) {
      return { side, ctrl, key, grid: newGrid(), cur: null, seqI: 0, state: 'wait', t: 0, chain: 0, chainScore: 0, pending: 0, score: 0, maxChain: 0, dead: false,
        anims: [], pops: null, fx: [], parts: FX.makeParts(TUNE.fx.perBoard), shout: null, cut: null, quiz: null, face: 0, faceT: 0, faceShown: 0, facePrev: 0, faceFade: 1, lockT: 0, fallT: 0, soft: false, plan: null, aiT: 0, shake: 0, shakeAmp: 0, zT: 2, held: [],
        streak: 0, special: null, gauge: 0, qn: 0, retry: [], asked: {}, log: [], recent: [], gaugeShow: 0, spT: -1, hasteT: 0, fogT: 0, toCloud: 0,
        sk: SK, delay: cpuDelay, acc: cpuAcc, stats: { specials: 0, rainbows: 0, bombs: 0, bombCleared: 0, reversals: 0, quizOk: 0, quiz: 0 } };
    }
    const boards = solo ? [makeBoard(0, 'human', player ? 'dong' : 'hyung')]
      : vs ? [makeBoard(0, 'human', 'hyung'), makeBoard(1, 'human', 'dong')]
        : [makeBoard(0, 'human', player ? 'dong' : 'hyung'), makeBoard(1, 'cpu', OPP[stage])];
    if (jt === 'auto') {   // 확인용: 컴퓨터끼리 대결. lsk=N 이면 왼쪽 컴퓨터는 스테이지 N+1 의 실력
      const b0 = boards[0]; b0.ctrl = 'cpu'; const lsk = QP('lsk');
      if (lsk != null && boards.length > 1) { const i = clamp(+lsk, 0, 5); b0.sk = TUNE.cpu.sk[i]; b0.delay = TUNE.cpu.delay[i]; b0.acc = TUNE.cpu.acc[i]; }
    }
    const other = (b) => (boards.length > 1 ? boards[1 - b.side] : null);
    let t = 0; let paused = false; let over = false; let started = false; let speedUp = 1;

    // ----- 화면 배치 -----
    let L = {};
    function fit() {
      const wrap = $('#jlWrap'); if (!wrap) return;
      wrap.style.height = `${Math.max(380, window.innerHeight - wrap.getBoundingClientRect().top - 4)}px`;
      const W = stg.clientWidth; const H = stg.clientHeight; const padH = 74;
      const nb = boards.length; const unitsW = nb === 2 ? COLS * 2 + 4.4 : COLS + 4.4; const unitsH = 12 + 2.2;
      const s = Math.floor(Math.min((W - 16) / unitsW, (H - padH - 10) / unitsH));
      const totalW = s * unitsW; const ox = Math.floor((W - totalW) / 2); const oy = Math.floor(s * 1.3);
      const bx = nb === 2 ? [ox, ox + s * (COLS + 4.4)] : [ox];
      L = { s, W, H, bx, by: oy, cx: nb === 2 ? ox + s * COLS : ox + s * COLS, cw: s * 4.4 };
      const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = `${W}px`; cv.style.height = `${H}px`; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      bg = FX.makeBg(theme, W, H, stage + 3);
      boards.forEach((b, i) => {
        const q = $(`#jlQ${i}`); q.style.left = `${bx[i]}px`; q.style.width = `${s * COLS}px`; q.style.fontSize = `${clamp(Math.round(s * 0.5), 16, 22)}px`; q.style.top = `${oy + s * 0.3}px`;
        const pad = $(`#jlPad${i}`); pad.style.display = b.ctrl === 'human' ? '' : 'none'; pad.style.left = `${bx[i]}px`; pad.style.width = `${s * COLS}px`; pad.style.top = `${oy + s * 12 + 8}px`;
      });
      if (boards.length === 1) $('#jlPad1').style.display = 'none';
    }
    fit(); window.addEventListener('resize', fit); A.onStop(() => window.removeEventListener('resize', fit));
    // 확인용: ?jltest=tune — 화면 구석에 주요 조절값 슬라이더 (사람이 손으로 맞춰 봄, 저장 안 함)
    if (jt === 'tune') {
      const SL = [['착지 눌림', TUNE.squash, 'amp', 0, 1.6, 0.05], ['흔들림 기본', TUNE.shake, 'base', 0, 8, 0.5], ['흔들림/연쇄', TUNE.shake, 'per', 0, 4, 0.25], ['컷인(초)', TUNE.cut, 'short', 0.3, 1.5, 0.05], ['터짐 방울', TUNE.pop, 'drops', 0, 14, 1], ['미끄러짐', TUNE.move, 'slide', 5, 60, 1], ['떨어짐 간격', TUNE.fall, 'solo', 0.2, 1, 0.02], ['게이지/연쇄', TUNE.gauge, 'perChain', 0, 40, 1], ['게이지/정답', TUNE.gauge, 'perOk', 0, 50, 1]];
      const box = document.createElement('div'); box.className = 'jl-tune';
      box.innerHTML = SL.map(([lab, , k, mn, mx, st], i) => `<label>${lab} <b id="jlTv${i}"></b><input type="range" min="${mn}" max="${mx}" step="${st}" data-i="${i}"></label>`).join('') + '<label><input type="checkbox" id="jlLite"> 가벼운 모드</label>';
      stg.appendChild(box);
      box.querySelectorAll('input[type=range]').forEach((inp) => { const [, o, k] = SL[+inp.dataset.i]; inp.value = o[k]; $(`#jlTv${inp.dataset.i}`).textContent = o[k]; inp.oninput = () => { o[k] = +inp.value; $(`#jlTv${inp.dataset.i}`).textContent = inp.value; }; });
      $('#jlLite').onchange = (e) => { TUNE.lite = e.target.checked; };
      ['pointerdown', 'touchstart'].forEach((n) => box.addEventListener(n, (e) => e.stopPropagation()));
    }

    // ----- 배경음 -----
    const bgm = A.makeBgm(); A.onStop(() => bgm.dispose()); bgm.play(mode === 'cpu' && stage === 5 ? 'jlboss' : mode === 'cpu' && stage >= 3 ? 'jl2' : 'jl1');
    const musicBtn = () => $('#jlMusic').classList.toggle('off', !bgm.on);
    $('#jlMusic').onclick = () => { bgm.setOn(!bgm.on); musicBtn(); }; musicBtn();
    const timers = []; const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    A.onStop(() => timers.forEach(clearTimeout));
    const gTimers = []; const gLater = (fn, sec) => gTimers.push({ fn, at: t + sec });   // 게임 시간 기준(멈춤 동안 안 흐름)

    // ----- 조각 움직이기 -----
    const cellFree = (b, x, y) => x >= 0 && x < COLS && y < ROWS && (y < 0 || !b.grid[y][x]);
    const canPlace = (b, x, y, r) => cellFree(b, x, y) && cellFree(b, x + DX[r], y + DY[r]);
    function spawn(b) {
      if (b.grid[1][2]) { die(b); return; }   // 셋째 칸 꼭대기가 막히면 끝
      const [ca, cb] = pairAt(b.seqI++); b.cur = { x: 2, y: 1, r: 0, a: ca, b: cb, vx: 2, va: ANG[0], tilt: 0, sa: b.special }; b.special = null; b.state = 'fall'; b.fallT = fallInt(b); b.lockT = 0; b.plan = null; b.aiT = b.delay;
      if (b.ctrl === 'cpu') b.soft = false;   // 버그 수정: 컴퓨터의 빨리 내리기가 다음 조각까지 이어져 자리를 잡기 전에 떨어지던 문제
      if (!canPlace(b, 2, 1, 0)) { die(b); }
    }
    const fallInt = (b) => Math.max(TUNE.fall.min, baseFall / speedUp / (b && b.hasteT > 0 ? TUNE.sp.hasteMul : 1));
    const ANG = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];   // 돌린 상태별 둘째 젤리 방향(그리기용)
    // 요구사항 28 P2: 젤리 스프링 — 눌림 sq(+ 납작, - 길쭉)와 속도 sv. 같은 색 이웃(위아래·양옆)과 이어져 출렁임이 번짐. 옛 아이패드는 이웃 번짐 없음
    function springStep(b, dt) {
      const P = TUNE.spring; const n = dt > 1 / 45 ? 3 : 2; const h = dt / n; const g = b.grid;
      for (let it = 0; it < n; it++) for (let y = 1; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const cl = g[y][x]; if (!cl || (cl.sq == null && cl.sv == null)) continue; let sq = cl.sq || 0; const sv = cl.sv || 0;
        let a = -P.k * sq - P.damp * sv;
        if (!OLDDEV && cl.c >= 0) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const q = g[y + dy] && g[y + dy][x + dx]; if (q && q.c === cl.c) a += P.link * ((q.sq || 0) - sq); });
        cl.sv = sv + a * h; sq += cl.sv * h; cl.sq = Math.max(-P.max * 0.6, Math.min(P.max, sq));
        if (Math.abs(cl.sq) < 0.002 && Math.abs(cl.sv) < 0.02) { cl.sq = 0; cl.sv = 0; }
      }
    }
    const sqv = (lt) => (lt == null || lt >= TUNE.squash.dur ? 0 : TUNE.squash.amp * Math.exp(-TUNE.squash.k * lt) * Math.cos(TUNE.squash.w * lt));
    function act(b, a) {
      if (b.state !== 'fall' || !b.cur || paused || over || frozen) return false;
      const k = b.cur;
      if (a === 'L' || a === 'R') { const d = a === 'L' ? -1 : 1; if (canPlace(b, k.x + d, k.y, k.r)) { k.x += d; k.tilt = d * TUNE.move.tilt; b.lockT = 0; SND.move(); return true; } return false; }
      if (a === 'T' || a === 'U') {
        const nr = (k.r + (a === 'T' ? 1 : 3)) % 4;
        if (canPlace(b, k.x, k.y, nr)) { k.r = nr; SND.rot(); b.lockT = 0; return true; }
        const kx = k.x - DX[nr]; const ky = k.y - Math.max(0, DY[nr]);   // 벽·바닥에서 밀어내기
        if (canPlace(b, kx, ky, nr)) { k.x = kx; k.y = ky; k.r = nr; SND.rot(); return true; }
        const fr = (k.r + 2) % 4; if (canPlace(b, k.x, k.y, fr) && DY[fr] <= 0) { k.r = fr; SND.rot(); return true; }   // 좁은 곳: 반 바퀴
        return false;
      }
      if (a === 'D') { b.soft = true; return true; }
      return false;
    }
    function lock(b) {
      const k = b.cur; b.cur = null; SND.land();
      const cells = [[k.x, k.y, k.a], [k.x + DX[k.r], k.y + DY[k.r], k.b]];
      cells.forEach(([x, y, col], i) => { if (y < 0) return; const sp = i === 0 ? k.sa : null; b.grid[y][x] = sp === 'rainbow' ? { c: -3, sp, lt: 0 } : sp === 'bomb' ? { c: col, sp, lt: 0 } : { c: col, lt: 0 }; });
      settle(b, 'check');
    }
    function settle(b, next) {
      const moves = gravity(b.grid);
      b.anims = moves.map((m) => ({ x: m.x, from: m.from, to: m.to, p: 0 }));
      b.next = next; b.state = 'settle';
      if (!moves.length) afterSettle(b);
    }
    function afterSettle(b) {
      let garbLanded = 0;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const cl = b.grid[y][x]; if (!cl || !b.anims.some((a) => a.x === x && a.to === y)) continue;
        cl.lt = 0; if (cl.c === -1 && y >= 1 && garbLanded++ < 12) { const s = L.s; b.parts.dust((x + 0.5) * s, (y - 1 + 0.95) * s, s); b.parts.dust((x + 0.5) * s, (y - 1 + 0.95) * s, s); }
      }
      if (b.anims.length) SND.land();
      b.anims = [];
      if (b.next === 'check') check(b); else spawn(b);
    }
    // 무지개 젤리: 닿아 있는 색 중 가장 큰 덩어리의 색이 됨 (아무 데도 안 닿으면 그대로)
    function resolveRainbow(b) {
      for (let y = 1; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const cl = b.grid[y][x]; if (!cl || cl.sp !== 'rainbow') continue; let best = -1; let bestN = 0;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx; const ny = y + dy; if (nx < 0 || nx >= COLS || ny < 1 || ny >= ROWS) return; const q = b.grid[ny][nx]; if (!q || q.c < 0) return; const n = groupSize(b.grid, nx, ny); if (n > bestN) { bestN = n; best = q.c; } });
        if (best >= 0) { cl.c = best; cl.sp = null; cl.lt = 0; const s = L.s; for (let i = 0; i < 3; i++) b.parts.star((x + 0.5) * s, (y - 1 + 0.5) * s, s); }
      }
    }
    function groupSize(g, x, y) { const c0 = g[y][x].c; const seen = {}; const st = [[x, y]]; let n = 0; seen[`${x},${y}`] = 1; while (st.length) { const [px, py] = st.pop(); n++; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = px + dx; const ny = py + dy; const k = `${nx},${ny}`; if (nx < 0 || nx >= COLS || ny < 1 || ny >= ROWS || seen[k]) return; const q = g[ny][nx]; if (q && q.c === c0) { seen[k] = 1; st.push([nx, ny]); } }); } return n; }
    function check(b) {
      resolveRainbow(b);
      const groups = findGroups(b.grid);
      if (groups.length) {
        b.chain++; const info = popInfo(b.grid, groups); const sc = stepScore(b.chain, info);
        // 폭탄 젤리: 둘레 1칸의 방해 젤리도 모두 지우고, 그 수만큼 더 보냄
        let bombN = 0; const bombAt = [];
        Object.keys(info.set).forEach((k) => { const [x, y] = k.split(',').map(Number); const cl = b.grid[y][x]; if (!cl || cl.sp !== 'bomb') return; bombAt.push([x, y]); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx; const ny = y + dy; const kk = `${nx},${ny}`; if (nx < 0 || nx >= COLS || ny < 1 || ny >= ROWS || info.set[kk]) continue; const q = b.grid[ny][nx]; if (q && q.c === -1) { info.set[kk] = 1; bombN++; } } });
        addGauge(b, TUNE.gauge.perChain);
        b.chainScore += sc; b.score += sc; b.pops = { set: info.set, p: 0, groups, sc, bombN, bombAt }; b.state = 'pop'; SND.pop(b.chain);
        b.face = 1; b.faceT = 1.2;
        if (b.chain >= 2) {
          b.shout = null; b.cut = { n: b.chain, t: 0, dur: b.chain >= 4 ? TUNE.cut.long : TUNE.cut.short, key: b.key, side: b.side, low: !!b.quiz }; SND.cut(b.chain);
          b.shakeAmp = Math.min(TUNE.shake.base + b.chain * TUNE.shake.per, TUNE.shake.max); b.shake = TUNE.shake.dur;
        } else b.shout = { n: 1, t: 0 };
        // 터질 때 바로 상쇄 예고 (내 쪽 대기 방해 젤리 줄이기)
        return;
      }
      endChain(b);
    }
    function finishPop(b) {
      const s = L.s; const pp = b.parts;
      Object.keys(b.pops.set).forEach((k) => {
        const [x, y] = k.split(',').map(Number); const cel = b.grid[y][x];
        if (cel) { const px = (x + 0.5) * s; const py = (y - 1 + 0.5) * s; if (cel.c < 0) { pp.dust(px, py, s); pp.dust(px, py, s); } else { for (let i = 0; i < TUNE.pop.drops + (OLDDEV ? 0 : Math.min(4, b.chain || 1)); i++) pp.drop(px, py, s, cel.c); for (let i = 0; i < TUNE.pop.stars; i++) pp.star(px, py, s); } }
        b.grid[y][x] = null;
      });
      // 덩어리마다 빛 고리, 가장 큰 덩어리 위에 점수
      let big = null; b.pops.groups.forEach((gr) => { let cx = 0; let cy = 0; gr.cells.forEach(([x, y]) => { cx += x; cy += y; }); cx = (cx / gr.cells.length + 0.5) * s; cy = (cy / gr.cells.length - 1 + 0.5) * s; pp.ring(cx, cy, s, gr.c);
        // 요구사항 19.8 D6: 연쇄일수록 화려하게 — 번쩍 원, 2연쇄부터 빛줄기·큰 고리, 3연쇄부터 색종이
        const ch = b.chain || 1; pp.bloom(cx, cy, s, gr.c, ch >= 3);
        if (!OLDDEV && ch >= 2) { const nr = Math.min(16, 6 + ch * 2); for (let i = 0; i < nr; i++) pp.ray(cx, cy, s, gr.c, i / nr * Math.PI * 2 + Math.random() * 0.2); pp.ring(cx, cy, s * 1.6, gr.c); }
        if (!OLDDEV && ch >= 3) for (let i = 0; i < Math.min(24, ch * 5); i++) pp.conf(cx, cy, s);
        b.tint = { t: 0.18 + Math.min(4, ch) * 0.06, max: 0.18 + Math.min(4, ch) * 0.06, col: AR.COLORS[gr.c] ? AR.COLORS[gr.c].light : '#ffffff', a: Math.min(0.4, 0.12 + ch * 0.07) };
        if (!big || gr.cells.length > big.n) big = { x: cx, y: cy, n: gr.cells.length }; });
      if (big) pp.text(big.x, big.y - s * 0.4, s, `+${b.pops.sc.toLocaleString()}`);
      if (b.pops.bombAt.length) {
        b.pops.bombAt.forEach(([x, y]) => { const px = (x + 0.5) * s; const py = (y - 1 + 0.5) * s; for (let i = 0; i < 3; i++) pp.ring(px, py, s * (1 + i * 0.6), 3); for (let i = 0; i < 6; i++) pp.star(px, py, s); });
        b.stats.bombCleared += b.pops.bombN; SND.bomb(); b.shakeAmp = TUNE.shake.max; b.shake = TUNE.shake.dur;
        const extra = b.pops.bombN + 2; if (solo) b.score += extra * 100; else sendAttack(b, extra);
        pp.text((b.pops.bombAt[0][0] + 0.5) * s, (b.pops.bombAt[0][1] - 1) * s, s, `💥 +${extra}`, '#ffcf3a');
      }
      b.pops = null; settle(b, 'check');
    }
    function endChain(b) {
      if (b.chain > 0) {
        b.maxChain = Math.max(b.maxChain, b.chain);
        const atk = Math.max(1, Math.floor(b.chainScore / 70)); const chain = b.chain;
        startQuiz(b, atk, b.chainScore, chain);
      }
      b.chain = 0; b.chainScore = 0;
      // 방해 젤리 떨어뜨리기
      if (b.pending > 0) {   // 쌓인 방해 젤리는 내 조각이 놓이고 연쇄가 끝난 뒤 떨어짐 (한 번에 최대 30개)
        const n = Math.min(30, b.pending); b.pending -= n; dropGarbage(b, n); settle(b, 'spawn'); SND.garbage(); b.shakeAmp = Math.min(TUNE.shake.max, TUNE.shake.garbage + n * 0.1); b.shake = TUNE.shake.dur; return;
      }
      spawn(b);
    }
    function dropGarbage(b, n) {
      const full = Math.floor(n / COLS); const rest = n % COLS;
      const colsN = new Array(COLS).fill(full); const picks = A.T().shuffle([0, 1, 2, 3, 4, 5]).slice(0, rest); picks.forEach((x) => colsN[x]++);
      colsN.forEach((k, x) => { let y = 0; for (let i = 0; i < k; i++) { while (y < ROWS && b.grid[y][x]) y++; if (y >= ROWS) break; b.grid[y][x] = { c: -1, sq: 0 }; y++; } });
      // 위에서부터 채웠으니 gravity 가 아래로 내려 줌
    }
    // 공격: 빛 구슬이 날아감. 내 쪽에 예고가 있으면 먼저 내 예고와 부딪쳐 줄이고(상쇄), 남은 만큼 상대에게
    let orbs = []; const gparts = FX.makeParts(80);
    const warnPos = (b) => ({ x: L.bx[b.side] + L.s * 2, y: L.by - L.s * 0.65 });
    const boardMid = (b) => ({ x: L.bx[b.side] + L.s * COLS / 2, y: L.by + L.s * 5.5 });
    function launch(from, to, n, cb) { orbs.push({ from, to, n, t: 0, dur: from === to ? TUNE.orb.hop : TUNE.orb.dur, cb, trail: [] }); }
    function sendAttack(b, atk) {
      const o = other(b); if (!o || atk <= 0) return;
      const hit = (n) => { o.pending += n; o.face = 2; o.faceT = 1; o.shakeAmp = 3; o.shake = 0.2; SND.hitIn(); const p = warnPos(o); gparts.ring(p.x, p.y, L.s, o.side ? 1 : 0); };
      if (b.pending > 0) {
        launch(b, b, atk, (n) => {
          const pre = b.pending; const m = Math.min(n, b.pending); b.pending -= m; const rest = n - m; clash(b, m);
          if (rest > 0) { if (pre >= TUNE.reversal) reversal(b); launch(b, o, rest, hit); }
        });
      } else launch(b, o, atk, hit);
    }
    function clash(b, m) { const p0 = warnPos(b); const s = L.s; const p = { x: p0.x, y: p0.y + s * 1.3 }; for (let i = 0; i < 6; i++) gparts.star(p0.x, p0.y, s); gparts.ring(p.x, p.y, s * 1.1, 3); gparts.ring(p.x, p.y, s * 0.7, 2); gparts.text(p.x + s * 0.8, p.y + s * 0.5, s * 1.5, `상쇄! -${m}`, '#9affd0'); SND.clash(); }
    function reversal(b) { b.stats.reversals++; b.cut = { n: 4, t: 0, dur: TUNE.cut.long, key: b.key, side: b.side, low: !!b.quiz, text: '역전!' }; SND.cut(5); b.face = 1; b.faceT = 1.4; }
    function addGauge(b, v) { const was = b.gauge >= TUNE.gauge.max; b.gauge = Math.min(TUNE.gauge.max, b.gauge + v); if (!was && b.gauge >= TUNE.gauge.max) { SND.ready(); const p = faceXY(b); gparts.text(p.x, p.y - L.s * 1.6, L.s * 0.8, '⚡ 필살기 준비!', '#ffe35a'); } }
    const SPN = { hyung: '젤리 비', dong: '젤리 비', mush: '포자 구름', cloud: '맑은 비', frog: '개굴 돌격', witch: '무지개 마법', robot: '빨리빨리', king: '대마왕의 분노' };
    function useSpecial(b) {
      if (!b || b.gauge < TUNE.gauge.max || b.dead || paused || over || !started) return;
      b.gauge = 0; b.spT = -1; b.stats.specials++; const o = other(b); const sp = TUNE.sp;
      b.cut = { n: 4, t: 0, dur: TUNE.cut.long, key: b.key, side: b.side, low: !!b.quiz, text: `${SPN[b.key] || '필살기'}!` }; SND.special(); b.face = 1; b.faceT = 1.4;
      switch (b.key) {
        case 'hyung': case 'dong':
          if (!o) { b.special = 'rainbow'; b.score += 500; break; }
          if (b.pending > 0) { clash(b, b.pending); b.pending = 0; }
          sendAttack(b, sp.rain); break;
        case 'mush': if (o) o.fogT = sp.fog; break;
        case 'cloud': b.toCloud += sp.cloud; break;
        case 'frog': sendAttack(b, sp.frog); break;
        case 'witch': b.toWitch = true; break;
        case 'robot': if (o) o.hasteT = sp.haste; break;
        case 'king': sendAttack(b, sp.king); break;
        default: break;
      }
    }
    // 판을 바꾸는 필살기는 조각이 떨어지는 중(안전한 때)에 적용
    function applyBoardSpecials(b) {
      if (b.toCloud > 0) {
        let n = b.toCloud; b.toCloud = 0; const s = L.s;
        for (let y = 1; y < ROWS && n > 0; y++) for (let x = 0; x < COLS && n > 0; x++) { const cl = b.grid[y][x]; if (cl && cl.c === -1) { b.grid[y][x] = null; n--; b.parts.dust((x + 0.5) * s, (y - 1 + 0.5) * s, s); b.parts.star((x + 0.5) * s, (y - 1 + 0.5) * s, s); } }
        if (n > 0 && b.pending > 0) { const m = Math.min(b.pending, TUNE.sp.rain); b.pending -= m; clash(b, m); }
        gravity(b.grid);
      }
      if (b.toWitch) {
        b.toWitch = false; const cnt = [0, 0, 0, 0, 0]; for (let y = 1; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const cl = b.grid[y][x]; if (cl && cl.c >= 0) cnt[cl.c]++; }
        const ci = cnt.indexOf(Math.max(...cnt)); let n = TUNE.sp.witch; const s = L.s;
        for (let y = ROWS - 1; y >= 1 && n > 0; y--) for (let x = 0; x < COLS && n > 0; x++) { const cl = b.grid[y][x]; if (cl && cl.c === ci && !cl.sp) { cl.c = -3; cl.sp = 'rainbow'; cl.lt = 0; n--; b.parts.star((x + 0.5) * s, (y - 1 + 0.5) * s, s); } }
      }
    }
    function die(b) {
      if (b.dead) return; b.dead = true; b.state = 'dead'; b.face = 3; b.cur = null;
      later(() => matchEnd(b), 900);
    }

    // ----- 단어 문제 (연쇄가 끝날 때, 3초 · 듣기 4초) -----
    // 유형: 뜻→단어 · 단어→뜻 · 듣고 고르기(스테이지 3부터, 2인·혼자는 처음부터)
    const playerOf = (b) => (b.key === 'hyung' ? 0 : b.key === 'dong' ? 1 : null);
    const hardOK = mode !== 'cpu' || stage >= TUNE.word.hardFrom;
    function pickWord(b) {
      b.qn++; const W = TUNE.word;
      const ri = b.retry.findIndex((r) => r.due <= b.qn);
      if (ri >= 0) return { w: b.retry.splice(ri, 1)[0].w, again: true };
      const pi = playerOf(b); const dx = pi != null && b.ctrl === 'human' ? dexOf(pi) : null;
      for (let k = 0; k < 40; k++) {
        const w = P[Math.floor(Math.random() * P.length)];
        if (b.recent.indexOf(w.word) >= 0 || (b.asked[w.word] || 0) >= W.maxAsk) continue;
        if (dx && starsOf(dx[w.word] || 0) >= 2 && Math.random() < 0.5) continue;   // 잘 아는 단어는 덜(= 덜 아는 단어 2배)
        return { w };
      }
      return { w: P[Math.floor(Math.random() * P.length)] };
    }
    const LETTERS = 'abcdefghiklmnoprstuw';
    function startQuiz(b, atk, score, chain) {
      if (b.quiz) resolveQuiz(b, -1, true);
      const pk = pickWord(b); const w = pk.w;
      b.asked[w.word] = (b.asked[w.word] || 0) + 1; b.recent.push(w.word); if (b.recent.length > TUNE.word.recent) b.recent.shift();
      const kinds = ['ko2en', 'en2ko']; if (hardOK) kinds.push('listen');   // 첫 글자 문제는 뺌(2026-11-29 사용자: 철자 하나보다 단어를 맞히게)
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      let opts; let ans; let qHtml; let optCls = 'en';
      if (kind === 'first') {
        const c0 = w.word[0].toLowerCase(); const ls = [c0]; while (ls.length < 3) { const l = LETTERS[Math.floor(Math.random() * LETTERS.length)]; if (ls.indexOf(l) < 0) ls.push(l); }
        opts = A.T().shuffle(ls); ans = opts.indexOf(c0); optCls = 'en big';
        qHtml = `<small class="jq-kind">첫 글자는?</small><span class="en jq-mask">_${esc(w.word.slice(1))}</span><small class="jq-mean">${esc(A.short(w))}</small>`;
      } else {
        const ws = A.T().shuffle([w, ...A.distractors(w, 2, P)]); ans = ws.indexOf(w);
        if (kind === 'en2ko') { opts = ws.map((o) => A.short(o)); optCls = ''; qHtml = `<small class="jq-kind">이 단어의 뜻은?</small><span class="en">${esc(w.word)}</span>`; }
        else if (kind === 'listen') { opts = ws.map((o) => o.word); qHtml = `<small class="jq-kind">잘 듣고 고르세요</small><button class="jq-say" data-say="1">🔊 다시 듣기</button>`; }
        else { opts = ws.map((o) => o.word); qHtml = `<small class="jq-kind">뜻에 맞는 단어는?</small>${esc(A.short(w))}`; }
      }
      const sec = kind === 'listen' ? TUNE.word.listenSec : TUNE.quizSec;
      b.quiz = { w, opts, ans, kind, en2ko: kind === 'en2ko', left: sec, sec, atk, score, chain, again: pk.again }; b.stats.quiz++;
      const q = $(`#jlQ${b.side}`);
      q.innerHTML = `${pk.again ? '<div class="jq-again">🔁 다시 나온 단어!</div>' : ''}<div class="jq-head">⚡${chain}연쇄 · 맞히면 ×2</div><div class="jq-q">${qHtml}</div>
        <div class="jq-opts">${opts.map((o, i) => `<button class="jq-opt ${optCls}" data-i="${i}">${esc(o)}</button>`).join('')}</div><div class="jq-time"><i></i></div>`;
      q.className = `jl-quiz show k-${kind}`;
      q.querySelectorAll('.jq-opt').forEach((btn) => btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (b.ctrl === 'human') resolveQuiz(b, +btn.dataset.i); }));
      const sayBtn = q.querySelector('.jq-say'); if (sayBtn) sayBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (b.ctrl === 'human') A.say(w); });
      if (b.ctrl === 'human' && (kind === 'en2ko' || kind === 'listen')) A.say(w);
      if (b.ctrl === 'cpu') { const right = Math.random() < b.acc; b.quiz.cpuAt = 0.9 + Math.random() * 1.2; b.quiz.cpuPick = right ? ans : (ans + 1) % 3; }
    }
    function resolveQuiz(b, i, silent) {
      const q = b.quiz; if (!q || q.done) return; q.done = true;
      const ok = i >= 0 && i === q.ans; const el = $(`#jlQ${b.side}`);
      el.querySelectorAll('.jq-opt').forEach((btn, k) => { btn.disabled = true; if (k === q.ans) btn.classList.add('right'); else if (k === i) btn.classList.add('wrong'); });
      // 기록: 사람 판만 (복습 카드 · 도감)
      if (b.ctrl === 'human') {
        b.log.push({ w: q.w, ok, kind: q.kind });
        const pi = playerOf(b);
        if (ok && pi != null) { const dx = dexOf(pi); const before = starsOf(dx[q.w.word] || 0); dx[q.w.word] = (dx[q.w.word] || 0) + 1; const after = starsOf(dx[q.w.word]); if (after > before) { const s2 = L.s; b.parts.text(s2 * 3, s2 * 7.2, s2 * 0.85, `📖 ${q.w.word} ${'★'.repeat(after)}`, '#fff4b0'); } }
      }
      if (!ok && (b.asked[q.w.word] || 0) < TUNE.word.maxAsk) { const g = TUNE.word.retryGap; b.retry.push({ w: q.w, due: b.qn + g[0] + Math.floor(Math.random() * (g[1] - g[0] + 1)) }); }
      if (ok) {
        b.streak++; b.stats.quizOk++; addGauge(b, TUNE.gauge.perOk); SND.streak(b.streak);
        const sp = TUNE.special; const s2 = L.s;
        if (b.streak % sp.bombAt === 0) { b.special = 'bomb'; b.stats.bombs++; b.parts.text(s2 * 3, s2 * 1.6, s2, '💣 폭탄 젤리!', '#ffb03a'); }
        else if (b.streak % sp.rainbowAt === 0) { b.special = 'rainbow'; b.stats.rainbows++; b.parts.text(s2 * 3, s2 * 1.6, s2, '🌈 무지개 젤리!', '#ffffff'); }
      } else b.streak = 0;
      if (ok) { if (solo) { b.score += q.score; } else sendAttack(b, q.atk * 2); if (!silent && b.ctrl === 'human') { A.sfx('ok'); A.sayAfter(q.w); } el.classList.add('ok'); }
      else { if (!solo) sendAttack(b, q.atk); if (b.ctrl === 'human') { missed.push(q.w); if (!silent) { A.sfx('bad'); A.say(q.w); } } el.classList.add('bad'); el.querySelector('.jq-head').innerHTML = `${esc(q.w.word)} = ${esc(A.short(q.w))}`; }
      gLater(() => { if (b.quiz === q) { b.quiz = null; el.className = 'jl-quiz'; } }, ok ? 0.7 : 1.4);
    }

    // ----- 컴퓨터 생각 -----
    function plan(b) { return planPure(b.grid, b.cur.a, b.cur.b, b.sk, Math.random, nColors) || { x: b.cur.x, r: b.cur.r }; }
    function cpuThink(b, dt) {
      if (b.state !== 'fall' || !b.cur) return;
      if (!b.plan) b.plan = plan(b);
      b.aiT -= dt; if (b.aiT > 0) return; b.aiT = b.delay;
      const k = b.cur; const p = b.plan;
      if (k.r !== p.r) { if (!act(b, 'T')) b.plan.r = k.r; return; }
      if (k.x < p.x) { if (!act(b, 'R')) p.x = k.x; return; }
      if (k.x > p.x) { if (!act(b, 'L')) p.x = k.x; return; }
      b.soft = true;   // 자리를 잡으면 빨리 내림
    }

    // ----- 입력 (버튼 + 키보드, 누르고 있으면 반복) -----
    const hold = {};
    function press(side, a) { const b = boards[side]; if (!b || b.ctrl !== 'human') return; if (a === 'S') { useSpecial(b); return; } if (a === 'D') { act(b, 'D'); return; } act(b, a); if (a === 'L' || a === 'R') hold[`${side}${a}`] = { side, a, t: -0.17 }; }
    function release(side, a) { if (a === 'D') { const b = boards[side]; if (b) b.soft = false; } delete hold[`${side}${a}`]; }
    [0, 1].forEach((side) => $(`#jlPad${side}`).querySelectorAll('button').forEach((btn) => {
      const a = btn.dataset.a;
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); btn.classList.add('on'); press(side, a); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => btn.addEventListener(n, () => { btn.classList.remove('on'); release(side, a); }));
    }));
    // 키보드: 혼자·컴퓨터 대전은 방향키(+WASD), 2인은 왼쪽 WASD / 오른쪽 방향키
    const KEYS = vs ? { a: [0, 'L'], d: [0, 'R'], s: [0, 'D'], w: [0, 'T'], q: [0, 'U'], e: [0, 'S'], arrowleft: [1, 'L'], arrowright: [1, 'R'], arrowdown: [1, 'D'], arrowup: [1, 'T'], '/': [1, 'U'], c: [1, 'S'] }
      : { arrowleft: [0, 'L'], arrowright: [0, 'R'], arrowdown: [0, 'D'], arrowup: [0, 'T'], x: [0, 'T'], z: [0, 'U'], a: [0, 'L'], d: [0, 'R'], s: [0, 'D'], w: [0, 'T'], c: [0, 'S'], e: [0, 'S'] };
    const QK = vs ? { 1: [0, 0], 2: [0, 1], 3: [0, 2], 8: [1, 0], 9: [1, 1], 0: [1, 2] } : { 1: [0, 0], 2: [0, 1], 3: [0, 2] };
    const kd = (e) => {
      const k = e.key.toLowerCase();
      if (QK[k] && boards[QK[k][0]] && boards[QK[k][0]].quiz) { resolveQuiz(boards[QK[k][0]], QK[k][1]); return; }
      const m = KEYS[k]; if (m) { e.preventDefault(); if (!e.repeat) press(m[0], m[1]); }
      else if (k === 'p' || k === 'escape') setPause(!paused);
    };
    const ku = (e) => { const m = KEYS[e.key.toLowerCase()]; if (m) release(m[0], m[1]); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); A.T().setKey(() => {});
    A.onStop(() => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); });
    function setPause(v) {
      if (over || !started) return; paused = v; $('#jlPause').textContent = v ? '▶' : '⏸'; const o = $('#jlOver');
      if (v) { bgm.stop(); o.innerHTML = '<div class="jl-panel"><h3>잠깐 멈춤</h3><div class="q-row"><button class="q-pbtn" id="jlResume">▶ 계속하기</button><button class="q-pbtn ghost" id="jlHome">🍬 처음 화면</button></div></div>'; o.classList.add('show'); $('#jlResume').onclick = () => setPause(false); $('#jlHome').onclick = () => setup(A, player); }
      else { o.classList.remove('show'); bgm.resume(); last = performance.now(); }
    }
    $('#jlPause').onclick = () => setPause(!paused);
    A.setHelpPause((v) => setPause(v));
    const onVis = () => { if (document.hidden && !paused) setPause(true); };
    document.addEventListener('visibilitychange', onVis); A.onStop(() => document.removeEventListener('visibilitychange', onVis));

    // ----- 갱신 -----
    function updateBoard(b, dt) {
      if (b.faceT > 0) { b.faceT -= dt; if (b.faceT <= 0) b.face = 0; }
      if (!b.dead && b.face === 0) { let hm = 0; for (let x = 0; x < COLS; x++) hm = Math.max(hm, colHeight(b.grid, x)); if (hm >= TUNE.danger) b.face = 2; }
      if (b.shake > 0) b.shake -= dt; if (b.shout) { b.shout.t += dt; if (b.shout.t > 0.9) b.shout = null; }
      if (b.cut) { b.cut.t += dt; b.cut.low = !!b.quiz; if (b.cut.t >= b.cut.dur) b.cut = null; }
      if (b.face !== b.faceShown) { b.facePrev = b.faceShown; b.faceShown = b.face; b.faceFade = 0; }
      if (b.faceFade < 1) b.faceFade = Math.min(1, b.faceFade + dt * 5);
      let garb = null;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const cl = b.grid[y][x]; if (!cl) continue; if (cl.lt === 0) { cl.sq = TUNE.spring.kick; cl.sv = 0; } if (cl.lt != null && cl.lt < TUNE.squash.dur) cl.lt += dt; if (cl.c === -1 && y >= 1 && !garb) garb = [x, y]; }
      springStep(b, dt);
      b.parts.update(dt, L.s); if (b.tint && b.tint.t > 0) b.tint.t -= dt;
      b.zT -= dt; if (b.zT <= 0) { b.zT = 1.6 + Math.random() * 2; if (garb && !TUNE.lite) b.parts.zz((garb[0] + 0.7) * L.s, (garb[1] - 1 + 0.2) * L.s, L.s); }
      const ck = b.cur;
      if (ck) {
        ck.vx += (ck.x - ck.vx) * Math.min(1, dt * TUNE.move.slide);
        let da = ANG[ck.r] - ck.va; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; ck.va += da * Math.min(1, dt * TUNE.move.rot);
        ck.tilt *= Math.max(0, 1 - dt * 10);
      }
      if (b.quiz && !b.quiz.done) {
        b.quiz.left -= dt; const bar = $(`#jlQ${b.side} .jq-time i`); if (bar) bar.style.width = `${clamp(b.quiz.left / (b.quiz.sec || TUNE.quizSec), 0, 1) * 100}%`;
        if (b.ctrl === 'cpu') { b.quiz.cpuAt -= dt; if (b.quiz.cpuAt <= 0) resolveQuiz(b, b.quiz.cpuPick); }
        if (b.quiz && b.quiz.left <= 0) resolveQuiz(b, -1);
      }
      if (frozen) return;   // 사람이 단어 문제를 푸는 동안은 게임 멈춤(문제 시간만 흐름)
      if (b.hasteT > 0) b.hasteT -= dt; if (b.fogT > 0) b.fogT -= dt;
      b.gaugeShow += (b.gauge - b.gaugeShow) * Math.min(1, dt * 6);
      if (b.dead) return;
      if (b.state === 'fall' && (b.toCloud > 0 || b.toWitch)) applyBoardSpecials(b);
      if (b.ctrl === 'cpu' && b.gauge >= TUNE.gauge.max) { if (b.spT < 0) b.spT = TUNE.sp.cpuWait[0] + Math.random() * (TUNE.sp.cpuWait[1] - TUNE.sp.cpuWait[0]); else { b.spT -= dt; if (b.spT <= 0) useSpecial(b); } }
      if (b.ctrl === 'cpu') cpuThink(b, dt);
      Object.keys(hold).forEach((k) => { const h = hold[k]; if (h.side !== b.side) return; h.t += dt; if (h.t >= 0.06) { h.t = 0; act(b, h.a); } });
      switch (b.state) {
        case 'fall': {
          b.fallT -= dt * (b.soft ? TUNE.fall.soft : 1);
          if (b.fallT <= 0) { b.fallT = fallInt(b); const k = b.cur; if (canPlace(b, k.x, k.y + 1, k.r)) { k.y++; b.lockT = 0; if (b.soft) b.score += 1; } else { b.lockT += 1; if (b.lockT >= 1 || b.soft) lock(b); } }
          break;
        }
        case 'settle': { let done = true; b.anims.forEach((a) => { a.p = Math.min(1, a.p + dt * 16 / Math.max(1, a.to - a.from)); if (a.p < 1) done = false; }); if (done) afterSettle(b); break; }
        case 'pop': b.pops.p += dt / TUNE.pop.dur; if (b.pops.p >= 1) finishPop(b); break;
        default: break;
      }
    }
    let frozen = false; let playT = 0;
    function update(dt) {
      t += dt; frozen = boards.some((b) => b.ctrl === 'human' && b.quiz && !b.quiz.done);
      if (!frozen) playT += dt;
      if (!solo) speedUp = 1 + Math.floor(playT / 45) * 0.12; else speedUp = 1 + Math.floor(playT / 40) * 0.1;
      boards.forEach((b) => updateBoard(b, dt));
      gparts.update(dt, L.s);
      for (let i = orbs.length - 1; i >= 0; i--) { const o = orbs[i]; o.t += dt / o.dur; const p = orbPos(o); o.trail.push(p); if (o.trail.length > 8) o.trail.shift(); if (o.t >= 1) { orbs.splice(i, 1); o.cb(o.n); } }
      for (let i = gTimers.length - 1; i >= 0; i--) if (t >= gTimers[i].at) { const g = gTimers[i]; gTimers.splice(i, 1); g.fn(); }
    }

    // ----- 그리기 -----
    function drawBoard(b) {
      const s = L.s; const bx = L.bx[b.side]; const by = L.by; const bw = s * COLS; const bh = s * 12;
      const amp = b.shake > 0 ? b.shakeAmp * (b.shake / TUNE.shake.dur) : 0; const shx = amp ? (Math.random() - 0.5) * 2 * amp : 0; const shy = amp ? (Math.random() - 0.5) * 2 * amp * 0.6 : 0;
      c.save(); c.translate(bx + shx, by + shy);
      // 위기: 판 둘레가 붉게 숨쉼
      let hmax = 0; for (let x = 0; x < COLS; x++) hmax = Math.max(hmax, colHeight(b.grid, x));
      if (!b.dead && hmax >= TUNE.danger) { c.save(); c.globalAlpha = 0.45 + Math.sin(t * 6) * 0.3; c.shadowColor = '#ff2a4a'; c.shadowBlur = s * 1.1; c.fillStyle = 'rgba(255,40,70,.7)'; rrect(c, -7, -7, bw + 14, bh + 14, 15); c.fill(); c.restore(); }
      const danger = !b.dead && hmax >= TUNE.danger;
      // 판 바탕: 반투명 유리판 + 안쪽 그림자 + 빛나는 테두리 + 점 격자
      const g = c.createLinearGradient(0, 0, 0, bh); g.addColorStop(0, 'rgba(46,26,92,.86)'); g.addColorStop(1, 'rgba(16,8,42,.92)');
      c.fillStyle = g; rrect(c, -4, -4, bw + 8, bh + 8, 12); c.fill();
      const fcol = b.side ? ['#d8f0ff', '#4a9aff'] : ['#ffe0e6', '#ff6a8a'];
      const fg = c.createLinearGradient(0, -4, 0, bh + 4); fg.addColorStop(0, fcol[0]); fg.addColorStop(1, fcol[1]); c.strokeStyle = danger ? `rgba(255,60,90,${0.7 + Math.sin(t * 6) * 0.3})` : fg; c.lineWidth = Math.max(3, s * (danger ? 0.18 : 0.12)); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1; rrect(c, 0, 0, bw, bh, 9); c.stroke();
      const wimg = AR.wallImg && AR.wallImg(theme);
      if (wimg) {   // 요구사항 19.8 D3: 스테이지마다 다른 도트 무늬 벽 (한 칸에 무늬 하나, 픽셀 크게)
        const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false; c.save(); c.beginPath(); c.rect(0, 0, bw, bh); c.clip();
        const ts = s; for (let y = 0; y < bh; y += ts) for (let x = 0; x < bw; x += ts) c.drawImage(wimg, x, y, ts, ts);
        c.fillStyle = 'rgba(8,4,20,.28)'; c.fillRect(0, 0, bw, bh); c.restore(); c.imageSmoothingEnabled = sm;
      } else { c.fillStyle = 'rgba(255,255,255,.08)'; for (let x = 1; x < COLS; x++) for (let y = 1; y < 12; y++) { c.beginPath(); c.arc(x * s, y * s, Math.max(1, s * 0.035), 0, Math.PI * 2); c.fill(); } }
      const ig = c.createLinearGradient(0, 0, 0, s * 0.9); ig.addColorStop(0, 'rgba(0,0,0,.4)'); ig.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = ig; c.fillRect(0, 0, bw, s * 0.9);
      if (danger) { const dg = c.createLinearGradient(0, 0, 0, s * 2.4); dg.addColorStop(0, `rgba(255,40,70,${0.45 + Math.sin(t * 6) * 0.25})`); dg.addColorStop(1, 'rgba(255,40,70,0)'); c.fillStyle = dg; c.fillRect(0, 0, bw, s * 2.4); }
      // 죽는 자리 표시 (3번째 줄 꼭대기) — 위기 땐 깜빡
      c.save(); c.globalAlpha = hmax >= TUNE.danger ? 0.55 + Math.sin(t * 10) * 0.45 : 0.55; c.strokeStyle = '#ff5a6a'; c.lineWidth = Math.max(2, s * 0.08); c.lineCap = 'round';
      c.beginPath(); c.moveTo(2 * s + s * 0.25, s * 0.25); c.lineTo(3 * s - s * 0.25, s * 0.75); c.moveTo(3 * s - s * 0.25, s * 0.25); c.lineTo(2 * s + s * 0.25, s * 0.75); c.stroke(); c.restore();
      c.save(); c.beginPath(); c.rect(0, 0, bw, bh); c.clip();
      const vy = (y, x) => { const a = b.anims.find((q) => q.x === x && q.to === y); return a ? a.from + (a.to - a.from) * a.p : y; };
      const popping = (x, y) => b.pops && b.pops.set[`${x},${y}`];
      const mood = b.face === 2 ? 'scared' : 'normal';
      // 다리 (같은 색 이웃, 말랑하게 출렁)
      if (b.state !== 'settle') for (let y = 1; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const cl = b.grid[y][x]; if (!cl || cl.c < 0 || popping(x, y)) continue; const px = (x + 0.5) * s; const py = (y - 1 + 0.5) * s; const wb = t * 3 + x + y; if (x + 1 < COLS && b.grid[y][x + 1] && b.grid[y][x + 1].c === cl.c && !popping(x + 1, y)) AR.drawBridge(c, px, py, px + s, py, s, cl.c, wb); if (y + 1 < ROWS && b.grid[y + 1][x] && b.grid[y + 1][x].c === cl.c && !popping(x, y + 1)) AR.drawBridge(c, px, py, px, py + s, s, cl.c, wb + 1); }
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const cl = b.grid[y][x]; if (!cl) continue; const yy = vy(y, x); const px = (x + 0.5) * s; const py = (yy - 1 + 0.5) * s;
        const pp = popping(x, y) ? b.pops.p : 0; const fl = pp > 0 && pp < 0.5 && Math.floor(pp * 14) % 2 === 0; const sq = cl.sq != null ? cl.sq : sqv(cl.lt);
        if (cl.sp === 'rainbow') AR.drawJelly(c, px, py, s, 0, { sp: 'rainbow', t, squash: sq, look: Math.sin(t * 0.7 + x + y), wob: t * 2.4 + x });
        else if (cl.c < 0) AR.drawGarbage(c, px, py, s, { pop: pp > 0.5 ? (pp - 0.5) * 2 : 0, squash: sq });
        else AR.drawJelly(c, px, py, s, cl.c, { sp: cl.sp, t, squash: sq, pop: pp > 0.5 ? (pp - 0.5) * 2 : 0, flash: fl, mood: pp > 0 ? 'pop' : mood, look: Math.sin(t * 0.7 + x + y), blink: ((t * 0.9 + x * 1.7 + y * 2.3) % 4.2) < 0.13, wob: t * 2.4 + x + y * 0.7 });
      }
      // 다리 덧그리기: 두 젤리 사이 틈과 테두리를 덮어 하나로 이어진 듯 (얼굴은 안 가림)
      const joins = []; const corners = [];   // 도트 모드: 모양을 따라 잇기 — 테두리 먼저, 속은 나중, 2×2 가운데 마지막
      if (b.state !== 'settle') for (let y = 1; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const cl = b.grid[y][x]; if (!cl || cl.c < 0 || popping(x, y) || cl.lt < 0.25) continue; const px = (x + 0.5) * s; const py = (y - 1 + 0.5) * s; const wb = t * 3 + x + y; const still = (q) => !q.sp && Math.abs(q.sq || 0) < 0.04; const ok2 = (q, qx, qy) => q && q.c === cl.c && !popping(qx, qy) && !(q.lt < 0.25); if (AR.hasPx()) { if (still(cl)) { const R = x + 1 < COLS && ok2(b.grid[y][x + 1], x + 1, y) && still(b.grid[y][x + 1]); const D = y + 1 < ROWS && ok2(b.grid[y + 1][x], x, y + 1) && still(b.grid[y + 1][x]); if (R) joins.push([px, py, cl.c, true]); if (D) joins.push([px, py, cl.c, false]); if (R && D && ok2(b.grid[y + 1][x + 1], x + 1, y + 1) && still(b.grid[y + 1][x + 1])) corners.push([px, py, cl.c]); } continue; } if (x + 1 < COLS && ok2(b.grid[y][x + 1], x + 1, y)) AR.drawBridge(c, px + s * 0.3, py, px + s * 0.7, py, s, cl.c, wb, s * 0.64); if (y + 1 < ROWS && ok2(b.grid[y + 1][x], x, y + 1)) AR.drawBridge(c, px, py + s * 0.3, px, py + s * 0.7, s, cl.c, wb + 1, s * 0.64); }
      if (joins.length) { joins.forEach((j) => AR.drawJoin(c, j[0], j[1], s, j[2], j[3], 'edge')); joins.forEach((j) => AR.drawJoin(c, j[0], j[1], s, j[2], j[3], 'fill')); corners.forEach((k) => AR.drawJoinCorner(c, k[0], k[1], s, k[2])); }
      // 떨어지는 조각: 놓일 자리 윤곽 + 부드럽게 내려오고 미끄러지고 돌아감
      if (b.cur) {
        const k = b.cur; let gy = k.y; while (canPlace(b, k.x, gy + 1, k.r)) gy++;
        c.save(); c.setLineDash([Math.max(2, s * 0.12), Math.max(2, s * 0.1)]); c.lineWidth = Math.max(1.5, s * 0.06);
        [[k.x, gy, k.a], [k.x + DX[k.r], gy + DY[k.r], k.b]].forEach(([x, y, cc]) => { if (y < 1) return; c.strokeStyle = AR.COLORS[cc].light; c.globalAlpha = 0.95; c.beginPath(); c.arc((x + 0.5) * s, (y - 1 + 0.5) * s, s * 0.38, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 0.35; AR.circle(c, (x + 0.5) * s, (y - 1 + 0.5) * s, s * 0.38, AR.COLORS[cc].main); });
        c.restore(); c.globalAlpha = 1;
        const off = b.state === 'fall' && canPlace(b, k.x, k.y + 1, k.r) ? clamp(1 - b.fallT / fallInt(b), 0, 1) : 0;
        const mx = (k.vx + 0.5) * s; const my = (k.y + off - 1 + 0.5) * s; const ox = Math.cos(k.va) * s; const oy = Math.sin(k.va) * s;
        if (my + oy > -s * 0.5 || my > -s * 0.5) {
          AR.drawJelly(c, mx + ox, my + oy, s, k.b, { look: 0, tilt: k.tilt, wob: t * 4 });
          c.save(); c.globalAlpha = 0.35 + Math.sin(t * 8) * 0.2; AR.glow(c, mx, my, s * 0.7, 'rgba(255,255,255,.9)', 0.5); c.restore();
          AR.drawJelly(c, mx, my, s, k.a, { look: 0, tilt: k.tilt, wob: t * 4, sp: k.sa, t });
          c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = Math.max(1.5, s * 0.06); c.beginPath(); c.arc(mx, my, s * 0.52, 0, Math.PI * 2); c.stroke();
        }
      }
      if (b.tint && b.tint.t > 0) { c.save(); c.globalAlpha = b.tint.a * b.tint.t / b.tint.max; c.fillStyle = b.tint.col; c.fillRect(0, 0, bw, bh); c.restore(); }   // 터질 때 판이 그 색으로 번쩍
      c.restore();
      // 파티클(판 밖으로 튀어도 보이게) · 연쇄 컷인 · 1연쇄 외침
      b.parts.draw(c, s);
      if (b.cut) FX.drawCut(c, b.cut, bw, s, t);
      if (b.shout && !b.quiz && !b.cut) { const k = Math.min(1, b.shout.t * 6); const a = b.shout.t > 0.6 ? 1 - (b.shout.t - 0.6) / 0.3 : 1; c.save(); c.globalAlpha = Math.max(0, a); c.translate(bw / 2, (b.quiz ? s * 9 : s * 4.6) - b.shout.t * s * 0.8); c.scale(0.5 + k * 0.6, 0.5 + k * 0.6); c.fillStyle = 'rgba(30,10,60,.55)'; rrect(c, -s * 1.3, -s * 0.75, s * 2.6, s * 1.15, s * 0.5); c.fill(); c.font = `900 ${s * 1.05}px "Jua", "Fredoka", sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = s * 0.16; c.strokeStyle = '#2a1050'; c.textBaseline = 'alphabetic'; c.strokeText('팡!', 0, s * 0.12); c.fillStyle = '#ffe35a'; c.fillText('팡!', 0, s * 0.12); c.restore(); }
      // 방해 젤리 예고 (판 위, 통통 튐)
      let n = b.pending; let ix = 0; const icons = [];
      [[180, 3], [30, 2], [6, 1], [1, 0]].forEach(([v, kd2]) => { while (n >= v && icons.length < 5) { icons.push(kd2); n -= v; } });
      if (icons.length) { c.fillStyle = `rgba(220,40,60,${0.75 + Math.sin(t * 6) * 0.15})`; rrect(c, -2, -s * 1.22, icons.length * s * 1.1 + 4, s * 1.12, s * 0.4); c.fill(); c.strokeStyle = '#ffd0d6'; c.lineWidth = 1.5; c.stroke(); }
      icons.forEach((kd2) => { AR.drawWarn(c, s * 0.55 + ix * s * 1.1, -s * 0.66 + Math.sin(t * 6 + ix) * s * 0.06, s * 1.2, kd2); ix++; });
      // 점수
      label(b.score.toLocaleString(), bw, -s * 0.5, Math.max(14, s * 0.46), '#ffe35a', 'right');
      if (b.dead) { c.fillStyle = 'rgba(10,6,30,.6)'; rrect(c, 0, 0, bw, bh, 8); c.fill(); }
      c.restore();
    }
    // 밝은 배경에서도 읽히게: 어두운 알약 바탕 + 테두리 글자 (y = 글자 가운데)
    function label(str, x, y, size, col, align) {
      c.font = `900 ${size}px "Fredoka", "Jua", sans-serif`; const w = c.measureText(str).width; const pw = w + size * 0.9; const ph = size * 1.45;
      const lx = align === 'right' ? x - pw : align === 'left' ? x : x - pw / 2;
      c.fillStyle = 'rgba(30,12,64,.78)'; rrect(c, lx, y - ph / 2, pw, ph, ph / 2); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.stroke();
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(str, lx + pw / 2, y + size * 0.05); c.textBaseline = 'alphabetic';
    }
    function rrect(cx, x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
    function drawCenter() {
      const s = L.s; const x0 = L.cx; const w = L.cw; const by = L.by;
      // NEXT (작은 유리 상자 안)
      label('NEXT', x0 + w / 2, by + s * 0.02, Math.max(12, s * 0.38), '#9affd0');
      boards.forEach((b, i) => {
        const nx = boards.length === 2 ? x0 + w * (i ? 0.72 : 0.28) : x0 + w * 0.5;
        [1, 2].forEach((k, j) => {
          const pr = pairAt(b.seqI + j); const yy = by + s * (1.1 + j * 2.3); const sc = j ? 0.65 : 0.85;
          c.fillStyle = 'rgba(20,10,50,.45)'; c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1; rrect(c, nx - s * sc * 0.62, yy - s * sc * 0.62, s * sc * 1.24, s * sc * 2.24, s * 0.2); c.fill(); c.stroke();
          if (b.fogT > 0) { c.save(); c.globalAlpha = 0.95; const puffs = [[-0.25, 0.2, 0.45], [0.25, 0.25, 0.42], [0, 0.7, 0.5], [0, -0.1, 0.4], [-0.2, 0.95, 0.38], [0.22, 0.95, 0.38]]; c.fillStyle = '#5a4a3a'; puffs.forEach(([dx, dy, r]) => { c.beginPath(); c.arc(nx + dx * s * sc, yy + dy * s * sc * 1.2, r * s * sc + 2, 0, Math.PI * 2); c.fill(); }); puffs.forEach(([dx, dy, r]) => AR.circle(c, nx + dx * s * sc, yy + dy * s * sc * 1.2, r * s * sc, '#fff8ea')); c.fillStyle = '#5a3a1a'; c.font = `900 ${s * sc * 1.05}px "Fredoka", sans-serif`; c.textAlign = 'center'; c.fillText('?', nx, yy + s * sc * 0.8); c.restore(); return; }
          AR.drawJelly(c, nx, yy, s * sc, pr[1], {}); if (j === 0 && b.special) { AR.glow(c, nx, yy + s * sc, s * sc * (0.95 + Math.sin(t * 6) * 0.15), b.special === 'bomb' ? 'rgba(255,150,40,.95)' : 'rgba(255,255,255,.95)', 0.85); }
          AR.drawJelly(c, nx, yy + s * sc, s * sc, pr[0], { sp: j === 0 ? b.special : null, t });
          if (j === 0 && b.special) { const pr2 = s * sc * (0.62 + Math.sin(t * 6) * 0.06); c.strokeStyle = b.special === 'bomb' ? '#ff8a2a' : '#ffffff'; c.lineWidth = Math.max(3, s * 0.12); c.beginPath(); c.arc(nx, yy + s * sc, pr2, 0, Math.PI * 2); c.stroke(); FX.star4(c, nx + s * sc * 0.55, yy + s * sc * 0.5, Math.max(10, s * 0.42), '#ffe35a', t * 2); }
        });
      });
      // 연속 정답 5칸: 각자 NEXT 바깥쪽 세로 줄. 3번째 = 작은 무지개 젤리, 5번째 = 작은 폭탄 젤리 (위에서부터 참)
      boards.forEach((b, i) => {
        const two = boards.length === 2; const nx = two ? x0 + w * (i ? 0.72 : 0.28) : x0 + w * 0.5;
        const sx = two ? nx + (i ? 1 : -1) * s * 0.86 : nx - s * 1.05; const n = b.streak > 0 && b.streak % TUNE.special.bombAt === 0 ? 5 : b.streak % TUNE.special.bombAt;
        const step = s * 0.8; const y0 = by + s * 0.72; const rr = Math.max(7, s * 0.25); const own = b.side ? '#6ab8ff' : '#ff7a9a';
        c.fillStyle = 'rgba(30,12,64,.85)'; rrect(c, sx - s * 0.4, y0 - s * 0.42, s * 0.8, step * 4 + s * 0.84, s * 0.4); c.fill(); c.strokeStyle = own; c.lineWidth = Math.max(2.5, s * 0.1); c.stroke();
        for (let k = 0; k < 5; k++) {
          const dy = y0 + k * step; const on = k < n;
          if (k === 2 || k === 4) { if (on) AR.glow(c, sx, dy, s * 0.7, 'rgba(255,210,60,.95)', 0.8); c.save(); c.globalAlpha = on ? 1 : 0.4; AR.drawJelly(c, sx, dy, s * 0.72, 3, { sp: k === 2 ? 'rainbow' : 'bomb', t }); c.restore(); }
          else { if (on) AR.glow(c, sx, dy, rr * 2.4, 'rgba(255,200,40,.95)', 0.8); AR.circle(c, sx, dy, rr, on ? '#ffc21a' : '#3a2e58'); c.strokeStyle = on ? '#fff4b0' : 'rgba(255,255,255,.4)'; c.lineWidth = 2; c.beginPath(); c.arc(sx, dy, rr, 0, Math.PI * 2); c.stroke(); }
        }
      });
      // 얼굴 (표정이 바뀔 때 부드럽게 겹쳐 바뀜)
      boards.forEach((b, i) => {
        const fy = by + s * (boards.length === 2 ? (i ? 9.2 : 6.4) : 7); const R = Math.min(w * 0.42, s * 1.25); const fx = x0 + w / 2;
        const gf = clamp(b.gaugeShow / TUNE.gauge.max, 0, 1); const full = b.gauge >= TUNE.gauge.max;
        c.save(); c.lineCap = 'round'; const lw = Math.max(6, s * 0.24); const gr = R + lw * 0.75;
        c.lineWidth = lw + 3; c.strokeStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(fx, fy, gr, 0, Math.PI * 2); c.stroke();
        c.lineWidth = lw; c.strokeStyle = 'rgba(30,12,64,.9)'; c.beginPath(); c.arc(fx, fy, gr, 0, Math.PI * 2); c.stroke();
        if (gf > 0.01) { const gg = c.createLinearGradient(fx - R, fy + R, fx + R, fy - R); gg.addColorStop(0, '#5ad8ff'); gg.addColorStop(1, full ? '#fff4b0' : '#ffcf3a'); c.strokeStyle = gg; if (full) { c.shadowColor = '#ffe35a'; c.shadowBlur = s * (0.5 + Math.sin(t * 8) * 0.3); } c.beginPath(); c.arc(fx, fy, gr, -Math.PI / 2, -Math.PI / 2 + gf * Math.PI * 2); c.stroke(); }
        c.restore();
        if (b.faceFade < 1) { c.globalAlpha = 1 - b.faceFade; AR.drawFace(c, fx, fy, R, b.key, b.facePrev, t); }
        c.globalAlpha = b.faceFade; AR.drawFace(c, fx, fy, R, b.key, b.faceShown, t, { glow: b.faceShown === 1 ? 0.35 : b.faceShown === 2 ? 0.25 + Math.sin(t * 6) * 0.15 : 0 }); c.globalAlpha = 1;
        
        const nm = b.key === 'hyung' ? S.names[0] : b.key === 'dong' ? S.names[1] : AR.CHARS.find((q) => q.key === b.key).name.split(' ').pop();
        label(nm, fx, fy + R + s * 0.42, Math.max(14, s * 0.4), '#ffffff');
        if (full) { const bz = 1 + Math.sin(t * 8) * 0.08; c.save(); c.translate(fx + R * 0.82, fy - R * 0.78); c.scale(bz, bz); const br = Math.max(11, s * 0.5); AR.glow(c, 0, 0, br * 2, 'rgba(255,230,90,.9)', 0.6); AR.circle(c, 0, 0, br, '#ffe35a'); c.strokeStyle = '#c0300a'; c.lineWidth = 2.5; c.stroke(); c.font = `900 ${br * 1.2}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('⚡', 0, s * 0.03); c.textBaseline = 'alphabetic'; c.restore(); }
      });
      if (!solo && !vs) label(`STAGE ${stage + 1}`, x0 + w / 2, by + s * 11.75, Math.max(12, s * 0.36), '#ffe35a');
      if (vs) label(`${wins[0]} : ${wins[1]}`, x0 + w / 2, by + s * 11.75, Math.max(13, s * 0.45), '#ffe35a');
    }
    function faceXY(b) { const s = L.s; return { x: L.cx + L.cw / 2, y: L.by + s * (boards.length === 2 ? (b.side ? 9.2 : 6.4) : 7) }; }
    function orbPos(o) {
      const p0 = boardMid(o.from); const p1 = warnPos(o.to); const k = clamp(o.t, 0, 1); const e = k * k * (3 - 2 * k);
      const cx = (p0.x + p1.x) / 2; const cy = Math.min(p0.y, p1.y) - (o.from === o.to ? L.s * 2.2 : L.s * 3);
      return { x: (1 - e) * (1 - e) * p0.x + 2 * (1 - e) * e * cx + e * e * p1.x, y: (1 - e) * (1 - e) * p0.y + 2 * (1 - e) * e * cy + e * e * p1.y };
    }
    function drawOrbs() {
      const s = L.s;
      orbs.forEach((o) => {
        const col = o.from.side ? ['#bfe4ff', '#3a8aff'] : ['#ffd0d8', '#ff4a6a']; const r = Math.max(15, s * (0.6 + Math.min(30, o.n) / 50));
        o.trail.forEach((p, i) => { c.globalAlpha = (i + 1) / o.trail.length * 0.4; AR.circle(c, p.x, p.y, r * (0.4 + i / o.trail.length * 0.5), col[1]); }); c.globalAlpha = 1;
        const p = orbPos(o); AR.glow(c, p.x, p.y, r * 2.2, col[1], 0.8);
        const g = c.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, r * 0.1, p.x, p.y, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, col[0]); g.addColorStop(1, col[1]); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#ffffff'; c.stroke();
        c.font = `900 ${Math.max(14, r * 0.95)}px "Fredoka", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = 'rgba(30,12,64,.95)'; c.strokeText(String(o.n), p.x, p.y); c.fillStyle = '#ffffff'; c.fillText(String(o.n), p.x, p.y); c.textBaseline = 'alphabetic';
      });
    }
    let padSig = '';
    function render() {
      if (bg) bg.draw(c, t, TUNE.lite); else c.clearRect(0, 0, L.W, L.H);
      boards.forEach(drawBoard); drawCenter(); drawOrbs(); gparts.draw(c, L.s);
      const sig = boards.map((b) => (b.gauge >= TUNE.gauge.max ? 1 : 0)).join('');
      if (sig !== padSig) { padSig = sig; boards.forEach((b, i) => { const btn = $(`#jlPad${i} .jl-sp`); if (btn) btn.classList.toggle('ready', b.gauge >= TUNE.gauge.max); }); }
    }

    // ----- 시작·끝 -----
    function intro() {
      const o = $('#jlOver');
      if (mode === 'cpu') {
        const ch = AR.CHARS.find((q) => q.key === OPP[stage]);
        o.innerHTML = `<div class="jl-panel intro"><small>STAGE ${stage + 1} / 6</small><img src="${AR.faceIcon(ch.key, 0)}" alt=""><h3>${esc(ch.name)}</h3><p>「${esc(ch.speech)}」</p></div>`;
      } else o.innerHTML = `<div class="jl-panel intro"><h3>${vs ? `${esc(S.names[0])} VS ${esc(S.names[1])}` : '혼자 끝없이'}</h3><p>준비… 시작!</p></div>`;
      o.classList.add('show');
      const go = () => { o.classList.remove('show'); started = true; boards.forEach((b) => spawn(b)); last = performance.now(); };
      if (manual) go(); else later(go, 2000);
    }
    function saveRec(stageWon) {
      if (jt || vs) return; const pr = prog(player); const b = boards[0];
      pr.chain = Math.max(pr.chain, b.maxChain); if (solo) pr.best = Math.max(pr.best, b.score); if (stageWon != null) pr.stage = Math.max(pr.stage, stageWon);
      const k = `${S.level}-jelly-p${player}`; if (!(S.best[k] >= b.score)) S.best[k] = b.score; A.save();
    }
    function matchEnd(loser) {
      if (over) return; over = true; bgm.stop(); const o = $('#jlOver');
      boards.forEach((b) => { if (b !== loser) b.face = 4; });
      if (solo) {
        SND.lose(); saveRec(null);
        o.innerHTML = `<div class="jl-panel over"><h3>끝!</h3><p>점수 <b>${boards[0].score.toLocaleString()}</b> · 최대 ${boards[0].maxChain}연쇄</p><div class="q-row"><button class="q-pbtn" id="jlAgain">🔁 다시</button><button class="q-pbtn ghost" id="jlRes">결과·놓친 단어</button></div></div>`;
      } else if (vs) {
        const wi = loser.side ? 0 : 1; wins[wi]++; SND.win();
        o.innerHTML = `<div class="jl-panel win"><img src="${AR.faceIcon(wi ? 'dong' : 'hyung', 4)}" alt=""><h3>${esc(S.names[wi])} 승리!</h3><p>${esc(S.names[0])} ${wins[0]} : ${wins[1]} ${esc(S.names[1])}</p><div class="q-row"><button class="q-pbtn" id="jlAgain">🔁 한 판 더</button><button class="q-pbtn ghost" id="jlRes">결과·놓친 단어</button></div></div>`;
      } else {
        const won = loser.side === 1;
        if (won) { SND.win(); saveRec(stage + 1); }
        else { SND.lose(); saveRec(null); }
        o.innerHTML = won
          ? `<div class="jl-panel win"><img src="${AR.faceIcon(OPP[stage], 3)}" alt=""><h3>${stage === 5 ? '🏆 젤리 왕국을 지켰어요!' : '이겼어요!'}</h3><p>점수 ${boards[0].score.toLocaleString()} · 최대 ${boards[0].maxChain}연쇄</p><div class="q-row">${stage < 5 ? '<button class="q-pbtn" id="jlNext">다음 상대 ▶</button>' : ''}<button class="q-pbtn ghost" id="jlRes">결과·놓친 단어</button></div></div>`
          : `<div class="jl-panel over"><img src="${AR.faceIcon(OPP[stage], 4)}" alt=""><h3>졌어요…</h3><p>${esc(AR.CHARS.find((q) => q.key === OPP[stage]).name)}에게 졌어요. 다시 도전!</p><div class="q-row"><button class="q-pbtn" id="jlAgain">🔁 다시 도전</button><button class="q-pbtn ghost" id="jlRes">결과·놓친 단어</button></div></div>`;
      }
      // 판 끝 복습: 이번 판에 나온 단어 카드(틀린 단어 먼저), 누르면 읽어 줌
      const humans = boards.filter((b) => b.ctrl === 'human' && b.log.length);
      const cards = [];
      humans.forEach((b) => { const seen = {}; b.log.forEach((r) => { const k = r.w.word; if (!seen[k]) { seen[k] = { w: r.w, bad: 0, ok: 0, who: b.key }; cards.push(seen[k]); } if (r.ok) seen[k].ok++; else seen[k].bad++; }); });
      cards.sort((a, b2) => (b2.bad > 0) - (a.bad > 0));
      if (cards.length) {
        const pan = o.querySelector('.jl-panel'); const row = pan.querySelector('.q-row'); const rv = document.createElement('div'); rv.className = 'jl-review';
        rv.innerHTML = `<p class="jr-head">📝 이번 판 단어 <small>누르면 읽어 줘요</small></p><div class="jr-list">${cards.slice(0, 16).map((cd, i) => `<button class="jr-card ${cd.bad ? 'bad' : 'ok'}" data-i="${i}">${vs ? `<em>${cd.who === 'hyung' ? '🔴' : '🔵'}</em>` : ''}<b class="en">${esc(cd.w.word)}</b><small>${esc(A.short(cd.w))}</small><i class="jr-mark">${cd.bad ? '✗' : '✓'}</i><span class="jr-say">🔊</span></button>`).join('')}</div>`;
        pan.insertBefore(rv, row);
        rv.querySelectorAll('.jr-card').forEach((bt) => bt.addEventListener('click', () => A.say(cards[+bt.dataset.i].w)));
      }
      const rb = $('#jlRes'); if (rb) rb.textContent = missed.length ? `📝 틀린 단어 연습 (${new Set(missed.map((w) => w.word)).size})` : '결과 보기';
      if (!jt) A.save();
      o.classList.add('show');
      const ag = $('#jlAgain'); if (ag) ag.onclick = () => play(mode, player, stage, wins);
      const nx = $('#jlNext'); if (nx) nx.onclick = () => play(mode, player, stage + 1);
      $('#jlRes').onclick = () => A.showResult('jelly', { big: solo ? `${boards[0].score.toLocaleString()}점` : vs ? `${esc(S.names[0])} ${wins[0]} : ${wins[1]} ${esc(S.names[1])}` : `STAGE ${stage + 1}`, sub: `최대 ${Math.max(...boards.map((b) => b.maxChain))}연쇄`, score: jt || vs ? null : boards[0].score, missed, again: () => setup(A, player), againMissed: null });
    }

    let raf; let last = performance.now();
    function loop(ts) {
      raf = requestAnimationFrame(loop);
      try {
        const w0 = performance.now(); const dt = Math.max(0, Math.min(0.05, (ts - last) / 1000)); if (perfOn) perfRec(ts - last); last = ts;
        if (manual) { render(); return; }
        if (started && !paused && !over) update(dt); else { t += dt; boards.forEach((b) => { b.parts.update(dt, L.s); if (b.cut) { b.cut.t += dt; if (b.cut.t >= b.cut.dur) b.cut = null; } }); }
        render(); if (perfOn) perfWork(performance.now() - w0);
      } catch (err) { if (window.console) console.error(err); }
    }
    // 확인용 도구: 같은 시간 간격(1/60초)으로 한 장면씩 넘기기 · 프레임 시간 재기
    const PF = { iv: [], wk: [], t0: performance.now() };
    function perfRec(ms) { if (PF.iv.length < 20000) PF.iv.push(ms); }
    function perfWork(ms) { if (PF.wk.length < 20000) PF.wk.push(ms); }
    const stat = (a) => { const q = a.slice().sort((x, y) => x - y); const avg = q.reduce((p, v) => p + v, 0) / Math.max(1, q.length); return { n: q.length, avg: +avg.toFixed(2), p95: +(q[Math.floor(q.length * 0.95)] || 0).toFixed(2), max: +(q[q.length - 1] || 0).toFixed(2) }; };
    window.__jl = {
      step(n) { for (let i = 0; i < (n || 1); i++) if (started && !paused && !over) update(1 / 60); render(); return this.info(); },
      until(fn, max) { for (let i = 0; i < (max || 6000); i++) { if (fn(boards)) break; if (started && !paused && !over) update(1 / 60); else break; } render(); return this.info(); },
      info() { return { t: +t.toFixed(2), over, states: boards.map((b) => b.state), chain: boards.map((b) => b.chain), max: boards.map((b) => b.maxChain), score: boards.map((b) => b.score), quiz: boards.map((b) => !!b.quiz), gauge: boards.map((b) => b.gauge), streak: boards.map((b) => b.streak), stats: boards.map((b) => b.stats), dead: boards.map((b) => b.dead), words: boards.map((b) => ({ qn: b.qn, retry: b.retry.length, log: b.log.length })) }; },
      perf() { return { interval: stat(PF.iv), work: stat(PF.wk), secs: +((performance.now() - PF.t0) / 1000).toFixed(1) }; },
      boards, TUNE,
      attack(i, n) { sendAttack(boards[i], n); }, quiz(i) { startQuiz(boards[i], 3, 300, 2); }, answer(i, k) { resolveQuiz(boards[i], k); }, end(i) { die(boards[i]); }, special(i) { boards[i].gauge = TUNE.gauge.max; useSpecial(boards[i]); },
    };
    A.onStop(() => { window.__jl = null; });
    raf = requestAnimationFrame(loop); A.onStop(() => cancelAnimationFrame(raf));
    intro();
  }

  window.TWJelly = { setup, _sim: { findGroups, popInfo, stepScore, simulate, gravity, newGrid, planPure, placePair, colHeight } };
})();
