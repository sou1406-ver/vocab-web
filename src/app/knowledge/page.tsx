import Link from "next/link";
import type { Metadata } from "next";
import "./knowledge.css";
import { articles } from "../../features/knowledge/articles";
import { siteOrigin } from "../../lib/site";
export const metadata: Metadata = {
  title: "Kiến thức",
  description: "Đọc tiếng Anh trong ngữ cảnh, hiểu cách dùng và lưu từ để ôn lại.",
  ...(siteOrigin() ? { alternates: { canonical: siteOrigin() + "/knowledge" } } : {}),
};
export default function Knowledge() {
  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <h1 tabIndex={-1}>Kiến thức</h1>
        </div>
      </div>
      <ul className="knowledge-list">
        {articles
          .filter((a) => a.published)
          .map((a) => (
            <li key={a.slug}>
              <Link href={`/knowledge/${a.slug}`} className="knowledge-row">
                <h2>{a.title}</h2>
                <p>{a.description}</p>
                <p className="article-summary">
                  {a.minutes} phút đọc · {a.itemIds.length} từ & cụm có thể tra →
                </p>
              </Link>
            </li>
          ))}
      </ul>
      <p className="knowledge-guide">
        Đọc trọn ý trước. Bấm từ được gạch chân để tra, lưu những từ bạn cần rồi luyện nhớ lại.
      </p>
    </div>
  );
}
