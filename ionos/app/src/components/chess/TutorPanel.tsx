import { useEffect, useRef, useState } from "react";
import { Eye, Loader2, Mic, Send, Square, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { stopSpeaking } from "@/lib/audio";
import { speechInputSupported, startListening } from "@/lib/speechInput";
import { useSettings, type CoachMode } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { DEFAULT_TUTOR, TUTORS } from "@/data/academy";
import CoachPortrait from "./CoachPortrait";
import { parseTutorTags } from "@/lib/coach";
import type { Annotation, TutorMsg } from "./useTutor";

const TONE: Record<string, string> = {
  best: "border-emerald-400/40 bg-emerald-500/10 text-emerald-200",
  good: "border-sky-400/40 bg-sky-500/10 text-sky-200",
  inaccuracy: "border-amber-400/40 bg-amber-500/10 text-amber-200",
  blunder: "border-red-400/40 bg-red-500/10 text-red-200",
  win: "border-yellow-300/50 bg-yellow-400/10 text-yellow-100",
  loss: "border-sky-400/40 bg-sky-500/10 text-sky-100",
  draw: "border-slate-400/50 bg-slate-700/40 text-slate-100",
  info: "border-slate-600/50 bg-slate-800/40 text-slate-300",
};

const MODES: { id: CoachMode; label: string }[] = [
  { id: "guided", label: "Guided" },
  { id: "balanced", label: "Balanced" },
  { id: "independent", label: "Independent" },
];

export default function TutorPanel({ messages, streaming, onSend, onShow, className }: { messages: TutorMsg[]; streaming: boolean; onSend: (text: string, opts?: { spoken?: boolean }) => void; onShow?: (a: Annotation) => void; className?: string }) {
  const { settings, update } = useSettings();
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const micOk = speechInputSupported();
  const scroller = useRef<HTMLDivElement>(null);
  const tutor = TUTORS[settings.personality] ?? TUTORS[DEFAULT_TUTOR];

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => () => stopRef.current?.(), []);

  const toggleMic = () => {
    if (listening) {
      stopRef.current?.();
      return;
    }
    stopSpeaking();
    setListening(true);
    let heard = "";
    stopRef.current = startListening({
      onText: (t, final) => {
        heard = t;
        setText(t);
        if (final && t) {
          stopRef.current?.();
          setText("");
          onSend(t, { spoken: true });
          heard = "";
        }
      },
      onEnd: () => {
        setListening(false);
        stopRef.current = null;
        if (heard) setText(heard);
      },
      onError: (why) => {
        if (why === "blocked") toast.error("The microphone is switched off for this site. Allow it in your browser's address bar, then try again.");
        else if (why === "none") toast.info("I didn't hear anything — tap the microphone and try again.");
        else toast.error("Speaking to the coach isn't working in this browser. You can type your question instead.");
      },
    });
  };

  const submit = () => {
    const t = text.trim();
    if (!t || streaming) return;
    setText("");
    onSend(t);
  };

  return (
    <section className={cn("flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0B0F19]/85 backdrop-blur-xl", className)} data-testid="tutor-panel" aria-label="Chess coach">
      <header className="flex items-start gap-3 border-b border-white/10 p-4">
        <div className={cn("size-12 shrink-0 overflow-hidden rounded-xl ring-1 ring-amber-300/40", streaming && "animate-[pulse-glow_1.4s_ease-in-out_infinite]")}>
          <CoachPortrait id={settings.personality in TUTORS ? settings.personality : DEFAULT_TUTOR} className="size-full" />
        </div>
        <div className="min-w-0 flex-1">
          <Select value={settings.personality} onValueChange={(v: string) => update({ personality: v })}>
            <SelectTrigger size="sm" className="h-auto w-full border-0 bg-transparent p-0 font-heading text-base font-semibold text-white shadow-none" data-testid="tutor-personality-select">
              <SelectValue>{(v) => `${TUTORS[v as string]?.name} · ${TUTORS[v as string]?.title}`}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.entries(TUTORS).map(([id, t]) => (
                <SelectItem key={id} value={id} data-testid={`tutor-option-${id}`}>
                  {t.name} — {t.badge}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-slate-400">{tutor.badge}</p>
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={settings.voiceReplies ? "Mute tutor voice" : "Enable tutor voice"}
          data-testid="tutor-voice-toggle"
          onClick={() => {
            if (settings.voiceReplies) stopSpeaking();
            update({ voiceReplies: !settings.voiceReplies });
          }}
        >
          {settings.voiceReplies ? <Volume2 className="size-4 text-amber-300" /> : <VolumeX className="size-4" />}
        </Button>
      </header>
      <div className="flex gap-1 border-b border-white/10 p-2" role="radiogroup" aria-label="Coaching mode">
        {MODES.map((m) => (
          <button
            key={m.id}
            role="radio"
            aria-checked={settings.coachMode === m.id}
            onClick={() => update({ coachMode: m.id })}
            data-testid={`coach-mode-${m.id}`}
            className={cn(
              "flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-[background-color,color] duration-150",
              settings.coachMode === m.id ? "bg-amber-400 text-black" : "text-slate-300 hover:bg-white/5",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto p-4 text-sm" aria-live="polite" data-testid="tutor-messages">
        {messages.map((m) =>
          m.role === "note" ? (
            <div key={m.id} className={cn("rounded-xl border px-3.5 py-2.5 text-[13px] leading-relaxed", TONE[m.tone ?? "info"])} data-testid="tutor-note">
              <p className="whitespace-pre-line">{m.text}</p>
              {m.actions && m.actions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.actions.map((a) => (
                    <button key={a.testid} onClick={a.run} data-testid={a.testid} className="rounded-full border border-current/30 bg-black/25 px-2.5 py-1 text-[11px] font-semibold transition-[background-color] duration-150 hover:bg-black/45">
                      {a.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div key={m.id} className={cn("max-w-[92%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 leading-relaxed", m.role === "student" ? "ml-auto bg-sky-500/15 text-sky-50" : "bg-white/5 text-slate-100")} data-testid={`tutor-msg-${m.role}`}>
              {m.text ? parseTutorTags(m.text).clean : <Loader2 className="size-4 animate-spin text-amber-300" />}
              {onShow && ((m.arrows?.length ?? 0) > 0 || (m.squares?.length ?? 0) > 0) && (
                <button onClick={() => onShow({ arrows: m.arrows ?? [], squares: m.squares ?? [] })} className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:text-amber-200" data-testid="tutor-show-on-board">
                  <Eye className="size-3" /> Show on board
                </button>
              )}
            </div>
          ),
        )}
      </div>
      <form
        className="flex items-center gap-2 border-t border-white/10 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={listening ? "Listening…" : `Ask ${tutor.name} about this position…`} className="border-white/10 bg-white/5" data-testid="tutor-input" aria-label="Message the tutor" />
        <Button type="button" size="icon" variant={listening ? "default" : "outline"} onClick={toggleMic} disabled={!micOk} aria-label={!micOk ? "Speaking to the coach is not available in this browser" : listening ? "Stop listening" : "Speak to the coach"} title={!micOk ? "Speaking to the coach works in Chrome, Edge and Safari" : listening ? "Stop listening" : "Speak to the coach"} className={listening ? "animate-pulse bg-red-500 text-white hover:bg-red-400" : ""} data-testid="tutor-mic-button">
          {listening ? <Square className="size-4" /> : <Mic className="size-4" />}
        </Button>
        <Button type="submit" size="icon" disabled={streaming || !text.trim()} aria-label="Send" data-testid="tutor-send-button">
          <Send className="size-4" />
        </Button>
      </form>
    </section>
  );
}
