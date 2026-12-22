// 기록 저장: 이 기기의 브라우저 저장소에만 둔다 (서버 없음, 로그인 없음)

const KEY = 'malmasil:v1';

// 언어 하나의 놀이 기록
const LANG_EMPTY = Object.freeze({
  game: Object.freeze({ plays: 0, correct: 0, total: 0, best: 0 }),
  missed: Object.freeze([]), seen: Object.freeze([]),
});

// langs: { ko: {game, missed, seen}, hanja: {...} }, words: 찾아본 낱말,
// settings: { size, lang(마지막 언어), tab(마지막 탭) }
export const EMPTY = Object.freeze({
  langs: Object.freeze({}), words: Object.freeze([]),
  settings: Object.freeze({ size: 1 }),
});

export function load(storage = globalThis.localStorage) {
  try {
    const raw = storage && storage.getItem(KEY);
    if (!raw) return structuredClone(EMPTY);
    const p = JSON.parse(raw);
    const langs = { ...(p.langs || {}) };
    // 언어를 나누기 전의 기록(맨 위 game/missed/seen)은 우리말 기록으로 옮긴다
    if (p.game && !langs.ko) langs.ko = { game: p.game, missed: p.missed || [], seen: p.seen || [] };
    return { langs, words: p.words || [], settings: { ...EMPTY.settings, ...(p.settings || {}) } };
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
  return { missed: [], seen: [], ...l, game: { ...LANG_EMPTY.game, ...(l.game || {}) } };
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
