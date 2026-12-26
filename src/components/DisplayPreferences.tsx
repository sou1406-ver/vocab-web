"use client";
import { useEffect, useState } from "react";
import { defaultDisplay, getDisplayPrefs, saveDisplayPrefs, type DisplayPrefs } from "../lib/display-prefs";
import { useApp } from "../state/provider";
import type { Snapshot } from "../domain/types";

export function DisplayPreferences() {
  const { data, busy, change } = useApp();
  const [prefs, setPrefs] = useState<DisplayPrefs>(defaultDisplay);
  useEffect(() => setPrefs(getDisplayPrefs()), []);
  const update = (next: DisplayPrefs) => {
    setPrefs(next);
    saveDisplayPrefs(next);
  };
  return (
    <section className="settings-form" aria-label="Hiển thị">
      <h2>Hiển thị</h2>
      <label htmlFor="theme-select">Giao diện</label>
      <select
        id="theme-select"
        value={data.settings.theme}
        disabled={busy}
        onChange={(event) => {
          const theme = event.target.value as Snapshot["settings"]["theme"];
          void change((snapshot) => ({ ...snapshot, settings: { ...snapshot.settings, theme } }));
        }}
      >
        <option value="system">Theo thiết bị</option>
        <option value="light">Sáng</option>
        <option value="dark">Tối</option>
      </select>
      <label htmlFor="text-size">Cỡ chữ</label>
      <select
        id="text-size"
        value={prefs.text}
        onChange={(event) => update({ ...prefs, text: event.target.value as DisplayPrefs["text"] })}
      >
        <option value="normal">Vừa</option>
        <option value="large">Lớn · 110%</option>
        <option value="larger">Rất lớn · 125%</option>
      </select>
      <label className="setting-switch">
        <input
          type="checkbox"
          checked={prefs.calm}
          onChange={(event) => update({ ...prefs, calm: event.target.checked })}
        />
        <span>
          <strong>Giảm chuyển động</strong>
          <small>Tắt hiệu ứng trượt và nảy.</small>
        </span>
      </label>
      <p className="field-hint">Đổi là lưu ngay. Cỡ chữ, chuyển động và phát âm chỉ áp dụng trên máy này.</p>
    </section>
  );
}
