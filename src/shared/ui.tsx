"use client";
import { useEffect, useState, type KeyboardEventHandler, type ReactNode, type RefObject } from "react";
import { Drawer } from "vaul";
import Link from "next/link";
import { toast } from "sonner";
import type { Word, WordProgress } from "../domain/types";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useApp } from "../state/provider";
import { GlyphIcon, glyphs } from "./icons";
import { setWordSaved } from "../domain/personal";
import { speak } from "../lib/speech";
import { useEnglishVoices } from "../lib/use-english-voices";
import { WordAnalysis } from "../components/WordAnalysis";
import { useWordDictionary, WordDictionary } from "../components/WordDictionary";
import { WordPicture } from "../components/WordPicture";
import { coreItemIds, learningItems } from "../domain/lexicon";
import { posLabel } from "../domain/pos";

const iconAliases = {
  book: "lessons",
  chart: "progress",
  arrow: "arrow-right",
  repeat: "review",
  sound: "audio",
  chevron: "chevron-right",
} as const;
export type IconName = keyof typeof glyphs | keyof typeof iconAliases;
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <GlyphIcon
      name={name in iconAliases ? iconAliases[name as keyof typeof iconAliases] : (name as keyof typeof glyphs)}
      size={size}
    />
  );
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
/** Part of speech in Vietnamese; the colour still follows the short code. */
export function Pos({ pos }: { pos: string }) {
  return (
    <span className="pos" data-pos={pos}>
      {posLabel(pos)}
    </span>
  );
}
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

export type UiTone = "accent" | "due" | "danger" | "success" | "neutral";

export function IconTile({ tone = "neutral", children }: { tone?: UiTone; children: ReactNode }) {
  return (
    <span className="ui-icon-tile" data-tone={tone} aria-hidden="true">
      {children}
    </span>
  );
}

export function Chip({ tone = "neutral", children }: { tone?: UiTone; children: ReactNode }) {
  return (
    <span className="ui-chip" data-tone={tone}>
      {children}
    </span>
  );
}

export function KbdHint({ children }: { children: ReactNode }) {
  return (
    <kbd className="ui-kbd" aria-hidden="true">
      {children}
    </kbd>
  );
}

export function WeeklyDelta({ count, previous }: { count: number; previous: number }) {
  if (!count && !previous) return null;
  const delta = previous ? Math.round((100 * (count - previous)) / previous) : null;
  return (
    <span className="ui-weekly-delta">
      <Chip tone={count > previous ? "success" : "neutral"}>
        {delta === null ? `+${count} câu đúng` : delta === 0 ? "0%" : `${delta > 0 ? "↑" : "↓"} ${Math.abs(delta)}%`}
      </Chip>
      <span>so với cùng kỳ tuần trước</span>
    </span>
  );
}

type ProgressSegment = { label: string; count: number; tone: UiTone };

export function ProgressLegend({
  segments,
  counts = true,
}: {
  segments: readonly ProgressSegment[];
  counts?: boolean;
}) {
  return (
    <span className="ui-progress-legend">
      {segments.map(({ label, count, tone }) => (
        <span key={tone} data-tone={tone}>
          <i aria-hidden="true" />
          {label}
          {counts ? ` ${count}` : ""}
        </span>
      ))}
    </span>
  );
}

export function SegmentedProgress({
  segments,
  legend = true,
}: {
  segments: readonly ProgressSegment[];
  legend?: boolean;
}) {
  return (
    <span className="ui-segmented-progress">
      <span className="ui-segmented-track" aria-hidden="true">
        {segments
          .filter(({ count }) => count > 0)
          .map(({ tone, count }) => (
            <span key={tone} data-tone={tone} style={{ flexGrow: count }} />
          ))}
      </span>
      {legend ? (
        <ProgressLegend segments={segments} />
      ) : (
        <span className="sr-only">{segments.map(({ label, count }) => `${label} ${count}`).join(", ")}</span>
      )}
    </span>
  );
}

export function ExampleText({ text, target }: { text: string; target: string }) {
  if (!target.trim()) return text;
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  let parts = text.split(new RegExp(`(?<![\\p{L}\\p{N}])(${escaped})(?![\\p{L}\\p{N}])`, "giu"));
  // "negotiated" or "policies" still counts as the word: the same stem with a short ending.
  if (parts.length === 1 && /^\p{L}{4,}$/u.test(target)) {
    const stem = target.replace(/(?:e|y)$/iu, "");
    parts = text.split(new RegExp(`(?<![\\p{L}\\p{N}])(${stem}\\p{L}{0,4})(?![\\p{L}\\p{N}])`, "giu"));
  }
  return parts.map((part, index) =>
    index % 2 ? (
      <mark className="ui-example-target" key={index}>
        {part}
      </mark>
    ) : (
      part
    ),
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
      <IconTile tone="accent">
        <Icon name="book" size={18} />
      </IconTile>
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
export function WordRelations({ word }: { word: Word }) {
  const groups = [
    ["Đồng nghĩa", word.synonyms],
    ["Trái nghĩa", word.antonyms],
  ] as const;
  if (!groups.some(([, items]) => items.length)) return null;
  return (
    <dl className="word-relations">
      {groups.map(
        ([label, items]) =>
          items.length > 0 && (
            <div key={label}>
              <dt>{label}</dt>
              <dd lang="en">{items.join(", ")}</dd>
            </div>
          ),
      )}
    </dl>
  );
}
/** Dictionary notes, word parts and word family. */
export function WordExtras({
  word,
  found,
  showOthers = false,
  library = false,
}: {
  word: Word;
  found: ReturnType<typeof useWordDictionary>;
  showOthers?: boolean;
  library?: boolean;
}) {
  return (
    <>
      <WordDictionary word={word} found={found} showOthers={showOthers} />
      <WordAnalysis word={word} />
      {library && (
        <Link className="text-link" href="/roots">
          Gốc từ <Icon name="arrow" size={16} />
        </Link>
      )}
      {!!word.family.length && (
        <details className="word-family">
          <summary>Họ từ · {word.family.length} dạng</summary>
          <div>
            {word.family.map((f, i) => (
              <div className="family-row" key={i}>
                <b lang="en">{f.text}</b>
                <Pos pos={f.pos} />
                <span>{f.meaning}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </>
  );
}
export function WordContent({ word, library = false }: { word: Word; library?: boolean }) {
  const senses = word.lexeme?.senses.filter((sense) => sense.status === "reviewed") ?? [];
  const current = senses.find((sense) => sense.id === word.senseId);
  const dictionary = useWordDictionary(word);
  const uk = dictionary?.entry.ipa?.uk;
  const core = learningItems(word).filter(({ id }) => coreItemIds(word).includes(id));
  const required = new Set(core.map(({ senseId }) => senseId));
  const others = senses
    .filter((sense) => sense.id !== current?.id)
    .sort((a, b) => Number(b.rank === "primary") - Number(a.rank === "primary"));
  return (
    <div className="word-content">
      <header className="word-introduction">
        <WordPicture id={word.id} size={56} />
        <div className="word-heading">
          <h2 lang="en">{word.text}</h2>
          <Speak text={word.text} />
        </div>
        <div className="word-meta">
          {library ? (
            <Chip>
              {posLabel(word.pos)}
              {word.lesson > 0 && ` · Bài ${word.lesson}`}
            </Chip>
          ) : (
            <Pos pos={word.pos} />
          )}
          {word.ipa && (
            <span>
              {uk && "Mỹ "}
              <span lang="en">{word.ipa}</span>
            </span>
          )}
          {uk && (
            <span>
              Anh <span lang="en">{uk}</span>
            </span>
          )}
        </div>
      </header>
      <div className="word-reading" aria-label="Nghĩa và ví dụ">
        {current && core.length > 1 && required.has(current.id) && (
          <p className="sense-label">
            Nghĩa cần học {core.findIndex(({ senseId }) => senseId === current.id) + 1} / {core.length}
          </p>
        )}
        <p className="word-meaning">
          <mark>{word.meaning}</mark>
        </p>
        {current && <p className="sense-explanation">{current.explanation}</p>}
        <p className="muted" lang="en">
          {word.definition}
        </p>
        {!!word.also?.length && (
          <ul className="word-also" aria-label="Từ này còn dùng như">
            {word.also.map((item) => (
              <li key={`${item.pos}:${item.meaning}`}>
                <Pos pos={item.pos} />
                <span>{item.meaning}</span>
              </li>
            ))}
          </ul>
        )}
        <WordRelations word={word} />
        {word.examples.slice(0, 2).map((example, i) => (
          <blockquote key={i}>
            <p lang="en">
              <ExampleText text={example.text} target={word.text} />
            </p>
            {example.translation && <footer>{example.translation}</footer>}
          </blockquote>
        ))}
        {others.length > 0 && (
          <details className="word-other-senses" open={library || undefined}>
            <summary>Các nghĩa khác · {others.length} nghĩa</summary>
            {others.map((sense) => (
              <section className="lookup-sense" key={sense.id}>
                <div className="sense-label">
                  <Pos pos={sense.pos} />
                  <span>{required.has(sense.id) ? "Cần học trong bài" : "Chỉ cần biết qua"}</span>
                </div>
                <h3>{sense.meaning}</h3>
                <p>{sense.explanation}</p>
                <p className="muted" lang="en">
                  {sense.definition}
                </p>
                {sense.examples.slice(0, 2).map((example, index) => (
                  <blockquote key={index}>
                    <p lang="en">
                      <ExampleText text={example.text} target={word.text} />
                    </p>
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
                  <mark className="word-phrase">{pattern}</mark>
                </li>
              ))}
            </ul>
          </section>
        )}
        <WordExtras word={word} found={dictionary} showOthers library={library} />
      </aside>
    </div>
  );
}
export function WordDialog({
  word,
  close,
  opener,
  library,
}: {
  word: Word | null;
  close: () => void;
  opener: RefObject<HTMLElement | null>;
  library?: {
    saveId?: string;
    history: ReactNode;
    practice: () => void;
    onKeyDown: KeyboardEventHandler<HTMLDivElement>;
    focusFallback: () => void;
  };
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
  const saveId = library?.saveId ?? word?.id;
  const saved = Boolean(saveId && (data.savedWords ?? []).includes(saveId));
  const restoreFocus = (event: Event) => {
    event.preventDefault();
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
    else library?.focusFallback();
  };
  const content = word && (
    <>
      <WordContent word={word} library={Boolean(library)} />
      {library?.history}
    </>
  );
  const actions = word && (
    <div className="word-save">
      {library && (
        <Button className="min-h-11" disabled={!ready || busy} onClick={library.practice}>
          Luyện từ này
        </Button>
      )}
      <Button
        disabled={!ready || busy}
        variant={saved || library ? "secondary" : "default"}
        className="min-h-11"
        onClick={async () => {
          if (saveId && (await change((s) => setWordSaved(s, saveId, !saved)))) toast(saved ? "Đã bỏ lưu" : "Đã lưu");
        }}
      >
        {saved ? "Bỏ lưu từ" : library ? "Lưu" : "Lưu vào bộ cá nhân"}
      </Button>
      {!library && (
        <span className="saved-notice" role="status">
          {!ready
            ? "Cần mở được dữ liệu trên máy để lưu."
            : saved
              ? "Đã lưu trên máy · chưa tính là đã học."
              : "Lưu để học sau, chưa thay đổi lịch ôn."}
        </span>
      )}
    </div>
  );
  const body = library ? (
    <>
      <div className="library-detail-body drawer-body">{content}</div>
      {actions}
    </>
  ) : (
    <>
      {content}
      {actions}
    </>
  );
  if (mobile)
    return (
      <Drawer.Root
        open={Boolean(word)}
        autoFocus={Boolean(library)}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <Drawer.Portal>
          <Drawer.Overlay className="dialog-overlay drawer-overlay" />
          <Drawer.Content
            className={library ? "word-drawer library-detail" : "word-drawer"}
            onCloseAutoFocus={restoreFocus}
            onKeyDown={library?.onKeyDown}
          >
            <div className="drawer-handle" aria-hidden="true" />
            <Drawer.Title className="sr-only">Chi tiết từ</Drawer.Title>
            <Drawer.Description className="sr-only">Nghĩa, ví dụ và lưu vào bộ cá nhân.</Drawer.Description>
            <Drawer.Close className="icon-button drawer-dismiss" aria-label="Đóng chi tiết từ">
              <Icon name="close" />
            </Drawer.Close>
            {library ? body : <div className="drawer-body">{body}</div>}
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
      <DialogContent
        className={library ? "word-dialog library-detail library-detail-side" : "word-dialog"}
        onCloseAutoFocus={restoreFocus}
        onKeyDown={library?.onKeyDown}
      >
        <DialogTitle className="sr-only">Chi tiết từ</DialogTitle>
        <DialogDescription className="sr-only">Nghĩa, ví dụ và lưu vào bộ cá nhân.</DialogDescription>
        {body}
      </DialogContent>
    </Dialog>
  );
}
