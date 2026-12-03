import type { Metadata } from "next";
import LessonsIndex from "../../features/LessonsIndex";
import { books } from "../../data/catalog";
import { illustrationPath } from "../illustrations.server";
import { LocalReady } from "../LocalReady";
import "./lessons-index.css";
export const metadata: Metadata = { title: "Bài học", robots: { index: false, follow: false } };
export default function Page() {
  const art = Object.fromEntries(
    books.flatMap(({ catalog }) => catalog.topics.map(({ id }) => [id, illustrationPath("topics", id) ?? null])),
  );
  return (
    <LocalReady>
      <LessonsIndex art={art} doneArt={illustrationPath("states", "done")} />
    </LocalReady>
  );
}
