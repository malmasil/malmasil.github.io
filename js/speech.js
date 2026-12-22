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

export function speak(text, { rate = 0.9, lang = 'ko-KR' } = {}) {
  if (!canSpeak || !text) return false;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(String(text).replace(/_{2,}/g, ' 무엇 '));
  u.lang = lang;
  u.rate = rate;
  const v = voiceFor(lang);
  if (v) u.voice = v;
  synth.speak(u);
  return true;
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
