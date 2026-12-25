import type { Metadata } from "next";
import { Dictation } from "../../../features/daily/Dictation";
import { LocalReady } from "../../LocalReady";
export const metadata: Metadata = { title: "Nghe chép hôm nay", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <LocalReady>
      <Dictation />
    </LocalReady>
  );
}
