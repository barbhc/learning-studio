import type { CSSProperties, ReactNode } from "react";
import { groupOf, rankOf, tileName, WINDS } from "../../core/tiles.ts";

/*
 * A mahjong tile drawn for this app: an ivory face with circles, sticks or characters. The
 * drawings are our own simple layouts, not copied from any set. Colours come from tokens.css.
 */

const BLUE = "var(--tile-blue)";
const GREEN = "var(--tile-green)";
const RED = "var(--tile-red)";
const NUM = ["一", "二", "三", "四", "五", "六", "七", "八", "九"];
const WIND_CHAR = ["東", "南", "西", "北"];
const DRAGON_CHAR = ["中", "發"];

/** Where n circles or sticks sit on a 60 by 80 face. */
const LAY: Record<number, [number, number][]> = {
  1: [[30, 40]],
  2: [[30, 24], [30, 56]],
  3: [[16, 18], [30, 40], [44, 62]],
  4: [[18, 24], [42, 24], [18, 56], [42, 56]],
  5: [[18, 20], [42, 20], [30, 40], [18, 60], [42, 60]],
  6: [[18, 18], [42, 18], [18, 40], [42, 40], [18, 62], [42, 62]],
  7: [[14, 14], [30, 20], [46, 26], [18, 46], [42, 46], [18, 66], [42, 66]],
  8: [[18, 14], [42, 14], [18, 31], [42, 31], [18, 49], [42, 49], [18, 66], [42, 66]],
  9: [[14, 18], [30, 18], [46, 18], [14, 40], [30, 40], [46, 40], [14, 62], [30, 62], [46, 62]],
};

const glyph = (x: number, y: number, size: number, fill: string, ch: string, key?: string) => (
  <text key={key} x={x} y={y} textAnchor="middle" fontSize={size} style={{ fill, fontFamily: "var(--font-serif)" }}>
    {ch}
  </text>
);

function face(t: number): ReactNode {
  const g = groupOf(t);
  const n = rankOf(t);
  if (g === 0) {
    if (n === 1)
      return (
        <>
          <circle cx="30" cy="40" r="17" style={{ fill: "none", stroke: BLUE, strokeWidth: 4 }} />
          <circle cx="30" cy="40" r="9" style={{ fill: "none", stroke: RED, strokeWidth: 3 }} />
          <circle cx="30" cy="40" r="3" style={{ fill: GREEN }} />
        </>
      );
    const r = n <= 4 ? 9 : n <= 6 ? 7.5 : 6.2;
    return LAY[n]!.map(([x, y], i) => {
      const red = (n === 5 && i === 2) || (n === 7 && i < 3) || (n === 9 && i < 3);
      return (
        <g key={i}>
          <circle cx={x} cy={y} r={r} style={{ fill: "none", stroke: red ? RED : i % 2 ? GREEN : BLUE, strokeWidth: n > 6 ? 2.6 : 3 }} />
          <circle cx={x} cy={y} r={r / 3} style={{ fill: BLUE }} />
        </g>
      );
    });
  }
  if (g === 1) {
    if (n === 1)
      // the 1 of bamboo is a bird
      return (
        <>
          <ellipse cx="30" cy="44" rx="13" ry="10" style={{ fill: GREEN }} />
          <circle cx="40" cy="31" r="6" style={{ fill: GREEN }} />
          <path d="M45 30 l6 2 l-6 2z" style={{ fill: RED }} />
          <path d="M18 44 L6 36 L10 50z" style={{ fill: BLUE }} />
          <path d="M26 54 v10 M33 54 v10" style={{ stroke: RED, strokeWidth: 2 }} />
        </>
      );
    const h = n <= 4 ? 24 : n <= 6 ? 18 : 15;
    return LAY[n]!.map(([x, y], i) => (
      <g key={i}>
        <rect x={x - 3} y={y - h / 2} width="6" height={h} rx="3" style={{ fill: (n === 5 && i === 2) || (n === 7 && i === 0) ? RED : GREEN }} />
        <path d={`M${x - 3} ${y} h6`} style={{ stroke: BLUE, strokeWidth: 1.4 }} />
      </g>
    ));
  }
  if (g === 2) return [glyph(30, 34, 24, BLUE, NUM[n - 1]!, "n"), glyph(30, 66, 26, RED, "萬", "w")];
  if (g === 3) return glyph(30, 52, 34, BLUE, WIND_CHAR[t - 27]!);
  // the white dragon is a blank face with a blue frame
  if (t === 33) return <rect x="13" y="16" width="34" height="48" rx="3" style={{ fill: "none", stroke: BLUE, strokeWidth: 4 }} />;
  return glyph(30, 53, 36, t === 31 ? RED : GREEN, DRAGON_CHAR[t - 31]!);
}

/** The small index in the corner: the number of a suit tile, the letter of a wind. */
function corner(t: number) {
  const g = groupOf(t);
  const s = g < 3 ? String(rankOf(t)) : g === 3 ? WINDS[t - 27]![0]! : "";
  return s ? (
    <text x="6" y="12" fontSize="10" style={{ fill: "var(--tile-index)", fontFamily: "var(--font-mono)" }}>
      {s}
    </text>
  ) : null;
}

/**
 * One tile. `label` is what a screen reader hears; leave it out to hear the tile's name, or pass a
 * neutral label when the tile is a question.
 */
export function Tile({ t, size = "m", label, style }: { t: number; size?: "s" | "m" | "l"; label?: string; style?: CSSProperties }) {
  return (
    // design-rules: allow inline-svg (a tile is a drawing of a game piece, not an icon)
    <svg className={`tile tile-${size}`} viewBox="0 0 60 80" role="img" aria-label={label ?? tileName(t)} style={style}>
      <rect x="1" y="1" width="58" height="78" rx="7" style={{ fill: "var(--tile-face)", stroke: "var(--tile-edge)", strokeWidth: 2 }} />
      {face(t)}
      {corner(t)}
    </svg>
  );
}

/**
 * A row of tiles. Hidden: numbered, with no names, as a question. Shown: each tile's name below it.
 */
export function TileRow({ tiles, named, size = "m" }: { tiles: number[]; named: boolean; size?: "s" | "m" | "l" }) {
  const many = tiles.length > 1;
  const words = named && tiles.length <= 6; // a long hand is read in the answer below it, not under each tile
  return (
    <ol className="tile-row" aria-label={named ? "The tiles" : "The tiles in the question"}>
      {tiles.map((t, i) => (
        <li key={i}>
          <Tile t={t} size={size} label={named ? tileName(t) : many ? `Tile ${i + 1}` : "The tile in the question"} />
          {(many || named) && <span className="tile-cap">{words ? (many ? `${i + 1}. ${tileName(t)}` : tileName(t)) : `${i + 1}`}</span>}
        </li>
      ))}
    </ol>
  );
}
