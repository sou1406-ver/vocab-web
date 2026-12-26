import type { ReactNode } from "react";

// Each realm has its own frame silhouette, drawn around a portrait of radius 62 in a 200 x 200 box.
// The motifs follow cultivation stories: qi, a golden core, lotus, bagua, sword array, tribulation, dragon.
// Classes: rf-a main colour, rf-b light colour, rf-d shade, rf-c dark detail; rf-line and rf-light are strokes.
const round = (value: number) => Math.round(value * 100) / 100;
const at = (angle: number, radius: number) => {
  const turn = ((angle - 90) * Math.PI) / 180;
  return [round(Math.cos(turn) * radius), round(Math.sin(turn) * radius)] as const;
};
const arc = (from: number, to: number, radius: number) => {
  const [x1, y1] = at(from, radius);
  const [x2, y2] = at(to, radius);
  return `M${x1} ${y1}A${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
};
const polygon = (sides: number, radius: number, offset = 0) =>
  Array.from({ length: sides }, (_, index) => at(offset + (360 / sides) * index, radius).join(" ")).join(" ");
// A streak of qi that swells in the middle and thins out at both ends.
const wisp = (from: number, sweep: number, radius: number, width: number, drift = 0) => {
  const steps = Array.from({ length: 33 }, (_, index) => index / 32);
  const edge = (side: 1 | -1) =>
    steps.map((t) => at(from + sweep * t, radius + drift * t + side * (width / 2) * Math.sin(Math.PI * t) ** 0.8));
  return `M${[...edge(1), ...edge(-1).reverse()].map((point) => point.join(" ")).join("L")}Z`;
};

function Around({ angles, radius, children }: { angles: readonly number[]; radius: number; children: ReactNode }) {
  return angles.map((angle) => (
    <g key={angle} transform={`rotate(${angle}) translate(0 ${-radius})`}>
      {children}
    </g>
  ));
}
const every = (count: number, offset = 0) =>
  Array.from({ length: count }, (_, index) => offset + (360 / count) * index);
const Band = ({ width = 8 }: { width?: number }) => (
  <circle className="rf-line" r={62 + width / 2} strokeWidth={width} />
);

const FLAME = "M0 6C-11 4-13-8-6-16-6-10-3-8-1-9-3-18 2-25 8-29 5-20 13-14 12-4 11 3 6 6 0 6Z";
const PETAL = "M-13 8C-15-8-6-19 0-26 6-19 15-8 13 8Z";
const BOLT = "M5-24-12 3H-2L-7 24 13-4H3L12-24Z";

/* Tường vân, the curled lucky cloud. */
const Cloud = ({ x, y, size = 1, flip = false }: { x: number; y: number; size?: number; flip?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -size : size} ${size})`}>
    <path className="rf-b" d="M-28 10C-38 10-38-4-27-5-27-17-12-20-6-12-1-23 17-21 18-9 30-12 36 0 29 10Z" />
    <path
      className="rf-line"
      strokeWidth="3"
      strokeLinecap="round"
      d="M-28 10C-38 10-38-4-27-5-27-17-12-20-6-12-1-23 17-21 18-9 30-12 36 0 29 10M-27-5q9-2 9 5 0 5-5 4M-6-12q-6 9 2 12 7 1 6-5M18-9q-9 1-7 9 4 5 8 1M-20 10H20M-34 16H8M18 16h12"
    />
  </g>
);
/* Lotus throne: petals open outwards along the lower rim. */
const Lotus = () => (
  <>
    <Around angles={[106, 127, 148, 169, 191, 212, 233, 254]} radius={68}>
      <path className="rf-b" transform="scale(1.1 1.25)" d={PETAL} />
    </Around>
    <Around angles={[117, 138, 159, 201, 222, 243]} radius={66}>
      <path className="rf-a" transform="scale(1 1.1)" d={PETAL} />
    </Around>
    <Around angles={[180]} radius={66}>
      <path className="rf-gold" transform="scale(1.05 1.2)" d={PETAL} />
    </Around>
  </>
);
const Sword = () => (
  <>
    <path className="rf-a" d="M-5.5 4V-24L0-36 5.5-24V4Z" />
    <path className="rf-b" d="M0 4V-36L5.5-24V4Z" />
    <path className="rf-gold" d="M-10 2h20v5h-20z" />
    <path className="rf-d" d="M-2.5 7h5v9h-5z" />
  </>
);
const Mirror = ({ children }: { children: ReactNode }) => (
  <>
    <g>{children}</g>
    <g transform="scale(-1 1)">{children}</g>
  </>
);

const frames: readonly ReactNode[] = [
  // Phàm Nhân: a twisted hemp cord, tied once.
  <g key="0">
    <circle className="rf-line" r="67" strokeWidth="8" />
    <circle className="rf-light" r="67" strokeWidth="5" strokeDasharray="5 5.5" />
    <path className="rf-line" strokeWidth="4.5" strokeLinecap="round" d="M-2 74-14 92M2 74l12 18" />
    <circle className="rf-a" cy="70" r="8" />
    <circle className="rf-b" cy="70" r="3.5" />
  </g>,
  // Luyện Khí: qi drawn in and circling the body.
  <g key="1">
    <Band width={4} />
    {[0, 120, 240].map((turn) => (
      <g key={turn} transform={`rotate(${turn})`}>
        <path className="rf-b" d={wisp(30, 100, 74, 13, 14)} />
        <path className="rf-a" d={wisp(-4, 112, 72, 15, 12)} />
        <path
          className="rf-line"
          strokeWidth="4.5"
          strokeLinecap="round"
          transform={`translate(${at(108, 84).join(" ")}) rotate(108)`}
          d="M-8 0C2 2 9-4 7-11S-5-15-5-8 1-4 2-8"
        />
      </g>
    ))}
  </g>,
  // Trúc Cơ: a gate raised on mountain rock.
  <g key="2">
    <path className="rf-b" d="M-98 78-80 26-68 46-54 10-20 78ZM98 78 80 26 68 46 54 10 20 78Z" />
    <path className="rf-a" d="M-92 84-72 44-58 62-44 40-14 90ZM92 84 72 44 58 62 44 40 14 90Z" />
    <Band width={9} />
    <circle className="rf-light" r="66.5" strokeWidth="2.5" strokeDasharray="8 5" />
    <path className="rf-d" d="M-15-62h30v-13h-30z" />
    <path className="rf-a" d="M-34-70Q-20-74-16-86H16Q20-74 34-70 0-78-34-70Z" />
    <path className="rf-a" d="M-22-84Q-12-88-9-98H9Q12-88 22-84 0-90-22-84Z" />
    <path className="rf-gold" d="M0-108 4-98H-4Z" />
    <Cloud x={-42} y={82} size={0.85} />
    <Cloud x={42} y={82} size={0.85} flip />
    <Cloud x={0} y={84} size={0.8} />
  </g>,
  // Kim Đan: the golden core, burning.
  <g key="3">
    <Mirror>
      <path className="rf-b" d={wisp(28, 128, 77, 15)} />
      <path className="rf-a" d={wisp(20, 146, 71, 13)} />
      <path
        className="rf-line"
        strokeWidth="4.5"
        strokeLinecap="round"
        d="M60 62C76 58 88 42 82 32S64 34 70 42M42 76C58 80 72 76 74 68"
      />
    </Mirror>
    <Band width={5} />
    <Around angles={[-34, 34]} radius={78}>
      <path className="rf-b" d={FLAME} />
    </Around>
    <g transform="translate(0 -76)">
      <path
        className="rf-a"
        d="M0 21C-24 19-27-6-13-19-13-9-8-8-5-9-8-24 2-34 12-38 7-24 25-14 23 3 21 15 12 21 0 21Z"
      />
      <circle className="rf-gold" r="14" />
      <path
        className="rf-line"
        strokeWidth="2.5"
        strokeLinecap="round"
        d="M-7 3a7.5 7.5 0 0 1 7-10M2 7a7 7 0 0 0 5-5"
      />
    </g>
    <Cloud x={0} y={80} size={0.9} />
  </g>,
  // Nguyên Anh: seated on an open lotus.
  <g key="4">
    <circle className="rf-light" r="82" strokeWidth="3" />
    <circle className="rf-line" r="90" strokeWidth="3" strokeDasharray="1 11.8" strokeLinecap="round" />
    <Around angles={[-60, -30, 0, 30, 60]} radius={79}>
      <path className="rf-a" d="M0-15 6 0 0 8-6 0Z" />
    </Around>
    <path className="rf-gold" d="M0-104 8-84 0-72-8-84Z" />
    <Lotus />
    <Band width={7} />
  </g>,
  // Hóa Thần: the eight trigrams.
  <g key="5">
    <polygon className="rf-d" points={polygon(8, 101, 22.5)} />
    <polygon className="rf-a" points={polygon(8, 96, 22.5)} />
    <polygon className="rf-light" points={polygon(8, 91, 22.5)} strokeWidth="2.5" />
    {[7, 3, 5, 1, 0, 6, 2, 4].map((bits, index) => (
      <g key={index} transform={`rotate(${index * 45}) translate(0 -77)`}>
        {[0, 1, 2].map((line) => (
          <path
            key={line}
            className="rf-light"
            strokeWidth="4"
            d={bits & (1 << line) ? `M-12 ${line * 6.5 - 7}H12` : `M-12 ${line * 6.5 - 7}H-3M3 ${line * 6.5 - 7}H12`}
          />
        ))}
      </g>
    ))}
    <Around angles={every(8, 22.5)} radius={84}>
      <circle className="rf-gold" r="3.5" />
    </Around>
    <circle className="rf-gold-line" r="64" strokeWidth="4" />
  </g>,
  // Luyện Hư: a sword array guarding the void.
  <g key="6">
    <circle className="rf-light" r="80" strokeWidth="3" strokeDasharray="16 6 3 6" />
    <Around angles={every(8, 22.5)} radius={72}>
      <g transform="scale(.62)">
        <Sword />
      </g>
    </Around>
    <Around angles={every(8)} radius={76}>
      <g transform="scale(.86)">
        <Sword />
      </g>
    </Around>
    <Band width={8} />
    <circle className="rf-light" r="66" strokeWidth="2" strokeDasharray="5 4" />
  </g>,
  // Hợp Thể: yin and yang turning into one.
  <g key="7">
    {[0, 180].map((turn) => (
      <g key={turn} transform={`rotate(${turn - 20})`}>
        <path className={turn ? "rf-b" : "rf-a"} d={wisp(-8, 196, 78, 40, -6)} />
        <path className={turn ? "rf-line" : "rf-light"} strokeWidth="3" strokeLinecap="round" d={arc(48, 128, 84)} />
        <circle className={turn ? "rf-d" : "rf-gold"} cx={at(88, 80)[0]} cy={at(88, 80)[1]} r="7" />
      </g>
    ))}
    <Around angles={[-16, 164]} radius={82}>
      <path className="rf-gold" transform="rotate(20) scale(.9)" d={FLAME} />
    </Around>
    <Cloud x={-66} y={62} size={0.72} />
    <Cloud x={66} y={-62} size={0.72} flip />
    <Band width={6} />
  </g>,
  // Đại Thừa: a flame halo over the lotus throne.
  <g key="8">
    <Mirror>
      <Around angles={[14, 36, 58, 80, 102]} radius={78}>
        <path className="rf-b" transform="scale(1.02)" d={FLAME} />
      </Around>
      <Around angles={[25, 47, 69, 91]} radius={74}>
        <path className="rf-a" transform="scale(.9)" d={FLAME} />
      </Around>
    </Mirror>
    <Lotus />
    <circle className="rf-line" r="68" strokeWidth="11" />
    <circle className="rf-gold-line" r="68.5" strokeWidth="3" strokeDasharray="1 8.9" strokeLinecap="round" />
    <path className="rf-a" d="M0-110C10-98 20-94 18-80 16-68-16-68-18-80-20-94-8-96 0-110Z" />
    <circle className="rf-gold" cy="-82" r="9" />
  </g>,
  // Độ Kiếp: heavenly lightning breaks from the storm.
  <g key="9">
    <circle className="rf-line" r="70" strokeWidth="14" />
    <path className="rf-cut" strokeWidth="3" d="M60 40l10-2 2 9 12 1M-70 20l9-4-2-9 10-4M-30 62l2 9-9 3 2 8" />
    <Around angles={[62, 104, 146, 214, 256, 298]} radius={84}>
      <path className="rf-d" transform="scale(1.15)" d={BOLT} />
      <path className="rf-gold" transform="scale(.85)" d={BOLT} />
    </Around>
    <path className="rf-gold" transform="translate(0 86) scale(.8)" d="M-22-16 0 18 22-16 6-8 0-20-6-8Z" />
    <Cloud x={-48} y={-66} size={0.95} />
    <Cloud x={48} y={-66} size={0.95} flip />
    <Cloud x={0} y={-82} size={1.1} />
  </g>,
  // Chân Tiên: silk ribbons and a halo above the clouds.
  <g key="10">
    <Around angles={[-60, -45, -30, -15, 0, 15, 30, 45, 60]} radius={74}>
      <path className="rf-gold" d="M-3 4 0-28 3 4Z" />
    </Around>
    <circle className="rf-gold-line" r="80" strokeWidth="3" />
    <Mirror>
      <path
        className="rf-b"
        d="M30-66C64-74 92-52 86-26 82-8 70-2 78 14 84 26 100 24 104 12 110 40 92 56 74 50 52 42 56 16 68-2 78-18 66-40 34-50Z"
      />
      <path
        className="rf-a"
        d="M24-68C58-70 80-52 74-28 70-10 54 6 62 28 68 46 88 48 96 38 94 64 70 76 54 62 34 44 44 8 56-12 66-32 52-46 28-52Z"
      />
      <path
        className="rf-light"
        strokeWidth="2.5"
        strokeLinecap="round"
        d="M70-36C70-14 48 10 58 38 62 50 72 56 82 54"
      />
    </Mirror>
    <Band width={7} />
    <Cloud x={-34} y={80} size={0.95} />
    <Cloud x={34} y={80} size={0.95} flip />
    <path className="rf-gold" d="M0 58 9 74 0 92-9 74Z" />
  </g>,
  // Tiên Đế: the dragon coils round the throne, crowned.
  <g key="11">
    <Around angles={every(26, 7)} radius={86}>
      <path className="rf-gold" d="M-6 3C-5-6 0-10 6-15 4-7 7-3 6 3Z" />
    </Around>
    <circle className="rf-line" r="77" strokeWidth="24" />
    <circle className="rf-light" r="81" strokeWidth="9" strokeDasharray="3 6.3" />
    <circle className="rf-light" r="75" strokeWidth="6" strokeDasharray="3 5.660" />
    <circle className="rf-gold-line" r="66" strokeWidth="4" />
    {[118, 242].map((turn) => (
      <g key={turn} transform={`rotate(${turn}) translate(0 -80)`}>
        <path className="rf-a" d="M-11 6C-13-8-8-16 0-16S13-8 11 6Z" />
        <path
          className="rf-gold"
          d="M-13-10Q-15-22-6-26-9-18-6-12ZM-4-14Q-5-28 4-32 1-22 4-14ZM6-12Q8-24 17-24 12-16 13-9Z"
        />
      </g>
    ))}
    <Cloud x={-26} y={86} size={0.8} />
    <Cloud x={26} y={86} size={0.8} flip />
    <g transform="translate(0 -80)">
      <Mirror>
        <path className="rf-b" d="M14 20C34 26 46 14 54 18 48 8 56 0 60-4 48-4 46-12 50-20 38-16 30-22 22-18Z" />
        <path className="rf-gold" d="M10-18C12-34 24-38 26-54 32-44 32-36 28-30 36-30 40-36 42-42 46-28 36-18 22-14Z" />
        <path
          className="rf-gold-line"
          strokeWidth="3"
          strokeLinecap="round"
          d="M12 14C30 18 36 30 50 28 58 26 56 18 51 20"
        />
      </Mirror>
      <path
        className="rf-a"
        d="M-26-8C-24-24-10-22 0-22S24-24 26-8C28 2 18 6 18 12 18 22 8 26 0 26S-18 22-18 12C-18 6-28 2-26-8Z"
      />
      <path className="rf-gold" d="M-24-10-6-4-8 1Q-20 2-24-10ZM24-10 6-4 8 1Q20 2 24-10Z" />
      <circle className="rf-c" cx="-12" cy="-2" r="2.6" />
      <circle className="rf-c" cx="12" cy="-2" r="2.6" />
      <path className="rf-d" d="M-15 10Q-14 4-6 5 0 1 6 5 14 4 15 10 10 15 0 13-10 15-15 10Z" />
      <path className="rf-gold" d="M-9 7-3 9-7 11ZM9 7 3 9 7 11ZM-12 14-9 22-6 15ZM12 14 9 22 6 15Z" />
      <path className="rf-gold realm-crown" d="M-14-18-18-32-8-26 0-38 8-26 18-32 14-18Q0-23-14-18Z" />
      <circle className="rf-a" cy="-26" r="3" />
    </g>
  </g>,
];

export function RealmOrnament({ realm }: { realm: number }) {
  const frame = frames[realm];
  if (!frame) return null;
  return (
    <svg className="realm-ornament" viewBox="-100 -100 200 200" aria-hidden="true" focusable="false">
      {frame}
    </svg>
  );
}
