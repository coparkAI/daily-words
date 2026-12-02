/* 쌍둥이의 하루 영단어 — G-14 단어 타일 판 (요구사항 23장, 2026-12-02)
   글자 타일을 9×9 판에 십자말처럼 놓아 영어 단어를 만드는 보드게임(같은 장르, 이름·판 배치·타일·점수표는 모두 자작).
   인정 단어 = 사이트에 있는 단어 전부(초등~EBS). 단어를 만들면 뜻·발음, 💡 힌트, 판 끝 단어 복습.
   모드: 형 vs 동생(태블릿 하나) · 컴퓨터와 대결 · 혼자 점수 도전. games.js 가 공용 도구를 api 로 넘겨준다. */
(() => {
  'use strict';
  let A = null;
  const N = 9; const MID = 4; const RACK = 7;
  // 글자 수(주머니)와 점수 — 자작 표
  const BAG = { a: 9, b: 2, c: 3, d: 3, e: 10, f: 2, g: 2, h: 3, i: 7, j: 1, k: 1, l: 4, m: 2, n: 5, o: 7, p: 2, q: 1, r: 5, s: 4, t: 5, u: 3, v: 1, w: 2, x: 1, y: 2, z: 1 };
  const PTS = { a: 1, e: 1, i: 1, o: 1, u: 2, l: 1, n: 1, r: 1, s: 1, t: 1, d: 2, g: 2, b: 3, c: 3, m: 3, p: 3, f: 4, h: 4, v: 4, w: 4, y: 4, k: 5, j: 8, x: 8, q: 9, z: 9 };
  // 보너스 칸(자작 배치): W = 단어 2배(⭐), L = 글자 2배(💗)
  const BONUS = {};
  [[1, 1], [1, 7], [7, 1], [7, 7]].forEach(([r, c]) => { BONUS[`${r},${c}`] = 'W'; });
  [[0, 4], [4, 0], [4, 8], [8, 4], [2, 3], [2, 5], [3, 2], [3, 6], [5, 2], [5, 6], [6, 3], [6, 5]].forEach(([r, c]) => { BONUS[`${r},${c}`] = 'L'; });
  const ALL7 = 15; const HINT_COST = 5; const SOLO_TURNS = 12;

  // ---------- 사전 ----------
  let DICT = null; let MEAN = null; let BASE = null;
  // 2026-12-02 사용자: 복수형·동사 변화도 인정 — 품사를 보고 규칙대로 만든다(명사 → -s/-es, 동사 → -s/-es·-ed·-ing). 불규칙(went 등)은 없음
  const VOW = 'aeiou';
  // 불규칙(규칙대로 -ed / -s 를 붙이면 틀린 말이 되는 것) — 변화형을 만들지 않음
  const IRR_VERB = new Set('be have do go say make take see come know get give find think tell become leave feel put bring begin keep hold write stand hear let mean set meet run pay sit speak lie lead read grow lose fall send build understand draw break spend cut rise drive buy wear choose eat drink sing swim fly ride sleep teach catch fight throw win sell hit hurt shut forget hide bite blow shake steal wake freeze dig feed hang shoot sink spin stick sweep swing tear bend deal lend quit ring seek shine slide spread strike beat bear bet cost creep flee forgive grind mistake overcome shrink sting swear withdraw arise awake forbid forecast upset undo'.split(' '));
  const IRR_NOUN = new Set('child man woman foot tooth mouse goose person sheep deer ox fish police people news'.split(' '));
  const cvc = (w) => w.length <= 4 && /[^aeiou][aeiou][bdgklmnprt]$/.test(w);   // stop → stopped, run → running
  function plural(w) { if (/(s|x|z|ch|sh)$/.test(w)) return w + 'es'; if (/[^aeiou]y$/.test(w)) return w.slice(0, -1) + 'ies'; return w + 's'; }
  function past(w) { if (/e$/.test(w)) return w + 'd'; if (/[^aeiou]y$/.test(w)) return w.slice(0, -1) + 'ied'; if (cvc(w)) return w + w[w.length - 1] + 'ed'; return w + 'ed'; }
  function ing(w) { if (/ie$/.test(w)) return w.slice(0, -2) + 'ying'; if (/[^eoy]e$/.test(w) && w.length > 2) return w.slice(0, -1) + 'ing'; if (cvc(w)) return w + w[w.length - 1] + 'ing'; return w + 'ing'; }
  function forms(w, pos) {
    const p = String(pos || ''); const out = [];
    const noun = p.indexOf('명사') >= 0 && p.replace('대명사', '').indexOf('명사') >= 0;
    const verb = p.replace(/조동사/g, '').indexOf('동사') >= 0;
    if ((noun && !IRR_NOUN.has(w)) || verb) { out.push(plural(w)); if (/[^aeiou]o$/.test(w)) out.push(w + 'es'); }   // go→goes, potato→potatoes (photo→photos 도 둘 다 인정)
    if (verb) { if (!IRR_VERB.has(w)) out.push(past(w)); out.push(ing(w)); }
    return out.filter((x) => /^[a-z]{2,9}$/.test(x) && VOW.split('').some((v) => x.indexOf(v) >= 0 || x.indexOf('y') >= 0));
  }
  function buildDict() {
    if (DICT) return; DICT = new Set(); MEAN = {}; BASE = {};
    const data = A.T().data; const cur = A.S.level;
    // 지금 고른 학교급의 뜻을 먼저 (같은 단어가 여러 급에 있으면)
    [cur, ...Object.keys(data).filter((k) => k !== cur)].forEach((k) => { const lv = data[k]; if (!lv || !lv.words) return; lv.words.forEach((w) => { const x = String(w.word || '').toLowerCase(); if (!/^[a-z]{2,9}$/.test(x) || !w.meaning) return; DICT.add(x); if (!MEAN[x]) { MEAN[x] = w; BASE[x] = x; } }); });
    // 변화형 (기본형이 이미 사전에 있으면 기본형 우선)
    [cur, ...Object.keys(data).filter((k) => k !== cur)].forEach((k) => { const lv = data[k]; if (!lv || !lv.words) return; lv.words.forEach((w) => { const x = String(w.word || '').toLowerCase(); if (!/^[a-z]{2,9}$/.test(x) || !w.meaning) return; forms(x, w.pos).forEach((fm) => { if (!DICT.has(fm)) { DICT.add(fm); MEAN[fm] = w; BASE[fm] = x; } }); }); });
  }
  const baseNote = (t) => (BASE && BASE[t] && BASE[t] !== t ? ` <small class="wt-base">(${BASE[t]})</small>` : '');

  // ---------- 규칙 (순수 함수: 판·놓은 칸 → 만들어진 단어와 점수) ----------
  const inB = (r, c) => r >= 0 && r < N && c >= 0 && c < N;
  function evaluate(board, pl, first) {
    if (!pl.length) return { ok: false, err: '글자를 판에 놓아 보세요' };
    const at = (r, c) => { if (!inB(r, c)) return null; const p = pl.find((q) => q.r === r && q.c === c); return p ? { ch: p.ch, pts: p.pts, nw: true } : board[r][c] ? { ch: board[r][c].ch, pts: board[r][c].pts, nw: false } : null; };
    const rows = new Set(pl.map((p) => p.r)); const cols = new Set(pl.map((p) => p.c));
    if (rows.size > 1 && cols.size > 1) return { ok: false, err: '한 줄(가로 또는 세로)에만 놓아요' };
    let dir = rows.size === 1 && pl.length > 1 ? 'H' : cols.size === 1 && pl.length > 1 ? 'V' : null;
    if (!dir) { const p = pl[0]; dir = (at(p.r, p.c - 1) || at(p.r, p.c + 1)) ? 'H' : 'V'; }
    const dr = dir === 'V' ? 1 : 0; const dc = dir === 'H' ? 1 : 0;
    // 빈칸 없이 이어졌는지
    const sorted = pl.slice().sort((a, b) => (a.r - b.r) || (a.c - b.c));
    const s0 = sorted[0]; const s1 = sorted[sorted.length - 1];
    for (let r = s0.r, c = s0.c; r <= s1.r && c <= s1.c; r += dr, c += dc) if (!at(r, c)) return { ok: false, err: '글자 사이에 빈칸이 있어요' };
    const wordAt = (r, c, rr, cc) => {   // (r,c) 를 지나는 rr,cc 방향 단어
      while (at(r - rr, c - cc)) { r -= rr; c -= cc; }
      const cells = []; while (inB(r, c) && at(r, c)) { cells.push({ r, c, ...at(r, c) }); r += rr; c += cc; }
      return cells;
    };
    const words = [];
    const main = wordAt(s0.r, s0.c, dr, dc); if (main.length >= 2) words.push(main);
    pl.forEach((p) => { const cw = wordAt(p.r, p.c, dc, dr); if (cw.length >= 2) words.push(cw); });
    if (!words.length) return { ok: false, err: '두 글자 이상 단어를 만들어요' };
    if (first) { if (!pl.some((p) => p.r === MID && p.c === MID)) return { ok: false, err: '첫 단어는 가운데 ★ 칸을 지나야 해요' }; }
    else {
      const touches = words.some((w) => w.some((x) => !x.nw));
      if (!touches) return { ok: false, err: '이미 놓인 글자에 이어 붙여요' };
    }
    let total = 0; const out = [];
    for (const w of words) {
      const text = w.map((x) => x.ch).join('');
      if (!DICT.has(text)) return { ok: false, err: `사전에 없는 단어예요: ${text.toUpperCase()}`, bad: text };
      let sc = 0; let mul = 1;
      w.forEach((x) => { const b = x.nw ? BONUS[`${x.r},${x.c}`] : null; sc += x.pts * (b === 'L' ? 2 : 1); if (b === 'W') mul *= 2; });
      out.push({ text, score: sc * mul }); total += sc * mul;
    }
    if (pl.length === RACK) total += ALL7;
    return { ok: true, words: out, total, all7: pl.length === RACK };
  }
  // 놓을 수 있는 수 찾기 (컴퓨터·힌트): 사전 단어를 가로·세로 모든 자리에 대 보고 규칙 검사
  function findMoves(board, rack, first, limit) {
    const have = {}; rack.forEach((t) => { have[t.ch] = (have[t.ch] || 0) + 1; });
    const onBoard = new Set(); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (board[r][c]) onBoard.add(board[r][c].ch);
    const moves = []; const seen = {};
    DICT.forEach((word) => {
      // 빠른 걸러내기: 내 글자에 없는 글자는 판에 있어야 함
      const need = {}; for (const ch of word) need[ch] = (need[ch] || 0) + 1;
      let deficit = 0; for (const ch in need) { const d = need[ch] - (have[ch] || 0); if (d > 0) { if (first || !onBoard.has(ch)) return; deficit += d; } }
      if (deficit >= word.length) return;
      const L = word.length;
      ['H', 'V'].forEach((dir) => {
        const dr = dir === 'V' ? 1 : 0; const dc = dir === 'H' ? 1 : 0;
        for (let line = 0; line < N; line++) for (let st = 0; st + L <= N; st++) {
          const r0 = dir === 'H' ? line : st; const c0 = dir === 'H' ? st : line;
          if (inB(r0 - dr, c0 - dc) && board[r0 - dr][c0 - dc]) continue;
          if (inB(r0 + dr * L, c0 + dc * L) && board[r0 + dr * L][c0 + dc * L]) continue;
          const left = Object.assign({}, have); const pl = []; let okk = true;
          for (let i = 0; i < L; i++) {
            const r = r0 + dr * i; const c = c0 + dc * i; const cell = board[r][c]; const ch = word[i];
            if (cell) { if (cell.ch !== ch) { okk = false; break; } } else { if (!left[ch]) { okk = false; break; } left[ch]--; pl.push({ r, c, ch, pts: PTS[ch] }); }
          }
          if (!okk || !pl.length || pl.length === L && !first && !pl.some((p) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inB(p.r + a, p.c + b) && board[p.r + a][p.c + b]))) continue;
          const key = pl.map((p) => `${p.r},${p.c},${p.ch}`).join('|'); if (seen[key]) continue; seen[key] = 1;
          const ev = evaluate(board, pl, first);
          if (ev.ok) { moves.push({ pl, ev, word }); if (limit && moves.length >= limit) return; }
        }
      });
    });
    return moves.sort((a, b) => b.ev.total - a.ev.total);
  }

  // =========================================================
  // 시작 화면
  // =========================================================
  function prog(p) { const S = A.S; S.tiles = S.tiles || {}; const k = `p${p}`; S.tiles[k] = S.tiles[k] || { best: 0, wins: 0, games: 0 }; return S.tiles[k]; }
  function setup(api) {
    A = api; A.stop(); A.setTheme(); buildDict();
    const S = A.S; const esc = A.esc;
    let mode = S.tilesMode || 'vs'; let who = S.tilesWho || 0; let lvl = S.tilesCpu || 'normal';
    const draw = () => {
      const pr = prog(who);
      A.app().innerHTML = `
        ${A.topBar('🔤 단어 타일 판')}
        <div class="wts">
          <div class="wts-demo">${'WORD'.split('').map((ch, i) => `<span class="wt-tile demo" style="animation-delay:${i * 0.12}s">${ch}<i>${PTS[ch.toLowerCase()]}</i></span>`).join('')}</div>
          <h2 class="wts-title">단어 타일 판</h2>
          <p class="wts-desc">글자 타일 <b>7개</b>로 판 위에 <b>영어 단어</b>를 만들어요. 가로나 세로 한 줄로 놓고, 놓인 글자에 이어 붙여요. 첫 단어는 가운데 <b>★</b>을 지나요. <span class="wt-bon w">⭐</span> 칸은 단어 점수 2배, <span class="wt-bon l">💗</span> 칸은 글자 점수 2배!</p>
          <div class="wts-modes">
            <button class="wts-mode ${mode === 'vs' ? 'on' : ''}" data-m="vs"><b>👬 형 vs 동생</b><small>태블릿 하나로 번갈아</small></button>
            <button class="wts-mode ${mode === 'cpu' ? 'on' : ''}" data-m="cpu"><b>🤖 컴퓨터와 대결</b><small>쉬움 · 보통 · 어려움</small></button>
            <button class="wts-mode ${mode === 'solo' ? 'on' : ''}" data-m="solo"><b>🏆 혼자 점수 도전</b><small>${SOLO_TURNS}번 안에 최고 점수</small></button>
          </div>
          ${mode !== 'vs' ? `<div class="wts-row"><span>누가 할까요?</span>${[0, 1].map((p) => `<button class="wts-who ${p === who ? 'on' : ''}" data-p="${p}">${p ? '🔵' : '🔴'} ${esc(S.names[p])}</button>`).join('')}</div>` : ''}
          ${mode === 'cpu' ? `<div class="wts-row"><span>컴퓨터</span>${[['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']].map(([k, t]) => `<button class="wts-lv ${k === lvl ? 'on' : ''}" data-l="${k}">${t}</button>`).join('')}</div>` : ''}
          <button class="wts-start" id="wtStart">시작!</button>
          <p class="pool-count">사전: 사이트 단어 ${DICT.size.toLocaleString()}개 · 🏆 ${esc(S.names[who])}: 최고 ${pr.best}점 · 이긴 판 ${pr.wins}</p>
        </div>`;
      A.bindQuit(false);
      const $$ = (q) => [...A.app().querySelectorAll(q)];
      $$('.wts-mode').forEach((b) => (b.onclick = () => { mode = b.dataset.m; S.tilesMode = mode; A.save(); draw(); }));
      $$('.wts-who').forEach((b) => (b.onclick = () => { who = +b.dataset.p; S.tilesWho = who; A.save(); draw(); }));
      $$('.wts-lv').forEach((b) => (b.onclick = () => { lvl = b.dataset.l; S.tilesCpu = lvl; A.save(); draw(); }));
      A.app().querySelector('#wtStart').onclick = () => play(mode, who, lvl);
    };
    draw();
  }

  // =========================================================
  // 게임
  // =========================================================
  function play(mode, who, cpuLv) {
    A.stop(); A.setTheme(); buildDict();
    const S = A.S; const esc = A.esc;
    const bag = []; Object.keys(BAG).forEach((ch) => { for (let i = 0; i < BAG[ch]; i++) bag.push(ch); });
    const shuffle = A.T().shuffle; let sack = shuffle(bag);
    const draw1 = () => { const ch = sack.pop(); return { ch, pts: PTS[ch], id: Math.random() }; };
    const board = []; for (let r = 0; r < N; r++) { board.push([]); for (let c = 0; c < N; c++) board[r].push(null); }
    const mk = (name, key, cpu) => ({ name, key, cpu, rack: [], score: 0, words: [] });
    const players = mode === 'vs' ? [mk(S.names[0], 'hyung'), mk(S.names[1], 'dong')]
      : mode === 'cpu' ? [mk(S.names[who], who ? 'dong' : 'hyung'), mk(`컴퓨터(${{ easy: '쉬움', normal: '보통', hard: '어려움' }[cpuLv]})`, 'cpu', true)]
        : [mk(S.names[who], who ? 'dong' : 'hyung')];
    const fill = (p) => { while (p.rack.length < RACK && sack.length) p.rack.push(draw1()); };
    players.forEach(fill);
    let turn = 0; let first = true; let passes = 0; let turnsDone = 0; let over = false;
    let pending = []; let sel = null; let exch = null; let hintT = null;
    const allWords = [];

    A.app().innerHTML = `
      <div class="wt-wrap">
        ${A.topBar('🔤 단어 타일 판', '<button class="btn ghost small" id="wtHelpBtn">❓</button>')}
        <div class="wt">
          <div class="wt-top" id="wtTop"></div>
          <div class="wt-main">
            <div class="wt-board" id="wtB"></div>
            <div class="wt-side">
              <div class="wt-msg" id="wtMsg"></div>
              <div class="wt-rack" id="wtR"></div>
              <div class="wt-btns">
                <button class="btn primary" id="wtOk">✅ 놓기</button>
                <button class="btn" id="wtBack">↩ 되돌리기</button>
                <button class="btn" id="wtMix">🔀 섞기</button>
                <button class="btn soft" id="wtHint">💡 힌트 <small>−${HINT_COST}</small></button>
                <button class="btn ghost" id="wtSwap">🔄 바꾸기</button>
                <button class="btn ghost" id="wtPass">⏭ 통과</button>
              </div>
              <div class="wt-log" id="wtLog"></div>
            </div>
          </div>
          <div class="wt-cover" id="wtCover"></div>
          <div class="wt-pop" id="wtPop"></div>
        </div>
      </div>`;
    A.bindQuit();
    const $ = (q) => A.app().querySelector(q);
    const timers = []; const later = (fn, ms) => timers.push(setTimeout(fn, ms)); A.onStop(() => timers.forEach(clearTimeout));
    const cur = () => players[turn];

    // ----- 그리기 -----
    function drawTop() {
      $('#wtTop').innerHTML = players.map((p, i) => `<div class="wt-pl ${i === turn && !over ? 'on' : ''} ${p.key}"><b>${p.key === 'cpu' ? '🤖' : p.key === 'dong' ? '🔵' : '🔴'} ${esc(p.name)}</b><span>${p.score}점</span></div>`).join('')
        + `<div class="wt-bag">👜 남은 글자 ${sack.length}${mode === 'solo' ? ` · 차례 ${Math.min(turnsDone + 1, SOLO_TURNS)}/${SOLO_TURNS}` : ''}</div>`;
    }
    function drawBoard() {
      let h = '';
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const t = board[r][c]; const p = pending.find((q) => q.r === r && q.c === c); const b = BONUS[`${r},${c}`];
        const hint = hintT && hintT.some((q) => q.r === r && q.c === c);
        if (t || p) { const x = t || p; h += `<button class="wt-cell has ${p ? 'pend' : ''} ${t && t.fresh ? 'fresh' : ''}" data-r="${r}" data-c="${c}"><span class="wt-tile">${x.ch.toUpperCase()}<i>${x.pts}</i></span></button>`; }
        else h += `<button class="wt-cell ${b === 'W' ? 'bw' : b === 'L' ? 'bl' : ''} ${r === MID && c === MID ? 'mid' : ''} ${hint ? 'hint' : ''}" data-r="${r}" data-c="${c}"><span class="wt-in">${hint ? `<span class="wt-ghost">${hintT.find((q) => q.r === r && q.c === c).ch.toUpperCase()}</span>` : r === MID && c === MID ? '★' : b === 'W' ? '⭐<small>단어×2</small>' : b === 'L' ? '💗<small>글자×2</small>' : ''}</span></button>`;
      }
      $('#wtB').innerHTML = h;
      $('#wtB').querySelectorAll('.wt-cell').forEach((el) => el.addEventListener('click', () => tapCell(+el.dataset.r, +el.dataset.c)));
    }
    function drawRack() {
      const p = cur(); const hide = p.cpu;
      $('#wtR').innerHTML = hide ? '<p class="wt-think">🤖 컴퓨터가 생각 중…</p>' : p.rack.map((t) => {
        const used = pending.some((q) => q.id === t.id);
        return `<button class="wt-rt ${used ? 'used' : ''} ${sel === t.id ? 'sel' : ''} ${exch && exch.indexOf(t.id) >= 0 ? 'ex' : ''}" data-id="${t.id}" ${used ? 'disabled' : ''}><span class="wt-tile">${t.ch.toUpperCase()}<i>${t.pts}</i></span></button>`;
      }).join('');
      $('#wtR').querySelectorAll('.wt-rt').forEach((el) => el.addEventListener('click', () => tapRack(+el.dataset.id)));
      const busy = over || p.cpu;
      ['#wtOk', '#wtBack', '#wtMix', '#wtHint', '#wtSwap', '#wtPass'].forEach((k) => { $(k).disabled = busy; });
      $('#wtOk').textContent = exch ? '🔄 고른 글자 바꾸기' : '✅ 놓기';
      $('#wtSwap').disabled = busy || sack.length < 1;
    }
    function preview() {
      if (exch) return msg(`바꿀 글자를 누르세요 (${exch.length}개 골랐어요) — 바꾸면 이번 차례는 끝나요`, '');
      if (!pending.length) return msg(first ? '가운데 ★ 칸을 지나게 첫 단어를 만들어요. 글자 → 칸 순서로 눌러요' : '내 글자를 누르고, 놓을 칸을 눌러요', '');
      const ev = evaluate(board, pending.map((q) => ({ r: q.r, c: q.c, ch: q.ch, pts: q.pts })), first);
      if (ev.ok) msg(`지금 놓으면 ${ev.words.map((w) => `<b class="en">${w.text.toUpperCase()}</b>`).join(' · ')} → <b>+${ev.total}점</b>${ev.all7 ? ' (7개 다 썼어요 +15!)' : ''}`, 'ok');
      else msg(ev.err, 'bad');
    }
    function msg(html, cls) { const m = $('#wtMsg'); m.innerHTML = html; m.className = `wt-msg ${cls || ''}`; }
    function redraw() { drawTop(); drawBoard(); drawRack(); preview(); }

    // ----- 손으로 놓기 -----
    function tapRack(id) {
      if (over || cur().cpu) return;
      if (exch) { const i = exch.indexOf(id); if (i >= 0) exch.splice(i, 1); else exch.push(id); drawRack(); preview(); return; }
      sel = sel === id ? null : id; drawRack();
    }
    function tapCell(r, c) {
      if (over || cur().cpu || exch) return;
      const pi = pending.findIndex((q) => q.r === r && q.c === c);
      if (pi >= 0) { pending.splice(pi, 1); redraw(); return; }   // 놓았던 글자 되돌리기
      if (board[r][c] || sel == null) { if (sel == null && !board[r][c]) msg('먼저 아래 내 글자를 눌러요', 'bad'); return; }
      const t = cur().rack.find((x) => x.id === sel); if (!t) return;
      pending.push({ r, c, ch: t.ch, pts: t.pts, id: t.id }); sel = null; hintT = null;
      redraw();
    }
    $('#wtBack').onclick = () => { pending = []; sel = null; exch = null; hintT = null; redraw(); };
    $('#wtMix').onclick = () => { cur().rack = shuffle(cur().rack); drawRack(); };
    $('#wtSwap').onclick = () => { if (exch) { exch = null; } else { pending = []; exch = []; } redraw(); };
    $('#wtPass').onclick = () => { pending = []; exch = null; endTurn('pass'); };
    $('#wtOk').onclick = () => {
      if (exch) { if (!exch.length) return msg('바꿀 글자를 먼저 골라요', 'bad'); doExchange(cur(), exch.slice()); exch = null; endTurn('swap'); return; }
      submit(cur(), pending.map((q) => ({ r: q.r, c: q.c, ch: q.ch, pts: q.pts, id: q.id })));
    };
    $('#wtHint').onclick = () => {
      if (over || cur().cpu) return; pending = []; exch = null; msg('💡 찾는 중…', '');
      later(() => {
        const mv = findMoves(board, cur().rack, first, 400);
        if (!mv.length) { msg('💡 지금 글자로 만들 수 있는 단어가 없어요. 🔄 바꾸기를 해 봐요', 'bad'); return; }
        const pickM = mv[Math.min(mv.length - 1, Math.floor(Math.random() * Math.min(3, mv.length)))];
        cur().score = Math.max(0, cur().score - HINT_COST); hintT = pickM.pl;
        const w0 = MEAN[pickM.word]; drawTop(); drawBoard();
        msg(`💡 <b class="en">${pickM.word.toUpperCase()}</b> (${esc(w0 ? A.short(w0) : '')}) — 반짝이는 칸에 놓아 봐요 · −${HINT_COST}점`, 'ok');
      }, 30);
    };
    $('#wtHelpBtn').onclick = () => showPop(`<b>놓는 법</b><span>① 아래 내 글자를 누르고 ② 판의 칸을 눌러요. 놓은 글자를 다시 누르면 돌아와요.</span><span>가로 또는 세로 <b>한 줄</b>로, 빈칸 없이. 이미 놓인 글자에 이어 붙여요. 만들어지는 단어(가로·세로)가 모두 사전에 있어야 해요.</span><span>⭐ 단어 점수 2배 · 💗 글자 점수 2배 · 7개를 다 쓰면 +15</span>`, 4200);

    // ----- 놓기·채점 -----
    function submit(p, pl) {
      const ev = evaluate(board, pl, first);
      if (!ev.ok) { A.sfx('bad'); msg(ev.err, 'bad'); return false; }
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (board[r][c]) board[r][c].fresh = false;
      pl.forEach((q) => { board[q.r][q.c] = { ch: q.ch, pts: q.pts, fresh: true, who: p.key }; });
      p.rack = p.rack.filter((t) => !pl.some((q) => q.id === t.id)); fill(p);
      p.score += ev.total; first = false; passes = 0; pending = []; sel = null; hintT = null;
      ev.words.forEach((w) => { p.words.push(w.text); allWords.push({ text: w.text, who: p.key, score: w.score }); });
      // 만든 단어: 뜻 띄우고 읽어 주기
      const ws = ev.words.map((w) => MEAN[w.text]).filter(Boolean);
      showPop(`<b>${p.cpu ? '🤖 ' : '🎉 '}+${ev.total}점${ev.all7 ? ' · 7개 다 썼어요!' : ''}</b>${ev.words.map((w) => `<span><b class="en">${w.text.toUpperCase()}</b> = ${esc(MEAN[w.text] ? A.short(MEAN[w.text]) : '')}${baseNote(w.text)} <em>+${w.score}</em></span>`).join('')}`, 2600);
      ev.words.filter((w) => MEAN[w.text]).forEach((w, i) => later(() => A.say(BASE[w.text] === w.text ? MEAN[w.text] : { word: w.text, meaning: MEAN[w.text].meaning }), 250 + i * 1100));
      A.sfx(ev.all7 ? 'combo' : 'ok');
      logWords(p, ev);
      endTurn('play');
      return true;
    }
    function doExchange(p, ids) { const back = p.rack.filter((t) => ids.indexOf(t.id) >= 0); p.rack = p.rack.filter((t) => ids.indexOf(t.id) < 0); fill(p); sack = shuffle(sack.concat(back.map((t) => t.ch))); }
    function logWords(p, ev) { const lg = $('#wtLog'); const row = document.createElement('div'); row.className = `wt-lrow ${p.key}`; row.innerHTML = `${p.key === 'cpu' ? '🤖' : p.key === 'dong' ? '🔵' : '🔴'} ${ev.words.map((w) => `<span class="en">${w.text}</span>`).join(', ')} <b>+${ev.total}</b>`; lg.insertBefore(row, lg.firstChild); }
    let popT;
    function showPop(html, ms) { const pp = $('#wtPop'); pp.innerHTML = html; pp.className = 'wt-pop show'; clearTimeout(popT); popT = setTimeout(() => { pp.className = 'wt-pop'; }, ms || 2200); }
    A.onStop(() => clearTimeout(popT));

    // ----- 차례 넘기기 -----
    function endTurn(kind) {
      if (kind !== 'play') passes++;
      turnsDone++;
      const p = cur();
      const done = (mode === 'solo' && turnsDone >= SOLO_TURNS) || (!sack.length && p.rack.length === 0) || passes >= players.length * 2;
      if (done) return later(finish, kind === 'play' ? 1600 : 300);
      turn = (turn + 1) % players.length;
      pending = []; sel = null; exch = null; hintT = null;
      redraw();
      if (cur().cpu) later(cpuTurn, 1200);
      else if (mode === 'vs') cover();
    }
    function cover() {   // 2인: 차례 바뀔 때 상대 글자 가리기
      const c = $('#wtCover'); const p = cur();
      c.innerHTML = `<div class="wt-cbox ${p.key}"><b>${p.key === 'dong' ? '🔵' : '🔴'} ${esc(p.name)} 차례예요!</b><span>${esc(players[1 - turn].name)}는 화면을 보지 말아요 😉</span><button class="btn primary" id="wtGo">내 글자 보기 ▶</button></div>`;
      c.className = 'wt-cover show'; $('#wtGo').onclick = () => { c.className = 'wt-cover'; };
    }
    // ----- 컴퓨터 -----
    function cpuTurn() {
      if (over) return; const p = cur();
      const mv = findMoves(board, p.rack, first, cpuLv === 'hard' ? 0 : 600);
      if (!mv.length) { if (sack.length >= 3) { doExchange(p, p.rack.slice(0, 3).map((t) => t.id)); msg('🤖 컴퓨터가 글자 3개를 바꿨어요', ''); endTurn('swap'); } else { msg('🤖 컴퓨터가 통과했어요', ''); endTurn('pass'); } return; }
      let m;
      if (cpuLv === 'hard') m = mv[0];
      else if (cpuLv === 'normal') m = mv[Math.floor(Math.random() * Math.max(1, Math.ceil(mv.length * 0.3)))];
      else { const easy = mv.filter((x) => x.word.length <= 4); const pool2 = (easy.length ? easy : mv).slice(Math.floor((easy.length ? easy : mv).length / 2)); m = pool2[Math.floor(Math.random() * pool2.length)] || mv[mv.length - 1]; }
      const ids = []; const pl = m.pl.map((q) => { const t = p.rack.find((x) => x.ch === q.ch && ids.indexOf(x.id) < 0); ids.push(t.id); return { r: q.r, c: q.c, ch: q.ch, pts: q.pts, id: t.id }; });
      submit(p, pl);
    }

    // ----- 끝 -----
    function finish() {
      if (over) return; over = true; drawTop(); drawRack();
      const S2 = A.S; const ranked = players.slice().sort((a, b) => b.score - a.score);
      const tie = players.length > 1 && players[0].score === players[1].score;
      const human = players.find((p) => !p.cpu);
      if (mode !== 'vs') { const pr = prog(who); pr.games++; pr.best = Math.max(pr.best, human.score); if (mode === 'cpu' && !tie && ranked[0] === human) pr.wins++; A.save(); }
      else if (!tie) { const wi = ranked[0].key === 'dong' ? 1 : 0; prog(wi).wins++; players.forEach((p, i) => { const pr = prog(i); pr.games++; pr.best = Math.max(pr.best, p.score); }); A.save(); }
      A.sfx('combo');
      const uniq = []; allWords.forEach((w) => { if (!uniq.some((u) => u.text === w.text)) uniq.push(w); });
      const head = mode === 'solo' ? `🏆 ${human.score}점!` : tie ? '🤝 비겼어요!' : `${ranked[0].cpu ? '🤖' : '🎉'} ${esc(ranked[0].name)} 승리!`;
      const c = $('#wtCover');
      c.innerHTML = `<div class="wt-cbox end"><b>${head}</b><span>${players.map((p) => `${esc(p.name)} ${p.score}점`).join(' : ')}</span>
        <p class="wt-rvh">📝 이번 판 단어 <small>누르면 읽어 줘요</small></p>
        <div class="wt-rv">${uniq.map((w, i) => `<button class="wt-rvc ${w.who}" data-i="${i}"><b class="en">${w.text}</b><small>${esc(MEAN[w.text] ? A.short(MEAN[w.text]) : '')}${BASE[w.text] !== w.text ? ` (${BASE[w.text]})` : ''}</small></button>`).join('') || '<p>만든 단어가 없어요</p>'}</div>
        <div class="q-row"><button class="btn primary" id="wtAgain">🔁 한 판 더</button><button class="btn soft" id="wtRes">🎤 결과·말하기</button><button class="btn ghost" id="wtHome">처음 화면</button></div></div>`;
      c.className = 'wt-cover show';
      c.querySelectorAll('.wt-rvc').forEach((b) => b.addEventListener('click', () => { const tx = uniq[+b.dataset.i].text; const w = MEAN[tx]; if (w) A.say(BASE[tx] === tx ? w : { word: tx, meaning: w.meaning }); }));
      $('#wtAgain').onclick = () => play(mode, who, cpuLv);
      $('#wtHome').onclick = () => setup(A);
      $('#wtRes').onclick = () => A.showResult('tiles', { big: head, sub: `${players.map((p) => `${esc(p.name)} ${p.score}점`).join(' · ')} · 만든 단어 ${uniq.length}개`, score: mode === 'vs' ? null : human.score, missed: [], played: uniq.map((w) => MEAN[w.text]).filter(Boolean), again: () => play(mode, who, cpuLv), againMissed: null });
    }

    redraw();
    if (mode === 'vs') cover();
    // 확인용 도구 (?wttest=1)
    if (/[?&]wttest=/.test(location.search)) window.__wt = { board, players, find: () => findMoves(board, cur().rack, first, 50), submitBest: () => { const mv = findMoves(board, cur().rack, first, 0); if (mv.length) { const p = cur(); const ids = []; submit(p, mv[0].pl.map((q) => { const t = p.rack.find((x) => x.ch === q.ch && ids.indexOf(x.id) < 0); ids.push(t.id); return { r: q.r, c: q.c, ch: q.ch, pts: q.pts, id: t.id }; })); return mv[0].word; } return null; }, state: () => ({ turn, first, sack: sack.length, scores: players.map((p) => p.score), over }) };
  }

  window.TWTiles = { setup, _eval: evaluate, _find: findMoves, _PTS: PTS, _BONUS: BONUS };
})();
