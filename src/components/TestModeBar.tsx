"use client";
import Link from "next/link";
import { passDays } from "../data/test-states";
import { useApp, useTestMode } from "../state/provider";
import "./test-mode-bar.css";

/** Always on screen while the site runs on made-up data. */
export function TestModeBar() {
  const { data, ready } = useApp();
  const { open, exit } = useTestMode();
  return (
    <aside className="test-mode-bar" aria-label="Chế độ thử">
      <strong>Đang thử</strong>
      <button type="button" disabled={!ready} onClick={() => open(passDays(data))}>
        Qua ngày mới
      </button>
      <Link href="/admin#test">Bảng thử</Link>
      <button type="button" onClick={exit}>
        Thoát
      </button>
    </aside>
  );
}
