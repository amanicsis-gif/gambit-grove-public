import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { THEMES, PIECE_SETS, PIECE_STYLE_NAMES } from "@/components/chess/Board2D";
import { CAMERA_LABELS } from "@/components/chess/BoardStage";
import { TUTORS } from "@/data/academy";
import { DIFFICULTY } from "@/lib/engine";
import { useSettings, type Backdrop, type BoardTheme, type CameraPreset, type CoachMode, type PieceSet2D, type PieceStyle3D, type Settings } from "@/lib/settings";
import { useSeo } from "@/lib/seo";

const BACKDROPS: Record<Backdrop, string> = { study: "Candlelit Study (with your opponent)", neon_grid: "Neon VR Grid", great_hall: "Candlelit Great Hall" };
const MODES: Record<CoachMode, string> = { guided: "Guided — proactive explanations", balanced: "Balanced — nudges first", independent: "Independent — only when asked" };

function Row({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="grid gap-2 border-b border-white/5 py-4 sm:grid-cols-[1fr_260px] sm:items-center">
      <div>
        <Label className="text-sm text-white">{label}</Label>
        {hint && <p className="text-xs text-slate-400">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Pick<T extends string>({ value, options, onChange, testid }: { value: T; options: Record<string, string>; onChange: (v: T) => void; testid: string }) {
  return (
    <Select value={value} onValueChange={(v: string) => onChange(v as T)}>
      <SelectTrigger className="w-full" data-testid={testid}><SelectValue>{(v) => options[v as string]}</SelectValue></SelectTrigger>
      <SelectContent>
        {Object.entries(options).map(([k, l]) => <SelectItem key={k} value={k} data-testid={`${testid}-${k}`}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export default function SettingsPage() {
  useSeo("Settings", "Customise board view, themes, camera, difficulty, tutor personality, voice and accessibility in Gambit Grove.");
  const { settings, update } = useSettings();
  const [copied, setCopied] = useState(false);
  const embed = `<iframe src="${window.location.origin}/play?embed=1" title="Gambit Grove chess" style="width:100%;min-height:900px;border:0;border-radius:16px" allow="clipboard-write" loading="lazy"></iframe>`;

  const toggle = (k: keyof Settings, label: string, hint: string) => (
    <Row label={label} hint={hint}>
      <label className="flex items-center gap-2 text-sm text-slate-300">
        <Checkbox checked={!!settings[k]} onCheckedChange={(c) => update({ [k]: !!c } as Partial<Settings>)} data-testid={`setting-${k}`} /> {settings[k] ? "On" : "Off"}
      </label>
    </Row>
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 lg:px-6">
      <h1 className="font-heading text-4xl font-bold tracking-tight text-white">Command Settings</h1>
      <p className="mt-2 text-slate-400">Your preferences apply straight away and last while you keep the site open.</p>

      <section className="mt-8 rounded-3xl border border-white/10 bg-[#0F1420] px-6 py-2">
        <h2 className="pt-4 font-heading text-lg font-semibold text-amber-300">Board & atmosphere</h2>
        <Row label="Board view" hint="3D cinematic chamber or accessible high-contrast 2D"><Pick value={settings.view} options={{ "3d": "3D immersive", "2d": "2D accessible" }} onChange={(v) => update({ view: v })} testid="setting-view" /></Row>
        <Row label="Board theme"><Pick<BoardTheme> value={settings.theme} options={Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, t.name]))} onChange={(v) => update({ theme: v })} testid="setting-theme" /></Row>
        <Row label="2D piece set" hint="Recognisable Staunton-style artwork"><Pick<PieceSet2D> value={settings.pieceSet2d} options={PIECE_SETS} onChange={(v) => update({ pieceSet2d: v })} testid="setting-piece-set" /></Row>
        <Row label="3D piece material"><Pick<PieceStyle3D> value={settings.pieceStyle3d} options={PIECE_STYLE_NAMES} onChange={(v) => update({ pieceStyle3d: v })} testid="setting-piece-style" /></Row>
        <Row label="3D backdrop"><Pick<Backdrop> value={settings.backdrop} options={BACKDROPS} onChange={(v) => update({ backdrop: v })} testid="setting-backdrop" /></Row>
        <Row label="Default camera"><Pick<CameraPreset> value={settings.camera} options={CAMERA_LABELS} onChange={(v) => update({ camera: v })} testid="setting-camera" /></Row>
        {toggle("showCoords", "Show coordinates", "A–H and 1–8 around the board edges, in 2D and 3D")}
        {toggle("threatSpotlight", "Threat spotlight", "Outline in red any of your pieces that are currently under attack")}
      </section>

      <section className="mt-6 rounded-3xl border border-white/10 bg-[#0F1420] px-6 py-2">
        <h2 className="pt-4 font-heading text-lg font-semibold text-amber-300">Engine & coach</h2>
        <Row label="Engine difficulty"><Pick value={String(settings.difficulty)} options={Object.fromEntries(Object.entries(DIFFICULTY).map(([k, d]) => [k, `Level ${k}: ${d.label} (${d.elo})`]))} onChange={(v) => update({ difficulty: Number(v) })} testid="setting-difficulty" /></Row>
        <Row label="Coach (sits across the table)" hint="Each coach has their own look, voice and style"><Pick value={settings.personality} options={Object.fromEntries(Object.entries(TUTORS).map(([k, t]) => [k, `${t.name} — ${t.title}`]))} onChange={(v) => update({ personality: v })} testid="setting-personality" /></Row>
        <Row label="Coaching mode"><Pick<CoachMode> value={settings.coachMode} options={MODES} onChange={(v) => update({ coachMode: v })} testid="setting-coach-mode" /></Row>
        {toggle("voiceReplies", "Spoken tutor replies", "The coach reads answers and the end-of-game review aloud (the sound depends on your device’s voices)")}
        {toggle("sounds", "Sound effects", "Move, capture and check sounds")}
        {toggle("reducedMotion", "Reduced motion", "Disables camera swings, star drift and particles")}
      </section>

      <section className="mt-6 rounded-3xl border border-white/10 bg-[#0F1420] p-6" data-testid="embed-section">
        <h2 className="font-heading text-lg font-semibold text-amber-300">Embed in WordPress (IONOS)</h2>
        <p className="mt-1 text-sm text-slate-400">Paste this into a WordPress “Custom HTML” block. <code>?embed=1</code> hides the site header and footer so it blends into your theme.</p>
        <Textarea readOnly value={embed} className="mt-3 font-mono text-xs" rows={4} data-testid="embed-code" />
        <Button size="sm" variant="outline" className="mt-2" onClick={() => { navigator.clipboard?.writeText(embed); setCopied(true); toast.success("Embed code copied"); }} data-testid="copy-embed-button"><Copy className="size-4" /> {copied ? "Copied" : "Copy embed code"}</Button>
      </section>
    </div>
  );
}
