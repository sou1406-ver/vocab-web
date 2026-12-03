"use client";
import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { Drawer } from "vaul";
import { toast } from "sonner";
import {
  Home,
  BookOpen,
  Search,
  ChartNoAxesColumn,
  ArrowRight,
  RotateCcw,
  Volume2,
  Leaf,
  ChevronRight,
  Download,
  Upload,
  Target,
  CircleHelp,
  Check,
  CircleCheck,
  PanelsTopLeft,
  ListChecks,
  Calendar,
  Flame,
  Star,
  Clock,
  Sun,
  Moon,
  Monitor,
  User,
  Settings,
  Plus,
  X,
  Menu,
} from "lucide-react";
import type { Word, WordProgress } from "../domain/types";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useApp } from "../state/provider";
import { setWordSaved } from "../domain/personal";
import { speak } from "../lib/speech";
import { useEnglishVoices } from "../lib/use-english-voices";
import { WordAnalysis } from "../components/WordAnalysis";

const icons = {
  home: Home,
  lessons: BookOpen,
  book: BookOpen,
  library: Search,
  search: Search,
  knowledge: Leaf,
  leaf: Leaf,
  progress: ChartNoAxesColumn,
  chart: ChartNoAxesColumn,
  "arrow-right": ArrowRight,
  arrow: ArrowRight,
  review: RotateCcw,
  repeat: RotateCcw,
  audio: Volume2,
  sound: Volume2,
  "chevron-right": ChevronRight,
  chevron: ChevronRight,
  download: Download,
  upload: Upload,
  target: Target,
  help: CircleHelp,
  memorized: CircleCheck,
  flashcards: PanelsTopLeft,
  quiz: ListChecks,
  calendar: Calendar,
  streak: Flame,
  star: Star,
  clock: Clock,
  sun: Sun,
  moon: Moon,
  device: Monitor,
  user: User,
  settings: Settings,
  check: Check,
  plus: Plus,
  close: X,
  menu: Menu,
};
export type IconName = keyof typeof icons;
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const Component = icons[name];
  return <Component size={size} strokeWidth={1.75} aria-hidden="true" focusable="false" />;
}
export function Logo({ theme = "light", compact = false }: { theme?: string; compact?: boolean }) {
  const variant = theme === "dark" ? "dark" : "light";
  return (
    <picture className="brand-logo">
      {compact && <source media="(min-width: 681px) and (max-width: 900px)" srcSet={`/brand/symbol-${variant}.svg`} />}
      <img src={`/brand/logo-${variant}.svg`} alt="Vocab Learn" width={760} height={256} fetchPriority="high" />
    </picture>
  );
}
// Five calm tones that cycle by topic so neighbouring lessons are easy to tell apart.
export const toneClass = (index: number) => `tone-${(((index % 5) + 5) % 5).toString()}`;
// Colours a status badge by learning stage: new, learning, reviewing, stable.
export function statusTone(progress?: WordProgress, stable?: boolean) {
  if (!progress) return "status-badge";
  if (!progress.tested) return "status-badge learning";
  return (stable ?? progress.box >= 5) ? "status-badge started" : "status-badge reviewing";
}
export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div
      className="progress-track"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}
export function Empty({
  title,
  children,
  as: Heading = "h2",
}: {
  title: string;
  children?: ReactNode;
  /** Use "h1" when the empty state is the whole page. */
  as?: "h1" | "h2";
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name="leaf" size={28} />
      </span>
      <Heading className="empty-title">{title}</Heading>
      {children}
    </div>
  );
}
export function Speak({ text }: { text: string }) {
  const voices = useEnglishVoices();
  if (!voices.length) return null;
  return (
    <button
      type="button"
      className="icon-button sound-button"
      onClick={() => speak(text)}
      aria-label={`Nghe phát âm ${text}`}
      title="Nghe phát âm"
    >
      <Icon name="sound" />
    </button>
  );
}
export function WordContent({ word, study = false }: { word: Word; study?: boolean }) {
  const senses = word.lexeme?.senses.filter((sense) => sense.status === "reviewed") ?? [];
  const current = senses.find((sense) => sense.id === word.senseId);
  const required = new Set(word.learningItems?.map((item) => item.senseId));
  const others = senses.filter((sense) => sense.id !== current?.id);
  return (
    <div className="word-content">
      <header className="word-introduction">
        <div className="word-heading">
          <h2 lang="en">{word.text}</h2>
          <Speak text={word.text} />
        </div>
        <div className="word-meta">
          <span className="pos" data-pos={word.pos}>
            {word.pos}
          </span>
          <span lang="en">{word.ipa}</span>
        </div>
      </header>
      <div className="word-reading" aria-label="Nghĩa và ví dụ">
        {current && (
          <p className="sense-label">
            Nghĩa cần học {Math.max(0, word.learningItems?.findIndex((item) => item.senseId === current.id) ?? 0) + 1} /{" "}
            {word.learningItems?.length}
          </p>
        )}
        <p className="word-meaning">{word.meaning}</p>
        {current && <p className="sense-explanation">{current.explanation}</p>}
        <p className="muted" lang="en">
          {word.definition}
        </p>
        {word.examples.slice(0, study ? 1 : 2).map((example, i) => (
          <blockquote key={i}>
            <p lang="en">{example.text}</p>
            {example.translation && <footer>{example.translation}</footer>}
          </blockquote>
        ))}
        {!study && others.length > 0 && (
          <details className="word-other-senses">
            <summary>Các nghĩa khác · {others.length} nghĩa</summary>
            {others.map((sense) => (
              <section className="lookup-sense" key={sense.id}>
                <div className="sense-label">
                  <span className="pos" data-pos={sense.pos}>
                    {sense.pos}
                  </span>
                  <span>{required.has(sense.id) ? "Cần học trong bài" : "Đọc thêm"}</span>
                </div>
                <h3>{sense.meaning}</h3>
                <p>{sense.explanation}</p>
                <p className="muted" lang="en">
                  {sense.definition}
                </p>
                {sense.examples.slice(0, 2).map((example, index) => (
                  <blockquote key={index}>
                    <p lang="en">{example.text}</p>
                    <footer>{example.translation}</footer>
                  </blockquote>
                ))}
                <p className="sense-patterns" lang="en">
                  {sense.patterns.join(" · ")}
                </p>
              </section>
            ))}
          </details>
        )}
      </div>
      <aside className="word-reference" aria-label="Cách dùng và cấu tạo từ">
        {!!current?.patterns.length && (
          <section className="word-patterns">
            <h3>Cách dùng thường gặp</h3>
            <ul>
              {current.patterns.map((pattern) => (
                <li lang="en" key={pattern}>
                  {pattern}
                </li>
              ))}
            </ul>
          </section>
        )}
        <WordAnalysis word={word} />
        {!!word.family.length && (
          <details className="word-family">
            <summary>Họ từ · {word.family.length} dạng</summary>
            <div>
              {word.family.map((f, i) => (
                <div className="family-row" key={i}>
                  <b lang="en">{f.text}</b>
                  <span className="pos" data-pos={f.pos}>
                    {f.pos}
                  </span>
                  <span>{f.meaning}</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </aside>
    </div>
  );
}
export function WordDialog({
  word,
  close,
  opener,
}: {
  word: Word | null;
  close: () => void;
  opener: RefObject<HTMLElement | null>;
}) {
  const { ready, data, busy, change } = useApp();
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const media = matchMedia("(max-width: 680px)");
    const sync = () => setMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const saved = word ? (data.savedWords ?? []).includes(word.id) : false;
  const restoreFocus = (event: Event) => {
    event.preventDefault();
    opener.current?.focus({ preventScroll: true });
  };
  const content = word && (
    <>
      <WordContent word={word} />
      <div className="word-save">
        <Button
          disabled={!ready || busy}
          variant={saved ? "secondary" : "default"}
          className="min-h-11"
          onClick={async () => {
            if (await change((s) => setWordSaved(s, word.id, !saved))) toast(saved ? "Đã bỏ lưu" : "Đã lưu");
          }}
        >
          {saved ? "Bỏ lưu từ" : "Lưu vào bộ cá nhân"}
        </Button>
        <span className="saved-notice" role="status">
          {!ready
            ? "Cần mở được dữ liệu trên máy để lưu."
            : saved
              ? "Đã lưu trên máy · chưa tính là đã học."
              : "Lưu để học sau, chưa thay đổi lịch ôn."}
        </span>
      </div>
    </>
  );
  if (mobile)
    return (
      <Drawer.Root
        open={Boolean(word)}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <Drawer.Portal>
          <Drawer.Overlay className="dialog-overlay drawer-overlay" />
          <Drawer.Content className="word-drawer" onCloseAutoFocus={restoreFocus}>
            <div className="drawer-handle" aria-hidden="true" />
            <Drawer.Title className="sr-only">Chi tiết từ</Drawer.Title>
            <Drawer.Description className="sr-only">Nghĩa, ví dụ và lưu vào bộ cá nhân.</Drawer.Description>
            <Drawer.Close className="icon-button drawer-dismiss" aria-label="Đóng chi tiết từ">
              <Icon name="close" />
            </Drawer.Close>
            <div className="drawer-body">{content}</div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  return (
    <Dialog
      open={Boolean(word)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="word-dialog" onCloseAutoFocus={restoreFocus}>
        <DialogTitle className="sr-only">Chi tiết từ</DialogTitle>
        <DialogDescription className="sr-only">Nghĩa, ví dụ và lưu vào bộ cá nhân.</DialogDescription>
        {content}
      </DialogContent>
    </Dialog>
  );
}
