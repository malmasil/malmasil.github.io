// 말마실 화면: 놀이 / 낱말 뜻(한자 포함) / 맞춤법 / 내 기록
import { findWords, suggest, categories } from './dict.js';
import { compileRules, checkSpelling } from './spell.js';
import { pickRound, recordAnswer, recordRoundStart, recordRoundEnd, cheer, makeWordQuestions, makeHanjaQuestions, hanjaChars, ROUND } from './game.js';
import * as store from './store.js';
import { speak, canSpeak, listen, canListen } from './speech.js';

const VERSION = '0.1.0-c54da95';
const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  for (const k of kids) if (k != null) e.append(k);
  return e;
};

let DICT = [], RULES = [], BANK = [], CHARS = new Map();
let prog = store.load();
const commit = p => { prog = p; store.save(prog); };

// ---------- 글자 크기 ----------
function applySize() { document.documentElement.dataset.size = String(prog.settings.size); }
$('#sizeUp').onclick = () => { commit({ ...prog, settings: { ...prog.settings, size: Math.min(3, prog.settings.size + 1) } }); applySize(); };
$('#sizeDown').onclick = () => { commit({ ...prog, settings: { ...prog.settings, size: Math.max(0, prog.settings.size - 1) } }); applySize(); };

// ---------- 탭 ----------
function showTab(name) {
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  document.querySelectorAll('.panel').forEach(p => { p.hidden = p.id !== 'tab-' + name; });
  commit({ ...prog, settings: { ...prog.settings, tab: name } });
  if (name === 'rec') renderRecords();
  if (name === 'game' && !G) gameHome();
  window.scrollTo(0, 0);
}
document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => showTab(b.dataset.tab); });

const sayBtn = text => canSpeak ? el('button', { className: 'say', type: 'button', textContent: '🔊', ariaLabel: '소리로 듣기', onclick: () => speak(text) }) : null;

// ---------- 놀이 ----------
let G = null;
const game = $('#tab-game');
function gameHome() {
  G = null;
  const g = prog.game;
  game.replaceChildren(el('div', { className: 'hero' },
    el('div', { className: 'ox', textContent: 'O X' }),
    el('p', { textContent: '두 개 중에 맞는 말을 누르세요.' }),
    el('p', { className: 'note', textContent: `한 판에 ${ROUND}문제 · 지금까지 ${g.correct}문제 맞히셨어요` }),
    el('button', { className: 'big', id: 'gStart', textContent: '놀이 시작', onclick: startRound })));
}
function startRound() {
  const { qs, resetSeen } = pickRound(BANK, prog);
  commit(recordRoundStart(prog, resetSeen));
  G = { qs, i: 0, score: 0, res: [] };
  showQ();
}
function showQ() {
  const q = G.qs[G.i];
  const opts = q.flip ? [q.wrong, q.right] : [q.right, q.wrong];
  const dots = el('span', { className: 'dots' }, ...G.qs.map((_, k) => el('i', { className: G.res[k] === true ? 'o' : G.res[k] === false ? 'x' : k === G.i ? 'now' : '' })));
  const box = el('div', { className: 'opts' }, ...opts.map(o => el('button', { className: 'opt', textContent: o, onclick: () => pick(o, box) })));
  game.replaceChildren(
    el('div', { className: 'gtop' }, el('span', { textContent: `${G.i + 1} / ${G.qs.length}` }), dots),
    el('div', { className: 'gq', textContent: q.q }),
    box, el('div', { id: 'gAfter' }));
}
function pick(choice, box) {
  const q = G.qs[G.i];
  const ok = choice === q.right;
  G.res[G.i] = ok; if (ok) G.score++;
  box.querySelectorAll('.opt').forEach(b => {
    b.disabled = true;
    if (b.textContent === q.right) b.classList.add('right'); else if (b.textContent === choice) b.classList.add('wrong');
  });
  commit(recordAnswer(prog, q, ok));
  const full = q.say ? q.say : q.q.includes('___') ? q.q.replace(/_{2,}/, q.right) : `${q.q} ${q.right}`;
  const res = el('div', { className: 'res' },
    el('b', { textContent: ok ? ['맞았어요!', '정답이에요!', '잘하셨어요!'][G.i % 3] : '아깝네요!' }),
    el('span', { textContent: (ok ? '' : `맞는 말은 '${q.right}'예요. `) + (q.why || '') }));
  const listenRow = canSpeak ? el('div', { className: 'ex' }, el('span', { textContent: full }), sayBtn(full)) : null;
  const last = G.i + 1 >= G.qs.length;
  const next = el('button', { className: 'big', textContent: last ? '결과 보기' : '다음 문제', onclick: () => { G.i++; last ? endRound() : showQ(); } });
  $('#gAfter').replaceChildren(res, listenRow, next);
  next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function endRound() {
  commit(recordRoundEnd(prog, G.score));
  const n = G.qs.length, score = G.score;
  G = null;
  game.replaceChildren(el('div', { className: 'hero' },
    el('div', { className: 'ox', textContent: `${score} / ${n}` }),
    el('p', { textContent: cheer(score, n) }),
    el('button', { className: 'big', id: 'gAgain', textContent: '한 판 더', onclick: startRound }),
    el('button', { className: 'big alt', textContent: '처음으로', onclick: gameHome })));
}

// ---------- 낱말 뜻 ----------
function wordCard(d) {
  return el('div', { className: 'card' },
    el('h3', {}, d.w, d.h ? el('span', { className: 'hanja', textContent: ` (${d.h})` }) : null),
    el('p', {}, el('b', { textContent: '뜻: ' }), d.m),
    d.h ? hanjaRows(d) : el('p', { textContent: '순우리말이에요.' }),
    el('div', { className: 'ex' }, el('span', { textContent: d.e }), sayBtn(`${d.w}. ${d.m}. ${d.e}`)));
}
// 한자를 한 글자씩: 큰 글자, 뜻과 소리, 같은 글자가 든 다른 낱말
function hanjaRows(d) {
  const parts = d.p.split('+').map(x => x.trim());
  return el('div', { className: 'hj' }, ...[...d.h].map((ch, i) => {
    const others = ((CHARS.get(ch) || {}).words || []).filter(w => w !== d.w).slice(0, 4);
    return el('div', { className: 'hjrow' },
      el('span', { className: 'hjch', textContent: ch, lang: 'ko-Hani' }),
      el('div', {},
        el('b', { textContent: parts[i].slice(ch.length).trim() }),
        others.length ? el('div', { className: 'chips' }, el('span', { className: 'note', textContent: '같은 글자:' }),
          ...others.map(w => el('button', { className: 'chip', textContent: w, onclick: () => { $('#wordInp').value = w; lookup(w); } }))) : null));
  }));
}
function lookup(text) {
  const out = $('#wordOut');
  const hits = findWords(DICT, text);
  if (hits.length) {
    out.replaceChildren(...hits.map(wordCard));
    commit(store.addWord(prog, hits.map(h => h.w).join('와 ')));
  } else {
    out.replaceChildren(el('div', { className: 'card' },
      el('p', { textContent: '아직 사전에 없는 낱말이에요. 이런 낱말은 바로 찾을 수 있어요.' }),
      el('div', { className: 'chips' }, ...suggest(DICT, text).map(w => el('button', { className: 'chip', textContent: w, onclick: () => { $('#wordInp').value = w; lookup(w); } })))));
  }
  out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
$('#wordForm').onsubmit = e => { e.preventDefault(); const v = $('#wordInp').value.trim(); if (v) lookup(v); $('#wordInp').blur(); };
function renderCats() {
  const cats = categories(DICT);
  $('#cats').replaceChildren(...cats.map(c => el('button', { className: 'chip', textContent: c, onclick: e => {
    document.querySelectorAll('#cats .chip').forEach(x => x.classList.toggle('on', x === e.currentTarget));
    $('#catWords').replaceChildren(...DICT.filter(d => d.c === c).map(d => el('button', { className: 'chip', textContent: d.w, onclick: () => { $('#wordInp').value = d.w; lookup(d.w); window.scrollTo({ top: 0, behavior: 'smooth' }); } })));
  } })));
}

// ---------- 맞춤법 ----------
$('#spellForm').onsubmit = e => {
  e.preventDefault();
  const text = $('#spellInp').value.trim();
  if (!text) return;
  const { fixed, found } = checkSpelling(RULES, text);
  const out = $('#spellOut');
  if (!found.length) {
    out.replaceChildren(el('div', { className: 'card' }, el('p', { className: 'ok', textContent: '👍 자주 틀리는 말은 보이지 않아요.' })));
  } else {
    out.replaceChildren(el('div', { className: 'card' },
      el('p', { className: 'ok', textContent: '👍 잘 쓰셨어요. 몇 군데만 고쳤어요.' }),
      el('p', {}, el('b', { textContent: '고친 글' })),
      el('div', { className: 'ex' }, el('span', { textContent: fixed }), sayBtn(fixed)),
      el('p', {}, el('b', { textContent: '고친 곳' })),
      el('ul', { className: 'list' }, ...found.slice(0, 10).map(f => el('li', {},
        el('span', { className: 'fix', textContent: f.from }), ' → ', el('span', { className: 'ok', textContent: f.to }), el('br'), f.why)))));
  }
  out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};

// ---------- 말로 입력 ----------
document.querySelectorAll('[data-mic]').forEach(b => {
  b.hidden = !canListen;
  b.onclick = async () => {
    const target = document.getElementById(b.dataset.mic);
    b.classList.add('on');
    try {
      const said = await listen({ onPartial: t => { target.value = t; } });
      if (said) target.value = said;
    } catch { /* 마이크 거부·미지원: 그냥 둔다 */ }
    b.classList.remove('on');
  };
});

// ---------- 내 기록 ----------
function renderRecords() {
  const g = prog.game;
  const bankBy = new Map(BANK.map(q => [q.right, q]));
  const reset = el('button', { className: 'big alt', textContent: '기록 지우기' });
  reset.onclick = () => {
    if (reset.dataset.sure) { commit({ ...store.load({ getItem: () => null }), settings: prog.settings }); renderRecords(); return; }
    reset.dataset.sure = '1'; reset.textContent = '정말 지울까요? 한 번 더 누르면 지워져요';
  };
  $('#tab-rec').replaceChildren(
    el('div', { className: 'stat' },
      el('div', {}, el('b', { textContent: g.plays }), '놀이한 판'),
      el('div', {}, el('b', { textContent: g.correct }), '맞힌 문제'),
      el('div', {}, el('b', { textContent: g.best }), '최고 점수')),
    el('h2', { className: 'sub', textContent: '다시 볼 말 (틀린 문제)' }),
    prog.missed.length ? el('ul', { className: 'list' }, ...prog.missed.map(m => el('li', {},
      el('b', { textContent: m.right }), ' — ', (bankBy.get(m.right) || {}).why || m.q))) : el('p', { className: 'note', textContent: '아직 없어요. 틀린 문제는 다음 놀이에 다시 나와요.' }),
    el('h2', { className: 'sub', textContent: '찾아본 낱말' }),
    prog.words.length ? el('div', { className: 'chips' }, ...prog.words.slice(0, 30).map(w => el('button', { className: 'chip', textContent: w, onclick: () => { showTab('word'); $('#wordInp').value = w; lookup(w); } }))) : el('p', { className: 'note', textContent: '아직 없어요.' }),
    reset);
}

// ---------- 시작 ----------
async function boot() {
  applySize();
  $('#ver').textContent = '버전 ' + VERSION;
  $('#spellNote').textContent = '';
  const get = n => fetch(`data/${n}.json`).then(r => r.json());
  const [dict, bank] = await Promise.all([get('dict'), get('game-bank')]);
  DICT = dict;
  CHARS = new Map(hanjaChars(dict).map(c => [c.ch, c]));
  BANK = [...bank, ...makeWordQuestions(dict, bank), ...makeHanjaQuestions(dict)];
  RULES = compileRules(await get('spell-rules'));
  $('#spellNote').textContent = `자주 틀리는 말 ${RULES.length}가지를 확인해요. 모든 맞춤법을 검사하지는 못해요.`;
  renderCats();
  showTab(prog.settings.tab || 'game');
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot().catch(err => {
  game.replaceChildren(el('div', { className: 'card' }, el('p', { textContent: '내용을 불러오지 못했어요. 인터넷에 연결한 뒤 다시 열어 주세요.' })));
  console.error(err);
});
