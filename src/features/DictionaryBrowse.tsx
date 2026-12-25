"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Sense } from "../components/WordDictionary";
import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../components/ui/dialog";
import { normalize } from "../data/catalog";
import {
  loadDictionaryEntry,
  loadDictionaryIndex,
  searchDictionary,
  type DictionaryEntry,
  type DictionaryIndex,
} from "../data/dictionary";
import type { Word } from "../domain/types";
import { Chip, Empty, Speak } from "../shared/ui";
import "./dictionary-browse.css";

const pageSize = 24;
const initial = (text: string) => normalize(text).charAt(0).toUpperCase();
const nothingHidden: ReadonlySet<string> = new Set();

interface Props {
  words: Word[];
  query: string;
  letter: string;
  page: number;
  entry: string;
  change: (values: Record<string, string>, replace?: boolean) => void;
  openWord: (id: string) => void;
}

/** The whole dictionary, A to Z. Looking words up here never changes progress. */
export function DictionaryBrowse({ words, query, letter, page, entry, change, openWord }: Props) {
  const [index, setIndex] = useState<DictionaryIndex>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const status = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    let current = true;
    loadDictionaryIndex().then(
      (loaded) => current && setIndex(loaded),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [attempt]);
  const inBook = useMemo(
    () => new Map(words.filter((word) => word.lesson > 0).map((word) => [normalize(word.text), word])),
    [words],
  );
  const sorted = useMemo(() => [...(index ?? [])].sort((a, b) => a[0].localeCompare(b[0], "en")), [index]);
  const letters = useMemo(() => [...new Set(sorted.map(([text]) => initial(text)))], [sorted]);
  const searching = normalize(query).length > 1;
  const found = useMemo(() => {
    if (searching) return searchDictionary(sorted, query, nothingHidden, Infinity);
    return letter ? sorted.filter(([text]) => initial(text) === letter) : sorted;
  }, [sorted, searching, query, letter]);
  const pages = Math.max(1, Math.ceil(found.length / pageSize));
  const current = Math.min(page, pages - 1);
  const go = (values: Record<string, string>) => {
    change(values);
    status.current?.focus({ preventScroll: true });
    status.current?.scrollIntoView({ block: "center" });
  };
  const turn = (next: number) => go({ page: next ? String(next + 1) : "" });

  if (failed)
    return (
      <Empty title="Không tải được từ điển">
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
        >
          Thử lại
        </button>
      </Empty>
    );
  if (!index)
    return (
      <p className="page-loading" role="status">
        Đang mở từ điển…
      </p>
    );
  return (
    <section className="dictionary-browse" aria-label="Từ điển A–Z">
      {!searching && (
        <div className="dictionary-letters" role="group" aria-label="Lọc theo chữ cái">
          {["", ...letters].map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={letter === item}
              onClick={() => change({ letter: item, page: "" })}
            >
              {item || "Tất cả"}
            </button>
          ))}
        </div>
      )}
      <p className="muted" role="status" ref={status} tabIndex={-1}>
        {found.length.toLocaleString("vi-VN")} từ
      </p>
      {found.length ? (
        <ul className="dictionary-grid">
          {found.slice(current * pageSize, (current + 1) * pageSize).map(([text, pos, meaning]) => {
            const book = inBook.get(normalize(text));
            return (
              <li key={text}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    change({ entry: text });
                  }}
                >
                  <span className="dictionary-card-word">
                    <strong lang="en">{text}</strong>
                    <span className="pos" data-pos={pos}>
                      {pos}
                    </span>
                  </span>
                  <span className="dictionary-card-meaning">{meaning}</span>
                  {book && <Chip>Bài {book.lesson}</Chip>}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="Không có từ khớp">
          <p>Thử gõ ít chữ hơn hoặc gõ nghĩa tiếng Việt.</p>
        </Empty>
      )}
      {pages > 1 && (
        <nav className="library-pagination" aria-label="Trang từ điển">
          <button className="button secondary" disabled={current === 0} onClick={() => turn(current - 1)}>
            Trang trước
          </button>
          <select aria-label="Chọn trang" value={current} onChange={(event) => turn(Number(event.target.value))}>
            {Array.from({ length: pages }, (_, number) => (
              <option key={number} value={number}>
                {number + 1}/{pages} · {found[number * pageSize][0]}
              </option>
            ))}
          </select>
          <button className="button secondary" disabled={current === pages - 1} onClick={() => turn(current + 1)}>
            Trang sau
          </button>
        </nav>
      )}
      <Dialog open={Boolean(entry)} onOpenChange={(open) => !open && change({ entry: "" }, true)}>
        <DialogContent
          className="dictionary-entry max-h-[min(720px,calc(100dvh-32px))] w-[calc(100vw-32px)] max-w-[860px] gap-0 overflow-auto rounded-3xl p-0 md:grid-cols-[260px_minmax(0,1fr)]"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            (opener.current ?? status.current)?.focus({ preventScroll: true });
          }}
        >
          {entry && <Entry key={entry} text={entry} book={inBook.get(normalize(entry))} openWord={openWord} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function Entry({ text, book, openWord }: { text: string; book?: Word; openWord: (id: string) => void }) {
  const [entry, setEntry] = useState<DictionaryEntry>();
  const [message, setMessage] = useState("Đang mở…");
  useEffect(() => {
    let current = true;
    loadDictionaryEntry(text).then(
      (found) => current && (found ? setEntry(found) : setMessage("Không có từ này trong từ điển.")),
      () => current && setMessage("Không tải được từ này. Đóng rồi mở lại để thử tiếp."),
    );
    return () => {
      current = false;
    };
  }, [text]);
  return (
    <>
      <div className="dictionary-entry-word">
        <DialogTitle className="text-3xl leading-tight font-bold" lang="en">
          {entry?.text ?? text}
        </DialogTitle>
        <Speak text={text} />
        <DialogDescription className="sr-only">Phiên âm, nghĩa và ví dụ.</DialogDescription>
        {entry && (
          <dl>
            {(
              [
                ["Giọng Mỹ", entry.ipa?.us],
                ["Giọng Anh", entry.ipa?.uk],
                ["Dạng từ", entry.forms?.join(", ")],
              ] as const
            ).map(
              ([label, value]) =>
                value && (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd lang="en">{value}</dd>
                  </div>
                ),
            )}
          </dl>
        )}
        {book && (
          <Button variant="secondary" className="min-h-11" onClick={() => openWord(book.id)}>
            Mở từ trong Bài {book.lesson}
          </Button>
        )}
      </div>
      <div className="dictionary-entry-senses">
        {entry ? (
          <>
            {entry.senses.map((sense) => (
              <Sense key={sense.id} sense={sense} />
            ))}
            {entry.family && entry.family.length > 0 && (
              <section>
                <h3>Họ từ</h3>
                <ul>
                  {entry.family.map((item) => (
                    <li key={`${item.text}:${item.pos}`}>
                      <strong lang="en">{item.text}</strong>{" "}
                      <span className="pos" data-pos={item.pos}>
                        {item.pos}
                      </span>{" "}
                      {item.meaning}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <p className="muted">Từ điển tham khảo, ví dụ do AI viết và chưa có người duyệt.</p>
          </>
        ) : (
          <p role="status">{message}</p>
        )}
      </div>
    </>
  );
}
