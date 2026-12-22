// 간격 복습과 공부한 날 (화면과 분리된 순수 함수). 날짜는 'YYYY-MM-DD' 글자이고, 오늘은 인자로 받는다.
// review: { [문제 q]: { step, due, right } } — 틀린 문제만 들어 있다.

export const STEPS = [1, 3, 7]; // 며칠 뒤에 다시 낼지. 끝까지 이어서 맞히면 졸업

export function today(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const utc = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const addDays = (s, n) => new Date(utc(s) + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);

// 복습할 때가 된 문제를 오래된 것부터
export function dueQuestions(bank, review = {}, day) {
  return bank.filter(q => review[q.q] && review[q.q].due <= day)
    .sort((a, b) => (review[a.q].due < review[b.q].due ? -1 : review[a.q].due > review[b.q].due ? 1 : 0));
}

// 답한 뒤의 복습 목록 (새 객체)
export function reviewAnswer(review = {}, q, ok, day) {
  const { [q.q]: old, ...rest } = review;
  if (!ok) return { ...rest, [q.q]: { step: 0, due: addDays(day, STEPS[0]), right: q.right } };
  if (!old) return review;
  if (old.due > day) return review; // 아직 때가 아닌데 맞힌 것은 치지 않는다
  const step = old.step + 1;
  return step >= STEPS.length ? rest : { ...rest, [q.q]: { ...old, step, due: addDays(day, STEPS[step]) } };
}

// 단계: 최근 3판 점수로 다음(+1)이나 쉬운(-1) 단계를 권할지. 보기가 둘이라 찍어도 반은 맞으므로 기준을 높게 둔다.
export const LEVELS = 3;
export function suggestLevel(level, recent = []) {
  if (recent.length < 3) return 0;
  const sum = recent.reduce((a, b) => a + b, 0);
  return sum >= 13 && level < LEVELS ? 1 : sum <= 8 && level > 1 ? -1 : 0;
}

export function addDay(days = [], day) {
  return days.includes(day) ? days : [...days, day].sort().slice(-60);
}

// 이번 주(월~일)에 공부한 날: [월, 화, …, 일] 참/거짓
export function weekDays(days = [], day) {
  const monday = addDays(day, -((new Date(utc(day)).getUTCDay() + 6) % 7));
  return [0, 1, 2, 3, 4, 5, 6].map(i => days.includes(addDays(monday, i)));
}
