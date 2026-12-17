// Desenhos das escalas clínicas da ficha. Tudo em SVG no próprio código:
// não baixa imagem, não ocupa armazenamento e fica nítido em qualquer tela.
// Traço em cinza; a área em destaque usa a cor de cada opção.

const INK = "#64748b";
const SKIN = "#f3e3d6";
const SKIN_DARK = "#e6cdb9";

function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <svg viewBox="0 0 120 80" role="img" aria-label={label} className="h-full w-full">
      {children}
    </svg>
  );
}

// Corte da pele (cicatrizes de acne)
function Scar({ kind }: { kind: "icepick" | "boxcar" | "rolling" | "hyper" }) {
  const top = 34;
  const surface =
    kind === "icepick" ? `M0 ${top} H52 L58 70 L62 ${top} H120`
    : kind === "boxcar" ? `M0 ${top} H40 V52 H80 V${top} H120`
    : kind === "rolling" ? `M0 ${top} C20 ${top} 25 52 42 52 C55 52 60 ${top} 72 ${top} C84 ${top} 88 50 100 50 C110 50 112 ${top} 120 ${top}`
    : `M0 ${top} H36 C42 ${top} 44 16 60 16 C76 16 78 ${top} 84 ${top} H120`;
  return (
    <Frame label={kind}>
      <path d={`${surface} V80 H0 Z`} fill={SKIN} />
      <path d={`M0 62 H120`} stroke={SKIN_DARK} strokeWidth="10" opacity="0.6" />
      <path d={surface} fill="none" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
    </Frame>
  );
}

// Rosto de frente com a área das manchas em destaque
function Face({ zone }: { zone: "centro" | "malar" | "mandib" }) {
  const hi = "#b45309";
  return (
    <Frame label={zone}>
      <ellipse cx="60" cy="42" rx="27" ry="34" fill={SKIN} stroke={INK} strokeWidth="1.8" />
      {zone === "centro" && (
        <g fill={hi} opacity="0.35">
          <ellipse cx="60" cy="18" rx="15" ry="6" />
          <rect x="55" y="26" width="10" height="20" rx="5" />
          <ellipse cx="60" cy="53" rx="9" ry="3" />
          <ellipse cx="60" cy="68" rx="7" ry="4" />
        </g>
      )}
      {zone === "malar" && (
        <g fill={hi} opacity="0.35">
          <ellipse cx="44" cy="44" rx="9" ry="7" />
          <ellipse cx="76" cy="44" rx="9" ry="7" />
        </g>
      )}
      {zone === "mandib" && (
        <path d="M36 58 C42 72 52 76 60 76 C68 76 78 72 84 58" fill="none" stroke={hi} strokeWidth="7" opacity="0.35" strokeLinecap="round" />
      )}
      <path d="M48 34 h7 M65 34 h7" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M60 36 v11 h-3" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M53 58 q7 4 14 0" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
    </Frame>
  );
}

// Olho com a olheira (cor e forma mudam por tipo)
function Eye({ kind }: { kind: "pigment" | "vascular" | "structural" | "mixed" }) {
  const shade = kind === "pigment" ? "#8a5a3c" : kind === "vascular" ? "#6d5a9c" : kind === "structural" ? "#475569" : "#7a5a6e";
  return (
    <Frame label={kind}>
      <rect x="0" y="0" width="120" height="80" fill={SKIN} />
      {kind === "structural" ? (
        <path d="M22 52 C40 66 80 66 98 52" fill="none" stroke={shade} strokeWidth="5" opacity="0.45" strokeLinecap="round" />
      ) : (
        <ellipse cx="60" cy="52" rx="36" ry="11" fill={shade} opacity={kind === "mixed" ? 0.3 : 0.38} />
      )}
      {kind === "mixed" && <path d="M26 58 C44 68 76 68 94 58" fill="none" stroke="#475569" strokeWidth="3" opacity="0.4" strokeLinecap="round" />}
      <path d="M24 38 C40 22 80 22 96 38 C80 50 40 50 24 38 Z" fill="#fff" stroke={INK} strokeWidth="1.8" />
      <circle cx="60" cy="37" r="9" fill="#5b4636" />
      <circle cx="60" cy="37" r="4" fill="#1f1a17" />
      <path d="M22 22 C42 10 78 10 98 22" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
    </Frame>
  );
}

// Silhueta do tronco (distribuição de gordura)
function Body({ kind }: { kind: "android" | "gynoid" }) {
  const d = kind === "android"
    ? "M46 6 h28 l6 14 c10 10 12 24 10 34 c-2 8 -6 12 -10 14 l-2 12 h-36 l-2 -12 c-4 -2 -8 -6 -10 -14 c-2 -10 0 -24 10 -34 z"
    : "M48 6 h24 l4 14 c2 8 0 14 -2 20 c10 6 16 16 14 26 l-2 14 h-52 l-2 -14 c-2 -10 4 -20 14 -26 c-2 -6 -4 -12 -2 -20 z";
  return (
    <Frame label={kind}>
      <path d={d} fill={SKIN} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      {kind === "android"
        ? <ellipse cx="60" cy="46" rx="20" ry="16" fill="#059669" opacity="0.25" />
        : <ellipse cx="60" cy="66" rx="28" ry="11" fill="#059669" opacity="0.25" />}
    </Frame>
  );
}

// Textura de celulite: quanto maior o grau, mais furinhos e mais fundos
function Cellulite({ grade }: { grade: 1 | 2 | 3 | 4 }) {
  const dots = [
    [20, 24], [52, 18], [88, 26], [34, 50], [70, 46], [100, 56], [18, 66], [58, 68], [86, 70], [44, 34], [76, 32], [26, 40],
  ].slice(0, grade * 3);
  return (
    <Frame label={`grau ${grade}`}>
      <rect x="4" y="6" width="112" height="68" rx="14" fill={SKIN} stroke={INK} strokeWidth="1.6" />
      {dots.map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx={2.5 + grade * 1.3} ry={1.6 + grade * 0.9} fill={SKIN_DARK} stroke="#b08a70" strokeWidth={0.6 + grade * 0.25} />
      ))}
      {grade === 4 && <circle cx="60" cy="40" r="7" fill="none" stroke="#e11d48" strokeWidth="1.6" strokeDasharray="3 2" />}
    </Frame>
  );
}

// Topo da cabeça visto de cima (Ludwig): área rala cresce com o grau
function Hair({ grade }: { grade: 1 | 2 | 3 }) {
  return (
    <Frame label={`grau ${grade}`}>
      <ellipse cx="60" cy="42" rx="30" ry="34" fill="#4b3a2f" stroke={INK} strokeWidth="1.6" />
      <ellipse cx="60" cy="36" rx={4 + grade * 6} ry={8 + grade * 7} fill={SKIN} opacity={0.55 + grade * 0.12} />
      <path d="M60 10 V70" stroke={SKIN} strokeWidth={1 + grade} opacity="0.9" />
    </Frame>
  );
}

export function FichaArt({ art }: { art: string }) {
  switch (art) {
    case "scar-icepick": return <Scar kind="icepick" />;
    case "scar-boxcar": return <Scar kind="boxcar" />;
    case "scar-rolling": return <Scar kind="rolling" />;
    case "scar-hyper": return <Scar kind="hyper" />;
    case "face-centro": return <Face zone="centro" />;
    case "face-malar": return <Face zone="malar" />;
    case "face-mandib": return <Face zone="mandib" />;
    case "eye-pigment": return <Eye kind="pigment" />;
    case "eye-vascular": return <Eye kind="vascular" />;
    case "eye-structural": return <Eye kind="structural" />;
    case "eye-mixed": return <Eye kind="mixed" />;
    case "body-android": return <Body kind="android" />;
    case "body-gynoid": return <Body kind="gynoid" />;
    case "cel-1": return <Cellulite grade={1} />;
    case "cel-2": return <Cellulite grade={2} />;
    case "cel-3": return <Cellulite grade={3} />;
    case "cel-4": return <Cellulite grade={4} />;
    case "hair-1": return <Hair grade={1} />;
    case "hair-2": return <Hair grade={2} />;
    case "hair-3": return <Hair grade={3} />;
    default: return null;
  }
}
