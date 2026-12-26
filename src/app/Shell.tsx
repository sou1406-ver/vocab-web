"use client";
import { Fragment, useEffect, useState, useRef, type FocusEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "../state/provider";
import { Icon, Logo, WordDialog, type IconName } from "../shared/ui";
import { WordContext } from "./context";
import type { Word } from "../domain/types";
import { AccountMenu } from "../components/AccountMenu";
import { AccountSetup } from "../components/AccountSetup";
import StatusMark from "../components/react-bits/StatusMark";
import { useCloud } from "../state/cloud-provider";
import { syncLabels } from "../components/AccountPanel";
import { LeaderboardSync } from "../components/LeaderboardSync";
import { WordLookup } from "../components/WordLookup";
import { applyDisplayPrefs, getDisplayPrefs } from "../lib/display-prefs";
import { Toaster } from "sonner";
const links: {
  to: string;
  label: string;
  short?: string;
  icon: IconName;
  end?: boolean;
  group?: string;
  deep?: boolean;
}[] = [
  { to: "/", label: "Hôm nay", icon: "home", end: true },
  { to: "/lessons", label: "Bài học", icon: "book", group: "Học tập" },
  { to: "/practice", label: "Luyện tập", icon: "practice" },
  { to: "/library", label: "Thư viện", icon: "shelf" },
  { to: "/knowledge", label: "Kiến thức", icon: "knowledge" },
  { to: "/roots", label: "Gốc từ", icon: "leaf", group: "Học sâu", deep: true },
  { to: "/progress", label: "Tiến độ", icon: "chart", group: "Theo dõi" },
  { to: "/leaderboard", label: "Bảng tu luyện", short: "Xếp hạng", icon: "peak" },
];

function keepFocusInView({ currentTarget, target }: FocusEvent<HTMLElement>) {
  if (target.tabIndex < 0 || !currentTarget.contains(target) || !target.matches(":focus-visible")) return;
  // A control can be inside the viewport but covered by a sticky toolbar or the bottom navigation.
  const { scrollPaddingBlockStart, scrollPaddingBlockEnd } = getComputedStyle(document.documentElement);
  const start = target.closest(".library-tools") ? 0 : parseFloat(scrollPaddingBlockStart) || 0;
  const end = parseFloat(scrollPaddingBlockEnd) || 0;
  const { top, bottom } = target.getBoundingClientRect();
  if ((start && top < start) || (end && bottom > window.innerHeight - end)) {
    target.scrollIntoView({ block: "nearest", behavior: "instant" });
  }
}

export function Shell({ children }: { children: ReactNode }) {
  const { data, ready, error, busy, change, clearError } = useApp();
  const cloud = useCloud();
  const pathname = usePathname();
  const [word, setWord] = useState<Word | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [online, setOnline] = useState(true);
  const [resolvedTheme, setResolvedTheme] = useState("light");
  const studying = pathname === "/study";
  // While a round is running nothing but the question is on screen; the result page gets the menu back.
  const focused = studying && data.session !== null && data.session.phase !== "complete";
  const sectionPath = /^\/books\/[^/]+\/lessons\/[^/]+(?:\/|$)/.test(pathname) ? "/lessons" : pathname;
  const isCurrent = (to: string) => sectionPath === to || (to !== "/" && sectionPath.startsWith(to + "/"));
  const visibleLinks = links.filter((link) => !link.deep || data.settings.deepRoots === true);
  useEffect(() => applyDisplayPrefs(getDisplayPrefs()), []);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  useEffect(() => {
    setWord(null);
    document.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true });
  }, [pathname]);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const root = document.documentElement;
    let frame = 0;
    const apply = () => {
      const theme = data.settings.theme === "system" ? (media.matches ? "dark" : "light") : data.settings.theme;
      cancelAnimationFrame(frame);
      root.classList.add("theme-switching");
      // Apply the transition override before changing the color tokens.
      void root.offsetWidth;
      root.dataset.theme = theme;
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", getComputedStyle(root).getPropertyValue("--bg").trim());
      setResolvedTheme(theme);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => root.classList.remove("theme-switching"));
      });
    };
    apply();
    media.addEventListener("change", apply);
    return () => {
      media.removeEventListener("change", apply);
      cancelAnimationFrame(frame);
      root.classList.remove("theme-switching");
    };
  }, [data.settings.theme]);
  const inspect = async (selected: Word) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const session = data.session;
    if (session?.phase === "question" && session.questions[session.index].wordId === selected.id) {
      const saved = await change((state) =>
        state.session?.id === session.id && state.session.index === session.index
          ? { ...state, session: { ...state.session, peeked: true } }
          : state,
      );
      if (!saved) return;
    }
    setWord(selected);
  };
  const date = new Intl.DateTimeFormat("vi", {
    day: "numeric",
    month: "long",
    timeZone: data.settings.timezone,
  }).format();
  if (cloud.user && !cloud.loading && !cloud.account && !cloud.error) return <AccountSetup theme={resolvedTheme} />;
  return (
    <WordContext.Provider value={(selected) => void inspect(selected)}>
      <LeaderboardSync />
      <a className="skip-link" href="#main">
        Đến nội dung chính
      </a>
      <div className={`app-shell${studying ? " is-studying" : ""}${focused ? " is-focused" : ""}`}>
        <aside className="sidebar">
          <Link className="brand" href="/" aria-label="Vocab Learn — Hôm nay">
            <Logo theme="dark" compact />
          </Link>
          <div className="sidebar-caption">Góc học của bạn</div>
          <nav className="main-nav" aria-label="Điều hướng chính">
            {visibleLinks.map((link) => {
              const active = isCurrent(link.to);
              return (
                <Fragment key={link.to}>
                  {link.group && <div className="nav-section-label">{link.group}</div>}
                  <Link
                    href={link.to}
                    aria-current={active ? "page" : undefined}
                    aria-label={link.label}
                    className={active ? "nav-item active" : "nav-item"}
                  >
                    <Icon name={link.icon} />
                    <span>{link.label}</span>
                  </Link>
                </Fragment>
              );
            })}
          </nav>
          <div className="sidebar-footer">
            <div className="nav-section-label">Tài khoản</div>
            <Link
              href="/settings"
              className="sidebar-settings"
              aria-label="Cài đặt và sao lưu"
              aria-current={pathname === "/settings" ? "page" : undefined}
            >
              <Icon name="settings" />
              <span>Cài đặt & sao lưu</span>
            </Link>
          </div>
        </aside>
        <div className="workspace">
          <header className="topbar">
            <Link className="mobile-brand" href="/" aria-label="Vocab Learn — Hôm nay">
              <Logo theme={resolvedTheme} />
            </Link>
            <span className="topbar-location">
              Không gian học tập{" "}
              <span className="topbar-date" suppressHydrationWarning>
                / {date}
              </span>
            </span>
            <div className="topbar-actions">
              <WordLookup inspect={(selected) => void inspect(selected)} />
              <StatusMark
                className="save-status"
                size={16}
                status={
                  error
                    ? "failed"
                    : !ready || busy || cloud.loading
                      ? "running"
                      : cloud.user
                        ? cloud.status === "synced"
                          ? "done"
                          : cloud.status === "error" || cloud.status === "conflict"
                            ? "failed"
                            : cloud.status === "offline"
                              ? "pending"
                              : "running"
                        : "done"
                }
                label={
                  error
                    ? "Cần kiểm tra"
                    : !ready
                      ? "Đang mở dữ liệu…"
                      : busy
                        ? "Đang lưu…"
                        : cloud.loading
                          ? "Đang mở tài khoản…"
                          : cloud.user
                            ? syncLabels[cloud.status]
                            : "Lưu trên máy"
                }
              />
              <button
                className="icon-button theme-toggle"
                aria-label="Đổi giao diện sáng tối"
                disabled={!ready || busy}
                onClick={() =>
                  void change((s) => ({
                    ...s,
                    settings: { ...s.settings, theme: resolvedTheme === "dark" ? "light" : "dark" },
                  }))
                }
              >
                <Icon name={resolvedTheme === "dark" ? "sun" : "moon"} />
              </button>
              <AccountMenu key={cloud.user?.uid ?? "guest"} />
            </div>
          </header>
          {!online && (
            <div className="offline-note" role="status">
              Bạn đang offline. Tiến độ vẫn được lưu trên thiết bị này.
            </div>
          )}
          {error && (
            <div className="error-banner" role="alert">
              <span>{error}</span>
              {data.session && data.session.phase !== "complete" && !studying && (
                <Link href="/study">Tiếp tục lượt học</Link>
              )}
              <button className="icon-button" aria-label="Đóng thông báo" onClick={clearError}>
                <Icon name="close" />
              </button>
            </div>
          )}
          <main id="main" onFocusCapture={keepFocusInView}>
            <div key={cloud.user?.uid ?? "guest"}>{children}</div>
          </main>
          <footer className="app-footer">
            <span>Học để hiểu. Ôn để nhớ.</span>
            <Link className="button secondary" href="/progress">
              Tiến độ học của bạn →
            </Link>
          </footer>
        </div>
        {!studying && (
          <nav className="mobile-nav" aria-label="Điều hướng trên điện thoại">
            {visibleLinks
              .filter((link) => link.to !== "/progress")
              .map((link) => {
                const active = isCurrent(link.to);
                return (
                  <Link
                    className={active ? "active" : undefined}
                    aria-current={active ? "page" : undefined}
                    key={link.to}
                    href={link.to}
                  >
                    <Icon name={link.icon} />
                    <span>{link.short ?? link.label}</span>
                  </Link>
                );
              })}
          </nav>
        )}
      </div>
      <WordDialog word={word} close={() => setWord(null)} opener={opener} />
      <Toaster
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        position="bottom-center"
        toastOptions={{ style: { transitionProperty: "transform, opacity" } }}
      />
    </WordContext.Provider>
  );
}
