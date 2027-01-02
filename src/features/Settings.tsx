"use client";
import { anyOpenSession } from "../domain/open-session";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useApp } from "../state/provider";
import { activeBook, defaultBook } from "../data/catalog";
import { exportScopes, toAnki, toCsv, wordsToExport, type ExportScope } from "../data/word-export";
import { applyImport, previewImport, type ImportPreview } from "../data/imports";
import { Icon } from "../shared/ui";
import { dayKey } from "../domain/learning";
import { UserAvatar } from "../components/UserAvatar";
import { avatarSeeds, avatarSource } from "../lib/avatar";
import { SpeechPreferences } from "../components/SpeechPreferences";
import { DisplayPreferences } from "../components/DisplayPreferences";
import { AccountPanel } from "../components/AccountPanel";
import type { Snapshot } from "../domain/types";

const tabs = [
  { id: "profile", label: "Hồ sơ & nhịp học" },
  { id: "device", label: "Hiển thị & âm thanh" },
  { id: "backup", label: "Sao lưu" },
] as const;
const goals = [5, 10, 15, 20, 30, 50];

function saveFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const readBackupDay = (key: string) => {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};

export default function Settings() {
  const { data, busy, change, profileKey } = useApp();
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("profile");
  const [scope, setScope] = useState<ExportScope>("learned");
  const backupKey = `vocab:last-backup:${profileKey}`;
  const [backupDay, setBackupDay] = useState("");
  useEffect(() => setBackupDay(readBackupDay(backupKey)), [backupKey]);
  const [draft, setDraft] = useState<Partial<Snapshot["settings"]>>({});
  const name = draft.name ?? data.settings.name;
  const goal = draft.dailyNew ?? data.settings.dailyNew;
  const deepRoots = draft.deepRoots ?? data.settings.deepRoots ?? false;
  const skipGuess = draft.skipGuess ?? data.settings.skipGuess ?? false;
  const shortLearn = draft.shortLearn ?? data.settings.shortLearn ?? false;
  const [avatarSeed, setAvatarSeed] = useState<string>();
  const selectedAvatar = avatarSeed ?? data.settings.avatarSeed ?? (name.trim() || "Vocab guest");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [reading, setReading] = useState(false);
  const active = anyOpenSession(data);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setNotice("");
    if (
      await change((s) => ({
        ...s,
        settings: {
          ...s.settings,
          name: name.trim().slice(0, 60),
          dailyNew: goal,
          deepRoots,
          shortLearn,
          skipGuess,
          ...(avatarSeed === undefined ? {} : { avatarSeed }),
        },
      }))
    ) {
      setDraft({});
      setNotice("Đã lưu tuỳ chọn của bạn.");
    }
  };
  const today = dayKey();
  const download = () => {
    const backup = { app: "VocabLearn-v2", exportedAt: new Date().toISOString(), data };
    saveFile(`vocab-v2-${today}.json`, JSON.stringify(backup, null, 2), "application/json");
    setBackupDay(today);
    try {
      localStorage.setItem(backupKey, today);
    } catch {
      // The date is only a reminder.
    }
  };
  const exported = wordsToExport([...activeBook(data.settings).catalog.words, ...data.customWords], data, scope);
  const daysSince = backupDay && Math.round((Date.parse(today) - Date.parse(backupDay)) / 86_400_000);
  const chooseFile = async (file?: File) => {
    if (!file) return;
    setTab("backup");
    setPreview(null);
    setError("");
    setReading(true);
    setNotice("");
    try {
      if (file.size > 10_000_000) throw new Error("Vui lòng chọn file dưới 10 MB.");
      setPreview(await previewImport(await file.text(), defaultBook.catalog));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không đọc được file. Hãy chọn bản sao lưu JSON của Vocab.");
    } finally {
      setReading(false);
    }
  };
  const importData = async () => {
    if (!preview) return;
    if (await change((s) => applyImport(s, preview))) {
      setNotice("Đã nhập dữ liệu. Bạn có thể kiểm tra ở Thư viện và Tiến độ.");
      setPreview(null);
    }
  };
  return (
    <div className="page settings-page">
      <div className="page-heading">
        <h1 tabIndex={-1}>Cài đặt</h1>
        <div className="segmented" role="group" aria-label="Nhóm cài đặt">
          {tabs.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="settings-columns">
        <section className="panel settings-main" aria-label="Hồ sơ & nhịp học" hidden={tab !== "profile"}>
          <form className="settings-form settings-profile" onSubmit={(e) => void save(e)}>
            <div className="settings-field">
              <label htmlFor="profile-name">Mình gọi bạn là gì?</label>
              <input
                id="profile-name"
                autoComplete="given-name"
                maxLength={60}
                placeholder="Tên của bạn"
                value={name}
                onChange={(e) => setDraft((value) => ({ ...value, name: e.target.value }))}
              />
            </div>
            <div className="settings-field">
              <label htmlFor="daily-goal">Mục tiêu từ mới mỗi ngày</label>
              <select
                id="daily-goal"
                value={goal}
                onChange={(e) => setDraft((value) => ({ ...value, dailyNew: Number(e.target.value) }))}
              >
                {goals.includes(goal) ? null : <option value={goal}>{goal} từ</option>}
                {goals.map((n) => (
                  <option key={n} value={n}>
                    {n} từ, khoảng {Math.ceil(n * 1.2)} phút
                  </option>
                ))}
              </select>
            </div>
            <fieldset className="avatar-picker">
              <legend>Ảnh đại diện</legend>
              <div className="avatar-options">
                {avatarSeeds.map((seed, i) => (
                  <button
                    key={seed}
                    type="button"
                    className="avatar-option"
                    aria-label={`Chọn avatar ${i + 1}`}
                    aria-pressed={avatarSource(seed) === avatarSource(selectedAvatar)}
                    onClick={() => setAvatarSeed(seed)}
                  >
                    <UserAvatar seed={seed} />
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="setting-switch">
              <input
                type="checkbox"
                checked={!skipGuess}
                onChange={(event) => setDraft((value) => ({ ...value, skipGuess: !event.target.checked }))}
              />
              <span>
                <strong>Đoán nghĩa trước</strong>
                <small>Gặp từ mới thì đoán nghĩa trong câu, có gợi ý, rồi mới xem thẻ từ.</small>
              </span>
            </label>
            <label className="setting-switch">
              <input
                type="checkbox"
                checked={shortLearn}
                onChange={(event) => setDraft((value) => ({ ...value, shortLearn: event.target.checked }))}
              />
              <span>
                <strong>Lượt học ngắn</strong>
                <small>Bỏ câu nghe ôn từ đầu nhóm và các câu chia động từ, nghe câu ở cuối.</small>
              </span>
            </label>
            <label className="setting-switch">
              <input
                type="checkbox"
                aria-label="Học sâu: gốc từ"
                checked={deepRoots}
                onChange={(event) => setDraft((value) => ({ ...value, deepRoots: event.target.checked }))}
              />
              <span>
                <strong>Học sâu: gốc từ</strong>
                <small>Hiện nguồn gốc từ khi tra. Không tính vào tiến độ.</small>
              </span>
            </label>
            <div className="settings-save">
              <button className="button primary" disabled={busy} type="submit">
                Lưu tuỳ chọn <Icon name="check" size={17} />
              </button>
              <p className="field-hint">Ngày học tính theo giờ Việt Nam.</p>
            </div>
          </form>
        </section>
        <section
          className="panel settings-main settings-pair"
          aria-label="Hiển thị & âm thanh"
          hidden={tab !== "device"}
        >
          <DisplayPreferences />
          <SpeechPreferences />
        </section>
        <section className="panel settings-main" aria-label="Sao lưu" hidden={tab !== "backup"}>
          {preview && (
            <section className="import-preview" aria-label="Xem trước dữ liệu nhập">
              <h2>{preview.title}</h2>
              <div className="import-counts">
                <span>
                  <b>{preview.count}</b> từ có tiến độ
                </span>
                <span>
                  <b>{preview.customCount}</b> từ riêng
                </span>
                <span>
                  <b>{preview.warnings.length}</b> mục cần xem lại
                </span>
              </div>
              <p>
                {preview.kind === "backup"
                  ? "Khôi phục sẽ thay tiến độ hiện tại bằng bản sao này. Một bản dữ liệu trước khôi phục được giữ trong file xuất sau đó. Nên tải bản sao hiện tại trước khi tiếp tục."
                  : "Tiến độ đang có ở bản mới được ưu tiên khi trùng ID. Phần chưa ánh xạ và dữ liệu gốc được giữ trong bản sao xuất ra."}
              </p>
              {data.imports.includes(preview.id) && <p className="inline-error">Bản này đã được nhập trước đó.</p>}
              {preview.warnings.length > 0 && (
                <details>
                  <summary>Xem các mục cần kiểm tra</summary>
                  <ul>
                    {preview.warnings.map((warning, i) => (
                      <li key={i}>{warning}</li>
                    ))}
                  </ul>
                </details>
              )}
              {active && (
                <p className="inline-error">
                  Còn lượt đang học. <Link href="/study">Tiếp tục hoặc kết thúc lượt</Link> trước khi nhập.
                </p>
              )}
              <div className="import-actions">
                <button
                  className="button primary"
                  disabled={busy || Boolean(active) || data.imports.includes(preview.id)}
                  onClick={() => void importData()}
                >
                  {preview.kind === "backup" ? "Khôi phục bản sao này" : "Nhập dữ liệu này"}
                  <Icon name="upload" size={17} />
                </button>
                <button className="button secondary" onClick={() => setPreview(null)}>
                  Huỷ
                </button>
              </div>
            </section>
          )}
          <div className="settings-pair" hidden={Boolean(preview)}>
            <div className="backup-block">
              <h2>Bản sao đầy đủ</h2>
              <p className="muted">
                Gồm tiến độ, lịch ôn, lượt dang dở và từ riêng. Dùng để chuyển máy hoặc khôi phục.
              </p>
              <p className="backup-last" data-late={daysSince === "" || daysSince > 14 || undefined}>
                {daysSince === ""
                  ? "Bạn chưa sao lưu trên máy này."
                  : daysSince
                    ? `Lần sao lưu gần nhất: ${daysSince} ngày trước.`
                    : "Đã sao lưu hôm nay."}
              </p>
              <button className="button primary" onClick={download}>
                <Icon name="download" size={18} /> Tải bản sao lưu
              </button>
              <h2>Khôi phục</h2>
              <label className="file-upload" htmlFor="backup-file">
                <Icon name="upload" size={22} />
                <span>{reading ? "Đang đọc bản sao lưu…" : "Chọn bản sao lưu JSON"}</span>
                <small>Của web này hoặc web cũ, dưới 10 MB. Bạn xem trước rồi mới nhập.</small>
              </label>
              <input
                id="backup-file"
                className="file-input"
                type="file"
                accept=".json,application/json"
                disabled={reading || busy}
                onChange={(e) => {
                  void chooseFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {error && (
                <p role="alert" className="inline-error">
                  {error}
                </p>
              )}
            </div>
            <div className="backup-block settings-form">
              <h2>Mang từ ra ngoài</h2>
              <p className="muted">Để in, mở bằng Excel hoặc học tiếp trong Anki.</p>
              <label htmlFor="export-scope">Chọn từ</label>
              <select id="export-scope" value={scope} onChange={(event) => setScope(event.target.value as ExportScope)}>
                {exportScopes.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <p className="field-hint" role="status">
                {exported.length ? `${exported.length} từ, kèm nghĩa và ví dụ` : "Chưa có từ nào trong nhóm này."}
              </p>
              <div className="backup-exports">
                <button
                  type="button"
                  className="button secondary"
                  disabled={!exported.length}
                  onClick={() => saveFile(`vocab-tu-vung-${today}.csv`, toCsv(exported), "text/csv;charset=utf-8")}
                >
                  <Icon name="download" size={18} /> Bảng Excel (CSV)
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={!exported.length}
                  onClick={() => saveFile(`vocab-anki-${today}.txt`, toAnki(exported), "text/plain;charset=utf-8")}
                >
                  <Icon name="download" size={18} /> Thẻ Anki
                </button>
              </div>
              <p className="quiet-note">File có thể chứa thông tin cá nhân. Giữ ở nơi riêng của bạn.</p>
            </div>
          </div>
        </section>
        <AccountPanel />
      </div>
      {notice && (
        <p className="success-note" role="status">
          <Icon name="check" size={18} />
          {notice}
        </p>
      )}
    </div>
  );
}
