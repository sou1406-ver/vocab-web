import type { Metadata } from "next";
import { Practice } from "../../features/Practice";
import { LocalReady } from "../LocalReady";
export const metadata: Metadata = { title: "Luyện tập", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <LocalReady>
      <Practice />
    </LocalReady>
  );
}
