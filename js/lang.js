// 일본어·중국어·영어: 낱말 목록과 놀이 문제 만들기 (화면과 분리된 순수 함수)
import { similar, topic, pickWrong, CHOICES, AGE } from './game.js';

export const VOICE = { ja: 'ja-JP', zh: 'zh-CN', en: 'en-US' };
const FONT = { ja: 'ja', zh: 'zh-Hans', en: 'en' };

// 표현과 문장(t)에만 있는 것: b 빈칸, bw 빈칸의 틀린 보기, mw 틀린 뜻, parts 순서 맞추기 조각, alt 뜻이 같은 다른 순서
const more = x => (x.t ? { t: x.t, b: x.b, bw: x.bw, mw: x.mw, parts: x.parts, alt: (x.alt || []).map(a => [...a].map(i => x.parts[i])) } : {});

// 데이터 파일을 화면과 문제에서 함께 쓰는 모양으로 맞춘다.
// main 그 나라 글자, ko 한글 발음, sub 가나·병음, m 뜻, w/h 한국어 낱말과 한자, same 한국어와 뜻이 같은지
export function vocab(lang, data, dict = []) {
  if (lang === 'en') return data.map(x => ({ lang, tag: FONT.en, main: x.w, ko: x.ko, sub: '', m: x.m, c: x.c, at: x.at, age: x.age, say: x.t ? x.w : x.w.toLowerCase(), ...more(x), same: true, lv: x.lv, letter: !!x.letter }));
  const by = new Map(dict.map(d => [d.w, d]));
  return data.map(x => { // 중급까지는 뜻이 한국어 낱말 그대로다 (学校 → 학교). 고급은 말마실 사전의 풀이를 쓴다
    const d = by.get(x.w) || {}, plain = x.lv < 4 && x.same !== false;
    return { lang, tag: FONT[lang], main: x.j || x.z, ko: x.ko, sub: x.kana || x.py, m: x.m || (plain ? x.w : d.m) || x.w, koM: x.km || d.m,
      w: x.w, h: x.h || d.h, c: x.c || d.c, say: x.t ? x.j || x.z : x.kana || x.j || x.z, same: x.same !== false, lv: x.lv, age: x.age, ...more(x) };
  });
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
  const show = o => `${o.main} (${o.ko})`, ok = list.filter(o => o !== v && o.m !== v.m);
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
  const out = [];
  for (const v of list) {
    if (v.letter) { // 영어 글자: 이름 고르기
      out.push({ ...base(v), kind: '읽기', hint: '', q: `영어 글자 ${v.main}: 어떻게 읽을까요?`, ask: '이 글자는 어떻게 읽을까요?',
        right: v.ko, wrong: pickWrong(v.ko, [list.filter(o => o.letter).map(o => o.ko)], n, rand), why: `${v.main}: ${v.ko}. 작은 글자는 ${v.main.toLowerCase()}예요.` });
      continue;
    }
    const label = `${v.main} (${v.ko})`;
    const ok = o => o !== v && !o.letter && o.same && o.m !== v.m && !(v.w && similar(o.w, v.w));
    const near = list.filter(o => ok(o) && o.c === v.c);
    const other = pickWrong(v.m, [near, list.filter(ok)].map(p => p.map(o => o.m)), n, rand);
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
  return exact.length ? exact : list.filter(v => eq(v).some(x => x.includes(t)) || v.m.replace(/\s+/g, '').includes(t)).slice(0, 5);
}
