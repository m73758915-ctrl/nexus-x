import type { Metadata } from "next";
import { WordCounterTool } from "@/features/tools/word-counter/word-counter-tool";

export const metadata: Metadata = {
  title: "عدّاد الكلمات والحروف",
  description: "Count words, characters, lines, sentences and reading time.",
};

export default function Page() {
  return <WordCounterTool />;
}
