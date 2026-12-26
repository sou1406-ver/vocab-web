import Link from "next/link";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
const readingLevels = [
  { id: "mat-goc", title: "Nền tảng: ngắn, dễ" },
  { id: "toeic-600", title: "TOEIC" },
] as const;
const grammarLevels = [
  { id: "co-ban", title: "Nền tảng" },
  { id: "toeic", title: "TOEIC Part 5" },
] as const;
const slangLevels = [{ id: "tu-long", title: "Từ lóng và cách nói đời thường" }] as const;

const NoteLists = ({ levels }: { levels: typeof grammarLevels | typeof slangLevels }) => (
  <div className="grammar-levels">
    {levels.map(({ id, title }, index) => (
      <section key={id} data-tone={index + 1} aria-labelledby={`grammar-${id}`}>
        <h3 id={`grammar-${id}`}>{title}</h3>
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

export default function Knowledge() {
  const reading = (
    <div className="reading-levels">
      {readingLevels.map(({ id, title }) => (
        <section key={id} aria-labelledby={`reading-${id}`}>
          <h3 id={`reading-${id}`}>{title}</h3>
          <ul className="topic-tiles reading-tiles" aria-labelledby={`reading-${id}`}>
            {readings
              .filter(({ bookId }) => bookId === id)
              .map(({ slug, topicId, kind, title }, index) => (
                <li key={slug}>
                  <Link className="topic-tile" data-tone={index % 5} href={`/knowledge/${slug}`}>
                    <SceneArt scene={topicId} />
                    <strong>{title}</strong>
                    <span>{kind}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
  return (
    <div className="page knowledge-page">
      <div className="page-heading">
        <h1 tabIndex={-1}>Kiến thức</h1>
      </div>
      <div className="knowledge-grid">
        {guides.map(({ slug, title, description, minutes }) => (
          <Card key={slug} className="overflow-hidden rounded-[20px] border-border shadow-none">
            <CardHeader className="knowledge-cover gap-3 p-7">
              <span className="text-sm">{minutes} phút đọc</span>
              <CardTitle className="text-3xl font-bold leading-tight">{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent className="p-7">
              <Button asChild className="min-h-11">
                <Link href={`/knowledge/${slug}`}>Đọc bài →</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
        <LocalReady>
          <DailyWordToday />
        </LocalReady>
      </div>
      <KnowledgeTabs
        panels={[
          { id: "reading", label: "Bài đọc", content: reading },
          { id: "grammar", label: "Ngữ pháp", content: <NoteLists levels={grammarLevels} /> },
          ...(grammarNotes.some(({ level }) => level === "tu-long")
            ? [{ id: "slang", label: "Từ lóng", content: <NoteLists levels={slangLevels} /> }]
            : []),
        ]}
      />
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
