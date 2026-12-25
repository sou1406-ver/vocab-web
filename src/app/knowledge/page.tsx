import Link from "next/link";
import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { articles } from "../../features/knowledge/articles";
import { DailyWordToday } from "../../features/DailyWordToday";
import { LocalReady } from "../LocalReady";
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
          <h1 tabIndex={-1}>Đọc để hiểu thêm</h1>
        </div>
      </div>
      <div className="knowledge-grid">
        {articles
          .filter((a) => a.published)
          .map((a) => (
            <Card key={a.slug} className="overflow-hidden rounded-[20px] border-border shadow-none">
              <CardHeader className="knowledge-cover gap-3 p-7">
                <span className="text-sm">{a.minutes} phút đọc</span>
                <CardTitle className="text-3xl font-bold leading-tight">{a.title}</CardTitle>
                <CardDescription>{a.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-7">
                <span className="text-sm text-muted-foreground">{a.itemIds.length} từ & cụm có thể tra</span>
                <Button asChild className="min-h-11">
                  <Link href={`/knowledge/${a.slug}`}>Đọc bài →</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        <LocalReady>
          <DailyWordToday />
        </LocalReady>
      </div>
    </div>
  );
}
