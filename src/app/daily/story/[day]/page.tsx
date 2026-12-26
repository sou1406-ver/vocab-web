import type { Metadata } from "next";
import { StoryRun } from "../../../../features/daily/StoryRun";
import { LocalReady } from "../../../LocalReady";
export const metadata: Metadata = { title: "Thử thách ngày", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ day: string }> }) {
  const { day } = await params;
  return (
    <LocalReady>
      <StoryRun key={day} day={day} />
    </LocalReady>
  );
}
