// 맞춤법 검사: 자주 틀리는 말 규칙으로 고친다 (AI 없음)

// rules: [[틀린 말 정규식, 바른 말($1 사용 가능), 쉬운 이유], ...]
export function compileRules(rules) {
  return rules.map(([re, to, why]) => ({ re: new RegExp(re, 'g'), to, why }));
}

// 결과: { fixed: 고친 글, found: [{from, to, why}] }
export function checkSpelling(compiled, text) {
  let fixed = String(text);
  const found = [];
  for (const r of compiled) {
    r.re.lastIndex = 0;
    fixed = fixed.replace(r.re, (...m) => {
      const to = r.to.replace(/\$(\d)/g, (_, i) => m[Number(i)] || '');
      if (!found.some(f => f.from === m[0])) found.push({ from: m[0], to, why: r.why });
      return to;
    });
  }
  return { fixed, found };
}
