// 놀이 "맞는 말 고르기": 문제 고르기와 기록 계산 (화면과 분리된 순수 함수)
// 기록(prog)은 언어 하나의 기록 {game, review, seen} 이다 (store.langProg)
import { dueQuestions, reviewAnswer } from './review.js';

export const ROUND = 5;

// 단계별 보기 개수(정답 포함): 입문 2, 초급 3, 중급부터 4
export const CHOICES = [2, 3, 4, 4, 4];
const wrongCount = lv => CHOICES[lv - 1] - 1;
export const wrongs = q => [].concat(q.wrong);
// 틀린 보기 n개: 앞쪽 묶음(정답과 가까운 말)부터, 정답과도 서로도 다르게
export function pickWrong(right, pools, n, rand = Math.random) {
  const out = [];
  for (const pool of pools) for (const x of shuffle(pool, rand)) {
    if (out.length >= n) return out;
    if (x !== right && !out.includes(x)) out.push(x);
  }
  return out;
}

function shuffle(a, rand = Math.random) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

// 한 판 구성 (언어별): 한쪽 문제가 모자라면 다른 쪽으로 채움
// 단계 기준은 학교급이다: 1 입문(영아기·유아기), 2 초급(초등), 3 중급(중등), 4 고급(고등), 5 특급(대학 이상)
const KID = { 영아: 2, 유아: 3 }, NEWS = { 글: 1, 문장: 1, 빈칸: 1, 듣기: 1, 순서: 1 };
export const MIXES = {
  ko: { 1: KID, 2: { 맞춤법: 2, 속담: 2, 낱말: 1 }, 3: { 맞춤법: 2, 관용구: 1, 사자성어: 1, 낱말: 1 }, 4: { 낱말: 2, 글: 1, 맞춤법: 1, 사자성어: 1 }, 5: { 구별: 1, 낱말: 1, 글: 1, 맞춤법: 1, 사자성어: 1 } },
  hanja: { 1: KID, 2: { 한자: 3, 거꾸로: 2 }, 3: { 한자: 2, 거꾸로: 2, 성어: 1 }, 4: { 한자: 2, 거꾸로: 2, 성어: 1 }, 5: { 한자: 2, 거꾸로: 1, 성어: 2 } },
  ja: { 1: KID, 2: { 뜻: 1, 읽기: 1, 표현: 1, 문장: 1, 빈칸: 1 }, 3: { '뜻/읽기': 1, 문장: 1, 빈칸: 1, 듣기: 1, 순서: 1 }, 4: { '뜻/읽기': 1, 글: 1, '문장/빈칸': 1, 듣기: 1, 순서: 1 }, 5: NEWS },
  zh: { 1: KID, 2: { 뜻: 2, 표현: 1, 문장: 1, 빈칸: 1 }, 3: { 뜻: 1, '비교/듣기': 1, 문장: 1, 빈칸: 1, 순서: 1 }, 4: { '뜻/비교': 1, 글: 1, '문장/빈칸': 1, 듣기: 1, 순서: 1 }, 5: NEWS },
  en: { 1: KID, 2: { '뜻/읽기': 2, 표현: 1, 문장: 1, 빈칸: 1 }, 3: { 뜻: 1, 문장: 1, 빈칸: 1, 듣기: 1, 순서: 1 }, 4: { 뜻: 1, 글: 1, '문장/빈칸': 1, 듣기: 1, 순서: 1 }, 5: NEWS },
};
// 종류 이름에 '/'가 있으면 그중 아무거나
export const isKind = (k, q) => k.split('/').includes(q.kind);
export const mixFor = (lang, level) => MIXES[lang][level || 1];
export const MIX = MIXES.ko[3];
const AGAIN = 3; // 한 판에 내는 복습 문제 최대 개수 (새 문제가 없으면 더 낸다)

// 아직 안 푼 문제: 푼 적이 없고(seen) 틀려서 복습을 기다리는 것도 아닌 문제
const isNew = prog => { const seen = new Set(prog.seen || []), review = prog.review || {}; return q => !seen.has(q.q) && !review[q.q]; };
export const newLeft = (all, prog, level) => all.filter(q => q.lv === level && isNew(prog)(q)).length;

// 한 판 문제 고르기. 푼 문제는 복습으로만 다시 나온다.
// 1) 복습할 때가 된 틀린 문제 최대 3개  2) 종류별로 아직 안 푼 문제  3) 남은 복습  4) 다른 종류의 안 푼 문제
// 5) 그 단계를 다 풀었으면 푼 지 가장 오래된 문제를 복습으로 (seen은 푼 차례대로 쌓인다)
// 두 번째 복습부터는 recall: 보기를 가리고 먼저 떠올리게 한다.
// level: 새 문제는 이 단계에서만, 복습은 이 단계와 그 아래에서 낸다 (0이면 단계를 가리지 않음).
export function pickRound(all, prog, rand = Math.random, mix = MIX, day = '9999-12-31', level = 0) {
  const bank = level ? all.filter(q => q.lv === level) : all;
  const seen = prog.seen || [], review = prog.review || {};
  const due = dueQuestions(upTo(all, level), review, day);
  const picked = due.slice(0, AGAIN);
  const left = () => ROUND - picked.length;
  // 바로 앞 두 판에 나온 문장·속담·글(src)은 되도록 뒤로 미룬다
  const last = new Set(seen.slice(-ROUND * 2));
  const recent = new Set(all.filter(q => q.src && last.has(q.q)).map(q => q.src));
  const lately = q => (q.src && recent.has(q.src) ? 1 : 0);
  const fresh = shuffle(bank.filter(isNew(prog)), rand).sort((a, b) => lately(a) - lately(b));
  // 같은 문장·속담에서 나온 문제(src)는 한 판에 하나만: 앞 문제가 뒤 문제의 답이 되지 않게
  const add = (pool, n) => {
    let k = 0;
    for (const q of pool) {
      if (k >= n) break;
      if (picked.includes(q) || (q.src && picked.some(p => p.src === q.src))) continue;
      picked.push(q); k++;
    }
  };
  const byKind = pool => { // 한 판 구성에 맞게 채운다
    for (const k of Object.keys(mix)) add(pool.filter(q => isKind(k, q)), Math.min(mix[k] - picked.filter(q => isKind(k, q)).length, left()));
  };
  byKind(fresh);
  add(due, left());
  add(fresh, left());
  const order = new Map(seen.map((q, i) => [q, i]));
  const old = bank.filter(q => order.has(q.q) && !review[q.q]).sort((a, b) => order.get(a.q) - order.get(b.q));
  byKind(old);
  add(old, left());
  add(shuffle(bank, rand), left()); // 거의 다 틀려서 복습을 기다리는 문제뿐일 때
  const isDue = new Set(due), isFresh = isNew(prog);
  return shuffle(picked, rand).map(q => ({ ...q, opts: q.parts ? mixTiles(q.parts, rand) : shuffle([q.right, ...wrongs(q)], rand), review: !isFresh(q), recall: isDue.has(q) && review[q.q].step >= 1 }));
}

// 순서 맞추기 조각을 섞는다 (처음부터 맞는 순서로 놓이지 않게)
export function mixTiles(parts, rand = Math.random) {
  const t = shuffle(parts, rand);
  return t.join('|') === parts.join('|') ? [...t.slice(1), t[0]] : t;
}
// 누른 순서가 맞는지: 뜻이 같은 다른 순서(alt)도 맞다
export const orderOk = (q, tiles) => [q.parts, ...(q.alt || [])].some(p => p.join('|') === tiles.join('|'));

export const upTo = (bank, level) => level ? bank.filter(q => q.lv <= level) : bank;

// 뜻이 비슷해서 서로의 틀린 보기로 쓰면 안 되는 낱말들
const SIMILAR = [
  '결제 납부 상환 송금 입금 이체', '결재 승인', '미납 체납 연체', '만기 만료 기한', '예금 적금 입금', '수령 입금 접수 환급', '출금 이체 송금 대출',
  '할부 일시불', '원금 잔액', '담보 보증', '발급 제출 접수', '첨부 기재', '해지 해약 무효', '등본 초본', '대리인 위임', '서명 날인 인감 명의', '양도 증여 상속',
  '보류 반려', '공지 회신', '요청 문의', '유의 감안 배려 양해 역지사지', '의논 상의', '처방 투약 복용', '공복 금식', '진료 진찰 처방 외래', '안부 문안',
  '참석 하객', '축의금 부의', '부고 별세 고인 향년 조문 발인', '명일 익일', '일체 일절', '재고 감안',
  '학교 대학 학원', '가족 가정 부모 부부', '기분 감정 감동 관심', '운동 수영 등산 야구', '지역 장소 위치 방향 공간', '도로 교통 신호', '질문 문제 시험', '준비 계획', '설명 발표 안내',
  '학습 공부 복습', '건강 신체', '기온 온도 공기', '휴가 휴일 방학 주말', '자료 정보 내용 재료', '방법 규칙 기술', '기계 전기', '미래 내년', '과거 작년 작일', '사고 고장', '검사 수술 치료 진료 진찰',
  '결정 선택', '교류 교환 대화', '국가 외국', '능력 기술 노력', '경험 기억', '간식 과자 식사', '외출 출발', '직업 회사', '손자 손녀', '생활 습관', '주소 장소 지역', '장소 지도', '고객 주인', '계산 가격', '결과 목적 이유', '상자 가구',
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
    const same3 = clean.filter(o => o.lv === d.lv); // 틀린 보기는 같은 단계에서
    if (covered.has(stem(d.w))) continue;
    const q = `'${d.w}'${topic(d.w)} 무슨 뜻일까요?`;
    if (asked.has(q)) continue;
    const ok = o => o !== d && o.m !== d.m && !o.m.includes(stem(d.w)) && !similar(o.w, d.w);
    const same = same3.filter(o => o.c === d.c && ok(o));
    const wrong = pickWrong(d.m, [same, same3.filter(ok), clean.filter(ok)].map(p => p.map(o => o.m)), wrongCount(d.lv), rand);
    if (!wrong.length) continue;
    out.push({
      q, right: d.m, wrong,
      why: `${d.w}${d.h ? `(${d.h})` : ''}: ${d.m}. 예) ${d.e}`,
      kind: '낱말', auto: true, lv: d.lv,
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
export function makeHanjaQuestions(dict, rand = Math.random, levelOf = () => 2) {
  const chars = hanjaChars(dict).filter(c => c.readings.length === 1);
  const byCh = new Map(chars.map(c => [c.ch, c]));
  const eum = r => r.slice(-1), hun = r => r.slice(0, -2);
  const out = [];
  for (const c of chars) {
    const r = c.readings[0];
    const ok = o => o !== c && eum(o.readings[0]) !== eum(r) && hun(o.readings[0]) !== hun(r);
    const word = dict.find(d => d.w === c.words[0]);
    const sib = [...word.h].map(x => byCh.get(x)).filter(o => o && ok(o));
    const wrong = pickWrong(r, [sib, chars.filter(ok)].map(p => p.map(o => o.readings[0])), wrongCount(levelOf(c.ch)), rand);
    if (!wrong.length) continue;
    out.push({
      q: `${word.w}(${word.h})의 '${c.ch}'${topic(eum(r))} 무슨 글자일까요?`,
      ch: c.ch, right: r, wrong, lv: levelOf(c.ch),
      why: `${c.ch}(${r}): ${c.words.slice(0, 4).join(', ')}에 들어 있어요.`,
      say: `${r}. ${c.words.slice(0, 4).join(', ')}`, // 듣기: 한자 없이 한글로만
      kind: '한자', auto: true, src: c.ch,
    });
  }
  return out;
}

// 직접 고른 글자(data/hanja.json 의 basic)로 "무슨 글자일까요?" 문제. age: 1 영아기, 2 유아기 (입문만)
export const AGE = ['', '영아', '유아'];
export function makeBasicHanja(basic, rand = Math.random) {
  const eum = r => r.slice(-1), hun = r => r.slice(0, -2);
  return basic.map(x => {
    const ok = o => o.lv === x.lv && eum(o.r) !== eum(x.r) && hun(o.r) !== hun(x.r);
    const same = basic.filter(ok);
    return {
      q: `'${x.ch}'${topic(eum(x.r))} 무슨 글자일까요?`, ask: '무슨 글자일까요?', main: x.ch, tag: 'ko-Hani', voice: 'ko-KR', hint: '',
      ch: x.ch, right: x.r, wrong: pickWrong(x.r, [same.filter(o => o.c === x.c), same].map(p => p.map(o => o.r)), wrongCount(x.lv), rand),
      why: `${x.ch}(${x.r}): ${x.w}(${x.h})에 들어 있어요.`, say: `${x.r}. ${x.w}`,
      kind: x.age ? AGE[x.age] : '한자', auto: true, lv: x.lv, src: x.ch,
    };
  });
}
// 뜻과 소리를 보고 글자 고르기. 소리가 하나뿐이고 뜻과 소리가 겹치지 않는 글자만 쓴다.
export function makeReverseHanja(chars, rand = Math.random) {
  const eum = r => r.slice(-1), hun = r => r.slice(0, -2);
  const list = chars.filter(c => c.readings.length === 1 && chars.filter(o => o.readings.includes(c.readings[0])).length === 1);
  return list.map(c => {
    const r = c.readings[0], lv = c.lv;
    const ok = o => o !== c && eum(o.readings[0]) !== eum(r) && hun(o.readings[0]) !== hun(r);
    const words = [...c.extra.map(x => x.replace(/\(.*/, '')), ...c.words].slice(0, 4);
    return {
      q: `'${r}'${topic(eum(r))} 어떤 글자일까요?`, ch: c.ch, right: c.ch, glyph: true,
      wrong: pickWrong(c.ch, [list.filter(o => o.lv === c.lv && ok(o)), list.filter(ok)].map(p => p.map(o => o.ch)), wrongCount(lv), rand),
      why: `${c.ch}(${r}): ${words.join(', ')}에 들어 있어요.`, say: `${r}. ${words.join(', ')}`,
      kind: c.age ? AGE[c.age] : '거꾸로', auto: true, lv, src: c.ch,
    };
  });
}
// 사자성어의 빈 글자 채우기: 적어 둔 자리(b)와 다른 한 자리, 성어마다 두 문제
const blanks = x => { const h = [...x.h]; return [x.b, h.findIndex((c, i) => i !== x.b && h.indexOf(c) === h.lastIndexOf(c))].filter(i => i >= 0); };
export function makeIdiomBlanks(sayings, rand = Math.random) {
  const list = sayings.filter(x => x.h);
  const all = list.flatMap(x => [...x.h].map((ch, i) => ({ ch, r: x.p[i] })));
  return list.flatMap(x => blanks(x).map(b => {
    const ch = [...x.h][b], r = x.p[b];
    const pool = all.filter(o => !x.h.includes(o.ch) && o.r.slice(-1) !== r.slice(-1)).map(o => o.ch);
    return {
      q: `사자성어 ${x.h}: ${b + 1}번째 글자는 무엇일까요?`, main: [...x.h].map((c, i) => (i === b ? '□' : c)).join(''), tag: 'ko-Hani', voice: 'ko-KR', hint: '',
      ask: `'${x.m}' — 이런 뜻이 되게 빈칸에 들어갈 글자를 고르세요.`, right: ch, glyph: true, wrong: pickWrong(ch, [pool], 3, rand),
      why: `${x.w}(${x.h}): ${x.m}. ${[...x.h].map((c, i) => `${c} ${x.p[i]}`).join(', ')}.`, say: `${x.w}. ${x.m}`, full: x.h,
      kind: '성어', auto: true, lv: x.lv, src: x.w,
    };
  }));
}
// 짧은 글 읽기 (고급·특급): 글 하나에 질문 둘. 한 판에는 글 하나만 나온다(src)
const READ_IN = { ko: ['ko', 'ko-KR'], ja: ['ja', 'ja-JP'], zh: ['zh-Hans', 'zh-CN'], en: ['en', 'en-US'] };
export const makeReadingQuestions = (lang, rows) => rows.flatMap(x => x.qs.map(y => ({
  q: `글 ${x.id}: ${y.q}`, ask: y.q, main: x.t, passage: true, tag: READ_IN[lang][0], voice: READ_IN[lang][1], say: x.t, hint: '',
  right: y.right, wrong: y.wrong, why: y.why || x.m, kind: '글', auto: true, lv: x.lv, src: x.id })));
// 속담(초급)·관용구(중급)·사자성어(고급·특급): 뜻 고르기와, 뜻을 보고 말 고르기
export function makeSayingQuestions(sayings, rand = Math.random) {
  return sayings.flatMap(x => {
    const ok = sayings.filter(o => o !== x && o.k === x.k && !(x.g && o.g === x.g)); // g: 뜻이 비슷한 것끼리의 묶음
    const base = { why: `${x.w}${x.h ? `(${x.h})` : ''}: ${x.m}.`, say: `${x.w}. ${x.m}`, kind: x.k, auto: true, lv: x.lv, src: x.w };
    const noun = x.k === '관용구' ? '말은' : x.k + (topic(x.k));
    return [
      { ...base, q: `'${x.w}'${topic(x.w)} 무슨 뜻일까요?`, right: x.m, wrong: pickWrong(x.m, [ok.map(o => o.m)], wrongCount(x.lv), rand) },
      { ...base, q: `'${x.m}' — 이런 뜻을 가진 ${noun} 무엇일까요?`, right: x.w, wrong: pickWrong(x.w, [ok.map(o => o.w)], wrongCount(x.lv), rand) },
    ];
  });
}
// 글자의 단계: 직접 고른 글자는 적힌 대로, 사전 글자는 교육용 기초 한자의 고등학교용(high)이면 4,
// 그 1,800자 밖(rare)이면 5, 나머지(중학교용)는 3
export const charLevel = ({ basic, high, rare }) => {
  const own = new Map(basic.map(x => [x.ch, x.lv]));
  return ch => own.get(ch) || (high.includes(ch) ? 4 : rare.includes(ch) ? 5 : 3);
};
// 한자 놀이 전체: 직접 고른 글자 + 사전 낱말 속 글자 + 글자 고르기 + 사자성어
export const hanjaBank = (dict, chars, sayings = [], rand = Math.random) => {
  const level = charLevel(chars);
  return [...makeBasicHanja(chars.basic, rand), ...makeHanjaQuestions(dict, rand, ch => Math.max(2, level(ch))),
    ...makeReverseHanja(allChars(dict, chars), rand), ...makeIdiomBlanks(sayings, rand)];
};
// 글자 탭: 사전 글자에 직접 고른 글자를 합친다
export function allChars(dict, chars) {
  const level = charLevel(chars);
  const map = new Map(chars.basic.map(x => [x.ch, { ch: x.ch, readings: [x.r], words: [], extra: [`${x.w}(${x.h})`], lv: x.lv, age: x.age }]));
  for (const c of hanjaChars(dict)) {
    const b = map.get(c.ch);
    map.set(c.ch, b ? { ...b, words: c.words, readings: [...new Set([...b.readings, ...c.readings])] } : { ...c, extra: [], lv: level(c.ch) });
  }
  return [...map.values()].sort((a, b) => a.lv - b.lv);
}

// 한 문제를 풀었을 때 기록을 새로 만든다 (원래 기록은 바꾸지 않음)
export function recordAnswer(prog, q, ok, day) {
  const g = prog.game || { plays: 0, correct: 0, total: 0, best: 0 };
  return {
    ...prog,
    game: { ...g, correct: g.correct + (ok ? 1 : 0), total: g.total + 1 },
    seen: [...(prog.seen || []).filter(x => x !== q.q), q.q],
    review: reviewAnswer(prog.review, q, ok, day),
  };
}

export function recordRoundStart(prog) {
  const g = prog.game || { plays: 0, correct: 0, total: 0, best: 0 };
  return { ...prog, game: { ...g, plays: g.plays + 1 } };
}

export function recordRoundEnd(prog, score) {
  const g = prog.game || { plays: 0, correct: 0, total: 0, best: 0 };
  return { ...prog, game: { ...g, best: Math.max(g.best, score) }, recent: [...(prog.recent || []), score].slice(-3) };
}

export function cheer(score, n = ROUND) {
  if (score === n) return '모두 맞히셨어요!';
  if (score >= n - 1) return '아주 잘하셨어요!';
  if (score >= n / 2) return '잘하셨어요!';
  return '괜찮아요, 하다 보면 늘어요!';
}
