import Link from "next/link";
import { ArticleQuiz } from "./ArticleQuiz";
import type { GrammarNote } from "./articles";

const kinds = { "co-ban": "Ngữ pháp · Nền tảng", toeic: "Ngữ pháp · TOEIC Part 5", "tu-long": "Từ lóng" };

// **bold** and [[English]] are the only marks allowed in a note.
function marked(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\[\[[^\]]+\]\])/).map((part, index) => {
    if (part.startsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("[["))
      return (
        <span className="grammar-en" lang="en" key={index}>
          {part.slice(2, -2)}
        </span>
      );
    return part;
  });
}

export function GrammarView({ note }: { note: GrammarNote }) {
  return (
    <div className="page article-page">
      <Link className="back-link" href="/knowledge">
        ← Kiến thức
      </Link>
      <div className="article-columns">
        <article className="article-paper grammar-paper">
          <header>
            <div>
              <p className="article-kind">
                {kinds[note.level]} · {note.minutes} phút
              </p>
              <h1 tabIndex={-1}>{note.title}</h1>
              <p>{note.description}</p>
            </div>
          </header>
          {note.sections.map(({ heading, text, table, examples }) => (
            <section key={heading}>
              <h2>{marked(heading)}</h2>
              {text.map((line) => (
                <p key={line}>{marked(line)}</p>
              ))}
              {table && (
                <div className="grammar-table" tabIndex={0} role="region" aria-label={`Bảng: ${heading}`}>
                  <table>
                    <thead>
                      <tr>
                        {table.head.map((cell) => (
                          <th scope="col" key={cell}>
                            {marked(cell)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {table.rows.map((row) => (
                        <tr key={row.join("|")}>
                          {row.map((cell, index) => (
                            <td key={index}>{marked(cell)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {examples && examples.length > 0 && (
                <ul className="grammar-examples">
                  {examples.map(({ en, vi }) => (
                    <li key={en}>
                      <span lang="en">{marked(en)}</span>
                      <span>{vi}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          <p className="article-note">Bài do AI soạn, chưa có người duyệt.</p>
        </article>
        <aside>
          {note.mistakes.length > 0 && (
            <section className="article-phrases" aria-labelledby="mistakes-title">
              <h2 id="mistakes-title">Lỗi hay gặp</h2>
              <ul className="grammar-mistakes">
                {note.mistakes.map(({ wrong, right, why }) => (
                  <li key={wrong}>
                    <del lang="en">{wrong}</del>
                    <strong lang="en">{right}</strong>
                    <span>{marked(why)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ArticleQuiz questions={note.questions} promptLang={note.level === "tu-long" ? "vi" : "en"} />
        </aside>
      </div>
    </div>
  );
}
