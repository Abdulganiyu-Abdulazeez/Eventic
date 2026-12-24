"use client";

import { createContext, useContext, type CSSProperties, type ReactNode } from "react";

/** True inside a Muslim event. Everything dome-shaped below asks this before it draws. */
export const Domes = createContext<boolean | null>(null);

const n = (v: number) => Number(v.toFixed(2));

/* ---------- Loom: aso-oke strips in the event's own colours ---------- */

const MOTIFS: Array<(a: string, b: string, c: string) => ReactNode> = [
  // Diamonds
  (a, b, c) => (
    <>
      <rect width="60" height="60" fill={a} />
      <path d="M30 6 54 30 30 54 6 30Z" fill={b} />
      <path d="M30 18 42 30 30 42 18 30Z" fill={c} />
      <path d="M0 0h60M0 60h60" stroke={b} strokeWidth="3" />
    </>
  ),
  // Warp lines
  (a, b, c) => (
    <>
      <rect width="60" height="60" fill={a} />
      <path d="M10 0v60M16 0v60M44 0v60M50 0v60" stroke={b} strokeWidth="2.4" />
      <path d="M22 14h16M22 22h16M22 30h16M22 38h16M22 46h16" stroke={c} strokeWidth="2.6" />
    </>
  ),
  // Stepped blocks
  (a, b, c) => (
    <>
      <rect width="60" height="60" fill={a} />
      <path d="M0 0h20v10h20V0h20v20H50v20h10v20H40V50H20v10H0V40h10V20H0Z" fill={b} />
      <rect x="24" y="24" width="12" height="12" fill={c} />
    </>
  ),
  // Chevrons
  (a, b, c) => (
    <>
      <rect width="60" height="60" fill={a} />
      <path d="M0 14 30 0 60 14v10L30 10 0 24Z" fill={b} />
      <path d="M0 44 30 30 60 44v10L30 40 0 54Z" fill={c} />
    </>
  ),
  // Open weave holes, as in eleya cloth
  (a, b, c) => (
    <>
      <rect width="60" height="60" fill={a} />
      <rect x="12" y="8" width="14" height="18" rx="7" fill={c} />
      <rect x="34" y="34" width="14" height="18" rx="7" fill={c} />
      <path d="M0 30h60M0 0h60" stroke={b} strokeWidth="2" />
      <path d="M4 0v60M56 0v60" stroke={b} strokeWidth="3" />
    </>
  ),
];

const RICH = "var(--ui-rich)";
const DEEP = "var(--ui-deep)";
const GOLD = "var(--ui-accent)";
const DIM = "var(--ui-accent-deep)";
const SECOND = "var(--ui-second)";
const CLOTHS: Array<[number, string, string, string]> = [
  [0, RICH, DEEP, GOLD],
  [1, DEEP, SECOND, GOLD],
  [2, RICH, DIM, GOLD],
  [3, DEEP, RICH, DIM],
  [4, DIM, GOLD, DEEP],
  [1, RICH, GOLD, DEEP],
  [0, DEEP, SECOND, DIM],
];

export function Weave({ strips = 7, id, className = "" }: { strips?: number; id: string; className?: string }) {
  return (
    <div className={`ev-weave ${className}`} aria-hidden="true">
      {Array.from({ length: strips }, (_, i) => {
        const [m, a, b, c] = CLOTHS[i % CLOTHS.length];
        const pid = `${id}-${i}`;
        return (
          <div key={i} className="ev-strip" data-strip={i % 2 ? "up" : "down"}>
            <svg width="100%" height="100%">
              <defs>
                <pattern id={pid} width="60" height="60" patternUnits="userSpaceOnUse" patternTransform={`scale(${i % 3 === 1 ? 0.8 : 1.1})`}>
                  {MOTIFS[m](a, b, c)}
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill={`url(#${pid})`} />
            </svg>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Mihrab: star lattice and ogee arch. Portrait: flower trellis and a scooped picture frame ---------- */

function star(cx: number, cy: number, r: number): string {
  const p: string[] = [];
  for (let i = 0; i < 16; i++) {
    const rad = i % 2 ? r * 0.765 : r;
    const a = (Math.PI / 8) * i;
    p.push(`${n(cx + Math.cos(a) * rad)} ${n(cy + Math.sin(a) * rad)}`);
  }
  return `M${p.join("L")}Z`;
}

function Trellis({ className = "", cols = 9, rows = 6 }: { className?: string; cols?: number; rows?: number }) {
  const s = 100;
  const w = cols * s;
  const h = rows * s;
  const lines: string[] = [];
  for (let k = -rows; k <= cols; k++) {
    lines.push(`M${k * s} 0l${h} ${h}`, `M${(k + rows) * s} 0l${-h} ${h}`);
  }
  const flowers: string[] = [];
  const petal = "c-9 -7 -9 -19 0 -26c9 7 9 19 0 26";
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) flowers.push(`translate(${x * s} ${y * s})`);
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.2">
        {lines.map((d, i) => (
          <path key={i} d={d} pathLength={1} data-draw opacity="0.5" />
        ))}
        {flowers.map((t, i) => (
          <g key={`f${i}`} transform={t} fill="currentColor" stroke="none">
            {[45, 135, 225, 315].map((r) => (
              <path key={r} d={`M0 -4${petal}Z`} transform={`rotate(${r})`} />
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
}

export function FramePattern(props: { className?: string; cols?: number; rows?: number }) {
  return useContext(Domes) ? <StarLattice {...props} /> : <Trellis {...props} />;
}

function StarLattice({ className = "", cols = 9, rows = 6 }: { className?: string; cols?: number; rows?: number }) {
  const s = 100;
  const items: string[] = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) items.push(star(x * s, y * s, 50));
  return (
    <svg className={className} viewBox={`0 0 ${cols * s} ${rows * s}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        {items.map((d, i) => (
          <path key={i} d={d} pathLength={1} data-draw />
        ))}
        {items.map((d, i) => (
          <path key={`k${i}`} d={d} transform={`translate(${s / 2} ${s / 2})`} pathLength={1} data-draw opacity="0.45" />
        ))}
      </g>
    </svg>
  );
}

/** Ogee arch in a 0-1 box, for clipping photos and doors. */
const ARCH_UNIT =
  "M0 1V0.36C0 0.25 0.1 0.2 0.23 0.155C0.36 0.11 0.46 0.075 0.5 0C0.54 0.075 0.64 0.11 0.77 0.155C0.9 0.2 1 0.25 1 0.36V1Z";
const ARCH_200 =
  "M0 300V108C0 75 20 60 46 46.5C72 33 92 22.5 100 0C108 22.5 128 33 154 46.5C180 60 200 75 200 108V300Z";

/** Rectangle with its corners scooped out, like an engraved card. Drawn 2 wide by 3 tall. */
const SCOOP_UNIT =
  "M0.12 0H0.88A0.12 0.08 0 0 0 1 0.08V0.92A0.12 0.08 0 0 0 0.88 1H0.12A0.12 0.08 0 0 0 0 0.92V0.08A0.12 0.08 0 0 0 0.12 0Z";
const SCOOP_200 =
  "M24 0H176A24 24 0 0 0 200 24V276A24 24 0 0 0 176 300H24A24 24 0 0 0 0 276V24A24 24 0 0 0 24 0Z";

export function FrameDefs() {
  const domes = useContext(Domes);
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <clipPath id="ev-frame" clipPathUnits="objectBoundingBox">
          <path d={domes ? ARCH_UNIT : SCOOP_UNIT} />
        </clipPath>
      </defs>
    </svg>
  );
}

export function FrameLines({ className = "" }: { className?: string }) {
  const domes = useContext(Domes);
  return (
    <svg className={className} viewBox="-6 -8 212 314" preserveAspectRatio="none" aria-hidden="true">
      <path d={domes ? ARCH_200 : SCOOP_200} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" pathLength={1} data-frame-line />
    </svg>
  );
}

export function Lantern({ style, className = "" }: { style?: CSSProperties; className?: string }) {
  if (!useContext(Domes)) return null;
  return (
    <span className={`ev-lantern ${className}`} style={style} aria-hidden="true">
      <svg viewBox="0 0 60 130" width="60" height="130">
        <path d="M30 0v24" stroke="currentColor" strokeWidth="1.5" />
        <path d="M20 34c0-7 4-11 10-13 6 2 10 6 10 13Z" fill="currentColor" />
        <path d="M14 38h32l6 26-8 34H16L8 64Z" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M22 38l-4 26 6 34M38 38l4 26-6 34M8 64h44" fill="none" stroke="currentColor" strokeWidth="1.3" />
        <ellipse className="ev-flame" cx="30" cy="70" rx="7" ry="13" fill="currentColor" />
        <path d="M18 98h24l-3 8H21ZM30 106v14" fill="currentColor" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </span>
  );
}

/** Olive branch that stands where the lanterns would hang. Drawn growing to the right. */
export function Sprig({ className = "" }: { className?: string }) {
  if (useContext(Domes)) return null;
  const at = (t: number) => [24 + 120 * t * t, 500 - 480 * t] as const;
  const leaves: ReactNode[] = [];
  for (let i = 1; i <= 15; i++) {
    const t = i / 15.5;
    const [x, y] = at(t);
    const lean = (Math.atan2(240 * t, 480) * 180) / Math.PI;
    const s = 1.15 - t * 0.55;
    for (const side of [-1, 1]) {
      leaves.push(
        <path
          key={`${i}${side}`}
          d="M0 0C-13 -16 -12 -44 0 -62C12 -44 13 -16 0 0Z"
          transform={`translate(${n(x)} ${n(y)}) rotate(${n(lean + side * (52 - t * 18))}) scale(${n(s * (side > 0 ? 1 : 0.88))})`}
          fill={(i + side) % 3 ? "currentColor" : "var(--ui-accent-deep)"}
          opacity={i % 2 ? 0.85 : 0.65}
        />
      );
    }
    if (i % 4 === 2) leaves.push(<circle key={`o${i}`} cx={n(x + 15)} cy={n(y + 5)} r={n(7 * s)} fill="var(--ui-second)" />);
  }
  return (
    <svg className={`ev-sprig ${className}`} viewBox="-50 -30 260 540" aria-hidden="true">
      <path d="M24 500C24 340 60 120 144 20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      {leaves}
    </svg>
  );
}

/* ---------- Garden: a vine that grows as it is drawn ---------- */

export function Vine({ length = 900, flip = false, className = "", seed = 1 }: { length?: number; flip?: boolean; className?: string; seed?: number }) {
  const W = 180;
  const at = (y: number) => 90 + Math.sin(y / 88 + seed) * 40 + Math.sin(y / 37 + seed * 2) * 9;
  let stem = `M${n(at(0))} 0`;
  for (let y = 12; y <= length; y += 12) stem += `L${n(at(y))} ${y}`;
  const parts: ReactNode[] = [];
  const count = Math.floor(length / 46);
  for (let i = 1; i < count; i++) {
    const y = i * 46;
    const x = at(y);
    const side = i % 2 ? 1 : -1;
    if (i % 5 === 2) {
      const cx = n(x + side * 30);
      parts.push(
        <g key={i} data-bloom style={{ transformOrigin: `${cx}px ${y}px` }}>
          {Array.from({ length: 6 }, (_, k) => (
            <ellipse key={k} cx={cx} cy={y - 13} rx="7" ry="13" fill="var(--ui-second)" opacity="0.92" transform={`rotate(${k * 60} ${cx} ${y})`} />
          ))}
          <circle cx={cx} cy={y} r="6" fill="var(--ui-accent)" />
        </g>
      );
    } else {
      const s = 30 + ((i * 7 + seed * 5) % 16);
      parts.push(
        <path
          key={i}
          data-leaf
          style={{ transformOrigin: `${n(x)}px ${y}px` }}
          d={`M${n(x)} ${y}q${n(side * s * 0.35)} ${n(-s * 0.7)} ${n(side * s)} ${n(-s * 0.55)}q${n(-side * s * 0.2)} ${n(s * 0.65)} ${n(-side * s)} ${n(s * 0.55)}Z`}
          fill={i % 3 ? "var(--ui-accent)" : "var(--ui-accent-deep)"}
          opacity={i % 3 ? 0.75 : 0.95}
        />
      );
    }
  }
  return (
    <svg className={`ev-vine ${className}`} viewBox={`0 0 ${W} ${length}`} width={W} height={length} style={flip ? { transform: "scaleX(-1)" } : undefined} aria-hidden="true">
      <path d={stem} fill="none" stroke="var(--ui-accent-deep)" strokeWidth="2.6" strokeLinecap="round" pathLength={1} data-stem />
      {parts}
    </svg>
  );
}

/* ---------- Carnival ---------- */

export function Bunting({ flags = 18 }: { flags?: number }) {
  const w = 1440 / flags;
  const y = (x: number) => 16 + Math.sin((x / 1440) * Math.PI * 3) ** 2 * 34;
  const fills = ["var(--ui-accent)", "var(--ui-second)", "var(--ui-ink)", "var(--ui-rich)"];
  let rope = `M0 ${n(y(0))}`;
  for (let x = 20; x <= 1440; x += 20) rope += `L${x} ${n(y(x))}`;
  return (
    <svg className="ev-bunting" viewBox="0 0 1440 120" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <path d={rope} fill="none" stroke="var(--ui-ink)" strokeWidth="2" />
      {Array.from({ length: flags }, (_, i) => {
        const a = i * w + 6;
        const b = (i + 1) * w - 6;
        return (
          <path
            key={i}
            className="ev-flag"
            style={{ transformOrigin: `${n((a + b) / 2)}px ${n(y(a))}px`, animationDelay: `${n(-i * 0.23)}s` }}
            d={`M${n(a)} ${n(y(a))}L${n(b)} ${n(y(b))}L${n((a + b) / 2)} ${n(y((a + b) / 2) + 58)}Z`}
            fill={fills[i % fills.length]}
          />
        );
      })}
    </svg>
  );
}

export function Burst({ points = 18, className = "", children }: { points?: number; className?: string; children?: ReactNode }) {
  const p: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? 41 : 50;
    const a = (Math.PI / points) * i;
    p.push(`${n(50 + Math.cos(a) * r)},${n(50 + Math.sin(a) * r)}`);
  }
  return (
    <span className={`ev-burst ${className}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <polygon points={p.join(" ")} fill="currentColor" />
      </svg>
      <span>{children}</span>
    </span>
  );
}

/** Folded cloth in the event's colours, for an outfit without a photo. Each name gets its own cut. */
export function OutfitCloth({ id, name }: { id: string; name: string }) {
  const seed = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return (
    <div className="ev-drapecloth" role="img" aria-label={`Cloth in the event colours for ${name}`}>
      <div style={{ position: "absolute", inset: 0, left: `${-(seed % 5) * 34}%`, width: `${240 + (seed % 3) * 60}%` }}>
        <Weave id={id} strips={10} />
      </div>
    </div>
  );
}
