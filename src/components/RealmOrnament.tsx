import type { ReactNode } from "react";

// Each realm has its own frame silhouette, drawn around a portrait of radius 62 in a 200 x 200 box.
// Classes: rf-a main colour, rf-b light colour, rf-c dark detail, rf-line stroke in the main colour.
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
const star = (points: number, outer: number, inner: number) =>
  Array.from({ length: points * 2 }, (_, index) =>
    at((180 / points) * index, index % 2 ? inner : outer).join(" "),
  ).join(" ");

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

const frames: readonly ReactNode[] = [
  // Phàm Nhân: a plain ring.
  <circle key="0" className="rf-line" r="65" strokeWidth="4" />,
  // Luyện Khí: three currents of air.
  <g key="1">
    <Band width={5} />
    {[0, 120, 240].map((turn) => (
      <g key={turn} transform={`rotate(${turn})`}>
        <path className="rf-line" strokeWidth="7" strokeLinecap="round" d={arc(8, 92, 77)} />
        <path className="rf-light" strokeWidth="5" strokeLinecap="round" d={arc(38, 84, 88)} />
        <circle className="rf-a" cx={at(8, 77)[0]} cy={at(8, 77)[1]} r="7" />
      </g>
    ))}
  </g>,
  // Trúc Cơ: a wall of foundation stones.
  <g key="2">
    <circle className="rf-line" r="75" strokeWidth="22" />
    {every(8).map((turn) => (
      <path key={turn} className="rf-light" strokeWidth="15" d={arc(turn + 3, turn + 42, 75)} />
    ))}
    <circle className="rf-cut" r="75" strokeWidth="2.5" />
    <Around angles={every(8, 22.5)} radius={75}>
      <path className="rf-cut" strokeWidth="2.5" d="M0-11V0" />
    </Around>
  </g>,
  // Kim Đan: one golden core in orbit.
  <g key="3">
    <Band width={7} />
    <circle className="rf-light" r="81" strokeWidth="3.5" strokeDasharray="4 9" strokeLinecap="round" />
    <circle className="rf-a" cy="-80" r="18" />
    <circle className="rf-gold" cy="-80" r="12" />
    <circle className="rf-b" cx="-4" cy="-84" r="3.5" />
    <Around angles={[120, 240]} radius={81}>
      <circle className="rf-a" r="8" />
    </Around>
  </g>,
  // Nguyên Anh: an open lotus.
  <g key="4">
    <Around angles={every(12, 15)} radius={62}>
      <path className="rf-b" d="M-17 6C-17-14-6-26 0-32 6-26 17-14 17 6Z" />
    </Around>
    <Around angles={every(12)} radius={62}>
      <path className="rf-a" d="M-13 6C-13-10-5-19 0-24 5-19 13-10 13 6Z" />
    </Around>
    <Band width={5} />
  </g>,
  // Hóa Thần: a rising sun.
  <g key="5">
    <Around angles={every(12)} radius={70}>
      <path className="rf-a" d="M-9 2 0-27 9 2Z" />
    </Around>
    <Around angles={every(12, 15)} radius={70}>
      <path className="rf-b" d="M-5 2 0-16 5 2Z" />
    </Around>
    <Band width={10} />
  </g>,
  // Luyện Hư: planets on crossing orbits.
  <g key="6">
    <ellipse className="rf-line" rx="95" ry="70" strokeWidth="4" transform="rotate(-32)" />
    <ellipse className="rf-light" rx="95" ry="70" strokeWidth="4" transform="rotate(32)" />
    <Band width={7} />
    <g transform="rotate(-32)">
      <circle className="rf-a" cx="95" r="10" transform="translate(-6 0)" />
    </g>
    <g transform="rotate(32)">
      <circle className="rf-gold" cx="-89" r="8" />
    </g>
    <circle className="rf-b" cx="-70" cy="58" r="6" />
  </g>,
  // Hợp Thể: two hexagons locked together.
  <g key="7">
    <polygon className="rf-a" points={polygon(6, 97)} />
    <polygon className="rf-b" points={polygon(6, 97, 30)} />
    <polygon className="rf-line" points={polygon(6, 90)} strokeWidth="6" />
    <Around angles={every(6)} radius={83}>
      <circle className="rf-c" r="4.5" />
    </Around>
    <Band width={7} />
  </g>,
  // Đại Thừa: a laurel around a cut gem.
  <g key="8">
    <Band width={6} />
    {[1, -1].map((side) => (
      <g key={side} transform={`scale(${side} 1)`}>
        <path className="rf-line" strokeWidth="4" strokeLinecap="round" d={arc(28, 172, 78)} />
        <Around angles={[34, 56, 78, 100, 122, 144, 164]} radius={78}>
          <path className="rf-a" transform="rotate(38)" d="M0 0C-10-6-9-17 0-23 9-17 10-6 0 0Z" />
          <path className="rf-b" transform="rotate(148)" d="M0 0C-8-4-7-11 0-16 7-11 8-4 0 0Z" />
        </Around>
      </g>
    ))}
    <path className="rf-a" d="M-17-88-9-98H9L17-88 0-66Z" />
    <path className="rf-gold" d="M-10-88-6-93H6L10-88 0-74Z" />
  </g>,
  // Độ Kiếp: lightning through a storm ring.
  <g key="9">
    <polygon className="rf-b" points={star(18, 88, 72)} />
    <Around angles={[0, 72, 144, 216, 288]} radius={80}>
      <path className="rf-a" d="M4-20-13 3H-2L-6 21 13-4H2L10-20Z" />
    </Around>
    <Band width={8} />
  </g>,
  // Chân Tiên: wings of flame.
  <g key="10">
    {[1, -1].map((side) => (
      <g key={side} transform={`scale(${side} 1)`}>
        <path className="rf-b" d="M40 60C78 58 98 30 97-12 92-2 84 2 80 2 90-18 90-42 78-64 76-50 70-42 62-38Z" />
        <path className="rf-a" d="M34 68C66 68 84 46 86 14 80 22 74 24 70 24 80 2 80-20 70-42 68-30 62-26 56-24Z" />
      </g>
    ))}
    <path className="rf-a" d="M0-99C9-86 17-80 17-68A17 17 0 0 1-17-68C-17-77-6-84 0-99Z" />
    <path className="rf-gold" d="M0-83C4-76 9-73 9-67A9 9 0 0 1-9-67C-9-72-4-76 0-83Z" />
    <Band width={8} />
  </g>,
  // Tiên Đế: the crown over a full sunburst.
  <g key="11">
    <polygon className="rf-b" points={star(24, 99, 80)} />
    <circle className="rf-a" r="84" />
    <circle className="rf-gold-line" r="77" strokeWidth="4" />
    <Around angles={[60, 90, 120, 150, 180, 210, 240, 270, 300]} radius={77}>
      <path className="rf-gold" d="M0-8 6 0 0 8-6 0Z" />
    </Around>
    <g className="realm-crown">
      <path className="rf-c" d="M-38-98-20-84 0-105 20-84 38-98 31-58H-31Z" />
      <path className="rf-gold" d="M-32-88-18-77 0-96 18-77 32-88 27-63H-27Z" />
      <circle className="rf-a" cy="-73" r="5.5" />
      <circle className="rf-a" cx="-16" cy="-70" r="3.5" />
      <circle className="rf-a" cx="16" cy="-70" r="3.5" />
    </g>
    <Band width={5} />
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
