"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { DAILY_SIZE, type DailyKind } from "../../domain/daily";
import { ProgressBar } from "../../shared/ui";
import "./daily.css";

const names: Record<DailyKind, string> = { "part-5": "Part 5 hôm nay", dictation: "Nghe chép hôm nay" };
const other: Record<DailyKind, { href: string; label: string }> = {
  "part-5": { href: "/daily/dictation", label: "Làm nghe chép" },
  dictation: { href: "/daily/part-5", label: "Làm Part 5" },
};

export function DailyFrame({
  kind,
  step,
  error,
  children,
}: {
  kind: DailyKind;
  step: number;
  error: string;
  children: ReactNode;
}) {
  return (
    <div className="page daily-page">
      <header className="daily-heading">
        <Link className="text-link" href="/daily">
          Thử thách hôm nay
        </Link>
        <h1 tabIndex={-1}>{names[kind]}</h1>
        {step < DAILY_SIZE && (
          <>
            <p className="muted">
              Câu {step + 1}/{DAILY_SIZE}
            </p>
            <ProgressBar value={(100 * step) / DAILY_SIZE} label={`Đã làm ${step}/${DAILY_SIZE} câu`} />
          </>
        )}
      </header>
      {children}
      {error && (
        <p role="alert" className="inline-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function DailyResult({ kind, correct, children }: { kind: DailyKind; correct: number; children?: ReactNode }) {
  return (
    <section className="panel daily-card" aria-labelledby="daily-result">
      <h2 id="daily-result">
        Đúng {correct}/{DAILY_SIZE} câu
      </h2>
      <p className="muted">Đã tính vào chuỗi ngày. Lịch ôn của bạn không đổi. Mai có bộ câu mới.</p>
      {children}
      <div className="daily-actions">
        <Link className="button primary" href={other[kind].href}>
          {other[kind].label}
        </Link>
        <Link className="button secondary" href="/">
          Về Hôm nay
        </Link>
      </div>
    </section>
  );
}
