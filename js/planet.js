/* 쌍둥이의 하루 영단어 — G-13 단어 행성 탐사 (요구사항 20장, 2026-11-29)
   밝은 외계 행성을 자동으로 나아가는 3D 레일 슈팅(three.js r128). 화면을 톡 하면 그곳으로 발사.
   뜻에 맞는 영어 단어 수정을 쏘고, 귀여운 슬라임·드론과 빛 구슬을 터뜨린다. 구역 4개 + 수정 골렘 보스.
   세계·생물·무기는 모두 자작. games.js 가 공용 도구(+ loadThree)를 api 로 넘겨준다. */
(() => {
  'use strict';
  let A = null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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
    shot: () => { tone(1400, 300, 0.12, 'sawtooth', 0.04); noise(0.06, 0.05, 3000, 'highpass'); },
    hit: () => { tone(600, 1200, 0.06, 'square', 0.04); },
    pop: () => { tone(500, 1500, 0.15, 'triangle', 0.06); noise(0.15, 0.07, 1500); },
    big: () => { noise(0.6, 0.2, 400); tone(140, 40, 0.6, 'sawtooth', 0.08); },
    reload: () => { tone(300, 300, 0.05, 'square', 0.04); tone(500, 500, 0.06, 'square', 0.04, 0.35); tone(800, 800, 0.08, 'square', 0.04, 0.7); },
    empty: () => tone(200, 180, 0.05, 'square', 0.03),
    hurt: () => { tone(400, 80, 0.35, 'sawtooth', 0.07); noise(0.25, 0.1, 700); },
    orb: () => tone(300, 500, 0.3, 'sine', 0.03),
    word: () => [784, 988, 1319].forEach((f, i) => tone(f, f, 0.1, 'square', 0.04, i * 0.06)),
    move: () => tone(220, 330, 0.4, 'triangle', 0.04),
  };
  function addSongs(S) {
    if (S.pl1) return;
    S.pl1 = { bpm: 116, wave: 'triangle', mel: [76, 0, 79, 83, 0, 81, 79, 76, 74, 0, 76, 79, 0, 0, 0, 0, 76, 0, 79, 84, 0, 83, 81, 79, 81, 0, 79, 76, 74, 0, 0, 0], bass: [40, 40, 45, 45, 43, 43, 38, 38], bw: 'sine', mv: 0.1, pluck: true, hat: true };
    S.pl2 = { bpm: 98, wave: 'sine', mel: [69, 0, 72, 0, 76, 0, 79, 0, 77, 0, 74, 0, 72, 0, 0, 0, 67, 0, 71, 0, 74, 0, 77, 0, 76, 0, 72, 0, 69, 0, 0, 0], bass: [33, 33, 38, 38, 36, 36, 31, 31], bw: 'sine', mv: 0.12, vib: true, pluck: true };
    S.pl3 = { bpm: 108, wave: 'triangle', mel: [64, 67, 71, 76, 74, 71, 67, 71, 62, 66, 69, 74, 72, 69, 66, 69, 60, 64, 67, 72, 71, 67, 64, 67, 59, 62, 66, 71, 69, 66, 62, 0], bass: [40, 40, 38, 38, 36, 36, 35, 35], bw: 'sine', mv: 0.08, pluck: true };
    S.plboss = { bpm: 168, wave: 'sawtooth', mel: [62, 0, 62, 65, 0, 69, 68, 0, 62, 0, 62, 70, 0, 69, 67, 0, 60, 0, 60, 64, 0, 67, 66, 0, 69, 0, 72, 74, 72, 70, 69, 67], bass: [38, 38, 36, 36, 34, 34, 33, 33], bw: 'square', mv: 0.035, drum: true };
  }

  // ---------- 구역 4개 ----------
  const ZONES = [
    { name: '붉은 풀밭', en: 'CRIMSON MEADOW', song: 'pl1', sky: ['#5aa0ff', '#ffc4ec'], fog: '#ffc8e8', ground: '#c42a66', grass: ['#ff3a6a', '#e8306a', '#ff7aa0'], light: '#ffe8f4', hemiG: '#c0306a' },
    { name: '빛나는 버섯 숲', en: 'GLOW MUSHROOM WOODS', song: 'pl2', sky: ['#1a1a5a', '#a86ae8'], fog: '#5a3a9a', ground: '#341a5a', grass: ['#6a3ac8', '#4a2aa8', '#8a5ae8'], light: '#c8c0ff', hemiG: '#3a1a6a' },
    { name: '수정 동굴', en: 'CRYSTAL CAVERN', song: 'pl3', sky: ['#0a0818', '#3a1a5a'], fog: '#2a1a48', ground: '#2a2044', grass: ['#3a8ad8', '#5ad8e8', '#2a6aa8'], light: '#b0e8ff', hemiG: '#2a2050' },
    { name: '첨탑', en: 'THE SPIRE', song: 'plboss', sky: ['#ff8a5a', '#ffe2a8'], fog: '#ffc8a0', ground: '#6a3a7a', grass: ['#ff9a3a', '#ffcf3a', '#ff6a5a'], light: '#fff0d8', hemiG: '#8a3a6a' },
  ];
  const ZLEN = 240;   // 구역 하나의 길이 (z)
  // 멈추는 곳: 구역마다 3곳(보스 구역은 2곳 + 보스)
  const STOPS = []; ZONES.forEach((z, zi) => { [0.28, 0.6, 0.9].forEach((f, k) => { if (zi === 3 && k === 2) return; STOPS.push({ zi, d: zi * ZLEN + f * ZLEN }); }); });
  STOPS.push({ zi: 3, d: 3 * ZLEN + 0.92 * ZLEN, boss: true });
  const pathX = (d) => Math.sin(d * 0.018) * 7 + Math.sin(d * 0.007) * 10;

  // ---------- 저장 ----------
  const PT = () => (/[?&]pltest=(\w+)/.exec(location.search) || [])[1] || null;   // 확인용: god(안 다침) · boss(보스 바로). 기록 저장 안 함
  function prog(p) { const S = A.S; S.planet = S.planet || {}; const k = `${S.level}-p${p}`; S.planet[k] = S.planet[k] || { best: 0, acc: 0, zone: 0, stars: [0, 0, 0, 0], dex: [] }; return S.planet[k]; }

  // =========================================================
  // 시작 화면
  // =========================================================
  function setup(api, player) {
    A = api; addSongs(A.BGM_SONGS); A.stop(); A.setTheme();
    const S = A.S; const esc = A.esc;
    let who = player != null ? player : (S.planetWho || 0);
    const draw = () => {
      const pr = prog(who);
      A.app().innerHTML = `
        ${A.topBar('🪐 단어 행성 탐사')}
        <div class="pls">
          <div class="pls-sky"><i class="pls-moon"></i><i class="pls-spire"></i></div>
          <p class="pls-goal">임무 · 첨탑의 수정 골렘에게서 행성을 지켜요</p>
          <h2 class="pls-title">단어 행성 탐사</h2>
          <p class="pls-desc">탐사선이 저절로 나아가요. 화면을 <b>톡</b> 하면 그곳으로 쏴요! 위에 나온 <b>뜻</b>에 맞는 <b>영어 단어 수정</b>을 맞히고, 슬라임·드론과 날아오는 빛 구슬을 터뜨려요.</p>
          <dl class="sks-keys pls-keys"><dt>쏘기</dt><dd>화면 톡 · 마우스 클릭</dd><dt>재장전</dt><dd>🔄 버튼 · R (다 쓰면 자동)</dd><dt>단어 폭탄</dt><dd>💥 버튼 · Space — 단어 3번 연속 정답마다 1개</dd><dt>구역</dt><dd>붉은 풀밭 → 빛나는 버섯 숲 → 수정 동굴 → 첨탑(보스)</dd></dl>
          <div class="sks-row"><span class="sks-lab">탐사대원</span>${[0, 1].map((p) => `<button class="sks-who ${p === who ? 'on' : ''}" data-p="${p}">${p ? '🔵' : '🔴'} ${esc(S.names[p])}</button>`).join('')}</div>
          <p class="pls-rec">🏆 최고 ${pr.best.toLocaleString()}점 · 명중률 ${pr.acc}% · 도달 구역 ${pr.zone}/4 · 별 ${pr.stars.map((s) => '★'.repeat(s) + '☆'.repeat(3 - s)).join(' ')}</p>
          <p class="pls-rec">📖 맞힌 단어 도감 <b>${pr.dex.length}</b>개${pr.dex.length ? ` — ${pr.dex.slice(-12).map((w) => esc(w)).join(', ')}${pr.dex.length > 12 ? ' …' : ''}` : ''}</p>
          <button class="sks-start pls-start" id="plStart">🚀 탐사 시작!</button>
          <p class="pls-note" id="plNote"></p>
          <p class="pool-count">${esc(A.level().name)} · ${esc(A.rangeLabel())} · ${A.DIFFS[S.diff]}</p>
        </div>`;
      A.bindQuit(false);
      A.app().querySelectorAll('.sks-who').forEach((b) => (b.onclick = () => { who = +b.dataset.p; S.planetWho = who; A.save(); draw(); }));
      const note = A.app().querySelector('#plNote');
      if (!A.hasWebGL()) { note.textContent = '이 기기·브라우저에서는 3D 게임을 할 수 없어요.'; A.app().querySelector('#plStart').disabled = true; return; }
      A.app().querySelector('#plStart').onclick = () => {
        note.textContent = '행성으로 날아가는 중… (3D 준비)'; A.app().querySelector('#plStart').disabled = true;
        A.loadThree().then(() => play(who)).catch(() => { note.textContent = '3D 를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'; A.app().querySelector('#plStart').disabled = false; });
      };
    };
    draw();
  }

  // =========================================================
  // 게임
  // =========================================================
  function play(player) {
    A.stop(); A.setTheme();
    const THREE = window.THREE; const S = A.S; const esc = A.esc; const pt = PT();
    const DF = { easy: { hp: 0.8, orb: 0.6, dmg: 12 }, normal: { hp: 1, orb: 1, dmg: 16 }, hard: { hp: 1.3, orb: 1.35, dmg: 20 } }[S.diff];
    const P = A.pool(); let wq = A.T().shuffle(P);

    A.app().innerHTML = `
      <div class="pl-wrap" id="plWrap">
        ${A.topBar('🪐 단어 행성 탐사', '<button class="btn ghost small" id="plMusic">🎵</button><button class="btn ghost small" id="plPause">⏸</button>')}
        <div class="pl-stage" id="plStage">
          <div class="pl-zone" id="plZone"><b>◆</b><span id="plZoneName"></span><small id="plDist"></small></div>
          <div class="pl-mean" id="plMean"></div>
          <div class="pl-boss" id="plBoss"><span>수정 골렘</span><b><i id="plBossHp"></i></b></div>
          <div class="pl-cross" id="plCross"></div>
          <div class="pl-bars"><div class="pl-bar hp"><i id="plHp"></i><span id="plHpN">100</span></div><div class="pl-bar sh"><i id="plSh"></i><span id="plShN">50</span></div></div>
          <div class="pl-ammo"><b id="plAmmo">30</b><small id="plRes">/ 120</small><button id="plReload" aria-label="재장전">🔄</button><button id="plBomb" aria-label="단어 폭탄">💥<em id="plBombN">0</em></button></div>
          <div class="pl-score" id="plScore">0</div>
          <div class="pl-banner" id="plBanner"></div>
          <div class="pl-flash" id="plFlash"></div>
          <div class="pl-over" id="plOver"></div>
        </div>
      </div>`;
    A.bindQuit(); A.fullScreen();
    const $ = (q) => A.app().querySelector(q);
    const stage = $('#plStage');

    // ----- three.js 기본 -----
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    stage.insertBefore(renderer.domElement, stage.firstChild);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 600);
    scene.add(camera);
    const hemi = new THREE.HemisphereLight(0xffffff, 0xc0306a, 0.85); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 0.75); sun.position.set(30, 60, 20); scene.add(sun);
    scene.fog = new THREE.Fog(0xffc8e8, 40, 190);
    const fit = () => { const w = stage.clientWidth; const h = stage.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); if (window.__plGun) window.__plGun(); };
    const halfW = (d) => d * Math.tan(31 * Math.PI / 180) * camera.aspect;
    const wrapFit = () => { const wrap = $('#plWrap'); if (wrap) wrap.style.height = `${Math.max(360, window.innerHeight - wrap.getBoundingClientRect().top - 4)}px`; fit(); };
    wrapFit(); window.addEventListener('resize', wrapFit); A.onStop(() => window.removeEventListener('resize', wrapFit));
    const lam = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0x000000 });
    const glowMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o == null ? 0.9 : o, blending: THREE.AdditiveBlending, depthWrite: false });
    const disposables = [];
    A.onStop(() => { scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); } }); disposables.forEach((d) => d.dispose()); renderer.dispose(); });

    // 하늘: 그라데이션 공 (구역마다 색 바꿈)
    const skyCv = document.createElement('canvas'); skyCv.width = 4; skyCv.height = 256; const skyTex = new THREE.CanvasTexture(skyCv);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })); scene.add(sky);
    function paintSky(z) { const g = skyCv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, z.sky[0]); gr.addColorStop(0.55, z.sky[1]); gr.addColorStop(1, z.fog); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); skyTex.needsUpdate = true; }
    // 하늘의 큰 행성·달 (카메라를 따라감)
    const skyDeco = new THREE.Group(); scene.add(skyDeco);
    const planetBig = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 20), new THREE.MeshBasicMaterial({ color: 0xffd0f0, transparent: true, opacity: 0.55, fog: false })); planetBig.position.set(-140, 150, -380); skyDeco.add(planetBig);
    const ring = new THREE.Mesh(new THREE.RingGeometry(80, 96, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, fog: false })); ring.position.copy(planetBig.position); ring.rotation.set(1.2, 0.3, 0.4); skyDeco.add(ring);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(18, 20, 14), new THREE.MeshBasicMaterial({ color: 0xc8e8ff, fog: false })); moon.position.set(160, 120, -360); skyDeco.add(moon);

    // 땅 (긴 평면, 구역마다 색)
    const groundGeo = new THREE.PlaneGeometry(400, ZLEN * 4 + 200, 60, 160); groundGeo.rotateX(-Math.PI / 2);
    const gpos = groundGeo.attributes.position; const gcol = []; const R = rng(7);
    for (let i = 0; i < gpos.count; i++) {
      const x = gpos.getX(i); const z = gpos.getZ(i) - (ZLEN * 2); const d = -z;
      const px = pathX(d); const off = Math.abs(x - px);
      let y = Math.sin(x * 0.05) * Math.cos(z * 0.04) * 2.5 + Math.sin(x * 0.13 + z * 0.09) * 1.2;
      if (off > 28) y += (off - 28) * 0.18 + Math.sin(x * 0.03 + z * 0.02) * 6;
      if (off < 9) y *= 0.25;
      gpos.setY(i, y - 1.6); gpos.setZ(i, z);
      const zi = clamp(Math.floor(d / ZLEN), 0, 3); const col = new THREE.Color(ZONES[zi].ground); col.offsetHSL(0, 0, (R() - 0.5) * 0.08 + (off < 6 ? 0.08 : 0)); gcol.push(col.r, col.g, col.b);
    }
    groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(gcol, 3)); groundGeo.computeVertexNormals();
    const ground = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ vertexColors: true })); scene.add(ground);
    const groundY = (x, z) => { const d = -z; const px = pathX(d); const off = Math.abs(x - px); let y = Math.sin(x * 0.05) * Math.cos(z * 0.04) * 2.5 + Math.sin(x * 0.13 + z * 0.09) * 1.2; if (off > 28) y += (off - 28) * 0.18 + Math.sin(x * 0.03 + z * 0.02) * 6; if (off < 9) y *= 0.25; return y - 1.6; };

    // ----- 꾸밈 (구역마다) -----
    const zoneGroups = ZONES.map(() => { const g = new THREE.Group(); scene.add(g); return g; });
    const anim = [];   // 흔들리거나 빛나는 것
    function scatter(zi, n, minOff, maxOff, fn) {
      const r = rng(100 + zi * 17 + n);
      for (let i = 0; i < n; i++) {
        const d = zi * ZLEN + r() * ZLEN; const side = r() < 0.5 ? -1 : 1; const off = minOff + r() * (maxOff - minOff);
        const x = pathX(d) + side * off; const z = -d; fn(x, groundY(x, z), z, r, side);
      }
    }
    // 풀 (InstancedMesh)
    ZONES.forEach((Z, zi) => {
      const geo = new THREE.ConeGeometry(0.35, 1.6, 4); geo.translate(0, 0.8, 0);
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), 1400); const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const sc = new THREE.Vector3(); const col = new THREE.Color();
      const r = rng(500 + zi); let k = 0;
      for (let i = 0; i < 1400; i++) {
        const d = zi * ZLEN + r() * ZLEN; const side = r() < 0.5 ? -1 : 1; const off = 5 + r() * 45; const x = pathX(d) + side * off; const z = -d;
        q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5)); const s = 0.6 + r() * 1.2; sc.set(s, s * (0.8 + r() * 0.8), s);
        m.compose(new THREE.Vector3(x, groundY(x, z), z), q, sc); mesh.setMatrixAt(k, m); col.set(Z.grass[k % 3]); mesh.setColorAt(k, col); k++;
      }
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; zoneGroups[zi].add(mesh);
    });
    // 구역별 큰 꾸밈
    function jellyTree(x, y, z, s, col) {
      const g = new THREE.Group(); g.position.set(x, y, z);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * s, 0.4 * s, 4 * s, 8), lam(0x8ad8ff, 0x1a4a6a)); stem.position.y = 2 * s; g.add(stem);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(2.2 * s, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, transparent: true, opacity: 0.85 })); cap.position.y = 4 * s; g.add(cap);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.03 * s, 2.4 * s, 4), glowMat(col, 0.7)); t2.position.set(Math.cos(a) * 1.8 * s, 2.9 * s, Math.sin(a) * 1.8 * s); g.add(t2); }
      anim.push({ o: cap, k: 'pulse', ph: x });
      return g;
    }
    function crystal(x, y, z, s, col) {
      const g = new THREE.Group(); g.position.set(x, y, z);
      for (let i = 0; i < 4; i++) { const h = (2 + Math.random() * 4) * s; const m = new THREE.Mesh(new THREE.ConeGeometry(0.7 * s, h, 5), new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.45, transparent: true, opacity: 0.88 })); m.position.set((Math.random() - 0.5) * 2 * s, h / 2, (Math.random() - 0.5) * 2 * s); m.rotation.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6); g.add(m); }
      return g;
    }
    function rockArch(x, y, z, s) {
      const g = new THREE.Group(); g.position.set(x, y, z);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(9 * s, 2.4 * s, 8, 16, Math.PI), lam(0x7a6a8a)); arch.rotation.y = Math.random() * 3; g.add(arch);
      for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 * s, 0), lam([0xff6ad8, 0xffa040, 0x8a4ad8][i % 3], 0x401030)); const a = i / 4 * Math.PI; sp.position.set(Math.cos(a) * 9 * s, Math.sin(a) * 9 * s + 1, 0); sp.rotation.y = arch.rotation.y; g.add(sp); }
      return g;
    }
    function mushroom(x, y, z, s, col) {
      const g = new THREE.Group(); g.position.set(x, y, z);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * s, 0.5 * s, 3 * s, 8), lam(0xe8e0ff, 0x302050)); st.position.y = 1.5 * s; g.add(st);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.8 * s, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.8 })); cap.position.y = 3 * s; g.add(cap);
      for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 6, 4), glowMat(0xffffff, 0.9)); const a = i * 1.3; sp.position.set(Math.cos(a) * 1.1 * s, 3.9 * s, Math.sin(a) * 1.1 * s); g.add(sp); }
      anim.push({ o: cap, k: 'pulse', ph: z });
      return g;
    }
    function orange(x, y, z, s) { const g = new THREE.Group(); g.position.set(x, y, z); for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.35 * s, 3.2 * s, 4), lam(0xff8a2a, 0x602000)); const a = i / 7 * Math.PI * 2; l.position.set(Math.cos(a) * 0.6 * s, 1.4 * s, Math.sin(a) * 0.6 * s); l.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); g.add(l); } anim.push({ o: g, k: 'sway', ph: x }); return g; }
    scatter(0, 14, 10, 40, (x, y, z, r) => zoneGroups[0].add(jellyTree(x, y, z, 0.8 + r() * 0.8, [0x5ad8ff, 0x8a8aff, 0x5affd8][Math.floor(r() * 3)])));
    scatter(0, 22, 7, 35, (x, y, z, r) => zoneGroups[0].add(orange(x, y, z, 0.7 + r() * 0.6)));
    scatter(0, 6, 18, 42, (x, y, z, r) => zoneGroups[0].add(rockArch(x, y, z, 0.7 + r() * 0.5)));
    scatter(0, 10, 12, 45, (x, y, z, r) => zoneGroups[0].add(crystal(x, y, z, 0.8 + r(), 0xff6ad8)));
    scatter(1, 34, 7, 40, (x, y, z, r) => zoneGroups[1].add(mushroom(x, y, z, 0.7 + r() * 1.3, [0x3ad8ff, 0x5a8aff, 0xff5ad8, 0x7affb0][Math.floor(r() * 4)])));
    scatter(1, 10, 14, 40, (x, y, z, r) => zoneGroups[1].add(jellyTree(x, y, z, 1 + r() * 0.8, 0xb06aff)));
    scatter(2, 40, 7, 30, (x, y, z, r) => zoneGroups[2].add(crystal(x, y, z, 0.8 + r() * 1.6, [0x8a5aff, 0x3ad8ff, 0xff5ad8][Math.floor(r() * 3)])));
    scatter(2, 24, 12, 26, (x, y, z, r) => { const sp = new THREE.Mesh(new THREE.ConeGeometry(2 + r() * 2, 14 + r() * 10, 6), lam(0x2a2040)); sp.rotation.x = Math.PI; sp.position.set(x, y + 22, z); zoneGroups[2].add(sp); });
    scatter(3, 16, 8, 36, (x, y, z, r) => zoneGroups[3].add(orange(x, y, z, 0.8 + r() * 0.8)));
    scatter(3, 12, 10, 40, (x, y, z, r) => zoneGroups[3].add(crystal(x, y, z, 0.8 + r(), 0xffcf3a)));
    // 떠 있는 섬: 아래로 뾰족한 바위 + 윗면 풀 + 매달린 수정 + 작은 폭포 빛줄기
    function floatIsle(x, y, z, s, top, cry) {
      const g = new THREE.Group(); g.position.set(x, y, z);
      const rockI = new THREE.Mesh(new THREE.ConeGeometry(4 * s, 7 * s, 7), new THREE.MeshLambertMaterial({ color: 0x7a5a8a, flatShading: true })); rockI.rotation.x = Math.PI; rockI.position.y = -3.5 * s; g.add(rockI);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(4.2 * s, 4 * s, 0.8 * s, 7), lam(top)); g.add(cap);
      for (let i = 0; i < 4; i++) { const a = i * 1.6; const t2 = orange(Math.cos(a) * 2.2 * s, 0.4 * s, Math.sin(a) * 2.2 * s, 0.5 * s); g.add(t2); }
      for (let i = 0; i < 3; i++) { const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.4 * s, 2 * s, 5), new THREE.MeshLambertMaterial({ color: cry, emissive: cry, emissiveIntensity: 0.6 })); c2.rotation.x = Math.PI; c2.position.set((i - 1) * 1.4 * s, -1.6 * s - i * 0.5 * s, 1.2 * s); g.add(c2); }
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(0.8 * s, 9 * s), new THREE.MeshBasicMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })); fall.position.set(3.8 * s, -4.5 * s, 0); fall.rotation.y = Math.PI / 2; g.add(fall);
      anim.push({ o: g, k: 'float', ph: x, y0: y });
      return g;
    }
    [[0, 0xff5a8a, 0x5ad8ff], [1, 0x6a3ac8, 0x3ad8ff], [3, 0xff9a3a, 0x7af0ff]].forEach(([zi2, top, cry]) => scatter(zi2, 5, 30, 70, (x, y, z, r) => zoneGroups[zi2].add(floatIsle(x, y + 18 + r() * 14, z, 0.8 + r() * 0.8, top, cry))));
    // 길가의 빛나는 돌 (길 안내)
    ZONES.forEach((Z, zi2) => {
      const geo = new THREE.DodecahedronGeometry(0.35, 0); const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: zi2 === 0 || zi2 === 3 ? 0.25 : 0.7 }), 90);
      const m = new THREE.Matrix4(); const col = new THREE.Color(); const r = rng(900 + zi2);
      for (let i = 0; i < 90; i++) { const d = zi2 * ZLEN + (i / 45 | 0) * 2.5 + (i % 45) / 45 * ZLEN; const side = i % 2 ? 1 : -1; const x = pathX(d) + side * (6.5 + r() * 1.5); const z = -d; const s = 0.6 + r() * 0.9; m.makeScale(s, s * 0.7, s); m.setPosition(x, groundY(x, z) + 0.1, z); mesh.setMatrixAt(i, m); col.set([0x7af0ff, 0xff8ad8, 0xfff4b0][i % 3]); mesh.setColorAt(i, col); }
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; zoneGroups[zi2].add(mesh);
    });
    // 빛나는 꽃 (줄기 + 꽃잎 5장 + 빛 꽃술)
    function glowFlower(x, y, z, s, col) {
      const g = new THREE.Group(); g.position.set(x, y, z);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 1.6 * s, 5), lam(0x3a8a5a)); st.position.y = 0.8 * s; g.add(st);
      for (let i = 0; i < 5; i++) { const pe = new THREE.Mesh(new THREE.SphereGeometry(0.28 * s, 8, 6), new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.35 })); const a = i / 5 * Math.PI * 2; pe.scale.set(1, 0.35, 0.6); pe.position.set(Math.cos(a) * 0.3 * s, 1.65 * s, Math.sin(a) * 0.3 * s); pe.rotation.y = -a; g.add(pe); }
      const ctr = new THREE.Mesh(new THREE.SphereGeometry(0.16 * s, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff4b0 })); ctr.position.y = 1.72 * s; g.add(ctr);
      anim.push({ o: g, k: 'sway', ph: z });
      return g;
    }
    scatter(0, 40, 6, 22, (x, y, z, r) => zoneGroups[0].add(glowFlower(x, y, z, 0.8 + r() * 0.8, [0xfff4b0, 0x7af0ff, 0xffffff][Math.floor(r() * 3)])));
    scatter(3, 30, 6, 22, (x, y, z, r) => zoneGroups[3].add(glowFlower(x, y, z, 0.8 + r() * 0.8, [0xff5a8a, 0xb06aff, 0xffffff][Math.floor(r() * 3)])));
    // 버섯 숲·동굴: 땅에서 피어오르는 빛 포자
    [1, 2].forEach((zi2) => {
      const geo = new THREE.BufferGeometry(); const pp = []; const r = rng(77 + zi2);
      for (let i = 0; i < 260; i++) { const d = zi2 * ZLEN + r() * ZLEN; const x = pathX(d) + (r() - 0.5) * 60; pp.push(x, groundY(x, -d) + r() * 10, -d); }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: zi2 === 1 ? 0x7affd8 : 0xb0a0ff, size: 0.45, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      zoneGroups[zi2].add(pts); anim.push({ o: pts, k: 'rise', ph: 0 });
    });
    // 동굴 천장 띠 (어두운 바위 아치)
    for (let i = 0; i < 8; i++) { const d = 2 * ZLEN + 20 + i * 28; const x = pathX(d); const arch = new THREE.Mesh(new THREE.TorusGeometry(22, 4, 6, 14, Math.PI), new THREE.MeshLambertMaterial({ color: 0x241a38, flatShading: true })); arch.position.set(x, groundY(x, -d) - 4, -d); zoneGroups[2].add(arch);
      for (let k = 0; k < 5; k++) { const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3, 5), new THREE.MeshLambertMaterial({ color: 0x8a5aff, emissive: 0x8a5aff, emissiveIntensity: 0.7 })); const a = 0.4 + k * 0.58; c2.position.set(x + Math.cos(a) * 18, groundY(x, -d) - 4 + Math.sin(a) * 18, -d); c2.rotation.z = a + Math.PI / 2; zoneGroups[2].add(c2); } }
    // 첨탑 (멀리서도 보이는 목적지)
    const spire = new THREE.Group(); const sd = 3 * ZLEN + 0.97 * ZLEN; spire.position.set(pathX(sd) + 14, groundY(pathX(sd), -sd) - 2, -sd - 75); scene.add(spire);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3, 9, 90, 10), lam(0xe8d8ff, 0x302060)); tower.position.y = 45; spire.add(tower);
    for (let i = 0; i < 5; i++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(10 - i * 1.3, 0.5, 6, 24), glowMat(0x7af0ff, 0.6)); rg.rotation.x = Math.PI / 2; rg.position.y = 15 + i * 16; spire.add(rg); anim.push({ o: rg, k: 'spin', ph: i }); }
    const topC = new THREE.Mesh(new THREE.OctahedronGeometry(6, 0), new THREE.MeshLambertMaterial({ color: 0x7af0ff, emissive: 0x3ab8ff, emissiveIntensity: 0.9 })); topC.position.y = 98; spire.add(topC); anim.push({ o: topC, k: 'spin2', ph: 0 });
    const spireGlow = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 12), glowMat(0x7af0ff, 0.25)); spireGlow.position.y = 98; spire.add(spireGlow);
    // 떠다니는 빛 입자
    const dustGeo = new THREE.BufferGeometry(); const dp = []; for (let i = 0; i < 400; i++) dp.push((Math.random() - 0.5) * 120, Math.random() * 30, -Math.random() * ZLEN * 4); dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(dust);

    // ----- 손에 든 에너지 수집기 (카메라에 붙음) -----
    const gun = new THREE.Group(); camera.add(gun); let gunX = 0.55; gun.position.set(0.55, -0.48, -1.1);
    window.__plGun = () => { gunX = Math.min(0.55, halfW(1.1) * 0.55); const sc = Math.min(0.9, 0.25 + camera.aspect * 0.65); gun.scale.setScalar(sc); }; window.__plGun(); A.onStop(() => { window.__plGun = null; });
    const std = (c, e, ei) => new THREE.MeshStandardMaterial({ color: c, emissive: e || 0x000000, emissiveIntensity: ei || 1, roughness: 0.45, metalness: 0.2 });
    const gb = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); gun.add(b); return b; };
    const gc = (rt, rb, h, m, x, y, z, seg) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 16), m); c.rotation.x = Math.PI / 2; c.position.set(x, y, z); gun.add(c); return c; };
    const gWhite = std(0xf4f4f8); const gDark = std(0x2a2a34); const gOr = std(0xff7a2a); const gGlow = std(0x7af0ff, 0x3ab8ff, 1.2);
    // 몸통(둥근 흰 외장) + 검은 윗판 + 주황 옆줄
    gb(0.16, 0.16, 0.62, gWhite, 0, 0, 0); gc(0.08, 0.08, 0.62, gWhite, 0, 0.08, 0, 14); gc(0.08, 0.08, 0.62, gWhite, 0, -0.08, 0, 14);
    gb(0.1, 0.05, 0.52, gDark, 0, 0.17, -0.02);
    [-1, 1].forEach((sx) => { gb(0.012, 0.04, 0.5, gOr, sx * 0.082, 0.02, -0.02); for (let k = 0; k < 4; k++) gb(0.014, 0.012, 0.06, gDark, sx * 0.083, -0.06, 0.1 + k * 0.04 - 0.1); });
    // 위: 유리 에너지 통 + 안에서 빛나는 액체
    gc(0.05, 0.05, 0.3, new THREE.MeshPhongMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, shininess: 150, specular: 0xffffff }), 0, 0.25, 0.02, 12);
    const tankFluid = gc(0.035, 0.035, 0.28, new THREE.MeshBasicMaterial({ color: 0x7af0ff }), 0, 0.25, 0.02, 10);
    gc(0.06, 0.06, 0.03, gDark, 0, 0.25, -0.13, 12);
    // 총열: 주황 덮개 + 고리 3개 + 갈래 총구
    gc(0.055, 0.065, 0.3, gOr, 0, 0.02, -0.44, 14);
    for (let k = 0; k < 3; k++) gc(0.072, 0.072, 0.018, gDark, 0, 0.02, -0.34 - k * 0.07, 14);
    [0, 1, 2].forEach((k) => { const a = k / 3 * Math.PI * 2 + Math.PI / 2; const pr = gb(0.022, 0.022, 0.1, gDark, Math.cos(a) * 0.05, 0.02 + Math.sin(a) * 0.05, -0.62); pr.rotation.z = a; });
    // 손잡이(홈) + 방아쇠 울 + 개머리
    const grip = gb(0.085, 0.24, 0.11, gDark, 0, -0.19, 0.15); grip.rotation.x = 0.25;
    for (let k = 0; k < 4; k++) { const rid = gb(0.09, 0.012, 0.115, std(0x40404e), 0, -0.12 - k * 0.045, 0.165 + k * 0.012); rid.rotation.x = 0.25; }
    gb(0.02, 0.07, 0.12, gDark, 0, -0.1, 0.02); gb(0.12, 0.1, 0.1, gWhite, 0, -0.02, 0.34);
    const barrelTip = gc(0.03, 0.03, 0.04, gGlow, 0, 0.02, -0.6, 10);
    const ammoCv = document.createElement('canvas'); ammoCv.width = 128; ammoCv.height = 64; const ammoTex = new THREE.CanvasTexture(ammoCv);
    const screenM = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshBasicMaterial({ map: ammoTex })); screenM.position.set(-0.085, 0.05, 0.1); screenM.rotation.y = -Math.PI / 2 + 0.25; gun.add(screenM);
    function paintAmmo() { const g = ammoCv.getContext('2d'); g.fillStyle = '#0a2a3a'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#5af0ff'; g.lineWidth = 4; g.strokeRect(2, 2, 124, 60); g.fillStyle = ammo > 5 ? '#7af0ff' : '#ff6a7a'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(reloading > 0 ? '··' : String(ammo), 64, 34); ammoTex.needsUpdate = true; }
    const flashLight = new THREE.PointLight(0x7af0ff, 0, 6); flashLight.position.set(0, 0.02, -0.7); gun.add(flashLight);

    // ----- 상태 -----
    let dist = pt === 'boss' ? STOPS[STOPS.length - 2].d + 4 : 0; let stopI = pt === 'boss' ? STOPS.length - 1 : 0; let moving = true; let encounter = null;
    let hp = 100; let shield = 50; let shieldT = 0; let ammo = 30; let reserve = 120; let reloading = 0; let bombs = 0; let score = 0; let shots = 0; let hits = 0;
    let streak = 0; let zi = -1; let t = 0; let paused = false; let over = false; let recoil = 0; let shake = 0; let boss = null;
    const missed = []; const dexNew = []; let wordOk = 0; let wordTry = 0; const zoneStat = ZONES.map(() => ({ ok: 0, tries: 0, hpLost: 0 }));
    let enemies = []; let orbs = []; let words = []; let fxs = []; let tracers = [];
    const bgm = A.makeBgm(); A.onStop(() => bgm.dispose());
    const musicBtn = () => $('#plMusic').classList.toggle('off', !bgm.on);
    $('#plMusic').onclick = () => { bgm.setOn(!bgm.on); musicBtn(); }; musicBtn();
    const timers = []; const later = (fn, ms) => timers.push(setTimeout(fn, ms)); A.onStop(() => timers.forEach(clearTimeout));

    // ----- HUD -----
    let hk = '';
    function hud() {
      const k = `${Math.ceil(hp)}|${Math.ceil(shield)}|${ammo}|${reserve}|${bombs}|${score}|${reloading > 0}|${boss ? Math.ceil(boss.hp) : ''}`; if (k === hk) return; hk = k;
      $('#plHp').style.width = `${hp}%`; $('#plHpN').textContent = Math.ceil(hp); $('#plSh').style.width = `${shield * 2}%`; $('#plShN').textContent = Math.ceil(shield);
      $('#plAmmo').textContent = reloading > 0 ? '…' : ammo; $('#plRes').textContent = `/ ${reserve}`; $('#plBombN').textContent = bombs; $('#plBomb').disabled = bombs < 1;
      $('#plScore').textContent = score.toLocaleString(); paintAmmo();
      if (boss) $('#plBossHp').style.width = `${clamp(boss.hp / boss.max, 0, 1) * 100}%`;
    }
    let bannerT; function banner(html, cls, ms) { const b = $('#plBanner'); b.innerHTML = html; b.className = `pl-banner show ${cls || ''}`; clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), ms || 1600); }
    A.onStop(() => clearTimeout(bannerT));
    function flash(col) { const f = $('#plFlash'); f.style.background = col; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
    function setZone(i) {
      zi = i; const Z = ZONES[i]; paintSky(Z); scene.fog.color.set(Z.fog); hemi.color.set(Z.light); hemi.groundColor.set(Z.hemiG);
      scene.fog.near = i === 2 ? 20 : 40; scene.fog.far = i === 2 ? 130 : 190;
      $('#plZoneName').textContent = Z.name; bgm.play(Z.song);
      banner(`구역 ${i + 1} · ${Z.name}<small>${Z.en}</small>`, 'zone', 2200);
    }

    // ----- 글자 판 (단어 수정 위) -----
    function labelSprite(text, col) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
      g.font = '800 64px "Poppins", "Noto Sans KR", sans-serif'; const w = Math.min(500, g.measureText(text).width + 60);
      g.fillStyle = 'rgba(14,8,40,.86)'; const x = (512 - w) / 2; g.beginPath(); g.moveTo(x + 30, 14); g.arcTo(x + w, 14, x + w, 114, 30); g.arcTo(x + w, 114, x, 114, 30); g.arcTo(x, 114, x, 14, 30); g.arcTo(x, 14, x + w, 14, 30); g.fill();
      g.strokeStyle = col; g.lineWidth = 6; g.stroke(); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 66);
      const tex = new THREE.CanvasTexture(cv); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); sp.scale.set(4.4, 1.1, 1); sp.renderOrder = 10; return sp;
    }

    // ----- 적·단어 수정·구슬 -----
    const camPos = new THREE.Vector3(); const camDir = new THREE.Vector3();
    function anchor() { camera.getWorldPosition(camPos); camera.getWorldDirection(camDir); return { p: camPos.clone(), d: camDir.clone() }; }
    const phong = (c, o) => new THREE.MeshPhongMaterial(Object.assign({ color: c, shininess: 80, specular: 0xffffff }, o || {}));
    const SL_COL = [[0x7aff6a, 0x2a9a3a], [0x5ad8ff, 0x1a6ab8], [0xff7ad8, 0xb02a8a], [0xffcf3a, 0xc07a10]];
    function makeEye(g, x, y, z, s, iris) {
      // 흰자 + 홍채 + 눈동자 + 반짝이 2개 (눈꺼풀 깜빡임용 그룹)
      const e = new THREE.Group(); e.position.set(x, y, z);
      const wht = new THREE.Mesh(new THREE.SphereGeometry(0.3 * s, 14, 10), phong(0xffffff, { shininess: 120 })); wht.scale.z = 0.6; e.add(wht);
      const ir = new THREE.Mesh(new THREE.CircleGeometry(0.2 * s, 16), new THREE.MeshBasicMaterial({ color: iris })); ir.position.z = 0.19 * s; e.add(ir);
      const pu = new THREE.Mesh(new THREE.CircleGeometry(0.12 * s, 14), new THREE.MeshBasicMaterial({ color: 0x140a24 })); pu.position.z = 0.195 * s; e.add(pu);
      const s1 = new THREE.Mesh(new THREE.CircleGeometry(0.06 * s, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); s1.position.set(0.06 * s, 0.07 * s, 0.2 * s); e.add(s1);
      const s2 = new THREE.Mesh(new THREE.CircleGeometry(0.03 * s, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); s2.position.set(-0.07 * s, -0.06 * s, 0.2 * s); e.add(s2);
      g.add(e); return e;
    }
    function spawnSlime(pos) {
      const g = new THREE.Group(); const pick = SL_COL[Math.floor(Math.random() * 4)]; const col = pick[0];
      const jelly = new THREE.Group(); g.add(jelly);
      // 젤리 몸: 반투명 겉 + 안쪽 진한 속 + 떠다니는 방울
      const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), phong(col, { emissive: col, emissiveIntensity: 0.18, transparent: true, opacity: 0.82, shininess: 140 })); body.scale.set(1.12, 0.92, 1); jelly.add(body);
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), new THREE.MeshLambertMaterial({ color: pick[1], emissive: pick[1], emissiveIntensity: 0.3 })); inner.position.y = -0.15; jelly.add(inner);
      const bubbles = []; for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.07 + Math.random() * 0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })); jelly.add(b); bubbles.push({ m: b, ph: Math.random() * 6, a: Math.random() * 6 }); }
      // 아래로 퍼진 젤리 웅덩이
      const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), phong(col, { transparent: true, opacity: 0.75 })); foot.scale.set(1.3, 0.25, 1.2); foot.position.y = -0.62; jelly.add(foot);
      // 반짝 하이라이트
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })); hl.scale.set(1.4, 0.7, 0.4); hl.position.set(-0.45, 0.55, 0.62); hl.rotation.z = 0.6; jelly.add(hl);
      // 얼굴
      const eyes = [makeEye(jelly, -0.36, 0.18, 0.86, 1, 0x2a1a5a), makeEye(jelly, 0.36, 0.18, 0.86, 1, 0x2a1a5a)];
      const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 14, Math.PI), new THREE.MeshBasicMaterial({ color: 0x3a1030 })); mouth.rotation.z = Math.PI; mouth.position.set(0, -0.1, 0.98); jelly.add(mouth);
      const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff6a8a })); tongue.scale.set(1, 0.6, 0.5); tongue.position.set(0, -0.2, 0.98); jelly.add(tongue);
      [-0.62, 0.62].forEach((cx) => { const ch = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12), new THREE.MeshBasicMaterial({ color: 0xff5a8a, transparent: true, opacity: 0.55 })); ch.position.set(cx, -0.05, 0.84); ch.rotation.y = cx * 0.7; jelly.add(ch); });
      // 더듬이 (휜 줄기 + 빛 방울)
      const stalk = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.04, 6, 12, Math.PI * 0.6), phong(col)); stalk.position.set(0.4, 0.85, 0); stalk.rotation.z = Math.PI * 0.35; jelly.add(stalk);
      const ant = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff4b0 })); ant.position.set(0.2, 1.3, 0); jelly.add(ant);
      const antG = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), glowMat(0xfff4b0, 0.35)); ant.add(antG);
      [-1, 1].forEach((sx) => { const nub = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 8), phong(col)); nub.position.set(sx * 0.55, 0.78, 0.2); nub.rotation.z = -sx * 0.5; jelly.add(nub); });
      g.position.copy(pos); scene.add(g);
      const e = { g, jelly, body, eyes, bubbles, ant, k: 'slime', hp: Math.ceil(2 * DF.hp), base: pos.clone(), ph: Math.random() * 6, blink: 1 + Math.random() * 3, shotT: 2 + Math.random() * 3, r: 1.3, col, emi: col }; enemies.push(e); return e;
    }
    function spawnDrone(pos) {
      const g = new THREE.Group(); const shell = phong(0xf2f4fa, { shininess: 100 }); const dark = phong(0x2a2a3a, { shininess: 40 }); const orangeM = phong(0xff7a2a, { shininess: 60 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 18), shell); g.add(body);
      // 이음새·띠
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.91, 0.07, 8, 32), orangeM); band.rotation.x = Math.PI / 2; g.add(band);
      const seam = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.015, 4, 32), dark); seam.position.y = 0.42; seam.scale.set(0.9, 0.9, 0.9); seam.rotation.x = Math.PI / 2; g.add(seam);
      // 얼굴 화면 + 큰 눈
      const visor = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), phong(0x161626, { shininess: 150 })); visor.rotation.x = Math.PI / 2; visor.position.z = 0.5; visor.scale.z = 0.55; g.add(visor);
      const eyeRing = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.34, 24), new THREE.MeshBasicMaterial({ color: 0xff5ad8 })); eyeRing.position.z = 0.86; g.add(eyeRing);
      const eye = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), new THREE.MeshBasicMaterial({ color: 0xff9ae8 })); eye.position.z = 0.865; g.add(eye);
      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.09, 14), new THREE.MeshBasicMaterial({ color: 0xffffff })); pupil.position.set(0.04, 0.04, 0.87); g.add(pupil);
      // 안테나와 깜빡 불빛
      const antS = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6), dark); antS.position.y = 1.1; g.add(antS);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a5a })); tip.position.y = 1.38; g.add(tip);
      // 팔 + 회전 날개(테두리·날·흐림 원판)
      const rotors = []; [-1, 1].forEach((sx) => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 6), dark); arm.rotation.z = Math.PI / 2; arm.position.set(sx * 1.05, 0.3, 0); g.add(arm);
        const hub = new THREE.Group(); hub.position.set(sx * 1.45, 0.42, 0); g.add(hub);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 6, 24), orangeM); ring.rotation.x = Math.PI / 2; hub.add(ring);
        const blur = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })); blur.rotation.x = -Math.PI / 2; hub.add(blur);
        const blades = new THREE.Group(); hub.add(blades);
        for (let k = 0; k < 3; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.02, 0.1), dark); bl.rotation.y = k * Math.PI / 3; blades.add(bl); }
        rotors.push(blades);
      });
      // 아래 추진기 불빛
      const thr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.2, 12), dark); thr.position.y = -0.92; g.add(thr);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 10), glowMat(0x7af0ff, 0.7)); flame.rotation.x = Math.PI; flame.position.y = -1.35; g.add(flame);
      const lights = [[-0.5, 0x5aff8a], [0.5, 0xff5a6a]].map(([lx, lc]) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: lc })); l.position.set(lx, 0, 0.78); g.add(l); return l; });
      g.position.copy(pos); scene.add(g);
      const e = { g, body, eye, tip, flame, lights, rotors, k: 'drone', hp: Math.ceil(3 * DF.hp), base: pos.clone(), ph: Math.random() * 6, shotT: 1.5 + Math.random() * 2.5, r: 1.5, emi: 0x000000 }; enemies.push(e); return e;
    }
    function spawnWords(center, right) {
      if (!wq.length) wq = A.T().shuffle(P);
      const w = wq.shift(); const opts = A.T().shuffle([w, ...A.distractors(w, 2, P)]);
      const cols = [0xff6ad8, 0x5ad8ff, 0xffcf3a];
      opts.forEach((o, i) => {
        const g = new THREE.Group(); const c = cols[i];
        // 깎인 수정(겉) + 빛나는 속 + 둘레 고리 + 떠 있는 작은 받침 바위
        const cr = new THREE.Group(); g.add(cr);
        const outer = new THREE.Mesh(new THREE.OctahedronGeometry(1, 1), new THREE.MeshPhongMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, transparent: true, opacity: 0.78, shininess: 150, specular: 0xffffff, flatShading: true })); outer.scale.set(0.85, 1.35, 0.85); cr.add(outer);
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(outer.geometry), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })); edges.scale.copy(outer.scale); cr.add(edges);
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: 0xffffff })); core.scale.y = 1.4; cr.add(core);
        [-1, 1].forEach((sx) => { const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshPhongMaterial({ color: c, emissive: c, emissiveIntensity: 0.4, flatShading: true })); sh.scale.y = 1.6; sh.position.set(sx * 0.95, -0.55, 0.1); sh.rotation.z = sx * 0.5; cr.add(sh); });
        const orbit = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.04, 6, 40), new THREE.MeshBasicMaterial({ color: c })); orbit.rotation.x = Math.PI / 2 - 0.3; g.add(orbit);
        const dots = new THREE.Group(); orbit.add(dots); for (let k = 0; k < 3; k++) { const dd = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); const a = k / 3 * Math.PI * 2; dd.position.set(Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0); dots.add(dd); }
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), new THREE.MeshLambertMaterial({ color: 0x6a5a8a, flatShading: true })); rock.scale.set(1.4, 0.5, 1.2); rock.position.y = -1.75; g.add(rock);
        const halo = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8), glowMat(c, 0.1)); g.add(halo);
        const lab = labelSprite(o.word, `#${c.toString(16).padStart(6, '0')}`); lab.position.y = 2.1; g.add(lab);
        const sp = clamp(halfW(18) * 0.62, 2.6, 6.5); const off = (i - 1) * sp; const narrow = sp < 4.5; g.position.copy(center).addScaledVector(right, off); g.position.y += 1.5 + (i % 2) * (narrow ? 2.6 : 1.2); if (narrow) g.scale.setScalar(0.8); scene.add(g);
        words.push({ g, cr, orbit, w: o, ok: o === w, base: g.position.clone(), ph: i * 2, r: 1.6 });
      });
      encounter.word = w; wordTry++; zoneStat[zi].tries++;
      const listen = Math.random() < 1 / 3;   // 요구사항 24장: 3번 중 1번쯤 소리만
      $('#plMean').innerHTML = listen ? '<small>🔊 잘 듣고 그 단어 수정을 쏘세요 · ⏸ 외계인이 멈췄어요</small>🔊 다시 듣기' : `<small>🎯 이 뜻의 영어 단어 수정을 쏘세요 · ⏸ 외계인이 멈췄어요</small>${esc(A.short(w))}`;
      $('#plMean').className = `pl-mean show${listen ? ' listen' : ''}`; $('#plMean').onclick = listen ? () => A.say(w) : null;
      if (listen) A.say(w);
      else { const set = encounter; opts.forEach((o, i) => later(() => { if (encounter === set && encounter.word === w && words.some((x) => x.w === o)) A.say(o); }, 300 + i * 1100)); }   // 나온 단어를 차례로 읽어 줌(정답이 드러나지 않게 셋 다)
    }
    function clearWords() { words.forEach((wd) => { burst(wd.g.position, 0xffffff, 10); scene.remove(wd.g); }); words = []; }
    function spawnOrb(from) {
      // 밝은 배경에서도 잘 보이게: 진한 분홍 껍질 + 흰 속 + 도는 가시 고리 + 은은한 빛
      const g = new THREE.Group();
      const shellO = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), new THREE.MeshPhongMaterial({ color: 0xff2a8a, emissive: 0xc0105a, emissiveIntensity: 0.6, shininess: 120, specular: 0xffffff, transparent: true, opacity: 0.85 })); g.add(shellO);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); g.add(core);
      const spikes = new THREE.Group(); g.add(spikes);
      const ringO = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 6, 24), new THREE.MeshBasicMaterial({ color: 0x5a0a3a })); spikes.add(ringO);
      for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6), new THREE.MeshBasicMaterial({ color: 0xffd0e8 })); const a = k / 6 * Math.PI * 2; sp.position.set(Math.cos(a) * 0.74, Math.sin(a) * 0.74, 0); sp.rotation.z = a - Math.PI / 2; spikes.add(sp); }
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff5aa8, transparent: true, opacity: 0.22, depthWrite: false })); g.add(glow);
      g.position.copy(from); scene.add(g); const { p } = anchor(); const v = p.clone().sub(from).normalize().multiplyScalar(5.5 * DF.orb);
      orbs.push({ g, spikes, v, r: 1.2, life: 8, trailT: 0 }); SND.orb();
    }

    // ----- 만남(멈추는 곳) -----
    function startEncounter(st) {
      moving = false; const { p, d } = anchor(); d.y = 0; d.normalize(); const right = new THREE.Vector3(-d.z, 0, d.x);
      const center = p.clone().addScaledVector(d, 16); center.y = p.y;
      encounter = { st, center, right, wordRounds: st.boss ? 99 : 3, wordsDone: 0, word: null, nextWord: 0.8, spawned: false };
      if (st.boss) { startBoss(center, right); return; }
      const n = 5 + st.zi * 2 + (STOPS.indexOf(st) % 3);   // 2026-11-30: 외계인 더 많이
      for (let i = 0; i < n; i++) { const pos = center.clone().addScaledVector(right, (Math.random() - 0.5) * 2 * clamp(halfW(20) * 0.75, 4, 11)).addScaledVector(d, 4 + Math.random() * 12); pos.y += 1 + Math.random() * 5; (Math.random() < 0.45 + st.zi * 0.1 ? spawnDrone : spawnSlime)(pos); }
      banner('👾 외계 생물 출현!', 'warn', 1200);
    }
    function encounterDone() {
      encounter = null; $('#plMean').className = 'pl-mean'; stopI++;
      score += 300; banner('✨ 구역 정리 완료! 계속 나아가요', 'good', 1300); SND.move();
      later(() => { moving = true; }, 900);
    }

    // ----- 보스: 수정 골렘 -----
    function startBoss(center, right) {
      const g = new THREE.Group();
      const mat = new THREE.MeshPhongMaterial({ color: 0x8a7aa8, emissive: 0x201040, shininess: 30, flatShading: true });
      const matD = new THREE.MeshPhongMaterial({ color: 0x5a4a7a, emissive: 0x140828, shininess: 20, flatShading: true });
      const crysM = new THREE.MeshPhongMaterial({ color: 0x7af0ff, emissive: 0x3ab8ff, emissiveIntensity: 0.7, shininess: 150, specular: 0xffffff, flatShading: true, transparent: true, opacity: 0.9 });
      const veinM = new THREE.LineBasicMaterial({ color: 0x7af0ff, transparent: true, opacity: 0.7 });
      const rockPart = (geo, m, x, y, z, sx, sy, sz, parent) => { const mm = new THREE.Mesh(geo, m); mm.position.set(x, y, z); mm.scale.set(sx, sy, sz); (parent || g).add(mm); const ed = new THREE.LineSegments(new THREE.EdgesGeometry(geo), veinM); ed.position.copy(mm.position); ed.scale.copy(mm.scale); (parent || g).add(ed); return mm; };
      const crys = (parent, x, y, z, s, rz, rx) => { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.6 * s, 0), crysM); c.scale.y = 2.4; c.position.set(x, y, z); c.rotation.set(rx || 0, 0, rz || 0); parent.add(c); return c; };
      // 몸통·골반·다리
      const torso = rockPart(new THREE.DodecahedronGeometry(4, 1), mat, 0, 1.2, 0, 1.2, 1.15, 0.85);
      rockPart(new THREE.DodecahedronGeometry(2.6, 0), matD, 0, -3, 0, 1.3, 0.7, 0.9);
      [-1, 1].forEach((sx) => { rockPart(new THREE.DodecahedronGeometry(1.5, 0), matD, sx * 2.1, -4.6, 0.2, 1, 1.2, 1); rockPart(new THREE.BoxGeometry(2.2, 0.8, 2.8), mat, sx * 2.1, -5.8, 0.6, 1, 1, 1); });
      // 가슴 홈 + 금 테두리
      const socket = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.35, 6, 6), matD); socket.position.set(0, 1.4, 3.3); g.add(socket);
      // 머리: 눈썹 바위, 빛나는 눈, 턱, 수정 왕관
      const headG = new THREE.Group(); headG.position.set(0, 6.6, 0.4); g.add(headG);
      rockPart(new THREE.DodecahedronGeometry(1.9, 0), mat, 0, 0, 0, 1.2, 1, 1, headG);
      rockPart(new THREE.BoxGeometry(3.4, 0.6, 1.2), matD, 0, 0.7, 1.4, 1, 1, 1, headG);
      rockPart(new THREE.BoxGeometry(2.4, 0.7, 1.4), matD, 0, -1.2, 1.1, 1, 1, 1, headG);
      const eyes = [-1, 1].map((sx) => { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3a6a })); eye.scale.set(1.3, 0.75, 0.6); eye.position.set(sx * 0.8, 0.15, 1.95); headG.add(eye); const eg = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), glowMat(0xff3a6a, 0.35)); eye.add(eg); return eye; });
      [-1.1, -0.4, 0.4, 1.1].forEach((cx, i) => crys(headG, cx, 1.9 + (i % 3 === 0 ? 0 : 0.5), -0.2, i % 3 === 0 ? 0.7 : 1, -cx * 0.35));
      // 어깨 수정 무리
      [-1, 1].forEach((sx) => { const sh = new THREE.Group(); sh.position.set(sx * 4.3, 4.6, -0.5); g.add(sh); for (let k = 0; k < 4; k++) crys(sh, (k - 1.5) * 0.5 * sx, 0.6 + (k % 2) * 0.6, (k % 2) * 0.6 - 0.3, 0.9 + (k % 3) * 0.3, -sx * (0.3 + k * 0.15)); });
      // 등 수정
      for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI; crys(g, Math.cos(a) * 3.2, 2.5 + Math.sin(a) * 2.6, -2.8, 1.2, -Math.cos(a) * 0.8, -0.4); }
      // 팔: 위팔·아래팔·주먹 + 수정 손마디
      const arms = [-1, 1].map((sx) => {
        const a = new THREE.Group(); a.position.set(sx * 5.4, 3.4, 0); g.add(a);
        rockPart(new THREE.DodecahedronGeometry(1.8, 0), mat, 0, 0, 0, 1, 1, 1, a);
        rockPart(new THREE.DodecahedronGeometry(1.2, 0), matD, sx * 0.4, -2.2, 0.2, 1, 1.4, 1, a);
        rockPart(new THREE.DodecahedronGeometry(1.7, 0), mat, sx * 0.5, -4.4, 0.6, 1.1, 1, 1, a);
        for (let k = 0; k < 3; k++) crys(a, sx * 0.5 + (k - 1) * 0.7, -4.2, 2.1, 0.55, 0, 1.2);
        return a;
      });
      // 떠도는 바위 조각
      const frags = []; for (let i = 0; i < 6; i++) { const f2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + Math.random() * 0.5, 0), i % 2 ? mat : crysM); g.add(f2); frags.push({ m: f2, a: i / 6 * Math.PI * 2, rr: 7 + Math.random() * 1.5, y: -2 + Math.random() * 8 }); }
      // 약점 수정(가슴) + 고리 + 빛
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), new THREE.MeshBasicMaterial({ color: 0x7af0ff })); core.position.set(0, 1.4, 3.6); g.add(core);
      const coreRing = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.08, 6, 32), new THREE.MeshBasicMaterial({ color: 0xfff4b0 })); coreRing.position.copy(core.position); g.add(coreRing);
      const coreLight = new THREE.PointLight(0x7af0ff, 1.5, 18); coreLight.position.set(0, 1.4, 5); g.add(coreLight);
      // 육각 무늬 보호막
      const shieldM = new THREE.Group(); shieldM.position.y = 1.5; g.add(shieldM);
      shieldM.add(new THREE.Mesh(new THREE.IcosahedronGeometry(8, 2), new THREE.MeshBasicMaterial({ color: 0xb06aff, transparent: true, opacity: 0.12, depthWrite: false })));
      shieldM.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(8.05, 1)), new THREE.LineBasicMaterial({ color: 0xe0b0ff, transparent: true, opacity: 0.6 })));
      g.position.copy(center).addScaledVector(anchor().d, camera.aspect < 1 ? 26 : 12); g.position.y = groundY(g.position.x, g.position.z) + 6.5; scene.add(g);
      const hpMax = Math.round(60 * DF.hp);
      boss = { g, core, coreRing, coreLight, eyes, frags, torso, shieldM, arms, hp: hpMax, max: hpMax, open: 0, shotT: 2, sumT: 6, t: 0, flash: 0, baseY: g.position.y };
      $('#plBoss').classList.add('show'); SND.big(); shake = 0.6; bgm.play('plboss');
      banner('⚠ 수정 골렘 ⚠<small>보호막은 단어 정답으로만 깨져요! 열리면 가슴의 수정을 쏴요</small>', 'boss', 3000);
      encounter.nextWord = 2.5;
    }

    // ----- 효과 -----
    function burst(pos, col, n) {
      for (let i = 0; i < n; i++) {
        const star = i % 3 === 0; const m = new THREE.Mesh(star ? new THREE.OctahedronGeometry(0.16 + Math.random() * 0.12, 0) : new THREE.SphereGeometry(0.1 + Math.random() * 0.12, 6, 4), new THREE.MeshBasicMaterial({ color: star ? 0xffffff : col, transparent: true, opacity: 1, depthWrite: false }));
        m.position.copy(pos); scene.add(m); fxs.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 10, Math.random() * 8, (Math.random() - 0.5) * 10), life: 0.5 + Math.random() * 0.3, spin: star });
      }
      if (n >= 10) {   // 퍼지는 고리
        const rg = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
        rg.position.copy(pos); rg.lookAt(camera.getWorldPosition(new THREE.Vector3())); scene.add(rg); fxs.push({ m: rg, v: new THREE.Vector3(), life: 0.45, sprite: true, grow: n > 18 ? 9 : 6 });
      }
    }
    function popup(pos, txt, col) {
      const sp = labelSprite(txt, col || '#ffe35a'); sp.scale.set(3, 0.75, 1); sp.position.copy(pos); scene.add(sp); fxs.push({ m: sp, v: new THREE.Vector3(0, 2.5, 0), life: 0.9, sprite: true });
    }

    // ----- 쏘기 -----
    const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
    const rayPt = (tt, out) => out.copy(ray.ray.direction).multiplyScalar(tt).add(ray.ray.origin);
    function fireAt(clientX, clientY) {
      if (paused || over) return;
      const r = renderer.domElement.getBoundingClientRect(); const cx = clientX - r.left; const cy = clientY - r.top;
      const cr = $('#plCross'); cr.style.left = `${cx}px`; cr.style.top = `${cy}px`; cr.classList.remove('fire'); void cr.offsetWidth; cr.classList.add('fire');
      if (reloading > 0) return;
      if (ammo <= 0) { SND.empty(); startReload(); return; }
      ammo--; shots++; recoil = 1; flashLight.intensity = 3; SND.shot();
      ndc.set((cx / r.width) * 2 - 1, -(cy / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
      // 맞힐 수 있는 것: 구슬 → 단어 → 적 → 보스 (가까운 것 먼저)
      const cand = [];
      const test = (obj, rad, kind, ref) => { const tt = sphereHit(ray.ray, obj.getWorldPosition(new THREE.Vector3()), rad); if (tt != null) cand.push({ tt, kind, ref }); };
      orbs.forEach((o) => test(o.g, o.r, 'orb', o)); words.forEach((w) => test(w.g, w.r, 'word', w)); enemies.forEach((e) => test(e.g, e.r, 'enemy', e));
      if (boss) { if (boss.open > 0) test(boss.core, 1.8, 'core', boss); else test(boss.g, 7.5, 'shield', boss); }
      cand.sort((a, b) => a.tt - b.tt);
      const muzzle = barrelTip.getWorldPosition(new THREE.Vector3());
      let end = rayPt(60, new THREE.Vector3());
      if (cand.length) { const h = cand[0]; end = rayPt(h.tt, new THREE.Vector3()); onHit(h); }
      const lg = new THREE.BufferGeometry().setFromPoints([muzzle, end]); const ln = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x9af8ff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending })); scene.add(ln); tracers.push({ m: ln, life: 0.09 });
      if (ammo <= 0) startReload();
      hud();
    }
    function sphereHit(r, c, rad) { const oc = r.origin.clone().sub(c); const b = oc.dot(r.direction); const cc = oc.dot(oc) - rad * rad; const h = b * b - cc; if (h < 0) return null; const tt = -b - Math.sqrt(h); return tt > 0 ? tt : null; }
    function onHit(h) {
      hits++;
      if (h.kind === 'orb') { burst(h.ref.g.position, 0xff8ad8, 10); scene.remove(h.ref.g); orbs = orbs.filter((o) => o !== h.ref); score += 30; SND.hit(); return; }
      if (h.kind === 'enemy') {
        const e = h.ref; e.hp--; e.flash = 0.1; SND.hit();
        if (e.hp <= 0) { burst(e.g.position, e.k === 'drone' ? 0xffa040 : e.col, 22); popup(e.g.position.clone().add(new THREE.Vector3(0, 2, 0)), e.k === 'drone' ? '+150' : '+100'); scene.remove(e.g); enemies = enemies.filter((x) => x !== e); score += e.k === 'drone' ? 150 : 100; SND.pop(); }
        return;
      }
      if (h.kind === 'word') {
        const w = h.ref; zoneStat[zi].tries += 0;
        A.sayAfter(w.w);
        if (w.ok) {
          streak++; wordOk++; zoneStat[zi].ok++; const g = 500 + streak * 100; score += g; reserve += 15; SND.word();
          if (dexNew.indexOf(w.w.word) < 0) dexNew.push(w.w.word);
          banner(`⭐ 정답! <span class="en">${esc(w.w.word)}</span> = ${esc(A.short(w.w))}<small>+${g}점 · 탄약 +15</small>`, 'good', 1700);
          if (streak % 3 === 0) { bombs++; later(() => banner('💥 단어 폭탄 +1', 'good', 1000), 900); }
          clearWords(); $('#plMean').className = 'pl-mean'; encounter.word = null; encounter.wordsDone++; encounter.nextWord = 2.0;
          if (boss) { boss.open = 6; boss.shieldM.visible = false; banner('🔓 보호막이 깨졌어요! 가슴의 수정을 쏴요!', 'good', 2000); }
        } else {
          streak = 0; hp = Math.max(0, hp - 8); ammo = Math.max(0, ammo - 3); zoneStat[zi].hpLost += 8; A.sfx('bad'); flash('rgba(255,60,90,.35)');
          if (encounter && encounter.word && missed.indexOf(encounter.word) < 0) missed.push(encounter.word);
          banner(`✖ <span class="en">${esc(w.w.word)}</span> = ${esc(A.short(w.w))}<small>다른 단어예요 · 에너지 −8 · 탄약 −3</small>`, 'bad', 1800);
          burst(w.g.position, 0xff6a7a, 14); scene.remove(w.g); words = words.filter((x) => x !== w);
          if (hp <= 0) gameOver();
        }
        return;
      }
      if (h.kind === 'shield') { burst(rayPt(h.tt, new THREE.Vector3()), 0xb06aff, 5); SND.empty(); return; }
      if (h.kind === 'core') { boss.hp -= 2; boss.flash = 0.1; SND.hit(); burst(boss.core.getWorldPosition(new THREE.Vector3()), 0x7af0ff, 8); score += 50; if (boss.hp <= 0) bossDown(); }
    }
    function startReload() { if (reloading > 0 || reserve <= 0 && ammo <= 0 && (reserve = 30) === 0) return; if (ammo >= 30) return; reloading = 1.1; SND.reload(); hud(); }
    function useBomb() {
      if (bombs < 1 || paused || over) return; bombs--; SND.big(); flash('rgba(255,255,255,.8)'); shake = 0.5;
      enemies.forEach((e) => { burst(e.g.position, 0xffcf3a, 16); scene.remove(e.g); score += 100; }); enemies = [];
      orbs.forEach((o) => scene.remove(o.g)); orbs = [];
      if (boss && boss.open > 0) { boss.hp -= 6; if (boss.hp <= 0) bossDown(); }
      hud();
    }
    function bossDown() {
      if (!boss) return; const b = boss; boss = null; $('#plBoss').classList.remove('show'); clearWords(); $('#plMean').className = 'pl-mean';
      for (let i = 0; i < 6; i++) later(() => { burst(b.g.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 8, 0)), [0x7af0ff, 0xffcf3a, 0xff6ad8][i % 3], 30); SND.big(); shake = 0.4; }, i * 220);
      later(() => scene.remove(b.g), 1300); score += 5000;
      later(() => victory(), 2600);
    }

    // ----- 입력 -----
    const cv = renderer.domElement;
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); fireAt(e.clientX, e.clientY); });
    $('#plReload').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); startReload(); });
    $('#plBomb').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); useBomb(); });
    let mouseX = null; let mouseY = null; cv.addEventListener('pointermove', (e) => { mouseX = e.clientX; mouseY = e.clientY; });
    A.T().setKey((e) => { const k = e.key.toLowerCase(); if (e.repeat) return; if (k === 'r') startReload(); else if (k === ' ') { e.preventDefault(); useBomb(); } else if (k === 'p' || k === 'escape') setPause(!paused); else if (k === 'f' && mouseX != null) fireAt(mouseX, mouseY); });
    function setPause(v) {
      if (over) return; paused = v; $('#plPause').textContent = v ? '▶' : '⏸'; const o = $('#plOver');
      if (v) { bgm.stop(); o.innerHTML = '<div class="pl-panel"><h3>잠깐 멈춤</h3><div class="q-row"><button class="q-pbtn" id="plResume">▶ 계속하기</button><button class="q-pbtn ghost" id="plHome">🪐 처음 화면</button></div></div>'; o.classList.add('show'); $('#plResume').onclick = () => setPause(false); $('#plHome').onclick = () => setup(A, player); }
      else { o.classList.remove('show'); bgm.resume(); last = performance.now(); }
    }
    $('#plPause').onclick = () => setPause(!paused);
    A.setHelpPause((v) => setPause(v));
    const onVis = () => { if (document.hidden && !paused) setPause(true); };
    document.addEventListener('visibilitychange', onVis); A.onStop(() => document.removeEventListener('visibilitychange', onVis));

    // ----- 피해 -----
    function hurt(dmg) {
      if (over || pt === 'god' || pt === 'boss') return;
      shieldT = 4; let d = dmg; if (shield > 0) { const s = Math.min(shield, d); shield -= s; d -= s; }
      hp = Math.max(0, hp - d); zoneStat[zi].hpLost += d; SND.hurt(); flash(d > 0 ? 'rgba(255,40,60,.5)' : 'rgba(110,200,255,.45)'); shake = 0.35;
      if (hp <= 0) gameOver();
      hud();
    }

    // ----- 갱신 -----
    const tmp = new THREE.Vector3();
    function update(dt) {
      t += dt; if (shake > 0) shake = Math.max(0, shake - dt);
      if (reloading > 0) { reloading -= dt; if (reloading <= 0) { const need = 30 - ammo; const take = Math.min(need, reserve); ammo += take; reserve -= take; if (ammo === 0) { ammo = 30; } reloading = 0; hud(); } }
      if (shieldT > 0) shieldT -= dt; else if (shield < 50) { shield = Math.min(50, shield + dt * 8); }
      // 카메라 이동
      if (moving && stopI < STOPS.length) { dist += dt * 14; if (dist >= STOPS[stopI].d) { dist = STOPS[stopI].d; startEncounter(STOPS[stopI]); } }
      const nz = clamp(Math.floor(dist / ZLEN), 0, 3); if (nz !== zi) setZone(nz);
      const z = -dist; const x = pathX(dist); const y = groundY(x, z) + 3.2 + Math.sin(t * 2) * 0.05;
      const lookD = dist + 12; const lx = pathX(lookD); const lz = -lookD;
      camera.position.set(x + (shake > 0 ? (Math.random() - 0.5) * shake : 0), y + (shake > 0 ? (Math.random() - 0.5) * shake : 0), z);
      camera.lookAt(lx, groundY(lx, lz) + 3, lz);
      sky.position.copy(camera.position); skyDeco.position.set(camera.position.x, 0, camera.position.z);
      dust.position.y = Math.sin(t * 0.3) * 0.5;
      zoneGroups.forEach((g, i) => { g.visible = Math.abs(i - nz) <= 1; });
      anim.forEach((a) => { if (a.k === 'pulse') a.o.material.emissiveIntensity = 0.45 + Math.sin(t * 2 + a.ph) * 0.2; else if (a.k === 'sway') a.o.rotation.z = Math.sin(t * 1.5 + a.ph) * 0.08; else if (a.k === 'spin') a.o.rotation.z += dt * (0.5 + a.ph * 0.2); else if (a.k === 'float') a.o.position.y = a.y0 + Math.sin(t * 0.6 + a.ph) * 1.2; else if (a.k === 'rise') a.o.position.y = (t * 0.8) % 6 - 3; else if (a.k === 'spin2') { a.o.rotation.y += dt; a.o.position.y = 98 + Math.sin(t) * 2; } });
      // 총 반동
      recoil = Math.max(0, recoil - dt * 8); gun.position.x = gunX; gun.position.z = -1.1 + recoil * 0.08; gun.rotation.x = recoil * 0.12; gun.position.y = -0.48 + Math.sin(t * 6) * 0.004 * (moving ? 3 : 1); flashLight.intensity = Math.max(0, flashLight.intensity - dt * 30);
      tankFluid.scale.y = Math.max(0.04, (reloading > 0 ? 1 - reloading / 1.1 : ammo / 30)); tankFluid.position.z = 0.02 + (1 - tankFluid.scale.y) * 0.14; tankFluid.material.color.set(ammo > 5 || reloading > 0 ? 0x7af0ff : 0xff6a7a);
      // 만남 진행
      if (encounter) {
        encounter.nextWord -= dt;
        if (!encounter.word && encounter.wordsDone < encounter.wordRounds && encounter.nextWord <= 0 && !words.length) spawnWords(encounter.center.clone().addScaledVector(anchor().d, 2), encounter.right);
        if (!boss && !encounter.st.boss && enemies.length === 0 && encounter.wordsDone >= encounter.wordRounds) encounterDone();
      }
      // 적 — 2026-11-30: 단어 수정이 떠 있으면 외계인·보스·빛 구슬이 멈춤(쏠 수는 있음)
      const calm = words.length > 0;
      enemies.forEach((e) => {
        if (!calm) e.ph += dt; const bob = Math.sin(e.ph * 2) * 0.6;
        e.g.position.set(e.base.x + Math.sin(e.ph * 0.7) * (camera.aspect < 1 ? 1.5 : 3), e.base.y + bob, e.base.z + Math.cos(e.ph * 0.5) * 1.5);
        e.g.lookAt(camera.position);
        if (e.k === 'slime') {
          const sq = Math.sin(e.ph * 6) * 0.07; e.jelly.scale.set(1 + sq, 1 - sq, 1 + sq * 0.5);
          e.blink -= dt; const shut = e.blink < 0.12; if (e.blink < 0) e.blink = 2 + Math.random() * 3; e.eyes.forEach((ey) => { ey.scale.y = shut ? 0.12 : 1; });
          e.bubbles.forEach((b) => { b.ph += dt * 0.6; const yy = ((b.ph % 1.6) / 1.6) * 1.2 - 0.6; b.m.position.set(Math.cos(b.a) * 0.4, yy, Math.sin(b.a) * 0.3); });
          e.ant.position.x = 0.2 + Math.sin(e.ph * 3) * 0.08;
        } else {
          e.rotors.forEach((r2) => { r2.rotation.y += dt * 30; }); e.g.rotateZ(Math.sin(e.ph * 1.3) * 0.12);
          e.tip.visible = Math.sin(e.ph * 5) > 0; e.flame.scale.y = 0.8 + Math.random() * 0.4; e.lights.forEach((l, i) => { l.visible = Math.sin(e.ph * 4 + i * Math.PI) > -0.3; });
        }
        if (e.flash > 0) { e.flash -= dt; e.body.material.emissive.set(0xffffff); e.body.material.emissiveIntensity = 0.8; } else { e.body.material.emissive.set(e.emi); e.body.material.emissiveIntensity = 0.18; }
        if (!calm) { e.shotT -= dt * DF.orb; if (e.shotT <= 0) { e.shotT = 3.5 + Math.random() * 3; spawnOrb(e.g.position.clone()); } }
      });
      // 보스
      if (boss) {
        const b = boss; b.t += dt; b.g.position.y += Math.sin(b.t * 1.5) * dt * 0.6; b.g.lookAt(camera.position.x, b.g.position.y, camera.position.z);
        b.arms.forEach((a, i) => { a.rotation.x = Math.sin(b.t * 2 + i * Math.PI) * 0.4; });
        b.frags.forEach((f2) => { f2.a += dt * 0.5; f2.m.position.set(Math.cos(f2.a) * f2.rr, f2.y + Math.sin(b.t * 2 + f2.a) * 0.6, Math.sin(f2.a) * f2.rr * 0.6); f2.m.rotation.x += dt; f2.m.rotation.y += dt * 0.7; });
        b.coreRing.rotation.z += dt * 1.5; b.coreRing.scale.setScalar(b.open > 0 ? 1 + Math.sin(b.t * 10) * 0.1 : 1);
        b.coreLight.intensity = b.open > 0 ? 2.5 + Math.sin(b.t * 10) : 0.6; b.shieldM.rotation.y += dt * 0.3;
        b.eyes.forEach((ey) => { ey.scale.y = Math.sin(b.t * 0.9) > 0.97 ? 0.1 : 0.75; });
        b.core.rotation.y += dt * 2; b.core.material.color.set(b.flash > 0 ? 0xffffff : b.open > 0 ? 0x7af0ff : 0x3a6a8a); if (b.flash > 0) b.flash -= dt;
        if (b.open > 0) { b.open -= dt; if (b.open <= 0) { b.shieldM.visible = true; banner('🛡 보호막이 다시 생겼어요 — 단어 수정을 맞혀요!', 'warn', 1400); } }
        if (!calm) b.shotT -= dt * DF.orb; if (b.shotT <= 0) { b.shotT = 2.4 - Math.min(1, (1 - b.hp / b.max)) * 0.8; [-1, 0, 1].forEach((k2) => spawnOrb(b.g.position.clone().add(new THREE.Vector3(k2 * 4, 5, 0)))); }
        if (!calm) b.sumT -= dt; if (b.sumT <= 0 && enemies.length < 3) { b.sumT = 9; const { d } = anchor(); spawnDrone(encounter.center.clone().addScaledVector(encounter.right, (Math.random() - 0.5) * 2 * clamp(halfW(22) * 0.7, 3, 8)).addScaledVector(d, 6).add(new THREE.Vector3(0, 4, 0))); }
      }
      // 단어 수정
      words.forEach((w) => { w.ph += dt; w.g.position.y = w.base.y + Math.sin(w.ph * 1.6) * 0.5; w.cr.rotation.y += dt * 1.2; w.orbit.rotation.z += dt * 1.5; });
      // 구슬
      camera.getWorldPosition(tmp);
      orbs = orbs.filter((o) => {
        if (calm) return true;
        o.life -= dt; const to = tmp.clone().sub(o.g.position); const dd = to.length(); o.v.lerp(to.normalize().multiplyScalar(o.v.length()), dt * 0.6); o.g.position.addScaledVector(o.v, dt); o.g.scale.setScalar(1 + Math.sin(t * 12) * 0.1); o.spikes.rotation.z += dt * 4; o.g.lookAt(tmp);
        o.trailT -= dt; if (o.trailT <= 0) { o.trailT = 0.06; const tm = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff6ab0, transparent: true, opacity: 0.6, depthWrite: false })); tm.position.copy(o.g.position); scene.add(tm); fxs.push({ m: tm, v: new THREE.Vector3(0, 0.3, 0), life: 0.35, sprite: true }); }
        if (dd < 1.6) { scene.remove(o.g); hurt(DF.dmg); return false; }
        if (o.life <= 0) { scene.remove(o.g); return false; } return true;
      });
      fxs = fxs.filter((f) => {
        f.life -= dt; f.m.position.addScaledVector(f.v, dt); if (!f.sprite) f.v.y -= 12 * dt; f.m.material.opacity = Math.max(0, f.life * 1.6);
        if (f.spin) { f.m.rotation.x += dt * 8; f.m.rotation.y += dt * 6; } if (f.grow) f.m.scale.addScalar(dt * f.grow);
        if (f.life <= 0) { scene.remove(f.m); if (f.m.geometry && !f.m.isSprite) f.m.geometry.dispose(); if (f.m.material.map) f.m.material.map.dispose(); f.m.material.dispose(); return false; } return true;
      });
      tracers = tracers.filter((tr) => { tr.life -= dt; tr.m.material.opacity = tr.life / 0.09; if (tr.life <= 0) { scene.remove(tr.m); tr.m.geometry.dispose(); return false; } return true; });
      $('#plDist').textContent = `첨탑까지 ${Math.max(0, Math.round((3 * ZLEN + 0.97 * ZLEN - dist) * 2.6))} m`;
    }

    // ----- 끝 -----
    function starsFor(s) { const acc = s.tries ? s.ok / s.tries : 0; return 1 + (acc >= 0.8 ? 1 : 0) + (s.hpLost < 30 ? 1 : 0); }
    function saveRec(won) {
      if (pt) return; const pr = prog(player); pr.best = Math.max(pr.best, score); pr.acc = Math.max(pr.acc, shots ? Math.round(hits / shots * 100) : 0); pr.zone = Math.max(pr.zone, zi + 1);
      ZONES.forEach((z, i) => { if (i < zi || won) pr.stars[i] = Math.max(pr.stars[i] || 0, starsFor(zoneStat[i])); });
      dexNew.forEach((w) => { if (pr.dex.indexOf(w) < 0) pr.dex.push(w); }); const k = `${S.level}-planet-p${player}`; if (!(S.best[k] >= score)) S.best[k] = score; A.save();
    }
    function endPanel(won) {
      const acc = shots ? Math.round(hits / shots * 100) : 0; const o = $('#plOver');
      o.innerHTML = `<div class="pl-panel ${won ? 'win' : 'over'}"><h3>${won ? '🏆 행성을 지켰어요!' : '탐사 실패…'}</h3>
        <p>점수 <b>${score.toLocaleString()}</b> · 명중률 ${acc}% · 단어 ${wordOk}/${wordTry}</p>
        <div class="pl-stars">${ZONES.map((z, i) => `<span>${z.name}<b>${i <= zi ? '★'.repeat(starsFor(zoneStat[i])) + '☆'.repeat(3 - starsFor(zoneStat[i])) : '☆☆☆'}</b></span>`).join('')}</div>
        <p class="pl-dex">📖 이번에 맞힌 단어 도감 <b>${dexNew.length}</b>개${dexNew.length ? `<br>${dexNew.map((w) => `<span class="en">${esc(w)}</span>`).join(' · ')}` : ''}</p>
        <div class="q-row"><button class="q-pbtn" id="plAgain">🔁 다시 탐사</button><button class="q-pbtn ghost" id="plRes">결과·놓친 단어</button></div></div>`;
      o.classList.add('show');
      $('#plAgain').onclick = () => play(player);
      $('#plRes').onclick = () => A.showResult('planet', { big: won ? '🪐 탐사 성공!' : `${score.toLocaleString()}점`, sub: `${esc(S.names[player])} · 명중률 ${acc}% · 구역 ${zi + 1}/4 · 도감 +${dexNew.length}`, score: pt ? null : score, missed, again: () => setup(A, player), againMissed: null });
    }
    function gameOver() { if (over) return; over = true; bgm.stop(); SND.big(); saveRec(false); later(() => endPanel(false), 900); }
    function victory() { if (over) return; over = true; bgm.stop(); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.18, 'square', 0.05, i * 0.11)); saveRec(true); endPanel(true); }

    // ----- 반복 -----
    let raf; let last = performance.now(); let dead = false; A.onStop(() => { dead = true; });
    function loop(ts) {
      if (dead) return; raf = requestAnimationFrame(loop);
      try { const dt = Math.max(0, Math.min(0.05, (ts - last) / 1000)); last = ts; if (!paused && !over) update(dt); hud(); renderer.render(scene, camera); }
      catch (err) { if (window.console) console.error(err); }
    }
    setZone(pt === 'boss' ? 3 : 0); hud();
    raf = requestAnimationFrame(loop); A.onStop(() => cancelAnimationFrame(raf));
    if (pt) { window.__pl = { info: () => ({ enemies: enemies.length, words: words.length, orbs: orbs.length, moving, ex: enemies.map((e) => +e.g.position.x.toFixed(2)), ox: orbs.map((o) => +o.g.position.z.toFixed(2)) }) }; A.onStop(() => { window.__pl = null; }); }   // 확인용(?pltest=)
  }

  window.TWPlanet = { setup };
})();
