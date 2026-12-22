// 출석 도장과 배지. 연속이 아니라 모은 날수로 센다: 하루 빠져도 도장은 남는다 (docs/decisions/0010)
export const BOARD = 7;
export const BADGES = Object.freeze([
  ...[7, 30, 100].map(at => Object.freeze({ kind: 'days', at, name: `도장 ${at}개` })),
  ...[10, 50, 100].map(at => Object.freeze({ kind: 'plays', at, name: `놀이 ${at}판` })),
]);

// 지금까지 모은 도장(공부한 날)과 놀이한 판 (모든 언어를 합쳐서)
export const counts = prog => ({
  days: (prog.days || []).length,
  plays: Object.values(prog.langs || {}).reduce((n, l) => n + ((l.game || {}).plays || 0), 0),
});

// 도장판에 찍힌 칸 수. 다 찬 판은 그날 하루 보여 주고, 다음 날부터 새 판이다
export function stampsOn(days = [], day) {
  const n = days.length % BOARD;
  return n || (days.includes(day) ? BOARD : 0);
}

export const hasBadge = (badge, now) => now[badge.kind] >= badge.at;
export const nextBadge = (kind, now) => BADGES.find(b => b.kind === kind && !hasBadge(b, now));

// 아직 축하하지 않은 것. won: 마지막으로 축하했을 때의 도장과 판 수
export function newRewards(prog) {
  const now = counts(prog), won = { days: 0, plays: 0, ...(prog.won || {}) };
  return {
    board: Math.floor(now.days / BOARD) > Math.floor(won.days / BOARD),
    badges: BADGES.filter(b => hasBadge(b, now) && !hasBadge(b, won)),
  };
}
