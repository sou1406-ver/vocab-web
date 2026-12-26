import source from "../../../content/knowledge/manifest.json";
import grammarSource from "../../../content/knowledge/grammar.json";
import readingSource from "../../../content/knowledge/readings.json";

export interface QuizQuestion {
  prompt: string;
  options: string[];
  answer: string;
  why: string;
}
/** A short TOEIC-style text. Paragraphs mark dictionary words as [[wordId|text]]. */
export interface Reading {
  slug: string;
  topicId: string;
  lessonId: number;
  kind: string;
  title: string;
  description: string;
  minutes: number;
  status: string;
  paragraphs: { en: string; vi: string }[];
  phrases: { en: string; vi: string }[];
  questions: QuizQuestion[];
}
/** A grammar note in Vietnamese. In `text`, **bold** and [[English]] are the only marks. */
export interface GrammarNote {
  slug: string;
  title: string;
  description: string;
  level: "co-ban" | "toeic" | "tu-long";
  minutes: number;
  status: string;
  sections: {
    heading: string;
    text: string[];
    table?: { head: string[]; rows: string[][] };
    examples?: { en: string; vi: string }[];
  }[];
  mistakes: { wrong: string; right: string; why: string }[];
  questions: QuizQuestion[];
}
export const guides = source.filter((article) => article.published);
export const readings: Reading[] = readingSource;
export const grammarNotes = grammarSource as GrammarNote[];

/** Every public Knowledge page, for routing, the sitemap and the way back from the library. */
export const articles = [
  ...guides,
  ...[...readings, ...grammarNotes].map(({ slug, title, description }) => ({
    slug,
    title,
    description,
    version: "1",
    published: true,
  })),
];
export function findArticle(slug: string) {
  return articles.find((article) => article.slug === slug && article.published);
}
