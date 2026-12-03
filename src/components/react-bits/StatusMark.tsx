import type { CSSProperties, ReactNode } from "react";
import { CircleCheck, CircleX, Clock, LoaderCircle, CircleMinus } from "lucide-react";

export type StatusMarkStatus = "pending" | "running" | "done" | "failed" | "cancelled";
const TEXT: Record<StatusMarkStatus, string> = {
  pending: "Đang chờ",
  running: "Đang xử lý",
  done: "Đã hoàn tất",
  failed: "Có lỗi",
  cancelled: "Đã hủy",
};

export default function StatusMark({
  status = "pending",
  progress,
  label,
  size = 20,
  decorative = false,
  className = "",
}: {
  status?: StatusMarkStatus;
  progress?: number;
  label?: ReactNode;
  size?: number;
  decorative?: boolean;
  className?: string;
}) {
  const determinate = status === "running" && typeof progress === "number" && Number.isFinite(progress);
  const indeterminate = status === "running" && !determinate;
  const arc = determinate ? Math.min(1, Math.max(0, progress!)) : 1;
  const Glyph = { pending: Clock, running: LoaderCircle, done: CircleCheck, failed: CircleX, cancelled: CircleMinus }[
    status
  ];
  const hasLabel = label !== undefined && label !== null;
  const spoken = TEXT[status] + (determinate ? `, ${Math.round(arc * 100)}%` : "");
  return (
    <span
      className={`status-mark ${className}`.trim()}
      data-status={status}
      data-indeterminate={indeterminate || undefined}
      aria-hidden={decorative || undefined}
      style={{ "--sm-size": `${size}px` } as CSSProperties}
    >
      <Glyph
        className={`status-mark__glyph${status === "running" ? " status-mark__rotation" : ""}${status === "done" ? " status-mark__check" : ""}`}
        size={size}
        strokeWidth={1.5}
        role={hasLabel || decorative ? undefined : "img"}
        aria-label={hasLabel || decorative ? undefined : spoken}
        aria-hidden={hasLabel || decorative || undefined}
        focusable="false"
      />
      {hasLabel && <span className="status-mark__label">{label}</span>}
    </span>
  );
}
