
let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  try {
    if (!ctx) ctx = new AudioContext();
    return ctx;
  } catch {
    return null;
  }
}

/** Tiny Web Audio synth for board feedback. */
export function playSound(kind: "move" | "capture" | "check" | "win" | "error") {
  const a = ac();
  if (!a) return;
  const tones: Record<string, [number, number][]> = {
    move: [[520, 0.05]],
    capture: [[300, 0.06], [220, 0.06]],
    check: [[880, 0.08], [660, 0.08]],
    win: [[523, 0.12], [659, 0.12], [784, 0.2]],
    error: [[180, 0.12]],
  };
  let t = a.currentTime;
  for (const [freq, dur] of tones[kind]) {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = kind === "move" ? "triangle" : "sine";
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur);
    t += dur;
  }
}

interface VoiceSpec {
  /** m = deeper voices first, f = higher voices first */
  g: "m" | "f";
  pitch: number;
  rate: number;
  /** preferred accents, best first */
  accent: string[];
  /** which of the matching voices on this device to use, so coaches differ */
  slot: number;
}

/** Every coach sounds different: their own pitch, pace, accent and (where the device has several) their own voice. */
const VOICES: Record<string, VoiceSpec> = {
  prof_alder: { g: "m", pitch: 0.78, rate: 0.86, accent: ["en-GB"], slot: 0 },
  barnaby: { g: "m", pitch: 0.92, rate: 1.0, accent: ["en-AU", "en-IE", "en-GB"], slot: 1 },
  pip: { g: "m", pitch: 1.75, rate: 1.2, accent: ["en-US"], slot: 2 },
  king_aldric: { g: "m", pitch: 0.55, rate: 0.8, accent: ["en-GB"], slot: 3 },
  quill: { g: "m", pitch: 1.05, rate: 1.14, accent: ["en-US"], slot: 4 },
  maya: { g: "f", pitch: 1.45, rate: 1.08, accent: ["en-US", "en-GB"], slot: 0 },
  theo: { g: "m", pitch: 1.35, rate: 0.92, accent: ["en-US"], slot: 5 },
  finn: { g: "m", pitch: 1.5, rate: 1.06, accent: ["en-GB", "en-US"], slot: 6 },
  silas: { g: "m", pitch: 0.72, rate: 0.9, accent: ["en-US"], slot: 7 },
  rex: { g: "m", pitch: 1.08, rate: 1.16, accent: ["en-US"], slot: 8 },
  dane: { g: "m", pitch: 0.92, rate: 1.0, accent: ["en-GB", "en-US"], slot: 9 },
  marcus: { g: "m", pitch: 0.62, rate: 0.95, accent: ["en-US"], slot: 10 },
};

const FEMALE = /female|woman|samantha|victoria|karen|moira|tessa|fiona|zira|hazel|susan|aria|jenny|libby|sonia|serena|allison|ava\b|kate|catherine|natasha|joanna|salli|kendra|kimberly|ivy|amy|emma|nicole|olivia|heather|linda|sara|michelle|clara|molly|nancy|jane/i;
const MALE = /\bmale\b|daniel|alex\b|fred|oliver|arthur|david|mark\b|george|guy\b|ryan|thomas|aaron|james|ralph|rishi|gordon|lee\b|reed|eddy|evan|nathan|roger|matthew|joey|justin|brian|eric|christopher|diego|rocko|richard|sean|paul|davis|andrew|steffan|liam|connor|william|tony|jason/i;

/** How natural a voice usually sounds: neural / online / premium voices beat the old robotic ones. */
function quality(v: SpeechSynthesisVoice): number {
  const n = v.name.toLowerCase();
  let q = 0;
  if (/natural|neural|online/.test(n)) q += 6;
  if (/premium|enhanced|siri/.test(n)) q += 5;
  if (/google/.test(n)) q += 3;
  if (/microsoft/.test(n)) q += 1;
  if (/espeak|compact|novelty|bad news|bells|boing|bubbles|cellos|deranged|good news|hysterical|pipe organ|trinoids|whisper|zarvox|albert|junior|kathy|ralph/.test(n)) q -= 8;
  if (!v.localService) q += 1;
  return q;
}

function pickVoice(spec: VoiceSpec): SpeechSynthesisVoice | undefined {
  const all = window.speechSynthesis.getVoices();
  const en = all.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = en.length ? en : all;
  const gendered = pool.filter((v) => (spec.g === "f" ? FEMALE.test(v.name) : MALE.test(v.name) && !FEMALE.test(v.name)));
  const base = (gendered.length ? gendered : pool).filter((v) => quality(v) > -5);
  const usable = base.length ? base : pool;
  const rank = (v: SpeechSynthesisVoice) => {
    const i = spec.accent.findIndex((a) => v.lang.toLowerCase().replace("_", "-").startsWith(a.toLowerCase()));
    return i < 0 ? 99 : i;
  };
  // best-sounding voices first; accent decides between equally good ones
  const sorted = [...usable].sort((a, b) => quality(b) - quality(a) || rank(a) - rank(b) || a.name.localeCompare(b.name));
  const top = quality(sorted[0] ?? ({ name: "", localService: true } as SpeechSynthesisVoice));
  const best = sorted.filter((v) => quality(v) >= top - 1);
  const accented = best.filter((v) => rank(v) < 99);
  const list = accented.length ? accented : best.length > 1 ? best : sorted;
  return list[spec.slot % Math.max(1, list.length)];
}

/** Turn a coach message into something that sounds natural when spoken. */
function speakable(text: string): string {
  return text
    .replace(/\[\[[^\]]*\]\]/g, "")
    .replace(/\(written [^)]*\)/gi, "")
    .replace(/[*_#`]/g, "")
    .replace(/(^|\n)\s*[•\-–]\s*/g, "$1")
    .replace(/\b([a-h]x?[a-h]?[1-8])=?Q?#/g, "$1, checkmate")
    .replace(/\b([KQRBN]?[a-h]?x?[a-h][1-8])\+/g, "$1, check")
    .replace(/\s*—\s*/g, ", ")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, ". ")
    .replace(/([.!?:;])\s*[.,]/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Short sentence-sized pieces: they sound smoother, keep a natural rhythm and avoid the browser cutting off long speech. */
function chunks(text: string): string[] {
  const parts = text.match(/[^.!?;:]+[.!?;:]*\s*/g) ?? [text];
  const out: string[] = [];
  for (const p of parts) {
    const t = p.trim();
    if (!t) continue;
    const last = out[out.length - 1];
    if (last && last.length < 28) out[out.length - 1] = last + " " + t;
    else out.push(t);
  }
  return out.flatMap((c) => {
    if (c.length <= 220) return [c];
    const bits = c.split(/,\s+/);
    const res: string[] = [];
    let cur = "";
    for (const b of bits) {
      if ((cur + ", " + b).length > 200 && cur) { res.push(cur); cur = b; } else cur = cur ? cur + ", " + b : b;
    }
    if (cur) res.push(cur);
    return res;
  });
}

let session = 0;

function voicesReady(): Promise<void> {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    if (synth.getVoices().length) return resolve();
    const done = () => { synth.removeEventListener("voiceschanged", done); resolve(); };
    synth.addEventListener("voiceschanged", done);
    setTimeout(done, 800);
  });
}

async function run(text: string, voice: string): Promise<boolean> {
  const synth = window.speechSynthesis;
  const mine = ++session;
  synth.cancel();
  await voicesReady();
  if (mine !== session) return false;
  const spec = VOICES[voice] ?? VOICES.prof_alder;
  const v = pickVoice(spec);
  // gentle pitch and pace: big changes are what make device voices sound robotic
  const pitch = Math.min(1.35, Math.max(0.8, 1 + (spec.pitch - 1) * 0.45));
  const rate = Math.min(1.12, Math.max(0.88, 1 + (spec.rate - 1) * 0.6));
  const parts = chunks(speakable(text).slice(0, 2200));
  for (const part of parts) {
    if (mine !== session) return false;
    await new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(part);
      if (v) { u.voice = v; u.lang = v.lang; }
      u.pitch = pitch;
      u.rate = rate;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      synth.speak(u);
    });
  }
  return mine === session;
}

/** Read text aloud with the best voice the device offers. */
export async function speak(text: string, voice: string): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  await run(text, voice);
}

/** Speak and resolve when playback ends (or is stopped / unavailable). */
export async function speakAndWait(text: string, voice: string): Promise<boolean> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  await run(text, voice);
  return true;
}

export function stopSpeaking() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  session++;
  window.speechSynthesis.cancel();
}
