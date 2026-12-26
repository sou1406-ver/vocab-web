import type { ReactNode } from "react";
import { topicScene } from "./TopicScene";

/* Small state drawings on a 200 x 200 field; the ten TOEIC topics have full pictures in TopicScene. Colours come from the .art-* classes in scene-art.css,
   so every scene follows the palette and both themes. */
const scenes = {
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
  const place = topicScene(scene);
  const drawing = place ?? scenes[scene as Scene];
  if (!drawing) return null;
  return (
    <svg
      className={`scene-art ${place ? "scene-place " : ""}${className}`.trim()}
      viewBox={place ? "0 0 240 180" : "0 0 200 200"}
      preserveAspectRatio={place ? "xMidYMid slice" : undefined}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {drawing}
    </svg>
  );
}
