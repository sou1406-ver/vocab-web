import Link from "next/link";
import type { Metadata } from "next";
import { SceneArt } from "../../components/SceneArt";
import { grammarNotes, guides, readings } from "../../features/knowledge/articles";
import { DailyWordToday } from "../../features/DailyWordToday";
import { KnowledgeTabs } from "../../features/knowledge/KnowledgeTabs";
import { affixes } from "../../data/affixes";
import { coreWords, particles, roots } from "../../data/roots";
import { LocalReady } from "../LocalReady";
import { siteOrigin } from "../../lib/site";
export const metadata: Metadata = {
  title: "Kiến thức",
  description: "Đọc tiếng Anh trong ngữ cảnh, hiểu cách dùng và lưu từ để ôn lại.",
  ...(siteOrigin() ? { alternates: { canonical: siteOrigin() + "/knowledge" } } : {}),
};
const shelves = [
  { href: "/roots", title: "Gốc từ", count: roots.length },
  { href: "/affixes", title: "Tiền tố & hậu tố", count: affixes().length },
  { href: "/particles", title: "Giới từ", count: particles.length },
  { href: "/core-words", title: "Từ đa nghĩa", count: coreWords.length },
];
const levels = [
  { id: "co-ban", title: "Nền tảng" },
  { id: "toeic", title: "TOEIC Part 5" },
] as const;

export default function Knowledge() {
  const reading = (
    <ul className="topic-tiles reading-tiles" aria-label="Bài đọc theo chủ đề">
      {readings.map(({ slug, topicId, kind, title }, index) => (
        <li key={slug}>
          <Link className="topic-tile" data-tone={index % 5} href={`/knowledge/${slug}`}>
            <SceneArt scene={topicId} />
            <strong>{title}</strong>
            <span>{kind}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
  const grammar = (
    <div className="grammar-levels">
      {levels.map(({ id, title }, index) => (
        <section key={id} data-tone={index + 1} aria-labelledby={`grammar-${id}`}>
          <h2 id={`grammar-${id}`}>{title}</h2>
          <ol>
            {grammarNotes
              .filter((note) => note.level === id)
              .map(({ slug, title, description, minutes }) => (
                <li key={slug}>
                  <Link href={`/knowledge/${slug}`}>
                    <span>
                      <strong>{title}</strong>
                      <span>{description}</span>
                    </span>
                    <small>{minutes} phút</small>
                  </Link>
                </li>
              ))}
          </ol>
        </section>
      ))}
    </div>
  );
  return (
    <div className="page one-screen knowledge-page">
      <div className="knowledge-main">
        <KnowledgeTabs
          panels={[
            { id: "reading", label: "Bài đọc", content: reading },
            ...(grammarNotes.length ? [{ id: "grammar", label: "Ngữ pháp", content: grammar }] : []),
          ]}
        />
      </div>
      <aside className="knowledge-side">
        <LocalReady>
          <DailyWordToday />
        </LocalReady>
        {guides.map(({ slug, title, minutes }) => (
          <Link className="knowledge-guide" href={`/knowledge/${slug}`} key={slug}>
            <span>
              <strong>{title}</strong>
              <span>Hướng dẫn cách đọc · {minutes} phút</span>
            </span>
            <span aria-hidden="true">→</span>
          </Link>
        ))}
      </aside>
      <nav className="knowledge-shelves" aria-label="Kho mở rộng">
        {shelves.map(({ href, title, count }) => (
          <Link href={href} key={href}>
            <strong>{title}</strong>
            <span>{count}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
