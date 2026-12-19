// 기록 저장: 이 기기의 브라우저 저장소에만 둔다 (서버 없음, 로그인 없음)

const KEY = 'malmasil:v1';

export const EMPTY = Object.freeze({
  game: { plays: 0, correct: 0, total: 0, best: 0 },
  missed: [], seen: [], words: [],
  settings: { size: 1 },
});

export function load(storage = globalThis.localStorage) {
  try {
    const raw = storage && storage.getItem(KEY);
    if (!raw) return structuredClone(EMPTY);
    const p = JSON.parse(raw);
    return { ...structuredClone(EMPTY), ...p, settings: { ...EMPTY.settings, ...(p.settings || {}) } };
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

export function addWord(prog, word) {
  const w = String(word).trim().slice(0, 30);
  if (!w) return prog;
  return { ...prog, words: [w, ...(prog.words || []).filter(x => x !== w)].slice(0, 100) };
}
