import type { SVGProps } from "react";

// One set for the whole site: a 24px grid, a 2px line and a flat tint behind it.
// t: tinted shapes, p: lines, d: solid dots [x, y, radius].
type Glyph = { t?: string[]; p?: string[]; d?: [number, number, number][] };

const disc = "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18z";
export const glyphs = {
  home: { t: ["M9.5 20.5V15a2.5 2.5 0 0 1 5 0v5.5z"], p: ["M3 11 12 3.5 21 11", "M5.5 9.5v11h13v-11"] },
  lessons: {
    t: ["M12 6.5c2-1.6 4.6-2.2 9-2.2v14.4c-4.4 0-7 .6-9 2.2z"],
    p: ["M12 6.5C10 4.9 7.4 4.3 3 4.3v14.4c4.4 0 7 .6 9 2.2 2-1.6 4.6-2.2 9-2.2V4.3c-4.4 0-7 .6-9 2.2zM12 6.5v14.4"],
  },
  practice: {
    t: ["M7 6.5h2.8v11H7zM14.2 6.5H17v11h-2.8z"],
    p: ["M7 6.5h2.8v11H7zM14.2 6.5H17v11h-2.8zM9.8 12h4.4", "M4 9v6M20 9v6M2.5 12H4M20 12h1.5"],
  },
  shelf: {
    t: ["M3.5 4h5v16h-5z"],
    p: ["M3.5 4h5v16h-5zM8.5 7.5h4.5V20H8.5M13.2 8.2l4.3-1.3 3.6 12-4.3 1.3z", "M3.5 8h5"],
  },
  search: {
    t: ["M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 1 0 0-13z"],
    p: ["M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 1 0 0-13zM15.5 15.5 20.5 20.5"],
  },
  knowledge: {
    t: ["M8.5 16.5C6.7 15.3 5.5 13 5.5 10a6.5 6.5 0 0 1 13 0c0 3-1.2 5.3-3 6.5z"],
    p: ["M9 17c0-1.5-3.5-3-3.5-7a6.5 6.5 0 0 1 13 0c0 4-3.5 5.5-3.5 7zM9.5 21h5", "M12 17v-5.5M10 10l2 1.5 2-1.5"],
  },
  progress: {
    t: ["M10 10h4v10.5h-4z"],
    p: ["M3.5 14h4v6.5h-4zM10 10h4v10.5h-4zM16.5 5h4v15.5h-4z"],
  },
  peak: {
    t: ["M7.3 11.5 11 6l3.7 5.5-2 1.5-1.7-1.5L9.3 13z"],
    p: ["M2.5 20.5 11 6l8.5 14.5zM11 6V2.5l4.5 1.7L11 6"],
  },
  settings: {
    t: ["M15.5 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5zM8.5 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5z"],
    p: [
      "M3.5 7H13M18 7h2.5M3.5 17H6M11 17h9.5",
      "M15.5 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5zM8.5 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5z",
    ],
  },
  review: {
    t: ["M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10z"],
    p: ["M20 12a8 8 0 0 1-13.9 5.4M4 12a8 8 0 0 1 13.9-5.4", "M18.5 2.8v4h-4M5.5 21.2v-4h4"],
  },
  streak: {
    t: ["M12 21c-2.5 0-4-1.7-4-3.8 0-2.2 1.7-3.2 2.7-5.2 2.8 1.3 5.3 3 5.3 5.4 0 2.2-1.6 3.6-4 3.6z"],
    p: [
      "M12 21c4.1 0 7.2-2.9 7.2-6.9 0-3.3-1.9-5.6-3.9-7.6-.3 1.8-1.2 3-2.5 3.5C13.1 7.2 12 4.5 9.3 2.7c.2 3.7-4.5 5.8-4.5 11.4C4.8 18.1 7.9 21 12 21z",
    ],
  },
  audio: {
    t: ["M3.5 9.5H7l5-4.5v14l-5-4.5H3.5z"],
    p: ["M3.5 9.5H7l5-4.5v14l-5-4.5H3.5zM15.5 9a4.3 4.3 0 0 1 0 6M18.3 6.2a8.2 8.2 0 0 1 0 11.6"],
  },
  headphones: {
    t: ["M3.5 14h4v6.5h-1a3 3 0 0 1-3-3zM16.5 14h4v3.5a3 3 0 0 1-3 3h-1z"],
    p: ["M3.5 17.5V12a8.5 8.5 0 0 1 17 0v5.5M3.5 14h4v6.5h-1a3 3 0 0 1-3-3zM16.5 14h4v3.5a3 3 0 0 1-3 3h-1z"],
  },
  match: {
    t: ["M3 4h7v7H3z", "M14 13h7v7h-7z"],
    p: ["M3 4h7v7H3zM14 13h7v7h-7z", "M14 7.5h3.5V10M10 16.5H6.5V14"],
  },
  mistakes: {
    t: ["M5 3.5h14v17H5z"],
    p: ["M5 3.5h14v17H5z", "M8.3 7.8l2.4 2.4M10.7 7.8l-2.4 2.4M13.5 9h2.5M8 15.2l1.3 1.3 2-2.3M13.5 15.2h2.5"],
  },
  write: {
    t: ["M4.5 15.5 15.5 4.5l4 4-11 11-5 1z"],
    p: ["M4.5 15.5 15.5 4.5l4 4-11 11-5 1zM12.8 7.2l4 4", "M14 20.5h6.5"],
  },
  keyboard: {
    t: ["M2.5 6h19v12h-19z"],
    p: ["M2.5 6h19v12h-19zM8 14.5h8"],
    d: [
      [6.5, 10, 1.1],
      [10.2, 10, 1.1],
      [13.8, 10, 1.1],
      [17.5, 10, 1.1],
    ],
  },
  swap: { t: ["M4 4.5h16v6H4z"], p: ["M4 7.5h15M15 3.5l4 4-4 4M20 16.5H5M9 12.5l-4 4 4 4"] },
  blank: { t: ["M8 8.5h8v7H8z"], p: ["M2.5 15.5H5M8 8.5h8v7H8zM19 15.5h2.5M8 19.5h8"] },
  shapes: {
    t: ["M3.5 13.5h7v7h-7z"],
    p: ["M3.5 13.5h7v7h-7zM12 3l4.5 7.5h-9zM17 13.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7z"],
  },
  puzzle: {
    t: ["M3.5 8h7.5v11.5H3.5z"],
    p: ["M3.5 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4h-12zM11.5 8"],
  },
  order: { t: ["M3 4h9v4.5H3zM3 15.5h7V20H3z"], p: ["M3 4h9v4.5H3zM12 9.800h9v4.5h-9zM3 15.5h7V20H3z"] },
  bookmark: { t: ["M6 3.5h12v17l-6-4.2-6 4.2z"], p: ["M6 3.5h12v17l-6-4.2-6 4.2z"] },
  crown: { t: ["M3 7.5l4.7 4L12 4.5l4.3 7 4.7-4-2 9H5z"], p: ["M3 7.5l4.7 4L12 4.5l4.3 7 4.7-4-2 9H5zM5.5 20h13"] },
  clock: { t: [disc], p: [disc, "M12 7.5V12l3.2 2"] },
  sun: {
    t: ["M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9z"],
    p: [
      "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9z",
      "M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
    ],
  },
  moon: {
    t: ["M20 14.5A8.3 8.3 0 1 1 9.5 4a6.7 6.7 0 0 0 10.5 10.5z"],
    p: ["M20 14.5A8.3 8.3 0 1 1 9.5 4a6.7 6.7 0 0 0 10.5 10.5z"],
  },
  target: {
    t: ["M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10z"],
    p: [disc, "M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10z"],
    d: [[12, 12, 1.5]],
  },
  help: { t: [disc], p: [disc, "M9.3 9.3a2.7 2.7 0 0 1 5.4 0c0 1.9-2.7 2-2.7 3.9"], d: [[12, 16.7, 1.2]] },
  "circle-check": { t: [disc], p: [disc, "M8 12.3l2.7 2.7L16 9.5"] },
  bulb: {
    t: ["M9 17c0-1.5-3.5-3-3.5-7a6.5 6.5 0 0 1 13 0c0 4-3.5 5.5-3.5 7z"],
    p: ["M9 17c0-1.5-3.5-3-3.5-7a6.5 6.5 0 0 1 13 0c0 4-3.5 5.5-3.5 7zM9.5 21h5"],
  },
  cloud: {
    t: ["M7 19a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5 4.8 4.8 0 0 1 17 19z"],
    p: ["M7 19a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5 4.8 4.8 0 0 1 17 19z"],
  },
  laptop: { t: ["M5 5h14v10.5H5z"], p: ["M5 5h14v10.5H5zM2.5 19.5h19"] },
  shield: {
    t: ["M12 3l7.5 2.7v5.6c0 4.4-3 7.9-7.5 9.7-4.5-1.8-7.5-5.3-7.5-9.7V5.7z"],
    p: ["M12 3l7.5 2.7v5.6c0 4.4-3 7.9-7.5 9.7-4.5-1.8-7.5-5.3-7.5-9.7V5.7zM8.7 12l2.3 2.3 4.3-4.5"],
  },
  drop: {
    t: ["M12 3c3.7 4.2 6 7.4 6 10.8a6 6 0 0 1-12 0C6 10.4 8.3 7.2 12 3z"],
    p: ["M12 3c3.7 4.2 6 7.4 6 10.8a6 6 0 0 1-12 0C6 10.4 8.3 7.2 12 3z"],
  },
  leaf: {
    t: ["M5 19C5 10.5 10.5 5 19.5 4.5 19 13.5 13.5 19 5 19z"],
    p: ["M5 19C5 10.5 10.5 5 19.5 4.5 19 13.5 13.5 19 5 19zM4 20.5 13 11"],
  },
  play: { t: ["M7 4.5v15l12-7.5z"], p: ["M7 4.5v15l12-7.5z"] },
  pause: { t: ["M6 5h4v14H6zM14 5h4v14h-4z"], p: ["M6 5h4v14H6zM14 5h4v14h-4z"] },
  replay: { p: ["M4.5 12a7.5 7.5 0 1 0 2.7-5.8L4.5 8.5", "M4.5 4v4.5H9"] },
  "log-in": { t: ["M13 4h6.5v16H13z"], p: ["M12 4h7.5v16H12M3.5 12H14M10.5 8.5 14 12l-3.5 3.5"] },
  "log-out": { t: ["M4.5 4H11v16H4.5z"], p: ["M12 4H4.5v16H12M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5"] },
  download: { p: ["M12 3.5V15M7 10.5l5 5 5-5M4 16.5v4h16v-4"] },
  upload: { p: ["M12 16V4M7 8.5l5-5 5 5M4 16.5v4h16v-4"] },
  "arrow-right": { p: ["M4.5 12h15M13.5 6l6 6-6 6"] },
  "arrow-up-right": { p: ["M6.5 17.5 17.5 6.5M9 6.5h8.5V15"] },
  "chevron-right": { p: ["M9.5 5.5 16 12l-6.5 6.5"] },
  "chevron-down": { p: ["M5.5 9.5 12 16l6.5-6.5"] },
  check: { p: ["M4.5 12.5l5 5L19.5 7"] },
  plus: { p: ["M12 4.5v15M4.5 12h15"] },
  close: { p: ["M6 6l12 12M18 6 6 18"] },
  more: {
    d: [
      [5, 12, 1.8],
      [12, 12, 1.8],
      [19, 12, 1.8],
    ],
  },
} satisfies Record<string, Glyph>;

type GlyphName = keyof typeof glyphs;
type IconProps = Omit<SVGProps<SVGSVGElement>, "name"> & { size?: number };

export function GlyphIcon({ name, size = 20, ...props }: IconProps & { name: GlyphName }) {
  const { t = [], p = [], d = [] }: Glyph = glyphs[name];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={size <= 16 ? 2.2 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {t.map((path) => (
        <path key={`t${path}`} className="icon-tint" d={path} fill="currentColor" fillOpacity={0.26} stroke="none" />
      ))}
      {p.map((path) => (
        <path key={path} d={path} />
      ))}
      {d.map(([cx, cy, r]) => (
        <circle key={`${cx}:${cy}`} cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />
      ))}
    </svg>
  );
}

const icon = (name: GlyphName) => {
  const Component = (props: IconProps) => <GlyphIcon name={name} {...props} />;
  Component.displayName = `Icon(${name})`;
  return Component;
};
export const Search = icon("search");
export const X = icon("close");
export const Pause = icon("pause");
export const Play = icon("play");
export const RotateCcw = icon("replay");
export const LogOut = icon("log-out");
export const Settings = icon("settings");
export const LogIn = icon("log-in");
export const ShieldCheck = icon("shield");
export const Ellipsis = icon("more");
export const Crown = icon("crown");
export const Cloud = icon("cloud");
export const Laptop = icon("laptop");
export const ChevronDown = icon("chevron-down");
export const Check = icon("check");
export const Volume2 = icon("audio");
export const Bookmark = icon("bookmark");
export const SlidersHorizontal = icon("settings");
export const ArrowUpRight = icon("arrow-up-right");
export const Droplet = icon("drop");
export const Leaf = icon("leaf");
export const Plus = icon("plus");
export const ArrowRight = icon("arrow-right");
export const CircleCheck = icon("circle-check");
export const Flame = icon("streak");
export const Headphones = icon("headphones");
export const ListChecks = icon("mistakes");
export const Pencil = icon("write");
export const Shuffle = icon("match");
