"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Icon } from "../../shared/ui";
import type { NoteCard } from "./note-groups";
import { readNotes, subscribeReadNotes } from "./read-notes";

const levels: Record<NoteCard["level"], string> = { "co-ban": "Nền tảng", toeic: "TOEIC", "tu-long": "" };

export function NoteCards({ groups }: { groups: { title: string; notes: NoteCard[] }[] }) {
  const read = new Set(useSyncExternalStore(subscribeReadNotes, readNotes, () => "").split(","));
  return (
    <div className="note-groups">
      {groups.map(({ title, notes }, index) => (
        <section key={title} data-tone={index % 5} aria-labelledby={`notes-${notes[0].slug}`}>
          <h3 id={`notes-${notes[0].slug}`}>{title}</h3>
          <ul>
            {notes.map(({ slug, title, description, minutes, level, sample }) => (
              <li key={slug}>
                <Link href={`/knowledge/${slug}`}>
                  {sample && (
                    <span className="note-sample" lang="en">
                      {sample}
                    </span>
                  )}
                  <strong>{title}</strong>
                  <span className="note-about">{description}</span>
                  <small>
                    {[levels[level], `${minutes} phút`].filter(Boolean).join(" · ")}
                    {read.has(slug) && (
                      <b>
                        <Icon name="check" size={15} /> Đã đọc
                      </b>
                    )}
                  </small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
