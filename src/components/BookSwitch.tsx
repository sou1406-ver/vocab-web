"use client";
import { activeBook, books } from "../data/catalog";
import { useApp } from "../state/provider";

/** Chooses the learning track. It appears by itself once there is more than one book. */
export function BookSwitch({ onSwitch }: { onSwitch?: () => void }) {
  const { data, busy, change } = useApp();
  const current = activeBook(data.settings).id;
  if (books.length < 2) return null;
  return (
    <div className="segmented" role="group" aria-label="Lộ trình học">
      {books.map(({ id, title, shortTitle }) => (
        <button
          key={id}
          type="button"
          title={title}
          aria-pressed={id === current}
          disabled={busy}
          onClick={() => {
            if (id === current) return;
            onSwitch?.();
            void change((snapshot) => ({ ...snapshot, settings: { ...snapshot.settings, bookId: id } }));
          }}
        >
          {id === "toeic-600" ? "TOEIC" : shortTitle}
        </button>
      ))}
    </div>
  );
}
