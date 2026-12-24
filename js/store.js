// 기록 저장: 이 기기의 브라우저 저장소에만 둔다 (서버 없음, 로그인 없음)

import { today } from './review.js';

const KEY = 'malmasil:v1';
const STAGE = 3; // 단계를 나누는 기준의 번호. 2: 학교급 (docs/decisions/0009), 3: 한자만 급수로 (0015)

// 언어 하나의 놀이 기록
const LANG_EMPTY = Object.freeze({
  game: Object.freeze({ plays: 0, correct: 0, total: 0, best: 0 }),
  review: Object.freeze({}), seen: Object.freeze([]),
});

// langs: { ko: {game, review, seen, level 고른 단계, recent 최근 3판 점수}, hanja: {...} }, words: 찾아본 낱말, days: 공부한 날짜(도장),
// won: 마지막으로 축하한 도장과 판 수 (reward.js),
// stage: 단계 기준의 번호, settings: { size, lang(마지막 언어), tab(마지막 탭) }
export const EMPTY = Object.freeze({
  langs: Object.freeze({}), words: Object.freeze([]), days: Object.freeze([]), won: Object.freeze({ days: 0, plays: 0 }),
  settings: Object.freeze({ size: 1 }), stage: STAGE,
});

// 예전의 틀린 문제 목록(missed)은 오늘 복습할 문제로 옮긴다
function upgrade({ missed, ...l }, day) {
  if (!missed) return l;
  const old = Object.fromEntries(missed.map(m => [m.q, { step: 0, due: day, right: m.right }]));
  return { ...l, review: { ...old, ...(l.review || {}) } };
}

export function load(storage = globalThis.localStorage, day = today()) {
  try {
    const raw = storage && storage.getItem(KEY);
    if (!raw) return structuredClone(EMPTY);
    const p = JSON.parse(raw);
    const langs = { ...(p.langs || {}) };
    // 언어를 나누기 전의 기록(맨 위 game/missed/seen)은 우리말 기록으로 옮긴다
    if (p.game && !langs.ko) langs.ko = { game: p.game, missed: p.missed || [], seen: p.seen || [] };
    for (const k of Object.keys(langs)) langs[k] = upgrade(langs[k], day);
    // 단계의 기준이 바뀌었으면 시작 단계를 다시 고르게 한다. 점수와 복습 기록은 그대로 둔다
    const changed = p.stage === 2 ? ['hanja'] : Object.keys(langs); // 2에서 3으로는 한자만 바뀌었다
    if (p.stage !== STAGE) for (const k of changed.filter(k => langs[k])) { const { level, recent, ...rest } = langs[k]; langs[k] = rest; }
    return { stage: STAGE, langs, words: p.words || [], days: p.days || [], won: { ...EMPTY.won, ...(p.won || {}) }, settings: { ...EMPTY.settings, ...(p.settings || {}) } };
  } catch {
    return structuredClone(EMPTY);
  }
}

export function save(prog, storage = globalThis.localStorage) {
  try {
    storage && storage.setItem(KEY, JSON.stringify(prog));
    return true;
  } catch {
    return false;
  }
}

// 언어 하나의 기록 (없으면 빈 기록). 원래 기록은 바꾸지 않는다.
export function langProg(prog, lang) {
  const l = (prog.langs || {})[lang] || {};
  return { review: {}, seen: [], ...l, game: { ...LANG_EMPTY.game, ...(l.game || {}) } };
}

// 언어 하나의 기록을 바꾼 새 기록을 돌려준다
export function setLangProg(prog, lang, lp) {
  return { ...prog, langs: { ...(prog.langs || {}), [lang]: lp } };
}

export function addWord(prog, word) {
  const w = String(word).trim().slice(0, 30);
  if (!w) return prog;
  return { ...prog, words: [w, ...(prog.words || []).filter(x => x !== w)].slice(0, 100) };
}
