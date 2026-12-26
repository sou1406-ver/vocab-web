import type { ReactNode } from "react";
import { apricot, blue, coral, deep, ice, ink, jade, lime, mint, paper, peach, skins, wine } from "./art-tones";
import { Face, outlined } from "./cartoon";

/* One full picture per TOEIC topic, on a 240 x 180 field: a place, a person, something happening.
   The pictures carry their own background, so they look the same in both themes. */
const hair = {
  short: <path d="M-13.5 1C-16-14-7-18 1-17.5 11-17 16-10 13.5 1 12-4 10-7 6-9-1-6-9-6-11-6-12.5-4-13 -1-13.5 1Z" />,
  parted: <path d="M-13.5 2C-17-13-9-19 0-18 12-18 16-9 13.5 2 12-3 11-6 5-11-1-5-9-4-11.5-4Z" />,
  bob: <path d="M-13 12C-20 4-18-19 0-18.5 18-19 20 4 13 12 12 6 13-2 9-8 2-4-7-4-10-7-13-1-12 6-13 12Z" />,
  bun: (
    <>
      <circle cy="-20" r="7" />
      <path d="M-13.5 2C-17-13-8-18 0-18S17-13 13.5 2C12-5 8-9 0-10-8-9-12-5-13.5 2Z" />
    </>
  ),
  bald: null,
};

/* A half figure. The face is centred on 0,0; shoulders start at y 20 and the body runs down to y 78. */
function Person({
  x,
  y,
  size = 1,
  skin = "light",
  locks = ink,
  cut = "short",
  top = coral,
  glasses = false,
  children,
}: {
  x: number;
  y: number;
  size?: number;
  skin?: keyof typeof skins;
  locks?: string;
  cut?: keyof typeof hair;
  top?: string;
  glasses?: boolean;
  children?: ReactNode;
}) {
  const shade = skins[skin][1];
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      {cut === "bob" && <path d="M-19-10H19L21 20Q0 27-21 20Z" fill={locks} />}
      <path d="M-26 78V44C-26 30-17 23 0 22 17 23 26 30 26 44V78Z" fill={top} />
      <path d="M12 25C22 28 26 34 26 44V78H15Q19 48 12 25Z" fill={ink} stroke="none" opacity=".14" />
      <path d="M-6 12H6V22Q0 30-6 22Z" fill={shade} />
      <g transform="translate(0 -4)">
        <Face skin={skins[skin]} glasses={glasses} />
        <g fill={locks} transform="translate(0 1) scale(1.3)" strokeWidth="1.8">
          {hair[cut]}
        </g>
      </g>
      {children}
    </g>
  );
}
const Suit = ({ tie = coral }: { tie?: string }) => (
  <>
    <path d="M-9 20 0 40 9 20 6 17Q0 25-6 17Z" fill={paper} />
    <path d="M-2.5 24h5L4 40 0 47-4 40Z" fill={tie} />
  </>
);
const Arm = ({ d, color, skin = "light" }: { d: string; color: string; skin?: keyof typeof skins }) => {
  const [hx, hy] = d.split(/[ ,LQC]/).slice(-2);
  return (
    <>
      <path d={d} fill="none" stroke={ink} strokeWidth="16.5" />
      <path d={d} fill="none" stroke={color} strokeWidth="12" />
      <circle cx={hx} cy={hy} r="6.5" fill={skins[skin][0]} />
    </>
  );
};
const Plant = ({ x, y, pot = coral }: { x: number; y: number; pot?: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <path
      d="M0 0C-16-8-18-22-15-30-4-24 0-14 0 0ZM0 0C16-6 20-18 18-26 6-22 0-12 0 0ZM0 0C-8-16-6-32 1-40 8-30 7-14 0 0Z"
      fill={jade}
    />
    <path d="M0 0V-30" stroke="#56704a" strokeWidth="1.5" />
    <path d="M-11-2H11L8 18H-8Z" fill={pot} />
    <path d="M-12.5-4h25v6h-25z" fill={ink} stroke="none" opacity=".25" />
  </g>
);
const Cloud = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => (
  <path
    transform={`translate(${x} ${y}) scale(${size})`}
    d="M-20 8a8 8 0 0 1 1-16 11 11 0 0 1 20-4 9 9 0 0 1 13 6 7 7 0 0 1 4 14Z"
    fill={paper}
  />
);

const scenes: Record<string, ReactNode> = {
  // Beginner book. Me: a family photo day in front of the house wall, hearts and a wave.
  me: (
    <>
      <path d="M0 0h240v180H0z" fill={peach} stroke="none" />
      <path d="M0 0h240v14H0z" fill={apricot} />
      <path d="M20 28h52v40H20z" fill={coral} />
      <path d="M25 33h42v30H25z" fill={blue} />
      <path d="M25 63l14-16 9 9 7-6 12 13z" fill={jade} />
      <circle cx="58" cy="41" r="4" fill={lime} />
      <path d="M176 24h44v34h-44z" fill={deep} />
      <path d="M181 29h34v24h-34z" fill={mint} />
      <path d="M198 49c-12-7-11-16-5-16 3 0 5 3 5 5 0-2 2-5 5-5 6 0 7 9-5 16Z" fill={coral} />
      <Person x={72} y={78} size={1.1} cut="short" skin="tan" top={deep} />
      <Person x={168} y={78} size={1.1} cut="bob" locks={wine} skin="tan" top={coral}>
        <path d="M-11 21Q0 32 11 21L8 28Q0 35-8 28Z" fill={lime} />
      </Person>
      <Person x={120} y={106} size={0.95} cut="parted" skin="tan" top={lime} />
      <Arm d="M92 126Q104 142 110 142" color={deep} skin="tan" />
      <Arm d="M148 126Q136 142 130 142" color={coral} skin="tan" />
      <path d="M120 58c-15-9-14-21-6-21 4 0 6 4 6 6 0-2 2-6 6-6 8 0 9 12-6 21Z" fill={coral} />
      <path d="M0 162h240v18H0z" fill={wine} />
      <path d="M0 162h240v5H0z" fill={coral} stroke="none" opacity=".7" />
    </>
  ),
  // At home: soup on the stove, dinner on the table, evening outside.
  home: (
    <>
      <path d="M0 0h240v180H0z" fill={mint} stroke="none" />
      <path d="M18 18h64v58H18z" fill={paper} />
      <path d="M23 23h54v48H23z" fill={deep} />
      <circle cx="62" cy="37" r="8" fill={lime} />
      <path d="M23 71V58l12-9 12 9v13zM51 71V52h20v19z" fill={ink} />
      <path d="M33 60h5v5h-5zM56 57h4v4h-4zM63 57h4v4h-4z" fill={lime} />
      <path d="M50 23v48" stroke={paper} strokeWidth="4" />
      <path d="M150 34h78v7h-78z" fill={wine} />
      <path d="M158 18h13v16h-13zM175 23h11v11h-11z" fill={coral} />
      <path d="M192 34a9 9 0 0 1 18 0z" fill={blue} />
      <path d="M214 14h8v20h-8z" fill={lime} />
      <Person x={118} y={72} size={1.1} cut="bun" locks={ink} top={coral}>
        <path d="M-12 78V36H12v42zM-9 36-13 22M9 36l4-14" fill={paper} stroke={paper} strokeWidth="4" />
      </Person>
      <Arm d="M140 118Q158 126 172 108" color="#e24a24" />
      <path d="m176 104 12 22" stroke={wine} strokeWidth="5" />
      <path d="M160 122h56v24a8 8 0 0 1-8 8h-40a8 8 0 0 1-8-8z" fill={deep} />
      <path d="M154 122h68" stroke={ink} strokeWidth="6" />
      <path d="M182 96q-7-8 0-15t0-14M200 100q-7-8 0-15t0-14" stroke={paper} strokeWidth="5" fill="none" />
      <path d="M0 150h240v30H0z" fill={apricot} />
      <path d="M0 150h240v6H0z" fill={peach} />
      <path d="M22 136h50a25 18 0 0 1-50 0z" fill={paper} />
      <path d="M26 137q8-14 21-8 13-7 21 8z" fill={lime} />
      <circle cx="42" cy="132" r="4" fill={coral} />
      <circle cx="55" cy="133" r="4" fill={jade} />
      <path d="M88 132h14v22H88z" fill={blue} />
    </>
  ),
  // Out and about: off the bus with a shopping bag.
  out: (
    <>
      <path d="M0 0h240v180H0z" fill={ice} stroke="none" />
      <circle cx="36" cy="32" r="15" fill={lime} />
      <Cloud x={96} y={26} size={0.9} />
      <path d="M0 140V72h34v68zM194 140V58h46v82z" fill={blue} />
      <path
        d="M8 82h8M20 82h8M8 96h8M20 96h8M204 70h8M220 70h8M204 86h8M220 86h8"
        stroke={paper}
        strokeWidth="6"
        strokeLinecap="butt"
      />
      <path d="M0 140h240v40H0z" fill={jade} />
      <path d="M0 148h240v32H0z" fill={ink} />
      <path
        d="M8 166h26M60 166h26M112 166h26M164 166h26M216 166h24"
        stroke={lime}
        strokeWidth="4"
        strokeLinecap="butt"
      />
      <path d="M88 48h124a12 12 0 0 1 12 12v84H76V60a12 12 0 0 1 12-12z" fill={coral} />
      <path d="M76 112h148v9H76z" fill={paper} />
      <path d="M88 60h32v40H88zM126 60h32v28h-32zM164 60h24v28h-24zM194 60h24v36h-24z" fill={deep} />
      <path d="m92 88 20-28h8L96 100h-8zM168 82l14-22h6l-18 28h-6z" fill={paper} stroke="none" opacity=".3" />
      <path d="M128 40h52v12h-52z" fill={ink} />
      <path d="M134 46h.1M144 46h14M166 46h8" stroke={lime} strokeWidth="4" />
      <circle cx="106" cy="146" r="13" fill={deep} />
      <circle cx="106" cy="146" r="5" fill={paper} />
      <circle cx="194" cy="146" r="13" fill={deep} />
      <circle cx="194" cy="146" r="5" fill={paper} />
      <Person x={48} y={86} size={1.2} cut="parted" locks={wine} skin="brown" top={lime} />
      <Arm d="M72 122Q84 134 84 146" color="#cfd640" skin="brown" />
      <path d="M78 148q6-12 12 0" stroke={paper} strokeWidth="3" fill="none" />
      <path d="M68 148h32l3 28H65z" fill={paper} />
      <path d="M68 148h32l1 9H67z" fill={apricot} />
      <Arm d="M26 122Q10 108 14 88" color="#cfd640" skin="brown" />
    </>
  ),
  // Learning English: books, a clock and a first ABC.
  study: (
    <>
      <path d="M0 0h240v180H0z" fill={deep} stroke="none" />
      <path d="M86 16h132v82H86z" fill={wine} />
      <path d="M91 21h122v72H91z" fill="#24463c" />
      <text
        x="152"
        y="58"
        fill={paper}
        stroke="none"
        fontSize="32"
        fontWeight="700"
        textAnchor="middle"
        letterSpacing="4"
        fontFamily="inherit"
      >
        ABC
      </text>
      <path d="M116 74h72" stroke={lime} strokeWidth="3" strokeDasharray="12 7" />
      <circle cx="42" cy="38" r="21" fill={coral} />
      <circle cx="42" cy="38" r="16" fill={paper} />
      <path d="M42 28v10l7 5" stroke={ink} strokeWidth="3" fill="none" />
      <Person x={106} y={84} size={1.1} cut="bob" locks={ink} top={apricot} glasses />
      <Arm d="M84 126Q72 142 96 150" color={apricot} />
      <Arm d="M130 124Q152 126 150 104" color={apricot} />
      <path d="m147 104 9-24 6 2-9 24-6 5z" fill={lime} />
      <path d="M0 150h240v30H0z" fill={peach} />
      <path d="M0 150h240v6H0z" fill={paper} />
      <path d="M72 164q20-13 38-3 18-10 38 3v11q-20-10-38 0-18-10-38 0z" fill={paper} />
      <path d="M110 161v14M80 165q11-6 22-2M118 163q11-4 22 2" stroke={blue} strokeWidth="2.5" fill="none" />
      <path d="M176 136h50v14h-50z" fill={coral} />
      <path d="M182 122h42v14h-42z" fill={lime} />
      <path d="M178 108h40v14h-40z" fill={blue} />
      <path d="M184 136v14M190 122v14M186 108v14" stroke={ink} strokeWidth="3" strokeLinecap="butt" opacity=".4" />
      <path d="M14 126h30v24a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" fill={coral} />
      <path d="m20 126-4-24M29 126v-30M38 126l5-22" stroke={lime} strokeWidth="5" />
    </>
  ),
  // Two partners shake hands over a signed contract, high above the city.
  business: (
    <>
      <path d="M0 0h240v180H0z" fill={blue} stroke="none" />
      <circle cx="188" cy="36" r="17" fill={lime} />
      <Cloud x={62} y={32} />
      <path
        d="M0 132V84h22V62h26v28h16V48h24v34h20V66h28v26h18V54h26v36h20V72h22v18h18v42Z"
        fill={deep}
        stroke="none"
        opacity=".55"
      />
      <path
        d="M28 70h6M38 70h6M28 80h6M38 80h6M70 58h4M80 58h4M70 68h4M80 68h4M70 78h4M114 76h6M126 76h6M160 64h6M172 64h6M160 76h6M172 76h6M204 82h4M212 82h4"
        stroke={lime}
        strokeWidth="4"
        strokeLinecap="butt"
      />
      <path d="M80 0v132M160 0v132" stroke={paper} strokeWidth="5" />
      <Person x={58} y={70} size={1.05} top={ink} skin="tan">
        <Suit />
      </Person>
      <Person x={182} y={70} size={1.05} top={coral} cut="bob" locks={wine}>
        <path d="M-9 20 0 38 9 20 6 17Q0 25-6 17Z" fill={paper} />
      </Person>
      <Arm d="M78 116Q92 138 116 128" color={ink} skin="tan" />
      <Arm d="M162 116Q148 138 124 128" color={coral} />
      <path d="M112 125q8-6 16 0l-4 8h-8z" fill={skins.light[1]} />
      <path d="M0 144h240v36H0z" fill={apricot} />
      <path d="M0 144h240v6H0z" fill={peach} />
      <path d="M92 154h42l8 20H86z" fill={paper} />
      <path d="M99 160h28M97 166h22" stroke={blue} strokeWidth="2.5" />
      <path d="M124 170q4-6 7-1t7-2" stroke={coral} strokeWidth="2" fill="none" />
      <path d="m150 170 22-12 3 4-22 12-5 1z" fill={ink} />
      <path d="M28 158h22v12a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6z" fill={paper} />
      <path d="M50 161h4a4 4 0 0 1 0 8h-4" stroke={paper} strokeWidth="4" fill="none" />
    </>
  ),
  // Someone working at a desk under a lamp.
  office: (
    <>
      <path d="M0 0h240v180H0z" fill={peach} stroke="none" />
      <path d="M150 18h76v6h-76zM150 58h76v6h-76z" fill={wine} />
      <path d="M156-6h9v24h-9zM168-6h7v24h-7zM200 34h8v24h-8zM210 38h8v20h-8z" fill={coral} />
      <path d="M178-6h11v24h-11zM156 32h9v26h-9z" fill={deep} />
      <path d="M192-6h8v24h-8zM167 36h7v22h-7z" fill={lime} />
      <path d="M176 40h18v18h-18z" fill={jade} />
      <circle cx="122" cy="34" r="17" fill={paper} />
      <circle cx="122" cy="34" r="17" fill="none" stroke={ink} strokeWidth="4" />
      <path d="M122 24v10l7 4" stroke={ink} strokeWidth="3" fill="none" />
      <path d="M14 16h72v62H14z" fill={blue} />
      <circle cx="68" cy="34" r="8" fill={lime} />
      <path d="M14 78V62l18-14 16 12 12-8 26 18v8z" fill={jade} />
      <path d="M14 16h72v62H14zM50 16v62" stroke={paper} strokeWidth="4" fill="none" />
      <path d="M52 92q28-14 56 0v52H52z" fill={ink} stroke="none" opacity=".85" />
      <Person x={80} y={76} cut="bun" top={jade} glasses>
        <path d="M-8 20Q0 31 8 20" stroke={paper} strokeWidth="3" fill="none" />
      </Person>
      <path d="M0 144h240v36H0z" fill={coral} />
      <path d="M0 144h240v6H0z" fill={apricot} />
      <path d="M122 84h78a6 6 0 0 1 6 6v42a6 6 0 0 1-6 6h-78a6 6 0 0 1-6-6V90a6 6 0 0 1 6-6z" fill={ink} />
      <path d="M154 138h14v8h10v5h-34v-5h10z" fill={ink} />
      <circle cx="161" cy="111" r="6" fill={coral} />
      <Arm d="M62 114Q58 140 84 143" color="#6d8759" />
      <Arm d="M100 112Q112 132 102 143" color="#6d8759" />
      <path d="M76 146h36l4 8H72z" fill={paper} />
      <Plant x={222} y={132} pot={deep} />
      <path d="M20 146h34v6H20zM24 140h30v6H24z" fill={deep} />
      <path d="M22 134h30v6H22z" fill={lime} />
    </>
  ),
  // A job interview: the CV is on the table, the candidate is talking.
  personnel: (
    <>
      <path d="M0 0h240v180H0z" fill={mint} stroke="none" />
      <path d="M74 14h92v54H74z" fill={paper} />
      {[0, 1, 2].map((index) => (
        <g key={index} transform={`translate(${90 + index * 30} 38)`}>
          <circle r="11" fill={[blue, lime, apricot][index]} />
          <circle cy="-2" r="4" fill={ink} />
          <path d="M-7 8Q0-1 7 8Q0 13-7 8Z" fill={ink} />
          <path d="M-8 19H8" stroke={index === 1 ? coral : mint} strokeWidth="4" />
        </g>
      ))}
      <path d="M20 92q26-14 52 0v60H20zM168 92q26-14 52 0v60h-52z" fill={deep} />
      <Person x={46} y={76} skin="brown" cut="parted" top={ink} glasses>
        <Suit tie={lime} />
      </Person>
      <Person x={194} y={76} cut="bob" locks="#8a4a2c" top={paper}>
        <path d="M-6 18 0 26 6 18 10 21 2 34H-2L-10 21Z" fill={blue} />
      </Person>
      <path
        d="M126 82h32a7 7 0 0 1 7 7v14a7 7 0 0 1-7 7h-6l4 9-14-9h-16a7 7 0 0 1-7-7V89a7 7 0 0 1 7-7z"
        fill={coral}
      />
      <circle cx="132" cy="96" r="3" fill={paper} />
      <circle cx="142" cy="96" r="3" fill={paper} />
      <circle cx="152" cy="96" r="3" fill={paper} />
      <path d="M0 144h240v36H0z" fill={apricot} />
      <path d="M0 144h240v6H0z" fill={peach} />
      <Arm d="M66 118Q74 140 94 148" color={ink} skin="brown" />
      <Arm d="M174 118Q162 136 168 148" color="#e8ded7" />
      <path d="M94 150h44l4 24H88z" fill={paper} />
      <path d="M98 155h13l-1 11H96z" fill={blue} />
      <path d="M116 157h18M115 163h20M96 170h38" stroke={ink} strokeWidth="2.2" />
      <Plant x={14} y={134} />
      <path d="M200 154h14v10a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5z" fill={coral} />
    </>
  ),
  // A warehouse: checking a parcel against the order.
  purchasing: (
    <>
      <path d="M0 0h240v180H0z" fill={ice} stroke="none" />
      <path d="M0 150h240v30H0z" fill={blue} />
      <path d="M8 8h6v144H8zM116 8h6v144h-6z" fill={ink} />
      <path d="M8 50h114v6H8zM8 100h114v6H8z" fill={ink} />
      <path d="M20 22h34v28H20z" fill={apricot} />
      <path d="M58 14h30v36H58z" fill={coral} />
      <path d="M92 28h20v22H92z" fill={lime} />
      <path d="M20 66h26v34H20z" fill={jade} />
      <path d="M50 74h38v26H50z" fill={apricot} />
      <path d="M20 118h44v34H20z" fill={coral} />
      <path d="M33 22h8v11h-8zM69 14h8v12h-8zM65 74h8v9h-8zM37 118h10v12H37z" fill={paper} />
      <path d="M176 22h52v40h-52z" fill={paper} />
      <path d="M184 32h22M184 41h36M184 50h28" stroke={deep} strokeWidth="3.5" />
      <path d="M212 32l3 3 6-7" stroke={coral} strokeWidth="3" fill="none" />
      <Person x={150} y={72} size={1.08} skin="tan" cut="short" top={lime}>
        <path d="M-19-11C-20-36 20-36 19-11L30-7Q16-13-19-11Z" fill={coral} />
        <path d="M-18 24v54M18 24v54" stroke={paper} strokeWidth="5" />
      </Person>
      <path d="M118 116h62v44h-62z" fill={apricot} />
      <path d="M118 116h62v10h-62z" fill="#e58a48" />
      <path d="M143 116h12v18h-12z" fill={paper} />
      <Arm d="M126 114Q112 128 120 142" color="#cdd444" skin="tan" />
      <Arm d="M174 114Q190 128 180 142" color="#cdd444" skin="tan" />
      <path d="M196 92h7l8 62h24" stroke={ink} strokeWidth="5" fill="none" />
      <path d="M206 116h28v34h-24z" fill={deep} />
      <circle cx="212" cy="162" r="7" fill={ink} />
      <circle cx="232" cy="162" r="7" fill={ink} />
      <path d="M60 160h130" stroke={deep} strokeWidth="4" opacity=".35" />
    </>
  ),
  // A bank counter with a rising chart behind the teller.
  finance: (
    <>
      <path d="M0 0h240v180H0z" fill={deep} stroke="none" />
      <path d="M18 14h118v78H18z" fill={ink} />
      <path d="M30 78V62h12v16zM50 78V52h12v26zM70 78V58h12v20zM90 78V42h12v36zM110 78V30h12v48z" fill={blue} />
      <path d="m30 54 26-14 20 6 24-18 24-8" stroke={lime} strokeWidth="4" fill="none" />
      <path d="m116 14 12 5-8 9" stroke={lime} strokeWidth="4" fill="none" />
      <path d="M152 0h6v144h-6z" fill={paper} stroke="none" opacity=".2" />
      <path d="M208 12a17 17 0 1 0 .1 0z" fill={lime} />
      <path
        d="M213 23c-3-4-10-3-10 1 0 5 11 2 11 7 0 4-8 5-11 1M208 18v22"
        stroke={ink}
        strokeWidth="2.6"
        fill="none"
      />
      <Person x={184} y={80} cut="bun" locks={ink} top={coral} skin="light">
        <path d="M-9 20 0 34 9 20 6 17Q0 25-6 17Z" fill={paper} />
        <path d="M10 40h11v7H10z" fill={lime} />
      </Person>
      <path d="M0 140h240v40H0z" fill={apricot} />
      <path d="M0 140h240v7H0z" fill={peach} />
      <Arm d="M164 118Q152 134 140 138" color="#e24a24" />
      <Arm d="M204 118Q212 134 198 140" color="#e24a24" />
      <path d="M100 128h40v12h-40z" fill={jade} />
      <circle cx="120" cy="134" r="4" fill={paper} />
      <path d="M96 134h40v12H96z" fill="#9db585" />
      <circle cx="116" cy="140" r="4" fill={paper} />
      {[
        [30, 5],
        [54, 3],
        [78, 7],
      ].map(([x, count]) =>
        Array.from({ length: count }, (_, index) => (
          <g key={`${x}-${index}`}>
            <ellipse cx={x} cy={160 - index * 6} rx="11" ry="4.5" fill="#c9a51d" />
            <ellipse cx={x} cy={158 - index * 6} rx="11" ry="4.5" fill={lime} />
          </g>
        )),
      )}
      <path d="M160 156h56v18h-56z" fill={paper} />
      <path d="M166 162h26M166 168h18" stroke={deep} strokeWidth="2.5" />
      <circle cx="205" cy="165" r="5" fill={coral} />
    </>
  ),
  // A team lead explains the plan to the room.
  management: (
    <>
      <path d="M0 0h240v180H0z" fill={apricot} stroke="none" />
      <path d="M0 0h240v14H0z" fill="#f08f49" />
      <path d="M22 24h132v84H22z" fill={ink} />
      <path d="M27 29h122v74H27z" fill={paper} />
      <path d="M38 40h26v15H38z" fill={blue} />
      <path d="M76 40h26v15H76z" fill={lime} />
      <path d="M76 76h26v15H76z" fill={coral} />
      <path d="M114 58h26v15h-26z" fill={jade} />
      <path d="M64 47h12M89 55v21M102 47h12q8 0 8 11M102 84h12q8 0 8-11" stroke={ink} strokeWidth="2.6" fill="none" />
      <path d="M38 66h24M38 74h18M38 82h24" stroke={mint} strokeWidth="4" />
      <Person x={190} y={64} size={1.12} skin="tan" cut="bob" top={deep}>
        <path d="M-9 20 0 38 9 20 6 17Q0 25-6 17Z" fill={paper} />
      </Person>
      <Arm d="M168 104Q150 104 146 84" color="#27546f" skin="tan" />
      <path d="m147 82-14-14" stroke={ink} strokeWidth="3" />
      <Arm d="M212 106Q224 122 208 132" color="#27546f" skin="tan" />
      <path d="M194 122h24v18h-24z" fill={lime} />
      <path d="M0 148q120-16 240 0v32H0z" fill={wine} />
      {[
        [34, ink, coral],
        [92, "#8a4a2c", lime],
        [150, ink, blue],
      ].map(([x, locks, top]) => (
        <g key={x} transform={`translate(${x} 142)`}>
          <path d="M-28 40V32C-26 18-14 16 0 16S26 18 28 32v8Z" fill={top as string} />
          <path d="M-14-1a14 15 0 0 1 28 0v6c0 8-6 13-14 13s-14-5-14-13z" fill={locks as string} />
        </g>
      ))}
    </>
  ),
  // The chef sends out a steaming dish.
  restaurants: (
    <>
      <path d="M0 0h240v180H0z" fill={wine} stroke="none" />
      <path d="M0 0h240v96H0z" fill="#7d3f54" />
      <path d="M44 0v24M196 0v24" stroke={ink} strokeWidth="3" />
      <path d="M26 42a18 18 0 0 1 36 0zM178 42a18 18 0 0 1 36 0z" fill={coral} />
      <path d="M30 42h28l16 60H14zM182 42h28l16 60h-60z" fill={lime} stroke="none" opacity=".16" />
      <circle cx="44" cy="44" r="5" fill={lime} />
      <circle cx="196" cy="44" r="5" fill={lime} />
      <path d="M12 78h54v5H12zM174 78h54v5h-54z" fill={apricot} />
      <path d="M18 60h9v18h-9zM21 52h3v10h-3z" fill={jade} />
      <path d="M34 64h12v14H34z" fill={blue} />
      <path d="M52 58h8v20h-8z" fill={coral} />
      <path d="M182 66a10 10 0 0 0 20 0zM190 76h4v2h-4z" fill={paper} />
      <path d="M208 60h12v18h-12z" fill={jade} />
      <Person x={120} y={68} size={1.12} skin="tan" cut="short" top={paper}>
        <path d="M-13-9V-20C-24-24-19-38-8-35-3-43 9-41 10-35 21-36 23-23 13-20V-9Q0-13-13-9Z" fill={paper} />
        <path d="M-13-13Q0-17 13-13" stroke={mint} strokeWidth="2" fill="none" />
        <path d="M-10 19Q0 31 10 19L4 34H-4Z" fill={coral} />
        <path d="M-5 42h.1M5 42h.1M-5 52h.1M5 52h.1" stroke={ink} strokeWidth="3.5" />
      </Person>
      <path d="M0 146h240v34H0z" fill={coral} />
      <path d="M0 146h240v6H0z" fill={apricot} />
      <Arm d="M98 112Q82 128 90 140" color="#e9ddd4" skin="tan" />
      <Arm d="M142 112Q158 128 150 140" color="#e9ddd4" skin="tan" />
      <ellipse cx="120" cy="150" rx="46" ry="8" fill={ice} />
      <path d="M86 146a34 20 0 0 0 68 0z" fill={deep} />
      <ellipse cx="120" cy="145" rx="34" ry="8" fill={lime} />
      <circle cx="108" cy="143" r="6" fill={coral} />
      <circle cx="131" cy="144" r="5" fill={jade} />
      <path d="M116 146q8-10 12-3" stroke={apricot} strokeWidth="4" fill="none" />
      <path
        d="M100 130q-5-6 0-11t0-11M140 130q-5-6 0-11t0-11"
        stroke={paper}
        strokeWidth="3"
        fill="none"
        opacity=".75"
      />
      <path d="M36 158v18M31 156v7q0 4 5 4t5-4v-7M204 156q8 8 0 13v8" stroke={paper} strokeWidth="3" fill="none" />
    </>
  ),
  // At the gate, watching the plane take off.
  travel: (
    <>
      <path d="M0 0h240v180H0z" fill={blue} stroke="none" />
      <circle cx="42" cy="42" r="19" fill={lime} />
      <Cloud x={92} y={28} size={0.9} />
      <Cloud x={24} y={84} size={1.1} />
      <Cloud x={222} y={92} size={1.1} />
      <path d="M0 134q40-34 84-14 40-28 80-6 36-22 76 2v64H0z" fill={jade} />
      <path d="M96 100 60 116" stroke={paper} strokeWidth="3" strokeDasharray="6 7" />
      <g transform="translate(148 62) rotate(-20)">
        <path d="M-10 0-36-34h13L20-2zM-6 6-24 34h12L22 8z" fill={deep} />
        <path d="M-54-26h12l14 20h72c14 0 24 5 24 9s-10 9-24 9h-84c-6 0-8-4-9-10z" fill={paper} />
        <path d="M-50 4h117c-3 5-12 8-23 8h-84c-6 0-9-3-10-8z" fill={coral} />
        <path d="M-54-26h12l14 20h-18z" fill={coral} />
        <path d="M-18 0h.1M-7 0h.1M4 0h.1M15 0h.1M26 0h.1M37 0h.1" stroke={deep} strokeWidth="5" />
        <path d="M50-3h9l6 4H50z" fill={deep} />
      </g>
      <path d="M0 0h240v7H0zM82 0h6v150h-6z" fill={paper} />
      <path d="M0 150h240v30H0z" fill={peach} />
      <path d="M0 150h240v5H0z" fill={paper} />
      <Person x={50} y={92} size={1.05} cut="bun" locks={wine} skin="light" top={coral}>
        <path d="M-20 26v52M20 26v52" stroke={ink} strokeWidth="5" />
        <path d="M-11 21Q0 32 11 21L8 28Q0 35-8 28Z" fill={lime} />
      </Person>
      <Arm d="M72 132Q86 142 98 138" color="#e24a24" />
      <path d="M98 144v-14h22v14" stroke={ink} strokeWidth="4" fill="none" />
      <path d="M90 142h38v32H90z" fill={lime} />
      <path d="M100 142v32M118 142v32" stroke={jade} strokeWidth="3.5" />
      <circle cx="97" cy="176" r="4" fill={ink} />
      <circle cx="121" cy="176" r="4" fill={ink} />
    </>
  ),
  // Opening night: a singer in the spotlight.
  entertainment: (
    <>
      <path d="M0 0h240v180H0z" fill={ink} stroke="none" />
      <path d="M120-12 48 150h144z" fill={lime} stroke="none" opacity=".22" />
      <path d="M22-8 86 150h66z" fill={blue} stroke="none" opacity=".22" />
      <path d="M218-8 154 150H88z" fill={apricot} stroke="none" opacity=".22" />
      <path d="M58 52h.1M92 34h.1M164 30h.1M184 66h.1M74 88h.1M172 98h.1" stroke={lime} strokeWidth="5" />
      <path d="M0 0h52C54 46 42 98 18 142H0zM240 0h-52c-2 46 10 98 34 142h18z" fill={coral} />
      <path
        d="M14 0C16 50 10 98 4 142M32 0C34 48 26 92 12 134M226 0c-2 50 4 98 10 142M208 0c-2 48 6 92 20 134"
        stroke="#c93f1b"
        strokeWidth="5"
        fill="none"
      />
      <path
        d="M0 0h240v14q-15 16-30 0-15 16-30 0-15 16-30 0-15 16-30 0-15 16-30 0-15 16-30 0-15 16-30 0-15 16-30 0z"
        fill={coral}
      />
      <path d="M0 0h240v6H0z" fill={lime} />
      <ellipse cx="120" cy="146" rx="78" ry="13" fill={lime} />
      <Person x={120} y={70} size={1.05} skin="brown" cut="bob" locks={wine} top={blue}>
        <path d="M-10 20Q0 34 10 20L6 18Q0 26-6 18Z" fill={skins.brown[0]} />
        <path
          d="m-14 44 3 6 6 1-5 4 1 7-5-3-5 3 1-7-5-4 6-1zM15 54l2 4 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z"
          fill={paper}
        />
      </Person>
      <Arm d="M142 114Q160 96 164 70" color="#73b4dc" skin="brown" />
      <Arm d="M99 114Q88 104 108 90" color="#73b4dc" skin="brown" />
      <path d="m107 92 7-8" stroke={paper} strokeWidth="4" />
      <circle cx="115" cy="82" r="5" fill={apricot} />
      <path d="M0 158h240v22H0z" fill={wine} />
      {[18, 58, 98, 142, 184, 224].map((x, index) => (
        <g key={x} fill={index % 2 ? "#4d2a38" : "#241019"}>
          <circle cx={x} cy="160" r="12" />
          <path d={`M${x - 20} 182q2-16 20-16t20 16z`} />
        </g>
      ))}
      <path d="m66 158 8-20M190 158l-6-20" stroke="#4d2a38" strokeWidth="7" />
    </>
  ),
  // Daily Part 5: a test paper with one gap, bubbles to fill in and the clock running.
  "part-5": (
    <>
      <path d="M0 0h240v180H0z" fill={apricot} stroke="none" />
      <path d="M0 132h240v48H0z" fill={wine} />
      <path d="M0 132h240v6H0z" fill={coral} stroke="none" />
      <circle cx="42" cy="44" r="25" fill={paper} />
      <path d="M42 28v16l11 7" fill="none" strokeWidth="4" />
      <path d="M30 14 20 6M54 14l10-8" fill="none" strokeWidth="4" />
      <Person x={182} y={62} size={1.12} cut="bun" locks={ink} top={deep} glasses />
      <path d="M58 40 140 28 156 150 74 162Z" fill={paper} />
      <path d="M68 52l28-4M124 44l8-1M70 64l50-7" fill="none" strokeWidth="3.4" />
      <path d="M100 47.500l19-2.7" fill="none" stroke={coral} strokeWidth="3.8" />
      {[0, 1, 2, 3].map((row) => (
        <g key={row} transform={`translate(${82 + row * 2.6} ${83 + row * 18}) rotate(-8)`}>
          <circle r="6" fill={row === 1 ? coral : paper} />
          <path d={`M13 0h${[34, 42, 28, 38][row]}`} fill="none" strokeWidth="3" />
        </g>
      ))}
      <Arm d="M206 112Q196 134 160 124" color={deep} />
      <path d="M150 128 108 106" stroke={lime} strokeWidth="8" />
      <path d="m104 109-9-10 13 2z" fill={peach} />
      <path d="M196 148h30v8h-30zM192 156h38v8h-38z" fill={lime} />
    </>
  ),
  // Daily dictation: headphones on, a line of sound turning into written words.
  dictation: (
    <>
      <path d="M0 0h240v180H0z" fill={mint} stroke="none" />
      <circle cx="78" cy="78" r="66" fill={blue} />
      <Person x={78} y={74} size={1.35} cut="bob" locks={wine} skin="light" top={lime}>
        <path d="M-24-6C-26-40 26-40 24-6" fill="none" stroke={ink} strokeWidth="9" />
        <path d="M-24-6C-26-40 26-40 24-6" fill="none" stroke={coral} strokeWidth="4.5" />
        <rect x="-30" y="-12" width="11" height="19" rx="5" fill={coral} />
        <rect x="19" y="-12" width="11" height="19" rx="5" fill={coral} />
      </Person>
      <path
        d="M134 22h86a10 10 0 0 1 10 10v36a10 10 0 0 1-10 10h-66l-16 13 3-13h-7a10 10 0 0 1-10-10V32a10 10 0 0 1 10-10Z"
        fill={paper}
      />
      {[12, 26, 38, 20, 32, 14, 28, 18].map((height, index) => (
        <path
          key={index}
          d={`M${140 + index * 11.5} ${50 - height / 2}v${height}`}
          fill="none"
          stroke={index % 2 ? deep : coral}
          strokeWidth="3.9"
        />
      ))}
      <path d="M0 142h240v38H0z" fill={apricot} />
      <path d="M0 142h240v5H0z" fill={coral} stroke="none" />
      <path d="M138 106 224 100 230 160 144 166Z" fill={paper} />
      <path
        d="M150 120l26-2M206 116l10-.700M152 134l12-.800M190 131l26-1.800M154 148l40-2.8"
        fill="none"
        strokeWidth="3.4"
      />
      <path d="M182 110l17-1.2 1 12-17 1.200zM169 126l15-1 1 11-15 1z" fill={lime} />
      <Arm d="M112 126Q128 158 150 150" color={lime} />
      <path d="M150 154 176 128" stroke={coral} strokeWidth="6" />
    </>
  ),
  // A check-up: the doctor goes through the results.
  health: (
    <>
      <path d="M0 0h240v180H0z" fill={ice} stroke="none" />
      <path d="M0 120h240v60H0z" fill={blue} />
      <path d="M16 18h86v56H16z" fill={ink} />
      <path d="M22 24h74v44H22z" fill={deep} />
      <path d="M24 48h16l6-13 10 24 8-17 5 6h25" stroke={lime} strokeWidth="3.5" fill="none" />
      <path d="M52 74h14v8H52z" fill={ink} />
      <path d="M184 16h42v50h-42z" fill={paper} />
      <path d="M200 26h10v10h10v10h-10v10h-10V46h-10V36h10z" fill={coral} />
      <Person x={142} y={62} size={1.18} cut="parted" locks={ink} top={paper} glasses>
        <path d="M-9 20 0 36 9 20 6 17Q0 25-6 17Z" fill={blue} />
        <path d="M-11 21C-13 38-6 44-6 48M11 21C12 32 12 36 12 42" stroke={ink} strokeWidth="2.8" fill="none" />
        <circle cx="-6" cy="50" r="4.5" fill={coral} />
        <circle cx="12" cy="45" r="3.5" fill="none" stroke={ink} strokeWidth="2.5" />
      </Person>
      <Person x={54} y={92} size={1.02} skin="tan" locks="#a89a93" cut="short" top={coral}>
        <path d="M-8 20Q0 30 8 20" stroke={apricot} strokeWidth="4" fill="none" />
      </Person>
      <path d="M0 154h240v26H0z" fill={paper} />
      <path d="M0 154h240v5H0z" fill={mint} />
      <Arm d="M120 112Q106 124 112 134" color="#eadfd8" />
      <Arm d="M166 112Q180 128 158 138" color="#eadfd8" />
      <path d="M110 116h42a4 4 0 0 1 4 4v34h-50v-34a4 4 0 0 1 4-4z" fill={apricot} />
      <path d="M112 122h38v32h-38z" fill={paper} />
      <path d="M122 111h18v9h-18z" fill={ink} />
      <path d="M118 130l3 3 5-6M118 142l3 3 5-6M131 131h13M131 143h13" stroke={jade} strokeWidth="2.8" fill="none" />
      <path d="M196 124h22v32h-22z" fill={apricot} />
      <path d="M194 116h26v10h-26z" fill={ink} />
      <path d="M200 134h14v12h-14z" fill={paper} />
      <path d="M176 166h20a5 5 0 0 1 0 10h-20a5 5 0 0 1 0-10z" fill={coral} />
      <path d="M186 166h10a5 5 0 0 1 0 10h-10z" fill={lime} />
    </>
  ),
};

const drawn = Object.fromEntries(
  Object.entries(scenes).map(([id, scene]) => [
    id,
    <g key={id} fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      {outlined(scene)}
    </g>,
  ]),
);
export const topicScene = (id: string) => drawn[id];
