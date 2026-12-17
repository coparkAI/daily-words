/* 쌍둥이의 하루 영단어 — 화면 동작
   주소(hash) 규칙
     #/                     홈
     #/e                    일차 선택 (e·m·h = 초·중·고)
     #/e/12/read|write|test|done   학습 단계
     #/e/print              진도표 출력
     #/e/12/print           일차 단어장 출력
     #/game, #/game/blocks|rain|ox|battle   게임 (js/games.js)
*/
(() => {
  'use strict';

  const LEVELS = {
    e: { key: 'elementary', name: '초등', emoji: '🌱', deco: '🌳' },
    m: { key: 'middle', name: '중등', emoji: '🌊', deco: '⛵' },
    h: { key: 'high', name: '고등', emoji: '🌙', deco: '✨' },
    t: { key: 'toeic', name: '토익', emoji: '💼', deco: '🏢' },
    a: { key: 'ebs1', name: 'EBS 1', emoji: '📺', deco: '🎒' },
    b: { key: 'ebs2', name: 'EBS 2', emoji: '📺', deco: '🚀' },
  };
  const isEbs = (lv) => lv.code === 'a' || lv.code === 'b';
  const EBS_CREDIT = '단어 순서: EBS 교재(Level 1·2) 참고 · 뜻·예문은 이 사이트에서 새로 씀';
  // 토익 단어 목록 출처 (CC BY-SA 4.0 — 출처 표시 의무)
  const TOEIC_CREDIT = '토익 단어 목록: TOEIC Service List 1.2 (Browne & Culligan), New General Service List 1.2 (Browne, Culligan & Phillips) · CC BY-SA 4.0 · 뜻·예문은 이 사이트에서 새로 씀';
  const LICENSE_URL = 'https://creativecommons.org/licenses/by-sa/4.0/deed.ko';
  const STEPS = [['read', '① 읽기'], ['write', '② 쓰기'], ['test', '③ 암기']];
  const STORE_KEY = 'twins-words';
  const DAYS_PER_PAGE = 40;   // 진도표 한 장에 들어가는 일차 수
  const app = document.getElementById('app');

  // ---------- 데이터 ----------
  const data = {};
  for (const [code, lv] of Object.entries(LEVELS)) {
    const src = window.WORDS[lv.key];
    const days = {};
    src.words.forEach((w) => (days[w.day] = days[w.day] || []).push(w));
    data[code] = { ...lv, code, words: src.words, totalDays: src.words.reduce((m, w) => Math.max(m, w.day), 0), totalWords: src.totalWords, days };
  }
  const isReady = (lv, day) => (lv.days[day] || []).length > 0 && lv.days[day].every((w) => w.meaning);
  const topicsOf = (words) => [...new Set(words.map((w) => w.topic))];

  // ---------- 저장 (마지막 학습 일차만) ----------
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; } },
    setLast(code, day) { try { const s = store.get(); s[code] = day; localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) { /* 저장 불가 환경 */ } },
  };

  // ---------- 도우미 ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, el = app) => el.querySelector(sel);
  const $$ = (sel, el = app) => [...el.querySelectorAll(sel)];
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const go = (hash) => { location.hash = hash; };
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9'\- ]/g, ' ').replace(/\s+/g, ' ').trim();
  const reWord = (w) => new RegExp(`(^|[^A-Za-z])(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?=[^A-Za-z]|$)`, 'i');
  const highlight = (ex, w) => esc(ex).replace(reWord(esc(w)), '$1<b>$2</b>');
  const blankOut = (ex, w) => esc(ex).replace(reWord(esc(w)), (m, p) => p + '_'.repeat(Math.max(4, w.length)));
  const answers = (w) => {
    const out = new Set();
    [w.word, ...w.variants].forEach((x) => {
      const s = x.toLowerCase();
      out.add(s);
      const loose = s.replace(/[.'’]/g, '');
      out.add(loose); out.add(loose.replace(/-/g, ' ')); out.add(loose.replace(/-/g, ''));
    });
    return [...out];
  };

  let toastTimer;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- 소리 (TTS) ----------
  // 영어 원어민 음성만 쓴다. 한국어 음성이 영어를 읽으면 '콩글리시'처럼 들리므로 절대 대체하지 않는다.
  const ACCENTS = {
    us: { lang: 'en-US', label: '미국식', test: 'Hello! I can say water, tomato, and schedule.',
      prefer: ['Google US English', 'Samantha', 'Ava', 'Allison', 'Microsoft Aria', 'Microsoft Jenny', 'Microsoft Guy', 'Microsoft Ana', 'Alex'] },
    uk: { lang: 'en-GB', label: '영국식', test: 'Hello! I can say water, tomato, and schedule.',
      prefer: ['Google UK English Female', 'Google UK English Male', 'Daniel', 'Serena', 'Kate', 'Martha', 'Arthur', 'Microsoft Sonia', 'Microsoft Libby', 'Microsoft Ryan'] },
  };
  // macOS·iOS 의 장난스러운 효과음 음성은 제외
  const NOVELTY = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Junior|Organ|Pipe|Ralph|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Kathy|Grandma|Grandpa|Eddy|Flo|Reed|Rocko|Sandy|Shelley/i;
  // 2026-12-06 "남자애들이라 여자 아이목소리에 불만이 많다": 남자 음성을 먼저. 미국식 남자 음성이 없으면
  // (iOS 12 아이패드 미니는 Samantha 뿐) 영국식 남자 음성(Daniel)으로 읽는다
  const MALE = /^(Alex|Aaron|Evan|Nathan|Tom|Daniel|Arthur|Oliver|Lee|Rishi|Gordon|Google UK English Male|Microsoft (Guy|Christopher|Eric|Andrew|Brian|Davis|Roger|Steffan|Tony|Jason|Ryan|Thomas|George|Elliot|Alfie|Ethan|Noah|Oliver|Mark|David|James|William))(?![a-z])/i;
  const isMale = (v) => MALE.test(v.name);
  const VOICE_KEY = 'twins-voice';
  const tts = {
    settings: (() => {
      let s; try { s = { accent: 'us', name: '', ...JSON.parse(localStorage.getItem(VOICE_KEY)) }; } catch (e) { s = { accent: 'us', name: '' }; }
      if (s.v !== 2) { s.v = 2; s.male = true; s.name = ''; }   // 한 번: 전에 고른 음성을 비우고 남자 음성부터
      if (s.male === undefined) s.male = true;
      return s;
    })(),
    save() { try { localStorage.setItem(VOICE_KEY, JSON.stringify(tts.settings)); } catch (e) { /* 저장 불가 환경 */ } },
    // 선택한 억양에 맞는 영어 음성 목록 (좋은 음성 먼저)
    list(accent = tts.settings.accent) {
      const want = ACCENTS[accent];
      const score = (v) => {
        let s = 0;
        const i = want.prefer.findIndex((p) => v.name.startsWith(p));
        if (i >= 0) s += 100 - i;
        if (/Natural|Neural|Online|Premium|Enhanced/i.test(v.name)) s += 50;
        if (v.localService === false) s += 5;
        if (tts.settings.male && isMale(v)) s += 200;
        return s;
      };
      return speechSynthesis.getVoices()
        .filter((v) => v.lang.replace('_', '-').toLowerCase() === want.lang.toLowerCase() && !NOVELTY.test(v.name))
        .sort((a, b) => score(b) - score(a));
    },
    current() {
      const vs = tts.list();
      const named = vs.find((v) => v.name === tts.settings.name);
      if (named || !tts.settings.male) return named || vs[0] || null;
      if (vs[0] && isMale(vs[0])) return vs[0];
      // 이 억양에 남자 음성이 없으면 다른 억양의 남자 음성
      const other = Object.keys(ACCENTS).find((k) => k !== tts.settings.accent);
      return tts.list(other).find(isMale) || vs[0] || null;
    },
    warned: false,
    // queue: 앞 말을 끊지 않고 뒤에 줄 세운다 (리듬 게임 끝의 단어 읽기처럼 빨리 이어 말할 때)
    say(text, slow = false, btn, queue = false) {
      if (!('speechSynthesis' in window)) return toast('이 브라우저는 소리 듣기를 지원하지 않아요');
      const voice = tts.current();
      if (!voice) {
        // 음성 목록이 아직 안 불러와졌으면 잠시 뒤 한 번 더 시도
        if (!tts.retried) { tts.retried = true; return setTimeout(() => tts.say(text, slow, btn, queue), 400); }
      }
      // 2026-12-06 아이패드 미니 "또 단어소리가 안난다": 음성 목록이 늦게 오면 예전엔 한 번 다시 해 보고
      // 그 뒤로는 소리 없이 끝났다 → 목록이 없어도 언어만 정해서 말한다 (iOS 는 기본 음성으로 읽는다)
      tts.retried = false;
      if (!voice && !tts.warned) { tts.warned = true; toast(`이 기기에 ${ACCENTS[tts.settings.accent].label} 영어 음성이 없어요. 🔊 발음 설정을 확인해 주세요`); }
      // 2026-12-05 아이패드: 말하는 중이 아닐 때 cancel() 바로 뒤 speak() 를 하면 iOS 가 새 소리를 버리기도 해서, 말하는 중일 때만 끊는다
      if (!queue && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
      if (speechSynthesis.paused) speechSynthesis.resume();   // iOS 는 다른 소리·잠금 뒤 멈춘 채로 남기도 한다
      tts.speak(text, slow, btn, voice, false, queue);
    },
    // 한 번 말하기. 고른 음성을 정해서(u.voice) 말하고, 2.5초 안에 시작하지 않거나 오류가 나면 그 뒤로는
    // 이번 접속 동안 음성을 정하지 않고 언어만 정한다(langOnly). 언어는 고른 음성의 언어 그대로라 iOS 는
    // 그 언어의 기본 음성으로 읽는다 (en-GB → Daniel, 남자). 다시 시도는 한 번뿐 — 단어마다 기다리지 않는다
    // 2026-12-06 아이패드 미니 "고칠 때마다 소리 계속 안 난다": v18 은 단어마다 고른 음성으로 두 번 기다려서
    // (최대 5초) 소리가 안 나는 것처럼 됐다 → 이렇게 바꿈. 말하는 중(speaking)이면 시작한 것으로 본다
    speak(text, slow, btn, voice, retry = false, queued = false) {
      const u = new SpeechSynthesisUtterance(text);
      let useVoice = !!voice && !tts.langOnly;
      if (useVoice) { try { u.voice = voice; } catch (e) { useVoice = false; } }
      u.lang = voice ? voice.lang : ACCENTS[tts.settings.accent].lang;
      u.rate = slow ? 0.6 : 0.9;
      let started = false;
      const again = (why) => {
        if (started || !useVoice || retry || tts.cur !== u) return;
        if (speechSynthesis.speaking && !speechSynthesis.pending) { tts.log(`시작 알림 없음, 말하는 중이라 그대로: ${why}`); return; }
        tts.langOnly = true;   // 이 기기에선 이번 접속 동안 언어만 정해서
        tts.log(`다시: ${why} → 이제부터 언어만 (${u.lang})`);
        if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();   // 시작 못 하고 걸려 있는 말은 치운다
        tts.speak(text, slow, btn, voice, true);
      };
      u.onstart = () => { started = true; tts.log(`시작: ${text} (${useVoice ? voice.name : '언어만 ' + u.lang})`); };
      u.onend = () => { started = true; if (btn) btn.classList.remove('playing'); };
      u.onerror = (e) => {
        if (btn) btn.classList.remove('playing');
        tts.log(`오류: ${e && e.error}`);
        if (!(e && (e.error === 'interrupted' || e.error === 'canceled'))) again(e && e.error);
      };
      if (btn) btn.classList.add('playing');
      tts.cur = u;   // iOS 는 참조가 없는 말을 중간에 버리기도 한다
      tts.log(`말하기: ${text} · 음성 ${speechSynthesis.getVoices().length}개 · ${useVoice ? voice.name : '언어만 ' + u.lang}`);
      speechSynthesis.speak(u);
      if (useVoice && !queued) {
        let n = 0;
        const poll = () => {
          if (started || tts.cur !== u) return;
          if (speechSynthesis.speaking && !speechSynthesis.pending) { started = true; return; }
          if (++n >= 10) again('2.5초 동안 시작 안 함'); else setTimeout(poll, 250);
        };
        setTimeout(poll, 250);
      }
    },
    // 숨은 확인 화면: 주소에 ?ttsdebug=1 → 화면 아래에 말하기 기록
    log(msg) {
      if (!/[?&]ttsdebug=1/.test(location.search)) return;
      let box = document.getElementById('ttsDebug');
      if (!box) { box = document.createElement('pre'); box.id = 'ttsDebug'; box.style.cssText = 'position:fixed;left:4px;right:4px;bottom:4px;z-index:99999;max-height:30vh;overflow:auto;margin:0;padding:6px;background:rgba(0,0,0,.8);color:#7fffb0;font:12px/1.4 monospace;white-space:pre-wrap;pointer-events:none'; document.body.appendChild(box); }
      const d = new Date();
      box.textContent = (`${d.toTimeString().slice(0, 8)} ${msg} [speaking ${speechSynthesis.speaking ? 1 : 0} paused ${speechSynthesis.paused ? 1 : 0} keep ${sfx.keep ? (sfx.keep.paused ? '멈춤' : '재생') : '없음'}]
` + box.textContent).slice(0, 3000);
    },
  };
  if ('speechSynthesis' in window) speechSynthesis.getVoices(); // 일부 브라우저는 첫 호출 때 목록을 불러오기 시작한다
  // 2026-12-05 아이패드 미니 "리듬런 듣기 문제가 소리가 안나": iOS 는 화면을 누른 그 순간에 한 번 말해 봐야
  // 그 뒤로 (게임 화면에서 저절로 나오는) 발음을 들려준다 → 첫 터치 때 소리 없는 빈 말을 한 번 해 둔다
  tts.unlock = () => {
    if (tts.unlocked || !('speechSynthesis' in window)) return;
    tts.unlocked = true;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.rate = 2; speechSynthesis.speak(u); tts.log('잠금 풀기'); } catch (e) { tts.unlocked = false; }
  };
  // 2026-12-06: 화면이 꺼지거나 다른 앱에 다녀오면 iOS 가 말하기를 다시 잠근다 → 돌아와서 첫 터치 때 다시 풀기
  document.addEventListener('visibilitychange', () => {
    if (!('speechSynthesis' in window)) return;
    if (document.hidden) { try { speechSynthesis.cancel(); } catch (e) { /* 무시 */ } tts.unlocked = false; }
  });

  // ---------- 발음 인식: 따라 말하기 (요구사항 24장, 2026-12-01) ----------
  // 브라우저 음성 인식(SpeechRecognition)이 있는 기기에서만. 없으면(옛 아이패드 Safari 12 등) 말하기 버튼을 숨긴다.
  const stt = {
    Rec: window.SpeechRecognition || window.webkitSpeechRecognition || null,
    ok() { return !!stt.Rec && window.isSecureContext !== false; },
    norm: (x) => String(x || '').toLowerCase().replace(/[^a-z' -]/g, ' ').replace(/\s+/g, ' ').trim(),
    lev(a, b) { const m = a.length; const n = b.length; const d = []; for (let i = 0; i <= m; i++) { d.push([i]); } for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; },
    // 들린 말 후보 중 하나라도 단어와 같거나(문장 속에 들어 있어도), 5글자 이상 단어는 한 글자 차이까지 인정 — 아이 발음 너그럽게
    match(word, alts) {
      const t = stt.norm(word); if (!t) return false;
      return alts.some((a) => { const n = stt.norm(a); if (n === t || (` ${n} `).indexOf(` ${t} `) >= 0) return true; return t.length >= 5 && n.split(' ').some((p) => stt.lev(p, t) <= 1); });
    },
    listen(word) {
      return new Promise((res) => {
        let done = false; let r;
        const fin = (v) => { if (done) return; done = true; try { r.abort(); } catch (e) { /* 이미 끝남 */ } res(v); };
        try {
          r = new stt.Rec(); r.lang = (ACCENTS[tts.settings.accent] || ACCENTS.us).lang; r.maxAlternatives = 5; r.interimResults = false; r.continuous = false;
          r.onresult = (e) => { const alts = []; for (let i = 0; i < e.results.length; i++) for (let k = 0; k < e.results[i].length; k++) alts.push(e.results[i][k].transcript); fin({ ok: stt.match(word, alts), heard: alts[0] || '' }); };
          r.onerror = (e) => fin({ ok: false, heard: '', error: e.error });
          r.onend = () => fin({ ok: false, heard: '' });
          if (window.speechSynthesis) speechSynthesis.cancel();
          r.start(); setTimeout(() => fin({ ok: false, heard: '', error: 'timeout' }), 7000);
        } catch (e) { fin({ ok: false, heard: '', error: 'start' }); }
      });
    },
  };

  // ---------- 효과음 (음원 파일 없이 Web Audio 로 합성) ----------
  // 정답 = 코인, 오답 = 낮게 내려가는 뿅, 완료·콤보 = 짧은 팡파르
  const SFX_KEY = 'twins-sfx';
  const sfx = {
    on: (() => { try { return localStorage.getItem(SFX_KEY) !== 'off'; } catch (e) { return true; } })(),
    ctx: null,
    set(on) { sfx.on = on; try { localStorage.setItem(SFX_KEY, on ? 'on' : 'off'); } catch (e) { /* 저장 불가 환경 */ } },
    // 안드로이드 크롬은 사용자가 화면을 누른 뒤에만 소리를 낼 수 있어서, 첫 터치 때 오디오를 깨워 둔다
    wake() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!sfx.ctx) {
        // 2026-11-28 아이폰: 무음(진동) 스위치가 켜져 있으면 Web Audio 가 꺼진다 → '재생' 모드로 바꿔 배경음·효과음이 나오게
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 지원 안 함 */ }
        sfx.unlockIOS();
        sfx.ctx = new AC();
        try { const src = sfx.ctx.createBufferSource(); src.buffer = sfx.ctx.createBuffer(1, 1, 22050); src.connect(sfx.ctx.destination); src.start(0); } catch (e) { /* 무시 */ }
      }
      // 아이폰은 잠금·전화·다른 앱 소리 뒤에 오디오가 멈춰(interrupted) 있을 수 있어 다시 깨운다
      if (sfx.ctx.state !== 'running' && sfx.ctx.resume) { try { sfx.ctx.resume(); } catch (e) { /* 무시 */ } }
      return sfx.ctx;
    },
    // 예전 iOS(16 이하)용: 화면을 누른 순간 소리 없는 오디오를 틀면 무음 스위치와 상관없이 소리가 난다
    // 2026-12-05 아이패드 미니: 한 번만 틀면 끝나는 순간 다시 무음이 돼서 → 소리 없는 오디오를 계속 반복해 둔다
    //   (화면이 꺼지거나 다른 앱으로 가면 멈추고, 돌아와서 화면을 누르면 다시 튼다)
    unlockIOS() {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (!ios) return;
      if (sfx.keep) { if (sfx.keep.paused && !document.hidden) { const p = sfx.keep.play(); if (p && p.catch) p.catch(() => {}); } return; }
      if (sfx.unlocked) return;
      sfx.unlocked = true;
      try {
        const n = 800; const bytes = new Uint8Array(44 + n);
        const dv = new DataView(bytes.buffer); const str = (o, s) => { for (let i = 0; i < s.length; i++) bytes[o + i] = s.charCodeAt(i); };
        str(0, 'RIFF'); dv.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
        dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); str(36, 'data'); dv.setUint32(40, n, true);
        for (let i = 0; i < n; i++) bytes[44 + i] = 128;
        let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        const a = document.createElement('audio'); a.setAttribute('playsinline', ''); a.setAttribute('x-webkit-airplay', 'deny'); a.preload = 'auto';
        a.src = `data:audio/wav;base64,${btoa(bin)}`; a.loop = true;
        const p = a.play();
        if (p && p.then) p.then(() => { sfx.keep = a; }, () => { sfx.unlocked = false; }); else sfx.keep = a;
      } catch (e) { sfx.unlocked = false; }
    },
    tone(f, t, d, type = 'sine', v = 0.25, slide) {
      const ctx = sfx.ctx; const t0 = ctx.currentTime + t;
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + d);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t0 + d);
      o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + d + 0.05);
    },
    play(kind) {
      if (!sfx.on || !sfx.wake()) return;
      try {
        if (kind === 'ok') { sfx.tone(988, 0, 0.08, 'square', 0.12); sfx.tone(1319, 0.08, 0.35, 'square', 0.12); }
        else if (kind === 'bad') sfx.tone(330, 0, 0.3, 'triangle', 0.25, 220);
        else if (kind === 'combo') {
          [523, 659, 784].forEach((f, i) => sfx.tone(f, i * 0.1, 0.15, 'square', 0.1));
          sfx.tone(1047, 0.3, 0.6, 'square', 0.12); sfx.tone(784, 0.3, 0.6, 'triangle', 0.15);
        }
      } catch (e) { /* 오디오를 쓸 수 없는 환경 */ }
    },
    ok: () => sfx.play('ok'), bad: () => sfx.play('bad'), combo: () => sfx.play('combo'),
  };
  // 첫 터치 때 깨우고, 그 뒤에도 오디오가 멈춰 있으면 화면을 누를 때마다 다시 깨운다 (아이폰 잠금 해제 후 등)
  // (효과음을 꺼도 게임 배경음은 쓰므로, 아이폰 잠금 풀기·다시 깨우기는 항상 한다)
  const wakeOnTouch = (e) => { if (e.type !== 'pointerdown') tts.unlock(); if (!sfx.unlocked || (sfx.keep && sfx.keep.paused)) sfx.unlockIOS(); if (sfx.ctx ? sfx.ctx.state !== 'running' : sfx.on) sfx.wake(); };
  document.addEventListener('pointerdown', wakeOnTouch, { capture: true });
  document.addEventListener('touchend', wakeOnTouch, { capture: true });
  document.addEventListener('click', wakeOnTouch, { capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && sfx.keep) sfx.keep.pause(); });
  // 효과음 직후 발음을 이어서 들려줄 때, 코인 소리가 끝날 즈음 시작한다
  const sayAfterSfx = (word) => setTimeout(() => tts.say(word), sfx.on ? 380 : 0);

  // 발음 설정 창
  function openVoiceSettings() {
    const dlg = window.makeDialog('voiceDlg', 'voice-dlg');
    const draw = () => {
      const s = tts.settings;
      const vs = 'speechSynthesis' in window ? tts.list() : [];
      const cur = vs.length ? tts.current() : null;
      dlg.innerHTML = `
        <h3>🔊 발음 설정</h3>
        <div class="accent-pick">
          ${Object.entries(ACCENTS).map(([k, a]) => `<button class="btn ${s.accent === k ? 'primary' : ''}" data-accent="${k}">${a.label}</button>`).join('')}
        </div>
        ${vs.length ? `
          <label class="voice-pick">음성
            <select id="voiceSel">${vs.map((v) => `<option value="${esc(v.name)}" ${cur && v.name === cur.name ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>
          </label>
          <p class="voice-note">맨 위가 이 기기에서 가장 자연스러운 음성이에요. 들어 보고 바꿀 수 있어요.</p>`
        : `<p class="voice-note warn">이 기기에는 ${ACCENTS[s.accent].label} 영어 음성이 없어요.<br>
            안드로이드(갤럭시탭): 설정 → 일반 → 텍스트 음성 변환 → 기본 엔진을 <b>Google 음성 인식 및 합성</b>으로 바꾸고, 엔진 설정 → 음성 데이터 설치 → 영어(미국/영국)를 내려받아 주세요.<br>
            아이패드: 설정 → 손쉬운 사용 → 읽기 및 말하기 → 음성 → 영어에서 음성을 내려받아 주세요.<br>
            윈도우: 설정 → 시간 및 언어 → 음성에서 영어 음성을 추가해 주세요.</p>`}
        <label class="sfx-toggle"><input type="checkbox" id="maleOn" ${s.male ? 'checked' : ''}> 👦 남자 목소리 먼저</label>
        ${s.male && cur && !isMale(cur) && tts.current() && isMale(tts.current()) ? `<p class="voice-note">이 기기에 ${ACCENTS[s.accent].label} 남자 음성이 없어 <b>${esc(tts.current().name)}</b>(${tts.current().lang}) 남자 음성으로 읽어요. 아이패드는 설정 → 손쉬운 사용 → 읽기 및 말하기 → 음성 → 영어 → 미국에서 <b>Alex</b> 를 받으면 미국식 남자 음성이 돼요.</p>` : ''}
        <p class="voice-note">발음기호는 미국식 기준이에요.</p>
        <label class="sfx-toggle"><input type="checkbox" id="sfxOn" ${sfx.on ? 'checked' : ''}> 🔔 정답·오답 효과음</label>
        <div class="done-actions">
          <button class="btn soft" id="voiceTest" ${vs.length ? '' : 'disabled'}>▶ 들어 보기</button>
          <button class="btn primary" id="voiceClose">닫기</button>
        </div>`;
      dlg.querySelectorAll('[data-accent]').forEach((b) => (b.onclick = () => { s.accent = b.dataset.accent; s.name = ''; tts.save(); draw(); tts.say(ACCENTS[s.accent].test); }));
      const sel = dlg.querySelector('#voiceSel');
      if (sel) sel.onchange = () => { s.name = sel.value; tts.save(); tts.say(ACCENTS[s.accent].test); };
      dlg.querySelector('#voiceTest').onclick = () => tts.say(ACCENTS[s.accent].test);
      dlg.querySelector('#maleOn').onchange = (e) => { s.male = e.target.checked; s.name = ''; tts.save(); draw(); tts.say(ACCENTS[s.accent].test); };
      dlg.querySelector('#sfxOn').onchange = (e) => { sfx.set(e.target.checked); if (sfx.on) sfx.ok(); };
      dlg.querySelector('#voiceClose').onclick = () => { dlg.close(); route(); };
    };
    draw();
    if ('speechSynthesis' in window && !tts.list().length) speechSynthesis.onvoiceschanged = () => dlg.open && draw();
    dlg.showModal();
  }
  const voiceBtn = () => `<button class="btn ghost small voice-btn" data-voice>🔊 ${ACCENTS[tts.settings.accent].label}</button>`;
  document.addEventListener('click', (e) => { if (e.target.closest('[data-voice]')) openVoiceSettings(); });

  // ---------- 따라 읽기 (음성 인식) ----------
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  // 음성 인식은 숫자를 아라비아 숫자로 돌려주기도 하므로 단어로 맞춰 비교한다
  const NUM_WORDS = { 0: 'zero', 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten', 11: 'eleven', 12: 'twelve', 13: 'thirteen', 20: 'twenty', 30: 'thirty', 100: 'hundred' };
  const speechWords = (s) => norm(s).split(' ').filter(Boolean).map((w) => NUM_WORDS[w] || w);
  let activeRec = null;

  function listen(target, btn, out) {
    // 듣는 중에 다시 누르면 그만 듣기
    if (activeRec) { activeRec.stop(); return; }
    if (activeRecording) activeRecording.stop();
    const isSentence = /\s/.test(target.trim());
    const MAX_MS = isSentence ? 15000 : 8000; // 최대 듣는 시간
    const SILENCE_MS = 2500;                    // 말이 끝난 뒤 이만큼 조용하면 채점
    const rec = new Recognition();
    rec.lang = ACCENTS[tts.settings.accent].lang;
    rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 3;
    activeRec = rec;
    btn.classList.add('listening');
    const label = btn.innerHTML;
    btn.innerHTML = '■ 그만';
    out.className = 'mic-result'; out.textContent = '말해 보세요… (다 읽었으면 ■ 그만)';

    const heard = new Set();   // 모든 후보 문장에서 들린 단어
    let shown = '';            // 화면에 보여 줄 들린 문장
    let silence = null;
    const maxTimer = setTimeout(() => rec.stop(), MAX_MS);
    rec.onresult = (e) => {
      clearTimeout(silence);
      // 안드로이드 크롬은 앞 결과를 포함한 문장을 다시 보내기도 해서("I eat" → "I eat an apple")
      // 앞 문장이 다음 문장에 그대로 들어 있으면 긴 쪽만 남긴다
      const finals = []; let interim = '';
      for (const r of e.results) {
        if (r.isFinal) {
          const t = r[0].transcript.trim();
          const prev = finals[finals.length - 1];
          if (prev && norm(t).startsWith(norm(prev))) finals[finals.length - 1] = t;
          else if (!prev || !norm(prev).endsWith(norm(t))) finals.push(t);
          [...r].forEach((alt) => speechWords(alt.transcript).forEach((w) => heard.add(w)));
        } else interim += r[0].transcript + ' ';
      }
      shown = [...finals, interim.trim()].filter(Boolean).join(' ');
      out.className = 'mic-result'; out.innerHTML = `듣는 중… <span class="en">“${esc(shown)}”</span>`;
      silence = setTimeout(() => rec.stop(), SILENCE_MS);
    };
    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      out.className = 'mic-result retry';
      out.textContent = e.error === 'not-allowed' ? '마이크를 허용하면 따라 읽기를 확인할 수 있어요' : '잘 안 들렸어요. 다시 해 볼까요?';
      heard.clear(); shown = '__error__';
    };
    rec.onend = () => {
      clearTimeout(maxTimer); clearTimeout(silence);
      activeRec = null;
      btn.classList.remove('listening'); btn.innerHTML = label;
      if (shown === '__error__') return;
      if (!shown) { out.className = 'mic-result retry'; out.textContent = '아무 소리도 안 들렸어요. 마이크 가까이에서 다시 읽어 볼까요?'; return; }
      // 단어마다 들렸는지 표시
      const parts = target.split(/\s+/);
      const marks = parts.map((p) => {
        const key = speechWords(p)[0];
        const ok = !key || heard.has(key);
        return { p, ok };
      });
      const total = marks.filter((m) => speechWords(m.p).length).length;
      const right = marks.filter((m) => m.ok && speechWords(m.p).length).length;
      const msg = right === total ? '✓ 완벽해요!'
        : right / total >= 0.75 ? '잘 읽었어요! 주황색 단어만 한 번 더 연습해요'
        : '다시 해 볼까요? 주황색 단어를 또박또박 읽어 봐요';
      out.className = `mic-result ${right / total >= 0.75 ? 'ok' : 'retry'}`;
      out.innerHTML = `
        <div class="word-check en">${marks.map((m) => `<span class="${m.ok ? 'hit' : 'miss'}">${m.ok ? '' : '✗'}${esc(m.p)}</span>`).join(' ')}</div>
        <div><b>${msg}</b> (${total}개 중 ${right}개)</div>
        <div class="heard">들린 말: <span class="en">“${esc(shown)}”</span></div>`;
    };
    rec.start();
  }
  const micButton = (target, label) => Recognition
    ? `<button class="btn soft small mic" data-say="${esc(target)}">🎤 ${label}</button>`
    : '';

  // ---------- 내 목소리 녹음·듣기 ----------
  // 따라 읽기(음성 인식)와 따로 쓴다: 안드로이드 크롬은 마이크를 두 곳에서 동시에 쓰면 인식이 잘 안 된다.
  // MediaRecorder 가 있으면 그것으로, 없으면(iOS 14.2 이하) Web Audio 로 WAV 를 만든다.
  const canRecord = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const myVoices = new Map();   // 녹음한 문장 → 재생 주소 (이 화면을 떠나면 지운다)
  let activeRecording = null;
  let myAudio = null;
  function clearVoices() {
    if (activeRecording) activeRecording.cancel();
    if (myAudio) { myAudio.pause(); myAudio = null; }
    myVoices.forEach((url) => URL.revokeObjectURL(url));
    myVoices.clear();
  }
  function playMine(target, btn) {
    const url = myVoices.get(target);
    if (!url) return;
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (myAudio) myAudio.pause();
    myAudio = new Audio(url);
    if (btn) { btn.classList.add('playing'); myAudio.onended = myAudio.onpause = () => btn.classList.remove('playing'); }
    const p = myAudio.play();
    if (p && p.catch) p.catch(() => toast('녹음을 재생하지 못했어요'));
  }
  function wavBlob(chunks, rate) {
    const len = chunks.reduce((n, c) => n + c.length, 0);
    const buf = new ArrayBuffer(44 + len * 2); const v = new DataView(buf);
    const str = (o, s) => { for (let k = 0; k < s.length; k++) v.setUint8(o + k, s.charCodeAt(k)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
    v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, len * 2, true);
    let o = 44;
    chunks.forEach((c) => { for (let k = 0; k < c.length; k++, o += 2) { const x = Math.max(-1, Math.min(1, c[k])); v.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7fff, true); } });
    return new Blob([v], { type: 'audio/wav' });
  }
  async function record(target, btn) {
    // 녹음 중에 다시 누르면 녹음 끝
    if (activeRecording) { activeRecording.stop(); return; }
    if (activeRec) activeRec.abort();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (myAudio) myAudio.pause();
    const out = btn.closest('.card, .face') && btn.closest('.card, .face').querySelector('.mic-result');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { toast('마이크를 쓸 수 없어요. 주소창 옆 🔒 에서 마이크를 허용해 주세요'); return; }
    const ctx = sfx.wake() || null;
    const isSentence = /\s/.test(target.trim());
    const MAX_MS = isSentence ? 15000 : 6000;   // 최대 녹음 시간
    const QUIET_MS = 1800;                      // 말이 끝난 뒤 이만큼 조용하면 자동으로 끝
    const label = btn.innerHTML;
    btn.classList.add('listening'); btn.innerHTML = '■ 녹음 끝';
    if (out) { out.className = 'mic-result'; out.textContent = '🔴 녹음 중… 소리 내어 읽어 보세요 (다 읽었으면 ■ 녹음 끝)'; }

    const chunks = []; let mr = null; let proc = null; let src = null; let an = null;
    if (ctx) { try { src = ctx.createMediaStreamSource(stream); an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(an); } catch (e) { src = null; an = null; } }
    if (window.MediaRecorder) {
      mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      mr.start();
    } else if (src) {
      proc = ctx.createScriptProcessor(4096, 1, 1);
      proc.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      src.connect(proc); proc.connect(ctx.destination);
    } else {
      stream.getTracks().forEach((t) => t.stop());
      btn.classList.remove('listening'); btn.innerHTML = label;
      return toast('이 브라우저는 녹음을 지원하지 않아요');
    }

    // 목소리가 나온 뒤 조용해지면 자동으로 끝낸다
    const bytes = an ? new Uint8Array(an.fftSize) : null;
    let spoke = false; let quietSince = 0; const t0 = Date.now();
    const tick = setInterval(() => {
      if (Date.now() - t0 > MAX_MS) return finish(true);
      if (!an) return;
      an.getByteTimeDomainData(bytes);
      let sum = 0; for (let k = 0; k < bytes.length; k++) { const x = (bytes[k] - 128) / 128; sum += x * x; }
      const loud = Math.sqrt(sum / bytes.length) > 0.04;
      if (loud) { spoke = true; quietSince = 0; } else if (spoke) {
        if (!quietSince) quietSince = Date.now();
        else if (Date.now() - quietSince > QUIET_MS) finish(true);
      }
    }, 100);

    let ended = false;
    function cleanup() {
      clearInterval(tick); activeRecording = null;
      stream.getTracks().forEach((t) => t.stop());
      if (proc) { proc.onaudioprocess = null; proc.disconnect(); }
      if (src) src.disconnect();
      btn.classList.remove('listening'); btn.innerHTML = label;
    }
    function done(blob) {
      if (myVoices.has(target)) URL.revokeObjectURL(myVoices.get(target));
      myVoices.set(target, URL.createObjectURL(blob));
      if (!btn.isConnected) return;
      const mine = btn.parentNode.querySelector('.play-mine');
      if (mine) mine.hidden = false;
      if (out) { out.className = 'mic-result ok'; out.innerHTML = '<b>녹음 완료!</b> ▶ 내 목소리 를 눌러 들어 보고, 🔊 원어민 발음과 비교해 보세요'; }
    }
    function finish(keep) {
      if (ended) return; ended = true;
      if (mr) {
        mr.onstop = () => { cleanup(); if (keep && chunks.length) done(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })); };
        try { mr.stop(); } catch (e) { cleanup(); }
      } else {
        cleanup();
        if (keep && chunks.length) done(wavBlob(chunks, ctx.sampleRate));
      }
    }
    activeRecording = { stop: () => finish(true), cancel: () => finish(false) };
  }
  const recButton = (target) => canRecord
    ? `<button class="btn soft small rec" data-rec="${esc(target)}">🎙 녹음</button><button class="btn soft small play-mine" data-mine="${esc(target)}" ${myVoices.has(target) ? '' : 'hidden'}>▶ 내 목소리</button>`
    : '';

  // ---------- 공통 조각 ----------
  function studyBar(lv, day, step, idx, total) {
    const stepIdx = STEPS.findIndex(([s]) => s === step);
    const topics = topicsOf(lv.days[day]).join(' · ');
    return `
      <div class="study-bar">
        <div class="row1">
          <button class="close-x" id="quit" aria-label="그만하기">✕</button>
          <div class="progress"><i style="width:${total ? (idx / total) * 100 : 0}%"></i></div>
          <div class="counter">${total ? `${Math.min(idx + 1, total)} / ${total}` : ''}</div>
        </div>
        <div class="row2">
          <span>${lv.emoji} ${lv.name} · Day ${day} · ${esc(topics)} ${voiceBtn()}</span>
          <span class="steps">${STEPS.map(([s, label], i) => `<button data-step="${s}" class="${i < stepIdx ? 'done' : ''} ${i === stepIdx ? 'current' : ''}" ${i > stepIdx ? 'disabled' : ''}>${i < stepIdx ? '✓ ' : ''}${label}</button>`).join('')}</span>
        </div>
      </div>`;
  }
  function bindStudyBar(lv, day) {
    $('#quit').onclick = () => { if (confirm('학습을 그만둘까요?')) go(`#/${lv.code}`); };
    $$('.steps button').forEach((b) => (b.onclick = () => go(`#/${lv.code}/${day}/${b.dataset.step}`)));
  }
  function bindAudio(root = app) {
    $$('[data-tts]', root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); tts.say(b.dataset.tts, b.dataset.slow === '1', b); }));
    $$('.rec', root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); record(b.dataset.rec, b); }));
    $$('.play-mine', root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); playMine(b.dataset.mine, b); }));
    $$('.mic', root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); listen(b.dataset.say, b, b.closest('.card, .face').querySelector('.mic-result')); }));
  }
  const audioBtns = (text) => `<button class="icon-btn" data-tts="${esc(text)}" aria-label="듣기">🔊</button><button class="icon-btn" data-tts="${esc(text)}" data-slow="1" aria-label="느리게 듣기">🐢</button>`;

  // 키보드·스와이프 처리 (화면이 바뀔 때마다 교체)
  let keyHandler = null;
  document.addEventListener('keydown', (e) => { if (keyHandler && !e.target.matches('input')) keyHandler(e); });
  function onSwipe(el, left, right) {
    let x0 = null;
    el.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    el.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 70) (dx < 0 ? left : right)();
    });
  }

  // =========================================================
  // S-01 홈
  // =========================================================
  function renderHome() {
    const last = store.get();
    app.innerHTML = `
      <section class="home-hero">
        <div class="twins" aria-hidden="true">👦👦</div>
        <h1>쌍둥이의 하루 영단어</h1>
        <p>교육부 지정 필수 영단어 3,000개 + 토익 1,370개 + EBS Level 1·2 · 하루에 조금씩 읽고, 쓰고, 외워요</p>
      </section>
      <section class="level-cards">
        ${Object.values(data).map((lv) => `
          <div class="level-card ${lv.key}" role="button" tabindex="0" data-go="#/${lv.code}">
            <span class="deco" aria-hidden="true">${lv.deco}</span>
            <span class="emoji" aria-hidden="true">${lv.emoji}</span>
            <span class="name">${lv.name}</span>
            <span class="meta">${lv.totalWords.toLocaleString()}단어 · ${lv.totalDays}일</span>
            ${last[lv.code] ? `<button class="resume" data-go="#/${lv.code}/${last[lv.code]}/read">▶ 이어서 Day ${last[lv.code]}</button>` : ''}
          </div>`).join('')}
      </section>
      <button class="game-entry" data-go="#/game">
        <span class="game-entry-icon" aria-hidden="true">🎮</span>
        <span><b>게임으로 복습하기</b><br><small>철자 블록 · 떨어지는 단어 · 바구니 받기 · 단어 드라이브 · 3D 단어 런 · 스피드 O/X · 쌍둥이 대결</small></span>
        <span aria-hidden="true">▶</span>
      </button>
      <p class="home-foot">✏️ 진도는 출력한 진도표에 직접 체크해요 <button class="btn ghost small" id="how">사용 방법</button> ${voiceBtn()}</p>
      <p class="credit">💼 ${esc(TOEIC_CREDIT)} (<a href="${LICENSE_URL}" target="_blank" rel="noopener">라이선스</a>)</p>`;
    $$('[data-go]').forEach((el) => {
      el.onclick = (e) => { e.stopPropagation(); go(el.dataset.go); };
      el.onkeydown = (e) => { if (e.key === 'Enter') go(el.dataset.go); };
    });
    $('#how').onclick = () => alert('📘 하루 공부 순서\n\n① 읽기 — 단어와 예문을 듣고 소리 내어 따라 읽어요\n② 쓰기 — 펜으로 따라 쓰고, 철자를 직접 입력해요\n③ 암기 — 카드로 스스로 점검하고 퀴즈를 풀어요\n\n✏️ 다 끝나면 출력한 진도표에 체크하고 점수를 적어요');
  }

  // =========================================================
  // S-02 일차 선택
  // =========================================================
  function renderDays(lv) {
    const last = store.get()[lv.code];
    const allTopics = topicsOf(lv.words);
    let filter = null;
    const draw = () => {
      const cards = [];
      for (let d = 1; d <= lv.totalDays; d++) {
        const ws = lv.days[d] || [];
        if (filter && !ws.some((w) => w.topic === filter)) continue;
        const ready = isReady(lv, d);
        cards.push(`
          <div class="day-cell">
            <button class="day-card ${d === last ? 'recent' : ''}" data-day="${d}" ${ready ? '' : 'disabled'}>
              <span class="d">Day ${d}</span>
              <span class="t">${ready ? esc(topicsOf(ws).join(' · ')) : '준비 중'}</span>
              <span class="w en">${ready ? esc(ws.slice(0, 3).map((w) => w.word).join(', ')) + '…' : '&nbsp;'}</span>
            </button>
            ${ready ? `<button class="print-day" data-print="${d}" title="이 일차 단어장 출력" aria-label="Day ${d} 단어장 출력">🖨</button>` : ''}
          </div>`);
      }
      $('#grid').innerHTML = cards.join('');
      $$('.chip').forEach((c) => c.classList.toggle('on', (c.dataset.topic || null) === filter));
      $$('.day-card').forEach((b) => (b.onclick = () => go(`#/${lv.code}/${b.dataset.day}/read`)));
      $$('.print-day').forEach((b) => (b.onclick = () => go(`#/${lv.code}/${b.dataset.print}/print`)));
    };
    app.innerHTML = `
      <div class="topbar">
        <button class="close-x" onclick="location.hash='#/'" aria-label="홈으로">◀</button>
        <h2>${lv.emoji} ${lv.name} <span class="badge">${lv.totalWords.toLocaleString()}단어 · ${lv.totalDays}일</span></h2>
        ${voiceBtn()}
        <button class="btn primary small" onclick="location.hash='#/${lv.code}/week'">📅 주간 복습</button>
        <button class="btn soft small" onclick="location.hash='#/${lv.code}/print'">🖨 진도표 출력</button>
      </div>
      ${last && isReady(lv, last) ? `<div class="resume-bar"><span>▶ 이어서 하기: <b>Day ${last}</b> · ${esc(topicsOf(lv.days[last]).join(' · '))}</span><button class="btn primary small" onclick="location.hash='#/${lv.code}/${last}/read'">시작</button></div>` : ''}
      <div class="filter">
        <button class="chip" data-topic="">전체</button>
        ${allTopics.map((t) => `<button class="chip" data-topic="${esc(t)}">${esc(t)}</button>`).join('')}
      </div>
      <div class="day-grid" id="grid"></div>
      ${lv.code === 't' ? `<p class="credit">${esc(TOEIC_CREDIT)} (<a href="${LICENSE_URL}" target="_blank" rel="noopener">라이선스</a>)</p>` : isEbs(lv) ? `<p class="credit">${esc(EBS_CREDIT)}</p>` : ''}`;
    $$('.chip').forEach((c) => (c.onclick = () => { filter = c.dataset.topic || null; draw(); }));
    draw();
    const recent = $('.day-card.recent');
    if (recent) recent.scrollIntoView({ block: 'center' });
  }

  // =========================================================
  // S-03 읽기
  // =========================================================
  function renderRead(lv, day) {
    const words = lv.days[day];
    store.setLast(lv.code, day);
    let i = 0;
    let masked = false;
    const seen = new Set();
    const draw = (autoplay) => {
      const w = words[i];
      seen.add(i);
      app.innerHTML = `
        ${studyBar(lv, day, 'read', i, words.length)}
        <div class="stage">
          <article class="card ${masked ? 'mask' : ''}" id="card">
            <button class="btn ghost small hide-toggle" id="mask">${masked ? '👁 뜻 보기' : '🙈 뜻 가리기'}</button>
            <div class="word-head">
              <div class="word-big">${esc(w.word)}</div>
              <div class="phon">${esc(w.phonetic)}<span class="pos">${esc(w.pos)}</span></div>
              <div class="meaning">${esc(w.meaning)}</div>
              ${w.variants.length ? `<div class="sub">다른 형태: <span class="en">${esc(w.variants.join(', '))}</span></div>` : ''}
              ${w.related.length ? `<div class="sub">관련어: <span class="en">${esc(w.related.join(', '))}</span></div>` : ''}
              <div class="audio-row">${audioBtns(w.word)}${micButton(w.word, '단어 따라 읽기')}${recButton(w.word)}</div>
            </div>
            <div class="example-box">
              <div class="ex-en">${highlight(w.example, w.word)}</div>
              <div class="ex-ko">${esc(w.exampleKo)}</div>
              <div class="ex-actions">
                ${audioBtns(w.example)}
                ${micButton(w.example, '예문 따라 읽기')}
                ${recButton(w.example)}
                <span class="speak-hint">🗣 소리 내어 3번 따라 읽어 보세요</span>
              </div>
              <div class="mic-result"></div>
            </div>
          </article>
          <div class="nav-row">
            <button class="btn" id="prev" ${i === 0 ? 'disabled' : ''}>◀ 이전</button>
            <div class="dots">${words.map((_, k) => `<button data-k="${k}" class="${k === i ? 'on' : seen.has(k) ? 'seen' : ''}" aria-label="${k + 1}번째 단어"></button>`).join('')}</div>
            ${i < words.length - 1
              ? '<button class="btn primary" id="next">다음 ▶</button>'
              : `<button class="btn primary" id="nextStep">② 쓰기로 ▶</button>`}
          </div>
        </div>`;
      bindStudyBar(lv, day);
      bindAudio();
      $('#mask').onclick = () => { masked = !masked; draw(); };
      $$('#card.mask .meaning, #card.mask .ex-ko').forEach((el) => (el.onclick = () => { masked = false; draw(); }));
      $('#prev').onclick = prev;
      if ($('#next')) $('#next').onclick = next;
      if ($('#nextStep')) $('#nextStep').onclick = () => go(`#/${lv.code}/${day}/write`);
      $$('.dots button').forEach((b) => (b.onclick = () => { i = +b.dataset.k; draw(true); }));
      onSwipe($('#card'), next, prev);
      if (autoplay) setTimeout(() => tts.say(w.word), 250);
    };
    const next = () => { if (i < words.length - 1) { i++; draw(true); } };
    const prev = () => { if (i > 0) { i--; draw(true); } };
    keyHandler = (e) => {
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === ' ') { e.preventDefault(); tts.say(words[i].word); }
    };
    draw(true);
  }

  // =========================================================
  // S-04 쓰기 — (가) 펜 따라 쓰기 → (나) 철자 입력
  // =========================================================
  const isTouch = matchMedia('(pointer: coarse)').matches;

  function makePad(el, guideText) {
    const bg = document.createElement('canvas');
    const ink = document.createElement('canvas');
    el.append(bg, ink);
    const dpr = window.devicePixelRatio || 1;
    const w = el.clientWidth; const h = el.clientHeight;
    [bg, ink].forEach((c) => { c.width = w * dpr; c.height = h * dpr; c.getContext('2d').scale(dpr, dpr); });
    // 영어 공책 4선 — 색은 테마(라이트/다크)에서 가져온다
    const style = getComputedStyle(document.body);
    const css = (name) => style.getPropertyValue(name).trim();
    const g = bg.getContext('2d');
    const top = h * 0.18; const bottom = h * 0.86; const gap = (bottom - top) / 3;
    [[top, 1, []], [top + gap, 0.7, [6, 6]], [top + gap * 2, 1, []], [bottom, 1, []]].forEach(([y, alpha, dash], k) => {
      g.strokeStyle = k === 2 ? '#e9a0a0' : css('--pad-line');
      g.globalAlpha = alpha; g.lineWidth = 1.2; g.setLineDash(dash); g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke();
    });
    g.globalAlpha = 1;
    if (guideText) {
      g.setLineDash([]);
      g.font = `500 ${gap * 2.35}px ${css('--font-en')}`;
      g.fillStyle = css('--muted');
      g.globalAlpha = 0.35;
      g.textBaseline = 'alphabetic';
      g.fillText(guideText, 24, top + gap * 2, w - 48);
      g.globalAlpha = 1;
    }
    const ctx = ink.getContext('2d');
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = css('--ink');
    let drawing = false; let last = null; let strokes = 0;
    const pt = (e) => { const r = ink.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, p: e.pressure || 0.5 }; };
    ink.addEventListener('pointerdown', (e) => { drawing = true; last = pt(e); ink.setPointerCapture(e.pointerId); strokes++; e.preventDefault(); });
    ink.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = pt(e);
      ctx.lineWidth = e.pointerType === 'pen' ? 2 + p.p * 4 : 4;
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      last = p; e.preventDefault();
    });
    const end = () => { drawing = false; };
    ink.addEventListener('pointerup', end); ink.addEventListener('pointercancel', end);
    return { clear: () => ctx.clearRect(0, 0, w, h), get used() { return strokes > 0; } };
  }

  function renderWrite(lv, day) {
    const words = lv.days[day];
    let i = 0;
    let phase = isTouch ? 'trace' : 'spell';
    let hints = 0;
    let misses = 0;       // 이 단어에서 틀린 횟수
    let revealed = false; // 정답 보기 상태
    const drawTrace = () => {
      const w = words[i];
      app.innerHTML = `
        ${studyBar(lv, day, 'write', i, words.length)}
        <div class="stage">
          <article class="card">
            <div class="write-head"><span class="meaning">${esc(w.meaning)}</span><span class="pos">${esc(w.pos)}</span>${audioBtns(w.word)}</div>
            <div class="pad-label">✏️ 따라 쓰기 <span>흐린 글씨 위에 펜이나 손가락으로 써요</span></div>
            <div class="pad" id="padA"></div>
            <div class="pad-label">✍️ 혼자 쓰기 <span>안 보고 한 번 더 써 봐요</span></div>
            <div class="pad" id="padB"></div>
            <div class="write-actions">
              <button class="btn" id="clear">🧽 지우기</button>
              <span>
                <button class="btn ghost" id="skip">건너뛰기</button>
                <button class="btn primary" id="doneTrace">다 썼어요 ▶</button>
              </span>
            </div>
          </article>
        </div>`;
      bindStudyBar(lv, day); bindAudio();
      const a = makePad($('#padA'), w.word); const b = makePad($('#padB'), '');
      $('#clear').onclick = () => { a.clear(); b.clear(); };
      $('#skip').onclick = $('#doneTrace').onclick = () => { phase = 'spell'; draw(); };
      tts.say(w.word);
    };
    const drawSpell = () => {
      const w = words[i];
      // 정답 보기: 모든 칸 공개 / 힌트 2: 글자 수 + 첫 글자 / 힌트 1: 첫 글자
      const boxes = revealed ? `<div class="spell-boxes">${[...w.word].map((c) => `<span class="given">${esc(c)}</span>`).join('')}</div>`
        : hints >= 2 ? `<div class="spell-boxes">${[...w.word].map((c, k) => (k === 0 || !/[a-z]/i.test(c)) ? `<span class="given ${c === ' ' ? 'gap' : ''}">${esc(c)}</span>` : '<span></span>').join('')}</div>`
        : hints === 1 ? `<div class="spell-boxes"><span class="given">${esc(w.word[0])}</span><span>…</span></div>` : '';
      app.innerHTML = `
        ${studyBar(lv, day, 'write', i, words.length)}
        <div class="stage">
          <article class="card">
            ${!isTouch ? '<button class="btn ghost small hide-toggle" id="toTrace">✏️ 따라 쓰기</button>' : ''}
            <div class="write-head"><span class="meaning">${esc(w.meaning)}</span><span class="pos">${esc(w.pos)}</span>${audioBtns(w.word)}</div>
            ${boxes}
            <input class="spell-input" id="spell" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="latin" aria-label="영단어 입력" placeholder="영어로 써 보세요">
            <div class="feedback" id="fb">${revealed ? '👀 위 철자를 보고 똑같이 써 보세요' : ''}</div>
            <div class="blank-ex">${blankOut(w.example, w.word)}</div>
            <div class="hint-row">
              ${revealed ? '' : `<button class="btn soft small" id="hint" ${hints >= 2 ? 'disabled' : ''}>💡 ${hints === 0 ? '첫 글자' : '글자 수'} 보기</button>
              <button class="btn soft small" id="reveal">👀 정답 보기</button>`}
              <button class="btn primary" id="check">확인 ⏎</button>
              ${revealed ? '<button class="btn ghost small" id="skipWord">다음 단어로 ▶</button>' : ''}
            </div>
          </article>
          <div class="nav-row"><span></span><span class="speak-hint">${i + 1}번째 단어 · 모르겠으면 👀 정답 보기를 눌러요</span><span></span></div>
        </div>`;
      bindStudyBar(lv, day); bindAudio();
      const input = $('#spell');
      input.focus();
      if ($('#toTrace')) $('#toTrace').onclick = () => { phase = 'trace'; draw(); };
      if ($('#hint')) $('#hint').onclick = () => { hints++; drawSpell(); };
      if ($('#reveal')) $('#reveal').onclick = () => { revealed = true; drawSpell(); };
      const nextWord = () => {
        if (i < words.length - 1) { i++; hints = 0; misses = 0; revealed = false; phase = isTouch ? 'trace' : 'spell'; draw(); }
        else finish();
      };
      if ($('#skipWord')) $('#skipWord').onclick = nextWord;
      const check = () => {
        const val = input.value.trim().toLowerCase();
        if (!val) return input.focus();
        if (answers(w).includes(val)) {
          input.classList.add('ok'); input.disabled = true;
          $('#fb').innerHTML = '<b style="color:var(--good)">✓ 정답!</b>';
          sfx.ok(); sayAfterSfx(w.word);
          setTimeout(nextWord, 1300);
        } else {
          misses++; sfx.bad();
          const diff = [...w.word].map((c, k) => `<span class="${val[k] === c.toLowerCase() ? '' : 'x'}">${esc(c)}</span>`).join('');
          input.classList.remove('no'); void input.offsetWidth; input.classList.add('no');
          $('#fb').innerHTML = `정답은 <span class="diff">${diff}</span> — 다시 써 볼까요?`;
          // 두 번 틀리면 정답을 계속 보여 주고 '다음 단어로' 버튼을 연다
          setTimeout(() => {
            if (misses >= 2 && !revealed) { revealed = true; drawSpell(); return; }
            input.value = ''; input.classList.remove('no'); input.focus();
          }, 2000);
        }
      };
      $('#check').onclick = check;
      input.onkeydown = (e) => { if (e.key === 'Enter') check(); };
      tts.say(w.word);
    };
    const finish = () => {
      app.innerHTML = `
        ${studyBar(lv, day, 'write', words.length, words.length)}
        <div class="stage"><article class="card" style="text-align:center">
          <div style="font-size:56px">✍️</div>
          <h2 style="font-family:var(--font-display);font-weight:400;margin:6px 0">쓰기 완료!</h2>
          <p style="color:var(--muted)">${words.length}단어 쓰기 연습을 마쳤어요. 이제 외웠는지 확인해 볼까요?</p>
          <button class="btn primary" id="nextStep">③ 암기 확인으로 ▶</button>
        </article></div>`;
      bindStudyBar(lv, day);
      $('#nextStep').onclick = () => go(`#/${lv.code}/${day}/test`);
    };
    const draw = () => (phase === 'trace' ? drawTrace() : drawSpell());
    keyHandler = null;
    draw();
  }

  // =========================================================
  // S-05 암기 확인 — (가) 뒤집기 카드 → (나) 퀴즈
  // =========================================================
  function renderTest(lv, day) {
    const words = lv.days[day];
    const hard = new Set();
    const hardCount = {};
    let queue = words.map((_, k) => k);
    let known = 0;

    // (가) 뒤집기 카드
    const drawFlip = () => {
      if (!queue.length) return startQuiz();
      const w = words[queue[0]];
      app.innerHTML = `
        ${studyBar(lv, day, 'test', known, words.length)}
        <div class="stage">
          <p class="q-title">스스로 점검 — 뜻이 떠오르면 카드를 뒤집어 확인해요</p>
          <div class="flip-wrap">
            <div class="flip" id="flip" role="button" tabindex="0" aria-label="카드 뒤집기">
              <div class="face front">
                <div class="word-big">${esc(w.word)}</div>
                <div class="phon"><span class="pos">${esc(w.pos)}</span></div>
                <div class="audio-row"><button class="icon-btn" data-tts="${esc(w.word)}" aria-label="듣기">🔊</button></div>
                <div class="tap">탭해서 뒤집기 (Space)</div>
              </div>
              <div class="face back">
                <div class="meaning">${esc(w.meaning)}</div>
                <hr>
                <div class="ex-en">${highlight(w.example, w.word)}</div>
                <div class="ex-ko">${esc(w.exampleKo)}</div>
              </div>
            </div>
          </div>
          <div class="judge hidden" id="judge">
            <button class="btn hard" id="hard">◀ 아직 어려워요</button>
            <button class="btn know" id="know">외웠어요 ▶</button>
          </div>
        </div>`;
      bindStudyBar(lv, day); bindAudio();
      const flip = $('#flip');
      const turn = () => { flip.classList.toggle('flipped'); $('#judge').classList.toggle('hidden', !flip.classList.contains('flipped')); };
      flip.onclick = turn;
      const judge = (ok) => {
        if (!flip.classList.contains('flipped')) return;
        const k = queue.shift();
        if (ok) known++;
        else {
          hard.add(k); hardCount[k] = (hardCount[k] || 0) + 1;
          if (hardCount[k] >= 3) { known++; toast('퀴즈에서 한 번 더 확인해 봐요 💪'); }
          else queue.push(k);
        }
        drawFlip();
      };
      $('#hard').onclick = () => judge(false);
      $('#know').onclick = () => judge(true);
      onSwipe(flip, () => judge(false), () => judge(true));
      keyHandler = (e) => {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); turn(); }
        else if (e.key === 'ArrowLeft') judge(false);
        else if (e.key === 'ArrowRight') judge(true);
      };
    };

    // (나) 퀴즈
    let questions = []; let qi = 0; let firstScore = null; let wrong = [];
    function makeQuestions(idxs) {
      const types = shuffle(['en2ko', 'en2ko', 'en2ko', 'en2ko', 'ko2en', 'ko2en', 'ko2en', 'listen', 'listen', 'listen']).slice(0, idxs.length);
      // 어렵다고 한 단어는 뜻→영어, 듣고 쓰기 문제로 먼저 배정
      const order = [...idxs].sort((a, b) => hard.has(b) - hard.has(a));
      const hardTypes = types.filter((t) => t !== 'en2ko'); const easyTypes = types.filter((t) => t === 'en2ko');
      return shuffle(order.map((k) => ({ k, type: (hard.has(k) ? hardTypes.shift() || easyTypes.shift() : easyTypes.shift() || hardTypes.shift()) })));
    }
    function options(w) {
      const pool = lv.words.filter((x) => x.word !== w.word && x.meaning);
      const same = shuffle(pool.filter((x) => x.topic === w.topic));
      const others = shuffle(pool.filter((x) => x.topic !== w.topic));
      return shuffle([w, ...[...same, ...others].slice(0, 3)]);
    }
    const startQuiz = () => { questions = makeQuestions(words.map((_, k) => k)); qi = 0; wrong = []; drawQ(); };
    const drawQ = () => {
      if (qi >= questions.length) return drawResult();
      const q = questions[qi]; const w = words[q.k];
      let body = '';
      if (q.type === 'listen') {
        body = `
          <p class="q-title">잘 듣고 영어로 써 보세요</p>
          <div class="audio-row">${audioBtns(w.word)}</div>
          <input class="spell-input" id="spell" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="들은 단어 입력">
          <div class="feedback" id="fb"></div>
          <div class="hint-row"><button class="btn primary" id="check">확인 ⏎</button></div>`;
      } else {
        const opts = options(w);
        const en2ko = q.type === 'en2ko';
        body = `
          <p class="q-title">${en2ko ? '다음 단어의 뜻은?' : '이 뜻을 가진 영단어는?'}</p>
          <div class="q-word">${en2ko ? `<div class="word-big">${esc(w.word)}</div><div class="audio-row"><button class="icon-btn" data-tts="${esc(w.word)}">🔊</button></div>` : `<div class="meaning" style="font-size:32px">${esc(w.meaning)}</div>`}</div>
          <div class="choices">${opts.map((o, n) => `<button class="choice ${en2ko ? '' : 'en-choice'}" data-ok="${o === w ? 1 : 0}"><span class="n">${n + 1}</span>${esc(en2ko ? o.meaning : o.word)}</button>`).join('')}</div>`;
      }
      app.innerHTML = `
        ${studyBar(lv, day, 'test', qi, questions.length)}
        <div class="stage"><article class="card">${body}</article></div>`;
      bindStudyBar(lv, day); bindAudio();
      const answer = (ok) => {
        if (ok) sfx.ok(); else { sfx.bad(); wrong.push(q.k); }
        setTimeout(() => { qi++; drawQ(); }, ok ? 800 : 1600);
      };
      if (q.type === 'listen') {
        const input = $('#spell'); input.focus();
        setTimeout(() => tts.say(w.word), 300);
        const check = () => {
          const val = input.value.trim().toLowerCase();
          if (!val) return;
          const ok = answers(w).includes(val);
          input.classList.add(ok ? 'ok' : 'no'); input.disabled = true; $('#check').disabled = true;
          $('#fb').innerHTML = ok ? '<b style="color:var(--good)">✓ 정답!</b>' : `정답은 <span class="diff">${esc(w.word)}</span>`;
          answer(ok);
        };
        $('#check').onclick = check;
        input.onkeydown = (e) => { if (e.key === 'Enter') check(); };
        keyHandler = null;
      } else {
        const choose = (btn) => {
          if ($('.choice:disabled')) return;
          const ok = btn.dataset.ok === '1';
          $$('.choice').forEach((c) => { c.disabled = true; if (c.dataset.ok === '1') c.classList.add('right'); });
          if (!ok) btn.classList.add('wrong');
          if (q.type === 'en2ko' || ok) sayAfterSfx(w.word);
          answer(ok);
        };
        $$('.choice').forEach((c) => (c.onclick = () => choose(c)));
        keyHandler = (e) => { const n = +e.key; if (n >= 1 && n <= 4) choose($$('.choice')[n - 1]); };
      }
    };
    const drawResult = () => {
      if (firstScore === null) firstScore = words.length - wrong.length;
      const perfect = wrong.length === 0;
      if (perfect) sfx.combo();
      app.innerHTML = `
        ${studyBar(lv, day, 'test', questions.length, questions.length)}
        <div class="stage"><article class="card">
          <div class="result-score">${questions.length - wrong.length} / ${questions.length}</div>
          <p style="text-align:center;margin:4px 0 0">${perfect ? '모두 맞혔어요! 🎉' : '잘했어요! 틀린 단어만 다시 풀어 봐요'}</p>
          ${firstScore !== questions.length - wrong.length || questions.length !== words.length ? `<p style="text-align:center;color:var(--muted);font-size:15px">진도표에 적을 점수(첫 시도): <b>${firstScore} / ${words.length}</b></p>` : ''}
          ${wrong.length ? `<ul class="wrong-list">${wrong.map((k) => `<li><span style="color:var(--bad)">✗</span><span class="en">${esc(words[k].word)}</span><span>${esc(words[k].meaning)}</span><button class="icon-btn" data-tts="${esc(words[k].word)}" style="margin-left:auto">🔊</button></li>`).join('')}</ul>` : ''}
          <div class="done-actions">
            ${wrong.length ? '<button class="btn" id="retry">🔁 틀린 단어만 다시</button>' : ''}
            <button class="btn primary" id="finish">🧩 철자 블록으로 마무리 ▶</button>
          </div>
        </article></div>`;
      bindStudyBar(lv, day); bindAudio();
      if ($('#retry')) $('#retry').onclick = () => { questions = makeQuestions(wrong); qi = 0; wrong = []; drawQ(); };
      $('#finish').onclick = () => {
        sessionStorage.setItem(`score-${lv.code}-${day}`, firstScore);
        // 학습 마지막: 오늘 단어로 철자 블록을 바로 이어서 하고, 끝나면 Day 완료 화면으로 (2026-11-30)
        if (window.TWGames) { window.TWGames.useDay(lv.code, day); sessionStorage.setItem('blocksAfter', JSON.stringify({ href: `#/${lv.code}/${day}/done`, day })); go('#/game/blocks'); }
        else go(`#/${lv.code}/${day}/done`);
      };
      keyHandler = null;
    };
    drawFlip();
  }

  // =========================================================
  // S-06 학습 완료
  // =========================================================
  function renderDone(lv, day) {
    const words = lv.days[day];
    const score = sessionStorage.getItem(`score-${lv.code}-${day}`);
    const hasNext = day < lv.totalDays && isReady(lv, day + 1);
    sfx.combo();   // 하루 학습 완료 축하
    app.innerHTML = `
      <div class="stage"><article class="card">
        <div class="done-head">
          <div class="party">🎉</div>
          <h2>Day ${day} 완료!</h2>
          ${score !== null ? `<p style="margin:0;color:var(--muted)">암기 확인 점수 <b style="color:var(--accent-deep)">${score} / ${words.length}</b> (첫 시도)</p>` : ''}
        </div>
        <div class="today-words">${words.map((w) => `<div><span class="en">${esc(w.word)}</span><span>${esc(w.meaning)}</span></div>`).join('')}</div>
        <div class="check-note">✏️ 진도표에 체크하세요 — Day ${day} &nbsp;읽기 ☑ 쓰기 ☑ 암기 ☑ ${score !== null ? `&nbsp;점수 ${score}` : ''}</div>
        <div class="done-actions">
          <button class="btn" onclick="location.hash='#/${lv.code}/${day}/print'">🖨 오늘 단어장 출력</button>
          <button class="btn" onclick="location.hash='#/${lv.code}'">일차 목록</button>
          <button class="btn soft" id="toGame">🎮 오늘 단어로 게임</button>
          ${hasNext ? `<button class="btn primary" onclick="location.hash='#/${lv.code}/${day + 1}/read'">Day ${day + 1} 시작 ▶</button>`
            : day >= lv.totalDays ? `<span class="badge" style="font-size:16px;padding:10px 16px">🎓 ${lv.name} 과정을 모두 마쳤어요!</span>` : ''}
        </div>
      </article></div>`;
    $('#toGame').onclick = () => { if (window.TWGames) window.TWGames.useDay(lv.code, day); go('#/game'); };
    keyHandler = null;
  }

  // =========================================================
  // P-01 진도표
  // =========================================================
  function renderProgressPrint(lv) {
    let from = 1; let to = lv.totalDays; let name = '';
    const draw = () => {
      const days = []; for (let d = from; d <= to; d++) days.push(d);
      const pages = []; for (let p = 0; p < days.length; p += DAYS_PER_PAGE) pages.push(days.slice(p, p + DAYS_PER_PAGE));
      $('#sheets').innerHTML = pages.map((pg, pi) => `
        <section class="sheet">
          <div class="sheet-head">
            <h3>${lv.emoji} ${lv.name} ${'emh'.includes(lv.code) ? '필수 ' : ''}영단어 ${lv.totalWords.toLocaleString()} — 진도표</h3>
            <div class="fields">이름: <b>${esc(name) || '__________'}</b> &nbsp; 시작일: ____년 __월 __일</div>
          </div>
          <table class="prog">
            <thead><tr><th style="width:11%">Day</th><th>주제</th><th style="width:12%">학습일</th><th style="width:8%">읽기</th><th style="width:8%">쓰기</th><th style="width:8%">암기</th><th style="width:10%">점수</th><th style="width:11%">확인</th></tr></thead>
            <tbody>${pg.map((d) => `<tr><td><b>${d}</b></td><td class="topic">${esc(topicsOf(lv.days[d] || []).join(' · '))}</td><td>&nbsp;&nbsp;/</td><td><span class="box"></span></td><td><span class="box"></span></td><td><span class="box"></span></td><td style="text-align:right">/10</td><td></td></tr>`).join('')}</tbody>
          </table>
          <div class="foot">쌍둥이의 하루 영단어 · ${pi + 1} / ${pages.length}쪽</div>
        </section>`).join('');
    };
    app.innerHTML = `
      <div class="topbar no-print">
        <button class="close-x" onclick="history.back()" aria-label="뒤로">◀</button>
        <h2>🖨 ${lv.name} 진도표 출력</h2>
      </div>
      <div class="print-ui no-print">
        <label>이름 <input type="text" id="name" placeholder="비워 두면 손으로"></label>
        <label>Day <input type="number" id="from" min="1" max="${lv.totalDays}" value="1"></label>
        <label>~ <input type="number" id="to" min="1" max="${lv.totalDays}" value="${lv.totalDays}"></label>
        <span style="color:var(--muted);font-size:15px">한 장에 ${DAYS_PER_PAGE}일</span>
        <button class="btn primary small" style="margin-left:auto" onclick="window.print()">인쇄하기</button>
      </div>
      <div id="sheets"></div>`;
    const clamp = (v) => Math.min(lv.totalDays, Math.max(1, +v || 1));
    $('#name').oninput = (e) => { name = e.target.value; draw(); };
    $('#from').onchange = (e) => { from = clamp(e.target.value); if (from > to) to = from; draw(); };
    $('#to').onchange = (e) => { to = clamp(e.target.value); if (to < from) from = to; draw(); };
    keyHandler = null;
    draw();
  }

  // =========================================================
  // P-02 일차 단어장
  // =========================================================
  function renderDayPrint(lv, day) {
    const words = lv.days[day];
    let mode = 'all';
    const draw = () => {
      $('#sheets').innerHTML = `
        <section class="sheet ${words.length > 10 ? 'dense' : ''}">
          <div class="sheet-head">
            <h3>${lv.emoji} ${lv.name} Day ${day} · ${esc(topicsOf(words).join(' · '))}</h3>
            <div class="fields">이름: ________ &nbsp; 날짜: ____ / ____</div>
          </div>
          <table class="daysheet">
            <thead><tr><th>#</th><th>단어</th><th>뜻</th><th>예문</th></tr></thead>
            <tbody>${words.map((w, n) => `
              <tr>
                <td class="n">${n + 1}</td>
                <td class="w">${mode === 'hideWord' ? '<span class="blank">.</span>' : esc(w.word)}</td>
                <td class="m">${mode === 'hideMeaning' ? '<span class="blank">.</span>' : `${esc(w.meaning)}<div class="ko">${esc(w.pos)}</div>`}</td>
                <td><div class="en">${mode === 'hideWord' ? blankOut(w.example, w.word) : highlight(w.example, w.word)}</div><div class="ko">${esc(w.exampleKo)}</div></td>
              </tr>`).join('')}</tbody>
          </table>
          <div class="trace-lines one">${words.map((w) => `<div class="trace-row"><span class="lbl">${mode === 'hideWord' ? '' : esc(w.word)}</span><span class="lines"></span></div>`).join('')}</div>
          <div class="foot">쌍둥이의 하루 영단어</div>
        </section>`;
      fitDaySheet();
    };
    // 2026-12-18 사용자: "쓰는 부분을 한 줄씩 해서 좀 많이 쓰도록, 한 장을 넘지 않게" — 단어마다 가로 한 줄 전체 4선.
    // 줄 높이는 남는 자리를 채우도록 크게 잡고(최대 14mm), A4 한 장(297mm)을 넘으면 0.5mm 씩 줄임(최소 7mm)
    function fitDaySheet() {
      const sh = $('#sheets .sheet'); if (!sh) return;
      const mm = sh.offsetWidth / 210; const limit = 297 * mm - 3 * mm;   // 인쇄할 때 넓이 210mm 기준, 3mm 여유
      // 표가 길어 쓰기 줄이 8.5mm 보다 작아지면 표 글씨를 한 단계씩 줄임(tight → tight2), 마지막 단계에서만 6.5mm 까지 내려감
      const steps = ['', 'tight', 'tight2'];
      sh.classList.remove('tight', 'tight2');
      for (let k = 0; k < steps.length; k++) {
        if (steps[k]) sh.classList.add(steps[k]);
        const min = k === steps.length - 1 ? 6.5 : 8.5;
        let h = 14; sh.style.setProperty('--tr', h + 'mm');
        while (sh.scrollHeight > limit && h > min) { h -= 0.5; sh.style.setProperty('--tr', h + 'mm'); }
        if (sh.scrollHeight <= limit) break;
        if (steps[k]) sh.classList.remove(steps[k]);
      }
    }
    app.innerHTML = `
      <div class="topbar no-print">
        <button class="close-x" onclick="history.back()" aria-label="뒤로">◀</button>
        <h2>🖨 Day ${day} 단어장 출력</h2>
      </div>
      <div class="print-ui no-print">
        <label><input type="radio" name="mode" value="all" checked> 기본</label>
        <label><input type="radio" name="mode" value="hideMeaning"> 뜻 가리기</label>
        <label><input type="radio" name="mode" value="hideWord"> 단어 가리기</label>
        <button class="btn primary small" style="margin-left:auto" onclick="window.print()">인쇄하기</button>
      </div>
      <div id="sheets"></div>`;
    $$('input[name=mode]').forEach((r) => (r.onchange = () => { mode = r.value; draw(); }));
    keyHandler = null;
    draw();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitDaySheet);   // 글꼴이 늦게 오면 다시 맞춤
    window.onbeforeprint = fitDaySheet;
  }

  // =========================================================
  // S-08 📅 주간 복습 (요구사항 27장, 2026-12-05): 시작·끝 Day 를 골라 그 기간 단어를 요약·철자 블록·출력
  // =========================================================
  const WEEK_KEY = 'twins-week';
  const clampDay = (lv, v) => Math.min(lv.totalDays, Math.max(1, Math.round(+v) || 1));
  function weekRange(lv) {
    let r = null;
    try { r = (JSON.parse(localStorage.getItem(WEEK_KEY)) || {})[lv.code]; } catch (e) { r = null; }
    if (r && r.from && r.to) { const a = clampDay(lv, r.from); const b = clampDay(lv, r.to); return { from: Math.min(a, b), to: Math.max(a, b) }; }
    const last = clampDay(lv, store.get()[lv.code] || 1);   // 처음: 마지막으로 본 Day 까지 6일 (2026-12-12 사용자: 7일 → 6일)
    const from = Math.max(1, last - 5); return { from, to: clampDay(lv, from + 5) };
  }
  function saveWeek(lv, r) { try { const all = JSON.parse(localStorage.getItem(WEEK_KEY)) || {}; all[lv.code] = r; localStorage.setItem(WEEK_KEY, JSON.stringify(all)); } catch (e) { /* 저장 불가 환경 */ } }
  function weekDays(lv, r) { const ds = []; for (let d = r.from; d <= r.to; d++) if (isReady(lv, d)) ds.push(d); return ds; }
  const weekLabel = (r) => (r.from === r.to ? `Day ${r.from}` : `Day ${r.from}–${r.to}`);

  function renderWeek(lv) {
    const r = weekRange(lv);
    let count = 20;
    app.innerHTML = `
      <div class="topbar">
        <button class="close-x" onclick="location.hash='#/${lv.code}'" aria-label="뒤로">◀</button>
        <h2>📅 주간 복습 <span class="badge">${lv.emoji} ${esc(lv.name)}</span></h2>
      </div>
      <section class="card wk-pick">
        <div class="wk-range">
          <label class="wk-in"><span>시작</span><b>Day</b><input type="number" id="wkFrom" min="1" max="${lv.totalDays}" inputmode="numeric"></label>
          <span class="wk-tilde">~</span>
          <label class="wk-in"><span>끝</span><b>Day</b><input type="number" id="wkTo" min="1" max="${lv.totalDays}" inputmode="numeric"></label>
        </div>
        <div class="wk-quick"><span>기간</span>${[6].map((n) => `<button class="chip" data-len="${n}">${n}일</button>`).join('')}</div>
        <p class="wk-sum" id="wkSum"></p>
        <div class="wk-topics" id="wkTopics"></div>
      </section>
      <section class="card wk-act">
        <div class="wk-act-row">
          <span class="wk-act-lab">🧩 철자 쓰기</span>
          <span class="seg" id="wkCount">${[10, 20, 0].map((n) => `<button class="btn small" data-n="${n}">${n ? `${n}개` : '전부'}</button>`).join('')}</span>
        </div>
        <div class="wk-act-btns">
          <button class="btn primary" id="wkBlocks">🧩 철자 블록 시작</button>
          <button class="btn soft" id="wkPrint">🖨 단어장 출력 (뜻·철자 쓰기)</button>
        </div>
      </section>
      <div id="wkList"></div>`;
    const fromIn = $('#wkFrom'); const toIn = $('#wkTo');
    let words = [];
    const draw = () => {
      fromIn.value = r.from; toIn.value = r.to; saveWeek(lv, r);
      const days = weekDays(lv, r);
      words = [].concat(...days.map((d) => lv.days[d]));
      const nDays = r.to - r.from + 1;
      $('#wkSum').innerHTML = days.length
        ? `<b>${weekLabel(r)}</b> · ${nDays}일 · 단어 <b>${words.length}</b>개${days.length < nDays ? ` <small>(준비 중인 ${nDays - days.length}일은 빼요)</small>` : ''}`
        : '이 기간에는 아직 준비된 단어가 없어요';
      $('#wkTopics').innerHTML = topicsOf(words).map((t) => `<span class="wk-topic">${esc(t)}</span>`).join('');
      $$('[data-len]').forEach((b) => b.classList.toggle('on', +b.dataset.len === nDays));
      const eff = count && count < words.length ? count : 0;   // 단어가 적으면 '전부'와 같음
      $$('#wkCount [data-n]').forEach((b) => { const n = +b.dataset.n; b.classList.toggle('primary', n === eff); b.disabled = n > 0 && n >= words.length; });
      $('#wkBlocks').disabled = !words.length; $('#wkPrint').disabled = !words.length;
      $('#wkList').innerHTML = days.map((d) => `
        <section class="card wk-day">
          <h3><span class="wk-dn">Day ${d}</span> <small>${esc(topicsOf(lv.days[d]).join(' · '))}</small><button class="btn ghost small wk-go" data-day="${d}">다시 보기 ▶</button></h3>
          <ul class="wk-words">${lv.days[d].map((w) => `
            <li><span class="en">${esc(w.word)}</span><span class="m">${esc(w.meaning)}</span><button class="icon-btn" data-tts="${esc(w.word)}" aria-label="${esc(w.word)} 듣기">🔊</button></li>`).join('')}
          </ul>
        </section>`).join('');
      bindAudio($('#wkList'));
      $$('.wk-go').forEach((b) => (b.onclick = () => go(`#/${lv.code}/${b.dataset.day}/read`)));
    };
    fromIn.onchange = () => { r.from = clampDay(lv, fromIn.value); if (r.from > r.to) r.to = r.from; draw(); };
    toIn.onchange = () => { r.to = clampDay(lv, toIn.value); if (r.to < r.from) r.from = r.to; draw(); };
    $$('[data-len]').forEach((b) => (b.onclick = () => { r.to = clampDay(lv, r.from + +b.dataset.len - 1); if (r.to - r.from + 1 < +b.dataset.len) r.from = Math.max(1, r.to - +b.dataset.len + 1); draw(); }));
    $$('#wkCount [data-n]').forEach((b) => (b.onclick = () => { count = +b.dataset.n; draw(); }));
    $('#wkBlocks').onclick = () => {
      if (!words.length || !window.TWGames) return;
      window.TWGames.useRange(lv.code, r.from, r.to);
      sessionStorage.setItem('blocksAfter', JSON.stringify({ href: `#/${lv.code}/week`, label: weekLabel(r), count: count && count < words.length ? count : 0 }));
      go('#/game/blocks');
    };
    $('#wkPrint').onclick = () => go(`#/${lv.code}/week/print`);
    keyHandler = null;
    draw();
  }

  // P-03 주간 단어장 (요구사항 27장 W5): 첫째 장 뜻 쓰기 + 둘째 장 철자 쓰기 (2026-12-12)
  function renderWeekPrint(lv) {
    const r = weekRange(lv); const days = weekDays(lv, r);
    const words = [].concat(...days.map((d) => lv.days[d]));
    if (!words.length) { toast('이 기간에는 아직 준비된 단어가 없어요'); return go(`#/${lv.code}/week`); }
    // 2026-12-05 사용자: 여백이 너무 많음 → 단어장은 한 줄에 3개(Day 칸 없음)
    // 2026-12-12 사용자: 뜻 쓰는 줄 간격 늘림(34 → 28줄), 철자 쓰기는 4선 칸으로 한 줄에 2개·30줄
    const L_COLS = 3; const L_ROWS = 28; const S_COLS = 2; const S_ROWS = 30;
    let name = ''; let list = words; let spell = shuffle(words);   // 철자 쓰기 쪽은 첫째 장을 보고 베끼지 못하게 따로 섞음
    const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
    // 한 쪽 안에서 위→아래, 다음 칸으로 (세로 순서)
    const grid = (pg, cols, base, cell, empty) => {
      const rows = Math.ceil(pg.length / cols); const out = [];
      for (let y = 0; y < rows; y++) {
        let tr = '';
        for (let x = 0; x < cols; x++) { const k = x * rows + y; tr += k < pg.length ? cell(pg[k], base + k + 1, x) : empty(x); }
        out.push(`<tr>${tr}</tr>`);
      }
      return out.join('');
    };
    const sep = (x) => (x ? ' sep' : '');
    const draw = () => {
      const head = (title, extra) => `<div class="sheet-head"><h3>${lv.emoji} ${esc(lv.name)} ${weekLabel(r)} · ${title}</h3><div class="fields">이름: <b>${esc(name) || '________'}</b> &nbsp; ${extra || '날짜: ____ / ____'}</div></div>`;
      const pages = [];
      chunk(list, L_COLS * L_ROWS).forEach((pg, pi) => pages.push(`
        <section class="sheet">
          ${head('단어장 · 뜻 쓰기')}
          <table class="wk-grid wk-list"><thead><tr>${'<th class="n">#</th><th>단어</th><th>뜻 쓰기</th>'.repeat(L_COLS).replace(/<th class="n">/g, (m, i) => (i ? '<th class="n sep">' : m))}</tr></thead>
          <tbody>${grid(pg, L_COLS, pi * L_COLS * L_ROWS, (w, n, x) => `<td class="n${sep(x)}">${n}</td><td class="w">${esc(w.word)}</td><td class="m"></td>`, (x) => `<td class="n${sep(x)}"></td><td></td><td></td>`)}</tbody></table>
        </section>`));
      // 2026-12-12 사용자: 첫째 장 뜻 쓰기, 둘째 장 철자 쓰기(뜻을 보고 영어 단어 쓰기, 순서 따로 섞음). 정답 쪽은 없앰
      chunk(spell, S_COLS * S_ROWS).forEach((pg, pi) => pages.push(`
        <section class="sheet">
          ${head('단어장 · 철자 쓰기')}
          <table class="wk-grid wk-list wk-spell"><thead><tr>${'<th class="n">#</th><th>뜻</th><th>영어 쓰기</th>'.repeat(S_COLS).replace(/<th class="n">/g, (m, i) => (i ? '<th class="n sep">' : m))}</tr></thead>
          <tbody>${grid(pg, S_COLS, pi * S_COLS * S_ROWS, (w, n, x) => `<td class="n${sep(x)}">${n}</td><td class="mm">${esc(w.meaning)}</td><td class="sp"><div class="l4"></div></td>`, (x) => `<td class="n${sep(x)}"></td><td></td><td></td>`)}</tbody></table>
        </section>`));
      $('#sheets').innerHTML = pages.map((p, i) => p.replace('</section>', `<div class="foot">쌍둥이의 하루 영단어 · 주간 복습 · ${i + 1} / ${pages.length}쪽</div></section>`)).join('');
    };
    app.innerHTML = `
      <div class="topbar no-print">
        <button class="close-x" onclick="location.hash='#/${lv.code}/week'" aria-label="뒤로">◀</button>
        <h2>🖨 ${weekLabel(r)} 단어장</h2>
      </div>
      <div class="print-ui no-print">
        <label>이름 <input type="text" id="name" placeholder="비워 두면 손으로"></label>
        <span style="color:var(--muted);font-size:15px">단어 ${words.length}개</span>
        <button class="btn small" id="wkShuffle">🔀 순서 섞기</button>
        <button class="btn small" id="wkOrder">↺ 원래 순서</button>
        <button class="btn primary small" style="margin-left:auto" onclick="window.print()">인쇄하기</button>
      </div>
      <div id="sheets"></div>`;
    $('#name').oninput = (e) => { name = e.target.value; draw(); };
    $('#wkShuffle').onclick = () => { list = shuffle(words); spell = shuffle(words); draw(); };
    $('#wkOrder').onclick = () => { list = words; draw(); };
    keyHandler = null;
    draw();
  }

  // ---------- 게임(games.js)에 넘겨주는 공용 도구 ----------
  window.TW = {
    app, data, esc, shuffle, toast, go, answers, tts, stt, sfx, sayAfterSfx, voiceBtn, store, topicsOf, bindAudio,
    setKey: (fn) => { keyHandler = fn; },
  };

  // ---------- 라우터 ----------
  function route() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (activeRec) activeRec.abort();
    clearVoices();
    if (window.TWGames) window.TWGames.stop();
    keyHandler = null;
    const [code, a, b] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (code === 'game' && window.TWGames) { window.scrollTo(0, 0); return window.TWGames.render(a); }
    const lv = data[code];
    document.body.dataset.level = lv ? lv.key : 'home';
    document.title = lv ? `${lv.name} · 쌍둥이의 하루 영단어` : '쌍둥이의 하루 영단어';
    window.scrollTo(0, 0);
    if (!lv) return renderHome();
    if (!a) return renderDays(lv);
    if (a === 'print') return renderProgressPrint(lv);
    if (a === 'week') return b === 'print' ? renderWeekPrint(lv) : renderWeek(lv);   // 요구사항 27장
    const day = +a;
    if (!isReady(lv, day)) { toast('아직 준비 중인 일차예요'); return go(`#/${code}`); }
    const views = { read: renderRead, write: renderWrite, test: renderTest, done: renderDone, print: renderDayPrint };
    (views[b] || renderRead)(lv, day);
  }
  window.addEventListener('hashchange', route);
  route();
})();
