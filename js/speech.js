// 휴대폰·브라우저에 기본으로 있는 음성 기능 (읽어 주기, 말로 입력)

const synth = globalThis.speechSynthesis;
const Recog = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

export const canSpeak = !!synth && typeof globalThis.SpeechSynthesisUtterance === 'function';
export const canListen = !!Recog;

function voiceFor(lang) {
  const vs = synth ? synth.getVoices() : [];
  const want = lang.toLowerCase(), short = want.slice(0, 2);
  const norm = v => v.lang.toLowerCase().replace('_', '-');
  return vs.find(v => norm(v) === want) || vs.find(v => norm(v).slice(0, 2) === short && !/^zh-(hk|yue)/.test(norm(v))) || null;
}
// 그 언어의 목소리가 이 기기에 있는지 (한국어는 목록이 비어 있어도 읽어 본다)
export const canSpeakLang = lang => canSpeak && !!voiceFor(lang);
// 목소리 목록은 늦게 준비되기도 한다: 처음에 불러 두고, 준비되면 알려 준다
export function onVoices(fn) {
  if (!canSpeak) return;
  synth.getVoices();
  if (synth.addEventListener) synth.addEventListener('voiceschanged', fn);
}

// 소리가 정말 났는지는 기기가 알려 주는 신호로 짐작한다: 시작 신호가 없거나, 오류이거나,
// 시작하자마자 끝나면(목소리 자료가 없는 기기) onFail을 한 번 부른다.
export const START_WAIT = 4000; // 첫 소리는 늦게 나는 기기가 있다
const TOO_SHORT = 120;
let current = null; // 읽는 동안 붙들어 둔다 (놓치면 끝 신호가 오지 않는 브라우저가 있다)
export function speak(text, { rate = 0.9, lang = 'ko-KR', onFail } = {}) {
  if (!canSpeak || !text) return false;
  if (current) { clearTimeout(current.timer); current.done = true; }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(String(text).replace(/_{2,}/g, ' 무엇 '));
  u.lang = lang;
  u.rate = rate;
  const v = voiceFor(lang);
  if (v) u.voice = v;
  const me = current = { u, done: false, timer: 0 };
  const finish = failed => { if (me.done) return; me.done = true; clearTimeout(me.timer); if (failed && onFail) onFail(); };
  let began = 0;
  u.onstart = () => { began = Date.now(); clearTimeout(me.timer); };
  u.onend = () => finish(!began || Date.now() - began < TOO_SHORT);
  u.onerror = e => finish(!e || !['interrupted', 'canceled'].includes(e.error));
  me.timer = setTimeout(() => finish(true), START_WAIT);
  if (synth.resume) synth.resume(); // 멈춘 채로 남아 있는 기기가 있다
  synth.speak(u);
  return true;
}
export function hush() { // 다음 문제로 넘어가면 읽던 것을 멈춘다
  if (current) { clearTimeout(current.timer); current.done = true; current = null; if (canSpeak) synth.cancel(); }
}

// 말로 입력: 들은 말을 돌려준다. 못 들으면 빈 문자열.
export function listen({ onPartial } = {}) {
  return new Promise((resolve, reject) => {
    if (!canListen) return reject(new Error('unsupported'));
    const r = new Recog();
    r.lang = 'ko-KR';
    r.interimResults = true;
    r.maxAlternatives = 1;
    let text = '';
    r.onresult = e => {
      text = Array.from(e.results).map(x => x[0].transcript).join('');
      if (onPartial) onPartial(text);
    };
    r.onerror = e => reject(new Error(e.error || 'error'));
    r.onend = () => resolve(text.trim());
    r.start();
  });
}
