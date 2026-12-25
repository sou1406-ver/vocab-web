import type { Metadata } from "next";
import { Part5 } from "../../../features/daily/Part5";
import { LocalReady } from "../../LocalReady";
export const metadata: Metadata = { title: "Part 5 hôm nay", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <LocalReady>
      <Part5 />
    </LocalReady>
  );
}
