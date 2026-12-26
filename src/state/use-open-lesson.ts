import { useRouter } from "next/navigation";
import { openLesson } from "../domain/open-session";
import { useApp } from "./provider";

/** The unfinished lesson or review, and the way back to it even while a practice round is open. */
export function useOpenLesson() {
  const { data, resume } = useApp();
  const router = useRouter();
  return {
    lesson: openLesson(data),
    goOn: async () => {
      if (await resume()) router.push("/study");
    },
  };
}
