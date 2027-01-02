"use client";
import { useOpenLesson } from "../state/use-open-lesson";
import { INTERVALS } from "../domain/learning";

import { posLabel } from "../domain/pos";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Bookmark, SlidersHorizontal } from "@/shared/icons";
import { Drawer } from "vaul";
import { activeBook, bookOfWord, findWords, normalize, wordsById } from "../data/catalog";
import { bookLookupKey, findBookEntries, matchesBookForm, type BookLookupEntry } from "../data/book-lookup";
import { loadDictionaryIndex, searchDictionary, type DictionaryIndex } from "../data/dictionary";
import { WordPicture } from "../components/WordPicture";
import { learningItems, needsLearning } from "../domain/lexicon";
import { setWordSaved } from "../domain/personal";
import { skillLabels } from "../domain/skills";
import type { Word } from "../domain/types";
import { Chip, Empty, Icon, KbdHint, Speak, WordDialog } from "../shared/ui";
import { DictionaryResults } from "../components/WordDictionary";
import { DictionaryBrowse } from "./DictionaryBrowse";
import { useApp } from "../state/provider";
import { BookSwitch } from "../components/BookSwitch";
import { findArticle } from "./knowledge/articles";
import { wordOverview } from "./word-overview";

const filters = [
  ["all", "Tất cả"],
  ["saved", "Đã lưu"],
  ["started", "Đang học"],
  ["weak", "Từng làm sai"],
  ["custom", "Từ của tôi"],
  ["new", "Chưa học"],
  ["due", "Đến hạn"],
] as const;
const sorts = [
  ["lesson", "Theo bài"],
  ["az", "A–Z"],
  ["due", "Đến hạn trước"],
  ["errors", "Hay sai nhất"],
] as const;
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const collator = new Intl.Collator("en", { sensitivity: "base" });
const letter = (word: Word) => normalize(word.text).charAt(0).toUpperCase() || "#";
const pageSize = 24;

function changeLibraryUrl(changes: Record<string, string>, replace = false, wordEntry = false) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  const state = wordEntry ? { libraryWordEntry: true } : null;
  if (replace) window.history.replaceState(state, "", url);
  else window.history.pushState(state, "", url);
}

export default function Library() {
  const { data, clock, start, startGroupedLearn, busy, change } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const book = activeBook(data.settings);
  const query = params.get("q") ?? "";
  const browsing = params.get("view") === "dictionary";
  const filter = filters.find(([value]) => value === params.get("filter"))?.[0] ?? "all";
  const sort = sorts.find(([value]) => value === params.get("sort"))?.[0] ?? "lesson";
  const topic = params.get("topic") ?? "";
  const lesson = params.get("lesson") ?? "";
  const wordId = params.get("word") ?? "";
  const article = findArticle(params.get("from") ?? "");
  const from = article ? `/knowledge/${article.slug}` : undefined;
  const [draft, setDraft] = useState(query);
  const [scopeOpen, setScopeOpen] = useState<boolean>();
  const [filterOpen, setFilterOpen] = useState(false);
  const [bookEntries, setBookEntries] = useState<BookLookupEntry[]>();
  const [dictionary, setDictionary] = useState<DictionaryIndex>();
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const listStart = useRef<HTMLDivElement>(null);
  const letterJump = useRef("");
  const { words, overview } = useMemo(() => {
    const words = [...book.catalog.words, ...data.customWords];
    return { words, overview: wordOverview(words, data, clock) };
  }, [book, data, clock]);
  const saved = useMemo(() => new Set(data.savedWords ?? []), [data.savedWords]);
  const wantsBookEntries = book.id === "toeic-600" && Boolean((!browsing && query.trim()) || wordId);
  useEffect(() => {
    if (!wantsBookEntries || bookEntries) return;
    const request = new AbortController();
    void fetch("/book-lookup/toeic-600.json", { signal: request.signal })
      .then((response) =>
        response.ok ? response.json() : Promise.reject(new Error("Không tải được danh sách từ trong sách.")),
      )
      .then((entries: BookLookupEntry[]) => setBookEntries(entries))
      .catch(() => {
        /* The learning catalog remains usable if the optional index is unavailable. */
      });
    return () => request.abort();
  }, [wantsBookEntries, bookEntries]);
  const bookIndex = useMemo(() => new Map((bookEntries ?? []).map((entry) => [entry.text, entry])), [bookEntries]);
  const supplementary = useMemo(
    () =>
      book.id === "toeic-600" && filter === "all" && !topic && !lesson && bookEntries
        ? findBookEntries(bookEntries, query, new Set(words.map(({ text }) => text)))
        : [],
    [book, filter, topic, lesson, bookEntries, query, words],
  );
  const wantsDictionary = !browsing && Boolean(query.trim()) && filter === "all" && !topic && !lesson;
  useEffect(() => {
    if (!wantsDictionary || dictionary) return;
    let current = true;
    void loadDictionaryIndex()
      .then((index) => current && setDictionary(index))
      .catch(() => {
        /* Searching the lessons keeps working without the optional dictionary. */
      });
    return () => {
      current = false;
    };
  }, [wantsDictionary, dictionary]);
  const dictionaryResults = useMemo(
    () =>
      wantsDictionary && dictionary
        ? searchDictionary(dictionary, query, new Set(words.map(({ text }) => normalize(text))))
        : [],
    [wantsDictionary, dictionary, query, words],
  );
  const lessonById = new Map(book.catalog.lessons.map((item) => [item.id, item]));
  const search = (value: string, immediate = false) => {
    setDraft(value);
    clearTimeout(timer.current);
    const commit = () => changeLibraryUrl({ q: value, page: "" }, true);
    if (immediate) commit();
    else timer.current = setTimeout(commit, 150);
  };
  useEffect(() => {
    setDraft(query);
  }, [query]);
  useEffect(() => {
    if (!filterOpen) return;
    const mobile = matchMedia("(max-width: 760px)");
    const closeOnDesktop = () => {
      if (!mobile.matches) setFilterOpen(false);
    };
    mobile.addEventListener("change", closeOnDesktop);
    return () => mobile.removeEventListener("change", closeOnDesktop);
  }, [filterOpen]);
  useEffect(() => {
    const cancel = () => clearTimeout(timer.current);
    const shortcut = (event: globalThis.KeyboardEvent) => {
      if (
        event.key !== "/" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        event.defaultPrevented
      )
        return;
      if (
        (event.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable=true]") ||
        document.querySelector('[role="dialog"][data-state="open"]')
      )
        return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("popstate", cancel);
    window.addEventListener("keydown", shortcut);
    return () => {
      cancel();
      window.removeEventListener("popstate", cancel);
      window.removeEventListener("keydown", shortcut);
    };
  }, []);
  const update = (values: Record<string, string>) => {
    clearTimeout(timer.current);
    changeLibraryUrl({ q: draft, page: "", ...values });
  };

  const found = useMemo(() => {
    const matchingLessons = new Set(
      book.catalog.lessons
        .filter((item) => (!topic || item.topicId === topic) && (!lesson || String(item.id) === lesson))
        .map(({ id }) => id),
    );
    const matchedIds = new Set(findWords(query, words).map(({ id }) => id));
    const matches = words.filter((word) => {
      const entry = book.id === "toeic-600" && word.lesson > 0 ? bookIndex.get(bookLookupKey(word.text)) : undefined;
      if (!matchedIds.has(word.id) && !(entry && matchesBookForm(entry, query))) return false;
      if ((topic || lesson) && !matchingLessons.has(word.lesson)) return false;
      const info = overview.stats.get(word.id)!;
      switch (filter) {
        case "saved":
          return saved.has(word.id);
        case "started":
          return info.started;
        case "new":
          return !info.started;
        case "weak":
          return info.incorrect > 0;
        case "custom":
          return word.lesson === 0;
        case "due":
          return Boolean(info.due);
        default:
          return true;
      }
    });
    if (sort === "az") matches.sort((a, b) => collator.compare(a.text, b.text));
    if (sort === "due")
      matches.sort(
        (a, b) =>
          (overview.stats.get(a.id)?.due?.dueAt ?? Infinity) - (overview.stats.get(b.id)?.due?.dueAt ?? Infinity),
      );
    if (sort === "errors")
      matches.sort((a, b) => overview.stats.get(b.id)!.incorrect - overview.stats.get(a.id)!.incorrect);
    return matches;
  }, [book, words, overview, saved, query, filter, sort, topic, lesson, bookIndex]);

  const pages = useMemo(() => {
    const batches: Word[][] = [];
    for (let index = 0; index < found.length; index++) {
      const word = found[index];
      let batch = batches.at(-1);
      const newLesson = sort === "lesson" && word.lesson !== found[index - 1]?.lesson;
      if (
        !batch ||
        batch.length === pageSize ||
        (newLesson &&
          batch.length + found.slice(index, index + pageSize).filter((item) => item.lesson === word.lesson).length >
            pageSize)
      ) {
        batch = [];
        batches.push(batch);
      }
      batch.push(word);
    }
    return batches;
  }, [found, sort]);
  const groupKey = (word: Word) => (sort === "az" ? letter(word) : String(word.lesson));
  const page = Math.min(
    Math.max(0, Number.parseInt(params.get("page") ?? "1", 10) - 1 || 0),
    Math.max(0, pages.length - 1),
  );
  const scrollToLetter = (character: string) =>
    document.querySelector(`[data-letter="${character}"]`)?.scrollIntoView({ block: "start" });
  useEffect(() => {
    if (letterJump.current) {
      scrollToLetter(letterJump.current);
      letterJump.current = "";
    }
  }, [page]);
  const groups: { key: string; words: Word[] }[] = [];
  for (const word of pages[page] ?? []) {
    const key = groupKey(word);
    if (groups.at(-1)?.key !== key) groups.push({ key, words: [] });
    groups.at(-1)!.words.push(word);
  }

  const filterCount = [filter !== "all", topic, lesson, sort !== "lesson"].filter(Boolean).length;
  const showScope = scopeOpen ?? Boolean(topic || lesson || sort !== "lesson");
  const hasFilters = Boolean(query || filterCount);
  const lookup = words.find((word) => word.id === wordId) ?? (bookOfWord(wordId) ? wordsById.get(wordId) : undefined);
  const bookEntry =
    lookup && bookOfWord(lookup.id)?.id === "toeic-600" ? bookIndex.get(bookLookupKey(lookup.text)) : undefined;
  const word = lookup && (learningItems(lookup)[0] ?? lookup);
  const reviewAt = lookup && overview.nextReview(lookup);
  const { lesson: openedLesson, goOn } = useOpenLesson();
  const learn = async (batch: Word[]) => {
    const untested = batch.filter((item) => needsLearning(item, data));
    if (openedLesson && untested.length) return goOn();
    if (
      await (untested.length
        ? startGroupedLearn(untested.slice(0, 5), "Từ đã lưu của bạn", from)
        : start(batch.slice(0, 5), "practice", "Từ đã lưu của bạn", from))
    )
      router.push("/study");
  };
  const goPage = (index: number) => {
    changeLibraryUrl({ page: index ? String(index + 1) : "" }, false);
    listStart.current?.scrollIntoView({ block: "start" });
    listStart.current?.focus({ preventScroll: true });
  };
  const practiceWord = async () => {
    if (!lookup) return;
    if (await start([lookup], "practice", `Luyện từ · ${lookup.text}`, from)) router.push("/study");
  };
  const openWord = (id: string, trigger: HTMLElement) => {
    opener.current = trigger;
    changeLibraryUrl({ word: id }, false, true);
  };
  const closeWord = () => {
    if (window.history.state?.libraryWordEntry) window.history.back();
    else changeLibraryUrl({ word: "" }, true);
  };
  const switchWord = (event: KeyboardEvent<HTMLDivElement>) => {
    if (browsing || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    const index = found.findIndex(({ id }) => id === wordId);
    if (index === -1) return;
    const next = found[index + (event.key === "ArrowDown" ? 1 : -1)];
    event.preventDefault();
    if (next) {
      event.currentTarget.querySelector(".library-detail-body")?.scrollTo(0, 0);
      changeLibraryUrl({ word: next.id }, true, Boolean(window.history.state?.libraryWordEntry));
    }
  };
  const fallbackFocus = () => input.current?.focus({ preventScroll: true });
  const covered = words.filter((item) => overview.stats.get(item.id)?.learned).length;
  const savedCount = words.filter((item) => saved.has(item.id)).length;
  const statusFilters = (
    <div className="library-filters" role="group" aria-label="Lọc thư viện">
      {filters.map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={filter === value}
          onClick={() => update({ filter: value === "all" ? "" : value })}
        >
          {label}
        </button>
      ))}
    </div>
  );
  const scopeFilters = (
    <div className="library-selects">
      <label>
        Chủ đề{" "}
        <select
          aria-label="Chủ đề"
          value={topic}
          onChange={(event) => update({ topic: event.target.value, lesson: "" })}
        >
          <option value="">Tất cả chủ đề</option>
          {book.catalog.topics.map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Bài{" "}
        <select aria-label="Bài" value={lesson} onChange={(event) => update({ lesson: event.target.value })}>
          <option value="">Tất cả bài</option>
          {book.catalog.lessons
            .filter((item) => !topic || item.topicId === topic)
            .map(({ id, title }) => (
              <option key={id} value={id}>
                {id} · {title}
              </option>
            ))}
        </select>
      </label>
      <label>
        Sắp xếp{" "}
        <select aria-label="Sắp xếp" value={sort} onChange={(event) => update({ sort: event.target.value })}>
          {sorts.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );

  return (
    <div className="page library-page ui-styled-page">
      <header className="library-heading">
        <div>
          <h1 tabIndex={-1}>Thư viện</h1>
          <p className="muted">
            {browsing
              ? "Tra từ ở đây không tính vào tiến độ học."
              : `${words.length} từ · ${covered} đã học · ${savedCount} đã lưu`}
          </p>
        </div>
        {!browsing && <BookSwitch onSwitch={() => update({ topic: "", lesson: "" })} />}
        {!browsing && filter === "saved" && found.length > 0 && (
          <button className="button secondary" disabled={busy} onClick={() => void learn(found)}>
            {openedLesson ? "Tiếp tục lượt đang học" : "Học từ đã lưu"}
          </button>
        )}
      </header>
      {from && (
        <Link className="back-link" href={from}>
          ← Quay lại bài đang đọc
        </Link>
      )}
      <div className="segmented" role="group" aria-label="Kiểu xem thư viện">
        {(
          [
            ["", "Từ trong sách"],
            ["dictionary", "Từ điển A–Z"],
          ] as const
        ).map(([view, label]) => (
          <button
            key={view}
            type="button"
            aria-pressed={browsing === Boolean(view)}
            onClick={() => update({ view, letter: "" })}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={browsing ? "library-tools dictionary-search" : "library-tools"}>
        <div className="library-query">
          <Icon name="search" size={20} />
          <input
            type="text"
            role="searchbox"
            aria-label="Tìm từ hoặc nghĩa"
            ref={input}
            placeholder="Tìm từ hoặc nghĩa (gõ không dấu được)"
            value={draft}
            onChange={(event) => search(event.target.value)}
            autoComplete="off"
          />
          {draft ? (
            <button
              type="button"
              className="icon-button"
              aria-label="Xoá tìm kiếm"
              onClick={() => {
                search("", true);
                input.current?.focus();
              }}
            >
              <Icon name="close" size={18} />
            </button>
          ) : (
            <KbdHint>/</KbdHint>
          )}
        </div>
        {!browsing && (
          <>
            <button
              type="button"
              className="button secondary library-scope-trigger"
              aria-expanded={showScope}
              onClick={() => setScopeOpen(!showScope)}
            >
              <SlidersHorizontal size={16} aria-hidden="true" /> Lọc theo bài
            </button>
            {statusFilters}
            {showScope && scopeFilters}
            <div className="library-mobile-filters">
              <Drawer.Root open={filterOpen} onOpenChange={setFilterOpen} autoFocus>
                <Drawer.Trigger asChild>
                  <button className="button secondary library-filter-trigger" type="button">
                    <SlidersHorizontal size={16} aria-hidden="true" /> Lọc ({filterCount})
                  </button>
                </Drawer.Trigger>
                <Drawer.Portal>
                  <Drawer.Overlay className="dialog-overlay drawer-overlay" />
                  <Drawer.Content className="word-drawer library-filter-sheet">
                    <div className="drawer-handle" aria-hidden="true" />
                    <Drawer.Title>Bộ lọc thư viện</Drawer.Title>
                    <Drawer.Description className="sr-only">
                      Chọn trạng thái, chủ đề, bài và thứ tự hiển thị.
                    </Drawer.Description>
                    <div className="drawer-body">
                      {statusFilters}
                      {scopeFilters}
                    </div>
                    <Drawer.Close asChild>
                      <button className="button primary" type="button">
                        Xem kết quả
                      </button>
                    </Drawer.Close>
                  </Drawer.Content>
                </Drawer.Portal>
              </Drawer.Root>
            </div>
          </>
        )}
      </div>
      {browsing ? (
        <DictionaryBrowse
          words={words}
          query={query}
          letter={params.get("letter") ?? ""}
          page={Math.max(0, Number.parseInt(params.get("page") ?? "1", 10) - 1 || 0)}
          entry={wordId ? "" : (params.get("entry") ?? "")}
          change={changeLibraryUrl}
          openWord={(id) => changeLibraryUrl({ word: id }, false, true)}
        />
      ) : (
        <>
          <div className="library-result-count muted" role="status" ref={listStart} tabIndex={-1}>
            {(!supplementary.length || found.length > 0) && (hasFilters || pages.length > 1)
              ? `${found.length} kết quả`
              : ""}
          </div>
          {found.length ? (
            <div className="library-results">
              <div className="library-groups">
                {groups.map((group, index) => (
                  <section
                    key={`${group.key}:${index}`}
                    aria-labelledby={`library-group-${index}`}
                    data-letter={sort === "az" ? group.key : undefined}
                  >
                    <h2 id={`library-group-${index}`}>
                      {sort === "az"
                        ? group.key
                        : group.words[0].lesson
                          ? `Bài ${group.key.padStart(2, "0")} · ${lessonById.get(Number(group.key))?.title ?? ""}`
                          : "Từ của tôi"}
                    </h2>
                    <ul>
                      {group.words.map((item) => {
                        const info = overview.stats.get(item.id)!;
                        return (
                          <li className="library-row" key={item.id}>
                            <button
                              className="library-row-open"
                              type="button"
                              aria-haspopup="dialog"
                              data-word-id={item.id}
                              onClick={(event) => openWord(item.id, event.currentTarget)}
                            >
                              <strong lang="en">
                                <WordPicture id={item.id} size={24} />
                                {item.text}
                              </strong>
                              <span className="library-meta">
                                <span lang="en">{item.ipa}</span>
                                <span>{posLabel(item.pos)}</span>
                              </span>
                              <span className="library-meaning">{item.meaning}</span>
                              <span
                                className="library-dot"
                                data-state={info.due ? "due" : info.learned ? "learned" : "new"}
                                aria-label={info.due ? "Đến hạn" : info.learned ? "Đã học" : "Chưa kiểm tra"}
                                role="img"
                              />
                              <span className="library-state" data-due={Boolean(info.due) || undefined}>
                                {info.due ? (
                                  <span aria-hidden="true">
                                    <Chip tone="due">đến hạn</Chip>
                                  </span>
                                ) : info.incorrect > 0 ? (
                                  <Chip tone="danger">sai {info.incorrect} lần</Chip>
                                ) : (
                                  ""
                                )}
                              </span>
                            </button>
                            <Speak text={item.text} />
                            <button
                              className="icon-button library-save"
                              type="button"
                              aria-label={`${saved.has(item.id) ? "Bỏ lưu" : "Lưu"} ${item.text}`}
                              title={saved.has(item.id) ? "Bỏ lưu" : "Lưu"}
                              aria-pressed={saved.has(item.id)}
                              disabled={busy}
                              onClick={() =>
                                void change((snapshot) =>
                                  setWordSaved(snapshot, item.id, !(snapshot.savedWords ?? []).includes(item.id)),
                                )
                              }
                            >
                              <Bookmark size={18} aria-hidden="true" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
                {pages.length > 1 && (
                  <nav className="library-pagination" aria-label="Trang từ vựng">
                    <button className="button secondary" disabled={page === 0} onClick={() => goPage(page - 1)}>
                      Trang trước
                    </button>
                    <span className="muted">
                      {page + 1}/{pages.length}
                    </span>
                    <button
                      className="button secondary"
                      disabled={page === pages.length - 1}
                      onClick={() => goPage(page + 1)}
                    >
                      Trang sau
                    </button>
                  </nav>
                )}
              </div>
              {sort === "az" && (
                <nav className="library-alphabet" aria-label="Nhảy đến chữ cái">
                  {alphabet.map((character) => {
                    const index = pages.findIndex((batch) => batch.some((item) => letter(item) === character));
                    return (
                      <button
                        key={character}
                        type="button"
                        disabled={index === -1}
                        onClick={() => {
                          if (index === page) scrollToLetter(character);
                          else {
                            letterJump.current = character;
                            goPage(index);
                          }
                        }}
                      >
                        {character}
                      </button>
                    );
                  })}
                </nav>
              )}
            </div>
          ) : (
            !supplementary.length && (
              <div className="library-empty">
                <Empty title="Không có từ khớp">
                  <button
                    className="button secondary"
                    onClick={() => {
                      setDraft("");
                      update({ q: "", filter: "", topic: "", lesson: "", sort: "" });
                    }}
                  >
                    Xoá bộ lọc
                  </button>
                </Empty>
              </div>
            )
          )}
          {!!supplementary.length && (
            <section className="library-book-lookup" aria-labelledby="library-book-lookup-title">
              <h2 id="library-book-lookup-title">Từ gặp trong sách</h2>
              <ul>
                {supplementary.map((entry) => (
                  <li key={entry.text}>
                    <div>
                      <p>
                        <strong lang="en">{entry.text}</strong>
                        {entry.pos.length > 0 && <span className="muted"> · {entry.pos.join(", ")}</span>}
                      </p>
                      {entry.forms.length > 0 && (
                        <p className="muted">
                          Dạng từ <span lang="en">{entry.forms.join(", ")}</span>
                        </p>
                      )}
                      {!entry.lessons.length && entry.note && <p className="muted">{entry.note}</p>}
                    </div>
                    <span className="muted">{entry.count.toLocaleString("vi-VN")} lần trong sách</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!!dictionaryResults.length && <DictionaryResults items={dictionaryResults} />}
        </>
      )}
      <WordDialog
        word={word ?? null}
        close={closeWord}
        opener={opener}
        library={{
          saveId: lookup?.id,
          practice: () => void practiceWord(),
          onKeyDown: switchWord,
          focusFallback: fallbackFocus,
          history: word && (
            <section className="library-word-history" aria-label="Lịch sử học">
              {bookEntry && (
                <div className="library-book-stat">
                  <h3>Trong sách TOEIC</h3>
                  <p className="muted">
                    {bookEntry.count.toLocaleString("vi-VN")} lần xuất hiện · {bookEntry.lessons.length} bài
                  </p>
                  {bookEntry.forms.length > 0 && (
                    <p>
                      Dạng từ <span lang="en">{bookEntry.forms.join(", ")}</span>
                    </p>
                  )}
                </div>
              )}
              <h3>Lịch sử học</h3>
              {lookup && overview.stats.get(lookup.id)?.learned && needsLearning(lookup, data) && (
                <p className="muted">Còn nghĩa chưa học</p>
              )}
              <dl>
                {(["recognition", "recall"] as const).map((skill) => (
                  <div key={skill}>
                    <dt>{skillLabels[skill]}</dt>
                    <dd>
                      {overview.skills[word.id]?.[skill]
                        ? `Mốc ${INTERVALS[(overview.skills[word.id][skill]?.box ?? 1) - 1]} ngày`
                        : "Chưa kiểm tra"}
                    </dd>
                  </div>
                ))}
                <div>
                  <dt>Lần ôn tới</dt>
                  <dd>
                    {reviewAt
                      ? new Intl.DateTimeFormat("vi-VN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: data.settings.timezone,
                        }).format(reviewAt)
                      : "Chưa có lịch"}
                  </dd>
                </div>
                <div>
                  <dt>Số lần sai</dt>
                  <dd>{overview.stats.get(lookup?.id ?? "")?.incorrect ?? 0}</dd>
                </div>
              </dl>
            </section>
          ),
        }}
      />
    </div>
  );
}
