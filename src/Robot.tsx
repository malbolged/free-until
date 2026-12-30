/** Our robot, drawn one square at a time. Each letter is a colour. */
const BODY = [
  ".......RR.......",
  ".......KK.......",
  "..KKKKKKKKKKKK..",
  "..KWWWWWWWWWWK..",
  "..KWSSSSSSSSWK..",
  ".KKWSSSSSSSSWKK.",
  ".KKWSSSSSSSSWKK.",
  "..KWSSSSSSSSWK..",
  "..KGGGGGGGGGGK..",
  "..KKKKKKKKKKKK..",
  "....KTTTTTTK....",
  "..KKKTWWWWTKKK..",
  "..KKKTTTTTTKKK..",
  "....KKKKKKKK....",
];
const LEG = ["KK.", "KK.", "KKK"];

const EYES = {
  idle: ["........", ".EE..EE.", ".EE..EE.", "........"],
  happy: [".EE..EE.", "........", ".E....E.", "..EEEE.."],
  bonk: ["E.E..E.E", ".E....E.", "E.E..E.E", "........"],
  puzzled: [".EEE....", ".E.E.EE.", ".EEE.EE.", "........"],
};
export type Mood = keyof typeof EYES;

const PAINT: Record<string, string> = {
  K: "var(--black)",
  W: "#fff",
  G: "#d3d7dc",
  S: "#14212b",
  R: "var(--red)",
  T: "var(--suit, var(--blue))",
  E: "#8dffb0",
};

/** Turns a picture made of letters into one path per colour. */
function paths(rows: string[], dx = 0, dy = 0) {
  const found: Record<string, string> = {};
  rows.forEach((row, y) => {
    for (const { 0: run, index } of row.matchAll(/([A-Z])\1*/g)) {
      const colour = run.charAt(0);
      found[colour] =
        `${found[colour] ?? ""}M${index + dx} ${y + dy}h${run.length}v1h-${run.length}z`;
    }
  });
  return Object.entries(found).map(([colour, d]) => (
    <path key={colour} fill={PAINT[colour]} d={d} />
  ));
}

const body = paths(BODY);
const legs = [paths(LEG, 4, 14), paths(LEG, 9, 14)];

export function Robot({
  mood = "idle",
  walking = false,
  className = "",
}: {
  mood?: Mood;
  walking?: boolean;
  className?: string;
}) {
  return (
    <svg
      className={`robot ${className}`}
      viewBox="0 0 16 17"
      shapeRendering="crispEdges"
      data-mood={mood}
      data-walking={walking || undefined}
      aria-hidden="true"
    >
      <g className="leg">{legs[0]}</g>
      <g className="leg other">{legs[1]}</g>
      <g className="torso">
        {body}
        <g className="eyes">{paths(EYES[mood], 4, 4)}</g>
      </g>
    </svg>
  );
}
