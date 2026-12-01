export type HairStyle = "bald" | "crop" | "close" | "sweep" | "quiff" | "silver" | "curly" | "coily" | "elder" | "bob" | "long";
export type Outfit = "suit" | "tee" | "zip" | "hoodie" | "shirt" | "robe";

export interface Persona {
  skin: string;
  hair: string | null;
  hairStyle: HairStyle;
  brow: string;
  iris: string;
  /** eye size (1 = natural, bigger = storybook) */
  eye?: number;
  cheeks?: string;
  outfit: Outfit;
  /** the main garment */
  jacket: string;
  /** shirt or t-shirt underneath */
  under: string;
  /** buttons, piping, cuffs, stripes */
  trim: string;
  collar: string;
  tie?: string;
  bowtie?: string;
  beard?: "full" | "long" | "short" | "stubble";
  mustache?: "curl" | "soft" | "walrus";
  glasses?: "round" | "rect";
  crown?: boolean;
  fur?: string;
  bushy?: boolean;
  freckles?: boolean;
  kid?: boolean;
  /** body width, 1 = average adult */
  bodyW?: number;
  /** neck length scale */
  neck?: number;
  face?: { jaw?: number; chin?: number; cheek?: number; tall?: number; /** narrows the cranium */ crown?: number; /** shortens the back of the head */ back?: number };
  nose?: { size?: number; len?: number };
  /** 0 = wide-eyed … 1 = heavy lids */
  lid?: number;
  /** resting expression: smile amount and brow tilt */
  mood?: number;
  tilt?: number;
  /** short sleeves show the forearm */
  shortSleeves?: boolean;
  rolled?: boolean;
  /** lowers and narrows the shoulders (0 = default) */
  slope?: number;
  /** arm length scale (1 = default) */
  armScale?: number;
  /** skin roughness override */
  skinRough?: number;
  /** woollen cloth with a soft sheen */
  wool?: boolean;
  /** fine lines of age: forehead, eye corners, smile lines */
  wrinkles?: boolean;
  /** a soft warm light on the face */
  warm?: boolean;
  /** restful seated posture, a calm gaze, and a quiet reaction when the game ends */
  calm?: boolean;
}

export const PERSONAS: Record<string, Persona> = {
  prof_alder: {
    skin: "#dfae8e", hair: "#ece9e4", hairStyle: "elder", brow: "#eeeae3", iris: "#6a7f8a", eye: 1.02, cheeks: "#d79c8c",
    outfit: "suit", jacket: "#2b2f3a", under: "#f3efe8", trim: "#8a1f2a", collar: "#f3efe8", tie: "#8a1f2a",
    glasses: "round", mustache: "soft", bushy: true, nose: { size: 1.3, len: 1.25 }, lid: 0.36, mood: 0.2,
    face: { jaw: 0.91, chin: 0.03, cheek: -0.02, tall: 1.06, crown: 0.96, back: 0.94 }, bodyW: 0.94, neck: 1.05,
    slope: 1, wrinkles: true, armScale: 0.9, skinRough: 0.68, wool: true, warm: true, calm: true,
  },
  barnaby: {
    skin: "#efbf9b", hair: "#8c3f26", hairStyle: "sweep", brow: "#7a3320", iris: "#4a2a18", eye: 1.12, cheeks: "#ea8a7c",
    outfit: "suit", jacket: "#2d8f8f", under: "#e9f6f3", trim: "#d9a441", collar: "#e9f6f3", bowtie: "#1d5f66",
    beard: "full", mustache: "curl", bushy: true, nose: { size: 1.15, len: 1 }, mood: 0.55, face: { jaw: 1.05, cheek: 0.05 }, bodyW: 1.08,
  },
  pip: {
    skin: "#f0b68c", hair: "#2a1d20", hairStyle: "curly", brow: "#241a1c", iris: "#2a1a14", eye: 1.55, cheeks: "#f26f93",
    outfit: "suit", jacket: "#4a3326", under: "#fbf8f2", trim: "#d8b24f", collar: "#fbf8f2", tie: "#1c1517",
    bushy: true, kid: true, bodyW: 0.84, neck: 0.7, nose: { size: 0.7, len: 0.7 }, mood: 0.5, face: { jaw: 1.02, cheek: 0.12, chin: -0.03 },
  },
  king_aldric: {
    skin: "#d9ad90", hair: "#bdbdc2", hairStyle: "long", brow: "#a8a7ad", iris: "#4a5560", eye: 1,
    outfit: "robe", jacket: "#2c3d58", under: "#e9e2d2", trim: "#d6ac4a", collar: "#e9e2d2",
    beard: "long", crown: true, fur: "#d3c6af", bushy: true, nose: { size: 1.2, len: 1.15 }, lid: 0.35, mood: -0.05, tilt: 0.12,
    face: { jaw: 0.96, chin: 0.03, tall: 1.06 }, bodyW: 1.08, neck: 0.9,
  },
  quill: {
    skin: "#f0cbae", hair: "#4a3020", hairStyle: "crop", brow: "#3b2518", iris: "#5b3a1f", eye: 1.12,
    outfit: "tee", jacket: "#5f6448", under: "#5f6448", trim: "#4a4e36", collar: "#4a4e36",
    shortSleeves: true, bodyW: 0.9, neck: 1.2, nose: { size: 1.05, len: 1.1 }, mood: 0.3, tilt: -0.05,
    face: { jaw: 0.95, chin: 0.03, tall: 1.07 },
  },
  maya: {
    skin: "#e8b890", hair: "#86502b", hairStyle: "bob", brow: "#3a2312", iris: "#3a2a20", eye: 1.45, cheeks: "#ee8a7e",
    outfit: "tee", jacket: "#e8782a", under: "#e8782a", trim: "#c85f18", collar: "#c85f18",
    shortSleeves: true, kid: true, bushy: true, bodyW: 0.84, neck: 0.7, nose: { size: 0.75, len: 0.75 }, mood: 0.02, tilt: 0.16,
    face: { jaw: 1, cheek: 0.1, chin: -0.02 },
  },
  theo: {
    skin: "#7e4c33", hair: "#1b110d", hairStyle: "coily", brow: "#1b110d", iris: "#2a1a10", eye: 1.5, cheeks: "#b4584a",
    outfit: "tee", jacket: "#2f8f6b", under: "#2f8f6b", trim: "#237354", collar: "#237354",
    shortSleeves: true, kid: true, bushy: true, bodyW: 0.84, neck: 0.7, nose: { size: 0.85, len: 0.75 }, mood: 0.12, tilt: 0.08,
    face: { jaw: 1.02, cheek: 0.1, chin: -0.02 },
  },
  finn: {
    skin: "#f1c6a4", hair: "#b5531e", hairStyle: "sweep", brow: "#9a4519", iris: "#4d6b8a", eye: 1.3, cheeks: "#ee8e82",
    outfit: "tee", jacket: "#e6dfca", under: "#e6dfca", trim: "#cfc7b0", collar: "#cfc7b0",
    shortSleeves: true, kid: true, freckles: true, glasses: "rect", bodyW: 0.84, neck: 0.7, nose: { size: 0.8, len: 0.8 }, mood: 0.05, tilt: 0.12,
    face: { jaw: 0.98, cheek: 0.08, chin: 0 },
  },
  silas: {
    skin: "#e1ab82", hair: "#c9cdd2", hairStyle: "silver", brow: "#b7babf", iris: "#4b5a66", eye: 1.05, cheeks: "#d98f78",
    outfit: "shirt", jacket: "#2f8fd0", under: "#eef2f6", trim: "#f3f5f8", collar: "#2a7fbb",
    beard: "short", mustache: "soft", glasses: "rect", bushy: true, rolled: true, nose: { size: 1.15, len: 1.1 }, lid: 0.4, mood: -0.08, tilt: 0.15,
    face: { jaw: 1, chin: 0.03, tall: 1.03 }, bodyW: 1.04, neck: 0.9,
  },
  rex: {
    skin: "#f0c7a6", hair: "#6b4a35", hairStyle: "quiff", brow: "#523626", iris: "#3f5f7a", eye: 1.1,
    outfit: "zip", jacket: "#b3262e", under: "#1f90a0", trim: "#f2e9e2", collar: "#8c1c24",
    nose: { size: 1, len: 1.02 }, mood: 0.32, tilt: -0.04, face: { jaw: 1.04, chin: 0.05, tall: 1.02 }, bodyW: 1.0,
  },
  dane: {
    skin: "#edbf9d", hair: "#7b4e33", hairStyle: "crop", brow: "#5d3a24", iris: "#5a4a3a", eye: 1.1,
    outfit: "zip", jacket: "#e0701e", under: "#5b6169", trim: "#f6ead9", collar: "#b9560f",
    nose: { size: 1.05, len: 1 }, mood: 0.1, tilt: 0.05, face: { jaw: 1.02, chin: 0.04 }, bodyW: 1.02,
  },
  marcus: {
    skin: "#7b4b33", hair: "#14100e", hairStyle: "close", brow: "#14100e", iris: "#2a1a10", eye: 1.1, cheeks: "#a85a48",
    outfit: "hoodie", jacket: "#e6771e", under: "#e6771e", trim: "#f6ead9", collar: "#c05f12",
    beard: "stubble", nose: { size: 1.1, len: 0.95 }, mood: 0.38, tilt: -0.02, face: { jaw: 1.07, chin: 0.06, cheek: 0.04 }, bodyW: 1.12,
  },
};

export const personaFor = (id: string): Persona => PERSONAS[id] ?? PERSONAS.prof_alder;
