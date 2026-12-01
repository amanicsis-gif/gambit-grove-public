// Static academy curriculum + flavour data. Progress is saved server-side per signed-in user.

export const HOUSES: Record<string, { name: string; motto: string; focus: string; color: string; crest: string }> = {
  house_knights_gambit: { name: "House of the Tactical Knights", motto: "Strike from the unexpected diagonal", focus: "Forks, pins, skewers and sacrifices", color: "#38BDF8", crest: "♞" },
  house_citadel_rooks: { name: "House of the Iron Citadel", motto: "An unbreakable defense precedes an unstoppable storm", focus: "Pawn structure, open files, positional pressure", color: "#F59E0B", crest: "♜" },
  house_endgame_sovereigns: { name: "House of the Endgame Sovereigns", motto: "Every pawn is a queen in training", focus: "King activity, opposition and converting advantages", color: "#10B981", crest: "♚" },
};

export interface Tutor {
  name: string;
  title: string;
  badge: string;
  glyph: string;
  /** key into the voice table in lib/audio.ts */
  voice: string;
  greeting: string;
  opener: string;
  signoff: string;
}

export const TUTORS: Record<string, Tutor> = {
  prof_alder: { name: "Professor Alder", title: "The Patient Professor", badge: "Gentle & Patient", glyph: "♝", voice: "prof_alder", greeting: "Ah, there you are. Sit, sit — let us look at the board together, one calm step at a time.", opener: "Let us take a calm look at the position together. Here is what I notice:", signoff: "Patience, my dear friend — the board always rewards it." },
  barnaby: { name: "Barnaby", title: "The Storyteller", badge: "Warm & Playful", glyph: "♞", voice: "barnaby", greeting: "Splendid! Every game is a story, and I do love a good one. Make your first move!", opener: "Ah, now this is a tale! Here is what the pieces are telling me:", signoff: "Every move is a chapter — make it a good one!" },
  pip: { name: "Pip", title: "The Prodigy", badge: "Quick & Cheeky", glyph: "♟", voice: "pip", greeting: "Ooh, let us go! Bet I can spot a trick in two moves — can you?", opener: "Wait wait wait, I see something! Look:", signoff: "That was fun! Again, again!" },
  king_aldric: { name: "King Aldric", title: "The Old King", badge: "Stern & Regal", glyph: "♚", voice: "king_aldric", greeting: "Kneel not — think. A king’s patience wins the realm. Begin.", opener: "Hear me well. This is the state of your realm:", signoff: "Remember: a king who rushes loses his crown." },
  quill: { name: "Dr. Quill", title: "The Professor of Precision", badge: "Analytical & Exact", glyph: "♜", voice: "quill", greeting: "Fascinating. Let us analyse this position with scientific rigour — chess is, after all, a science.", opener: "Observe. The data from this position is as follows:", signoff: "Precision beats improvisation. This is not up for debate." },
  maya: { name: "Maya", title: "The Fierce Focus", badge: "Focused & Determined", glyph: "♛", voice: "maya", greeting: "I do not lose focus, and neither will you. Show me your move.", opener: "Okay, concentrate. Here is what matters right now:", signoff: "Stay focused. Do not blink first." },
  theo: { name: "Theo", title: "The Quiet Strategist", badge: "Calm & Thoughtful", glyph: "♝", voice: "theo", greeting: "Hmm... take your time. The best moves are worth waiting for.", opener: "Let me think about this properly. Here is what I see:", signoff: "No rush. Good chess is quiet chess." },
  finn: { name: "Finn", title: "The Curious Detective", badge: "Careful & Curious", glyph: "♞", voice: "finn", greeting: "Wait — I think I see something! Always check for hidden threats first.", opener: "Detective mode on! Here are the clues in the position:", signoff: "Case closed — for now. Keep looking for clues!" },
  silas: { name: "Professor Silas", title: "The Endgame Oracle", badge: "Wise & Analytical", glyph: "♚", voice: "silas", greeting: "Games are won by those who see the ending from the first move. Let us begin.", opener: "Consider the long road. Here is what the position tells us:", signoff: "Think of the ending, and the middle takes care of itself." },
  rex: { name: "Coach Rex", title: "The Tactician", badge: "Aggressive & Sharp", glyph: "⚔", voice: "rex", greeting: "Look for the forcing line! Checks, captures, threats — in that order.", opener: "Let us find the forcing ideas. Here is what I see:", signoff: "Checks, captures, threats — in that order." },
  dane: { name: "Coach Dane", title: "The Positional Player", badge: "Patient & Positional", glyph: "♜", voice: "dane", greeting: "Control the centre, develop with purpose, and the win will come.", opener: "Let us build this properly. Here is what the position says:", signoff: "Good piece placement wins games." },
  marcus: { name: "Coach Marcus", title: "The Motivator", badge: "Warm & Encouraging", glyph: "♛", voice: "marcus", greeting: "You have got this. Every great player started exactly where you are.", opener: "Nice work so far! Here is what I would keep in mind:", signoff: "You are getting better every game — keep going!" },
};

export const DEFAULT_TUTOR = "prof_alder";

export const ACHIEVEMENTS: Record<string, { label: string; desc: string }> = {
  sorted: { label: "Sorted", desc: "Completed the Sorting assessment" },
  first_lesson: { label: "First Scroll", desc: "Finished your first lesson" },
  first_puzzle: { label: "Puzzle Solver", desc: "Solved your first puzzle" },
  puzzle_hunter: { label: "Puzzle Hunter", desc: "Solved 5 puzzles" },
  scholar: { label: "Scholar", desc: "Finished 6 lessons" },
  chapter_clear: { label: "Chapter Clear", desc: "Completed a full chapter" },
  graduate: { label: "Graduate", desc: "Completed three chapters — tournament ready" },
  first_game: { label: "First Duel", desc: "Finished a game against the engine" },
  first_win: { label: "First Victory", desc: "Won a game against the engine" },
  giant_slayer: { label: "Giant Slayer", desc: "Beat the Rook or Grandmaster level" },
  endgame_converter: { label: "Converter", desc: "Converted a winning endgame into victory" },
  first_star: { label: "Sharp Eye", desc: "Solved a lesson quiz on the first try" },
  star_pupil: { label: "Star Pupil", desc: "Earned 5 quiz stars" },
};

export interface SortQuestion {
  id: string;
  prompt: string;
  options: { label: string; trait?: "tactical" | "positional" | "endgame"; correct?: boolean }[];
  category: "tactical" | "positional" | "endgame" | "style";
}

export const SORTING_QUESTIONS: SortQuestion[] = [
  { id: "q1", category: "style", prompt: "The Hat whispers: your opponent leaves their king in the center. What stirs in you?", options: [
    { label: "Open lines and attack at once!", trait: "tactical" }, { label: "Calmly improve my pieces and squeeze", trait: "positional" }, { label: "Trade down and win the long game", trait: "endgame" } ] },
  { id: "q2", category: "tactical", prompt: "A knight attacks a king and a rook at the same time. What is that called?", options: [
    { label: "A pin" }, { label: "A fork", correct: true }, { label: "A skewer" }, { label: "Zugzwang" } ] },
  { id: "q3", category: "positional", prompt: "Which is usually the best plan in the opening?", options: [
    { label: "Move the queen out early" }, { label: "Push the rook pawns" }, { label: "Develop knights and bishops, control the center", correct: true }, { label: "Move the king forward" } ] },
  { id: "q4", category: "endgame", prompt: "You are a whole rook ahead in the endgame. What should you generally do?", options: [
    { label: "Avoid all trades" }, { label: "Trade pieces and activate your king", correct: true }, { label: "Offer a draw" }, { label: "Keep your king in the corner" } ] },
  { id: "q5", category: "style", prompt: "Which artefact would you claim from the Grove's vault?", options: [
    { label: "The Lightning Lance — speed and surprise", trait: "tactical" }, { label: "The Iron Shield — structure and control", trait: "positional" }, { label: "The Crown of Patience — precise technique", trait: "endgame" } ] },
  { id: "q6", category: "endgame", prompt: "King and pawn vs king: what key concept decides many of these endings?", options: [
    { label: "Castling rights" }, { label: "The opposition", correct: true }, { label: "En passant" }, { label: "The fianchetto" } ] },
  { id: "q7", category: "tactical", prompt: "White: Ra1, Kg1, pawns f2 g2 h2. Black: Kg8, pawns f7 g7 h7. White to move. Best move?", options: [
    { label: "Ra8#", correct: true }, { label: "h3" }, { label: "Kf1" }, { label: "Ra7" } ] },
  { id: "q8", category: "positional", prompt: "A rook is usually strongest on…", options: [
    { label: "A closed file" }, { label: "An open file", correct: true }, { label: "Its starting square forever" }, { label: "The a-file, always" } ] },
  { id: "q9", category: "endgame", prompt: "Stalemate in a winning position means…", options: [
    { label: "You win" }, { label: "It's a draw — avoid it!", correct: true }, { label: "Your opponent loses a turn" } ] },
];

export interface LessonQuiz {
  prompt: string;
  fen: string;
  answers: string[]; // accepted UCI moves
  success: string;
  hint: string;
}

export interface LessonStep {
  quiz?: LessonQuiz;
  text: string;
  fen?: string;
  arrows?: [string, string][];
  squares?: string[];
}

export interface Lesson {
  steps?: LessonStep[];
  id: string;
  kind: "lesson";
  title: string;
  body: string[];
  fen?: string;
  practiceFen?: string;
  practiceLabel?: string;
}

export interface Puzzle {
  id: string;
  kind: "puzzle";
  title: string;
  prompt: string;
  fen: string;
  solution: string; // UCI of the first (key) move
  explain: string;
}

export interface Chapter {
  id: string;
  number: number;
  title: string;
  story: string;
  items: (Lesson | Puzzle)[];
}

export const CHAPTERS: Chapter[] = [
  {
    id: "chapter-1", number: 1, title: "The Gates of the Grove",
    story: "Lanterns flicker as you pass the iron gates. An old caretaker hands you a worn board: 'Every legend began by learning to end a game.'",
    items: [
      { id: "c1-l1", kind: "lesson", steps: [
        { text: "Welcome to your first walkthrough. Look at the board: White has a Rook on a1, and Black's King is on g8, tucked behind three pawns.", squares: ["a1", "g8"] },
        { text: "A check is an attack on the King. If White moves the Rook from a1 all the way up to a8, it attacks the King along the eighth row.", arrows: [["a1", "a8"]] },
        { text: "Can the King escape? The pawns on f7, g7 and h7 block every square in front of it, and f8 and h8 are also covered by the Rook. No escape, no block, no capture — that is checkmate.", squares: ["f7", "g7", "h7", "f8", "h8"], arrows: [["a1", "a8"]] },
        { text: "Remember the difference: if the side to move has no legal moves but is NOT in check, it is stalemate — a draw. Always check your opponent still has a move before you trap their King." },
        { text: "Your turn! Let's practise the back-rank checkmate.", quiz: { prompt: "Move the Rook to give checkmate on the back row.", fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", answers: ["a1a8"], success: "Checkmate! The Rook on a8 attacks the King, and its own pawns block every escape square.", hint: "The Rook needs to travel all the way up to the eighth row." } },
      ], title: "Check, Checkmate & Stalemate", body: [
        "A king in check must escape: move, block, or capture the attacker.",
        "Checkmate is check with no escape — the game ends. Stalemate is when the side to move has no legal move but is NOT in check: that is a draw.",
        "Winning players always double-check: 'Does my opponent have a legal move after this?'" ], fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1" },
      { id: "c1-p1", kind: "puzzle", title: "The Back Rank", prompt: "White to move and mate in one.", fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", solution: "a1a8", explain: "Ra8# — the black king is trapped behind its own pawns." },
      { id: "c1-l2", kind: "lesson", steps: [
        { text: "This is the Italian Game. Both sides have pawns in the center, on e4 and e5. Central pawns give your pieces room and control key squares.", squares: ["e4", "e5", "d4", "d5"] },
        { text: "White's Knights came out early: from g1 to f3 and from b1 to c3. Knights belong near the center, where they reach the most squares.", arrows: [["g1", "f3"], ["b1", "c3"]] },
        { text: "The Bishop on c4 aims at f7 — Black's weakest square early in the game, because only the King defends it.", arrows: [["c4", "f7"]], squares: ["f7"] },
        { text: "Next, White will castle: the King moves from e1 to g1 and the Rook jumps to f1. That keeps the King safe and brings the Rook into play.", arrows: [["e1", "g1"], ["h1", "f1"]] },
         { text: "Your turn to castle.", quiz: { prompt: "Castle kingside: drag or tap your King two squares to the right, from e1 to g1.", fen: "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 1", answers: ["e1g1"], success: "Castled! Your King is safe on g1 and the Rook has jumped to f1, ready to join the fight.", hint: "Pick up the King on e1 and move it two squares toward the Rook on h1." } },
      ], title: "Opening Principles", body: [
        "Control the center with pawns (e4, d4) and pieces.",
        "Develop knights before bishops, castle early, and don't move the same piece twice without reason.",
        "Bring the queen out only when it has a real target." ], fen: "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 1" },
      { id: "c1-p2", kind: "puzzle", title: "Scholar's Trap", prompt: "White to move and mate in one.", fen: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1", solution: "f3f7", explain: "Qxf7# — f7 is defended only by the king, and the bishop on c4 supports the queen." },
    ],
  },
  {
    id: "chapter-2", number: 2, title: "The Tactician's Forge",
    story: "Sparks fly in the Forge. Coach Rex grins: 'Positions are won slowly — and lost in a single move. Learn to strike.'",
    items: [
      { id: "c2-l1", kind: "lesson", steps: [
        { text: "Here is a fork. White's Knight on d5 can jump to c7.", fen: "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", arrows: [["d5", "c7"]] },
        { text: "From c7 the Knight attacks both the King on e8 and the Rook on a8 at the same time. The King must move, and then the Knight captures the Rook.", fen: "r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1", arrows: [["c7", "e8"], ["c7", "a8"]], squares: ["e8", "a8"] },
        { text: "Now a skewer. White's Rook on h1 checks the King on e5 along the fifth row by moving to h5.", fen: "8/8/8/1q2k3/8/8/8/4K2R w - - 0 1", arrows: [["h1", "h5"]] },
        { text: "The King must step out of the line — and then the Rook captures the Queen on b5 that was hiding behind it. That's the skewer: the valuable piece in front is forced to move.", fen: "8/8/8/1q2k2R/8/8/8/4K3 b - - 0 1", arrows: [["h5", "e5"], ["h5", "b5"]], squares: ["b5"] },
        { text: "Now you try a fork.", quiz: { prompt: "Find the Knight move that attacks the King and the Rook at the same time.", fen: "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", answers: ["d5c7"], success: "Royal fork! From c7 your Knight checks the King on e8 and attacks the Rook on a8.", hint: "Look at the squares your Knight on d5 can jump to — one of them touches both e8 and a8." } },
      ], title: "Forks, Pins & Skewers", body: [
        "A fork attacks two targets at once — knights are fork masters.",
        "A pin freezes a piece in front of a more valuable one. A skewer is a reverse pin: the valuable piece must move and exposes the one behind.",
        "Always scan for checks, captures and threats — in that order." ] },
      { id: "c2-p1", kind: "puzzle", title: "Royal Fork", prompt: "White to move — win the rook.", fen: "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", solution: "d5c7", explain: "Nc7+ forks king and rook. After the king moves, Nxa8." },
      { id: "c2-p2", kind: "puzzle", title: "The Skewer", prompt: "White to move — win the queen.", fen: "8/8/8/1q2k3/8/8/8/4K2R w - - 0 1", solution: "h1h5", explain: "Rh5+ skewers the king to the queen on b5." },
      { id: "c2-p3", kind: "puzzle", title: "Queen Hunt", prompt: "White to move — win the queen.", fen: "q3k3/8/8/3N4/8/8/8/4K3 w - - 0 1", solution: "d5c7", explain: "Nc7+ forks the king and queen on a8." },
    ],
  },
  {
    id: "chapter-3", number: 3, title: "The Endgame Sanctum",
    story: "The Sanctum is silent. Professor Silas hums: 'Most games are decided not by who gets ahead — but by who converts.'",
    items: [
      { id: "c3-l1", kind: "lesson", steps: [
        { text: "King and Queen against a lone King. Our goal: push the black King to the edge of the board, then checkmate it.", squares: ["e5"] },
        { text: "First, the Queen builds walls. Moving the Queen from d1 to f3 controls the whole f-file and the third row, so the black King is boxed in on the e-file and beyond.", arrows: [["d1", "f3"]] },
        { text: "Keep the Queen a knight's move away from the enemy King. It shrinks the box without giving checks that let the King escape.", squares: ["d4", "f4", "d6", "f6"] },
        { text: "Now bring your own King closer, from e1 toward e3. The Queen cannot mate alone — the King must help.", arrows: [["e1", "e2"], ["e2", "e3"]] },
        { text: "Last warning: when the King is trapped in a corner, make sure it still has a legal move until your mating move. Otherwise it's stalemate, and a won game becomes a draw." },
        { text: "Try the first step of the conversion.", quiz: { prompt: "Move the queen from d1 to f3 to cut off the king.", fen: "8/8/8/4k3/8/8/8/3QK3 w - - 0 1", answers: ["d1f3"], success: "The queen controls the f-file and third rank.", hint: "Follow the move shown in the lesson." } },
      ], title: "Converting with King & Queen", body: [
        "With K+Q vs K, use the queen to shrink the enemy king's box — a knight's move away is a safe pattern.",
        "Bring your own king closer: the queen cannot mate alone.",
        "Beware stalemate! Always leave the enemy king a legal move until you deliver mate." ], fen: "8/8/8/4k3/8/8/8/3QK3 w - - 0 1", practiceFen: "8/8/8/4k3/8/8/8/3QK3 w - - 0 1", practiceLabel: "Practice: mate with K+Q vs the engine" },
      { id: "c3-p1", kind: "puzzle", title: "Queen's Finale", prompt: "White to move and mate in one.", fen: "7k/8/6K1/8/8/8/8/1Q6 w - - 0 1", solution: "b1b8", explain: "Qb8# — the white king guards g7 and h7." },
      { id: "c3-l2", kind: "lesson", steps: [
        { text: "King and Rook against King. The Rook is a great wall-builder. Moving it from a1 to a4 cuts the black King off from the bottom half of the board.", arrows: [["a1", "a4"]], squares: ["a4", "b4", "c4", "d4"] },
        { text: "Next, walk your King up to face the black King with one square between them. This is called opposition.", arrows: [["e1", "e2"], ["e2", "e3"]] },
        { text: "When the Kings face each other, a Rook check along the row pushes the enemy King back one row. Repeat this ladder until it reaches the edge." },
        { text: "On the edge, with Kings facing each other, a Rook check along that last row is checkmate. Simple, safe and unstoppable." },
        { text: "Try making the first wall.", quiz: { prompt: "Move the rook from a1 to a4 to cut off the king.", fen: "8/8/8/4k3/8/8/8/R3K3 w - - 0 1", answers: ["a1a4"], success: "The rook cuts off the fourth rank.", hint: "Follow the move shown in the lesson." } },
      ], title: "The Rook Ladder & Box", body: [
        "With K+R vs K, cut the king off along a rank or file, then bring your king up for opposition.",
        "When the kings face each other, a rook check on the edge is mate.",
        "Trade into these endings when you are ahead — simple is strong." ], fen: "8/8/8/4k3/8/8/8/R3K3 w - - 0 1", practiceFen: "8/8/8/4k3/8/8/8/R3K3 w - - 0 1", practiceLabel: "Practice: mate with K+R vs the engine" },
      { id: "c3-p2", kind: "puzzle", title: "Edge Mate", prompt: "White to move and mate in one.", fen: "6k1/8/6K1/8/8/8/8/R7 w - - 0 1", solution: "a1a8", explain: "Ra8# — opposition plus a rook check on the edge." },
      { id: "c3-l3", kind: "lesson", steps: [
        { text: "King and pawn against King. White's King on e6 stands in front of its pawn on e5 — exactly where it belongs.", squares: ["e6", "e5"] },
        { text: "The black King on e8 is blocking. White steps aside: the King goes from e6 to d6, opening the way for the pawn.", arrows: [["e6", "d6"]] },
        { text: "Then the pawn moves forward from e5 to e6, and on to e7, while the King guards the squares around the promotion square.", arrows: [["e5", "e6"], ["e6", "e7"]] },
        { text: "Finally, the pawn reaches e8 and becomes a Queen. The key ideas: King in front, take the opposition, and escort the pawn home.", squares: ["e8"] },
        { text: "Your turn: start the winning technique.", quiz: { prompt: "Step your King to the side so your pawn can move forward.", fen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1", answers: ["e6d6", "e6f6"], success: "Exactly. With your King beside the pawn's path, the pawn can march to e6, e7 and e8.", hint: "Move the King on e6 one square left or right." } },
      ], title: "Opposition & Passed Pawns", body: [
        "In king and pawn endings, the king belongs in FRONT of its pawn.",
        "Opposition: kings facing with one square between — the side NOT to move holds the opposition.",
        "A passed pawn must be pushed — but escort it with your king." ], fen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1", practiceFen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1", practiceLabel: "Practice: promote the pawn vs the engine" },
      { id: "c3-p3", kind: "puzzle", title: "Crowning Moment", prompt: "White to move — the best move.", fen: "8/4P1k1/8/8/8/8/8/4K3 w - - 0 1", solution: "e7e8q", explain: "e8=Q — the black king can't reach the queening square." },
    ],
  },
  {
    id: "chapter-4", number: 4, title: "The Graduation Hall",
    story: "Banners of every House hang high. 'Show us you can finish what you start,' says Professor Alder. 'Then the Graduation Cup awaits.'",
    items: [
      { id: "c4-l1", kind: "lesson", steps: [
        { text: "You are a whole Rook ahead here. White's Rook on d1 can take control of the open d-file and invade.", fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", arrows: [["d1", "d8"]] },
        { text: "Notice the threat: the Rook from d1 to d8 is already checkmate, because Black's pawns trap their own King. Always look for checks first!", fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", arrows: [["d1", "d8"]], squares: ["g8"] },
        { text: "Once you are winning, take no risks: trade pieces rather than pawns, bring your King into the game, and remove your opponent's counterplay." },
        { text: "Show me you can spot it.", quiz: { prompt: "Find the move that wins immediately.", fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", answers: ["d1d8"], success: "Checkmate on the back row! When you're ahead, always look for checks first.", hint: "Your Rook on d1 has a long open road ahead of it." } },
      ], title: "Recognising a Winning Position", body: [
        "You are winning when you have a decisive material edge (a rook or more), a passed pawn that can't be stopped, or an unstoppable attack.",
        "Once winning: stop taking risks. Trade pieces (not pawns), activate your king, and eliminate counterplay.",
        "Use the tutor's 'Winning position' alerts during play to practise this mindset." ], practiceFen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", practiceLabel: "Practice: convert an extra rook" },
      { id: "c4-p1", kind: "puzzle", title: "Fool's Lesson", prompt: "Black to move and mate in one.", fen: "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 1", solution: "d8h4", explain: "Qh4# — White weakened the e1-h4 diagonal." },
      { id: "c4-l2", kind: "lesson", steps: [
        { text: "A pawn race. White's pawn on d4 wants to reach d8. Draw the 'square of the pawn': from d4 up to d8 and across to h8.", fen: "8/5k2/8/8/2KP4/8/8/8 w - - 0 1", squares: ["d4", "d8", "h8", "h4"] },
        { text: "The black King on f7 is inside that square, so it can catch the pawn alone. White must escort it with the King.", fen: "8/5k2/8/8/2KP4/8/8/8 w - - 0 1", squares: ["f7"] },
        { text: "So White's King marches first, from c4 to c5 and on toward d6, while the pawn follows behind it.", fen: "8/5k2/8/8/2KP4/8/8/8 w - - 0 1", arrows: [["c4", "c5"], ["c5", "d6"]] },
        { text: "Your turn to start escorting the pawn.", quiz: { prompt: "Move the white king from c4 to c5.", fen: "8/5k2/8/8/2KP4/8/8/8 w - - 0 1", answers: ["c4c5"], success: "The king is ready to help the pawn advance.", hint: "Follow the move shown in the lesson." } },
      ], title: "Final Exam: Pawn Race", body: [
        "Count squares: the 'square of the pawn' tells you whether the enemy king can catch it.",
        "Support your passed pawn with your king and keep opposition.",
        "Finish the practice game to earn your graduation." ], practiceFen: "8/5k2/8/8/2KP4/8/8/8 w - - 0 1", practiceLabel: "Practice: escort the d-pawn vs the engine" },
    ],
  },
];

export const ALL_ITEMS = CHAPTERS.flatMap((c) => c.items.map((i) => ({ ...i, chapterId: c.id })));

/** Stable ids for each quiz in a lesson walkthrough: "<lessonId>:q<stepIndex>". */
export function quizIdsOf(item: { id: string; kind: string; steps?: LessonStep[] }): string[] {
  if (item.kind !== "lesson") return [];
  return (item.steps ?? []).flatMap((s, i) => (s.quiz ? [`${item.id}:q${i}`] : []));
}

export const TOTAL_QUIZ_STARS = ALL_ITEMS.reduce((n, i) => n + quizIdsOf(i).length, 0);

export function findItem(id: string) {
  return ALL_ITEMS.find((i) => i.id === id) ?? null;
}

/** A chapter opens after the prior chapter's items are complete; old chapter markers remain valid. */
export function chapterUnlocked(ch: Chapter, completed: string[]): boolean {
  if (ch.number === 1) return true;
  if (completed.includes(`chapter-${ch.number - 1}`)) return true;
  const previous = CHAPTERS.find((candidate) => candidate.number === ch.number - 1);
  return !!previous && previous.items.every((item) => completed.includes(item.id));
}
