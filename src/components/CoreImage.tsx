import type { ReactNode } from "react";
import { apricot, blue, coral, deep, ice, ink, jade, lime, mint, paper, peach, skins, wine } from "./art-tones";
import { outlined } from "./cartoon";

/* One picture per root, prefix family, particle and core word, drawn from the "image" sentence in roots.json.
   Field: 160 x 120, ground line at y 100. Keys are the content IDs, words or affixes. */
type Skin = keyof typeof skins;
const last = (path: string) => path.match(/(-?[\d.]+)[ ,](-?[\d.]+)$/)!.slice(1);

/* A small full figure: head at 0,30, feet on the ground at y 100. */
function Fig({
  x,
  y = 0,
  size = 1,
  head = [0, 30],
  body = "M0 50V66",
  arms = ["M-7 50L-12 70", "M7 50L12 70"],
  legs = ["M-4 72L-6 98", "M4 72L6 98"],
  top = coral,
  pants = ink,
  skin = "light",
  hair = ink,
  look = 1,
}: {
  x: number;
  y?: number;
  size?: number;
  head?: readonly [number, number];
  body?: string;
  arms?: readonly string[];
  legs?: readonly string[];
  top?: string;
  pants?: string;
  skin?: Skin;
  hair?: string;
  look?: -1 | 0 | 1;
}) {
  const [face, shade] = skins[skin];
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      {legs.map((path) => (
        <path key={path} d={path} stroke={ink} strokeWidth="12.5" />
      ))}
      {legs.map((path) => (
        <path key={path} d={path} stroke={pants === ink ? "#5a3a48" : pants} strokeWidth="8" />
      ))}
      <path d={body} stroke={ink} strokeWidth="24.5" />
      <path d={body} stroke={top} strokeWidth="20" />
      <g transform={`translate(${head[0]} ${head[1] - 2})`}>
        <path d="M0 8V16" stroke={shade} strokeWidth="6" />
        <circle r="14.5" fill={face} />
        <circle cx={look * 3 - 8} cy="6" r="2.4" fill={coral} stroke="none" opacity=".4" />
        <circle cx={look * 3 + 8} cy="6" r="2.4" fill={coral} stroke="none" opacity=".4" />
        <g transform={`translate(${look * 3.5} 0)`} strokeWidth="1">
          <ellipse cx="-4.2" cy="1" rx="3.3" ry="4.2" fill="#fff" />
          <ellipse cx="4.2" cy="1" rx="3.3" ry="4.2" fill="#fff" />
          <circle cx={look - 4.2} cy="1.6" r="2.1" fill={ink} stroke="none" />
          <circle cx={look + 4.2} cy="1.6" r="2.1" fill={ink} stroke="none" />
          <path d="M-3 7.6Q0 9 3 7.6 2.5 11.5 0 11.5T-3 7.6Z" fill={wine} />
        </g>
        <path d="M-15 2C-19-20 19-20 15 2 13-3 10-6 6-7Q-6-3-15 2Z" fill={hair} />
      </g>
      {arms.map((path) => (
        <g key={path}>
          <path d={path} stroke={ink} strokeWidth="11.5" />
          <path d={path} stroke={top} strokeWidth="7.5" />
          <circle cx={last(path)[0]} cy={last(path)[1]} r="5" fill={face} />
        </g>
      ))}
    </g>
  );
}
/* An open hand seen from the palm; `up` lists the raised fingers, 0 (thumb) to 4. */
function Hand({
  x,
  y,
  turn = 0,
  flip = false,
  up = [0, 1, 2, 3, 4],
  size = 1,
  sleeve = coral,
  skin = "light",
}: {
  x: number;
  y: number;
  turn?: number;
  flip?: boolean;
  up?: readonly number[];
  size?: number;
  sleeve?: string;
  skin?: Skin;
}) {
  const [face, shade] = skins[skin];
  const palm = "M-15-8h30v16q0 12-12 12h-6q-12 0-12-12z";
  const fingers = [
    ...[1, 2, 3, 4].map((finger) => {
      const at = -19 + finger * 7.6;
      const raised = up.includes(finger);
      return { raised, d: `M${at}-4V${raised ? [-28, -33, -31, -24][finger - 1] : -9}` };
    }),
    { raised: up.includes(0), d: up.includes(0) ? "M-13 10-25-4" : "M-12 10Q-4 10 2 4" },
  ];
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${flip ? -size : size} ${size})`}>
      <path d="M-9 16h18v26H-9z" fill={face} />
      <path d="M-12 26h24v30h-24z" fill={sleeve} />
      <path d={palm} fill={face} strokeWidth="4.4" />
      {fingers.map((finger) => (
        <path key={finger.d} d={finger.d} stroke={ink} strokeWidth="11.2" />
      ))}
      <path d={palm} fill={face} stroke="none" />
      {fingers.map((finger) => (
        <path key={finger.d} d={finger.d} stroke={finger.raised ? face : shade} strokeWidth="6.8" />
      ))}
      <path d="M-6 8Q0 12 7 7" stroke={shade} strokeWidth="2.2" />
    </g>
  );
}
/* A closed hand coming from the left, knuckles right. */
const Grip = ({
  x,
  y,
  turn = 0,
  flip = false,
  sleeve = coral,
  skin = "light",
}: {
  x: number;
  y: number;
  turn?: number;
  flip?: boolean;
  sleeve?: string;
  skin?: Skin;
}) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${flip ? -1 : 1} 1)`}>
    <path d="M-60-11h36v22h-36z" fill={sleeve} />
    <path d="M-28-9h18V9h-18z" fill={skins[skin][0]} />
    <path d="M-14-15H6q9 0 9 9V6q0 9-9 9h-20z" fill={skins[skin][0]} />
    <path d="M2-8h9M2-1h9M2 6h8" stroke={skins[skin][1]} strokeWidth="2.2" />
    <path d="M-12-13Q-2-20 4-13" stroke={skins[skin][1]} strokeWidth="6" />
  </g>
);
const Box = ({
  x,
  y,
  w = 30,
  h = 26,
  fill = apricot,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  fill?: string;
}) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M0 0h${w}v${h}H0z`} fill={fill} />
    <path d={`M0 0h${w}v6H0z`} fill={ink} stroke="none" opacity=".12" />
    <path d={`M${w / 2 - 4} 0h8v11h-8z`} fill={paper} />
  </g>
);
const Tree = ({ x, size = 1 }: { x: number; size?: number }) => (
  <g transform={`translate(${x} 100) scale(${size})`}>
    <path d="M0 0V-34M0-20l11-11" stroke={wine} strokeWidth="7" />
    <path
      d="M-24-44a15 15 0 0 1 8-25 18 18 0 0 1 33-1 15 15 0 0 1 8 26 13 13 0 0 1-17 7 13 13 0 0 1-15 1 13 13 0 0 1-17-8z"
      fill={jade}
    />
  </g>
);
const Arrow = ({ d, tip, color = coral, width = 5 }: { d: string; tip: string; color?: string; width?: number }) => (
  <>
    <path d={d + tip} stroke={ink} strokeWidth={width + 4.4} />
    <path d={d + tip} stroke={color} strokeWidth={width} />
  </>
);
const Face = ({
  x,
  y,
  turn = 1,
  mouth = false,
  skin = "light",
  hair = ink,
  top = coral,
  closed = false,
}: {
  x: number;
  y: number;
  turn?: 1 | -1;
  mouth?: boolean;
  skin?: Skin;
  hair?: string;
  top?: string;
  closed?: boolean;
}) => (
  <g transform={`translate(${x} ${y}) scale(${turn} 1)`}>
    <path d="M-34 62V48Q-32 32-12 30L8 32Q24 36 26 62Z" fill={top} />
    <path d="M-12 14H10V32Q0 40-12 32Z" fill={skins[skin][1]} />
    <path d="M-22-6C-22-32 22-32 22-8L28 4Q28 7 22 7V14Q20 24 8 24-22 24-22-6Z" fill={skins[skin][0]} />
    <path d="M-24 8C-32-36 20-42 24-14 10-14 2-18-4-20-4-8-10-6-12 2Z" fill={hair} />
    <circle cx="-10" cy="4" r="5" fill={skins[skin][0]} />
    <circle cx="6" cy="11" r="4" fill={coral} stroke="none" opacity=".4" />
    {closed ? (
      <path d="M7-3q5 5 10 0" strokeWidth="2.4" />
    ) : (
      <>
        <ellipse cx="13" cy="-3" rx="5" ry="6.5" fill="#fff" strokeWidth="1.5" />
        <circle cx="15" cy="-2" r="3.2" fill={ink} stroke="none" />
        <circle cx="16" cy="-3.5" r="1.1" fill="#fff" stroke="none" />
      </>
    )}
    {mouth ? (
      <path d="M23 8Q9 9 12 16T21 20Z" fill={wine} strokeWidth="1.8" />
    ) : (
      <path d="M12 14q5 4 10-1" strokeWidth="2.2" />
    )}
  </g>
);
const Bubble = ({
  x,
  y,
  w = 44,
  fill = paper,
  flip = false,
}: {
  x: number;
  y: number;
  w?: number;
  fill?: string;
  flip?: boolean;
}) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M8 0H${w - 8}a8 8 0 0 1 8 8V20a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Z`} fill={fill} />
    <path d={flip ? `M${w - 18} 28l10 10 1-13` : "M18 28 8 38 7 26"} fill={fill} />
    <path d={`M10 10H${w - 10}M10 18H${w - 18}`} stroke={ink} strokeWidth="3" />
  </g>
);
const Sprout = ({ tall = false }: { tall?: boolean }) => (
  <>
    <path d="M44 104q36-34 72 0z" fill={wine} />
    <path d={tall ? "M80 92V34" : "M80 92V58"} stroke={jade} strokeWidth="6" />
    <g transform={tall ? "translate(0 -26)" : undefined}>
      <path d="M80 62C56 62 48 48 48 36 68 34 80 46 80 62ZM80 56C82 38 94 28 112 30 114 48 100 58 80 56Z" fill={jade} />
      <path d="M80 62 60 44M80 56 100 40" stroke="#5f7a4d" strokeWidth="2.2" />
    </g>
    {tall && (
      <path d="M80 76C64 76 58 68 57 60 70 59 79 66 80 76ZM80 82c14 0 21-7 23-15-13-2-21 4-23 15Z" fill="#94b07d" />
    )}
  </>
);
const step = ["M-2 70L-16 86-14 98", "M2 70L14 84 18 98"] as const;
const carry = ["M-6 50Q0 66 18 64", "M7 52Q12 60 24 58"] as const;

type Picture = readonly [background: string, ground: string | null, drawing: ReactNode];
const pictures: Record<string, Picture> = {
  // Roots
  tempor: [
    peach,
    apricot,
    <>
      <path d="M52 14h56v9H52zM52 91h56v9H52z" fill={wine} />
      <path d="M58 23h44c0 20-14 26-18 34 4 8 18 14 18 34H58c0-20 14-26 18-34-4-8-18-14-18-34z" fill={paper} />
      <path d="M64 36h32c-3 9-12 13-15 20h-2c-3-7-12-11-15-20zM62 91c2-13 10-17 18-17s16 4 18 17z" fill={coral} />
      <path d="M80 56v20" stroke={coral} strokeWidth="2.6" strokeDasharray="1 5" />
    </>,
  ],
  temper: [
    ice,
    blue,
    <>
      <path d="M14 26h30v12H32v16H20V38h-6zM146 26h-30v12h12v16h12V38h6z" fill={ink} />
      <circle cx="26" cy="22" r="6" fill={coral} />
      <circle cx="134" cy="22" r="6" fill={deep} />
      <path d="M27 56Q42 60 56 74M134 56Q118 60 104 74" strokeWidth="7" stroke={blue} />
      <path d="M27 56Q42 60 56 74" strokeWidth="7" stroke={coral} />
      <path d="M36 72h88l-10 34H46z" fill={paper} />
      <path d="M42 80h38v22H48z" fill={coral} />
      <path d="M80 80h38l-6 22H80z" fill={blue} />
      <path d="M66 80h28l-3 22H69z" fill={apricot} />
      <path d="M70 60q-5-6 0-12M84 60q-5-6 0-12" stroke={coral} strokeWidth="3" />
    </>,
  ],
  tempt: [
    peach,
    coral,
    <>
      <ellipse cx="106" cy="98" rx="44" ry="7" fill={paper} />
      <path d="M84 66 134 56V92H84z" fill={apricot} />
      <path d="M84 66 134 56 126 48z" fill={paper} />
      <path d="M84 78h50" stroke={paper} strokeWidth="6" />
      <circle cx="118" cy="46" r="7" fill={coral} />
      <path d="M0 40h26v24H0z" fill={deep} />
      <path d="M24 42h22q10 0 14 6l16 12" stroke={skins.light[0]} strokeWidth="8" />
      <path d="M24 42h22v20H24z" fill={skins.light[0]} />
      <path d="M44 58h12M42 64h8" stroke={skins.light[1]} strokeWidth="6" />
    </>,
  ],
  temn: [
    mint,
    jade,
    <>
      <path d="M22 66h50v36H22z" fill={wine} />
      <Fig
        x={47}
        y={-6}
        size={0.72}
        arms={["M-7 50Q-18 60-4 62", "M7 50Q20 60 4 64"]}
        top={ink}
        legs={["M-4 72L-5 97", "M4 72L5 97"]}
      />
      <Fig x={118} y={20} size={0.8} top={blue} look={-1} skin="tan" />
      <path d="M62 20 104 40" stroke={coral} strokeWidth="3" strokeDasharray="2 7" />
    </>,
  ],
  rupt: [
    peach,
    apricot,
    <>
      <path d="M22 40h52l-8 14 10 12-10 14 6 20H22z" fill={deep} transform="rotate(-6 48 70)" />
      <path d="M138 40H88l-8 14 10 12-10 14 6 20h52z" fill={deep} transform="rotate(6 112 70)" />
      <path d="M80 30V14M64 34 54 20M96 34l10-14" stroke={coral} strokeWidth="5" />
      <path d="M78 98h.1M88 92h.1M72 90h.1" stroke={deep} strokeWidth="7" />
    </>,
  ],
  tract: [
    ice,
    jade,
    <>
      <Fig
        x={38}
        body="M4 50L-2 68"
        head={[8, 32]}
        arms={["M6 52L24 62", "M0 54L22 66"]}
        legs={["M-4 72L-20 98", "M0 72L10 86 6 98"]}
        look={-1}
      />
      <path d="M62 64 98 78" stroke={wine} strokeWidth="3.5" />
      <path d="M96 66h50l-6 22h-38z" fill={coral} />
      <Box x={104} y={44} w={26} h={22} />
      <circle cx="108" cy="94" r="8" fill={ink} />
      <circle cx="134" cy="94" r="8" fill={ink} />
      <circle cx="108" cy="94" r="3" fill={paper} />
      <circle cx="134" cy="94" r="3" fill={paper} />
    </>,
  ],
  pel: [
    peach,
    apricot,
    <>
      <Fig
        x={40}
        body="M6 52L-4 68"
        head={[12, 34]}
        arms={["M8 52L36 56", "M6 58L36 68"]}
        legs={["M-6 72L-24 98", "M-2 72L8 84 2 98"]}
        top={deep}
      />
      <Box x={80} y={46} w={54} h={54} fill={coral} />
      <path d="M140 60h12M142 76h14" stroke={ink} strokeWidth="3.5" />
    </>,
  ],
  dict: [
    ice,
    null,
    <>
      <Face x={50} y={52} mouth top={deep} />
      <Bubble x={92} y={24} w={56} />
    </>,
  ],
  ject: [
    mint,
    jade,
    <>
      <Fig x={42} arms={["M7 50L24 34", "M-7 50L-18 64"]} legs={step} />
      <path d="M74 32Q100 8 122 30" stroke={ink} strokeWidth="3" strokeDasharray="2 7" />
      <circle cx="128" cy="38" r="12" fill={coral} />
      <path d="M117 36q12 6 23 0" stroke={paper} strokeWidth="3" />
    </>,
  ],
  tend: [
    peach,
    null,
    <>
      <path d="M46 52Q80 48 114 52M46 68Q80 72 114 68" stroke={coral} strokeWidth="6" />
      <Grip x={38} y={60} sleeve={deep} />
      <Grip x={122} y={60} flip sleeve={deep} />
      <path d="M64 30H46l7-7M46 30l7 7M96 30h18l-7-7M114 30l-7 7" stroke={ink} strokeWidth="4" />
    </>,
  ],
  voc: [
    lime,
    null,
    <>
      <Face x={50} y={52} mouth top={coral} hair={wine} />
      <path d="M46 86Q66 76 74 70" stroke={skins.light[0]} strokeWidth="10" />
      <path d="M92 54q8 12 0 24M106 46q14 20 0 40M120 38q20 28 0 56" stroke={ink} strokeWidth="6" />
    </>,
  ],
  scrib: [
    peach,
    apricot,
    <>
      <path d="M22 60 100 52l22 50H34z" fill={paper} />
      <path d="M38 70q8-8 12 0t12-1 12-1M42 82q8-8 12 0t10-1" stroke={deep} strokeWidth="3" />
      <path d="M72 80 116 24" stroke={coral} strokeWidth="8" />
      <path d="m66 88 3-12 9 7z" fill={ink} />
      <g transform="translate(100 60) rotate(-22)">
        <path d="M14-8h50V18H14z" fill={deep} />
        <path d="M-10-12H12q10 0 10 12t-10 12H-8q-8 0-8-8z" fill={skins.tan[0]} />
        <path d="M-14-4h14M-14 4h12" stroke={skins.tan[1]} strokeWidth="6" />
      </g>
    </>,
  ],
  grad: [
    ice,
    null,
    <>
      <path d="M0 104h40V86h36V68h36V50h48v70H0z" fill={deep} />
      <path d="M40 86h36M76 68h36M112 50h48M0 104h40" stroke={blue} strokeWidth="5" strokeLinecap="butt" />
      <Fig
        x={70}
        y={2}
        size={0.74}
        arms={["M7 50L18 62", "M-7 50L-16 64"]}
        legs={["M-4 72L-22 90-20 109", "M4 72L22 74 22 85"]}
      />
      <Arrow d="M112 36 140 18" tip="M126 16h14v13" />
    </>,
  ],
  "serv-keep": [
    mint,
    jade,
    <>
      <path d="M50 48h60v44a8 8 0 0 1-8 8H58a8 8 0 0 1-8-8z" fill={paper} />
      <path d="M54 58h52v32a6 6 0 0 1-6 6H60a6 6 0 0 1-6-6z" fill={coral} />
      <path d="M64 68h32v18H64z" fill={paper} />
      <path d="M80 82c-10-6-9-12-4-12 3 0 4 3 4 3s1-3 4-3c5 0 6 6-4 12z" fill={coral} />
      <path d="M46 34h68v13H46z" fill={lime} />
      <path d="M56 34v13M68 34v13M80 34v13M92 34v13M104 34v13" stroke={jade} strokeWidth="2.5" />
      <Hand x={80} y={6} turn={180} sleeve={deep} size={0.75} up={[1, 2, 3, 4]} />
    </>,
  ],
  "serv-serve": [
    peach,
    apricot,
    <>
      <Fig x={56} arms={["M7 50Q22 60 30 48", "M-7 50Q-16 60-4 66"]} top={ink} hair={wine} />
      <path d="M50 50l6 6 6-6v12l-6-6-6 6z" fill={coral} />
      <path d="M72 42h48" stroke={deep} strokeWidth="6" />
      <path d="M82 20h11v19H82zM100 14h13l-2 25h-9z" fill={paper} />
      <path d="M82 26h11v13H82z" fill={blue} />
      <path d="M101 24h11l-1 15h-9z" fill={lime} />
      <Fig x={134} y={18} size={0.8} look={-1} top={jade} skin="tan" arms={["M-7 50L-20 42", "M7 50L12 70"]} />
    </>,
  ],
  clud: [
    ice,
    apricot,
    <>
      <path d="M62 10h66v92H62z" fill={wine} />
      <path d="M69 17h52v85H69z" fill={ink} />
      <path d="M121 17 84 24v84l37-6z" fill={coral} />
      <path d="M92 32l22-4v26l-22 3zM92 66l22-2v28l-22 5z" stroke={wine} strokeWidth="3" />
      <circle cx="91" cy="64" r="3.5" fill={lime} />
      <Fig x={40} arms={["M7 50L42 58", "M-7 50L-14 66"]} legs={step} top={deep} />
    </>,
  ],
  spir: [
    ice,
    null,
    <>
      <Face x={104} y={50} turn={-1} closed top={jade} skin="tan" />
      <path d="M8 40h34q10 0 10-8t-8-8M4 54h56M12 68h30q10 0 10 8t-8 8" stroke={deep} strokeWidth="5" />
    </>,
  ],
  labor: [
    peach,
    null,
    <>
      <g fill="none">
        <circle cx="62" cy="48" r="22" stroke={deep} strokeWidth="12" />
        <circle cx="62" cy="48" r="31" stroke={deep} strokeWidth="9" strokeDasharray="10 14.3" strokeLinecap="butt" />
        <circle cx="112" cy="66" r="15" stroke={coral} strokeWidth="10" />
        <circle cx="112" cy="66" r="22" stroke={coral} strokeWidth="8" strokeDasharray="8 9.3" strokeLinecap="butt" />
      </g>
      <Hand x={42} y={92} turn={24} size={0.8} sleeve={jade} />
      <Hand x={122} y={98} turn={-14} flip size={0.75} sleeve={jade} />
    </>,
  ],
  tain: [
    mint,
    null,
    <>
      <path d="M86 12v96" stroke={coral} strokeWidth="13" />
      <path d="M86 12v96" stroke={paper} strokeWidth="13" strokeDasharray="1 24" opacity=".7" />
      <Grip x={84} y={60} sleeve={deep} />
      <path d="M112 44l12-7M116 60h14M112 76l12 7" stroke={ink} strokeWidth="4" />
    </>,
  ],
  port: [
    peach,
    apricot,
    <>
      <Fig
        x={76}
        head={[-10, 36]}
        arms={["M7 52Q26 50 24 38", "M-7 52L-18 66"]}
        legs={step}
        look={-1}
        top={deep}
        skin="tan"
      />
      <path transform="translate(8 6) rotate(8 95 20)" d="M78 6q26-6 34 8 6 18-8 26-20 6-32-4z" fill={apricot} />
      <path
        transform="translate(8 6) rotate(8 95 20)"
        d="M78 6q26-6 34 8 6 18-8 26-20 6-32-4z"
        fill={wine}
        stroke="none"
        opacity=".18"
      />
      <path transform="translate(8 6) rotate(8 95 20)" d="M84 6q-8-8-14-2 2 8 8 10z" fill={wine} />
      <path d="M124 76h16M120 88h24" stroke={ink} strokeWidth="3.5" />
    </>,
  ],
  act: [
    ice,
    blue,
    <>
      <path d="M76 66h70v7H76zM84 73h6v28h-6zM132 73h6v28h-6z" fill={wine} />
      <path d="M96 56h34v10H96z" fill={apricot} />
      <Fig x={52} arms={["M7 52L34 60", "M-7 50Q-20 40-12 26"]} legs={step} />
      <path d="M40 26 26 10" stroke={wine} strokeWidth="5" />
      <path d="m16 14 14-13 8 8-14 13z" fill={ink} />
      <path d="M112 44V34M96 48l-7-8M128 48l7-8" stroke={coral} strokeWidth="4" />
    </>,
  ],
  fid: [
    lime,
    null,
    <>
      <Hand x={54} y={66} turn={78} sleeve={deep} up={[1, 2, 3, 4]} size={1.05} skin="tan" />
      <Hand x={108} y={56} turn={-82} sleeve={coral} up={[1, 2, 3, 4]} size={1.05} />
      <path d="M80 30C64 20 66 8 74 8c4 0 6 4 6 4s2-4 6-4c8 0 10 12-6 22z" fill={coral} />
    </>,
  ],
  corpor: [
    ice,
    blue,
    <>
      <path d="M46 14h68v86H46z" fill={paper} />
      <Fig
        x={80}
        y={2}
        size={0.96}
        look={0}
        arms={["M-7 50L-22 62", "M7 50L22 62"]}
        legs={["M-4 72L-8 98", "M4 72L8 98"]}
      />
      <path d="M124 22v72M120 22h8M120 94h8M124 40h5M124 58h5M124 76h5" stroke={deep} strokeWidth="3" />
    </>,
  ],
  anim: [
    peach,
    apricot,
    <>
      <Face x={34} y={46} mouth top={deep} skin="tan" />
      <path d="M68 60q14-8 24 0t22-4M70 70q14-6 22 2t18 0" stroke={blue} strokeWidth="5" />
      <path d="M126 100V66" stroke={jade} strokeWidth="5" />
      <circle cx="126" cy="46" r="20" fill={coral} />
      <path d="M126 24l5 9M112 30l2 10M140 30l-2 10" stroke={coral} strokeWidth="7" />
      <circle cx="126" cy="48" r="9" fill={lime} />
      <path d="M122 47h.1M130 47h.1" stroke={ink} strokeWidth="3" />
      <path d="M122 51q4 4 8 0" stroke={ink} strokeWidth="2" />
      <path d="M126 88q-14 0-16-10 14 0 16 10z" fill={jade} />
    </>,
  ],
  magn: [
    mint,
    jade,
    <>
      <path d="M12 92h.1M28 96h.1M44 92h.1" stroke={ink} strokeWidth="5" />
      <circle cx="84" cy="52" r="38" fill={paper} />
      <ellipse cx="84" cy="56" rx="13" ry="16" fill={coral} />
      <circle cx="84" cy="36" r="9" fill={ink} />
      <path
        d="M84 42v30M71 50l-12-5M71 60H57M73 68l-9 8M97 50l12-5M97 60h14M95 68l9 8M80 29l-5-9M88 29l5-9"
        stroke={ink}
        strokeWidth="3.5"
      />
      <circle cx="84" cy="52" r="38" stroke={deep} strokeWidth="8" />
      <path d="m114 80 26 26" stroke={ink} strokeWidth="13" />
    </>,
  ],
  mar: [
    peach,
    null,
    <>
      <circle cx="116" cy="40" r="18" fill={coral} />
      <path d="M0 62q14-14 28 0t28 0 28 0 28 0 28 0 28 0v60H0z" fill={blue} />
      <path d="M52 58h52l-10 14H62z" fill={wine} />
      <path d="M78 58V22l24 30H78zM74 54V30L56 52z" fill={paper} />
      <path d="M-14 82q14-14 28 0t28 0 28 0 28 0 28 0 28 0 28 0v40H-14z" fill={deep} />
      <path d="M12 100q8-7 16 0M66 98q8-7 16 0M118 100q8-7 16 0" stroke={blue} strokeWidth="4" />
    </>,
  ],
  bio: [mint, null, <Sprout key="bio" />],
  plic: [
    ice,
    null,
    <>
      <path d="m18 36 26-12v62L18 98z" fill={paper} />
      <path d="m44 24 26 12v62L44 86z" fill={blue} />
      <path d="m70 36 26-12v62L70 98z" fill={paper} />
      <path d="m96 24 26 12v62L96 86z" fill={blue} />
      <path d="m122 36 22-10v62l-22 10z" fill={paper} />
      <path d="M26 48l11-5M26 60l11-5M78 48l11-5M78 60l11-5M130 48l8-4M130 60l8-4" stroke={coral} strokeWidth="3.5" />
    </>,
  ],
  test: [
    peach,
    wine,
    <>
      <Fig x={74} y={-6} arms={["M7 50Q24 48 22 26", "M-7 50L-22 68"]} top={deep} look={0} />
      <path d="M30 66h84v36H30z" fill={apricot} />
      <path d="M26 60h92v9H26z" fill={coral} />
      <path d="M38 52h24v8H38z" fill={ink} />
      <path d="M41 52h18" stroke={lime} strokeWidth="2.5" />
      <circle cx="96" cy="86" r="8" fill={lime} />
    </>,
  ],
  fer: [
    ice,
    blue,
    <>
      <Fig x={66} arms={carry} legs={step} top={coral} />
      <Box x={82} y={40} w={34} h={30} />
      <path d="M36 50H20M38 62H14M36 74H24" stroke={deep} strokeWidth="3.5" />
      <Arrow d="M126 88h20" tip="M139 81l7 7-7 7" color={deep} width={4} />
    </>,
  ],
  cred: [
    lime,
    null,
    <>
      <Fig x={42} arms={["M7 50Q24 64 37 58", "M-7 50L-12 70"]} top={deep} skin="tan" />
      <Fig x={118} look={-1} arms={["M-7 50Q-24 64-37 58", "M7 50L12 70"]} hair={wine} />
      <path d="M80 34C64 24 66 12 74 12c4 0 6 4 6 4s2-4 6-4c8 0 10 12-6 22z" fill={coral} />
      <path d="M0 102h160v18H0z" fill={jade} />
    </>,
  ],
  gram: [
    mint,
    null,
    <>
      <path d="M22 18h96v88H22z" fill={paper} />
      <path d="M34 84q6-46 22-46 12 0 4 26-4 14 8 14 12 0 20-22" stroke={coral} strokeWidth="5" />
      <path d="M94 50 134 10" stroke={deep} strokeWidth="11" />
      <path d="m86 58 3-13 10 10z" fill={ink} />
      <path d="M34 96h40" stroke={mint} strokeWidth="4" />
    </>,
  ],
  pute: [
    ice,
    null,
    <>
      <Hand x={48} y={64} up={[1, 2, 3]} sleeve={coral} size={1.15} />
      <path d="M96 34h48v66H96z" fill={ink} />
      <path d="M102 40h36v14h-36z" fill={lime} />
      <path d="M124 47h8" stroke={ink} strokeWidth="4" />
      <path
        d="M105 66h.1M120 66h.1M135 66h.1M105 78h.1M120 78h.1M135 78h.1M105 90h.1M120 90h.1"
        stroke={paper}
        strokeWidth="8"
      />
      <path d="M135 90h.1" stroke={coral} strokeWidth="8" />
      <path d="M84 18h12M90 12v12" stroke={deep} strokeWidth="4" />
    </>,
  ],
  popul: [
    peach,
    null,
    <>
      {[20, 50, 80, 110, 140].map((x, index) => (
        <Fig
          key={x}
          x={x}
          y={-6}
          size={0.9}
          look={0}
          top={[jade, deep, coral, ink, blue][index]}
          skin={(["light", "tan", "brown"] as const)[index % 3]}
        />
      ))}
      {[6, 36, 66, 96, 126, 154].map((x, index) => (
        <Fig
          key={x}
          x={x}
          y={28}
          look={0}
          top={[coral, lime, wine, apricot, deep, jade][index]}
          skin={(["brown", "light", "tan"] as const)[index % 3]}
          hair={index % 2 ? wine : ink}
        />
      ))}
    </>,
  ],
  aud: [
    mint,
    null,
    <>
      <Face x={96} y={50} top={coral} />
      <path d="M86 46q-14 0-14 12t12 14" stroke={skins.light[0]} strokeWidth="9" />
      <path d="M74 66Q58 82 66 108" stroke={coral} strokeWidth="13" />
      <path d="M54 44q-8 12 0 24M40 36q-14 20 0 40M26 28q-20 28 0 56" stroke={deep} strokeWidth="5" />
    </>,
  ],
  sent: [
    ice,
    null,
    <>
      <Face x={98} y={52} turn={-1} closed top={apricot} hair={wine} />
      <path d="M0 34h42q10 0 10-8t-8-7M0 52h54M10 70h32q10 0 10 8t-8 7" stroke={blue} strokeWidth="5" />
      <path d="M28 40q10-8 14 2-8 8-14-2zM14 88q10-8 14 2-8 8-14-2z" fill={jade} />
      <path d="M118 22q18 2 28-6M120 34q18 2 30-6" stroke={wine} strokeWidth="5" />
    </>,
  ],
  cap: [
    peach,
    null,
    <>
      <Face x={78} y={66} top={wine} skin="tan" />
      <path d="M50 42 44 10l18 14 16-20 14 20 20-12-6 30q-28-10-56 0z" fill={lime} />
      <path d="M50 42q28-10 56 0" stroke={coral} strokeWidth="5" />
      <circle cx="78" cy="26" r="4" fill={coral} />
    </>,
  ],
  du: [lime, null, <Hand key="du" x={80} y={66} up={[1, 2]} size={1.3} sleeve={deep} />],
  mov: [
    mint,
    jade,
    <>
      <circle cx="92" cy="62" r="36" fill={paper} />
      <circle cx="92" cy="62" r="33" stroke={ink} strokeWidth="10" />
      <path d="M92 32v60M62 62h60M71 41l42 42M113 41 71 83" stroke={deep} strokeWidth="3.5" />
      <circle cx="92" cy="62" r="8" fill={coral} />
      <path d="M48 44H26M42 62H12M48 80H28" stroke={coral} strokeWidth="5" />
    </>,
  ],
  leg: [
    peach,
    null,
    <>
      <path d="M80 48Q50 36 14 44v58q36-8 66 6 30-14 66-6V44q-36-8-66 4z" fill={paper} />
      <path d="M80 48v60" stroke={mint} strokeWidth="4" />
      <path
        d="M26 58q22-3 42 3M26 72q22-3 42 3M26 86q22-3 42 3M92 75q20-6 42-3M92 89q20-6 42-3"
        stroke={mint}
        strokeWidth="5"
      />
      <path d="M96 40h24v22H96z" fill={lime} />
      <path d="m101 57 7-13 7 13M104 53h8" stroke={ink} strokeWidth="2.8" />
      <path d="M160 2v22L132 28V8z" fill={deep} />
      <path d="M138 18Q120 16 116 38M138 20Q108 12 102 38" stroke={skins.light[0]} strokeWidth="7.5" />
    </>,
  ],
  flu: [
    mint,
    null,
    <>
      <path d="M0 22 60 14v26L0 48z" fill={wine} />
      <path d="M58 16q34-2 34 32v30h-26V52q0-12-10-12z" fill={blue} />
      <path d="M76 44v34" stroke={paper} strokeWidth="3" />
      <path d="M0 88q20-14 40 0t40 0 40 0 40 0v34H0z" fill={blue} />
      <path d="M0 102q20-14 40 0t40 0 40 0 40 0v20H0z" fill={deep} />
      <path d="M58 74h.1M104 72h.1M112 60h.1" stroke={blue} strokeWidth="6" />
    </>,
  ],
  cid: [
    peach,
    apricot,
    <>
      <path d="M8 84q28-16 58-2M94 82q30-16 58 2" stroke={deep} strokeWidth="8" />
      <path d="M66 82l5-5M66 82l6 4M94 82l-6-5M94 82l-5 5" stroke={deep} strokeWidth="3" />
      <path d="M80 92 62 32Q76 20 92 16l4 14z" fill={paper} />
      <path d="M80 92 62 32" stroke={blue} strokeWidth="4" />
      <path d="m82 22 26-16" stroke={ink} strokeWidth="14" />
      <path d="M80 104v8M66 100l-5 7M94 100l5 7" stroke={coral} strokeWidth="4" />
    </>,
  ],
  luc: [
    ink,
    null,
    <>
      <circle cx="80" cy="52" r="46" fill={lime} stroke="none" opacity=".18" />
      <circle cx="80" cy="52" r="34" fill={lime} stroke="none" opacity=".3" />
      <path d="M80 26a26 26 0 0 0-14 48v10h28V74a26 26 0 0 0-14-48z" fill={lime} />
      <path d="M72 74V60l8 6 8-6v14" stroke={coral} strokeWidth="3.5" />
      <path d="M68 88h24M70 95h20" stroke={blue} strokeWidth="6" />
      <path d="M80 12V4M40 52h-9M129 52h-9M50 24l-7-6M110 24l7-6" stroke={lime} strokeWidth="5" />
    </>,
  ],
  sept: [
    mint,
    null,
    <>
      <Hand x={48} y={66} flip size={1.1} sleeve={deep} skin="tan" />
      <Hand x={114} y={66} up={[1, 2]} size={1.1} sleeve={deep} skin="tan" />
    </>,
  ],
  loqu: [
    peach,
    null,
    <>
      <path d="M8 66Q32 34 48 46 64 34 88 66 70 100 48 100T8 66Z" fill={coral} />
      <path d="M18 66Q48 52 78 66 64 88 48 88T18 66Z" fill={ink} />
      <path d="M28 62q20-8 40 0l-3 7H31z" fill={paper} />
      <path d="M34 84q14-12 28 0-14 8-28 0z" fill={apricot} />
      <Bubble x={96} y={16} w={54} />
      <path d="M100 70h.1M116 78h.1" stroke={paper} strokeWidth="8" />
    </>,
  ],
  form: [
    mint,
    null,
    <>
      <path d="M40 100h80l-8 14H48z" fill={ink} />
      <path d="M58 100C40 82 48 62 64 58 60 46 66 38 66 32h28c0 6 6 14 2 26 16 4 24 24 6 42z" fill={apricot} />
      <path d="M66 32h28" stroke={wine} strokeWidth="6" />
      <path d="M56 74q24 8 48 0M62 60q18 6 36 0" stroke="#e58a48" strokeWidth="3.5" />
      <Hand x={32} y={72} turn={62} size={0.95} sleeve={deep} up={[1, 2, 3, 4]} />
      <Hand x={128} y={72} turn={-62} size={0.95} sleeve={deep} up={[1, 2, 3, 4]} flip />
    </>,
  ],
  vid: [
    ice,
    null,
    <>
      <path d="M10 64Q80 0 150 64 80 124 10 64Z" fill={paper} />
      <circle cx="80" cy="62" r="29" fill={deep} />
      <circle cx="80" cy="62" r="15" fill={ink} />
      <circle cx="90" cy="51" r="6" fill={paper} />
      <path d="M10 64Q80 0 150 64" stroke={ink} strokeWidth="7" />
      <path d="M34 32 26 20M56 21l-5-13M80 17V4M104 21l5-13M126 32l8-12" stroke={ink} strokeWidth="5" />
    </>,
  ],
  son: [
    lime,
    null,
    <>
      <path d="M22 14h60v94H22z" fill={ink} />
      <circle cx="52" cy="38" r="12" fill={blue} />
      <circle cx="52" cy="76" r="22" fill={coral} />
      <circle cx="52" cy="76" r="9" fill={ink} />
      <circle cx="52" cy="38" r="4" fill={ink} />
      <path d="M96 48q10 14 0 28M112 38q18 24 0 48M128 28q26 34 0 68" stroke={deep} strokeWidth="6" />
    </>,
  ],
  san: [
    ice,
    blue,
    <>
      <Fig x={56} look={0} arms={["M7 50Q26 50 20 30", "M-7 50Q-26 50-20 30"]} top={jade} skin="tan" />
      <path d="M102 52h32v44a6 6 0 0 1-6 6h-20a6 6 0 0 1-6-6z" fill={paper} />
      <path d="M112 42h12v10h-12zM114 32h4v10h-4z" fill={deep} />
      <path d="M102 32h16" stroke={deep} strokeWidth="6" />
      <path d="M114 64h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill={coral} />
      <path d="M96 42q-5 7 0 9 5-2 0-9z" fill={deep} />
    </>,
  ],
  prim: [
    peach,
    null,
    <>
      <path d="M54 72h52v48H54z" fill={coral} />
      <path d="M4 88h50v32H4zM106 96h50v24h-50z" fill={apricot} />
      <path d="m74 86 8-5v28" stroke={paper} strokeWidth="6" />
      <Fig x={80} y={-4} size={0.76} arms={["M7 50L22 32", "M-7 50L-22 32"]} look={0} top={deep} />
      <path d="M90 4h14v8q0 7-7 7t-7-7z" fill={lime} />
      <path d="M24 30h.1M40 18h.1M132 40h.1M122 20h.1M34 54h.1M140 66h.1" stroke={coral} strokeWidth="6" />
    </>,
  ],
  andr: [
    ice,
    null,
    <>
      <path d="M36 122V98Q38 80 62 78L80 84 98 78Q122 80 124 98V122Z" fill={deep} />
      <path d="M62 78 80 98 98 78 90 70H70z" fill={paper} />
      <path d="m76 90h8l3 26h-14z" fill={coral} />
      <path d="M70 62h20v14q-10 10-20 0z" fill={skins.tan[1]} />
      <path d="M58 40C58 14 102 14 102 40V48C102 64 92 72 80 72S58 64 58 48Z" fill={skins.tan[0]} />
      <path d="M58 48C52 14 74 8 82 10 104 8 106 28 102 48 100 34 96 30 86 30 74 30 62 30 58 48Z" fill={ink} />
      <path d="M59 50q3 23 21 23t21-23q-5 8-12 6-9-4-18 0-7 2-12-6z" fill={ink} />
      <path d="M75 62q5 3 10 0" stroke={skins.tan[0]} strokeWidth="2.5" />
      <ellipse cx="71" cy="45" rx="5" ry="6.5" fill="#fff" strokeWidth="1.5" />
      <ellipse cx="89" cy="45" rx="5" ry="6.5" fill="#fff" strokeWidth="1.5" />
      <path d="M72 46h.1M90 46h.1" stroke={ink} strokeWidth="6" />
      <path d="M73.5 44h.1M91.5 44h.1" stroke="#fff" strokeWidth="2" />
    </>,
  ],
  tribut: [
    peach,
    apricot,
    <>
      <Fig x={80} y={-4} look={0} arms={["M7 50L30 60", "M-7 50L-30 60"]} top={coral} />
      <Fig x={22} y={16} size={0.84} arms={["M7 50L26 48", "M-7 50L-10 68"]} top={deep} skin="tan" />
      <Fig x={138} y={16} size={0.84} look={-1} arms={["M-7 50L-26 48", "M7 50L10 68"]} top={jade} skin="brown" />
      <path d="M36 52q0-10 12-10t12 10v6H36zM100 52q0-10 12-10t12 10v6h-24z" fill="#c47a3a" />
      <path d="M44 46v5M52 46v5M108 46v5M116 46v5" stroke={peach} strokeWidth="2.5" />
      <path d="M62 82h36l-5 20H67z" fill={wine} />
      <path d="M66 82q0-8 8-8t6 8q0-10 9-9t7 9z" fill="#c47a3a" />
    </>,
  ],
  log: [
    mint,
    jade,
    <>
      <Fig x={38} y={28} size={0.72} arms={["M7 50Q20 56 24 44", "M-7 50L-12 70"]} top={deep} />
      <Fig
        x={122}
        y={28}
        size={0.72}
        look={-1}
        arms={["M-7 50Q-18 64-6 66", "M7 50L12 70"]}
        top={coral}
        skin="brown"
        hair={wine}
      />
      <g transform="scale(.8)">
        <Bubble x={46} y={5} w={48} />
        <Bubble x={104} y={5} w={48} fill={lime} flip />
      </g>
    </>,
  ],
  fund: [
    ice,
    null,
    <>
      <path d="M0 58h52v32h58V58h50v62H0z" fill={wine} />
      <path d="M0 58h52M110 58h50" stroke={jade} strokeWidth="7" strokeLinecap="butt" />
      <path d="M52 78h26v12H52zM84 78h26v12H84zM68 66h26v10H68z" fill={apricot} />
      <Fig x={22} y={-5} size={0.61} arms={["M7 50L24 60", "M-7 50L6 66"]} top={coral} />
      <path d="M20 28 54 40" stroke={ink} strokeWidth="4" />
      <path d="m50 34 14 6-2 14-14-6z" fill={deep} />
      <path d="M76 54V32l28-20 28 20v22" stroke={deep} strokeWidth="3.5" strokeDasharray="2 7" />
    </>,
  ],
  spect: [
    peach,
    apricot,
    <>
      <path d="M80 62 52 104M80 62v42M80 62l28 42" stroke={ink} strokeWidth="6" />
      <path d="M42 22h76v42H42z" fill={deep} />
      <path d="M56 14h22v10H56z" fill={ink} />
      <circle cx="84" cy="43" r="17" fill={paper} />
      <circle cx="84" cy="43" r="12" fill={ink} />
      <circle cx="88" cy="39" r="4" fill={blue} />
      <path d="M50 30h8v6h-8z" fill={lime} />
      <path d="M128 30l12-7M130 43h14M128 56l12 7" stroke={coral} strokeWidth="4" />
    </>,
  ],
  vert: [
    mint,
    null,
    <>
      <path d="M116 38A42 42 0 1 0 122 66" stroke={coral} strokeWidth="12" />
      <path d="m122 18 2 28-28-2z" fill={coral} stroke={coral} strokeWidth="4" />
      <path d="M66 46h28v28H66z" fill={deep} transform="rotate(20 80 60)" />
      <path d="M66 46h28v28H66z" stroke={deep} strokeWidth="2.5" strokeDasharray="2 6" />
    </>,
  ],
  manu: [
    peach,
    apricot,
    <>
      <path d="M36 78h94v24H36z" fill={wine} />
      <path d="M36 78h94v6H36z" fill="#8a4a5e" />
      <path d="M48 78q14-14 26 0" stroke={apricot} strokeWidth="6" />
      <path d="M74 70h42v10H74z" fill={jade} />
      <path d="M84 56h20v16H84z" fill={jade} />
      <Hand x={94} y={40} turn={172} size={0.9} sleeve={deep} up={[1, 2, 3, 4]} />
      <path d="M22 96q-12-8-2-14 10 0 12 8M140 98q-2-14 10-10 6 8-4 12" stroke={apricot} strokeWidth="5" />
    </>,
  ],
  viv: [peach, null, <Sprout key="viv" tall />],
  path: [
    ice,
    null,
    <>
      <path d="M80 100C40 74 26 54 34 36 44 16 72 20 80 40 88 20 116 16 126 36 134 54 120 74 80 100Z" fill={coral} />
      <path d="M44 60h18l8-15 13 30 9-15h24" stroke={paper} strokeWidth="5.5" />
      <path d="M18 34q-10 20 2 42M142 34q10 20-2 42" stroke={wine} strokeWidth="5" />
    </>,
  ],
  bene: [
    mint,
    null,
    <>
      <path d="M0 46h34v30H0zM160 46h-34v30h34z" fill={deep} />
      <path d="M126 46h34v30h-34z" fill={coral} />
      <path d="M34 50h26l26 4 14 12q4 8-4 10l-26 2-36-4z" fill={skins.tan[0]} />
      <path d="M126 50h-24l-22-2-18 10q0 8 10 8l12-4 18 16 24-4z" fill={skins.light[0]} />
      <path d="m96 78-8-9M88 83l-8-9M79 85l-6-8" stroke={skins.tan[1]} strokeWidth="6" />
      <path d="M80 34V20M60 38l-8-12M100 38l8-12" stroke={coral} strokeWidth="5" />
    </>,
  ],
  mal: [
    mint,
    jade,
    <>
      <path
        d="M80 42C98 28 124 38 120 66 117 90 100 104 86 98q-6-3-12 0C60 104 43 90 40 66 36 38 62 28 80 42Z"
        fill={coral}
      />
      <path d="M80 42q-2-16 6-26" stroke={wine} strokeWidth="6" />
      <path d="M86 28q14-16 28-6-12 14-28 6z" fill={jade} />
      <circle cx="98" cy="66" r="12" fill={wine} />
      <path d="M98 68q14 2 18-10t16-6" stroke={lime} strokeWidth="11" />
      <path d="M130 50h.1M136 51h.1" stroke={ink} strokeWidth="3" />
      <path d="M56 82q6-8 12-2M54 58h.1" stroke={wine} strokeWidth="6" />
    </>,
  ],

  // Prefix families
  "pre-": [
    ice,
    blue,
    <>
      {[22, 50, 78].map((x, index) => (
        <Fig
          key={x}
          x={x}
          y={18}
          size={0.82}
          top={[mint, paper, peach][index]}
          pants={deep}
          skin={(["tan", "light", "brown"] as const)[index]}
        />
      ))}
      <Fig x={124} y={13} size={0.87} />
      <path d="M124 16V6M109 20l-6-7M139 20l6-7" stroke={coral} strokeWidth="4" />
    </>,
  ],
  "sub-": [
    ice,
    null,
    <>
      <path d="M0 48h160v72H0z" fill={wine} />
      <path d="M0 48h160" stroke={jade} strokeWidth="9" strokeLinecap="butt" />
      <path d="M20 44V28h22v16zM48 44V14h20v30zM114 44V22h26v22z" fill={deep} />
      <path d="M0 108V84q0-14 14-14h132q14 0 14 14v24z" fill={ink} />
      <path d="M34 78h84a10 10 0 0 1 10 10v14H34z" fill={coral} />
      <path d="M42 84h12v8H42zM62 84h12v8H62zM82 84h12v8H82zM104 84h16v10h-16z" fill={ice} />
      <path d="M0 106h160" stroke={apricot} strokeWidth="4" />
    </>,
  ],
  "fore-": [
    peach,
    apricot,
    <>
      {[132, 106, 80].map((x) => (
        <Fig key={x} x={x} y={18} size={0.82} look={-1} top={paper} pants={wine} />
      ))}
      <Fig x={42} look={-1} top={deep} arms={["M-7 50Q-20 44-10 30", "M7 50L12 70"]} />
      <path d="M24 32H4M22 40 6 48M22 24 6 16" stroke={coral} strokeWidth="3.5" />
    </>,
  ],
  "anti-": [
    mint,
    null,
    <>
      <path d="M92 14q22 10 42 6 6 56-42 88-48-32-42-88 20 4 42-6z" fill={deep} />
      <path d="M92 26q17 8 32 6 3 42-32 66z" fill={blue} />
      <path d="M4 38h42M4 82h48" stroke={coral} strokeWidth="6" />
      <path d="m38 28 12 10-12 10zM42 72l12 10-12 10z" fill={coral} />
    </>,
  ],
  "com-": [
    ice,
    jade,
    <>
      {[26, 62, 98].map((x, index) => (
        <Fig
          key={x}
          x={x}
          body="M4 50L0 66"
          head={[8, 30]}
          arms={["M8 50L20 58 28 48", "M0 50L-12 58-16 68"]}
          legs={["M-2 72L-16 84-26 80", "M2 72L16 82 12 98"]}
          top={[coral, deep, lime][index]}
          skin={(["light", "brown", "tan"] as const)[index]}
        />
      ))}
      <path d="M140 102V14" stroke={ink} strokeWidth="5" />
      <path d="M142 16h16v24h-16z" fill={paper} />
      <path d="M142 16h8v8h-8zM150 24h8v8h-8zM142 32h8v8h-8z" fill={ink} />
    </>,
  ],

  // Particles
  off: [
    ice,
    null,
    <>
      <path d="M20 82h120v10H20zM32 92h9v28h-9zM119 92h9v28h-9z" fill={wine} />
      <circle cx="80" cy="36" r="20" fill={coral} />
      <path d="M61 32q19 10 38 0" stroke={paper} strokeWidth="4" />
      <path d="M80 76V64M64 74l-3-9M96 74l3-9" stroke={deep} strokeWidth="4" />
    </>,
  ],
  on: [
    peach,
    null,
    <>
      <path d="M20 76h120v10H20zM32 86h9v34h-9zM119 86h9v34h-9z" fill={wine} />
      <path d="M50 54h62v22H50a11 11 0 0 1 0-22z" fill={deep} />
      <path d="M52 59h60v12H52a6 6 0 0 1 0-12z" fill={paper} />
      <path d="M88 54v26l6-5 6 5V54z" fill={coral} />
    </>,
  ],
  in: [
    mint,
    jade,
    <>
      <circle cx="80" cy="50" r="24" fill={coral} />
      <path d="M80 30q-1-10 5-16" stroke={wine} strokeWidth="5" />
      <path d="M86 22q12-12 22-4-10 11-22 4z" fill={jade} />
      <path d="M28 54h104q-2 46-52 48-50-2-52-48z" fill={deep} />
      <path d="M26 54h108" stroke={blue} strokeWidth="7" />
    </>,
  ],
  by: [
    ice,
    jade,
    <>
      <Tree x={100} size={1.15} />
      <Fig x={56} top={coral} />
    </>,
  ],
  with: [
    peach,
    apricot,
    <>
      <Fig
        x={62}
        y={-8}
        top={deep}
        legs={["M-4 72L-2 80-4 106", "M4 72L8 80 8 106"]}
        arms={["M-7 50L-8 68", "M7 50L12 64"]}
      />
      <Fig
        x={98}
        y={-8}
        look={-1}
        top={coral}
        skin="brown"
        legs={["M-4 72L-8 80-8 106", "M4 72L4 80 4 106"]}
        arms={["M-7 50L-12 64", "M7 50L8 68"]}
      />
      <path d="M26 72h108v8H26zM34 80h7v22h-7zM119 80h7v22h-7z" fill={wine} />
    </>,
  ],
  across: [
    ice,
    null,
    <>
      <path d="M0 74h160v46H0z" fill={blue} />
      <path d="M26 66v54M134 66v54" stroke={ink} strokeWidth="5" />
      <path d="M96 54h26v26H96z" fill={coral} />
      <path d="M38 54h26v26H38z" stroke={coral} strokeWidth="3" strokeDasharray="2 6" />
      <Arrow d="M34 32h88" tip="M110 20l12 12-12 12" />
      <path d="M70 98h20" stroke={paper} strokeWidth="4" />
    </>,
  ],
  through: [
    mint,
    null,
    <>
      <path d="M42 36h76v48H42z" fill={deep} />
      <ellipse cx="118" cy="60" rx="11" ry="24" fill={ink} />
      <ellipse cx="42" cy="60" rx="11" ry="24" fill={blue} />
      <path d="M42 48h76" stroke={blue} strokeWidth="4" opacity=".6" />
      <circle cx="136" cy="62" r="13" fill={coral} />
      <path d="M4 62h20" stroke={coral} strokeWidth="5" strokeDasharray="2 9" />
      <Arrow d="M34 104h92" tip="M116 95l10 9-10 9" color={ink} width={4} />
    </>,
  ],

  // Core words
  rule: [
    peach,
    apricot,
    <>
      <path d="M54 20 66 60M80 20v26M106 20 94 60M70 20l4 66M90 20l-4 66" stroke={ink} strokeWidth="1.8" />
      <Fig
        x={80}
        y={30}
        size={0.68}
        look={0}
        arms={["M-7 50L-22 46", "M7 50L22 46"]}
        legs={["M-4 72L-10 98", "M4 72L10 98"]}
        top={lime}
        pants={deep}
        skin="tan"
      />
      <path d="M44 20h72M80 10v20" stroke={wine} strokeWidth="6" />
      <Hand x={80} y={2} turn={180} size={0.62} sleeve={coral} up={[1, 2, 3, 4]} />
    </>,
  ],
  dramatic: [
    ice,
    null,
    <>
      <path d="M18 12h126v92H18z" fill={paper} />
      <path d="M28 20v74h108M28 44h104M28 68h104" stroke={mint} strokeWidth="3" />
      <path d="m34 40 18-8 16 6 14-10 18 56 26 4" stroke={coral} strokeWidth="7" />
      <circle cx="82" cy="28" r="6" fill={ink} />
      <path d="M106 28v24M106 62h.1" stroke={ink} strokeWidth="6" />
    </>,
  ],
  advance: [
    mint,
    jade,
    <>
      <path d="M8 82h112V70l32 20-32 20V98H8z" fill={lime} transform="translate(0 2)" />
      <Fig x={60} arms={["M7 50L20 60", "M-7 50L-16 64"]} legs={["M-4 72L-18 84-20 94", "M4 72L18 80 20 92"]} />
    </>,
  ],
  interest: [
    peach,
    apricot,
    <>
      <Fig x={34} arms={["M7 50Q20 56 22 46", "M-7 50L-12 70"]} top={deep} />
      <path d="M56 46Q88 78 112 58" stroke={coral} strokeWidth="5" strokeDasharray="8 7" />
      <path d="M108 40q14-8 14 0 0-8 26 0v40q-22-6-26 2-4-8-14-2z" fill={paper} />
      <path d="M122 40v42M128 50h14M128 60h14" stroke={deep} strokeWidth="3" />
      <path d="M84 36C72 28 74 18 80 18c3 0 4 3 4 3s1-3 4-3c6 0 8 10-4 18z" fill={coral} />
    </>,
  ],
  shift: [
    ice,
    blue,
    <>
      <path d="M12 74h30v26H12z" stroke={deep} strokeWidth="3" strokeDasharray="2 7" />
      <Fig x={72} arms={carry} legs={step} top={jade} skin="tan" />
      <Box x={88} y={42} w={30} h={26} />
      <path d="M122 100h32" stroke={coral} strokeWidth="6" />
      <Arrow d="M30 24Q80-2 132 26" tip="M133 12l1 15-15-1" width={4} />
    </>,
  ],
  charge: [
    peach,
    apricot,
    <>
      <Fig x={46} arms={["M7 50Q20 50 32 34", "M-6 50Q14 58 30 40"]} legs={step} top={deep} />
      <Box x={76} y={14} w={34} h={30} fill={coral} />
      <Fig
        x={108}
        y={26}
        size={0.76}
        arms={["M7 50Q20 40 12 26", "M-7 50Q-20 40-12 26"]}
        look={-1}
        top={lime}
        skin="brown"
      />
      <Arrow d="M134 14v34" tip="M126 40l8 9 8-9" color={ink} width={4} />
    </>,
  ],
  subject: [
    mint,
    null,
    <>
      <path d="M0 104h160v16H0z" fill={jade} />
      <path d="M58 60h60v10H58zM64 70h48v34H64z" fill={wine} />
      <Fig x={88} y={8} size={0.53} top={coral} arms={["M-7 50Q-22 56-24 66", "M7 50Q18 60 4 64"]} look={-1} />
      <path d="m76-14 1-12 6 6 4-9 4 9 6-6 1 12z" fill={lime} transform="translate(32.5 22) scale(.65)" />
      <path d="M58 38Q32 44 30 78" stroke={ink} strokeWidth="3" strokeDasharray="2 7" />
      <Box x={16} y={82} w={28} h={22} fill={deep} />
    </>,
  ],
  have: [
    lime,
    null,
    <>
      <circle cx="82" cy="42" r="26" fill={coral} />
      <path d="M82 20q-1-9 5-14" stroke={wine} strokeWidth="5" />
      <path d="M88 12q12-10 22-2-10 10-22 2z" fill={jade} />
      <path d="M60 94h42v30H60z" fill={deep} />
      <path d="M66 78h32v18H66z" fill={skins.tan[0]} />
      <path d="M48 46q2 34 32 34t34-34" stroke={skins.tan[0]} strokeWidth="11" />
      <path d="M62 74 58 40M102 74l4-34" stroke={skins.tan[1]} strokeWidth="9" />
    </>,
  ],
  rather: [
    ice,
    blue,
    <>
      <g transform="rotate(16 74 100)">
        <Fig x={74} arms={["M7 50L30 50", "M-7 50L-16 64"]} />
      </g>
      <path d="M112 44h32v40h-32z" fill={deep} />
      <path d="M117 44v40M124 54h14M124 62h10" stroke={paper} strokeWidth="3" />
      <circle cx="22" cy="82" r="12" fill={apricot} stroke="none" opacity=".55" />
      <path d="M10 40h24v22H10z" fill={jade} stroke="none" opacity=".45" />
      <path d="M128 30V18M116 32l-6-9M140 32l6-9" stroke={coral} strokeWidth="4" />
    </>,
  ],
  see: [
    peach,
    null,
    <>
      <path d="M4 72Q38 36 72 72 38 106 4 72Z" fill={paper} />
      <circle cx="40" cy="71" r="15" fill={deep} />
      <circle cx="42" cy="70" r="7" fill={ink} />
      <path d="M4 72Q38 36 72 72" stroke={ink} strokeWidth="5" />
      <path d="M62 60 98 44" stroke={coral} strokeWidth="4" strokeDasharray="2 8" />
      <circle cx="122" cy="36" r="27" stroke={coral} strokeWidth="4" />
      <path d="M122 4v10M122 58v10M90 36h10M144 36h10" stroke={coral} strokeWidth="4" />
      <path d="M104 40q8 10 22 6l12-12-9-1q-4-6-10-2l-4 5z" fill={deep} />
      <path d="M118 36Q112 22 100 24q2 12 14 16z" fill={blue} />
    </>,
  ],
};

export const hasCoreImage = (id: string) => id in pictures;

export function CoreImage({ id }: { id: string }) {
  const picture = pictures[id];
  if (!picture) return null;
  const [background, ground, drawing] = picture;
  return (
    <svg
      className="core-image"
      viewBox="0 0 160 120"
      fill="none"
      stroke={ink}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M0 0h160v120H0z" fill={background} stroke="none" />
      {ground && <path d="M-4 100h168v24H-4z" fill={ground} />}
      {outlined(drawing, 2.2)}
    </svg>
  );
}
