import contracts from "../../content/books/toeic-600/lessons/1.json";
import marketing from "../../content/books/toeic-600/lessons/2.json";
import type { LessonPilot } from "../domain/lesson-pilot";
import { appliedEdits } from "./content-edits";
import type { Book } from "./catalog";

const pilotLessons = new Map<number, LessonPilot>([
  [1, contracts as LessonPilot],
  [2, marketing as LessonPilot],
]);

export function lessonPilotFor(book: Book, lesson: number): LessonPilot | undefined {
  if (book.id !== "toeic-600") return;
  const edit = appliedEdits().find((item) => item.bookId === book.id && item.target === `lesson-pilot:${lesson}`);
  if (edit?.hidden) return;
  return (edit?.data as LessonPilot | undefined) ?? pilotLessons.get(lesson);
}
