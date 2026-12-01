import { createContext, useContext, useState, type ReactNode } from "react";
import { DEFAULT_TUTOR, TUTORS } from "@/data/academy";

export type BoardView = "3d" | "2d";
export type BoardTheme = "grandmaster_noir" | "cyber_lumina" | "royal_wood" | "tournament_green";
export type PieceSet2D = "cburnett" | "merida" | "alpha";
export type PieceStyle3D = "ivory_ebony" | "marble_onyx" | "gold_silver";
export type Backdrop = "study" | "neon_grid" | "great_hall";
export type CameraPreset = "white" | "black" | "top" | "side" | "cinematic";
export type CoachMode = "guided" | "balanced" | "independent";

export interface Settings {
  view: BoardView;
  theme: BoardTheme;
  pieceSet2d: PieceSet2D;
  pieceStyle3d: PieceStyle3D;
  backdrop: Backdrop;
  camera: CameraPreset;
  difficulty: number;
  personality: string;
  coachMode: CoachMode;
  voiceReplies: boolean;
  sounds: boolean;
  reducedMotion: boolean;
  showCoords: boolean;
  threatSpotlight: boolean;
  guestName: string;
}

export const DEFAULT_SETTINGS: Settings = {
  view: "3d",
  theme: "royal_wood",
  pieceSet2d: "cburnett",
  pieceStyle3d: "ivory_ebony",
  backdrop: "study",
  camera: "white",
  difficulty: 2,
  personality: "prof_alder",
  coachMode: "balanced",
  voiceReplies: false,
  sounds: true,
  reducedMotion: false,
  showCoords: true,
  threatSpotlight: false,
  guestName: "",
};

/** Older saved settings may name a backdrop or coach that no longer exists. */
function tidy(s: Settings): Settings {
  const b = s.backdrop as string;
  const out = b === "study" || b === "neon_grid" || b === "great_hall" ? s : { ...s, backdrop: "study" as Backdrop };
  return TUTORS[out.personality] ? out : { ...out, personality: DEFAULT_TUTOR };
}

function initial(): Settings {
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  return { ...DEFAULT_SETTINGS, reducedMotion: !!reduced };
}

interface Ctx {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  replace: (s: Settings) => void;
}

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(initial);
  return (
    <SettingsContext.Provider
      value={{
        settings,
        update: (patch) => setSettings((s) => tidy({ ...s, ...patch })),
        replace: (s) => setSettings(tidy({ ...DEFAULT_SETTINGS, ...s })),
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSettings(): Ctx {
  const c = useContext(SettingsContext);
  if (!c) throw new Error("useSettings outside provider");
  return c;
}
