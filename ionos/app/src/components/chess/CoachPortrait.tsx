import { personaFor } from "./stage/personas";

/** A small drawn portrait of a coach, matching how they look at the table. */
export default function CoachPortrait({ id, className }: { id: string; className?: string }) {
  const p = personaFor(id);
  const kid = !!p.kid;
  const hair = p.hair ?? "#222";
  const hx = kid ? 25 : 22.5;
  const ey = kid ? 49 : 46;
  const er = kid ? 4.8 : 3.7;
  const my = kid ? 60 : 59;
  const style = p.hairStyle;
  const back = style === "bob" || style === "long";

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`bg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#233049" />
          <stop offset="1" stopColor="#0f1524" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#bg-${id})`} />
      {back && <path d={style === "long" ? "M24 44 Q22 18 50 16 Q78 18 76 44 L80 92 L20 92Z" : "M24 46 Q22 18 50 17 Q78 18 76 46 L74 74 Q50 80 26 74Z"} fill={hair} />}
      <path d="M8 100 Q10 74 36 70 L64 70 Q90 74 92 100Z" fill={p.jacket} />
      {p.fur && <ellipse cx="50" cy="74" rx="26" ry="7" fill={p.fur} />}
      <path d="M40 70 L50 84 L60 70Z" fill={p.under} />
      {p.outfit === "suit" && <path d="M46 72 L50 94 L54 72Z" fill={p.tie ?? p.bowtie ?? p.collar} opacity={p.tie ? 1 : 0} />}
      <rect x="43" y="60" width="14" height="14" rx="5" fill={p.skin} />
      <rect x="43" y="60" width="14" height="6" fill="#000" opacity="0.12" />
      {style === "elder" && (
        <>
          <ellipse cx="28" cy="44" rx="5" ry="9" fill={hair} />
          <ellipse cx="72" cy="44" rx="5" ry="9" fill={hair} />
        </>
      )}
      <ellipse cx={50 - hx - 1} cy="50" rx="3" ry="5.5" fill={p.skin} />
      <ellipse cx={50 + hx + 1} cy="50" rx="3" ry="5.5" fill={p.skin} />
      <ellipse cx="50" cy="46" rx={hx} ry={kid ? 26 : 27} fill={p.skin} />
      {p.beard && (
        <path
          d={p.beard === "long" ? "M27 50 Q26 88 50 94 Q74 88 73 50 Q66 64 50 64 Q34 64 27 50Z" : p.beard === "full" ? "M27 50 Q28 84 50 86 Q72 84 73 50 Q66 64 50 64 Q34 64 27 50Z" : "M28 52 Q30 74 50 75 Q70 74 72 52 Q66 63 50 63 Q34 63 28 52Z"}
          fill={hair}
          opacity={p.beard === "stubble" ? 0.45 : 1}
        />
      )}
      {style !== "bald" && style !== "elder" && (
        <>
          {(style === "curly" || style === "coily") ? (
            <g fill={hair}>
              {[[30, 34, 8], [40, 25, 9], [52, 22, 9], [63, 25, 9], [71, 35, 8], [26, 46, 6], [74, 46, 6], [50, 30, 9]].map(([x, y, r], i) => (
                <circle key={i} cx={x} cy={y} r={r} />
              ))}
            </g>
          ) : (
            <path d={style === "close" ? "M27 42 Q27 22 50 21 Q73 22 73 42 Q66 31 50 30 Q34 31 27 42Z" : "M26 46 Q24 17 50 16 Q76 17 74 46 Q70 30 52 31 Q40 32 36 36 Q32 40 26 46Z"} fill={hair} />
          )}
          {(style === "quiff" || style === "sweep" || style === "silver") && <ellipse cx="54" cy="21" rx="16" ry="7" fill={hair} transform="rotate(-12 54 21)" />}
        </>
      )}
      {style === "elder" && <ellipse cx="50" cy="27" rx="12" ry="3" fill={hair} opacity="0.0" />}
      {p.crown && (
        <path d="M30 26 L34 12 L42 22 L50 8 L58 22 L66 12 L70 26Z" fill="#e2b44e" stroke="#b78a2c" strokeWidth="1" />
      )}
      {p.cheeks && (
        <>
          <circle cx="35" cy={my - 5} r="4.5" fill={p.cheeks} opacity="0.4" />
          <circle cx="65" cy={my - 5} r="4.5" fill={p.cheeks} opacity="0.4" />
        </>
      )}
      {[41, 59].map((x) => (
        <g key={x}>
          <circle cx={x} cy={ey} r={er} fill="#f6f2ea" />
          <circle cx={x} cy={ey + 0.4} r={er * 0.62} fill={p.iris} />
          <circle cx={x} cy={ey + 0.4} r={er * 0.3} fill="#0a0808" />
          <circle cx={x + er * 0.25} cy={ey - er * 0.2} r={er * 0.18} fill="#fff" />
        </g>
      ))}
      {[[41, -1], [59, 1]].map(([x, s]) => (
        <path key={x} d={`M${x - 5.5} ${ey - er - 2.5 + (s === -1 ? 0.8 : 0)} Q${x} ${ey - er - 5.5} ${x + 5.5} ${ey - er - 2.5 + (s === 1 ? 0.8 : 0)}`} stroke={p.brow} strokeWidth={p.bushy ? 2.6 : 1.8} strokeLinecap="round" fill="none" />
      ))}
      <path d={`M50 ${ey + 2} Q47.5 ${my - 8} 49 ${my - 7} Q50 ${my - 6.5} 51 ${my - 7}`} stroke="#000" strokeOpacity="0.22" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      {p.mustache && (
        <path d={`M38 ${my - 3} Q44 ${my - 7} 50 ${my - 4} Q56 ${my - 7} 62 ${my - 3} Q56 ${my - 2} 50 ${my - 3} Q44 ${my - 2} 38 ${my - 3}Z`} fill={hair} />
      )}
      <path d={`M43 ${my} Q50 ${my + 2 + (p.mood ?? 0.2) * 7} 57 ${my}`} stroke="#8a3038" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {p.glasses && (
        <g stroke={p.glasses === "rect" ? "#1d1d22" : "#4a3524"} strokeWidth="1.5" fill="none">
          {p.glasses === "round" ? (
            <>
              <circle cx="41" cy={ey} r={er + 3.2} />
              <circle cx="59" cy={ey} r={er + 3.2} />
            </>
          ) : (
            <>
              <rect x="33" y={ey - 5.5} width="16" height="11" rx="2.5" />
              <rect x="51" y={ey - 5.5} width="16" height="11" rx="2.5" />
            </>
          )}
          <path d={`M${p.glasses === "round" ? 44.2 : 49} ${ey} L${p.glasses === "round" ? 55.8 : 51} ${ey}`} />
        </g>
      )}
      {p.freckles && [[36, 56], [40, 58], [44, 56], [56, 56], [60, 58], [64, 56]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="0.8" fill="#a0603a" />)}
    </svg>
  );
}
