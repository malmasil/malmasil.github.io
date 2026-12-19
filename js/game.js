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

// 한 판 문제 고르기: 틀린 문제 최대 2개 + 아직 안 푼 문제. 다 풀었으면 처음부터.
export function pickRound(bank, prog, rand = Math.random) {
  const seen = new Set(prog.seen || []);
  const missed = new Set((prog.missed || []).map(m => m.right));
  const again = shuffle(bank.filter(q => missed.has(q.right)), rand).slice(0, 2);
  let fresh = shuffle(bank.filter(q => !seen.has(q.q) && !again.includes(q)), rand);
  let resetSeen = false;
  if (fresh.length < ROUND - again.length) {
    fresh = shuffle(bank.filter(q => !again.includes(q)), rand);
    resetSeen = true;
  }
  const qs = shuffle([...again, ...fresh.slice(0, ROUND - again.length)], rand)
    .map(q => ({ ...q, flip: rand() < 0.5 }));
  return { qs, resetSeen };
}

// 한 문제를 풀었을 때 기록을 새로 만든다 (원래 기록은 바꾸지 않음)
export function recordAnswer(prog, q, ok) {
  const g = prog.game || { plays: 0, correct: 0, total: 0, best: 0 };
  const missed = (prog.missed || []).filter(m => m.right !== q.right);
  return {
    ...prog,
    game: { ...g, correct: g.correct + (ok ? 1 : 0), total: g.total + 1 },
    seen: [...(prog.seen || []).filter(x => x !== q.q), q.q].slice(-200),
    missed: ok ? missed : [{ q: q.q, right: q.right }, ...missed].slice(0, 15),
  };
}

export function recordRoundStart(prog, resetSeen) {
  const g = prog.game || { plays: 0, correct: 0, total: 0, best: 0 };
  return { ...prog, seen: resetSeen ? [] : (prog.seen || []), game: { ...g, plays: g.plays + 1 } };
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
