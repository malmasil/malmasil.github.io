// 일본어·중국어·영어: 낱말 목록과 놀이 문제 만들기 (화면과 분리된 순수 함수)
import { similar, topic } from './game.js';

export const VOICE = { ja: 'ja-JP', zh: 'zh-CN', en: 'en-US' };
const FONT = { ja: 'ja', zh: 'zh-Hans', en: 'en' };

// 데이터 파일을 화면과 문제에서 함께 쓰는 모양으로 맞춘다.
// main 그 나라 글자, ko 한글 발음, sub 가나·병음, m 뜻, w/h 한국어 낱말과 한자, same 한국어와 뜻이 같은지
export function vocab(lang, data, dict = []) {
  if (lang === 'en') return data.map(x => ({ lang, tag: FONT.en, main: x.w, ko: x.ko, sub: '', m: x.m, c: x.c, at: x.at, say: x.w.toLowerCase(), same: true }));
  const by = new Map(dict.map(d => [d.w, d]));
  return data.map(x => {
    const d = by.get(x.w);
    return { lang, tag: FONT[lang], main: x.j || x.z, ko: x.ko, sub: x.kana || x.py, m: x.m || d.m, koM: d.m,
      w: x.w, h: d.h, c: d.c, say: x.kana || x.z, same: x.same !== false };
  });
}

const batchim = s => topic(s) === '은';
const choose = (pool, rand) => pool[Math.floor(rand() * pool.length)];
const base = v => ({ main: v.main, tag: v.tag, say: v.say, voice: VOICE[v.lang], auto: true });

export function makeLangQuestions(list, rand = Math.random) {
  const out = [];
  const NAME = { ja: '일본어', zh: '중국어', en: '영어' };
  for (const v of list) {
    const label = `${v.main} (${v.ko})`;
    const ok = o => o !== v && o.m !== v.m && !(v.w && similar(o.w, v.w));
    const near = list.filter(o => ok(o) && o.c === v.c);
    const other = choose(near.length ? near : list.filter(ok), rand);
    const same = v.same ? '' : ` 한국어 '${v.w}'${batchim(v.w) ? '과' : '와'} 뜻이 달라요.`;
    out.push({ ...base(v), kind: '뜻', hint: v.ko,
      q: `${NAME[v.lang]} ${label}: 무슨 뜻일까요?`,
      ask: v.at ? `${v.at}에서 봤어요. 무슨 뜻일까요?` : '무슨 뜻일까요?',
      right: v.m, wrong: v.same ? other.m : v.koM,
      why: `${label}: ${v.m}.${v.w && v.same ? ` 한국어 '${v.w}'${batchim(v.w) ? '과' : '와'} 뜻이 같아요.` : same}` });
    if (v.lang === 'ja') {
      const reads = list.filter(o => o.ko !== v.ko);
      const len = reads.filter(o => o.ko.length === v.ko.length);
      out.push({ ...base(v), kind: '읽기', hint: '',
        q: `일본어 ${v.main} (${v.w}): 어떻게 읽을까요?`,
        ask: `한국어로 '${v.w}'예요. 일본어로 어떻게 읽을까요?`.replace(/'예요/, batchim(v.w) ? "'이에요" : "'예요"),
        right: v.ko, wrong: choose(len.length ? len : reads, rand).ko,
        why: `${v.main}: ${v.sub}, ${v.ko}.` });
    }
  }
  // 중국어: 한국어와 뜻이 같을까? (다른 말 전부 + 같은 말을 같은 수만큼, 늘 같은 낱말로)
  const diff = list.filter(v => v.lang === 'zh' && !v.same);
  const sameAll = list.filter(v => v.lang === 'zh' && v.same && v.w !== '신분증');
  const every = Math.max(1, Math.floor(sameAll.length / Math.max(1, diff.length)));
  const some = sameAll.filter((_, i) => i % every === 0).slice(0, diff.length);
  for (const v of [...diff, ...some]) {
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
