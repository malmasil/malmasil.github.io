// 놀이 "맞는 말 고르기": 문제 고르기와 기록 계산 (화면과 분리된 순수 함수)

export const ROUND = 5;

function shuffle(a, rand = Math.random) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

// 한 판 구성: 맞춤법 3문제 + 낱말 2문제 (한쪽 문제가 모자라면 다른 쪽으로 채움)
export const MIX = { 맞춤법: 3, 낱말: 2 };
const AGAIN = 2; // 한 판에 다시 내는 틀린 문제 최대 개수

// 한 판 문제 고르기: 틀린 문제 최대 2개 + 종류별로 아직 안 푼 문제.
// 어떤 종류를 다 풀었으면 그 종류만 처음부터 다시 낸다 (resetSeen: 잊을 문제 목록).
export function pickRound(bank, prog, rand = Math.random, mix = MIX) {
  const seen = new Set(prog.seen || []);
  const missed = new Set((prog.missed || []).map(m => m.right));
  const again = shuffle(bank.filter(q => missed.has(q.right)), rand).slice(0, AGAIN);
  const picked = [...again];
  const resetSeen = [];
  const kinds = Object.keys(mix);
  const takeFresh = (pool, n) => {
    if (n <= 0) return;
    let fresh = shuffle(pool.filter(q => !seen.has(q.q) && !picked.includes(q)), rand);
    if (fresh.length < n) {
      for (const q of pool) if (seen.has(q.q)) resetSeen.push(q.q);
      fresh = shuffle(pool.filter(q => !picked.includes(q)), rand);
    }
    picked.push(...fresh.slice(0, n));
  };
  for (const k of kinds) {
    const want = mix[k] - again.filter(q => q.kind === k).length;
    takeFresh(bank.filter(q => q.kind === k), Math.min(want, ROUND - picked.length));
  }
  // 정한 종류 밖의 문제가 있거나 한 종류가 모자라면 나머지로 채운다
  takeFresh(bank, ROUND - picked.length);
  const qs = shuffle(picked.slice(0, ROUND), rand).map(q => ({ ...q, flip: rand() < 0.5 }));
  return { qs, resetSeen };
}

// 받침이 있으면 '은', 없으면 '는'
function topic(word) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? '은' : '는';
}

// 사전 낱말로 "뜻 고르기" 문제를 만든다. 손으로 쓴 낱말 문제가 있는 낱말과
// 뜻풀이에 그 낱말이 그대로 들어 있어 답이 보이는 낱말은 뺀다.
// 틀린 보기는 같은 주제의 다른 낱말 뜻에서 고른다.
export function makeWordQuestions(dict, bank = [], rand = Math.random) {
  const stem = w => w.replace(/하다$/, '');
  const covered = new Set(bank.filter(q => q.kind === '낱말')
    .map(q => (q.q.match(/'(.+?)'/) || [])[1]).filter(Boolean).map(stem));
  const clean = dict.filter(d => d.w && d.m && !d.m.includes(stem(d.w)));
  const asked = new Set(bank.map(q => q.q));
  const out = [];
  for (const d of clean) {
    if (covered.has(stem(d.w))) continue;
    const q = `'${d.w}'${topic(d.w)} 무슨 뜻일까요?`;
    if (asked.has(q)) continue;
    const ok = o => o !== d && o.m !== d.m && !o.m.includes(stem(d.w));
    const same = clean.filter(o => o.c === d.c && ok(o));
    const pool = same.length ? same : clean.filter(ok);
    if (!pool.length) continue;
    const other = pool[Math.floor(rand() * pool.length)];
    out.push({
      q, right: d.m, wrong: other.m,
      why: `${d.w}${d.h ? `(${d.h})` : ''}: ${d.m}. 예) ${d.e}`,
      kind: '낱말', auto: true,
    });
  }
  return out;
}

// 한 문제를 풀었을 때 기록을 새로 만든다 (원래 기록은 바꾸지 않음)
export function recordAnswer(prog, q, ok) {
  const g = prog.game || { plays: 0, correct: 0, total: 0, best: 0 };
  const missed = (prog.missed || []).filter(m => m.right !== q.right);
  return {
    ...prog,
    game: { ...g, correct: g.correct + (ok ? 1 : 0), total: g.total + 1 },
    seen: [...(prog.seen || []).filter(x => x !== q.q), q.q].slice(-500),
    missed: ok ? missed : [{ q: q.q, right: q.right }, ...missed].slice(0, 15),
  };
}

export function recordRoundStart(prog, resetSeen) {
  const g = prog.game || { plays: 0, correct: 0, total: 0, best: 0 };
  // resetSeen: true(전부 잊기) 또는 잊을 문제 목록
  const seen = prog.seen || [];
  const drop = Array.isArray(resetSeen) ? new Set(resetSeen) : null;
  const next = resetSeen === true ? [] : drop ? seen.filter(x => !drop.has(x)) : seen;
  return { ...prog, seen: next, game: { ...g, plays: g.plays + 1 } };
}

export function recordRoundEnd(prog, score) {
  const g = prog.game || { plays: 0, correct: 0, total: 0, best: 0 };
  return { ...prog, game: { ...g, best: Math.max(g.best, score) } };
}

export function cheer(score, n = ROUND) {
  if (score === n) return '모두 맞히셨어요!';
  if (score >= n - 1) return '아주 잘하셨어요!';
  if (score >= n / 2) return '잘하셨어요!';
  return '괜찮아요, 하다 보면 늘어요!';
}
