import type { ReactNode } from "react";

/* Flat scenes on a 200 x 200 field. Colours come from the .art-* classes in scene-art.css,
   so every scene follows the palette and both themes. */
const scenes = {
  business: (
    <>
      <path className="art-blue" d="M78 22h74l22 22v104H78z" />
      <path className="art-white" d="M152 22v22h22z" />
      <path className="art-line" d="M94 62h60M94 80h60" />
      <path className="art-line-thick" d="M58 96V80a10 10 0 0 1 10-10h34a10 10 0 0 1 10 10v16" />
      <rect className="art-coral" x="22" y="94" width="126" height="84" rx="14" />
      <path className="art-ink" d="M22 124h126v12H22z" />
      <rect className="art-lime" x="74" y="118" width="22" height="26" rx="6" />
    </>
  ),
  office: (
    <>
      <circle className="art-lime" cx="132" cy="92" r="44" />
      <path className="art-line-thick" d="M58 164V112l34-38" />
      <path className="art-coral" d="M78 50l42-22 30 56-52 6z" />
      <circle className="art-ink" cx="58" cy="112" r="9" />
      <rect className="art-ink" x="26" y="158" width="64" height="16" rx="8" />
      <rect className="art-blue" x="106" y="144" width="72" height="14" rx="4" />
      <rect className="art-jade" x="98" y="160" width="84" height="14" rx="4" />
    </>
  ),
  personnel: (
    <>
      <path className="art-blue" d="M88 178v-24a38 38 0 0 1 38-38h16a38 38 0 0 1 38 38v24z" />
      <circle className="art-apricot" cx="134" cy="78" r="28" />
      <path className="art-ink" d="M104 78a30 30 0 0 1 60 0c-14 0-22-6-26-14-6 10-18 14-34 14z" />
      <path className="art-coral" d="M18 178v-20a38 38 0 0 1 38-38h16a38 38 0 0 1 38 38v20z" />
      <circle className="art-white" cx="64" cy="86" r="28" />
      <path className="art-ink" d="M36 90c-4-24 10-38 28-38s32 14 28 38c-6-4-10-10-12-18-10 10-26 16-44 18z" />
      <rect className="art-lime" x="52" y="140" width="26" height="30" rx="5" />
      <path className="art-line" d="M58 122l7 18 7-18" />
    </>
  ),
  purchasing: (
    <>
      <rect className="art-blue" x="52" y="26" width="58" height="58" rx="8" />
      <circle className="art-lime" cx="132" cy="58" r="28" />
      <path className="art-line-thick" d="M16 48h20l22 88h96" />
      <path className="art-coral" d="M42 78h140l-18 58H58z" />
      <path className="art-line-light" d="M84 88l6 38M112 88v38M142 88l-6 38" />
      <circle className="art-ink" cx="74" cy="162" r="14" />
      <circle className="art-ink" cx="144" cy="162" r="14" />
    </>
  ),
  finance: (
    <>
      <rect className="art-blue" x="26" y="112" width="34" height="64" rx="7" />
      <rect className="art-jade" x="70" y="84" width="34" height="92" rx="7" />
      <rect className="art-coral" x="114" y="48" width="34" height="128" rx="7" />
      <path className="art-line-thick" d="M24 78l40-26 30 10 42-38" />
      <circle className="art-lime" cx="146" cy="146" r="34" />
      <path className="art-line" d="M156 134c-4-6-20-6-20 3 0 12 21 5 21 17 0 9-17 9-21 2M146 124v44" />
    </>
  ),
  management: (
    <>
      <rect className="art-coral" x="34" y="30" width="112" height="146" rx="14" />
      <rect className="art-white" x="48" y="50" width="84" height="112" rx="6" />
      <rect className="art-ink" x="66" y="18" width="48" height="28" rx="9" />
      <path className="art-line" d="M60 80l7 7 12-14M60 110l7 7 12-14M92 80h28M92 110h28M92 140h28" />
      <circle className="art-lime" cx="146" cy="142" r="36" />
      <path className="art-line-thick" d="M146 120v23l15 11" />
    </>
  ),
  restaurants: (
    <>
      <circle className="art-lime" cx="138" cy="66" r="38" />
      <path className="art-line" d="M74 48c-8-10 8-14 0-26M96 44c-8-10 8-14 0-26" />
      <path className="art-coral" d="M28 138a72 72 0 0 1 144 0z" />
      <circle className="art-ink" cx="100" cy="60" r="10" />
      <path className="art-line-light" d="M50 126a52 52 0 0 1 32-36" />
      <rect className="art-ink" x="14" y="138" width="172" height="14" rx="7" />
      <path className="art-blue" d="M42 152h116l-12 20H54z" />
    </>
  ),
  travel: (
    <>
      <circle className="art-lime" cx="142" cy="58" r="34" />
      <path className="art-line-thick" d="M54 72V38h36v34" />
      <rect className="art-coral" x="28" y="70" width="88" height="104" rx="14" />
      <path className="art-line-light" d="M54 84v76M90 84v76" />
      <circle className="art-ink" cx="46" cy="178" r="8" />
      <circle className="art-ink" cx="98" cy="178" r="8" />
      <path
        className="art-blue"
        d="M186 98l-14 10-24-6-10 8 20 10-12 14-14-2-6 6 20 10 8 20 6-6-2-14 14-12 10 20 8-10-6-24 10-14z"
      />
    </>
  ),
  entertainment: (
    <>
      <path className="art-blue" d="M108 30l74 20-34 124-46-12z" />
      <path className="art-coral" d="M22 48h104v128H22z" />
      <path className="art-ink" d="M22 48h104v22H22z" />
      <path className="art-line-light" d="M36 50l12 18M62 50l12 18M88 50l12 18" />
      <circle className="art-lime" cx="74" cy="122" r="32" />
      <path className="art-ink" d="M65 105l28 17-28 17z" />
      <circle className="art-apricot" cx="152" cy="74" r="12" />
    </>
  ),
  health: (
    <>
      <path
        className="art-coral"
        d="M100 172C44 134 18 104 18 72c0-46 60-56 82-16 22-40 82-30 82 16 0 32-26 62-82 100z"
      />
      <path className="art-line-light-thick" d="M30 98h36l14-28 22 56 14-28h52" />
      <g transform="rotate(-35 150 154)">
        <rect className="art-lime" x="112" y="136" width="76" height="36" rx="18" />
        <path className="art-ink" d="M150 136h20a18 18 0 0 1 0 36h-20z" />
      </g>
    </>
  ),
  empty: (
    <>
      <path className="art-blue" d="M100 60C76 44 46 42 20 48v106c26-6 56-4 80 12z" />
      <path className="art-coral" d="M100 60c24-16 54-18 80-12v106c-26-6-56-4-80 12z" />
      <path className="art-line" d="M36 74c16-2 32 0 46 6M36 98c16-2 32 0 46 6" />
      <path className="art-line-light" d="M118 80c14-6 30-8 46-6M118 104c14-6 30-8 46-6" />
      <path className="art-lime" d="M100 14l6 16 16 6-16 6-6 16-6-16-16-6 16-6z" />
    </>
  ),
  "review-done": (
    <>
      <circle className="art-lime" cx="100" cy="96" r="72" />
      <path className="art-line-check" d="M66 98l24 24 46-50" />
      <path className="art-coral" d="M58 150h84v32l-42-14-42 14z" />
    </>
  ),
  done: (
    <>
      <path className="art-line-thick" d="M58 52H28c0 34 14 50 38 52M142 52h30c0 34-14 50-38 52" />
      <path className="art-lime" d="M52 30h96v40c0 40-20 62-48 62S52 110 52 70z" />
      <path className="art-ink" d="M90 130h20v24H90z" />
      <rect className="art-coral" x="58" y="152" width="84" height="26" rx="8" />
      <path className="art-coral" d="M100 48l8 17 18 2-13 13 3 18-16-9-16 9 3-18-13-13 18-2z" />
    </>
  ),
  offline: (
    <>
      <path className="art-blue" d="M54 142a38 38 0 0 1 2-76 52 52 0 0 1 98 12 33 33 0 0 1-4 64z" />
      <path className="art-line-thick" d="M100 160v18M70 160v10M130 160v10" />
      <path className="art-line-check" d="M80 86l40 40M120 86l-40 40" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type Scene = keyof typeof scenes;

export function SceneArt({ scene, className = "", title }: { scene: string; className?: string; title?: string }) {
  const drawing = scenes[scene as Scene];
  if (!drawing) return null;
  return (
    <svg
      className={`scene-art ${className}`.trim()}
      viewBox="0 0 200 200"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {drawing}
    </svg>
  );
}
