import { Link } from "react-router";
import { motion } from "motion/react";
import { ArrowRight, Brain, Crown, GraduationCap, Swords, Box } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import BoardStage from "@/components/chess/BoardStage";
import { HOUSES, TUTORS } from "@/data/academy";
import CoachPortrait from "@/components/chess/CoachPortrait";
import { useSeo } from "@/lib/seo";
import { useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

const TEASER_FEN = "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 1";
const HERO = "https://images.unsplash.com/photo-1528819622765-d6bcf132f793?crop=entropy&cs=srgb&fm=jpg&q=80&w=1800";

const FEATURES = [
  { icon: Brain, title: "A coach that explains", body: "Three coaching personalities with guided, balanced or independent modes. Ask why a move was good or bad — by typing or by speaking — and hear the answer read aloud.", testid: "feature-tutor" },
  { icon: Crown, title: "Win the won games", body: "Live winning-position alerts, endgame drills and conversion coaching turn advantages into victories.", testid: "feature-endgames" },
  { icon: GraduationCap, title: "A story-driven Academy", body: "Get sorted into a House, follow narrated chapters, solve puzzles and earn quiz stars.", testid: "feature-academy" },
  { icon: Box, title: "3D board, friends and tournaments", body: "Orbit a cinematic 3D board or use the crisp 2D one, challenge friends by link, and enter the Graduation Cup.", testid: "feature-multiplayer" },
];

export default function Home() {
  const { settings } = useSettings();
  useSeo("Immersive 3D Chess Academy", "Gambit Grove is an immersive 3D chess academy with a friendly coach, a story-driven curriculum and endgame mastery training.");
  return (
    <div>
      <section className="relative isolate overflow-hidden">
        <img src={HERO} alt="Dramatic chess board under cinematic light" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-40" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(9,11,16,0.85)_0%,rgba(9,11,16,0.7)_50%,rgba(9,11,16,0.98)_100%)]" />
        <div className="mx-auto grid max-w-[1500px] items-center gap-10 px-4 pb-16 pt-12 lg:grid-cols-12 lg:px-6 lg:pt-20">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-400/10 px-3 py-1 font-mono text-xs text-amber-200">♞ THE GROVE IS OPEN</span>
            <h1 className="mt-5 font-heading text-5xl font-bold leading-[1.02] tracking-tight text-white md:text-6xl xl:text-7xl">
              Learn chess the way<br />legends <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-600 bg-clip-text text-transparent">finish games.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
              An immersive 3D chess chamber with a coach that explains every move. Get sorted into your House, master the endgame, and convert every winning position.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/play" className={cn(buttonVariants({ size: "lg" }), "h-12 bg-amber-400 px-6 text-base text-black hover:bg-amber-300")} data-testid="hero-play-button">
                <Swords className="size-5" /> Play now
              </Link>
              <Link to="/academy" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-12 border-white/20 px-6 text-base")} data-testid="hero-academy-button">
                Take the Sorting <ArrowRight className="size-4" />
              </Link>
            </div>
            <p className="mt-4 text-sm text-slate-400">Free to play. Sign in only if you want to save progress or play friends.</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.1 }} className="lg:col-span-6">
            <div className="rounded-2xl border border-white/10 bg-[#0B0F19]/70 p-3 shadow-[0_0_80px_-20px_rgba(56,189,248,0.35)] backdrop-blur-xl">
              <BoardStage fen={TEASER_FEN} orientation="w" movable={null} onMove={() => false} arrows={[{ from: "f3", to: "g5", color: "#38BDF8" }]} showControls opponent={{ cue: null, thinking: false, personaId: settings.personality }} />
              <p className="px-2 pt-2 font-mono text-xs text-slate-400">Italian Game · Coach idea: Ng5 eyes f7</p>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 py-16 lg:px-6">
        <h2 className="max-w-2xl font-heading text-3xl font-bold tracking-tight text-white md:text-4xl">Everything a rising player needs — in one cinematic chamber.</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <motion.div key={f.title} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }} className={cn("rounded-2xl border border-white/10 bg-[#0F1420] p-6 transition-transform duration-200 hover:-translate-y-1", i === 1 && "lg:translate-y-6")} data-testid={f.testid}>
              <f.icon className="size-6 text-amber-300" />
              <h3 className="mt-4 font-heading text-xl font-semibold text-white">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-[1500px] gap-8 px-4 py-12 lg:grid-cols-12 lg:px-6">
        <div className="lg:col-span-4">
          <h2 className="font-heading text-3xl font-bold tracking-tight text-white">Choose your coach.</h2>
          <p className="mt-3 text-slate-400">Twelve coaches, each with their own look, voice and philosophy. Switch anytime from the game chamber.</p>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-8 xl:grid-cols-4">
          {Object.entries(TUTORS).map(([id, t]) => (
            <div key={id} className="rounded-2xl border border-white/10 bg-gradient-to-b from-[#151C2C] to-[#0F1420] p-5" data-testid={`tutor-card-${id}`}>
              <CoachPortrait id={id} className="size-20 rounded-2xl ring-1 ring-white/15" />
              <h3 className="mt-3 font-heading text-lg font-semibold text-white">{t.name}</h3>
              <p className="text-xs uppercase tracking-wider text-sky-300">{t.title}</p>
              <p className="mt-3 text-sm italic text-slate-400">“{t.greeting}”</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1500px] px-4 py-12 lg:px-6">
        <div className="rounded-3xl border border-white/10 bg-[#0F1420] p-8 md:p-12">
          <h2 className="font-heading text-3xl font-bold tracking-tight text-white">Three Houses. One Grove.</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {Object.entries(HOUSES).map(([id, h]) => (
              <div key={id} className="border-l-2 pl-4" style={{ borderColor: h.color }} data-testid={`house-card-${id}`}>
                <div className="text-3xl" style={{ color: h.color }}>{h.crest}</div>
                <h3 className="mt-2 font-heading text-lg font-semibold text-white">{h.name}</h3>
                <p className="text-sm italic text-slate-400">{h.motto}</p>
                <p className="mt-2 text-sm text-slate-300">{h.focus}</p>
              </div>
            ))}
          </div>
          <Link to="/academy" className={cn(buttonVariants(), "mt-8 bg-amber-400 text-black hover:bg-amber-300")} data-testid="houses-cta-button">Find your House <ArrowRight className="size-4" /></Link>
        </div>
      </section>
    </div>
  );
}
