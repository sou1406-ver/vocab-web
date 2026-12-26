import { cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import { ink } from "./art-tones";

type Mark = { stroke?: string; strokeWidth?: string | number; strokeDasharray?: string; children?: ReactNode };

/* Cartoon contours. Filled shapes inherit the ink outline from their svg; a thick coloured line (an arm, a pole,
   a handle) has no outline of its own, so the same line goes under it once more in ink, slightly wider. */
export function outlined(node: ReactNode, line = 2.4): ReactNode {
  if (Array.isArray(node)) return node.map((item, index) => <Fragment key={index}>{outlined(item, line)}</Fragment>);
  if (!isValidElement(node) || (typeof node.type !== "string" && node.type !== Fragment)) return node;
  const element = node as ReactElement<Mark>;
  const { stroke, strokeWidth, strokeDasharray, children } = element.props;
  if (children) return cloneElement(element, {}, outlined(children, line));
  if (!stroke || stroke === ink || stroke === "none" || strokeDasharray || Number(strokeWidth) < 4) return node;
  return (
    <>
      {cloneElement(element, { stroke: ink, strokeWidth: Number(strokeWidth) + line * 2 })}
      {node}
    </>
  );
}

/* A round cartoon face on 0,0, about 34 wide: big eyes with a glint, brows, cheeks and an open smile. */
export function Face({
  skin,
  look = 0,
  glasses,
}: {
  skin: readonly [string, string];
  look?: number;
  glasses?: boolean;
}) {
  return (
    <g strokeWidth="1.8">
      <circle cx="-17" cy="1" r="4" fill={skin[0]} />
      <circle cx="17" cy="1" r="4" fill={skin[0]} />
      <path d="M-17-5C-17-23 17-23 17-5V2C17 14 9 19 0 19S-17 14-17 2Z" fill={skin[0]} />
      <g stroke="none">
        <circle cx="-11" cy="9" r="3.4" fill="#ff5c34" opacity=".35" />
        <circle cx="11" cy="9" r="3.4" fill="#ff5c34" opacity=".35" />
        <path d="M-10.5-1a4 5.2 0 0 1 8 0 4 5.2 0 0 1-8 0ZM2.5-1a4 5.2 0 0 1 8 0 4 5.2 0 0 1-8 0Z" fill="#fff" />
      </g>
      <path
        d="M-10.5-1a4 5.2 0 0 1 8 0 4 5.2 0 0 1-8 0ZM2.5-1a4 5.2 0 0 1 8 0 4 5.2 0 0 1-8 0Z"
        fill="none"
        strokeWidth="1.2"
      />
      <g stroke="none" transform={`translate(${look * 1.6} 0)`}>
        <ellipse cx="-6.2" cy="0" rx="2.5" ry="3.5" fill={ink} />
        <ellipse cx="6.2" cy="0" rx="2.5" ry="3.5" fill={ink} />
        <circle cx="-5.3" cy="-1.6" r="1.1" fill="#fff" />
        <circle cx="7.1" cy="-1.6" r="1.1" fill="#fff" />
      </g>
      <path d="M-1 5Q0 6.5 1.5 5.3" fill="none" strokeWidth="1.4" />
      <path d="M-5.5 9Q0 11 5.5 9 5 15.5 0 15.500T-5.5 9Z" fill="#6b3346" strokeWidth="1.4" />
      <path d="M-3 14Q0 11.5 3 14 1.5 15.5 0 15.500T-3 14Z" fill="#ff8f73" stroke="none" />
      {glasses && (
        <path
          d="M-13-1a6.5 6.5 0 1 0 13 0 6.5 6.5 0 1 0-13 0M0-1a6.5 6.5 0 1 0 13 0 6.5 6.5 0 1 0-13 0"
          fill="none"
          strokeWidth="2"
        />
      )}
    </g>
  );
}
