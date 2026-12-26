"use client";

import { useOpenLesson } from "../state/use-open-lesson";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { bookOfWord } from "../data/catalog";
import { useApp } from "../state/provider";
import type { Word } from "../domain/types";

/**
 * Starts a normal session with the book words a root page links to: new words are learned (and scheduled as usual),
 * and once all are learned the button offers a practice round, which never changes the review schedule.
 */
export function RootStudyButton({ wordIds, label }: { wordIds: string[]; label: string }) {
  const { data, start, startGroupedLearn, busy } = useApp();
  const router = useRouter();
  const { lesson: active, goOn } = useOpenLesson();
  const words: Word[] = wordIds.flatMap((id) => bookOfWord(id)?.catalog.words.find((word) => word.id === id) ?? []);
  if (!words.length) return null;
  const untested = words.filter((word) => !data.progress[word.id]?.tested);
  const go = async () => {
    if (active && untested.length) return goOn();
    if (await (untested.length ? startGroupedLearn(untested.slice(0, 5), label) : start(words, "practice", label)))
      router.push("/study");
  };
  return (
    <div className="root-study">
      <Button className="min-h-11" disabled={busy} onClick={() => void go()}>
        {active && untested.length
          ? "Tiếp tục lượt đang học"
          : untested.length
            ? `Học ${Math.min(5, untested.length)} từ trong sách thuộc gốc này`
            : `Luyện lại ${words.length} từ trong sách thuộc gốc này`}
      </Button>
      <span className="muted">
        {untested.length ? "Học như một lượt bình thường, có lịch ôn." : "Đã học hết. Luyện thêm vẫn tính vào lịch ôn."}
      </span>
    </div>
  );
}
