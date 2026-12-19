// 휴대폰·브라우저에 기본으로 있는 음성 기능 (읽어 주기, 말로 입력)

const synth = globalThis.speechSynthesis;
const Recog = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

export const canSpeak = !!synth && typeof globalThis.SpeechSynthesisUtterance === 'function';
export const canListen = !!Recog;

function koVoice() {
  const vs = synth ? synth.getVoices() : [];
  return vs.find(v => /^ko(-|_|$)/i.test(v.lang)) || null;
}

export function speak(text, { rate = 0.9 } = {}) {
  if (!canSpeak || !text) return false;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(String(text).replace(/_{2,}/g, ' 무엇 '));
  u.lang = 'ko-KR';
  u.rate = rate;
  const v = koVoice();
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
