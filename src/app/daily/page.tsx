import type { Metadata } from "next";
import { DailyHome } from "../../features/daily/DailyHome";
import { LocalReady } from "../LocalReady";
export const metadata: Metadata = { title: "Thử thách hôm nay", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <LocalReady>
      <DailyHome />
    </LocalReady>
  );
}
