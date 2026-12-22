// 말마실 화면: 홈(언어 고르기) → 언어별 탭 (놀이 / 낱말 뜻 / 맞춤법 / 글자 / 설정)
import { findWords, suggest, categories } from './dict.js';
import { compileRules, checkSpelling } from './spell.js';
import { pickRound, recordAnswer, recordRoundStart, recordRoundEnd, cheer, makeWordQuestions, makeHanjaQuestions, hanjaChars, MIXES } from './game.js';
import * as store from './store.js';
import { speak, canSpeak, listen, canListen } from './speech.js';

const VERSION = '0.1.0-2e0c574';

// 언어별 이름과 탭. 문제가 준비된 언어만 둔다 (준비 안 된 언어는 홈에 보이지 않음).
const LANGS = {
  ko: { name: '우리말', desc: '맞춤법과 생활 낱말', tabs: ['game', 'word', 'spell', 'set'],
    mark: 'O X', how: '두 개 중에 맞는 말을 누르세요.' },
  hanja: { name: '한자', desc: '낱말 속 한자의 뜻과 소리', tabs: ['game', 'char', 'set'],
    mark: '漢字', how: '한자를 보고 맞는 뜻과 소리를 누르세요.' },
};
const TAB_NAMES = { game: '놀이', word: '낱말 뜻', spell: '맞춤법', char: '글자', set: '설정' };
const SIZES = ['작게', '보통', '크게', '아주 크게'];

const $ = s => document.querySelector(s);
// replaceChildren 은 null 을 "null" 글자로 넣으므로 빈 항목을 걸러서 넣는다
const fill = (node, ...kids) => node.replaceChildren(...kids.filter(k => k != null));
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  for (const k of kids) if (k != null) e.append(k);
  return e;
};

let DICT = [], RULES = [], CHARS = new Map();
const BANKS = { ko: [], hanja: [] };
let prog = store.load();
const commit = p => { prog = p; store.save(prog); };
let LANG = null, TAB = null;
const lp = () => store.langProg(prog, LANG);
const commitLang = next => commit(store.setLangProg(prog, LANG, next));

// ---------- 글자 크기 ----------
function applySize() { document.documentElement.dataset.size = String(prog.settings.size); }
function setSize(n) { commit({ ...prog, settings: { ...prog.settings, size: Math.max(0, Math.min(3, n)) } }); applySize(); }

// ---------- 화면 이동: #/ 홈, #/ko/word 처럼 언어/탭. 휴대폰 '뒤로'로 홈에 돌아온다 ----------
function parseHash() {
  const [, lang, tab] = location.hash.match(/^#\/(\w+)?(?:\/(\w+))?/) || [];
  if (!LANGS[lang]) return { lang: null, tab: null };
  return { lang, tab: LANGS[lang].tabs.includes(tab) ? tab : 'game' };
}
// push: 홈에서 언어로 들어갈 때만 기록을 쌓는다 (탭을 바꿀 때는 바꿔치기)
function go(lang, tab, push = false) {
  const h = lang ? `#/${lang}/${tab || 'game'}` : '#/';
  if (h !== location.hash) history[push ? 'pushState' : 'replaceState']({ fromHome: push }, '', h);
  render();
}
window.addEventListener('popstate', render);
window.addEventListener('hashchange', render);
$('#back').onclick = () => { if (history.state && history.state.fromHome) history.back(); else go(null); };

function render() {
  const { lang, tab } = parseHash();
  const langChanged = lang !== LANG;
  LANG = lang; TAB = tab;
  $('#home').hidden = !!lang;
  $('#back').hidden = !lang;
  $('#tabs').hidden = !lang;
  $('#title').replaceChildren('말마실', lang ? el('span', { className: 'where', textContent: ` · ${LANGS[lang].name}` }) : '');
  document.querySelectorAll('.panel').forEach(p => { p.hidden = !lang || p.id !== 'tab-' + tab; });
  if (langChanged) G = null;
  if (!lang) { renderHome(); window.scrollTo(0, 0); return; }
  commit({ ...prog, settings: { ...prog.settings, lang, tab } });
  renderTabs();
  if (tab === 'game' && !G) gameHome();
  if (tab === 'char') renderChars();
  if (tab === 'set') renderSettings();
  window.scrollTo(0, 0);
}

function renderHome() {
  $('#home').replaceChildren(
    el('p', { className: 'lead', textContent: '무엇을 공부할까요?' }),
    ...Object.entries(LANGS).map(([k, L]) => {
      const b = el('button', { className: 'lang', type: 'button', onclick: () => go(k, 'game', true) },
        el('b', { textContent: L.name }), el('span', { textContent: L.desc }));
      b.dataset.lang = k;
      return b;
    }));
}

function renderTabs() {
  const tabs = LANGS[LANG].tabs;
  const nav = $('#tabs');
  nav.style.gridTemplateColumns = `repeat(${tabs.length},minmax(0,1fr))`;
  nav.replaceChildren(...tabs.map(t => {
    const b = el('button', { type: 'button', textContent: TAB_NAMES[t], onclick: () => go(LANG, t) });
    b.setAttribute('role', 'tab');
    b.dataset.tab = t;
    b.setAttribute('aria-selected', String(t === TAB));
    return b;
  }));
}

const sayBtn = text => canSpeak ? el('button', { className: 'say', type: 'button', textContent: '🔊', ariaLabel: '소리로 듣기', onclick: () => speak(text) }) : null;

// ---------- 놀이 ----------
let G = null;
const game = $('#tab-game');
function gameHome() {
  G = null;
  const L = LANGS[LANG], g = lp().game;
  game.replaceChildren(el('div', { className: 'hero' },
    el('div', { className: 'ox', textContent: L.mark }),
    el('p', { textContent: L.how }),
    el('p', { className: 'note', textContent: `한 판에 ${Object.values(MIXES[LANG]).reduce((a, b) => a + b, 0)}문제 · 지금까지 ${g.correct}문제 맞히셨어요` }),
    el('button', { className: 'big', id: 'gStart', textContent: `${L.name} 놀이 시작`, onclick: startRound })));
}
function startRound() {
  const { qs, resetSeen } = pickRound(BANKS[LANG], lp(), Math.random, MIXES[LANG]);
  commitLang(recordRoundStart(lp(), resetSeen));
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
  commitLang(recordAnswer(lp(), q, ok));
  const full = q.say ? q.say : q.q.includes('___') ? q.q.replace(/_{2,}/, q.right) : `${q.q} ${q.right}`;
  const res = el('div', { className: 'res' },
    el('b', { textContent: ok ? ['맞았어요!', '정답이에요!', '잘하셨어요!'][G.i % 3] : '아깝네요!' }),
    el('span', { textContent: (ok ? '' : `맞는 말은 '${q.right}'예요. `) + (q.why || '') }));
  const listenRow = canSpeak ? el('div', { className: 'ex' }, el('span', { textContent: full }), sayBtn(full)) : null;
  const last = G.i + 1 >= G.qs.length;
  const next = el('button', { className: 'big', textContent: last ? '결과 보기' : '다음 문제', onclick: () => { G.i++; last ? endRound() : showQ(); } });
  fill($('#gAfter'), res, listenRow, next);
  next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function endRound() {
  commitLang(recordRoundEnd(lp(), G.score));
  const n = G.qs.length, score = G.score;
  G = null;
  game.replaceChildren(el('div', { className: 'hero' },
    el('div', { className: 'ox', textContent: `${score} / ${n}` }),
    el('p', { textContent: cheer(score, n) }),
    el('button', { className: 'big', id: 'gAgain', textContent: '한 판 더', onclick: startRound }),
    el('button', { className: 'big alt', textContent: '처음으로', onclick: gameHome })));
}

// ---------- 우리말: 낱말 뜻 ----------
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
function wordCard(d) {
  return el('div', { className: 'card' },
    el('h3', {}, d.w, d.h ? el('span', { className: 'hanja', textContent: ` (${d.h})` }) : null),
    el('p', {}, el('b', { textContent: '뜻: ' }), d.m),
    d.h ? hanjaRows(d) : el('p', { textContent: '순우리말이에요.' }),
    el('div', { className: 'ex' }, el('span', { textContent: d.e }), sayBtn(`${d.w}. ${d.m}. ${d.e}`)));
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

// ---------- 우리말: 맞춤법 ----------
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

// ---------- 한자: 글자 ----------
function charCard(c) {
  return el('div', { className: 'card' },
    el('div', { className: 'hjrow' },
      el('span', { className: 'hjch large', textContent: c.ch, lang: 'ko-Hani' }),
      el('div', {}, ...c.readings.map(r => el('b', { className: 'reading', textContent: r })))),
    el('p', {}, el('b', { textContent: '이 글자가 든 낱말' })),
    el('ul', { className: 'list' }, ...c.words.map(w => {
      const d = DICT.find(x => x.w === w);
      return el('li', {}, el('b', { textContent: `${w}(${d.h})` }), ` — ${d.m}`);
    })),
    el('div', { className: 'ex' }, el('span', { textContent: c.readings.join(', ') }), sayBtn(`${c.readings.join(', ')}. ${c.words.join(', ')}`)));
}
// 입력에 든 한자를 찾고, 없으면 낱말(결제)로 찾아 그 낱말의 한자를 보여 준다
function findChars(text) {
  const direct = [...new Set([...text].filter(ch => CHARS.has(ch)))];
  if (direct.length) return direct.map(ch => CHARS.get(ch));
  const words = findWords(DICT, text).filter(d => d.h);
  return [...new Set(words.flatMap(d => [...d.h]))].filter(ch => CHARS.has(ch)).map(ch => CHARS.get(ch));
}
function showChars(list, query) {
  const out = $('#charOut');
  out.replaceChildren(...(list.length ? list.map(charCard)
    : [el('div', { className: 'card' }, el('p', { textContent: `'${query}'에 든 한자를 아직 찾을 수 없어요. 아래 글자를 눌러 보세요.` }))]));
  out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function renderChars() {
  const box = $('#tab-char');
  if (box.childElementCount) return;
  const inp = el('input', { id: 'charInp', type: 'search', autocomplete: 'off', placeholder: '예: 결제 또는 決', enterKeyHint: 'search' });
  const form = el('form', { id: 'charForm', className: 'ask' },
    el('label', { htmlFor: 'charInp', className: 'lbl', textContent: '궁금한 한자나 낱말' }),
    el('div', { className: 'row' }, inp, el('button', { className: 'go', textContent: '찾기' })));
  form.onsubmit = e => { e.preventDefault(); const v = inp.value.trim(); if (v) showChars(findChars(v), v); inp.blur(); };
  const all = [...CHARS.values()];
  box.replaceChildren(form, el('div', { id: 'charOut', ariaLive: 'polite' }),
    el('h2', { className: 'sub', textContent: `모든 글자 (${all.length}자)` }),
    el('div', { className: 'hjgrid' }, ...all.map(c => el('button', { className: 'hjbtn', type: 'button', textContent: c.ch, lang: 'ko-Hani',
      ariaLabel: c.readings.join(', '), onclick: () => { inp.value = c.ch; showChars([c], c.ch); window.scrollTo({ top: 0, behavior: 'smooth' }); } }))));
}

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

// ---------- 설정: 글자 크기, 내 기록 ----------
function renderSettings() {
  const L = LANGS[LANG], { game: g, missed } = lp();
  const bankBy = new Map(BANKS[LANG].map(q => [q.right, q]));
  const reset = el('button', { className: 'big alt', id: 'reset', textContent: '모든 기록 지우기' });
  reset.onclick = () => {
    if (reset.dataset.sure) { commit({ ...store.load({ getItem: () => null }), settings: prog.settings }); renderSettings(); return; }
    reset.dataset.sure = '1'; reset.textContent = '정말 지울까요? 한 번 더 누르면 지워져요';
  };
  const size = prog.settings.size;
  fill($('#tab-set'),
    el('h2', { className: 'sub first', textContent: '글자 크기' }),
    el('div', { className: 'size', role: 'group', ariaLabel: '글자 크기' },
      el('button', { id: 'sizeDown', type: 'button', textContent: '가−', ariaLabel: '글자 작게', disabled: size <= 0, onclick: () => { setSize(size - 1); renderSettings(); } }),
      el('b', { id: 'sizeNow', textContent: SIZES[size] }),
      el('button', { id: 'sizeUp', type: 'button', textContent: '가+', ariaLabel: '글자 크게', disabled: size >= 3, onclick: () => { setSize(size + 1); renderSettings(); } })),
    el('h2', { className: 'sub', textContent: `${L.name} 기록` }),
    el('div', { className: 'stat' },
      el('div', {}, el('b', { textContent: g.plays }), '놀이한 판'),
      el('div', {}, el('b', { textContent: g.correct }), '맞힌 문제'),
      el('div', {}, el('b', { textContent: g.best }), '최고 점수')),
    el('h2', { className: 'sub', textContent: '다시 볼 말 (틀린 문제)' }),
    missed.length ? el('ul', { className: 'list' }, ...missed.map(m => el('li', {},
      el('b', { textContent: m.right }), ' — ', (bankBy.get(m.right) || {}).why || m.q))) : el('p', { className: 'note', textContent: '아직 없어요. 틀린 문제는 다음 놀이에 다시 나와요.' }),
    LANG === 'ko' ? el('h2', { className: 'sub', textContent: '찾아본 낱말' }) : null,
    LANG === 'ko' ? (prog.words.length ? el('div', { className: 'chips' }, ...prog.words.slice(0, 30).map(w => el('button', { className: 'chip', textContent: w, onclick: () => { go('ko', 'word'); $('#wordInp').value = w; lookup(w); } }))) : el('p', { className: 'note', textContent: '아직 없어요.' })) : null,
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
  BANKS.ko = [...bank.filter(q => q.kind !== '한자'), ...makeWordQuestions(dict, bank)];
  BANKS.hanja = makeHanjaQuestions(dict);
  RULES = compileRules(await get('spell-rules'));
  $('#spellNote').textContent = `자주 틀리는 말 ${RULES.length}가지를 확인해요. 모든 맞춤법을 검사하지는 못해요.`;
  renderCats();
  // 주소에 언어가 없으면: 마지막으로 쓴 언어로 (홈을 뒤에 두어 '뒤로'가 홈으로 가게), 처음이면 홈
  const saved = prog.settings.lang;
  if (!parseHash().lang && LANGS[saved]) {
    history.replaceState(null, '', '#/');
    go(saved, prog.settings.tab, true);
  } else {
    render();
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot().catch(err => {
  $('#home').replaceChildren(el('div', { className: 'card' }, el('p', { textContent: '내용을 불러오지 못했어요. 인터넷에 연결한 뒤 다시 열어 주세요.' })));
  console.error(err);
});
