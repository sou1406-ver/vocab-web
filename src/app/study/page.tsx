import type { Metadata } from "next";
import Study from "../../features/Study";
import { LocalReady } from "../LocalReady";
import { illustrationPath } from "../illustrations.server";
export const metadata: Metadata = { title: "Lượt học", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <LocalReady>
      <Study reviewDoneArt={illustrationPath("states", "review-done")} />
    </LocalReady>
  );
}
