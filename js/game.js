// 놀이 "맞는 말 고르기": 문제 고르기와 기록 계산 (화면과 분리된 순수 함수)
// 기록(prog)은 언어 하나의 기록 {game, review, seen} 이다 (store.langProg)
import { dueQuestions, reviewAnswer } from './review.js';

export const ROUND = 5;

function shuffle(a, rand = Math.random) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

// 한 판 구성 (언어별): 한쪽 문제가 모자라면 다른 쪽으로 채움
export const MIXES = { ko: { 맞춤법: 3, 낱말: 2 }, hanja: { 한자: 5 }, ja: { 뜻: 3, 읽기: 2 }, zh: { 뜻: 4, 비교: 1 }, en: { 뜻: 5 } };
export const MIX = MIXES.ko;
const AGAIN = 3; // 한 판에 내는 복습 문제 최대 개수 (새 문제가 없으면 더 낸다)

// 한 판 문제 고르기: 복습할 때가 된 문제 최대 3개 + 종류별로 아직 안 푼 문제.
// 새 문제가 모자라면 복습을 더 내고, 그래도 모자란 종류는 처음부터 다시 낸다 (resetSeen: 잊을 문제 목록).
// 두 번째 복습부터는 recall: 보기를 가리고 먼저 떠올리게 한다.
export function pickRound(bank, prog, rand = Math.random, mix = MIX, day = '9999-12-31') {
  const seen = new Set(prog.seen || []);
  const review = prog.review || {};
  const due = dueQuestions(bank, review, day);
  const picked = due.slice(0, AGAIN);
  const resetSeen = [];
  const left = () => ROUND - picked.length;
  const fresh = pool => shuffle(pool.filter(q => !seen.has(q.q) && !review[q.q] && !picked.includes(q)), rand);
  const kindOf = k => bank.filter(q => q.kind === k);
  const lack = {};
  for (const k of Object.keys(mix)) {
    const n = Math.min(mix[k] - picked.filter(q => q.kind === k).length, left());
    if (n <= 0) continue;
    const got = fresh(kindOf(k)).slice(0, n);
    picked.push(...got);
    lack[k] = n - got.length;
  }
  picked.push(...due.filter(q => !picked.includes(q)).slice(0, left()));
  const again = (pool, n) => { // 다 푼 종류를 처음부터. 복습 날짜를 기다리는 문제는 되도록 뒤로
    if (n <= 0) return;
    for (const q of pool) if (seen.has(q.q)) resetSeen.push(q.q);
    const rest = shuffle(pool.filter(q => !picked.includes(q)), rand);
    picked.push(...[...rest.filter(q => !review[q.q]), ...rest.filter(q => review[q.q])].slice(0, n));
  };
  for (const k of Object.keys(lack)) again(kindOf(k), Math.min(lack[k], left()));
  picked.push(...fresh(bank).slice(0, left()));
  again(bank, left());
  const isDue = new Set(due);
  const qs = shuffle(picked, rand).map(q => ({ ...q, flip: rand() < 0.5, review: isDue.has(q), recall: isDue.has(q) && review[q.q].step >= 1 }));
  return { qs, resetSeen };
}

// 뜻이 비슷해서 서로의 틀린 보기로 쓰면 안 되는 낱말들
const SIMILAR = [
  '결제 납부 상환 송금 입금 이체', '결재 승인', '미납 체납 연체', '만기 만료 기한', '예금 적금 입금', '수령 입금 접수 환급', '출금 이체 송금 대출',
  '할부 일시불', '원금 잔액', '담보 보증', '발급 제출 접수', '첨부 기재', '해지 해약 무효', '등본 초본', '대리인 위임', '서명 날인 인감 명의', '양도 증여 상속',
  '보류 반려', '공지 회신', '요청 문의', '유의 감안 배려 양해 역지사지', '의논 상의', '처방 투약 복용', '공복 금식', '진료 진찰 처방 외래', '안부 문안',
  '참석 하객', '축의금 부의', '부고 별세 고인 향년 조문 발인', '명일 익일', '일체 일절', '재고 감안',
].map(x => x.split(' '));
export const similar = (a, b) => SIMILAR.some(g => g.includes(a) && g.includes(b));

// 받침이 있으면 '은', 없으면 '는'
export function topic(word) {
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
    const ok = o => o !== d && o.m !== d.m && !o.m.includes(stem(d.w)) && !similar(o.w, d.w);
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

// 사전의 한자 풀이("決 결단할 결 + 濟 건널 제")를 글자별로 모은다.
// readings: 이 글자의 뜻과 소리 (不처럼 낱말에 따라 소리가 다르면 여러 개), words: 이 글자가 든 낱말
export function hanjaChars(dict) {
  const map = new Map();
  for (const d of dict) {
    if (!d.h) continue;
    const parts = d.p.split('+').map(x => x.trim());
    [...d.h].forEach((ch, i) => {
      const m = (parts[i] || '').match(/^(\S)\s+(.+)\s+(\S)$/);
      if (!m || m[1] !== ch) return;
      const c = map.get(ch) || { ch, readings: [], words: [] };
      const r = `${m[2]} ${m[3]}`;
      map.set(ch, {
        ch,
        readings: c.readings.includes(r) ? c.readings : [...c.readings, r],
        words: c.words.includes(d.w) ? c.words : [...c.words, d.w],
      });
    });
  }
  return [...map.values()];
}

// 한자 글자로 "무슨 글자일까요?" 문제를 만든다. 소리가 하나뿐인 글자만 쓴다.
// 틀린 보기는 되도록 같은 낱말의 다른 글자(결제의 '濟')에서, 없으면 다른 글자에서 고른다.
// 소리나 뜻이 정답과 같은 글자는 틀린 보기로 쓰지 않는다.
export function makeHanjaQuestions(dict, rand = Math.random) {
  const chars = hanjaChars(dict).filter(c => c.readings.length === 1);
  const byCh = new Map(chars.map(c => [c.ch, c]));
  const eum = r => r.slice(-1), hun = r => r.slice(0, -2);
  const out = [];
  for (const c of chars) {
    const r = c.readings[0];
    const ok = o => o !== c && eum(o.readings[0]) !== eum(r) && hun(o.readings[0]) !== hun(r);
    const word = dict.find(d => d.w === c.words[0]);
    const sib = [...word.h].map(x => byCh.get(x)).filter(o => o && ok(o));
    const pool = sib.length ? sib : chars.filter(ok);
    if (!pool.length) continue;
    const other = pool[Math.floor(rand() * pool.length)];
    out.push({
      q: `${word.w}(${word.h})의 '${c.ch}'${topic(eum(r))} 무슨 글자일까요?`,
      right: r, wrong: other.readings[0],
      why: `${c.ch}(${r}): ${c.words.slice(0, 4).join(', ')}에 들어 있어요.`,
      say: `${r}. ${c.words.slice(0, 4).join(', ')}`, // 듣기: 한자 없이 한글로만
      kind: '한자', auto: true,
    });
  }
  return out;
}

// 한 문제를 풀었을 때 기록을 새로 만든다 (원래 기록은 바꾸지 않음)
export function recordAnswer(prog, q, ok, day) {
  const g = prog.game || { plays: 0, correct: 0, total: 0, best: 0 };
  return {
    ...prog,
    game: { ...g, correct: g.correct + (ok ? 1 : 0), total: g.total + 1 },
    seen: [...(prog.seen || []).filter(x => x !== q.q), q.q].slice(-500),
    review: reviewAnswer(prog.review, q, ok, day),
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
