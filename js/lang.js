// 일본어·중국어·영어: 낱말 목록과 놀이 문제 만들기 (화면과 분리된 순수 함수)
import { similar, topic, pickWrong, shuffle, CHOICES, AGE } from './game.js';

export const VOICE = { ja: 'ja-JP', zh: 'zh-CN', en: 'en-US' };
const FONT = { ja: 'ja', zh: 'zh-Hans', en: 'en' };

// 표현과 문장(t)에만 있는 것: b 빈칸, bw 빈칸의 틀린 보기, mw 틀린 뜻, parts 순서 맞추기 조각, alt 뜻이 같은 다른 순서
const more = x => (x.t ? { t: x.t, b: x.b, bw: x.bw, mw: x.mw, parts: x.parts, alt: (x.alt || []).map(a => [...a].map(i => x.parts[i])) } : {});

// 급수나 학교급을 따른 낱말(data/zh-words.json, ja-words.json, en-words.json)을 손으로 고른 낱말 뒤에 붙인다 (docs/decisions/0016~0018)
// words: [글자, 병음이나 가나(영어는 없음), 한글 발음, 뜻, 단계, 주제 번호], near: 뜻이 비슷해서 함께 보기로 내면 안 되는 낱말
export const withWords = (rows, { themes, words, near }, lang = 'zh') => {
  const [w, r] = { ja: ['j', 'kana'], zh: ['z', 'py'], en: ['w', 'ko'] }[lang];
  return [...rows, ...words.map(([main, read, ...rest]) => [main, read, ...(lang === 'en' ? [read] : []), ...rest]).map(([main, read, ko, m, lv, c]) => ({ [w]: main, [r]: read, ko, m, lv, c: themes[c], same: true, ...(lv === 1 ? { age: 2 } : {}) }))]
    .map(x => (near[x[w]] ? { ...x, near: [...(x.near || []), ...near[x[w]].split(' ')] } : x));
};

// 데이터 파일을 화면과 문제에서 함께 쓰는 모양으로 맞춘다.
// main 그 나라 글자, ko 한글 발음, sub 가나·병음, m 뜻, w/h 한국어 낱말과 한자, same 한국어와 뜻이 같은지
export function vocab(lang, data, dict = []) {
  if (lang === 'en') return data.map(x => ({ lang, tag: FONT.en, main: x.w, ko: x.ko, sub: '', m: x.m, c: x.c, at: x.at, age: x.age, say: x.t ? x.w : x.w.toLowerCase(), ...more(x), same: true, near: x.near, lv: x.lv, letter: !!x.letter }));
  const by = new Map(dict.map(d => [d.w, d]));
  return data.map(x => { // 중급까지는 뜻이 한국어 낱말 그대로다 (学校 → 학교). 고급은 말마실 사전의 풀이를 쓴다
    const d = by.get(x.w) || {}, plain = x.lv < 4 && x.same !== false;
    return { lang, tag: FONT[lang], main: x.j || x.z, ko: x.ko, sub: x.kana || x.py, m: x.m || (plain ? x.w : d.m) || x.w, koM: x.km || d.m,
      w: x.w, h: x.h || d.h, c: x.c || d.c, say: x.t ? x.j || x.z : x.kana || x.j || x.z, same: x.same !== false, near: x.near, lv: x.lv, age: x.age, ...more(x) };
  });
}

// 뜻을 쉼표로 나눈 조각. 괄호 안 설명은 뺀다: '받다, 거두다 (돈을)' → 받다, 거두다
const senses = m => m.replace(/\([^)]*\)/g, '').split(',').map(x => x.replace(/\s+/g, '')).filter(Boolean);
export const firstSense = m => m.replace(/\s*\([^)]*\)/g, '').split(',')[0].trim();
const inside = (a, b) => a === b || (a.length > 1 && b.includes(a));
const start = (a, b) => a.length > 2 && b.length > 2 && a.slice(0, 2) === b.slice(0, 2); // 무겁다 ~ 무거워지다
const alike = (a, b) => a.some(x => b.some(y => inside(x, y) || inside(y, x) || start(x, y)));
// 틀린 뜻 고르기: 섞어 둔 묶음을 아무 데서나 시작해 차례로 본다 (낱말이 수천 개여도 빠르게)
function walkWrong(pools, ok, n, rand) {
  const out = [];
  for (const pool of pools) for (let i = 0, at = Math.floor(rand() * pool.length); i < pool.length && out.length < n; i++) {
    const o = pool[(at + i) % pool.length];
    if (ok(o) && !out.includes(o.m)) out.push(o.m);
  }
  return out;
}

const batchim = s => topic(s) === '은';
const base = v => ({ src: v.main, main: v.main, tag: v.tag, say: v.say, voice: VOICE[v.lang], auto: true });

// 단계마다 따로 만들어, 틀린 보기도 같은 단계에서 고른다
export const makeLangQuestions = (list, rand = Math.random) =>
  [...new Set(list.map(v => v.lv))].flatMap(lv => [
    ...levelQuestions(list.filter(v => v.lv === lv && !v.t), rand, CHOICES[lv - 1] - 1),
    ...(lv === 1 ? reverseQuestions(list.filter(v => v.lv === 1), rand) : []),
    ...phraseQuestions(list.filter(v => v.lv === lv && v.t === '표현'), rand, CHOICES[lv - 1] - 1),
    ...sentenceQuestions(list.filter(v => v.lv === lv && v.t === '문장'), CHOICES[lv - 1] - 1),
  ].map(q => ({ ...q, lv })));

const NAME = { ja: '일본어', zh: '중국어', en: '영어' };

// 입문: 우리말을 보고 그 나라 말 고르기 (한글 발음을 함께 보여 준다)
const reverseQuestions = (list, rand) => list.map(v => {
  const show = o => `${o.main} (${o.ko})`, ok = list.filter(o => o !== v && !alike(senses(o.m), senses(v.m)) && !(v.near || []).includes(o.main));
  return { ...base(v), kind: AGE[v.age], hint: '', main: '', src: v.main,
    q: `${NAME[v.lang]} 고르기 ${show(v)}: 무엇일까요?`, ask: `'${v.m}' — ${NAME[v.lang]}로 무엇일까요?`, right: show(v), foreign: true,
    wrong: pickWrong(show(v), [ok.filter(o => o.c === v.c), ok].map(p => p.map(show)), 1, rand), why: `${show(v)}: ${v.m}.` };
});

// 초급의 짧은 표현: 뜻 고르기
const phraseQuestions = (list, rand, n) => list.map(v => ({ ...base(v), kind: '표현', hint: v.ko,
  q: `${NAME[v.lang]} ${v.main} (${v.ko}): 무슨 뜻일까요?`, ask: '무슨 뜻일까요?', right: v.m,
  wrong: pickWrong(v.m, [list.filter(o => o.c === v.c), list].map(p => p.map(o => o.m)), n, rand), why: `${v.main} (${v.ko}): ${v.m}.` }));

// 문장: 적어 둔 재료에 따라 문제가 달라진다. 발음은 초급에서만, 답한 뒤에 보여 준다.
// 빈칸(b) → 뜻 + 빈칸(중급은 듣기도), 조각(parts) → 듣기 + 순서, 둘 다 → 네 가지 모두
const sentenceQuestions = (list, n) => list.flatMap(v => {
  const b = { ...base(v), hint: v.lv === 2 ? v.ko : '', why: `${v.main} — ${v.m}` };
  return [
    v.b || !v.parts ? { ...b, kind: '문장', q: `${NAME[v.lang]} 문장 ${v.main}: 무슨 뜻일까요?`, ask: '무슨 뜻일까요?', right: v.m, wrong: v.mw.slice(0, n) } : null,
    v.b ? { ...b, kind: '빈칸', q: `${NAME[v.lang]} 빈칸 ${v.main}: 무엇이 들어갈까요?`, main: v.main.replace(v.b, '____'), full: v.main,
      ask: `'${v.m}' — 이런 뜻이 되게 빈칸에 들어갈 말을 고르세요.`, right: v.b, wrong: v.bw.slice(0, n), foreign: true } : null,
    v.lv === 2 ? null : { ...b, kind: '듣기', listen: true, q: `${NAME[v.lang]} 듣기 ${v.main}: 무슨 뜻일까요?`, ask: '무슨 뜻일까요?', right: v.m, wrong: v.mw.slice(0, n) },
    v.parts ? { ...b, kind: '순서', q: `${NAME[v.lang]} 순서 ${v.main}: 순서대로 눌러 보세요.`, main: '', full: v.main,
      ask: `'${v.m}' — 이런 뜻이 되게 순서대로 누르세요.`, right: v.main, wrong: [], parts: v.parts, alt: v.alt } : null,
  ].filter(Boolean);
});

function levelQuestions(list, rand, n) {
  const out = [], mixed = shuffle(list, rand), parts = new Map(list.map(v => [v, senses(v.m)]));
  const themes = mixed.reduce((m, v) => m.set(v.c, [...(m.get(v.c) || []), v]), new Map());
  for (const v of list) {
    if (v.letter) { // 영어 글자: 이름 고르기
      out.push({ ...base(v), kind: '읽기', hint: '', q: `영어 글자 ${v.main}: 어떻게 읽을까요?`, ask: '이 글자는 어떻게 읽을까요?',
        right: v.ko, wrong: pickWrong(v.ko, [list.filter(o => o.letter).map(o => o.ko)], n, rand), why: `${v.main}: ${v.ko}. 작은 글자는 ${v.main.toLowerCase()}예요.` });
      continue;
    }
    const label = `${v.main} (${v.ko})`;
    const ok = o => o !== v && !o.letter && o.same && !alike(parts.get(o), parts.get(v)) && !(v.near || []).includes(o.main) && !(v.w && similar(o.w, v.w));
    const other = walkWrong([themes.get(v.c), mixed], ok, n, rand);
    const same = v.same ? '' : ` 한국어 '${v.w}'${batchim(v.w) ? '과' : '와'} 뜻이 달라요.`;
    out.push({ ...base(v), kind: v.age ? AGE[v.age] : '뜻', hint: v.ko,
      q: `${NAME[v.lang]} ${label}: 무슨 뜻일까요?`,
      ask: v.at ? `${v.at}에서 봤어요. 무슨 뜻일까요?` : '무슨 뜻일까요?',
      right: v.m, wrong: v.same ? other : [v.koM, ...other.filter(m => m !== v.koM)].slice(0, n),
      why: `${label}: ${v.m}.${v.w && v.same ? ` 한국어 '${v.w}'${batchim(v.w) ? '과' : '와'} 뜻이 같아요.` : same}` });
    if (v.lang === 'ja' && v.w && v.lv > 1) {
      const reads = list.filter(o => o.w && o.ko !== v.ko);
      const len = reads.filter(o => o.ko.length === v.ko.length);
      out.push({ ...base(v), kind: '읽기', hint: '',
        q: `일본어 ${v.main} (${v.w}): 어떻게 읽을까요?`,
        ask: `한국어로 '${v.w}'예요. 일본어로 어떻게 읽을까요?`.replace(/'예요/, batchim(v.w) ? "'이에요" : "'예요"),
        right: v.ko, wrong: pickWrong(v.ko, [len, reads].map(p => p.map(o => o.ko)), n, rand),
        why: `${v.main}: ${v.sub}, ${v.ko}.` });
    }
  }
  // 중국어: 한국어와 뜻이 같을까? (다른 말 전부 + 같은 말을 같은 수만큼, 늘 같은 낱말로)
  const diff = list.filter(v => v.lang === 'zh' && v.w && !v.same);
  const sameAll = list.filter(v => v.lang === 'zh' && v.w && v.same && v.w !== '신분증');
  const every = Math.max(1, Math.floor(sameAll.length / Math.max(1, diff.length)));
  const some = sameAll.filter((_, i) => i % every === 0).slice(0, diff.length);
  for (const v of diff.length ? [...diff, ...some] : []) {
    const and = batchim(v.w) ? '과' : '와';
    out.push({ ...base(v), kind: '비교', hint: v.ko,
      q: `중국어 ${v.main} (${v.ko}): 한국어 '${v.w}'${and} 뜻이 같을까요?`,
      ask: `한국어 '${v.w}'${and} 뜻이 같을까요?`,
      right: v.same ? '뜻이 같아요' : '뜻이 달라요', wrong: v.same ? '뜻이 달라요' : '뜻이 같아요',
      why: `중국어 ${v.main}: ${v.m}.${v.same ? '' : ` 한국어 '${v.w}': ${v.koM}.`}` });
  }
  return out;
}

// 그 나라 글자, 한글 발음, 한국어 낱말, 뜻으로 찾기
export function findVocab(list, text) {
  const t = String(text).trim().toLowerCase().replace(/\s+/g, '');
  if (!t) return [];
  const eq = v => [v.main, v.ko, v.sub, v.w, v.h].filter(Boolean).map(x => x.toLowerCase().replace(/\s+/g, ''));
  const exact = list.filter(v => eq(v).includes(t));
  if (exact.length) return exact;
  const means = list.filter(v => !v.t && senses(v.m).includes(t)); // 뜻이 그대로 맞는 낱말
  return means.length ? means.slice(0, 10) : list.filter(v => eq(v).some(x => x.includes(t)) || v.m.replace(/\s+/g, '').includes(t)).slice(0, 5);
}
