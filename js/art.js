// 화면에 쓰는 그림: 아이콘과 홈의 마을 길 (모두 이 파일 안의 고정된 SVG)
const line = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  back: line('<path d="M15 5l-7 7 7 7"/>'),
  next: line('<path d="M9 5l7 7-7 7"/>'),
  game: line('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.2 9.5"/>'),
  word: line('<path d="M12 6.5C10 5 7 4.5 3.5 4.7v13.6c3.5-.2 6.5.3 8.5 1.8 2-1.5 5-2 8.5-1.800V4.700C17 4.5 14 5 12 6.500zM12 6.500V20"/>'),
  spell: line('<path d="M4 20l1-4.500L16.5 4a2.1 2.1 0 013 0l.5.5a2.1 2.1 0 010 3L8.5 19 4 20zM14 6.500l3.5 3.5"/>'),
  char: line('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 4v16M4 12h16"/>'),
  set: line('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.7"/><circle cx="8" cy="17" r="2.7"/>'),
  say: line('<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500H4z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 010 6M18 6.500a8 8 0 010 11"/>'),
  mic: line('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.500a6.5 6.5 0 0013 0M12 18v3"/>'),
};
ICONS.vocab = ICONS.word;
export function icon(name) {
  const s = document.createElement('span');
  s.className = 'ic';
  s.innerHTML = ICONS[name];
  return s;
}

// 배지: 꽃 모양 테두리 안에 숫자. 도장은 감빛, 놀이는 초록, 아직 못 받은 것은 빈 테두리
export function medal({ kind, at }, got = true) {
  const s = document.createElement('span');
  s.className = `medal ${kind}${got ? '' : ' yet'}`;
  s.setAttribute('aria-hidden', 'true');
  const petals = Array.from({ length: 12 }, (_, i) => `<circle cx="${(50 + 37 * Math.cos(i * Math.PI / 6)).toFixed(1)}" cy="${(50 + 37 * Math.sin(i * Math.PI / 6)).toFixed(1)}" r="11"/>`).join('');
  s.innerHTML = `<svg viewBox="0 0 100 100">${petals}<circle class="in" cx="50" cy="50" r="36"/><text x="50" y="62" text-anchor="middle">${at}</text></svg>`;
  return s;
}

// 마실 가는 길: 해, 언덕, 집 두 채, 감나무, 굽은 길
export function lane() {
  const s = document.createElement('div');
  s.className = 'lane';
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="0 0 400 120" preserveAspectRatio="xMidYMax slice">
<circle cx="318" cy="34" r="19" fill="#ffd08a"/>
<path d="M0 74C60 40 120 44 176 66s120 6 224-22v76H0z" fill="#3c8a69"/>
<path d="M0 94c70-26 150-20 214-6s130 4 186-14v46H0z" fill="#58a881"/>
<path d="M196 120c-8-14 34-18 30-27-3-7-30-8-22-15 6-5 22-6 30-9 4 5-10 7-12 10 10 5 30 8 28 18-2 9-14 13-10 23z" fill="#f7e6c4"/>
<g><path d="M96 74h42v24H96z" fill="#fff4de"/><path d="M122 74h16v24h-16z" fill="#e9d6b4"/><path d="M88 76c8-4 12-10 16-17h26c4 7 8 13 16 17z" fill="#2b4a5a"/><path d="M106 82h9v16h-9z" fill="#8a5a3a"/><path d="M125 82h8v7h-8z" fill="#8a5a3a"/></g>
<g><path d="M268 80h32v19h-32z" fill="#fff4de"/><path d="M288 80h12v19h-12z" fill="#e9d6b4"/><path d="M262 82c6-3 9-8 12-13h20c3 5 6 10 12 13z" fill="#a8492b"/><path d="M276 86h7v13h-7z" fill="#8a5a3a"/></g>
<g><path d="M53 104c2-14 1-24-1-36h6c-1 12 0 22 3 36z" fill="#6b452c"/><path d="M55 34c14-3 26 7 25 19 7 8 0 21-12 20-8 7-22 5-26-3-12 0-17-13-9-20-1-11 10-19 22-16z" fill="#1f6b4b"/><g fill="#f08a3c"><circle cx="45" cy="50" r="4.5"/><circle cx="62" cy="46" r="4.5"/><circle cx="70" cy="61" r="4.5"/><circle cx="53" cy="65" r="4.5"/></g></g>
<path d="M0 110c90-12 240-10 400-2v12H0z" fill="var(--bg)"/></svg>`;
  return s;
}
