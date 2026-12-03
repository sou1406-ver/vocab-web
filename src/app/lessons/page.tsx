import type { Metadata } from "next";
import LessonsIndex from "../../features/LessonsIndex";
import { LocalReady } from "../LocalReady";
import "./lessons-index.css";
export const metadata: Metadata = { title: "Bài học", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <LocalReady>
      <LessonsIndex />
    </LocalReady>
  );
}
