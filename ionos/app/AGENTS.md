# Project Setup

Gambit Grove — an immersive chess academy (imported from a GitHub export of an earlier version). Factual state only.

## Stack

**Vite + React** with TypeScript (`.tsx`, not type-checked at build), **Tailwind CSS v4**, runs under React StrictMode.
Platform provides (never add to package.json): React, react-dom, react-router, Vite, lucide-react, pocketbase, tailwind-merge, Tailwind engine.
Own packages (package.json): `@base-ui/react`, `@auth0/auth0-spa-js`, `@tanstack/react-query` (unused), `chess.js`, `class-variance-authority`, `clsx`, `motion`, `next-themes`, `sonner`, `three`, `@react-three/fiber`, `tw-animate-css`.
Install with `npm install --legacy-peer-deps` so React is not pulled in a second time.
**Do not add `@react-three/drei`** — `src/components/chess/scene-extras.tsx` has small replacements.
Import router things from `react-router`. `@/` aliases `src/`.

## Structure

```
src/main.tsx, App.tsx          router + providers (AuthProvider, PlayerSync, SettingsProvider, ProgressProvider)
src/pages/                     Home, Play, Academy, AcademyItem, Settings, Help, Privacy, NotFound,
                               SignIn, Profile, Player, Multiplayer, Room, Invite, Tournaments
src/components/chess/stage/    3D study scene: Study (room, table), Opponent (rig: gestures, gaze, leaning, arms, chair), Head (sculpted skull loft, eyes with lids and blink, brows, lips redrawn per frame, hair/beard shells, curls, glasses, crown), Body (torso loft + outfits suit/tee/zip/hoodie/shirt/robe; `headLayout`, `sleeveSpec`), ArmRig (two-bone IK arms with sleeves, tapered-finger hands), PlayerHands (your glowing hand), director (move animation), personas (the 12 coach looks), loft.ts (mesh helpers)
src/components/chess/          CoachPortrait (small SVG face per coach), Board2D, Board3D (lazy; pieces from pieceGeometry.ts: merged body+trim shapes per piece type), BoardStage, MoveList, TutorPanel (mic button), useTutor (local coach), scene-extras
src/components/auth/PlayerGate game/sign-in gate (guest or account)
src/components/academy/        LessonWalkthrough
src/components/layout/         AppShell (header/footer/account area; ?embed=1 hides them)
src/components/ui/             shadcn-style components on @base-ui/react
src/lib/pb.ts                  shared data client (`pb`)
src/lib/auth.tsx               accounts, guest play, Auth0 helpers
src/lib/playerSync.tsx, progress.tsx, settings.tsx   saved to the player when signed in
src/lib/rooms.ts, stats.ts, speechInput.ts
src/lib/engine.ts + worker     alpha-beta engine in a Web Worker
src/lib/gestures.ts            turns coach messages into opponent gestures (wave, explain, point, warn, shrug, approve, cheer)
src/lib/coach.ts               plain-language move/threat facts
src/data/academy.ts            houses, lessons, `TUTORS` (12 coaches: name, title, greeting, opener, signoff, voice key), `DEFAULT_TUTOR` = prof_alder
```

2D pieces: `static/pieces/<set>/` → `/static/pieces/...`. Typefaces via the single `/.sfs/css2` link in `index.html`; tokens in `src/index.css`. Default 3D backdrop is `study` (opponent sits across a table; hands move pieces; gestures follow coach advice; off with reduced motion). The chosen coach is the figure (see "Coaches, looks and voices"). Dark theme, page background `#090B10`, amber accents.

## Backend

Accounts: `players` auth collection (email sign-up, guests = `guest` true, Auth0 via `auth0_sub`). Others: `tournaments`, `tournament_entries`, `tournament_games`, `rooms`, `invites`, `friends`, `saved_games`.
Rating/wins/losses/draws/games_played/auth0_sub are writable only by hooks.
Hooks in `pb_hooks/`: `chess.cjs` (chess.js copy), `gg_lib.cjs` (shared logic; required inside handlers), `rooms.pb.js` (create/get/join/move/resign, moves validated server-side), `social.pb.js` (invites), `tournaments.pb.js` (refresh/register/withdraw; upkeep runs on page visit, no cron), `auth0.pb.js` + `auth0_jwt.cjs` + `auth0.json` (`domain`, `clientId`, `audience`; all public). Social sign-in = Auth0 code flow with PKCE in the browser (`src/lib/auth.tsx`; only Google, connection `gambit-grove-google`); the browser sends only the access token to `POST /api/auth0-login`, which checks RS256 signature (tenant JWKS fetched server-side), exact issuer `https://<domain>/`, audience, expiry, and `azp` = client id, then issues a local session. Accounts are keyed by `<issuer>|<sub>` in `auth0_sub`; never linked by email; social accounts get a made-up `@social.invalid` email. Redirect URI is always `<origin><base>sign-in` (`socialReturnUrl()`). Buttons hidden while config is empty.
Room URLs `/room/:code`, invites `/invite/:code`, profiles `/players/:id`.
Game over: `announceEnd` in Play.tsx posts the coach's review (`src/lib/review.ts`, per-coach reactions) as a chat note (tones win/loss/draw drive gestures) and speaks it; the review dialog no longer opens by itself. Typed questions after the end return the review (`over` in the tutor context).
Speech (`audio.ts`): browser voices only; picks the highest-quality voice (neural/natural/premium first), speaks in sentence chunks, softened pitch/rate. A hosted voice service would need a provider key; not built.
Coach is local (engine facts, no LLM); mic uses the browser's speech recognition; replies via browser speech.
Not built: AI-written chat (needs an AI provider key).

## Coaches, looks and voices

The coach IS the figure across the table. `settings.personality` (ids: prof_alder, barnaby, pip, king_aldric, quill, maya, theo, finn, silas, rex, dane, marcus) picks the look (`stage/personas.ts`, same ids) and the voice (`VOICES` in `src/lib/audio.ts`: pitch, rate, accent, gender, slot, so each sounds different). Unknown saved ids fall back to the default in `tidy()` (settings.tsx). To add a coach: one entry each in `TUTORS`, `PERSONAS`, `VOICES`.
3D pieces are ivory and ebony Staunton with inlaid pearls and ribs (`pieceGeometry.ts`); the walnut and maple board gets a generated wood grain.
