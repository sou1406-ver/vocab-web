"use client";

import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { Search, X } from "@/shared/icons";
import { activeBook, findWords } from "../data/catalog";
import { useApp } from "../state/provider";
import type { Word } from "../domain/types";
import { KbdHint } from "../shared/ui";

export function WordLookup({ inspect }: { inspect: (word: Word) => void }) {
  const { data } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = useRef<Word | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const show = () => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery("");
    setOpen(true);
  };
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((previous) => {
          if (!previous) {
            opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            setQuery("");
          }
          return !previous;
        });
      }
    };
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, []);
  const words = [...activeBook(data.settings).catalog.words, ...data.customWords];
  const results = query.trim() ? findWords(query, words).slice(0, 30) : [];
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <button
        className="lookup-trigger icon-button"
        aria-label="Tra từ"
        aria-keyshortcuts="Control+k Meta+k"
        onClick={show}
      >
        <Search size={20} aria-hidden="true" />
        <span>Tra từ</span>
        <KbdHint>⌘ / Ctrl K</KbdHint>
      </button>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay lookup-overlay" />
        <Dialog.Content
          className="lookup-dialog"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const word = selected.current;
            selected.current = null;
            opener.current?.focus();
            if (word) inspect(word);
          }}
        >
          <Dialog.Title className="sr-only">Tra từ</Dialog.Title>
          <Dialog.Description className="sr-only">
            Tìm từ hoặc nghĩa trong quyển đang học, dùng mũi tên và Enter để chọn.
          </Dialog.Description>
          <Command shouldFilter={false} label="Tra từ">
            <div className="lookup-input-row">
              <Search size={20} aria-hidden="true" />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Tìm từ hoặc nghĩa…"
                aria-label="Tìm từ hoặc nghĩa"
              />
              <Dialog.Close className="icon-button" aria-label="Đóng tra từ">
                <X size={20} aria-hidden="true" />
              </Dialog.Close>
            </div>
            <Command.List>
              {results.length === 0 && (
                <Command.Item disabled value="lookup-empty">
                  {query.trim() ? "Không tìm thấy từ phù hợp." : "Nhập từ tiếng Anh hoặc nghĩa tiếng Việt."}
                </Command.Item>
              )}
              {results.map((word) => (
                <Command.Item
                  key={word.id}
                  value={word.id}
                  onSelect={() => {
                    selected.current = word;
                    setOpen(false);
                  }}
                >
                  <strong lang="en">{word.text}</strong>
                  <span>{word.meaning}</span>
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
