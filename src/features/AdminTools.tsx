"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useApp } from "../state/provider";
import { useCloud } from "../state/cloud-provider";
import { books } from "../data/catalog";
import { countLearnedWords, cultivationOf, cultivationRealms } from "../domain/cultivation";
import { avatarSeeds } from "../lib/avatar";
import { useEnglishVoices } from "../lib/use-english-voices";
import { CultivationAvatar } from "../components/CultivationAvatar";
import { syncLabels } from "../components/AccountPanel";
import { auditFlagLabels, auditLeaderboard, type RawLeaderboardEntry } from "../domain/leaderboard-audit";

const ContentPreview = dynamic(() => import("./ContentReviewTools"), {
  loading: () => <p role="status">Đang mở nội dung…</p>,
});
const WordEditor = dynamic(() => import("./AdminContent").then((module) => module.WordEditor), {
  loading: () => <p role="status">Đang mở trình sửa từ vựng…</p>,
});
const LessonEditor = dynamic(() => import("./AdminContent").then((module) => module.LessonEditor), {
  loading: () => <p role="status">Đang mở trình sửa bài học…</p>,
});
const ExerciseEditor = dynamic(() => import("./AdminContent").then((module) => module.ExerciseEditor), {
  loading: () => <p role="status">Đang mở trình sửa câu bài tập…</p>,
});
const LessonPilotEditor = dynamic(() => import("./AdminLessonPilot"), {
  loading: () => <p role="status">Đang mở bản nháp bài học…</p>,
});

const TestPanel = dynamic(() => import("./AdminTestPanel"), {
  loading: () => <p role="status">Đang mở bảng thử…</p>,
});

const areas = [
  {
    id: "test",
    label: "Thử cả web",
    hint: "Mở thẳng mọi màn hình bằng dữ liệu giả",
    tabs: [],
  },
  {
    id: "content",
    label: "Kiểm soát nội dung",
    hint: "Xem trước, sửa, thêm và ẩn nội dung học",
    tabs: [
      ["words", "Từ vựng"],
      ["lessons", "Bài & chủ đề"],
      ["exercises", "Câu bài tập"],
      ["lesson-pilot", "Pilot bài học"],
      ["preview", "Xem trước bài tập"],
    ],
  },
  {
    id: "features",
    label: "Kiểm tra tính năng",
    hint: "Hệ thống, khung avatar, bảng xếp hạng",
    tabs: [
      ["system", "Hệ thống"],
      ["avatar", "Khung avatar"],
      ["leaderboard", "Bảng xếp hạng"],
    ],
  },
] as const;
type Area = (typeof areas)[number]["id"];
const panels: Record<string, () => ReactNode> = {
  preview: () => <ContentPreview />,
  words: () => <WordEditor />,
  lessons: () => <LessonEditor />,
  exercises: () => <ExerciseEditor />,
  "lesson-pilot": () => <LessonPilotEditor />,
  system: () => <SystemPanel />,
  avatar: () => <AvatarPanel />,
  leaderboard: () => <LeaderboardAudit />,
};

export default function AdminTools() {
  const [area, setArea] = useState<Area>("test");
  const [tabs, setTabs] = useState<Record<Exclude<Area, "test">, string>>({ content: "words", features: "system" });
  // #test / #content / #features deep-link to an area, e.g. the old /review address redirects to #content.
  useEffect(() => {
    const fromHash = window.location.hash.slice(1);
    if (areas.some((item) => item.id === fromHash)) setArea(fromHash as Area);
  }, []);
  const chooseArea = (next: Area) => {
    setArea(next);
    window.history.replaceState(null, "", `#${next}`);
  };
  const current = areas.find((item) => item.id === area)!;
  return (
    <div className="page admin-page">
      <div className="page-heading">
        <div>
          <h1 tabIndex={-1}>Admin</h1>
          <p className="page-subtitle">Kiểm soát nội dung học và kiểm tra các tính năng của web.</p>
        </div>
      </div>
      <TabList
        label="Khu vực admin"
        className="admin-areas"
        items={areas.map((item) => ({
          id: item.id,
          label: (
            <>
              <strong>{item.label}</strong>
              <small>{item.hint}</small>
            </>
          ),
        }))}
        value={area}
        onChange={(id) => chooseArea(id as Area)}
        idPrefix="admin-area"
      />
      <div id={`admin-area-panel-${area}`} role="tabpanel" aria-labelledby={`admin-area-tab-${area}`}>
        {area === "test" ? (
          <TestPanel />
        ) : (
          <>
            <TabList
              label={current.label}
              className="admin-tabs"
              items={current.tabs.map(([id, label]) => ({ id, label }))}
              value={tabs[area]}
              onChange={(id) => setTabs((previous) => ({ ...previous, [area]: id }))}
              idPrefix={`admin-${area}`}
            />
            <div
              id={`admin-${area}-panel-${tabs[area]}`}
              role="tabpanel"
              aria-labelledby={`admin-${area}-tab-${tabs[area]}`}
              className="admin-panel"
            >
              {panels[tabs[area]]?.()}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Accessible tabs: arrow keys move between tabs, only the selected tab is in the Tab order.
function TabList({
  label,
  className,
  items,
  value,
  onChange,
  idPrefix,
}: {
  label: string;
  className: string;
  items: { id: string; label: ReactNode }[];
  value: string;
  onChange: (id: string) => void;
  idPrefix: string;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const move = (event: KeyboardEvent, index: number) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = items[(index + step + items.length) % items.length].id;
    onChange(next);
    refs.current[next]?.focus();
  };
  return (
    <div className={className} role="tablist" aria-label={label}>
      {items.map((item, index) => (
        <button
          key={item.id}
          ref={(node) => {
            refs.current[item.id] = node;
          }}
          id={`${idPrefix}-tab-${item.id}`}
          role="tab"
          aria-selected={value === item.id}
          aria-controls={`${idPrefix}-panel-${item.id}`}
          tabIndex={value === item.id ? 0 : -1}
          onClick={() => onChange(item.id)}
          onKeyDown={(event) => move(event, index)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

const bytes = (value?: number) =>
  value === undefined
    ? "?"
    : value < 1024 * 1024
      ? `${(value / 1024).toFixed(1)} KB`
      : `${(value / 1048576).toFixed(1)} MB`;

function SystemPanel() {
  const { data, profileKey, ready, error } = useApp();
  const cloud = useCloud();
  const voices = useEnglishVoices();
  const [storage, setStorage] = useState(() =>
    typeof navigator !== "undefined" && "storage" in navigator ? "Đang đo…" : "Trình duyệt không hỗ trợ",
  );
  useEffect(() => {
    let active = true;
    navigator.storage
      ?.estimate?.()
      .then((estimate) => {
        if (active) setStorage(`${bytes(estimate.usage)} / ${bytes(estimate.quota)}`);
      })
      .catch(() => {
        if (active) setStorage("Không đo được");
      });
    return () => {
      active = false;
    };
  }, []);
  const learned = countLearnedWords(data.progress, () => true);
  const rows: [string, string][] = [
    ["Hồ sơ dữ liệu", profileKey],
    ["Trạng thái", ready ? "Đã mở" : error ? `Lỗi: ${error}` : "Đang mở"],
    ["IndexedDB", "vocab-learn-v2"],
    ["schemaVersion", String(data.schemaVersion)],
    ["revision", String(data.revision)],
    ["Từ đã ghi nhớ", String(learned)],
    ["Câu trả lời (events)", String(data.events.length)],
    ["Lượt đã xong (history)", String(data.history.length)],
    ["Lượt hiện tại", data.session ? `${data.session.title} · ${data.session.phase}` : "Không có"],
    ["Từ đã lưu / từ riêng", `${data.savedWords?.length ?? 0} / ${data.customWords.length}`],
    ["Dung lượng trình duyệt", storage],
  ];
  const account: [string, string][] = [
    ["Đăng nhập", cloud.user ? "Có" : "Không (khách)"],
    ["Username", cloud.account ? `@${cloud.account.username}` : "—"],
    ["Đồng bộ", cloud.user ? syncLabels[cloud.status] : "Chỉ lưu trên máy"],
    ["Lỗi đồng bộ", cloud.error || "Không có"],
    ["Giọng đọc tiếng Anh", `${voices.length}`],
    ["Môi trường", process.env.NODE_ENV ?? "?"],
  ];
  return (
    <div className="admin-stack">
      <div className="admin-columns">
        <section className="panel" aria-labelledby="admin-local-title">
          <h2 id="admin-local-title">Dữ liệu trên máy</h2>
          <Facts rows={rows} />
        </section>
        <section className="panel" aria-labelledby="admin-account-title">
          <h2 id="admin-account-title">Tài khoản & thiết bị</h2>
          <Facts rows={account} />
        </section>
      </div>
      <section className="panel" aria-labelledby="admin-books-title">
        <h2 id="admin-books-title">Giáo trình</h2>
        <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Bảng giáo trình">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Tên</th>
                <th scope="col">Phiên bản catalog</th>
                <th scope="col">Từ</th>
                <th scope="col">Bài</th>
                <th scope="col">Chủ đề</th>
                <th scope="col">Gói bài tập</th>
              </tr>
            </thead>
            <tbody>
              {books.map((book) => (
                <tr key={book.id}>
                  <td>
                    <code>{book.id}</code>
                  </td>
                  <td>{book.shortTitle}</td>
                  <td>
                    <code>{book.catalog.version}</code>
                  </td>
                  <td>{book.catalog.words.length}</td>
                  <td>{book.catalog.lessons.length}</td>
                  <td>{book.catalog.topics.length}</td>
                  <td>{book.exercises.lessons.filter((lesson) => lesson.count).length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="admin-facts">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function AvatarPanel() {
  const { data } = useApp();
  const seed = data.settings.avatarSeed ?? (data.settings.name.trim() || "Vocab guest");
  const [words, setWords] = useState(0);
  const realm = cultivationOf(words);
  const max = cultivationRealms[cultivationRealms.length - 1].words;
  const set = (value: number) => setWords(Math.max(0, Math.min(max, Math.floor(value) || 0)));
  return (
    <div className="admin-stack">
      <section className="panel admin-avatar-live" aria-labelledby="admin-realm-title">
        <CultivationAvatar words={words} seed={seed} />
        <div className="admin-avatar-controls">
          <h2 id="admin-realm-title">{realm.name}</h2>
          <p className="muted">
            {realm.next === null ? "Cảnh giới cao nhất." : `Còn ${realm.next - words} từ để lên cảnh giới tiếp theo.`}
          </p>
          <label className="admin-field">
            Số từ đã ghi nhớ
            <input type="range" min={0} max={max} value={words} onChange={(event) => set(Number(event.target.value))} />
          </label>
          <label className="admin-field admin-field--inline">
            Nhập số từ
            <input
              type="number"
              min={0}
              max={max}
              value={words}
              onChange={(event) => set(Number(event.target.value))}
            />
          </label>
        </div>
      </section>
      <section aria-labelledby="admin-realms-title">
        <h2 id="admin-realms-title" className="admin-section-title">
          Khung theo {cultivationRealms.length} cảnh giới
        </h2>
        <ul className="admin-realm-grid">
          {cultivationRealms.map((item, index) => (
            <li key={item.name}>
              <button type="button" aria-pressed={realm.index === index} onClick={() => setWords(item.words)}>
                <CultivationAvatar words={item.words} seed={seed} decorative />
                <strong>{item.name}</strong>
                <span>từ {item.words} từ</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="admin-avatars-title">
        <h2 id="admin-avatars-title" className="admin-section-title">
          {avatarSeeds.length} avatar ở cảnh giới {realm.name}
        </h2>
        <ul className="admin-avatar-grid">
          {avatarSeeds.map((item, index) => (
            <li key={item}>
              <CultivationAvatar words={words} seed={item} decorative />
              <span>#{index + 1}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function LeaderboardAudit() {
  const cloud = useCloud();
  const uid = cloud.user?.uid;
  const [result, setResult] = useState<{ rows: RawLeaderboardEntry[]; limit: number; at: number }>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const api = await import("../data/leaderboard-cloud");
      const fetched = await api.fetchLeaderboardAudit();
      setResult({ ...fetched, at: Date.now() });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không tải được bảng xếp hạng.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (uid) void load();
    // Load once per signed-in admin; the button reloads on demand.
  }, [uid]);
  if (!uid) return <p className="panel">Đăng nhập tài khoản admin để kiểm tra bảng xếp hạng.</p>;
  const totalWords = books.reduce((sum, book) => sum + book.catalog.words.length, 0);
  const audit = result ? auditLeaderboard(result.rows, totalWords, result.at) : undefined;
  const shown = audit ? audit.entries.filter((item) => !onlyFlagged || item.flags.length) : [];
  const peak = audit ? Math.max(1, ...audit.realms) : 1;
  const date = new Intl.DateTimeFormat("vi", { day: "numeric", month: "numeric", year: "numeric" });
  return (
    <div className="admin-stack">
      <section className="panel" aria-labelledby="audit-title">
        <div className="section-heading">
          <h2 id="audit-title">Kiểm tra bảng xếp hạng</h2>
          <button className="button secondary" type="button" disabled={loading} onClick={() => void load()}>
            {loading ? "Đang tải…" : "Tải lại"}
          </button>
        </div>
        <p className="muted">
          Chỉ đọc: không sửa hay ẩn ai. Đọc tối đa {result?.limit ?? 50} người đầu bảng
          {result?.limit === 50 ? " (deploy quy tắc Firestore mới để xem tới 500)." : "."}
        </p>
        {error && (
          <p role="alert" className="inline-error">
            {error}
          </p>
        )}
        {audit && (
          <dl className="audit-summary">
            <div>
              <dt>Số người</dt>
              <dd>{audit.entries.length}</dd>
            </div>
            <div>
              <dt>Có cảnh báo</dt>
              <dd className={audit.flagged ? "audit-warn" : undefined}>{audit.flagged}</dd>
            </div>
            <div>
              <dt>Trung bình</dt>
              <dd>{audit.average} từ</dd>
            </div>
            <div>
              <dt>Cao nhất</dt>
              <dd>{audit.highest} từ</dd>
            </div>
          </dl>
        )}
      </section>
      {audit && (
        <section className="panel" aria-labelledby="audit-realms-title">
          <h2 id="audit-realms-title">Phân bố cảnh giới</h2>
          <ul className="audit-realms">
            {cultivationRealms.map((realm, index) => (
              <li key={realm.name}>
                <span>{realm.name}</span>
                <span className="audit-bar" aria-hidden="true">
                  <i style={{ width: `${(audit.realms[index] / peak) * 100}%` }} />
                </span>
                <b>{audit.realms[index]}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
      {audit && (
        <section className="panel" aria-labelledby="audit-list-title">
          <div className="section-heading">
            <h2 id="audit-list-title">Danh sách</h2>
            <label className="audit-filter">
              <input type="checkbox" checked={onlyFlagged} onChange={(event) => setOnlyFlagged(event.target.checked)} />
              Chỉ hiện mục có cảnh báo
            </label>
          </div>
          {shown.length ? (
            <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Danh sách bảng xếp hạng">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">Username</th>
                    <th scope="col">Từ</th>
                    <th scope="col">Cảnh giới</th>
                    <th scope="col">Cập nhật</th>
                    <th scope="col">Cảnh báo</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((item) => (
                    <tr key={item.id}>
                      <td>{audit.entries.indexOf(item) + 1}</td>
                      <td>
                        {item.entry ? `@${item.entry.username}` : <code>{item.id}</code>}
                        {item.id === uid && " · Bạn"}
                      </td>
                      <td>{item.entry?.learnedCount ?? "?"}</td>
                      <td>{item.entry ? cultivationOf(item.entry.learnedCount).name : "—"}</td>
                      <td>{item.entry ? date.format(item.entry.updatedAt) : "—"}</td>
                      <td>
                        {item.flags.length ? (
                          <span className="audit-flags">
                            {item.flags.map((flag) => (
                              <span className="status-badge learning" key={flag}>
                                {auditFlagLabels[flag]}
                              </span>
                            ))}
                          </span>
                        ) : (
                          <span className="status-badge started">Ổn</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">{onlyFlagged ? "Không có mục nào cần chú ý." : "Bảng xếp hạng đang trống."}</p>
          )}
        </section>
      )}
    </div>
  );
}
