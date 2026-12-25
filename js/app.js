// 말마실 화면: 홈(언어 고르기) → 언어별 탭 (놀이 / 낱말 뜻 / 맞춤법 / 글자 / 설정)
import { findWords, suggest, categories, withDict } from './dict.js';
import { compileRules, checkSpelling } from './spell.js';
import { pickRound, recordAnswer, recordRoundStart, recordRoundEnd, cheer, makeWordQuestions, hanjaBank, allChars, topic, upTo, mixFor, makeSayingQuestions, makeReadingQuestions, orderOk, newLeft, ROUND, SIZES as COUNTS } from './game.js';
import * as store from './store.js';
import { speak, hush, canSpeak, canSpeakLang, onVoices, listen, canListen } from './speech.js';
import { today, daysBetween, dueQuestions, addDay, weekDays, suggestLevel, LEVELS } from './review.js';
import { icon, lane, medal } from './art.js';
import { BOARD, BADGES, counts, stampsOn, hasBadge, nextBadge, newRewards } from './reward.js';
import { vocab, makeLangQuestions, findVocab, firstSense, withWords, VOICE } from './lang.js';

const VERSION = '0.1.0-c245d36';

// 언어별 이름과 탭. 문제가 준비된 언어만 둔다 (준비 안 된 언어는 홈에 보이지 않음).
const LANGS = {
  ko: { badge: '가', name: '우리말', desc: '맞춤법과 생활 낱말', tabs: ['game', 'word', 'spell', 'set'],
    mark: '우리말', tag: 'ko', how: '맞는 말을 누르세요.' },
  hanja: { badge: '漢', name: '한자', desc: '낱말 속 한자의 뜻과 소리', tabs: ['game', 'char', 'set'],
    mark: '漢字', tag: 'ko', how: '물음에 맞는 뜻이나 글자를 누르세요.' },
  ja: { badge: 'あ', name: '일본어', desc: '인사말부터 신문 낱말까지 일본어', tabs: ['game', 'vocab', 'set'],
    mark: '日本語', tag: 'ja', how: '일본어를 보고 맞는 말을 누르세요.' },
  zh: { badge: '中', name: '중국어', desc: '인사말부터 신문 낱말까지 중국어', tabs: ['game', 'vocab', 'set'],
    mark: '中文', tag: 'zh-CN', how: '중국어를 보고 맞는 말을 누르세요.' },
  en: { badge: 'A', name: '영어', desc: '간판 말부터 뉴스 낱말까지 영어', tabs: ['game', 'vocab', 'set'],
    mark: 'English', tag: 'en', how: '영어를 보고 맞는 뜻을 누르세요.' },
};
const TAB_NAMES = { game: '놀이', word: '낱말 뜻', spell: '맞춤법', char: '글자', vocab: '낱말', set: '설정' };
const LEVEL_NAMES = ['입문', '초급', '중급', '고급', '특급'];
// 단계는 학교급으로 나누지만, 화면에는 단계 이름만 쓴다 (초등학교, 영유아 같은 말은 쓰지 않는다).
const LEVEL_DESC = { ko: ['소리 흉내, 반대말, 세는 말', '기본 맞춤법, 쉬운 낱말, 속담', '헷갈리는 맞춤법, 관용구, 생활 낱말', '뉴스에 나오는 한자어, 띄어쓰기, 짧은 글 읽기', '비슷한 말 구별, 계약·법률 낱말, 짧은 글 읽기'],
  hanja: ['8·7급: 숫자와 자연, 가족 글자', '6·5급: 학교와 생활 글자', '4급: 생활 낱말과 쉬운 사자성어의 글자', '3급: 신문과 책에서 보는 글자', '2·1급: 드물게 쓰는 글자와 어려운 사자성어'],
  ja: ['JLPT N5 수준: 가족과 몸, 숫자, 인사말', 'JLPT N5·N4 수준: 날마다 쓰는 낱말과 짧은 문장', 'JLPT N3 수준: 생활 낱말과 긴 문장', 'JLPT N2 수준: 뉴스와 안내문, 짧은 글 읽기', 'JLPT N1 수준: 신문과 책의 낱말, 짧은 글 읽기'],
  zh: ['HSK 1급: 가족과 몸, 숫자, 인사말', 'HSK 2·3급: 쉬운 낱말과 짧은 문장', 'HSK 4급: 생활 낱말과 긴 문장', 'HSK 5급: 뉴스와 안내문, 짧은 글 읽기', 'HSK 6급: 신문 낱말과 네 글자 말, 짧은 글 읽기'],
  en: ['가족과 몸, 빛깔, 숫자', '영어 글자, 간판, 기본 낱말 800개 수준', '안내문, 생활 낱말과 긴 문장', '뉴스와 병원·은행, 교과서 낱말, 짧은 글 읽기', '신문과 책의 어려운 낱말, 짧은 글 읽기'] };
const levelName = n => LEVEL_NAMES[n - 1];
const LEVEL_LIST = Array.from({ length: LEVELS }, (_, i) => i + 1);
const SIZES = ['작게', '보통', '크게', '아주 크게'];

const $ = s => document.querySelector(s);
// replaceChildren 은 null 을 "null" 글자로 넣으므로 빈 항목을 걸러서 넣는다
const fill = (node, ...kids) => node.replaceChildren(...kids.filter(k => k != null));
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  for (const k of kids) if (k != null) e.append(k);
  return e;
};

let DICT = [], RULES = [], STORY = {}, CHARS = new Map();
const BANKS = { ko: [], hanja: [], ja: [], zh: [], en: [] };
const VOCAB = { ja: [], zh: [], en: [] };
let prog = store.load();
const commit = p => { prog = p; store.save(prog); };
let LANG = null, TAB = null;
const lp = () => store.langProg(prog, LANG);
const commitLang = next => commit(store.setLangProg(prog, LANG, next));
const setLevel = n => commitLang({ ...lp(), level: n, recent: [] });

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
  document.body.dataset.at = lang || 'home';
  $('#tabs').hidden = !lang;
  $('#title').replaceChildren('말마실', lang ? el('span', { className: 'where', textContent: ` · ${LANGS[lang].name}` }) : '');
  document.querySelectorAll('.panel').forEach(p => { p.hidden = !lang || p.id !== 'tab-' + tab; });
  if (langChanged) G = null;
  if (!lang) { renderHome(); window.scrollTo(0, 0); return; }
  commit({ ...prog, settings: { ...prog.settings, lang, tab } });
  renderTabs();
  if (tab === 'game' && !G) gameHome();
  if (tab === 'char') renderChars();
  if (tab === 'vocab') renderVocab();
  if (tab === 'set') renderSettings();
  window.scrollTo(0, 0);
}

const dueCount = lang => dueQuestions(upTo(BANKS[lang], store.langProg(prog, lang).level), store.langProg(prog, lang).review, today()).length;
function weekBox() {
  const day = today(), on = stampsOn(prog.days, day), done = prog.days.includes(day), { plays } = counts(prog);
  const n = weekDays(prog.days, day).filter(Boolean).length;
  const board = el('div', { className: 'days', ariaLabel: `출석 도장 ${BOARD}칸 가운데 ${on}칸을 찍었어요` },
    ...Array.from({ length: BOARD }, (_, i) => el('span', { className: i < on ? 'on' : '', textContent: i < on ? '✓' : i + 1 })));
  board.setAttribute('role', 'img');
  return el('div', { className: 'week' },
    el('p', { textContent: on === BOARD ? '도장 7개를 다 모으셨어요!' : done ? '오늘 도장을 찍었어요!' : '문제를 풀고 오늘 도장을 찍어요' }),
    board,
    plays ? el('p', { className: 'sum', textContent: `${n ? `이번 주 ${n}일 · ` : ''}지금까지 놀이 ${plays}판` }) : null, lane());
}
// 새로 받은 도장판과 배지를 한 번 축하한다
function rewardBox() {
  const { board, badges } = newRewards(prog);
  if (!board && !badges.length) return null;
  commit({ ...prog, won: counts(prog) });
  return el('div', { className: 'reward', id: 'reward' },
    el('p', { textContent: board ? '축하합니다! 도장 7개를 다 모으셨어요.' : '축하합니다!' }),
    badges.length ? el('div', { className: 'medals' }, ...badges.map(b => el('div', {}, medal(b), el('b', { textContent: b.name })))) : null,
    badges.length ? el('p', { className: 'note', textContent: '새 배지를 받으셨어요. 설정에서 다시 볼 수 있어요.' }) : null);
}
function badgeList() {
  const now = counts(prog), unit = { days: ['도장', '개'], plays: ['놀이', '판'] };
  const next = Object.entries(unit).map(([k, [name, u]]) => { const b = nextBadge(k, now); return b && `${name} ${b.at - now[k]}${u}`; }).filter(Boolean);
  return [el('h2', { className: 'sub', textContent: '내 도장과 배지' }),
    el('p', { id: 'stamps', textContent: `도장 ${now.days}개 · 놀이 ${now.plays}판` }),
    el('div', { className: 'medals', id: 'badges' }, ...BADGES.map(b => { const got = hasBadge(b, now); return el('div', { className: got ? 'got' : '' }, medal(b, got), el('b', { textContent: b.name }), el('span', { className: 'note', textContent: got ? '받았어요' : '아직' })); })),
    el('p', { className: 'note', textContent: next.length ? `다음 배지까지 ${next.join(', ')} 남았어요. 하루 쉬어도 도장은 그대로 있어요.` : '배지를 모두 받으셨어요!' })];
}
function renderHome() {
  $('#home').replaceChildren(
    weekBox(),
    el('p', { className: 'lead', textContent: '무엇을 공부할까요?' }),
    ...Object.entries(LANGS).map(([k, L]) => {
      const due = dueCount(k);
      const b = el('button', { className: 'lang', type: 'button', onclick: () => go(k, 'game', true) },
        el('i', { className: 'badge', textContent: L.badge, ariaHidden: 'true' }),
        el('span', { className: 'lname' }, el('b', { textContent: L.name }), due ? el('em', { className: 'due', textContent: `복습 ${due}개` }) : null, el('span', { textContent: L.desc })), icon('next'));
      b.dataset.lang = k;
      return b;
    }));
}

function renderTabs() {
  const tabs = LANGS[LANG].tabs;
  const nav = $('#tabs');
  nav.style.gridTemplateColumns = `repeat(${tabs.length},minmax(0,1fr))`;
  nav.replaceChildren(...tabs.map(t => {
    const b = el('button', { type: 'button', onclick: () => go(LANG, t) }, icon(t), TAB_NAMES[t]);
    b.setAttribute('role', 'tab');
    b.dataset.tab = t;
    b.setAttribute('aria-selected', String(t === TAB));
    return b;
  }));
}

const sayBtn = text => canSpeak ? el('button', { className: 'say', type: 'button', ariaLabel: '소리로 듣기', onclick: () => speak(text) }, icon('say')) : null;
// 다른 나라 말 듣기: 이 기기에 그 나라 목소리가 있을 때만
const sayLangBtn = (text, voice) => canSpeakLang(voice) ? el('button', { className: 'say', type: 'button', ariaLabel: '소리로 듣기', onclick: () => speak(text, { lang: voice, rate: 0.8 }) }, icon('say')) : null;

// ---------- 놀이 ----------
let G = null;
const game = $('#tab-game');
// 처음 들어온 언어: 단계를 한 번 고른다
function askLevel() {
  game.replaceChildren(el('div', { className: 'hero', id: 'lvAsk' },
    el('div', { className: 'ox', textContent: LANGS[LANG].mark, lang: LANGS[LANG].tag }),
    el('p', { textContent: lp().game.plays ? '단계를 새로 나눴어요. 어디부터 할까요?' : '어디부터 할까요?' }),
    ...LEVEL_NAMES.map((t, i) => el('button', { className: 'big' + (i ? ' alt' : ''), type: 'button', textContent: t, onclick: () => { setLevel(i + 1); gameHome(); } })),
    el('p', { className: 'note', textContent: '나중에 설정에서 언제든 바꿀 수 있어요.' })));
}
function gameHome() {
  G = null;
  if (!lp().level) { askLevel(); return; }
  const L = LANGS[LANG], g = lp().game, due = dueCount(LANG);
  fill(game, el('div', { className: 'hero' },
    el('div', { className: 'ox', textContent: L.mark, lang: L.tag }),
    el('button', { className: 'chip lvnow', type: 'button', textContent: `${levelName(lp().level)} 단계 · 바꾸기`, onclick: () => go(LANG, 'set') }),
    el('p', { textContent: L.how }),
    el('p', { className: 'note', textContent: `지금까지 ${g.correct}문제 맞히셨어요` }),
    due ? el('p', { className: 'duenote', textContent: `오늘 복습할 문제가 ${due}개 있어요` }) : null,
    ...allDone(),
    countButtons(),
    el('button', { className: 'big', id: 'gStart', textContent: `${L.name} 놀이 시작`, onclick: startRound })));
}
// 한 판에 풀 문제 수: 5, 10, 15, 20 (모든 언어에 함께 쓰고 기억한다)
const roundSize = () => (COUNTS.includes(prog.settings.count) ? prog.settings.count : ROUND);
function countButtons() {
  const bar = el('div', { className: 'lvbar count', id: 'gCount', role: 'group', ariaLabel: '한 판에 풀 문제 수' }, ...COUNTS.map(n => {
    const b = el('button', { type: 'button', textContent: `${n}문제`, onclick: () => {
      commit({ ...prog, settings: { ...prog.settings, count: n } });
      bar.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    } });
    b.setAttribute('aria-pressed', String(n === roundSize()));
    return b;
  }));
  return bar;
}
// 그 단계의 새 문제를 다 풀었을 때: 알리고 다음 단계를 권한다
function allDone() {
  const lv = lp().level;
  if (newLeft(BANKS[LANG], lp(), lv)) return [];
  return [el('p', { className: 'duenote', id: 'allDone', textContent: '이 단계의 새 문제를 다 푸셨어요! 이제는 푼 지 오래된 문제부터 복습해요.' }),
    lv < LEVELS ? el('button', { className: 'big alt', id: 'gUp', type: 'button', textContent: `${levelName(lv + 1)} 단계로 가기`, onclick: () => { setLevel(lv + 1); gameHome(); } }) : null].filter(Boolean);
}
function startRound() {
  const qs = pickRound(BANKS[LANG], lp(), Math.random, mixFor(LANG, lp().level), today(), lp().level, roundSize());
  commitLang(recordRoundStart(lp()));
  G = { qs, i: 0, score: 0, res: [] };
  showQ();
}
// 듣기 문제는 그 나라 목소리가 있을 때만 소리로 내고, 없으면 글로 보여 준다
// 소리가 안 나는 것을 알았거나(MUTE), 설정에서 껐으면 글로 푼다
const MUTE = new Set();
const earOn = () => prog.settings.ear !== false;
const byEar = q => q.listen && earOn() && !MUTE.has(q.voice) && canSpeakLang(q.voice);
// 긴 낱말이 중간에 끊기지 않게, 가장 긴 낱말의 글자 수(대문자와 가나·한자는 더 넓다)로 글자 크기의 위쪽을 정한다
const CJK = /^[ぁ-んァ-ヶー々\p{Script=Han}]{5,10}$/u;
const fit = (b, text) => {
  const n = CJK.test(text) ? text.length * 1.65 : Math.max(...text.split(/[^A-Za-z]+/).map(w => w.length * (w === w.toUpperCase() ? 1.2 : 1)));
  if (n > 6) { b.classList.add('fit'); b.style.setProperty('--n', n); }
  return b;
};
const wordBox = (q, main, hint) => el('div', { className: 'gword' + (q.passage ? ' text' : main.length > 8 ? ' long' : '') }, q.passage ? el('b', { textContent: main, lang: q.tag }) : fit(el('b', { textContent: main, lang: q.tag }), main), hint ? el('span', { textContent: hint }) : null);
function listenBox(q) {
  // 글자로 바꿔 푼다. 앱을 다시 열 때까지 이 언어의 듣기 문제는 모두 글자로 낸다
  const toText = note => {
    if (!box.isConnected) return;
    MUTE.add(q.voice); hush();
    box.replaceWith(...[note ? el('p', { className: 'note', id: 'gMute', textContent: note }) : null, wordBox(q, q.main)].filter(Boolean));
    game.querySelector('.gq').textContent = q.ask || q.q;
  };
  const play = () => speak(q.say, { lang: q.voice, rate: 0.8, onFail: () => toText('소리가 나오지 않아 글자로 바꿨어요.') });
  const box = el('div', { className: 'gword ear' },
    el('button', { className: 'big', id: 'gListen', type: 'button', onclick: play }, icon('say'), '다시 듣기'),
    el('button', { className: 'big alt', id: 'gRead', type: 'button', textContent: '안 들려요, 글자로 풀기', onclick: () => toText('') }));
  play();
  return box;
}
function showQ() {
  hush();
  const q = G.qs[G.i], ear = byEar(q);
  const dots = el('span', { className: 'dots' }, ...G.qs.map((_, k) => el('i', { className: G.res[k] === true ? 'o' : G.res[k] === false ? 'x' : k === G.i ? 'now' : '' })));
  const box = q.parts ? orderBox(q) : el('div', { className: 'opts' + (q.glyph ? ' glyphs' : '') },
    ...q.opts.map(o => el('button', { className: 'opt', textContent: o, lang: q.glyph ? 'ko-Hani' : q.foreign ? q.tag : '', onclick: () => pick(o, box) })));
  // 두 번째 복습부터: 보기를 가리고 먼저 떠올리게 한다
  const think = q.recall ? el('div', { className: 'think' },
    el('p', { textContent: '답을 먼저 속으로 떠올려 보세요.' }),
    el('button', { className: 'big', id: 'gShow', textContent: '답 고르기', onclick: () => { think.remove(); box.hidden = false; } })) : null;
  box.hidden = !!think;
  window.scrollTo(0, 0);
  fill(game,
    el('div', { className: 'gtop' }, el('span', { textContent: `${G.i + 1} / ${G.qs.length}${q.review ? ' · 복습' : ''}` }), dots),
    ear ? listenBox(q) : q.main ? wordBox(q, q.main, q.lv === 1 ? q.hint : '') : null, // 발음은 입문에서만 미리 보인다
    el('div', { className: 'gq', textContent: ear ? '잘 듣고, 무슨 뜻인지 고르세요.' : q.ask || q.q }),
    think, box, el('div', { id: 'gAfter' }));
}
// 순서 맞추기: 아래 조각을 누르면 위로 올라가고, 위의 조각을 누르면 내려온다
function orderBox(q) {
  const small = t => (LANG === 'en' && t === q.parts[0] && !/^I\b/.test(t) ? t[0].toLowerCase() + t.slice(1) : t); // 첫 글자가 커서 답이 보이지 않게
  const placed = [];
  const line = el('div', { className: 'oline', id: 'oLine', ariaLive: 'polite' }), pool = el('div', { className: 'opool', id: 'oPool' });
  const done = el('button', { className: 'big', id: 'oDone', type: 'button', textContent: '다 했어요', onclick: () => {
    const ok = orderOk(q, placed.map(i => q.opts[i]));
    line.classList.add(ok ? 'right' : 'wrong');
    done.remove(); pool.remove();
    line.querySelectorAll('button').forEach(b => { b.disabled = true; });
    answered(ok);
  } });
  const tile = (i, onclick) => el('button', { className: 'tile', type: 'button', textContent: small(q.opts[i]), lang: q.tag, onclick });
  const draw = () => {
    fill(line, ...(placed.length ? placed.map(i => tile(i, () => { placed.splice(placed.indexOf(i), 1); draw(); })) : [el('span', { className: 'note', textContent: '아래 말을 차례대로 누르세요.' })]));
    fill(pool, ...q.opts.map((_, i) => i).filter(i => !placed.includes(i)).map(i => tile(i, () => { placed.push(i); draw(); })));
    done.disabled = placed.length < q.opts.length;
  };
  draw();
  return el('div', { className: 'order' }, line, pool, done);
}
function pick(choice, box) {
  const q = G.qs[G.i];
  box.querySelectorAll('.opt').forEach(b => {
    b.disabled = true;
    if (b.textContent === q.right) b.classList.add('right'); else if (b.textContent === choice) b.classList.add('wrong');
  });
  answered(choice === q.right);
}
function answered(ok) {
  const q = G.qs[G.i];
  G.res[G.i] = ok; if (ok) G.score++;
  commitLang(recordAnswer(lp(), q, ok, today()));
  commit({ ...prog, days: addDay(prog.days, today()) });
  // 답한 뒤에는 온전한 글과 발음을 보여 준다
  const word = game.querySelector('.gword');
  if (word && q.lv > 1) word.replaceWith(wordBox(q, q.full || q.main, q.hint));
  const full = q.passage ? '글 듣기' : q.say ? q.say : q.q.includes('___') ? q.q.replace(/_{2,}/, q.right) : `${q.q} ${q.right}`;
  const res = el('div', { className: 'res ' + (ok ? 'good' : 'bad') },
    el('b', { textContent: ok ? ['맞았어요!', '정답이에요!', '잘하셨어요!'][G.i % 3] : '아깝네요!' }),
    el('span', { textContent: (ok ? '' : q.parts ? '맞는 순서: ' : `맞는 말은 '${q.right}'예요. `) + (q.why || '') }));
  const foreign = q.voice && q.voice !== 'ko-KR', shown = q.passage ? '글 듣기' : q.full || q.main;
  const listenRow = foreign ? (canSpeakLang(q.voice) ? el('div', { className: 'ex' }, el('span', { textContent: shown, lang: q.passage ? 'ko' : q.tag }), sayLangBtn(q.say, q.voice)) : null)
    : canSpeak ? el('div', { className: 'ex' }, el('span', { textContent: full }), sayBtn(q.passage ? q.say : full)) : null;
  const last = G.i + 1 >= G.qs.length;
  const next = el('button', { className: 'big', textContent: last ? '결과 보기' : '다음 문제', onclick: () => { G.i++; last ? endRound() : showQ(); } });
  fill($('#gAfter'), res, storyBox(q.ch), listenRow, next);
  next.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function endRound() {
  commitLang(recordRoundEnd(lp(), G.score, G.qs.length));
  const n = G.qs.length, score = G.score;
  G = null;
  // 최근 3판을 보고 단계를 권한다. 저절로 바꾸지 않고, 한 번 물었으면 다시 3판을 모은다.
  const up = suggestLevel(lp().level, lp().recent, LANG), to = lp().level + up;
  if (up) commitLang({ ...lp(), recent: [] });
  const ask = up ? el('div', { className: 'think', id: 'lvUp' },
    el('p', { textContent: up > 0 ? `아주 잘하고 계세요! '${levelName(to)}' 단계로 가 볼까요?` : `조금 쉬운 '${levelName(to)}' 단계로 가 볼까요?` }),
    el('button', { className: 'big', type: 'button', textContent: `${levelName(to)} 단계로 가기`, onclick: () => { setLevel(to); gameHome(); } }),
    el('button', { className: 'big alt', type: 'button', textContent: '그냥 있을래요', onclick: () => ask.remove() })) : null;
  window.scrollTo(0, 0);
  fill(game, rewardBox(), ask, el('div', { className: 'hero' },
    el('div', { className: 'ox score', textContent: `${score} / ${n}` }),
    el('p', { textContent: cheer(score, n) }),
    el('button', { className: 'big', id: 'gAgain', textContent: '한 판 더', onclick: startRound }),
    el('button', { className: 'big alt', textContent: '처음으로', onclick: gameHome })));
}

// ---------- 우리말: 낱말 뜻 ----------
// 한자를 한 글자씩: 큰 글자, 뜻과 소리, 같은 글자가 든 다른 낱말
function hanjaRows(d) {
  const parts = d.p.split('+').map(x => x.trim());
  return el('div', { className: 'hj' }, ...[...d.h].map((ch, i) => {
    const others = DICT.filter(x => x.h.includes(ch) && x.w !== d.w).slice(0, 4).map(x => x.w);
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
    d.h ? hanjaRows(d) : el('p', { textContent: d.mixed ? '한자말과 우리말이 섞인 낱말이에요.' : '순우리말이에요.' }),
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
  // 주제는 네모 칸, 고른 주제의 낱말은 아래 상자 안 둥근 버튼 (모양이 달라 헷갈리지 않게)
  $('#cats').replaceChildren(...cats.map(c => el('button', { className: 'cat', type: 'button', textContent: c, onclick: e => {
    document.querySelectorAll('#cats .cat').forEach(x => x.setAttribute('aria-pressed', String(x === e.currentTarget)));
    const words = DICT.filter(d => d.c === c);
    const box = $('#catWords');
    box.hidden = false;
    // 낱말이 많은 주제는 30개씩 보여 준다
    let from = 0;
    const chips = el('div', { className: 'chips' }), more = el('button', { className: 'big alt', id: 'catMore', textContent: '낱말 더 보기' });
    const show = more.onclick = () => {
      chips.append(...words.slice(from, from + 30).map(d => el('button', { className: 'chip', textContent: d.w, onclick: () => { $('#wordInp').value = d.w; lookup(d.w); window.scrollTo({ top: 0, behavior: 'smooth' }); } })));
      from += 30;
      more.hidden = from >= words.length;
    };
    box.replaceChildren(
      el('p', { className: 'cathead', textContent: `'${c}' 낱말 ${words.length}개 · 눌러서 뜻 보기` }), chips, more);
    show();
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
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
    out.replaceChildren(el('div', { className: 'card' }, el('p', { className: 'ok', textContent: '자주 틀리는 말은 보이지 않아요.' })));
  } else {
    out.replaceChildren(el('div', { className: 'card' },
      el('p', { className: 'ok', textContent: '잘 쓰셨어요. 몇 군데만 고쳤어요.' }),
      el('p', {}, el('b', { textContent: '고친 글' })),
      el('div', { className: 'ex' }, el('span', { textContent: fixed }), sayBtn(fixed)),
      el('p', {}, el('b', { textContent: '고친 곳' })),
      el('ul', { className: 'list' }, ...found.slice(0, 10).map(f => el('li', {},
        el('span', { className: 'fix', textContent: f.from }), ' → ', el('span', { className: 'ok', textContent: f.to }), el('br'), f.why)))));
  }
  out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};

// ---------- 단계별 목록: 지금 단계를 먼저 보이고, 버튼으로 다른 단계도 본다 ----------
function levelButtons(id, now, pick, levels = LEVEL_LIST) {
  const bar = el('div', { className: 'lvbar', id, role: 'group', ariaLabel: '단계 고르기' }, ...levels.map(n => {
    const b = el('button', { type: 'button', textContent: levelName(n), onclick: () => {
      bar.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      pick(n);
    } });
    b.setAttribute('aria-pressed', String(n === now));
    return b;
  }));
  return bar;
}
function byLevel(all, draw, noun) {
  const head = el('h2', { className: 'sub' }), out = el('div');
  const show = n => { const list = all.filter(x => x.lv === n); head.textContent = `${levelName(n)} ${list.every(x => x.t) ? '문장' : list.some(x => x.t === '문장') ? '낱말과 문장' : list.some(x => x.t) ? '낱말과 표현' : noun} ${list.length}개`; out.replaceChildren(...draw(list, n)); };
  const levels = LEVEL_LIST.filter(n => all.some(x => x.lv === n));
  const now = Math.min(lp().level || 1, levels[levels.length - 1]);
  show(now);
  return [levelButtons('lvList', now, show, levels), head, out];
}

// ---------- 한자: 글자 ----------
// 글자 이야기: 글자가 어떻게 만들어졌는지 한두 줄. 근거가 약한 글자는 없다 (docs/decisions/0014)
const storyBox = ch => (STORY[ch] ? el('p', { className: 'story' }, el('b', { textContent: '글자 이야기' }), STORY[ch]) : null);
function charCard(c) {
  return el('div', { className: 'card' },
    el('div', { className: 'hjrow' },
      el('span', { className: 'hjch large', textContent: c.ch, lang: 'ko-Hani' }),
      el('div', {}, ...c.readings.map(r => el('b', { className: 'reading', textContent: r })), c.alt ? el('span', { className: 'note', textContent: `다른 뜻과 소리: ${c.alt}` }) : null)),
    ...[storyBox(c.ch)].filter(Boolean),
    c.extra.length || c.words.length ? el('p', {}, el('b', { textContent: '이 글자가 든 낱말' })) : null,
    el('ul', { className: 'list' }, ...c.extra.map(x => el('li', {}, el('b', { textContent: x }))), ...c.words.map(w => {
      const d = DICT.find(x => x.w === w);
      return el('li', {}, el('b', { textContent: `${w}(${d.h})` }), ` — ${d.m}`);
    })),
    el('div', { className: 'ex' }, el('span', { textContent: c.readings.join(', ') }), sayBtn(`${c.readings.join(', ')}. ${[...c.extra.map(x => x.replace(/\(.*/, '')), ...c.words].join(', ')}`)));
}
// 입력에 든 한자를 찾고, 없으면 낱말(결제)로 찾아 그 낱말의 한자를 보여 준다
function findChars(text) {
  const direct = [...new Set([...text].filter(ch => CHARS.has(ch)))];
  if (direct.length) return direct.map(ch => CHARS.get(ch));
  const words = findWords(DICT, text).filter(d => d.h).map(d => d.h);
  // 사전에 없으면 글자마다 적어 둔 예시 낱말(휴가(休暇))에서 찾는다
  if (!words.length) for (const c of CHARS.values()) for (const x of c.extra) if (x.startsWith(`${text}(`)) words.push(x.slice(text.length + 1, -1));
  return [...new Set(words.flatMap(h => [...h]))].filter(ch => CHARS.has(ch)).map(ch => CHARS.get(ch));
}
function showChars(list, query) {
  const out = $('#charOut');
  out.replaceChildren(...(list.length ? list.map(charCard)
    : [el('div', { className: 'card' }, el('p', { textContent: `'${query}'에 든 한자를 아직 찾을 수 없어요. 아래 글자를 눌러 보세요.` }))]));
  out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function renderChars() {
  const box = $('#tab-char');
  const inp = el('input', { id: 'charInp', type: 'search', autocomplete: 'off', placeholder: '예: 결제 또는 決', enterKeyHint: 'search' });
  const form = el('form', { id: 'charForm', className: 'ask' },
    el('label', { htmlFor: 'charInp', className: 'lbl', textContent: '궁금한 한자나 낱말' }),
    el('div', { className: 'row' }, inp, el('button', { className: 'go', textContent: '찾기' })));
  form.onsubmit = e => { e.preventDefault(); const v = inp.value.trim(); if (v) showChars(findChars(v), v); inp.blur(); };
  const all = [...CHARS.values()];
  box.replaceChildren(form, el('div', { id: 'charOut', ariaLive: 'polite' }),
    ...byLevel(all, list => [el('div', { className: 'hjgrid' }, ...list.map(c => el('button', { className: 'hjbtn', type: 'button', textContent: c.ch, lang: 'ko-Hani',
      ariaLabel: c.readings.join(', '), onclick: () => { inp.value = c.ch; showChars([c], c.ch); window.scrollTo({ top: 0, behavior: 'smooth' }); } })))], '글자'));
}

// ---------- 일본어·중국어·영어: 낱말 ----------
function vocabCard(v) {
  const and = v.w && topic(v.w) === '은' ? '과' : '와';
  return el('div', { className: 'card' },
    el('div', { className: 'vhead' },
      el('div', {}, fit(el('b', { className: 'vmain' + (v.main.length > 8 ? ' long' : ''), textContent: v.main, lang: v.tag }), v.main), el('span', { className: 'vko', textContent: v.ko }),
        v.sub ? el('span', { className: 'note', textContent: v.sub, lang: v.tag }) : null),
      sayLangBtn(v.say, VOICE[v.lang])),
    el('p', {}, el('b', { textContent: '뜻: ' }), v.m),
    v.at ? el('p', { className: 'note', textContent: `보는 곳: ${v.at}` }) : null,
    v.w ? el('p', { className: v.same ? '' : 'differ', textContent: v.same ? `한국어 '${v.w}(${v.h})'${and} 뜻이 같아요.` : `한국어 '${v.w}(${v.h})'${and} 뜻이 달라요. 한국어로는 '${v.koM}'이라는 뜻이에요.` }) : null);
}
// 낱말이 많은 주제는 60개씩 펼친다
const MORE = 60;
function vocabGrid(list, draw) {
  const box = el('div'), grid = el('div', { className: 'vgrid' + (list.some(v => v.t === '문장') ? ' wide' : '') });
  const more = el('button', { className: 'big alt more', type: 'button' });
  const add = () => {
    const from = grid.childElementCount, kids = list.slice(from, from + MORE).map(draw), left = list.length - from - kids.length;
    grid.append(...kids);
    if (left) more.textContent = `더 보기 (${left}개 남음)`; else more.remove();
    if (from) kids[0].focus();
  };
  box.append(grid, more);
  more.onclick = add; add();
  return [box];
}
function renderVocab() {
  const box = $('#tab-vocab'), list = VOCAB[LANG];
  const out = el('div', { id: 'vocabOut', ariaLive: 'polite' });
  const inp = el('input', { id: 'vocabInp', type: 'search', autocomplete: 'off', placeholder: LANG === 'en' ? '예: OPEN 또는 오픈' : '예: 학교', enterKeyHint: 'search' });
  const show = (vs, text) => {
    out.replaceChildren(...(vs.length ? vs.map(vocabCard) : [el('div', { className: 'card' }, el('p', { textContent: `'${text}'은(는) 아직 없는 낱말이에요. 아래에서 골라 보세요.` }))]));
  };
  const form = el('form', { id: 'vocabForm', className: 'ask' },
    el('label', { htmlFor: 'vocabInp', className: 'lbl', textContent: '궁금한 낱말' }),
    el('div', { className: 'row' }, inp, el('button', { className: 'go', textContent: '찾기' })));
  form.onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (t) show(findVocab(list, t), t); inp.blur(); };
  box.replaceChildren(form, out, ...byLevel(list, part => [...new Set(part.map(v => v.c))].flatMap(c => [
    el('h2', { className: 'sub', textContent: c }),
    ...vocabGrid(part.filter(v => v.c === c), v => el('button', { className: 'vbtn' + (/[a-z]{9}|[A-Z]{8}/.test(v.main) || (CJK.test(v.main) && v.main.length > 5) ? ' full' : ''), type: 'button',
      onclick: () => { inp.value = v.w || v.main; show([v]); window.scrollTo({ top: 0, behavior: 'smooth' }); } },
      fit(el('b', { textContent: v.main, lang: v.tag }), v.main), el('span', { textContent: v.w || (v.t ? v.m : v.letter ? v.ko : firstSense(v.m)) })))]), '낱말'));
}

// ---------- 말로 입력 ----------
$('#back').prepend(icon('back'));
document.querySelectorAll('[data-mic]').forEach(b => {
  b.prepend(icon('mic'));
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
const link = (textContent, href) => el('a', { textContent, href, target: '_blank', rel: 'noopener' });
function renderSettings() {
  const L = LANGS[LANG], { game: g, review } = lp(), day = today();
  const again = BANKS[LANG].filter(q => review[q.q]).sort((a, b) => daysBetween(review[b.q].due, review[a.q].due));
  const when = due => { const n = daysBetween(day, due); return n <= 0 ? '오늘' : n === 1 ? '내일' : `${n}일 뒤`; };
  const reset = el('button', { className: 'big alt', id: 'reset', textContent: '모든 기록 지우기' });
  reset.onclick = () => {
    if (reset.dataset.sure) { commit({ ...store.load({ getItem: () => null }), settings: prog.settings }); renderSettings(); return; }
    reset.dataset.sure = '1'; reset.textContent = '정말 지울까요? 한 번 더 누르면 지워져요';
  };
  const size = prog.settings.size;
  const hasEar = BANKS[LANG].some(q => q.listen);
  fill($('#tab-set'),
    el('h2', { className: 'sub first', textContent: '글자 크기' }),
    el('div', { className: 'size', role: 'group', ariaLabel: '글자 크기' },
      el('button', { id: 'sizeDown', type: 'button', textContent: '가−', ariaLabel: '글자 작게', disabled: size <= 0, onclick: () => { setSize(size - 1); renderSettings(); } }),
      el('b', { id: 'sizeNow', textContent: SIZES[size] }),
      el('button', { id: 'sizeUp', type: 'button', textContent: '가+', ariaLabel: '글자 크게', disabled: size >= 3, onclick: () => { setSize(size + 1); renderSettings(); } })),
    hasEar ? el('h2', { className: 'sub', textContent: '듣기 문제' }) : null,
    hasEar ? el('div', { className: 'lvbar', id: 'earSet', role: 'group', ariaLabel: '듣기 문제' }, ...[[true, '소리로'], [false, '글자로']].map(([on, t]) => {
      const b = el('button', { type: 'button', textContent: t, onclick: () => { if (on) MUTE.clear(); commit({ ...prog, settings: { ...prog.settings, ear: on } }); renderSettings(); } });
      b.setAttribute('aria-pressed', String(on === earOn()));
      return b;
    })) : null,
    hasEar ? el('p', { className: 'note', textContent: !earOn() ? '듣기 문제를 글자로 보여 드려요.' : canSpeakLang(BANKS[LANG].find(q => q.listen).voice) ? '소리가 나오지 않으면 저절로 글자로 바뀌어요.' : `이 기기에는 ${L.name} 목소리가 없어서 글자로 보여 드려요.` }) : null,
    el('h2', { className: 'sub', textContent: `${L.name} 단계` }),
    levelButtons('lvSet', lp().level, n => { setLevel(n); G = null; renderSettings(); }),
    lp().level ? el('p', { className: 'note', id: 'lvDesc', textContent: `${levelName(lp().level)}: ${LEVEL_DESC[LANG][lp().level - 1]}` }) : null,
    el('h2', { className: 'sub', textContent: `${L.name} 기록` }),
    el('div', { className: 'stat' },
      el('div', {}, el('b', { textContent: g.plays }), '놀이한 판'),
      el('div', {}, el('b', { textContent: g.correct }), '맞힌 문제'),
      el('div', {}, el('b', { textContent: g.best }), '한 판 최고')),
    ...badgeList(),
    el('h2', { className: 'sub', textContent: `복습할 문제 ${again.length}개` }),
    again.length ? el('ul', { className: 'list', id: 'again' }, ...again.slice(0, 15).map(q => el('li', {},
      el('b', { textContent: q.right }), ` — ${q.why || q.q} `, el('span', { className: 'note', textContent: lp().level && q.lv > lp().level ? `(쉬는 중: ${levelName(q.lv)} 단계)` : `(${when(review[q.q].due)})` })))) : el('p', { className: 'note', textContent: '아직 없어요. 틀린 문제는 1일, 3일, 7일 뒤에 다시 나와요.' }),
    LANG === 'ko' ? el('h2', { className: 'sub', textContent: '찾아본 낱말' }) : null,
    LANG === 'ko' ? (prog.words.length ? el('div', { className: 'chips' }, ...prog.words.slice(0, 30).map(w => el('button', { className: 'chip', textContent: w, onclick: () => { go('ko', 'word'); $('#wordInp').value = w; lookup(w); } }))) : el('p', { className: 'note', textContent: '아직 없어요.' })) : null,
    reset,
    el('h2', { className: 'sub', textContent: '자료 출처' }),
    el('p', { className: 'note' }, '일본어 낱말은 ', link('JMdict', 'https://www.edrdg.org/jmdict/j_jmdict.html'), ' (EDRDG), 중국어 낱말은 ', link('CC-CEDICT', 'https://www.mdbg.net/chinese/dictionary?page=cc-cedict'),
      ' 자료에서 골라 고치고 더했으며, ', link('CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'), ' 조건을 따릅니다. 단계는 ', link('교육부 영어과 교육과정의 기본 어휘 목록', 'https://www.goe.go.kr/resource/old/BBSMSTR_000000030136/BBS_202307111028067791.pdf'), ', ', link('국립국어원 「한국어 학습용 어휘 목록」', 'https://www.korean.go.kr/front_eng/down/down_02V.do?etc_seq=70'), '(공공누리 제1유형)과 ',
      link('HSK 낱말 목록', 'https://github.com/drkameleon/complete-hsk-vocabulary'), '(MIT)을, 일본어의 단계는 Jonathan Waller의 JLPT 낱말 목록을 정리한 ', link('yomitan-jlpt-vocab', 'https://github.com/stephenmk/yomitan-jlpt-vocab'), '(CC BY-SA 4.0)을 참고해 나누었습니다. 영어 특급 낱말은 Octanove Labs의 ', link('C1/C2 어휘 목록', 'https://github.com/openlanguageprofiles/olp-en-cefrj'), '(CC BY-SA 4.0)에서 골랐습니다. JLPT는 공식 낱말 목록이 없습니다. 한자의 급수는 ', link('hanja-grade-dataset', 'https://github.com/rycont/hanja-grade-dataset'), '을 참고했고, 뜻은 ', link('libhangul', 'https://github.com/libhangul/libhangul'), '의 한자 자료를 바탕으로 다듬었습니다(', link('사용 조건', 'licenses.txt'), '). 표현과 문장, 속담 풀이는 말마실에서 직접 썼습니다. 글자 이야기는 ', link('《설문해자》', 'https://github.com/shuowenjiezi/shuowen'), '와 ', link('Make Me a Hanzi', 'https://github.com/skishore/makemeahanzi'), '의 풀이가 서로 맞는 글자만 우리말로 새로 썼습니다.'));
}

// ---------- 시작 ----------
async function boot() {
  applySize();
  $('#ver').textContent = '버전 ' + VERSION;
  $('#spellNote').textContent = '';
  const get = n => fetch(`data/${n}.json`).then(r => r.json());
  const [dict, bank, hanja, story, sayings, reading, ja, zh, en, zhWords, jaWords, enWords, dictWords] = await Promise.all(['dict', 'game-bank', 'hanja', 'hanja-story', 'sayings', 'reading', 'ja', 'zh', 'en', 'zh-words', 'ja-words', 'en-words', 'dict-words'].map(get));
  STORY = story;
  CHARS = new Map(allChars(dict, hanja).map(c => [c.ch, c]));
  DICT = withDict(dict, dictWords, CHARS);
  BANKS.ko = [...bank.filter(q => q.kind !== '한자'), ...makeWordQuestions(DICT, bank), ...makeSayingQuestions(sayings), ...makeReadingQuestions('ko', reading.ko)];
  BANKS.hanja = hanjaBank(dict, hanja, sayings);
  for (const [k, data] of Object.entries({ ja: withWords(ja, jaWords, 'ja'), zh: withWords(zh, zhWords), en: withWords(en, enWords, 'en') })) {
    VOCAB[k] = vocab(k, data, dict);
    BANKS[k] = [...makeLangQuestions(VOCAB[k]), ...makeReadingQuestions(k, reading[k])];
  }
  RULES = compileRules(await get('spell-rules'));
  $('#spellNote').textContent = `자주 틀리는 말 ${RULES.length}가지를 확인해요. 모든 맞춤법을 검사하지는 못해요.`;
  renderCats();
  onVoices(() => { if (TAB === 'vocab' && !$('#vocabOut').childElementCount) renderVocab(); });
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
