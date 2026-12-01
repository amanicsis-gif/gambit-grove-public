import { Link } from "react-router";
import { useSeo } from "@/lib/seo";

const SECTIONS = [
  { id: "rules", title: "Chess basics", items: [
    ["How pieces move", "King one square any direction; Queen any distance in straight lines and diagonals; Rook straight lines; Bishop diagonals; Knight an L-shape and can jump; Pawns forward one (two from the start), capture diagonally."],
    ["Special moves", "Castling (king two squares toward a rook, rook hops over), en passant, and promotion — pawns reaching the last rank promote (Gambit Grove auto-promotes to a queen)."],
    ["Game endings", "Checkmate wins. Stalemate, threefold repetition, the 50-move rule and insufficient material are draws."],
  ] },
  { id: "playing", title: "Playing in the chamber", items: [
    ["Moving", "Tap a piece then a highlighted square, or drag the piece onto its square — in both 2D and 3D. In 2D, every square is also a keyboard-focusable button — use Tab and Enter."],
    ["Promotion", "When a pawn reaches the last row you choose a Queen, Rook, Bishop or Knight."],
    ["Threat spotlight", "Press Threats above the board to outline in red every one of your pieces that is under attack."],
    ["3D & 2D", "Toggle above the board. In 3D, drag to orbit, scroll/pinch to zoom, and choose a camera preset: Classic, Opponent side, Top-down or Cinematic orbit."],
    ["Hints", "Hints are progressive: 1) which piece, 2) where it goes, 3) the move with an explanation. “Show me” animates the engine's best line, then returns to your game."],
    ["Rewind & retry", "Rewind takes back your last move. Click any move in the list to view it, then “Retry from here”. The post-game review lists key moments with one-click retries."],
    ["Annotations", "After each move: green = best, blue = good, amber = inaccuracy, red = blunder. A green arrow shows the stronger move."],
    ["Winning positions", "When the engine sees you ahead by 3+ pawns, a gold banner appears with conversion advice. Converting a winning endgame earns the Converter achievement."],
  ] },
  { id: "tutor", title: "Your coach", items: [
    ["Personalities", "Twelve coaches, each with their own look, voice and teaching style — from Coach Rex (sharp tactics) and Professor Silas (endgames) to Maya, Theo and Finn. Switch any time from the coach panel."],
    ["Coaching modes", "Guided explains proactively, Balanced nudges and speaks up on blunders, Independent stays quiet unless asked."],
    ["Asking questions", "Press “Explain” on any move, or type a question in the coach panel — the coach describes what is attacked, defended and threatened in the position."],
    ["Voice", "Turn on the speaker icon to hear replies read aloud. Each coach has their own voice; the quality depends on the voices your device or browser offers. When a game ends, your coach reacts and talks you through an overall review."],
    ["Speaking to the coach", "Press the microphone beside the message box, say your question, and the coach answers (aloud, too). It works in Chrome, Edge and Safari; in other browsers you can type instead. Try “What should I play?”, “Am I in danger?” or “Who is winning?”."],
  ] },
  { id: "academy", title: "Academy", items: [
    ["The Sorting", "Nine questions place you in a House and suggest a starting chapter. Retake it any time."],
    ["Narrated lessons", "Every lesson has a guided walkthrough: your coach speaks each step aloud while arrows and highlights appear on the board. Pause, go back or mute anytime."],
    ["Quiz stars", "Solve a lesson quiz on your first try to earn a star."],
  ] },
  { id: "accounts", title: "Accounts & friends", items: [
    ["Signing in", "Create an account with your email, or continue with a social account when it is offered. Your Academy progress, settings and saved games are then kept for next time. No account? Play as a guest with just a name."],
    ["Friends", "On the Multiplayer page, create a friend invite link and send it to someone. When they accept, you appear in each other’s friends list and can challenge one another."],
  ] },
  { id: "multiplayer", title: "Multiplayer & tournaments", items: [
    ["Match rooms", "Create a room, send the link, and play live. Every move is checked for you, so games are always fair. List a room as open and anyone can join it."],
    ["Graduation Cup", "A Swiss-style tournament for signed-in players who have finished the Sorting. Pairings are made automatically each round, and games are played in match rooms. A game left alone for 24 hours is lost by the player to move."],
  ] },
  { id: "wordpress", title: "WordPress / IONOS integration", items: [
    ["Embedding", "Go to Settings → Embed and copy the iframe code into a Custom HTML block on your IONOS Managed WordPress page. Add ?embed=1 to hide the header/footer."],
    ["Linking", "You can also link menu items directly to /play or /academy."],
  ] },
];

const KEYS = [["Tab / Shift+Tab", "Move between squares (2D)"], ["Enter / Space", "Select piece / target square"], ["Drag", "Orbit camera (3D)"], ["Scroll / pinch", "Zoom (3D)"]];

export default function Help() {
  useSeo("Help & Chess Guide", "How to play chess in Gambit Grove: rules, hints, rewinds, coach modes, the Academy and WordPress embedding.");
  return (
    <div className="mx-auto grid max-w-[1300px] gap-10 px-4 py-10 lg:grid-cols-12 lg:px-6">
      <nav className="lg:col-span-3" aria-label="Help sections">
        <div className="sticky top-24 space-y-1">
          {SECTIONS.map((s) => <a key={s.id} href={`#${s.id}`} className="block rounded-md px-3 py-1.5 text-sm text-slate-400 transition-colors duration-150 hover:bg-white/5 hover:text-white" data-testid={`help-nav-${s.id}`}>{s.title}</a>)}
        </div>
      </nav>
      <div className="space-y-12 lg:col-span-9">
        <header>
          <h1 className="font-heading text-4xl font-bold tracking-tight text-white md:text-5xl">Knowledge Scrolls</h1>
          <p className="mt-3 text-slate-400">Everything you need to play, learn and teach in the Grove. Still stuck? Ask your coach in the <Link to="/play" className="text-sky-400 underline">game chamber</Link>.</p>
        </header>
        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-24">
            <h2 className="font-heading text-2xl font-semibold text-white">{s.title}</h2>
            <dl className="mt-4 space-y-4">
              {s.items.map(([t, d]) => (
                <div key={t} className="rounded-2xl border border-white/10 bg-[#0F1420] p-5">
                  <dt className="font-medium text-amber-200">{t}</dt>
                  <dd className="mt-1 leading-relaxed text-slate-300">{d}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <section>
          <h2 className="font-heading text-2xl font-semibold text-white">Controls</h2>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {KEYS.map(([k, d]) => <div key={k} className="flex justify-between rounded-xl bg-white/5 px-4 py-3 text-sm"><kbd className="font-mono text-amber-200">{k}</kbd><span className="text-slate-300">{d}</span></div>)}
          </div>
        </section>
      </div>
    </div>
  );
}
