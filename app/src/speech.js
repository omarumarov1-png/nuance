// Device text-to-speech (no audio files): picks the best English voice for the chosen accent.
import { getState } from "./store";
let voices = [];
const load = () => { voices = (window.speechSynthesis && speechSynthesis.getVoices()) || []; };
if (typeof window !== "undefined" && window.speechSynthesis) { load(); speechSynthesis.onvoiceschanged = load; }
const RANK = [/premium|enhanced|natural|neural/i, /google/i, /daniel|serena|kate|oliver|samantha|alex|ava|zoe|evan/i];
function pick(lang) {
  const c = voices.filter((v) => v.lang.replace("_", "-").startsWith(lang));
  const pool = c.length ? c : voices.filter((v) => v.lang.startsWith("en"));
  for (const r of RANK) { const v = pool.find((x) => r.test(x.name)); if (v) return v; }
  return pool[0];
}
export const canSpeak = () => typeof window !== "undefined" && !!window.speechSynthesis;
export function say(text, { onEnd, rate } = {}) {
  if (!canSpeak()) { onEnd && onEnd(); return; }
  const s = getState().settings;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\[\[|\]\]/g, ""));
  const v = pick(s.accent); if (v) u.voice = v;
  u.lang = s.accent; u.rate = rate || s.rate;
  if (onEnd) { u.onend = onEnd; u.onerror = onEnd; }
  speechSynthesis.speak(u);
}
export const hush = () => canSpeak() && speechSynthesis.cancel();
