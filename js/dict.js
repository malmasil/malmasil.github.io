// 낱말 사전: 입력한 말에서 낱말을 찾아 돌려준다 (AI 없음)

// "공복이 무슨 뜻이야?", "결재와 결제" 같은 질문을 낱말만 남기고 정리한다
export function cleanQuery(q) {
  return String(q)
    .replace(/[?？!.'"‘’“”]/g, '')
    .replace(/(의|은|는|이|가)?\s*(뜻|의미)(이|은|는|을)?.*$/, '')
    .replace(/(이|가)?\s*(뭐|무엇|무슨).*$/, '')
    .trim();
}

function findOne(dict, text) {
  const t = text.replace(/\s+/g, '');
  if (!t) return null;
  return dict.find(d =>
    d.w === t ||
    d.w === t.replace(/하다$/, '') ||
    d.w.replace(/하다$/, '') === t ||
    (d.h && d.h === t)
  ) || null;
}

// 찾은 낱말 목록을 돌려준다. 두 낱말 비교("결재와 결제")도 지원한다.
export function findWords(dict, query) {
  const clean = cleanQuery(query);
  const one = findOne(dict, clean);
  if (one) return [one];
  const parts = clean.split(/\s*(?:와|과|랑|하고|,|\/|vs|VS)\s*/).filter(Boolean);
  if (parts.length > 1) return parts.map(p => findOne(dict, p)).filter(Boolean);
  return [];
}

// 사전에 없을 때 보여 줄 비슷한 낱말 (첫 글자가 겹치는 것 우선)
export function suggest(dict, query, n = 6) {
  const t = cleanQuery(query).replace(/\s+/g, '');
  const near = t ? dict.filter(d => d.w.includes(t[0]) || t.includes(d.w[0])) : [];
  const pool = near.length ? near : dict;
  return pool.slice(0, n).map(d => d.w);
}

export function categories(dict) {
  return [...new Set(dict.map(d => d.c))];
}
