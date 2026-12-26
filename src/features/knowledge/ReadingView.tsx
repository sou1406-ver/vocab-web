import Link from "next/link";
import { SceneArt } from "../../components/SceneArt";
import { ArticleQuiz } from "./ArticleQuiz";
import type { Reading } from "./articles";
import { Term } from "./Term";

// "text [[wordId|text]] text" splits into plain, id, label, plain, id, label, …
function linked(text: string) {
  const parts = text.split(/\[\[([^|\]]+)\|([^\]]+)\]\]/);
  return parts.map((part, index) => {
    if (index % 3 === 0) return part;
    if (index % 3 === 2) return null;
    return (
      <Term key={index} itemId={part} label={parts[index + 1]}>
        {parts[index + 1]}
      </Term>
    );
  });
}

export function ReadingView({ reading }: { reading: Reading }) {
  return (
    <div className="page article-page">
      <Link className="back-link" href="/knowledge">
        ← Kiến thức
      </Link>
      <div className="article-columns">
        <article className="article-paper">
          <header>
            <div>
              <p className="article-kind">
                {reading.bookId === "mat-goc" ? "Bài đọc nền tảng" : "Bài đọc TOEIC"} · {reading.kind} ·{" "}
                {reading.minutes} phút
              </p>
              <h1 tabIndex={-1}>{reading.title}</h1>
              <p>{reading.description}</p>
            </div>
            <SceneArt scene={reading.topicId} />
          </header>
          {reading.paragraphs.map(({ en, vi }) => (
            <div className="article-paragraph" key={en}>
              <p lang="en">{linked(en)}</p>
              <details>
                <summary>Xem bản dịch</summary>
                <p>{vi}</p>
              </details>
            </div>
          ))}
          <p className="article-note">Bấm từ có gạch chân để tra và lưu. Bài do AI soạn, chưa có người duyệt.</p>
        </article>
        <aside>
          <ArticleQuiz questions={reading.questions} />
          <section className="article-phrases" aria-labelledby="phrases-title">
            <h2 id="phrases-title">Cụm nên nhớ</h2>
            <dl>
              {reading.phrases.map(({ en, vi }) => (
                <div key={en}>
                  <dt lang="en">{en}</dt>
                  <dd>{vi}</dd>
                </div>
              ))}
            </dl>
          </section>
          <div className="article-actions">
            <Link className="button primary" href={`/books/${reading.bookId}/lessons/${reading.lessonId}`}>
              Học Bài {reading.lessonId}
            </Link>
            <Link className="button secondary" href={`/library?filter=saved&from=${reading.slug}`}>
              Xem từ đã lưu
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
