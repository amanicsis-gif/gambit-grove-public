// Speaking to the coach: uses the browser's own speech recognition where it exists.

interface RecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<RecognitionResultLike>;
}
interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function ctor(): (new () => RecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechInputSupported(): boolean {
  return ctor() !== null;
}

export interface ListenHandlers {
  onText: (text: string, final: boolean) => void;
  onEnd: () => void;
  onError: (reason: "blocked" | "none" | "other") => void;
}

/** Starts listening. Returns a function that stops it. */
export function startListening(h: ListenHandlers): () => void {
  const C = ctor();
  if (!C) {
    h.onError("other");
    h.onEnd();
    return () => undefined;
  }
  const rec = new C();
  rec.lang = navigator.language || "en-US";
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;
  rec.onresult = (e) => {
    let text = "";
    let final = false;
    for (let i = e.resultIndex; i < e.results.length; i++) {
      text += e.results[i][0].transcript;
      if (e.results[i].isFinal) final = true;
    }
    h.onText(text.trim(), final);
  };
  rec.onerror = (e) => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") h.onError("blocked");
    else if (e.error === "no-speech" || e.error === "aborted") h.onError("none");
    else h.onError("other");
  };
  rec.onend = () => h.onEnd();
  try {
    rec.start();
  } catch {
    h.onError("other");
    h.onEnd();
  }
  return () => {
    try {
      rec.stop();
    } catch {
      /* already stopped */
    }
  };
}
